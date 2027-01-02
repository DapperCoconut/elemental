// Authority. node .verify-authority.mjs <bash|arrest|kettle|wire|air|sheet|bold|bot|net|keys|modes|look>, against the dev server on :5173. Parts run side by side (four at a time).
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'fs';
const part = process.argv[2] ?? 'bash', out = process.env.OUT ?? '.';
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
const DUEL = { elementId: 'authority', enemyElementId: 'fire', difficulty: 3 };
const at = (js, d = DUEL, a = null) => page.evaluate(({ js, d, a }) => new Function('d', 'arg', `
  const A = window.go('ArenaScene', d), K = A.kits.get('authority'), P = K.precinct, me = A.player, foe = A.npc, S = K.sides.player, N = K.sides.npc, B = K.api.bounds, now = () => A.time.now;
  const ptr = A.input.activePointer; const put = (x, y) => { ptr.x = ptr.position.x = x; ptr.y = ptr.position.y = y; ptr.updateWorldPoint(A.cameras.main); return [ptr.worldX, ptr.worldY]; };
  const aim = (x, y) => { const [ax, ay] = put(0, 0), [bx, by] = put(1000, 1000); put((x - ax) / (bx - ax) * 1000, (y - ay) / (by - ay) * 1000); };
  const gear = (who, slots) => { const k = K.api, h = k.hasUpgrade.bind(k); Object.defineProperty(k, 'hasUpgrade', { configurable: true, value: (o, s) => (o === who ? slots.includes(s) : h(o, s)) }); };
  gear('player', []); gear('npc', []);
  const master = (who, on = true) => { const k = K.api; Object.defineProperty(k, who === 'player' ? 'masteryOn' : 'npcMasteryOn', { configurable: true, value: () => on }); Object.defineProperty(k, who === 'player' ? 'masteryBind' : 'npcMasteryBind', { configurable: true, value: () => (on ? 'authority-embolden' : null) }); };
  master('player', false); master('npc', false);
  let took = []; const td = foe.takeDamage.bind(foe); foe.takeDamage = (n, o) => { took.push(n); return td(n, o); };
  const pin = { me: [300, 320], foe: [700, 500] };
  const run = (n, each) => { window.__blind = true; for (let i = 0; i < n; i++) { for (const [f, p] of [[me, pin.me], [foe, pin.foe]]) { if (p) f.body.reset(...p); f.hp = f.maxHp; } if (i === n - 1) window.__blind = false; window.step(1); if (each?.(i)) break; } };
  const cast = (id, x, y = 320) => { me.resetCooldown('authority-' + id); if (id === 'martial') me.ultCharge = 1e4; return me.castAbility('authority-' + id, K.api.buildPlayerContext(x, y)); };
  const mob = (x, y, kind = 'brawler', who = 'player') => K.spawnProtestor(who, kind, { x, y });
  const still = () => { foe.doAI = () => null; foe.body.setVelocity(0, 0); };
  if (!d.bot) still();
  aim(500, 320); run(20); took = []; ` + js)(d, a), { js, d, a }).catch((e) => { errs.push('step: ' + e.message.split('\n').slice(0, 4).join(' < ')); return null; });
const ALL = `['click', 'e', 'r', 'f', 'q']`;

if (part === 'bash') {
  let r = await at(`pin.foe = [380, 320]; run(3); const no = K.startBash('player', 0); gear('player', ['click']); pin.me = null; pin.foe = null; me.body.reset(300, 320); foe.body.reset(400, 320); took = []; const q = K.startBash('player', 0), again = K.startBash('player', 0); let mid = false; for (let i = 0; i < 40; i++) { window.step(1); if (S.bash) mid = true; } return { no, q, again, mid, me: Math.round(me.x), foe: Math.round(foe.x), took, stun: Date.now() < foe.stunnedUntil };`);
  ok('the bash needs its upgrade, lunges, hits for 10 and shoves, no stun in the open', r && !r.no && r.q && !r.again && r.me > 400 && r.foe > 480 && r.took[0] === 10 && !r.stun, r);
  r = await at(`gear('player', ['click']); pin.me = null; pin.foe = null; const go = (gap) => { me.body.reset(B.right - 190, 320); foe.body.reset(B.right - 90, 320); S.bashAt = 0; window.step(2); K.startBash('player', 0); for (let i = 0; i < 24; i++) window.step(1); const ms = foe.stunnedUntil - Date.now(); for (let i = 0; i < gap; i++) window.step(1); return Math.round(ms); }; return [go(40), go(40), go(600), go(0)];`);
  ok('into a wall: a stun, shorter when repeated, whole again later', r && r[0] > 200 && r[1] < r[0] - 120 && r[3] > r[1] + 120, r);
  r = await at(`gear('player', ['click']); pin.me = null; pin.foe = null; me.body.reset(300, 320); foe.body.reset(380, 320); window.step(2); const p = mob(470, 320); p.stunUntil = now() + 9e3; K.startBash('player', 0); for (let i = 0; i < 26; i++) window.step(1); return { stun: Date.now() < foe.stunnedUntil, p: p.hp / p.maxHp };`);
  ok('into a protestor: stunned, and it hurts him', r && r.stun && r.p < 1, r);
  r = await at(`gear('player', ['click']); pin.foe = [700, 320]; run(2); K.startBash('player', 0); const s = K.shield('player'); return { face: s.face, stops: K.shieldStops('player', 370, 320, 305, 320, 4), len: s.len };`);
  ok('the shield is squared up in front', r && r.face === 0 && r.stops && r.len > 42, r);
}
if (part === 'arrest') {
  const r = await at(`pin.me = [400, 320]; pin.foe = [700, 320]; const one = (k) => { const p = mob(440, 320); p.hp = p.maxHp * k; p.stunUntil = now() + 400; run(1); cast('cripple', 700); return p; };
    one(0.4); const bare = S.arrests; gear('player', ['e']); K.protestors = []; const tough = mob(440, 320); tough.hp = tough.maxHp = 500; cast('cripple', 700); const healthy = S.arrests; K.protestors = []; one(0.4); const first = S.arrests, gone = K.protestors.length; one(0.4); const by = mob(600, 322); by.stunUntil = now() + 9e3; by.hp = by.maxHp = 500; took = []; one(0.4); const van = { ...K.wagons[0], hit: 0 }, left = S.arrests; run(140); return { bare, healthy, first, gone, van, left, took, by: by.hp, over: K.wagons.length };`);
  ok('below 30% is an arrest, above is not, and only with the upgrade', r && r.bare === 0 && r.healthy === 0 && r.first === 1 && r.gone === 0, r);
  ok('the third calls a wagon from behind, down the aim: 42, and 60 to the crowd', r && r.van && r.van.x < 200 && Math.abs(r.van.ang) < 0.01 && r.left === 0 && r.took.filter((n) => n === 42).length === 1 && r.by === 440 && r.over === 0, r?.took);
}
if (part === 'kettle') {
  const r = await at(`pin.me = [300, 320]; pin.foe = [500, 320]; const go = (up) => { K.gases = []; K.kettles = []; gear('player', up ? ['r'] : []); pin.foe = [500, 320]; cast('gas', 500); run(36); const k = K.doKettle('player'); pin.foe = null; let far = 0, t = 0; for (let i = 0; i < 220; i++) { foe.body.setVelocity(260, 0); window.step(1); far = Math.max(far, Math.hypot(foe.x - 500, foe.y - 320)); if (i === 150) t = far; } foe.body.setVelocity(0, 0); return { k, t: Math.round(t), far: Math.round(far) }; };
    const bare = go(false), up = go(true); pin.foe = [500, 320]; K.gases = []; K.kettles = []; K.victims.clear(); cast('gas', 500); run(40); const s0 = foe.authoritySlowMult; run(180); const s1 = foe.authoritySlowMult; K.doKettle('player'); pin.foe = null; foe.body.reset(500 + 200, 320); window.step(2); foe.body.setVelocity(0, 0); window.step(4); const slip = foe.x; return { bare, up, s0, s1, slip };`);
  ok('plain gas is walked out of', r && !r.bare.k && r.bare.far > 120, r?.bare);
  ok('fenced, they cannot for 3s, then can', r && r.up.k && r.up.t < 96 && r.up.far > 110, r?.up);
  ok('the slow builds, and a blink slips the fence', r && r.s0 > 0.86 && r.s1 < 0.78 && r.slip > 690, r);
}
if (part === 'wire') {
  const r = await at(`pin.me = [300, 320]; pin.foe = [420, 320]; aim(420, 320); run(2); cast('tase', 420); run(14); const bare = K.doShock('player'); gear('player', ['f']); K.darts = []; K.victims.clear(); foe.stunnedUntil = 0; foe.earthStunnedUntil = 0; cast('tase', 420); run(14); const p = mob(480, 320); p.hp = p.maxHp = 400; const darts = K.hooked('player').length; const early = K.doShock('player'); run(50); took = []; const a = K.doShock('player'); const first = took.slice(), php = p.hp, arcs = K.arcFx.length; run(10); const soon = K.doShock('player'); run(50); const b = K.doShock('player'); run(58); const c = K.doShock('player'); run(58); const d4 = K.doShock('player');
    K.darts = []; cast('tase', 420); run(14); const n = K.hooked('player').length; pin.me = [B.left + 30, 560]; pin.foe = [700, 320]; run(3); return { bare, darts, early, a, first, php, arcs, soon, b, c, d4, n, snapped: K.hooked('player').length };`);
  ok('hooked darts shock for 8 + 3 each, and jump', r && !r.bare && r.darts === 3 && !r.early && r.a && r.first[0] === 17 && r.php <= 384 && r.arcs === 1, r);
  ok('three shocks, spaced out; the wires snap at range', r && !r.soon && r.b && r.c && !r.d4 && r.n === 3 && r.snapped === 0, r);
}
if (part === 'air') {
  const r = await at(`pin.me = [300, 320]; pin.foe = [600, 320]; aim(600, 320); gear('player', ['q']); cast('martial', 600); const p = mob(330, 420, 'thrower'); run(60); const soon = S.light; p.retargetAt = 0; run(100); const L = { ...S.light }, slow = foe.authoritySlowMult, tgt = p.target === foe, lit = p.onLit; took = []; const q = K.doStrafe('player'); const mult = K.strafes[0].mult; run(70); const hits = took.filter((n) => n >= 9).length; return { soon, L, slow, tgt, lit, q, mult, hits, took: took.slice(0, 12), over: !K.martial('player') };`);
  ok('the light follows the cursor, slows, and turns the crowd on them', r && !r.soon && Math.abs(r.L.x - 600) < 4 && Math.abs(r.slow - 0.85) < 0.02 && r.tgt && r.lit, r);
  ok('Q again rakes the line and ends Martial Law', r && r.q && r.over && r.hits >= 3 && r.hits <= 8 && r.mult > 1.2, r);
}
if (part === 'sheet') {
  let r = await at(`master('player'); pin.me = [300, 320]; pin.foe = [620, 320]; run(5); const hurt = () => { me.hp = me.maxHp; window.step(1); me.takeDamage(5, { source: foe }); window.step(1); }; const own = P.starsOn('player', foe); hurt(); run(60); hurt(); const one = P.starsOn('player', foe); run(200); const beat = P.live().map((c) => c.kind); K.offend('player', foe, 'ultimate'); const two = P.starsOn('player', foe);
    const heat = P.heat.player.get(foe); const kinds = {}; for (const [v, n] of [[9.5, 3], [14.5, 4], [21, 5]]) { heat.v = v; run(560, () => { heat.v = v; heat.lastAt = now(); }); kinds[n] = P.live().map((c) => c.kind).sort().join(); } const shot = took.length, meHp = me.hp === me.maxHp;
    const w = foe; K.victims.clear(); K.victim(foe).crippleUntil = now() + 900; run(2); const slow = foe.authoritySlowMult; heat.lastAt = -1e9; heat.v = 0.4; run(60); const gone = P.starsOn('player', foe); let t = 0; run(1700, (i) => { t = i; return !P.live().length; }); return { own, one, beat, two, kinds, shot, slow, gone, left: P.live().length, t };`);
  ok('two assaults are a star, and bring a beat cop', r && r.own === 0 && r.one === 1 && r.beat.join() === 'beat', r);
  ok('3: SWAT, 4: a helicopter, 5: armour', r && r.kinds[3] === 'beat,beat,swat,swat' && r.kinds[4] === 'beat,beat,heli,swat,swat' && r.kinds[5] === 'beat,beat,heavy,heli,swat,swat', r?.kinds);
  ok('they shoot; stars strengthen slows; they go home when it cools', r && r.shot > 5 && Math.abs(r.slow - 0.775) < 0.01 && r.gone === 0 && r.left === 0, r);
  r = await at(`master('player'); pin.me = [300, 320]; pin.foe = [620, 320]; const p = mob(300, 420); p.stunUntil = now() + 9e5; run(3); K.notifyAoeDamage(300, 420, 40, 'npc', 3); const riot = P.heat.player.get(foe)?.v; K.notifyAoeDamage(300, 420, 40, 'player', 3); run(60); K.notifyAoeDamage(300, 420, 40, 'player', 3); const mine = P.heat.player.get(foe)?.v; foe.emit('cast', foe.element.abilities.find((a) => a.displayKey === 'Q').id); const ult = P.heat.player.get(foe)?.v; const c = P.add('player', 'beat', 500, 200); P.damage(c, 500, foe); const kill = P.heat.player.get(foe)?.v; P.reset(); const s = mob(320, 340); s.nextAttack = 0; run(160); const own = P.heat.player.size; return { riot, mine, ult, kill, own };`);
  ok('a hit on the crowd, an ultimate and a dead officer all count; ours and our own riot do not', r && r.riot === 1 && r.mine === 1 && r.ult === 5 && r.kill === 8 && r.own === 0, r);
}
if (part === 'bold') {
  const r = await at(`const no = K.doEmbolden('player'); master('player'); pin.me = [300, 320]; pin.foe = [370, 320]; const p = mob(300, 420), far = mob(B.right - 40, 560), c = (K.offend('player', foe, 'gas'), K.offend('player', foe, 'ultimate'), P.add('player', 'beat', 360, 420)); run(3); took = []; cast('cripple', 370); const plain = took[0]; K.victims.clear(); run(2); took = []; const q = K.doEmbolden('player'), again = K.doEmbolden('player'); run(2); cast('cripple', 370); const hot = took[0]; K.victim(foe).crippleUntil = 0; run(2); const fx = [me.authoritySlowMult, foe.authoritySlowMult, p.rageUntil > now(), far.rageUntil > now(), c.rageUntil > now()]; const sp = K.api.speedMultOf(me); run(400); return { no, plain, q, again, hot, fx, sp, after: [me.authoritySlowMult, foe.authoritySlowMult] };`);
  ok('C: ours hits 30% harder, everyone near is 35% faster, friend or foe', r && !r.no && r.q && !r.again && r.plain === 8 && r.hot === 10 && r.fx[0] === 1.35 && r.fx[1] === 1.35 && r.fx[2] && !r.fx[3] && r.fx[4] && r.sp > 1.3, r);
  ok('and it ends', r && r.after[0] === 1 && r.after[1] === 1, r?.after);
}
if (part === 'bot') {
  const r = await at(`gear('npc', ${ALL}); master('npc'); const seen = {}; const tag = (o, n, k) => { const f = o[n].bind(o); o[n] = (...a) => { const v = f(...a); if (v && a[0] === 'npc') seen[k] = (seen[k] ?? 0) + 1; return v; }; }; tag(K, 'startBash', 'bash'); tag(K, 'doKettle', 'kettle'); tag(K, 'doShock', 'shock'); tag(K, 'doStrafe', 'strafe'); tag(K, 'doEmbolden', 'bold'); const cw = K.callWagon.bind(K); K.callWagon = (...a) => { seen.wagon = (seen.wagon ?? 0) + 1; cw(...a); };
    let dealt = 0, cops = 0; const mt = me.takeDamage.bind(me); me.takeDamage = (n, o) => { dealt += n; return mt(n, o); }; window.__blind = true; for (let i = 0; i < 7500; i++) { me.hp = me.maxHp; foe.hp = foe.maxHp; if (i % 8 === 0) { const a = i * 0.006; me.body.setVelocity(Math.cos(a) * 130, Math.sin(a * 1.3) * 130); } if (i % 90 === 0) foe.takeDamage(6, { source: me }); if (i % 1500 === 700) foe.ultCharge = 1e4; window.step(1); cops = Math.max(cops, P.live().length); } window.__blind = false; return { seen, dealt, cops, arrests: N.arrests };`, { elementId: 'fire', enemyElementId: 'authority', difficulty: 4, bot: 1 });
  ok('the bot uses every upgrade and Embolden', r && ['bash', 'kettle', 'shock', 'strafe', 'bold'].every((k) => r.seen[k]), r);
  ok('it arrests, and its police come', r && (r.seen.wagon || r.arrests) && r.cops > 0, r);
}
if (part === 'net') {
  // What one machine sends, fed to another where the sender is the npc and the arena is flipped.
  const sent = await at(`gear('player', ${ALL}); master('player'); const out = []; const k = K.api; Object.defineProperty(k, 'isOnline', { configurable: true, get: () => true }); Object.defineProperty(k, 'broadcast', { configurable: true, value: (id) => out.push(id) }); pin.me = [300, 320]; pin.foe = [420, 320]; const p = mob(340, 200); K.relaySpawns('player', [p]); for (let i = 0; i < 3; i++) { const q = mob(340, 320); q.hp = 1; q.stunUntil = now() + 400; K.relaySpawns('player', [q]); cast('cripple', 420); } for (const w of ['assault', 'gas', 'ultimate']) K.offend('player', foe, w); run(330); K.doEmbolden('player'); S.bashAt = 0; K.startBash('player', 0.5); run(40); return { out, w: k.width, px: Math.round(p.x), cops: P.live().length };`);
  const ids = (sent?.out ?? []).map((x) => x.split(':')[0]), has = (x) => ids.includes(x);
  ok('the owner tells of spawns, arrests, the wagon, police, Embolden and the bash', ['ath-sp', 'ath-ps', 'ath-ar', 'ath-vn', 'ath-pc', 'ath-un', 'ath-em', 'ath-bh'].every(has), [...new Set(ids)]);
  const r = await at(`gear('npc', ${ALL}); master('npc'); const k = K.api; Object.defineProperty(k, 'isOnline', { configurable: true, get: () => true }); foe.netGhost = true; pin.me = [k.width - 420, 320]; pin.foe = [k.width - 300, 320]; run(2); let mine = 0; const mt = me.takeDamage.bind(me); me.takeDamage = (n, o) => { mine += n; return mt(n, o); };
    const first = arg.find((x) => x.startsWith('ath-sp')); K.replayNet(first); const sx = K.protestors[0]?.x, raw = Number(first.split(':')[1].split(',')[1]); let van = null; for (const id of arg.filter((x) => /^ath-(sp|ar|vn|un)/.test(x) && x !== first)) { K.replayNet(id); if (id.startsWith('ath-vn')) van = { ...K.wagons[K.wagons.length - 1], hit: 0 }; } const pc = arg.filter((x) => x.startsWith('ath-pc') && x.length > 20).pop(); K.replayNet(pc); const cops = P.live().filter((c) => c.owner === 'npc').length, stars = P.starsOn('npc', me); const cx = P.live()[0]?.x, rawc = Number(pc.split(':')[2].split(',')[2]); run(3); const stay = P.live().length; K.replayNet('ath-em'); run(2); const fast = me.authoritySlowMult; K.replayNet('ath-st:500'); const held = K.isPlayerControlLost(); run(60); K.replayNet('ath-kb:0.000'); const v = K.playerVelocity(); return { w: k.width, sx, raw, van, cops, stars, cx, rawc, stay, fast, held, v, mine };`, { elementId: 'fire', enemyElementId: 'authority', difficulty: 3 }, sent?.out ?? []);
  ok('the other machine sees them the other way round', r && Math.abs(r.sx + r.raw - r.w) < 2 && Math.abs(Math.abs(r.van.ang) - Math.PI) < 0.01 && Math.abs(r.cx + r.rawc - r.w) < 2, r);
  ok('with the police, the stars and the speed, and does no damage of its own', r && r.cops > 0 && r.stay === r.cops && r.stars >= 2 && Math.abs(r.fast - 1.35) < 0.01 && r.held && r.v?.vx < -500 && r.mine === 0, r);
}
if (part === 'keys') {
  const r = await at(`gear('player', ${ALL}); master('player'); pin.me = [300, 320]; pin.foe = [500, 320]; aim(500, 320);
    const key = (c, n) => { for (const t of ['keydown', 'keyup']) { window.dispatchEvent(new KeyboardEvent(t, { keyCode: n, which: n, key: c, code: 'Key' + c.toUpperCase(), bubbles: true })); run(2); } };
    const seen = {}; for (const n of ['doKettle', 'doShock', 'doStrafe', 'doEmbolden', 'startBash']) { const f = K[n].bind(K); K[n] = (...a) => { const v = f(...a); if (v) seen[n] = (seen[n] ?? 0) + 1; return v; }; }
    key('r', 82); run(40); key('r', 82); const gas = K.gases.length; key('f', 70); const darts = K.darts.length; run(60); key('f', 70); key('c', 67); me.ultCharge = 1e4; key('q', 81); const ml = K.martial('player'); run(130); key('q', 81); const off = !K.martial('player'); run(10);
    const rb = ptr.rightButtonDown; ptr.rightButtonDown = () => true; run(3); ptr.rightButtonDown = rb; return { seen, gas, darts, ml, off };`);
  ok('every key does its first and second job, once', r && r.gas === 1 && r.darts === 3 && r.ml && r.off && ['doKettle', 'doShock', 'doStrafe', 'doEmbolden', 'startBash'].every((k) => r.seen[k] === 1), r);
}
if (part === 'modes') {
  const r = await at(`const out = []; const k = K.api; Object.defineProperty(k, 'isInvasion', { configurable: true, get: () => true }); Object.defineProperty(k, 'isOnline', { configurable: true, get: () => true }); Object.defineProperty(k, 'broadcast', { configurable: true, value: (id) => out.push(id) }); gear('player', ${ALL}); master('player'); pin.foe = [420, 320]; const p = mob(360, 380); K.relaySpawns('player', [p]); K.offend('player', foe, 'ultimate'); cast('gas', 420); run(40); K.doKettle('player'); cast('tase', 420); run(60); K.doShock('player'); S.bashAt = 0; K.startBash('player', 0); K.doEmbolden('player'); cast('martial', 420); run(150); K.doStrafe('player'); run(60);
    return { ids: [...new Set(out.map((x) => x.split(':')[0]))], pc: out.filter((x) => x.startsWith('ath-pc')).pop(), sp: out.find((x) => x.startsWith('ath-sp')) };`);
  // The ally's machine: they are its `npc`, and nothing there is theirs to hurt.
  const g = r && await at(`const k = K.api; Object.defineProperty(k, 'isInvasion', { configurable: true, get: () => true }); Object.defineProperty(k, 'isOnline', { configurable: true, get: () => true }); gear('npc', ${ALL}); master('npc'); foe.netGhost = true; pin.me = [470, 320]; pin.foe = [420, 320]; let mine = 0; const mt = me.takeDamage.bind(me); me.takeDamage = (n, o) => { mine += n; return mt(n, o); }; K.replayNet(arg.sp); const px = K.protestors[0]?.x; K.replayNet(arg.pc); const cx = P.live()[0]?.x; K.replayNet('ath-bh:0.000'); run(200, (i) => { if (i % 12 === 0) K.replayNet(arg.pc); }); return { px, cx, rawp: Number(arg.sp.split(':')[1].split(',')[1]), rawc: Number(arg.pc.split(':')[2].split(',')[2]), cops: P.live().length, foes: K.targetsOf('npc').length, mine };`, { elementId: 'fire', enemyElementId: 'authority', difficulty: 3 }, r);
  ok('co-op: an ally is sent the lot', r && ['ath-sp', 'ath-pc', 'ath-kt', 'ath-lw', 'ath-bh', 'ath-em', 'ath-lt', 'ath-sf'].every((i) => r.ids.includes(i)), r?.ids);
  ok('and sees it where it is, with nobody of theirs hurt', g && g.px === g.rawp && g.cx === g.rawc && g.cops > 0 && g.foes === 0 && g.mine === 0, g);
  const q = await at(`gear('player', ${ALL}); master('player'); return { inv: K.api.isInvasion, foes: K.api.enemies.length };`, { elementId: 'authority', enemyElementId: 'fire', difficulty: 3, invasion: true });
  ok('the invasion scene runs with it', !!q, q);
}
if (part === 'look') {
  const shot = async (name, js) => { const r = await at(js); await page.screenshot({ path: `${out}/ath-${name}.png` }); if (r === null) ok(name, false); };
  await shot('bash', `gear('player', ${ALL}); pin.me = null; pin.foe = null; me.body.reset(380, 320); foe.body.reset(450, 320); for (const [x, y] of [[340, 230], [620, 250], [520, 420]]) mob(x, y); S.arrests = 2; K.callWagon('player', 560, 470, 0, 500); K.startBash('player', 0); for (let i = 0; i < 6; i++) window.step(1);`);
  await shot('kettle', `gear('player', ${ALL}); pin.me = [330, 320]; pin.foe = [500, 320]; aim(500, 320); cast('gas', 500); run(40); mob(560, 380); K.doKettle('player'); cast('tase', 500); run(70); K.doShock('player'); run(3);`);
  await shot('air', `gear('player', ${ALL}); pin.me = [300, 400]; pin.foe = [620, 360]; aim(620, 360); cast('martial', 620); mob(420, 300, 'thrower'); mob(480, 460); run(190); run(2);`);
  await shot('strafe', `gear('player', ${ALL}); pin.me = [300, 400]; pin.foe = [620, 360]; aim(620, 360); cast('martial', 620); run(190); K.doStrafe('player'); run(32);`);
  await shot('sheet', `master('player'); pin.me = [300, 340]; pin.foe = [620, 320]; aim(620, 320); K.offend('player', foe, 'ultimate'); const h = P.heat.player.get(foe); h.v = 21; run(900, () => { h.lastAt = now(); }); P.drive('player', 'van', []); run(28, () => { h.lastAt = now(); });`);
  await shot('law', `master('player'); gear('player', ${ALL}); pin.me = [400, 340]; pin.foe = [620, 320]; aim(620, 320); cast('martial', 620); run(190);`);
  await shot('lawbold', `master('player'); gear('player', ${ALL}); pin.me = [400, 340]; pin.foe = [620, 320]; aim(200, 420); cast('martial', 620); run(190); K.doEmbolden('player'); run(50);`);
  await shot('bold', `master('player'); gear('player', ${ALL}); pin.me = [400, 340]; pin.foe = [520, 320]; aim(620, 320); mob(330, 260); mob(450, 440, 'thrower'); P.add('player', 'swat', 300, 400); K.offend('player', foe, 'ultimate'); run(30); K.doEmbolden('player'); run(14);`);
}
ok('no errors', !errs.length, errs.slice(0, 4));
await b.close();
process.exit(bad ? 1 : 0);
