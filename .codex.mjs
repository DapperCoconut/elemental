// Chat helper (not in-game): `node .codex.mjs <element name or id>` prints each ability's key, name and description,
// then the element's shop upgrades (src/data/Upgrades.ts) and mastery (src/data/Mastery.ts), if it has them.
// Resolves display names through ElementRoster, so "Slime" → goo, "Time" → sand, etc.
import { readFileSync, existsSync } from 'fs';

// `old <element>` prints the frozen text of a kit from before its rework (docs/old-codex/<id>.txt).
const q = process.argv.slice(2).join(' ').trim().toLowerCase().replace(/\s+codex$/, '');
if (!q) { console.error('usage: node .codex.mjs [old] <element>'); process.exit(1); }
if (q.startsWith('old ')) {
  const f = `docs/old-codex/${q.slice(4).trim()}.txt`;
  if (!existsSync(f)) { console.error(`no old codex kept for "${q.slice(4)}" (tried ${f})`); process.exit(1); }
  console.log(readFileSync(f, 'utf8').trimEnd());
  process.exit(0);
}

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

// The block of a data file that belongs to this element: from its `elementId: '<id>'` to the next element's.
const elementBlock = (path) => {
  const text = readFileSync(path, 'utf8');
  const start = text.search(new RegExp(`elementId:\\s*'${id}'`));
  if (start < 0) return null;
  const next = text.slice(start + 1).search(/elementId:\s*'/);
  return text.slice(start, next < 0 ? undefined : start + 1 + next);
};

const upg = elementBlock('src/data/Upgrades.ts');
if (upg) {
  console.log('\nUpgrades');
  for (const b of upg.split(/\n(?=\s*(?:\{\s*)?slot:)/).slice(1)) {
    const name = str(b, 'name'), key = str(b, 'displayKey'), desc = str(b, 'description');
    if (name) console.log(`- [${key ?? str(b, 'slot') ?? '?'}+] ${name}: ${desc ?? ''}`);
  }
}

const mst = elementBlock('src/data/Mastery.ts');
if (mst) {
  console.log(`\n${str(mst, 'name') ?? 'Mastery'}`);
  const [reqPart, enhPart = ''] = mst.split(/\benhancements:/);
  for (const b of reqPart.split(/\n(?=\s*key:)/).slice(1)) {
    const target = b.match(/\btarget:\s*(\d+)/)?.[1];
    console.log(`- req: ${str(b, 'label') ?? str(b, 'key')} — ${str(b, 'howTo') ?? ''}${target ? ` (${target})` : ''}`);
  }
  for (const b of enhPart.split(/\n(?=\s*id:)/).slice(1)) {
    const name = str(b, 'name');
    if (name) console.log(`- ${/\bbindable:\s*true/.test(b) ? 'bindable' : 'passive'}: ${name}: ${str(b, 'description') ?? ''}`);
  }
}
