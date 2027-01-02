// Headless check of an isle's courts: the skills' places stand where you can walk to them, offer themselves, and look right.
//   URL=... LD_LIBRARY_PATH=... CHROME=... [COURTS=a,b] node .verify-courts.mjs <isle> [screenshot-dir]
import puppeteer from './node_modules/puppeteer-core/lib/puppeteer/puppeteer-core.js';
const [ISLE = 'fire', SHOTS = null] = process.argv.slice(2);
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
  window.K = await import('/src/skills/Skills.ts'); window.CO = await import('/src/skills/Courts.ts'); window.R = await import('/src/isles/IslesRegistry.ts');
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
await ev(async () => { await (await import('/src/isles/IslesLoad.ts')).loadIsles(); IS.createSlot(0, 'Tester', 'fire'); IS.setActive(0); IS.setFlag('isles-prologue'); for (const a of R.allAreas()) if (a.intro) IS.setFlag('cine-seen-' + a.id); for (const c of R.allCourts()) IS.setFlag('court-clear-' + c.id); for (const k of Object.keys(K.SK().xp)) K.SK().xp[k] = K.xpFor(70); K.SK().tools.pickaxe = 3; });
const prompt = () => ev(() => { const w = SC('IsleWorldScene'); w.step?.(0); return w.nearestInteractable?.()?.label?.() ?? null; });
const WANT = { bench: /workbench/i, board: /job board/i, dig: /go (back )?down/i, bed: /./, seeds: /./, hive: /./, quay: /./, trap: /./, bellows: /./, water: /fish|cast/i };

// Every court of the isle (and its port): each place of the skills can be walked to from where you arrive, and offers itself there. One picture of each
// place, and one looking down on them all. COURTS=a,b for some of them.
const courts = process.env.COURTS?.split(',') ?? await ev((isle) => R.allCourts().filter((c) => R.isleOf(c.area) === isle).map((c) => c.id), ISLE);
for (const id of courts) {
  const area = await ev((id) => R.getCourt(id).area, id); await go('IsleWorldScene', { area }); await step(10, true);
  const places = await ev((area) => R.getArea(area).pois.flatMap((p) => (p.kind === 'trade' ? [{ id: p.id, kind: p.id.split(':')[0], at: p.at }] : p.kind === 'water' && CO.courtSkill(R.getArea(area).id)?.water === p.fishery ? [{ id: p.fishery, kind: 'water', at: { x: p.shape.x + p.shape.w / 2, y: p.shape.y + p.shape.h / 2 }, rect: p.shape }] : [])), area);
  check(`${id}: has its places`, places.length >= 3, places.map((p) => p.id));
  const found = await ev((places) => {
    const w = SC('IsleWorldScene'), d = w.def, C = 16, cols = Math.ceil(d.w / C), rows = Math.ceil(d.h / C), free = new Uint8Array(cols * rows), ok = (x, y) => { const i = Math.floor(y / C) * cols + Math.floor(x / C); if (!free[i]) free[i] = w.blocked(x, y, 11) ? 2 : 1; return free[i] === 1; };
    const s0 = { x: w.px, y: w.py }, q = [[Math.floor(s0.x / C), Math.floor(s0.y / C)]], seen = new Set([q[0][1] * cols + q[0][0]]); for (let h = 0; h < q.length; h++) { const [cx, cy] = q[h]; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = cx + dx, y = cy + dy, k = y * cols + x; if (x < 0 || y < 0 || x >= cols || y >= rows || seen.has(k) || !ok(x * C + 8, y * C + 8)) continue; seen.add(k); q.push([x, y]); } }
    return places.map((p) => { const near = (x, y) => (p.rect ? Math.hypot(Math.max(p.rect.x - x, 0, x - p.rect.x - p.rect.w), Math.max(p.rect.y - y, 0, y - p.rect.y - p.rect.h)) : Math.hypot(x - p.at.x, y - p.at.y));
      let n = 0; const spots = q.map(([x, y]) => ({ x: x * C + 8, y: y * C + 8 })).filter((o) => { const k = near(o.x, o.y); if (k < 60) n++; return k < 60; }).sort((a, b) => near(a.x, a.y) - near(b.x, b.y) - (a.y > p.at.y ? 20 : 0) + (b.y > p.at.y ? 20 : 0)); return { ...p, n, spot: spots[0] ?? null }; });
  }, places);
  for (const p of found.filter((p) => !/^(visitor|worldbloom)$/.test(p.kind))) {
    if (!p.spot) { check(`${id}: ${p.id} can be walked to`, false); continue; }
    await ev((s) => { const w = SC('IsleWorldScene'); w.px = s.x; w.py = s.y; }, p.spot); await step(4); await step(2, true);
    const l = await prompt(); if (!(WANT[p.kind] ?? /./).test(l ?? '')) check(`${id}: ${p.id} offers itself`, false, [l, p.spot]);
    if (!/^(bed|hive)$/.test(p.kind) || /:0$/.test(p.id)) await shot(`court-${id}-${p.kind}`);
  }
}
console.log(bad ? `${bad} wrong` : 'ok'); await browser.close(); process.exit(bad ? 1 : 0);
