import Phaser from 'phaser';
import { Sfx } from '../../audio';
import { findElementDef } from '../../data/ElementRoster';
import { CHARMS } from '../../data/charms/CharmDefs';
import { ownsCharm } from '../../data/charms/CharmSave';
import { describeCharm } from '../../data/charms/CharmTypes';
import * as PlayerData from '../../data/PlayerData';
import { drawElementShard, SHARD_ELEMENTS } from '../../hub/HubGoods';
import { drawFish } from '../../isles/art/FishArt';
import { FISH } from '../../isles/content/stores';
import { CRATES, CRATE_ORDER } from '../../potions/Crates';
import { drawBottle, drawChalice, drawCrate } from '../../potions/PotionArt';
import {
  bottleColors, bottleKey, bottleName, bottleText, bottleWorth, brewLines, getPotion, lastsText, parseBottle, POTIONS, SIZES, TOXIC_DRAIN, TOXIC_TAKEN, useOf,
} from '../../potions/PotionDefs';
import * as Potions from '../../potions/PotionSave';
import { drawIcon, type IconName } from '../Icons';
import { drawRune } from '../charms/RuneArt';
import { C, DEPTH, hex, mix, T } from '../Theme';
import { BagHost, bagButton, bagHit, bagHush, bagSay, bagTabs, bagText } from './Bag';

/** What a potion sells for in the Hub, in shards. */
export const hubPays = (key: string): number => Math.max(1, Math.round(bottleWorth(key) * 0.4));

type Page = 'potions' | 'crates' | 'shards';
let page: Page = 'potions';
let picked = '';
let scroll = 0;
/** A potion waiting to be told which charm or which fish. */
let asking: { key: string; into: 'drink' } | null = null;
let askScroll = 0;

const order = new Map(POTIONS.map((p, i) => [p.id, i]));
const rank = (k: string): number => { const b = parseBottle(k)!; return order.get(b.parts[0])! * 100 + (b.parts.length - 1) * 50 + (b.isle ? 20 : 0) + 'lbgx'.indexOf(b.size); };
export const sortedBag = (): string[] => Object.keys(Potions.bag()).sort((a, b) => rank(a) - rank(b));

export function inventoryWheel(dir: number): void { if (asking) askScroll = Math.max(0, askScroll + dir); else scroll = Math.max(0, scroll + dir); }
export function inventoryLeft(): void { asking = null; bagHush(); }

export function renderInventory(h: BagHost): void {
  const top = bagTabs(h, [{ id: 'potions', label: 'POTIONS' }, { id: 'crates', label: 'CRATES' }, { id: 'shards', label: 'ELEMENT SHARDS' }], page, 0xe07aff, (p) => { page = p; scroll = 0; asking = null; h.render(); });
  purse(h);
  if (page === 'potions') { if (asking) ask(h, top); else potions(h, top); } else if (page === 'crates') crates(h, top); else shards(h, top);
}

function purse(h: BagHost): void {
  const rows: [IconName, number, number][] = [['shard', C.gold, PlayerData.getShards()], ['corrupt', 0xd85a7a, PlayerData.getCorruptShards()], ['nucleus', 0x7df9ff, PlayerData.getNuclei()], ['star', 0xc98aff, PlayerData.getDivineNuclei()], ['moon', 0xa66ae0, PlayerData.getNightmareFuel()]];
  let x = h.box.x + h.box.w - 18;
  for (const [icon, c, n] of rows.reverse()) {
    const t = bagText(h, x, h.box.y + 27, n.toLocaleString('en-US'), 13, hex(mix(c, 0xffffff, 0.45)), { display: true, ox: 1, oy: 0.5 });
    x -= t.width + 13; drawIcon(h.g, icon, x, h.box.y + 27, 8, c); x -= 20;
  }
}

/** Tiles across the left of the page. */
function grid(h: BagHost, top: number, bottom: number, keys: string[], draw: (k: string, x: number, y: number, r: number) => void, count: (k: string) => number, empty: string): void {
  const x0 = h.box.x + 16, cols = 7, size = 68, rows = Math.floor((bottom - top) / size), w = cols * size;
  if (!keys.length) { bagText(h, x0 + w / 2, (top + bottom) / 2, empty, 14, T.dim, { ox: 0.5, oy: 0.5, wrap: w - 80 }); return; }
  if (!keys.includes(picked)) picked = keys[0];
  scroll = Phaser.Math.Clamp(scroll, 0, Math.max(0, Math.ceil(keys.length / cols) - rows));
  keys.slice(scroll * cols, (scroll + rows) * cols).forEach((k, i) => {
    const x = x0 + (i % cols) * size, y = top + Math.floor(i / cols) * size, on = k === picked;
    h.g.fillStyle(on ? 0x33263f : C.well, 1); h.g.fillRoundedRect(x + 2, y + 2, size - 5, size - 5, 8);
    h.g.lineStyle(on ? 2 : 1, on ? 0xe07aff : C.line, 1); h.g.strokeRoundedRect(x + 2, y + 2, size - 5, size - 5, 8);
    draw(k, x + size / 2, y + size / 2, 24);
    const n = count(k);
    if (n > 1) bagText(h, x + size - 9, y + size - 8, `${n}`, 12, T.bright, { display: true, ox: 1, oy: 1 }).setStroke('#0a0810', 4);
    bagHit(h, x + 2, y + 2, size - 5, size - 5, () => { picked = k; Sfx.play('ui-hover'); h.render(); });
  });
  const all = Math.ceil(keys.length / cols);
  if (all > rows) { const sx = x0 + w + 2, span = rows * size - 5, th = span * rows / all; h.g.fillStyle(C.well, 1); h.g.fillRoundedRect(sx, top, 5, span, 2); h.g.fillStyle(0xe07aff, 0.9); h.g.fillRoundedRect(sx, top + (span - th) * scroll / (all - rows), 5, th, 2); }
}

function card(h: BagHost, top: number, bottom: number): { x: number; w: number } {
  const x = h.box.x + 16 + 7 * 68 + 16, w = h.box.x + h.box.w - 16 - x;
  h.g.fillStyle(0x0e0b14, 1); h.g.fillRoundedRect(x, top, w, bottom - top, 8); h.g.lineStyle(1, 0x4a3a5a, 1); h.g.strokeRoundedRect(x, top, w, bottom - top, 8);
  return { x, w };
}

function potions(h: BagHost, top: number): void {
  const strip = 82, bottom = h.box.y + h.box.h - strip - 10, keys = sortedBag();
  grid(h, top, bottom, keys, (k, x, y, r) => { if (k.startsWith('chalice')) drawChalice(h.g, x, y, r, 0); else drawBottle(h.g, k, x, y, r); }, (k) => Potions.countOf(k), 'No potions. Win Item Crates from the campaign\'s bosses, buy them in the Shop, or do a quest.');
  const c = card(h, top, bottom), key = keys.includes(picked) ? picked : '';
  if (key) {
    drawBottle(h.g, key, c.x + 44, top + 48, 32);
    const col = bottleColors(key)[0] ?? 0xffffff;
    bagText(h, c.x + 88, top + 16, bottleName(key), 16, hex(mix(col, 0xffffff, 0.55)), { display: true, wrap: c.w - 100 });
    let y = top + 100;
    y += bagText(h, c.x + 16, y, bottleText(key).join('\n'), 13, T.bright, { wrap: c.w - 32 }).height + 8;
    const b = parseBottle(key)!, lasts = lastsText(key);
    if (lasts) y += bagText(h, c.x + 16, y, `${lasts}. (${SIZES[b.size].vessel})`, 12, T.dim, { wrap: c.w - 32 }).height + 8;
    const fight = useOf(key) === 'fight', over = fight ? Potions.intoxicationAfter(key) : 0;
    if (over) bagText(h, c.x + 16, y, `Too many potions: you would take ${over * TOXIC_TAKEN}% more damage and lose ${(over * TOXIC_DRAIN).toFixed(1)} HP a second.`, 12, T.bad, { wrap: c.w - 32 });
    const why = h.place === 'fight' ? 'Not during a fight.' : Potions.drinkBlocker(key), hub = h.place === 'hub', by = bottom - 28;
    if (why) bagText(h, c.x + c.w / 2, by, why, 12, T.dim, { ox: 0.5, oy: 0.5, wrap: c.w - (hub ? 140 : 30) }).setX(c.x + (hub ? (c.w - 100) / 2 : c.w / 2));
    else bagButton(h, c.x + (hub ? (c.w - 100) / 2 : c.w / 2), by, hub ? c.w - 130 : c.w - 40, 'DRINK', over ? C.blood : 0xe07aff, () => drink(h, key));
    if (hub) bagButton(h, c.x + c.w - 60, by, 92, `SELL +${hubPays(key)}`, C.gold, () => { if (Potions.takePotion(key)) { PlayerData.addShards(hubPays(key), true); Sfx.play('money'); bagSay(h, `Sold for ${hubPays(key)} shards.`); h.render(); } }, { size: 11 });
  }
  working(h, h.box.y + h.box.h - strip, strip - 12);
}

function drink(h: BagHost, key: string): void {
  const id = parseBottle(key)!.parts[0];
  if (id === 'harmony' || id === 'sea') { asking = { key, into: 'drink' }; askScroll = 0; Sfx.play('ui-click'); h.render(); return; }
  const said = Potions.drink(key);
  if (said) { Sfx.play('potion-drink'); bagSay(h, said); } else Sfx.play('ui-denied');
  h.render();
}

/** What has been drunk, along the bottom: click one to pour it away. */
function working(h: BagHost, y: number, ht: number): void {
  const x = h.box.x + 16, w = h.box.w - 32, all = Potions.drunk(), limit = Potions.potionLimit(), over = all.length > limit;
  h.g.fillStyle(0x0e0b14, 1); h.g.fillRoundedRect(x, y, w, ht, 8); h.g.lineStyle(1, over ? C.blood : 0x4a3a5a, 1); h.g.strokeRoundedRect(x, y, w, ht, 8);
  bagText(h, x + 14, y + 10, 'NEXT FIGHT', 11, T.dim, { display: true });
  bagText(h, x + 14, y + 27, `${all.length} / ${limit}`, 19, over ? T.bad : T.bright, { display: true });
  if (over) bagText(h, x + 14, y + 52, 'INTOXICATED', 9, T.bad, { display: true });
  all.forEach((d, i) => {
    const cx = x + 122 + i * 48, k = bottleKey(d.parts, d.x ? 'x' : 'b');
    if (cx > x + w - 330) return;
    drawBottle(h.g, k, cx, y + 26, 19);
    bagText(h, cx, y + 57, `${d.left}`, 11, i >= limit ? T.bad : T.normal, { display: true, ox: 0.5, oy: 0.5 });
    bagHit(h, cx - 22, y + 3, 44, ht - 6, () => { bagSay(h, h.place === 'fight' ? 'Not during a fight.' : `Poured away the ${bottleName(k)}.`); if (h.place !== 'fight') { Potions.pourAway(i); Sfx.play('splash'); } h.render(); });
  });
  const lines = brewLines(Potions.currentBrew(h.place === 'campaign')), tx = x + w - 300;
  if (Potions.growthHp()) lines.push(`+${Potions.growthHp()} max HP from Growth Potions`);
  Object.entries(Potions.timed()).forEach(([id, t]) => lines.push(`${getPotion(id)!.name}: ${Math.ceil(t.ms / 60_000)} min left`));
  const list = bagText(h, tx, y + ht / 2, lines.join('   ·   '), 11, T.normal, { wrap: 290, oy: 0.5 });
  for (let size = 11; list.height > ht - 8 && size > 7; size--) list.setFontSize(size);
  if (!all.length) bagText(h, x + 122, y + ht / 2, 'Potions you drink show here. They work in your next fight.', 12, T.faint, { oy: 0.5, wrap: 300 });
}

/** Harmony wants a charm, the Sea Potion a fish. */
function ask(h: BagHost, top: number): void {
  const key = asking!.key, sea = key.startsWith('sea'), x = h.box.x + 16, w = h.box.w - 32, bottom = h.box.y + h.box.h - 14;
  bagText(h, x + 4, top + 2, sea ? 'WHICH FISH SHOULD COME?' : 'WHICH CHARM SHOULD IT HOLD?', 15, T.bright, { display: true });
  bagButton(h, x + w - 50, top + 10, 96, 'BACK', C.steel, () => { asking = null; h.render(); }, { h: 28, size: 11 });
  const list = sea ? FISH.map((f) => ({ id: f.id, name: f.name, sub: f.home === 'rare' ? 'rare' : f.home === 'isle' ? 'isle' : f.home === 'ocean' ? 'ocean' : '', draw: (cx: number, cy: number) => drawFish(h.g, f, cx, cy, 15) }))
    : CHARMS.filter((c) => ownsCharm(c.id)).map((c) => ({ id: c.id, name: c.name, sub: describeCharm(c.base)[0] ?? '', draw: (cx: number, cy: number) => drawRune(h.g, c, cx, cy, 14) }));
  if (!list.length) { bagText(h, x + w / 2, (top + bottom) / 2, 'You own no charms yet.', 14, T.dim, { ox: 0.5, oy: 0.5 }); return; }
  const cols = 3, cw = w / cols, rh = 44, rows = Math.floor((bottom - top - 34) / rh);
  askScroll = Phaser.Math.Clamp(askScroll, 0, Math.max(0, Math.ceil(list.length / cols) - rows));
  list.slice(askScroll * cols, (askScroll + rows) * cols).forEach((o, i) => {
    const cx = x + (i % cols) * cw, cy = top + 34 + Math.floor(i / cols) * rh;
    h.g.fillStyle(C.well, 1); h.g.fillRoundedRect(cx + 2, cy + 2, cw - 6, rh - 5, 7);
    o.draw(cx + 26, cy + rh / 2 - 1);
    bagText(h, cx + 50, cy + 7, o.name, 12, T.bright); bagText(h, cx + 50, cy + 23, o.sub.slice(0, 38), 10, T.dim);
    bagHit(h, cx + 2, cy + 2, cw - 6, rh - 5, () => {
      const said = Potions.drink(key, sea ? { fish: o.id } : { charm: o.id });
      asking = null;
      if (said) { Sfx.play('potion-drink'); bagSay(h, sea ? `${o.name}: ${said}` : `${o.name} worn too. ${said}`); }
      h.render();
    });
  });
}

function crates(h: BagHost, top: number): void {
  const bottom = h.box.y + h.box.h - 14, have = Potions.crates(), keys = CRATE_ORDER.filter((c) => have[c]);
  grid(h, top, bottom, keys, (k, x, y, r) => drawCrate(h.g, k as Potions.CrateId, x, y + r * 0.7, r * 1.9), (k) => have[k as Potions.CrateId] ?? 0, 'No crates. Every fight you win gives a Treasure Crate.');
  const c = card(h, top, bottom);
  const id = keys.find((k) => k === picked);
  if (!id) return;
  const d = CRATES[id];
  drawCrate(h.g, id, c.x + c.w / 2, top + 130, 120);
  bagText(h, c.x + c.w / 2, top + 156, d.name, 17, hex(mix(d.color, 0xffffff, 0.45)), { display: true, ox: 0.5 });
  bagText(h, c.x + c.w / 2, top + 184, d.text, 13, T.normal, { ox: 0.5, wrap: c.w - 40 });
  const blocked = h.place === 'fight';
  bagButton(h, c.x + c.w / 2, bottom - 34, c.w - 50, blocked ? 'NOT DURING A FIGHT' : 'OPEN', d.color, () => openCrateShow(h, id), { disabled: blocked, h: 42, size: 16 });
}

/** The opening: `CrateScene` over the book, which waits. */
export function openCrateShow(h: BagHost, id: Potions.CrateId): void {
  h.scene.input.enabled = false;
  h.scene.scene.launch('CrateScene', { id, campaign: h.place === 'campaign', done: () => { h.scene.input.enabled = true; h.render(); } });
  h.scene.scene.bringToTop('CrateScene');
}

function shards(h: BagHost, top: number): void {
  const { x, w } = h.box, ids = SHARD_ELEMENTS, cols = 10, cw = (w - 32) / cols, rh = Math.min(72, (h.box.h - (top - h.box.y) - 40) / Math.ceil(ids.length / cols));
  ids.forEach((id, i) => {
    const el = findElementDef(id), n = PlayerData.getElementShards(id), cx = x + 16 + (i % cols + 0.5) * cw, cy = top + 4 + Math.floor(i / cols) * rh + rh / 2;
    h.g.fillStyle(n ? mix(C.plate, el?.color ?? 0xffffff, 0.2) : C.well, 1); h.g.fillRoundedRect(cx - cw / 2 + 2, cy - rh / 2 + 2, cw - 4, rh - 4, 6);
    drawElementShard(h.g, cx, cy - rh * 0.12, rh * 0.24, el?.color ?? 0xffffff, n ? 1 : 0.2);
    bagText(h, cx, cy + rh * 0.32, n ? `${el?.name ?? id} ${n}` : el?.name ?? id, 9, n ? T.bright : T.faint, { ox: 0.5, oy: 0.5, depth: DEPTH.content });
  });
  bagText(h, x + w / 2, h.box.y + h.box.h - 20, 'Found in the Hub\'s mine, and Wax in its garden. The shrine turns them into elements.', 11, T.dim, { ox: 0.5, oy: 0.5 });
}
