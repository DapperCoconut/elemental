// Bind: links, claw, flog, final, upgrades, mastery. node .verify-bind.mjs <click|link|claw|flog|final|binds|offer|bot|keys|horde|net|modes|codex|look>, against the dev server on :5173. Parts run side by side (three or four at a time).
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'fs';
const part = process.argv[2] ?? 'click', out = process.env.OUT ?? '.';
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
const DUEL = { elementId: 'bind', enemyElementId: 'fire', difficulty: 3 };
const at = (js, d = DUEL) => page.evaluate(({ js, d }) => new Function('d', `
  const A = window.go('ArenaScene', d), K = A.kits.get('bind'), me = A.player, foe = A.npc, S = K.sides.player, N = K.sides.npc;
  const ptr = A.input.activePointer; const put = (x, y) => { ptr.x = ptr.position.x = x; ptr.y = ptr.position.y = y; ptr.updateWorldPoint(A.cameras.main); return [ptr.worldX, ptr.worldY]; };
  const aim = (x, y) => { const [ax, ay] = put(0, 0), [bx, by] = put(1000, 1000); put((x - ax) / (bx - ax) * 1000, (y - ay) / (by - ay) * 1000); };
  const gear = (who, slots, focus = '') => { const a = K.api, h = a.hasUpgrade.bind(a), hf = a.hasFocus.bind(a);
    Object.defineProperty(a, 'hasUpgrade', { configurable: true, value: (o, s) => (o === who ? slots.includes(s) : h(o, s)) });
    Object.defineProperty(a, 'hasFocus', { configurable: true, value: (o, id) => (o === who ? id === 'bind-' + focus : hf(o, id)) }); };
  gear('player', []); gear('npc', []);
  const master = (who, on = true) => { const a = K.api; Object.defineProperty(a, who === 'player' ? 'masteryOn' : 'npcMasteryOn', { configurable: true, value: () => on }); Object.defineProperty(a, who === 'player' ? 'masteryBind' : 'npcMasteryBind', { configurable: true, value: () => (on ? 'bind-offer' : null) }); };
  master('player', false); master('npc', false); S.souls = []; N.souls = []; S.idols = []; N.idols = []; S.curse = 'shackled'; if (K.isBind('npc')) N.curse = 'shackled'; S.nextSoulAt = N.nextSoulAt = Infinity; S.nextIdolAt = N.nextIdolAt = Infinity;
  const soul = (x, y, hp = 60, side = S) => { const o = { id: K.seq++, x, y, nx: x, ny: y, heading: 0, hp, seed: 3, hurtAt: -1e9, claw: 0 }; side.souls.push(o); return o; };
  const idol = (x, y, side = S) => { const o = { id: K.seq++, x, y, born: A.time.now, until: Infinity }; side.idols.push(o); return o; }; const D = (a, b) => Math.hypot(a.x - b.x, a.y - b.y); const R = Math.round; const free = () => { pin.me = null; pin.foe = null; };
  let took = []; const td = foe.takeDamage.bind(foe); foe.takeDamage = (n, o) => { took.push(n); return td(n, o); };
  const sum = () => { const v = took.reduce((x, y) => x + y, 0); took = []; return v; };
  const pin = { me: [300, 320], foe: [500, 320] };
  const run = (n, each) => { window.__blind = true; for (let i = 0; i < n; i++) { for (const [f, p] of [[me, pin.me], [foe, pin.foe]]) { if (p) f.body.reset(...p); f.hp = f.maxHp; } if (i === n - 1) window.__blind = false; window.step(1); if (each?.(i)) break; } };
  aim(500, 320); run(20); took = []; ` + js)(d), { js, d }).catch((e) => { errs.push('step: ' + e.message.split('\n').slice(0, 4).join(' < ')); return null; });
const ALL = `['click', 'e', 'r', 'f', 'q']`;

if (part === 'click') {
  const r = await at(`K.doDaggers('player', 500, 320); run(30); const hit = took.slice(); pin.foe = [500, 560]; run(2); K.doDaggers('player', 900, 320); run(80); const stuck = K.daggers.length; pin.foe = [840, 320]; run(100); took = []; run(120); const spit = took.slice(); K.detonate('player'); took = []; run(30); const pop = took.length;
    const c = soul(300, 400, 1); c.hp = 0; run(1); const corpse = S.corpses.length; const no = K.trySlam('player', 300, 400); gear('player', ['click']); pin.foe = [395, 320]; run(2); took = []; const yes = K.trySlam('player', S.corpses[0].x, S.corpses[0].y, { x: 500, y: 320 }); run(25); const slam = took.slice(); const c9 = soul(300, 500, 1); c9.hp = 0; run(1); const c1 = S.corpses.length; run(330); return { hit, stuck, spit, pop, corpse, no, yes, slam, c1, gone: S.corpses.length, sp: K.getPlayerSpeedMult() };`);
  ok('daggers: 11, stick, spit 4s, burst', r && r.hit.join() === '11' && r.stuck === 1 && r.spit.length && r.spit.every((n) => n === 4) && r.pop >= 3, r);
  ok('a corpse for 5s; slammed only with the upgrade', r && r.corpse === 1 && !r.no && r.yes && r.slam.join() === '28' && r.c1 === 1 && r.gone === 0, r);
  ok('the curse holds at 25%', r && Math.abs(r.sp - 0.75) < 0.001, r?.sp);
}
if (part === 'link') {
  const r = await at(`foe.doAI = () => null; const o = soul(380, 300); soul(800, 100); K.doLink('player', 390, 300); run(2); const linked = S.links.length; const near = S.links[0].soul === o.id; let h0 = me.hp; const s0 = o.hp; me.takeDamage(40, { source: foe }); const mine = h0 - me.hp, its = Math.round(s0 - o.hp); pin.me = null; me.hp = 50; let healed = 0; const he = me.heal.bind(me); me.heal = (n) => { healed += n; return he(n); }; run(1); pin.me = null; for (let i = 0; i < 124; i++) { me.hp = 50; me.body.reset(300, 320); window.step(1); } pin.me = [300, 320]; const heal2s = healed; const left = o.hp; run(600); const dead = !S.links.length;
    const a = soul(360, 260), b = soul(360, 380); K.doLink('player', 360, 260); K.doLink('player', 360, 380); run(1); const moved = [S.links.length, S.shields.length]; S.links = []; gear('player', ['e']); a.hp = b.hp = 60; K.doLink('player', 360, 260); K.doLink('player', 360, 380); run(60); const sh = [S.links.length, S.shields.length, R(D(a, me)), R(D(b, me))];
    const cx = A.buildNpcContext(me.x, me.y); const b0 = a.hp; let hurt = 0; const td2 = me.takeDamage.bind(me); me.takeDamage = (n, q) => { hurt += n; return td2(n, q); }; foe.castAbility(foe.element.abilities[0].id, cx); const shot = A.projectiles.getChildren().filter((p) => p.active).length; run(40); const saved = hurt, bite = b0 - a.hp; a.hp = 0; run(2); return { linked, near, mine, its, heal2s, left, dead, moved, sh, shot, saved, bite, end: S.shields.length };`);
  ok('linked to the nearest; 40 becomes 14 and 14', r && r.linked === 1 && r.near && r.mine === 14 && r.its === 14, r);
  ok('heals about 4 a second and fades', r && r.heal2s >= 7 && r.heal2s <= 9 && r.dead, r);
  ok('relinking moves it; with the upgrade it makes a shield', r && r.moved.join() === '1,0' && r.sh[0] === 0 && r.sh[1] === 1 && r.sh[2] < 130, r);
  ok('the shield eats a shot and bleeds; a dead soul ends it', r && r.shot > 0 && r.saved === 0 && r.bite > 2 && r.end === 0, r);
}
if (part === 'claw') {
  const r = await at(`pin.foe = [850, 560]; run(2); K.doClaw('player', 330, 320); pin.me = [330, 330]; run(20); const grip = !!S.grip; pin.me = null; run(3); const x0 = me.x; K.launch('player', 800, 320); run(26); const jump = R(me.x - x0); run(30);
    pin.me = [200, 500]; run(2); K.doClaw('player', 500, 300); run(18); pin.me = null; K.doLink('player', 510, 300); run(60); const fly = !!S.grip, gap = R(D(me, S.claws[1] ?? S.claws[0])); K.letGo('player'); pin.me = [150, 550]; S.claws = []; run(2);
    K.doClaw('player', 600, 320); run(16); foe.body.reset(600, 325); pin.foe = null; took = []; run(5); const trap = !!S.claws[0].trap, bite = took.slice(); foe.body.reset(700, 325); run(2); const held = R(D(foe, S.claws[0])); run(195); const over = S.claws.length;
    gear('player', ['r']); pin.foe = [850, 560]; run(100); const o = soul(700, 200); K.doClaw('player', 640, 200); run(90); const stuck = !!o.claw; o.hp = 1; run(15); const whisp = S.claws[0]?.whisp; pin.me = [640, 200]; run(4); const weave = [S.weaveUntil > A.time.now, S.whisps, K.getPlayerSpeedMult()]; K.letGo('player'); S.claws = [];
    pin.me = [150, 550]; run(2); K.doClaw('player', 600, 320); run(16); S.claws[0].whisp = true; pin.foe = null; foe.body.reset(600, 325); took = []; run(80); const bites = took.filter((n) => n === 4).length; return { grip, jump, fly, gap, trap, bite, held, over, stuck, whisp, weave, bites, vuln: foe.bindIncomingMult };`);
  ok('grab and launch', r && r.grip && r.jump > 250, r);
  ok('E flies to it', r && r.fly && r.gap < 30, r);
  ok('it traps for 3s, then goes', r && r.trap && r.bite[0] === 8 && r.held <= 22 && r.over === 0, r);
  ok('Whisp Heart: souls die on it, soulweaver', r && r.stuck && r.whisp && r.weave[0] && r.weave[1] >= 6 && Math.abs(r.weave[2] - 0.75 * 1.35) < 0.01, r);
  ok('a whisped trap bites and weakens', r && r.bites >= 2 && Math.abs(r.vuln - 1.25) < 0.01, r);
}
if (part === 'flog') {
  const r = await at(`pin.foe = [420, 320]; run(2); K.bot = () => null; foe.doAI = () => null; took = []; const o = soul(380, 300); K.doFlog('player', 500, 320); const hit = took.slice(), so = o.hp; run(2); const curse = foe.bindSlowMult; const p0 = [foe.x, foe.y]; free(); foe.body.reset(420, 320); foe.body.setVelocity(0, 0); let y = me.y; for (let i = 0; i < 20; i++) { me.x += 0; me.y += 5; window.step(1); foe.body.setVelocity(0, 0); } const drag = R(foe.y - 320); me.x += 300; window.step(1); const tele = R(foe.x - 420); pin.me = [300, 320]; run(260); const over = S.flogs.length; const nt = K.pullTaut('player');
    gear('player', ['f']); pin.foe = [420, 320]; me.hp = 50; run(2); o.hp = 60; o.x = 380; o.y = 300; let healed = 0; me.heal = (n) => { healed += n; }; K.doFlog('player', 500, 320); const vile = [60 - o.hp, healed]; const t1 = K.pullTaut('player'), t2 = K.pullTaut('player'); free(); let far = 0, swing = 0, a0 = 0; me.body.reset(500, 320); foe.body.reset(600, 320); S.flogs[0].px = 600; took = []; let lo = 1e9, hi = 0; for (let i = 0; i < 200; i++) { const a = i / 9; me.x = 480 + Math.cos(a) * 45; me.y = 330 + Math.sin(a) * 45; foe.body.setVelocity(0, 0); window.step(1); if (i > 40) { const d = D(me, foe); lo = Math.min(lo, d); hi = Math.max(hi, d); } if (S.flogs[0]) swing = Math.max(swing, Math.hypot(S.flogs[0].vx, S.flogs[0].vy)); }
    S.flogs[0] && (S.flogs[0].left = 5000); me.x = 850; me.y = 320; foe.body.reset(850, 200); foe.y = 200; if (S.flogs[0]) Object.assign(S.flogs[0], { px: 850, py: 200, vx: 700, vy: 0 }); took = []; for (let i = 0; i < 40; i++) window.step(1); return { hit, so, curse, drag, tele, over, nt, vile, t1, t2, lo: R(lo), hi: R(hi), swing: R(swing), wall: took };`);
  ok('20, shared curse, half legs; souls spared without the upgrade', r && r.hit.join() === '20' && r.so === 60 && Math.abs(r.curse - 0.75 * 0.45) < 0.01, r);
  ok('dragged step for step; a teleport drags nobody', r && Math.abs(r.drag - 100) < 14 && Math.abs(r.tele) < 14 && r.over === 0 && !r.nt, r);
  ok('Vile Flog: soul hurt, you healed; taut once', r && r.vile.join() === '22,6' && r.t1 && !r.t2, r);
  ok('swung at a set distance, and walls hurt', r && r.lo > 125 && r.hi < 175 && r.swing > 200 && r.wall.some((n) => n >= 10), r);
}
if (part === 'final') {
  const r = await at(`foe.doAI = () => null; K.doFinal('player', 500, 320); run(2); const on = !!S.final; const h = me.hp; took = []; me.takeDamage(33, { source: foe }); const lost = h - me.hp; run(2); const back = took.slice(); run(400); const off = !S.final;
    N.final = { f: me, left: 6000, idol: 0, hot: false }; S.final = { f: foe, left: 6000, idol: 0, hot: false }; const mutual = K.finalOn('player') === null && K.finalOn('npc') === null; S.final = N.final = null;
    soul(300, 200); const no = K.pickFinal('player', 300, 200)?.soul; gear('player', ['q']); K.doFinal('player', 300, 200); run(2); const rev = !!S.rev, body = me.bodySections.length; took = []; run(330); const dash = took.filter((n) => n === 18).length, shards = took.filter((n) => n === 4).length; const h2 = me.hp; S.rev.body.takeDamage(12, { source: foe }); const fwd = h2 - me.hp, slow = S.rev.hurtUntil > A.time.now; run(330); return { on, lost, back, off, mutual, no: !!no, rev, body, dash, shards, fwd, slow, end: !S.rev, left: me.bodySections.length, corpse: S.corpses.length };`);
  ok('every hit goes back, for 6s', r && r.on && r.lost === 0 && r.back.join() === '33' && r.off && r.mutual, r);
  ok('a revenant that dashes and barrages', r && !r.no && r.rev && r.body === 1 && r.dash >= 2 && r.shards >= 6, r);
  ok('its wounds are yours, and slow it; then it is gone', r && r.fwd === 12 && r.slow && r.end && r.left === 0 && r.corpse === 1, r);
}
if (part === 'binds') {
  const r = await at(`pin.foe = [800, 560]; const link = (o) => S.links.push({ soul: o.id, idol: 0, hot: false }); const go = () => { S.souls = []; S.links = []; S.shields = []; const a = soul(400, 320); link(a); const b = soul(350, 260), c = soul(350, 380); S.shields.push({ a: b.id, b: c.id, hot: false }); K.shieldSpot = (o, i, e) => ({ x: 350, y: 320 + e * 60 }); run(2); return [S.links[0].hot, S.shields[0].hot]; }; const plain = go(); master('player'); const hot = go(); took = []; pin.foe = [350, 340]; run(60); const burn = took.slice();
    delete K.shieldSpot; pin.foe = [800, 560]; run(2); S.souls = []; S.shields = []; const a = soul(400, 300); S.links = []; link(a); run(2); const alone = S.links[0].hot; const i = idol(330, 340); const tied = K.tieToIdol('player'), none = K.tieToIdol('player'); const b = soul(260, 300); K.doLink('player', 260, 300); run(2); const two = S.links.map((l) => [l.idol === i.id, l.hot]); K.tieToIdol('player'); run(2); const both = S.links.map((l) => l.hot); const h = me.hp; me.takeDamage(40, { source: foe }); const cut = h - me.hp; S.nextIdolAt = 0; run(2); return { plain, hot, burn, alone, tied, none, two, both, cut, idols: S.idols.length };`);
  ok('crossing binds are enhanced, only with the mastery', r && r.plain.join() === 'false,false' && r.hot.join() === 'true,true', r);
  ok('and burn whoever stands in them', r && r.burn.length >= 2 && r.burn.every((n) => n === 7), r?.burn);
  ok('an idol takes them off you; two on one overlap', r && !r.alone && r.tied && !r.none && r.two.length === 2 && r.two[0][0] && !r.two[1][0] && r.both.join() === 'true,true' && r.cut === 7 && r.idols === 2, r);
}
if (part === 'offer') {
  const r = await at(`const kill = (n) => { for (let i = 0; i < n; i++) { const o = soul(280 + i * 8, 340); o.hp = 0; } run(1); }; master('player'); pin.foe = [420, 320]; const no = K.offer('player'); kill(3); run(400); const stay = S.corpses.length; took = []; const yes = K.offer('player'); const dmg = took.slice(), f1 = S.faith, cd = K.offer('player'); run(120); const fade = S.strength; S.faith = 0.95; S.strength = -0.9; S.offerAt = 0; run(2); const sp = K.getPlayerSpeedMult(); kill(1); K.offer('player'); const god = K.god.awake('player'); took = []; pin.foe = [700, 400]; run(1000); const kinds = new Set(took); const hurt = took.reduce((a, b) => a + b, 0); run(200); return { no, stay, yes, dmg, f1, cd, fade, sp, god, kinds: [...kinds], hurt, over: K.god.awake('player'), after: S.faith };`);
  ok('corpses stay; a blast of 10 + 7 each, 10% faith each', r && !r.no && r.stay === 3 && r.yes && r.dmg.join() === '31' && Math.abs(r.f1 - 0.3) < 0.001 && !r.cd, r);
  ok('faith wears the curse off, then blesses', r && r.fade < 0.95 && r.fade > 0.8 && r.sp > 1.2, r);
  ok('full faith wakes the god, with four attacks; then half', r && r.god && [14, 30, 5, 18].every((n) => r.kinds.includes(n)) && !r.over && r.after === 0.5, r);
}
if (part === 'bot') {
  const r = await at(`N.nextSoulAt = 0; N.nextIdolAt = 0; gear('npc', ${ALL}); master('npc'); const seen = {}; const note = (k, v) => { if (v) seen[k] = (seen[k] ?? 0) + 1; }; const wrap = (n) => { const f = K[n].bind(K); K[n] = (...a) => { const v = f(...a); if (a[0] === 'npc') note(n, v !== false); return v; }; }; ['trySlam', 'pullTaut', 'tieToIdol', 'offer', 'launch', 'detonate'].forEach(wrap); let dmg = 0; const t2 = me.takeDamage.bind(me); me.takeDamage = (n, o) => { dmg += n; return t2(n, o); };
    window.__blind = true; for (let i = 0; i < 4200; i++) { me.hp = me.maxHp; foe.hp = foe.maxHp * (i % 1400 < 300 ? 0.3 : i % 1400 < 600 ? 0.65 : 1); if (i % 700 === 0) foe.ultCharge = 1e4; if (i % 3 === 0) me.body.reset(480 + Math.sin(i / 90) * 200, 320 + Math.cos(i / 70) * 130); if (i === 2500) N.faith = 0.95; window.step(1); note('link', N.links.length); note('shield', N.shields.length); note('claw', N.claws.length); note('trap', N.claws.some((c) => c.trap)); note('flog', N.flogs.length); note('taut', N.flogs.some((k) => k.taut)); note('final', N.final); note('rev', N.rev); note('hot', K.linesOf('npc').some((l) => l.bind.hot)); note('god', K.god.awake('npc')); note('whisped', N.claws.some((c) => c.whisp)); note('stuck', N.souls.some((s) => s.claw)); note('grip', N.grip); note('weave', N.weaveUntil > A.time.now); } window.__blind = false; window.step(1); seen.dmg = dmg; return seen;`, { elementId: 'fire', enemyElementId: 'bind', difficulty: 5 });
  for (const k of ['link', 'shield', 'claw', 'trap', 'flog', 'taut', 'final', 'rev', 'trySlam', 'detonate', 'tieToIdol', 'offer', 'hot', 'god', 'launch', 'dmg']) ok('the bot plays: ' + k, r?.[k] > 0, r?.[k] ?? 0);
  console.log('     frames', JSON.stringify(r));
}
if (part === 'keys') {
  const r = await at(`foe.doAI = () => null; const press = (k) => { k._justDown = true; k.isDown = true; }; const up = (k) => { k.isDown = false; k._justDown = false; }; const hit = (k, n = 2) => { press(k); run(n); up(k); run(1); };
    gear('player', ${ALL}); master('player'); soul(360, 250); aim(360, 250); run(1); hit(A.eKey); const link = S.links.length; idol(320, 330); run(1); press(A.eKey); run(1); up(A.eKey); const tied = S.links[0]?.idol > 0; pin.foe = [420, 320]; aim(420, 320); run(2); hit(A.fKey); const flog = S.flogs.length; hit(A.fKey); const taut = S.flogs[0]?.taut; me.ultCharge = 1e4; hit(A.qKey); const fin = !!S.final; aim(330, 320); hit(A.rKey); run(20); const grip = !!S.grip; const c = soul(320, 300); c.hp = 0; run(1); hit(A.masteryKey); const faith = S.faith; pin.me = null; pin.foe = null; run(1); aim(800, 320); const x0 = me.x; ptr.buttons = 1; run(1); const fly = !!S.launch; ptr.buttons = 0; for (let i = 0; i < 24; i++) window.step(1); return { link, tied, flog, taut, fin, grip, faith, fly, jump: R(me.x - x0) };`);
  ok('every key does its own thing', r && r.link === 1 && r.tied && r.flog === 1 && r.taut && r.fin && r.grip && r.faith > 0 && r.fly && r.jump > 150, r);
}
if (part === 'horde') {
  const v = await at(`gear('player', ${ALL}); master('player'); S.nextSoulAt = 0; pin.foe = null; me.isInvincible = true; for (let i = 0; i < 20 && A.enemies.length < 3; i++) window.step(120); const waited = A.enemies.length; A.enemies.slice(0, 3).forEach((f, i) => { f.roomIndex = A.invasionKit.mansion?.currentRoom ?? f.roomIndex; f.maxHp = f.hp = 9000; f.body.reset(420, 270 + i * 40); }); me.body.reset(330, 320); A.invasionKit.refreshRoomVisibility(); run(1); const h0 = A.enemies.map((f) => f.hp); K.doFlog('player', 430, 310); const flogged = S.flogs.length; const slow = S.flogs[0]?.f.bindSlowMult; run(1); const slowed = S.flogs[0]?.f.bindSlowMult; K.pullTaut('player'); K.doClaw('player', 480, 320); run(90); K.doFinal('player', 430, 310); const fin = !!S.final; K.god.rise('player'); K.raiseRev('player', 330, 280, 9000); run(500); return { waited, flogged, slowed, fin, dealt: A.enemies.reduce((a, f) => a + Math.max(0, 9000 - f.hp), 0), rev: !!S.rev, inv: A.isInvasion, souls: S.souls.length };`, { elementId: 'bind', enemyElementId: 'fire', mode: 'invasion', invasionDifficulty: 'normal' });
  ok('in an Invasion: the flog holds several, everything hurts', v && v.inv && v.flogged >= 2 && v.slowed < 0.8 && v.fin && v.dealt > 100 && v.rev, v);
  const c = await at(`const a = K.api; Object.defineProperty(a, 'isOnline', { configurable: true, get: () => true }); Object.defineProperty(a, 'isInvasion', { configurable: true, get: () => true }); K.bot = () => null; const out = []; Object.defineProperty(a, 'broadcast', { configurable: true, value: (id) => out.push(id) }); let hurt = 0; me.takeDamage = (n) => { hurt += n; }; K.replayNet('bnd-w:' + JSON.stringify({ c: 0, k: 100, b: 0, s: [[1, 200, 200, 60, 0]], d: [], l: [[1, 0, 0]], h: [], w: [[2, 300, 300, 900, 0, 0, 0]], i: [], f: 0, q: 0, r: [400, 300, 5000, 0, 1, 0], v: [0, 0], g: [[9000], [3, 1, 300, 320, 0, 100]] })); run(20); return { x: R(N.souls[0].x), claw: N.claws[0].x, rev: !!N.rev && !N.rev.body, god: K.god.awake('npc'), hurt };`, { elementId: 'fire', enemyElementId: 'bind', difficulty: 3 });
  ok('a co-op ally is drawn where it is, and touches nobody', c && c.x === 200 && c.claw === 300 && c.rev && c.god && c.hurt === 0, c);
  const r = await at(`const second = A.pairKit.foes[0]; second.isInvincible = false; second.setPosition(420, 340); pin.foe = [430, 300]; run(2); second.setPosition(420, 340); K.doFlog('player', 500, 320); return { t: K.targetsOf('player').length, n: S.flogs.length };`, { ...DUEL, format: 'pair', pair: { ally: 'ice', foe: 'earth' } });
  ok('in a 2V2 both are bound', r && r.t === 2 && r.n === 2, r);
}
if (part === 'net') {
  const sent = await at(`const sent = []; const a = K.api; Object.defineProperty(a, 'isOnline', { configurable: true, get: () => true }); Object.defineProperty(a, 'broadcast', { configurable: true, value: (id) => sent.push(id) }); gear('player', ${ALL}); master('player'); pin.foe = [420, 320]; run(2); foe.netGhost = true; const o = soul(360, 260), p = soul(360, 380); K.doLink('player', 360, 260); soul(250, 200); K.doFlog('player', 500, 320); K.doFinal('player', 420, 320); K.doClaw('player', 420, 320); run(30); idol(330, 340); K.god.rise('player'); soul(300, 150); K.raiseRev('player', 300, 200, 9000); run(140); K.pullTaut('player'); run(10); foe.netGhost = false; return sent.filter((s) => s.startsWith('bnd-w:')).slice(-1).concat([JSON.stringify([...new Set(sent.map((s) => s.split(':')[0]))])]);`);
  const m = sent && JSON.parse(sent[0].slice(6));
  ok('the owner tells the whole picture', m && m.s.length >= 2 && m.f && m.f[1] === 1 && m.q && m.r && m.i.length && m.g, m);
  const r = await at(`const a = K.api; Object.defineProperty(a, 'isOnline', { configurable: true, get: () => true }); const out = []; Object.defineProperty(a, 'broadcast', { configurable: true, value: (id) => out.push(id) }); K.bot = () => null; foe.netGhost = true; let hurt = 0; const t2 = me.takeDamage.bind(me); me.takeDamage = (n, o) => { hurt += n; return t2(n, o); }; const say = () => K.replayNet(${JSON.stringify(sent?.[0] ?? '')}); pin.me = null; me.body.reset(560, 320); say(); run(5); say(); const n = [N.souls.length, N.flogs.length, N.flogs[0]?.taut, !!N.final, !!N.rev, N.idols.length, K.god.awake('npc')]; const mir = R(N.souls[0].x + ${m?.s?.[0]?.[1] ?? 0} - K.api.width); for (let i = 0; i < 12; i++) { say(); foe.x += 6; window.step(1); } const pulled = R(D(me, foe)); N.rev.body.takeDamage(9, { source: me }); const told = out.some((s) => s.startsWith('bnd-rh:')); K.replayNet('bnd-sl:200:200:300:300'); K.replayNet('bnd-of:300:300'); K.replayNet('bnd-pop'); run(40); K.replayNet('bnd-w:{bad'); foe.netGhost = false; return { n, mir, pulled, told, hurt, slow: K.getPlayerSpeedMult() };`, { elementId: 'fire', enemyElementId: 'bind', difficulty: 3 });
  ok('the other machine shows it mirrored, moves its own body, decides nothing', r && r.n[0] >= 2 && r.n[1] === 1 && r.n[2] && r.n[3] && r.n[4] && r.n[5] >= 1 && r.n[6] && Math.abs(r.mir) < 12 && r.pulled > 100 && r.pulled < 200 && r.told && r.hurt === 0, r);
}
if (part === 'modes') {
  const r = await at(`const o = soul(300, 200, 60, N); N.links.push({ soul: o.id, idol: 0, hot: false }); K.doClaw('player', 700, 300); gear('player', ['q']); soul(300, 200); K.raiseRev('player', 700, 320, 9000); run(3); const gr = K.graftSummons(700, 320, 80, 'npc', undefined, true); const n = K.purgeSummons(700, 310, 60, 'npc'); const after = [S.claws.length, !!S.rev, me.bodySections.length]; S.faith = 0.5; const lab = K.rebirthDrain('player'), f = S.faith; const st = A.statusHudKit ? 1 : 0; K.reset(); run(5); window.go('ArenaScene', d0 = { elementId: 'bind', enemyElementId: 'bind', difficulty: 4 }); for (let i = 0; i < 600; i++) window.step(1); return { gr, n, after, lab, f, st };`.replace('d0 = ', ''));
  ok('purge, graft and Rebirth find it; a mirror match runs', r && r.gr === 1 && r.n === 2 && r.after.join() === '0,false,0' && r.f < 0.5, r);
}
if (part === 'codex') {
  mkdirSync(out, { recursive: true });
  for (const id of ['daggers', 'link', 'claw', 'flog', 'final']) {
    const r = await page.evaluate((id) => { try { for (const s of window.game.scene.getScenes(true).slice(1)) window.game.scene.stop(s.scene.key); const sc = window.game.scene.getScenes(true)[0]?.scene.key === 'MenuScene' ? window.game.scene.getScene('MenuScene') : window.go('MenuScene'); const p = sc.panels; p.infoTab = 'abilities'; p.infoSelected = { kind: 'ability', id: 'bind-' + id }; p.showElementInfo('bind', sc.scale.width, sc.scale.height, sc.scale.width / 2); window.step(75); return !!p.infoPreview; } catch (e) { return String(e); } }, id);
    await page.screenshot({ path: `${out}/bindx-${id}.png` });
    await page.evaluate(() => window.step(200)); ok('codex: ' + id, r === true, r);
  }
}
if (part === 'look') {
  mkdirSync(out, { recursive: true });
  const shot = (n, x, y, w, h) => page.screenshot({ path: `${out}/bind-${n}.png`, clip: { x: x * 2, y: y * 2, width: w * 2, height: h * 2 } });
  await at(`gear('player', ${ALL}); pin.foe = [560, 340]; soul(360, 230); soul(700, 220); const q = soul(620, 480); q.hp = 0; K.doLink('player', 360, 230); K.doClaw('player', 440, 260); K.doClaw('player', 760, 300); S.claws[1].whisp = true; run(40); K.doFlog('player', 500, 330); pin.foe = [430, 340]; run(6); return 1;`); await shot('links', 180, 0, 660, 540);
  await at(`gear('player', ${ALL}); pin.foe = [560, 380]; const a = soul(400, 260), b = soul(400, 400); K.doLink('player', 400, 260); K.doLink('player', 400, 400); K.doFinal('player', 560, 380); soul(480, 200); K.raiseRev('player', 480, 200, 9000); S.weaveUntil = A.time.now + 9000; S.whisps = 6; run(60); return 1;`); await shot('final', 180, 100, 500, 400);
  await at(`gear('player', ${ALL}); master('player'); pin.foe = [640, 430]; S.faith = 1; S.strength = -1; const i = idol(340, 350); const a = soul(420, 280), b = soul(250, 420); K.doLink('player', 420, 280); K.tieToIdol('player'); K.doLink('player', 250, 420); K.tieToIdol('player'); K.god.rise('player'); run(170); return 1;`); await shot('god', 0, 0, 960, 640);
}
ok('no errors', errs.length === 0, errs.slice(0, 3).join(' | ').slice(0, 900));
b.process()?.kill('SIGKILL');
process.exit(bad ? 1 : 0);
