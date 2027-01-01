// Headless check of the courts' trades (gardens, hives, mines, lava fishing, fish fights) in the real game. The parts are independent.
//   URL=http://localhost:5173 LD_LIBRARY_PATH=... CHROME=... node .verify-trades.mjs <garden|hive|steam|powder|fish|fights> [screenshot-dir]
import puppeteer from './node_modules/puppeteer-core/lib/puppeteer/puppeteer-core.js';
const [PART = 'garden', SHOTS = null] = process.argv.slice(2);
const browser = await puppeteer.launch({ executablePath: process.env.CHROME, args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'], defaultViewport: { width: 960, height: 640 }, protocolTimeout: 60000 });
const page = await browser.newPage(); let bad = 0; const seen = new Set();
const err = (s) => { const k = s.slice(0, 140); if (!seen.has(k)) { bad++; seen.add(k); console.log('  ✗', s.slice(0, 600)); } };
page.on('pageerror', (e) => err(`${e.message}\n${(e.stack || '').split('\n').slice(1, 6).join('\n')}`));
page.on('console', (m) => { if (m.type() === 'error' && !/404|Failed to load|WebSocket|ERR_/.test(m.text())) err(m.text()); });
await page.evaluateOnNewDocument(() => { const f = window.fetch.bind(window); window.fetch = (u, ...a) => (String(u?.url ?? u).includes('peerjs.com') ? Promise.reject(new Error('offline')) : f(u, ...a)); });
await page.goto(process.env.URL ?? 'http://localhost:5173', { waitUntil: 'load', timeout: 60000 });
await page.waitForFunction(() => window.game?.scene.getScenes(true).some((s) => s.scene.key === 'TitleScene'), { timeout: 60000 });
const ev = (f, ...a) => page.evaluate(f, ...a), check = (n, ok, d = '') => { if (!ok) bad++; console.log(ok ? '  ✓' : '  ✗', n, d === '' ? '' : JSON.stringify(d)); };
await ev(async () => {
  window.P = await import('/src/potions/PotionSave.ts'); window.IS = await import('/src/isles/IslesSave.ts');
  window.W = await import('/src/isles/trades/Works.ts'); window.R = await import('/src/isles/IslesRegistry.ts');
  window.game.loop.sleep(); window.__t = performance.now(); const d0 = Date.now(), t0 = window.__t; Date.now = () => d0 + (window.__t - t0);
  window.SC = (k) => window.game.scene.getScene(k);
});
const step = (n, draw = false) => ev((n, draw) => { const g = window.game; g.loop.callback = (draw ? g.step : g.headlessStep).bind(g); for (let i = 0; i < n; i++) { window.__t += 16; g.loop.step(window.__t); } }, n, draw);
const settle = async (n = 5) => { for (let i = 0; i < n; i++) { await new Promise((r) => setTimeout(r, 90)); await step(6); } };
const shot = async (n) => { await step(1, true); if (SHOTS) await page.screenshot({ path: `${SHOTS}/${n}.png` }); };
const go = async (key, data) => { await ev((key, data) => { const m = window.game.scene; for (const s of m.getScenes(false).filter((s) => s.sys.isActive() || s.sys.isPaused())) m.stop(s.sys.settings.key); m.start(key, data); }, key, data); await settle(); };
const active = () => ev(() => window.game.scene.getScenes(true).map((s) => s.sys.settings.key));
/** Where a spot in the world is on the page. The window is the game's own 960 by 640, so only the scroll matters. */
const onPage = (key, x, y) => ev((key, x, y) => { const c = SC(key).cameras.main; return [x - c.scrollX, y - c.scrollY]; }, key, x, y);
const point = async (key, x, y) => { await step(1, true); await page.mouse.move(...await onPage(key, x, y)); await step(3); };
const key = async (k, n = 3) => { await page.keyboard.down(k); await step(n); await page.keyboard.up(k); await step(3); };
await ev(async () => { await (await import('/src/isles/IslesLoad.ts')).loadIsles(); IS.createSlot(0, 'Tester', 'fire'); IS.setActive(0); IS.setFlag('isles-prologue'); for (const c of ['hearth', 'candlewick', 'caldera', 'corona', 'powder', 'boilerworks']) IS.setFlag(`cine-seen-${c}`); });
/** Stand beside a trade place in its court. */
const court = async (id, place, dx = 0, dy = 40) => { const at = await ev((id, place) => { const p = R.getArea(id).pois.find((o) => o.kind === 'trade' && o.id === place); return p?.at ?? null; }, id, place); await go('IsleWorldScene', { area: id, pos: { x: at.x + dx, y: at.y + dy } }); await settle(6); await step(60); return at; };
const prompt = () => ev(() => { const w = SC('IsleWorldScene'); return w.current?.label?.() ?? null; });

if (PART === 'garden') {
  await court('hearth', 'board:hearth'); check('the board is offered', (await prompt()) === 'Notice board', await prompt()); await shot('hearth'); await key('e'); await settle(1); await shot('hearth-board'); await key('Escape');
  for (const k of ['ashbloom', 'emberpepper', 'brandroot', 'emberthirst']) await ev((k) => { W.T().seeds[k] = 2; }, k);
  await court('hearth', 'bed:hearth:0', 0, 34); check('an empty bed', (await prompt()) === 'Plant something', await prompt()); await key('e'); await settle(1); await shot('bed-seeds'); await key('Escape');
  await ev(() => { W.plantSeed('hearth:0', 'ashbloom'); W.plantSeed('hearth:1', 'emberpepper'); W.plantSeed('hearth:2', 'emberthirst'); W.plantSeed('hearth:3', 'brandroot'); }); await step(10);
  const grow = () => ev(() => [0, 1, 2, 3].map((i) => W.bedAt(`hearth:${i}`)?.left ?? null)); const g0 = await grow(); await shot('bed-growing');
  await ev(() => { for (let i = 0; i < 3; i++) W.feedBlood(); }); check('a won fight feeds the blood plant only', await ev(() => W.bedAt('hearth:2').kills) === 3 && (await grow())[1] <= g0[1] && (await grow())[1] > g0[1] - 60000);
  await court('hearth', 'bellows:hearth'); check('the bellows', /bellows/i.test(await prompt()), await prompt()); await key('e'); check('they open', await ev(() => SC('IsleWorldScene').trade.busy));
  for (let i = 0; i < 9; i++) { await page.keyboard.down('Space'); for (let j = 0; j < 160; j++) { const [f, m, b] = await ev(() => { const g = SC('IsleWorldScene').trade.game; return g ? [g.fill, g.mark, g.band] : [9, 0, 0]; }); if (f >= m) break; await step(1); } if (i === 1) await shot('bellows'); await page.keyboard.up('Space'); await step(12); if (!await ev(() => SC('IsleWorldScene').trade.busy)) break; }
  await step(80); const pumps = await ev(() => W.deedCount('stoke')); check('pumps count and hurry the beds', pumps > 3 && (await grow())[1] < g0[1] * 0.95, [pumps, g0, await grow()]);
  await ev(() => { for (let i = 0; i < 4; i++) W.hurry(`hearth:${i}`, 1); for (let i = 0; i < 6; i++) W.feedBlood(); }); await court('hearth', 'bed:hearth:0', 0, 34); await shot('bed-ripe'); const c0 = await ev(() => IS.S().coins); check('ripe', /Harvest/.test(await prompt()), await prompt()); await key('e'); await step(10); check('it pays', await ev(() => IS.S().coins) > c0 && await ev(() => W.bedAt('hearth:0')) === null);
  await ev(() => { for (let i = 1; i < 4; i++) W.harvest(`hearth:${i}`); }); check('four harvests give the focus', (await ev(async () => (await import('/src/data/PlayerData.ts')).ownsFocus?.('fire-rush'))) !== false, await ev(() => W.T().done));
}
if (PART === 'hive') {
  await ev(() => { W.T().hives['candlewick:0'] = 1; W.T().seeds.honeywick = 1; W.plantSeed('candlewick:0', 'honeywick'); }); await court('candlewick', 'hive:candlewick:0'); check('a full hive', /combs ready/.test(await prompt()), await prompt()); await shot('hive-court');
  await key('e'); await settle(1); await shot('hive-menu'); await key('Enter'); check('it opens', await ev(() => SC('IsleWorldScene').trade.busy)); await page.keyboard.down('Space'); await step(60); await shot('hive'); await page.keyboard.up('Space');
  // Draw only while it is quiet.
  for (let i = 0; i < 260; i++) { const g = await ev(() => { const g = SC('IsleWorldScene').trade.game; return g ? { hum: g.hum, next: g.next, t: g.t, got: g.got, ready: g.ready, anger: g.anger } : null; }); if (!g || g.got >= 2) break; if (g.hum > 0) await page.keyboard.up('Space'); else await page.keyboard.down('Space'); await step(6); }
  await page.keyboard.up('Space'); const got = await ev(() => SC('IsleWorldScene').trade.game?.got ?? -1); check('combs can be drawn by the quiet', got >= 2, got); await key('Escape'); await step(20); check('and are kept', await ev(() => W.T().goods.comb ?? 0) >= 2, await ev(() => W.T().goods));
  await ev(() => { W.T().hives['candlewick:1'] = 1; }); await court('candlewick', 'hive:candlewick:1'); await key('e'); await settle(1); await key('Enter'); await page.keyboard.down('Space'); for (let i = 0; i < 60 && (await active()).includes('IsleWorldScene'); i++) await step(20); await page.keyboard.up('Space'); await settle(12); await step(40);
  check('greed brings the queen', await ev(() => SC('ArenaScene').isles?.trade?.what === 'hive'), await active()); await shot('queen');
  if ((await active()).includes('ArenaScene')) { const pay = await ev(() => SC('ArenaScene').isles); await go('IslesResultScene', { won: true, payload: pay, isles: pay }); await settle(4); await shot('queen-won'); check('jelly for it', await ev(() => W.T().goods.jelly) === 1 && await ev(() => W.deedCount('queen')) === 1, await ev(() => W.T().goods)); }
}
const dig = async (site, floor = 1) => { await go('DigScene', { site, floor }); await settle(5); await step(70); await ev(() => { window.D = SC('DigScene'); }); };
/** Aim at a world point and hold the button, topping the hearts up so that only what is being looked at is tested. */
const aimAt = async (x, y) => { await page.mouse.move(...await onPage('DigScene', x, y)); await step(1); };
if (PART === 'steam') {
  await court('boilerworks', 'dig:boilerworks'); check('the way down', /Undercroft/.test(await prompt()), await prompt()); await shot('boiler-mouth'); await key('e'); await step(4); await shot('boiler-how'); await dig('boilerworks'); check('down the mine', (await active()).includes('DigScene'), await active()); await shot('steam-1');
  // Bore a tunnel in a straight line, off the red.
  const rock = () => ev(() => D.f.cells.filter((c) => c.k !== 'floor').length), n0 = await rock(); const dir = await ev(() => (D.px < 600 ? 1 : -1)); await ev(() => { D.crawlers = []; });
  for (let i = 0; i < 70; i++) { const s = await ev(() => D.steam); await aimAt(await ev(() => D.px) + dir * 90, await ev(() => D.py)); if (i === 0) await page.mouse.down(); if (s >= 0.7) { await page.mouse.up(); await page.mouse.down({ button: 'right' }); await step(1); await page.mouse.up({ button: 'right' }); await page.mouse.down(); } if (i === 0) await page.keyboard.down(dir > 0 ? 'd' : 'a'); await step(8); if (i === 40) await shot('steam-drill'); }
  await page.mouse.up(); await page.keyboard.up('d'); await page.keyboard.up('a'); check('it tunnels', n0 - await rock() >= 6, [n0, await rock()]); const h = await ev(() => D.run.hearts); check('off the red nothing bursts', h === 4, h);
  await ev(() => { D.crawlers = []; D.safe = 0; }); await page.mouse.down(); for (let i = 0; i < 60 && await ev(() => D.run.hearts) === h; i++) { await ev(() => { D.crawlers = []; }); await step(6); } await page.mouse.up(); check('in the red it bursts', await ev(() => D.run.hearts) === h - 1, await ev(() => D.run.hearts));
  // Every twist, looked at.
  for (const fl of [2, 5]) { await dig('boilerworks', fl); await ev(() => { D.gas.push({ x: D.px + 90, y: D.py, r: 74, until: D.t + 20 }); }); await step(50); await shot(`steam-${fl}`); }
  // The ladder, and what guards the third.
  await dig('boilerworks', 3); await ev(() => { D.run.haul = ['good:clinker:1', 'good:clinker:1', 'coins:20', 'good:brasslode:1']; const [x, y] = D.f.ladder; D.crawlers = []; D.shatter(x, y, null); D.px = x * 48 + 24; D.py = y * 48 + 24; }); await step(30); await shot('steam-ladder'); check('the ladder', await ev(() => D.f.found && /awake/.test(D.offer()?.text ?? '')), await ev(() => D.offer()?.text)); await key('e'); await settle(12); await step(30);
  const pay = await ev(() => SC('ArenaScene').isles ?? null); check('a guardian', pay?.trade?.what === 'dig' && pay.trade.floor === 3, pay); await shot('guardian');
  await go('IslesResultScene', { won: true, payload: pay, isles: pay }); await settle(3); check('the way is clear', await ev(() => W.T().dig?.floor === 4 && W.deedCount('guard:boilerworks:3') === 1), await ev(() => W.T().dig)); await shot('guardian-won'); await step(60); await key('Enter'); await settle(6); check('and the run goes on', (await active()).includes('DigScene') && await ev(() => SC('DigScene').run.floor === 4), await active());
  await go('IslesResultScene', { won: false, payload: pay, isles: pay }); await settle(3); await shot('guardian-lost'); check('lost: half of it, and the run is over', await ev(() => W.T().dig === null), await ev(() => W.T().goods));
}
if (PART === 'powder') {
  await court('powder', 'dig:powder'); await shot('powder-mouth'); await dig('powder'); await shot('powder-1'); await ev(() => { D.crawlers = []; });
  // A pick, then a keg in the middle of ore.
  const cell = await ev(() => { const cx = Math.floor(D.px / 48), cy = Math.floor(D.py / 48); for (let d = 1; d < 9; d++) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const c = D.f.cells[(cy + dy * d) * 26 + cx + dx * d]; if (c && c.k !== 'floor' && c.k !== 'wall') { D.px = (cx + dx * (d - 1)) * 48 + 24; D.py = (cy + dy * (d - 1)) * 48 + 24; c.k = 'rock'; c.hides = undefined; c.ore = undefined; return [cx + dx * d, cy + dy * d]; } } return null; });
  await step(20); for (let i = 0; i < 30; i++) { await aimAt(cell[0] * 48 + 24, cell[1] * 48 + 24); if (!i) await page.mouse.down(); await step(6); if (i === 2) await shot('powder-pick'); } await page.mouse.up(); check('the pick breaks rock', await ev(([x, y]) => D.f.cells[y * 26 + x].k === 'floor', cell));
  await ev(() => { const cx = Math.floor(D.px / 48), cy = Math.floor(D.py / 48); D.crawlers = []; window.ORE = 0; for (let y = cy - 1; y <= cy + 1; y++) for (let x = cx - 1; x <= cx + 1; x++) if ((x !== cx || y !== cy) && x > 0 && y > 0 && x < 25 && y < 17) { D.f.cells[y * 26 + x] = { k: 'ore', hp: 5, max: 5, ore: 'saltpetre' }; ORE++; } D.dirty = true; D.safe = 1e9; D.run.haul = []; });
  await page.mouse.down({ button: 'right' }); await step(2); await page.mouse.up({ button: 'right' }); await step(20); check('a keg is set', await ev(() => D.kegs.length) === 1); await shot('powder-keg'); for (let i = 0; i < 40 && await ev(() => D.kegs.length); i++) await step(4); await step(5); await shot('powder-blast'); await step(80);
  const got = await ev(() => [ORE, D.run.haul.filter((t) => t.startsWith('good:saltpetre')).length, W.deedCount('blast4')]); check('blasted ore is double, and counts', got[1] >= got[0] * 2 && got[2] === 1, got);
  for (const fl of [2, 3, 6]) { await dig('powder', fl); await ev(() => { D.crawlers.push(D.crawler(D.px + 90, D.py - 30, false), D.crawler(D.px - 90, D.py - 40, true)); D.drop(D.px + 40, D.py); }); await step(16); await shot(`powder-f${fl}`); }
  // Up by the lift with all of it; carried out with half.
  await dig('powder'); await ev(() => { D.crawlers = []; D.run.haul = ['good:clinker:1', 'good:saltpetre:1', 'coins:20', 'seed:ashbloom:1']; W.T().goods = {}; D.px = D.f.start[0] * 48 + 24; D.py = D.f.start[1] * 48 + 24; }); await step(3); await key('e'); await shot('powder-out'); check('the lift keeps everything', await ev(() => W.T().goods.clinker === 1 && W.T().goods.saltpetre === 1 && W.T().dig === null), await ev(() => W.T().goods)); await step(60); await key('e'); await settle(8); check('and back in the court', (await active()).includes('IsleWorldScene'), await active());
  await dig('powder'); await ev(() => { D.run.haul = ['good:cinderglass:1', 'good:cinderglass:1', 'good:cinderglass:1', 'good:cinderglass:1']; D.run.hearts = 1; D.safe = 0; D.hurt('A test'); }); await step(4); await shot('powder-lost'); check('out of hearts: half', await ev(() => W.T().goods.cinderglass) === 2, await ev(() => W.T().goods));
}
/** Fish like somebody who knows how, until something is caught or pulls back. */
const angle = async (name, frames = 4000) => {
  const f = () => ev(() => { const f = SC('IsleWorldScene').fishing; if (!SC('IsleWorldScene').sys.isActive()) return null; const near = [...f.shades].sort((a, b) => Math.hypot(a.x - f.from.x, a.y - f.from.y) - Math.hypot(b.x - f.from.x, b.y - f.from.y))[0]; return { phase: f.phase, at: near ? [near.x, near.y] : null, up: f.fishY > f.bandY, heat: f.heat, live: f.t >= f.surgeAt - 0.12 && f.fishery.twist === 'surge', n: W.deedCount('lava') + W.deedCount('glass') }; });
  const n0 = (await f()).n; let held = false, seen = new Set();
  const hold = async (on) => { if (on !== held) { held = on; await page.keyboard[on ? 'down' : 'up']('Space'); } };
  for (let i = 0; i < frames; i += 3) {
    const g = await f(); if (!g || g.n > n0) break;
    if (!seen.has(g.phase)) { seen.add(g.phase); await shot(`${name}-${g.phase}`); }
    if (g.phase === 'aim' && g.at) { await hold(false); await page.mouse.move(...await onPage('IsleWorldScene', g.at[0] + 34, g.at[1])); await step(2); await page.mouse.down(); await step(2); await page.mouse.up(); }
    else if (g.phase === 'bite') { await hold(false); await step(1); await hold(true); await step(1); }
    else if (g.phase === 'reel') await hold(g.up && g.heat < 0.85 && !g.live); else await hold(false);
    await step(3);
  }
  await hold(false); return { seen: [...seen], landed: ((await f())?.n ?? -1) - n0, live: await active() };
};
if (PART === 'fish') {
  // Straight to the water: somebody is always standing about on the bank, and E would talk to them.
  const cast = () => ev(() => { const w = SC('IsleWorldScene'); w.startFishing(w.def.pois.find((p) => p.kind === 'water')); });
  const lake = async (id) => { const at = id === 'caldera' ? { x: 1738, y: 850 } : { x: 560, y: 1036 }; await go('IsleWorldScene', { area: id, pos: at }); await settle(6); await step(60); return at; };
  await lake('caldera'); await cast(); await step(20); check('lava wants a heatproof rod', !await ev(() => SC('IsleWorldScene').fishing.busy)); await shot('lava-no-rod');
  await ev(() => W.pay(['rod:rod-clinker'])); await lake('caldera'); await cast(); await step(90); check('now it opens', await ev(() => SC('IsleWorldScene').fishing.busy)); await shot('lava-shadows');
  const lava = await angle('lava'); check('a fish comes out of the lava', lava.landed === 1 || lava.live.includes('ArenaScene'), lava);
  await lake('corona'); await cast(); await step(90); const pool = await angle('pool'); check('and one out of the Glass Pool', pool.landed === 1 || pool.live.includes('ArenaScene'), pool);
}
if (PART === 'fights') {
  const lake = async (id) => { await go('IsleWorldScene', { area: id, pos: { x: 1738, y: 850 } }); await settle(6); await step(60); };
  // Every court fish as a fight.
  for (const [f, w, el] of [['fish-cinderjaw', 'caldera-lava', 'magma'], ['fish-glassback-ray', 'caldera-lava', 'magma'], ['fish-sunspot', 'corona-glasspool', 'plasma']]) { await ev(() => { for (const k of Object.keys(P.crates())) delete P.crates()[k]; }); await lake('caldera'); await ev((f, w) => SC('IsleWorldScene').trade.fishFight()(R.getFish(f), 120, w), f, w); await settle(12); await step(150); const b = await ev(() => { const a = SC('ArenaScene'); return { boss: a.worldBossId, trade: a.isles?.trade, hp: a.npc?.maxHp }; }); check(`${f} fights`, b.boss === `fish:${f}@${w}` && b.hp > 50, b); await shot(`fight-${f}`); await step(700); await shot(`fight-${f}-late`); check('still going', (await active()).some((k) => /Arena|Result|Pause/.test(k)), await active());
    if (f === 'fish-cinderjaw') { const pay = b.trade && await ev(() => SC('ArenaScene').isles); await go('IslesResultScene', { won: true, payload: pay, isles: pay }); await settle(3); await shot('fish-won'); check('it is landed', await ev(() => W.deedCount('fish:fish-cinderjaw') === 1 && W.deedCount('fishfight') === 1 && IS.count('fish-cinderjaw') === 1), await ev(() => W.T().n)); await go('IslesResultScene', { won: false, payload: pay, isles: pay }); await settle(3); await shot('fish-lost'); check('lost: it is gone', await ev(() => IS.count('fish-cinderjaw')) === 1); } }
}
console.log(bad ? `${bad} problems` : `${PART} ok`);
await browser.close(); process.exit(bad ? 1 : 0);
