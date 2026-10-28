Booth snapshot **7c**, as delivered on Mon 26 Oct 2026, 14:10 (Singapore time).

**From the README (new or updated)**
- Two kinds of code. Every card has a 9-character code (e.g. `K7Q-29X-MAP`) that *is* the card (role, edition, accuracy, quiz score and card number, with a check letter that catches typos), so it works with no database and…
- Card numbers (#0001, #0002, …) keep counting on this laptop across days. With the database, the count also picks up from the highest number saved online, so clearing Chrome never repeats a number.
- Card website (free, one-time setup, GitHub Pages)
- Card database and wall (free, one-time setup, Firebase)

**Files**
- Added (12): `cards/firestore.ts`, `cards/nickname.test.ts`, `cards/nickname.ts`, `cards/outbox.ts`, `cards/store.ts`, `cards/wall.tsx`, `cards/words.test.ts`, `cards/words.ts`, `content/firebase.json`, `firestore.rules`, `screens/DatabaseSection.tsx`, `wall.html`
- Changed (17): `README.md`, `Root.tsx`, `cards/booth.ts`, `cards/viewer.tsx`, `package-lock.json`, `package.json`, `run.bat`, `screens/CardReveal.tsx`, `screens/Claim.tsx`, `screens/RecentCards.tsx`, `screens/StaffMenu.tsx`, `scripts/build-site.mjs` and 5 more

Download **Source code (zip)** below, or the attached `spin-throw-phase7c.zip` (the exact file that was handed over). Each phase is a complete booth; you only need the one you want.