import Phaser from 'phaser';
import type { Fighter } from '../../entities/Fighter';
import type { Infusable } from '../../combat/Infusables';

/**
 * Black Blizzard (Snow's mastery passive): a wind from one direction for the whole match, and what stands in its
 * way. Anything solid on the field gives shelter downwind of it, whichever element put it there: it is found by
 * the same scan as Blast Infuse. Only things that keep still count, so a shot flying past shelters nobody.
 */

export interface Cover { x: number; y: number; r: number }

const SCAN_MS = 200;
/** A thing that has moved further than this since the last scan is flying past. */
const STILL_PX = 6;
export const leeLen = (r: number): number => 90 + r * 2;
const LEE_PAD = 9;
/** Worn on a body, or in flight: no shelter. */
const NOT_COVER = /shield|orbit|electron|plate|dome|ball|bullet|shard|kni(fe|ves)|missile|grenade|arrow|dart|shot|bolt|feather|blade|spike|proj|thrown|scutum|snow\./i;

export class SnowStorm {
  /** Which way the wind blows (radians), or null before it is known. */
  wind: number | null = null;
  private props: Cover[] = [];
  private lastSeen = new WeakMap<object, { x: number; y: number }>();
  private scanAt = 0;

  reset(): void { this.wind = null; this.props = []; this.lastSeen = new WeakMap(); this.scanAt = 0; }

  /** Look round the field, a few times a second. */
  look(now: number, find: () => Infusable[]): void {
    if (now < this.scanAt) return;
    this.scanAt = now + SCAN_MS;
    const out: Cover[] = [];
    for (const it of find()) {
      if (it.flat || it.name === 'projectile' || NOT_COVER.test(it.name)) continue;
      const p = it.pos();
      if (!p) continue;
      const was = this.lastSeen.get(it.key);
      this.lastSeen.set(it.key, p);
      if (was && Math.hypot(p.x - was.x, p.y - was.y) <= STILL_PX) out.push({ x: p.x, y: p.y, r: Phaser.Math.Clamp(it.r, 14, 44) });
    }
    this.props = out;
  }

  /** Everything giving shelter now, the kit's own things included. */
  covers(own: Cover[]): Cover[] { return [...this.props, ...own]; }

  /** Is `f` out of the wind, behind one of these? */
  sheltered(f: Fighter, covers: Cover[]): boolean {
    if (this.wind === null) return false;
    const c = Math.cos(this.wind), s = Math.sin(this.wind);
    return covers.some((o) => {
      const dx = f.x - o.x, dy = f.y - o.y, along = c * dx + s * dy;
      return along > 0 && along < leeLen(o.r) && Math.abs(-s * dx + c * dy) < o.r + LEE_PAD;
    });
  }
}
