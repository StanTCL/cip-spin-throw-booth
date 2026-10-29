Booth snapshot **10g**, as delivered on Thu 29 Oct 2026, 13:20 (Singapore time).

**What changed**
- **The TV leads the music.** When the TV (wall page) plays the theme song, every booth laptop goes quiet and follows it: the song keeps running silently at the TV's place, so the lyrics, visualizer and music player stay in step with the TV (the player shows a TV icon and "on the TV"; play, pause and volume are off).
- When the TV pauses, is closed, or loses its connection for longer than one song, the laptops play the music out loud again. With no TV, a laptop plays the music as before.
- Needs the internet and one new database rule (`config/music` in `firestore.rules`; paste the rules into Firebase again). The card website (TV page) was published with this change.

Download **Source code (zip)** below, or the attached `spin-throw-phase10g.zip`. Each phase is a complete booth; you only need the one you want.
