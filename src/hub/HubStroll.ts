import { BOTS, HubBot, strollTo } from './HubBots';
import { Calls } from './HubCalls';
import { crowdOf } from './HubLots';
import { BLOCK, CROWD_AT, FIELD, nearestWalkable, Pt, route, SELLER_AT, SHRINE, VOID_PADS, walkable } from './HubMap';
import { VOID_ELS } from '../voidboss/VoidTypes';
import type { Lot } from './HubTypes';

/**
 * The regulars on foot. Where each is headed is the same for everybody (the clock, the auction, a callout); each machine
 * walks its own copy there, round whatever is in the way.
 */

export interface Walk { bot: HubBot; x: number; y: number; f: number; m: boolean; path: Pt[]; to: Pt | null; wait: number }

/** Where those who come for a match wait, along the near touchline. */
const FIELD_AT: readonly Pt[] = [-220, -110, 0, 110, 220].map((dx) => ({ x: FIELD.x + dx, y: FIELD.y + FIELD.h / 2 - 26 }));
const STROLL = 105, HURRY = 205;

/** Where somebody who was called stands: about you, never on you. */
function beside(p: Pt, spot: number, built: ReadonlySet<number>): Pt {
  const a = [0.35, Math.PI - 0.35, Math.PI / 2, -0.6][spot % 4], q = { x: p.x + Math.cos(a) * 66, y: p.y + Math.sin(a) * 46 };
  return walkable(q.x, q.y, built) ? q : nearestWalkable(q, built);
}

export class Strollers {
  readonly all: Walk[];

  constructor(now: number, lot: Lot | null) {
    this.all = BOTS.filter((b) => b.job === 'regular').map((bot) => ({ bot, ...(this.post(bot, lot)?.at ?? nearestWalkable(strollTo(bot, now), new Set())), f: Math.PI / 2, m: false, path: [], to: null, wait: 0 }));
  }

  /** Their place at the auction, if they have one. */
  private post(b: HubBot, lot: Lot | null): { at: Pt; f: number } | null {
    if (!lot) return null;
    if (lot.by === b.id) return { at: SELLER_AT, f: Math.PI / 2 };
    const i = crowdOf(lot).findIndex((x) => x.id === b.id);
    return i < 0 ? null : { at: CROWD_AT[i % CROWD_AT.length], f: Math.atan2(BLOCK.y - 40 - CROWD_AT[i % CROWD_AT.length].y, BLOCK.x - CROWD_AT[i % CROWD_AT.length].x) };
  }

  /** `find`: where a caller stands, or null if they are not on the ground. */
  update(delta: number, now: number, lot: Lot | null, built: ReadonlySet<number>, find: (uid: string) => Pt | null): void {
    const dt = Math.min(delta, 60);
    for (const w of this.all) {
      const v = Calls.visitOf(w.bot.id), who = v && find(v.who), post = who ? null : this.post(w.bot, lot);
      const spot = who && v!.call === 'ball' ? FIELD_AT[v!.spot % FIELD_AT.length] : null, pad = who && v!.el ? VOID_PADS[VOID_ELS.indexOf(v!.el)] : spot, goal = pad ?? (who ? beside(who, v!.spot, built) : post?.at ?? strollTo(w.bot, now)), slack = who && !pad ? 34 : 12;
      w.wait -= dt;
      // Set off again only when where they are going has really moved.
      if (w.wait <= 0 && (!w.to || Math.hypot(goal.x - w.to.x, goal.y - w.to.y) > slack)) {
        w.to = goal;
        w.path = route(w, walkable(goal.x, goal.y, built) ? goal : nearestWalkable(goal, built), built);
        w.wait = 350;
      }
      let left = ((who || post ? HURRY : STROLL) * dt) / 1000;
      w.m = w.path.length > 0;
      while (w.path.length && left > 0) {
        const p = w.path[0], d = Math.hypot(p.x - w.x, p.y - w.y);
        if (d > 1) w.f = Math.atan2(p.y - w.y, p.x - w.x);
        if (d <= left) { w.x = p.x; w.y = p.y; w.path.shift(); left -= d; } else { w.x += ((p.x - w.x) / d) * left; w.y += ((p.y - w.y) / d) * left; left = 0; }
      }
      if (w.m) continue;
      if (pad) { const look = spot ? FIELD : SHRINE; w.f = Math.atan2(look.y - w.y, look.x - w.x); if (Math.hypot(pad.x - w.x, pad.y - w.y) < 20) Calls.arrived(v!); } else if (who) { w.f = Math.atan2(who.y - w.y, who.x - w.x); if (Math.hypot(who.x - w.x, who.y - w.y) < 130) Calls.arrived(v!); } else w.f = post?.f ?? Math.PI / 2;
    }
  }
}
