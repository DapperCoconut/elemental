# Legends

The roguelike climb that replaced the gauntlets. Three maps, a boss on each, then the Zodiac; after that the run can end or
climb on for ever. Three saves. Code in `src/legends/`, screens in `src/scenes/LegendsScene.ts` (saves, night sky, element,
tier) and `LegendsMapScene.ts` (the map and everything on it that is not a fight).

| File | Holds |
|---|---|
| `LegendsTypes` | `Build` (what a fighter carries), `Foe`, `MapNode`, `Card`, `Run` |
| `LegendsRun` | The rules: new run, dice, cards (`cardFace`, `takeCard`), hands, shop, `settleFight`, `climbOn` |
| `LegendsMap`, `LegendsFoes` | Map drawing; `writeFoe` and every scaling number |
| `LegendsEvents` | The strangers on the path |
| `Boons`, `Relics`, `GenericFocuses`, `StarSigns` | What there is to take |
| `LegendsKit` | The fight: relics on either side, champions |
| `Zodiac` | The last boss (`legends:zodiac:<tier>`, a `WorldBossDef`) |
| `LegendsArt`, `LegendsCards` | Map/floor/glyph art; cards and the build sheet |

## Rules worth knowing

- **One engine for numbers.** Charms, boons, relic stats and mutations are all `CharmEffect`s, run by `charmsKit` (player) and
  `npcCharmsKit` (foe). `Relics.toCharmEffect` translates old `ItemEffect`s. Only behaviours, scripts and Vault artifacts need code,
  and `LegendsKit`'s `RelicHost` runs those for whichever side wears them (`player` in a script means the wearer).
- **An effect never answers an effect.** Damage from a charm, item or relic goes through `Fighter.dealEffect`, and anything
  that answers a hit must skip `Fighter.effectHit`. Without this, on-hit effects on both sides multiply until the game freezes.
- **One hit has a limit.** `Fighter.blowLimit` holds the player to 60% of max HP from a blow and 25% from an effect; foes have none.
  Anything that stores or returns damage counts at most the victim's max HP.
- **Nothing is read from the save in a fight.** Upgrades, binds, mastery and focus come from `arena.legends.you`
  (`ArenaKitSetup`, `masteryOnFor`, `masteryEarned`). A new `PlayerData` read in the arena needs the same gate.
- **A result is written the moment it is decided** (`settleFight` in `endGame`), and dice are seeded and counted (`dice`), so
  reloading never changes anything. Giving up from the pause menu is a loss.
- **Foes are written with their map** and stored on the square, so the dossier shows exactly who is there. `run.omen` adds mutation
  levels to the next foes until a win.
- Clearing map 1 with a base element calls `PlayerData.completeGauntlet`, which unlocks its abstract element.
- `gauntlet*` names left in `PlayerData` are the saved key and unlock records; the key is sold as the Legends Key. Whoever owned the
  Hard Mode key can start at tier 1. `GauntletIntermediaryScene` now serves only the classic campaign's cellars.
- An element with no focuses of its own gets the three in `GenericFocuses` (ids like `any-click@ice`).

## Adding things

A boon is one line in `Boons.ts`. An isle or campaign item joins by itself. An event is one entry in `LegendsEvents.ts`; every
choice must say what it costs. A new kind of square needs `NodeKind`, `KIND_INFO`, `drawGlyph`, a row in `QUIET`, and a case in
`LegendsMapScene.press`/`showSquare`.

## Checks

- `node .check-legends.mjs`: simulates whole runs for every element and prints the power curve of both sides. A few seconds.
- `.verify-legends.mjs <screens|fights|fights2|zodiac|melt|loops|hunt>`: the real game, headless. Use a dev server started after your last edit.
  `loops` puts the whole Vault on both sides, and fails if any hit runs away. `hunt` spends a minute on random
  builds, half of them with healing inverted, and fails on endless recursion; run `hunt1` `hunt2` `hunt3` side by side.
