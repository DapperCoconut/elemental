import { Sfx } from '../../audio';
import { deed } from '../Deeds';
import { can } from '../Ladders';
import { xpAt } from '../Materials';
import { doneToday, level, markToday, tool } from '../Skills';
import { cache, flotsam, greatCache } from './Haul';
import { clamp, type Dot, type G, gap, type Pt, type Sea, type SeaPart, TAU, wrap } from './Parts';
import { isWater, maySail, SEA_H, SEA_W, seaAt, SIDE_SEAS, tierAt } from './Waters';

/**
 * Currents: a road of light with rings on it. Sail through the rings in order; each one throws the ship on to the next, and the last has a
 * cache in it. Lose the road and it is there again, from its first ring, a little later.
 */

const RING = 74, LOST = 560, STEP = 225;
type Way = 'plain' | 'fork' | 'dark' | 'wild' | 'great';
interface Current {
  id: string; way: Way; rings: Pt[]; tier: number;
  /** The two ends of a fork: the long way, then the better cache. */
  ends?: [Pt[], Pt[]]; took?: 0 | 1;
  /** Ridden so far, and when the last ring was. */
  i: number; at: number; rest: number; chain: number;
  flash: number;
}
/** How far off the bow a point is. */
const off = (p: Pt, s: Sea): number => Math.abs(wrap(Math.atan2(p.y - s.y, p.x - s.x) - s.heading));
interface Whirl extends Pt { left: { a: number; r: number; tokens: string[] }[]; id: string; tier: number }

export class Currents implements SeaPart {
  list: Current[] = [];
  private whirls: Whirl[] = [];
  /** The one being ridden. */
  on: Current | null = null;

  constructor(private s: Sea) {
    if (!can('current')) return;
    const r = s.rng(11), add = (x: number, y: number, n: number, o: { a?: number; way?: Way } = {}): Current | null => {
      if (!s.clear(x, y, 90)) return null;
      const c = this.make(x, y, o.a ?? r() * TAU, n, r, o.way ?? this.someWay(r, x, y), `cur${this.list.length}`);
      return c;
    };
    // One that starts a few lengths off the bow, and a long one from the Sailmaker's own quay.
    const near = { x: s.x + Math.cos(s.heading) * 420, y: s.y + Math.sin(s.heading) * 420 };
    if (!s.returned) add(near.x, near.y, s.court === 'sailmaker' ? 11 : 7, { a: s.heading, way: s.court === 'sailmaker' && can('current-fork') ? 'fork' : 'plain' });
    for (let i = 0; i < 60 && this.list.length < 15; i++) add(r() * SEA_W, r() * SEA_H, 7 + Math.floor(r() * 4));
    for (const q of SIDE_SEAS) for (let i = 0, n = 0; i < 20 && n < 2; i++) if (add(q.box.x0 + r() * (q.box.x1 - q.box.x0), q.box.y0 + r() * (q.box.y1 - q.box.y0), 7)) n++;
    if (can('current-cross')) for (const c of [...this.list]) if (c.way === 'plain' && this.whirls.length < 4) this.cross(c, r);
    if (can('current-great') && !doneToday('great-current')) this.great();
    this.list = this.list.filter((c) => !s.done.has(c.id));
  }

  private someWay(r: () => number, x: number, y: number): Way {
    const k = r(), dark = can('current-dark') && (seaAt(x, y)?.id === 'dark' || k < 0.2);
    return dark ? 'dark' : can('current-wild') && k < 0.4 ? 'wild' : can('current-fork') && k < 0.7 ? 'fork' : 'plain';
  }

  /** A winding line of rings over clear water, or null where there is no room for one. */
  private line(x: number, y: number, a: number, n: number, r: () => number, tight = 1): Pt[] | null {
    const side = seaAt(x, y)?.id ?? null;
    for (let go = 0; go < 14; go++) {
      const out: Pt[] = [{ x, y }];
      let h = a + (go ? (r() - 0.5) * (1 + go * 0.3) : 0), bend = (r() - 0.5) * 0.5 * tight;
      for (let i = 1; i < n; i++) {
        if (r() < 0.35) bend = (r() - 0.5) * 0.8 * tight;
        h += bend;
        const p = out[i - 1], q = { x: p.x + Math.cos(h) * STEP, y: p.y + Math.sin(h) * STEP };
        if (!this.s.clear(q.x, q.y, 90) || !isWater(q.x, q.y) || (seaAt(q.x, q.y)?.id ?? null) !== side) break;
        out.push(q);
      }
      if (out.length === n) return out;
    }
    return null;
  }

  private make(x: number, y: number, a: number, n: number, r: () => number, way: Way, id: string, chain = 0): Current | null {
    const rings = this.line(x, y, a, way === 'fork' ? Math.ceil(n / 2) : n, r);
    if (!rings) return null;
    const c: Current = { id, way, rings, tier: tierAt(x, y), i: 0, at: 0, rest: 0, chain, flash: 0 };
    if (way === 'fork') {
      const e = rings[rings.length - 1], p = rings[rings.length - 2], h = Math.atan2(e.y - p.y, e.x - p.x);
      const long = this.line(e.x, e.y, h - 0.75, 7, r, 0.5), good = this.line(e.x, e.y, h + 0.75, 4, r, 1.6);
      if (long && good) c.ends = [long.slice(1), good.slice(1)]; else c.way = 'plain';
    }
    this.list.push(c);
    return c;
  }

  /** A second current laid over the middle of the first, and a whirl where they meet. */
  private cross(c: Current, r: () => number): void {
    const m = Math.floor(c.rings.length / 2), p = c.rings[m], q = c.rings[m - 1], h = Math.atan2(p.y - q.y, p.x - q.x) + Math.PI / 2;
    const back = this.line(p.x, p.y, h + Math.PI, 4, r, 0.4), on = this.line(p.x, p.y, h, 4, r, 0.4), id = `whirl:${c.id}`;
    if (!back || !on || this.s.done.has(id)) return;
    this.list.push({ id: `x${c.id}`, way: 'plain', rings: [...back.slice(1).reverse(), ...on], tier: c.tier, i: 0, at: 0, rest: 0, chain: 0, flash: 0 });
    this.whirls.push({ ...p, id, tier: c.tier, left: Array.from({ length: 9 }, (_, i) => ({ a: i * TAU / 9 * 2, r: 46 + i * 13, tokens: i === 0 ? ['crate:treasure-rare'] : flotsam(c.tier) })) });
  }

  /** Once a day, round half the sea: a great arc through open water, its rings far apart. */
  private great(): void {
    const s = this.s, cx = SEA_W / 2, cy = SEA_H / 2, from = Math.atan2((s.y - cy) / 0.75, s.x - cx), rings: Pt[] = [];
    for (let i = 0; i < 26; i++) {
      const a = from + 0.12 + i * Math.PI / 25;
      // Where land is in the way, the road swings in past it.
      for (let k = 1; k > 0.3; k -= 0.04) { const p = { x: cx + Math.cos(a) * 4300 * k, y: cy + Math.sin(a) * 3200 * k }; if (s.clear(p.x, p.y, 110)) { rings.push(p); break; } }
    }
    if (rings.length > 18) this.list.push({ id: 'great', way: 'great', rings, tier: clamp(1 + Math.floor(level('seafaring') / 20), 1, 5), i: 0, at: 0, rest: 0, chain: 0, flash: 0 });
  }

  private next(c: Current): Pt | undefined {
    const n = c.rings.length;
    if (c.i < n) return c.rings[c.i];
    return c.ends && c.took !== undefined ? c.ends[c.took][c.i - n] : undefined;
  }
  private total(c: Current): number { return c.rings.length + (c.ends ? c.ends[c.took ?? 0].length : 0); }

  step(dt: number): void {
    const s = this.s;
    for (const c of this.list) {
      c.flash = Math.max(0, c.flash - dt * 2); c.rest = Math.max(0, c.rest - dt);
      if (c.rest || (this.on && this.on !== c)) continue;
      // At a fork, the first ring sailed through is the choice.
      if (c.ends && c.took === undefined && c.i === c.rings.length) { const k = c.ends.findIndex((e) => gap(e[0], s) < RING); if (k >= 0) c.took = k as 0 | 1; }
      const q = this.next(c);
      if (q && gap(q, s) < RING + s.deck.halfBeam * 0.5) { this.ring(c, q); continue; }
      if (c !== this.on) continue;
      const aim = q ?? [...c.ends!].sort((a, b) => off(a[0], s) - off(b[0], s))[0][0], d = gap(aim, s) || 1;
      // The road carries the ship: a shove along it, and everything she has of her own on top.
      const pull = c.way === 'great' ? 190 : 125;
      s.push.x += (aim.x - s.x) / d * pull; s.push.y += (aim.y - s.y) / d * pull; s.boost = Math.max(s.boost, c.way === 'great' ? 1.7 : 1.45);
      if (c.way === 'wild' && q) { const k = 34 + c.i * 3, nx = q.x + (q.x - s.x) / d * k * dt + Math.cos(s.t * 1.3 + c.i) * 30 * dt, ny = q.y + (q.y - s.y) / d * k * dt + Math.sin(s.t * 1.1 + c.i) * 30 * dt; if (s.clear(nx, ny, 60)) { q.x = nx; q.y = ny; } }
      if (d > (c.way === 'great' ? 760 : LOST) || s.t - c.at > 11) this.lose(c);
    }
    for (const w of this.whirls) {
      if (s.done.has(w.id)) continue;
      for (const f of w.left) {
        f.a += dt * (1.9 - f.r * 0.006);
        const x = w.x + Math.cos(f.a) * f.r, y = w.y + Math.sin(f.a) * f.r * 0.8;
        if (Math.hypot(x - s.x, y - s.y) < 36 + s.deck.halfBeam) { f.r = -1; s.award(f.tokens, x, y, { xp: xpAt(w.tier, 3) }); Sfx.play('splash'); }
      }
      w.left = w.left.filter((f) => f.r > 0);
      const d = gap(w, s);
      if (d < 190 && d > 20) { const a = Math.atan2(s.y - w.y, s.x - w.x) + Math.PI / 2; s.push.x += Math.cos(a) * 70; s.push.y += Math.sin(a) * 70; }
      if (!w.left.length) s.done.add(w.id);
    }
  }

  private ring(c: Current, q: Pt): void {
    const s = this.s;
    if (!c.i) { this.on = c; s.say(c.way === 'great' ? ['The Great Current'] : c.way === 'wild' ? ['A wild current: the rings run from you'] : ['A current']); }
    c.i++; c.at = s.t; c.flash = 1;
    Sfx.play('crystal-chime', { rate: Math.min(2, 0.8 + c.i * 0.09), volume: 0.8 });
    s.spray(q.x, q.y, 14, c.way === 'great' ? 0xffe08a : 0x9af0ff, 190);
    s.xp(xpAt(c.tier, 1.2));
    // The long way of a fork has flotsam in its rings.
    if (c.took === 0 && c.i > c.rings.length) s.award(flotsam(c.tier), q.x, q.y);
    if (c.i < this.total(c) || (c.ends && c.took === undefined)) return;
    this.finish(c, q);
  }

  private finish(c: Current, q: Pt): void {
    const s = this.s, great = c.way === 'great', best = c.took === 1;
    this.on = null; s.done.add(c.id); this.list = this.list.filter((x) => x !== c);
    Sfx.play('reward-big'); s.spray(q.x, q.y, 34, 0xffe08a, 260); s.cameras.main.shake(120, 0.003);
    s.burstCrate(q.x, q.y);
    s.award(great ? greatCache(c.tier) : cache(c.tier, c.chain, best), q.x, q.y, { xp: xpAt(c.tier, (great ? 150 : 15 + c.rings.length) * (1 + c.chain * 0.4)) });
    if (great) markToday('great-current');
    s.say(deed('current', 1, s.isleNear()));
    if (!great && can('current-long') && c.chain < 3 && Math.random() < 0.5) {
      const p = c.rings[c.rings.length - 2], n = this.make(q.x + Math.cos(s.heading) * 160, q.y + Math.sin(s.heading) * 160, Math.atan2(q.y - p.y, q.x - p.x), 7 + c.chain, s.rng(c.i + 90 + this.list.length), c.way === 'fork' ? 'plain' : c.way, `${c.id}+`, c.chain + 1);
      if (n) { s.say([`It runs on. A bigger cache at the end: ${n.chain + 1} in a row`], '#ffe08a'); Sfx.play('unlock'); }
    }
  }

  private lose(c: Current): void { this.on = null; c.i = 0; c.took = undefined; c.rest = 5; this.s.say(['You lost the current'], '#a8c4d8'); Sfx.play('ui-denied', { volume: 0.5 }); }

  /** Can this ring be seen? A dark current only shows where the lantern falls. */
  private shown(c: Current, p: Pt): number {
    if (c.way !== 'dark') return 1;
    return tool('shiplamp') ? clamp(1.5 - gap(p, this.s) / 330, 0, 1) : 0;
  }

  under(g: G, t: number): void {
    const s = this.s;
    for (const c of this.list) {
      if (c.rest || (this.on && this.on !== c)) continue;
      const col = c.way === 'great' ? 0xffe08a : c.way === 'dark' ? 0xb08aff : c.way === 'wild' ? 0xff9ac8 : 0x8aeaff;
      const road = (pts: Pt[], from: number, warm = false): void => {
        const k = warm ? 0xffd24a : col;
        for (let i = Math.max(0, from); i < pts.length; i++) {
          const p = pts[i], q = pts[i + 1], see = this.shown(c, p);
          if (see > 0 && s.inView(p.x, p.y, 90)) {
            const first = i === from, r = RING * (0.8 + (first ? 0.06 * Math.sin(t * 6) : 0));
            g.fillStyle(k, (first ? 0.2 : 0.09) * see); g.fillCircle(p.x, p.y, r);
            g.lineStyle(first ? 7 : 4, k, (first ? 0.9 : 0.5) * see); g.strokeCircle(p.x, p.y, r);
            g.lineStyle(2, 0xffffff, (first ? 0.9 : 0.35) * see); g.strokeCircle(p.x, p.y, r - 5);
            for (let b = 0; b < 6; b++) { const a = t * 1.6 + b * TAU / 6; g.fillStyle(0xffffff, 0.85 * see); g.fillCircle(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r, first ? 4.5 : 3); }
          }
          // Arrowheads running along the water.
          if (q) for (let b = 0; b < 4; b++) {
            const f = (b / 4 + t * 0.55) % 1, x = p.x + (q.x - p.x) * f, y = p.y + (q.y - p.y) * f, v = this.shown(c, { x, y });
            if (v <= 0 || !s.inView(x, y, 30)) continue;
            const a = Math.atan2(q.y - p.y, q.x - p.x), w = 20;
            g.lineStyle(9, k, 0.16 * v); g.lineBetween(x - Math.cos(a) * 40, y - Math.sin(a) * 40, x, y);
            g.lineStyle(4, k, 0.5 * v * Math.sin(f * Math.PI)); g.lineBetween(x + Math.cos(a + 2.5) * w, y + Math.sin(a + 2.5) * w, x, y); g.lineBetween(x + Math.cos(a - 2.5) * w, y + Math.sin(a - 2.5) * w, x, y);
          }
        }
      };
      road(c.rings, c.i);
      if (c.ends) c.ends.forEach((e, k) => { if (c.took === undefined || c.took === k) road(e, Math.max(0, c.i - c.rings.length), k === 1); });
      const ends = c.ends ? c.ends.filter((_, k) => c.took === undefined || c.took === k) : [c.rings];
      ends.forEach((e) => { const p = e[e.length - 1]; if (this.shown(c, p) > 0 && s.inView(p.x, p.y, 80)) drawCache(g, p.x, p.y, t, c.ends && e === c.ends[1] ? 0xffd24a : col, c.chain); });
      // A dark one without a lantern is only a cold patch that turns.
      if (c.way === 'dark' && !c.i) { const p = c.rings[0]; if (s.inView(p.x, p.y, 90)) for (let b = 0; b < 3; b++) { g.lineStyle(3, 0x2a1a4a, 0.5); g.beginPath(); g.arc(p.x, p.y, 20 + b * 18, t + b * 2, t + b * 2 + 3.4); g.strokePath(); } }
    }
    for (const w of this.whirls) {
      if (s.done.has(w.id) || !s.inView(w.x, w.y, 220)) continue;
      for (let arm = 0; arm < 4; arm++) { g.lineStyle(5, 0xd8f6ff, 0.28); g.beginPath(); for (let i = 0; i < 22; i++) { const r = 12 + i * 8, a = t * 1.8 + arm * TAU / 4 - i * 0.16, x = w.x + Math.cos(a) * r, y = w.y + Math.sin(a) * r * 0.8; if (i) g.lineTo(x, y); else g.moveTo(x, y); } g.strokePath(); }
      g.fillStyle(0x06202e, 0.8); g.fillEllipse(w.x, w.y, 46, 36);
      for (const f of w.left) s.drawCrate(g, w.x + Math.cos(f.a) * f.r, w.y + Math.sin(f.a) * f.r * 0.8, 11, f.tokens[0].startsWith('crate') ? 0xffd24a : 0xa8743a);
    }
  }

  hud(): void {
    const c = this.on;
    if (c) this.s.goalText(`${c.way === 'great' ? 'The Great Current' : 'Current'}   ${c.i}/${this.total(c)}${c.ends && c.took === undefined ? '   gold ring: better cache   blue: the long way' : ''}`, 0x9af0ff);
    else if (this.list.some((x) => x.way === 'dark' && !tool('shiplamp') && gap(x.rings[0], this.s) < 120)) this.s.goalText(`Something runs under here. It takes a Ship's Lantern to see it`, 0xb08aff);
  }

  dots(): Dot[] {
    return this.on ? [] : [...this.list.map((c): Dot => ({ ...c.rings[0], kind: 'current', color: c.way === 'great' ? 0xffe08a : c.way === 'dark' ? 0xb08aff : 0x8aeaff, name: c.way === 'great' ? 'The Great Current' : 'Current', far: c.way === 'great' ? 99999 : 1500, lead: c.way === 'great', dim: !maySail(c.rings[0].x, c.rings[0].y) })),
      ...this.whirls.filter((w) => !this.s.done.has(w.id)).map((w): Dot => ({ x: w.x, y: w.y, kind: 'current', color: 0xffffff, name: 'Whirl', far: 1700 }))];
  }
}

function drawCache(g: G, x: number, y0: number, t: number, c: number, chain: number): void {
  const y = y0 + Math.sin(t * 2.4) * 3, r = 15 + chain * 4;
  for (let i = 0; i < 3; i++) { g.fillStyle(c, 0.1); g.fillCircle(x, y, r * (2.6 - i * 0.55)); }
  for (let i = 0; i < 4; i++) { const a = t * 0.8 + i * TAU / 4; g.fillStyle(0xffffff, 0.14); g.fillTriangle(x, y, x + Math.cos(a) * r * 3, y + Math.sin(a) * r * 3, x + Math.cos(a + 0.2) * r * 3, y + Math.sin(a + 0.2) * r * 3); }
  g.fillStyle(0x1e120a, 1); g.fillRoundedRect(x - r - 2, y - r * 0.8 - 2, r * 2 + 4, r * 1.6 + 4, 5);
  g.fillStyle(0x8a5a2e, 1); g.fillRoundedRect(x - r, y - r * 0.8, r * 2, r * 1.6, 4); g.fillStyle(0xb07a42, 1); g.fillRoundedRect(x - r, y - r * 0.8, r * 2, r * 0.7, 4);
  g.fillStyle(0xffd24a, 1); for (const k of [-0.62, 0.5]) g.fillRect(x + k * r, y - r * 0.8, r * 0.18, r * 1.6);
  g.fillCircle(x, y, r * 0.24); g.fillStyle(0x3a2410, 1); g.fillCircle(x, y, r * 0.1);
}
