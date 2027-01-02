# The skills (Ten Isles, and the Hub)

Mining, Fishing, Gardening, Seafaring and Crafting, 1 to 99, shared by every campaign slot. Design and the user's decisions: `docs/skills-design.md`. Code: `src/skills/`.

The user's rules: each skill stands alone with its own progression, and Crafting is where all of them are cashed in. A mechanic learned in one court comes back, upgraded, in many others,
but never everywhere. Nothing gathered is fighting gear, and nothing gathered heals by itself. Ship parts cost materials, never coins. The story never needs a skill. Every mine looks unlike the rest.

## The core

- **`Ladders.ts` is the spec**: every rung (what a level opens), in tracks (kegs, veins, Ore Eaters, lamps...). Code asks `can('<rung>')`. The TAB menu's SKILLS tab ("what levels do") prints
  this table, so a rung that is not true of the game is a bug, and a new mechanic starts with a rung here. A track may have a home court, where its next rung opens early (`atHome`).
- `Skills.ts` the save and xp (`gain`, `level`, `tool`, `socketCount`). `Materials.ts`, `Recipes.ts` (tools, potions, supplies, ship parts, stones), `Bench.ts` (making). `Pay.ts`: everything
  given or paid is a **token** (`good:clinker:3`, `seed:ashbloom:2`, `focus:<id>`, `marks:10`, a bottle key...), listed at its top.
- **`deed(what, n, isle)`** (`Deeds.ts`, names in its header) reports anything done. Jobs, checklists, the museum, focuses and quests (`{ kind: 'trade', what, count }`) all listen to it.
- `Courts.ts` says which skill each of the sixty courts teaches. `Jobs.ts` (the boards, Marks), `Lists.ts` (isle checklists and their perks), `Museum.ts`, `FocusHomes.ts` (the hundred focuses
  that had no source, once each), `Rewards.ts`, `CapeArt.ts` (a skill's cape at 99, worn in the isles and the Hub through `TownWalker`).
- A court's places are `trade` POIs in its own `area.ts`, `<what>:<court>[:n]`: `bench board dig bed seeds hive bellows quay trap`. `src/isles/trades/Spots.ts` and `TradeWorld.ts` run them.

## Mining (`src/skills/mine/`)

A dig is an ArenaScene run (`hub: { mode: 'dig', site, floor }`), so the player has their real kit. `Mines.ts` is the table of fourteen mines (ores, guardians, looks, specials), `DigFloor.ts`
lays a floor, `DigKit.ts` runs it, `DigMobs.ts` the creatures and Ore Eaters, `DigKegs.ts` the explosives, `DigLight.ts` the dark, `HaulScene.ts` the end.
Rock and creatures are real bodies whose health is kept in the dig; a kit that only hits `npc` finds nothing there, so a kit must go through the arena's `enemies`. Close up, a click also swings the pickaxe
(`swingPick`), for elements whose click does no damage. Going up keeps the haul, falling keeps half.

## Fishing (`src/skills/fishing/`, scene part `src/isles/world/Fishing.ts`)

Shadows swim under the surface (`School.ts`): cast near one without spooking it, strike when it bites, then keep the line in the gauge (`Reel.ts` rules, `GaugeArt.ts`). `Waters.ts` is the table of waters
and the one trick of each; `Kinds.ts` the fish, spirits, 18 Legends and thieves; `Shoals.ts` the rings and the chain built in them; `Belly.ts` Snatchers, which keep what they stole; `Helpers.ts` traps and nets.
What a catch pays is all in `src/isles/trades/Catch.ts`. A fish too strong to land becomes a boss of its own (`trades/FishBoss.ts`, `HABITS` by shape, so a new fish needs no fight written).

## Gardening (`src/skills/gardening/`)

`Gardens.ts` is the table of plants, `Nature.ts` how one grows (soil, neighbours, crosses, giants, grubs; worked out from the clock, so it is right after hours away), `Layout.ts` which beds stand side by side and
which lessons (taught by visiting a court) have been learned, `GardenWorld.ts` the garden in the world, `GardenGames.ts` the hands-on parts, `GardenFoes.ts` the Grub Queens and beanstalk fights.
Beds are keyed `<court>:<n>`, in the order the POIs stand in the court's `area.ts`; don't renumber them.

## Seafaring (`src/skills/seafaring/`)

Parts hung on the Seas of Oblivion (`docs/claude/seas-of-oblivion.md`): wrecks and the winch, currents, weather and side seas, Gulpers and Leviathans, cargo, patrols and races (`Trade.ts`), islands ashore (`IslandScene.ts`),
Masterwork powers. `Yards.ts` is the ten quays, each with a rule of its own; `Yardwork.ts` builds ship parts for materials.

## Quests

`QuestDef.skill` keeps a quest until a level is reached, `long` marks an isle's long quest (pays the isle's focus), `reward.also` pays tokens, and a `deliver` may ask for `good:<material>`.

## Checks

`node .check-skills.mjs [--isle fire]` holds both ends together: rungs, deeds, tokens, materials, focuses, the sixty courts and their quests. In the real game: `.verify-mines.mjs <part>`,
`.verify-fishing.mjs <part>`,
`.verify-garden.mjs <part>`, `.verify-courts.mjs <isle>`, `.verify-seas.mjs <part>`.
