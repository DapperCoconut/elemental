import type Phaser from 'phaser';
import { Sfx } from '../audio';
import { drawCritterBall, drawCritterEyes, drawCritterOrb } from '../elements/kits/ElementVisuals';
import type { Fighter } from '../entities/Fighter';
import { mix } from '../ui';
import { drawGem } from './MineArt';

/**
 * Everything in the mine that fights: mimics, the Elder, and what lives in the dungeons. A creature only ever attacks
 * the player on this machine. In a shared mine its health is everyone's, but each player dodges their own.
 */

type G = Phaser.GameObjects.Graphics;
export type FoeKind = 'gem' | 'rock' | 'mimic' | 'elder' | 'crawler' | 'spitter';
type Act = 'idle' | 'lunge' | 'snip' | 'slam' | 'spit';

export interface Foe {
  f: Fighter;
  kind: FoeKind;
  /** Its entry in `GEMS`, or -1 for a dungeon's own. */
  gem: number;
  x: number; y: number;
  /** Where it sleeps. */
  hx: number; hy: number;
  r: number;
  color: number;
  up: boolean;
  /** Health left, 0–1. */
  left: number;
  shown: number;
  /** A dungeon's own health; a gem's is the Hub's. */
  hp: number; max: number;
  hitAt: number; shake: number;
  awake: boolean;
  /** Counts up from the moment it wakes. */
  woke: number;
  /** How long it has been whole again since. */
  calm: number;
  /** How hard it hits, 1 = the first mimics. */
  bite: number;
  act: Act; phase: 'wind' | 'go' | 'rest'; t: number; aim: number; reach: number; landed: boolean; again: number;
  cool: number; hop: number; look: number; gape: number;
}

export function makeFoe(f: Fighter, kind: FoeKind, gem: number, x: number, y: number, r: number, color: number, hp: number, bite: number): Foe {
  return {
    f, kind, gem, x, y, hx: x, hy: y, r, color, up: true, left: 1, shown: 1, hp, max: hp, hitAt: -999, shake: 0, awake: gem < 0 && kind !== 'gem', woke: 0, calm: 0, bite,
    act: 'idle', phase: 'rest', t: 0, aim: Math.PI / 2, reach: 0, landed: false, again: 0, cool: 900 + Math.random() * 900, hop: Math.random() * 6, look: Math.PI / 2, gape: 0,
  };
}

interface Fall { x: number; y: number; r: number; t: number; dmg: number; hit: boolean; spin: number }
interface Bolt { x: number; y: number; vx: number; vy: number; life: number; dmg: number; c: number }

export interface FoeWorld {
  readonly player: Fighter;
  shake(ms: number, k: number): void;
  chip(x: number, y: number, c: number, n: number): void;
}

const FALL_MS = 950;
/** Walk speed, how close it wants to be to lunge, how long it winds up, and what the lunge costs you. */
const WALKER = {
  mimic: { speed: 84, near: 130, wind: 520, dmg: 32 },
  crawler: { speed: 128, near: 92, wind: 360, dmg: 15 },
  elder: { speed: 52, near: 158, wind: 640, dmg: 48 },
} as const;

const SLOWS = ['bindSlowMult', 'magnetSlowMult', 'tempestSlowMult', 'dreamSlowMult', 'snowSlowMult', 'leatherSlowMult', 'obsidianSlowMult', 'duneSlowMult', 'authoritySlowMult', 'gooSlowMult', 'amberSlowMult', 'corrosionSlowMult', 'eclipseSlowMult', 'copperSlowMult', 'voidSlowMult', 'atomSlowMult', 'timeSlowMult', 'gravitySlowMult', 'depthsSlowMult', 'fearSlowMult', 'shadowSlowMult', 'mathSlowMult', 'magmaSlowMult', 'codeSlowMult', 'mercurySlowMult', 'adrenalineSlowMult', 'alkalineSlowMult', 'forsakeSlowMult', 'paintSlowMult', 'voltSlowMult', 'mythSlowMult', 'immortalitySlowMult'] as const;
/** What the player's kit has done to a body's legs. Floored, so nothing can be parked for good. */
export const slowOf = (f: Fighter): number => Math.max(0.2, SLOWS.reduce((m, k) => m * f[k], 1));

export class MineFoes {
  private falls: Fall[] = [];
  private bolts: Bolt[] = [];

  constructor(private w: FoeWorld) {}

  clear(): void { this.falls = []; this.bolts = []; }

  private hurt(n: number): void {
    const p = this.w.player;
    if (p.hp > 0) p.takeDamage(Math.round(n));
  }

  /** One creature's turn. */
  think(o: Foe, ms: number, time: number, slow: number): void {
    const p = this.w.player, dt = ms / 1000;
    if (!o.awake) {
      // Back to where it was found, and still.
      o.x += (o.hx - o.x) * Math.min(1, dt * 5); o.y += (o.hy - o.y) * Math.min(1, dt * 5);
      o.woke = 0; o.act = 'idle'; o.gape *= 0.8;
      return;
    }
    if (o.kind === 'gem' || o.kind === 'rock') return;
    const { f } = o;
    if (time < f.frozenUntil || time < f.earthStunnedUntil || Date.now() < f.stunnedUntil) return;
    o.woke += ms;
    // Springing up: a moment to get clear of it.
    if (o.woke < 650 || p.hp <= 0) return;
    const dx = p.x - o.x, dy = p.y - o.y, d = Math.hypot(dx, dy) || 1, raged = o.kind === 'elder' && o.left < 0.5;
    if (o.act !== 'idle') { this.act(o, ms, raged); return; }
    o.look = Math.atan2(dy, dx);
    o.gape += (0.25 - o.gape) * 0.1;
    o.cool -= ms;
    if (o.kind !== 'spitter') {
      const s = WALKER[o.kind], v = s.speed * slow * (raged ? 1.35 : 1);
      if (d > o.r + 26) { o.x += (dx / d) * v * dt; o.y += (dy / d) * v * dt; o.hop += dt * (o.kind === 'crawler' ? 13 : 8) * slow; }
    }
    if (o.cool > 0) return;
    if (o.kind === 'elder') {
      if (d < WALKER.elder.near && Math.random() < 0.6) this.start(o, 'lunge', WALKER.elder.wind);
      else if (Math.random() < 0.55) { o.again = raged ? 1 : 0; this.start(o, 'snip', 760); }
      else this.start(o, 'slam', 800);
    } else if (o.kind === 'spitter') this.start(o, 'spit', 600);
    else if (d < WALKER[o.kind].near + o.r * 0.4) this.start(o, 'lunge', WALKER[o.kind].wind);
    else if (o.kind === 'mimic' && d < 380 && Math.random() < 0.012) this.start(o, 'spit', 620);
  }

  private start(o: Foe, act: Act, wind: number): void {
    const p = this.w.player;
    o.act = act; o.phase = 'wind'; o.t = wind; o.landed = false; o.reach = 0;
    o.aim = o.look = Math.atan2(p.y - o.y, p.x - o.x);
    if (o.kind === 'elder') Sfx.playAt(act === 'slam' ? 'roar' : 'claw', o.x);
  }

  private rest(o: Foe, ms: number, cool: number): void { o.phase = 'rest'; o.t = ms; o.cool = cool; }

  private act(o: Foe, ms: number, raged: boolean): void {
    const p = this.w.player, dt = ms / 1000, c = Math.cos(o.aim), s = Math.sin(o.aim);
    o.t -= ms;
    if (o.phase === 'rest') { o.gape *= 0.86; o.reach *= 0.8; if (o.t <= 0) { o.act = 'idle'; o.reach = 0; } return; }
    if (o.phase === 'wind') {
      o.gape = Math.min(1, o.gape + dt * 2.6);
      if (o.t > 0) return;
      o.phase = 'go';
      if (o.act === 'lunge') { o.t = 230; Sfx.playAt('dash', o.x); }
      else if (o.act === 'snip') { o.t = 190; Sfx.playAt('trap-snap', o.x); }
      else if (o.act === 'spit') {
        const n = o.kind === 'spitter' ? 3 : 1 + Math.round(o.bite);
        for (let i = 0; i < n; i++) { const a = o.aim + (i - (n - 1) / 2) * 0.24; this.bolts.push({ x: o.x + Math.cos(a) * o.r * 0.7, y: o.y + Math.sin(a) * o.r * 0.7, vx: Math.cos(a) * 250, vy: Math.sin(a) * 250, life: 2.6, dmg: 13 * o.bite, c: o.color }); }
        Sfx.playAt('ice-shard', o.x);
        this.rest(o, 420, o.kind === 'spitter' ? 1500 : 1300);
      } else {
        this.w.shake(420, 0.011);
        Sfx.playAt('quake', o.x);
        // Two for where you are and where you are heading, the rest anywhere near.
        const v = (p.body as Phaser.Physics.Arcade.Body).velocity, n = raged ? 12 : 8;
        for (let i = 0; i < n; i++) {
          const x = i === 0 ? p.x : i === 1 ? p.x + v.x * 0.6 : p.x + (Math.random() - 0.5) * 620, y = i === 0 ? p.y : i === 1 ? p.y + v.y * 0.6 : p.y + (Math.random() - 0.5) * 420;
          this.falls.push({ x: Math.min(910, Math.max(50, x)), y: Math.min(580, Math.max(60, y)), r: 36 + Math.random() * 12, t: -i * 70, dmg: 36 * o.bite, hit: false, spin: Math.random() * 6 });
        }
        this.rest(o, 700, raged ? 900 : 1500);
      }
      return;
    }
    // Going.
    if (o.act === 'lunge') {
      const v = o.kind === 'elder' ? 640 : 560;
      o.x += c * v * dt; o.y += s * v * dt; o.gape = 0.3;
      if (!o.landed && Math.hypot(p.x - o.x, p.y - o.y) < o.r + 18) { o.landed = true; this.hurt(WALKER[o.kind as keyof typeof WALKER].dmg * o.bite); Sfx.playAt('trap-snap', o.x); this.w.shake(110, 0.005); }
      if (o.t <= 0) this.rest(o, o.kind === 'crawler' ? 420 : 640, o.kind === 'crawler' ? 500 : raged ? 700 : 1000);
      return;
    }
    // A pincer thrown out along the line it showed you, shut at the end of it.
    o.reach = SNIP * Math.min(1, 1 - o.t / 190);
    const along = (p.x - o.x) * c + (p.y - o.y) * s, off = Math.abs(-(p.x - o.x) * s + (p.y - o.y) * c);
    if (!o.landed && along > 0 && along < o.reach + 26 && off < 30) { o.landed = true; this.hurt(54 * o.bite); this.w.shake(140, 0.007); }
    if (o.t <= 0) {
      if (o.again > 0) { o.again--; this.start(o, 'snip', 430); } else this.rest(o, 480, raged ? 800 : 1300);
    }
  }

  /** Falling rocks and shards in the air. */
  update(ms: number): void {
    const p = this.w.player, dt = ms / 1000;
    for (const f of this.falls) {
      f.t += ms;
      if (f.hit || f.t < FALL_MS) continue;
      f.hit = true;
      this.w.chip(f.x, f.y, 0x8a80a0, 7);
      Sfx.playAt('rock-throw', f.x);
      if (Math.hypot(p.x - f.x, p.y - f.y) < f.r + 8) this.hurt(f.dmg);
    }
    this.falls = this.falls.filter((f) => f.t < FALL_MS + 260);
    for (const b of this.bolts) {
      b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
      if (!p.projectilePhase && Math.hypot(p.x - b.x, p.y - b.y) < 21) { b.life = 0; this.hurt(b.dmg); this.w.chip(b.x, b.y, b.c, 4); }
      else if (b.x < 34 || b.x > 926 || b.y < 34 || b.y > 606) b.life = 0;
    }
    this.bolts = this.bolts.filter((b) => b.life > 0);
  }

  // ── Drawing ──────────────────────────────────────────────────────────

  /** Warnings, flat on the floor. */
  drawGround(g: G, foes: Foe[]): void {
    for (const f of this.falls) if (f.t > 0 && !f.hit) { const k = f.t / FALL_MS; g.fillStyle(0x000000, 0.18 + k * 0.34); g.fillEllipse(f.x, f.y, f.r * 2 * (0.4 + k * 0.6), f.r * 1.4 * (0.4 + k * 0.6)); g.lineStyle(2.5, 0xff5a4a, 0.4 + k * 0.5); g.strokeEllipse(f.x, f.y, f.r * 2, f.r * 1.4); }
    for (const o of foes) {
      if (!o.up || !o.awake || o.phase !== 'wind' || (o.act !== 'lunge' && o.act !== 'snip')) continue;
      const snip = o.act === 'snip', len = snip ? SNIP + 26 : (o.kind === 'elder' ? 640 : 560) * 0.23 + o.r, w = snip ? 30 : o.r * 0.8, c = Math.cos(o.aim), s = Math.sin(o.aim), k = 1 - Math.max(0, o.t) / (snip ? 760 : 640);
      const strip = (l: number, a: number): void => { g.fillStyle(0xff4a5a, a); g.fillPoints([{ x: o.x - s * w, y: o.y + c * w }, { x: o.x + c * l - s * w, y: o.y + s * l + c * w }, { x: o.x + c * l + s * w, y: o.y + s * l - c * w }, { x: o.x + s * w, y: o.y - c * w }] as Phaser.Math.Vector2[], true, true); };
      strip(len, 0.13); strip(len * Math.max(0, k), 0.16);
    }
  }

  drawAir(g: G): void {
    for (const f of this.falls) {
      if (f.t <= 0) continue;
      const k = f.t / FALL_MS;
      if (f.hit) { const q = (f.t - FALL_MS) / 260; g.lineStyle(4 * (1 - q) + 1, 0xd8cce8, 1 - q); g.strokeEllipse(f.x, f.y, f.r * (2 + q), f.r * (1.4 + q * 0.7)); continue; }
      if (k < 0.45) continue;
      const q = (k - 0.45) / 0.55, y = f.y - (1 - q * q) * 460, r = f.r * 0.72, a = f.spin + k * 4, pts = (m: number, ox = 0): Phaser.Math.Vector2[] => Array.from({ length: 7 }, (_, i) => { const t = a + (i / 7) * Math.PI * 2, w = m * (i % 2 ? 0.84 : 1.05); return { x: f.x + ox + Math.cos(t) * r * w, y: y + ox + Math.sin(t) * r * w } as Phaser.Math.Vector2; });
      g.fillStyle(0x1c1626, 1); g.fillPoints(pts(1.12), true, true); g.fillStyle(0x6c6284, 1); g.fillPoints(pts(1), true, true); g.fillStyle(0x978bb2, 1); g.fillPoints(pts(0.55, -r * 0.16), true, true);
    }
    for (const b of this.bolts) {
      const v = Math.hypot(b.vx, b.vy), c = b.vx / v, s = b.vy / v, P = (l: number, w: number): Phaser.Math.Vector2 => ({ x: b.x + c * l - s * w, y: b.y + s * l + c * w }) as Phaser.Math.Vector2;
      g.fillStyle(b.c, 0.25); g.fillCircle(b.x, b.y, 13); g.fillStyle(mix(b.c, 0x0a0616, 0.5), 1); g.fillPoints([P(15, 0), P(-3, 6.5), P(-12, 0), P(-3, -6.5)], true, true); g.fillStyle(mix(b.c, 0xffffff, 0.5), 1); g.fillPoints([P(12, 0), P(-3, 4), P(-8, 0)], true, true);
    }
  }

  /** Anything with teeth. Asleep, a mimic is a crystal, but for the odd breath. */
  draw(g: G, o: Foe, time: number): void {
    const jx = Math.sin(time / 22) * o.shake * 3;
    if (!o.awake) {
      const b = (time / 5200 + o.hx * 0.013) % 1, breath = b < 0.09 ? Math.sin((b / 0.09) * Math.PI) : 0;
      drawGem(g, o.x + jx, o.y - breath * 1.6, o.r * (1 + breath * 0.035), o.color, o.shown, o.gem, time, { ornate: o.kind === 'elder' });
      return;
    }
    if (o.kind === 'crawler') { this.drawCrawler(g, o, jx); return; }
    if (o.kind === 'spitter') { this.drawSpitter(g, o, time, jx); return; }
    // A crab: the crystal it played at is its shell, and everything else was folded up underneath.
    const elder = o.kind === 'elder', r = o.r, spring = Math.min(1, o.woke / 420), pop = Math.sin(spring * Math.PI) * r * 0.55, bob = Math.sin(o.hop * 2) * r * 0.035;
    const x = o.x + jx, y = o.y - pop - bob, side = Math.cos(o.look), meat = mix(o.color, elder ? 0x3a0f52 : 0x35204e, 0.38), by = y + r * 0.44, bw = r * 1.08 * (0.6 + spring * 0.4), bh = r * 0.52;
    g.fillStyle(0x000000, 0.42); g.fillEllipse(o.x, o.y + r * 0.9, r * 2.9, r * 0.6);
    // Four legs a side, each two joints and a foot, going in turn.
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
      const step = Math.sin(o.hop * 1.6 + i * 1.7 + (s > 0 ? 0.9 : 0)), up = Math.max(0, step) * r * 0.16, out = (0.62 + i * 0.06 + spring * 0.62) * r - Math.abs(i - 1.5) * r * 0.1, fy = o.y + r * (0.46 + i * 0.17) - pop * 0.6 - up, fx = x + s * (out + step * r * 0.05);
      drawCritterBall(g, x + s * bw * 0.72, by + (i - 1) * r * 0.1, r * 0.17, meat, 1); drawCritterBall(g, (x + s * bw * 0.72 + fx) / 2 + s * r * 0.1, Math.min(by, fy) - r * 0.1 - up * 0.4, r * 0.15, meat, 1); drawCritterBall(g, fx, fy, r * 0.125, mix(meat, 0x0c0418, 0.25), 1);
    }
    drawGem(g, x, y - r * 0.24, r * 0.98, o.color, o.shown, Math.max(0, o.gem), time, { ornate: elder, alive: true });
    // The body, under the front lip of the shell.
    g.fillStyle(mix(meat, 0x08020f, 0.6), 1); g.fillEllipse(x, by, bw * 2, bh * 2); g.fillStyle(meat, 1); g.fillEllipse(x, by - r * 0.03, bw * 1.88, bh * 1.78); g.fillStyle(mix(meat, 0xffffff, 0.16), 1); g.fillEllipse(x, by - r * 0.12, bw * 1.6, bh * 1.2); g.fillStyle(mix(meat, 0xffffff, 0.34), 0.7); g.fillEllipse(x - bw * 0.1, by - bh * 0.62, bw * 1.1, bh * 0.26);
    if (elder) for (let i = -3; i <= 3; i++) { const q = i / 3.4; g.fillStyle(0xd9a441, 1); g.fillCircle(x + q * bw * 0.9, by - Math.sqrt(1 - q * q) * bh * 0.82, r * 0.06); }
    // Teeth.
    const fx = x + side * r * 0.14, my = by + r * 0.12, mw = r * (0.5 + o.gape * 0.14), mh = r * (0.1 + o.gape * 0.27), n = elder ? 7 : 5;
    g.fillStyle(0x0c0414, 1); g.fillEllipse(fx, my, mw * 2, mh * 2); g.fillStyle(0x8a1f5c, 1); g.fillEllipse(fx, my + mh * 0.45, mw * 1.1, mh * 0.8);
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n * 2 - 1, tx = fx + u * mw * 0.86, e = Math.sqrt(1 - u * u * 0.8), tw = mw / n * 0.8, th = Math.min(mh * 0.85, r * 0.2);
      g.fillStyle(elder ? 0xffe6b0 : 0xf4f0ff, 1); g.fillTriangle(tx - tw, my - mh * e, tx + tw, my - mh * e, tx, my - mh * e + th); g.fillTriangle(tx - tw, my + mh * e, tx + tw, my + mh * e, tx, my + mh * e - th);
    }
    // Eyes up on stalks, in front of the shell.
    const ca = Math.cos(o.look), sa = Math.sin(o.look), raged = elder && o.left < 0.5;
    for (const s of [-1, 1]) {
      const ex = x + s * r * 0.34 + ca * r * 0.1, ey = by - bh - r * 0.2 * spring + Math.sin(time / 260 + s) * r * 0.02, q = r * 0.175;
      g.lineStyle(r * 0.13, mix(meat, 0x08020f, 0.45), 1); g.lineBetween(x + s * r * 0.27, by - bh * 0.6, ex, ey); g.lineStyle(r * 0.07, mix(meat, 0xffffff, 0.16), 1); g.lineBetween(x + s * r * 0.27, by - bh * 0.6, ex, ey);
      g.fillStyle(mix(meat, 0x08020f, 0.45), 1); g.fillCircle(ex, ey, q * 1.2); g.fillStyle(raged ? 0xffc2f0 : 0xffffff, 1); g.fillCircle(ex, ey, q); g.fillStyle(raged ? 0xe0209a : 0x16121e, 1); g.fillCircle(ex + ca * q * 0.36, ey + sa * q * 0.34, q * 0.58); g.fillStyle(0xffffff, 0.95); g.fillCircle(ex + ca * q * 0.36 - q * 0.22, ey - q * 0.26, q * 0.2);
      g.lineStyle(r * 0.075, elder ? 0xd9a441 : mix(meat, 0x08020f, 0.7), 1); g.lineBetween(ex + s * q * 1.15, ey - q * 1.25, ex - s * q * 0.95, ey - q * 0.5);
    }
    this.drawClaws(g, o, x, by, meat, spring);
  }

  /** Two claws held up in front. The one on your side goes out along the line of a snip; both reach on a lunge. */
  private drawClaws(g: G, o: Foe, x: number, y: number, meat: number, spring: number): void {
    const r = o.r, c = Math.cos(o.aim), s = Math.sin(o.aim), elder = o.kind === 'elder', going = o.act !== 'idle' && o.phase !== 'rest';
    for (const k of [-1, 1]) {
      const lead = o.act === 'snip' && k === (c >= 0 ? 1 : -1), bx = x + k * r * 0.92, by = y - r * 0.02, idle = Math.sin(o.hop * 0.8 + k * 1.4) * r * 0.06, grab = o.act === 'lunge' && going ? r * 0.34 : 0;
      const px = lead ? o.x + c * (r + 26 + o.reach) : bx + k * r * 0.42 * spring + c * grab, py = lead ? o.y + s * (r + 26 + o.reach) : by - r * 0.36 * spring + idle + s * grab;
      const a = lead ? o.aim : grab ? o.aim + k * 0.3 : -Math.PI / 2 - k * 0.3;
      const n = lead ? 8 : 3;
      for (let i = 0; i < n; i++) { const q = i / n; drawCritterBall(g, bx + (px - bx) * q, by + (py - by) * q, r * 0.15, meat, 1); }
      const open = lead ? (o.phase === 'wind' ? 0.6 : o.reach > SNIP * 0.8 || o.phase === 'rest' ? 0.05 : 0.5) : o.phase === 'wind' && grab ? 0.62 : 0.24 + Math.max(0, Math.sin(o.hop * 0.9 + k)) * 0.16, L = r * (elder ? 0.86 : 0.78);
      drawCritterBall(g, px, py, r * 0.25, meat, 1);
      // The thick finger and the thin one, tipped with crystal.
      for (const j of [-1, 1]) {
        const q = a + j * open, f = j === k ? 1 : 0.68, P = (l: number, w: number): Phaser.Math.Vector2 => ({ x: px + Math.cos(q) * l * L - Math.sin(q) * w * j * L, y: py + Math.sin(q) * l * L + Math.cos(q) * w * j * L }) as Phaser.Math.Vector2;
        g.fillStyle(mix(meat, 0x08020f, 0.6), 1); g.fillPoints([P(-0.1, -0.05), P(0.12, 0.4 * f), P(0.5, 0.44 * f), P(1.04, 0.02), P(0.5, -0.05)], true, true);
        g.fillStyle(mix(meat, 0xffffff, 0.14), 1); g.fillPoints([P(0, 0), P(0.16, 0.32 * f), P(0.5, 0.35 * f), P(0.7, 0.22 * f), P(0.62, 0)], true, true);
        g.fillStyle(mix(o.color, 0xffffff, 0.42), 1); g.fillPoints([P(0.62, 0), P(0.6, 0.29 * f), P(0.97, 0.03)], true, true);
        g.fillStyle(0xf4f0ff, 0.9); for (const t of [0.26, 0.46]) g.fillPoints([P(t, 0), P(t + 0.14, 0), P(t + 0.07, -0.1)], true, true);
      }
      if (elder) { g.fillStyle(0xd9a441, 1); g.fillCircle(px, py, r * 0.13); g.fillStyle(0xffe08a, 1); g.fillCircle(px - r * 0.03, py - r * 0.03, r * 0.06); }
    }
  }

  private drawCrawler(g: G, o: Foe, jx: number): void {
    const { r } = o, x = o.x + jx, y = o.y - Math.abs(Math.sin(o.hop)) * 3, side = Math.cos(o.look), limb = mix(o.color, 0x140a20, 0.45);
    g.fillStyle(0x000000, 0.38); g.fillEllipse(o.x, o.y + r * 0.9, r * 2.3, r * 0.6);
    for (const s of [-1, 1]) for (const k of [0, 1]) drawCritterBall(g, x + s * r * (0.5 + k * 0.34), o.y + r * (0.8 - k * 0.12) - Math.max(0, Math.sin(o.hop + k * 2 + s)) * 4, r * 0.24, limb, 1);
    // A back full of crystal.
    for (const [dx, h] of [[-0.55, 0.7], [0.5, 0.75], [-0.08, 1.05]]) { const bx = x + dx * r - side * r * 0.2, by = y - r * 0.45; g.fillStyle(mix(o.color, 0x0c0618, 0.3), 1); g.fillTriangle(bx - r * 0.24, by, bx + r * 0.24, by, bx + dx * r * 0.3, by - h * r); g.fillStyle(mix(o.color, 0xffffff, 0.5), 1); g.fillTriangle(bx - r * 0.24, by, bx, by, bx + dx * r * 0.3, by - h * r); }
    drawCritterOrb(g, x, y, r, mix(o.color, 0x3a2c50, 0.45), 1);
    drawCritterEyes(g, x, y, r, o.look, 1, { brow: 1 });
    const mx = x + side * r * 0.3, my = y + r * 0.46; g.fillStyle(0x12081a, 1); g.fillEllipse(mx, my, r * 0.9, r * (0.2 + o.gape * 0.5)); g.fillStyle(0xf4f0ff, 1); for (const s of [-1, 1]) g.fillTriangle(mx + s * r * 0.26 - 3, my - r * 0.12, mx + s * r * 0.26 + 3, my - r * 0.12, mx + s * r * 0.26, my + r * 0.16);
  }

  private drawSpitter(g: G, o: Foe, time: number, jx: number): void {
    const { r } = o, x = o.x + jx, y = o.y - r * 0.34 + Math.sin(time / 420 + o.hx) * 2, c = Math.cos(o.look), s = Math.sin(o.look);
    g.fillStyle(0x000000, 0.4); g.fillEllipse(o.x, o.y + r * 0.78, r * 2.5, r * 0.7);
    for (let i = 0; i < 7; i++) { const a = Math.PI * (0.02 + i / 6 * 0.96), bx = x + Math.cos(a) * r * 0.9, by = o.y + r * 0.6, l = r * (0.7 + (i % 2) * 0.35); g.fillStyle(mix(o.color, 0x0c0618, 0.35), 1); g.fillTriangle(bx - r * 0.2, by, bx + r * 0.2, by, bx + Math.cos(a) * r * 0.45, by - l); g.fillStyle(mix(o.color, 0xffffff, 0.35), 1); g.fillTriangle(bx - r * 0.2, by, bx, by, bx + Math.cos(a) * r * 0.45, by - l); }
    drawCritterOrb(g, x, y, r * 0.86, mix(o.color, 0x40305a, 0.3), 1);
    drawCritterEyes(g, x, y - r * 0.2, r * 0.8, o.look, 1, { squint: o.gape * 0.6, brow: 0.6 });
    const mx = x + c * r * 0.5, my = y + r * 0.26 + s * r * 0.2, m = r * (0.24 + o.gape * 0.2); drawCritterBall(g, mx, my, m, o.color, 1); g.fillStyle(0x12081a, 1); g.fillCircle(mx + c * 2, my + s * 2, m * 0.6); if (o.gape > 0.5) { g.fillStyle(mix(o.color, 0xffffff, 0.6), o.gape); g.fillCircle(mx + c * 2, my + s * 2, m * 0.36); }
  }
}

const SNIP = 330;
