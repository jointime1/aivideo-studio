#!/usr/bin/env python3
"""Smart YouTube-paced Silence Tightener for EDL JSONs.

Takes an EDL JSON + Whisper/FFmpeg silences.json and splits long 'source' clips
around dead pauses longer than --min-pause (default 0.95s), preserving natural
--keep-pad (default 0.22s on each side -> ~0.44s natural breathing pause).
Properly remaps any overlays attached to source clips onto the exact tightened sub-clip!
"""

import argparse
import json
from pathlib import Path


def tighten_clip(clip: dict, silences: list[dict], min_pause: float, keep_pad: float) -> list[dict]:
    start = float(clip["start"])
    end = float(clip["end"])

    # Collect interior cuts where silence exceeds min_pause
    cuts: list[tuple[float, float]] = []
    for s in silences:
        if float(s["duration"]) < min_pause:
            continue
        c0 = max(start, float(s["start"]) + keep_pad)
        c1 = min(end, float(s["end"]) - keep_pad)
        if c1 - c0 >= 0.35:
            cuts.append((round(c0, 3), round(c1, 3)))

    if not cuts:
        return [clip]

    intervals: list[tuple[float, float]] = []
    cur = start
    for c0, c1 in sorted(cuts):
        if c0 > cur + 0.08:
            intervals.append((round(cur, 3), round(c0, 3)))
        cur = max(cur, c1)
    if end > cur + 0.08:
        intervals.append((round(cur, 3), round(end, 3)))

    # Remap overlays attached to this clip
    orig_overlays = clip.get("overlays", [])
    out_clips = []
    for idx, (a, b) in enumerate(intervals):
        sub = {k: v for k, v in clip.items() if k not in ("start", "end", "overlays", "chapter")}
        sub["start"] = a
        sub["end"] = b
        if idx == 0 and "chapter" in clip:
            sub["chapter"] = clip["chapter"]

        sub_ovs = []
        for ov in orig_overlays:
            abs_t = start + float(ov.get("at", 0.0))
            if a - 0.5 <= abs_t < b:
                ov_copy = dict(ov)
                ov_copy["at"] = round(max(0.0, abs_t - a), 3)
                sub_ovs.append(ov_copy)
        if sub_ovs:
            sub["overlays"] = sub_ovs
        out_clips.append(sub)

    return out_clips


def main() -> None:
    p = argparse.ArgumentParser()
    p.add_argument("edl_in", type=Path)
    p.add_argument("silences_json", type=Path)
    p.add_argument("edl_out", type=Path)
    p.add_argument("--min-pause", type=float, default=0.95, help="Only cut pauses >= this duration (sec)")
    p.add_argument("--keep-pad", type=float, default=0.22, help="Natural breathing padding on each side (sec)")
    args = p.parse_args()

    edl = json.loads(args.edl_in.read_text(encoding="utf-8"))
    silences = json.loads(args.silences_json.read_text(encoding="utf-8"))

    orig_dur = 0.0
    new_dur = 0.0
    new_clips = []

    for clip in edl["clips"]:
        if clip.get("type", "source") != "source":
            new_clips.append(clip)
            continue
        orig_dur += float(clip["end"]) - float(clip["start"])
        tight = tighten_clip(clip, silences, args.min_pause, args.keep_pad)
        for tc in tight:
            new_dur += float(tc["end"]) - float(tc["start"])
        new_clips.extend(tight)

    edl["clips"] = new_clips
    args.edl_out.write_text(json.dumps(edl, ensure_ascii=False, indent=2), encoding="utf-8")
    saved = orig_dur - new_dur
    print(
        f"[silence-tightener] {len(new_clips)} clips | "
        f"saved {saved:.1f}s ({saved/60:.1f} min) of dead air -> {args.edl_out}"
    )


if __name__ == "__main__":
    main()
