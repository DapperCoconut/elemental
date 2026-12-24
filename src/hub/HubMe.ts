import { drunkKeys } from '../potions/PotionSave';
import * as PlayerData from '../data/PlayerData';
import { crestCharms, charmState, ownedCount } from '../data/charms/CharmSave';
import { focusesLive } from '../data/Focuses';
import { isMasteryComplete } from '../data/Mastery';
import { getQuantumLoadout, loadoutElements, upgradesFor } from '../data/QuantumLoadout';
import { getProfile } from '../data/RankedData';
import type { NetPartySel } from '../network/NetworkManager';
import { hubElement, hubName, myListings, stallColor } from './HubSave';
import type { HubCard } from './HubTypes';

/** Which plot my stall stands on this visit, or null while it is packed away. */
let plot: number | null = null;
export const myPlot = (): number | null => plot;
export function setMyPlot(p: number | null): void { plot = p; }

/** What everyone else sees when they click on me. */
export function myCard(): HubCard {
  const element = hubElement();
  return {
    name: hubName(), element, skin: PlayerData.getEquippedSkin(element), mastered: PlayerData.isMasteryEnabled(element),
    focus: focusesLive() ? PlayerData.getEquippedFocus(element) : null, rank: getProfile().name,
    shards: PlayerData.getShards(), nuclei: PlayerData.getNuclei(), divine: PlayerData.getDivineNuclei(), corrupt: PlayerData.getCorruptShards(), fuel: PlayerData.getNightmareFuel(),
    charms: crestCharms(element, 'other').filter((id): id is string => !!id).map((id) => ({ id, asc: charmState(id)?.asc ?? 0 })), potions: drunkKeys(), charmCount: ownedCount(),
    stall: plot === null ? null : { plot, color: stallColor(), items: myListings() },
  };
}

/** Elements whose old saves may carry a retired mastery's switch; the arena wants the new one finished, so this does too. */
const REDONE = new Set(['fortune', 'gluttony', 'psychic', 'magnet', 'radiation', 'passion', 'sound', 'dream']);

/** Everything the other machine needs to stand my fighter up in a duel (as the online lobby sends it). */
export function mySelection(): NetPartySel {
  const el = hubElement();
  if (el === 'quantum') {
    const lo = getQuantumLoadout(), forms = loadoutElements(lo);
    return { elementId: forms[0], focusId: PlayerData.getEquippedFocus('quantum'), upgrades: upgradesFor(lo, forms[0]), masteryBinds: {}, masteryOn: lo.passive === forms[0], skin: PlayerData.getEquippedSkin(forms[0]), bond: forms, potions: drunkKeys() };
  }
  const masteryOn = PlayerData.isMasteryEnabled(el) && (!REDONE.has(el) || isMasteryComplete(el));
  return {
    elementId: el, focusId: PlayerData.getEquippedFocus(el), upgrades: PlayerData.getActiveUpgrades(el),
    masteryOn, masteryBinds: masteryOn ? PlayerData.getMasteryBinds(el) : {}, skin: PlayerData.getEquippedSkin(el), bond: null, potions: drunkKeys(),
  };
}
