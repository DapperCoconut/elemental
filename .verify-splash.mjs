// Headless check of splash potions in the real game. The parts are independent: run them side by side.
//   URL=http://localhost:5173 LD_LIBRARY_PATH=... CHROME=... node .verify-splash.mjs <mine|isle> [screenshot-dir]
import puppeteer from './node_modules/puppeteer-core/lib/puppeteer/puppeteer-core.js';
const [PART = 'mine', SHOTS = null] = process.argv.slice(2);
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
  window.P = await import('/src/potions/PotionSave.ts'); window.IS = await import('/src/isles/IslesSave.ts'); window.Hub = (await import('/src/hub/HubNet.ts')).Hub;
  window.HS = await import('/src/hub/HubSave.ts'); window.HD = await import('/src/hub/HubDuel.ts'); window.GEMS = (await import('/src/hub/HubMine.ts')).GEMS;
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
/** Find a line of text on a scene and press it, as a player would. */
const press = async (key, re) => {
  await step(1, true);
  const at = await ev((key, re) => { const all = []; const walk = (l, dx, dy) => l.forEach((o) => { if (o.list) walk(o.list, dx + o.x, dy + o.y); else if (o.text && new RegExp(re).test(o.text)) all.push([dx + o.x + (0.5 - o.originX) * o.width, dy + o.y + (0.5 - o.originY) * o.height]); }); walk(SC(key).children.list, 0, 0); return all[0] ?? null; }, key, re);
  if (!at) return false;
  await page.mouse.move(...await onPage(key, ...at)); await step(2); await page.mouse.down(); await step(2); await page.mouse.up(); await step(4); return true;
};
/** The real way in: TAB, the potion's tile, HOLD OUT. */
const holdOut = async (key, tile, name) => { await page.keyboard.press('Tab'); await settle(2); check('TAB opens the bag', (await active()).includes('QuestLogScene'), await active()); await step(1, true); if (!await ev(() => SC('QuestLogScene').children.list.some((o) => o.list?.some((t) => t.text === 'HOLD OUT')))) await press('QuestLogScene', tile); if (name) await shot(name); const ok = await press('QuestLogScene', '^HOLD OUT$'); await settle(2); return ok && await ev((k) => SC(k).splashHand.held, key); };

if (PART === 'mine') {
  await ev(() => { HS.setHubName('Tester'); P.givePotion('blast:b', 3); P.givePotion('blast:x', 2); P.givePotion('weaken:b'); });
  await go('HubScene', {}); await ev(() => HD.enterMine(SC('HubScene'))); await settle(8); check('down the mine', (await active()).includes('ArenaScene'), await active());
  // No mimics or regulars in the way of the numbers.
  await ev(() => { window.M = SC('ArenaScene').hubKit.mine; Hub.gems.forEach((g, i) => { if (GEMS[i].kind !== 'elder') { delete g.m; g.hp = GEMS[i].hp; g.by = {}; } }); });
  check('held out from the bag', await holdOut('ArenaScene', '^Splash Blast', 'mine-bag') === 'blast:b'); const n0 = await ev(() => P.countOf('blast:b'));
  await ev(() => SC('ArenaScene').player.body.reset(560, 380)); await step(2);
  check('open floor is refused', await ev(() => M.splash.host.waste('blast:b', 840, 560) !== null));
  await point('ArenaScene', 480, 452); await shot('mine-aim');
  const casts = await ev(() => { window.CASTS = 0; SC('ArenaScene').player.on('cast', () => window.CASTS++); return P.countOf('blast:b'); });
  await page.mouse.down(); await step(20); check('thrown, and gone from the bag', await ev(() => P.countOf('blast:b')) === casts - 1, [n0, casts]); check('the click is not an attack', await ev(() => window.CASTS) === 0);
  await step(8); await shot('mine-burst'); await page.mouse.up(); await settle(4); check('the rock under it is broken', await ev(() => !!Hub.gems[5].back), await ev(() => Hub.gems[5]));
  check('out of reach is untouched', await ev(() => Hub.gems[6].hp === GEMS[6].hp));
  await page.mouse.down(); await step(20); await page.mouse.up(); await step(4); check('the element attacks again after', await ev(() => window.CASTS) > 0, await ev(() => window.CASTS));
  // Put away, and what it refuses.
  check('held out again', await holdOut('ArenaScene', '^Splash Blast') === 'blast:b'); const c1 = await ev(() => P.countOf('blast:b')); await page.mouse.down({ button: 'right' }); await step(3); await page.mouse.up({ button: 'right' }); await step(3); check('right-click puts it back', await ev(() => !M.splash.held) && c1 === await ev(() => P.countOf('blast:b')));
  check('a weakening is not for rocks', await ev(() => M.splash.why('weaken:b') !== null)); check('not with something awake', await ev(() => { const o = M.foes[0]; o.awake = true; const w = M.splash.why('blast:b'); o.awake = false; return w !== null; }));
  check('not in a dungeon', await ev(() => { const d = M.dungeon; M.dungeon = {}; const w = M.splash.why('blast:b'); M.dungeon = d; return w !== null; }));
  // The X kind.
  await ev(() => { Hub.gems.forEach((g, i) => { if (GEMS[i].floor === 1) { delete g.m; g.back = 0; g.hp = GEMS[i].hp; g.by = {}; } }); }); await step(4);
  await ev(() => M.splash.hold('blast:x')); await page.mouse.down(); await page.mouse.up(); await step(40); await shot('mine-x'); await settle(6);
  const left = await ev(() => Hub.gems.slice(0, 7).map((g) => (g.back ? 0 : g.hp))); check('X breaks the floor and hurts the big one', left.slice(1).every((n) => n === 0) && left[0] > 0 && left[0] < 1300, left);
}
if (PART === 'isle') {
  await ev(() => { IS.createSlot(0, 'Tester', 'fire'); IS.setActive(0); IS.setFlag('isles-prologue'); P.givePotion('weaken:b', 3); P.givePotion('blast:b'); });
  const foe = await ev(async () => { const R = await import('/src/isles/IslesRegistry.ts'); const c = R.getIsle('fire'), court = R.courtOfArea(R.allAreas().find((a) => R.courtOfArea(a.id)?.isle === 'fire').id), e = R.courtChampions(court)[0]; IS.setFlag(`cine-seen-${court.id}`); return { area: R.allAreas().find((a) => R.courtOfArea(a.id) === court).id, id: e.id, at: e.at, el: e.foeElement }; });
  await go('IsleWorldScene', { area: foe.area, pos: { x: foe.at.x - 150, y: foe.at.y + 30 } }); await settle(6); check('in the court', (await active()).includes('IsleWorldScene'), await active());
  check('held out from the bag', await holdOut('IsleWorldScene', '^Splash Weakening', 'isle-bag') === 'weaken:b'); const n = await ev(() => P.countOf('weaken:b'));
  check('empty ground is refused', await ev((f) => SC('IsleWorldScene').splashHand.host.waste('weaken:b', f.at.x - 3000, f.at.y) !== null, foe)); check('a blast is not for people', await ev(() => SC('IsleWorldScene').splashHand.why('blast:b') !== null));
  await point('IsleWorldScene', foe.at.x, foe.at.y - 16); await shot('isle-aim'); await page.mouse.down(); await page.mouse.up(); await step(32); await shot('isle-burst'); await step(50);
  check('the foe is weakened', await ev((id) => IS.isWeak(id), foe.id) && n - 1 === await ev(() => P.countOf('weaken:b'))); await shot('isle-weak');
  check('twice is refused', await ev((f) => SC('IsleWorldScene').splashHand.host.waste('weaken:b', f.at.x, f.at.y - 16) === 'Already weakened', foe));
  await ev((id) => { const w = SC('IsleWorldScene'); w.approachChampion(w.champions.find((c) => c.enc.id === id)); }, foe.id); await step(40); await shot('isle-talk');
  const fight = async () => { await ev((id) => { const w = SC('IsleWorldScene'), c = w.champions.find((x) => x.enc.id === id); w.dialogue.close(); w.launchFight({ kind: 'encounter', id, court: c.enc.court }, c.enc.foeElement, c.enc.difficulty, c.enc); }, foe.id); await settle(12); await step(30); return ev(() => { const a = SC('ArenaScene'); return { mult: a.player.islesIncomingMult, weak: a.npc.splashWeakMult, payload: a.isles?.weak ?? false, hand: a.splashHand }; }); };
  const wet = await fight(); check('the fight is a fifth softer', wet.payload && wet.weak === 0.8, wet); await shot('isle-fight'); check('spent', !(await ev((id) => IS.isWeak(id), foe.id)));
  await page.keyboard.press('Tab'); await settle(2); check('nothing to throw with in a fight', await ev(() => { const l = SC('QuestLogScene'); return l.sys.isActive() && !l.splash; }));
  await go('IsleWorldScene', { area: foe.area, pos: { x: foe.at.x - 150, y: foe.at.y + 30 } }); await settle(6); const dry = await fight(); check('the next one is not', dry.weak === 1 && Math.abs(wet.mult / dry.mult - 0.8) < 0.01, [wet, dry]);
  // A prince is fought as a boss, by another road.
  await go('IsleWorldScene', { area: foe.area, pos: { x: foe.at.x - 150, y: foe.at.y + 30 } }); await settle(6);
  await ev(() => { const w = SC('IsleWorldScene'), b = w.bosses[0]; IS.weaken(b.id); w.launchFight({ kind: 'prince', id: b.id, court: b.id }, 'fire', 4); }); await settle(14); await step(30);
  const boss = await ev(() => { const a = SC('ArenaScene'); return { mult: a.player.islesIncomingMult, weak: a.isles?.weak, boss: a.worldBossId }; }); check('a prince can be weakened', !!boss.boss && boss.weak === true && boss.mult < 0.95, boss);
}
console.log(bad ? `${bad} problems` : `${PART} ok`);
await browser.close(); process.exit(bad ? 1 : 0);
