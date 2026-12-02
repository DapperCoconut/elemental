import Phaser from 'phaser';
import { Fighter } from '../../entities/Fighter';

export interface BlockCircle { x: number; y: number; r: number; }

/**
 * Keep a fighter out of a set of solid circles without ever trapping it.
 *
 * Every circle the body is inside offers exit points on its rim (straight out first, then a ring
 * of angles). The nearest exit that is clear of *every* circle and inside the world bounds wins,
 * so a body caught between two overlapping walls, or between a wall and the arena edge, is set
 * down somewhere it can actually stand instead of being shoved back and forth. If no clear spot
 * exists the body is left alone so it can walk out on its own. Velocity is kept except for the
 * part pointing back into the circle it was pushed out of, so a body on a rim slides around it.
 *
 * Returns true when the body was moved.
 */
export function blockOutOfCircles(
  scene: Phaser.Scene, t: Fighter, circles: readonly BlockCircle[],
): boolean {
  const inside = (x: number, y: number, c: BlockCircle): boolean =>
    (x - c.x) * (x - c.x) + (y - c.y) * (y - c.y) < c.r * c.r - 0.01;
  const hits = circles.filter((c) => inside(t.x, t.y, c));
  if (hits.length === 0) return false;

  const b = t.body as Phaser.Physics.Arcade.Body | null;
  const wb = scene.physics.world.bounds;
  const rx = (b?.halfWidth ?? 22) + 1;
  const ry = (b?.halfHeight ?? 22) + 1;
  const clear = (x: number, y: number): boolean =>
    x >= wb.left + rx && x <= wb.right - rx && y >= wb.top + ry && y <= wb.bottom - ry
    && !circles.some((c) => inside(x, y, c));

  let best: { x: number; y: number; nx: number; ny: number; d2: number } | null = null;
  const consider = (c: BlockCircle, a: number): void => {
    const nx = Math.cos(a), ny = Math.sin(a);
    const r = c.r + 0.5;
    const x = c.x + nx * r, y = c.y + ny * r;
    const d2 = (x - t.x) * (x - t.x) + (y - t.y) * (y - t.y);
    if (best && d2 >= best.d2) return;
    if (!clear(x, y)) return;
    best = { x, y, nx, ny, d2 };
  };
  for (const c of hits) {
    const dx = t.x - c.x, dy = t.y - c.y;
    const base = dx * dx + dy * dy > 0.25 ? Math.atan2(dy, dx) : Math.random() * Math.PI * 2;
    consider(c, base);
    for (let k = 1; k <= 24; k++) {
      consider(c, base + k * (Math.PI / 24));
      consider(c, base - k * (Math.PI / 24));
    }
  }
  if (!best) return false;
  const p: { x: number; y: number; nx: number; ny: number } = best;

  const vx = b?.velocity.x ?? 0;
  const vy = b?.velocity.y ?? 0;
  t.setPosition(p.x, p.y);
  if (b) {
    b.reset(p.x, p.y);
    const out = vx * p.nx + vy * p.ny;
    b.setVelocity(out < 0 ? vx - out * p.nx : vx, out < 0 ? vy - out * p.ny : vy);
  }
  return true;
}
