// Slime (id goo) and its upgrades. node .verify-slime.mjs <mut|bench|nursery|cake|gulp|tricks|rain|keys|bot|net|modes|look>, against the dev server on :5173. Parts run side by side (three or four at a time).
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'fs';
const part = process.argv[2] ?? 'mut', out = process.env.OUT ?? '.';
const b = await puppeteer.launch({ executablePath: process.env.HOME + '/.cache/ms-playwright/chromium_headless_shell-1228/chrome-headless-shell-linux64/chrome-headless-shell', args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'], defaultViewport: part === 'look' ? { width: 1920, height: 1280 } : { width: 960, height: 640 }, protocolTimeout: 90000 });
const page = await b.newPage(), errs = [];
let bad = 0;
const ok = (name, pass, info) => { if (!pass) bad++; console.log(pass ? 'ok  ' : 'FAIL', name, pass && !process.env.V ? '' : JSON.stringify(info) ?? ''); };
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
// A step: the arena `A`, the kit `K`, the player's side `S`. `run(n)` steps with both pinned; `sum()` is what the foe was dealt since the last call, before mitigation.
const DUEL = { elementId: 'goo', enemyElementId: 'fire', difficulty: 3 }, FOE = { elementId: 'fire', enemyElementId: 'goo', difficulty: 5 };
const at = (js, d = DUEL) => page.evaluate(({ js, d }) => new Function('d', `
  const A = window.go('ArenaScene', d), K = A.kits.get('goo'), me = A.player, foe = A.npc, S = K.sides.player, N = K.sides.npc;
  const ptr = A.input.activePointer; const put = (x, y) => { ptr.x = ptr.position.x = x; ptr.y = ptr.position.y = y; ptr.updateWorldPoint(A.cameras.main); return [ptr.worldX, ptr.worldY]; };
  const aim = (x, y) => { const [ax, ay] = put(0, 0), [bx, by] = put(1000, 1000); put((x - ax) / (bx - ax) * 1000, (y - ay) / (by - ay) * 1000); };
  const gear = (who, slots, focus = '') => { const a = K.api, h = a.hasUpgrade.bind(a), hf = a.hasFocus.bind(a);
    Object.defineProperty(a, 'hasUpgrade', { configurable: true, value: (o, s) => (o === who ? slots.includes(s) : h(o, s)) });
    Object.defineProperty(a, 'hasFocus', { configurable: true, value: (o, id) => (o === who ? id === 'goo-' + focus : hf(o, id)) }); };
  gear('player', []); gear('npc', []);
  let took = []; const td = foe.takeDamage.bind(foe); foe.takeDamage = (n, o) => { took.push(n); return td(n, o); };
  const sum = () => { const v = took.reduce((x, y) => x + y, 0); took = []; return v; };
  const pin = { me: [300, 320], foe: [500, 320] };
  const sl = (k, o = 'player') => K.slime(o, k);
  const mut = (k, m, evo = false, o = 'player') => K.mutate(o, sl(k, o), m, 60000, evo);
  const run = (n, each) => { window.__blind = true; for (let i = 0; i < n; i++) { for (const [f, p] of [[me, pin.me], [foe, pin.foe]]) { if (p) f.body.reset(...p); f.hp = f.maxHp; } if (i === n - 1) window.__blind = false; window.step(1); if (each?.(i)) break; } window.__blind = false; };
  foe.doAI = d.enemyElementId === 'goo' ? foe.doAI : () => null;
  aim(500, 320); run(20); took = []; ` + js)(d), { js, d }).catch((e) => { errs.push('step: ' + e.message.split('\n').slice(0, 4).join(' < ')); return null; });
const ALL = `['click', 'e', 'r', 'f', 'q']`;

if (part === 'mut') {
  const one = (m, evo, kind = 'slammy') => at(`S.order = ['${kind}', ...S.order.filter((k) => k !== '${kind}')]; ${m ? `mut('${kind}', '${m}', ${evo});` : ''} run(2); const hp0 = me.hp; K.doLaunch('player', 500, 320); let slow = 0, held = 0, pud = 0, bits = 0, healed = 0; const h = me.heal.bind(me); me.heal = (n) => { healed += n; h(n); };
    run(260, () => { slow = Math.max(slow, K.slowOf(foe)); if (K.holds.has(foe)) held = 1; pud = Math.max(pud, S.puddles.length); bits = Math.max(bits, sl('${kind}').bits?.length ?? 0); }); return { dmg: sum(), slow: +slow.toFixed(2), held, pud, bits, healed, home: sl('${kind}').state };`);
  const r = {}; for (const [k, m, e] of [['plain', null, false], ['frosty', 'frosty', false], ['fiery', 'fiery', false], ['friendly', 'friendly', false], ['furious', 'furious', false], ['frosty+', 'frosty', true], ['fiery+', 'fiery', true], ['friendly+', 'friendly', true], ['furious+', 'furious', true]]) r[k] = await one(m, e);
  ok('a plain Slammy: a bonk and a slam', r.plain?.dmg === 29 && r.plain.slow === 0 && r.plain.home === 'home', r.plain);
  ok('Frosty slows and shatters', r.frosty?.slow > 0.4 && r.frosty.dmg >= 50 && r.frosty.pud > 3 && !r.frosty.held, r.frosty);
  ok('Fiery burns and leaves fire', r.fiery?.dmg > r.plain.dmg * 2 && r.fiery.pud > 3, r.fiery);
  ok('Friendly splits in three and heals', r.friendly?.bits === 3 && r.friendly.healed === 4 && r.friendly.dmg > r.plain.dmg, r.friendly);
  ok('Furious stomps', r.furious?.dmg > r.plain.dmg * 1.7, r.furious);
  ok('evolved: each clearly more', r['frosty+']?.held === 1 && r['frosty+'].dmg > r.frosty.dmg && r['fiery+'].dmg > r.fiery.dmg * 1.3 && r['friendly+'].bits === 5 && r['friendly+'].healed === 8 && r['furious+'].dmg > r.furious.dmg * 1.2, r);
  const st = await one('fiery', false, 'sticky'), sk = await one('frosty', false, 'stocky');
  ok('on the others too', st?.dmg > 15 && st.home === 'home' && sk?.slow > 0.4 && sk.home === 'home', { st, sk });
}
if (part === 'bench') {
  let r = await at(`const bare = [K.zones('player').length, S.bench.join()]; gear('player', ['click']); run(2); const seats = [S.order.join(), S.bench.join()]; const sp0 = K.getPlayerSpeedMult(); const t0 = me.gooIncomingMult;
    K.move('player', { zone: 'bench', i: 0 }, { zone: 'queue', i: 0 }); run(1); const after = [S.order.join(), S.bench.join()]; const dmg = () => { took = []; K.slimeHit('player', foe, 20, null); return sum(); }; const strong = dmg();
    K.move('player', { zone: 'queue', i: 2 }, { zone: 'bench', i: 0 }); run(1); const res = me.gooIncomingMult; const plain = dmg(); const boosts = [sp0, res, S.bench.join()]; const bleedOn = !!K.victims.get(foe)?.bleed;
    K.move('player', { zone: 'queue', i: 1 }, { zone: 'bench', i: 1 }); K.slimeHit('player', foe, 5, null); const stickySlow = K.slowOf(foe); sl('stocky').state = 'tired'; sl('stocky').tiredUntil = 1e12; run(1); const asleep = me.gooIncomingMult; K.doLaunch('player', 700, 320); const outNo = K.move('player', { zone: 'queue', i: S.order.indexOf(S.slimes.find((q) => q.state === 'sit' || q.state === 'out').kind) }, { zone: 'bench', i: 0 }); return { bare, seats, sp0, t0, after, strong, plain, res, boosts, bleedOn, stickySlow, asleep, outNo };`);
  ok('three and no bench without it, five seats with it', r && r.bare.join('|') === '3|,' && r.seats.join('|') === 'slammy,sticky,stocky|sparky,shreddy', r);
  ok('benched boosts: speed, damage, resist, bleed, slow', r && r.sp0 === 1.12 && r.t0 === 1 && r.strong === 22 && r.plain === 20 && r.res === 0.9 && r.bleedOn && Math.abs(r.stickySlow - 0.12) < 0.001, r);
  ok('asleep gives nothing; one that is out cannot be benched', r && r.asleep === 1 && r.outNo === false, r);
  r = await at(`gear('player', ['click']); S.order = ['sparky', 'shreddy', 'stocky']; S.bench = [null, null]; run(1); S.bench = ['slammy', 'sticky']; S.order = ['sparky', 'shreddy', 'stocky']; sl('slammy').state = sl('sticky').state = 'tired'; sl('slammy').tiredUntil = sl('sticky').tiredUntil = 1e12; run(1); took = []; K.doLaunch('player', 500, 320); const there = [sl('sparky').x, sl('sparky').state]; let ms = 0; run(200, (i) => { ms = i * 16; return sl('sparky').state === 'tired'; }); const spark = sum(); const rest = sl('sparky').tiredMs; K.doLaunch('player', 640, 320); let latched = 0; run(250, () => { if (sl('shreddy').latch) latched++; return sl('shreddy').state === 'home' && latched; }); return { there, ms, spark, rest, latched: latched * 16, shred: sum(), home: sl('shreddy').state };`);
  ok('Sparky is there at once, zaps, and rests 2s', r && r.there.join() === '500,sit' && r.spark === 20 && r.ms > 900 && r.ms < 1300 && r.rest === 2000, r);
  ok('Shreddy latches and saws', r && r.latched > 2400 && r.latched < 2750 && r.shred >= 27 && r.shred <= 33 && r.home === 'home', r);
}
if (part === 'nursery') {
  const r = await at(`const bare = K.zones('player').length; gear('player', ['e']); run(1); mut('slammy', 'fiery'); sl('slammy').mutUntil = A.time.now + 3000; const into = K.move('player', { zone: 'queue', i: 0 }, { zone: 'nursery', i: 0 }); const q = S.order.join(); K.doLaunch('player', 700, 100); const wentOut = S.slimes.find((q) => q.state === 'out')?.kind; run(300); const mid = [sl('slammy').evo, sl('slammy').mut, +sl('slammy').power.toFixed(2)]; run(280); const evo = [sl('slammy').evo, sl('slammy').mut]; run(960); const full = sl('slammy').power; const back = K.move('player', { zone: 'nursery', i: 0 }, { zone: 'queue', i: 0 }); took = []; const big = K.size(sl('slammy')); K.slimeHit('player', foe, 10, { mut: null, evo: false, power: 1 }); const hit = took[0]; run(700); return { bare, into, q, wentOut, mid, evo, full, back, order: S.order.join(), big, d: hit, left: +sl('slammy').power.toFixed(2) };`);
  ok('a fourth slot; who is in it does not fight', r && r.bare === 3 && r.into && r.q === ',sticky,stocky' && r.wentOut === 'sticky', r);
  ok('the mutation holds, then evolves at 9s', r && r.mid[0] === false && r.mid[1] === 'fiery' && r.evo.join() === 'true,fiery', r);
  ok('grown full in 24s: half as strong again, a quarter bigger, fading', r && r.full === 1 && r.back && r.order === 'slammy,sticky,stocky' && r.big === 1.25 && r.d === 15 && r.left > 0.65 && r.left < 0.78, r);
}
if (part === 'cake') {
  let r = await at(`K.doShield('player'); K.doShield('player'); const bare = K.layers('player').length; gear('player', ['r']); pin.foe = [800, 320]; run(2); K.doShield('player'); K.doShield('player'); run(2); const three = K.layers('player').map((l) => l.kind).join(); const king = [K.isKing('player'), K.getPlayerSpeedMult(), K.nextHome('player')]; me.hp = me.maxHp;
    me.takeDamage(80, { source: foe, sourceX: 800, sourceY: 320 }); const one = [K.layers('player').map((l) => l.kind).join(), sl('stocky').state, me.maxHp - me.hp]; me.takeDamage(30, { source: foe }); const hp = S.shield.hp; me.takeDamage(60, { source: foe }); me.takeDamage(90, { source: foe }); const none = [K.layers('player').length, me.maxHp - me.hp, me.damageAbsorber === null || me.damageAbsorber === undefined]; me.takeDamage(10, { source: foe }); return { bare, three, king, one, hp, none, bare2: me.maxHp - me.hp };`);
  ok('one shield without it, three layers with it, and a King', r && r.bare === 1 && r.three === 'slammy,sticky,stocky' && r.king[0] && r.king[1] === 0.85 && r.king[2] === null, r);
  ok('the outer layer breaks first, each eats its own hit, then you are bare', r && r.one.join('|') === 'slammy,sticky|tired|0' && r.hp === 40 && r.none.join() === '0,0,true' && r.bare2 > 0, r);
  r = await at(`gear('player', ['r']); run(1); for (let i = 0; i < 3; i++) K.doShield('player'); pin.foe = null; foe.body.reset(370, 320); foe.body.setVelocity(0, 0); took = []; run(16, () => { foe.body.setVelocity(0, 0); }); const x = foe.x; const hit = took.includes(10); gear('player', ['r'], 'fallguy'); took = []; me.takeDamage(80, { source: foe }); const left = K.layers('player').length; const burst = sum(); return { x, hit, left, burst };`);
  ok('the King bounces them off', r && r.x > 440 && r.hit, r);
  ok('Fall Guy with it: one burst, one layer off', r && r.left === 2, r);
  r = await at(`gear('player', ['r', 'click']); S.order = ['sparky', 'shreddy', 'sticky']; S.bench = ['slammy', 'stocky']; run(1); K.doShield('player'); K.doShield('player'); pin.me = null; pin.foe = [360, 320]; me.body.reset(300, 320); const p0 = [me.x, me.y]; me.hp = me.maxHp; me.takeDamage(40, { source: foe, sourceX: 360, sourceY: 320 }); const far = Math.hypot(me.x - p0[0], me.y - p0[1]); const hp = [S.shield.hp, me.maxHp - me.hp]; me.takeDamage(20, { source: foe }); const hp2 = S.shield.hp; pin.me = [300, 320]; took = []; run(62); return { far, hp, hp2, saw: took.filter((n) => n === 4 || n === 4.4).length };`);
  ok('Sparky layer blinks out of one hit; Shreddy layer saws', r && r.far > 80 && r.hp.join() === '70,0' && r.hp2 < 60 && r.saw >= 2, r);
}
if (part === 'gulp') {
  const eat = (kind, extra = '') => at(`gear('player', ['f', 'click']); S.order = ['${kind}', ...['slammy', 'sticky', 'stocky', 'sparky', 'shreddy'].filter((k) => k !== '${kind}').slice(0, 2)]; S.bench = [null, null]; run(1); for (const q of S.slimes) if (q.kind !== '${kind}') { q.state = 'tired'; q.tiredUntil = 1e12; } ${extra} const r0 = foe.body.halfWidth; K.startCharge('player'); K.api.fKey.isDown = true; const slowMe = K.getPlayerSpeedMult(); run(65); K.readyFling('player'); K.doSlide('player', 500, 320); K.api.fKey.isDown = false; const rode = !!S.slide; let eating = 0, slow = 0, held = 0, inc = 1, wide = 0, first = 0; took = [];
    run(420, () => { if (sl('${kind}').state === 'eat') { eating++; first ||= sum(); slow = Math.max(slow, K.slowOf(foe)); if (K.holds.has(foe)) held++; inc = Math.max(inc, foe.gooIncomingMult); wide = foe.body.halfWidth / r0; } return eating && sl('${kind}').state === 'tired'; }); return { slowMe, rode, eating: eating * 16, slow: +slow.toFixed(2), held: held * 16, inc, wide: +wide.toFixed(2), first, rest: sum(), end: sl('${kind}').state, ms: sl('${kind}').tiredMs, after: [foe.gooIncomingMult, foe.gooHitboxMult] };`);
  const r = {}; await Promise.resolve(); for (const k of ['sticky', 'stocky', 'slammy', 'sparky', 'shreddy']) r[k] = await eat(k);
  ok('held, thrown, 3.5s inside, then 8s asleep', r.sticky && !r.sticky.rode && r.sticky.slowMe < 1 && r.sticky.eating > 3400 && r.sticky.eating < 3600 && r.sticky.end === 'tired' && r.sticky.ms === 8000 && r.sticky.first === 18, r.sticky);
  ok('Sticky slows more', r.sticky?.slow === 0.65 && r.stocky?.slow === 0.4, [r.sticky, r.stocky]);
  ok('Stocky swells them and softens them, and lets go of both', r.stocky?.inc === 1.25 && r.stocky.wide > 1.35 && r.stocky.after.join() === '1,1', r.stocky);
  ok('Slammy stuns now and then', r.slammy?.held > 800 && r.slammy.held < 2600, r.slammy);
  ok('Shreddy cuts', r.shreddy?.rest >= 36 && r.shreddy.rest <= 48, r.shreddy);
  const s = await at(`gear('player', ['f', 'click']); S.order = ['sparky', 'slammy', 'stocky']; S.bench = [null, 'sticky']; run(1); sl('sticky').state = 'tired'; sl('sticky').tiredUntil = 1e12; S.nursery = null; K.engulf('player', sl('sparky'), foe, 3000); took = []; K.slimeHit('player', foe, 10, null); const up = took[0]; K.doLaunch('player', 700, 320); const x0 = sl('slammy').x; run(1); return { up, step: sl('slammy').x - x0 };`);
  ok('Sparky makes the others hit harder and fly faster', s?.up >= 14 && s.up <= 16 && Math.abs(s.step - 560 * 1.7 * 0.016) < 1, s);
  const m = await at(`gear('player', ['f']); K.startCharge('player'); K.api.fKey.isDown = true; run(20); K.readyFling('player'); K.doSlide('player', 300, 120); K.api.fKey.isDown = false; run(12); const flying = sl('slammy').state; run(300); return { flying, rode: !!S.slide, end: sl('slammy').state };`);
  ok('a miss costs nothing', m && m.end === 'home' && m.flying === 'out', m);
}
if (part === 'tricks') {
  const r = await at(`gear('player', ['click']); S.order = ['sparky', 'shreddy', 'sticky']; S.bench = [null, null]; S.bench = ['slammy', 'stocky']; run(1); sl('slammy').state = 'tired'; sl('slammy').tiredUntil = 1e12; pin.me = null; K.doLaunch; sl('sticky').state = 'sit'; sl('sticky').x = 420; sl('sticky').y = 325; sl('sticky').sitUntil = 1e12; sl('sticky').acted = true; took = []; K.doSlide('player', 900, 320); const spark = [Math.round(me.x), !!S.slide, sum(), sl('sticky').state]; me.body.reset(300, 320); sl('sparky').state = 'tired'; sl('sparky').tiredUntil = 1e12; run(1); me.body.reset(300, 320); S.fx = []; K.doSlide('player', 900, 320); run(45); return { spark, shred: sum(), cut: S.fx.some((e) => e.kind === 'cut'), x: Math.round(me.x) };`);
  ok('riding Sparky: there at once, 14 on the way, slimes picked up', r && r.spark[0] > 660 && !r.spark[1] && r.spark[2] === 14 && r.spark[3] === 'home', r);
  ok('riding Shreddy cuts for 16', r && r.shred === 16 && r.cut && r.x > 600, r);
}
if (part === 'rain') {
  const go = (g) => at(`gear('player', ${g}); run(1); took = []; let healed = 0; me.heal = (n) => { healed += n; }; K.doRain('player'); const kinds = [...new Set(S.rain.drops.map((q) => q.kind))].length, muts = [...new Set(S.rain.drops.map((q) => q.mut))].length; run(520); return { kinds, muts, dmg: sum(), healed, over: !S.rain };`);
  const a = await go(`[]`), c = await go(`['q']`), d = await go(`['q', 'click']`);
  ok('plain rain: three kinds, no mutations', a && a.kinds === 3 && a.muts === 1 && a.over && a.dmg > 10, a);
  ok('Super Slime: all four mutations, more damage, a little healing', c && c.muts === 4 && c.dmg > a.dmg && c.healed > 3 && c.dmg < 420, { a, c });
  ok('with Bigger Family, all five kinds fall', d && d.kinds === 5, d);
}
if (part === 'keys') {
  const r = await at(`gear('player', ['f', 'r', 'click', 'e']); S.order = ['slammy', 'sticky', 'stocky']; S.bench = ['sparky', 'shreddy']; pin.me = null; run(1); const key = (k, down) => { k.isDown = down; if (down) { k._justDown = true; k.timeDown = A.time.now; } else k._justDown = false; }; const F = K.api.fKey, R = K.api.rKey;
    key(F, true); run(4); key(F, false); run(2); const tap = !!S.slide; run(60); me.resetCooldown('goo-slide'); key(F, true); run(50); const holding = !!S.charge, bar = K.getBarRatio('goo-slide', 0); key(F, false); run(2); const flung = [S.charge === null, S.slimes.some((q) => q.fling > 0 || q.state === 'eat'), !!S.slide];
    run(400); me.resetCooldown('goo-shield'); key(R, true); run(2); key(R, false); run(70); key(R, true); run(2); key(R, false); const layers = K.layers('player').length; run(4);
    const rects = K.rects(), z = K.zones('player'); const cam = A.cameras.main; const press = (i, down) => { aim(rects[i].centerX + cam.scrollX, rects[i].centerY + cam.scrollY); ptr.buttons = down ? 1 : 0; }; for (const q of S.slimes) if (q.state === 'tired') q.state = 'home'; K.dropShield('player'); const was = [S.order[2], S.bench[1]]; press(4, true); run(2); const dragging = K.drag?.index; press(2, true); run(2); press(2, false); run(2); const now = [S.order[2], S.bench[1]]; press(4, false); run(2); const tag = K.label?.visible && K.label.text; ptr.buttons = 0; return { tap, holding, bar, flung, layers, n: rects.length, was, dragging, now, tag };`);
  ok('F tapped slides, held charges, let go throws', r && r.tap && r.holding && r.bar > 0.5 && r.flung.join() === 'true,true,false', r);
  ok('R again stacks', r && r.layers === 2, r);
  ok('dragging from the bench to the queue swaps them, and pointing at one names it', r && r.n === 6 && r.dragging === 4 && r.now.join() === [...r.was].reverse().join() && /\n/.test(r.tag || ''), r);
}
if (part === 'bot') {
  const r = await at(`gear('npc', ${ALL}); me.isInvincible = true; const seen = {}; const note = (k, v) => { if (v) seen[k] = (seen[k] ?? 0) + 1; }; const sw = K.engulf.bind(K); K.engulf = (...a) => { note('swallow', a[0] === 'npc'); sw(...a); }; let bench = N.bench.join();
    window.__blind = true; for (let i = 0; i < 4500; i++) { me.hp = me.maxHp; foe.hp = i % 1500 > 900 ? foe.maxHp * 0.42 : foe.maxHp; foe.ultCharge = i % 1500 < 60 ? 1e4 : 0; me.body.reset(480 + Math.sin(i / 90) * 180, 320 + Math.cos(i / 70) * 110); if (i % 40 === 0) foe.takeDamage(9, { source: me }); window.step(1);
      note('layers', N.under.length); note('king', K.isKing('npc')); note('nursery', N.nursery); note('evolved', N.slimes.some((q) => q.evo)); note('spark', K.slime('npc', 'sparky').state === 'sit'); note('shred', K.slime('npc', 'shreddy').latch); note('rain', N.rain?.drops.some((q) => q.mut)); note('swap', N.bench.join() !== bench); bench = N.bench.join();
      const all = [...N.order, ...N.bench, N.nursery].filter(Boolean); if (new Set(all).size !== 5 || all.length !== 5) seen.lost = (seen.lost ?? 0) + 1; } window.__blind = false; window.step(1); return seen;`, FOE);
  for (const k of ['swallow', 'layers', 'king', 'nursery', 'evolved', 'spark', 'shred', 'rain', 'swap']) ok('the bot plays: ' + k, r?.[k] > 0, r?.[k] ?? 0);
  ok('and never loses a slime', r && !r.lost, r);
}
if (part === 'net') {
  let r = await at(`const sent = []; const a = K.api; Object.defineProperty(a, 'isOnline', { configurable: true, get: () => true }); Object.defineProperty(a, 'broadcast', { configurable: true, value: (id) => sent.push(id) }); gear('player', ${ALL}); S.order = ['shreddy', 'slammy', 'sparky']; S.bench = ['sticky', 'stocky']; run(2); K.sendOrder('player'); K.doLaunch('player', 500, 320); run(60); K.api.fKey.isDown = true; K.startCharge('player'); run(60); K.readyFling('player'); K.doSlide('player', 500, 320); K.api.fKey.isDown = false; run(100); K.doRain('player'); mut('sticky', 'frosty', true); run(420); for (const q of S.slimes) q.state = 'home'; S.order = ['sparky', 'slammy', 'shreddy']; for (let i = 0; i < 3; i++) K.doShield('player'); pin.foe = [380, 320]; run(3); me.takeDamage(20, { source: foe }); me.takeDamage(90, { source: foe }); return sent;`);
  const kinds = [...new Set((r ?? []).map((q) => q.split(':')[0]))];
  ok('the owner tells of everything', ['goox-ord', 'goox-la', 'goox-cs', 'goox-ch', 'goox-eat', 'goox-st', 'goox-sl', 'goox-rain', 'goox-mut', 'goox-bk', 'goox-bn', 'goox-sx'].every((k) => kinds.includes(k)), kinds);
  r = await at(`foe.doAI = () => null; Object.defineProperty(K.api, 'isOnline', { configurable: true, get: () => true }); gear('npc', ${ALL}); pin.me = [500, 320]; pin.foe = [700, 320]; run(2); let hurt = 0; const t2 = me.takeDamage.bind(me); me.takeDamage = (n, o) => { hurt += n; return t2(n, o); }; const say = (id) => K.replayNet(id);
    say('goox-ord:4.0.3:1.2:-1'); run(1); const seats = [N.order.join(), N.bench.join()]; const res = foe.gooIncomingMult; K.doLaunch('npc', 500, 320); say('goox-la:4'); const la = K.slime('npc', 'shreddy').latch === me; run(20); say('goox-cs:0'); const cs = N.charge?.kind; say('goox-ch:0:1.00'); K.doSlide('npc', 500, 320); say('goox-eat:0:2000'); run(3); const slow = K.slowOf(me), eaten = K.preyKind('npc', me); say('goox-st:400'); const held = K.isPlayerControlLost(); say('goox-sl:45:900'); const slow2 = K.slowOf(me); run(160); const free = K.preyKind('npc', me);
    pin.me = null; me.body.reset(500, 320); say('goox-bn:620:0'); run(8); const pushed = Math.round(me.x - 500); say('goox-mut:1:0:30000:1'); const ev = [K.slime('npc', 'sticky').mut, K.slime('npc', 'sticky').evo]; say('goox-rain:12345:300:320:3'); const rain = [N.rain.drops.some((q) => q.mut), new Set(N.rain.drops.map((q) => q.kind)).size]; run(300); return { seats, res, la, cs, slow, eaten, held, slow2, free, pushed, ev, rain, hurt };`, { elementId: 'fire', enemyElementId: 'goo', difficulty: 3 });
  ok('the other machine shows it', r && r.seats.join('|') === 'shreddy,slammy,sparky|sticky,stocky' && r.res === 0.9 && r.la && r.cs === 'slammy' && r.eaten === 'slammy' && r.free === null && r.ev.join() === 'frosty,true' && r.rain.join() === 'true,5', r);
  ok('slowed, stunned and pushed there (the push mirrored), but decides no damage', r && r.slow >= 0.4 && r.slow2 > r.slow && r.held && r.pushed < -60 && r.hurt === 0, r);
}
if (part === 'modes') {
  const r = await at(`const e = A.kits.get('goo'); const xs = K.api.enemies.length; gear('player', ${ALL}); run(1); const husks = K.api.enemies.filter((f) => f.active); if (husks[0]) { const h = husks[0]; h.body.reset(380, 320); K.engulf('player', sl('stocky'), h, 1500); pin.foe = null; run(2); const v = [h.gooIncomingMult, h.gooHitboxMult, +h.gooSlowMult.toFixed(2)]; for (let i = 0; i < 3; i++) K.doShield('player'); run(120); return { xs, v, king: K.isKing('player'), after: [h.gooIncomingMult, h.gooHitboxMult] }; } return { xs };`, { elementId: 'goo', enemyElementId: 'fire', difficulty: 3, invasion: true, isInvasion: true });
  ok('works on whoever the mode calls an enemy', r && r.xs > 0 && r.v && r.v[0] === 1.25 && r.v[1] === 1.45 && r.v[2] <= 0.6 && r.after.join() === '1,1', r);
  const c = await at(`gear('player', ${ALL}); run(1); K.engulf('player', sl('stocky'), foe, 5000); for (let i = 0; i < 2; i++) K.doShield('player'); run(3); K.reset(); const a = [foe.gooHitboxMult, foe.gooIncomingMult, !!me.damageAbsorber]; run(3); return a;`);
  ok('a new match starts clean', c?.join() === '1,1,false', c);
}
if (part === 'look') {
  mkdirSync(out, { recursive: true });
  await page.evaluate(async () => { window.__art = await import('/src/elements/kits/GooSlimeArt.ts'); });
  const shot = (n, x, y, w, h) => page.screenshot({ path: `${out}/slime-${n}.png`, clip: { x: x * 2, y: y * 2, width: w * 2, height: h * 2 } });
  await at(`mut('sticky', 'fiery'); aim(500, 400); run(30); return 1;`); await shot('shelf-plain', 230, 0, 500, 120);
  await at(`gear('player', ${ALL}); S.order = ['slammy', 'sparky', 'shreddy']; S.bench = ['sticky', 'stocky']; run(1); mut('slammy', 'frosty'); mut('sparky', 'furious', true); sl('slammy').power = 0.7; S.nursery = 'sticky'; S.bench = [null, 'stocky']; mut('sticky', 'friendly'); sl('sticky').brew = 5000; sl('sticky').power = 0.5; sl('shreddy').state = 'tired'; sl('shreddy').tiredUntil = A.time.now + 6000; sl('shreddy').tiredMs = 9000; const q = K.rects()[4]; aim(q.centerX, q.centerY); run(12); return 1;`); await shot('shelf-full', 230, 0, 500, 130);
  await at(`gear('player', ${ALL}); S.order = ['slammy', 'sticky', 'shreddy']; S.bench = ['sparky', 'stocky']; pin.foe = [760, 500]; run(1); mut('sticky', 'fiery'); for (let i = 0; i < 3; i++) K.doShield('player'); run(30); return 1;`); await shot('king', 200, 220, 200, 200);
  for (const k of ['slammy', 'sticky', 'stocky', 'sparky', 'shreddy']) { await at(`gear('player', ['f', 'click']); run(1); K.engulf('player', sl('${k}'), foe, 3500); run(40); return 1;`); await shot('gulp-' + k, 420, 240, 160, 160); }
  await at(`gear('player', ['f']); K.startCharge('player'); K.api.fKey.isDown = true; run(50); K.api.fKey.isDown = false; return 1;`); await shot('charge', 220, 200, 160, 180);
  await at(`gear('player', ${ALL}); run(1); K.doRain('player'); run(105); return 1;`); await shot('rain', 0, 0, 960, 640);
  await at(`gear('player', ['click']); S.order = ['sparky', 'shreddy', 'slammy']; S.bench = ['sticky', 'stocky']; run(1); mut('slammy', 'fiery'); K.doLaunch('player', 500, 320); K.doLaunch('player', 500, 320); K.doLaunch('player', 500, 320); run(26); return 1;`); await shot('fight', 260, 200, 340, 220);
  await at(`gear('player', ['click']); S.order = ['slammy', 'sticky', 'stocky']; S.bench = ['sparky', 'shreddy']; pin.me = [120, 560]; pin.foe = [860, 560]; run(2); const ks = ['slammy', 'sticky', 'stocky', 'sparky', 'shreddy'], ms = [null, 'frosty', 'fiery', 'friendly', 'furious']; const D = K.draw.bind(K); const { drawSlime } = window.__art; K.draw = () => { D(); ms.forEach((m, i) => ks.forEach((k, j) => { for (const e of [0, 1]) if (m || !e) drawSlime(K.airGfx, (c) => c, 190 + j * 62 + e * 330, 170 + i * 72, { kind: k, mut: m, evo: !!e, size: 1, squash: 0, look: 1.2, alpha: 1, seed: i + j }, K.t); })); }; run(3); return 1;`); await shot('kinds', 140, 110, 680, 400);
}
ok('no errors', errs.length === 0, errs.slice(0, 3).join(' | ').slice(0, 900));
b.process()?.kill('SIGKILL');
process.exit(bad ? 1 : 0);
