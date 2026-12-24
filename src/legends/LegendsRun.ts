import { ELEMENT_DATA_MAP, ELEMENTS } from '../data/ElementRoster';
import { getElementUpgrades, getUpgradeDef } from '../data/Upgrades';
import { getBindableEnhancements, getMasteryDef, MASTERY_SLOTS, MasterySlot } from '../data/Mastery';
import { CHARMS, getCharm } from '../data/charms/CharmDefs';
import { effectOf, ownsCharm } from '../data/charms/CharmSave';
import { CharmEffect, describeCharm } from '../data/charms/CharmTypes';
import { crestSockets } from '../data/charms/Crests';
import { canGrow, getMutation, MUTATION_NODES, mutationColor, rollMutations, seededRng, getBranch } from '../data/MutationTree';
import { getFocusById } from '../data/Focuses';
import * as PlayerData from '../data/PlayerData';
import { BOONS, getBoon } from './Boons';
import { legendFocuses } from './GenericFocuses';
import { pick, rollRarity, sample } from './LegendsFoes';
import { drawMap, FINAL_MAP } from './LegendsMap';
import * as Save from './LegendsSave';
import type { Build, Card, Foe, LegendsFight, MapNode, Offer, Rarity, Run, Shop } from './LegendsTypes';
import { emptyBuild } from './LegendsTypes';
import { boostCharm, Brew, brew } from '../potions/PotionDefs';
import { asDrunk, getRunPotion, RUN_POTIONS } from './RunPotions';
import { note } from '../quests/Quests';
import { STAR_SIGNS, starCharm } from './StarSigns';

/** The rules of a legend: starting one, what squares pay, and what taking a card does. No drawing happens here. */

export const START_LIVES = 3;
export const RARITY_COLOR: Record<Rarity, number> = { common: 0xb9c0cf, rare: 0x4fb4ff, epic: 0xb45cff, legendary: 0xffb02e };

export function newRun(slot: number, element: string, tier: number): Run {
  const seed = `${Date.now().toString(36)}${Math.floor(Math.random() * 1e9).toString(36)}`;
  const run: Run = {
    v: 1, seed, element, tier, startedAt: Date.now(), lives: START_LIVES, dust: 20, endless: false,
    map: drawMap(seed, 0, element, tier), at: '0-0', done: ['0-0'], build: emptyBuild(), sockets: {}, offers: [], shop: null, open: null,
    rolls: 0, omen: 0, stats: { wins: 0, losses: 0, elites: 0, bosses: 0, earned: 0 },
  };
  // Two sockets start open, one of each cut where the crest has more than one, so the first charm is never a dead card.
  const cuts = socketCategories(run), firsts = cuts.map((_, i) => i).sort((a, b) => Number(cuts.indexOf(cuts[a]) !== a) - Number(cuts.indexOf(cuts[b]) !== b) || a - b);
  for (const i of firsts.slice(0, 2)) run.sockets[i] = '';
  Save.setRun(slot, run);
  return run;
}

/** The run's next dice. Every use moves them on, and the count is saved, so reloading never changes a roll. */
export const dice = (run: Run, tag: string): (() => number) => seededRng(`${run.seed}:${run.map.index}:${tag}:${run.rolls++}`);

export const nodeOf = (run: Run, id: string): MapNode | undefined => run.map.nodes.find((n) => n.id === id);
/** Squares you may step to: along a path from where you stand, once where you stand is dealt with. */
export function reachable(run: Run): string[] {
  if (run.open || run.offers.length) return [];
  return run.done.includes(run.at) ? nodeOf(run, run.at)?.next ?? [] : [run.at];
}

// ── The build ──────────────────────────────────────────────────────────

/** What actually comes to a fight: every charm in the pouch, narrowed to the ones set in open sockets. */
export function liveBuild(run: Run): Build {
  const set = new Set(Object.values(run.sockets));
  return { ...run.build, charms: run.build.charms.filter((c) => set.has(c.id)) };
}

/** What a build has drunk. A run's potions never wear off, and nobody is counting how many. */
export const buildBrew = (b: Build): Brew => brew(b.potions.map(asDrunk).filter((d) => !!d), Infinity);

/** Everything numeric in a build, but its mutations (the arena runs those itself). */
export function buildEffects(b: Build): CharmEffect[] {
  const out: CharmEffect[] = [], potions = buildBrew(b);
  for (const c of b.charms) { const d = getCharm(c.id); if (d) out.push(boostCharm(effectOf(d, c.form), potions.charmBoost)); }
  for (const id of b.boons) { const d = getBoon(id); if (d) out.push(d.effect); }
  out.push(potions.effect);
  return out;
}

export const socketCategories = (run: Run) => crestSockets(run.element, run.build.masteryOn);
export const sealedSockets = (run: Run): number[] => socketCategories(run).map((_, i) => i).filter((i) => !(i in run.sockets));

/** Set a charm in a socket of its kind (out of whichever it was in). */
export function setCharm(run: Run, id: string, index: number): boolean {
  const c = getCharm(id);
  if (!c || !(index in run.sockets) || socketCategories(run)[index] !== c.category) return false;
  for (const k of Object.keys(run.sockets)) if (run.sockets[k] === id) run.sockets[k] = '';
  run.sockets[index] = id;
  return true;
}
function autoSet(run: Run): void {
  const worn = new Set(Object.values(run.sockets));
  for (const c of run.build.charms) {
    if (worn.has(c.id)) continue;
    const cat = getCharm(c.id)?.category;
    const free = socketCategories(run).findIndex((s, i) => s === cat && run.sockets[i] === '');
    if (free >= 0) { run.sockets[free] = c.id; worn.add(c.id); }
  }
}
/** The sealed socket worth opening first: one a charm in the pouch is waiting for. */
export function nextSocket(run: Run): number | undefined {
  const worn = new Set(Object.values(run.sockets)), cats = socketCategories(run), sealed = sealedSockets(run);
  const waiting = new Set(run.build.charms.filter((c) => !worn.has(c.id)).map((c) => getCharm(c.id)?.category));
  return sealed.find((i) => waiting.has(cats[i])) ?? sealed[0];
}
export function openSocket(run: Run, index: number): void { if (!(index in run.sockets)) { run.sockets[index] = ''; autoSet(run); } }

/** Move the mastery ability `enhId` onto `slot` (or off, when it is already there). */
export function bindMastery(run: Run, enhId: string, slot: MasterySlot): void {
  const was = run.build.binds[slot] === enhId;
  for (const k of Object.keys(run.build.binds)) if (run.build.binds[k] === enhId) delete run.build.binds[k];
  if (!was) run.build.binds[slot] = enhId;
}

// ── Cards ──────────────────────────────────────────────────────────────

export interface CardFace { tag: string; title: string; emoji: string; color: number; rarity: Rarity; lines: string[] }

export function cardFace(run: { element: string; build: Build }, c: Card): CardFace {
  const el = ELEMENT_DATA_MAP[run.element];
  const face = (tag: string, title: string, emoji: string, rarity: Rarity, lines: string[], color = RARITY_COLOR[rarity]): CardFace => ({ tag, title, emoji, color, rarity, lines });
  switch (c.kind) {
    case 'upgrade': {
      const u = getUpgradeDef(run.element, c.slot);
      return face(`UPGRADE  ·  ${c.slot.toUpperCase()}`, u?.name ?? c.slot, el?.emoji ?? '⬆️', 'rare', [u?.description ?? ''], el?.color);
    }
    case 'mastery': {
      const m = getMasteryDef(run.element);
      return face('MASTERY', m?.name ?? 'Mastery', m?.enhancedEmoji ?? '🎖️', 'legendary', (m?.enhancements ?? []).map((e) => `${e.name}: ${e.hudDescription ?? e.description}`));
    }
    case 'focus': {
      const f = getFocusById(c.id);
      return face('FOCUS', f?.name ?? '', f?.emoji ?? '🔆', 'epic', [...(f?.gains ?? []).map((g) => `▲ ${g}`), ...(f?.costs ?? []).map((g) => `▼ ${g}`)], f?.tint);
    }
    case 'charm': case 'temper': {
      const d = getCharm(c.id)!, form = c.kind === 'temper' ? 'greater' : c.form;
      return face(`${form === 'greater' ? 'GREATER ' : ''}CHARM  ·  ${d.category.toUpperCase()}`, d.name, '', form === 'greater' ? 'epic' : 'rare', describeCharm(effectOf(d, form)));
    }
    case 'socket': return face('CREST', 'Open a Socket', '🔓', 'rare', ['One more charm can be set in your crest.']);
    case 'potion': {
      const p = getRunPotion(c.id);
      return face(p?.x ? 'X-POTION' : 'POTION', p?.name ?? c.id, '', p?.rarity ?? 'common', p?.lines ?? [], p?.color);
    }
    case 'boon': { const b = getBoon(c.id)!; return face('BOON', b.name, b.emoji, b.rarity, describeCharm(b.effect)); }
    case 'mutation': {
      const n = getMutation(c.id)!;
      return face(`MUTATION  ·  ${getBranch(n.branch).name.toUpperCase()}`, n.name, n.emoji, n.capstone ? 'legendary' : n.tier >= 4 ? 'epic' : n.tier >= 3 ? 'rare' : 'common', [n.desc], mutationColor(n));
    }
    case 'life': return face('LIFE', 'Another Life', '❤️', 'legendary', ['One more defeat before the legend ends.'], 0xff4d6d);
    case 'dust': return face('STARDUST', `${c.n} Stardust`, '✨', 'common', ['Spent at shops, and on a second look at a hand of cards.'], 0xffd970);
  }
}

export function takeCard(run: Run, c: Card): void {
  const b = run.build;
  switch (c.kind) {
    case 'upgrade': if (!b.upgrades.includes(c.slot)) b.upgrades.push(c.slot); break;
    case 'mastery': {
      b.masteryOn = true;
      const taken = new Set<string>();
      for (const e of getBindableEnhancements(run.element)) {
        const slot = (['f', 'r', 'q'] as MasterySlot[]).find((s) => MASTERY_SLOTS.includes(s) && !taken.has(s) && !e.excludeSlots?.includes(s));
        if (slot) { taken.add(slot); b.binds[slot] = e.id; }
      }
      autoSet(run);
      break;
    }
    case 'focus': b.focus = c.id; break;
    case 'charm': if (!b.charms.some((x) => x.id === c.id)) { b.charms.push({ id: c.id, form: c.form }); autoSet(run); } break;
    case 'temper': { const x = b.charms.find((y) => y.id === c.id); if (x) x.form = 'greater'; break; }
    case 'socket': { const i = nextSocket(run); if (i !== undefined) openSocket(run, i); break; }
    case 'potion': b.potions.push(c.id); break;
    case 'boon': b.boons.push(c.id); break;
    case 'mutation': if (!b.mutations.includes(c.id)) b.mutations.push(c.id); break;
    case 'life': run.lives++; break;
    case 'dust': run.dust += c.n; run.stats.earned += c.n; break;
  }
}

export const missingUpgrades = (run: Run): string[] => getElementUpgrades(run.element).map((u) => u.slot).filter((s) => !run.build.upgrades.includes(s));
export const growable = (run: Run): string[] => { const own = new Set(run.build.mutations); return MUTATION_NODES.filter((n) => !n.foeOnly && canGrow(n, own)).map((n) => n.id); };
export const focusCards = (run: Run): Card[] => legendFocuses(run.element).filter((id) => id !== run.build.focus).map((id) => ({ kind: 'focus', id }));

const boonCard = (r: Rarity, rng: () => number): Card => ({ kind: 'boon', id: pick(BOONS.filter((b) => b.rarity === r), rng).id });
export function charmCards(run: Run, n: number, rng: () => number, greater = 0): Card[] {
  const own = new Set(run.build.charms.map((c) => c.id));
  // Only cuts this crest has a socket for: many crests take one or two kinds.
  const cats = new Set(socketCategories(run));
  return sample(CHARMS.filter((c) => c.source.kind !== 'star' && cats.has(c.category) && !own.has(c.id)), n, rng).map((c) => ({ kind: 'charm', id: c.id, form: rng() < greater ? 'greater' : 'base' }));
}
/** A potion for the rest of the run. X-potions are the legendary ones. The same one can turn up again, and adds to itself. */
export const potionCard = (r: Rarity, rng: () => number): Card => ({ kind: 'potion', id: pick(RUN_POTIONS.filter((p) => p.rarity === r), rng).id });
function mutationCard(run: Run, rng: () => number, rarity: Rarity): Card {
  const own = growable(run);
  // The rarer the roll, the further up the tree it reaches.
  const deep = own.map((id) => getMutation(id)!).sort((a, b) => b.tier - a.tier);
  const top = rarity === 'epic' || rarity === 'legendary' ? deep.filter((n) => n.tier === deep[0]?.tier) : deep;
  return top.length ? { kind: 'mutation', id: pick(top, rng).id } : boonCard(rarity, rng);
}

const cardKey = (c: Card): string => `${c.kind}:${'id' in c ? c.id : 'slot' in c ? c.slot : ''}`;

/** A hand of `n` different cards, as good as where it was won. */
export function dealHand(run: Run, from: NonNullable<Offer['from']>, n: number, rng: () => number): Card[] {
  const m = Math.min(5, run.map.index), t = run.tier;
  const odds: Record<Rarity, number> = from === 'boss' ? { common: 0, rare: 0, epic: 60, legendary: 40 }
    : from === 'elite' ? { common: 0, rare: 55, epic: 33 + m * 5, legendary: 8 + m * 4 }
    : { common: Math.max(8, 60 - m * 16), rare: 32, epic: 9 + m * 7 + t, legendary: 2 + m * 2 };
  const out: Card[] = [], seen = new Set<string>();
  const missing = missingUpgrades(run);
  const push = (c: Card): void => { const k = cardKey(c); if (!seen.has(k)) { seen.add(k); out.push(c); } };
  if (from === 'fight' && missing.length) push({ kind: 'upgrade', slot: pick(missing, rng) });
  if (from === 'elite') push(rng() < 0.35 ? potionCard('legendary', rng) : potionCard('epic', rng));
  if (from === 'boss') { push(potionCard('legendary', rng)); push(boonCard('legendary', rng)); }
  for (let guard = 0; out.length < n && guard < 60; guard++) {
    const r = rollRarity(odds, rng), roll = rng();
    if (roll < 0.14) push(boonCard(r, rng));
    else if (roll < 0.5) push(potionCard(r, rng));
    else if (roll < 0.72) push(charmCards(run, 1, rng, from === 'fight' ? m * 0.12 : 0.6)[0] ?? boonCard(r, rng));
    else if (roll < 0.94) push(mutationCard(run, rng, r));
    else if (sealedSockets(run).length) push({ kind: 'socket' });
  }
  return out;
}

/** Three different boons. Every win ends in one of these: they are what a run is made of. */
export function boonHand(run: Run, from: NonNullable<Offer['from']>, rng: () => number): Card[] {
  const m = Math.min(4, run.map.index), out: Card[] = [];
  const odds: Record<Rarity, number> = from === 'boss' ? { common: 0, rare: 0, epic: 50, legendary: 50 }
    : { common: from === 'elite' ? 0 : Math.max(10, 55 - m * 20), rare: 36, epic: 12 + m * 8 + (from === 'elite' ? 14 : 0), legendary: 2 + m * 3 };
  for (let guard = 0; out.length < 3 && guard < 40; guard++) { const c = boonCard(rollRarity(odds, rng), rng); if (!out.some((x) => cardKey(x) === cardKey(c))) out.push(c); }
  return out;
}

const PRICE: Record<Rarity, number> = { common: 28, rare: 45, epic: 80, legendary: 130 };
export const priceOf = (run: Run, c: Card): number =>
  c.kind === 'life' ? 110 + run.map.index * 25 : c.kind === 'socket' ? 55 : c.kind === 'upgrade' ? 60 : Math.round(PRICE[cardFace(run, c).rarity] * (1 + run.map.index * 0.12));

export function stockShop(run: Run): Shop {
  const rng = dice(run, 'shop'), cards: Card[] = [];
  const missing = missingUpgrades(run);
  if (missing.length) cards.push({ kind: 'upgrade', slot: pick(missing, rng) });
  cards.push(potionCard('rare', rng), potionCard('epic', rng), potionCard('legendary', rng));
  cards.push(...charmCards(run, 1, rng, 0.35), boonCard('rare', rng), boonCard('epic', rng));
  if (sealedSockets(run).length) cards.push({ kind: 'socket' });
  cards.push({ kind: 'life' });
  const seen = new Set<string>();
  const stock = cards.filter((c) => { const k = cardKey(c); if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 8);
  if (!stock.some((c) => c.kind === 'life')) stock[stock.length - 1] = { kind: 'life' };
  return { stock: stock.map((card) => ({ card, price: priceOf(run, card), sold: false })), reroll: 15 };
}

// ── Fights ─────────────────────────────────────────────────────────────

/** The foe on a square as you would meet it now: what it was written with, plus whatever you have fed it since. */
export function foeAt(run: Run, n: MapNode): Foe {
  if (!run.omen || !n.foe) return n.foe!;
  const from = n.foe.mutations, level = from.reduce((s, id) => s + (getMutation(id)?.cost ?? 0), 0) + run.omen;
  return { ...n.foe, mutations: rollMutations(level, seededRng(`${run.seed}:${run.map.index}:omen:${n.id}:${run.omen}`), { from }) };
}

export const dustFor = (run: Run, f: Foe): number => ({ fight: 16, elite: 30, trial: 30, boss: 60, final: 100 }[f.rank] + run.map.index * 6 + run.tier * 2);
const shardsFor = (run: Run, f: Foe): number => ({ fight: 8, elite: 14, trial: 14, boss: 50, final: 250 }[f.rank] * (1 + run.map.index * 0.4 + run.tier * 0.2)) | 0;

export function fightPayload(slot: number, run: Run, n: MapNode): LegendsFight {
  return { slot, nodeId: n.id, you: liveBuild(run), foe: foeAt(run, n), tier: run.tier, mapIndex: run.map.index };
}

export interface FightResult {
  won: boolean;
  nodeId: string;
  rank: Foe['rank'];
  dust: number;
  shards: number;
  /** The element this win unlocked: an abstract one for a first map, `LEGEND_ELEMENT` for a first Legend. */
  unlocked?: string;
  /** Set when that was the last life: the run as it ended (its slot is already empty). */
  over?: Run;
}

/** Devotion: given the first time a Legend's final boss is beaten, whatever element climbed. */
export const LEGEND_ELEMENT = 'passion';

const ABSTRACT_OF: Record<string, string> = { fire: 'electricity', water: 'slime', life: 'fate', air: 'sound', earth: 'light' };

/** Writes a fight's result into the save the moment it is decided. The map only shows what this says. */
export function settleFight(fight: LegendsFight, won: boolean): FightResult | null {
  const run = Save.getRun(fight.slot);
  const n = run && nodeOf(run, fight.nodeId);
  if (!run || !n?.foe || run.map.index !== fight.mapIndex || run.done.includes(n.id)) return null;
  const rank = n.foe.rank, res: FightResult = { won, nodeId: n.id, rank, dust: 0, shards: 0 };
  run.at = n.id;
  if (!won) {
    run.lives--;
    run.stats.losses++;
    if (run.lives <= 0) { res.over = run; if (run.endless) Save.noteDepth(depthPast(run)); Save.setRun(fight.slot, null); return res; }
    Save.persist();
    return res;
  }
  run.done.push(n.id);
  note({ on: 'legend', rank });
  run.stats.wins++;
  run.omen = 0;
  res.dust = dustFor(run, n.foe);
  res.shards = shardsFor(run, n.foe);
  run.dust += res.dust;
  run.stats.earned += res.dust;
  PlayerData.addShards(res.shards);
  const rng = dice(run, 'win');
  if (rank === 'final') {
    run.stats.bosses++;
    run.endless = true;
    const fresh = STAR_SIGNS.filter((s) => { const c = starCharm(s.id); return c && !ownsCharm(c.id); });
    run.crowning = sample(fresh.length ? fresh : STAR_SIGNS, 3, rng).map((s) => s.id);
    if (!PlayerData.isElementUnlocked(LEGEND_ELEMENT)) {
      PlayerData.unlockElement(LEGEND_ELEMENT);
      res.unlocked = LEGEND_ELEMENT;
    }
  } else if (rank === 'boss') {
    run.stats.bosses++;
    run.lives++;
    takeCard(run, { kind: 'socket' });
    run.offers.push({ title: 'Spoils of the champion', cards: dealHand(run, 'boss', 3, rng), from: 'boss' }, { title: 'And a boon', cards: boonHand(run, 'boss', rng) });
    if (run.map.index === 0 && ELEMENTS.some((e) => e.id === run.element) && !PlayerData.getCompletedGauntlets().includes(run.element)) {
      PlayerData.completeGauntlet(run.element);
      res.unlocked = ABSTRACT_OF[run.element];
    }
  } else if (rank === 'trial' && !run.build.masteryOn) {
    run.stats.elites++;
    run.offers.push({ title: 'The trial is passed', cards: [{ kind: 'mastery' }] });
  } else {
    const from = rank === 'fight' ? 'fight' : 'elite';
    if (from === 'elite') run.stats.elites++;
    run.offers.push({ title: 'Take one', cards: dealHand(run, from, 3, rng), skip: 12, reroll: 10, from });
    run.offers.push({ title: 'And a boon', cards: boonHand(run, from, rng) });
  }
  if (run.endless) Save.noteDepth(depthPast(run));
  Save.persist();
  return res;
}

/** Squares climbed since the last boss of the story. */
export const depthPast = (run: Run): number => Math.max(0, (run.map.index - FINAL_MAP - 1) * 12 + (nodeOf(run, run.at)?.row ?? 0));

/** On to the next map, from the bottom. */
export function climbOn(slot: number, run: Run): void {
  run.map = drawMap(run.seed, run.map.index + 1, run.element, run.tier);
  run.at = '0-0';
  run.done = ['0-0'];
  run.open = null;
  run.shop = null;
  run.offers = [];
  Save.setRun(slot, run);
}

/** Splice carries other elements' kits and Immortality is a cheat: neither has a build of its own to grow. */
export const canClimb = (elementId: string): boolean => elementId !== 'quantum' && elementId !== 'immortality';
