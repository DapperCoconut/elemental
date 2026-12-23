# Invasion: island journeys

Invasion since 2026-12-22. Pick an isle, fight through every section of its ruins with a party of up to four (friends or
bots), hold a timed last stand, get out. Full kit from the start. The City and the Mansion are no longer in any menu; their code
stays, and the Mansion still runs the Classic campaign's invasion nodes. Only Brandmark is written: the other nine show
on the chart as NOT YET CHARTED until they have an entry in `JOURNEYS`.

## Files (`src/invasion/journey/`)
- `JourneyTypes.ts`: all content and wire types. **Read `StepDef` first**: clear, hold, work, fetch, relay, push, nests, search,
  guard, boss, ride, stand.
- `content/<isle>.ts` + `content/index.ts` (`JOURNEYS`, `JOURNEY_CHART`): data only. Screens reuse the isles' own painters and solids.
- `JourneyCore.ts`: what every machine runs for itself: stage, HUD, walls, floor damage to its own player, the E focus (`focusAt`).
- `JourneyDirector.ts`: host/solo. Owns `st: NetJourneyState`: steps, spawns, husk steering, barricades, bots' jobs, wipes, exits.
- `JourneyGuest.ts`: a co-op guest. Gets `st` in `huskSnap.j`, events as `jEv`, sends `jAct` (holding E or not).
- `JourneyParty.ts` (bots), `JourneyNav.ts` (flow fields), `JourneyHazards.ts` (deterministic by screen clock), `JourneyStage.ts`,
  `JourneyProps.ts`, `JourneyHud.ts`, `JourneyMap.ts` (InvasionMap adapter; a "room" is a screen index).
- `src/ui/JourneyChart.ts`: the menu page. Best runs: `PlayerData.journeyBest`, keyed `isle:difficulty`.

## Rules worth knowing
- Everybody down = the section restarts, twice (`RETRIES`), each time with ~12% fewer husks; then the run ends.
- Few husks, strong ones: `HORDE` in the director turns the `mob` numbers written on screens into half as many at 2.4× health and
  2.6× bite. Tune there, not per screen. A blow of 5.5% health or more staggers the player.
- Solo (party of 1): one second wind per section, since nobody can revive you.
- Hazards hurt each player on their own machine, through `Fighter.asNonAllyDamage`; the host applies them to bots and husks.
- Anyone lying in the lava's way is hauled ahead of it (`dragClear`), or they could never be revived.
- `st.c` below zero = title card up: nothing moves, and the player is guarded.
- `InvasionKit.wave` is the threat level (1 + 0.3 a screen), not a count. Quests hear a cleared screen as a wave.
- No text pop-ups over the fight: talk goes to `JourneyHud.say`.

## Adding an isle
Give it a signature threat nobody else has (list in `JOURNEY_CHART.hook`), 7–10 sections, at least one new obstacle, and a
`stand` at the end. New step kinds go in `StepDef` + `begin`/`tickStep` + `focusAt` + a painter. Then:

```bash
node .check-journeys.mjs                                  # walls, reachability, ids, text lengths
# with a dev server STARTED AFTER your last edit (hot-reloaded ones hold two copies of modules):
URL=... node .verify-journeys.mjs screens <dir> 0 9 <isle>   # screenshots
URL=... node .verify-journeys.mjs play    <dir> 0 6 <isle>   # every step can be finished
URL=... node .verify-journeys.mjs fair    <dir> 0 6 <isle>   # damage, falls and time per screen for a middling player
URL=... node .verify-journeys.mjs coop    <dir>              # two pages over a pretend wire
```
