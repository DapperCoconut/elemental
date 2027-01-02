import { crossOf, getPlant, type PlantDef } from '../../isles/trades/Goods';
import { bedAt, freshBed, type Growing, growMs, GRUB_MAX, isFat, isStalk, leavesAt, luck, pollinate, quick, shaded, timesTokens, unjoin, yieldOf } from '../../isles/trades/Works';
import { courtSkill } from '../Courts';
import { deed, deedCount } from '../Deeds';
import { can } from '../Ladders';
import { elite, xpOn, yieldOn } from '../Lists';
import { CLOTH, getMat, STAPLE, TIMBER, xpAt } from '../Materials';
import { gather, listOf, pay, spend } from '../Pay';
import { addMat, bonus, doneToday, gain, keep, level, markToday, matCount, SK, socketCount, today, tool } from '../Skills';
import { beenTo, bedsOf, courtOf, gardenOf, isleOfCourt, isPot, learned, neighbours, tierOfCourt } from './Layout';
import { GARDENS } from './Gardens';
import { harvestXp } from './HarvestXp';

/**
 * What a garden does by itself: plants join into giants, crosses come up in empty beds, grubs arrive and grow into something else, and things turn out strange.
 * None of it runs while nobody looks. `settle` catches a garden up with the clock, and says what changed.
 */

export interface News { key: string; text: string; kind: 'giant' | 'cross' | 'grub' | 'odd' | 'prism' | 'moth' | 'queen' | 'shade' }
const HOUR = 3_600_000;
const tried = (key: string, what: string): boolean => { const b = SK().beds[key]; if (b.tried?.includes(what)) return true; (b.tried ??= []).push(what); return false; };
/** What a plant is called: a cross nobody has picked yet has no name. */
export const called = (p: PlantDef): string => (p.cross && !deedCount(`harvest:${p.id}`) ? 'strange new plant' : p.name);
const half = (g: Growing | null): g is Growing => !!g && g.k >= 0.5 && !isStalk(g.plant);
const lifeElite = (): number => (elite('life') ? 1.25 : 1);

export const giantChance = (court: string, soil = 0): number => 0.24 * (gardenOf(court)?.giant ?? 1) * lifeElite() * luck() * (soil >= 3 ? 1.5 : 1);
export const crossChance = (court: string, bees: boolean): number => Math.min(0.9, 0.3 * (gardenOf(court)?.cross ?? 1) * lifeElite() * luck() * (bees ? 1.5 : 1));
/** May these two kinds join at all, at your level? */
export function mayJoin(a: PlantDef, b: PlantDef): boolean {
  if (!can('giant') || isStalk(a) || isStalk(b)) return false;
  if ((a.kind === 'shade' || a.kind === 'dusk' || b.kind === 'shade' || b.kind === 'dusk') && !can('giant-shade')) return false;
  return a.id === b.id || (can('giant-twin') && !!crossOf(a.id, b.id));
}
/** What could come up in the empty bed between these two, if you are good enough. */
export function mayCross(a: PlantDef, b: PlantDef): PlantDef | undefined {
  const c = crossOf(a.id, b.id);
  return c && (c.deep ? can('cross-two') : can('cross')) ? c : undefined;
}
/** A giant that shows. Before the signs can be read it is only found when it is ripe. */
export const giantShows = (g: Growing): boolean => !!g.giant && (!g.left || can('giant-sign'));

export function settle(court: string, now = Date.now()): News[] {
  const news: News[] = [], s = SK(), spots = bedsOf(court), garden = gardenOf(court);
  let moved = false;
  for (const { key } of spots) {
    const b = s.beds[key], p = b && getPlant(b.seed);
    if (!b || !p) continue;
    // Shade comes and goes with whatever is planted beside it.
    if (p.kind === 'shade') {
      const ok = shaded(key);
      if (!ok && !b.dark) { b.dark = now; moved = true; if (bedAt(key, now)?.left) news.push({ key, kind: 'shade', text: `The ${called(p)} has lost its shade, and waits.` }); } else if (ok && b.dark) { b.at += now - Math.min(now, b.dark); delete b.dark; moved = true; }
    }
    grubLife(key, b.grub ? now : 0, news);
    const g = bedAt(key, now);
    if (!half(g) || b.half) continue;
    // Halfway, once: does it come up strange, prismatic or golden?
    moved = true;
    b.half = 1;
    const odd = learned(can('cross-odd'), 'cross-odd') ? 0.08 * (garden?.odd ?? 1) : 0;
    if (Math.random() < odd * luck()) { b.half = 2; b.odd = Math.random() < (garden?.odd ? 0.82 : 0.66) ? 1 : -1; news.push({ key, kind: 'odd', text: `Something is odd about the ${called(p)}.` }); }
    if (learned(can('cross-prism'), 'cross-prism') && b.odd !== -1) {
      // Every kindness raises the odds, and a long run without one does too.
      const care = 0.012 + (b.bees ? 0.006 : 0) + (b.soil ?? 0) * 0.003 + (b.fed ?? 0) * 0.002, dry = s.dry.prism ?? 0;
      if (Math.random() < care * (garden?.prism ?? 1) * luck() || dry >= 45) { b.grade = 4; s.dry.prism = 0; news.push({ key, kind: 'prism', text: `The ${called(p)} is coming up in every colour.` }); } else { s.dry.prism = dry + 1; if (garden?.golden && Math.random() < garden.golden) { b.grade = 3; news.push({ key, kind: 'prism', text: `The ${called(p)} is coming up golden.` }); } }
    }
  }
  // Two of a kind side by side.
  for (const { key } of spots) {
    for (const other of neighbours(key)) {
      if (other < key) continue;
      const a = bedAt(key, now), b = bedAt(other, now);
      if (!half(a) || !half(b) || a.giant || b.giant || a.bed.queen || b.bed.queen || !mayJoin(a.plant, b.plant) || tried(key, `g${other}`)) continue;
      moved = true;
      if (Math.random() >= giantChance(court, Math.max(a.bed.soil ?? 0, b.bed.soil ?? 0))) continue;
      join(key, other, now);
      if (can('giant-sign')) news.push({ key, kind: 'giant', text: a.plant.id === b.plant.id ? `Two ${called(a.plant)} plants are growing into one.` : `The ${called(a.plant)} and the ${called(b.plant)} are growing into one, with two hearts.` });
    }
  }
  // An empty bed between two kinds that go together.
  for (const { key } of spots) {
    if (s.beds[key] || isPot(key)) continue;
    const by = neighbours(key).map((k) => bedAt(k, now)).filter(half).filter((g) => !g.giant);
    cross: for (const a of by) for (const b of by) {
      if (a.key >= b.key) continue;
      const c = mayCross(a.plant, b.plant);
      if (!c || tried(a.key, `x${key}${b.key}`)) continue;
      moved = true;
      if (Math.random() >= crossChance(court, a.bees || b.bees)) continue;
      // It has been coming up since both of them were halfway.
      const from = (g: Growing): number => (g.plant.kills ? now : g.bed.at + growMs(g.plant, g.key, g.again) * 0.5);
      s.beds[key] = { ...freshBed(key, c, Math.min(now, Math.max(from(a), from(b)))), cross: c.id };
      const isle = isleOfCourt(court);
      news.push({ key, kind: 'cross', text: `Something new is coming up between the ${called(a.plant)} and the ${called(b.plant)}.` }, ...deed('cross', 1, isle).map((text) => ({ key, kind: 'cross' as const, text })));
      gain('gardening', xpAt(c.tier, c.deep ? 60 : 40) * xpOn(isle));
      break cross;
    }
  }
  if (moved) keep();
  return news;
}

/** Makes one plant of two. They are as far along as the two of them were on average. */
export function join(a: string, b: string, now = Date.now()): void {
  const ga = bedAt(a, now), gb = bedAt(b, now), s = SK();
  if (!ga || !gb) return;
  const k = (ga.k + gb.k) / 2, kills = Math.round((ga.kills + gb.kills) / 2), bees = ga.bees || gb.bees, fed = Math.max(ga.fed, gb.fed), grade = Math.max(ga.bed.grade ?? 0, gb.bed.grade ?? 0), soil = Math.max(ga.bed.soil ?? 0, gb.bed.soil ?? 0);
  for (const g of [ga, gb]) {
    const x = s.beds[g.key];
    // Too big for a grub, and nothing about it is half of anything.
    delete x.grub; delete x.odd;
    x.giant = g === ga ? b : a; x.fed = fed; x.half = 1;
    if (bees) x.bees = true;
    if (grade) x.grade = grade;
    if (soil) x.soil = soil;
    if (g.plant.kills) x.kills = kills; else x.at = now - growMs(g.plant, g.key, g.again) * k;
  }
  // Some of them will not sit still for it.
  if (can('giant-walk') && Math.random() < 0.4) { s.beds[a].walk = 1; s.beds[b].walk = 1; }
  keep();
}

// ── Grubs ──────────────────────────────────────────────────────────────

/** What a grub does in its own time: arrives, eats its fill, and then turns into something, if you are good enough for it to. */
function grubLife(key: string, now: number, news: News[]): void {
  const b = SK().beds[key], p = b && getPlant(b.seed);
  if (!now || !b?.grub || !p || b.queen) return;
  const g = b.grub, ms = growMs(p, key, !!b.again);
  if (g.ate < 0) {
    if (g.at >= b.at + ms) { delete b.grub; keep(); return; }
    if (g.at > now) return;
    g.ate = 0; keep();
    news.push({ key, kind: 'grub', text: `A Greedy Grub is at the ${called(p)}.` });
  }
  const st = bedAt(key, now)?.grub;
  if (!st?.full) return;
  const queen = can('grub-queen') && hash(`${key}${Math.round(g.at)}`) % 100 < (b.lured ? 50 : 34);
  if (queen) {
    if ((now - b.at) / ms < 1 + GRUB_MAX) return;
    b.queen = true; delete b.grub; keep();
    news.push({ key, kind: 'queen', text: `A grub finished the whole ${called(p)}. She is a Grub Queen now.` });
  } else if (can('grub-moth') && now - g.at > ms * 1.05) {
    delete b.grub; keep();
    let n = 0;
    for (const o of bedsOf(courtOf(key))) if (pollinate(o.key)) n++;
    news.push({ key, kind: 'moth', text: n ? `A moth came out at the ${called(p)}, and ${n} ${n === 1 ? 'plant bears' : 'plants bear'} double for it.` : `A moth came out at the ${called(p)}, and flew off.` });
  }
}
export function hash(s: string): number { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

export interface Squashed { share: number; extra: number; got: string[]; lines: string[]; fat: boolean }
/** Gives a plant back what was eaten, and half as much again. What it has no use for any more makes the harvest bigger. */
export function squashGrub(key: string): Squashed | null {
  const g = bedAt(key), court = courtOf(key), isle = isleOfCourt(court);
  if (!g?.grub) return null;
  const fat = isFat(g), ate = gardenOf(court)?.snapjaws ? Math.max(0.2, g.grub.ate) : g.grub.ate, b = g.bed, ms = growMs(g.plant, key, g.again);
  // Taking the grub off gives back what it ate by itself, except where the snapjaws never let it eat.
  const more = ate * (gardenOf(court)?.snapjaws ? 1.5 : 0.5), now = Date.now(), at = b.dark ? Math.min(now, b.dark) : now, was = (at - b.at) / ms;
  delete b.grub;
  b.at -= more * ms;
  const over = Math.max(0, Math.min(ate * 1.5, was + more - 1));
  if (over > 0) b.plus = Math.min(1, (b.plus ?? 0) + over);
  const got: string[] = [];
  if (fat && can('grub-silk')) got.push(`good:grubsilk:${g.grub.full ? 2 : 1}`);
  if (got.length) pay(got);
  keep();
  gain('gardening', xpAt(g.plant.tier, fat ? 20 : 12) * xpOn(isle));
  return { share: ate * 1.5, extra: over, got, lines: deed('grub', 1, isle), fat };
}
/** A lure on a bed: a grub comes to it almost at once. */
export const canLure = (g: Growing): boolean => can('grub-lure') && !g.plant.kills && !isStalk(g.plant) && !g.giant && !isPot(g.key) && g.left > 0 && !g.bed.queen && !(g.bed.grub && (g.grub || g.bed.lured)) && g.k < 0.85;
export function lure(key: string): boolean {
  const g = bedAt(key);
  if (!g || !canLure(g) || !spend(['keep:lureleaf:1'])) return false;
  g.bed.grub = { at: Date.now() + quick(30_000), ate: -1 };
  g.bed.lured = true;
  keep();
  return true;
}
const JAR = 'jargrub';
export const jarFull = (): boolean => matCount(JAR) > 0;
export const canJar = (g: Growing): boolean => can('grub-jar') && tool('jar') > 0 && isFat(g) && !jarFull();
export function jarGrub(key: string): string[] | null {
  const g = bedAt(key);
  if (!g || !canJar(g)) return null;
  delete g.bed.grub;
  addMat(JAR, 1, false);
  gain('gardening', xpAt(g.plant.tier, 12));
  return deed('grub', 1, isleOfCourt(courtOf(key)));
}
/** The plant eats it, and is ripe. */
export function feedJar(key: string): boolean {
  const g = bedAt(key);
  if (!g || !g.left || !jarFull() || isStalk(g.plant) || g.grub || g.dark) return false;
  addMat(JAR, -1, false);
  for (const k of g.giant ? [key, g.giant] : [key]) { const b = SK().beds[k], p = getPlant(b.seed)!; delete b.grub; if (p.kills) b.kills = p.kills; else b.at = Date.now() - growMs(p, k, !!b.again); }
  keep();
  return true;
}

/** How a fight over a bed came out: the Grub Queen on it, or somebody living on a leaf of its beanstalk. */
export function settleGarden(t: { what: 'grub'; bed: string } | { what: 'leaf'; bed: string; leaf: number }, won: boolean): string[] {
  const b = SK().beds[t.bed], p = b && getPlant(b.seed), court = courtOf(t.bed), isle = isleOfCourt(court);
  if (!b || !p) return [];
  if (t.what === 'grub') {
    if (!b.queen) return [];
    delete b.queen; delete b.grub;
    b.at = Date.now() - growMs(p, t.bed, !!b.again);
    if (!won) { keep(); return ['She got away, and left the plant as it was. It is ripe.']; }
    b.plus = Math.min(2, (b.plus ?? 0) + 1);
    const got = pay([...timesTokens(b.got, yieldOf(t.bed)), 'good:jelly:1', ...(can('grub-silk') ? ['good:grubsilk:3'] : [])]);
    if (p.cut) SK().beds[t.bed] = freshBed(t.bed, p, Date.now(), 0, true); else delete SK().beds[t.bed];
    keep();
    gain('gardening', Math.round((xpAt(p.tier, 120) + xpAt(p.tier, harvestXp(p.ms))) * xpOn(isle)));
    return [`In her: ${listOf(got)}`, ...deed('grubqueen', 1, isle), ...deed('harvest', 1, isle), ...deed(`harvest:${p.id}`)];
  }
  if (!won) return ['You fell off, and landed on something soft. The leaf is still there.'];
  const tier = tierOfCourt(court), top = leavesAt(t.bed), pays = gardenOf(court)?.leafPay ?? 1, n = t.leaf;
  b.leaf = Math.max(b.leaf ?? 0, n);
  const out = [`Leaf ${n} of ${top}: ${listOf(pay(timesTokens([`coins:${18 + tier * 10 + n * 6}`, `good:${STAPLE.gardening[tier]}:${2 + n}`], bonus('gardening') * pays)))}`];
  gain('gardening', Math.round(xpAt(tier, 30) * xpOn(isle)));
  if (b.leaf >= top) {
    const names = pay([...timesTokens([...b.got, `good:${CLOTH[tier]}:${4 + tier}`, ...(tier > 1 ? [`good:${TIMBER[tier]}:${3 + tier}`] : []), 'orbs:1', ...(top >= 5 ? ['crate:item-epic'] : [])], Math.min(6, yieldOf(t.bed)) * pays), ...(Math.random() < 0.5 ? [`seed:${p.id}:1`] : [])]);
    delete SK().beds[t.bed];
    out.push(`The top: ${listOf(names)}`, ...deed('harvest', 1, isle), ...deed(`harvest:${p.id}`));
    gain('gardening', Math.round(xpAt(tier, 90) * xpOn(isle)));
  }
  keep();
  return out;
}

// ── The sprinkler ──────────────────────────────────────────────────────

const SPRINKLE = 'sprinkler:';
export const sprinklersOut = (): string[] => Object.keys(SK().left).filter((k) => k.startsWith(SPRINKLE)).map((k) => k.slice(SPRINKLE.length)).filter((c) => !gardenOf(c)?.sprinkler);
export const mayField = (): boolean => learned(can('sprinkler'), 'sprinkler') && tool('sprinkler') > 0;
/** Is one running here? Clockwork's own needs nothing but the lesson. */
export const sprinkled = (court: string): boolean => (gardenOf(court)?.sprinkler ? learned(can('sprinkler'), 'sprinkler') : mayField() && sprinklersOut().includes(court));
export function setSprinkler(court: string): string {
  const out = sprinklersOut(), s = SK();
  if (out.includes(court)) { delete s.left[SPRINKLE + court]; keep(); return 'Taken up again.'; }
  while (out.length >= tool('sprinkler')) { const c = out.shift()!; delete s.left[SPRINKLE + c]; }
  s.left[SPRINKLE + court] = Date.now();
  keep();
  return 'It is running. It picks and replants while you are away.';
}
/** What it did since you were last here. A helper fills up after eight hours, works at a quarter of your speed, and never touches your best tier. */
export function tendAway(court: string): string[] {
  if (!sprinkled(court)) return [];
  const s = SK(), id = SPRINKLE + court, now = Date.now(), last = Math.min(now, s.left[id] ?? now), gone = Math.min(now - last, quick((elite('electricity') ? 12 : 8) * HOUR));
  s.left[id] = now;
  keep();
  if (gone < quick(10 * 60_000)) return [];
  const best = Math.min(5, 1 + Math.floor(level('gardening') / 20)), speed = 0.25 * (gardenOf(court)?.sprinkler ?? 1) * 1.08 ** socketCount('fast', 'sprinkler'), isle = isleOfCourt(court), got: string[] = [];
  let n = 0, xp = 0;
  for (const { key } of bedsOf(court)) {
    const b = s.beds[key], p = b && getPlant(b.seed);
    // It leaves alone whatever has something special about it.
    if (!b || !p || p.kills || isStalk(p) || b.giant || b.queen || b.cross || b.grade || b.dark || (p.tier >= best && best > 1)) continue;
    const ms = growMs(p, key, true), first = b.at + growMs(p, key, !!b.again), free = now - Math.max(last, first);
    if (free <= 0) continue;
    const turns = Math.min(10, 1 + Math.floor(free * speed / ms));
    for (let i = 0; i < turns; i++) got.push(...timesTokens(i ? getPlant(p.id)!.bears[0][1] : b.got, Math.min(3, yieldOf(key)) * (1 + 0.05 * socketCount('yield', 'sprinkler'))));
    n += turns; xp += xpAt(p.tier, harvestXp(p.ms)) * 0.25 * turns;
    s.beds[key] = { ...freshBed(key, p, now - Math.min(ms * 0.9, (free * speed) % ms), 0, !!p.cut) };
  }
  if (!n) return [];
  const names = pay(gather(got.filter((t) => !t.startsWith('seed:'))));
  gain('gardening', Math.round(xp));
  return [`The sprinkler picked ${n} ${n === 1 ? 'plant' : 'plants'} and put them back: ${listOf(names)}`, ...deed('harvest', n, isle)];
}

// ── The World Bloom ────────────────────────────────────────────────────

const WORLD = 'worldbloom';
/** Which garden it is in today, or null: taken already, or not yet for you. */
export function worldBloom(): string | null {
  if (!can('giant-world') || doneToday(WORLD)) return null;
  const mine = Object.keys(GARDENS).filter((c) => deedCount(`garden:${c}`) > 0);
  return mine.length ? mine[hash(`bloom${today()}`) % mine.length] : null;
}
export const WORLD_PETALS = 6;
/** One petal of it. The last takes the whole thing with it. */
export function plucked(court: string, i: number): string[] {
  const t = tierOfCourt(court), m = bonus('gardening') * yieldOn(isleOfCourt(court));
  return timesTokens([[`good:${STAPLE.gardening[t]}:12`], [`good:${CLOTH[t]}:12`], ['good:giantsap:2', 'good:compost:6'], t > 1 ? [`good:${TIMBER[t]}:10`] : ['good:dye:10'], ['orbs:3', 'crate:item-epic'], ['good:prismpetal:1', 'good:giantsap:2', 'crate:treasure-epic']][i] ?? [], i === 4 ? 1 : m);
}
export function endBloom(court: string): string[] {
  markToday(WORLD);
  const isle = isleOfCourt(court);
  gain('gardening', Math.round(xpAt(tierOfCourt(court), 260) * xpOn(isle)));
  return [...deed('giant', 1, isle), ...deed('harvest', 1, isle)];
}

// ── Visitors ───────────────────────────────────────────────────────────

export interface Order { slot: number; i: number; mat: string; n: number; coins: number; extra: string | null; who: number }
const STAY = 3 * HOUR;
/** Whoever has turned up in this garden wanting something, and has not had it yet. A new one comes every three hours. */
export function visitorsAt(court: string): Order[] {
  if (!learned(can('visitors'), 'visitors') || courtSkill(court)?.skill !== 'gardening') return [];
  const g = gardenOf(court), slot = Math.floor(Date.now() / quick(STAY)), t = tierOfCourt(court), out: Order[] = [];
  for (let i = 0; i < (g?.visitors ?? 1); i++) {
    if (SK().left[`visitor:${court}:${i}`] === slot) continue;
    const h = hash(`${court}${slot}:${i}`), tier = Math.max(1, t - (h % 3 === 0 ? 1 : 0)), wants = [STAPLE.gardening[tier], CLOTH[tier], ...(tier > 1 ? [TIMBER[tier]] : ['dye', 'comb'])], mat = wants[(h >>> 4) % wants.length], n = 8 + (h >>> 8) % 12;
    out.push({ slot, i, mat, n, coins: Math.round(getMat(mat)!.sell * n * 3 * (g?.visitorPay ?? 1)), extra: h % 5 < 2 ? (t >= 4 ? 'crate:item-epic' : 'crate:item-rare') : null, who: h });
  }
  return out;
}
export function serve(court: string, o: Order): string[] | null {
  if (!spend([`good:${o.mat}:${o.n}`])) return null;
  SK().left[`visitor:${court}:${o.i}`] = o.slot;
  const isle = isleOfCourt(court), names = pay([`coins:${o.coins}`, ...(o.extra ? [o.extra] : [])]);
  gain('gardening', Math.round(xpAt(tierOfCourt(court), 45) * xpOn(isle)));
  return [`Sold: ${listOf(names)}`, ...deed('order', 1, isle)];
}

/** You have walked into a garden: what it teaches is yours from now on. Returns what was learned. */
export function arrive(court: string): string[] {
  const g = gardenOf(court);
  if (!g || deedCount(`garden:${court}`) > 0) return [];
  const before = new Set((g.teaches ?? []).filter((id) => beenTo(court) && can(id)));
  deed(`garden:${court}`);
  const now = (g.teaches ?? []).filter((id) => can(id) && !before.has(id));
  return now.length ? [`Learned here: ${now.map((id) => LESSON[id] ?? id).join(', ')}.`] : [];
}
export const LESSON: Record<string, string> = {
  bellows: 'bellows', bees: 'leading bees', compost: 'compost', 'kind-shade': 'shade plants', 'kind-tree': 'trees', 'kind-stalk': 'the beanstalk', pots: 'pots', 'cross-odd': 'mutations',
  'kind-dusk': 'dusk plants', sprinkler: 'sprinklers', visitors: 'visitors', 'cross-seed': 'saving seeds', noon: 'long noon', 'kind-sun': 'sun crops', 'cross-prism': 'prismatic plants',
};
export { unjoin };
