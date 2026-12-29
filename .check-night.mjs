// The night game's rules, played out without a browser: node .check-night.mjs [nights]
// A careful player wins every ordinary night and most hard ones; a sloppy one some; one who does nothing, none.
import { createRequire } from 'module'; import fs from 'fs'; import os from 'os'; import path from 'path';
const R = path.dirname(new URL(import.meta.url).pathname), es = createRequire(R + '/x.js')('esbuild'), out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'night-')), 'n.mjs');
es.buildSync({ stdin: { contents: `export * from './src/night/Night'; export * from './src/night/entities'`, resolveDir: R, loader: 'ts' }, bundle: true, format: 'esm', outfile: out, logLevel: 'error' });
const N = await import(out), M = +(process.argv[2] ?? 300); fs.rmSync(path.dirname(out), { recursive: true });
const rng = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

/**
 * A pair of hands. It only acts on what can be seen or heard, and only `slow` seconds after it could be; one act every
 * `pace` seconds; with chance `slip` an act is forgotten for a while.
 */
export function hands({ slow, pace, slip = 0, watch = [0.62, 0.25] }, rand) {
  const since = {}; let busy = 0, twin = 0, spell = 0, wake = 0, guess = 0;
  const seen = (k, on, t) => { if (!on) { delete since[k]; return false; } since[k] ??= t + (rand() < slip ? 3 + rand() * 5 : 0); return t - since[k] >= slow; };
  return (n, dt) => {
    const [ll, sp, sk, tw, mo] = n.entities, t = n.t; busy -= dt; wake += dt; const act = (f) => { f(); busy = pace; };
    if (n.out) return;
    const moth = seen('moth', mo.inside, t), run = seen('run', !!sp.run, t), tall = seen('tall', !!ll.at, t), vent = seen('vent' + sk.grate, sk.active && sk.near > 0.12, t), girls = seen('girls' + tw.real, !!tw.real, t);
    for (const g of [0, 1, 2]) if (g !== sk.grate) delete since['vent' + g];
    if (busy > 0) return;
    if (run && !n.doors[sp.run.side].shut) return act(() => n.door(sp.run.side, true));
    if (tall && !n.doors[ll.at].shut) return act(() => n.door(ll.at, true));
    if (vent && n.heatReady) return act(() => n.heat(sk.grate));
    if (girls && !twin) { const s = tw.real; if (n.dark || n.lamp || true) { spell = 0; twin = 1; return act(() => { if (n.monitor) n.screen(false); n.light(s, true); }); } }
    if (twin) { spell += pace; for (const s of N.SIDES) n.light(s, false); if (!tw.real) twin = 0; else { const s = tw.real; twin = 0; if (!n.doors[s].shut) return act(() => n.door(s, true)); } }
    if (moth) { if (n.monitor) return act(() => n.screen(false)); if (n.lamp) return act(() => n.switchLamp(false)); }
    else if (!n.lamp && !mo.inside && !n.monitor) return act(() => n.switchLamp(true));
    for (const s of N.SIDES) if (n.doors[s].shut && ll.at !== s && sp.run?.side !== s && tw.real !== s && t - n.doors[s].at > 0.9) return act(() => n.door(s, false));
    if (sp.run || tw.real || mo.inside) return;
    // The camera: only as often as the thing in the hutch needs.
    if (t >= 20 || n.hard) { if (n.monitor) { if (n.cam !== 3) return act(() => n.look(3)); guess = sp.wake; if (sp.wake < watch[1]) { wake = 0; return act(() => n.screen(false)); } } else if (wake > (n.hard ? 7 : 11)) return act(() => { n.screen(true); }); }
  };
}
const night = (hard, seed, who) => { const r = rng(seed), n = new N.Night(N.theFive(), hard, r), h = who && hands(who, rng(seed * 7 + 1)); while (!n.over && n.t < 300) { h?.(n, 0.05); n.update(0.05); n.cues.length = 0; } return n; };
const table = (label, hard, who) => {
  const all = Array.from({ length: M }, (_, i) => night(hard, i + 1, who)), won = all.filter((n) => n.won), by = {}; for (const n of all) if (n.dead) { const k = n.out ? 'power' : n.dead; by[k] = (by[k] ?? 0) + 1; }
  const mean = (f, l) => l.length ? l.reduce((a, n) => a + f(n), 0) / l.length : 0, sp = {}; for (const n of all) for (const k in n.spent) sp[k] = (sp[k] ?? 0) + n.spent[k] / M; for (const k in sp) sp[k] = +sp[k].toFixed(1);
  console.log(`${label.padEnd(26)} won ${Math.round((won.length / M) * 100)}%  power left ${mean((n) => n.power, won).toFixed(0)}%  lost at ${mean((n) => n.t / 40, all.filter((n) => n.dead)).toFixed(1)}h`, JSON.stringify(by), JSON.stringify(sp)); return won.length / M;
};
let bad = 0; const want = (ok, s) => { if (!ok) { bad++; console.log('  ✗', s); } };
want(table('careful, ordinary', false, { slow: 0.7, pace: 0.45 }) === 1, 'a careful player always wins the ordinary night');
const a = table('first tries, ordinary', false, { slow: 1.6, pace: 0.8, slip: 0.12 }); want(a > 0.2 && a < 0.9, 'a beginner wins some');
const b = table('careful, hard', true, { slow: 0.5, pace: 0.35 }); want(b > 0.75, 'a careful player wins most hard nights');
const c = table('practised, hard', true, { slow: 0.9, pace: 0.5, slip: 0.05 }); want(c > 0.15 && c < 0.8, 'practice shows on a hard night');
want(table('first tries, hard', true, { slow: 1.6, pace: 0.8, slip: 0.12 }) < 0.08, 'a beginner does not win a hard one');
want(table('passive, ordinary', false, null) === 0, 'nothing done, nothing won'); want(table('passive, hard', true, null) === 0, 'nothing done, nothing won');
console.log(bad ? `${bad} wrong` : 'all good'); process.exit(bad ? 1 : 0);
