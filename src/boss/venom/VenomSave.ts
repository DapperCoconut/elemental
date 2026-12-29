import { saveKey } from '../../data/Cheats';
import * as PlayerData from '../../data/PlayerData';
import type { CrateId } from '../../potions/PotionSave';

/** What a save knows of the fight under Venom's bench, beside the two "beaten once" flags in `PlayerData`. */

export type Fate = 'spare' | 'kill';
interface Save {
  /** Elements that have landed the last blow, in each form of the fight. */
  normal: string[];
  hard: string[];
  /** What was decided the last time the corrupt form went down. It says who runs the bench now. */
  fate?: Fate;
}

const KEY = 'elemental_venom';

function load(): Save {
  let p: Partial<Save> = {};
  try { p = JSON.parse(localStorage.getItem(saveKey(KEY)) ?? '{}') as Partial<Save>; } catch { /* unreadable: start fresh */ }
  return { normal: p.normal ?? [], hard: p.hard ?? [], fate: p.fate };
}
const persist = (s: Save): void => { try { localStorage.setItem(saveKey(KEY), JSON.stringify(s)); } catch { /* storage unavailable */ } };

export const venomFate = (): Fate | undefined => load().fate;
export const elementsUsed = (hard: boolean): string[] => load()[hard ? 'hard' : 'normal'];

/** Divine Nuclei for an element's first win, and the crate for every one after it. */
export const VENOM_PAY: Record<'normal' | 'hard', { divine: number; crate: CrateId }> = {
  normal: { divine: 1, crate: 'item-epic' },
  hard: { divine: 2, crate: 'item-legend' },
};

export interface VenomSpoils { divine: number; crate?: CrateId; /** First time this form of it has ever gone down. */ first: boolean }

/** It is beaten: write it down and pay for it. `element` is whichever one was standing at the end. */
export function settleVenom(element: string, hard: boolean, fate: Fate | undefined): VenomSpoils {
  const s = load(), form = hard ? 'hard' : 'normal', fresh = !s[form].includes(element);
  if (fresh) s[form].push(element);
  if (hard && fate) s.fate = fate;
  persist(s);
  const opened = PlayerData.markVenomDefeated();
  const first = hard ? PlayerData.markVenomHardDefeated(fate ?? 'kill') : opened;
  const { divine, crate } = VENOM_PAY[form];
  if (!fresh) return { divine: 0, crate, first };
  PlayerData.addDivineNuclei(divine);
  return { divine, first };
}

/** Who stands at Venom's counter and lab bench: Venom, Venom in white if last spared, or Creation if last killed. */
export function benchKeeper(): { element: string; name: string; skinId: string | null } {
  const fate = venomFate();
  return fate === 'kill' ? { element: 'creation', name: 'Creation', skinId: null } : { element: 'slime', name: 'Venom', skinId: fate === 'spare' ? 'emperor' : null };
}
