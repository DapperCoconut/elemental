// Obsidian's upgrades and mastery. node .verify-obsidian.mjs <quiver|ride|recall|form|dive|mask|brood|bot|net|look>, against the dev server on :5173. Parts run side by side (three or four at a time).
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'fs';
const part = process.argv[2] ?? 'quiver', out = process.env.OUT ?? '.';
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
const DUEL = { elementId: 'obsidian', enemyElementId: 'fire', difficulty: 3 };
const at = (js, d = DUEL) => page.evaluate(({ js, d }) => new Function('d', `
  const A = window.go('ArenaScene', d), K = A.kits.get('obsidian'), me = A.player, foe = A.npc, S = K.sides.player, N = K.sides.npc;
  const ptr = A.input.activePointer; const put = (x, y) => { ptr.x = ptr.position.x = x; ptr.y = ptr.position.y = y; ptr.updateWorldPoint(A.cameras.main); return [ptr.worldX, ptr.worldY]; };
  const aim = (x, y) => { const [ax, ay] = put(0, 0), [bx, by] = put(1000, 1000); put((x - ax) / (bx - ax) * 1000, (y - ay) / (by - ay) * 1000); };
  const gear = (who, slots, focus = '') => { const a = K.api, h = a.hasUpgrade.bind(a), hf = a.hasFocus.bind(a);
    Object.defineProperty(a, 'hasUpgrade', { configurable: true, value: (o, s) => (o === who ? slots.includes(s) : h(o, s)) });
    Object.defineProperty(a, 'hasFocus', { configurable: true, value: (o, id) => (o === who ? id === 'obsidian-' + focus : hf(o, id)) }); };
  gear('player', []); gear('npc', []);
  const master = (who, on = true) => { const a = K.api; Object.defineProperty(a, who === 'player' ? 'masteryOn' : 'npcMasteryOn', { configurable: true, value: () => on }); Object.defineProperty(a, who === 'player' ? 'masteryBind' : 'npcMasteryBind', { configurable: true, value: () => (on ? 'obsidian-brood' : null) }); };
  master('player', false); master('npc', false); const E = () => K.eagles.find((e) => e.owner === 'player'); const shoot = (k, x, y, tip) => { if (tip) S.tip = tip; K.setDraw('player', k); K.doArrow('player', x, y); };
  let took = []; const td = foe.takeDamage.bind(foe); foe.takeDamage = (n, o) => { took.push(n); return td(n, o); };
  const sum = () => { const v = took.reduce((x, y) => x + y, 0); took = []; return v; };
  const pin = { me: [300, 320], foe: [500, 320] };
  const run = (n, each) => { window.__blind = true; for (let i = 0; i < n; i++) { for (const [f, p] of [[me, pin.me], [foe, pin.foe]]) { if (p) f.body.reset(...p); f.hp = f.maxHp; } if (i === n - 1) window.__blind = false; window.step(1); if (each?.(i)) break; } };
  aim(500, 320); run(20); took = []; ` + js)(d), { js, d }).catch((e) => { errs.push('step: ' + e.message.split('\n').slice(0, 4).join(' < ')); return null; });
const ALL = `['click', 'e', 'r', 'f', 'q']`;

if (part === 'quiver') {
  const r = await at(`const one = (tip, n = 40) => { K.nets = []; K.burns.player.clear(); pin.foe = [500, 320]; run(3); took = []; shoot(1, 500, 320, tip); run(n); return took.slice(); };
    const plain = one('scorch'); gear('player', ['click']); const fire = one('scorch', 215); const bits = one('shrapnel'); const trap = one('trap', 30); const slow = [K.nets.length, foe.obsidianSlowMult, K.getNpcSpeedMult()]; pin.foe = [700, 500]; run(3); const out = foe.obsidianSlowMult;
    const e = E(); e.shards = 0; e.tips = []; for (const tip of ['scorch', 'shrapnel', 'trap']) { shoot(1, e.x, e.y, tip); const sh = K.shots[K.shots.length - 1]; sh.p.setPosition(e.x, e.y); sh.px = e.x; sh.py = e.y; run(1); } const held = K.tipsOf(e);
    pin.foe = [Math.min(900, e.x + 90), e.y + 40]; run(1); took = []; const thrown = K.shots.filter((q) => q.kind === 'guard').map((q) => q.tip); run(25); return { plain, fire, bits, trap, slow, out, held, thrown, burnt: K.burns.player.size, nets: K.nets.length };`);
  ok('no upgrade: a plain 20', r && r.plain.join() === '20', r?.plain);
  ok('scorching: 20, then 2 a tick for 3s', r && r.fire[0] === 20 && r.fire.slice(1).every((n) => n === 2) && r.fire.length >= 6 && r.fire.length <= 7, r?.fire);
  ok('shrapnel: 15 and three of 3', r && r.bits.join() === '15,3,3,3', r?.bits);
  ok('trap: 16, a net, 40% slower, free outside', r && r.trap.join() === '16' && r.slow.join() === '1,0.6,0.6' && r.out === 1, [r?.trap, r?.slow, r?.out]);
  ok('the eagle keeps all three, and throws them', r && r.held.join() === 'scorch,shrapnel,trap' && r.thrown.length === 9 && new Set(r.thrown).size === 3 && r.burnt === 1 && r.nets >= 1, r);
}
if (part === 'ride') {
  const r = await at(`pin.foe = [800, 560]; const go = () => { const e = E(); e.rideUntil = 0; e.s = 300; e.state = 'patrol'; const p = K.roundPoint('player', e.s); e.x = p.x; e.y = p.y; K.doPerch('player'); const bm = K.beamOf(e); pin.me = [bm.x + Math.cos(bm.ang) * 180, bm.y + Math.sin(bm.ang) * 180]; run(30); return e.rideUntil > A.time.now; };
    const without = go(); run(200); gear('player', ['e']); const on = go(); const e = E(); const gap = Math.round(Math.hypot(e.x - me.x, e.y - me.y)); K.shots.length = 0; shoot(0, 800, 560); const n = K.shots.filter((q) => q.kind === 'loose').length; const x0 = me.x; const s0 = K.fx.length; K.doBecome('player'); const stay = Math.abs(me.x - x0) < 2; run(30); const back = Math.hypot(e.x - me.x, e.y - me.y) < 40;
    K.doMolt('player'); run(5); const molt = Math.hypot(K.shots[K.shots.length - 1].px - me.x, K.shots[K.shots.length - 1].py - me.y) < 60; run(400); return { without, on, d: gap, n, stay, back, molt, off: e.rideUntil < A.time.now, far: Math.hypot(e.x - me.x, e.y - me.y) > 60 };`);
  ok('own light, own shoulder; only with the upgrade', r && !r.without && r.on && r.d < 40, r);
  ok('two shards an arrow, Become and Molt from there, then off again', r && r.n === 2 && r.stay && r.back && r.molt && r.off && r.far, r);
}
if (part === 'recall') {
  const r = await at(`pin.foe = [880, 580]; const e = E(); K.doMolt('player'); run(200); const bare = K.strays.length; run(60); gear('player', ['r']); e.s = 460; run(2); K.doMolt('player'); run(130); const left = K.strays.length; const m = K.strays.filter((s) => s.y > e.y + 150)[0] ?? K.strays[0]; pin.foe = [(m.x + e.x) / 2, (m.y + e.y) / 2 + 40]; me.triggerCooldown('obsidian-molt'); run(2); took = []; e.shards = 0; const worth = K.recallValue('player', foe); const okd = K.doRecall('player'); const twice = K.doRecall('player'); run(60); const hits = took.slice(); const stock = e.shards;
    pin.foe = [880, 580]; run(280); K.barrage('player', 5, 1, null, false); aim(480, 100); run(75); const loose = K.strays.length; run(300); return { bare, left, worth, okd, twice, hits, stock, loose, gone: K.strays.length };`);
  ok('nothing stays without it; with it the floor is full', r && r.bare === 0 && r.left > 30 && r.left <= 60, [r?.bare, r?.left]);
  ok('they cut on the way, 8 at most, and restock the eagle', r && r.okd && !r.twice && r.hits.length >= 1 && r.hits.length <= 8 && r.hits.every((n) => n === 2) && r.stock >= 1 && r.stock <= 2, r);
  ok('other shards stay too, for 4s', r && r.loose === 5 && r.gone === 0, [r?.loose, r?.gone]);
}
if (part === 'form') {
  const r = await at(`pin.me = null; gear('player', []); K.doBecome('player'); run(3); const bare = me.levitating; run(60); gear('player', ['f']); K.doBecome('player'); run(3); const fly = me.levitating, sp = K.getPlayerSpeedMult(); pin.me = [300, 320]; pin.foe = [600, 500]; aim(700, 320); run(3); K.doPerch('player'); const armed = !!S.line; run(40); const none = K.isMarked('player', foe); pin.foe = [600, 320]; took = []; run(2); const mark = Math.round(K.marks.player.get(foe) - A.time.now); run(70); const shards = took.filter((n) => n === 3).length;
    pin.foe = [880, 60]; run(5); K.doMolt('player'); run(3); const own = K.shots.filter((q) => q.kind === 'molt' && q.mine).length; const rev = K.revertForms(me); const after = [me.levitating, S.line, S.molt]; K.doBecome('player'); pin.me = null; run(390); return { bare, fly, sp, armed, none, mark, shards, own, rev, after, end: me.levitating };`);
  ok('wings, only with it: floating and faster', r && !r.bare && r.fly && Math.abs(r.sp - 1.4) < 0.01, r);
  ok('own line: walked into, 8s mark, six shards', r && r.armed && !r.none && r.mark > 7800 && r.shards >= 5, r);
  ok('own molt; reverted and expired cleanly', r && r.own >= 2 && r.rev.join() === 'Animorph' && r.after.join() === 'false,,' && r.end === false, r);
}
if (part === 'dive') {
  const r = await at(`const go = () => { pin.foe = [600, 320]; K.doWatch('player'); run(5); const n = K.eagles.filter((e) => e.owner === 'player').length; S.watchUntil = A.time.now + 1; run(2); const d = K.divers.length; took = []; run(170); return [n, d, K.divers.length, K.eagles.filter((e) => e.owner === 'player').length, took.filter((x) => x === 7).length, took.reduce((a, b) => a + b, 0)]; }; const bare = go(); gear('player', ['q']); const up = go();
    K.doWatch('player'); run(5); S.watchUntil = A.time.now + 1; pin.foe = [600, 320]; run(1); let moved = false; took = []; run(170, () => { if (!moved && K.divers.some((d) => d.aim)) { moved = true; pin.foe = [100, 600]; } }); return { bare, up, moved };`);
  ok('they only fade without it', r && r.bare.join().startsWith('4,0,0,1,0'), r?.bare);
  ok('three bombs, then one eagle', r && r.up.slice(0, 5).join() === '4,3,0,1,3' && r.up[5] <= 39 && r.moved, r?.up);
}
if (part === 'mask') {
  const r = await at(`pin.foe = [500, 320]; run(2); const none = K.weak.player.size; master('player'); run(2); const w = K.weak.player.get(foe); const dmg = (ang) => { const v = K.weak.player.get(foe); v.ang = ang; v.until = A.time.now + 5000; took = []; shoot(1, 500, 320); run(20); return took[0]; }; const front = dmg(Math.PI), back = dmg(0); run(30); const e0 = !!w; aim(500, 320); K.doMolt('player'); pin.foe = [500, 320]; took = []; run(2); const off = K.weak.player.size, bar = S.barrages.length + K.shots.filter((q) => q.kind === 'loose').length; run(40); const hits = took.filter((n) => n === 4).length; const again = K.masked('player'); run(1250); return { none, e0, front, back, off, bar, hits, again, on: K.masked('player'), size: K.weak.player.size };`);
  ok('half again on the spot, nothing elsewhere', r && r.none === 0 && r.e0 && r.front === 30 && r.back === 20, r);
  ok('Molt: mask off, seven shards, back in 20s', r && r.off === 0 && r.bar >= 1 && r.hits >= 6 && !r.again && r.on && r.size === 1, r);
}
if (part === 'brood') {
  const r = await at(`const no = K.doBrood('player'); master('player'); S.maskOffUntil = Infinity; pin.foe = [600, 320]; const yes = K.doBrood('player'); const n = K.brood.birds.length; took = []; run(120); const idle = took.length; shoot(1, 600, 320); run(200); const pecks = took.filter((x) => x === 3).length; shoot(1, 300, 0); run(60); took = []; run(70); const miss = took.length; const c = K.brood.centre('player');
    K.mark('player', foe, 9000); K.doPerch('player'); const light = E().perchUntil; shoot(1, 600, 320); run(15); took = []; run(170); const fast = took.filter((x) => x === 3).length; K.doMolt('player'); run(20); const blades = K.shots.filter((q) => q.kind === 'molt').length; pin.me = null; const f = K.brood.centre('player'); K.doBecome('player'); const swap = Math.hypot(me.x - f.x, me.y - f.y); run(400); const over = [K.brood.birds.length, K.away('player')]; const cd = K.doBrood('player');
    S.broodReadyAt = 0; K.doWatch('player'); K.doBrood('player'); const twelve = K.brood.birds.length; gear('player', ['q']); S.watchUntil = A.time.now + 1; run(3); return { no, yes, n, idle, pecks, miss, cy: Math.round(c.y), light, fast, blades, swap, over, cd, twelve, left: K.brood.birds.length, dive: K.divers.length };`);
  ok('three birds that wait for an arrow, and hunt where it lands', r && !r.no && r.yes && r.n === 3 && r.idle === 0 && r.pecks >= 5 && r.pecks <= 12, r);
  ok('a miss is a miss', r && r.miss === 0 && r.cy < 130, [r?.miss, r?.cy]);
  ok('Perch: faster, no light; Molt: thin; Become: swapped', r && r.fast > r.pecks && r.light <= 0 && r.blades >= 3 && r.blades <= 10 && r.swap < 40, r);
  ok('back to one eagle, on cooldown; four make twelve, three of them bombs', r && r.over.join() === '0,false' && !r.cd && r.twelve === 12 && r.left === 3 && r.dive === 3, r);
}
if (part === 'bot') {
  const r = await at(`const O = (o) => K.eagles.filter((e) => e.owner === o); gear('npc', ${ALL}); master('npc'); me.isInvincible = true; const seen = {}; const note = (k, v) => { if (v) seen[k] = (seen[k] ?? 0) + 1; };
    window.__blind = true; for (let i = 0; i < 4200; i++) { me.hp = me.maxHp; foe.hp = foe.maxHp; foe.ultCharge = i % 1900 < 60 ? 1e4 : 0; if (i % 1900 < 60) me.hp = me.maxHp * 0.4; me.body.reset(480 + Math.sin(i / 90) * 160, 320 + Math.cos(i / 70) * 90); window.step(1);
      for (const t of ['scorch', 'shrapnel', 'trap']) note(t, K.shots.some((q) => q.owner === 'npc' && q.kind === 'arrow' && q.tip === t)); note('ride', K.rider('npc')); note('recall', N.calls); note('wings', K.formed('npc')); note('line', N.line); note('ownMolt', N.molt); note('dive', K.divers.length); note('brood', K.away('npc')); note('work', K.brood.working('npc')); note('mask', K.masked('npc')); note('unmask', !K.masked('npc')); } window.__blind = false; window.step(1); return seen;`, { elementId: 'fire', enemyElementId: 'obsidian', difficulty: 5 });
  for (const k of ['scorch', 'shrapnel', 'trap', 'ride', 'recall', 'wings', 'line', 'ownMolt', 'dive', 'brood', 'work', 'mask', 'unmask']) ok('the bot plays: ' + k, r?.[k] > 0, r?.[k] ?? 0);
}
if (part === 'net') {
  let r = await at(`const sent = []; const a = K.api; Object.defineProperty(a, 'isOnline', { configurable: true, get: () => true }); Object.defineProperty(a, 'broadcast', { configurable: true, value: (id) => sent.push(id.split(':')[0]) }); foe.netGhost = true; gear('player', ${ALL}); master('player'); K.switchTip('player', 'trap'); shoot(1, 500, 320); run(30); K.switchTip('player', 'scorch'); shoot(1, 500, 320); run(30); K.ride(E()); K.doBecome('player'); run(3); K.doPerch('player'); run(40); K.doMolt('player'); run(130); K.doRecall('player'); K.doBrood('player'); shoot(1, 500, 320); run(60); S.formUntil = 0; const e = E(); K.brood.end('player'); e.s = 300; e.state = 'patrol'; e.molt = null; const p0 = K.roundPoint('player', 300); e.x = p0.x; e.y = p0.y; K.marks.player.clear(); pin.foe = [900, 600]; foe.body.reset(900, 600); K.doPerch('player'); const bm = K.beamOf(e); pin.me = [bm.x + Math.cos(bm.ang) * 150, bm.y + Math.sin(bm.ang) * 150]; e.x = e.perchX; e.y = e.perchY; e.state = 'patrol'; e.molt = null; run(10); foe.netGhost = false; return [...new Set(sent)];`);
  ok('the owner tells of everything', r && ['obs-tp', 'obs-rd', 'obs-rc', 'obs-ln', 'obs-nt', 'obs-bn', 'obs-bd', 'obs-ld', 'obs-eye'].every((k) => r.includes(k)), r);
  r = await at(`Object.defineProperty(K.api, 'isOnline', { configurable: true, get: () => true }); gear('npc', ${ALL}); master('npc'); K.bot = () => null; K.eagles = []; run(2); let hurt = 0; const t2 = me.takeDamage.bind(me); me.takeDamage = (n, o) => { hurt += n; return t2(n, o); }; const W = K.api.width; const at0 = K.pathPoint(100), mir = K.roundPoint('npc', 100); const say = (id) => K.replayNet(id);
    say('obs-tp:2'); say('obs-nt:' + (W - 300) + ':320:65'); say('obs-bn:3000'); run(3); const slow = K.getPlayerSpeedMult(), burn = K.burns.npc.has(me); say('obs-ln:700:200:0'); const ln = [N.line.x, Math.round(N.line.ang * 100)]; say('obs-rd:0'); const rd = !!K.rider('npc'); say('obs-bd'); say('obs-ld:' + (W - 300) + ':320'); hurt = 0; run(100); const birds = K.brood.birds.length, near = K.brood.centre('npc'); say('obs-rc'); return { tip: N.tip, slow, burn, ln, rd, birds, near: Math.round(Math.hypot(near.x - 300, near.y - 320)), hurt, mir: Math.round(at0.x + mir.x - W), W };`, { elementId: 'fire', enemyElementId: 'obsidian', difficulty: 3 });
  ok('and the other machine shows it, mirrored, deciding nothing', r && r.tip === 'trap' && r.slow === 0.6 && r.burn && r.ln[0] === r.W - 700 && r.ln[1] === 314 && r.rd && r.birds === 3 && r.near < 130 && r.hurt === 0 && r.mir === 0, r);
}
if (part === 'look') {
  mkdirSync(out, { recursive: true });
  const shot = (n, x, y, w, h) => page.screenshot({ path: `${out}/obsidian-${n}.png`, clip: { x: x * 2, y: y * 2, width: w * 2, height: h * 2 } });
  await at(`gear('player', ${ALL}); master('player'); pin.foe = [430, 340]; run(20); K.switchTip('player', 'trap'); K.castNet('player', 430, 340, 65); K.ignite('player', foe, 9000); run(16); return 1;`); await shot('mask', 210, 220, 300, 200);
  await at(`gear('player', ${ALL}); pin.foe = [560, 340]; K.ride(E()); K.doBecome('player'); aim(560, 330); run(30); K.doPerch('player'); run(35); return 1;`); await shot('wings', 200, 210, 400, 220);
  await at(`gear('player', ${ALL}); pin.foe = [700, 500]; const e = E(); e.s = 400; run(2); K.doMolt('player'); run(150); K.doRecall('player'); K.strays.forEach((s, i) => { if (i % 2) { s.call = 0; s.until = A.time.now + 4000; } }); S.recallAt = 0; run(9); return 1;`); await shot('recall', 200, 0, 560, 340);
  await at(`gear('player', ${ALL}); master('player'); pin.foe = [520, 340]; K.doBrood('player'); shoot(1, 520, 340, 'scorch'); run(50); return 1;`); await shot('brood', 240, 220, 400, 220);
  await at(`gear('player', ['click']); pin.foe = [800, 560]; const e = E(); e.shards = 3; e.tips = ['scorch', 'shrapnel', 'trap']; for (const [i, t] of ['scorch', 'shrapnel', 'trap'].entries()) shoot(0, 700, 220 + i * 100, t); run(12); return 1;`); await shot('arrows', 200, 160, 460, 320);
}
ok('no errors', errs.length === 0, errs.slice(0, 3).join(' | ').slice(0, 900));
b.process()?.kill('SIGKILL');
process.exit(bad ? 1 : 0);
