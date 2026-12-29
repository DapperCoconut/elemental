// Headless test for Gunpowder's upgrades, cannon and Blast Infuse. Needs the dev server on :5173.
//   CHROME=/path/to/chrome-headless-shell LD_LIBRARY_PATH=... node .verify-gunpowder.mjs <a|b|c|d|e|scan|raw> [screenshot-dir | shard like 2/6]
// The parts are independent: run them side by side.
// scan: a bot of every element plays, and what Blast Infuse could be put into is listed for each.
import puppeteer from './node_modules/puppeteer-core/lib/puppeteer/puppeteer-core.js';
const URL = process.env.URL ?? 'http://localhost:5173';
const PART = process.argv[2] ?? 'a';
const SHOTS = PART === 'scan' || PART === 'raw' ? null : process.argv[3] || null;
const browser = process.env.CHROME
  ? await puppeteer.launch({ executablePath: process.env.CHROME, args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'], defaultViewport: { width: 1280, height: 800 }, protocolTimeout: 600000 })
  : await puppeteer.connect({ browserURL: 'http://127.0.0.1:9222', defaultViewport: { width: 1280, height: 800 } });
const page = await browser.newPage();
const errors = [];
page.on('pageerror', (e) => { errors.push(e.message); console.log('PAGE EXC', e.message, '\n', (e.stack || '').split('\n').slice(0, 8).join('\n')); });
page.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) { errors.push(m.text()); console.log('CONSOLE', m.text().slice(0, 900)); } });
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
  try { for (let i = 0; i < n; i++) { window.__t += 16; window.game.loop.step(window.__t); } } catch (e) { console.error('STEP THREW ' + e.stack.slice(0, 900)); throw e; } finally { sm.render = render; }
}, n, draw);
const sc = (fn, ...a) => ev((src, ...a) => { const sc = window.game.scene.getScene('ArenaScene'); return (new Function('sc', 'k', ...a.map((_, i) => 'a' + i), 'return (' + src + ')(sc,k,' + a.map((_, i) => 'a' + i).join(',') + ')'))(sc, sc.kits.get('gunpowder'), ...a); }, fn.toString(), ...a);
const shot = async (name) => { if (SHOTS) { await step(1, true); await page.screenshot({ path: `${SHOTS}/${name}.png` }); } };
const place = (px, py, nx, ny) => sc((sc, k, px, py, nx, ny) => { sc.player.setPosition(px, py); sc.player.body.reset(px, py); sc.npc.setPosition(nx, ny); sc.npc.body.reset(nx, ny); }, px, py, nx, ny);
const aimAt = (x, y) => sc((sc, k, x, y) => {
  if (!k.__p) { const o = k.aimPoint.bind(k); k.aimPoint = (w) => (w === 'player' && k.__aim ? k.__aim : o(w)); k.__p = true; }
  k.__aim = { x, y };
}, x, y);

const setup = async (up = [], mastery = false, foe = 'fire') => {
  await startMatch('gunpowder', foe); await step(5);
  await sc((sc, k, up, m) => {
    sc.npc.doAI = () => { sc.npc.body.setVelocity(0, 0); return null; };
    for (const p of [...sc.projectiles.getChildren()]) p.destroy();
    sc.npc.speed = 0; sc.npc.maxHp = 5000; sc.npc.hp = 5000; sc.player.maxHp = sc.player.hp = 200;
    k.api.hasUpgrade = (o, s) => o === 'player' && up.includes(s);
    k.api.masteryOn = () => m; k.api.masteryBind = (s) => (m && s === 'shift' ? 'blast-infuse' : null);
  }, up, mastery);
  await place(300, 320, 600, 320); await aimAt(600, 320); await step(3);
};
const hp = () => sc((sc) => sc.npc.hp);
const call = (m, ...a) => sc((sc, k, m, a) => k[m](...a), m, a);
const click = () => call('doClick', 'player', 600, 320);
const kinds = () => sc((sc, k) => k.balls.map((b) => b.kind));

if (PART === 'a') {
  console.log('[a] Side-Shot, Fused Powder');
  await setup();
  await click(); await step(20); let h = await hp(); await click(); await step(20);
  check('no upgrade: second click is the bayonet', (await kinds()).length === 0 && h === await hp());
  await setup(['click']); h = await hp();
  await click(); await step(20); check('musket 30', h - await hp() === 30, h - await hp());
  h = await hp(); await click(); check('then the pistol', (await kinds()).includes('pistol'), await kinds());
  await step(4); await shot('a1-pistol'); await step(26); check('pistol 12', h - await hp() === 12, h - await hp());
  const r0 = await sc((sc, k) => [k.sides.player.reloadUntil, k.sides.player.pistolUntil]);
  await click(); await step(2);
  const r1 = await sc((sc, k) => [k.sides.player.reloadUntil, k.sides.player.pistolUntil]);
  check('bayonet delays the musket only', r1[0] - r0[0] === 700 && r1[1] === r0[1], [r0, r1]);
  await step(120); check('pistol back before the musket', await sc((sc, k) => k.pistolReady('player') && !k.loaded('player')));
  await setup(['e']);
  await sc((sc, k) => k.powder(sc.npc, 'player')); await step(3); h = await hp();
  await sc((sc) => sc.npc.takeDamage(10, {})); await step(6);
  check('first hit lights, does not explode', h - await hp() === 10 && await sc((sc, k) => !!k.powders.get(sc.npc)?.litUntil), h - await hp());
  await shot('a2-lit'); h = await hp();
  await sc((sc) => sc.npc.takeDamage(10, {})); await step(6); const one = h - await hp();
  await step(40); await sc((sc) => sc.npc.takeDamage(10, {})); await step(6); const two = h - await hp();
  check('each later hit explodes', one === 28 && two === 56, [one, two]);
  await step(150); check('burnt off after 3s', await sc((sc, k) => !k.powders.has(sc.npc)));
}

if (PART === 'b') {
  console.log('[b] Signal Flare, cannon, Cycle Shot');
  await setup(['r']);
  await sc((sc, k) => { k.doR('player', 600, 320); k.doR('player', 200, 120); k.doR('player', 200, 520); }); await step(140);
  const m = await sc((sc, k) => k.mortars.map((q) => [Math.round(q.tx), Math.round(q.ty)]));
  check('a hit re-lays all three near them, not on one point', m.every(([x, y]) => Math.hypot(x - 600, y - 320) <= 61) && new Set(m.map(String)).size === 3, m);
  await shot('b1-flare');
  const n0 = await sc((sc, k) => { k.__n = 0; const p = k.shells.push.bind(k.shells); k.reaim('player', 600, 320); return k.mortars[0].nextAt - sc.time.now; });
  await step(60);
  const n1 = await sc((sc, k) => k.mortars[0].nextAt - sc.time.now);
  check('re-aim: 2.5x the rate', near((n0 - n1) / 960, 2.5, 0.15), (n0 - n1) / 960);
  await setup(); let h = await hp();
  await call('doF', 'player', 600, 320); await step(30);
  const press = (btn) => sc((sc, k, btn) => {
    const p = { leftButtonDown: () => btn === 'click', worldX: 600, worldY: 320, x: 600, y: 320 };
    if (btn !== 'click') { const key = k.api[btn]; key._justDown = true; key.isDown = true; }
    k.sides.player.ptrWasDown = false; k.handleInput(sc.time.now, p, 600, 320);
    if (btn !== 'click') { k.api[btn].isDown = false; k.api[btn]._justDown = false; }
  }, btn);
  await press('fKey'); check('no upgrade: F does not fire', await sc((sc, k) => k.cannonReady('player') && k.cannonShot('player') === 'round'));
  await press('click'); await step(30);
  check('click fires the cannon, not the musket', h - await hp() === 34 && await sc((sc, k) => k.loaded('player')), h - await hp());
  await setup(['f']); h = await hp();
  await call('doF', 'player', 600, 320); await step(20); await press('fKey');
  check('F loads canister', await sc((sc, k) => k.cannonShot('player')) === 'canister'); await step(2); await shot('b2-canister-aim');
  await place(300, 320, 440, 320); await press('click'); await step(3); await shot('b3-canister'); await step(40);
  const can = h - await hp(); check('canister: many 5s up close', can >= 35 && can % 5 === 0, can);
  await setup(['f']); await call('doF', 'player', 600, 320); await step(20); await press('fKey'); await press('fKey'); h = await hp();
  await press('click'); await step(16); await shot('b4-hot'); await step(8);
  const hot = h - await hp(); await step(60); await shot('b5-fire'); await step(300);
  const all = h - await hp();
  check('hot shot 24, then burns 2 a tick', hot === 24 && all >= 38 && all <= 46, [hot, all]);
  check('fire goes out', await sc((sc, k) => k.fires.length === 0 && k.burns.size === 0));
}

if (PART === 'c') {
  console.log('[c] Charge!');
  await setup(['q']); let h = await hp();
  await place(200, 320, 620, 250); await aimAt(620, 250); await call('doQ', 'player', 620, 250); await step(82);
  check('volley first', await sc((sc, k) => k.sides.player.squad?.firedAt !== null));
  await step(100); await shot('c1-charge'); const mid = await sc((sc, k) => k.sides.player.squad?.soldiers.map((s) => Math.round(s.x)));
  check('they run', mid && Math.max(...mid) > 280, mid); h = await hp(); await step(110);
  check('and explode on them', h - await hp() >= 48 && await sc((sc, k) => !k.sides.player.squad), h - await hp());
  await setup(['q']); await call('doQ', 'player', 600, 320); await step(20); await call('callCharge', 'player'); await step(5); await shot('c2-sabre'); await step(45);
  check('sent early: volley at once, then off', await sc((sc, k) => !!k.sides.player.squad?.charge));
}

if (PART === 'e') {
  console.log('[e] Blast Infuse');
  // The foe stands 240 on from the caster.
  const infuse = async (name, prep, want, { foe = 'fire', dmg = 42, at = [600, 320] } = {}) => {
    await setup([], true, foe); await place(300, 320, ...at); await step(2);
    await sc((sc, k, src) => (new Function('return (' + src + ')'))()(sc, k), prep.toString()); await step(1);
    const h0 = await hp();
    await call('doInfuse', 'player', 0); await step(20);
    const got = await sc((sc, k) => k.infusions.map((z) => z.it?.name ?? 'floor'));
    await step(70); if (SHOTS) await shot('c-' + name); await step(80);
    const d = h0 - await hp();
    check(name, got.length === 1 && want.test(got[0]) && (dmg === null || d === dmg), [got, d]);
  };
  await infuse('floor', () => {}, /^floor$/);
  await infuse('own-mortar', (sc, k) => { k.doR('player', 900, 320); const m = k.mortars[0]; m.x = 480; m.y = 320; m.nextAt = 1e12; }, /gunpowder.mortars/);
  await infuse('enemy-shield', (sc) => { sc.npc.shieldHp = 60; }, /^shield$/, { at: [500, 320] });
const { P } = { P: await ev(async () => { window.__P = (await import('/src/combat/Projectile.ts')).Projectile; return 1; }) };
  await infuse('shot', (sc) => { const q = new window.__P(sc, 470, 320, 'elem-fire', 5, true); sc.projectiles.add(q, true); q.launch(1, 0); }, /projectile/, { dmg: P ? 42 : 0 });
  await infuse('string', (sc) => { const k = sc.stringKit; k.strands.push({ id: 9999, owner: 'npc', kind: 'snag', tied: null, ox: 0, oy: 0, ax: 480, ay: 60, bx: 480, by: 600, nodes: Array.from({ length: 10 }, (_, i) => ({ x: 480, y: 60 + i * 60, vx: 0, vy: 0, px: 480, py: 60 + i * 60, ox: 480, oy: 60 + i * 60 })) }); k.update = () => {}; }, /string.strands/, { dmg: null });
  await infuse('earth-plate', (sc) => { sc.kits.get('earth').sides.npc.angle = Math.PI; }, /earth.shield/, { foe: 'earth', at: [500, 320] });
  check('the plate is broken by it', await sc((sc) => sc.kits.get('earth').sides.npc.main.broken || sc.kits.get('earth').sides.npc.main.regrowAt > 0));
}

if (PART === 'd') {
  console.log('[d] relays and bot');
  await startMatch('fire', 'gunpowder'); await step(5);
  await sc((sc, k) => { sc.npc.doAI = () => null; sc.npc.speed = 0; k.api.hasUpgrade = (o) => o === 'npc'; k.simulates = (o) => o === 'player'; });
  await place(300, 320, 600, 320);
  await sc((sc, k) => { k.doF('npc', 300, 320); k.replayNet('gpx-cs:1'); k.replayNet('gpx-cf:0:1'); }); await step(1);
  check('mirrored canister flies left', await sc((sc, k) => { const c = k.balls.filter((b) => b.kind === 'canister'); return c.length === 14 && c.every((b) => b.vx < 0 && !b.live); }), await sc((sc, k) => [k.balls.length, k.balls[0]?.vx, k.balls[0]?.live, k.sides.npc.cannon?.shot]));
  await sc((sc, k) => { k.doR('npc', 100, 100); k.replayNet('gpx-mf:500:300:510:310'); });
  check('flare re-lays the replica', await sc((sc, k) => k.mortars[0].tx === sc.scale.width - 510 && k.mortars[0].ty === 310));
  await sc((sc, k) => { k.replayNet('gpx-pw:6000'); k.replayNet('gpx-pi:3000'); k.replayNet('gpx-bn:2000'); }); await step(1);
  check('lit and burning on us', await sc((sc, k) => !!k.powders.get(sc.player)?.litUntil && k.burns.has(sc.player)));
  await sc((sc, k) => { sc.player.shieldHp = 50; k.replayNet('gpx-in:3.1416'); k.replayNet('gpx-ig:' + (sc.scale.width - 300) + ':320:2'); }); await step(2);
  check('their infusion found our shield', await sc((sc, k) => k.infusions[0]?.it?.name === 'shield'));
  await sc((sc, k) => k.replayNet('gpx-ix:' + (sc.scale.width - 300) + ':320:2')); await step(1);
  check('and took it', await sc((sc, k) => sc.player.shieldHp === 0 && k.infusions.length === 0));
  await sc((sc, k) => { k.doQ('npc', 300, 320); }); await step(60); await sc((sc, k) => { k.volley('npc', { x: 300, y: 320 }, false); k.replayNet('gpx-qc'); }); await step(3);
  check('replica charges', await sc((sc, k) => !!k.sides.npc.squad?.charge));
  // The bot.
  await ev(() => { window.game.scene.stop('ArenaScene'); window.game.scene.start('ArenaScene', { elementId: 'earth', enemyElementId: 'gunpowder', difficulty: 4 }); });
  await step(60);
  await sc((sc, k) => {
    delete k.simulates; window.__seen = {}; const c = (o, n) => { const f = o[n].bind(o); o[n] = (...a) => { if (a.some((x) => x === 'npc' || x?.owner === 'npc')) window.__seen[n] = (window.__seen[n] ?? 0) + 1; return f(...a); }; };
    for (const n of ['fireMusket', 'firePistol', 'thrust', 'slamHit', 'reaim', 'cycleShot', 'fireCannon', 'callCharge', 'startCharge', 'doInfuse', 'plantInfusion', 'blowInfusion', 'flareRelay', 'lightPowder']) c(k, n);
    k.api.hasUpgrade = (o) => o === 'npc'; k.api.npcMasteryOn = () => true; k.api.npcMasteryBind = () => 'blast-infuse';
    sc.player.maxHp = sc.player.hp = 90000; sc.npc.maxHp = sc.npc.hp = 90000;
  });
  for (let i = 0; i < 12; i++) { await step(300); await sc((sc, k, i) => { sc.npc.ultCharge = 1e6; sc.player.setPosition(250 + (i % 3) * 200, 200 + (i % 2) * 220); }, i); }
  const seen = await ev(() => window.__seen);
  check('bot uses everything new', ['firePistol', 'cycleShot', 'startCharge', 'doInfuse', 'blowInfusion', 'flareRelay', 'lightPowder'].every((n) => seen[n] > 0), seen);
}

if (PART === 'scan') {
  const [i, n] = (process.argv[3] ?? '1/1').split('/').map(Number);
  const ids = await ev(async () => { const m = await import('/src/data/ElementRoster.ts'); return Object.keys(m.ELEMENT_DATA_MAP); });
  // Or name them: scan goo,string,depths
  const named = isNaN(i) ? process.argv[3].split(',') : null;
  for (const id of named ?? ids.filter((_, j) => j % n === i - 1)) {
    await ev((id) => {
      window.__t ??= performance.now();
      for (const s of window.game.scene.getScenes(true)) window.game.scene.stop(s.sys.settings.key);
      window.game.scene.start('ArenaScene', { elementId: 'gunpowder', enemyElementId: id, difficulty: 3 });
      window.game.loop.sleep();
    }, id);
    await step(30);
    await sc((sc, k) => { sc.player.maxHp = sc.player.hp = 90000; sc.npc.maxHp = sc.npc.hp = 90000; window.__f = {}; window.__bad = []; });
    for (let r = 0; r < 36; r++) {
      await step(12);
      await sc((sc, k, r) => {
        sc.npc.ultCharge = 1e6;
        let list = []; const names = {}; try { list = k.api.infusables('npc'); } catch (e) { window.__bad.push('SCAN ' + e.stack.slice(0, 500)); }
        for (const it of list) { const p = it.pos(); if (!p) continue; names[it.name] = (names[it.name] ?? 0) + 1; }
        for (const [a, c] of Object.entries(names)) window.__f[a] = Math.max(window.__f[a] ?? 0, c);
        // Blow one of each up as it goes, to see that taking it away breaks nothing.
        if (r > 18 && r % 4 === 0) for (const nm of Object.keys(names)) {
          const it = list.find((x) => x.name === nm && x.pos()); if (!it) continue;
          try { it.destroy(); } catch (e) { window.__bad.push(nm + ' ' + e.message); }
        }
      }, r);
    }
    const f = await ev(() => [window.__f, window.__bad]);
    const mine = Object.entries(f[0]).filter(([a]) => !a.startsWith('gunpowder.')).map(([a, c]) => a + '×' + c);
    console.log((mine.length ? '  ' : '- ') + id + ': ' + (mine.join(', ') || 'nothing') + (f[1].length ? '  THROWS ' + [...new Set(f[1])] : ''));
  }
}
// raw <ids>: every list and object a kit ever fills, with its field names, to see what the scanner passes over.
if (PART === 'raw') {
  for (const id of process.argv[3].split(',')) {
    await ev((id) => {
      window.__t ??= performance.now();
      for (const s of window.game.scene.getScenes(true)) window.game.scene.stop(s.sys.settings.key);
      window.game.scene.start('ArenaScene', { elementId: 'gunpowder', enemyElementId: id, difficulty: 3 }); window.game.loop.sleep();
    }, id);
    await step(30);
    await sc((sc) => { sc.player.maxHp = sc.player.hp = 90000; sc.npc.maxHp = sc.npc.hp = 90000; window.__raw = {}; });
    for (let r = 0; r < 60; r++) {
      await step(8);
      const alive = await sc((sc, k, id) => {
        if (!sc.sys.isActive() || !sc.projectiles?.children) return [sc.sys.settings.status, window.game.scene.getScenes(true).map((s) => s.sys.settings.key), sc.player?.hp, sc.npc?.hp];
        sc.npc.ultCharge = 1e6;
        const kits = Object.keys(sc).filter((n) => /Kit$/.test(n) && n.toLowerCase().startsWith(id)).map((n) => sc[n]);
        const host = sc.kits.get(id) ?? kits[0]; if (!host) { window.__raw.NOKIT = 1; return null; }
        const look = (o, n, d) => { for (const f of Object.keys(o)) {
          const v = o[f]; if (!v || typeof v !== 'object' || v._events || v === sc || /^(api|scene|arena)$/.test(f)) continue;
          if (Array.isArray(v) || v instanceof Set || v instanceof Map) { const e = [...v.values()][0]; if (e && typeof e === 'object' && !e._events) window.__raw[n + f] = Object.keys(e).slice(0, 9).join(' '); }
          else if (typeof v.x === 'number') window.__raw[n + f] = '{' + Object.keys(v).slice(0, 9).join(' ') + '}';
          else if (d < 3) look(v, n + f + '.', d + 1);
        } };
        look(host, '', 0); return null;
      }, id);
      if (alive) { console.log(id, 'ENDED at', r, JSON.stringify(alive)); break; }
    }
    console.log(id, JSON.stringify(await ev(() => window.__raw), null, 1));
  }
}

const failed = results.filter((r) => !r.ok).length;
console.log(PART + ': ' + (results.length - failed) + '/' + results.length + ' ok, page errors: ' + errors.length);
await page.close();
if (process.env.CHROME) await browser.close(); else await browser.disconnect();
process.exit(failed || errors.length ? 1 : 0);
