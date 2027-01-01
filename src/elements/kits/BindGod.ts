import Phaser from 'phaser';
import { Fighter, splashOf } from '../../entities/Fighter';
import { Sfx } from '../../audio';
import { TAU } from './ElementVisuals';
import { BND, BindColorFn, BindFx, chainRun, cosmicVeil, eyeGlyph, jitter } from './BindVisuals';
import { RITE } from './BindRiteVisuals';

/**
 * The Bound God, awake (Bind's mastery at full faith): a chained giant over the top of the arena with four attacks,
 * each one marked on the floor before it lands. The owner's machine picks and lands them; online the other one draws
 * them from the kit's snapshot (`wire` / `hear`).
 */

type Owner = 'player' | 'npc';
type G = Phaser.GameObjects.Graphics;

export const GOD_MS = 18_000;
const KINDS = ['spear', 'fist', 'gaze', 'halo'] as const;
type Kind = typeof KINDS[number];
/** `every`: between two of a kind. `tell`: how long it is marked. `show`: how long it is drawn once it has landed. */
const PLAY: Record<Kind, { every: number; tell: number; show: number; first: number }> = {
  spear: { every: 2300, tell: 750, show: 380, first: 1500 },
  fist: { every: 3500, tell: 900, show: 420, first: 2300 },
  gaze: { every: 6200, tell: 600, show: 1900, first: 4200 },
  halo: { every: 7400, tell: 800, show: 520, first: 5600 },
};
const SPEAR_DMG = 14, SPEAR_HALF = 15, FIST_DMG = 30, FIST_R = 95;
const GAZE_DMG = 5, GAZE_TICK = 200, GAZE_R = 34, GAZE_SPEED = 135, HALO_DMG = 18, HALO_R = 150;

interface Attack { id: number; kind: Kind; x: number; y: number; ang: number; landsAt: number; tickAt: number; landed: boolean; hit: Set<Fighter> }
interface Seat { until: number; attacks: Attack[]; next: Record<Kind, number>; hand: { x: number; y: number }[] }
const seat = (): Seat => ({ until: 0, attacks: [], next: { spear: 0, fist: 0, gaze: 0, halo: 0 }, hand: [] });

export interface GodHost {
  readonly scene: Phaser.Scene;
  readonly now: number;
  readonly bounds: Phaser.Geom.Rectangle;
  simulates(owner: Owner): boolean;
  targetsOf(owner: Owner): Fighter[];
  fighter(owner: Owner): Fighter;
  bodyR(f: Fighter): number;
  hurt(owner: Owner, t: Fighter, dmg: number, x: number, y: number, dot?: boolean): void;
  fx(owner: Owner): BindFx;
}

export class BindGod {
  private seats: Record<Owner, Seat> = { player: seat(), npc: seat() };
  private seq = 1;

  constructor(private readonly host: GodHost) {}

  reset(): void { this.seats = { player: seat(), npc: seat() }; }
  awake(owner: Owner): boolean { return this.host.now < this.seats[owner].until; }
  /** 0…1 of its time left. */
  left(owner: Owner): number { return Phaser.Math.Clamp((this.seats[owner].until - this.host.now) / GOD_MS, 0, 1); }

  rise(owner: Owner, ms = GOD_MS): void {
    const s = this.seats[owner], { now, scene, bounds } = this.host;
    this.seats[owner] = { ...s, until: now + ms, attacks: [] };
    for (const k of KINDS) this.seats[owner].next[k] = now + PLAY[k].first;
    this.host.fx(owner).wrath(bounds.centerX, bounds.top + 40);
    scene.cameras.main.shake(900, 0.009);
    scene.cameras.main.flash(300, 90, 40, 140);
    Sfx.playAt('judgement', bounds.centerX, { rate: 0.55, volume: 1 });
    Sfx.playAt('ghost-wail', bounds.centerX, { rate: 0.4, volume: 1 });
  }

  update(owner: Owner, dt: number): void {
    const s = this.seats[owner], h = this.host, now = h.now;
    if (this.awake(owner) && h.simulates(owner)) {
      const foes = h.targetsOf(owner);
      for (const k of KINDS) {
        if (now < s.next[k] || !foes.length || s.until - now < PLAY[k].tell) continue;
        s.next[k] = now + PLAY[k].every;
        const t = foes[Math.floor(Math.random() * foes.length)], v = (t.body as Phaser.Physics.Arcade.Body | null)?.velocity;
        // A little ahead of whoever is running.
        const x = Phaser.Math.Clamp(t.x + (v?.x ?? 0) * 0.25, h.bounds.left + 20, h.bounds.right - 20), y = Phaser.Math.Clamp(t.y + (v?.y ?? 0) * 0.25, h.bounds.top + 20, h.bounds.bottom - 20);
        const a0 = Math.random() * Math.PI;
        for (let i = 0; i < (k === 'spear' ? 3 : 1); i++) this.add(owner, this.seq++, k, x, y, a0 + i * Math.PI / 3, PLAY[k].tell + i * 130);
      }
    }
    for (const a of s.attacks) {
      if (now < a.landsAt) continue;
      if (!a.landed) { a.landed = true; this.land(owner, a); }
      if (a.kind === 'gaze') this.stare(owner, a, dt);
      else if (a.kind === 'halo') this.close(owner, a);
    }
    s.attacks = s.attacks.filter((a) => now < a.landsAt + PLAY[a.kind].show);
  }

  private add(owner: Owner, id: number, kind: Kind, x: number, y: number, ang: number, tell: number): void {
    this.seats[owner].attacks.push({ id, kind, x, y, ang, landsAt: this.host.now + tell, tickAt: 0, landed: false, hit: new Set() });
    if (kind !== 'spear') Sfx.playAt('beam-charge', x, { rate: kind === 'fist' ? 0.5 : 0.8, volume: 0.5 });
  }

  private land(owner: Owner, a: Attack): void {
    const h = this.host, fx = h.fx(owner);
    if (a.kind === 'spear') {
      Sfx.playAt('chain', a.x, { rate: 0.7, volume: 0.8 });
      const c = Math.cos(a.ang), s = Math.sin(a.ang);
      for (const t of h.targetsOf(owner)) if (Math.abs((t.x - a.x) * -s + (t.y - a.y) * c) <= SPEAR_HALF + h.bodyR(t)) h.hurt(owner, t, SPEAR_DMG, t.x, t.y);
    } else if (a.kind === 'fist') {
      const r = splashOf(h.fighter(owner), FIST_R);
      fx.darkBlast(a.x, a.y, r);
      h.scene.cameras.main.shake(240, 0.01);
      Sfx.playAt('black-hole', a.x, { rate: 0.8, volume: 0.9 });
      for (const t of h.targetsOf(owner)) if (Math.hypot(t.x - a.x, t.y - a.y) <= r + h.bodyR(t) * 0.5) h.hurt(owner, t, FIST_DMG, a.x, a.y);
    } else Sfx.playAt('beam-fire', a.x, { rate: a.kind === 'gaze' ? 0.6 : 1.3, volume: 0.7 });
  }

  /** The gaze burns the floor where it looks, and follows whoever is nearest. */
  private stare(owner: Owner, a: Attack, dt: number): void {
    const h = this.host, foes = h.targetsOf(owner);
    let best: Fighter | null = null, bd = Infinity;
    for (const t of foes) { const d = Math.hypot(t.x - a.x, t.y - a.y); if (d < bd) { bd = d; best = t; } }
    if (best && bd > 2) { const k = Math.min(1, GAZE_SPEED * dt / bd); a.x += (best.x - a.x) * k; a.y += (best.y - a.y) * k; }
    if (h.now < a.tickAt) return;
    a.tickAt = h.now + GAZE_TICK;
    for (const t of foes) if (Math.hypot(t.x - a.x, t.y - a.y) <= GAZE_R + h.bodyR(t) * 0.6) h.hurt(owner, t, GAZE_DMG, a.x, a.y, true);
  }

  private haloR(a: Attack): number { return HALO_R * (1 - Phaser.Math.Clamp((this.host.now - a.landsAt) / PLAY.halo.show, 0, 1)); }

  /** The ring of spikes shuts. Whoever is still inside when it passes them is cut once. */
  private close(owner: Owner, a: Attack): void {
    const r = this.haloR(a);
    for (const t of this.host.targetsOf(owner)) {
      if (a.hit.has(t)) continue;
      const d = Math.hypot(t.x - a.x, t.y - a.y);
      if (d > HALO_R || d < r - this.host.bodyR(t)) continue;
      a.hit.add(t);
      this.host.hurt(owner, t, HALO_DMG, a.x, a.y);
    }
  }

  // ── Online ─────────────────────────────────────────────────────────────────

  wire(owner: Owner): number[][] | 0 {
    if (!this.awake(owner)) return 0;
    const s = this.seats[owner], now = this.host.now;
    return [[Math.round(s.until - now)], ...s.attacks.filter((a) => !a.landed).map((a) => [a.id, KINDS.indexOf(a.kind), Math.round(a.x), Math.round(a.y), Math.round(a.ang * 100), Math.round(a.landsAt - now)])];
  }

  hear(owner: Owner, msg: number[][] | 0, at: (x: number) => number, flip: boolean): void {
    const s = this.seats[owner];
    if (!msg) { s.until = Math.min(s.until, this.host.now); return; }
    if (!this.awake(owner)) this.rise(owner, msg[0][0]);
    s.until = this.host.now + msg[0][0];
    for (const [id, k, x, y, ang, ms] of msg.slice(1)) if (KINDS[k] && !s.attacks.some((a) => a.id === id)) this.add(owner, id, KINDS[k], at(x), y, flip ? Math.PI - ang / 100 : ang / 100, ms);
  }

  // ── Drawing ────────────────────────────────────────────────────────────────

  /** `back` is under the fighters, `front` over them. */
  draw(owner: Owner, back: G, front: G, col: BindColorFn, t: number): void {
    const s = this.seats[owner], h = this.host, now = h.now, b = h.bounds;
    for (const a of s.attacks) this.drawAttack(back, front, col, a, t);
    if (!this.awake(owner)) return;
    const a = Phaser.Math.Clamp(Math.min((s.until - now) / 700, (now - (s.until - GOD_MS)) / 900), 0, 1), rise = (1 - a) * -220;
    const cx = b.centerX + Math.sin(t * 0.5) * 16, cy = b.top + 152 + rise + Math.sin(t * 0.9) * 5;
    cosmicVeil(back, col, cx, cy - 20, 500, 230, 0.95 * a, t);
    // Its own chains, bolted to the corners of the sky. Two of the four have snapped.
    for (const [x, snap] of [[b.left + 20, 0], [b.left + 170, 1], [b.right - 170, 1], [b.right - 20, 0]] as const) {
      const sx = cx + Math.sign(x - cx) * 95;
      if (snap) chainRun(back, col, x, b.top, x + Math.sin(t * 1.4 + x) * 22, b.top + 82, a, 0.6, t, x); else chainRun(back, col, x, b.top, sx, cy + 20, a, 0.45, t, x);
    }
    // Shoulders and chest: a hole in the shape of a giant, with stars in it.
    const P = (x: number, y: number): Phaser.Math.Vector2 => new Phaser.Math.Vector2(cx + x, cy + y);
    const torso = [P(-34, -34), P(-128, 4), P(-150, 52), P(-92, 72), P(-60, 116), P(0, 132), P(60, 116), P(92, 72), P(150, 52), P(128, 4), P(34, -34)];
    back.fillStyle(col(BND.void), 0.86 * a); back.fillPoints(torso, true);
    back.lineStyle(3, col(BND.cosmicLit), 0.75 * a); back.strokePoints(torso, true);
    for (let i = 0; i < 34; i++) {
      const px = (jitter(3, i) - 0.5) * 210, py = 4 + jitter(5, i) * 92 * (1 - Math.abs(px) / 170), tw = 0.35 + 0.65 * Math.abs(Math.sin(t * (1 + jitter(7, i) * 2) + i));
      back.fillStyle(col(i % 4 ? BND.aether : BND.goldLit), tw * a); back.fillCircle(cx + px, cy + py, 0.8 + jitter(8, i) * 1.3);
    }
    // A gold collar, chain links as big as shields.
    for (let i = -4; i <= 4; i++) {
      const x = cx + i * 22, y = cy + 40 - Math.abs(i) * 6;
      back.lineStyle(7, col(BND.goldDeep), a); back.strokeEllipse(x, y, 25, 15); back.lineStyle(3.4, col(BND.gold), a); back.strokeEllipse(x, y, 25, 15);
    }
    // The halo, broken, turning behind the head.
    for (let i = 0; i < 16; i++) {
      if (i === 5 || i === 6) continue;
      const p = i / 16 * TAU + t * 0.22, r = 62, len = i % 2 ? 20 : 34;
      const x = cx + Math.cos(p) * r, y = cy - 26 + Math.sin(p) * r * 0.8, ox = Math.cos(p), oy = Math.sin(p) * 0.8;
      back.fillStyle(col(i % 2 ? BND.gold : BND.goldLit), 0.95 * a); back.fillTriangle(x - oy * 6, y + ox * 6, x + oy * 6, y - ox * 6, x + ox * len, y + oy * len);
    }
    back.lineStyle(5, col(BND.goldDeep), a); back.strokeEllipse(cx, cy - 26, 122, 98); back.lineStyle(2, col(BND.goldLit), a); back.strokeEllipse(cx, cy - 26, 122, 98);
    // The mask: a long gold face with three eyes that never agree.
    const face = [P(-30, -64), P(0, -78), P(30, -64), P(34, -20), P(14, 22), P(0, 34), P(-14, 22), P(-34, -20)];
    back.fillStyle(col(BND.goldDeep), a); back.fillPoints(face.map((p) => new Phaser.Math.Vector2(p.x, p.y + 4)), true);
    back.fillStyle(col(BND.gold), a); back.fillPoints(face, true);
    back.fillStyle(col(BND.goldLit), 0.5 * a); back.fillTriangle(cx - 26, cy - 62, cx, cy - 74, cx - 5, cy + 12);
    back.lineStyle(2, col(BND.goldDeep), 0.9 * a); back.lineBetween(cx, cy - 40, cx, cy + 8); back.lineBetween(cx + 6, cy - 72, cx + 14, cy - 44); back.lineBetween(cx + 14, cy - 44, cx + 8, cy - 30);
    const look = s.attacks[s.attacks.length - 1], la = look ? Math.atan2(look.y - cy, look.x - cx) : Math.PI / 2 + Math.sin(t) * 0.6;
    for (const [ex, ey, w] of [[-15, -26, 19], [16, -23, 19], [0, -52, 24]] as const) {
      back.fillStyle(col(BND.void), a); back.fillEllipse(cx + ex, cy + ey, w, w * 0.62);
      back.fillStyle(col(RITE.bloodLit), a); back.fillCircle(cx + ex + Math.cos(la + ex * 0.02) * 4, cy + ey + Math.sin(la) * 2, w * 0.21);
      back.fillStyle(col(0xffffff), a); back.fillCircle(cx + ex + Math.cos(la + ex * 0.02) * 4 - 1, cy + ey + Math.sin(la) * 2 - 1, 1.5);
    }
    // Two hands, hanging loose until one is wanted.
    const fist = s.attacks.find((k) => k.kind === 'fist');
    for (const i of [0, 1]) {
      const side = i ? 1 : -1, mine = fist && (fist.x >= cx) === (side > 0), hold = s.hand[i] ??= { x: cx + side * 185, y: cy + 60 };
      const up = mine ? Phaser.Math.Clamp((fist.landsAt - now) / 220, 0, 1) : 0;
      const gx = mine ? fist.x : cx + side * (190 + Math.sin(t * 0.8 + i) * 12), gy = mine ? fist.y - up * 170 : cy + 74 + Math.sin(t * 1.1 + i * 2) * 10, k = mine && up < 1 ? 0.55 : 0.09;
      hold.x += (gx - hold.x) * k; hold.y += (gy - hold.y) * k;
      const sx = cx + side * 128, sy = cy + 24;
      front.lineStyle(20, col(BND.void), 0.5 * a); front.lineBetween(sx, sy, hold.x, hold.y - 12);
      front.lineStyle(3, col(BND.cosmicLit), 0.6 * a); front.lineBetween(sx, sy - 9, hold.x, hold.y - 22);
      this.drawHand(front, col, hold.x, hold.y, side, mine ? 1 : 0.35, a, t);
    }
  }

  private drawHand(g: G, col: BindColorFn, x: number, y: number, side: number, shut: number, a: number, t: number): void {
    for (let i = 0; i < 4; i++) {
      const fx = x + (i - 1.5) * 13, len = (26 - Math.abs(i - 1.5) * 4) * (1 - shut * 0.55), curl = Math.sin(t * 1.3 + i) * 2;
      g.lineStyle(13, col(BND.void), a); g.lineBetween(fx, y + 8, fx + curl, y + 14 + len); g.fillStyle(col(BND.void), a); g.fillCircle(fx + curl, y + 14 + len, 6.5);
      g.lineStyle(2, col(BND.cosmicLit), 0.9 * a); g.lineBetween(fx - 5, y + 8, fx + curl - 5, y + 14 + len);
      g.fillStyle(col(BND.goldLit), a); g.fillTriangle(fx + curl - 4, y + 16 + len, fx + curl + 4, y + 16 + len, fx + curl, y + 28 + len);
    }
    g.fillStyle(col(BND.void), a); g.fillEllipse(x, y, 62, 44); g.lineStyle(2.4, col(BND.cosmicLit), 0.9 * a); g.strokeEllipse(x, y, 62, 44);
    g.lineStyle(9, col(BND.goldDeep), a); g.strokeEllipse(x, y - 20, 46, 15); g.lineStyle(4, col(BND.gold), a); g.strokeEllipse(x, y - 20, 46, 15);
    eyeGlyph(g, col, x - side * 2, y + 2, 10, a);
  }

  private drawAttack(back: G, front: G, col: BindColorFn, a: Attack, t: number): void {
    const now = this.host.now, b = this.host.bounds, k = Phaser.Math.Clamp(1 - (a.landsAt - now) / PLAY[a.kind].tell, 0, 1), u = Phaser.Math.Clamp((now - a.landsAt) / PLAY[a.kind].show, 0, 1);
    const c = Math.cos(a.ang), s = Math.sin(a.ang), R = 1200;
    if (a.kind === 'spear') {
      const x0 = a.x - c * R, y0 = a.y - s * R, x1 = a.x + c * R, y1 = a.y + s * R;
      if (!a.landed) {
        back.lineStyle(SPEAR_HALF * 2 * k, col(BND.cosmic), 0.28); back.lineBetween(x0, y0, x1, y1);
        back.lineStyle(1.6, col(BND.goldLit), 0.35 + 0.5 * k); back.lineBetween(x0, y0, x1, y1);
      } else {
        const f = 1 - u;
        front.lineStyle(26 * f + 2, col(BND.gold), 0.3 * f); front.lineBetween(x0, y0, x1, y1);
        front.lineStyle(9, col(BND.goldDeep), f); front.lineBetween(x0, y0, x1, y1);
        for (let d = -R; d < R; d += 30) { front.lineStyle(4, col(BND.goldLit), f); front.strokeEllipse(a.x + c * d, a.y + s * d, Math.abs(c) * 18 + 9, Math.abs(s) * 18 + 9); }
      }
    } else if (a.kind === 'fist') {
      if (a.landed) return;
      const r = splashOf(this.host.fighter('player'), FIST_R);
      back.fillStyle(col(BND.void), 0.25 + 0.35 * k); back.fillCircle(a.x, a.y, r * k);
      back.lineStyle(3, col(RITE.bloodLit), 0.5 + 0.5 * k); back.strokeCircle(a.x, a.y, r);
      for (let i = 0; i < 10; i++) { const p = i / 10 * TAU + t; back.lineBetween(a.x + Math.cos(p) * r, a.y + Math.sin(p) * r, a.x + Math.cos(p) * (r - 14 * k), a.y + Math.sin(p) * (r - 14 * k)); }
    } else if (a.kind === 'gaze') {
      const on = a.landed ? 1 : 0.25 * k, ex = b.centerX, ey = b.top + 100, w = GAZE_R * (a.landed ? 1 + 0.1 * Math.sin(t * 30) : k);
      front.fillStyle(col(RITE.blood), 0.35 * on); front.fillTriangle(ex, ey, a.x - w, a.y, a.x + w, a.y);
      front.fillStyle(col(RITE.spark), 0.5 * on); front.fillTriangle(ex, ey, a.x - w * 0.4, a.y, a.x + w * 0.4, a.y);
      back.fillStyle(col(BND.wrathDeep), 0.5 * on); back.fillEllipse(a.x, a.y, w * 2.6, w * 1.5);
      back.lineStyle(2.5, col(RITE.bloodLit), 0.9); back.strokeEllipse(a.x, a.y, GAZE_R * 2, GAZE_R * 1.3);
    } else {
      const r = a.landed ? this.haloR(a) : HALO_R;
      back.lineStyle(2, col(BND.gold), 0.4 + 0.5 * k); back.strokeCircle(a.x, a.y, r);
      if (!a.landed) { back.fillStyle(col(BND.iris), 0.1 * k); back.fillCircle(a.x, a.y, r); }
      for (let i = 0; i < 12; i++) {
        const p = i / 12 * TAU + t * 0.6, x = a.x + Math.cos(p) * r, y = a.y + Math.sin(p) * r, len = 26 * k, f = a.landed ? 1 - u * 0.5 : k;
        front.fillStyle(col(BND.goldDeep), f); front.fillTriangle(x - Math.sin(p) * 7, y + Math.cos(p) * 7, x + Math.sin(p) * 7, y - Math.cos(p) * 7, x - Math.cos(p) * len, y - Math.sin(p) * len);
        front.fillStyle(col(BND.goldLit), f); front.fillTriangle(x - Math.sin(p) * 3, y + Math.cos(p) * 3, x + Math.sin(p) * 3, y - Math.cos(p) * 3, x - Math.cos(p) * len, y - Math.sin(p) * len);
      }
    }
  }
}
