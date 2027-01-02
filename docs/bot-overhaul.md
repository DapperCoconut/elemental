# 1v1 Bot Overhaul — Roadmap & Working Notes

Status (2026-08-11): **framework complete, Silence (Batch 0) complete.** Every other
element still needs its batch pass (checklist below). This file is the durable copy of
the roadmap — it must be kept current as batches land.


> **Since 2026-12-27 mastery abilities have their own key (SHIFT at first, C since 2026-12-29) and replace nothing** (`NPC_MASTERY_BINDS` is now the set `NPC_MASTERY_ELEMENTS`).
> Entries below that say a bot "binds X over F", "gives up R" or publishes an `npc…Slot` field are history: the bot keeps all five of its
> own abilities, those fields are gone, and the kit casts the mastery ability itself.

## What the framework already does

- **Loadouts** (`src/data/NpcLoadout.ts`): solo 1v1 bots get upgrade slots by
  difficulty — Hard 3 random, Expert 4, Nightmare all — plus, at Nightmare, mastery on
  (mastered look + passive) and a curated bindable-ability bind from
  `NPC_MASTERY_BINDS`. Soul / Silence are passive-only (their bindables need
  player input). MenuScene passes `npcLoadout` (plain 1v1 + secret plates only — never
  dummy practice, stabilisation, campaign, gauntlet, bosses, online). ArenaScene feeds
  it into the same `npcUpgrades` / `npcMasteryBinds` / `npcMasteryOn` fields the online
  handshake uses; `hasNpcUpgrade`, `npcMasteryBindFor`, `npcMasteryActive` and the
  per-kit adapter getters are no longer `isOnline`-gated — populated fields are the gate.
- **NPC perks**: pre-existing — MenuScene rolls a random element perk at Expert+ and
  passes `npcPerk`; `hasPerk('npc', …)` is owner-aware. A richer assignment scheme is
  planned by the project owner; keep the `npcPerk` scene-data hook working.
- **Movement** (`src/entities/NpcOpponent.ts`): `MOVEMENT_PROFILES` per element
  (archetype brawler/skirmisher/zoner/summoner/assassin, preferred range band,
  retreat threshold), states chase / attack / retreat (retreat is a time-boxed window),
  approach weave, back-pedal inside band-min, wall-slide + corner escape.
- **Reaction tick**: ability decisions run on `DECISION_MS` (420ms Easy → 110ms
  Nightmare, 85ms True Nightmare); movement/dodge/charge/seek overrides stay per-frame.
- **Aim lead**: `leadX`/`leadY` on NpcOpponent hold Expert+ velocity-led aim. Routines
  opt in per ability — projectiles should use them, hitscan must keep aiming at the
  target's true position.

## Per-element batch checklist

Work the roster in batches (base five first, then the stalest reworks: light, sound,
fate, creation, growth, rubber, acid, hunt, time; then the remainder). For each element:

1. **Kit owner-awareness** — every upgrade branch reachable from an NPC path goes
   through the `up(owner, slot)` pattern (`hasUpgrade` vs `hasNpcUpgrade`). Kits still
   player-only as of Batch 0: Fire, Water, Life, Air, Earth, Oil, Ice, Growth, Crystal,
   Soul, Hunt, Sound, Light, Magnet,
   Plasma, Rubber, Magic, Technology, Echo, Fate. (Gunpowder left this list on
   2026-12-14: revamped onto the kit registry with a synergy-first `bot()`; it has no upgrades.
   Time left it the same day: the evolution revamp, `TimeKit.bot()` + `TimeArsenal.bot()`.
   Gravity left it on 2026-12-18 (reworked 2026-12-23): registered `GravityKit`, upgrades and
   mastery read per owner, synergy-first `bot()` — Pierce is its footwork, reap its own falling
   meteor over the target, stab a weightless target to launch it, burst or throw a held shot, uproot
   summons and fire the wrecks, meteors dead-on at a floating or wallbound target.
   Creation left it on 2026-12-19: the crafting revamp, registered `CreationKit`, no upgrades.
   Earth left it on 2026-12-20: registered `EarthKit`, upgrades per owner, synergy-first `bot()` —
   launch a rock lined up on the target (Last Dance: when a wall is behind them, for the pin), Bull
   Rush at a target with a wall at their back (Dredge hand out), Shield Strike into an incoming shot
   or while the plate is fat, walk over its own Salvage scrap (`npcObjective`), Tectonic Shift split
   up close / rejoined at range; the Titan pilots like Magnet's mech.)
2. **NPC mastery** — npc mirror state for the passive; a kit-side cast path for the
   bound ability driven by `arena.npcMasteryBindFor(slot)` (enhancement ids are NOT in
   `element.abilities`, so `Fighter.castAbility(enhId)` does nothing — the online
   mastery-replay handlers are the template); npc avatar gets `setMastered(...)` — most
   older kits only set the player avatar's mastered look, and need an
   `npcMasteryActive` API getter like SilenceKit's.
3. **AI routine rewrite** — `do[Element]Abilities` uses every ability, including
   upgrade-changed behavior and the mastery bind, with conditions that make sense;
   extend `NpcAiState` as needed (side-effect-free reads only); use `leadX`/`leadY`
   for projectile aim.
4. **Synergy pass (mandatory)** — enumerate the kit's internal synergies ("X enables
   Y") and wire EACH as a kit-published `NpcAiState` opportunity field executed FIRST
   in the AI rotation. See the "Bot synergy contract" section in CLAUDE.md and the doc
   comment on `NpcAiState`. A registered kit (`kits/KitModule.ts`) skips the fields:
   its `bot(b: KitBot)` reads the kit's own opportunity methods first. `FearKit.bot()` is
   the canon (revamped 2026-12-19): creeping → walk up hidden and fire the primed beam →
   jumpscare a caged or panicked target (they cannot dodge it) → Haunt on a scared target →
   cage / panic / creep → stay close so their fear slows them. A kit's
   `npcObjective()` goes the other way: it sends a bot *fighting* that element to a spot
   (something to break) instead of its rotation.
5. **Movement profile** — tune the element's `MOVEMENT_PROFILES` entry alongside the
   rewrite.

## Partial passes landed outside a batch

- **Snow (2026-12-31 upgrades + mastery), steps 1, 3 and 4.** `SnowKit.bot()`: pours Cocoa Shock on a snowman or at 60+ chill (`npcCocoaWorth`), hurt
  and carrying snow it lines up a second pile and packs a fort (`npcWallPile`, `npcWallAim`), throws ice balls beside a pile up close, and rides at
  the player by way of a pile (`npcDunePile`). It never casts Frost's Bite over open jaws. **Not done:** a bot fighting a mastered Snow does not look for
  shelter from the wind. Run `.verify-snow.mjs bot` (`UP=1` for upgrades and mastery).

- **Fate (2026-12-26 rework: decks, Clover Cleave, luck, Fateweaver), all steps.**
  One bundled field, `fateNpcHints` (`FateKit.getNpcAiHints`). Base kit: `shuffleThreat` (sidestep the
  shot and draw), `clover` (in range to hand a red one over), `holdFire` (a green clover is one hit from
  being the player's, or luck is being poured), `allIn` (player stunned or slowed). `pickNpcIndex` bounces
  guns off its own Coin. The bot saves luck to 75 and pours it all; with R+ it picks its die face.
  Fateweaver is bound over Q. While `form` is set the same five ids mean something else: purge, modify,
  draft, reroll, then a card. `FateWeaver.npcChoice` plays the pairs in order (Reaper before Flame or
  Demon, Flame before Demon, Fool before Stick, Angel before Martyr, King or Queen with a Traitor held)
  and `npcWants` drafts toward them. Test: `.verify-fate.mjs bot`.

- **Creation (2026-12-19 crafting revamp), steps 1, 3 and 4.** Now a registered kit with a
  synergy-first `CreationKit.bot()`: Eureka on sight; craft the best recipe the hotbar can pay for
  (`npcBestRecipe`, Nexus added when held); Enhancements whenever the plating is gone; Scavenge with
  the target inside the dust so it pays a Cog-Heart (`npcScavengeHits`); then hotbar items by range
  (`npcItemPlay`: the right click weapon for the distance, summons, a Cog Bomb only from far away so
  it grows); then the equipped weapon or Rocket Spray. Its knowledge tree is `botNodes(npcLevel)`.
  No upgrades or mastery any more.

- **Fire (2026-10-16 perk overhaul + Supernova), part of step 3.** Fire's five element perks
  reach bots too (difficulty ≥ 4 rolls one from `getPerksForElement`). Synergy field
  `npcFireBoozeBombAt` (Alcohol → Pressure Bomb: the target is wading in the bot's own booze, so
  a charge on the puddle lights it under them) is checked first in `doFireAbilities`.
  `npcFireNoClick` stops a Blaze + Melt bot falling back on a click it does not have; a Melt bot's
  fireball becomes `FireKit.doMeltPuff` (a gout plus one pool). Supernova (alt Q, only present when
  the npc element carries it through `ALT_ULT_SLOT`) is cast at 90–400px above 55% HP; while it is
  open `isLocked` is true, and the kit lets go for the bot under 30% HP.
- **Water (2026-10-18 Bubble Barrage + Drippy/Splashy/Poseidon).** Synergy field
  `npcWaterBubbleSplash` (WaterKit → `WaterTides.npcBubbleSplashReady`: the player wears 2+ of
  the bot's bubbles) is checked first in `doWaterAbilities` and casts Splash on the player —
  every puddle tick also strikes each bubble, which passes 50% on. Bubble Barrage (alt Q, only
  when the npc element carries it) is cast under 300px in place of Pain Rain. The perks need no
  bot logic (Drippy/Splashy/Poseidon's wave fire off movement, hits and the ult cast id).
  **2026-12-20 Tide Run:** R is now Tide Run (`tide-run`, `kits/WaterWave.ts`), not Geyser. Fields
  `npcWaterTideHolds` (the bot's wave is carrying the player) → Splash on them, then an uncharged
  dagger, both unmissable; `npcWaterTideSplit` (has R+, wave has held them 650ms+ or is about to
  break) → the bot returns the pseudo cast id `tide-split`, which `WaterKit.handleNpcCastId`
  turns into the burst (no cooldown touched). Tide Run sits ahead of dagger/Splash in the
  rotation (under 420px; aimed away when hurt and retreating) — behind them it never got a turn.
- **Shadow (2026-10-18 caltrops + trap perks + Grim Gloom), part of step 3.** *Superseded 2026-12-18 — Shadow was remade onto the registry; see the Shadow section at the end.* Click is now
  Shadow Caltrops (`shadow-caltrop`), thrown at a velocity-led point. Synergy field
  `npcShadowGloomCaltropAim` (Grim Gloom + caltrops: while the bot's own gloom is up, salting
  the player's feet keeps them still, and stillness is what the gloom's tentacles strike) is
  checked first in `doShadowAbilities`. Grim Gloom (alt Q, only when the npc element carries
  it) is cast under 450px. R is cast with the player as the aim so a Vantablack claymore faces
  them; a bot carrying several trap perks picks a random trap per plant inside the kit
  (`trapKindFor`). The bot still never casts Black Hole.

- **Magma (2026-11-25 pirate rework — replaces everything before it), steps 3, 4 and 5.** The
  whole kit changed (Blunderblast / Hotshot / Nice Hot Drink / Unstable Core / Limoncello), the
  mastery and its saw are gone, and `doMagmaAbilities` was rewritten around the new kit's
  synergy fields, checked first and in this order: `npcMagmaCannonAim` (a loaded deck gun the
  bot is standing by whose third holds a target → the click goes on the gun),
  `npcMagmaAnchorAim` (anchor at rest, in spread range, and a blast from here sends it down
  the chain at the player), `npcMagmaCoreHolding` (a core with its shell still on → pistols
  out and everything emptied into the host), and `npcMagmaSeekPoint` (movement: in to arm's
  reach to clamp a core — from any distance while numb — or to the deck beside a live gun).
  The roll-shot is kit-side: a bot cannot dodge, so a blast with the target inside 150px
  kicks it back on a 3.5s clock (`kickArmed`). Movement profile is now a 130–240 skirmisher.
  **Upgrades (2026-12-29):** pumping and hauling in the harpoon line are not casts, so the kit does
  both (`MagmaKit.updateBotHands`): it pumps to 3 at range, over-pumps to 4 while numb and on top of
  the player (the drink banks its share), and hauls in a core that is still far from breaking.
  `npcBlunderCharges` reads 0 while it should hold fire; `npcMagmaCutlasses` keeps it cutting at
  arm's length, and `npcMagmaSeekPoint` walks it there. Run `.verify-magma.mjs bot`.
  **Mastery (2026-12-29):** Hand Cannon is charged and fired by `MagmaKit.botCannon`: to full, unless the
  player is on top of it or the ball would already finish a core's shell; numb, at any distance. A softened
  player (`npcMagmaSoftened`) brings the pistols out. Run `.verify-magma.mjs mbot`.
  **Not done:** the bot never aims the anchor from the deck on purpose (only when the
  geometry happens to line up), and never uses the drink to tank a telegraphed ult.

- **Death (2026-08-12), step 2 only.** Death Mastery shipped, so the kit now has its npc
  half. `npcMasteryActive` already drove `setMastered` on the npc avatar;
  `DeathKit.updateNpcMastery` is the kit-side cast path for Delay The Inevitable (a
  private timer, so nothing for `castAbility` to find), gated on the same two-second
  damage window the Inevitability passive reads (25 damage in 2s, or under 55% health) —
  never on cooldown, because the eight seconds it adds cost the bot the clock it is
  playing for. `NPC_MASTERY_BINDS.death` gives up R, and `npcDeathDelaySlot` is published
  so `doDeathAbilities` stops pressing the ability that is no longer under that key.
  **Steps 1, 3, 4 and 5 are untouched** — the kit is already fully owner-aware via
  `up(owner, slot)`, but the routine has no synergy fields and the movement profile has
  not been retuned.

- **Depths — REWORKED 2026-12-18** onto the kit registry (`DepthsKit.bot()`); the old
  `doDepthsAbilities`, every `npcDepths*` field, `depthsSeekPoint`, the mastery and the upgrades
  are gone. Synergies, all kit-side: algae on the target → a held catfish waits for 3+ clumps;
  a target in its own whirlpool / with a tooth in it / stunned is aimed dead-on (`npcTargetPinned`);
  Tentacle Thrash is slammed once 3+ slam lines cover the target (`npcSlamHits`); with nothing to
  press and the target far off it stands still for the Lure. Fishing / dashes lock the bot
  (`locksNpc`). As the *victim*: `npcObjective` walks a bot under 45% air to the nearest bubble
  (fakes included — the bait works on bots), `npcBlinded` while a Depths player is fully hidden,
  and under a red Kraken eye the bot stops after a reaction delay scaled by `npcSlack` (and fumbles
  some red windows outright on easier difficulties).

- **Conquest (2026-08-12), step 2 + step 4 only.** *(History: Conquest was replaced by Emotion on 2026-11-25 — see the Emotion section at the end. `ConquestKit` no longer exists.)* Conquest Mastery shipped, so the kit now has
  its npc half. `npcMasteryActive` drives `setMastered` (a crown on the helm) and the
  Dictatorship passive runs for the bot exactly as it does for the player — the pike scales with
  whatever is banked, which a hoarding bot gets for free. `NPC_MASTERY_BINDS.conquest` gives up
  **F** (the barricade is the one placement whose whole value is standing next to something
  else), and `ConquestKit.lostBuild` makes that give-up real on the bot's side too: whichever
  build the Market's key used to place is struck out of `npcPickBuild`'s preference list, so the
  bot never gets both. The market itself has no ability id at all, so `npcReadyToBuild` refuses to
  offer it and `npcPlaceMarket` converts the arrival into a placement inside the kit — the same
  kit-side cast path Magma's saw and Depths' kraken use. Four synergies are executed owner-side on
  the 600ms think tick rather than published as `NpcAiState` fields, because none of them is a
  cast the AI routine could make: `npcMarketActions` opens Propaganda only while there is a bank
  to spend *and* a body being shot at, takes a Loan only with the opposite of both, and moves the
  surplus in and out of a Securities vault between builds; `npcBuildSpot` scores turret squares
  +400 inside a Blood money market's 128px patronage, which is the one placement decision the
  tree actually creates. **Steps 1, 3 and 5 are untouched** — the kit was already owner-aware via
  `owns(owner, slot)`, but the base rotation has not been rewritten and the movement profile has
  not been retuned.

- **Myth (four legends, 2026-12-29; replaces the whip/Truth Breaker/Parry/beast notes) — steps 1 to 5.**
  `doMythAbilities` has two rotations: the legends, and the five guns once Final Destiny is up. Published
  fields: `npcMythHammerOut` (one Mjolnir at a time), `npcMythParryCue` (a swing or shot about to land →
  Excalibur, rolled on difficulty), `npcMythGuarding` (nothing else is cast behind the blade),
  `npcMythGorgonLive`, `npcMythStatueUp` (hammer it until it shatters), `npcMythDestiny`,
  `npcMythShards`, `npcMythVulnStacks` (≥2 → shotgun). Synergies: Horus when slowed or crowded, the head on
  anyone close or already held, the rocket on a stunned body. `MythKit.updateBotRecasts` does what the keys
  would: lets Excalibur go once 60 is banked or the shots stop, puts the Gorgon's head away once
  everyone has been turned, and spends shards on the legend that fits. Online the replica never does any of this;
  the relayed `myth-*` ids drive it through `replayNet`. Profile: skirmisher [110, 240], retreat 0.22.
- **Radiation — REWORKED 2026-10-15, the notes below this one are history.** E is now Barrage
  (a 45°→5° cone held on a target for 3s, then a 5-round hitscan burst), R Fallout Bunker (75 HP
  lead ring; blocks shots and enemies, the owner takes no damage inside), F Rod Baton (close
  strike; dose, or 16 + 2s stun on a dosed target). Click and Q unchanged; Critical Mission, X-Ray,
  Waste Disposal, all upgrades and the mastery are gone. Bot fields: `npcRadiationBarraging`
  (the kit steers the bot's cone at a capped 2.6 rad/s with aim-error wobble; the AI presses
  nothing while it is open), `npcRadiationTargetDosed` (rod → stun, Barrage → 8s),
  `npcRadiationTargetStunned` (a lock that cannot be walked out of), `npcRadiationNeedsCover`
  (own airdrop falling, not sheltered → R first; the kit also holds the bot inside its bunker
  until the drop lands, so the bunker eats the self-hit), `npcRadiationSheltered`. The bot only
  draws Q while R is ready.
  **Upgrades (2026-10-16):** Flick Shot / Trigger Happy / Turret Town / Mutation / Complete
  Annihilation, all in RadiationKit's "Shop upgrades" section. Bot fields:
  `npcRadiationFlickReady` (offline the bot "faces" its walk, so a tracer thrown out of a retreat
  is barbed — fire it), `npcRadiationWantsDose` (R+ turrets standing with the target in reach, or a
  Q+ drop falling, and the target is clean → rod if close, else tracers), `npcRadiationKeepDose`
  (F+ would strip a dose the turrets or the falling drop still need → hold the hot rod). Trigger
  Happy needs no field: the kit steers the cone through the sustained fire, and the existing stun
  synergy is what makes it un-walkable.
  **Mastery (2026-10-17).** Nightmare binds Test Dummy over R (Fallout Bunker goes). The kit throws
  it itself (`updateNpcMastery`, offline only), halfway toward the target, for three reasons: its
  own airdrop is falling with no bunker round it (the dummy eats the 200 self-hit — the bunker
  synergy, moved), the flare gun is out within 460px (place all five unhurtable), or below 60% HP
  with the target within 320px. Fields: `npcRadiationDummySlot` (the rotation skips the bound key —
  every bunker/baton/flare cast checks it) and `npcRadiationDummyCoverReady` (with the dummy in the
  bunker's slot, Q is only drawn while the dummy is ready or standing). `needsCover` is false while
  a dummy stands. X-Ray Vision clears `targetInvisible` for a radiation-mastery bot. The player's
  own dummy is a decoy for bots (`radiationKit.npcDecoyTarget()`, after Illusion's in the
  `npcTarget` chain) and husks (`huskTargetsView`/`absorbDecoyHit`).

- **Radiation (2026-08-12), step 2 + step 4 only.** Radiation Mastery shipped, so the kit now has
  its npc half. `npcMasteryActive` already drove `setMastered` on the npc avatar, and the Sniper's
  Instinct passive runs for the bot exactly as it does for the player — a zoner keeping its band
  is simply harder to kill, with no decision to make about it (the sight line half is the player's
  screen only, like the X-ray's skeletons). `RadiationKit.updateNpcMastery` is the kit-side cast
  path for Gamma Tether (a private timer, so nothing for `castAbility` to find): it plants the post
  *on* the target rather than at a guess, on a 250ms think tick, only inside 520px and never while
  the drum owns the body. `NPC_MASTERY_BINDS.radiation` gives up **E** (the baton is the one
  ability that asks the bot to pick between two branches from inside melee, which is the range the
  new passive is paying it not to be at), and `npcRadiationMasterySlot` is published so
  `doRadiationAbilities` stops pressing what is no longer under that key. R is refused outright by
  `excludeSlots` — Final Vision is a prerequisite for Cutdown's Supercritical. One synergy field,
  and it is the element's whole point: `npcRadiationTethered` says a body is on the chain, and the
  rotation cashes it in three places at once — the drum's throw range goes 300 → 460, the baton
  fires against a target the chain has already dosed, the ultimate's range goes 380 → 520, and the
  tracer's `safeRange` goes to the full 700 because a pinned target cannot walk out of a click.
  **Steps 1, 3 and 5 are untouched** — the kit was already fully owner-aware via `up(owner, slot)`,
  but the base rotation has not been rewritten and the movement profile has not been retuned.

- **Bind (2026-12-31), registered kit.** All in `BindKit.bot()`; the list of synergies is in the comment above it. Corpse slam when the
  target stands where it would land, a second link for the shield (E+), a claw thrown at a spare soul (R+) or ahead of the target, E to its
  own claw then a jump at the target (or away when hurt), flog → taut → walking so they swing into the nearest wall or claw, Final Bind on
  a soul while healthy, two binds onto an idol, Offer. Souls dying on a claw are left out of its links. A flog hold is capped at 7s
  (`FLOG_CAP_MS`): with overlaps the mastered bot otherwise held a target 93% of the time.

- **Venom / `slime` (2026-11-24), all five steps — rewritten with the plague-doctor rework.** SlimeKit
  is owner-aware throughout (`up(owner, slot)`, per-side grid/syringe/bomb/burrow/rain/shed).
  Synergies, each a kit-published `NpcAiState` field read first: `npcAcidBombShot` (its own bomb is
  in the air — Inject at the led point to burst it into cluster bombs), `npcAcidBurrowReady` +
  `acidSeekPoint` (on its acid with a poison running or 12+ toxin on the target, or hurt: go under,
  and the **kit surfaces the bot** inside the bite, which restores every debuff and multiplies
  toxin), `npcAcidApocalypseReady` (target standing on the bot's acid), `npcAcidPoisonWorth` (nothing
  loaded — the **kit picks the vial**: Purging against a shield, otherwise whichever poison is not
  already running, Melting/Paralyzing only once there is acid for them), `npcAcidBombWorth` (no bomb
  already flying). `npcAcidInjectReady` keeps clicks out of the 1s self-stab reload, and
  `npcAcidBurrowed` silences the rotation while under. A bot throws the bomb on the one cast (no
  held stage). Profile `skirmisher [100, 240]`. The ×3 Serpentine dodge is gone; a Paralyzed bot
  (`mobilityBlockedUntil`) does not dodge at all.
  **Symptoms rework (2026-12-25).** The poisons, upgrades and mastery were rebuilt in `VenomSymptoms`.
  Still played **kit-side**, so `doSlimeAbilities` did not change. Click+: `npcBoonDue()` gives a hurt
  bot one boon, then a second to pair with it (E+), then sends the vials back to the enemy;
  `botBoonPick()` loads the vial for it and `npcInjectReady` holds the gun until it is in. R+: vials
  alternate between gun and bomb (`botVialForBomb`), and the bomb waits a moment for its vial. F+: a
  dive leaves the skin by itself, and a tunnel can start on clean floor when the target is within reach
  of half a second. Mastery, Test Subject (id `shed-skin`, bound over F by `NPC_MASTERY_BINDS`): grown
  the moment a poison is loaded, and `npcAcidBombShot` then points at it. Organs (E+) are an
  `acidSeekPoint` when the bot is below 75% health. Enemy bots chase a player's Shed Host through
  `npcDecoyTarget`.

- **Savor / `gum` (2026-10-26, replaces Slime).** No upgrades or mastery, so steps 1–2 do not
  apply. Rotation `doSavorAbilities` rewritten for the two rows; profile `skirmisher [140, 320]`.
  The bot has no Space for the form flip, so **SavorKit flips it** (`npcThink`, 380ms tick, 2.6s
  gap) with a 200ms dash across the target's line, and publishes the row as `npcSavorForm`.
  Kit-owned behaviour the AI never re-derives: the walk onto its own candies and coated crystals
  (never licorice, not with the target within 110px), the orbit round the target during Sugar
  Diffusion (that is what earns the cube), and the stalactite's release on the timing bar (green
  at Nightmare+, yellow at Hard+, anywhere below). Synergy fields, checked first: `npcSavorLoanLive`
  (a Caring Share loan is on the target → the kit flips to Salt and the rotation grows Salt
  Infusion so the shard comes out coated), `npcSavorWound` (≥18 → Salt in the Wounds). Gates:
  `npcSavorAiming` (never press R again while it hangs), `npcSavorRacing` (Salt Crash — press
  nothing), `npcSavorStacks` (Caring Share ≥2, Sugar Rush ≥6), `npcSavorCandies` (bag only below 3),
  `npcSavorTargetDrained` (no more loops once the target has 3 cubes). Salt Crash race: the bot
  presses 0.6 + 0.4 × level crystals a second.

- **Marrow (restored 2026-10-12 as its own test element, beside Cloth).** `doMarrowAbilities` came
  back from the pre-Cloth commit unchanged, with its four kit-published `NpcAiState` fields:
  `npcMarrowCells` (sockets on the bone bar — the sixth cast is refused, so the rotation is a
  composition, not a spam), `npcMarrowMasts` (a second Mastacre over a live one is wasted),
  `npcMarrowInflammation` (the fever; a dry bar makes Q worth casting out of range just for the
  heat) and `npcMarrowTcellArmed` (F has transformed into a T-cell summon, which is the only time
  it is worth a socket). No movement-profile retune.
  **Mastery (2026-10-18):** Nightmare binds Brainstem over Q (Mastacre). Cellular Defense needs no
  bot work (the wall is raised by the kit). Brainstem is kit-fired in `MarrowKit.updateNpcMastery`
  — under 50% HP with a macrophage/killer T of 40+ HP, it rides the healthiest one; the ridden cell
  keeps its own AI and the bot's value is the invincible flower. `npcMarrowBrainstemSlot` makes the
  rotation leave the bound key alone, and `marrowKit.locksNpc()` sets `isLocked` while it rides.

- **Wax mastery (2026-10-18).** Nightmare binds Smoke-out over F (Hive Hearth); `npcWaxSmokeSlot`
  makes `doWaxAbilities` skip the hive build and the hive-feed Swarm (and would skip R/Q if rebound).
  Honey Shell needs no bot work. The smoker is kit-fired in `WaxKit.updateNpcSmoke` for its two
  synergies: wearing Rule Beetanica and still out of blast range, it smokes ahead (the chase carries
  the payload in under cover); under 55% HP and not in its smoke, it smokes its own feet.
  `waxSmokePoint` (an own cloud ≥60px a hurt bot is not inside) slots into the Wax seek chain after
  the hive redeem and before the candle. A player hidden in their smoke — or behind a cloud on the
  bot's sight line (`waxKit.hidesFrom`) — sets `targetInvisible`, so the bot falls back to blind
  wander like it does against Silence.
- **Tempest mastery (2026-10-18).** Nightmare binds Gale Uppercut over R (Summon Front);
  `npcTempestUppercutSlot` makes `doTempestAbilities` skip the front lay and the front slam (and F/Q
  if rebound). Unrelenting Storm needs no bot work. The uppercut is kit-fired in
  `TempestKit.updateNpcUppercut` at a foe inside the 250px dash. Synergy: `tempestJuggleShot` (a
  body its uppercut threw, not in the last 60px of the fall, inside 420px, with a charge) is checked
  first in both rotations — Click on it juggles it higher, and height is the slam's damage.
- **Myth mastery (2026-10-18).** Nightmare plays Wormhole on C; `npcMythWormSlot`
  makes `doMythAbilities` skip the beast (and the parry/Destiny if rebound). Wormhole is kit-fired in
  `MythKit.updateBotWormhole` (foe in 60–416px, led a little, never in Destiny). Synergies:
  `mythPortalPoint` walks the bot beside its red portal for the last 2.6s of the trap so Truth
  Breaker is waiting at the exit (shares the flip-point seek block); `npcMythLastStand` (Indomitable
  running) cancels the retreat window and puts the true-damage slash first — 75 in 8s or death.
  A player in the bot's wormhole sets `targetInvisible`; a bot in the player's sets `isLocked`
  (`mythKit.isTrapped`).

- **Cloth rework (2026-10-26): the scarf hand.** The tailor/tapestry kit is gone; Cloth is now
  Slime's hand-drag locomotion with a scarf for an arm. The bot cannot drag, so (like Slime) its
  speed is pulsed by `ClothKit.haulMult`, and its **Click is the hand's decision made for it**:
  `ClothKit.botClick` flings a bound body within reach toward the nearest wall, punches its own
  cushion when somebody is within 190px of it, or throws a needle within reach at the target, in
  that order, before falling back to the punch. Published fields: `npcClothTargetWrapped` (R →
  Click), `npcClothCushionPunch` (F → Click), `npcClothNeedles` (E → Click), `npcClothHasCushion`
  (don't replace a live cushion) and `npcClothBurning` (Q multiplies everything, so E/R/F are
  pressed through skip-chance while it burns). R+'s jacket is steered **kit-side**: the bot drags
  its victim onto its own cushion, or into its reach when it has none. The self-pin happens
  naturally — F plants the cushion 46px toward the target, so the chase walks the bot over it.
  No mastery exists for the reworked element (Bleed Stop and Outfit Change were retired with it).

- **Illusion F rework (2026-10-15), Tesseract → Guise, Mind-Boggle → Re-Trick.** Being fooled
  by the clone is the ability working, so ArenaScene hands `doAI` **`IllusionKit.npcDecoyTarget()`**
  as the target while the player is guised — a `Proxy` of the player that reads `x`/`y`/
  `body.velocity` off the clone, banks `takeDamage` into the clone and swallows every write.
  Invasion husks get the same view through `huskTargetsView` / `absorbDecoyHit`. The player's
  invisible shots set `playerShotsUnseen`, which skips the dodge loop. Bot side: Guise is the
  close-range / low-HP escape (checked before Relocate), the rotation is just Click while
  `npcIllusionGuised`, and the synergy **Guise → Re-Trick** is `npcIllusionRetrick` (kit-computed:
  the clone is <450ms from fading, or the player is within 130px of the real body and the clone
  is safer), executed first via `ctx.illusionRetrick()` because the recast bypasses `castAbility`.
  `NPC_MASTERY_BINDS.illusion` moved from F to **R** so a mastered bot keeps Guise.
- **Illusion E/E+/Q+/mastery rework (2026-10-17).** Two new synergies, both kit-computed:
  **Veil → Duplication** is `illusionSeekPoint` (`IllusionKit.npcVeilWalkPoint()` — an own unspent
  pane within 280px, null once Duplication is live), a hard seek in the movement block next to
  Dream's; **Dance → Relocate** is `npcIllusionDanceBombs` (`npcDanceRelocateReady()` — every
  teleport mid-Dance throws a Bomb Dance volley, held back while a pane is there to walk through
  first so the volley is doubled), checked right after Re-Trick. The 10° veil and the five
  illusion bullets need nothing from the AI: the bot's veil already hangs between it and the
  player, so its own Crack Shots cross it. Reality Shift is automatic (50 damage in 2.5s).

- **Soul (2026-12-26), Q → The Reaping, Q+ → Harvest of the Many; Turn and Full Tilt deleted.**
  `SoulKit.npcReapReady()` → `npcSoulReapReady`: true when the bot's next cut is a sure execution
  (which refunds the cast), or the blow at the player is primed. It waits 500ms between cuts; its own
  Amalgams are never targets. The `npcTurnValue` entry below is historical.
- **Soul, Reaper focus (2026-12-23):** `npcBeamAim()` needs only one body in line (normally two), since the focus
  makes the beam worth a wind-up on its own.
- **Soul (2026-10-17), Q → Turn (Hell's Torment deleted), Q+ → We are Legion, mastery passive →
  Corpse Prince.** `SoulKit.npcTurnValue()` → `npcSoulTurnValue`: what a Turn from the bot's spot
  would take right now (own/enemy grave zombies 1, enemy Amalgams 2, an enemy Alpha 3, princes 0).
  `doSoulAbilities` checks it before the generic rotation and casts at ≥3, or ≥2 below 60% HP. The
  prince needs no AI — it is seeded into the queue and the existing "Arise whenever a corpse is
  queued" branch raises it. Soul no longer starts with corpses, so the opening grave matters more.
- **Soul (2026-10-15), Click → Lantern of the Damned + soul beam, Click+ → Soul Lord.** Siphon
  and Possession are gone. `SoulKit.npcLanternTarget()` → `npcSoulLanternTarget` (nearest own grave
  zombie within 360px) replaces `npcSoulDrainPoint`: own zombies are now both the corpse supply and
  the lantern kill count, so the bot burns them first when its queue is under 2. `npcBeamAim()` →
  `npcSoulBeamAim` publishes an aim when the beam is ready and lines up 2+ targets (or a Soul Lord
  hemorrhage setup next to the opponent); the AI calls `ctx.soulBeam`, which only *starts* a charge —
  the kit fires it itself when full, so the bot's wind-up is as visible as the player's. Soul Lord
  is mirrored for the npc via `hasNpcUpgrade('click')` (kills, split, hemorrhage, orbs, ascension).
  Online: the beam release relays as pseudo-cast `soul-beam:<charge%>` → `replayNpcMastery` →
  `SoulKit.replayBeam`. The entry below is historical.

- **Soul (2026-08-16), step 4 only, forced by the Click rework.** Lantern Light became **Siphon**
  (`soul-siphon`), which changed the bot's default from "spray pools at the target" to "throw a
  cord onto one specific body", and that made the element's real loop reachable by an AI for the
  first time: a grave zombie is a corpse waiting to happen, and Siphon is the only thing that
  turns one into the other. `SoulKit.npcDrainPoint()` publishes where the npc's nearest drainable
  grave zombie is standing (side-effect-free, leash-checked at 330px) as `npcSoulDrainPoint`, and
  `doSoulAbilities` reads it **before** its fallback cord-on-the-player whenever the corpse queue
  is under 2 — so the bot actually feeds itself instead of standing in a graveyard it never
  harvests. Possession (Click+) is deliberately player-only: `doSiphon` gates the take-over on
  `owner === 'player'`, because riding a body is a control scheme rather than a cast and there is
  nothing for a routine to press. **Steps 1, 2, 3 and 5 are untouched** — the kit is still
  player-only on the shop upgrades (Cruel Offering's decay clouds and the graveyard tiers both
  check bare `hasUpgrade`), Soul's mastery is passive-only as noted at the top of this file, and
  the movement profile has not been retuned.

- **Time — superseded 2026-12-14.** The evolution revamp moved Time onto the kit registry.
  `TimeKit.bot()` plays the shared synergies first (Full Stop when the target stands in its
  bubbles, bubbles dropped on the frozen target, arc-flip a poisoned target's bubble to yellow,
  cusp through a bubble on the line), then `TimeArsenal.bot()` plays the era's Click/E (a bot
  picks a random era up to `3 + 2 × level`). Time Bomb is used when the loadout binds it. Not
  runtime-tested. The 2026-08-16 note below is history.
- **Time (2026-08-16), no bot work — recorded so the next batch does not trip on it.** Time's
  mastery passive changed from **Passive Manipulation** to **Reputation Repair**
  (`reputation-repair`), which removes the only thing in the game that scaled
  `physics.world.timeScale` — every AI timing assumption that used to be silently wrong inside a
  Focus/Rush arena is now simply right. The new passive is player-only and keyless: it fires off
  `TimeKit`'s damage ledger, so there is nothing for `doTimeAbilities` to press and no
  `NPC_MASTERY_BINDS.sand` slot to give up. Click also changed underneath the bot — rounds now
  ramp 12 → 15, and a fully aged one homes and sheds shrapnel — so the npc's automatic revolver
  (driven in `TimeKit.updateNpcRevolver`, not in the routine) is meaningfully stronger at range
  than it was, and the movement profile is now tuned for the wrong ability. Retune it in the batch.

- **Psychic (2026-10-15 chess rework), steps 2–3; movement profile untouched.** The whole
  kit was replaced (pawns, bishop/knight/rook pieces with auras, Queen form), and
  `doPsychicAbilities` was rewritten around four kit-owned fields. `npcPsychicMove` is the
  click the board wants this tick — a piece whose legal move passes through (or, for a knight,
  lands its blast on) the target led by the move's travel time; as the queen, her own slide;
  failing both, a rook taking one of the bot's own half-expired bishops/knights for the
  30-second aura. It is carried out with `ctx.psychicMovePiece(x, y)` (not a cast — moves have
  no cooldown) and checked **first**. `npcPsychicBishopAt/KnightAt/RookAt` are spawn points on a
  diagonal / rank-or-file / knight-jump through the target, picked nearest the bot so the aura
  lands where the bot stands. The queen is pressed once ≥2 pieces are up (her ×3 multiplies
  them) or below 45% HP; pawns only inside 200px and never as the queen. Planning is
  throttled to 120ms (`NPC_PLAN_MS`) and is off online. **Not done:** the bot does not walk
  *into* its own auras (no seek override), and the movement profile has not been retuned for
  a kit that now wants to stand still near its pieces.
  **Upgrades (2026-10-16, all gated on `hasNpcUpgrade`):** Castle (F+) and Mount Protect (R+)
  ride the same `npcPsychicMove` channel — `NpcPlan.piece === -2` is a castle, planned
  *before* the queen and piece checks when the target is within 63px and the rook is >150px
  from them (the slam lands on the target, the bot lands at the rook); below 50% HP with the
  target inside 160px, a knight whose aura the bot stands in is jumped *away* from the target
  (checked before attacking moves, so a hurt bot does not ride into them). Checkmate (Q+)
  publishes `npcPsychicCheckmate` (target ≤40% HP) and the AI crowns on it regardless of the
  board. Insight Move and Sight Lines are automatic in the kit.
  **Mastery (2026-10-17 redo — Outplayed + Pre-move):** Outplayed is passive and needs no AI.
  Pre-move is kit-fired in `updateNpcMastery` (Nightmare binds it over R; the rotation reads
  `npcPsychicMasterySlot` to stop pressing the Knight). The bot predicts from a 4-second,
  recency-weighted log of the player's fresh key presses (`pressLog`, filled by
  `trackPresses`) and only casts inside 460px once it has seen ≥1.5 weighted presses. As a
  *victim*, a bot's "keys" are read off its body: the direction its velocity starts going
  (W/A/S/D), `Fighter.lastPressAt` for abilities (stamped at the press, before the Opened Eyes
  queue) and `Fighter.dodgingAt` for Space. Synergy: the 0.6s stun leaves the target
  stationary, so `planNpc`'s led slide/blast lands on it without a dedicated field.

- **Gold (id `fortune`, 2026-11-25 tycoon rework).** Plume, Midas and their upgrades are gone;
  the bot's non-cast play lives in the kit's `updateNpc()`, not in `doFortuneAbilities`:
  it shops the tycoon (cheapest pad the moment the purse covers it, every 0.5s; Click+ shard pad
  free after 8s since the bot has no shards), throws Click+ life-support on below 45% HP and off
  above 80%, and takes its own cue shots — `npcCuePlan()` picks the ball whose shooting stance
  (44px behind it on the line through the target) is nearest, publishes that stance as
  `goldSeekPoint` (8px hard-ish seek while `npcGoldCueOut`), shoots when the ball lines up
  (cos ≥ 0.86) after a 0.35s wind-up, takes any in-reach shot after 2.6s, else puts the cane
  away. Billiard Blitz (R+) needs nothing extra: a hit hands the cane back and the plan re-runs.
  Rotation, synergies first: `npcGoldCanRebirth` → Q; `npcGoldCueOut` → return (the click is the
  kit's); `npcGoldHeartLive` → Billiards (a hearted target must walk out of the balls' way);
  `npcGoldCanAdvance` → E (keeps the next pad's price back until the tycoon is complete). Then
  cane inside 185px, Billiards at 150–400px, Fray at `npcGoldFrayAim`.
  **Mastery:** Nightmare binds No Pain, No Gain over Q (Rebirth). The kit stabs (aimed at the
  target, so the gold lands behind the bot) whenever it is above 60% HP and off cooldown; the soft
  seek then walks it onto its gold. `npcGoldPainSlot` keeps the rotation off the bound key.
  Verified by `.verify-gold.mjs` [5]: a Gold bot builds and rebirths twice inside two minutes.

  2026-12-30: with the mastery on, the kit buys Battle Pass tiers (`buyTier`) when the tycoon wants nothing, turn about with
  Advance (`pass.saving`), or while the next pad costs twice as much; Gilded Augment is every Gold bot's now.
- **Magnet (2026-10-15 scrap rework), steps 3–4; movement profile untouched.** Rods, Magnetize,
  Protect and Atom Smasher are gone; `doMagnetAbilities` was rewritten around MagnetKit's fields,
  all checked before the rotation: `npcMagnetRecall` (a nail has sat in the target 1.2s → rip it
  out via the non-ability `ctx.magnetRecall`), `npcMagnetRepulseAt` (the kit scores the cone —
  coins in it, a planted spike to launch, a nail coming home within 150px to re-fire, a shard to
  dash on when far, a nailed target to throw when close — and asks for Repulse at ≥2),
  `npcMagnetZipTo` (an unridden planted spike that closes the gap by 150px, or opens it when
  hurt → `ctx.magnetZip`; the next Repulse then launches the spike point-blank), and
  `npcMagnetHover` (hold the coins while Repulse is ≥70% back and two coins are past 1.2s —
  `ctx.magnetHover` every tick, idempotent). `npcMagnetCoinAim` tosses coins 110px toward the
  target so they hang inside the next cone; `npcMagnetSpikeAt` leads by 0.8s of velocity.
  `npcMagnetBusy` (gathering/piloting) returns null — the kit pilots the npc mech itself in
  `npcPilot` (smash on a 0.31s lead, rail/cannon off cooldown, avalanche after 3s, self-destruct
  with 1.2s left).
  **Shop upgrades (2026-10-16)** ride the same fields, so `doMagnetAbilities` is unchanged; every
  extra is gated on `up('npc', slot)` inside the kit. Magnetize (E+): `npcMagnetRepulseAt` scores
  +1 for catching an unmagnetised target in the cone, +1 more if a coin/nail/spike of the bot's is
  already in flight (it locks the moment they are magnetised). Nailstorm (R+): +2 to Repulse with
  2+ nails in a target within 340px, and `npcMagnetRecall` rips the instant all 3 are in.
  Electromagnet (F+): `npcMagnetZipTo` also rides a live spike within 145px of the target from
  160px+ out, so the Charged aura lands on them. Shatter Shot needs no play.
  **Q rework (2026-10-18): 7.5s gather, hurtable core, Q+ Salvage Salvo.** The bot's hidden body is
  the mech's core (each damage point = 50ms off the mech); `npcPilot` still self-destructs under
  1.2s left, which a drained core reaches sooner. Salvage Salvo: the bot rolls `randomBuild()` at
  the start of its gather (any head/core/arms); the kit pilots every arm through `use('smash')`
  (Clicks alternate arms; the Saw grinds on the npc's aim = the target). Junkyard synergy: its
  self-destruct drops 3 TNT crates, and `npcMagnetRepulseAt` scores +3 per crate in the cone, so
  the next Repulse throws them at the target.
  **Mastery (2026-10-17).** Nightmare binds Mag-Lev over F (Steel Spike and its zip go with it).
  The kit fires it in `updateNpcMastery` — the track's aim is the target — when the target is
  magnetised or nailed by the bot within 440px (synergy: on the track they move at half speed while
  the bot rides it at +50%), or when the bot is under 35% HP within 240px with Repulse ready. The
  second case pays off through `npcMagnetRepulseAt`: +3 when hurt, close, and its own track lies in
  the cone, so the Repulse kicks the bot backward off the ground (Mag Kick). Coins tossed while
  standing on the track hang over it until that Repulse fires them. The rotation reads
  `npcMagnetMagLevSlot` and skips the bound key (and its second job). Magnetic Field runs itself.

- **Sound (2026-10-15 marching-band rework), steps 3–5.** The violin/boombox/bugle/Coda kit is
  gone, and with it `npcSoundHarmonizeIn` / `npcSoundComposeSlot`. SoundKit now runs the bot's
  metronome itself (`botMetronome` rolls each 1.1s beat once against `NPC_BEAT_CHANCE[level]` and
  clicks inside or before the window) and steers its baton at the player, so the rotation never
  presses Click. `doSoundAbilities` reads, before anything else: `npcSoundSoloing` (on stage → the
  kit plays the Call of the Void chart with `NPC_SOLO_CHANCE[level]` per note → null), then the
  synergy `npcSoundDetonate` (a Fermata victim has been out of tune ≥3.5s or has <1.5s left → the
  free recast through the non-ability `ctx.soundCast('fermata-detonate')`). Then Hum until
  `npcSoundSong` matches `npcSoundWantedSong` (Smooth under 40% HP, Melody when out of baton
  reach, else Staccato), Q whenever up, Fermata inside 230px, Crescendo inside 260px. Movement
  profile is now a 70–150px skirmisher (baton reach 170). No mastery exists yet.
  **Upgrades (2026-10-16), all gated on `hasNpcUpgrade`:** Click+ — `botMetronome` aims for the
  Perfect sliver (spread `0.7 − 0.1·level` of the window), and the kit brings the baton home for a
  Tempo tap when the player is >380px away (`npcWantsBatonHome`). E+ — `npcSoundVictimDancing` →
  Fermata inside 320px while the player can't attack. R+ — the kit brings the baton home when the bot
  is under 70% HP with R ready; `npcSoundHarmonyReady` → press Fermata (resolves to In Tune), then
  `npcSoundHarmonyRelease` (regen ≤0.5 HP/s, i.e. the net's peak) → free `soundCast('harmony-release')`,
  read first of all. F+ — passive, levels from the bot's own beats. Q+ — kit-played: the solo speeds up
  to tempo `1 + 0.16·level` unless the bot is under 35% HP; `npcSoundDeaf` → the rotation stands down
  after Hum (wanted song becomes Melody, or Smooth under 50%).
  **Mastery (2026-10-18)** — Nightmare binds Forte Piano over F (Hum). Autotune runs kit-side
  for the bot, so `npcSoundWantedSong` just echoes the song playing. `npcSoundPianoSlot` → the
  rotation leaves that key alone; `npcSoundSoloing` is also true while seated at the piano. The kit
  sits down (`updateNpcMastery`) when the player still has a long Fermata stack (the crash makes it
  Dissonance) or, rarely, with room (>200px, >45% HP); it plays steady sweet intervals by rung and
  aims the drop at the player, locking 0.45s out. `npcSoundDoubleStack` (piano stack, no slam
  stack) → Fermata inside 300px, read first. Detonations (both kinds, `npcWantsDetonate`) hold
  ≥3s on a Dissonant victim so the bleed works before the double pop.

- **Wood's upgrades and mastery (id `gluttony`, 2026-12-30), `WoodKit.bot()`.** The older entry below is a retired kit. Before the
  rotation: it tends its second (`npcTend`: the sprite when nearly gone, sooner with Sanctuary; ambrosia; a swap), then its mandrakes
  (mends a hurt one; Briar's are thorned awake when there is somebody to claw). `npcThrow` picks the thorn form by distance and need,
  `npcServeNow` waits for the full cook that raises a mandrake, `npcRide` plays the sprite's moves (the AI is locked while it is out),
  and `npcWatch` raises the root wall at incoming shots. A hurt second runs into the log by itself (`updateRefuge`).
- **Wood (id `gluttony`, 2026-10-25 birch-ent rework replacing Harvest), steps 3–5.**
  `doGluttonyAbilities` was rewritten around GluttonyKit's fields, all checked before the
  rotation, in pay order: `npcWoodCanExecute` (after the 35, the bot's health + Sap HP is ≥1.6×
  the target's — the kit checks reach too) → Q; `npcWoodExecuteNeedsSap` (the line is ≤60 sap
  away and there is room for it) → Oakbrew first; `npcWoodRecarve` (one of its carverangs is in
  the last stretch of its loop) → Click, which re-carves it; `npcWoodPruneAim` (Q+, a sprout of
  its own with ≥40 health in scythe reach) → Q at the sprout above 35% health;
  `npcWoodDigestValue` ≥ 40 (damage in the last 5s) → Digest; `npcWoodTreeAim` (the kit picks a
  tree: the one furthest from the target below 45% health, the one nearest the target when it is
  >380px off) → Commensalism. Rotation: brew inside 260px, scythe inside 170px (Taints), carverang
  under 460px. `woodSeekPoint` walks it onto its own sprouts while its Digest aura runs (R+ feeds
  them, Mutualism pays it back) and to its own apples (F+). The kit picks the curl at random per
  throw. Movement profile: brawler 90–240px, retreat at 20%.
  **Upgrades:** Click+ Amber Edge, R+ Mutualism, F+ Friend of the Forest and Q+ Prune need no
  extra AI beyond the fields above. E+ Brewmaster is kit-played: the bot's Oakbrew puts the cup on
  and `GluttonyKit.updateCooking` drinks it after a random 1.2–3s boil, or spills it on a hit;
  `npcWoodCooking` keeps the rotation off E meanwhile. No mastery yet.
- **Pressure (new test element, 2026-10-25), steps 3–5.** Every key is a hold, so the kit holds
  them for the bot: `castAbility` *starts* the charge (`PressureKit.botBegins`), the kit plans the
  pressure (`botPlan`) and lets go in `updateBotHolds` once the plan is reached and the target is
  in reach (or after a 2.5s grace). `npcPressureCharging` keeps the rotation off every key
  meanwhile. Release is banked in the background whenever its hands are free. Synergies, checked
  first: `npcPressureTargetPinned` (target grounded or stunned for >0.9s — slam 100, punch 100,
  vent blast, Shell-Shock) → punch, which the kit plans to as much pressure as the pin leaves
  time for, or (E+) a quick 35 on a grounded target to Shell-Shock it; `npcPressureVentShot`
  (≥50 banked, target in the jet, and the bank not worth more kept — a full bank's +20% charge
  rate, F+ at 75+ — unless it finishes them, peels them off, or they are pinned) → Release;
  `npcPressureExceedReady` (inside 320px, above 35% health) → Exceed, after which `botPlan`
  asks for full charges. `pressureCompressPoint` (R+) walks it into its own orb above 50% health.
  Rotation: slam inside 170px, orb 130–460px, punch inside 300px. Movement profile: brawler
  70–200px, retreat at 18%. No mastery yet.
- **Ink (new test element, 2026-10-25), steps 3–5.** Skedaddle and the anvil are holds the kit
  drives: the bot's R `castAbility` starts the run and `InkKit.updateBotCharge` lets go at the
  planned length (`botSkedPlan`: 3–4.2s on a helpless target, 1.2–2.1s otherwise); its F starts the
  haul and `updateBotAnvil` drops it — at once on a stunned/slipping/flattened target in reach,
  on anyone in reach after 1.2s overhead, and always by 2.5s, so a bot never crushes itself.
  `npcInkBusy` keeps the rotation off every key meanwhile. Finger Guns have no cooldown, so
  `npcInkGunReady` paces the bot's "clicks" at 170ms. Synergies, checked first:
  `npcInkTargetHelpless` (target slipping >2.5s or flattened >1.5s — the peel's and the anvil's
  own debuffs) → anvil, else a long Skedaddle; `npcInkPeelLane` (the bot is running from the
  target, so a peel dropped behind its stride lands in their path) → peel; `npcInkFouxReady`
  (inside 380px, no Foux World up) → Q. `inkSeekPoint` walks it (F+) to its hungry anvil with five
  peels out, and during its own Foux World out through the wall furthest from the target so
  following costs foam damage. A flattened bot's casts are remapped through `Fighter.inkSwap` in
  `NpcOpponent.castAbility`. Rotation: peel inside 150px, anvil 140–330px, bounce inside 420px,
  guns inside 520px. Movement profile: skirmisher 150–320px, retreat at 25%. No mastery yet.
- **Astra, mass rework (2026-11-25) — replaces the 2026-10-25 direction-locked bot.** The kit owns
  the mass, the pickups and the whole black hole. `astraSeekPoint` walks the bot onto a comet lying
  on the floor (covering it with the hitbox is how it is caught), else onto its own nearest dust
  cloud or shard within 320px; absent at full mass, while swinging, and in the Singularity.
  Synergies, checked first: `npcAstraSingReady` (mass 100) → Q; `npcAstraFusionShot` (a body inside
  the hitbox to burn, or ≥2 player shots within 110px of it to eat) → R; `npcAstraNovaShot` (≥25
  mass, never a full bar, target inside the blast that mass would make) → E; `npcAstraCometShot`
  (no comet out, target inside 520px) → F aimed at the body. Kit-fired in `AstraKit.updateBot`:
  the caught comet is swung at once and thrown when it burns (heat ≥ 0.7) and its tangent is within
  0.2rad of the target — or after 4.5s; and the Singularity plays itself — Kneel on cooldown, Godfist
  on a kneeling target, Snap only when the bot has 15+ less health than the target, the laser
  otherwise, and after 10s it holds the aura for 3s and ends the world. It never Plays With Its
  Food. `npcAstraBusy` (black hole, finale, or swinging) keeps the rotation off every key.
  Rotation: Anti-Matter inside 650px (the photons circle wherever it aims). All four specials and
  the Singularity respect `castSkipChance`. Movement profile unchanged (zoner). Untested.
- **Memory (new test element, 2026-10-26), steps 3–5.** The kit owns the geometry: Snatch's
  release aims at the target when the 2s spin ends, and Rebirth's pivot is planted 90px off the
  target with the kit striking the moment the sweeping line lies across them. Synergies, checked
  first: `npcMemoryTraumaReady` (the Snatch beam is under 0.9s from going, the static copy still
  has ≥2 casts to replay, the recording is ending with ≥2 casts in it, or the target's Guilt is
  ≥40) → Q — every hit in the window is a wound relived every second; `npcMemorySnatchShot`
  (target inside 500px sitting on ≥2 ready non-ultimate abilities, or stunned) → E;
  `npcMemoryRepressReady` (target inside 420px) → F; `npcMemoryRebirthWorth` (passives not
  already sealed, inside 600px) → R. `npcMemoryInTrauma` lifts the skip roll off E and R.
  `npcMemoryBusy` (spinning or sweeping) keeps everything but Q off the keys. Rotation: Forget
  inside 600px to keep three shards latched. Bots carrying shards are handicapped in turn: one
  → 40% of their casts at a Memory player go 16–32° wide (`ArenaScene.scatterAim`); three →
  `memoryBlindUntil` re-rolled every 0.8s at 45%, refusing all but the click in
  `NpcOpponent.castAbility`. Movement profile: zoner 220–380px, retreat at 30%. No mastery.
  Upgrades (E–Q, 2026-10-26): Shutdown and Salt in the Wound need nothing new (the snatch already
  waits for a loaded target; the phantoms are kit-aimed with lead and land inside the Trauma
  window they open). Brain Drain turns `npcMemoryRebirthWorth`'s sealed check back on.
  Unforgettable: `npcMemoryRepressReady` is also true while a copy still has >2.5s to walk, so the
  bot records copies into copies of copies.
- **String (new test element, 2026-10-26), steps 3–5.** The kit owns the geometry: where the
  strands lie, where the puppet is walked (`botSteerGoal`: onto the nearest of the bot's spiders,
  else 40px past the nearest of its strings so the push snaps it over them, else in front of the
  bot) and the hex strand's recast, which is kit-fired (`StringKit.botHexSnap`) once the target is
  tied to it or within ~28px+body of it and the strand is ≥0.9s old. Synergies, checked first:
  `npcStringTombReady` (no tomb up, and Spider Dance ready or the target under 40%) → Q, so E
  follows and the spiders walk the four guy-lines into the cocoon; `npcStringSpiderReady` (a tomb
  up, a string tied to the target, or ≥2 strands) → E; `npcStringPuppetShot` (target inside 476px,
  not already a puppet or entombed, and spiders or ≥2 strands to walk them into) → F;
  `npcStringHexShot` (no hex out, target inside 640px) → R. Rotation: Tension Snag at the target
  inside 700px. A bot *inside* a Linen Tomb holds still (`stringTombedUntil` zeroes its velocity
  ahead of the movement switch) and spends itself cutting the silk. Movement profile: zoner
  200–360px, retreat at 30%. No mastery.
  **Upgrades (2026-10-26):** Click+ Metal Spool is kit-fired (`StringKit.botSpool`): with no metal
  string out and the target inside 700px the kit winds the bot's spool and fires it at two
  seconds, publishing `npcStringSpooling` so the rotation holds its plain throws meanwhile. E+
  Bewitched Spiders needs nothing new (the hex strand is already thrown first and E follows).
  R+ Spider Swing rides `botHexSnap`, which now goes through `recastHex` (so the bot swings in on a
  strand tied to the target) and also snaps a wall-tied strand to escape (`npcSwingAway`: bot under
  35%, target inside 220px, far end >300px from it). F+ Puppet Play: `npcStringPuppetPlay` (a live
  puppet) → E then R before anything else, each one a backfire on the puppet. Q+ Spinal Snap needs
  no reader — the web tears on everyone's casts, so the rotation already breaks it.
- **Dream (2026-10-17 sandman rework replacing the pendulum), steps 3–5.** One info object,
  `npcDream` (`DreamKit.npcAiInfo`, side-effect free), plus `dreamSeekPoint`. In the waking
  world: a sleeping target is never shot (Sandmen damage wakes it) — the bot tops the meter up
  with pillow/dagger while it is under 75 (both refuse to hurt a sleeper), then casts Delve once
  `delveReady`; `dreamSeekPoint` walks it to a sleeper with ≥45 drowsiness until it is inside
  ~120px. Awake: pillow opens on `pillowFresh` (≤10, the +34 dose), the dagger goes whenever
  it is up (more drowsiness the sleepier they are, half cooldown on a hit), Sandmen while
  `canFire`, Nightmare only as a finisher below 40% HP (out here it costs 15 sleep). In a
  dream: `shouldSurface` (<22 drowsiness left) → E out to top up and come back; Nightmare
  first when `nightmareReady` (it adds the walking stalker); a leech when none is out (the seek
  point walks it to the leech to pull it); claw up close; pistols. The kit gives the bot its
  own recoil at half the kick, tamed continuously. Movement profile unchanged (assassin
  100–240px).
  **Upgrades + mastery (2026-10-18).** Readers on `npcDream`: `featherShots` (R+: feathers in an
  awake target → Sandmen first, every round adds drowsiness), `clawFirst` (R+ in a dream: claw
  before the pistols while the victim has <2 scratches, every scratch is +3 on every hit),
  `boxSlot` (the rotation skips the key the music box is bound over). Kit-fired, offline only:
  `updateNpcAmnesia` (Click+: throws a magazine with ≥12 rounds at an awake foe inside 320px —
  never a sleeper; in a dream only with both pistol rounds loaded), `updateNpcLucid` (E+: switches
  on what the sleep left can pay for — all but Split at ≥70 or while Sleep Paralysis holds the
  meter, Spikes+Empower at ≥45, Empower at ≥28, none below), `updateNpcBox` (mastery: winds 3.5–5s
  over a sleeper — the lullaby's 4/s outpaces the 5/s burn's net — or 1.5–3s over a ≥35 drowsy
  foe). Q+ needs nothing new: the dream branch already opens on Nightmare, which now also stops the
  dream's clock. F+'s dropped leech is walked to by the existing seek point. Nightmare bots bind
  the music box over F (`NpcLoadout`).

- **Devotion (id `passion`, 2026-10-15 rework replacing the charmer), steps 3–5.**
  `doPassionAbilities` reads one kit-published bundle, `npcDevotion` (from
  `PassionKit.npcOpportunities()`), and checks it before the rotation: `ascendNow` (target
  within 34px of the bot's own row, so the chariot hits both and carries the bot onto them) →
  Q; `crucifixPoint` (the bot's own feet inside 150px — a sanctuary the player is shoved out of —
  otherwise a wall 45% of the way to them when none is standing) → F; `grenadePoint` (target in
  the bot's holy water, on its crucifix rim, or ≥50% faith) → R; `waterPoint` (the target's
  lead, unless a puddle is already there; gated on `npcDevotionWaterCharges`) → E. During the
  Ascendance wind-up `holdLineY` steers the bot vertically onto its own line so it gets picked
  up. `npcDevotionRiding` blocks casting while it is off the field. The kit chooses the bot's
  sermon charge (full when the target is pinned or ≥75% faith). Movement profile kept from
  Passion: skirmisher 150–290px.
  **Upgrades (2026-10-16):** Click+ Disarming Words, E+ Purge Sins and R+ Repentance are
  passive on the bot's own casts (its letters bless the player's shots, its puddles purge, its
  grenade leaps on its own) — nothing to decide. F+ Pocket Crucifix and Q+ Pillars of Fire
  bypass `castAbility`, so — like Conquest's economy — the kit plays them for the bot instead of
  publishing them: `updateNpcPocket` picks the cross up and raises it when the player is within
  170px while the bot stands in its aura (the sanctuary walks with it and shoves them off),
  lowers and sets it down once they are past 220px; on a sky ride `updateRide` drops a pillar on
  the player's lead 1.2s in and every 2s after. A bot holding the cross does not preach (its
  sermon cast is a no-op, matching the player's click).
  **Mastery (2026-10-17).** Pray Always is passive (the kit keeps the bot's 8s prayer clock and
  rolls its answer). Nightmare binds the Ark of the Covenant over F (Mount Crucifix and the
  pocket crucifix go with it); `doPassionAbilities` reads `npcDevotionArkSlot` and skips that
  key's synergy and rotation casts. The kit fires the Ark in `updateNpcMastery` from
  `npcArkPoint()` (side-effect free), 120–720px from the player: under 50% faith on the
  player's sightline 45% of the way (their aim at the bot is a stare), over 50% 32° off that
  line (the pull drags their aim off the bot and the dragged aim still stares). As a *victim*,
  every bot and husk averts its aim up to 16° from an enemy Ark under 50% faith and is pulled
  5°–14° toward it over — `Fighter.bendGaze`, read in `NpcOpponent`'s two aim angles and
  `Husk.jitteredAim`.

- **Life (2026-10-16 garden rework — eight new seeds), steps 3–4; movement profile untouched.**
  Rose, Nurse Lily and Cotton are gone; the bed is Sunflower (3s solar link), Nightcap (poison
  bombs), Helicopter (rotor blades), Mushroom Colony (8-way volley), Frost Lily (piercing
  chill), Flaming Sprout (5s machine gun), Lotus (orb) and Pitcher (sprinkler). The bot used to
  plant only Sunflowers; now `LifeKit.npcPlantPlan()` picks the seed *and* the spot, and
  `createPlant(…, 'npc')` reads the same plan for the seed — so the plan must stay a pure
  function of the board (no randomness), or the seed the AI aimed for and the seed that grows
  would disagree. Plan order: Helicopter between itself and a target inside 200px → Flaming
  Sprout in front of a target inside 320px → **Pitcher at the centroid of two or more of its
  attackers (synergy: watering)** → Lotus at its feet below 60% HP → the missing seed of the
  rotation; with a full bed only the situational seeds replace a plant. Other opportunities, all
  checked before the rotation: `npcLifeShieldAt` (a half-dead plant with the player on it →
  Root Shield), `npcLifeFertilize` (two plants inside the wave → Fertilize), and
  `lifeSeekPoint` (a ripe Lotus orb within 300px → a soft walk to eat it, like Gold's seek).
  Online, the human opponent's pick arrives as a `life-seed:<id>` pseudo-cast and overrides the
  plan. Steps 1–2 still owed: Life's upgrades and Reap are player-only.
- **Tempest shop upgrades (2026-10-18), step 3 extras.** All five are kit-internal and gated on
  `api.hasUpgrade('npc', slot)` (= `hasNpcUpgrade`), so a Hard+ bot plays them for free; three
  new synergies are published by the kit and checked before the rotation. `cloudShot('npc')` →
  `npcTempestCloudShot`: airborne with a foe within 120px and no cloud of its own up → E (the
  hop drops the E+ thundercloud on them). `cycloneReady('npc')` → `npcTempestCycloneReady`: on
  its flight schedule with no current within 80px (and none offered within 480) → F makes an F+
  Cyclone. `floatPoint('npc')` → `tempestFloatPoint`: airborne with R+ → a soft steer over the
  nearest live front (shares the current-point movement override), and while hovering
  `canFrontSlam` only offers the slam if a foe is inside that front. Q+ needs no bot logic (the
  dive/crash it already plays triggers the Herald), but `currentSeek`/`cycloneReady` ignore the
  flight schedule while any Herald weather is live, because every launch is 1.4× then.
- **Paint (2026-10-18 Chalk → Paint rework, id still `chalk`), steps 3–4.** Canvases are filled
  from templates (`npcBrushTemplate` — bar / dart / plain, once per match; `npcStillTemplate` — a
  90px hollow ring for the biggest hitbox), coloured when the bot owns the Click+/F+ upgrade. The
  floor is painted by the phantom cursor in `PaintKit.advanceCursor`: orange is circled over the
  player's feet — a full 1.15-lap loop when it owns E+, which is how the Paint Bucket synergy is
  executed — walls are swept across the bot→player line (R+ colour from `npcWallPaint`: green
  under 50% HP, else red), and the Masterpiece goes blue under itself, red under the player, green
  under itself again when hurt. Synergy fields checked first in `doChalkAbilities`:
  `npcPaintTargetStilled` (the player is the bot's Still Life → orange under the big slowed
  target) and `npcPaintShotsIncoming` (≥2 hostile shots inbound → a wall). Yin-Yang is cast by the
  kit on its own clock (`updateNpcYinYang`, when ≥2 of the player's bars are cooling) and bound
  over R in `NpcLoadout`; the bot scribbles black over the player's F/Q/E cards, then white on
  its own tray.

- **Ice / Air / Crystal masteries (2026-10-18), step 2 + step 4 only.** Ice's bindable is now
  **Curling Bomb** (`curling-bomb`, Curling Stone and Icicle Impale deleted; old binds migrate in
  `PlayerData.getMasteryBinds`). Nightmare binds it over R; `npcIceBombSlot` makes `doIceAbilities`
  skip Crackshot (and Piton/Frozen Solid if rebound; Block Up and Skate are gone — see the 2026-12-20 Ice rework below). The bomb is kit-fired in `IceKit.updateNpcBomb`
  (player 140–420px away, no own bomb out). Synergy `npcIceBombAim` (`IceKit.npcBombShotAim`: an
  own bomb on the line to the player, 35° cone, player beyond it) is checked first — the spike
  lights the wick and sends the bomb on into them, or steers a lit one back. Air's bindable is now
  **Weather Cycle** (`weather-cycle`, Winds of Change deleted); Nightmare binds it over F and
  `npcAirWeatherSlot` skips Sky Grapple (R/Q if rebound). It is kit-fired in
  `AirKit.updateNpcWeather` inside 320px; the kit records the bot's own `do*` casts for 5s and
  replays them re-aimed at the player's live position. Crystal Shredder now grabs: a blade that
  bites a fighter while the disc is moving carries them at the hub (through the owner's portals)
  until it lands; a carried npc is `isLocked` (`crystalKit.isCarried`). Nightmare's bind moved
  from F to **Q** so the bot keeps its portals; `npcCrystalShredderSlot` skips Trick of the Light.
  Kit-fired in `CrystalKit.updateNpcShredder` with the synergy inside `npcShredderAim`: if an own
  gate stands 20–260px beyond the player on the same line (14°), the throw is aimed at the gate so
  the blades catch the player on the way and come out of the other gate with them.

## Gotchas (learned the hard way — read before each batch)

- **The reaction tick shrinks per-frame random gates ~10×.** Old routines rolled
  `Math.random() < p` at 60hz; they now roll it every ~110–420ms. When rewriting a
  routine, retune probabilities upward (or replace them with state-driven conditions,
  which is the point of the rewrite).
- **Retreat silences old guards.** Checks like
  `this.aiState === 'attack' || this.aiState === 'chase'` were always-true with two
  states; during the new retreat window they're false, so those abilities go quiet.
  Fine for a disengage read, wrong for kiting zoners — decide per element.
- **Mastery cooldown seeding**: kit-owned mastery ability timers need
  `lastCastAt = -COOLDOWN` style seeding or the bot's first cast silently waits out a
  full cooldown.
- **Silence corner-bug post-mortem** (the shape of bug to avoid): `isInvisible` was
  `inFog || stealth > 0` (since 2026-10-15 it is `stealth >= 20`), and the old npc slink (`!invis && stealth < 35` → full-speed
  seek to a static wall point) flip-flopped against doAI's chase at the fog line every
  frame. The cure was *commitment* (a `npcFogFarming` hysteresis flag that only a full
  meter clears) plus arrival damping. Any kit steering that can disagree with doAI
  about the body needs the same shape: one owner at a time, hysteresis on the
  handover, damped arrivals.
- **NpcAiState reads must be side-effect-free.** Getters must not consume charges or pacing
  gates. (Dream's old `npcDreamMayCatch` was the one exception; it went with the 2026-10-17
  rework.)
- **`hasNpcUpgrade` semantics**: empty outside online matches and Hard+ solo 1v1 — do
  not re-add `isOnline` gates to anything downstream of it.

## Math (element id `magic`) — rebuilt 2026-11-23

Magic was replaced by Math (`MathKit`). `doMagicAbilities` reads only the kit's published fields:

- `npcMathVolleyAim` — the pillar ring has closed on the target: throw the volley through that point (checked first, and not gated by `castSkipChance` — it is the bot's click).
- `npcMathDeriveHits` — target stands on the graph: Derivitize's bombs land on them.
- `npcMathRateCovers` / `npcMathRateActive` — target is under the graph: Rate of Pain.
- `npcMathIntegrateCovers` / `npcMathDeriveCovers` — a rewrite would put the graph over a target that is not under it (set-up before Rate of Pain, rescue during it).
- `npcMathHoldVolley` — a volley now would shove the target out of burning ground: wait for the clump to come round (also gates `npcMathVolleyAim`).
- `npcMathTangentHits` (E+) — the next curve passes close enough for its tangent to reach them. `npcMathDeriveHits` allows for critical points (F+).
- Integration by parts (mastery) and the Extra Credit race (Q+) are pressed by the kit itself: `updateBot` / `npcPartsSpot`, and `raceAt` in `updateExam`.
- `npcMathPillars`, `npcMathExamRunning`, `npcMathBusy` (42's cutscene).

The kit, not the AI, does the bot's sums (`BOT_SOLVE_MS` + slack from `castSkipChance`) and creeps its "cursor" after the target.

## Emotion (element id `conquest`) — rebuilt 2026-11-25

Conquest was replaced by Emotion (`EmotionKit`). The army is board state the AI routine has no view
of, so **the kit plays it** (`EmotionKit.updateBot`): every soldier without a quarry is sent at
whoever is nearest it (the bot's "drag", every 0.9s + slack from `castSkipChance`), and the grand
standard is slammed when a target is inside 60% of the blast (92% after 2.5s held, or at 20% HP,
or just before the 10s runs out). `doEmotionAbilities` reads only published fields:

- `npcEmotionStance` — holding the standard: cast nothing, walk straight at the target.
- `npcEmotionBusy` — winding up or charging: every cast would be refused (and refunded).
- `npcEmotionRallyCount` — troops → Maximum Nationalism (2+ soldiers within the rally ring, or the target under 200px).
- `npcEmotionEcstasyCount` — troops → Euphoria (2+ soldiers would turn ecstatic; the charge is aimed at the target but cast for the army).
- `npcEmotionDepressEdge` — health lead → Depress (the damage amp only exists while the bot is the healthier one).
- `npcEmotionTroops` — Rile while fewer than six are standing.

Gotcha: soldiers are `TroopBody` fighters in `enemies` (npc-owned) / `player.bodySections`
(player-owned), so a bot fighting Emotion hits them with whatever it throws at the player — but
nothing tells it to *aim* at them. No mastery yet.

**Upgrades (2026-12-29), all played kit-side:**
- Click+ — `botSpecials`: one order every 1.8s + slack, to one kind of soldier, only where its special would do something (knight in contact, Barbarian with room to throw, paladin with somebody hurt beside it).
- Depress → meteors: a mage calls them on a crying (slowed) target from anywhere in reach, otherwise only up close.
- R+ — `npcEmotionDepressEdge` is also true when the target has a summon or teammate to turn on. A bot that is *itself* in Total Despair goes for its own side through `npcDespairTarget()` in ArenaScene's `npcTarget` chain.
- F+ — `npcEmotionEcstasyCount` counts a soldier under half health twice, so the bot charges to save them.
- Q+ — `botPicks`: paladins and a Barbarian when losing, paladin + mage + Barbarian for an army without a paladin, otherwise two mages and an archer.

- **Air — the assassin (2026-11-25, replaces the wind dancer; Weather Cycle and every `airTornado*` /
  `airWindDodge` / `npcAirWeatherSlot` / `npcAirGustRecall` field above are gone).** Stealth (0–100,
  banked in the kit's own clouds) is the fuel for everything, so the kit does three things the cast
  list cannot: `AirKit.updateBot` turns a bot with under 60 stealth toward its nearest cloud when the
  target is more than 230px off (it keeps the AI's speed, only the heading changes) and throws the
  0.5s jab flurry after a stab; `openRing` schedules the Combo's two timed presses (lands 90% of the
  time minus 70% of `castSkipChance`); `beyGoal` steers the Tornado Blade — to an own dagger field
  within 260px first, then at the target. `doAirAbilities` reads only published fields:

  - `npcAirBusy` — lunging, spinning or levitating: cast nothing.
  - `npcAirPierceReach` — how far a stab thrown now reaches (lunge from stealth + 62px of knife).
  - `npcAirBackstab` / `npcAirTargetWinded` — Knock → stab (in the blind spot, or they cannot turn): stab first.
  - `npcAirFieldLive` — Combo's dagger field → Tornado Blade (the Blade collects the knives).
  - `npcAirBigStab` — clouds → stab (over 50 stealth and in reach).
  - `npcAirCoverPays` — cloud → Cloud Cover (in a cloud, cloak off, under 60 stealth: doubled gain).
  - `npcAirComboLive` — a ring is up: F is the kit's.

  Gotchas: a cloaked player sets `targetInvisible`; a bot is `isLocked` while `airKit.locksNpc()`
  (shoved by Knock, lunging, or spinning). Winded bots do not know to stand still — they run the
  gauge dry and crawl, which is the intended read of the debuff. No mastery, upgrades or element perks yet.

## Subterfuge — reworked 2026-11-25 (stationary crew, money bars, Hijack)

Recruits stand where they are hired (max 3), so the bot only hires with the player inside 480px.
Synergies, all published or driven kit-side in `SubterfugeKit`:

- **Bribe → promotion / retention** — `NpcAiState.subBribeAim` (`getNpcBribeAim`): an own recruit below
  level 3 when the bot owns F+, or any recruit under 25% loyalty. `doSubterfugeAbilities` checks it first.
- **Payroll room** — `subCanRecruit` (`getNpcCanRecruit`): money ≥ 1 and fewer than 3 on the payroll.
- **Money bars** have no key, so the bot cannot `castAbility` them: `_tickNpcBrain` (600ms tick, never for
  a `netGhost`) buys them only when their setup exists — air strike with ≥ 2 daggers planted (and
  `doNpcCutter` refuses to recall while a strike is inbound), Thug reload with > 2s of reload left, Savior
  under 35% HP, the helicopter to drop an out-of-range Enforcer beside the player, Laundering only at
  range, Luxury Rounds when nearly dry, Full Set with blades already out.
- **Heist** (Q, 2026-12-29) — `subCanHeist` (`getNpcCanHeist`): charged, and no safe of its own standing. While one stands,
  `subHeistAim` is where to shoot it and Spray goes there about half the time (the crew does it unasked). `subLootAt` is the
  nearest bundle there is room for: `kitSteer` walks it over. With Q+, `_tickNpcBrain` pays into the pool while the ultimate charges.
- **Bullets travel** since 2026-12-29: Spray and Thugs fire rounds at 1500 px/s (`SubterfugeGuns.ts`) that stop at the first body.
- **Not played:** Hijack. Bots do not cast mastery abilities and cannot drive; `NpcLoadout` has no
  Subterfuge row. Online replicas replay rides through `replayNet` (`subx-ride*`).

## Technology — reworked 2026-11-25 (critters, Zip Bomb, command console, Glitch Abuse)

Synergies, all published by `TechnologyKit` and checked first in `doTechnologyAbilities`:

- `npcTechBanLive` (`npcBanLive`) — target under 15% HP and the console closed: Q is the finisher.
- `npcTechZipAdrift` (`npcZipAdrift`) — Zip Bomb → Web Drag: the bot's file is in flight and nothing is
  hauling it. While the bot's drag is up, `updateZips` steers the file at the target at 400 px/s (the
  bot's version of carrying it with the mouse).
- `npcTechTargetPinned` (`npcTargetPinned`) — jail / restart stun / lag freeze → Zip Bomb.
- `npcTechConsoleOpen` — the console is already up; never spend a second charge on it.

The console has no keys, so the bot cannot `castAbility` its commands: `botAdminPick` (kit-side, one
pick every 650–1100ms, never online) runs ban → invincible (under 30% HP, fresh bar) → fling (inside
130px) → give → jail → kill → speed → invis, and closes the console when nothing is affordable.
**As a victim** a bot swats virus critters 4.5–7.5s after they land and Ransomware after 8.5–11.5s
(`Bug.autoClearAt`), and takes the Zip Bomb's restart half the time (`botRestartAt`).
**Not played:** Glitch Abuse (mastery passive, player-only) and Q+ Admin Abuse (bots own no upgrades offline).

## Snow — new element 2026-12-02 (registered kit, `SnowKit.bot()`)

Synergies, each read owner-side by the kit (side-effect-free) and checked before the rotation:
- **Pile → Shovel** — `npcSnowShovelAim()`: empty-handed, E at a pile in reach scoops it; carrying, E is
  thrown at the target once it is inside the cone's reach (`npcSnowCarryTarget()` walks it there), or
  at the target anyway just before the pile would spill.
- **Wet snow → Snow Machine** — same read: a dark machine within cone range is also a scoop target.
- **Slows → Frost's Bite** — `npcSnowBiteWorth(target)`: combined Snow slow ≥ 15% or chill ≥ 30.
- **Snow Machine → Blizzard** — F on the target when no own machine already covers them (crawling builds chill).
- **Snowblow → piles** — the ride drops piles where it circles; the scoop read picks them up later.
  While riding, `locksNpc` holds the bot and the kit drives the npc body toward its target.
- Movement nudge: `npcSnowPileToFetch()` walks to a pile near both us and the target.

Not runtime-tested.

## Space — new element 2026-12-02 (registered kit, `SpaceKit.bot()`)

Synergies, each read owner-side by the kit (side-effect-free) and checked before the rotation:
- **Swap → recast** — `npcSpaceSwapWorth(target)`: the cluster has stunned the target (or dragged it within
  80px) and we are 110px+ from it — R again teleports onto them.
- **Swap → Slice** — `npcSpaceClusterAt(target)`: drop the cluster a third of the way toward the
  target so it hauls them into melee; Q fires once they are inside 75% of the circle.
- **Walls → Blitz** — `npcSpaceBlitzAim(target)`: ray-marches toward (and ±0.25/0.5 rad around) the target
  for the arena edge, a live Constrict seam or a Swap square; dashes only if the wall stops us next to the
  target with ≥ 35% of the eruption's power left. Blitz holds the bot (`locksNpc`); the kit drives the body.
- **Constrict → squeeze** — `npcSpaceCutLine(target)`: a seam 45px past the target, square to us, so they
  are cut and shoved back toward us. The bot sets `pressAt` (the drag start) itself before casting E.
- 2027-01-01, Reformation, upgrades and mastery: **solid things → Reformation** (a small world is walls all round, so it is cast
  with Blitz ready or under half health, and Shatter goes on for it; `SpaceWorld.bot` runs the effects and throws the outside
  cubes at the wall the target is near); **cut space → rest** (`npcSpaceRefuge`: mastered and hurt, or with nothing to press,
  it steps into its own cut, two deep if it can); **surfaces → Thousand Paths** (`npcSpacePathsWorth`, 3 or more); a Kugel
  Blitz is stopped after 3, or once it carries the bot off

Not runtime-tested.

## Festivity (id `joviality`) — reworked 2027-01-01 (registered kit, `JovialityKit.bot()`)

Synergies, each read owner-side by the kit (side-effect-free) and checked before the rotation:
- **Ornament colour** — `npcJovOrnamentPlan(dist)`: red at the enemy; green into ourselves when missing 14+ HP; never green at
  the enemy without a refund (a stale green is thrown away from them). One throw per 190ms.
- **Refunds (Click+) → colour** — the same plan: a green we have no use for is thrown at the enemy at once while a slot will
  undo it (greens already in the air count against the slots), so the next red comes sooner.
- **Wrap → shots, and → everything** — `npcJovWrapAim(target)`: at a shot on its way in (each becomes a gift, i.e. a present),
  else at a lead on somebody within 360px.
- **Wrap → Space (F+)** — walks to a boxed enemy, picks them up, and throws them at the nearest wall.
- **Gift → tree → presents** — `npcJovGiftSpot` lays gifts where they are walking; `npcJovTreeWorth()` casts Q at 3 banked
  (1 with Q+); `npcJovPresentToFetch()` walks them up, golden first. With R+ it gives Haste, Cheer and Vigor, premium while healthy.
- **Boosts → cane (mastery)** — `npcJovPierceWorth(target)`: worth 32+, or they hold 3+ boosts, or it finishes them.
- **Wishlist** — `npcJovWishWorth()`: written down after 2s unhit; picks an element with a real damage or armour boost.
- Facing a Festivity *player*, any bot strolls to a gift through `npcObjective()` in ~0.9s spells, after a delay, and hits the
  paper when it is boxed. Never forced on a person.

Checked by `.verify-festivity.mjs bot,gift`; not played by hand.

## Leather — new element 2026-12-02 (registered kit, `LeatherKit.bot()`)

Synergies, each read owner-side by the kit and checked before the rotation:
- **Lasso → Yank → Brand** — `npcYankWorth(target)`: the lasso holds them, Brand is ready, they are unbranded
  and out of the iron's 82px reach → R again hauls them in; Brand fires on the next tick.
- **Lasso → Yank before it snaps** — the same read also spends a rope under 25% tightness on a haul.
- **Brand → Steed** — Q only on a branded target inside 380px (the rifle does 75 instead of 30); while riding
  the kit drives the body through the target and fires the rifle, waiting for a brand when time allows.
- **Brand → Barrel Whip quick reload** — the kit's reload tick presses the band for the bot, hit chance
  0.3 + 0.15 × level, decided when the dial opens.
- **Brand → fire / rope burn** — Barrel Whip and Lasso are pressed first on a branded target.
- **Whip crack** — the bot holds ~150px (85% of the whip) so the lash lands with the edge.

Not runtime-tested.

## Passion (id `romance`) — new element 2026-12-02 (registered kit, `RomanceKit.bot()`)

Synergies, each read owner-side by the kit (`tier(f)`, `canMakeout`, `npcSwoonReady`, `dateTarget`) and checked
before the rotation:
- **Vulnerable → Make-out swoon** — `npcSwoonReady(target)`: tier 2+, under 15% and in the dash → F first (a kill).
- **Vulnerable → Make-out** — F at tier 2+ whenever `canMakeout` (the cast does not exist below that).
- **Vulnerable → Shoot Your Shot** — Q at tier 2+ (the date's blow is +20% per tier). In the date the bot answers
  right with chance 0.3 + 0.13 × level, after 1.5–4s.
- **Vulnerable → Smooch / Chocolates** — both scale with the tier: E inside the dash at tier 1+, R on the
  150–270px landing ring at tier 1+ or right after a throw (the fling lands them on that ring).
- **Love Bite** — pays for hitting the centre; the bot aims at the centre and holds ~220px.

Not runtime-tested.

## Stone — new element 2026-12-02 (registered kit, `StoneKit.bot()`)

Synergies, each read owner-side by the kit (side-effect-free) and checked before the rotation:
- **Runestones → Call of the Ancients** — `npcCallWorth(target)`: ≥2 runestones, two within a bolt's reach
  of the target (or one plus ≥0.8 total charge).
- **Runestone → Awaken** — `npcAwakenWorth(target)`: the target, or a doll of theirs, inside a rune's spikes.
- **Voodoo Pin → Summon Rune** — `npcDollSpot(target)`: a rune is planted on the doll (the impale hurts it,
  and the rune then sits by it for Awaken). R is thrown whenever the target has no doll.
- **Sailing Stone → runestone ram** — `npcRamAim(target)`: a rune in the wave's reach lined up on the target
  is clicked so it lurches into them.
- Out of rune range, E plants a stone between bot and target to soak their shots (charge).

Not runtime-tested.

## Friction — new element 2026-12-02 (registered kit, `FrictionKit.bot()`)

Synergies, each read owner-side by the kit (side-effect-free) and checked before the rotation:
- **Build-up → loop blast** — `npcLoopSteer(target)`: within 260px the bot skates a ring round the target
  (always the same way round) so its scratch closes on them.
- **Spark Slide → re-dash** — `npcSlideThrough(target)`: slide only with the target inside the dash's reach,
  so it passes through and chains.
- **Wall Grind → corner burst** — `npcGrindAim(target)`: near a wall, grind toward the corner whose burst (or
  whose stretch of wall) covers the target.
- **Spark Dance → cooldown refund** — `npcDanceWorth(target)`: dance with the target inside the spray.
- **Spark Dance ×2 → flip** — `npcFlipWorth(target)`: the second charge inside the combo window, target ahead.
- **Final Fault → ride + barrage** — `npcFaultSpot()`: with a live fault and a dance charge, steer onto the
  line and dance off it.

Not runtime-tested.

## Slime (id `goo`) — new element 2026-12-02 (registered kit, `GooKit.bot()`)

Synergies, each read owner-side by the kit (side-effect-free) and checked before the rotation:
- **Snack → mark** — no mark yet and ≥2 slimes home: E at the target; every launch then homes in.
- **Snack → mutation** — `npcFeedSpot()`: an unmutated slime sitting out in the field (still a while
  left) within treat range; fed once a mark is up.
- **Sticky → Slammy** — the bot reorders its own queue each tick: Stocky first while hostile shots are
  in the air, Slammy first on a slowed target (Frosty shatter), Sticky first on a fresh one.
- **Slide → recall** — `npcSlideAim()`: a slide line that runs over ≥2 of its slimes out in the field
  (they come home and catch the rider's mutation). Low and crowded, it slides away on the trail instead.
- Shield under 60% HP, or Slammy next in line and the target close (the shield's stun slam).
  While sliding, `locksNpc` holds the bot and the kit drives the npc body.

- Upgrades (2026-12-31): `npcTidyShelf()` swaps worn-out slimes for rested ones off the bench, and lays a mutated
  slime in the Nursery until it evolves. `npcWantsLayer()` stacks Layer Cake. Swallow is wound up in the open
  (`startCharge`), then thrown; the rest of the queue follows it in. `.verify-slime.mjs bot` counts each of them.

## Silence (id `mute`) — new element 2026-12-03 (registered kit, `SilenceKit.bot()`)

Synergies, each read owner-side by the kit (side-effect-free) and checked before the rotation:
- **Marks → Deadly Focus detonation** — `npcFocusWorth(target)`: two or three marks up (hollow plus,
  silence, aura), or one with ≥12 aura stacks.
- **Sanctuary → silence → detonation** — `npcSanctuaryWorth(target)`: the target within 75% of the circle
  of the bot's feet (it lands where the bot stands).
- **Hollow Point / Muffle slices → knife** — `npcWantsKnife(target)`: a red plus or ≥4 slices on them, so
  the bot closes in and the click becomes the doubled stab that bursts the slices.
- **Execution → bleeding → bullets** — while the target bleeds, the bot backs off and shoots.
- Muffle: dash + execution inside 140px, the barrage from range. The execution rings are answered with a
  per-difficulty chance (45%–95%).

Not runtime-tested.

## Alcohol (id `alcohol`) — new element 2026-12-04 (registered kit, `AlcoholKit.bot()`)

Synergies, each read owner-side by the kit (side-effect-free) and checked before the rotation:
- **Flask puddles → Molotov** — `npcIgnitePoint(target)`: an own unlit puddle under/beside the target;
  the Molotov lands between it and the target so the fire spreads through the alcohol.
- **Drunk → High on Life + Drunken Rage** — brews while under 60 drunkenness (and through a rage, which
  stretches it), rages only at ≥55 drunkenness with the target inside 300px.
- **Own flask → self-drunk** — inside 110px the flask lands between the two, catching both.
- **Till Death** — toasted only when it evens a losing fight (bot <70 HP, target >140), then it presses.

Not runtime-tested.

## Miracle (id `miracle`) — new element 2026-12-04 (registered kit, `MiracleKit.bot()`)

Synergies, each read owner-side by the kit (side-effect-free) and checked before the rotation:
- **Enemy shots → Undeniable Fortune** — `npcBlessable()`: player shots already inside the burst; the bot
  bursts so they glow and can rebound off a wall. The burst does no damage, so it is never cast otherwise;
  the bot holds mid range (~280px) and does its damage with lightning, Combustion, rebounds and Hail Mary.
- **Enemy shots → Quantum Tunnel** — `npcTunnelPoint()`: shots closing in (120–300px, flying at it); the
  tunnel goes sideways to their summed heading (toward mid-arena) so the aura lies across their lane.
- **Combustion → Never Twice** — `npcShatterPoint()`: the spot its burst-apart target recombines on; the
  lightning is aimed there so it lands as the pieces come back.
- **Combustion needs quiet** — cast the moment `canCombust('npc')` (3s untouched) with the target in 560px.
- **Hail Mary** — only at ≤50 HP, when the target is ≤90 HP (the 80 beam can finish it) or the bot ≤25 HP.

Not runtime-tested.

## Debt (id `debt`) — new element 2026-12-04 (registered kit, `DebtKit.bot()`)

The tab (`debtOf('npc', target)`) is the resource every synergy reads; checked before the rotation:
- **Cycle of Debt grows the tab** — braces when `npcIncomingShots()` sees a shot closing (260px) or the target
  is in melee (<110px); the first answer adds 15%. It holds still while braced.
- **Debt → Loan Shark** — the kick scales with the tab, so the claw waits for ≥45 owed and a target inside reach.
- **Debt → Hessians** — `hessianTier('npc')`: casts at the tank tier (150), the helicopter (60) only when below
  half health, hitmen only to harass at range on a near-empty tab.
- **Debt → Death and Taxes** — at ≥70 owed; then it walks in (their hits can't hurt it) and shoots the tab down.
- **Bolt** — the bot works its bolt automatically (`BOT_BOLT_MS` by difficulty, 950→470ms).

Not runtime-tested.

## Amber (id `amber`) — new element 2026-12-04 (registered kit, `AmberKit.bot()`)

Runes in the sack (`runesOf('npc')`) are the resource; checked before the rotation:
- **Digsite → runes** — with fewer than 3 runes and the target not close (>220px, or the bot above 65% health)
  it walks to `nearestReadySite('npc')`; standing at one (`siteAt('npc')`) it brushes every `BOT_STROKE_MS`
  (520→260ms by difficulty) until it has 4.
- **Ponder → Summon** — Ponder does not spend runes and Terror's damage buff carries onto the dinosaurs, so
  with ≥2 runes including Terror or Rushing, and Summon ready, it ponders first; Summon goes at ≥3 runes, or
  ≥1 while pondering / the target is under 35%. Spiked-only Ponder is a defensive cast below half health.
- **Swing → Sling** — the bot whirls the sling (`BOT_SPIN_RATE`) and lets go at `BOT_RELEASE_AT` charge
  (0.3→0.85 by difficulty), or after 1.6s.
- **Moskeeters heal** — thrown inside 420px when hurt (<80%) or when the target is close, so the drink comes home.
- **King Rune** — cast as soon as it is charged.

Not runtime-tested.

## Nature (id `nature`) — new element 2026-12-04 (registered kit, `NatureKit.bot()`)

The grass coverage (`photoPower()`, `grassAt`) and the herd are the resources; checked before the rotation:
- **Thorn Prod → stampede** — a calm own cow within 200px of the target (`stampedeCow('npc', target)`) gets a thorn
  grown under it first, so it charges through the target.
- **Grass → Thorn Prod** — otherwise thorns go on the target inside 460px (they are doubled on grass).
- **Grass → Photosynthesis** — below 35% health always; below 75% only once coverage power is ≥ 0.55.
- **Grass → Consumerism** — cows while under 4 of them, if there is ≥15% grass (or fewer than 2 cows) and the
  earth is not scalded.
- **Consumerism → Predation** — a wolf (cap 2) once there are ≥2 cows, or the target is within 260px.
- **Natural Apocalypse** — it scalds the grass, so it goes when the field is thin (power < 0.4 or already
  scalded) or the target is under 40%, inside 520px.

Not runtime-tested.

## Spore (id `spore`) — new element 2026-12-05 (registered kit, `SporeKit.bot()`)

The drone is the resource; F and Q end the moment it dies. Checked before the rotation:
- **Drone found → Shell Game** — `shellWanted('npc')`: the drone was hurt in the last 1.2s or an enemy is within
  200px of it (and no decoys are out). The scatter runs the real drone to the far side of the field (`farFrom`).
- **Shell Game → Decompose / Shroom in a Sporefield** — F (below 80%) and Q (below 60%, or the target is >320px off)
  only while `droneHidden('npc')` (planted, unhurt 3s, no enemy within 260px). With E ready, E goes first and the
  payoff is queued (`Side.combo`, 1.4s).
- **Chase → Loaded Spore** — `mineSpot('npc')`: the target is 50–240px away and closing at >50px/s; drop the mine
  under the bot's feet (none of its own within 70px).
- The bot's drone itself is steered in `update` (`tickNpcDroneBrain`), not `bot()`, so it still runs while the bot
  is rooted in Q: a stamped-on drone with E on cooldown runs for it.

**Enemy bots vs a Spore player** (`SporeKit.npcObjective` + `tickHunter`): they never read the drone's position.
Suspects are drones seen scuttling inside sight (200 + 45·level px), planted drones walked within notice range
(46 + 10·level px), and phantom spots (7→3 by level). Picks are weighted random; Expert/Nightmare weight the real
drone ×5 after watching it planted 5.5s / 3s (its breathing). Shroomed: half sight, 0.6× notice, no tell. They hunt
always during Q; during Decompose in 5s-hunt / 3s-fight spells while above 30% health.

Not runtime-tested.

## Void (id `void`) — remade as a tower defence 2026-12-31 (registered kit, `VoidKit.bot()`)

- **Goop → Awaken:** with the remnant for a fish it walks to `post` (fanned out between crystal and enemy) and calls it. `fishWanted` picks: cheap ones first or when shots crowd it, the dearest every fourth, a nurse under 60% health.
- **Shots → remnant → fish:** `shotNear` cuts the shots in reach; with a thin shoal it stands by the crystal, and Age of Destruction may not spend what the next fish needs.
- **Shoal → Primordial Sea:** `seaWanted`: only with 60 damage of fish on the field.
- **Sea, or a chase → Void Cloak;** **Cloak → Vacuum Fill:** `vacuumWanted`, when it would catch someone who is not already close.
- **Held → Inner Decay and the stream:** otherwise it stands right inside its enemy, where decay fills. The mouth's aim turns at 2.6 rad/s.
- **Its four sigils:** the default four, or with Void Market a cheap one, two mid ones and one to save for (`sigilsOf`).

**Enemy bots vs a Void player** (`VoidKit.npcObjective`): the crystal from just outside the goop (brawlers walk in); in the sea, the nearest fish; held by the mouth, the Void's body, which is what hurts the tentacles.

Run `.verify-voidkit.mjs bot` and `botup`.

## Corrosion (id `corrosion`) — new element 2026-12-06 (registered kit, `CorrosionKit.bot()`)

Synergies, all read owner-side by the kit:
- **Rusted Bar** — `npcBestSlot`: the bot selects the target's most-cast E/R/F/Q (counted off `Fighter`'s `'cast'` event).
- **Rust → Misfire** — `npcMisfireWorth`: once the selected ability carries Lockdown (or Destroy with mines near the target, or Drain with charge to take), Misfire forces the target to use it.
- **Minefield → Destroy** — `npcRustPick`: mines near the target → Destroy (their own casts blow the mines); shields → Purify; selected Q → Drain; else Lockdown/Breaker.
- **Minefield → Mount** — `npcMountReady`: Mount once 3+ mines are out (the whirlpool drags them round with the victim) or Minefield is far off.
- **Wild Current → anchor** — `npcCurrentPath`: the current is drawn from behind the anchor through the target, kicking the anchor into them.
- **Anchored fling** — the bot runs in and stops at ~115px, so the anchor's stop-fling carries on into the target.

**Enemy bots vs a Corrosion player** (`CorrosionKit.npcObjective`): after Mount the bot walks to its nearest ability plate until all are picked up; `locksNpc` holds it while whirled.

## Eclipse (id `eclipse`) — new element 2026-12-06 (registered kit, `EclipseKit.bot()`)

Synergies, all read owner-side by the kit:
- **Marks → combos** — `npcPlan` picks a combo per series of marks (blue flame when hurt, blood moon vs a hasted target, solar when Mask of Light is up/ready, else chill); `npcWantForm` swaps to the form whose mark the plan still needs (sun first: they take 5 hits).
- **Sunburnt → claymore** — `npcWantForm` returns moon while the target is sunburnt, so the big cleaves land as true damage.
- **Mask of Light → solar** — the bot masks before a solar blast (2+ sun marks) so the burn scorches; with one mask on it swaps and wears the other (125 hp pool, both bonuses).
- **Barrage swap finale** — in `tickBarrage` the bot swaps once at stage 1, then ends on `npcFinaleForm` (sun icy stab vs a runner, moon exploding slam + cracks up close).
- **Path of Flame → slam** — `tickMove` swaps to moon when the dash reaches the target; **Moonleap → flurry** when the target walks up during the charge.
- **Penumbra** — knight when below 50% hp, four-armed otherwise; Bloodmoon when the target is under 35%, Frostsun when the bot is.

`locksNpc` holds the bot while the kit drives the body (Barrage, dash, leap, flurry).

## Copper (id `copper`) — new element 2026-12-06 (registered kit, `CopperKit.bot()`)

Synergies, all read owner-side by the kit:
- **Pylon → Chain** — `npcPylonSpot` mirrors the nearest pylon across the target so the new wire runs through them; `npcChainHits` fires E when a link of the wiring already crosses them.
- **Pylon → Pulse** — `npcPulseAim` finds an aim whose wave launches a pylon along a line through the target (target beyond the pylon); failing that, a direct hit that stuns them and arcs the nearest pylon at them.
- **Pylon → Short Circuit / Overload** — `npcPylonsNear` counts pylons in blast range: F at 1+, Q at 2+ (or 1+ with 4+ on the field).
- **Chain → landing** — with a wire already across them, the next pylon is dropped on their head.
- Six pylons a side (`MAX_PYLONS`); at the limit it only plants to bring the field to where they are. Middle distance (150–320px).

Upgrades and mastery (2026-12-31):
- **Pylon → Cross-chain** — `npcPylonSpot` mirrors the *last* pylon placed, so the newest wire crosses the others on the target.
- **Chain → Restart** — `npcRestartNow` keeps Short Circuit for the last 0.7s of a Chain that is still biting.
- **Pylon → Electromagnet** — `npcMagnetAim`: the wave goes at the target when it would spread 2+ pylons round them.
- **Super-static** — `npcFieldSpot` plants in a field beside them; `npcChargeSpot` walks the mastered robot into its own field while cooldowns are running and it is over 45% health.
- **Pylon → Living Spark** — `npcSparkReady` (3+ pylons, one within 320px of them), then `botStrike` watches the beam every frame and strikes after a short delay, so a fast beam makes it miss.

## Glass (id `glass`) — new element 2026-12-06 (registered kit, `GlassKit.bot()`)

Synergies, all read owner-side by the kit:
- **Forge → Glorious Purpose** — `npcPurposeReady`: the rush only goes with 2+ weapons on the rack (1 when the target is under 35%).
- **Temper → Glorious Purpose** — `npcWantsTemper`: tempers when the rush is next (or under 60% hp with <15 tempered), so the tempered layer soaks the rush's vulnerability.
- **Defenestrate → everything** — `npcThrowLine` (target inside dash reach): throws first, and holds Q until the throw is spent or the target already carries shards.
- **Glorious Purpose → orbit / burst** — during the rush the bot closes to 40px and swings when `npcSwingReach` (the next weapon's reach) covers the target.
- While the target is out through the wall the bot walks to the landing spot and forges.

`locksNpc` holds the bot while it dashes or is being thrown.

## Atom (id `atom`) — new element 2026-12-06 (registered kit, `AtomKit.bot()`)

Synergies, all read owner-side by the kit:
- **Size → electrons** — `npcWantSize`: grows to 1.4× with 4+ electrons inside 160px (harder hits, tight orbit), shrinks to 0.6× when under 35% hp or past 320px.
- **Chaos → Chaos** — `npcClashAim`: fires E at an atom already within 120px of the target, so the live atom clashes there for the big blast.
- **Chaos → Fluorine Drain** — `npcDrainAim`: picks the aim whose cone holds the most atoms with electrons (+1 for the target); drains at 2+, or 1+ with under 3 electrons in orbit.
- **Chaos → Bondsmith** — `npcBondReady`: bonds an atom in reach with 2+ electrons when the target is inside the swing (BOND_R + 140).
- **Electrons → close range** — with 3+ electrons the bot walks in to orbit distance; otherwise it holds 150–300px.
- **Intrusion** — cast when the target is in reach with >20 hp; inside, `botInside` chases electrons / bare atoms and throws at the atom with the most neighbours (chain) or when the stash reaches 4.

`locksNpc` holds the bot through the leap and the 8s inside.

## Mirror (id `mirror`) — reworked 2026-12-31 (registered kit, `MirrorKit.bot()`)

- **Copycat's choice** — the abilities it has seen its target use most; two with Dual Mirage.
- **Copycat → Alterations** — F suited to the copy (`npcAlteration`), then turned to the dark sides whose price it can carry (never health when it is low).
- **Static → click** — a charged target gets the click before anything else.
- **Prism → click** — clicks are aimed through its own prism when one lies on the way (`npcPrismAim`).
- **Symmetry → Copycat** — it moves so that its dark self covers the target (`npcSymmetrySpot`) and mostly holds the copy until then.
- **Awakened Reflection** — it reflects with the copy ready, then both of them use it.
- **Fractal** — pieces grow with distance, so it fights from 240-400px (`npcFractalBand`).
- **Biggest Flattery** — `castAbility` of the target's Q on an `applyNpcElement` body for the length of the form; a refusal is a Grand Fractal.
- A stolen cast wears the target's element for 0.7s (2.5s when it is held or recast) with everything else locked: keep it short, the bot cannot click meanwhile.

## Code (id `code`) — new element 2026-12-12 (registered kit, `CodeKit.bot()`)

Synergies, all read owner-side by the kit:
- **Terminal → burn + `foe.under`** — the bot drags its terminal (55 px/s) over the target, led by their velocity (`npcTermGoal`), and steps out from under it itself (`npcOffTerminal`).
- **Force Quit → detonation** — it snaps when the target is in the red block, or when an app is open in any terminal over the target (`npcQuitValue`).
- **Modifier ↔ range** — right-clicks toward String Splicer under 170px, Bad Processing past 380px, Code Loop past 270px, else Fragmenting/Dupe Glitch (`npcWantMod`).
- **If[]** — each E writes a random statement (random trigger + 1–2 effects) into a free slot, as designed ("bots make random ones").
- **Codex** — R spends all five edits at once on the target's non-Q abilities (cooldown up, or damage/speed/size down).
- **Mod Editor** — Q on charge within 520px: 5s rooted and invulnerable, then random action + 1–2 drawbacks per slot.
- A bot *modded* by a Code casts the mods through its normal rotation (`Fighter.abilityOverride`); reversed controls blind it (`npcBlinded`) for 2s.

## Signal (id `signal`) — new element 2026-12-12 (registered kit, `SignalKit.bot()`)

Synergies, all read owner-side by the kit:
- **Broadcast → the face flies home** — the bot drops its TV 80px *past* the target (`npcBroadcastPoint`), so the face's run back passes through them.
- **Rig → the live channel** — F only when the channel's Rig pays right now (`npcRigValue` → `TvGame.rigValue`): an unanswered question with 2.5s+ left, a dish on the stove or plate, lined up in the 8-bit lane, 0.8s+ before the draw, penguins still being aimed.
- **Change Channels** — R when the TV is off, the channel is 24s old, or 9s+ in and its health trails the target's by 15% (`npcWantsNewChannel`).
- **Appraisal** — E to hold; it throws when a pricey valuable comes up (crown+ when sharp, trophy+ mid, ring+ sloppy), a skill-scaled reaction late, so it sometimes throws the next one (`tickAppraisal`).
- **Minigames** — the bot plays both sides' channels at a skill from `npcLevel`/`npcSlack` (`SignalKit.skill`): trivia accuracy 30–80% (+35% rigged), chop speed and heat-zone error, 8-bit dodging and lane-matching, lane reads from the player's stand history, penguin aim error.
- **Overstimulate** — Q on charge whenever a channel is on; during it the arena is frozen (`locksNpc`) and the rounds play the bot through the same minigame AI.

## Mercury (id `mercury`) — new element 2026-12-12 (registered kit, `MercuryKit.bot()`)

Synergies, all read owner-side by the kit:
- **Momentum Shot → Splatter** — the shot's vulnerability doubles into Splatter's bonus, so E starts once the target is +12% vulnerable (`npcSplatterReady`) or point-blank; the thermometer is released when it reaches the grade the bot rolled by `npcSlack` (`botWant`, checked in `tickThermos`).
- **Puddles → Slick-Slide** — R toward the target when one of its puddles lies on the way (`npcSlideLine`), steering through it while sliding.
- **Puddles → slime speed** — melted, it rolls over its nearest puddle for the burst (`npcPuddleSpot`) before closing in to Slime Dash.
- **Puddles → Recall** — R as a slime when puddles would fly through the target or there are many (`npcRecallValue` ≥ 3).
- **Bead → melt** — as a slime it heads for its own stored bead to reform early with the melt refunded (`npcBeadSpot`); solid below 50% it walks to one to heal. F (store) only above 80% health and 300px+ away.
- **Rune Splay** — F at once each melt; Tough from the third melt on, Damage up close, Speed otherwise.
- **Poison → Extreme Metallurgy** — Q once the target carries 3+ stacks (2+ as a slime) or below 30% health; the flood is played in `tickBotMetal`: wall spikes on a target within 80px of a wall, sharks that haul the target into its own puddles, spikes otherwise.

## Economy (id `economy`) — new element 2026-12-12 (registered kit, `EconomyKit.bot()`)

Synergies, all read owner-side by the kit:
- **Insurance → Trickle Down** — the stake is paid out of what is left of the $150k insurance cover, so with Q charged the bot casts F first and rains while insured (`npcInsuredStake` sizes the stake, keeping $250k in hand).
- **Stocks → Trickle Down** — the rain sells every share first; a portfolio worth $150k+ lets it rain without waiting for insurance.
- **Stocks** — a 25% chance a decision tick to sell a stock 12% over its average or buy one 12% under it, only while above $450k (`npcStockTrade`).
- **Self-Invest → mortgage** — once E is maxed it does nothing, so the bot mortgages it and presses it five times for $150k (`npcMortgageE`).
- **Loan → survival** — R only below 55% health and only when money + portfolio covers the $250k repayment with $250k to spare (`npcLoanSafe`).
- **Rain → coin piles** — it walks over its own rain's coin piles within 260px to take the money back (`npcPileSpot`).
- Coins hold back below 20% health unless the target is within 260px (every miss is money thrown away). Invests only while staying above $550k.

## Harvest (id `harvest`) — new element 2026-12-12 (registered kit, `HarvestKit.bot()`)

Synergies, all read owner-side by the kit:
- **Grown plant → Harvest → pollen** — F through one of its own stage 2+ purple/red plants when the target sits within 0.45 rad of that line and 300px of the plant, so the spores are thrown at them (`npcReapLine`).
- **Pollen → Ritual → Mimic** — a target carrying its pollen with no torment running (`npcMimicReady`) is ritualised inside the 160px ring; outside it the bot walks them down first.
- **Pollen → Harvest → sanguine seed** — with Ritual spent (or a torment already on them) it knifes the pollinated target for a seed instead.
- **Plants → Ritual → amalgams** — R when 3+ stage 2+ plants stand in the ring, or 2+ with a stage 3 among them (`npcRitualWorth`).
- **Sanguine → Egg → Ritual → Being** — Q once a sanguine plant exists to feed the egg (or below 40% health); it walks to the egg and stabs when the egg is level 2+ or it is losing (`npcEggSpot`).
- **Sanguine bloom → heal** — below 60% health it walks over a ready stage 2+ sanguine plant (`npcHealSpot`).
- **Sowing** — in range it throws at the target (a miss plants); out of range it sows the ground between. Seed Mortar on cooldown inside 480px; the knife also makes room inside 90px.
- As a victim: it mashes out of the Being's grab at a rate set by `npcLevel`, and turns its light on a rushing Mimic with a 20–80% chance by level.

## Pain (id `sugar`) — replaced Sugar 2026-12-22 (registered kit, `PainKit.bot()`)

Checked in this order, all kit-side:

- **Final Stand → Torture (R+)** — with a stand running and 45+ pain, it holds Torture until it dies, for the revive, the whole-screen scream and the boost (`npcMartyr`).
- **Shoulder Check → Leap Slam → Combo King** — recasts whenever they are live and affordable (`comboReady`); the throw lands on the target's own hazard if one is within reach (`npcThrowSpot`, `combat/FloorHazards.ts`).
- **Final Stand** — below 35% health with 40+ pain.
- **Pain Amplifier → Barrage** — the wave goes first so the flurry feeds the charge. The bot binds it over R (`NPC_MASTERY_BINDS`), so a mastered bot has no Torture.
- **Barrage** — inside 200px with half a bar (or 80).
- **Shoulder Check as a shield** — also dashes when a shot is within 130px.
- **Torture** — above 70% health, bar under a quarter, and either far away or close enough for the R+ scream; lets go at 55% of the bar or half health.
- **Desperation** — with Click+ it aims fists at an incoming shot (`npcIncoming`).

## Forsake (id `forsake`) — new element 2026-12-12 (registered kit, `ForsakeKit.bot()`)

Synergies, all read owner-side by the kit:
- **Dynamite → drill bat** — after E it revs and walks so the drill tip meets the stick where it lands (`npcBatSpot`); the kit's stick tick bats it at the target (bigger blast).
- **Predestination → Dynamite** — the bot's rail is planned through the target's lead position (`planRail`); while it goes down the bot throws E to load the cart.
- **Digging → pressure → Crawl of Sins** — F when 2+ tiles at depth ≥3 sit near the target (`npcDeepNear`) or the enemy has missed it 6+ times (`npcSins`).
- **Hole → Crawl of Sins** — with its Q hole open and the target within 250px of it, F's hands come out of the rim and drag the target in.
- **Ore** — at range with nothing to hit, it walks onto ore within two levels of the surface and drills it out (`npcOreSpot`).
- **Q** — once it has dug to circle III+ (`npcCircle`) or is below 40% health, with the target within 260px of the middle. While the target is in hell it keeps drilling to dig deeper.

## Alkaline (id `alkaline`) — new element 2026-12-13 (registered kit, `AlkalineKit.bot()`)

Two forms (Space), a grid of buildings paid for with authority, troops that only shoot the marked, and two Q modes. The
bot's economy runs on a think tick (`botThinkAt`, slower at low difficulty); every read below is side-effect free.

- **Factory → everything**: `npcWants` orders the build queue (two factories first, a barracks, a wall toward the target, rockets, a forcefield) and names the form each needs; the bot swaps to it and casts.
- **Hammer → form**: `npcUpgradePick` returns the cheapest affordable upgrade and its form; the bot swaps and sets `botHammerId` (the kit ticks the hammer).
- **Spear → troops**: `npcMarkWorth` counts troops in rifle range; with any, the bot fights in Acid so its spear keeps the target skull-marked.
- **Troops → mark**: every 2.8s `orderTroops` stands the army 150px off the target.
- **Cube → buildings**: `npcBankShot` finds a cube aim that banks off a building into the target (uses the projectile's own `cubeBounce`).
- **Two health bars**: under 30% with a healthier reserve pool, it swaps.
- **Dictatorship** at 1000 authority: bombing run at 60–294px, convoy inside 520px, air lift when hurt or crowded, interceptor only with `npcIncoming` ≥ 2.
- **Anarchy** with ≥2 troops in range and under 150 authority: radar until demon-marked, then **Radar → Sniper**; **Flag → troops** only with un-flagged troops in reach; **Torch** only when `npcTorchWorth`.

Gotcha: the Fighter cooldowns are a 250ms debounce; the real ones are the kit's. Always go through `canCast(owner, slot, x, y)` before `b.cast`, or a refused cast is still relayed online.

## Shadow (id `shadow`) — remade 2026-12-18 (registered kit, `ShadowKit.bot()`)

Replaces `doShadowAbilities` and the `npcShadowGloomCaltropAim` / `shadowPlayerSnared` fields (all deleted). Every read is side-effect free.

- **Claw → trap**: a clawed target is hauled onto the bot's nearest trap within 260px (`npcPullPoint`), else toward the bot.
- **Blight Bomb → traps / lantern / board**: the stuck (or landed) bomb is set off when the target is within 140px of a bot trap, inside a bot lantern, on a bot board, at ≥60% shadow, or the fuse is nearly out (`npcDetonateNow`) — sickness doubles what comes next.
- **Lantern → burn**: a lantern goes down on a target already at ≥35% shadow and not lit yet (`npcLanternSpot`); otherwise only at <220px.
- **Traps**: built when the target is >240px away (the build stands still 1s — `locksNpc` holds the bot through it). Snap on a sick or ≥70% target, Venom until two are down, Plume after (`npcTrapPick`).
- **We Die in the Dark** on a sick or ≥40%-shadow target inside 600px.
- Bomb and claw lead the target by their flight time.

- **Ice rework (2026-12-20).** R is Crackshot (`crackshot`), F is Piton (`piton`), Q's Frozen Solid is
  now a 5s sculpture. `doIceAbilities` order: bomb launch (`npcIceBombAim`) → `npcIceBlastNow`
  (`IceKit.npcBlastNow`: its own sculpture on the player ≥0.7s old, or ≥18 brittle health on them →
  Frost Blast, else a spike to shatter) → Crackshot kept on → Frozen Solid <500px → Frost Blast at
  3+ stacks → Piton at `npcIcePitonAim` (player within 420px, else the wall behind it). Movement:
  `iceSeekPoint` = `npcKickPoint` (its piton is in the player and they have 3+ stacks, or it is
  about to fall out → walk in and kick off) else `npcMountPoint` (own wall piton within 260px and
  player >240px away → climb it; spikes then come from the rifle). The kit only mounts the bot when
  `npcWantsMount` agrees and drops it when the player closes inside 130px (`npcShouldDrop`).

## Electricity (id `electricity`) — reworked 2026-12-22 (registered kit, `ElectricityKit.bot()`)

Replaces `doElectricityAbilities` (deleted). The battery is the bot's real cooldown: every choice is about where the next segment goes.

- **Strike → Spear**: with the target in reach of its own conduit, spears go into the conduit (`npcConduitAim`), not at them.
- **Strike** plants a conduit when none reaches the target (`npcWantsConduit`), led by its 0.26s delay.
- **Binds → Shock**: while the target is bound (`npcBound`) it drops a Lightning Ball on them; each shock is an orange stack.
- **Binds → Conduit**: `npcCordAim` bends the cord to catch a conduit near the line.
- **Flash Step** at <45% hp, when crowded, or empty with conduits already round the target; 9s between, and only the bot has that wait.
- **Dragon → Battery** (Q+): `npcWantsRide` mounts under 3 battery, gets off beside the target with 12+ sparks.
- **Discharge** (sprays forward since 2026-12-24) under 210px, stopped past 290px or under 0.8 battery.

## Focuses that change bot play: Metal, Plasma, Echo (2026-12-23)

- **Echo, Resonance**: `EchoKit.npcBankAim()` aims the shout at the target mirrored in the nearest useful wall, so it lands after a bounce.
- **Metal, Ironblood**: puts Bloodsteel on once 16 blood is on the floor, instead of 40.

## Focuses that change bot play: Rubber to Subterfuge (2026-12-23)

- **Math, Abacus:** the ring holds seven, so "full" is the kit's `npcMathRingFull`, never a literal 5 in the AI.
  Demolition's wider bombs are read by `npcMathDeriveHits` through `splashOf`.
- **Fear, Stalker:** Creep goes ahead of the cage and the canister (both would uncloak it). **Night Shift** casts Haunt
  from 15 fear instead of 40. The Jumpscare lead uses the focus's own wind-up.
- **Subterfuge, Kingpin:** the payroll cap is the kit's (`getNpcCanRecruit`); the AI's own `lackeys < 3` is gone.
  Triggerman bursts ten rounds instead of eight.
- **Technology, Superuser:** the bot buys the phaser whenever 50 abuse is left on its bar, whatever the bar's size.

## Light rework (2026-12-26)

Legacy kit, so the reads are published through `NpcAiState`; `LightKit` owns the geometry.

- **Blast → ram**: `npcLightBlastReady` throws sun blasts while the target has under three phase, so the ram that follows costs 10% of its speed and not 40%.
- **Ramp → trick → landing**: `npcLightTrickReady` is true once per jump (or within 70px of the target). With F+ it goes for the second trick on 55% of jumps.
- **R+**: in the air over its target it slams down on them.
- **Steering** (`npcSteer`): goes for its own ramps and rails when one is worth the detour.
- **A bot's body never sets `blocked` at the arena edge** (a clamp holds it in), so anything that bounces a bot off a wall must also check for it stopping dead there. Supernova does.

## Metal: blood knight rework (2026-12-27)

Registered kit, bot in `MetalKit.bot()`; every read below is kit-side.

- **Slash → Slice Bounce** (R+): `npcSliceReady()` swings the moment its own chakram is within reach on the way home. Checked before everything else. It throws only when the sword will be ready for the return, holds its slash while one is within 330px, and commits to the swing early (`sliceBy`) because decisions are ~300ms apart and the window is ~100ms; `npcSlicePlan()` carries it out.
- **Puddles → Blood Siphon**: below 80% health `npcSiphonAim()` turns the cone on whichever line holds the most blood. With Sanguine Strike it also points it at an enemy in range.
- **Puddles → Bloodsteel**: waits for 40 blood on the floor, or 40% health.
- **Scrap Shield**: goes up against a shot that will land, or when cornered below half health; with Blood Clot it always drinks while it is up.
- **Flail** (mastery): swings when the head is in front of the blade, even with the enemy out of sword reach. **Blood Letter** follows the target while it is in.

## Plasma (rework, 2026-12-29)

`PlasmaKit.bot()`. It says where to pull (`side.pull`) and `npcPlan` sends the pulses, since a phaser needs six a second.
Current → pull the phaser through it (`npcPullAim`); the current is stopped once it lies across the target; Unstable Charge only when the
target is on the dash's line (`npcLined`), then it sidesteps (`npcSidestep`); Pure CHAOS! only with a phaser near the target; Plasmorb prefers a fed phaser.

## Echo's right button and its double (2026-12-29)

- Kit reads: `EchoKit.npcHunt()` → `NpcAiState.npcEchoHunt` (bat, alpha, in claw reach, whip in reach and ready, target lashed) and `npcInDark()` → `targetInvisible`.
- Held buttons are cast ids nobody registers: `echo-whip`, `echo-claws`, `echo-fold`, returned from `doEchoAbilities` and acted on in the kit off `npcCastId`.
- Synergies: lashed → bat form aimed off the target, then claws (+50%); alpha shouts on the way in; whips first because they lash. Hypersense runs after the AI in `updateNpcSense`.

## Fear upgrades and mastery (2026-12-29)

- **Creep → Stalk:** within 150px of somebody not stalked for 5s it takes the free fright first (`npcStalkReady`), then fires the primed beam.
- **Creep → Flicker:** at 95px to 80% of the trap's reach (`npcFlickerReady`). It then circles away for the 2s. With F+ owned it stops throwing canisters once Creep is nearly back.
- **Cage → Chain Drag:** pulls a caged target under its own live canister, or else out in front of itself (`npcChainGoal`).
- **Cage or panic → Wail:** 3s of standing still is only spent on somebody shut in or silenced (`npcWailReady`).
- **Soul → Jumpscare:** fires when one line runs through body and soul (`npcSoulLine`).
- **Haunt, Q+:** both seats have a bot in `src/night/duel/HauntBots.ts`, by level.

## Hunt's beastling (2026-12-29)

`HuntKit.updateNpcPup` plays C, in order: throw back the red grenade it was brought; fetch a landed frag that would hit nobody; maul a body
with bolts in it (often) or without (seldom); as the beast, latch across a 110–400px gap and leap after it. Blood Scent is now only cast on a
target under 30% health, since it does nothing otherwise and is what bloods the pup for good. Run `.verify-hunt.mjs bot`.

## Leather's upgrades (2026-12-30)

- **Brand → hot whip:** a heated whip is used first, on a target inside its reach, so the tip lands the second brand.
- **Slam → scraps → hot whip:** `npcScrapLash` aims the lash through its own scraps and on into the target.
- **Lasso → Slam:** with R+ a caught enemy is hauled once the rope has slipped a little, or after 1.2s.
- **Dial:** `openDial` plans which bands the bot catches, and whether in the flaming middle, by level.
- **Steed → Brand:** `tickRide` brands the horse as soon as F is up. The rifle's dial is caught like the revolver's.

Run `.verify-leather.mjs bot`.

## Spore's upgrades (2026-12-30)

- **Drone → Spore Piercer:** in spells, with its hidden drone near, it steps to where the blast goes through it (`pierceSpot`).
- **Shell Game → Switcheroo:** swaps when the real drone is hurt or somebody is within 75px (`tickNpcDroneBrain`).
- **Mine → Red Herring:** creeps its nearest mine at a target within 110px, or 190px if they are Shroomed (`tickNpcHerring`).
- **Bodies → Consumption:** under 85% health it walks to one within 380px (`SporeRemains.wanted`).
- **Q → Spore Break:** runs the drone to another patch while nobody is within 240px of it and it has half its health.

Run `.verify-spore.mjs bot`.

## Laser's upgrades (2026-12-31)

- **Pulsers → bank shots:** `npcBestAim` also tries the angle at every pulser.
- **Missed field → Disassembly:** when the target has left the field it is rebuilt pointing at them, and `npcBestAim` aims at the parts in the air.
- **Field on them → Hex Trap:** the tripwire is fired into the field they stand in, so the hexagon shuts at once.
- **Field in reach → Phase Field:** a rushed or hurt bot blinks into its own field (`npcPhaseBlink`) and then stays in it.
- **Blink away:** `npcBestBlink` picks the blink that ends furthest off, since a 460px one can bounce back at them.

Run `.verify-laser.mjs bot`.

## Silence's upgrades and mastery (2026-12-31)

- **Suppressor → silence:** fitted past 170px, taken off while they bleed (`botCanAt`: at most one change every 6s).
- **E up close → strong strikes → wound → bullets:** with somebody in reach E is Blade Stance, and `npcWantsKnife` closes in to use them.
- **Sanctuary → Restock:** `npcRestockWorth`: the way back cuts the target, or the gun is empty; never with Deadly Focus ready.
- **Hush:** `npcQuietWorth`: every other ability cold, and room or a silence to charge in. `botQuiet` throws the knife first, then hoses or flurries.

Run `.verify-silence.mjs bot`.

## Sand (id `dune`), remade 2026-12-31

`SandKit.bot()` and `SandParkour.pilot` (its feet: runs after the normal footwork and overrides it while a course stands).

- **Course → gold → soul sand → wares:** it climbs, sells a bag of 12 (8 with Flying Favor), and buys by need: shield when hurt, boots when high up, ankhs first when it has them, then whip / tomb / bomb by range.
- **Course → harder shots:** the click waits for the air or a platform; at the top with nothing to build it hops on the spot to shoot.
- **Height → Scarab Scry:** held until 190 up, then less fussy after 5s and 11s.
- **Curse → jumping:** with a cursed enemy it jumps whenever the eye can fire.
- **Gauntlet:** raised as soon as it can, and climbed before anything else; weaker bots misjudge more jumps.

Run `.verify-sand.mjs bot` and `botup`.
