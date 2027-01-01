# The courts' trades (Ten Isles)

Every court of the campaign gets one of fishing, mining or gardening as its own. **Brandmark is built; the other nine isles are not.**
The map of all sixty courts is in the memory note `project_court_trades`. Code: `src/isles/trades/`.

The user's rules: gardens are mostly waiting, like the Hub's, with ways to hurry them and a few odd plants. A lost fish gets away. A lost mine
run keeps half. Focuses come from all sorts of places, mostly easy ones, not one per court for its own element. Co-op was not wanted at first:
a party gets no trade fights and no mine.

| Court | Trade | What is its own |
|---|---|---|
| Hearth | garden | four ash beds, bellows (let go on the green), Emberthirst (grows on won fights) |
| Candlewick | garden | hives (cut comb, stop at the hum), swarms to lead to plants (double yield), the Skep Queen |
| Boilerworks | mine | the Undercroft: a drill kept off the red, vented on right click |
| Powder | mine | the Lode: a pick and a few kegs, chains through black seams, ore doubles at three in a blast |
| Corona | fishing | the Glass Pool: let go of the line at a discharge |
| Caldera | fishing | lava: a heatproof rod, a line that burns, fish that only live there |

## Where things are

- `Goods.ts` is the table: goods, plants, tools, what boards make, and `GOALS`, which pay once. Costs and prizes are **tokens** (`good:clinker:3`,
  `focus:<id>`, a bottle key), listed at its top. `Works.ts` holds every rule: `pay`, `craft`, `deed`, beds, bellows, hives. `TradeState.ts` is the save.
- **`deed(what, n)`** reports anything done. It counts goals and quests (`{ kind: 'trade', what, count }`), and returns what to tell the player.
- `Places.ts` puts boards, beds, hives, bellows and mine mouths in the courts as `trade` POIs. `TradeWorld.ts` runs them for `IsleWorldScene`.
- `DigScene.ts` is a mine: `DigGen.ts` makes a floor, `DigArt.ts` draws it, `DigSites.ts` says what is in it. The run lives in `T().dig`, since floors 3 and
  6 have a guardian fought in the arena (`TradeFights.ts`) and the run carries on after. The dust in the air drifts towards the ladder.
- `FishBoss.ts` makes a world boss of any fish (`fish:<fish>@<water>`). `FishDef.wild` is how often one fights instead of coming quietly.
- Every water on the isles is now fished by eye (cast beside a shadow, not on it) and any big fish may fight. The Hub keeps the old way.
- `IslesFightPayload.kind === 'trade'` is settled by `settleTrade` in `IslesResultScene`: no days pass and no unrest stirs.
- `data/FocusSources.ts` tells the focus screens which board gives a focus.

## Adding a court

A row in `Places.ts`, its goods/plants/goals in `Goods.ts` (or its fish in `stores.ts`: `home: 'court'` and a `water`), and two quests that use
the `trade` objective. Add the isle's element to the list of finished isles in `.check-isles.mjs`.

## Checks

`node .check-isles.mjs` (tokens, deeds, places, 720 mine floors dug out) and `.verify-trades.mjs <garden|hive|steam|powder|fish|fights>` in the real
game. Start a fresh dev server first: one that has been edited under holds two copies of the save.
