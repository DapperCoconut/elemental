// Headless check of the focus mixes in the real game, on a plain (not cheat) save. Parts are independent: run them side by side.
//   LD_LIBRARY_PATH=... CHROME=... node .verify-focus-labs.mjs <lab|disgraced|panels> [screenshot-dir]
import puppeteer from './node_modules/puppeteer-core/lib/puppeteer/puppeteer-core.js';
const [PART = 'lab', SHOTS = null] = process.argv.slice(2);
const browser = await puppeteer.launch({ executablePath: process.env.CHROME, args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'], defaultViewport: { width: 960, height: 640 }, protocolTimeout: 60000 });
const page = await browser.newPage(); await page.evaluateOnNewDocument(() => performance.setResourceTimingBufferSize(5000)); let bad = 0; const seen = new Set();
const err = (s) => { bad++; const k = s.slice(0, 140); if (!seen.has(k)) { seen.add(k); console.log('  ✗', s.slice(0, 700)); } };
page.on('pageerror', (e) => err(`${e.message}\n${(e.stack || '').split('\n').slice(1, 7).join('\n')}`));
page.on('console', (m) => { if (m.type() === 'error' && !/404|Failed to load|WebSocket|ERR_/.test(m.text())) err(m.text()); });
await page.goto(process.env.URL ?? 'http://localhost:5173', { waitUntil: 'load', timeout: 60000 });
await page.waitForFunction(() => window.game?.scene.getScenes(true).some((s) => s.scene.key === 'TitleScene'), { timeout: 60000 });
const ev = (f, ...a) => page.evaluate(f, ...a), check = (n, ok, d = '') => { if (!ok) bad++; console.log(ok ? '  ✓' : '  ✗', n, d === '' ? '' : JSON.stringify(d)); };
await ev(async () => {
  const live = (p) => import(/* @vite-ignore */ performance.getEntriesByType('resource').map((e) => e.name).filter((n) => n.includes(p)).pop());
  window.PD = await live('/src/data/PlayerData.ts'); window.FR = await live('/src/data/FocusRecipes.ts');
  window.game.loop.sleep(); window.__t = performance.now(); const d0 = Date.now(), t0 = window.__t; Date.now = () => d0 + (window.__t - t0);
});
const step = (n, draw = false) => ev((n, draw) => { const g = window.game; g.loop.callback = (draw ? g.step : g.headlessStep).bind(g); for (let i = 0; i < n; i++) { window.__t += 16; g.loop.step(window.__t); } }, n, draw);
const go = async (key, data, n = 10) => { await ev((key, data) => { const m = window.game.scene; for (const s of m.getScenes(true)) m.stop(s.sys.settings.key); m.start(key, data); }, key, data); await step(n); };
const shot = async (n) => { if (SHOTS) { await step(2, true); await new Promise((r) => setTimeout(r, 320)); await page.screenshot({ path: `${SHOTS}/${n}.png` }); } };
/** Give the save both halves of the lab: every Lab-made element, the abstracts and nuclei. */
await ev(async () => {
  for (const id of FR.LAB_MADE_IDS) PD.unlockElement(id);
  const k = Object.keys(localStorage).find((x) => x.includes('elemental_save')), s = JSON.parse(localStorage.getItem(k));
  s.gauntletsCompleted = ['fire', 'water', 'life', 'air', 'earth']; s.nuclei = 5; s.divineNuclei = 5; s.kingDefeated = true; localStorage.setItem(k, JSON.stringify(s));
});
const S = (key) => ev((key) => { const s = window.game.scene.getScene(key), t = s.children.list.filter((o) => o.type === 'Text').map((o) => o.text); return { poured: s.bench?.poured, busy: s.bench?.busy, vials: s.bench?.vials.map((v) => v.el.id), text: t.join('|'), n: PD.getNuclei(), d: PD.getDivineNuclei() }; }, key);
const pour = async (key, id) => { await ev((key, id) => window.game.scene.getScene(key).bench.pourId(id), key, id); await step(90); };
const reveal = async (key, id) => { for (let i = 0; i < 6 && !(await S(key)).vials.includes(id); i++) { await ev((key) => { const s = window.game.scene.getScene(key); s.__shelf.turn(1); }, key); await step(3); } };
/** The scenes keep no handle on the shelf; the class is caught as it fills. */
await ev(async () => { const V = await import(performance.getEntriesByType('resource').map((e) => e.name).filter((n) => n.includes('/src/ui/VialShelf.ts')).pop()), f = V.VialShelf.prototype.fill; V.VialShelf.prototype.fill = function () { this.title.scene.__shelf = this; return f.call(this); }; });

if (PART === 'lab') {
  const K = 'LabScene', combine = () => ev(() => window.game.scene.getScene('LabScene').combine());
  await go(K, {}, 60); await step(240); await shot('lab-abstract'); await reveal(K, 'ice'); await shot('lab-made');
  let ok = true; for (let i = 0; i < 5; i++) { await ev(() => window.game.scene.getScene('LabScene').__shelf.turn(1)); await step(2); const v = (await S(K)).vials; ok &&= v.length === 10 && new Set(v).size === 10; }
  check('every page swaps five vials for five', ok);
  await reveal(K, 'ice'); await pour(K, 'ice'); await pour(K, 'air'); check('two in', (await S(K)).poured.length === 2, (await S(K)).poured);
  await combine(); await step(130); const id = await ev(() => FR.findFocusMix('lab', 'air', 'ice').id); let s = await S(K);
  check('Ice + Air makes its focus', await ev((id) => PD.isFocusUnlocked(id), id), id); check('for one nucleus', s.n === 4, s.n); check('says it waits for Snow', s.text.includes('once you unlock Snow')); await shot('lab-card');
  await ev(() => window.game.scene.getScene('LabScene').resetBench()); await go(K, {}, 60);
  await reveal(K, 'ice'); await pour(K, 'ice'); await pour(K, 'air'); await combine(); await step(100); check('a second time costs nothing', (await S(K)).n === 4);
  await go(K, {}, 60); await reveal(K, 'ice'); await pour(K, 'ice'); await pour(K, 'shadow'); await reveal(K, 'light'); await pour(K, 'light'); check('refuses Lab-made and abstracts beside it', (await S(K)).poured.length === 1, (await S(K)).poured);
  await go(K, {}, 60); await pour(K, 'fire'); await pour(K, 'water'); { const o = await ev(() => { const o = window.game.scene.getScene('LabScene').evaluate(); return [o.kind, o.say]; }); check('Fire + Water is still Oil', (await S(K)).n === 4 && o[1].includes('→ Oil'), o); }
  await go(K, {}, 60); await pour(K, 'fire'); await pour(K, 'light'); await combine(); await step(130); check('base + abstract still wastes one', (await S(K)).n === 3, (await S(K)).n);
}
if (PART === 'disgraced') {
  const K = 'DisgracedLabScene', forge = () => ev(() => window.game.scene.getScene('DisgracedLabScene').attemptUnstableForge());
  await go(K, {}, 60); await step(240); await shot('dis-open'); await pour(K, 'light'); await reveal(K, 'growth'); await pour(K, 'growth'); let s = await S(K);
  check('abstract first, then Lab-made', s.poured.length === 2 && s.text.includes('BLOOM FOCUS'), s.poured); await shot('dis-mix');
  await pour(K, 'fire'); check('no third vial', (await S(K)).poured.length === 2);
  await forge(); await step(130); s = await S(K); check('unlocked for one Divine Nucleus', s.d === 4 && await ev(() => PD.isFocusUnlocked('life-bloom')), s.d); await shot('dis-card');
  await go(K, {}, 60); await reveal(K, 'growth'); await pour(K, 'growth'); await pour(K, 'fire'); check('refuses a base beside Lab-made', (await S(K)).poured.length === 1);
  await go(K, {}, 60); await reveal(K, 'light'); await pour(K, 'fire'); await pour(K, 'water'); await pour(K, 'light'); await forge(); await step(130);
  check('unstable forging still works', await ev(() => PD.getPendingUnstable()?.result) === 'radiation' && (await S(K)).d === 3, await ev(() => PD.getPendingUnstable()));
}
if (PART === 'panels') {
  check('nothing usable to begin with', await ev(() => { PD.equipFocus('fire', 'fire-burn'); return PD.getUsableFocuses('fire').length === 0 && PD.getEquippedFocus('fire') === null; }));
  await ev(() => PD.unlockFocus('fire-burn')); check('unlocked, it can be used', await ev(() => PD.getUsableFocuses('fire').length === 1 && PD.getEquippedFocus('fire') === 'fire-burn'));
  await go('MenuScene', {}, 60);
  await ev(() => { const s = window.game.scene.getScene('MenuScene'), p = Object.values(s).find((v) => v && typeof v.showElementInfo === 'function'); p.infoTab = 'focus'; p.showElementInfo('fire', 960, 640, 480); }); await step(20);
  const t = (await S('MenuScene')).text; check('the tab shows all three', ['Burn', 'Destruction', 'Rush'].every((n) => t.includes(n)), t.slice(-300)); check('with their sources', t.includes('Disgraced: Plasma') && t.includes('not in the labs')); await shot('panel-info');
  await go('ArenaScene', { elementId: 'fire', enemyElementId: 'water', difficulty: 1, playerFocus: await ev(() => PD.getEquippedFocus('fire')) }, 40);
  check('it works in a fight', await ev(() => Object.values(window.game.scene.getScene('ArenaScene')).some((k) => k?.constructor?.name === 'FocusKit' && k.has?.('player', 'fire-burn'))));
}
await browser.close(); console.log(bad ? `${bad} problems` : 'all good'); process.exit(bad ? 1 : 0);
