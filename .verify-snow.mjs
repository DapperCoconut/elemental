// Snow's upgrades and mastery. node .verify-snow.mjs <ice|fort|dune|spray|winter|wind|man|cocoa|bot|net|modes|look>, against the dev server on :5173. Parts run side by side (three or four at a time).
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
const DUEL = { elementId: 'snow', enemyElementId: 'fire', difficulty: 3 };
const at = (js, d = DUEL) => page.evaluate(({ js, d }) => new Function('d', `
  const A = window.go('ArenaScene', d), K = A.kits.get('snow'), me = A.player, foe = A.npc, S = K.sides.player, N = K.sides.npc;
  const ptr = A.input.activePointer; const put = (x, y) => { ptr.x = ptr.position.x = x; ptr.y = ptr.position.y = y; ptr.updateWorldPoint(A.cameras.main); return [ptr.worldX, ptr.worldY]; };
  const aim = (x, y) => { const [ax, ay] = put(0, 0), [bx, by] = put(1000, 1000); put((x - ax) / (bx - ax) * 1000, (y - ay) / (by - ay) * 1000); };
  const gear = (who, slots, focus = '') => { const a = K.api, h = a.hasUpgrade.bind(a), hf = a.hasFocus.bind(a);
    Object.defineProperty(a, 'hasUpgrade', { configurable: true, value: (o, s) => (o === who ? slots.includes(s) : h(o, s)) });
    Object.defineProperty(a, 'hasFocus', { configurable: true, value: (o, id) => (o === who ? id === 'snow-' + focus : hf(o, id)) }); };
  gear('player', []); gear('npc', []);
  const master = (who, on = true) => { const a = K.api; Object.defineProperty(a, who === 'player' ? 'masteryOn' : 'npcMasteryOn', { configurable: true, value: () => on }); Object.defineProperty(a, who === 'player' ? 'masteryBind' : 'npcMasteryBind', { configurable: true, value: () => (on ? 'snow-cocoa' : null) }); };
  let took = []; master('player', false); master('npc', false); const pile = (o, x, y, size = 0.6) => K.addPile(o, x, y, size); const clear = () => { for (const s of [S, N]) { s.balls = []; s.piles = []; s.walls = []; s.machines = []; s.drops = []; s.spikes = []; s.dune = null; s.pileClock = 0; s.bite = null; s.rime = null; s.carry = 0; s.blowUntil = 0; } K.victims.clear(); took = []; }; const still = () => { S.pileClock = 0; N.pileClock = 0; };
   const td = foe.takeDamage.bind(foe); foe.takeDamage = (n, o) => { took.push(n); return td(n, o); };
  const sum = () => { const v = took.reduce((x, y) => x + y, 0); took = []; return v; };
  const pin = { me: [300, 320], foe: [500, 320] };
  const run = (n, each) => { window.__blind = true; for (let i = 0; i < n; i++) { still(); for (const [f, p] of [[me, pin.me], [foe, pin.foe]]) { if (p) f.body.reset(...p); f.hp = f.maxHp; } if (i === n - 1) window.__blind = false; window.step(1); if (each?.(i)) break; } };
  if (!d.bot) foe.doAI = () => null; aim(500, 320); run(20); took = []; ` + js)(d), { js, d }).catch((e) => { errs.push('step: ' + e.message.split('\n').slice(0, 4).join(' < ')); return null; });
const ALL = `['click', 'e', 'r', 'f', 'q']`;


// The snowman's roll alone gets a fixed number: pinning Math.random itself breaks Phaser's texture ids.
const LUCK = (n) => `{ const o = K.rollSnowman.bind(K); K.rollSnowman = (...a) => { const q = Math.random; Math.random = () => ${n}; try { o(...a); } finally { Math.random = q; } }; }`;
const NET = `const sent = []; { const a = K.api; Object.defineProperty(a, 'isOnline', { configurable: true, get: () => true }); Object.defineProperty(a, 'broadcast', { configurable: true, value: (id) => sent.push(id) }); }`;
if (part === 'ice') {
  const r = await at(`const go = (fx) => { clear(); pin.foe = [fx, 320]; run(3); pile('player', 300, 350, 0.4); took = []; K.doSnowball('player', fx, 320); const b = S.balls.length, p = S.piles.length; run(80); return { b, p, took: took.slice() }; }; const bare = go(360); gear('player', ['click']); const near = go(360), far = go(700); clear(); K.doSnowball('player', 500, 320); return { bare, near, far, none: S.balls.length };`);
  ok('plain: one ball, the pile stays', r && r.bare.b === 1 && r.bare.p === 1, r?.bare);
  ok('Iceball: the pile goes, three hard ones', r && r.near.b === 3 && r.near.p === 0 && r.near.took.filter((n) => n >= 14).length === 3, r?.near);
  ok('weaker far off; no pile, no ice', r && r.far.took.every((n) => n <= 10) && r.none === 1, r?.far);
}
if (part === 'fort') {
  const r = await at(`const go = () => { clear(); pin.foe = [800, 560]; run(3); pile('player', 400, 320, 0.5); S.carry = 0.5; S.carryUntil = A.time.now + 9e3; K.doShovel('player', 500, 320); return [S.walls.length, S.piles.length]; }; const bare = go(); gear('player', ['e']); const up = go(); const w = S.walls[0]; const hp0 = w.hp;
    pin.foe = [600, 320]; run(3); const h0 = me.hp; me.takeDamage(12, { source: foe, sourceX: foe.x, sourceY: foe.y }); const guarded = me.hp === h0, hp1 = w.hp; me.takeDamage(12, { source: foe, sourceX: 300, sourceY: 100 }); const round = me.hp < h0;
    took = []; K.doSnowball('player', 600, 320); run(60); const mine = took.length; pin.foe = null; foe.body.reset(500, 320); let minX = 1e9; for (let i = 0; i < 60; i++) { foe.body.setVelocity(-260, 0); run(1); foe.body.setVelocity(-260, 0); minX = Math.min(minX, foe.x); } const lean = w.hp; pin.foe = [800, 560]; run(2);
    S.carry = 0.5; S.carryUntil = A.time.now + 9e3; K.doShovel('player', 500, 320); const mended = w.hp; K.notifyAoeDamage(400, 320, 60, 'npc', 500); const gone = S.walls.length; for (let i = 0; i < 5; i++) K.forts.build('player', 200 + i * 90, 200, 1, 0.5); const cap = S.walls.length; clear(); run(2); return { bare, up, ang: w.ang, hp0, hp1, guarded, round, mine, minX, lean, mended, gone, cap, cover: me.snowCover };`);
  ok('a pile in the cone becomes a wall, only with it', r && r.bare.join() === '0,1' && r.up.join() === '1,0', r);
  ok('hits across it land on it, the rest get by', r && r.guarded && r.round && r.hp1 === r.hp0 - 12, [r?.hp0, r?.hp1]);
  ok('our snow passes, they do not; leaning wears it, snow mends it', r && r.mine === 1 && r.minX > 420 && r.lean < r.hp1 && r.mended > r.lean, r);
  ok('it breaks; three at most; nothing left behind', r && r.gone === 0 && r.cap === 3 && !r.cover, r);
  const s = await at(`gear('player', ['e']); K.forts.build('player', 400, 320, Math.PI / 2, 0.5); const w = S.walls[0], hp = w.hp; let hurt = 0; const t2 = me.takeDamage.bind(me); me.takeDamage = (n, o) => { hurt += n; return t2(n, o); }; foe.castAbility('fireball', A.buildNpcContext(300, 320)); const shots = A.projectiles.getChildren().filter((p) => p.active).length; run(50); return { shots, hurt, lost: hp - w.hp };`);
  ok('a fireball stops in it', s && s.shots > 0 && s.hurt === 0 && s.lost > 1, s);
}
if (part === 'dune') {
  const r = await at(`const go = () => { clear(); pin.me = [300, 320]; pin.foe = [430, 320]; run(3); pile('player', 345, 320, 0.6); K.doSnowblow('player', 600, 320); aim(600, 320); run(5); const on = !!S.dune; took = []; run(100); const n = took.filter((x) => x === 4).length; S.blowUntil = 0; const slow = foe.snowSlowMult; const left = !!S.dune; run(100); return { on, n, slow, left, over: !S.dune, piles: S.piles.filter((p) => p.x === 345).length }; }; const bare = go(); gear('player', ['r']); const up = go();
    clear(); pin.me = null; pin.foe = [800, 500]; const b = K.api.bounds; me.body.reset(b.right - 90, 200); K.doSnowblow('player', 2000, 200); aim(b.right + 200, 200); let drops = 0; run(60, () => { drops = Math.max(drops, S.drops.length); }); const head = Math.cos(S.blowHeading); S.blowUntil = 0; run(70); const piles = S.piles.length;
    clear(); pin.me = [300, 320]; pin.foe = [500, 320]; run(3); K.addDrop('player', 500, 320, 200); took = []; run(30); return { bare, up, drops, piles, land: took.slice(0, 1) };`);
  ok('no dune without it', r && !r.bare.on && r.bare.n === 0 && r.bare.piles === 1, r?.bare);
  ok('a pile is pushed ahead for 3s, hurting and slowing', r && r.up.on && r.up.n >= 5 && r.up.slow < 0.8 && r.up.left && r.up.over && r.up.piles === 0, r?.up);
  ok('ramming the edge brings three piles down', r && r.drops === 3 && r.piles >= 3 && r.land[0] === 10, r);
}
if (part === 'spray') {
  const r = await at(`let jets = 0; const h = K.hit.bind(K); K.hit = (o, t, d, q) => { if (q?.sourceX === 420) jets++; h(o, t, d, q); }; const go = () => { clear(); pin.foe = [470, 320]; run(2); K.doMachine('player', 420, 320); jets = 0; run(300); const n = jets; const p = S.piles.length; run(200); return { n, p, m: S.machines.length }; }; const bare = go(); gear('player', ['f']); const up = go(); return { bare, up };`);
  ok('only the upgrade sprays, and it leaves a pile', r && r.bare.n === 0 && r.bare.p === 0 && r.up.n >= 3 && r.up.p >= 1 && r.up.m === 0, r);
}
if (part === 'winter') {
  const r = await at(`const go = (walk) => { clear(); pin.foe = [500, 320]; run(2); K.doBite('player', 500, 320); const on = S.rime !== null; let x = 0; if (walk) run(60, (i) => { pin.foe = [500 + (i % 2 ? 8 : -8), 320]; }); const snapped = !S.bite; took = []; const t0 = A.time.now; let fly = 0; run(700, () => { if (S.spikes.length && !fly) { fly = A.time.now - t0; window.__n = S.spikes.length; } return fly && !S.spikes.length; }); return { on, snapped, fly: Math.round(fly), n: fly ? window.__n : 0, hits: took.filter((d) => d >= 5 && d <= 14 && Number.isFinite(d)).length, big: Math.max(0, ...took) }; }; const bare = go(true); gear('player', ['q']); const up = go(true); return { bare, up };`);
  ok('nothing grows without it', r && !r.bare.on && r.bare.fly === 0, r?.bare);
  ok('it grows through the frostbite, then flies', r && r.up.on && r.up.snapped && r.up.fly > 7000 && r.up.fly < 9500 && r.up.n >= 8 && r.up.hits >= 3 && r.up.big >= 11, r?.up);
}
if (part === 'wind') {
  const r = await at(`${LUCK(0.99)} const chill = () => K.victims.get(foe)?.chill ?? 0; const go = (hide) => { clear(); K.storm.player.scanAt = 0; pin.foe = [500, 320]; run(2); if (K.storm.player.wind !== null) K.storm.player.wind = 0; hide?.(); K.victims.get(foe).chill = 40; let d = 1; const x0 = []; run(90, (i) => { pin.foe = [500, 320 + (i % 40 < 20 ? 1 : -1) * ((i % 20) * 0.1)]; }); return Math.round(chill()); };
    const calm = K.storm.player.wind; master('player'); run(2); const wind = K.storm.player.wind; const open = go(); const lee = go(() => pile('player', 440, 320, 0.7)); const above = go(() => pile('player', 560, 320, 0.7)); const small = go(() => pile('player', 440, 320, 0.1)); const wall = go(() => K.forts.build('player', 440, 320, Math.PI / 2, 0.5)); const mach = go(() => K.doMachine('npc', 440, 320));
    clear(); K.victims.clear(); run(2); K.storm.player.wind = 0; const v = K.victims.get(foe); const runs = () => { const c = v.chill; run(30, (i) => { pin.foe = [500 + (Math.floor(i / 15) % 2 ? 60 - (i % 15) * 4 : (i % 15) * 4), 320]; }); return v.chill - c; }; const early = runs(); v.shelteredAt = A.time.now - 12000; const late = runs(); return { calm, wind, open, lee, above, small, wall, mach, early, late };`);
  ok('no wind unmastered', r && r.calm === null && r.wind !== null, [r?.calm, r?.wind]);
  ok('open wind chills; behind a pile, wall or machine they warm', r && r.open > 45 && r.lee < 40 && r.wall < 40 && r.above > 45 && r.small > 45, r);
  ok('running does not help, and it bites harder with time', r && r.early > 0 && r.late > r.early, [r?.early, r?.late]);
  const c = await at(`${LUCK(0.99)} master('player'); A.kits.get('copper').doPylon('npc', 440, 320); K.storm.player.wind = 0; run(60); return A.kits.get('copper').pylons.length + ':' + K.covers('player').length;`, { elementId: 'snow', enemyElementId: 'copper', difficulty: 3 });
  ok('another element\'s things shelter too', /^([1-9]):\1$/.test(c), c);
}
if (part === 'man') {
  const r = await at(`${LUCK(0)} master('player'); run(2); const v = K.victims.get(foe); v.chill = 60; run(40); const cool = !!v.man; v.chill = 90; run(3); const on = !!v.man; const held = foe.earthStunnedUntil > A.time.now, slow = foe.snowSlowMult; let ms = 0; run(300, () => { ms += 16; return !v.man; }); const left = Math.round(v.chill); v.chill = 95; run(60); const safe = !v.man; return { cool, on, held, slow, ms, left, safe, stun: foe.stunnedUntil };`);
  ok('very cold: packed, held, and out by itself (bot)', r && !r.cool && r.on && r.held && r.slow === 0 && r.ms > 1000 && r.ms < 3500 && r.left <= 32 && r.safe && r.stun === 0, r);
  const p = await at(`${LUCK(0)} master('npc'); run(2); const v = K.victims.get(me); v.chill = 95; run(2); const on = !!v.man, claims = K.claimsSpace(), dis = me.disarmedUntil > Date.now(); const key = K.api.spaceKey; let n = 0; const press = () => { key.isDown = true; run(2); key.isDown = false; run(2); n++; }; key.isDown = true; run(30); const holding = v.man.presses; key.isDown = false; run(1); while (v.man && n < 20) press(); return { on, claims, dis, holding, n, free: me.disarmedUntil, after: K.claimsSpace() };`, { elementId: 'fire', enemyElementId: 'snow', difficulty: 3 });
  ok('the player hammers Space ten times; holding it is one', p && p.on && p.claims && p.dis && p.holding === 1 && p.n === 9 && p.free === 0 && !p.after, p);
}
if (part === 'cocoa') {
  const r = await at(`${LUCK(0.99)} pin.foe = [420, 320]; run(2); const bare = K.doCocoa('player', 420, 320); master('player'); run(2); const v = K.victims.get(foe); const go = (c, x) => { S.cocoaAt = 0; pin.foe = [x, 320]; run(1); v.chill = c; took = []; const did = K.doCocoa('player', 420, 320); return [did, took[0] ?? 0, Math.round(v.chill)]; }; const cold = go(100, 420), warm = go(0, 420), far = go(100, 700); const cd = K.doCocoa('player', 420, 320); S.cocoaAt = 0; pin.foe = [420, 320]; run(1); v.manSafeUntil = 0; v.chill = 90; K.packSnowman('player', foe, v); K.doCocoa('player', 420, 320); const bar = K.getBarRatio('snow-cocoa', A.time.now); const melted = !v.man;
    S.cocoaAt = 0; const key = K.api.masteryKey; key._justDown = true; key.isDown = true; K.handleInput(0, ptr, 420, 320); return { bare, cold, warm, far, cd, bar, melted, key: S.cocoaAt > 0 };`);
  ok('only mastered; 59 at full cold, 4 at none; out of reach is nothing', r && !r.bare && r.cold.join() === 'true,59,0' && r.warm.join() === 'true,4,0' && r.far[1] === 0, r);
  ok('9s back, melts a snowman, sits on C', r && !r.cd && r.bar < 0.1 && r.melted && r.key, r);
}
if (part === 'bot') {
  const go = (lvl, up) => at(`${up ? `gear('npc', ${ALL}); master('npc');` : ''} me.isInvincible = true; const seen = {}; const note = (k, v) => { if (v) seen[k] = (seen[k] ?? 0) + 1; };
    for (const f of ['doSnowball', 'doShovel', 'doSnowblow', 'doMachine', 'doBite', 'throwIce', 'packSnowman', 'flyRime', 'startDune', 'doCocoa']) { const o = K[f].bind(K); K[f] = (...a) => { const v = o(...a); if (f !== 'doCocoa' || v) note(f, true); return v; }; } const fb = K.forts.build.bind(K.forts); K.forts.build = (...a) => { note('wall', true); return fb(...a); };
    let hurt = 0; const t2 = me.takeDamage.bind(me); me.takeDamage = (n, o) => { hurt += n; return t2(n, o); };
    window.__blind = true; for (let i = 0; i < 3300; i++) { me.hp = me.maxHp; foe.hp = foe.maxHp * (i % 1500 > 700 ? 0.6 : 1); if (i % 1300 === 900) foe.ultCharge = 1e4; me.body.reset(480 + Math.sin(i / 90) * 160, 320 + Math.cos(i / 70) * 90); window.step(1); } window.__blind = false; window.step(1); return { ...seen, hurt, secs: 53 };`, { elementId: 'fire', enemyElementId: 'snow', difficulty: lvl, bot: 1 });
  const full = !!process.env.UP, r = await go(full ? 5 : 3, full); console.log(JSON.stringify(r));
  if (full) {
    const w = await at(`gear('npc', ${ALL}); me.isInvincible = true; clear(); foe.body.reset(620, 320); foe.hp = foe.maxHp * 0.5; pile('npc', 540, 320); N.carry = 0.5; N.carryUntil = A.time.now + 8000; let i = 0; for (; i < 400 && !N.walls.length; i++) { still(); foe.hp = foe.maxHp * 0.5; me.body.reset(300, 320); window.step(1); } return { walls: N.walls.length, frames: i };`, { elementId: 'fire', enemyElementId: 'snow', difficulty: 5, bot: 1 });
    ok('hurt, carrying, a pile between: it packs a wall', w && w.walls === 1, w);
  }
  for (const k of full ? ['throwIce', 'startDune', 'flyRime', 'packSnowman', 'doCocoa'] : ['doSnowball', 'doShovel', 'doSnowblow', 'doMachine', 'doBite']) ok((full ? 'full' : 'plain') + ' bot plays: ' + k, r?.[k] > 0, r?.[k] ?? 0);
}
if (part === 'net') {
  let r = await at(`${NET} foe.netGhost = true; gear('player', ${ALL}); master('player'); run(3); pile('player', 330, 320); K.doSnowball('player', 500, 320); pile('player', 400, 320); S.carry = 0.6; S.carryUntil = 1e9; K.doShovel('player', 500, 320); pile('player', 345, 320); K.doSnowblow('player', 600, 320); run(4); K.ram('player', -50, 320); S.ramAt = 0; S.blowHeading = Math.PI; K.ram('player', K.api.bounds.left - 5, 320); S.blowUntil = 0; const v = K.victims.get(foe); K.packSnowman('player', foe, v); const held = foe.earthStunnedUntil; pin.foe = [420, 320]; run(1); K.replayNet('snow-so'); const out = !v.man; K.doCocoa('player', 420, 320); S.rime = 0.5; run(2); K.forts.told(S.walls[0].id, 1e4); foe.netGhost = false; return { ids: [...new Set(sent.map((s) => s.split(':')[0]))], out, held };`);
  ok('the owner tells of everything, and holds nobody else\'s body', r && ['ice', 'wall', 'dune', 'drop', 'sm', 'coc', 'mlt', 'ici', 'wind', 'wx', 'pg', 'pile'].every((k) => r.ids.includes('snow-' + k)) && r.out && r.held === 0, r);
  r = await at(`${NET} gear('npc', ${ALL}); master('npc'); K.bot = () => null; clear(); const W = K.api.width; let hurt = 0; const t2 = me.takeDamage.bind(me); me.takeDamage = (n, o) => { if (!o?.selfInflicted) hurt += n; return t2(n, o); }; const say = (s) => K.replayNet(s); run(2);
    say('snow-ice:0'); K.doSnowball('npc', 100, 320); const first = N.balls.length + ':' + N.balls.every((b) => b.ice && b.vx < 0); N.balls = []; K.doSnowball('npc', 100, 320); say('snow-ice:0'); const second = N.balls.length; say('snow-wall:7:400:300:1:60'); const w = N.walls[0]; const at0 = [w.x === W - 400, w.y, w.id]; foe.body.reset(W - 400 + 60, 300); me.takeDamage; K.notifyAoeDamage(w.x, w.y, 40, 'player', 20); const rep = sent.some((s) => s.startsWith('snow-wh:7:20')); say('snow-wx:7'); const fell = N.walls.length; say('snow-dune:60'); say('snow-drop:400:300:650'); say('snow-ici:100:0'); const sp = N.spikes.length; say('snow-wind:0'); const wind = Math.round(K.storm.npc.wind * 100); run(60); say('snow-sm'); run(1); const inn = K.claimsSpace() && me.disarmedUntil > Date.now(); const key = K.api.spaceKey; key.isDown = false; run(1); for (let i = 0; i < 10; i++) { key.isDown = true; run(1); key.isDown = false; run(1); } const so = sent.includes('snow-so'); return { first, second, at0, rep, fell, sp, wind, inn, so, hurt, drops: N.piles.length };`, { elementId: 'fire', enemyElementId: 'snow', difficulty: 3 });
  ok('and the other machine shows it, mirrored, deciding nothing', r && r.first === '3:true' && r.second === 3 && r.at0[0] && r.at0[2] === 7 && r.rep && r.fell === 0 && r.sp === 10 && r.wind === 314 && r.hurt === 0 && r.drops === 0, r);
  ok('a packed victim hammers out on their own machine and says so', r && r.inn && r.so, r);
}
if (part === 'modes') {
  const r = await at(`return { inv: K.api.isInvasion, foes: K.api.enemies.length, kit: !!K };`, { elementId: 'snow', enemyElementId: 'fire', difficulty: 3, invasion: true });
  console.log('invasion scene', JSON.stringify(r));
  const q = await at(`Object.defineProperty(K.api, 'isInvasion', { configurable: true, get: () => true }); gear('player', ${ALL}); master('player'); ${LUCK(0)} run(3); const h = foe; clear(); run(2); const v = K.victims.get(h); v.chill = 95; run(2); const man = !!v.man; const me0 = K.targetsOf('npc').length; K.forts.build('npc', 420, 320, Math.PI / 2, 0.5); pin.foe = null; h.body.reset(500, 320); let mx = 1e9; for (let i = 0; i < 50; i++) { h.body.setVelocity(-260, 0); run(1); mx = Math.min(mx, h.x); } K.notifyAoeDamage(420, 320, 50, 'player', 50); return { man, me0, mx, walls: N.walls.length };`);
  ok('invasion rules: husks are packed and held off an ally\'s wall, and our blasts spare it', q && q.man && q.me0 === 0 && q.mx > 435 && q.walls === 1, q);
}
if (part === 'look') {
  mkdirSync(out, { recursive: true });
  const shot = (n, x, y, w, h) => page.screenshot({ path: `${out}/snow-${n}.png`, clip: { x: x * 2, y: y * 2, width: w * 2, height: h * 2 } });
  const full = `gear('player', ${ALL}); `;
  await at(full + `pin.me = [300, 340]; pin.foe = [620, 300]; K.doMachine('player', 500, 400); pile('player', 330, 370); K.doSnowball('player', 620, 330); K.forts.build('player', 400, 250, 1.2, 0.8); K.forts.build('player', 560, 230, 0.1, 0.4); S.walls[1].hp = 20; run(14); return 1;`); await shot('ice-fort-spray', 220, 160, 520, 340);
  await at(full + `pin.me = [330, 330]; pin.foe = [470, 330]; pile('player', 375, 330, 0.8); K.doSnowblow('player', 700, 330); aim(700, 330); run(14); K.addDrop('player', 560, 250, 300); K.addDrop('player', 610, 400, 150); run(3); return 1;`); await shot('dune', 220, 140, 520, 340);
  await at(full + `pin.me = [340, 330]; pin.foe = [560, 330]; K.doBite('player', 560, 330); S.rime = 0.9; run(12); return 1;`); await shot('rime', 240, 220, 420, 220);
  await at(full + `master('player'); run(80); pin.me = [340, 330]; pin.foe = [560, 330]; K.storm.player.wind = 0.4; pile('player', 440, 250, 0.9); K.doMachine('player', 450, 430); run(10); const v = K.victims.get(foe); K.packSnowman('player', foe, v); run(20); return 1;`); await shot('storm', 200, 150, 560, 350); await shot('avatar', 290, 280, 100, 100); await shot('tray', 0, 540, 960, 100);
  await at(full + `master('player'); pin.me = [340, 330]; pin.foe = [460, 330]; run(5); K.doCocoa('player', 460, 330); run(10); return 1;`); await shot('cocoa', 240, 220, 420, 220);
  await at(`master('npc'); run(40); K.packSnowman('npc', me, K.victims.get(me)); K.victims.get(me).man.presses = 4; run(6); return 1;`, { elementId: 'fire', enemyElementId: 'snow', difficulty: 3 }); await shot('victim', 200, 220, 420, 220);
}
ok('no errors', errs.length === 0, errs.slice(0, 3).join(' | ').slice(0, 900));
b.process()?.kill('SIGKILL');
process.exit(bad ? 1 : 0);
