import * as PlayerData from '../data/PlayerData';
import type { CrateId } from '../potions/PotionSave';
import { giveCrate } from '../potions/PotionSave';
import type { VoidEl } from './VoidTypes';

/** What Perfect Void leaves behind, by the element you beat him with. */
export const VOID_PRIZE: Record<VoidEl, string> = { electricity: 'memory', gluttony: 'death', subterfuge: 'alkaline', earth: 'space' };
export const TRAITOR_PRIZE = 'forsake';

/** Paid the moment it is settled, so leaving early loses nothing. An element you have already becomes a crate. */
export function payVoid(el: VoidEl, traitor: boolean): { unlocked?: string; crate?: CrateId } {
  const id = traitor ? TRAITOR_PRIZE : VOID_PRIZE[el];
  if (!PlayerData.isElementUnlocked(id)) { PlayerData.unlockElement(id); return { unlocked: id }; }
  giveCrate('treasure-epic');
  return { crate: 'treasure-epic' };
}
