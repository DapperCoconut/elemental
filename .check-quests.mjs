// Quest data check: names, elements, rewards, milestones, bounty foes. Then plays every quest of every giver through the
// real book-keeping, one event at a time, and prints what the whole board pays. No browser, no dev server.
//   node .check-quests.mjs
import { build } from './node_modules/esbuild/lib/main.js';
import { mkdtempSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
const dir = mkdtempSync(join(tmpdir(), 'quests-')), src = `${process.cwd()}/src`;
writeFileSync(`${dir}/phaser.mjs`, `const deep = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'prototype' ? {} : deep()), apply: () => deep(), construct: () => deep() });\nexport default deep();`);
writeFileSync(`${dir}/entry.ts`, ['quests/QuestData', 'quests/QuestText', 'quests/Quests', 'quests/BountyFoes', 'data/ElementRoster', 'data/PlayerData', 'data/MutationTree', 'data/Recipes', 'data/UnstableRecipes', 'invasion/HuskVariants', 'data/charms/CharmDefs', 'potions/PotionDefs', 'isles/IslesSave', 'isles/content/stores', 'potions/PotionSave', 'data/FocusRecipes', 'hub/HubGarden']
  .map((f, i) => `export * as m${i} from '${src}/${f}';`).join('\n'));
await build({ entryPoints: [`${dir}/entry.ts`], bundle: true, format: 'esm', outfile: `${dir}/out.mjs`, platform: 'node', logLevel: 'error', alias: { phaser: `${dir}/phaser.mjs` } });
const store = new Map();
globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) };
const M = await import(`${dir}/out.mjs`);
rmSync(dir, { recursive: true });
const [Data, Text, Q, Foes, Roster, Save, Tree, Rec, Un, Husks, Charms, Pot, Isles, Stores, Pots, Mix, Garden] = Array.from({ length: 17 }, (_, i) => M[`m${i}`]);

let bad = 0;
const fail = (s) => { bad++; console.log('  ✗', s); };
const known = (id, where) => { if (!Roster.findElementDef(id)) fail(`${where}: no element ${id}`); };
const paidEls = [], ids = new Set(), names = new Set();
for (const g of Data.ALL_LINES) {
  if (g.endless) { g.quests = Array.from({ length: 43 }, (_, i) => g.endless(i)); if (JSON.stringify(g.endless(7)) !== JSON.stringify(g.quests[7])) fail('endless quest 8 changes'); }
  known(g.element, g.id);
  for (const [i, q] of g.quests.entries()) {
    const at = `${g.id} ${i + 1} "${q.name}"`;
    if (names.has(q.name)) fail(`${at}: name used twice`); names.add(q.name);
    if (!q.brief || !q.tasks.length) fail(`${at}: empty`);
    if (q.reward.element) { paidEls.push(q.reward.element); if (!Roster.QUEST_ELEMENTS.some((e) => e.id === q.reward.element)) fail(`${at}: ${q.reward.element} is not a quest element`); }
    if (!Text.rewardChips(q.reward).length) fail(`${at}: pays nothing`);
    for (const [f, n] of q.reward.fish ?? []) if (!Stores.FISH.some((d) => d.id === f) || !(n > 0)) fail(`${at}: no fish ${f}`);
    if (q.reward.rod && !Stores.RODS.some((r) => r.id === q.reward.rod && r.quest)) fail(`${at}: ${q.reward.rod} is not a quest rod`);
    for (const t of q.tasks) {
      for (const f of t.fish ?? []) if (!Stores.FISH.some((d) => d.id === f)) fail(`${at}: no fish ${f}`);
      if (t.isle && !Stores.FISHERIES.some((w) => w.isle === t.isle)) fail(`${at}: no waters at ${t.isle}`);
      const s = Text.taskText(t);
      if (!s || /undefined|NaN/.test(s) || !Text.taskWhere(t) || !(Text.taskGoal(t) > 0)) fail(`${at}: task text "${s}"`);
      for (const f of [t.as, t.vs]) if (Array.isArray(f)) f.forEach((id) => known(id, at));
      for (const id of t.elements ?? []) if (!Husks.HUSK_FAMILIES.some((h) => h.elementId === id)) fail(`${at}: no ${id} husk`);
      if (t.on !== 'bounty') continue;
      const b = t.bounty;
      for (const id of b.pair ? [b.pair.ally, b.pair.second] : []) known(id, at);
      if (b.pair && Foes.bountyFight(b, 'fire').team?.[1] !== b.pair.ally) fail(`${at}: no ally`);
      if (ids.has(b.id)) fail(`${at}: bounty ${b.id} twice`); ids.add(b.id);
      const you = b.element === 'fire' ? 'water' : 'fire', one = Foes.bountyFight(b, you), two = Foes.bountyFight(b, you);
      if (JSON.stringify(one) !== JSON.stringify(two)) fail(`${at}: ${b.name} is not the same foe twice`);
      for (const m of one.foe.mutations) if (!Tree.getMutation(m)) fail(`${at}: mutation ${m}`);
      for (const c of one.foe.charms) if (!Charms.getCharm(c.id)) fail(`${at}: charm ${c.id}`);
      if (Tree.mutationLevel(one.foe.mutations) !== b.level + (b.mega?.length ?? 0) * Tree.MEGA_COST) fail(`${at}: ${b.name} is level ${Tree.mutationLevel(one.foe.mutations)}`);
    }
  }
}
if ([...paidEls].sort().join() !== Roster.QUEST_ELEMENTS.map((e) => e.id).sort().join()) fail(`elements paid: ${paidEls}`);
for (const n of Tree.MEGA_NODES) if (Tree.MUTATION_NODES.includes(n)) fail(`${n.id} is in the tree`);

// ── Play it ──
const base = { on: 'win', as: 'fire', vs: 'water', difficulty: 1, mutation: 0, capstone: false, hp: 0.1, seconds: 200 };
const fuse = (n, abstract) => Rec.RECIPES.slice(...(abstract ? [10, 10 + n] : [0, n])).forEach((r) => Save.unlockElement(r.result));
const first = (f, or) => (Array.isArray(f) ? f[0] : f === 'lab' ? 'oil' : f === 'abstract' ? 'magnet' : f === 'unstable' ? 'radiation' : f === 'base' ? 'life' : or);
const pool = (f) => (Array.isArray(f) ? f : f === 'lab' ? Rec.RECIPES.map((r) => r.result) : f === 'abstract' ? Rec.RECIPES.slice(10).map((r) => r.result) : f === 'unstable' ? Un.UNSTABLE_RECIPES.map((r) => r.result) : f === 'base' ? ['fire', 'water', 'life', 'air', 'earth'] : Roster.VAULT_ELEMENTS.concat(Roster.COMBINED_ELEMENTS).map((e) => e.id));
const KINDS = ['split', 'shift', 'snake', 'arena'];
function play(t) {
  const n = Text.taskGoal(t);
  if (t.on === 'fused') { fuse(Math.min(10, n), t.abstract); if (!t.abstract && n > 10) fuse(n - 10, true); return Q.note({ on: 'lab' }); }
  if (t.on === 'stabilised') { Un.UNSTABLE_RECIPES.slice(0, n).forEach((r) => Save.unlockElement(r.result)); return Q.note({ on: 'lab' }); }
  if (t.on === 'mixed') { Mix.FOCUS_MIXES.filter((m) => !t.lab || m.lab === t.lab).slice(0, n).forEach((m) => Save.unlockFocus(m.focusId)); return Q.note({ on: 'lab' }); }
  if (t.on === 'beds') { Save.addShards(1e6, true); while (Garden.bedsOpen() < n && Garden.buyBed()); return; }
  if (t.on === 'venom') { for (let k = 0; k < n; k++) Q.note({ on: 'venom', hard: !!t.hard, as: pool()[k] }); return; }
  if (t.on === 'logged') { Stores.FISH.slice(0, n).forEach((f) => { Isles.logFish(f.id, 1); Q.note({ on: 'fish', fish: f.id, home: f.home, isle: 'none', size: 0 }); }); return; }
  if (t.on === 'fish') {
    // Only what can really be caught together: a kind that fits, in waters that hold it.
    const fits = Stores.FISHERIES.flatMap((w) => Stores.fishIn(w.isle, w.ocean).map((f) => [f, w.isle]))
      .filter(([f, isle]) => (!t.fish || t.fish.includes(f.id)) && (!t.home || t.home.includes(f.home)) && (!t.isle || t.isle === isle));
    const by = new Map(fits.map((p) => [t.each === 'isle' ? p[1] : t.each === 'fish' ? p[0].id : 0, p])), list = [...by.values()];
    for (let k = 0; k < n; k++) { const p = t.each ? list[k] : list[0]; if (p) Q.note({ on: 'fish', fish: p[0].id, home: p[0].home, isle: p[1], size: t.minSize ?? 0 }); }
    return;
  }
  if (t.on === 'points') { for (let k = 0; k < n; k += t.minMutation ?? 5) Q.note({ ...base, mutation: t.minMutation ?? 5 }); return; }
  for (let k = 0; k < n; k++) {
    if (t.on === 'bounty') Q.note({ ...base, bounty: t.bounty.id });
    else if (t.on === 'win') Q.note({ ...base, as: t.each === 'as' ? pool(t.as)[k] : first(t.as, 'fire'), vs: t.each === 'vs' ? pool(t.vs)[k] : first(t.vs, 'water'), difficulty: t.minDifficulty ?? 1, mutation: t.minMutation ?? 0, capstone: !!t.capstone, hp: t.minHp ?? 0.1, seconds: t.within ?? 200, focus: !!t.focus });
    else if (t.on === 'husk') Q.note({ on: 'husk', element: t.elements?.[0] ?? (t.branded || t.minTier || t.category || t.boss ? 'fire' : undefined), tier: t.minTier ?? 0, category: t.category, boss: !!t.boss, difficulty: t.difficulty ?? 'normal' });
    else if (t.on === 'reach' || t.on === 'wave') Q.note({ on: 'wave', wave: t.wave ?? 1, difficulty: t.difficulty ?? 'normal' });
    else if (t.on === 'sample') Q.note({ on: 'sample', result: `r${k}` });
    else if (t.on === 'explode') Q.note({ on: 'explode', grave: !!t.grave });
    else if (t.on === 'legend') Q.note({ on: 'legend', rank: t.rank ?? 'fight' });
    else if (t.on === 'mine') Q.note({ on: 'mine', kind: t.kind ?? 'gem', floor: t.minFloor ?? 1 });
    else if (t.on === 'anomaly') Q.note({ on: 'anomaly', kind: t.kind ?? KINDS[k % 4] });
    else if (t.on === 'plant' || t.on === 'grow') Q.note({ on: t.on, seed: t.each ? Garden.SEEDS[k].id : t.seeds?.[0] ?? 'shard', bees: !!t.bees });
    else if (t.on === 'adventure') Q.note({ on: 'adventure', big: !!t.big });
    else Q.note({ on: t.on });
  }
}
const phaseIs = (id, want, where) => { if (Q.giverPhase(id) !== want) fail(`${where}: ${id} is ${Q.giverPhase(id)}, not ${want}`); };
for (const id of ['venom', 'silence', 'harvest', 'depths', 'stone', 'life', 'myth']) phaseIs(id, 'locked', 'a new save');
if (Q.hasJournal('hunter') || Q.hasJournal('lab') || Q.hasJournal('husk')) fail('a new save has a journal');
if (!Q.takeHunterJournal() || !Q.hasJournal('hunter') || Q.takeHunterJournal()) fail('talking to the hunter does not give the journal once');
if (Q.hasJournal('lab') || Q.giverPhase('hunt') !== 'offer') fail('the journal moved something else');
Q.note({ on: 'wave', wave: 4, difficulty: 'normal' }); phaseIs('silence', 'locked', 'wave 4');
Q.note({ on: 'wave', wave: 5, difficulty: 'normal' }); phaseIs('silence', 'offer', 'wave 5');
Q.note({ ...base, mutation: 9 }); phaseIs('harvest', 'locked', 'level 9'); Q.note({ ...base, mutation: 10 }); phaseIs('harvest', 'offer', 'level 10');
Q.note({ on: 'legend', rank: 'boss' }); phaseIs('myth', 'locked', 'a map boss'); Q.note({ on: 'legend', rank: 'final' }); phaseIs('myth', 'offer', 'the last boss');
Q.note({ on: 'dungeon' }); phaseIs('stone', 'locked', 'a dungeon'); Q.note({ on: 'mine', kind: 'rock', floor: 1 }); phaseIs('stone', 'offer', 'a rock');
Q.note({ on: 'fish', fish: 'fish-minnow', home: 'any', isle: 'fire', size: 0 }); phaseIs('depths', 'offer', 'a fish');
Q.note({ on: 'hasten' }); phaseIs('life', 'locked', 'no seed'); Garden.giveSeed('shard'); Garden.plant(0, 'shard'); phaseIs('life', 'offer', 'a seed in the ground');
Isles.createSlot(0, 'W', 'fire'); Isles.setActive(0);
if (Q.braceMult() !== 1 || Q.hasJournal('fish')) fail('a new save has a brace or a fishing book');
const luck = Q.anomalyChance();
fuse(1); Q.refreshGivers(); phaseIs('venom', 'offer', 'first fusion');
for (const g of Data.ALL_LINES) {
  // Venom's later lines each wait on the fight under the bench.
  if (g.id === 'venomHard') { phaseIs(g.id, 'locked', 'before the trapdoor'); if (!Q.hasTrapdoorKey() || Q.hasForbiddenKey()) fail('the wrong keys'); Save.markVenomDefeated(); }
  if (g.id === 'venomEndless') { phaseIs(g.id, 'locked', 'before the forbidden key'); if (!Q.hasForbiddenKey()) fail('no forbidden key'); Save.markVenomHardDefeated('kill'); }
  const total = {};
  for (const [i, q] of g.quests.entries()) {
    const at = `${g.id} ${i + 1}`;
    phaseIs(g.id, 'offer', at);
    Q.acceptQuest(g.id);
    q.tasks.forEach((t, k) => { const c = Q.taskCount(g.id, k); if (c < Text.taskGoal(t)) play(t); if (Q.taskCount(g.id, k) !== Text.taskGoal(t)) fail(`${at}: "${Text.taskText(t)}" stuck at ${Q.taskCount(g.id, k)}`); });
    phaseIs(g.id, 'ready', at);
    const had = Q.braceMult(), chance = Q.anomalyChance(), box = q.reward.crate, boxes = box ? (Pots.crates()[box] ?? 0) : 0, seeds = (q.reward.seeds ?? []).map(([id]) => Garden.seedCount(id));
    if (Q.turnIn(g.id)?.name !== q.name) fail(`${at}: not paid`);
    if (q.reward.brace && !(Q.braceMult() === q.reward.brace && q.reward.brace > had)) fail(`${at}: brace is ${Q.braceMult()}`);
    if (g.id === 'stone' && !(Q.anomalyChance() > chance)) fail(`${at}: anomalies no likelier`);
    if (box && (Pots.crates()[box] ?? 0) !== boxes + 1) fail(`${at}: no ${box} crate`);
    (q.reward.seeds ?? []).forEach(([id, n], k) => { if (Garden.seedCount(id) !== seeds[k] + n) fail(`${at}: no ${id} seeds`); });
    if (q.reward.rod && Isles.count(q.reward.rod) !== 1) fail(`${at}: no ${q.reward.rod} in the bag`);
    for (const k of q.reward.potions ?? []) if (k !== 'random:x' && !Pot.parseBottle(k)) fail(`${at}: no potion ${k}`);
    total.potions = (total.potions ?? 0) + (q.reward.potions?.length ?? 0);
    if (q.reward.element && !Save.isElementUnlocked(q.reward.element)) fail(`${at}: ${q.reward.element} not unlocked`);
    if (q.reward.journal && !Q.hasJournal(q.reward.journal)) fail(`${at}: no ${q.reward.journal} journal`);
    for (const [k, v] of Object.entries(q.reward)) if (typeof v === 'number' && k !== 'brace') total[k] = (total[k] ?? 0) + v;
  }
  phaseIs(g.id, g.endless ? 'offer' : 'finished', 'the end');
  console.log(`${g.id.padEnd(8)} ${g.quests.length} quests, pays`, JSON.stringify(total));
}
console.log(`anomalies ${Math.round(luck * 100)}% -> ${Math.round(Q.anomalyChance() * 100)}%`);
let line; while ((line = Q.nextNews())) if (!line.text || /undefined/.test(line.text)) fail(`news "${line.text}"`);
console.log(bad ? `${bad} problems` : 'quests ok');
process.exit(bad ? 1 : 0);
