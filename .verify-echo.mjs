// Headless test for Echo. Needs the dev server on :5173.
//   CHROME=/path/to/chrome-headless-shell LD_LIBRARY_PATH=... node .verify-echo.mjs <a|b|c|d|e|f|g|h|p|m1/8> [screenshot-dir]
// The parts are independent: run three or four side by side, no more. m1/8 … m8/8 try the summoned double against every element.
import puppeteer from './node_modules/puppeteer-core/lib/puppeteer/puppeteer-core.js';
const URL = process.env.URL ?? 'http://localhost:5173';
const PART = process.argv[2] ?? 'a';
const SHOTS = process.argv[3] || null;
const browser = process.env.CHROME
  ? await puppeteer.launch({ executablePath: process.env.CHROME, args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'], defaultViewport: { width: 960, height: 640 }, protocolTimeout: 120000 })
  : await puppeteer.connect({ browserURL: 'http://127.0.0.1:9222', defaultViewport: { width: 960, height: 640 } });
const page = await browser.newPage();
const errors = [];
page.on('pageerror', (e) => { errors.push(e.message); console.log('PAGE EXC', e.message, '\n', (e.stack || '').split('\n').slice(0, 6).join('\n')); });
page.on('console', (m) => {
  if (m.type() === 'error' && !/404/.test(m.text())) { errors.push(m.text()); console.log('CONSOLE', m.text().slice(0, 300)); }
  if (/\[Echo\]/.test(m.text())) { errors.push(m.text()); console.log('  !', m.text().slice(0, 200)); }
});
await page.goto(URL, { waitUntil: 'load', timeout: 90000 });
await page.waitForFunction(() => window.game && window.game.loop.frame > 5 && window.game.scene.keys.ArenaScene, { timeout: 90000 });
const ev = (fn, ...a) => page.evaluate(fn, ...a);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
const check = (name, ok, detail = '') => { results.push(!!ok); console.log(ok ? '  ✓' : '  ✗', name, typeof detail === 'string' ? detail : JSON.stringify(detail)); };
const near = (a, b, d) => Math.abs(a - b) <= d;
/** Starts a match by stepping the game, undrawn: a loop left running draws every frame in software, which is most of the cost. */
async function startMatch(P, N) {
  await ev((P, N) => {
    const g = window.game; g.loop.sleep(); window.__t = Math.max(window.__t ?? 0, performance.now());
    const real = window.__realNow ??= Date.now.bind(Date); const at = real(), t0 = window.__t; Date.now = () => at + (window.__t - t0);
    for (const s of g.scene.getScenes(true)) g.scene.stop(s.sys.settings.key);
    g.scene.start('ArenaScene', { elementId: P, enemyElementId: N, difficulty: 0 });
  }, P, N);
  for (let i = 0; i < 40; i++) {
    await step(4);
    if (await ev((N) => { const s = window.game.scene.getScene('ArenaScene'); return s?.sys.isActive() && s.npc?.active && s.npcElement?.id === N; }, N)) return;
    await sleep(100);
  }
  throw new Error(`no match against ${N}`);
}
const step = (n, draw = false) => ev((n, draw) => {
  const sm = window.game.scene; const render = sm.render;
  if (!draw) sm.render = () => {};
  try { for (let i = 0; i < n; i++) { window.__t += 16; window.game.loop.step(window.__t); } } finally { sm.render = render; }
}, n, draw);
const sc = (fn, ...a) => ev((src, a) => { const sc = window.game.scene.getScene('ArenaScene'); return (new Function('sc', 'k', 'a', 'return (' + src + ')(sc,k,...a)'))(sc, sc.echoKit, a); }, fn.toString(), a);
const shot = async (name) => { if (SHOTS) { await step(1, true); await page.screenshot({ path: `${SHOTS}/${name}.png` }); } };
const place = (px, py, nx, ny) => sc((sc, k, px, py, nx, ny) => { sc.player.setPosition(px, py); sc.player.body.reset(px, py); sc.npc.setPosition(nx, ny); sc.npc.body.reset(nx, ny); }, px, py, nx, ny);
/** The real mouse, over a point of the arena. */
const mouse = async (x, y) => { const r = await ev(() => { const b = window.game.canvas.getBoundingClientRect(); return [b.left, b.top, b.width / 960, b.height / 640]; }); await page.mouse.move(r[0] + x * r[2], r[1] + y * r[3]); };
const setup = async ({ up = [], mastery = false, foe = 'fire', me = 'echo', npcUp = [] } = {}) => {
  await startMatch(me, foe); await step(5);
  await sc((sc, k, up, m, npcUp) => {
    sc.__ai = sc.npc.doAI; sc.npc.doAI = () => { sc.npc.body.setVelocity(0, 0); return null; };
    for (const p of sc.projectiles.getChildren()) { p.setActive(false).setVisible(false); if (p.body) { p.body.stop(); p.body.enable = false; } }
    sc.npc.maxHp = sc.npc.hp = 5000; sc.player.maxHp = 1000; sc.player.hp = 500;
    k.arena.hasUpgrade = (s) => up.includes(s); k.arena.hasNpcUpgrade = (s) => npcUp.includes(s);
    if (m) Object.defineProperty(k.arena, 'masteryActive', { get: () => true });
    for (const id of ['echo-shot', 'echo-guess', 'echo-lantern', 'echo-bat', 'echo-eclipse']) sc.player.resetCooldown(id);
  }, up, mastery, npcUp);
  // One drawn frame: the camera only learns its zoom from being drawn, and the mouse is read through it.
  await step(1, true); await place(300, 320, 600, 320); await mouse(480, 60); await step(2);
};
const hps = () => sc((sc) => [sc.npc.hp, sc.player.hp]);
/** A bullet at the player (or, `at` npc, at the bot), 30px of flight past the dodge window. */
const bullet = (at, x, y, vx, vy) => sc((sc, k, at, x, y, vx, vy) => {
  const ctx = at === 'player' ? sc.buildNpcContext(sc.player.x, sc.player.y) : sc.buildPlayerContext(sc.npc.x, sc.npc.y);
  const before = new Set(sc.projectiles.getChildren());
  const ps = at === 'player' ? sc.npc : sc.player;
  const old = [ps.x, ps.y]; ps.setPosition(x, y); (at === 'player' ? sc.__fire ??= sc.npcElement : sc.__fire).abilities[0].cast(ctx); ps.setPosition(...old);
  const mine = sc.projectiles.getChildren().filter((p) => p.active && p.isFromPlayer === (at !== 'player') && Math.hypot(p.x - x, p.y - y) < 60);
  for (const p of mine) { p.setPosition(x, y); p.body.reset(x, y); p.body.setVelocity(vx, vy); }
  return mine.length;
}, at, x, y, vx, vy);

if (PART === 'a') {
  console.log('\n[a] hypersense');
  await setup();
  let n = await bullet('player', 520, 320, -400, 0); let h = (await hps())[1]; await step(8); await shot('a1-dodge'); await step(40);
  let p = await sc((sc) => [sc.player.x, sc.player.y]);
  check('the first bullet is dodged sideways', n > 0 && (await hps())[1] === h && Math.abs(p[1] - 320) > 80, [n, p]);
  await place(300, 320, 600, 320); await bullet('player', 520, 320, -400, 0); await step(50);
  check('the second, inside 3s, lands', (await hps())[1] < h, h - (await hps())[1]);
  await step(130); await sc((sc) => { sc.player.hp = 500; }); await place(300, 320, 600, 320);
  await sc((sc, k) => { k.arena.foeKit = () => ({ shots: [{ x: 420, y: 320, vx: -500, vy: 0, owner: 'npc' }] }); }); await step(20);
  check('a kit\'s own shot is heard too', Math.abs(await sc((sc) => sc.player.y) - 320) > 60, await sc((sc) => sc.player.y));
  await sc((sc, k) => { k.arena.foeKit = () => null; }); await step(200);
  const gap = await sc((sc, k) => { k.playerBatFormActive = true; k.onHypersenseDodge(sc.time.now); const a = k.sides.player.senseAt - sc.time.now; k.playerBatFormActive = false; k.onHypersenseDodge(sc.time.now); return [a, k.sides.player.senseAt - sc.time.now]; });
  check('every 1s as a bat, 3s otherwise', gap.join() === '1000,3000', gap);
  await step(200); await place(300, 320, 600, 320); await sc((sc, k) => { k.arena.foeKit = () => ({ s: [{ x: 420, y: 420, vx: -500, vy: 0, owner: 'npc' }, { x: 420, y: 320, vx: 500, vy: 0, owner: 'npc' }] }); }); await step(20);
  check('a shot that would miss is left alone', near(await sc((sc) => sc.player.y), 320, 1), await sc((sc) => sc.player.y));
  await setup({ me: 'fire', foe: 'echo' }); await sc((sc) => { sc.__fire = sc.playerElement ?? sc.element; });
  const has = await sc((sc) => !!sc.__fire);
  if (!has) await sc((sc, k) => { k.arena.foeKit = () => ({ s: [{ x: 480, y: 320, vx: 500, vy: 0, owner: 'player' }] }); });
  else await bullet('npc', 480, 320, 400, 0);
  await step(24); const ny = await sc((sc) => [sc.npc.y, sc.npc.hp]);
  check('the bot has it too', Math.abs(ny[0] - 320) > 60, ny); await step(10);
  check('and is not left untouchable', (await sc((sc) => sc.npc.isInvincible)) === false);
}
if (PART === 'b') {
  console.log('\n[b] shout, whips, claws');
  await setup(); await mouse(600, 320); await step(1);
  await page.mouse.down(); await step(2); await page.mouse.up(); await step(40); await shot('b1-exposed');
  let e = await sc((sc, k) => { const x = k.exposed.get(sc.npc); return x ? x.until - sc.time.now : 0; }); check('a hit exposes for 2s', e > 1000 && e <= 2000, e);
  await step(130); check('and it runs out', (await sc((sc, k) => k.exposed.size)) === 0);
  let h = (await hps())[0]; await page.mouse.down({ button: 'right' }); await step(63); await shot('b2-whip');
  let l = await sc((sc, k) => ({ shots: k.echoProjs.length, marks: k.lashed[0]?.marks.length, left: k.lashed[0]?.until - sc.time.now }));
  check('held 1s: three lashes of 10', h - (await hps())[0] === 30, h - (await hps())[0]);
  check('lash marks round them, and no shout', l.marks === 9 && l.shots === 0 && l.left > 4500, l);
  await mouse(600, 420); await step(30); h = (await hps())[0]; await step(60); check('off them: nothing', h === (await hps())[0]);
  await page.mouse.up({ button: 'right' }); await step(320); check('marks gone after 5s', (await sc((sc, k) => k.lashed.length)) === 0);
  for (const [name, up, x, lashed, want] of [['claws in bat form', [], 350, false, 4], ['lashed: half as much again', [], 350, true, 6], ['out of reach', [], 390, false, 0], ['alpha reaches', ['f'], 390, false, 4]]) {
    await setup({ up }); await place(300, 320, x, 320); await mouse(x, 320);
    await sc((sc, k, l) => { k.doBatForm(300, 100, 'player'); if (l) k.lash('player', sc.npc, 1); }, lashed);
    h = (await hps())[0]; await page.mouse.down({ button: 'right' }); await step(2); const one = h - (await hps())[0];
    if (name === 'alpha reaches') { check('and lashes', (await sc((sc, k) => k.lashed.length)) === 1); await step(6); await shot('b3-alpha-claws'); }
    await page.mouse.up({ button: 'right' }); check(name, one === want, one);
  }
  await setup(); await sc((sc, k) => k.doBatForm(300, 100, 'player')); await page.mouse.down(); await step(2); check('a plain bat cannot shout', (await sc((sc, k) => k.echoProjs.length)) === 0); await page.mouse.up();
  await setup({ up: ['f'] }); await sc((sc, k) => k.doBatForm(300, 100, 'player')); await page.mouse.down(); await step(2); check('an alpha shouts small', (await sc((sc, k) => k.echoProjs[0]?.scale)) === 0.6); await page.mouse.up();
}
if (PART === 'c') {
  console.log('\n[c] guess, lantern, double');
  for (const [d, want] of [[43, 30], [46, 15], [88, 15], [93, 0]]) { await setup(); const h = (await hps())[0]; await sc((sc, k, d) => k.doGuess(600 + d, 320, 'player'), d); await step(6); check(`guess ${d}px off: ${want}`, h - (await hps())[0] === want, h - (await hps())[0]); }
  await setup({ up: ['r'] }); await sc((sc, k) => k.doLantern(300, 100, 'player')); await step(2);
  const lit = []; for (const dmg of [1, 80, 1]) { await sc((sc, k, d) => sc.player.takeDamage(d), dmg); await step(20); lit.push(await sc((sc, k) => k.sides.player.lantern.on)); }
  check('three hits of any size break it', lit.join() === 'true,true,false', lit);
  await sc((sc, k) => { k.doLantern(300, 100, 'player'); }); const h0 = (await hps())[1];
  for (let i = 0; i < 8; i++) { await place(300 + i * 26, 440, 800, 120); await step(4); } await step(10); await shot('c1-trail');
  check('a trail of light and no healing', (await sc((sc, k) => k.spills.length)) >= 8 && (await hps())[1] === h0, [await sc((sc, k) => k.spills.length), (await hps())[1] - h0]);
  await step(330); check('the trail fades in 5s', (await sc((sc, k) => k.spills.length)) <= 1);
  await setup({ foe: 'void' }); await sc((sc, k) => { const c = sc.kits.get('void').crystal('npc'); k.doGuess(c.x, c.y, 'player'); }); await step(4); const vh = 5000 - (await hps())[0];
  await sc((sc, k) => { const c = sc.kits.get('void').crystal('npc'); sc.player.setPosition(c.x - 45, c.y); k.doBatForm(100, 500, 'player'); k.sides.player.clawAt = 0; k.claw('player', 0, sc.time.now); }); await step(2);
  check('Void: guess and claws reach the crystal', vh === 15 && 5000 - (await hps())[0] === 19, [vh, 5000 - (await hps())[0]]);
  await setup(); await sc((sc, k) => k.doLantern(600, 320, 'player')); await step(80); await shot('c2-double');
  const d = await sc((sc, k) => [k.doubles.list.length, k.doubles.list[0]?.el, k.doubles.list[0]?.hp]); check('a double of the enemy', d.join() === '1,fire,25', d);
}
if (PART === 'd') {
  console.log('\n[d] bat form and the latch');
  await setup(); await page.keyboard.down('f'); await step(2); await page.keyboard.up('f'); await step(20); await shot('d1-bat');
  check('F: bat form', await sc((sc, k) => k.playerBatFormActive)); await page.keyboard.down('f'); await step(2); await page.keyboard.up('f');
  const f = await sc((sc, k) => [k.playerBatFormActive, sc.player.scaleX]); check('F again: out of it, unupgraded', f[0] === false && f[1] === 1, f);
  for (const who of ['player', 'npc']) {
    await setup(who === 'npc' ? { me: 'fire', foe: 'echo' } : {});
    await sc((sc, k, who) => { sc.npc.hp = 2000; sc.player.hp = 500; const t = who === 'player' ? sc.npc : sc.player; k.doBatForm(t.x, t.y, who); }, who);
    const b = await hps(); await step(100); if (who === 'player') await shot('d2-latch'); await step(105); const n = await hps();
    const [lost, gain] = who === 'player' ? [b[0] - n[0], n[1] - b[1]] : [b[1] - n[1], n[0] - b[0]];
    check(`${who}: drinks 10 a second for 3s`, lost === 30 && gain === 30, [lost, gain]);
    const inv = () => sc((sc, k, w) => sc[w].isInvincible, who);
    const a = await inv(); await step(95); const m = await inv(); await step(45); check(`${who}: untouchable 2s after`, a && m && !(await inv()), [a, m, await inv()]);
  }
}
if (PART === 'e') {
  console.log('\n[e] total eclipse and blooms');
  await setup(); await sc((sc, k) => k.doEclipse(300, 80, 'player')); await step(30); await shot('e1-flash');
  let s = await sc((sc, k) => ({ f: k.flashed.size, aim: sc.npc.aimOffsetBonusDeg, dark: k.npcInDark() })); check('eyes full of light, aim gone, no darkness', s.f === 1 && s.aim === 90 && !s.dark, s);
  await step(240); check('4s of it', (await sc((sc, k) => k.flashed.size)) === 0);
  await setup({ up: ['q'] }); await sc((sc, k) => k.doEclipse(300, 80, 'player')); await step(5); check('Q+: the bot is in the dark', await sc((sc, k) => k.npcInDark()));
  await place(530, 320, 600, 320); check('but sees 90px', !(await sc((sc, k) => k.npcInDark())));
  await setup({ up: ['q'] }); await sc((sc, k) => k.doEclipse(600, 320, 'player')); await step(60); await shot('e2-lines');
  const nr = await sc((sc, k) => k.eclipseLines.filter((l) => Math.abs((600 - l.cx) * -Math.sin(l.angle) + (320 - l.cy) * Math.cos(l.angle)) <= 131).length); check('Q+ direct: most lines at the cursor', nr >= 6, nr);
  const h = (await hps())[0]; await step(140); await shot('e3-lines-gone'); check('and they detonate', h - (await hps())[0] >= 60, h - (await hps())[0]);
  await setup({ me: 'fire', foe: 'echo', npcUp: ['q'] }); await sc((sc, k) => k.doEclipse(600, 80, 'npc')); await step(20); await shot('e4-you-in-the-dark');
  const fog = await sc((sc, k) => !!k.fogOverlayRT?.active); await step(250); check('done to you: their dark, and it lifts', fog && !(await sc((sc, k) => !!k.fogOverlayRT)));
  await setup({ mastery: true });
  await sc((sc, k) => { const old = k.playerBlossoms.length; k.castBloom(420, 200, 'player'); return old; }); await step(90);
  const nb = await sc((sc, k) => k.playerBlossoms.length); check('a bloom takes root', nb === 1, nb);
  if (nb) {
    await sc((sc, k) => { k.viewing = true; k.viewIndex = 0; }); await mouse(600, 320); await step(4); await shot('e5-beam');
    const c = await sc((sc, k) => { const b = k.playerBlossoms[0]; const was = b.charge; k.isViewedBlossom = () => true; k.updateBlossoms(sc.time.now, 3500); const half = b.charge; k.updateBlossoms(sc.time.now, 4000); const dry = [b.charge, b.flat]; k.isViewedBlossom = () => false; k.updateBlossoms(sc.time.now, 3400); return [was, half, ...dry, b.flat, b.charge]; });
    check('battery: 7s, dead, relights part full', near(c[1], c[0] - 0.5, 0.02) && c[2] === 0 && c[3] && !c[4], c);
    await sc((sc, k) => { delete k.isViewedBlossom; k.viewing = false; k.doEclipse(300, 80, 'player'); }); const h1 = (await hps())[0]; await step(60); await shot('e6-flourish'); await step(80);
    const z = await sc((sc, k) => k.bloomSize(k.playerBlossoms[0], sc.time.now)); check('flourish: bigger and shooting by itself', near(z, 1.7, 0.01) && h1 - (await hps())[0] > 0, [z, h1 - (await hps())[0]]);
  }
}
if (PART === 'f') {
  console.log('\n[f] vibration, and the bot playing it');
  await setup({ mastery: true }); for (let i = 0; i < 6; i++) { await place(300, 320, 640 + i * 12, 320); await step(6); } await shot('f1-vibration');
  check('steps show on the ring', (await sc((sc, k) => k.vibeArcs.length)) > 0);
  for (const up of [[], ['click', 'e', 'r', 'f', 'q']]) {
    await setup({ me: 'fire', foe: 'echo', npcUp: up });
    const seen = await sc((sc) => { const seen = window.__seen = {}; const ai = sc.__ai; sc.npc.doAI = function (...a) { const id = ai.apply(this, a); if (id) seen[id] = (seen[id] ?? 0) + 1; return id; }; return 0; });
    void seen; let hurt = 0;
    for (let i = 0; i < 30; i++) { await step(60); const w = (i % 8) * 20; hurt += 500 - (await hps())[1]; await sc((sc) => { sc.player.hp = 500; sc.npc.hp = 5000; sc.npc.ultCharge = 9999; }); if (i % 5 === 4) await sc((sc, k, w) => { sc.player.setPosition(250 + w, 200 + w); }, w); }
    const got = await ev(() => window.__seen); check(`bot ${up.length ? 'upgraded' : 'plain'}: shouts, whips, claws, bat, guess`, ['echo-shot', 'echo-whip', 'echo-claws', 'echo-bat', 'echo-guess'].every((i) => got[i]), got); check('and hurts', hurt > 100, hurt);
  }
}
if (PART === 'g') {
  console.log('\n[g] a crowd (Invasion\'s enemies), Mirror and Splice');
  await setup(); await sc((sc, k) => { const a = sc.npc; const mk = (x, y) => ({ x, y, hp: 100, active: true, sizeMult: 1, rawDamageTaken: 0, statusDurMult: 1, takeDamage(d) { this.hp -= d; this.rawDamageTaken += d; } }); sc.__crowd = [mk(420, 320), mk(440, 200), a]; Object.defineProperty(k.arena, 'enemies', { get: () => sc.__crowd }); k.arena.elementOf = () => 'water'; });
  await mouse(420, 320); await page.mouse.down({ button: 'right' }); await step(30); await page.mouse.up({ button: 'right' }); let c = await sc((sc) => sc.__crowd.map((f) => f.hp)); check('whips take whoever is under the cursor', c[0] < 100 && c[1] === 100, c);
  await sc((sc, k) => { k.doGuess(440, 205, 'player'); k.doEclipse(300, 600, 'player'); k.doLantern(420, 320, 'player'); }); await step(20); await shot('g1-crowd');
  c = await sc((sc, k) => [sc.__crowd[1].hp, k.flashed.size, k.doubles.list[0]?.el]); check('guess, flash and double reach the crowd', c.join() === '70,3,water', c); await step(300);
  await setup({ me: 'fire', foe: 'echo' }); await place(300, 320, 350, 320);
  const rl = []; for (const id of ['echo-whip', 'echo-claws', 'echo-fold']) { await sc((sc, k, id) => { if (id === 'echo-claws') k.doBatForm(600, 100, 'npc'); }, id); const b = (await hps())[1]; await sc((sc, k, id) => k.replayHunt(id, sc.player.x, sc.player.y), id); rl.push(b - (await hps())[1]); }
  check('online relays: a lash, a swipe, wings folded', rl.join() === '10,6,0' && !(await sc((sc, k) => k.npcBatFormActive)), rl);
  for (const [me, foe] of [['mirror', 'echo'], ['quantum', 'echo'], ['echo', 'mirror'], ['echo', 'echo']]) {
    await setup({ me, foe }); const n = errors.length; await sc((sc) => { sc.npc.doAI = sc.__ai; }); await mouse(600, 320); await page.mouse.down({ button: 'right' }); await step(120); await page.mouse.up({ button: 'right' });
    if (me === 'echo') await sc((sc, k) => k.doLantern(sc.npc.x, sc.npc.y, 'player')); await step(300); check(`${me} v ${foe}: no errors`, errors.length === n);
  }
}
if (PART === 'h') {
  console.log('\n[h] looking through a bloom, and a real Invasion');
  await setup({ mastery: true }); await sc((sc, k) => { k.arena.masteryBindFor = () => 'echo-bloom'; k.castBloom(900, 320, 'player'); }); await place(300, 320, 700, 345); await sc((sc) => { sc.npc.setPosition(700, 560); }); await step(130);
  const b = await sc((sc, k) => k.playerBlossoms.map((x) => [Math.round(x.x), Math.round(x.y), x.onHost])); await sc((sc) => { sc.npc.setPosition(700, 345); sc.npc.body.reset(700, 345); });
  await mouse(700, 335); await page.keyboard.down('Shift'); await step(40);
  const v = await sc((sc, k) => [k.viewing, k.activeBlossom()?.charge]); await shot('h1-beam'); check('hold SHIFT: a beam on a battery', v[0] && v[1] < 1 && v[1] > 0.9, [b, v]);
  await step(440); await shot('h2-dead-battery'); const f = await sc((sc, k) => [k.viewing, k.activeBlossom()?.flat]); check('dead after 7s', f[0] && f[1], f); await page.keyboard.up('Shift'); await step(5);
  await ev(() => { const g = window.game; for (const s of g.scene.getScenes(true)) g.scene.stop(s.sys.settings.key); g.scene.start('ArenaScene', { elementId: 'echo', mode: 'invasion', invasionDifficulty: 'normal', invasionMap: 'journey', invasionIsle: 'fire', invasionParty: 1 }); });
  for (let i = 0; i < 20; i++) { await sleep(110); await step(3); }
  const n = await sc((sc) => sc.invasionKit?.journey?.screens?.length ?? 0); let foes = 0;
  for (let i = 1; i < n && !foes; i++) {
    await sc((sc, k, i) => { const D = sc.invasionKit.journey; D.go(i); sc.player.maxHp = sc.player.hp = 9e5; }, i); await step(2); await sc((sc) => { sc.invasionKit.journey.st.c = 0; });
    for (let j = 0; j < 4 && !foes; j++) { await sleep(150); await step(80); foes = await sc((sc) => sc.reachableEnemies.length); }
  }
  check('husks to fight', foes > 0, foes);
  if (foes) {
    await sc((sc, k) => { sc.player.maxHp = sc.player.hp = 9999; const f = sc.reachableEnemies[0]; f.maxHp = f.hp = 4000; f.speed = 0; window.__f = f; const x = f.x + (f.x > 300 ? -150 : 150); sc.player.setPosition(x, f.y); sc.player.body.reset(x, f.y); });
    const go = (fn, w) => sc((sc, k, src) => { const f = window.__f, b = f.hp; (new Function('sc', 'k', 'f', src))(sc, k, f); return b; }, fn).then(async (b) => { await step(w); return b - await ev(() => window.__f.hp); });
    for (const [n, src, w] of [['whip', "k.sides.player.whipAt = 0; k.whip('player', f, sc.time.now)", 2], ['guess', "k.doGuess(f.x, f.y, 'player')", 6], ['latch', "k.doBatForm(f.x, f.y, 'player')", 210]]) { const d = await go(src, w); check(`${n} hurts a husk`, d > 0, d); }
    // The rest of them wander, and a shout stops at the first body it meets: whoever that was counts.
    const hits = []; for (let i = 0; i < 4; i++) {
      const all = () => sc((sc) => [...sc.reachableEnemies].reduce((n, f) => n + f.rawDamageTaken, 0)); const b = await all();
      await sc((sc, k) => { k.echoProjs.length = 0; const f = window.__f; k.doEcholocation(f.x, f.y, 'player'); }); await step(40); hits.push(await all() - b);
    }
    check('shouts hurt whichever husk they meet', hits.every((h) => h > 0), hits);
    const e = await sc((sc, k) => { const f = window.__f; k.doLantern(f.x, f.y, 'player'); return k.doubles.list[0]?.el; }); check('a double of the husk', !!e, e); const d = await go('', 400); check('that hurts it', d > 0, d); await shot('h3-invasion');
  }
}
if (PART === 'p') {
  console.log('\n[p] the codex previews, each played through once');
  await ev(() => { const g = window.game; g.loop.sleep(); window.__t = performance.now(); for (const s of g.scene.getScenes(true)) g.scene.stop(s.sys.settings.key); g.scene.start('MenuScene'); }); await step(20); await step(1, true);
  const keys = await ev(async () => { const m = await import('/src/data/codex/previews/index.ts'); const b = await import('/src/ui/AbilityPreview.ts'); window.__P = m.PREVIEWS; window.__B = b.AbilityPreviewBox; return Object.keys(m.PREVIEWS).filter((k) => k.startsWith('echo:')); });
  for (const k of keys) {
    const n = errors.length, ms = await ev((k) => { const sc = window.game.scene.getScene('MenuScene'); window.__box = new window.__B(sc, window.__P[k], { x: 90, y: 200, w: 780, h: 205, depth: 9000, accent: 0x8888cc, tint: (c) => c, bodyTexture: 'elem-echo' }); return window.__P[k].duration; }, k);
    const total = Math.ceil(ms / 16); await step(Math.floor(total * 0.5)); await shot('p-' + k.replace(/:/g, '-')); await step(Math.ceil(total * 0.55)); await ev(() => window.__box.destroy());
    check(k, errors.length === n);
  }
}
if (PART[0] === 'm') {
  const only = process.env.ONLY?.split(','), [i, n] = PART.slice(1).split('/').map(Number);
  const all = (await ev(() => import('/src/elements/ElementRegistry.ts').then((m) => Object.keys(m.ELEMENT_MAP)))).filter((id, j) => (only ? only.includes(id) : j % n === i - 1));
  console.log(`\n[m] the double against ${all.length} elements`);
  /** Ten seconds stood still against `el`, with its double on the field or without. */
  const stand = async (el, dbl) => {
    await setup({ foe: el }); await place(200, 420, 640, 480);
    await sc((sc, k, dbl) => {
      window.__n = { cast: 0, bolt: 0 }; const D = k.doubles; D.__api ??= D.api; D.__bolt ??= D.bolt; const cf = D.__api.castFrom, bo = D.__bolt;
      D.api = Object.create(D.__api, { castFrom: { value: (...a) => { window.__n.cast++; cf(...a); } } }); D.bolt = function (...a) { window.__n.bolt++; return bo.apply(this, a); };
      k.updateFog = () => {}; k.arena.foeKit = () => null; window.__raw = sc.npc.rawDamageTaken; if (dbl) k.doLantern(640, 480, 'player');
    }, dbl);
    const [foe0, hp] = await hps(), at = await sc((sc) => [sc.player.x, sc.player.y]);
    for (let s = 0; s < 6; s++) await step(100);
    const r = await sc((sc) => ({ ...window.__n, x: sc.player.x, y: sc.player.y, inv: sc.player.isInvincible, lock: sc.nukeChanneling, dealt: sc.npc.rawDamageTaken - window.__raw }));
    const left = await sc((sc, k) => ({ hp: sc.npc.hp, hollow: sc.kits.get('void')?.hollows?.size ?? 0 }));
    return { ...r, dealt: Math.max(r.dealt, foe0 - left.hp), self: Math.round(hp - (await hps())[1]), moved: Math.round(Math.hypot(r.x - at[0], r.y - at[1])) };
  };
  for (const el of all) {
    const e0 = errors.length;
    try {
      const r = await stand(el, true); const bad = (q) => q.self > 0 || q.moved > 3 || q.inv || q.lock;
      // The enemy's own passives go on without its AI: what they do to a player with no double is not the double's doing.
      const c = bad(r) ? await stand(el, false) : null;
      // Some of those passives strike at random. If one pair disagrees, four more settle it by the average.
      if (c && r.self > c.self + 12) {
        const w = [r.self], o = [c.self]; for (let i = 0; i < 4; i++) { w.push((await stand(el, true)).self); o.push((await stand(el, false)).self); }
        const mean = (l) => l.reduce((x, y) => x + y, 0) / l.length; console.log('    ', el, 'self damage with', w.join(), 'without', o.join()); r.self = mean(w); c.self = mean(o);
      }
      // Nothing hurts a Void's body, only its crystal.
      const ok = (r.dealt > 0 || el === 'void') && errors.length === e0 && (!c || (r.self <= c.self + 12 && r.moved <= c.moved + 12 && r.inv === c.inv && r.lock === c.lock));
      check(el, ok, `dealt ${Math.round(r.dealt)} self ${r.self} moved ${r.moved} casts ${r.cast} bolts ${r.bolt}${r.inv ? ' INVINCIBLE' : ''}${r.lock ? ' LOCKED' : ''}${c ? ` | without it: self ${c.self} moved ${c.moved}` : ''}`);
    } catch (err) { check(el, false, String(err.message).slice(0, 200)); }
  }
}
console.log(`\n${PART}: ${results.filter(Boolean).length}/${results.length} passed, ${errors.length} errors`);
await browser.close();
process.exit(results.every(Boolean) && !errors.length ? 0 : 1);
