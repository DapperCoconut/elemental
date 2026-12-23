import type { Pt, Rect, Solid } from './JourneyTypes';

/**
 * Walking on a journey screen: what is solid, how a body is pushed back out of it, and the way
 * round it. Pure geometry, no Phaser, so `.check-journeys.mjs` can run it in Node.
 */

/** A journey room. The arena is this big on a journey: see `JourneyView`. */
export const NAV_W = 1200;
export const NAV_H = 800;
const CELL = 20;
const COLS = NAV_W / CELL;
const ROWS = NAV_H / CELL;
/** Bodies are 40 across; this is what keeps a path off the corners. */
const CLEAR = 15;
/** A barricade in the way costs the dead about as much as a long walk round. */
const BARRICADE_COST = 220;
/** The part of the screen that is floor: under the HUD, over the tray. */
export const PLAY: Rect = { x: 32, y: 84, w: 1136, h: 644 };

const FAR = 1e9;

export function insideSolid(s: Solid, x: number, y: number, pad = 0): boolean {
  if (s.kind === 'circle') return Math.hypot(x - s.x, y - s.y) < s.r + pad;
  return x > s.x - pad && x < s.x + s.w + pad && y > s.y - pad && y < s.y + s.h + pad;
}

export class JourneyNav {
  readonly solids: Solid[];
  private blocked = new Uint8Array(COLS * ROWS);
  private extra = new Uint16Array(COLS * ROWS);
  /** Cells you can walk to from the way in. */
  private reach = new Uint8Array(COLS * ROWS);
  private fields = new Map<string, { at: number; d: Float32Array }>();

  constructor(solids: Solid[], private enter: Pt) {
    this.solids = solids;
    this.rebuild();
  }

  rebuild(): void {
    for (let i = 0; i < this.blocked.length; i++) {
      const x = (i % COLS) * CELL + CELL / 2, y = Math.floor(i / COLS) * CELL + CELL / 2;
      const out = x < PLAY.x + 8 || x > PLAY.x + PLAY.w - 8 || y < PLAY.y + 4 || y > PLAY.y + PLAY.h - 4;
      this.blocked[i] = out || this.solids.some((s) => insideSolid(s, x, y, CLEAR)) ? 1 : 0;
    }
    this.fields.clear();
    const d = this.dijkstra([this.enter], false);
    for (let i = 0; i < d.length; i++) this.reach[i] = d[i] < FAR ? 1 : 0;
  }

  /** Standing barricades: the dead may path through them, at a price. */
  setBarricades(rects: Rect[]): void {
    this.extra.fill(0);
    for (const r of rects) {
      for (let i = 0; i < this.extra.length; i++) {
        const x = (i % COLS) * CELL + CELL / 2, y = Math.floor(i / COLS) * CELL + CELL / 2;
        if (x > r.x - 12 && x < r.x + r.w + 12 && y > r.y - 12 && y < r.y + r.h + 12) this.extra[i] = BARRICADE_COST;
      }
    }
    this.fields.clear();
  }

  private cell(x: number, y: number): number {
    const c = Math.max(0, Math.min(COLS - 1, Math.floor(x / CELL)));
    const r = Math.max(0, Math.min(ROWS - 1, Math.floor(y / CELL)));
    return r * COLS + c;
  }

  reachable(x: number, y: number): boolean { return this.reach[this.cell(x, y)] === 1; }

  /** The nearest spot that can be walked to. */
  nearest(x: number, y: number): Pt {
    if (this.reachable(x, y)) return { x, y };
    let best: Pt = this.enter, bd = Infinity;
    for (let i = 0; i < this.reach.length; i++) {
      if (!this.reach[i]) continue;
      const cx = (i % COLS) * CELL + CELL / 2, cy = Math.floor(i / COLS) * CELL + CELL / 2;
      const d = (cx - x) ** 2 + (cy - y) ** 2;
      if (d < bd) { bd = d; best = { x: cx, y: cy }; }
    }
    return best;
  }

  /** Steps to the nearest of `goals` from every cell. `dead`: barricades cost, rather than being open. */
  private dijkstra(goals: Pt[], dead: boolean): Float32Array {
    const dist = new Float32Array(COLS * ROWS).fill(FAR);
    // Costs are small whole numbers, so a ring of buckets beats a heap.
    const buckets: number[][] = [];
    const push = (i: number, d: number): void => { (buckets[d] ??= []).push(i); };
    for (const g of goals) {
      let i = this.cell(g.x, g.y);
      if (this.blocked[i]) i = this.openNear(i);
      if (i >= 0) { dist[i] = 0; push(i, 0); }
    }
    for (let d = 0; d < buckets.length; d++) {
      const b = buckets[d];
      if (!b) continue;
      for (const i of b) {
        if (dist[i] !== d) continue;
        const c = i % COLS, r = (i - c) / COLS;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            if (!dx && !dy) continue;
            const nc = c + dx, nr = r + dy;
            if (nc < 0 || nr < 0 || nc >= COLS || nr >= ROWS) continue;
            const j = nr * COLS + nc;
            if (this.blocked[j]) continue;
            // No cutting corners.
            if (dx && dy && (this.blocked[r * COLS + nc] || this.blocked[nr * COLS + c])) continue;
            const nd = d + (dx && dy ? 14 : 10) + (dead ? this.extra[j] : 0);
            if (nd < dist[j]) { dist[j] = nd; push(j, nd); }
          }
        }
      }
    }
    return dist;
  }

  private openNear(i: number): number {
    const c = i % COLS, r = (i - c) / COLS;
    for (let k = 1; k < 7; k++) {
      let best = -1, bd = Infinity;
      for (let dy = -k; dy <= k; dy++) {
        for (let dx = -k; dx <= k; dx++) {
          const nc = c + dx, nr = r + dy;
          if (nc < 0 || nr < 0 || nc >= COLS || nr >= ROWS) continue;
          const j = nr * COLS + nc;
          if (this.blocked[j]) continue;
          const d = dx * dx + dy * dy;
          if (d < bd) { bd = d; best = j; }
        }
      }
      if (best >= 0) return best;
    }
    return -1;
  }

  /** A shared distance field, refreshed at most every `ttl` ms. */
  field(key: string, goals: Pt[], now: number, dead = false, ttl = 220): Float32Array {
    const f = this.fields.get(key);
    if (f && now - f.at < ttl && now >= f.at) return f.d;
    if (this.fields.size > 40) this.fields.clear();
    const d = this.dijkstra(goals, dead);
    this.fields.set(key, { at: now, d });
    return d;
  }

  /** Which way to walk to get closer, or null when there is no way (or you are there). */
  dir(d: Float32Array, x: number, y: number): Pt | null {
    let i = this.cell(x, y);
    if (this.blocked[i]) { i = this.openNear(i); if (i < 0) return null; }
    const here = d[i];
    if (here >= FAR || here === 0) return null;
    // Look two steps ahead, so a walker rounds a corner instead of ticking along the grid.
    let at = i;
    for (let n = 0; n < 3; n++) {
      const c = at % COLS, r = (at - c) / COLS;
      let best = at;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nc = c + dx, nr = r + dy;
          if (nc < 0 || nr < 0 || nc >= COLS || nr >= ROWS) continue;
          if (dx && dy && (this.blocked[r * COLS + nc] || this.blocked[nr * COLS + c])) continue;
          const j = nr * COLS + nc;
          if (d[j] < d[best]) best = j;
        }
      }
      if (best === at) break;
      if (n > 0 && !this.sees(x, y, (best % COLS) * CELL + 10, Math.floor(best / COLS) * CELL + 10)) break;
      at = best;
    }
    const tx = (at % COLS) * CELL + CELL / 2 - x, ty = Math.floor(at / COLS) * CELL + CELL / 2 - y;
    const l = Math.hypot(tx, ty);
    return l < 1 ? null : { x: tx / l, y: ty / l };
  }

  cost(d: Float32Array, x: number, y: number): number { return d[this.cell(x, y)]; }

  /** Is the straight line walkable? Barricades count as walls when `dead`. */
  sees(x1: number, y1: number, x2: number, y2: number, dead = false): boolean {
    const n = Math.ceil(Math.hypot(x2 - x1, y2 - y1) / 10);
    for (let k = 1; k < n; k++) {
      const i = this.cell(x1 + ((x2 - x1) * k) / n, y1 + ((y2 - y1) * k) / n);
      if (this.blocked[i] || (dead && this.extra[i])) return false;
    }
    return true;
  }

  /** Push a round body out of everything solid. Null when it was already clear. */
  resolve(x: number, y: number, r: number, more: Rect[] = []): Pt | null {
    const x0 = x, y0 = y;
    for (let pass = 0; pass < 3; pass++) {
      let hit = false;
      for (const s of this.solids) {
        const p = pushOut(s, x, y, r);
        if (p) { x = p.x; y = p.y; hit = true; }
      }
      for (const s of more) {
        const p = pushOut({ kind: 'rect', ...s }, x, y, r);
        if (p) { x = p.x; y = p.y; hit = true; }
      }
      if (!hit) break;
    }
    x = Math.max(PLAY.x + r, Math.min(PLAY.x + PLAY.w - r, x));
    y = Math.max(PLAY.y + r, Math.min(PLAY.y + PLAY.h - r, y));
    // Thrown clean into a pocket nobody can walk out of: back to the nearest floor.
    if (this.solids.some((s) => insideSolid(s, x, y))) { const n = this.nearest(x0, y0); x = n.x; y = n.y; }
    return x === x0 && y === y0 ? null : { x, y };
  }
}

function pushOut(s: Solid, x: number, y: number, r: number): Pt | null {
  if (s.kind === 'circle') {
    const dx = x - s.x, dy = y - s.y, d = Math.hypot(dx, dy), min = s.r + r;
    if (d >= min) return null;
    if (d < 0.01) return { x: s.x, y: s.y + min };
    return { x: s.x + (dx / d) * min, y: s.y + (dy / d) * min };
  }
  const cx = Math.max(s.x, Math.min(s.x + s.w, x)), cy = Math.max(s.y, Math.min(s.y + s.h, y));
  const dx = x - cx, dy = y - cy, d2 = dx * dx + dy * dy;
  if (d2 >= r * r) return null;
  if (d2 > 0.0001) { const d = Math.sqrt(d2); return { x: cx + (dx / d) * r, y: cy + (dy / d) * r }; }
  // Dead centre: out by the nearest side.
  const l = x - s.x, rt = s.x + s.w - x, t = y - s.y, b = s.y + s.h - y, m = Math.min(l, rt, t, b);
  if (m === l) return { x: s.x - r, y };
  if (m === rt) return { x: s.x + s.w + r, y };
  if (m === t) return { x, y: s.y - r };
  return { x, y: s.y + s.h + r };
}
