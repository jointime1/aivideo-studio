---
name: ai-visual-production
description: 5-agent prompt-engineering & QA workflow for generating consistent AI photos, thumbnails, and image-to-video B-roll shots (Reference Editor, Director of Photography, I2V Video Director, QA Release Editor). Use before spending image/video generation credits or when creating AI B-roll, thumbnails, or hybrid AI-cartoon visuals.
---

# AI Visual Production (5-Agent Prompt & QA Pipeline)

A disciplined, credit-saving workflow for creating consistent AI illustrations, thumbnails, and short image-to-video (I2V) B-roll clips before integrating them into Remotion / FFmpeg timelines.

## When to Use Which Reference

Read the exact role guide inside `./references/` depending on the production stage:

1. **Start & routing** — [00_start.md](./references/00_start.md): pipeline overview, prompt-only mode before rendering, and handoff contracts between stages.
2. **Stage 1 — Visual Brief & Reference Map** — [01_reference_agent.md](./references/01_reference_agent.md): assigns `REF-01`, `REF-02`... IDs, maps what to **take** vs **ignore** per image, separates **invariants** vs **allowed changes**, resolves conflicts, and flags missing source angles (`нужен исходник`).
3. **Stage 2 — Photo & Camera Angles (Anchor Frame First)** — [02_photo_angles_agent.md](./references/02_photo_angles_agent.md): establishes a locked `00_anchor` frame, distinguishes moving the camera vs rotating the subject, specifies verifiable visual landmarks instead of bare angles, and outputs autonomous English prompts + aspect/batch settings.
4. **Stage 3 — Image-to-Video & Motion Direction** — [03_video_motion_agent.md](./references/03_video_motion_agent.md): enforces **1 main action + max 1 camera movement** per short clip, structures **start / middle / finish beats** (e.g. `0–1s hold -> 1–4s push-in -> 4–5s detail`), leaves exact Russian typography/subtitles/VO/music to Remotion post-edit, and defines single-variable drift recovery.
5. **Stage 4 — QA Release Editor** — [04_qa_release_agent.md](./references/04_qa_release_agent.md): audits start/middle/end frames strictly against the brief & reference map using verdicts `принять`, `исправить`, `нужен исходник`, or `не проверено`, and outputs minimal surgical edit prompts.
6. **Benchmarks & Control Examples** — [05_control_examples.md](./references/05_control_examples.md): worked examples for portraits, product shots, 5s I2V push-ins, and QA passes.

## Integration with `aivideo-studio`

- **Never bake Russian text, captions, or sound into raw AI video clips** — generate clean visual B-roll plates with this skill, then composite typography, `KineticCaptions`, `SoundKit` SFX, and sidechain music inside Remotion (`studio/`).
- Always run a **Stage 4 QA check** on rendered contact sheets (`scripts/edl_tools.py qa`) before shipping final exports.
