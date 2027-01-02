// Festivity (id `joviality`): gifts, Wrap, wishes, upgrades, Krampus. node .verify-festivity.mjs <base|gift|wrap|wish|refund|sleigh|bar|deliver|joy|krampus|keys|bot|botrefund|net|horde|modes|look>, against the dev server on :5173. One page runs several: gift,wrap. Side by side, four at a time.
// Loading is most of a run. `serve` keeps a loaded page open on port 9333 until it is stopped; CDP=1 then runs parts in it. Start it again after changing src.
import puppeteer from 'puppeteer-core';
const parts = (process.argv[2] ?? 'click').split(','), out = process.env.OUT ?? '.';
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
const DUEL = { elementId: 'joviality', enemyElementId: 'fire', difficulty: 3 }, FOE = { elementId: 'fire', enemyElementId: 'joviality', difficulty: 3 };
const at = (js, d = DUEL, a = null) => page.evaluate(({ js, d, a }) => new Function('d', 'arg', `
  const A = window.go('ArenaScene', d), K = A.kits.get('joviality'), me = A.player, foe = A.npc, S = K.sides.player, N = K.sides.npc, B = K.api.bounds, now = () => A.time.now;
  const ptr = A.input.activePointer; const put = (x, y) => { ptr.x = ptr.position.x = x; ptr.y = ptr.position.y = y; ptr.updateWorldPoint(A.cameras.main); return [ptr.worldX, ptr.worldY]; };
  const aim = (x, y) => { const [ax, ay] = put(0, 0), [bx, by] = put(1000, 1000); put((x - ax) / (bx - ax) * 1000, (y - ay) / (by - ay) * 1000); };
  for (const [o, name, was] of (window.__undo ?? []).reverse()) { if (was) Object.defineProperty(o, name, was); else delete o[name]; } window.__undo = []; // kits outlive the match, so a step takes back what the last one swapped
  const own = (name, value) => { window.__undo.push([K.api, name, Object.getOwnPropertyDescriptor(K.api, name)]); Object.defineProperty(K.api, name, { configurable: true, ...value }); };
  const gear = (who, slots, focus = '') => { const h = K.api.hasUpgrade.bind(K.api), hf = K.api.hasFocus.bind(K.api); own('hasUpgrade', { value: (o, s) => (o === who ? slots.includes(s) : h(o, s)) }); own('hasFocus', { value: (o, id) => (o === who ? id === 'joviality-' + focus : hf(o, id)) }); };
  gear('player', []); gear('npc', []);
  const master = (who, on = true) => { own(who === 'player' ? 'masteryOn' : 'npcMasteryOn', { value: () => on }); own(who === 'player' ? 'masteryBind' : 'npcMasteryBind', { value: () => (on ? 'jov-pierce' : null) }); };
  master('player', false); master('npc', false);
  const KEY = { e: A.eKey, r: A.rKey, f: A.fKey, q: A.qKey, c: A.masteryKey, space: K.api.spaceKey };
  const down = (...ks) => { for (const k of ks) { if (k === 'click') ptr.buttons = 1; else { KEY[k].isDown = true; KEY[k]._justDown = true; } } }, up = (...ks) => { for (const k of ks) { if (k === 'click') ptr.buttons = 0; else { KEY[k].isDown = false; KEY[k]._justDown = false; } } };
  up('click', 'e', 'r', 'f', 'q', 'c', 'space'); ptr.buttons = 0; A.pointerInputLatched = false;
  let took = []; const td = foe.takeDamage.bind(foe); foe.takeDamage = (n, o) => { took.push(Math.round(n * 10) / 10); return td(n, o); };
  const sum = () => { const v = took.reduce((x, y) => x + y, 0); took = []; return Math.round(v * 10) / 10; };
  const pin = { me: [200, 320], foe: [760, 560], heal: true };
  const run = (n, each) => { window.__blind = true; for (let i = 0; i < n; i++) { for (const [f, p] of [[me, pin.me], [foe, pin.foe]]) { if (p) f.body.reset(...p); if (pin.heal) f.hp = f.maxHp; } if (i === n - 1) window.__blind = false; window.step(1); if (each?.(i)) break; } };
  const D = K.desk, T = (f) => K.book.totals(f), lay = (o, x, y, kind, units = 1, mimic = false, sky = false) => K.layGift(o, K.seq++, x, y, kind, units, mimic, sky); const count = (n) => took.filter((x) => x === n).length;
  const shots = (o = true) => K.api.projectiles.getChildren().filter((p) => p.active && p.isFromPlayer === o);
  if (!d.bot) { foe.doAI = () => null; foe.body.setVelocity(0, 0); }
  aim(900, 320); run(20); took = []; ` + js)(d, a), { js, d, a }).catch((e) => { errs.push('step: ' + e.message.split('\n').slice(0, 4).join(' < ')); return null; });

const P = {
  async base() {
    let r = await at(`pin.foe = [400, 320]; pin.heal = false; const go = (red) => { S.nextRed = red; K.doOrnament('player', 900, 320); const h = [me.hp, foe.hp]; run(40); return [me.hp - h[0], foe.hp - h[1]]; }; foe.hp = 100; me.hp = 100; const a = go(true), b = go(false); S.selfAim = true; const c = go(true); me.hp = 100; const e = go(false); return { a, b, c, e };`);
    ok('red hurts 14 and green heals 14, them or us', r && r.a[1] === -14 && r.b[1] === 14 && r.c[0] === -14 && r.e[0] === 14, r);
    r = await at(`S.given = [{ kind: 'might', units: 1 }, { kind: 'haste', units: 2 }]; pin.me = null; me.body.reset(300, 300); K.doTree('player', 300, 300); run(60); const n = S.presents.length, grand = S.tree.grand; for (const p of [...S.presents]) { me.body.reset(p.x, p.y); run(2); } const t = T(me); run(1); return { n, grand, left: S.presents.length, dmg: t.dmg, speed: K.getPlayerSpeedMult(), foe: foe.giftIncomingMult };`);
    ok('the tree gives back what they opened', r && r.n === 2 && !r.grand && r.left === 0 && Math.abs(r.dmg - 1.15) < .001 && Math.abs(r.speed - 1.24) < .001 && Math.abs(r.foe - 1.15) < .001, r);
  },
  async gift() {
    let r = await at(`pin.foe = [700, 500]; lay('player', 200, 320, 'might'); lay('npc', 700, 500, 'might'); run(30); const kept = [S.gifts.length, N.gifts.length]; lay('player', 700, 500, 'ward'); run(3); const a = [S.gifts.length, foe.giftIncomingMult, S.given.length]; lay('npc', 200, 320, 'haste'); run(3); return { own: kept, a, me: me.giftSpeedMult };`);
    ok('the giver cannot open their own, the enemy can', r && r.own.join() === '1,1' && r.a[0] === 1 && Math.abs(r.a[1] - .88) < .001 && r.a[2] === 1 && Math.abs(r.me - 1.12) < .001, r);
    r = await at(`pin.me = null; me.body.reset(300, 320); me.body.setVelocity(0, 0); lay('npc', 420, 320, 'might'); run(200); return { x: me.x, v: K.playerVelocity(), lost: K.isPlayerControlLost() };`);
    ok('a person is never walked to a gift', r && Math.abs(r.x - 300) < 1 && r.v === null && !r.lost, r);
    r = await at(`pin.foe = [600, 320]; lay('player', 760, 320, 'might'); const g = S.gifts[0]; let first = 0, on = 0, n = 0; run(420, () => { n++; if (K.npcObjective()) { on++; first ||= now() - g.born; } }); N.lastHitAt = now(); const hurt = K.npcObjective(); lay('player', 100, 80, 'might'); return { first, share: on / n, hurt, want: g.wantAt - g.born };`);
    ok('a bot strolls over in spells, not at once, and not while hit', r && r.first >= 1100 && r.share > .15 && r.share < .75 && r.hurt === null, r);
  },
  async wrap() {
    let r = await at(`pin.foe = null; pin.heal = false; foe.body.reset(480, 320); K.doWrap('player', 900, 320); run(50); const b = D.boxes.player[0], hp = b?.hp; const body = b?.body; foe.body.setVelocity(200, 0); run(30); const x = foe.x; body.takeDamage(20, { source: foe }); run(1); const mid = b.hp; body.takeDamage(20, { source: foe }); run(2); return { hp, x, mid, left: D.boxes.player.length, again: D.canWrap(foe), stuns: foe.stunnedUntil > Date.now() };`);
    ok('wrapped: 35 health, held still, free to cast, out when it breaks', r && r.hp === 35 && Math.abs(r.x - 480) < 30 && r.mid === 15 && r.left === 0 && !r.again && !r.stuns, r);
    r = await at(`pin.foe = null; foe.body.reset(480, 320); K.doWrap('player', 900, 320); run(50); const h0 = D.boxes.player[0].hp; foe.castAbility('fireball', A.buildNpcContext?.(me.x, me.y) ?? K.api.buildNpcContext?.()); foe.emit('cast', 'x'); run(60); const h1 = D.boxes.player[0]?.hp ?? 0; run(600); return { h0, h1, left: D.boxes.player.length };`);
    ok('their casts wear it down, and it falls off in the end', r && r.h0 === 35 && r.h1 < 35 && r.left === 0, r);
    r = await at(`for (let i = 0; i < 3; i++) { const p = new window.__proj.Projectile(A, 330 + i * 30, 320, 'proj-fire', 20, false); K.api.projectiles.add(p); } K.doWrap('player', 900, 320); run(25); return { shots: shots(false).filter((p) => p.y === 320).length, gifts: S.gifts.length, mine: N.gifts.length };`);
    ok('shots it rolls over become gifts for them', r && r.shots === 0 && r.gifts === 3 && r.mine === 0, r);
    r = await at(`pin.heal = false; const b0 = A.input; K.shutIn('npc', me, 35); run(3); const v = K.playerVelocity(), lost = K.isPlayerControlLost(), box = D.boxOf(me); const inList = K.api.enemies.includes(box.body); aim(900, 320); run(2); const shot = new window.__proj.Projectile(A, me.x + 20, 320, 'proj-fire', 15, true); const took1 = K.blocksProjectile(shot); run(1); const hp = box.hp; box.body.takeDamage(40, { source: me }); run(3); return { v, lost, inList, took1, hp, out: K.playerVelocity(), still: K.api.enemies.includes(box.body) };`);
    ok('the player inside: rooted, and hits the paper', r && r.v?.vx === 0 && r.lost && r.inList && r.took1 && r.hp === 20 && r.out === null && !r.still, r);
  },
  async wish() {
    let r = await at(`pin.heal = false; S.pendingWish = 'fire'; K.doWishlist('player'); const left = S.wishes[0].left; run(200); const a = S.wishes[0].left; me.takeDamage(20, { trueDamage: true }); run(1); const back = S.wishes[0].left - a; S.wishes[0].left = 0.01; run(3); const t = T(me); return { left, a, back, n: S.wishes.length, t, list: K.book.of(me).wishes.map((w) => w.element) };`);
    ok('24s, pushed back by damage, then Fire for real', r && r.left === 24 && r.a < 21 && Math.abs(r.back - 2.4) < .05 && r.n === 0 && r.list.length >= 1 && (r.t.dmg > 1 || r.t.speed > 1), r);
    r = await at(`const bad = []; for (const d of K.wishable()) { K.book.all.clear(); K.deliverWish('player', d.id); const t = T(me); if (!K.book.of(me).wishes.length || Object.values(t).some((v) => !Number.isFinite(v))) bad.push(d.id); } run(3); return { n: K.wishable().length, bad, ids: K.wishable().map((d) => d.id) };`);
    ok('every one of 100 gives something', r && r.n === 100 && !r.bad.length, r);
    r = await at(`K.openMenu(); run(30); const c = K.menu.cells.length; aim(K.menu.cells[3].x, K.menu.cells[3].y); run(3); const text = K.menu.hover.text; down('click'); run(2); up('click'); run(3); return { c, text, open: !!K.menu, w: S.wishes.length };`);
    ok('the scroll lists all of them and a click writes one down', r && r.c === 100 && r.text.length > 10 && !r.open && r.w === 1, r);
  },
  async refund() {
    let r = await at(`gear('player', ['click']); pin.foe = [400, 320]; pin.heal = false; const go = (red, self) => { me.hp = foe.hp = 50; S.nextRed = red; S.selfAim = self; K.doOrnament('player', 900, 320); run(40); return [me.hp, foe.hp, K.refundsLeft('player')].join(); }; const out = [go(false, false), go(true, true), go(true, false), go(false, true), go(false, false), go(false, false)]; const none = K.refundsLeft('player'); run(330); const back = K.refundsLeft('player'); S.nextRed = false; S.selfAim = false; foe.hp = foe.maxHp; K.doOrnament('player', 900, 320); run(40); return { out, none, back, full: K.refundsLeft('player') };`);
    ok('mistakes undone three times, the rest lands; back in 5s; a full foe costs nothing', r && r.out.join(' ') === '50,50,2 50,50,1 50,36,1 64,50,1 50,50,0 50,64,0' && r.none === 0 && r.back === 3 && r.full === 3, r);
  },
  async sleigh() {
    const r = await at(`gear('player', ['e']); pin.foe = [500, 320]; K.doGift('player', 540, 320); run(30); const up0 = [S.gifts.length, took.length]; run(25); return { up0, took, left: S.gifts.length };`);
    ok('the sleigh: 22 as it lands, and the gift is there', r && r.up0.join() === '1,0' && r.took[0] === 22, r);
  },
  async bar() {
    const r = await at(`gear('player', ['r']); run(2); const cells = K.barCells(), click = (i) => { aim(cells[i].x + 16, cells[i].y + 16); run(1); down('click'); run(2); up('click'); run(2); }; click(2); const picks = [...S.picks]; const threw = S.ornaments.length; const w1 = Array.from({ length: 12 }, () => K.wrapUp('player').kind); click(7); const w2 = K.wrapUp('player'); click(8); const w3 = K.wrapUp('player'); K.grant(me, 'might', null); const d1 = T(me).dmg; K.grant(me, 'gold', null, 2); const d2 = T(me).dmg; return { n: cells.length, picks, threw, w1: [...new Set(w1)], w2, w3, d1, d2, y: cells[0].y };`);
    ok('the bar: effects, premium twice, golden for potency; no ornament thrown', r && r.n === 9 && r.picks.length === 1 && r.threw === 0 && r.w1.length === 1 && r.w1[0] === r.picks[0] && r.w2.units === 2 && r.w3.kind === 'gold' && r.w3.units === 2 && Math.abs(r.d1 - 1.15) < .001 && Math.abs(r.d2 - 1.195) < .001, r);
  },
  async deliver() {
    const r = await at(`gear('player', ['f']); pin.foe = null; foe.body.reset(270, 320); K.shutIn('player', foe, 35); run(3); const claims = K.claimsSpace(); down('space'); run(2); up('space'); const held = !!K.held('player'), slow = K.getPlayerSpeedMult(); aim(900, 320); run(10); took = []; down('space'); run(2); up('space'); run(60); return { claims, held, slow, took, x: foe.x, left: D.boxes.player.length };`);
    ok('Space picks up, Space throws: 26 and the box bursts', r && r.claims && r.held && r.slow === .8 && r.took.join() === '26' && r.x > 600 && r.left === 0, r);
  },
  async joy() {
    const r = await at(`gear('player', ['q']); S.given = [{ kind: 'might', units: 1 }]; K.doTree('player', 300, 300); return { grand: S.tree.grand, gold: S.presents.filter((p) => p.kind === 'gold').length, n: S.presents.length };`);
    ok('grand, and three golden', r && r.grand && r.gold === 3 && r.n === 4, r);
  },
  async krampus() {
    let r = await at(`master('player'); pin.foe = [500, 320]; for (let i = 0; i < 200; i++) K.newGift('player', 700, 100, false); const half = S.gifts.filter((g) => g.mimic).length; S.gifts = []; lay('player', 500, 320, 'might', 1, true); run(3); const bite = took.slice(); return { half, bite, boost: T(foe).dmg };`);
    ok('half are mimics, 14 a bite, the boost is still in there', r && r.half > 70 && r.half < 130 && r.bite.join() === '14' && r.boost > 1, r);
    r = await at(`master('player'); pin.heal = false; me.hp = 50; K.doTree('player', 300, 320); const n = S.mimics.length; run(160); const on = S.mimics.filter((m) => m.latchedAt).length; run(600); return { n, on, hp: me.hp, left: S.mimics.length };`);
    ok('tree mimics latch on and heal 3 a second for 8s each', r && r.n === 2 && r.on === 2 && r.hp >= 90 && r.hp <= 100 && r.left === 0, r);
    r = await at(`master('player'); pin.foe = [500, 320]; for (let i = 0; i < 5; i++) { K.grant(me, 'ward', null); } K.grant(foe, 'might', null); lay('player', 400, 320, 'might'); lay('npc', 440, 320, 'might'); run(2); took = []; const d0 = T(foe).dmg; down('c'); run(2); up('c'); run(40); return { took, d0, d1: T(foe).dmg, gifts: [S.gifts.length, N.gifts.length], again: K.doPierce('player', 0), ratio: K.getBarRatio('jov-pierce', now()) };`);
    ok('C: 16 + 4 a boost, sapped 15%, presents gone, on cooldown', r && r.took.join() === '36' && Math.abs(r.d0 - 1.15) < .001 && Math.abs(r.d1 - 1.1275) < .001 && r.gifts.join() === '0,0' && !r.again && r.ratio < 1, r);
  },
  async keys() {
    const r = await at(`aim(600, 320); down('e'); run(3); up('e'); const e = S.gifts.length; down('f'); run(3); up('f'); const f = S.rolls.length; down('r'); run(3); up('r'); const m = !!K.menu; down('r'); run(3); up('r'); const m2 = !!K.menu; me.ultCharge = 9999; down('q'); run(3); up('q'); const q = !!S.tree; down('click'); run(3); up('click'); const o = S.ornaments.length; ptr.buttons = 2; run(2); ptr.buttons = 0; run(1); return { e, f, m, m2, q, o, aim: S.selfAim };`);
    ok('every key', r && r.e === 1 && r.f === 1 && r.m && !r.m2 && r.q && r.o === 1 && r.aim, r);
  },
  async bot() {
    for (const [name, slots, mast] of [['plain', '', false], ['full', "'click', 'e', 'r', 'f', 'q'", true]]) {
      const r = await at(`gear('npc', [${slots}]); master('npc', ${mast}); const got = {}, tally = (k) => { got[k] = (got[k] ?? 0) + 1; }; for (const k of ['doOrnament', 'doGift', 'doWrap', 'doTree', 'showRefund', 'shutIn', 'throwBox', 'grab', 'throwCane', 'deliverWish', 'grant']) { const o = K[k].bind(K); K[k] = (...a) => { const v = o(...a); if (k !== 'grab' || v) tally(k); return v; }; } pin.me = null; pin.foe = null; me.body.reset(300, 320); foe.body.reset(600, 320); let n = 0; run(3600, () => { n++; me.hp = Math.max(me.hp, 60); if (foe.hp < 60) foe.hp = 90; if (n % 120 === 0) me.body.reset(200 + Math.random() * 500, 150 + Math.random() * 340); if (n % 50 === 0) { const a = Math.atan2(foe.y - me.y, foe.x - me.x), p = new window.__proj.Projectile(A, me.x, me.y, 'proj-fire', 5, true); K.api.projectiles.add(p); p.body.setVelocity(Math.cos(a) * 400, Math.sin(a) * 400); } }); for (const k of ['doOrnament', 'doGift', 'doWrap', 'doTree', 'showRefund', 'shutIn', 'throwBox', 'grab', 'throwCane', 'deliverWish', 'grant']) delete K[k]; return got;`, { ...FOE, bot: true });
      ok(`${name}: plays it all in a minute`, r && r.doOrnament > 15 && r.doGift > 2 && r.doWrap > 1 && r.shutIn > 0 && r.grant > 1 && (mast ? r.throwBox > 0 && r.throwCane > 0 : !r.showRefund && !r.throwCane), r);
    }
  },
  async botrefund() {
    const r = await at(`const go = (slots, hurt) => { gear('npc', slots); N.refunds = []; N.ornaments = []; N.nextRed = false; N.selfAim = false; foe.hp = hurt ? foe.maxHp - 30 : foe.maxHp; return K.npcJovOrnamentPlan(200); }; const plans = [go([], false), go(['click'], false), go(['click'], true)]; go(['click'], false); N.refunds = [now(), now(), now()]; plans.push(K.npcJovOrnamentPlan(200)); go(['click'], false); pin.heal = false; pin.me = [300, 320]; pin.foe = [500, 320]; run(1); me.hp = 50; K.doOrnament('npc', 300, 320); run(40); return { plans, hp: me.hp, spent: N.refunds.length };`, FOE);
    ok('a green with no use is thrown at them only while a refund will undo it', r && r.plans.join() === ',enemy,self,' && r.hp === 50 && r.spent === 1, r);
  },
  async net() {
    const sent = await at(`gear('player', ['click', 'e', 'r', 'f', 'q']); master('player'); const out = []; own('isOnline', { get: () => true }); own('broadcast', { value: (id) => out.push(id) }); pin.foe = [270, 320]; K.doGift('player', 600, 320); foe.hp = 50; S.nextRed = false; S.ornaments = []; K.smash('player', { red: false, self: false }, foe); K.rollNext('player'); foe.netGhost = true; K.doWrap('player', 900, 320); run(4); K.grab('player'); K.throwBox('player', 0); run(60); K.grant(me, 'might', null); foe.body.reset(400, 320); K.doPierce('player', 0); run(20); S.tree = null; S.given = []; K.doTree('player', 200, 320); run(30); for (const p of S.presents) { p.x = 200; p.y = 320; } run(60); S.pendingWish = 'fire'; K.doWishlist('player'); S.wishes[0].left = .01; run(2); return [...new Set(out)];`);
    const has = (re) => sent?.some((s) => re.test(s));
    ok('sent', sent && [/^jvl-gift:\d+:600:320:\w+:\d:m?s$/, /^jvl-rfd:\d+:\d+:g$/, /^jvl-next/, /^jvl-wrap:35/, /^jvl-grab/, /^jvl-throw:0/, /^jvl-pop/, /^jvl-pierce:/, /^jvl-sap/, /^jvl-claim:/, /^jvl-wish:fire/].every(has), sent);
    const r = await at(`const out = []; own('isOnline', { get: () => true }); own('broadcast', { value: (id) => out.push(id) }); foe.netGhost = true; pin.me = null; me.body.reset(200, 320); const H = (id) => K.replayNet(id), W = K.api.width; H('jvl-gift:7:' + (W - 200) + ':320:might:2:m'); run(2); const g = [T(me).dmg, out.slice()]; H('jvl-wrap:35'); run(2); const b = D.boxOf(me); b.body.takeDamage(10, { source: me }); run(1); H('jvl-grab'); H('jvl-throw:0'); run(6); const left = b.x < 200; H('jvl-pop'); run(1); const gone = !D.boxOf(me); H('jvl-sap'); const sap = K.book.of(me).sap; H('jvl-pierce:900:320:0:0.5'); const c = N.canes[0]; H('jvl-rfd:900:320:g'); const rf = [N.refunds.length, N.bursts.find((q) => q.kind === 'refund')?.x, W - 900]; H('jvl-gift:x:y'); H('jvl-wish:nope'); H('jvl-junk'); run(20); lay('player', 500, 500, 'might'); const id = S.gifts[0].id; H('jvl-got:' + id); const n = S.given.length; return { rf, g, left, gone, sap, ang: c.ang, n, out: [...new Set(out)], hp: me.hp };`);
    ok('heard, and turned round', r && r.rf[0] === 1 && r.rf[1] === r.rf[2] && Math.abs(r.g[0] - 1.3) < .001 && r.g[1].includes('jvl-got:7') && r.out.some((s) => s === 'jvl-box:22') && r.left && r.gone && r.sap === 1 && Math.abs(r.ang - Math.PI) < .001 && r.n === 1, r);
  },
  async horde() {
    const r = await at(`gear('player', ['click', 'e', 'r', 'f', 'q']); master('player'); pin.foe = null; me.isInvincible = true; const t0 = performance.now(); for (let i = 0; i < 20 && A.enemies.length < 3 && performance.now() - t0 < 30000; i++) window.step(120); const waited = performance.now() - t0; for (const f of A.enemies.slice(0, 3)) f.roomIndex = A.invasionKit.mansion?.currentRoom ?? f.roomIndex; A.invasionKit.refreshRoomVisibility(); pin.me = [480, 400]; run(1); const husks = K.targetsOf('player'), h = husks[0]; if (!h) return { none: A.enemies.length, waited }; h.hp = h.maxHp = 9999; const at = () => h.body.reset(560, 400); at(); K.desk.safe = new WeakMap(); const can = D.canWrap(h); K.shutIn('player', h, 35); run(5); const box = D.boxes.player.length, stun = h.stunnedUntil > Date.now(); K.grab('player'); const held = !!K.held('player'); K.throwBox('player', 0); run(60); const open = D.boxes.player.length, hurt = h.maxHp - h.hp; h.hp = 9999; lay('player', h.x, h.y, 'might'); run(3); const given = S.given.length; K.doPierce('player', Math.atan2(h.y - me.y, h.x - me.x)); K.doTree('player', 480, 300); S.nextRed = false; K.doOrnament('player', h.x, h.y); run(200); return { can, box, stun, held, open, hurt, given, mult: me.giftIncomingMult, n: husks.length, waited };`, { elementId: 'joviality', enemyElementId: 'fire', mode: 'invasion', invasionDifficulty: 'normal', bot: true });
    ok('husks: wrapped and stunned, thrown, open gifts; the rest runs', r && !r.none && r.can && r.box === 1 && r.stun && r.held && r.open === 0 && r.hurt > 0 && r.given === 1, r);
  },
  async modes() {
    let r = await at(`gear('player', ['click', 'e', 'r', 'f', 'q']); master('player'); lay('player', 500, 300, 'might'); S.given = [{ kind: 'might', units: 1 }]; K.doTree('player', 500, 300); run(60); const dry = K.graftSummons(500, 300, 400, 'npc', undefined, true), m = S.mimics.length, g = K.graftSummons(500, 300, 400, 'npc'); const moved = N.mimics.length; const n = K.purgeSummons(500, 300, 400, 'npc'); K.grant(me, 'ward', null); K.shutIn('npc', me, 35); run(3); const body = D.boxOf(me).body; K.reset(); run(3); return { dry, m, g, moved, n, tree: !!S.tree, mult: [me.giftIncomingMult, me.giftSpeedMult, me.giftDodge], boxes: D.boxes.npc.length, body: body.active };`);
    ok('grafted, purged, and reset clears everything', r && r.dry === r.m && r.g === r.m && r.moved === r.m && r.n >= 2 && !r.tree && r.mult.join() === '1,1,0' && !r.boxes && !r.body, r);
    for (const id of ['quantum', 'mirror', 'alkaline', 'space']) { const q = await at(`run(200); return 1;`, { elementId: id, enemyElementId: 'joviality', difficulty: 4, bot: true }); ok(`${id} against Festivity runs`, q === 1, q); }
  },
  async look() {
    const shot = async (name, js, d = DUEL) => { const r = await at(js, d); await page.screenshot({ path: `${out}/fest-${name}.png` }); ok(name, r !== null, r); };
    const all = `gear('player', ['click', 'e', 'r', 'f', 'q']);`, gifts = `['might', 'ward', 'haste', 'vigor', 'cheer', 'quick'].forEach((k, i) => lay('player', 420 + i * 60, 200, K.book.of(me).units[k] === undefined ? 'might' : k, i % 2 + 1)); lay('player', 780, 200, 'gold');`;
    await shot('wrap', `pin.foe = [620, 320]; ${gifts} K.shutIn('player', foe, 35); K.doWrap('player', 900, 420); run(20); return 1;`);
    await shot('scroll', `K.openMenu(); run(30); aim(K.menu.cells[20].x, K.menu.cells[20].y); run(3); return 1;`);
    await shot('bar', `${all} S.picks.add('haste'); S.premium = true; for (const id of ['fire', 'ice']) { S.pendingWish = id; K.doWishlist('player'); } run(200); const c = K.barCells()[8]; aim(c.x + 10, c.y + 10); K.doGift('player', 560, 360); run(31); return 1;`);
    await shot('confetti', `${all} pin.foe = [620, 360]; K.doGift('player', 560, 360); run(62); return 1;`);
    await shot('ornaments', `${all} pin.heal = false; pin.foe = [470, 320]; foe.hp = 50; for (const red of [true, false]) { S.nextRed = red; K.doOrnament('player', 900, 320 - (red ? 260 : -260)); } run(8); S.ornaments.forEach((o) => { o.travelled = 0; }); S.nextRed = false; K.doOrnament('player', 900, 320); run(6); K.smash('player', { red: false, self: false }, foe); run(21); return 1;`);
    await shot('tree', `${all} S.given = ['might', 'ward', 'haste', 'cheer'].map((kind) => ({ kind, units: 1 })); K.doTree('player', 420, 300); run(120); return 1;`);
    await shot('krampus', `${all} master('player'); pin.foe = [760, 320]; S.given = ['might', 'ward', 'haste', 'cheer'].map((kind) => ({ kind, units: 1 })); ${gifts} K.doTree('player', 420, 430); run(70); for (let i = 0; i < 8; i++) K.grant(me, 'might', null); K.doPierce('player', 0); run(14); return 1;`);
    await shot('carry', `${all} master('player'); pin.foe = null; foe.body.reset(270, 320); K.shutIn('player', foe, 35); run(3); K.grab('player'); S.nextRed = true; run(60); return 1;`);
  },
};

for (const p of parts) { part = p; if (!P[p]) { console.log('no part', p); bad++; continue; } await P[p](); }
if (errs.length) { bad++; console.log('ERRORS', [...new Set(errs)].join('\n')); }
console.log(bad ? `${bad} failed` : 'all passed', ((Date.now() - t0) / 1000).toFixed(1));
if (live) b.disconnect(); else await b.close();
process.exit(bad ? 1 : 0);
