import Phaser from 'phaser';
import { findElementDef } from '../../data/ElementRoster';
import { getCrest } from '../../data/charms/Crests';
import { glowing, Line, mix, strokeLine, strokeWide, toLines } from './Strokes';

/** What crests are laid on: glow is mixed from it rather than drawn see-through. */
const GROUND = 0x191520;

/** An element's crest as a line drawing. `ui/charms/RuneArt` fills its sockets. */

const cache = new Map<string, Line[]>();
function lines(element: string): Line[] {
  let l = cache.get(element);
  if (!l) cache.set(element, (l = toLines(getCrest(element).strokes)));
  return l;
}

export function crestColor(element: string, mastered: boolean): number {
  const own = glowing(findElementDef(element)?.color ?? 0xb8b0c8);
  if (!mastered) return own;
  return getCrest(element).masteryColor ?? mix(own, 0xffffff, 0.35);
}

export interface CrestLook {
  mastered?: boolean;
  /** 0–1: light running along every line from its start. */
  run?: number;
  /** 0–1: the whole crest burning, once every socket is full. */
  ignite?: number;
  alpha?: number;
}

export function drawCrest(g: Phaser.GameObjects.Graphics, element: string, x: number, y: number, k: number, o: CrestLook = {}): void {
  const mastered = !!o.mastered, a = o.alpha ?? 1, ign = o.ignite ?? 0;
  const col = crestColor(element, mastered);
  const own = crestColor(element, false);
  const shown = lines(element).filter((l) => mastered || !l.mastery);
  // Added ornament burns in the mastery's colour; the first crest shows through in the element's own.
  const tint = (l: Line) => (mastered && l.fine && !l.mastery ? own : col);
  if (a >= 1) {
    for (const [w, t] of [[19, 0.035 + ign * 0.05], [13, 0.09 + ign * 0.13]]) for (const l of shown) strokeWide(g, l, x, y, k, w * (l.fine ? 0.55 : 1) * k, mix(GROUND, tint(l), t));
    for (const l of shown) if (!l.fine) strokeWide(g, l, x, y, k, 7.5 * k, 0x07060a);
  }
  for (const l of shown) {
    const w = (l.fine ? 1.5 : 3.4) * k;
    strokeLine(g, l, x, y, k, w, mix(tint(l), l.fine ? 0x000000 : 0xffffff, l.fine ? 0.25 : ign * 0.45), (l.fine ? 0.8 : 1) * a);
    if (!l.fine) strokeLine(g, l, x, y, k, 1.1 * k, mix(col, 0xffffff, 0.65), (0.5 + ign * 0.5) * a);
  }
  const run = o.run ?? 0;
  if (run > 0 && run < 1.35) {
    for (const l of shown) {
      strokeLine(g, l, x, y, k, 8 * k, col, 0.35 * a, Math.max(0, run - 0.35), Math.min(1, run));
      strokeLine(g, l, x, y, k, (l.fine ? 2 : 4) * k, 0xffffff, a, Math.max(0, run - 0.22), Math.min(1, run));
    }
  }
}
