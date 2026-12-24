# Seas of Oblivion

Player-built ships, an open sea to steer them on, and seven worms under seven rune stones. All of it is in `src/isles/sea/`.

| File | What it owns |
|---|---|
| `ShipBlocks.ts` | Data only: materials, fittings, yard tiers, blueprints, stats, faults, wreck/patch, old-save conversion |
| `ShipDeck.ts` | A ship laid out on screen: where a crew can stand (`on`, `dist`, `stand`), and all block/fitting art |
| `ShipyardScene.ts` | The builder. Opened from the dock's SHIPYARD tab |
| `OblivionScene.ts` | The open sea: steering, obstacles, landing, rune panels |
| `Runes.ts` | The seven sins (place, potions, element), rune progress, the saved `Trip` |
| `SinWorms.ts` / `SinWormArt.ts` | The fights / how they look |
| `SeaVoyageKit.ts` | The arena side: dock crossings, the Far Wastes, and the deck a worm is fought on (`dest: 'sin:<id>'`) |
| `Nets.ts` | What a trailing net brings up |

## Rules

- **A boat is `Save.S().boat`**: `cells` keyed `"c,r"` (column either side of 0, row from the bow). Never ask "which boat": ask
  `shipStats(cells, upgrades)` and `shipFaults(cells)` (empty = may sail). Masts are free and there must be one.
- **Parts are never lost by building.** What comes off goes to `boat.stock`, which is used before coins.
- **Sinking** (`wreck`) takes about a third of the blocks and remembers the ship in `boat.plan`; the shipwright's `patch` puts it back.
- **Losing to a worm costs nothing**: the rune stays lit, the potions stay poured, the ship is whole.
- Any size of a potion counts, single-potion bottles only, cheapest first (`bottlesFor`).
- A fight leaves the sea scene, so `setTrip` holds where the ship was; `OblivionScene` started with `{}` picks it up. It is not in the save.
- Elements given by worms are in `SEA_ELEMENTS` if nothing else gives them (Passion, Pain); the rest were in the roster already.
- A worm may only start a move when `idle(w)`: swimming, with its head out from under the ship. A new sin must use it.
- Co-op guests cannot sail; the host's party waits on the quay, as for any crossing.

## Checking

`.verify-seas.mjs <part> [shots-dir]` plays one part in headless Chrome: `yard sea save voyage wrath sloth envy greed lust pride gluttony`.
The parts are independent; run about four at a time.
