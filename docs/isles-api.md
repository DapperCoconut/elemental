# Ten Isles — API cheat sheet

> **2026-12-23:** items, artifacts, food, bakeries and the per-court fish below are gone. Potions, crates and one angler per port replaced
> them: `docs/claude/potions.md`, `src/isles/content/stores.ts`. Read the item, artifact, bakery and fish-id parts here as history.

Sources: `src/isles/IslesTypes.ts`, `src/boss/framework/{BossDefs,BossToolkit,BossRig}.ts`, `src/isles/art/IsleArt.ts`,
`src/isles/fight/IslesFightKit.ts`, `src/data/Items.ts`. World: `docs/ten-isles.md`. Validate: `node .check-isles.mjs`.

## Units at a glance

| Hook | time | dt |
|---|---|---|
| `EncounterGimmick.update` / `ItemScript.update` / `SignatureMove.update` `(time, dt)` | scene ms | **seconds** |
| `SignatureMove.cast(time)`, every `draw*(g, time)`, `BossBodyState.t` | scene ms | — |
| `AreaPainter.animate(g, t, view)` / `animateOver` | **seconds** (`now/1000`) | — |
| every `*Ms` field, `stun/root/silence(f, ms)`, `boostDamage(mult, ms)` | ms | — |
| `WorldHazard.sweeper.radPerSec`, `tk.pull(strengthPxPerSec)` | per second | — |

Arena is 960×640 logical; HUD owns `y < 96` (`ctx.top`). Player walks ≈200 px/s, radius ≈20–22.

## Shared shapes
```ts
Pt { x; y }   Rect { x; y; w; h }   Side = 'n'|'s'|'e'|'w'
Solid = { kind:'rect'; x; y; w; h } | { kind:'circle'; x; y; r }
```

### Cond (save queries — `IslesSave.test`, absent = true)
```ts
{ prince: id } | { monarch: id } | { encounter: id }   // beaten / won
{ courtReady: courtId }   // all 5 court encounters won     { questDone: id }   { flag: string }
{ quest: id; stage?: n }  // accepted; with stage: current stage index >= n (0 = first stage; or done)
{ item: id; count?: n }   // inventory >= count (1)          { princesOfIsle: isleId; count: n }
{ not: Cond } | { all: Cond[] } | { any: Cond[] }
```

## People
```ts
NpcLook { body; accent; hand?; hat?: NpcHat; traits?: NpcTrait[]; size?: 0.7–1.4 (1); eye? }
NpcHat  = none cap tophat hood helmet crown bandana chef wizard tricorn beanie veil goggles straw mitre candle
          diving souwester wreath antlers mushroom aviator nightcap plume miner headwrap coif antenna hazmat propeller
          cowl plague snake visor jester shako bandmaster domino earmuffs   // cowl hides the face (two eye-glints)
NpcTrait= apron beard cane satchel pipe scarf glasses eyepatch lantern pack brand bandage rod book tool mask
Talk    { when?: Cond; lines: string[]; sets?: flag }   // list most-specific first; `sets` flag set when block finishes
NpcRole = 'shop'|'angler'|'dock'|'banker'
NpcDef  { id; name; title?; look; at: Pt; wander?: radius; present?: Cond; talks: Talk[];
          role?: { kind: NpcRole; id }  /* E opens the counter after talk */; barks?: Talk[] }
WandererDef { id; name; title; look; byArea: Record<areaId, Talk[]>; general: Talk[] }  // follows the player
```

## Places
```ts
AreaDef {
  id; isle; court?; name; subtitle; w; h;
  bg: number              // camera bg outside the painted world
  accent: number          // edge grade + minimap
  weather: WeatherKind; music?; spawn: Pt;
  painter: AreaPainter; solids: Solid[]; exits: AreaExit[]; pois: Poi[]; npcs: NpcDef[];
  crowd?: { count; looks: NpcLook[]; paths: Pt[][]; barks: Talk[] };
  gloom?: 0–1; hazards?: WorldHazard[]; gates?: WorldGate[];
  checkpoints?: Pt[]      // hazard respawn = last one walked within 60px of
  placeholder?: boolean   // validator skips
}
WeatherKind = none ash embers steam smoke sparks wax rain snow motes spray fog bubbles ink
              pollen spores petals leaves sugar fireflies wind clouds feathers stars storm dreams
              dust sandstorm grit glints static aurora glow flicker balloons
              miasma drip gossamer murk wisps cards confetti goldleaf sandfall sepia ripples
              notes glowworms lull sequins incense pages   // murk, sepia, lull are overlays that grade the view
AreaPainter {
  ground(g, rng): void                                  // baked once into a texture, under everything
  pieces?: { x; y; w; h; draw(g, rng): void; when?: Cond }[]  // own Graphics at depth = y; `when`: shown only while it holds
  animate?(g, t /*SECONDS*/, view: Rect, world: PainterWorld): void   // per frame, over ground, under actors
  animateOver?(g, t /*SECONDS*/, view: Rect, world: PainterWorld): void // per frame, over actors
}
PainterWorld { test(c: Cond): boolean }   // read the story: lit lamps after the monarch falls, etc.
```
Pieces draw in **world coords**; `x` = centre, `y` = base/feet line; `w`/`h` are only a cull box
(`x±w/2`, `y-h` … `y+40`; IsleWorldScene.ts:263). Exits: engine lands you at `to`'s exit whose `to` is this
area (n↔s, e↔w); keep the 140px-wide × 120px-deep strip around `at` clear of solids.
```ts
AreaExit { side: Side; to: areaId; at?: px along edge (default middle); label; open?: Cond; lockedText? }
Poi =
  | { kind:'encounter'; id }                          // champion stands at EncounterDef.at
  | { kind:'prince'; id; at } | { kind:'monarch'; id; at } | { kind:'waystone'; at }
  | { kind:'sign'; at; text }
  | { kind:'chest'; id; at; coins?; crate: CrateId; orbs?; open?: Cond }
  | { kind:'door'; at; to: areaId; arrive: Pt; label; open?: Cond; lockedText? }   // non-edge link
  | { kind:'water'; id; shape: Rect; fishery: fisheryId }                         // cast within reach
  | { kind:'mooring'; at; isle }                                                  // a voyage (SeaVoyageKit, in ArenaScene) starts here
  | { kind:'lever'; at; flag; label }                                             // one-way, sets flag
WorldHazard =   // no HP in the world: a hit = back to last checkpoint
  | { kind:'jet'; rect; periodMs; onMs; offsetMs?; color? }
  | { kind:'sweeper'; x; y; length; radPerSec; phase?; color? }
  | { kind:'conveyor'; rect; vx; vy; look?: 'belt'|'current' }
  | { kind:'floor'; rect; safeWhen: Cond; color? }
WorldGate { rect; open: Cond; look; label? }   // wall until `open` holds
  look = portcullis grate wax rubble barrier ice coral sluice thorn roots bone candy cloud lightning orrery veil book
         boulder crystal kiln dune iron tomb cable magnet lead rubber phase fang web chain shadow lychgate
         dice vault clock locket eye palisade pipes bell curtain stalactite stainedglass scroll
```

## Fights
```ts
EncounterDef { id; court; name /*fight*/; foeName; foeElement; difficulty: 1–5; hpMult? (1);
               gimmick: gimmickId | ''; at: Pt; look: NpcLook; challenge: string[]; beaten: string[];
               coins; quest? /*set by registry on duel foes*/ }
GimmickDef   { id; rules: string /*fight-card + opening banner*/; make(ctx: GimmickCtx): EncounterGimmick }
ArenaFloor = (g, W, H, rng) => void   // painted once at depth -100 under the fight
```
Hard mode on an encounter: foe maxHp ×1.3, `tk.damageScale = 1.25`.

### GimmickCtx (built per fight, IslesFightKit.ts:237)
```ts
scene; W; H; top /*96*/; hard: boolean; rng: () => number /*seeded*/
tk: BossToolkit            // foe (npc) is the toolkit's "boss"; palette from court.color
player: Fighter; npc: Fighter   // live getters
hit(f, amount, x?, y?)     // f.takeDamage(round, min 1) + flash; no-op if ended/dead/amount<=0
heal(f, amount)
nudge(f, dx, dy)           // positional shove, clamped to [40..W-40]×[96..H-40]
stun(f, ms)                // real stun: disarm + stunnedUntil (tray) + body held; unstoppable ignores
root(f, ms)                // body velocity zeroed each frame, can still cast; unstoppable ignores
silence(f, ms)             // basic attack only (silencedUntil)
float(x, y, text, cssColor); flash(x, y, color: number)
banner(text, cssColor = '#ffe2a8')
sfx(name)                  // panned at arena centre
victory()                  // win outright
target({ x, y, r, onStruck(by: 'player'|'npc', amount), passThrough? }): StrikeTarget
                           // a thing either side can STRIKE: shots (both sides), AoE, melee, kit abilities all
                           // reach it; the bot also strikes targets in reach when it casts. Never breaks — handle
                           // { x; y; alive; moveTo(x,y); setRadius(r); remove() }. passThrough: shots fly on.
facing(f): radians         // player: toward the mouse; bot: its walking heading (toward its foe when still)
airborne(f, ms); isAirborne(f)   // nothing hits them (shots pass under, damage refused); root them to "fly"
dashing(f): boolean        // ~120 ms after any dash / blink / leap / launch (moved faster than a walk) — never read speeds
shotsNear(x, y, r): ShotHandle[] // both sides' shots in flight: { x; y; owner; damage; block(); reflect(nx?, ny?, keepOwner?) }
                           // reflect bounces a shared projectile and turns it on its owner (false = kit-local, blocked)
```

### EncounterGimmick (all optional except update)
```ts
update(time /*ms*/, dt /*SECONDS*/)         // after tk.update; a throw kills the gimmick for the fight
drawGround?(g, time)   // depth 2, after toolkit ground   drawAir?(g, time)  // depth 30
drawHud?(g, time)      // depth 40, scrollFactor 0 (screen space)
playerSpeedMult?(): n  // pulled per frame; × tk slow × item windows, clamped [0.25, 2.2]
npcSpeedMult?(): n     // clamped [0.2, 2.2]
playerTakenMult?(): n  // → player.islesIncomingMult, clamped [0.2, 4]
npcTakenMult?(): n     // × item damage windows → npc.islesIncomingMult, clamped [0.2, 4]
npcSeek?(): Pt | null  // bot's mapSeekPoint (a SecretMap seek point wins over it)
onPlayerHurt?(amount)  // every damage > 0, including ctx.hit / tk hits
onNpcHurt?(amount)
onPlayerCast?(abilityId, slot)  // every cast that went off (refused casts are not reported)
onNpcCast?(abilityId)
playerCooldownRate?(): n        // 1 normal, 2 = twice as fast, 0.5 = half; clamped [0.25, 4]
npcCooldownRate?(): n
destroy?()             // on reset (next match)
```

## Quests
```ts
QuestDef { id; area /*tracker group*/; name; giver: npcId; requires?: Cond;
           offer: string[] /*last line → Accept/Not now*/; accept: string[]; stages: QuestStage[];
           complete: string[] /*giver, on turn-in*/; reward: { orbs; coins?; potions?: bottleKey[]; crate?: CrateId } }
QuestStage { objective: QuestObjective; hint: string }
QuestObjective =
  | { kind:'talk'; npc; lines }
  | { kind:'defeat'; encounter }
  | { kind:'duel'; area; foe: EncounterDef }    // foe at foe.at only while stage live; never counts toward the prince gate; gimmick may be ''
  | { kind:'prince'; prince }
  | { kind:'fish'; fish; count }                // caught after the stage begins
  | { kind:'deliver'; npc; item /*fish id or 'potion-<id>'*/; count; lines }
  | { kind:'collect'; area; spots: Pt[]; label; emoji; color }
  | { kind:'visit'; area; at; r; label }
  | { kind:'brew'; potion }
```

## Items
```ts
IsleItemKind = item food artifact fish material rod key
IsleItemDef { id; name; emoji; kind; price? /*absent = not sold*/; sell?; flavor; effect?: ItemEffect;
              script?: scriptId /*key in bundle.scripts*/; scriptText?: string[]; isle }
```
Scripts run for worn items + artifact + meal (`Save.S().items/artifact/meal`). A priced item is used up by the fight you win
with it; the registry makes it cheap and strong (`strengthen`), so write the *old, permanent* numbers and price. An item
with no price is a relic: never used up. Charms are something else: `docs/claude/charms.md`.

`ItemEffect` (src/data/Items.ts:13): `maxHp shieldCharges shieldHp regenPerSecond lifestealFrac reviveHpFrac
damageMult critChance critMult statusDurMult statusDmgMult damageTakenMult dodgeChance reflectFraction invincibleMs
speedMult cooldownMult ultimateCooldownMult selfDamagePerSec enemyMaxHpMult enemySpeedMult enemyDamageMult behaviors?`
`ItemBehavior { trigger: onHitTaken|onHitDealt|onLowHp|everyNSec|onCast; thresholdFrac?; periodSec?; chance?;
cooldownSec?; oncePerMatch?; action: burstAoe|healBurst|tempHaste|tempDamage|shieldCharge|cooldownRefund|sear|slowEnemy;
amount?; radius? (120); durationMs?; mult? }`

```ts
ItemScriptFactory = (ctx: ItemScriptCtx) => ItemScript
ItemScriptCtx { scene; W; H; player; npc; rng; hit(f, amount, x?, y?); heal(f, amount);
                float(x, y, text, css); flash(x, y, color); sfx(name) /*panned at player.x*/;
                slotOf(abilityId): 'click'|'e'|'r'|'f'|'q'|null
                refund(abilityId, ms)          // player.reduceCooldown
                boostDamage(mult, ms)          // foe-taken multiplier window (stacks multiplicatively)
                boostSpeed(mult, ms)           // player speed window
                nudge(f, dx, dy); stun(f, ms); facing(f) }
ItemScript { update?(time, dt /*SECONDS*/); onHitDealt?(amount); onHitTaken?(amount);
             onCast?(abilityId, slot | null) /*after any earlier onCastStamp*/;
             drawGround?(g, time); drawAir?(g, time) }
ShopDef   { id; name; stock: itemId[]; buys? /*buys fish/materials at `sell`*/ }
RecipeDef { id; name; inputs: { item; count }[]; coins; output: itemId; makes? (1) }
BakeryDef { id; name; recipes: RecipeDef[] }
FishDef   { id /*= an IsleItemDef kind 'fish'*/; fisheries: id[]; weight; fight: 1–5; size: [minCm, maxCm]; rod?; when?: Cond }
FisheryDef{ id; name; kind }  kind = sea lava pond wax steam oil ice ink abyss bog syrup cloud aurora sand cavern charged coolant quantum venom blackwater gilded lethe resonant still (cloud/aurora need skyline rod; sand/cavern delver rod; charged/coolant/quantum insulated rod; venom/blackwater antivenin; gilded/lethe fortune; resonant/still tuning rod)
RodDef    { id; name; control /*widens catch bar*/; kinds: FisheryDef['kind'][] }
```

## Genes
```ts
GeneSlot = click e r f q
GeneGrant { effect?: ItemEffect; onCast?: { slot; damageMult?; speedMult?; ms? (2000); heal?; shield?;
            refundOthers? /*ms*/; refundSelfChance?; burst?: { damage; radius } } }
GeneNode { id; name; tier: 0–4 (4 = Enlightened); col: 0–2; needs: id[]; text; maxLevel;
           cost(level /*1-based*/): orbs; grant(level): GeneGrant;
           mastery?: { name; text; cost; grant }; infinite? }
GeneTree { element; name; nodes: GeneNode[] }
```

## Bundles
```ts
CourtDef  { id; isle; element; name; prince: { id; name; title; artifact: itemId }; tier: 1–4; area: areaId;
            floor: ArenaFloor; encounters: EncounterDef[]; quests: QuestDef[]; color }
CourtBundle  { court; area; gimmicks; boss: WorldBossDef /*worldId 'isle:<prince id>'*/; items;
               scripts: Record<id, ItemScriptFactory>; shops; bakeries?; fish?; fisheries?; placeholder? }
PortBundle   { area; wanderer; quests; items; scripts; shops; bakeries; fish; fisheries; rods;
               floor /*registered under the port's area id, for quest duels*/ }   // export <ISLE>_PORT
DungeonBundle{ area; encounters; gimmicks; boss /*monarch, worldId 'isle:<id>'*/; floor; items; scripts }  // <ISLE>_DUNGEON
IsleDef   { id; name; element; monarch: { id; name; title; artifact }; courts: id[]; port: areaId; color; chart: Pt /*0–1*/ }
```
Also: `DockUpgradeDef`, `UberDef`, `IsleBundle`, `IslesFightPayload` — IslesTypes.ts:569–645, 692.

## World bosses (BossDefs.ts)
```ts
WorldBossDef {
  worldId; name; title; color; colorLit; colorDark; accent;
  bodyR?               // leave alone: hitbox = look.torsoR
  damageMult? (1)      // × LETHALITY 1.6 × hard.damageMult → tk.damageScale
  intro: string[] /*first bannered large*/; banter: string[]; defeatLine; resumeLine?
  phases: WorldBossPhase[]; hard?: WorldBossHard;
  tuning?: Partial<Record<LibMoveId, LibTuning>>;
  signatures: Record<string, SignatureFactory>   // cycle refers as 'sig:<key>'
  look: BossLook; phaseStyles?: BossPhaseStyle[] // index-aligned; extraPhase takes the slot after last
  drawDecor?(g, s: BossBodyState)                // over the rig, every frame (UNDER a gloom phase's dark)
  drawLit?(g, s: BossBodyState)                  // every frame ABOVE the gloom — what shows in the dark; s.inGloom
  drawArena?(g, W, H)                            // once, over the court floor
}
WorldBossPhase { name; line?; hp; cycle: MoveRef[]; harass: HarassId[]; restMs; restEnragedMs? (restMs×0.55);
                 harassMs; moveSpeed? /*legacy, only with no movement style*/; holdDist? /*legacy*/;
                 bodyR?; style?: BossPhaseStyle /*overrides phaseStyles[idx]*/ }
WorldBossHard  { hpMult? 1.35; damageMult? 1.25; restMult? 0.7 /*rests + harass clocks*/; noHeals? true;
                 extraPhase?: WorldBossPhase; introLine?; tuning? }
MoveRef  = LibMoveId | `sig:${string}`
LibMoveId= volley radial spiral stream barrage minefield quake lanes sweep slamchain sanctuary homing summon hazard charge
HarassId = h-snipe h-flak h-orbs h-rune h-lane h-mines
LibTuning{ damage? count? warnMs? radius? speed? durationMs? halfW? rings? gapHalf? arms? intervalMs? spreadRad? }
BossPhaseStyle { movement?: BossMovement; gimmick?: BossGimmick; look?: Partial<BossLook>; tint?: BossTint }
BossMovement = anchor hover stalk orbit rush blink
BossGimmick  = none gloom shrink stalkers tremor wards
BossTint     = none hot cold pale void sick gold blood
SignatureFactory = (tk: BossToolkit) => SignatureMove   // instantiated once per fight
SignatureMove {
  durationMs              // boss busy after cast
  windupMs?               // overrides default wind-up (rig plants, `tell` shown over head)
  gesture?: BossGesture; hold?: BossHold; locksBody? /*movement AI stands down*/; tell?
  cast(time /*ms*/)
  update?(time /*ms*/, dt /*SECONDS*/)    // every frame, whole fight — gate on your own state
  drawGround?(g, time); drawAir?(g, time)   // drawAir sits above a gloom phase's dark; `tk.dark` says it's dark
  onPhaseEnd?()                           // phase change / fight end: drop live state
  takenMult?(): n                         // × damage the boss body takes, pulled per frame (0 = impervious)
  onBossHurt?(amount)                     // every blow on the boss body (compare tk.player's position for "from behind")
}
tk.spawnTarget(def) / tk.strikeTargetsNear(x, y, reach, by, amount) / tk.shotsNear(x, y, r)  // for signatures (see GimmickCtx)
tk.playerDashing()                      // ~120 ms after the player dashes / blinks / is launched (signatures' ctx.dashing)
tk.phase                                // current phase index (0-based; hard extra phase = last) — set as each phase begins
BossGesture = punch slam raise sweep clap flex point recoil
BossHold    = spray charge draw brace reach conduct | null
BossLook (BossRig.ts:45) { crest: BossCrest; pattern: BossPattern; aura?: BossAura; hands?: BossHands;
  torsoR? (34; player 22); arms?: 2|4; eyes?: 1|2|3; eyeColor?; mouth?: BossMouth }
BossCrest  = horns crown spires halo antennae plume mane blades orbs veil tendrils stack none
BossPattern= cracks facets runes scales plates swirl rings static weave drip gears grid smooth
BossAura   = flame frost smoke sparks petals bubbles dust glitch chains coins leaves none
BossHands  = ball claw gauntlet wisp blade orb
BossMouth  = none grin grate maw line stitch
BossBodyState { x; y; t /*ms*/; hpRatio /*within phase pool*/; enraged; hurt; phaseIdx; hard; facing /*rad to player*/;
                castGlow 0–1; radius; palette: BossPalette; look; hands: {x,y}[] /*2 or 4*/ }
BossPalette { main; lit; dark; accent }
```
Colour helpers in BossRig: `mixColor(a, b, t)`, `shade(c, amt)` (+ lighten / − darken).

## BossToolkit (`tk`)
Reads: `scene W H player bossX bossY now palette hard damageScale telegraphScale addCount`.
In a gimmick fight the "boss" is the npc; `telegraphScale = 1` (WorldBossKit sets 1.45, ×0.86 hard).
```ts
clampX(x, pad = 44); clampY(y, pad = 44)      // y floor is 96
angleToPlayer(fromX = bossX, fromY = bossY)
hitPlayer(amount, x, y)       // the chokepoint: × damageScale, min 1; player only
explode(x, y, radius, damage, color = palette.main)   // boom + hitPlayer if inside
boom(x, y, radius, color?)    // visual only
slowPlayer(mult, durationMs)  // min of active slows; pulled into player speed
stun(ms, f = player)          // real stun via the fight kit (tray, disarm, body held); unstoppable ignores
root(ms, f = player)          // real root (body held, may cast) — never fake CC with slowPlayer
silence(ms, f = player)       // real silence (abilities locked, may move)
getPlayerSpeedMult()
pull(x, y, strengthPxPerSec, durationMs)   // capped at 130 px/s; stops within 30px
sfx(name)                      // panned at bossX
healBoss(amount, x?, y?)       // npc.heal + floating "+n"
schedule(delayMs, fn)          // dies on clearHazards / fight stop — use for multi-beat moves
warn(ms) => ms × telegraphScale
spawnBullet({ x, y, angle, speed, damage, lifeMs? 6000, r? 5, turn? /*rad/s homing*/, color?, hits?: Fighter[] })
                           // hits: who it can strike (default [player]); [ctx.npc] / both for shots aimed at the bot
hitFighter(f, amount, x, y)  // toolkit-scaled damage to either fighter
spawnLane({ x, y, angle, halfW, warnMs, fireMs? 380, damage })   // infinite line through x,y; hits once
spawnZone({ x, y, radius, warnMs, damage, slowMult?, slowMs?, fall?, poolMs?, poolDamage? })  // clock telegraph
spawnSanctuary({ warnMs, damage, safeR, idealDist? 380 })  // all but one circle detonates
spawnRing({ cx, cy, delayMs, speed, gapCentre, gapHalf, band, damage, startRadius? })  // speed<0 closes in
spawnMine({ x, y, armMs? 1100, lifeMs? 15000, blastR? 86, damage })  // trigger radius 52
maxMinesOnRing(radius)         // most mines on a ring that still leaves gaps
spawnSweep({ ox, oy, a0, a1, warnMs, travelMs, halfW, damage, length? })  // rehit 420ms
spawnPool({ x, y, radius, lifeMs, damage, tickMs? 600 })   // no telegraph: spawn it visibly
spawnCharge({ toX, toY, warnMs, travelMs, halfW, damage })  // moves the boss body (npc) via setPosition; +0.6 slow 700ms
spawnHealOrb(x, y, amount, lifeMs = 9000)   // heals the PLAYER on touch (34px)
spawnAdd({ x, y, hp, speed, damage, ranged?, maxAlive? 6 }): Husk | null   // thrall; null at cap
clearHazards()   // everything except heal orbs; orphans schedule()d beats
update(time, deltaMs); drawGround(g, time); drawAir(g, time); destroy()   // the kit calls these — don't
```
Dodgeability rules: warnings (`warnMs`, `armMs`, sweep/charge warn) are scaled by `telegraphScale`;
`spawnRing.delayMs`, bullets and pools are **not**. Rings outrun the player (≥300 px/s vs 200): a volley must
share one gap and drift it < `gapHalf` per ring. Keep mine spacing > 2×52 px (use `maxMinesOnRing`). Sanctuary sits
near `idealDist`, not "far". Hit tests (PLAYER_R = 20): bullet `< 20 + r`; lane/sweep `< halfW + 12`;
ring `|d − radius| < band` outside the gap; charge `< halfW + 20`; mine trigger 52.

## IsleArt (`src/isles/art/IsleArt.ts`; `g` = Phaser Graphics; set pieces take `x,y` = base/feet point)
```ts
mixC(a, b, t); lit(c, t); dim(c, t)            // colour mix / toward white / toward black
mulberry(seed): () => number; hashStr(s): number
groundFill(g, r: Rect, base, alt, speck, rng, density = 1)
blob(g, x, y, rx, ry, color, alpha, rng, lumps = 9)
stroke(g, pts: Pt[], w, color, alpha = 1)      // round-jointed polyline
road(g, pts, w, fill, edge, stone, rng)
flagstones(g, r, size, fill, grout, rng)
pool(g, r, deep, shallow, rim, rng)            // static body; animate surface yourself
shadow(g, x, y, w, h = w*0.3, a = 0.32)
house(g, x, y, w, h, o: HouseOpts, rng): Pt    // x,y = front-wall base centre; returns door point (y+16)
  HouseOpts { wall; roof; trim?; glow? (0 = dark); roofStyle?: gable|flat|dome|spire|slant; chimney?; door?; brand? }
brandSigil(g, x, y, r, color, a = 1)
rock(g, x, y, s, color, rng); lamp(g, x, y, glow, metal = 0x2a2420)
glow(g, x, y, r, color, a = 0.06, layers = 4)
barrel(g, x, y, s, wood, band = 0x3a3a3a); crate(g, x, y, s, wood)
fence(g, a: Pt, b: Pt, color)
tree(g, x, y, s, kind: 'snag'|'pine'|'round'|'palm', leaf, bark, rng)
banner(g, x, y, cloth, pole = 0x3a2e24, emblem?: (g, cx, cy) => void)
archway(g, x, y, w, h, stone)
motes(g, view: Rect, t, n, color, fall, sway, size, seed = 0)   // for animateOver; t in seconds
```

## Gotchas

- **Units.** Gimmick/script/signature `update` dt is SECONDS, `time` is ms. Painter `animate*` t is SECONDS.
  Every `*Ms` field and CC duration is ms. `tk.update` takes delta ms — but the kit calls it, not you.
- **Pieces:** `x` = centre, `y` = base; draw upward from `y`. **Solids** cover the base footprint only, never the
  drawn height (the player walks behind tall art).
- **internalHit guard.** `ctx.hit` sets an internal flag, so item scripts' `onHitDealt`/`onHitTaken` do **not** fire
  for kit-dealt damage (no proc loops). Gimmick `onPlayerHurt`/`onNpcHurt` **do** fire for it. `tk.hitPlayer`
  damage is a normal hit (scripts see it).
- **Clamps.** Player speed mult (gimmick × tk slow × boosts) ∈ [0.25, 2.2]; npc speed mult ∈ [0.2, 2.2];
  both taken mults ∈ [0.2, 4] — a taken mult of 0 does not make anyone invulnerable.
- **CC is real.** Use `ctx.stun/root/silence` — never fake a stun with a speed mult (it is floored at 0.25/0.2
  anyway). `stun`/`root` have no effect on `unstoppable` fighters; `silence` still applies.
- **Multipliers are pulled.** Return them from `*SpeedMult()`/`*TakenMult()` every frame; never write
  `speedMult`/`islesIncomingMult` on a Fighter yourself (ArenaScene / the kit rewrite them each frame).
- **Positions:** move fighters only with `ctx.nudge` (clamped) or `tk.pull`; never write velocity.
- **Strike, don't touch.** "Strike the lever / the rod / the prism" is `ctx.target(...)` — a real hit. Don't fake
  it with walking into the thing or standing on it. Remove targets you no longer need (they block shots unless
  `passThrough`).
- **Shots:** `ctx.shotsNear` sees fighters' projectiles in flight — block them on a wall, bounce them off rubber.
  Beams, AoE and instant hits are not shots; they reach strike targets but can't be blocked.
- **What gimmicks still CANNOT do:** scale or hide a fighter, or change a fighter's abilities. Toolkit hazards
  only ever damage the player — hurt the npc via `ctx.hit(ctx.npc, …)` with your own geometry check.
- **Bot play:** give the bot the rule via `npcSeek()`; it is the only steering hook.
- **SFX names** must be in the `SFX` set in `.check-isles.mjs:43` (or the `ui-*` / reward voices it allows);
  the validator warns on anything else.
- **Errors:** a throwing gimmick `make`/`update`, script factory, floor, ground painter, piece or `animate*` is
  caught, logged `[isles] …` and disabled (`npcSeek` throws → null). Gimmick `draw*`/`on*`/mult hooks and every
  script hook after the factory are NOT guarded: a throw there breaks the frame.
- **Hard mode** for a boss: tk.telegraphScale ×0.86 and damage ×`hard.damageMult`; for an encounter gimmick read
  `ctx.hard` yourself (foe HP ×1.3 and `tk.damageScale` 1.25 are already applied; `ctx.hit` is NOT scaled).

## Pinnacle additions (2026-11-22)

```ts
Cond also: { monarchs: n }   // ≥ n of the ten monarchs fallen      { seats: n }  // ≥ n of the 60 councilors unseated
           { courtReady: '<bench id>' }  // all six seats of a Pinnacle bench
           { monarch: 'obsidian-king' }  // the King has fallen
EncounterDef also: mastered? /*every upgrade + mastery + (cheat mode, for now) a focus; masked in the world*/; focus? /*focus id*/; seat? /*'Seat of Embers'*/
AreaDef also: intro?: cutsceneId       // played once on first entry, then the area loads
NpcHat 'councilmask' · WeatherKind 'glassrain' 'starmotes' · WorldGate.look 'obsidian' 'starseal'
```

### Cutscenes (`CutsceneDef` in a bundle's `cutscenes`; screen space 960×640; `IslesTypes.ts`)
```ts
CutsceneDef  { id; shots: CutsceneShot[]; music?: 'title'|'menu'|'campaign'|'arena'|'boss'|'gauntlet'|… }
CutsceneShot { ms;                       // runs at least this long AND until its last line is read
               draw(g, k: CutsceneKit);  // paints the WHOLE frame every tick (g is cleared for you)
               lines?: { who?; text; color? }[];   // subtitles, one at a time; no `who` = narration (italic)
               enter?: 'cut'|'fade'|'white' (fade); cues?: { at /*ms*/; sfx?; shake?; ms?; flash? /*0xRRGGBB*/ }[];
               full? /*no letterbox bars — title cards*/ }
CutsceneKit  { W; H; t /*s into shot*/; p /*0–1 of ms, holds at 1*/; T /*s into cutscene*/; line /*index on screen, -1 none*/;
               rng(): () => number   // SAME numbers every frame — call once at the top of draw for still scenery
               test(c: Cond); hero: { element; color };
               text(x, y, str, { size?, color?, alpha?, align? /*0|0.5|1*/, display? /*false = body font*/, spacing? }) }
```
Bars cover y < 62 and y > 578 unless `full`; subtitles sit in the lower bar. Keep a frame under ~1500 shapes.
`src/isles/art/CineArt.ts`: `ease(v, a, b)` smoothstep · `mix` · `sky(g, x, y, w, h, top, bottom, bands)` ·
`sea(g, W, y0, y1, t, deep, crest, calm)` · `vignette` · `wash(g, W, H, color, a)` · `cineHero(g, x, y, r, color,
{ face, t, walk, alpha, back })` · `crowd(g, x0, x1, y, n, r, colors, t, cheer)` · `boat(g, x, y, s, hull, sail, t, face)`.

### PinnacleArt (`src/isles/art/PinnacleArt.ts`) — the Pinnacle's one look
`OBS` { glass facet sheen edge seam seamLit star starCore starDeep sea seaLit sky skyGlow } ·
`shard(g, x, y, w, h, lean, tone)` · `slab(g, x, y, w, h, rng?, cracks)` (x centre, y base) ·
`seam(g, pts, w, alpha, pulse, color)` + `crackPath(a, b, rng, jag, steps)` · `councilMask(g, x, y, s, { slit, crack, alpha, glow })` ·
`starGlow(g, x, y, r, tSec, heat)` · `drawPinnacle(g, x, baseY, h, { t, lit /*0–10 benches*/, storm /*0–1*/, open })` ·
`throne(g, x, y, s, { sword, glow, t })` · `glassFloor(g, x, y, w, h, tile, rng)` · `starfield(g, x, y, w, h, rng, n, tSec)`.

### Boss additions (BossDefs.ts)
```ts
BossPhaseStyle also: anchorAt?: { x; y }   // where an `anchor` body holds its post
                     hideRig?: boolean     // rig not drawn — drawDecor paints the whole body
WorldBossPhase also: entry?: BossEntry     // the cinematic INTO this phase (replaces the 2.8 s interlude; on phase 0 stretches the intro)
WorldBossDef also:   drawArena(g, W, H, phaseIdx) · drawBackdrop?(g, s, W, H) /*every frame, depth -40*/ · outro?: BossEntry
BossEntry { ms; drawGround?(g, k); drawOver?(g, k);   // depth 4 (under fighters) / depth 28 (over everything, under the bars)
            cues?: { at; sfx?; shake?; ms?; flash?; say? /*line over the body*/; banner? }[];
            bodyTo?: { x; y }      // the body glides there across the entry
            hideBody?: boolean     // rig + decor hidden; the entry paints him
            letterbox? (true)      // black bars over the HUD strips
            swapAt? (1) }          // fraction at which the NEW phase's look / palette / floor / decor appear (hide it behind a flash)
BossEntryKit { p; t /*ms*/; time; W; H; x; y; fromX; fromY; player: { x; y } }
tk.fighting                      // false during intro / entries / the fall — pause your own clocks on it
tk.spawnAdd({ x, y, hp, speed, damage, behavior?: 'melee'|'ranged'|'charger', range?, size?, hidden?, biteMs?, maxAlive? }): Husk | null
   // NOTE: nothing runs a toolkit add's own AI (`husk.update` is never called) and its bite has no damage handler —
   // drive it yourself (setPosition, `husk.tickStatus(time, delta)` for DOTs + CC) as king/throneHost.ts does.
   // a REAL enemy (every kit hits it, auto-aim finds it, it charges ultimates). `hidden`: invisible, no bar — draw your own
   // soldier at husk.x / husk.y; read husk.hp / husk.maxHp / husk.active; husk.setPosition(x, y) to blink it;
   // husk.once('defeated', fn). All adds die with tk.clearHazards() (every phase change).
```
The body's hitbox is a circle of `look.torsoR` (or `phase.bodyR`). The player CAN walk through a boss body unless the
phase style sets `solid: true` (the player is pushed back out to `torsoR + 20` every frame — the King's star act has it).

## The Fall additions (2026-11-23) — hard mode, `docs/ten-isles/fall.md`

```ts
Cond also: { fall: true | false }      // inside the Fall (hard mode) / in the waking world
           { flag: 'star-fell' }       // the King has fallen once (for good) — Fallpoint can be reached
           { flag: 'meteor-open' }     // the meteor's sixty locks are turned      { flag: 'fall-won' }  // Fallen King beaten
Poi also:  { kind: 'meteor'; at }      // the fallen star; the engine runs the exchange from MeteorDef
EncounterDef also: fallen?             // set by the registry on a court's Fallen Five (stands only in the Fall; full
                                       // upgrades + mastery, no focus; star-scar + ☄ plate drawn by the engine)
CourtBundle also: fallen?: FallenBundle { encounters: EncounterDef[5]; gimmicks: GimmickDef[5] }   // <court>/fallen/index.ts
MeteorBundle { area; meteor: MeteorDef; ferryman: Talk[]; items; scripts; cutscenes }             // content/meteor/index.ts
MeteorDef    { keys; sealedName; openName; sealed[]; short[] /*{n} {need}*/; offer[]; inFall[]; won[] }
```
- Ids: `fallen-<court>-<slug>` for a Fallen champion **and** its gimmick (`fallenId` in `content/meteor/spec.ts`).
- In the Fall the save's `encounters` / `princes` / `monarchs` and world flags (`freed-*`, `broken-*`,
  `shroud-broken`, `king-fallen`) are the Fall's own (`IslesSave.setFall` trades them with `shelf`), so every Cond
  reads the world you stand in. `courtChampions(court)` (registry) is the live list: 5, or 10 in the Fall.
- Every Fall fight has `ctx.hard === true` (foe HP ×1.3, `tk.damageScale` 1.25; bot +1 difficulty).
- The Obsidian King's hard extra phase is `king/fallen.ts` (`KING_FALLEN: KingPart`), phase index 3.

## The unrest additions (2026-11-24) — `docs/ten-isles/unrest.md`
```ts
Cond |= { unrest: courtId; state?: 'revolt' | 'anarchy' }   // the court is being taken back (no state = either)
EncounterDef += power?: n     // foe damage × (folded into player.islesIncomingMult by the fight kit)
               loadout?: 1–5  // buildNpcLoadout level: 3/4 upgrades, 5 = all + mastery
               unrest?: { court; role: 'revolt'|'insurgent'|'leader'; index? }   // set by systems/Unrest only
IslesFightPayload.kind |= 'unrest'      // id `unrest:<court>:revolt | i<n> | leader`
registerEncounterResolver(f)            // fights written from the save; getEncounter falls back to it
allGimmicks()
```
`Unrest`: `stateOf(court)`, `active()`, `standing(court)`, `tick(payload)` / `settle(payload, won)` (result scene
only), `hudLine(court)`, `debugCycle(court)` (cheat saves, U key). The engine speaks for a troubled court by default;
list `Talk`s with the `unrest` Cond first to override.
