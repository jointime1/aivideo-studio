#!/usr/bin/env python3
"""Smart YouTube-paced Silence & Filler-Word Tightener for EDL JSONs (v3).

Takes an EDL JSON + Silero VAD/FFmpeg silences.json (+ optional transcript.json)
and splits long 'source' clips around:
- dead pauses longer than --min-pause (default 0.95s), preserving natural --keep-pad (0.22s each side)
- isolated Russian/English hesitation fillers ('эээ', 'ммм', 'ааа', 'uh', 'um') when --remove-fillers is enabled

Safely merges overlapping cut zones, guards against micro-stutter clips (< 0.25s),
and accurately remaps any overlays attached to source clips onto the exact tightened sub-clip.
"""

from __future__ import annotations

import argparse
import json
import re
from pathlib import Path

FILLER_PATTERNS = {
    "ээ", "эээ", "ээээ", "э",
    "мм", "ммм", "мммм", "эм", "эмм",
    "аа", "ааа", "аааа",
    "ам", "амм",
    "uh", "uhh", "um", "umm", "er", "erm",
}


def collect_filler_cuts(transcript: dict, pad_gap: float = 0.12) -> list[tuple[float, float]]:
    """Find standalone hesitation filler words bounded by short pauses so cutting them sounds natural."""
    words: list[dict] = []
    for seg in transcript.get("segments", []):
        for w in seg.get("words") or []:
            txt = re.sub(r"[^\wа-яА-ЯёЁ-]+", "", w.get("word", "").strip().lower())
            if txt:
                words.append({"norm": txt, "start": float(w["start"]), "end": float(w["end"])})

    cuts: list[tuple[float, float]] = []
    for i, w in enumerate(words):
        if w["norm"] not in FILLER_PATTERNS:
            continue
        dur = w["end"] - w["start"]
        if dur < 0.14 or dur > 1.2:
            continue
        prev_gap = w["start"] - words[i - 1]["end"] if i > 0 else 1.0
        next_gap = words[i + 1]["start"] - w["end"] if i + 1 < len(words) else 1.0
        # Only remove when clearly isolated on at least one side so we never chop inside fluid speech
        if prev_gap >= pad_gap or next_gap >= pad_gap:
            cuts.append((round(max(0.0, w["start"] - 0.03), 3), round(w["end"] + 0.03, 3)))
    return cuts


def merge_intervals(intervals: list[tuple[float, float]], gap_tol: float = 0.08) -> list[tuple[float, float]]:
    if not intervals:
        return []
    merged: list[tuple[float, float]] = []
    for a, b in sorted(intervals):
        if b <= a:
            continue
        if merged and a <= merged[-1][1] + gap_tol:
            merged[-1] = (merged[-1][0], max(merged[-1][1], b))
        else:
            merged.append((a, b))
    return merged


def tighten_clip(
    clip: dict,
    silences: list[dict],
    min_pause: float,
    keep_pad: float,
    filler_cuts: list[tuple[float, float]] | None = None,
    min_clip_dur: float = 0.25,
) -> list[dict]:
    start = float(clip["start"])
    end = float(clip["end"])

    cuts: list[tuple[float, float]] = []
    for s in silences:
        if float(s["duration"]) < min_pause:
            continue
        c0 = max(start, float(s["start"]) + keep_pad)
        c1 = min(end, float(s["end"]) - keep_pad)
        if c1 - c0 >= 0.35:
            cuts.append((round(c0, 3), round(c1, 3)))

    if filler_cuts:
        for f0, f1 in filler_cuts:
            c0 = max(start, f0)
            c1 = min(end, f1)
            if c1 - c0 >= 0.14:
                cuts.append((round(c0, 3), round(c1, 3)))

    cuts = merge_intervals(cuts)
    if not cuts:
        return [clip]

    intervals: list[tuple[float, float]] = []
    cur = start
    for c0, c1 in cuts:
        if c0 - cur >= min_clip_dur:
            intervals.append((round(cur, 3), round(c0, 3)))
        cur = max(cur, c1)
    if end - cur >= min_clip_dur:
        intervals.append((round(cur, 3), round(end, 3)))

    if not intervals:
        return [clip]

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
    p.add_argument("--transcript", type=Path, default=None, help="Optional transcript.json for filler removal")
    p.add_argument("--remove-fillers", action="store_true", help="Trim isolated hesitation fillers ('эээ', 'ммм', 'uh')")
    p.add_argument("--min-clip-dur", type=float, default=0.25, help="Avoid micro-stutter clips shorter than this")
    args = p.parse_args()

    edl = json.loads(args.edl_in.read_text(encoding="utf-8"))
    silences = json.loads(args.silences_json.read_text(encoding="utf-8"))

    filler_cuts: list[tuple[float, float]] = []
    if args.remove_fillers and args.transcript and args.transcript.exists():
        transcript = json.loads(args.transcript.read_text(encoding="utf-8"))
        filler_cuts = collect_filler_cuts(transcript)
        print(f"[silence-tightener] Found {len(filler_cuts)} isolated hesitation fillers to trim.")

    orig_dur = 0.0
    new_dur = 0.0
    new_clips = []

    for clip in edl["clips"]:
        if clip.get("type", "source") != "source":
            new_clips.append(clip)
            continue
        orig_dur += float(clip["end"]) - float(clip["start"])
        tight = tighten_clip(
            clip,
            silences,
            args.min_pause,
            args.keep_pad,
            filler_cuts=filler_cuts,
            min_clip_dur=args.min_clip_dur,
        )
        for tc in tight:
            new_dur += float(tc["end"]) - float(tc["start"])
        new_clips.extend(tight)

    edl["clips"] = new_clips
    args.edl_out.write_text(json.dumps(edl, ensure_ascii=False, indent=2), encoding="utf-8")
    saved = orig_dur - new_dur
    print(
        f"[silence-tightener] {len(new_clips)} clips | "
        f"saved {saved:.1f}s ({saved/60:.1f} min) of dead air/fillers -> {args.edl_out}"
    )


if __name__ == "__main__":
    main()
