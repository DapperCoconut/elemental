// Headless smoke test for Plasma. Needs the dev server on :5173.
//   CHROME=/path/to/chrome-headless-shell LD_LIBRARY_PATH=... node .verify-plasma.mjs [screenshot-dir] [a|b|c|d|e|f|g]
// The parts are independent: run them side by side. No part letter runs all of them.
import puppeteer from './node_modules/puppeteer-core/lib/puppeteer/puppeteer-core.js';
const URL = process.env.URL ?? 'http://localhost:5173';
const SHOTS = process.argv[2] || null;
const PART = process.argv[3] ?? 'abcdefg';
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
const sc = (fn, ...a) => ev((src, ...a) => { const sc = window.game.scene.getScene('ArenaScene'); return (new Function('sc', 'k', ...a.map((_, i) => 'a' + i), 'return (' + src + ')(sc,k,' + a.map((_, i) => 'a' + i).join(',') + ')'))(sc, sc.kits.get('plasma'), ...a); }, fn.toString(), ...a);
const shot = async (name) => { if (SHOTS) { await step(1, true); await page.screenshot({ path: `${SHOTS}/${name}.png` }); } };
const place = (px, py, nx, ny) => sc((sc, k, px, py, nx, ny) => { sc.player.setPosition(px, py); sc.player.body.reset(px, py); sc.npc.setPosition(nx, ny); sc.npc.body.reset(nx, ny); }, px, py, nx, ny);
const aimAt = async () => {};
const setup = async (up = [], mastery = false) => {
  await startMatch('plasma', 'fire'); await step(5);
  await sc((sc, k, up, m) => {
    sc.npc.doAI = () => { sc.npc.body.setVelocity(0, 0); return null; };
    // Whatever it threw before it was frozen, and any burn it left.
    for (const p of sc.projectiles.getChildren()) if (!p.isFromPlayer) { p.setActive(false).setVisible(false); p.body?.stop(); if (p.body) p.body.enable = false; }
    sc.npc.speed = 0; sc.npc.maxHp = 5000; sc.npc.hp = 5000; sc.player.maxHp = sc.player.hp = 200;
    k.api.hasUpgrade = (o, s) => o === 'player' && up.includes(s);
    k.api.hasFocus = (o, id) => o === 'player' && k.__focus === id;
    k.api.masteryOn = () => m; k.sides.player.triAt = 0;
  }, up, mastery);
  await place(400, 320, 460, 320); await aimAt(900, 320); await step(3);
};
const npcHp = () => sc((sc) => sc.npc.hp);

const call = (m, ...a) => sc((sc, k, m, a) => { k[m](...a); }, m, a);
/** Put phaser `i` somewhere, still, with nobody spared. */
const tri = (x, y, vx = 0, vy = 0, i = 0) => sc((sc, k, x, y, vx, vy, i) => { const t = k.tris[i]; Object.assign(t, { x, y, vx, vy, charge: null, dash: null }); t.hits.clear(); }, x, y, vx, vy, i);
const st = () => sc((sc, k) => ({ hp: sc.player.hp, t: k.tris.map((t) => [Math.round(t.x), Math.round(t.y), k.boostOf(t), k.sawOf(t)]), cur: k.currents.length, bl: k.blades.length, sk: k.seekers.length, orbs: k.orbs.length, un: k.unstable('player'), stacks: k.sides.player.stacks }));

if (PART.includes('a')) {
  console.log('\n[a] phaser, passive');
  await setup(); await place(200, 500, 800, 150);
  check('one phaser from the start', (await st()).t.length === 1);
  await tri(400, 320); for (let i = 0; i < 6; i++) { await call('doPulse', 'player', 700, 320); await step(10); }
  let s = await st(); check('pulses drag it', s.t[0][0] > 560 && s.t[0][0] < 800, s.t); await shot('a1-pull');
  let h = await npcHp(); await tri(700, 150, 420, 0); await step(12);
  check('touch 8-18 once', near(h - await npcHp(), 17, 3), h - await npcHp());
  await sc((sc) => { sc.player.hp = 200; }); await tri(200, 440, 0, 420); await step(10); s = await st();
  check('and hurts you for 60%', near(200 - s.hp, 10, 2), s);
  await tri(900, 600); await sc((sc, k) => { sc.player.hp = 200; k.sides.player.bank = 0; k.selfHit('player', 25, true); }); await step(3); s = await st(); await shot('a2-unstable');
  check('25 self damage: unstable, one stack', s.un && s.stacks === 1 && s.hp === 175, s);
  const inv = await sc((sc) => { const b = sc.player.hp; sc.player.takeDamage(50); sc.player.takeDamage(50, { netApplied: true, pierce: true }); sc.player.applySelfDamage(20); return b - sc.player.hp; });
  check('nothing lands while unstable', inv === 0, inv);
  await step(130);
  const res = await sc((sc, k) => { k.sides.player.stacks = 40; k.writeBody(); const b = sc.player.hp; sc.player.takeDamage(50); return b - sc.player.hp; });
  check('resistance caps at 40%', res === 30, res);
  const x0 = await sc((sc) => sc.player.x);
  await page.keyboard.down('Space'); await step(3); await page.keyboard.up('Space'); await step(12);
  s = await st(); check('Space: unstable, does not move', s.un && Math.abs(await sc((sc) => sc.player.x) - x0) < 1, s);
  await setup(['click']); await place(500, 320, 800, 100); await tri(620, 320, 0, 0, 0); await tri(380, 320, 0, 0, 1); await step(3); await shot('a3-finicky'); await step(25);
  s = await st(); check('two, drifting at you', s.t.length === 2 && s.t[0][0] < 615, s);
}
if (PART.includes('b')) {
  console.log('\n[b] current');
  await setup(['e']); await place(200, 320, 500, 320); await tri(860, 560);
  let h = await npcHp();
  await call('doCurrent', 'player', 900, 320, 180); await step(20); await shot('b1-current'); await step(180);
  const hit = h - await npcHp(); check('burns on the way past', hit >= 4 && hit < 40, hit);
  let s = await st(); check('stops at the wall and stays', s.cur === 1, s);
  await place(200, 560, 760, 420);
  await sc((sc, k) => { k.currents = []; k.doCurrent('player', 900, 560, 150); const c = k.currents[0]; Object.assign(c, { ax: 500, ay: 150, bx: 500, by: 450, vx: 0, vy: 0 }); });
  await tri(430, 300, 500, 0); await step(16); s = await st(); check('a phaser that crosses is fed', s.t[0][2] === 1, s);
  h = await npcHp(); await tri(700, 300); await step(70); await shot('b2-fed'); check('and strikes with lightning', h - await npcHp() >= 7, h - await npcHp());
  await sc((sc, k) => { k.doCurrent('player', 900, 560, 150); const c = k.currents[1]; Object.assign(c, { ax: 350, ay: 300, bx: 650, by: 300, vx: 0, vy: 0 }); });
  await tri(560, 250, 0, 500); await step(6); await shot('b3-crossed'); await step(6); s = await st(); check('crossed currents feed it more', s.t[0][2] === 2, s);
  await place(200, 560, 400, 300); h = await npcHp(); await step(30); check('a crossed current burns harder', h - await npcHp() >= 20, h - await npcHp());
}
if (PART.includes('c')) {
  console.log('\n[c] unstable charge');
  for (const d of [90, 220, 420]) {
    for (const move of [false, true]) {
      await setup(['r']); await place(480, 320, 100, 100); await tri(480 - d, 320); await call('doCharge', 'player');
      await sc((sc) => { sc.player.hp = sc.player.maxHp = 1000; });
      let left = 0, locked = false;
      for (let i = 0; i < 170; i++) {
        const c = await sc((sc, k) => ({ l: !!k.tris[0].charge?.locked, d: !!k.tris[0].dash, hp: sc.player.hp }));
        if (c.l && !locked) { locked = true; if (d === 220 && !move) await shot('c1-locked'); }
        if (move && (c.l || c.d)) await sc((sc) => { const v = sc.player.speed; sc.player.setPosition(sc.player.x, sc.player.y + v * 0.016); sc.player.body.reset(sc.player.x, sc.player.y); });
        left = 1000 - c.hp;
        await step(1);
      }
      check(`${d}px, ${move ? 'walking: missed' : 'standing: hit for 21'}`, locked && (move ? left === 0 : left === 21), left);
      if (d === 220 && !move) check('rebound: charging again', await sc((sc, k) => !!k.tris[0].charge && !k.tris[0].charge.rebound));
    }
  }
}
if (PART.includes('d')) {
  console.log('\n[d] blades, chaos, saw');
  await setup(['f']); await place(300, 320, 520, 320); await tri(860, 560);
  let h = await npcHp(); await call('doBlades', 'player'); await step(8); await shot('d1-blades'); await step(22);
  let s = await st(); check('three blades, 9 each', s.bl === 3 && h - await npcHp() === 9, [s, h - await npcHp()]);
  await step(40); await shot('d2-pivot'); check('turning at a wall', await sc((sc, k) => k.blades.some((b) => b.pivots === 1)));
  let upward = false; for (let i = 0; i < 20 && !upward; i++) { await step(5); upward = await sc((sc, k) => k.blades.length === 4 && k.blades[3].pivots === 0 && Math.abs(k.blades[3].ang + Math.PI / 2) < 0.01 && k.blades[3].y < sc.npc.y - 30); } check('chaos: one more, going up', upward);
  await sc((sc, k) => { k.chaos.clear(); k.blades = k.blades.slice(0, 1); Object.assign(k.blades[0], { x: 400, y: 200, ang: 0, pivotUntil: 0, pivots: 0 }); }); await place(200, 560, 600, 560); await tri(500, 200); await step(14);
  s = await st(); check('a blade gives a phaser a saw', s.t[0][3] === 1, s); await shot('d3-saw');
  await sc((sc, k) => { k.blades = []; }); await place(200, 560, 540, 200); h = await npcHp(); await step(26); check('the saw shreds and inflicts chaos', h - await npcHp() >= 8 && await sc((sc, k) => k.chaos.has(sc.npc)), h - await npcHp());
  await sc((sc, k) => { k.doCurrent('player', 900, 560, 150); Object.assign(k.currents[0], { ax: 560, ay: 100, bx: 560, by: 300, vx: 0, vy: 0 }); }); await tri(500, 200, 400, 0); await step(12);
  s = await st(); check('a current makes it bigger', s.t[0][3] === 2, s); await shot('d4-big-saw');
  await sc((sc, k) => { k.blades = []; k.chaos.clear(); k.currents = []; }); await tri(900, 100); await place(480, 600, 100, 600); await call('doBlades', 'player');
  let n = 0; const ids = await sc((sc, k) => k.blades.map((b) => b.id)); while (n < 960 && await sc((sc, k, ids) => k.blades.some((b) => ids.includes(b.id)), ids)) { await sc((sc) => { sc.player.hp = 200; }); await step(30); n += 30; } check('they shatter after three turns', n > 400 && n < 960, n * 16);
}
if (PART.includes('e')) {
  console.log('\n[e] pure chaos, plasmorb, bot');
  await setup(); await place(150, 560, 700, 200); await tri(640, 260);
  let h = await npcHp(); await call('doPureChaos', 'player'); await step(8); await shot('e1-volley'); let s = await st();
  check('five orbs at the enemy', s.sk === 5 && await sc((sc, k) => k.seekers.every((q) => !q.hostile)), s); await step(90); check('8 each', h - await npcHp() >= 32, h - await npcHp());
  await tri(400, 560); await step(240); check('nobody near: they turn on you', await sc((sc, k) => k.seekers.some((q) => q.hostile) || sc.player.hp < 200));
  await setup(['q']); await place(150, 560, 800, 120); await tri(480, 320); await call('doPureChaos', 'player'); await step(40); await shot('e2-charge'); await step(42);
  const v = await sc((sc, k) => Math.hypot(k.tris[0].vx, k.tris[0].vy)); await shot('e3-final'); check('final: thrown by its volley', v > 500, v);
  await sc((sc, k) => { window.__v = 1; const o = k.volley.bind(k); k.volley = (...a) => { window.__v++; return o(...a); }; });
  for (let i = 0; i < 27; i++) { await sc((sc) => { sc.player.hp = 200; }); await step(50); }
  const vol = await sc((sc, k) => [window.__v, k.sides.player.storm]);
  check('eight volleys', vol[0] === 8 && vol[1] === null, vol);
}
if (PART.includes('f')) {
  console.log('\n[f] plasmorb, relay');
  let h, s;
  await setup([], true); await place(200, 500, 700, 200); await tri(500, 200); await call('doPlasmorb', 'player', 700, 200); await step(5); await shot('e4-orb-shot'); await step(40); s = await st(); check('orb takes hold', s.orbs === 1, s);
  h = await npcHp(); await step(125); const slow = h - await npcHp(); await sc((sc, k) => { const o = k.orbs[0], t = k.tris[0]; t.x = o.x; t.y = o.y; t.hits.set(sc.npc, Infinity); }); await step(12); await shot('e5-orb-fast'); h = await npcHp(); await step(125); const fast = h - await npcHp();
  check('bumped, it burns faster', slow >= 6 && slow <= 10 && fast > slow * 2, [slow, fast]);
  await sc((sc, k) => { k.orbs = []; const t = k.tris[0]; t.boost = 1; t.boostUntil = sc.time.now + 9000; }); await tri(400, 200); await call('doPlasmorb', 'player', 700, 200); check('fed: a laser, at once', (await st()).orbs === 1); await step(2); await shot('e6-laser');
  // Relay round trip: what the player's machine sends, read back as the npc's.
  await startMatch('plasma', 'plasma'); await step(5);
  const net = await sc((sc, k) => { let got = ''; Object.defineProperty(k, 'online', { get: () => true }); k.send = (id) => { got = id; }; k.doBlades('player'); k.doPureChaos('player'); k.doCurrent('player', 900, 320); k.sentAt = -999; k.syncField(); const c = [k.trisOf('player').length, k.blades.filter((b) => b.owner === 'player').length, k.seekers.filter((b) => b.owner === 'player').length]; k.simulates = (o) => o === 'player'; k.replayNet(got); const t = k.trisOf('player')[0], m = k.trisOf('npc')[0]; return { len: got.length, c, d: [k.trisOf('npc').length, k.blades.filter((b) => b.owner === 'npc').length, k.seekers.filter((b) => b.owner === 'npc').length], mirror: Math.round(t.x + m.x) - sc.scale.width }; });
  check('field relays and mirrors', net.c.join() === net.d.join(), net); await step(30);
}
if (PART.includes('g')) {
  console.log('\n[g] bot');
  // The bot, with everything, against a player who stands there.
  await startMatch('fire', 'plasma'); await step(5);
  await sc((sc, k) => { sc.player.maxHp = sc.player.hp = 99999; sc.npc.maxHp = sc.npc.hp = 99999; sc.npc.difficulty = { ...sc.npc.difficulty, castSkipChance: 0, aimOffsetDeg: 2 }; sc.npc.ultCharge = 9999; k.api.hasUpgrade = (o) => o === 'npc'; k.api.npcMasteryOn = () => true; k.api.npcMasteryBind = () => 'plasmorb'; window.__c = {};
    for (const m of ['doPulse', 'doCurrent', 'doCharge', 'doBlades', 'doPureChaos', 'doPlasmorb']) { const o = k[m].bind(k); k[m] = (w, ...a) => { __c[m] = (__c[m] ?? 0) + 1; return o(w, ...a); }; } });
  await step(1900); await shot('e7-bot'); const b = await sc((sc) => ({ c: window.__c, dealt: 99999 - sc.player.hp, self: 99999 - sc.npc.hp }));
  check('the bot uses all six and does more to you than itself', Object.keys(b.c).length === 6 && b.dealt > b.self, b);
}
console.log(`\n${results.filter((r) => r.ok).length}/${results.length} passed; ${errors.length} page errors`);
await page.close(); await browser.close();
process.exit(results.every((r) => r.ok) && !errors.length ? 0 : 1);
