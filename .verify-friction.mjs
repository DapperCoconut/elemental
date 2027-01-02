// Friction. node .verify-friction.mjs <base|fault|susp|cut|clover|pick|park|burn|tag|bot|botup|net|look>, against the dev server on :5173. Parts run side by side (four at a time).
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'fs';
const part = process.argv[2] ?? 'base', out = process.env.OUT ?? '.';
const b = await puppeteer.launch({ executablePath: process.env.HOME + '/.cache/ms-playwright/chromium_headless_shell-1228/chrome-headless-shell-linux64/chrome-headless-shell', args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'], defaultViewport: part === 'look' ? { width: 1920, height: 1280 } : { width: 960, height: 640 }, protocolTimeout: 60000 });
const page = await b.newPage(), errs = [];
let bad = 0;
const ok = (name, pass, info) => { if (!pass) bad++; console.log(pass ? 'ok  ' : 'FAIL', name, JSON.stringify(info) ?? ''); };
page.on('pageerror', (e) => errs.push(e.message + ' ' + (e.stack ?? '').split('\n').slice(1, 4).join(' < ')));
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
});
// A step: the arena `A`, the kit `K`, the player's side `S`. `run(n)` steps with both pinned; `took` is what the foe was dealt, before mitigation.

// A step: the arena `A`, the kit `K`, the player's side `S`. `run(n)` steps with both pinned; `skate(points, speed)` walks the player along a path; `took` is what the foe was dealt, before mitigation.
const DUEL = { elementId: 'friction', enemyElementId: 'fire', difficulty: 3 };
const at = (js, d = DUEL) => page.evaluate(({ js, d }) => new Function('d', `
  const A = window.go('ArenaScene', d), K = A.kits.get('friction'), me = A.player, foe = A.npc, S = K.sides.player, N = K.sides.npc, B = K.api.bounds, now = () => A.time.now;
  const ptr = A.input.activePointer; const put = (x, y) => { ptr.x = ptr.position.x = x; ptr.y = ptr.position.y = y; ptr.updateWorldPoint(A.cameras.main); return [ptr.worldX, ptr.worldY]; };
  const aim = (x, y) => { const [ax, ay] = put(0, 0), [bx, by] = put(1000, 1000); put((x - ax) / (bx - ax) * 1000, (y - ay) / (by - ay) * 1000); };
  const gear = (who, slots, focus = '') => { const a = K.api, h = a.hasUpgrade.bind(a), hf = a.hasFocus.bind(a);
    Object.defineProperty(a, 'hasUpgrade', { configurable: true, value: (o, s) => (o === who ? slots.includes(s) : h(o, s)) });
    Object.defineProperty(a, 'hasFocus', { configurable: true, value: (o, id) => (o === who ? id === 'friction-' + focus : hf(o, id)) }); };
  gear('player', []); gear('npc', []);
  const master = (who, on = true) => { const a = K.api; Object.defineProperty(a, who === 'player' ? 'masteryOn' : 'npcMasteryOn', { configurable: true, value: () => on }); Object.defineProperty(a, who === 'player' ? 'masteryBind' : 'npcMasteryBind', { configurable: true, value: () => (on ? 'fric-tag' : null) }); };
  master('player', false); master('npc', false);
  let took = []; const td = foe.takeDamage.bind(foe); foe.takeDamage = (n, o) => { took.push(n); return td(n, o); };
  const pin = { me: [300, 320], foe: [700, 500] };
  const run = (n, each) => { window.__blind = true; for (let i = 0; i < n; i++) { for (const [f, p] of [[me, pin.me], [foe, pin.foe]]) { if (p) f.body.reset(...p); f.hp = f.maxHp; } if (i === n - 1) window.__blind = false; window.step(1); if (each?.(i)) break; } };
  const skate = (pts, v = 300) => { for (let i = 1; i < pts.length; i++) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / (v * 0.016))); for (let k = 1; k <= n; k++) { pin.me = [x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n]; run(1); } } };
  const fresh = (x = 300, y = 320) => { S.trail = []; S.zones = []; S.blasts = []; S.bombs = []; S.lastX = NaN; pin.me = [x, y]; run(2); took = []; };
  const cast = (id, x, y = 320) => me.castAbility(id, K.api.buildPlayerContext(x, y));
  const setKey = (name, k) => Object.defineProperty(K.api, name, { configurable: true, get: () => k });
  const still = () => { foe.doAI = () => null; }; if (d.elementId === 'friction') still();
  aim(500, 320); run(20); took = []; ` + js)(d), { js, d }).catch((e) => { errs.push('step: ' + e.message.split('\n').slice(0, 4).join(' < ')); return null; });
const ALL = `['click', 'e', 'r', 'f', 'q']`;

if (part === 'base') {
  let r = await at(`pin.foe = [360, 380]; fresh(); skate([[300, 320], [420, 320], [420, 440], [300, 440], [300, 300]]); const loop = took[0]; fresh(200, 200); skate([[200, 200], [500, 200]]); pin.me = [500, 200]; const n0 = S.trail.length; run(600); const n1 = S.trail.length; run(200); return { loop, n0, n1, n2: S.trail.length, cx: B.centerX, b: [B.left, B.right, B.top, B.bottom], hp: me.maxHp };`);
  ok('a loop deals 44; scratches last 12s', r && r.loop === 44 && r.n0 > 15 && r.n1 > 0 && r.n2 <= 1, r);
  r = await at(`pin.foe = [340, 340]; fresh(); pin.me = null; me.body.reset(300, 320); const q = cast('fric-eight', 500); run(45); return { q, took: took.slice(), x: Math.round(me.x), blasts: S.zones.length, r: S.zones.map((z) => Math.round(z.r)) };`);
  ok('the fat 8 cuts for 10 and both lobes blow for 44', r && r.took.includes(10) && r.took.includes(44) && Math.abs(r.x - 300) < 3 && r.blasts === 2, r);
  r = await at(`pin.me = null; me.body.reset(B.left + 90, 320); pin.foe = [B.left + 30, B.top + 60]; took = []; const q = cast('fric-grind', B.left, 0); run(50); return { q, x: me.x - B.left, y: me.y - B.top, took };`);
  ok('a wall is ground to its corner, which bursts', r && r.q && r.x < 30 && r.y < 90 && r.took.includes(30) && r.took.includes(3), r);
}
if (part === 'fault') {
  let r = await at(`const X = B.centerX; pin.foe = [X + 70, 320]; fresh(X - 60, 250); me.ultCharge = 1e4; const q = cast('fric-fault', X); run(30); const open = took.slice(); took = [];
    skate([[X - 60, 250], [X + 130, 250], [X + 130, 390], [X - 40, 390]]); const first = took[0], z = S.zones[0], bombs = S.bombs.length, stays = !!S.fault; took = []; run(75); const after = took.slice(); const left = S.trail.length; skate([[X - 40, 390], [X - 130, 390], [X - 130, 250], [X + 40, 250]]); const again = S.zones.length;
    const t0 = S.fault.born; run(400); return { q, open, first, magma: z?.magma, bombs, stays, after, left, again, lasts: !S.fault };`);
  ok('a loop closed on the fault: 85, packed with magma, 7 clods', r && r.q && r.first === 85 && r.magma && r.bombs === 7 && r.stays, r);
  ok('clods hit for 22, 3 a body at most, and the pool burns for 8', r && r.after.filter((n) => n === 22).length <= 3 && r.after.includes(8), r?.after);
  ok('the fault can be used again, and goes', r && r.again >= 2 && r.lasts, r);
  r = await at(`const X = B.centerX; me.ultCharge = 1e4; pin.foe = [X + 40, B.top + 60]; fresh(X - 70, 320); cast('fric-fault', X); run(40); pin.me = null; took = []; const q = cast('fric-grind', X, 0); let end = null; run(45, () => { if (!S.dash && !end) end = [Math.round(me.x - X), Math.round(me.y - B.top)]; }); return { q, end, took };`);
  ok('the fault is ground like a wall, to its end', r && r.q && r.end && Math.abs(r.end[0]) < 20 && r.end[1] < 40 && r.took.includes(30), r);
  r = await at(`pin.foe = [860, 560]; fresh(300, 200); skate([[300, 200], [520, 200], [520, 260]]); return { zones: S.zones.length, can: K.canGrind() };`);
  ok('with no fault up, the middle is just floor', r && r.zones === 0 && !r.can, r);
}
if (part === 'susp') {
  const r = await at(`const go = (wait) => { me.resetCooldown('fric-slide'); S.idleSince.clear(); pin.me = [300, 320]; pin.foe = [420, 320]; run(wait); pin.me = null; took = []; const k = K.suspense('player', 'fric-slide'); cast('fric-slide', 700); const v = S.dash.vx; run(4); const cd = me.cooldownScales.get('fric-slide'); let x = 0; run(20, () => { x = Math.max(x, me.x); return !S.dash; }); return { k, v: Math.round(v), cd, hit: Math.max(...took), x: Math.round(me.x) }; };
    const bare = go(400); gear('player', ['click']); const quick = go(3), half = go(165), full = go(400); S.idleSince.set('fric-eight', now() - 9e3); S.eight.n = 2; S.eight.prog = 0; pin.me = [300, 320]; pin.foe = [340, 340]; run(3); took = []; cast('fric-eight', 500); run(40); const eight = [took.slice(), S.eight.prog]; const q = K.suspense('player', 'fric-fault'); return { bare, quick, half, full, eight };`);
  ok('without it, waiting is worth nothing', r && r.bare.k === 0 && r.bare.hit === 6 && r.bare.cd === 1, r?.bare);
  ok('it fills while ready and unused', r && r.quick.k === 0 && r.half.k > 0.35 && r.half.k < 0.65 && r.full.k === 1, r);
  ok('full: twice the damage, half again the speed, 40% off the cooldown', r && r.full.hit === 12 && r.full.v > r.bare.v * 1.45 && Math.abs(r.full.cd - 0.6) < 0.01, r?.full);
  ok('an 8: cut 20, lobes 66, a start on the next charge', r && r.eight[0].includes(20) && r.eight[0].includes(66) && r.eight[1] > 2000, r?.eight);
}
if (part === 'cut') {
  const r = await at(`const e = { isDown: false, _justDown: false }; setKey('eKey', e); const tap = (on) => { e.isDown = on; e._justDown = on; }; pin.foe = [470, 330]; fresh(400, 250); tap(true); run(1); const none = !!S.cutting; tap(false); run(2);
    gear('player', ['e']); fresh(400, 250); tap(true); run(1); const on = !!S.cutting, slow = K.getPlayerSpeedMult(); skate([[400, 250], [430, 320], [400, 400]], 140); tap(false); run(2); const cuts = S.cuts.length, pts = S.cuts[0]?.pts.length;
    took = []; skate([[400, 400], [540, 400], [540, 250], [380, 250]]); const loop = took[0], magma = S.zones[0]?.magma; took = []; skate([[380, 250], [540, 250], [540, 400], [390, 400]]); const twice = took.filter((n) => n === 44).length, kept = S.cuts.length;
    for (const x of [200, 250]) { fresh(x, 200); tap(true); run(1); skate([[x, 200], [x, 330]], 140); tap(false); run(2); } const most = S.cuts.length, first = Math.round(S.cuts[0].pts[0].x);
    pin.me = null; me.body.reset(215, 260); took = []; run(3); const can = K.canGrind(); tap(true); run(3); tap(false); run(2); const ground = S.dash?.kind; run(40); return { none, on, slow, cuts, pts, loop, magma, twice, kept, most, first, can, ground, end: [Math.round(me.x), Math.round(me.y)] };`);
  ok('E in the open does nothing without it; with it, it cuts, slowly', r && !r.none && r.on && r.slow < 0.75 && r.cuts === 1 && r.pts > 8, r);
  ok('loops close on the cut again and again and it stays', r && r.loop === 44 && !r.magma && r.twice >= 1 && r.kept === 1, r);
  ok('two at most, the oldest goes; a tap next to one grinds it', r && r.most === 2 && r.first === 200 && r.can && r.ground === 'grind', r);
}
if (part === 'clover') {
  const r = await at(`const k = { isDown: false, _justDown: false }; setKey('rKey', k); const go = () => { K.reset(); const S = K.sides.player; S.lastHp = -1; pin.me = null; me.body.reset(400, 320); window.step(2); me.resetCooldown('fric-eight'); const n = S.eight.n, angs = []; let last = null; k._justDown = true; for (let i = 0; i < 120; i++) { window.step(1); if (S.dash && S.dash !== last) { last = S.dash; angs.push(Math.round(S.dash.ang * 180 / Math.PI)); } if (i === 12) k._justDown = true; } return { n, angs, zones: S.zones.length, x: Math.round(me.x), y: Math.round(me.y) }; };
    aim(700, 320); const bare = go(); gear('player', ['r']); const up = go(); return { bare, up };`);
  ok('plain: 2 charges, and a press in the middle is lost', r && r.bare.n === 2 && r.bare.angs.length === 1, r?.bare);
  ok('clover: 3 charges, the second a quarter round, four leaves blow', r && r.up.n === 3 && r.up.angs.length === 2 && r.up.angs[1] - r.up.angs[0] === 90 && r.up.zones === 4 && Math.abs(r.up.x - 400) < 4, r?.up);
}
if (part === 'pick') {
  const r = await at(`const ab = foe.element.abilities.map((a) => a.id); const go = () => { K.reset(); const S = K.sides.player; foe.clearAllCooldowns(); foe.ultCharge = 300; pin.me = [300, 320]; pin.foe = [340, 320]; run(3); const n = S.dance.n; me.putOnCooldown('fric-grind'); const t0 = me.readyForMs('fric-grind'); const g0 = me.getCooldownRatio('fric-grind'); cast('fric-dance', 340); run(40); return { n, mine: +(me.getCooldownRatio('fric-grind') - g0).toFixed(2), theirs: ab.map((id) => +foe.getCooldownRatio(id).toFixed(2)), ult: Math.round(foe.ultCharge) }; };
    const bare = go(); gear('player', ['f']); const up = go(); return { ab, bare, up };`);
  ok('plain: 2 charges, only ours come back', r && r.bare.n === 2 && r.bare.mine > 0.3 && r.bare.theirs.slice(1, 4).every((x) => x === 1), r?.bare);
  ok('Pickpocket: 3 charges, every ability of theirs but the click pushed back', r && r.up.n === 3 && r.up.mine > 0.3 && r.up.theirs[0] === 1 && r.up.theirs[1] < 1 && r.up.theirs[2] < 1, r?.up);
}
if (part === 'park') {
  const r = await at(`gear('player', ['q']); me.ultCharge = 1e4; const X = B.centerX; pin.foe = [X + 70, 320]; fresh(X + 20, B.top + 60); cast('fric-fault', X); run(40); const P = S.fault.park, m = P.berms[0]; const k = (n) => { const o = { isDown: false }; setKey(n + 'Key', o); return o; }; const w = k('w'), a = k('a'), s = k('s'), D = k('d');
    const a0 = m.a0 + 0.1; pin.me = null; me.body.reset(m.x + Math.cos(a0) * m.r - 6, m.y + Math.sin(a0) * m.r - 16); S.trail = []; S.glide = { x: 250, y: 60 }; D.isDown = true; S.zones = []; took = []; let rode = 0, out = 0; const path = []; window.__blind = true;
    for (let i = 0; i < 130; i++) { foe.body.reset(X + 70, 320); foe.hp = foe.maxHp; window.step(1); if (S.ride) { rode++; out = Math.max(out, Math.abs(Math.hypot(me.x - m.x, me.y + 16 - m.y) - m.r)); } if (i % 12 === 0) path.push([Math.round(me.x - X), Math.round(me.y)]); } window.__blind = false; window.step(1);
    const ride = { rode, out: Math.round(out), path, v: Math.round(Math.hypot(S.glide.x, S.glide.y)), magma: took.includes(85) }; D.isDown = false; const bar = P.bars[1].pts; me.body.reset(bar[1].x - 30, bar[1].y); S.ride = null; S.glide = { x: 0, y: 0 }; run(2); const can = K.canGrind(); me.resetCooldown('fric-grind'); cast('fric-grind', bar[1].x, 600); const end = bar[bar.length - 1]; let miss = null; run(40, () => { if (!S.dash && miss === null) miss = Math.round(Math.hypot(me.x - end.x, me.y + 16 - end.y)); });
    run(600); return { ride, can, miss, over: !S.fault, berms: P.berms.length, mirrored: P.berms.every((q) => P.berms.some((z) => Math.abs(z.x + q.x - 2 * X) < 1 && z.y === q.y && z.r === q.r)) };`);
  ok('a berm carries you round it holding one key', r && r.ride.rode > 15 && r.ride.out < 30, r?.ride);
  ok('the bars are ground, and the park goes with the fault', r && r.can && r.miss !== null && r.miss < 10 && r.over && r.mirrored, r);
}
if (part === 'burn') {
  // The pinned body has no speed of its own, and momentum reads it: say what the keys would.
  const r = await at(`K.playerVelocity = () => ({ vx: 300, vy: 0 }); const lap = (secs) => { const n = Math.round(secs / 0.016); let top = 0, wiped = 0, was = 0; const t0 = now(); for (let i = 0; i < n; i++) { const a = i * 0.02; pin.me = [300 + 220 * (((i * 5) % 440 < 220 ? (i * 5) % 220 : 220 - (i * 5) % 220)) / 220, 200]; S.trail.length > 3 && !K.keep && (S.trail = S.trail.slice(-3)); run(1); top = Math.max(top, S.momentum); if (was > 1 && S.momentum < 0.1) wiped = (now() - t0) / 1000; was = S.momentum; } return { top: +top.toFixed(2), wiped }; };
    pin.foe = [860, 560]; const bare = lap(7); S.momentum = 0; S.redMs = 0; master('player'); const up = lap(13);
    S.momentum = 1.25; S.redMs = 4000; pin.foe = [360, 380]; fresh(); S.momentum = 1.25; S.redMs = 4000; took = []; skate([[300, 320], [420, 320], [420, 440], [300, 440], [300, 300]], 600); const loop = took[0], after = [S.momentum, S.redMs]; fresh(); S.momentum = 1.2; S.redMs = 0; pin.foe = [400, 330]; skate([[300, 320], [500, 320]], 600); const hot = S.trail.filter((p) => p.hot).length; took = []; pin.me = [500, 320]; run(60); return { bare, up, loop, after, hot, dot: took.filter((n) => n === 3).length };`);
  ok('plain: momentum stops at full', r && r.bare.top === 1 && !r.bare.wiped, r?.bare);
  ok('Burnout: into the red, and a wipe-out 5s later', r && r.up.top === 1.3 && r.up.wiped > 9 && r.up.wiped < 11.5, r?.up);
  ok('in the red a loop deals 66 and spends the heat; scratches burn', r && r.loop === 66 && r.after[0] < 1 && r.after[1] === 0 && r.hot > 5 && r.dot >= 1 && r.dot <= 3, r);
}
if (part === 'tag') {
  const r = await at(`const no = K.doTag('player'); master('player'); pin.me = [360, 364]; pin.foe = [860, 560]; run(2); const kinds = new Set(); let prev = -1, twice = 0; for (let i = 0; i < 30; i++) { S.tagAt = 0; K.doTag('player'); const k = S.tags[S.tags.length - 1].kind; kinds.add(k); if (k === prev) twice++; prev = k; } const cd = K.doTag('player');
    while (S.tags.length > 2) S.tags.pop().gfx.destroy(); const b0 = K.tagBuff('player'); pin.foe = [390, 390]; fresh(); S.momentum = 0; skate([[300, 320], [420, 320], [420, 440], [300, 440], [300, 300]]); const loop = took[0], b1 = K.tagBuff('player'), sp = K.getPlayerSpeedMult() / (1 + 0.45 * S.momentum); run(2); const cm = me.tagCooldownMult; took = []; K.hit('player', foe, 20); const hit = took[0]; pin.me = [300, 300]; run(520); return { no, kinds: kinds.size, twice, cd, b0, loop, b1, sp, cm, hit, later: K.tagBuff('player').n, tags: S.tags.length, back: me.tagCooldownMult };`);
  ok('only with the mastery; five pieces, never the same twice; a cooldown', r && !r.no && r.kinds === 5 && r.twice === 0 && !r.cd, r);
  ok('a loop round two: both pay, 40% damage, 30% speed, 30% cooldowns', r && r.b0.n === 0 && r.b1.n === 2 && r.hit === 28 && Math.abs(r.sp - 1.3) < 0.01 && Math.abs(r.cm - 0.7) < 0.01, r);
  ok('it runs out and the tags stay', r && r.later === 0 && r.tags === 2 && r.back === 1, r);
}
const WATCH = `me.isInvincible = true; const seen = {}; const note = (k, v) => { if (v) seen[k] = (seen[k] ?? 0) + 1; }; const wrap = (m) => { const f = K[m].bind(K); K[m] = (o, ...a) => { const r = f(o, ...a); if (o === 'npc' && r !== false) { note(m, 1); if (m === 'enclose' && a[1]) note('magma', 1); if (m === 'spend' && r > 0.3) note('held', 1); } return r; }; }; ['enclose', 'cornerBurst', 'doDance', 'doEight', 'doTag', 'spend', 'lift', 'addCut', 'encircle'].forEach(wrap);
    window.__blind = true; for (let i = 0; i < 3800; i++) { me.hp = me.maxHp; foe.hp = foe.maxHp; foe.ultCharge = i % 1200 < 60 ? 1e4 : 0; me.body.reset(480 + Math.sin(i / 90) * 120, 320 + Math.cos(i / 70) * 80); window.step(1); note('boost', K.tagBuff('npc').n); note('clover', N.zones.length >= 4); if (foe.x < B.left || foe.x > B.right || foe.y < B.top || foe.y > B.bottom) (seen.outside ??= []).push([i, Math.round(foe.x), Math.round(foe.y), N.dash?.kind ?? (N.jump ? 'jump' : ''), !!N.cutting, Math.round(foe.body.velocity.x), Math.round(foe.body.velocity.y)].join('/')); } window.__blind = false; window.step(1); return seen;`;
if (part === 'bot' || part === 'botup') {
  const up = part === 'botup';
  const r = await at((up ? `gear('npc', ${ALL}); master('npc'); ` : '') + WATCH, { elementId: 'fire', enemyElementId: 'friction', difficulty: 5 });
  for (const k of ['enclose', 'magma', 'cornerBurst', 'doDance', 'doEight', ...(up ? ['doTag', 'held', 'lift', 'addCut', 'boost', 'clover'] : [])]) ok('the bot plays: ' + k, r?.[k] > 0, r?.[k] ?? 0);
  ok('and stays in the arena', r && !r.outside, r?.outside ?? 0);
}
if (part === 'net') {
  let r = await at(`const sent = []; Object.defineProperty(K.api, 'isOnline', { configurable: true, get: () => true }); Object.defineProperty(K.api, 'broadcast', { configurable: true, value: (id) => sent.push(id) }); gear('player', ${ALL}); master('player'); pin.foe = [360, 380]; fresh();
    skate([[300, 320], [420, 320], [420, 440], [300, 440], [300, 300]]); K.startCut('player'); skate([[300, 300], [300, 180]]); K.endCut('player'); K.doTag('player'); S.idleSince.set('fric-slide', 1); cast('fric-slide', 700); pin.foe = [330, 200]; run(30); S.dance.n = 2; cast('fric-dance', 330); run(40); return sent.map((s) => s.slice(0, 60));`);
  for (const k of ['frc-lp:0:', 'frc-ct:1:', 'frc-ct:2:', 'frc-tg:', 'frc-su:', 'frc-st:1500']) ok('the owner tells: ' + k, r?.some((s) => s.startsWith(k)), r?.find((s) => s.startsWith(k)));
  ok('no message is long', r && r.every((s) => s.length <= 400), r?.length);
  r = await at(`Object.defineProperty(K.api, 'isOnline', { configurable: true, get: () => true }); let hurt = 0; const t2 = me.takeDamage.bind(me); me.takeDamage = (n, o) => { hurt += n; return t2(n, o); }; foe.netGhost = true; foe.doAI = () => null; gear('npc', ${ALL}); master('npc'); pin.me = [500, 320]; pin.foe = [700, 320]; run(5); hurt = 0; const W = K.api.width;
    K.replayNet('frc-lp:1:7:400,250,520,250,520,390,400,390'); const z = N.zones[0], bombs = N.bombs.map((b) => Math.round(b.x)); K.replayNet('frc-ct:1:100,200,100,300'); const mid = !!N.cutting; K.replayNet('frc-ct:2:100,200,100,300'); const cut = N.cuts[0]?.pts[0].x; K.replayNet('frc-tg:3:200:300'); const tag = N.tags[0]; const g0 = me.getCooldownRatio(me.element.abilities[1].id); K.replayNet('frc-st:1500'); const g1 = me.getCooldownRatio(me.element.abilities[1].id);
    K.doFault('npc'); K.doSlide('npc', 300, 320); K.replayNet('frc-su:100'); const su = N.dash?.susp; run(30); K.doEight('npc', 300, 320); run(50); return { W, zx: z && Math.round(z.cx), magma: z?.magma, bombs, mid, done: !N.cutting, cut, tag: tag && [tag.x, tag.kind], g0, g1, su, hurt, x: foe.x };`, { elementId: 'fire', enemyElementId: 'friction', difficulty: 3 });
  ok('the other machine draws it all, flipped, and decides nothing', r && r.zx === r.W - 460 && r.magma && r.bombs.length === 7 && r.mid && r.done && r.cut === r.W - 100 && r.tag.join() === [r.W - 200, 3].join() && r.su === 1 && r.hurt === 0 && r.x === 700, r);
  ok('but a theft lands on our own cooldowns', r && r.g0 === 1 && r.g1 < 1, [r?.g0, r?.g1]);
}
if (part === 'look') {
  mkdirSync(out, { recursive: true });
  const shot = (n, x = 0, y = 0, w = 960, h = 640) => page.screenshot({ path: `${out}/friction-${n}.png`, clip: { x: x * 2, y: y * 2, width: w * 2, height: h * 2 } });
  const Q = `const X = B.centerX; me.ultCharge = 1e4; pin.foe = [X + 70, 320]; fresh(X - 60, 250); cast('fric-fault', X); run(30);`;
  await at(`gear('player', ${ALL}); ${Q} skate([[X - 60, 250], [X + 130, 250], [X + 130, 390], [X - 4, 390]]); run(20); return 1;`); await shot('magma');
  await at(`gear('player', ${ALL}); master('player'); pin.foe = [700, 420]; fresh(150, 300); K.startCut('player'); skate([[150, 300], [260, 230], [380, 260], [420, 360]], 200); K.endCut('player'); skate([[420, 360], [330, 420]]); for (let i = 0; i < 5; i++) K.layTag('player', i, 130 + i * 160, 500); run(40); S.tags[1].until = S.tags[2].until = now() + 5000; S.momentum = 1.25; S.redMs = 2000; skate([[330, 420], [520, 400], [610, 330]], 400); return 1;`); await shot('mastery');
  await at(`gear('player', ${ALL}); pin.me = null; me.body.reset(400, 320); aim(700, 320); cast('fric-eight', 700); run(18); S.nextEight = true; run(40); return 1;`); await shot('clover', 220, 160, 400, 320);
  await at(`gear('player', ${ALL}); pin.foe = [560, 320]; pin.me = [400, 320]; run(300); return 1;`); await shot('suspense');
}
ok('no errors', errs.length === 0, errs.slice(0, 3).join(' | ').slice(0, 900));
b.process()?.kill('SIGKILL');
process.exit(bad ? 1 : 0);
