import { hashStr, mulberry } from '../../isles/art/IsleArt';
import type { JourneyNav } from './JourneyNav';
import { NAV_H, NAV_W, PLAY } from './JourneyNav';
import type { HazardDef, Pt, Rect, ScreenDef } from './JourneyTypes';

/**
 * Hazards run off the screen's clock and nothing else, so the host and every guest see the same
 * burst from the same grate at the same moment without a word being sent about it.
 */

export type JetPhase = 'off' | 'warn' | 'on';
const JET_WARN = 620;
export const BOMB_WARN = 1300;

export function jetPhase(h: Extract<HazardDef, { kind: 'jet' }>, clock: number): JetPhase {
  if (clock < 0) return 'off';
  const p = (clock + (h.offset ?? 0)) % h.period;
  if (p < h.on) return 'on';
  return p > h.period - JET_WARN ? 'warn' : 'off';
}

export interface Bomb { id: number; x: number; y: number; r: number; color: number; /** 0–1 through its warning. */ k: number; /** Milliseconds until it lands (negative: since). */ left: number }

/** Bombs in the air (or just landed) at `clock`. */
export function bombsAt(def: ScreenDef, nav: JourneyNav, clock: number): Bomb[] {
  const out: Bomb[] = [];
  for (const h of def.hazards ?? []) {
    if (h.kind !== 'bombs' || clock < 0) continue;
    const seed = hashStr(def.id);
    for (let i = Math.max(1, Math.floor((clock - 300) / h.every)); i <= Math.floor((clock + BOMB_WARN) / h.every); i++) {
      const left = i * h.every - clock;
      if (left > BOMB_WARN || left < -300) continue;
      const r = mulberry(seed + i * 7919);
      let p: Pt = { x: NAV_W / 2, y: NAV_H / 2 };
      for (let k = 0; k < 14; k++) {
        p = { x: PLAY.x + 30 + r() * (PLAY.w - 60), y: PLAY.y + 30 + r() * (PLAY.h - 60) };
        if (nav.reachable(p.x, p.y)) break;
      }
      if (!nav.reachable(p.x, p.y)) p = nav.nearest(p.x, p.y);
      out.push({ id: i, x: p.x, y: p.y, r: h.r ?? 60, color: h.color ?? 0xff6a2a, k: 1 - Math.max(0, left) / BOMB_WARN, left });
    }
  }
  return out;
}

/** The lava's edge as a rectangle, `px` in from its side of the screen. */
export function frontRect(def: ScreenDef, px: number): Rect | null {
  if (!def.front || px <= 0) return null;
  switch (def.front.from) {
    case 'n': return { x: 0, y: 0, w: NAV_W, h: PLAY.y + px };
    case 's': return { x: 0, y: PLAY.y + PLAY.h - px, w: NAV_W, h: NAV_H };
    case 'w': return { x: 0, y: 0, w: PLAY.x + px, h: NAV_H };
    default: return { x: PLAY.x + PLAY.w - px, y: 0, w: NAV_W, h: NAV_H };
  }
}

export const inRect = (r: Rect, x: number, y: number, pad = 0): boolean =>
  x > r.x - pad && x < r.x + r.w + pad && y > r.y - pad && y < r.y + r.h + pad;
