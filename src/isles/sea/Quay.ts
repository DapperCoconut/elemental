import { Sfx } from '../../audio';
import { drawSailor } from '../../skills/seafaring/GulperArt';
import { cargoRows, shipRows, specialRows, trawlRows } from '../../skills/seafaring/TradeRows';
import { deliver } from '../../skills/seafaring/TradeRules';
import { yardOf, type Yard } from '../../skills/seafaring/Yards';
import { SK } from '../../skills/Skills';
import { Coop } from '../net/IslesCoop';
import * as Save from '../IslesSave';
import type { SpotKind } from '../trades/Spots';
import type { TradeHost } from '../trades/TradeWorld';
import { setTrip } from './Runes';
import { shipFaults } from './ShipBlocks';

/** The quay of a seafaring court: ships, cargo and the sea, without walking back to the port. */

type G = Phaser.GameObjects.Graphics;

function cast(h: TradeHost): void {
  const fault = shipFaults(Save.S().boat.cells)[0], at = h.at();
  h.ledger.close();
  if (Coop.isGuest) { h.say(['Only the host charts the course. Wait on the quay.']); return; }
  if (fault) { h.say([fault]); return; }
  Coop.send({ k: 'sea', dest: 'oblivion' });
  setTrip(null);
  h.leave('OblivionScene', { area: h.def.id, pos: { x: Math.round(at.x), y: Math.round(at.y) } });
}
const yard = (h: TradeHost): void => { const at = h.at(); h.ledger.close(); h.leave('ShipyardScene', { area: h.def.id, pos: { x: Math.round(at.x), y: Math.round(at.y) } }); };

/** A stone quay with a basin cut into it, and a ship of the court's own colours tied up. Its feet are at (x, y); all of it is behind that. */
function drawQuay(g: G, y0: Yard, x: number, y: number, t: number, near: boolean): void {
  const bob = Math.sin(t * 1.2) * 2.5, sway = Math.sin(t * 0.9) * 0.02, W = 118;
  // The basin, and light moving in it.
  g.fillStyle(0x000000, 0.25); g.fillEllipse(x + 6, y + 4, W * 2.2, 40); g.fillStyle(0x3a3e48, 1); g.fillRoundedRect(x - W, y - 74, W * 2, 76, 12); g.fillStyle(0x8a909c, 1); g.fillRoundedRect(x - W + 3, y - 72, W * 2 - 6, 68, 10); g.fillStyle(y0.water ?? 0x174a62, 1); g.fillRoundedRect(x - W + 13, y - 64, W * 2 - 26, 44, 8); g.fillStyle(y0.water === undefined ? 0x2a7a98 : 0xffffff, y0.water === undefined ? 0.6 : 0.08); g.fillRoundedRect(x - W + 13, y - 64, W * 2 - 26, 12, 6);
  for (let i = 0; i < 9; i++) { const q = (t * 0.2 + i * 0.13) % 1; g.fillStyle(0xbfeaff, (y0.water === undefined ? 0.4 : 0.18) * Math.sin(q * Math.PI)); g.fillEllipse(x - W + 30 + ((i * 53) % (W * 2 - 60)), y - 54 + (i % 4) * 9, 18 + q * 10, 3); }
  // Planks along the front, on posts of the court's own wood.
  g.fillStyle(0x24160c, 1); g.fillRect(x - W - 4, y - 22, W * 2 + 8, 21); g.fillStyle(0x9a6e42, 1); g.fillRect(x - W - 2, y - 20, W * 2 + 4, 15); g.fillStyle(0xc89a64, 0.6); g.fillRect(x - W - 2, y - 20, W * 2 + 4, 3); g.lineStyle(1.5, 0x5a3c20, 1); for (let i = 0; i < 15; i++) g.lineBetween(x - W + i * 17, y - 20, x - W + i * 17, y - 5);
  // The ship.
  const sx = x - 22, sy = y - 32 + bob, P = (u: number, v: number): Phaser.Geom.Point => ({ x: sx + u - v * sway * 9, y: sy + v } as Phaser.Geom.Point);
  g.fillStyle(0xffffff, 0.25); g.fillEllipse(sx, sy + 9, 136, 16); g.fillStyle(0x1e120a, 1); g.fillPoints([P(-62, -18), P(-52, -14), P(40, -14), P(64, -26), P(50, 8), P(-48, 8)], true); g.fillStyle(0x8a5a34, 1); g.fillPoints([P(-58, -14), P(-50, -11), P(41, -11), P(58, -20), P(47, 5), P(-45, 5)], true); g.fillStyle(y0.post, 1); g.fillPoints([P(-50, -4), P(50, -6), P(48, 1), P(-47, 1)], true);
  for (let i = 0; i < 4; i++) { const p = P(-32 + i * 22, -7); g.fillStyle(0x1e120a, 1); g.fillCircle(p.x, p.y, 3.4); g.fillStyle(0xffe08a, 0.8); g.fillCircle(p.x, p.y, 2); }
  const foot = P(-4, -12), top = P(-4, -104); for (const [w, c] of [[8, 0x1e120a], [4.5, 0xa87c4c]]) { g.lineStyle(w, c, 1); g.lineBetween(foot.x, foot.y, top.x, top.y); }
  const fill = 7 + Math.sin(t * 1.5) * 3, sail = (m: number, c: number): void => { g.fillStyle(c, 1); g.fillPoints([P(-38 - m, -96 - m), P(30 + m, -96 - m), P(36 + fill * 0.4 + m, -64), P(33 + m, -32 + m), P(-4, -28 + m + fill * 0.5), P(-41 - m, -32 + m), P(-43 - m, -64)], true); };
  sail(2.5, 0x1e120a); sail(0, y0.sail); g.fillStyle(0x000000, 0.12); g.fillPoints([P(6, -96), P(30, -96), P(36, -64), P(33, -32), P(4, -29)], true); g.fillStyle(y0.post, 0.9); const m = P(-4, -64); g.fillCircle(m.x, m.y, 11); g.fillStyle(y0.sail, 1); g.fillTriangle(m.x, m.y - 7, m.x + 6, m.y + 5, m.x - 6, m.y + 5);
  const f = P(-4, -106); g.fillStyle(y0.sail, 1); g.fillTriangle(f.x, f.y, f.x, f.y + 11, f.x + 24, f.y + 5 + Math.sin(t * 6) * 3);
  // Crane, crates and a hand on the quay.
  const cx = x + 84; for (const [w, c] of [[11, 0x1e120a], [7, y0.post]]) { g.lineStyle(w, c, 1); g.lineBetween(cx, y - 14, cx, y - 92); g.lineBetween(cx, y - 88, cx - 40, y - 104); } g.lineStyle(2, 0xd8c8a0, 1); const cr = y - 64 + Math.sin(t * 0.8) * 7; g.lineBetween(cx - 38, y - 103, cx - 38, cr); g.fillStyle(0x1e120a, 1); g.fillRect(cx - 50, cr, 24, 20); g.fillStyle(SK().cargo?.hot ? 0x5a4a6a : 0xb08048, 1); g.fillRect(cx - 48, cr + 2, 20, 16); g.lineStyle(1.5, 0x5a3c20, 1); g.lineBetween(cx - 48, cr + 2, cx - 28, cr + 18);
  for (const [u, v] of [[98, -12], [112, -10], [104, -25]]) { g.fillStyle(0x1e120a, 1); g.fillRect(x + u - 9, y + v - 9, 18, 17); g.fillStyle(0xa8743a, 1); g.fillRect(x + u - 7, y + v - 7, 14, 13); }
  for (const u of [-106, -40, 46]) { g.fillStyle(0x1e120a, 1); g.fillCircle(x + u, y - 13, 7); g.fillStyle(y0.post, 1); g.fillCircle(x + u, y - 15, 5.4); g.fillStyle(0xffffff, 0.3); g.fillCircle(x + u - 1.5, y - 17, 1.8); }
  drawSailor(g, x - 78, y - 16, 10, 0xd8a078, y0.sail, 0.5 + Math.sin(t * 0.6) * 0.8, t, 0.3);
  if (near) { g.lineStyle(3, 0xffffff, 0.55 + 0.3 * Math.sin(t * 6)); g.strokeRoundedRect(x - W - 8, y - 26, W * 2 + 16, 29, 8); }
}

export const QUAY: SpotKind = {
  reach: 118,
  label: (h, court) => { const c = SK().cargo; return c && c.until > 0 && c.to === `isle:${yardOf(court)?.isle}` ? `Land the cargo: ${c.what}` : yardOf(court)?.name ?? 'The quay'; },
  use: (h, court) => {
    const y = yardOf(court);
    if (!y) return;
    const c = SK().cargo;
    if (c && c.until > 0 && c.to === `isle:${y.isle}`) { h.say(deliver(`isle:${y.isle}`)); Sfx.play('reward-big'); return; }
    Sfx.play('ui-open');
    h.ledger.open(y.name.toUpperCase(), [
      { label: 'SHIP', rows: () => shipRows(y, { sail: () => cast(h), yard: () => yard(h) }) },
      { label: 'CARGO', rows: () => [...cargoRows(y.isle, court, () => cast(h)), ...(court === 'masque' ? [] : trawlRows(y.isle))] },
      { label: y.tab, rows: () => specialRows(y, () => cast(h)) },
    ], y.sail);
  },
  draw: (g, x, y, t, near, _h, court) => { const q = yardOf(court); if (q) drawQuay(g, q, x, y, t, near); },
};
