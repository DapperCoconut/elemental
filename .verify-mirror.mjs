// Mirror. node .verify-mirror.mjs <click|stain|alts|dark|dual|mastery|awake|q|setup|scan1..scan4|bot|net|look>, against the dev server on :5173. Parts run side by side (four at a time). `scan` presses Q against every element.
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
// A step: the arena `A`, the kit `K`, the player's side `S`. `run(n)` steps with both pinned; `took` is what the foe really lost.
const DUEL = { elementId: 'mirror', enemyElementId: 'fire', difficulty: 3 };
const PRE = `
  const A = window.go('ArenaScene', d), K = A.kits.get('mirror'), me = A.player, foe = A.npc, S = K.sides.player, N = K.sides.npc;
  const ptr = A.input.activePointer; const put = (x, y) => { ptr.x = ptr.position.x = x; ptr.y = ptr.position.y = y; ptr.updateWorldPoint(A.cameras.main); return [ptr.worldX, ptr.worldY]; };
  const aim = (x, y) => { const [ax, ay] = put(0, 0), [bx, by] = put(1000, 1000); put((x - ax) / (bx - ax) * 1000, (y - ay) / (by - ay) * 1000); };
  const gear = (who, slots, focus = '') => { const a = K.api, h = a.hasUpgrade.bind(a), hf = a.hasFocus.bind(a);
    Object.defineProperty(a, 'hasUpgrade', { configurable: true, value: (o, s) => (o === who ? slots.includes(s) : h(o, s)) });
    Object.defineProperty(a, 'hasFocus', { configurable: true, value: (o, id) => (o === who ? id === 'mirror-' + focus : hf(o, id)) }); };
  gear('player', []); gear('npc', []);
  let took = []; const td = foe.takeDamage.bind(foe); foe.takeDamage = (n, o) => { const h = foe.hp, r = td(n, o); if (h !== foe.hp) took.push(h - foe.hp); return r; };
  const sum = () => { const v = took.reduce((x, y) => x + y, 0); took = []; return v; };
  const pin = { me: [300, 320], foe: [500, 320] };
  const run = (n, each) => { window.__blind = true; for (let i = 0; i < n; i++) { for (const [f, p] of [[me, pin.me], [foe, pin.foe]]) { if (p) f.body.reset(...p); f.hp = f.maxHp; } if (i === n - 1) window.__blind = false; window.step(1); if (each?.(i)) break; } };
  const key = (k, down) => K.setKey(K.rawKey(k.charCodeAt(0)), down);
  const still = () => { foe.doAI = () => null; };
  if (d.elementId === 'mirror') still(); aim(500, 320); run(20); took = [];
  const steal = (...slots) => { const o = K.copyOptions('player'); K.choose('player', slots.map((s) => o.find((q) => q.slot === s))); };
  const alt = (id, dark) => { S.alts = [id]; S.dark = new Set(dark ? [id] : []); };
`;
const at = (js, d = DUEL) => page.evaluate(({ js, d }) => new Function('d', js)(d), { js: PRE + js, d }).catch((e) => { errs.push('step: ' + e.message.split('\n').slice(0, 4).join(' < ')); return null; });

if (part === 'click') {
  for (const el of ['fire', 'water', 'laser', 'metal']) {
    const r = await at(`const own = d.enemyElementId; const go = (dist) => { S.readyAt = {}; pin.foe = [300 + dist, 320]; aim(300 + dist, 320); run(120); sum(); K.doClick('player', 300 + dist, 320); run(70); return sum(); };
      const n = 4; let near = 0, far = 0; for (let i = 0; i < n; i++) { near += go(70) / n; far += go(430) / n; } return { near, far, carried: A.playerIs(own), base: S.click.base };`, { ...DUEL, enemyElementId: el });
    ok(`${el}: far hits harder than near, and neither is silly`, r && r.far > r.near && r.far < 60 && r.near < 35 && r.near > 0, r);
    ok(`${el}: their kit is live for the click`, r?.carried, r?.carried);
  }
  const r = await at(`pin.foe = [800, 560]; aim(700, 320); let most = 0; const seen = new Set(); K.doClick('player', 700, 320); run(60, () => { most = Math.max(most, K.splits.length + K.shards.length); K.splits.forEach((s) => seen.add(s.lvl)); }); run(120); return { most, lv: [...seen], left: K.splits.length };`);
  ok('it is a fractal four deep, and cleans up', r && r.lv.length === 4 && r.most > 20 && r.left === 0, r);
}
if (part === 'stain') {
  for (const el of ['fire', 'water', 'ice']) {
    const r = await at(`gear('player', ['click']); const casts = []; const c = K.castAs.bind(K); K.castAs = (o, a, as, ...q) => { if (as === 'stain') casts.push(a.displayKey); return c(o, a, as, ...q); }; let burst = 0; const ad = K.addFx.bind(K); K.addFx = (k, ...q) => { if (k === 'stain') burst++; return ad(k, ...q); };
      for (let i = 0; i < 8; i++) { S.readyAt = {}; pin.foe = [560 + i * 12, 340]; K.doClick('player', 560 + i * 12, 320); run(60); } return { casts, burst };`, { ...DUEL, enemyElementId: el });
    ok(`${el}: panes go off, on their own clock`, r && r.burst > 0 && r.burst <= 6, r);
  }
}
if (part === 'alts') {
  let r = await at(`S.alts = []; const ids = ['twin', 'static', 'prism', 'silver']; for (const i of ids) K.addAlteration('player', i); const kept = S.alts.join(); const again = K.addAlteration('player', 'static'); return { kept, again };`);
  ok('three at once, the oldest goes; no dark side without the upgrade', r && r.kept === 'static,prism,silver' && !r.again, r);
  r = await at(`steal('e'); alt('twin'); K.goCopy(); const ab = K.borrowedOn('mir-slam'); const c = () => me.castAbility(ab.id, A.buildPlayerContext(500, 320)); const out = [c()]; run(2); out.push(c()); run(2); out.push(c()); return { out, ch: K.getCharges('mir-slam', A.time.now), cd: ab.cooldown };`);
  ok('Twin Pane: two casts, then none', r && r.out.join() === 'true,true,false', r);
  r = await at(`alt('static'); S.hitUntil = A.time.now + 1000; foe.takeDamage(5); const n = S.charged.get(foe)?.n; S.hitUntil = 0; run(2); sum(); let bolts = 0; const ad = K.addFx.bind(K); K.addFx = (k, ...q) => { if (k === 'bolt') bolts++; return ad(k, ...q); }; K.doClick('player', 500, 320); run(60); return { n, bolts, left: S.charged.get(foe)?.n ?? 0 };`);
  ok('Static: a stolen hit charges them and the click discharges it', r && r.n === 1 && r.bolts > 0 && r.left === 0, r);
  r = await at(`pin.foe = [850, 560]; alt('prism'); K.layPrism('player', 480, 320); K.doClick('player', 700, 320); let gain = 0; run(60, () => { for (const s of K.splits) gain = Math.max(gain, s.gain); }); return { gain, n: K.prisms.length, at: [K.prisms[0]?.x, K.prisms[0]?.y] };`);
  ok('Prism: a click through it is stronger and splits again', r && r.gain === 1.25 && r.n === 1, r);
  r = await at(`const m = K.mirrorPoint('player'); alt('symmetry'); S.hitUntil = A.time.now + 1e4; pin.foe = [m.x - 40, m.y]; run(2); sum(); const a = K.shapeHit('player', foe, 10, false); pin.foe = [300, 560]; run(2); const b = K.shapeHit('player', foe, 10, false); return { a, b, m };`);
  ok('Symmetry: +60% by the dark self only', r && r.a === 16 && r.b === 10, r);
  r = await at(`alt('silver'); S.back = { left: 1, until: A.time.now + 6000, dark: false }; aim(500, 320); run(1); sum(); me.hp = me.maxHp; me.takeDamage(10, { source: foe, sourceX: 200, sourceY: 320 }); const saved = me.hp === me.maxHp, back = sum(); me.takeDamage(10, { source: foe, sourceX: 200, sourceY: 320 }); return { saved, back, then: me.maxHp - me.hp };`);
  ok('Silver Backing: one hit from behind comes back', r && r.saved && r.back > 0 && r.then > 0, r);
  for (const el of ['water', 'ice', 'fire', 'wood']) {
    r = await at(`steal('e'); alt('invert'); aim(600, 320); K.goCopy(); const ab = K.borrowedOn('mir-slam'); let from = null; const c = K.castAs.bind(K); K.castAs = (o, a, as, tx, ty, fx, fy) => { from = [fx, fy, tx, ty].map(Math.round); return c(o, a, as, tx, ty, fx, fy); }; pin.foe = [600, 320]; me.castAbility(ab.id, A.buildPlayerContext(600, 320)); return { ab: ab.id, can: K.invertible('player', ab.id), from, drags: K.drags.length };`, { ...DUEL, enemyElementId: el === 'wood' ? 'gluttony' : el });
    ok(`Inversion on ${el}'s E: from the cursor back, or a pull`, r && (r.can ? r.from?.join() === '600,320,300,320' : r.drags === 1), r);
  }
}
if (part === 'dark') {
  let r = await at(`gear('player', ['f']); S.alts = []; for (const i of ['twin', 'static']) K.addAlteration('player', i); const f = K.addAlteration('player', 'static'); const on = [...S.dark]; K.addAlteration('player', 'static'); return { f, on, off: [...S.dark], n: S.alts.length };`);
  ok('Black Mirror: picking one again turns it over, and back', r && r.f && r.on.join() === 'static' && r.off.length === 0 && r.n === 2, r);
  r = await at(`steal('e'); alt('twin', true); K.goCopy(); const ab = K.borrowedOn('mir-slam'); me.hp = me.maxHp; const c = () => me.castAbility(ab.id, A.buildPlayerContext(500, 320)); const out = [c(), c(), c(), c()]; return { out, paid: me.maxHp - me.hp };`);
  ok('Triple Pane: three casts, 5 health each', r && r.out.join() === 'true,true,true,false' && r.paid === 15, r);
  r = await at(`alt('static', true); S.charged.set(foe, { n: 1, until: A.time.now + 5000, zapAt: 0 }); me.hp = me.maxHp; sum(); K.discharge('player', foe); return { dealt: sum(), self: me.maxHp - me.hp, stun: foe.stunnedUntil - Date.now() };`);
  ok('Live Wire: stuns, and shocks you', r && r.dealt > 0 && r.self === 4 && r.stun > 200, r);
  r = await at(`alt('prism', true); K.layPrism('player', 420, 320); S.alts = []; me.isInvincible = true; const c0 = K.api.projectiles.countActive(); K.castAs('npc', foe.element.abilities[0], 'stolen', 300, 320); let most = 0; run(50, () => { most = Math.max(most, K.api.projectiles.countActive()); }); return { c0, most };`);
  ok('Black Prism: their shot splits as well', r && r.most >= 3, r);
  r = await at(`pin.me = null; alt('invert', true); K.drag(me, 0, 110); const x = me.x; run(20); alt('symmetry', true); const m = K.mirrorPoint('player'); S.hitUntil = A.time.now + 1e4; pin.foe = [m.x, m.y]; run(1); const a = K.stolenHit('player', foe, 10, false); pin.foe = [me.x, 560]; run(1); return { moved: Math.round(me.x - x), a, b: K.stolenHit('player', foe, 10, false) };`);
  ok('Implosion drags, Asymmetry swings', r && Math.abs(r.moved - 110) < 25 && r.a === 23 && r.b === 7, r);
  r = await at(`S.back = { left: 3, until: A.time.now + 6000, dark: true }; aim(500, 320); run(1); me.hp = me.maxHp; const h = () => { const a = me.hp; me.takeDamage(10, { source: foe, sourceX: 200, sourceY: 320 }); return a - me.hp; }; const v = [h(), h(), h(), h()]; return v;`);
  ok('Cracked Backing: three', r && r.slice(0, 3).every((n) => n === 0) && r[3] > 0, r);
}
if (part === 'dual') {
  let r = await at(`gear('player', ['e']); K.openPicker('copy'); const n = K.picker.options.length; K.pick(0); const open = !!K.picker; K.pick(0); const same = K.picker?.got.length; K.pick(1); return { n, open, same, shut: !K.picker, got: S.steals.map((s) => s.slot) };`);
  ok('the picker takes two different ones', r && r.open && r.same === 1 && r.shut && r.got.join() === 'e,r', r);
  for (const [el, a, b] of [['fire', 'e', 'r'], ['water', 'r', 'f'], ['ice', 'e', 'f'], ['earth', 'e', 'r'], ['metal', 'e', 'f']]) {
    r = await at(`gear('player', ['e']); steal('${a}', '${b}'); const cast = []; me.on('cast', (id) => cast.push(id)); key('E', true); run(12); key('E', false); run(10); return { want: S.steals.map((s) => s.id), cast };`, { ...DUEL, enemyElementId: el });
    ok(`${el} ${a}+${b}: one press, both go off`, r && r.want.every((id) => r.cast.includes(id)), r);
  }
  r = await at(`gear('player', ['e']); Object.defineProperty(K.api, 'npcMasteryBind', { configurable: true, value: () => 'fire-x' }); return K.copyOptions('player').length;`);
  ok('an unknown mastery ability is not offered', r === 3, r);
}
if (part === 'mastery') {
  // Their C ability rides on E: every element whose mastery has one and whose bots play it.
  const list = await page.evaluate(async () => { const n = await import('/src/data/NpcLoadout.ts'), r = await import('/src/elements/ElementRegistry.ts'); return Object.keys(r.ELEMENT_MAP).map((el) => [el, Object.values(n.npcMasteryBinds(el))[0]]).filter((x) => x[1]); });
  const pick = process.env.ELS ? list.filter((x) => process.env.ELS.split(',').includes(x[0])) : list.filter((_, i) => i % 5 === 0);
  ok('there are some to try', pick.length > 0, [list.length, pick.length]);
  for (const [el, bind] of pick) {
    const press = (without) => at(`gear('player', ['e']); delete K.copiedBind; if (${without}) K.copiedBind = () => null; Object.defineProperty(K.api, 'npcMasteryBind', { configurable: true, value: () => d.bind }); const o = K.copyOptions('player'); const c = o.find((s) => s.slot === 'c'); if (!c) return { o: o.length }; steal('c'); let asked = 0; const cast = []; me.on('cast', (i) => cast.push(i)); key('E', true); const k = K.rawKey(69); run(2); /* Math reads the key before it asks. */ const taken = !K.peek(k) && (d.enemyElementId !== 'magic' || A.mathKit.hasParts('player')); const bound = A.masteryBindForElement?.(d.enemyElementId) ?? null; const live = A.elementId; run(10); key('E', false); run(20); return { name: K.stealName(c), live, taken, bound, cast };`, { ...DUEL, enemyElementId: el, bind });
    const r = await press(false), no = await press(true);
    ok(`${el}: their C on E, and only because it was copied`, r && r.live === el && r.taken && !no?.taken, [r, no?.taken]);
  }
}
if (part === 'awake') {
  let r = await at(`gear('player', ['r']); pin.me = null; const m = K.mirrorPoint('player'); K.doR('player', 0, 0); const there = Math.hypot(me.x - m.x, me.y - m.y) < 1, left = S.awakeUntil - A.time.now; run(3); aim(480, 200); pin.foe = [480, 120]; K.doClick('player', 480, 200); run(12); const roots = new Set([...K.splits.map((s) => s.click), ...K.shards.map((s) => s.click)]); return { there, left, throwers: roots.size };`);
  ok('awake for 3s, and it throws the fractal too', r && r.there && r.left === 3000 && r.throwers === 2, r);
  r = await at(`gear('player', ['r']); steal('e'); S.awakeUntil = A.time.now + 3000; const as = []; const c = K.castAs.bind(K); K.castAs = (o, a, k, ...q) => { as.push(a.id); return c(o, a, k, ...q); }; K.goCopy(); const ab = K.borrowedOn('mir-slam'); me.castAbility(ab.id, A.buildPlayerContext(500, 320)); run(14); return { as, id: ab.id };`, { ...DUEL, enemyElementId: 'water' });
  ok('and it answers the copied ability', r && r.as.length > 0, r);
  r = await at(`S.awakeUntil = A.time.now + 3000; const m = K.mirrorPoint('player'); pin.foe = [m.x, m.y - 150]; run(2); K.castAs('npc', foe.element.abilities[0], 'stolen', m.x, m.y); const n0 = K.api.projectiles.countActive(); run(40); return { n0, n1: K.api.projectiles.countActive() };`);
  ok('a shot at it breaks', r && r.n0 > 0 && r.n1 === 0, r);
}
if (part === 'q') {
  let r = await at(`me.ultCharge = 1e4; const c = K.fighter('player').ultCostOf; const q = K.theirQ('fire'); const mine = me.ultCost(K.api ? me.element.abilities[4] : q), theirs = foe.ultCost(q); me.ultCharge = mine - 1; key('Q', true); run(3); key('Q', false); const early = !!S.flat; me.ultCharge = mine; const cast = []; me.on('cast', (i) => cast.push(i)); key('Q', true); run(6); key('Q', false); run(4); const left = me.ultCharge; run(120); return { mine, theirs, early, cast, q: q.id, left, home: A.elementId, flat: !!S.flat };`);
  ok('a little cheaper than theirs, their ultimate, then home', r && !r.early && r.mine < r.theirs && r.mine / r.theirs > 0.8 && r.cast.includes(r.q) && r.left < r.mine / 2 && r.home === 'mirror' && !r.flat, r);
  r = await at(`me.ultCharge = 1e4; key('Q', true); run(6); key('Q', false); const el = A.elementId; run(300); return { el, flat: S.flat && [S.flat.form, S.flat.cast], live: A.elementId };`, { ...DUEL, enemyElementId: 'earth' });
  ok('a form keeps the whole kit', r && r.flat?.join() === 'true,true' && r.live === 'earth', r);
  r = await at(`me.ultCharge = 1e4; const mine = me.ultCost(me.element.abilities[4]); sum(); key('Q', true); run(4); key('Q', false); const n = K.shards.length; const left = 1e4 - me.ultCharge; run(80); return { n, left, mine, dealt: sum() };`, { ...DUEL, enemyElementId: 'growth' });
  ok('no use to a copy: the Grand Fractal', r && r.n >= 20 && Math.abs(r.left - r.mine) < 1 && r.dealt > 10 && r.dealt < 130, r);
  r = await at(`gear('player', ['q']); alt('twin'); me.ultCharge = me.ultCost(me.element.abilities[4]); key('Q', true); run(6); key('Q', false); run(90); return { again: K.flatteryReady('player'), bank: [...S.twin.values()] };`);
  ok('Copy No Longer: Twin Pane stores it', r && r.again && r.bank[0]?.bank === 0, r);
}
if (part === 'setup') {
  // Ultimates that need something first: the kit is worn, and pressing about with Q again gets most of them out. The charge is kept otherwise.
  for (const el of ['light', 'spore', 'stone', 'justice', 'debt', 'dream']) {
    const r = await at(`pin.me = null; pin.foe = null; foe.isInvincible = false; me.ultCharge = me.ultCost(me.element.abilities[4]); const full = me.ultCharge; let grand = 0; K.grandFractal = () => grand++; key('Q', true); run(3); key('Q', false); const worn = A.elementId, tray = K.borrowedOn('mir-slam')?.id; const cast = []; me.on('cast', (id) => cast.push(id)); const q = K.theirQ(d.enemyElementId).id;
      run(520, (i) => { aim(foe.x, foe.y); ptr.buttons = i % 30 < 15 ? 1 : 0; key('D', i % 120 < 60); key('A', i % 120 >= 60); if (i % 40 === 0) key('E', true); if (i % 40 === 5) key('E', false); if (i % 40 === 10) key('W', true); if (i % 40 === 20) key('W', false); if (i % 60 === 50) key('Q', true); if (i % 60 === 55) key('Q', false); return cast.includes(q); }); ptr.buttons = 0; return { worn, tray, got: cast.includes(q), grand, kept: me.ultCharge / full };`, { ...DUEL, enemyElementId: el });
    ok(`${el}: worn to set it up`, r && r.worn === el && r.tray && r.grand === 0 && (r.got || r.kept >= 1), r);
  }
}
if (part.startsWith('scan')) {
  const els = await page.evaluate(async () => Object.keys((await import('/src/elements/ElementRegistry.ts')).ELEMENT_MAP).filter((e) => e !== 'mirror'));
  const i = Number(part.slice(4)) - 1, mine = process.env.ELS ? process.env.ELS.split(',') : els.filter((_, n) => n % 4 === i);
  const seen = { form: [], cast: [], grand: [] }, odd = [];
  for (const el of mine) {
    const before = errs.length;
    const r = await at(`pin.foe = [440, 320]; aim(440, 320); me.ultCharge = 1e4; let grand = 0; const gf = K.grandFractal.bind(K); K.grandFractal = (o) => { grand++; gf(o); }; const cast = []; me.on('cast', (id) => cast.push(id)); const q = K.theirQ(d.enemyElementId);
      key('Q', true); run(8); key('Q', false); const form = !!S.flat?.form && S.flat.cast; run(70); const armed = !!S.flat && !S.flat.cast; S.flat = null; if (A.elementId !== 'mirror') K.goHome(); run(20); return { grand, form, armed, q: q?.id, hit: cast.includes(q?.id), live: A.elementId };`, { ...DUEL, enemyElementId: el });
    if (!r || errs.length > before) { odd.push([el, r, errs.slice(before)]); continue; }
    if (r.live !== 'mirror') odd.push([el, r]);
    seen[r.grand ? 'grand' : r.form ? 'form' : 'cast'].push(el + (r.armed ? '(menu)' : ''));
  }
  console.log(JSON.stringify(seen));
  ok('every Q did something and the Mirror came home', odd.length === 0, odd);
}
if (part === 'bot') {
  for (const el of ['fire', 'earth']) {
    const r = await at(`gear('npc', ['click', 'e', 'r', 'f', 'q']); me.isInvincible = true; N.steals = []; const seen = {}; const note = (k, v) => { if (v) seen[k] = (seen[k] ?? 0) + 1; }; const c = K.castAs.bind(K); K.castAs = (o, ...q) => { if (o === 'npc') note('as-' + q[1], 1); return c(o, ...q); }; foe.on('cast', (id) => note('cast:' + id, 1)); const gf = K.grandFractal.bind(K); K.grandFractal = (o) => { note('grand', 1); gf(o); };
      window.__blind = true; for (let i = 0; i < 3600; i++) { me.hp = me.maxHp; foe.hp = i % 1500 > 1000 ? foe.maxHp * 0.42 : foe.maxHp; foe.ultCharge = i % 1500 < 500 ? 1e4 : 0; me.body.reset(480 + Math.sin(i / 90) * 200, 320 + Math.cos(i / 70) * 120); window.step(1); note('two', N.steals.length === 2); note('alts3', N.alts.length === 3); note('dark', N.dark.size); note('awake', N.awakeUntil > A.time.now); note('flat', N.flat?.cast); } window.__blind = false; window.step(1); seen.end = A.npcElementId; return seen;`, { elementId: d0(el), enemyElementId: 'mirror', difficulty: 5 });
    // Kept charged, it is a titan most of the run against Earth: too little time as itself to turn its alterations over.
    for (const k of ['two', 'alts3', ...(el === 'fire' ? ['dark'] : []), 'awake', 'flat', 'cast:mir-flare']) ok(`bot against ${el}: ${k}`, r?.[k] > 0, r?.[k] ?? 0);
    console.log(JSON.stringify(r));
  }
}
function d0(el) { return el; }
if (part === 'net') {
  let r = await at(`const sent = []; const a = K.api; Object.defineProperty(a, 'isOnline', { configurable: true, get: () => true }); Object.defineProperty(a, 'broadcast', { configurable: true, value: (id) => sent.push(id) }); gear('player', ['click', 'e', 'r', 'f', 'q']);
    for (const i of ['static', 'prism', 'silver', 'static']) K.addAlteration('player', i); steal('e'); K.goCopy(); const ab = K.borrowedOn('mir-slam'); me.castAbility(ab.id, A.buildPlayerContext(500, 320)); K.goHome(); run(3); S.charged.set(foe, { n: 3, until: A.time.now + 8000, zapAt: 0 }); S.awakeUntil = A.time.now + 3000; K.doClick('player', 500, 320); run(60); K.pullAt('player', { x: 500, y: 320 }); K.grandFractal('player'); return sent;`);
  const kinds = [...new Set((r ?? []).filter(Boolean).map((s) => String(s).split(':')[0]))];
  ok('the owner tells of everything', ['mrx-al', 'mrx-pr', 'mrx-bk', 'mrx-bo', 'mrx-st', 'mrx-c', 'mrx-pl', 'mrx-gf', 'mrx-x'].every((k) => kinds.includes(k)), kinds);
  r = await at(`Object.defineProperty(K.api, 'isOnline', { configurable: true, get: () => true }); pin.me = [300, 320]; run(3); let hurt = 0; const t2 = me.takeDamage.bind(me); me.takeDamage = (n, o) => { hurt += n; return t2(n, o); }; const say = (id) => K.replayNet(id), W = K.api.width;
    say('mrx-al:static!.prism.silver'); const al = [N.alts.join(), [...N.dark].join()]; say('mrx-pr:200:300:1'); const pr = [Math.round(K.prisms[0].x), K.prisms[0].dark]; say('mrx-bk:3:6000:1'); say('mrx-bo:1:2:3:4:1'); say('mrx-st:400'); const st = me.stunnedUntil - Date.now(); say('mrx-pl:3.142'); const dr = K.drags.length; hurt = 0; say('mrx-gf'); run(60); const glass = hurt; say('mrx-c:200:200:500:320'); const thrown = K.splits.length; run(60); return { glass, thrown, al, pr, W, bk: !!N.back, st, dr, hurt };`, { elementId: 'fire', enemyElementId: 'mirror', difficulty: 3 });
  ok('the other machine shows it, flipped, and its glass decides no damage', r && r.al.join('|') === 'static,prism,silver|static' && r.pr[0] === r.W - 200 && r.pr[1] && r.bk && r.st > 300 && r.dr === 1 && r.glass === 0 && r.thrown > 0, r);
}
if (part === 'look') {
  mkdirSync(out, { recursive: true });
  const shot = (n, x = 0, y = 0, w = 960, h = 640) => page.screenshot({ path: `${out}/mirror-${n}.png`, clip: { x: x * 2, y: y * 2, width: w * 2, height: h * 2 } });
  await at(`pin.foe = [760, 320]; aim(760, 320); run(10); gear('player', ['click']); K.doClick('player', 760, 320); run(26); return 1;`); await shot('fractal');
  await at(`gear('player', ['r', 'f']); S.alts = ['symmetry', 'silver', 'static']; S.awakeUntil = A.time.now + 3000; S.back = { left: 1, until: A.time.now + 6000, dark: false }; S.charged.set(foe, { n: 3, until: A.time.now + 8000, zapAt: 1e12 }); K.putPrism('player', 420, 250, false); K.putPrism('player', 420, 400, true); pin.foe = [560, 320]; run(20); return 1;`); await shot('alts');
  await at(`gear('player', ['f']); S.alts = ['twin', 'static']; S.dark = new Set(['static']); K.openPicker('alter'); run(30); return 1;`); await shot('cards');
  await at(`me.ultCharge = 1e4; key('Q', true); run(8); key('Q', false); run(6); return 1;`, { ...DUEL, enemyElementId: 'growth' }); await shot('grand');
}
ok('no errors', errs.length === 0, errs.slice(0, 3).join(' | ').slice(0, 900));
b.process()?.kill('SIGKILL');
process.exit(bad ? 1 : 0);
