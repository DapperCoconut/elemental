// Leather's upgrades. node .verify-leather.mjs <knots|dial|slam|brand|steed|bot|net|look>, against the dev server on :5173. Parts run side by side (three or four at a time).
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'fs';
const part = process.argv[2] ?? 'knots', out = process.env.OUT ?? '.';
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
const DUEL = { elementId: 'leather', enemyElementId: 'fire', difficulty: 3 };
const at = (js, d = DUEL) => page.evaluate(({ js, d }) => new Function('d', `
  const A = window.go('ArenaScene', d), K = A.kits.get('leather'), me = A.player, foe = A.npc, S = K.sides.player, N = K.sides.npc;
  const ptr = A.input.activePointer; const put = (x, y) => { ptr.x = ptr.position.x = x; ptr.y = ptr.position.y = y; ptr.updateWorldPoint(A.cameras.main); return [ptr.worldX, ptr.worldY]; };
  const aim = (x, y) => { const [ax, ay] = put(0, 0), [bx, by] = put(1000, 1000); put((x - ax) / (bx - ax) * 1000, (y - ay) / (by - ay) * 1000); };
  const gear = (who, slots, focus = '') => { const a = K.api, h = a.hasUpgrade.bind(a), hf = a.hasFocus.bind(a);
    Object.defineProperty(a, 'hasUpgrade', { configurable: true, value: (o, s) => (o === who ? slots.includes(s) : h(o, s)) });
    Object.defineProperty(a, 'hasFocus', { configurable: true, value: (o, id) => (o === who ? id === 'leather-' + focus : hf(o, id)) }); };
  gear('player', []); gear('npc', []);
  let took = []; const td = foe.takeDamage.bind(foe); foe.takeDamage = (n, o) => { took.push(n); return td(n, o); };
  const sum = () => { const v = took.reduce((x, y) => x + y, 0); took = []; return v; };
  const pin = { me: [300, 320], foe: [500, 320] };
  const run = (n, each) => { window.__blind = true; for (let i = 0; i < n; i++) { for (const [f, p] of [[me, pin.me], [foe, pin.foe]]) { if (p) f.body.reset(...p); f.hp = f.maxHp; } if (i === n - 1) window.__blind = false; window.step(1); if (each?.(i)) break; } };
  const press = (k) => { S.reload.start = A.time.now - S.reload.ms * k; K.tryQuickReload('player'); };
  aim(500, 320); run(20); took = []; ` + js)(d), { js, d }).catch((e) => { errs.push('step: ' + e.message.split('\n').slice(0, 4).join(' < ')); return null; });
const ALL = `['click', 'e', 'r', 'f', 'q']`;

if (part === 'knots') {
  const lash = `const lash = (x) => { S.whipHits.clear(); S.knotHits.clear(); took = []; K.doWhip('player', x, 320); run(34); return took.slice(); };`;
  let r = await at(`${lash} pin.foe = [420, 320]; const plain = lash(540); const len = K.whipLen('player'); gear('player', ['click']); const kn = lash(540); const len2 = K.whipLen('player');
    K.doBrand('player', 0, 320); const armed = S.whip.armed; const hot = lash(540); return { plain, len, kn, len2, armed, hot };`);
  ok('one hit without it, several with it, on a longer whip', r && r.plain.length === 1 && r.kn.filter((n) => n === 4).length >= 2 && r.len === 175 && r.len2 === 215, r);
  ok('the brand heats the knots', r && r.armed && r.hot.filter((n) => n === 6).length >= 2, r?.hot);
  r = await at(`${lash} const out = {}; for (const [n, u] of [['bare', []], ['knotted', ['click']]]) { gear('player', u); const L = K.whipLen('player'); pin.foe = [300 + L, 320]; let c = 0; for (let i = 0; i < 6; i++) if (lash(300 + L).includes(18)) c++; out[n] = c; } return out;`);
  ok('the tip never skips over somebody', r && r.bare === 6 && r.knotted === 6, r);
}
if (part === 'dial') {
  let r = await at(`const load = () => { K.brand('player', foe); K.doBarrel('player', 500, 250); let n = 0; run(260, () => { n = Math.max(n, S.guns.length); return !!S.reload; }); return n; };
    pin.foe = [620, 320]; load(); const z0 = S.reload.zones[0]; press(0.535); const plain = [z0.to - z0.from, z0.hot, S.loaded.slice(), S.reload === null];
    gear('player', ['e']); load(); const z1 = S.reload.zones[0]; press(0.535); const hot = S.loaded.slice(); took = []; K.doBarrel('player', 500, 250); const g = S.guns[0].hot; run(130); const vol = took.slice();
    const alight = K.victims.get(foe).scorchUntil > 0; pin.foe = [500, 250]; load(); press(0.535); pin.foe = [500, 250]; K.doBarrel('player', 500, 250); took = []; run(60); const touch = took.filter((n) => n === 5).length;
    load(); press(0.1); const miss = S.reload.failed; return { plain, wide: z1.to - z1.from, hot, g, rounds: vol.filter((n) => n === 4).length, alight, touch, miss };`);
  ok('without it: one plain band', r && Math.abs(r.plain[0] - 0.17) < 1e-6 && !r.plain[1] && r.plain[2].join() === 'false' && r.plain[3], r?.plain);
  ok('Hot Loads: a wider band and twelve flaming rounds', r && r.wide > 0.24 && r.hot.join() === 'true' && r.g && r.rounds === 12 && r.alight, r);
  ok('the spinning gun burns; a miss is a miss', r && r.touch >= 2 && r.miss, [r?.touch, r?.miss]);
  r = await at(`gear('player', ['e', 'f']); pin.foe = [620, 320]; const load = (dual = true) => { K.victims.clear(); K.brand('player', foe); if (dual) K.brand('player', foe, 2); K.doBarrel('player', 500, 250); run(260, () => !!S.reload); };
    load(false); const single = S.reload.zones.length; S.reload = null; load(); const bands = S.reload.zones.length; press(0.35); const still = !!S.reload, one = S.loaded.slice(), ready = me.getCooldownRatio('leather-barrel'); press(0.64); const two = S.loaded.slice(), done = !S.reload; K.doBarrel('player', 500, 250); const guns = S.guns.map((g) => g.hot); run(20); const gap = Math.hypot(S.guns[0].x - S.guns[1].x, S.guns[0].y - S.guns[1].y); run(170); 
    load(); press(0.35); press(0.5); const kept = [S.reload, S.loaded.slice()]; return { single, bands, still, one, ready, two, done, guns, gap, kept };`);
  ok('one brand, one band; both brands, two bands and two revolvers', r && r.single === 1 && r.bands === 2 && r.still && r.one.length === 1 && r.ready >= 1 && r.two.join() === 'true,false' && r.done && r.guns.length === 2 && r.gap > 50, r);
  ok('missing the second keeps the first', r && r.kept[0] === null && r.kept[1].length === 1, r?.kept);
}
if (part === 'slam') {
  const r = await at(`pin.foe = null; foe.body.reset(520, 320); K.catchLasso('player', foe); K.yank('player', -Math.PI / 2); run(17); const plain = [Math.round(foe.x), Math.round(foe.y), K.scraps.length, sum()];
    gear('player', ['r']); foe.body.reset(520, 320); K.catchLasso('player', foe); took = []; K.yank('player', -Math.PI / 2); run(33); const slam = [Math.round(foe.x), Math.round(foe.y), K.scraps.length, took.slice(), !!S.lasso];
    pin.foe = [300, 190]; took = []; run(100); const burn = took.filter((n) => n === 3).length; pin.foe = [800, 560]; run(10); aim(300, 190); took = []; K.doWhip('player', 300, 190); run(12); const lit = K.whipHot('player'); run(300); return { plain, slam, burn, lit, gone: K.scraps.length };`);
  ok('without it: hauled in front, no scraps', r && r.plain[0] < 360 && r.plain[2] === 0 && r.plain[3] === 0, r?.plain);
  ok('Lasso Slam: thrown at the cursor, let go, scraps left', r && r.slam[1] < 215 && r.slam[2] === 6 && r.slam[3].includes(18) && !r.slam[4], r?.slam);
  ok('scraps burn, light the whip, and go out', r && r.burn >= 2 && r.lit && r.gone === 0, r);
}
if (part === 'brand') {
  const r = await at(`gear('player', ['f']); pin.foe = [370, 320]; aim(370, 320); run(2); K.doBrand('player', 370, 320); const one = [K.victims.get(foe).brands, S.whip.armed]; run(2); const v1 = foe.leatherIncomingMult;
    pin.foe = [475, 320]; run(20); took = []; K.doWhip('player', 475, 320); run(30); const two = [K.victims.get(foe).brands, took.slice()]; run(2); const v2 = foe.leatherIncomingMult; run(780); const off = foe.leatherIncomingMult;
    gear('player', []); pin.foe = [370, 320]; run(10); K.doBrand('player', 370, 320); return { one, v1, two, v2, off, bare: S.whip.armed };`);
  ok('iron, then tip: two brands', r && r.one[0] === 1 && r.one[1] && r.v1 === 1.12 && r.two[0] === 3 && r.two[1].includes(23) && r.v2 === 1.2 && r.off === 1 && !r.bare, r);
}
if (part === 'steed') {
  const c = await at(`gear('player', []); const stuns = []; const st = K.stun.bind(K); K.stun = (o, f, ms) => { stuns.push(ms); st(o, f, ms); }; pin.foe = [475, 320]; for (let i = 0; i < 4; i++) { K.doWhip('player', 475, 320); run(30); }
    pin.foe = null; foe.body.reset(420, 320); K.doSteed('player', 800, 320); let tied = 0; const N0 = 440; run(N0, () => { if (K.victims.get(foe)?.tiedUntil > A.time.now) tied++; }); return { stuns, tied: tied / N0 };`);
  ok('no stunlock: one long stun in four cracks, tied about half the ride at most', c && c.stuns.filter((n) => n === 500).length === 1 && c.stuns.length === 4 && c.tied > 0 && c.tied < 0.6, c);
  const r = await at(`gear('player', ['q', 'e']); pin.foe = [800, 320]; K.brand('player', foe); K.doSteed('player', 800, 320); run(5); for (let i = 0; i < 3; i++) K.fireRifle('player', 0); run(2); const dial = S.reload?.kind; press(0.535); const ammo = [S.ride.ammo, S.ride.hotAmmo]; took = []; K.fireRifle('player', 0); const shot = took.slice();
    const v0 = K.playerVelocity(100).vx; K.doBrand('player', 0, 0); const v1 = K.playerVelocity(100).vx, br = S.ride.branded; K.tie('player', foe); took = []; pin.foe = null; run(60); const drag = took.filter((n) => n === 3).length;
    S.ride.ammo = 0; run(2); const again = S.reload?.kind; S.ride.until = 0; run(2); const closed = !S.reload; gear('player', []); K.doSteed('player', 800, 320); K.doBrand('player', 0, 0); S.ride.ammo = 0; run(3); return { dial, ammo, shot, v0, v1, br, drag, again, closed, bare: [S.ride.branded, !!S.reload] };`);
  ok('the rifle reloads on the dial', r && r.dial === 'rifle' && r.ammo.join() === '2,2' && r.shot[0] === 37 && r.again === 'rifle' && r.closed, r);
  ok('a branded steed is faster and drags for damage', r && r.br && r.v1 > r.v0 * 1.1 && r.drag >= 3 && !r.bare[0] && !r.bare[1], r);
}
if (part === 'bot') {
  const r = await at(`gear('npc', ${ALL}); me.isInvincible = true; const seen = {}; const note = (k, v) => { if (v) seen[k] = (seen[k] ?? 0) + 1; };
    window.__blind = true; for (let i = 0; i < 5600; i++) { me.hp = me.maxHp; foe.hp = foe.maxHp; foe.ultCharge = i % 1900 < 60 ? 1e4 : 0; me.body.reset(480 + Math.sin(i / 90) * 160, 320 + Math.cos(i / 70) * 90); window.step(1);
      note('dual', K.isDual(me)); note('hotWhip', K.whipHot('npc') && N.whip.out); note('slam', N.yank?.slam); note('scraps', K.scraps.length); note('hotGun', N.guns.some((g) => g.hot)); note('twin', N.guns.length > 1); note('iron', N.ride?.branded); note('rifleDial', N.reload?.kind === 'rifle'); } window.__blind = false; window.step(1); return seen;`, { elementId: 'fire', enemyElementId: 'leather', difficulty: 5 });
  for (const k of ['dual', 'hotWhip', 'slam', 'scraps', 'hotGun', 'twin', 'iron', 'rifleDial']) ok('the bot plays: ' + k, r?.[k] > 0, r?.[k] ?? 0);
}
if (part === 'net') {
  // The receiving end: every relay the owner sends, on a machine that only draws them.
  let r = await at(`const sent = []; const a = K.api; Object.defineProperty(a, 'isOnline', { configurable: true, get: () => true }); Object.defineProperty(a, 'broadcast', { configurable: true, value: (id) => sent.push(id.split(':')[0]) }); gear('player', ${ALL});
    pin.foe = [370, 320]; K.doBrand('player', 370, 320); K.doWhip('player', 370, 320); run(34); pin.foe = [500, 320]; K.brand('player', foe); K.brand('player', foe, 2); K.doBarrel('player', 500, 320); run(260, () => !!S.reload); press(0.35); press(0.73); K.catchLasso('player', foe); K.yank('player', 0); run(40); K.doWhip('player', 435, 320); run(20);
    K.doSteed('player', 800, 320); run(3); S.reload = null; for (let i = 0; i < 3; i++) K.fireRifle('player', 0); run(3); press(0.35); return [...new Set(sent)];`);
  ok('the owner tells of everything', r && ['lth-br', 'lth-sc', 'lth-ld', 'lth-yk', 'lth-sp', 'lth-hw', 'lth-ra'].every((k) => r.includes(k)), r);
  r = await at(`Object.defineProperty(K.api, 'isOnline', { configurable: true, get: () => true }); gear('npc', ${ALL}); let hurt = 0; const t2 = me.takeDamage.bind(me); me.takeDamage = (n, o) => { hurt += n; return t2(n, o); };
    pin.foe = [700, 320]; const say = (id) => K.replayNet(id); say('lth-br:1'); say('lth-br:2'); const dual = K.isDual(me); say('lth-sc'); say('lth-hw'); const hot = K.whipHot('npc'); say('lth-ld:10'); K.doBarrel('npc', 500, 320); const guns = N.guns.map((g) => g.hot); hurt = 0; run(20); const none = hurt;
    K.doSteed('npc', 300, 320); say('lth-ra:6:3'); const am = [N.ride.ammo, N.ride.hotAmmo]; N.ride = null; pin.me = null; say('lth-lc'); say('lth-yk:0.000'); run(35); const x = Math.round(me.x); say('lth-sp:400:300:1.5'); return { dual, hot, guns, none, am, x, w: A.scale.width, api: K.api.width, sc: K.scraps.map((c) => Math.round(c.x)) };`, { elementId: 'fire', enemyElementId: 'leather', difficulty: 3 });
  ok('and the other machine shows it, mirrored, deciding nothing', r && r.dual && r.hot && r.guns.join() === 'true,false' && r.none === 0 && r.am.join() === '6,3' && r.x < 620 && r.sc.length === 6 && Math.abs(r.sc.reduce((p, c) => p + c, 0) / 6 - (r.api - 400)) < 25, r);
}
if (part === 'look') {
  mkdirSync(out, { recursive: true });
  const shot = (n, x, y, w, h) => page.screenshot({ path: `${out}/leather-${n}.png`, clip: { x: x * 2, y: y * 2, width: w * 2, height: h * 2 } });
  await at(`gear('player', ${ALL}); pin.foe = [380, 340]; pin.me = [300, 340]; aim(380, 340); K.brand('player', foe); run(50); K.doBrand('player', 380, 340); run(8); return 1;`); await shot('iron', 200, 230, 280, 180);
  await at(`gear('player', ${ALL}); K.brand('player', foe); pin.foe = [470, 340]; run(60); return 1;`); await shot('mark', 380, 230, 180, 160);
  await at(`gear('player', ${ALL}); K.brand('player', foe); K.brand('player', foe, 2); pin.foe = [470, 340]; run(60); return 1;`); await shot('dual', 380, 230, 180, 160);
  await at(`gear('player', ${ALL}); S.whip.armed = true; pin.foe = [720, 480]; aim(500, 320); K.doWhip('player', 500, 320); run(9); return 1;`); await shot('whip', 220, 160, 400, 300);
  await at(`gear('player', ${ALL}); K.brand('player', foe); S.loaded = [true, true]; pin.foe = [640, 320]; K.doBarrel('player', 480, 320); run(40); return 1;`); await shot('guns', 260, 190, 460, 260);
  await at(`gear('player', ${ALL}); K.brand('player', foe); K.openDial('player', 'gun'); run(12); return 1;`); await shot('dial', 230, 200, 140, 140);
  await at(`gear('player', ${ALL}); pin.foe = null; foe.body.reset(460, 320); K.catchLasso('player', foe); K.yank('player', 0.3); run(39); return 1;`); await shot('slam', 260, 220, 320, 240);
  await at(`gear('player', ${ALL}); pin.foe = null; K.brand('player', foe); K.doSteed('player', 700, 320); aim(700, 320); K.doBrand('player', 0, 0); K.tie('player', foe); run(50); return 1;`); await shot('steed', 180, 210, 300, 220);
}
ok('no errors', errs.length === 0, errs.slice(0, 3).join(' | ').slice(0, 900));
b.process()?.kill('SIGKILL');
process.exit(bad ? 1 : 0);
