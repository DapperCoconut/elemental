// Holds the five skills together: every rung of the ladders is really asked for somewhere, every deed somebody waits for is done by something,
// every material can be got and is wanted, all hundred homeless focuses are placed once, and the sixty courts have what their skill needs.
//   node .check-skills.mjs              everything
//   node .check-skills.mjs --isle fire  only print what names that isle or its courts (totals still count all)
import { build } from 'esbuild';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const dir = mkdtempSync(join(tmpdir(), 'isles-'));
const stub = join(dir, 'phaser-stub.mjs');
writeFileSync(stub, `
const deep = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'prototype' ? {} : deep()), apply: () => deep(), construct: () => deep() });
// Real math, so rules that clamp or measure actually progress in the smoke runs.
const wrapA = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const M = {
  Clamp: (v, lo, hi) => Math.max(lo, Math.min(hi, v)),
  Linear: (a, b, t) => a + (b - a) * t,
  Between: (a, b) => Math.floor(a + Math.random() * (b - a + 1)),
  FloatBetween: (a, b) => a + Math.random() * (b - a),
  Distance: { Between: (x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1) },
  Angle: { Wrap: wrapA, Between: (x1, y1, x2, y2) => Math.atan2(y2 - y1, x2 - x1),
    RotateTo: (cur, tgt, lerp = 0.05) => { const d = wrapA(tgt - cur); return Math.abs(d) <= lerp ? tgt : cur + Math.sign(d) * lerp; } },
  DegToRad: (d) => d * Math.PI / 180, RadToDeg: (r) => r * 180 / Math.PI,
};
const Phaser = new Proxy(deep(), { get: (t, k) => (k === 'Math' ? new Proxy(M, { get: (m, kk) => (kk in m ? m[kk] : deep()) }) : t[k]) });
export default Phaser;
`);
const entry = join(dir, 'entry.ts'), at = (p) => JSON.stringify(join(process.cwd(), 'src', p));
writeFileSync(entry, `
export * as L from ${at('skills/Ladders.ts')}; export * as MT from ${at('skills/Materials.ts')}; export * as RC from ${at('skills/Recipes.ts')}; export * as PY from ${at('skills/Pay.ts')};
export * as FH from ${at('skills/FocusHomes.ts')}; export * as CO from ${at('skills/Courts.ts')}; export * as JB from ${at('skills/Jobs.ts')}; export * as LS from ${at('skills/Lists.ts')}; export * as MU from ${at('skills/Museum.ts')};
export * as RW from ${at('skills/Rewards.ts')}; export * as MI from ${at('skills/mine/Mines.ts')}; export * as GO from ${at('isles/trades/Goods.ts')}; export * as R from ${at('isles/IslesRegistry.ts')}; export { loadIsles } from ${at('isles/IslesLoad.ts')};
export * as Q from ${at('isles/systems/Quests.ts')}; export * as SV from ${at('isles/IslesSave.ts')}; export * as SKS from ${at('skills/Skills.ts')}; export * as DD from ${at('skills/Deeds.ts')};
export { FOCUSES } from ${at('data/Focuses.ts')}; export * as FR from ${at('data/FocusRecipes.ts')}; export { CRATES } from ${at('potions/Crates.ts')}; export { parseBottle } from ${at('potions/PotionDefs.ts')};
`);
const kept = new Map(); globalThis.localStorage = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => { kept.set(k, String(v)); }, removeItem: (k) => { kept.delete(k); } };
globalThis.window = globalThis; globalThis.navigator = { userAgent: 'node' }; globalThis.document = { createElement: () => ({ getContext: () => null, style: {} }), addEventListener() {} };
const out = join(dir, 'bundle.mjs');
await build({ entryPoints: [entry], bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'error', external: ['three'], plugins: [{ name: 'stub-phaser', setup(b) { b.onResolve({ filter: /^phaser$/ }, () => ({ path: stub })); } }] });
const { L, MT, RC, PY, FH, CO, JB, LS, MU, MI, GO, R, loadIsles, FOCUSES, CRATES, parseBottle, Q, SV, SKS, DD } = await import(pathToFileURL(out).href);
await loadIsles();
const ISLE = process.argv[process.argv.indexOf('--isle') + 1], ONLY = process.argv.includes('--isle') ? [ISLE, ...CO.COURT_SKILLS.filter((c) => c.isle === ISLE).map((c) => c.court)] : null;
let bad = 0; const err = (s) => { bad++; if (!ONLY || ONLY.some((w) => s.includes(w))) console.log('  ✗', s); };

// All the source, without the tables themselves.
import { readdirSync } from 'node:fs';
const files = (d) => readdirSync(d, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? files(join(d, f.name)) : f.name.endsWith('.ts') ? [join(d, f.name)] : []));
const src = new Map(files('src').map((f) => [f, readFileSync(f, 'utf8')]));
const code = [...src].filter(([f]) => !/skills\/(Ladders|Jobs|Lists|Museum|FocusHomes)\.ts$|isles\/content\//.test(f)).map(([, s]) => s).join('\n'), all = [...src.values()].join('\n');

// 1. Every rung does something, and nobody asks for one that is not there.
const rungs = new Set(L.allRungs());
for (const id of rungs) if (!/^(brew|tools)-/.test(id) && !new RegExp(`['"\`]${id}['"\`]`).test([...src].filter(([f]) => !/skills\/Ladders\.ts$/.test(f)).map(([, s]) => s).join('\n'))) err(`rung ${id} (${L.rung(id).skill} ${L.rung(id).at}) is never asked for`);
// (The sizes of potions and tools go by the Crafting level in each recipe.)
for (const m of [...src.values()].filter((t) => /import[^\n]*\bcan\b[^\n]*Ladders'/.test(t)).join('\n').matchAll(/(?<![.\w])can\('([a-z0-9-]+)'\)/g)) if (!rungs.has(m[1])) err(`can('${m[1]}'): there is no such rung`);
for (const t of L.TRACKS) if (t.home && !CO.COURT_SKILLS.some((c) => c.court === t.home)) err(`track ${t.id}: its home ${t.home} is no court`);

// 2. What is waited for can happen.
const fixed = new Set('mined vein eater glutton blast3 room fish snatcher gorger legend chain trap fishfight freed surge lava glass harvest giant cross grub grubqueen bees stoke comb queen fed prismatic order current wreck gulper leviathan cargo race chart smuggle island netted craft slain prince monarch freecourt job'.split(' '));
const isles = new Set(CO.ISLE_IDS), waters = new Set([...CO.FISHED, ...Object.values(CO.PORT_WATER)]);
const deedOk = (w) => { const [name, isle] = w.split('@'), [k, a, n] = name.split(':'); if (isle && !isles.has(isle)) return false;
  if (!a) return fixed.has(k); return k === 'mined' ? !!MT.getMat(a) : k === 'floor' ? !!MI.MINES[a] : k === 'guard' ? !!MI.MINES[a] && +n % 3 === 0 && +n <= MI.MINES[a].floors : k === 'fish' ? !!R.getFish(a) : k === 'caught' ? waters.has(a) : k === 'grade' ? ['silver', 'gold', 'diamond'].includes(a) : k === 'garden' ? CO.courtSkill(a)?.skill === 'gardening' : k === 'harvest' ? !!GO.getPlant(a) : k === 'craft'; };
const wait = (who, w) => { if (!deedOk(w)) err(`${who}: nobody ever does "${w}"`); };
for (const k of fixed) if (k !== 'job' && !new RegExp(`deed\\([^)]*['"\`]${k}['"\`]|deed\\(\\s*(?:[^,()]*\\?)?[^,()]*['"\`]${k}['"\`]`).test(code)) err(`deed ${k}: nothing reports it`);
for (const isle of CO.ISLE_IDS) for (const t of LS.LIST_TIERS) for (const x of LS.tasksOf(isle, t)) wait(`checklist ${isle} ${t} "${x.text}"`, x.what);
for (const b of FH.FOCUS_BEATS) wait(`focus ${b.focus}`, b.what);
for (const q of R.allQuests()) for (const st of q.stages) if (st.objective.kind === 'trade') { wait(`quest ${q.id}`, st.objective.what); if (st.objective.what.startsWith('garden:')) err(`quest ${q.id}: ${st.objective.what} happens once in a life, so a second save would be stuck`); }

// 3. Tokens pay out.
const token = (who, t) => { const [k, a, n] = t.split(':');
  const ok = ['coins', 'shards', 'orbs', 'nuclei', 'keys', 'marks'].includes(k) ? +a > 0 : k === 'crate' ? !!CRATES[a] : k === 'seed' ? !!GO.getPlant(a) : k === 'good' ? !!MT.getMat(a) : k === 'keep' ? !!PY.SUPPLIES[a] : k === 'any' ? +a >= 1 && +a <= 5 && +n > 0
    : k === 'fish' ? !!R.getFish(a) : k === 'rod' ? !!R.getRod(a) : k === 'tool' ? !!RC.getTool(a) : k === 'focus' ? FOCUSES.some((f) => f.id === a) : k === 'stone' ? RC.SOCKETS.some((s) => s.id === a) : ['part', 'yard'].includes(k) ? true : k === 'xp' ? +n > 0 : !!parseBottle(t);
  if (!ok) err(`${who}: bad token ${t}`); };
for (const r of RC.RECIPES) { r.needs.forEach((t) => token(`recipe ${r.makes}`, t)); token(`recipe ${r.makes}`, r.makes); }
for (const d of RC.TOOLS) d.needs.forEach((l, i) => l.forEach((t) => token(`tool ${d.id} ${i + 1}`, t)));
for (const p of GO.PLANTS) for (const [, bears] of p.bears) bears.forEach((t) => token(`plant ${p.id}`, t));
for (const q of R.allQuests()) { (q.reward.also ?? []).forEach((t) => token(`quest ${q.id}`, t)); for (const st of q.stages) { const o = st.objective; if (o.kind === 'deliver' && o.item.startsWith('good:')) token(`quest ${q.id}`, `${o.item}:1`); } }

// 4. Every material is wanted at least twice, and comes from somewhere.
const wanted = new Map(); const want = (t) => { const [k, a] = t.split(':'); if (k === 'good') wanted.set(a, (wanted.get(a) ?? 0) + 1); if (k === 'any') for (const id of PY.anyOf(+a)) wanted.set(id, (wanted.get(id) ?? 0) + 1); };
for (const r of RC.RECIPES) r.needs.forEach(want); for (const d of RC.TOOLS) d.needs.flat().forEach(want);
const mined = new Set(MI.MINE_LIST.flatMap((m) => m.ores.map(([id]) => id))), borne = new Set(GO.PLANTS.flatMap((p) => p.bears.flatMap(([, b]) => b.filter((t) => t.startsWith('good:')).map((t) => t.split(':')[1]))));
for (const m of MT.MATS) { const n = wanted.get(m.id) ?? 0; if (n < 2) err(`material ${m.id}: wanted by ${n} recipe${n === 1 ? '' : 's'}`); if (!mined.has(m.id) && !borne.has(m.id) && !/^oil\d$/.test(m.id) && !new RegExp(`['"\`:]${m.id}['"\`:]`).test(code.replace(src.get('src/skills/Materials.ts'), '').replace(src.get('src/skills/Recipes.ts'), ''))) err(`material ${m.id}: nothing gives it`); }

// 5. A hundred focuses, once each.
const given = [...FH.FOCUS_MARKS.map(([f]) => f), ...Object.values(FH.FOCUS_PAGES), ...Object.values(FH.FOCUS_LISTS), ...FH.FOCUS_BEATS.map((b) => b.focus), ...Object.values(FH.FOCUS_QUESTS), ...Object.values(FH.FOCUS_LEVELS).flat()];
if (new Set(given).size !== given.length) err('a focus is given twice'); if (given.length !== 100) err(`${given.length} focuses are placed, not 100`); for (const f of given) if (!FOCUSES.some((x) => x.id === f)) err(`focus ${f} does not exist`);

// 6. The courts.
if (CO.COURT_SKILLS.length !== 60) err(`${CO.COURT_SKILLS.length} courts have a skill, not 60`);
let orbs = 0, drained = 0;
// What the side quests of each isle paid before the skills came, which they still have to.
const PAID = {"fire":164,"water":162,"life":194,"air":231,"earth":269,"electricity":310,"slime":352,"fate":387,"sound":422,"light":448}, got = {};
const quests = R.allQuests(), inside = (q, c) => q.area === c.area;
for (const cs of CO.COURT_SKILLS) {
  const c = R.getCourt(cs.court); if (!c) { err(`court ${cs.court} does not exist`); continue; }
  const area = R.getArea(c.area), pois = area.pois.filter((p) => p.kind === 'trade').map((p) => p.id), has = (k) => pois.filter((p) => p.split(':')[0] === k).length, mine = quests.filter((q) => inside(q, c) && !q.long);
  for (const k of ['board', 'bench']) if (has(k) !== 1) err(`${cs.court}: ${has(k)} of ${k}`);
  if (cs.skill === 'mining' && !pois.includes(`dig:${cs.court}`)) err(`${cs.court}: no way into its mine`);
  if (cs.skill === 'gardening' && (has('bed') < 4 || !has('seeds'))) err(`${cs.court}: ${has('bed')} beds, ${has('seeds')} seed stall`);
  if (cs.skill === 'seafaring' && !has('quay')) err(`${cs.court}: no quay`);
  if (cs.skill === 'fishing' && !area.pois.some((p) => p.kind === 'water' && p.fishery === cs.water)) err(`${cs.court}: ${cs.water} is not on the map`);
  for (const p of area.pois) if (p.kind === 'water' && !waters.has(p.fishery)) { drained++; err(`${cs.court}: still has the water ${p.fishery}`); }
  for (const id of pois) { const k = id.split(':')[0]; if (['bed', 'hive', 'seeds', 'bellows'].includes(k) && cs.skill !== 'gardening') err(`${cs.court}: ${id} does not belong in a ${cs.skill} court`); if (k === 'dig' && cs.skill !== 'mining') err(`${cs.court}: ${id} does not belong here`); }
  if (mine.length < 3 || mine.length > 4) err(`${cs.court}: ${mine.length} quests, not 3 or 4`);
  if (!mine.some((q) => q.stages.some((s) => ['trade', 'fish'].includes(s.objective.kind) || (s.objective.kind === 'deliver' && /^(good:|fish-)/.test(s.objective.item))))) err(`${cs.court}: no quest uses its skill`);
  if (!mine.some((q) => q.skill)) err(`${cs.court}: no quest is kept for a higher level`);
}
for (const i of CO.ISLE_IDS) { const l = quests.filter((q) => q.long === i); if (l.length !== 1) err(`isle ${i}: ${l.length} long quests`); else if (l[0].stages.length < 6) err(`isle ${i}: its long quest has only ${l[0].stages.length} stages`); }
for (const q of quests) { orbs += q.reward.orbs; got[R.isleOf(q.area)] = (got[R.isleOf(q.area)] ?? 0) + q.reward.orbs; for (const st of q.stages) if (st.objective.kind === 'fish' && R.getFish(st.objective.fish)?.water && !waters.has(R.getFish(st.objective.fish).water)) err(`quest ${q.id}: ${st.objective.fish} swims where nobody fishes`); }
// 7. Every quest, played through with the real quest engine: taken, each stage done once by what it asks for, and paid.
{
  SV.createSlot(0, 'Tester', 'fire'); SV.setActive(0); const sv = SV.S(), sk = SKS.SK();
  for (const c of R.allCourts()) { sv.princes.push(c.prince.id); SV.setFlag(`freed-${c.id}`); for (const e of c.encounters) sv.encounters.push(e.id); }
  const left = new Set(quests); let more = true;
  const low = () => { for (const k of Object.keys(sk.xp)) sk.xp[k] = 0; }, high = () => { for (const k of Object.keys(sk.xp)) sk.xp[k] = SKS.xpFor(99); };
  while (more) { more = false; for (const q of [...left]) {
    low(); if (q.skill && Q.offerable(q)) err(`quest ${q.id}: offered without its level`); high(); if (!Q.offerable(q)) continue;
    left.delete(q); more = true; Q.accept(q.id);
    for (let i = 0; i < q.stages.length; i++) {
      const o = Q.objective(q); if (!o) { if (!Q.isDone(q.id)) err(`quest ${q.id}: no stage ${i + 1}`); break; }
      if (o.kind === 'talk' || o.kind === 'deliver') {
        if (o.kind === 'deliver') { const it = o.item; if (it.startsWith('good:')) SKS.addMat(it.slice(5), o.count); else if (it.startsWith('potion-')) PY.pay([`${it.slice(7)}:l:${o.count}`.replace(/:(\d+)$/, '')].flatMap((t) => Array(o.count).fill(t))); else SV.give(it, o.count); }
        const t = Q.talkObjectiveFor(o.npc); if (!t || t.q !== q) { err(`quest ${q.id}: stage ${i + 1}, ${o.npc} has nothing to say`); break; } t.run();
      } else if (o.kind === 'defeat') Q.notify({ kind: 'defeat', encounter: o.encounter }); else if (o.kind === 'duel') Q.notify({ kind: 'defeat', encounter: o.foe.id }); else if (o.kind === 'prince') Q.notify({ kind: 'prince', prince: o.prince });
      else if (o.kind === 'brew') Q.notify({ kind: 'brew', potion: o.potion }); else if (o.kind === 'visit') Q.notify({ kind: 'visit', area: o.area, x: o.at.x, y: o.at.y }); else if (o.kind === 'collect') o.spots.forEach((_, n) => Q.notify({ kind: 'collect', quest: q.id, spot: n }));
      else if (o.kind === 'fish') for (let n = 0; n < o.count; n++) Q.notify({ kind: 'fish', fish: o.fish }); else if (o.kind === 'trade') { const [what, isle] = o.what.split('@'); DD.deed(what, o.count, isle); }
      if ((sv.quests[q.id].stage ?? 0) < i + 1) { err(`quest ${q.id}: stage ${i + 1} (${o.kind}) does not move`); break; }
    }
    if (!Q.isDone(q.id)) { if (!Q.isReady(q)) { err(`quest ${q.id}: cannot be finished`); continue; } Q.complete(q); }
  } }
  if (!ONLY) console.log(`${quests.length - left.size} quests played through`);
  for (const q of left) err(`quest ${q.id}: is never offered`);
}
if (process.env.ORBS) console.log(JSON.stringify(got));
for (const [i, n] of Object.entries(PAID)) if (got[i] !== n) err(`isle ${i}: its quests pay ${got[i]} orbs, not ${n}`);
if (!ONLY || bad === 0) console.log(`${rungs.size} rungs, ${MT.MATS.length} materials, ${RC.RECIPES.length} recipes, ${given.length} focuses, 60 courts, ${quests.length} quests paying ${orbs} orbs`);
console.log(bad ? `${bad} wrong` : 'skills ok'); rmSync(dir, { recursive: true, force: true }); process.exit(bad ? 1 : 0);
