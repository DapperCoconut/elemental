import { getArea } from '../../isles/IslesRegistry';
import { insideSolid, NAV_H, NAV_W } from './JourneyNav';
import type { Rect, ScreenDef, Solid } from './JourneyTypes';

/** Everything that stands in the way on a screen, in window coordinates: the isle's own walls and the screen's. */
export function screenSolids(def: ScreenDef): Solid[] {
  const out: Solid[] = [...(def.walls ?? [])];
  const area = def.backdrop ? undefined : getArea(def.area);
  if (area && def.at) {
    for (const s of area.solids) {
      const m = { ...s, x: s.x - def.at.x, y: s.y - def.at.y } as Solid;
      const b = m.kind === 'circle' ? { x: m.x - m.r, y: m.y - m.r, w: m.r * 2, h: m.r * 2 } : m;
      if (b.x > NAV_W || b.y > NAV_H || b.x + b.w < 0 || b.y + b.h < 0) continue;
      if (def.clear?.some((p) => insideSolid(m, p.x, p.y))) continue;
      out.push(m);
    }
  }
  return out;
}

/** The blockers still standing, given the bitmask of the ones that have gone. */
export function standingBlockers(def: ScreenDef, gone: number): Rect[] {
  return (def.blockers ?? []).filter((_, i) => !(gone & (1 << i))).map((b) => b.rect);
}
