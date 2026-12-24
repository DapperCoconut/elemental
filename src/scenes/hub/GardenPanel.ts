import { Sfx } from '../../audio';
import * as PlayerData from '../../data/PlayerData';
import { drawFruit } from '../../hub/GardenArt';
import { bedsOpen, buyBed, buySeed, growMs, MAX_BEDS, nextBedPrice, onSale, plant, seasonDays, seedCount, SeedId, SEEDS, seedText, timeText } from '../../hub/HubGarden';
import { addButton, addWell, C, DEPTH, hex, mix, T } from '../../ui';
import type { HubUiScene } from '../HubUiScene';

const GREEN = 0x6ac46a;
/** What stands for a seed before anybody knows what it will bear. */
const SAMPLE: Partial<Record<SeedId, string>> = { crate: 'treasure-rare', potion: 'heal:b', golden: 'treasure-legend' };

/** The seeds: to buy from the gardener, or, when `bed` is given, to plant in it. The rarer ones show when they can be had. */
export function buildGarden(ui: HubUiScene, bed: number | null): void {
  const shop = bed === null, shards = PlayerData.getShards();
  const seeds = SEEDS.filter((s) => (shop ? onSale(s) : seedCount(s.id) > 0 || (!s.season && s.id !== 'golden')));
  const step = Math.min(187, 884 / seeds.length), wide = step - 13;
  const p = ui.plate({ w: Math.max(780, step * seeds.length + 32), h: shop ? 456 : 384, accent: GREEN, title: shop ? 'THE GARDENER' : 'PLANT A SEED', subtitle: 'Plants keep growing while you are away' });
  ui.closeButton(p.r, p.t);
  const g = ui.add.graphics().setDepth(DEPTH.modalContent);
  seeds.forEach((s, i) => {
    const x = 480 + (i - (seeds.length - 1) / 2) * step, n = seedCount(s.id), can = shop ? shards >= s.price : n > 0, days = seasonDays(s);
    addWell(ui, x, p.t + 126, wide, 240, s.color, DEPTH.modalContent - 2);
    if (shop && days) ui.label(x, p.t + 14, days === 1 ? 'LAST DAY' : `${days} DAYS LEFT`, 10, T.gold, { ox: 0.5 });
    drawFruit(g, s.id, SAMPLE[s.id] ?? '', x, p.t + 52, 24);
    ui.label(x, p.t + 97, s.name.toUpperCase(), step < 140 ? 12 : 14, hex(mix(s.color, 0xffffff, 0.55)), { ox: 0.5 });
    ui.label(x, p.t + 110, seedText(s), 11, T.normal, { ox: 0.5, oy: 0, wrap: wide - 12, ui: true }).setAlign('center');
    ui.label(x, p.t + 184, `Ripe in ${timeText(growMs(s))}`, 11, T.dim, { ox: 0.5, ui: true });
    ui.label(x, p.t + 199, `You hold ${n}`, 11, n ? T.gold : T.dim, { ox: 0.5, ui: true });
    addButton(ui, {
      x, y: p.t + 224, w: wide - 14, h: 34, label: shop ? 'BUY' : n ? 'PLANT' : 'NONE LEFT', trailing: shop ? String(s.price) : undefined, iconArt: shop && step > 140 ? 'shard' : undefined, fontSize: step < 140 ? 12 : 13, accent: shop ? C.gold : GREEN, variant: 'solid', disabled: !can, depth: DEPTH.modalContent,
      onClick: () => {
        if (shop) { if (buySeed(s.id)) { Sfx.play('ui-purchase'); ui.redo(); } } else if (plant(bed, s.id)) { ui.closePanel(); Sfx.play('vine-grow'); ui.host.changed(); }
      },
    });
  });
  if (!shop) { ui.label(480, p.b - 26, 'Any plant may hold a Golden Seed. A plant the bees find bears double, and may hold a Wax Shard.\nSeeds sell on your stall.', 12, T.dim, { ox: 0.5, ui: true }).setAlign('center'); return; }
  const cost = nextBedPrice();
  ui.label(p.l + 30, p.b - 42, `YOUR BEDS   ·   ${bedsOpen()} OF ${MAX_BEDS}`, 13, T.bright);
  addButton(ui, {
    x: p.r - 170, y: p.b - 42, w: 290, h: 42, label: cost === null ? 'EVERY BED IS CLEAR' : 'CLEAR ANOTHER BED', trailing: cost === null ? undefined : cost.toLocaleString('en-US'), iconArt: cost === null ? undefined : 'shard', fontSize: 13, accent: GREEN, disabled: cost === null || shards < cost, depth: DEPTH.modalContent,
    onClick: () => { if (buyBed()) { Sfx.play('ui-purchase'); ui.toast('A new bed is ready.'); ui.redo(); } },
  });
}
