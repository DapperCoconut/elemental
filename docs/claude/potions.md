# Potions, crates and fishing

What replaced campaign items, artifacts, food, Legends relics, the Vault and the Classic campaign.

| File | Holds |
|---|---|
| `src/potions/PotionDefs.ts` | Every potion, sizes, prices, mixing (`mixOf`), and `brew()`: what a set of drunk potions adds up to |
| `src/potions/PotionSave.ts` | The profile's bag, what is drunk, timed potions, Growth, Cures, crates, the Hub pool |
| `src/potions/Crates.ts` | Crate contents, `crateForWin(shards)`, `rollCrate`, `grant` |
| `src/potions/CrateOpener.ts` | Opens every paid crate over the screen it was paid on; a scene can hold it off with `crateWait()` |
| `src/potions/PotionArt.ts` | `drawBottle`, `drawCrate`, `drawChalice` |
| `src/scenes/arena/ArenaPotions.ts` | Where potions work, the round a fight costs, Divine Respite |
| `src/elements/kits/PotionsKit.ts` | The heal at 50 HP and the drain; plain numbers go to `CharmsKit` as a `CharmEffect` |
| `src/ui/bag/` | The TAB menu's Inventory and Campaign tabs, and `PotionStrip` (the row in the top left, an HTML canvas over the game) |
| `src/ui/bag/PotionShelf.ts` | The bag's potions page: one tile per type (`typeOf`) under catalogue headings (`catalogueOf`), opening a tray of its sizes. A new potion lands in a catalogue by its `isle`/`use` |
| `CrateScene`, `RespiteScene`, `PotionBenchScene` | Opening a crate, the "you died" choice, mixing in the Lab |
| `src/isles/content/stores.ts` | All fish, waters, rods, angler recipes and shop stock |

## Splash potions

`use: 'splash'`: held out from the bag (HOLD OUT) and thrown with a click; right-click puts it away. `src/potions/SplashHand.ts` is the hand: aim, throw,
burst. A scene that can be thrown in has a `splashHand` (`QuestHotkey` lends it to the bag) and answers `why` (not here, not now), `waste` (nothing to hit,
so the click is refused and nothing is used up) and `land`. Never in a fight: a dungeon, or a mimic or the Elder awake, counts as one.

- **Splash Blast** (`blast:b`, `blast:x`): `MineKit`. `BLAST` / `X_BLAST` to each rock, times the Mining Potion and the brace. The mine's keeper believes only
  so much in one report, so a blast is sent in pieces (`runBlasts`). From rocks and crystals (`HubPay`), Stone's quests, any angler; the X from late Depths
  quests, the Elder, and an angler with a rare fish.
- **Splash Weakening** (`weaken:b`): `IsleWorldScene`. Foes hit wait in the slot's `weak` list; `launchFight` spends it into `payload.weak`, and `IslesFightKit`
  turns that into 20% less taken by the player. In a party it covers everyone if whoever calls the fight threw it, else only the thrower. Hunt and Silence quests,
  Rare and better Item Crates, one campaign win in twelve. No angler makes it.
- **Splash Growth** (`grow:b`, `grow:x`) and **Splash Pollination** (`pollen:b`): `HubScene.gardenHand`, `hasten` / `pollinate` in `HubGarden`. Growth moves every
  plant in reach on 3 h (X: 12 h); on a cheat save, the same share of a plant. Pollination takes the nearest growing plant. Only Life's quests pay them; no crate drops one.

## Rules worth knowing

- A bottle is a string: `heal:b`, `damage+heal:g` (mixed), `sea@fire:b`; sizes `l b g x` last 1, 2, 3 and 1 fights. Read one with
  `parseBottle`, which returns null for anything unknown. The same potion twice adds fights, not strength.
- Nobody keeps crates. Pay one with `giveCrate` and leave it: it opens after a beat, or once the fight, talk or fishing is over. ESC opens all that wait.
- `potionsWork(arena)` is the one place that says where they count: not ranked, Legends (own run-only potions, `legends/RunPotions.ts`),
  practice, the mine or Mount Kiri (its own potions, `mountain/Goods.ts`). Stronghold has no arena. An invasion run is one fight.
- `arena.potionRound` is up while a fight owes a round. `spendPotionRound` is safe to call twice.
- Potions, crates and timed effects belong to the profile. Fish, rods, chalices and perma-potions belong to a campaign slot (`IslesSave`).
- A fight that paid shards pays a crate of about the same worth. Economy and Progression are applied in `earned()`; sales skip it.
- **Vile Potions** and **Swift-Skip** are poured on a quest in the Campaign tab, not drunk. Swift-Skip needs a counted stage.
- Escaping an isle in Invasion pays that isle's own Vile Crate (`ISLE_CRATES`), which holds an element (`INVASION_ELEMENTS`) until you own it.
- Online, the drunk potions ride in `sel` (`potions`) for show. The numbers travel the way charms do.
- Fish have one of five homes: `any`, `ocean`, `isle`, `rare`, `court` (one court's own water, see `skills.md`). A `fish` quest step cannot ask for a particular water.
- `data/Items`, `data/Artifacts`, `ItemsKit` and `ArtifactsKit` remain only for genes and the unlisted City map.

## Checks

`.verify-splash.mjs <mine|isle>` throws both kinds in the real game.

`node .check-potions.mjs` (rules, crate averages), `node .check-isles.mjs` (anglers, recipes, rewards), and
`.verify-potions.mjs <fight|respite|isle|hub|legend|invasion|lobby|menus|save|crown|crates>` in the real game (start a fresh dev server first).
- Two rods (`rod-dredge`, `rod-depths`) come only from Depths' quests and can bring up crates and potions: see `quests.md`.

## Corrupted crates (Void)

A win as Void with Void Market (E+) calls `corruptWin(element, crate)` right after `giveCrate` (duel results, isles results, Hub duels). It rolls void crystals by the
crate's tier and queues them in Void's own save; the next `openCrate` adds them as a `voidcrystal` prize, and `CrateScene` draws the crate dripping. A new screen that pays a crate for
a won fight should call it too.
