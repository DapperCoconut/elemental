import { MOSAIC } from '../../elements/kits/GlassVisuals';
import { lighten } from '../../ui';
import { FLOOR_Y, W } from './GlassCourses';
import { FEET, HURT_R } from './GlassMove';
import { hash, poly, pool, splinter, type G, type Pt } from './GlassTiles';

/** What they do to you. Each is shown from `born` and lands at `at`, and where it is after that depends on the clock alone. */

export type Strike =
  /** Along the floor, to be jumped: the sweep of the sword (`big`), or splinters running out from a blow. Stops at `end`. */
  | { kind: 'wave'; born: number; at: number; x: number; dir: 1 | -1; speed: number; end: number; h: number; w: number; big: boolean; ghost?: boolean }
  /** Straight down, right through everything, at `x`. */
  | { kind: 'fall'; born: number; at: number; x: number; w: number }
  /** A splinter thrown in a line. */
  | { kind: 'shot'; born: number; at: number; x: number; y: number; a: number; speed: number; ghost?: boolean }
  /** A pane let go from the roof. It breaks on whatever it meets, `end`. */
  | { kind: 'rain'; born: number; at: number; x: number; speed: number; end: number };

const FALL_FOR = 0.16, TOP = 52;
export const COST: Record<Strike['kind'], number> = { wave: 0.09, fall: 0.11, shot: 0.065, rain: 0.075 };

const waveX = (s: Extract<Strike, { kind: 'wave' }>, t: number): number => s.x + s.dir * s.speed * (t - s.at);
const past = (s: Extract<Strike, { kind: 'wave' }>, x: number): boolean => (s.dir > 0 ? x > s.end : x < s.end);
const rainY = (s: Extract<Strike, { kind: 'rain' }>, t: number): number => TOP + s.speed * (t - s.at);

export function strikes(s: Strike, x: number, y: number, t: number): boolean {
  if (t < s.at) return false;
  switch (s.kind) {
    case 'wave': { const w = waveX(s, t); return !past(s, w) && Math.abs(x - w) < s.w / 2 + 8 && y + FEET > FLOOR_Y - s.h && y < FLOOR_Y + 12; }
    case 'fall': return t < s.at + FALL_FOR && Math.abs(x - s.x) < s.w / 2 + 8;
    case 'shot': return Math.hypot(x - s.x - Math.cos(s.a) * s.speed * (t - s.at), y - s.y - Math.sin(s.a) * s.speed * (t - s.at)) < 7 + HURT_R;
    case 'rain': { const d = rainY(s, t); return d < s.end && Math.abs(x - s.x) < 27 && Math.abs(y - d) < 24; }
  }
}

export function spent(s: Strike, t: number): boolean {
  if (t < s.at) return false;
  switch (s.kind) {
    case 'wave': return past(s, waveX(s, t));
    case 'fall': return t > s.at + 0.5;
    case 'shot': { const x = s.x + Math.cos(s.a) * s.speed * (t - s.at), y = s.y + Math.sin(s.a) * s.speed * (t - s.at); return x < -30 || x > W + 30 || y < -30 || y > FLOOR_Y + 6; }
    case 'rain': return rainY(s, t) > s.end;
  }
}

/** Where it came to an end, for the splinters. */
export function endOf(s: Strike, t: number): Pt { switch (s.kind) { case 'wave': return [s.end, FLOOR_Y - 14]; case 'fall': return [s.x, FLOOR_Y - 10]; case 'shot': return [s.x + Math.cos(s.a) * s.speed * (t - s.at), Math.min(FLOOR_Y, s.y + Math.sin(s.a) * s.speed * (t - s.at))]; case 'rain': return [s.x, s.end]; } }

export function drawStrike(g: G, s: Strike, t: number): void {
  const k = Math.min(1, (t - s.born) / Math.max(0.01, s.at - s.born)), soon = t < s.at, u = t - s.at;
  switch (s.kind) {
    case 'wave': {
      const A = s.ghost ? 0.6 : 1;
      if (soon) {
        // The strip of floor it is coming along, filling the way it will run.
        const len = (s.end - s.x) * k, x0 = Math.min(s.x, s.x + len), y = FLOOR_Y - s.h; if (!s.big) return;
        g.fillStyle(s.ghost ? 0xcfe8ff : 0xff6a58, (0.1 + k * 0.14) * A); g.fillRect(x0, y, Math.abs(len), s.h); g.lineStyle(2, s.ghost ? 0xffffff : 0xffb0a0, (0.35 + k * 0.5) * A); g.lineBetween(x0, y, x0 + Math.abs(len), y);
        for (let i = 0; i < 6; i++) { const x = s.x + s.dir * (((t * 260 + i * 130) % 780)); if (Math.abs(x - s.x) > Math.abs(len)) continue; g.lineBetween(x - s.dir * 9, y + 8, x, y + s.h / 2); g.lineBetween(x, y + s.h / 2, x - s.dir * 9, y + s.h - 8); }
        return;
      }
      const x = waveX(s, t);
      if (s.big) {
        for (let i = 0; i < 6; i++) { const q: Pt[] = [], r = s.h * (1 - i * 0.1), bx = x - s.dir * i * 24; for (let j = 0; j <= 8; j++) { const a = (j / 8) * 1.7 - 0.2; q.push([bx + s.dir * Math.cos(a) * r * 0.75, FLOOR_Y - Math.sin(a) * r]); } for (let j = 8; j >= 0; j--) { const a = (j / 8) * 1.7 - 0.2; q.push([bx + s.dir * (Math.cos(a) * r * 0.34 - 8), FLOOR_Y - Math.sin(a) * r * 0.86]); } g.fillStyle(i ? MOSAIC[(i * 2) % 7] : 0xffffff, (0.95 - i * 0.15) * A); poly(g, q); }
        for (let i = 0; i < 4; i++) splinter(g, x - s.dir * (20 + i * 22), FLOOR_Y - 8 - hash(i + Math.floor(t * 20)) * s.h, t * 9 + i, 14, MOSAIC[i], 0.9 * A);
      } else for (let i = 0; i < 7; i++) { const bx = x - s.dir * (i * 9 - 18), h = s.h * (1.15 - Math.abs(i - 2) * 0.19) * Math.min(1, u * 8); splinter(g, bx, FLOOR_Y - h * 0.42, -Math.PI / 2 + s.dir * 0.32 + (hash(i) - 0.5) * 0.3, h * 1.1, i === 2 ? 0xffffff : MOSAIC[i % 7], 1 - i * 0.07); }
      return;
    }
    case 'fall': {
      const h = FLOOR_Y - TOP;
      if (soon) {
        g.fillStyle(0xfff0c0, 0.06 + k * 0.16); g.fillRect(s.x - s.w / 2, TOP, s.w, h); g.lineStyle(2, 0xffd98a, 0.4 + k * 0.6); const w = (s.w / 2) * (2.2 - k * 1.2); g.lineBetween(s.x - w, TOP, s.x - w, FLOOR_Y); g.lineBetween(s.x + w, TOP, s.x + w, FLOOR_Y);
        const y = TOP + 20 - k * 26; splinter(g, s.x, y + 30, Math.PI / 2, 110, 0xdffaff, 0.35 + k * 0.6); return;
      }
      const f = Math.min(1, u / 0.07), A = Math.max(0, 1 - Math.max(0, u - FALL_FOR) / 0.34);
      g.fillStyle(0xffffff, 0.5 * A); g.fillRect(s.x - s.w * 0.36 * A, TOP, s.w * 0.72 * A, h * f);
      splinter(g, s.x, TOP + h * f - 118, Math.PI / 2, 188, 0xdffaff, A); pool(g, s.x, FLOOR_Y, 80 * A, 26 * A, 0xfff0c0, 0.7 * A); return;
    }
    case 'shot': {
      const c = Math.cos(s.a), n = Math.sin(s.a);
      if (soon) { g.lineStyle(1.6, s.ghost ? 0xffffff : 0xffb0d8, 0.2 + k * 0.5); for (let i = 0; i < 14; i++) { const d = 30 + i * 44 + ((t * 60) % 44); g.lineBetween(s.x + c * d, s.y + n * d, s.x + c * (d + 20), s.y + n * (d + 20)); } splinter(g, s.x + c * 10 * k, s.y + n * 10 * k, s.a + (1 - k) * 4, 30 * k, 0xf07ab8, k); return; }
      const x = s.x + c * s.speed * u, y = s.y + n * s.speed * u; for (let i = 3; i > 0; i--) splinter(g, x - c * i * 12, y - n * i * 12, s.a, 28 - i * 5, 0x4fb3e8, 0.32 - i * 0.08); splinter(g, x, y, s.a, 34, s.ghost ? 0xcfe8ff : 0xf07ab8, 1); return;
    }
    case 'rain': {
      if (soon) { g.fillStyle(0xbff4ff, 0.05 + k * 0.1); g.fillRect(s.x - 19, TOP, 38, s.end - TOP); g.lineStyle(2, 0xbff4ff, 0.3 + k * 0.6); g.lineBetween(s.x - 19, s.end, s.x + 19, s.end); }
      const y = soon ? TOP + Math.sin(t * 50) * 2 * k : rainY(s, t), a = soon ? k : 1, i = Math.floor(hash(s.x) * 7), tilt = soon ? 0 : Math.sin(u * 9) * 0.25, co = Math.cos(tilt), si = Math.sin(tilt), at = (p: number, q: number): Pt => [s.x + p * co - q * si, y + p * si + q * co];
      g.fillStyle(0x1a2029, a); poly(g, [at(-20, -15), at(20, -15), at(20, 15), at(-20, 15)]);
      for (let j = 0; j < 4; j++) { const p = (j % 2) * 19 - 18, q = Math.floor(j / 2) * 14 - 13; g.fillStyle(lighten(MOSAIC[(i + j * 2) % 7], 0.12), a); poly(g, [at(p, q), at(p + 17, q), at(p + 17, q + 12), at(p, q + 12)]); g.fillStyle(0xffffff, 0.4 * a); poly(g, [at(p, q), at(p + 17, q), at(p, q + 9)]); }
    }
  }
}
