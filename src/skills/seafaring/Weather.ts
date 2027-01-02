import { Music, Sfx } from '../../audio';
import { getPlant, PLANTS } from '../../isles/trades/Goods';
import { xpAt } from '../Materials';
import { tool } from '../Skills';
import { pick } from './Haul';
import { clamp, type Foe, type G, gap, type Pt, type Sea, type SeaPart, TAU } from './Parts';
import { shutOut, SIDE_SEAS, seaAt, type SideSea } from './Waters';

/**
 * The side seas: what each looks like, what it does to a ship, and what it leaves about for somebody who can stand it. Weed to cut in the
 * Kelp Maze, lightning and wind in the Squalls, floes and falling stars in the Icefield, nothing at all in the Dead Calm, and the Dark.
 */

interface Weed extends Pt { r: number; hp: number; seed: number }
interface Floe extends Pt { r: number; vx: number; vy: number; seed: number; berg: boolean }
type StrikeKind = 'bolt' | 'star' | 'spit' | 'arm';
interface Strike extends Pt { r: number; at: number; of: number; kind: StrikeKind; hit?: true }

/** Cells of the maze, and how wide one is. */
const CELL = 420;

export class Weather implements SeaPart {
  here: SideSea | null = null;
  private weeds: Weed[] = [];
  private floes: Floe[] = [];
  private strikes: Strike[] = [];
  private next = 0;
  private wind = { a: 0.6, v: 0 };
  private flash = 0;
  private cut = 0;

  constructor(private s: Sea) { this.grow(); this.freeze(); this.here = seaAt(s.x, s.y); if (this.here) Music.play(this.here.music); }

  /** The maze: cells with a way through all of them, and weed wherever there is still a wall. */
  private grow(): void {
    const b = SIDE_SEAS.find((q) => q.id === 'kelp')!.box, r = this.s.rng(51), nx = Math.floor((b.x1 - b.x0) / CELL), ny = Math.floor((b.y1 - b.y0) / CELL);
    const seen = new Set<number>([0]), open = new Set<string>(), stack = [0], id = (x: number, y: number): number => y * nx + x;
    while (stack.length) {
      const c = stack[stack.length - 1], x = c % nx, y = Math.floor(c / nx), to = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([u, v]) => [x + u, y + v]).filter(([u, v]) => u >= 0 && v >= 0 && u < nx && v < ny && !seen.has(id(u, v)));
      if (!to.length) { stack.pop(); continue; }
      const [u, v] = to[Math.floor(r() * to.length)], n = id(u, v);
      seen.add(n); open.add(`${Math.min(c, n)}:${Math.max(c, n)}`); stack.push(n);
    }
    const wall = (x0: number, y0: number, x1: number, y1: number): void => { for (let i = 0; i <= 5; i++) { const x = x0 + (x1 - x0) * i / 5 + (r() - 0.5) * 34, y = y0 + (y1 - y0) * i / 5 + (r() - 0.5) * 34; if (this.s.clear(x, y, 40)) this.weeds.push({ x, y, r: 40 + r() * 16, hp: 1, seed: r() * 99 }); } };
    for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
      const c = id(x, y), X = b.x0 + x * CELL, Y = b.y0 + y * CELL;
      if (x + 1 < nx && !open.has(`${c}:${c + 1}`) && r() < 0.86) wall(X + CELL, Y, X + CELL, Y + CELL);
      if (y + 1 < ny && !open.has(`${c}:${c + nx}`) && r() < 0.86) wall(X, Y + CELL, X + CELL, Y + CELL);
    }
  }
  private freeze(): void {
    const b = SIDE_SEAS.find((q) => q.id === 'ice')!.box, r = this.s.rng(57);
    for (let i = 0; i < 190; i++) { const x = b.x0 + 60 + r() * (b.x1 - b.x0 - 120), y = b.y0 + 60 + r() * (b.y1 - b.y0 - 200), berg = i % 9 === 0; if (this.s.clear(x, y, 60)) this.floes.push({ x, y, r: berg ? 60 + r() * 30 : 24 + r() * 34, vx: (r() - 0.5) * 16, vy: (r() - 0.5) * 12, seed: Math.floor(r() * 999), berg }); }
  }

  /** Something is about to land here. */
  strike(x: number, y: number, r: number, after: number, kind: StrikeKind): void { this.strikes.push({ x, y, r, at: this.s.t + after, of: after, kind }); }

  step(dt: number): void {
    const s = this.s, was = this.here, t = s.t;
    this.here = seaAt(s.x, s.y); this.flash = Math.max(0, this.flash - dt * 3); this.cut = Math.max(0, this.cut - dt);
    if (this.here !== was) {
      Music.play(this.here?.music ?? 'campaign');
      if (this.here) { s.title(this.here.name, this.here.welcome, this.here.color); Sfx.play('unlock'); this.next = t + 2.5; }
    }
    for (const q of this.strikes) if (!q.hit && t >= q.at) this.land(q);
    this.strikes = this.strikes.filter((q) => t < q.at + 0.7);
    const id = this.here?.id;
    if (id === 'kelp') this.kelp(dt); else if (id === 'squall') this.squall(dt); else if (id === 'ice') this.ice(dt); else if (id === 'dark') this.dark(); else if (id === 'calm') this.calm();
  }

  private kelp(dt: number): void {
    const s = this.s;
    for (const w of this.weeds) {
      const d = gap(w, s);
      if (d > w.r + s.deck.length * 0.42) continue;
      // The cutter works as fast as she pushes.
      s.v *= Math.pow(0.3, dt); w.hp -= dt * (0.55 + Math.abs(s.v) / 130) * (s.powers.gale ? 6 : 1);
      if (!this.cut) { this.cut = 0.22; Sfx.play('vine-grow', { rate: 1.4, volume: 0.4 }); s.spray(w.x, w.y, 5, 0x5ae09a, 110); }
      if (w.hp > 0) continue;
      s.spray(w.x, w.y, 18, 0x4ad09a, 170); Sfx.play('slash', { volume: 0.6 });
      const k = Math.random(), seeds = PLANTS.filter((p) => ((p as { tier?: number }).tier ?? 1) === 2).map((p) => p.id), seed = seeds.length ? pick(seeds) : 'flax';
      if (k < 0.16) s.award(['good:briarsilk:2'], w.x, w.y, { xp: xpAt(2, 1.5) }); else if (k < 0.3) s.award(['good:sea2:1'], w.x, w.y, { xp: xpAt(2, 1.5) }); else if (k < 0.35 && getPlant(seed)) s.award([`seed:${seed}:1`], w.x, w.y, { xp: xpAt(2, 2) });
    }
    this.weeds = this.weeds.filter((w) => w.hp > 0);
  }

  private squall(dt: number): void {
    const s = this.s, t = s.t;
    this.wind.a += Math.sin(t * 0.21) * 0.35 * dt; this.wind.v = 36 + 34 * Math.sin(t * 0.47) + 20 * Math.sin(t * 1.3);
    if (!s.anchored) { s.push.x += Math.cos(this.wind.a) * this.wind.v; s.push.y += Math.sin(this.wind.a) * this.wind.v; }
    if (t < this.next) return;
    this.next = t + 1.5 + Math.random() * 1.6;
    const near = Math.random() < 0.45, d = near ? Math.random() * 90 : 130 + Math.random() * 260, a = Math.random() * TAU;
    this.strike(s.x + Math.cos(s.heading) * s.v * 1.1 + Math.cos(a) * d, s.y + Math.sin(s.heading) * s.v * 1.1 + Math.sin(a) * d, 62, 1.25, 'bolt');
  }

  private ice(dt: number): void {
    const s = this.s, t = s.t, b = this.here!.box;
    for (const f of this.floes) {
      f.x += f.vx * dt; f.y += f.vy * dt;
      if (f.x < b.x0 + 40 || f.x > b.x1 - 40) f.vx *= -1;
      if (f.y < b.y0 + 40 || f.y > b.y1 - 120) f.vy *= -1;
      const d = gap(f, s), min = f.r * 0.85 + s.deck.length * 0.4;
      if (d > min || s.ghostly) continue;
      // At speed the bow goes through; a berg, or a drifting ship, is another matter.
      if (!f.berg && Math.abs(s.v) > 85) { f.r = 0; s.v *= 0.82; Sfx.play('ice-shatter'); s.spray(f.x, f.y, 22, 0xe8faff, 240); s.cameras.main.shake(80, 0.003); if (Math.random() < 0.28) s.award([Math.random() < 0.5 ? 'good:sea3:1' : 'good:scrapiron:2'], f.x, f.y, { xp: xpAt(3, 1.5) }); continue; }
      const nx = (s.x - f.x) / (d || 1), ny = (s.y - f.y) / (d || 1);
      s.x = f.x + nx * min; s.y = f.y + ny * min; f.vx -= nx * 14; f.vy -= ny * 14;
      if (f.berg && Math.abs(s.v) > 85) s.hit(1); s.v *= 0.5;
    }
    this.floes = this.floes.filter((f) => f.r > 0);
    if (t < this.next) return;
    this.next = t + 9 + Math.random() * 8;
    const a = Math.random() * TAU, d = 160 + Math.random() * 300;
    this.strike(s.x + Math.cos(a) * d, s.y + Math.sin(a) * d, 46, 2.1, 'star'); s.say(['A star is coming down'], '#9ad8ff');
  }

  private dark(): void {
    const s = this.s, t = s.t;
    if (t < this.next) return;
    this.next = t + 3.2 + Math.random() * 3;
    // Something feels for the hull, where the hull is about to be.
    for (let i = 0, n = 1 + Math.floor(Math.random() * 2); i < n; i++) this.strike(s.x + Math.cos(s.heading) * s.v * 1.2 + (Math.random() - 0.5) * 260, s.y + Math.sin(s.heading) * s.v * 1.2 + (Math.random() - 0.5) * 260, 58, 1.35 + i * 0.25, 'arm');
  }
  private calm(): void {
    const s = this.s;
    if (s.t < this.next) return;
    this.next = s.t + 8 + Math.random() * 8;
    // What was lost here comes up by itself, now and then.
    const a = Math.random() * TAU; s.drop('find', s.x + Math.cos(a) * 320, s.y + Math.sin(a) * 320, { tokens: [Math.random() < 0.7 ? 'good:sea4:2' : 'good:gravewood:2'] }); Sfx.play('bubble', { volume: 0.5 });
  }

  private land(q: Strike): void {
    const s = this.s, d = gap(q, s), on = d < q.r + s.deck.halfBeam * 0.7;
    q.hit = true;
    if (q.kind === 'bolt') {
      this.flash = 1; Sfx.play('thunder'); s.spray(q.x, q.y, 24, 0xfff6b0, 260); s.cameras.main.shake(160, 0.005);
      if (on) s.hit(1); else s.drop('find', q.x, q.y, { tokens: [`good:sea3:${Math.random() < 0.3 ? 2 : 1}`], life: 16 });
    } else if (q.kind === 'star') { Sfx.play('meteor'); s.spray(q.x, q.y, 34, 0x9ae8ff, 300); s.cameras.main.shake(200, 0.006); if (on) s.hit(2); s.drop('find', q.x, q.y, { tokens: ['good:starmetal:1', 'good:sea3:1'], life: 40 }); } else if (q.kind === 'spit') { Sfx.play('splash'); s.spray(q.x, q.y, 16, 0xc07a6a, 180); if (on) s.hit(1); else if (Math.random() < 0.3) s.drop('crate', q.x, q.y); } else { Sfx.play('tentacle'); s.spray(q.x, q.y, 20, 0x8a9af0, 210); if (on) s.hit(1); else if (Math.random() < 0.3) s.drop('find', q.x, q.y, { tokens: ['good:sea5:1'], life: 20 }); }
  }

  foes(): Foe[] { return this.floes.filter((f) => !f.berg && gap(f, this.s) < 260).map((f) => ({ x: f.x, y: f.y, r: f.r, worry: 500, hit: () => { f.r = 0; Sfx.play('ice-shatter', { volume: 0.5 }); this.s.spray(f.x, f.y, 14, 0xe8faff, 200); } })); }

  // ── Drawing ──────────────────────────────────────────────────────────

  under(g: G, t: number): void {
    const s = this.s;
    for (const w of this.weeds) if (s.inView(w.x, w.y, 80)) drawWeed(g, w, t);
    for (const f of this.floes) if (s.inView(f.x, f.y, 120)) drawFloe(g, f, t);
    for (const q of this.strikes) {
      const k = clamp(1 - (q.at - t) / q.of, 0, 1), c = { bolt: 0xfff080, star: 0x9ae8ff, spit: 0xff9a7a, arm: 0x8a7af0 }[q.kind];
      if (q.hit) continue;
      g.fillStyle(c, 0.1 + 0.16 * k); g.fillCircle(q.x, q.y, q.r * k); g.lineStyle(3, c, 0.5 + 0.5 * k); g.strokeCircle(q.x, q.y, q.r);
      if (q.kind === 'arm') { g.fillStyle(0x000000, 0.35 * k); g.fillEllipse(q.x, q.y, q.r * 1.4 * k, q.r * k); }
    }
    // The line where a side sea begins, and what stands in the way.
    for (const q of SIDE_SEAS) this.border(g, q, t);
  }

  private border(g: G, q: SideSea, t: number): void {
    const s = this.s, b = q.box, shut = !!shutOut(q);
    const edge: [number, number, number, number] = q.id === 'kelp' ? [b.x1, b.y0, b.x1, b.y1] : q.id === 'calm' ? [b.x0, b.y0, b.x0, b.y1] : q.id === 'ice' ? [b.x0, b.y1, b.x1, b.y1] : [b.x0, b.y0, Math.min(b.x1, 9600), b.y0];
    const len = Math.hypot(edge[2] - edge[0], edge[3] - edge[1]), n = Math.round(len / 46);
    for (let i = 0; i <= n; i++) {
      const x = edge[0] + (edge[2] - edge[0]) * i / n, y = edge[1] + (edge[3] - edge[1]) * i / n;
      if (!s.inView(x, y, 90)) continue;
      const w = Math.sin(t * 0.8 + i) * 8;
      if (q.id === 'kelp') { if (shut || i % 3 === 0) drawWeed(g, { x: x + w * 0.3, y, r: 34, hp: 1, seed: i }, t); } else if (q.id === 'ice') { if (shut || i % 3 === 0) drawFloe(g, { x, y: y + w * 0.4, r: 26 + (i % 4) * 5, vx: 0, vy: 0, seed: i, berg: shut && i % 4 === 0 }, t); } else { g.fillStyle(q.id === 'dark' ? 0x04060f : q.id === 'squall' ? 0x2a3450 : 0xc8d4cc, shut ? 0.6 : 0.28); g.fillEllipse(x + w, y, 116, 76 + (i % 3) * 14); }
    }
  }

  over(g: G, t: number): void {
    for (const q of this.strikes) {
      const k = 1 - (q.at - t) / q.of;
      if (q.kind === 'star' && !q.hit) { const d = (1 - k) * 900, x = q.x + d * 0.6, y = q.y - d; for (let i = 0; i < 9; i++) { g.fillStyle(i ? 0x6ac8ff : 0xffffff, 0.8 - i * 0.08); g.fillCircle(x + i * 9, y - i * 15, 13 - i); } } else if (q.kind === 'spit' && !q.hit) { const h = Math.sin(clamp(k, 0, 1) * Math.PI) * 190 + (1 - k) * 60; g.fillStyle(0x3a1a14, 1); g.fillCircle(q.x, q.y - h, 15); g.fillStyle(0xc07a6a, 1); g.fillCircle(q.x, q.y - h, 11); g.fillStyle(0xffffff, 0.5); g.fillCircle(q.x - 4, q.y - h - 4, 3); } else if (q.hit && q.kind === 'bolt') { const a = 1 - (t - q.at) / 0.35; if (a > 0) for (const [w, c] of [[12, 0xfff080], [4, 0xffffff]] as const) { g.lineStyle(w, c, a); g.beginPath(); g.moveTo(q.x + 60, q.y - 520); for (let i = 1; i <= 8; i++) g.lineTo(q.x + 60 * (1 - i / 8) + (i < 8 ? Math.sin(i * 7.3 + q.x) * 32 : 0), q.y - 520 + i * 65); g.strokePath(); } } else if (q.hit && q.kind === 'arm') { const e = clamp((t - q.at) / 0.7, 0, 1), h = Math.sin(e * Math.PI); for (let i = 9; i >= 0; i--) { const u = i / 9; g.fillStyle(0x1a1438, 1); g.fillCircle(q.x + Math.sin(u * 3 + t * 5) * 22 * u, q.y - u * 130 * h, (20 - u * 13) * (0.4 + h * 0.6) + 2); g.fillStyle(0x4a3a8a, 1); g.fillCircle(q.x + Math.sin(u * 3 + t * 5) * 22 * u, q.y - u * 130 * h, (20 - u * 13) * (0.4 + h * 0.6)); g.fillStyle(0xc8b0ff, 0.9); g.fillCircle(q.x + Math.sin(u * 3 + t * 5) * 22 * u - 5 * (1 - u), q.y - u * 130 * h, 3.4 * (1 - u * 0.6)); } }
    }
  }

  /** Over everything but the HUD, in screen terms. `sx`, `sy`: where the ship is on screen. */
  sky(g: G, t: number, sx: number, sy: number): void {
    const id = this.here?.id, W = 960, H = 640;
    if (id === 'kelp') { for (let i = 0; i < 6; i++) { const x = ((i * 197 + t * 9) % 1100) - 70; g.fillStyle(0xbfffd8, 0.05); g.fillPoints([{ x, y: 0 }, { x: x + 64, y: 0 }, { x: x - 60, y: H }, { x: x - 150, y: H }] as Phaser.Geom.Point[], true); } } else if (id === 'squall') {
      g.fillStyle(0x0a1020, 0.3); g.fillRect(0, 0, W, H);
      const c = Math.cos(this.wind.a) * this.wind.v * 0.16;
      for (let i = 0; i < 110; i++) { const q = (t * (1.6 + (i % 5) * 0.16) + i * 0.137) % 1, x = ((i * 89.3) % (W + 120)) - 60 + c * q * 4, y = q * (H + 60) - 30; g.lineStyle(1.6, 0xbfd8ff, 0.42); g.lineBetween(x, y, x + c, y + 19); }
      for (let i = 0; i < 7; i++) { const x = ((i * 211 + t * 24) % 1200) - 120; g.fillStyle(0x1a2238, 0.5); g.fillEllipse(x, -6 + (i % 3) * 12, 330, 90); }
      if (this.flash > 0) { g.fillStyle(0xffffff, this.flash * 0.35); g.fillRect(0, 0, W, H); }
    } else if (id === 'ice') { for (let i = 0; i < 70; i++) { const q = (t * (0.1 + (i % 4) * 0.03) + i * 0.113) % 1; g.fillStyle(0xffffff, 0.75); g.fillCircle(((i * 131.7 + Math.sin(t + i) * 30) % W + W) % W, q * (H + 20) - 10, 1.4 + (i % 3) * 0.8); } g.fillStyle(0xe8f8ff, 0.07); g.fillRect(0, 0, W, H); } else if (id === 'calm') { for (let i = 0; i < 7; i++) { const x = ((i * 233 + t * 7) % 1400) - 220, y = (i * 149) % H; g.fillStyle(0xdfe8dc, 0.1); g.fillEllipse(x, y, 520, 120); } } else if (id === 'dark') this.night(g, t, sx, sy, 300 + 60 * Math.max(0, tool('shiplamp') - 1));
  }
  /** Black, but for what the lantern reaches. */
  private night(g: G, t: number, x: number, y: number, r: number): void {
    const q = r + Math.sin(t * 7) * 4 + Math.sin(t * 2.3) * 5;
    for (const [k, a] of [[0.72, 0.2], [0.86, 0.32], [1, 0.5], [1.14, 0.9]] as const) { g.lineStyle(1400, 0x02030a, a); g.strokeCircle(x, y, q * k + 700); }
    g.fillStyle(0xffd88a, 0.05); g.fillCircle(x, y, q * 0.7);
    // Things that look back.
    for (let i = 0; i < 9; i++) { const a = i * 2.39 + Math.floor(t / 7 + i * 0.3) * 1.7, d = q * 1.26 + (i % 3) * 60, blink = Math.sin(t * 0.9 + i * 2) > 0.94 ? 0.1 : 1, ex = x + Math.cos(a) * d, ey = y + Math.sin(a) * d, al = clamp(Math.sin(((t / 7 + i * 0.3) % 1) * Math.PI) * 1.4, 0, 0.8); for (const k of [-1, 1]) { g.fillStyle(0xfff0b0, al); g.fillEllipse(ex + k * 7, ey, 7, 8 * blink); g.fillStyle(0x14060a, al); g.fillCircle(ex + k * 7 - Math.cos(a) * 1.6, ey - Math.sin(a) * 1.6, 1.8); } }
  }
}

/** A raft of weed: fronds that sway from one root, with bladders on them. */
function drawWeed(g: G, w: { x: number; y: number; r: number; hp: number; seed: number }, t: number): void {
  const k = 0.55 + 0.45 * clamp(w.hp, 0, 1), r = w.r * k;
  g.fillStyle(0x062a20, 0.45); g.fillEllipse(w.x + 4, w.y + 8, r * 2.1, r * 1.7);
  for (let i = 0; i < 9; i++) {
    const a = i * TAU / 9 + w.seed, sway = Math.sin(t * 1.3 + w.seed + i) * 0.22, c = i % 3 === 0 ? 0x2f8a4e : i % 3 === 1 ? 0x1f6a40 : 0x4aa85a;
    let px = w.x, py = w.y;
    for (let j = 1; j <= 4; j++) { const b = a + sway * j * 0.6, x = w.x + Math.cos(b) * r * j * 0.27, y = w.y + Math.sin(b) * r * j * 0.24; g.lineStyle(13 - j * 2.3, 0x0c3a28, 1); g.lineBetween(px, py, x, y); g.lineStyle(9 - j * 1.7, c, 1); g.lineBetween(px, py, x, y); px = x; py = y; }
    if (i % 2) { g.fillStyle(0x0c3a28, 1); g.fillCircle(px, py, 6); g.fillStyle(0xb8d86a, 1); g.fillCircle(px, py, 4.4); g.fillStyle(0xffffff, 0.7); g.fillCircle(px - 1.4, py - 1.6, 1.4); }
  }
  g.fillStyle(0x3f9a54, 1); g.fillCircle(w.x, w.y, r * 0.22);
}
function drawFloe(g: G, f: Floe, t: number): void {
  const bob = Math.sin(t * 0.9 + f.seed) * 2, n = 8, pts = (k: number, oy = 0): Phaser.Geom.Point[] => Array.from({ length: n }, (_, i) => { const a = i / n * TAU + f.seed, q = f.r * k * (0.8 + 0.24 * Math.abs(Math.sin(f.seed * 1.7 + i * 2.1))); return { x: f.x + Math.cos(a) * q, y: f.y + bob + oy + Math.sin(a) * q * 0.8 } as Phaser.Geom.Point; });
  g.fillStyle(0xffffff, 0.2); g.fillEllipse(f.x, f.y + 6, f.r * 2.5, f.r * 1.9); g.fillStyle(0x3f88ac, 0.9); g.fillPoints(pts(1.04, 8), true); g.fillStyle(0xcdeefa, 1); g.fillPoints(pts(1), true); g.fillStyle(0xffffff, 0.9); g.fillPoints(pts(0.72, -3), true);
  if (f.berg) for (const [u, h, w] of [[-0.25, 1.25, 0.5], [0.3, 0.85, 0.42]]) { const x = f.x + u * f.r, y = f.y + bob; g.fillStyle(0x8accea, 1); g.fillTriangle(x - w * f.r, y + 6, x + w * f.r, y + 6, x, y - h * f.r); g.fillStyle(0xe8faff, 1); g.fillTriangle(x - w * f.r, y + 6, x + w * 0.1 * f.r, y + 6, x, y - h * f.r); } else { g.lineStyle(1.6, 0x9ad4ea, 0.9); g.lineBetween(f.x - f.r * 0.4, f.y + bob - 2, f.x + f.r * 0.1, f.y + bob + 4); g.lineBetween(f.x + f.r * 0.1, f.y + bob + 4, f.x + f.r * 0.36, f.y + bob - 6); }
}
