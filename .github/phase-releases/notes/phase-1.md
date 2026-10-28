Booth snapshot **1**, as delivered on Thu 22 Oct 2026, 09:09 (Singapore time).

**From the README (new or updated)**
- How the game flows (challenge mode)
- The staff menu (` key)
- Testing shortcuts
- What changed in your wheel's code
- Joining the flow (`App.tsx`): two optional hooks, `onAnswered` and `onResultClosed`, so the game knows each answer and when the result screen closes. Nothing else in the wheel's behaviour depends on them.
- Offline media (`App.tsx`, `QuestionModal.tsx`): image, logo, video and song addresses pass through `lib/media.ts`, which uses the downloaded copy when there is one. Downloaded question images also show when Chrome report…
- Bug fix, answer check: moved into `lib/answers.ts`. An answer that is a small number (e.g. "3") was also read as option number 3, so the 4th option was marked right too. Your other answers are checked exactly as before.
- Bug fix, double sounds: in development (`npm run dev`) every sound played twice and an answer would have been counted twice. The answer handling now runs once.

**Files**
- Added (6): `input/buttons.test.ts`, `input/buttons.ts`, `screens/DartsEarned.tsx`, `screens/StaffMenu.tsx`, `session/settings.test.ts`, `session/settings.ts`
- Changed (8): `README.md`, `Root.tsx`, `scripts/fetch-media.mjs`, `session/SessionContext.tsx`, `session/session.test.ts`, `session/session.ts`, `styles.css`, `throw/WebcamSpike.tsx`
- Removed (1): `screens/DevBar.tsx`

Download **Source code (zip)** below, or the attached `spin-throw-phase1.zip` (the exact file that was handed over). Each phase is a complete booth; you only need the one you want.