# Glass, the tower in the Dunesea (secret boss)

Side-on parkour in ArenaScene (`secret: { id: 'glass' }`): four storeys to climb, then a fight in which attacks only work after you land on
their head. All in `src/boss/glass/`. The hooks into the arena and the isle are shared with the other secret bosses: `boss/secret/SecretBoss.ts`,
`isles/world/SecretSpots.ts`.

- **Way in**: `glass-climb`, a `secret` poi by the south edge of the Dunesea Court (`GLASS_TOWER` in its `area.ts`, art `glassTower`). The spot
  (`GlassSpots.ts`) says which storey to start on through `startAt` (`GlassSave.ts`), used once.
- **Flags** (per campaign slot): `glass-lantern-N` storeys reached, `glass-climbed`, `glass-beaten`.
- **Movement** (`GlassMove.ts`): no Phaser in it, and every moving pane, blade, beam and splinter is a function of the clock. Keep it so: the check
  script plays courses ahead of time in it. Jump 117 px high, about 170 far; bounce 285 high.
- **The player's body** (`GlassRunner.ts`): placed on `preupdate`, before the physics step, over whatever a kit asked for. Everybody runs and jumps
  the same; speed boosts do nothing. A kit's dash or teleport still carries 240 px (80 of it up) and refills after 1.6 s on the ground. A kit that
  steers its own body is ignored. SPACE is taken by switching the scene's key off, so no kit and no dodge sees it.
- **Courses** (`GlassCourses.ts`): `STOREYS` (the climb) and `COURSES` (three for each phase of the fight), written for Glass standing on the right
  and mirrored when they are on the left. Run `courses` after touching a number.
- **The climb** (`GlassClimb.ts`): a cut or a fall costs 8% of full health; a fall puts you on your last still footing. A lantern gives 35%. The door
  at the top fills health.
- **The fight** (`GlassDuel.ts`): 2400 health. A landing does 268, stuns for 8 s and mends 10%. What the element does in a stun counts for less the
  more it has done and never passes 172, so it takes six landings with a strong kit and nine with one that does no damage at all. Phases at two thirds
  and one third, always after a stun; each changes ends. Phase 2 adds a reflection that swings late, phase 3 breaks the floor and adds a ring of splinters.
  Unhurtable is `damageAbsorber` plus `minHpFloor`, and `keepHealth` puts right anything that writes health directly (Death's midnight).
- **Attacks** (`GlassStrikes.ts`): also functions of the clock; `COST` is each one's part of full health.
- **Body**: the arena's `npc` for the chest and three `SpreadSection`s. The figure (`GlassKnight.ts`) is a puppet of plates, each a mosaic cut once by
  `mosaic()` (`GlassTiles.ts`); `shards()` gives the same plates in pieces, for the wreck.
- **Pay**: the first win in a slot gives the Glass Shard, later ones an Epic Treasure Crate. Losing costs nothing.

## Checks

`node .verify-glass.mjs courses` (no browser: every course climbable, how long, how hard). With a server, `URL`, `CHROME` and `LD_LIBRARY_PATH`:
`spot`, `climb`, `boss win` (`ELEMENT=water` for another kit), `boss lose`, `look <climb|moves|end> <dir>`, `sweep <k>/6` (all elements move and jump
the same, nothing hurts Glass outside a stun, a landing stuns). Restart the server after an edit.
Let off the damage check in the sweep: Death, Wood (`gluttony`), Devotion (`passion`), Gas, Rubber (indirect damage; landings alone win), and Savor (`gum`)
and Astra, whose knives and mass are spent by then.
