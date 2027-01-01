// The High Lab's data: every id is one of a kind, every technique and mod does something, and prices are fair. node .check-highlab.mjs [prices]
import { build as bundle } from 'esbuild';
import { mkdtempSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
const dir = mkdtempSync(join(tmpdir(), 'highlab-')), out = join(dir, 'lab.mjs');
await bundle({ stdin: { contents: `export * from './src/highlab/Parts'; export * from './src/highlab/Skill'; export * from './src/highlab/Techniques'; export * from './src/highlab/Champion'; export { MADE } from './src/highlab/Makers';`, resolveDir: process.cwd(), loader: 'ts' }, bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'error' });
const L = await import(out); rmSync(dir, { recursive: true });
let bad = 0; const ok = (name, pass, info) => { if (!pass) bad++; if (!pass || info !== undefined) console.log(pass ? 'ok  ' : 'FAIL', name, info ?? ''); };
for (const [name, l] of Object.entries({ ores: L.ORES, woods: L.WOODS, weapons: L.WEAPONS, traits: L.TRAITS, potions: L.POTIONS, techs: L.TECHS, mods: L.MODS })) ok(`${name} ids`, new Set(l.map((x) => x.id)).size === l.length, l.length);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b), bare = { t: 'sword', m: ['iron', 'iron'], h: 'oak' };
for (const t of L.TECHS) {
  ok(`${t.id} drawer`, L.TECH_DRAWERS.includes(t.drawer));
  const w = L.worthOf(t.s, 1, !!t.ult); ok(`${t.id} worth ${w.toFixed(1)}`, w > 1.5 && w < 11);
  ok(`${t.id} has mods`, L.MODS.filter((m) => L.modFits(m, t)).length >= 12);
}
for (const m of L.MODS) {
  ok(`${m.id} drawer`, L.MOD_DRAWERS.includes(m.drawer));
  const fits = L.TECHS.filter((t) => L.modFits(m, t)); ok(`${m.id} fits something`, fits.length > 0);
  // Every ability it goes on has to come out different, and to cost what it is worth.
  for (const t of fits) { const s = { ...t.s }; m.apply(s); ok(`${m.id} on ${t.id} changes it`, !same(s, t.s)); const k = L.worthOf(s) / L.worthOf(t.s); ok(`${m.id} on ${t.id}: worth x${k.toFixed(2)}`, k > 0.86 && k < 2.6); }
}
for (const w of L.WEAPONS) for (const gun of [0, 1]) { const v = L.worthOf(L.weaponSkill({ t: w.id, m: Array(w.ore).fill('iron'), ...(w.handle ? { h: 'oak' } : {}), ...(gun ? { gun: 1 } : {}) })); ok(`${w.id}${gun ? ' gun' : ''} worth ${v.toFixed(1)}`, v > 12 && v < 27); if (process.argv[2] === 'prices') console.log(w.id, gun, v.toFixed(1)); }
const plain = L.freshChampion('normal', [50, 50, 50]); plain.weapon = bare; plain.skills = { e: { t: 'wave', m: [] }, r: { t: 'whirl', m: [] }, f: { t: 'rush', m: [] } };
const price = L.build(plain).price; ok('a plain swordsman costs about what the Swordsman does', price >= 60 && price <= 100, price);
const god = L.copyChampion(plain); god.size = 'big'; god.roll = [100, 100, 100]; god.trait = 'divine'; god.weapon = { t: 'greatsword', m: ['void', 'void', 'void'], h: 'world', p: ['whet', 'whet'] }; god.p = ['vigor', 'might', 'clear']; for (const s of L.ARMOR_SLOTS) god.armor[s] = { t: s, m: Array(L.oreNeeded(s)).fill('sun') };
ok('the best of everything is too dear to send', L.build(god).price > 400, L.build(god).price);
// Rolled champions: they survive being packed, and the dice reach every price.
const seen = []; for (let i = 0; i < 400; i++) { const c = L.rollChampion(120 + (i % 5) * 70), p = L.build(c); seen.push(p.price); if (!same(L.unpackChampion(L.packChampion(c)), L.cleanChampion(c)) || !same(L.cleanChampion(c), c)) ok('pack and clean leave it alone', false, JSON.stringify(c)); if (![p.hp, p.speed, p.dmg, p.price, p.click.dmg].every(Number.isFinite) || p.price > 400) ok('sane numbers', false, JSON.stringify(p)); }
ok('rolled prices', Math.max(...seen) > 250 && Math.min(...seen) < 120, [Math.min(...seen), Math.max(...seen)].join('-'));
for (const junk of [null, 5, {}, { size: 'huge' }, { size: 'big', weapon: { t: 'nuke', m: [] }, skills: { e: { t: 'judgement', m: ['x'] } }, p: Array(50).fill('vigor'), n: 'x'.repeat(500) }]) { const c = L.cleanChampion(junk); ok('junk', c === null || (c.n.length <= 18 && c.p.length <= 3 && !c.weapon && !c.skills.e)); }
for (const c of L.MADE) { const p = L.build(c); ok(`${c.n} by ${c.by}`, same(L.cleanChampion(c), c) && p.price <= 400, p.price); }
console.log(bad ? `${bad} FAILED` : 'all good'); process.exit(bad ? 1 : 0);
