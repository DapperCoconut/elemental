import type Phaser from 'phaser';
import { Sfx } from '../../audio';
import { drawToolIcon } from '../../skills/MatArt';
import { netFill, netSet, netWhy, trapFill, trapHolds, trapSet, trapWater, trapWhy, workNet, workTrap } from '../../skills/fishing/Helpers';
import { tool } from '../../skills/Skills';
import { isleOf } from '../IslesRegistry';
import type { Row } from '../world/Counters';
import type { SpotKind } from './Spots';
import type { TradeHost } from './TradeWorld';

/** A crab trap at the water's edge, `trap:<court>`: and, for whoever has one, the rope of a working net. The same two can be worked from the water itself (T and N while fishing). */

const waterFor = (h: TradeHost, court: string): string => trapWater(court, isleOf(h.def.id) ?? 'fire');
function work(h: TradeHost, r: { ok: boolean; say: string[] }, sfx: string): null { Sfx.play(r.ok ? sfx : 'ui-denied'); h.say(r.say); return null; }

export const TRAP: SpotKind = {
  label: (h, court) => { const w = waterFor(h, court), n = trapFill(w); return trapSet(w) ? (n ? `Empty the crab trap: ${n} of ${trapHolds(w)}` : 'Crab trap: nothing yet') : trapWhy(w) ? 'A place for a crab trap' : 'Set a crab trap'; },
  use: (h, court) => {
    const w = waterFor(h, court);
    if (!tool('net')) { work(h, workTrap(w), 'trap-set'); return; }
    const rows = (): Row[] => [
      { icon: '', draw: (g, x, y, r) => drawToolIcon(g, 'trap', x, y, r, tool('trap') + 1), name: 'Crab trap', right: trapSet(w) ? `${trapFill(w)} of ${trapHolds(w)}` : '', detail: [trapWhy(w) ?? 'Crabs, oil and now and then a pearl.'], verb: trapWhy(w) ? null : trapSet(w) ? 'EMPTY' : 'SET', act: () => work(h, workTrap(w), 'trap-set') },
      { icon: '', draw: (g, x, y, r) => drawToolIcon(g, 'net', x, y, r, tool('net') + 3), name: 'Working net', right: netSet(w) ? `${netFill(w)} in it` : '', detail: [netWhy(w) ?? 'It fishes the lesser kinds of this water by itself. Setting one here brings in the one that has been out longest.'], verb: netWhy(w) ? null : netSet(w) ? 'HAUL IN' : 'SET', act: () => work(h, workNet(w), 'splash') },
    ];
    h.ledger.open('LEFT IN THE WATER', [{ label: 'TRAPS', rows }], 0x4ab8e8);
  },
  draw: (g, x, y, t, near, h, court) => { const w = waterFor(h, court); drawTrap(g, x, y, t, near, trapSet(w), trapHolds(w) ? trapFill(w) / trapHolds(w) : 0); },
};

/** A mooring post with a float on its rope. Down: the rope runs out to a bobbing cage. Full: claws show over the lid. */
function drawTrap(g: Phaser.GameObjects.Graphics, x: number, y: number, t: number, near: boolean, set: boolean, full: number): void {
  g.fillStyle(0x000000, 0.25); g.fillEllipse(x, y + 4, 64, 18);
  g.fillStyle(0x3a2616, 1); g.fillRoundedRect(x - 31, y - 38, 12, 42, 4); g.fillStyle(0x7a5430, 1); g.fillRoundedRect(x - 29, y - 37, 8, 39, 3); g.fillStyle(0xe8dcc0, 1); g.fillRect(x - 31, y - 28, 12, 3); g.fillRect(x - 31, y - 23, 12, 3);
  const bob = set ? Math.sin(t * 2) * 2 : 0, cx = x + 8, cy = y - 14 + bob;
  g.lineStyle(2.5, 0xd8c8a0, 1); g.beginPath(); g.moveTo(x - 25, y - 26); g.lineTo(x - 14, y - 12 + bob); g.lineTo(cx - 18, cy - 12); g.strokePath();
  if (set && full > 0.05) for (const s of [-1, 1]) { g.fillStyle(0xd8553a, 1); g.fillCircle(cx + s * 10, cy - 22 - Math.abs(Math.sin(t * 4 + s)) * 4 * (full >= 1 ? 1.6 : 1), 6); g.fillStyle(0x24160c, 1); g.fillTriangle(cx + s * 10, cy - 22, cx + s * 10 - 4, cy - 31, cx + s * 10 + 4, cy - 31); }
  drawToolIcon(g, 'trap', cx, cy, 21, Math.max(1, tool('trap')) + (set ? 1 : 0));
  if (!set) { g.fillStyle(0x1a120a, 0.35); g.fillRoundedRect(cx - 20, cy - 12, 40, 28, 6); }
  g.fillStyle(0xe03a2a, 1); g.fillCircle(x - 14, y - 4 + bob, 6); g.fillStyle(0xffffff, 1); g.fillRect(x - 20, y - 5 + bob, 12, 3);
  if (full >= 1) { const k = 1 + Math.sin(t * 5) * 0.12; g.fillStyle(0xffe08a, 1); g.fillCircle(cx, cy - 40, 8 * k); g.fillStyle(0x4a2a10, 1); g.fillRect(cx - 1.5, cy - 45, 3, 7); g.fillCircle(cx, cy - 35.5, 1.8); }
  if (near) { g.lineStyle(2, 0xffffff, 0.7); g.strokeEllipse(x, y + 2, 78, 26); }
}
