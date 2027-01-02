// Headless check of fishing in the real game. The parts are independent, and each has its own browser.
//   URL=http://localhost:5173 LD_LIBRARY_PATH=... CHROME=... node .verify-fishing.mjs <base|waters|waters2|waters3|shoals|frenzy|bait|thief|grades|helpers|rare|hub|book|art|fights|legends> [screenshot-dir]
import puppeteer from './node_modules/puppeteer-core/lib/puppeteer/puppeteer-core.js';
const [PART = 'base', SHOTS = null] = process.argv.slice(2);
const browser = await puppeteer.launch({ executablePath: process.env.CHROME, args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'], defaultViewport: { width: 960, height: 640 }, protocolTimeout: 90000 });
const page = await browser.newPage(); let bad = 0; const seen = new Set();
const err = (s) => { const k = s.slice(0, 140); if (!seen.has(k)) { bad++; seen.add(k); console.log('  ✗', s.slice(0, 600)); } };
page.on('pageerror', (e) => err(`${e.message}\n${(e.stack || '').split('\n').slice(1, 6).join('\n')}`));
page.on('console', (m) => { if (m.type() === 'error' && !/404|Failed to load|WebSocket|ERR_/.test(m.text())) err(m.text()); });
await page.evaluateOnNewDocument(() => { const f = window.fetch.bind(window); window.fetch = (u, ...a) => (String(u?.url ?? u).includes('peerjs.com') ? Promise.reject(new Error('offline')) : f(u, ...a)); });
await page.goto(process.env.URL ?? 'http://localhost:5173', { waitUntil: 'load', timeout: 90000 });
await page.waitForFunction(() => window.game?.scene.getScenes(true).some((s) => s.scene.key === 'TitleScene'), { timeout: 90000 });
const ev = (f, ...a) => page.evaluate(f, ...a), check = (n, ok, d = '') => { if (!ok) bad++; console.log(ok ? '  ✓' : '  ✗', n, d === '' ? '' : JSON.stringify(d)); };
await ev(async () => {
  window.IS = await import('/src/isles/IslesSave.ts'); window.R = await import('/src/isles/IslesRegistry.ts'); window.S = await import('/src/skills/Skills.ts'); window.DE = await import('/src/skills/Deeds.ts'); window.KI = await import('/src/skills/fishing/Kinds.ts'); window.C = await import('/src/isles/trades/Catch.ts');
  window.game.loop.sleep(); window.__t = performance.now(); const d0 = Date.now(), t0 = window.__t; window.__skip = 0; Date.now = () => d0 + window.__skip + (window.__t - t0);
  window.SC = (k) => window.game.scene.getScene(k); window.FK = 'IsleWorldScene'; window.F = () => SC(FK).fishing;
  window.__said = [];
});
const step = (n, draw = false) => ev((n, draw) => { const g = window.game; g.loop.callback = (draw ? g.step : g.headlessStep).bind(g); for (let i = 0; i < n; i++) { window.__t += 16; g.loop.step(window.__t); } }, n, draw);
const settle = async (n = 5) => { for (let i = 0; i < n; i++) { await new Promise((r) => setTimeout(r, 90)); await step(6); } };
const shot = async (n) => { await step(1, true); if (SHOTS) await page.screenshot({ path: `${SHOTS}/${n}.png` }); };
const go = async (key, data) => { await ev((key, data) => { const m = window.game.scene; for (const s of m.getScenes(false).filter((s) => s.sys.isActive() || s.sys.isPaused())) m.stop(s.sys.settings.key); m.start(key, data); }, key, data); await settle(); };
const active = () => ev(() => window.game.scene.getScenes(true).map((s) => s.sys.settings.key));
const key = async (k, n = 2) => { await page.keyboard.down(k); await step(n); await page.keyboard.up(k); await step(2); };
await ev(async () => { await (await import('/src/isles/IslesLoad.ts')).loadIsles(); IS.createSlot(0, 'Tester', 'fire'); IS.setActive(0); IS.setFlag('isles-prologue'); const rods = R.allRods().sort((a, b) => b.control - a.control); IS.S().rod = rods[0].id; IS.give(rods[0].id, 1); IS.S().gear && 0; for (const c of R.allAreas()) IS.setFlag(`cine-seen-${c.id}`); });
const level = (l) => ev((l) => { S.SK().xp.fishing = S.xpFor(l); }, l);
const tools = (o) => ev((o) => Object.assign(S.SK().tools, o), o);
/** Into a fishing court, and its water. */
const fish = async (court, o = {}) => {
  await ev(() => { const C = SC('IsleWorldScene'); if (C) C.crateWait = () => true; }); await go('IsleWorldScene', { area: court }); await settle(3);
  const ok = await ev((o) => { const s = SC('IsleWorldScene'), p = s.def.pois.find((x) => x.kind === 'water' && x.fishery.length); if (!p) return 'no water'; const q = p.shape; s.px = q.x + q.w / 2; s.py = q.y + q.h + 30; s.resolveCollisions(); const near = (x, y) => Math.hypot(Math.max(q.x - x, 0, x - q.x - q.w), Math.max(q.y - y, 0, y - q.y - q.h)); if (near(s.px, s.py) > 60) for (const [x, y] of [[q.x + q.w / 2, q.y - 30], [q.x - 30, q.y + q.h / 2], [q.x + q.w + 30, q.y + q.h / 2]]) { s.px = x; s.py = y; s.resolveCollisions(); if (near(s.px, s.py) <= 60) break; } const say = s.toastAll.bind(s); s.toastAll = (m) => { __said.push(...m); say(m); }; s.startFishing(p); return F().busy ? 'ok' : `refused: ${__said.slice(-1)}`; }, o);
  await step(4); return ok;
};
/** One frame-by-frame angler who knows all the rules. Runs in the page, so it is quick. `until`: a phase, or nothing for "the next time it aims again". */
const angle = (o = {}) => ev((o) => {
  const g = window.game; g.loop.callback = g.headlessStep.bind(g); const f = F(), real = f.update.bind(f); let hold = false, strike = false, sunk = null, started = false, casts = 0, reels = 0;
  f.update = (dt, s, h, c) => real(dt, strike, hold, c); const aim = f.aim.bind(f); let at = null; f.aim = () => at ?? aim(); const seen = [];
  const out = (why) => { delete f.update; delete f.aim; return { why, casts, reels, phase: f.phase, seen }; };
  for (let i = 0; i < (o.frames ?? 9000); i++) {
    strike = false; const sc = f.school;
    if (!SC(FK).sys.isActive()) return out('gone');
    if (o.until && f.phase === o.until && (o.until !== 'reel' || f.reel.t > (o.after ?? 0))) return out('there');
    if (f.phase === 'idle') return out('idle');
    if (f.phase === 'aim') {
      if (started && !o.until && casts >= (o.casts ?? 1) && (!o.reels || reels >= o.reels)) return out('done');
      hold = false; const ring = o.ring && f.shoals.list.find((r) => r.fish && !r.pale);
      if (o.ring && !ring) { /* wait for one */ } else if (ring) { at = { x: ring.x, y: ring.y }; strike = true; } else {
        const max = o.depth ?? 0.12; const want = [...sc.shades].filter((s) => !s.double && (!o.only || s.fish.id === o.only) && s.born < f.t - 0.8 && (o.deep ? s.depth > o.deep : s.depth < 0.2) && f.t > s.scared);
        for (const s of want) { for (let a = 0; a < 16 && !strike; a++) for (const d of [40, 66, 90]) { const p = sc.clampTo(s.x + Math.cos(a / 16 * 6.283) * d, s.y + Math.sin(a / 16 * 6.283) * d), q = Math.hypot(p.x - f.from.x, p.y - f.from.y); if (q > 265 || sc.inLight(p)) continue; const r = sc.has('quiet') ? 62 : 30, ds = sc.shades.map((x) => [Math.hypot(x.x - p.x, x.y - p.y), x]).sort((a, b) => a[0] - b[0]); if (ds[0][0] < r) continue; const first = ds.find((x) => Math.abs(x[1].depth - (o.deep ? s.depth : 0)) < 0.2); if (first?.[1] !== s || first[0] > 125) continue; at = p; sunk = o.deep ? s.depth : 0; strike = true; break; } if (strike) break; }
      }
      if (strike) { casts++; started = true; if (sunk) hold = true; }
    } else if (f.phase === 'cast') { hold = !!sunk; } else if (f.phase === 'sink') hold = f.depth < sunk;
    else if (f.phase === 'bite') { strike = true; hold = false; reels++; }
    else if (f.phase === 'reel') { const r = f.reel, till = r.surgeAt - r.t; let y = r.fishY + r.fishV * 0.12; hold = y > r.bandY + r.bandV * 0.25; if (r.has('surge') && till < 0.1) hold = false; if (r.has('heat') && r.heat > 0.7) hold = false; if (o.lose) hold = true; if (o.slow) { r.progress = Math.min(r.progress, 0.6); } }
    else if (f.phase === 'landed') { strike = f.t - f.catch.at > 0.5; if (strike) seen.push(f.catch.l.fish.id); }
    window.__t += 16; g.loop.step(window.__t);
  }
  return out('time');
}, o);
const SKL = () => ev(() => JSON.parse(JSON.stringify({ xp: S.SK().xp.fishing, mats: S.SK().mats, n: S.SK().n })));

if (PART === 'base') {
  check('a low angler is refused by strange water', /needs Fishing/.test(await fish('dunesea')), await ev(() => __said.slice(-1)));
  check('the plain courts are open', await fish('tidewater') === 'ok'); await step(40); await shot('base-aim');
  check('no rung, no shoals', await ev(() => F().shoals.list.length) === 0); const a = await SKL(), r = await angle({ reels: 2, casts: 2, frames: 12000 }); const b = await SKL();
  check('fish are landed', (b.n.fish ?? 0) > 0, [r, b.n]); check('oil and xp', (b.mats.oil1 ?? 0) > 0 && b.xp > a.xp, [b.xp - a.xp, b.mats]); check('the water is counted', (b.n['caught:tidewater-pools'] ?? 0) > 0);
  await angle({ until: 'reel', after: 0.8 }); await shot('base-reel'); await angle({ until: 'landed' }); await step(30); await shot('base-landed'); await step(200); check('kept by itself', await ev(() => F().phase) === 'aim'); await step(20); await shot('base-after');
  const x0 = await ev(() => SC('IsleWorldScene').px); await page.keyboard.down('d'); await step(20); await page.keyboard.up('d'); check('strolling along the bank', await ev(() => SC('IsleWorldScene').px) !== x0);
  const n0 = await ev(() => S.SK().n.fish); await angle({ until: 'landed' }); await key('Escape'); check('escape keeps the one in the hand', await ev(() => F().phase) === 'aim' && await ev(() => S.SK().n.fish) > n0); await key('Escape'); check('and then leaves', await ev(() => !F().busy));
  check('a court pond is only to look at', await ev(async () => !(await import('/src/skills/fishing/Waters.ts')).fished('hearth-pond')));
}
const WATERS = [['caldera', 'caldera-lava'], ['corona', 'corona-glasspool'], ['rimefast', 'rimefast-holes'], ['abyssal', 'abyssal-trench'], ['galeward', 'galeward-cloudbank'], ['dunesea', 'dunesea-sands'], ['dynamo', 'dynamo-race'], ['superposition', 'superposition-well'], ['umbral', 'umbral-mere'], ['web', 'web-pool'], ['card', 'card-pond'], ['remembrance', 'remembrance-lethe'], ['hush', 'hush-mere'], ['lantern', 'lantern-lake'], ['arcane', 'arcane-font'], ['confection', 'confection-syrup'], ['wildhunt', 'wildhunt-ford']];
if (PART.startsWith('waters')) {
  await level(84); await tools({ line: 1, reel: 3 }); const half = PART === 'waters' ? WATERS.slice(0, 6) : PART === 'waters2' ? WATERS.slice(6, 12) : WATERS.slice(12);
  for (const [court, water] of half) {
    const ok = await fish(court); if (ok !== 'ok') { check(court, false, ok); continue; }
    check(`${court} is its water`, await ev(() => F().fishery.id) === water, await ev(() => F().fishery.id)); await step(50); await shot(`water-${court}`);
    if (water === 'abyssal-trench') { const d = await angle({ until: 'sink', deep: 0.3 }); await step(8); await shot('water-abyssal-sink'); check('the line sinks', d.why === 'there', d); await angle({ casts: 1 }); }
    const u = await angle({ until: 'reel', after: 1.1, frames: 7000 }); await shot(`reel-${court}`); const r = await angle({ until: 'landed', frames: 9000 });
    if (r.why === 'idle' || r.why === 'gone') await settle(6); check(`${court}: one landed, or it came out fighting`, r.why === 'there' || (await active()).includes('ArenaScene'), [u, r, await ev(() => __said.slice(-3))]); 
  }
}
if (PART === 'shoals') {
  await level(5); await fish('dynamo'); check('dynamo needs 18', !await ev(() => F().busy)); await level(20); check('dynamo opens', await fish('dynamo') === 'ok'); await tools({ reel: 4, line: 5 });
  check('its chain starts at two', await ev(() => F().shoals.chain) === 2); let ok = false; for (let i = 0; i < 40 && !ok; i++) { await step(20); ok = await ev(() => F().shoals.list.some((r) => r.fish)); } check('a shoal comes', ok); await step(60); await shot('shoal');
  const r = await angle({ ring: true, casts: 3, reels: 3, frames: 7000 }); const c = await ev(() => [F().shoals?.chain, S.SK().n.chain ?? 0]); check('the chain grows', c[0] > 2 || c[1] > 0, [r, c]); await shot('shoal-chain');
}
if (PART === 'frenzy') {
  await tools({ reel: 4, line: 5 }); await level(99); await ev(() => { DE.deed('caught:lantern-lake'); S.SK().days['great-run'] = S.today(); }); await fish('dynamo'); await ev(() => { F().shoals.next = 0; }); await step(60); await ev(() => { const s = F().shoals; s.next = 0; }); await step(60); check('two rings at once', await ev(() => F().shoals.list.length) === 2); await ev(() => { const [a, b] = F().shoals.list; for (const r of [a, b]) { r.pale = false; r.fish ??= F().school.pick(); } b.x = a.x + 30; b.y = a.y; }); await step(50); await shot('shoal-cross');
  await ev(() => { const s = F().shoals; s.chain = 3; }); let u = await angle({ ring: true, until: 'reel', after: 0.5, frames: 5000 }); check('crossing: both kinds on the line', await ev(() => F().also.length) === 1, u); await shot('reel-cross'); await angle({ ring: true, until: 'landed' }); await key('e'); 
  await ev(() => { const s = F().shoals; s.chain = s.cap; s.list = s.list.slice(0, 1); s.next = 1e9; s.list[0].life = 30; }); const n0 = await ev(() => S.SK().n.fish); u = await angle({ ring: true, until: 'bite', frames: 5000 }); await step(8); await shot('frenzy'); check('frenzy: the whole ring bites', await ev(() => F().also.length) >= 4, [u, await ev(() => F().also.length)]); await angle({ until: 'landed', ring: true }); await step(14); await shot('frenzy-landed'); await key('e'); check('and is landed', await ev(() => S.SK().n.fish) - n0 >= 6, await ev(() => S.SK().n.fish) - n0);
  const w = await ev(async () => { delete S.SK().days['great-run']; S.SK().days['run-began'] = 0; const W = await import('/src/skills/fishing/Waters.ts'); return W.greatRun(); }); check('a great run somewhere', !!w, w); const courtOf = WATERS.find((x) => x[1] === w)?.[0]; if (courtOf) { await fish(courtOf); await step(40); await shot('great-run'); check('it runs', await ev(() => F().running && F().school.shades.length >= 10)); const g = await angle({ casts: 3, reels: 2, frames: 6000 }); await ev(() => { F().runEnds = F().t + 0.1; }); await step(30); check('once a day', await ev(() => S.doneToday('great-run')), g); }
}
if (PART === 'bait') {
  await level(7); await fish('confection'); await key('b'); check('bait is a lesson', /needs Fishing 8/.test(await ev(() => __said.slice(-1)[0])), await ev(() => __said.slice(-1))); await level(99);
  await ev(() => { for (const b of ['groundbait', 'sweetbait', 'nightbait', 'bloodbait', 'goldbait']) S.addMat(b, 5); }); await fish('confection'); await page.mouse.move(480, 300); await step(20); await shot('bait-strip');
  const n = await ev(() => F().school.shades.length); await key('b'); await step(50); await shot('bait-ground'); check('ground: three more', await ev(() => F().school.shades.length) >= n + 3); check('spent', await ev(() => S.matCount('groundbait')) === 4); check('three casts in Confection', await ev(() => F().school.bait.casts) === 3);
  await key('2'); await key('b'); await step(20); check('sweet: none of the plain', await ev(() => F().school.shades.filter((s) => s.fish.home !== 'any').length) >= 3); await key('3'); await key('b'); await step(30); check('night: a spirit', await ev(() => F().school.shades.some((s) => s.fish.home === 'spirit'))); await shot('bait-night'); await key('4'); await key('b'); await step(20); check('blood: the biggest', await ev(() => F().school.shades.some((s) => s.big))); await shot('bait-blood');
  await key('5'); await key('b'); const r = await angle({ until: 'landed' }); check('gold: a grade better', await ev(() => F().catch.l.grade) >= 1, r); await shot('bait-gold');
  await ev(() => { F().shoals.next = 1e9; }); await step(20); await key('e'); await step(4); await ev(() => { const p = F().aim(); F().shoals.list = [{ id: 99, x: p.x, y: p.y, r: 60, fish: null, pale: true, born: F().t, life: 30, a: 0, kept: -99, boil: false }]; }); await step(30); await shot('ghost-empty'); await key('3'); await key('b'); await step(50); check('a ghost shoal fills', await ev(() => F().school.shades.filter((s) => s.ring === 99).length) >= 3); await shot('ghost-full');
}
if (PART === 'thief') {
  await level(40); await tools({ reel: 4, line: 2 }); await fish('wildhunt'); await step(120); check('its trail is seen', await ev(() => !!F().school.lurker)); await shot('thief-trail');
  await angle({ until: 'reel' }); await ev(() => { F().reel.o.thiefAt = 0.3; }); await angle({ until: 'reel', after: 1.6, slow: true }); await shot('thief-comes');
  await ev(() => { F().reel.thief.y = F().reel.fishY; F().reel.thief.jaw = 0.99; }); await step(6); check('it takes the fish', await ev(() => F().fish.id) === 'fish-snatcher', await ev(() => S.SK().bellies)); await step(30); await shot('thief-reel');
  await ev(() => { F().reel.progress = 0.01; F().reel.bandY = 0.1; F().reel.fishY = 0.9; }); await step(20); check('lost, it keeps it', await ev(() => S.SK().bellies['wildhunt-ford']?.ate.length) === 1, await ev(() => __said.slice(-1)));
  const steal = async () => { const r = await angle({ until: 'reel' }); await ev(() => { const r = F().reel; r.o.thiefAt = 0; }); await step(3); await ev(() => { const r = F().reel; if (r.thief) { r.thief.y = r.fishY; r.thief.jaw = 0.99; } }); await step(5); return r; };
  await steal(); check('the belly fills', await ev(() => S.SK().bellies['wildhunt-ford']?.ate.length) === 2, await ev(() => F().reel?.o.belly)); await ev(() => { F().reel.progress = 0.99; F().reel.bandY = F().reel.fishY; }); await step(8); await step(40); await shot('thief-landed'); await key('e'); const s = await SKL(); check('everything in it', s.n.snatcher === 1 && s.mats.bigfin >= 1, [s.n, s.mats.bigfin, await ev(() => __said.slice(-3))]);
  await level(99); await fish('wildhunt'); await steal(); await ev(() => { F().reel.progress = 0.99; F().reel.bandY = F().reel.fishY; }); await step(10); await step(20); check('a tag is offered', await ev(() => F().mayTag), await ev(() => [F().phase, F().fish?.id])); await shot('thief-tag'); await key('r'); check('tagged', await ev(() => S.SK().bellies['wildhunt-ford']?.tag > 0)); await step(40); await shot('thief-tagged');
  await ev(() => { __skip += 45 * 60_000; }); check('it steals by itself', await ev(async () => (await import('/src/skills/fishing/Belly.ts')).bellyOf('wildhunt-ford').ate.length) >= 4);
  await ev(() => { S.markToday('old-gorger'); }); await fish('wildhunt'); await steal(); await settle(8); check('a Gorger comes out to fight', (await active()).includes('ArenaScene'), await active()); await step(60); await shot('gorger');
  if ((await active()).includes('ArenaScene')) { const pay = await ev(() => SC('ArenaScene').isles); await go('IslesResultScene', { won: true, payload: pay, isles: pay }); await settle(4); await shot('gorger-won'); check('and pays', await ev(() => S.SK().n.gorger) === 1 && await ev(() => !S.SK().bellies['wildhunt-ford']), await ev(() => [S.SK().n.gorger, S.SK().bellies])); }
}
if (PART === 'grades') {
  await level(60); await tools({ reel: 4 }); await fish('card'); const force = (g) => ev((g) => { const c = F().catch; c.l.grade = g; c.l.n = [1, 2, 3, 5, 10][g]; F().show(); }, g);
  await angle({ until: 'landed' }); await force(2); await step(25); await shot('grade-silver'); check('a wager is offered', await ev(() => F().mayBet)); await ev(() => { Math.random0 = Math.random; Math.random = () => 0.1; }); await key('f'); await ev(() => { Math.random = Math.random0; }); await step(20); await shot('grade-wager'); await step(60); check('won: gold', await ev(() => F().catch?.l.grade) === 3 && await ev(() => F().catch.l.n) >= 5, await ev(() => F().catch?.l)); await step(20); await shot('grade-gold');
  check('once only below 85', !await ev(() => F().mayBet)); const o0 = (await SKL()).mats.oil4 ?? 0; await key('e'); const s = await SKL(); check('it counts as five', (s.mats.oil4 ?? 0) - o0 >= 5 && s.n['grade:gold'] === 1, [s.mats.oil4 - o0, s.n]); check('the best is kept', await ev(() => Object.values(S.SK().grades).includes(3)));
  await level(90); await angle({ until: 'landed' }); await force(4); await step(30); await shot('grade-diamond'); await key('e');
  const r = await ev(async () => { const G = await import('/src/skills/fishing/Grades.ts'), f = R.getFish('fish-baize-bream'), n = [0, 0, 0, 0, 0]; for (let i = 0; i < 20000; i++) n[G.rollGrade(f, 1)]++; S.SK().dry['gold:fish-baize-bream'] = 59; S.SK().dry['diamond:fish-baize-bream'] = 299; return [n, G.rollGrade(f, 0), (() => { S.SK().dry['gold:fish-baize-bream'] = 59; return G.rollGrade(f, 0); })()]; }); check('certain by the 300th and the 60th', r[1] === 4 && r[2] === 3, r);
}
if (PART === 'helpers') {
  await level(70); await fish('tidewater'); await key('t'); check('no trap, no trap', /workbench/.test(await ev(() => __said.slice(-1)[0])), await ev(() => __said.slice(-1))); await tools({ trap: 2, net: 1 }); await key('t'); await step(20); await shot('trap-set'); check('set', await ev(() => 'trap:tidewater-pools' in S.SK().left)); await ev(() => { __skip += 30 * 3600_000; }); await step(4); await shot('trap-full'); await key('t'); await step(8); const s = await SKL(); check('eight hours, and no more', s.n.trap === 1 && (s.mats.oil1 ?? 0) + (s.mats.pearl ?? 0) >= 12, [await ev(() => __said.slice(-3)), s.mats]);
  await key('n'); check('web comes first', /Silk Pool first/.test(await ev(() => __said.slice(-1)[0])), await ev(() => __said.slice(-1))); check('web', await fish('web') === 'ok'); await key('n'); await step(20); await shot('net-set'); await ev(() => { __skip += 5 * 3600_000; }); await key('n'); const t = await SKL(); check('five hours of net', (t.n.fish ?? 0) >= 20, await ev(() => __said.slice(-3)));
  await ev(() => { const f = F(), s = f.school.shades; f.__a = f.aim; const c = s.find((x) => x.fish.fight <= 3); f.aim = () => ({ x: c.x, y: c.y }); }); const n0 = await ev(() => S.SK().n.fish); await key('g'); await step(14); await shot('hand-net'); check('the hand net', await ev(() => S.SK().n.fish) > n0, await ev(() => __said.slice(-2)));
  const spot = await ev(() => { const d = R.getArea('tidewater'), w = d.pois.find((x) => x.kind === 'water' && x.fishery === 'tidewater-pools').shape, at = { x: w.x + w.w / 2, y: w.y + w.h + 40 }; d.pois.push({ kind: 'trade', id: 'trap:tidewater', at }); return at; }); await go('IsleWorldScene', { area: 'tidewater', pos: { x: spot.x, y: spot.y + 24 } }); await step(30); await shot('trap-place'); check('a trap place', /trap/i.test(await ev(() => SC('IsleWorldScene').current?.label?.() ?? '')), await ev(() => SC('IsleWorldScene').current?.label?.() ?? null)); await key('e'); await settle(1); await shot('trap-menu'); await key('Escape');
}
if (PART === 'rare') {
  await level(91); await tools({ reel: 5, line: 5 }); await fish('remembrance'); await angle({ until: 'landed' }); await step(25); check('let go is offered', await ev(() => F().mayFree)); await shot('free-offer'); const [id, size] = await ev(() => [F().catch.l.fish.id, F().catch.l.size]); await key('r'); check('freed', await ev((id) => S.SK().freed[id], id) === size && await ev(() => S.SK().n.freed) === 1);
  const r = await ev((id) => { const f = F(), d = R.getFish(id); return f.weighed({ fish: d, depth: 0 }, d, 0, 1, true).size; }, id); check('half as big again', r === Math.min(Math.round(size * 1.5), (await ev((id) => R.getFish(id).size[1], id)) * 3), [size, r]);
  await level(99); await ev(() => { DE.deed('caught:arcane-font'); DE.deed('caught:lantern-lake'); S.SK().dry['legend:lantern-lake'] = 200; }); await fish('lantern'); await step(70); await step(330); check('the Legend shows itself', await ev(() => F().school.shades.some((s) => s.fish.legend))); await shot('legend-shade');
  await ev(() => { const sc = F().school; sc.shades = sc.shades.filter((x) => x.fish.legend); sc.fill = () => {}; F().shoals.next = 1e9; F().shoals.list = []; }); const u = await angle({ only: 'legend-thousandth-lantern', until: 'reel', frames: 9000 }); await ev(() => { F().reel.progress = 1.05; F().reel.bandY = F().reel.fishY; }); await step(8); await settle(8); check('and fights', (await active()).includes('ArenaScene'), [u, await active()]); await step(60); await shot('legend-fight');
  if ((await active()).includes('ArenaScene')) { const pay = await ev(() => SC('ArenaScene').isles); await go('IslesResultScene', { won: true, payload: pay, isles: pay }); await settle(4); await shot('legend-won'); check('landed for good', await ev(() => S.SK().n.legend) === 1 && await ev(() => S.SK().mats.legendscale) >= 2, await ev(() => [S.SK().n.legend, S.SK().mats])); }
  let n = 0; await fish('lantern'); n = await ev(() => { S.SK().dry = {}; S.markToday('legend:lantern-lake'); const sc = F().school; let k = 0; for (let i = 0; i < 400; i++) { sc.shades = []; sc.add(0); if (sc.shades[0].fish.home === 'spirit') k++; } return k; }); check('spirits by themselves', n > 40 && n < 110, n);
}
if (PART === 'hub') {
  await ev(() => { FK = 'HubScene'; }); await level(99); await ev(() => { for (const b of ['groundbait', 'nightbait']) S.addMat(b, 5); }); await go('HubScene'); await settle(8); for (const k of 'Tester') await key(k); await key('Enter'); await settle(2); await ev(() => { const h = SC('HubScene'); h.me.x = 1050; h.me.y = 14; }); await step(40); await ev(() => SC('HubScene').cast()); await step(60); check('the pool is fished by eye', await ev(() => F().phase) === 'aim', await ev(() => [F().phase, SC('HubScene').me])); await shot('hub-aim');
  const a = await SKL(), r = await angle({ reels: 2, casts: 2, frames: 12000 }); const b = await SKL(); check('xp and oil', b.xp > a.xp && Object.keys(b.mats).some((k) => k.startsWith('oil')), [r, b.xp - a.xp, b.mats]); await angle({ until: 'reel', after: 1 }); await shot('hub-reel'); await key('Escape'); await step(5); await key('Escape'); await step(5); check('escape leaves', await ev(() => !F().busy), await ev(() => F().phase));
}
if (PART === 'book') {
  await ev(() => localStorage.setItem('elemental_quests', JSON.stringify({ depths: { open: true, done: 9 } })));
  await level(99); await ev(() => { R.allFish().forEach((f, i) => { if (i % 5) { IS.logFish(f.id, f.size[1] - 2); S.SK().grades[f.id] = i % 5; } }); S.SK().freed['fish-perch'] = 30; });
  await go('HubScene'); const M = await ev(async () => Object.keys(await import('/src/ui/bag/Bag.ts'))); await ev(async () => { window.BK = await import('/src/ui/bag/FishBook.ts'); }); await ev(() => { const m = window.game.scene; for (const s of m.getScenes(true)) m.stop(s.sys.settings.key); m.start('QuestLogScene', { tab: 'fish', from: [] }); }); await settle(4); await ev(() => { const s = SC('QuestLogScene'); s.tab = 'fish'; s.render?.(); }); await step(5); await shot('book-1');
  for (const [i, n] of [[20, 2], [43, 3], [62, 4]]) { await ev((i) => { BK.fishBookWheel(-999); for (let k = 0; k < i; k++) BK.fishBookWheel(1); SC('QuestLogScene').render?.(); }, i); await step(4); await shot(`book-${n}`); } check('the book opens', (await active()).includes('QuestLogScene'), M.slice(0, 3));
}
if (PART === 'art') {
  await ev(async () => { const A = await import('/src/isles/art/FishArt.ts'), m = window.game.scene; for (const s of m.getScenes(true)) if (s.sys.settings.key !== 'TitleScene') m.stop(s.sys.settings.key); const s = SC('TitleScene'), g = s.add.graphics().setDepth(1e6); g.fillStyle(0x2a6a8a, 1); g.fillRect(0, 0, 960, 640); KI.LEGENDS.forEach((f, i) => A.drawFish(g, f, 90 + (i % 6) * 156, 90 + Math.floor(i / 6) * 150, 44, 1.3)); KI.SPIRITS.forEach((f, i) => A.drawFish(g, f, 70 + i * 105, 535, 34, 1.3)); KI.THIEVES.forEach((f, i) => A.drawFish(g, f, 620 + i * 120, 535, 44, 1.3)); }); await shot('art-1');
  await ev(async () => { const A = await import('/src/isles/art/FishArt.ts'), s = SC('TitleScene'), g = s.add.graphics().setDepth(1e6 + 1); g.fillStyle(0x2a6a8a, 1); g.fillRect(0, 0, 960, 640); KI.COURT_FISH.forEach((f, i) => A.drawFish(g, f, 110 + (i % 4) * 240, 90 + Math.floor(i / 4) * 150, 50, 1.3)); }); await shot('art-2');
}
// A fish that leaps out and fights: a few court fish, or (legends) every one-of-a-kind.
if (PART === 'fights' || PART === 'legends') {
  await level(99); const all = await ev((l) => R.allFish().filter((f) => !!f.legend === l && f.fight >= 2).map((f) => [f.id, f.water, f.name]), PART === 'legends');
  const pick = PART === 'legends' ? all : all.filter((_, i) => i % Math.ceil(all.length / 6) === 0); check('some to try', pick.length > 2, pick.length);
  for (const [f, w, name] of pick.filter((x) => !process.env.ONLY || x[0].match(process.env.ONLY))) {
    await go('IsleWorldScene', { area: 'caldera' }); await step(40); await ev((f, w) => SC('IsleWorldScene').trade.fishFight()(R.getFish(f), 120, w ?? 'caldera-lava'), f, w); await settle(8); await step(200);
    const b = await ev(() => { const a = SC('ArenaScene'); return { boss: a.worldBossId, hp: a.npc?.maxHp, me: a.player?.hp }; }); await step(500);
    const hurt = await ev(() => { const a = SC('ArenaScene'); return a.player?.hp; }); check(`${name} fights`, b.boss?.startsWith(`fish:${f}@`) && b.hp > 50, { ...b, after: hurt }); await shot(`fight-${f}`);
  }
  const f = pick[0][0]; const pay = await ev((f) => ({ kind: 'trade', areaId: 'caldera', pos: { x: 1738, y: 850 }, isles: null, trade: { what: 'fish', fish: f, size: 120, isle: 'fire', water: 'caldera-lava' } }), f);
  const real = await ev(() => SC('ArenaScene').isles ?? null); const p2 = real ? { ...real, trade: { ...real.trade, fish: f } } : pay, had = await ev((f) => IS.count(f), f);
  await go('IslesResultScene', { won: true, payload: p2, isles: p2 }); await settle(3); check('beaten, it is landed', await ev((f) => S.SK().n['fish:' + f] >= 1, f), had); await shot('fish-won');
  const got = () => ev((f) => S.SK().n['fish:' + f], f), one = await got(); await go('IslesResultScene', { won: false, payload: p2, isles: p2 }); await settle(3); check('lost, it is gone', await got() === one, [one, await got()]); await shot('fish-lost');
}
console.log(bad ? `${PART}: ${bad} problem(s)` : `${PART}: fine`);
await browser.close(); process.exit(bad ? 1 : 0);
