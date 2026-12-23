# Invasion: island journeys

Invasion since 2026-12-22. Pick an isle, fight through every section of its ruins with a party of up to four (friends or
bots), hold a timed last stand, get out. Full kit from the start. The City and the Mansion are no longer in any menu; their code
stays, and the Mansion still runs the Classic campaign's invasion nodes. An isle without an entry in `JOURNEYS` shows on the
chart as NOT YET CHARTED. What each isle is, and which objectives belong to whom: **`invasion-isles.md`**.

## Files (`src/invasion/journey/`)
- `JourneyTypes.ts`: all content and wire types. **Read `StepDef` first**: clear, hold, work, fetch, relay, push, nests, search,
  guard, boss, ride, stand.
- `JourneyScript.ts`: **the API for everything bespoke** (`Rule`, `Script`, `Host`, `Paint`, `HuskRole`). Read it whole before writing an isle.
- `JourneyView.ts`: room size against screen size. `content/<isle>/` + `content/index.ts` (`JOURNEYS`, `JOURNEY_CHART`): data only. Screens reuse the isles' own painters and solids.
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

## Rooms and camera
Rooms are 1200×800 (`NAV_W/NAV_H`), shown whole by a camera standing back (×0.8). `JOURNEY_CAMERA` in `JourneyView.ts` is the
**one switch**: `'close'` gives the old closeness, following the player through the same rooms. On a journey the arena scene's
`this.scale` reports 1200×800, so every kit works unchanged; the ability tray is drawn by its own camera at normal size.
Playable floor: x 32–1168, y 84–728. `widen()` turns Brandmark's old 960×640 screens into these; new isles never need it.

## The dead
- `ScreenDef.den`: the only place they come up, five holes in a cluster, each under a green circle (`st.sp`, `RISE_MS`) first.
  Bursts, `rise` and `h.summon()` all go through the circle. A den the front has swallowed goes quiet.
- `JourneyDef.kin`: the six courts. `rollDead` draws the section's own court three times as often as the others. Courts no other mode
  has husks for (wax, tempest, dream, clay, quantum, justice) are `JOURNEY_FAMILIES` in `HuskVariants.ts`.
- An isle's own dead: numbers in `content/<isle>/husks.ts`, habits and looks in `JourneyDef.husks`, id `isleHusk(isle, id)`.
- **Bump `NET_PROTOCOL_VERSION` when husks are added**: the index is the wire id.

## Adding an isle
Its own rule (`JourneyDef.rule`), 7–10 sections, 16–18 screens, about ten objectives as `Script`s that no other isle has (add them to
the ledger first), and a `finale` script at the end. Scripts live beside the content and need `tick`, `paint` and `jobs`:
`jobs` is what bots do, what the test player does, and proof that it can be finished. Then:

```bash
node .check-journeys.mjs [isle]                           # walls, reachability, ids, text lengths
# with a dev server STARTED AFTER your last edit (hot-reloaded ones hold two copies of modules):
URL=... node .verify-journeys.mjs screens <dir> 0 9 <isle>   # screenshots
URL=... node .verify-journeys.mjs play    <dir> 0 6 <isle>   # every step can be finished
URL=... node .verify-journeys.mjs fair    <dir> 0 6 <isle>   # damage, falls and time per screen for a middling player
URL=... node .verify-journeys.mjs coop    <dir>              # Brandmark, two pages over a pretend wire
URL=... node .verify-journeys.mjs coop2   <dir> 0 6 <isle>   # any other isle: numbers arrive, the guest can work
node .area-atlas.mjs <isle> <dir> [shard] [shards]           # maps of its areas with a grid and the solids
```

## Writing scripts: what went wrong the first time
Reference isle: **`content/water/`** (`tide.ts` the rule, `dead.ts` + `husks.ts` its dead, `palace/reach/town/harbour.ts` scripts, `index.ts` screens).
- Shooters back away from whoever is near them and ignore `lure` while they do. If the room only works when everything follows the lure, set `lureAll`.
- Ordered pickups: ask what happens when every hand is full and the one needed is on the floor. Run `play` with a party of **two** on every room; it finds stalls that four and one do not.
- `jobs()` must never flicker. "If near A go to B" needs hysteresis (stay until A is *finished*), and a path is
  followed by *distance along it* (`toSegment`, then a bit further), never by nearest-waypoint-then-next, which walks back and forth. Give spots 20px+ apart from solids.
- Things every body must do (get across) are `all: true`; latch who has done it, never ask for everyone at once.
- `use` runs every held frame. `h.take` needs no `p.tap`; switches, throws and rhythm do. A held key taps once only, so rhythm
  must also move, slowly, for somebody just holding on. Bots: accept `p.tap || p.bot`, and have them wait for the right moment.
- Party of 1: a longer memory (a wheel stays open 10s), one is enough, or shorter. Test it: it is the case that breaks.
- A husk's `paint` gets the isle rule's `v`; a **boss** gets the step's. `h.isle` reads the rule from anywhere.
- Several hazards overlapping: remember each hit by bit, not "the last one".
- The talk panel covers y 630–720 and the dial x 12–190, y 115–145. Put meters at y 585 or on the thing itself.
- Paint what a player must do next with `ring` + `arrow`, big and near it; a colour change is not enough on a busy floor.
- Run `fair` at 2 and 3 as well as 1 and 4: that is where people deadlock, each holding half of something.
- `h.lose` is for the finale and the one or two things that cannot be got back.
