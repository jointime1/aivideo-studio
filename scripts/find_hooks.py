#!/usr/bin/env python3
"""Viral Shorts/Reels Hook Finder for IT Хозяева AI Video Pro Studio v3.

Scans work/transcript.json and extracts the top 30–60s self-contained viral clips:
- Mode 1 (LLM): Calls any OpenAI-compatible API (OpenAI, OpenRouter, local Ollama/vLLM)
  or Gemini REST API when API key / --llm-url is provided.
- Mode 2 (Offline Heuristic): Zero-API Russian/IT retention scorer (numbers, multipliers,
  contrasts, rhetorical questions, speech energy & completeness) — works 100% offline.

Outputs work/short_candidates.json ready to feed straight into scripts/clip_shorts.py!
"""

from __future__ import annotations

import argparse
import json
import os
import re
import urllib.request
from pathlib import Path

HOOK_TRIGGERS = [
    r"\bна самом деле\b",
    r"\bглавн(?:ая|ый|ое)\b",
    r"\bошибк\w*\b",
    r"\bсекрет\w*\b",
    r"\bпочему\b",
    r"\bсколько стоит\b",
    r"\bдешевле\b",
    r"\bбыстрее\b",
    r"\bмиллион\w*\b",
    r"\bтысяч\w*\b",
    r"\bпроцент\w*\b",
    r"\bв \d+\s*раз",
    r"\bбесплатн\w*\b",
    r"\bпроблем\w*\b",
    r"\bреально\b",
    r"\bникогда\b",
    r"\bлайфхак\w*\b",
    r"\bкейс\w*\b",
]
NUMBER_RE = re.compile(r"\b\d+(?:[.,]\d+)?\s*(?:%|₽|\$|x|×|раз|тыс|млн|сек|мин|час)?", re.IGNORECASE)


def score_window_offline(text: str, duration: float) -> tuple[float, list[str]]:
    low = text.lower()
    reasons: list[str] = []
    score = 40.0

    # Ideal Shorts duration sweet spot (32–55s)
    if 32 <= duration <= 56:
        score += 12.0
    elif 24 <= duration <= 65:
        score += 6.0

    nums = NUMBER_RE.findall(text)
    if nums:
        score += min(20.0, len(nums) * 5.0)
        reasons.append(f"цифры ({len(nums)})")

    hits = 0
    for pat in HOOK_TRIGGERS:
        if re.search(pat, low):
            hits += 1
    if hits:
        score += min(24.0, hits * 6.0)
        reasons.append(f"триггеры удержания ({hits})")

    if "?" in text:
        score += 8.0
        reasons.append("вопрос-хук")

    words = text.split()
    wps = len(words) / max(1.0, duration)
    if 1.8 <= wps <= 3.6:
        score += 10.0
        reasons.append("динамичный темп")

    if text.strip().endswith((".", "!", "?")):
        score += 5.0

    return round(min(99.0, score), 1), reasons


def suggest_hook_title(text: str) -> str:
    sentences = [s.strip() for s in re.split(r"(?<=[.!?])\s+", text.strip()) if len(s.strip()) > 12]
    best = sentences[0] if sentences else text.strip()
    for s in sentences[:3]:
        if "?" in s or NUMBER_RE.search(s):
            best = s
            break
    words = best.split()
    return " ".join(words[:7]) + ("…" if len(words) > 7 else "")


def find_hooks_offline(
    segments: list[dict],
    min_dur: float,
    max_dur: float,
    top_k: int,
) -> list[dict]:
    candidates: list[dict] = []
    n = len(segments)
    for i in range(n):
        start = float(segments[i]["start"])
        texts: list[str] = []
        end = start
        for j in range(i, n):
            end = float(segments[j]["end"])
            texts.append(segments[j].get("text", "").strip())
            dur = end - start
            if dur < min_dur:
                continue
            if dur > max_dur:
                break
            joined = " ".join(t for t in texts if t)
            if joined.endswith((".", "!", "?")) or j == n - 1:
                score, reasons = score_window_offline(joined, dur)
                candidates.append({
                    "start": round(start, 2),
                    "end": round(end, 2),
                    "duration": round(dur, 1),
                    "score": score,
                    "hook_title": suggest_hook_title(joined),
                    "reasons": reasons,
                    "preview": joined[:240] + ("…" if len(joined) > 240 else ""),
                })
                break

    # Non-maximum suppression so selected Shorts don't overlap
    candidates.sort(key=lambda x: x["score"], reverse=True)
    picked: list[dict] = []
    for cand in candidates:
        if any(not (cand["end"] <= p["start"] or cand["start"] >= p["end"]) for p in picked):
            continue
        picked.append(cand)
        if len(picked) >= top_k:
            break
    return sorted(picked, key=lambda x: x["start"])


def find_hooks_llm(
    segments: list[dict],
    llm_url: str,
    api_key: str,
    model: str,
    min_dur: float,
    max_dur: float,
    top_k: int,
) -> list[dict]:
    compact = "\n".join(
        f"[{float(s['start']):.1f}-{float(s['end']):.1f}] {s.get('text', '').strip()}"
        for s in segments
        if s.get("text", "").strip()
    )
    prompt = (
        f"You are a senior Russian YouTube Shorts / Reels editor for an IT & AI community.\n"
        f"Pick the top {top_k} most viral, self-contained clips ({int(min_dur)}-{int(max_dur)}s each) "
        f"from the timestamped Russian transcript below.\n"
        f"Return STRICT JSON array of objects with keys: "
        f"start (float sec), end (float sec), score (0-100), hook_title (punchy Russian title <= 6 words), "
        f"reasons (array of short Russian strings).\n\nTranscript:\n{compact[:32000]}"
    )
    payload = json.dumps({
        "model": model,
        "temperature": 0.3,
        "messages": [{"role": "user", "content": prompt}],
    }).encode("utf-8")
    headers = {"Content-Type": "application/json"}
    if api_key:
        headers["Authorization"] = f"Bearer {api_key}"

    req = urllib.request.Request(llm_url, data=payload, headers=headers, method="POST")
    with urllib.request.urlopen(req, timeout=60) as resp:
        body = json.loads(resp.read().decode("utf-8"))
    content = body["choices"][0]["message"]["content"]
    m = re.search(r"\[.*\]", content, flags=re.DOTALL)
    if not m:
        raise ValueError("LLM response did not contain a JSON array")
    items = json.loads(m.group(0))
    for item in items:
        item["duration"] = round(float(item["end"]) - float(item["start"]), 1)
    return items[:top_k]


def main() -> None:
    p = argparse.ArgumentParser(description="Find viral 30–60s Shorts/Reels hooks from transcript.json")
    p.add_argument("transcript", type=Path, help="Path to work/transcript.json")
    p.add_argument("--out", type=Path, default=Path("work/short_candidates.json"))
    p.add_argument("--top", type=int, default=5)
    p.add_argument("--min-dur", type=float, default=28.0)
    p.add_argument("--max-dur", type=float, default=58.0)
    p.add_argument("--llm-url", default=os.environ.get("LLM_API_URL", ""), help="OpenAI-compatible /chat/completions URL")
    p.add_argument("--llm-model", default=os.environ.get("LLM_MODEL", "gpt-4o-mini"))
    args = p.parse_args()

    data = json.loads(args.transcript.read_text(encoding="utf-8"))
    segments = data.get("segments", [])
    if not segments:
        raise SystemExit("[find-hooks] No segments in transcript.")

    api_key = os.environ.get("OPENAI_API_KEY", "")
    llm_url = args.llm_url or ("https://api.openai.com/v1/chat/completions" if api_key else "")

    candidates: list[dict] | None = None
    if llm_url:
        try:
            print(f"[find-hooks] Scoring transcript via LLM ({args.llm_model}) ...")
            candidates = find_hooks_llm(
                segments, llm_url, api_key, args.llm_model, args.min_dur, args.max_dur, args.top
            )
        except Exception as exc:
            print(f"[find-hooks] LLM call failed ({exc}), falling back to offline Russian scorer.")

    if not candidates:
        print("[find-hooks] Running offline Russian/IT retention heuristic scorer ...")
        candidates = find_hooks_offline(segments, args.min_dur, args.max_dur, args.top)

    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(json.dumps(candidates, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"\n[find-hooks] Top {len(candidates)} Shorts candidates -> {args.out}:")
    for idx, c in enumerate(candidates, 1):
        print(
            f"  #{idx} [{c['start']:.1f}s - {c['end']:.1f}s] ({c['duration']}s) "
            f"score={c.get('score')} | {c.get('hook_title')}"
        )


if __name__ == "__main__":
    main()
