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
in `Crests.ts`; a new kit must tag DoT ticks `{ dot: true }`, scale DoT durations by `victim.statusDurMult`, and wrap blast radii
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

A mastered hunter's pup is always out (`HuntPack`, reached only through `PackHost`): sent on SHIFT, ridden in beast form, changed for the match by Blood Scent. A grenade it
fetches becomes `redGrenades`, thrown free with R. Run `.verify-hunt.mjs <part>`.

### Mastery abilities (SHIFT)

An element's active mastery ability (at most one, `bindable: true` in `Mastery.ts`) is a sixth ability on **SHIFT**; it never replaces
R, F or Q, for players or bots. Kits ask `masteryBind(For)('shift') === ID` and read `api.shiftKey`; nothing is saved, `masteryBinds(elementId)`
answers it. An element with one must not use SHIFT for anything else (Adrenaline sprints on it). Bots play it if the element is in
`NPC_MASTERY_ELEMENTS`. Run `node .verify-mastery-shift.mjs 1/4` (`BOTS=1` for bots).

### Blast Infuse reads every kit (`src/combat/Infusables.ts`)

Gunpowder's SHIFT can turn any object into a bomb, so `findInfusables` walks every kit's fields for things with a position. A new kit is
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
- **`Upgrades.ts`**: Upgrade definitions with `elementId`, `slot` (`click/e/r/f/q`), name, and `shardCost`. Only base elements (fire, water, life, air, earth) have upgrades.
- **`MutationTree.ts`**: the mutation tree, and the builds rolled from it. Details: `docs/claude/mutations.md`.
- **`Recipes.ts`**: Eight order-independent element fusion recipes.

### Seas of Oblivion (ships and the open sea)

Ships are built block by block (`ShipyardScene`), steered on open water (`OblivionScene`), and fought on: seven potion-fed rune stones each wake a
deadly-sin worm that gives an element (`SinWorms.ts`). All in `src/isles/sea/`. Run `.verify-seas.mjs <part>`. Details: `docs/claude/seas-of-oblivion.md`.

### Ten Isles (the campaign)

`src/isles/` — design overview `docs/ten-isles.md`, one file per isle in `docs/ten-isles/`, content builder brief
(with the kickoff checklist) `docs/ten-isles-builder-brief.md`, API cheat sheet `docs/isles-api.md`. Run
`node .check-isles.mjs` after any Isles content change.
