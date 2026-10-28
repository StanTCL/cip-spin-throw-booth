Booth snapshot **9n**, as delivered on Wed 28 Oct 2026, 21:12 (Singapore time).

**What changed**
- Four RP pictures moved to new web addresses (RP's site changed). The questions now use the new links, and laptops with the old links saved still get the pictures.
- New `content/media-aliases.json`: when a media link breaks, add "old link": "new link" and the booth uses the new one.
- "Download all media" now asks for files the way a web browser does, so sites that refuse plain scripts (e.g. the background video's site) are more likely to work.

**Files**
- Added: `content/media-aliases.json`
- Changed: `content/questions.json`, `lib/media.ts`, `scripts/fetch-media.mjs`, `lib/lib.test.ts`, `README.md`

Download **Source code (zip)** below, or the attached `spin-throw-phase9n.zip` (the exact file that was handed over). Each phase is a complete booth; you only need the one you want.
