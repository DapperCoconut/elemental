import * as PlayerData from '../data/PlayerData';
import { GEMS, reward } from './HubMine';
import { givePotion } from '../potions/PotionSave';
import { note } from '../quests/Quests';
import { Hub } from './HubNet';

/** Banks a broken gem for everyone who earned it, wherever they have got to since. Installed once, by HubScene. */
let on = false;
/** The bottle the last thing you broke was sitting on, for whoever is showing it. */
export let lastFind: string | null = null;
export function installHubPay(): void {
  if (on) return;
  on = true;
  Hub.listeners.add({
    onBroke: (i, paid, _miners, mimic) => {
      if (!paid || !GEMS[i]) return;
      const r = reward(i, mimic);
      if (r.shards) PlayerData.addShards(r.shards);
      if (r.corrupt) PlayerData.addCorruptShards(r.corrupt);
      if (r.fuel) PlayerData.addNightmareFuel(r.fuel);
      // Mimics have swallowed all sorts. The Elder keeps the good one.
      const roll = Math.random();
      lastFind = GEMS[i].kind === 'elder' ? (roll < 0.4 ? 'mining:x' : null) : mimic && roll < 0.1 ? `mining:${roll < 0.06 ? 'l' : roll < 0.09 ? 'b' : 'g'}` : null;
      if (lastFind) givePotion(lastFind);
      note({ on: 'mine', kind: GEMS[i].kind === 'gem' && mimic ? 'mimic' : GEMS[i].kind, floor: GEMS[i].floor });
    },
  });
}
