// Life's counter, the garden's two splash potions and the shrine's drag-and-attune, in the real game. Run the parts side by side.
//   URL=http://localhost:5173 LD_LIBRARY_PATH=... CHROME=... node .verify-life.mjs <stall|garden|shrine> [screenshot-dir]
import puppeteer from './node_modules/puppeteer-core/lib/puppeteer/puppeteer-core.js';
const [PART = 'stall', SHOTS = null] = process.argv.slice(2);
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

await ev(async () => { window.G = await import('/src/hub/HubGarden.ts'); window.Q = await import('/src/quests/Quests.ts'); window.PD = await import('/src/data/PlayerData.ts'); window.MAP = await import('/src/hub/HubMap.ts'); });
const words = (key) => ev((key) => { const out = []; const walk = (l) => l.forEach((o) => { if (o.list) walk(o.list); else if (o.text) out.push(o.text); }); walk(SC(key).children.list); return out.join(' | '); }, key);

if (PART === 'stall') {
  check('locked before a seed is planted', await ev(() => Q.giverPhase('life') === 'locked'));
  await ev(() => { G.giveSeed('shard'); G.plant(0, 'shard', () => 0.9); }); check('planting one opens the counter', await ev(() => Q.giverPhase('life') === 'offer'));
  await go('QuestScene', {}); await ev(() => SC('QuestScene').talk('life')); await settle(6); await step(80); await shot('stall'); let t = await words('QuestScene'); check('the first quest is on the counter', /Soft Ground/i.test(t), t.slice(0, 400));
  await ev(() => { Q.acceptQuest('life'); G.giveSeed('potion'); G.giveSeed('potion'); G.plant(1, 'potion', () => 0.9); G.plant(2, 'potion', () => 0.9); }); check('two planted', await ev(() => Q.giverPhase('life') === 'ready'));
  const had = await ev(() => [PD.getShards(), G.seedCount('shard'), P.countOf('grow:b')]); await ev(() => Q.turnIn('life')); check('paid in shards, seeds and a splash', await ev((h) => PD.getShards() - h[0] === 60 && G.seedCount('shard') - h[1] === 2 && P.countOf('grow:b') - h[2] === 1, had));
  await go('QuestScene', {}); await go('QuestLogScene', { tab: 'quests', place: 'menu' }); await settle(3); await shot('log'); t = await words('QuestLogScene'); check('eight givers in the log', ['HUNT', 'VENOM', 'LIFE'].every((n) => t.includes(n)) || t.split('???').length > 4, t.slice(0, 300));
  for (const [i, el] of [[9, 'friction'], [19, 'authority']]) {
    await ev((i) => { while (Q.questsDone('life') < i) { Q.acceptQuest('life'); for (let k = 0; k < 40; k++) { for (const s of ['shard', 'potion', 'nucleus', 'crate']) { Q.note({ on: 'plant', seed: s }); Q.note({ on: 'grow', seed: s, bees: true }); } Q.note({ on: 'hasten' }); } PD.addShards(5000, true); while (G.nextBedPrice() !== null && G.bedsOpen() < 9) G.buyBed(); Q.note({ on: 'bed' }); if (!Q.turnIn('life')) throw new Error('stuck at ' + Q.questsDone('life')); } }, i);
    await go('QuestScene', {}); await ev(() => SC('QuestScene').talk('life')); await settle(5); await step(80); await shot(`stall-${el}`);
    await ev(() => { Q.acceptQuest('life'); for (let k = 0; k < 40; k++) Q.note({ on: 'grow', seed: 'shard', bees: true }); Q.turnIn('life'); }); check(`quest ${i + 1} gives ${el}`, await ev((el) => PD.isElementUnlocked(el), el));
  }
}

if (PART === 'garden') {
  await ev(() => { HS.setHubName('Tester'); P.givePotion('grow:b', 2); P.givePotion('grow:x'); P.givePotion('pollen:b', 2); P.givePotion('blast:b'); for (const s of ['shard', 'nucleus', 'crate', 'potion']) G.giveSeed(s); ['crate', 'nucleus', 'potion'].forEach((s, i) => G.plant(i, s, () => 0.9)); });
  await go('HubScene', {}); await settle(4); const bed = await ev(() => MAP.BED_AT[0]);
  await ev((b) => { SC('HubScene').me.x = b.x + 40; SC('HubScene').me.y = b.y + 46; }, bed); await step(120); await settle(3);
  check('held out from the bag', await holdOut('HubScene', '^Splash Growth', 'bag') === 'grow:b');
  await point('HubScene', bed.x, bed.y - 10); await step(4); await shot('aim');
  check('bare grass is refused', await ev((b) => SC('HubScene').splashHand.host.waste('grow:b', b.x, b.y - 400) !== null, bed)); check('a blast is not for plants', await ev(() => SC('HubScene').splashHand.why('blast:b') !== null));
  const left = () => ev(() => [0, 1, 2].map((i) => G.bedAt(i).left)), a = await left(), n = await ev(() => P.countOf('grow:b'));
  await page.mouse.down(); await step(2); await page.mouse.up(); await step(20); await shot('fly'); await step(14); await shot('splash'); const b = await left(), hit = b.filter((x, i) => a[i] - x > 3 * 3600e3 - 5000).length;
  check('plants skipped three hours', hit >= 1, [a, b]); check('one bottle spent', await ev(() => P.countOf('grow:b')) === n - 1); check('no menu opened under the throw', !await ev(() => SC('HubUiScene').isOpen));
  await settle(3); await ev(() => SC('HubScene').splashHand.hold('pollen:b')); await point('HubScene', bed.x, bed.y - 10); await page.mouse.down(); await step(2); await page.mouse.up(); await step(50); await shot('bees');
  check('one plant pollinated', await ev(() => [0, 1, 2].filter((i) => G.bedAt(i).bees).length) === 1); check('twice is refused', await ev((b) => SC('HubScene').splashHand.host.waste('pollen:b', b.x, b.y - 10) === 'Already pollinated', bed));
  await ev(() => SC('HubScene').splashHand.hold('grow:x')); await step(3); await page.keyboard.press('Escape'); await step(4); check('Escape puts it away and opens nothing', await ev(() => !SC('HubScene').splashHand.held && !SC('HubUiScene').isOpen));
  await ev(() => SC('HubScene').splashHand.hold('grow:x')); await point('HubScene', bed.x, bed.y - 10); await page.mouse.down(); await step(2); await page.mouse.up(); await step(60); await shot('grown'); check('an X ripens the nucleus plant', (await left())[1] === 0, await left());
  check('and it can be picked', await ev(() => G.harvest(1)) !== null);
}

if (PART === 'shrine') {
  await ev(() => HS.setHubName('Tester')); await go('HubScene', {}); await settle(3); const U = 'HubUiScene';
  await ev(() => SC('HubUiScene').openShrine()); await settle(2); await shot('none'); check('says when there are none', /no elemental shards/.test(await words(U)));
  const all = await ev(async () => { SC('HubUiScene').closePanel(); const { SHARD_ELEMENTS } = await import('/src/hub/HubGoods.ts'); SHARD_ELEMENTS.forEach((e, i) => { for (let k = 0; k <= i % 3; k++) PD.addElementShard(e); }); PD.unlockElement('wax'); SC('HubUiScene').openShrine(); return [...SHARD_ELEMENTS]; });
  await settle(2); await shot('full'); const at = await ev(() => SC('HubUiScene').panel.filter((o) => o.input?.draggable).map((o) => [o.x, o.y])); check('every kind held can be dragged', at.length === all.length, at.length);
  const slot = [960 / 2 + 410 - 176, at[0][1] + 50], drag = async (i, to, name) => { const [x, y] = at[i]; await page.mouse.move(x, y); await step(2); await page.mouse.down(); await step(3); for (let k = 1; k <= 6; k++) { await page.mouse.move(x + (to[0] - x) * k / 6, y + (to[1] - y) * k / 6); await step(2); } if (name) await shot(name); await page.mouse.up(); await step(4); await settle(1); };
  await drag(0, [480, 90]); check('dropped elsewhere, it goes back', /DRAG A SHARD HERE/.test(await words(U)));
  const gl = all.indexOf('glass'); await drag(gl, slot, 'dragging'); await shot('placed'); check('glass is on the altar', /GLASS/.test(await words(U)));
  await drag(all.indexOf('wax'), slot); check('one you have cannot be attuned', /already have this element/.test(await words(U))); await press(U, '^ATTUNE$'); check('and nothing is spent', await ev(() => SC('HubUiScene').isOpen && PD.getElementShards('wax') > 0));
  const n = await ev(() => PD.getElementShards('glass')); await drag(gl, slot); await press(U, '^ATTUNE$'); await settle(2); check('attuned: shard spent, element yours', await ev((n) => PD.getElementShards('glass') === n - 1 && PD.isElementUnlocked('glass') && !SC('HubUiScene').isOpen, n)); await step(90); await shot('ritual');
}
const held = await ev(() => 0); await browser.close(); console.log(bad ? `${PART}: ${bad} problem(s)` : `${PART}: ok`); process.exit(bad ? 1 : held);
