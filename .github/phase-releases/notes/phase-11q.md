Booth snapshot **11q**, as delivered on Wed 4 Nov 2026, 17:00 (Singapore time).

**What changed since 11p (Pinch and Throw)**
- **Faster hand tracking.** The 3D darts are now drawn only while a dart is flying or wobbling, so the graphics card is free for the hand tracker the rest of the time. On the booth laptop, tracking went from 22 to 24 fps and the tracker's time per frame from 23 to 19 ms. The board looks the same.
- **Camera line on the throw screen.** Under Tracking, the panel now shows what the webcam delivers (e.g. "30 fps · 640×480"). Close to Tracking means the camera is the limit (add light); well above it means the laptop is.
- **Blurry throws no longer come back.** When a fast flick blurs and the tracker misses frames, throw power used to read 0 and the dart returned ("Too gentle"). It now measures over the last 3 hand readings instead (up to 200 ms). Throws with no missing frames score exactly as before. Three new tests in `throw/throwModel.test.ts`.
- No change to the wheel, the cards, the card website or Firestore.

Everything from 11o and 11p is included (badges, stage path, Save my link with progress, **Throw only** mode).

Download **Source code (zip)** below, or the attached `spin-throw-phase11q.zip`. Each phase is a complete booth; you only need the one you want.
