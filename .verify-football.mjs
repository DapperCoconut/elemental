// Headless check of football in the real game. Parts are independent: run them side by side, as separate processes.
// Restart the dev server after editing src/football: a hot-reloaded module is a second copy, and this script would hold the wrong one.
//   URL=http://localhost:5173 CHROME=... LD_LIBRARY_PATH=... node .verify-football.mjs <lobby|look|ball|sweep|bots|person|shootout|mvp|sync|exits|pause> [arg] [screenshot-dir]
//   lobby 1a: one person only, 2: two people only   ball: what a handful of kits do to it   sweep <k/6>: every element presses everything   sweep a,b: just those   person <element:n>: n matches played with real keys   bots <n>: n whole matches between regulars
import puppeteer from './node_modules/puppeteer-core/lib/puppeteer/puppeteer-core.js';
const [PART = 'lobby', ARG = '1', SHOTS = null] = process.argv.slice(2);
const browser = await puppeteer.launch({ executablePath: process.env.CHROME, args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'], defaultViewport: { width: 1200, height: 800 } });
let bad = 0; const seen = new Set();
const err = (s) => { bad++; const k = s.slice(0, 160); if (!seen.has(k)) { seen.add(k); console.log('  ✗', s.slice(0, 900)); } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const check = (name, ok, d = '') => { if (!ok) bad++; console.log(ok ? '  ✓' : '  ✗', `[${PART} ${ARG}]`, name, d === '' ? '' : JSON.stringify(d)); };
async function client(name, el) {
  const page = await (await browser.createBrowserContext()).newPage();
  page.on('pageerror', (e) => err(`${name}: ${e.message}\n${(e.stack || '').split('\n').slice(1, 6).join('\n')}`));
  page.on('console', (m) => { if (m.type() === 'error' && !/404|Failed to load|WebSocket|ERR_/.test(m.text())) err(`${name}: ${m.text()}`); });
  await page.evaluateOnNewDocument(() => { const f = window.fetch.bind(window); window.fetch = (u, ...a) => (String(u?.url ?? u).includes('peerjs.com') ? Promise.reject(new Error('offline')) : f(u, ...a)); });
  await page.goto(process.env.URL ?? 'http://localhost:5173', { waitUntil: 'load', timeout: 90000 });
  await page.waitForFunction(() => window.game && window.game.loop.frame > 5, { timeout: 90000 });
  const ev = (f, ...a) => page.evaluate(f, ...a);
  await ev(async (n, el) => {
    const im = (p) => import(/* @vite-ignore */ p);
    window.PD = await im('/src/data/PlayerData.ts'); window.HS = await im('/src/hub/HubSave.ts'); window.Hub = (await im('/src/hub/HubNet.ts')).Hub; window.MAP = await im('/src/hub/HubMap.ts');
    window.Calls = (await im('/src/hub/HubCalls.ts')).Calls; window.LOBBY = await im('/src/football/BallLobby.ts'); window.GAME = (await im('/src/football/BallLobby.ts')).Football;
    HS.setHubName(n); PD.unlockElement(el); HS.setHubElement(el);
    window.game.loop.sleep(); window.__t = performance.now();
  }, name, el);
  const c = { page, ev };
  c.step = (n, draw = false, ms = 16) => ev((n, draw, ms) => { const g = window.game; g.loop.callback = (draw ? g.step : g.headlessStep).bind(g); for (let i = 0; i < n; i++) { window.__t += ms; g.loop.step(window.__t); } }, n, draw, ms);
  c.shot = async (n) => { if (SHOTS) { await c.step(2, true); await page.screenshot({ path: `${SHOTS}/${n}.png` }); } };
  c.stop = () => ev(() => { for (const s of window.game.scene.getScenes(true)) window.game.scene.stop(s.sys.settings.key); });
  /** Straight onto the pitch. `slots`: who sits where; without it, me in seat 1 and regulars in the rest. */
  c.match = async (slots, id) => {
    await c.stop(); await c.step(2);
    await ev((el) => HS.setHubElement(el), el); // The Hub puts back an element this bare save has not earned.
    await ev((slots, id, el) => { const T = window.game.scene.getScene('TitleScene'), els = ['earth', 'fire', 'air', 'ice', 'light', 'water'], me = { who: Hub.uid, bot: false, name: 'You', el, skin: null, mastered: false };
      LOBBY.startBall(T, id ?? `${Hub.uid}-x`, slots ?? els.map((e, i) => (i === 1 ? me : { who: `bot-${i}`, bot: true, name: ['Pip', 'You', 'Juno', 'Wick', 'Sable', 'Bram'][i], el: e, skin: null, mastered: false }))); }, slots, id, el);
    await c.step(4);
    await ev(() => { window.A = window.game.scene.getScene('ArenaScene'); window.B = A.hubKit.ball; });
  };
  /** Into play, the bots stood aside, me at x, y and the ball beside me. */
  c.alone = (x = 500, y = 434, bx = 600, by = 434) => ev((x, y, bx, by) => { B.bots.update = () => {}; B.men.forEach((m, i) => { if (!m.mine) { m.x = 130 + i * 20; m.y = 200; m.vx = m.vy = 0; } }); B.w.stage = 'play'; B.w.at = 0; B.place(B.me, x, y); Object.assign(B.w.ball, { x: bx, y: by, vx: 0, vy: 0, held: 0, spin: 0 }); B.laid(); }, x, y, bx, by);
  c.ball = () => ev(() => ({ x: Math.round(B.w.ball.x), y: Math.round(B.w.ball.y), v: Math.round(Math.hypot(B.w.ball.vx, B.w.ball.vy)), slow: +B.w.ball.slow.toFixed(2), held: Math.round(B.w.ball.held) }));
  c.key = (k, down = true) => ev((k, down) => { window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { keyCode: k, which: k, bubbles: true })); }, k, down);
  c.tap = async (k) => { await c.key(k); await c.step(2); await c.key(k, false); await c.step(1); };
  c.aim = (x, y, down = false, right = false) => ev((x, y, down, right) => { const p = A.input.activePointer; p.worldX = x; p.worldY = y; Object.defineProperty(p, 'worldX', { value: x, writable: true, configurable: true }); p.updateWorldPoint = () => p; p.buttons = (down ? 1 : 0) | (right ? 2 : 0); p.isDown = p.buttons > 0; const was = p.isDown0; p.primaryDown = down; p.button = right ? 2 : 0; if (!!was !== p.isDown) { p.isDown0 = p.isDown; A.input.emit(p.isDown ? 'pointerdown' : 'pointerup', p); } }, x, y, down, right);
  return c;
}

if (PART === 'look') {
  const c = await client('Tester', 'fire'); await c.match(); await c.step(30); await c.shot('kickoff');
  await c.step(170); for (let i = 0; i < 4; i++) { await c.step(120); await c.shot(`play-${i}`); }
  await c.ev(() => { B.w.stage = 'play'; Object.assign(B.w.ball, { x: 1030, y: 440, vx: 700, vy: 0, held: 0 }); B.sim.mark(1); }); await c.step(14); await c.shot('goal'); await c.step(30); await c.shot('goal2');
  check('drawn', true, await c.ev(() => ({ stage: B.w.stage, score: B.w.score })));
}
if (PART === 'ball') {
  // element, key, where I stand from the ball, what is expected of it
  const T = [['fire', 'click', 'away'], ['water', 'click', 'away'], ['air', 'click', 'away'], ['earth', 'click', 'away'], ['metal', 'click', 'away'], ['ice', 'click', 'away'], ['light', 'click', 'away'], ['gunpowder', 'click', 'away'], ['fire', 'Q', 'away'], ['gravity', 'E', 'moves'], ['magnet', 'R', 'moves'], ['bind', 'E', 'moves'], ['leather', 'E', 'moves'], ['snow', 'click', 'slow'], ['electricity', 'click', 'moves'], ['radiation', 'click', 'moves'], ['slime', 'click', 'moves']];
  const [k, n] = ARG.includes('/') ? ARG.split('/').map(Number) : [1, 1], KEY = { E: 69, R: 82, F: 70, Q: 81 };
  for (const [el, key, want] of T.filter((_, i) => i % n === k - 1)) {
    const c = await client('Tester', el); await c.match(); await c.step(10); await c.alone(515, 434, 600, 434); await c.step(3);
    await c.ev(() => { A.player.ultCharge = 999; window.log = { slow: 1, held: 0, v: 0, hits: [] }; const s = B.struck.bind(B); B.struck = (n, o) => { log.hits.push([Math.round(n * 10) / 10, o?.sourceX !== undefined ? 1 : 0, o?.dot || o?.fireDot ? 1 : 0]); s(n, o); }; const u = B.update.bind(B); B.update = (t, d) => { u(t, d); const b = B.w.ball; log.slow = Math.min(log.slow, b.slow); log.held = Math.max(log.held, b.held); log.v = Math.max(log.v, Math.hypot(b.vx, b.vy)); }; });
    await c.aim(600, 434); await c.step(2);
    if (key === 'click') for (let i = 0; i < (el === 'radiation' ? 3 : 1); i++) { if (i) { await c.step(42); await c.ev(() => A.player.clearAllCooldowns()); } await c.aim(600, 434, true); await c.step(12); await c.aim(600, 434); } else { await c.key(KEY[key]); await c.step(10); await c.key(KEY[key], false); await c.step(2); await c.aim(600, 434, true); await c.step(6); await c.aim(600, 434); }
    await c.step(key === 'Q' ? 220 : 90); const b = await c.ball(), l = await c.ev(() => ({ ...log, slow: +log.slow.toFixed(2), held: Math.round(log.held), v: Math.round(log.v), hits: log.hits.slice(0, 8) }));
    check(`${el} ${key}: ${want}`, want === 'away' ? b.x > 640 : want === 'slow' ? l.slow < 0.95 : Math.hypot(b.x - 600, b.y - 434) > 15 || l.held > 0, { at: [b.x, b.y], ...l }); await c.shot(`ball-${el}-${key}`); await c.page.close();
  }
}
const KEYS = { E: 69, R: 82, F: 70, Q: 81 }, wait = async (c, f, n = 200, ms = 33) => { for (let i = 0; i < n; i++) { if (await c.ev(f)) return true; await c.step(4, false, ms); } return false; };
/** In the Hub, whose lobby runs on a real clock. */
const hub = async (c, at) => { await c.stop(); await c.step(2); await c.ev(() => window.game.scene.start('HubScene', {})); for (let i = 0; i < 8; i++) { await sleep(60); await c.step(3); } await c.ev((at) => { window.H = window.game.scene.getScene('HubScene'); window.U = window.game.scene.getScene('HubUiScene'); if (at) Object.assign(H.me, at); }, at); await c.step(40); };
/** The script as the wire between two of them. */
const wire = async (a, b) => { const ua = await a.ev(() => Hub.uid), ub = await b.ev(() => Hub.uid);
  for (const [x, u, n] of [[a, ub, 'Bea'], [b, ua, 'Ann']]) await x.ev((u, n) => { window.out = []; Hub.sendTo = (to, m) => { out.push([to, JSON.parse(JSON.stringify(m))]); }; Hub.others.set(u, { uid: u, card: { ...Hub.cardOf(Hub.uid), name: n }, pos: { z: 'hub', x: 2100, y: 760, f: 0, m: false }, at: Infinity, seen: Infinity }); }, u, n);
  const w = { ua, ub, bytes: 0, pass: async () => { for (const [x, y, from, to] of [[a, b, ua, ub], [b, a, ub, ua]]) { const m = await x.ev(() => out.splice(0)); w.bytes += JSON.stringify(m).length; await y.ev((from, to, m) => { for (const [t, d] of m) if (t === to) for (const l of [...Hub.listeners]) l.onDirect?.(from, d); }, from, to, m); } },
    live: async (n) => { for (let i = 0; i < n; i++) { await Promise.all([a.step(3, false, 33), b.step(3, false, 33)]); await w.pass(); } }, real: async (ms) => { const t = Date.now(); while (Date.now() - t < ms) { await Promise.all([a.step(1), b.step(1)]); await w.pass(); await sleep(40); } } };
  return w; };

if (PART === 'lobby') {
  const FIELD = { x: 2170, y: 740 };
  if (ARG !== '2') {
    const c = await client('Tester', 'fire'); await hub(c, FIELD); await c.shot('hub-pitch'); await c.ev(() => { H.me.y = 860; }); await c.step(60); await c.shot('hub-pitch-low'); await c.ev(() => { H.me.x = 1700; H.me.y = 640; }); await c.step(60); await c.shot('hub-road');
    await c.ev((f) => Object.assign(H.me, f), FIELD); await c.step(50); check('E is offered', (await c.ev(() => U.prompt.text)).includes('Play football'), await c.ev(() => U.prompt.text));
    await c.tap(69); await c.step(10); check('in, with five regulars', await c.ev(() => GAME.seat === 1 && GAME.state.seats.filter((s) => s.bot).length === 5 && U.isOpen), await c.ev(() => GAME.state?.seats.map((s) => `${s.name} ${s.el}`))); await c.shot('lobby');
    await c.ev(() => U.pickFor(4, GAME.state.seats[4].name)); await c.step(6); await c.shot('lobby-pick'); await c.ev(() => { const P = window.game.scene.getScene('HubPickScene'), { onPick } = P.d; P.close(); onPick('gravity'); }); await c.step(8);
    check('a regular plays what was asked', await c.ev(() => GAME.state.seats[4].el === 'gravity' && GAME.state.seats[4].asked && U.isOpen)); await c.shot('lobby-asked');
    await c.ev(() => GAME.side()); check('swapped sides', await c.ev(() => GAME.seat >= 3), await c.ev(() => GAME.seat));
    await c.ev(() => { U.closePanel(); H.me.y = 1000; }); await c.step(5); await sleep(500); check('walking off gives the place up', await c.ev(() => GAME.state === null));
    await c.ev((f) => Object.assign(H.me, f), FIELD); await c.step(20); await c.tap(69); await c.ev(() => { GAME.pick(3, 'time'); GAME.pick(3, 'light'); GAME.ready(); }); const t = Date.now(); while (Date.now() - t < 6000 && !(await c.ev(() => window.game.scene.isActive('ArenaScene')))) { await c.step(2); await sleep(50); }
    await c.step(10); check('the match begins, as picked', await c.ev(() => { const A = window.game.scene.getScene('ArenaScene'); return A.hubKit?.ball?.men[3].slot.el === 'light' && !window.game.scene.isActive('HubUiScene'); }), await c.ev(() => window.game.scene.getScenes(true).map((s) => s.scene.key)));
    const n = await c.ev(() => { window.A = window.game.scene.getScene('ArenaScene'); window.B = A.hubKit.ball; return Hub.listeners.size; });
    await c.ev(() => B.leave()); await c.step(10); for (let i = 0; i < 6; i++) { await sleep(60); await c.step(3); } check('and back to the pitch', await c.ev(() => window.game.scene.isActive('HubScene') && !window.game.scene.isActive('ArenaScene'))); void n;
    // A match somebody else has on.
    await c.ev(() => { window.H = window.game.scene.getScene('HubScene'); Object.assign(H.me, { x: 2170, y: 800 }); Hub.others.set('zz', { uid: 'zz', card: Hub.cardOf(Hub.uid), pos: { z: 'ball', x: 500, y: 400, f: 0, m: false, b: { id: 'zz-1', s: [2, 1], t: 143, x: 640, y: 380, p: [200, 434, 500, 340, 610, 400, 1000, 434, 700, 500, 800, 330], e: ['fire', 'ice', 'light', 'gravity', 'water', 'earth'] } }, at: Infinity, seen: Infinity }); }); await c.step(60); await c.shot('hub-live');
    check('a match shows on the grass', await c.ev(() => H.pitch.match?.id === 'zz-1' && H.pitch.text[1].text === '2:23'), await c.ev(() => H.pitch.text.map((t) => t.text)));
    await c.page.close();
  }
  if (ARG !== '1a') {
    const a = await client('Ann', 'fire'), b = await client('Bea', 'ice'); await hub(a, FIELD); await hub(b, FIELD); const w = await wire(a, b), seats = (c) => c.ev(() => JSON.stringify([GAME.state?.owner, GAME.state?.seats]));
    await a.ev(() => GAME.join()); await w.real(300); check('she sees his lobby', await b.ev((ua) => GAME.state?.owner === ua && GAME.seat < 0, w.ua)); await b.step(3); check('and is offered a place', (await b.ev(() => U.prompt.text)).includes('Join'), await b.ev(() => U.prompt.text));
    await b.ev(() => { GAME.join(); U.openFootball(); }); await w.real(400); check('on the other side', await b.ev(() => GAME.seat >= 3), await b.ev(() => GAME.seat)); check('both see the same', (await seats(a)) === (await seats(b)));
    await b.ev(() => { const i = GAME.state.seats.findIndex((s) => s.bot); GAME.pick(i, 'magma'); GAME.pick(0, 'nonsense'); GAME.side(); HS.setHubElement('water'); GAME.me(); }); await w.real(400); check('her asks count for both', (await seats(a)) === (await seats(b)) && await a.ev((ub) => GAME.state.seats.some((s) => s.bot && s.el === 'magma') && GAME.state.seats.findIndex((s) => s.who === ub) < 3 && GAME.state.seats.find((s) => s.who === ub).el === 'water', w.ub), [await a.ev(() => GAME.state.seats.map((s) => [s.who, s.el].join())), (await seats(a)) === (await seats(b))]);
    await a.ev(() => GAME.leave()); await w.real(400); check('he goes, she keeps it', await b.ev(() => GAME.mine && GAME.people === 1) && await a.ev(() => GAME.seat < 0 && !!GAME.state));
    await a.ev(() => GAME.join()); await w.real(400); check('and he can come back', await a.ev(() => GAME.seat >= 0));  await b.shot('lobby-two'); await w.real(1500);
    // Two begun in the same breath.
    await a.ev(() => { GAME.leave(); GAME.state = null; }); await w.real(200); await b.ev(() => GAME.leave()); await w.real(200); await a.ev(() => { GAME.state = null; GAME.join(); }); await b.ev(() => { GAME.state = null; GAME.join(); }); await w.real(900); check('two at once become one', (await seats(a)) === (await seats(b)) && await a.ev(() => GAME.people === 2), await a.ev(() => GAME.people));
    await a.ev(() => GAME.ready()); await b.ev(() => GAME.ready()); await w.real(4500); const id = (c) => c.ev(() => window.game.scene.getScene('ArenaScene').hubKit?.ball?.hub.id); const [x, y] = [await id(a), await id(b)]; check('both in the same match', !!x && x === y, [x, y]);
  }
}

if (PART === 'sweep') {
  const [k, n] = ARG.includes('/') ? ARG.split('/').map(Number) : [1, 1], c = await client('Tester', 'fire'), only = ARG.includes('/') ? null : ARG.split(',');
  const all = only ?? (await c.ev(async () => { const R = await import('/src/data/ElementRoster.ts'); return Object.keys(R.ELEMENT_DATA_MAP ?? {}).length ? Object.keys(R.ELEMENT_DATA_MAP) : R.allSelectableElements().map((e) => e.id); })).filter((_, i) => i % n === k - 1);
  for (const el of all) {
    const was = bad;
    await c.ev((el) => { PD.unlockElement(el); HS.setHubElement(el); }, el);
    await c.stop(); await c.step(2);
    await c.ev((el) => { const T = window.game.scene.getScene('TitleScene'), els = ['earth', el, 'air', 'ice', 'light', 'water']; HS.setHubElement(el); LOBBY.startBall(T, `${Hub.uid}-s`, els.map((e, i) => ({ who: i === 1 ? Hub.uid : `bot-${i}`, bot: i !== 1, name: 'Pip', el: e, skin: null, mastered: false }))); }, el);
    await c.step(6); await c.ev(() => { window.A = window.game.scene.getScene('ArenaScene'); window.B = A.hubKit.ball; }); await c.alone(480, 434, 600, 434);
    await c.ev(() => { window.log = { far: 0, slow: 1, held: 0, hits: 0, kick: 0, dead: 0 }; const kk = B.push.bind(B); B.push = (x, y, mx = 0, my = 0) => { log.kick = Math.max(log.kick, Math.round(Math.hypot(x, y) + Math.hypot(mx, my) * 10)); kk(x, y, mx, my); }; const s = B.struck.bind(B); B.struck = (n, o) => { log.hits++; s(n, o); }; const u = B.update.bind(B); B.update = (t, d) => { u(t, d); const b = B.w.ball; log.far = Math.max(log.far, Math.hypot(b.x - 600, b.y - 434)); log.slow = Math.min(log.slow, b.slow); log.held = Math.max(log.held, b.held); if (A.gameEnded || A.player.hp <= 0 || !A.player.active) log.dead++; if (Math.hypot(b.vx, b.vy) < 5 && Math.hypot(b.x - A.player.x, b.y - A.player.y) > 190) Object.assign(b, { x: A.player.x < 900 ? A.player.x + 110 : A.player.x - 110, y: A.player.y }); if (B.w.stage !== 'play') { B.w.stage = 'play'; Object.assign(b, { x: 600, y: 434, vx: 0, vy: 0 }); } B.w.left = 200000; B.w.score = [0, 0]; }; });
    // Immortality makes its champion first.
    if (el === 'immortality') await c.step(620, false, 33);
    const at = () => c.ev(() => [B.w.ball.x, B.w.ball.y]);
    for (let r = 0; r < 2; r++) for (const key of ['click', 'E', 'R', 'F', 'Q', 'right', 'SPACE', 'click']) { await c.ev(() => { A.player.ultCharge = 9999; }); const [x, y] = await at(); await c.aim(x, y); if (key === 'click' || key === 'right') { await c.aim(x, y, key === 'click', key === 'right'); await c.step(8, false, 33); await c.aim(x, y); await c.step(4, false, 33); } else { const q = key === 'SPACE' ? 32 : KEYS[key]; await c.key(q); await c.step(6, false, 33); await c.key(q, false); await c.step(8, false, 33); } }
    // Gravity and Cloth do not walk, and Code is still in its editor.
    // Enough for the longest form or field to wear off, then a walk.
    await c.step(200, false, 33); let went = 0; for (let t = 0; t < 4 && went < 40; t++) { const x0 = await c.ev(() => { B.place(B.me, 500, 300); Object.assign(B.w.ball, { x: 800, y: 600, vx: 0, vy: 0 }); return A.player.x; }); await c.key(68); await c.step(20, false, 33); await c.key(68, false); went = Math.max(went, (await c.ev(() => A.player.x)) - x0); if (went < 40) await c.step(90, false, 33); }
    const l = await c.ev(() => ({ ...log, far: Math.round(log.far), slow: +log.slow.toFixed(2), held: Math.round(log.held), hp: Math.round(A.player.hp) })); check(el, l.kick > 40 && !l.dead && (went >= 40 || ['gravity', 'cloth', 'code'].includes(el)) && bad === was, { ...l, went: Math.round(went) });
    if (SHOTS && only) await c.shot(`sweep-${el}`);
  }
}

if (PART === 'bots') {
  const c = await client('Tester', 'fire'), n = +ARG || 1, pool = ['fire', 'ice', 'gravity', 'light', 'water', 'earth', 'air', 'magma', 'snow', 'metal', 'bind', 'void'];
  for (let g = 0; g < n; g++) {
    await c.match(Array.from({ length: 6 }, (_, i) => ({ who: `bot-${i}`, bot: true, name: ['Pip', 'Moss', 'Juno', 'Wick', 'Sable', 'Bram'][i], el: pool[(g * 5 + i * 7) % pool.length], skin: null, mastered: false })), await c.ev(() => `${Hub.uid}-b`));
    let steps = 0; while (steps < 700 && !(await c.ev(() => B.w.stage === 'over'))) { await c.step(20, false, 33); steps++; }
    check('a whole match', await c.ev(() => B.w.stage === 'over' && B.w.winner !== null), await c.ev(() => ({ score: B.w.score, left: Math.round(B.w.left / 1000), shootout: B.w.shoot?.goals ?? null, mvp: B.w.mvp }))); if (!g) await c.shot('bots-table');
  }
}

if (PART === 'shootout') {
  for (const lose of [false, true]) {
    const c = await client('Tester', 'fire'); await c.match(); await c.step(10); await wait(c, () => B.w.stage === 'play');
    await c.ev(() => { B.w.score = [1, 1]; B.w.left = 1; }); await wait(c, () => B.w.stage === 'shoot'); check('a tie goes to a shootout, with me for my side', await c.ev(() => B.w.shoot.who[0] === 1), await c.ev(() => B.w.shoot));
    for (let turn = 0; turn < 8 && !(await c.ev(() => B.w.stage === 'over')); turn++) {
      if (!(await wait(c, () => (B.myTurn && B.w.shoot.st === 'aim') || B.w.stage === 'over', 400))) break;
      if (await c.ev(() => B.w.stage === 'over')) break;
      if (lose) { await c.ev(() => { B.w.left = 1; }); await c.step(30, false, 33); continue; }
      if (turn === 0) await c.shot('shootout');
      const g0 = await c.ev(() => B.w.shoot.goals[0]);
      for (const key of ['click', 'E', 'R', 'F', 'Q']) { if (!(await c.ev(() => B.myTurn))) break; const [x, y] = await c.ev(() => { const b = B.w.ball, gy = B.w.shoot.ky > 434 ? 372 : 496, a = Math.atan2(gy - b.y, 1100 - b.x); if (b.x < 900) B.place(B.me, b.x - Math.cos(a) * 80, b.y - Math.sin(a) * 80); return [b.x + Math.cos(a) * 40, b.y + Math.sin(a) * 40]; }); await c.aim(x, y); if (key === 'click') { await c.aim(x, y, true); await c.step(4, false, 33); await c.aim(x, y); } else { await c.key(KEYS[key]); await c.step(4, false, 33); await c.key(KEYS[key], false); } await c.step(50, false, 33);
        if (turn === 0 && key === 'click') { await c.shot('shootout-1'); const n0 = await c.ev(() => { window.casts = 0; A.player.on('cast', () => { window.casts++; }); return 0; }); void n0; if (await c.ev(() => B.myTurn)) { await c.aim(700, 434, true); await c.step(30, false, 33); await c.aim(700, 434); check('a second click does nothing', (await c.ev(() => window.casts)) === 0); } } }
      console.log('   turn', turn, 'goals', await c.ev((g0) => B.w.shoot.goals[0] - g0, g0));
    }
    await wait(c, () => B.w.stage === 'over', 500); check(lose ? 'missing everything loses' : 'it ends', await c.ev((l) => B.w.stage === 'over' && (!l || B.w.winner === 1), lose), await c.ev(() => ({ goals: B.w.shoot.goals, round: B.w.shoot.round, winner: B.w.winner }))); await c.shot(lose ? 'shootout-lost' : 'shootout-over'); await c.page.close();
  }
}

if (PART === 'person') {
  // Somebody who plays sensibly with real keys: gets behind the ball, aims through it at the open side of the goal, and uses what is ready.
  const [el, n] = ARG.split(':'), c = await client('Tester', el); let won = 0, mvp = 0; const all = [];
  for (let g = 0; g < (+n || 2); g++) {
    await c.match();
    await c.ev(() => { window.tick = 0; const u = B.update.bind(B), press = (k, d) => { const on = window.down ??= {}; if (!!on[k] === d) return; on[k] = d; window.dispatchEvent(new KeyboardEvent(d ? 'keydown' : 'keyup', { keyCode: k, which: k, bubbles: true })); }, p = A.input.activePointer; p.updateWorldPoint = () => p;
      B.update = (t, d) => { u(t, d); if (tick++ % 5) return; const w = B.w, b = w.ball, me = A.player, live = w.stage === 'play' || B.myTurn; const gy = w.shoot ? (w.shoot.ky > 434 ? 372 : 496) : (B.men[3].y > 434 ? 380 : 488), a = Math.atan2(gy - b.y, 1100 - b.x);
        // Behind it, going round rather than through.
        const lead = 0.22, bx = b.x + b.vx * lead, by = b.y + b.vy * lead; let tx = bx - Math.cos(a) * 62, ty = by - Math.sin(a) * 62; if (me.x > bx - 20) { tx = bx - 80; ty = by + (me.y > by ? 70 : -70); }
        press(68, live && tx - me.x > 12); press(65, live && me.x - tx > 12); press(83, live && ty - me.y > 12); press(87, live && me.y - ty > 12);
        const near = Math.hypot(b.x - me.x, b.y - me.y), behind = me.x < b.x - 14, hit = live && near < 260 && behind;
        const ax = b.x + Math.cos(a) * 20, ay = b.y + Math.sin(a) * 20 + b.vy * 0.1; Object.defineProperty(p, 'worldX', { value: ax, writable: true, configurable: true }); Object.defineProperty(p, 'worldY', { value: ay, writable: true, configurable: true });
        p.buttons = hit ? 1 : 0; p.isDown = p.primaryDown = hit; const k = [69, 82, 70, 81][(tick / 5 / 6 | 0) % 4]; for (const q of [69, 82, 70, 81]) press(q, hit && near < 170 && q === k && (tick / 5 | 0) % 6 < 2); }; });
    let i = 0; while (i++ < 700 && !(await c.ev(() => B.w.stage === 'over'))) await c.step(40, false, 16);
    const r = await c.ev(() => ({ score: B.w.score.join('-'), so: B.w.shoot?.goals.join('-'), won: B.result?.won, mvp: B.w.mvp, me: B.w.tally[1] })); all.push(r); if (r.won) won++; if (r.won && r.mvp === 1) mvp++; console.log('  ', el, JSON.stringify(r)); await c.ev(() => { window.down = {}; });
  }
  check('played to the end', all.every((r) => r.won !== undefined), { el, won, mvp, of: all.length });
}

if (PART === 'mvp') {
  const c = await client('Tester', 'fire'), have = () => c.ev(async () => [PD.getElementShards('adrenaline'), Object.values((await import('/src/potions/PotionSave.ts')).crates?.() ?? {}).reduce((a, b) => a + b, 0), JSON.stringify(Object.entries(localStorage).filter(([k]) => /crate|potion/i.test(k))).length]);
  const end = async (team, mine) => { await c.match(); await c.step(5); await c.ev((team, mine) => { B.bots.update = () => {}; B.men.forEach((m, i) => { if (!m.mine) { m.x = 150 + i * 20; m.y = 190; } }); B.w.stage = 'play'; B.w.score = team ? [0, 2] : [2, 0]; B.w.tally[1].g = mine; B.w.tally[2].g = 1; Object.assign(B.w.ball, { x: team ? 130 : 1070, y: 434, vx: team ? -600 : 600, vy: 0 }); }, team, mine); await wait(c, () => B.w.stage === 'over', 200); };
  const a = await have(); await end(0, 3); const b = await have(), r = await c.ev(() => B.result); check('won as best: a shard and a crate', b[0] === a[0] + 1 && !!r.crate && r.won, { a, b, r }); await c.shot('table-mvp');
  await c.ev(() => B.over(0, 1)); check('and only once', (await have())[0] === b[0]);
  await c.tap(69); await c.step(60, false, 33); await c.key(69); await c.step(10, false, 33); await c.key(69, false); for (let i = 0; i < 8; i++) { await sleep(60); await c.step(3); } check('E goes back to the Hub', await c.ev(() => window.game.scene.isActive('HubScene') || window.game.scene.isPaused('HubScene'))); await c.shot('hub-after');
  await end(0, 0); const d = await have(); check('won, not best: no shard', d[0] === b[0] && await c.ev(() => B.result.won && !!B.result.crate), d);
  await end(1, 5); const e = await have(); check('lost: nothing', e[0] === d[0] && await c.ev(() => !B.result.won && !B.result.crate), await c.ev(() => B.result)); await c.shot('table-lost');
}

if (PART === 'sync' || PART === 'exits') {
  const a = await client('Ann', 'fire'), b = await client('Bea', 'ice'), w = await wire(a, b);
  const slots = [['earth', 'bot-1', true, 'Moss'], ['fire', w.ua, false, 'Ann'], ['air', 'bot-2', true, 'Juno'], ['light', 'bot-3', true, 'Wick'], ['ice', w.ub, false, 'Bea'], ['water', 'bot-4', true, 'Bram']].map(([el, who, bot, name]) => ({ el, who, bot, name, skin: null, mastered: false })), id = `${w.ua}-duo`;
  await a.match(slots, id); await b.match(slots, id); await w.live(40);
  check('one host, one stage', await a.ev(() => B.isHost && B.w.stage === 'play') && await b.ev(() => !B.isHost && B.w.stage === 'play'), [await a.ev(() => B.w.stage), await b.ev(() => B.w.stage)]);
  const still = (c) => c.ev(() => { B.bots.update = () => {}; B.men.forEach((m, i) => { if (m.slot.bot) { m.x = 130 + i * 20; m.y = 190; m.vx = m.vy = 0; } }); });
  if (PART === 'sync') {
    w.bytes = 0; await w.live(30); console.log('   bytes a second, both ways', Math.round(w.bytes / 3)); await b.shot('sync-guest');
    const gap = async () => { const [p, q] = [await a.ball(), await b.ball()]; return Math.round(Math.hypot(p.x - q.x, p.y - q.y)); }; let worst = 0; for (let i = 0; i < 20; i++) { await w.live(3); worst = Math.max(worst, await gap()); } check('the ball is in the same place', worst < 140, worst);
    await still(a); await a.ev(() => { B.place(B.me, 150, 640); B.w.stage = 'play'; Object.assign(B.w.ball, { x: 700, y: 434, vx: 0, vy: 0, held: 0, spin: 0 }); }); await w.live(12); await b.ev(() => { B.place(B.me, 800, 434); B.w.ball.vx = 0; }); await w.live(8);
    const q = await b.ball(); await b.aim(q.x, q.y, true); await w.live(5); await b.aim(q.x, q.y); await w.live(14); const r = await a.ball(); check('her shot moves his ball', r.x < q.x - 40, [q, r]); check('and they agree', (await gap()) < 60, await gap()); check('he is unhurt', await a.ev(() => A.player.hp === A.player.maxHp));
    const p = await a.ev(() => [Math.round(B.men[4].x), Math.round(B.men[4].y)]), p2 = await b.ev(() => [Math.round(A.player.x), Math.round(A.player.y)]); check('he sees where she is', Math.hypot(p[0] - p2[0], p[1] - p2[1]) < 40, [p, p2]);
    await a.ev(() => { Object.assign(B.w.ball, { x: 1070, y: 434, vx: 700, vy: 0, held: 0 }); }); await w.live(12); check('a goal for both', (await a.ev(() => B.w.score[0])) === 1 && (await b.ev(() => B.w.score[0])) === 1);
    await w.live(60); await a.ev(() => { B.w.score = [1, 1]; B.w.left = 1; B.w.stage = 'play'; }); await w.live(10); check('a shootout for both', await b.ev(() => B.w.stage === 'shoot' && B.w.shoot.who.join() === '1,4') && await a.ev(() => B.w.stage === 'shoot'), await b.ev(() => B.w.shoot));
    await a.ev(() => { B.w.left = 1; }); await w.live(80); let mine = false; for (let i = 0; i < 40 && !mine; i++) { mine = await b.ev(() => B.myTurn && B.w.shoot.st === 'aim'); if (!mine) await w.live(4); } check('her turn comes', mine, await b.ev(() => B.w.shoot));
    if (mine) { for (let i = 0; i < 6; i++) { const [x, y] = await b.ev(() => { if (B.w.ball.x < 900) B.place(B.me, B.w.ball.x - 80, B.w.ball.y); return [B.w.ball.x + 40, B.w.ball.y]; }); await b.aim(x, y); await b.aim(x, y, true); await w.live(3); await b.aim(x, y); for (const k of [69, 82, 70, 81]) { await b.key(k); await w.live(2); await b.key(k, false); await w.live(5); } } await b.shot('sync-shoot'); await a.ev(() => { if (B.w.shoot.turn === 1 && B.w.shoot.st === 'aim') Object.assign(B.w.ball, { x: 1075, y: B.w.shoot.ky > 434 ? 372 : 496, vx: 700, vy: 0, held: 0 }); }); await w.live(8); check('and what she scores counts with him', await a.ev(() => B.w.shoot.goals[1]) === await b.ev(() => B.w.shoot.goals[1]), await a.ev(() => B.w.shoot.goals)); }
    const over = async () => await a.ev(() => B.w.stage === 'over') && await b.ev(() => B.w.stage === 'over'); for (let i = 0; i < 200 && !(await over()); i++) { if (i % 10 === 0) await a.ev(() => { const s = B.w.shoot; if (s?.st === 'aim') { if (s.turn === 1) s.goals = [0, 1]; B.w.left = 1; } }); await w.live(5); } check('it ends the same way for both', await over() && (await a.ev(() => B.w.winner)) === (await b.ev(() => B.w.winner)), [await a.ev(() => [B.w.winner, B.w.mvp, B.result?.won]), await b.ev(() => [B.w.winner, B.w.mvp, B.result?.won])]);
  } else {
    await b.ev(() => B.leave()); await b.step(5); await a.ev((ub) => { for (const l of [...Hub.listeners]) l.onGone?.(ub); }, w.ub); await a.step(60, false, 33); check('a regular plays on for her', await a.ev(() => B.men[4].slot.bot && B.w.stage === 'play'));
    const x0 = await a.ev(() => [B.men[4].x, B.men[4].y]); await a.step(60, false, 33); check('and really plays', await a.ev((p) => Math.hypot(B.men[4].x - p[0], B.men[4].y - p[1]) > 10, x0)); check('she got nothing', await b.ev(() => PD.getElementShards('adrenaline') === 0));
    // Now the host goes.
    await a.match(slots, id); await b.match(slots, id); await w.live(60); await a.ev(() => { B.w.score = [2, 1]; }); await w.live(6); await b.ev((ua) => { for (const l of [...Hub.listeners]) l.onGone?.(ua); }, w.ua); const l0 = await b.ev(() => B.w.left); await b.step(90, false, 33);
    check('she keeps the match when he goes', await b.ev((l) => B.isHost && B.men[1].slot.bot && B.w.score.join() === '2,1' && B.w.left < l, l0), await b.ev(() => [B.isHost, B.w.score, B.w.stage])); 
    // ESC with nobody else left pauses; the pause menu's way out leads back.
    await b.ev(() => A.hubKit.ball.leave()); for (let i = 0; i < 8; i++) { await sleep(60); await b.step(3); } check('and can walk out', await b.ev(() => window.game.scene.isActive('HubScene')));
  }
}
if (PART === 'pause') {
  // Alone among regulars ESC really pauses, and the menu leads back to the pitch.
  const c = await client('Tester', 'fire'); await c.match(); await c.step(20); const click = async (x, y) => { await c.step(3, true); await c.page.mouse.move(x, y); await c.step(3, true); await c.page.mouse.down(); await c.step(3, true); await c.page.mouse.up(); await c.step(6, true); };
  await c.page.keyboard.press('Escape'); for (let i = 0; i < 8; i++) { await sleep(80); await c.step(3, true); } check('ESC pauses', await c.ev(() => window.game.scene.isActive('PauseMenuScene') && window.game.scene.isPaused('ArenaScene'))); await c.shot('pause');
  const [x, y] = await c.ev(() => { const t = window.game.scene.getScene('PauseMenuScene').children.list.flatMap((o) => (o.list ? o.list : [o])).find((o) => /HUB/.test(o.text ?? '')), m = t.getBounds(), k = window.innerWidth / 960; return [m.centerX * k, m.centerY * k]; }); await click(x, y); for (let i = 0; i < 10; i++) { await sleep(80); await c.step(3); }
  check('and its way out leads back', await c.ev(() => window.game.scene.isActive('HubScene') && !window.game.scene.isActive('ArenaScene')), [x, y, await c.ev(() => window.game.scene.getScenes(true).map((s) => s.scene.key))]);
}
if (PART !== 'x') { console.log(bad ? `${bad} problem(s)` : 'all good'); await browser.close(); process.exit(bad ? 1 : 0); }
