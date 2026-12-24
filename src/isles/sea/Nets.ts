import { deliverCatch, note } from '../../quests/Quests';
import { fishLuck } from '../../potions/PotionSave';
import { fishIn } from '../content/stores';
import * as Save from '../IslesSave';
import * as Quests from '../systems/Quests';
import type { FishDef } from '../IslesTypes';

/** Seconds one net takes to come up with a fish. Two nets take half as long between them. */
export const NET_SECS = 24;

/** The net comes up. `isle`: whose waters she is in, if any. Rare fish are for a rod: a net seldom holds one. */
export function netCatch(isle: string | null, rng: () => number = Math.random): FishDef {
  deliverCatch();
  const luck = fishLuck(true), pool = fishIn(isle, true).map((f) => ({ f, w: f.weight * (f.home === 'rare' ? 0.35 * luck : 1) }));
  let r = rng() * pool.reduce((n, x) => n + x.w, 0);
  const f = pool.find((x) => (r -= x.w) <= 0)?.f ?? pool[0].f, k = rng() * 0.8;
  Save.give(f.id, 1);
  Save.logFish(f.id, Math.round(f.size[0] + k * (f.size[1] - f.size[0])));
  Quests.notify({ kind: 'fish', fish: f.id });
  note({ on: 'fish', fish: f.id, home: f.home, isle: isle ?? '', size: k });
  return f;
}
