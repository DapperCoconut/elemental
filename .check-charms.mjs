// Validates the charms: the 150, where each is found, their runes, every element's crest, and the level/ascend track.
//   node .check-charms.mjs
//   node .check-charms.mjs crests    only the crests; `npm run build` runs this, so a mastery without a mastered crest can't ship
import { build } from 'esbuild';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const dir = mkdtempSync(join(tmpdir(), 'charms-'));
const stub = join(dir, 'phaser-stub.mjs');
writeFileSync(stub, `
const deep = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'prototype' ? {} : deep()), apply: () => deep(), construct: () => deep() });
export default deep();`);
const src = (p) => JSON.stringify(join(process.cwd(), 'src', p));
const entry = join(dir, 'entry.ts');
writeFileSync(entry, `
export * as D from ${src('data/charms/CharmDefs.ts')};
export * as T from ${src('data/charms/CharmTypes.ts')};
export * as S from ${src('data/charms/CharmSave.ts')};
export * as K from ${src('data/charms/Crests.ts')};
export * as A from ${src('ui/charms/RuneArt.ts')};
export * as E from ${src('data/ElementRoster.ts')};
export * as R from ${src('isles/IslesRegistry.ts')};
export { loadIsles } from ${src('isles/IslesLoad.ts')};
export { MASTERY_DEFS } from ${src('data/Mastery.ts')};
`);
const store = new Map();
globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) };
globalThis.window = globalThis; globalThis.navigator ??= { userAgent: 'node' }; globalThis.document = { createElement: () => ({ getContext: () => null, style: {} }), addEventListener() {} };
const out = join(dir, 'bundle.mjs');
await build({ entryPoints: [entry], bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'error',
  plugins: [{ name: 'stub-phaser', setup(b) { b.onResolve({ filter: /^phaser$/ }, () => ({ path: stub })); } }] });
const { loadIsles, D, T, S, K, A, E, R, MASTERY_DEFS } = await import(pathToFileURL(out).href);
await loadIsles();
rmSync(dir, { recursive: true, force: true });

let errors = 0;
const err = (m) => { errors++; console.log(`✗ ${m}`); };
const want = (ok, m) => { if (!ok) err(m); };

// ── The 150
const C = D.CHARMS, kind = (k) => C.filter((c) => c.source.kind === k);
want(C.length === 150, `${C.length} charms, not 150`);
want(new Set(C.map((c) => c.id)).size === C.length, 'two charms share an id');
want(kind('court').length === 120 && kind('star').length === 12 && kind('fish').length === 18, `split is ${kind('court').length}/${kind('star').length}/${kind('fish').length}`);
const looks = new Map(), effects = new Map(), powers = new Map(), shapes = new Map();
const kitSrc = readFileSync('src/elements/kits/CharmsKit.ts', 'utf8');
for (const c of C) {
  want(A.hasGlyph(c.glyph), `${c.id}: no rune design '${c.glyph}'`);
  const look = `${c.glyph}/${A.runeColor(c)}`;
  if (looks.has(look)) err(`${c.id} looks like ${looks.get(look)}`);
  looks.set(look, c.id);
  const e = JSON.stringify(c.base);
  if (effects.has(e)) err(`${c.id} does the same as ${effects.get(e)}`);
  effects.set(e, c.id);
  for (const w of Object.keys(c.base.powers ?? {})) { if (powers.has(w)) err(`${c.id} shares the power '${w}' with ${powers.get(w)}`); powers.set(w, c.id); if (!kitSrc.includes(`w.${w}`) && !kitSrc.includes(`pow.${w}`)) err(`${c.id}: CharmsKit never reads '${w}'`); }
  if (!c.base.powers && c.source.kind !== 'star') { const k = Object.keys(c.base.stats).sort().join('+') + '|' + Object.entries(c.base.when ?? {}).map(([w, v]) => `${w}:${Object.keys(v).sort()}`).join(); if (shapes.has(k)) err(`${c.id} is only ${shapes.get(k)} with other numbers`); shapes.set(k, c.id); }
  const lines = [...T.describeCharm(c.base), ...T.describeCharm(c.greater)];
  want(T.describeCharm(c.base).length > 0 && !lines.some((l) => /undefined|NaN/.test(l)), `${c.id}: bad card text`);
  want(JSON.stringify(c.base) !== JSON.stringify(c.greater), `${c.id}: its greater form is no greater`);
}
want(new Set(C.map((c) => c.glyph)).size === 58, `${new Set(C.map((c) => c.glyph)).size} rune designs in use, not 58`);

for (const w of Object.keys(T.POWER_TEXT)) want(powers.has(w), `no charm has the power '${w}'`);

// ── Where they are
const areas = [...R.allAreas()];
for (const court of R.allCourts()) {
  want(D.courtCharms(court.id).length === 2, `${court.id}: ${D.courtCharms(court.id).length} charms`);
  const a = R.getArea(court.area);
  const npcs = JSON.stringify(a?.npcs ?? a);
  want(/"kind":"shop"/.test(npcs) || /"role":\{"kind":"shop"/.test(npcs), `${court.id}: nobody in ${court.area} keeps a shop`);
}
for (const c of kind('court')) want(R.getCourt(c.source.court), `${c.id}: no court '${c.source.court}'`);
for (const c of kind('fish')) {
  want(areas.some((a) => a.isle === c.source.isle && JSON.stringify(a.pois).includes('"fishery"')), `${c.id}: nowhere to fish on '${c.source.isle}'`);
}

// ── Crests
for (const { id } of E.allSelectableElements()) want(K.hasCrest(id), `${id}: no crest drawn`);
for (const list of Object.values(E)) if (Array.isArray(list)) for (const el of list) if (el?.id && el.abilities === undefined) want(K.hasCrest(el.id), `${el.id}: no crest drawn`);
for (const id of Object.keys(MASTERY_DEFS)) want(K.hasCrest(id), `${id}: has a mastery but no crest`);
for (const id of K.crestElements()) {
  const plain = K.crestSockets(id, false), full = K.crestSockets(id, true), at = K.socketsOf(id, true);
  want(plain.length >= 3 && plain.length <= 5, `${id}: ${plain.length} sockets`);
  want(plain.every((c, i) => full[i] === c), `${id}: mastery moves a socket`);
  if (MASTERY_DEFS[id]) want(full.length > plain.length && K.getCrest(id).masteryColor !== null && K.getCrest(id).strokes.some((s) => s.mastery), `${id}: has a mastery but no mastered crest`);
  want(at.every((s) => s.category && Number.isFinite(s.x) && Number.isFinite(s.y)), `${id}: a socket is miswritten`);
  at.forEach((s, i) => at.slice(i + 1).forEach((o) => { if (Math.hypot(s.x - o.x, s.y - o.y) < 41) err(`${id}: sockets at ${s.x},${s.y} and ${o.x},${o.y} overlap`); }));
  for (const st of K.getCrest(id).strokes) if (!st.sides.flat(2).every(Number.isFinite)) err(`${id}: a stroke is miswritten`);
}
want(K.crestSockets('fire', false).join() === 'offense,offense,offense,offense' && K.crestSockets('fire', true).length === 6, 'fire is not 4 offense, +2 mastered');
if (process.argv[2] === 'crests') { console.log(errors ? `\n${errors} error(s)` : `OK — ${K.crestElements().length} crests, ${Object.keys(MASTERY_DEFS).length} masteries`); process.exit(errors ? 1 : 0); }

// ── The track
const id = 'charm-damage';
want(!S.setSocket('fire', 'campaign', 0, id), 'an unowned charm could be set');
S.grantCharm(id);
want(S.formFor(id, 'campaign') === 'base' && S.formFor(id, 'other') === null, 'a new charm: wrong forms');
want(S.setSocket('fire', 'campaign', 0, id) && !S.setSocket('fire', 'other', 0, id), 'a new charm: wrong places');
want(!S.setSocket('earth', 'campaign', 0, id), 'an offense charm went into a defense socket');
for (const [points, level] of [[1, 1], [2, 2], [3, 2], [2, 3]]) { S.rewardCrest('fire', points); want(S.charmLevel(id) === level, `after +${points}: level ${S.charmLevel(id)}, not ${level}`); }
want(S.crestEffects('fire', 'campaign')[0].stats.damage === 15, 'levels changed the numbers');
want(S.ascend(id) && S.charmLevel(id) === 1, 'first ascension failed');
want(S.formFor(id, 'campaign') === 'greater' && S.formFor(id, 'other') === 'base', 'after one ascension: wrong forms');
want(S.setSocket('fire', 'other', 2, id) && S.crestEffects('fire', 'other')[0].stats.damage === 15 && S.crestEffects('fire', 'campaign')[0].stats.damage === 25, 'after one ascension: wrong numbers');
want(!S.ascend(id), 'ascended without level 3');
S.addCharmXp(id, 8);
want(S.ascend(id) && S.formFor(id, 'other') === 'greater' && S.crestEffects('fire', 'other')[0].stats.damage === 25, 'after two ascensions: wrong');
S.addCharmXp(id, 99);
want(!S.canAscend(id) && !S.ascend(id), 'ascended a third time');
want(S.toggleGreater(id) && S.formFor(id, 'campaign') === 'base' && S.crestEffects('fire', 'other')[0].stats.damage === 15, 'greater form would not switch off');
want(S.toggleGreater(id) && S.crestEffects('fire', 'other')[0].stats.damage === 25, 'greater form would not switch back on');
let casts = 0; while (S.ownedCount() < 3 && casts < 5000) { S.rollFishCharm('fire'); casts++; }
want(S.ownedCount() === 3 && S.rollFishCharm('fire', () => 0) === null, 'the fire waters did not give up exactly their two');

// ── A cheat profile: everything, fully ascended, even one saved before that was so
store.set('elemental_charms__cheat', JSON.stringify({ v: 1, owned: { [id]: { xp: 3, asc: 0 } }, crests: { campaign: {}, other: {} }, dry: 0 }));
store.set('elemental_cheats', JSON.stringify({ logoClicks: 100, unlocked: true, active: true }));
want(C.every((c) => S.formFor(c.id, 'campaign') === 'greater' && S.formFor(c.id, 'other') === 'greater'), 'a cheat profile is missing greater charms');
S.toggleGreater(id);
store.set('elemental_cheats', JSON.stringify({ active: false }));
want(S.ownedCount() === 3 && S.formFor(id, 'other') === 'greater', 'cheat charms leaked into the real save');
store.set('elemental_cheats', JSON.stringify({ active: true }));
want(S.formFor(id, 'other') === 'base', 'a cheat profile forgot a switched-off greater form');

console.log(errors ? `\n${errors} error(s)` : `OK — ${C.length} charms, ${new Set(C.map((c) => c.glyph)).size} designs, ${K.crestElements().length} crests`);
process.exit(errors ? 1 : 0);
