import Phaser from 'phaser';
import type { Fighter } from '../../entities/Fighter';
import type { Owner } from './KitModule';

type Gfx = Phaser.GameObjects.Graphics;

/** What a Silence user can have put on somebody. The first five are what Deadly Focus detonates. */
export type RelicGem = 'hollow' | 'silence' | 'focus' | 'wound' | 'panic' | 'slices' | 'bleed';

export interface RelicEffect {
  gem: RelicGem;
  name: string;
  /** What it does, with its numbers as they are now. */
  text: string;
  /** Time left; omit for one that has no clock. */
  leftMs?: number;
  /** 0…1: how full the gem is (an aura's stacks). */
  fill?: number;
}

/** Gold and gems keep their own colours under a skin or a focus: which gem is which is the point of it. */
const GOLD = { dark: 0x5a3a08, deep: 0x8a5c10, mid: 0xc8921e, lit: 0xf4cc58, hot: 0xfff2b8, socket: 0x241604 };
const GEM: Record<RelicGem, { deep: number; mid: number; lit: number }> = {
  hollow: { deep: 0x9fb4c8, mid: 0xf4f8ff, lit: 0xffffff },
  silence: { deep: 0x123c8a, mid: 0x3a86ff, lit: 0xb8d8ff },
  focus: { deep: 0x0a6a3c, mid: 0x24c878, lit: 0xb4ffd8 },
  wound: { deep: 0x7a0a10, mid: 0xf02a34, lit: 0xffb4b0 },
  panic: { deep: 0x5a148a, mid: 0xb450ff, lit: 0xecc8ff },
  slices: { deep: 0x7a2a04, mid: 0xff7a1e, lit: 0xffd4a0 },
  bleed: { deep: 0x4a0410, mid: 0xb8102c, lit: 0xff8a9a },
};
/** Sockets on the plate, from the relic's middle; the two pendants hang under it. */
const SOCKET: Record<RelicGem, { x: number; y: number; r: number }> = {
  focus: { x: 0, y: -1, r: 5.4 },
  hollow: { x: 0, y: -14, r: 3.9 },
  silence: { x: -11.5, y: -4, r: 3.9 },
  wound: { x: 11.5, y: -4, r: 3.9 },
  panic: { x: 0, y: 10.5, r: 3.9 },
  slices: { x: -9, y: 16, r: 3 },
  bleed: { x: 9, y: 16, r: 3 },
};
const PLATE: RelicGem[] = ['focus', 'hollow', 'silence', 'wound', 'panic'];
const PENDANT: RelicGem[] = ['slices', 'bleed'];

const SHATTER_MS = 760;
const POP_MS = 260;
const SIZE = 1.2;
/** How near the cursor has to be to read one. */
const HOVER_R = 27;

interface Shard { x: number; y: number; vx: number; vy: number; rot: number; spin: number; size: number; color: number; lit: number; gem: boolean }
interface Relic { born: number; gems: Map<RelicGem, number>; x: number; y: number; by: Owner; quietUntil: number }
interface Shatter { x: number; y: number; born: number; n: number; shards: Shard[]; scale: number }

function facet(g: Gfx, x: number, y: number, r: number, gem: RelicGem, a: number, fill: number, t: number): void {
  const c = GEM[gem];
  const pts = (k: number): Phaser.Geom.Point[] => Array.from({ length: 6 }, (_, i) => {
    const q = (i / 6) * Math.PI * 2 + Math.PI / 6;
    return new Phaser.Geom.Point(x + Math.cos(q) * r * k, y + Math.sin(q) * r * k);
  });
  g.fillStyle(c.mid, 0.28 * a);
  g.fillCircle(x, y, r * (1.5 + 0.15 * Math.sin(t * 4 + x)));
  g.fillStyle(c.deep, a);
  g.fillPoints(pts(1), true, true);
  g.fillStyle(c.mid, a);
  g.fillPoints(pts(0.35 + 0.5 * fill), true, true);
  g.fillStyle(c.lit, a);
  g.fillTriangle(x - r * 0.55, y - r * 0.1, x - r * 0.05, y - r * 0.7, x + r * 0.12, y - r * 0.15);
  g.lineStyle(0.8, c.lit, 0.5 * a);
  g.strokePoints(pts(1), true, true);
}

/** The gold itself: a rayed reliquary plate with a scrolled wing each side and a socket for every gem. */
function drawPlate(g: Gfx, x: number, y: number, s: number, a: number, t: number, full: number): void {
  // Light behind it, warmer the more it holds.
  for (let i = 0; i < 5; i++) {
    g.fillStyle(GOLD.lit, (0.018 + 0.008 * full) * a);
    g.fillCircle(x, y - s, (15 + i * 3.2 + full * 0.8) * s);
  }
  // Rays between the sockets.
  for (let i = 0; i < 12; i++) {
    const q = (i / 12) * Math.PI * 2 + Math.PI / 12;
    const L = (i % 2 ? 16 : 19.5) * s;
    const cx = Math.cos(q), cy = Math.sin(q);
    g.fillStyle(GOLD.dark, a);
    g.fillTriangle(x + cx * L * 1.06, y - s + cy * L * 1.06, x - cy * 3.4 * s, y - s + cx * 3.4 * s, x + cy * 3.4 * s, y - s - cx * 3.4 * s);
    g.fillStyle(i % 2 ? GOLD.deep : GOLD.mid, a);
    g.fillTriangle(x + cx * L, y - s + cy * L, x - cy * 2.4 * s, y - s + cx * 2.4 * s, x + cy * 2.4 * s, y - s - cx * 2.4 * s);
  }
  // Wings: three feathers a side, sweeping up.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const bx = x + side * (12 - i) * s, by = y + (i * 3.4 - 3) * s;
      const tx = x + side * (25 - i * 4) * s, ty = y + (i * 4.2 - 13) * s;
      g.fillStyle(GOLD.dark, a);
      g.fillTriangle(bx, by - 3 * s, bx, by + 3.4 * s, tx + side * 1.2 * s, ty - 1.2 * s);
      g.fillStyle(i === 0 ? GOLD.lit : GOLD.mid, a);
      g.fillTriangle(bx, by - 1.8 * s, bx, by + 2.2 * s, tx, ty);
    }
  }
  // The plate.
  g.fillStyle(GOLD.dark, a);
  g.fillCircle(x, y - s, 12.6 * s);
  g.fillStyle(GOLD.mid, a);
  g.fillCircle(x, y - s, 11.4 * s);
  g.fillStyle(GOLD.deep, a);
  g.fillCircle(x, y - s, 8.8 * s);
  g.lineStyle(1.4 * s, GOLD.lit, a);
  g.beginPath();
  g.arc(x, y - s, 10.4 * s, Math.PI * 1.05, Math.PI * 1.75);
  g.strokePath();
  // A glint that travels round the rim.
  const q = t * 1.3;
  g.fillStyle(GOLD.hot, a);
  g.fillCircle(x + Math.cos(q) * 11 * s, y - s + Math.sin(q) * 11 * s, 1.3 * s);
}

function drawSocket(g: Gfx, x: number, y: number, r: number, a: number): void {
  g.fillStyle(GOLD.dark, a);
  g.fillCircle(x, y, r + 2);
  g.fillStyle(GOLD.lit, a);
  g.fillCircle(x, y, r + 1.2);
  g.fillStyle(GOLD.socket, a);
  g.fillCircle(x, y, r);
}

/**
 * The golden relic over the head of anybody a Silence user has worked on: a gem for every effect on them, and it
 * breaks when Deadly Focus spends them. Point at one to read what it holds.
 */
export class SilenceRelics {
  private relics = new Map<Fighter, Relic>();
  private shatters: Shatter[] = [];
  private gfx: Phaser.GameObjects.Graphics | null = null;
  private panel: Phaser.GameObjects.Graphics | null = null;
  private texts: Phaser.GameObjects.Text[] = [];
  /** Who is being read, for tests and the kit. */
  hovered: Fighter | null = null;

  constructor(private scene: () => Phaser.Scene) {}

  get busy(): boolean { return this.relics.size > 0 || this.shatters.length > 0; }
  /** What must keep its colours while the world is black and white. */
  get layers(): Phaser.GameObjects.GameObject[] { return [this.gfx, this.panel, ...this.texts].filter((o): o is NonNullable<typeof o> => !!o); }
  gemsOn(f: Fighter): RelicGem[] { return [...(this.relics.get(f)?.gems.keys() ?? [])]; }

  reset(): void {
    this.relics.clear();
    this.shatters = [];
    this.hovered = null;
    this.gfx?.destroy(); this.gfx = null;
    this.panel?.destroy(); this.panel = null;
    for (const t of this.texts) t.destroy();
    this.texts = [];
  }

  /** Deadly Focus went off on `f`: whatever is over their head flies apart, and what is left grows back. */
  shatter(f: Fighter, n: number, now: number): void {
    const r = this.relics.get(f);
    const x = r?.x ?? f.x, y = r?.y ?? f.y - 58;
    const shards: Shard[] = [];
    const throwOne = (dx: number, dy: number, size: number, color: number, lit: number, gem: boolean): void => {
      const a = Math.atan2(dy, dx) + (Math.random() - 0.5) * 0.7;
      const v = 60 + Math.random() * 110 + n * 14;
      shards.push({ x: dx, y: dy, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 70, rot: Math.random() * 6, spin: (Math.random() - 0.5) * 16, size, color, lit, gem });
    };
    for (let i = 0; i < 16 + n * 3; i++) {
      const a = Math.random() * Math.PI * 2, d = 4 + Math.random() * 14;
      throwOne(Math.cos(a) * d, Math.sin(a) * d, 2.4 + Math.random() * 4, i % 3 ? GOLD.mid : GOLD.lit, GOLD.hot, false);
    }
    for (const gem of r?.gems.keys() ?? []) {
      const s = SOCKET[gem];
      for (let i = 0; i < 3; i++) throwOne(s.x + (Math.random() - 0.5) * 3, s.y + (Math.random() - 0.5) * 3, s.r * 0.75, GEM[gem].mid, GEM[gem].lit, true);
    }
    this.shatters.push({ x, y, born: now, n, shards, scale: 1 });
    if (r) { r.gems.clear(); r.quietUntil = now + 420; r.born = now + 420; }
  }

  /** Once a frame, with everybody who has something on them. */
  update(now: number, t: number, on: { f: Fighter; by: Owner; y: number; effects: RelicEffect[] }[], ptr: { x: number; y: number }): void {
    const seen = new Set(on.map((o) => o.f));
    for (const f of this.relics.keys()) if (!seen.has(f)) this.relics.delete(f);
    this.shatters = this.shatters.filter((s) => now - s.born < SHATTER_MS);
    if (!on.length && !this.shatters.length) {
      if (this.gfx) this.reset();
      return;
    }
    if (!this.gfx) this.gfx = this.scene().add.graphics().setDepth(18.4);
    const g = this.gfx;
    g.clear();
    let read: { f: Fighter; x: number; y: number; effects: RelicEffect[] } | null = null;
    let best = HOVER_R;
    for (const o of on) {
      let r = this.relics.get(o.f);
      if (!r) this.relics.set(o.f, r = { born: now, gems: new Map(), x: o.f.x, y: o.y, by: o.by, quietUntil: 0 });
      r.x = o.f.x;
      r.y = o.y + Math.sin(t * 2.2 + o.f.x * 0.01) * 1.6;
      r.by = o.by;
      if (now < r.quietUntil) continue;
      const has = new Set(o.effects.map((e) => e.gem));
      for (const k of [...r.gems.keys()]) if (!has.has(k)) r.gems.delete(k);
      for (const e of o.effects) if (!r.gems.has(e.gem)) r.gems.set(e.gem, now);
      const s = SIZE * Phaser.Math.Easing.Back.Out(Math.min(1, (now - r.born) / POP_MS));
      const a = Math.min(1, o.f.alpha) * Math.min(1, (now - r.born) / 120);
      if (s <= 0.02) continue;
      // Pendants first: their chains run up behind the plate.
      for (const p of PENDANT) {
        const e = o.effects.find((q) => q.gem === p);
        if (!e) continue;
        const q = SOCKET[p], px = r.x + (q.x + Math.sin(t * 2 + q.x) * 1.2) * s, py = r.y + q.y * s;
        g.lineStyle(1.4, GOLD.mid, a);
        g.lineBetween(r.x + q.x * 0.7 * s, r.y + 6 * s, px, py);
        drawSocket(g, px, py, q.r * s, a);
        facet(g, px, py, q.r * s, p, a, e.fill ?? 1, t);
      }
      drawPlate(g, r.x, r.y, s, a, t, r.gems.size);
      for (const p of PLATE) {
        const q = SOCKET[p], px = r.x + q.x * s, py = r.y + q.y * s;
        drawSocket(g, px, py, q.r * s, a);
        const e = o.effects.find((w) => w.gem === p);
        if (!e) continue;
        const age = now - (r.gems.get(p) ?? now), pop = 1 + 0.8 * Math.max(0, 1 - age / 260);
        // About to run out: it flickers.
        const low = e.leftMs !== undefined && e.leftMs < 900 && Math.sin(now * 0.03) < 0 ? 0.35 : 1;
        facet(g, px, py, q.r * s * pop, p, a * low, e.fill ?? 1, t);
        if (age < 260) { g.lineStyle(1.5, GEM[p].lit, 1 - age / 260); g.strokeCircle(px, py, q.r + age * 0.05); }
      }
      const d = Math.hypot(ptr.x - r.x, ptr.y - r.y);
      if (d < best) { best = d; read = { f: o.f, x: r.x, y: r.y, effects: o.effects }; }
    }
    for (const s of this.shatters) this.drawShatter(g, s, now);
    this.hovered = read?.f ?? null;
    this.drawPanel(read);
  }

  private drawShatter(g: Gfx, s: Shatter, now: number): void {
    const k = (now - s.born) / SHATTER_MS, sec = (now - s.born) / 1000, a = 1 - k * k;
    if (k < 0.3) {
      const f = 1 - k / 0.3;
      g.fillStyle(GOLD.hot, 0.8 * f);
      g.fillCircle(s.x, s.y, 8 + (1 - f) * (22 + s.n * 4));
      g.lineStyle(3 * f, GOLD.lit, f);
      g.strokeCircle(s.x, s.y, 14 + (1 - f) * (34 + s.n * 6));
    }
    for (const p of s.shards) {
      const x = s.x + p.x + p.vx * sec, y = s.y + p.y + p.vy * sec + 260 * sec * sec, r = p.rot + p.spin * sec;
      const at = (d: number, q: number): [number, number] => [x + Math.cos(r + q) * d, y + Math.sin(r + q) * d];
      const [ax, ay] = at(p.size, 0), [bx, by] = at(p.size * 0.8, 2.2), [cx, cy] = at(p.size * 0.7, 4);
      g.fillStyle(p.color, a);
      g.fillTriangle(ax, ay, bx, by, cx, cy);
      g.lineStyle(p.gem ? 1 : 0.8, p.lit, a * 0.9);
      g.lineBetween(ax, ay, bx, by);
    }
  }

  private drawPanel(read: { x: number; y: number; effects: RelicEffect[] } | null): void {
    if (!read) {
      this.panel?.clear();
      for (const t of this.texts) t.setVisible(false);
      return;
    }
    const scene = this.scene();
    if (!this.panel) this.panel = scene.add.graphics().setDepth(24);
    const pg = this.panel;
    pg.clear();
    const W = 236, PAD = 10;
    const m = scene.cameras.main, cam = { x: m.scrollX, y: m.scrollY, right: m.scrollX + scene.scale.width, bottom: m.scrollY + scene.scale.height };
    const lines = read.effects.map((e) => ({ e, name: `${e.name}${e.leftMs !== undefined ? `  ${(Math.max(0, e.leftMs) / 1000).toFixed(1)}s` : ''}` }));
    let n = 0;
    const text = (str: string, size: number, color: string, bold: boolean): Phaser.GameObjects.Text => {
      let t = this.texts[n++];
      if (!t) this.texts.push(t = scene.add.text(0, 0, '', { fontFamily: 'Arial', fontSize: '11px', color: '#fff', wordWrap: { width: W - PAD * 2 - 18 } }).setDepth(24.1));
      if (t.text !== str) t.setText(str);
      const st = bold ? 'bold' : 'normal';
      if (t.style.color !== color || t.style.fontStyle !== st || t.style.fontSize !== `${size}px`) t.setStyle({ color, fontStyle: st, fontSize: `${size}px` });
      return t.setVisible(true);
    };
    let h = PAD;
    const rows = lines.map(({ e, name }) => {
      const a = text(name, 12, '#fff2b8', true), b = text(e.text, 11, '#d8d8e0', false);
      const y = h;
      h += a.height + b.height + 7;
      return { e, a, b, y };
    });
    h += PAD - 7;
    for (let i = n; i < this.texts.length; i++) this.texts[i].setVisible(false);
    // To the side of the relic with room, and never off the screen.
    const right = read.x + 32 + W < cam.right - 4;
    const x = right ? read.x + 32 : Math.max(cam.x + 4, read.x - 32 - W);
    const y = Phaser.Math.Clamp(read.y - 24, cam.y + 4, Math.max(cam.y + 4, cam.bottom - h - 64));
    pg.fillStyle(0x0c0a08, 0.93);
    pg.fillRoundedRect(x, y, W, h, 6);
    pg.lineStyle(3, GOLD.dark, 1);
    pg.strokeRoundedRect(x, y, W, h, 6);
    pg.lineStyle(1.2, GOLD.lit, 1);
    pg.strokeRoundedRect(x + 1, y + 1, W - 2, h - 2, 5);
    for (const r of rows) {
      r.a.setPosition(x + PAD + 18, y + r.y);
      r.b.setPosition(x + PAD + 18, y + r.y + r.a.height);
      facet(pg, x + PAD + 5, y + r.y + 8, 5.4, r.e.gem, 1, r.e.fill ?? 1, 0);
    }
  }
}
