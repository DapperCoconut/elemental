import Phaser from 'phaser';
import type { CrestStroke } from '../../data/charms/Crests';

/** Turning written strokes into points, shared by the runes and the crests. */

export interface Line { pts: Phaser.Math.Vector2[]; closed: boolean; fine: boolean; mastery: boolean; len: number; /** Points that need a round joint when stroked wide: ends and hard corners. */ joints: Phaser.Math.Vector2[] }

const RING_STEPS = 36;

export function toLines(strokes: CrestStroke[]): Line[] {
  const out: Line[] = [];
  for (const s of strokes) {
    for (const side of s.sides) {
      let pts: Phaser.Math.Vector2[];
      if (s.kind === 'ring') {
        const [[cx, cy], [ex]] = side;
        const r = ex - cx;
        pts = Array.from({ length: RING_STEPS }, (_, i) => {
          const a = (i / RING_STEPS) * Math.PI * 2 - Math.PI / 2;
          return new Phaser.Math.Vector2(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
        });
      } else if (s.kind === 'smooth' && side.length > 2) {
        pts = smooth(side, s.closed);
      } else {
        pts = side.map(([x, y]) => new Phaser.Math.Vector2(x, y));
      }
      let len = 0;
      for (let i = 1; i < pts.length; i++) len += pts[i].distance(pts[i - 1]);
      if (s.closed) len += pts[0].distance(pts[pts.length - 1]);
      const joints = s.kind === 'ring' ? [] : s.kind === 'straight' ? pts : s.closed ? [] : [pts[0], pts[pts.length - 1]];
      out.push({ pts, closed: s.closed, fine: s.fine, mastery: s.mastery, len, joints });
    }
  }
  return out;
}

/** Catmull-Rom through every point, wrapping when closed. */
function smooth(p: [number, number][], closed: boolean): Phaser.Math.Vector2[] {
  const n = p.length, out: Phaser.Math.Vector2[] = [], STEPS = 9;
  const at = (i: number): [number, number] => (closed ? p[(i + n) % n] : p[Math.max(0, Math.min(n - 1, i))]);
  const segs = closed ? n : n - 1;
  for (let i = 0; i < segs; i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    for (let k = 0; k < STEPS; k++) {
      const t = k / STEPS;
      out.push(new Phaser.Math.Vector2(Phaser.Math.CatmullRom(t, a[0], b[0], c[0], d[0]), Phaser.Math.CatmullRom(t, a[1], b[1], c[1], d[1])));
    }
  }
  if (!closed) out.push(new Phaser.Math.Vector2(p[n - 1][0], p[n - 1][1]));
  return out;
}

/** Stroke a line at (x, y) scaled by `k`; `from`/`to` draw only that share of its length. */
export function strokeLine(
  g: Phaser.GameObjects.Graphics, l: Line, x: number, y: number, k: number, w: number, color: number, alpha: number, from = 0, to = 1,
): void {
  if (alpha <= 0 || to <= from) return;
  g.lineStyle(w, color, alpha);
  const pts = l.closed ? [...l.pts, l.pts[0]] : l.pts;
  if (from <= 0 && to >= 1) {
    g.beginPath();
    pts.forEach((p, i) => (i ? g.lineTo(x + p.x * k, y + p.y * k) : g.moveTo(x + p.x * k, y + p.y * k)));
    if (l.closed) g.closePath();
    g.strokePath();
    return;
  }
  const a = from * l.len, b = to * l.len;
  let d = 0, open = false;
  g.beginPath();
  for (let i = 1; i < pts.length; i++) {
    const p = pts[i - 1], q = pts[i], sl = p.distance(q);
    const s = Math.max(a, d), e = Math.min(b, d + sl);
    if (e > s && sl > 0) {
      const t0 = (s - d) / sl, t1 = (e - d) / sl;
      if (!open) { g.moveTo(x + (p.x + (q.x - p.x) * t0) * k, y + (p.y + (q.y - p.y) * t0) * k); open = true; }
      g.lineTo(x + (p.x + (q.x - p.x) * t1) * k, y + (p.y + (q.y - p.y) * t1) * k);
    }
    d += sl;
  }
  g.strokePath();
}

/** A wide, opaque stroke with round joints. Opaque because see-through segments show every overlap. */
export function strokeWide(g: Phaser.GameObjects.Graphics, l: Line, x: number, y: number, k: number, w: number, color: number): void {
  strokeLine(g, l, x, y, k, w, color, 1);
  g.fillStyle(color, 1);
  for (const p of l.joints) g.fillCircle(x + p.x * k, y + p.y * k, w / 2);
}

export function mix(a: number, b: number, t: number): number {
  const ch = (s: number) => Math.round(((a >> s) & 255) + (((b >> s) & 255) - ((a >> s) & 255)) * t);
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}

/** Lift a colour until it glows on a dark ground; Shadow's own purple is nearly black. */
export function glowing(c: number): number {
  const lum = (x: number) => 0.3 * ((x >> 16) & 255) + 0.59 * ((x >> 8) & 255) + 0.11 * (x & 255);
  const top = Math.max((c >> 16) & 255, (c >> 8) & 255, c & 255, 1);
  let out = c;
  if (top < 210) {
    const f = 210 / top;
    out = (Math.min(255, ((c >> 16) & 255) * f) << 16) | (Math.min(255, ((c >> 8) & 255) * f) << 8) | Math.min(255, (c & 255) * f);
  }
  for (let i = 0; i < 8 && lum(out) < 110; i++) out = mix(out, 0xffffff, 0.12);
  return out;
}

export const CATEGORY_COLOR = { offense: 0xff6a48, defense: 0x58a6ff, support: 0x6fe08c } as const;
