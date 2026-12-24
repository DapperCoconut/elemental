// Validates the focus table (src/data/Focuses.ts, src/data/focuses/): three real ones per element, card text, ability ids, tints.
//   node .check-focuses.mjs [element ...]     no arguments = every element that has focuses
import { build } from 'esbuild';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const dir = mkdtempSync(join(tmpdir(), 'focuses-'));
const stub = join(dir, 'phaser-stub.mjs');
writeFileSync(stub, `
const deep = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'prototype' ? {} : deep()), apply: () => deep(), construct: () => deep() });
export default deep();`);
const src = (p) => JSON.stringify(join(process.cwd(), 'src', p));
const entry = join(dir, 'entry.ts');
writeFileSync(entry, `export * as F from ${src('data/Focuses.ts')}; export * as E from ${src('data/ElementRoster.ts')}; export * as R from ${src('data/FocusRecipes.ts')};`);
const store = new Map();
globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) };
globalThis.window = globalThis; globalThis.navigator ??= { userAgent: 'node' }; globalThis.document = { createElement: () => ({ getContext: () => null, style: {} }), addEventListener() {} };
const out = join(dir, 'bundle.mjs');
await build({ entryPoints: [entry], bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'error', alias: { phaser: stub }, loader: { '.png': 'dataurl', '.mp3': 'dataurl', '.ogg': 'dataurl', '.wav': 'dataurl', '.jpg': 'dataurl' } });
const { F, E, R } = await import(pathToFileURL(out).href);
rmSync(dir, { recursive: true, force: true });

const kits = readdirSync('src/elements/kits').filter((f) => /\.ts$/.test(f)).map((f) => readFileSync(join('src/elements/kits', f), 'utf8')).join('\n');
let bad = 0;
const fail = (id, why) => { bad++; console.log(`✗ ${id}: ${why}`); };
const rgb = (c) => [(c >> 16) & 255, (c >> 8) & 255, c & 255];
const far = (a, b) => Math.hypot(...rgb(a).map((v, i) => v - rgb(b)[i]));
const els = process.argv.length > 2 ? process.argv.slice(2) : [...new Set(F.FOCUSES.map((f) => f.elementId))];
const names = new Map(), ids = new Set();
for (const f of F.FOCUSES) {
  if (ids.has(f.id)) fail(f.id, 'id used twice'); ids.add(f.id);
  if (names.has(f.name)) fail(f.id, `the name ${f.name} is taken by ${names.get(f.name)}`); names.set(f.name, f.id);
}
for (const el of els) {
  const def = E.ELEMENT_DATA_MAP[el], mine = F.FOCUSES.filter((f) => f.elementId === el);
  if (!def) { fail(el, 'no such element'); continue; }
  if (mine.length !== 3) fail(el, `${mine.length} focuses, wants 3`);
  const abilities = new Set(def.abilities.map((a) => a.id));
  for (const f of mine) {
    const name = f.id.slice(el.length + 1);
    if (!f.id.startsWith(`${el}-`)) fail(f.id, 'id must start with the element id');
    if (!kits.includes(`'${name}'`) && !kits.includes(`'${f.id}'`) && !['fire-burn', 'fire-destruction'].includes(f.id)) fail(f.id, 'no kit asks for it');
    if (!abilities.has(f.showcase)) fail(f.id, `showcase ${f.showcase} is not one of its abilities`);
    for (const c of Object.keys(f.stats.cooldowns ?? {})) if (!abilities.has(c) && !kits.includes(`'${c}'`)) fail(f.id, `cooldown for unknown ability ${c}`);
    if (f.description.length > 70) fail(f.id, `description is ${f.description.length} characters (70 at most)`);
    if (!f.gains.length || f.gains.length > 4 || !f.costs.length || f.costs.length > 3) fail(f.id, 'wants 1 to 4 gains and 1 to 3 costs');
    for (const l of [...f.gains, ...f.costs]) if (l.length > 107) fail(f.id, `a line is ${l.length} characters (107 at most): ${l}`);
    for (const g of mine) if (g !== f && far(f.tint, g.tint) < 45) fail(f.id, `tint too close to ${g.id}`);
  }
}
// The labs: every Lab-made + plain vial pair makes a focus, and each lab holds exactly one for every element.
for (const lab of ['lab', 'disgraced']) {
  const mixes = R.FOCUS_MIXES.filter((m) => m.lab === lab), count = new Map();
  if (mixes.length !== 100) fail(lab, `${mixes.length} mixes, wants 100`);
  if (new Set(mixes.map((m) => m.made)).size !== R.LAB_MADE_IDS.length || mixes.some((m) => !R.isLabMade(m.made))) fail(lab, 'its rows are not the twenty Lab-made elements');
  for (const m of mixes) {
    if (!ids.has(m.focusId)) { fail(lab, `${m.made} + ${m.vial} makes ${m.focusId}, which is no focus`); continue; }
    const el = F.getFocusById(m.focusId).elementId;
    count.set(el, (count.get(el) ?? 0) + 1);
  }
  for (const el of new Set(F.FOCUSES.map((f) => f.elementId))) if (count.get(el) !== 1) fail(lab, `${count.get(el) ?? 0} focuses for ${el}, wants 1`);
}
if (new Set(R.FOCUS_MIXES.map((m) => m.focusId)).size !== R.FOCUS_MIXES.length) fail('labs', 'a focus is mixed twice');
if (process.env.MIXES) { const n = (id) => E.findElementDef(id).name; for (const m of R.FOCUS_MIXES) { const f = F.getFocusById(m.focusId); console.log(`${m.lab.padEnd(9)} ${n(m.made)} + ${n(m.vial)} → ${n(f.elementId)}: ${f.name}`); } }
if (process.env.UNMIXED) console.log(R.unmixedFocuses().map((f) => f.id).join('\n'));
console.log(`${R.FOCUS_MIXES.length} mixed in the labs, ${R.unmixedFocuses().length} without a source yet (UNMIXED=1 lists them, MIXES=1 lists the mixes)`);
console.log(`${els.length} elements, ${F.FOCUSES.length} focuses: ${bad} problems`);
process.exit(bad ? 1 : 0);
