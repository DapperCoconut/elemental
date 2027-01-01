import { addPendingCorruption } from '../data/VoidSigils';
import * as PlayerData from '../data/PlayerData';
import { CRATES, type CrateTier } from './Crates';
import type { CrateId } from './PotionSave';

/** Void crystals in a corrupted crate, by how good the crate is. */
export const VOID_CRYSTALS: Record<CrateTier, [number, number]> = { common: [3, 5], rare: [5, 8], epic: [9, 13], legend: [18, 26] };

/**
 * A fight has just been won and paid this crate. If it was won as Void with Void Market (E+), the crate is corrupted:
 * void crystals come out of it too. Call once a win, after `giveCrate`. True if it took.
 */
export function corruptWin(element: string | undefined, crate: CrateId | undefined): boolean {
  if (element !== 'void' || !crate || !PlayerData.isUpgradeActive('void', 'e')) return false;
  const [a, b] = VOID_CRYSTALS[CRATES[crate].tier];
  addPendingCorruption(a + Math.floor(Math.random() * (b - a + 1)));
  return true;
}
