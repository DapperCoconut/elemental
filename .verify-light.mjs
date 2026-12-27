// Headless test for Light. Needs the dev server, and Chrome on :9222 or a local shell in CHROME.
//   node .verify-light.mjs [part|all] [screenshot-dir]
// Parts: click, phase, blink, ramp, trick, nova, rail, split, kebab, focus, bot, bot2, net. They share nothing, so run them side by side.
import puppeteer from 'puppeteer-core';
const URL = process.env.URL ?? 'http://localhost:5173';
const PART = process.argv[2] ?? 'all';
const SHOTS = process.argv[3] ?? null;
const defaultViewport = { width: 1280, height: 800 };
const browser = process.env.CHROME
  ? await puppeteer.launch({ executablePath: process.env.CHROME, defaultViewport, args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'] })
  : await puppeteer.connect({ browserURL: 'http://127.0.0.1:9222', defaultViewport });
const page = await browser.newPage();
const errors = [];
page.on('pageerror', (e) => { errors.push(e.message); console.log('PAGE EXC', e.message, '\n', (e.stack || '').split('\n').slice(0, 8).join('\n')); });
page.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) { errors.push(m.text()); console.log('CONSOLE', m.text().slice(0, 300)); } });
const client = await page.target().createCDPSession();
await client.send('Emulation.setFocusEmulationEnabled', { enabled: true });
try { await client.send('Page.setWebLifecycleState', { state: 'active' }); } catch {}
await page.bringToFront();
await page.goto(URL, { waitUntil: 'load', timeout: 60000 });
await page.waitForFunction(() => window.game && window.game.loop.frame > 5, { timeout: 60000 });
await new Promise((r) => setTimeout(r, 1500));
const ev = (fn, ...a) => page.evaluate(fn, ...a);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
const check = (name, ok, detail = '') => { results.push({ name, ok }); console.log(ok ? '  ✓' : '  ✗', name, detail); };
async function startMatch(P, N, D = 0) {
  await ev((P, N, D) => {
    if (window.__realNow) Date.now = window.__realNow;
    for (const s of window.game.scene.getScenes(true)) window.game.scene.stop(s.sys.settings.key);
    window.game.scene.start('ArenaScene', { elementId: P, enemyElementId: N, difficulty: D });
  }, P, N, D);
  await sleep(1500);
  // Stuns run on Date.now(), so it follows the stepped clock rather than the (much shorter) real one.
  await ev(() => {
    window.game.loop.sleep();
    window.__t = performance.now();
    window.__realNow ??= Date.now;
    const at = window.__realNow.call(Date), t0 = window.__t;
    Date.now = () => at + (window.__t - t0);
  });
}
// The sim steps in full; only screenshots draw, since a software GL frame costs far more than the sim does.
const step = (n, draw = false) => ev((n, draw) => {
  const scenes = window.game.scene;
  if (!draw) scenes.render = () => {};
  try { for (let i = 0; i < n; i++) { window.__t += 16; window.game.loop.step(window.__t); } } finally { delete scenes.render; }
}, n, draw);
const sc = (fn, ...a) => ev((src, ...a) => { const sc = window.game.scene.getScene('ArenaScene'); return (new Function('sc', ...a.map((_, i) => 'a' + i), 'return (' + src + ')(sc,' + a.map((_, i) => 'a' + i).join(',') + ')'))(sc, ...a); }, fn.toString(), ...a);
const shot = async (name) => { if (SHOTS) { await step(1, true); await page.screenshot({ path: `${SHOTS}/${name}.png` }); } };

const begin = async (ups = [], opts = {}) => {
  await startMatch(opts.me ?? 'light', opts.foe ?? 'fire', opts.d ?? 0);
  await step(6);
  await sc((sc, ups, opts) => {
    if (!opts.live) sc.npc.doAI = () => { sc.npc.body.setVelocity(0, 0); return null; };
    for (const f of [sc.npc, sc.player]) { f.maxHp = 5000; f.hp = 5000; }
    sc.npc.setPosition(760, 520); sc.player.setPosition(300, 320);
    sc.hasUpgradeFor = (id, slot) => ups.includes(slot);
    // The mouse and keys, driven by hand: m = held, k = pressed this frame, d = held keys.
    for (const k of Object.keys(sc.lightKit)) if (typeof sc.lightKit[k] === 'function' && k in Object.getPrototypeOf(sc.lightKit)) delete sc.lightKit[k];
    const L = sc.lightKit, real = L.handleInput.bind(L);
    window.K = { m: false, x: 900, y: 320 };
    const p = sc.input.activePointer;
    Object.defineProperty(p, 'worldX', { get: () => window.K.x, set: () => {}, configurable: true });
    Object.defineProperty(p, 'worldY', { get: () => window.K.y, set: () => {}, configurable: true });
    L.handleInput = (t) => real(t, { leftButtonDown: () => window.K.m }, window.K.x, window.K.y);
    L.updateAurora = () => {};
  }, ups, opts);
  await step(2);
};
const mouse = (o) => ev((o) => Object.assign(window.K, o), o);
const key = (k, down) => sc((sc, k, down) => { const q = sc[k + 'Key']; if (down) q.onDown({ timeStamp: 0 }); else q.onUp({ timeStamp: 0 }); }, k, down);
const tap = async (k) => { await key(k, true); await step(1); await key(k, false); };
const L = (fn, ...a) => sc(fn, ...a);
const near = (a, b, e) => Math.abs(a - b) <= e;
const hp = () => L((sc) => sc.npc.hp);
const ramp = (x, y) => L((sc, x, y) => { sc.lightKit.ramps.push({ x, y, angle: 0, owner: 'player', overlapping: false }); }, x, y);
const fly = async (speed = 400) => { await mouse({ m: true }); await step(10); await L((sc, v) => { sc.lightKit.carAngle = 0; sc.lightKit.carSpeed = v; }, speed); const at = await L((sc) => [sc.player.x, sc.player.y]); await ramp(at[0] + 20, at[1]); await step(2); };

const PARTS = {
  async click() {
    await begin(); await mouse({ x: 760, y: 520 });
    await mouse({ m: true }); await step(2); await mouse({ m: false }); await step(3);
    check('a tap throws one blast and never starts the car', await L((sc) => sc.lightKit.blasts.length === 1 && !sc.lightKit.lanceHeld && sc.player.scaleX === 1));
    await step(10); await shot('click-blast'); const h = await hp(); await step(50);
    check('it hits for 6 and leaves one phase for 15s', h - await hp() === 6 && await L((sc) => sc.npc.lightPhase === 1 && sc.npc.lightPhaseUntil - Date.now() > 14000), h - await hp());
    for (let i = 0; i < 4; i++) { await mouse({ m: true }); await step(2); await mouse({ m: false }); await step(30); } await step(50);
    check('stacks to three and no further', await L((sc) => sc.npc.lightPhase) === 3);
    await step(63 * 15); check('gone after 15s', await L((sc) => sc.npc.lightPhase) === 0);
    await mouse({ m: true }); await step(20); check('holding still drives', await L((sc) => sc.lightKit.lanceHeld && sc.player.scaleX === 0.5));
    const lost = async (n) => L((sc, n) => { const k = sc.lightKit; sc.npc.lightPhaseStacks = n; sc.npc.lightPhaseUntil = Date.now() + 9000; k.lanceHitCooldowns.clear(); k.carSpeed = 600; k.checkLanceContact(sc.time.now, sc.npc.x, sc.npc.y, 600 / 620, [sc.npc], k.lanceHitCooldowns, 'player'); return Math.round(600 - k.carSpeed); }, n);
    check('ramming costs 40/30/20/10% of your speed', [await lost(0), await lost(1), await lost(2), await lost(3)].join() === '240,180,120,60', await lost(0));
  },
  async phase() {
    await begin();
    const shoot = (stacks, speed) => L((sc, stacks, speed) => {
      const k = sc.lightKit, r = Math.random; sc.npc.lightPhaseStacks = stacks; sc.npc.lightPhaseUntil = Date.now() + 9000; k.movingAt = () => speed;
      const P = window.__P ??= (() => { k.fireBlast('npc', 0); const c = k.blasts.pop().proj; c.setActive(false); return c.constructor; })();
      Math.random = () => 0.5; const p = new P(sc, sc.npc.x, sc.npc.y, 'proj-fire', 10, false); sc.projectiles.add(p); k.phaseShots(true, false); Math.random = r;
      const h = sc.player.hp; p.setPosition(sc.player.x, sc.player.y); window.__shot = p; return h;
    }, stacks, speed);
    const outcome = async (stacks, speed) => { const h = await shoot(stacks, speed); await step(3); return L((sc, h) => [h - sc.player.hp, window.__shot.alpha], h); };
    const off = () => L(() => window.__shot.setActive(false));
    const a = await outcome(3, 600); await off(); const b = await outcome(3, 100); await off(); const c = await outcome(1, 600);
    check('a phased shot misses a fast Light', a[0] === 0 && a[1] < 0.5, a);
    check('and hits a slow one', b[0] === 10, b); check('one stack is a 20% chance, not 50%', c[0] === 10 && c[1] === 1, c);
  },
  async blink() {
    await begin(); await mouse({ m: true }); await step(12); await L((sc) => { sc.lightKit.carSpeed = 500; });
    await tap('e'); await step(20); await mouse({ x: 300, y: 40 }); const at = await L((sc) => [sc.player.x, sc.player.y]); await step(30); await shot('blink-hold');
    const mid = await L((sc) => [sc.player.x, sc.player.y, sc.lightKit.carSpeed]);
    check('held still, speed kept', near(mid[0], at[0], 1) && near(mid[1], at[1], 1) && mid[2] === 500, mid);
    await step(16); const go = await L((sc) => [!!sc.lightKit.stunts.player.hold, sc.player.y, sc.lightKit.carSpeed]);
    check('goes after a second, up to the new aim', !go[0] && go[1] < at[1] - 5 && go[2] >= 490, go);
    await begin(['e']); await mouse({ m: true }); await step(12); await key('e', true); await step(110);
    check('E+: held key holds on past the second', await L((sc) => !!sc.lightKit.stunts.player.hold && sc.lightKit.steamHeat(sc.time.now) > 0.3)); await shot('blink-steam');
    await key('e', false); await step(2); check('and lets go with it', await L((sc) => !sc.lightKit.stunts.player.hold));
    await key('e', true); await step(2); await key('e', false); await step(20); check('E+ tap still waits the second', await L((sc) => !!sc.lightKit.stunts.player.hold)); await step(50); check('then goes', await L((sc) => !sc.lightKit.stunts.player.hold));
  },
  async ramp() {
    await begin(); await fly(400);
    const up = await L((sc) => { const p = sc.player; return [!!sc.lightKit.stunts.player.air, p.levitating, p.airborne, p.body.center.y - p.y]; });
    check('in the air, hazards and melee pass under, hitbox stays put', up[0] && up[1] && up[2] && near(up[3], 0, 1.5), up);
    await step(25); await shot('ramp-air');
    const mid = await L((sc) => { const p = sc.player, k = sc.lightKit; k.lanceHitCooldowns.clear(); const h = sc.npc.hp; k.checkLanceContact(sc.time.now, sc.npc.x, sc.npc.y, 1, [sc.npc], k.lanceHitCooldowns, 'player'); return [p.body.center.y - p.y, p.displayOriginY, h - sc.npc.hp]; });
    check('drawn off the ground', mid[1] > 40 && near(mid[0], 0, 1.5), mid); check('no lancing up there', mid[2] === 0);
    await L((sc) => { sc.lightKit.carSpeed = 300; }); await mouse({ x: 0, y: 320 }); await step(5);
    check('hard turns gain speed in the air', await L((sc) => sc.lightKit.carSpeed) > 320);
    await L((sc) => { sc.lightKit.stunts.player.air.until = sc.time.now + 20; sc.lightKit.carSpeed = 620; sc.npc.setPosition(sc.player.x + 60, sc.player.y); sc.lightKit.checkLanceContact = () => {}; });
    const h = await hp(); await step(3); await shot('ramp-land'); const d = h - await hp();
    check('lands with a blast of about 60 at top speed', d >= 55 && d <= 62, d);
    check('and back on the ground', await L((sc) => !sc.player.levitating && !sc.player.airborne && sc.player.displayOriginY === 24 && Math.abs(sc.player.body.center.y - sc.player.y) < 1.5));
    const slow = await L((sc) => { const k = sc.lightKit, h = sc.npc.hp; k.carSpeed = 160; k.startAir('player', sc.time.now, 900); k.land('player', sc.time.now); return h - sc.npc.hp; }); check('a slow landing is weaker', slow > 20 && slow < 32, slow);
    await begin(['r']); await fly(400); await step(50); const b = await L((sc) => sc.lightKit.loose.bombs.length); await shot('ramp-bombs'); check('R+ drops bombs in the air', b >= 1, b);
    await L((sc) => { const x = sc.lightKit.loose.bombs[0]; sc.npc.setPosition(x.x, x.y + 30); }); const bh = await hp(); await L((sc) => { sc.lightKit.land = () => {}; }); await step(28); check('each for 18', (bh - await hp()) % 18 === 0 && bh - await hp() > 0, bh - await hp());
    await begin(['r']); await fly(400); await step(20); const v = await L((sc) => sc.lightKit.carSpeed); await tap('r');
    const sl = await L((sc) => [!!sc.lightKit.stunts.player.air, sc.lightKit.carSpeed, sc.lightKit.ramps.length]); check('R+ slams down and keeps the momentum', !sl[0] && sl[1] >= v - 1 && sl[2] === 1, [v, sl]);
  },
  async trick() {
    await begin(); await fly(300); const v = await L((sc) => sc.lightKit.carSpeed); await tap('f');
    const t = await L((sc) => [sc.lightKit.loose.photons.length, sc.lightKit.carSpeed]); check('a trick in the air: three photons and speed', t[0] === 3 && t[1] >= v + 80, t); await step(12); await shot('trick-photons');
    await step(60); await tap('f'); check('one per jump', await L((sc) => sc.lightKit.loose.photons.length) <= 3);
    await begin(); await tap('f'); check('nothing on open ground', await L((sc) => sc.lightKit.loose.photons.length) === 0);
    await step(70); await L((sc) => sc.npc.setPosition(sc.player.x + 55, sc.player.y)); const h = await hp(); await tap('f'); const n = await L((sc) => sc.lightKit.loose.photons.length); check('beside a foe it counts, without direct damage', n === 3 && await hp() === h, [n, h - await hp()]);
    await L((sc) => { sc.npc.setPosition(700, 320); for (const p of sc.lightKit.loose.photons) { p.x = 700; p.y = 320; p.vx = 0; p.vy = 0; } }); const h2 = await hp(); await step(4);
    check('photons hit for 6 and stay', h2 - await hp() === 18 && await L((sc) => sc.lightKit.loose.photons.length) === 3, h2 - await hp());
    const s0 = await L((sc) => sc.lightKit.carSpeed); await step(200); check('and give speed when they catch you', await L((sc) => sc.lightKit.loose.photons.length === 0 && sc.lightKit.carSpeed) >= s0 + 130);
    const perfect = async (left) => { await begin(['f']); await fly(300); await tap('f'); await L((sc, left) => { sc.lightKit.stunts.player.air.until = sc.time.now + left; }, left); await tap('f'); await step(Math.ceil(left / 16) + 2); if (left < 300) await shot('trick-perfect'); return L((sc) => sc.lightKit.loose.photons.filter((p) => p.orange).length); };
    check('F+ second trick on the beat: three orange photons', await perfect(160) === 3); check('too early: none', await perfect(600) === 0);
    await begin(['f']); await fly(300); await tap('f'); await L((sc) => { sc.lightKit.stunts.player.air.until = sc.time.now + 5; }); await step(3); await tap('f'); check('a hair late still counts', await L((sc) => sc.lightKit.loose.photons.filter((p) => p.orange).length) === 3);
  },
  async nova() {
    await begin(); await mouse({ m: true, x: 900, y: 420 }); await step(10); await L((sc) => { sc.lightKit.carSpeed = 620; sc.player.ultCharge = 9999; sc.lightKit.checkLanceContact = () => {}; }); await tap('q');
    const n = await L((sc) => { const v = sc.lightKit.playerNova; return v && [v.endsAt - v.startedAt, sc.lightKit.carSpeed]; }); check('all the speed for six seconds', !!n && n[0] > 5700 && n[1] === 0, n);
    const h = await hp(); const xs = []; for (let i = 0; i < 60; i++) { await step(2); xs.push(await L((sc) => [Math.round(sc.player.x), Math.round(sc.player.y)])); if (i === 30) await shot('nova'); }
    const w = Math.max(...xs.map((p) => p[0])) - Math.min(...xs.map((p) => p[0])), t = Math.max(...xs.map((p) => p[1])) - Math.min(...xs.map((p) => p[1]));
    check('bounces over the whole arena', w > 700 && t > 400 && await L((sc) => sc.lightKit.playerNova.dashes) >= 4, [w, t, await L((sc) => sc.lightKit.playerNova.dashes)]);
    const s = await L((sc) => { const k = sc.lightKit, v = k.playerNova, h = sc.npc.hp; v.star.hits.clear(); for (let i = 0; i < 3; i++) k.novaStrike(v, { ...v.star, x: sc.npc.x + 40, y: sc.npc.y, trail: [] }, sc.npc.x - 40, sc.npc.y, sc.time.now); return h - sc.npc.hp; }); check('one pass, one strike of 6', s === 6, s);
    await tap('q'); check('Q again stops it', await L((sc) => !sc.lightKit.playerNova));
  },
  async rail() {
    await begin(['q']); await mouse({ m: true, x: 900, y: 420 }); await step(10); await L((sc) => { sc.lightKit.startNova('player', sc.time.now, 6000); }); await step(150); await shot('rail-laid');
    const r = await L((sc) => [sc.lightKit.loose.rails.length, sc.lightKit.playerNova.dashes]); check('every third dash is a rail', r[0] === Math.min(6, Math.floor(r[1] / 3)) && r[0] > 0, r);
    const ride = async (ups, speed) => { await begin(ups); await mouse({ m: true }); await step(10);
      await L((sc, v) => { const k = sc.lightKit; k.loose.layRail('player', 30, 320, 930, 320, sc.time.now); sc.player.setPosition(200, 320); k.carAngle = 0; k.carSpeed = v; sc.npc.setPosition(880, 380); k.checkLanceContact = () => {}; k.stunts.player.railMs = 1390; for (const b of k.blasts) b.proj.setActive(false); }, speed);
      await step(3); await shot('rail-ride'); const on = await L((sc) => !!sc.lightKit.stunts.player.ride); const h = await hp(), me = await L((sc) => sc.player.hp); await step(40); await shot('rail-slam');
      return [on, h - await hp(), await L((sc) => [Math.round(sc.player.x), sc.lightKit.carSpeed, !!sc.lightKit.stunts.player.hold]), me - await L((sc) => sc.player.hp)].flat(); };
    const a = await ride(['q'], 400); check('rides to the end, slams for 40, keeps speed, holds a second', a[0] && a[1] === 40 && a[2] > 900 && a[3] >= 400 && a[4] && a[5] === 0, a);
    const b = await ride(['q', 'click'], 1100); check('redlining: 50 to you and the speed is gone', b[5] === 50 && b[3] === 0, b);
    const g = await L((sc) => { const k = sc.lightKit, b = sc.player.body, t = sc.time.now; k.stunts.player.hold = null; k.stunts.player.ride = null; k.carBoostUntil = 0; sc.player.setPosition(400, 320); b.updateFromGameObject(); const run = () => { k.carSpeed = 300; k.stepCar(b, t, 100, k.carAngle, true); return k.carSpeed - 300; }; const on = run(); k.loose.rails = []; return Math.round(on - run()); }); check('+24 speed per tenth of a second on it', g === 24, g);
  },
  async split() {
    await begin(); const go = (n, onRamp) => L((sc, n, onRamp) => { const k = sc.lightKit; k.loose.photons = []; k.ramps = onRamp ? [{ x: 600, y: 200, angle: 0, overlapping: false }] : []; k.loose.summon('player', false, sc.time.now); k.loose.photons = Array.from({ length: n }, (_, i) => ({ ...k.loose.photons[0], x: 600, y: 200, vx: 100, vy: 0, trail: [], hits: new Map(), splitAt: 0, bornAt: sc.time.now - 1000 })); }, n, onRamp);
    const count = () => L((sc) => sc.lightKit.loose.photons.length);
    await go(1, false); await step(3); check('no ramp, no split', await count() === 1);
    await go(1, true); await step(2); await shot('photon-split'); check('a photon over a ramp becomes two', await count() === 2, await count()); await step(30); check('and waits before it can again', await count() === 2, await count());
    await go(12, true); await step(3); check('never past twelve', await count() === 12, await count());
    const drag = (stacks) => L((sc, stacks) => { const k = sc.lightKit, b = sc.player.body; k.carSpeed = 400; k.carAngle = 0; k.kebabRiders = [{ fighter: sc.npc, until: 1e12 }]; sc.npc.lightPhaseStacks = stacks; sc.npc.lightPhaseUntil = Date.now() + 9000; const base = (() => { const r = k.kebabRiders; k.kebabRiders = []; k.stepCar(b, sc.time.now, 100, 0, true); const v = k.carSpeed; k.carSpeed = 400; k.kebabRiders = r; return v; })(); k.stepCar(b, sc.time.now, 100, 0, true); const out = Math.round((base - k.carSpeed) * 10); k.kebabRiders = []; return out; }, stacks);
    const d = [await drag(0), await drag(1), await drag(2), await drag(3)]; check('a phased rider drags 240/168/96/24 a second', d.join() === '240,168,96,24', d);
  },
  async kebab() {
    await begin(); await mouse({ m: true }); await step(10);
    const d = await L((sc) => { const k = sc.lightKit; k.carSpeed = 500; k.trySkewer(sc.time.now, 'player', sc.npc); return k.carSpeed; }); await step(30);
    check('a rider drains you on the straight', await L((sc) => sc.lightKit.carSpeed) < d - 15, await L((sc) => sc.lightKit.carSpeed)); await shot('kebab');
    await L((sc) => { sc.player.setPosition(850, 320); sc.lightKit.carSpeed = 500; sc.lightKit.carBoostUntil = sc.time.now + 9000; sc.lightKit.carAngle = 0; }); await mouse({ x: 3000 }); await L((sc) => { const k = sc.lightKit, r = k.slamKebab.bind(k); k.slamKebab = (...a) => { r(...a); window.__after = [k.carSpeed, k.carBoostUntil]; }; }); const h = await hp(); await step(20);
    const af = await ev(() => window.__after); check('the slam hits hard and takes all of it, boost too', af?.join() === '0,0' && h - await hp() > 60, [af, h - await hp()]);
  },
  async focus() {
    await begin(); await L((sc) => { sc.lightKit.focus = (o, n) => n === 'pulsar'; sc.lightKit.startNova('player', sc.time.now, 3000); }); await step(20); await shot('focus-pulsar');
    check('Pulsar: a second star, somewhere else', await L((sc) => { const v = sc.lightKit.playerNova; return !!v.twin && Math.hypot(v.twin.x - v.star.x, v.twin.y - v.star.y) > 200; }));
    await begin(); await L((sc) => { const k = sc.lightKit; k.focus = (o, n) => n === 'prismatic'; k.placeRamp('player', 420, 320, 0); k.startAir('player', sc.time.now, 900); k.land('player', sc.time.now); }); await step(4); check('Prismatic: five lances off the landing', await L((sc) => sc.lightKit.prismLances.length) === 5); await step(16); await shot('focus-prismatic'); check('and the next ramp adds five more', await L((sc) => sc.lightKit.prismLances.length) >= 9);
  },
  async bot() {
    await begin([], { me: 'fire', foe: 'light', d: 3, live: true }); await L((sc) => { sc.hasNpcUpgrade = () => true; sc.npc.ultCharge = 0; });
    const seen = {}; let dash = 0;
    for (let i = 0; i < 330; i++) { await step(8); dash = Math.max(dash, await L((sc) => sc.lightKit.npcNova?.dashes ?? 0)); if (i % 20 === 0) await L((sc) => { sc.player.setPosition(200 + Math.random() * 560, 150 + Math.random() * 340); sc.npc.hp = 5000; sc.player.hp = 5000; sc.npc.ultCharge = 9999; });
      Object.assign(seen, await L((sc) => { const k = sc.lightKit, s = k.stunts.npc, o = {}; if (sc.player.lightPhase) o.phase = 1; if (s.air) o.air = 1; if (s.hold) o.blink = 1; if (k.npcNova) o.nova = 1; if (s.ride) o.ride = 1; if (k.loose.photons.length) o.photons = 1; if (k.loose.photons.some((p) => p.orange)) o.perfect = 1; if (k.loose.bombs.length) o.bombs = 1; if (k.loose.rails.length) o.rails = 1; return o; })); if (i === 150) await shot('bot'); }
    for (const [k, what] of Object.entries({ phase: 'phases its target', air: 'takes ramps', blink: 'blinks', nova: 'goes nova', photons: 'does tricks', bombs: 'drops bombs', rails: 'lays rails' })) check(`bot ${what}`, !!seen[k]); console.log('   rode a rail:', !!seen.ride, 'most dashes in a nova:', dash);
  },
  async bot2() {
    const set = async (ups) => { await begin([], { me: 'fire', foe: 'light', d: 3 }); await L((sc, ups) => { sc.hasNpcUpgrade = (s) => ups.includes(s); }, ups); };
    await set(['f']); await L((sc) => { const k = sc.lightKit; sc.npc.setPosition(500, 300); sc.player.setPosition(850, 300); k.startAir('npc', sc.time.now, 900); k.stunts.npc.air.botPerfect = true; k.stunts.npc.air.tricks = 1; }); await step(65);
    check('bot sticks a landing', await L((sc) => sc.lightKit.loose.photons.filter((p) => p.orange).length) === 3);
    await set(['r']); await L((sc) => { const k = sc.lightKit; sc.npc.setPosition(500, 300); sc.player.setPosition(560, 300); k.npcCarAngle = Math.PI; k.npcCarSpeed = 0; k.startAir('npc', sc.time.now, 5000); }); await step(40);
    check('bot slams down on its target', await L((sc) => !sc.lightKit.stunts.npc.air && sc.player.hp < 5000));
    await set(['q']); await L((sc) => { const k = sc.lightKit; sc.npc.setPosition(60, 300); sc.player.setPosition(850, 300); k.npcCarAngle = 0; k.npcCarSpeed = 200; k.loose.layRail('npc', 32, 300, 928, 300, sc.time.now); }); let rode = false; for (let i = 0; i < 30 && !rode; i++) { await step(6); rode = await L((sc) => !!sc.lightKit.stunts.npc.ride); }
    check('bot rides its own rail', rode); await step(40); check('to the end of it, and slams', await L((sc) => sc.npc.x > 860 && sc.player.hp <= 4960), await L((sc) => [sc.npc.x, sc.player.hp]));
  },
  async net() {
    await begin(['r', 'f', 'q']); await L((sc) => { window.__sent = []; Object.defineProperty(sc.lightKit.arena, 'isOnline', { get: () => true, configurable: true }); sc.lightKit.arena.broadcastMasteryCast = (id) => window.__sent.push(id); });
    await fly(400); await tap('f'); await step(20); await tap('r'); await L((sc) => sc.lightKit.startNova('player', sc.time.now, 2500)); await step(200);
    const sent = await ev(() => window.__sent); const heads = new Set(sent.map((i) => i.split(':')[0])); check('jump, bomb, trick, landing, rail and stop are all relayed, no two alike', ['light-air', 'light-bomb', 'light-photon', 'light-land', 'light-ray', 'light-nova-stop'].every((h) => heads.has(h)) && new Set(sent).size === sent.length, [...heads]);
    await begin([], { me: 'fire', foe: 'light' }); const h = await L((sc) => { Object.defineProperty(sc.lightKit.arena, 'isOnline', { get: () => true, configurable: true }); sc.player.netAuthoritativeDamage = true; return sc.player.hp; });
    for (const id of ['light-air:900:1', 'light-bomb:300:200:2', 'light-photon:1:3', 'light-ray:30:40:900:600:4']) await L((sc, id) => sc.lightKit.replayNet(id, 0, 0), id);
    const r = await L((sc) => { const k = sc.lightKit, W = sc.scale.width; return [!!k.stunts.npc.air, k.loose.bombs[0].x === W - 300, k.loose.photons.length, k.loose.rails[0].x1 === W - 30]; }); check('the peer shows them, mirrored', r[0] && r[1] && r[2] === 3 && r[3], r);
    await L((sc) => sc.lightKit.replayNet('light-land:120:1:5', 0, 0)); await step(40); check('and none of it hurts by itself', await L((sc) => sc.player.hp) === h && await L((sc) => !sc.lightKit.stunts.npc.air));
  },
};

for (const [name, run] of Object.entries(PARTS)) {
  if (PART !== 'all' && PART !== name) continue;
  const t0 = Date.now();
  console.log(`\n[${name}]`);
  await run();
  console.log(`  (${Math.round((Date.now() - t0) / 1000)}s)`);
}
console.log(`\n${results.filter((r) => r.ok).length}/${results.length} passed, ${errors.length} page error(s)`);
await page.close();
if (process.env.CHROME) await browser.close(); else await browser.disconnect();
process.exit(results.every((r) => r.ok) && errors.length === 0 ? 0 : 1);
