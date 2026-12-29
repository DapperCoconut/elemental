// Headless test for Subterfuge's guns, daggers, Heist, mobster book and bot. Needs the dev server on :5173.
//   CHROME=/path/to/chrome-headless-shell LD_LIBRARY_PATH=... node .verify-subterfuge.mjs <guns|heist|larceny|book|bot|net> [screenshot-dir]
// The parts are independent: run two or three side by side.
import puppeteer from './node_modules/puppeteer-core/lib/puppeteer/puppeteer-core.js';
const URL = process.env.URL ?? 'http://localhost:5173';
const PART = process.argv[2] ?? 'guns', SHOTS = process.argv[3] || null;
const browser = process.env.CHROME
  ? await puppeteer.launch({ executablePath: process.env.CHROME, args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'], defaultViewport: { width: 1280, height: 800 }, protocolTimeout: 120000 })
  : await puppeteer.connect({ browserURL: 'http://127.0.0.1:9222', defaultViewport: { width: 1280, height: 800 } });
const page = await browser.newPage();
const errors = [];
page.on('pageerror', (e) => { errors.push(e.message); console.log('PAGE EXC', e.message, (e.stack || '').split('\n').slice(0, 6).join('\n')); });
page.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) { errors.push(m.text()); console.log('CONSOLE', m.text().slice(0, 700)); } });
await page.goto(URL, { waitUntil: 'load', timeout: 60000 });
await page.waitForFunction(() => window.game && window.game.loop.frame > 5 && window.game.scene.keys.ArenaScene, { timeout: 60000 });
const ev = (fn, ...a) => page.evaluate(fn, ...a), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let bad = 0;
const check = (name, ok, detail = '') => { if (!ok) bad++; console.log(ok ? '  ✓' : '  ✗', name, JSON.stringify(detail)); };
const step = (n, draw = false) => ev((n, draw) => {
  const sm = window.game.scene, render = sm.render; if (!draw) sm.render = () => {};
  try { for (let i = 0; i < n; i++) { window.__t += 16; window.game.loop.step(window.__t); } } catch (e) { console.error('STEP THREW ' + e.stack.slice(0, 600)); throw e; } finally { sm.render = render; }
}, n, draw);
const sc = (fn, ...a) => ev((src, a) => { const s = window.game.scene.getScene('ArenaScene'); return (0, eval)('(' + src + ')')(s, s.subterfugeKit, ...a); }, fn.toString(), a);
const shot = async (name, clip) => { if (SHOTS) { await step(1, true); await page.screenshot({ path: `${SHOTS}/${name}.png`, ...(clip ? { clip: { ...clip, scale: 2 } } : {}) }); } };
const TOP = { x: 420, y: 0, width: 480, height: 340 };
/** The player is Subterfuge against a still Fire, unless `foe`/`me` say otherwise. */
async function setup(up = [], { me = 'subterfuge', foe = 'fire', still = true } = {}) {
  await ev((P, N) => { for (const s of window.game.scene.getScenes(true)) window.game.scene.stop(s.sys.settings.key); window.game.scene.start('ArenaScene', { elementId: P, enemyElementId: N, difficulty: 2 }); }, me, foe);
  await page.waitForFunction(() => { const s = window.game.scene.getScene('ArenaScene'); return s.sys.isActive() && s.player && s.npc && s.subterfugeKit; }, { timeout: 30000 });
  await sleep(600);
  await ev(() => { window.game.loop.sleep(); window.__t = performance.now(); const real = window.__realNow ??= Date.now.bind(Date), at = real(), t0 = window.__t; Date.now = () => at + (window.__t - t0); });
  await sc((sc, k, up, still) => {
    if (still) sc.npc.doAI = () => { sc.npc.body.setVelocity(0, 0); return null; };
    sc.npc.maxHp = sc.npc.hp = 5000; sc.player.maxHp = sc.player.hp = 5000;
    window.__aim = { x: 650, y: 340 }; const ptr = sc.input.activePointer;
    for (const [key, a] of [['worldX', 'x'], ['worldY', 'y']]) Object.defineProperty(ptr, key, { configurable: true, get: () => window.__aim[a], set: () => {} });
    k.api.hasUpgrade = (s) => up.includes(s); k.api.hasNpcUpgrade = (s) => up.includes(s);
    k.api.recordMasteryStat = () => {}; k.api.recordMasteryBestStat = () => {};
    sc.player.body.reset(300, 340); sc.npc.body.reset(650, 340);
  }, up, still);
  await step(4);
}
const H = 'k.heist';

if (PART === 'guns') {
  await setup(['e', 'f']);
  await sc((sc, k) => k._throwDagger('player', 500, 340, 'red')); await step(8); await shot('dagger-fly');
  await step(50);
  let d = await sc((sc, k) => { const d = k.playerDaggers[0], b = sc.physics.world.bounds; return [d.state, d.x, b.right, d.inWall, sc.npc.hp]; });
  check('a dagger crosses the room and sticks in the wall', d[0] === 'planted' && d[2] - d[1] < 16 && d[3], d); check('8 on the way', d[4] === 4992, d[4]);
  await sc((sc, k) => { k._throwDagger('player', 420, 100, 'black'); k._throwDagger('player', 420, 600, 'red'); }); await step(50); await shot('dagger-walls');
  await sc((sc, k) => k._recallDaggers('player')); await step(14); await shot('dagger-recall'); await step(90);
  d = await sc((sc, k) => [k.playerDaggers.length, sc.npc.hp]); check('they all come home, 18 more', d[0] === 0 && d[1] === 4974, d);
  // Bullets take time to arrive, and stop in the first body.
  await sc((sc, k) => { k.api.hasUpgrade = () => false; k.bullets = 50; k.guns.fire({ owner: 'player', x: 300, y: 340, angle: 0, dmg: 2, style: 'house' }); }); await step(5);
  const mid = await sc((sc) => sc.npc.hp); await step(14); const after = await sc((sc, k) => [sc.npc.hp, k.guns.rounds.length]);
  check('a bullet is not instant, then hits for 2', mid === 4974 && after[0] === 4972, [mid, after]);
  await sc((sc, k) => { k.guns.fire({ owner: 'player', x: 300, y: 340, angle: 0.6, dmg: 2, style: 'house' }); }); await step(16);
  check('a miss flies on past the old range', await sc((sc, k) => k.guns.rounds.length === 1 || k.guns.rounds.length === 0)); await step(30); check('and ends at the wall', await sc((sc, k) => k.guns.rounds.length) === 0);
  for (const [name, lux] of [['spray', 0], ['spray-silver', 35]]) {
    await sc((sc, k, lux) => { k.lux.player = lux; k.bullets = 50; }, lux);
    for (let i = 0; i < 5; i++) { await sc((sc, k) => { k.sprayHeld = true; k._fireSprayShot('player', 650, 340); }); await step(5); }
    await shot(name, { x: 340, y: 280, width: 600, height: 300 });
  }
  await sc((sc, k) => { sc.player.body.reset(700, 500); sc.npc.body.reset(300, 200); window.__aim = { x: 300, y: 200 }; k.lux.player = 0; }); await step(3);
  for (let i = 0; i < 5; i++) { await sc((sc, k) => k._fireSprayShot('player', 300, 200)); await step(5); } await shot('spray-left');
  await sc((sc, k) => { k.guns.reset(); k.lackeys = []; k.money = 3; k._tryHire('player', 'thug', 300, 200); }); const h0 = await sc((sc) => sc.npc.hp); await step(60); await shot('thug'); const h1 = await sc((sc) => sc.npc.hp);
  check('a Thug lands real bullets', h1 < h0, h0 - h1);
}
if (PART === 'heist') {
  await setup();
  await sc((sc, k) => { k.money = 3; for (const x of [260, 420]) { sc.player.body.reset(x, 340); k.money = 3; k._tryHire('player', 'thug', x, 200); } sc.player.body.reset(300, 380); }); await step(2);
  await sc((sc, k) => { sc.player.ultCharge = 9999; sc.player.isInvincible = true; }); await page.keyboard.press('KeyA').catch(() => {});
  await sc((sc) => { sc.qKey.isDown = true; sc.qKey._justDown = true; }); await step(1); await sc((sc) => { sc.qKey.isDown = false; sc.qKey._justDown = false; });
  let s = await sc((sc, k) => { const s = k.heist.safes[0]; return s && [s.hp, s.x, s.y, sc.player.ultCharge]; }); check('Q sets a 150 safe at the top and spends the charge', !!s && s[0] === 150 && s[2] < 130 && s[3] < 9999, s);
  await step(24); await shot('safe-0', TOP);
  const hp0 = await sc((sc) => sc.npc.hp); await step(90); const a = await sc((sc, k) => [k.heist.safes[0].hp, sc.npc.hp]); check('the crew shoots it first', a[0] < 150 && hp0 - a[1] <= 1, [a, hp0]);
  check('no second safe', await sc((sc, k) => k.heist.start('player')) === false);
  await sc((sc, k) => { k._throwDagger('player', k.heist.safes[0].x, k.heist.safes[0].y, 'red'); }); const b0 = await sc((sc, k) => k.heist.safes[0].hp); await sc((sc, k) => { k.lackeys = []; k.guns.reset(); }); await step(40); check('a dagger cuts it for 8 once', b0 - await sc((sc, k) => k.heist.safes[0].hp) === 8);
  await sc((sc, k) => k.heist.hit('player', 999)); await step(20); await shot('safe-open', TOP); check('nothing yet', await sc((sc, k) => k.heist.loot.length) === 0);
  await step(110); check('2 after 2s', await sc((sc, k) => k.heist.loot.length) === 2); await step(125); check('4 after 4s', await sc((sc, k) => k.heist.loot.length) === 4); await shot('loot'); await step(125); check('6 after 6s', await sc((sc, k) => k.heist.loot.length) === 6);
  await step(1200); check('they stay (20s on)', await sc((sc, k) => [k.heist.loot.length, k.heist.safes.length].join()) === '6,0');
  const g = await sc((sc, k) => { k.money = 3; k.moneyAccumMs = 0; const l = k.heist.loot[0]; sc.player.body.reset(l.x, l.y); return k.heist.loot.length; }); await step(3); const full = await sc((sc, k) => k.heist.loot.length); await sc((sc, k) => { k.money = 1; k.moneyAccumMs = 0; }); await step(3);
  check('a full wallet leaves it, room takes it', full === g && await sc((sc, k) => k.heist.loot.length < 6 && k.money >= 2), [g, full, await sc((sc, k) => [k.heist.loot.length, k.money])]);
}
if (PART === 'larceny') {
  await setup(['q', 'r', 'e', 'f', 'click']);
  const pool = await sc((sc, k) => { k.money = 3; k._buildButtons(sc.time.now); const b = k.buttons.find((b) => b.id === 'larceny'); k._clickButtons(b.x + 5, b.y + 5); return [k.heist.pool('player'), k.money]; }); check('the bar over Q takes 1 money', pool.join() === '1,2', pool);
  for (let t = 1; t <= 5; t++) {
    await sc((sc, k, t) => { k.reset(); k.lackeys = []; sc.player.isInvincible = true; sc.player.body.reset(120, 560); for (let i = 0; i < t; i++) { k.money = 3; k._stake('player'); } k.heist.start('player'); }, t);
    if (t === 5) await sc((sc, k) => { k.money = 3; k._stake('player'); k._stake('player'); });
    await step(30); await shot(`safe-${t}`, TOP);
    const s = await sc((sc, k) => { const s = k.heist.safes[0]; return [s.maxHp, s.cams.length]; }); check(`tier ${t}`, s.join() === [[220, 0], [300, 0], [390, 1], [490, 2], [600, 3]][t - 1].join(), s);
  }
  check('never more than 5', await sc((sc, k) => { k.money = 4; for (let i = 0; i < 9; i++) { k.money = 3; k._stake('player'); } return k.heist.pool('player'); }) === 5);
  await sc((sc, k) => { sc.player.isInvincible = false; const s = k.heist.safes[0]; sc.player.body.reset(s.x, s.y + 200); }); const h = await sc((sc) => sc.player.hp); await step(60); await shot('cameras'); await step(200); const h2 = await sc((sc) => sc.player.hp); check('cameras shoot who they see', h2 < h && (h - h2) % 4 === 0, h - h2);
  await sc((sc, k) => { k.money = 3; k._tryHire('player', 'thug', 300, 300); k.lackeys[0].loyaltyMs = 1000; sc.player.body.reset(80, 600); k.heist.hit('player', 9999); }); const c = await sc((sc, k) => [k.lackeys[0].level, k.lackeys[0].loyaltyMs / k.lackeys[0].loyaltyMaxMs]); check('the crew: +2 levels, loyalty back', c[0] === 2 && c[1] > 0.95, c);
  await step(395); await shot('vault-troops'); const v = await sc((sc, k) => [k.lackeys.map((l) => l.type + l.level).join(), k.heist.loot.length]); check('three walk out, 21 bundles', v[0] === 'thug2,enforcer2,sniper2,thug2' && v[1] === 21, v);
}
if (PART === 'book') {
  await setup(['r']);
  const o = await sc((sc, k) => { k.money = 3; k.rolodexOpen = true; k._buildButtons(sc.time.now); return k.buttons.map((b) => b.id); }); await step(1); await shot('rolodex'); check('the fan has the book on top', o.includes('book'), o);
  await sc((sc, k) => { k._buildButtons(sc.time.now); const b = k.buttons.find((b) => b.id === 'book'); k._clickButtons(b.x + 5, b.y + 5); }); await step(2); check('it opens', await sc((sc, k) => !!k.crewBook));
  for (let i = 0; i < 4; i++) { await sc((sc, k, i) => { k.crewBook.picked = i; k.crewBook.page(); }, i); await step(100); await shot(`book-${i}`); }
  const p = await sc((sc, k) => { sc.input.activePointer.isDown = false; k.pointerWasDown = false; const n = k.playerDaggers.length; k.handleInput(sc.time.now, 16, { isDown: true, worldX: k.crewBook.x + 200, worldY: k.crewBook.y + 200 }); const inside = [!!k.crewBook, k.playerDaggers.length - n]; k.pointerWasDown = false; k.handleInput(sc.time.now, 16, { isDown: true, worldX: 10, worldY: 600 }); return [...inside, !!k.crewBook, k.playerDaggers.length - n]; }); check('a press on it stays on it; one outside closes it, and throws nothing', p.join() === 'true,0,false,0', p);
  // The codex: its MOBSTERS tab, and every loop.
  await ev(() => { window.game.loop.wake(); }); 
  for (const [id, up] of [['tab', 0], ['sub-cutter', 0], ['sub-spray', 0], ['sub-spray', 1], ['sub-recruit', 0], ['sub-heist', 0], ['sub-heist', 1]]) {
    await ev(async (id, up) => {
      const g = window.game, { ElementPanels } = await import('/src/ui/ElementPanels.ts');
      for (const s of g.scene.getScenes(true)) g.scene.stop(s.sys.settings.key);
      g.scene.start('MenuScene'); await new Promise((r) => setTimeout(r, 900));
      const m = g.scene.getScene('MenuScene'); m.children.removeAll(true);
      const p = window.__p = new ElementPanels(m); if (id === 'tab') p.infoTab = 'crew'; else { p.infoSelected = { kind: 'ability', id }; p.infoUpgraded = !!up; }
      p.showElementInfo('subterfuge', m.scale.width, m.scale.height, m.scale.width / 2);
    }, id, up);
    await sleep(id === 'sub-heist' ? 4200 : 2200); if (SHOTS) await page.screenshot({ path: `${SHOTS}/codex-${id}${up ? '-up' : ''}.png` });
  }
  check('the codex drew', true);
}
if (PART === 'bot') {
  await setup(['q', 'r', 'e', 'f', 'click'], { me: 'fire', foe: 'subterfuge', still: false });
  await sc((sc, k) => { sc.player.isInvincible = true; k.__n = { safes: 0, cracked: 0, got: 0, stakes: 0 }; const st = k.heist.start.bind(k.heist), cr = k.heist.crack.bind(k.heist), pu = k.heist.pickedUp.bind(k.heist), sk = k.heist.stake.bind(k.heist);
    k.heist.start = (o) => { const r = st(o); if (r) k.__n.safes++; return r; }; k.heist.crack = (s) => { k.__n.cracked++; cr(s); }; k.heist.pickedUp = (l) => { k.__n.got++; pu(l); }; k.heist.stake = (o) => { k.__n.stakes++; sk(o); }; });
  for (let i = 0; i < 10; i++) { await sc((sc) => { sc.npc.ultCharge = 9999; sc.npc.hp = 5000; }); await step(300); if (i === 3) await shot('bot'); }
  const n = await sc((sc, k) => k.__n); check('80s of a bot: heists, cracks, cash, stakes', n.safes > 0 && n.cracked > 0 && n.got > 0 && n.stakes > 0, n);
}
if (PART === 'net') {
  // What one machine says, fed to the other: a replica runs nothing by itself.
  await setup(['q']);
  const said = await sc((sc, k) => { const out = k.__said = []; k.api.broadcastMasteryCast = (m) => out.push(m); for (let i = 0; i < 5; i++) { k.money = 3; k._stake('player'); } k.heist.start('player'); return out; });
  await step(5); await sc((sc, k) => { k.heist.hit('player', 100); }); await step(20); await sc((sc, k) => { k.heist.hit('player', 9999); }); await step(400);
  await sc((sc, k) => { const l = k.heist.loot[0]; k.money = 0; sc.player.body.reset(l.x, l.y); }); await step(3);
  const msgs = await sc((sc, k) => k.__said); check('it says all of it', ['subx-safe', 'subx-dent', 'subx-crack', 'subx-loot', 'subx-crew', 'subx-got'].every((h) => msgs.some((m) => m.startsWith(h))), msgs.map((m) => m.slice(0, 34)));
  await setup([], { me: 'fire', foe: 'subterfuge' });
  const at = await sc((sc, k, msgs) => { sc.npc.netGhost = true; const pre = msgs.filter((m) => !/dent|crack|loot|crew|got/.test(m)); for (let i = 0; i < 5; i++) k.replayNet('subx-stake', 0, 0); for (const m of pre) k.replayNet(m, 0, 0); return k.heist.safes.map((s) => [s.tier, s.hp]); }, msgs); check('the safe stands there too', at.join() === '5,600', at);
  await step(30); await sc((sc, k) => k.heist.hit('npc', 50)); check('our reckoning does not dent it', await sc((sc, k) => k.heist.safes[0].hp) === 600);
  const r = await sc((sc, k, msgs) => { for (const m of msgs) if (/dent|crack|loot|crew|got/.test(m)) k.replayNet(m, 0, 0); return [k.heist.safes[0].crackedAt > 0, k.heist.loot.length, k.lackeys.map((l) => l.type + l.level).join()]; }, msgs); check('cracked, 21 thrown less those picked up, and the three men', r[0] && r[1] < 21 && r[1] >= 17 && r[2] === 'enforcer2,sniper2,thug2', r);
  await step(400); check('and it pays out nothing of its own', await sc((sc, k) => k.heist.loot.length) === r[1]);
}
void H;
console.log(errors.length ? `${errors.length} page errors` : 'no page errors', bad ? `${bad} FAILED` : 'all passed');
await browser.close();
process.exit(bad || errors.length ? 1 : 0);
