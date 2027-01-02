// Pressure's mastery. node .verify-pressure.mjs <base|dual|build|focus|bot|net|modes|look>, against the dev server on :5173. One page runs several: base,dual. Side by side, four at a time.
// Loading is most of a run. `serve` keeps a loaded page open on port 9333 until it is stopped; CDP=1 then runs parts in it. Start it again after changing src.
import puppeteer from 'puppeteer-core';
const parts = (process.argv[2] ?? 'base').split(','), out = process.env.OUT ?? '.';
const live = !!process.env.CDP, serve = parts[0] === 'serve';
const b = live ? await puppeteer.connect({ browserURL: 'http://127.0.0.1:9333', defaultViewport: null, protocolTimeout: 60000 }) : await puppeteer.launch({ executablePath: process.env.HOME + '/.cache/ms-playwright/chromium_headless_shell-1228/chrome-headless-shell-linux64/chrome-headless-shell', args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', ...(serve ? ['--remote-debugging-port=9333'] : [])], defaultViewport: parts[0] === 'look' ? { width: 1920, height: 1280 } : { width: 960, height: 640 }, protocolTimeout: 60000 });
const page = live ? (await b.pages()).pop() : await b.newPage(), errs = [], t0 = Date.now();
let bad = 0, part = 'load';
const ok = (name, pass, info) => { if (!pass) bad++; console.log(pass ? 'ok  ' : 'FAIL', `${part}: ${name}`, pass && !process.env.V ? '' : JSON.stringify(info) ?? ''); };
page.on('pageerror', (e) => errs.push(e.message + ' ' + (e.stack ?? '').split('\n').slice(1, 4).join(' < ')));
if (live) await page.setViewport(parts[0] === 'look' ? { width: 1920, height: 1280 } : { width: 960, height: 640 });
else {
await page.goto('http://localhost:5173', { waitUntil: 'domcontentloaded', timeout: 40000 });
await page.waitForFunction(() => window.game?.scene.getScenes(true).some((s) => s.scene.key === 'TitleScene'), { timeout: 50000 });
await page.evaluate(async () => {
  (await import('/src/data/CheatSave.ts')).createCheatSave(); (await import('/src/data/Cheats.ts')).setCheatMode?.(true);
  const g = window.game; g.loop.raf.stop(); g.loop.smoothStep = false; window.__t = g.loop.now;
  const t0 = window.__t, d0 = Date.now(); Date.now = () => d0 + (window.__t - t0);
  const sm = g.scene, r = sm.render.bind(sm); window.__draw = false; // Phaser drops this flag at the end of a render; without it a scene change queued in `update` never drains.
  sm.render = (x) => { if (window.__draw) r(x); else sm.isProcessing = false; };
  window.__proj = await import('/src/combat/Projectile.ts');
  window.step = (n) => { for (let i = 0; i < n; i++) { window.__draw = i === n - 1 && !window.__blind; window.__t += 16; g.loop.step(window.__t); } };
  window.go = (key, data) => { const a = sm.getScenes(true); for (const s of a.slice(1)) sm.stop(s.scene.key); a[0].scene.start(key, data); window.step(8); return sm.getScene(key); };
});
}
if (live) await page.evaluate(async () => { window.__proj ??= await import('/src/combat/Projectile.ts'); });
if (serve) { console.log('ready', ((Date.now() - t0) / 1000).toFixed(1)); await new Promise(() => {}); }
// A step: the arena `A`, the kit `K`, the player's side `S`. `run(n)` steps with both pinned; `took` is what the foe was dealt, before mitigation.
const DUEL = { elementId: 'pressure', enemyElementId: 'fire', difficulty: 3 }, FOE = { elementId: 'fire', enemyElementId: 'pressure', difficulty: 3 };
const at = (js, d = DUEL, a = null) => page.evaluate(({ js, d, a }) => new Function('d', 'arg', `
  const A = window.go('ArenaScene', d), K = A.pressureKit, me = A.player, foe = A.npc, S = K.sides.player, N = K.sides.npc, B = K.api.bounds, now = () => A.time.now;
  const ptr = A.input.activePointer; const put = (x, y) => { ptr.x = ptr.position.x = x; ptr.y = ptr.position.y = y; ptr.updateWorldPoint(A.cameras.main); return [ptr.worldX, ptr.worldY]; };
  const aim = (x, y) => { const [ax, ay] = put(0, 0), [bx, by] = put(1000, 1000); put((x - ax) / (bx - ax) * 1000, (y - ay) / (by - ay) * 1000); };
  for (const [o, name, was] of (window.__undo ?? []).reverse()) { if (was) Object.defineProperty(o, name, was); else delete o[name]; } window.__undo = []; // kits outlive the match, so a step takes back what the last one swapped
  for (const key of Object.keys(K)) if (typeof K[key] === 'function' && key in Object.getPrototypeOf(K)) delete K[key];
  const own = (name, value) => { window.__undo.push([K.api, name, Object.getOwnPropertyDescriptor(K.api, name)]); Object.defineProperty(K.api, name, { configurable: true, ...value }); };
  const gear = (who, slots) => { const h = K.api.hasUpgrade.bind(K.api); own('hasUpgrade', { value: (o, s) => (o === who ? slots.includes(s) : h(o, s)) }); };
  gear('player', []); gear('npc', []);
  const binds = { player: null, npc: null }; own('masteryBind', { value: (o) => binds[o] });
  const master = (who, on = true) => { own(who === 'player' ? 'masteryActive' : 'npcMasteryActive', { get: () => on }); binds[who] = on ? 'pressure-build' : null; };
  master('player', false); master('npc', false);
  const KEY = { e: A.eKey, r: A.rKey, f: A.fKey, q: A.qKey, c: A.masteryKey };
  const down = (...ks) => { for (const k of ks) { if (k === 'click') ptr.buttons = 1; else { KEY[k].isDown = true; KEY[k]._justDown = true; } } }, up = (...ks) => { for (const k of ks) { if (k === 'click') ptr.buttons = 0; else { KEY[k].isDown = false; KEY[k]._justDown = false; } } };
  up('click', 'e', 'r', 'f', 'q', 'c'); A.pointerInputLatched = false; // a button left down by the step before
  let took = []; const td = foe.takeDamage.bind(foe); foe.takeDamage = (n, o) => { took.push(n); return td(n, o); };
  const sum = () => took.reduce((x, y) => x + y, 0);
  const pin = { me: [200, 320], foe: [760, 560] };
  const run = (n, each) => { window.__blind = true; for (let i = 0; i < n; i++) { for (const [f, p] of [[me, pin.me], [foe, pin.foe]]) { if (p) f.body.reset(...p); f.hp = f.maxHp; } if (i === n - 1) window.__blind = false; window.step(1); if (each?.(i)) break; } };
  const lv = () => [S.holds.join('+'), ...['click', 'e', 'r'].map((k) => Math.round(S.charge[k])), Math.round(S.store)];
  const hit = (n, o = {}) => { const h = me.hp; me.takeDamage(n, { source: foe, sourceX: foe.x, sourceY: foe.y, ...o }); return Math.round(h - me.hp); };
  if (!d.bot) { foe.doAI = () => null; foe.body.setVelocity(0, 0); }
  aim(500, 320); run(20); took = []; ` + js)(d, a), { js, d, a }).catch((e) => { errs.push('step: ' + e.message.split('\n').slice(0, 4).join(' < ')); return null; });
const ALL = `['click', 'e', 'r', 'f', 'q']`;

const P = {
  async base() {
    const r = await at(`pin.foe = [250, 320]; down('click'); run(60); down('e'); run(60); const one = lv(); up('e'); up('click'); run(2); const after = [lv(), took.length]; run(40); down('c'); run(3); const no = S.buildUntil; up('c'); down('f'); run(60); const f = lv(); up('f'); run(2); const kept = Math.round(S.store); run(4); down('f'); run(4); up('f'); run(3); return { one, after, no, f, kept, vents: K.vents.length, store: S.store };`);
    ok('without the mastery: one key at a time, no Build', r && r.one[0] === 'click' && Math.abs(r.one[1] - 32) < 3 && r.after[0][0] === '' && r.after[1] === 1 && r.no === 0, r);
    ok('Release still banks on a hold and vents on a tap', r && r.f[0] === 'f' && r.kept > 3 && r.vents === 1 && r.store === 0, r);
  },
  async dual() {
    let r = await at(`master('player'); pin.foe = [250, 320]; down('click'); run(60); down('e'); run(60); const two = lv(); down('r'); run(20); const three = lv(); const walk = K.getPlayerSpeedMult(); up('e'); run(2); const one = [lv(), took.length, Math.round(took[0])]; up('click'); run(20); return { two, three, walk, one, n: took.length, left: lv() };`);
    ok('two keys charge side by side, a third does not', r && r.two[0] === 'click+e' && Math.abs(r.two[1] - 32) < 3 && Math.abs(r.two[2] - 16) < 3 && r.three[0] === 'click+e' && r.walk === 0.55, r);
    ok('each goes off on its own key, at its own pressure', r && r.one[0][0] === 'click' && r.one[0][1] > 30 && r.one[1] === 1 && Math.abs(r.one[2] - 17) < 2 && r.n === 2 && r.left[0] === '', r);
    r = await at(`master('player'); down('f'); run(30); down('r'); run(60); const both = lv(); up('f'); run(2); const banked = lv(); up('r'); run(2); const orbs = K.orbs.length; down('e', 'click'); run(20); foe; me.applyDisarm(500); run(3); return { both, banked, orbs, drop: lv() };`);
    ok('Release banks beside another key; a disarm empties both', r && r.both[0] === 'f+r' && r.both[4] > 5 && r.both[3] > 12 && r.banked[0] === 'r' && r.orbs === 1 && r.drop[0] === '', r);
  },
  async build() {
    let r = await at(`master('player'); down('c'); run(2); up('c'); const on = K.building('player'); const lost = [hit(10), hit(5, { dot: true }), hit(5, { trueDamage: true }), hit(4, { netApplied: true })]; const built = S.built; const self = hit(3, { selfInflicted: true }); const walk = K.getPlayerSpeedMult(), bar = K.getBarRatio('pressure-build'); down('e'); run(20); const blocked = lv(); run(110); const late = [K.building('player'), lv(), S.built]; const now2 = hit(10); up('e'); run(3); return { on, lost, built, self, walk, bar, blocked, late, now2, cd: K.getBarRatio('pressure-build'), again: K.tryBuild('player') };`);
    ok('every kind of hit is negated and banked at 2 a point; your own costs are not', r && r.on && r.lost.join() === '0,0,0,0' && r.built === 48 && r.self === 3 && r.walk === 0.5, r);
    ok('nothing starts while the fists are out; a key still held starts after, with all of it', r && r.blocked[0] === '' && !r.late[0] && r.late[1][0] === 'e' && r.late[1][2] >= 48 && r.late[2] === 0, r);
    ok('2 seconds, then hits land again; 14s cooldown', r && r.now2 > 0 && r.cd > 0.1 && r.cd < 0.2 && !r.again, r);
    r = await at(`master('player'); down('click'); run(60); const before = lv(); down('c'); run(2); up('c'); run(30); const during = lv(); up('click'); run(5); const waits = lv(); run(110); const fired = lv(); S.built = 60; S.store = 20; down('f'); run(5); up('f'); run(2); const tap = [S.built, K.vents.length]; run(3); K.vents = []; down('f'); run(20); const held = [S.built, Math.round(S.store)]; up('f'); run(2); S.built = 40; down('e'); run(2); down('r'); run(2); const split = [lv(), S.built]; return { before, during, waits, fired, tap, held, split };`);
    ok('a key already held waits, and goes off when the fists come down', r && Math.abs(r.before[1] - r.during[1]) < 2 && r.waits[0] === 'click' && r.fired[0] === '', r);
    ok('a tap of F vents without it, a hold takes it; only the first key gets it', r && r.tap[0] === 60 && r.tap[1] === 1 && r.held[0] === 0 && r.held[1] >= 60 && r.split[0][2] >= 40 && r.split[0][3] < 5, r);
    r = await at(`master('player'); run(1); K.tryBuild('player'); hit(500); const cap = S.built; gear('player', ['click']); S.gear = 30; run(130); down('click'); run(2); return { cap, c: S.charge.click, hp: me.hp === me.maxHp };`);
    ok('full at 100, and it cannot overfill a gauge', r && r.cap === 100 && r.c === 100 && r.hp, r);
  },
  async focus() {
    const r = await at(`master('player'); let has = ''; own('hasFocus', { value: (o, id) => o === 'player' && id === 'pressure-' + has }); has = 'jackhammer'; run(20); S.built = 40; down('click'); run(2); const jack = S.charge.click; up('click'); run(20); has = 'old-faithful'; S.built = 0; S.store = 10; run(1); S.store = 10; K.tryBuild('player'); hit(20); const geyser = [S.built, S.store]; run(135); S.buildAt = -1e9; S.built = 0; has = 'aftershock'; pin.foe = [260, 320]; K.tryBuild('player'); hit(50); took = []; run(135); return { jack, geyser, shock: took, built: S.built };`);
    ok('Jackhammer 50% more, Old Faithful banks half, Aftershock rings out', r && Math.abs(r.jack - 60) < 2 && r.geyser.join() === '40,30' && r.shock.length === 1 && Math.round(r.shock[0]) === 20 && r.built === 100, r);
  },
  async bot() {
    const r = await at(`gear('npc', ${ALL}); master('npc'); const seen = {}; let two = 0, both = 0, dealt = 0, tanked = 0, spent = 0; const mt = me.takeDamage.bind(me); me.takeDamage = (n, o) => { dealt += n; return mt(n, o); };
      for (const n of ['resolvePunch', 'resolveSlam', 'resolvePoint', 'resolveRelease', 'raiseFists', 'spendBuilt']) { const f = K[n].bind(K); K[n] = (...a) => { if (a[0] === 'npc') { if (n === 'spendBuilt') { if (N.built >= 1) spent++; } else seen[n] = (seen[n] ?? 0) + 1; } return f(...a); }; }
      window.__blind = true; for (let i = 0; i < 5200; i++) { me.hp = me.maxHp; foe.hp = foe.maxHp; if (i % 8 === 0) { const a = Math.atan2(foe.y - me.y, foe.x - me.x) + Math.sin(i * 0.01) * 1.6; me.body.setVelocity(Math.cos(a) * 120, Math.sin(a) * 120); } if (i % 45 === 0) { ptr.x = 0; const c = K.api.buildPlayerContext(foe.x, foe.y); me.castAbility(A.playerElement.abilities[0].id, c); } if (i % 1700 === 900) foe.ultCharge = 1e4; window.step(1); if (N.holds.length > 1) two++; if (N.holds.length > 2 || new Set(N.holds).size !== N.holds.length) both++; tanked = Math.max(tanked, N.built); } window.__blind = false; return { seen, two, both, dealt: Math.round(dealt), tanked, spent };`, { ...FOE, difficulty: 4, bot: 1 });
    ok('the bot holds two keys at once, never the same one twice', r && r.two > 300 && r.both === 0, r);
    ok('it Builds, takes hits in and spends them', r && r.seen.raiseFists >= 2 && r.tanked > 5 && r.spent >= 1, r);
    ok('and still fights with everything', r && r.seen.resolvePunch > 3 && r.seen.resolveSlam > 2 && r.seen.resolvePoint > 1 && r.dealt > 200, r);
  },
  async net() {
    const s = await at(`const out = []; own('isOnline', { get: () => true }); own('broadcast', { value: (id) => out.push(id) }); master('player'); run(1); K.tryBuild('player'); hit(20, { netApplied: true }); run(130); down('e'); run(2); down('click'); run(30); up('e'); run(2); up('click'); run(2); return { out };`);
    const o = s?.out ?? [];
    ok('the owner tells of the stance, what it holds, and each key by name', ['pressure-build', 'pressure-built:40', 'pressure-built:0', 'pressure-hold:e:40'].every((x) => o.includes(x)) && o.some((x) => /^pressure-lvl:4\d:e$/.test(x)) && o.some((x) => /^pressure-lvl:\d+:click$/.test(x)), o);
    const r = await at(`own('isOnline', { get: () => true }); own('broadcast', { value: () => {} }); master('npc'); foe.netGhost = true; pin.me = [300, 320]; pin.foe = [360, 320]; run(2); K.replayNet('pressure-build'); run(2); const up1 = K.building('npc'), eats = foe.pressureBuild; K.replayNet('pressure-built:60'); const b = N.built; run(130); K.replayNet('pressure-hold:e:60'); K.replayNet('pressure-hold:click:0'); K.replayNet('pressure-built:0'); run(10); const two = [...N.holds]; const lvl = N.charge.e; K.replayNet('pressure-lvl:70:e'); const left = [...N.holds], pend = N.pending; K.replayNet('pressure-drop:click'); return { up1, eats, b, two, lvl, left, pend, end: N.holds.length };`, FOE);
    ok('the other machine shows it and decides nothing', r && r.up1 && r.eats === null && r.b === 60 && r.two.join() === 'e,click' && r.lvl > 60 && r.left.join() === 'click' && r.pend === 70 && r.end === 0, r);
  },
  async modes() {
    const r = await at(`master('player'); run(1); const inv = K.api.isInvasion; const b = K.tryBuild('player'); const lost = hit(20); run(130); down('e', 'click'); run(30); return { inv, b, lost, lv: lv() };`, { ...DUEL, mode: 'invasion' });
    ok('it works in an invasion', r && r.inv && r.b && r.lost === 0 && r.lv[0] === 'click+e' && r.lv[1] > 40, r);
    const m = await page.evaluate(async () => { const { isCoopRelayId: c } = await import('/src/invasion/InvasionCoopKit.ts'); return [['pressure-build', 'pressure-built:4', 'pressure-hold:e:4', 'pressure-lvl:9:e'].every(c), ['pressure-bomb', 'pressure-punch', 'pressure-point', 'pressure-dagger'].some(c)]; });
    ok('a co-op ally is told, and no real cast id is caught', m[0] && !m[1], m);
  },
  async look() {
    const shot = async (name, js, d) => { const r = await at(js, d); await (await page.$('canvas')).screenshot({ path: `${out}/prs-${name}.png` }); if (r === null) ok(name, false); };
    const stage = `master('player'); pin.me = [400, 330]; pin.foe = [640, 330]; aim(640, 330);`;
    await shot('dual', `${stage} down('click'); run(200); down('e'); run(150);`);
    await shot('build', `${stage} K.tryBuild('player'); run(20); hit(14); run(30); hit(16); run(8);`);
    await shot('smoke', `${stage} S.built = 90; run(150);`);
    await shot('spend', `${stage} S.built = 90; run(60); down('click'); run(10);`);
  },
};
console.log('loaded', ((Date.now() - t0) / 1000).toFixed(1));
for (part of parts) { const from = Date.now(); await P[part](); ok(`no errors, ${((Date.now() - from) / 1000).toFixed(1)}s`, !errs.length, errs.splice(0)); }
if (live) await b.disconnect(); else await b.close();
process.exit(bad ? 1 : 0);
