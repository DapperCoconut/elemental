import { FLOOR, HANDS, VoidEvent } from './VoidTypes';

/**
 * His attacks (and his minions') as every machine plays them: an event, a clock, and where it hurts at each moment. No
 * randomness in here, so everybody sees the same thing; `hits` is asked about each machine's own fighters.
 */

export interface Move {
  k: VoidEvent; t: number; v: number[];
  /** Party slots it has already caught (a part that can hit twice adds 10). */
  hit: Set<number>;
  /** Set once the blow has landed, for the sound and the shake. */
  landed: number;
}

export const newMove = (k: VoidEvent, v: number[]): Move => ({ k, v, t: 0, hit: new Set(), landed: 0 });

export const PUNCH_R = 88, RING_SPEED = 0.36, RING_MAX = 440, WAVE_SPEED = 0.3, WAVE_GAP = 760, SWEEP_MS = 850, SWEEP_H = 50;
export const FALL_R = 46, BIG_R = 76, FALL_GAP = 120, BITE_MS = 430, LASER_MS = 1000, LASER_ON = 380, STOMP_MS = 700, STOMP_R = 104;
export const SLAM_X = [330, 870], SLAM_Y = 296;

/** How long it lasts, start to finish. */
export function lasts(m: Move): number {
  const v = m.v;
  switch (m.k) {
    case 'punch': return v[3] + RING_MAX / RING_SPEED;
    case 'slam': return v[0] + (FLOOR.b + 40 - SLAM_Y) / WAVE_SPEED + (v[1] - 1) * WAVE_GAP;
    case 'sweep': return v[2] + SWEEP_MS + 350;
    case 'fall': return v[0] + ((v.length - 2) / 2) * FALL_GAP + 400;
    case 'bite': return BITE_MS + 220;
    case 'bolt': return 3600;
    case 'laser': return LASER_MS + LASER_ON + 150;
    case 'stomp': return STOMP_MS + 300;
    case 'ring': return v[2] + v[3] / RING_SPEED;
    default: return 0;
  }
}

export const isMove = (k: VoidEvent): boolean => lasts(newMove(k, [0, 1, 0, 1, 0, 0])) > 0;

/** The pieces of a rock fall: when each lands, and where. */
export const fallAt = (m: Move, i: number): { x: number; y: number; at: number } => ({ x: m.v[2 + i * 2], y: m.v[3 + i * 2], at: m.v[0] + i * FALL_GAP });
export const fallCount = (m: Move): number => Math.floor((m.v.length - 2) / 2);
export const sweepX = (m: Move): number => { const k = Math.max(0, Math.min(1, (m.t - m.v[2]) / SWEEP_MS)), e = k * k * (3 - 2 * k), x = FLOOR.l - 60 + (FLOOR.r - FLOOR.l + 120) * e; return m.v[0] > 0 ? x : 1200 - x; };
export const boltAt = (m: Move): { x: number; y: number } => ({ x: m.v[0] + Math.cos(m.v[2]) * m.v[3] * (m.t / 1000), y: m.v[1] + Math.sin(m.v[2]) * m.v[3] * (m.t / 1000) });
export const waveY = (m: Move, i: number): number => SLAM_Y + (m.t - m.v[0] - i * WAVE_GAP) * WAVE_SPEED;

/** What it does to somebody at (x, y) this instant. `air`: they are off the ground. */
export function hits(m: Move, slot: number, x: number, y: number, air: boolean): number {
  const { v, t } = m, once = (key: number, n: number): number => { if (m.hit.has(key)) return 0; m.hit.add(key); return n; };
  const ring = (cx: number, cy: number, from: number, max: number, n: number): number => {
    const r = (t - from) * RING_SPEED;
    return t > from && r < max && !air && Math.abs(Math.hypot(x - cx, y - cy) - r) < 17 ? once(slot + 10, n) : 0;
  };
  switch (m.k) {
    case 'punch': {
      const a = t - v[3];
      if (a >= 0 && a < 130 && Math.hypot(x - v[1], y - v[2]) < PUNCH_R) { m.hit.add(slot + 10); return once(slot, 64); }
      return ring(v[1], v[2], v[3], RING_MAX, 32);
    }
    case 'slam': {
      const a = t - v[0];
      if (a >= 0 && a < 130 && SLAM_X.some((sx) => Math.hypot(x - sx, y - SLAM_Y) < PUNCH_R + 8)) return once(slot, 64);
      for (let i = 0; i < v[1]; i++) { const w = waveY(m, i); if (a > i * WAVE_GAP && !air && Math.abs(y - w) < 14) return once(slot + 10 * (i + 1), 34); }
      return 0;
    }
    case 'sweep': return t > v[2] && t < v[2] + SWEEP_MS && Math.abs(y - v[1]) < SWEEP_H && Math.abs(x - sweepX(m)) < 74 ? once(slot, 56) : 0;
    case 'fall': {
      const r = v[1] ? BIG_R : FALL_R;
      for (let i = 0; i < fallCount(m); i++) { const f = fallAt(m, i), a = t - f.at; if (a >= 0 && a < 110 && Math.hypot(x - f.x, y - f.y) < r) return once(slot + 10 * i, v[1] ? 62 : 38); }
      return 0;
    }
    case 'bite': return t > BITE_MS && t < BITE_MS + 120 && Math.hypot(x - v[0] - Math.cos(v[2]) * 30, y - v[1] - Math.sin(v[2]) * 30) < 46 ? once(slot, 15) : 0;
    case 'bolt': { const b = boltAt(m); return !m.landed && Math.hypot(x - b.x, y - b.y) < 27 ? (m.landed = 1, once(slot, v[4] || 14)) : 0; }
    case 'laser': {
      if (t < LASER_MS || t > LASER_MS + LASER_ON) return 0;
      const dx = x - v[0], dy = y - v[1], along = dx * Math.cos(v[2]) + dy * Math.sin(v[2]), off = Math.abs(dy * Math.cos(v[2]) - dx * Math.sin(v[2]));
      return along > 0 && off < 28 ? once(slot, 40) : 0;
    }
    case 'stomp': return t > STOMP_MS && t < STOMP_MS + 120 && Math.hypot(x - v[0], y - v[1]) < STOMP_R ? once(slot, 34) : 0;
    case 'ring': return ring(v[0], v[1], v[2], v[3], 26);
    default: return 0;
  }
}

/** For the bots: which way to run from it, or 'jump'. Null when it is nothing to them yet. */
export function danger(m: Move, x: number, y: number): { x: number; y: number } | 'jump' | null {
  const { v, t } = m;
  const from = (cx: number, cy: number, r: number): { x: number; y: number } | null => { const dx = x - cx, dy = y - cy, d = Math.hypot(dx, dy) || 1; return d < r + 26 ? { x: dx / d, y: dy / d } : null; };
  const ring = (cx: number, cy: number, at: number, max: number): 'jump' | null => { const r = (t - at) * RING_SPEED, gap = Math.hypot(x - cx, y - cy) - r; return t > at && r < max && gap > 0 && gap < 62 ? 'jump' : null; };
  switch (m.k) {
    case 'punch': return t < v[3] ? from(v[1], v[2], PUNCH_R) : ring(v[1], v[2], v[3], RING_MAX);
    case 'ring': return ring(v[0], v[1], v[2], v[3]);
    case 'slam': {
      if (t < v[0]) return from(SLAM_X[0], SLAM_Y, PUNCH_R) ?? from(SLAM_X[1], SLAM_Y, PUNCH_R);
      for (let i = 0; i < v[1]; i++) { const gap = y - waveY(m, i); if (t > v[0] + i * WAVE_GAP && gap > 0 && gap < 52) return 'jump'; }
      return null;
    }
    case 'sweep': return t < v[2] + SWEEP_MS && Math.abs(y - v[1]) < SWEEP_H + 24 ? { x: 0, y: (y >= v[1] && v[1] < FLOOR.b - 90) || v[1] < FLOOR.t + 90 ? 1 : -1 } : null;
    case 'fall': { for (let i = 0; i < fallCount(m); i++) { const f = fallAt(m, i); if (t < f.at) { const d = from(f.x, f.y, v[1] ? BIG_R : FALL_R); if (d) return d; } } return null; }
    case 'laser': {
      if (t > LASER_MS + LASER_ON) return null;
      const dx = x - v[0], dy = y - v[1], along = dx * Math.cos(v[2]) + dy * Math.sin(v[2]), off = dy * Math.cos(v[2]) - dx * Math.sin(v[2]);
      return along > 0 && Math.abs(off) < 46 ? { x: -Math.sin(v[2]) * (off >= 0 ? 1 : -1), y: Math.cos(v[2]) * (off >= 0 ? 1 : -1) } : null;
    }
    case 'stomp': return t < STOMP_MS ? from(v[0], v[1], STOMP_R) : null;
    case 'bolt': { const b = boltAt(m), dx = x - b.x, dy = y - b.y, along = dx * Math.cos(v[2]) + dy * Math.sin(v[2]), off = dy * Math.cos(v[2]) - dx * Math.sin(v[2]); return along > 0 && along < 190 && Math.abs(off) < 32 ? { x: -Math.sin(v[2]) * (off >= 0 ? 1 : -1), y: Math.cos(v[2]) * (off >= 0 ? 1 : -1) } : null; }
    default: return null;
  }
}

/** Where his hand `h` is and how clenched, given everything he is doing. */
export function handPose(h: 0 | 1, moves: readonly Move[], tired: number, time: number): { x: number; y: number; fist: number; up: number } {
  const rest = HANDS[h], out = { x: rest.x + Math.sin(time / 1100 + h * 2) * 7, y: rest.y + Math.sin(time / 900 + h) * 5 + tired * 12, fist: 0, up: 0 };
  const go = (x: number, y: number, t: number, tele: number, back: number): void => {
    // Up over the spot, held there, then down.
    const lift = Math.min(1, t / (tele * 0.55)), drop = Math.max(0, Math.min(1, (t - tele + 110) / 110)), ret = Math.max(0, Math.min(1, (t - tele - back) / 420)), k = lift * lift * (3 - 2 * lift) * (1 - ret);
    out.x += (x - out.x) * k; out.y += (y - out.y) * k;
    out.up = k * (1 - drop) * 96; out.fist = Math.max(out.fist, k);
    out.y -= out.up;
  };
  for (const m of moves) {
    const v = m.v;
    if (m.k === 'punch' && (v[0] ? 1 : 0) === h) go(v[1], v[2] - 14, m.t, v[3], 420);
    else if (m.k === 'slam') go(SLAM_X[h], SLAM_Y - 14, m.t, v[0], 500 + (v[1] - 1) * WAVE_GAP);
    else if (m.k === 'sweep' && (v[0] > 0 ? 0 : 1) === h) {
      const k = Math.min(1, m.t / (v[2] * 0.7)) * (1 - Math.max(0, Math.min(1, (m.t - v[2] - SWEEP_MS) / 350)));
      out.x += (sweepX(m) - out.x) * k; out.y += (v[1] - out.y) * k;
    }
  }
  return out;
}
