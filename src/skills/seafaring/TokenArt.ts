import { drawBlock, drawFit } from '../../isles/sea/ShipDeck';
import { FITS, type FitKind, type Mat } from '../../isles/sea/ShipBlocks';
import { drawToken } from '../../isles/trades/TradeArt';
import type { G } from './Parts';

/** A reward's picture, ship's parts included. */
export function drawHaul(g: G, token: string, x: number, y: number, r: number): void {
  const [k, a] = token.split(':');
  if (k !== 'part') drawToken(g, token, x, y, r); else if (a in FITS) drawFit(g, a as FitKind, x, y, r * 1.9, 0); else drawBlock(g, a as Mat, x - r * 0.9, y - r * 0.9, r * 1.8);
}
