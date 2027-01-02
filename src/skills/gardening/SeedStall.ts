import { Sfx } from '../../audio';
import { PLANTS, type PlantDef } from '../../isles/trades/Goods';
import type { SpotKind } from '../../isles/trades/Spots';
import type { TradeHost } from '../../isles/trades/TradeWorld';
import { drawSeed } from '../../isles/trades/TradeArt';
import { cap, KIND_NAME, kindBlocker, timeText } from '../../isles/trades/Works';
import type { Row } from '../../isles/world/Counters';
import { have, pay, spend } from '../Pay';
import { SK } from '../Skills';
import { drawStall } from './BedArt';
import { drawPicture } from './PlantArt';
import { gardenOf, tierOfCourt } from './Layout';

/** The seed stall of a gardening court, `seeds:<court>`: its own seeds first, then those of every court no further along. Crosses are never for sale. */

const stock = (court: string): PlantDef[] => {
  const top = tierOfCourt(court), own = (p: PlantDef): number => (p.court === court ? 0 : 1);
  return PLANTS.filter((p) => !p.cross && (p.court === court || p.tier <= top)).sort((a, b) => own(a) - own(b) || b.tier - a.tier || a.price - b.price);
};
/** How many go in a packet. */
const PACK = 5;
function rows(court: string, n: number): Row[] {
  return stock(court).map((p): Row => {
    const price = p.price * n, no = kindBlocker(p), poor = have('coins:1') < price;
    return {
      icon: '', draw: (g, x, y, r) => drawPicture(g, drawSeed, p, x, y, r), name: n > 1 ? `${n} × ${p.name}` : p.name, right: `${price} coins`, rightColor: poor ? '#ff9a8a' : '#ffd27a', dim: !!no,
      detail: [p.text, '', `${KIND_NAME[p.kind]}, tier ${p.tier}. ${p.kills ? `Wants ${p.kills} fights won.` : `Ripe in ${timeText(p.ms)}.`}`, ...(p.cut ? ['It grows back after it is cut.'] : p.twice ? ['It bears twice.'] : []), p.court === court ? 'It grows a fifth faster in this garden.' : `It grows a fifth faster in ${cap(p.court)}.`, '', `You have ${SK().seeds[p.id] ?? 0}.`, ...(no ? [no] : [])],
      verb: 'BUY', act: () => { if (!spend([`coins:${price}`])) { Sfx.play('ui-denied'); return 'Not enough coins.'; } pay([`seed:${p.id}:${n}`], true); Sfx.play('ui-purchase'); return `Bought. You have ${SK().seeds[p.id]}.`; },
    };
  });
}
export const SEEDS: SpotKind = {
  reach: 70, label: () => 'Seed stall',
  use: (h: TradeHost, court: string) => h.ledger.open('SEED STALL', [{ label: 'ONE', rows: () => rows(court, 1) }, { label: `PACKET OF ${PACK}`, rows: () => rows(court, PACK) }], gardenOf(court)?.rim ?? 0x7ac04a),
  draw: (g, x, y, t, near, _h, court) => drawStall(g, x, y, court, t, near, stock(court).slice(0, 5).map((p) => p.color)),
};

