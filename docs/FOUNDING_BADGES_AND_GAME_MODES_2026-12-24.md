# ./level_upIT — Founding badges and non-repetitive game modes (proposal)

Date: 2026-12-24
Status: Draft PR. Founding-badge compatibility and all four arcade modes implemented in source; QA/build unresolved, no deployment.

## Immutable founding awards (implemented in cards/Badges.tsx)
- Five SOI silver badges: cards 01–05, 06–10, 11–15, 16–20, 21–25.
- Five SOI gold Master badges: the same five cards per diploma, each Epic or Legendary (including progression upgrades).
- CIP silver badge: all cards 01–25.
- CIP gold Master badge: all cards 01–25 at Epic or higher.
- These exact career IDs are locked as "Founding Collection 2026". Do not change them when new careers appear.
- Future additional careers get separate set badges, not retroactively expanded founding badges.
- CIP Intern is already the starter card given to every player who opens the game link, without requiring a booth spin/throw. The current code calls the starter `CIP Student`, using `roleId: 0`; this is an implementation naming mismatch, not evidence that a second CIP collectible is needed. In the 25 + 1 collection, CIP Intern is the one additional unique identity, but its technical ID can remain 0 until a carefully versioned numbering migration is approved. Do not create another CIP card #101 now.
- Earned status currently derives from card collection, Explorer unlocks, and upgrades. Those are transferred with the existing saved collection/progress link. Losing local browser data *and* the link still loses progress: durable account/server-side achievement records are a future feature, not part of this fix.
- Existing celebration-seen markers under cipBadgesSeen only control animation, not ownership. Do not use them as an award database.
- Preserve existing encoded codes and collection links.

## Four playable arcade modes added (source implemented; not production-approved)\n\nImplementation: `cards/ArcadeModes.tsx` under the existing phone collection Play tab, with `cards/arcadeModes.test.ts` content checks. Quick Draw is a 60-second, up-to-eight-question career match. Puzzle Lab contains three reordering puzzles drawn from five workflows. Incident Response contains three-stage decision paths from three scenario cases; risky choices raise the risk level and provide consequence feedback (not yet a fully branching narrative graph). Diploma Relay draws one of three cases and asks the player to choose all five diploma specialisms in a justified sequence.\n\nAll four run in the browser, have separate on-device percentage best scores, and deliberately give **no cards, rarity upgrades, badge progress, XP, or Firebase writes**. The existing Missions component is hidden during an arcade round and reappears when the player returns to the mode menu. No spin/throw booth logic, claim-code format, or approved card art is changed. Questions are instructional drafts for SOI subject-team review.\n\n## Further mode development ideas (not implemented)\n\n### Mode plan: reuse existing missions rather than repeating the same quiz
Existing modes observed in repository: normal Missions across Intern/Pro/Expert, daily challenges, endless shift, boss battles, home unlock quizzes, and collectible packs. Do not recreate them.

### A. Career Match (short, 1–2 min)
- 3 rapid workplace scenarios; player selects the professional who should respond.
- Uses the card catalogue's what-they-do and signature descriptions.
- Reward: non-booth Explorer progress only; no shortcut to rarity editions.
- Educational goal: understand specialisations.

### B. Incident Response (3–4 min)
- Multi-stage branching workplace incident. Choice of 2–3 cards changes the response.
- Reuse Missions' six skill types and the turn-based engine, but offer fewer, consequential decisions.
- Three escalating difficulty settings; avoid making a new mandatory badge gate.

### C. Diploma Relay (2–4 min)
- A sequence where five different diplomas contribute to a shared problem.
- Use the already-issued CIP Intern starter (currently named `CIP Student` in the battle engine) as the common link; ask why each field matters.
- Bonus for varied relevant careers, not highest rarity.

### D. Puzzle Lab (2–3 min)
- Match evidence, debug faults, arrange workflow or order deployment steps.
- Works with tap and keyboard; no webcam and no heavy 3D.
- Questions must be vetted by subject specialists.

### E. Quick Draw (45–90 sec)
- Time-limited skill choice on random scenarios; accessible reduced-motion option.
- No overpowered random rewards; cap repeatable earnings.

### F. Cooperative Booth Challenge (optional future phase)
- Team of 2–4 visitors on a booth station, shared objective across career tracks.
- Avoid persisting identifying player data.
- Requires a distinct concurrency / input design before development.

## Mode rotation and fairness
- Recommend mode cards rather than automatically randomising without control.
- Vary workplace narrative, decision modality, required professions, and difficulty.
- Keep a simple "Try something different" suggestion after each game.
- Never lock an existing founding badge behind a new mode.
- Make collection and badges reachable independent of mode choice.
- Reward repeated plays with mastery/XP, but cap bonus-card farming.

## Before enabling additional careers
1. Version the 5-bit role identifier / 9-character claim code (supports only IDs 1–32). Keep legacy decoder.
2. Extend role registries, Firestore unlock rules (currently roleId <=25), Explorer and wall caching.
3. Add distinct skill and ability mappings, scene assets, tests and balancing simulations.
4. Check mode-specific authored content for new roles.
5. Validate existing badge tiers from saved legacy collections (with and without expansion).
6. Load-test with booth stations, phone collections and participant wall.

## Required pre-release tests
- Legacy five-card diploma silver remains earned after ROLES expansion.
- Legacy gold badge remains gold after ROLES expansion.
- Legacy CIP all-25 silver/gold remains earned after expansion.
- Old codes still decode and old collection links carry upgrades.
- Players with partial founding set retain unchanged progress.
- New careers do not silently change old badge requirements.
- Mobile UI displays founding and expansion sets distinctly.
- Validate with built app and automated test run before merge.
