import { dist } from '../../JourneyScript';
import type { Pt } from '../../JourneyTypes';

/** Steps round an oval hole: walk its rim, the short way, until there is a clear line. */
export function round2(p: Pt, to: Pt, holes: { x: number; y: number; rx: number; ry: number }[]): Pt {
  for (const q of holes) {
    const k = 1.22, u = (s: Pt): Pt => ({ x: (s.x - q.x) / (q.rx * k), y: (s.y - q.y) / (q.ry * k) }), a = u(p), b = u(to), dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy || 1;
    const f = Math.max(0, Math.min(1, -(a.x * dx + a.y * dy) / l2)), c = Math.hypot(a.x + dx * f, a.y + dy * f);
    if (c >= 0.97 || f <= 0.02) continue;
    const an = Math.atan2(a.y, a.x), bn = Math.atan2(b.y, b.x), turn = ((bn - an + Math.PI * 3) % (Math.PI * 2)) - Math.PI, step = an + Math.sign(turn || 1) * Math.min(0.75, Math.abs(turn)), r = 1.16;
    const w = { x: q.x + Math.cos(step) * q.rx * k * r, y: q.y + Math.sin(step) * q.ry * k * r };
    if (dist(p, w) > 6) return w;
  }
  return { x: to.x, y: to.y };
}
