// Laser and its upgrades. node .verify-laser.mjs <base|pulse|parts|trap|phase|lock|bot|net|look>, against the dev server on :5173. Parts run side by side (three or four at a time).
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
const DUEL = { elementId: 'laser', enemyElementId: 'fire', difficulty: 3 };
const at = (js, d = DUEL) => page.evaluate(({ js, d }) => new Function('d', `
  const A = window.go('ArenaScene', d), K = A.kits.get('laser'), me = A.player, foe = A.npc, S = K.sides.player, N = K.sides.npc;
  const ptr = A.input.activePointer; const put = (x, y) => { ptr.x = ptr.position.x = x; ptr.y = ptr.position.y = y; ptr.updateWorldPoint(A.cameras.main); return [ptr.worldX, ptr.worldY]; };
  const aim = (x, y) => { const [ax, ay] = put(0, 0), [bx, by] = put(1000, 1000); put((x - ax) / (bx - ax) * 1000, (y - ay) / (by - ay) * 1000); };
  const gear = (who, slots, focus = '') => { const a = K.api, h = a.hasUpgrade.bind(a), hf = a.hasFocus.bind(a);
    Object.defineProperty(a, 'hasUpgrade', { configurable: true, value: (o, s) => (o === who ? slots.includes(s) : h(o, s)) });
    Object.defineProperty(a, 'hasFocus', { configurable: true, value: (o, id) => (o === who ? id === 'laser-' + focus : hf(o, id)) }); };
  gear('player', []); gear('npc', []);
  let took = []; const td = foe.takeDamage.bind(foe); foe.takeDamage = (n, o) => { took.push(n); return td(n, o); };
  const sum = () => { const v = took.reduce((x, y) => x + y, 0); took = []; return v; };
  const pin = { me: [300, 320], foe: [500, 320] };
  const run = (n, each) => { window.__blind = true; for (let i = 0; i < n; i++) { for (const [f, p] of [[me, pin.me], [foe, pin.foe]]) { if (p) f.body.reset(...p); f.hp = f.maxHp; } if (i === n - 1) window.__blind = false; window.step(1); if (each?.(i)) break; } };
  aim(500, 320); run(20); took = []; ` + js)(d), { js, d }).catch((e) => { errs.push('step: ' + e.message.split('\n').slice(0, 4).join(' < ')); return null; });
const ALL = `['click', 'e', 'r', 'f', 'q']`;

if (part === 'base') {
  const r = await at(`const p0 = [me.x, me.y]; pin.me = null; K.doPhoton('player', 800, 320); const step = me.x - p0[0]; me.body.reset(700, 320); K.doPhoton('player', 940, 320); const b = K.api.bounds, bounced = Math.round(me.x);
    pin.me = [300, 320]; run(3); took = []; K.doSplice('player', 500, 320); run(3); const hit = took[0]; const rail = K.railGfx.depth > K.playerAvatar.extras.depth; pin.foe = [340, 320]; run(2); S.splicerAng = 0; took = []; run(12); return { step, bounced, right: b.right, hit, rail, hug: took.length };`);
  ok('Photon Step goes twice as far and still bounces', r && Math.abs(r.step - 460) < 2 && Math.abs((r.right - 700) + (r.right - r.bounced) - 460) < 60, r);
  ok('the Splicer hits for 5, up close too, and its gun is over the rig', r && r.hit === 5 && r.rail && r.hug >= 1, r);
}
if (part === 'pulse') {
  const r = await at(`const bare = S.pulsers.length; gear('player', ['click']); run(2); const n = S.pulsers.filter(Boolean).length; const u0 = S.pulsers.map((p) => p.u); const b = K.api.bounds;
    const put1 = () => { S.pulsers = [{ wall: 2, u: (400 - b.left) / b.width, born: 0, until: 1e12, flashAt: 0 }, null, null, null]; }; put1(); const ang = Math.atan2(b.top - 320, 100);
    const m = K.muzzle('player', ang); const tr = K.trace('player', m.x, m.y, ang, 'click'); const h = tr.hits.find((q) => q.f === foe); const d1 = K.hitDamage('player', 'click', h); gear('player', []); const d0 = K.hitDamage('player', 'click', K.trace('player', m.x, m.y, ang, 'click').hits.find((q) => q.f === foe));
    gear('player', ['click']); S.pulsers = []; run(900); const moved = S.pulsers.filter((p) => !u0.includes(p.u)).length; return { bare, n, pow: h.power, d0, d1, seg: tr.segs.map((q) => q.power), moved };`);
  ok('four on the walls, moving on', r && r.bare === 0 && r.n === 4 && r.moved === 4, r);
  ok('a laser off one is charged from there on', r && r.pow === 1 && r.d1 === Math.round(r.d0 * 1.25) && r.seg[0] === 0 && r.seg[1] === 1, r);
}
if (part === 'parts') {
  let r = await at(`pin.foe = [700, 480]; run(2); K.doField('player', 420, 150); const no = K.reformField('player', 500, 320); gear('player', ['e']); const yes = K.reformField('player', 500, 320); run(20); const bits = K.partsNow(S.flight); const p = bits[0]; const a = Math.atan2(p.y - 320, p.x - 300);
    const m = K.muzzle('player', a); const tr = K.trace('player', m.x, m.y, a, 'click'); took = []; const hp = me.hp; K.fire('player', a); const dealt = took.slice(), self = hp - me.hp; const last = tr.segs[tr.segs.length - 1], prev = tr.segs[tr.segs.length - 2];
    run(50); const fd = K.fields.find((f) => f.kind === 'rect'); return { no, yes, chained: tr.chained, legs: tr.segs.length, main: Math.max(...dealt), self, kind: fd && [fd.x, fd.y, fd.len, fd.wid].map(Math.round), left: fd && fd.until - A.time.now, n: K.fields.length, aimed: Math.abs(Math.atan2(480 - prev.y1, 700 - prev.x1) - Math.atan2(last.y1 - last.y0, last.x1 - last.x0)) };`);
  ok('E again: a laser off one part visits all nine and lands at x4', r && !r.no && r.yes && r.chained && r.legs === 10 && r.main === 32 && r.self === 0 && r.aimed < 0.01, r);
  ok('then it is a long rectangle in front of the caster', r && r.kind?.join() === '486,320,300,96' && r.n === 1 && r.left > 2500, r);
  r = await at(`gear('player', ['e']); pin.foe = [500, 335]; run(2); K.doField('player', 420, 150); K.reformField('player', 500, 320); run(62); const fd = K.fields[0]; const out = []; let back = 0, near = 0, inside = true;
    for (let i = -20; i <= 20; i++) { const a = i / 80; const m = K.muzzle('player', a); const tr = K.trace('player', m.x, m.y, a, 'click'); if (!tr.fields.length) continue; out.push(tr.hits.filter((h) => h.f === foe).length); const s = tr.segs.slice(1, 7), g = tr.segs.findIndex((q, j) => j > 6 && Math.abs(q.x1 - fd.x) > 151), e = tr.segs[g]; if (e && Math.abs(e.x0 - 336) < 1) near++;
      for (const q of s) { const c = Math.abs(q.x1 - fd.x) < 151 && Math.abs(q.y1 - fd.y) < 49; if (!c) inside = false; } if (tr.hits.some((h) => h.f === me)) back++; } return { shots: out.length, hits: out, inside, back, near };`);
  ok('a laser bounces about inside it and it does not come straight back at you', r && r.shots > 10 && r.inside && r.back <= 4 && Math.max(...r.hits) >= 3, r);
  r = await at(`gear('player', ['e'], 'lattice'); me.resetCooldown?.('laser-field'); K.doField('player', 420, 150); K.doField('player', 600, 150); const two = K.fields.length; K.reformField('player', 620, 200); run(62); const kinds = K.fields.map((f) => f.kind).sort(); me.body.reset(930, 320); pin.me = [930, 320]; run(1); K.doField('player', 700, 200); K.reformField('player', 958, 320); const t = S.flight?.to; const b = K.api.bounds; return { two, kinds, edge: t && [t.x - t.len / 2 >= b.left, t.x + t.len / 2 <= b.right + 0.01] };`);
  ok('Lattice keeps the other one; by a wall it stays in the arena', r && r.two === 2 && r.kinds.join() === 'circle,rect' && r.edge?.every(Boolean), r);
}
if (part === 'trap') {
  const r = await at(`gear('player', []); pin.foe = [800, 520]; run(2); K.doField('player', 500, 320); K.doTripwire('player', 500, 320); const bare = [!!S.trip, K.traps.length]; S.trip = null; gear('player', ['r']); K.doTripwire('player', 500, 320); const laid = [!!S.trip, K.traps.length, K.fields.length]; run(40); const waits = K.traps.length; pin.foe = [600, 320]; took = []; run(3); const sprung = [K.traps.length, K.fields.map((f) => f.kind).join(), took.slice(), K.isMarked(foe, 'player')];
    pin.foe = [520, 380]; run(2); const h = K.fields[0]; const follows = [h.x, h.y]; let sum2 = 0, self = 0; const D = 48; for (let i = 0; i < D; i++) { const a = i / D * 6.2832; const tr = K.trace('player', 520 - Math.cos(a) * 120, 380 - Math.sin(a) * 120, a, 'click'); const inside = tr.hits.filter((q) => q.f === foe); sum2 += inside.reduce((n, q) => n + K.hitDamage('player', 'click', q), 0); const s3 = tr.segs[4]; if (s3 && Math.cos(a) * (s3.x1 - s3.x0) + Math.sin(a) * (s3.y1 - s3.y0) < -0.7 * Math.hypot(s3.x1 - s3.x0, s3.y1 - s3.y0) && !tr.segs[5]) self++; } const shot = sum2 / D; run(200); const gone = K.fields.length;
    K.doField('player', 500, 200); K.doTripwire('player', 20, 200); const viaWire = K.traps.length; S.trip = null; K.traps = []; K.fields = []; K.doTripwire('player', 500, 320); return { bare, laid, waits, sprung, follows, shot, self, gone, viaWire, plain: !!S.trip };`);
  ok('without it, a wire; with it, the field becomes a trap', r && r.bare.join() === 'true,0' && r.laid.join() === 'false,1,0' && r.waits === 1 && r.plain && r.viaWire === 1, r);
  ok('touching it: hurt, marked, shut in a hexagon that follows', r && r.sprung[0] === 0 && r.sprung[1] === 'hex' && r.sprung[2].includes(6) && r.sprung[3] && r.follows.join() === '520,380' && r.gone === 0, r);
  ok('a laser bounces inside the hexagon and leaves away from you', r && r.shot > 28 && r.shot < 60 && r.self === 0, r?.shot);
}
if (part === 'phase') {
  const r = await at(`pin.me = null; pin.foe = [850, 560]; gear('player', []); K.doField('player', 520, 320); K.doPhoton('player', 520, 320); const bare = [Math.round(me.x), K.fields[0].kind]; K.fields = []; gear('player', ['f']); me.body.reset(300, 320); K.doField('player', 520, 320); K.doPhoton('player', 520, 320); const fd = K.fields[0]; const into = [Math.round(me.x), fd.kind, fd.r, K.fields.length]; run(2);
    const on = [K.phased('player'), K.getPlayerSpeedMult(), !!me.laserPhase]; let through = 0; const T = 600; for (let i = 0; i < T; i++) { me.hp = me.maxHp; me.takeDamage(5, { source: foe }); if (me.hp === me.maxHp) through++; } me.hp = me.maxHp;
    let self = 0; for (let i = 0; i < 72; i++) { const a = i / 72 * 6.283, m = K.muzzle('player', a); if (K.trace('player', m.x, m.y, a, 'click').hits.some((h) => h.f === me)) self++; } me.body.reset(120, 120); run(3); const off = [K.phased('player'), K.getPlayerSpeedMult(), !!me.laserPhase]; let self2 = 0; for (let i = 0; i < 72; i++) { const a = i / 72 * 6.283, m = K.muzzle('player', a); if (K.trace('player', m.x, m.y, a, 'click').hits.some((h) => h.f === me)) self2++; } run(330); return { bare, into, on, rate: through / T, self, off, self2, left: K.fields.length };`);
  ok('a step into the field stops there and grows it', r && r.bare.join() === '760,circle' && r.into.join() === '520,phase,130,1' && r.left === 0, r);
  ok('faster, some hits pass, own lasers miss; none of it outside', r && r.on.join() === 'true,1.35,true' && r.rate > 0.32 && r.rate < 0.48 && r.self === 0 && r.off.join() === 'false,1,false' && r.self2 > 0, r);
}
if (part === 'lock') {
  const run1 = (g) => at(`gear('player', ${g}); pin.foe = null; foe.doAI = () => null; foe.body.reset(620, 400); K.doSplice('player', 620, 320); let shots = 0; const L = K.launchMissile.bind(K); K.launchMissile = (o, f) => { shots++; L(o, f); }; took = []; let near = 1e9; const beamGap = () => { const a = S.splicerAng, dx = foe.x - me.x, dy = foe.y - (me.y - 27); return Math.abs(dx * Math.sin(a) - dy * Math.cos(a)); }; const g0 = beamGap(); let first = -1, moved = 0; S.splicerDir = 1e-6;
    run(130, (i) => { foe.body.setVelocity(0, 0); if (shots && first < 0) first = i; }); return { shots, first, x: Math.round(foe.x), y: Math.round(foe.y), g0, g1: beamGap(), burst: took.filter((n) => n === 5).length, flying: S.missiles.length };`);
  const [a, b] = [await run1(`['q']`), await run1(`[]`)];
  ok('half a second in the cone, then missiles that drag them in', a && a.shots >= 3 && a.first >= 25 && a.first <= 40 && a.g1 < a.g0 - 60, a);
  ok('none of it without the upgrade', b && b.shots === 0 && Math.abs(b.g1 - b.g0) < 5, b);
}
if (part === 'bot') {
  const r = await at(`gear('npc', ${ALL}); me.isInvincible = true; const seen = {}; const note = (k, v) => { if (v) seen[k] = (seen[k] ?? 0) + 1; }; const F = K.fire.bind(K); K.fire = (o, a) => { F(o, a); if (o !== 'npc') return; const s = N.beams[N.beams.length - 1].segs; note('charged', s.some((q) => q.power > 0)); note('chained', s.length > 9); };
    window.__blind = true; for (let i = 0; i < 4200; i++) { me.hp = me.maxHp; foe.hp = i % 1400 > 900 ? foe.maxHp * 0.5 : foe.maxHp; foe.ultCharge = i % 1400 < 60 ? 1e4 : 0; me.body.reset(480 + Math.sin(i / 90) * 200, 320 + Math.cos(i / 70) * 120); window.step(1);
      note('flight', N.flight); note('hex', K.fields.some((f) => f.kind === 'hex')); note('phase', K.phased('npc')); note('missile', N.missiles.length); } window.__blind = false; window.step(1); return seen;`, { elementId: 'fire', enemyElementId: 'laser', difficulty: 5 });
  for (const k of ['charged', 'flight', 'chained', 'hex', 'phase', 'missile']) ok('the bot plays: ' + k, r?.[k] > 0, r?.[k] ?? 0);
}
if (part === 'net') {
  let r = await at(`const sent = []; const a = K.api; Object.defineProperty(a, 'isOnline', { configurable: true, get: () => true }); Object.defineProperty(a, 'broadcast', { configurable: true, value: (id) => sent.push(id) }); gear('player', ${ALL}); pin.foe = [620, 440]; run(3); K.doField('player', 420, 150); K.reformField('player', 500, 320); run(20); const p = K.partsNow(S.flight)[0]; K.fire('player', Math.atan2(p.y - 320, p.x - 300)); run(50); pin.foe = [500, 320]; K.doTripwire('player', 500, 320); run(30); K.doSplice('player', 620, 320); run(60); K.swapSplicer('player'); return sent;`);
  const kinds = [...new Set((r ?? []).map((s) => s.split(':')[0]))];
  ok('the owner tells of everything', ['lzr-pu', 'lzr-rf', 'lzr-bm', 'lzr-hx', 'lzr-mk', 'lzr-ms', 'lzr-sw'].every((k) => kinds.includes(k)), kinds);
  r = await at(`Object.defineProperty(K.api, 'isOnline', { configurable: true, get: () => true }); gear('npc', ${ALL}); pin.foe = [660, 320]; pin.me = [340, 440]; run(2); let hurt = 0; const t2 = me.takeDamage.bind(me); me.takeDamage = (n, o) => { hurt += n; return t2(n, o); }; const say = (id) => K.replayNet(id), W = K.api.width;
    say('lzr-pu:0:0:0.300:5000'); say('lzr-pu:1:2:0.200:5000'); const pu = N.pulsers.slice(0, 2).map((p) => [p.wall, p.u]); K.doField('npc', W - 420, 150); say('lzr-rf:420:150:486:320:0.000:300:96'); const fl = [Math.round(N.flight.to.x), N.flight.to.ang]; say('lzr-bm:318,320,420,150,600,440'); K.fire('npc', 1); const bm = N.beams[N.beams.length - 1].segs.map((q) => Math.round(W - q.x1)); run(62); const rect = K.fields.map((f) => f.kind).join();
    K.doTripwire('npc', W - 486, 320); const tr = K.traps.length; say('lzr-hx:486:320'); const hex = [K.traps.length, K.fields.some((f) => f.on === me)]; K.doSplice('npc', 340, 320); const dir = N.splicerDir; say('lzr-sw:0.500:-1'); const sw = [N.splicerAng, N.splicerDir]; pin.me = null; me.body.reset(420, 410); const y0 = me.y; say('lzr-ms'); hurt = 0; run(70); return { pu, fl, bm, rect, tr, hex, dir, sw, hurt, pulled: Math.round(y0 - me.y), left: N.missiles.length, dodge: !!foe.laserPhase };`, { elementId: 'fire', enemyElementId: 'laser', difficulty: 3 });
  ok('the other machine shows it, flipped', r && r.pu.join() === '1,0.3,2,0.8' && Math.abs(r.fl[1] - Math.PI) < 0.01 && r.bm.join() === '420,600' && r.rect === 'rect' && r.tr === 1 && r.hex.join() === '0,true' && r.dir === -1 && Math.abs(r.sw[0] - (Math.PI - 0.5)) < 0.01 && r.sw[1] === 1, r);
  ok('and it decides no damage, but the missile moves its own player', r && r.hurt === 0 && Math.abs(r.pulled) > 5 && r.left === 0, r);
}
if (part === 'look') {
  mkdirSync(out, { recursive: true });
  const shot = (n, x, y, w, h) => page.screenshot({ path: `${out}/laser-${n}.png`, clip: { x: x * 2, y: y * 2, width: w * 2, height: h * 2 } });
  await at(`pin.foe = [700, 200]; aim(560, 330); K.doSplice('player', 560, 330); S.splicerDir = 1e-6; run(24); return 1;`); await shot('gun', 180, 210, 320, 220);
  await at(`gear('player', ['q']); pin.foe = [600, 420]; aim(600, 330); K.doSplice('player', 600, 330); S.splicerDir = 1e-6; run(52); return 1;`); await shot('lock', 200, 170, 520, 330);
  await at(`gear('player', ['click']); const b = K.api.bounds; S.pulsers = [{ wall: 2, u: 0.5, born: 0, until: 1e12, flashAt: -1e9 }, { wall: 0, u: 0.4, born: 0, until: 1e12, flashAt: -1e9 }, null, null]; const px = b.left + b.width / 2; pin.foe = [700, 330]; aim(px, b.top); run(3); K.fire('player', Math.atan2(b.top - 320, px - 300)); run(3); return 1;`); await shot('pulse', 0, 0, 960, 640);
  await at(`gear('player', ['e']); pin.foe = [720, 440]; aim(520, 320); run(2); K.doField('player', 440, 170); K.reformField('player', 520, 320); run(24); const p = K.partsNow(S.flight)[0]; K.fire('player', Math.atan2(p.y - 320, p.x - 300)); run(3); return 1;`); await shot('parts', 220, 90, 560, 400);
  await at(`gear('player', ['e']); pin.foe = [500, 335]; aim(520, 336); run(2); K.doField('player', 440, 170); K.reformField('player', 520, 320); run(66); K.fire('player', 0.22); run(3); return 1;`); await shot('rect', 240, 210, 460, 230);
  await at(`gear('player', ['r']); pin.foe = [800, 540]; aim(500, 320); K.doField('player', 500, 320); K.doTripwire('player', 500, 320); run(50); return 1;`); await shot('trap', 260, 160, 440, 330);
  await at(`gear('player', ['r']); pin.foe = [520, 330]; aim(520, 330); K.doField('player', 500, 320); K.doTripwire('player', 500, 320); run(50); K.fire('player', 0.06); run(3); return 1;`); await shot('hex', 380, 220, 280, 220);
  await at(`gear('player', ['f']); pin.me = null; pin.foe = [800, 540]; K.doField('player', 480, 320); K.doPhoton('player', 480, 320); run(30); S.slipAt = A.time.now; run(4); return 1;`); await shot('phase', 320, 160, 320, 320);
}
ok('no errors', errs.length === 0, errs.slice(0, 3).join(' | ').slice(0, 900));
b.process()?.kill('SIGKILL');
process.exit(bad ? 1 : 0);
