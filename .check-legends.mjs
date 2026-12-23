// Plays whole legends without the arena: every element that can climb, map drawing, foes, hands, shops, events, and the
// numbers they turn into. Also builds every relic and the Zodiac. No browser, no dev server.
//   node .check-legends.mjs [runs-per-element]
import { build } from './node_modules/esbuild/lib/main.js';
import { mkdtempSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
const dir = mkdtempSync(join(tmpdir(), 'legends-')), N = Number(process.argv[2] ?? 2), src = `${process.cwd()}/src`;
writeFileSync(`${dir}/phaser.mjs`, `const deep = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'prototype' ? {} : deep()), apply: () => deep(), construct: () => deep() });\nexport default deep();`);
writeFileSync(`${dir}/entry.ts`, ['legends/LegendsRun', 'legends/LegendsMap', 'legends/LegendsFoes', 'legends/LegendsSave', 'legends/LegendsEvents', 'legends/Relics', 'legends/Boons', 'legends/StarSigns', 'data/ElementRoster', 'data/charms/CharmDefs', 'data/MutationTree', 'data/Focuses', 'isles/IslesRegistry']
  .map((f, i) => `export * as m${i} from '${src}/${f}';`).join('\n'));
await build({ entryPoints: [`${dir}/entry.ts`], bundle: true, format: 'esm', outfile: `${dir}/out.mjs`, platform: 'node', logLevel: 'error', alias: { phaser: `${dir}/phaser.mjs` } });
const store = new Map();
globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) };
const M = await import(`${dir}/out.mjs`);
const [Run, , Foes, Save, Ev, Relics, Boons, Signs, Roster, Charms, Tree, Focus, Isles] = Array.from({ length: 13 }, (_, i) => M[`m${i}`]);
rmSync(dir, { recursive: true });

let bad = 0;
const seen = new Set();
const fail = (s) => { bad++; if (!seen.has(s)) { seen.add(s); console.log('  ✗', s); } };
const rnd = Tree.seededRng('check');

// ── Data ──
for (const s of Signs.STAR_SIGNS) {
  if (!Signs.starCharm(s.id)) fail(`${s.id}: no star charm`);
  for (const [a, b] of s.lines) if (!s.stars[a] || !s.stars[b]) fail(`${s.id}: a line to nowhere`);
}
if (Signs.STAR_SIGNS.length !== 12) fail('not twelve signs');
const face = (run, c) => { const f = Run.cardFace(run, c); if (!f.title || !f.lines.length || f.lines.some((l) => !l || /undefined|NaN/.test(l)) || !Number.isFinite(f.color)) fail(`card ${JSON.stringify(c)} for ${run.element}: ${JSON.stringify(f)}`); return f; };
const count = {};
for (const kind of ['item', 'artifact']) for (const r of Relics.relicPool(kind)) {
  count[`${kind} ${r.rarity}`] = (count[`${kind} ${r.rarity}`] ?? 0) + 1;
  face({ element: 'fire', build: {} }, { kind, id: r.id });
  if (r.script && !Isles.getItemScript(r.script)) fail(`${r.id}: script ${r.script} missing`);
  if (Object.values(r.effect.stats ?? {}).some((v) => !Number.isFinite(v))) fail(`${r.id}: a stat is not a number`);
}
console.log('relics', JSON.stringify(count));
for (const b of Boons.BOONS) face({ element: 'fire', build: {} }, { kind: 'boon', id: b.id });

// ── Whole runs ──
const els = Roster.allSelectableElements ? [...new Set(['ELEMENTS', 'COMBINED_ELEMENTS', 'ABSTRACT_ELEMENTS', 'ABSTRACT_COMBINED_ELEMENTS', 'UNSTABLE_ELEMENTS', 'VAULT_ELEMENTS', 'DIVINE_ELEMENTS'].flatMap((k) => Roster[k].map((e) => e.id)))] : [];
const pickOf = (a) => a[Math.floor(rnd() * a.length)];
const curve = {}, ends = [];
const checkFoe = (f, where) => {
  if (!Roster.ELEMENT_DATA_MAP[f.elementId]) fail(`${where}: foe element ${f.elementId}`);
  if (f.difficulty < 1 || f.difficulty > 4) fail(`${where}: difficulty ${f.difficulty}`);
  for (const c of f.charms) if (!Charms.getCharm(c.id)) fail(`${where}: charm ${c.id}`);
  for (const id of [...f.items, ...f.artifacts]) if (!Relics.getRelic(id)) fail(`${where}: relic ${id}`);
  if (f.focus && !Focus.getFocusById(f.focus)) fail(`${where}: focus ${f.focus}`);
  if (Tree.pruneMutations(f.mutations).length !== f.mutations.length) fail(`${where}: a mutation with nothing under it`);
  if (new Set(f.mutations).size !== f.mutations.length) fail(`${where}: a mutation twice`);
};
const stat = (b, k) => Run.buildEffects(b).reduce((n, e) => n + (e.stats?.[k] ?? 0), 0);
function climb(element, tier, maps) {
  const run = Run.newRun(0, element, tier);
  let guard = 0;
  while (guard++ < 400) {
    while (run.offers.length) { const o = run.offers.shift(); if (!o.cards.length) fail(`empty hand: ${o.title}`); o.cards.forEach((c) => face(run, c)); if (new Set(o.cards.map((c) => JSON.stringify(c))).size !== o.cards.length) fail(`a hand with two the same: ${o.title}`); if (o.cards.length) Run.takeCard(run, pickOf(o.cards)); }
    if (run.crowning) { if (run.crowning.length !== 3) fail('crowning is not three'); delete run.crowning; }
    const at = Run.nodeOf(run, run.at);
    if (!at.next.length && run.done.includes(at.id)) { if (run.map.index + 1 >= maps) break; Run.climbOn(0, run); continue; }
    const open = Run.reachable(run);
    if (!open.length) { fail(`${element}: stuck at ${run.at} on map ${run.map.index}`); break; }
    const n = Run.nodeOf(run, pickOf(open));
    if (n.foe) {
      const pay = Run.fightPayload(0, run, n); checkFoe(pay.foe, `${element} map ${run.map.index} ${n.id}`);
      const d = run.map.index * 12 + n.row, c = (curve[d] ??= { n: 0, hp: 0, dmg: 0, foeMut: 0, foeThings: 0, you: 0, youDmg: 0, foeDmg: 0 });
      c.n++; c.hp += pay.foe.hpMult; c.dmg += pay.foe.dmgMult; c.foeMut += Tree.mutationLevel(pay.foe.mutations); c.foeThings += pay.foe.items.length + pay.foe.artifacts.length + pay.foe.charms.length + pay.foe.boons.length;
      c.you += run.build.items.length + run.build.artifacts.length + pay.you.charms.length + run.build.boons.length; c.youDmg += stat(pay.you, 'damage'); c.foeDmg += stat(pay.foe, 'damage');
      const r = Run.settleFight(pay, true);
      if (!r?.won) fail('a win was not written down');
      if (Run.settleFight(pay, true)) fail('a win was paid twice');
    } else {
      run.at = n.id; const rng = Run.dice(run, 't');
      if (n.kind === 'shop') { const s = Run.stockShop(run); for (const x of s.stock) { face(run, x.card); if (!(x.price > 0)) fail(`price of ${JSON.stringify(x.card)}`); if (run.dust >= x.price) { run.dust -= x.price; Run.takeCard(run, x.card); } } }
      else if (n.kind === 'event') { const e = pickOf(Ev.EVENTS); for (const c of e.choices) if (!c.can || c.can(run)) { const o = c.go(run, rng); if (!o.text) fail(`${e.id}: says nothing`); for (const x of [...(o.got ?? []), ...(o.offer ?? [])]) { face(run, x); Run.takeCard(run, x); } break; } }
      else if (n.kind === 'treasure') run.offers.push({ title: 'treasure', cards: [Run.relicCard(run, 'item', 'rare', rng), Run.relicCard(run, 'artifact', 'legendary', rng)] });
      else if (n.kind === 'focus') run.offers.push({ title: 'focus', cards: Run.focusCards(run) });
      else if (n.kind === 'altar') { Run.takeCard(run, { kind: 'socket' }); run.offers.push({ title: 'altar', cards: Run.charmCards(run, 3, rng, 0.3) }); }
      else if (n.kind === 'mutagen') { const g = Run.growable(run); if (g.length) Run.takeCard(run, { kind: 'mutation', id: pickOf(g) }); }
      run.done.push(n.id);
    }
  }
  // The save has to come back as it went.
  if (JSON.stringify(JSON.parse(JSON.stringify(run))) !== JSON.stringify(run)) fail('the run does not survive a save');
  const w = Object.entries(run.sockets).filter(([, v]) => v); for (const [i, id] of w) if (Charms.getCharm(id).category !== Run.socketCategories(run)[i]) fail(`${element}: ${id} is in the wrong socket`);
  ends.push({ el: element, fights: run.stats.wins, up: run.build.upgrades.length, mast: +run.build.masteryOn, focus: +!!run.build.focus, set: w.length, charms: run.build.charms.length, items: run.build.items.length, art: run.build.artifacts.length, boons: run.build.boons.length, mut: Tree.mutationLevel(run.build.mutations), dmg: stat(Run.liveBuild(run), 'damage') });
}
for (const el of els) for (let i = 0; i < N; i++) climb(el, 0, 3);
climb('fire', 10, 9); climb('ice', 5, 6);
ends.splice(-2).forEach((e) => console.log('endless', JSON.stringify(e)));
const mean = (k) => +(ends.reduce((n, e) => n + e[k], 0) / ends.length).toFixed(1);
console.log(`${ends.length} runs of ${els.length} elements, at the top:`, JSON.stringify(Object.fromEntries(Object.keys(ends[0]).slice(1).map((k) => [k, mean(k)]))));
console.log('depth  foe hp×  dmg×  mutation  carries  +dmg%  |  you carry  +dmg%');
for (const d of Object.keys(curve).map(Number).sort((a, b) => a - b).filter((d) => d < 36)) { const c = curve[d], a = (k, p = 1) => (c[k] / c.n).toFixed(p).padStart(7); console.log(String(d).padStart(3), a('hp', 2), a('dmg', 2), a('foeMut'), a('foeThings'), a('foeDmg', 0), '  |', a('you'), a('youDmg', 0)); }
// Losing: three lives, then the slot is empty.
{ const run = Run.newRun(1, 'water', 0), n = Run.nodeOf(run, pickOf(Run.reachable(run))), pay = () => Run.fightPayload(1, run, n); Run.settleFight(pay(), false); if (run.lives !== 2 || Run.reachable(run).join() !== n.id) fail('a loss should cost a life and leave you on the square'); Run.settleFight(pay(), false); const r = Run.settleFight(pay(), false); if (!r?.over || Save.getRun(1)) fail('the third loss should end it'); }
console.log(bad ? `\n${bad} problems` : '\nall good');
process.exit(bad ? 1 : 0);
