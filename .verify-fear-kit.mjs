// Headless check of Fear's upgrades, mastery and night (2026-12-29). Needs the dev server on :5173.
//   CHROME=... LD_LIBRARY_PATH=... node .verify-fear-kit.mjs <kit|wail|office|map|net|bot|focus|horde> [screenshot-dir]
import puppeteer from './node_modules/puppeteer-core/lib/puppeteer/puppeteer-core.js';
const PART = process.argv[2] ?? 'kit', SHOTS = process.argv[3] ?? null;
const browser = await puppeteer.launch({ executablePath: process.env.CHROME, args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'], defaultViewport: { width: 960, height: 640 }, protocolTimeout: 180000 });
const page = await browser.newPage(); let bad = 0; const seen = new Set();
const err = (s) => { const k = s.slice(0, 140); if (!seen.has(k)) { bad++; seen.add(k); console.log('  ✗', s.slice(0, 700)); } };
page.on('pageerror', (e) => err(`${e.message}\n${(e.stack || '').split('\n').slice(1, 6).join('\n')}`));
page.on('console', (m) => { if (m.type() === 'error' && !/404|Failed to load|WebSocket|ERR_/.test(m.text())) err(m.text()); });
await page.goto(process.env.URL ?? 'http://localhost:5173', { waitUntil: 'load', timeout: 120000 });
await page.waitForFunction(() => window.game?.scene.getScene('ArenaScene'), { timeout: 120000 });
const ev = (f, ...a) => page.evaluate(f, ...a), check = (n, ok, d = '') => { if (!ok) bad++; console.log(ok ? '  ✓' : '  ✗', n, d === '' ? '' : JSON.stringify(d)); };
await ev(() => { window.game.loop.sleep(); window.__t = performance.now(); const d0 = Date.now(), t0 = window.__t; Date.now = () => d0 + (window.__t - t0); });
const step = (n, draw = false) => ev((n, draw) => { const g = window.game; g.loop.callback = (draw ? g.step : g.headlessStep).bind(g); for (let i = 0; i < n; i++) { window.__t += 16; g.loop.step(window.__t); } }, n, draw);
const shot = async (n) => { if (SHOTS) { await step(1, true); await page.screenshot({ path: `${SHOTS}/${n}.png` }); } };
const sc = (fn, ...a) => ev((src, a) => { const sc = window.game.scene.getScene('ArenaScene'), k = sc.kits.get('silence'); return (new Function('return (' + src + ')'))()(sc, k, ...a); }, fn.toString(), a);
async function start(P, N, still = true, more = {}) {
  await ev((P, N, more) => { for (const s of window.game.scene.getScenes(true)) window.game.scene.stop(s.sys.settings.key); window.game.scene.start('ArenaScene', { elementId: P, enemyElementId: N, difficulty: 2, ...more }); }, P, N, more);
  for (let i = 0; i < 6; i++) { await new Promise((r) => setTimeout(r, 120)); await step(4); }
  await sc((sc, k, still) => {
    const own = k.api; k.api = Object.create(own, { hasUpgrade: { value: () => true }, masteryOn: { value: () => true }, npcMasteryOn: { value: () => true }, masteryBind: { value: () => 'banshee-wail' }, npcMasteryBind: { value: () => 'banshee-wail' } });
    for (const f of [sc.player, sc.npc]) { f.maxHp = 5000; f.hp = 5000; f.critChance = 0; }
    if (still) { sc.npc.doAI = () => { sc.npc.body.setVelocity(0, 0); return null; }; sc.npc.setPosition(600, 320); sc.player.setPosition(300, 320); }
  }, still);
  await step(4);
}

if (PART === 'kit') {
  await start('silence', 'fire');
  await sc((sc, k) => { k.doScare('player', 600, 320); }); await step(8);
  check('phantom: you are free while it winds up', await sc((sc, k) => !k.isPlayerControlLost()));
  await sc((sc) => { sc.player.setPosition(300, 520); }); const hp = await sc((sc) => sc.npc.hp); await step(4); await shot('k-phantom'); await step(24); await shot('k-phantom-beam'); await step(16);
  check('phantom: fires from where it was cast', (await sc((sc) => sc.npc.hp)) < hp);
  // Stalk
  await sc((sc, k) => { k.victims.clear(); sc.player.setPosition(480, 320); k.doCreep('player'); }); await step(60);
  const st = await sc((sc, k) => { const s = k.sides.player, left = s.creepUntil - sc.time.now; k.doStalk('player'); return { left, after: s.creepUntil - sc.time.now, fear: k.fearOf(sc.npc), creeping: k.isCreeping('player'), primed: s.primedUntil > sc.time.now }; });
  check('stalk: fright, and hidden anew', st.creeping && st.after > st.left + 500 && st.fear > 10 && st.primed, st);
  await step(20); check('stalk: the same one too soon only shows you', await sc((sc, k) => { k.doStalk('player'); return !k.isCreeping('player'); }));
  // Flicker, survived
  await sc((sc, k) => { k.victims.clear(); k.doCreep('player'); }); await step(30);
  const left = await sc((sc, k) => { const l = k.sides.player.creepUntil - sc.time.now; k.doPanic('player', 600, 320); return l; }); await step(10); await shot('k-flicker');
  check('flicker: seen, and no canister', await sc((sc, k) => !k.isCreeping('player') && k.isFlickering('player') && !k.sides.player.grenades.length));
  await sc((sc) => { sc.player.takeDamage(12, { source: sc.npc }); }); await step(118);
  const fl = await sc((sc, k) => ({ creeping: k.isCreeping('player'), left: k.sides.player.creepUntil - sc.time.now, trap: !!k.sides.player.trap })); check('flicker: 12 damage is not enough; hidden again with the time it had, and a trap', fl.creeping && fl.trap && Math.abs(fl.left - left) < 120, { ...fl, before: left }); await shot('k-trap');
  await sc((sc, k) => { k.victims.clear(); k.uncloak('player'); }); await step(8); await shot('k-scream');
  const tr = await sc((sc, k) => { const h = sc.npc.hp; sc.npc.takeDamage(100, { source: sc.player }); return { fear: k.fearOf(sc.npc), vuln: sc.npc.fearIncomingMult, took: h - sc.npc.hp, haste: k.getPlayerSpeedMult(), trap: k.sides.player.trap }; }); check('trap: fear, vulnerability and speed', tr.fear > 44 && tr.vuln === 1.25 && tr.took >= 120 && tr.haste > 1.15 && !tr.trap, tr);
  await sc((sc, k) => { k.doCreep('player'); k.doPanic('player', 600, 320); }); await step(4); await sc((sc) => { sc.player.takeDamage(60, { source: sc.npc }); }); await step(130);
  check('flicker: hit hard, no trap', await sc((sc, k) => !k.isCreeping('player') && !k.sides.player.trap));
  // Chain
  await sc((sc, k) => { sc.player.setPosition(300, 320); k.doCage('player', 600, 320); }); await step(20);
  const ptr = (down, x, y) => sc((sc, k, down, x, y) => k.capturesPointer({ leftButtonDown: () => down, worldX: x, worldY: y }), down, x, y);
  await sc((sc) => { sc.kits.capturesPointer = () => false; }); await ptr(false, 600, 320); check('chain: a press on the cage is not a jumpscare', await ptr(true, 600, 320));
  for (let i = 0; i < 12; i++) { await ptr(true, 440, 440); await step(5); } await shot('k-chain'); await ptr(false, 440, 440);
  const cg = await sc((sc, k) => { const c = k.sides.player.cage; return { x: c.x, y: c.y, nx: sc.npc.x, r: k.cageR(c), scare: !!k.sides.player.scare }; }); check('chain: the cage and who is in it came along', cg.x < 520 && cg.y > 350 && cg.nx < 600 && Math.abs(cg.nx - cg.x) <= cg.r && !cg.scare, cg);
  await sc((sc) => { sc.player.resetCooldown('fear-scare'); }); await ptr(true, cg.x, cg.y); await step(2); await ptr(false, cg.x, cg.y); check('chain: a tap still shoots', await sc((sc, k) => !!k.sides.player.scare));
}
if (PART === 'wail') {
  await start('silence', 'fire');
  // The passive.
  const ask = async (x) => { await sc((sc, k, x) => { sc.player.setPosition(x, 320); sc.npc.setPosition(860, 320); }, x); await step(70); return sc((sc, k) => { const h = sc.player.hp; sc.player.takeDamage(100, { source: sc.npc }); const took = h - sc.player.hp; sc.player.hp = 5000; return { took, dread: k.sides.player.dread }; }); };
  await shot('w-mid'); const far = await ask(80); await shot('w-far'); const near = await ask(780); await shot('w-near'); check('passive: tough far away, not beside them', far.dread > 0.98 && far.took < 70 && near.dread < 0.02 && near.took >= 95, { far, near });
  // The wail, by its key.
  await sc((sc, k) => { sc.player.setPosition(300, 320); sc.npc.setPosition(520, 320); sc.input.activePointer.worldX = 520; k.victims.clear(); });
  await page.mouse.move(520, 320); await step(2); await page.keyboard.down('Shift'); await step(2); await page.keyboard.up('Shift');
  check('wail: SHIFT starts it, and you are rooted', await sc((sc, k) => !!k.sides.player.wail && k.isPlayerControlLost())); await sc((sc, k) => { k.sides.player.wail.ang = 0; }); await step(120); await shot('w-charge');
  const h0 = await sc((sc) => sc.npc.hp); await step(74); await shot('w-cone'); const w = await sc((sc, k) => { const q = k.sides.player.souls[0]; return { dmg: 0, hp: sc.npc.hp, fear: k.fearOf(sc.npc), soul: q && { x: q.x, y: q.y }, n: sc.enemies.length }; }); check('wail: damage, fear and a soul out behind them', w.hp < h0 && w.fear > 45 && w.soul?.x > 600 && w.n === 2, { ...w, dmg: h0 - w.hp });
  const hits = await sc((sc, k) => { sc.player.setPosition(300, 320); const q = k.sides.player.souls[0], a = sc.npc.hp; q.body.takeDamage(100, { source: sc.player }); return a - sc.npc.hp; }); check('soul: takes half', hits >= 45 && hits <= 70, hits); await step(30);
  const alone = await sc((sc) => { const a = sc.npc.hp; sc.npc.takeDamage(40, { source: sc.player }); return a - sc.npc.hp; }); await step(30);
  const h1 = await sc((sc) => sc.npc.hp); await sc((sc, k) => { const q = k.sides.player.souls[0]; sc.npc.takeDamage(40, { source: sc.player }); q.body.takeDamage(40, { source: sc.player }); }); await step(4); await shot('w-both'); const both = h1 - await sc((sc) => sc.npc.hp); check('both at once: 1 + half + half', both >= alone * 1.9 && both <= alone * 2.2, { alone, both });
  const h2 = await sc((sc) => sc.npc.hp); await sc((sc, k) => { k.doScare('player', 700, 320); }); await step(60); check('jumpscare through both', h2 - await sc((sc) => sc.npc.hp) > 40, h2 - await sc((sc) => sc.npc.hp));
  await sc((sc) => { sc.npc.setPosition(520, 540); }); await step(330); const end = await sc((sc, k) => ({ x: sc.npc.x, y: sc.npc.y, souls: k.sides.player.souls.length, n: sc.enemies.length })); check('snap: the body is back at its soul, and the soul is gone', Math.abs(end.x - w.soul.x) < 12 && Math.abs(end.y - w.soul.y) < 12 && !end.souls && end.n === 1, end);
  // On you.
  await start('fire', 'silence'); await sc((sc, k) => { sc.npc.setPosition(500, 320); k.doWail('npc', 300, 320); }); await step(196); const me = await sc((sc, k) => ({ parts: sc.player.bodySections.length, group: sc.playerParts.getLength(), souls: k.sides.npc.souls.length })); check('wail on you: your soul is a part of you', me.parts === 1 && me.group === 1 && me.souls === 1, me); await shot('w-me');
  await step(450); check('and it comes back', await sc((sc, k) => !sc.player.bodySections.length && !sc.playerParts.getLength() && !k.sides.npc.souls.length));
}
const over = (key) => ev((key) => { const s = window.game.scene.getScene(key); return s.sys.isActive(); }, key), scn = (key, f, ...a) => ev((key, src, a) => (new Function('return (' + src + ')'))()(window.game.scene.getScene(key), ...a), key, f.toString(), a);
if (PART === 'office') {
  await start('fire', 'silence'); const t0 = Date.now(); const cost = await ev(async () => { const m = await import('/src/night/duel/HauntArt.ts'); const s = window.game.scene.getScene('ArenaScene'); const t = performance.now(); while (m.artReady() < 1) m.bakeAhead(s, 200); const a = performance.now() - t; m.bakeAhead(s, 1e6); return [Math.round(a), Math.round(performance.now() - t)]; }); console.log('  office painted in, and with the lunges (ms):', cost, Date.now() - t0);
  await sc((sc, k) => { k.doHaunt('npc'); }); await step(20); check('the office opens over the fight, which stops', await over('HauntOfficeScene') && await sc((sc) => sc.physics.world.isPaused && !sc.input.enabled && sc.player.fearNight)); await shot('o-brief');
  await page.keyboard.press('Space'); await step(60); check('SPACE starts the clock', await scn('HauntOfficeScene', (s) => s.mode === 'play' && s.night.t > 0.3));
  check('nothing else reaches you', await sc((sc) => { const h = sc.player.hp; sc.player.takeDamage(50, { source: sc.npc }); return sc.player.hp === h; }));
  await scn('HauntOfficeScene', (s) => { s.duel.bot = null; const n = s.night; for (const m of n.pack) m.rest = 0; n.order('longlegs', 0); n.order('skitter', 1); n.order('sprinter', 1); }); await step(120); await scn('HauntOfficeScene', (s) => { s.office.yaw = -0.5; s.night.door('right'); }); await step(20); await page.mouse.move(480, 300); await shot('o-play');
  const h0 = await sc((sc) => sc.player.hp); await step(260); const b = await scn('HauntOfficeScene', (s) => ({ bites: s.duel.bitten, mode: s.mode })); const h1 = await sc((sc) => sc.player.hp); check('what gets in hurts, and the night goes on', b.bites.length > 0 && h1 < h0 && h0 - h1 >= 26, { ...b, dmg: h0 - h1 });
  await step(60); await page.keyboard.down('KeyA'); await step(3); await page.keyboard.up('KeyA'); check('A works the left door', await scn('HauntOfficeScene', (s) => s.night.doors.left.at > s.night.t - 1));
  for (let i = 0; i < 4; i++) await step(700); check('six: the fight goes on as it was', !(await over('HauntOfficeScene')) && await sc((sc, k) => !k.night && !sc.physics.world.isPaused && sc.input.enabled && sc.input.keyboard.enabled && !sc.player.fearNight && !sc.npc.fearNight));
  // Killed at the desk.
  await sc((sc, k) => { sc.player.hp = 5; k.startNight('npc', sc.player); }); await step(10); await sc((sc, k) => { k.nightBite('npc', sc.player, 'sprinter'); }); await step(5); check('dying in the chair shuts it all', !(await over('HauntOfficeScene')) && await sc((sc, k) => !k.night));
}
if (PART === 'map') {
  await start('silence', 'fire'); await sc((sc, k) => { k.doHaunt('player'); }); await step(20); check('the map opens, and the fight stops', await over('HauntMapScene') && await sc((sc) => sc.physics.world.isPaused)); await shot('m-wait'); await step(250);
  check('the night starts by itself', await scn('HauntMapScene', (s) => s.duel.started)); await page.keyboard.press('KeyD'); await step(3); check('1 and D: Longlegs goes right', await scn('HauntMapScene', (s) => s.duel.night.pack[0].out && s.duel.night.pack[0].side === 'right'));
  await step(110); await page.keyboard.press('Digit3'); await step(2); await page.mouse.click(268, 525); await step(3); check('3 and a click on a grate: the Skitter goes there', await scn('HauntMapScene', (s) => s.duel.night.pack[2].active && s.duel.night.pack[2].grate === 0)); await step(60); await shot('m-play'); await step(120); await page.keyboard.press('Digit2'); await page.keyboard.press('KeyA'); await step(100); await shot('m-play2');
  const h0 = await sc((sc) => sc.npc.hp); await scn('HauntMapScene', (s) => { s.duel.bot = null; const n = s.duel.night; for (const d of ['left', 'right']) n.door(d, false); }); for (let i = 0; i < 5; i++) { await scn('HauntMapScene', (s) => { for (const [i, id] of ['longlegs', 'sprinter', 'skitter', 'twins', 'lightsout'].entries()) s.duel.order(id, i % 2); }); await step(230); }
  await shot('m-late'); const r = await sc((sc) => sc.npc.hp); check('with nobody at the doors they get in, and it hurts', h0 - r > 50, h0 - r); for (let i = 0; i < 3; i++) await step(700); check('it ends', !(await over('HauntMapScene')) && await sc((sc, k) => !k.night && !sc.physics.world.isPaused));
}
if (PART === 'net') {
  // Two ends of one night, tied together by hand.
  await start('fire', 'silence'); const r = await ev(async () => {
    const { HauntDuel } = await import('/src/night/duel/HauntDuel.ts'); let map, office, bites = [], said = 0; const base = { remote: true, level: 3, alive: () => true };
    office = new HauntDuel({ ...base, seat: 'office', bite: () => bites.push('WRONG'), send: (m) => { said++; map.receive(m); } }); map = new HauntDuel({ ...base, seat: 'map', bite: (b) => bites.push(b), send: (m) => office.receive(m) });
    office.wait(0.3); const before = map.started; office.started = true; const tick = (n) => { for (let i = 0; i < n; i++) { office.think(0.05); office.night.update(0.05); office.settle(0.05); map.settle(0.05); } }; tick(20); const after = map.started; map.order('longlegs', 1); tick(60); const seen = map.view.mons.longlegs.at; tick(130); const got = [...bites]; map.receive('no:9:9'); office.receive('no:x:y'); office.receive('nb:1'); map.receive('nv:1junk'); tick(700); return { before, after, seen, got, done: [office.done, map.done], said, wrong: bites.includes('WRONG') };
  }); check('online: orders go one way, pictures and bites the other, and both ends stop', !r.before && r.after && /8|dR/.test(r.seen) && r.got.includes('longlegs') && r.done.every(Boolean) && !r.wrong, r);
  // Every relay, as the other machine would send it.
  await sc((sc, k) => { k.doCreep('npc'); for (const m of ['fear-st:1', 'fear-tp:300:300:1500', 'fear-td', 'fear-ws:3000']) k.replayNet(m); }); await step(20); await shot('n-relays'); await sc((sc, k) => { k.doCage('npc', 300, 320); for (const m of ['fear-wf:0', 'fear-so:500:320', 'fear-cd:500:300', 'fear-pa:3000', 'fear-fb', 'fear-lv:50', 'fear-js']) k.replayNet(m); }); await step(30);
  const p = await sc((sc, k) => ({ sealed: sc.player.silencedUntil > Date.now(), soul: k.sides.npc.souls.length, hittable: sc.player.bodySections.length, cage: k.sides.npc.cage?.x })); check('relays land', p.sealed && p.soul === 1 && p.hittable === 0, p);
}
if (PART === 'bot') {
  await start('fire', 'silence', false); const n = { wail: 0, stalk: 0, flicker: 0, trap: 0, souls: 0, drag: 0, phantom: 0, night: 0 };
  await sc((sc, k) => { window.__n = { stalk: 0 }; const d = k.doStalk.bind(k); k.doStalk = (o) => { window.__n.stalk++; d(o); }; sc.player.maxHp = sc.npc.maxHp = 1e6; sc.player.hp = sc.npc.hp = 1e6; });
  for (let i = 0; i < 120; i++) { await step(30); const s = await sc((sc, k) => { const s = k.sides.npc; for (const f of [sc.player, sc.npc]) f.hp = 1e6; if (k.night) { k.night.duel.done = true; return { night: 1 }; } return { wail: +!!s.wail, flicker: +k.isFlickering('npc'), trap: +!!s.trap, souls: s.souls.length, drag: +!!s.cage?.goal, phantom: +!!s.scare?.phantom }; }); for (const [k, v] of Object.entries(s)) n[k] += v; if (i === 60) await sc((sc) => { sc.npc.ultCharge = 1e6; }); }
  n.stalk = await ev(() => window.__n.stalk); check('the bot plays all of it', Object.values(n).every((v) => v > 0), n);
}
if (PART === 'focus') {
  await start('silence', 'fire', true, { playerFocus: 'silence-warden' });
  const drag = async () => { await sc((sc, k) => { sc.player.setPosition(200, 320); sc.npc.setPosition(600, 320); k.doCage('player', 600, 320); }); await step(14); await sc((sc, k) => { sc.kits.capturesPointer = () => false; k.sides.player.cage.goal = { x: 260, y: 320 }; }); await step(50); return sc((sc, k) => 600 - k.sides.player.cage.x); };
  const d = await drag(); const ms = await sc((sc, k) => { k.doWail('player', 600, 320); return k.sides.player.wail.ms; }); check('Warden: 340px a second, and 2s to wail over a full cage', Math.abs(d - 272) < 20 && ms === 2000, [d, ms]);
  await start('silence', 'fire', true, { playerFocus: 'silence-stalker' }); await sc((sc, k) => { k.sides.player.trap = { x: 600, y: 320, born: 0 }; k.springTrap('player'); }); check('Stalker: 60 fear from the trap', await sc((sc, k) => Math.round(k.fearOf(sc.npc))) === 60);
  await start('silence', 'fire', true, { playerFocus: 'silence-nightshift' }); await sc((sc, k) => k.doHaunt('player')); await step(4); const n = await sc((sc, k) => { const q = k.night.duel.night, h = sc.npc.hp; k.nightBite('player', sc.npc, 'longlegs'); return [q.length, q.restMult, h - sc.npc.hp]; }); check('Night Shift: 52s, short rests, harder bites', n[0] === 52 && n[1] === 0.75 && n[2] === 45, n);
}
if (PART === 'horde') {
  await start('silence', 'fire', false, { mode: 'invasion', invasionDifficulty: 'normal' }); for (let i = 0; i < 20 && await sc((sc) => sc.enemies.length) < 3; i++) await step(120);
  const n = await sc((sc, k) => { const e = sc.enemies.slice(0, 3); e.forEach((f, i) => { f.roomIndex = sc.invasionKit.mansion?.currentRoom ?? f.roomIndex; f.maxHp = f.hp = 3000; f.body.reset(500 + i * 30, 300 + i * 30); }); sc.player.body.reset(330, 320); const ok = e.filter((f) => k.api.isTargetable(f)).length; k.doHaunt('player'); return { ok, at: [sc.player.x, sc.player.y], fear: k.isFear('player'), n: sc.enemies.length, night: !!k.night, room: !!k.sides.player.haunt, moving: !sc.physics.world.isPaused }; }); check('husks: no office, the doors open here', n.n >= 3 && !n.night && n.room && n.moving, n);
  const h = await sc((sc, k) => { const e = sc.enemies.slice(0, 3), a = e.map((f) => f.hp); k.hauntHurt(k.sides.player.haunt, 10, 5); return e.map((f, i) => a[i] - f.hp); }); check('what gets in bites the ones beside them', h.filter((x) => x > 0).length === 3, h);
  await sc((sc, k) => { sc.player.setPosition(330, 320); sc.enemies.slice(0, 3).forEach((f, i) => f.body.reset(500, 300 + i * 25)); k.beginWail('player', 1, 0); }); await step(3); const w = await sc((sc, k) => ({ souls: k.sides.player.souls.length, n: sc.enemies.length })); check('every one of them loses its soul', w.souls >= 3 && w.souls <= 6, w); await shot('h-wail'); await step(460); check('and gets it back', await sc((sc, k) => k.sides.player.souls.length === 0 && sc.enemies.every((e) => e.active)));
}
console.log(bad ? `${PART}: ${bad} wrong` : `${PART}: all good`); await browser.close(); process.exit(bad ? 1 : 0);
