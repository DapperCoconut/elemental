import * as PlayerData from '../data/PlayerData';
import type { CrateId } from '../potions/PotionSave';
import { giveCrate } from '../potions/PotionSave';

/** What a match pays, once, on the machine of whoever earned it: a crate for winning, and a shard for being the best of the winners. */
export const WIN_CRATE: CrateId = 'treasure-common', MVP_SHARD = 'adrenaline';

export function payBall(won: boolean, mvp: boolean): { crate?: CrateId; shard?: string } {
  if (!won) return {};
  giveCrate(WIN_CRATE);
  if (mvp) PlayerData.addElementShard(MVP_SHARD);
  return { crate: WIN_CRATE, ...(mvp ? { shard: MVP_SHARD } : {}) };
}
