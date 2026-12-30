Booth snapshot **11r**, as delivered on Wed 30 Dec 2026, 13:45 (Singapore time).

**What changed since 11q (booth laptops)**
- **Card back picture on the booth.** The card reveal after Spin & Throw now shows the new `./level_upIT` card back art before the card spins face-up. The picture had only been added to the card website, so the booth was showing the plain drawn back instead.
- **Every card has its artwork now.** Card 00 (CIP Student), card 4 (Game Developer), 23 (RegTech Analyst), 24 (AML Data Analyst) and 25 (Blockchain Developer) were only on the card website; the booth now has them too, so no card shows "Artwork coming soon".
- **Card 4 text matches its art:** "Creates interactive and immersive digital experiences"; skills Programming, Game Design, Creativity, Testing; ability Game On. Its signature skill in Missions is Game Design.
- **Scanning a card clears its QR from "Missed your card?"** on the start screen, as soon as a phone opens it, even if the booth laptop is not signed in to the card database. Needs the new `firestore.rules` (scans section) pasted into Firebase.
- **Repeat booth cards count towards upgrades.** A booth card of a career the phone already had gives that career +1 duplicate in Missions → Upgrade, with a "Duplicate: +1" note on the card page. Only cards confirmed as that phone's count, once each.
- **New `check-media.bat`:** checks the offline media. It lists what is downloaded, what is missing (loads online only) and what is no longer used; answer Y to move unused files to `public\media\_unused` (nothing is deleted). For questions edited in Game Admin, export the bank and drag it onto the .bat.
- **CIP Student starter card** (from 28 Dec): the permanent Card 00 can be previewed in both collection views.

The card website was published with the same cards.

Everything from 11o, 11p and 11q is included.

Download **Source code (zip)** below, or the attached `spin-throw-phase11r.zip`. Each phase is a complete booth; you only need the one you want.
