import type Phaser from 'phaser';
import { openQuestLog } from '../../quests/QuestHotkey';
import { hasJournal } from '../../quests/Quests';
import { Sfx } from '../../audio';
import { allSelectableElements } from '../../data/ElementRoster';
import { CHARMS } from '../../data/charms/CharmDefs';
import { ownsCharm } from '../../data/charms/CharmSave';
import * as PlayerData from '../../data/PlayerData';
import { drawFish, drawRod } from '../../isles/art/FishArt';
import { RODS } from '../../isles/content/stores';
import { allAreas, allCourts, allFish, benchSeats, councilSeatCount, courtChampions, getEncounter, getGeneTree, ISLES, PINNACLE, routeOpen } from '../../isles/IslesRegistry';
import * as Save from '../../isles/IslesSave';
import * as Isle from '../../isles/systems/Quests';
import { rodDetail, type Row } from '../../isles/world/Counters';
import { drawBottle, drawChalice } from '../../potions/PotionArt';
import { bottleKey, bottleName, bottleText, ISLE_NAMES } from '../../potions/PotionDefs';
import * as Potions from '../../potions/PotionSave';
import { drawIcon } from '../Icons';
import { BagHost, bagButton, bagList, bagTabs, ListState } from './Bag';

/** The campaign's own things: shown in the Ten Isles and in the Hub, for the save slot last played. */

type Page = 'quests' | 'satchel' | 'chalices' | 'log' | 'journal' | 'element';
const PAGES: { id: Page; label: string }[] = [
  { id: 'quests', label: 'LOCAL QUESTS' }, { id: 'satchel', label: 'FISH & RODS' }, { id: 'chalices', label: 'CHALICES' }, { id: 'log', label: 'FISH LOG' }, { id: 'journal', label: 'COURTS' }, { id: 'element', label: 'ELEMENT' },
];
const ACCENT = 0xffa050, GOOD = '#9dffb0', PRICE = '#ffd27a';
let page: Page = 'quests';
const lists: Record<string, ListState> = {};
export const campaignList = (): ListState => (lists[page] ??= { sel: 0, scroll: 0 });

/** What the Hub gives for a fish, in shards. */
export const fishShards = (coins: number): number => Math.max(1, Math.round(coins / 4));

/** Straight to the fish, from the Hub's angler. */
export function openFishBag(game: Phaser.Game): void { page = 'satchel'; openQuestLog(game, 'campaign'); }

export function renderCampaign(h: BagHost): void {
  const top = bagTabs(h, h.place === 'campaign' ? PAGES : PAGES.filter((p) => p.id !== 'element'), page, ACCENT, (p) => { page = p; h.render(); });
  if (page === 'element' && h.place !== 'campaign') page = 'quests';
  const rows = { quests: questRows, satchel: () => satchelRows(h), chalices: chaliceRows, log: logRows, journal: journalRows, element: elementRows }[page]();
  bagList(h, rows, campaignList(), top, ACCENT, page === 'quests' ? 'No quests from the locals. Whoever has one stands in a yellow circle.' : 'Nothing here yet.');
  if (page === 'quests' && rows.length) pourButtons(h);
}

// ── Local quests, and the two potions that go on them ──────────────────

const here = (): string => Save.S().area;
function questRows(): Row[] {
  return Isle.tracker(here()).map((q) => ({
    icon: '', name: q.name, right: q.ready ? 'DONE' : q.here ? 'HERE' : '', rightColor: q.ready ? GOOD : PRICE, verb: null,
    detail: [q.hint, '', ...(q.vile ? [`${q.vile} Vile Potion${q.vile > 1 ? 's' : ''} on it: +${q.vile * 50}% to do, +${q.vile * 50}% pay.`] : []), ...(Isle.state(q.id)?.skipped ? ['Swift-Skip used.'] : [])],
  }));
}
function pourButtons(h: BagHost): void {
  const q = Isle.tracker(here())[campaignList().sel];
  if (!q) return;
  const { x, y, w, h: ht } = h.box, left = x + Math.round(w * 0.54) + 36, dw = w - Math.round(w * 0.54) - 52;
  for (let i = 0; i < q.vile; i++) drawIcon(h.g, 'skull', left + dw / 2 + (i - (q.vile - 1) / 2) * 28, y + ht - 128, 11, 0x8fd61e);
  (['vile', 'swift'] as const).forEach((p, i) => {
    const key = [`${p}:b`, `${p}:x`].find((k) => Potions.countOf(k)), why = Isle.pourBlocker(q.id, p);
    bagButton(h, left + dw / 2, y + ht - 84 + i * 40, dw - 30, key ? `POUR ${bottleName(key).toUpperCase()} (${Potions.countOf(key)})` : `NO ${p === 'vile' ? 'VILE' : 'SWIFT-SKIP'} POTION`, p === 'vile' ? 0x8fd61e : 0x9ae0ff, () => {
      if (Isle.pour(q.id, key!)) Sfx.play('splash');
      h.render();
    }, { disabled: !key || !!why || h.place === 'fight', size: 11 });
  });
}

// ── Fish and rods ──────────────────────────────────────────────────────

function satchelRows(h: BagHost): Row[] {
  const s = Save.S(), hub = h.place === 'hub';
  const rods = RODS.filter((r) => Save.count(r.id) > 0).map((r): Row => ({
    icon: '', draw: (g, x, y, rr) => drawRod(g, r, x, y, rr), name: r.name, right: s.rod === r.id ? 'IN HAND' : '', rightColor: GOOD, detail: rodDetail(r), verb: s.rod === r.id ? null : 'USE THIS ROD',
    act: () => { s.rod = r.id; Save.persist(); Sfx.play('ui-equip'); return `${r.name} in hand.`; },
  }));
  const fish = allFish().filter((f) => Save.count(f.id) > 0).map((f): Row => ({
    icon: '', draw: (g, x, y, rr) => drawFish(g, f, x, y, rr), name: `${f.name}  ×${Save.count(f.id)}`, right: f.home === 'rare' ? 'RARE' : '', rightColor: '#ffd27a',
    detail: [`“${f.flavor}”`, '', f.isle ? `From the waters of ${ISLE_NAMES[f.isle]}.` : f.home === 'ocean' ? 'Bites off the ports.' : f.home === 'spirit' ? 'A spirit. It comes to Night bait.' : 'Bites everywhere.', `Sells for ${f.sell} coins in the isles, ${fishShards(f.sell)} shards in the Hub.`],
    verb: hub ? `SELL ONE  +${fishShards(f.sell)}` : null,
    act: () => { if (!Save.take(f.id, 1)) return null; PlayerData.addShards(fishShards(f.sell), true); Sfx.play('money'); return `Sold a ${f.name}.`; },
  }));
  return [...rods, ...fish];
}

// ── Chalices of Eternity ───────────────────────────────────────────────

function chaliceRows(): Row[] {
  const s = Save.S(), free = Save.freeCups(), rows: Row[] = s.perma.map((d, i): Row => {
    const key = bottleKey(d.parts, d.x ? 'x' : 'b'), charm = d.charm ? CHARMS.find((c) => c.id === d.charm) : undefined;
    return {
      icon: '', draw: (g, x, y, r) => { drawChalice(g, x, y, r, 0); drawBottle(g, key, x, y - r * 0.55, r * 0.5); }, name: `${bottleName(key)}${charm ? `: ${charm.name}` : ''}`, right: 'FOREVER', rightColor: '#ffe28a',
      detail: [...bottleText(key), '', 'Works in every campaign fight of this save.', 'Tipping it out frees the Chalice. The potion is lost.'], verb: 'TIP IT OUT',
      act: () => { Save.emptyCup(i); Sfx.play('splash'); return 'The Chalice is empty again.'; },
    };
  });
  rows.unshift({
    icon: '', draw: (g, x, y, r) => drawChalice(g, x, y, r, 0), name: free ? `${free} empty Chalice${free > 1 ? 's' : ''}` : 'Chalice of Eternity', right: `${s.cups.length}/12`, rightColor: '#ffe28a', dim: !free, verb: null,
    detail: ['A potion poured into one works in every campaign fight, for good, and takes up no room.', '', 'Each of the ten monarchs, the Obsidian King and the Fallen King leaves one.', ...(free ? ['', 'Pick a potion below to pour it in.'] : [])],
  });
  if (free) for (const key of Object.keys(Potions.bag())) {
    if (Save.cupBlocker(key)) continue;
    // Harmony keeps one charm for good: the first one owned that no Chalice holds yet.
    const charms = key.startsWith('harmony') ? CHARMS.filter((c) => ownsCharm(c.id) && !s.perma.some((d) => d.charm === c.id)) : [null];
    for (const c of charms) rows.push({
      icon: '', draw: (g, x, y, r) => drawBottle(g, key, x, y, r), name: `${bottleName(key)}${c ? `: ${c.name}` : ''}`, right: `×${Potions.countOf(key)}`, detail: [...bottleText(key), ...(c ? ['', `Holds ${c.name}.`] : [])], verb: 'POUR INTO A CHALICE',
      act: () => { if (!Save.pourCup(key, c?.id)) return null; Sfx.play('reward-big'); return `${bottleName(key)}, forever.`; },
    });
  }
  return rows;
}

// ── The books ──────────────────────────────────────────────────────────

const logRows = (): Row[] => allFish().map((f): Row => {
  const e = Save.S().fishLog[f.id], home = f.isle ? ISLE_NAMES[f.isle] : f.home === 'ocean' ? 'any ocean' : f.home === 'spirit' ? 'any water, for Night bait' : 'any water';
  return {
    icon: '', draw: (g, x, y, r) => drawFish(g, e ? f : { ...f, color: 0x3a3a48, fin: 0x2a2a36 }, x, y, r), name: e ? f.name : '??????', right: e ? `×${e.count}  ${e.best}cm` : '', rightColor: e ? '#9dd8ff' : '#7a7a8a', dim: !e, verb: null,
    detail: e ? [`“${f.flavor}”`, '', `Caught ${e.count}, best ${e.best} cm (${f.size[0]}–${f.size[1]}).`, `Lives in ${home}.`, `Fight: ${'●'.repeat(f.fight)}${'○'.repeat(5 - f.fight)}`] : ['Not caught yet.', hasJournal('fish') ? 'Your Fishing Book says where to look.' : 'Depths, at the Quest Board, has a book that says where to look.'],
  };
});

function journalRows(): Row[] {
  const s = Save.S(), rows: Row[] = [], tick = (id: string): string => (s.encounters.includes(id) ? '✔' : '·');
  for (const isle of ISLES) {
    const freed = s.monarchs.includes(isle.monarch.id);
    rows.push({
      icon: freed ? '👑' : '🏝️', name: isle.name, right: freed ? 'FREE' : isle.monarch.name, rightColor: freed ? GOOD : '#ff8a6a', verb: null,
      detail: [`${isle.monarch.name}, ${isle.monarch.title}`, freed ? 'Fallen.' : 'Still on the throne.', ...(s.hard ? ['', '☄ You are inside the Fall.'] : [])],
    });
    for (const c of allCourts().filter((x) => x.isle === isle.id)) {
      const all = courtChampions(c), n = all.filter((e) => s.encounters.includes(e.id)).length, free = s.princes.includes(c.prince.id);
      rows.push({
        icon: free ? '🏳️' : '⚔️', name: `   ${c.name}`, right: free ? 'FREED' : `${n}/${all.length}`, rightColor: free ? GOOD : PRICE, verb: null,
        detail: [`${c.prince.name}, ${c.prince.title}`, '', ...all.map((e) => `${tick(e.id)} ${e.fallen ? '☄ ' : ''}${e.name} (${e.foeName})`)],
      });
    }
  }
  if (!routeOpen(PINNACLE.id)) return rows;
  const down = s.monarchs.includes(PINNACLE.monarch.id);
  rows.push({
    icon: down ? '⭐' : '🗡️', name: PINNACLE.name, right: down ? 'THE THRONE IS EMPTY' : `${Save.seatsWon()}/${councilSeatCount() || 60} seats`, rightColor: down ? GOOD : '#c9b0ff', verb: null,
    detail: [`${PINNACLE.monarch.name}, ${PINNACLE.monarch.title}`, down ? 'Fallen. The star is out.' : 'Still on the throne.', '', 'Sixty councilors on ten benches. Empty a bench and the stair above it opens.'],
  });
  for (const a of allAreas().filter((x) => x.isle === PINNACLE.id && benchSeats(x.id).length > 0)) {
    const seats = benchSeats(a.id).map((id) => getEncounter(id)).filter((e): e is NonNullable<typeof e> => !!e), n = seats.filter((e) => s.encounters.includes(e.id)).length;
    rows.push({ icon: n >= seats.length ? '🏳️' : '⚔️', name: `   ${a.name}`, right: n >= seats.length ? 'BROKEN' : `${n}/${seats.length}`, rightColor: n >= seats.length ? GOOD : PRICE, verb: null, detail: [a.subtitle, '', ...seats.map((e) => `${tick(e.id)} ${e.foeName}, ${e.seat ?? ''}`)] });
  }
  return rows;
}

function elementRows(): Row[] {
  const s = Save.S();
  return allSelectableElements().filter((e) => e.id !== 'quantum').map((e): Row => {
    const on = s.element === e.id;
    return {
      icon: '', draw: (g, x, y, r) => { g.fillStyle(0x0a0810, 1); g.fillCircle(x, y, r); g.fillStyle(e.color, 1); g.fillCircle(x, y, r * 0.84); g.fillStyle(0xffffff, 0.35); g.fillCircle(x - r * 0.25, y - r * 0.3, r * 0.25); },
      name: e.name, right: on ? 'YOU' : getGeneTree(e.id) ? 'GENES' : '', rightColor: on ? GOOD : '#d0a8ff', verb: on ? null : 'BECOME',
      detail: [on ? 'This is who you are on the isles.' : `Walk and fight as ${e.name}.`, '', getGeneTree(e.id) ? 'Has a gene tree (G).' : 'No gene tree.'],
      act: () => { s.element = e.id; Save.persist(); Sfx.play('unlock'); return `You are ${e.name} now.`; },
    };
  });
}
