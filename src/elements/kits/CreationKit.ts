import Phaser from 'phaser';
import { splashOf, type Fighter } from '../../entities/Fighter';
import type { Projectile } from '../../combat/Projectile';
import { Sfx } from '../../audio';
import { FONT_DISPLAY, FONT_UI } from '../../ui/Theme';
import { BaseAvatar, TAU } from './ElementVisuals';
import { makeSkinAvatar } from './skins/SkinAvatars';
import type { KitArenaApi, KitBot, KitModule, Owner } from './KitModule';
import { CREATION, CreationAvatar, CreationFx } from './CreationVisuals';
import {
  ELECTRIC, NEXUS_PURPLE, drawBolt, drawChargePips, drawCogArmor, drawCogBomb, drawCogBug, drawDrill, drawDust,
  drawElectricField, drawForcefield, drawHeldWeapon, drawItemIcon, drawJetPlume, drawOrbitalLaser, drawRocket,
  drawSawBlade, drawScrapBit, drawSparkShot, drawToyBot, type ToyBotKind,
} from './CreationCraftVisuals';
import {
  CREATION_ITEMS, CREATION_MATERIALS, CREATION_RECIPES, addKnowledgePoints, botNodes, canPay, getOwnedNodes,
  isCreationNodeId, recordRecipeFound,
  type CreationItemId, type CreationNodeId, type CreationRecipe,
} from '../../data/CreationTree';
import { CreationCraftMenu, CreationJournalPanel } from '../../ui/CreationJournal';
import { registerHpBarLayer } from '../../scenes/arena/HpBarLayers';

/**
 * Creation (revamped 2026-12-19) — a registered kit.
 *
 * - **Hotbar** (top of the screen, 8 slots): click a slot to pick an item; the next click uses it
 *   instead of firing rockets. Click weapons (Chainsaw, Zapper, Launcher) replace the click for
 *   {@link WEAPON_MS}.
 * - **Click** Rocket Spray: Dagger Spray's hold-to-fan / converge throw, drawn as rockets.
 * - **E** Scavenge, **R** Enhancements (cog health on `Fighter.cogHp`, rocket barrages, forcefield,
 *   jets), **F** Craft (the menu; a craft is the cast), **Q** Eureka (a Nexus + a knowledge point).
 * - The knowledge tree is persistent (`data/CreationTree.ts`); a bot gets a tree by difficulty,
 *   and the online remote's arrives as `crt-tree`.
 *
 * Online: each sim decides its own side's hits (`simulates`). The remote's rockets, item uses and
 * weapon shots arrive as relays, all `crt-` (`rk`, `it`, `wf`, `tree`); its Scavenge, Enhancements and
 * Eureka are the generic cast replay. Its summons run here for show and never hurt anyone.
 */

const BOTH: Owner[] = ['player', 'npc'];
type ColorFn = (base: number) => number;
type Pt = { x: number; y: number };

export const CREATION_ELEMENT_ID = 'creation';
export const CREATION_ID = {
  click: 'crt-rocket',
  e: 'crt-scavenge',
  r: 'crt-enhance',
  f: 'crt-craft',
  q: 'crt-eureka',
};

/** What `ArenaScene.registerKits()` lays on top of the shared adapter for this kit. */
export interface CreationExtras {
  /** Under the top health bar, where the hotbar sits. */
  stripTop(): number;
  hasPerk(owner: Owner, perkId: string): boolean;
}

// ── Numbers ────────────────────────────────────────────────────────────────

const HOTBAR = 8;
const WEAPON_MS = 12000;
const ROCKET_DMG = 8;
const ROCKET_SPEED = 620;
const ROCKET_TIER_MS = 600;

// ── Focuses ──────────────────────────────────────────────────────────────────
/** Rocketeer. */
const ROCKETEER_TIER_MULT = 0.5;
const ROCKETEER_DMG_MULT = 1.4;
const ROCKETEER_EXTRA = 2;
const ROCKETEER_CRAFT_MULT = 0.65;
/** Workshop. */
const WORKSHOP_CRAFT_MULT = 1.25;
const WORKSHOP_BOT_LIFE = 1.5;
const WORKSHOP_ROCKET_MULT = 0.6;
const WORKSHOP_ARMOR_MULT = 0.6;
/** Ironclad. The knowledge tree already builds up to 125, so its share stops at a ceiling. */
const IRONCLAD_ARMOR_MULT = 1.7;
const IRONCLAD_ARMOR_MAX = 160;
const IRONCLAD_BARRAGE_MULT = 0.65;
const IRONCLAD_EXTRA = 2;
const SCAV_MS = 2000;
const SCAV_TICK = 400;
const BUILD_MS = 5000;
const BARRAGE_MS = 3000;
const GEAR_MS = 4500;
const OVERCLOCK_MS = 8000;
const FIELD_CHARGES = 3;
const AUTOMATON_MS = 20000;

type WeaponKind = 'chainsaw' | 'zapper' | 'launcher';
const WEAPON_TIERS = 3;

interface Side {
  inv: CreationItemId[];
  selected: number;
  nodes: Set<CreationNodeId>;
  ptrWasDown: boolean;
  charging: boolean;
  chargeStart: number;
  /** Rockets for the cast about to happen (set by input / the bot just before the cast). */
  pendingRockets: number;
  pendingRecipe: { r: CreationRecipe; nexus: boolean } | null;
  weapon: { kind: WeaponKind; until: number; readyAt: number } | null;
  gearUntil: number;
  overclockUntil: number;
  scavStart: number;
  scavUntil: number;
  scavTickAt: number;
  scavHit: boolean;
  buildStart: number;
  buildMs: number;
  armorMax: number;
  armorAdded: number;
  armored: boolean;
  barrageAt: number;
  fieldCharges: number;
  fieldRechargeAt: number;
  fieldFlash: number;
  repulseCd: Map<Fighter, number>;
  boostUntil: number;
  boostReadyAt: number;
  burstHeld: boolean;
  flying: boolean;
  boostVx: number;
  boostVy: number;
  ramCd: Map<Fighter, number>;
  shredUntil: number;
  shredTier: number;
  shredTickAt: number;
  zapQueue: Array<{ at: number; x: number; y: number; dmg: number; big: boolean }>;
  volleys: number;
  botItemAt: number;
}

function makeSide(): Side {
  return {
    inv: [], selected: -1, nodes: new Set(), ptrWasDown: false, charging: false, chargeStart: 0,
    pendingRockets: 0, pendingRecipe: null, weapon: null, gearUntil: 0, overclockUntil: 0,
    scavStart: 0, scavUntil: 0, scavTickAt: 0, scavHit: false,
    buildStart: 0, buildMs: BUILD_MS, armorMax: 0, armorAdded: 0, armored: false, barrageAt: 0,
    fieldCharges: 0, fieldRechargeAt: 0, fieldFlash: 0, repulseCd: new Map(),
    boostUntil: 0, boostReadyAt: 0, burstHeld: false, flying: false, boostVx: 0, boostVy: 0, ramCd: new Map(),
    shredUntil: 0, shredTier: 0, shredTickAt: 0, zapQueue: [], volleys: 0, botItemAt: 0,
  };
}

interface Rocket {
  owner: Owner; x: number; y: number; vx: number; vy: number; dmg: number; scale: number;
  tx: number; ty: number; converged: boolean; hit: Set<Fighter>; blast: number;
  orbit: { until: number; ang: number; cd: Map<Fighter, number> } | null;
}
interface Lob {
  owner: Owner; sx: number; sy: number; tx: number; ty: number; born: number; ms: number; h: number;
  dmg: number; r: number; kind: 'rocket' | 'bomb'; field: number; scrap: boolean;
}
interface Laser { owner: Owner; x: number; y: number; r: number; born: number; ms: number; dmg: number; done: boolean; field: number }
interface Saw {
  owner: Owner; x: number; y: number; tx: number; ty: number; state: 'out' | 'hover' | 'back' | 'fly';
  vx: number; vy: number; until: number; electric: boolean; tick: number; r: number; dmg: number;
  cd: Map<Fighter, number>; rot: number; life: number; crafted: boolean;
}
interface Spark { owner: Owner; x: number; y: number; vx: number; vy: number; until: number; dmg: number }
interface Bomb {
  owner: Owner; kind: 'bomb' | 'shock' | 'shrapnel' | 'launch'; x: number; y: number; vx: number; vy: number;
  sx: number; sy: number; tx: number; ty: number; dmg: number; r: number; grow: boolean; t: number;
}
interface Field { owner: Owner; x: number; y: number; r: number; until: number; tickAt: number; dmg: number }
interface Bot {
  owner: Owner; kind: ToyBotKind | 'bug'; x: number; y: number; vx: number; vy: number; born: number; until: number;
  life: number; elite: boolean; cd: Map<Fighter, number>; zapAt: number; ang: number; t: number; dmg: number;
}
interface Snake { owner: Owner; x: number; y: number; vx: number; vy: number; trail: Pt[]; until: number; cd: Map<Fighter, number>; dmg: number }
interface Drill { owner: Owner; x: number; y: number; nextAt: number; until: number }
interface Scrap { owner: Owner; x: number; y: number; vx: number; vy: number; until: number; dmg: number; hit: Set<Fighter> }
interface Fx { kind: 'zap' | 'ring' | 'eureka' | 'dust'; x: number; y: number; x2: number; y2: number; born: number; ms: number; r: number; color: number }

let hpLayerRegistered = false;

export class CreationKit implements KitModule {
  readonly id = CREATION_ELEMENT_ID;
  private api: KitArenaApi & CreationExtras;
  private playerAvatar: BaseAvatar | null = null;
  private npcAvatar: BaseAvatar | null = null;
  private fxBy: Record<Owner, CreationFx | null> = { player: null, npc: null };

  private groundGfx: Phaser.GameObjects.Graphics | null = null;
  private bodyGfx: Phaser.GameObjects.Graphics | null = null;
  private airGfx: Phaser.GameObjects.Graphics | null = null;
  private uiGfx: Phaser.GameObjects.Graphics | null = null;
  private tipText: Phaser.GameObjects.Text | null = null;
  private slotTexts: Phaser.GameObjects.Text[] = [];
  private menu: CreationCraftMenu | null = null;
  private journal: CreationJournalPanel | null = null;
  private uiPress = false;
  /** 1–8 pick a hotbar slot (non-capturing, like the other kits' number keys). */
  private numKeys: Phaser.Input.Keyboard.Key[] = [];

  private sides: Record<Owner, Side> = { player: makeSide(), npc: makeSide() };
  private rockets: Rocket[] = [];
  private lobs: Lob[] = [];
  private lasers: Laser[] = [];
  private saws: Saw[] = [];
  private sparks: Spark[] = [];
  private bombs: Bomb[] = [];
  private fields: Field[] = [];
  private bots: Bot[] = [];
  private snakes: Snake[] = [];
  private drills: Drill[] = [];
  private scraps: Scrap[] = [];
  private fx: Fx[] = [];
  private preview: { n: number; x: number; y: number; tier: number; max: number; frac: number } | null = null;
  private treeSent = false;
  private barsMode = '';
  private t = 0;

  constructor(api: KitArenaApi & CreationExtras) {
    this.api = api;
    if (!hpLayerRegistered) {
      hpLayerRegistered = true;
      registerHpBarLayer({
        id: 'cog',
        place: 'pool',
        amount: (f) => f.cogHp,
        paint: (g, x, y, w, h, joined) => {
          g.fillStyle(0x6a7486, 1).fillRect(x, y, w, h);
          g.fillStyle(0xc8d2e0, 0.9).fillRect(x, y, w, Math.max(2, h * 0.14));
          // Gear teeth along the foot, so it reads as plating rather than a colour.
          g.fillStyle(0x3a4250, 1);
          for (let sx = x + 2; sx < x + w - 2; sx += 6) g.fillRect(sx, y + h - 3, 3, 3);
          if (joined) g.fillStyle(0x2a3040, 1).fillRect(x, y, 1.5, h);
        },
        label: (n) => `  ⚙${Math.ceil(n)}`,
      });
    }
  }

  // ── Small helpers ──────────────────────────────────────────────────────────

  private get now(): number { return this.api.scene.time.now; }
  private side(owner: Owner): Side { return this.sides[owner]; }
  private fighter(owner: Owner): Fighter { return owner === 'player' ? this.api.player : this.api.npc; }
  private alive(f: Fighter | null | undefined): f is Fighter { return !!f && f.active && f.hp > 0; }
  private get online(): boolean { return this.api.isOnline && !this.api.isInvasion; }
  private mx(x: number): number { return this.api.width - x; }
  private send(id: string): void { if (this.online) this.api.broadcast(id); }
  private col(owner: Owner): ColorFn { return (base) => this.api.color(owner, base); }
  private has(owner: Owner, n: CreationNodeId): boolean { return this.side(owner).nodes.has(n); }

  private isCreation(owner: Owner): boolean {
    if (owner === 'npc' && this.api.isInvasion) return false;
    return owner === 'player' ? this.api.elementId === CREATION_ELEMENT_ID : this.api.npcElementId === CREATION_ELEMENT_ID;
  }

  /** This sim decides `owner`'s hits: always our own; the npc's only when it is a local bot. */
  private simulates(owner: Owner): boolean {
    return owner === 'player' || (!this.api.isOnline && !this.api.isInvasion);
  }

  /** The remote's cast replayed on our sim: its kit relays carry what it did instead. */
  private isReplica(owner: Owner): boolean { return owner === 'npc' && this.online; }

  private targetsOf(owner: Owner): Fighter[] {
    if (owner === 'npc' && this.api.isInvasion) return [];
    const list = owner === 'player' ? this.api.enemies : this.api.player.bodies();
    return list.filter((f) => this.alive(f) && this.api.isTargetable(f));
  }

  private gfx(owner: Owner): CreationFx {
    let fx = this.fxBy[owner];
    if (!fx) { fx = new CreationFx(this.api.scene, this.col(owner)); this.fxBy[owner] = fx; }
    return fx;
  }

  private sfx(owner: Owner, name: string, x: number, rate = 1, volume = 0.6): void {
    Sfx.playAt(name, x, { rate, volume: owner === 'player' ? volume : volume * 0.7 });
  }

  private aimPoint(owner: Owner): Pt {
    const f = this.fighter(owner);
    if (owner === 'player') return { x: this.api.pointer.worldX, y: this.api.pointer.worldY };
    const tg = this.nearest(this.targetsOf(owner), f.x, f.y);
    return tg ? { x: tg.x, y: tg.y } : { x: f.x + Math.cos(f.facingAngle) * 100, y: f.y + Math.sin(f.facingAngle) * 100 };
  }

  private nearest(list: Fighter[], x: number, y: number, max = Infinity): Fighter | null {
    let best: Fighter | null = null;
    let bd = max;
    for (const f of list) {
      const d = Math.hypot(f.x - x, f.y - y);
      if (d < bd) { bd = d; best = f; }
    }
    return best;
  }

  private clamp(x: number, y: number, pad = 20): Pt {
    const b = this.api.bounds;
    return { x: Phaser.Math.Clamp(x, b.left + pad, b.right - pad), y: Phaser.Math.Clamp(y, b.top + pad, b.bottom - pad) };
  }

  private bodyR(f: Fighter): number { return (f.body as Phaser.Physics.Arcade.Body | null)?.halfWidth || 20; }

  // Tree-driven multipliers.
  private outMult(owner: Owner): number { return this.has(owner, 'ex2') ? 1.15 : 1; }
  private focus(owner: Owner, name: 'rocketeer' | 'workshop' | 'ironclad'): boolean {
    return this.api.hasFocus(owner, `creation-${name}`);
  }
  private focusCraft(owner: Owner): number {
    return this.focus(owner, 'rocketeer') ? ROCKETEER_CRAFT_MULT : this.focus(owner, 'workshop') ? WORKSHOP_CRAFT_MULT : 1;
  }
  private rocketMult(owner: Owner): number {
    return this.focus(owner, 'rocketeer') ? ROCKETEER_DMG_MULT : this.focus(owner, 'workshop') ? WORKSHOP_ROCKET_MULT : 1;
  }
  private armorFor(owner: Owner, base: number): number {
    if (this.focus(owner, 'ironclad')) return Math.max(base, Math.min(IRONCLAD_ARMOR_MAX, Math.round(base * IRONCLAD_ARMOR_MULT)));
    return this.focus(owner, 'workshop') ? Math.round(base * WORKSHOP_ARMOR_MULT) : base;
  }
  private craftMult(owner: Owner): number { return this.focusCraft(owner) * (this.has(owner, 'rs9') ? 1.2 : 1) * (this.has(owner, 'rs10') ? 1.2 : 1); }
  private weaponMult(owner: Owner): number { return this.craftMult(owner) * (this.has(owner, 'rs15') ? 1.3 : 1); }
  private craftRadius(owner: Owner): number { return this.has(owner, 'rs11') ? 2 : 1; }
  private botLife(owner: Owner): number { return (this.has(owner, 'rs12') ? 2 : 1) * (this.focus(owner, 'workshop') ? WORKSHOP_BOT_LIFE : 1); }
  private elite(owner: Owner): boolean { return this.has(owner, 'rs13'); }
  private brutal(owner: Owner): number { return this.has(owner, 'ch4') ? 1.6 : 1; }
  private overcharged(owner: Owner): boolean { return this.has(owner, 'en4') && this.side(owner).armored; }
  /** Crafted-item recycle chance. */
  private recycle(owner: Owner): number { return this.has(owner, 'rs3') ? 0.5 : this.has(owner, 'rs2') ? 0.33 : 0; }
  private nexusYield(owner: Owner): number { return this.has(owner, 'rs4') ? 3 : 2; }

  /** How long one charge tier takes for `owner` right now. */
  private tierMs(owner: Owner, base: number): number {
    const s = this.side(owner);
    let k = 1;
    if (this.has(owner, 'ch1')) k *= 0.75;
    if (this.has(owner, 'ch2')) k *= 0.73;
    if (this.has(owner, 'ch4')) k *= 1.8;
    if (s.gearUntil > this.now) k *= 0.5;
    if (this.overcharged(owner)) k *= 0.7;
    return base * k;
  }
  private instantCharge(owner: Owner): boolean { return this.side(owner).overclockUntil > this.now; }
  private rocketMaxTier(owner: Owner): number { return 5 + (this.has(owner, 'ch3') ? 1 : 0) + (this.focus(owner, 'rocketeer') ? ROCKETEER_EXTRA : 0); }
  private weaponMaxTier(owner: Owner): number { return WEAPON_TIERS + (this.has(owner, 'ch3') ? 1 : 0); }

  /** Every hit the Creation's own sim decides. */
  private hurt(owner: Owner, t: Fighter, base: number, x: number, y: number, aoe = false, dot = false): number {
    if (!this.simulates(owner) || !this.alive(t) || base <= 0) return 0;
    t.lastDamageOwner = owner;
    t.lastIncomingDamage = 0;
    t.takeDamage(Math.max(1, Math.round(base * this.outMult(owner))), { source: this.fighter(owner), sourceX: x, sourceY: y, aoe, dot });
    return Math.max(0, t.lastIncomingDamage);
  }

  private blast(owner: Owner, x: number, y: number, r: number, dmg: number, opts: { color?: number; quiet?: boolean } = {}): Fighter[] {
    const hit: Fighter[] = [];
    if (!opts.quiet) {
      this.gfx(owner).explosion(x, y, r, { shards: Math.round(r / 8), smoke: 2, core: opts.color ?? CREATION.ember, debris: false });
      this.sfx(owner, r > 70 ? 'explosion-medium' : 'explosion-small', x, 1, 0.5);
    }
    if (!this.simulates(owner)) return hit;
    for (const t of this.targetsOf(owner)) {
      if (Math.hypot(t.x - x, t.y - y) > r + this.bodyR(t) * 0.5) continue;
      this.hurt(owner, t, dmg, x, y, true);
      hit.push(t);
    }
    this.api.notifyAoe(x, y, r, owner, dmg);
    return hit;
  }

  private knock(t: Fighter, fromX: number, fromY: number, dist: number): void {
    if (t.netGhost) return;
    const a = Math.atan2(t.y - fromY, t.x - fromX);
    const p = this.clamp(t.x + Math.cos(a) * dist, t.y + Math.sin(a) * dist);
    (t.body as Phaser.Physics.Arcade.Body | null)?.reset(p.x, p.y);
  }

  // ── Inventory ──────────────────────────────────────────────────────────────

  inventoryOf(owner: Owner): CreationItemId[] { return this.side(owner).inv; }

  /** Add to the hotbar; what does not fit is lost. Returns how many fit. */
  private give(owner: Owner, id: CreationItemId, n = 1): number {
    const s = this.side(owner);
    let got = 0;
    for (let i = 0; i < n; i++) {
      if (s.inv.length >= HOTBAR) break;
      s.inv.push(id);
      got++;
    }
    if (got < n && owner === 'player') Sfx.play('ui-denied', { volume: 0.3 });
    return got;
  }

  private take(owner: Owner, id: CreationItemId, n = 1): boolean {
    const s = this.side(owner);
    // The hotbar shifts, so whatever was picked no longer points at the same item.
    s.selected = -1;
    for (let i = 0; i < n; i++) {
      const at = s.inv.indexOf(id);
      if (at < 0) return false;
      s.inv.splice(at, 1);
    }
    return true;
  }

  // ── Click: Rocket Spray ───────────────────────────────────────────────────

  doRockets(owner: Owner, tx: number, ty: number): void {
    if (this.isReplica(owner)) return;
    const s = this.side(owner);
    const n = s.pendingRockets > 0 ? s.pendingRockets : owner === 'npc' ? 3 : 1;
    s.pendingRockets = 0;
    this.fireRockets(owner, tx, ty, n);
    if (owner === 'player') this.send(`crt-rk:${Math.round(tx)}:${Math.round(ty)}:${n}`);
  }

  private fireRockets(owner: Owner, tx: number, ty: number, n: number): void {
    const f = this.fighter(owner);
    const lone = this.has(owner, 'rk5');
    const count = lone ? 1 : n;
    const charged = !lone && n > 1;
    const dmg = (lone ? 30 : ROCKET_DMG) * (this.has(owner, 'rk3') ? 1.5 : 1) * (charged ? this.brutal(owner) : 1) * this.rocketMult(owner);
    const blast = splashOf(f, this.has(owner, 'rk1') ? (lone ? 70 : 42) : 0);
    const base = Math.atan2(ty - f.y, tx - f.x);
    this.avatarOf(owner)?.play('sweep', base, 300 + count * 30);
    this.sfx(owner, 'grenade-throw', f.x, 1.3, 0.45);
    if (this.has(owner, 'rk2')) {
      // Barrage Rockets: up into the air, down on the cursor.
      for (let i = 0; i < count; i++) {
        const off = (i - (count - 1) / 2) * 34;
        const p = this.clamp(tx + Math.cos(base + Math.PI / 2) * off, ty + Math.sin(base + Math.PI / 2) * off);
        this.lobs.push({
          owner, sx: f.x, sy: f.y - 16, tx: p.x, ty: p.y, born: this.now + i * 50, ms: 620, h: 150,
          dmg, r: Math.max(blast, splashOf(f, 40)), kind: 'rocket', field: 0, scrap: false,
        });
      }
      return;
    }
    const spread = Phaser.Math.DegToRad(30);
    for (let i = 0; i < count; i++) {
      const a = base + (i - (count - 1) / 2) * spread;
      const orbit = this.has(owner, 'rk4') && Math.random() < 0.2
        ? { until: this.now + 3000, ang: a, cd: new Map<Fighter, number>() } : null;
      this.rockets.push({
        owner, x: f.x, y: f.y, vx: Math.cos(a) * ROCKET_SPEED, vy: Math.sin(a) * ROCKET_SPEED,
        dmg, scale: lone ? 1.7 : 1, tx, ty, converged: false, hit: new Set(), blast, orbit,
      });
    }
    this.gfx(owner).sparks(f.x + Math.cos(base) * 20, f.y + Math.sin(base) * 20, 3 + count,
      { angle: base, spread: 0.7, speed: 180, size: 2, life: 320, depth: 6 });
  }

  private tickRockets(dt: number): void {
    const b = this.api.bounds;
    const now = this.now;
    for (let i = this.rockets.length - 1; i >= 0; i--) {
      const r = this.rockets[i];
      const f = this.fighter(r.owner);
      if (r.orbit) {
        if (now > r.orbit.until || !this.alive(f)) { this.rockets.splice(i, 1); continue; }
        r.orbit.ang += dt * 5.5;
        const nx = f.x + Math.cos(r.orbit.ang) * 58, ny = f.y + Math.sin(r.orbit.ang) * 58;
        r.vx = (nx - r.x) / Math.max(dt, 0.001); r.vy = (ny - r.y) / Math.max(dt, 0.001);
        r.x = nx; r.y = ny;
        for (const t of this.targetsOf(r.owner)) {
          if (Math.hypot(t.x - r.x, t.y - r.y) > 20 + this.bodyR(t) * 0.5) continue;
          if ((r.orbit.cd.get(t) ?? 0) > now) continue;
          r.orbit.cd.set(t, now + 500);
          this.hurt(r.owner, t, r.dmg, r.x, r.y);
          this.gfx(r.owner).sparks(r.x, r.y, 4, { speed: 140, size: 2, life: 300, depth: 7 });
        }
        continue;
      }
      if (!r.converged) {
        const d = Math.hypot(r.tx - r.x, r.ty - r.y);
        if (d < 26) r.converged = true;
        else {
          const desired = Math.atan2(r.ty - r.y, r.tx - r.x);
          const cur = Math.atan2(r.vy, r.vx);
          const na = cur + Phaser.Math.Clamp(Phaser.Math.Angle.Wrap(desired - cur), -7 * dt, 7 * dt);
          r.vx = Math.cos(na) * ROCKET_SPEED; r.vy = Math.sin(na) * ROCKET_SPEED;
          if (Math.abs(Phaser.Math.Angle.Wrap(desired - cur)) > 2.6) r.converged = true;
        }
      }
      r.x += r.vx * dt; r.y += r.vy * dt;
      if (r.x < b.left - 30 || r.x > b.right + 30 || r.y < b.top - 30 || r.y > b.bottom + 30) { this.rockets.splice(i, 1); continue; }
      if (Math.random() < 0.5) this.gfx(r.owner).emberTrail(r.x, r.y, Math.atan2(-r.vy, -r.vx), CREATION.ember);
      let gone = false;
      for (const t of this.targetsOf(r.owner)) {
        if (r.hit.has(t) || Math.hypot(t.x - r.x, t.y - r.y) > 14 + this.bodyR(t) * 0.5) continue;
        r.hit.add(t);
        if (r.blast > 0) {
          this.hurt(r.owner, t, r.dmg, r.x, r.y);
          for (const o of this.targetsOf(r.owner)) {
            if (o !== t && Math.hypot(o.x - r.x, o.y - r.y) < r.blast + this.bodyR(o) * 0.5) this.hurt(r.owner, o, r.dmg * 0.6, r.x, r.y, true);
          }
          this.gfx(r.owner).explosion(r.x, r.y, r.blast, { shards: 5, smoke: 1, debris: false });
          this.sfx(r.owner, 'explosion-small', r.x, 1.2, 0.4);
          gone = true;
          break;
        }
        this.hurt(r.owner, t, r.dmg, r.x, r.y);
        this.gfx(r.owner).sparks(r.x, r.y, 5, { angle: Math.atan2(-r.vy, -r.vx), spread: 0.9, speed: 160, size: 2, life: 340, depth: 7 });
      }
      if (gone) this.rockets.splice(i, 1);
    }
  }

  // ── E: Scavenge ───────────────────────────────────────────────────────────

  private scavR(owner: Owner): number { return this.has(owner, 'rs7') ? 125 : 85; }

  doScavenge(owner: Owner): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    const dur = SCAV_MS * (this.has(owner, 'rs8') ? 1.5 : 1);
    s.scavStart = this.now;
    s.scavUntil = this.now + dur;
    s.scavTickAt = this.now + 150;
    s.scavHit = false;
    this.avatarOf(owner)?.setHold('sow');
    this.sfx(owner, 'burrow', f.x, 1.1, 0.5);
  }

  private tickScavenge(owner: Owner): void {
    const s = this.side(owner);
    if (!s.scavUntil) return;
    const f = this.fighter(owner);
    const now = this.now;
    if (!this.alive(f)) { s.scavUntil = 0; return; }
    if (now < s.scavUntil) {
      if (Math.random() < 0.45) {
        const a = Math.random() * TAU, d = Math.random() * this.scavR(owner) * 0.8;
        this.fx.push({ kind: 'dust', x: f.x + Math.cos(a) * d, y: f.y + Math.sin(a) * d * 0.7 + 8, x2: 0, y2: 0, born: now, ms: 700, r: 10 + Math.random() * 14, color: 0 });
      }
      if (now >= s.scavTickAt) {
        s.scavTickAt = now + SCAV_TICK;
        const dmg = this.has(owner, 'rs7') ? 8 : 3;
        for (const t of this.targetsOf(owner)) {
          if (Math.hypot(t.x - f.x, t.y - f.y) > this.scavR(owner) + this.bodyR(t) * 0.5) continue;
          if (this.hurt(owner, t, dmg, f.x, f.y, true) > 0 || !this.simulates(owner)) s.scavHit = true;
        }
        if (Math.random() < 0.5) this.sfx(owner, 'footstep', f.x, 0.8, 0.3);
      }
      return;
    }
    // Done: what turned up.
    s.scavUntil = 0;
    this.avatarOf(owner)?.setHold(null);
    if (!this.simulates(owner)) return;
    const pool: CreationItemId[] = [...CREATION_MATERIALS];
    if (this.has(owner, 'rs6')) pool.push('bomb');
    const n = 2 + (this.has(owner, 'rs1') ? 1 : 0) + (this.has(owner, 'rs6') ? 1 : 0) + (this.focus(owner, 'workshop') ? 1 : 0);
    for (let i = 0; i < n; i++) this.give(owner, pool[Math.floor(Math.random() * pool.length)]);
    if (s.scavHit) this.give(owner, 'heart');
    this.gfx(owner).gearPulse(f.x, f.y, 26, 420, CREATION.brass, 6);
    this.sfx(owner, 'craft-complete', f.x, 1.2, 0.45);
  }

  // ── R: Enhancements ───────────────────────────────────────────────────────

  doEnhance(owner: Owner): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    s.buildStart = this.now;
    s.buildMs = this.has(owner, 'en2') ? 2000 : this.has(owner, 'en1') ? 3500 : BUILD_MS;
    s.armorMax = this.armorFor(owner, this.has(owner, 'en6') ? 125 : this.has(owner, 'en5') ? 75 : 50);
    s.armorAdded = 0;
    s.armored = true;
    s.barrageAt = this.now + 900;
    s.fieldCharges = this.has(owner, 'en7') ? FIELD_CHARGES : 0;
    s.fieldRechargeAt = 0;
    this.avatarOf(owner)?.play('flex');
    this.sfx(owner, 'hammer-forge', f.x, 1, 0.55);
    // Gear Up: a 30% shorter cooldown, taken off once the cast has stamped it.
    if (this.has(owner, 'en2') && this.simulates(owner)) {
      this.api.scene.time.delayedCall(1, () => { if (f.active) f.reduceCooldown(CREATION_ID.r, 16000 * 0.3); });
    }
  }

  private tickEnhance(owner: Owner, dt: number): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (!s.armored) return;
    if (!this.alive(f)) { s.armored = false; return; }
    const now = this.now;
    const building = now < s.buildStart + s.buildMs;
    if (this.simulates(owner) && s.armorAdded < s.armorMax) {
      const add = Math.min(s.armorMax - s.armorAdded, s.armorMax * (dt * 1000) / s.buildMs);
      s.armorAdded += add;
      f.cogHp = Math.min(s.armorMax, f.cogHp + add);
    }
    // Armour gone (and nothing left to build): every bonus goes with it.
    if (!building && f.cogHp <= 0.01) {
      s.armored = false;
      s.fieldCharges = 0;
      this.gfx(owner).shrapnel(f.x, f.y, 10, 40);
      this.sfx(owner, 'shield-break', f.x, 0.8, 0.6);
      return;
    }
    if (now >= s.barrageAt) {
      s.barrageAt = now + (this.has(owner, 'en10') ? 1800 : BARRAGE_MS) * (this.overcharged(owner) ? 0.7 : 1)
        * (this.focus(owner, 'ironclad') ? IRONCLAD_BARRAGE_MULT : 1);
      this.fireBarrage(owner);
    }
    // Forcefield recharge.
    if (this.has(owner, 'en7') && s.fieldCharges === 0 && s.fieldRechargeAt && now >= s.fieldRechargeAt) {
      s.fieldCharges = FIELD_CHARGES;
      s.fieldRechargeAt = 0;
      this.sfx(owner, 'shield-up', f.x, 1, 0.4);
    }
    s.fieldFlash = Math.max(0, s.fieldFlash - dt * 3);
    // Enhanced Systems: the red field shoves away anyone who gets close.
    if (this.has(owner, 'en8') && s.fieldCharges > 0) {
      for (const t of this.targetsOf(owner)) {
        if (Math.hypot(t.x - f.x, t.y - f.y) > 70 + this.bodyR(t) * 0.5) continue;
        if ((s.repulseCd.get(t) ?? 0) > now) continue;
        s.repulseCd.set(t, now + 800);
        this.hurt(owner, t, 6, f.x, f.y);
        if (this.simulates(owner)) this.knock(t, f.x, f.y, 70);
        s.fieldFlash = 1;
        this.fx.push({ kind: 'ring', x: f.x, y: f.y, x2: 0, y2: 0, born: now, ms: 300, r: 70, color: 0xff4433 });
      }
    }
  }

  private fireBarrage(owner: Owner): void {
    const f = this.fighter(owner);
    const n = (this.has(owner, 'en9') ? 6 : 4) + (this.focus(owner, 'ironclad') ? IRONCLAD_EXTRA : 0);
    const heavy = this.has(owner, 'en11');
    const tg = this.nearest(this.targetsOf(owner), f.x, f.y, 700);
    const centre = tg ? { x: tg.x, y: tg.y } : this.aimPoint(owner);
    this.sfx(owner, 'mortar-launch', f.x, 1.2, 0.45);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, d = Math.random() * 75;
      const p = this.clamp(centre.x + Math.cos(a) * d, centre.y + Math.sin(a) * d);
      if (this.has(owner, 'en12')) {
        this.lasers.push({ owner, x: p.x, y: p.y, r: splashOf(f, 50), born: this.now + i * 120, ms: 700, dmg: 18, done: false, field: 2000 });
      } else {
        this.lobs.push({
          owner, sx: f.x, sy: f.y - 20, tx: p.x, ty: p.y, born: this.now + i * 90, ms: 900, h: 260,
          dmg: heavy ? 12 : 8, r: splashOf(f, heavy ? 62 : 44), kind: 'rocket', field: 0, scrap: false,
        });
      }
    }
  }

  private tickLobs(): void {
    const now = this.now;
    for (let i = this.lobs.length - 1; i >= 0; i--) {
      const l = this.lobs[i];
      if (now < l.born + l.ms) continue;
      this.lobs.splice(i, 1);
      this.blast(l.owner, l.tx, l.ty, l.r, l.dmg);
      if (l.field > 0) this.addField(l.owner, l.tx, l.ty, l.r * 1.1, l.field, 4);
      if (l.scrap) this.scrapBurst(l.owner, l.tx, l.ty);
    }
    for (let i = this.lasers.length - 1; i >= 0; i--) {
      const z = this.lasers[i];
      const p = (now - z.born) / z.ms;
      if (!z.done && p >= 0.6) {
        z.done = true;
        this.blast(z.owner, z.x, z.y, z.r, z.dmg, { color: 0xff3355 });
        this.sfx(z.owner, 'beam-fire', z.x, 1.3, 0.45);
        this.addField(z.owner, z.x, z.y, z.r * 1.1, z.field, 3);
      }
      if (p >= 1) this.lasers.splice(i, 1);
    }
  }

  private lobPos(l: Lob): Pt & { k: number } {
    const k = Phaser.Math.Clamp((this.now - l.born) / l.ms, 0, 1);
    return { x: l.sx + (l.tx - l.sx) * k, y: l.sy + (l.ty - l.sy) * k - Math.sin(k * Math.PI) * l.h, k };
  }

  // ── Jets (Space while enhanced, with Jet Boosters) ────────────────────────

  claimsSpace(): boolean {
    return this.isCreation('player') && this.side('player').armored && this.has('player', 'en13');
  }

  private tickJets(): void {
    const s = this.side('player');
    const p = this.api.player;
    if (!this.claimsSpace() || !this.alive(p)) { s.flying = false; s.burstHeld = false; s.boostUntil = 0; return; }
    const sp = this.api.spaceKey;
    const now = this.now;
    const dir = (): Pt => {
      let dx = (this.api.dKey.isDown ? 1 : 0) - (this.api.aKey.isDown ? 1 : 0);
      let dy = (this.api.sKey.isDown ? 1 : 0) - (this.api.wKey.isDown ? 1 : 0);
      if (!dx && !dy) {
        const a = Math.atan2(this.api.pointer.worldY - p.y, this.api.pointer.worldX - p.x);
        dx = Math.cos(a); dy = Math.sin(a);
      }
      const l = Math.hypot(dx, dy) || 1;
      return { x: dx / l, y: dy / l };
    };
    const strong = this.has('player', 'en14');
    if (Phaser.Input.Keyboard.JustDown(sp) && now >= s.boostReadyAt) {
      const d = dir();
      const v = strong ? 1400 : 1100;
      s.boostVx = d.x * v; s.boostVy = d.y * v;
      s.boostUntil = now + 340;
      s.boostReadyAt = now + 800;
      s.burstHeld = true;
      p.isInvincible = true;
      this.api.scene.time.delayedCall(280, () => { if (p.active) p.isInvincible = false; });
      this.sfx('player', 'engine', p.x, 1.6, 0.5);
    }
    if (!sp.isDown) s.burstHeld = false;
    // Holding Space past the burst keeps the boosters lit.
    s.flying = s.burstHeld && now >= s.boostUntil;
    if (s.flying) {
      const d = dir();
      const v = (strong ? 520 : 420);
      s.boostVx = d.x * v; s.boostVy = d.y * v;
    }
    // Afterburners: ram whoever you fly into.
    if (strong && (now < s.boostUntil || s.flying)) {
      for (const t of this.targetsOf('player')) {
        if (Math.hypot(t.x - p.x, t.y - p.y) > 22 + this.bodyR(t)) continue;
        if ((s.ramCd.get(t) ?? 0) > now) continue;
        s.ramCd.set(t, now + 600);
        this.hurt('player', t, 15, p.x, p.y);
        this.knock(t, p.x, p.y, 60);
        this.gfx('player').sparks(t.x, t.y, 8, { speed: 220, size: 2.4, life: 380, depth: 7 });
        this.sfx('player', 'hit-heavy', t.x, 1, 0.5);
      }
    }
  }

  playerVelocity(_speed: number): { vx: number; vy: number } | null {
    const s = this.side('player');
    if (!this.claimsSpace()) return null;
    if (this.now < s.boostUntil || s.flying) return { vx: s.boostVx, vy: s.boostVy };
    return null;
  }

  /** The forcefield takes hostile shared-group shots touching its owner. */
  blocksProjectile(proj: Projectile): boolean {
    for (const owner of BOTH) {
      if (!this.isCreation(owner) || !this.simulates(owner)) continue;
      const s = this.side(owner);
      if (!s.armored || s.fieldCharges <= 0) continue;
      const hostile = owner === 'player' ? !proj.isFromPlayer : proj.isFromPlayer;
      if (!hostile) continue;
      const f = this.fighter(owner);
      if (Math.hypot(proj.x - f.x, proj.y - f.y) > 46) continue;
      s.fieldCharges--;
      s.fieldFlash = 1;
      if (s.fieldCharges === 0) s.fieldRechargeAt = this.now + (this.has(owner, 'en8') ? 5000 : 10000);
      proj.setActive(false).setVisible(false);
      (proj.body as Phaser.Physics.Arcade.Body | null)?.stop();
      this.sfx(owner, 'shield-block', f.x, 1.2, 0.5);
      this.gfx(owner).sparks(proj.x, proj.y, 6, { speed: 160, size: 2, life: 300, depth: 7 });
      return true;
    }
    return false;
  }

  // ── F: Craft ──────────────────────────────────────────────────────────────

  doCraft(owner: Owner): void {
    if (this.isReplica(owner)) return;
    const s = this.side(owner);
    const pr = s.pendingRecipe;
    s.pendingRecipe = null;
    if (!pr || !canPay(s.inv, pr.r)) return;
    const f = this.fighter(owner);
    for (const [id, n] of Object.entries(pr.r.inputs) as Array<[CreationItemId, number]>) this.take(owner, id, n);
    let yieldN = 1;
    if (pr.nexus && this.take(owner, 'nexus')) yieldN = this.nexusYield(owner);
    this.give(owner, pr.r.out, yieldN);
    this.avatarOf(owner)?.play('clap');
    this.gfx(owner).hammerStrike(f.x, f.y - 30, -Math.PI / 2, 0.9);
    this.sfx(owner, 'craft-complete', f.x, 1, 0.55);
    if (owner === 'player') {
      recordRecipeFound(pr.r.out);
      this.journal?.refresh();
    }
  }

  /** The menu's craft button: the craft is the F cast, so the short cooldown gates it. */
  private menuCraft(r: CreationRecipe, nexus: boolean): boolean {
    const s = this.side('player');
    if (!canPay(s.inv, r)) return false;
    s.pendingRecipe = { r, nexus };
    const ok = this.api.player.castAbility(CREATION_ID.f, this.api.buildPlayerContext(this.api.player.x, this.api.player.y));
    s.pendingRecipe = null;
    return ok;
  }

  private openMenu(): void {
    if (this.menu) return;
    const top = this.api.stripTop() + 52;
    this.menu = new CreationCraftMenu(this.api.scene, this.api.width / 2, top, this.api.height - top - 120, {
      inventory: () => this.side('player').inv,
      craft: (r, nexus) => this.menuCraft(r, nexus),
      yieldMult: () => this.nexusYield('player'),
      openJournal: () => this.openJournal(),
      close: () => this.closeMenu(),
    }, 40);
    Sfx.play('ui-open', { volume: 0.4 });
  }

  private closeMenu(): void {
    this.menu?.destroy();
    this.menu = null;
    this.closeJournal();
  }

  private openJournal(): void {
    if (this.journal) { this.closeJournal(); return; }
    const w = Math.min(640, this.api.width - 40), h = Math.min(440, this.api.height - 120);
    this.journal = new CreationJournalPanel(this.api.scene, (this.api.width - w) / 2, (this.api.height - h) / 2, w, h, {
      depth: 42, fixed: true,
      onBought: () => this.reloadPlayerTree(),
      onClose: () => this.closeJournal(),
    });
    Sfx.play('ui-page', { volume: 0.4 });
  }

  private closeJournal(): void {
    this.journal?.destroy();
    this.journal = null;
  }

  private reloadPlayerTree(): void {
    this.side('player').nodes = getOwnedNodes();
    this.treeSent = false;
  }

  // ── Q: Eureka ─────────────────────────────────────────────────────────────

  doEureka(owner: Owner): void {
    const f = this.fighter(owner);
    if (this.simulates(owner)) this.give(owner, 'nexus');
    if (owner === 'player') {
      addKnowledgePoints(this.has('player', 'rs5') ? 2 : 1);
      this.journal?.refresh();
    }
    this.avatarOf(owner)?.play('raise');
    this.fx.push({ kind: 'eureka', x: f.x, y: f.y - 50, x2: 0, y2: 0, born: this.now, ms: 1400, r: 0, color: NEXUS_PURPLE });
    this.sfx(owner, 'sparkle', f.x, 1, 0.6);
    this.sfx(owner, 'holy-chord', f.x, 1.3, 0.35);
    if (this.api.hasPerk(owner, 'automaton')) {
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * TAU + Math.random() * 0.5;
        this.addBot(owner, 'automaton', f.x + Math.cos(a) * 40, f.y + Math.sin(a) * 40, AUTOMATON_MS, 12, false);
      }
    }
  }

  // ── Items ─────────────────────────────────────────────────────────────────

  /** Use `id` aimed at (tx, ty). The caller has already taken it off the hotbar. */
  useItem(owner: Owner, id: CreationItemId, tx: number, ty: number): void {
    const f = this.fighter(owner);
    const now = this.now;
    const ang = Math.atan2(ty - f.y, tx - f.x);
    const cm = this.craftMult(owner);
    const rm = splashOf(f, this.craftRadius(owner));
    const life = this.botLife(owner);
    const elite = this.elite(owner);
    const scrap = this.has(owner, 'rs14');
    this.avatarOf(owner)?.play('punch', ang);
    switch (id) {
      case 'gear':
        this.side(owner).gearUntil = now + GEAR_MS;
        this.sfx(owner, 'gear-turn', f.x, 1.4, 0.6);
        break;
      case 'saw': case 'chargedSaw': {
        const electric = id === 'chargedSaw';
        this.saws.push({
          owner, x: f.x, y: f.y, tx, ty, state: 'out', vx: 0, vy: 0,
          until: 0, electric, tick: electric ? 100 : 250, r: (electric ? 34 : 28), dmg: electric ? 4 * cm : 5,
          cd: new Map(), rot: 0, life: electric ? 4000 : 3000, crafted: electric,
        });
        this.sfx(owner, 'slash', f.x, 1.3, 0.5);
        break;
      }
      case 'wire':
        for (let i = 0; i < 8; i++) {
          const a = ang + (Math.random() - 0.5) * 0.8;
          const sp = 420 + Math.random() * 120;
          this.sparks.push({ owner, x: f.x, y: f.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, until: now + 900, dmg: 6 });
        }
        this.sfx(owner, 'zap', f.x, 1.2, 0.55);
        break;
      case 'heart':
        this.addBot(owner, 'bug', f.x, f.y - 20, 12000, 22, false);
        break;
      case 'nexus':
        // A Nexus is a crafting ingredient; using it on its own does nothing. Give it back.
        this.give(owner, 'nexus');
        return;
      case 'bomb':
        this.addBomb(owner, 'bomb', tx, ty, 420, 14 * cm, 40 * rm, true);
        break;
      case 'shockBomb':
        this.addBomb(owner, 'shock', tx, ty, 420, 16 * cm, 70 * rm, false);
        break;
      case 'shrapnel':
        this.addBomb(owner, 'shrapnel', tx, ty, 420, 18 * cm, 70 * rm, false);
        break;
      case 'chainsaw': case 'zapper': case 'launcher':
        this.side(owner).weapon = { kind: id, until: now + WEAPON_MS, readyAt: 0 };
        this.sfx(owner, id === 'chainsaw' ? 'engine' : 'robot-power', f.x, 1.2, 0.55);
        break;
      case 'sawBot':
        this.addBot(owner, 'saw', f.x + Math.cos(ang) * 30, f.y + Math.sin(ang) * 30, 8000 * life, 4 * cm, elite);
        break;
      case 'teslaBot':
        this.addBot(owner, 'tesla', f.x + Math.cos(ang) * 30, f.y + Math.sin(ang) * 30, 9000 * life, 10 * cm, elite);
        break;
      case 'bombBots':
        for (let i = -1; i <= 1; i++) {
          this.addBot(owner, 'bomb', f.x + Math.cos(ang + i * 0.6) * 26, f.y + Math.sin(ang + i * 0.6) * 26, 6000 * life, 16 * cm, elite);
        }
        break;
      case 'gearSnake': {
        const sp = 420;
        this.snakes.push({ owner, x: f.x, y: f.y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, trail: [], until: now + 8000, cd: new Map(), dmg: 7 * cm });
        this.sfx(owner, 'gear-turn', f.x, 1.6, 0.6);
        break;
      }
      case 'drill':
        this.drills.push({ owner, x: f.x, y: f.y + 14, nextAt: now + 5000, until: now + 25000 * life });
        this.sfx(owner, 'drone-buzz', f.x, 0.7, 0.45);
        break;
      case 'overclock':
        this.side(owner).overclockUntil = now + OVERCLOCK_MS;
        this.sfx(owner, 'electric-charge', f.x, 1.2, 0.6);
        break;
    }
    // Scrap Shrapnel: a crafted saw or bot bursts into scrap as it goes out (bombs burst where they blow).
    if (scrap && (id === 'chargedSaw' || id === 'sawBot' || id === 'teslaBot')) this.scrapBurst(owner, f.x, f.y);
  }

  /** Take the item in slot `idx` and use it, with the Recycle chance for crafted items. */
  private useSlot(owner: Owner, idx: number, tx: number, ty: number): void {
    const s = this.side(owner);
    const id = s.inv[idx];
    if (!id) return;
    const crafted = CREATION_ITEMS[id].kind !== 'material';
    const kept = crafted && Math.random() < this.recycle(owner);
    if (!kept) s.inv.splice(idx, 1);
    else this.gfx(owner).gearPulse(this.fighter(owner).x, this.fighter(owner).y, 18, 300, CREATION.gold, 6);
    this.useItem(owner, id, tx, ty);
    if (owner === 'player') this.send(`crt-it:${id}:${Math.round(tx)}:${Math.round(ty)}`);
  }

  private addBomb(owner: Owner, kind: Bomb['kind'], tx: number, ty: number, speed: number, dmg: number, r: number, grow: boolean): void {
    const f = this.fighter(owner);
    const a = Math.atan2(ty - f.y, tx - f.x);
    const p = this.clamp(tx, ty);
    this.bombs.push({ owner, kind, x: f.x, y: f.y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, sx: f.x, sy: f.y, tx: p.x, ty: p.y, dmg, r, grow, t: 0 });
    this.sfx(owner, 'grenade-throw', f.x, 1, 0.5);
  }

  private bombSize(b: Bomb): number {
    if (!b.grow) return 1;
    return Phaser.Math.Clamp(Math.hypot(b.x - b.sx, b.y - b.sy) / 520, 0, 1);
  }

  private tickBombs(dt: number): void {
    for (let i = this.bombs.length - 1; i >= 0; i--) {
      const b = this.bombs[i];
      b.t += dt;
      const toT = Math.hypot(b.tx - b.x, b.ty - b.y);
      const step = Math.hypot(b.vx, b.vy) * dt;
      let boom = toT <= step;
      if (!boom) {
        b.x += b.vx * dt; b.y += b.vy * dt;
        for (const t of this.targetsOf(b.owner)) {
          if (Math.hypot(t.x - b.x, t.y - b.y) < 12 + this.bodyR(t) * 0.6) { boom = true; break; }
        }
      } else { b.x = b.tx; b.y = b.ty; }
      if (boom) { this.bombs.splice(i, 1); this.detonate(b); }
    }
  }

  private detonate(b: Bomb): void {
    const k = this.bombSize(b);
    const r = b.grow ? b.r * (1 + 1.75 * k) : b.r;
    const dmg = b.grow ? b.dmg * (1 + 1.6 * k) : b.dmg;
    this.blast(b.owner, b.x, b.y, r, dmg, { color: b.kind === 'shock' ? ELECTRIC : undefined });
    if (b.kind === 'shock') this.addField(b.owner, b.x, b.y, splashOf(this.fighter(b.owner), 80 * this.craftRadius(b.owner)), 4000, 4 * this.craftMult(b.owner));
    if (b.kind === 'shrapnel') {
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU;
        this.saws.push({
          owner: b.owner, x: b.x, y: b.y, tx: b.x, ty: b.y, state: 'fly', vx: Math.cos(a) * 380, vy: Math.sin(a) * 380,
          until: this.now + 700, electric: false, tick: 9999, r: 18, dmg: 8 * this.craftMult(b.owner),
          cd: new Map(), rot: 0, life: 700, crafted: true,
        });
      }
    }
    if (this.has(b.owner, 'rs14') && b.kind !== 'launch') this.scrapBurst(b.owner, b.x, b.y);
  }

  private addField(owner: Owner, x: number, y: number, r: number, ms: number, dmg: number): void {
    this.fields.push({ owner, x, y, r, until: this.now + ms, tickAt: this.now + 200, dmg });
  }

  private tickFields(): void {
    const now = this.now;
    for (let i = this.fields.length - 1; i >= 0; i--) {
      const fl = this.fields[i];
      if (now >= fl.until) { this.fields.splice(i, 1); continue; }
      if (now < fl.tickAt) continue;
      fl.tickAt = now + 400;
      for (const t of this.targetsOf(fl.owner)) {
        if (Math.hypot(t.x - fl.x, t.y - fl.y) <= fl.r + this.bodyR(t) * 0.4) this.hurt(fl.owner, t, fl.dmg, fl.x, fl.y, true, true);
      }
    }
  }

  private scrapBurst(owner: Owner, x: number, y: number): void {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + Math.random() * 0.5;
      const sp = 300 + Math.random() * 120;
      this.scraps.push({ owner, x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, until: this.now + 500, dmg: 4, hit: new Set() });
    }
  }

  private tickScraps(dt: number): void {
    const now = this.now;
    for (let i = this.scraps.length - 1; i >= 0; i--) {
      const s = this.scraps[i];
      if (now >= s.until) { this.scraps.splice(i, 1); continue; }
      s.x += s.vx * dt; s.y += s.vy * dt;
      for (const t of this.targetsOf(s.owner)) {
        if (s.hit.has(t) || Math.hypot(t.x - s.x, t.y - s.y) > 10 + this.bodyR(t) * 0.5) continue;
        s.hit.add(t);
        this.hurt(s.owner, t, s.dmg, s.x, s.y);
      }
    }
  }

  private tickSaws(dt: number): void {
    const now = this.now;
    for (let i = this.saws.length - 1; i >= 0; i--) {
      const s = this.saws[i];
      const f = this.fighter(s.owner);
      s.rot += dt * (s.electric ? 30 : 20);
      if (s.state === 'fly') {
        s.x += s.vx * dt; s.y += s.vy * dt;
        if (now >= s.until) { this.saws.splice(i, 1); continue; }
        for (const t of this.targetsOf(s.owner)) {
          if (s.cd.has(t) || Math.hypot(t.x - s.x, t.y - s.y) > s.r + this.bodyR(t) * 0.5) continue;
          s.cd.set(t, Infinity);
          this.hurt(s.owner, t, s.dmg, s.x, s.y);
        }
        continue;
      }
      if (s.state === 'out') {
        const d = Math.hypot(s.tx - s.x, s.ty - s.y);
        const step = 560 * dt;
        if (d <= step) { s.x = s.tx; s.y = s.ty; s.state = 'hover'; s.until = now + s.life; }
        else { s.x += ((s.tx - s.x) / d) * step; s.y += ((s.ty - s.y) / d) * step; }
      } else if (s.state === 'hover') {
        // It stays at the cursor: the owner's aim drags it.
        const aim = this.aimPoint(s.owner);
        const k = Math.min(1, dt * 3);
        const c = this.clamp(aim.x, aim.y);
        s.x += (c.x - s.x) * k; s.y += (c.y - s.y) * k;
        if (now >= s.until) s.state = 'back';
      } else {
        if (!this.alive(f)) { this.saws.splice(i, 1); continue; }
        const d = Math.hypot(f.x - s.x, f.y - s.y);
        const step = 640 * dt;
        if (d <= step + 10) { this.saws.splice(i, 1); continue; }
        s.x += ((f.x - s.x) / d) * step; s.y += ((f.y - s.y) / d) * step;
      }
      for (const t of this.targetsOf(s.owner)) {
        if (Math.hypot(t.x - s.x, t.y - s.y) > s.r + this.bodyR(t) * 0.5) continue;
        if ((s.cd.get(t) ?? 0) > now) continue;
        s.cd.set(t, now + s.tick);
        this.hurt(s.owner, t, s.dmg, s.x, s.y);
        if (Math.random() < 0.5) this.gfx(s.owner).sparks(s.x, s.y, 3, { speed: 160, size: 1.8, life: 260, depth: 7 });
      }
    }
  }

  private tickSparks(dt: number): void {
    const now = this.now;
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      if (now >= s.until) { this.sparks.splice(i, 1); continue; }
      // Erratic: the heading jitters every frame.
      const a = Math.atan2(s.vy, s.vx) + (Math.random() - 0.5) * 9 * dt * 4;
      const sp = Math.hypot(s.vx, s.vy);
      s.vx = Math.cos(a) * sp; s.vy = Math.sin(a) * sp;
      s.x += s.vx * dt; s.y += s.vy * dt;
      for (const t of this.targetsOf(s.owner)) {
        if (Math.hypot(t.x - s.x, t.y - s.y) > 10 + this.bodyR(t) * 0.5) continue;
        this.hurt(s.owner, t, s.dmg, s.x, s.y);
        this.sparks.splice(i, 1);
        break;
      }
    }
  }

  // ── Bots ──────────────────────────────────────────────────────────────────

  private addBot(owner: Owner, kind: Bot['kind'], x: number, y: number, life: number, dmg: number, elite: boolean): void {
    const p = this.clamp(x, y);
    this.bots.push({
      owner, kind, x: p.x, y: p.y, vx: 0, vy: 0, born: this.now, until: this.now + life, life, elite,
      cd: new Map(), zapAt: this.now + 800, ang: 0, t: Math.random() * 5, dmg: dmg * (elite ? 1.5 : 1),
    });
    this.gfx(owner).gearPulse(p.x, p.y, 18, 360, CREATION.brass, 6);
    this.sfx(owner, 'robot-power', p.x, kind === 'bug' ? 1.6 : 1.2, 0.45);
  }

  private tickBots(dt: number): void {
    const now = this.now;
    for (let i = this.bots.length - 1; i >= 0; i--) {
      const b = this.bots[i];
      b.t += dt;
      const owner = this.fighter(b.owner);
      const wind = Phaser.Math.Clamp((b.until - now) / b.life, 0, 1);
      if (now >= b.until + (b.kind === 'saw' || b.kind === 'tesla' ? 600 : 0)) {
        this.gfx(b.owner).bloom(b.x, b.y, 18, 7);
        this.bots.splice(i, 1);
        continue;
      }
      const tg = this.nearest(this.targetsOf(b.owner), b.x, b.y);
      const sp = (b.kind === 'bomb' ? 300 : b.kind === 'bug' ? 260 : b.kind === 'automaton' ? 150 : 150 * Math.min(1, wind * 1.6))
        * (b.elite ? 1.4 : 1);
      let gx = b.x, gy = b.y;
      if (b.kind === 'bug') {
        if (tg && Math.hypot(tg.x - b.x, tg.y - b.y) < 170) { gx = tg.x; gy = tg.y; }
        else if (this.alive(owner)) {
          const a = b.t * 2.4;
          gx = owner.x + Math.cos(a) * 56; gy = owner.y + Math.sin(a) * 40 - 20;
        }
      } else if (tg) {
        const stand = b.kind === 'tesla' ? 80 : 0;
        const d = Math.hypot(tg.x - b.x, tg.y - b.y);
        if (d > stand) { gx = tg.x; gy = tg.y; }
      }
      const dx = gx - b.x, dy = gy - b.y, d = Math.hypot(dx, dy);
      if (now < b.until && d > 4) {
        b.vx = (dx / d) * sp; b.vy = (dy / d) * sp;
        b.ang = Math.atan2(dy, dx);
      } else { b.vx *= 0.8; b.vy *= 0.8; }
      b.x += b.vx * dt; b.y += b.vy * dt;
      const c = this.clamp(b.x, b.y, 14); b.x = c.x; b.y = c.y;
      if (now >= b.until) continue;
      const reach = (b.elite ? 1.3 : 1) * (b.kind === 'saw' ? 32 : 20);
      if (b.kind === 'tesla') {
        if (now >= b.zapAt) {
          b.zapAt = now + 1200;
          const r = splashOf(this.fighter(b.owner), 110 * this.craftRadius(b.owner));
          let any = false;
          for (const t of this.targetsOf(b.owner)) {
            if (Math.hypot(t.x - b.x, t.y - b.y) > r + this.bodyR(t) * 0.5) continue;
            this.hurt(b.owner, t, b.dmg, b.x, b.y, true);
            this.fx.push({ kind: 'zap', x: b.x, y: b.y - 18, x2: t.x, y2: t.y, born: now, ms: 220, r: 0, color: ELECTRIC });
            any = true;
          }
          this.fx.push({ kind: 'ring', x: b.x, y: b.y, x2: 0, y2: 0, born: now, ms: 320, r, color: ELECTRIC });
          if (any) this.sfx(b.owner, 'thunder', b.x, 1.6, 0.35);
        }
        continue;
      }
      for (const t of this.targetsOf(b.owner)) {
        if (Math.hypot(t.x - b.x, t.y - b.y) > reach + this.bodyR(t) * 0.5) continue;
        if (b.kind === 'bug' || b.kind === 'bomb') {
          const r = splashOf(this.fighter(b.owner), (b.kind === 'bug' ? 55 : 55 * this.craftRadius(b.owner)) * (b.elite ? 1.2 : 1));
          this.blast(b.owner, b.x, b.y, r, b.dmg);
          if (b.kind === 'bomb' && this.has(b.owner, 'rs14')) this.scrapBurst(b.owner, b.x, b.y);
          b.until = now - 1;
          break;
        }
        if ((b.cd.get(t) ?? 0) > now) continue;
        b.cd.set(t, now + (b.kind === 'automaton' ? 500 : 150));
        this.hurt(b.owner, t, b.dmg, b.x, b.y);
        if (Math.random() < 0.4) this.gfx(b.owner).sparks(b.x, b.y, 3, { speed: 150, size: 1.8, life: 260, depth: 7 });
      }
    }
  }

  private tickSnakes(dt: number): void {
    const now = this.now;
    const bd = this.api.bounds;
    for (let i = this.snakes.length - 1; i >= 0; i--) {
      const s = this.snakes[i];
      if (now >= s.until) {
        if (this.has(s.owner, 'rs14')) this.scrapBurst(s.owner, s.x, s.y);
        this.snakes.splice(i, 1);
        continue;
      }
      s.x += s.vx * dt; s.y += s.vy * dt;
      // DVD logo: bounce off every wall.
      if (s.x < bd.left + 12 || s.x > bd.right - 12) { s.vx = -s.vx; s.x = Phaser.Math.Clamp(s.x, bd.left + 12, bd.right - 12); }
      if (s.y < bd.top + 12 || s.y > bd.bottom - 12) { s.vy = -s.vy; s.y = Phaser.Math.Clamp(s.y, bd.top + 12, bd.bottom - 12); }
      s.trail.unshift({ x: s.x, y: s.y });
      if (s.trail.length > 30) s.trail.length = 30;
      for (let k = 0; k < s.trail.length; k += 5) {
        const p = s.trail[k];
        for (const t of this.targetsOf(s.owner)) {
          if (Math.hypot(t.x - p.x, t.y - p.y) > 12 + this.bodyR(t) * 0.5) continue;
          if ((s.cd.get(t) ?? 0) > now) continue;
          s.cd.set(t, now + 400);
          this.hurt(s.owner, t, s.dmg, p.x, p.y);
          this.gfx(s.owner).sparks(p.x, p.y, 4, { speed: 160, size: 2, life: 280, depth: 7 });
        }
      }
    }
  }

  private tickDrills(): void {
    const now = this.now;
    for (let i = this.drills.length - 1; i >= 0; i--) {
      const d = this.drills[i];
      if (now >= d.until) { this.gfx(d.owner).bloom(d.x, d.y, 18, 6); this.drills.splice(i, 1); continue; }
      if (now < d.nextAt) continue;
      d.nextAt = now + 5000;
      if (this.simulates(d.owner)) this.give(d.owner, CREATION_MATERIALS[Math.floor(Math.random() * CREATION_MATERIALS.length)]);
      this.gfx(d.owner).sparks(d.x, d.y - 10, 8, { angle: -Math.PI / 2, spread: 0.8, speed: 200, size: 2.2, life: 420, depth: 7 });
      this.sfx(d.owner, 'clang', d.x, 1.4, 0.4);
    }
  }

  // ── Click weapons ─────────────────────────────────────────────────────────

  /** Fire the equipped weapon at a charge tier. */
  fireWeapon(owner: Owner, kind: WeaponKind, tx: number, ty: number, tier: number): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    const wm = this.weaponMult(owner) * (tier > 0 ? this.brutal(owner) : 1);
    const lone = this.has(owner, 'rk5');
    const sky = this.has(owner, 'rk2');
    const atkSpeed = this.overcharged(owner) ? 0.7 : 1;
    const ang = Math.atan2(ty - f.y, tx - f.x);
    if (s.weapon) s.weapon.readyAt = this.now + (kind === 'chainsaw' ? 200 : kind === 'zapper' ? 600 : 900) * atkSpeed;
    if (owner === 'player') this.send(`crt-wf:${kind}:${Math.round(tx)}:${Math.round(ty)}:${tier}`);
    if (kind === 'chainsaw') {
      s.shredTier = tier;
      s.shredUntil = this.now + 500 + 400 * tier;
      s.shredTickAt = 0;
      this.avatarOf(owner)?.play('dash', ang);
      this.sfx(owner, 'engine', f.x, 1.8, 0.55);
    } else if (kind === 'zapper') {
      const shots = lone ? 1 : 2 + tier;
      const dmg = (lone ? 7 * (2 + this.weaponMaxTier(owner)) : 7) * wm;
      for (let i = 0; i < shots; i++) s.zapQueue.push({ at: this.now + i * 70, x: tx, y: ty, dmg, big: lone });
      this.avatarOf(owner)?.play('punch', ang);
    } else {
      const k = tier / this.weaponMaxTier(owner);
      const speed = 450 + 450 * k;
      const r = splashOf(f, (60 + 50 * k) * this.craftRadius(owner));
      const dmg = (20 + 20 * k) * wm;
      if (sky) {
        const p = this.clamp(tx, ty);
        this.lobs.push({ owner, sx: f.x, sy: f.y - 16, tx: p.x, ty: p.y, born: this.now, ms: 900 - 300 * k, h: 220, dmg, r, kind: 'bomb', field: 0, scrap: this.has(owner, 'rs14') });
      } else {
        const a = Math.atan2(ty - f.y, tx - f.x);
        const p = this.clamp(tx, ty);
        this.bombs.push({ owner, kind: 'launch', x: f.x + Math.cos(a) * 30, y: f.y + Math.sin(a) * 30, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, sx: f.x, sy: f.y, tx: p.x, ty: p.y, dmg, r, grow: false, t: 0 });
      }
      this.avatarOf(owner)?.play('punch', ang);
      this.sfx(owner, 'musket', f.x, 0.7, 0.55);
    }
  }

  private tickWeapons(owner: Owner): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    const now = this.now;
    if (s.weapon && now >= s.weapon.until) { s.weapon = null; s.charging = false; }
    // Zapper bursts.
    for (let i = s.zapQueue.length - 1; i >= 0; i--) {
      const z = s.zapQueue[i];
      if (now < z.at) continue;
      s.zapQueue.splice(i, 1);
      if (!this.alive(f)) continue;
      const range = 340;
      const a = Math.atan2(z.y - f.y, z.x - f.x);
      const foes = this.targetsOf(owner).filter((t) => Math.hypot(t.x - f.x, t.y - f.y) <= range + this.bodyR(t));
      const first = this.nearest(foes, z.x, z.y);
      // Barrage Rockets: the Zapper strikes down from the sky instead of out of the barrel.
      const sky = this.has(owner, 'rk2');
      const ex = first ? first.x : f.x + Math.cos(a) * range, ey = first ? first.y : f.y + Math.sin(a) * range;
      const sx = sky ? ex + (Math.random() - 0.5) * 30 : f.x + Math.cos(a) * 40;
      const sy = sky ? Math.max(this.api.bounds.top, ey - 260) : f.y + Math.sin(a) * 40;
      this.fx.push({ kind: 'zap', x: sx, y: sy, x2: ex + (Math.random() - 0.5) * 10, y2: ey + (Math.random() - 0.5) * 10, born: now, ms: z.big ? 320 : 160, r: z.big ? 1 : 0, color: ELECTRIC });
      this.sfx(owner, 'zap', f.x, 1.4 + Math.random() * 0.3, 0.35);
      if (!first) continue;
      this.hurt(owner, first, z.dmg, ex, ey);
      // Chains to the next foe along.
      const next = this.nearest(this.targetsOf(owner).filter((t) => t !== first), first.x, first.y, 150);
      if (next) {
        this.hurt(owner, next, z.dmg * 0.6, first.x, first.y);
        this.fx.push({ kind: 'zap', x: first.x, y: first.y, x2: next.x, y2: next.y, born: now, ms: 160, r: 0, color: ELECTRIC });
      }
    }
    // Chainsaw shredding.
    if (now < s.shredUntil && this.alive(f)) {
      const aim = this.aimPoint(owner);
      const a = Math.atan2(aim.y - f.y, aim.x - f.x);
      const tipX = f.x + Math.cos(a) * 46, tipY = f.y + Math.sin(a) * 46;
      if (now >= s.shredTickAt) {
        s.shredTickAt = now + 100;
        const dmg = 3 * this.weaponMult(owner) * (s.shredTier > 0 ? this.brutal(owner) : 1);
        for (const t of this.targetsOf(owner)) {
          if (Math.hypot(t.x - tipX, t.y - tipY) > 26 + this.bodyR(t) * 0.6) continue;
          this.hurt(owner, t, dmg, tipX, tipY);
          this.gfx(owner).sparks(tipX, tipY, 3, { angle: a + Math.PI, spread: 0.8, speed: 180, size: 1.8, life: 240, depth: 7 });
        }
      }
    }
  }

  // ── Player input ──────────────────────────────────────────────────────────

  handleInput(_time: number, pointer: Phaser.Input.Pointer, mouseX: number, mouseY: number): void {
    if (!this.isCreation('player')) return;
    const p = this.api.player;
    const s = this.side('player');
    const down = pointer.leftButtonDown() && !this.uiPress;
    const pressed = down && !s.ptrWasDown;
    const released = !down && s.ptrWasDown;
    s.ptrWasDown = down;
    if (!this.alive(p)) { s.charging = false; this.preview = null; return; }
    const ctx = () => this.api.buildPlayerContext(mouseX, mouseY);
    const just = (k: Phaser.Input.Keyboard.Key): boolean => Phaser.Input.Keyboard.JustDown(k);
    const denied = (): void => Sfx.play('ui-denied', { volume: 0.3 });
    const now = this.now;
    this.preview = null;

    // An item picked on the hotbar takes the next click.
    if (pressed && s.selected >= 0 && s.selected < s.inv.length) {
      const idx = s.selected;
      s.selected = -1;
      this.useSlot('player', idx, mouseX, mouseY);
    } else if (s.weapon) {
      const w = s.weapon;
      const max = this.weaponMaxTier('player');
      const instant = this.instantCharge('player') || this.has('player', 'rk5');
      if (pressed && now >= w.readyAt) {
        if (instant) this.fireWeapon('player', w.kind, mouseX, mouseY, max);
        else { s.charging = true; s.chargeStart = now; }
      }
      if (s.charging) {
        const tm = this.tierMs('player', w.kind === 'chainsaw' ? 450 : 500);
        const held = now - s.chargeStart;
        const tier = Math.min(max, Math.floor(held / tm));
        this.preview = { n: 0, x: mouseX, y: mouseY, tier, max, frac: (held % tm) / tm };
        this.avatarOf('player')?.setHold('charge', Math.atan2(mouseY - p.y, mouseX - p.x));
        if (released) {
          s.charging = false;
          this.avatarOf('player')?.setHold(null);
          this.fireWeapon('player', w.kind, mouseX, mouseY, tier);
        }
      }
    } else {
      // Rocket Spray: hold to fan more, release to fire.
      const max = this.rocketMaxTier('player');
      const lone = this.has('player', 'rk5');
      if (pressed && p.getCooldownRatio(CREATION_ID.click) >= 1) {
        if (lone || this.instantCharge('player')) {
          s.pendingRockets = lone ? 1 : max;
          if (!p.castAbility(CREATION_ID.click, ctx())) s.pendingRockets = 0;
        } else { s.charging = true; s.chargeStart = now; }
      }
      if (s.charging) {
        const tm = this.tierMs('player', ROCKET_TIER_MS * (this.focus('player', 'rocketeer') ? ROCKETEER_TIER_MULT : 1));
        const held = now - s.chargeStart;
        const n = Math.min(max, 1 + Math.floor(held / tm));
        this.preview = { n, x: mouseX, y: mouseY, tier: n, max, frac: (held % tm) / tm };
        this.avatarOf('player')?.setHold('draw', Math.atan2(mouseY - p.y, mouseX - p.x));
        if (released) {
          s.charging = false;
          this.avatarOf('player')?.setHold(null);
          s.pendingRockets = n;
          if (!p.castAbility(CREATION_ID.click, ctx())) s.pendingRockets = 0;
        }
      }
    }

    if (!this.numKeys.length) {
      const kb = this.api.scene.input.keyboard;
      const names = ['ONE', 'TWO', 'THREE', 'FOUR', 'FIVE', 'SIX', 'SEVEN', 'EIGHT'];
      this.numKeys = kb ? names.map((k) => kb.addKey(k, false)) : [];
    }
    this.numKeys.forEach((k, i) => {
      if (!just(k) || i >= s.inv.length) return;
      s.selected = s.selected === i ? -1 : i;
      Sfx.play('ui-click', { volume: 0.35 });
    });

    const { eKey, rKey, fKey, qKey } = this.api;
    if (just(eKey) && !p.castAbility(CREATION_ID.e, ctx())) denied();
    if (just(rKey) && !p.castAbility(CREATION_ID.r, ctx())) denied();
    if (just(fKey)) { if (this.menu) this.closeMenu(); else this.openMenu(); }
    if (just(qKey) && !p.castAbility(CREATION_ID.q, ctx())) denied();
    this.tickJets();
  }

  /** Presses on the hotbar, the Craft menu or the Journal never fire. */
  capturesPointer(pointer: Phaser.Input.Pointer): boolean {
    if (!this.isCreation('player')) { this.uiPress = false; return false; }
    const down = pointer.leftButtonDown();
    if (!down) { const was = this.uiPress; this.uiPress = false; return was; }
    if (this.uiPress) return true;
    const cam = this.api.scene.cameras.main;
    const sx = pointer.worldX - (cam?.scrollX ?? 0), sy = pointer.worldY - (cam?.scrollY ?? 0);
    if (this.side('player').ptrWasDown) return false;
    const slot = this.slotAt(sx, sy);
    if (slot >= 0) {
      const s = this.side('player');
      if (slot < s.inv.length) {
        s.selected = s.selected === slot ? -1 : slot;
        Sfx.play('ui-click', { volume: 0.35 });
      }
      this.uiPress = true;
      return true;
    }
    if (this.journal?.contains(sx, sy) || this.menu?.contains(sx, sy)) { this.uiPress = true; return true; }
    return false;
  }

  private slotRect(i: number): { x: number; y: number; w: number; h: number } {
    const size = 34, gap = 4;
    const total = HOTBAR * size + (HOTBAR - 1) * gap;
    return { x: this.api.width / 2 - total / 2 + i * (size + gap), y: this.api.stripTop(), w: size, h: size };
  }

  private slotAt(sx: number, sy: number): number {
    for (let i = 0; i < HOTBAR; i++) {
      const r = this.slotRect(i);
      if (sx >= r.x && sx <= r.x + r.w && sy >= r.y && sy <= r.y + r.h) return i;
    }
    return -1;
  }

  // ── KitModule plumbing ────────────────────────────────────────────────────

  getPlayerSpeedMult(): number { return this.isCreation('player') ? this.ownSpeed('player') : 1; }
  getNpcSpeedMult(): number { return this.isCreation('npc') ? this.ownSpeed('npc') : 1; }

  private ownSpeed(owner: Owner): number {
    const s = this.side(owner);
    const now = this.now;
    let m = 1;
    if (s.scavUntil > now) m *= this.has(owner, 'rs8') ? 1.5 : 0.65;
    if (s.gearUntil > now) m *= 1.3;
    if (this.has(owner, 'ex4')) m *= 1.15;
    if (s.armored) {
      if (this.has(owner, 'en4')) m *= 1.45;
      else if (this.has(owner, 'en3')) m *= 1.2;
      if (this.has(owner, 'en6')) m *= 0.85;
    }
    if (s.shredUntil > now) m *= 1.3 + 0.1 * s.shredTier;
    return m;
  }

  /** The fighter-side multipliers the tree and the armour own, rewritten every frame. */
  private applyMults(): void {
    for (const owner of BOTH) {
      const f = this.fighter(owner);
      if (!f) continue;
      if (!this.isCreation(owner)) continue;
      const s = this.side(owner);
      let armor = 1;
      if (this.has(owner, 'ex1')) armor *= 0.9;
      if (this.has(owner, 'ex3')) armor *= 0.9;
      if (this.overcharged(owner)) armor *= 1.25;
      f.potionArmorMult = armor;
      f.creationCooldownMult = (this.has(owner, 'c1') ? 0.92 : 1) * (this.overcharged(owner) ? 0.75 : 1);
      f.ultGainMult = this.has(owner, 'ex5') ? 1.2 : 1;
      if (!s.armored && f.cogHp > 0 && this.simulates(owner)) f.cogHp = 0;
    }
  }

  getBarRatio(abilityId: string): number | null {
    if (!this.isCreation('player')) return null;
    const s = this.side('player');
    if (abilityId === CREATION_ID.r && s.armored && this.now < s.buildStart + s.buildMs) {
      return (this.now - s.buildStart) / s.buildMs;
    }
    if (abilityId === CREATION_ID.click && s.weapon) return Phaser.Math.Clamp((s.weapon.until - this.now) / WEAPON_MS, 0, 1);
    return null;
  }

  cancelCharges(f: Fighter): string[] {
    const out: string[] = [];
    for (const owner of BOTH) {
      if (this.fighter(owner) !== f) continue;
      const s = this.side(owner);
      if (s.charging) { s.charging = false; out.push(s.weapon ? CREATION_ITEMS[s.weapon.kind].name : 'Rocket Spray'); }
      if (s.scavUntil > this.now) { s.scavUntil = 0; this.avatarOf(owner)?.setHold(null); out.push('Scavenge'); }
    }
    return out;
  }

  purgeSummons(x: number, y: number, r: number, except: Owner, report?: (px: number, py: number) => void): number {
    let n = 0;
    const keep = (o: { owner: Owner; x: number; y: number }): boolean => {
      const gone = o.owner !== except && Math.hypot(o.x - x, o.y - y) <= r;
      if (gone) { n++; report?.(o.x, o.y); }
      return !gone;
    };
    this.bots = this.bots.filter(keep);
    this.drills = this.drills.filter(keep);
    return n;
  }

  /** Online pseudo-casts, all `crt-`. Coordinates arrive in the sender's frame (mirrored here). */
  replayNet(id: string): boolean {
    if (!id.startsWith('crt-')) return false;
    const [head, ...rest] = id.split(':');
    const n = (i: number): number => Number(rest[i]) || 0;
    switch (head) {
      case 'crt-tree':
        this.side('npc').nodes = new Set((rest[0] ?? '').split('.').filter(isCreationNodeId));
        break;
      case 'crt-rk': this.fireRockets('npc', this.mx(n(0)), n(1), Math.max(1, Math.round(n(2)))); break;
      case 'crt-it': {
        const item = rest[0] as CreationItemId;
        if (item in CREATION_ITEMS) this.useItem('npc', item, this.mx(n(1)), n(2));
        break;
      }
      case 'crt-wf': {
        const kind = rest[0] as WeaponKind;
        if (kind === 'chainsaw' || kind === 'zapper' || kind === 'launcher') {
          const s = this.side('npc');
          if (!s.weapon) s.weapon = { kind, until: this.now + WEAPON_MS, readyAt: 0 };
          this.fireWeapon('npc', kind, this.mx(n(1)), n(2), Math.round(n(3)));
        }
        break;
      }
    }
    return true;
  }

  // ── Bot ────────────────────────────────────────────────────────────────────
  // Synergies (the bot synergy contract), every check kit-side:
  //   Scavenge → Cog-Heart: dust only pays a Cog-Heart if it hurts someone, so it is cast with the
  //     target inside the dust (`npcScavengeHits`).
  //   Parts → Craft: the best recipe the hotbar can pay for is crafted (`npcBestRecipe`), with the
  //     Nexus added when one is held.
  //   Cog Bomb grows with travel: it is thrown only from far away (`npcItemPlay`).
  //   Click weapons: Chainsaw equipped up close, Zapper mid-range, Launcher far.
  //   Enhancements → barrages: armour goes up when the old plating is gone.

  npcScavengeHits(target: Fighter): boolean {
    const f = this.api.npc;
    return Math.hypot(target.x - f.x, target.y - f.y) < this.scavR('npc') * 0.9;
  }

  /** The best craft the npc's hotbar can pay for right now, or null. Side-effect free. */
  npcBestRecipe(): CreationRecipe | null {
    const inv = this.side('npc').inv;
    const order: CreationItemId[] = ['bombBots', 'teslaBot', 'sawBot', 'launcher', 'zapper', 'chainsaw', 'shrapnel', 'shockBomb', 'gearSnake', 'chargedSaw', 'drill', 'overclock', 'bomb'];
    for (const out of order) {
      const r = CREATION_RECIPES.find((x) => x.out === out);
      if (r && canPay(inv, r)) return r;
    }
    return null;
  }

  /** Which hotbar slot to use on `target` from `dist` away, or -1. Side-effect free. */
  npcItemPlay(dist: number): number {
    const s = this.side('npc');
    const pick = (ok: (id: CreationItemId) => boolean): number => s.inv.findIndex(ok);
    const weaponFor = dist < 120 ? 'chainsaw' : dist < 320 ? 'zapper' : 'launcher';
    if (!s.weapon) {
      const w = pick((id) => id === weaponFor);
      if (w >= 0) return w;
    }
    const summon = pick((id) => id === 'sawBot' || id === 'teslaBot' || id === 'bombBots' || id === 'heart' || id === 'drill');
    if (summon >= 0) return summon;
    if (dist > 300) { const b = pick((id) => id === 'bomb'); if (b >= 0) return b; }
    if (dist < 360) {
      const t = pick((id) => id === 'shrapnel' || id === 'shockBomb' || id === 'chargedSaw' || id === 'saw' || id === 'wire' || id === 'gearSnake');
      if (t >= 0) return t;
    }
    if (s.gearUntil < this.now) { const g = pick((id) => id === 'gear' || id === 'overclock'); if (g >= 0 && s.inv.length >= HOTBAR - 1) return g; }
    return -1;
  }

  bot(b: KitBot): string | null {
    const cast = (id: string, x?: number, y?: number): string | null => (b.cast(id, x, y) ? id : null);
    const s = this.side('npc');
    const tgt = b.target;
    const ready = (id: string): boolean => b.self.getCooldownRatio(id) >= 1;
    const now = this.now;

    if (!b.skipSpecials) {
      if (ready(CREATION_ID.q)) { const c = cast(CREATION_ID.q); if (c) return c; }
      const r = this.npcBestRecipe();
      if (r && ready(CREATION_ID.f)) {
        s.pendingRecipe = { r, nexus: s.inv.includes('nexus') };
        const c = cast(CREATION_ID.f);
        s.pendingRecipe = null;
        if (c) return c;
      }
      if (!s.armored && ready(CREATION_ID.r) && b.dist < 600) { const c = cast(CREATION_ID.r); if (c) return c; }
      if (ready(CREATION_ID.e) && s.inv.length <= HOTBAR - 2 && (this.npcScavengeHits(tgt) || s.inv.length < 2)) {
        if (this.npcScavengeHits(tgt)) b.moveToward(tgt.x, tgt.y, 40);
        const c = cast(CREATION_ID.e); if (c) return c;
      }
      if (now >= s.botItemAt) {
        const slot = this.npcItemPlay(b.dist);
        if (slot >= 0) {
          s.botItemAt = now + 900 + this.api.npcSlack * 2000;
          this.useSlot('npc', slot, b.aimX, b.aimY);
          return null;
        }
      }
    }

    if (s.weapon) {
      if (now >= s.weapon.readyAt) {
        const range = s.weapon.kind === 'chainsaw' ? 80 : s.weapon.kind === 'zapper' ? 340 : 700;
        if (b.dist <= range) this.fireWeapon('npc', s.weapon.kind, b.aimX, b.aimY, Math.floor(Math.random() * (this.weaponMaxTier('npc') + 1)));
        if (s.weapon.kind === 'chainsaw') b.moveToward(tgt.x, tgt.y, 30);
      }
      return null;
    }

    if (ready(CREATION_ID.click) && b.dist < 650) {
      s.pendingRockets = 2 + Math.floor(Math.random() * (this.rocketMaxTier('npc') - 1));
      const c = cast(CREATION_ID.click, b.aimX, b.aimY);
      if (!c) s.pendingRockets = 0;
      return c;
    }
    return null;
  }

  // ── Match lifecycle ────────────────────────────────────────────────────────

  reset(): void {
    this.closeMenu();
    this.destroyLayers();
    this.playerAvatar?.destroy(); this.playerAvatar = null;
    this.npcAvatar?.destroy(); this.npcAvatar = null;
    this.fxBy = { player: null, npc: null };
    this.sides = { player: makeSide(), npc: makeSide() };
    this.sides.player.nodes = getOwnedNodes();
    this.sides.npc.nodes = this.api.isOnline ? new Set() : botNodes(this.api.npcLevel);
    this.rockets = []; this.lobs = []; this.lasers = []; this.saws = []; this.sparks = []; this.bombs = [];
    this.fields = []; this.bots = []; this.snakes = []; this.drills = []; this.scraps = []; this.fx = [];
    this.preview = null;
    this.treeSent = false;
    this.barsMode = '';
    this.uiPress = false;
    this.numKeys = [];
    this.t = 0;
  }

  private destroyLayers(): void {
    for (const g of [this.groundGfx, this.bodyGfx, this.airGfx, this.uiGfx]) g?.destroy();
    this.groundGfx = this.bodyGfx = this.airGfx = this.uiGfx = null;
    this.tipText?.destroy(); this.tipText = null;
    for (const t of this.slotTexts) t.destroy();
    this.slotTexts = [];
  }

  private ensureLayers(): void {
    const { scene } = this.api;
    if (!this.groundGfx) this.groundGfx = scene.add.graphics().setDepth(2.6);
    if (!this.bodyGfx) this.bodyGfx = scene.add.graphics().setDepth(6.5);
    if (!this.airGfx) this.airGfx = scene.add.graphics().setDepth(9.6);
    if (!this.uiGfx) this.uiGfx = scene.add.graphics().setDepth(22).setScrollFactor(0);
    if (!this.tipText) {
      this.tipText = scene.add.text(0, 0, '', {
        fontSize: '10px', fontFamily: FONT_UI, color: '#f0dcb0', backgroundColor: '#1a120acc',
        padding: { x: 6, y: 4 }, wordWrap: { width: 260 },
      }).setDepth(23).setScrollFactor(0).setVisible(false);
    }
    if (!this.slotTexts.length) {
      for (let i = 0; i < HOTBAR; i++) {
        this.slotTexts.push(scene.add.text(0, 0, '', { fontSize: '8px', fontFamily: FONT_DISPLAY, color: '#f0dcb0' })
          .setDepth(23).setScrollFactor(0));
      }
    }
  }

  private makeAvatar(owner: Owner): BaseAvatar {
    return makeSkinAvatar(this.api.skinId(owner), this.api.scene) ?? new CreationAvatar(this.api.scene, this.col(owner));
  }

  private avatarOf(owner: Owner): BaseAvatar | null { return owner === 'player' ? this.playerAvatar : this.npcAvatar; }

  private updateAvatars(delta: number): void {
    if (this.isCreation('player') && !this.playerAvatar) this.playerAvatar = this.makeAvatar('player');
    if (!this.isCreation('player') && this.playerAvatar) { this.playerAvatar.destroy(); this.playerAvatar = null; }
    if (this.isCreation('npc') && !this.npcAvatar) this.npcAvatar = this.makeAvatar('npc');
    if (!this.isCreation('npc') && this.npcAvatar) { this.npcAvatar.destroy(); this.npcAvatar = null; }
    for (const owner of BOTH) {
      const av = this.avatarOf(owner);
      if (!av) continue;
      const f = this.fighter(owner);
      const p = this.aimPoint(owner);
      const s = this.side(owner);
      av.setFacing(Math.atan2(p.y - f.y, p.x - f.x));
      av.setIntensity(s.armored ? 1.2 : 1);
      if (av instanceof CreationAvatar) {
        const left = s.gearUntil - this.now;
        av.gearBoost = left > 0 ? Math.min(1, left / 400) : 0;
      }
      av.update(delta, f.x, f.y, f.forceInvisible ? 0 : this.alive(f) ? f.alpha : 0);
    }
  }

  private anyCreation(): boolean { return BOTH.some((o) => this.isCreation(o)); }

  private idle(): boolean {
    if (this.anyCreation() || this.playerAvatar || this.npcAvatar) return false;
    return !(this.rockets.length || this.lobs.length || this.lasers.length || this.saws.length || this.sparks.length
      || this.bombs.length || this.fields.length || this.bots.length || this.snakes.length || this.drills.length
      || this.scraps.length || this.fx.length);
  }

  update(_time: number, delta: number): void {
    if (!this.isCreation('player') && (this.menu || this.journal)) this.closeMenu();
    if (this.idle()) {
      if (this.groundGfx) this.destroyLayers();
      return;
    }
    const dt = Math.min(0.05, delta / 1000);
    this.t += dt;
    this.ensureLayers();
    if (this.online && this.isCreation('player') && !this.treeSent) {
      this.treeSent = true;
      this.send(`crt-tree:${[...this.side('player').nodes].join('.')}`);
    }
    for (const owner of BOTH) {
      if (!this.isCreation(owner)) continue;
      this.tickScavenge(owner);
      this.tickEnhance(owner, dt);
      this.tickWeapons(owner);
    }
    this.tickRockets(dt);
    this.tickLobs();
    this.tickBombs(dt);
    this.tickFields();
    this.tickSaws(dt);
    this.tickSparks(dt);
    this.tickBots(dt);
    this.tickSnakes(dt);
    this.tickDrills();
    this.tickScraps(dt);
    this.applyMults();
    const now = this.now;
    this.fx = this.fx.filter((e) => now - e.born < e.ms);
    this.menu?.refresh();
    this.statusTray();
    this.relabelBars();
    this.draw();
    this.updateAvatars(delta);
  }

  private statusTray(): void {
    const s = this.side('player');
    const on = this.isCreation('player');
    const now = this.now;
    this.api.setStatusIndicator('creation-gear', on && s.gearUntil > now ? {
      name: 'Gear Spin', emoji: '⚙️', color: 0x55aaff, description: 'Your gear is spun up: faster movement and faster charging.',
    } : null);
    this.api.setStatusIndicator('creation-overclock', on && s.overclockUntil > now ? {
      name: 'Overclock', emoji: '🔋', color: 0xffee55, description: 'Every click charges instantly.',
    } : null);
    this.api.setStatusIndicator('creation-armor', on && s.armored ? {
      name: 'Enhanced', emoji: '🦾', color: 0x8891a8,
      description: 'Geared up in cog armour: rocket barrages fire on their own. Lose the cog health and you lose every bonus.',
    } : null);
  }

  private relabelBars(): void {
    if (!this.isCreation('player')) { this.barsMode = ''; return; }
    const s = this.side('player');
    const mode = `${s.weapon?.kind ?? ''}|${this.menu ? 1 : 0}`;
    if (mode === this.barsMode) return;
    this.barsMode = mode;
    this.api.abilityBars.forEach((bar) => {
      if (bar.abilityId === CREATION_ID.click) bar.lbl?.setText(`Click  ${s.weapon ? CREATION_ITEMS[s.weapon.kind].name : 'Rocket Spray'}`);
      if (bar.abilityId === CREATION_ID.f) bar.lbl?.setText(`F  ${this.menu ? 'Craft (open)' : 'Craft'}`);
    });
  }

  // ── Drawing ────────────────────────────────────────────────────────────────

  private draw(): void {
    const gg = this.groundGfx, bg = this.bodyGfx, ag = this.airGfx, ug = this.uiGfx;
    if (!gg || !bg || !ag || !ug) return;
    gg.clear(); bg.clear(); ag.clear(); ug.clear();
    const now = this.now;
    const t = this.t;

    for (const fl of this.fields) drawElectricField(gg, fl.x, fl.y, fl.r, t, Math.min(1, (fl.until - now) / 400));
    for (const d of this.drills) drawDrill(bg, this.col(d.owner), d.x, d.y, t, 1 - (d.nextAt - now) / 5000);

    for (const e of this.fx) {
      const k = (now - e.born) / e.ms;
      if (e.kind === 'dust') drawDust(gg, e.x, e.y - k * 10, e.r * (1 + k * 0.6), 1 - k);
      else if (e.kind === 'ring') { ag.lineStyle(3 * (1 - k) + 1, e.color, 0.8 * (1 - k)); ag.strokeCircle(e.x, e.y, e.r * (0.4 + 0.6 * k)); }
      else if (e.kind === 'zap') drawBolt(ag, e.x, e.y, e.x2, e.y2, e.color, e.r ? 4 : 2, 1 - k);
      else if (e.kind === 'eureka') {
        // A light bulb snapping on over the smith's head, then the Nexus atom it gives.
        const y = e.y - k * 14;
        ag.fillStyle(0xfff4a0, 0.3 * (1 - k)); ag.fillCircle(e.x, y, 30 + k * 20);
        ag.fillStyle(0xffee88, 1 - k * 0.6); ag.fillCircle(e.x, y, 10);
        ag.fillStyle(0x8a8a8a, 1 - k * 0.6); ag.fillRect(e.x - 5, y + 8, 10, 7);
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * TAU;
          ag.lineStyle(2, 0xfff4a0, 1 - k);
          ag.beginPath(); ag.moveTo(e.x + Math.cos(a) * 15, y + Math.sin(a) * 15); ag.lineTo(e.x + Math.cos(a) * 24, y + Math.sin(a) * 24); ag.strokePath();
        }
        if (k > 0.4) drawItemIcon(ag, (c) => c, 'nexus', e.x + 26, y - 6, 22, t);
      }
    }

    for (const owner of BOTH) {
      if (!this.isCreation(owner)) continue;
      const f = this.fighter(owner);
      if (!this.alive(f)) continue;
      const s = this.side(owner);
      const col = this.col(owner);
      const aim = this.aimPoint(owner);
      const ang = Math.atan2(aim.y - f.y, aim.x - f.x);
      if (s.scavUntil > now) {
        const r = this.scavR(owner);
        gg.lineStyle(1.5, 0xb89a72, 0.35);
        gg.strokeCircle(f.x, f.y, r * (0.96 + 0.04 * Math.sin(t * 8)));
      }
      if (s.armored) {
        const build = Phaser.Math.Clamp((now - s.buildStart) / s.buildMs, 0, 1);
        drawCogArmor(bg, col, f.x, f.y, ang, build, t, 1, this.has(owner, 'en6'));
        if (s.fieldCharges > 0) drawForcefield(ag, f.x, f.y, 40, s.fieldCharges, this.has(owner, 'en8'), t, s.fieldFlash);
      }
      if (owner === 'player' && (s.flying || now < s.boostUntil)) drawJetPlume(bg, col, f.x, f.y, Math.atan2(s.boostVy, s.boostVx), s.flying ? 0.6 : 1, t);
      if (s.weapon) {
        const charge = owner === 'player' && this.preview ? this.preview.tier / Math.max(1, this.preview.max) : 0;
        drawHeldWeapon(ag, col, s.weapon.kind, f.x, f.y, ang, t, charge, now < s.shredUntil || (s.charging && s.weapon.kind === 'chainsaw'));
      }
      if (s.overclockUntil > now) {
        ag.lineStyle(1.5, 0xffee55, 0.5 + 0.3 * Math.sin(t * 20));
        ag.strokeCircle(f.x, f.y, 30);
      }
    }

    for (const r of this.rockets) {
      drawRocket(ag, this.col(r.owner), r.x, r.y, Math.atan2(r.vy, r.vx), r.scale, t, 1, r.blast > 0);
    }
    for (const l of this.lobs) {
      if (now < l.born) continue;
      const p = this.lobPos(l);
      gg.lineStyle(1.5, 0xff5533, 0.3 + 0.4 * p.k);
      gg.strokeCircle(l.tx, l.ty, l.r * (1.2 - 0.2 * p.k));
      const p2 = this.lobPos({ ...l, born: l.born - 16 });
      const a = Math.atan2(p.y - p2.y, p.x - p2.x);
      if (l.kind === 'rocket') drawRocket(ag, this.col(l.owner), p.x, p.y, a, 0.9, t);
      else drawCogBomb(ag, this.col(l.owner), p.x, p.y, 8, t);
    }
    for (const z of this.lasers) {
      if (now < z.born) continue;
      drawOrbitalLaser(ag, z.x, z.y, z.r, (now - z.born) / z.ms, this.api.bounds.top);
    }
    for (const b of this.bombs) {
      const k = this.bombSize(b);
      const col = this.col(b.owner);
      drawCogBomb(ag, col, b.x, b.y, (b.kind === 'launch' ? 9 : 7) * (1 + k * 0.9), t, 1, b.kind === 'shock', b.kind === 'shrapnel');
    }
    for (const s of this.saws) drawSawBlade(ag, this.col(s.owner), s.x, s.y, s.state === 'fly' ? 9 : s.electric ? 15 : 13, s.rot, 1, s.electric);
    for (const s of this.sparks) drawSparkShot(ag, s.x, s.y, s.vx, s.vy);
    for (const s of this.scraps) drawScrapBit(ag, this.col(s.owner), s.x, s.y, Math.atan2(s.vy, s.vx));
    for (const s of this.snakes) {
      for (let k = Math.min(s.trail.length - 1, 25); k >= 0; k -= 5) {
        const p = s.trail[k];
        this.drawGearLink(ag, this.col(s.owner), p.x, p.y, 9 - k * 0.12, t * 8 + k);
      }
    }
    for (const b of this.bots) {
      const col = this.col(b.owner);
      const wind = Phaser.Math.Clamp((b.until - now) / b.life, 0, 1);
      if (b.kind === 'bug') drawCogBug(ag, col, b.x, b.y, b.ang, b.t, b.elite);
      else drawToyBot(bg, col, b.x, b.y, b.kind, b.ang, b.t, wind, b.elite, now > b.until ? 0.6 : 1);
    }

    if (this.preview && this.isCreation('player')) {
      const p = this.api.player;
      const pv = this.preview;
      if (pv.n > 0) {
        const base = Math.atan2(pv.y - p.y, pv.x - p.x);
        const spread = Phaser.Math.DegToRad(30);
        for (let i = 0; i < pv.n; i++) {
          const a = base + (i - (pv.n - 1) / 2) * spread;
          drawRocket(ag, this.col('player'), p.x + Math.cos(a) * 28, p.y + Math.sin(a) * 28, a, 0.9, t, 0.45 + 0.2 * Math.sin(t * 11));
        }
        ag.lineStyle(1.5, this.col('player')(CREATION.gold), 0.6);
        ag.strokeCircle(pv.x, pv.y, 12 + Math.sin(t * 8) * 3);
      } else {
        drawChargePips(ag, p.x, p.y + 32, pv.tier, pv.max, pv.frac, 0xffcc55);
      }
    }

    this.drawHotbar(ug);
  }

  private drawGearLink(g: Phaser.GameObjects.Graphics, tint: ColorFn, x: number, y: number, r: number, rot: number): void {
    g.fillStyle(tint(CREATION.bronze), 1);
    g.fillCircle(x, y, r * 0.9);
    g.lineStyle(Math.max(1, r * 0.25), tint(CREATION.brass), 1);
    for (let i = 0; i < 8; i++) {
      const a = rot + (i / 8) * TAU;
      g.beginPath(); g.moveTo(x + Math.cos(a) * r * 0.8, y + Math.sin(a) * r * 0.8); g.lineTo(x + Math.cos(a) * r * 1.15, y + Math.sin(a) * r * 1.15); g.strokePath();
    }
    g.fillStyle(tint(CREATION.soot), 1);
    g.fillCircle(x, y, r * 0.3);
  }

  private drawHotbar(g: Phaser.GameObjects.Graphics): void {
    const show = this.isCreation('player');
    if (this.tipText) this.tipText.setVisible(false);
    for (const tx of this.slotTexts) tx.setVisible(show);
    if (!show) return;
    const s = this.side('player');
    const ident = (c: number): number => c;
    const cam = this.api.scene.cameras.main;
    const px = this.api.pointer.worldX - (cam?.scrollX ?? 0), py = this.api.pointer.worldY - (cam?.scrollY ?? 0);
    const hover = this.slotAt(px, py);
    for (let i = 0; i < HOTBAR; i++) {
      const r = this.slotRect(i);
      const item = s.inv[i];
      const sel = s.selected === i;
      g.fillStyle(0x000000, 0.45);
      g.fillRoundedRect(r.x + 2, r.y + 3, r.w, r.h, 6);
      g.fillStyle(sel ? 0x5a3e1a : 0x2a1f14, 0.92);
      g.fillRoundedRect(r.x, r.y, r.w, r.h, 6);
      g.lineStyle(sel ? 2.5 : 1.5, sel ? 0xffd890 : item ? CREATION_ITEMS[item].color : 0x5a4a30, sel ? 1 : 0.8);
      g.strokeRoundedRect(r.x, r.y, r.w, r.h, 6);
      if (item) drawItemIcon(g, ident, item, r.x + r.w / 2, r.y + r.h / 2, 24, this.t);
      this.slotTexts[i].setPosition(r.x + 3, r.y + 1).setText(`${i + 1}`).setAlpha(0.6);
    }
    // The equipped weapon's timer under the bar.
    const first = this.slotRect(0), last = this.slotRect(HOTBAR - 1);
    const barY = first.y + first.h + 4;
    if (s.weapon) {
      const k = Phaser.Math.Clamp((s.weapon.until - this.now) / WEAPON_MS, 0, 1);
      g.fillStyle(0x000000, 0.5); g.fillRect(first.x, barY, last.x + last.w - first.x, 4);
      g.fillStyle(CREATION_ITEMS[s.weapon.kind].color, 1); g.fillRect(first.x, barY, (last.x + last.w - first.x) * k, 4);
    }
    if (hover >= 0 && s.inv[hover] && this.tipText) {
      const def = CREATION_ITEMS[s.inv[hover]];
      const r = this.slotRect(hover);
      this.tipText.setText(`${def.name}\n${def.blurb}${s.selected === hover ? '\n(picked: your next click uses it)' : '\nClick it (or press its number) to pick it, then click the arena to use it.'}`);
      this.tipText.setPosition(Phaser.Math.Clamp(r.x - 100, 8, this.api.width - 280), r.y + r.h + 10).setVisible(true);
    }
  }
}
