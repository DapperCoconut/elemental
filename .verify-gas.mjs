// Gas's Doomsday. node .verify-gas.mjs <blast|floor|bots|net|look>, against the dev server on :5173. Parts run side by side. OUT=dir saves the look shots.
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'fs';
const part = process.argv[2] ?? 'blast', out = process.env.OUT;
const b = await puppeteer.launch({ executablePath: process.env.HOME + '/.cache/ms-playwright/chromium_headless_shell-1228/chrome-headless-shell-linux64/chrome-headless-shell', args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'], defaultViewport: part === 'look' ? { width: 1920, height: 1280 } : { width: 960, height: 640 }, protocolTimeout: 60000 });
const page = await b.newPage(), errs = [];
let bad = 0;
const ok = (name, pass, info = '') => { if (!pass) bad++; console.log(pass ? 'ok  ' : 'FAIL', name, info); };
page.on('pageerror', (e) => errs.push(e.message + ' ' + (e.stack ?? '').split('\n').slice(1, 4).join(' < ')));
await page.evaluateOnNewDocument(() => performance.setResourceTimingBufferSize(5000));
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
  window.live = () => sm.getScenes(true).map((s) => s.scene.key);
});
const run = (fn, arg) => page.evaluate(fn, arg).catch((e) => { errs.push('step: ' + e.message.split('\n').slice(0, 4).join(' < ')); return null; });
const shot = async (n) => { if (out) { mkdirSync(out, { recursive: true }); await page.screenshot({ path: `${out}/${n}.png` }); } };

const GAS = { elementId: 'gas', enemyElementId: 'fire', difficulty: 3 };
const at = (js, d = GAS) => run(({ js, d }) => new Function('d', `
  const A = window.go('ArenaScene', d), K = A.kits.get('gas'), D = K.doomsday, P = A.player, N = A.npc, W = A.scale.width;
  const h0 = K.api.hasUpgrade.bind(K.api); K.api.hasUpgrade = (o, s) => s === 'q' || h0(o, s);
  N.castAbility = () => false; P.isInvincible = true;
  const still = (f, x, y) => { f.body.reset(x, y); };
  const quick = (n, each) => { window.__blind = true; for (let i = 0; i < n; i++) { if (i === n - 1) window.__blind = false; window.step(1); each?.(i); } };
  const crack = (x, y) => K.openFissure('player', x, y, 0, 7);
  const feet = (f) => D.slabAt(f.x, f.y);
  const cx = () => D.centre.x, cy = () => D.centre.y;
  quick(10);` + js)(d), { js, d });
const FULL = `crack(W / 2, 320); K.detonate('player'); quick(45);`;

if (part === 'blast') {
  let r = await at(`still(P, 200, 320); still(N, 800, 500); K.doRelease('player', 600, 320); const f = K.sides.player.fissure; const at0 = f && [Math.round(f.x), Math.round(f.y)];
    N.freeze = 1; const h = N.hp; still(N, f.x + 40, f.y); K.clouds = []; K.sides.player.globs = []; K.doMatch('player', f.x, f.y + 6); let n = 0; while (!D.on && n < 90) { still(N, f.x + 40, f.y); quick(1); n++; }
    return { at0, n, on: D.on, lost: h - N.hp, spent: !K.sides.player.fissure };`);
  ok('Q opens a fissure ahead, a match in it goes off', r?.at0 && r.on && r.spent, JSON.stringify(r)); ok('80 at the middle', r && Math.abs(r.lost - 80) <= 1, r?.lost);
  r = await at(`still(P, 200, 320); crack(500, 320); still(N, 880, 560); const h = N.hp; K.doMatch('player', 500, 420); quick(80); return { on: D.on, open: !!K.sides.player.fissure, lost: h - N.hp };`);
  ok('a match beside it does nothing', r && !r.on && r.open && !r.lost, JSON.stringify(r));
  r = await at(`K.api.hasUpgrade = () => false; K.doRelease('player', 600, 320); return !K.sides.player.fissure;`); ok('no upgrade, no fissure', r === true);
  r = await at(`still(P, 200, 320); still(N, 880, 560); crack(500, 320); for (const x of [400, 560]) K.addCloud('player', x, 320, 40, 9000, true); K.detonate('player'); quick(20); return K.clouds.length;`); ok('it lights the clouds it reaches', r === 0, r);
  r = await at(`crack(500, 320); quick(760); return !K.sides.player.fissure && !D.on;`); ok('unused, it closes', r === true);
}
if (part === 'floor') {
  const g = await at(`still(P, 480, 320); still(N, 520, 320); for (const x of [50, 150, 800, 900]) K.addCloud('player', x, 100, 25, 9000, true); ${FULL} return K.clouds.map((c) => Math.round(Math.hypot(c.x - cx(), c.y - cy())));`);
  ok('gas lying about comes in with the slabs', g?.length === 4 && g.every((d) => d < 285), JSON.stringify(g));
  let r = await at(`still(P, 60, 60); still(N, 900, 580); ${FULL} const b = A.physics.world.bounds;
    const grid = (x, y) => D.slabAt(x, y); let same = true; for (let x = 0; x < 230; x += 7) for (let y = 60; y < 590; y += 7) if ((grid(cx() - x, y) >= 0) !== (grid(cx() + x, y) >= 0)) same = false;
    return { p: feet(P), n: feet(N), b: [b.x, b.y, b.width, b.height].map(Math.round), same, slabs: D.walk.length };`);
  ok('corners are carried onto the island', r && r.p >= 0 && r.n >= 0, JSON.stringify(r)); ok('mirrored left to right, walls pulled in', r?.same && r.b[2] < 600);
  r = await at(`still(N, 480, 200); ${FULL} const walkOff = []; const p0 = [[1,0],[-1,0],[0,1],[0,-1],[.7,.7],[-.7,.7]];
    for (const [dx, dy] of p0) { still(P, cx(), cy()); D.feet.clear(); quick(2); const s = feet(P); for (const [k, on] of [['dKey', dx > .1], ['aKey', dx < -.1], ['sKey', dy > .1], ['wKey', dy < -.1]]) A[k].isDown = on; let min = 99, bad = 0, lx = P.x, ly = P.y;
      quick(70, (i) => { if (D.slabAt(P.x, P.y) !== s) { const q = D.walk[s]; bad = Math.max(bad, Math.min(...q.map((c) => Math.hypot(c.x - P.x, c.y - P.y)))); } }); walkOff.push([s, D.nearestSlab(P.x, P.y), Math.round(Math.hypot(P.x - cx(), P.y - cy())), Math.round(bad)]); }
    for (const k of ['dKey', 'aKey', 'sKey', 'wKey']) A[k].isDown = false; return walkOff;`);
  ok('walking never leaves the middle slab', r && r.every((w) => w[0] === w[1] && w[2] > 60 && w[2] < 140), JSON.stringify(r));
  r = await at(`still(N, 480, 200); ${FULL} still(P, cx() + 60, cy()); D.feet.clear(); quick(3); const a = feet(P); A.executeDodge(1, 0, true); quick(22); const b = feet(P); quick(20); return { a, b, end: feet(P), x: P.x - cx() };`);
  ok('a dodge crosses a crack and lands on a slab', r && r.a === 0 && r.b > 0 && r.end > 0, JSON.stringify(r));
  r = await at(`still(N, 480, 200); ${FULL} still(P, cx() + 200, cy() + 10); D.feet.clear(); quick(3); A.executeDodge(1, 0, true); let far = 0; quick(30, () => { far = Math.max(far, Math.hypot(P.x - cx(), P.y - cy())); }); return { far, slab: feet(P) };`);
  ok('a dodge stops at the edge', r && r.far < 295 && r.slab >= 0, JSON.stringify(r));
  r = await at(`${FULL} const Rst = window.go('ArenaScene', d), k2 = Rst.kits.get('gas'); window.step(5); const b = Rst.physics.world.bounds; return { on: k2.doomsday.on, w: b.width };`);
  ok('the next match has its floor back', r && !r.on && r.w > 800, JSON.stringify(r));
}
if (part === 'bots') {
  let r = await at(`${FULL} still(P, cx() + 190, cy() + 20); still(N, cx() - 190, cy()); D.feet.clear(); const seen = new Set(); let hops = 0, off = 0; const h = D.host.hopped; D.host.hopped = (f) => { hops++; h(f); };
    quick(420, () => { still(P, cx() + 190, cy() + 20); const s = feet(N); if (s >= 0) seen.add(s); else if (!D.feet.get(N)?.hop) off++; }); return { slabs: [...seen], hops, off };`, { ...GAS, enemyElementId: 'metal' });
  ok('a bot hops the cracks to reach you', r && r.hops >= 1 && r.slabs.length >= 2, JSON.stringify(r));
  r = await at(`delete N.castAbility; still(N, 700, 320); still(P, 560, 320); K.sides.npc.gas = 100; K.doRelease('npc', P.x, P.y); const f = !!K.sides.npc.fissure; K.sides.npc.globs = []; let n = 0; while (!D.on && n < 500) { still(P, 560, 320); quick(1); n++; } return { f, on: D.on, ms: n * 16 };`, { elementId: 'fire', enemyElementId: 'gas', difficulty: 5 });
  ok('a Gas bot sets off its own fissure', r?.f && r.on, JSON.stringify(r));
  r = await at(`${FULL} quick(30); return { ids: [P, N, ...A.pairKit.allies, ...A.pairKit.foes].map((f) => D.nearestSlab(f.x, f.y) >= 0 && Math.hypot(f.x - cx(), f.y - cy()) < 300) };`, { ...GAS, format: 'pair', pair: { ally: 'ice', foe: 'earth' } });
  ok('a 2V2 all ends up on the island', r && r.ids.length === 4 && r.ids.every(Boolean), JSON.stringify(r));
  r = await at(`${FULL} still(N, cx(), cy()); quick(60); return { x: N.x, y: N.y };`, { ...GAS, enemyElementId: 'stone' }); ok('Stone still runs', !!r, JSON.stringify(r));
}
if (part === 'net') {
  // The wire faked: what our cast sends is replayed as theirs, and should be our picture flipped.
  const r = await at(`const sent = []; K.relay = (o, id) => sent.push(id); still(P, 200, 300); still(N, 760, 300); K.doRelease('player', 500, 360); const mine = K.sides.player.fissure, g = K.sides.player.globs.map((q) => [q.tx, q.ty]);
    K.simulates = (o) => o === 'player'; still(N, W - 200, 300); still(P, W - 760, 300); K.replayNet(sent[0]); const f = K.sides.npc.fissure, g2 = K.sides.npc.globs.map((q) => [q.tx, q.ty]);
    const off = Math.max(...g.map((q, i) => Math.hypot(W - q[0] - g2[i][0], q[1] - g2[i][1]))); const h = P.hp; K.replayNet('gsx-d'); quick(45);
    return { sent, dx: Math.abs(W - mine.x - f.x), dy: Math.abs(mine.y - f.y), off, on: D.on, hurt: h - P.hp };`);
  ok('their fissure and clouds are ours, flipped', r && r.dx < 2 && r.dy < 2 && r.off < 2, JSON.stringify(r)); ok('their Doomsday breaks our floor, their machine deals the hit', r?.on && !r.hurt);
}
if (part === 'look') {
  await at(`still(P, 260, 330); still(N, 620, 260); K.doRelease('player', 520, 330); quick(130);`); await shot('1-fissure');
  await at(`still(P, 260, 330); still(N, 620, 260); K.doRelease('player', 520, 330); quick(130); K.detonate('player'); quick(9);`); await shot('2-blast');
  await run(() => window.step(60)); await shot('3-island');
}
console.log(errs.length ? 'ERRORS\n' + [...new Set(errs)].slice(0, 6).join('\n') : 'no page errors', bad ? bad + ' failed' : '');
await b.close();
process.exit(bad || errs.length ? 1 : 0);
