Booth snapshot **10t**, as delivered on Fri 30 Oct 2026, 07:30 (Singapore time).

**What changed: one card, one phone**
- The first phone to open a booth card (QR code or typed code) collects it. Any other phone sees it **view only** ("Already collected") and can't keep it, play it in Missions or put it on the wall.
- The booth's QR codes (Take it home screen and "Missed your card?") turn into a green **Collected** tick as soon as a phone has the card.
- **Save my link** now moves the cards to whichever phone opens it (keep it private).
- Staff menu → Database & wall → **Release a card**: frees a card so the right phone can collect it again.
- Needs: Firebase → Authentication → Anonymous sign-in turned on, and the updated `firestore.rules` pasted. Until then cards work as before.

The card website was published with these changes.

Download **Source code (zip)** below, or the attached `spin-throw-phase10t.zip`. Each phase is a complete booth; you only need the one you want.
