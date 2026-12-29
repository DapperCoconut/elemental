// The garden without the game: what seeds bear and are worth, buying, planting, growing by the clock, picking, and that every bed can be walked to.
//   node .check-garden.mjs
import { build } from './node_modules/esbuild/lib/main.js';
import { mkdtempSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
const dir = mkdtempSync(join(tmpdir(), 'garden-')), src = `${process.cwd()}/src`;
writeFileSync(`${dir}/phaser.mjs`, `const deep = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'prototype' ? {} : deep()), apply: () => deep(), construct: () => deep() });\nexport default deep();`);
writeFileSync(`${dir}/entry.ts`, ['hub/HubGarden', 'hub/HubMap', 'potions/PotionSave', 'potions/PotionDefs', 'data/PlayerData', 'potions/Crates', 'hub/HubGoods', 'hub/HubWorth', 'hub/HubTypes', 'data/ElementRoster', 'data/Cheats'].map((f, i) => `export * as m${i} from '${src}/${f}';`).join('\n'));
await build({ entryPoints: [`${dir}/entry.ts`], bundle: true, format: 'esm', outfile: `${dir}/out.mjs`, platform: 'node', logLevel: 'error', alias: { phaser: `${dir}/phaser.mjs` } });
const store = new Map();
globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) };
const { m0: G, m1: M, m2: P, m3: D, m4: Save, m5: C, m6: Goods, m7: Worth, m8: Types, m9: Roster, m10: Cheats } = await import(`${dir}/out.mjs`);
rmSync(dir, { recursive: true });
let bad = 0;
const ok = (what, yes, got = '') => { if (!yes) { bad++; console.log('  ✗', what, got === '' ? '' : JSON.stringify(got)); } };
let clock = 1_800_000_000_000; Date.now = () => clock;
const seeded = (s) => () => ((s = (s * 16807) % 2147483647) / 2147483647);

// Four beds, no seeds, nothing on credit.
ok('starts with four beds', G.bedsOpen() === 4 && M.BED_AT.length === G.MAX_BEDS, [G.bedsOpen(), M.BED_AT.length]);
Save.addShards(-Save.getShards(), true);
ok('no shards, no seed', !G.buySeed('shard') && G.seedCount('shard') === 0); ok('no shards, no bed', !G.buyBed());
Save.addShards(100000, true);
const no = () => 0.999;
G.SEEDS.slice(0, 4).forEach((s, i) => {
  const had = Save.getShards(); ok(`${s.id}: buy`, G.buySeed(s.id) && had - Save.getShards() === s.price && G.seedCount(s.id) === 1);
  ok(`${s.id}: plant`, G.plant(i, s.id, no) && G.seedCount(s.id) === 0); ok(`${s.id}: one to a bed`, !G.plant(i, s.id));
  ok(`${s.id}: not ripe yet`, G.harvest(i) === null && G.bedAt(i).left === s.ms);
});
G.buySeed('shard'); ok('a locked bed takes nothing', !G.plant(4, 'shard') && G.seedCount('shard') === 1);
clock += 3 * 3600e3; ok('only the shards are ripe after 3 h', G.ripeCount() === 1 && G.bedAt(0).left === 0, G.ripeCount());
clock += 6 * 3600e3; ok('all ripe after 9 h', G.ripeCount() === 4);
const saved = JSON.parse(store.get([...store.keys()].find((k) => k.includes('garden')))); ok('saved', saved.beds.filter(Boolean).length === 4 && saved.seeds.shard === 1);
const sh = Save.getShards(), nu = Save.getNuclei(), got = [0, 1, 2, 3].map((i) => G.harvest(i, no));
ok('shards paid', Save.getShards() - sh === Number(saved.beds[0].got)); ok('nucleus paid', Save.getNuclei() - nu === 1);
ok('potion paid', P.countOf(saved.beds[1].got) === 1); ok('crate paid', P.crates()[saved.beds[3].got] === 1); ok('picked once', got.every(Boolean) && [0, 1, 2, 3].every((i) => G.harvest(i) === null), got);
G.plant(0, 'shard'); clock -= 50 * 3600e3; ok('a clock put back does not stop it', G.bedAt(0).left === 2 * 3600e3); clock += 2 * 3600e3; ok('and it still ripens', G.bedAt(0).left === 0); G.harvest(0, no);
while (G.nextBedPrice() !== null) ok('clear a bed', G.buyBed()); ok('twelve at most', G.bedsOpen() === 12 && !G.buyBed());

// What a seed is worth, on average, against its price.
const r = seeded(7), N = 20000, worth = { shard: 0, potion: 0, crate: 0 };
const CR = { 'treasure-common': 17, 'treasure-rare': 53, 'treasure-epic': 195, 'treasure-legend': 420, 'item-common': 40, 'item-rare': 110, 'item-epic': 240, 'item-legend': 480 };
for (let i = 0; i < N; i++) {
  worth.shard += Number(G.rollYield('shard', r)) / N;
  const b = G.rollYield('potion', r); ok('a real bottle', D.parseBottle(b), b); worth.potion += D.bottleWorth(b) / N;
  const c = G.rollYield('crate', r); ok('a real crate', C.CRATES[c] && CR[c], c); worth.crate += CR[c] / N;
}
for (const [k, v] of Object.entries(worth)) { const p = G.getSeed(k).price; console.log(`  ${k}: costs ${p}, worth ${v.toFixed(0)}`); ok(`${k} pays, but not madly`, v > p * 1.15 && v < p * 2.6); }

// Event seeds: two weeks each, by the calendar, and only then.
const at = (y, m, d, h = 12) => new Date(y, m - 1, d, h).getTime(), dark = G.getSeed('dark'), jolly = G.getSeed('jolly');
for (const [sd, m] of [[dark, 10], [jolly, 12]]) {
  let days = 0; for (let d = 0; d < 365; d++) { clock = at(2027, 1, 1 + d); if (G.onSale(sd)) days++; }
  ok(`${sd.id}: sold 14 days a year`, days === 14, days);
  clock = at(2026, m, 17, 23); ok(`${sd.id}: not before`, !G.onSale(sd) && !G.buySeed(sd.id)); clock = at(2026, m, 18, 0); ok(`${sd.id}: first day`, G.onSale(sd) && G.seasonDays(sd) === 14, G.seasonDays(sd)); clock = at(2026, m, 31, 23); ok(`${sd.id}: last day`, G.seasonDays(sd) === 1); clock = at(2027, m === 12 ? 1 : 11, m === 12 ? 1 : 1, 0); ok(`${sd.id}: over`, !G.onSale(sd));
}
ok('golden seeds are not sold', !G.onSale(G.getSeed('golden')) && !G.buySeed('golden'));
const total = (o) => Object.values(o).reduce((a, b) => a + b, 0), grow = (id, r1, r2) => { ok(`${id}: planted`, G.plant(0, id, r1)); const pol = G.bedAt(0).bees; ok(`${id}: not early`, G.harvest(0) === null); clock += G.getSeed(id).ms; return { pol, ...G.harvest(0, r2) }; };
for (const [sd, m, own] of [[dark, 10, ['pumpkin', 'witch']], [jolly, 12, ['cocoa', 'frost']]]) {
  clock = at(2026, m, 20); ok(`${sd.id}: buy two`, G.buySeed(sd.id) && G.buySeed(sd.id));
  const had = total(P.bag()); clock = at(2027, 3, 1); // Out of season it still grows.
  const a = grow(sd.id, no, no); ok(`${sd.id}: gives its element`, a.element === sd.element && Save.isElementUnlocked(sd.element) && Roster.allSelectableElements().some((e) => e.id === sd.element), a);
  ok(`${sd.id}: three seasonal potions`, total(P.bag()) - had === 3 && own.every((o) => Object.keys(P.bag()).some((k) => k.startsWith(o))), P.bag());
  const cr = P.crates()['treasure-epic'] ?? 0, b = grow(sd.id, no, no); ok(`${sd.id}: a crate the second time`, b.element === null && P.crates()['treasure-epic'] === cr + 1, b); console.log(`  ${sd.id}: ${b.got}`);
}
// Golden: from any plant, comes back every time, and always pays.
const under = () => 0.001; G.buySeed('shard'); const g1 = grow('shard', no, under); ok('a plant can leave a golden seed', g1.golden && !g1.wax && G.seedCount('golden') === 1, g1);
for (const r1 of [no, seeded(3), seeded(11), seeded(99)]) { const r = grow('golden', r1, no); ok('golden comes back, once', r.golden && G.seedCount('golden') === 1, r); console.log(`  golden: ${r.got}`); }
{ const r = seeded(5); for (let i = 0; i < 3000; i++) { const [a, b] = [G.rollYield('golden', r).split(' ')[0], G.rollYield('golden', r)]; ok('always good loot', ['treasure-legend', 'item-legend', 'divine'].includes(a) && Number(b.split(' ').at(-1)) >= 250, b); } }
// Bees: double, and a Wax Shard one time in four. An element is never given twice.
G.buySeed('nucleus'); const n0 = Save.getNuclei(), w = grow('nucleus', under, under); ok('pollinated bears twice, with wax', w.pol && w.wax && Save.getNuclei() - n0 === 2 && Save.getElementShards('wax') === 1, w);
clock = at(2026, 10, 20); G.buySeed('dark'); const d0 = total(P.bag()), c0 = P.crates()['treasure-epic']; const dd = grow('dark', under, no); ok('a pollinated dark plant: six potions, one crate', total(P.bag()) - d0 === 6 && P.crates()['treasure-epic'] === c0 + 1, dd);
{ const r = seeded(21), n = 40000, seen = { golden: 0, bees: 0, wax: 0, gbees: 0 }; for (let i = 0; i < n; i++) { if (i % 2000 === 0) for (const k of ['shard', 'golden']) while (G.seedCount(k) < (k === 'shard' ? 2000 : 1)) G.giveSeed(k); G.plant(0, 'shard', r); clock += 7200e3; const x = G.bedAt(0).bees, y = G.harvest(0, r); seen.bees += x; seen.golden += y.golden; seen.wax += y.wax; if (i % 8 === 0) { G.plant(1, 'golden', r); seen.gbees += G.bedAt(1).bees; clock += 7 * 86400e3; G.harvest(1, r); } }
  const f = { golden: seen.golden / n, bees: seen.bees / n, wax: seen.wax / seen.bees, gbees: seen.gbees / (n / 8) }; console.log('  odds', JSON.stringify(f));
  ok('odds', Math.abs(f.golden - 0.01) < 0.003 && Math.abs(f.bees - 0.04) < 0.006 && Math.abs(f.wax - 0.25) < 0.04 && Math.abs(f.gbees - 0.2) < 0.03, f); }
// Splash potions: three hours at once, bees on call, and nothing for a ripe or empty bed.
clock = at(2027, 5, 1); while (G.bedAt(0)) { clock += 8 * 86400e3; G.harvest(0, no); } while (G.bedAt(1)) { clock += 8 * 86400e3; G.harvest(1, no); }
for (const k of ['crate', 'nucleus']) { while (G.seedCount(k) < 2) G.giveSeed(k); }
G.plant(0, 'crate', no); G.plant(1, 'nucleus', no); { const l0 = G.bedAt(0).left, l1 = G.bedAt(1).left; ok('two splashed, an empty bed is not', G.hasten([0, 1, 2]) === 2 && l0 - G.bedAt(0).left === 3 * 3600e3 && l1 - G.bedAt(1).left === Math.min(l1, 3 * 3600e3), [l0, G.bedAt(0).left]); }
ok('bees once', G.pollinate(0, no) && G.bedAt(0).bees && !G.pollinate(0, no) && !G.pollinate(2, no)); ok('the X ripens both', G.hasten([0, 1], true) === 2 && G.bedAt(1).left === 0 && G.bedAt(0).left === 0, G.bedAt(0).left); ok('ripe needs nothing', G.hasten([0, 1]) === 0 && !G.pollinate(1, no));
{ const cr = total(P.crates()); const h = G.harvest(0, no); ok('and the pollinated one bears two', total(P.crates()) - cr === 2, h); G.harvest(1, no); }
// On a stall and across the table.
for (const sd of G.SEEDS) { const id = Goods.seedId(sd.id); while (G.takeSeed(sd.id)); ok(`${id}: none to sell`, !Goods.ownsGoods(id) && !Goods.takeGoods(id)); Goods.receiveGoods(id, { xp: 0, asc: 0 }); Goods.receiveGoods(id, { xp: 0, asc: 0 }); ok(`${id}: sells one of two`, Goods.takeGoods(id) && G.seedCount(sd.id) === 1 && !Goods.hasOnlyOne(id)); const l = Types.cleanListings([{ id, price: 50, xp: 7, asc: 2 }]); ok(`${id}: crosses the wire`, l.length === 1 && l[0].kind === 'seed' && l[0].xp === 0 && l[0].asc === 0, l); const v = Worth.worthOf(id, { xp: 0, asc: 0 }); ok(`${id}: worth less than the gardener asks`, v > 0 && (sd.id === 'golden' ? v === 1500 : !G.onSale(sd) || v < sd.price), v); }
ok('nonsense is not a seed', !Goods.isGoods('seed:nope') && !Goods.isGoods('seed:') && Types.cleanListings([{ id: 'seed:nope', price: 5 }]).length === 0);
ok('the mine gives no wax', !Goods.MINE_SHARDS.includes('wax') && Goods.shardOf('shard:wax') === 'wax');
// A garden saved before any of this.
{ const key = [...store.keys()].find((k) => k.includes('garden')); store.set(key, JSON.stringify({ v: 1, open: 4, seeds: { shard: 1 }, beds: [{ seed: 'nucleus', at: 1, got: '' }] })); Cheats.setCheatMode(true); G.bedsOpen(); Cheats.setCheatMode(false); const n = Save.getNuclei(), x = G.harvest(0, no); ok('an old nucleus plant still pays', x?.got === 'a nucleus' && Save.getNuclei() === n + 1, x); }

// The ground: everything can be walked to, with every stall up.
const all = new Set(M.PLOT_AT.keys()), S = 8, seen = new Set(), beds = new Set(), q = [[M.SPAWN.x, M.SPAWN.y]]; let gardener = false, ring = false, mine = false, shrine = false;
while (q.length) {
  const [x, y] = q.pop(), k = `${x},${y}`;
  if (seen.has(k) || !M.walkable(x, y, all)) continue;
  seen.add(k); const b = M.bedNear(x, y); if (Math.hypot(x - M.GARDENER.x, (y - M.GARDENER.y) * 1.4) < 60) gardener = true; else if (b >= 0) beds.add(b);
  if (M.onField(x, y)) ring = true; if (Math.abs(x - M.CAVE.x) < 34 && y > 1300) mine = true; if (Math.hypot(x - M.SHRINE.x, y - M.SHRINE.y) < 60) shrine = true;
  q.push([x + S, y], [x - S, y], [x, y + S], [x, y - S]);
}
ok('every bed can be reached', beds.size === 12, [...beds]); ok('and the gardener, and everything else', gardener && ring && mine && shrine, { gardener, ring, mine, shrine });
const { l, t, r: R, b: B } = M.GARDEN; ok('no tree in the garden', !M.TREES.some(([x, y]) => x > l - 20 && x < R + 20 && y > t - 10 && y < B + 10));
console.log(bad ? `garden: ${bad} PROBLEMS` : 'garden: ok'); process.exit(bad ? 1 : 0);
