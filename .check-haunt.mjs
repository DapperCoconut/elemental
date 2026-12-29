// Fear's Q+ (the night inside a fight), played out without a browser by its own bots: node .check-haunt.mjs [nights]
import { createRequire } from 'module'; import fs from 'fs'; import os from 'os'; import path from 'path';
const R = path.dirname(new URL(import.meta.url).pathname), es = createRequire(R + '/x.js')('esbuild'), out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'haunt-')), 'n.mjs');
es.buildSync({ stdin: { contents: `export * from './src/night/duel/HauntNight'; export * from './src/night/duel/HauntBots'`, resolveDir: R, loader: 'ts' }, bundle: true, format: 'esm', outfile: out, logLevel: 'error' });
const N = await import(out), M = +(process.argv[2] ?? 300); fs.rmSync(path.dirname(out), { recursive: true });
const rng = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const play = (hand, mind, seed, len, rest) => { const r = rng(seed), n = new N.HauntNight(len, rest, r), h = hand === null ? null : N.hands(hand, rng(seed * 7 + 1)), d = mind === null ? null : N.director(mind, rng(seed * 13 + 5)); while (!n.over && n.t < 200) { h?.(n, 0.05); d?.(n, 0.05); n.update(0.05); n.cues.length = 0; } return n; };
let bad = 0; const want = (ok, s) => { if (!ok) { bad++; console.log('  ✗', s); } };
const table = (label, hand, mind, len, rest) => { const by = {}; let dmg = 0, bites = 0, power = 0, won = 0; for (let i = 1; i <= M; i++) { const n = play(hand, mind, i, len, rest); if (n.won) won++; bites += n.bites.length / M; power += n.power / M; for (const b of n.bites) { dmg += N.BITE[b].dmg / M; by[b] = +((by[b] ?? 0) + 1 / M).toFixed(3); } } console.log(`${label.padEnd(24)} bites ${bites.toFixed(2)}  damage ${dmg.toFixed(0)}  power left ${power.toFixed(0)}%`, JSON.stringify(by)); want(won === M, `${label}: every night ends`); return { bites, dmg }; };
const all = [0, 1, 2, 3, 4].map((l) => table(`hands ${l} against ${l}`, l, l));
want(all.every((a) => a.dmg > 25 && a.dmg < 170), 'an even night costs something, and does not decide the fight');
const weak = table('hands 0 against 4', 0, 4), good = table('hands 4 against 0', 4, 0); want(weak.dmg > good.dmg * 2, 'skill shows');
table('Night Shift, 3 against 3', 3, 3, 52, 0.75);
want(table('empty chair against 2', null, 2).bites >= 3, 'an empty chair is bitten'); want(table('nobody at the map', 2, null).bites === 0, 'nobody sent, nobody comes');
{ const n = play(2, 3, 4), v = n.view(), w = N.readView(N.packView(v)); want(w && w.mons.twins.at === v.mons.twins.at && w.bites === v.bites && w.shut.join() === v.shut.join() && N.readView('junk') === null, 'the view survives the trip'); }
console.log(bad ? `${bad} wrong` : 'all good'); process.exit(bad ? 1 : 0);
