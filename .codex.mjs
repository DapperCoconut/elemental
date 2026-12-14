// Chat helper (not in-game): `node .codex.mjs <element name or id>` prints each ability's key, name and description.
// Resolves display names through ElementRoster, so "Slime" → goo, "Time" → sand, etc.
import { readFileSync, existsSync } from 'fs';

const q = process.argv.slice(2).join(' ').trim().toLowerCase();
if (!q) { console.error('usage: node .codex.mjs <element>'); process.exit(1); }

const roster = readFileSync('src/data/ElementRoster.ts', 'utf8');
const entries = [...roster.matchAll(/\{\s*id:\s*'([^']+)',\s*name:\s*'([^']+)'/g)].map(m => ({ id: m[1], name: m[2] }));
const hit = entries.find(e => e.name.toLowerCase() === q) ?? entries.find(e => e.id === q)
  ?? entries.find(e => e.name.toLowerCase().startsWith(q));
const id = hit?.id ?? q;
const file = `src/elements/${id}.ts`;
if (!existsSync(file)) { console.error(`no element file for "${q}" (tried ${file})`); process.exit(1); }

const src = readFileSync(file, 'utf8');
const str = (block, key) => {
  const m = block.match(new RegExp(`\\b${key}:\\s*(['"\`])((?:\\\\.|(?!\\1).)*)\\1`, 's'));
  return m ? m[2].replace(/\\(['"`])/g, '$1') : null;
};
console.log(`${hit?.name ?? id} (id: ${id})`);
for (const block of src.split(/\n(?=(?:export\s+)?const\s+\w+\s*:\s*Ability\b)/).slice(1)) {
  const name = str(block, 'name'), key = str(block, 'displayKey'), desc = str(block, 'description');
  if (name) console.log(`- [${key ?? '?'}] ${name}: ${desc ?? ''}`);
}
