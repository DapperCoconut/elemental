// Headless smoke test for Metal. Needs the dev server on :5173.
//   CHROME=/path/to/chrome-headless-shell LD_LIBRARY_PATH=... node .verify-metal.mjs [screenshot-dir] [a|b|c|d|e|f]
// The parts are independent: run them side by side. No part letter runs all of them.
import puppeteer from './node_modules/puppeteer-core/lib/puppeteer/puppeteer-core.js';
const URL = process.env.URL ?? 'http://localhost:5173';
const SHOTS = process.argv[2] || null;
const PART = process.argv[3] ?? 'abcdef';
const browser = process.env.CHROME
  ? await puppeteer.launch({ executablePath: process.env.CHROME, args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'], defaultViewport: { width: 1280, height: 800 }, protocolTimeout: 600000 })
  : await puppeteer.connect({ browserURL: 'http://127.0.0.1:9222', defaultViewport: { width: 1280, height: 800 } });
const page = await browser.newPage();
const errors = [];
page.on('pageerror', (e) => { errors.push(e.message); console.log('PAGE EXC', e.message, '\n', (e.stack || '').split('\n').slice(0, 8).join('\n')); });
page.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) { errors.push(m.text()); console.log('CONSOLE', m.text().slice(0, 300)); } });
await page.goto(URL, { waitUntil: 'load', timeout: 90000 });
await page.waitForFunction(() => window.game && window.game.loop.frame > 5, { timeout: 90000 });
await new Promise((r) => setTimeout(r, 1500));
const ev = (fn, ...a) => page.evaluate(fn, ...a);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
const check = (name, ok, detail = '') => { results.push({ name, ok }); console.log(ok ? '  ✓' : '  ✗', name, typeof detail === 'string' ? detail : JSON.stringify(detail)); };
const near = (a, b, d) => Math.abs(a - b) <= d;
async function startMatch(P, N) {
  await ev((P, N) => {
    for (const s of window.game.scene.getScenes(true)) window.game.scene.stop(s.sys.settings.key);
    window.game.scene.start('ArenaScene', { elementId: P, enemyElementId: N, difficulty: 0 });
  }, P, N);
  await sleep(2500);
  await ev(() => { window.game.loop.sleep(); window.__t = performance.now();
    const real = window.__realNow ??= Date.now.bind(Date); const at = real(), t0 = window.__t; Date.now = () => at + (window.__t - t0); });
}
/** Steps the game without drawing it; `shot` draws one frame. */
const step = (n, draw = false) => ev((n, draw) => {
  const sm = window.game.scene; const render = sm.render;
  if (!draw) sm.render = () => {};
  try { for (let i = 0; i < n; i++) { window.__t += 16; window.game.loop.step(window.__t); } } finally { sm.render = render; }
}, n, draw);
const sc = (fn, ...a) => ev((src, ...a) => { const sc = window.game.scene.getScene('ArenaScene'); return (new Function('sc', 'k', ...a.map((_, i) => 'a' + i), 'return (' + src + ')(sc,k,' + a.map((_, i) => 'a' + i).join(',') + ')'))(sc, sc.kits.get('metal'), ...a); }, fn.toString(), ...a);
const shot = async (name) => { if (SHOTS) { await step(1, true); await page.screenshot({ path: `${SHOTS}/${name}.png` }); } };
const place = (px, py, nx, ny) => sc((sc, k, px, py, nx, ny) => { sc.player.setPosition(px, py); sc.player.body.reset(px, py); sc.npc.setPosition(nx, ny); sc.npc.body.reset(nx, ny); }, px, py, nx, ny);
const aimAt = (x, y) => sc((sc, k, x, y) => {
  if (!k.__p) { const o = k.aimPoint.bind(k); k.aimPoint = (w) => (w === 'player' && k.__aim ? k.__aim : o(w)); k.__p = true; }
  k.__aim = { x, y };
}, x, y);
const setup = async (up = [], mastery = false) => {
  await startMatch('metal', 'fire'); await step(5);
  await sc((sc, k, up, m) => {
    sc.npc.doAI = () => { if (!k.locksNpc()) sc.npc.body.setVelocity(0, 0); return null; };
    // Whatever it threw before it was frozen, and any burn it left.
    for (const p of sc.projectiles.getChildren()) if (!p.isFromPlayer) { p.setActive(false).setVisible(false); p.body?.stop(); if (p.body) p.body.enable = false; }
    sc.npc.speed = 0; sc.npc.maxHp = 5000; sc.npc.hp = 5000; sc.player.maxHp = sc.player.hp = 200;
    k.api.hasUpgrade = (o, s) => o === 'player' && up.includes(s);
    k.api.hasFocus = (o, id) => o === 'player' && k.__focus === id;
    k.api.masteryOn = () => m;
  }, up, mastery);
  await place(400, 320, 460, 320); await aimAt(900, 320); await step(3);
};
const npcHp = () => sc((sc) => sc.npc.hp);
const st = () => sc((sc, k) => ({ hp: sc.player.hp, blood: sc.player.bloodHp, x: Math.round(sc.player.x), tiers: k.puddles.map((p) => p.tier).sort().join(''), ch: k.chakrams.length, shards: k.shrapnel.size, armored: k.armored('player') }));
const pools = (list) => sc((sc, k, list) => { k.puddles = []; for (const [x, y, t] of list) k.puddles.push({ id: k.nextId++, owner: 'player', x, y, tier: t, seed: x % 10, r: 10, into: 0, pullAt: -9999, dir: 0, tx: x, ty: y }); }, list);
const call = (m, ...a) => sc((sc, k, m, a) => { k[m](...a); }, m, a);

if (PART.includes('a')) {
  console.log('\n[a] slash, puddles, combo');
  await setup();
  await shot('a0-knight');
  let h = await npcHp();
  await call('doClick', 'player', 900, 320); await step(5); await shot('a1-slash'); await step(20);
  let s = await st();
  check('slash 25 and one small puddle', h - await npcHp() === 25 && s.tiers === '0', [h - await npcHp(), s]);
  check('knocked back', await sc((sc) => sc.npc.x) > 490, await sc((sc) => sc.npc.x));
  await place(400, 320, 900, 100); await call('doClick', 'player', 900, 320); await step(2);
  s = await st(); check('a miss drips too', [...s.tiers].reduce((n, t) => n + 2 ** t, 0) === 2, s);
  await pools([[300, 200, 0], [325, 200, 0], [300, 240, 0], [325, 240, 0], [700, 500, 0]]);
  await step(120); s = await st();
  check('four small run into one large', s.tiers === '02', s);
  await pools([[250, 440, 0], [330, 440, 1], [430, 440, 2]]); await step(30); await shot('a2-sizes');
  await setup(['click']);
  h = await npcHp();
  await call('doClick', 'player', 900, 320); await step(14); await shot('a3-second-slice'); await step(12); await shot('a4-stab'); await step(30);
  s = await st();
  check('combo: 16 + 16 + 24, dashes, 3 small', h - await npcHp() === 56 && s.x > 480, [h - await npcHp(), s]);
  check('three puddles of blood', [...s.tiers].reduce((n, t) => n + 2 ** t, 0) === 3, s.tiers);
}

if (PART.includes('b')) {
  console.log('\n[b] siphon, chakram');
  await setup();
  await place(400, 320, 900, 100);
  await sc((sc) => { sc.player.hp = 100; });
  await pools([[600, 320, 0], [560, 380, 1], [640, 280, 2], [250, 320, 2]]);
  await call('doE', 'player', 900, 320); await step(45); await shot('b1-siphon'); await step(150);
  let s = await st();
  check('heals 28 and leaves the one behind', near(s.hp, 128, 2) && s.tiers === '2', s);
  await setup(['e']);
  await place(400, 320, 560, 320); await sc((sc) => { sc.player.hp = 100; });
  let h = await npcHp();
  await call('doE', 'player', 900, 320); await step(60); await shot('b2-sanguine'); await step(126); await shot('b3-strike'); await step(20);
  const dealt = h - await npcHp(); s = await st();
  check('drains about 27-30, strikes 17-18, heals', dealt >= 42 && dealt <= 50 && s.hp >= 120, [dealt, s]);
  await setup();
  await place(300, 320, 620, 320); h = await npcHp();
  await call('doR', 'player', 900, 320); await step(20); await shot('b4-chakram'); await step(70);
  s = await st();
  check('chakram 20, medium puddle, home again', h - await npcHp() === 20 && s.tiers === '1' && s.ch === 0, [h - await npcHp(), s]);
  await setup(['r']);
  await place(300, 320, 620, 320); h = await npcHp();
  await call('doR', 'player', 900, 320); await call('doR', 'player', 900, 340);
  check('two at once', (await st()).ch === 2);
  let slices = 0;
  for (let i = 0; i < 400; i++) {
    const hit = await sc((sc, k) => { const c = k.chakrams.find((c) => c.state === 'back' && Math.hypot(c.x - sc.player.x, c.y - sc.player.y) < 80); if (c && c.slices < 3) { k.slash('player', 0, 1, 0, 0, 200); return true; } return false; });
    if (hit) { slices++; if (slices === 1) await shot('b5-slice'); }
    await step(1);
    if (!(await st()).ch) break;
  }
  const d = h - await npcHp();
  check('each goes back out 3 times, harder', near(d, 2 * (20 + 23 + 26 + 30), 8), d);
}

if (PART.includes('c')) {
  console.log('\n[c] shield, bloodsteel');
  await setup();
  await call('doF', 'player'); await step(20);
  await sc((sc) => sc.player.takeDamage(80)); await step(1); await shot('c1-shield');
  check('blocks everything', (await st()).hp === 200, await st());
  await step(175); await sc((sc) => sc.player.takeDamage(30)); await step(2);
  check('gone after 3s', (await st()).hp === 170, await st());
  await setup(['f']);
  await place(400, 320, 900, 100); await pools([[500, 330, 1], [330, 250, 2], [420, 420, 0]]);
  await call('doF', 'player');
  await sc((sc, k) => { Object.defineProperty(k.api.fKey, 'isDown', { configurable: true, writable: true, value: true }); k.sides.player.shield.hold = true; });
  for (let i = 0; i < 6; i++) { await sc((sc, k) => { if (k.sides.player.shield) k.sides.player.shield.hold = true; }); await step(1); }
  await shot('c2-clotting');
  for (let i = 0; i < 60; i++) { await sc((sc, k) => { if (k.sides.player.shield) k.sides.player.shield.hold = true; }); await step(1); }
  const z = await sc((sc, k) => ({ extra: k.sides.player.shield?.extra, clot: k.sides.player.shield?.clot, n: k.puddles.length }));
  check('drinks 3 puddles for 2.8s more', near(z.extra ?? 0, 2800, 1) && z.n === 0, z);
  await sc((sc) => sc.player.takeDamage(40)); await step(3); await shot('c3-clotted-hit');
  check('a blocked hit bleeds', (await st()).tiers === '1' && (await st()).hp === 200, await st());
  await setup(['q']);
  await place(400, 320, 460, 320); await pools([[500, 330, 1], [230, 250, 2], [420, 420, 0], [800, 500, 2]]);
  await call('doQ', 'player'); await step(14); await shot('c4-gather'); await step(30); await shot('c5-bloodsteel');
  let s = await st();
  check('50 + 8 + 16 + 4 + 16 blood health', s.blood === 94 && s.tiers === '' && s.hp === 200, s);
  await sc((sc) => sc.player.takeDamage(45)); await step(3); s = await st(); await shot('c6-burst');
  check('45 off it: 2 drops, 2 bursts, no health lost', s.blood === 49 && s.shards >= 6 && s.hp === 200 && s.tiers.length >= 1, s);
  await step(60); const b0 = (await st()).blood; let h = await npcHp();
  await place(400, 320, 460, 320); await call('doClick', 'player', 900, 320); await step(4); await shot('c7-bloodsword');
  s = await st();
  check('lifesteal 35%', near(s.blood - b0, 8.75, 0.01) && h - await npcHp() === 25, [b0, s.blood]);
  await step(30); await sc((sc) => sc.player.takeDamage(100)); await step(3); s = await st(); await shot('c8-shatter');
  check('shatters, the rest lands on health', s.blood === 0 && s.hp < 200 && !s.armored && !(await sc((sc, k) => k.borne('player'))), s);
}

if (PART.includes('d')) {
  console.log('\n[d] mastery');
  await setup([], true);
  await place(400, 320, 900, 100); await step(30); await shot('d0-mastered');
  const rest = await sc((sc, k) => { const l = k.sides.player.flail; return l && Math.hypot(l.x - sc.player.x, l.y - sc.player.y); });
  check('flail hangs slack', rest > 20 && rest < 112, rest);
  await place(400, 320, 540, 320); await step(2);
  await sc((sc, k) => { const l = k.sides.player.flail; l.x = 440; l.y = 320; l.vx = l.vy = 0; });
  let h = await npcHp(); let top = 0;
  await call('stab', 'player', 0); await step(4); await shot('d1-flail-out');
  await sc((sc, k) => { k.sides.player.stab = null; });
  top = await sc((sc, k) => k.flailSpeed(k.sides.player.flail)); await step(30);
  check('a stab throws it into them', h - await npcHp() >= 15, [h - await npcHp(), Math.round(top)]);
  let far = 0; let nan = false;
  for (let i = 0; i < 20; i++) {
    await sc((sc, k, i) => { k.slash('player', i * 1.3, i % 2 ? 1 : -1, 0, 0, 200); }, i); await step(12);
    const d = await sc((sc, k) => { const l = k.sides.player.flail; return Math.hypot(l.x - sc.player.x, l.y - sc.player.y); });
    far = Math.max(far, d); if (!Number.isFinite(d)) nan = true;
  }
  check('stays on its chain however it is hit', !nan && far <= 193, Math.round(far));
  await place(300, 320, 620, 320); await step(2);
  await pools([[600, 380, 1], [660, 280, 1]]);
  await sc((sc, k) => { sc.player.bloodHp = 60; const l = k.sides.player.flail; l.x = 380; l.y = 320; l.vx = 900; l.vy = 0; k.doR('player', 900, 320); const c = k.chakrams[0]; c.x = 385; c.y = 320; });
  h = await npcHp(); await step(1);
  const c = await sc((sc, k) => { const c = k.chakrams[0]; return c && { power: c.power, blood: c.blood }; });
  await step(14); await shot('d2-blood-chakram'); await step(100);
  check('flail bats it: more power, bloodsteel', c?.power > 1.5 && c.blood, c);
  check('ricochets off both puddles: three cuts', h - await npcHp() >= 120, h - await npcHp());
  await setup([], true);
  await place(400, 320, 540, 320); await sc((sc, k) => { const l = k.sides.player.flail; l.x = 360; l.y = 330; }); h = await npcHp();
  await call('doSpear', 'player', 0); await step(12); const first = h - await npcHp(); await step(60); await shot('d3-spear'); await step(150);
  const total = h - await npcHp(); let s = await st();
  check('spear: 18 first, about 50 in all', first === 18 && total >= 45 && total <= 56, [first, total]);
  const blood = await sc((sc, k) => k.puddles.reduce((n, p) => n + [4, 8, 16][p.tier], 0));
  check('medium plus small puddles', blood >= 8 + 4 * 4, [blood, s.tiers]);
  await place(400, 320, 900, 500); await step(400);
  check('they bleed puddles where they stand', await sc((sc, k) => k.puddles.some((p) => p.x > 850)), await st());
  await step(500); check('and stop after 15s', await sc((sc, k) => k.bleeds.size) === 0);
}

if (PART.includes('e')) {
  console.log('\n[e] bot against bot-side kit, focuses, keys');
  await startMatch('fire', 'metal'); await step(5);
  const seen = await sc((sc, k) => {
    k.api.hasUpgrade = (o) => o === 'npc'; k.api.npcMasteryOn = () => true; k.api.npcMasteryBind = (s) => (s === 'shift' ? 'blood-letter' : null);
    sc.player.maxHp = sc.player.hp = 90000; sc.npc.maxHp = 400; sc.npc.hp = 200; sc.npc.difficulty = { ...sc.npc.difficulty, castSkipChance: 0 };
    window.__seen = {}; const o = k.bot.bind(k); k.bot = (b) => { const r = o(b); if (r) window.__seen[r] = (window.__seen[r] ?? 0) + 1; return r; };
    window.__slices = 0; const s = k.slice.bind(k); k.slice = (c) => { const r = s(c); if (r) window.__slices++; return r; };
    return true;
  });
  for (let i = 0; i < 12; i++) { await step(150); await sc((sc) => { sc.npc.addUltCharge?.(80); if (sc.npc.hp < 150) sc.npc.hp = 200; sc.player.x += 0; }); if (i === 5) await shot('e1-bot'); }
  const b = await ev(() => ({ seen: window.__seen, slices: window.__slices }));
  check('bot uses slash, siphon, chakram, bloodsteel, spear', ['metal-slash', 'metal-siphon', 'metal-chakram', 'metal-bloodsteel', 'blood-letter'].every((i) => b.seen[i] > 0) && seen, b);
  check('bot slice-bounces', b.slices > 0, b.slices);
  await setup();
  await sc((sc, k) => { k.__focus = 'metal-wrecker'; }); await place(300, 320, 620, 320);
  let h = await npcHp(); await call('doR', 'player', 900, 320); await step(90); const w = h - await npcHp();
  await place(400, 320, 460, 320); h = await npcHp(); await call('doClick', 'player', 900, 320); const ws = h - await npcHp();
  check('wrecker: chakram 28, slash 16', w === 28 && ws === 16, [w, ws]);
  await setup(); await sc((sc, k) => { k.__focus = 'metal-bloodletter'; }); h = await npcHp();
  await call('doClick', 'player', 900, 320); await step(400); const bl = h - await npcHp();
  check('bloodletter: 25 + 3 a second', bl >= 25 + 15 && bl <= 25 + 18, bl);
  await setup(); await sc((sc, k) => { k.__focus = 'metal-ironblood'; }); await call('doQ', 'player'); await step(2);
  check('ironblood: 90 from a dry floor', (await st()).blood === 90, await st());
  await setup(['f']);
  await page.mouse.move(900, 400); await ev(() => window.game.loop.wake()); await sleep(300);
  // Hold each key until the game has seen it: frames are slow when several of these run at once.
  const until = async (fn) => { for (let i = 0; i < 40; i++) { if (await sc(fn)) return true; await sleep(100); } return false; };
  const keys = {};
  await page.keyboard.down('e'); keys.e = await until((sc, k) => !!k.sides.player.siphon); await page.keyboard.up('e');
  await page.keyboard.down('r'); keys.r = await until((sc) => sc.player.getCooldownRatio('metal-chakram') < 1); await page.keyboard.up('r');
  await page.keyboard.down('f'); keys.f = await until((sc, k) => !!k.sides.player.shield?.hold);
  await page.keyboard.up('f'); await page.mouse.down(); await sleep(150); await page.mouse.up();
  check('real keys cast E, R and F, and F holds', keys.e && keys.r && keys.f, keys);
}

if (PART.includes('f')) {
  console.log('\n[f] online: our own relays, replayed as a mirrored opponent');
  await startMatch('metal', 'metal'); await step(5);
  await sc((sc, k) => {
    sc.npc.doAI = () => null; sc.npc.speed = 0; sc.npc.netGhost = true;
    window.__sent = []; const real = k.api;
    // The same kit, told it is online; everything it sends comes straight back as the other side's.
    k.api = new Proxy(real, { get: (t, p) => (p === 'isOnline' ? true : p === 'isInvasion' ? false : p === 'broadcast' ? (id) => { window.__sent.push(id); k.replayNet(id); }
      : p === 'hasUpgrade' ? () => true : p === 'hasFocus' ? () => false : p === 'masteryOn' || p === 'npcMasteryOn' ? () => true : Reflect.get(t, p, t)) });
  });
  await place(250, 200, 710, 200); await aimAt(900, 200); await step(5);
  await call('spill', 'player', 200, 500, 1); await call('spill', 'player', 400, 420, 0); await step(60);
  const m = await sc((sc, k) => { const w = sc.kits.get('metal').api.width; return k.puddlesOf('player').map((p) => { const q = k.puddlesOf('npc').find((r) => r.id === -p.id); return q && q.tier === p.tier && Math.abs(w - p.x - q.x) < 3 && Math.abs(p.y - q.y) < 3; }); });
  check('puddles mirror', m.length === 2 && m.every(Boolean), m);
  await place(250, 200, 710, 560); await call('doR', 'player', 900, 200); await step(12); await shot('f1-online');
  const c = await sc((sc, k) => { const a = k.chakrams.find((c) => c.owner === 'player'), b = k.chakrams.find((c) => c.owner === 'npc'); return a && b && [Math.round(k.api.width - a.x - b.x), Math.round(a.y - b.y), k.chakrams.length]; });
  check('chakram mirrors', c && Math.abs(c[0]) < 12 && Math.abs(c[1]) < 12, c); await step(140);
  check('and both are gone', (await st()).ch === 0);
  await call('doClick', 'player', 900, 200); await step(3);
  check('combo swing replays', await sc((sc, k) => !!k.sides.npc.swing)); await step(60);
  const h0 = (await st()).hp; await place(250, 200, 390, 200); await call('doSpear', 'player', 0); await step(30);
  const z = await sc((sc, k) => ({ stuck: k.sides.npc.spear?.stuckAt > 0, bleed: k.bleeds.has(sc.player), n: k.puddlesOf('npc').length }));
  check('spear sticks and bleeds on the other screen, no damage from the replica', z.stuck && z.bleed && (await st()).hp === h0, z); await step(230);
  await call('doQ', 'player'); await step(25);
  const kinds = await ev(() => [...new Set(window.__sent.map((s) => s.split(':')[0]))]);
  check('relays seen', ['mtl-pd', 'mtl-ck', 'mtl-cx', 'mtl-sw', 'mtl-bl', 'mtl-bs', 'mtl-bd', 'mtl-fl'].every((k) => kinds.includes(k)), kinds);
}

check('no errors', errors.length === 0, errors.slice(0, 3));
console.log(`\n${results.filter((r) => r.ok).length}/${results.length} passed`);
if (process.env.CHROME) await browser.close(); else { await page.close(); browser.disconnect(); }
process.exit(results.every((r) => r.ok) ? 0 : 1);
