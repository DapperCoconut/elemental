# Seas of Oblivion

Player-built ships, an open sea to steer them on, and seven worms under seven rune stones. All of it is in `src/isles/sea/`.

| File | What it owns |
|---|---|
| `ShipBlocks.ts` | Data only: materials, fittings, yard tiers, blueprints, stats, faults, wreck/patch, old-save conversion |
| `ShipDeck.ts` | A ship laid out on screen: where a crew can stand (`on`, `dist`, `stand`), and all block/fitting art |
| `ShipyardScene.ts` | The builder. Opened from the dock's SHIPYARD tab |
| `OblivionScene.ts` | The open sea's host (`Sea`): steering, obstacles, landing, rune panels. What is on the water is a part in `src/skills/seafaring/` |
| `SeaArt.ts` | Isles, rocks, flotsam and rune stones |
| `Quay.ts` | A court's quay, the `quay` place |
| `Runes.ts` | The seven sins (place, potions, element), rune progress, the saved `Trip` |
| `SinWorms.ts` / `SinWormArt.ts` | The fights / how they look |
| `SeaVoyageKit.ts` | The arena side: dock crossings, the Far Wastes, and the deck a worm is fought on (`dest: 'sin:<id>'`) |
| `Nets.ts` | What a trailing net brings up |

## Seafaring (`src/skills/seafaring/`)

A thing at sea is a `SeaPart` (`Parts.ts`): `step`, `under`, `over`, `hud`, `dots` (what the chart and the edge markers show), `foes` (what guns may hit). A new
one goes in the list `OblivionScene` builds, never in the scene itself.

| File | What it owns |
|---|---|
| `Yardwork.ts`, `DockGear.ts` | What blocks, fittings, yards, patches and sails/rudder/pump take. Materials only; the yard and the bench read the same recipes |
| `Waters.ts`, `Weather.ts` | The five side seas: where, what opens each, and their hazards |
| `Currents.ts`, `Wrecks.ts` + `Winch.ts`, `Gulpers.ts` | Those three tracks |
| `Haul.ts` | Every table of what the sea pays |
| `TradeRules.ts`, `Trade.ts`, `Powers.ts` | Cargo, smuggling, crew, charts; patrols and races; the Masterwork powers |
| `Islets.ts`, `IsletPart.ts`, `IslandScene.ts` | The small islands: table, seen from the ship, ashore |
| `Yards.ts`, `TradeRows.ts` | The ten courts' rules, and the menus of quay and dock |

- **Coins never buy a part of a ship.** The first raft is free, and a wreck patches with tier 1 stuff.
- A thing is offered only at its home court until it has been done once (`mayRun`, `crewAt`, `powerAt`).
- The side seas lie outside the isles' water, so none is ever on the way between two isles.

## Rules

- **A boat is `Save.S().boat`**: `cells` keyed `"c,r"` (column either side of 0, row from the bow). Never ask "which boat": ask
  `shipStats(cells, upgrades)` and `shipFaults(cells)` (empty = may sail). There must be a mast.
- **Parts are never lost by building.** What comes off goes to `boat.stock`, which is used before materials.
- **Sinking** (`wreck`) takes about a third of the blocks and remembers the ship in `boat.plan`; the shipwright's `patch` puts it back.
- **Losing to a worm costs nothing**: the rune stays lit, the potions stay poured, the ship is whole.
- Any size of a potion counts, single-potion bottles only, cheapest first (`bottlesFor`).
- A fight leaves the sea scene, so `setTrip` holds where the ship was; `OblivionScene` started with `{}` picks it up. It is not in the save.
- Elements given by worms are in `SEA_ELEMENTS` if nothing else gives them (Passion, Pain); the rest were in the roster already.
- A worm may only start a move when `idle(w)`: swimming, with its head out from under the ship. A new sin must use it.
- Co-op guests cannot sail; the host's party waits on the quay, as for any crossing.

## Checking

`.verify-seas.mjs <part> [shots-dir]` plays one part in headless Chrome: `yard sea save voyage wrath sloth envy greed lust pride gluttony`,
and for Seafaring `port winch hulls current gulper levi seas islands dig trade race patrol quay dock power` (`IDS=a,b` picks islands or courts).
A scene that was restarted needs one drawn frame (`shot`) before the mouse lands where it points.
