import { clamp01, type Rule, type View } from '../../JourneyScript';
import { edgePts, fillPts, wobble } from '../kit';

/** Low ground: an ellipse the sea takes at high water. */
export interface Low { x: number; y: number; rx: number; ry: number }
export interface TideData { low?: Low[]; /** Which way deep water drags, px/s. */ pull?: { x: number; y: number }; /** Seconds for a whole tide. */ cycle?: number; /** Seconds into it on arrival. */ from?: number; /** No tide here: say nothing about one. */ still?: boolean }

const CYCLE = 46;
const data = (v: View): TideData => (v.def.data ?? {}) as TideData;
/** Shares of a tide: out until .46, coming in until .58, high until .84, going out. */
const OUT = 0.46, IN = 0.58, HIGH = 0.84;

/** 0 (out) to 1 (high water), read off the isle's clock by anybody. */
export function tideLevel(v: View): number {
  const k = v.isle[0] ?? 0;
  return k < OUT ? 0 : k < IN ? (k - OUT) / (IN - OUT) : k < HIGH ? 1 : 1 - (k - HIGH) / (1 - HIGH);
}
/** Seconds until the water next starts to come in; negative while it is in. */
export function untilFlood(v: View): number { const k = v.isle[0] ?? 0; return (OUT - k) * (data(v).cycle ?? CYCLE); }

export function inWater(v: View, x: number, y: number): boolean {
  const l = tideLevel(v);
  if (l < 0.08) return false;
  const s = 0.3 + 0.7 * l;
  return (data(v).low ?? []).some((q) => ((x - q.x) / (q.rx * s)) ** 2 + ((y - q.y) / (q.ry * s)) ** 2 < 1);
}

/** THE TIDE. `v`: [how far through this tide]. */
export const tide: Rule = {
  begin: (h) => { const d = data(h); h.v[0] = (d.from ?? 0) / (d.cycle ?? CYCLE); },
  tick: (h) => {
    const was = h.v[0], d = data(h);
    h.v[0] = (was + h.dt / (d.cycle ?? CYCLE)) % 1;
    if (d.still || !d.low?.length) return;
    if (was < OUT - 0.05 && h.v[0] >= OUT - 0.05) h.sfx('train-horn', 0.35);
    if (was < OUT && h.v[0] >= OUT) h.sfx('rain', 0.7);
    if (was < HIGH && h.v[0] >= HIGH) h.sfx('bubble', 0.6);
  },
  // The living wade. The drowned are at home.
  speed: (v, who, x, y) => { const l = tideLevel(v); return l > 0.08 && inWater(v, x, y) ? (who < 0 ? 1 + 0.2 * l : 1 - 0.42 * l) : 1; },
  drift: (v, x, y, who) => { const p = data(v).pull, l = tideLevel(v); return p && who >= 0 && l > 0.6 && inWater(v, x, y) ? { x: p.x * l, y: p.y * l } : null; },
  gauge: (v) => {
    const d = data(v), k = v.isle[0] ?? 0, c = d.cycle ?? CYCLE;
    if (d.still || !d.low?.length) return null;
    if (k < OUT) { const s = Math.ceil((OUT - k) * c); return { label: `TIDE IN ${s}s`, k: k / OUT, color: 0x6ac8ff, urgent: s <= 4 }; }
    if (k < IN) return { label: 'THE TIDE IS COMING IN', k: 1, color: 0x2a8aff, urgent: true };
    if (k < HIGH) return { label: `HIGH WATER ${Math.ceil((HIGH - k) * c)}s`, k: 1 - (k - IN) / (HIGH - IN), color: 0x2a6aff };
    return { label: 'GOING OUT', k: 0.1, color: 0x6ac8ff };
  },
  paint: ({ g, hi, v, t }) => {
    const l = tideLevel(v), d = data(v), k = v.isle[0] ?? 0;
    (d.low ?? []).forEach((q, i) => {
      // Where it will come to: a wet line on the ground, brighter when it is on its way.
      const soon = k < OUT && (OUT - k) * (d.cycle ?? CYCLE) < 4.5;
      const rim = wobble(q.x, q.y, q.rx, q.ry, 0, i * 2.3);
      fillPts(g, rim, 0x06222e, 0.2);
      edgePts(g, rim, 2.5, soon ? 0x9ae0ff : 0x3a7a94, soon ? 0.55 + 0.4 * Math.sin(t * 9) : 0.4);
      if (l < 0.02) return;
      const s = 0.3 + 0.7 * l, at = (f: number) => wobble(q.x, q.y, q.rx * s * f, q.ry * s * f, t, i * 2.3);
      fillPts(g, at(1), 0x1a5a7c, 0.62 * clamp01(l * 2)); fillPts(g, at(0.86), 0x124a70, 0.5 * l); fillPts(g, at(0.62), 0x0c3860, 0.5 * l);
      edgePts(g, at(1), 5, 0xe8fbff, 0.75 * clamp01(l * 2)); edgePts(g, at(0.94), 2, 0x9adcf4, 0.5 * l);
      // Over their knees.
      fillPts(hi, at(0.97), 0x3a90b8, 0.2 * l);
      for (let n = 0; n < 9; n++) {
        const a = n * 2.4 + i, r = (0.2 + ((n * 7) % 10) / 14) * s, wx = q.x + Math.cos(a) * q.rx * r + Math.sin(t * 0.8 + n) * 10, wy = q.y + Math.sin(a) * q.ry * r, w = 16 + Math.sin(t * 1.7 + n * 2) * 9;
        hi.lineStyle(2.5, 0xc8f2ff, 0.45 * l); hi.beginPath(); hi.arc(wx, wy, w, Math.PI * 1.15, Math.PI * 1.85); hi.strokePath();
      }
      if (d.pull && l > 0.6) for (let n = 0; n < 5; n++) { // Which way it drags.
        const u = (t * 0.5 + n / 5) % 1, len = Math.hypot(d.pull.x, d.pull.y) || 1, ux = d.pull.x / len, uy = d.pull.y / len;
        const px = q.x + ux * (u - 0.5) * q.rx * 1.3 - uy * ((n % 3) - 1) * q.ry * 0.5, py = q.y + uy * (u - 0.5) * q.ry * 1.3 + ux * ((n % 3) - 1) * q.rx * 0.5;
        hi.lineStyle(3, 0xe8fbff, 0.6 * Math.sin(u * Math.PI)); hi.lineBetween(px - ux * 18, py - uy * 18, px, py); hi.lineBetween(px, py, px - ux * 8 - uy * 6, py - uy * 8 + ux * 6); hi.lineBetween(px, py, px - ux * 8 + uy * 6, py - uy * 8 - ux * 6);
      }
    });
  },
};
