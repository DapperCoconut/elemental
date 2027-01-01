// Headless test for Magma's five upgrades and its mastery. Needs the dev server, and Chrome on :9222 or a local shell in CHROME.
//   node .verify-magma.mjs <base|pump|quick|blackout|line|crew|shell|cannon|bot|mbot|net|mnet|infuse|codex|shots|mshots>   — parts share nothing: run them side by side.
import puppeteer from 'puppeteer-core';
const URL = process.env.URL ?? 'http://localhost:5173';
const part = process.argv[2] ?? 'base';
const defaultViewport = { width: 1280, height: 800 };
const browser = process.env.CHROME
  ? await puppeteer.launch({ executablePath: process.env.CHROME, defaultViewport, args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'] })
  : await puppeteer.connect({ browserURL: 'http://127.0.0.1:9222', defaultViewport });
const page = await browser.newPage();
const errors = [];
page.on('pageerror', (e) => { errors.push(e.message); console.log('PAGE EXC', e.message, (e.stack || '').split('\n').slice(1, 5).join(' | ')); });
await page.goto(URL, { waitUntil: 'load', timeout: 60000 });
await page.waitForFunction(() => window.game && window.game.loop.frame > 5, { timeout: 60000 });
await new Promise((r) => setTimeout(r, 800));
let failed = 0;
const check = (name, ok, detail = '') => { if (!ok) failed++; console.log(ok ? '  ✓' : '  ✗', name, detail); };


/** Start a fight and take the clock over. `up`: the player's upgrades; `npcUp`: the bot's. */
async function match(P, N, { up = [], npcUp = [], difficulty = 0, ai = false } = {}) {
  await page.evaluate((P, N, difficulty) => {
    if (window.__realNow) Date.now = window.__realNow;
    for (const s of window.game.scene.getScenes(true)) window.game.scene.stop(s.sys.settings.key);
    window.game.loop.wake();
    window.game.scene.start('ArenaScene', { elementId: P, enemyElementId: N, difficulty });
  }, P, N, difficulty);
  await page.waitForFunction(() => { const s = window.game.scene.getScene('ArenaScene'); return s?.sys.isActive() && s.player?.active && s.magmaKit; }, { timeout: 60000 });
  await new Promise((r) => setTimeout(r, 300));
  await page.evaluate((o) => {
    window.game.loop.sleep();
    window.__t = performance.now();
    window.__realNow ??= Date.now;
    const at = window.__realNow.call(Date), t0 = window.__t;
    Date.now = () => at + (window.__t - t0);
    const sc = window.sc = window.game.scene.getScene('ArenaScene');
    window.K = sc.magmaKit; window.S = K.sides.player; window.N = K.sides.npc;
    window.step = (n) => { window.game.scene.render = () => { window.game.scene.isProcessing = false; }; for (let i = 0; i < n; i++) { window.__t += 16; window.game.loop.step(window.__t); } delete window.game.scene.render; };
    window.put = (f, x, y) => { K.shoves = []; f.body.reset(x, y); };
    window.lost = (f, fn) => { const h = f.hp; fn(); return h - f.hp; };
    window.dist = () => Math.hypot(sc.player.x - sc.npc.x, sc.player.y - sc.npc.y);
    sc.activeUpgrades = o.up; sc.npcUpgrades = o.npcUp;
    if (!o.ai) sc.npc.doAI = () => { sc.npc.body?.setVelocity(0, 0); return null; };
    sc.npc.maxHp = sc.npc.hp = 9000; sc.player.maxHp = sc.player.hp = 9000;
    window.ptr = sc.input.activePointer; ptr.updateWorldPoint = () => {};
    window.aim = (x, y) => { ptr.worldX = x; ptr.worldY = y; };
    // One real press of a mouse button, through the arena's own input path.
    window.press = (bit) => { ptr.buttons = bit; ptr.isDown = true; step(1); ptr.buttons = 0; ptr.isDown = false; step(1); };
    window.hit = (k) => { sc[k].isDown = true; sc[k]._justDown = true; step(1); sc[k].isDown = false; sc[k]._justDown = false; };
    // The bout, side by side in the open with the gun ready.
    window.face = (gap) => { put(sc.player, 300, 400); put(sc.npc, 300 + gap, 400); aim(300 + gap, 400); S.blunderCharges = 2; sc.player.resetCooldown('magma-blunder'); };
    aim(600, 400); step(5);
  }, { up, npcUp, ai });
}
/** Switch the mastery and its ability on for one side, whatever the save says. */
const master = (who = 'player') => page.evaluate((who) => {
  const [on, bind] = who === 'player' ? ['masteryActive', 'masteryBindFor'] : ['npcMasteryActive', 'npcMasteryBindFor'];
  Object.defineProperty(K.api, on, { configurable: true, get: () => true });
  K.api[bind] = (slot) => (slot === 'shift' ? 'magma-hand-cannon' : null);
  step(2);
}, who);
const ev = (fn, ...a) => page.evaluate(fn, ...a);
const J = JSON.stringify;

const parts = {
  async base() {
    await match('magma', 'fire');
    let r = await ev(() => { face(50); press(2); const p = S.pumps; const c = S.blunderCharges; const d = lost(sc.npc, () => { press(1); step(40); }); return { p, c, d }; });
    check('no upgrade: right click does nothing, a blast is 8 × 4', r.p === 0 && r.c === 2 && r.d === 32, J(r));
    r = await ev(() => { face(200); hit('eKey'); const d = lost(sc.npc, () => { press(1); step(2); }); return { d, q: S.quickUntil }; });
    check('no upgrade: a pistol shot is 26', r.d === 26 && r.q === 0, J(r));
    r = await ev(() => { S.hotRounds = 0; face(80); hit('fKey'); const n = K.cores.length; put(sc.npc, 800, 400); step(60); return { n, x: Math.round(sc.npc.x), line: K.lineOn('player') }; });
    check('no upgrade: a core has no line', r.n === 1 && r.x === 800 && !r.line, J(r));
    r = await ev(() => { K.doLimoncello('player'); step(200); return { ship: !!S.ship, crew: K.crew.count('player') }; });
    check('no upgrade: the ship has no crew', r.ship && r.crew === 0, J(r));
  },
  async pump() {
    await match('magma', 'fire', { up: ['click'] });
    const out = [];
    for (const n of [0, 1, 2, 3]) {
      out.push(await ev((n) => { step(60); face(50); for (let i = 0; i < n; i++) { press(2); step(18); } const x = sc.npc.x; const d = lost(sc.npc, () => { press(1); step(45); }); return { n, d, push: Math.round(sc.npc.x - x) }; }, n));
    }
    check('pumps raise the damage', J(out.map((o) => o.d)) === '[32,50,60,84]', J(out));
    check('and the knockback', out.every((o, i) => !i || o.push > out[i - 1].push + 25), '');
    let r = await ev(() => { step(60); face(100); for (let i = 0; i < 6; i++) { press(2); step(18); } const p = S.pumps; const me = sc.player.hp; const x = sc.npc.x; const d = lost(sc.npc, () => { press(1); step(45); }); return { p, d, self: me - sc.player.hp, push: Math.round(sc.npc.x - x), left: S.pumps }; });
    check('a fourth pump explodes: 100 to them, 40 to you', r.p === 4 && r.d === 100 && r.self === 40 && r.push > 150 && r.left === 0, J(r));
    r = await ev(() => { step(60); face(100); K.doDrink('player'); for (let i = 0; i < 4; i++) { press(2); step(18); } const me = lost(sc.player, () => { press(1); step(5); }); return { me, bank: S.numbBank }; });
    check('numb, his share is banked', r.me === 0 && r.bank === 40, J(r));
    r = await ev(() => { step(700); face(300); for (let i = 0; i < 3; i++) { press(2); step(18); } sc.lastDodgeAt = sc.time.now; const x = sc.player.x; put(sc.player, 600, 400); aim(900, 400); press(1); step(40); return Math.round(600 - sc.player.x); });
    check('three pumps out of a dodge throw him 420', Math.abs(r - 420) < 12, `${r}`);
  },
  async quick() {
    await match('magma', 'fire', { up: ['e', 'f'] });
    let r = await ev(() => { face(250); hit('eKey'); step(6); const a = lost(sc.npc, () => press(1)); step(24); const b = lost(sc.npc, () => press(1)); return { a, b, cd: +sc.player.getCooldownRatio('magma-hotshot').toFixed(2) }; });
    check('two in time: 46 each, and 3s comes back', r.a === 46 && r.b === 46 && r.cd > 0.36, J(r));
    r = await ev(() => { step(60); face(250); sc.player.resetCooldown('magma-hotshot'); hit('eKey'); step(40); const a = lost(sc.npc, () => press(1)); step(24); const b = lost(sc.npc, () => press(1)); return { a, b }; });
    check('too late: 26, and the ring stays shut', r.a === 26 && r.b === 26, J(r));
    r = await ev(() => { step(60); face(250); sc.player.resetCooldown('magma-hotshot'); S.blunderCharges = 0; ptr.buttons = 1; ptr.isDown = true; step(30); hit('eKey'); K.pellets = []; const d = lost(sc.npc, () => step(60)); const left = S.hotRounds; ptr.buttons = 0; ptr.isDown = false; step(2); return { d, left }; });
    check('holding the button does not draw for you', r.left === 2 && r.d === 0, J(r));
    r = await ev(() => {
      S.hotRounds = 0; step(60); face(80); K.doCore('player'); step(5); hit('fKey'); step(20); const n = S.cutlasses; const cuts = [];
      for (let i = 0; i < 4; i++) { cuts.push(lost(sc.npc, () => press(1))); step(22); } return { n, cuts, after: S.cutlasses };
    });
    check('cutlasses Quickdraw too: 25 a cut', r.n === 4 && J(r.cuts) === '[25,25,25,25]' && r.after === 0, J(r));
  },
  async blackout() {
    await match('magma', 'fire', { up: ['r'] });
    let r = await ev(() => { put(sc.player, 200, 450); hit('rKey'); const b = S.brew; put(sc.player, 750, 200); step(200); const mid = Math.round(sc.player.x); sc.player.takeDamage(50); step(125); return { b, mid, x: Math.round(sc.player.x), y: Math.round(sc.player.y), brew: S.brew, owed: Math.round(S.hangLeft) }; });
    check('he comes round where he drank, hangover and all', r.mid === 750 && Math.abs(r.x - 200) < 3 && Math.abs(r.y - 450) < 3 && r.brew === null && r.owed > 25, J(r));
    r = await ev(() => { step(300); sc.player.resetCooldown('magma-drink'); put(sc.player, 200, 450); K.doLimoncello('player'); step(80); put(sc.player, S.ship.x, S.ship.y); K.doDrink('player'); put(sc.player, 300, 500); step(330); return { dx: Math.round(sc.player.x - S.ship.x), aboard: K.aboard('player', sc.player) }; });
    check('drunk on deck, he wakes on deck', r.aboard && Math.abs(r.dx) < 3, J(r));
  },
  async line() {
    await match('magma', 'fire', { up: ['f'] });
    let r = await ev(() => { face(80); hit('fKey'); const on = K.lineOn('player'); let far = 0; for (let i = 0; i < 150; i++) { sc.npc.setPosition(sc.npc.x + 3.2, sc.npc.y); step(1); far = Math.max(far, dist()); } return { on, far: Math.round(far) }; });
    check('they cannot outwalk the line', r.on && r.far < 250, J(r));
    r = await ev(() => { hit('fKey'); step(22); return { d: Math.round(dist()), cores: K.cores.length, blades: S.cutlasses, line: K.lineOn('player') }; });
    check('F again hauls them in, spends the core, draws four', Math.abs(r.d - 44) < 6 && r.cores === 0 && r.blades === 4 && !r.line, J(r));
    r = await ev(() => { const c = S.blunderCharges; const cuts = []; for (let i = 0; i < 4; i++) { cuts.push(lost(sc.npc, () => press(1))); step(22); } const shot = lost(sc.npc, () => { press(1); step(20); }); return { cuts, used: c - S.blunderCharges, shot }; });
    check('four cuts of 14, then the blunderbuss again', J(r.cuts) === '[14,14,14,14]' && r.used === 1 && r.shot > 0, J(r));
    r = await ev(() => { step(60); face(80); K.doCore('player'); K.doYank('player'); step(20); const a = S.cutlasses; step(300); return { a, b: S.cutlasses }; });
    check('unused blades crumble', r.a === 4 && r.b === 0, J(r));
    r = await ev(() => { face(80); K.doCore('player'); sc.npc.hp -= 120; step(3); const erupting = K.cores[0].eruptUntil > 0; const h = sc.npc.hp; K.doYank('player'); step(2); K.pools = []; S.cutlasses = 0; K.rocks = []; const after = lost(sc.npc, () => step(350)); return { erupting, after }; });
    check('hauled in mid-eruption, there is no blast', r.erupting && r.after < 45, J(r));
  },
  async crew() {
    await match('magma', 'fire', { up: ['q'] });
    let r = await ev(() => { put(sc.npc, 480, 450); K.doLimoncello('player'); step(75); const m = K.crew.sides.player.mates; const kinds = m.map((o) => o.kind).join(); const hp = m.map((o) => o.body.hp).join(); const by = {}; const orig = sc.npc.takeDamage.bind(sc.npc); sc.npc.takeDamage = (n, o) => { by[n] = (by[n] ?? 0) + 1; orig(n, o); }; for (let i = 0; i < 360; i++) { put(sc.npc, 480, 450); step(1); } return { kinds, hp, by }; });
    check('one of each climbs out', r.kinds === 'sword,pistol,blunder', J(r));
    check('and all three hurt them', r.by[7] > 1 && r.by[9] > 0 && r.by[3] > 0, J(r.by));
    r = await ev(() => { const s = K.crew.sides.player; S.ship.hp = 9999; let max = 0; for (let i = 0; i < 1400; i++) { put(sc.npc, 480, 450); step(1); max = Math.max(max, s.mates.length); } const m = s.mates[0]; const inBodies = sc.player.bodies().includes(m.body); const n = s.mates.length; m.body.takeDamage(500); step(2); return { max, inBodies, died: n - s.mates.length, bodies: sc.player.bodySections.length, left: s.mates.length }; });
    check('five at most; they can be killed and are cleaned up', r.max === 5 && r.inBodies && r.died === 1 && r.bodies === r.left, J(r));
    r = await ev(() => { S.ship.hp = 0; step(400); const mid = K.crew.count('player'); step(130); return { mid, end: K.crew.count('player'), bodies: sc.player.bodySections.length }; });
    check('the ship gone, they last 8 seconds', r.mid > 0 && r.end === 0 && r.bodies === 0, J(r));
    await match('fire', 'magma', { npcUp: ['q'] });
    r = await ev(() => { put(sc.player, 480, 500); K.doLimoncello('npc'); step(80); const m = K.crew.sides.npc.mates; const listed = m.every((o) => sc.enemies.includes(o.body)); const npc = sc.npc.hp; const h = m[0].body.hp; sc.player.castAbility('fireball', sc.buildPlayerContext(m[0].x, m[0].y)); let fell = false; const id = m[0].id; for (let i = 0; i < 60; i++) { step(1); const o = K.crew.sides.npc.mates.find((q) => q.id === id); if (!o || o.body.hp < h) fell = true; } for (let i = 0; i < 260; i++) { put(sc.player, 480, 420); step(1); } const hurt = 9000 - sc.player.hp; return { listed, fell, hurt }; });
    check("a bot's crew can be shot, and hurts the player", r.listed && r.fell && r.hurt > 0, J(r));
    r = await ev(() => { K.purgeSummons(480, 300, 2000, 'player'); return { n: K.crew.count('npc'), en: sc.enemies.length }; });
    check('Ruin razes them', r.n === 0 && r.en === 1, J(r));
    await match('magma', 'fire', { up: ['q'] });
    r = await ev(() => { step(60); return { n: K.crew.count('player'), b: sc.player.bodySections.length }; });
    check('a new match starts with none', r.n === 0 && r.b === 0, J(r));
  },
  async shell() {
    await match('magma', 'fire');
    await master();
    const r = await ev(() => {
      const p = sc.player; const take = (n) => lost(p, () => { p.takeDamage(n); step(1); });
      const first = take(50); const at50 = S.shell; const second = take(100); const cap = S.shell; const third = take(100);
      step(130); const mid = S.shell; step(140); const later = S.shell; const bare = take(50);
      step(270); K.doDrink('player'); step(2); const numb = take(80); const still = S.shell;
      return { first, at50, second, cap, third, mid, later, bare, numb, still };
    });
    check('50 taken is 20% off the next', r.first === 50 && Math.abs(r.at50 - 0.2) < 1e-6 && r.second === 80, J(r));
    check('capped at 40%, held, then gone after 4s', r.cap === 0.4 && r.third === 60 && r.mid === 0.4 && r.later === 0 && r.bare === 50, '');
    check('what the drink swallowed does not harden him', r.numb === 0 && r.still === 0, '');
    const off = await ev(() => { Object.defineProperty(K.api, 'masteryActive', { configurable: true, get: () => false }); sc.player.takeDamage(100); step(2); return { s: S.shell, m: sc.player.magmaIncomingMult }; });
    check('no mastery, no shell', off.s === 0 && off.m === 1, J(off));
  },
  async cannon() {
    await match('magma', 'fire');
    await master();
    const shot = (hold, gap = 260) => ev((hold, gap) => {
      K.pools = []; K.softened.clear(); S.hcReadyAt = 0; face(gap); step(2);
      sc.masteryKey.isDown = true; sc.masteryKey._justDown = true; step(1); const charging = S.hcFrom > 0;
      const c = S.blunderCharges; if (hold > 20) press(1); const clicked = c - S.blunderCharges;
      step(hold); const k = K.cannonCharge('player'); const h = sc.npc.hp; sc.masteryKey.isDown = false; step(1);
      const flew = K.handShots.length; let n = 0; while (K.handShots.length && n++ < 120) step(1);
      const dmg = h - sc.npc.hp; step(1); const pool = K.pools[0];
      const vuln = sc.npc.magmaVulnMult, slow = sc.npc.magmaSlowMult, spd = sc.npcSpeedMult; const burn = lost(sc.npc, () => step(62)); const v100 = lost(sc.npc, () => sc.npc.takeDamage(100));
      return { charging, clicked, k: +k.toFixed(2), flew, dmg, vuln: +vuln.toFixed(3), slow: +slow.toFixed(3), spd: +spd.toFixed(3), burn, v100, r: Math.round(pool?.r ?? 0), life: Math.round(pool?.life ?? 0), cd: Math.round(S.hcReadyAt - S.hcFiredAt) };
    }, hold, gap);
    const tap = await shot(1), half = await shot(56), full = await shot(160);
    check('it charges, and the click waits', tap.charging && half.clicked === 0 && full.k === 1 && full.flew === 1, J([tap.k, half.k, full.k]));
    check('full: 90 damage, 30% softer, 45% speed, 76px for 7s', full.dmg === 90 && full.vuln === 1.3 && full.v100 === 130 && full.slow === 0.45 && full.burn >= 44 && full.burn <= 48 && full.spd <= 0.46 && full.r === 76 && full.life === 7000, J(full));
    const up = (f) => f(tap) < f(half) && f(half) < f(full);
    check('all of it grows with the charge', up((o) => o.dmg) && up((o) => o.vuln) && up((o) => -o.slow) && up((o) => o.burn) && up((o) => o.r) && up((o) => o.life), J([tap, half]));
    check('10s cooldown', full.cd === 10000, `${full.cd}`);
    let r = await ev(() => { sc.masteryKey.isDown = true; sc.masteryKey._justDown = true; step(1); const early = S.hcFrom; sc.masteryKey.isDown = false; S.hcReadyAt = 0; sc.masteryKey.isDown = true; sc.masteryKey._justDown = true; step(30); sc.player.stunnedUntil = Date.now() + 300; step(2); const now = S.hcFrom; sc.masteryKey.isDown = false; step(30); return { early, now, ready: S.hcReadyAt, shots: K.handShots.length }; });
    check('not on cooldown; a stun puts it down for free', r.early === 0 && r.now === 0 && r.ready === 0 && r.shots === 0, J(r));
    r = await ev(() => { K.pools = []; put(sc.npc, 300, 700); step(500); return { v: sc.npc.magmaVulnMult, s: sc.npc.magmaSlowMult }; });
    check('it all wears off', r.v === 1 && r.s === 1, J(r));
  },
  async mbot() {
    await match('fire', 'magma', { npcUp: ['click', 'e', 'r', 'f', 'q'], difficulty: 5, ai: true });
    await master('npc');
    const r = await ev(() => {
      const seen = { shots: 0, full: 0, hits: 0, crust: 0, pistolsOnSoft: 0 };
      const f = K.launchHandShot.bind(K); K.launchHandShot = (o, x, y, a, k) => { seen.shots++; if (k >= 1) seen.full++; return f(o, x, y, a, k); };
      const h = K.doHotshot.bind(K); K.doHotshot = (o) => { if (K.npcSoftened()) seen.pistolsOnSoft++; return h(o); };
      const l = K.landHandShot.bind(K); K.landHandShot = (...a) => { l(...a); if (K.softened.has(sc.player)) seen.hits++; };
      for (let i = 0; i < 5200; i++) {
        if (i % 3 === 0) { const a = i / 90; sc.player.body.setVelocity(Math.cos(a) * 170, Math.sin(a) * 170); }
        if (i % 200 === 0) sc.npc.takeDamage(40);
        sc.npc.hp = Math.max(sc.npc.hp, 4500); sc.player.hp = Math.max(sc.player.hp, 3000);
        step(1); seen.crust = Math.max(seen.crust, N.shell);
      }
      return seen;
    });
    for (const k of Object.keys(r)) check(`bot: ${k}`, r[k] > 0, `${r[k]}`);
  },
  async mnet() {
    await match('magma', 'magma');
    await master(); await master('npc');
    const r = await ev(() => {
      const sent = []; const api = K.api;
      Object.defineProperty(api, 'isOnline', { get: () => true }); api.broadcast = (id) => sent.push(id);
      sc.npc.netGhost = true;
      face(260); sc.masteryKey.isDown = true; K.startCannon('player'); step(120); sc.masteryKey.isDown = false; K.fireHandCannon('player', 0.2); const mine = { ...K.handShots[0] }; step(60);
      const own = K.pools.at(-1); const [cc, cf, cb] = ['cc', 'cf', 'cb'].map((t) => sent.find((s) => s.startsWith(`mgm-${t}`)));
      K.pools = []; K.replayNet(cc); const charging = N.hcFrom > 0; K.replayNet(cf); const b = { ...K.handShots[0] }; const quiet = N.hcFrom === 0;
      put(sc.player, sc.scale.width - own.x, own.y); const hp = sc.player.hp; K.replayNet(cb); step(1);
      const theirs = K.pools.at(-1); const w = sc.scale.width;
      sc.npc.hp -= 100; step(2);
      return { cc: !!cc, charging, quiet, vx: Math.abs(b.vx + mine.vx) < 1 && Math.abs(b.vy - mine.vy) < 1, px: Math.abs(theirs.x - (w - own.x)) < 2 && theirs.owner === 'npc', gone: !K.handShots.length, noDmg: hp - sc.player.hp, soft: sc.player.magmaVulnMult, slow: sc.player.magmaSlowMult, crust: N.shell, ghostMult: sc.npc.magmaIncomingMult };
    });
    check('charge, shot and landing replay, mirrored', r.cc && r.charging && r.quiet && r.vx && r.px && r.gone, J(r));
    check('their ball marks and slows us, and the damage waits for the relay', r.soft === 1.3 && r.slow === 0.45 && r.noDmg <= 1, '');
    check("a replica's crust is drawn, not applied twice", r.crust === 0.4 && r.ghostMult === 1, '');
  },
  async bot() {
    await match('fire', 'magma', { npcUp: ['click', 'e', 'r', 'f', 'q'], difficulty: 5, ai: true });
    const r = await ev(() => {
      const seen = { pump3: 0, burst: 0, yank: 0, cut: 0, quick: 0, black: 0, crew: 0 };
      const wrap = (name, key, when = () => true) => { const o = K[name].bind(K); K[name] = (...a) => { const v = o(...a); if (when(v, a)) seen[key]++; return v; }; };
      wrap('backfire', 'burst'); wrap('startYank', 'yank'); wrap('slash', 'cut'); wrap('takeQuick', 'quick', (v) => v); wrap('blackout', 'black');
      let hp = 9000;
      for (let i = 0; i < 5200; i++) {
        if (i % 3 === 0) { const a = i / 90; sc.player.body.setVelocity(Math.cos(a) * 170, Math.sin(a) * 170); }
        // Kept at half health, so the drink is worth drinking.
        sc.npc.hp = 4500; sc.player.hp = Math.max(sc.player.hp, 3000);
        step(1);
        if (N.pumps === 3) seen.pump3 = 1;
        seen.crew = Math.max(seen.crew, K.crew.count('npc'));
      }
      return { seen, dealt: hp - sc.player.hp };
    });
    for (const k of Object.keys(r.seen)) check(`bot: ${k}`, r.seen[k] > 0, `${r.seen[k]}`);
  },
  async net() {
    // Two sides of one relay: ours is captured, then fed back as if it were theirs.
    await match('magma', 'magma', { up: ['click', 'e', 'r', 'f', 'q'], npcUp: ['click', 'e', 'r', 'f', 'q'] });
    const r = await ev(() => {
      const sent = []; const api = K.api;
      Object.defineProperty(api, 'isOnline', { get: () => true }); api.broadcast = (id) => sent.push(id);
      const replay = (re) => { for (const id of sent.filter((s) => re.test(s))) K.replayNet(id); };
      sc.npc.netGhost = true;
      face(300); K.doPump('player'); step(18); K.doPump('player'); replay(/pump/); const pumps = N.pumps;
      face(80); K.doCore('player'); K.doYank('player'); K.doCore('npc'); replay(/yank/); const yank = !!N.yank && N.yank.host === sc.player; step(20); const blades = N.cutlasses;
      N.cutlasses = S.cutlasses = 0; put(sc.npc, 480, 450); put(sc.player, 100, 500); K.doLimoncello('player'); step(90);
      const snap = sent.filter((s) => /crew/.test(s)).at(-1); K.replayNet(snap); step(30);
      const mine = K.crew.sides.player.mates, theirs = K.crew.sides.npc.mates;
      const mirrored = theirs.length === mine.length && theirs.every((m) => !K.simulates('npc') && sc.enemies.includes(m.body));
      const width = sc.scale.width; const row = snap.split(':')[2].split(';')[0].split(',').map(Number); const at = theirs[0].netX;
      theirs[0].body.takeDamage(5); const told = sent.filter((s) => /mgm-hit/.test(s)).at(-1);
      const h = mine[0].body.hp; mine[0].body.takeDamage(5); const immune = mine[0].body.hp === h; K.replayNet(`mgm-hit:${mine[0].id}:5:0`); const took = h - mine[0].body.hp;
      return { pumps, yank, blades, n: theirs.length, mirrored, mx: at === width - row[2], told: !!told, immune, took };
    });
    check('pumps and the line replay', r.pumps === 2 && r.yank && r.blades === 4, J(r));
    check('the crew is mirrored, and hits on it are told, not double-counted', r.n === 3 && r.mirrored && r.mx && r.told && r.immune && r.took === 5, J(r));
  },
  async infuse() {
    await match('fire', 'magma', { npcUp: ['q', 'r'] });
    const r = await ev(async () => {
      const { findInfusables } = await import('/src/combat/Infusables.ts');
      put(sc.player, 480, 560); K.doDrink('npc'); K.doLimoncello('npc'); step(80);
      const all = findInfusables(sc); const names = all.map((o) => o.name);
      const mates = K.crew.sides.npc.mates; const had = mates.length; const bodies = sc.enemies.length;
      const one = all.find((o) => o.key === mates[0]); one?.destroy(); step(3);
      return { names, found: !!one, had, now: mates.length, bodies, left: sc.enemies.length };
    });
    check('Blast Infuse finds the crew and takes one cleanly', r.found && r.now === r.had - 1 && r.left === r.bodies - 1, J(r));
    check('the bottle is not a thing', !r.names.some((n) => /brew/.test(n)), '');
  },
  async codex() {
    await ev(() => { for (const s of window.game.scene.getScenes(true)) window.game.scene.stop(s.sys.settings.key); window.game.scene.start('MenuScene'); });
    await new Promise((r) => setTimeout(r, 1200));
    await ev(() => { window.game.loop.sleep(); window.__t = performance.now(); });
    // One loop per browser when named (`codex magma-core`): this screen is heavy to draw in software.
    for (const id of process.argv[3] ? [process.argv[3]] : ['magma-blunder', 'magma-hotshot', 'magma-drink', 'magma-core', 'magma-limoncello', 'magma-shell', 'magma-hand-cannon']) {
      const before = errors.length;
      const box = await ev((id) => { const sc = window.game.scene.getScene('MenuScene'); const p = sc.panels; p.infoSelected = { kind: /shell|hand-cannon/.test(id) ? 'mastery' : 'ability', id }; p.infoUpgraded = true; p.showElementInfo('magma', sc.scale.width, sc.scale.height, sc.scale.width / 2); return !!p.infoPreview; }, id);
      const run = (n) => page.evaluate((n) => { window.game.scene.render = () => { window.game.scene.isProcessing = false; }; for (let i = 0; i < n; i++) { window.__t += 16; window.game.loop.step(window.__t); } delete window.game.scene.render; window.game.loop.step(window.__t += 16); }, n);
      // Two moments worth seeing, then right through the end and round again.
      for (const [i, n] of [[1, 95], [2, 170], [3, 500]]) {
        await run(n);
        if (process.env.SHOTS && i < 3) await page.screenshot({ path: `${process.env.SHOTS}/codex-${id}-${i}.png` });
      }
      check(`${id} upgraded loop runs`, box && errors.length === before);
    }
  },
  async mshots() {
    const dir = process.env.SHOTS ?? '.';
    await match('magma', 'fire');
    await master();
    const snap = async (name, fn) => { await ev(fn); await ev(() => { window.game.loop.step(window.__t += 16); }); await page.screenshot({ path: `${dir}/magma-${name}.png`, clip: { x: 300, y: 260, width: 700, height: 420 } }); };
    await snap('plain', () => { face(240); step(10); });
    await snap('shell1', () => { sc.player.takeDamage(45); step(12); });
    await snap('shell2', () => { sc.player.takeDamage(100); step(12); });
    await snap('charge0', () => { step(280); K.startCannon('player'); sc.masteryKey.isDown = true; step(12); });
    await snap('charge1', () => { step(45); });
    await snap('charge2', () => { step(70); });
    await snap('ball', () => { sc.masteryKey.isDown = false; step(10); });
    await snap('pool', () => { step(40); });
    await snap('ballsmall', () => { K.pools = []; K.softened.clear(); S.hcReadyAt = 0; face(260); K.startCannon('player'); step(2); step(12); });
  },
  async shots() {
    const dir = process.env.SHOTS ?? '.';
    await match('magma', 'fire', { up: ['click', 'e', 'r', 'f', 'q'] });
    const snap = async (name, fn) => { await ev(fn); await ev(() => { window.game.loop.step(window.__t += 16); }); await page.screenshot({ path: `${dir}/magma-${name}.png` }); };
    await snap('pump3', () => { face(180); for (let i = 0; i < 3; i++) { press(2); step(18); } });
    await snap('pump4', () => { press(2); step(12); });
    await snap('burst', () => { put(sc.npc, 400, 400); press(1); step(8); });
    await snap('ring', () => { step(80); face(220); hit('eKey'); step(8); });
    await snap('quick', () => { press(1); step(4); });
    await snap('line', () => { S.hotRounds = 0; step(60); face(80); K.doCore('player'); put(sc.npc, 545, 470); step(4); });
    await snap('blades', () => { hit('fKey'); step(22); });
    await snap('cut', () => { press(1); step(4); });
    await snap('bottle', () => { S.cutlasses = 0; step(60); put(sc.player, 250, 480); K.doDrink('player'); put(sc.player, 420, 400); put(sc.npc, 640, 400); aim(640, 400); step(60); });
    await snap('crew', () => { step(300); put(sc.npc, 480, 450); K.doLimoncello('player'); step(75); for (let i = 0; i < 130; i++) { put(sc.npc, 480, 450); step(1); } });
  },
};
if (!parts[part]) { console.log(`unknown part ${part}`); process.exit(2); }
try { await parts[part](); } catch (e) { failed++; console.log('  ✗ threw', e.message); }
if (errors.length) { failed++; console.log('  page errors:', [...new Set(errors)].slice(0, 5).join(' | ')); }
await page.close();
if (process.env.CHROME) await browser.close(); else browser.disconnect();
console.log(failed ? `${part}: ${failed} FAILED` : `${part}: ok`);
process.exit(failed ? 1 : 0);
