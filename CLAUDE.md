# CLAUDE.md

## Commands

```bash
npm run dev      # Start Vite dev server with hot reload (localhost:5173)
npm run build    # TypeScript type-check + Vite production build → dist/
npm run preview  # Serve the production build locally
```

There are no lint or test commands. Type correctness is enforced by `tsc` (strict mode) during `build`. Always run `npm run build` to verify changes compile cleanly before finishing.

The code is managed by git.

## Architecture Overview

**Elemental** is a browser combat game built with Phaser 3 + TypeScript, bundled by Vite. There is no backend — all persistence is via `localStorage` through `src/data/PlayerData.ts`.

### Scene Flow

```
BootScene → TitleScene → MenuScene → ArenaScene → GameOverScene → TitleScene
                       ↗ ShopScene
                       ↗ LabScene
                       ↗ QuestScene
TitleScene → HubScene (+ HubUiScene, HubPickScene) ⇄ ArenaScene
TitleScene → LegendsScene → LegendsMapScene ⇄ ArenaScene
TitleScene → MountainPickScene → MountainScene ⇄ MountainBattleScene (over ArenaScene) → GroveScene ⇄ ArenaScene → KiriEndScene
TitleScene → RankedScene → RankedBanScene → RankedSelectScene → ArenaScene ⇄ RankedIntermissionScene (best of 3)
```

- **TitleScene**: five doors: HUB opens `HubScene` directly; BATTLE / ADVENTURE / SIEGE / WORKSHOP each open a full screen of mode panels (`categories()` is the one list of destinations), plus the ranked "flex" plate.
- **Ranked**: `src/data/RankedData.ts` owns the ladder (Bronze–Diamond III/II/I + Excelsius), RP, the save, bans, and `rankedDifficulty(step)` (interpolated `DifficultyConfig`). The `RankedSeries` object rides in ArenaScene's `ranked` scene data and is handed back to `RankedIntermissionScene`, which scores it and relaunches via `startRankedGame()`. Badges are drawn by `src/ui/RankBadges.ts` (`addRankBadge`).

- **BootScene**: Runs once. Generates *all* sprite textures dynamically via Phaser's graphics API — there are no image assets. Every element icon and projectile shape is drawn in code here.
- **MenuScene**: Three-phase UI — pick player element, pick enemy element, pick difficulty. Also where mutations are selected.
- **ArenaScene**: The combat loop orchestrator. Handles input dispatch, per-frame updates, projectile collision, NPC AI ticks, and HUD rendering. Per-element logic is progressively being moved into `src/elements/kits/[Element]Kit.ts` files — see ElementKit Pattern below.
  Its biggest pieces are free functions taking `arena: ArenaScene` in `src/scenes/arena/`: legacy kit adapters (`ArenaKitSetup`), mode kits (`ArenaModeSetup`), overlaps + damage events (`ArenaCombatEvents`), CastContexts (`ArenaCastContexts`), `NpcAiStateBuilder`, the speed-mult chain (`ArenaSpeedMults`), HUD build/tick (`ArenaHud`, `ArenaHudUpdate`) and `NpcMasteryReplay`. A legacy kit's adapter goes in `ArenaKitSetup`; a member those modules need cannot be `private`.
- **LabScene**: Drag two base elements into slots and spend a Nucleus to unlock a combined element.
- **ShopScene**: Spend shards to buy element-specific upgrades (5 slots per base element).

### Three downloads (`src/ui/LateScenes.ts`)

The title screen loads alone; `src/game.ts` (every other scene) follows while it is up; the isles' content (`src/isles/content/all.ts`) is
fetched by `loadIsles()` the first time a screen in `needsIsles` opens. So: a new scene goes in `src/game.ts`, not `main.ts`; a new screen that
reads `IslesRegistry` goes in `needsIsles`; nothing reads the registry at import time; `TitleScene` never imports the `../ui` index or a kit.
Run `.verify-first-steps.mjs split` against a build.

### A new player's first hour

`src/data/FirstSteps.ts`: a browser with no save gets one guided fight (`src/guide/GuideKit.ts`), then the title's doors open by fights finished
(`OPENS`). A new mode on the title needs a `door`. Run `.verify-first-steps.mjs <guide|doors|old>`.

### Element + Ability System

Each element is defined in `src/elements/[id].ts` and exports a const implementing `Element`:

```typescript
interface Element { id: string; name: string; color: number; emoji: string; abilities: Ability[]; }
interface Ability { id: string; name: string; description: string; displayKey: string; cooldown: number; cast(ctx: CastContext): void; }
```

The `CastContext` (defined in `src/elements/Ability.ts`) is a large object passed to every `cast()` call. It exposes 60+ arena methods: `dealAoeDamage`, `dashCaster`, `healCaster`, `spawnPuddle`, etc., plus element-specific methods for every element. ArenaScene builds this context via `buildPlayerContext()` and `buildNpcContext()`.

**Ability registration flow** — adding a new element (registered kit; see Kit Registry below) touches:
1. `src/elements/[id].ts` — define the abilities; `cast()` calls `ctx.kit<FooKit>('id').doX(ownerOf(ctx), …)` (no new `CastContext` methods)
2. `src/elements/kits/[Element]Kit.ts` — the kit, `implements KitModule`, bot included
3. `src/scenes/ArenaScene.ts` — one line in `registerKits()`; ability bar color in the color map
4. `src/scenes/BootScene.ts` — generate any new projectile/element textures
5. `src/data/ElementRoster.ts` — add to `ELEMENTS` / `COMBINED_ELEMENTS` / `VAULT_ELEMENTS` etc., and to `ELEMENT_DATA_MAP`. This one table feeds every element-selection screen (menu, campaign, Legends, online lobby) — nothing else needs touching to make an element appear in a mode.
6. `src/data/Recipes.ts` — if it's a combined element, add the recipe

**Summons look like the cast.** Anything an element puts on the field that walks, flies or has a face (animals,
soldiers, pets, critters) uses the critter body plan in `src/elements/kits/ElementVisuals.ts` (`drawCritterOrb`,
`drawCritterBall`, `drawCritterEyes`, `drawCritterGlint`): round orb body, ball feet/hands, big round eyes, the
animal's identity as accessories (horns, ears, snout, tail). No stick legs or realistic silhouettes. See Nature's
`drawCow`/`drawWolf`.

**A mastered fighter is somebody else.** Every mastery, **including any added from now on**, gets its own character, as striking as the ones there; it isn't done without one. Each is a `MasterLook` in `src/elements/kits/mastery/Looks1-3.ts`, drawn with `Brush.ts`
and named by the rig's `masterForm`; it replaces the rig's painted layers. No shared template: no house halo, ring or gold tint. What a fight needs to show
(held weapon, charge, armour) goes in the rig's `drawLive` / `formPower` / `formAccent`, and a form that is its own body in `masterOff`. A skin extending an
element's rig sets `masterForm = null`. Snow, Flint and Silence draw theirs in their own rigs. Run `.shot-masteries.mjs [ids]` for normal and mastered side by side.

### Element Selection Screens

Menu, campaign, Legends and online lobby all read `src/data/ElementRoster.ts` — **never hand-copy the roster**.
Cards come from `src/ui/ElementSelectGrid.ts` (no emoji on a card; live portrait), profiles from
`src/data/ElementProfiles.ts` (a new element needs an entry). Id traps: `sand` is Time, `dune` is Sand, `slime`
is Venom, `goo` is Slime, `gum` is Savor, `chalk` is Paint, `magic` is Math (kit: `MathKit`), `silence` is Fear (kit: `FearKit`), `mute` is Silence (kit: `SilenceKit`), `conquest` is Emotion (kit: `EmotionKit`), `arcana` is Magic (kit: `ArcanaKit`), `sugar` is Pain (kit: `PainKit`). Details: `docs/claude/element-selection.md`.

### Encounters (the duel's FIGHT)

A plain duel asks FIGHT or CUSTOM after the player's pick. FIGHT asks for a difficulty, which sets how the bot
plays and its gear (`ENCOUNTER_TIERS` in `src/data/Encounters.ts`), and separately a mutation level on a slider (0–30). It rolls the whole foe, shows it on `EncounterScene`, and carries it through ArenaScene as `encounter` so `GameOverScene` can offer a rematch
or a new foe at the same difficulty and mutation level. Launch only through `startEncounterFight`.

### 1V1, 2V2 and Tag Team (plain duels)

Picked beside the difficulty on both FIGHT and CUSTOM (`src/data/DuelFormats.ts`, which also sets what each pays). Tag team is the `secretTag`
chain with `foeData`, so each foe brings its own gear. In a 2V2 the lead foe is the arena's `npc` with its whole kit; the second of each side is an
Invasion `Companion` with simple attacks, run by `PairKit`. Don't use `DuoKit` for it: a registered kit's bot does nothing there.
Run `node .verify-formats.mjs <part>`.

### Charms and Crests

150 rune stat boosts set in per-element crests (`src/data/charms/`, `CharmsKit`, `CrestScene`). A new element needs a crest line
in `Crests.ts`, and **every mastery, including any added from now on, needs its mastered half** (extra sockets, strokes, a colour; `npm run build` fails without it); a new kit must tag DoT ticks `{ dot: true }`, scale DoT durations by `victim.statusDurMult`, and wrap blast radii
in `splashOf(owner, r)`. Run `node .check-charms.mjs`. Details: `docs/claude/charms.md`.

### Focuses (perks are retired)

One playstyle per element: a boost to part of its kit, nerfs elsewhere, and a tint (`src/data/Focuses.ts`, `FocusKit`).
Each element has one mixed in the Lab, one in the Disgraced Lab (`src/data/FocusRecipes.ts`) and one with no source yet; cheat mode has all. All 100 elements have three (`src/data/focuses/` holds everything after the Lab fusions). A new element needs three. Kits read `hasFocus(owner, id)`; don't add perks or `hasPerk` branches.
Run `node .check-focuses.mjs` and `.verify-focuses.mjs <element>`. Details: `docs/claude/focuses.md`.

### Venom, the boss under the bench

Four bodies that absorb random elements (a win opens the Disgraced Lab), a hard form whose spare-or-kill ending gives Dream or Justice: `src/boss/venom/`, entered by the trapdoor at Venom's counter on
`QuestScene`. One "strain" per element holds all it changes. Run `.verify-venom.mjs`. Details: `docs/claude/venom-boss.md`.

### Potions, crates and fishing

Replaced every campaign item, artifact and food, the Vault and the Classic campaign: `src/potions/`, `ArenaPotions`, `src/ui/bag/` (TAB menu),
fish/rods/anglers in `src/isles/content/stores.ts`. `potionsWork(arena)` says where they count (never ranked). A fight win pays a crate, not
shards. Run `node .check-potions.mjs`. Details: `docs/claude/potions.md`.

### Quests

Eight quest givers on `QuestScene` (Venom has three lines, the last endless), a TAB log (`QuestLogScene`), bounties, MEGA mutations (`src/quests/`) and anomaly runes in duels (`AnomalyKit`). Report anything a quest could
count through `note()`. Run `node .check-quests.mjs`. Details: `docs/claude/quests.md`.

### Hunter's Journal (replacing the Codex)

The HUNTER tab in the TAB menu: `src/journal/`. Taped photos are small stills; clicking one runs the real arena in a window from a key script
(`showcase`). Only Fire so far. Run `.verify-journal.mjs`. Details: `docs/claude/hunter-journal.md`.

### Legends (replaced the gauntlets)

The roguelike climb: `src/legends/`, `LegendsScene`, `LegendsMapScene`. Both fighters can carry charms, run-only potions, boons, focuses,
masteries and mutations. **Damage from any charm, potion or boon goes through `Fighter.dealEffect`, and anything that answers a hit
skips `Fighter.effectHit`**: otherwise the two sides' effects feed each other until the game freezes. In the arena, read what the
player owns through the `arena.legends` gate, not `PlayerData`. Run `node .check-legends.mjs`. Details: `docs/claude/legends.md`.

### Invasion (island journeys)

A linear escape through an isle's ruined sections with a party of up to four, ending in a last stand of the isle's own: `src/invasion/journey/`,
content in `content/<isle>/`. Bespoke objectives are `Script`s (`JourneyScript.ts`); **no objective is used on two isles**
(ledger: `docs/claude/invasion-isles.md`). Rooms are 1200×800; `JOURNEY_CAMERA` in `JourneyView.ts` switches the zoom. The City and Mansion maps are
unlisted, but the Mansion still runs campaign invasion nodes. Run `node .check-journeys.mjs`. Details: `docs/claude/invasion-journeys.md`.

### The Hub

A walkable place shared live with other players: market stalls (charms for shards), a four-floor mine (mimics, timed dungeons), a shrine that turns elemental shards into elements, a garden (seeds that ripen offline, event seeds, golden seeds), a football pitch, an auction, callouts (E) that bring bots over, and bots.
`src/hub/`, `HubScene` (ground) + `HubUiScene` (menus). The `Hub` peer singleton is separate from `Net`, which only carries a duel.
Arena hooks go through `HubArenaKit`. Run `.verify-hub.mjs` and `.check-auction.mjs`. Details: `docs/claude/hub.md`.

### Perfect Void (the Hub's boss)

Four platforms round the shrine start a five-phase boss for Subterfuge, Wood, Earth and Electricity, people or bots: `src/voidboss/`, `hub.mode === 'void'`.
Its hooks into those four kits go through `voidFight` (`VoidHooks.ts`). Run `.verify-void.mjs`. Details: `docs/claude/perfect-void.md`.

### Fear (id `silence`): the night inside a fight

Fear's Q+ stops a plain duel for a 40s night in the office (`src/night/duel/`): the victim plays `HauntOfficeScene`, Fear moves the monsters on `HauntMapScene`, either seat can be a bot or online.
`Night.ts` rules are shared with the Virus's night. Run `node .check-haunt.mjs`, `.check-night.mjs` and `.verify-fear-kit.mjs <part>`. Details: `docs/claude/fear.md`.

### Football (the Hub's pitch) and the isles' secret bosses

- Football: 3v3, people or bots, `src/football/`, `hub.mode === 'ball'`. The ball is the arena's `npc`, so damage, slows and stuns reach it as they would a foe; a kit that
  stuns through its own field needs it in `BallKit.settle`. Run `.verify-football.mjs`. Details: `docs/claude/football.md`.
- Secret bosses share `src/boss/secret/SecretBoss.ts` (arena, `secret` scene data) and `isles/world/SecretSpots.ts` (the way in). Glass: side-on parkour in the
  Dunesea, `src/boss/glass/`, `.verify-glass.mjs`, `docs/claude/glass-boss.md`. Virus: in the Hush Court, behind the first-person night game (`src/night/`, five
  reusable entities), `src/boss/virus/`, `.verify-virus.mjs`, `.check-night.mjs`, `docs/claude/virus-boss.md`.
- Adrenaline, Glass and Code come from these as elemental shards (`TROPHY_SHARDS`), for the Hub's shrine.

### Mount Kiri (behind the title's crack; gives Splice)

Five elements climb an 8-bit mountain to Splice: `src/mountain/`. A battle is a small RPG screen over the real arena; each foe's turn is its real kit and bot, in an arena of its own
(`Rounds.ts`), while Splice's attacks are bespoke (`Blades.ts`). Run `.verify-mountain.mjs <part>`. Details: `docs/claude/mount-kiri.md`.

### Menu Style

Selection screens are slanted colour panels with live fighters, built from `src/ui/Poster.ts` + `RosterTiles.ts`; a new menu scene needs a row in
`src/ui/SceneWipe.ts`. Screenshots: `.shot-menus.mjs`. Details: `docs/claude/menu-style.md`.

### Menu Dioramas

The workshop menus (Shop, Labs, trophy hall) are drawn rooms with a character, built from
`src/ui/{Woodwork,SpeechBubble,ItemArt,Glassware,LabBench}.ts` + `src/ui/characters/`. **Dialogue there is
business only** (prices, effects, "buy?", results — no banter). Details and the `.shot-menu.mjs` screenshot
tool: `docs/claude/menu-dioramas.md`.

### Kit Registry (all new elements)

New elements are **registered kits**: `src/elements/kits/KitModule.ts` holds `KitModule` (the hooks ArenaScene and
the bot call — all optional but `id`/`reset`/`update`), `KitArenaApi` (the shared adapter, built by
`ArenaScene.kitApi(id, extras?)`), `KitBot` (what `bot()` gets) and `KitRegistry`. Template: **`FearKit.ts`** (id
`silence`). A new element adds **one line** to `ArenaScene.registerKits()` and nothing to `CastContext`,
`NpcAiState`, `NpcOpponent` or any ArenaScene chain. A kit that leaves something harmful on the floor adds a row to `src/combat/FloorHazards.ts`. Need a hook the registry lacks? Add it to `KitModule` +
`KitRegistry` + one call site, so every later kit gets it. If the kit needs something from the arena, add it to
`KitArenaApi` when other kits could use it too; use `kitApi` extras only for one-offs.

### ElementKit Pattern (legacy hand-wired kits)

The kits before Fear are wired by hand, as below. Don't migrate them unless asked. See `MagnetKit.ts`, `LightKit.ts`, `GunpowderKit.ts`, or `TechnologyKit.ts`.

**Structure:**
- `[Element]ArenaApi` interface — the narrow surface the kit needs from ArenaScene. Use property getters (`get player()`, `get npc()`, etc.) in the adapter object so references stay live across match restarts.
- `[Element]Kit` class with:
  - All element private state fields (player + NPC mirrors)
  - `reset()` — reinitializes all state; called every match start
  - `handleInput(dt)` — handles keyboard input for this element
  - `update(dt)` — per-frame logic (auras, timers, projectile updates, HUD)
  - Public accessors for any fields read by ArenaScene (speed bonuses, active flags, etc.)
  - Public `do*()` methods called from `buildPlayerContext()` / `buildNpcContext()`

**ArenaScene size discipline:** ArenaScene is already large and must not grow materially. Any new element logic, state, or helpers belong in the kit — not in ArenaScene. The only code that should land in ArenaScene for a new element is: the kit field declaration, the adapter + constructor call in `create()`, `handleInput`/`update` dispatch lines, `buildPlayerContext`/`buildNpcContext` call sites, speed mult accessor reads, and the ability bar color entry. Wiring a kit typically adds ~50 lines to ArenaScene. If you find yourself adding significantly more than that, move the excess logic into the kit instead.

**Wiring in ArenaScene:**
```typescript
// Field
private [element]Kit!: [Element]Kit;

// In create() — construct once, reset on subsequent calls
if (this.[element]Kit) {
  this.[element]Kit.reset();
} else {
  const arena = this;
  const api: [Element]ArenaApi = {
    get player() { return arena.player; },
    // ... other getters and method delegates
  };
  this.[element]Kit = new [Element]Kit(api);
}

// Input dispatch
this.[element]Kit.handleInput(dt);

// Update dispatch
this.[element]Kit.update(dt);
```

### Quantum (Splice) and the `playerIs` gate

Quantum — renamed **Splice**, id still `quantum`, with its own five on RMB (`SpliceKit`) — carries several elements live at once. In ArenaScene a per-element gate is **`this.playerIs('x')`, never
`this.elementId === 'x'`** (only the `handleInput` chain and the speed-mult chain read `elementId`). Kit adapters
report `liveElementFor('x')`, `hasUpgradeFor`, `masteryBindFor`, and read keys via `arena.keyFor('x', key)` /
`arena.pointerFor('x')`. Read `docs/claude/quantum.md` before touching Quantum, a kit adapter, or any
element gate.

### Justice's evidence and court

Hurting a foe with Justice shakes evidence out of it (`src/data/Evidence.ts`: a new element needs a row of three), spent in court (`JusticeCourt.ts`) or
as Executioner. Run `node .check-evidence.mjs` and `.verify-justice.mjs <kit|court|air|mastery|bot|net|horde|look|codex>`.

### Sand's parkour (id `dune`)

`SandKit` holds the abilities, upgrades, mastery, relays and bot; `SandParkour` the movement (jump, dash, walls, falls, traps, the bot's feet: `pilot`), `SandCourse` the
course and Gauntlet layouts. A jump lifts only the picture (`updateLift`); hits, aim and landings use the ground point. One dash must not clear a `LEAP_GAP`, two must.
Run `.verify-sand.mjs <jump|dash|wall|climb|gaunt|click|sell|wares|wheel|scry|curse|refuge|wings|bot|botup|net|modes|codex|look>` (four at a time).

### Wood's allies (id `gluttony`)

`WoodKit` helps whoever its api names (`coopTeammates`, `companions`, `npcCompanions`, in `registerKits()`): a new mode with teammates must answer there.
Upgrades and mastery (2026-12-30): bodies it plants (mandrakes, the Sanctuary log) are in `WoodGrove.ts`, the C wall in `WoodWall.ts`, their art in
`WoodUpgradeVisuals.ts`. The wall takes hits through `Fighter.woodCover`, and hears of context blasts through the registry's `noteBlast`.
Run `.verify-wood.mjs <root|heal|bots|coop|thorns|grow|log|rings|wall|infuse|net|npc|look>` (three at a time at most).

### Leather's upgrades

In `LeatherKit`, art in `LeatherUpgradeVisuals.ts`; the brand is one shape everywhere (`drawCowBrand`). One heat (`whip.hotUntil`) serves the knots and the tip, lit by
Brand or by the slam's scraps. Every reload dial, rifle included, goes through `openDial`. Run `.verify-leather.mjs <knots|dial|slam|brand|steed|bot|net|look>`.

### Void's fish (id `void`)

A tower defence: `VoidKit` is the crystal, goop, remnant and casts; the fish, posted or in the sea, are `VoidShoal.ts` (art `VoidFishArt.ts`). Every fish is a row in
`src/data/VoidSigils.ts`, which also holds the sigil slots, void crystals and corrupted crates (`src/potions/VoidCrate.ts`); a new fish needs a row, art for both forms and its
attack in `VoidShoal`. Picker `src/ui/SigilPicker.ts`, shop `src/ui/VoidShop.ts`. Run `.verify-voidkit.mjs <base|fish|shop|decay|cloak|age|sea|dark|bot|botup|net|modes|look>`
(three at a time; `.verify-void.mjs` is the Hub's boss).

### Laser's upgrades

In `LaserKit`; every shape a laser can be trapped in (circle, rectangle, hexagon) is in `LaserShapes.ts`, art in `LaserUpgradeVisuals.ts`. The aiming line, the bot and the casts
all use `trace`, so a new way to bounce goes there. Run `.verify-laser.mjs <base|pulse|parts|trap|phase|lock|bot|net|look>` (three or four at a time).

### Slime's shelf, mutations and upgrades (id `goo`)

`GooKit`; the slimes and mutation looks are `GooSlimeArt.ts`, the wooden shelf under the health bar (queue, bench, nursery) `GooShelf.ts`, upgrade art `GooUpgradeVisuals.ts`.
Whatever makes a slime hit harder is a `Strain` (mutation, evolved, grown), and its numbers are `[mutated, evolved]` pairs read by `tier`. Shelf moves go through `move`, which tells the other machine.
Run `.verify-slime.mjs <mut|bench|nursery|cake|gulp|tricks|rain|keys|bot|net|modes|look>` (three or four at a time).

### Obsidian's upgrades and mastery

In `ObsidianKit`, the mastery's small birds in `ObsidianBrood.ts`, art in `ObsidianUpgradeVisuals.ts`. Every arrow and shard is a real projectile whose hit goes through `onShotHit`;
one that misses becomes a stray for Recall (`strand`). Run `.verify-obsidian.mjs <quiver|ride|recall|form|dive|mask|brood|bot|net|look>`.

### Bind's links, upgrades and mastery

In `BindKit`: `linesOf` is the one list of every bind as a line (overlaps, burning and drawing read it), so a new bind goes there. Hits are shared or sent on through
`Fighter.bindHitFilter`. Online and co-op the other machine gets the whole picture as a snapshot (`wire` / `hear`, `bnd-w`). The Bound God is `BindGod.ts`, art in `BindRiteVisuals.ts`.
Run `.verify-bind.mjs <click|link|claw|flog|final|binds|offer|bot|keys|horde|net|modes|codex|look>` (four at a time).

### Silence's relic, upgrades and mastery (id `mute`)

In `SilenceKit`; every effect it puts on a body is a gem in the golden relic over the head (`SilenceRelic.ts`; a new effect needs a row in `effectsOn` and one in `markCount`
if F detonates it). Bounty Hunter's contracts are in `SilenceContracts.ts`, Oppression (run on the victim's machine) in `SilenceOppression.ts`, art in `SilenceUpgradeVisuals.ts`.
Run `.verify-silence.mjs <click|blade|restock|panic|relic|bounty|hunt|team|fade|hush|bot|net|look>` (three at a time).

### Spore's field and upgrades

`layField` (`SporeVisuals.ts`) lays patches with clearings between, **mirrored left to right** because online each player sees the arena flipped; keep it so. Anything
hiding must look exactly like the field: field mushrooms redrawn over it pass `shadow` false. Consumption's bodies are in `SporeRemains.ts`, upgrade art in `SporeUpgradeVisuals.ts`.
Run `.verify-spore.mjs <field|click|mines|eat|break|bot|net|look>`.

### Gas's Doomsday (Q upgrade)

A match in the fissure breaks the floor for the match: `GasDoomsday.ts` (slabs, who may cross a crack, bots' hops), art in `GasDoomsdayVisuals.ts`. It pulls in the physics
world bounds, so read those, never a pad constant. The slabs must stay mirrored left to right (online). `floorBreaks` in `registerKits()` says which modes allow it.
Run `.verify-gas.mjs <blast|floor|bots|net|look>`.

### Magma's upgrades and mastery

In `MagmaKit`, with the ship's crew in `MagmaCrew.ts` (`TroopBody` sailors, run by the owner's machine) and art in `MagmaUpgradeVisuals.ts` and `MagmaMasteryVisuals.ts`.
Run `.verify-magma.mjs <part>`.

### Myth's legends and first person

The four legends (Mjolnir, Excalibur, Gorgon's Head, Eye of Horus) are in `MythArms.ts`. Final Destiny's 3D view photographs the field every frame
(`MythWorld3D.ts`) and rebuilds it in a shader, so a kit's art shows there without wiring: under depth 5 it is floor, above it air. A summon stands up
if `findInfusables` finds it. Every DynamicTexture there must be canvas-sized. The crowd in the ordinary view is `MythCrowd.ts`. Run `.verify-myth.mjs <part>` (`bodies` with `FOES=a,b` for how an element looks).

### Gold's Battle Pass (id `fortune`)

The mastery passive: endless tiers in `FortunePass.ts` (`rewardAt(tier)`, `tierPrice`), machines run in `FortuneTycoon.ts`, art in `FortunePassVisuals.ts`.
Run `.verify-gold.mjs <part>`.

### Mirror (the enemy's kit)

`MirrorKit` casts the enemy's abilities for real: a click carries their kit (`borrowElement`) so its on-hit effects run, and each split-off is filed in the notes their kit keeps on its shots
(`src/combat/ShotRecords.ts`). Whose hit it is and what it is worth is decided in `Fighter.mirrorHit`. A new element's Q must work for a copy: if it is a form, add it to `FORM_ULTS`; if it needs
setting up, `WAIT_ULTS`; if a copy can never use it, `NO_ULT`. Run `.verify-mirror.mjs <part>` (`ELS=a,b` with `scan1` for a new element's Q).

### Copper's pylons, upgrades and mastery

In `CopperKit`: `nodes()` is everything the lightning treats as a pylon (the mastered robot's head included), `links` / `liveLinks` the one list of wires, so a new
attack reads those, never `pylons`. Art in `CopperUpgradeVisuals.ts`. Run `.verify-copper.mjs <base|mk2|cross|magnet|field|head|spark|bot|botup|net|look>` (four at a time).

### Snow's upgrades and mastery

In `SnowKit`; fort walls are `SnowForts.ts` (hits across one go through `Fighter.snowCover`), the Black Blizzard's wind and shelter `SnowStorm.ts` (anything solid `findInfusables`
finds shelters, if it keeps still), art in `SnowUpgradeVisuals.ts`. A relay a co-op ally should see goes in `SHARED_RELAY` and `isCoopRelayId`.
Run `.verify-snow.mjs <ice|fort|dune|spray|winter|wind|man|cocoa|bot|net|modes|look>` (four at a time; `UP=1` for the full bot).

### Immortality's High Lab and the Nexus

Instead of upgrades and a mastery: a 3D room where players build champions (`src/highlab/`), shared at the Hub's Nexus (`src/hub/Nexus.ts`, carried from player to player).
Only `LabRoom` / `LabModels` import `three`, behind a dynamic import; keep it so. Never rename an id in `Parts.ts` / `Techniques.ts`: saved and posted champions hold them.
Run `node .check-highlab.mjs` and `.verify-highlab.mjs <part>`. Details: `docs/claude/high-lab.md`.

### Emotion's upgrades (id `conquest`)

In `EmotionKit`, with Total Despair (R+: the depressed turn on their own side, online on the victim's machine) in `EmotionDespair.ts`, the credit cards (Q+) in
`EmotionMuster.ts` and art in `EmotionUpgradeVisuals.ts`. A summon with no body is found and struck through the Graft and purge contracts, so a new kit needs both. Run `.verify-emotion.mjs <part>`.

### Flint's flames, upgrades and mastery

In `FlintKit`, art in `FlintUpgradeVisuals.ts`. A body holds one `Heat` per flame colour (`HUES`), so read `flamesOn`, not one burn; `heatOn` is only the hottest. Health burned
for good is `Fighter.scorchedHp` (`DamageOpts.scorch`): `heal` and `preUpdate` stop at `healCeiling`, and a mode that hands a body a fresh life by writing `hp` must clear it (`setMaxHp` does).
Run `.verify-flint.mjs <dash|refine|horde|scorch|accel|finish|blast|ember|hue|vigil|bot|botup|net|netup|look>` (four at a time).

### Friction's fault, upgrades and mastery

In `FrictionKit`; the floor lines (fault, deep cuts, bars, berms) and their geometry are `FrictionLines.ts`, art in `FrictionUpgradeVisuals.ts`. What a loop can close on is `lines`, what Wall Grind
can ride is `railAt`: a new line goes in both. A replica never detects its own loops; the owner tells it (`frc-lp`). Run `.verify-friction.mjs <base|fault|susp|cut|clover|pick|park|burn|tag|bot|botup|net|look>` (four at a time).

### Authority's police, upgrades and mastery

In `AuthorityKit`; the Rap Sheet (heat, stars, who answers each level, the officers and their vehicles) is `AuthorityPrecinct.ts`, art in `AuthorityUpgradeVisuals.ts`.
Every stun from an upgrade goes through `stunTired`, which shortens repeats. A relay with an x or an angle must be turned round in `replayNet` (`mx`, `ma`).
Run `.verify-authority.mjs <bash|arrest|kettle|wire|air|sheet|bold|bot|net|keys|modes|look>` (four at a time).

### Steel's turrets, upgrades and mastery

What a turret is (`{tier, arms, mecha}`), how two merge (`fuse`) and every number are in `SteelParts.ts`; `SteelKit` runs them, art in `SteelUpgradeVisuals.ts`. A new weapon is a bit in `arms`.
Shields cover the owner through `Fighter.steelCover`. Every relay with an x or an angle is turned round in `replayNet`, never in co-op.
Run `.verify-steel.mjs <base|tinker|punish|bash|wrangle|mount|mecha|shield|destroyer|keys|bot|net|modes|look>`; `serve` keeps one page loaded and `CDP=1` runs parts in it in seconds.

### Pressure's mastery

In `PressureKit`: `holds` is the one list of keys being held (two with Dual-Cycle), each with its own `charge`, so read that, never a single key. Build (C) takes hits through
`Fighter.pressureBuild`, on the machine that owns the body, and leaves `built` for the next hold. Run `.verify-pressure.mjs <base|dual|build|focus|bot|net|modes|look>`; `serve` and `CDP=1` work as for Steel.

### Lead's guns, upgrades and mastery

In `LeadKit`; every gun's numbers, shrapnel and parting shot are rows in `LeadGuns.ts`, headaches, marks and burns are `LeadAilments.ts`, the floating pistols `LeadPistols.ts`, art in
`LeadUpgradeVisuals.ts`. `slugs` is the volley of a held click, called back one a click. A hit must go through `hurt`, or `onLanded` for an arena projectile (`Projectile.landed`), or it stores no headache.
Run `.verify-lead.mjs <click|guns|lacing|guide|market|parting|molten|pistols|bite|keys|bot|net|modes|look>` (four at a time); `serve` and `CDP=1` work as for Steel.

### Festivity's gifts, Wrap, upgrades and mastery (id `joviality`)

In `JovialityKit`; what boosts are worth is `FestivityBoons.ts` (`totals` is the one reader), the present an enemy is shut in `FestivityWrap.ts`, art in `FestivityUpgradeVisuals.ts`. Wishlist gives an
element's real boosts from `src/data/FestivityWishes.ts`: a new element needs a row. Gifts are known by id on both machines, never by place. Nothing may steer a person to a gift.
Run `.verify-festivity.mjs <base|gift|wrap|wish|refund|sleigh|bar|deliver|joy|krampus|keys|bot|botrefund|net|horde|modes|look>` (four at a time); `serve` and `CDP=1` work as for Steel.

### Space's Reformation, upgrades and mastery

In `SpaceKit`; the world behind Q (walls, stability, effects, saws, outside cubes, throne) is `SpaceWorld.ts`, art in `SpaceUpgradeVisuals.ts`. What is solid is `wallAt`, what Thousand Paths can land on is
`surfaces`: a new solid thing goes in both. Where the floor is not a plain arena (`ArenaScene.floorIsPlain`) the world is a square held by hand and nobody goes round the edges. An x in a relay goes through `mx`.
Run `.verify-space.mjs <world|toggles|dance|eater|curse|kugel|throne|wrap|cuts|paths|keys|bot|net|modes|look>` (four at a time); `serve` and `CDP=1` work as for Steel.

### NPC AI

`NpcOpponent.doAI()` runs every frame and returns the ability ID that was cast (or `null`). It:
1. Checks if locked (channeling, etc.)
2. Optionally dodges incoming projectiles (Expert/Nightmare only, based on `dodgeRange`)
3. Runs movement state machine (`chase` / `attack` / `retreat`) based on distance and HP ratio
4. Delegates to a per-element method like `doFireAbilities()` which uses `castAbility()` — which internally respects `cooldownMult` and timestamps

`castSkipChance` in difficulty presets causes lower-difficulty NPCs to randomly skip special abilities. `aimOffsetDeg` adds angular error to hitscan calculations.

`KitBot.moveToward` / `stop` are orders that hold until the bot's next decision (`NpcOpponent.kitSteer`). Give neither to leave it to its normal
footwork; don't end a movement chain with `else b.stop()`, which really stands still. Run `.verify-bot-steering.mjs roster 1/4`.

**Bot synergy contract** (mandatory for every new or reworked element): every kit has internal synergies — casts only worth making because of something else the kit already put on the field (Fear's jumpscare only exists inside its own dark; smoking its own cage traps the target in that dark). Bots must execute these deliberately, not by accident:

- The **kit** computes each opportunity owner-side (a cast position or a "combo is live" read). The kit owns the geometry and upgrade checks; the AI never re-derives either. Reads must be side-effect-free. Registered kits read them directly in `bot()`; legacy kits publish them as `NpcAiState` fields.
- The bot (`bot()` / `do[Element]Abilities`) checks opportunities **first**, before its generic rotation.
- When implementing an element's bot, enumerate the kit's synergies ("X enables Y") and wire each through this pattern. A bot that never plays its kit's synergies is an incomplete implementation. Canonical example: `FearKit.bot()`; legacy: `npcMagmaChargeTarget`, `npcHarvestHeartAim`.

The bot-overhaul roadmap (per-element batch checklist, remaining elements, and hard-won gotchas like reaction-tick probability retuning) lives in `docs/bot-overhaul.md` — read it before any bot/AI work, and keep it current as batches land.

ArenaScene reacts to certain returned cast IDs in the `npcCastId` block (e.g. `if (npcCastId === 'flame-body')`) to trigger state changes that couldn't happen inside the NPC context method.

### Hunt's beastling (`HuntBeastling.ts`)

A mastered hunter's pup is always out (`HuntPack`, reached only through `PackHost`): sent on C, ridden in beast form, changed for the match by Blood Scent. A grenade it
fetches becomes `redGrenades`, thrown free with R. Run `.verify-hunt.mjs <part>`.

### Mastery abilities (C)

An element's active mastery ability (at most one, `bindable: true` in `Mastery.ts`) is a sixth ability on **C**; it never replaces
R, F or Q, for players or bots. Kits ask `masteryBind(For)('shift') === ID` and read `api.masteryKey`; nothing is saved, `masteryBinds(elementId)`
answers it (the slot id kept its old name: saves carry it). An element with one must not use C for anything else. Bots play it if the element is in
`NPC_MASTERY_ELEMENTS`. Run `node .verify-mastery-key.mjs 1/4` (`BOTS=1` for bots).

### Blast Infuse reads every kit (`src/combat/Infusables.ts`)

Gunpowder's C can turn any object into a bomb, so `findInfusables` walks every kit's fields for things with a position. A new kit is
covered without wiring if its records have `x`/`y` and an `until`-style clock or sit in a list; name effect lists `fx`. A shield kept as a
number needs a case in `shieldsOf`. Run `node .verify-gunpowder.mjs scan <element>`.

### Fighter & Combat

`Fighter` (base class for both `Player` and `NpcOpponent`) owns:
- Cooldown tracking: `Map<abilityId, lastCastTimestamp>`. `getCooldownRatio()` returns 0–1.
- Two independent shield systems: `shieldCharges` (blocks one full hit) and `shieldHp` (absorbs damage numerically).
- `damageAbsorber`: optional callback `(amount) => boolean` that intercepts hits before shield logic — used by Time element's Remain ability.
- `cooldownMult`: scales all cooldown durations (set to ~0 during Timeless, 0.5 after Rebirth mutation).
- **Ultimate charge**: a Q ability with a cooldown ≥ 5s is paid for in points, not time (`ultCharge`, `isChargedUltimate`, `ultCost` = 60 + 6/s of the old cooldown, scaled by every cooldown mult). Points = damage dealt + taken, credited through `Fighter.creditUltDamage` (wired in ArenaScene). `castAbility`/`getCooldownRatio`/`resetCooldown`/`reduceCooldown(s)` all speak charge for those ids, so kits need no changes. Resource-charged Qs opt out via `SELF_CHARGED_ULTIMATES`. Only the two duellists have it on (`ultChargeEnabled`); a `netGhost` replica is never gated.

### State in ArenaScene

ArenaScene carries a large amount of per-element private state (auras, timers, accumulators, active flags). The naming pattern is consistent:
- Player state: `sandHeat`, `timeHaltActive`, `huntBeastForm`, etc.
- NPC mirror state: `npcSandHeat`, `npcTimeHaltActive`, `npcHuntBeastForm`, etc.
- Shared world objects (arrays): `puddles`, `geysers`, `timePuddles`, `icyTrails`, etc. — each entry has `owner: 'player' | 'npc'` to determine who it affects.

All mutable state must be reset in `create()` (which runs on every match start).

### Ability Tray

Cards print keycap, name and RMB / HOLD / RECAST tags from `src/data/AbilityTags.ts` — keep it current when an
ability's controls change, `FORM_TAGS` included for a card a kit renames. An ability that stores charges reports them through
the kit's `getCharges`. Run `.verify-tray.mjs`. Details: `docs/claude/ability-tray.md`.

### Data Layer

- **`PlayerData.ts`**: All reads/writes to `localStorage`. Tracks shards, upgrade ownership, nuclei, unlocked elements.
- **Reworks refund**: replacing an element's upgrades adds a row (new key, the *old* prices) to `REWORK_REFUNDS` in `PlayerData.ts`; owners get their currency back and start without the new ones.
- **`Upgrades.ts`**: Upgrade definitions with `elementId`, `slot` (`click/e/r/f/q`), name, and `shardCost`. Only base elements (fire, water, life, air, earth) have upgrades.
- **`MutationTree.ts`**: the mutation tree, and the builds rolled from it. Details: `docs/claude/mutations.md`.
- **`Recipes.ts`**: Eight order-independent element fusion recipes.

### Seas of Oblivion (ships and the open sea)

Ships are built block by block (`ShipyardScene`), steered on open water (`OblivionScene`), and fought on: seven potion-fed rune stones each wake a
deadly-sin worm that gives an element (`SinWorms.ts`). In `src/isles/sea/`; currents, wrecks, Gulpers, cargo, islands and the side seas are parts in `src/skills/seafaring/`. Run `.verify-seas.mjs <part>`. Details: `docs/claude/seas-of-oblivion.md`.

### The skills (mining, fishing, gardening, seafaring, crafting)

Five skills, 1 to 99, shared by all campaign slots and the Hub: `src/skills/`, one taught by each of the sixty courts. `Ladders.ts` is the spec: every level's rung, asked for
with `can('<rung>')` and printed in the TAB menu, so a new mechanic starts with a rung there. Report what a player does through `deed()`; pay and charge in tokens (`Pay.ts`).
Mines are ArenaScene runs with the real kit (`src/skills/mine/`). Run `node .check-skills.mjs`, `.verify-mines.mjs <part>` and `.verify-courts.mjs <isle>`. Details: `docs/claude/skills.md`.

### Ten Isles (the campaign)

`src/isles/` — design overview `docs/ten-isles.md`, one file per isle in `docs/ten-isles/`, content builder brief
(with the kickoff checklist) `docs/ten-isles-builder-brief.md`, API cheat sheet `docs/isles-api.md`. Run
`node .check-isles.mjs` after any Isles content change.
