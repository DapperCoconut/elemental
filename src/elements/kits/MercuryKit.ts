import Phaser from 'phaser';
import type { Fighter } from '../../entities/Fighter';
import { splashOf } from '../../entities/Fighter';
import type { Projectile } from '../../combat/Projectile';
import { Sfx } from '../../audio';
import type { CastContext } from '../Ability';
import { BaseAvatar, TAU } from './ElementVisuals';
import { makeSkinAvatar } from './skins/SkinAvatars';
import type { KitArenaApi, KitBot, KitModule, Owner } from './KitModule';
import { MERCURY_SLIME_TEXT, mercuryElement } from '../mercury';
import {
  HG, MercuryAvatar, drawBead, drawDrop, drawEyes, drawLance, drawPuddle, drawRune, drawShark, drawSlime, drawSpike,
  drawStoredBead, drawThermometer, rnd,
} from './MercuryVisuals';

const BOTH: Owner[] = ['player', 'npc'];
type ColorFn = (base: number) => number;

export const MERCURY_ELEMENT_ID = 'mercury';
export const MERCURY_ID = {
  click: 'mercury-shot',
  e: 'mercury-splatter',
  r: 'mercury-slide',
  f: 'mercury-bead',
  q: 'mercury-metallurgy',
};

// ── Passive: Melt ─────────────────────────────────────────────────────────────
const HP_DIVISOR = 4;
const MAX_MELTS = 3;
const MELT_MS = 8000;
/** The end of a Q flood never leaves less than this share of max health. */
const REFORM_MIN = 0.2;
/** A body reformed from a slime always comes back with this much health (capped at its max). */
const REFORM_HP = 100;
const SLIME_SPEED = 1.12;
const PUDDLE_BOOST = 1.35;
const PUDDLE_BOOST_MS = 1300;

// ── Puddles + poison ──────────────────────────────────────────────────────────
const PUDDLE_R = 24;
const MAX_PUDDLES = 44;
const PUDDLE_POISON_EVERY = 800;
/** Poison deals no damage: each dose is +5% damage taken (up to +30%) for 4s. */
const VULN_PER = 0.05;
const VULN_MAX = 0.3;
const VULN_MS = 4000;

// ── Click ─────────────────────────────────────────────────────────────────────
const SHOT_CD = 520;
const SHOT_SPEED = 640;
const SHOT_RANGE = 540;
const SHOT_DMG = 7;
const SHOT_MOMENTUM = 7;
const DASH_CD = 900;
const DASH_MS = 200;
const DASH_DIST = 150;
const DASH_DMG = 6;

// ── E ─────────────────────────────────────────────────────────────────────────
const SPLAT_CD = 6500;
const THERMO_PERIOD = 1300;
const THERMO_MAX_MS = 4000;
const ZONE_PRECISE = 0.65;
const ZONE_PERFECT = 0.9;
const BEAM_LEN = 560;
const BEAM_W = 16;
const BEAM_DMG = 26;
const BEADS_CD = 7000;
const BEADS_MS = 3000;
const BEAD_SPEED = 330;
const BEAD_R = 10;
const BEAD_DMG = 6;
const BEAD_HIT_CD = 450;

// ── R ─────────────────────────────────────────────────────────────────────────
const SLIDE_CD = 6000;
const SLIDE_MS = 650;
const SLIDE_MULT = 2.1;
const SLIDE_PUDDLE_MS = 260;
const SLIDE_PUDDLE_MULT = 0.2;
const SLIDE_MAX_MULT = 3;
const SLIDE_TURN = 6;
const RECALL_CD = 6000;
const RECALL_SPEED = 720;
const RECALL_DMG = 5;

// ── F ─────────────────────────────────────────────────────────────────────────
const BEAD_CD = 9000;
/** The bead holds this share of the base (100-in-a-duel) health: 50. */
const BEAD_FRAC = 0.5;
const MAX_STORED = 3;
const PICKUP_R = 28;
const RUNE_MS = 5000;
const RUNE_DIST = 64;
const RUNE_PICK_R = 24;
const RUNE_DMG = 0.2;
const RUNE_SPEED = 1.12;
const RUNE_CD = 0.88;
const RUNE_TOUGH = 0.88;
const RUNE_HP = 0.25;

// ── Q ─────────────────────────────────────────────────────────────────────────
const METAL_MS = 8000;
const FLOOD_MS = 650;
const Q_SLOW = 0.55;
const SPIKE_EVERY = 140;
const SPIKE_R = 26;
const SPIKE_DMG = 4;
const DRAG_MIN = 50;
const SHARK_MS = 450;
const SHARK_R = 46;
const SHARK_DMG = 14;
const SHARK_PULL_MAX = 240;
const YANK_MS = 300;
const WALL_NEAR = 80;
const WALL_CD = 900;
const LANCE_LEN = 260;
const LANCE_W = 34;
const LANCE_DMG = 18;
const CELL = 16;

// Focuses
/** Contamination: a puddle from every slug, and a deeper poison. */
const CONTAM_VULN_MAX = 0.45;
const CONTAM_VULN_MS = 6000;
const CONTAM_SPLAT_CD = 9500;
/** Quicksilver: the slide is the weapon. */
const QUICK_SLIDE_CD = 4000;
const QUICK_DMG = 14;
const QUICK_DMG_FAST = 10;
const QUICK_DROP_MS = 200;
const QUICK_MAX_MS = 3000;
const QUICK_SPLAT = 0.7;
const QUICK_BEAD_CD = 13000;
/** Liquefaction: melting is an attack, and the slime is the better half. */
const LIQ_MELT_MS = 11000;
const LIQ_BURST_R = 130;
const LIQ_BURST_DMG = 20;
const LIQ_PUDDLES = 5;
const LIQ_DASH = 1.5;
const LIQ_REFORM_HP = 70;
const WEAK_SLUG = 0.7;

interface Pt { x: number; y: number }
interface Puddle { owner: Owner; x: number; y: number; r: number; seed: number; born: number; recall: boolean; hit: Set<Fighter> }
interface StoredBead { owner: Owner; x: number; y: number; hp: number; born: number }
interface Shot {
  owner: Owner; x: number; y: number; vx: number; vy: number; travelled: number; range: number;
  dmg: number; r: number; kind: 'slug' | 'bullet'; vulnBonus: boolean;
}
interface Bead { x: number; y: number; hurt: number; nextPuddle: number; hitAt: Map<Fighter, number> }
interface Thermo { start: number; want: number }
interface Slide { until: number; mult: number; ang: number; touched: Set<Puddle>; start: number; nextDrop: number; hit: Set<Fighter> }
interface Dash { vx: number; vy: number; until: number; hit: Set<Fighter>; dmg: number }
interface Metal { start: number; until: number; x: number; y: number; nextSpike: number; nextWall: number; nextBot: number }
interface Drag { x: number; y: number; dragging: boolean }
interface Side {
  melts: number;
  slime: { start: number; until: number } | null;
  q: Metal | null;
  thermo: Thermo | null;
  beads: { until: number; list: Bead[]; tx: number; ty: number; lastSent: number } | null;
  slide: Slide | null;
  dash: Dash | null;
  runes: { until: number } | null;
  runeUsed: boolean;
  stacks: [number, number, number];
  puddleBoostUntil: number;
  recallBoost: { mult: number; until: number };
  readyAt: Record<string, number>;
  hpScaled: boolean;
  baseMax: number;
  drag: Drag | null;
  ptrWasDown: boolean;
}
function makeSide(): Side {
  return {
    melts: 0, slime: null, q: null, thermo: null, beads: null, slide: null, dash: null, runes: null, runeUsed: false,
    stacks: [0, 0, 0], puddleBoostUntil: 0, recallBoost: { mult: 1, until: 0 }, readyAt: {}, hpScaled: false, baseMax: 100,
    drag: null, ptrWasDown: false,
  };
}
interface Poison { vuln: number; vulnUntil: number; puddleAt: number }
interface Fx {
  kind: 'ring' | 'beam' | 'spike' | 'lance' | 'splash' | 'pop';
  owner: Owner; x: number; y: number; ang: number; r: number; born: number; ms: number;
}
interface Shark { owner: Owner; x1: number; y1: number; x2: number; y2: number; born: number; bitten: boolean }
interface Yank { vx: number; vy: number; until: number }

/**
 * Mercury (element id `mercury`) — a wobbling orb of liquid metal. A quarter of the usual health,
 * but death melts it instead of ending the fight (Melt): for 8 seconds it is a slime, then it
 * reforms (three times a game). The slime is invincible, and every reform from it comes back
 * with 100 hp. Every slot has a slime
 * version (`MERCURY_SLIME_TEXT`).
 *
 * Puddles never dry and poison whoever stands in them. Poison is kit-owned and deals no damage:
 * each dose is a temporary vulnerability (Momentum Shot's) written to `Fighter.mercuryIncomingMult`, which also
 * carries the Tough rune's resistance on the Mercury body. Extreme Metallurgy floods the floor
 * with a ripple-tank of mercury (a height-field wave sim, drawn as lit and shaded cells).
 *
 * Online: the Mercury's own sim decides every hit and every puddle; relays, all `mcy-`:
 * `m:x:y` / `r:x:y` (melt / reform), `pd:x:y` (a puddle), `sb:x:y` / `sbx:x:y`
 * (a bead stored / picked up), `rn:k` (a rune), `e:grade:ang` (Splatter fires), `bd:x:y` (split
 * beads' target), `sp:x:y`, `sh:x1:y1:x2:y2`, `wl:x:y:ang` (Metallurgy's spike / shark / lance).
 * The shark's pull on the victim is applied by the victim's own sim from the relay.
 */
export class MercuryKit implements KitModule {
  readonly id = MERCURY_ELEMENT_ID;
  private api: KitArenaApi;
  private playerAvatar: BaseAvatar | null = null;
  private npcAvatar: BaseAvatar | null = null;

  private floodGfx: Phaser.GameObjects.Graphics | null = null;
  private groundGfx: Phaser.GameObjects.Graphics | null = null;
  private bodyGfx: Phaser.GameObjects.Graphics | null = null;
  private airGfx: Phaser.GameObjects.Graphics | null = null;
  private uiGfx: Phaser.GameObjects.Graphics | null = null;

  private sides: Record<Owner, Side> = { player: makeSide(), npc: makeSide() };
  private puddles: Puddle[] = [];
  private stored: StoredBead[] = [];
  private shots: Shot[] = [];
  private fx: Fx[] = [];
  private sharks: Shark[] = [];
  private poisons: Record<Owner, Map<Fighter, Poison>> = { player: new Map(), npc: new Map() };
  private yanks = new Map<Fighter, Yank>();
  private slowed = new Set<Fighter>();
  private multed = new Set<Fighter>();
  private defiers = new Map<Fighter, () => boolean>();
  private hid = new Set<Fighter>();
  private ghosts = new Set<Fighter>();
  private barsMode = '';
  private t = 0;

  // The ripple tank (Extreme Metallurgy).
  private cols = 0;
  private rows = 0;
  private waveH: Float32Array | null = null;
  private waveV: Float32Array | null = null;
  private lastPos = new Map<Fighter, Pt>();

  constructor(api: KitArenaApi) {
    this.api = api;
  }

  // ── Small helpers ──────────────────────────────────────────────────────────

  private get now(): number { return this.api.scene.time.now; }
  private side(owner: Owner): Side { return this.sides[owner]; }
  private fighter(owner: Owner): Fighter { return owner === 'player' ? this.api.player : this.api.npc; }
  private alive(f: Fighter | null | undefined): f is Fighter { return !!f && f.active && f.hp > 0; }
  private bodyR(f: Fighter): number { return (f.body as Phaser.Physics.Arcade.Body | null)?.halfWidth || 20; }
  private owns(f: Fighter): boolean { return !f.netGhost; }
  private get online(): boolean { return this.api.isOnline && !this.api.isInvasion; }
  private mx(x: number): number { return this.api.width - x; }
  private send(id: string): void { if (this.online) this.api.broadcast(id); }

  private isMercury(owner: Owner): boolean {
    if (owner === 'npc' && this.api.isInvasion) return false;
    return owner === 'player' ? this.api.elementId === MERCURY_ELEMENT_ID : this.api.npcElementId === MERCURY_ELEMENT_ID;
  }

  private simulates(owner: Owner): boolean {
    return owner === 'player' || (!this.api.isOnline && !this.api.isInvasion);
  }
  private botDriven(owner: Owner): boolean { return owner === 'npc' && this.simulates('npc'); }

  private targetsOf(owner: Owner): Fighter[] {
    if (owner === 'npc' && this.api.isInvasion) return [];
    const list = owner === 'player' ? this.api.enemies : this.api.player.bodies();
    return list.filter((f) => this.alive(f) && this.api.isTargetable(f));
  }

  private focus(owner: Owner, name: 'contamination' | 'quicksilver' | 'liquefaction'): boolean { return this.api.hasFocus(owner, `mercury-${name}`); }
  private meltMs(owner: Owner): number { return this.focus(owner, 'liquefaction') ? LIQ_MELT_MS : MELT_MS; }
  private slideCd(owner: Owner): number { return this.focus(owner, 'quicksilver') ? QUICK_SLIDE_CD : SLIDE_CD; }
  private splatCd(owner: Owner): number { return this.focus(owner, 'contamination') ? CONTAM_SPLAT_CD : SPLAT_CD; }
  private beadCd(owner: Owner): number { return this.focus(owner, 'quicksilver') ? QUICK_BEAD_CD : BEAD_CD; }
  private splatMult(owner: Owner): number { return this.focus(owner, 'quicksilver') ? QUICK_SPLAT : 1; }
  private slugMult(owner: Owner): number { return this.focus(owner, 'contamination') || this.focus(owner, 'liquefaction') ? WEAK_SLUG : 1; }

  /** Melted: dead-and-waiting, or poured into the floor by Extreme Metallurgy. */
  isSlime(owner: Owner): boolean {
    const s = this.side(owner);
    return !!s.slime || !!s.q;
  }

  private ready(owner: Owner, key: string): boolean { return this.now >= (this.side(owner).readyAt[key] ?? 0); }
  private spend(owner: Owner, key: string, ms: number): void {
    this.side(owner).readyAt[key] = this.now + ms * Math.pow(RUNE_CD, this.side(owner).stacks[1]);
  }

  private sfx(owner: Owner, name: string, x: number, rate = 1, volume = 0.6): void {
    Sfx.playAt(name, x, { rate, volume: owner === 'player' ? volume : volume * 0.7 });
  }

  private wobble(owner: Owner): void {
    const av = owner === 'player' ? this.playerAvatar : this.npcAvatar;
    if (av instanceof MercuryAvatar) av.wobble = 1;
  }

  private aimPoint(owner: Owner): Pt {
    const f = this.fighter(owner);
    if (owner === 'player') return { x: this.api.pointer.worldX, y: this.api.pointer.worldY };
    const tg = this.nearest(this.targetsOf(owner), f.x, f.y);
    return tg ? { x: tg.x, y: tg.y } : { x: f.x + Math.cos(f.facingAngle) * 100, y: f.y + Math.sin(f.facingAngle) * 100 };
  }
  private aimAngle(owner: Owner): number {
    const f = this.fighter(owner);
    const p = this.aimPoint(owner);
    return Math.atan2(p.y - f.y, p.x - f.x);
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

  private clamp(x: number, y: number, pad = 24): Pt {
    const b = this.api.bounds;
    return { x: Phaser.Math.Clamp(x, b.left + pad, b.right - pad), y: Phaser.Math.Clamp(y, b.top + pad, b.bottom - pad) };
  }

  private addFx(kind: Fx['kind'], owner: Owner, x: number, y: number, o: Partial<Fx> = {}): void {
    this.fx.push({ kind, owner, x, y, ang: 0, r: 30, born: this.now, ms: 300, ...o });
  }

  private col(owner: Owner): ColorFn { return (base) => this.api.color(owner, base); }

  /** Distance from (px,py) to the segment a→b. */
  private segDist(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
    const dx = bx - ax, dy = by - ay;
    const l2 = dx * dx + dy * dy;
    const u = l2 > 0 ? Phaser.Math.Clamp(((px - ax) * dx + (py - ay) * dy) / l2, 0, 1) : 0;
    return Math.hypot(px - (ax + dx * u), py - (ay + dy * u));
  }

  /** How fast the body is really moving (px/s). */
  private velocityOf(f: Fighter): number {
    const b = f.body as Phaser.Physics.Arcade.Body | null;
    return b ? Math.hypot(b.velocity.x, b.velocity.y) : 0;
  }

  // ── Damage + poison ────────────────────────────────────────────────────────

  /** Current vulnerability (0..0.3) this side's poison has put on `t`. */
  vulnOf(owner: Owner, t: Fighter): number {
    const p = this.poisons[owner].get(t);
    return p && this.now < p.vulnUntil ? p.vuln : 0;
  }


  /** Every hit the Mercury's own sim decides. Returns what landed. */
  private hurt(owner: Owner, t: Fighter, base: number, x: number, y: number, o: { aoe?: boolean; dot?: boolean; vulnBonus?: boolean } = {}): number {
    if (!this.simulates(owner) || !this.alive(t) || base <= 0) return 0;
    let dmg = base * (1 + RUNE_DMG * this.side(owner).stacks[0]);
    if (o.vulnBonus) dmg *= 1 + 2 * this.vulnOf(owner, t);
    dmg = Math.max(1, Math.round(dmg));
    t.lastDamageOwner = owner;
    t.lastIncomingDamage = 0;
    t.takeDamage(dmg, { source: this.fighter(owner), sourceX: x, sourceY: y, aoe: o.aoe, fireDot: o.dot });
    return Math.max(0, t.lastIncomingDamage);
  }

  /** `doses` of poison: +5% damage taken each, up to +30%, refreshed to 4s. No damage of its own. */
  private poison(owner: Owner, t: Fighter, doses: number): void {
    if (!this.simulates(owner) || !this.alive(t)) return;
    const map = this.poisons[owner];
    let p = map.get(t);
    if (!p) { p = { vuln: 0, vulnUntil: 0, puddleAt: 0 }; map.set(t, p); }
    const cur = this.now < p.vulnUntil ? p.vuln : 0;
    const deep = this.focus(owner, 'contamination');
    p.vuln = Math.min(deep ? CONTAM_VULN_MAX : VULN_MAX, cur + doses * VULN_PER);
    p.vulnUntil = this.now + (deep ? CONTAM_VULN_MS : VULN_MS);
  }

  private tickPoison(): void {
    const now = this.now;
    for (const owner of BOTH) {
      const map = this.poisons[owner];
      const flooded = !!this.side(owner).q;
      for (const [t, p] of map) {
        if (!this.alive(t)) { map.delete(t); continue; }
        // While the floor is mercury the poison does not wear off.
        if (flooded && now < p.vulnUntil) p.vulnUntil = Math.max(p.vulnUntil, now + 500);
        if (now >= p.vulnUntil && now >= p.puddleAt) map.delete(t);
      }
    }
  }

  /** Vulnerability on the poisoned, Tough-rune resistance on the Mercury body; one field, rewritten every frame. */
  private writeMults(): void {
    const next = new Set<Fighter>();
    const mult = new Map<Fighter, number>();
    for (const owner of BOTH) {
      for (const [t] of this.poisons[owner]) {
        const v = this.vulnOf(owner, t);
        if (v > 0) mult.set(t, (mult.get(t) ?? 1) * (1 + v));
      }
      const f = this.fighter(owner);
      const tough = this.side(owner).stacks[2];
      if (f && this.isMercury(owner) && tough > 0) mult.set(f, (mult.get(f) ?? 1) * Math.pow(RUNE_TOUGH, tough));
    }
    for (const [f, m] of mult) { f.mercuryIncomingMult = m; next.add(f); }
    for (const f of this.multed) if (!next.has(f)) f.mercuryIncomingMult = 1;
    this.multed = next;
  }

  // ── Puddles ────────────────────────────────────────────────────────────────

  private addPuddle(owner: Owner, x: number, y: number, relay = true): void {
    const p = this.clamp(x, y, 16);
    this.puddles.push({ owner, x: p.x, y: p.y, r: splashOf(this.fighter(owner), PUDDLE_R * (0.85 + Math.random() * 0.3)), seed: Math.random() * 100, born: this.now, recall: false, hit: new Set() });
    const mine = this.puddles.filter((q) => q.owner === owner && !q.recall);
    if (mine.length > MAX_PUDDLES) this.puddles.splice(this.puddles.indexOf(mine[0]), 1);
    if (relay && owner === 'player') this.send(`mcy-pd:${Math.round(this.mx(p.x))}:${Math.round(p.y)}`);
  }

  /** Puddles poison whoever stands in them; a slime gets a burst of speed from its own. */
  private tickPuddles(dt: number): void {
    const now = this.now;
    for (const owner of BOTH) {
      if (this.simulates(owner)) {
        for (const t of this.targetsOf(owner)) {
          const inside = this.puddles.some((p) => p.owner === owner && !p.recall && Math.hypot(t.x - p.x, (t.y - p.y) * 1.4) < p.r + 6);
          if (!inside) continue;
          let po = this.poisons[owner].get(t);
          if (po && now < po.puddleAt) continue;
          this.poison(owner, t, 1);
          po = this.poisons[owner].get(t);
          if (po) po.puddleAt = now + PUDDLE_POISON_EVERY;
        }
      }
      const f = this.fighter(owner);
      const s = this.side(owner);
      if (this.isMercury(owner) && this.alive(f) && s.slime) {
        if (this.puddles.some((p) => p.owner === owner && !p.recall && Math.hypot(f.x - p.x, (f.y - p.y) * 1.4) < p.r + 8)) {
          s.puddleBoostUntil = now + PUDDLE_BOOST_MS;
        }
      }
    }
    // Recalled puddles fly home, hitting whatever they cross.
    for (let i = this.puddles.length - 1; i >= 0; i--) {
      const p = this.puddles[i];
      if (!p.recall) continue;
      const f = this.fighter(p.owner);
      if (!f) { this.puddles.splice(i, 1); continue; }
      const dx = f.x - p.x, dy = f.y - p.y;
      const d = Math.hypot(dx, dy);
      const step = RECALL_SPEED * dt;
      if (d <= step + 10) { this.puddles.splice(i, 1); this.addFx('pop', p.owner, f.x, f.y, { r: 14, ms: 220 }); continue; }
      const ox = p.x, oy = p.y;
      p.x += (dx / d) * step;
      p.y += (dy / d) * step;
      for (const t of this.targetsOf(p.owner)) {
        if (p.hit.has(t)) continue;
        if (this.segDist(t.x, t.y, ox, oy, p.x, p.y) < this.bodyR(t) + 12) {
          p.hit.add(t);
          this.hurt(p.owner, t, RECALL_DMG, p.x, p.y);
          this.poison(p.owner, t, 2);
        }
      }
    }
  }

  // ── Passive: Melt ──────────────────────────────────────────────────────────

  private defierFor(f: Fighter, owner: Owner): () => boolean {
    let d = this.defiers.get(f);
    if (!d) {
      d = () => {
        const s = this.side(owner);
        if (!this.isMercury(owner) || this.fighter(owner) !== f) return false;
        if (s.slime || s.q || s.beads) { f.hp = 1; return true; }
        if (s.melts >= MAX_MELTS) return false;
        this.melt(owner);
        return true;
      };
      this.defiers.set(f, d);
    }
    return d;
  }

  private installDefiers(): void {
    for (const owner of BOTH) {
      const f = this.fighter(owner);
      if (!f) continue;
      const mine = this.defierFor(f, owner);
      if (this.isMercury(owner) && this.owns(f)) {
        if (f.deathDefier !== mine) f.deathDefier = mine;
        const s = this.side(owner);
        if (!s.hpScaled && f.active) {
          s.hpScaled = true;
          s.baseMax = Math.max(1, Math.round(f.maxHp / HP_DIVISOR));
          f.setMaxHp(s.baseMax);
        }
      } else if (f.deathDefier === mine) {
        f.deathDefier = null;
      }
    }
  }

  /** Death refused: the body pours into a slime for 8s. Its health bar is what it will reform with. */
  private melt(owner: Owner): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    s.melts++;
    if (this.owns(f)) f.hp = f.maxHp;
    s.slime = { start: this.now, until: this.now + this.meltMs(owner) };
    s.runeUsed = false;
    s.thermo = null;
    s.slide = null;
    this.addFx('splash', owner, f.x, f.y, { r: 50, ms: 520 });
    if (this.focus(owner, 'liquefaction')) this.meltBurst(owner, f.x, f.y);
    this.sfx(owner, 'slime-splat', f.x, 0.7, 0.9);
    this.sfx(owner, 'splash', f.x, 0.8, 0.6);
    if (owner === 'player') this.send(`mcy-m:${Math.round(this.mx(f.x))}:${Math.round(f.y)}`);
  }

  /** Liquefaction: the body goes everywhere at once. */
  private meltBurst(owner: Owner, x: number, y: number): void {
    const r = splashOf(this.fighter(owner), LIQ_BURST_R);
    this.addFx('ring', owner, x, y, { r, ms: 420 });
    this.addFx('splash', owner, x, y, { r, ms: 620 });
    if (!this.simulates(owner)) return;
    for (const t of this.targetsOf(owner)) {
      if (Math.hypot(t.x - x, t.y - y) > r + this.bodyR(t)) continue;
      this.hurt(owner, t, LIQ_BURST_DMG, x, y, { aoe: true });
      this.poison(owner, t, 2);
    }
    for (let i = 0; i < LIQ_PUDDLES; i++) {
      const a = (i / LIQ_PUDDLES) * TAU;
      this.addPuddle(owner, x + Math.cos(a) * 70, y + Math.sin(a) * 60);
    }
  }

  /** Back to solid: +25% max health per Tough rune on top of the base. From a slime the body comes
   *  back with REFORM_HP; from a Q flood alone it keeps its health (never under 20%). */
  private reform(owner: Owner, fromSlime: boolean): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    s.slime = null;
    s.runes = null;
    s.beads = null;
    if (this.owns(f) && f.active) {
      const hp = f.hp;
      const newMax = Math.round(s.baseMax * (1 + RUNE_HP * s.stacks[2]));
      if (newMax !== f.maxHp) f.setMaxHp(newMax);
      f.hp = fromSlime
        ? Math.min(this.focus(owner, 'liquefaction') ? LIQ_REFORM_HP : REFORM_HP, newMax)
        : Phaser.Math.Clamp(Math.max(hp, Math.round(newMax * REFORM_MIN)), 1, newMax);
    }
    this.addFx('splash', owner, f.x, f.y, { r: 36, ms: 420 });
    this.sfx(owner, 'crystal-chime', f.x, 0.7, 0.7);
    this.wobble(owner);
    if (owner === 'player') this.send(`mcy-r:${Math.round(this.mx(f.x))}:${Math.round(f.y)}`);
  }

  private tickMelts(): void {
    const now = this.now;
    for (const owner of BOTH) {
      const s = this.side(owner);
      if (!this.isMercury(owner)) { s.slime = null; s.q = null; s.beads = null; continue; }
      const f = this.fighter(owner);
      if (!this.owns(f)) {
        // A replica: its own machine relays the reform; these only catch a lost relay.
        if (s.q && now >= s.q.until) s.q = null;
        if (s.slime && now >= s.slime.until + 2000) s.slime = null;
        continue;
      }
      if (s.q && now >= s.q.until) {
        const wasSlime = !!s.slime;
        s.q = null;
        s.slime = null;
        this.reform(owner, wasSlime);
        continue;
      }
      if (s.slime && !s.q && now >= s.slime.until && !s.beads) this.reform(owner, true);
      if (s.runes && now >= s.runes.until) s.runes = null;
    }
  }

  /** Hide / untouchable bookkeeping, one place, every frame. */
  private applyBodyStates(): void {
    for (const owner of BOTH) {
      const s = this.side(owner);
      const f = this.fighter(owner);
      if (!f) continue;
      const merc = this.isMercury(owner);
      const hidden = merc && (this.isSlime(owner) || !!s.beads);
      const untouchable = merc && (!!s.slime || !!s.q || !!s.beads);
      const body = f.body as Phaser.Physics.Arcade.Body | null;
      if (untouchable && !this.ghosts.has(f)) {
        this.ghosts.add(f);
        f.mercuryGhost = true;
        if (body) body.checkCollision.none = true;
      } else if (!untouchable && this.ghosts.has(f)) {
        this.ghosts.delete(f);
        f.mercuryGhost = false;
        if (body) body.checkCollision.none = false;
      }
      if (hidden && !this.hid.has(f)) {
        this.hid.add(f);
        f.forceInvisible = true;
        f.setAlpha(0);
      } else if (!hidden && this.hid.has(f)) {
        this.hid.delete(f);
        f.forceInvisible = false;
        f.setAlpha(1);
      }
    }
  }

  // ── Click: Momentum Shot / Slime Dash ──────────────────────────────────────

  clickReady(owner: Owner): boolean {
    const s = this.side(owner);
    if (s.q || s.beads) return false;
    return this.isSlime(owner) ? this.ready(owner, 'dash') && !s.dash : this.ready(owner, 'shot');
  }

  doClick(owner: Owner, tx: number, ty: number): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (!this.alive(f) || s.q || s.beads) return;
    const ang = Math.atan2(ty - f.y, tx - f.x);
    if (this.isSlime(owner)) {
      if (this.simulates(owner) && !this.ready(owner, 'dash')) return;
      this.spend(owner, 'dash', DASH_CD);
      const speed = DASH_DIST / (DASH_MS / 1000);
      const quick = this.speedMultFor(owner);
      const dmg = (DASH_DMG * quick + 4 * Math.min(1.5, this.velocityOf(f) / 250)) * (this.focus(owner, 'liquefaction') ? LIQ_DASH : 1);
      s.dash = { vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed, until: this.now + DASH_MS, hit: new Set(), dmg };
      if (this.simulates(owner)) {
        this.addPuddle(owner, f.x, f.y);
        if (quick > 1.2) this.addPuddle(owner, f.x + Math.cos(ang) * DASH_DIST * 0.55, f.y + Math.sin(ang) * DASH_DIST * 0.55);
      }
      this.sfx(owner, 'slime-splat', f.x, 1.2, 0.5);
      this.sfx(owner, 'dash', f.x, 1.1, 0.4);
      return;
    }
    if (this.simulates(owner) && !this.ready(owner, 'shot')) return;
    this.spend(owner, 'shot', SHOT_CD);
    const momentum = Math.min(1, this.velocityOf(f) / 260);
    this.shots.push({
      owner, x: f.x + Math.cos(ang) * 18, y: f.y + Math.sin(ang) * 18, vx: Math.cos(ang) * SHOT_SPEED, vy: Math.sin(ang) * SHOT_SPEED,
      travelled: 0, range: SHOT_RANGE, dmg: (SHOT_DMG + SHOT_MOMENTUM * momentum) * this.slugMult(owner), r: 6 + momentum * 2, kind: 'slug', vulnBonus: false,
    });
    this.wobble(owner);
    this.sfx(owner, 'water-jet', f.x, 1.4, 0.4);
  }

  private tickDashes(dt: number): void {
    const now = this.now;
    for (const owner of BOTH) {
      const s = this.side(owner);
      if (!s.dash) continue;
      if (now >= s.dash.until || !this.isSlime(owner)) { s.dash = null; continue; }
      const f = this.fighter(owner);
      if (!this.alive(f)) { s.dash = null; continue; }
      if (owner === 'npc' && this.owns(f)) {
        const p = this.clamp(f.x + s.dash.vx * dt, f.y + s.dash.vy * dt, 20);
        f.setPosition(p.x, p.y);
      }
      for (const t of this.targetsOf(owner)) {
        if (s.dash.hit.has(t) || Math.hypot(t.x - f.x, t.y - f.y) > this.bodyR(t) + 24) continue;
        s.dash.hit.add(t);
        this.hurt(owner, t, s.dash.dmg, f.x, f.y);
        this.poison(owner, t, 1);
      }
    }
  }

  private tickShots(dt: number): void {
    const b = this.api.bounds;
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const sh = this.shots[i];
      const step = Math.hypot(sh.vx, sh.vy) * dt;
      sh.x += sh.vx * dt;
      sh.y += sh.vy * dt;
      sh.travelled += step;
      let dead = sh.travelled >= sh.range || !b.contains(sh.x, sh.y);
      if (!dead) {
        for (const t of this.targetsOf(sh.owner)) {
          if (Math.hypot(t.x - sh.x, t.y - sh.y) > this.bodyR(t) + sh.r) continue;
          if (sh.kind === 'slug') {
            this.hurt(sh.owner, t, sh.dmg, sh.x, sh.y);
            this.poison(sh.owner, t, 1);
          } else {
            this.hurt(sh.owner, t, sh.dmg, sh.x, sh.y, { vulnBonus: sh.vulnBonus });
          }
          this.addFx('pop', sh.owner, sh.x, sh.y, { r: 12, ms: 200 });
          dead = true;
          break;
        }
      }
      if (dead) {
        // A slug that runs out of road leaves a drop of itself behind.
        if (sh.kind === 'slug' && this.simulates(sh.owner) && (sh.travelled >= sh.range || this.focus(sh.owner, 'contamination'))) this.addPuddle(sh.owner, sh.x, sh.y);
        this.shots.splice(i, 1);
      }
    }
  }

  // ── E: Splatter / Bead Split ───────────────────────────────────────────────

  eReady(owner: Owner): boolean {
    const s = this.side(owner);
    if (s.thermo) return true;
    return this.isSlime(owner) ? this.ready(owner, 'beads') && !s.beads : this.ready(owner, 'splat');
  }

  doE(owner: Owner, _tx: number, _ty: number): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (!this.alive(f)) return;
    if (this.isSlime(owner)) {
      if (s.q && !s.slime) return;
      if (this.simulates(owner) && (!this.ready(owner, 'beads') || s.beads)) return;
      this.spend(owner, 'beads', BEADS_CD);
      const list: Bead[] = [];
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * TAU;
        list.push({ x: f.x + Math.cos(a) * 14, y: f.y + Math.sin(a) * 14, hurt: 0, nextPuddle: this.now + 500 + Math.random() * 700, hitAt: new Map() });
      }
      const p = this.aimPoint(owner);
      s.beads = { until: this.now + BEADS_MS, list, tx: p.x, ty: p.y, lastSent: 0 };
      this.sfx(owner, 'bubble', f.x, 0.9, 0.6);
      return;
    }
    if (s.thermo) return;
    if (this.simulates(owner) && !this.ready(owner, 'splat')) return;
    s.thermo = { start: this.now, want: this.botWant() };
    this.sfx(owner, 'bubble', f.x, 1.3, 0.4);
  }

  /** 0..1 the mercury column, rising and falling. */
  thermoLevel(owner: Owner): number {
    const th = this.side(owner).thermo;
    if (!th) return 0;
    const ph = ((this.now - th.start) / THERMO_PERIOD) % 1;
    return ph < 0.5 ? ph * 2 : 2 - ph * 2;
  }

  /** 0 weak, 1 precise, 2 perfect at the column's current height. Side-effect free. */
  thermoGrade(owner: Owner): number {
    const l = this.thermoLevel(owner);
    return l >= ZONE_PERFECT ? 2 : l >= ZONE_PRECISE ? 1 : 0;
  }

  /** The grade a bot aims for, by difficulty. */
  private botWant(): number {
    const slack = this.api.npcSlack;
    const r = Math.random();
    return r > 0.35 + slack * 1.2 ? 2 : r > slack * 0.8 ? 1 : 0;
  }

  /** Release the thermometer: the grade decides the spray. */
  fireSplatter(owner: Owner, grade?: number, angle?: number): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (!s.thermo && grade === undefined) return;
    const g = grade ?? this.thermoGrade(owner);
    s.thermo = null;
    if (!this.alive(f)) return;
    const ang = angle ?? this.aimAngle(owner);
    if (this.simulates(owner)) this.spend(owner, 'splat', this.splatCd(owner));
    if (owner === 'player') this.send(`mcy-e:${g}:${(Math.PI - ang).toFixed(3)}`);
    this.wobble(owner);
    if (g === 2) {
      const ex = f.x + Math.cos(ang) * BEAM_LEN, ey = f.y + Math.sin(ang) * BEAM_LEN;
      this.addFx('beam', owner, f.x, f.y, { ang, r: BEAM_LEN, ms: 340 });
      for (const t of this.targetsOf(owner)) {
        if (this.segDist(t.x, t.y, f.x, f.y, ex, ey) > this.bodyR(t) + BEAM_W / 2) continue;
        this.hurt(owner, t, BEAM_DMG * this.splatMult(owner), t.x, t.y, { vulnBonus: true });
        this.poison(owner, t, 2);
      }
      this.sfx(owner, 'water-jet', f.x, 0.7, 0.9);
      return;
    }
    const n = g === 1 ? 8 : 12;
    const spread = g === 1 ? 0.18 : 0.6;
    const dmg = (g === 1 ? 6 : 4) * this.splatMult(owner);
    const speed = g === 1 ? 680 : 560;
    const range = g === 1 ? 460 : 380;
    for (let i = 0; i < n; i++) {
      const a = ang + (Math.random() * 2 - 1) * spread;
      const sp = speed * (0.85 + Math.random() * 0.3);
      this.shots.push({ owner, x: f.x + Math.cos(a) * 16, y: f.y + Math.sin(a) * 16, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, travelled: 0, range, dmg, r: 4, kind: 'bullet', vulnBonus: true });
    }
    this.sfx(owner, 'shotgun', f.x, 1.3, 0.45);
    this.sfx(owner, 'slime-splat', f.x, 1.1, 0.5);
  }

  private tickThermos(): void {
    for (const owner of BOTH) {
      const s = this.side(owner);
      if (!s.thermo) continue;
      if (!this.isMercury(owner) || this.isSlime(owner) || !this.alive(this.fighter(owner))) { s.thermo = null; continue; }
      const age = this.now - s.thermo.start;
      if (!this.simulates(owner)) {
        if (age > THERMO_MAX_MS + 1500) s.thermo = null;
        continue;
      }
      if (this.botDriven(owner) && this.thermoGrade(owner) === s.thermo.want && age > 250) { this.fireSplatter(owner); continue; }
      if (age >= THERMO_MAX_MS) this.fireSplatter(owner);
    }
  }

  private tickBeads(dt: number): void {
    const now = this.now;
    for (const owner of BOTH) {
      const s = this.side(owner);
      const bd = s.beads;
      if (!bd) continue;
      const f = this.fighter(owner);
      if (!this.alive(f) || !this.isMercury(owner)) { s.beads = null; continue; }
      if (owner === 'player') {
        bd.tx = this.api.pointer.worldX;
        bd.ty = this.api.pointer.worldY;
        if (now - bd.lastSent > 120) { bd.lastSent = now; this.send(`mcy-bd:${Math.round(this.mx(bd.tx))}:${Math.round(bd.ty)}`); }
      } else if (this.botDriven(owner)) {
        const tg = this.nearest(this.targetsOf(owner), f.x, f.y);
        if (tg) { bd.tx = tg.x; bd.ty = tg.y; }
      }
      let cx = 0, cy = 0;
      bd.list.forEach((b, i) => {
        const off = (i / 3) * TAU + this.t * 2;
        const gx = bd.tx + Math.cos(off) * 18, gy = bd.ty + Math.sin(off) * 18;
        const dx = gx - b.x, dy = gy - b.y;
        const d = Math.hypot(dx, dy);
        const step = Math.min(d, BEAD_SPEED * this.speedMultFor(owner) * dt);
        if (d > 0.5) { b.x += (dx / d) * step; b.y += (dy / d) * step; }
        const p = this.clamp(b.x, b.y, 10);
        b.x = p.x; b.y = p.y;
        b.hurt = Math.max(0, b.hurt - dt * 3);
        cx += b.x; cy += b.y;
        if (!this.simulates(owner)) return;
        for (const t of this.targetsOf(owner)) {
          if (Math.hypot(t.x - b.x, t.y - b.y) > this.bodyR(t) + BEAD_R) continue;
          if (now < (b.hitAt.get(t) ?? 0)) continue;
          b.hitAt.set(t, now + BEAD_HIT_CD);
          this.hurt(owner, t, BEAD_DMG, b.x, b.y);
          this.poison(owner, t, 1);
          this.addFx('pop', owner, b.x, b.y, { r: 12, ms: 200 });
        }
        if (now >= b.nextPuddle) { b.nextPuddle = now + 800 + Math.random() * 700; this.addPuddle(owner, b.x, b.y); }
      });
      cx /= 3; cy /= 3;
      if (this.owns(f)) f.setPosition(cx, cy);
      if (this.simulates(owner)) this.beadsTakeShots(owner, bd.list);
      if (now >= bd.until) {
        s.beads = null;
        this.addFx('splash', owner, cx, cy, { r: 30, ms: 360 });
        this.sfx(owner, 'slime-splat', cx, 0.9, 0.6);
      }
    }
  }

  /** Each bead has its own hitbox: enemy shots that touch one are soaked, and hurt the Mercury. */
  private beadsTakeShots(owner: Owner, list: Bead[]): void {
    const f = this.fighter(owner);
    if (!this.owns(f)) return;
    const enemyShot = (p: Projectile): boolean => (owner === 'player' ? !p.isFromPlayer : p.isFromPlayer);
    for (const obj of this.api.projectiles.getChildren()) {
      const p = obj as Projectile;
      if (!p.active || p.isHeal || !enemyShot(p) || p.damage <= 0) continue;
      const b = list.find((bb) => Math.hypot(bb.x - p.x, bb.y - p.y) < BEAD_R + 6);
      if (!b) continue;
      b.hurt = 1;
      this.beadHurt(owner, p.damage);
      p.destroy();
    }
  }

  private beadHurt(owner: Owner, dmg: number): void {
    const f = this.fighter(owner);
    if (!this.owns(f) || !this.alive(f)) return;
    f.applySelfDamage(Math.max(1, Math.round(dmg * f.mercuryIncomingMult)));
  }

  // ── R: Slick-Slide / Recall ────────────────────────────────────────────────

  rReady(owner: Owner): boolean {
    return this.isSlime(owner) ? this.ready(owner, 'recall') : this.ready(owner, 'slide') && !this.side(owner).slide;
  }

  doR(owner: Owner, tx: number, ty: number): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (!this.alive(f) || s.beads) return;
    if (this.isSlime(owner)) {
      if (this.simulates(owner) && !this.ready(owner, 'recall')) return;
      this.spend(owner, 'recall', RECALL_CD);
      this.recall(owner);
      return;
    }
    if (this.simulates(owner) && !this.ready(owner, 'slide')) return;
    this.spend(owner, 'slide', this.slideCd(owner));
    s.slide = { until: this.now + SLIDE_MS, mult: SLIDE_MULT, ang: Math.atan2(ty - f.y, tx - f.x), touched: new Set(), start: this.now, nextDrop: this.now, hit: new Set() };
    this.sfx(owner, 'whoosh', f.x, 0.9, 0.5);
  }

  /** Every puddle of this side flies home; the speed boost scales with how many came. */
  private recall(owner: Owner): void {
    const f = this.fighter(owner);
    const s = this.side(owner);
    let n = 0;
    for (const p of this.puddles) if (p.owner === owner && !p.recall) { p.recall = true; n++; }
    s.recallBoost = { mult: 1 + Math.min(0.8, 0.06 * n), until: this.now + Math.min(5000, 1500 + 150 * n) };
    this.addFx('ring', owner, f.x, f.y, { r: 60, ms: 420 });
    this.sfx(owner, 'water-jet', f.x, 0.8, 0.6);
  }

  private tickSlides(dt: number): void {
    const now = this.now;
    for (const owner of BOTH) {
      const s = this.side(owner);
      const sl = s.slide;
      if (!sl) continue;
      const f = this.fighter(owner);
      if (!this.alive(f) || this.isSlime(owner) || now >= sl.until) { s.slide = null; continue; }
      // Steer toward the cursor (the bot: its target), like a skate.
      const p = this.aimPoint(owner);
      const want = Math.atan2(p.y - f.y, p.x - f.x);
      const diff = Phaser.Math.Angle.Wrap(want - sl.ang);
      sl.ang += Phaser.Math.Clamp(diff, -SLIDE_TURN * dt, SLIDE_TURN * dt);
      for (const pd of this.puddles) {
        if (pd.owner !== owner || pd.recall || sl.touched.has(pd)) continue;
        if (Math.hypot(f.x - pd.x, (f.y - pd.y) * 1.4) > pd.r + 10) continue;
        sl.touched.add(pd);
        sl.until += SLIDE_PUDDLE_MS;
        if (this.focus(owner, 'quicksilver')) sl.until = Math.min(sl.until, sl.start + QUICK_MAX_MS);
        sl.mult = Math.min(SLIDE_MAX_MULT, sl.mult + SLIDE_PUDDLE_MULT);
        this.addFx('splash', owner, pd.x, pd.y, { r: 18, ms: 260 });
        this.sfx(owner, 'splash', pd.x, 1.4, 0.3);
      }
      if (this.focus(owner, 'quicksilver')) this.slideCut(owner, f, sl);
    }
  }

  /** Quicksilver: the slide sheds puddles, and cuts whoever it runs through once. */
  private slideCut(owner: Owner, f: Fighter, sl: Slide): void {
    if (!this.simulates(owner)) return;
    if (this.now >= sl.nextDrop) {
      sl.nextDrop = this.now + QUICK_DROP_MS;
      this.addPuddle(owner, f.x, f.y + 10);
      sl.touched.add(this.puddles[this.puddles.length - 1]);
    }
    for (const t of this.targetsOf(owner)) {
      if (sl.hit.has(t) || Math.hypot(t.x - f.x, t.y - f.y) > this.bodyR(t) + 26) continue;
      sl.hit.add(t);
      this.hurt(owner, t, QUICK_DMG + QUICK_DMG_FAST * (sl.mult - SLIDE_MULT) / (SLIDE_MAX_MULT - SLIDE_MULT), f.x, f.y);
      this.poison(owner, t, 1);
      this.addFx('splash', owner, t.x, t.y, { r: 34, ms: 320 });
      this.sfx(owner, 'slash', t.x, 1.2, 0.5);
    }
  }

  // ── F: Bead / Rune Splay ───────────────────────────────────────────────────

  fReady(owner: Owner): boolean {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (this.isSlime(owner)) return !s.runeUsed && !!s.slime;
    return this.ready(owner, 'bead') && !!f && f.hp > this.beadCost(owner);
  }

  private beadCost(owner: Owner): number { return Math.round(this.side(owner).baseMax * BEAD_FRAC); }

  doF(owner: Owner, _tx: number, _ty: number): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (!this.alive(f)) return;
    if (this.isSlime(owner)) {
      if (s.runeUsed || !s.slime) return;
      s.runeUsed = true;
      s.runes = { until: this.now + RUNE_MS };
      this.addFx('ring', owner, f.x, f.y, { r: RUNE_DIST, ms: 380 });
      this.sfx(owner, 'crystal-chime', f.x, 1.2, 0.5);
      return;
    }
    if (!this.simulates(owner)) return;
    const cost = this.beadCost(owner);
    if (!this.ready(owner, 'bead') || f.hp <= cost) return;
    this.spend(owner, 'bead', this.beadCd(owner));
    if (this.owns(f)) f.hp -= cost;
    this.dropBead(owner, f.x, f.y + 6, cost);
    if (owner === 'player') this.send(`mcy-sb:${Math.round(this.mx(f.x))}:${Math.round(f.y + 6)}`);
  }

  private dropBead(owner: Owner, x: number, y: number, hp: number): void {
    const mine = this.stored.filter((b) => b.owner === owner);
    if (mine.length >= MAX_STORED) this.stored.splice(this.stored.indexOf(mine[0]), 1);
    const p = this.clamp(x, y, 16);
    this.stored.push({ owner, x: p.x, y: p.y, hp, born: this.now });
    this.addFx('pop', owner, p.x, p.y, { r: 18, ms: 260 });
    this.sfx(owner, 'crystal-chime', p.x, 0.9, 0.5);
    this.wobble(owner);
  }

  private tickStored(): void {
    for (const owner of BOTH) {
      const f = this.fighter(owner);
      if (!this.isMercury(owner) || !this.alive(f) || !this.owns(f) || !this.simulates(owner)) continue;
      const s = this.side(owner);
      if (s.q || s.beads) continue;
      const i = this.stored.findIndex((b) => b.owner === owner && this.now - b.born > 500 && Math.hypot(b.x - f.x, b.y - f.y) < PICKUP_R + this.bodyR(f) * 0.5);
      if (i < 0) continue;
      const b = this.stored[i];
      if (s.slime) {
        // Reform at once, and the melt that put us here is given back.
        s.melts = Math.max(0, s.melts - 1);
        this.stored.splice(i, 1);
        this.reform(owner, true);
      } else if (f.hp < f.maxHp) {
        this.stored.splice(i, 1);
        f.heal(b.hp);
        this.addFx('ring', owner, f.x, f.y, { r: 30, ms: 300 });
      } else continue;
      if (owner === 'player') this.send(`mcy-sbx:${Math.round(this.mx(b.x))}:${Math.round(b.y)}`);
    }
  }

  private runePos(owner: Owner, k: number): Pt {
    const f = this.fighter(owner);
    const a = -Math.PI / 2 + (k * TAU) / 3;
    return this.clamp(f.x + Math.cos(a) * RUNE_DIST, f.y + Math.sin(a) * RUNE_DIST, 20);
  }

  /** Take rune k (0 damage, 1 speed, 2 tough). */
  pickRune(owner: Owner, k: number): void {
    const s = this.side(owner);
    if (!s.runes) return;
    s.runes = null;
    s.stacks[k]++;
    const f = this.fighter(owner);
    this.addFx('ring', owner, f.x, f.y, { r: 44, ms: 420 });
    this.sfx(owner, 'crystal-chime', f.x, 1.5, 0.7);
    if (owner === 'player') this.send(`mcy-rn:${k}`);
  }

  // ── Q: Extreme Metallurgy ──────────────────────────────────────────────────

  doQ(owner: Owner): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (!this.alive(f) || s.q) return;
    s.q = { start: this.now, until: this.now + METAL_MS, x: f.x, y: f.y, nextSpike: 0, nextWall: 0, nextBot: this.now + 500 };
    s.thermo = null;
    s.slide = null;
    s.beads = null;
    s.runes = null;
    this.ensureTank();
    this.addFx('splash', owner, f.x, f.y, { r: 70, ms: 600 });
    this.sfx(owner, 'slime-splat', f.x, 0.6, 1);
    this.sfx(owner, 'quake', f.x, 1.4, 0.4);
  }

  private nearWall(x: number, y: number): { x: number; y: number; ang: number } | null {
    const b = this.api.bounds;
    const opts = [
      { d: x - b.left, x: b.left, y, ang: 0 },
      { d: b.right - x, x: b.right, y, ang: Math.PI },
      { d: y - b.top, x, y: b.top, ang: Math.PI / 2 },
      { d: b.bottom - y, x, y: b.bottom, ang: -Math.PI / 2 },
    ].sort((a, c) => a.d - c.d);
    return opts[0].d <= WALL_NEAR ? opts[0] : null;
  }

  /** A small spike under (x, y). */
  qSpike(owner: Owner, x: number, y: number): void {
    const p = this.clamp(x, y, 6);
    this.addFx('spike', owner, p.x, p.y, { r: 14 + Math.random() * 6, ms: 420 });
    this.splashTank(p.x, p.y, -3);
    for (const t of this.targetsOf(owner)) {
      if (Math.hypot(t.x - p.x, t.y - p.y) > SPIKE_R + this.bodyR(t) * 0.6) continue;
      this.hurt(owner, t, SPIKE_DMG, p.x, p.y);
      this.poison(owner, t, 1);
    }
    this.sfx(owner, 'crystal-chime', p.x, 1.8 + Math.random() * 0.4, 0.2);
    if (owner === 'player') this.send(`mcy-sp:${Math.round(this.mx(p.x))}:${Math.round(p.y)}`);
  }

  /** The big spike out of a wall. */
  qLance(owner: Owner, wx: number, wy: number, ang: number): void {
    this.addFx('lance', owner, wx, wy, { ang, r: LANCE_LEN, ms: 650 });
    const ex = wx + Math.cos(ang) * LANCE_LEN, ey = wy + Math.sin(ang) * LANCE_LEN;
    for (let i = 0; i <= 6; i++) this.splashTank(wx + (ex - wx) * (i / 6), wy + (ey - wy) * (i / 6), -4);
    for (const t of this.targetsOf(owner)) {
      if (this.segDist(t.x, t.y, wx, wy, ex, ey) > LANCE_W / 2 + this.bodyR(t)) continue;
      this.hurt(owner, t, LANCE_DMG, t.x, t.y);
      this.poison(owner, t, 2);
    }
    this.sfx(owner, 'crystal-shatter', wx, 0.6, 0.6);
    this.sfx(owner, 'quake', wx, 1.6, 0.4);
    if (owner === 'player') this.send(`mcy-wl:${Math.round(this.mx(wx))}:${Math.round(wy)}:${(Math.PI - ang).toFixed(3)}`);
  }

  /** The shark leaps from (x1,y1) to (x2,y2); whoever it bites is pulled along the drag. */
  qShark(owner: Owner, x1: number, y1: number, x2: number, y2: number): void {
    this.sharks.push({ owner, x1, y1, x2, y2, born: this.now, bitten: false });
    this.sfx(owner, 'splash', x1, 0.6, 0.8);
    if (owner === 'player') this.send(`mcy-sh:${Math.round(this.mx(x1))}:${Math.round(y1)}:${Math.round(this.mx(x2))}:${Math.round(y2)}`);
  }

  private tickSharks(): void {
    const now = this.now;
    for (let i = this.sharks.length - 1; i >= 0; i--) {
      const sh = this.sharks[i];
      const p = (now - sh.born) / SHARK_MS;
      if (p >= 1) { this.sharks.splice(i, 1); this.splashTank(sh.x2, sh.y2, -5); continue; }
      if (!sh.bitten && p >= 0.45) {
        sh.bitten = true;
        const len = Math.max(1, Math.hypot(sh.x2 - sh.x1, sh.y2 - sh.y1));
        const pull = Math.min(SHARK_PULL_MAX, len);
        const ux = (sh.x2 - sh.x1) / len, uy = (sh.y2 - sh.y1) / len;
        // Every body the leap crosses: the owner's sim bites; whoever owns the body is pulled.
        const bodies = sh.owner === 'player' ? this.targetsOf('player') : this.api.player.bodies().filter((f) => this.alive(f));
        for (const t of bodies) {
          if (this.segDist(t.x, t.y, sh.x1, sh.y1, sh.x2, sh.y2) > SHARK_R + this.bodyR(t) * 0.5) continue;
          this.hurt(sh.owner, t, SHARK_DMG, t.x, t.y);
          this.poison(sh.owner, t, 2);
          if (this.owns(t)) this.yanks.set(t, { vx: (ux * pull) / (YANK_MS / 1000), vy: (uy * pull) / (YANK_MS / 1000), until: now + YANK_MS });
        }
        this.sfx(sh.owner, 'slime-splat', (sh.x1 + sh.x2) / 2, 0.5, 0.8);
      }
    }
  }

  private tickYanks(dt: number): void {
    const now = this.now;
    for (const [f, y] of this.yanks) {
      if (now >= y.until || !this.alive(f)) { this.yanks.delete(f); continue; }
      if (f === this.api.player) continue;
      if (!this.owns(f)) continue;
      const p = this.clamp(f.x + y.vx * dt, f.y + y.vy * dt, 20);
      f.setPosition(p.x, p.y);
    }
  }

  /** The bot's (or offline npc's) hands on the flood. */
  private tickBotMetal(): void {
    const s = this.side('npc');
    if (!s.q || !this.botDriven('npc')) return;
    const now = this.now;
    if (now < s.q.nextBot) return;
    const f = this.fighter('npc');
    const tg = this.nearest(this.targetsOf('npc'), f.x, f.y);
    if (!tg) return;
    const slack = this.api.npcSlack;
    s.q.nextBot = now + 260 + slack * 500;
    const wall = this.nearWall(tg.x, tg.y);
    if (wall && now >= s.q.nextWall) {
      s.q.nextWall = now + WALL_CD;
      this.qLance('npc', wall.x, wall.y, wall.ang);
      return;
    }
    if (Math.random() < 0.18) {
      // Haul them toward the bot's own puddles, or else toward the bot.
      const pd = this.puddles.filter((p) => p.owner === 'npc' && !p.recall);
      const goal = pd.length ? pd[Math.floor(Math.random() * pd.length)] : { x: f.x, y: f.y };
      const d = Math.max(1, Math.hypot(goal.x - tg.x, goal.y - tg.y));
      const ux = (goal.x - tg.x) / d, uy = (goal.y - tg.y) / d;
      this.qShark('npc', tg.x - ux * 70, tg.y - uy * 70, tg.x + ux * 130, tg.y + uy * 130);
      return;
    }
    this.qSpike('npc', tg.x + (Math.random() - 0.5) * 30, tg.y + (Math.random() - 0.5) * 30);
  }

  /** Husks slog through the flood (duellists get it from the speed mults). */
  private tickSlows(): void {
    const next = new Set<Fighter>();
    for (const owner of BOTH) {
      if (!this.side(owner).q) continue;
      for (const t of this.targetsOf(owner)) {
        if (t === this.api.player || t === this.api.npc || !this.owns(t)) continue;
        t.mercurySlowMult = Q_SLOW;
        next.add(t);
      }
    }
    for (const f of this.slowed) if (!next.has(f)) f.mercurySlowMult = 1;
    this.slowed = next;
  }

  // ── The ripple tank ────────────────────────────────────────────────────────

  private ensureTank(): void {
    const b = this.api.bounds;
    const cols = Math.ceil(b.width / CELL), rows = Math.ceil(b.height / CELL);
    if (this.waveH && cols === this.cols && rows === this.rows) return;
    this.cols = cols; this.rows = rows;
    this.waveH = new Float32Array(cols * rows);
    this.waveV = new Float32Array(cols * rows);
  }

  private splashTank(x: number, y: number, amt: number): void {
    if (!this.waveH) return;
    const b = this.api.bounds;
    const cx = Math.floor((x - b.left) / CELL), cy = Math.floor((y - b.top) / CELL);
    for (let j = -1; j <= 1; j++) {
      for (let i = -1; i <= 1; i++) {
        const xx = cx + i, yy = cy + j;
        if (xx < 1 || yy < 1 || xx >= this.cols - 1 || yy >= this.rows - 1) continue;
        this.waveH[yy * this.cols + xx] += amt * (i === 0 && j === 0 ? 1 : 0.5);
      }
    }
  }

  private flooded(): Owner | null {
    for (const o of BOTH) if (this.side(o).q) return o;
    return null;
  }

  private tickTank(): void {
    const owner = this.flooded();
    if (!owner || !this.waveH || !this.waveV) return;
    // Bodies wading through stir it.
    for (const f of [this.api.player, this.api.npc, ...this.api.enemies]) {
      if (!this.alive(f)) continue;
      const last = this.lastPos.get(f);
      if (last) {
        const d = Math.hypot(f.x - last.x, f.y - last.y);
        if (d > 0.5) this.splashTank(f.x, f.y, -Math.min(1.2, d * 0.18));
      }
      this.lastPos.set(f, { x: f.x, y: f.y });
    }
    const { cols, rows } = this;
    const h = this.waveH, v = this.waveV;
    for (let y = 1; y < rows - 1; y++) {
      for (let x = 1; x < cols - 1; x++) {
        const i = y * cols + x;
        const lap = h[i - 1] + h[i + 1] + h[i - cols] + h[i + cols] - 4 * h[i];
        v[i] = (v[i] + lap * 0.22) * 0.985;
      }
    }
    for (let i = 0; i < h.length; i++) h[i] = (h[i] + v[i]) * 0.998;
  }

  // ── Frame ──────────────────────────────────────────────────────────────────

  reset(): void {
    for (const f of this.slowed) f.mercurySlowMult = 1;
    for (const f of this.multed) f.mercuryIncomingMult = 1;
    for (const f of this.ghosts) f.mercuryGhost = false;
    for (const f of this.hid) { f.forceInvisible = false; if (f.active) f.setAlpha(1); }
    for (const [f, d] of this.defiers) if (f.deathDefier === d) f.deathDefier = null;
    for (const owner of BOTH) {
      const f = this.fighter(owner) as Fighter | undefined;
      if (f) {
        f.mercuryGhost = false;
        f.mercurySlowMult = 1;
        f.mercuryIncomingMult = 1;
        const body = f.body as Phaser.Physics.Arcade.Body | null;
        if (body && this.ghosts.has(f)) body.checkCollision.none = false;
      }
    }
    this.sides = { player: makeSide(), npc: makeSide() };
    this.puddles = [];
    this.stored = [];
    this.shots = [];
    this.fx = [];
    this.sharks = [];
    this.poisons = { player: new Map(), npc: new Map() };
    this.yanks.clear();
    this.slowed.clear();
    this.multed.clear();
    this.defiers.clear();
    this.hid.clear();
    this.ghosts.clear();
    this.lastPos.clear();
    this.waveH = null;
    this.waveV = null;
    this.barsMode = '';
    this.t = 0;
    this.playerAvatar?.destroy(); this.playerAvatar = null;
    this.npcAvatar?.destroy(); this.npcAvatar = null;
    this.destroyLayers();
  }

  private destroyLayers(): void {
    for (const g of [this.floodGfx, this.groundGfx, this.bodyGfx, this.airGfx, this.uiGfx]) g?.destroy();
    this.floodGfx = this.groundGfx = this.bodyGfx = this.airGfx = this.uiGfx = null;
  }

  private ensureLayers(): void {
    const { scene } = this.api;
    if (!this.groundGfx) this.groundGfx = scene.add.graphics().setDepth(2.6);
    if (!this.floodGfx) this.floodGfx = scene.add.graphics().setDepth(2.8);
    if (!this.bodyGfx) this.bodyGfx = scene.add.graphics().setDepth(4.9);
    if (!this.airGfx) this.airGfx = scene.add.graphics().setDepth(6.4);
    if (!this.uiGfx) this.uiGfx = scene.add.graphics().setDepth(9.2);
  }

  private makeAvatar(owner: Owner): BaseAvatar {
    return makeSkinAvatar(this.api.skinId(owner), this.api.scene) ?? new MercuryAvatar(this.api.scene, (c) => this.api.color(owner, c));
  }

  private ensureAvatars(): void {
    if (this.isMercury('player') && !this.playerAvatar) this.playerAvatar = this.makeAvatar('player');
    if (!this.isMercury('player') && this.playerAvatar) { this.playerAvatar.destroy(); this.playerAvatar = null; }
    if (this.isMercury('npc') && !this.npcAvatar) this.npcAvatar = this.makeAvatar('npc');
    if (!this.isMercury('npc') && this.npcAvatar) { this.npcAvatar.destroy(); this.npcAvatar = null; }
  }

  private updateAvatars(delta: number): void {
    for (const owner of BOTH) {
      const av = owner === 'player' ? this.playerAvatar : this.npcAvatar;
      if (!av) continue;
      const f = this.fighter(owner);
      const s = this.side(owner);
      if (av instanceof MercuryAvatar) {
        av.lives = MAX_MELTS - s.melts;
        av.runes = s.stacks;
      }
      av.setFacing(this.aimAngle(owner));
      av.setMastered(false);
      if (s.thermo) av.setHold('charge', this.aimAngle(owner));
      else if (s.slide) av.setHold('ride');
      else av.setHold(null);
      const show = this.alive(f) && !this.isSlime(owner) && !s.beads;
      av.update(delta, f?.x ?? 0, f?.y ?? 0, show ? 1 : 0);
    }
  }

  private anyMercury(): boolean { return BOTH.some((o) => this.isMercury(o)); }

  private idle(): boolean {
    if (this.anyMercury()) return false;
    if (this.playerAvatar || this.npcAvatar) return false;
    return !(this.puddles.length || this.shots.length || this.fx.length || this.sharks.length || this.stored.length
      || this.slowed.size || this.multed.size || this.hid.size || this.ghosts.size || this.yanks.size);
  }

  update(_time: number, delta: number): void {
    if (this.idle()) {
      if (this.groundGfx) this.destroyLayers();
      return;
    }
    const dt = Math.min(0.05, delta / 1000);
    this.t += dt;
    this.ensureLayers();
    this.ensureAvatars();
    this.installDefiers();
    this.tickMelts();
    this.applyBodyStates();
    this.tickThermos();
    this.tickShots(dt);
    this.tickDashes(dt);
    this.tickBeads(dt);
    this.tickSlides(dt);
    this.tickPuddles(dt);
    this.tickStored();
    this.tickSharks();
    this.tickYanks(dt);
    this.tickBotMetal();
    this.tickPoison();
    this.writeMults();
    this.tickSlows();
    this.tickTank();
    const now = this.now;
    this.fx = this.fx.filter((e) => now - e.born < e.ms);
    if (!this.flooded() && this.waveH) { this.waveH = null; this.waveV = null; this.lastPos.clear(); }
    this.relabelBars();
    this.draw();
    this.updateAvatars(delta);
  }

  /** The tray: slime names while melted. */
  private relabelBars(): void {
    const mode = this.isMercury('player') ? (this.isSlime('player') ? 'slime' : 'solid') : '';
    if (mode === this.barsMode) return;
    this.barsMode = mode;
    if (!mode) return;
    this.api.abilityBars.forEach((bar) => {
      const ab = mercuryElement.abilities.find((a) => a.id === bar.abilityId);
      if (!ab) return;
      const g = mode === 'slime' ? MERCURY_SLIME_TEXT[ab.id] : null;
      bar.lbl?.setText(`${ab.displayKey}  ${g ? g.name : ab.name}`);
      bar.desc?.setText(g ? g.description : ab.description);
    });
  }

  // ── Drawing ────────────────────────────────────────────────────────────────

  private draw(): void {
    const gg = this.groundGfx, fg = this.floodGfx, bg = this.bodyGfx, ag = this.airGfx, ug = this.uiGfx;
    if (!gg || !fg || !bg || !ag || !ug) return;
    gg.clear(); fg.clear(); bg.clear(); ag.clear(); ug.clear();
    const now = this.now;
    const t = this.t;

    for (const p of this.puddles) {
      const grow = Math.min(1, (now - p.born) / 180);
      if (p.recall) {
        drawPuddle(ag, this.col(p.owner), p.x, p.y, p.r * 0.45, p.seed, t, 0.95);
      } else {
        drawPuddle(gg, this.col(p.owner), p.x, p.y, p.r * grow, p.seed, t);
      }
    }
    for (const b of this.stored) drawStoredBead(gg, this.col(b.owner), b.x, b.y, t + b.born * 0.001, 1);

    this.drawFlood(fg);

    for (const owner of BOTH) {
      if (!this.isMercury(owner)) continue;
      const f = this.fighter(owner);
      if (!this.alive(f)) continue;
      const s = this.side(owner);
      const col = this.col(owner);
      const face = this.aimAngle(owner);
      if (s.beads) {
        for (const b of s.beads.list) drawBead(bg, col, b.x, b.y, t, Math.atan2(s.beads.ty - b.y, s.beads.tx - b.x), 1, b.hurt);
      } else if (s.q) {
        // Under the flood: just two eyes peering out of the metal.
        drawEyes(ag, col, f.x, f.y - 2, face, 0.9, 0.9);
        ag.lineStyle(1.5, col(HG.lit), 0.5);
        ag.strokeEllipse(f.x, f.y + 4, 34 + Math.sin(t * 5) * 4, 10);
      } else if (s.slime) {
        const stretch = s.dash ? 1 : 0;
        drawSlime(bg, col, f.x, f.y, t, face, 1, stretch);
        // How long until it reforms.
        const left = Phaser.Math.Clamp((s.slime.until - now) / this.meltMs(owner), 0, 1);
        ug.lineStyle(3, col(HG.lit), 0.7);
        ug.beginPath();
        ug.arc(f.x, f.y + 2, 30, -Math.PI / 2, -Math.PI / 2 + TAU * left);
        ug.strokePath();
      }
      if (s.runes) {
        const ptr = owner === 'player' ? { x: this.api.pointer.worldX, y: this.api.pointer.worldY } : null;
        for (let k = 0; k < 3; k++) {
          const p = this.runePos(owner, k);
          ug.lineStyle(2, col(HG.body), 0.5);
          ug.lineBetween(f.x, f.y, p.x, p.y);
          const hover = !!ptr && Math.hypot(ptr.x - p.x, ptr.y - p.y) < RUNE_PICK_R;
          drawRune(ug, col, p.x, p.y, k, t, hover);
        }
      }
      if (s.thermo) {
        drawThermometer(ug, col, f.x + 32, f.y - 4, this.thermoLevel(owner), ZONE_PRECISE, ZONE_PERFECT);
      }
      if (s.slide) {
        for (let i = 1; i <= 3; i++) {
          ag.fillStyle(col(HG.lit), 0.35 - i * 0.08);
          ag.fillEllipse(f.x - Math.cos(s.slide.ang) * i * 12, f.y + 14 - Math.sin(s.slide.ang) * i * 12, 22, 6);
        }
      }
    }

    for (const sh of this.shots) {
      drawDrop(ag, this.col(sh.owner), sh.x, sh.y, Math.atan2(sh.vy, sh.vx), sh.r);
    }

    for (const sk of this.sharks) {
      const p = Phaser.Math.Clamp((now - sk.born) / SHARK_MS, 0, 1);
      const ang = Math.atan2(sk.y2 - sk.y1, sk.x2 - sk.x1);
      drawShark(ag, this.col(sk.owner), sk.x1 + (sk.x2 - sk.x1) * p, sk.y1 + (sk.y2 - sk.y1) * p, ang, p);
    }

    for (const e of this.fx) {
      const k = (now - e.born) / e.ms;
      const col = this.col(e.owner);
      switch (e.kind) {
        case 'ring':
          ag.lineStyle(3 * (1 - k), col(HG.lit), 0.8 * (1 - k));
          ag.strokeCircle(e.x, e.y, e.r * (0.4 + k * 0.8));
          break;
        case 'splash':
          for (let i = 0; i < 8; i++) {
            const a = (i / 8) * TAU + e.born;
            const d = e.r * k;
            ag.fillStyle(col(HG.body), 1 - k);
            ag.fillCircle(e.x + Math.cos(a) * d, e.y + Math.sin(a) * d * 0.6 - Math.sin(k * Math.PI) * 12, 4 * (1 - k) + 1);
          }
          ag.lineStyle(2, col(HG.lit), 0.6 * (1 - k));
          ag.strokeEllipse(e.x, e.y, e.r * 2 * k, e.r * 0.8 * k);
          break;
        case 'pop':
          ag.fillStyle(col(HG.lit), 0.8 * (1 - k));
          ag.fillCircle(e.x, e.y, e.r * (0.5 + k));
          break;
        case 'beam': {
          const ex = e.x + Math.cos(e.ang) * e.r, ey = e.y + Math.sin(e.ang) * e.r;
          ag.lineStyle(BEAM_W * (1 - k * 0.6), col(HG.dark), 0.9 * (1 - k));
          ag.lineBetween(e.x, e.y, ex, ey);
          ag.lineStyle(BEAM_W * 0.55 * (1 - k * 0.5), col(HG.lit), 1 - k);
          ag.lineBetween(e.x, e.y, ex, ey);
          ag.lineStyle(2, col(HG.shine), 1 - k);
          ag.lineBetween(e.x, e.y, ex, ey);
          for (let i = 0; i < 6; i++) {
            const u = rnd(e.born + i);
            ag.fillStyle(col(HG.body), 1 - k);
            ag.fillCircle(e.x + Math.cos(e.ang) * e.r * u + (rnd(i + e.born * 2) - 0.5) * 30 * k, e.y + Math.sin(e.ang) * e.r * u + (rnd(i * 3 + e.born) - 0.5) * 30 * k, 3);
          }
          break;
        }
        case 'spike': {
          const h = k < 0.25 ? k / 0.25 : k > 0.7 ? (1 - k) / 0.3 : 1;
          drawSpike(ag, col, e.x, e.y, h, e.r);
          break;
        }
        case 'lance': {
          const ext = k < 0.2 ? k / 0.2 : k > 0.75 ? (1 - k) / 0.25 : 1;
          drawLance(ag, col, e.x, e.y, e.ang, e.r * ext);
          break;
        }
      }
    }
  }

  /** The flooded floor: rises from the caster, ripples, catches the light. */
  private drawFlood(g: Phaser.GameObjects.Graphics): void {
    const owner = this.flooded();
    if (!owner || !this.waveH) return;
    const q = this.side(owner).q!;
    const b = this.api.bounds;
    const now = this.now;
    const col = this.col(owner);
    const fill = Phaser.Math.Clamp((now - q.start) / FLOOD_MS, 0, 1);
    const fade = Phaser.Math.Clamp((q.until - now) / 500, 0, 1);
    const a = 0.88 * fade;
    const maxR = Math.hypot(b.width, b.height);
    const R = maxR * fill;
    const { cols, rows } = this;
    const h = this.waveH;
    if (fill < 1) {
      g.fillStyle(col(HG.body), a);
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          const cx = b.left + x * CELL + CELL / 2, cy = b.top + y * CELL + CELL / 2;
          if (Math.hypot(cx - q.x, cy - q.y) < R) g.fillRect(cx - CELL / 2, cy - CELL / 2, CELL, CELL);
        }
      }
      g.lineStyle(3, col(HG.lit), 0.8 * fade);
      g.strokeCircle(q.x, q.y, R);
    } else {
      g.fillStyle(col(HG.body), a);
      g.fillRect(b.left, b.top, b.width, b.height);
    }
    // Slow sheen bands sweeping across the metal.
    for (let i = 0; i < 3; i++) {
      const off = ((this.t * 40 + i * 260) % (b.width + 200)) - 100;
      g.fillStyle(col(HG.lit), 0.12 * fade * fill);
      g.fillTriangle(b.left + off, b.top, b.left + off + 70, b.top, b.left + off - 120, b.bottom);
      g.fillTriangle(b.left + off + 70, b.top, b.left + off - 50, b.bottom, b.left + off - 120, b.bottom);
    }
    // Ripples: light on the slopes facing up-left, shade on the others.
    for (let y = 1; y < rows - 1; y++) {
      for (let x = 1; x < cols - 1; x++) {
        const i = y * cols + x;
        const slope = (h[i - 1] - h[i + 1]) + (h[i - cols] - h[i + cols]);
        if (Math.abs(slope) < 0.08) continue;
        const cx = b.left + x * CELL, cy = b.top + y * CELL;
        if (fill < 1 && Math.hypot(cx - q.x, cy - q.y) > R) continue;
        const s = Phaser.Math.Clamp(Math.abs(slope) * 0.35, 0, 0.6) * fade;
        g.fillStyle(col(slope > 0 ? HG.shine : HG.deep), s);
        g.fillRect(cx, cy, CELL, CELL);
      }
    }
  }

  // ── Registry hooks ─────────────────────────────────────────────────────────

  handleInput(_time: number, pointer: Phaser.Input.Pointer, mouseX: number, mouseY: number): void {
    if (!this.isMercury('player')) return;
    const p = this.api.player;
    if (!this.alive(p)) return;
    const s = this.side('player');
    const ctx = (): CastContext => this.api.buildPlayerContext(mouseX, mouseY);
    const just = (k: Phaser.Input.Keyboard.Key): boolean => Phaser.Input.Keyboard.JustDown(k);
    const { eKey, rKey, fKey, qKey } = this.api;
    const down = pointer.leftButtonDown();
    const pressed = down && !s.ptrWasDown;
    const released = !down && s.ptrWasDown;
    s.ptrWasDown = down;
    const wx = pointer.worldX, wy = pointer.worldY;

    let clickTaken = false;
    if (s.runes && pressed) {
      for (let k = 0; k < 3; k++) {
        const rp = this.runePos('player', k);
        if (Math.hypot(wx - rp.x, wy - rp.y) < RUNE_PICK_R) { this.pickRune('player', k); clickTaken = true; break; }
      }
    }

    if (s.q) {
      this.handleMetalInput(s.q, pressed, down, released, wx, wy);
    } else if (!clickTaken && down && !s.runes && this.clickReady('player')) {
      p.castAbility(MERCURY_ID.click, ctx());
    } else if (!clickTaken && pressed && s.runes && this.clickReady('player')) {
      p.castAbility(MERCURY_ID.click, ctx());
    }

    if (just(eKey)) {
      if (s.thermo) this.fireSplatter('player');
      else if (this.eReady('player')) p.castAbility(MERCURY_ID.e, ctx());
      else Sfx.play('ui-denied', { volume: 0.3 });
    }
    if (just(rKey)) {
      if (this.rReady('player')) p.castAbility(MERCURY_ID.r, ctx());
      else Sfx.play('ui-denied', { volume: 0.3 });
    }
    if (just(fKey)) {
      if (this.fReady('player')) p.castAbility(MERCURY_ID.f, ctx());
      else Sfx.play('ui-denied', { volume: 0.3 });
    }
    if (just(qKey) && !s.q) p.castAbility(MERCURY_ID.q, ctx());
  }

  /** Metallurgy's mouse: hold for spikes, drag for the shark, press by a wall for a lance. */
  private handleMetalInput(q: Metal, pressed: boolean, down: boolean, released: boolean, wx: number, wy: number): void {
    const s = this.side('player');
    const now = this.now;
    if (pressed) {
      s.drag = { x: wx, y: wy, dragging: false };
      const wall = this.nearWall(wx, wy);
      if (wall && now >= q.nextWall) {
        q.nextWall = now + WALL_CD;
        this.qLance('player', wall.x, wall.y, wall.ang);
        q.nextSpike = now + 400;
      } else {
        this.qSpike('player', wx, wy);
        q.nextSpike = now + SPIKE_EVERY;
      }
    }
    if (down && s.drag) {
      if (!s.drag.dragging && Math.hypot(wx - s.drag.x, wy - s.drag.y) > DRAG_MIN) s.drag.dragging = true;
      if (!s.drag.dragging && now >= q.nextSpike) {
        q.nextSpike = now + SPIKE_EVERY;
        this.qSpike('player', wx + (Math.random() - 0.5) * 24, wy + (Math.random() - 0.5) * 24);
      }
    }
    if (released && s.drag) {
      if (s.drag.dragging) this.qShark('player', s.drag.x, s.drag.y, wx, wy);
      s.drag = null;
    }
  }

  private speedMultFor(owner: Owner): number {
    const s = this.side(owner);
    let m = Math.pow(RUNE_SPEED, s.stacks[1]);
    if (this.isSlime(owner)) m *= SLIME_SPEED;
    if (this.now < s.puddleBoostUntil) m *= PUDDLE_BOOST;
    if (this.now < s.recallBoost.until) m *= s.recallBoost.mult;
    return m;
  }

  private speedMult(who: Owner): number {
    const f = this.fighter(who);
    if (!this.alive(f)) return 1;
    let m = 1;
    // The enemy's flood.
    const other: Owner = who === 'player' ? 'npc' : 'player';
    if (this.isMercury(other) && this.side(other).q) m *= Q_SLOW;
    if (this.isMercury(who)) {
      m *= this.speedMultFor(who);
      // The bot slides through the speed mult; the player's slide is a ridden velocity.
      const sl = this.side(who).slide;
      if (who === 'npc' && sl) m *= sl.mult;
    }
    return m;
  }

  getPlayerSpeedMult(): number { return this.speedMult('player'); }
  getNpcSpeedMult(): number { return this.speedMult('npc'); }

  playerVelocity(speed: number): { vx: number; vy: number } | null {
    const p = this.api.player;
    if (!this.alive(p)) return null;
    const y = this.yanks.get(p);
    if (y) return { vx: y.vx, vy: y.vy };
    if (!this.isMercury('player')) return null;
    const s = this.side('player');
    if (s.beads) return { vx: 0, vy: 0 };
    if (s.dash) return { vx: s.dash.vx, vy: s.dash.vy };
    if (s.slide) return { vx: Math.cos(s.slide.ang) * speed * s.slide.mult, vy: Math.sin(s.slide.ang) * speed * s.slide.mult };
    return null;
  }

  isPlayerControlLost(): boolean {
    const p = this.api.player;
    return !!p && this.yanks.has(p);
  }

  locksNpc(): boolean {
    const n = this.api.npc;
    if (!n || !this.owns(n)) return false;
    if (this.yanks.has(n)) return true;
    return this.isMercury('npc') && (!!this.side('npc').dash || !!this.side('npc').beads);
  }

  notifyAoeDamage(x: number, y: number, radius: number, attacker: Owner, damage: number): void {
    for (const owner of BOTH) {
      if (owner === attacker || !this.simulates(owner)) continue;
      const bd = this.side(owner).beads;
      if (!bd) continue;
      for (const b of bd.list) {
        if (Math.hypot(b.x - x, b.y - y) > radius + BEAD_R) continue;
        b.hurt = 1;
        this.beadHurt(owner, damage);
      }
    }
  }

  cancelCharges(f: Fighter): string[] {
    for (const owner of BOTH) {
      if (this.fighter(owner) !== f) continue;
      const s = this.side(owner);
      if (s.thermo) { s.thermo = null; this.spend(owner, 'splat', this.splatCd(owner)); return ['Splatter']; }
    }
    return [];
  }

  getBarRatio(abilityId: string, time: number): number | null {
    if (!this.isMercury('player')) return null;
    const s = this.side('player');
    const slime = this.isSlime('player');
    const r = (key: string, ms: number): number => Phaser.Math.Clamp(1 - ((s.readyAt[key] ?? 0) - time) / ms, 0, 1);
    switch (abilityId) {
      case MERCURY_ID.click: return s.q ? 1 : slime ? r('dash', DASH_CD) : r('shot', SHOT_CD);
      case MERCURY_ID.e: return s.thermo ? this.thermoLevel('player') : slime ? r('beads', BEADS_CD) : r('splat', this.splatCd('player'));
      case MERCURY_ID.r: return slime ? r('recall', RECALL_CD) : r('slide', this.slideCd('player'));
      case MERCURY_ID.f: return slime ? (s.runeUsed ? 0 : 1) : r('bead', this.beadCd('player'));
      case MERCURY_ID.q: return s.q ? Math.max(0, s.q.until - time) / METAL_MS : null;
    }
    return null;
  }

  /** Online pseudo-casts, all `mcy-`. They describe the sender's Mercury (our npc) or our own body. */
  replayNet(id: string): boolean {
    if (!id.startsWith('mcy-')) return false;
    const [head, ...rest] = id.split(':');
    const n = (i: number): number => Number(rest[i]) || 0;
    const s = this.side('npc');
    switch (head) {
      case 'mcy-m':
        s.melts = Math.min(MAX_MELTS, s.melts + 1);
        s.slime = { start: this.now, until: this.now + this.meltMs('npc') };
        s.runeUsed = false;
        s.thermo = null;
        this.addFx('splash', 'npc', this.mx(n(0)), n(1), { r: 50, ms: 520 });
        if (this.focus('npc', 'liquefaction')) this.meltBurst('npc', this.mx(n(0)), n(1));
        this.sfx('npc', 'slime-splat', this.mx(n(0)), 0.7, 0.9);
        break;
      case 'mcy-r':
        s.slime = null;
        s.q = null;
        s.runes = null;
        s.beads = null;
        this.addFx('splash', 'npc', this.mx(n(0)), n(1), { r: 36, ms: 420 });
        break;
      case 'mcy-pd':
        this.addPuddle('npc', this.mx(n(0)), n(1), false);
        break;
      case 'mcy-sb':
        this.dropBead('npc', this.mx(n(0)), n(1), this.beadCost('npc'));
        break;
      case 'mcy-sbx': {
        const x = this.mx(n(0)), y = n(1);
        const i = this.stored.findIndex((b) => b.owner === 'npc' && Math.hypot(b.x - x, b.y - y) < 30);
        if (i >= 0) this.stored.splice(i, 1);
        break;
      }
      case 'mcy-rn': {
        const k = Phaser.Math.Clamp(Math.round(n(0)), 0, 2);
        s.stacks[k]++;
        s.runes = null;
        break;
      }
      case 'mcy-e':
        this.fireSplatter('npc', Phaser.Math.Clamp(Math.round(n(0)), 0, 2), n(1));
        break;
      case 'mcy-bd':
        if (s.beads) { s.beads.tx = this.mx(n(0)); s.beads.ty = n(1); }
        break;
      case 'mcy-sp':
        this.qSpike('npc', this.mx(n(0)), n(1));
        break;
      case 'mcy-wl':
        this.qLance('npc', this.mx(n(0)), n(1), n(2));
        break;
      case 'mcy-sh':
        // Our own body is ours to pull: the shark lands here exactly as it did there.
        this.qShark('npc', this.mx(n(0)), n(1), this.mx(n(2)), n(3));
        break;
    }
    return true;
  }

  // ── Bot ────────────────────────────────────────────────────────────────────
  // Synergies (the bot synergy contract), every geometry check kit-side:
  //   Momentum Shot → Splatter: the shot's vulnerability doubles into Splatter's bonus, so the bot
  //     starts the thermometer once the target is vulnerable (`npcSplatterReady`) and aims for a grade
  //     by difficulty (`botWant`).
  //   Puddles → Slick-Slide: it slides through its own puddles on the way to the target
  //     (`npcSlideLine`), each one stretching the slide.
  //   Puddles → slime speed: melted, it rolls over its own nearest puddle for the burst (`npcPuddleSpot`).
  //   Puddles → Recall: it recalls when puddles would fly through the target or there are many (`npcRecallValue`).
  //   Bead → melt: while a slime it heads for its own stored bead to reform early with the life back
  //     (`npcBeadSpot`); solid and hurt, it walks to one to heal.
  //   Rune Splay: once per melt, picked by situation.
  //   Poison → Extreme Metallurgy: it floods once the target is well poisoned, so the vulnerability
  //     holds for the whole flood; on the flood it lances targets near walls and sharks them into its puddles.

  /** Target vulnerable enough to make Splatter's bonus count. Side-effect free. */
  npcSplatterReady(target: Fighter): boolean { return this.vulnOf('npc', target) >= 0.12; }

  /** A puddle of ours roughly on the way to the target (worth sliding through). Side-effect free. */
  npcSlideLine(target: Fighter): Pt | null {
    const f = this.fighter('npc');
    const d = Math.hypot(target.x - f.x, target.y - f.y);
    let best: Puddle | null = null;
    let bd = Infinity;
    for (const p of this.puddles) {
      if (p.owner !== 'npc' || p.recall) continue;
      const dp = Math.hypot(p.x - f.x, p.y - f.y);
      if (dp > d || dp < 30) continue;
      if (this.segDist(p.x, p.y, f.x, f.y, target.x, target.y) > 70) continue;
      if (dp < bd) { bd = dp; best = p; }
    }
    return best ? { x: best.x, y: best.y } : null;
  }

  /** The nearest own puddle worth rolling over as a slime. Side-effect free. */
  npcPuddleSpot(): Pt | null {
    const f = this.fighter('npc');
    if (this.now < this.side('npc').puddleBoostUntil) return null;
    let best: Puddle | null = null;
    let bd = 170;
    for (const p of this.puddles) {
      if (p.owner !== 'npc' || p.recall) continue;
      const d = Math.hypot(p.x - f.x, p.y - f.y);
      if (d < bd) { bd = d; best = p; }
    }
    return best ? { x: best.x, y: best.y } : null;
  }

  /** How good a recall is now: puddles that would fly through the target count triple. Side-effect free. */
  npcRecallValue(target: Fighter): number {
    const f = this.fighter('npc');
    let v = 0;
    for (const p of this.puddles) {
      if (p.owner !== 'npc' || p.recall) continue;
      v += this.segDist(target.x, target.y, p.x, p.y, f.x, f.y) < this.bodyR(target) + 14 ? 3 : 0.5;
    }
    return v;
  }

  /** An own stored bead to go to. Side-effect free. */
  npcBeadSpot(): Pt | null {
    const f = this.fighter('npc');
    let best: StoredBead | null = null;
    let bd = Infinity;
    for (const b of this.stored) {
      if (b.owner !== 'npc') continue;
      const d = Math.hypot(b.x - f.x, b.y - f.y);
      if (d < bd) { bd = d; best = b; }
    }
    return best ? { x: best.x, y: best.y } : null;
  }

  bot(b: KitBot): string | null {
    const cast = (id: string, x?: number, y?: number): string | null => (b.cast(id, x, y) ? id : null);
    const s = this.side('npc');
    const tgt = b.target;
    if (s.beads || s.dash) return null;
    if (s.thermo) { b.stop(); return null; }

    if (s.q) {
      // The flood plays itself (tickBotMetal); keep at a distance.
      if (b.dist < 180) {
        const a = Math.atan2(b.self.y - tgt.y, b.self.x - tgt.x);
        b.moveToward(b.self.x + Math.cos(a) * 120, b.self.y + Math.sin(a) * 120, 10);
      } else b.stop();
      return null;
    }

    if (s.slime) {
      if (s.runes) {
        const k = s.melts >= 2 ? 2 : b.dist < 260 ? 0 : 1;
        this.pickRune('npc', k);
        return null;
      }
      if (!b.skipSpecials && this.fReady('npc')) { const c = cast(MERCURY_ID.f); if (c) return c; }
      const bead = this.npcBeadSpot();
      if (bead) { b.moveToward(bead.x, bead.y, 4); return null; }
      if (!b.skipSpecials) {
        if (b.self.getCooldownRatio(MERCURY_ID.q) >= 1 && this.vulnOf('npc', tgt) >= 0.1) { const c = cast(MERCURY_ID.q); if (c) return c; }
        if (this.rReady('npc') && this.npcRecallValue(tgt) >= 3) { const c = cast(MERCURY_ID.r); if (c) return c; }
        if (b.dist < 260 && this.eReady('npc')) { const c = cast(MERCURY_ID.e, tgt.x, tgt.y); if (c) return c; }
      }
      const pd = this.npcPuddleSpot();
      if (pd && b.dist > 160) { b.moveToward(pd.x, pd.y, 6); return null; }
      b.moveToward(tgt.x, tgt.y, 40);
      if (b.dist < 170 && this.clickReady('npc')) return cast(MERCURY_ID.click, tgt.x, tgt.y);
      return null;
    }

    if (!b.skipSpecials) {
      if (b.self.getCooldownRatio(MERCURY_ID.q) >= 1 && (this.vulnOf('npc', tgt) >= 0.15 || b.hpRatio < 0.3) && b.dist < 500) {
        const c = cast(MERCURY_ID.q); if (c) return c;
      }
      if (this.eReady('npc') && b.dist < 420 && (this.npcSplatterReady(tgt) || b.dist < 160)) {
        const c = cast(MERCURY_ID.e, b.aimX, b.aimY); if (c) return c;
      }
      if (this.fReady('npc') && b.hpRatio > 0.8 && b.dist > 300 && !this.npcBeadSpot()) {
        const c = cast(MERCURY_ID.f); if (c) return c;
      }
      const ram = this.focus('npc', 'quicksilver') && b.dist > 90 && b.dist < 340;
      if (this.rReady('npc') && (b.dist > 260 || ram)) {
        const line = this.npcSlideLine(tgt);
        if (line || ram || b.dist > 420) { const c = cast(MERCURY_ID.r, tgt.x, tgt.y); if (c) return c; }
      }
    }

    const bead = b.hpRatio < 0.5 ? this.npcBeadSpot() : null;
    if (bead) b.moveToward(bead.x, bead.y, 4);
    else if (s.slide) {
      const line = this.npcSlideLine(tgt);
      b.moveToward(line?.x ?? tgt.x, line?.y ?? tgt.y, 10);
    } else if (b.dist < 180) {
      const a = Math.atan2(b.self.y - tgt.y, b.self.x - tgt.x) + 0.6;
      b.moveToward(b.self.x + Math.cos(a) * 120, b.self.y + Math.sin(a) * 120, 10);
    } else if (b.dist > 360) b.moveToward(tgt.x, tgt.y, 300);
    else {
      // Strafe: Momentum Shot hits harder on the move.
      const a = Math.atan2(tgt.y - b.self.y, tgt.x - b.self.x) + Math.PI / 2 * (Math.sin(this.t * 0.7) > 0 ? 1 : -1);
      b.moveToward(b.self.x + Math.cos(a) * 80, b.self.y + Math.sin(a) * 80, 10);
    }

    if (this.clickReady('npc') && b.dist < SHOT_RANGE) return cast(MERCURY_ID.click, b.aimX, b.aimY);
    return null;
  }
}
