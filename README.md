# CIP Spin & Throw Challenge

Booth game for the Common ICT Programme. **Part 1, Spin:** your wheel-of-fortune quiz, unchanged; each correct answer earns a dart (minimum 1). **Part 2, Pinch and Throw:** darts thrown with your hand in front of the webcam (in progress; for now it is throw practice on a dartboard). The full plan is in the *CIP Spin & Throw Challenge — Architecture and Build Plan* doc.

This folder covers **Phases 0 to 4, and the start of Phase 7**: your wheel works offline and is joined into the game flow, with button-panel support and a staff menu; Part 2 has throw practice (pinch, aim, throw; the dart flies and scores), which also collects hand data for tuning. **The wheel's own design and behaviour are as you built them.**

## Run it

1. Copy your `nodejs` folder (the one `run.bat` used before) into this folder.
2. Double-click **`run.bat`**. The first run after an update installs new packages, so it needs internet once. Chrome opens at http://localhost:3000.

Your questions and layout carry over: they are saved in Chrome for `localhost:3000`.

**Installing an update:** close the black `run.bat` window, copy everything from the new zip's `spin-throw` folder over your folder (your `nodejs`, `node_modules` and downloaded `public/media` and `public/models` stay), then double-click **`fetch-media.bat`** once. It re-links your downloaded media in a second, without internet. Then start `run.bat` again.

**Checking the offline media:** double-click **`check-media.bat`**. It lists what is downloaded, what is missing (those still load online only) and what is no longer used, such as pictures of questions that were changed or removed. Answer Y to move the unused ones to `public/media/_unused` (nothing is deleted). Questions edited in Game Admin live in that laptop's browser: export the bank and drag the file onto the .bat so its pictures count too.

## How the game flows (challenge mode)

Start screen (press OK) → **your wheel** for the set number of questions → "N darts!" (one per correct answer, minimum 1; moves on after 8 s or on OK) → Pinch and Throw intro → throw practice → card → QR → next player. Screens after the darts are placeholders until their phases are built; each says which phase.

The wheel tells the game two things only: each answer (right or wrong), and when its result screen is closed. After the last question's result is closed, the game moves on to the darts.

## IT career cards (Phase 7, in progress)

After the darts, each player gets a collectible ./level_upIT career card: one of 25 School of Infocomm careers, 5 for each of the 5 diplomas, in one of five editions (Common, Uncommon, Rare, Epic, Legendary). The diploma is drawn first (each equally likely), then a career within it, so every diploma has equal standing even if more careers are added later. A better result (60% dart accuracy + 40% quiz) improves the odds of a rarer edition, never the career.

**The reveal:** the card arrives face-down with a glow in its edition's colour (longer for rarer cards), spins, and lands face-up. Rare and up get a light burst; Epic and Legendary get confetti and a fanfare. Then it drifts gently so the holographic shine shows. [ENTER] continues to the claim screen.

**The card:** the finished career card picture, in a thin frame in the edition's colours with the edition and card number underneath; the back is the shared ./level_upIT back with the player's accuracy and quiz score. It's a 3D holographic card. It tilts towards the mouse, follows a finger dragging it, or follows the phone's tilt, with the light layers moving with it. Tap it to flip between front and back. On phones the card follows the phone's tilt by itself (iPhones ask once, on the first tap); on the big screen and the booth it drifts gently on its own. Every card has glare; Uncommon and up have a shine sweep, Epic has rainbow foil on the picture, and Legendary has foil over the whole card plus glitter. The effect is our own code, inspired by the look of simeydotme/pokemon-cards-css; none of its code is used (that project is GPL-3.0).

**Card pictures:** the owner-approved cards from the production repository (`level-upit-career-cards`, folder `final/`). They become `public/cards/01.webp` … `25.webp` and `back.webp` (720 × 1080 copies for phones, about 160 KB; a `.png` of the same name also works), plus `01-thumb.webp` … (240 × 360, about 25 KB) for the phone collection, so a full set of 25 loads in about 0.6 MB instead of 4 MB. Until a career's picture is there, the card shows a placeholder with that career's title, description, skills and ability in the same layout. Careers and wording live in `cards/roles.ts`, matching the production content and owner overrides.

**Taking the card home (QR code):** after the reveal, the claim screen shows a big QR code and the card's code. The phone opens the card website with the card on it: tilt it, turn it over, **Save picture** (puts it in the phone's photos), and the code to keep. Kids without a phone write the code down and type it in on the card website later, from any phone or computer. The card website remembers every card opened on that phone under "Cards on this phone".

- **Two kinds of code.** Every card has a 9-character code (e.g. `K7Q-29X-MAP`) that *is* the card (role, edition, accuracy, quiz score and card number, with a check letter that catches typos), so it works with no database and no internet at the booth. Once the free card database is set up (below), the claim screen shows an easier **word code** instead, e.g. `BRAVE-PENGUIN-42`: two words and the card number at its station (station 2 and up add the station, e.g. `BRAVE-PENGUIN-2-42`). Typing it forgives capitals, spaces and small spelling slips ("brave pengiun 42" works).
- **Time to scan:** the claim screen stays up for 90 seconds by default (staff menu → **Claim screen time**: 45 s, 60 s, 90 s, 2 min, or until Enter). Afterwards, the last 3 cards stay scannable on the start screen for 15 minutes ("Missed your card? Scan it here").
- **Card numbers** (#0001, #0002, …) keep counting on this laptop across days. With the database, the count also picks up from the highest number saved online, so clearing Chrome never repeats a number.

**My RP SOI Collection (on the phone):** every card a player opens on their phone is kept there. The card website's home page shows:
- four tabs under the title: **Cards** (**The set**: all 25 careers on one screen, one row per diploma, with "?" for careers not collected yet; or **All my cards**; plus "Add another card"), **Diplomas**, **Goals** (the milestones) and **Missions** (the card battle, below); the number of cards, careers collected (of 25) and best edition sit above them;
- one line per diploma (DTECH, DAAA, DCDF, DECM, DFT) with five dots and a count; tap a line to see its five careers: the ones collected, and what the others do;
- every card (tap to open), and five milestones (First card, Path explorer: a career from all 5 diplomas, Full set, Epic find, Collector: 10 careers).
**Save as a picture** saves the whole collection as one image; **Save my link** gives one link that brings all the cards back on any phone, even after the browser is cleared.

**Unlock quiz at home:** in the collection's set, tapping a career not collected yet shows what it is and **Unlock it with a quiz**: three questions (what the job is or its signature ability, one of its skills, and its diploma or how CIP works), made fresh each try. All three right unlocks its **Explorer card** (up to **5 unlocks a day**, counted on the phone and reset at midnight; wrong tries don't count, and the set shows how many are left today): a cyan "Explorer" frame, no rarity, marked "Unlocked by quiz" (rarity editions are only won at the booth, and a booth card for that career shows in its place). Explorer cards open in 3D, can be saved as pictures, count towards diplomas and milestones (plus a "Quiz whiz" milestone), and travel in the collection link. Everything runs on the phone: no database and no extra data. Questions are made from `cards/roles.ts` and `cards/pathwayContent.ts` (`cards/quiz.ts`).

**Level Up: Missions (card battle on the phone):** a single-player, turn-based game in the collection's **Missions** tab, using the player's own cards. A **🎮 Play Missions** button on every card page opens it. Nothing runs at the booth. Enemies are real workplace problems, two per diploma, plus a boss:
- **Missions:** DTECH 💥 *Launch-day crash*, 🐛 *Bug swarm*; DAAA 🗂️ *The messy spreadsheet*, 🤖 *Chatbot gone wrong*; DCDF 🎣 *Phishing wave*, 🕵️ *Mystery login at 3 am*; DECM 🎫 *Concert ticket rush*, 📡 *Wi-Fi down in the hall*; DFT 💸 *Suspicious payments*, 📜 *New rules deadline*. The boss, 🌃 *City-wide outage*, opens after 4 missions are cleared.
- **Rounds:** pick up to 3 cards (cards with a matching skill glow green with "×2"). Each round, **every card acts once**, in any order: tap a card, then one of its four skills. A used skill **recharges for 2 rounds** (a ring counts down on the button), so players have to switch skills and cards. When every card has moved, the problem strikes back (red flash and a banner: it grows 📈, the deadline comes sooner ⏱️, or a card is busy next round 😵). Missions last 5 rounds (the boss 6).
- **Skill types:** every skill has a type (🛠️ Build, 📊 Data, 🛡️ Secure, 🌐 Connect, 🧭 Plan, 💳 Finance); every mission is weak (×2) to two types and resists (×½) one. Each type is a weakness in 3–4 of the 10 missions, so no kind of career is favoured.
- **Signature skill:** each career has one skill no other career has (a gold button) (Debugging, Visualisation, Firewalls, Routing, Payments, …): ×1.3, never resisted, but 3 rounds to recharge.
- **Balance:** careers with fewer skill types (specialists) hit harder; all-rounders match more missions. (The combo and mix bonus from earlier versions were removed to keep the game simple.) A small per-career power tweak (`CAREER_TUNE` in `engine.ts`) evens them out: with just the CIP Student beside it, every career wins about 2 in 3 to 9 in 10 missions for a typical player (checked by simulated games in `battle.test.ts`; `careerStrengths()` and `missionPassRates()` in `sim.ts` print the numbers). A typical player with 3 Common cards passes about 9 in 10 missions and gets 3 stars about 4 in 10. With one card plus the CIP Student, a typical player passes about half the missions with an Explorer card, 7 in 10 with a Common, and nearly all with a Rare or better; a careless tapper fails most of them.
- **Timing tap:** after choosing a skill, a needle swings across a bar: tap in the green for **PERFECT ×1.5**, yellow is good, red is "Oops ×0.6".
- **⚡ Glitch:** each round one skill type does ×1.5 (shown on the problem and in the "Round 2" banner), so the best move changes every round.
- **🚨 Curveball:** in round 2 the problem throws a question: "The bot is making up fake facts! Who would you call?" with two career cards and 10 seconds. The right career gives **Expert help** (+2 power and ★ charge for the team this round); either way it shows what that career does.
- **★ Special move:** each card's signature ability has a charge meter that fills with every hit (faster with PERFECT and ×2 hits, and a right curveball answer). When it's full it glows **Ready!** and can be used again and again: 💥 3× hit, 🛡️ block the next threat, 🎯 +50% for 3 hits, ⚡ team +3 for 2 rounds, or ⏱️ +1 round. All but the 3× hit are free (they don't use the card's move).
- **Power:** set by edition (Explorer 3, Common 4, Uncommon 5, Rare 6, Epic 7, Legendary 8; the CIP Student 3). Smaller teams face a smaller problem.
- **Stars and card packs:** 3 stars with 2+ rounds to spare, 2 with 1, 1 in the last round. **A 3-star win earns a card pack**, and **beating the boss** earns a **Boss reward pack**. **Swipe across the top to tear it open** (or tap it): the top flies off, light spills out, and the card rises and spins face-up. The career is **random** (a diploma first, then one of its careers, so every diploma is equally likely, as at the booth). A career the player doesn't have joins the collection as an **Explorer card**; **a duplicate gives that career ⚡+1 power** (up to +3; shown as "+1" next to its power when picking a team). Booth editions (Common to Legendary) still only come from the booth.
- **Career ranks:** every card starts as an **Intern**. Beating the boss **promotes** every card in the team one rank (Junior → Senior → Lead, +2 power each), with a spinning-card promotion scene. Ranks show as chevrons on the cards. The boss gets tougher for higher-ranked teams; it has no weak spot, but each skill type used for the first time hits ×2.
- **After each mission:** stars, perfect/curveball badges, the **star player** with "A day as a …" in a speech bubble (from `cards/pathwayContent.ts`), and **💼 In real life** (one line on who really handles it).
- **Three levels per mission:** 🟢 **Intern** (smaller problem, 2-choice curveball), 🟠 **Pro** (bigger problem that grows faster, 3-choice curveball) and 🔴 **Expert** (biggest problem, 1 round less, two ⚡ glitches each round). Each level has its own 3 stars (99 stars in all); Pro opens after any Intern win on that mission, Expert after a Pro win. **Team power** (the cards' ⚡ added up) has a limit on the easier levels: Intern ⚡17 (three Common cards fit), Pro ⚡23 (Rare cards fit), Expert any team. A team over the limit is **overqualified**: it can still play, but earns at most ★ and no card pack, so strong cards have to prove themselves on Expert. The team screen shows a power bar and a warning. (Simulated typical player, random 3-card teams: Intern with Common cards passes about 9 in 10; Pro with Common cards about 2 in 3, with Rare cards nearly all; Expert with Common cards about 1 in 5, Rare about 2 in 3, Legendary about 9 in 10, and ★★★ on Expert is rare.)
- **Card packs** come from the **first** ★★★ on each mission's Pro and Expert level (not overqualified), the **first** boss win on each level (promotions happen on every boss win), and the first daily challenge win each day. That's 23 one-time packs plus one a day, so packs alone fill most but not all of the set; the quiz fills the rest.
- **📅 Daily challenge:** one mission a day, the same for everyone that day (worked out from the date; no server), at Pro difficulty with no power limit and a twist: 🚫 no skills of one type, ⚡ mega glitch (×2.25), 🧍 solo (1 card only), ⏩ rush job (1 round less), 🔕 no special moves, The first win of the day gives a **Daily pack** and keeps a 🔥 streak going.
- **♾️ Endless shift:** pick a team and fix random problems one after another, each a bit bigger than the last; stop or lose to end the shift. The most problems fixed is saved as your best.
- **🏅 Career medals:** winning a level with a career quietly earns it a medal (🥉 Intern, 🥈 Pro, 🥇 Expert), shown as a small badge on the team screen.
- **One thing at a time:** a first-time player only sees the missions (no levels, no power limit). **Levels** appear after the first win, the **daily challenge** after 3 missions are cleared, and the **endless shift** after the boss is beaten; each arrives with a "New!" badge, and one line under the title says what unlocks next.
- **First mission tips:** no rules page; three tap-along tips ("Tap a skill", "Next card! Each card acts once a round", "Used skills recharge · ★ fills up") and a hint on the timing bar.
- **Starter card:** everyone has a **CIP Student** (Build, Data, Connect, Plan), so a player with one card can still play.
- **Data:** everything runs on the phone; no database and no extra downloads. Progress (stars per level, ranks, XP, medals, daily streak, shift best) is a few hundred bytes in the browser; recruited careers are Explorer cards, so they travel in **Save my link**. Mission text and curveball questions are in `cards/battle/missions.ts` (drafts for the course teams to check); skill types and abilities in `cards/battle/types.ts`; the rules and all tuning numbers in `cards/battle/engine.ts`, tested with simulated players in `battle.test.ts` (the careers that really do each job win it; good timing earns 2–3 stars; one matching card plus the CIP Student can win).

**Player names and the big screen** (needs the card database): after "Press to start", each player gets a fun player name automatically (e.g. "Neon Falcon"). [ENTER] plays with it, [A] gives another, [D] lets them type their own nickname (checked for rude words). When their card is revealed, it goes straight to the big screen with that name; no typing or phone needed. Cards made before this, or without a name, can still join from the phone.

**Several game stations, one big screen:** run the game on each laptop, sign each one in (staff menu → Database and wall) and give each a different **Station number** (staff menu → Cards and QR codes). Card numbers then never clash (station 2's cards are #2-0001, #2-0002, …). When several players' cards arrive together, the wall gives each a turn in the spotlight ("Next up: …").

**The participant wall (the booth TV):** The wall page (`wall.html` on the card website) shows two scenes, live:

- **The growing tree** (the main scene): CIP is the root, the five diplomas are glowing limbs woven together as the trunk, and the 25 careers spread across the canopy. Every booth card and every career unlocked on a phone adds a leaf to its career, duplicates included, and the tree never resets (all days count, so it's already full when the TV opens). Today's leaves glow brighter; each Legendary card gets a prism firefly; every 50 leaves a career grows a flower that ripens into a fruit, falls and sprouts; new careers keep shooting off the top (100 more titles, `cards/tv/careers.ts`). When a player's card arrives on the wall, its holo card shows for 3 seconds, then the camera follows the light from CIP to their career and "Nickname just became a …" shows. Cards that arrive together queue up; with 3 or more waiting, each plays faster.
- **The card sphere** (only when the TV is idle: no card for 3 minutes, changeable): the newest 300 wall cards on a huge drifting sphere, with a QR code to the card website. A card that arrives then lands on the sphere with a ripple, and the TV zooms back into the tree for its flight.

Top right, one pair at a time: explorers today (and so far), Legendary today (and so far), careers unlocked on phones, and pathways explored (every leaf). Names on the TV are the nicknames only (the fun name each player gets at the booth, or the one they typed). Nicknames are 2–16 letters, numbers, spaces, dots or dashes, with a rude-word check; one nickname per card, and it can't be changed afterwards. If something slips through, staff menu → **Take a card off the wall** with the code shown under that card. Nothing else personal is collected.

**Wall hours:** a player who skipped the name at the booth can add one later from their card page on the phone, but only **8am–8pm Singapore time**. Outside those hours the phone says the wall is closed for the night. The last event day is **9 January 2027**: after 8pm that day no phone can join the wall again. To change it: staff menu → Database and wall → **Last event day** (Reset goes back to 9 Jan). Firebase enforces both (`firestore.rules`), so a phone's clock can't get around them. The booth's own cards and names save at any time.

**The Pathway of Light** (CIP → diploma → career) shows what each card means:
- **Phone card page:** under the card, three glowing steps: *Start* (Common ICT Programme: what Year 1 covers), *Choose* (the card's diploma: what you learn), *Become* (the career: a day in the job, its four skills, where people work), with links to RP's pages.
- **Booth reveal:** a small CIP → diploma → career strip under "You could be a…".
- **Wall:** the growing tree, with the card sphere when the TV is idle (above). `wall.html?scene=tree` or `?scene=cards` keeps one scene on screen. The tree counts each career once when the TV opens and every 30 minutes (125 small counts), and adds new leaves live in between.
- **Wording:** all in `cards/pathwayContent.ts`. CIP and diploma facts follow RP's pages; the "day in the job" and "where you could work" lines are drafts for the course teams to check.

### Card website (free, one-time setup, GitHub Pages)

The QR codes need the card website to be online. It's a plain website (the card page and the wall), hosted free on GitHub Pages. Free GitHub accounts need the repository to be public; that's fine, nothing in it is secret.

1. **Build it:** double-click **`build-card-site.bat`**. It makes a `card-site` folder (`index.html`, `wall.html`, an `assets` folder and, once added, the card pictures) and opens it.
2. **Sign up** at github.com (free).
3. **New repository** (the **+** at the top right): name it e.g. `cip-cards`, choose **Public**, tick **Add a README file**, then **Create repository**.
4. **Upload:** **Add file** → **Upload files**. Open the `card-site` folder, select everything *inside* it (Ctrl+A) and drag it onto the page. Wait until every file is listed, then **Commit changes**. (GitHub takes about 100 files per upload; the site is under 50 files, so one go is enough.)
5. **Switch the website on:** **Settings** → **Pages** → under "Build and deployment", Source **Deploy from a branch**, Branch **main** and **/ (root)** → **Save**. After a minute or two the page shows the address, e.g. `https://yourname.github.io/cip-cards/`.
6. **Tell the booth:** staff menu (`` ` ``) → **Card website**, type `yourname.github.io/cip-cards` and press Enter. The line below turns green.
7. **Test:** play a round, scan the QR code with your phone, and check the card opens. Type the code in on another phone too.

**After adding or changing card pictures (or a new version of the game):** run `build-card-site.bat` again and upload the contents of `card-site` again the same way. Files with the same name are replaced; old files left in `assets` do no harm. Cards already given out keep working; they just show the new picture.

Until the website is set, the QR codes point to this laptop (testing only, phones can't open them) and the claim screen says so in small print.

### Card database and wall (free, one-time setup, Firebase)

Word codes and the participant wall need a small online database. It uses Google's Firebase on the free **Spark** plan: no credit card, and its free daily allowance (50,000 reads and 20,000 new cards or nicknames a day) is far more than a booth uses. Without it, everything else works as before with the 9-character codes.

1. Go to **console.firebase.google.com**, sign in with a Google account and **Create a project** (e.g. `cip-spin-throw`). Google Analytics isn't needed. The project starts on the free Spark plan.
2. **Database:** **Build** → **Firestore Database** → **Create database**. Location **asia-southeast1 (Singapore)**, then **Start in production mode** → **Create**.
3. **Rules:** in Firestore, the **Rules** tab. Replace everything there with the contents of **`firestore.rules`** (in this folder; open it with Notepad) and **Publish**. The rules let anyone read cards, only the booth add cards or hide them, and anyone add a nickname to a card once.
4. **Booth account:** **Build** → **Authentication** → **Get started** → **Email/Password** → switch on **Enable** → **Save**. Then the **Users** tab → **Add user**: e-mail `toematoe@gmail.com` (the booth account set up for this project; any e-mail works if it matches `content/firebase.json` and `firestore.rules`) and a password of your choice → **Add user**.
5. **Connect the game:** the gear icon → **Project settings** → **General** → under "Your apps" click the web icon (**`</>`**), name it `booth` (leave Firebase Hosting unticked) → **Register app**. It shows a `firebaseConfig` block. Copy four values into **`content/firebase.json`** (open it with Notepad): `apiKey`, `authDomain`, `projectId` and `appId`. Leave `boothEmail` as it is. These values aren't secret: the rules above are what protect the data.
6. **Rebuild and upload the card website** (steps 1 and 4 above), so phones and the wall can reach the database. Restart `run.bat` for the booth.
7. **Sign the booth in:** staff menu → **Database and wall** → type the booth password → **Sign in**. It stays signed in on this laptop. The status shows green dots when cards are being saved.
8. **Open the wall** on a second screen or a TV: staff menu → **Open the wall**, or `https://yourname.github.io/cip-cards/wall.html`. Leave it open; it updates by itself (reloading it often uses up reads).

If the booth is offline or not signed in, cards wait on the laptop ("cards waiting to be sent" in the staff menu) and are sent as soon as it can; until then a phone shows "Your card is still on its way to the wall" and checks again by itself. The card itself always shows straight away, from the QR code.

If you used a different booth e-mail, change it in both `content/firebase.json` and `firestore.rules`.

**Try it without Firebase:** open the booth at `http://localhost:3000/?testdb=1`. That switches on a test database kept in this Chrome only (any password signs in), so the booth, the card page (`/card.html`) and the wall (`/wall.html`) can be tried in tabs of the same browser. `?testdb=0` switches it off.

**One game, two parts:** the throw screen borrows the wheel's look (the wheel itself is unchanged). It shows the wheel's header (SOI logo, "Common ICT Programme", a small "Spin & Throw · Part 2 · Pinch & Throw" line), the wheel's dot-grid background and a soft glow in the wheel's colours. The dartboard is a **CIP board**: every other segment in the wheel's colours, red and orange double and treble rings, and the wheel's "CIP" hub as the bull (scoring is unchanged). The side panels are glassy like the wheel's, and darts left sit in a round badge like the SPIN button. Colours, logo and the glass/dark/light theme follow whatever the wheel is set to.

**Sound with several stations:** staff menu → **Sound at this station**: **Full** (theme song, lyrics and effects, as before), **Effects only** (short dart and reveal sounds; no theme song and no lyrics, even if someone presses play on the wheel's music player; videos stay muted) or **Silent**. With several stations side by side, set them to **Effects only** and let the **big screen play the music**: the wall page has a small **🔈 Play booth music** button at the bottom left; one click starts the theme song on a loop with its lyrics shown along the bottom of the wall (`wall.html?music=off` hides the button). The wheel's own player is unchanged.

## Throw practice (Part 2, Phases 2 and 3)

**How to throw:** pinch your thumb and first finger to pick up a dart, aim, then **throw towards the screen and open your fingers**, as you would a real dart. Drawing your hand back first is fine. The dart (a 3D model) flies nose-first along an arc, sticks into the board at an angle with a little wobble and a soft shadow, and shows its score.

- **Aim** is where your hand was held still before the throw, so neither drawing back nor the throw itself moves it.
- **Power** comes from how fast your hand comes towards the screen (the camera sees it grow). A backwards flick doesn't throw. Every throw lands a little differently: the middle of the green band lands where you aimed, softer drops lower, harder flies higher (very hard ones reach the top of the board). The power bar shows where each throw fell: grey (too gentle, the dart comes back and nothing is used), amber (too soft), green (on target), red (too hard).
- **Sideways:** a clear sideways movement pushes the dart sideways.
- **Steadiness:** the circle around your aim shows how far the dart may scatter. It grows when your hand wobbles before the throw.
- **Hand lost mid-throw** (fast hands blur on camera) still counts as a throw. Lost while still, the dart comes back.

**Your darts:** each player throws exactly the darts they earned in Part 1: one per correct answer, minimum 1. The darts left show at the top right of the board. Gentle let-gos that return the dart don't use one.

**Result: bullseye accuracy.** Players aim for the centre. Each dart scores by how close it lands to the bullseye: 100% in the bullseye, falling to 0% at the board's edge (off the board is 0%), with a plain word (Bullseye!, Excellent, Close, Good, On the board, Missed the board). When the last dart has landed, "All darts thrown!" shows the average accuracy, 0–3 stars (3 stars from 75%, 2 from 45%, 1 for any hit) and each dart, then moves on after 10 seconds or on [ENTER]. Mid-turn, [ENTER] has to be pressed twice to end the turn early, so a stray press doesn't end someone's game. To change how many darts players can earn, change **Wheel questions per player** in the staff menu (e.g. 5 on a slow open-house day, 3 on a busy one).

**Sounds:** a tick when a dart is picked up, a whoosh as it flies, a thud as it lands (duller for a miss), a chime that grows the closer the dart lands to the bullseye, a soft blip when a dart comes back, and a fanfare at the end of the turn. They are made in code like the wheel's sounds, so they work offline. Turn them off with **Dart sounds** in the staff menu.

The settings come from Stan's recordings: normal throws reach about 2–5, very fast ones more. A throw needs at least 1.5; the sweet spot is 2.6–3.8. A backwards flick usually flies high or misses. Turns (the darts earned in Part 1), the 3D board and the final scoring come in Phase 4.

**Testing is recording.** While anyone plays, the game keeps the hand points (21 dots per frame, no pictures) from the last ~20 pinches in memory. To send them for tuning:

1. Play normally: pinch, aim, throw, as often as you like. Mix soft, medium and hard throws, near and far, and both hands.
2. If one felt wrong (it didn't pick up, let go too early, or a real throw came back as "too gentle"), press **A** on the panel (or **M** on the keyboard) straight after. It's marked in the data.
3. Open the staff menu (`` ` ``) and press **Save hand data**. A file named `cip-hand-data-<date>-<time>.json` goes to Downloads. Send me that file.

Nothing is kept after the tab is closed, and nothing is saved unless you press Save.

**Replay a file** (staff menu) plays a saved file back through the same pinch logic, without the camera. Staff menu → **Pinch and Throw testing → Show tuning panel** opens the tuning panel: sliders for the pinch, aim and throw (power band, drop, sideways push, scatter), and a live graph of the pinch. Changes apply at once (also during a replay) and are saved on this laptop. **Back to defaults** undoes them.

## The staff menu (` key)

**Everything in one place.** The staff menu (` key, on any screen) now holds every setting:
- **Screen size and layout:** **Screen size** (80–125%) makes every booth screen except the wheel bigger or smaller (the wheel's parts are sized with Arrange). **Arrange the throw screen** (and **Arrange the start screen**: programme name, title, tagline, description, steps and start button, each on its own) opens that screen with dashed boxes around the title, the dartboard and the side panel: drag a box to move it, − / + to resize it, ↺ to put it back, **Reset all** or **Done**. Saved on that laptop. **Arrange the wheel screen** works the same way for the wheel's logo, title, subtitle, wheel, SPIN button, music player, lyrics and music visualizer (SPIN is paused while arranging). On the wheel screen each label also has **layers**, like PowerPoint: **⬇** sends a part backward, **⬆** brings it forward, and **L1–L8** shows its layer (L1 = at the back), so you choose which part sits on top where they overlap. **Reset all** also puts the layers back.
- **Layout lock (🔒):** once the screens look right, tap **Lock** at the top of *Screen size and layout*. While locked, no screen (start, wheel, throw) can be arranged and the screen size can't change; everything still plays as normal. Tap **Unlock** to change things.
- **Remembered after a restart:** everything is saved in Chrome on that laptop, and also to a backup file, `station-data/backup.json` in the project folder (the previous copy is kept as `backup.prev.json`). It's written when you lock, when the staff menu closes, and every 30 s if something changed. At start-up, anything Chrome has lost (cleared browsing data, a different browser, a new address) is put back from the file before the game loads. The booth now always uses port 3000 (if run.bat is started twice, the second one stops with "port in use"; the first is still running). When you install a new version of the booth in a new folder, copy `station-data/` across, or use **Download layout file** / **Load layout file…**. Loading a file from another laptop copies its wheel layout, questions, throw layout, screen size and settings, but this laptop keeps its own station number and camera. **Tools → Reload content from files** still starts the wheel content afresh (it isn't restored from the backup).
- **Wheel → Update questions:** when a new version brings a new question set (`content/questions.json`), a laptop that has run the booth before keeps its own saved copy. The staff menu then shows "🆕 A new question set is in this version" with **Update questions**: it replaces only the questions and the wheel's numbers (keeping the segment colours) and leaves the layout, theme, song, lyrics and background as they are. **Undo** brings the previous questions back. Press it once on each station after installing, then **Download all media** so the new pictures work offline. Each question's diploma is in `content/question-diplomas.json` (it, ai, cyber, cloud, fintech, cip); photo credits are in `content/photo-credits.md`.
- **Wheel → Wheel admin:** opens the wheel's own Game Admin (questions, wheel segments, theme, song & lyrics, background). This is now the only way in: the old theme, gear and hide buttons at the top right of the wheel screen are gone, so everything is in the staff menu. Saving reloads the booth so the wheel uses the new settings. **Arrange the wheel screen** (under Screen size and layout) moves and resizes the wheel's parts.
- **Game flow, Buttons, Cards and QR codes, Database and wall** as before, plus **Sound at this station**.
- **Big screen:** choose white background, pathway-map-only and the music button; **Open the big screen** or **Copy link**.
- **Offline media → Download all media to this station:** downloads every question picture, the theme song, background video, logo and the hand model into the project folder (including questions added in Wheel admin), showing progress; afterwards the station works with Wi-Fi off. Same as fetch-media.bat, but from the menu.
- **The big screen** has its own **⬇ Save for offline** button (on the TV's settings screen, press **`**): one press with internet keeps a copy of the wall page, its code, every card picture and the booth music on that computer, so the wall still opens and plays music if the Wi-Fi drops (live cards still need internet).
- The phone card website and Missions have nothing to set on the day.


Press **`` ` ``** (top-left of the keyboard, under Esc) to open or close it. The button panel can't send that key, so visitors can't open it. Changes are saved at once.

| Setting | Choices | Default |
| --- | --- | --- |
| Mode | Challenge (start → wheel → darts → throw) · Freeplay (your wheel on its own, as before) | Challenge |
| Wheel questions per player (= most darts) | 1–5 | 3 |
| Idle reset | 30 s · 45 s · 60 s · 90 s · Off: no button press (or no hand in view while throwing) → "Still playing?" with a 10-second countdown, then back to the start screen. Only on the wheel, tutorial and throw screens | 45 s |
| Background music | Off · Low · Medium · High (the theme song on every booth screen; not on phones or the wall) | Medium |
| Dart sounds (Part 2) | On · Off | On |
| Claim screen time | 45 s · 60 s · 90 s · 2 min · Until Enter | 90 s |
| Card website | The address of the card website | not set |
| Database and wall | Status (connected, signed in, cards waiting), booth sign-in, last event day for joining the wall, take a card off the wall, open the wall | (needs Firebase) |
| Play zone (camera, Part 2) | Off · 80% · 65% · 50% of the picture tracked | 50% |

**Buttons:** Enter and the A–D keys always work, exactly as your wheel already uses them. For a button panel, press **Learn all** and press each button when asked (OK, then A, B, C, D). Panels that act as a keyboard and panels that act as a game controller both work. Held-down buttons and switch bounce (two presses within 150 ms) count once. "Last press" shows what the game just received, which helps when wiring.

**Pinch and Throw testing:** practice with unlimited darts, save or clear the kept hand data, replay a saved file, show the tuning panel.

**Tools:** restart this player; reload the question bank from the project files; jump to any screen for testing.

The hand tracker loads in the background on the start screen, so Part 2 starts at once. This does not switch the camera on.

## Make it work with Wi-Fi off

Double-click **`fetch-media.bat`** once, with internet. It saves the question images, theme song, background video, logo and the hand-tracking model into `public/`, so nothing is loaded from the internet at the booth. It is safe to run again; files already saved are skipped.

Your current bank lives in Chrome, so include it: in the admin panel, **Export Bank** and **Export Config**, then drag both JSON files onto `fetch-media.bat`.

Already offline with no extra steps: the styling (Tailwind), the Inter font, icons, sounds and the hand-tracking engine.

### If a file will not download

`fetch-media` reports any file it could not save. A link that opens a web page instead of the file (some cloud-drive "share" links do this) is reported as such. To add a file by hand:

**If a link has moved** (the website changed its address, so the download says HTTP 404): add a line to `content/media-aliases.json`, `"old link": "new link"`. The booth then downloads (and shows) the file from the new link, even on laptops whose saved questions still have the old one.

1. Put the file in `public/media/`, e.g. `public/media/cip-song.mp3`.
2. Add a line to `content/media-map.json`, mapping the original URL to it:
   `"https://od.lk/s/MjBfMzEwNjY4Mjdf/CIP_song.mp3": "/media/cip-song.mp3"`

## If npm install fails

`run.bat` installs the booth's libraries the first time (and after an update that adds one). If it stops with **EPERM**, **"Cannot find module node-gyp"** or **"npm install failed"**:

1. **Move the booth folder out of OneDrive**, e.g. to `C:\cip-spin-throw`. OneDrive keeps syncing and locking the thousands of small files in `node_modules`, which breaks the install (that's the EPERM / "Failed to remove some directories" message).
2. **Keep Node in its own `nodejs` folder** inside the booth folder: `cip-spin-throw\nodejs\node.exe`, `nodejs\npm.cmd`, `nodejs\node_modules\npm\…`. If `node.exe` and `npm` sit loose next to `run.bat`, npm deletes itself during the install ("Cannot find module 'node-gyp/bin/node-gyp.js'"). Alternatively install Node.js LTS from nodejs.org and delete the `nodejs` folder.
3. **Delete the booth folder's `node_modules` folder** (it's half-installed), keep `station-data`, then run `run.bat` again with internet on.


## Make your bank the project default

The game starts from `content/questions.json` and `content/settings.json` when Chrome has nothing saved (e.g. on a new laptop). To make your edits the default, save **Export Bank** as `content/questions.json` and **Export Config** as `content/settings.json`. The bank in this folder has all 16 questions as A–D multiple choice.

To throw away what Chrome has saved and start again from these files, use **Reload content from files** in the staff menu, or open http://localhost:3000/?reset=1.

## Stopping the game and the camera

- **Camera:** it is on only while throw practice is on screen (and not during a replay). It turns off when you leave that screen, switch to another tab, minimise Chrome, or close the tab.
- **The game itself:** close the black `run.bat` window (or press Ctrl+C in it, then Y). Any game tab left open then stops working.
- **Camera light still on?** Look for a tab with a camera icon: press Ctrl+Shift+A in Chrome and type `localhost` to list every game tab. In Windows, Settings → Privacy & security → Camera shows which app used the camera recently.

## Testing shortcuts

| Address | What it does |
| --- | --- |
| `/card.html` | The card website on this laptop (type a code, or add `?c=CODE`) |
| `/wall.html` | The participant wall on this laptop (`?scene=tree` the growing tree only, `?scene=cards` the card sphere only) |
| `?testdb=1` / `?testdb=0` | Switches the test database (in this Chrome only) on or off |
| `?stage=throw&darts=5` | Opens the throw screen with a turn of 5 darts (1–5) |
| `?stage=throw` | Opens a screen directly (`attract`, `spin`, `dartsEarned`, `tutorial`, `throw`, `reveal`, `claim`). Used once, then removed from the address |
| `?reset=1` | Forgets the bank and layout saved in Chrome and reloads from `content/` |
| `?delegate=cpu`, `gpu` or `auto` | Forces the tracking engine, or re-runs its start-up test |
| `?hands=2` | Tracks up to 2 hands (slower; for comparison) |

## What changed in your wheel's code

Unchanged: `Wheel.tsx`, `ResultOverlay.tsx`, `MediaPlayer.tsx`, `Background.tsx`. The only differences elsewhere:

- **Spin button icon (asked for on 22 Oct):** while the wheel spins, the button showed an anticlockwise arrow turning clockwise, the same way as the wheel. It now shows the clockwise arrow (`RotateCw` instead of `RotateCcw` in `App.tsx`), so arrow, animation and wheel all agree.

- **Joining the flow (`App.tsx`):** two optional hooks, `onAnswered` and `onResultClosed`, so the game knows each answer and when the result screen closes. Nothing else in the wheel's behaviour depends on them.
- **Offline media (`App.tsx`, `QuestionModal.tsx`):** image, logo, video and song addresses pass through `lib/media.ts`, which uses the downloaded copy when there is one. Downloaded question images also show when Chrome reports being offline.
- **Bug fix, answer check:** moved into `lib/answers.ts`. An answer that is a small number (e.g. "3") was also read as option number 3, so the 4th option was marked right too. Your other answers are checked exactly as before.
- **Bug fix, double sounds:** in development (`npm run dev`) every sound played twice and an answer would have been counted twice. The answer handling now runs once.
- **Build fix:** `npm run build` failed on a type error (the question screen was passed zoom settings it didn't declare); they are now declared, unused as before.
- `AdminPanel.tsx` imports the wheel colours from `lib/segments.ts` (same colours), so the starting bank and your admin panel build the same wheel.
- **Outside the wheel:** Tailwind and the Inter font are installed locally; the AI Studio import map, the unused Gemini key file and the missing `index.css` link are removed; `run.bat` re-installs packages when they change and no longer stops after the first install.

## For developers

```
npm test            # unit tests (session, settings, buttons, answer check, media, pinch, play zone, gesture engine, hand data, throw and scoring)
npm run build       # type-check and production build
npm run fetch-media # same as fetch-media.bat
```

Pinned: `@mediapipe/tasks-vision` 1.1.1. Its WebAssembly files are copied into `public/mediapipe/wasm` automatically on install. During testing the library also tried to reach `odml.pa.googleapis.com` (Google's usage reporting for MediaPipe, see goo.gle/mediapipe-privacy); offline that request simply fails and tracking is unaffected.

## Music on the wheel screen and the dart page

**TV keys and settings:** press **`** on the TV's keyboard for the settings screen: how long the TV waits with no card before the card sphere (a slider, 20 seconds to 10 minutes, 3 minutes to start), Classic or Pixel leaves, the music player (the same as the booth's: play / pause, progress you can click to jump, time, lyrics on/off, volume; press play once each morning), **Save for offline**, and **Move and resize parts** (the titles, numbers, tagline, QR code and lyrics: dashed boxes with − / + / ↺, like the booth's Arrange; press **`** or **Done** to finish). Esc or **`** closes it. While the song plays, its lyrics come in word by word along the top. Press **\\** for the time-lapse: the tree regrows, the leaves from before pop back on, then a clock runs through the three event days (7–9 Jan, or the last three days before then) and every card and phone unlock replays in about 30 seconds (one database read per card and unlock of those days, each time it plays). Moving the mouse shows these two keys for 5 seconds. Settings are saved in the TV's browser.

**Demo links (no database, nothing saved online):**
- TV with made-up cards: `wall.html?demo=30` (any number from 10 to 50). A new demo player joins every 25 seconds (a holo card and a flight, or a landing on the sphere), a demo phone unlock adds a leaf every 11 seconds, and the tree has made-up leaves. The demo never tells the booth laptops about its music.
- Phone with a few playable cards: `?m=AY2K7WX5E.WT38GAH47.47C0WS57G.XRNK9QS67.VB1VT6D1S` on the card website (five cards, one per diploma: Software Engineer Epic, Data Analyst Rare, Security Analyst Legendary, Cloud Engineer Uncommon, FinTech Developer Common). They're added to that phone's collection, with the quiz, goals and Missions to play. Demo cards aren't in the database, so they can't join the TV wall.

**Nudging with the arrow keys (every page: start, wheel, dart page, TV):** while arranging, click a part's dashed box (or its yellow label) to select it: it gets a solid outline and "arrows to nudge". The arrow keys then move it 1 px at a time, or 10 px with **Shift**. **Esc** deselects. Dragging also selects the part you drag.

**TV song and its backup:** the TV plays the song from its usual address (od.lk). A backup copy lives on the TV's own website (`music/theme-song.mp3`); if od.lk can't be reached (no internet, or od.lk is down), the TV switches to the backup by itself, carrying on from the same place. **Save for offline** keeps the backup on the TV computer, so the music plays even with the Wi-Fi off. If the song ever changes, update the backup in the card website's repository: **Actions → Fetch theme song → Run workflow** (paste the new song address).

**Answering a wheel question:** **◀ / ▶** (the arrow keys, the button panel's left / right buttons, or a joystick) move a red highlight through the answers; **A–D** jump straight to an answer; **[ENTER]** (the OK button) confirms the highlighted one, which flashes and is locked in. Nothing is highlighted at first, so a stray ENTER can't answer by accident. Clicking an answer still answers it at once. Long questions and answers shrink to fit the box (down to 60%) instead of being cut off. Panel buttons for left / right can be learned in staff menu → Buttons (a controller's d-pad works without learning).

**Phone card game extras:**
- **Career quiz button** at the top of the phone collection (a random career you don't have yet; 5 unlocks a day), and offered again after every Intern mission win.
- **Boss promotion**: once per level per day; come back tomorrow to promote again.
- **Upgrade card rarity** (Missions → Upgrade card rarity): any card climbs one rarity at a time up to Legendary. Each step needs more wins with that career, more duplicates from card packs and (from Rare up) a higher rank: Common 2 wins · Uncommon 4 wins + 1 duplicate · Rare 8 + 2 + Junior · Epic 14 + 4 + Senior · Legendary 22 + 7 + Lead. A rarer card is stronger in missions.
- **TV counter "Unlocked on phones today"** (with the total underneath): every quiz unlock, new career from a pack and rarity upgrade on a phone is noted in the card database (`unlocks`; nothing personal). Needs the `unlocks` rule in `firestore.rules`.

**TV background:** the TV shows the start screen's animation (dot wheel, floating shapes, spin and burst) big and dim behind the cards. Add `?bg=side` to the TV page's address to put it on the right instead, or `?bg=off` to turn it off.

**The TV leads when it plays.** When the TV (wall page) plays the theme song, every booth laptop goes quiet and follows it: its song keeps running silently at the TV's place, so the lyrics, visualizer and player stay in step with the TV (the player shows a TV icon and "on the TV"; play, pause and volume are off). When the TV pauses, is closed, or loses its connection for longer than one song, the laptops play the music themselves again. With no TV, a laptop just plays the music out loud. This needs the internet (the TV notes in the database when it plays, pauses and starts the song over: a few small notes an hour) and the `config/music` rule in `firestore.rules`. Leave the laptops on **Sound → Full** for this.

**One song for the whole booth.** The wheel screen and the dart page show the same theme song (the booth's background music), so it carries on from the wheel to the darts without restarting, and both players and lyrics stay in step. Pause it on either player and it stays paused (a key press doesn't restart it) until someone presses play. Lyrics on/off and visualizer on/off carry over too. With **Sound → Effects only / Silent** the play button is greyed out. In free-play mode (no booth music) the wheel player plays the song on its own.

**Dart page:** the lyrics sit at the top between the title and the board, the player at the bottom left. Move, resize and layer them with staff menu → **Arrange the throw screen** (they're called Lyrics and Music player). The dart page has **layers** too, like the wheel screen: every label there (Title, Dartboard, Side panel, Lyrics, Music player, Music visualizer) has **⬇ L1–L6 ⬆** to send a part back or bring it forward; **Reset all** puts the layers back. Saved on that laptop (and in its backup file). With the **Halo** style, the dots and floating shapes go round the dartboard; with Dots or Bars, their box shows at the bottom left.

### The wheel screen's parts

The wheel screen has three separate music parts. Move and resize each one with staff menu → **Arrange the wheel screen** (unlock the layout first):

1. **Music player** (bottom right): play / pause, click the bar to jump in the song, volume. The ♪ button shows or hides the lyrics; the bars button shows or hides the visualizer.
2. **Lyrics**: the line being sung, word by word, with a bar showing how long the line lasts and the next line underneath.
3. **Music visualizer**: three styles to choose from in staff menu → **Wheel → Music visualizer** (switches straight away):
   - **Halo** (default): the start screen's dot wheel wrapped around the real wheel, in the same flat 2D look, so it moves and resizes with the wheel. Three rings of flat dots in the wheel's colours sit just outside the rim and turn slowly; a band of light keeps running round them (faster when the music is louder); dots grow and light up with the music; on each beat a ripple runs round the rings, a thin ring pulses out and small dots fly off. Flat shapes (rings, squares, triangles, pluses) float around the wheel and jump on the beat.
   - **Dots**: a field of dots in the wheel's colours (bottom left); on each beat the columns jump in a wave and a colourful shape pops out and floats away.
   - **Bars**: classic bouncing bars in the wheel's colours (bottom left).

   Dots and Bars sit in their own box, which you move with Arrange. It moves with the wheel player or the booth's background music. The styles live in `components/visualizers/` (one file each), so a new theme can add another.

The visualizer follows the real sound when the song is stored on the laptop (after **Download all media**). If the song still comes from another website, browsers don't let the page read its sound, so the bars move to a steady beat instead. The music plays normally either way.
