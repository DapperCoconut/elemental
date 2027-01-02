import * as PlayerData from '../data/PlayerData';
import { GEMS, reward } from './HubMine';
import { givePotion } from '../potions/PotionSave';
import { note } from '../quests/Quests';
import { Hub } from './HubNet';
import { gain } from '../skills/Skills';

const kindXp: Record<string, number> = { rock: 24, gem: 36, elder: 400 };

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
      // Rock is rock: the Hub's mine teaches Mining as well, deeper floors more.
      gain('mining', Math.round((kindXp[GEMS[i].kind] ?? 20) * (1 + (GEMS[i].floor - 1) * 0.6)));
      // Mimics have swallowed all sorts, plain rock now and then hides a Splash Blast, and the Elder keeps the good ones.
      const roll = Math.random(), kind = GEMS[i].kind;
      lastFind = kind === 'elder' ? (roll < 0.4 ? 'mining:x' : roll < 0.6 ? 'blast:x' : null) : mimic ? (roll < 0.1 ? `mining:${roll < 0.06 ? 'l' : roll < 0.09 ? 'b' : 'g'}` : null) : roll < (kind === 'rock' ? 0.1 : 0.04) ? 'blast:b' : null;
      if (lastFind) givePotion(lastFind);
      note({ on: 'mine', kind: GEMS[i].kind === 'gem' && mimic ? 'mimic' : GEMS[i].kind, floor: GEMS[i].floor });
    },
  });
}
