# Phase 2 — Ang Pangalan sa Sobre

An original 120-second Tagalog family drama. Mara mistakes her mother's hesitation to sign a graduation invitation for disapproval. Her mother's notebook reveals that she has been practicing Mara's name because she never learned to read or write.

## Files

- `project.json` is the importable 24-shot Wander Studio project.
- `narration.json` contains the 12 timed narration passages.
- `captions.srt` contains the Tagalog captions.
- `render.mjs` renders the Three.js stage frame by frame.
- `prepare-audio.py` creates a local synthetic narration preview and captions.
- `finish.py` burns captions and mixes the narration into the final MP4.

## Production

The video is 1280 × 720, 24 fps, H.264/AAC. The picture was sampled at 8 fps and encoded at 24 fps. The narration uses FFmpeg's English SLT voice reading Tagalog text. It is a temporary voice track, and Filipino pronunciation needs review. Character voices and mouth motion are not independently synchronized to speech. The two characters share a base rig.

For a better voice pass, record a Filipino narrator and replace the 120-second narration track before running `finish.py`. The captions are timed in five-second intervals.

## Rebuild

With Node.js, Python, FFmpeg, Playwright Core and Chromium available, set CHROME_PATH and optionally PLAYWRIGHT_MODULE. From this folder run `node render.mjs`, then `python prepare-audio.py` and `python finish.py`. Run `npm ci` at the repository root first.
