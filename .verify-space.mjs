// Space's Reformation, upgrades and mastery. node .verify-space.mjs <world|toggles|dance|eater|curse|kugel|throne|wrap|cuts|paths|keys|bot|net|modes|look>, against the dev server on :5173. One page runs several: world,dance. Side by side, four at a time.
// Loading is most of a run. `serve` keeps a loaded page open on port 9333 until it is stopped; CDP=1 then runs parts in it. Start it again after changing src.
import puppeteer from 'puppeteer-core';
const parts = (process.argv[2] ?? 'world').split(','), out = process.env.OUT ?? '.';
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
const DUEL = { elementId: 'space', enemyElementId: 'fire', difficulty: 3 }, FOE = { elementId: 'fire', enemyElementId: 'space', difficulty: 3 };
const at = (js, d = DUEL, a = null) => page.evaluate(({ js, d, a }) => new Function('d', 'arg', `
  const A = window.go('ArenaScene', d), K = A.kits.get('space'), me = A.player, foe = A.npc, S = K.sides.player, N = K.sides.npc, B = K.api.bounds, now = () => A.time.now;
  const ptr = A.input.activePointer; const put = (x, y) => { ptr.x = ptr.position.x = x; ptr.y = ptr.position.y = y; ptr.updateWorldPoint(A.cameras.main); return [ptr.worldX, ptr.worldY]; };
  const aim = (x, y) => { const [ax, ay] = put(0, 0), [bx, by] = put(1000, 1000); put((x - ax) / (bx - ax) * 1000, (y - ay) / (by - ay) * 1000); };
  for (const [o, name, was] of (window.__undo ?? []).reverse()) { if (was) Object.defineProperty(o, name, was); else delete o[name]; } window.__undo = []; // kits outlive the match, so a step takes back what the last one swapped
  const own = (name, value) => { window.__undo.push([K.api, name, Object.getOwnPropertyDescriptor(K.api, name)]); Object.defineProperty(K.api, name, { configurable: true, ...value }); };
  const gear = (who, slots, focus = '') => { const h = K.api.hasUpgrade.bind(K.api), hf = K.api.hasFocus.bind(K.api); own('hasUpgrade', { value: (o, s) => (o === who ? slots.includes(s) : h(o, s)) }); own('hasFocus', { value: (o, id) => (o === who ? id === 'space-' + focus : hf(o, id)) }); };
  gear('player', []); gear('npc', []);
  const master = (who, on = true) => { own(who === 'player' ? 'masteryOn' : 'npcMasteryOn', { value: () => on }); own(who === 'player' ? 'masteryBind' : 'npcMasteryBind', { value: () => (on ? 'space-paths' : null) }); };
  master('player', false); master('npc', false);
  const KEY = { e: A.eKey, r: A.rKey, f: A.fKey, q: A.qKey, c: A.masteryKey };
  const down = (...ks) => { for (const k of ks) { if (k === 'click') { ptr.buttons = 1; ptr.downTime = ptr.upTime + 1; } else { KEY[k].isDown = true; KEY[k]._justDown = true; } } }, up = (...ks) => { for (const k of ks) { if (k === 'click') { ptr.buttons = 0; ptr.upTime = ptr.downTime; } else { KEY[k].isDown = false; KEY[k]._justDown = false; } } };
  up('click', 'e', 'r', 'f', 'q', 'c'); A.pointerInputLatched = false;
  let took = []; const td = foe.takeDamage.bind(foe); foe.takeDamage = (n, o) => { took.push(Math.round(n * 10) / 10); return td(n, o); };
  const sum = () => { const v = took.reduce((x, y) => x + y, 0); took = []; return Math.round(v * 10) / 10; };
  const pin = { me: [200, 320], foe: [760, 560], heal: true };
  const run = (n, each) => { window.__blind = true; for (let i = 0; i < n; i++) { for (const [f, p] of [[me, pin.me], [foe, pin.foe]]) { if (p) f.body.reset(...p); if (pin.heal) f.hp = f.maxHp; } if (i === n - 1) window.__blind = false; window.step(1); if (each?.(i)) break; } };
  const count = (n) => took.filter((x) => x === n).length;
  const W = K.world, open = (o = 'player') => { K.doReform(o); run(85); run(90); }, cutAt = (o, nx, c) => K.landCut(o, { nx, ny: 0, c }); // 85 steps see the portal through, the rest sit out the throne
  const shots = (o = true) => K.api.projectiles.getChildren().filter((p) => p.active && p.isFromPlayer === o);
  if (!d.bot) { foe.doAI = () => null; foe.body.setVelocity(0, 0); }
  aim(900, 320); run(20); took = []; ` + js)(d, a), { js, d, a }).catch((e) => { errs.push('step: ' + e.message.split('\n').slice(0, 4).join(' < ')); return null; });

const P = {
  async world() {
    let r = await at(`const b0 = [B.x, B.width]; pin.me = pin.foe = null; me.body.reset(200, 320); foe.body.reset(760, 320); K.doReform('player'); run(30); const mid = [me.forceInvisible, W.formed, me.isInvincible]; run(60);
      const q = W.box(), b = K.api.bounds; const inn = (f) => f.x > q.l && f.x < q.r && f.y > q.t && f.y < q.b; const st = W.stability;
      const res = { b0, mid, formed: W.formed, size: q.r - q.l, bw: b.width, inn: [inn(me), inn(foe)], vis: !me.forceInvisible, hit: !me.isInvincible, st };
      me.body.setVelocity(-900, 0); run(40); res.x = me.x - q.l; run(200); res.drain = st - W.stability; run(1400); res.open = W.busy; res.after = [K.api.bounds.x, K.api.bounds.width]; return res;`);
    ok('the portal takes them in', r && r.mid[0] && !r.mid[1] && r.mid[2], r);
    ok('a small square world with everybody in it', r && r.formed && Math.abs(r.size - r.bw) < 2 && r.size > 300 && r.size < 460 && r.inn.every(Boolean) && r.vis && r.hit, r);
    ok('its stability runs out, and the arena comes back as it was', r && r.drain > 10 && !r.open && r.after.join() === r.b0.join(), r);
    r = await at(`open(); const b = W.box(); pin.me = [b.l + 60, 400]; pin.foe = [b.r - 30, b.t + 30]; K.doBlitz('player', b.l - 200, 400); pin.me = null; run(20); return { e: S.eruptions.length, blitz: !!S.blitz, x: me.x - b.l };`);
    ok('Blitz erupts on its walls', r && r.e === 1 && !r.blitz, r);
  },
  async toggles() {
    let r = await at(`open(); const b = W.box(); pin.me = [480, 400]; pin.foe = [b.r - 40, b.b - 40]; const rate = () => { const a = W.stability; run(60); return a - W.stability; }; const base = rate(); const s0 = W.stability; W.toggle('cut', true); const price = s0 - W.stability; run(60); const cut = rate(), size = W.box().r - W.box().l; W.toggle('cut', false); run(60); const back = W.box().r - W.box().l; const dom = W.toggles('player').length; return { base, price, cut, size, back, was: b.r - b.l, dom };`);
    ok('Cut: smaller, costs more, and grows back', r && r.cut > r.base * 1.4 && r.size < r.was * 0.75 && Math.abs(r.back - r.was) < 4 && r.price > 2.5 && r.dom === 3, r);
    r = await at(`open(); pin.me = [480, 560]; W.toggle('shatter', true); run(5); const n = W.litter.length, q = W.litter[0]; q.x = 480; q.y = 400; const solid = K.wallAt(480, 400, 2); pin.me = null; me.body.reset(420, 400); const y0 = q.x; for (let i = 0; i < 40; i++) { me.body.setVelocity(200, 0); run(1); } const pushed = q.x - y0; W.litter.length = 0; W.w.litter.push({ x: 480, y: 420, rot: 0, vx: 0, vy: 0, red: true, to: null }); me.body.reset(380, 420); pin.foe = [500, 470]; run(1); took = []; K.doBlitz('player', 900, 420); run(14); return { n, solid, pushed, e: S.eruptions.length, d: sum(), x: me.x };`);
    ok('Shatter: cubes that are solid and can be pushed', r && r.n === 9 && r.solid && r.pushed > 15, r);
    ok('and Blitz goes off on one', r && r.e === 1 && r.d > 30, r);
    r = await at(`open(); const b = W.box(); pin.me = [b.l + 30, b.b - 30]; pin.foe = [(b.l + b.r) / 2, (b.t + b.b) / 2]; took = []; W.toggle('collapse', true); let most = 0; run(300, () => { most = Math.max(most, W.saws.length); }); const saw = count(9); W.w.saws = [{ id: 99, x: 480, y: 480, vx: 0, vy: 0, red: true }]; W.w.nextSaw = now() + 99999; pin.me = null; me.body.reset(400, 480); pin.foe = [480, 360]; K.doBlitz('player', 900, 480); took = []; let sh = 0; run(40, () => { sh = Math.max(sh, W.w.shards.length); }); return { most, saw, sh, left: W.saws.length, e: S.eruptions.length, took };`);
    ok('Collapse: saws that cut', r && r.most >= 1 && r.saw >= 1, r);
    ok('Blitz into a saw: shrapnel', r && r.sh >= 8 && r.left === 0, r);
  },
  async dance() {
    const js = (up) => `gear('player', ${up}); pin.me = [B.left + 70, 320]; pin.foe = [B.left + 60, 520]; took = []; K.doSlice('player', B.left, 320); let most = 0, rico = 0; run(70, () => { most = Math.max(most, S.slices.length); rico = Math.max(rico, S.ricochets.length); }); return { most, rico, d: sum() };`;
    let r = await at(js('[]')); ok('plain: one burst, and the wall is the end of it', r && r.most === 1 && r.d === 0, r);
    r = await at(js("['click']")); ok('a fresh burst off the wall at the enemy', r && r.most >= 2 && r.rico >= 1, r);
    r = await at(`gear('player', ['click']); pin.me = [B.left + 70, 320]; pin.foe = [B.left + 66, 362]; took = []; K.doSlice('player', B.left, 320); run(70); return { took };`);
    ok('the dagger nearest the bounce hits hardest', r && r.took.length >= 1 && Math.max(...r.took) >= 6, r);
  },
  async eater() {
    const r = await at(`K.doConstrict('player', 560, 320); K.doConstrict('player', 400, 320); const one = S.cuts.length, ms = S.cuts[0].until - now(); S.cuts = []; gear('player', ['e']); K.doConstrict('player', 560, 320); K.doConstrict('player', 200, 560); K.doConstrict('player', 200, 90); const two = S.cuts.length, ms2 = S.cuts[1].until - now(), left = K.floorLeft(S.cuts) / (B.width * B.height); run(4); const quiet = K.speedFor('player'); S.cuts = []; pin.me = [B.left + 20, 320]; run(3); const wall = K.speedFor('player'); pin.me = [480, 320]; run(40); const on = K.speedFor('player'); run(40); return { one, ms, two, ms2, left, wall, on, off: K.speedFor('player') };`);
    ok('two at a time, twice as long', r && r.one === 1 && r.two === 2 && Math.abs(r.ms2 - r.ms * 2) < 20, r);
    ok('never the whole arena', r && r.left >= 0.27, r);
    ok('a wall is a second of speed', r && r.wall === 1.4 && r.on === 1.4 && r.off === 1, r);
  },
  async curse() {
    let r = await at(`const br = () => foe.body.halfWidth; const r0 = br(); gear('player', ['r']); pin.foe = null; foe.body.reset(600, 320); K.doSwap('player', 560, 320); run(110); const v = K.victims.get(foe); const c = !!v?.cursed, r1 = br(); S.cluster = null; S.blocks = []; run(2); foe.body.reset(500, 320); pin.me = null; me.body.reset(330, 320); took = []; run(2); K.doBlitz('player', 900, 320); let booms = 0; run(20, () => { booms = Math.max(booms, S.eruptions.length); }); const x = me.x, dealt = sum(); pin.me = [200, 320]; run(300); return { c, r0, r1, booms, x, fx: foe.x, dealt, off: !K.victims.get(foe)?.cursed, r2: br() };`);
    ok('the middle of the pull: a cube, half as big again', r && r.c && Math.abs(r.r1 / r.r0 - 1.5) < 0.06, r);
    ok('that can be blitzed into', r && r.booms >= 1 && r.x < 500 && r.dealt > 30, r);
    ok('and wears off', r && r.off && Math.abs(r.r2 - r.r0) < 0.5, r);
    r = await at(`gear('player', ['r']); K.curse(foe, 'player'); pin.foe = null; foe.body.reset(500, 320); for (const y of [287, 353]) S.blocks.push({ x: 560, y, rot: 0, until: now() + 9999, born: now(), phasing: new Set() }); const x0 = foe.x; for (let i = 0; i < 40; i++) { foe.body.setVelocity(260, 0); run(1); } const x = foe.x, ph = S.blocks.reduce((n, b) => n + b.phasing.size, 0); return { x0, x, ph };`);
    ok('stuck at a gap between two squares', r && r.x < 548 && r.ph === 0, r);
  },
  async kugel() {
    const js = (stop) => `gear('player', ['f']); pin.me = null; me.body.reset(B.left + 120, 320); pin.foe = [700, 560]; let n = 0, w = [], best = []; const e = K.erupt; K.erupt = function (o, x, y, p, k) { n++; w.push(+k.toFixed(2)); return e.call(this, o, x, y, p, k); }; try { K.doBlitz('player', 0, 320); run(400, () => { ${stop ? "if (n === 1) { down('f'); run(1); up('f'); return true; }" : 'return !S.blitz;'} }); ${stop ? '' : "for (let k = 0; k < 9; k++) { if (w.length > best.length) best = w; n = 0; w = []; me.body.reset(B.left + 120, 320); K.doBlitz('player', 0, 320); run(400, () => !S.blitz); } w = best; n = w.length;"} return { n, w, on: !!S.blitz }; } finally { delete K.erupt; }`;
    let r = await at(js(false)); ok('goes again and again, for less each time', r && r.n >= 2 && r.n <= 9 && !r.on && r.w.every((x, i) => i === 0 || x < r.w[i - 1]), r);
    r = await at(js(true)); ok('F stops it', r && r.n === 1 && !r.on, r);
  },
  async throne() {
    let r = await at(`gear('player', ['q']); K.doReform('player'); run(84); const b = W.box(); const sit = { up: me.y < b.t, s: W.scripted('player'), inv: me.isInvincible, cubes: W.bigCubes.length }; run(90); return { sit, down: me.y > b.t, s: W.scripted('player'), inv: me.isInvincible, n: W.toggles('player').length };`);
    ok('arrives on the throne, then hops down', r && r.sit.up && r.sit.s && r.sit.inv && r.sit.cubes === 4 && r.down && !r.s && !r.inv && r.n === 4, r);
    r = await at(`gear('player', ['q']); open(); const b = W.box(), q = W.bigCubes[0]; pin.me = [480, b.b - 40]; pin.foe = null; foe.body.reset(b.l + 40, q.y); aim(q.x, q.y); run(1); down('click'); run(2); const held = W.w.held === q, cast = S.slices.length; took = []; const s0 = W.stability; aim(480, q.y); let far = 0, sh = 0; run(70, () => { far = Math.max(far, foe.x); sh = Math.max(sh, W.w.shards.length); }); up('click'); run(5); return { held, cast, took, far: b.r - far, sh, cost: s0 - W.stability, stun: foe.stunnedUntil > 0 };`);
    ok('a cube is picked up with the mouse, and no daggers thrown', r && r.held && r.cast === 0, r);
    ok('slammed: shrapnel, thrown to the far wall, hurt twice', r && r.sh >= 8 && r.took.includes(34) && r.took.includes(26) && r.far < 60 && r.cost > 5, r);
    r = await at(`gear('player', ['q']); open(); pin.me = [480, 400]; pin.foe = [540, 400]; W.toggle('domination', true); took = []; run(125); return { n: count(5) };`);
    ok('Domination cuts who is near', r && r.n >= 4 && r.n <= 6, r);
  },
  async wrap() {
    let r = await at(`const go = (vx, vy, x, y) => { pin.me = null; me.body.reset(x, y); let out = null; run(30, () => { me.body.setVelocity(vx, vy); out = [Math.round(me.x), Math.round(me.y)]; if (Math.abs(me.x - x) > 300 || Math.abs(me.y - y) > 300) return true; }); return out; }; K.api.scene.player.moveSpeed; const real = K.playerVelocity; K.playerVelocity = () => window.__v; try { window.__v = { vx: -300, vy: 0 }; const a = go(-300, 0, B.left + 40, 320); master('player'); const b = go(-300, 0, B.left + 40, 320); window.__v = { vx: 0, vy: 300 }; const c = go(0, 300, 480, B.bottom - 40); delete K.playerVelocity; pin.me = null; me.body.reset(B.left + 90, 320); K.doBlitz('player', 0, 320); run(20); return { a, b, c, blitz: me.x, e: S.eruptions.length, l: B.left, r: B.right, t: B.top }; } finally { delete K.playerVelocity; }`);
    ok('plain: the wall is a wall', r && r.a[0] < 100, r);
    ok('mastered: out of one side, in at the other', r && r.b[0] > 800 && r.c[1] < 100, r);
    ok('Blitz still stops there', r && r.blitz < 120 && r.e >= 1, r);
    r = await at(`master('player'); open(); const b = W.box(); pin.me = [b.l - 120, 320]; run(5); const a = { x: me.x - b.l, v: W.inVoid(me.x, me.y), d: S.depth, sp: K.speedFor('player') }; pin.me = null; let e = 0; K.doBlitz('player', 480, 320); let first = null; run(16, () => { if (S.eruptions.length && first === null) first = me.x - b.l; e = Math.max(e, S.eruptions.length); }); a.first = first; run(20, () => { e = Math.max(e, S.eruptions.length); }); a.e = e; W.end(); run(3); a.back = B.contains(me.x, me.y); return a;`);
    ok('the nothing round the world is cut space', r && Math.abs(r.x + 120) < 4 && r.v && r.d === 1 && r.sp === 1.4, r);
    ok('Blitz in out of it erupts at the edge, and again on a wall', r && r.first !== null && Math.abs(r.first) < 70 && r.e >= 2, r);
  },
  async cuts() {
    const r = await at(`gear('player', ['e']); const cut = (c) => S.cuts.push({ nx: -1, ny: 0, c: -c, born: now(), until: now() + 9000, seed: 1, nextGrind: 9e9 }); cut(500); pin.me = null; pin.foe = null; me.body.reset(300, 320); foe.body.reset(420, 320); run(10); const plain = [me.x, foe.x]; master('player'); me.body.reset(300, 320); run(3); const x = me.x, d1 = S.depth, s1 = K.speedFor('player'); took = []; K.hit('player', foe, 100); const h1 = sum(); cut(400); run(2); const d2 = S.depth, s2 = K.speedFor('player'); K.hit('player', foe, 100); const h2 = sum();
      me.slowUntil; const debt = () => { me.stunnedUntil = 0; me.silencedUntil = Date.now() + 3000; const a = me.silencedUntil; run(30); return a - me.silencedUntil; }; const drain2 = debt(); S.cuts.pop(); run(2); const drain1 = debt(); me.silencedUntil = 0; me.castAbility('space-constrict', { kit: () => ({ doConstrict() {} }), isNpc: false, caster: me }); const a = me.getCooldownRatio('space-constrict'); run(60); const cd = me.getCooldownRatio('space-constrict') - a;
      S.cuts = [{ nx: -1, ny: 0, c: -330, born: now(), until: now() + 9000, seed: 1, nextGrind: 9e9 }]; me.body.reset(250, 320); let es = []; const er = K.erupt; K.erupt = function (...q) { es.push(Math.round(q[1])); return er.apply(this, q); }; S.blocks.push({ x: 480, y: 320, rot: 0, until: now() + 9999, born: now(), phasing: new Set() }); try { K.doBlitz('player', 900, 320); run(30); } finally { delete K.erupt; } return { plain, x, d1, s1, h1, d2, s2, h2, drain1, drain2, cd, es };`);
    ok('plain: nobody stands in a cut', r && r.plain.every((x) => x > 480), r);
    ok('mastered: they do, and the enemy does not', r && Math.abs(r.x - 300) < 3 && r.d1 === 1 && r.s1 === 1.4 && r.h1 === 110, r);
    ok('far more where two meet', r && r.d2 === 2 && r.s2 === 1.8 && r.h2 === 140, r);
    ok('ills and cooldowns run faster', r && r.drain1 > 400 && r.drain2 > r.drain1 * 2 && r.cd > 0.12, r);
    ok('Blitz out of it: once leaving, once on what it meets', r && r.es.length === 2 && r.es[0] < 380 && r.es[1] > 400, r);
  },
  async paths() {
    let r = await at(`master('player'); pin.foe = [700, 320]; pin.me = [480, 320]; run(2); const none = K.castPaths('player'); S.blocks.push({ x: 480, y: 200, rot: 0, until: now() + 9999, born: now(), phasing: new Set() }); pin.me = null; took = []; down('c'); run(1); up('c'); const stops = S.paths?.stops.length; let seen = new Set(); run(60, () => { seen.add(Math.round(me.x) + ',' + Math.round(me.y)); }); const again = K.castPaths('player'); return { none, stops, seen: seen.size, n: count(8), home: [me.x, me.y], again };`);
    ok('nothing near: nothing spent', r && r.none === false, r);
    ok('a square is four surfaces and four daggers, and home again', r && r.stops === 4 && r.seen >= 5 && r.n >= 3 && Math.abs(r.home[0] - 480) < 3 && Math.abs(r.home[1] - 320) < 3 && !r.again, r);
    r = await at(`master('player'); pin.me = [B.left + 60, B.top + 60]; pin.foe = [500, 320]; run(2); K.castPaths('player'); const corner = S.paths.stops.length; S.paths = null; S.pathsReadyAt = 0; open(); W.toggle('shatter', true); pin.me = [480, 400]; run(20); K.castPaths('player'); return { corner, world: S.paths?.stops.length };`);
    ok('a corner is two; a littered world is many', r && r.corner === 2 && r.world >= 8 && r.world <= 16, r);
  },
  async keys() {
    const r = await at(`gear('player', ['q']); me.ultCharge = 1e6; down('q'); run(1); up('q'); const opened = W.owns('player'); run(190); const k = W.toggles('player'); W.toggle('cut', true); const on = W.isOn('cut'); W.toggle('cut', false); const ids = window.game.scene.getScene('ArenaScene').playerElement.abilities.map((a) => a.id); const bar = K.getBarRatio('space-reform', now()); return { open: opened, k, on, ids, bar, st: W.stability };`);
    ok('Q opens it, and the card shows its stability', r && r.open && r.on && r.k.length === 4 && r.bar > 0.5 && r.bar < 1, r);
    const m = await at(`open(); const c = W.texts.map((t) => [t.x, t.y, t.text]); return c;`);
    ok('the bar has its words', m && m.length >= 3, m);
  },
  async bot() {
    const js = (up) => `pin.me = pin.foe = null; pin.heal = false; gear('npc', ${up ? "['click', 'e', 'r', 'f', 'q']" : '[]'}); if (${up}) master('npc'); foe.hp = foe.maxHp; let casts = {}, tog = new Set(), paths = 0, deep = 0, slam = 0, kug = 0, curse = 0, worlds = 0, was = false; const o = foe.castAbility.bind(foe); foe.castAbility = (id, c) => { const r = o(id, c); if (r) casts[id] = (casts[id] ?? 0) + 1; return r; }; const sl = W.slam; me.applySelfDamage = () => {};
      let h = me.hp, hurt = 0, stuck = 0; foe.ultCharge = 1e6; run(2600, (i) => { if (!N.blitz && !K.isPlayerControlLost?.()) { const a = i / 90, q = W.box(); if (!q) me.body.reset(430 + Math.cos(a) * 190, 320 + Math.sin(a) * 120); else me.body.reset((q.l + q.r) / 2 + Math.cos(a) * 110, (q.t + q.b) / 2 + Math.sin(a) * 110); } foe.hp = i > 1500 ? foe.maxHp * 0.4 : foe.maxHp; if (i % 700 === 0) foe.ultCharge = 1e6; hurt += Math.max(0, h - me.hp); me.hp = me.maxHp; h = me.hp; if (W.owns('npc') !== was) { was = !was; if (was) worlds++; } for (const t of ['cut', 'shatter', 'collapse', 'domination']) if (W.owns('npc') && W.isOn(t)) tog.add(t); if (N.paths) paths++; deep += N.depth ? 1 : 0; if (N.blitz?.kugels) kug++; if (K.victims.get(me)?.cursed) curse++; if (W.w?.bigs.some((b) => b.auto)) slam++; });
      return { casts, tog: [...tog], paths, deep, slam, kug, curse, worlds, hurt: Math.round(hurt) };`;
    const [a, c] = [await at(js(false), { ...FOE, bot: true }), await at(js(true), { ...FOE, bot: true, difficulty: 5 })];
    ok('plain: every ability, and a world with Shatter on', a && ['space-constrict', 'space-swap', 'space-blitz', 'space-reform'].every((k) => a.casts[k] >= 1) && a.tog.includes('shatter') && a.hurt > 100, a);
    ok('geared: Paths, cut space, Kugel, the curse, the cubes', c && c.paths > 0 && c.deep > 30 && c.kug > 0 && c.curse > 0 && c.slam > 0 && c.worlds >= 1, c);
  },
  async net() {
    const r = await at(`gear('player', ['click', 'e', 'r', 'f', 'q']); master('player'); Object.defineProperty(K.api, 'isOnline', { configurable: true, get: () => true }); window.__undo.push([K.api, 'isOnline', null]); const log = []; own('broadcast', { value: (id) => log.push(id) });
      try { pin.foe = [520, 320]; pin.me = null; me.body.reset(B.left + 120, 320); K.doBlitz('player', 0, 320); run(13); K.stopBlitz('player'); pin.me = [200, 320]; run(2); K.castPaths('player'); run(40); K.doReform('player'); run(180); W.toggle('shatter', true); W.toggle('collapse', true); const q = W.bigCubes[0]; pin.me = [480, 420]; run(200); aim(q.x, q.y); run(1); down('click'); run(1); aim(480, q.y); run(40); up('click'); run(5); W.end(); } finally { delete K.api.isOnline; }
      return [...new Set(log.map((i) => i.split(':')[0]))].concat(log.filter((i) => i.startsWith('spc-boom')).slice(0, 2));`);
    ok('sent: the dash, the paths, the effects, the cubes, the end', r && ['spc-boom', 'spc-stop', 'spc-pa', 'spc-tg', 'spc-qb', 'spc-sw', 'spc-sl', 'spc-end'].every((x) => r.includes(x)), r);
    const q = await at(`const H = (id) => K.replayNet(id); const sim = K.simulates.bind(K); K.simulates = (o) => o === 'player'; Object.defineProperty(K.api, 'isOnline', { configurable: true, get: () => true }); own('broadcast', { value: () => {} }); gear('npc', ['click', 'e', 'r', 'f', 'q']); foe.netGhost = true; const hp0 = me.hp; try { K.doBlitz('npc', 300, 560); H('spc-boom:700:300:0.8:0.5:0'); const bx = N.eruptions[0]?.x, ang = N.blitz?.ang; H('spc-stop'); const stopped = !N.blitz; H('spc-pa:300,300;340,300;380,300'); const p = N.paths.stops.map((s) => s.x); run(30); K.doReform('npc'); run(180); const owned = W.owns('npc'); H('spc-tg:1:1:80'); const sh = W.isOn('shatter'), st = W.stability; H('spc-qb:400,300;500,350'); run(3); const n = W.litter.length; H('spc-sw:5:300:300:200:0'); const sx = W.saws.map((s) => [Math.round(s.x), Math.round(s.vx)]); pin.me = null; const b = W.box(); me.body.reset(b.r - 40, 400); pin.heal = false; H('spc-sl:l:400:1:0:70'); let far = 1e9; run(40, () => { far = Math.min(far, me.x); }); H('spc-end'); run(2); return { bx, ang, stopped, p, owned, sh, st, n, sx, far: far - b.l, same: me.hp === hp0, over: !W.owns('npc'), w: B.width }; } finally { delete K.simulates; delete K.api.isOnline; foe.netGhost = false; }`, { ...DUEL, enemyElementId: 'space' });
    ok('heard: drawn the other way round', q && q.bx === 260 && Math.abs(Math.cos(q.ang) + 1) < 0.01 && q.stopped && q.p.join() === '620,580' && q.sx.some(([x, v]) => x === 660 && v === -200), q);
    ok('the world, its effects, its end; the slam throws us, and hurts nobody here', q && q.owned && q.sh && q.st <= 80 && q.n === 2 && q.far < 90 && q.same && q.over, q);
  },
  async modes() {
    const r = await at(`gear('player', ['click', 'e', 'r', 'f', 'q']); own('ownsFloor', { value: () => false }); const w0 = B.width; open(); const b = W.box(); const same = B.width === w0; pin.foe = null; pin.me = [480, 320]; W.toggle('shatter', true); foe.body.reset((b.l + b.r) / 2, b.t + 50); W.w.members.add(foe); for (let i = 0; i < 60; i++) { foe.body.setVelocity(700, 0); run(1); } const kept = foe.x < b.r; K.curse(foe, 'player'); K.reset(); run(3); return { same, half: (b.r - b.l) / 2, kept, clean: !K.world.busy && foe.spaceHitboxMult === 1 && !me.isInvincible && !me.forceInvisible && B.width === w0 };`);
    ok('where the floor is not ours: a cube round the near ones, walls untouched', r && r.same && r.half > 100 && r.kept, r);
    ok('reset clears everything', r && r.clean, r);
    for (const id of ['quantum', 'mirror', 'space']) { const q = await at(`pin.me = pin.foe = null; run(500); return 1;`, { elementId: id, enemyElementId: 'space', difficulty: 4, bot: true }); ok(`${id} against Space runs`, q === 1, q); }
  },
  async look() {
    const pick = process.env.LOOK?.split(','), shot = async (name, js, d = DUEL) => { if (pick && !pick.includes(name)) return; const r = await at(js, d); await page.screenshot({ path: `${out}/space-${name}.png` }); ok(name, r !== null, r); };
    const all = `gear('player', ['click', 'e', 'r', 'f', 'q']); master('player');`;
    await shot('portal', `pin.foe = [620, 320]; K.doReform('player'); run(48); return 1;`);
    await shot('throne', `${all} K.doReform('player'); run(98); return 1;`);
    await shot('world', `${all} open(); for (const t of ['shatter', 'collapse', 'domination']) W.toggle(t, true); pin.me = [470, 440]; pin.foe = [560, 420]; run(190, (i) => i > 90 && W.saws.some((s) => Math.abs(s.x - 480) < 90)); run(1); return 1;`);
    await shot('slam', `${all} open(); const b = W.box(), q = W.bigCubes[0]; pin.me = [480, b.b - 40]; pin.foe = null; foe.body.reset(b.l + 40, q.y); aim(q.x, q.y); run(1); down('click'); run(2); aim(480, q.y); run(60, () => W.w.shards.length > 0); run(3); up('click'); return 1;`);
    await shot('cuts', `${all} S.cuts = [{ nx: -0.9, ny: 0.436, c: -250, born: now(), until: now() + 9000, seed: 1, nextGrind: 9e9 }, { nx: -0.5, ny: -0.866, c: -330, born: now(), until: now() + 9000, seed: 7, nextGrind: 9e9 }]; pin.me = null; me.body.reset(160, 300); pin.foe = [640, 300]; K.curse(foe, 'player'); run(30); me.body.setVelocity(200, 0); run(1); return 1;`);
    await shot('paths', `${all} S.blocks.push({ x: 420, y: 250, rot: 0.3, until: now() + 9999, born: now(), phasing: new Set() }, { x: 560, y: 400, rot: 0.9, until: now() + 9999, born: now(), phasing: new Set() }); pin.me = null; me.body.reset(480, 330); pin.foe = [760, 330]; run(2); K.castPaths('player'); run(36); return 1;`);
    await shot('dance', `${all} pin.me = [140, 200]; pin.foe = [300, 420]; run(5); K.doSlice('player', 60, 130); run(24); return 1;`);
  },
};

for (const p of parts) { part = p; if (!P[p]) { console.log('no part', p); bad++; continue; } await P[p](); }
if (errs.length) { bad++; console.log('ERRORS', [...new Set(errs)].join('\n')); }
console.log(bad ? `${bad} failed` : 'all passed', ((Date.now() - t0) / 1000).toFixed(1));
if (live) b.disconnect(); else await b.close();
process.exit(bad ? 1 : 0);
