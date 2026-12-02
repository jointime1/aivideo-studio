#!/usr/bin/env python3
"""Export EDL JSON to standard OpenTimelineIO (.otio) for DaVinci Resolve 18.5+ & Premiere Pro 25.6+.

Zero external Python dependencies required (generates strict OTIO Timeline.1 JSON):
- V1: Main video cuts + Remotion/Blender inserts
- V2: Transparent ProRes 4444 / WebM overlays aligned at exact timeline offsets with Gap.1 spacers
- A1: Main dialogue audio (linked to source/inserts)
- A2: Overlay SFX tracks (if overlays carry audio streams)
- Markers: Automatic chapter markers (Marker.2) for easy navigation in DaVinci Resolve

Usage:
  python scripts/export_otio.py work/edl_tight.json output/episode.otio
"""

from __future__ import annotations

import argparse
import json
import subprocess
from pathlib import Path


_PROBE_CACHE: dict[Path, dict] = {}


def probe_media(path: Path) -> dict:
    resolved = path.resolve()
    if resolved in _PROBE_CACHE:
        return _PROBE_CACHE[resolved]
    out = subprocess.check_output(
        [
            "ffprobe", "-v", "quiet", "-print_format", "json",
            "-show_format", "-show_streams", str(resolved),
        ],
        text=True,
    )
    data = json.loads(out)
    streams = data.get("streams", [])
    dur = float(data["format"]["duration"])
    has_audio = any(s.get("codec_type") == "audio" for s in streams)
    has_video = any(s.get("codec_type") == "video" for s in streams)
    info = {"duration": dur, "has_audio": has_audio, "has_video": has_video}
    _PROBE_CACHE[resolved] = info
    return info


def rt(frames: float, fps: float) -> dict:
    return {"OTIO_SCHEMA": "RationalTime.1", "value": round(frames, 4), "rate": float(fps)}


def tr(start_frames: float, dur_frames: float, fps: float) -> dict:
    return {
        "OTIO_SCHEMA": "TimeRange.1",
        "start_time": rt(start_frames, fps),
        "duration": rt(dur_frames, fps),
    }


def make_gap(name: str, dur_frames: float, fps: float) -> dict:
    return {
        "OTIO_SCHEMA": "Gap.1",
        "name": name,
        "source_range": tr(0.0, dur_frames, fps),
    }


def make_clip(
    name: str,
    file_path: Path,
    start_sec: float,
    dur_sec: float,
    avail_sec: float,
    fps: float,
    markers: list[dict] | None = None,
    metadata: dict | None = None,
) -> dict:
    clip = {
        "OTIO_SCHEMA": "Clip.1",
        "name": name,
        "source_range": tr(start_sec * fps, dur_sec * fps, fps),
        "media_reference": {
            "OTIO_SCHEMA": "ExternalReference.1",
            "target_url": file_path.resolve().as_uri(),
            "available_range": tr(0.0, max(avail_sec, start_sec + dur_sec) * fps, fps),
        },
        "markers": markers or [],
        "metadata": metadata or {},
    }
    return clip


def export_edl_to_otio(edl_path: Path, out_otio: Path) -> Path:
    edl = json.loads(edl_path.read_text(encoding="utf-8"))
    fps = float(edl.get("fps", 30))
    default_source = Path(edl["source"])
    timeline_name = out_otio.stem

    v1_children: list[dict] = []
    a1_children: list[dict] = []
    overlay_events: list[tuple[float, float, Path, bool, dict]] = []

    cursor_sec = 0.0

    for idx, clip in enumerate(edl["clips"]):
        ctype = clip.get("type", "source")
        markers: list[dict] = []
        if clip.get("chapter"):
            markers.append({
                "OTIO_SCHEMA": "Marker.2",
                "name": str(clip["chapter"]),
                "color": "ORANGE",
                "marked_range": tr(0.0, fps, fps),
            })

        if ctype == "insert":
            src = Path(clip["file"])
            info = probe_media(src)
            dur = info["duration"]
            v1_children.append(
                make_clip(
                    name=src.name,
                    file_path=src,
                    start_sec=0.0,
                    dur_sec=dur,
                    avail_sec=dur,
                    fps=fps,
                    markers=markers,
                    metadata={"edl_type": "insert"},
                )
            )
            if info["has_audio"]:
                a1_children.append(
                    make_clip(
                        name=src.name,
                        file_path=src,
                        start_sec=0.0,
                        dur_sec=dur,
                        avail_sec=dur,
                        fps=fps,
                    )
                )
            else:
                a1_children.append(make_gap(f"silence_{idx}", dur * fps, fps))
            cursor_sec += dur
            continue

        src = Path(clip.get("source", default_source))
        info = probe_media(src)
        start_sec = float(clip["start"])
        end_sec = float(clip["end"])
        dur = max(0.01, end_sec - start_sec)

        meta = {
            "edl_type": "source",
            "preset": clip.get("preset", "default"),
        }
        v1_children.append(
            make_clip(
                name=f"{src.stem}_{idx:03d}",
                file_path=src,
                start_sec=start_sec,
                dur_sec=dur,
                avail_sec=info["duration"],
                fps=fps,
                markers=markers,
                metadata=meta,
            )
        )
        if info["has_audio"]:
            a1_children.append(
                make_clip(
                    name=f"{src.stem}_{idx:03d}",
                    file_path=src,
                    start_sec=start_sec,
                    dur_sec=dur,
                    avail_sec=info["duration"],
                    fps=fps,
                )
            )
        else:
            a1_children.append(make_gap(f"gap_a1_{idx}", dur * fps, fps))

        for ov in clip.get("overlays", []):
            ov_path = Path(ov["file"])
            ov_info = probe_media(ov_path)
            abs_start = cursor_sec + float(ov.get("at", 0.0))
            overlay_events.append((abs_start, ov_info["duration"], ov_path, ov_info["has_audio"], ov))

        cursor_sec += dur

    # Build V2 (transparent overlays) and A2 (overlay SFX) tracks
    v2_children: list[dict] = []
    a2_children: list[dict] = []
    v2_cursor = 0.0
    a2_cursor = 0.0

    for abs_start, ov_dur, ov_path, ov_has_audio, ov_raw in sorted(overlay_events, key=lambda x: x[0]):
        if abs_start > v2_cursor + 0.005:
            v2_children.append(make_gap("overlay_gap", (abs_start - v2_cursor) * fps, fps))
            v2_cursor = abs_start
        v2_children.append(
            make_clip(
                name=ov_path.name,
                file_path=ov_path,
                start_sec=0.0,
                dur_sec=ov_dur,
                avail_sec=ov_dur,
                fps=fps,
                metadata={"x": ov_raw.get("x", 0), "y": ov_raw.get("y", 0)},
            )
        )
        v2_cursor += ov_dur

        if ov_has_audio:
            if abs_start > a2_cursor + 0.005:
                a2_children.append(make_gap("sfx_gap", (abs_start - a2_cursor) * fps, fps))
                a2_cursor = abs_start
            a2_children.append(
                make_clip(
                    name=f"{ov_path.stem}_sfx",
                    file_path=ov_path,
                    start_sec=0.0,
                    dur_sec=ov_dur,
                    avail_sec=ov_dur,
                    fps=fps,
                )
            )
            a2_cursor += ov_dur

    tracks = [
        {"OTIO_SCHEMA": "Track.1", "name": "V1_Main", "kind": "Video", "children": v1_children},
    ]
    if v2_children:
        tracks.append({"OTIO_SCHEMA": "Track.1", "name": "V2_Overlays", "kind": "Video", "children": v2_children})
    tracks.append({"OTIO_SCHEMA": "Track.1", "name": "A1_Dialogue", "kind": "Audio", "children": a1_children})
    if a2_children:
        tracks.append({"OTIO_SCHEMA": "Track.1", "name": "A2_SFX", "kind": "Audio", "children": a2_children})

    timeline = {
        "OTIO_SCHEMA": "Timeline.1",
        "name": timeline_name,
        "global_start_time": rt(0.0, fps),
        "tracks": {
            "OTIO_SCHEMA": "Stack.1",
            "name": "tracks",
            "children": tracks,
        },
        "metadata": {
            "generator": "IT Хозяева AI Video Pro Studio v3",
            "width": edl.get("width", 1920),
            "height": edl.get("height", 1080),
            "fps": fps,
        },
    }

    out_otio.parent.mkdir(parents=True, exist_ok=True)
    out_otio.write_text(json.dumps(timeline, ensure_ascii=False, indent=2), encoding="utf-8")
    print(
        f"[otio] Exported OpenTimelineIO -> {out_otio} "
        f"({len(v1_children)} V1 clips, {len(overlay_events)} overlays, {cursor_sec/60:.1f} min)"
    )
    return out_otio


def main() -> None:
    p = argparse.ArgumentParser(description="Export EDL JSON to OpenTimelineIO (.otio) for DaVinci Resolve / Premiere")
    p.add_argument("edl", type=Path)
    p.add_argument("out_otio", type=Path)
    args = p.parse_args()
    export_edl_to_otio(args.edl, args.out_otio)


if __name__ == "__main__":
    main()
