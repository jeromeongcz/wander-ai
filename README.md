# Wander Studio

A small local-first cartoon drama studio. Create a story, plan scenes with the local Codex CLI, direct a Three.js performance, and review or export the result.

## Run

Requirements are Node.js 22 or newer and a WebGL-capable browser.

On Windows, double-click `Start-Wander-Studio.cmd`. It installs dependencies if needed, starts the local server and opens your browser. Keep its window open while using the studio.

```sh
npm ci
npm run dev
```

Open http://127.0.0.1:4320. Set the PORT environment variable to change the port. This avoids the commonly used WanderHub port 4318.

```sh
npm test
npm run build
npm run preview
```

## Workflow

1. **Story** stores the premise, language, aspect ratio, voice preference and target duration. Generate a proposal using the locally installed, signed-in Codex CLI, or copy the director prompt into ChatGPT and import its JSON. Review and explicitly apply the proposed timeline.
2. **Produce** previews the Three.js scene. Select a scene to edit its action, camera framing, cast, speaker, duration and caption. Script notes retain narration and dialogue. Add or remove scenes and scrub the timeline.
3. **Review & export** accepts an optional audio track and records the canvas as WebM in real time. Captions are burned in. Export depends on browser MediaRecorder and canvas capture support.

Target duration defaults to **AI decide** for new projects. Choose **Set duration** to specify seconds. **Save as draft** creates a separate snapshot of the project and its audio, available under Story → Saved drafts.

Projects are saved in browser local storage. Audio is stored in IndexedDB per project. Download project JSON for a portable copy of the script and scene plan. Audio is not included in JSON. Browser storage can be cleared by the browser or user.

## Codex planning

Install and sign in to the Codex CLI on the machine running the server. The Generate with Codex button invokes `codex exec` with a read-only sandbox and sends the project brief through stdin. No OpenAI API key is used by this app. The CLI uses its own authentication and service configuration. The local server binds to loopback and accepts planning requests from its own origin. Planning can take up to three minutes.

The app does not install or authenticate Codex. If the CLI is unavailable or not signed in, use the prompt and JSON import workflow. The browser smoke test does not call a live AI service.

## Prototype capabilities

The current stage contains a living room, TV, popcorn and up to two seated characters. Actions include watching, eating popcorn, crying, talking and reacting with surprise. Three camera framings and landscape or portrait output are available. The second character currently shares the primary character's rig and has a different shirt color. Acting and hand contact are procedural and need further polish.

This is a foundation for the simplified workflow. Additional locations, distinct character identities, walking and interaction libraries, generated voice synthesis, and automatic lip-sync from recorded speech remain future work. Narrator preference and script notes are planning data; supply a recorded audio track for audible narration.

## Sample

`samples/Watching-the-Movie-3D.mp4` is a 15-second, silent, 1280 × 720 demonstration. It is rendered from the same Three.js stage used by the app. The sample is encoded at 24 fps from 16 fps source frames.

To render the sample again, install Playwright Core and make a Chromium executable and FFmpeg available. Set CHROME_PATH and optionally PLAYWRIGHT_MODULE and FFMPEG_PATH, then run `node scripts/render-sample.mjs`. The script renders frames offline, so it does not depend on real-time browser speed.

## Verification

`npm test` covers project validation and timeline behavior. The optional `scripts/browser-smoke.mjs` runs an offline browser smoke test with Playwright Core. Set PLAYWRIGHT_MODULE to the module's index.mjs path and CHROME_PATH to the browser executable. Set EXPORT_PATH to also test real-time video export. Browser export quality depends on GPU speed and tab visibility.
