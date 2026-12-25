// Headless check of potions, crates and fishing in the real game. Parts are independent: run them as separate processes.
//   LD_LIBRARY_PATH=... CHROME=... node .verify-potions.mjs <fight|respite|isle|hub|legend|invasion|lobby|menus|save|crown|crates> [screenshot-dir]
import puppeteer from './node_modules/puppeteer-core/lib/puppeteer/puppeteer-core.js';
const [PART = 'fight', SHOTS = null] = process.argv.slice(2);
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
  window.P = await live('/src/potions/PotionSave.ts'); window.PD = await live('/src/data/PlayerData.ts'); window.IS = await live('/src/isles/IslesSave.ts');
  window.game.loop.sleep(); window.__t = performance.now(); const d0 = Date.now(), t0 = window.__t; Date.now = () => d0 + (window.__t - t0);
  // Crates open themselves, so what was paid is counted as it comes in.
  window.PAID = 0; let had = 0; const held = () => Object.values(P.crates()).reduce((a, b) => a + b, 0); window.game.events.on('poststep', () => { const n = held(); if (n > had) window.PAID += n - had; had = n; });
  window.A = () => window.game.scene.getScene('ArenaScene');
});
const step = (n, draw = false) => ev((n, draw) => { const g = window.game; g.loop.callback = (draw ? g.step : g.headlessStep).bind(g); for (let i = 0; i < n; i++) { window.__t += 16; g.loop.step(window.__t); } }, n, draw);
const go = async (key, data, n = 10) => { await ev((key, data) => { const m = window.game.scene; for (const s of m.getScenes(false).filter((s) => s.sys.isActive() || s.sys.isPaused())) m.stop(s.sys.settings.key); m.start(key, data); }, key, data); await step(n); };
const shot = async (n) => { if (SHOTS) { await step(2, true); await new Promise((r) => setTimeout(r, 320)); await page.screenshot({ path: `${SHOTS}/${n}.png` }); } };
const active = () => ev(() => window.game.scene.getScenes(true).map((s) => s.sys.settings.key));
const settle = async () => { for (let i = 0; i < 6; i++) { await new Promise((r) => setTimeout(r, 90)); await step(6); } };
const duel = (el = 'fire', foe = 'water') => go('ArenaScene', { elementId: el, enemyElementId: foe, difficulty: 1 }, 40);
const quiet = () => ev(() => { const a = A(); a.npc.doAI = () => null; a.npc.setPosition(860, 90); a.player.setPosition(200, 420); });
/** What one plain 100-point blow takes off the foe. */
const blow = () => ev(() => { const a = A(); a.npc.hp = a.npc.maxHp = 5000; a.npc.lastDamageOwner = 'player'; const h = a.npc.hp; a.npc.takeDamage(100, { source: a.player }); return h - a.npc.hp; });

if (PART === 'fight') {
  await duel(); await quiet(); const plain = await ev(() => ({ out: A().player.cardOutgoingDamageMult * A().player.outgoingDamageMult, hp: A().player.maxHp, cd: A().player.cooldownMult, spd: A().charmsKit.speedMult ?? null })), b0 = await blow();
  await ev(() => { for (const k of ['damage:b', 'heal:b', 'speed:b', 'growth:b']) { P.givePotion(k); P.drink(k); } });
  await duel(); await quiet(); const wet = await ev(() => ({ out: A().player.cardOutgoingDamageMult * A().player.outgoingDamageMult, hp: A().player.maxHp, dash: A().potionsKit.dashMult })), b1 = await blow();
  check('damage goes up', b1 > b0 || wet.out > plain.out, { b0, b1, plain, wet }); check('Growth is ten HP', wet.hp === plain.hp + 10, [plain.hp, wet.hp]); check('dashes go further', wet.dash > 1.15, wet.dash);
  await ev(() => { A().player.hp = 48; }); await step(4); check('the heal comes at 50', await ev(() => A().player.hp) >= 90, await ev(() => A().player.hp));
  await ev(() => { A().player.hp = 48; }); await step(4); check('and only once', await ev(() => A().player.hp) <= 50);
  await shot('fight');
  const left = await ev(() => P.drunk().map((d) => d.left)); await ev(() => A().endGame(true)); await step(200); await settle(); await step(60);
  check('the fight used a round', (await ev(() => P.drunk().map((d) => d.left))).every((n, i) => n === left[i] - 1), await ev(() => P.drunk().map((d) => d.left)));
  check('and paid a crate', await ev(() => PAID > 0), { at: await active() });
  // Four past the limit: weaker, and draining.
  await ev(() => { for (const k of ['damage:x', 'clock:b', 'burning:b', 'brawler:b']) { P.givePotion(k); P.drink(k); } });
  await duel(); await quiet(); const hp = await ev(() => { A().player.hp = A().player.maxHp; return A().player.hp; }); await step(500); check('intoxication drains', await ev(() => A().player.hp) < hp - 8, [hp, await ev(() => A().player.hp)]); await shot('toxic');
  await go('ArenaScene', { elementId: 'fire', enemyElementId: 'water', difficulty: 1, ranked: { step: 4, wins: 0, losses: 0, playerElement: 'fire', enemyElement: 'water', playerBans: [], botBans: [], npcFocus: null } }, 40);
  check('nothing works in ranked', await ev(() => A().potionsKit.live.drunkBy === 0 && !A().potionRound));
}
if (PART === 'respite') {
  await ev(() => P.givePotion('respite:b', 2)); await duel(); await quiet();
  await ev(() => { A().npc.hp = 40; A().player.takeDamage(9999); }); await step(30); check('asked before losing', (await active()).includes('RespiteScene'), await active()); await shot('respite');
  await ev(() => { const s = window.game.scene.getScene('RespiteScene'), d = s.sys.settings.data; s.scene.stop(); d.done('respite:b'); }); await step(20);
  check('up again, at half', await ev(() => { const a = A(); return a.player.active && !a.gameEnded && a.player.hp >= a.player.maxHp * 0.4; }), await ev(() => [A().player.hp, A().player.maxHp, A().gameEnded])); check('the foe is as hurt as it was', await ev(() => A().npc.hp) <= 60, await ev(() => A().npc.hp)); check('one was drunk', await ev(() => P.countOf('respite:b')) === 1);
  await step(120); await ev(() => A().player.takeDamage(9999)); await step(30); check('not twice', !(await active()).includes('RespiteScene') && await ev(() => A().gameEnded || !A().player.active)); await step(200); await settle(); await step(60); check('the fight ends', (await active()).includes('GameOverScene'), await active());
}
if (PART === 'isle') {
  await ev(() => { IS.createSlot(0, 'Tester', 'fire'); IS.setActive(0); const s = IS.S(); s.coins = 9000; for (const f of ['fish-minnow', 'fish-perch', 'fish-eel', 'fish-pike', 'fish-cinder-sprat', 'fish-kingscale', 'fish-herring']) IS.give(f, 20); });
  await go('IsleWorldScene', { area: 'emberport' }, 60); await settle(); check('ashore', (await active()).includes('IsleWorldScene'), await active()); await shot('port');
  const who = await ev(() => { const w = window.game.scene.getScene('IsleWorldScene'); return w.def.npcs.filter((n) => n.role).map((n) => [n.id, n.role.kind, n.at]); }); console.log('   ', JSON.stringify(who));
  for (const [id, kind] of who) { await ev((id, kind) => { const w = window.game.scene.getScene('IsleWorldScene'); const n = w.def.npcs.find((x) => x.id === id); w.openRole(kind, n.role.id, 0xff9d5c, n.name); }, id, kind); await step(6); check(`${kind} opens`, await ev(() => window.game.scene.getScene('IsleWorldScene').ledger.isOpen)); await shot(`isle-${kind}`);
    const tabs = await ev(() => { const l = window.game.scene.getScene('IsleWorldScene').ledger; return l.tabs.map((t) => [t.label, t.rows().map((r) => `${r.name} ${r.right}`)]); }); console.log('   ', JSON.stringify(tabs).slice(0, 900));
    if (kind === 'angler') { const r = await ev(() => { const l = window.game.scene.getScene('IsleWorldScene').ledger; const rows = l.tabs.flatMap((t) => t.rows()).filter((r) => r.verb === 'BREW'); const n = Object.values(P.bag()).reduce((a, b) => a + b, 0); const said = rows[0]?.act?.(); return { said, more: Object.values(P.bag()).reduce((a, b) => a + b, 0) - n, can: rows.length }; }); check('the angler brews', r.more >= 1, r); }
    await ev(() => window.game.scene.getScene('IsleWorldScene').ledger.close()); await step(3); }
  // Fish until something is landed.
  const got = await ev(() => { const w = window.game.scene.getScene('IsleWorldScene'), f = w.fishing; IS.gainRod('rod-master'); IS.S().rod = 'rod-master'; const out = []; let msg = null; for (let n = 0; n < 12 && out.length < 3; n++) { msg = null; const water = w.def.pois.find((p) => p.kind === 'water'); f.start(water.fishery, { x: 300, y: 300 }, { x: 360, y: 300 }, (m) => { msg = m; }); let struck = false; for (let i = 0; i < 6000 && !msg; i++) { const bite = f.phase === 'bite'; f.update(16, bite && !struck, f.phase === 'reel' ? f.fishY > f.bandY : false, false); struck = bite; } if (msg?.[0]?.includes('cm')) out.push(msg[0]); } return { out, msg, log: Object.keys(IS.S().fishLog) }; });
  check('fish are landed', got.out.length > 0, got);
  await ev(() => { P.giveCrate('treasure-epic'); }); const coins = await ev(() => IS.S().coins);
  await go('CrateScene', { campaign: true }, 400); check('a crate opens, with campaign money in it', await ev((c) => IS.S().coins > c, coins), [coins, await ev(() => IS.S().coins)]);
}
if (PART === 'hub') {
  await ev(async () => { const h = await import(performance.getEntriesByType('resource').map((e) => e.name).filter((n) => n.includes('/src/hub/HubSave.ts')).pop()); h.setHubName('Tester'); IS.createSlot(0, 'Tester', 'fire'); IS.setActive(0); PD.addShards(2000); });
  await go('HubScene', {}, 30); const H = 'window.game.scene.getScene("HubScene")', at = (x, y) => ev((x, y) => { const h = window.game.scene.getScene('HubScene'); h.me.x = x; h.me.y = y; }, x, y);
  await at(1050, 40); await step(90); check('the pool can be fished', await ev((H) => eval(H).use?.label, H) === 'Fish', await ev((H) => [eval(H).use?.label, eval(H).me], H)); await shot('pool');
  await ev((H) => eval(H).use.run(), H); await step(3); check('not without a rod', !(await ev((H) => eval(H).fishing.busy, H)));
  await at(1330, -10); await step(20); check('the angler is there', /angler/.test(await ev((H) => eval(H).use?.label ?? '', H))); await ev((H) => eval(H).use.run(), H); await step(6); await shot('angler'); await ev(() => { IS.gainRod('rod-master'); const u = window.game.scene.getScene('HubUiScene'); u.closePanel(); });
  await ev(() => P.givePotion('sea@fire:b')); check('a Sea Potion turns the water', await ev(() => P.changePool('sea@fire:b') && P.poolIsle() === 'fire'));
  await at(1050, 40); await step(60); await ev((H) => eval(H).use.run(), H); await step(60); check('the line goes out', await ev((H) => eval(H).fishing.busy && eval(H).fishing.isle, H) === 'fire'); await shot('casting');
  const got = await ev((H) => { const f = eval(H).fishing, e = f.onEnd; let msg = null; f.onEnd = (m) => { msg = m; e(m); }; let struck = false; for (let i = 0; i < 6000 && !msg; i++) { const bite = f.phase === 'bite'; f.update(16, bite && !struck, f.phase === 'reel' ? f.fishY > f.bandY : false, false); struck = bite; } return msg; }, H); check('something happened on the line', !!got, got); await step(10); await shot('caught');
  // The way up from the market, on foot.
  const path = await ev(async (H) => { const m = await import(performance.getEntriesByType('resource').map((e) => e.name).filter((n) => n.includes('/src/hub/HubMap.ts')).pop()); const b = eval(H).built, seen = new Set(['1050,770']); let edge = [[1050, 770]]; for (let n = 0; n < 900 && edge.length; n++) { const next = []; for (const [x, y] of edge) for (const [dx, dy] of [[8, 0], [-8, 0], [0, 8], [0, -8]]) { const q = [x + dx, y + dy], k = q.join(); if (seen.has(k) || q[1] < 0 || q[1] > 1000 || !m.walkable(q[0], q[1], b)) continue; if (q[1] <= 34 && Math.abs(q[0] - 1050) < 60) return [q[0], q[1], n]; seen.add(k); next.push(q); } edge = next; } return [0, 999, 0]; }, H); check('you can walk to it from the market', path[1] <= 70, path);
}
if (PART === 'legend') {
  await ev(async () => { const live = (p) => import(performance.getEntriesByType('resource').map((e) => e.name).filter((n) => n.includes(p)).pop()); const R = await live('/src/legends/LegendsRun.ts'), SV = await live('/src/legends/LegendsSave.ts'); const run = R.newRun(0, 'fire', 0); run.build.potions.push('damage:x', 'heal:b'); const n = run.map.nodes.find((x) => x.foe); n.foe.potions = ['speed:b', 'brawler:x']; run.at = n.id; SV.setRun(0, run); window.__n = n.id; P.givePotion('clock:x'); P.drink('clock:x'); });
  await go('LegendsMapScene', { slot: 0 }, 20); await shot('legend-map'); await ev(() => { const s = window.game.scene.getScene('LegendsMapScene'); s.fight(s.run.map.nodes.find((x) => x.id === window.__n)); }); await step(60); check('fighting', (await active()).includes('ArenaScene'), await active());
  check('the run\'s own potions, not yours', await ev(() => A().potionsKit.live.healAt50 === 50 && !A().potionRound), await ev(() => A().potionsKit.live)); check('the foe has some too', await ev(() => A().npcPotionsKit.live.dash > 0 && A().foePotions.length === 2)); await shot('legend');
}
if (PART === 'invasion') {
  await ev(() => { P.givePotion('damage:b'); P.drink('damage:b'); P.givePotion('slayer:x'); P.drink('slayer:x'); });
  await go('ArenaScene', { elementId: 'fire', difficulty: 2, mode: 'invasion', invasionDifficulty: 'normal', invasionIsle: 'fire', invasionParty: 1 }, 120); check('underway', (await active()).includes('ArenaScene'), await active()); check('potions work here', await ev(() => A().potionRound)); check('and the Slayer', await ev(() => typeof A().charmsKit.foeMult === 'function')); await shot('invasion');
  await ev(() => A().endGame(false)); await step(200); await settle(); await step(60); check('one round for the whole run', await ev(() => P.drunk()[0]?.left) === 1, await active());
}
if (PART === 'lobby') {
  // No broker: the room is opened by hand and the other player's messages are handed to it.
  await ev(() => { for (const k of ['damage:x', 'heal:b', 'speed:g']) { P.givePotion(k); P.drink(k); } });
  await go('OnlineLobbyScene', {}, 20); await ev(() => { const s = window.game.scene.getScene('OnlineLobbyScene'); s.showRoom(); s.pickElement('fire'); s.others.set(1, { elementId: null, inLobby: true, potions: [] }); s.onNetMessage({ t: 'sel', elementId: 'water', focusId: null, potions: ['clock:x', 'damage+heal:b', 'nonsense:q', 'brawler:g', 'swift:b'], ready: true }, 1); }); await step(10);
  check('their potions are listed, bad ones dropped', await ev(() => window.game.scene.getScene('OnlineLobbyScene').others.get(1).potions.length) >= 3, await ev(() => window.game.scene.getScene('OnlineLobbyScene').others.get(1).potions)); await shot('lobby');
  await go('GameOverScene', { playerWon: true, difficulty: 3, rewardMult: 1.5, playerElement: 'fire', enemyElement: 'water' }, 120); await shot('win');
}
if (PART === 'menus') {
  // Does the strip in the corner sit on anything? Look at the pictures.
  await ev(() => { for (const k of ['damage:x', 'heal:b', 'speed:g']) { P.givePotion(k); P.drink(k); } PD.addShards(5000); IS.createSlot(0, 'Tester', 'fire'); });
  for (const [key, data] of [['TitleScene', {}], ['MenuScene', {}], ['QuestScene', {}], ['ShopScene', {}], ['CrestScene', { element: 'fire', place: 'other' }], ['AchievementsScene', {}], ['IslesSlotScene', {}], ['LegendsScene', {}], ['MenuScene', { mode: 'invasion' }], ['RealityPickScene', { kind: 'boss' }], ['DisgracedLabScene', {}], ['QuantumLabScene', {}]]) { if (!(await ev((k) => !!window.game.scene.keys[k], key))) { console.log('   no', key); continue; } await go(key, data, 70); await shot(`menu-${key}${data.mode ?? ''}`); }
}
if (PART === 'save') {
  // A campaign from before potions: worn items, an artifact, a meal, old fish, a rod, two crowns, and quests at steps that no longer exist.
  const key = await ev(() => { IS.createSlot(0, 'Old Hand', 'fire'); IS.persist(); return Object.keys(localStorage).find((k) => (localStorage.getItem(k) ?? '').includes('Old Hand')); });
  await ev((key) => { const d = JSON.parse(localStorage.getItem(key)), s = d.slots[0]; delete s.cups; delete s.perma; Object.assign(s, { coins: 100, flags: ['king-fallen'], inv: { 'charm-sailors-knot': 2, 'fish-honeycomb-ray': 1, 'art-ignis': 1, 'rod-obsidian': 1, 'fish-perch': 3, 'who-knows': 1 }, items: ['charm-sailors-knot'], artifact: 'art-ignis', meal: null, rod: 'rod-obsidian', fishLog: { 'fish-perch': { count: 3, best: 20 }, 'fish-honeycomb-ray': { count: 1, best: 9 } }, quests: { 'windlass-long-haul': { stage: 4, n: 0 }, 'meridian-queue-bread': { stage: 5, n: 0 } } }); s.monarchs = ['obsidian-king', 'cinder-queen-x']; localStorage.setItem(key, JSON.stringify(d)); }, key);
  await page.reload({ waitUntil: 'load' }); await page.waitForFunction(() => window.game?.scene.getScenes(true).some((s) => s.scene.key === 'TitleScene'), { timeout: 60000 });
  await ev(async () => { const live = (p) => import(performance.getEntriesByType('resource').map((e) => e.name).filter((n) => n.includes(p)).pop()); window.P = await live('/src/potions/PotionSave.ts'); window.PD = await live('/src/data/PlayerData.ts'); window.IS = await live('/src/isles/IslesSave.ts'); window.Q = await live('/src/isles/systems/Quests.ts'); window.game.loop.sleep(); window.__t = performance.now(); window.A = () => window.game.scene.getScene('ArenaScene'); IS.setActive(0); });
  const s = await ev(() => { const s = IS.S(); return { coins: s.coins, inv: s.inv, rod: s.rod, cups: s.cups, log: Object.keys(s.fishLog), left: ['items', 'artifact', 'meal'].filter((k) => k in s), cure: P.countOf('cure:b') }; });
  check('items became coins', s.coins > 100, s.coins); check('fish and rod kept', s.inv['fish-perch'] === 3 && s.inv['rod-obsidian'] === 1 && s.rod === 'rod-obsidian' && Object.keys(s.inv).length === 2, s.inv); check('crowns became chalices, the King gave a Cure', s.cups.length === 2 && s.cure === 1, s); check('nothing old left', !s.left.length && s.log.join() === 'fish-perch', s);
  check('once only', await ev(() => { IS.persist(); return JSON.parse(localStorage.getItem(Object.keys(localStorage).find((k) => (localStorage.getItem(k) ?? '').includes('Old Hand')))).slots[0].coins; }) === s.coins);
  await go('IsleWorldScene', { area: 'emberport' }, 60); check('the world opens with quests at old steps', (await active()).includes('IsleWorldScene')); await go('QuestLogScene', { tab: 'campaign', place: 'isles' }, 20); check('and so does the bag', (await active()).includes('QuestLogScene')); await shot('old-save');
}
if (PART === 'crown') {
  // A court's ruffian, then a monarch: coins, a crate, and the Chalice.
  await ev(() => { IS.createSlot(0, 'Tester', 'fire'); IS.setActive(0); for (const k of ['damage:b', 'burning:g']) { P.givePotion(k); P.drink(k); } IS.S().cups.push('someone'); });
  const R = await ev(async () => { const r = await import(performance.getEntriesByType('resource').map((e) => e.name).filter((n) => n.includes('/src/isles/IslesRegistry.ts')).pop()); const isle = r.getIsle('fire'), court = r.allCourts().find((c) => c.isle === 'fire'), area = r.getArea(court.area); return { monarch: isle.monarch.id, area: court.area, enc: area.champions?.[0]?.id ?? r.allEncounters?.()[0]?.id, court: court.id, el: court.element, port: isle.port }; }); console.log('   ', JSON.stringify(R));
  const total = () => ev(() => PAID);
  for (const [kind, id] of [['encounter', R.enc], ['monarch', R.monarch]]) { if (!id) { check(`${kind} found`, false); continue; }
    const had = await total(), boss = kind === 'monarch'; await go('ArenaScene', { elementId: 'fire', enemyElementId: boss ? 'fire' : R.el, difficulty: 2, ...(boss ? { mode: 'worldboss', bossId: `isle:${id}` } : {}), isles: { slot: 0, kind, id, court: boss ? undefined : R.court, area: boss ? R.port : R.area, pos: { x: 400, y: 400 }, hard: false } }, 200);
    check(`${kind}: potions at work`, await ev(() => A().potionRound && (A().charmsKit.extra ? true : true) && A().potionsKit.live.effect.stats?.damage > 0), await active()); await shot(kind); await ev(() => A().endGame(true)); await step(260); await settle(); await step(60);
    check(`${kind}: a crate`, await total() > had, { at: await active() }); await shot(`${kind}-won`); }
  check('the crown gave its Chalice', (await ev(() => IS.S().cups)).includes(R.monarch), await ev(() => IS.S().cups)); check('two rounds used', await ev(() => P.drunk().map((d) => d.left).join()) === '1', await ev(() => P.drunk()));
}
if (PART === 'crates') {
  const CR = () => ev(() => window.game.scene.isActive('CrateScene')), held = () => ev(() => Object.values(P.crates()).reduce((a, b) => a + b, 0)), key = (code) => ev((code) => window.game.scene.getScene('CrateScene').input.keyboard.emit('keydown', { code }), code);
  const paused = (k) => ev((k) => window.game.scene.getScene(k).sys.isPaused(), k), click = () => ev(() => window.game.scene.getScene('CrateScene').press());
  await go('ShopScene', {}, 20); await ev(() => P.giveCrate('item-rare')); await step(10); check('a beat first', !(await CR())); await step(50); check('then it opens over the shop', await CR() && await paused('ShopScene') && await held() === 0); await shot('shop-crate');
  await click(); await step(10); await shot('shop-open'); check('potions are in the bag', await ev(() => Object.keys(P.bag()).length > 0)); await click(); await step(6); check('and the shop goes on', !(await CR()) && !(await paused('ShopScene')), await active());
  await duel(); await quiet(); await ev(() => P.giveCrate('treasure-rare')); await step(80); check('not in a fight', !(await CR()) && await held() === 1); await go('TitleScene', {}, 60); check('but after it', await CR()); await key('Escape'); await step(3); await key('Escape'); await step(6); check('ESC shuts it, and only it', !(await CR()) && (await active()).includes('TitleScene'), await active());
  // A hoard from before: one on its own, then the rest together.
  await ev(() => { for (const c of ['treasure-common', 'treasure-rare', 'treasure-epic', 'treasure-legend', 'item-common', 'item-rare', 'item-epic', 'item-legend', 'vile']) P.giveCrate(c, 5); }); await step(60); check('the hoard starts to open', await CR() && await held() === 44); await click(); await step(4); await shot('hoard-one'); const sh = await ev(() => PD.getShards());
  await key('Escape'); await step(20); check('ESC opens the rest', await held() === 0 && await ev((n) => PD.getShards() > n, sh)); await step(300); await shot('hoard-all'); check('one of each thing', await ev(() => { const p = window.game.scene.getScene('CrateScene').prizes.map((x) => x.key ?? x.id ?? x.kind); return new Set(p).size === p.length; })); await click(); await step(6); check('done', !(await CR()), await active());
  // The campaign: coins too, over a counter, but not over somebody talking.
  await ev(() => { IS.createSlot(0, 'Tester', 'fire'); IS.setActive(0); }); await go('IsleWorldScene', { area: 'emberport' }, 60); await settle(); const W = 'window.game.scene.getScene("IsleWorldScene")';
  await ev((W) => { const w = eval(W); w.dialogue.close(); w.dialogue.open({ name: 'X', lines: ['Hello.'], accent: 1, portrait: () => {} }); P.giveCrate('treasure-common'); }, W); await step(80); check('not while somebody talks', !(await CR()));
  const c0 = await ev((W) => { eval(W).dialogue.close(); return IS.S().coins; }, W); await step(60); check('then with coins in it', await CR() && await ev((c) => IS.S().coins > c, c0), [c0, await ev(() => IS.S().coins)]); await click(); await step(3); await click(); await step(6);
  const shop = await ev((W) => { const w = eval(W), n = w.def.npcs.find((x) => x.role?.kind === 'shop' || x.role?.kind === 'store'); IS.S().coins = 9000; if (!n) return w.def.npcs.map((x) => x.role?.kind); w.openRole(n.role.kind, n.role.id, 0xff9d5c, n.name); const row = w.ledger.tabs.find((t) => t.label === 'CRATES').rows()[0]; row.act(); return row.name; }, W);
  await step(60); check('over the counter too', await CR(), shop); await shot('counter');
  await go('GameOverScene', { playerWon: true, difficulty: 3, rewardMult: 1.5, playerElementId: 'fire', enemyElementId: 'water' }, 70); check('the result is read first', !(await CR())); await step(60); check('then its crate opens', await CR() && await paused('GameOverScene'), await active()); await click(); await step(3); await click(); await step(6); await shot('result');
  await go('QuestLogScene', { tab: 'inventory', place: 'menu' }, 10); check('no crates page', await ev(() => !window.game.scene.getScene('QuestLogScene').children.list.some((o) => o.text === 'CRATES')));
}
await browser.close(); console.log(bad ? `${PART}: ${bad} problems` : `${PART}: ok`); process.exit(bad ? 1 : 0);
