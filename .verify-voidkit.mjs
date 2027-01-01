// Void (the element; .verify-void.mjs is the Hub's boss). node .verify-voidkit.mjs <base|fish|shop|decay|cloak|age|sea|dark|bot|botup|net|modes|look>, against the dev server on :5173. Three parts at a time.
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'fs';
const part = process.argv[2] ?? 'base', out = process.env.OUT ?? '.';
const b = await puppeteer.launch({ executablePath: process.env.HOME + '/.cache/ms-playwright/chromium_headless_shell-1228/chrome-headless-shell-linux64/chrome-headless-shell', args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'], defaultViewport: part === 'look' ? { width: 1440, height: 960 } : { width: 960, height: 640 }, protocolTimeout: 60000 });
const page = await b.newPage(), errs = [];
let bad = 0;
const ok = (name, pass, info) => { if (!pass) bad++; console.log(pass ? 'ok  ' : 'FAIL', name, JSON.stringify(info) ?? ''); };
page.on('pageerror', (e) => errs.push(e.message + ' ' + (e.stack ?? '').split('\n').slice(1, 4).join(' < ')));
await page.goto('http://localhost:5173', { waitUntil: 'domcontentloaded', timeout: 30000 });
await page.waitForFunction(() => window.game?.scene.getScenes(true).some((s) => s.scene.key === 'TitleScene'), { timeout: 40000 });
await page.evaluate(async () => {
  (await import('/src/data/CheatSave.ts')).createCheatSave(); (await import('/src/data/Cheats.ts')).setCheatMode?.(true);
  window.VS = await import('/src/data/VoidSigils.ts'); window.PD = await import('/src/data/PlayerData.ts'); window.CR = await import('/src/potions/Crates.ts'); window.VC = await import('/src/potions/VoidCrate.ts');
  const g = window.game; g.loop.raf.stop(); g.loop.smoothStep = false; window.__t = g.loop.now;
  const t0 = window.__t, d0 = Date.now(); Date.now = () => d0 + (window.__t - t0);
  const sm = g.scene, r = sm.render.bind(sm); window.__draw = false;
  sm.render = (x) => { if (window.__draw) r(x); else sm.isProcessing = false; };
  window.step = (n) => { for (let i = 0; i < n; i++) { window.__draw = i === n - 1 && !window.__blind; window.__t += 16; g.loop.step(window.__t); } };
  window.go = (key, data) => { const a = sm.getScenes(true); for (const s of a.slice(1)) sm.stop(s.scene.key); a[0].scene.start(key, data); window.step(8); return sm.getScene(key); };
});
// `shot(x,y,dmg)` puts an enemy shot on the field; `run(n)` steps with both fighters pinned; `sum()` is what the foe was dealt since last asked.
const DUEL = { elementId: 'void', enemyElementId: 'fire', difficulty: 3 };
const at = (js, d = DUEL) => page.evaluate(({ js, d }) => new Function('data0', `
  const A = window.go('ArenaScene', data0), K = A.kits.get('void'), me = A.player, foe = A.npc, S = K.sides.player, N = K.sides.npc, B = K.api.bounds;
  const ptr = A.input.activePointer; const put = (x, y) => { ptr.x = ptr.position.x = x; ptr.y = ptr.position.y = y; ptr.updateWorldPoint(A.cameras.main); return [ptr.worldX, ptr.worldY]; };
  const aim = (x, y) => { const [ax, ay] = put(0, 0), [bx, by] = put(1000, 1000); put((x - ax) / (bx - ax) * 1000, (y - ay) / (by - ay) * 1000); };
  const gear = (who, slots) => { const a = K.api, h = a.hasUpgrade.bind(a); Object.defineProperty(a, 'hasUpgrade', { configurable: true, value: (o, s) => (o === who ? slots.includes(s) : h(o, s)) }); };
  gear('player', []); gear('npc', []);
  let took = []; const td = foe.takeDamage.bind(foe); foe.takeDamage = (n, o) => { took.push(n); return td(n, o); };
  const sum = () => { const v = took.reduce((x, y) => x + y, 0); took = []; return v; };
  const pin = { me: [300, 320], foe: [800, 520] }; let heal = true; foe.doAI = () => null;
  const run = (n, each) => { window.__blind = true; for (let i = 0; i < n; i++) { for (const [f, p] of [[me, pin.me], [foe, pin.foe]]) { if (p) f.body.reset(...p); if (heal) f.hp = f.maxHp; } if (i === n - 1) window.__blind = false; window.step(1); if (each?.(i)) break; } };
  const shot = (x, y, dmg, vx = 0, vy = 0) => { const P = window.__Proj; const p = new P(A, x, y, 'proj-void-shard', dmg, false); A.projectiles.add(p); p.setPosition(x, y); p.body.setVelocity(vx, vy); return p; };
  const call = (kind, x, y) => { S.sigils = [kind, 'snapper', 'eel', 'puffer']; S.pick = 0; S.remnant = 100; const o = [me.x, me.y]; me.x = x; me.y = y; K.doAwaken('player'); me.x = o[0]; me.y = o[1]; return K.fish[K.fish.length - 1]; };
  aim(500, 320); run(20); took = []; ` + js)(d), { js, d }).catch((e) => { errs.push('step: ' + e.message.split('\n').slice(0, 4).join(' < ')); return null; });
// Vite may serve an edited module twice under two URLs: take the PotionSave that Crates itself uses.
await page.evaluate(async () => { window.saveMod = async () => import((await (await fetch('/src/potions/Crates.ts')).text()).match(/"([^"]*PotionSave\.ts[^"]*)"/)[1]); window.__Proj = (await import('/src/combat/Projectile.ts')).Projectile; });
const snap = async (name) => { mkdirSync(out, { recursive: true }); await page.screenshot({ path: `${out}/void-${name}.png` }); };

if (part === 'base') {
  let r = await at(`heal = false; const c = K.crystal('player'), hp = me.hp; me.takeDamage(20, { source: foe }); const body = hp - me.hp; shot(c.x + 60, c.y, 12, -4000, 0); run(4); const viaCrystal = hp - me.hp;
    const start = S.remnant; const p = shot(500, 200, 10, 0, 0); K.strip(p, 99, 'player'); const paid = S.remnant - start; const q = shot(c.x + 180, c.y, 5, 0, 300); run(2); const v = q.body.velocity.y; foe.body.reset(c.x + 100, c.y); pin.foe = [c.x + 100, c.y]; run(2); return { c, left: B.left, mid: B.centerY, body, viaCrystal, start, paid, v, slow: foe.voidSlowMult };`);
  ok('crystal on your own side; only it can be hurt', r && r.c.x - r.left === 92 && r.c.y === r.mid && r.body === 0 && r.viaCrystal > 0, r);
  ok('remnant: 35 to start, a shot pays; goop slows shots to a tenth and the foe to a quarter', r && r.start === 35 && r.paid === 5 && Math.abs(r.v - 30) < 3 && r.slow === 0.25, r);
  r = await at(`pin.foe = [380, 320]; run(2); sum(); const s = shot(370, 340, 5, 0, 0), big = shot(360, 300, 20, 0, 0); const r0 = S.remnant; K.doSlash('player', 500, 320); const d = sum(); const away = (K.doSlash('player', 100, 320), sum()); return { d, away, dead: !s.active, big: big.damage, gain: S.remnant - r0 };`);
  ok('Abyss Slash: 6, in front only, and cuts shots', r && r.d === 6 && r.away === 0 && r.dead && r.big === 14 && r.gain > 3, r);
}
if (part === 'fish') {
  let r = await at(`const no = (() => { S.remnant = 100; K.doAwaken('player'); return K.fish.length; }); pin.me = [700, 320]; run(2); const outside = no(); const c = K.crystal('player'); pin.me = [c.x + 60, c.y]; run(2); S.remnant = 5; K.doAwaken('player'); const poor = K.fish.length; S.sigils = ['snapper', 'eel', 'jelly', 'thrasher']; S.pick = 0; S.remnant = 50; K.doAwaken('player'); return { outside, poor, n: K.fish.length, left: S.remnant };`);
  ok('Awaken: only in the goop, only if you can pay', r && r.outside === 0 && r.poor === 0 && r.n === 1 && r.left === 42, r);
  r = await at(`const c = K.crystal('player'), res = {}; for (const kind of window.VS.FISH_KINDS) { K.shoal.reset(); K.barbs.length = 0; const f = call(kind, c.x + 60, c.y); run(80); if (kind === 'nurse') { heal = false; me.hp = 200; run(200); res.nurse = me.hp - 200; heal = true; continue; }
      if (kind === 'lionfish') { run(300); const n = K.barbs.length, z = K.barbs[0], p = shot(z.x + 40, z.y, 40, -900, 0); run(90); res.lionfish = [p.active ? 40 - p.damage : 0, n]; p.setActive(false); continue; } const ps = [0, 1, 2].map((i) => shot(c.x + 95 + i * 8, c.y - 12 + i * 12, 40, 0, 0)); S.remnant = 0; run(150); res[kind] = [Math.round(ps.reduce((n, p) => n + 40 - (p.active ? p.damage : 0), 0)), ps.filter((p) => !p.active).length, Math.round(S.remnant)]; for (const p of ps) p.setActive(false); } return res;`);
  ok('every fish does something to shots; the nurse heals', r && r.nurse > 0 && Object.entries(r).every(([k, v]) => k === 'nurse' || v[0] > 0), r);
  r = await at(`const c = K.crystal('player'); for (let i = 0; i < 12; i++) call('snapper', c.x + 40 + i * 4, c.y); const room = K.shoal.room('player'); return { room, n: K.fish.length };`);
  ok('room for ten; the oldest makes way', r && r.room <= 10 && r.n >= 5, r);
  r = await at(`const p = K.api; const key = (k, d) => { k.isDown = d; k._justDown = d; }; const c = K.crystal('player'); pin.me = [c.x + 60, c.y]; run(2); S.remnant = 100; S.sigils = ['snapper', 'eel', 'jelly', 'puffer']; key(p.eKey, true); run(2); key(p.eKey, false); run(2); const tap = K.fish.map((f) => f.kind).join(); key(p.eKey, true); aim(c.x + 160, c.y); run(20); const hover = K.radialHover; key(p.eKey, false); run(2); return { tap, hover, pick: S.pick, after: K.fish.map((f) => f.kind).join() };`);
  ok('E tapped calls the pick; held, the ring picks and calls', r && r.tap === 'snapper' && r.hover >= 0 && r.pick === r.hover && r.after.split(',').length === 2, r);
}
if (part === 'shop') {
  const r = await page.evaluate(async () => {
    const CS = await import('/src/data/Cheats.ts'); const V = window.VS;
    const inSave = () => Object.keys(localStorage).filter((k) => k.includes('elemental_void')).reduce((n, k) => n + (JSON.parse(localStorage[k]).crystals ?? 0), 0), before = inSave(); const real = window.PD.isUpgradeActive; const has = real('void', 'e');
    const Sv = await window.saveMod(); Sv.giveCrate('item-common'); Sv.giveCrate('item-common'); const no = window.VC.corruptWin('fire', 'item-common'), yes = window.VC.corruptWin('void', 'item-common'); const p1 = window.CR.openCrate('item-common'), p2 = window.CR.openCrate('item-common');
    const got = inSave() - before; V.addVoidCrystals(100); const c0 = V.voidCrystals();
    return { cheat: CS.cheatMode?.(), has, no, yes, first: p1.find((p) => p.kind === 'voidcrystal')?.n, second: p2.some((p) => p.kind === 'voidcrystal'), got, c0 };
  });
  ok('a win as Void with E+ corrupts one crate, and its crystals are paid once', r && r.has && !r.no && r.yes && r.first >= 3 && r.first <= 5 && !r.second && r.got === r.first, r);
  const s = await page.evaluate(() => { const V = window.VS; V.equipSigil(1, 'whale', true); const a = V.equippedSigils(true), shut = V.equippedSigils(false); V.equipSigil(2, 'whale', true); const again = V.equippedSigils(true); return { a, shut, again }; });
  ok('four slots, no doubles, shop fish need E+', s && s.a[1] === 'whale' && !s.shut.includes('whale') && s.shut.length === 4 && s.again.filter((k) => k === 'whale').length === 1, s);
}
if (part === 'decay') {
  const r = await at(`pin.foe = [310, 320]; run(70); const bare = S.decay; gear('player', ['click']); run(125); const two = S.decay; run(140); const full = S.decay; sum(); K.doSlash('player', 310, 320); const d = sum(); const key = 'void-slash'; const c = K.api.buildPlayerContext(310, 320); me.resetCooldown?.(key); me.castAbility(key, c); const cd = me.getCooldownRatio(key); pin.foe = [800, 320]; run(63); return { bare, two, full, d, cd, after: S.decay };`);
  ok('decay fills inside someone and goes twice as fast', r && r.bare === 0 && Math.abs(r.two - 0.5) < 0.04 && r.full === 1 && Math.abs(r.after - 0.5) < 0.05, r);
  ok('full decay: 11 a slash, 40% of the cooldown gone already', r && r.d === 11 && r.cd > 0.35 && r.cd < 0.45, r);
}
if (part === 'cloak') {
  let r = await at(`pin.me = null; pin.foe = [360, 326]; me.body.reset(300, 320); K.doCloak('player'); const sp = K.getPlayerSpeedMult(); me.body.reset(420, 320); pin.foe = [480, 326]; for (let i = 0; i < 12; i++) { me.body.reset(420 + i * 10, 320); run(1); } const n = K.trails.length; sum(); const slow = foe.voidSlowMult; const p = shot(470, 326, 9, 0, 100); run(2); const v = p.body.velocity.y; me.body.reset(700, 200); run(60); return { sp, n, slow, v, dot: sum(), left: p.damage, noVac: K.vacuum('player') };`);
  ok('faster, with a trail that slows, burns and wears shots down', r && r.sp === 1.4 && r.n >= 5 && r.slow === 0.65 && Math.abs(r.v - 40) < 4 && r.dot >= 3 && r.left < 9 && !r.noVac, r);
  r = await at(`gear('player', ['r']); pin.foe = null; foe.body.reset(520, 320); run(1); K.doCloak('player'); run(5); const did = K.vacuum('player'); run(30); const d0 = Math.hypot(foe.x - me.x, foe.y - me.y); run(90, () => { foe.x += 4; }); const d1 = Math.hypot(foe.x - me.x, foe.y - me.y); run(60); return { did, d0, d1, cloak: K.cloaked('player'), held: K.holds.length };`);
  ok('Vacuum Fill pulls them in and keeps them', r && r.did && r.d0 < 36 && r.d1 < 40 && !r.cloak && r.held === 0, r);
}
if (part === 'age') {
  let r = await at(`pin.foe = [500, 320]; S.remnant = 3; K.doAge('player'); const poor = K.ageOn('player'); S.remnant = 60; run(1); sum(); K.doAge('player'); K.api.fKey.isDown = true; const p = shot(450, 320, 6, 0, 0); run(63); const dealt = sum(), left = S.remnant; pin.foe = [300, 560]; run(10); const miss = sum(); K.api.fKey.isDown = false; run(2); return { poor, dealt, left, dead: !p.active, miss, on: K.ageOn('player') };`);
  ok('Age of Destruction: ~14 remnant and 32 damage a second, off when let go', r && !r.poor && r.dealt >= 28 && r.dealt <= 40 && r.left > 44 && r.left < 52 && r.dead && r.miss === 0 && !r.on, r);
  r = await at(`gear('player', ['f']); pin.foe = null; foe.body.reset(460, 320); S.remnant = 100; K.api.fKey.isDown = true; K.doAge('player'); run(50); const held = K.holds.length, d0 = foe.x - me.x; run(20, () => { foe.x += 5; }); const d1 = foe.x - me.x; const hp0 = K.holds[0]?.hp; me.takeDamage(20, { source: foe }); const hp1 = K.holds[0]?.hp; me.takeDamage(40, { source: foe }); const snapped = K.holds.length; run(20); const again = K.holds.length; return { held, d0, d1, hp0, hp1, snapped, again };`);
  ok('Grasping Maw holds them in front until 45 damage snaps it', r && r.held === 1 && r.d0 < 64 && r.d1 < 70 && r.hp0 - r.hp1 === 20 && r.snapped === 0 && r.again === 0, r);
}
if (part === 'sea') {
  let r = await at(`pin.foe = null; foe.body.reset(250, 200); const c = K.crystal('player'); call('snapper', c.x + 60, c.y); call('eel', c.x + 90, c.y + 40); const x0 = K.fish.map((f) => f.x); sum(); K.doSea('player'); run(75); const over = foe.x; const wave = sum(); const slow = foe.voidSlowMult; run(120); const swam = K.fish.map((f, i) => f.x - x0[i]); return { over, right: B.right, wave, slow, swam };`);
  ok('the wave carries them to the far wall, slowed; the fish set off', r && r.right - r.over < 60 && r.wave === 8 && r.slow === 0.2 && r.swam.every((v) => v > 20), r);
  r = await at(`const c = K.crystal('player'); pin.foe = [c.x + 330, c.y]; const f = call('snapper', c.x + 60, c.y); K.doSea('player'); run(70); pin.foe = [f.x + 120, f.y]; sum(); let hit = 0; run(500, () => { if (!K.fish.length) { hit = sum(); return true; } }); const g = call('eel', c.x + 60, c.y); pin.foe = [900, 100]; run(5); const hp = g.hp; const p = new window.__Proj(A, g.x + 30, g.y, 'proj-void-shard', 7, false); A.projectiles.add(p); p.body.setVelocity(-600, 0); run(8); const hurt = hp - g.hp; const n = K.fish.length; run(1100); return { hit, hurt, stopped: !p.active, n, sea: !!S.sea, home: K.fish.length };`);
  ok('a fish that arrives blows up on them; shots stop on fish and hurt them', r && r.hit > 0 && r.hurt > 0 && r.stopped, r);
  ok('then it drains', r && !r.sea, r);
}
if (part === 'dark') {
  const r = await at(`gear('player', ['q']); const c = K.crystal('player'), res = {}; for (const kind of window.VS.FISH_KINDS) { K.shoal.reset(); S.sea = null; pin.foe = [900, 100]; const f = call(kind, c.x + 60, c.y); K.doSea('player'); run(75); res[kind] = [K.fish.length, Math.round(f.hp), Math.round(f.x - c.x)]; K.shoal.blast(f.x, f.y, 5, 'player', 9999); run(5); res[kind].push(K.fish.length); } return res;`);
  ok('thirteen dark forms run without error', r && Object.keys(r).length === 13 && r.piranha[0] === 2 && r.snapper[3] >= 2, r);
}
if (part === 'bot' || part === 'botup') {
  for (const [tag, slots] of part === 'bot' ? [['plain', '[]']] : [['full', "['click','e','r','f','q']"]]) {
    const r = await page.evaluate(({ slots }) => { const A = window.go('ArenaScene', { elementId: 'fire', enemyElementId: 'void', difficulty: 4 }); const K = A.kits.get('void'), N = K.sides.npc, h = K.api.hasUpgrade.bind(K.api); const own = eval(slots); Object.defineProperty(K.api, 'hasUpgrade', { configurable: true, value: (o, s) => (o === 'npc' ? own.includes(s) : h(o, s)) });
      const seen = {}, rem = [], foe = A.npc, ca = foe.castAbility.bind(foe); foe.castAbility = (id, c) => { const r = ca(id, c); if (r) seen[id] = (seen[id] ?? 0) + 1; return r; }; let vac = 0, max = 0, dealt = 0, grips = 0, decay = 0; const v = K.vacuum.bind(K); K.vacuum = (o) => { const r = v(o); if (r) vac++; return r; };
      const me = A.player, td = me.takeDamage.bind(me); me.takeDamage = (n, o) => { dealt += n; return td(n, o); }; const P = window.__Proj; const x0 = foe.x; window.__blind = true;
      for (let i = 0; i < 3000; i++) { me.hp = me.maxHp; foe.hp = foe.maxHp; me.body.reset(300 + 120 * Math.sin(i / 90), 320 + 130 * Math.cos(i / 70)); if (i % 28 === 0) { const c = K.crystal('npc'), a = Math.atan2(c.y - me.y, c.x - me.x); const p = new P(A, me.x + 30, me.y, 'proj-void-shard', 10, true); A.projectiles.add(p); p.body.setVelocity(Math.cos(a) * 420, Math.sin(a) * 420); } window.step(1); max = Math.max(max, K.shoal.of('npc').length); grips += K.holds.some((q) => q.kind === 'mouth') ? 1 : 0; decay = Math.max(decay, N.decay); if (i % 300 === 0) rem.push([Math.round(N.remnant), K.shoal.of('npc').length, Math.round((foe.ultCharge ?? 0))].join('/')); }
      window.__blind = false; return { rem, seen, vac, max, dealt: Math.round(dealt), grips, decay, four: K.sigilsOf('npc'), kinds: [...new Set(K.fish.map((f) => f.kind))] }; }, { slots }).catch((e) => { errs.push(e.message.slice(0, 400)); return null; });
    ok(`bot, ${tag}: uses all five, builds a shoal`, r && ['void-slash', 'void-awaken', 'void-cloak', 'void-age', 'void-sea'].every((k) => r.seen[k] > 0) && r.max >= 3 && (tag === 'plain' || (r.vac > 0 && r.grips > 0 && r.decay > 0.1)), r);
  }
}
if (part === 'net') {
  const r = await at(`const out = []; const c = K.crystal('npc'); Object.defineProperty(K.api, 'isOnline', { configurable: true, value: true }); Object.defineProperty(K.api, 'broadcast', { configurable: true, value: (id) => out.push(id) });
    const mine = K.crystal('player'); call('eel', mine.x + 50, mine.y + 20); const sent = out.find((s) => s.startsWith('vd-s')); Object.defineProperty(K, 'isVoid', { configurable: true, value: () => true }); run(2); K.replayNet(sent); const f = K.fish.find((q) => q.owner === 'npc'); const pos = f && [Math.round(f.x), Math.round(f.y), f.kind]; const his = K.crystal('npc');
    K.shoal.blast(f.x, f.y, 5, 'npc', 6); const safe = out.filter((s) => s.startsWith('vd-f')).length; K.shoal.seaStarts('npc'); K.shoal.blast(f.x, f.y, 5, 'npc', 6); const told = out.filter((s) => s.startsWith('vd-f')); K.replayNet('vd-fk:' + K.fish.find((q) => q.owner === 'player').id); const mineLeft = K.fish.filter((q) => q.owner === 'player').length;
    K.doAge('npc'); const on = K.ageOn('npc'); K.replayNet('vd-ae'); const off = K.ageOn('npc'); K.doCloak('player'); gear('player', ['r']); K.vacuum('player'); gear('npc', ['r']); pin.foe = [480, 320]; run(1); K.replayNet('vd-v'); run(10); return { safe, sent, w: K.api.width, pos, off0: [mine.x + 50, his.x], told, mineLeft, on, off, vac: out.includes('vd-v'), heldMe: K.holds.some((h) => h.f === me), mult: (me.voidSlowMult = 0.2, K.getPlayerSpeedMult()) };`);
  ok('a fish arrives mirrored, hits are relayed both ways', r && r.pos && r.pos[0] === r.w - r.off0[0] && r.pos[2] === 'eel' && r.safe === 0 && r.told.length > 0 && r.mineLeft === 0, r);
  ok('stream end and vacuum cross over; no double slow online', r && r.on && !r.off && r.vac && r.heldMe && r.mult === 1, r);
}
if (part === 'modes') {
  const r = await at(`const c = K.crystal('player'); call('snapper', c.x + 60, c.y); call('eel', c.x + 60, c.y + 40); const dry = K.graftSummons(c.x + 60, c.y, 200, 'npc', undefined, true); const purged = K.purgeSummons(c.x + 60, c.y, 200, 'npc'); return { dry, purged, left: K.fish.length };`);
  ok('graft and purge both find fish', r && r.dry === 2 && r.purged === 2 && r.left === 0, r);
  const m = await at(`Object.defineProperty(K.api, 'isInvasion', { configurable: true, value: true }); run(3); const c = K.crystal('player'); const f = call('snapper', c.x + 40, c.y); const a = [f.x - K.crystal('player').x]; pin.me = [500, 400]; run(120); const d = K.crystal('player'); return { ride: [Math.round(d.x), Math.round(d.y)], off: [a[0], f.x - d.x], ward: me.voidWarded };`);
  ok('against husks the crystal and its fish travel, and the ward is off', m && Math.abs(m.ride[0] - 500) < 4 && Math.abs(m.ride[1] - 342) < 4 && Math.abs(m.off[0] - m.off[1]) < 6 && !m.ward, m);
}
if (part === 'look') {
  await at(`const c = K.crystal('player'); ['snapper','barracuda','eel','puffer','jelly','thrasher'].forEach((k, i) => { K.roomOf = () => 99; call(k, c.x + 40 + (i % 3) * 60, c.y - 80 + Math.floor(i / 3) * 130); }); S.sigils = ['snapper','barracuda','jelly','thrasher']; S.remnant = 47; pin.me = [c.x + 90, c.y]; pin.foe = [560, 320]; for (let i = 0; i < 6; i++) shot(c.x + 190 + i * 14, c.y - 90 + i * 34, 30, -20, 0); run(24); K.doSlash('player', 560, 320); run(6);`); await snap('guard');
  await at(`const c = K.crystal('player'); K.roomOf = () => 99; ['piranha','icefish','lionfish','nurse','frog','porpoise','whale'].forEach((k, i) => call(k, c.x - 30 + (i % 4) * 66, c.y - 90 + Math.floor(i / 4) * 160)); S.sigils = ['piranha','whale','frog','nurse']; pin.me = [c.x + 70, c.y]; S.remnant = 80; const e = K.api.eKey; e.isDown = true; aim(c.x + 170, c.y); for (let i = 0; i < 5; i++) shot(c.x + 180, c.y - 80 + i * 36, 30, -20, 0); run(60);`); await snap('shop-fish');
  await at(`gear('player', ['f','click']); pin.foe = null; foe.body.reset(430, 320); S.remnant = 100; S.decay = 1; K.doCloak('player'); pin.me = null; for (let i = 0; i < 10; i++) { me.body.reset(200 + i * 10, 420 - i * 10); run(1); } pin.me = [300, 320]; K.api.fKey.isDown = true; aim(700, 320); K.doAge('player'); run(40);`); await snap('maw');
  for (const [n, q] of [['sea', '[]'], ['dark', "['q']"]]) { await at(`gear('player', ${q}); const c = K.crystal('player'); K.roomOf = () => 99; window.VS.FISH_KINDS.forEach((k, i) => call(k, c.x - 40 + (i % 5) * 55, c.y - 120 + Math.floor(i / 5) * 110)); pin.foe = null; foe.body.reset(500, 300); K.doSea('player'); run(34); window.__mid = 1; ${n === 'sea' ? '' : 'pin.foe = [880, 320]; run(150);'}`); await snap(n); }
  const res = await page.evaluate(() => { const out = {}; const sc = window.go('MenuScene', {}); const P = sc.panels ?? sc.elementPanels ?? Object.values(sc).find((v) => v && typeof v.showCustomizeScreen === 'function'); out.p = !!P; if (P) { P.showCustomizeScreen('void', 960, 640, 480); window.step(90); } window.__P = P; return out; }); await snap('customize');
  await page.evaluate(async () => { const { VoidShop } = await import('/src/ui/VoidShop.ts'); window.VS.addVoidCrystals(50); const sc = window.game.scene.getScene('MenuScene'); const s = new VoidShop(sc, 960, 640, 900, () => {}); window.step(6); s.hover = 'frog'; s.say(); window.step(10); }); await snap('shop');
  await page.evaluate(async () => { const S = await window.saveMod(); window.VC.corruptWin('void', 'item-rare'); window.go('TitleScene'); S.giveCrate('item-rare'); window.game.scene.start('CrateScene', { campaign: false }); window.step(45); }); await snap('crate');
  console.log(JSON.stringify(res));
}
if (errs.length) { bad++; console.log('ERRORS', [...new Set(errs)].slice(0, 4)); }
await b.close();
process.exit(bad ? 1 : 0);
