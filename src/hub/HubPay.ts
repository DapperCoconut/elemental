import * as PlayerData from '../data/PlayerData';
import { GEMS, reward } from './HubMine';
import { Hub } from './HubNet';

/** Banks a broken gem for everyone who earned it, wherever they have got to since. Installed once, by HubScene. */
let on = false;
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
    },
  });
}
