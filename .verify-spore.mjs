// Spore's upgrades and field. node .verify-spore.mjs <field|click|mines|eat|break|bot|net|look>, against the dev server on :5173. Parts run side by side (four at a time).
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'fs';
const part = process.argv[2] ?? 'field', out = process.env.OUT ?? '.';
const b = await puppeteer.launch({ executablePath: process.env.HOME + '/.cache/ms-playwright/chromium_headless_shell-1228/chrome-headless-shell-linux64/chrome-headless-shell', args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'], defaultViewport: part === 'look' ? { width: 1920, height: 1280 } : { width: 960, height: 640 }, protocolTimeout: 60000 });
const page = await b.newPage(), errs = [];
let bad = 0;
const ok = (name, pass, info) => { if (!pass) bad++; console.log(pass ? 'ok  ' : 'FAIL', name, JSON.stringify(info) ?? ''); };
page.on('pageerror', (e) => errs.push(e.message + ' ' + (e.stack ?? '').split('\n').slice(1, 4).join(' < ')));
await page.goto('http://localhost:5173', { waitUntil: 'domcontentloaded', timeout: 30000 });
await page.waitForFunction(() => window.game?.scene.getScenes(true).some((s) => s.scene.key === 'TitleScene'), { timeout: 40000 });
await page.evaluate(async () => {
  (await import('/src/data/CheatSave.ts')).createCheatSave(); (await import('/src/data/Cheats.ts')).setCheatMode?.(true);
  const g = window.game; g.loop.raf.stop(); g.loop.smoothStep = false; window.__t = g.loop.now;
  const t0 = window.__t, d0 = Date.now(); Date.now = () => d0 + (window.__t - t0);
  const sm = g.scene, r = sm.render.bind(sm); window.__draw = false; // Phaser drops this flag at the end of a render; without it a scene change queued in `update` never drains.
  sm.render = (x) => { if (window.__draw) r(x); else sm.isProcessing = false; };
  window.step = (n) => { for (let i = 0; i < n; i++) { window.__draw = i === n - 1 && !window.__blind; window.__t += 16; g.loop.step(window.__t); } };
  window.go = (key, data) => { const a = sm.getScenes(true); for (const s of a.slice(1)) sm.stop(s.scene.key); a[0].scene.start(key, data); window.step(8); return sm.getScene(key); };
});
// A step: the arena `A`, the kit `K`, the player's side `S`. `run(n)` steps with both pinned; `took` is what the foe was dealt, before mitigation.
const DUEL = { elementId: 'spore', enemyElementId: 'fire', difficulty: 3 };
const at = (js, d = DUEL) => page.evaluate(({ js, d }) => new Function('_duel', `
  const A = window.go('ArenaScene', _duel), K = A.kits.get('spore'), me = A.player, foe = A.npc, S = K.sides.player, N = K.sides.npc;
  const ptr = A.input.activePointer; const put = (x, y) => { ptr.x = ptr.position.x = x; ptr.y = ptr.position.y = y; ptr.updateWorldPoint(A.cameras.main); return [ptr.worldX, ptr.worldY]; };
  const aim = (x, y) => { const [ax, ay] = put(0, 0), [bx, by] = put(1000, 1000); put((x - ax) / (bx - ax) * 1000, (y - ay) / (by - ay) * 1000); };
  const gear = (who, slots, focus = '') => { const a = K.api, h = a.hasUpgrade.bind(a), hf = a.hasFocus.bind(a);
    Object.defineProperty(a, 'hasUpgrade', { configurable: true, value: (o, s) => (o === who ? slots.includes(s) : h(o, s)) });
    Object.defineProperty(a, 'hasFocus', { configurable: true, value: (o, id) => (o === who ? id === 'spore-' + focus : hf(o, id)) }); };
  gear('player', []); gear('npc', []);
  let took = []; const td = foe.takeDamage.bind(foe); foe.takeDamage = (n, o) => { took.push(n); return td(n, o); };
  const sum = () => { const v = took.reduce((x, y) => x + y, 0); took = []; return v; };
  const pin = { me: [300, 320], foe: [500, 320] };
  const run = (n, each) => { window.__blind = true; for (let i = 0; i < n; i++) { for (const [f, p] of [[me, pin.me], [foe, pin.foe]]) { if (p) f.body.reset(...p); f.hp = f.maxHp; } if (i === n - 1) window.__blind = false; window.step(1); if (each?.(i)) break; } };
  const plant = (o, x, y) => { const d = K.realDrone(o); d.x = d.tx = x; d.y = d.ty = y; d.scatter = false; d.pop = 1; d.planting = false; d.frontFx = []; return d; };
  aim(500, 320); run(20); took = []; ` + js)(d), { js, d }).catch((e) => { errs.push('step: ' + e.message.split('\n').slice(0, 4).join(' < ')); return null; });
const ALL = `['click', 'e', 'r', 'f', 'q']`;
if (part === 'field') {
  const r = await at(`const w = A.scale.width; const f = K.field, b = K.api.bounds; const has = (x, y) => f.some((m) => Math.abs(m.x - x) < 0.01 && Math.abs(m.y - y) < 0.01);
    let bare = 0, n = 0; for (let x = b.left + 10; x < b.right; x += 20) for (let y = b.top + 10; y < b.bottom; y += 20) { n++; if (!K.patchesFx.some((p) => ((x - p.x) / p.rx) ** 2 + ((y - p.y) / p.ry) ** 2 < 1)) bare++; }
    foe.doAI = () => null; K.doShellGame('player'); run(170); const ds = K.drones.filter((d) => d.owner === 'player'); const inPatch = ds.filter((d) => K.patchesFx.some((p) => ((d.x - p.x) / p.rx) ** 2 + ((d.y - p.y) / p.ry) ** 2 < 1.05)).length;
    return { count: f.length, patches: K.patchesFx.length, sym: f.every((m) => has(w - m.x, m.y)), kinds: new Set(f.map((m) => m.look.cap)).size, bare: bare / n, drones: ds.length, inPatch, same: ds.every((d) => f.some((m) => m.look.cap === d.look.cap && m.look.shape === d.look.shape)) };`);
  ok('patches, three kinds, half the floor bare, the same seen from either side', r && r.sym && r.kinds === 3 && r.bare > 0.5 && r.count < 330 && r.patches >= 12, r);
  ok('decoys hide in patches and look like the field', r && r.drones === 4 && r.inPatch === 4 && r.same, r);
}
if (part === 'click') {
  let r = await at(`const go = (y) => { run(3); const d = plant('player', 400, y); d.hp = 20; took = []; K.clouds = []; K.fx = []; K.doBurst('player', 500, 320); return [took[0], d.hp, K.fx[0].red, K.clouds.every((c) => !!c.red), d.flash]; };
    const bare = go(326); gear('player', ['click']); const thru = go(326), off = go(380); const d = plant('player', 400, 326); d.pop = 0; took = []; K.doBurst('player', 500, 320); const walking = took[0]; const e = plant('player', 700, 326); took = []; K.doBurst('player', 900, 320); return { bare, thru, off, walking, behind: took[0] };`);
  ok('Spore Piercer: 15, heals 8, all of it red, no flash', r && r.thru.join() === '15,28,true,true,0', r?.thru);
  ok('only with it, on the line, planted, and in front of the enemy', r && r.bare.slice(0, 3).join() === '9,20,false' && r.off[0] === 9 && r.walking === 9 && r.behind === 9, r);
  r = await at(`gear('player', []); K.doShellGame('player'); run(150); const none = K.canSwap('player'); gear('player', ['e']); pin.foe = [900, 560]; K.doShellGame('player'); run(160); const d = K.realDrone('player'); d.hp = 31; const at0 = [d.x, d.y, d.look]; const spots = () => K.drones.filter((v) => v.owner === 'player').map((v) => Math.round(v.x) + ':' + Math.round(v.y) + ':' + v.look.shape).sort().join(); const before = spots(); const yes = K.doSwap('player'); const same = before === spots(); run(5); const stay = before === spots();
    return { none, yes, same, stay, moved: Math.hypot(d.x - at0[0], d.y - at0[1]) > 20, hp: d.hp, again: K.doSwap('player'), there: K.drones.some((v) => v.decoy && v.x === at0[0] && v.y === at0[1] && v.look === at0[2]) };`);
  ok('Switcheroo: places traded, nothing seen, health goes along, once', r && !r.none && r.yes && r.same && r.stay && r.moved && r.hp === 31 && !r.again && r.there, r);
}
if (part === 'mines') {
  const r = await at(`pin.foe = [900, 560]; const rmb = (on) => { ptr.buttons = on ? 2 : 0; ptr.rightButtonDown = () => on; }; K.doMine('player'); const m = K.mines[0]; pin.me = [150, 560]; const go = (x, y) => { rmb(false); aim(m.x, m.y - 4); run(2); rmb(true); run(2); aim(x, y); }; const d = plant('player', 700, 200); const x0 = m.x;
    go(500, m.y); run(60); const bare = m.x - x0, drone = Math.abs(d.tx - 700) > 5 || Math.abs(d.ty - 200) > 5; gear('player', ['r']); plant('player', 700, 200); const x1 = m.x; go(700, m.y); run(60); const crept = m.x - x1; const still = Math.hypot(d.tx - 700, d.ty - 200); rmb(false); run(2); const x2 = m.x; run(20); const held = m.x - x2;
    const s = K.field[Math.floor(K.field.length / 2)]; m.x = s.x; m.y = s.y - 6; K.settleMine(m); const cov = m.covered; const p = [[0]]; let open = null; for (let x = 200; x < 800 && !open; x += 10) if (!K.coverAt(x, 330) && !K.patchesFx.some((q) => Math.hypot(q.x - x, q.y - 330) < 80)) open = x; 
    took = []; pin.foe = [m.x, m.y]; run(3); return { bare, drone, crept, still, held, cov, open, boom: took[0], left: K.mines.length };`);
  ok('without it the drag walks the drone', r && r.bare === 0 && r.drone, r);
  ok('Red Herring: the mine creeps 60 a second and stops when let go', r && r.crept > 50 && r.crept < 66 && r.still < 5 && r.held === 0, r);
  ok('covered under a cap, bare in a clearing, still goes off', r && r.cov && r.open && r.boom === 16 && r.left === 0, r);
}
if (part === 'eat') {
  const free = `const live = (n, each) => { window.__blind = true; for (let i = 0; i < n; i++) { if (i === n - 1) window.__blind = false; window.step(1); if (each?.(i)) break; } };`;
  let r = await at(`gear('player', ['f']); ${free} pin.foe = [900, 560]; const d = plant('player', 700, 200); run(625); const bank = S.bank; me.hp = 100; K.killDrone(d); const body = K.larder.remains.map((v) => [v.kind, v.heal, v.owner]); const empt = S.bank; me.body.reset(700, 205); foe.body.reset(900, 560); foe.isInvincible = true; const hs = []; me.isInvincible = true; foe.takeDamage = () => 0; const dt0 = me.hp; let c0 = null; let healed = 0; const hl = me.heal.bind(me); me.heal = (n) => { healed += n; hl(n); }; live(3); c0 = K.larder.carry.player?.heal; live(310); const half = healed; live(330); return { bank, body, empt, c0, half, healed, done: K.larder.carry.player === null };`);
  ok('banks 1 a second and the body gives it back over 10s', r && r.bank > 9 && r.bank < 11 && r.body.length === 1 && r.body[0][1] === Math.floor(r.bank) && r.empt === 0 && r.c0 === r.body[0][1] && r.half >= 4 && r.half <= 6 && r.healed === r.c0 && r.done, r);
  r = await at(`gear('player', []); const d = plant('player', 700, 200); pin.foe = [900, 560]; run(200); const b = S.bank; K.killDrone(d); return [b, K.larder.remains.length];`);
  ok('nothing without it', r && r.join() === '0,0', r);
  r = await at(`gear('player', ['f']); ${free} const mk = (maxHp, x, y) => ({ x, y, active: true, hp: maxHp, maxHp, downed: false }); const husk = mk(100, 400, 400), pal = mk(200, 200, 200); const en = K.api.enemies, h = K.larder.host; h.mortals = () => [{ f: husk, side: 'npc' }, { f: pal, side: 'player' }]; pin.me = [600, 500]; pin.foe = [900, 560]; run(4); husk.hp = 0; husk.active = false; pal.downed = true; h.mortals = () => []; run(4);
    const lie = K.larder.remains.map((v) => [v.kind, Math.round(v.x)]); pin.me = null; me.isInvincible = true; me.body.reset(400, 400); me.hp = me.maxHp - 60; live(3); const a = K.larder.carry.player?.heal; K.larder.carry.player = null; me.body.reset(200, 200); live(3); return { lie, a, b: K.larder.carry.player?.heal, left: K.larder.remains.length };`);
  ok('a fallen foe gives 15, a fallen friend 25', r && r.lie.length === 2 && r.a === 15 && r.b === 25 && r.left === 0, r);
}
if (part === 'break') {
  const r = await at(`const rate = (up, move) => { gear('player', up); const d = plant('player', 300, 200); K.doSporefield('player'); let i = 0; took = []; S.fieldAt = A.time.now; run(150, () => { S.fieldAt = A.time.now; if (move) { i++; K.setTarget(d, i % 120 < 60 ? 700 : 200, 200); if (d.pop > 0) d.pop = 0; } }); const v = sum(); const g = S.smog; K.endField('player'); run(3); return [v, g]; };
    return { bare: rate([], true), still: rate(['q'], false), red: rate(['q'], true) };`);
  ok('Spore Break: red and stronger only while it walks', r && r.bare[0] === r.still[0] && r.red[0] >= r.still[0] * 1.45 && r.red[1] > 0.9 && r.still[1] < 0.1, r);
}
if (part === 'bot') {
  const r = await at(`gear('npc', ${ALL}); me.isInvincible = true; const seen = {}; let V = [0, 0]; const ms = K.mineSpot.bind(K); K.mineSpot = (o) => { me.body.velocity.set(...V); return ms(o); }; const note = (k, v) => { if (v) seen[k] = (seen[k] ?? 0) + 1; }; const sw = K.doSwap.bind(K); K.doSwap = (o) => { const v = sw(o); note('swap', v); return v; }; const dm = K.dragMine.bind(K); K.dragMine = (...a) => { note('herring', 1); dm(...a); };
    window.__blind = true; for (let i = 0; i < 7800; i++) { me.hp = me.maxHp; foe.hp = foe.maxHp * 0.5; foe.ultCharge = i % 1700 < 60 ? 1e4 : 0; const d = K.realDrone('npc'); const hunt = i % 1300 > 900 && d; const chase = i % 1300 < 350; const tx = hunt ? d.x : chase ? foe.x : 480 + Math.sin(i / 90) * 200, ty = hunt ? d.y : chase ? foe.y : 320 + Math.cos(i / 70) * 90; const q = Math.hypot(tx - me.x, ty - me.y) || 1, st = Math.min(q, 3.4); me.body.reset(me.x + (tx - me.x) / q * st, me.y + (ty - me.y) / q * st); V = [(tx - me.x) / q * 200, (ty - me.y) / q * 200]; window.step(1);
      note('red', K.fx.some((e) => e.red && e.owner === 'npc')); note('eat', K.larder.carry.npc); note('smog', K.breaking('npc')); note('bank', N.bank > 3); note('mines', K.mines.length); note('field', N.field); } window.__blind = false; window.step(1); return seen;`, { elementId: 'fire', enemyElementId: 'spore', difficulty: 5 });
  for (const k of ['swap', 'herring', 'red', 'eat', 'smog', 'bank']) ok('the bot plays: ' + k, r?.[k] > 0, r?.[k] ?? 0);
  console.log('     mines', r?.mines, 'field', r?.field);
}
if (part === 'net') {
  let r = await at(`const sent = []; const a = K.api; Object.defineProperty(a, 'isOnline', { configurable: true, get: () => true }); Object.defineProperty(a, 'broadcast', { configurable: true, value: (id) => sent.push(id) }); gear('player', ${ALL}); pin.foe = [800, 560];
    run(80); const d = plant('player', 400, 326); K.doBurst('player', 500, 320); K.doShellGame('player'); run(60); K.doSwap('player'); K.doMine('player'); K.dragMine(K.mines[0], 600, 500, 0.016); S.bank = 20; me.hp = 50; K.killDrone(K.realDrone('player')); K.larder.remains[0].x = 300; K.larder.remains[0].y = 320; window.step(2); return [...new Set(sent.map((s) => s.split(':')[0]))];`);
  ok('the owner tells of everything', r && ['spr-hp', 'spr-e', 'spr-sw', 'spr-mm', 'spr-cg', 'spr-dd'].every((k) => r.includes(k)), r);
  r = await at(`Object.defineProperty(K.api, 'isOnline', { configurable: true, get: () => true }); const sent = []; Object.defineProperty(K.api, 'broadcast', { configurable: true, value: (id) => sent.push(id) }); gear('npc', ${ALL}); const w = K.api.width, say = (id) => K.replayNet(id); run(5); say('spr-pl:300:200:7'); run(80); const d = K.realDrone('npc'); const pos = [Math.round(d.x), w - 300, Math.round(d.y)];
    say('spr-e:300:200:200:400:1:350:300:2:420:200:3'); run(120); const dc = K.drones.find((v) => v.idx === 2); const p2 = [dc.x, dc.y]; say('spr-sw:2'); const sw = d.x === p2[0] && d.y === p2[1]; K.doMine('npc'); say('spr-mm:1:250:300'); const m = K.mines[0]; const mx = [Math.round(m.x), w - 250]; d.hp = 5; sent.length = 0; K.hitDrone(d, 9, me); const dk = sent.slice(); say('spr-cg:300:200:drone'); const carry = K.larder.carry.npc?.kind; const own = 0; return { pos, sw, mx, dk, carry };`, { elementId: 'fire', enemyElementId: 'spore', difficulty: 3 });
  ok('and the other machine shows it, mirrored', r && Math.abs(r.pos[0] - r.pos[1]) < 3 && r.pos[2] === 200 && r.sw && r.mx[0] === r.mx[1] && r.dk.includes('spr-dk') && r.carry === 'drone', r);
}
if (part === 'look') {
  mkdirSync(out, { recursive: true });
  const shot = (n, x = 0, y = 0, w = 960, h = 640) => page.screenshot({ path: `${out}/spore-${n}.png`, clip: { x: x * 2, y: y * 2, width: w * 2, height: h * 2 } });
  await at(`gear('player', ${ALL}); K.doShellGame('player'); run(170); for (const [x, y] of [[300, 420], [480, 200], [420, 320]]) { me.body.reset(x, y); pin.me = [x, y]; K.doMine('player'); run(2); } pin.me = [300, 320]; run(20); K.doBurst('player', 500, 320); run(3); return 1;`); await shot('field');
  await at(`gear('npc', ${ALL}); K.doShellGame('npc'); const s = K.field.filter((m) => Math.abs(m.x - 480) < 90); for (const [x, y] of [[400, 400], [s[3].x, s[3].y - 8], [s[9].x, s[9].y - 8]]) { K.doMine('npc'); const m = K.mines.at(-1); m.x = x; m.y = y; K.settleMine(m); } pin.me = [250, 420]; run(170); me.shroomedUntil = 0; K.doBurst = () => {}; run(170); K.clouds = []; me.shroomedUntil = 0; run(30); return 1;`, { elementId: 'fire', enemyElementId: 'spore', difficulty: 3 }); await shot('enemy-view');
  await at(`pin.me = [250, 420]; run(20, () => K.shroom(me, 3000)); run(40); return 1;`, { elementId: 'fire', enemyElementId: 'spore', difficulty: 3 }); await shot('fog');
  await at(`gear('player', ${ALL}); const d = plant('player', 400, 326); K.doDecompose('player'); run(20); K.doBurst('player', 500, 320); K.larder.carry.player = { kind: 'foe', heal: 20, fed: 0, from: A.time.now - 2000, look: K.field[0].look }; K.larder.lay('player', 'drone', 'player', 360, 390, 20); K.larder.lay(null, 'foe', 'npc', 430, 400, 20); S.bank = 25; run(4); return 1;`); await shot('eat', 220, 210, 360, 240);
  await at(`gear('npc', ${ALL}); K.doSporefield('npc'); const d = K.realDrone('npc'); plant('npc', 700, 200); run(3); K.setTarget(d, 250, 200); run(75); return K.breaking('npc');`, { elementId: 'fire', enemyElementId: 'spore', difficulty: 3 }); await shot('break');
}
ok('no errors', errs.length === 0, errs.slice(0, 3).join(' | ').slice(0, 900));
b.process()?.kill('SIGKILL');
process.exit(bad ? 1 : 0);
