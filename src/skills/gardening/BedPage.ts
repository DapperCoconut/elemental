import { Sfx } from '../../audio';
import { drawFish } from '../../isles/art/FishArt';
import { allFish } from '../../isles/IslesRegistry';
import * as Save from '../../isles/IslesSave';
import { getPlant, type PlantDef, PLANTS } from '../../isles/trades/Goods';
import { drawSeed, drawToken } from '../../isles/trades/TradeArt';
import { bedAt, canLift, cap, feedBed, foodPower, type Growing, growMs, isStalk, KIND_NAME, lift, maxFed, plantSeed, SOIL_COST, SOIL_NAME, soilGain, soilOpen, timeText, uproot, whyNot } from '../../isles/trades/Works';
import type { Row, Tab } from '../../isles/world/Counters';
import { deedCount } from '../Deeds';
import { can, needText } from '../Ladders';
import { xpOn } from '../Lists';
import { drawMat, drawSupply, drawToolIcon } from '../MatArt';
import { getMat } from '../Materials';
import { have } from '../Pay';
import { matCount, SK, tool } from '../Skills';
import { drawGrub, drawSprinkler } from './BedArt';
import { bedsOf, courtOf, gardenOf, isleOfCourt, isPot, learned, neighbours, potsOpen, schoolOf } from './Layout';
import { drawPicture } from './PlantArt';
import { canJar, canLure, crossChance, feedJar, giantChance, jarFull, jarGrub, lure, mayCross, mayField, mayJoin, setSprinkler, sprinkled, sprinklersOut } from './Nature';

/** What is written on a bed: everything that can be done with it, one row each. Opened with R, or with E when nothing is waiting. */

export interface PageHost {
  close(): void;
  say(lines: string[]): void;
  planted(key: string): void;
  fed(key: string, token: string): void;
  moved(key: string): void;
}
/** The compost the next seed gets, until you choose another. */
let soilPick = 0;
export const soilChoice = (): number => Math.min(soilPick, soilOpen());
const pct = (n: number): string => `${Math.round(n * 100)}%`;
const known = (p: PlantDef): boolean => deedCount(`harvest:${p.id}`) > 0;
export const nameOf = (g: Growing): string => (g.plant.cross && g.bed.cross && !known(g.plant) ? 'Something new' : g.giant ? `Giant ${g.plant.name}` : g.plant.name);
const plain = (name: string, detail: string[]): Row => ({ icon: '', name, right: '', detail, verb: null, dim: true });
const from = (id: string): string => { const s = schoolOf(id); return s ? ` It is learned in ${cap(s)}.` : ''; };

/** What the beds beside this one would mean for a plant put here. */
export function besideText(key: string, p: PlantDef): string[] {
  const court = courtOf(key), out: string[] = [], seen = new Set<string>();
  for (const n of neighbours(key)) {
    const b = SK().beds[n], q = b && getPlant(b.seed);
    if (!b || !q || b.giant || seen.has(q.id)) continue;
    seen.add(q.id);
    if (mayJoin(p, q)) out.push(`Beside the ${q.name}: they may grow into one giant (${pct(giantChance(court, Math.max(b.soil ?? 0, soilChoice())))}).`);
    const c = mayCross(p, q);
    if (c) out.push(`With the ${q.name}, an empty bed between them may come up as ${known(c) ? c.name : 'something new'} (${pct(crossChance(court, false))}).`);
  }
  return out;
}

export function bedPage(key: string, h: PageHost): { title: string; tabs: Tab[] } {
  const g = bedAt(key);
  return g ? { title: nameOf(g).toUpperCase(), tabs: [{ label: 'THIS BED', rows: () => growing(key, h) }, ...common(key, h)] }
    : { title: isPot(key) ? 'AN EMPTY POT' : 'AN EMPTY BED', tabs: [{ label: 'SEEDS', rows: () => seeds(key, h) }, { label: 'COMPOST', rows: () => compost(key) }, ...common(key, h)] };
}
const common = (key: string, h: PageHost): Tab[] => [{ label: 'CROSSES', rows: () => crosses(key) }, { label: 'GARDEN', rows: () => garden(key, h) }];

function seeds(key: string, h: PageHost): Row[] {
  const mine = PLANTS.filter((s) => (SK().seeds[s.id] ?? 0) > 0), court = courtOf(key), soil = soilChoice();
  if (!mine.length) return [plain('You have no seeds', ['The seed stall in every gardening court sells them. Most harvests give some back.'])];
  return mine.map((p): Row => {
    const no = whyNot(key, p), good = soil > 0 && matCount('compost') >= SOIL_COST[soil];
    return {
      icon: '', draw: (g, x, y, r) => drawPicture(g, drawSeed, p, x, y, r), name: p.name, right: `×${SK().seeds[p.id]}`, dim: !!no,
      detail: [p.text, '', `${KIND_NAME[p.kind]}. ${p.kills ? `Grows with ${p.kills} fights won.` : `${isStalk(p) ? 'Ready to climb' : 'Ripe'} in ${timeText(growMs(p, key))}.`}`, ...(p.court === court ? ['It likes this soil: a fifth faster here.'] : []), ...(p.twice ? ['Bears twice.'] : p.cut ? ['Grows back after it is cut.'] : []), ...(no ? [no] : besideText(key, p)), ...(good ? [`With ${SOIL_NAME[soil]}: ${pct(soilGain(soil, court))} more.`] : [])],
      verb: no ? null : 'PLANT', act: () => { if (!plantSeed(key, p.id, soil)) return null; h.close(); h.planted(key); return null; },
    };
  });
}
function compost(key: string): Row[] {
  const court = courtOf(key), open = soilOpen(), need = ['compost', 'compost', 'compost-rich', 'compost-black'] as const;
  return SOIL_NAME.map((name, i): Row => {
    const no = i > open, have = matCount('compost');
    return {
      icon: '', draw: (g, x, y, r) => (i ? drawMat(g, 'compost', x, y, r * (0.7 + i * 0.1)) : (g.fillStyle(0x6a4a30, 1), g.fillEllipse(x, y, r * 1.6, r), undefined)), name, right: i ? `${have}/${SOIL_COST[i]}` : '', rightColor: i && have < SOIL_COST[i] ? '#ff9a8a' : '#9dffb0', dim: no,
      detail: [i ? `Everything the next plant bears: ${pct(soilGain(i, court))} more.` : 'Nothing dug in.', ...(i === 3 ? ['Giants come half as often again.'] : []), '', ...(no ? [`Needs ${needText(need[i])}.${i === 1 ? from('compost') : ''}`] : i ? ['It goes in with the seed. Compost is made at the workbench, from leaves, and turns up in the beds.'] : [])],
      verb: no ? null : soilChoice() === i ? 'CHOSEN' : 'USE THIS', act: () => { soilPick = i; Sfx.play('ui-equip'); return `${name}, from now on.`; },
    };
  });
}

/** What you can dig into a growing bed. */
function foods(key: string, g: Growing, h: PageHost): Row[] {
  const full = g.fed >= maxFed(g.bed), court = courtOf(key), fish = allFish().filter((f) => Save.count(f.id) > 0);
  const row = (token: string, name: string, n: number, draw: Row['draw']): Row => ({
    icon: '', draw, name: `${name}  ×${n}`, right: g.plant.kills ? '+1 fight' : `−${pct(foodPower(token, court))}`, dim: full || !g.left,
    detail: [full ? 'It has had all it can take.' : g.plant.kills ? 'Counts as one fight won.' : `Takes ${pct(foodPower(token, court))} off its growing time.`, ...(g.giant ? ['A giant takes six, and bears a tenth more for each.'] : [])],
    verb: full || !g.left ? null : 'DIG IN', act: () => { if (!feedBed(key, token)) return null; h.fed(key, token); return `${name} dug in.`; },
  });
  if (!can('feed') || isStalk(g.plant)) return [];
  const made = have('keep:feed:1'), salt = matCount('saltpetre');
  const out = [...(made ? [row('keep:feed:1', 'Plant Feed', made, (gg, x, y, r) => drawSupply(gg, 'feed', x, y, r))] : []), ...(salt ? [row('good:saltpetre:1', getMat('saltpetre')!.name, salt, (gg, x, y, r) => drawMat(gg, 'saltpetre', x, y, r))] : []), ...fish.map((f) => row(`fish:${f.id}:1`, f.name, Save.count(f.id), (gg, x, y, r) => drawFish(gg, f, x, y, r)))];
  return out.length ? out : [plain('Nothing to dig in', ['Plant Feed grows on Cinder Beans, Kettle Gourds and Cogweed. Fish and saltpetre will do as well.'])];
}
function growing(key: string, h: PageHost): Row[] {
  const g = bedAt(key);
  if (!g) return [plain('An empty bed', ['There is nothing in it any more.'])];
  const p = g.plant, soil = g.bed.soil ?? 0, rows: Row[] = [];
  rows.push({
    icon: '', draw: (gg, x, y, r) => drawPicture(gg, drawSeed, p, x, y, r, !!p.cross && !known(p)), name: nameOf(g), right: p.kills ? `${g.kills}/${p.kills}` : g.left ? timeText(g.left) : isStalk(p) ? 'UP' : 'RIPE', verb: null,
    detail: [known(p) || !p.cross ? p.text : 'Nobody has seen one of these. Pick it and you will know.', '', g.bees ? 'Bees have been: it bears double.' : 'Bees make it bear double.', `Soil: ${SOIL_NAME[soil]}.`, ...(isStalk(p) ? [] : [`Dug in: ${g.fed} of ${maxFed(g.bed)}.`]), ...(g.dark ? ['It has no shade. Plant something taller beside it.'] : []), ...(g.bed.odd ? ['It looks strange. It may bear double, or nothing.'] : []), ...(g.bed.grade === 4 ? ['Prismatic: ten times as much.'] : g.bed.grade === 3 ? ['Golden: three times as much.'] : []), ...(g.giant ? [`It bears for both beds, three times over.`] : besideText(key, p))],
  });
  if (g.grub && tool('jar') && can('grub-jar')) rows.push({ icon: '', draw: (gg, x, y, r) => drawGrub(gg, x, y + r * 0.7, r * 0.5, 1, 0), name: 'Put the grub in the Jar', right: jarFull() ? 'FULL' : '', dim: !canJar(g), detail: [jarFull() ? 'There is one in it already.' : canJar(g) ? 'Keep it. Any plant that eats it is ripe at once.' : 'It is not fat enough yet.'], verb: canJar(g) ? 'JAR IT' : null, act: () => { const l = jarGrub(key); if (!l) return null; h.say(l); h.moved(key); return 'Got it.'; } });
  rows.push(...foods(key, g, h));
  if (jarFull() && g.left && !isStalk(p)) rows.push({ icon: '', draw: (gg, x, y, r) => drawToolIcon(gg, 'jar', x, y, r, 1), name: 'Feed it the grub in the Jar', right: 'RIPE AT ONCE', rightColor: '#9dffb0', dim: !!g.grub || g.dark, detail: ['The plant eats it, and is ripe.'], verb: g.grub || g.dark ? null : 'FEED', act: () => { if (!feedJar(key)) return null; h.fed(key, 'keep:feed:1'); return 'It did not even chew.'; } });
  if (can('grub-lure') && !isPot(key)) { const n = have('keep:lureleaf:1'), ok = canLure(g) && n > 0; rows.push({ icon: '', draw: (gg, x, y, r) => drawSupply(gg, 'lureleaf', x, y, r), name: `Lure leaf  ×${n}`, right: g.bed.lured ? 'LAID' : '', dim: !ok, detail: ['A Greedy Grub comes to this bed almost at once.', ...(can('grub-queen') ? ['Left alone, half of those you lure become queens.'] : []), ...(n ? [] : ['', 'Made at the workbench.'])], verb: ok ? 'LAY IT' : null, act: () => { if (!lure(key)) return null; Sfx.play('vine-grow'); return 'Now wait.'; } }); }
  if (isPot(key) || gardenOf(courtOf(key))?.lift) rows.push({ icon: '', draw: (gg, x, y, r) => drawToken(gg, `seed:${p.id}:1`, x, y, r), name: 'Lift it out', right: '', dim: !canLift(g), detail: ['Carry it, pot and all, and set it down in any empty bed on the isles. It keeps what it has grown.', ...(SK().carry ? ['You are carrying one already.'] : [])], verb: canLift(g) ? 'LIFT' : null, act: () => { if (!lift(key)) return null; Sfx.play('vine-grow'); h.close(); h.moved(key); return null; } });
  let sure = false;
  rows.push({ icon: '', draw: (gg, x, y, r) => drawToolIcon(gg, 'trowel', x, y, r, Math.max(1, tool('trowel'))), name: 'Dig it up', right: '', detail: [p.cross ? 'A cross is lost for good when it is dug up.' : 'You get its seed back.'], verb: 'DIG UP', act: () => { if (!sure) { sure = true; return 'Again, to be sure.'; } if (!uproot(key)) return null; Sfx.play('rock-throw'); h.close(); h.moved(key); return null; } });
  return rows;
}

function crosses(key: string): Row[] {
  const rows: Row[] = [], all = PLANTS.filter((p) => p.cross), here = (id: string): boolean => neighbours(key).some((n) => SK().beds[n]?.seed === id);
  if (!can('cross')) return [plain('Crosses', [`Needs ${needText('cross')}.`, '', 'Two kinds with an empty bed between them can come up as a third.'])];
  let hidden = 0;
  for (const c of all) {
    const [a, b] = c.cross!.map((id) => getPlant(id)!), open = c.deep ? can('cross-two') : true;
    if (!known(c) && !(open && known(a) && known(b))) { hidden++; continue; }
    rows.push({ icon: '', draw: (g, x, y, r) => drawPicture(g, drawSeed, c, x, y, r, !known(c)), name: known(c) ? c.name : 'Something new', right: here(a.id) && here(b.id) ? 'HERE' : '', rightColor: '#ffb0e0', detail: [...(known(c) ? [c.text, ''] : []), `${a.name} and ${b.name}, with an empty bed beside them both.`, '', `Once both are half grown there is a chance of ${pct(crossChance(courtOf(key), false))}, and half as much again with bees.`], verb: null });
  }
  if (hidden) rows.push(plain(`${hidden} you have not worked out`, ['You can work out a cross once you have grown both of its parents.', ...(can('cross-two') ? [] : ['', `Ten of them need ${needText('cross-two')}.`])]));
  return rows;
}

function garden(key: string, h: PageHost): Row[] {
  const court = courtOf(key), d = gardenOf(court), rows: Row[] = [], beds = bedsOf(court);
  rows.push({ icon: '', draw: (g, x, y, r) => drawToolIcon(g, 'can', x, y, r, Math.max(1, tool('can'))), name: cap(court), right: '', verb: null, detail: [d?.rule ?? 'A quiet bit of ground.', '', `${beds.filter((b) => !isPot(b.key)).length} beds${potsOpen() ? ' and two pots' : ''}. Giants ${pct(giantChance(court))}, crosses ${pct(crossChance(court, false))}.`, ...(xpOn(isleOfCourt(court)) > 1 ? ['You learn more here than elsewhere.'] : [])] });
  const own = !!d?.sprinkler, on = sprinkled(court), ok = own ? learned(can('sprinkler'), 'sprinkler') : mayField();
  rows.push({
    icon: '', draw: (g, x, y, r) => { g.save(); g.translateCanvas(x, y + r * 0.8); g.scaleCanvas(r / 30, r / 30); drawSprinkler(g, 0, 0, 1); g.restore(); }, name: own ? 'The garden\'s own sprinkler' : 'Sprinkler', right: on ? 'RUNNING' : ok ? `${sprinklersOut().length}/${tool('sprinkler')} out` : '', rightColor: '#9dffb0', dim: !ok,
    detail: [ok ? 'While you are away it picks what is ripe and plants it again, at a quarter of your speed, for eight hours. It leaves your best kinds, blood plants and giants to you.' : tool('sprinkler') || own ? `Needs ${needText('sprinkler')}.${from('sprinkler')}` : 'It is made at the workbench.'],
    verb: ok && !own ? (on ? 'TAKE IT UP' : 'SET IT GOING') : null, act: () => { const t = setSprinkler(court); Sfx.play('splash'); h.moved(key); return t; },
  });
  for (const id of d?.teaches ?? []) rows.push({ icon: '', name: `Taught here: ${id.startsWith('kind-') ? KIND_NAME[id.slice(5) as PlantDef['kind']] : cap(id.replace(/^cross-/, ''))}`, right: can(id as Parameters<typeof can>[0]) ? 'LEARNED' : needText(id as Parameters<typeof needText>[0]), dim: !can(id as Parameters<typeof can>[0]), detail: ['First learned in this garden, and good everywhere after that.'], verb: null });
  return rows;
}
