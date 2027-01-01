// Sand (id `dune`). node .verify-sand.mjs <jump|dash|wall|climb|gaunt|click|sell|wares|wheel|scry|curse|refuge|wings|bot|botup|net|modes|codex|look>, against the dev server on :5173.
// Parts run side by side (four at a time). `look` writes screenshots to $OUT.
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'fs';
const part = process.argv[2] ?? 'jump', out = process.env.OUT ?? '.', look = part === 'look' || part === 'codex';
const b = await puppeteer.launch({ executablePath: process.env.HOME + '/.cache/ms-playwright/chromium_headless_shell-1228/chrome-headless-shell-linux64/chrome-headless-shell', args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'], defaultViewport: look ? { width: 1920, height: 1280 } : { width: 960, height: 640 }, protocolTimeout: 90000 });
const page = await b.newPage(), errs = []; let bad = 0;
const ok = (name, pass, info) => { if (!pass) bad++; console.log(pass ? 'ok  ' : 'FAIL', name, JSON.stringify(info) ?? ''); };
page.on('pageerror', (e) => errs.push(e.message + ' ' + (e.stack ?? '').split('\n').slice(1, 4).join(' < ')));
await page.goto('http://localhost:5173', { waitUntil: 'domcontentloaded', timeout: 30000 });
await page.waitForFunction(() => window.game?.scene.getScenes(true).some((s) => s.scene.key === 'TitleScene'), { timeout: 40000 });
await page.evaluate(async (look) => {
  (await import('/src/data/CheatSave.ts')).createCheatSave(); (await import('/src/data/Cheats.ts')).setCheatMode?.(true);
  const g = window.game; g.loop.raf.stop(); g.loop.smoothStep = false; window.__t = g.loop.now;
  const t0 = window.__t, d0 = Date.now(); Date.now = () => d0 + (window.__t - t0);
  const sm = g.scene, r = sm.render.bind(sm); window.__draw = false;
  sm.render = (x) => { if (window.__draw) r(x); else sm.isProcessing = false; };
  window.step = (n) => { for (let i = 0; i < n; i++) { window.__draw = look && i === n - 1 && !window.__blind; window.__t += 16; g.loop.step(window.__t); } };
  window.go = (key, data) => { const a = sm.getScenes(true); for (const s of a.slice(1)) sm.stop(s.scene.key); a[0].scene.start(key, data); window.step(8); return sm.getScene(key); };
  // The enemy stands still from the very first frame, unless a step asks for a bot.
  let P = window.go('ArenaScene', { elementId: 'dune', enemyElementId: 'fire', difficulty: 0 }).npc; while (!Object.hasOwn(P, 'doAI')) P = Object.getPrototypeOf(P); const ai = P.doAI; P.doAI = function (...a) { return window.__bot ? ai.apply(this, a) : null; };
}, look);
// `A` arena, `K` kit, `F` its feet, `S`/`N` the two sides, `M` the player's mover. `run(n, each)` steps with the foe pinned. `took` is what the foe was dealt.
const at = (js, d = { elementId: 'dune', enemyElementId: 'fire', difficulty: 3 }) => page.evaluate(({ js, d }) => new Function('d', `
  for (const q of window.KF ?? []) for (const k of Object.keys(q)) if (typeof q[k] === 'function' && k in Object.getPrototypeOf(q)) delete q[k];
  window.__bot = !!d.bot; const A = window.go('ArenaScene', d), K = A.kits.get('dune'), F = K.feet, me = A.player, foe = A.npc, KF = window.KF = [K, F], S = K.sides.player, N = K.sides.npc, M = F.m.player, api = K.api;
  const key = {}; for (const k of ['space', 'w', 'a', 's', 'd', 'e', 'r', 'f', 'q']) key[k] = api[k + 'Key'];
  const down = (k = 'space') => { key[k].isDown = true; key[k]._justDown = true; }, up = (k = 'space') => { key[k].isDown = false; key[k]._justDown = false; };
  const ptr = A.input.activePointer, put = (x, y) => { ptr.x = ptr.position.x = x; ptr.y = ptr.position.y = y; ptr.updateWorldPoint(A.cameras.main); return [ptr.worldX, ptr.worldY]; };
  const aim = (x, y) => { const [ax, ay] = put(0, 0), [bx, by] = put(1000, 1000); put((x - ax) / (bx - ax) * 1000, (y - ay) / (by - ay) * 1000); S.aimX = x; S.aimY = y; };
  const own = (n, f) => Object.defineProperty(api, n, { configurable: true, value: f });
  const gear = (who, slots, focus = '') => { const h = api.hasUpgrade.bind(api), hf = api.hasFocus.bind(api); own('hasUpgrade', (o, s) => (o === who ? slots.includes(s) : h(o, s))); own('hasFocus', (o, id) => (o === who ? id === 'dune-' + focus : hf(o, id))); };
  const master = (who, on = true) => { own(who === 'player' ? 'masteryOn' : 'npcMasteryOn', () => on); own(who === 'player' ? 'masteryBind' : 'npcMasteryBind', () => (on ? 'dune-gauntlet' : null)); };
  gear('player', []); gear('npc', []); master('player', false); master('npc', false);
  let took = []; const td = foe.takeDamage.bind(foe); foe.takeDamage = (n, o) => { took.push(Math.round(n)); return td(n, o); }; const sum = () => { const v = took.reduce((x, y) => x + y, 0); took = []; return v; };
  const pin = { foe: [620, 320], hp: true };
  const run = (n, each) => { window.__blind = true; for (let i = 0; i < n; i++) { if (pin.foe) foe.body.reset(...pin.foe); if (pin.hp) { foe.hp = foe.maxHp; } if (i === n - 1) window.__blind = false; window.step(1); if (each?.(i)) { window.__blind = false; return i; } } return -1; };
  const go = (x, y) => me.body.reset(x, y);
  const slab = (x, y, z, r = 28, kind = 'stone') => { let c = F.courses.player[0]; if (!c) { c = K.newCourse(false); c.until = 1e12; c.sections = 1; F.courses.player.push(c); } const s = { x, y, r, z, kind, loot: 'none', gold: 0, refuge: 0, refugeMax: 0, goal: false, check: false, leap: false, seed: 0.3, x0: x, y0: y, dx: 0, dy: 0, phase: 0, stoodAt: 0, goneUntil: 0, bornAt: -1e9 }; c.slabs.push(s); return s; };
  const stand = (s) => { F.letGo('player'); go(s.x, s.y); F.land('player', s); run(1); };
  const tap = () => { down(); run(1); up(); };
  // Plays the player with the bot's feet, at no more than walking speed.
  const climb = (secs, hopMs = 260) => { const u = F.update.bind(F); F.update = (dt) => { F.pilot('player', hopMs, 1); u(dt); }; let hits = 0; const sd = me.applySelfDamage.bind(me); me.applySelfDamage = (n) => { hits += n; }; const c = F.courses.player.at(-1), lv = api.npcLevel; own('npcLevel', 9); let best = -1, leaps = 0, air2 = false, falls = 0, was = 0; const d = F.dash.bind(F); let nd = 0; F.dash = (o, a) => { nd++; d(o, a); }; const l = F.land.bind(F); F.land = (o, s) => { if (!s && best >= 0) falls++; if (s?.leap && nd >= 2) leaps++; nd = 0; l(o, s); }; const n = run(secs * 62, () => { const t = F.onTop('player'); if (t) best = Math.max(best, t.i); return best === c.slabs.length - 1 || !F.courses.player.includes(c); }); return { best, of: c.slabs.length - 1, s: Math.round((n < 0 ? secs * 62 : n) * 0.016 * 10) / 10, falls, hits, leaps, gold: S.gold }; };
  me.isInvincible = false; aim(620, 320); go(300, 320); run(20); took = []; ` + js)(d), { js, d }).catch((e) => { errs.push('step: ' + e.message.split('\n').slice(0, 4).join(' < ')); return null; });
const ALL = `['click', 'e', 'r', 'f', 'q']`;
const BOT = { elementId: 'fire', enemyElementId: 'dune', difficulty: 4, bot: true };
let r;
if (part === 'jump') {
  r = await at(`const arc = (hold) => { down(); let top = 0, lift = 0, gap = 0; const n = run(120, (i) => { if (i === hold) up(); top = Math.max(top, M.z); lift = Math.max(lift, M.lift); gap = Math.max(gap, Math.abs(me.body.center.y - me.y)); return i > 2 && M.z === 0; }); up(); run(12); return { ms: n * 16, top: Math.round(top), lift: Math.round(lift), gap: Math.round(gap), rest: M.lift }; }; return { full: arc(999), tap: arc(1) };`);
  ok('hold for full height, tap for a hop', r && r.full.top > 76 && r.tap.top < 62 && r.tap.top > 38 && r.full.ms > 700, r);
  ok('the picture rises, the hitbox does not, and it settles', r && r.full.lift > 25 && r.full.gap <= 1 && r.full.rest === 0, r?.full);
  r = await at(`tap(); run(120, () => M.vz < 0 && M.z < 22); tap(); let again = false; run(10, () => (again = M.vz > 200)); return { again, dashes: M.dashes };`);
  ok('a press just before landing jumps again and keeps the dash', r && r.again && r.dashes === 1, r);
  r = await at(`const p = slab(300, 320, 80); const off = (wait) => { stand(p); go(345, 320); run(1 + wait); tap(); const j = M.vz > 200; run(90); return j; }; return { soon: off(3), late: off(10) };`);
  ok('Space still jumps just after an edge, not long after', r && r.soon && !r.late, r);
}
if (part === 'dash') {
  r = await at(`key.d.isDown = true; tap(); run(16); const x = me.x, z = M.z, n0 = M.dashes; tap(); const safe = me.isInvincible; run(8); const o = { far: Math.round(me.x - x), fell: Math.round(z - M.z), n0, n1: M.dashes, safe }; run(8); o.safeEnds = !me.isInvincible; down(); run(1); up(); o.second = M.dashes + ':' + (M.dashUntil > A.time.now); run(70); o.back0 = M.dashes; run(40); o.back = M.dashes; return o;`);
  ok('a dash in the air: fast, level, safe, one only; back soon after landing', r && r.far > 62 && r.fell <= 4 && r.n0 === 1 && r.n1 === 0 && r.safe && r.safeEnds && r.second === '0:false' && r.back === 1, r);
  r = await at(`const x = me.x; key.d.isDown = true; run(2); tap(); return { ground: M.vz > 100 && M.dashes === 1 };`);
  ok('on the floor it jumps', r && r.ground, r);
  r = await at(`master('player'); run(2); const p = slab(300, 320, 60); stand(p); const n = M.dashes; tap(); run(8); tap(); run(11); const a = M.dashes; tap(); run(12); const b = M.dashes; stand(p); return { n, a, b, again: M.dashes };`);
  ok('Soul Scarf: two, and both back on a platform', r && r.n === 2 && r.a === 1 && r.b === 0 && r.again === 2, r);
}
if (part === 'wall') {
  r = await at(`const p = slab(300, 320, 46); F.courses.player[0].walls.push({ x: 400, y: 320, half: 40, ang: 0, grip: 80, top: 136, to: 1, bornAt: -1e9, seed: 1 }); stand(p); M.dashes = 0; key.d.isDown = true; tap(); key.space.isDown = true; const i = run(60, () => !!M.wall); up(); const o = { i, dash: M.dashes }; run(12); o.grip = Math.round(M.z); o.hold = me.body.velocity.length(); run(50); o.slip = Math.round(o.grip - M.z); tap(); o.off = !M.wall && M.vz > 200; run(20); o.past = me.x > 400; return o;`);
  ok('a wall is caught, holds, slips, and is jumped from', r && r.i > 0 && r.dash === 1 && Math.abs(r.grip - 80) < 3 && r.hold === 0 && r.slip > 3 && r.off && r.past, r);
  r = await at(`const p = slab(300, 320, 46); const w = { x: 300, y: 320, half: 40, ang: 0, grip: 80, top: 136, to: 1, bornAt: -1e9, seed: 1 }; F.courses.player[0].walls.push(w); p.goneUntil = 1e12; M.z = 80; M.fromZ = 80; run(3); const on = !!M.wall, hp = me.hp; const log = [], sd = me.applySelfDamage.bind(me); me.applySelfDamage = (n) => { log.push(n); sd(n); }; const n = run(160, () => !M.wall); run(90); return { log, on, ms: n * 16, z: M.z, lost: hp - me.hp };`);
  ok('hang too long and you fall, and it hurts', r && r.on && r.ms > 1200 && r.ms < 1600 && r.z === 0 && r.lost > 8 && r.lost < 20, r);
}
if (part === 'climb') {
  const all = [];
  for (let k = 0; k < 7; k++) { const q = await at(`go(${[300, 120, 820, 480, 200, 700, 480][k]}, ${[320, 120, 500, 540, 500, 130, 320][k]}); pin.foe = [${[620, 480, 300, 480, 700, 200, 560][k]}, ${[320, 320, 200, 200, 200, 480, 320][k]}]; run(3); K.doAdventure('player'); run(30); const o = climb(25); o.gap = F.courses.player[0]?.slabs.length; K.doAdventure('player'); o.next = F.courses.player[0].slabs.length; run(40); const b = climb(25); return { o, b, z: Math.round(M.z) };`); all.push(q); }
  const done = all.filter((q) => q && q.o.best === q.o.of && q.b.best === q.b.of).length;
  ok('courses laid anywhere can be climbed at walking speed, and built on', done >= 6, all.map((q) => q && [q.o.best + '/' + q.o.of, q.o.s + 's', q.o.falls, q.b.best + '/' + q.b.of, q.b.s + 's', q.b.falls, q.b.gold, q.z].join(' ')));
  r = await at(`K.doAdventure('player'); run(30); climb(25); K.doAdventure('player'); const c = F.courses.player[0]; const b = api.bounds; const inn = c.slabs.every((s) => s.x > b.left + 20 && s.x < b.right - 20 && s.y > b.top + 20 && s.y < b.bottom - 30); const before = me.hp; c.until = A.time.now; run(100); return { inn, z: M.z, free: me.hp === before, gone: F.courses.player.length };`);
  ok('a course that runs out drops you for free', r && r.inn && r.z === 0 && r.free && r.gone === 0, r);
  r = await at(`const p = slab(300, 320, 150); F.courses.player[0].check = 0; stand(p); const hp = me.hp; go(420, 320); run(70); const lost = hp - me.hp, f = F.foot(p); go(f.x, f.y); run(50); const up1 = M.standing === p; go(420, 320); run(30); const h2 = me.hp; M.dashes = 1; run(60, () => M.z < 25); M.dashAt = A.time.now; run(30); return { lost, up1, soft: h2 - me.hp };`);
  ok('a fall costs, a dash before landing halves it, the sand lift carries you back', r && r.lost > 12 && r.lost < 26 && r.up1 && r.soft > 5 && r.soft < r.lost * 0.7, r);
}
if (part === 'gaunt') {
  const all = [];
  for (const [x, y] of [[300, 320], [800, 500], [150, 130]]) all.push(await at(`master('player'); go(${x}, ${y}); run(3); const did = K.doGauntlet('player'); run(90); const c = F.courses.player[0], kinds = [...new Set(c.slabs.map((s) => s.kind))].length, nl = c.slabs.filter((s) => s.leap).length; const b = api.bounds, edge = c.slabs.slice(0, -3).filter((s) => Math.min(s.x - b.left, b.right - s.x, s.y - b.top, b.bottom - s.y) < 130).length; const o = climb(50, 180); return { did, kinds, nl, walls: c.walls.length, edge, n: c.slabs.length, ...o, wings: S.wings, again: K.doGauntlet('player') };`));
  ok('the Gauntlet runs round the edges, mixes its traps, and can be finished', all.every((q) => q && q.did && q.kinds >= 4 && q.nl >= 2 && q.walls >= 1 && q.edge >= q.n - 5) && all.filter((q) => q?.wings).length >= 2, all);
  ok('finishing pays 100 gold and wings, and C is spent', all.filter((q) => q?.wings).every((q) => q.gold >= 100 && !q.again), all.map((q) => q?.gold));
  r = await at(`master('player'); run(3); K.doGauntlet('player'); run(90); const c = F.courses.player[0], g = c.slabs.map((s, i) => (s.leap ? Math.round(Math.hypot(s.x - c.slabs[i - 1].x, s.y - c.slabs[i - 1].y) - s.r - c.slabs[i - 1].r) : 0)).filter(Boolean); const hops = c.slabs.slice(1).map((s, i) => (s.leap ? 0 : Math.round(Math.hypot(s.x - c.slabs[i].x, s.y - c.slabs[i].y)))); return { g, hops: Math.max(...hops), speed: me.speed };`);
  ok('its leaps are too wide for one dash and not for two', r && r.g.length >= 2 && r.g.every((x) => x > 260 && x < 300) && r.hops < 235, r);
}
if (part === 'gaunt') {
  r = await at(`const far = (n) => { if (n > 1) master('player'); F.letGo('player'); F.courses.player = []; go(90, 320); run(3); const p = slab(90, 320, 80), q = slab(1000, 0, 80); stand(p); key.d.isDown = true; run(8); let edge = false; let used = 0; down(); run(1); run(200, () => { if (M.vz < 30 && used < n && !F.dashing('player')) { used++; key.space._justDown = true; } return M.z < 84 && M.vz < 0; }); up(); up('d'); return Math.round(me.x - 90 - 39); }; return { one: far(1), two: far(2) };`);
  ok('one dash falls short of a leap, two clear it with room to spare', r && r.one < 300 && r.two > 330, r);
}
if (part === 'click') {
  r = await at(`const shot = () => { me.resetCooldown('dune-striker'); took = []; K.doStriker('player', 620, 320); return sum(); }; const floor = shot(); const p = slab(300, 320, 80); stand(p); const on = shot(); tap(); run(8); const air = shot(); run(80); gear('player', ['click']); S.soul = 20; K.armDjinn('player'); const soul = S.soul; stand(p); const djinn = shot(), after = shot(); return { floor, on, air, djinn, after, soul, held: K.avatars.player.hold };`);
  ok('30, 40 on the course, 45 in the air, doubled by the djinn once', r && r.floor === 30 && r.on === 40 && r.air === 45 && r.djinn === 80 && r.after === 40 && r.soul === 5, r);
  r = await at(`ptr.buttons = 1; let n = 0; const ds = K.doStriker.bind(K); K.doStriker = (...a) => { n++; ds(...a); }; run(260); ptr.buttons = 0; return { n, cd: me.element.abilities[0].cooldown };`);
  ok('held, it fires every two seconds', r && r.n >= 2 && r.n <= 3, r);
}
if (part === 'sell') {
  r = await at(`S.gold = 20; S.soul = 20; K.doSellout('player'); const g = S.gold; run(40); const mid = S.soul; run(70); const o = { g, mid, soul: Math.round(S.soul), sell: S.sell }; S.soul = 110; S.gold = 30; K.doSellout('player'); o.kept = S.gold; run(110); o.full = S.soul; gear('player', ['r']); S.gold = 120; K.doSellout('player'); const f = Object.values(S.favor).reduce((a, b) => a + b, 0); o.fav = Math.round(f * 1000) / 1000; o.left = S.gold; run(100); o.sp = K.getPlayerSpeedMult() > 1; o.price = K.price('player', 'bomb') < 25; o.arm = me.duneIncomingMult < 1; return o;`);
  ok('gold turns to soul sand as the coins go in, and what will not fit is kept', r && r.g === 0 && r.mid < 80 && r.soul === 80 && r.kept === 26 && r.full === 120, r);
  ok('Flying Favor: every piece is worth half a percent somewhere', r && r.fav === 0.6 && r.left === 0 && r.sp && r.price && r.arm, r);
}
if (part === 'wares') {
  r = await at(`const buy = (id) => { S.soul = 120; S.pick = id; K.doSmuggle('player'); return 120 - S.soul; }; const o = {}; pin.foe = [420, 320]; run(2); took = []; o.cw = buy('whip'); K.useWare('player', 420, 320); o.whip = sum(); run(3); o.cb = buy('bomb'); K.useWare('player', 400, 320); let top = 0; run(80, () => { top = Math.max(top, M.z); }); o.bomb = sum(); o.top = Math.round(top); run(60); took = []; o.ct = buy('tomb'); K.useWare('player', 420, 320); run(30); o.slow = K.getNpcSpeedMult(); run(200); o.tomb = sum(); o.slowEnds = K.getNpcSpeedMult(); o.cs = buy('shield'); o.sh = me.shieldHp; buy('shield'); o.sh2 = me.shieldHp; me.takeDamage(60); run(2); o.broke = !S.shield; return o;`);
  ok('whip 32, bomb 34 and a launch, tomb 72 and a 45% slow, shield 50', r && r.whip === 32 && r.bomb === 34 && r.top > 190 && r.tomb >= 63 && r.tomb <= 80 && Math.abs(r.slow - 0.55) < 0.01 && r.slowEnds === 1 && r.sh === 50 && r.sh2 === 50 && r.broke && [r.cw, r.cb, r.ct, r.cs].join() === '20,25,35,30', r);
  r = await at(`gear('player', ['f']); S.boots = true; const p = slab(300, 320, 150); stand(p); const hp = me.hp, src = []; let self = 0; const sd = me.applySelfDamage.bind(me), tk = me.takeDamage.bind(me); me.applySelfDamage = (n) => { self += n; sd(n); }; me.takeDamage = (n, o) => { src.push([n, o?.source === foe ? 'foe' : 'other', o?.dot ? 'dot' : 'hit']); return tk(n, o); }; go(420, 320); run(120); const o = { back: M.standing === p, self, src, lost: hp - me.hp, spent: !S.boots }; S.soul = 120; for (let i = 0; i < 2; i++) { S.pick = 'ankh'; K.doSmuggle('player'); } pin.foe = [420, 320]; run(3); took = []; run(210); o.ankhs = S.ankhs.length; o.zap = sum(); const q = { active: true, isHeal: false, isFromPlayer: false, x: 0, y: 0, damage: 10, scaleX: 1, scaleY: 1, alpha: 1, setScale() {}, setAlpha() {} }; const a = K.ankhAt('player', 0); q.x = a.x; q.y = a.y; own('projectiles', { getChildren: () => [q] }); K.updateAnkhs('player', 0.016); K.updateAnkhs('player', 0.016); o.shot = q.damage; return o;`);
  ok('boots fly you back unhurt; two ankhs zap and halve a shot once', r && r.back && r.lost === 0 && r.spent && r.ankhs === 2 && r.zap >= 9 && r.zap <= 18 && r.shot === 5, r);
}
if (part === 'wheel') {
  r = await at(`S.soul = 60; const o = {}; down('f'); run(2); up('f'); run(6); o.open = !!K.wheel; aim(me.x + 90, me.y); ptr.buttons = 1; const cd = me.getCooldownRatio('dune-striker'); run(2); o.hand = S.hand; o.fired = me.getCooldownRatio('dune-striker') < 1; ptr.buttons = 0; run(3); o.shut = !K.wheel; aim(620, 320); ptr.buttons = 1; run(2); ptr.buttons = 0; o.used = S.hand === null; run(40); S.soul = 60; aim(me.x, me.y - 90); down('f'); run(20); up('f'); run(2); o.quick = S.hand; ptr.buttons = 2; run(2); ptr.buttons = 0; o.back = S.hand === null && Math.round(S.soul) === 60; down('f'); run(2); up('f'); S.soul = 3; aim(me.x, me.y - 90); run(3); ptr.buttons = 1; run(2); o.poor = S.hand === null && !!K.wheel; return o;`);
  ok('tap F and click, or hold, point and let go; never fires by accident; right click hands it back', r && r.open && r.hand === 'whip' && !r.fired && r.shut && r.used && r.quick === 'bomb' && r.back && r.poor, r);
}
if (part === 'scry') {
  r = await at(`const volley = () => { took = []; K.doScry('player', 620, 320); run(90); return sum(); }; const low = volley(); const p = slab(300, 320, 200); stand(p); const mid = volley(); p.z = 400; stand(p); const high = volley(); return { low, mid, high, left: S.bugs.length };`);
  ok('60 from the floor, double at 200 up, 2.5 times at most', r && r.low >= 50 && r.low <= 60 && Math.abs(r.mid / r.low - 2) < 0.15 && Math.abs(r.high / r.low - 2.5) < 0.3 && r.left === 0, r);
}
if (part === 'curse') {
  r = await at(`gear('player', ['q']); K.doScry('player', 620, 320); run(90); const o = { on: S.curses.size, ms: Math.round((S.curses.get(foe) ?? 0) - A.time.now) }; took = []; tap(); run(60); o.one = took.slice(); took = []; tap(); run(3); tap(); run(80); o.gate = sum(); run(800); o.off = S.curses.size; return o;`);
  ok('cursed for 12s: 3 bullets a jump, and it runs out', r && r.on === 1 && r.ms > 9500 && r.ms <= 12000 && r.one.join() === '2,2,2' && r.gate === 6 && r.off === 0, r);
}
if (part === 'refuge') {
  r = await at(`gear('player', ['e']); const p = slab(300, 320, 80); p.refuge = p.refugeMax = 35; stand(p); me.hp = 50; run(63); const heal = me.hp; me.hp = 60; me.takeDamage(20); const a = [me.hp, Math.round(p.refuge)]; me.takeDamage(40); return { heal, a, hp: me.hp, left: p.refuge };`);
  ok('a bubble heals 4 a second, soaks 35, and then lets it through', r && r.heal >= 53 && r.heal <= 55 && r.a[0] === 60 && r.a[1] < 20 && r.hp < 60 && r.left === 0, r);
  r = await at(`gear('player', ['e']); let n = 0, k = 0; for (let i = 0; i < 12; i++) { F.courses.player = []; K.doAdventure('player'); k += F.courses.player[0].slabs.length; n += F.courses.player[0].slabs.filter((s) => s.refuge > 0).length; } return [n, k];`);
  ok('some platforms have one, not all', r && r[0] >= 12 && r[0] < r[1] * 0.6, r);
}
if (part === 'wings') {
  r = await at(`S.wings = true; S.soul = 0; run(125); const o = { soul: S.soul }; pin.foe = [360, 320]; run(1); took = []; tap(); key.space.isDown = true; let top = 0; run(70, () => { top = Math.max(top, M.z); }); up(); o.top = Math.round(top); o.land = sum(); const p = slab(300, 320, 300); stand(p); run(2); o.dr = me.duneIncomingMult; return o;`);
  ok('phoenix wings: higher, richer, fiery, tougher up high', r && r.soul > 4 && r.soul < 6 && r.top > 105 && r.land === 10 && Math.abs(r.dr - 0.65) < 0.01, r);
}
if (part === 'bot' || part === 'botup') {
  const upg = part === 'botup';
  r = await at(`${upg ? `gear('npc', ${ALL}); master('npc');` : ''} pin.foe = null; pin.hp = false; const P = F.m.npc, casts = {}; const cb = foe.castAbility.bind(foe); foe.castAbility = (id, c) => { const y = cb(id, c); if (y) casts[id] = (casts[id] ?? 0) + 1; return y; }; const u = K.useWare.bind(K); const used = {}; K.useWare = (o, x, y) => { used[N.hand] = (used[N.hand] ?? 0) + 1; return u(o, x, y); }; let z = 0, high = 0, dealt = 0, jumps = 0; const t2 = me.takeDamage.bind(me); me.takeDamage = (n, o) => { dealt += n; }; const j = F.jump.bind(F); F.jump = (o, v) => { jumps++; j(o, v); }; let won = false, fell = 0; const sd = foe.applySelfDamage.bind(foe); foe.applySelfDamage = (n) => { fell += n; }; const T = 3700; run(T, (i) => { me.hp = me.maxHp; foe.hp = foe.maxHp * 0.8; me.body.reset(480 + Math.cos(i / 90) * 150, 320 + Math.sin(i / 90) * 110); z = Math.max(z, P.z); if (P.standing) high++; won ||= N.wings; }); return { casts, used, z: Math.round(z), onCourse: Math.round(high / T * 100), dealt: Math.round(dealt), jumps, won, fell, gold: N.gold, soul: Math.round(N.soul), ankhs: N.ankhs.length, boots: N.boots, favor: Object.values(N.favor).reduce((a, b) => a + b, 0) };`, BOT);
  ok('a minute of the bot: it climbs, sells, buys, and shoots', r && r.jumps > 20 && r.z > 150 && r.casts['dune-sellout'] >= 1 && r.casts['dune-striker'] >= 10 && r.casts['dune-adventure'] >= 3 && Object.keys(r.used).length + r.ankhs >= 1 && r.dealt > 250, r);
  if (upg) ok('with everything: wings won and favours earned', r && r.won && r.favor > 0, r && { won: r.won, favor: r.favor, ankhs: r.ankhs });
}
if (part === 'net') {
  const NET = `const sent = []; own('broadcast', (s) => sent.push(s)); Object.defineProperty(api, 'isOnline', { configurable: true, get: () => true }); const say = (s) => K.replayNet(s);`;
  r = await at(`${NET} foe.netGhost = true; gear('player', ${ALL}); master('player'); run(6); K.doAdventure('player'); run(30); const c = F.courses.player[0]; c.slabs[0].loot = 'coins'; c.slabs[0].gold = 3; stand(c.slabs[0]); tap(); run(8); tap(); run(4); K.doSellout('player'); S.soul = 120; S.pick = 'bomb'; K.doSmuggle('player'); K.useWare('player', 500, 320); K.curse('player', foe); S.curseAt = 0; K.onJump('player'); K.doGauntlet('player'); run(30); F.courses.player[0].until = 0; run(3); window.W = api.width; window.SENT = sent; const ids = [...new Set(sent.map((s) => s.split(':')[0]))]; return { ids, sec: sent.find((s) => s.startsWith('sdx-c')), long: Math.max(...sent.map((s) => s.length)) };`);
  ok('the owner tells of everything', r && ['h', 'c', 't', 'd', 's', 'w', 'u', 'j', 'k'].every((k) => r.ids.includes('sdx-' + k)), r);
  r = await at(`${NET} gear('npc', ${ALL}); master('npc'); K.bot = () => null; let hurt = 0; const t2 = me.takeDamage.bind(me); me.takeDamage = (n, o) => { if (!o?.selfInflicted) hurt += n; }; for (const s of window.SENT) { say(s); } run(40); const o = { courses: F.courses.npc.length }; F.courses.npc = []; say('sdx-c:9:0:0:400,300,30,46,0,1,35,0,10,0;500,320,28,80,1,2,0,0,0,0|450,310,40,0.5,80,136'); const c = F.courses.npc[0]; o.x = c.slabs[0].x === api.width - 400; o.wall = c.walls.length; say('sdx-h:80:46:1:12:21:2:400:300'); run(20); o.z = Math.round(F.m.npc.z); o.lift = Math.round(foe.drawnLift); o.ank = N.ankhs.length; o.wings = N.wings; say('sdx-t:9:0'); o.loot = c.slabs[0].loot; say('sdx-w:tomb:' + (api.width - me.x) + ':320'); run(30); o.slow = K.getPlayerSpeedMult(); say('sdx-u:5000'); say('sdx-j'); K.doScry('npc', me.x, me.y); run(150); o.hurt = hurt; say('sdx-h:0:0:1:0:0:0:400:300'); run(30); o.down = Math.round(foe.drawnLift); say('sdx-k:9'); o.left = F.courses.npc.length; return o;`, { elementId: 'dune', enemyElementId: 'dune', difficulty: 3 });
  ok('and the other machine shows it, mirrored, deciding nothing', r && r.x && r.wall === 1 && r.z === 80 && r.lift > 8 && r.ank === 2 && r.wings && r.loot === 'none' && Math.abs(r.slow - 0.55) < 0.01 && r.hurt === 0 && r.down === 0 && r.left === 0, r);
}
if (part === 'modes') {
  r = await at(`pin.foe = null; pin.hp = false; const b = api.bounds; go(b.centerX, b.centerY); me.takeDamage = () => {}; run(5); K.doAdventure('player'); const c = F.courses.player[0]; const inn = c.slabs.every((s) => s.x > b.left && s.x < b.right && s.y > b.top && s.y < b.bottom); run(30); const o = climb(18); S.soul = 120; S.pick = 'tomb'; K.doSmuggle('player'); K.useWare('player', me.x + 60, me.y); K.doScry('player', me.x + 100, me.y); run(60); return { inv: api.isInvasion, size: [Math.round(b.width), Math.round(b.height)], foes: api.enemies.length, inn, best: o.best, of: o.of };`, { elementId: 'dune', enemyElementId: 'fire', difficulty: 2, mode: 'invasion', invasionMap: 'journey', invasionIsle: 'fire' });
  ok('a real Invasion room: a course is laid inside it and climbed', r && r.inv && r.inn && r.best === r.of, r);
  r = await at(`Object.defineProperty(api, 'isInvasion', { configurable: true, get: () => true }); const early = F.courses.npc.length; F.courses.npc = []; K.replayNet('sdx-c:9:0:0:400,300,30,46,0,1,0,0,10,0|450,310,40,0.50,80,136'); const c = F.courses.npc[0]; took = []; K.doStriker('player', 620, 320); return c ? { early, x: c.slabs[0].x, dx: c.slabs[0].dx, wx: c.walls[0].x, ang: c.walls[0].ang, hit: sum(), ally: K.targetsOf('npc').length } : { no: F.courses.npc.length };`, { elementId: 'dune', enemyElementId: 'dune', difficulty: 3 });
  ok('an ally\'s course is not mirrored, and hurts nobody here', r && r.x === 400 && r.dx === 10 && r.wx === 450 && Math.abs(r.ang - 0.5) < 0.01 && r.hit === 30 && r.ally === 0, r);
}
if (part === 'look') {
  mkdirSync(out, { recursive: true });
  const shot = (n, x = 0, y = 0, w = 960, h = 640) => page.screenshot({ path: `${out}/sand-${n}.png`, clip: { x: x * 2, y: y * 2, width: w * 2, height: h * 2 } });
  const full = `gear('player', ${ALL}); `;
  await at(full + `K.doAdventure('player'); run(40); climb(20); K.doAdventure('player'); S.gold = 45; run(50); return 1;`); await shot('course');
  await at(full + `go(330, 330); S.gold = 60; aim(600, 300); run(20); me.resetCooldown('dune-striker'); S.soulShot = true; run(4); K.doStriker('player', 600, 300); run(3); return 1;`); await shot('shot', 200, 180, 520, 300);
  await at(full + `const p = slab(330, 360, 90); stand(p); key.d.isDown = true; tap(); run(12); tap(); run(6); return 1;`); await shot('dash', 220, 200, 420, 280);
  await at(full + `go(400, 330); S.gold = 30; K.doSellout('player'); run(34); return 1;`); await shot('sell', 230, 170, 340, 320);
  await at(full + `go(400, 330); S.soul = 62; down('f'); run(2); up('f'); aim(490, 300); run(14); return 1;`); await shot('wheel', 190, 100, 420, 420);
  await at(full + `go(300, 330); const p = slab(300, 330, 200); stand(p); K.doScry('player', 620, 320); run(34); return 1;`); await shot('scry', 130, 140, 620, 360); await at(full + `go(300, 330); K.doScry('player', 620, 320); run(54); return 1;`); await shot('scry2', 130, 140, 620, 360);
  await at(full + `go(400, 330); pin.foe = [560, 320]; S.ankhs = [0, 1, 2].map(() => ({ ang: 0, next: 1e12, charge: 0.5 })); S.soul = 120; S.pick = 'shield'; K.doSmuggle('player'); S.boots = true; K.curse('player', foe); K.fireWare('player', 'tomb', 560, 320); run(44); K.onJump('player'); run(12); K.fireWare('player', 'whip', 560, 320); run(9); return 1;`); await shot('wares', 260, 170, 440, 300);
  await at(full + `master('player'); S.wings = true; go(400, 330); S.gold = 120; run(10); K.doGauntlet('player') || 0; S.wings = false; S.gauntletAt = 0; K.doGauntlet('player'); S.wings = true; run(90); return 1;`); await shot('gauntlet'); await shot('avatar', 310, 250, 180, 150);
  await at(full + `const p = slab(300, 330, 90); p.refuge = p.refugeMax = 40; p.refuge = 18; F.courses.player[0].walls.push({ x: 420, y: 330, half: 40, ang: 0.3, grip: 124, top: 180, to: 1, bornAt: -1e9, seed: 1 }); stand(p); run(10); return 1;`); await shot('refuge', 180, 200, 400, 280);
  await at(full + `go(300, 330); return 1;`, { elementId: 'dune', enemyElementId: 'dune', difficulty: 3 }); await shot('hud');
}
if (part === 'codex') {
  mkdirSync(out, { recursive: true });
  const seen = await page.evaluate(async () => {
    const P = (await import('/src/data/codex/previews/index.ts')); const reg = Object.values(P).find((v) => v && typeof v === 'object' && v['dune:dune-striker']); return Object.keys(reg).filter((k) => k.startsWith('dune:'));
  });
  ok('fourteen loops', seen.length === 14, seen.length);
  for (const id of ['striker', 'adventure', 'sellout', 'smuggle', 'scry']) {
    const r = await page.evaluate((id) => { try { for (const s of window.game.scene.getScenes(true).slice(1)) window.game.scene.stop(s.scene.key); const sc = window.game.scene.getScenes(true)[0]?.scene.key === 'MenuScene' ? window.game.scene.getScene('MenuScene') : window.go('MenuScene'); const p = sc.panels; p.infoTab = 'abilities'; p.infoSelected = { kind: 'ability', id: 'dune-' + id }; p.showElementInfo('dune', sc.scale.width, sc.scale.height, sc.scale.width / 2); window.step(150); return !!p.infoPreview; } catch (e) { return String(e); } }, id);
    await page.screenshot({ path: `${out}/codex-${id}.png` });
    await page.evaluate(() => { window.__blind = true; window.step(250); window.__blind = false; }); ok('codex: ' + id, r === true, r);
  }
  // Every loop, run from end to end off screen for errors.
  const all = await page.evaluate(async () => {
    const P = (await import('/src/data/codex/previews/index.ts')), reg = Object.values(P).find((v) => v && typeof v === 'object' && v['dune:dune-striker']), sc = window.game.scene.getScene('MenuScene'), bad = [];
    const { AbilityPreviewBox } = await import('/src/ui/AbilityPreview.ts');
    for (const [k, script] of Object.entries(reg).filter(([k]) => k.startsWith('dune:'))) {
      try {
        const box = new AbilityPreviewBox(sc, script, { x: 90, y: 200, w: 780, h: 205, depth: 90, accent: 0xe8c87a, tint: (c) => c, bodyTexture: 'elem-dune' });
        window.__blind = true; window.step(Math.ceil(script.duration / 16 * 0.55)); window.__blind = false; window.step(1); (window.snaps ??= []).push(k); await new Promise((r) => setTimeout(r)); window.__blind = true; window.step(Math.ceil(script.duration / 16 * 0.6)); box.destroy();
      } catch (e) { bad.push(k + ' ' + String(e.stack).slice(0, 200)); }
    }
    window.__blind = false; return bad;
  });
  ok('every loop runs from end to end', all.length === 0, all);
}
ok('no errors', errs.length === 0, errs.slice(0, 3).join(' | ').slice(0, 900));
await b.close(); process.exit(bad ? 1 : 0);
