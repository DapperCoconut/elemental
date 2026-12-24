import Phaser from 'phaser';
import { type Fighter, splashOf } from '../../entities/Fighter';
import { Projectile } from '../../combat/Projectile';
import { Sfx } from '../../audio';
import type { CastContext } from '../Ability';
import { FONT_DISPLAY } from '../../ui/Theme';
import { BaseAvatar, TAU } from './ElementVisuals';
import { makeSkinAvatar } from './skins/SkinAvatars';
import type { KitArenaApi, KitBot, KitModule, Owner } from './KitModule';
import {
  AD, AdrenalineAvatar, drawBasketball, drawBat, drawCrack, drawFallenHelmet, drawFirePatch, drawFootball,
  drawGolfBall, drawRail, drawReceiver, drawSkateboard, drawSpring, drawStaminaBar, drawTee,
} from './AdrenalineVisuals';

const BOTH: Owner[] = ['player', 'npc'];
type ColorFn = (base: number) => number;
type Dir = 'U' | 'D' | 'L' | 'R';

export const ADRENALINE_ELEMENT_ID = 'adrenaline';
export const ADR_ID = {
  click: 'adr-putt',
  e: 'adr-touchdown',
  r: 'adr-batter',
  f: 'adr-sk8r',
  q: 'adr-dunk',
};

/** What ArenaScene hands this kit on top of the shared adapter. */
export interface AdrenalineExtras {
  /** Top edge of the strip under the big health bar. */
  stripTop: () => number;
  /** `time.now` of the player's last dodge. */
  lastDodgeAt: () => number;
}

// ── Passive: Protected ────────────────────────────────────────────────────────
const HELMET_HITS = 3;
const HELMET_RESPAWN_MS = 15000;

// ── Passive: Sprint ───────────────────────────────────────────────────────────
const STAMINA_MAX = 100;
const SPRINT_MULT = 1.55;
const SPRINT_DRAIN = 30;
const STAMINA_REGEN = 20;
/** Run dry and the bar refills slowly, all the way, before you can sprint again. */
const STAMINA_REGEN_EXHAUSTED = 11;
const REGEN_DELAY = 700;
const DODGE_COST = 25;

// ── Click: Putt ───────────────────────────────────────────────────────────────
const PUTT_CHARGE_MS = 1100;
const STILL_SPEED = 22;
const BALL_SPEED_MIN = 260;
const BALL_SPEED_MAX = 900;
const BALL_SPEED_CAP = 1700;
const BALL_R = 6;
const BALL_DRAG = 90;
const BALL_DRAG_K = 0.45;
const BALL_REST_SPEED = 22;
const BALL_REST_MS = 8000;
const BALL_MIN_HIT = 110;
const BALL_DMG_MIN = 3;
const BALL_DMG_PER = 11;
const BALL_WALL_KEEP = 0.86;
const BALL_HIT_KEEP = 0.55;
const BALL_HIT_CD = 350;
const MAX_BALLS = 6;
/** Strokes over the start: an eagle (−2) off the tee, +1 for every wall it bounces off. */
const PAR_NAMES = ['EAGLE  −2', 'BIRDIE  −1', 'PAR  E', 'BOGEY  +1', 'DOUBLE BOGEY  +2', 'TRIPLE BOGEY  +3'];
const PAR_MULT = [1.25, 1.1, 1, 0.85, 0.7, 0.6, 0.5];

// ── Right-click: springs ──────────────────────────────────────────────────────
const MAX_SPRINGS = 3;
const SPRING_R = 18;
const SPRING_GAP = 350;
const SPRING_BALL_MULT = 1.6;
const SPRING_BALL_ADD = 300;
const SPRING_CD = 450;
const SPRING_USER_MS = 1400;
const SPRING_USER_MULT = 1.6;
const SPRING_USER_CD = 900;

// ── E: Touchdown ──────────────────────────────────────────────────────────────
const TD_SET_MS = 1000;
const TD_RUN_MAX_MS = 2800;
const FOOTBALL_SPEED = 540;
const FOOTBALL_MIN = 80;
const FOOTBALL_MAX = 620;
const CATCH_R = 18;
/** The ball is catchable over this last stretch of its flight. */
const CATCH_WINDOW = 150;
const CARRY_SPEED = 300;
const CARRY_MS = 3500;
const TD_DMG = 24;
const TD_R = 72;
const TD_DIRECT_DMG = 6;

// ── R: Batter Up ──────────────────────────────────────────────────────────────
const BAT_CHARGE_MS = 1400;
const BAT_CHARGE_SPEED = 0.7;
const SWING_MS = 220;
const BAT_REACH_MIN = 46;
const BAT_REACH_PER = 46;
const BAT_ARC = 1.2;
const BAT_DMG_MIN = 8;
const BAT_DMG_PER = 20;
const BAT_KNOCK = 170;
const BAT_BALL_MIN = 800;
const BAT_BALL_PER = 900;
/** At this charge the bat sets balls and shots on fire. */
const FIRE_AT = 0.97;
const BALL_FIRE_MS = 4000;
const FIRE_PATCH_MS = 2200;
const FIRE_PATCH_R = 15;
const FIRE_PATCH_STEP = 26;
const BURN_MS = 2500;
const PATCH_BURN_MS = 1200;

// ── F: Sk8r ───────────────────────────────────────────────────────────────────
const SKATE_MS = 10000;
const DRAG_STEP = 36;
const SKATE_PUSH = 170;
const SKATE_MAX = 480;
const SKATE_FRICTION = 0.45;
const SKATE_DIST_STEP = 160;
const TRICK_WINDOW = 900;
const TRICK_MS = 420;
const GRIND_SPEED = 380;
const GRIND_SNAP = 12;
const GRIND_TICK = 250;
const RAIL_INSET = 46;
const RAM_MS = 320;
const RAM_SPEED = 950;
const RAM_SEEK = 460;
const RAM_BASE = 6;
const RAM_PER = 1.6;
const RAM_MAX = 70;
const TRICKS: Array<{ name: string; seq: Dir[]; bonus: number }> = [
  { name: 'Laser Flip', seq: ['L', 'R', 'L', 'R'], bonus: 5 },
  { name: '360 Flip', seq: ['D', 'R', 'U'], bonus: 4 },
  { name: 'Pop Shove-it', seq: ['D', 'L', 'U'], bonus: 4 },
  { name: 'Impossible', seq: ['U', 'D', 'U'], bonus: 3 },
  { name: 'Ollie', seq: ['D', 'U'], bonus: 2 },
  { name: 'Kickflip', seq: ['L', 'R'], bonus: 2 },
  { name: 'Heelflip', seq: ['R', 'L'], bonus: 2 },
];

// ── Q: DUNK ───────────────────────────────────────────────────────────────────
const DRIBBLE_START = 480;
const DRIBBLE_MIN = 110;
const DRIBBLE_ACCEL = 0.9;
const DRIBBLE_SPEED_PER = 0.035;
const DRIBBLE_SPEED_MAX = 0.55;
const DRIBBLE_MAX_MS = 9000;
const DUNK_REACH = 200;
const JUMP_MS = 520;
/** Moving this fast (px/s) when you jump is a full-power dunk; faster still goes up to 1.5×. */
const DUNK_SPEED_REF = 300;
const DUNK_DMG = 22;
const DUNK_DMG_PER = 22;
const DUNK_R = 80;
const DUNK_R_PER = 50;
const CRACK_MS = 6000;
const CRACK_SLOW = 0.7;

// Focuses
/** Back Nine: every wall takes a stroke off instead of adding one, and costs the ball no speed. */
const NINE_MULT = [0.7, 1, 1.3, 1.6, 1.9, 2.2];
/** Playbook: the other receivers run with the catcher and blow up too. */
const PLAYBOOK_DMG = 14;
/** Thrasher: a longer ride, and a ram that lands keeps you on the board. */
const THRASHER_SKATE_MS = 14000;
const THRASHER_KEEP = 0.5;
const THRASHER_RAM_GAP = 1200;
const THRASHER_RECOIL = 260;
/** What the click and the bat lose under the other focuses. */
const PLAYBOOK_PUTT = 0.65;
const THRASHER_BAT = 0.7;
const THRASHER_REGEN = 0.5;

interface Pt { x: number; y: number }
interface Ball {
  owner: Owner; x: number; y: number; vx: number; vy: number;
  strokes: number; fire: number; z: number; zv: number; spin: number;
  restAt: number; hitCd: Map<Fighter, number>; springCd: Map<Spring, number>;
  label: Phaser.GameObjects.Text | null; trailX: number; trailY: number; flashUntil: number;
}
interface Spring { owner: Owner; x: number; y: number; squashAt: number }
interface Receiver {
  pts: Pt[]; seg: number; x: number; y: number; ang: number; speed: number;
  done: boolean; caught: boolean; carryUntil: number; gone: boolean;
  /** Playbook: running with the catcher, without the ball. */
  escort: boolean;
}
interface Touchdown { phase: 'set' | 'run'; start: number; ang: number; receivers: Receiver[]; thrown: boolean }
interface Football { owner: Owner; x: number; y: number; vx: number; vy: number; travelled: number; range: number; spin: number }
interface Swing { start: number; ang: number; charge: number; hit: Set<Fighter>; balls: Set<Ball>; shots: Set<Projectile> }
interface Grind { rail: number; dir: 1 | -1; speed: number; nextTick: number }
interface Ram { ang: number; until: number; vx: number; vy: number }
interface Skate {
  start: number; vx: number; vy: number; combo: number;
  inputs: Array<{ d: Dir; at: number }>; anchor: Pt | null; grind: Grind | null; railCd: number;
  trickAt: number; trickKind: number; distAcc: number; ram: Ram | null; ramAt: number;
  sentCombo: number; sentAt: number; botNext: number; botQueue: Dir[];
}
interface Dribble { start: number; bounces: number; next: number; interval: number }
interface Jump { start: number; x0: number; y0: number; x1: number; y1: number; m: number }
interface Side {
  helmet: number; helmetBackAt: number;
  stamina: number; exhausted: boolean; sprinting: boolean; botSprint: boolean; regenAt: number; flash: number; lastDodge: number;
  putt: { start: number; x: number; y: number } | null; pendingPower: number;
  springAt: number;
  td: Touchdown | null; pendingSeed: number;
  bat: { start: number } | null; pendingCharge: number; swing: Swing | null;
  skate: Skate | null; dribble: Dribble | null; jump: Jump | null;
  boostUntil: number; springUserCd: Map<Spring, number>;
  px: number; py: number; speed: number;
  lmbWas: boolean; rmbWas: boolean; rWas: boolean;
  botPuttPower: number; botPuttAim: Pt | null; botBatWant: number;
}
function makeSide(): Side {
  return {
    helmet: HELMET_HITS, helmetBackAt: 0,
    stamina: STAMINA_MAX, exhausted: false, sprinting: false, botSprint: false, regenAt: 0, flash: 0, lastDodge: -99999,
    putt: null, pendingPower: 0, springAt: 0,
    td: null, pendingSeed: 0,
    bat: null, pendingCharge: 0, swing: null,
    skate: null, dribble: null, jump: null,
    boostUntil: 0, springUserCd: new Map(),
    px: NaN, py: NaN, speed: 0,
    lmbWas: false, rmbWas: false, rWas: false,
    botPuttPower: 0.5, botPuttAim: null, botBatWant: 1,
  };
}
interface Fx {
  kind: 'impact' | 'ring' | 'boom' | 'spark' | 'dust' | 'whiff';
  owner: Owner; x: number; y: number; ang: number; r: number; born: number; ms: number;
}
interface FallenHelmet { owner: Owner; x: number; y: number; vx: number; vy: number; z: number; zv: number; rot: number; vr: number; born: number }
interface FirePatch { owner: Owner; x: number; y: number; born: number }
interface Crack { owner: Owner; x: number; y: number; r: number; born: number; seed: number }
interface Yank { vx: number; vy: number; until: number }
interface Flaming { proj: Projectile; owner: Owner; lx: number; ly: number }
interface Rail { x1: number; y1: number; x2: number; y2: number }

/** A small seeded random (mulberry32), so both machines draw the same routes. */
function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Adrenaline (element id `adrenaline`) — an all-sports athlete in a football helmet.
 *
 * Protected: the helmet absorbs three shared-group shots (`blocksProjectile`), then falls off and
 * comes back 15s later. Sprint: Shift runs on a stamina bar drawn under the top health bar;
 * dodges cost stamina, and running dry means a slow full refill before sprinting again.
 *
 * Click Putt (golf balls that bounce round the arena and score their strokes), right-click springs,
 * E Touchdown (seeded receiver routes, click to throw), R Batter Up (held bat; balls and shots it
 * hits fly harder, on fire at full charge), F Sk8r (drag-steered skateboard, tricks, rails, a ram
 * recast), Q DUNK (dribble faster and faster, recast to leap and crack the floor).
 *
 * Online: the Adrenaline's own sim decides every hit. Relays, all `adx-`: `pp:p` (putt power, before
 * the cast), `sp:x:y` (spring), `rt:seed` (routes, before the E cast), `th:x:y` (throw), `cg:i`
 * (a receiver caught it), `tx:x:y` (touchdown blast), `bc:c` (bat charge, before the cast),
 * `kb:vx:vy:ms` (you were knocked back), `tk:i` (trick), `cb:n` (combo), `rm:ang` (ram),
 * `se:h` (skate over; h = helmet lost), `dk:x:y` (dunk leap), `dl:x:y:m` (dunk landed), `hk` (helmet off).
 */
export class AdrenalineKit implements KitModule {
  readonly id = ADRENALINE_ELEMENT_ID;
  private api: KitArenaApi & AdrenalineExtras;
  private playerAvatar: BaseAvatar | null = null;
  private npcAvatar: BaseAvatar | null = null;

  private groundGfx: Phaser.GameObjects.Graphics | null = null;
  private bodyGfx: Phaser.GameObjects.Graphics | null = null;
  private airGfx: Phaser.GameObjects.Graphics | null = null;
  private uiGfx: Phaser.GameObjects.Graphics | null = null;
  private hudGfx: Phaser.GameObjects.Graphics | null = null;
  private comboText: Record<Owner, Phaser.GameObjects.Text | null> = { player: null, npc: null };
  private shiftKey: Phaser.Input.Keyboard.Key | null = null;

  private sides: Record<Owner, Side> = { player: makeSide(), npc: makeSide() };
  private balls: Ball[] = [];
  private springs: Spring[] = [];
  private footballs: Football[] = [];
  private helmets: FallenHelmet[] = [];
  private fires: FirePatch[] = [];
  private cracks: Crack[] = [];
  private flaming: Flaming[] = [];
  private fx: Fx[] = [];
  private yanks = new Map<Fighter, Yank>();
  private husked = new Set<Fighter>();
  private railRise = 0;
  private t = 0;

  constructor(api: KitArenaApi & AdrenalineExtras) {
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
  private mAng(a: number): number { return Math.PI - a; }
  private send(id: string): void { if (this.online) this.api.broadcast(id); }
  private col(owner: Owner): ColorFn { return (base) => this.api.color(owner, base); }

  private focus(owner: Owner, name: 'backnine' | 'playbook' | 'thrasher'): boolean {
    return this.api.hasFocus(owner, `adrenaline-${name}`);
  }
  private skateMs(owner: Owner): number { return this.focus(owner, 'thrasher') ? THRASHER_SKATE_MS : SKATE_MS; }

  isAdr(owner: Owner): boolean {
    if (owner === 'npc' && this.api.isInvasion) return false;
    return owner === 'player' ? this.api.elementId === ADRENALINE_ELEMENT_ID : this.api.npcElementId === ADRENALINE_ELEMENT_ID;
  }

  private simulates(owner: Owner): boolean {
    return owner === 'player' || (!this.api.isOnline && !this.api.isInvasion);
  }

  /** This machine moves `owner`'s body (the player, or an offline bot). */
  private drives(owner: Owner): boolean {
    const f = this.fighter(owner);
    return !!f && this.owns(f) && this.simulates(owner);
  }

  private targetsOf(owner: Owner): Fighter[] {
    if (owner === 'npc' && this.api.isInvasion) return [];
    const list = owner === 'player' ? this.api.enemies : this.api.player.bodies();
    return list.filter((f) => this.alive(f) && this.api.isTargetable(f));
  }

  private sfx(owner: Owner, name: string, x: number, rate = 1, volume = 0.6): void {
    Sfx.playAt(name, x, { rate, volume: owner === 'player' ? volume : volume * 0.7 });
  }

  private avatar(owner: Owner): AdrenalineAvatar | null {
    const av = owner === 'player' ? this.playerAvatar : this.npcAvatar;
    return av instanceof AdrenalineAvatar ? av : null;
  }

  private gesture(owner: Owner, g: 'punch' | 'dash' | 'slam' | 'raise' | 'sweep' | 'flex', ang?: number, ms?: number): void {
    const av = owner === 'player' ? this.playerAvatar : this.npcAvatar;
    av?.play(g, ang, ms);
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

  private hurt(owner: Owner, t: Fighter, base: number, x: number, y: number, aoe = false): number {
    if (!this.simulates(owner) || !this.alive(t) || base <= 0) return 0;
    const dmg = Math.max(1, Math.round(base));
    t.lastDamageOwner = owner;
    t.lastIncomingDamage = 0;
    t.takeDamage(dmg, { source: this.fighter(owner), sourceX: x, sourceY: y, aoe });
    const av = this.avatar(owner);
    if (av) av.punch = 1;
    return Math.max(0, t.lastIncomingDamage);
  }

  /** Set `t` burning (the arena's shared burn ticks it). Owner's sim only. */
  private ignite(owner: Owner, t: Fighter, ms: number): void {
    if (!this.simulates(owner) || !this.alive(t)) return;
    t.burningUntil = Math.max(t.burningUntil, this.now + Math.round(ms * t.statusDurMult));
  }

  /** Shove `t` along (vx, vy) for `ms`. The victim's own sim moves it online. */
  private knock(owner: Owner, t: Fighter, ang: number, dist: number, ms = 200): void {
    if (!this.simulates(owner) || !this.alive(t)) return;
    const v = dist / (ms / 1000);
    const vx = Math.cos(ang) * v, vy = Math.sin(ang) * v;
    if (owner === 'player' && t === this.api.npc && this.online) {
      this.send(`adx-kb:${Math.round(-vx)}:${Math.round(vy)}:${ms}`);
      return;
    }
    this.yanks.set(t, { vx, vy, until: this.now + ms });
  }

  // ── Passive: Protected ─────────────────────────────────────────────────────

  private knockHelmet(owner: Owner, relay = true): void {
    const s = this.side(owner);
    if (s.helmet <= 0 && s.helmetBackAt > this.now) return;
    const f = this.fighter(owner);
    s.helmet = 0;
    s.helmetBackAt = this.now + HELMET_RESPAWN_MS;
    if (f) {
      const a = Math.random() * TAU;
      this.helmets.push({ owner, x: f.x, y: f.y - 10, vx: Math.cos(a) * 90, vy: Math.sin(a) * 50, z: 18, zv: 160, rot: 0, vr: (Math.random() - 0.5) * 14, born: this.now });
      this.sfx(owner, 'shield-break', f.x, 1.2, 0.7);
    }
    if (relay && owner === 'player') this.send('adx-hk');
  }

  private tickHelmets(dt: number): void {
    const now = this.now;
    for (const owner of BOTH) {
      const s = this.side(owner);
      if (s.helmet === 0 && now >= s.helmetBackAt && this.isAdr(owner)) {
        s.helmet = HELMET_HITS;
        const f = this.fighter(owner);
        if (f) { this.sfx(owner, 'shield-up', f.x, 1.1, 0.5); this.addFx('ring', owner, f.x, f.y - 10, { r: 26, ms: 320 }); }
      }
    }
    for (let i = this.helmets.length - 1; i >= 0; i--) {
      const h = this.helmets[i];
      if (now - h.born > 4000) { this.helmets.splice(i, 1); continue; }
      if (h.z > 0 || h.zv > 0) {
        h.zv -= 700 * dt;
        h.z += h.zv * dt;
        h.x += h.vx * dt;
        h.y += h.vy * dt;
        h.rot += h.vr * dt;
        if (h.z <= 0) {
          h.z = 0;
          h.zv = Math.abs(h.zv) > 80 ? -h.zv * 0.4 : 0;
          h.vx *= 0.5; h.vy *= 0.5; h.vr *= 0.5;
        }
        const p = this.clamp(h.x, h.y, 12);
        h.x = p.x; h.y = p.y;
      }
    }
  }

  // ── Passive: Sprint ────────────────────────────────────────────────────────

  private tickStamina(dt: number): void {
    const now = this.now;
    for (const owner of BOTH) {
      const s = this.side(owner);
      s.flash = Math.max(0, s.flash - dt * 2);
      if (!this.isAdr(owner) || !this.drives(owner)) { s.sprinting = false; continue; }
      const want = owner === 'player' ? !!this.shiftKey?.isDown : s.botSprint;
      const busy = !!s.skate || !!s.jump || !!s.putt;
      s.sprinting = want && !s.exhausted && !busy && s.speed > 30 && s.stamina > 0;
      if (owner === 'player') {
        const d = this.api.lastDodgeAt();
        if (d > s.lastDodge) {
          s.lastDodge = d;
          this.spendStamina(owner, DODGE_COST);
        }
      }
      if (s.sprinting) {
        this.spendStamina(owner, SPRINT_DRAIN * dt);
      } else if (now >= s.regenAt) {
        s.stamina = Math.min(STAMINA_MAX, s.stamina + (s.exhausted ? STAMINA_REGEN_EXHAUSTED : STAMINA_REGEN) * (this.focus(owner, 'thrasher') ? THRASHER_REGEN : 1) * dt);
        if (s.exhausted && s.stamina >= STAMINA_MAX) {
          s.exhausted = false;
          if (owner === 'player') Sfx.play('ability-ready', { volume: 0.35 });
        }
      }
    }
  }

  private spendStamina(owner: Owner, amount: number): void {
    const s = this.side(owner);
    s.stamina -= amount;
    s.regenAt = this.now + REGEN_DELAY;
    if (s.stamina <= 0) {
      s.stamina = 0;
      if (!s.exhausted) {
        s.exhausted = true;
        s.sprinting = false;
        s.flash = 1;
        const f = this.fighter(owner);
        if (f) this.sfx(owner, 'status-slow', f.x, 1.1, 0.4);
      }
    }
  }

  staminaOf(owner: Owner): number { return this.side(owner).stamina; }

  // ── Measured movement (for "standing still" and the dunk's speed) ───────────

  private tickMotion(dt: number): void {
    for (const owner of BOTH) {
      const s = this.side(owner);
      const f = this.fighter(owner);
      if (!f?.active || dt <= 0) { s.px = NaN; continue; }
      if (Number.isNaN(s.px)) { s.px = f.x; s.py = f.y; s.speed = 0; continue; }
      const d = Math.hypot(f.x - s.px, f.y - s.py);
      const v = d > 80 ? 0 : d / dt;
      s.speed = s.speed * 0.7 + v * 0.3;
      s.px = f.x; s.py = f.y;
      if (s.skate) {
        s.skate.distAcc += d > 80 ? 0 : d;
        while (s.skate.distAcc >= SKATE_DIST_STEP) {
          s.skate.distAcc -= SKATE_DIST_STEP;
          if (this.simulates(owner)) s.skate.combo++;
        }
      }
    }
  }

  // ── Click: Putt ────────────────────────────────────────────────────────────

  private busy(owner: Owner): boolean {
    const s = this.side(owner);
    return !!s.skate || !!s.dribble || !!s.jump || !!s.bat || !!s.swing || !!s.putt;
  }

  private standingStill(owner: Owner): boolean {
    const s = this.side(owner);
    if (s.speed > STILL_SPEED) return false;
    if (owner === 'player') {
      const { wKey, aKey, sKey, dKey } = this.api;
      if (wKey.isDown || aKey.isDown || sKey.isDown || dKey.isDown) return false;
    }
    return true;
  }

  clickReady(owner: Owner): boolean {
    const f = this.fighter(owner);
    return !this.busy(owner) && !!f && f.getCooldownRatio(ADR_ID.click) >= 1;
  }

  /** Line up a putt: the ball appears on the ground in front of your feet. */
  startPutt(owner: Owner): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    const a = this.aimAngle(owner);
    const p = this.clamp(f.x + Math.cos(a) * 18, f.y + 14 + Math.sin(a) * 10, 12);
    s.putt = { start: this.now, x: p.x, y: p.y };
    this.sfx(owner, 'ui-drop', f.x, 1.4, 0.4);
  }

  puttPower(owner: Owner): number {
    const p = this.side(owner).putt;
    return p ? Phaser.Math.Clamp((this.now - p.start) / PUTT_CHARGE_MS, 0, 1) : 0;
  }

  releasePutt(owner: Owner): number {
    const s = this.side(owner);
    const p = this.puttPower(owner);
    s.pendingPower = p;
    if (owner === 'player') this.send(`adx-pp:${p.toFixed(2)}`);
    return p;
  }

  doClick(owner: Owner, tx: number, ty: number): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (!this.alive(f)) return;
    const spot = s.putt ?? (() => {
      const a = Math.atan2(ty - f.y, tx - f.x);
      return { x: f.x + Math.cos(a) * 18, y: f.y + 14 + Math.sin(a) * 10 };
    })();
    s.putt = null;
    const power = s.pendingPower;
    s.pendingPower = 0;
    const ang = Math.atan2(ty - spot.y, tx - spot.x);
    const speed = BALL_SPEED_MIN + (BALL_SPEED_MAX - BALL_SPEED_MIN) * power;
    this.spawnBall(owner, spot.x, spot.y, Math.cos(ang) * speed, Math.sin(ang) * speed);
    this.gesture(owner, 'sweep', ang, 260);
    this.sfx(owner, 'clang', spot.x, 2.2, 0.35);
    this.sfx(owner, 'whoosh', spot.x, 1.6, 0.3);
  }

  private spawnBall(owner: Owner, x: number, y: number, vx: number, vy: number): Ball {
    const ball: Ball = {
      owner, x, y, vx, vy, strokes: 0, fire: 0, z: 0, zv: Math.hypot(vx, vy) * 0.12, spin: 0,
      restAt: 0, hitCd: new Map(), springCd: new Map(), label: null, trailX: x, trailY: y, flashUntil: 0,
    };
    this.balls.push(ball);
    const mine = this.balls.filter((b) => b.owner === owner);
    if (mine.length > MAX_BALLS) this.removeBall(mine[0]);
    return ball;
  }

  private removeBall(b: Ball): void {
    b.label?.destroy();
    const i = this.balls.indexOf(b);
    if (i >= 0) this.balls.splice(i, 1);
  }

  private parMult(b: Ball): number {
    if (this.focus(b.owner, 'backnine')) return NINE_MULT[Math.min(b.strokes, NINE_MULT.length - 1)];
    return PAR_MULT[Math.min(b.strokes, PAR_MULT.length - 1)] * (this.focus(b.owner, 'playbook') ? PLAYBOOK_PUTT : 1);
  }
  /** Strokes over an eagle; Back Nine counts down to one. */
  private par(b: Ball): number { return this.focus(b.owner, 'backnine') ? Math.max(0, PAR_NAMES.length - 1 - b.strokes) : b.strokes; }
  private parName(b: Ball): string { return PAR_NAMES[this.par(b)] ?? `+${this.par(b) - 2}`; }

  private tickBalls(dt: number): void {
    const now = this.now;
    const bd = this.api.bounds;
    for (let i = this.balls.length - 1; i >= 0; i--) {
      const b = this.balls[i];
      let sp = Math.hypot(b.vx, b.vy);
      if (b.restAt) {
        if (now - b.restAt > BALL_REST_MS) { this.removeBall(b); continue; }
      } else {
        const ns = Math.max(0, sp - (BALL_DRAG + sp * BALL_DRAG_K) * dt);
        if (ns < BALL_REST_SPEED) {
          b.vx = 0; b.vy = 0; b.restAt = now; sp = 0;
        } else {
          b.vx *= ns / sp; b.vy *= ns / sp; sp = ns;
        }
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.spin += sp * dt * 0.08;
        // Walls: a bounce costs a stroke.
        let wall = false;
        if (b.x < bd.left + BALL_R) { b.x = bd.left + BALL_R; b.vx = Math.abs(b.vx); wall = true; }
        if (b.x > bd.right - BALL_R) { b.x = bd.right - BALL_R; b.vx = -Math.abs(b.vx); wall = true; }
        if (b.y < bd.top + BALL_R) { b.y = bd.top + BALL_R; b.vy = Math.abs(b.vy); wall = true; }
        if (b.y > bd.bottom - BALL_R) { b.y = bd.bottom - BALL_R; b.vy = -Math.abs(b.vy); wall = true; }
        if (wall) {
          if (!this.focus(b.owner, 'backnine')) { b.vx *= BALL_WALL_KEEP; b.vy *= BALL_WALL_KEEP; }
          b.strokes++;
          b.flashUntil = now + 500;
          b.zv = Math.max(b.zv, 60);
          this.sfx(b.owner, 'drum-hit', b.x, 2.2, 0.25);
        }
        // Fire trail.
        if (b.fire > now && Math.hypot(b.x - b.trailX, b.y - b.trailY) >= FIRE_PATCH_STEP) {
          this.fires.push({ owner: b.owner, x: b.x, y: b.y + 3, born: now });
          b.trailX = b.x; b.trailY = b.y;
        }
      }
      // A little hop off the floor.
      if (b.z > 0 || b.zv > 0) {
        b.zv -= 900 * dt;
        b.z += b.zv * dt;
        if (b.z <= 0) { b.z = 0; b.zv = sp > 80 ? Math.min(160, -b.zv * 0.5) : 0; }
      }
      // Springs: a boost of momentum.
      for (const sp2 of this.springs) {
        if (sp2.owner !== b.owner) continue;
        if (Math.hypot(sp2.x - b.x, sp2.y - b.y) > SPRING_R) continue;
        if ((b.springCd.get(sp2) ?? 0) > now) continue;
        b.springCd.set(sp2, now + SPRING_CD);
        const cur = Math.hypot(b.vx, b.vy);
        if (cur < 1) continue;
        const ns = Math.min(BALL_SPEED_CAP, Math.max(cur * SPRING_BALL_MULT, cur + SPRING_BALL_ADD));
        b.vx *= ns / cur; b.vy *= ns / cur;
        b.zv = 220;
        sp2.squashAt = now;
        this.sfx(b.owner, 'boing', b.x, 1.3, 0.5);
      }
      // Enemies.
      if (!b.restAt && sp >= BALL_MIN_HIT && this.simulates(b.owner)) {
        for (const t of this.targetsOf(b.owner)) {
          const d = Math.hypot(t.x - b.x, t.y - b.y);
          if (d > this.bodyR(t) + BALL_R) continue;
          if ((b.hitCd.get(t) ?? 0) > now) continue;
          b.hitCd.set(t, now + BALL_HIT_CD);
          const k = Math.min(1.8, sp / BALL_SPEED_MAX);
          const fire = b.fire > now;
          this.hurt(b.owner, t, (BALL_DMG_MIN + BALL_DMG_PER * k) * this.parMult(b) * (fire ? 1.2 : 1), b.x, b.y);
          if (fire) this.ignite(b.owner, t, BURN_MS);
          b.flashUntil = now + 800;
          // Ricochet off the body.
          const nx = (b.x - t.x) / (d || 1), ny = (b.y - t.y) / (d || 1);
          const dot = b.vx * nx + b.vy * ny;
          if (dot < 0) { b.vx -= 2 * dot * nx; b.vy -= 2 * dot * ny; }
          b.vx *= BALL_HIT_KEEP; b.vy *= BALL_HIT_KEEP;
          b.x = t.x + nx * (this.bodyR(t) + BALL_R + 1);
          b.y = t.y + ny * (this.bodyR(t) + BALL_R + 1);
          this.addFx('impact', b.owner, b.x, b.y, { r: 12 + k * 6, ms: 220 });
          this.sfx(b.owner, k > 1 ? 'hit-heavy' : 'hit-light', b.x, 1.3, 0.55);
        }
      }
    }
  }

  // ── Right-click: springs ───────────────────────────────────────────────────

  placeSpring(owner: Owner, x: number, y: number): void {
    const s = this.side(owner);
    if (this.now < s.springAt) return;
    s.springAt = this.now + SPRING_GAP;
    const p = this.clamp(x, y, 20);
    const sp: Spring = { owner, x: p.x, y: p.y, squashAt: this.now };
    this.springs.push(sp);
    const mine = this.springs.filter((q) => q.owner === owner);
    if (mine.length > MAX_SPRINGS) this.springs.splice(this.springs.indexOf(mine[0]), 1);
    this.addFx('dust', owner, p.x, p.y + 4, { r: 18, ms: 300 });
    this.sfx(owner, 'boing', p.x, 0.9, 0.5);
    if (owner === 'player') this.send(`adx-sp:${Math.round(this.mx(p.x))}:${Math.round(p.y)}`);
  }

  springCount(owner: Owner): number { return this.springs.filter((q) => q.owner === owner).length; }

  /** Walking (or skating) over your own spring launches you. */
  private tickSpringUsers(): void {
    const now = this.now;
    for (const owner of BOTH) {
      if (!this.isAdr(owner)) continue;
      const s = this.side(owner);
      const f = this.fighter(owner);
      if (!this.alive(f) || s.jump) continue;
      for (const sp of this.springs) {
        if (sp.owner !== owner) continue;
        if (Math.hypot(sp.x - f.x, sp.y - (f.y + 12)) > SPRING_R + 8) continue;
        if ((s.springUserCd.get(sp) ?? 0) > now) continue;
        s.springUserCd.set(sp, now + SPRING_USER_CD);
        sp.squashAt = now;
        s.boostUntil = now + SPRING_USER_MS;
        this.sfx(owner, 'boing', f.x, 1, 0.6);
        this.addFx('ring', owner, sp.x, sp.y, { r: 24, ms: 260 });
        const sk = s.skate;
        if (sk && !sk.ram) {
          const v = Math.hypot(sk.vx, sk.vy);
          if (v > 1) { const ns = Math.min(SKATE_MAX * 1.35, v * 1.35); sk.vx *= ns / v; sk.vy *= ns / v; }
          if (this.simulates(owner)) sk.combo += 2;
          sk.trickAt = now; sk.trickKind = 1;
        }
      }
    }
  }

  // ── E: Touchdown ───────────────────────────────────────────────────────────

  eReady(owner: Owner): boolean {
    const f = this.fighter(owner);
    return !this.busy(owner) && !this.side(owner).td && !!f && f.getCooldownRatio(ADR_ID.e) >= 1;
  }

  /** Roll the route seed (relayed before the cast so the replica draws the same routes). */
  prepE(owner: Owner): void {
    const seed = Math.floor(Math.random() * 1e9);
    this.side(owner).pendingSeed = seed;
    if (owner === 'player') this.send(`adx-rt:${seed}`);
  }

  doE(owner: Owner): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (!this.alive(f)) return;
    const seed = s.pendingSeed || Math.floor(Math.random() * 1e9);
    s.pendingSeed = 0;
    const ang = this.aimAngle(owner);
    s.td = { phase: 'set', start: this.now, ang, receivers: this.makeRoutes(owner, seed, ang), thrown: false };
    this.sfx(owner, 'whistle', f.x, 1, 0.5);
  }

  /** Three randomised routes downfield along the aim: a go, slants, outs, posts and curls. */
  private makeRoutes(owner: Owner, seed: number, ang: number): Receiver[] {
    const f = this.fighter(owner);
    const rand = seeded(seed);
    // The replica sees the field mirrored: left and right of the aim swap.
    const mirror = owner === 'npc' && this.online ? -1 : 1;
    const ca = Math.cos(ang), sa = Math.sin(ang);
    const world = (fwd: number, side: number): Pt => this.clamp(f.x + ca * fwd - sa * side * mirror, f.y + sa * fwd + ca * side * mirror, 22);
    const out: Receiver[] = [];
    for (let i = 0; i < 3; i++) {
      const lat = (i - 1) * 54;
      const sign = lat === 0 ? (rand() < 0.5 ? -1 : 1) : Math.sign(lat);
      const j = (): number => 0.8 + rand() * 0.4;
      const local: Array<[number, number]> = [[24, lat]];
      let fwd = 24, side = lat;
      switch (Math.floor(rand() * 5)) {
        case 0: fwd += 330 * j(); local.push([fwd, side]); break;                                   // go
        case 1: fwd += 60 * j(); local.push([fwd, side]); fwd += 200 * j(); side -= sign * 150 * j(); local.push([fwd, side]); break; // slant
        case 2: fwd += 170 * j(); local.push([fwd, side]); side += sign * 170 * j(); local.push([fwd, side]); break;                    // out
        case 3: fwd += 150 * j(); local.push([fwd, side]); fwd += 170 * j(); side -= sign * 110 * j(); local.push([fwd, side]); break;  // post
        default: fwd += 230 * j(); local.push([fwd, side]); fwd -= 50; side -= sign * 30; local.push([fwd, side]); break;               // curl
      }
      const pts = local.map(([a, b]) => world(a, b));
      out.push({ pts, seg: 0, x: pts[0].x, y: pts[0].y, ang, speed: 200 + rand() * 50, done: false, caught: false, carryUntil: 0, gone: false, escort: false });
    }
    return out;
  }

  /** Throw the football at a point. Only while the receivers are out. */
  throwFootball(owner: Owner, tx: number, ty: number, relay = true): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (!s.td || s.td.thrown || !this.alive(f)) return;
    s.td.thrown = true;
    const ang = Math.atan2(ty - f.y, tx - f.x);
    const range = Phaser.Math.Clamp(Math.hypot(tx - f.x, ty - f.y), FOOTBALL_MIN, FOOTBALL_MAX);
    this.footballs.push({ owner, x: f.x, y: f.y - 8, vx: Math.cos(ang) * FOOTBALL_SPEED, vy: Math.sin(ang) * FOOTBALL_SPEED, travelled: 0, range, spin: 0 });
    this.gesture(owner, 'punch', ang, 280);
    this.sfx(owner, 'whoosh', f.x, 1.1, 0.6);
    if (relay && owner === 'player') this.send(`adx-th:${Math.round(this.mx(tx))}:${Math.round(ty)}`);
  }

  private tickTouchdowns(dt: number): void {
    const now = this.now;
    for (const owner of BOTH) {
      const s = this.side(owner);
      const td = s.td;
      if (!td) continue;
      if (!this.isAdr(owner)) { s.td = null; continue; }
      if (td.phase === 'set') {
        if (now - td.start >= TD_SET_MS) { td.phase = 'run'; this.sfx(owner, 'whistle', this.fighter(owner).x, 1.3, 0.5); }
        continue;
      }
      let live = false;
      for (const r of td.receivers) {
        if (r.gone) continue;
        if (r.caught) {
          live = true;
          // Carrying the ball: straight at the nearest enemy.
          const tg = this.nearest(this.targetsOf(owner), r.x, r.y);
          if (tg) {
            const a = Math.atan2(tg.y - r.y, tg.x - r.x);
            r.ang = a;
            r.x += Math.cos(a) * CARRY_SPEED * dt;
            r.y += Math.sin(a) * CARRY_SPEED * dt;
            if (this.simulates(owner) && Math.hypot(tg.x - r.x, tg.y - r.y) < this.bodyR(tg) + 10) {
              this.touchdownBlast(owner, r);
              continue;
            }
          }
          if (now >= r.carryUntil && this.simulates(owner)) this.touchdownBlast(owner, r);
          else if (now >= r.carryUntil + 800) r.gone = true;
          continue;
        }
        if (r.done) continue;
        live = true;
        let step = r.speed * dt;
        while (step > 0 && r.seg < r.pts.length - 1) {
          const nx = r.pts[r.seg + 1];
          const d = Math.hypot(nx.x - r.x, nx.y - r.y);
          r.ang = Math.atan2(nx.y - r.y, nx.x - r.x);
          if (d <= step) { r.x = nx.x; r.y = nx.y; r.seg++; step -= d; } else { r.x += Math.cos(r.ang) * step; r.y += Math.sin(r.ang) * step; step = 0; }
        }
        if (r.seg >= r.pts.length - 1) r.done = true;
      }
      const ballOut = this.footballs.some((b) => b.owner === owner);
      const tooLong = now - td.start > TD_SET_MS + TD_RUN_MAX_MS + (td.receivers.some((r) => r.caught && !r.gone) ? CARRY_MS : 0);
      if ((!live && !ballOut) || tooLong) s.td = null;
    }
  }

  private touchdownBlast(owner: Owner, r: Receiver): void {
    r.gone = true;
    this.blastAt(owner, r.x, r.y, r.escort ? PLAYBOOK_DMG : TD_DMG);
    if (owner === 'player') this.send(`adx-tx:${Math.round(this.mx(r.x))}:${Math.round(r.y)}`);
  }

  private blastAt(owner: Owner, x: number, y: number, dmg = TD_DMG): void {
    const r = splashOf(this.fighter(owner), TD_R);
    for (const t of this.targetsOf(owner)) {
      if (Math.hypot(t.x - x, t.y - y) <= r + this.bodyR(t) * 0.5) {
        this.hurt(owner, t, dmg, x, y, true);
        this.knock(owner, t, Math.atan2(t.y - y, t.x - x), 60, 160);
      }
    }
    if (this.simulates(owner)) this.api.notifyAoe(x, y, r, owner, dmg);
    this.addFx('boom', owner, x, y, { r, ms: 520 });
    this.sfx(owner, 'explosion-medium', x, 1.1, 0.8);
    if (owner === 'player' || !this.online) this.api.scene.cameras.main.shake(140, 0.005);
  }

  private tickFootballs(dt: number): void {
    for (let i = this.footballs.length - 1; i >= 0; i--) {
      const b = this.footballs[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.travelled += FOOTBALL_SPEED * dt;
      b.spin += dt * 18;
      const s = this.side(b.owner);
      const td = s.td;
      // Overhead until it comes down: only the last stretch of the flight can be caught (or hit anyone).
      const landing = b.range - b.travelled < CATCH_WINDOW;
      if (landing && this.simulates(b.owner)) {
        // A receiver makes the catch.
        const idx = td ? td.receivers.findIndex((r) => !r.caught && !r.gone && Math.hypot(r.x - b.x, r.y - b.y) < CATCH_R) : -1;
        if (td && idx >= 0) {
          this.footballs.splice(i, 1);
          this.catchBall(b.owner, idx);
          if (b.owner === 'player') this.send(`adx-cg:${idx}`);
          continue;
        }
        // Straight into an enemy: a thump, no catch.
        const hit = this.targetsOf(b.owner).find((t) => Math.hypot(t.x - b.x, t.y - b.y) < this.bodyR(t) + 6);
        if (hit) {
          this.footballs.splice(i, 1);
          this.hurt(b.owner, hit, TD_DIRECT_DMG, b.x, b.y);
          this.addFx('impact', b.owner, b.x, b.y, { r: 14, ms: 220 });
          continue;
        }
      }
      if (b.travelled >= b.range) {
        this.footballs.splice(i, 1);
        this.addFx('dust', b.owner, b.x, b.y, { r: 14, ms: 300 });
        this.sfx(b.owner, 'land', b.x, 1.4, 0.3);
      }
    }
  }

  private catchBall(owner: Owner, idx: number): void {
    const td = this.side(owner).td;
    const r = td?.receivers[idx];
    if (!r || r.caught) return;
    r.caught = true;
    r.done = true;
    r.carryUntil = this.now + CARRY_MS;
    if (td && this.focus(owner, 'playbook')) {
      for (const q of td.receivers) {
        if (q.caught || q.gone) continue;
        q.caught = q.done = q.escort = true;
        q.carryUntil = r.carryUntil;
      }
    }
    this.addFx('ring', owner, r.x, r.y, { r: 20, ms: 260 });
    this.sfx(owner, 'whistle', r.x, 1.5, 0.5);
  }

  // ── R: Batter Up ───────────────────────────────────────────────────────────

  rReady(owner: Owner): boolean {
    const f = this.fighter(owner);
    return !this.busy(owner) && !!f && f.getCooldownRatio(ADR_ID.r) >= 1;
  }

  startBat(owner: Owner): void {
    this.side(owner).bat = { start: this.now };
    this.sfx(owner, 'beam-charge', this.fighter(owner).x, 1.2, 0.35);
  }

  batCharge(owner: Owner): number {
    const b = this.side(owner).bat;
    return b ? Phaser.Math.Clamp((this.now - b.start) / BAT_CHARGE_MS, 0, 1) : 0;
  }

  releaseBat(owner: Owner): number {
    const s = this.side(owner);
    const c = this.batCharge(owner);
    s.bat = null;
    s.pendingCharge = c;
    if (owner === 'player') this.send(`adx-bc:${c.toFixed(2)}`);
    return c;
  }

  private batReach(c: number): number { return BAT_REACH_MIN + BAT_REACH_PER * c; }

  doR(owner: Owner, tx: number, ty: number): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    s.bat = null;
    if (!this.alive(f)) return;
    const c = s.pendingCharge;
    s.pendingCharge = 0;
    const ang = Math.atan2(ty - f.y, tx - f.x);
    s.swing = { start: this.now, ang, charge: c, hit: new Set(), balls: new Set(), shots: new Set() };
    this.gesture(owner, 'sweep', ang, SWING_MS + 80);
    this.sfx(owner, 'whoosh', f.x, 0.7 + c * 0.2, 0.7);
  }

  private inArc(f: Fighter, x: number, y: number, ang: number, reach: number, pad = 0): boolean {
    const d = Math.hypot(x - f.x, y - f.y);
    if (d > reach + pad) return false;
    if (d < 16) return true;
    return Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(y - f.y, x - f.x) - ang)) <= BAT_ARC;
  }

  private tickSwings(): void {
    const now = this.now;
    for (const owner of BOTH) {
      const s = this.side(owner);
      const sw = s.swing;
      if (!sw) continue;
      const f = this.fighter(owner);
      if (!this.isAdr(owner) || !this.alive(f) || now - sw.start >= SWING_MS) { s.swing = null; continue; }
      const reach = this.batReach(sw.charge);
      const fire = sw.charge >= FIRE_AT;
      // Enemies.
      if (this.simulates(owner)) {
        for (const t of this.targetsOf(owner)) {
          if (sw.hit.has(t) || !this.inArc(f, t.x, t.y, sw.ang, reach, this.bodyR(t))) continue;
          sw.hit.add(t);
          this.hurt(owner, t, (BAT_DMG_MIN + BAT_DMG_PER * sw.charge) * (this.focus(owner, 'thrasher') ? THRASHER_BAT : 1), f.x, f.y);
          if (fire) this.ignite(owner, t, BURN_MS);
          this.knock(owner, t, Math.atan2(t.y - f.y, t.x - f.x), BAT_KNOCK * (0.5 + sw.charge * 0.5), 200);
          this.addFx('impact', owner, t.x, t.y, { r: 18 + sw.charge * 10, ms: 260, ang: sw.ang });
          this.sfx(owner, sw.charge > 0.6 ? 'crit' : 'hit-heavy', t.x, 1, 0.7);
          if (sw.charge > 0.6 && (owner === 'player' || !this.online)) this.api.scene.cameras.main.shake(100, 0.004 + sw.charge * 0.004);
        }
      }
      // Golf balls (anyone's): a drive along the aim, theirs now.
      for (const b of this.balls) {
        if (sw.balls.has(b) || !this.inArc(f, b.x, b.y, sw.ang, reach, BALL_R)) continue;
        sw.balls.add(b);
        const speed = Math.min(BALL_SPEED_CAP, BAT_BALL_MIN + BAT_BALL_PER * sw.charge);
        if (b.owner !== owner) { b.owner = owner; b.strokes = 0; }
        b.vx = Math.cos(sw.ang) * speed;
        b.vy = Math.sin(sw.ang) * speed;
        b.restAt = 0;
        b.zv = 260;
        b.hitCd.clear();
        b.trailX = b.x; b.trailY = b.y;
        if (fire) b.fire = now + BALL_FIRE_MS;
        this.addFx('spark', owner, b.x, b.y, { r: 16, ms: 220, ang: sw.ang });
        this.sfx(owner, 'crit', b.x, 1.6, 0.7);
      }
      // Shots in the arc fly back.
      for (const obj of this.api.projectiles.getChildren()) {
        const p = obj as Projectile;
        if (!p.active || p.isHeal || sw.shots.has(p)) continue;
        if (p.isFromPlayer === (owner === 'player')) continue;
        if (!this.inArc(f, p.x, p.y, sw.ang, reach, 10)) continue;
        sw.shots.add(p);
        this.reflect(owner, p, sw.charge, sw.ang);
      }
    }
  }

  /** Knock a shot back along `ang`: harder with the charge, on fire at full. */
  private reflect(owner: Owner, proj: Projectile, charge: number, ang: number): void {
    const body = proj.body as Phaser.Physics.Arcade.Body | null;
    const speed = Math.max(320, Math.hypot(body?.velocity.x ?? 0, body?.velocity.y ?? 0));
    proj.setActive(false).setVisible(false);
    body?.stop();
    this.addFx('spark', owner, proj.x, proj.y, { r: 16, ms: 220, ang });
    this.sfx(owner, 'clang', proj.x, 1.4, 0.55);
    // Only the machine that owns the batter sends a shot back (the other copy is a picture).
    if (!this.simulates(owner)) return;
    const back = new Projectile(this.api.scene, proj.x, proj.y, proj.texture.key, proj.damage * (1 + charge), owner === 'player');
    this.api.projectiles.add(back);
    const s2 = speed * (1 + 0.3 * charge);
    back.launch(Math.cos(ang) * s2, Math.sin(ang) * s2);
    back.setRotation(ang);
    if (charge >= FIRE_AT) {
      back.hitOverride = (t) => {
        const tf = t as Fighter;
        if (tf && typeof tf.burningUntil === 'number' && typeof tf.statusDurMult === 'number') this.ignite(owner, tf, BURN_MS);
        return false;
      };
      this.flaming.push({ proj: back, owner, lx: back.x, ly: back.y });
    }
  }

  private tickFire(): void {
    const now = this.now;
    for (let i = this.flaming.length - 1; i >= 0; i--) {
      const fl = this.flaming[i];
      if (!fl.proj.active) { this.flaming.splice(i, 1); continue; }
      if (Math.hypot(fl.proj.x - fl.lx, fl.proj.y - fl.ly) >= FIRE_PATCH_STEP) {
        this.fires.push({ owner: fl.owner, x: fl.proj.x, y: fl.proj.y + 4, born: now });
        fl.lx = fl.proj.x; fl.ly = fl.proj.y;
      }
    }
    this.fires = this.fires.filter((p) => now - p.born < FIRE_PATCH_MS);
    if (this.fires.length > 90) this.fires.splice(0, this.fires.length - 90);
    for (const p of this.fires) {
      if (!this.simulates(p.owner)) continue;
      for (const t of this.targetsOf(p.owner)) {
        if (Math.hypot(t.x - p.x, (t.y + 10 - p.y) * 1.4) < splashOf(this.fighter(p.owner), FIRE_PATCH_R) + this.bodyR(t) * 0.5) this.ignite(p.owner, t, PATCH_BURN_MS);
      }
    }
  }

  // ── F: Sk8r ────────────────────────────────────────────────────────────────

  fReady(owner: Owner): boolean {
    const f = this.fighter(owner);
    return !this.busy(owner) && !!f && f.getCooldownRatio(ADR_ID.f) >= 1;
  }

  doF(owner: Owner): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (!this.alive(f) || s.skate) return;
    const a = this.aimAngle(owner);
    s.skate = {
      start: this.now, vx: Math.cos(a) * 160, vy: Math.sin(a) * 160, combo: 0, inputs: [], anchor: null,
      grind: null, railCd: 0, trickAt: -99999, trickKind: 0, distAcc: 0, ram: null, ramAt: -99999,
      sentCombo: 0, sentAt: 0, botNext: this.now + 250, botQueue: [],
    };
    this.gesture(owner, 'flex');
    this.sfx(owner, 'skate', f.x, 1, 0.6);
  }

  comboOf(owner: Owner): number { return this.side(owner).skate?.combo ?? 0; }

  private rails(): Rail[] {
    const b = this.api.bounds;
    const i = RAIL_INSET;
    return [
      { x1: b.left + 130, y1: b.top + i, x2: b.right - 130, y2: b.top + i },
      { x1: b.left + 130, y1: b.bottom - i, x2: b.right - 130, y2: b.bottom - i },
      { x1: b.left + i, y1: b.top + 110, x2: b.left + i, y2: b.bottom - 110 },
      { x1: b.right - i, y1: b.top + 110, x2: b.right - i, y2: b.bottom - 110 },
    ];
  }

  /** One drag stroke (or a bot's press): a push that way, +1 combo, maybe a trick. */
  skateInput(owner: Owner, d: Dir): void {
    const s = this.side(owner);
    const sk = s.skate;
    if (!sk || sk.ram) return;
    const now = this.now;
    const vx = d === 'L' ? -1 : d === 'R' ? 1 : 0;
    const vy = d === 'U' ? -1 : d === 'D' ? 1 : 0;
    if (sk.grind) {
      // Kick off the rail.
      const r = this.rails()[sk.grind.rail];
      const len = Math.hypot(r.x2 - r.x1, r.y2 - r.y1) || 1;
      sk.vx = ((r.x2 - r.x1) / len) * sk.grind.dir * sk.grind.speed;
      sk.vy = ((r.y2 - r.y1) / len) * sk.grind.dir * sk.grind.speed;
      sk.grind = null;
      sk.railCd = now + 400;
    }
    sk.vx += vx * SKATE_PUSH;
    sk.vy += vy * SKATE_PUSH;
    const v = Math.hypot(sk.vx, sk.vy);
    if (v > SKATE_MAX) { sk.vx *= SKATE_MAX / v; sk.vy *= SKATE_MAX / v; }
    sk.inputs = sk.inputs.filter((q) => now - q.at < TRICK_WINDOW);
    sk.inputs.push({ d, at: now });
    if (this.simulates(owner)) sk.combo++;
    for (let i = 0; i < TRICKS.length; i++) {
      const tr = TRICKS[i];
      if (sk.inputs.length < tr.seq.length) continue;
      const tail = sk.inputs.slice(-tr.seq.length).map((q) => q.d);
      if (!tail.every((x, k) => x === tr.seq[k])) continue;
      this.landTrick(owner, i);
      if (owner === 'player') this.send(`adx-tk:${i}`);
      break;
    }
    this.sfx(owner, 'skate', this.fighter(owner).x, 1.2 + Math.random() * 0.2, 0.25);
  }

  private landTrick(owner: Owner, i: number): void {
    const sk = this.side(owner).skate;
    if (!sk) return;
    if (this.simulates(owner)) sk.combo += TRICKS[i].bonus;
    sk.inputs = [];
    sk.trickAt = this.now;
    sk.trickKind = i;
    const f = this.fighter(owner);
    this.sfx(owner, 'whoosh', f.x, 1.5, 0.45);
    this.addFx('ring', owner, f.x, f.y + 14, { r: 22, ms: 260 });
  }

  /** Recast: ram the nearest enemy (or along the aim). You come off the board and lose the helmet. */
  startRam(owner: Owner, relay = true, ang?: number): void {
    const s = this.side(owner);
    const sk = s.skate;
    const f = this.fighter(owner);
    if (!sk || sk.ram || !this.alive(f) || this.now - sk.ramAt < THRASHER_RAM_GAP) return;
    let a = ang;
    if (a === undefined) {
      const tg = this.nearest(this.targetsOf(owner), f.x, f.y, RAM_SEEK);
      a = tg ? Math.atan2(tg.y - f.y, tg.x - f.x) : this.aimAngle(owner);
    }
    sk.grind = null;
    sk.ram = { ang: a, until: this.now + RAM_MS, vx: Math.cos(a) * RAM_SPEED, vy: Math.sin(a) * RAM_SPEED };
    this.gesture(owner, 'dash', a);
    this.sfx(owner, 'dash', f.x, 0.9, 0.7);
    if (relay && owner === 'player') this.send(`adx-rm:${this.mAng(a).toFixed(3)}`);
  }

  private endSkate(owner: Owner, crash: boolean, relay = true): void {
    const s = this.side(owner);
    if (!s.skate) return;
    s.skate = null;
    const f = this.fighter(owner);
    if (crash) {
      this.knockHelmet(owner, false);
      if (f) this.addFx('dust', owner, f.x, f.y + 12, { r: 26, ms: 380 });
    }
    if (f) this.sfx(owner, 'land', f.x, 1, 0.5);
    if (relay && owner === 'player') this.send(`adx-se:${crash ? 1 : 0}`);
  }

  private tickSkates(dt: number): void {
    const now = this.now;
    const rails = this.rails();
    for (const owner of BOTH) {
      const s = this.side(owner);
      const sk = s.skate;
      if (!sk) continue;
      const f = this.fighter(owner);
      if (!this.isAdr(owner) || !this.alive(f)) { s.skate = null; continue; }
      const drive = this.drives(owner);

      if (sk.ram) {
        if (drive && owner === 'npc') {
          const p = this.clamp(f.x + sk.ram.vx * dt, f.y + sk.ram.vy * dt, 20);
          f.setPosition(p.x, p.y);
        }
        if (this.simulates(owner)) {
          const hit = this.targetsOf(owner).find((t) => Math.hypot(t.x - f.x, t.y - f.y) < this.bodyR(t) + this.bodyR(f) + 4);
          if (hit) {
            const dmg = Math.min(RAM_MAX, RAM_BASE + RAM_PER * sk.combo);
            this.hurt(owner, hit, dmg, f.x, f.y);
            this.knock(owner, hit, sk.ram.ang, 60 + Math.min(140, sk.combo * 4), 220);
            this.addFx('impact', owner, hit.x, hit.y, { r: 20 + Math.min(30, sk.combo), ms: 320, ang: sk.ram.ang });
            this.sfx(owner, 'hit-heavy', hit.x, 0.8, 0.9);
            if (owner === 'player' || !this.online) this.api.scene.cameras.main.shake(160, 0.004 + Math.min(0.008, sk.combo * 0.0003));
            if (this.focus(owner, 'thrasher')) {
              sk.vx = -Math.cos(sk.ram.ang) * THRASHER_RECOIL;
              sk.vy = -Math.sin(sk.ram.ang) * THRASHER_RECOIL;
              sk.combo = Math.floor(sk.combo * THRASHER_KEEP);
              sk.ram = null;
              sk.ramAt = now;
            } else this.endSkate(owner, true);
            continue;
          }
          if (now >= sk.ram.until) { this.endSkate(owner, true); continue; }
        } else if (this.focus(owner, 'thrasher')) {
          if (now >= sk.ram.until) sk.ram = null; // a miss is relayed; a hit rides on
        } else if (now >= sk.ram.until + 600) {
          this.endSkate(owner, true, false); // the relay never came
        }
        continue;
      }

      if (this.simulates(owner) && now - sk.start >= this.skateMs(owner)) { this.endSkate(owner, false); continue; }
      if (!this.simulates(owner) && now - sk.start >= this.skateMs(owner) + 1500) { s.skate = null; continue; } // the relay never came
      if (!drive) continue;

      if (owner === 'npc') this.botSkate(sk, f);

      if (sk.grind) {
        const r = rails[sk.grind.rail];
        const len = Math.hypot(r.x2 - r.x1, r.y2 - r.y1) || 1;
        const ux = (r.x2 - r.x1) / len, uy = (r.y2 - r.y1) / len;
        let u = (f.x - r.x1) * ux + (f.y - r.y1) * uy;
        u += sk.grind.dir * sk.grind.speed * dt;
        if (now >= sk.grind.nextTick) {
          sk.grind.nextTick = now + GRIND_TICK;
          if (this.simulates(owner)) sk.combo++;
          this.addFx('spark', owner, f.x, f.y + 14, { r: 10, ms: 200, ang: Math.atan2(-uy * sk.grind.dir, -ux * sk.grind.dir) });
          this.sfx(owner, 'skate', f.x, 1.8, 0.2);
        }
        if (u <= 0 || u >= len) {
          sk.vx = ux * sk.grind.dir * sk.grind.speed * 1.1;
          sk.vy = uy * sk.grind.dir * sk.grind.speed * 1.1;
          sk.grind = null;
          sk.railCd = now + 500;
          u = Phaser.Math.Clamp(u, 0, len);
        }
        const px = r.x1 + ux * u, py = r.y1 + uy * u - 12;
        f.setPosition(px, py);
        if (sk.grind) { sk.vx = ux * sk.grind.dir * sk.grind.speed; sk.vy = uy * sk.grind.dir * sk.grind.speed; }
        continue;
      }

      // Free rolling: a long glide, bouncing off the walls.
      const k = Math.exp(-SKATE_FRICTION * dt);
      sk.vx *= k; sk.vy *= k;
      const b = this.api.bounds;
      const pad = this.bodyR(f) + 2;
      if (f.x < b.left + pad && sk.vx < 0) sk.vx = -sk.vx * 0.6;
      if (f.x > b.right - pad && sk.vx > 0) sk.vx = -sk.vx * 0.6;
      if (f.y < b.top + pad && sk.vy < 0) sk.vy = -sk.vy * 0.6;
      if (f.y > b.bottom - pad && sk.vy > 0) sk.vy = -sk.vy * 0.6;
      if (owner === 'npc') {
        const p = this.clamp(f.x + sk.vx * dt, f.y + sk.vy * dt, pad);
        f.setPosition(p.x, p.y);
      }
      // Hop on a rail when rolling along one.
      if (now >= sk.railCd) {
        for (let i = 0; i < rails.length; i++) {
          const r = rails[i];
          const len = Math.hypot(r.x2 - r.x1, r.y2 - r.y1) || 1;
          const ux = (r.x2 - r.x1) / len, uy = (r.y2 - r.y1) / len;
          const fy = f.y + 12;
          const u = (f.x - r.x1) * ux + (fy - r.y1) * uy;
          if (u < 0 || u > len) continue;
          const off = Math.abs((f.x - r.x1) * -uy + (fy - r.y1) * ux);
          if (off > GRIND_SNAP) continue;
          const along = sk.vx * ux + sk.vy * uy;
          if (Math.abs(along) < 140) continue;
          sk.grind = { rail: i, dir: along > 0 ? 1 : -1, speed: Math.max(Math.abs(along), GRIND_SPEED), nextTick: now + GRIND_TICK };
          this.sfx(owner, 'clang', f.x, 1.7, 0.35);
          break;
        }
      }
      // Relay the combo now and then.
      if (owner === 'player' && sk.combo !== sk.sentCombo && now - sk.sentAt > 200) {
        sk.sentCombo = sk.combo;
        sk.sentAt = now;
        this.send(`adx-cb:${sk.combo}`);
      }
    }
  }

  /** The bot on a board: push toward a spot round its target (or a rail), throw in tricks, ram when stacked. */
  private botSkate(sk: Skate, f: Fighter): void {
    const now = this.now;
    if (now < sk.botNext) return;
    const lvl = this.api.npcLevel;
    sk.botNext = now + 340 - lvl * 40 + Math.random() * 120;
    const tg = this.nearest(this.targetsOf('npc'), f.x, f.y);
    const left = this.skateMs('npc') - (now - sk.start);
    if (tg && (sk.combo >= 12 + lvl * 2 || left < 2200) && Math.hypot(tg.x - f.x, tg.y - f.y) < RAM_SEEK - 40) {
      this.startRam('npc');
      return;
    }
    if (sk.botQueue.length) { this.skateInput('npc', sk.botQueue.shift()!); return; }
    // Every so often, a trick.
    if (Math.random() < 0.25 + lvl * 0.08) {
      const tr = TRICKS[Math.floor(Math.random() * TRICKS.length)];
      sk.botQueue = tr.seq.slice(1);
      this.skateInput('npc', tr.seq[0]);
      return;
    }
    // Steer: toward the nearest rail start, or a circle round the target.
    let gx = f.x, gy = f.y;
    if (tg) {
      const a = Math.atan2(f.y - tg.y, f.x - tg.x) + 0.7;
      gx = tg.x + Math.cos(a) * 200; gy = tg.y + Math.sin(a) * 200;
    }
    const dx = gx - f.x, dy = gy - f.y;
    this.skateInput('npc', Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'R' : 'L') : (dy > 0 ? 'D' : 'U'));
  }

  // ── Q: DUNK ────────────────────────────────────────────────────────────────

  qReady(owner: Owner): boolean {
    const f = this.fighter(owner);
    return !this.busy(owner) && !!f && f.getCooldownRatio(ADR_ID.q) >= 1;
  }

  doQ(owner: Owner): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (!this.alive(f)) return;
    s.dribble = { start: this.now, bounces: 0, next: this.now + DRIBBLE_START, interval: DRIBBLE_START };
    this.gesture(owner, 'flex');
  }

  dribbleMult(owner: Owner): number {
    const d = this.side(owner).dribble;
    return d ? 1 + Math.min(DRIBBLE_SPEED_MAX, d.bounces * DRIBBLE_SPEED_PER) : 1;
  }

  /** Recast: leap toward the aim and dunk. */
  startDunk(owner: Owner, tx: number, ty: number, relay = true): void {
    const s = this.side(owner);
    const f = this.fighter(owner);
    if (!s.dribble || !this.alive(f)) return;
    s.dribble = null;
    const a = Math.atan2(ty - f.y, tx - f.x);
    const d = Math.min(DUNK_REACH, Math.hypot(tx - f.x, ty - f.y));
    const p = this.clamp(f.x + Math.cos(a) * d, f.y + Math.sin(a) * d, 24);
    const m = Phaser.Math.Clamp(s.speed / DUNK_SPEED_REF, 0, 1.5);
    s.jump = { start: this.now, x0: f.x, y0: f.y, x1: p.x, y1: p.y, m };
    this.gesture(owner, 'raise', a, JUMP_MS);
    this.sfx(owner, 'jump', f.x, 0.9, 0.7);
    if (relay && owner === 'player') this.send(`adx-dk:${Math.round(this.mx(p.x))}:${Math.round(p.y)}:${m.toFixed(2)}`);
  }

  private tickDribbles(): void {
    const now = this.now;
    for (const owner of BOTH) {
      const s = this.side(owner);
      const d = s.dribble;
      if (!d) continue;
      const f = this.fighter(owner);
      if (!this.isAdr(owner) || !this.alive(f)) { s.dribble = null; continue; }
      if (now >= d.next) {
        d.bounces++;
        d.interval = Math.max(DRIBBLE_MIN, d.interval * DRIBBLE_ACCEL);
        d.next = now + d.interval;
        this.sfx(owner, 'drum-hit', f.x, 1.1 + Math.min(0.6, d.bounces * 0.02), 0.3);
      }
      if (this.simulates(owner) && now - d.start > DRIBBLE_MAX_MS) {
        const a = this.aimAngle(owner);
        this.startDunk(owner, f.x + Math.cos(a) * 60, f.y + Math.sin(a) * 60);
      }
    }
  }

  private tickJumps(): void {
    const now = this.now;
    for (const owner of BOTH) {
      const s = this.side(owner);
      const j = s.jump;
      if (!j) continue;
      const f = this.fighter(owner);
      if (!this.isAdr(owner) || !this.alive(f)) { s.jump = null; continue; }
      const p = Phaser.Math.Clamp((now - j.start) / JUMP_MS, 0, 1);
      if (owner === 'npc' && this.drives('npc')) f.setPosition(j.x0 + (j.x1 - j.x0) * p, j.y0 + (j.y1 - j.y0) * p);
      if (p < 1) continue;
      s.jump = null;
      if (this.simulates(owner)) {
        this.dunkLand(owner, f.x, f.y, j.m);
        if (owner === 'player') this.send(`adx-dl:${Math.round(this.mx(f.x))}:${Math.round(f.y)}:${j.m.toFixed(2)}`);
      } else if (!this.online) {
        this.dunkLand(owner, f.x, f.y, j.m);
      }
    }
  }

  private dunkLand(owner: Owner, x: number, y: number, m: number): void {
    const r = splashOf(this.fighter(owner), DUNK_R + DUNK_R_PER * m);
    const dmg = DUNK_DMG + DUNK_DMG_PER * m;
    for (const t of this.targetsOf(owner)) {
      const d = Math.hypot(t.x - x, t.y - y);
      if (d > r + this.bodyR(t) * 0.5) continue;
      this.hurt(owner, t, dmg, x, y, true);
      this.knock(owner, t, Math.atan2(t.y - y, t.x - x), 50, 160);
    }
    if (this.simulates(owner)) this.api.notifyAoe(x, y, r, owner, dmg);
    this.cracks.push({ owner, x, y: y + 10, r, born: this.now, seed: Math.floor(Math.random() * 1000) });
    this.addFx('boom', owner, x, y + 10, { r, ms: 600 });
    this.addFx('dust', owner, x, y + 12, { r: r * 0.8, ms: 600 });
    this.sfx(owner, 'quake', x, 0.9, 0.9);
    this.sfx(owner, 'stone-slam', x, 0.8, 0.8);
    if (owner === 'player' || !this.online) this.api.scene.cameras.main.shake(260, 0.008 + m * 0.004);
  }

  /** Inside an enemy Adrenaline's cracked earth: slowed. */
  private inCrack(f: Fighter, victimOwner: Owner | null): boolean {
    const now = this.now;
    return this.cracks.some((c) => (victimOwner === null || c.owner !== victimOwner) && now - c.born < CRACK_MS
      && Math.hypot(f.x - c.x, (f.y + 10 - c.y) * 1.4) < c.r);
  }

  // ── Victim movement ────────────────────────────────────────────────────────

  private tickYanks(dt: number): void {
    const now = this.now;
    for (const [f, y] of this.yanks) {
      if (now >= y.until || !this.alive(f)) { this.yanks.delete(f); continue; }
      if (f === this.api.player || !this.owns(f)) continue;
      const p = this.clamp(f.x + y.vx * dt, f.y + y.vy * dt, 20);
      f.setPosition(p.x, p.y);
    }
  }

  /** Husks feel the crack through `Fighter.adrenalineSlowMult` (duellists get the kit's speed mults). */
  private writeSlows(): void {
    const next = new Set<Fighter>();
    if (this.cracks.length) {
      for (const f of this.api.enemies) {
        if (f === this.api.player || f === this.api.npc || !this.owns(f) || !f.active) continue;
        if (this.inCrack(f, 'npc')) { f.adrenalineSlowMult = CRACK_SLOW; next.add(f); }
      }
    }
    for (const f of this.husked) if (!next.has(f)) f.adrenalineSlowMult = 1;
    this.husked = next;
    this.cracks = this.cracks.filter((c) => this.now - c.born < CRACK_MS);
  }

  // ── Lifecycle ──────────────────────────────────────────────────────────────

  reset(): void {
    for (const f of this.husked) f.adrenalineSlowMult = 1;
    for (const b of this.balls) b.label?.destroy();
    this.sides = { player: makeSide(), npc: makeSide() };
    this.balls = [];
    this.springs = [];
    this.footballs = [];
    this.helmets = [];
    this.fires = [];
    this.cracks = [];
    this.flaming = [];
    this.fx = [];
    this.yanks.clear();
    this.husked.clear();
    this.railRise = 0;
    this.t = 0;
    this.shiftKey = null;
    for (const o of BOTH) { this.comboText[o]?.destroy(); this.comboText[o] = null; }
    this.playerAvatar?.destroy(); this.playerAvatar = null;
    this.npcAvatar?.destroy(); this.npcAvatar = null;
    this.destroyLayers();
  }

  private destroyLayers(): void {
    for (const g of [this.groundGfx, this.bodyGfx, this.airGfx, this.uiGfx, this.hudGfx]) g?.destroy();
    this.groundGfx = this.bodyGfx = this.airGfx = this.uiGfx = this.hudGfx = null;
  }

  private ensureLayers(): void {
    const { scene } = this.api;
    if (!this.groundGfx) this.groundGfx = scene.add.graphics().setDepth(2.6);
    if (!this.bodyGfx) this.bodyGfx = scene.add.graphics().setDepth(4.9);
    if (!this.airGfx) this.airGfx = scene.add.graphics().setDepth(6.4);
    if (!this.uiGfx) this.uiGfx = scene.add.graphics().setDepth(9.2);
    if (!this.hudGfx) this.hudGfx = scene.add.graphics().setDepth(22).setScrollFactor(0);
  }

  private makeAvatar(owner: Owner): BaseAvatar {
    return makeSkinAvatar(this.api.skinId(owner), this.api.scene) ?? new AdrenalineAvatar(this.api.scene, (c) => this.api.color(owner, c));
  }

  private ensureAvatars(): void {
    if (this.isAdr('player') && !this.playerAvatar) this.playerAvatar = this.makeAvatar('player');
    if (!this.isAdr('player') && this.playerAvatar) { this.playerAvatar.destroy(); this.playerAvatar = null; }
    if (this.isAdr('npc') && !this.npcAvatar) this.npcAvatar = this.makeAvatar('npc');
    if (!this.isAdr('npc') && this.npcAvatar) { this.npcAvatar.destroy(); this.npcAvatar = null; }
  }

  private updateAvatars(delta: number): void {
    const now = this.now;
    for (const owner of BOTH) {
      const av = owner === 'player' ? this.playerAvatar : this.npcAvatar;
      if (!av) continue;
      const f = this.fighter(owner);
      const s = this.side(owner);
      const sk = s.skate;
      if (av instanceof AdrenalineAvatar) {
        av.helmet = s.helmet;
        av.skating = !!sk;
        const tp = sk ? (now - sk.trickAt) / TRICK_MS : 1;
        av.trick = tp >= 0 && tp < 1 ? tp : 0;
        av.trickKind = sk?.trickKind ?? 0;
        av.sprint = s.sprinting || now < s.boostUntil;
      }
      let ang = this.aimAngle(owner);
      if (sk) ang = sk.ram ? sk.ram.ang : Math.hypot(sk.vx, sk.vy) > 30 ? Math.atan2(sk.vy, sk.vx) : ang;
      if (s.swing) ang = s.swing.ang;
      av.setFacing(ang);
      av.setMastered(false);
      const j = s.jump;
      av.setRigScale(j ? 1 + 0.35 * Math.sin(Math.PI * Phaser.Math.Clamp((now - j.start) / JUMP_MS, 0, 1)) : 1);
      if (s.putt) av.setHold('sow', ang);
      else if (s.bat) av.setHold('brace', ang);
      else if (s.td && !s.td.thrown) av.setHold('gun', ang);
      else if (sk && !sk.ram) av.setHold('ride');
      else if (s.dribble) av.setHold('sow', ang);
      else av.setHold(null);
      av.update(delta, f?.x ?? 0, f?.y ?? 0, this.alive(f) ? 1 : 0);
    }
  }

  private anyAdr(): boolean { return BOTH.some((o) => this.isAdr(o)); }

  private idle(): boolean {
    if (this.anyAdr()) return false;
    if (this.playerAvatar || this.npcAvatar) return false;
    return !(this.balls.length || this.springs.length || this.footballs.length || this.helmets.length || this.fires.length
      || this.cracks.length || this.flaming.length || this.fx.length || this.yanks.size || this.husked.size);
  }

  update(_time: number, delta: number): void {
    if (this.idle()) {
      if (this.groundGfx) this.destroyLayers();
      for (const o of BOTH) { this.comboText[o]?.destroy(); this.comboText[o] = null; }
      return;
    }
    const dt = Math.min(0.05, delta / 1000);
    this.t += dt;
    this.ensureLayers();
    this.ensureAvatars();
    this.tickMotion(dt);
    this.tickHelmets(dt);
    this.tickStamina(dt);
    this.tickBalls(dt);
    this.tickSpringUsers();
    this.tickTouchdowns(dt);
    this.tickFootballs(dt);
    this.tickSwings();
    this.tickFire();
    this.tickSkates(dt);
    this.tickDribbles();
    this.tickJumps();
    this.tickYanks(dt);
    this.writeSlows();
    const anySkate = BOTH.some((o) => !!this.side(o).skate);
    this.railRise = Phaser.Math.Clamp(this.railRise + (anySkate ? dt * 3 : -dt * 2), 0, 1);
    const now = this.now;
    this.fx = this.fx.filter((e) => now - e.born < e.ms);
    this.statusTray();
    this.draw();
    this.updateAvatars(delta);
  }

  private statusTray(): void {
    const s = this.side('player');
    const p = this.api.player;
    const mine = this.isAdr('player');
    this.api.setStatusIndicator('adr-helmet', mine ? (s.helmet > 0 ? {
      name: 'Helmet', emoji: '🏈', color: AD.helmet, count: s.helmet, suffix: `/${HELMET_HITS}`,
      description: 'Your helmet tanks projectiles. It falls off after 3, and comes back 15s later.',
    } : {
      name: 'No Helmet', emoji: '🤕', color: AD.jersey, until: s.helmetBackAt,
      description: 'Your helmet is off. A new one arrives when the timer runs out.',
    }) : null);
    this.api.setStatusIndicator('adr-spring', mine && this.now < s.boostUntil ? {
      name: 'Sprung', emoji: '🌀', color: AD.pad, until: s.boostUntil,
      description: 'Bounced off your spring: faster for a moment.',
    } : null);
    const cracked = !!p && this.alive(p) && this.inCrack(p, 'player');
    this.api.setStatusIndicator('adr-cracked', cracked ? {
      name: 'Cracked Earth', emoji: '🏀', color: AD.crackLit,
      description: 'Standing on ground split by a dunk: slowed.',
    } : null);
  }

  // ── Drawing ────────────────────────────────────────────────────────────────

  private draw(): void {
    const gg = this.groundGfx, bg = this.bodyGfx, ag = this.airGfx, ug = this.uiGfx, hg = this.hudGfx;
    if (!gg || !bg || !ag || !ug || !hg) return;
    gg.clear(); bg.clear(); ag.clear(); ug.clear(); hg.clear();
    const now = this.now;
    const t = this.t;

    for (const c of this.cracks) {
      const age = (now - c.born) / CRACK_MS;
      drawCrack(gg, c.x, c.y, c.r, c.seed, age > 0.8 ? (1 - age) / 0.2 : 1, Math.max(0, 1 - age * 4));
    }
    if (this.railRise > 0) for (const r of this.rails()) drawRail(gg, r.x1, r.y1, r.x2, r.y2, this.railRise, t);
    for (const p of this.fires) {
      const age = (now - p.born) / FIRE_PATCH_MS;
      drawFirePatch(gg, p.x, p.y, splashOf(this.fighter(p.owner), FIRE_PATCH_R) * (1 - age * 0.4), t, age > 0.7 ? (1 - age) / 0.3 : 1);
    }
    for (const sp of this.springs) {
      const sq = Math.max(0, 1 - (now - sp.squashAt) / 260);
      drawSpring(bg, this.col(sp.owner), sp.x, sp.y, sq * Math.abs(Math.sin(sq * 8)));
    }
    for (const h of this.helmets) {
      const age = now - h.born;
      drawFallenHelmet(bg, this.col(h.owner), h.x, h.y - h.z, h.rot, age > 3200 ? (4000 - age) / 800 : 1);
    }

    // Golf balls and their score.
    for (const b of this.balls) {
      const fade = b.restAt ? Math.min(1, (BALL_REST_MS - (now - b.restAt)) / 1000) : 1;
      drawGolfBall(bg, b.x, b.y, b.z, b.spin, b.fire > now && !b.restAt, t, fade);
      const showLabel = !b.restAt || now < b.flashUntil;
      if (showLabel) {
        if (!b.label) {
          b.label = this.api.scene.add.text(b.x, b.y, '', {
            fontFamily: FONT_DISPLAY, fontSize: '10px', color: '#ffffff', stroke: '#0a1a0a', strokeThickness: 3,
          }).setOrigin(0.5).setDepth(9.3);
        }
        const c = this.par(b) < 2 ? '#8cff5a' : this.par(b) === 2 ? '#ffffff' : '#ff7a6a';
        b.label.setText(this.parName(b)).setColor(c).setPosition(b.x, b.y - b.z - 14)
          .setScale(now < b.flashUntil ? 1.25 : 1).setAlpha(fade);
      } else if (b.label) {
        b.label.destroy();
        b.label = null;
      }
    }

    for (const fb of this.footballs) {
      const p = Phaser.Math.Clamp(fb.travelled / fb.range, 0, 1);
      const h = Math.sin(Math.PI * p) * Math.min(60, fb.range * 0.12);
      gg.fillStyle(0x000000, 0.25);
      gg.fillEllipse(fb.x, fb.y + 10, 14, 4);
      drawFootball(ag, fb.x, fb.y - h, Math.atan2(fb.vy, fb.vx), fb.spin);
    }

    for (const owner of BOTH) {
      const s = this.side(owner);
      const f = this.fighter(owner);
      const col = this.col(owner);
      // Receivers and their routes.
      if (s.td) {
        const td = s.td;
        if (td.phase === 'set' || !td.thrown) {
          const a = td.phase === 'set' ? 0.35 + 0.4 * Math.min(1, (now - td.start) / 300) : 0.25;
          for (const r of td.receivers) {
            if (r.done || r.caught) continue;
            ug.lineStyle(2, AD.route, a);
            for (let k = Math.max(0, r.seg); k < r.pts.length - 1; k++) {
              const p0 = k === r.seg ? { x: r.x, y: r.y } : r.pts[k];
              const p1 = r.pts[k + 1];
              const len = Math.hypot(p1.x - p0.x, p1.y - p0.y);
              for (let d = 0; d < len; d += 14) {
                const e = Math.min(len, d + 7);
                ug.lineBetween(p0.x + (p1.x - p0.x) * (d / len), p0.y + (p1.y - p0.y) * (d / len), p0.x + (p1.x - p0.x) * (e / len), p0.y + (p1.y - p0.y) * (e / len));
              }
            }
            const end = r.pts[r.pts.length - 1];
            const pe = r.pts[r.pts.length - 2] ?? r.pts[0];
            const ea = Math.atan2(end.y - pe.y, end.x - pe.x);
            ug.fillStyle(AD.route, a);
            ug.fillTriangle(end.x + Math.cos(ea) * 8, end.y + Math.sin(ea) * 8,
              end.x + Math.cos(ea + 2.4) * 7, end.y + Math.sin(ea + 2.4) * 7,
              end.x + Math.cos(ea - 2.4) * 7, end.y + Math.sin(ea - 2.4) * 7);
          }
        }
        for (const r of td.receivers) {
          if (r.gone) continue;
          const fade = r.done && !r.caught ? 0.75 : 1;
          drawReceiver(bg, col, r.x, r.y, r.ang, t, td.phase === 'run' && (!r.done || r.caught), r.caught && !r.escort, fade);
        }
        // The cocked football behind the shoulder.
        if (!td.thrown && f?.active) {
          const a = this.aimAngle(owner);
          drawFootball(ag, f.x - Math.cos(a) * 14 + Math.sin(a) * 8, f.y - 16 - Math.sin(a) * 6, a - 0.5, t * 2);
          if (owner === 'player') {
            const p = this.aimPoint(owner);
            ug.lineStyle(1.5, AD.route, 0.35);
            ug.strokeCircle(p.x, p.y, 10);
          }
        }
      }
      if (!this.isAdr(owner) || !f?.active) { this.syncComboText(owner, null); continue; }

      // Putt: the ball on its tee and a power line.
      if (s.putt) {
        drawTee(gg, s.putt.x, s.putt.y, 1);
        drawGolfBall(bg, s.putt.x, s.putt.y - 2, 0, 0, false, t);
        const pw = this.puttPower(owner);
        const p = this.aimPoint(owner);
        const a = Math.atan2(p.y - s.putt.y, p.x - s.putt.x);
        const len = 40 + pw * 150;
        if (owner === 'player' || !this.online) {
          ug.lineStyle(2, pw >= 1 ? 0xffe07a : 0xffffff, 0.6);
          for (let d = 10; d < len; d += 12) ug.lineBetween(s.putt.x + Math.cos(a) * d, s.putt.y + Math.sin(a) * d, s.putt.x + Math.cos(a) * Math.min(len, d + 6), s.putt.y + Math.sin(a) * Math.min(len, d + 6));
        }
        // A putter in the hands.
        const hx = f.x + Math.cos(a) * 6, hy = f.y + 8;
        const back = -pw * 0.9;
        ag.lineStyle(2.4, 0x9aa3ad, 1);
        ag.lineBetween(hx, hy, s.putt.x - Math.cos(a + back) * 8, s.putt.y - 2 - Math.sin(a + back) * 4);
        ag.fillStyle(0x6c7782, 1);
        ag.fillRect(s.putt.x - Math.cos(a + back) * 8 - 4, s.putt.y - 4 - Math.sin(a + back) * 4, 8, 3);
      }

      // Batter Up: the bat, growing as it charges, then swung.
      const av = this.avatar(owner);
      if (s.bat) {
        const c = this.batCharge(owner);
        const a = this.aimAngle(owner);
        const hand = av?.handPos(1) ?? { x: f.x, y: f.y };
        drawBat(ag, hand.x, hand.y, a + Math.PI * 0.75, 26 + c * 30, c, t);
        if (owner === 'player') {
          ug.lineStyle(1.5, c >= FIRE_AT ? AD.fire : 0xffffff, 0.35);
          ug.beginPath();
          ug.arc(f.x, f.y, this.batReach(c), a - BAT_ARC, a + BAT_ARC, false);
          ug.strokePath();
        }
      }
      if (s.swing) {
        const sw = s.swing;
        const p = Phaser.Math.Clamp((now - sw.start) / SWING_MS, 0, 1);
        const a = sw.ang - BAT_ARC + BAT_ARC * 2 * p;
        drawBat(ag, f.x + Math.cos(a) * 10, f.y + Math.sin(a) * 10, a, 26 + sw.charge * 30, sw.charge, t);
        const reach = this.batReach(sw.charge);
        ag.lineStyle(6, sw.charge >= FIRE_AT ? AD.fire : 0xffffff, 0.3 * (1 - p));
        ag.beginPath();
        ag.arc(f.x, f.y, reach * 0.85, sw.ang - BAT_ARC, a, false);
        ag.strokePath();
      }

      // Sk8r: combo over the head, ram streak.
      const sk = s.skate;
      if (sk?.ram) {
        ag.lineStyle(7, col(AD.deckArt), 0.35);
        ag.lineBetween(f.x - sk.ram.vx * 0.08, f.y - sk.ram.vy * 0.08, f.x, f.y);
        drawSkateboard(bg, col, f.x, f.y + 16, sk.ram.ang, 0);
      }
      if (sk?.grind) {
        for (let k = 0; k < 3; k++) {
          const a = Math.random() * TAU;
          ag.fillStyle(k % 2 ? 0xffe07a : 0xffffff, 0.9);
          ag.fillCircle(f.x + Math.cos(a) * 6, f.y + 18 + Math.sin(a) * 3, 1.4);
        }
      }
      this.syncComboText(owner, sk ? sk.combo : null);

      // DUNK: the bouncing basketball; the leap's shadow.
      if (s.dribble) {
        const d = s.dribble;
        const p = 1 - Phaser.Math.Clamp((d.next - now) / d.interval, 0, 1);
        const a = this.aimAngle(owner);
        const bx = f.x + Math.cos(a) * 16 + Math.sin(a) * 8, by0 = f.y + 18;
        const h = Math.abs(Math.cos(p * Math.PI)) * 22;
        gg.fillStyle(0x000000, 0.25);
        gg.fillEllipse(bx, by0 + 3, 12, 4);
        drawBasketball(ag, bx, by0 - h, 6.5, t * 6);
        if (d.bounces > 4) {
          ag.lineStyle(1.5, AD.basketball, 0.3 + Math.min(0.5, d.bounces * 0.02));
          ag.strokeCircle(f.x, f.y + 6, 24 + Math.sin(t * 20) * 2);
        }
      }
      if (s.jump) {
        const j = s.jump;
        const p = Phaser.Math.Clamp((now - j.start) / JUMP_MS, 0, 1);
        gg.fillStyle(0x000000, 0.3 + p * 0.2);
        gg.fillEllipse(j.x1, j.y1 + 20, 30 + p * 20, 9 + p * 5);
        const r = splashOf(f, DUNK_R + DUNK_R_PER * j.m);
        gg.lineStyle(2, AD.crackLit, 0.25 + p * 0.4);
        gg.strokeEllipse(j.x1, j.y1 + 10, r * 2 * p, r * 1.3 * p);
        const h = Math.sin(Math.PI * p) * 46;
        drawBasketball(ag, f.x + 4, f.y - 30 - h * 0.3, 7, t * 4);
      }
    }

    for (const e of this.fx) {
      const p = (now - e.born) / e.ms;
      const a = 1 - p;
      const col = this.col(e.owner);
      switch (e.kind) {
        case 'impact': {
          ag.fillStyle(0xffffff, 0.9 * a);
          ag.fillCircle(e.x, e.y, e.r * 0.35 * (1 + p));
          ag.lineStyle(2.5, col(AD.helmet), a);
          for (let k = 0; k < 6; k++) {
            const ang = e.ang + k * (TAU / 6);
            const r0 = e.r * 0.4 * (1 + p), r1 = e.r * (1 + p * 0.6);
            ag.lineBetween(e.x + Math.cos(ang) * r0, e.y + Math.sin(ang) * r0, e.x + Math.cos(ang) * r1, e.y + Math.sin(ang) * r1);
          }
          break;
        }
        case 'ring':
          ag.lineStyle(2.5, 0xffffff, 0.8 * a);
          ag.strokeCircle(e.x, e.y, e.r * (0.5 + p * 0.6));
          break;
        case 'boom': {
          bg.fillStyle(col(AD.fire), 0.3 * a);
          bg.fillCircle(e.x, e.y, e.r * (0.5 + p * 0.5));
          bg.fillStyle(AD.fireLit, 0.5 * a);
          bg.fillCircle(e.x, e.y, e.r * 0.4 * (1 - p * 0.5));
          ag.lineStyle(4, 0xffffff, 0.8 * a);
          ag.strokeCircle(e.x, e.y, e.r * (0.6 + p * 0.5));
          break;
        }
        case 'spark':
          for (let k = 0; k < 7; k++) {
            const ang = e.ang + (k - 3) * 0.3;
            const d = e.r * (0.4 + p * 1.2);
            ag.fillStyle(k % 2 ? 0xffe07a : 0xffffff, a);
            ag.fillCircle(e.x + Math.cos(ang) * d, e.y + Math.sin(ang) * d, 2 * a + 0.6);
          }
          break;
        case 'dust':
          for (let k = 0; k < 8; k++) {
            const ang = k * (TAU / 8) + e.born;
            const d = e.r * (0.3 + p * 0.8);
            gg.fillStyle(0xc8b89a, 0.5 * a);
            gg.fillCircle(e.x + Math.cos(ang) * d, e.y + Math.sin(ang) * d * 0.5, 4 * a + 2);
          }
          break;
        case 'whiff':
          break;
      }
    }

    // The stamina bar, under the big health bar.
    if (this.isAdr('player')) {
      const s = this.side('player');
      drawStaminaBar(hg, this.api.width / 2, this.api.stripTop(), 300, s.stamina / STAMINA_MAX, s.exhausted, s.sprinting, s.flash, t);
    }
  }

  private syncComboText(owner: Owner, combo: number | null): void {
    let tx = this.comboText[owner];
    if (combo === null) {
      if (tx) { tx.destroy(); this.comboText[owner] = null; }
      return;
    }
    const f = this.fighter(owner);
    if (!tx) {
      tx = this.api.scene.add.text(f.x, f.y - 46, '', {
        fontFamily: FONT_DISPLAY, fontSize: '16px', fontStyle: 'italic', color: '#ffe07a', stroke: '#2a1200', strokeThickness: 4,
      }).setOrigin(0.5).setDepth(9.4);
      this.comboText[owner] = tx;
    }
    const sk = this.side(owner).skate;
    const pop = sk ? Math.max(0, 1 - (this.now - sk.trickAt) / 300) : 0;
    tx.setText(`×${combo}`).setPosition(f.x, f.y - 46).setScale(1 + pop * 0.4 + Math.min(0.4, combo * 0.01));
  }

  // ── Registry hooks ─────────────────────────────────────────────────────────

  handleInput(_time: number, pointer: Phaser.Input.Pointer, mouseX: number, mouseY: number): void {
    if (!this.isAdr('player')) return;
    if (!this.shiftKey) this.shiftKey = this.api.scene.input.keyboard?.addKey(Phaser.Input.Keyboard.KeyCodes.SHIFT) ?? null;
    const p = this.api.player;
    if (!this.alive(p)) return;
    const s = this.side('player');
    const ctx = (): CastContext => this.api.buildPlayerContext(mouseX, mouseY);
    const just = (k: Phaser.Input.Keyboard.Key): boolean => Phaser.Input.Keyboard.JustDown(k);
    const denied = (): void => Sfx.play('ui-denied', { volume: 0.3 });
    const { eKey, rKey, fKey, qKey } = this.api;
    const lmb = pointer.leftButtonDown();
    const rmb = pointer.rightButtonDown();
    const lmbDown = lmb && !s.lmbWas;
    const lmbUp = !lmb && s.lmbWas;
    s.lmbWas = lmb;
    const rmbDown = rmb && !s.rmbWas;
    s.rmbWas = rmb;

    if (s.jump) return;

    // Sk8r: dragging is how you move and how you trick; F again rams.
    if (s.skate) {
      const sk = s.skate;
      if (!sk.ram) {
        if (lmb) {
          const px = pointer.worldX, py = pointer.worldY;
          if (!sk.anchor) sk.anchor = { x: px, y: py };
          else {
            const dx = px - sk.anchor.x, dy = py - sk.anchor.y;
            if (Math.hypot(dx, dy) >= DRAG_STEP) {
              this.skateInput('player', Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'R' : 'L') : (dy > 0 ? 'D' : 'U'));
              sk.anchor = { x: px, y: py };
            }
          }
        } else {
          sk.anchor = null;
        }
        if (just(fKey)) this.startRam('player');
      }
      if (rmbDown) this.placeSpring('player', mouseX, mouseY);
      return;
    }

    if (rmbDown) this.placeSpring('player', mouseX, mouseY);

    // DUNK: Q again leaps.
    if (s.dribble) {
      if (just(qKey) && this.now - s.dribble.start > 250) this.startDunk('player', mouseX, mouseY);
      return;
    }

    // Touchdown: a click throws.
    if (s.td && !s.td.thrown && lmbDown) {
      this.throwFootball('player', mouseX, mouseY);
    } else if (lmbDown && !s.putt) {
      if (this.clickReady('player') && this.standingStill('player')) this.startPutt('player');
      else if (!this.busy('player') && p.getCooldownRatio(ADR_ID.click) >= 1) denied();
    }
    if (s.putt && lmbUp) {
      this.releasePutt('player');
      if (!p.castAbility(ADR_ID.click, ctx())) { s.putt = null; s.pendingPower = 0; }
    }

    if (just(eKey)) {
      if (this.eReady('player')) { this.prepE('player'); p.castAbility(ADR_ID.e, ctx()); } else denied();
    }
    // Batter Up: hold R to charge, release to swing.
    const rDown = rKey.isDown;
    if (rDown && !s.rWas) {
      if (this.rReady('player')) this.startBat('player'); else denied();
    }
    if (!rDown && s.rWas && s.bat) {
      this.releaseBat('player');
      if (!p.castAbility(ADR_ID.r, ctx())) s.pendingCharge = 0;
    }
    s.rWas = rDown;
    if (just(fKey)) {
      if (this.fReady('player')) p.castAbility(ADR_ID.f, ctx()); else denied();
    }
    if (just(qKey)) {
      if (this.qReady('player')) p.castAbility(ADR_ID.q, ctx()); else denied();
    }
  }

  private speedMult(who: Owner): number {
    const f = this.fighter(who);
    if (!this.alive(f)) return 1;
    let m = this.inCrack(f, who) ? CRACK_SLOW : 1;
    if (this.isAdr(who)) {
      const s = this.side(who);
      if (s.putt) m *= 0;
      if (s.bat) m *= BAT_CHARGE_SPEED;
      if (s.sprinting) m *= SPRINT_MULT;
      if (this.now < s.boostUntil) m *= SPRING_USER_MULT;
      if (s.dribble) m *= this.dribbleMult(who);
    }
    return m;
  }

  getPlayerSpeedMult(): number { return this.speedMult('player'); }
  getNpcSpeedMult(): number { return this.speedMult('npc'); }

  playerVelocity(_speed: number): { vx: number; vy: number } | null {
    const p = this.api.player;
    if (!this.alive(p)) return null;
    const y = this.yanks.get(p);
    if (y) return { vx: y.vx, vy: y.vy };
    if (!this.isAdr('player')) return null;
    const s = this.side('player');
    if (s.jump) {
      const j = s.jump;
      return { vx: (j.x1 - j.x0) / (JUMP_MS / 1000), vy: (j.y1 - j.y0) / (JUMP_MS / 1000) };
    }
    const sk = s.skate;
    if (sk) {
      if (sk.ram) return { vx: sk.ram.vx, vy: sk.ram.vy };
      if (sk.grind) return { vx: 0, vy: 0 };
      return { vx: sk.vx, vy: sk.vy };
    }
    return null;
  }

  isPlayerControlLost(): boolean {
    const p = this.api.player;
    if (!p) return false;
    if (this.yanks.has(p)) return true;
    if (!this.isAdr('player')) return false;
    const s = this.side('player');
    return !!s.jump || !!s.skate;
  }

  locksNpc(): boolean {
    const n = this.api.npc;
    if (!n || !this.owns(n)) return false;
    if (this.yanks.has(n)) return true;
    if (!this.isAdr('npc')) return false;
    const s = this.side('npc');
    return !!s.jump || !!s.skate;
  }

  /** Batter Up knocks back shots that reach the swing; otherwise the helmet takes them. */
  blocksProjectile(proj: Projectile): boolean {
    if (!proj.active || proj.isHeal) return false;
    const holder: Owner = proj.isFromPlayer ? 'npc' : 'player';
    if (!this.isAdr(holder)) return false;
    const f = this.fighter(holder);
    if (!this.alive(f)) return false;
    const s = this.side(holder);
    const d = Math.hypot(proj.x - f.x, proj.y - f.y);
    if (s.swing && d <= this.batReach(s.swing.charge) + 10) {
      s.swing.shots.add(proj);
      this.reflect(holder, proj, s.swing.charge, s.swing.ang);
      return true;
    }
    if (s.helmet <= 0 || d > this.bodyR(f) + 12) return false;
    const body = proj.body as Phaser.Physics.Arcade.Body | null;
    proj.setActive(false).setVisible(false);
    body?.stop();
    s.helmet--;
    this.addFx('spark', holder, proj.x, proj.y, { r: 14, ms: 220, ang: Math.atan2(proj.y - f.y, proj.x - f.x) });
    this.sfx(holder, 'clang', f.x, 1.1, 0.6);
    if (s.helmet <= 0) this.knockHelmet(holder);
    return true;
  }

  cancelCharges(f: Fighter): string[] {
    for (const owner of BOTH) {
      if (this.fighter(owner) !== f) continue;
      const s = this.side(owner);
      const out: string[] = [];
      if (s.putt) { s.putt = null; out.push('Putt'); }
      if (s.bat) { s.bat = null; out.push('Batter Up'); }
      if (s.dribble) { s.dribble = null; out.push('DUNK'); }
      return out;
    }
    return [];
  }

  getBarRatio(abilityId: string, time: number): number | null {
    if (!this.isAdr('player')) return null;
    const s = this.side('player');
    switch (abilityId) {
      case ADR_ID.click: return s.putt ? this.puttPower('player') : null;
      case ADR_ID.e: return s.td ? Math.max(0, 1 - (time - s.td.start) / (TD_SET_MS + TD_RUN_MAX_MS)) : null;
      case ADR_ID.r: return s.bat ? this.batCharge('player') : null;
      case ADR_ID.f: return s.skate ? Math.max(0, 1 - (time - s.skate.start) / this.skateMs('player')) : null;
      case ADR_ID.q: return s.dribble ? Math.min(1, s.dribble.bounces / (DRIBBLE_SPEED_MAX / DRIBBLE_SPEED_PER)) : null;
    }
    return null;
  }

  /** Online pseudo-casts, all `adx-`. They describe the sender's Adrenaline (our npc) or our own body. */
  replayNet(id: string): boolean {
    if (!id.startsWith('adx-')) return false;
    const [head, ...rest] = id.split(':');
    const n = (i: number): number => Number(rest[i]) || 0;
    const s = this.side('npc');
    const me = this.api.player;
    switch (head) {
      case 'adx-pp': s.pendingPower = Phaser.Math.Clamp(n(0), 0, 1); break;
      case 'adx-sp': this.side('npc').springAt = 0; this.placeSpring('npc', this.mx(n(0)), n(1)); break;
      case 'adx-rt': s.pendingSeed = n(0); break;
      case 'adx-th': this.throwFootball('npc', this.mx(n(0)), n(1), false); break;
      case 'adx-cg': {
        const i = this.footballs.findIndex((b) => b.owner === 'npc');
        if (i >= 0) this.footballs.splice(i, 1);
        this.catchBall('npc', n(0));
        break;
      }
      case 'adx-tx': {
        const bx = this.mx(n(0)), by = n(1);
        const d = (q: Receiver): number => Math.hypot(q.x - bx, q.y - by);
        const r = s.td?.receivers.filter((q) => q.caught && !q.gone).sort((a, b) => d(a) - d(b))[0];
        if (r) r.gone = true;
        this.blastAt('npc', bx, by);
        break;
      }
      case 'adx-bc': s.bat = null; s.pendingCharge = Phaser.Math.Clamp(n(0), 0, 1); break;
      case 'adx-kb':
        if (this.alive(me)) this.yanks.set(me, { vx: n(0), vy: n(1), until: this.now + Math.max(60, n(2)) });
        break;
      case 'adx-tk': this.landTrick('npc', Phaser.Math.Clamp(Math.floor(n(0)), 0, TRICKS.length - 1)); break;
      case 'adx-cb': if (s.skate) s.skate.combo = n(0); break;
      case 'adx-rm': this.startRam('npc', false, n(0)); break;
      case 'adx-se': this.endSkate('npc', n(0) === 1, false); break;
      case 'adx-dk': {
        const f = this.fighter('npc');
        s.dribble = null;
        s.jump = { start: this.now, x0: f.x, y0: f.y, x1: this.mx(n(0)), y1: n(1), m: Phaser.Math.Clamp(n(2), 0, 1.5) };
        this.gesture('npc', 'raise');
        this.sfx('npc', 'jump', f.x, 0.9, 0.7);
        break;
      }
      case 'adx-dl':
        s.jump = null;
        this.dunkLand('npc', this.mx(n(0)), n(1), Phaser.Math.Clamp(n(2), 0, 1.5));
        break;
      case 'adx-hk': this.knockHelmet('npc', false); break;
    }
    return true;
  }

  // ── Bot ────────────────────────────────────────────────────────────────────
  // Synergies (the bot synergy contract), every check kit-side:
  //   Spring → Putt: with a spring of its own lying between it and the target, it putts through
  //     the spring for the boost (`npcSpringShot`); with none, it drops one on the line first.
  //   Back Nine focus: putts come off the nearer long wall (`npcBankShot`), since a bounce adds damage.
  //   Batter Up → golf ball: it walks behind a resting ball of its own, charges the bat to full
  //     and drives the ball (on fire) at the target (`npcBallToBat`).
  //   Batter Up reflects: it snaps a quick swing when an enemy shot is about to reach it (`npcShotIncoming`).
  //   Touchdown: it throws at the receiver whose lead spot is nearest the target (`npcReceiverLead`).
  //   Sk8r: the kit drives the board (`botSkate`): rails and tricks for combo, ram once stacked.
  //   DUNK: it sprints while dribbling and only leaps when close and moving fast (`npcDunkReady`).
  //   Sprint: it sprints to close long gaps while it has the stamina; helmet off, it keeps its range.

  npcShotIncoming(): boolean {
    const f = this.fighter('npc');
    for (const obj of this.api.projectiles.getChildren()) {
      const p = obj as Projectile;
      if (!p.active || !p.isFromPlayer || p.isHeal) continue;
      const b = p.body as Phaser.Physics.Arcade.Body | null;
      if (!b) continue;
      if (Math.hypot(p.x - f.x, p.y - f.y) > 130) continue;
      if ((f.x - p.x) * b.velocity.x + (f.y - p.y) * b.velocity.y > 0) return true;
    }
    return false;
  }

  /** A spring of the bot's own roughly on the line to `tg`, nearer than it: putt through it. */
  npcSpringShot(tg: Fighter): Pt | null {
    const f = this.fighter('npc');
    const ta = Math.atan2(tg.y - f.y, tg.x - f.x);
    const td = Math.hypot(tg.x - f.x, tg.y - f.y);
    for (const sp of this.springs) {
      if (sp.owner !== 'npc') continue;
      const d = Math.hypot(sp.x - f.x, sp.y - f.y);
      if (d < 40 || d > td - 40) continue;
      if (Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(sp.y - f.y, sp.x - f.x) - ta)) < 0.45) return { x: sp.x, y: sp.y };
    }
    return null;
  }

  /** Back Nine: where to aim so the ball comes off the nearer long wall into `tg`. */
  npcBankShot(tg: Fighter): Pt | null {
    if (!this.focus('npc', 'backnine')) return null;
    const f = this.fighter('npc');
    const bd = this.api.bounds;
    const top = bd.top + BALL_R, bot = bd.bottom - BALL_R;
    return { x: tg.x, y: f.y + tg.y - top * 2 < bot * 2 - f.y - tg.y ? 2 * top - tg.y : 2 * bot - tg.y };
  }

  /** A resting ball of the bot's own near it: the spot behind it (away from `tg`) to swing from. */
  npcBallToBat(tg: Fighter): { ball: Pt; stand: Pt } | null {
    const f = this.fighter('npc');
    let best: Ball | null = null;
    let bd = 220;
    for (const b of this.balls) {
      if (b.owner !== 'npc' || !b.restAt) continue;
      const d = Math.hypot(b.x - f.x, b.y - f.y);
      if (d < bd) { bd = d; best = b; }
    }
    if (!best) return null;
    const a = Math.atan2(tg.y - best.y, tg.x - best.x);
    return { ball: { x: best.x, y: best.y }, stand: this.clamp(best.x - Math.cos(a) * 34, best.y - Math.sin(a) * 34) };
  }

  /** Where to throw: the receiver whose spot (when the ball gets there) is nearest the target. */
  npcReceiverLead(tg: Fighter): Pt | null {
    const td = this.side('npc').td;
    const f = this.fighter('npc');
    if (!td || td.phase !== 'run' || td.thrown) return null;
    let best: Pt | null = null;
    let bd = Infinity;
    for (const r of td.receivers) {
      if (r.done || r.caught || r.gone) continue;
      let lead = { x: r.x, y: r.y };
      for (let k = 0; k < 2; k++) {
        const tt = Math.hypot(lead.x - f.x, lead.y - f.y) / FOOTBALL_SPEED;
        lead = this.routeAhead(r, r.speed * tt);
      }
      const d = Math.hypot(lead.x - tg.x, lead.y - tg.y);
      if (d < bd) { bd = d; best = lead; }
    }
    return best;
  }

  private routeAhead(r: Receiver, dist: number): Pt {
    let x = r.x, y = r.y, seg = r.seg, left = dist;
    while (left > 0 && seg < r.pts.length - 1) {
      const nx = r.pts[seg + 1];
      const d = Math.hypot(nx.x - x, nx.y - y);
      if (d <= left) { x = nx.x; y = nx.y; seg++; left -= d; } else { const a = Math.atan2(nx.y - y, nx.x - x); x += Math.cos(a) * left; y += Math.sin(a) * left; left = 0; }
    }
    return { x, y };
  }

  npcDunkReady(tg: Fighter): boolean {
    const s = this.side('npc');
    const f = this.fighter('npc');
    const d = Math.hypot(tg.x - f.x, tg.y - f.y);
    return !!s.dribble && d < DUNK_REACH - 10 && (s.speed > DUNK_SPEED_REF * 0.8 || this.now - s.dribble.start > 6000);
  }

  bot(b: KitBot): string | null {
    const cast = (id: string, x?: number, y?: number): string | null => (b.cast(id, x, y) ? id : null);
    const s = this.side('npc');
    const tgt = b.target;
    if (s.skate || s.jump) return null;
    s.botSprint = false;

    if (s.putt) {
      b.stop();
      if (this.puttPower('npc') >= s.botPuttPower) {
        this.releasePutt('npc');
        const aim = s.botPuttAim ?? { x: b.aimX, y: b.aimY };
        const c = cast(ADR_ID.click, aim.x, aim.y);
        if (!c) { s.putt = null; s.pendingPower = 0; }
        return c;
      }
      return null;
    }
    if (s.bat) {
      const ball = this.balls.find((q) => this.inArc(b.self, q.x, q.y, this.aimAngle('npc'), this.batReach(this.batCharge('npc')), BALL_R));
      const shot = this.npcShotIncoming();
      if (this.batCharge('npc') >= s.botBatWant || (shot && this.batCharge('npc') > 0.15) || (!ball && b.dist < this.batReach(this.batCharge('npc')) + 10)) {
        this.releaseBat('npc');
        const c = cast(ADR_ID.r, tgt.x, tgt.y);
        if (!c) s.pendingCharge = 0;
        return c;
      }
      return null;
    }
    if (s.dribble) {
      s.botSprint = s.stamina > 10;
      b.moveToward(tgt.x, tgt.y, 20);
      if (this.npcDunkReady(tgt)) this.startDunk('npc', tgt.x, tgt.y);
      return null;
    }
    if (s.td) {
      const lead = this.npcReceiverLead(tgt);
      if (lead) this.throwFootball('npc', lead.x, lead.y);
      b.moveToward(tgt.x, tgt.y, 300);
      return null;
    }

    const helmetOff = s.helmet <= 0;
    s.botSprint = (b.dist > 280 && !helmetOff) && s.stamina > 35 && !s.exhausted;

    if (!b.skipSpecials) {
      if (this.qReady('npc') && b.dist < 420) { const c = cast(ADR_ID.q); if (c) return c; }
      if (this.rReady('npc') && this.npcShotIncoming()) {
        s.botBatWant = 0.2;
        this.startBat('npc');
        return null;
      }
      if (this.rReady('npc')) {
        const setup = this.npcBallToBat(tgt);
        if (setup) {
          if (Math.hypot(setup.stand.x - b.self.x, setup.stand.y - b.self.y) > 12) { b.moveToward(setup.stand.x, setup.stand.y, 6); return null; }
          s.botBatWant = 1;
          this.startBat('npc');
          return null;
        }
        if (b.dist < this.batReach(0.6) + 20) {
          s.botBatWant = 0.6;
          this.startBat('npc');
          return null;
        }
      }
      if (this.eReady('npc') && b.dist < 520) { this.prepE('npc'); const c = cast(ADR_ID.e); if (c) return c; }
      if (this.fReady('npc') && b.dist > 160 && b.dist < 620 && b.hpRatio > 0.3) { const c = cast(ADR_ID.f); if (c) return c; }
      if (this.springCount('npc') < MAX_SPRINGS && b.dist > 220 && b.dist < 640 && !this.focus('npc', 'backnine') && !this.npcSpringShot(tgt) && this.clickReady('npc')) {
        const k = 0.4 + Math.random() * 0.15;
        this.placeSpring('npc', b.self.x + (tgt.x - b.self.x) * k, b.self.y + (tgt.y - b.self.y) * k);
      }
    }

    // Putt: stop, line it up (through a spring when one is on the line), and swing to the distance.
    if (this.clickReady('npc') && b.dist < 680 && this.side('npc').speed < 80) {
      const bank = this.npcBankShot(tgt);
      const through = bank ? null : this.npcSpringShot(tgt);
      s.botPuttAim = bank ?? through ?? { x: b.aimX, y: b.aimY };
      s.botPuttPower = bank ? 1 : Phaser.Math.Clamp((b.dist - 120) / 560 + (through ? -0.15 : 0), 0.25, 1);
      b.stop();
      this.startPutt('npc');
      return null;
    }

    // Keep a putting range; helmet off, keep farther away.
    const want = helmetOff ? 340 : 260;
    if (b.dist > want + 60) b.moveToward(tgt.x, tgt.y, want);
    else if (b.dist < want - 80) {
      const a = Math.atan2(b.self.y - tgt.y, b.self.x - tgt.x);
      b.moveToward(b.self.x + Math.cos(a) * 120, b.self.y + Math.sin(a) * 120, 4);
    } else b.stop();
    return null;
  }
}
