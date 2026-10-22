# CIP Spin & Throw Challenge

Booth game for the Common ICT Programme. **Part 1, Spin:** the existing wheel-of-fortune quiz. **Part 2, Throw:** pinch-and-throw darts with the webcam (in progress). The full plan is in the *CIP Spin & Throw Challenge — Architecture and Build Plan* doc.

This folder is **Phase 0**: the wheel moved into the shared project, working offline, with the session controller skeleton and the webcam check.

## Run it

1. Copy your `nodejs` folder (the one `run.bat` used before) into this folder.
2. Double-click **`run.bat`**. The first run installs new packages, so it needs internet once. Chrome opens at http://localhost:3000.

Your questions and layout carry over: they are saved in Chrome for `localhost:3000`, the same address as before.

## Make it work with Wi-Fi off

Double-click **`fetch-media.bat`** once, with internet. It saves the question images, theme song, background video, logo and the hand-tracking model into `public/`, so nothing is loaded from the internet at the booth. It is safe to run again; files already saved are skipped.

Your current bank lives in Chrome, so include it: in the admin panel, **Export Bank** and **Export Config**, then drag both JSON files onto `fetch-media.bat`.

Already offline with no extra steps: the styling (Tailwind), the Inter font, icons, sounds and the hand-tracking engine.

### If a file will not download

`fetch-media` reports any file it could not save. A link that opens a web page instead of the file (some cloud-drive "share" links do this) is reported as such. To add a file by hand:

1. Put the file in `public/media/`, e.g. `public/media/cip-song.mp3`.
2. Add a line to `content/media-map.json`, mapping the original URL to it:
   `"https://od.lk/s/MjBfMzEwNjY4Mjdf/CIP_song.mp3": "/media/cip-song.mp3"`

## Make your bank the project default

The game starts from `content/questions.json` and `content/settings.json` when Chrome has nothing saved (e.g. on a new laptop). To make your edits the default, save **Export Bank** as `content/questions.json` and **Export Config** as `content/settings.json`.

To throw away what Chrome has saved and start again from these files, open http://localhost:3000/?reset=1, or use the developer menu below.

## Phase 0 check (your part)

1. Press the **`` ` ``** key (top-left of the keyboard) to open the developer menu, then click **throw**. Or open http://localhost:3000/?stage=throw.
2. Allow the camera. The first time, the tracker tests the graphics card and the processor and keeps the faster one (this can take ~10 s once; later starts take ~2 s).
3. Hold a hand up 1.5–2 m away. A white skeleton should follow it; pinch thumb and first finger and the line between them turns red.
4. Note down from the right-hand panel: **Tracking rate** (target 25+ fps), **Camera** fps, **Tracking time**, **Engine** and its start-up test numbers.
5. Try the booth lighting; take 2 photos of the setup.

## Stopping the game and the camera

- **Camera:** it is on only while the webcam check is on screen. It turns off when you leave that screen, switch to another tab, minimise Chrome, or close the tab.
- **The game itself:** close the black `run.bat` window (or press Ctrl+C in it, then Y). Any game tab left open then stops working.
- **Camera light still on?** Look for a tab with a camera icon: press Ctrl+Shift+A in Chrome and type `localhost` to list every game tab. In Windows, Settings → Privacy & security → Camera shows which app used the camera recently.

## Developer menu and shortcuts

| Key / address | What it does |
| --- | --- |
| `` ` `` | Opens the developer menu: jump to any stage, switch **freeplay** / **challenge**, reset the session, reload content from the project files |
| `?stage=throw` | Opens a stage directly (`attract`, `spin`, `dartsEarned`, `tutorial`, `throw`, `reveal`, `claim`). It is used once and removed from the address, so a reload goes back to the wheel |
| `?reset=1` | Forgets the bank and layout saved in Chrome and reloads from `content/` |
| `?delegate=cpu`, `gpu` or `auto` | Forces the tracking engine, or re-runs the start-up test |

**Modes.** *Freeplay* (the default) is the wheel exactly as before: endless spins. *Challenge* previews the full flow: start screen, 3 questions, "You earned N darts" (one per correct answer, minimum 1), pinch tutorial, webcam check, card, QR claim, next player. The screens after the quiz are placeholders until their phases are built; each is labelled with its phase.

## What changed in the existing code

- **Offline:** Tailwind and the Inter font are installed locally instead of loaded from the internet; the AI Studio import map, the unused Gemini key file and the missing `index.css` link are removed. Media goes through `lib/media.ts`, which swaps in downloaded copies.
- **Content:** the starting bank and settings are files in `content/` (previously one blank question in `constants.ts`). The logo address is now a setting (`logoUrl`).
- **Answer check** moved unchanged into `lib/answers.ts`. Sounds and confetti now play once: React's development mode was running them twice.
- **Build fix:** `npm run build` failed on a type error (the question screen was passed zoom settings it did not declare). It now builds.
- **`run.bat`** re-installs packages when they change, and no longer stops after the first install (it was missing `call`).
- **New:** `Root.tsx` (stage router), `session/` (session controller), `screens/` (placeholders, developer menu), `throw/` (camera, hand tracker, webcam check), `scripts/` (offline helpers).

## For developers

```
npm test            # unit tests (session rules, answer check, media, pinch ratio)
npm run build       # type-check and production build
npm run fetch-media # same as fetch-media.bat
```

Pinned: `@mediapipe/tasks-vision` 1.1.1. Its WebAssembly files are copied into `public/mediapipe/wasm` automatically on install. During testing the library also tried to reach `odml.pa.googleapis.com` (Google's usage reporting for MediaPipe, see goo.gle/mediapipe-privacy); offline that request simply fails and tracking is unaffected.
