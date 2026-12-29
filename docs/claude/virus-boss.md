# The Virus, and the night before it

The campaign's second secret boss, in the Hush Court (`isles/content/sound/courts/hush/area.ts`): an old computer behind the unlit house, a cracked
disc in the snow some way east of it. Nothing points at either. The way in and back is the shared one (`secret/SecretBoss.ts`, `world/SecretSpots.ts`).

Order: pick up the disc → mend it at the computer with any one elemental shard → survive the night → the viral disc → the boss (Code Shard, golden
disc) → the golden disc's night (achievement `fifth-night`, Clay's `animatronic` skin). One isle-save flag for each step: `virus/VirusSave.ts`. A loss costs nothing.

## The night game (`src/night/`, knows nothing of the campaign)

- `NightScene`: start with `{ hard, back: {key, data}, won? }`. `won(scene, hard)` runs at 6 AM; what it returns is added to `back.data`. It takes
  `setProgressLocked` off when it opens. In `QuestHotkey`'s `NEVER`.
- `Night.ts`: the rules, no Phaser. Power, doors, lights, heaters, lamp, monitor; `cues` (sounds) and `sightings` (who is where) come out. All costs are at the top.
- `entities/`: **one file for each of the five**, behind `Entity.ts`: hunting, poses, jumpscare, sounds, words. To use one elsewhere: `portrait()` in
  `NightArt.ts` gives a texture of any pose at any size; `poses[name](model)` is the body alone.
  | | noticed by | stopped by | golden disc |
  |---|---|---|---|
  | Longlegs | eyes in a doorway | that door, shut until he goes | steps away before he has gone |
  | Sprinter | camera 3, a shriek, a red lamp | being watched; the door in time | runs at the other door straight after |
  | Skitter | scrabbling behind a grate | that grate's heater | changes grates |
  | Twins | a giggle, one in each door | the real one's door only | swap places |
  | Lights-Out | flicker, a moth at the lamp | every light out | less time |
- `Render.ts`: a small ray tracer. Every still is traced once, sliced over frames behind the first card (`NightArt.ts`), and kept as a texture. The
  office is one picture for each light, added together, so a lamp can flicker for nothing. `NightOffice.ts` bends that unrolled picture through a
  rope of 640 columns; fewer and straight lines get teeth.
- `Rooms.ts`: the office and the eight cameras' rooms. `NightMonitor.ts`: the cameras.

`node .check-night.mjs` plays hundreds of nights with bots of three skills. Run it after any change of a number.

## The boss (`src/boss/virus/`)

- `VirusBoss.ts`: modes, movement, health bars, prizes. After every five attacks it hangs for 2.7 s and takes 1.3×: that is the melee players' turn.
- `VirusField.ts`: loose things (`Haz`, `Shot`), marks, hurting. One warning colour, `WARN`; yours are green. `torn()` draws a thing three times, pulled apart.
- `VirusAttacks.ts`: 18 attacks, each another element's gone wrong, and the pairs it may throw together later on.
- `VirusLoans.ts`: 18 corrupted abilities (4 clicks, 4 E, 4 R, 3 F, 3 Q).
- `VirusSwap.ts`: **the swap restarts ArenaScene** as the hidden element `virus-loan`, with no kit, crest, mastery or upgrades, so nothing of the old
  element can be left over. It is put in `ELEMENT_MAP` just before and taken out by `close()`; `carry` holds the loans and the health. The tray and
  the Q's charge are the arena's own. Your health comes along, but never under half.
- `VirusArt.ts`: the room, the body (drawn to a texture and shown in strips), and you without your element. `VirusShapes.ts`: the attacks' pictures.

## Testing

`.verify-virus.mjs <part>` against a dev server, with CHROME, LD_LIBRARY_PATH and URL set: `night-look`, `hands` (real keys), `spot`, `prizes`, `boss-look [k/n]`, `hit [k/n]` (every attack hits and can be walked out of), `boss`
(`EL=<element>`), `swap`, `sweep k/n` (every element through the swap). Add a folder as the last argument for screenshots.
