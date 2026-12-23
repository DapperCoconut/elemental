import Phaser from 'phaser';
import { Fighter, splashOf } from '../../entities/Fighter';
import { Projectile } from '../../combat/Projectile';
import { CastContext } from '../Ability';
import { ArmGesture, WaterAvatar, WaterColorFn, WaterFx, WaterSurf, WATER, waterRibbon, waterRibbonLayered } from './WaterVisuals';
import { BaseAvatar } from './ElementVisuals';
import { makeSkinAvatar } from './skins/SkinAvatars';
import { WaterTides } from './WaterTides';
import { WaterWave } from './WaterWave';

// ── Shared Geyser type (exported so ArenaScene can import instead of redefining) ──

export interface Geyser {
  /** Lifecycle handle owned by ArenaScene; WaterKit repaints it as a living spring. */
  sprite: Phaser.GameObjects.Arc | Phaser.GameObjects.Graphics;
  expiresAt: number;
  x: number;
  y: number;
  radius: number;
  owner: 'player' | 'npc';
}

// ── Water Mastery constants ───────────────────────────────────────────────────

/**
 * The mastery's bindable Bubble Barrage: the alternate ultimate's volley, smaller and tighter.
 * Its enhancement id is still `siphon` (the ability it replaced), so saved binds carry over.
 */
const MASTERY_BUBBLE_ID = 'siphon';
const MASTERY_BUBBLE_COOLDOWN_MS = 12000;
const MASTERY_BUBBLE_COUNT = 10;
const MASTERY_BUBBLE_CONE_HALF = 0.28;    // ~16° either side of the aim line
const SLIPSTREAM_SPEED_MULT = 1.25;

// ── Water Cut (Click+) ───────────────────────────────────────────────────────

/** Upgraded Water Cut splashes: everyone else this close to the target takes the cut's damage too. */
const CUT_SPLASH_RADIUS = 56;

// ── Pressure Dagger (F / F+) ─────────────────────────────────────────────────

/** The lance's width at full charge, as a multiple of its uncharged width. */
const DAGGER_MAX_WIDTH = 3;
/** Half-width of the uncharged lance texture (proj-pressure-dagger is 18×14). */
const DAGGER_HALF_W = 7;
const DAGGER_HALF_LEN = 9;
/** Storm Front (F+): a max-charge lance drops a Splash pool this often as it flies. */
const STORM_POOL_SPACING = 46;
const STORM_POOL_RADIUS = 34;
const STORM_POOL_MS = 2500;

// ── Focuses (data/Focuses.ts) ─────────────────────────────────────────────
/** Splash: pools last this much longer; every Water Cut soaks a circle this wide for this share. */
const SPLASH_POOL_LIFE = 2.5;
const SPLASH_CUT_SHARE = 0.5;
/** Riptide: how much quicker you move in your own water. */
const RIPTIDE_WET_SPEED = 1.25;
/** Lance: dagger charge rate, and the cooldown each landed Water Cut takes off it. */
const LANCE_CHARGE_RATE = 2;
const LANCE_CUT_REFUND_MS = 400;

// ── Sulphur (divine perk) constants ──────────────────────────────────────────

/** Pressure a capped geyser builds per second, and the ceiling it builds to. */
const SULPHUR_PRESSURE_PER_SEC = 5;
const SULPHUR_PRESSURE_MAX = 100;
/** How long the eruption's speed boost holds. */
const SULPHUR_BOOST_MS = 8000;

/** Which arm gesture the opponent's rig plays when the NPC lands each ability. */
const NPC_GESTURES: Record<string, ArmGesture> = {
  'water-cut': 'punch',
  'splash': 'sweep',
  'tide-run': 'sweep',
  'pressure-dagger': 'punch',
  'pain-rain': 'raise',
  'bubble-barrage': 'sweep',
};

/** An ArenaScene puddle. Structurally identical to ArenaScene's own `Puddle`. */
export interface WaterPuddleLike {
  sprite: Phaser.GameObjects.Arc | Phaser.GameObjects.Graphics;
  expiresAt: number;
  x: number;
  y: number;
  radius: number;
  tickAccum: number;
  owner: 'player' | 'npc';
  kind?: 'puddle' | 'stalagmite' | 'poison' | 'lava' | 'abyss' | 'toxic';
  lavaFinal?: boolean;
}

/** A puddle this kit painted — its Graphics is repainted every frame until ArenaScene kills it. */
interface PaintedPool {
  p: WaterPuddleLike;
  g: Phaser.GameObjects.Graphics;
  seed: number;
  owner: 'player' | 'npc';
}

// ── Arena API interface ────────────────────────────────────────────────────────

export interface WaterArenaApi {
  readonly player: Fighter;
  readonly npc: Fighter;
  readonly enemies: Fighter[];
  readonly scene: Phaser.Scene;
  readonly projectiles: Phaser.Physics.Arcade.Group;
  readonly isInvasion: boolean;
  /** Online PvP: the npc is a network-driven replica, so this sim never moves its body. */
  readonly isOnline: boolean;
  /** False for an Invasion husk that can't be hit right now. */
  isTargetable(f: Fighter): boolean;
  /** The arena's AoE chokepoint (which also reaches bubbles, stalkers, decoys…). */
  dealAoeDamageFromOwner(x: number, y: number, r: number, dmg: number, owner: 'player' | 'npc', except?: Fighter): void;
  readonly eKey: Phaser.Input.Keyboard.Key;
  readonly rKey: Phaser.Input.Keyboard.Key;
  readonly fKey: Phaser.Input.Keyboard.Key;
  readonly qKey: Phaser.Input.Keyboard.Key;
  readonly geysers: Geyser[];
  readonly puddles: WaterPuddleLike[];
  readonly nukeChanneling: boolean;
  /** Aim error of the current difficulty — the NPC's Splash scatters by this much. */
  readonly npcAimOffsetDeg: number;
  /** True only when the player is water AND Water Mastery is switched on. */
  readonly masteryActive: boolean;
  /** Mastery enhancement id bound over the given ability slot, or null if that slot is unchanged. */
  masteryBindFor(slot: string): string | null;
  /** Online: broadcast a bindable mastery cast so the peer's sim replays it. */
  broadcastMasteryCast(enhId: string): void;
  recordMasteryStat(key: string, amount: number): void;
  isPlayerWater(): boolean;
  isNpcWater(): boolean;
  /** Skins: maps a water visual color through the owner's skin. */
  waterColor(owner: 'player' | 'npc', base: number): number;
  /** Equipped skin id for that side, or null — decides which character rig gets built. */
  skinId(owner: 'player' | 'npc'): string | null;
  /** Idempotent achievement unlock with in-arena popup. */
  unlockAchievement(id: string): void;
  buildPlayerContext(x: number, y: number): CastContext;
  hasUpgrade(slot: string): boolean;
  hasNpcUpgrade(slot: string): boolean;
  hasPerk(owner: 'player' | 'npc', perkId: string): boolean;
  /** Focuses (data/Focuses.ts): this side fights with this one. */
  hasFocus(owner: 'player' | 'npc', focusId: string): boolean;
  lockCaster(ms: number): void;
  releaseCaster(): void;
  spawnHitFlash(x: number, y: number, color: number): void;
  showFloatingText(x: number, y: number, text: string, color: string): void;
  removeGeyser(g: Geyser): void;
  setPlayerGeyserBuffUntil(t: number): void;
  setNpcGeyserBuffUntil(t: number): void;
}

// ── WaterKit ──────────────────────────────────────────────────────────────────

export class WaterKit {
  // ── Visuals ─────────────────────────────────────────────────────────────
  /** Colour mappers + effect painters, one per owner so a future skin recolours one side. */
  private readonly pcol: WaterColorFn;
  private readonly ncol: WaterColorFn;
  private readonly pfx: WaterFx;
  private readonly nfx: WaterFx;
  /**
   * The character rig for each water fighter — water's own living-water avatar, or the
   * equipped skin's replacement (Coral's reef colony).
   */
  private playerAvatar: BaseAvatar | null = null;
  private npcAvatar: BaseAvatar | null = null;
  /** Seconds since reset — drives every surface that ripples rather than tweens. */
  private worldT = 0;
  private projTrailAccum = 0;
  private paintedPools: PaintedPool[] = [];
  private slipstreamSurf: WaterSurf | null = null;
  private geyserSurf: WaterSurf | null = null;
  private daggerGfx: Phaser.GameObjects.Graphics | null = null;
  /** Bubble Barrage and the Drippy / Splashy / Poseidon perks. */
  private readonly tides: WaterTides;
  /** Tide Run (R) and Tide Split (R+). */
  private readonly wave: WaterWave;

  // -- Splash (E) — the 2s window during which puddles rain down at the cursor --
  private splashActiveUntil = 0;
  private splashDropAccum = 0;
  private splashDropCount = 0;
  private npcSplashActiveUntil = 0;
  private npcSplashDropAccum = 0;

  // -- Geyser depletion / shared global CD --
  private geyserCharges = new WeakMap<object, number>();
  private lastGeyserUseAt = -Infinity;
  private playerWasInGeyser = false;
  private npcWasInGeyser = false;
  private playerInGeyser = false;

  // -- Sulphur (divine perk) --
  /**
   * Pressure held by each capped geyser, keyed by the geyser object. A WeakMap for the same
   * reason `geyserCharges` is one: ArenaScene owns the geyser's lifecycle, and a removed
   * spring must take its pressure with it.
   */
  private sulphurPressure = new WeakMap<object, number>();
  /** The live eruption boost per side: `until` is a `scene.time.now` stamp, `mult` is 1 + pressure/100. */
  private sulphurBoost: Record<'player' | 'npc', { until: number; mult: number }> = {
    player: { until: 0, mult: 1 },
    npc: { until: 0, mult: 1 },
  };

  // -- Pressure Dagger --
  private daggerCharging = false;
  private daggerChargeStart = 0;
  private daggerLevelShown: 0 | 1 | 2 = 0;
  private daggerProjs = new Set<Projectile>();
  private daggerHitSets = new WeakMap<Projectile, Set<Fighter>>();
  private daggerLevels = new WeakMap<Projectile, 0 | 1 | 2>();
  /** Width multiple each lance was thrown at (1 uncharged → DAGGER_MAX_WIDTH at full charge). */
  private daggerWidths = new WeakMap<Projectile, number>();
  /** Storm Front (F+): where each max-charge lance last dropped a pool. */
  private stormTrail = new Map<Projectile, { x: number; y: number }>();
  private fKeyWasDown = false;

  // -- Water Mastery --
  private bubbleLastCastAt = -Infinity;
  private slipstreamActive = false;

  // track time for methods called outside update()
  private lastTime = 0;
  // last known aim, captured in handleInput so update() can steer the siphon cone and the rig
  private lastMouseX = 0;
  private lastMouseY = 0;

  constructor(private readonly arena: WaterArenaApi) {
    this.pcol = (base) => arena.waterColor('player', base);
    this.ncol = (base) => arena.waterColor('npc', base);
    this.pfx = new WaterFx(arena.scene, this.pcol);
    this.nfx = new WaterFx(arena.scene, this.ncol);
    this.tides = new WaterTides(
      arena,
      (o) => (o === 'player' ? this.pcol : this.ncol),
      (o) => (o === 'player' ? this.pfx : this.nfx),
      (o, x, y, radius, ms) => this.spawnOwnedPool(o, x, y, radius, ms),
    );
    this.wave = new WaterWave(
      arena,
      (o) => (o === 'player' ? this.pcol : this.ncol),
      (o) => (o === 'player' ? this.pfx : this.nfx),
      (o, x, y, radius, ms) => { this.spawnOwnedPool(o, x, y, radius, ms); },
    );
  }

  reset(): void {
    // Visuals — every GameObject dies with the old scene run, so rebuild lazily in update().
    if (this.playerAvatar) { this.playerAvatar.destroy(); this.playerAvatar = null; }
    if (this.npcAvatar) { this.npcAvatar.destroy(); this.npcAvatar = null; }
    if (this.slipstreamSurf) { this.slipstreamSurf.destroy(); this.slipstreamSurf = null; }
    if (this.geyserSurf) { this.geyserSurf.destroy(); this.geyserSurf = null; }
    if (this.daggerGfx) { this.daggerGfx.destroy(); this.daggerGfx = null; }
    this.paintedPools = [];
    this.worldT = 0;
    this.projTrailAccum = 0;
    this.lastMouseX = 0;
    this.lastMouseY = 0;

    this.splashActiveUntil = 0;
    this.splashDropAccum = 0;
    this.splashDropCount = 0;
    this.npcSplashActiveUntil = 0;
    this.npcSplashDropAccum = 0;

    this.daggerCharging = false;
    this.daggerLevelShown = 0;
    for (const p of this.daggerProjs) {
      if (p.active) { p.setActive(false).setVisible(false); (p.body as Phaser.Physics.Arcade.Body).stop(); }
    }
    this.daggerProjs.clear();
    this.stormTrail.clear();
    this.fKeyWasDown = false;

    this.lastGeyserUseAt = -Infinity;
    this.playerWasInGeyser = false;
    this.npcWasInGeyser = false;
    this.playerInGeyser = false;
    this.sulphurPressure = new WeakMap<object, number>();
    this.sulphurBoost = { player: { until: 0, mult: 1 }, npc: { until: 0, mult: 1 } };

    this.bubbleLastCastAt = -Infinity;
    this.slipstreamActive = false;
    this.tides.reset();
    this.wave.reset();
  }

  update(time: number, delta: number): void {
    this.lastTime = time;
    this.worldT += delta / 1000;
    const { player, npc, geysers, scene } = this.arena;
    const isPlayerWater = this.arena.isPlayerWater();
    const isNpcWater = this.arena.isNpcWater();

    this.updateAvatars(time, delta, isPlayerWater, isNpcWater);
    this.updateProjectileTrails(delta);
    this.updatePools();
    this.updateGeyserArt();
    this.updateDaggerCharge(time);
    this.tides.update(time, delta);
    this.wave.update(time, delta);

    // -- Player side --
    if (isPlayerWater) {
      this.updatePlayerSplash(time, delta);

      let currentGeyser: Geyser | null = null;
      for (const g of geysers) {
        if (g.owner === 'player' && Phaser.Math.Distance.Between(g.x, g.y, player.x, player.y) <= g.radius) {
          currentGeyser = g;
          break;
        }
      }
      const inGeyser = currentGeyser !== null;
      this.playerInGeyser = inGeyser;

      // Sulphur: a capped spring is a bomb, not a boost pad — standing on it sets it off, and
      // the spring is gone afterwards, so none of the buff/charge bookkeeping below applies.
      if (inGeyser && this.hasSulphur('player')) {
        if (!this.playerWasInGeyser) this.eruptSulphur(time, currentGeyser!, 'player');
        this.playerWasInGeyser = geysers.includes(currentGeyser!);
        this.playerInGeyser = this.playerWasInGeyser;
      } else {
        if (inGeyser) {
          this.arena.setPlayerGeyserBuffUntil(time + 2000);

          if (!this.playerWasInGeyser) {
            // The spring catches you and throws you forward.
            this.pfx.crown(player.x, player.y, 54, 11, 4);
            this.pfx.spray(player.x, player.y, 10, { speed: 200, size: 3, life: 480, fall: 60, depth: 5 });
          }

          // Entry event: player just stepped in AND global CD expired
          if (!this.playerWasInGeyser && time - this.lastGeyserUseAt >= 2000) {
            this.lastGeyserUseAt = time;
            this.consumeGeyserCharge(currentGeyser!);
            // Re-check geyser still exists after charge consumption
            if (!geysers.includes(currentGeyser!)) {
              this.playerWasInGeyser = false;
              this.playerInGeyser = false;
              return;
            }
          }
        }
        this.playerWasInGeyser = inGeyser;
      }

      // -- Water Mastery enhancements --
      if (this.arena.masteryActive) this.tickSlipstream();
      this.updateSlipstreamSurf(delta);
    }

    // -- NPC side --
    if (isNpcWater) this.updateNpcSplash(time, delta);

    // -- Geyser logic (NPC side): speed buff only, no charge depletion --
    {
      const npcSulphur = this.hasSulphur('npc');
      let npcInGeyser = false;
      for (const g of geysers) {
        if (g.owner === 'npc' && Phaser.Math.Distance.Between(g.x, g.y, npc.x, npc.y) <= g.radius) {
          npcInGeyser = true;
          if (npcSulphur) {
            if (!this.npcWasInGeyser) this.eruptSulphur(time, g, 'npc');
            npcInGeyser = geysers.includes(g);
          } else {
            this.arena.setNpcGeyserBuffUntil(time + 2000);
          }
          break;
        }
      }
      this.npcWasInGeyser = npcInGeyser;
    }

    this.tickSulphurPressure(time, delta);

    // -- Pressure dagger: out-of-bounds cleanup --
    const physWorld = (scene as unknown as { physics: { world: Phaser.Physics.Arcade.World } }).physics.world;
    const bounds = physWorld.bounds;
    for (const proj of this.daggerProjs) {
      if (!proj.active) { this.daggerProjs.delete(proj); this.stormTrail.delete(proj); continue; }
      if (
        proj.x < bounds.x - 60 || proj.x > bounds.right + 60 ||
        proj.y < bounds.y - 60 || proj.y > bounds.bottom + 60
      ) {
        proj.setActive(false).setVisible(false);
        (proj.body as Phaser.Physics.Arcade.Body).stop();
        this.daggerProjs.delete(proj);
        this.stormTrail.delete(proj);
        continue;
      }
      this.sweepWideDagger(proj);
      this.dropStormPools(proj, bounds);
    }
  }

  handleInput(time: number, delta: number, pointer: Phaser.Input.Pointer, mouseX: number, mouseY: number): void {
    if (!this.arena.isPlayerWater()) return;
    const { fKey, eKey, rKey, qKey, player, scene, projectiles } = this.arena;
    const fKeyDown = fKey.isDown;

    this.lastMouseX = mouseX;
    this.lastMouseY = mouseY;
    const aim = Math.atan2(mouseY - player.y, mouseX - player.x);

    // Water Mastery — Bubble Barrage takes over whichever slot the player bound it onto.
    const bubbleSlot = this.arena.masteryActive ? this.masteryBubbleSlot() : null;

    if (!this.arena.nukeChanneling) {
      const playerCtx = this.arena.buildPlayerContext(mouseX, mouseY);

      // ── Click: Water Cut ─────────────────────────────────────────
      if (pointer.isDown) {
        if (player.castAbility('water-cut', playerCtx)) this.playerAvatar?.play('punch', aim);
      }

      // A slot bound to Bubble Barrage casts it instead of the slot's normal ability. The bind
      // check must come first: JustDown() clears the flag, so testing the ability first would
      // swallow the keypress before the bubble branch ever saw it.
      const eDown = Phaser.Input.Keyboard.JustDown(eKey);
      const rDown = Phaser.Input.Keyboard.JustDown(rKey);
      const qDown = Phaser.Input.Keyboard.JustDown(qKey);
      const fDown = fKeyDown && !this.fKeyWasDown;

      if (bubbleSlot === 'e' ? eDown : bubbleSlot === 'r' ? rDown
        : bubbleSlot === 'q' ? qDown : bubbleSlot === 'f' ? fDown : false) {
        this.tryCastMasteryBubbles(time, aim, mouseX, mouseY);
      }

      if (bubbleSlot !== 'e' && eDown) {
        if (player.castAbility('splash', playerCtx)) {
          this.splashActiveUntil = time + 2000;
          this.splashDropAccum = 0;
          this.splashDropCount = 0;
          this.playerAvatar?.play('sweep', aim);
        }
      }
      if (bubbleSlot !== 'r' && rDown) {
        // Tide Split (R+): pressing R again while the wave is out bursts it.
        if (this.arena.hasUpgrade('r') && this.wave.hasMainWave('player')) {
          if (this.wave.split('player')) {
            this.playerAvatar?.play('slam', aim);
            this.arena.broadcastMasteryCast('wtr-split');
          }
        } else if (player.castAbility('tide-run', playerCtx)) {
          this.playerAvatar?.play('sweep', aim);
        }
      }
      if (bubbleSlot !== 'q' && qDown) {
        // Bubble Barrage rides in place of Pain Rain when the alternate Q is equipped.
        const ult = player.element.abilities.some((a) => a.id === 'bubble-barrage') ? 'bubble-barrage' : 'pain-rain';
        if (player.castAbility(ult, playerCtx)) {
          if (ult === 'pain-rain') {
            this.playerAvatar?.play('raise', aim, 1200);
            this.replenishGeyserCharges();
          } else {
            this.playerAvatar?.play('sweep', aim);
          }
          this.tides.onUltimate('player', mouseX);
        }
      }
    }

    // Bound over F, Bubble Barrage displaces Pressure Dagger's charge-and-release entirely.
    if (bubbleSlot === 'f') {
      this.fKeyWasDown = fKeyDown;
      return;
    }

    // If nukeChanneling was cleared externally while charging, abort
    if (this.daggerCharging && !this.arena.nukeChanneling) {
      this.daggerCharging = false;
      player.chargeRatio = 0;
    }

    if (fKeyDown && !this.fKeyWasDown && !this.arena.nukeChanneling && player.getCooldownRatio('pressure-dagger') >= 1) {
      // Begin charging: water spirals in and compresses against the caster's hands.
      this.daggerCharging = true;
      this.daggerChargeStart = time;
      this.daggerLevelShown = 0;
      this.arena.lockCaster(99999);
      this.playerAvatar?.setHold('charge');
      this.pfx.channelVortex(player.x, player.y, 74, 2000, () => (player.active ? { x: player.x, y: player.y } : null), 5);
    }

    if (this.daggerCharging) {
      const held = (time - this.daggerChargeStart) * this.chargeRate();
      player.chargeRatio = Math.min(1, held / 2000);

      // Each pressure tier lands with its own snap so the two thresholds are audible-by-eye.
      const level = (held >= 2000 ? 2 : held >= 1000 ? 1 : 0) as 0 | 1 | 2;
      if (level > this.daggerLevelShown) {
        this.daggerLevelShown = level;
        this.pfx.ring(player.x, player.y, 16, 40 + level * 22, level === 2 ? WATER.white : WATER.foam, 320, 4, 6);
        this.pfx.spray(player.x, player.y, 4 + level * 4, { speed: 120, size: 2.6, life: 380, fall: 40, depth: 6 });
        this.arena.showFloatingText(
          player.x, player.y - 34,
          level === 2 ? '💧 MAX PRESSURE' : '💧 Pressurised',
          level === 2 ? '#ddf6ff' : '#88ddff',
        );
      }

      if (!fKeyDown && this.fKeyWasDown) {
        // Release — fire
        this.daggerCharging = false;
        player.chargeRatio = 0;
        this.arena.releaseCaster();
        this.playerAvatar?.setHold(null);
        this.playerAvatar?.play('punch', aim);

        const held2 = (time - this.daggerChargeStart) * this.chargeRate();
        const lvl = (held2 >= 2000 ? 2 : held2 >= 1000 ? 1 : 0) as 0 | 1 | 2;
        const mult = lvl === 2 ? 2 : lvl === 1 ? 1.5 : 1;
        const baseDmg = Math.round(16 * mult * this.daggerMult('player'));

        const dx = mouseX - player.x;
        const dy = mouseY - player.y;
        const len = Math.sqrt(dx * dx + dy * dy) || 1;
        const speed = 700;
        const spawnDist = 32;
        const sx = player.x + (dx / len) * spawnDist;
        const sy = player.y + (dy / len) * spawnDist;

        const proj = new Projectile(scene, sx, sy, 'proj-pressure-dagger', baseDmg, true);
        // The lance widens the whole time it is held, not only at the two damage tiers.
        const width = 1 + (DAGGER_MAX_WIDTH - 1) * Math.min(1, held2 / 2000);

        // Tint multiplies the (already dark) lance texture, so a higher tier has to *lift*
        // it toward white — dimming a near-black sprite just made it vanish on the arena floor.
        const tintColor = lvl === 2 ? this.pcol(WATER.white) : lvl === 1 ? this.pcol(WATER.foam) : this.pcol(WATER.sky);
        proj.setTint(tintColor);
        proj.setRotation(Math.atan2(dy, dx));
        (proj as any).pierceShield = true;
        (proj as any).baseDmg = baseDmg;

        projectiles.add(proj);
        proj.setScale(1, width);
        proj.launch((dx / len) * speed, (dy / len) * speed);

        this.daggerProjs.add(proj);
        this.daggerHitSets.set(proj, new Set<Fighter>());
        this.daggerLevels.set(proj, lvl);
        this.daggerWidths.set(proj, width);
        if (lvl === 2 && this.arena.hasUpgrade('f')) this.stormTrail.set(proj, { x: sx, y: sy });

        // Release burst scales with the tier: more water, more recoil, more shake.
        this.pfx.muzzleSpray(sx, sy, Math.atan2(dy, dx), 1 + lvl * 0.5);
        this.pfx.spray(sx, sy, 4 + lvl * 5, {
          angle: Math.atan2(dy, dx) + Math.PI, spread: 0.9,
          speed: 130 + lvl * 60, size: 2.6 + lvl * 0.6, life: 420, fall: 46, depth: 6,
        });
        if (lvl > 0) {
          this.pfx.ring(sx, sy, 8, 44 + lvl * 26, WATER.pale, 300, 4, 6);
          scene.cameras.main.shake(90 + lvl * 60, 0.002 + lvl * 0.0018);
        }

        player.triggerCooldown('pressure-dagger');
      }
    }

    this.fKeyWasDown = fKeyDown;
  }

  handleNpcCastId(id: string | null, time: number): void {
    if (!id) return;
    const { npc, player } = this.arena;

    if (id === 'splash') {
      this.npcSplashActiveUntil = time + 2000;
      this.npcSplashDropAccum = 0;
    }
    if (id === 'pain-rain' || id === 'bubble-barrage') this.tides.onUltimate('npc', player.x);
    // The bot's Tide Split recast — not a real ability, so it never touched a cooldown.
    if (id === 'tide-split') this.wave.split('npc');

    const gesture = NPC_GESTURES[id];
    if (gesture) {
      this.npcAvatar?.play(
        gesture,
        Math.atan2(player.y - npc.y, player.x - npc.x),
        id === 'pain-rain' ? 1200 : undefined,
      );
    }
  }

  // ── Character rig ────────────────────────────────────────────────────────

  /**
   * Builds (on first frame) and drives the liquid-hand avatar for whichever fighters are
   * water. The player faces the cursor; the NPC faces whoever it is fighting.
   */
  /**
   * That side's rig: the skin's if one is equipped, water's living water otherwise. Built
   * lazily in `updateAvatars` and torn down in `reset`, so changing skin between matches
   * swaps the character.
   */
  private makeAvatar(owner: 'player' | 'npc'): BaseAvatar {
    const { scene } = this.arena;
    const col = owner === 'player' ? this.pcol : this.ncol;
    return makeSkinAvatar(this.arena.skinId(owner), scene) ?? new WaterAvatar(scene, col);
  }

  private updateAvatars(time: number, delta: number, isPlayerWater: boolean, isNpcWater: boolean): void {
    const { player, npc } = this.arena;

    if (isPlayerWater && player?.active) {
      if (!this.playerAvatar) this.playerAvatar = this.makeAvatar('player');
      const aimX = this.lastMouseX || player.x + 1;
      const aimY = this.lastMouseY || player.y;
      const aim = Math.atan2(aimY - player.y, aimX - player.x);
      this.playerAvatar.setFacing(aim);
      // Slipstream and a live geyser both visibly swell the rig, so the buff is readable
      // from the character alone without hunting for the aura underneath it.
      this.playerAvatar.setIntensity(this.slipstreamActive || this.playerInGeyser ? 1.35 : 1);
      this.playerAvatar.setMastered(this.arena.masteryActive);
      // Hold priority: a charging dagger beats a running Splash.
      if (this.daggerCharging) this.playerAvatar.setHold('charge');
      else if (time < this.splashActiveUntil) this.playerAvatar.setHold('spray', aim);
      else this.playerAvatar.setHold(null);
      this.playerAvatar.update(delta, player.x, player.y, player.forceInvisible ? 0 : player.alpha);
    } else if (this.playerAvatar) {
      this.playerAvatar.destroy();
      this.playerAvatar = null;
    }

    if (isNpcWater && npc?.active) {
      if (!this.npcAvatar) this.npcAvatar = this.makeAvatar('npc');
      const aim = Math.atan2(player.y - npc.y, player.x - npc.x);
      this.npcAvatar.setFacing(aim);
      this.npcAvatar.setIntensity(this.npcWasInGeyser ? 1.35 : 1);
      if (time < this.npcSplashActiveUntil) this.npcAvatar.setHold('spray', aim);
      else this.npcAvatar.setHold(null);
      this.npcAvatar.update(delta, npc.x, npc.y, npc.forceInvisible ? 0 : npc.alpha);
    } else if (this.npcAvatar) {
      this.npcAvatar.destroy();
      this.npcAvatar = null;
    }
  }

  /** Every live water shot drags a shrinking tail of droplets out of its back end. */
  private updateProjectileTrails(delta: number): void {
    this.projTrailAccum += delta;
    if (this.projTrailAccum < 45) return;
    this.projTrailAccum = 0;
    for (const child of this.arena.projectiles.getChildren()) {
      const proj = child as Projectile;
      if (!proj.active) continue;
      const key = proj.texture?.key;
      const dagger = key === 'proj-pressure-dagger';
      if (key !== 'proj-water' && !dagger) continue;
      const fx = proj.isFromPlayer ? this.pfx : this.nfx;
      const body = proj.body as Phaser.Physics.Arcade.Body | null;
      // Trail streams out of the back of the shot rather than puffing symmetrically.
      const back = body ? Math.atan2(-body.velocity.y, -body.velocity.x) : 0;
      fx.spray(proj.x, proj.y, dagger ? 3 : 2, {
        angle: back, spread: dagger ? 0.3 : 0.5,
        speed: dagger ? 55 : 40, size: dagger ? 2.4 : 2.8,
        life: 280, fall: 14, depth: 4,
      });
    }
  }

  // ── Living water surfaces ────────────────────────────────────────────────

  /** Track a puddle this kit created so its Graphics gets repainted every frame. */
  private trackPool(p: WaterPuddleLike, g: Phaser.GameObjects.Graphics, owner: 'player' | 'npc'): void {
    this.paintedPools.push({ p, g, seed: Math.random() * 10, owner });
  }

  /**
   * Repaints every puddle this kit owns as a live pool. ArenaScene owns the puddle lifecycle
   * and destroys the Graphics on expiry, so a dead Graphics is the signal to stop tracking.
   */
  private updatePools(): void {
    for (let i = this.paintedPools.length - 1; i >= 0; i--) {
      const pool = this.paintedPools[i];
      if (!pool.g.active) { this.paintedPools.splice(i, 1); continue; }
      const tint = pool.owner === 'player' ? this.pcol : this.ncol;
      // Shallow puddles fade out over their last 400ms rather than blinking away.
      const left = pool.p.expiresAt - this.lastTime;
      const alpha = left < 400 ? Math.max(0, left / 400) : 1;
      pool.g.clear();
      WaterFx.drawPool(pool.g, tint, pool.p.x, pool.p.y, pool.p.radius, this.worldT, alpha, pool.seed);
    }
  }

  // ── Sulphur (divine perk) ────────────────────────────────────────────────

  /** True while that side is playing water with Sulphur equipped. */
  private hasSulphur(owner: 'player' | 'npc'): boolean {
    const isWater = owner === 'player' ? this.arena.isPlayerWater() : this.arena.isNpcWater();
    return isWater && this.arena.hasPerk(owner, 'sulphur');
  }

  /** Pressure held by a geyser right now, 0–100. Zero for anything that isn't building any. */
  private pressureOf(g: Geyser): number {
    return (this.sulphurPressure.get(g) as number) ?? 0;
  }

  /**
   * Capped geysers build sulphurous pressure while they stand. Run for both sides every frame
   * so an online opponent's springs charge on our sim too — the eruption is read off this.
   */
  private tickSulphurPressure(_time: number, delta: number): void {
    const dt = delta / 1000;
    for (const owner of ['player', 'npc'] as const) {
      if (!this.hasSulphur(owner)) continue;
      for (const g of this.arena.geysers) {
        if (g.owner !== owner) continue;
        this.sulphurPressure.set(g,
          Math.min(SULPHUR_PRESSURE_MAX, this.pressureOf(g) + SULPHUR_PRESSURE_PER_SEC * dt));
      }
    }
  }

  /**
   * The eruption: everything the spring had been holding goes into whoever stepped on it, as a
   * speed boost worth its stored pressure for 8s. The geyser is spent — this is the whole
   * trade, a slow-charging launch pad you have to build in advance and can only cash once.
   */
  private eruptSulphur(time: number, g: Geyser, owner: 'player' | 'npc'): void {
    const pressure = Math.round(this.pressureOf(g));
    const f = owner === 'player' ? this.arena.player : this.arena.npc;
    const fx = owner === 'player' ? this.pfx : this.nfx;

    this.sulphurBoost[owner] = { until: time + SULPHUR_BOOST_MS, mult: 1 + pressure / 100 };
    this.sulphurPressure.delete(g);
    this.arena.removeGeyser(g);

    // The blowout: a tall crown out of the vent, spray flung wide, and a ring off the rim.
    fx.crown(g.x, g.y, g.radius * 1.5, 16, 5);
    fx.spray(g.x, g.y, 20, { speed: 320, size: 3.4, life: 620, fall: -40, depth: 6 });
    this.arena.scene.cameras.main.shake(200, 0.006);
    this.arena.showFloatingText(f.x, f.y - 40, `🟡 SULPHUR +${pressure}%`,
      pressure >= 80 ? '#ffee44' : '#ddcc66');
  }

  /**
   * Repaints every geyser as a spring: a churning pool with a fountain standing in it. The
   * fountain's height tracks the geyser's remaining charges, so "this one is nearly spent"
   * is legible from across the arena instead of only from a shrunken sprite.
   */
  private updateGeyserArt(): void {
    for (const gey of this.arena.geysers) {
      const g = gey.sprite as Phaser.GameObjects.Graphics;
      if (typeof g.clear !== 'function' || !g.active) continue;
      const tint = gey.owner === 'player' ? this.pcol : this.ncol;
      const charges = (this.geyserCharges.get(gey) as number) ?? 2;
      // Sulphur: the spring is capped and loading. Its jets grow with the pressure instead of
      // shrinking with its charges, so "this one is nearly ready" is the thing you can see.
      const sulphur = this.hasSulphur(gey.owner);
      const pressure = sulphur ? this.pressureOf(gey) / SULPHUR_PRESSURE_MAX : 0;
      g.clear();

      WaterFx.drawPool(g, tint, gey.x, gey.y, gey.radius, this.worldT * 1.6, 0.9, gey.x * 0.01);

      if (sulphur) {
        // A brimstone crust over the pool, brightening as it loads, and a bubble ring on top.
        g.fillStyle(tint(0xccaa33), 0.2 + 0.35 * pressure);
        g.fillCircle(gey.x, gey.y, gey.radius * 0.86);
        g.lineStyle(2 + 2 * pressure, tint(0xffee44), 0.35 + 0.5 * pressure);
        g.strokeCircle(gey.x, gey.y, gey.radius * (0.92 + Math.sin(this.worldT * 4) * 0.03));
        const bubbles = 3 + Math.round(pressure * 6);
        for (let i = 0; i < bubbles; i++) {
          const a = this.worldT * 1.4 + (i / bubbles) * Math.PI * 2;
          const rr = gey.radius * (0.25 + 0.5 * ((this.worldT * 0.5 + i / bubbles) % 1));
          g.fillStyle(tint(0xffff99), 0.5 * (1 - rr / gey.radius));
          g.fillCircle(gey.x + Math.cos(a) * rr, gey.y + Math.sin(a) * rr * 0.6,
            1.6 + 1.8 * pressure);
        }
      }

      // Fountain: four jets rising out of the middle, swaying out of phase. Height tracks the
      // remaining charges, so a spent spring is visibly guttering before it disappears.
      const power = sulphur ? 0.35 + 0.95 * pressure : charges >= 2 ? 1 : 0.6;
      for (let i = 0; i < 4; i++) {
        const p = this.worldT * 3.2 + i * 1.6;
        const ox = (i - 1.5) * gey.radius * 0.3;
        const h = gey.radius * (1.35 + Math.sin(p) * 0.35) * power;
        waterRibbonLayered(
          g, tint, gey.x + ox, gey.y + gey.radius * 0.2,
          -Math.PI / 2, h, gey.radius * 0.19 * power, Math.sin(p * 0.8) * 9, 1,
        );
      }
    }
  }

  /** Slipstream: a surge of water dragged along with the player while they run on their own water. */
  private updateSlipstreamSurf(delta: number): void {
    const { player, scene } = this.arena;
    if (this.slipstreamActive) {
      // Depth 2 keeps it beneath the geyser surge, so the two stack into one silhouette.
      if (!this.slipstreamSurf) this.slipstreamSurf = new WaterSurf(scene, this.pcol, 38, 0.8, 2, 9);
      this.slipstreamSurf.update(delta, player.x, player.y, player.alpha);
    } else if (this.slipstreamSurf) {
      this.slipstreamSurf.destroy();
      this.slipstreamSurf = null;
    }

    if (this.playerInGeyser) {
      if (!this.geyserSurf) this.geyserSurf = new WaterSurf(scene, this.pcol, 46, 1.15, 3, 11);
      this.geyserSurf.update(delta, player.x, player.y, player.alpha);
    } else if (this.geyserSurf) {
      this.geyserSurf.destroy();
      this.geyserSurf = null;
    }
  }

  // ── Splash (E) ───────────────────────────────────────────────────────────

  /**
   * Splash rains water down at the cursor for 2s, dropping a fresh pool every 150ms. With the
   * Tidal Pool upgrade the last drop of the sequence lands far bigger and sticks for 5s.
   */
  private updatePlayerSplash(time: number, delta: number): void {
    if (time >= this.splashActiveUntil) return;
    this.splashDropAccum += delta;
    if (this.splashDropAccum < 150) return;
    this.splashDropAccum -= 150;
    this.splashDropCount++;

    const { scene, player } = this.arena;
    const mx = this.lastMouseX, my = this.lastMouseY;
    const isFinal = this.arena.hasUpgrade('e') && (time + 150 >= this.splashActiveUntil);

    if (this.arena.hasPerk('player', 'stalagmite')) {
      this.spawnStalagmite(time, mx, my, isFinal, 'player');
      return;
    }

    const radius = splashOf(player, (isFinal ? 54 : 36) * this.tides.poolScale('player'));
    const duration = (isFinal ? 5000 : 1000) * this.poolLife('player');
    const g = scene.add.graphics().setDepth(2);
    const p: WaterPuddleLike = {
      sprite: g, expiresAt: time + duration,
      x: mx, y: my, radius, tickAccum: 0, owner: 'player', kind: 'puddle',
    };
    this.arena.puddles.push(p);
    this.trackPool(p, g, 'player');

    // The water arrives from above — a crown thrown up out of the impact, not a disc fading in.
    this.pfx.crown(mx, my, radius * (isFinal ? 1.15 : 0.85), isFinal ? 14 : 9, 3);
    this.pfx.spray(mx, my, isFinal ? 14 : 6, {
      speed: isFinal ? 180 : 110, size: isFinal ? 3.4 : 2.6,
      life: 460, fall: radius, depth: 5,
    });
    if (isFinal) {
      this.pfx.ring(mx, my, 12, radius * 1.9, WATER.pale, 460, 5, 4);
      this.pfx.mist(mx, my, 3, radius * 0.8, 3);
      this.arena.showFloatingText(mx, my - 26, '🌊 TIDAL POOL', '#bbeeff');
      this.arena.scene.cameras.main.shake(110, 0.003);
    }
    // A wet ribbon connecting caster to cursor sells that the player threw the water there.
    this.pfx.waterJet(player.x, player.y, Math.atan2(my - player.y, mx - player.x),
      Math.min(150, Phaser.Math.Distance.Between(player.x, player.y, mx, my)), 4);
  }

  private updateNpcSplash(time: number, delta: number): void {
    if (time >= this.npcSplashActiveUntil) return;
    this.npcSplashDropAccum += delta;
    if (this.npcSplashDropAccum < 150) return;
    this.npcSplashDropAccum -= 150;

    const { scene, player, npc } = this.arena;
    const miss = this.arena.npcAimOffsetDeg * 2.2; // ~0 on Nightmare, ~110 on Easy
    const sx = player.x + Phaser.Math.Between(-miss, miss);
    const sy = player.y + Phaser.Math.Between(-miss, miss);

    const radius = splashOf(npc, 36 * this.tides.poolScale('npc'));
    const g = scene.add.graphics().setDepth(2);
    const p: WaterPuddleLike = {
      sprite: g, expiresAt: time + 1000 * this.poolLife('npc'),
      x: sx, y: sy, radius, tickAccum: 0, owner: 'npc', kind: 'puddle',
    };
    this.arena.puddles.push(p);
    this.trackPool(p, g, 'npc');

    this.nfx.crown(sx, sy, splashOf(npc, 31), 9, 3);
    this.nfx.spray(sx, sy, 6, { speed: 110, size: 2.6, life: 460, fall: splashOf(npc, 36), depth: 5 });
    this.nfx.waterJet(npc.x, npc.y, Math.atan2(sy - npc.y, sx - npc.x),
      Math.min(150, Phaser.Math.Distance.Between(npc.x, npc.y, sx, sy)), 4);
  }

  /** Stalagmite perk: Splash drops spikes instead of pools, the last one molten. */
  private spawnStalagmite(time: number, x: number, y: number, isLava: boolean, owner: 'player' | 'npc'): void {
    const { scene } = this.arena;
    const radius = splashOf(owner === 'player' ? this.arena.player : this.arena.npc, isLava ? 54 : 36);
    const oc = owner === 'player' ? this.pcol : this.ncol;
    const color = isLava ? oc(0xff6600) : oc(WATER.cyan);
    const g = scene.add.graphics().setDepth(3);
    // Wet base first so the spike looks driven up through standing water.
    g.fillStyle(isLava ? oc(0x662200) : oc(WATER.deep), 0.45);
    g.fillEllipse(x, y + radius * 0.3, radius * 1.5, radius * 0.5);
    g.fillStyle(color, isLava ? 0.85 : 0.8);
    g.fillTriangle(x, y - radius * 0.9, x - radius * 0.45, y + radius * 0.4, x + radius * 0.45, y + radius * 0.4);
    g.fillStyle(isLava ? oc(0xffcc44) : oc(WATER.foam), 0.9);
    g.fillTriangle(x - radius * 0.06, y - radius * 0.8, x - radius * 0.2, y + radius * 0.2, x + radius * 0.08, y + radius * 0.2);

    this.arena.puddles.push({
      sprite: g, expiresAt: time + (isLava ? 8000 : 3000),
      x, y, radius, tickAccum: 0, owner, kind: 'stalagmite', lavaFinal: isLava,
    });

    // One-time AOE hit on spawn
    const impact = isLava ? 7 : 4;
    for (const enemy of this.arena.enemies) {
      if (!enemy.active || enemy.hp <= 0) continue;
      if (Phaser.Math.Distance.Between(x, y, enemy.x, enemy.y) <= radius * 0.8) {
        enemy.takeDamage(impact);
        this.arena.spawnHitFlash(enemy.x, enemy.y, color);
      }
    }
    this.pfx.crown(x, y, radius * 0.8, 8, 3);
    this.arena.showFloatingText(x, y - 20, isLava ? '🌋 STALAGMITE' : '⛰️ STALAGMITE', isLava ? '#ff6600' : '#55ddff');
  }

  // ── Pain Rain (Q) ────────────────────────────────────────────────────────

  /** Ground marker a falling Pain Rain drop leaves while it is still in the air. */
  createRainMarker(x: number, y: number, radius: number, owner: 'player' | 'npc'): Phaser.GameObjects.Graphics {
    const g = this.arena.scene.add.graphics().setDepth(7);
    WaterFx.drawRainMarker(g, owner === 'player' ? this.pcol : this.ncol, x, y, radius);
    return g;
  }

  /** A single Pain Rain drop landing. Deliberately one cheap animation — 200 of these fire. */
  rainImpact(x: number, y: number, radius: number, owner: 'player' | 'npc'): void {
    (owner === 'player' ? this.pfx : this.nfx).dropImpact(x, y, radius);
  }

  /** Squall Splashes (Q+): a drop that lands hard enough to leave a 5s tidal pool behind. */
  spawnSquallPool(x: number, y: number): void {
    const scale = splashOf(this.arena.player, this.tides.poolScale('player'));
    this.spawnOwnedPool('player', x, y, 54 * scale, 5000);
    this.pfx.crown(x, y, 58 * scale, 12, 3);
    this.pfx.ring(x, y, 10, 92 * scale, WATER.foam, 420, 4, 4);
  }

  /** A plain water pool for that side: pushed into the shared puddle list and painted live. */
  private spawnOwnedPool(owner: 'player' | 'npc', x: number, y: number, radius: number, ms: number): WaterPuddleLike {
    const g = this.arena.scene.add.graphics().setDepth(2);
    const p: WaterPuddleLike = {
      sprite: g, expiresAt: this.arena.scene.time.now + ms,
      x, y, radius, tickAccum: 0, owner, kind: 'puddle',
    };
    this.arena.puddles.push(p);
    this.trackPool(p, g, owner);
    return p;
  }

  // ── Bubble Barrage + perks (WaterTides) — arena hooks ───────────────────

  /** Bubble Barrage (alt Q) cast, from either side's CastContext. */
  doBubbleBarrage(owner: 'player' | 'npc', tx: number, ty: number): void {
    this.tides.doBubbleBarrage(owner, tx, ty);
  }

  /** Tide Run (R) cast, from either side's CastContext. */
  doTideRun(owner: 'player' | 'npc', tx: number, ty: number): void {
    this.wave.start(owner, tx, ty);
  }

  /** Bot read: the bot's wave is carrying the player (so Splash and the dagger cannot miss). */
  npcTideHoldsPlayer(): boolean {
    return this.arena.isNpcWater() && this.wave.npcHoldsPlayer();
  }

  /** Bot read: the bot has Tide Split and its wave holds the player long enough to burst. */
  npcTideSplitReady(): boolean {
    return this.arena.isNpcWater() && this.arena.hasNpcUpgrade('r') && this.wave.npcSplitReady();
  }

  /** Online: replay the opponent's presses that never touch a cooldown. */
  replayNet(id: string): void {
    if (id === 'wtr-split') this.wave.split('npc');
  }

  /** An area hit landed — bubbles latched inside it take it too. */
  notifyAoe(cx: number, cy: number, radius: number, damage: number, owner: 'player' | 'npc'): void {
    this.tides.notifyAoe(cx, cy, radius, damage, owner);
  }

  /** Poseidon: the player dodged. Returns the ride's speed mult and length, or null without the perk. */
  startWaveRide(): { speedMult: number; ms: number } | null {
    return this.tides.startWaveRide() ? { speedMult: this.tides.rideSpeedMult, ms: this.tides.rideMs } : null;
  }

  /** Bot synergy: the player wears 2+ of the bot's bubbles, so a Splash downpour pays double. */
  npcBubbleSplashReady(): boolean {
    return this.arena.isNpcWater() && this.tides.npcBubbleSplashReady();
  }

  // ── Pressure Dagger visuals ──────────────────────────────────────────────

  /**
   * The blade taking shape while F is held: water dragged in from around the caster and
   * compressed into a lance that lengthens and darkens with each pressure tier.
   */
  private updateDaggerCharge(time: number): void {
    const { player, scene } = this.arena;
    if (!this.daggerCharging) {
      if (this.daggerGfx) { this.daggerGfx.destroy(); this.daggerGfx = null; }
      return;
    }
    if (!this.daggerGfx) this.daggerGfx = scene.add.graphics().setDepth(7);
    const g = this.daggerGfx;
    g.clear();

    const held = (time - this.daggerChargeStart) * this.chargeRate();
    const ratio = Math.min(1, held / 2000);
    const level = held >= 2000 ? 2 : held >= 1000 ? 1 : 0;
    const aim = Math.atan2(this.lastMouseY - player.y, this.lastMouseX - player.x);
    const hx = player.x + Math.cos(aim) * 26;
    const hy = player.y + Math.sin(aim) * 26;

    // Water still being hauled in from the caster's flanks.
    for (let i = 0; i < 5; i++) {
      const a = aim + Math.PI + (i - 2) * 0.5 + Math.sin(this.worldT * 3 + i) * 0.15;
      const d = 42 - ratio * 16;
      g.fillStyle(this.pcol(WATER.cyan), 0.55);
      waterRibbon(g, player.x + Math.cos(a) * d, player.y + Math.sin(a) * d, aim, d * 0.55, 2.4);
    }

    // The lance itself — longer and denser as the pressure climbs.
    const bladeLen = 22 + ratio * 26 + level * 8;
    const bladeW = 5 + ratio * 3.5;
    g.fillStyle(this.pcol(level === 2 ? WATER.abyss : WATER.deep), 0.9);
    waterRibbon(g, hx, hy, aim, bladeLen, bladeW);
    g.fillStyle(this.pcol(level >= 1 ? WATER.bright : WATER.blue), 0.9);
    waterRibbon(g, hx, hy, aim, bladeLen * 0.88, bladeW * 0.6);
    g.fillStyle(this.pcol(WATER.white), 0.75 + Math.sin(this.worldT * 14) * 0.2);
    waterRibbon(g, hx + Math.cos(aim) * bladeLen * 0.3, hy + Math.sin(aim) * bladeLen * 0.3, aim, bladeLen * 0.4, bladeW * 0.24);

    // Pressure collar clamping down on the blade's root at max charge.
    if (level === 2) {
      g.lineStyle(2.5, this.pcol(WATER.white), 0.55 + Math.sin(this.worldT * 16) * 0.3);
      g.strokeCircle(hx, hy, 11 + Math.sin(this.worldT * 16) * 1.6);
    }
  }

  // ── Pressure Dagger: width + Storm Front (F+) ──────────────────────────────

  /**
   * A charged lance is wider than its physics body can follow once it is rotated, so the kit
   * sweeps its own rectangle against every enemy. The hit set keeps it to one hit per body.
   */
  private sweepWideDagger(proj: Projectile): void {
    const width = this.daggerWidths.get(proj) ?? 1;
    if (width <= 1.05) return;
    const body = proj.body as Phaser.Physics.Arcade.Body | null;
    if (!body) return;
    const ang = Math.atan2(body.velocity.y, body.velocity.x);
    const cos = Math.cos(ang), sin = Math.sin(ang);
    const hitSet = this.daggerHitSets.get(proj);
    for (const t of this.arena.enemies) {
      if (!t.active || t.hp <= 0 || hitSet?.has(t) || !this.arena.isTargetable(t)) continue;
      const dx = t.x - proj.x, dy = t.y - proj.y;
      const along = dx * cos + dy * sin, lat = -dx * sin + dy * cos;
      if (Math.abs(along) > DAGGER_HALF_LEN + 16 || Math.abs(lat) > DAGGER_HALF_W * width + 14) continue;
      this.onDaggerHitNpc(proj, t);
    }
  }

  /** Storm Front: a max-charge lance lays Splash pools along its whole flight. */
  private dropStormPools(proj: Projectile, b: Phaser.Geom.Rectangle): void {
    const last = this.stormTrail.get(proj);
    if (!last) return;
    if (Phaser.Math.Distance.Between(last.x, last.y, proj.x, proj.y) < STORM_POOL_SPACING) return;
    last.x = proj.x;
    last.y = proj.y;
    if (!Phaser.Geom.Rectangle.Contains(b, proj.x, proj.y)) return;
    const r = splashOf(this.arena.player, STORM_POOL_RADIUS * this.tides.poolScale('player'));
    this.spawnOwnedPool('player', proj.x, proj.y, r, STORM_POOL_MS);
    this.pfx.crown(proj.x, proj.y, r * 0.85, 8, 3);
  }

  // Called from applyProjectileToNpc when proj-pressure-dagger (player-fired) hits NPC
  onDaggerHitNpc(proj: Projectile, target: Fighter): void {
    const hitSet = this.daggerHitSets.get(proj);
    if (!hitSet || hitSet.has(target)) return;
    hitSet.add(target);

    const baseDmg = ((proj as any).baseDmg as number) ?? proj.damage;
    const totalDmg = baseDmg;
    target.takeDamage(totalDmg, { pierce: true });
    const level = this.daggerLevels.get(proj) ?? 0;

    // A pierce throws water out the far side, so the fan points along the shot's travel.
    const body = proj.body as Phaser.Physics.Arcade.Body | null;
    const through = body ? Math.atan2(body.velocity.y, body.velocity.x) : 0;
    this.pfx.spray(target.x, target.y, 8 + level * 5, {
      angle: through, spread: 0.7, speed: 190 + level * 70,
      size: 2.8 + level * 0.5, life: 460, fall: 60, depth: 8,
    });
    this.pfx.ring(target.x, target.y, 6, 38 + level * 14, WATER.white, 300, 4, 8);
    this.noteDamageDealtByPlayer(totalDmg);
    // Water Mastery — Laminar Surgeon: every body a full-pressure lance goes through.
    if (level === 2) this.arena.recordMasteryStat('daggerSplits', 1);
    // Projectile is NOT deactivated — kit's update() handles out-of-bounds cleanup
  }

  // Called from water-cut hit path in applyProjectileToNpc
  onWaterCutHit(target: Fighter, attacker: 'player' | 'npc', proj?: Projectile): void {
    const fx = attacker === 'player' ? this.pfx : this.nfx;
    this.tides.onCutLanded(target, attacker, proj);
    // Lance: the cut feeds the dagger. The opponent's cooldowns are their own sim's business online.
    if (this.arena.hasFocus(attacker, 'water-lance') && !(attacker === 'npc' && this.arena.isOnline)) {
      this.fighterFor(attacker).reduceCooldown('pressure-dagger', LANCE_CUT_REFUND_MS);
    }
    const upgraded = attacker === 'player' ? this.arena.hasUpgrade('click') : this.arena.hasNpcUpgrade('click');
    if (!upgraded && this.arena.hasFocus(attacker, 'water-splash')) {
      // Splash focus: a cut soaks everyone round the one it hit, for half of it.
      const r = splashOf(this.fighterFor(attacker), CUT_SPLASH_RADIUS);
      fx.splash(target.x, target.y, r, { drops: 10, mist: 0, wet: false, duration: 280, depth: 8 });
      this.arena.dealAoeDamageFromOwner(target.x, target.y, r,
        Math.max(1, Math.round((proj?.damage ?? 8) * SPLASH_CUT_SHARE)), attacker, target);
      return;
    }
    if (!upgraded) {
      fx.splash(target.x, target.y, 34, { drops: 7, mist: 0, wet: false, duration: 240, depth: 8 });
      return;
    }
    // Click+: the cut bursts on impact, and everyone else in the splash takes the cut too.
    const splashR = splashOf(attacker === 'player' ? this.arena.player : this.arena.npc, CUT_SPLASH_RADIUS);
    fx.splash(target.x, target.y, splashR, { drops: 10, mist: 0, wet: false, duration: 280, depth: 8 });
    this.arena.dealAoeDamageFromOwner(target.x, target.y, splashR, proj?.damage ?? 8, attacker, target);
  }

  onFighterDefeated(_f: Fighter): void {
    // Nothing of water's is pinned to a body any more — the wave lets go of the dead itself.
  }

  // Called after a new geyser is pushed to arena.geysers — registers 2 charges
  registerGeyser(g: Geyser): void {
    this.geyserCharges.set(g, 2);
  }

  // Called from water damage paths to track boiling extension
  noteDamageDealtByPlayer(_amount: number): void {
    // no-op: boiling system removed
  }

  isDaggerCharging(): boolean {
    return this.daggerCharging;
  }

  /** 0–1 fill for the Splash HUD card: full while the 2s downpour is running. */
  isSplashActive(time: number): boolean {
    return time < this.splashActiveUntil;
  }

  replenishGeyserCharges(): void {
    for (const g of this.arena.geysers) {
      if (g.owner !== 'player') continue;
      const charges = (this.geyserCharges.get(g) as number) ?? 2;
      if (charges >= 2) continue;
      const newCharges = charges + 1;
      this.geyserCharges.set(g, newCharges);
      if (newCharges === 2) {
        g.radius = Math.round(g.radius / 0.65);
        this.pfx.waterSpout(g.x, g.y, g.radius * 0.32, g.radius * 1.6, 5);
      }
      this.arena.showFloatingText(g.x, g.y - 20, '+1 CHARGE', '#aaffff');
    }
  }

  // ── Water Mastery ─────────────────────────────────────────────────────────

  /**
   * Every water contribution to the local player's speed: Slipstream's 25% while standing in
   * your own water, and a live Sulphur eruption. Pulled by ArenaScene before movement resolves.
   */
  getPlayerSpeedMult(): number {
    let m = this.slipstreamActive ? SLIPSTREAM_SPEED_MULT : 1;
    if (this.arena.hasFocus('player', 'water-riptide') && this.inOwnWater('player')) m *= RIPTIDE_WET_SPEED;
    const boost = this.sulphurBoost.player;
    if (this.arena.scene.time.now < boost.until) m *= boost.mult;
    return m;
  }

  /** The npc's side of the same, so an eruption reads on their sim too. Sulphur only. */
  getNpcSpeedMult(): number {
    const boost = this.sulphurBoost.npc;
    const wet = this.arena.hasFocus('npc', 'water-riptide') && this.inOwnWater('npc') ? RIPTIDE_WET_SPEED : 1;
    return (this.arena.scene.time.now < boost.until ? boost.mult : 1) * wet;
  }

  /** 0–1 cooldown fill for the mastery Bubble Barrage's HUD card. */
  getSiphonCooldownRatio(time: number): number {
    return Math.min(1, (time - this.bubbleLastCastAt) / MASTERY_BUBBLE_COOLDOWN_MS);
  }

  /** The ability slot the mastery Bubble Barrage is bound over this match, or null. */
  private masteryBubbleSlot(): string | null {
    for (const slot of ['e', 'r', 'f', 'q']) {
      if (this.arena.masteryBindFor(slot) === MASTERY_BUBBLE_ID) return slot;
    }
    return null;
  }

  private tryCastMasteryBubbles(time: number, aim: number, mouseX: number, mouseY: number): void {
    if (time - this.bubbleLastCastAt < MASTERY_BUBBLE_COOLDOWN_MS) return;
    const { player } = this.arena;
    this.bubbleLastCastAt = time;
    this.playerAvatar?.play('sweep', aim);
    this.tides.doBubbleBarrage('player', mouseX, mouseY, MASTERY_BUBBLE_COUNT, MASTERY_BUBBLE_CONE_HALF, false);
    this.pfx.muzzleSpray(player.x + Math.cos(aim) * 26, player.y + Math.sin(aim) * 26, aim, 1.1);
    this.arena.broadcastMasteryCast(MASTERY_BUBBLE_ID);
  }

  /** Online replay: the remote water player blew the mastery's bubbles. */
  doNpcSiphon(tx: number, ty: number): void {
    const { npc } = this.arena;
    this.npcAvatar?.play('sweep', Math.atan2(ty - npc.y, tx - npc.x));
    this.tides.doBubbleBarrage('npc', tx, ty, MASTERY_BUBBLE_COUNT, MASTERY_BUBBLE_CONE_HALF, false);
  }

  private fighterFor(owner: 'player' | 'npc'): Fighter {
    return owner === 'player' ? this.arena.player : this.arena.npc;
  }

  private inOwnWater(owner: 'player' | 'npc'): boolean {
    const f = this.fighterFor(owner);
    return !!f && this.arena.puddles.some(
      (p) => p.owner === owner && (p.kind === undefined || p.kind === 'puddle')
        && Phaser.Math.Distance.Between(p.x, p.y, f.x, f.y) <= p.radius,
    );
  }

  /** How much longer that side's Splash pools stand. */
  private poolLife(owner: 'player' | 'npc'): number {
    return this.arena.hasFocus(owner, 'water-splash') ? SPLASH_POOL_LIFE : 1;
  }

  private chargeRate(): number {
    return this.arena.hasFocus('player', 'water-lance') ? LANCE_CHARGE_RATE : 1;
  }

  /** What a focus makes of Pressure Dagger's damage. */
  daggerMult(owner: 'player' | 'npc'): number {
    if (this.arena.hasFocus(owner, 'water-lance')) return 1.5;
    return this.arena.hasFocus(owner, 'water-splash') ? 0.7 : 1;
  }

  /** Slipstream: recomputed each frame so the buff drops the instant the player leaves the water. */
  private tickSlipstream(): void {
    const { player } = this.arena;
    // Only plain water counts — perk stalagmites and foreign puddles (lava, toxic, abyss) don't.
    const wet = this.inOwnWater('player');
    if (wet && !this.slipstreamActive) {
      this.arena.showFloatingText(player.x, player.y - 30, '🌊 Slipstream', '#66ddff');
      this.pfx.ring(player.x, player.y, 8, 52, WATER.foam, 340, 4, 4);
    }
    this.slipstreamActive = wet;
  }

  // ── Private helpers ───────────────────────────────────────────────────────

  private consumeGeyserCharge(g: Geyser): void {
    const charges = ((this.geyserCharges.get(g) as number) ?? 2) - 1;
    this.geyserCharges.set(g, charges);

    if (charges === 1) {
      g.radius = Math.round(g.radius * 0.65);
      this.arena.showFloatingText(g.x, g.y - 20, 'WEAK', '#55ccaa');
      this.pfx.mist(g.x, g.y, 3, g.radius, 3);
    } else if (charges <= 0) {
      // Last gasp: the spring coughs up what it has left and drains away.
      this.pfx.waterSpout(g.x, g.y, g.radius * 0.4, g.radius * 1.4, 5);
      this.pfx.wetPatch(g.x, g.y, g.radius);
      this.arena.removeGeyser(g);
      this.arena.showFloatingText(g.x, g.y - 20, 'DEPLETED', '#55aaaa');
    }
  }
}
