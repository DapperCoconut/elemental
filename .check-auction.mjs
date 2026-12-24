// The auction and the regulars' feet without the game: how lots go, that wars happen but not always, who may bid, and that every place they stand can be walked to.
//   node .check-auction.mjs
import { build } from './node_modules/esbuild/lib/main.js';
import { mkdtempSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
const dir = mkdtempSync(join(tmpdir(), 'auction-')), src = `${process.cwd()}/src`;
writeFileSync(`${dir}/phaser.mjs`, `const deep = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'prototype' ? {} : deep()), apply: () => deep(), construct: () => deep() });\nexport default deep();`);
writeFileSync(`${dir}/entry.ts`, ['hub/HubLots', 'hub/HubMap', 'hub/HubBots', 'hub/HubTypes', 'hub/HubWorth'].map((f, i) => `export * as m${i} from '${src}/${f}';`).join('\n'));
await build({ entryPoints: [`${dir}/entry.ts`], bundle: true, format: 'esm', outfile: `${dir}/out.mjs`, platform: 'node', logLevel: 'error', alias: { phaser: `${dir}/phaser.mjs` } });
const store = new Map();
globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) };
const { m0: L, m1: M, m2: B, m3: Ty, m4: W } = await import(`${dir}/out.mjs`);
rmSync(dir, { recursive: true });
let bad = 0;
const ok = (what, yes, got = '') => { if (!yes) { bad++; console.log('  ✗', what, got === '' ? '' : JSON.stringify(got)); } };
const T0 = 1_800_000_000_000, avg = (a) => a.reduce((x, y) => x + y, 0) / a.length;

/** Run one to the hammer. */
function run(l, now, each) {
  let runs = 0, longest = 0, two = [];
  for (let c = l.c; !l.end; now += 100) { L.runLot(l, now, () => true); each?.(l, now); if (l.c !== c) { c = l.c; runs = two[1] === l.b ? runs + 1 : 0; two = [l.b, two[0]]; longest = Math.max(longest, runs); } if (now > T0 + 1e12) throw new Error('never ends'); }
  return { k: l.end === 'sold' ? l.p / L.lotWorth(l) : 0, longest, secs: (l.ends - l.at) / 1000, c: l.c, mood: L.moodOf(l) };
}
const item = (now, k) => { const g = B.dealGoods(Math.random, new Set(), 0.05, 0); return { ...g, price: Math.max(5, Math.round(W.worthOf(g.id, g) * k)) }; };
const many = (n, make) => Array.from({ length: n }, (_, i) => { const now = T0 + i * 3_600_000 / 7, l = make(now); return run(l, now); });
const show = (n, r) => console.log(`  ${n.padEnd(22)} sold ${(r.filter((x) => x.k).length / r.length * 100).toFixed(0)}%  at ${avg(r.filter((x) => x.k).map((x) => x.k)).toFixed(2)} of worth  ·  ${avg(r.map((x) => x.secs)).toFixed(0)}s, longest ${Math.max(...r.map((x) => x.secs)).toFixed(0)}s  ·  ${avg(r.map((x) => x.c)).toFixed(1)} bids  ·  wars ${(r.filter((x) => x.longest >= 4).length / r.length * 100).toFixed(0)}%`);
const bots = many(1200, (now) => L.botLot(now)), half = many(1200, (now) => L.newLot('me', 'Me', item(now, 0.5), now)), dear = many(500, (now) => L.newLot('me', 'Me', item(now, 1.3), now)), hot = many(1200, (now) => { const l = L.newLot('me', 'Me', item(now, 0.5), now); L.heatLot(l, now + 1000); return l; });
show("a regular's lot", bots); show('mine, from half', half); show('mine, from 130%', dear); show('mine, called over', hot);
const wars = half.filter((x) => x.mood === 'war'), calm = half.filter((x) => x.mood !== 'war');
ok('wars sometimes, not always', half.filter((x) => x.longest >= 4).length > half.length * 0.1 && half.filter((x) => x.longest >= 4).length < half.length * 0.5);
ok('a war costs the winner', avg(wars.map((x) => x.k)) > 1.1 && avg(calm.map((x) => x.k)) < 0.95, [avg(wars.map((x) => x.k)), avg(calm.map((x) => x.k))]);
ok('about what a thing is worth, on the whole', avg(half.map((x) => x.k)) > 0.7 && avg(half.map((x) => x.k)) < 1.1, avg(half.map((x) => x.k)));
ok('calling out helps', avg(hot.map((x) => x.k)) > avg(half.map((x) => x.k)));
ok('too dear an opening mostly fails', dear.filter((x) => x.k).length < dear.length * 0.4);
ok('nobody pays silly money', [...bots, ...half, ...hot].every((x) => x.k < 2)); ok('none drags on', [...bots, ...half, ...hot].every((x) => x.secs < 200));

// Bids and who makes them.
const now = T0, l = L.newLot('me', 'Me', item(now, 0.5), now);
ok('not on my own', !L.placeBid(l, 'me', 'Me', 99999, now)); ok('not under the opening', !L.placeBid(l, 'you', 'You', l.it.price - 1, now)); ok('the opening will do', L.placeBid(l, 'you', 'You', l.it.price, now)); ok('not against yourself', !L.placeBid(l, 'you', 'You', 99999, now)); ok('a step at least', !L.placeBid(l, 'her', 'Her', l.p + 1, now)); ok('and a step is enough', L.placeBid(l, 'her', 'Her', L.nextBid(l), now));
ok('a late bid keeps it open', (() => { const at = l.ends - 100, was = l.ends; return L.placeBid(l, 'you', 'You', L.nextBid(l), at) && l.ends > was + 5000; })());
ok('a bidder who leaves starts it again', L.runLot(l, l.ends - 5000, (u) => u !== 'you') === 'changed' && !l.b && l.p === 0); ok('a seller who leaves takes it with them', L.runLot(l, now, (u) => u !== 'me') === 'over');
ok('a clock far ahead is brought back', (() => { const x = L.newLot('me', 'Me', item(now, 0.5), now + 9e6); L.runLot(x, now, () => true); return x.ends < now + 60000; })());
ok('it survives the wire', JSON.stringify(Ty.cleanLot(JSON.parse(JSON.stringify(l)))) === JSON.stringify(l), [l, Ty.cleanLot(l)]); ok('rubbish does not', [null, 5, {}, { id: 'a', by: 'b', it: { id: 'nope' } }].every((x) => Ty.cleanLot(x) === null));

// Feet: everywhere they are sent, from everywhere else, with every stall up.
const all = new Set(M.PLOT_AT.keys()), spots = [...M.HAUNTS, ...M.CROWD_AT, M.SELLER_AT, M.SPAWN, { x: M.BLOCK.x, y: M.BLOCK.y + 42 }];
spots.forEach((p, i) => { ok(`spot ${i} can be stood on`, M.walkable(p.x, p.y, all), p); });
// Brushing a corner is no harm; going through something is.
const stands = (x, y) => [[0, 0], [7, 0], [-7, 0], [0, 7], [0, -7]].some(([dx, dy]) => M.walkable(x + dx, y + dy, all));
const t = performance.now(); let n = 0, slow = 0;
for (const a of spots) for (const b of spots) {
  if (a === b) continue;
  const t1 = performance.now(), way = M.route(a, b, all); slow = Math.max(slow, performance.now() - t1); n++;
  if (!way.length) { ok('a way there', false, [a, b]); continue; }
  let at = a; for (const p of way) { for (let k = 0; k <= 1; k += 0.05) if (!stands(at.x + (p.x - at.x) * k, at.y + (p.y - at.y) * k)) { ok('nothing in the way', false, [a, b, at, p]); k = 2; } at = p; }
}
console.log(`  ${n} walks, ${((performance.now() - t) / n).toFixed(2)} ms each, slowest ${slow.toFixed(1)}`);
console.log(bad ? `${bad} wrong` : 'auction: all good'); process.exit(bad ? 1 : 0);
