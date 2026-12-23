import Phaser from 'phaser';
import type { ArenaScene } from '../ArenaScene';
import type { PlayerHpGauge } from '../../ui/CombatHud';

interface Parts {
  fill: Phaser.GameObjects.Rectangle;
  under: Phaser.GameObjects.Rectangle;
  shield: Phaser.GameObjects.Rectangle;
  text: Phaser.GameObjects.Text;
  /** A Graphics over the fill, for the comb. */
  marks: Phaser.GameObjects.Graphics;
  gauge?: PlayerHpGauge;
  w: number;
  h: number;
}

const HONEY_LIT = 0xffbf3c;
const HONEY = 0xd99518;
const LOW = 0xe0402f;
const WAX_RIM = 0x5a3f16;
const GILT = 0xffd23a;
const CELL_BG = 0x2a1e10;
const DEAD = 0x14110d;

/** A pointy-topped hexagon, squashed to fit a bar `h` tall. */
function hex(g: Phaser.GameObjects.Graphics, cx: number, cy: number, rx: number, ry: number): void {
  const pts: Phaser.Geom.Point[] = [];
  for (let i = 0; i < 6; i++) {
    const a = Math.PI / 6 + (i / 6) * Math.PI * 2;
    pts.push(new Phaser.Geom.Point(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry));
  }
  g.fillPoints(pts, true);
}

/**
 * Wax (the swarm): the big top-of-screen health bar as a honeycomb — one cell per bee, left to
 * right. A cell fills with honey from the bottom as far as its bee is healthy (red when it is
 * nearly gone), rims gold while the bee carries the comb's bonus health, goes dark when the bee is
 * dead, and dims while the bee is away from the swarm (in the comb, out on a job). The readout
 * says how many bees are left and which formation they fly in. Returns true when it drew the bar;
 * false when the player is not a swarm (the comb is cleared and the normal bar draws as usual).
 */
export function updateSwarmHpBar(arena: ArenaScene, p: Parts): boolean {
  const pl = arena.player;
  const cells = pl?.waxCells;
  if (!pl || !cells || !cells.length) {
    p.marks.clear().setVisible(false);
    return false;
  }
  const maxHp = Math.max(1, pl.maxHp);
  const hp = Math.max(0, pl.hp);
  const frac = Math.min(1, hp / maxHp);
  // The plain fill stays underneath, dark, so the gauge's ghost and gloss still read the total.
  p.fill.setSize(p.w * frac, p.h).setFillStyle(0x3a2a12, 1);
  p.under.setSize(0, p.h);
  const shieldRatio = pl.shieldHp > 0 ? Math.min(pl.shieldHp / maxHp, 1 - frac) : 0;
  p.shield.x = p.fill.x + p.w * frac;
  p.shield.setSize(p.w * shieldRatio, p.h);
  p.gauge?.update(arena.time.now, frac, 0, shieldRatio, frac > 0.5 ? HONEY_LIT : frac > 0.25 ? HONEY : LOW);

  const g = p.marks.clear().setVisible(true);
  const left = p.fill.x;
  const cy = p.fill.y;
  const n = cells.length;
  const slot = p.w / n;
  const rx = slot * 0.56;
  const ry = p.h * 0.62;
  for (let i = 0; i < n; i++) {
    const c = cells[i];
    const cx = left + slot * (i + 0.5);
    g.fillStyle(c.bonus ? GILT : WAX_RIM, 1);
    hex(g, cx, cy, rx, ry);
    g.fillStyle(c.dead ? DEAD : CELL_BG, 1);
    hex(g, cx, cy, rx * 0.8, ry * 0.8);
    if (c.dead) continue;
    const f = Phaser.Math.Clamp(c.frac, 0, 1);
    const col = f > 0.5 ? HONEY_LIT : f > 0.25 ? HONEY : LOW;
    g.fillStyle(col, c.away ? 0.55 : 1);
    // Honey level: a hex shrunk toward the bottom of the cell as the bee loses health.
    const k = 0.25 + 0.75 * f;
    hex(g, cx, cy + ry * 0.8 * (1 - k), rx * 0.8 * (0.55 + 0.45 * k), ry * 0.8 * k);
    g.fillStyle(0xffffff, c.away ? 0.15 : 0.3);
    g.fillEllipse(cx - rx * 0.2, cy - ry * 0.35, rx * 0.5, ry * 0.22);
  }

  const alive = cells.filter((c) => !c.dead).length;
  const sh = pl.shieldHp > 0 ? `  +${Math.ceil(pl.shieldHp)} 🛡` : '';
  const ch = pl.shieldCharges > 0 ? `  ✦${pl.shieldCharges}` : '';
  p.text.setText(`🐝${alive}  ${Math.ceil(hp)} / ${Math.ceil(maxHp)}  ${pl.waxFormation}${sh}${ch}`);
  return true;
}
