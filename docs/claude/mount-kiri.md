# Mount Kiri (Splice's mountain)

Replaced Reality (the piano chapel). Behind the crack on the title screen: single player, five elements, one climb. All of it is in `src/mountain/`.

- **The way in.** `Crack.ts` draws the crack for `TitleScene` and reads how the climb stands; it must stay free of other mountain imports (the title is
  its own download). Shown once Venom is beaten, open once Astra or Splice is owned. → `MountainPickScene` → `MountainScene`.
- **The climb.** `MountainScene` is the 8-bit map (`Map.ts` is the map as text, `Tiles.ts` its tiles, `Pixels.ts` the 240×160 screen and font). Traps cost
  the one in front health. `Run.ts` is the save: the five, their health and ultimate charge, the bag, what is done. Somebody who falls is out until the next red gate;
  all five down goes back to the last one.
- **A battle** is two scenes: `MountainBattleScene` (small screen: menu, talk, bag) over the real arena (`Rounds.ts`, a `SecretBoss` with id `mountain`).
  `Battle.ts` holds who stands where and what is passed between them (`order` down, `over` up). **Every turn starts a new arena**, so nothing one turn leaves on the field
  reaches the next.
- **A foe's turn is its real kit.** The arena is started with that foe as the opponent and `npcFights()` hands it to its own bot; the player is disarmed. One foe
  attacks a turn, in rotation. Difficulty and damage (`toll`, through `gauntletDamageTakenMult`) go up with the height, and a turn that has taken 40% of a full bar hurts less after that.
  Above halfway a foe has its ultimate ready every other time. A new foe is only a row in `ENCOUNTERS`.
- **Splice's attacks are his own** (`Blades.ts` on `Field.ts`, a small bullet field), in the 8-bit battle and the real fight.
- **The cut.** Beaten on the small screen he cuts it (`CutFx.ts`, a shader that slides the picture apart) and `GroveScene` is behind it: the walk, him opening his arena, the choice of who goes in.
- **The real fight** is `SpliceFight.ts` (id `splice`): graves, the dash, the rare shield only a grave breaks, two bars, then `Chunks.ts`. `duel` remembers his health from one
  of the five to the next. In the last part he casts five real ultimates (`ULTS`, through `SecretApi.wear` / `castUlt`; kits that act on hearing of a cast get it from `npcCast`).
  Before adding one run `ELS=id .verify-mountain.mjs ults <dir>` and look: an older kit stops updating when he moves on and leaves its art behind.
- **The end.** `KiriEndScene` unlocks Splice (`quantum`), a crate after the first time. Immortality and Justice's shard, which were Reality's and this element's old place, come from the Fallen King.
- Wood, Death and Immortality cannot be picked (`STAYS_HOME`): none of them can do anything in ten seconds alone.
- The camera is supersampled: never `centerOn` or `midPoint`; set the scroll.

`.verify-mountain.mjs <part[,part]> [k/n] [shots]`, parts listed at its top; six at a time.
