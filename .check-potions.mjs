// Potion rules without the game: what every bottle says and does, drinking, stacking, being intoxicated, mixing, the clock,
// and what crates hold and are worth. No browser, no dev server.
//   node .check-potions.mjs
import { build } from './node_modules/esbuild/lib/main.js';
import { mkdtempSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
const dir = mkdtempSync(join(tmpdir(), 'potions-')), src = `${process.cwd()}/src`;
writeFileSync(`${dir}/phaser.mjs`, `const deep = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'prototype' ? {} : deep()), apply: () => deep(), construct: () => deep() });\nexport default deep();`);
writeFileSync(`${dir}/entry.ts`, ['potions/PotionDefs', 'potions/PotionSave', 'potions/Crates', 'data/PlayerData', 'data/ElementRoster'].map((f, i) => `export * as m${i} from '${src}/${f}';`).join('\n'));
await build({ entryPoints: [`${dir}/entry.ts`], bundle: true, format: 'esm', outfile: `${dir}/out.mjs`, platform: 'node', logLevel: 'error', alias: { phaser: `${dir}/phaser.mjs` } });
const store = new Map();
globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) };
const M = await import(`${dir}/out.mjs`);
rmSync(dir, { recursive: true });
const [D, P, C, Save] = [M.m0, M.m1, M.m2, M.m3];
let bad = 0;
const ok = (what, yes, got = '') => { if (!yes) { bad++; console.log('  ✗', what, got === '' ? '' : JSON.stringify(got)); } };
const seeded = (s) => () => ((s = (s * 16807) % 2147483647) / 2147483647);

// ── Every bottle ──
for (const p of D.POTIONS) for (const z of p.oneSize ? ['b', ...(p.xText ? ['x'] : [])] : ['l', 'b', 'g', ...(p.xText ? ['x'] : [])]) {
  const k = D.bottleKey([p.id], z);
  ok(`${k}: name`, D.bottleName(k) && !/undefined/.test(D.bottleName(k)), D.bottleName(k));
  ok(`${k}: text`, D.bottleText(k).every((t) => t && !/undefined|NaN/.test(t)), D.bottleText(k));
  if (p.id !== 'chalice') ok(`${k}: worth`, D.bottleWorth(k) > 0, D.bottleWorth(k));
}
for (const id of D.MIXABLE) for (const z of ['b', 'x']) {
  const b = D.brew([{ parts: [id], left: 1, x: z === 'x' }], 3);
  ok(`${id}:${z} does something`, D.brewLines(b).length > 0);
}

// ── Drinking ──
const drink = (k, o) => { P.givePotion(k); return P.drink(k, o); };
ok('drinking an empty bottle', P.drink('damage:b') === null);
drink('damage:l'); drink('damage:g');
ok('the same potion adds fights, not strength', P.drunk().length === 1 && P.drunk()[0].left === 4, P.drunk());
drink('damage:x'); ok('an X sits on top', P.drunk().length === 2);
drink('speed:b'); ok('three is fine', P.currentBrew(false).drunkBy === 0);
ok('a fourth is warned about', P.intoxicationAfter('clock:b') === 1);
drink('clock:b'); { const b = P.currentBrew(false); ok('four is one too many', b.drunkBy === 1 && D.brewLines(b).some((l) => /Intoxicated/.test(l)), D.brewLines(b)); }
drink('cure:b'); ok('a Cure makes room', P.potionLimit() === 4 && P.currentBrew(false).drunkBy === 0);
drink('cure:b'); P.givePotion('cure:b'); ok('five at most', P.potionLimit() === 5 && P.drinkBlocker('cure:b') !== null);
P.spendFight(); ok('X lasts one fight', !P.drunk().some((d) => d.x)); P.spendFight(); P.spendFight(); P.spendFight(); ok('all gone in the end', P.drunk().length === 0, P.drunk());
for (let i = 0; i < 5; i++) drink('growth:b'); P.givePotion('growth:b');
ok('five Growths, fifty HP', P.growthHp() === 50 && P.drinkBlocker('growth:b') !== null, P.growthHp());
drink('gamble:b'); ok('a Gamble is two others', P.drunk()[0].parts.length === 2 && P.drunk()[0].gamble); P.pourAway(0);
P.givePotion('vile:b'); ok('a Vile Potion is not for drinking', P.drinkBlocker('vile:b') !== null);
P.givePotion('sea:b'); ok('a Sea Potion wants a fish', P.drink('sea:b') === null && P.drink('sea:b', { fish: 'fish-eel' }) !== null && P.seaCall().fish === 'fish-eel');
for (let i = 0; i < 5; i++) P.spendSea(); ok('five catches', P.seaCall() === null);

// ── Splash potions ──
ok('a splash is thrown, not drunk', (() => { P.givePotion('blast:b'); P.givePotion('weaken:b'); return ['blast:b', 'weaken:b'].every((k) => P.drinkBlocker(k) !== null && P.drink(k) === null && P.countOf(k) === 1 && D.catalogueOf(k) === 'splash'); })());
ok('the X blast is stronger', D.X_BLAST > D.BLAST && D.bottleName('blast:x') === 'X-Splash Blast Potion', D.bottleName('blast:x'));
ok('they cannot be mixed', 'why' in D.mixOf('blast:b', 'heal:b'));
for (const id of ['item-common', 'item-rare', 'item-epic', 'item-legend']) { const rng = seeded(5); let n = 0; for (let i = 0; i < 4000; i++) if (C.rollCrate(id, rng).some((p) => p.key === 'weaken:b')) n++; ok(`${id}: a weakening now and then`, id === 'item-common' ? n === 0 : n > 80 && n < 1000, n); }

ok('garden bottles', ['grow:b', 'grow:x', 'pollen:b'].every((k) => P.drinkBlocker(k) !== null && D.catalogueOf(k) === 'splash' && D.bottleWorth(k) > 0) && D.bottleName('grow:x') === 'X-Splash Growth Potion' && D.bottleColors('pollen:b').length === 1);

// ── The clock ──
drink('economy:b'); ok('Economy pays', P.earned(100) > 100, P.earned(100));
{ const had = Save.getShards(); Save.addShards(100); ok('shards are boosted', Save.getShards() - had === P.earned(100)); const now = Save.getShards(); Save.addShards(100, true); ok('a sale is not', Save.getShards() - now === 100); }
ok('twenty minutes', P.timed().economy.ms === 20 * 60_000); P.tickTimed(20 * 60_000); ok('then it stops', !P.timed().economy && P.earned(100) === 100);

// ── Mixing ──
P.givePotion('damage:b'); P.givePotion('heal:b');
const mixed = P.mix('damage:b', 'heal:b'); ok('two become one', mixed === 'damage+heal:b' && P.countOf(mixed) === 1 && !P.countOf('damage:b'), mixed);
ok('it does both, weaker', (() => { const b = D.brew([{ parts: ['damage', 'heal'], left: 1 }], 3), one = D.brew([{ parts: ['heal'], left: 1 }], 3); return b.healAt50 > 0 && b.healAt50 < one.healAt50 && b.effect.stats.damage > 0; })());
for (const [a, b] of [['damage:b', 'damage:l'], ['damage:b', 'heal:g'], ['damage+heal:b', 'speed:b'], ['damage:b', 'economy:b'], ['vile:b', 'heal:b']]) ok(`${a} + ${b} is refused`, 'why' in D.mixOf(a, b));

// ── Catalogues ──
{
  const at = (k) => D.catalogueOf(k), want = { 'damage:x': 'stats', 'sea@fire:b': 'isles', 'gamble:l': 'isles', 'economy:g': 'rates', 'damage+heal:b': 'mixed', 'frost:x': 'garden', 'cure:b': 'rare', 'nightmare:b': 'rare' };
  for (const [k, c] of Object.entries(want)) ok(`${k} is under ${c}`, at(k) === c, at(k));
  ok('sizes and X are one type', new Set(['heal:l', 'heal:b', 'heal:g', 'heal:x'].map(D.typeOf)).size === 1 && D.typeOf('sea@fire:b') === D.typeOf('sea:x') && D.typeOf('damage+heal:x') === 'damage+heal');
}
// ── Crates ──
const mean = {};
for (const id of C.CRATE_ORDER) {
  const rng = seeded(77), sum = {}; let bottles = 0, els = 0, x = 0, g = 0; const N = 4000;
  for (let i = 0; i < N; i++) { const out = C.rollCrate(id, rng); for (const p of out) { if (p.kind === 'potion') { bottles++; if (!D.parseBottle(p.key)) ok(`${id}: ${p.key}`, false); } else if (p.kind === 'element') els++; else sum[p.kind] = (sum[p.kind] ?? 0) + p.n; } x += +out.some((p) => p.key?.endsWith(':x')); g += +out.some((p) => p.key?.endsWith(':g')); }
  mean[id] = sum.shards / N;
  console.log(id.padEnd(16), Object.entries(sum).map(([k, n]) => `${k} ${(n / N).toFixed(2)}`).join('  '), bottles ? `potions ${(bottles / N).toFixed(1)}  with an X ${(100 * x / N).toFixed(0)}%` : '', els ? `an element ${(100 * els / N).toFixed(0)}%` : '');
  if (id === 'item-epic') ok('an epic always has a Greater', g === N); if (id === 'item-legend') ok('a legend always has an X', x === N);
  if (id === 'treasure-legend') ok('Miracle one time in five', Math.abs(els / N - 0.2) < 0.03);
}
// ── The isles' crates ──
const held = new Set();
for (const { id: el } of M.m4.INVASION_ELEMENTS) {
  const id = C.CRATE_ORDER.find((c) => C.CRATES[c].element === el); ok(`${el} is in a crate`, !!id); if (!id) continue;
  held.add(id);
  ok(`${id} names its element`, C.CRATES[id].text.includes(M.m4.findElementDef(el).name));
  ok(`${id} is what the isle gives`, C.isleCrate(id.slice(5)) === id);
  P.giveCrate(id, 2); const one = C.openCrate(id, false), two = C.openCrate(id, false);
  ok(`${id} gives ${el} once`, one.some((p) => p.id === el) && Save.isElementUnlocked(el) && !two.some((p) => p.kind === 'element') && two.length === 3, [one, two]);
}
ok('ten isles, ten elements', held.size === 10, [...held]);
for (const v of [10, 20, 40, 80, 150, 270]) { const rng = seeded(v); let n = 0; for (let i = 0; i < 6000; i++) n += mean[C.crateForWin(v, rng)]; n /= 6000; console.log(`a win worth ${v} shards pays crates worth ${n.toFixed(0)}`); ok(`win of ${v}`, n > v * 0.75 && n < v * 1.35, n); }
console.log(bad ? `${bad} problems` : 'potions ok');
process.exit(bad ? 1 : 0);
