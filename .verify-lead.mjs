// Lead's volley, guns, upgrades and mastery. node .verify-lead.mjs <click|guns|lacing|guide|market|parting|molten|pistols|bite|keys|bot|net|modes|look>, against the dev server on :5173. One page runs several: click,guns. Side by side, four at a time.
// Loading is most of a run. `serve` keeps a loaded page open on port 9333 until it is stopped; CDP=1 then runs parts in it. Start it again after changing src.
import puppeteer from 'puppeteer-core';
const parts = (process.argv[2] ?? 'click').split(','), out = process.env.OUT ?? '.';
const live = !!process.env.CDP, serve = parts[0] === 'serve', big = { width: 1920, height: 1280 }, small = { width: 960, height: 640 };
const b = live ? await puppeteer.connect({ browserURL: 'http://127.0.0.1:9333', defaultViewport: null, protocolTimeout: 60000 }) : await puppeteer.launch({ executablePath: process.env.HOME + '/.cache/ms-playwright/chromium_headless_shell-1228/chrome-headless-shell-linux64/chrome-headless-shell', args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', ...(serve ? ['--remote-debugging-port=9333'] : [])], defaultViewport: parts[0] === 'look' ? big : small, protocolTimeout: 60000 });
const page = live ? (await b.pages()).pop() : await b.newPage(), errs = [], t0 = Date.now();
let bad = 0, part = 'load';
const ok = (name, pass, info) => { if (!pass) bad++; console.log(pass ? 'ok  ' : 'FAIL', `${part}: ${name}`, pass && !process.env.V ? '' : JSON.stringify(info) ?? ''); };
page.on('pageerror', (e) => errs.push(e.message + ' ' + (e.stack ?? '').split('\n').slice(1, 4).join(' < ')));
if (live) await page.setViewport(parts[0] === 'look' ? big : small);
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
if (serve) { console.log('ready', ((Date.now() - t0) / 1000).toFixed(1)); await new Promise(() => {}); }
// A step: the arena `A`, the kit `K`, the player's side `S`. `run(n)` steps with both pinned and healed; `took` is what the foe was dealt, before mitigation.
const DUEL = { elementId: 'lead', enemyElementId: 'fire', difficulty: 3 }, FOE = { elementId: 'fire', enemyElementId: 'lead', difficulty: 3 };
const at = (js, d = DUEL, a = null) => page.evaluate(({ js, d, a }) => new Function('d', 'arg', `
  const A = window.go('ArenaScene', d), K = A.kits.get('lead'), me = A.player, foe = A.npc, S = K.sides.player, N = K.sides.npc, B = K.api.bounds, now = () => A.time.now;
  const ptr = A.input.activePointer; const put = (x, y) => { ptr.x = ptr.position.x = x; ptr.y = ptr.position.y = y; ptr.updateWorldPoint(A.cameras.main); return [ptr.worldX, ptr.worldY]; };
  const aim = (x, y) => { const [ax, ay] = put(0, 0), [bx, by] = put(1000, 1000); put((x - ax) / (bx - ax) * 1000, (y - ay) / (by - ay) * 1000); };
  for (const [o, name, was] of (window.__undo ?? []).reverse()) { if (was) Object.defineProperty(o, name, was); else delete o[name]; } window.__undo = []; // kits outlive the match, so a step takes back what the last one swapped
  const own = (name, value) => { window.__undo.push([K.api, name, Object.getOwnPropertyDescriptor(K.api, name)]); Object.defineProperty(K.api, name, { configurable: true, ...value }); };
  const gear = (who, slots, focus = '') => { const h = K.api.hasUpgrade.bind(K.api), hf = K.api.hasFocus.bind(K.api); own('hasUpgrade', { value: (o, s) => (o === who ? slots.includes(s) : h(o, s)) }); own('hasFocus', { value: (o, id) => (o === who ? id === 'lead-' + focus : hf(o, id)) }); };
  gear('player', []); gear('npc', []);
  const master = (who, on = true) => { own(who === 'player' ? 'masteryOn' : 'npcMasteryOn', { value: () => on }); own(who === 'player' ? 'masteryBind' : 'npcMasteryBind', { value: () => (on ? 'lead-bite' : null) }); };
  master('player', false); master('npc', false);
  const KEY = { e: A.eKey, r: A.rKey, f: A.fKey, q: A.qKey, c: A.masteryKey };
  const down = (...ks) => { for (const k of ks) { if (k === 'click') ptr.buttons = 1; else { KEY[k].isDown = true; KEY[k]._justDown = true; } } }, up = (...ks) => { for (const k of ks) { if (k === 'click') ptr.buttons = 0; else { KEY[k].isDown = false; KEY[k]._justDown = false; } } };
  up('click', 'e', 'r', 'f', 'q', 'c'); A.pointerInputLatched = false;
  let took = []; const td = foe.takeDamage.bind(foe); foe.takeDamage = (n, o) => { took.push(Math.round(n * 10) / 10); return td(n, o); };
  const sum = () => { const v = took.reduce((x, y) => x + y, 0); took = []; return Math.round(v * 10) / 10; };
  const pin = { me: [200, 320], foe: [760, 560], heal: true };
  const run = (n, each) => { window.__blind = true; for (let i = 0; i < n; i++) { for (const [f, p] of [[me, pin.me], [foe, pin.foe]]) { if (p) f.body.reset(...p); if (pin.heal) f.hp = f.maxHp; } if (i === n - 1) window.__blind = false; window.step(1); if (each?.(i)) break; } };
  const guns = (...t) => { for (const g of t) K.addGun('player', g); }; const count = (n) => took.filter((x) => x === n).length;
  const shots = (o = true) => K.api.projectiles.getChildren().filter((p) => p.active && p.isFromPlayer === o);
  if (!d.bot) { foe.doAI = () => null; foe.body.setVelocity(0, 0); }
  aim(900, 320); run(20); took = []; ` + js)(d, a), { js, d, a }).catch((e) => { errs.push('step: ' + e.message.split('\n').slice(0, 4).join(' < ')); return null; });

const P = {
  async click() {
    let r = await at(`pin.foe = [500, 320]; down('click'); run(2); const held = [S.slugs.length, K.volley('player')]; up('click'); run(1); const one = S.slugs.length; run(25); pin.foe = [250, 320]; down('click'); run(1); up('click'); run(70); return { held, one, took, hand: K.slugInHand('player') };`);
    ok('a tap fires one on the release; a click brings it home; 14 and 10', r && r.held[0] === 0 && r.held[1] === 1 && r.one === 1 && r.took.join() === '14,10' && r.hand, r);
    r = await at(`down('click'); run(140); const n = K.volley('player'); up('click'); run(1); const out = S.slugs.length; const home = []; for (let i = 0; i < 5; i++) { run(8); down('click'); run(1); up('click'); run(1); home.push(S.slugs.filter((s) => s.phase === 'back').length); } run(160); return { n, out, home, left: S.slugs.length, hand: K.slugInHand('player') };`);
    ok('held: five at once, and a click for each one', r && r.n === 5 && r.out === 5 && r.home[0] === 1 && r.home[1] === 2 && r.home[2] === 3, r);
    r = await at(`const lost = (n) => { S.slugs = []; S.reloadUntil = 0; me.resetCooldown('lead-handgun'); S.chargeAt = now() - 320 * (n - 1) - 20; K.doHandgun('player', 900, 320); const t0 = now(); run(90); const t = S.slugs.length ? -1 : S.reloadTotal; run(1); return [t, K.slugInHand('player')]; }; const a = lost(1); S.reloadUntil = 0; const b = lost(3), c = lost(5); return { a, b, c };`);
    ok('2s for one lost, 1.2s more for every other', r && r.a[0] === 2000 && r.b[0] === 4400 && r.c[0] === 6800 && !r.a[1], r);
    r = await at(`gear('player', [], 'homecoming'); down('click'); run(120); up('click'); run(1); return S.slugs.length;`);
    ok('Homecoming only has the one', r === 1, r);
  },
  async guns() {
    const r = await at(`const o = {}; for (const g of ['pistol', 'ar', 'rifle', 'shotgun', 'mg']) { S.arsenal = []; S.shards = []; guns(g); S.thrown.push({ type: g, x0: 300, y0: 320, x1: 480, y1: 320, born: now() - 500, dur: 1 }); pin.foe = [760, 560]; run(70); const n = S.shards.length; took = []; pin.foe = [330, 320]; K.recall('player'); run(150); o[g] = [n, took.length, sum()]; } return o;`);
    const per = r && Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v[1] ? v[2] / v[1] : 0]));
    ok('called back: rifle 14 a piece, pistol 7, shotgun 6, AR 4, machine gun 3', r && per.rifle === 14 && per.pistol === 7 && per.shotgun === 6 && per.ar === 4 && per.mg === 3 && r.mg[0] === 26 && r.rifle[0] === 6, r);
    const q = await at(`const p = new window.__proj.Projectile(A, 260, 320, 'proj-fire', 20, false); K.api.projectiles.add(p); K.doBuilder('player', 900, 320); run(6); const got = S.captured.length; K.closeIntake('player'); run(2); K.doHandgun('player', 900, 320); return { got, dmg: shots().map((s) => s.damage) };`);
    ok('Bullet Builder: a shot goes back as it came', q && q.got === 1 && q.dmg[0] === 20 && q.dmg.length === 7, q);
  },
  async lacing() {
    let r = await at(`gear('player', ['click']); pin.foe = [500, 320]; const hit = () => K.hurt('player', foe, 1, 0, 0); hit(); const a = K.headacheOn('player', foe); for (let i = 0; i < 10; i++) hit(); const b = K.headacheOn('player', foe); took = []; run(250); const early = took.length; run(80); return { a, b, early, took, after: K.headacheOn('player', foe) };`);
    ok('the first poisons, ten more are worth 18, 5s later', r && r.a.hits === 0 && r.b.hits === 10 && Math.abs(r.b.worth - 18) < 0.1 && r.early === 0 && r.took.length === 1 && r.took[0] === 18 && r.after === null, r);
    r = await at(`gear('player', ['click']); K.hurt('player', foe, 1, 0, 0); run(200); K.hurt('player', foe, 1, 0, 0); const gone = K.headacheOn('player', foe).hits; for (let i = 0; i < 200; i++) K.hurt('player', foe, 1, 0, 0); return [gone, K.headacheOn('player', foe).worth];`);
    ok('3s and it has worn off; 120 is the most', r && r[0] === 0 && r[1] === 120, r);
    r = await at(`gear('player', ['click']); pin.foe = [350, 320]; guns('ar', 'shotgun'); K.doBarrage('player', 900, 320); run(60); const h = K.headacheOn('player', foe); const tint = (() => { K.doBarrage('player', 900, 320); return shots()[0].isTinted; })(); return { h, n: took.length, tint };`);
    ok('arena bullets count, one each, and are purple', r && r.h.hits === r.n - 1 && r.n >= 6 && r.tint, r);
  },
  async guide() {
    const r = await at(`gear('player', ['e']); guns('mg', 'shotgun', 'pistol', 'rifle'); pin.foe = [760, 560]; const angs = () => { const p = []; run(50, () => { for (const s of shots()) if (!s.__n) { s.__n = 1; p.push(Math.atan2(s.body.velocity.y, s.body.velocity.x)); } }); return [p.length, Math.round(Math.max(...p.map(Math.abs)) * 100) / 100]; };
      down('e'); run(2); const on = [S.guideAt > 0, K.getPlayerSpeedMult(), me.leadSelfMult]; up('e'); const tap = angs(); run(200); me.resetCooldown('lead-barrage'); down('e'); run(145); const k = K.guideK('player'); const y = S.arsenal.map((g) => Math.round(g.y - me.y)); up('e'); const full = angs(); return { on, tap, k, y, full, off: [S.guideAt, K.getPlayerSpeedMult(), me.leadSelfMult] };`);
    ok('held: half speed, 25% more taken, and back after', r && r.on[0] && r.on[1] === 0.5 && r.on[2] === 1.25 && r.off.join() === '0,1,1', r);
    ok('a tap sprays wide; held to the end, one line', r && r.tap[1] > 0.3 && r.k === 1 && r.full[0] >= 20 && r.full[1] < 0.06, r);
    const s = await at(`gear('player', ['e']); guns('pistol'); down('e'); run(20); me.stunnedUntil = Date.now() + 400; run(3); const off = S.guideAt; me.stunnedUntil = 0; up('e'); run(4); return [off, shots().length, me.getCooldownRatio('lead-barrage')];`);
    ok('a stun drops it, nothing spent', s && s[0] === 0 && s[1] === 0 && s[2] === 1, s);
  },
  async market() {
    let r = await at(`gear('player', ['r']); let none = 0, dup = 0; const seen = new Set(); for (let i = 0; i < 60; i++) { K.doAccumulate('player'); const t = K.menuCards.map((c) => c.type); t.forEach((x) => seen.add(x)); if (!t.some((x) => ['flamer', 'bazooka', 'minigun', 'sniper', 'launcher'].includes(x))) none++; if (new Set(t).size < 3) dup++; } K.closeMenu(); gear('player', []); const plain = new Set(); for (let i = 0; i < 30; i++) { K.doAccumulate('player'); K.menuCards.forEach((c) => plain.add(c.type)); } K.closeMenu(); return { none, dup, seen: seen.size, plain: plain.size };`);
    ok('one under the counter every time, all ten turn up, five without', r && r.none === 0 && r.dup === 0 && r.seen === 10 && r.plain === 5, r);
    const gun = (g, x, n, more = '') => at(`gear('player', ['r']); pin.foe = [${x}, 320]; guns('${g}'); aim(${x}, 320); run(30); took = []; K.doBarrage('player', ${x}, 320); run(${n}); ${more} return { took, sum: sum(), open: K.ail.opened(foe), lit: K.ail.alight(foe), hazard: K.puddles.length };`);
    r = await gun('flamer', 320, 90); ok('flamethrower: 4 a hit, and alight', r && r.took.filter((n) => n === 4).length >= 6 && r.lit, r);
    r = await gun('flamer', 520, 90); ok('and nothing at range', r && r.sum === 0, r);
    r = await gun('bazooka', 600, 70); ok('bazooka: 42 once', r && r.took.join() === '42', r);
    r = await gun('sniper', 800, 6); ok('sniper: 40 at once, and opened up', r && r.took.join() === '40' && r.open === 1.25, r);
    r = await gun('minigun', 360, 50); ok('minigun: nothing while it winds up', r && r.sum === 0, r);
    r = await gun('minigun', 360, 190); ok('then a storm of 3s', r && r.took.length > 12 && r.took.every((n) => n === 3), r);
    r = await gun('launcher', 560, 80); ok('grenade: nothing until the fuse', r && r.sum === 0, r);
    r = await gun('launcher', 560, 110); ok('then 48', r && r.took.join() === '48', r);
    r = await at(`const o = {}; for (const g of ['flamer', 'bazooka', 'minigun', 'sniper', 'launcher']) { S.shards = []; S.thrown.push({ type: g, x0: 300, y0: 320, x1: 480, y1: 320, born: now() - 500, dur: 1 }); pin.foe = [760, 560]; run(70); const n = S.shards.length, p = K.puddles.length; took = []; pin.foe = [330, 320]; K.recall('player'); run(150); o[g] = [n, took.length, sum(), p]; } return o;`);
    ok('their shrapnel: embers and fuel, 3 rockets, 40 rounds, 4 rounds, 5 grenades', r && r.flamer[0] === 10 && r.flamer[3] === 1 && r.bazooka[0] === 3 && r.bazooka[2] >= 34 && r.bazooka[2] % 34 === 0 && r.minigun[0] === 40 && r.sniper[0] === 4 && r.sniper[2] >= 18 && r.launcher[0] === 5 && r.launcher[2] % 20 === 0 && r.launcher[2] > 0, r);
  },
  async parting() {
    const r = await at(`gear('player', ['f']); const o = {}; for (const g of ['pistol', 'ar', 'rifle', 'shotgun', 'mg', 'flamer', 'bazooka', 'minigun', 'sniper', 'launcher']) { S.shards = []; S.arsenal = []; guns(g); pin.foe = [620, 320]; took = []; K.doDisposal('player', 480, 320); let hung = 0, fired = 0; const seen = new Set(); run(170, () => { if (S.parting.length) hung++; for (const s of shots()) if (!seen.has(s)) { seen.add(s); fired++; } }); o[g] = [hung > 15, fired, S.shards.length > 0, sum()]; } return o;`);
    ok('all ten hang, then blow up', r && Object.values(r).every((v) => v[0] && v[2]), r);
    ok('3, 8, 18, 24 and 60 rounds', r && r.pistol[1] === 3 && r.ar[1] === 8 && r.shotgun[1] === 18 && r.mg[1] === 24 && r.minigun[1] === 60, r);
    ok('rifle, rocket, sniper and the flames all reach them', r && r.rifle[3] >= 40 && r.bazooka[3] >= 42 && r.sniper[3] >= 30 && r.flamer[3] >= 4, r);
  },
  async molten() {
    const r = await at(`gear('player', ['q']); pin.foe = [480, 320]; for (let i = 0; i < 3; i++) { const p = new window.__proj.Projectile(A, 250 + i * 12, 320, 'proj-fire', 20, false); K.api.projectiles.add(p); } K.doBuilder('player', 900, 320); run(6); K.closeIntake('player'); run(2); K.doHandgun('player', 900, 320); const dmg = [...new Set(shots().map((s) => Math.round(s.damage * 10) / 10))]; run(40); const lit = K.ail.alight(foe), n = K.puddles.length, at = K.puddles.map((p) => [p.x, p.y, p.r].map(Math.round)); took = []; run(90); const t = took.slice(); run(260); return { dmg, lit, n, at, t, gone: K.puddles.length };`);
    ok('20% more, alight, puddles that burn and dry up', r && r.dmg.includes(24) && r.dmg.includes(7.2) && r.lit && r.n >= 5 && r.t.includes(4) && r.t.includes(2) && r.gone === 0, r);
  },
  async pistols() {
    const r = await at(`master('player'); pin.foe = [600, 320]; run(150); const near = S.pistols.map((p) => Math.round(Math.hypot(p.x - 600, p.y - 320))); took = []; run(150); const calm = took.length, two = took.every((n) => n === 2), mult = foe.leadVulnMult; guns('sniper'); took = []; K.doBarrage('player', 600, 320); run(60); return { near, calm, two, mult, burst: count(2) + took.filter((n) => n < 3).length };`);
    ok('two fly over, 2 a bullet, 12% more taken', r && r.near.length === 2 && r.near.every((d) => d < 190) && r.calm >= 2 && r.calm <= 6 && r.two && r.mult === 1.12, r);
    ok('Barrage empties them', r && r.burst >= 10, r);
    const s = await at(`master('player'); pin.foe = [600, 320]; run(60); const a = S.pistols.length; master('player', false); run(200); return [a, S.pistols.length, foe.leadVulnMult];`);
    ok('no mastery, no pistols, and the mark wears off', s && s[0] === 2 && s[1] === 0 && s[2] === 1, s);
  },
  async bite() {
    let r = await at(`master('player'); pin.heal = false; me.hp = 100; const tap = () => { down('c'); run(1); up('c'); run(2); return [Math.round(me.hp), S.bites, S.plagued]; }; const a = [tap(), tap(), tap()]; const w = [K.dealt('player'), me.leadSelfMult, K.getPlayerSpeedMult()].map((x) => Math.round(x * 100)); a.push(tap(), tap()); run(2); const q = [K.dealt('player'), me.leadSelfMult, K.getPlayerSpeedMult()]; me.heal(50); const h = Math.round(me.hp); return { a, w, q, h };`);
    ok('50 a bite, no cooldown: 24% weaker and 24% softer and 21% slower at three', r && r.a[0][0] === 150 && r.a[2][0] === 250 && r.a[2][1] === 3 && r.w.join() === '76,124,79', r);
    ok('the fifth: plagued, clean, and no healing', r && r.a[4][2] && r.a[4][1] === 0 && r.q.join() === '1,1,1' && r.h <= 350, r);
    r = await at(`master('player'); pin.heal = false; me.hp = 200; down('c'); run(150); const mid = [S.plagued, S.bites]; run(180); const p = S.plagued; up('c'); run(4); const h0 = me.hp; run(375); const lost = h0 - me.hp; const on = (down('c'), run(2), up('c'), [K.dealt('player'), me.leadSelfMult, K.getPlayerSpeedMult()]); run(380); const off = K.dealt('player'); down('c'); run(2); up('c'); const again = K.dealt('player'); me.hp = S.lastHp = 3; run(400); return { mid, p, lost, on, off, again, hp: me.hp };`);
    ok('held five seconds: straight there', r && !r.mid[0] && r.mid[1] === 1 && r.p, r);
    ok('1% of 400 every 1.5s, and never the last point', r && r.lost === 16 && r.hp === 1, r);
    ok('the boost, 6s, on a cooldown', r && r.on.join() === '1.35,0.8,1.3' && r.off === 1 && r.again === 1, r);
    r = await at(`master('player'); pin.heal = false; me.hp = 300; K.becomePlagued('player'); run(2); for (let i = 0; i < 6; i++) { me.takeDamage(5, { source: foe }); run(2); } const a = K.headacheOn('player', me); let drop = 0, h = me.hp; run(340, () => { drop = Math.max(drop, h - me.hp); h = me.hp; }); return { a, drop };`);
    ok('hits on him store a headache of his own', r && r.a.hits === 6 && r.drop === 10, r);
  },
  async keys() {
    const r = await at(`gear('player', ['e', 'r', 'f', 'q', 'click']); master('player'); down('r'); run(1); up('r'); const menu = K.menuOpen; run(2); down('r'); run(1); up('r'); const got = S.arsenal.length; run(5); down('e'); run(145); up('e'); run(2); const cd = me.getCooldownRatio('lead-barrage') < 0.2; down('f'); run(1); up('f'); run(1); const th = S.thrown.length, left = S.arsenal.length; run(120); me.ultCharge = 1e6; down('q'); run(1); up('q'); const q = K.intakeOpen('player'); down('q'); run(1); up('q'); run(2); const load = K.shotgunLoaded('player'); down('click'); run(1); up('click'); run(1); return { menu, got, cd, th, left, q, load, spent: !K.shotgunLoaded('player'), bar: K.getBarRatio('lead-bite', now()) };`);
    ok('R, R, E held, F, Q, Q, click', r && r.menu && r.got === 1 && r.cd && r.th === 1 && r.left === 0 && r.q && r.load && r.spent && r.bar === 1, r);
  },
  async bot() {
    const js = (up) => `pin.me = pin.foe = null; pin.heal = false; gear('npc', ${up ? "['click', 'e', 'r', 'f', 'q']" : '[]'}); if (${up}) master('npc'); foe.hp = foe.maxHp; let vol = 0, casts = {}, guide = 0, part = 0, back = 0, lost = 0, was = 0, hurt = 0; const o = foe.castAbility.bind(foe); foe.castAbility = (id, c) => { const r = o(id, c); if (r) casts[id] = (casts[id] ?? 0) + 1; return r; };
      let h = me.hp; me.applySelfDamage = () => {}; run(2600, (i) => { const a = i / 90; me.body.reset(430 + Math.cos(a) * 190, 320 + Math.sin(a) * 120); if (!${up} || i < 1300) foe.hp = foe.maxHp; else if (i === 1300) foe.hp = foe.maxHp * 0.4; hurt += Math.max(0, h - me.hp); me.hp = me.maxHp; h = me.hp; vol = Math.max(vol, N.slugs.length); if (N.guideAt) guide++; if (N.parting.length) part++; back += N.slugs.some((s) => s.phase === 'back') ? 1 : 0; if (N.reloadUntil > was) lost++; was = N.reloadUntil; });
      return { vol, casts, guide, part, back, lost, hurt: Math.round(hurt), plagued: N.plagued, bites: N.bites, boosted: N.boostAt, arsenal: N.arsenal.length };`;
    let r = await at(js(false), { ...FOE, bot: true });
    ok('plain: volleys, recalls, every ability', r && r.vol >= 2 && r.back > 40 && r.casts['lead-barrage'] > 1 && r.casts['lead-disposal'] > 1 && r.casts['lead-accumulate'] > 1 && r.hurt > 100, r);
    r = await at(js(true), { ...FOE, bot: true, difficulty: 5 });
    ok('geared: aims, parting shots, bites to the plague and boosts', r && r.guide > 40 && r.part > 10 && r.plagued && r.casts['lead-barrage'] > 1, r);
  },
  async net() {
    const r = await at(`gear('player', ['click', 'e', 'r', 'f', 'q']); master('player'); Object.defineProperty(K.api, 'isOnline', { configurable: true, get: () => true }); window.__undo.push([K.api, 'isOnline', null]); const log = []; own('broadcast', { value: (id) => log.push(id) });
      try { K.addGun('player', 'sniper'); K.addGun('player', 'mg'); pin.foe = [500, 320]; down('click'); run(50); up('click'); run(20); down('click'); run(1); up('click'); run(20); down('e'); run(145); up('e'); run(40); down('c'); run(1); up('c'); run(1); K.becomePlagued('player'); run(1); down('c'); run(1); up('c'); run(330); } finally { delete K.api.isOnline; }
      return log;`);
    const has = (x) => r?.some((i) => (x instanceof RegExp ? x.test(i) : i === x));
    ok('sent: the volley, the recall, the aim, the bite, the plague, the boost', r && ['led-ch:0', 'led-ch:3', /^led-rs:\d/, 'led-gd', /^led-gx:\d+/, 'led-bt:1', 'led-bt:h', 'led-bt:p', 'led-bo'].every(has), r);
    ok('and the headache, its end, the marks', has(/^led-ac:\d+:\d+:0/) && has(/^led-hx:/) && has('led-op:s') && has('led-op:p'), r);
    const q = await at(`const H = (id) => K.replayNet(id); const sim = K.simulates.bind(K); K.simulates = (o) => o === 'player'; try { N.arsenal = []; H('led-pk:bazooka'); H('led-pk:nope'); const a = K.arsenalOf('npc').join(); H('led-ch:0'); run(3); const c = N.chargeAt > 0; H('led-ch:4'); K.doHandgun('npc', 300, 320); const v = N.slugs.length; run(12); H('led-rs:2'); K.doHandgun('npc', 300, 320); const back = N.slugs.find((s) => s.phase === 'back')?.id; H('led-gd'); const gd = N.guideAt > 0; H('led-gx:0'); K.doBarrage('npc', 300, 320); const g = [N.guideAt, N.rockets.length]; H('led-bt:2'); const bt = N.bites; H('led-bt:p'); const pl = N.plagued; H('led-bo'); const bo = N.boostUntil > now(); const hp = me.hp; H('led-ac:12:900:0'); const ac = K.headacheOn('npc', me).hits; run(20); H('led-op:s'); const mult = me.leadVulnMult; H('led-hx:30:0:0'); run(5); return { a, c, v, back, gd, g, bt, pl, bo, ac, mult, boom: K.ail.booms.length, same: me.hp === me.maxHp && hp === me.maxHp }; } finally { delete K.simulates; }`, { ...DUEL, enemyElementId: 'lead' });
    ok('heard: all of it drawn, none of it hurts', q && q.a === 'bazooka' && q.c && q.v === 4 && q.back === 2 && q.gd && q.g.join() === '0,1' && q.bt === 2 && q.pl && q.bo && q.ac === 12 && q.mult === 1 && q.boom === 1 && q.same, q);
  },
  async modes() {
    const r = await at(`gear('player', ['click', 'e', 'r', 'f', 'q']); guns('bazooka', 'sniper', 'launcher', 'minigun'); pin.foe = [520, 320]; K.doBarrage('player', 520, 320); K.doDisposal('player', 520, 320); run(50); const busy = S.grenades.length + S.queued.length; K.addPuddle('player', 500, 300, 30, true); const n = K.purgeSummons(500, 300, 60, 'npc'); const left = K.puddles.length; K.reset(); run(3); return { busy, n, left, mult: [me.leadSelfMult, foe.leadVulnMult], clean: S !== K.sides.player && K.sides.player.queued.length === 0 && !K.ail.busy };`);
    ok('purged, and reset clears everything', r && r.busy > 0 && r.n >= 1 && r.left === 0 && r.mult.join() === '1,1' && r.clean, r);
    for (const id of ['quantum', 'mirror']) { const q = await at(`return 1;`, { elementId: id, enemyElementId: 'lead', difficulty: 4, bot: true }); ok(`${id} against Lead loads`, q === 1, q); }
  },
  async look() {
    const shot = async (name, js, d = DUEL) => { const r = await at(js, d); await page.screenshot({ path: `${out}/lead-${name}.png` }); ok(name, r !== null, r); };
    const all = `gear('player', ['click', 'e', 'r', 'f', 'q']);`;
    await shot('menu', `${all} K.openMenu(['flamer', 'bazooka', 'minigun']); run(3); return 1;`);
    await shot('menu2', `${all} K.openMenu(['sniper', 'launcher', 'mg']); run(3); return 1;`);
    await shot('veins', `${all} pin.foe = [520, 320]; master('player'); guns('sniper', 'flamer', 'launcher', 'bazooka'); run(40); for (let i = 0; i < 40; i++) K.hurt('player', foe, 1, 0, 0); K.ail.mark('player', foe, 'sniper'); down('click'); run(70); return 1;`);
    await shot('fire', `${all} pin.foe = [380, 320]; guns('flamer', 'minigun', 'bazooka', 'launcher'); aim(600, 320); run(20); K.doBarrage('player', 600, 320); run(66); return 1;`);
    await shot('guide', `${all} guns('ar', 'mg', 'shotgun', 'sniper'); aim(700, 250); run(20); down('e'); run(75); return 1;`);
    await shot('parting', `${all} pin.foe = [620, 320]; for (const [g, x, y] of [['mg', 420, 160], ['launcher', 420, 470], ['flamer', 600, 180]]) { S.thrown.push({ type: g, x0: 300, y0: 320, x1: x, y1: y, born: now() - 500, dur: 1 }); } run(20); return 1;`);
    await shot('molten', `${all} pin.foe = [480, 320]; for (let i = 0; i < 6; i++) { const p = new window.__proj.Projectile(A, 250 + i * 12, 320, 'proj-fire', 20, false); K.api.projectiles.add(p); } K.doBuilder('player', 900, 320); run(6); K.closeIntake('player'); run(2); K.doHandgun('player', 900, 320); run(30); return 1;`);
    await shot('plague', `${all} master('player'); guns('ar', 'sniper'); pin.foe = [520, 320]; K.becomePlagued('player'); K.doBite('player'); run(40); return 1;`);
    await shot('needle', `${all} master('player'); pin.foe = [520, 320]; down('c'); run(200); return 1;`);
  },
};

for (const p of parts) { part = p; if (!P[p]) { console.log('no part', p); bad++; continue; } await P[p](); }
if (errs.length) { bad++; console.log('ERRORS', [...new Set(errs)].join('\n')); }
console.log(bad ? `${bad} failed` : 'all passed', ((Date.now() - t0) / 1000).toFixed(1));
if (live) b.disconnect(); else await b.close();
process.exit(bad ? 1 : 0);
