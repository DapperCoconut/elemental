// Validates Justice's evidence table (src/data/Evidence.ts): every element has three exhibits, each a different weakness, named and drawn.
//   node .check-evidence.mjs
import { build } from 'esbuild';
import { readFileSync } from 'node:fs';
const load = async (contents) => {
  const r = await build({ stdin: { contents, resolveDir: process.cwd(), loader: 'ts' }, bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'error' });
  return import(`data:text/javascript;base64,${Buffer.from(r.outputFiles[0].text).toString('base64')}`);
};
const { evidenceFor, EVIDENCE_ELEMENTS, EVIDENCE_KINDS } = await load("export * from './src/data/Evidence.ts'");
const roster = readFileSync('src/data/ElementRoster.ts', 'utf8');
let bad = 0; const no = (s) => { bad++; console.log('  ✗', s); }; const names = new Map();
for (const id of EVIDENCE_ELEMENTS) {
  const e = evidenceFor(id);
  if (e.length !== 3) no(`${id}: ${e.length} exhibits`);
  if (new Set(e.map((x) => x.kind)).size !== e.length) no(`${id}: two exhibits weaken the same thing`);
  for (const x of e) {
    if (!x.name || !x.icon) no(`${id}: an exhibit without a name or a picture`);
    if (!EVIDENCE_KINDS[x.kind]) no(`${id}: no such weakness, ${x.kind}`);
    if (x.name.length > 24) no(`${id}: "${x.name}" is too long for its card`);
    if (names.has(x.name)) no(`${id}: "${x.name}" is also ${names.get(x.name)}'s`); names.set(x.name, id);
  }
}
// The roster's ids, off the element files themselves.
const { readdirSync } = await import('node:fs');
const ids = readdirSync('src/elements').filter((f) => f.endsWith('.ts')).map((f) => /^export const \w+: Element = \{\s*id: '([\w-]+)'/m.exec(readFileSync(`src/elements/${f}`, 'utf8'))?.[1]).filter(Boolean);
for (const id of ids) if (!EVIDENCE_ELEMENTS.includes(id) && roster.includes(id)) no(`${id}: no exhibits`);
console.log(`${EVIDENCE_ELEMENTS.length} elements, ${ids.length} element files, ${bad} problems`); process.exit(bad ? 1 : 0);
