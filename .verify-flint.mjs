// Flint's Firestriker, upgrades and mastery. node .verify-flint.mjs <dash|refine|horde|scorch|accel|finish|blast|ember|hue|vigil|bot|botup|net|netup|look>, against the dev server on :5173. Parts run side by side (three at a time).
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'fs';
const part = process.argv[2] ?? 'dash', out = process.env.OUT ?? '.';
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
const DUEL = { elementId: 'flint', enemyElementId: 'fire', difficulty: 3 };
const at = (js, d = DUEL) => page.evaluate(({ js, d }) => new Function('d', `
  const A = window.go('ArenaScene', d), K = A.kits.get('flint'), me = A.player, foe = A.npc, S = K.sides.player, N = K.sides.npc;
  const ptr = A.input.activePointer; const put = (x, y) => { ptr.x = ptr.position.x = x; ptr.y = ptr.position.y = y; ptr.updateWorldPoint(A.cameras.main); return [ptr.worldX, ptr.worldY]; };
  const aim = (x, y) => { const [ax, ay] = put(0, 0), [bx, by] = put(1000, 1000); put((x - ax) / (bx - ax) * 1000, (y - ay) / (by - ay) * 1000); };
  const gear = (who, slots, focus = '') => { const a = K.api, h = a.hasUpgrade.bind(a), hf = a.hasFocus.bind(a);
    Object.defineProperty(a, 'hasUpgrade', { configurable: true, value: (o, s) => (o === who ? slots.includes(s) : h(o, s)) });
    Object.defineProperty(a, 'hasFocus', { configurable: true, value: (o, id) => (o === who ? id === 'flint-' + focus : hf(o, id)) }); };
  gear('player', []); gear('npc', []);
  const master = (who, on = true) => { const a = K.api; Object.defineProperty(a, who === 'player' ? 'masteryOn' : 'npcMasteryOn', { configurable: true, value: () => on }); Object.defineProperty(a, who === 'player' ? 'masteryBind' : 'npcMasteryBind', { configurable: true, value: () => (on ? 'flint-geomancy' : null) }); };
  master('player', false); master('npc', false); const now = () => A.time.now; const left = (o = 'player', f = foe) => K.flamesOn(f, o).map((h) => [h.hue, h.dps, Math.round(h.until - now()), h.haste]);
  let took = []; const td = foe.takeDamage.bind(foe); foe.takeDamage = (n, o) => { took.push(n); return td(n, o); };
  const sum = () => { const v = took.reduce((x, y) => x + y, 0); took = []; return v; };
  const pin = { me: [300, 320], foe: [500, 320] };
  const run = (n, each) => { window.__blind = true; for (let i = 0; i < n; i++) { for (const [f, p] of [[me, pin.me], [foe, pin.foe]]) { if (p) f.body.reset(...p); f.hp = f.maxHp; } if (i === n - 1) window.__blind = false; window.step(1); if (each?.(i)) break; } };
  const ID = 'flint-striker', cast = (x, y = 320) => me.castAbility(ID, K.api.buildPlayerContext(x, y));
  const light = (dps = 3) => K.ignite('player', foe, dps, 5000, 0);
  aim(500, 320); run(20); took = []; ` + js)(d), { js, d }).catch((e) => { errs.push('step: ' + e.message.split('\n').slice(0, 4).join(' < ')); return null; });

if (part === 'dash') {
  let r = await at(`pin.me = null; me.body.reset(300, 320); pin.foe = [420, 320]; const went = cast(800); const mid = []; run(30, () => { if (S.strike) mid.push(Math.round(me.x)); });
    return { went, x: Math.round(me.x), took: took.slice(), lit: K.isBurning(foe, 'player'), refine: S.refine, cd: me.getCooldownRatio(ID), flames: K.flames.length, end: S.strike };`);
  ok('runs 240px through an unlit enemy: 14, a burn, nothing back', r && r.went && Math.abs(r.x - 540) < 30 && r.took[0] === 14 && r.took.filter((n) => n === 14).length === 1 && r.lit && r.refine === 0 && r.cd < 0.2 && r.flames === 0 && r.end === null, r);
  r = await at(`pin.me = null; me.body.reset(300, 320); pin.foe = [420, 320]; light(); cast(800); run(30); const one = [S.refine, me.getCooldownRatio(ID), K.heatOn(K.fighter('player'), 'player', true) ?? null]; const went = cast(0); took = []; run(30);
    const two = [went, took.slice(), S.refine, me.getCooldownRatio(ID), K.flames.length, Math.round(me.x)]; const third = cast(800); return { one, two, third };`);
  ok('through a burning one: a stack, the dash back, no backfire', r && r.one[0] === 1 && r.one[1] >= 1 && r.one[2] === null, r?.one);
  ok('the second is refined, gives a stack, and no third dash', r && r.two[0] && r.two[1].includes(20) && r.two[2] === 1 && r.two[3] < 0.2 && r.two[4] >= 8 && r.third === false, r);
  r = await at(`pin.me = null; me.body.reset(300, 320); pin.foe = [420, 320]; me.mobilityBlockedUntil = A.time.now + 500; S.refine = 2; K.doStriker('player', 800, 320); const held = [S.strike, S.refine]; me.mobilityBlockedUntil = 0;
    me.body.reset(880, 320); cast(960); run(30); return { held, x: me.x, right: K.api.bounds.right };`);
  ok('pinned: no dash and the stacks are kept; a wall stops it', r && r.held[0] === null && r.held[1] === 2 && r.x <= r.right, r);
}
if (part === 'refine') {
  const r = await at(`const out = []; for (const n of [0, 1, 2, 3]) { K.reset(); pin.me = null; me.body.reset(300, 320); pin.foe = [420, 320]; me.resetCooldown(ID); S2().refine = n; took = []; cast(800); run(30); out.push([took[0], K.heatOn(foe, 'player').dps, K.flames.length, S2().refine]); } return out; function S2() { return K.sides.player; }`);
  ok('14 / 20 / 26 / 32, burning 3 / 5 / 7 / 10, a trail only when refined', r && r.map((x) => x[0]).join() === '14,20,26,32' && r.map((x) => x[1]).join() === '3,5,7,10' && r[0][2] === 0 && r.slice(1).every((x) => x[2] >= 8 && x[3] === 0), r);
  const t = await at(`pin.me = null; me.body.reset(300, 320); pin.foe = [420, 560]; S.refine = 2; cast(800); run(20); const clean = took.length; pin.foe = [420, 320]; took = []; run(130); const h = K.heatOn(foe, 'player'); const a = [took.filter((n) => n === 3).length, h?.dps, h ? Math.round(h.until - A.time.now) : 0];
    const haz = K.flames.length; run(130); return { clean, a, haz, gone: K.flames.length };`);
  ok('the trail hurts, keeps the burn up, and goes out after 4s', t && t.clean === 0 && t.a[0] >= 3 && t.a[1] === 7 && t.a[2] > 2000 && t.haz > 0 && t.gone === 0, t);
  const f = await at(`gear('player', [], 'backdraft'); pin.me = null; me.body.reset(300, 320); pin.foe = [420, 320]; K.setSelfBurn('player'); took = []; cast(800); run(30); return took;`);
  ok('Backdraft: 60% harder while alight', f && f.includes(22), f);
}
if (part === 'horde') {
  const r = await at(`const k = A.kits; const idle = k.passesBodies(); pin.me = null; me.body.reset(300, 320); cast(800); const on = k.passesBodies(), lost = K.isPlayerControlLost(); run(30); return { idle, on, lost, off: k.passesBodies(), free: !K.isPlayerControlLost() };`);
  ok('bodies let it through only while it runs', r && !r.idle && r.on && r.lost && !r.off && r.free, r);
}
if (part === 'bot') {
  const r = await at(`me.isInvincible = true; const seen = {}; const note = (k, v) => { if (v) seen[k] = (seen[k] ?? 0) + 1; }; let last = null;
    window.__blind = true; for (let i = 0; i < 4200; i++) { me.hp = me.maxHp; foe.hp = foe.maxHp; foe.ultCharge = i % 1400 < 60 ? 1e4 : 0; me.body.reset(480 + Math.sin(i / 90) * 160, 320 + Math.cos(i / 70) * 90); window.step(1);
      const k = N.strike; if (k && k !== last) { last = k; note('dash', 1); note('again', k.again); note('refined', k.refine > 0); } note('trail', K.flames.length); note('shock', K.shocks.length); const b = K.api.bounds; note('outside', foe.x < b.left || foe.x > b.right || foe.y < b.top || foe.y > b.bottom); } window.__blind = false; window.step(1); return seen;`, { elementId: 'fire', enemyElementId: 'flint', difficulty: 5 });
  for (const k of ['dash', 'again', 'refined', 'trail', 'shock']) ok('the bot plays: ' + k, r?.[k] > 0, r?.[k] ?? 0);
  ok('and stays in the arena', r && !r.outside, r?.outside ?? 0);
}
if (part === 'net') {
  let r = await at(`const sent = []; const a = K.api; Object.defineProperty(a, 'isOnline', { configurable: true, get: () => true }); Object.defineProperty(a, 'broadcast', { configurable: true, value: (id) => sent.push(id) });
    pin.me = null; me.body.reset(300, 320); pin.foe = [420, 320]; light(); cast(800); run(30); return sent;`);
  ok('the owner tells of the stack', r && r.includes('flt-rf:1'), r);
  r = await at(`Object.defineProperty(K.api, 'isOnline', { configurable: true, get: () => true }); let hurt = 0; const t2 = me.takeDamage.bind(me); me.takeDamage = (n, o) => { hurt += n; return t2(n, o); };
    foe.netGhost = true; pin.me = [500, 320]; pin.foe = [700, 320]; run(5); K.replayNet('flt-rf:2'); const got = N.refine; hurt = 0; K.doStriker('npc', 300, 320); run(30); const xs = K.flames.map((p) => Math.round(p.x)); return { got, hurt, n: xs.length, min: Math.min(...xs), x: Math.round(foe.x), end: N.strike };`, { elementId: 'fire', enemyElementId: 'flint', difficulty: 3 });
  ok('the other machine draws the whole line and decides nothing', r && r.got === 2 && r.hurt === 0 && r.n >= 8 && r.min < 490 && r.x === 700 && r.end === null, r);
}

const ALL = `['click', 'e', 'r', 'f', 'q']`;
const NET = `const sent = []; { const a = K.api; Object.defineProperty(a, 'isOnline', { configurable: true, get: () => true }); Object.defineProperty(a, 'broadcast', { configurable: true, value: (id) => sent.push(id) }); }`;
if (part === 'scorch') {
  const r = await at(`foe.doAI = () => null; foe.takeDamage = td; const go = () => { foe.setMaxHp(200); K.heats = []; for (let i = 0; i < 3; i++) K.hit('player', foe, 20); const lost = 200 - foe.hp, black = foe.scorchedHp; foe.heal(500); const healed = foe.hp; foe.hp = foe.maxHp; window.step(1); return { lost, black, healed, forced: foe.hp }; };
    const bare = go(); gear('player', ['click']); const up = go(); foe.setMaxHp(200); K.ignite('player', foe, 10, 5000, 0); for (let i = 0; i < 150; i++) window.step(1); const dot = [foe.scorchedHp, 200 - foe.hp]; foe.shieldHp = 50; const b0 = foe.scorchedHp; K.hit('player', foe, 20); const shield = foe.scorchedHp - b0; foe.shieldHp = 0;
    foe.raiseMaxHp(50); const vigor = foe.hp <= foe.healCeiling; foe.setMaxHp(100); return { bare, up, dot, shield, vigor, clean: foe.scorchedHp };`);
  ok('without it: heals to full', r && r.bare.black === 0 && r.bare.healed === 200 && r.bare.forced === 200, r?.bare);
  ok('with it: what was burned stays gone, healed or set', r && r.up.lost > 0 && Math.abs(r.up.black - r.up.lost) < 1e-6 && r.up.healed === 200 - r.up.black && r.up.forced === 200 - r.up.black, r?.up);
  ok('flames burn it away; shields do not; a new life is clean', r && r.dot[0] > 5 && Math.abs(r.dot[0] - r.dot[1]) < 1e-6 && r.shield === 0 && r.vigor && r.clean === 0, r);
}
if (part === 'accel') {
  const r = await at(`const go = () => { S.shards = []; me.resetCooldown('flint-hands'); K.doHands('player'); const n = []; let c = 0; const l = K.launch.bind(K); K.launch = (o, k, ...a) => { if (k === 'barrage') c++; else if (k === 'burst') burst++; return l(o, k, ...a); }; let burst = 0; ptr.leftButtonDown = () => true; for (let s = 0; s < 6; s++) { c = 0; run(60); n.push(c); } run(20); ptr.leftButtonDown = () => false; K.launch = l; return { n, burst }; }; const bare = go(); gear('player', ['e']); const up = go(); return { bare, up };`);
  ok('plain: one steady beat, no burst', r && Math.max(...r.bare.n) - Math.min(...r.bare.n) <= 2 && r.bare.burst === 0, r?.bare);
  ok('Acceleration: faster and faster, then 11 at once', r && r.up.n[3] > r.up.n[0] * 1.3 && r.up.n[3] > r.bare.n[3] * 1.7 && r.up.burst === 11, r?.up);
}
if (part === 'finish') {
  const r = await at(`foe.doAI = () => null; const go = (fx, dps) => { K.reset(); const S = K.sides.player; pin.me = null; me.body.reset(300, 320); pin.foe = [fx, 320]; if (dps) { K.ignite('player', foe, dps, 5000, 0, 0); K.ignite('player', foe, 3, 5000, 0, 1); for (const h of K.heats) h.until = now() + 1000; } me.resetCooldown(ID); took = []; cast(800); run(18); const l = left(); pin.me = [me.x, me.y]; return { took: took.slice(), l }; };
    const bare = go(600, 5); gear('player', ['r']); const up = go(600, 5), cold = go(600, 0), behind = go(400, 5); return { bare, up, cold, behind };`);
  ok('without it nothing at the end', r && !r.bare.took.includes(16) && r.bare.l.every((h) => h[2] < 1000), r?.bare);
  ok('with it: 16, and both flames back to 5s plus 3s', r && r.up.took.includes(16) && r.up.l.length === 2 && r.up.l.every((h) => h[2] > 7500 && h[2] <= 8000), r?.up);
  ok('an unlit one is lit; one left behind is not cut', r && r.cold.l.length === 1 && !r.behind.took.includes(16), r);
}
if (part === 'blast') {
  const r = await at(`foe.doAI = () => null; const F = 'flint-refine'; pin.foe = [380, 320]; const go = (n) => { K.reset(); took = []; K.ignite('player', foe, 10, 9000, 0); const q = Math.random; for (let i = 0; i < n; i++) K.doRefine('player'); const h = left()[0]; const worth = K.burnLeft(foe, 'player'); took = []; run(125); return { h, worth: Math.round(worth), dot: sum() }; };
    const bare = go(2); gear('player', ['f']); const one = go(1), two = go(2), many = go(9); pin.foe = [700, 320]; run(3); const far = go(1); S.x = 0; const s = K.sides.player; s.refine = 3; me.resetCooldown(F); const J = Phaser_just(); return { bare, one, two, many, far }; function Phaser_just() { return 0; }`);
  ok('no upgrade, no speed', r && r.bare.h[3] === 0, r?.bare);
  ok('each blast 30% faster, five at most, and worth more to detonate', r && r.one.h[3] === 1 && r.two.h[3] === 2 && r.many.h[3] === 5 && r.one.dot > r.bare.dot * 1.15 && r.two.dot > r.one.dot && r.many.dot > r.bare.dot * 2.1 && r.two.worth > r.bare.worth * 1.5, r);
  ok('out of reach, nothing', r && r.far.h[3] === 0, r?.far);
}
if (part === 'ember') {
  const r = await at(`foe.doAI = () => null; pin.foe = [380, 320]; const go = (lit) => { K.reset(); run(2); took = []; if (lit) { K.ignite('player', foe, 7, 9000, 0, 0); K.ignite('player', foe, 3, 9000, 0, 2); } K.doShock('player'); run(100); return { big: Math.max(...took), l: left() }; };
    const bare = go(true); gear('player', ['q']); const up = go(true), cold = go(false); gear('player', ['q'], 'flashpoint'); const focus = go(true); return { bare, up, cold, focus };`);
  ok('plain: both flames detonated, none left', r && r.bare.big > 60 && r.bare.l.length === 0, r?.bare);
  ok('Embers: both lit again, 2 hotter', r && r.up.l.length === 2 && r.up.l[0][1] === 9 && r.up.l[1][1] === 5 && r.up.l.every((h) => h[2] > 4500 && h[2] <= 5000), r?.up);
  ok('nothing to detonate, nothing lit; Flashpoint agrees', r && r.cold.l.length === 0 && r.focus.l.length === 2 && r.focus.l[0][1] === 9, r);
}
if (part === 'hue') {
  const r = await at(`foe.doAI = () => null; const none = K.doGeomancy('player'); master('player'); const seen = []; for (let i = 0; i < 4; i++) { K.ignite('player', foe, 3 + i, 5000, 1000); seen.push(S.hue); S.geoAt = 0; K.doGeomancy('player'); } const four = left(), again = K.doGeomancy('player'), back = S.hue;
    const before = left().map((h) => h[2]); K.ignite('player', foe, 3, 5000, 1000, 2); const after = left().map((h) => h[2]); took = []; run(63); const dot = sum(); const worth = K.burnLeft(foe, 'player');
    S.shards = []; S.hue = 3; K.heats = []; K.doStarter('player', 500, 320); S.hue = 0; run(30); const shard = left(); return { none, seen, four, again, back, grew: after.map((n, i) => n - before[i]), dot, shard };`);
  ok('only with the mastery; red, blue, green, purple and round', r && !r.none && r.seen.join() === '0,1,2,3' && r.back === 0 && !r.again, r);
  ok('four flames side by side, each with its own heat, all ticking', r && r.four.length === 4 && r.four.map((h) => h[1]).join() === '3,4,5,6' && r.dot >= 14 && r.dot <= 22, r);
  ok('stoking one stokes all; a shard keeps the colour it was thrown in', r && r.grew.every((n) => n === 1000) && r.shard.length === 1 && r.shard[0][0] === 3, r);
}
if (part === 'vigil') {
  const r = await at(`foe.doAI = () => null; const go = () => { K.heats = []; K.ignite('player', foe, 5, 5000, 0, 0); K.ignite('player', foe, 3, 5000, 0, 1); for (const h of K.heats) h.until = now() + 1500; let n = 0, was = 0; run(60, () => { if (S.darts.length > was) n++; was = S.darts.length; }); return { n, l: left() }; };
    const bare = go(); master('player'); const one = go(), two = go(), three = go(); const wait = S.vigil.map((t) => Math.round((t - now()) / 1000)); run(900); const four = go(); return { bare, one, two, three, wait, four };`);
  ok('without the mastery none', r && r.bare.n === 0, r?.bare);
  ok('a low flame calls a spear: both whole again', r && r.one.n === 1 && r.one.l.length === 2 && r.one.l.every((h) => h[2] > 3800) && r.two.n === 1, r);
  ok('two, then a wait of 15s', r && r.three.n === 0 && r.wait.every((t) => t > 9 && t <= 15) && r.four.n === 1, r);
}
if (part === 'botup') {
  const r = await at(`gear('npc', ${ALL}); master('npc'); me.isInvincible = true; const seen = {}; const note = (k, v) => { if (v) seen[k] = (seen[k] ?? 0) + 1; }; const wrap = (m) => { const f = K[m].bind(K); K[m] = (o, ...a) => { const r = f(o, ...a); if (o === 'npc' && r !== false) note(m, 1); return r; }; }; ['finish', 'accelerate', 'burst', 'doGeomancy', 'throwSpear'].forEach(wrap);
    window.__blind = true; for (let i = 0; i < 4200; i++) { me.hp = me.maxHp; foe.hp = foe.maxHp; foe.ultCharge = i % 1400 < 60 ? 1e4 : 0; me.body.reset(480 + Math.sin(i / 90) * 160, 320 + Math.cos(i / 70) * 90); window.step(1); const l = K.flamesOn(me, 'npc'); note('two', l.length > 1); note('fast', l.some((h) => h.haste > 1)); note('dash', N.strike); } window.__blind = false; window.step(1); return seen;`, { elementId: 'fire', enemyElementId: 'flint', difficulty: 5 });
  for (const k of ['finish', 'accelerate', 'burst', 'doGeomancy', 'two', 'fast', 'dash']) ok('the bot plays: ' + k, r?.[k] > 0, r?.[k] ?? 0);
  console.log('spears', r?.throwSpear ?? 0);
}
if (part === 'netup') {
  let r = await at(`foe.doAI = () => null; ${NET} gear('player', ${ALL}); master('player'); K.ignite('player', foe, 5, 5000, 0); K.doGeomancy('player'); K.ignite('player', foe, 3, 5000, 0); const two = sent.filter((s) => s.startsWith('flt-ht')).pop(); for (const h of K.heats) h.until = now() + 900; run(5); K.doHands('player'); S.handsUntil = now(); run(2); return { sent, two };`);
  ok('the owner tells of both flames, the colour, the spear and the burst', r && /^flt-ht:0,5,\d+,0\/1,3,\d+,0$/.test(r.two) && r.sent.includes('flt-hu:1') && r.sent.includes('flt-vi:0') && r.sent.some((s) => s.startsWith('flt-bu:')), r);
  r = await at(`Object.defineProperty(K.api, 'isOnline', { configurable: true, get: () => true }); let hurt = 0; const t2 = me.takeDamage.bind(me); me.takeDamage = (n, o) => { hurt += n; return t2(n, o); }; foe.netGhost = true; foe.doAI = () => null; gear('npc', ${ALL}); master('npc'); pin.foe = [700, 320]; run(3);
    K.replayNet('flt-hu:2'); K.replayNet('flt-ht:0,5,4000,2/2,3,3000,0'); const two = left('npc', me); K.replayNet('flt-ht:2,3,3000,0'); const one = left('npc', me); N.shards = []; K.replayNet('flt-bu:0.000'); const ang = N.shards[5].ang, n = N.shards.length; K.replayNet('flt-vi:1'); const darts = N.darts.length, back = N.vigil[1] > now(); run(80); const rest = [N.darts.length, N.shards.length]; K.replayNet('flt-hx');
    K.doStriker('npc', 300, 320); run(30); K.doRefine('npc'); run(5); const q = hurt; me.setMaxHp(200); me.takeDamage(30, { netApplied: true, scorch: true }); return { hue: N.hue, two, one, ang, n, darts, back, rest, gone: left('npc', me).length, q, black: me.scorchedHp, lost: 200 - me.hp };`, { elementId: 'fire', enemyElementId: 'flint', difficulty: 3 });
  ok('the other machine draws it all, mirrored, and decides nothing', r && r.hue === 2 && r.two.length === 2 && r.two[0][3] === 2 && r.one.length === 1 && Math.abs(r.ang - Math.PI) < 0.01 && r.n === 11 && r.darts === 1 && r.back && r.rest.join() === '0,0' && r.gone === 0 && r.q === 0, r);
  ok('a relayed hit burns health black', r && r.black > 0 && r.black === r.lost, [r?.black, r?.lost]);
}
if (part === 'look') {
  mkdirSync(out, { recursive: true });
  const shot = (n, x, y, w, h) => page.screenshot({ path: `${out}/flint-${n}.png`, clip: { x: x * 2, y: y * 2, width: w * 2, height: h * 2 } });
  await at(`pin.me = null; me.body.reset(300, 320); pin.foe = [620, 420]; cast(800); run(10); return 1;`); await shot('dash', 240, 220, 320, 200);
  await at(`pin.me = null; me.body.reset(300, 320); pin.foe = [420, 320]; light(7); S.refine = 3; cast(800); run(11); return 1;`); await shot('refined', 240, 220, 360, 200);
  await at(`pin.me = null; me.body.reset(300, 320); pin.foe = [470, 320]; S.refine = 3; cast(800); run(50); return 1;`); await shot('trail', 240, 220, 360, 200);
}
if (part === 'look') {
  const shot = (n, x, y, w, h) => page.screenshot({ path: `${out}/flint-${n}.png`, clip: { x: x * 2, y: y * 2, width: w * 2, height: h * 2 } });
  const M = `foe.doAI = () => null; gear('player', ${ALL}); master('player');`;
  for (const h of [0, 1, 2, 3]) { await at(`${M} S.hue = ${h}; run(20); return 1;`); await shot('mastered' + h, 220, 240, 160, 150); }
  await at(`${M} pin.foe = [470, 320]; [3, 5, 7, 10].forEach((d, i) => K.ignite('player', foe, d, 5000, 0, i)); K.heats[1].haste = 3; run(20); return 1;`); await shot('four', 380, 200, 180, 190);
  await at(`${M} pin.me = null; me.body.reset(300, 320); pin.foe = [620, 320]; S.hue = 1; cast(800); run(18); return 1;`); await shot('finish', 400, 220, 320, 200);
  await at(`${M} pin.foe = [390, 320]; run(3); K.doRefine('player'); run(9); return 1;`); await shot('accelerant', 160, 180, 320, 280);
  await at(`${M} S.hue = 2; K.doHands('player'); S.handsUntil = now(); pin.foe = [600, 320]; run(9); return 1;`); await shot('burst', 240, 220, 340, 200);
  await at(`${M} S.geoAt = 0; K.doGeomancy('player'); run(13); return 1;`); await shot('geomancy', 200, 220, 200, 200);
  await at(`${M} pin.foe = [650, 320]; K.ignite('player', foe, 5, 5000, 0, 3); K.heats[0].until = now() + 1100; run(12); return 1;`); await shot('spear', 240, 220, 460, 200);
  await at(`me.setMaxHp(200); foe.setMaxHp(200); foe.takeDamage = td; me.hp = 120; me.scorchedHp = 60; foe.scorchedHp = 70; foe.hp = 90; pin.me = pin.foe = null; window.step(3); return 1;`); await page.screenshot({ path: `${out}/flint-black.png` });
}
ok('no errors', errs.length === 0, errs.slice(0, 3).join(' | ').slice(0, 900));
b.process()?.kill('SIGKILL');
process.exit(bad ? 1 : 0);
