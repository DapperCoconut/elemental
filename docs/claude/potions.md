# Potions, crates and fishing

What replaced campaign items, artifacts, food, Legends relics, the Vault and the Classic campaign.

| File | Holds |
|---|---|
| `src/potions/PotionDefs.ts` | Every potion, sizes, prices, mixing (`mixOf`), and `brew()`: what a set of drunk potions adds up to |
| `src/potions/PotionSave.ts` | The profile's bag, what is drunk, timed potions, Growth, Cures, crates, the Hub pool |
| `src/potions/Crates.ts` | Crate contents, `crateForWin(shards)`, `rollCrate`, `grant` |
| `src/potions/PotionArt.ts` | `drawBottle`, `drawCrate`, `drawChalice` |
| `src/scenes/arena/ArenaPotions.ts` | Where potions work, the round a fight costs, Divine Respite |
| `src/elements/kits/PotionsKit.ts` | The heal at 50 HP and the drain; plain numbers go to `CharmsKit` as a `CharmEffect` |
| `src/ui/bag/` | The TAB menu's Inventory and Campaign tabs, and `PotionStrip` (the row in the top left, an HTML canvas over the game) |
| `CrateScene`, `RespiteScene`, `PotionBenchScene` | Opening a crate, the "you died" choice, mixing in the Lab |
| `src/isles/content/stores.ts` | All fish, waters, rods, angler recipes and shop stock |

## Rules worth knowing

- A bottle is a string: `heal:b`, `damage+heal:g` (mixed), `sea@fire:b`; sizes `l b g x` last 1, 2, 3 and 1 fights. Read one with
  `parseBottle`, which returns null for anything unknown. The same potion twice adds fights, not strength.
- `potionsWork(arena)` is the one place that says where they count: not ranked, Legends (own run-only potions, `legends/RunPotions.ts`),
  practice, the mine or Reality. Stronghold has no arena. An invasion run is one fight.
- `arena.potionRound` is up while a fight owes a round. `spendPotionRound` is safe to call twice.
- Potions, crates and timed effects belong to the profile. Fish, rods, chalices and perma-potions belong to a campaign slot (`IslesSave`).
- A fight that paid shards pays a crate of about the same worth. Economy and Progression are applied in `earned()`; sales skip it.
- **Vile Potions** and **Swift-Skip** are poured on a quest in the Campaign tab, not drunk. Swift-Skip needs a counted stage.
- Escaping an isle in Invasion pays that isle's own Vile Crate (`ISLE_CRATES`), which holds an element (`INVASION_ELEMENTS`) until you own it.
- Online, the drunk potions ride in `sel` (`potions`) for show. The numbers travel the way charms do.
- Fish have one of four homes: `any`, `ocean`, `isle`, `rare`. A `fish` quest step cannot ask for a particular water.
- `data/Items`, `data/Artifacts`, `ItemsKit` and `ArtifactsKit` remain only for genes and the unlisted City map.

## Checks

`node .check-potions.mjs` (rules, crate averages), `node .check-isles.mjs` (anglers, recipes, rewards), and
`.verify-potions.mjs <fight|respite|isle|hub|legend|invasion|lobby|menus|save|crown>` in the real game (start a fresh dev server first).
- Two rods (`rod-dredge`, `rod-depths`) come only from Depths' quests and can bring up crates and potions: see `quests.md`.
