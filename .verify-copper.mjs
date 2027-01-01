// Copper's pylons, upgrades and mastery. node .verify-copper.mjs <base|mk2|cross|magnet|field|head|spark|bot|botup|net|look>, against the dev server on :5173. Parts run side by side (three or four at a time).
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
const DUEL = { elementId: 'copper', enemyElementId: 'fire', difficulty: 3 };
const at = (js, d = DUEL) => page.evaluate(({ js, d }) => new Function('d', `
  const A = window.go('ArenaScene', d), K = A.kits.get('copper'), me = A.player, foe = A.npc, S = K.sides.player, N = K.sides.npc;
  const ptr = A.input.activePointer; const put = (x, y) => { ptr.x = ptr.position.x = x; ptr.y = ptr.position.y = y; ptr.updateWorldPoint(A.cameras.main); return [ptr.worldX, ptr.worldY]; };
  const aim = (x, y) => { const [ax, ay] = put(0, 0), [bx, by] = put(1000, 1000); put((x - ax) / (bx - ax) * 1000, (y - ay) / (by - ay) * 1000); };
  const gear = (who, slots, focus = '') => { const a = K.api, h = a.hasUpgrade.bind(a), hf = a.hasFocus.bind(a);
    Object.defineProperty(a, 'hasUpgrade', { configurable: true, value: (o, s) => (o === who ? slots.includes(s) : h(o, s)) });
    Object.defineProperty(a, 'hasFocus', { configurable: true, value: (o, id) => (o === who ? id === 'copper-' + focus : hf(o, id)) }); };
  gear('player', []); gear('npc', []);
  const master = (who, on = true) => { const a = K.api; Object.defineProperty(a, who === 'player' ? 'masteryOn' : 'npcMasteryOn', { configurable: true, value: () => on }); Object.defineProperty(a, who === 'player' ? 'masteryBind' : 'npcMasteryBind', { configurable: true, value: () => (on ? 'copper-spark' : null) }); };
  let took = []; master('player', false); master('npc', false); const put1 = (o, x, y) => { K.doPylon(o, x, y); const p = K.pylons[K.pylons.length - 1]; return p; }; const plant = (o, pts) => { const l = pts.map(([x, y]) => put1(o, x, y)); run(20); l.forEach((p, i) => { p.x = pts[i][0]; p.y = pts[i][1]; p.vx = p.vy = 0; }); took = []; return l; }; const clear = () => { K.pylons = []; K.fields = []; S.chainUntil = N.chainUntil = 0; K.pulses = []; took = []; };
   const td = foe.takeDamage.bind(foe); foe.takeDamage = (n, o) => { took.push(n); return td(n, o); };
  const sum = () => { const v = took.reduce((x, y) => x + y, 0); took = []; return v; };
  const pin = { me: [300, 320], foe: [500, 320] };
  const run = (n, each) => { window.__blind = true; for (let i = 0; i < n; i++) { for (const [f, p] of [[me, pin.me], [foe, pin.foe]]) { if (p) f.body.reset(...p); f.hp = f.maxHp; } if (i === n - 1) window.__blind = false; window.step(1); if (each?.(i)) break; } };
  if (!d.bot) foe.doAI = () => null; aim(500, 320); run(20); took = []; ` + js)(d), { js, d }).catch((e) => { errs.push('step: ' + e.message.split('\n').slice(0, 4).join(' < ')); return null; });
const ALL = `['click', 'e', 'r', 'f', 'q']`;

if (part === 'base') {
  const r = await at(`pin.foe = [500, 320]; put1('player', 500, 320); run(8); const early = took.length; run(20); const land = took.slice(); clear(); put1('player', 620, 320); run(25); const miss = took.length;
    clear(); pin.foe = [800, 560]; const ids = []; for (let i = 0; i < 8; i++) ids.push(put1('player', 150 + i * 80, 150).id); run(20); const kept = K.pylons.map((p) => p.id - ids[0]);
    clear(); pin.foe = [500, 320]; plant('player', [[400, 320], [600, 320]]); K.doChain('player'); let last = 0; const t0 = A.time.now; run(260, () => { if (took.length > last) { last = took.length; window.__last = A.time.now - t0; } }); return { early, land, miss, kept, n: took.length, each: took[0], last: Math.round(window.__last) };`);
  ok('it hurts whoever it lands on, once, when it lands', r && r.early === 0 && r.land.join() === '8' && r.miss === 0, r);
  ok('six at most, the oldest go', r && r.kept.join() === '2,3,4,5,6,7', r?.kept);
  ok('Chain runs for 3s', r && r.each === 4 && r.n >= 14 && r.n <= 16 && r.last > 2700 && r.last <= 3050, [r?.n, r?.last]);
}
if (part === 'mk2') {
  const r = await at(`pin.foe = [430, 360]; const go = () => { clear(); const [p] = plant('player', [[430, 290], [430, 150]]); p.hp = 20; run(125); const hp = p.hp; K.doChain('player'); took = []; run(125); return [Math.round(hp), took.filter((n) => n === 2).length, took.filter((n) => n === 4).length]; }; const bare = go(); gear('player', ['click']); run(200); const up = go(); return { bare, up };`);
  ok('plain ones neither mend nor storm', r && r.bare.join() === '20,0,0', r?.bare);
  ok('Mk2: 2.5 a second back, storms of 2', r && r.up[0] === 25 && r.up[1] >= 4 && r.up[1] <= 6, r?.up);
}
if (part === 'cross') {
  const r = await at(`pin.foe = [500, 320]; const X = [[400, 220], [600, 420], [600, 220], [400, 420]]; plant('player', X); const bare = K.links('player').map((l) => l.crossed); gear('player', ['e']); const l = K.links('player'); const n = l.filter((q) => q.crossed).length; K.doChain('player'); took = []; run(180); const mid = took.slice(); took = []; run(60); const late = took.length; took = []; run(100); return { bare, links: l.length, n, each: mid[0], late, over: took.length, hp: K.pylons.length };`);
  ok('the plain wiring never crosses', r && r.bare.length === 3 && !r.bare.includes(true), r?.bare);
  ok('placed as an X, two chains cross: 7 a tick, 1.5s longer', r && r.n === 2 && r.each === 7 && r.late >= 3 && r.over <= 3, r);
  const f = await at(`pin.foe = [500, 320]; plant('player', [[430, 320], [570, 320]]); const go = () => { S.chainUntil = 0; K.pylons.forEach((p) => { p.hp = 40; }); K.doChain('player'); run(100); const a = S.chainUntil; K.doShortCircuit('player'); return Math.round(S.chainUntil - a); }; const bare = go(); gear('player', ['f']); const up = go(); S.chainUntil = 0; K.doShortCircuit('player'); return { bare, up, off: S.chainUntil };`);
  ok('Restart: only with it, only during a Chain', f && f.bare === 0 && f.up > 1500 && f.up <= 1700 && f.off === 0, f);
}
if (part === 'magnet') {
  const r = await at(`const go = (n) => { clear(); run(5); pin.foe = [560, 320]; aim(560, 320); const pts = [[390, 300], [400, 345], [440, 290], [450, 350]].slice(0, n); plant('player', pts); K.doPulse('player', 560, 320); let teth = 0; run(150, () => { teth = Math.max(teth, K.tethers('player').length); }); const ps = K.pylons; let near = 1e9; for (const a of ps) for (const b of ps) if (a !== b) near = Math.min(near, Math.hypot(a.x - b.x, a.y - b.y)); return { teth, near: Math.round(near), hot: K.npcChainHits ? K.links('player').some((l) => K.linkDmg('player', l, 560, 320, 20) > 0) : 0, left: K.tethers('player').length, n: ps.length, dot: took.filter((x) => x === 4).length }; };
    const bare = go(4); gear('player', ['r']); const four = go(4), three = go(3), two = go(2); clear(); pin.foe = [900, 60]; run(5); plant('player', [[390, 300], [400, 345], [440, 290]]); K.doPulse('player', 700, 320); run(150); const xs = K.pylons.map((p) => [Math.round(p.x), Math.round(p.y)]); return { bare, four, three, two, xs };`);
  ok('no tether without it', r && r.bare.teth === 0, r?.bare);
  ok('spread out, a wire over the enemy, and a tether only while they move', r && [r.four, r.three, r.two].every((q) => q.near >= 90 && q.hot && q.teth >= 1 && q.left === 0) && r.four.dot > 0, r);
  ok('nobody to aim at: a fan in front', r && r.xs.every(([x]) => x > 520 && x < 740), r?.xs);
}
if (part === 'field') {
  const r = await at(`pin.foe = [500, 320]; const go = () => { clear(); plant('player', [[520, 320]]); K.doOverload('player'); run(45); return K.fields.length; }; const bare = go(); gear('player', ['q']); const up = go(); took = []; run(62); const bite = took.slice(); clear(); pin.foe = [800, 560]; K.layField('player', 520, 320); const [p, q] = plant('player', [[520, 320], [640, 320]]); run(65); const wear = [p.hp, q.hp]; pin.foe = [580, 320]; K.doChain('player'); run(2); took = []; run(30); const ch = took.slice(); const mult = [K.pylonMult(p), K.pylonMult(q)]; clear(); K.layField('player', 520, 320); run(490); const live = K.fields.length; run(20); return { bare, up, bite, wear, ch, mult, live, gone: K.fields.length };`);
  ok('a bolt leaves a field, only with it; 3 a tick', r && r.bare === 0 && r.up === 1 && r.bite.length === 2 && r.bite.every((n) => n === 3), r);
  ok('a pylon on it: 75% more, worn down', r && r.mult.join() === '1.75,1' && r.wear[0] < 40 && r.wear[0] >= 30 && r.wear[1] === 40 && r.ch.includes(7), r);
  ok('eight seconds', r && r.live === 1 && r.gone === 0, [r?.live, r?.gone]);
}
if (part === 'head') {
  const r = await at(`const n0 = K.nodes('player').length; master('player'); gear('player', ['q']); const n1 = K.nodes('player').length; pin.foe = [400, 320]; plant('player', [[500, 320]]); K.doChain('player'); took = []; run(40); const wire = took.length; S.chainUntil = 0; pin.foe = [360, 320]; run(3); took = []; K.doShortCircuit('player'); const sc = took.slice(); clear(); run(3); took = []; K.doOverload('player'); run(30); const q = took.filter((x) => x === 26).length, f = K.fields.length;
    pin.foe = [800, 560]; run(2); const ids = ['copper-chain', 'copper-emp']; me.triggerCooldown('copper-chain'); const hp0 = []; const t2 = me.takeDamage.bind(me); me.takeDamage = (n, o) => { hp0.push([n, !!o?.selfInflicted]); return t2(n, o); }; const u0 = me.getCooldownRatio('copper-overload'); run(125); const cd = me.getCooldownRatio('copper-chain'), sp = K.getPlayerSpeedMult(); const bar = K.barGfx.commandBuffer.length; const self = hp0.length; pin.me = [300, 560]; run(3); const off = [K.getPlayerSpeedMult(), K.barGfx.commandBuffer.length];
    clear(); pin.me = [300, 320]; aim(700, 320); const [p] = plant('player', [[300, 420]]); K.launch(p, 0, -600); run(15); return { n0, n1, wire, sc, q, f, cd, sp, bar, self, off, vx: Math.round(p.vx), hops: p.hops };`);
  ok('unmastered: no pylon on the head', r && r.n0 === 0 && r.n1 === 1, r);
  ok('it is wired in, shorts and overloads, and is not used up', r && r.wire >= 3 && r.sc.includes(11) && r.q === 1 && r.f === 1, r);
  ok('in the field: 75% faster cooldowns, 30% faster, bitten, current on the cards', r && Math.abs(r.cd - 125 * 16 * 1.75 / 9000) < 0.03 && Math.abs(r.sp - 1.3) < 0.01 && r.self >= 3 && r.bar > 0 && r.off[0] === 1 && r.off[1] === 0, r);
  ok('a flying pylon that hits you goes where you aim', r && r.vx > 200 && r.hops === 1, [r?.vx, r?.hops]);
}
if (part === 'spark') {
  const r = await at(`const no = K.doSpark('player'); master('player'); pin.me = [120, 560]; pin.foe = [500, 320]; const [a, b, c] = plant('player', [[400, 320], [600, 320], [600, 160]]); const yes = K.doSpark('player'); const sp = S.spark; const at0 = sp.at; const a0 = sp.ang; run(20); const turn = sp.ang - a0; const go = (ang) => { sp.ang = ang; took = []; sp.readyAt = 0; const v = K.strike('player'); return [v, S.spark?.at ?? null, took.slice()]; };
    const one = go(0); const two = go(-Math.PI / 2); const three = go(Math.atan2(320 - 160, 500 - 600)); const n = K.pylons.length; K.pylons = K.pylons.filter((p) => p.id !== c.id); run(2); const moved = S.spark?.at; pin.foe = [800, 560]; run(2); const miss = go(Math.PI / 2 * 0.9); const cd = K.doSpark('player'); S.sparkReadyAt = 0; K.doSpark('player'); run(385); const idle = S.spark; clear(); S.sparkReadyAt = 0; const lone = K.doSpark('player'); return { no, yes, at0: at0 === b.id || at0 === a.id, turn, ids: [a.id, b.id, c.id], one, two, three, n, moved, miss, cd, idle, lone, head: S.spark?.at };`);
  ok('lit on a pylon, and it turns', r && !r.no && r.yes && r.at0 && r.turn > 0.5 && r.turn < 0.9, r);
  ok('through the enemy into the next pylon, which has it and hits harder', r && r.one[1] === r.ids[1] && r.one[2].join() === '14' && r.two[1] === r.ids[2] && r.two[2].length === 0, r);
  ok('an enemy alone keeps it; its pylon gone, another has it; a miss ends it', r && r.three[1] === r.ids[2] && r.three[2].join() === '18' && r.moved !== undefined && r.moved !== r.ids[2] && r.miss[1] === null && !r.cd, r);
  ok('six idle seconds end it; with no pylons, your own', r && r.idle === null && r.lone && r.head === 0, [r?.idle, r?.lone, r?.head]);
  const k = await at(`master('player'); pin.foe = [800, 560]; plant('player', [[400, 320], [600, 320]]); const n = K.pylons.length; const ck = A.input.keyboard.addKey('C'); ck.onDown({ timeStamp: 1, preventDefault() {}, altKey: false, ctrlKey: false, shiftKey: false, metaKey: false, location: 0, repeat: 0 }); run(20); const lit = !!S.spark; S.spark.ang = S.spark.at === K.pylons[0].id ? -0.05 : Math.PI - 0.05; const was = S.spark.at; ptr.buttons = 1; run(1); ptr.buttons = 0; run(2); return { lit, passed: !!S.spark && S.spark.at !== was, n, now: K.pylons.length };`);
  ok('C lights it, a click strikes instead of planting', k && k.lit && k.passed && k.now === k.n, k);
}
if (part === 'bot' || part === 'botup') {
  const go = (lvl, up) => at(`${up ? `gear('npc', ${ALL}); master('npc');` : ''} me.isInvincible = true; const seen = {}; const note = (k, v) => { if (v) seen[k] = (seen[k] ?? 0) + 1; }; let was = 0, ls = 0;
    for (const f of ['doPylon', 'doChain', 'doPulse', 'doShortCircuit', 'doOverload', 'doSpark']) { const o = K[f].bind(K); K[f] = (...a) => { const run = f === 'doShortCircuit' && K.chaining('npc'); const v = o(...a); if (f !== 'doSpark' || v) note(f, true); if (run) note('restart', true); return v; }; }
    let hurt = 0; const t2 = me.takeDamage.bind(me); me.takeDamage = (n, o) => { hurt += n; return t2(n, o); };
    window.__blind = true; for (let i = 0; i < 2400; i++) { me.hp = me.maxHp; foe.hp = foe.maxHp; foe.ultCharge = i % 1100 > 600 ? 1e4 : foe.ultCharge; me.body.reset(480 + Math.sin(i / 90) * 160, 320 + Math.cos(i / 70) * 90); window.step(1);
      note('crossed', K.chaining('npc') && K.links('npc').some((l) => l.crossed)); note('slots', K.pylons.some((p) => p.slot)); note('boosted', K.pylons.some((p) => K.pylonMult(p) > 1)); note('charging', K.charging('npc')); const n = K.strikes.filter((s) => s.owner === 'npc').length; if (n > ls) note('strike', true); ls = n; note('fields', K.fields.length); note('sparkOn', N.spark); note('n' + K.mine('npc').length, true); note('chaining', K.chaining('npc')); note('over', K.mine('npc').length > 6); } window.__blind = false; window.step(1); return { ...seen, hurt };`, { elementId: 'fire', enemyElementId: 'copper', difficulty: lvl, bot: 1 });
  const full = part === 'botup', r = await go(full ? 5 : 3, full);
  if (!full) for (const k of ['doPylon', 'doChain', 'doPulse', 'doShortCircuit', 'doOverload']) ok('the plain bot plays: ' + k, r?.[k] > 0, r?.[k] ?? 0);
  if (full) for (const k of ['crossed', 'slots', 'restart', 'boosted', 'charging', 'doSpark', 'strike']) ok('the full bot plays: ' + k, r?.[k] > 0, r?.[k] ?? 0);
  if (process.env.SHOW) console.log(JSON.stringify(r));
  ok('never more than six; damage', r && !r.over, r?.hurt);
}
if (part === 'net') {
  let r = await at(`const sent = []; const a = K.api; Object.defineProperty(a, 'isOnline', { configurable: true, get: () => true }); Object.defineProperty(a, 'broadcast', { configurable: true, value: (id) => sent.push(id) }); foe.netGhost = true; gear('player', ${ALL}); master('player'); for (let i = 0; i < 7; i++) put1('player', 380 + (i % 3) * 60, 260 + i * 20); run(20); K.doPulse('player', 500, 320); K.doChain('player'); run(60); K.doSpark('player'); S.spark.readyAt = 0; K.strike('player'); foe.netGhost = false; return [...new Set(sent.map((s) => s.split(':')[0]))];`);
  ok('the owner tells of everything', r && ['cpr-rm', 'cpr-ln', 'cpr-ps', 'cpr-sl', 'cpr-ls', 'cpr-lz'].every((k) => r.includes(k)), r);
  r = await at(`Object.defineProperty(K.api, 'isOnline', { configurable: true, get: () => true }); gear('npc', ${ALL}); master('npc'); K.bot = () => null; clear(); const W = K.api.width; let hurt = 0; const t2 = me.takeDamage.bind(me); me.takeDamage = (n, o) => { hurt += n; return t2(n, o); }; const ids = []; for (let i = 0; i < 7; i++) ids.push(put1('npc', 200 + i * 80, 320).id); run(20); const all = K.mine('npc').length; const say = (id) => K.replayNet(id); say('cpr-rm:' + ids[0]); const six = K.mine('npc').length; const p = K.findPylon('npc', ids[1]); say('cpr-ln:' + ids[1] + ':700:200:300:0'); const ln = [p.x, p.vx, p.tether]; say('cpr-ps:' + ids[1] + ',600,200,0,0,31'); const ps = [p.x, p.hp]; K.doChain('npc'); K.doOverload('npc'); run(10); K.pylons.forEach((q) => { q.doomAt = 0; }); say('cpr-ls:' + ids[1] + ':0.00'); const lit = [N.spark.at === ids[1], Math.round(N.spark.ang * 100)]; say('cpr-lz:0.5:' + ids[2]); const pass = N.spark.at === ids[2]; say('cpr-lz:0.5:-1'); const off = N.spark; K.layField('npc', 300, 320); run(80); return { all, six, W, ln, ps, lit, pass, off, hurt };`, { elementId: 'fire', enemyElementId: 'copper', difficulty: 3 });
  ok('and the other machine shows it, mirrored, deciding nothing', r && r.all === 7 && r.six === 6 && r.ln.join() === [r.W - 700, -300, true].join() && r.ps.join() === [r.W - 600, 31].join() && r.lit.join() === 'true,314' && r.pass && r.off === null && r.hurt === 0, r);
}
if (part === 'look') {
  mkdirSync(out, { recursive: true });
  const shot = (n, x, y, w, h) => page.screenshot({ path: `${out}/copper-${n}.png`, clip: { x: x * 2, y: y * 2, width: w * 2, height: h * 2 } });
  await at(`pin.foe = [560, 340]; plant('player', [[420, 260], [460, 420], [660, 250]]); K.pylons[1].hp = 10; put1('player', 560, 440); run(9); return 1;`); await shot('base', 220, 180, 520, 300);
  await at(`gear('player', ${ALL}); master('player'); pin.foe = [540, 330]; plant('player', [[430, 230], [650, 430], [650, 230], [430, 430]]); K.doChain('player'); run(30); return 1;`); await shot('cross', 220, 160, 520, 330);
  await at(`gear('player', ${ALL}); master('player'); pin.foe = [620, 340]; aim(620, 340); plant('player', [[400, 300], [410, 350], [440, 320], [450, 370]]); K.doPulse('player', 620, 340); run(22); return 1;`); await shot('magnet', 220, 160, 560, 330);
  await at(`gear('player', ${ALL}); master('player'); pin.foe = [520, 300]; K.layField('player', 300, 320); K.layField('player', 480, 320); plant('player', [[470, 330], [620, 250]]); run(20); return 1;`); await shot('field', 190, 200, 520, 260); await shot('tray', 0, 540, 960, 100);
  await at(`gear('player', ${ALL}); master('player'); pin.foe = [540, 330]; plant('player', [[430, 330], [650, 330], [560, 180]]); K.doSpark('player'); S.spark.at = K.pylons[0].id; S.spark.ang = 0.02; S.spark.readyAt = 0; K.strike('player'); S.spark.ang = -2.18; run(3); return 1;`); await shot('spark', 220, 130, 560, 330);
}
ok('no errors', errs.length === 0, errs.slice(0, 3).join(' | ').slice(0, 900));
b.process()?.kill('SIGKILL');
process.exit(bad ? 1 : 0);
