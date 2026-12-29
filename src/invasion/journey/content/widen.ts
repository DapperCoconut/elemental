import { islesReady } from '../../../isles/IslesLoad';
import { getArea } from '../../../isles/IslesRegistry';
import { NAV_H, NAV_W } from '../JourneyNav';
import type { JourneyDef, ScreenDef } from '../JourneyTypes';

/**
 * Brandmark was written for 960×640 rooms. This gives each of its windows the extra floor round the
 * outside, moves everything in it to match, and takes the way out to the new edge. New isles are
 * written at full size and never need it.
 *
 * It reads the isle's own areas, which are downloaded after the game starts, so it is worked out when first asked for.
 */
export function widen(j: JourneyDef): JourneyDef {
  let done: JourneyDef['sections'] | null = null;
  return {
    ...j,
    get sections() {
      if (done) return done;
      const wide = j.sections.map((s) => ({ ...s, screens: s.screens.map(widenScreen) }));
      if (islesReady()) done = wide;
      return wide;
    },
  };
}

function widenScreen(def: ScreenDef): ScreenDef {
  const area = def.backdrop ? undefined : getArea(def.area), at = def.at ?? { x: 0, y: 0 };
  const slack = (v: number, more: number, size: number, view: number): number => Math.max(0, Math.min(size - view, v - more / 2));
  const ox = area ? slack(at.x, NAV_W - 960, area.w, NAV_W) : 0, oy = area ? slack(at.y, NAV_H - 640, area.h, NAV_H) : 0;
  const dx = area ? at.x - ox : 120, dy = area ? at.y - oy : 80;
  const move = (v: unknown): unknown => {
    if (Array.isArray(v)) return v.map(move);
    if (!v || typeof v !== 'object') return v;
    const o = v as Record<string, unknown>, out: Record<string, unknown> = {};
    for (const [k, q] of Object.entries(o)) out[k] = move(q);
    if (typeof o.x === 'number' && typeof o.y === 'number') { out.x = o.x + dx; out.y = o.y + dy; }
    return out;
  };
  const { at: _at, front, ...rest } = def, out = move(rest) as ScreenDef;
  if (area) out.at = { x: ox, y: oy };
  if (front) out.front = { ...front, reach: front.reach + { n: dy, s: NAV_H - 640 - dy, w: dx, e: NAV_W - 960 - dx }[front.from] };
  if (!def.backdrop && !out.ship) {
    const d = def.exit.dir;
    out.exit.x += d === 'e' ? NAV_W - 960 - dx : d === 'w' ? -dx : 0;
    out.exit.y += d === 's' ? NAV_H - 640 - dy : d === 'n' ? -dy : 0;
  }
  return out;
}
