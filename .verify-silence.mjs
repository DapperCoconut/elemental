// Silence (id `mute`), its relic, upgrades and mastery. node .verify-silence.mjs <click|blade|restock|panic|relic|bounty|hunt|team|fade|hush|bot|net|look>, against the dev server on :5173. Parts run side by side (three at a time).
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
const DUEL = { elementId: 'mute', enemyElementId: 'fire', difficulty: 3 };
const at = (js, d = DUEL) => page.evaluate(({ js, d }) => new Function('d', `
  const A = window.go('ArenaScene', d), K = A.kits.get('mute'), me = A.player, foe = A.npc, S = K.sides.player, N = K.sides.npc;
  const ptr = A.input.activePointer; const put = (x, y) => { ptr.x = ptr.position.x = x; ptr.y = ptr.position.y = y; ptr.updateWorldPoint(A.cameras.main); return [ptr.worldX, ptr.worldY]; };
  const aim = (x, y) => { const [ax, ay] = put(0, 0), [bx, by] = put(1000, 1000); put((x - ax) / (bx - ax) * 1000, (y - ay) / (by - ay) * 1000); };
  const gear = (who, slots, focus = '') => { const a = K.api, h = a.hasUpgrade.bind(a), hf = a.hasFocus.bind(a);
    Object.defineProperty(a, 'hasUpgrade', { configurable: true, value: (o, s) => (o === who ? slots.includes(s) : h(o, s)) });
    Object.defineProperty(a, 'hasFocus', { configurable: true, value: (o, id) => (o === who ? id === 'mute-' + focus : hf(o, id)) }); };
  const master = (who, on = true) => { const a = K.api, h = who === 'player' ? 'masteryOn' : 'npcMasteryOn', b = who === 'player' ? 'masteryBind' : 'npcMasteryBind'; a[h] = () => on; Object.defineProperty(a, b, { configurable: true, value: () => (on ? 'mute-hush' : null) }); };
  const clear = () => { foe.silencedUntil = 0; me.silencedUntil = 0; for (const m of [K.marks, K.wounds, K.panics, K.slices, K.bleeds, K.canAgain]) m.clear(); S.focus = null; };
  gear('player', []); gear('npc', []); master('player', false); master('npc', false);
  let took = []; const td = foe.takeDamage.bind(foe); foe.takeDamage = (n, o) => { took.push(n); return td(n, o); };
  const sum = () => { const v = took.reduce((x, y) => x + y, 0); took = []; return v; };
  const pin = { me: [300, 320], foe: [500, 320] };
  const run = (n, each) => { window.__blind = true; for (let i = 0; i < n; i++) { for (const [f, p] of [[me, pin.me], [foe, pin.foe]]) { if (p) f.body.reset(...p); f.hp = f.maxHp; } if (i === n - 1) window.__blind = false; window.step(1); if (each?.(i)) break; } };
  aim(500, 320); run(20); took = []; ` + js)(d), { js, d }).catch((e) => { errs.push('step: ' + e.message.split('\n').slice(0, 4).join(' < ')); return null; });
const ALL = `['click', 'e', 'r', 'f', 'q']`;

if (part === 'click') {
  const r = await at(`const no = K.toggleCan('player'); gear('player', ['click']); K.toggleCan('player'); K.shoot('player', 0); const shut = S.bullets.length; run(70); K.doTechnique('player', 500, 320); const b = S.bullets[0]; const v = Math.round(b.vx); foe.body.reset(900, 600); pin.foe = [900, 600]; S.bullets = []; pin.foe = [500, 320]; run(2); took = []; clear(); K.shoot('player', 0); run(16); const dmg = took.slice(), mute = foe.silencedUntil - Date.now(); foe.silencedUntil = 0; run(20); K.shoot('player', 0); run(16); const again = foe.silencedUntil; run(150); K.shoot('player', 0); run(16); const later = foe.silencedUntil > Date.now(); return { no, shut, v, dmg, mute, again, later, seen: [K.seesShot('player'), K.seesShot('npc')] };`);
  ok('a second to fit; faster, weaker, silences, then not again for a while', r && !r.no && r.shut === 0 && r.v === 1380 && r.dmg.join() === '6' && r.mute > 700 && r.again === 0 && r.later, r);
  ok('only the shooter sees it', r && r.seen.join() === 'true,false', r?.seen);
}
if (part === 'blade') {
  const r = await at(`gear('player', ['e']); K.doHollow('player'); const farLoad = S.loadUntil > 0 && S.strikes === 0; S.loadUntil = 0; pin.foe = [370, 320]; run(2); K.doHollow('player'); const got = [S.strikes, S.loadUntil]; pin.me = null; pin.foe = [450, 320]; me.body.reset(300, 320); run(2); clear(); took = []; const x0 = me.x; K.doTechnique('player', 450, 320); run(14); const dash = Math.round(me.x - x0), hit = took.slice(), w = K.isWounded(foe, 'player'), left = S.strikes; took = []; S.focus = null; me.body.reset(200, 320); pin.me = [200, 320]; run(2); S.strikes = 0; K.shoot('player', 0); run(24); const shot = took.slice(); return { farLoad, got, dash, hit, w, left, shot };`);
  ok('E far loads, E close gives three strikes', r && r.farLoad && r.got.join() === '3,0', r);
  ok('a strike dashes in, hits for 26, wounds; bullets then hit 25% harder', r && r.dash > 70 && r.dash <= 95 && r.hit.join() === '26' && r.w && r.left === 2 && r.shot.join() === '10', r);
}
if (part === 'restock') {
  const r = await at(`pin.me = null; me.body.reset(300, 320); K.doSanctuary('player'); run(3); const no = K.canRestock('player'); gear('player', ['r']); me.body.reset(620, 320); run(2); took = []; const yes = K.doRestock('player', 0, 0); run(20); const out = { no, yes, x: Math.round(me.x), rounds: S.rounds, hit: took.slice(), mute: me.silencedUntil - Date.now(), twice: K.doRestock('player', 0, 0), sanct: !!S.sanct }; return out;`);
  ok('R again: back to the middle, loaded, through them, then silenced', r && !r.no && r.yes && r.x === 300 && r.rounds === 5 && r.hit.join() === '20' && r.mute > 2400 && !r.twice && r.sanct, r);
  const v = await at(`gear('player', ['r'], 'vow'); pin.me = null; me.body.reset(300, 320); K.doSanctuary('player'); run(3); K.doRestock('player', 420, 320); run(20); return [Math.round(me.x), Math.round(S.sanct.x), S.rounds];`);
  ok('under Vow it goes to the cursor and the circle comes', v && v.join() === '420,420,3', v);
}
if (part === 'panic') {
  const r = await at(`const setup = () => { clear(); K.mark('player', foe); K.wound('player', foe); foe.silencedUntil = Date.now() + 2000; S.focus = { t: foe, stacks: 10, lastHit: A.time.now, tickAt: Infinity }; }; setup(); const n = K.markCount('player', foe); K.doFocus('player'); const bare = K.panics.size; run(2); gear('player', ['f']); setup(); took = []; K.doFocus('player'); const p = K.panics.get(foe), dmg = took.slice(); const len = p.until - A.time.now, b = K.boost(foe, 'player'); const gone = [K.marks.size, K.wounds.size, !!S.focus];
    K.wound('player', foe); S.focus = null; foe.silencedUntil = 0; took = []; K.shoot('player', 0); run(16); const shot = took.slice(); const n2 = K.markCount('player', foe); K.doFocus('player'); const again = K.panics.get(foe).n; return { n, bare, pn: p.n, dmg, len, b, gone, shot, n2, again };`);
  ok('F leaves panic, longer and stronger for more', r && r.n === 4 && r.bare === 0 && r.pn === 4 && r.len === 7000 && Math.abs(r.b - 1.4) < 1e-6 && r.gone.join() === '0,0,false', r);
  ok('it strengthens the others and can be detonated itself', r && r.shot.join() === '11' && r.n2 === 3 && r.again === 3, r);
}
if (part === 'relic') {
  const r = await at(`const none = K.relics.gemsOn(foe).length; K.mark('player', foe); run(3); const one = K.relics.gemsOn(foe); K.wound('player', foe); foe.silencedUntil = Date.now() + 3000; K.addSlice('player', foe); run(3); const four = K.relics.gemsOn(foe); aim(500, 320); run(2); const off = !!K.relics.hovered; aim(500, 254); run(3); const on = K.relics.hovered === foe, txt = K.relics.texts.filter((t) => t.visible).map((t) => t.text); K.doFocus('player'); const burst = K.relics.shatters.length; run(3); const after = K.relics.gemsOn(foe).length; clear(); run(80); return { none, one, four, off, on, txt, burst, after, left: K.relics.busy };`);
  ok('a gem for each effect', r && r.none === 0 && r.one.join() === 'hollow' && r.four.length === 4, r);
  ok('point at it to read it', r && !r.off && r.on && r.txt.length === 8 && r.txt.some((t) => t.startsWith('Wounded')), r?.txt);
  ok('F shatters it', r && r.burst === 1 && r.after === 0 && !r.left, r);
}
if (part === 'bounty') {
  const r = await at(`K.contracts.reset(); run(3); const bare = K.contracts.side('player').slots.filter(Boolean).length; gear('player', ['q']); run(3); const c = K.contracts, sd = c.side('player'); const two = sd.slots.filter(Boolean).length, hunt = !!sd.hunt; const mk = (deed, need, reward) => ({ extreme: false, goal: { deed, n: need, text: 'x' }, reward, have: 0, need, target: null, born: 0, movedAt: A.time.now, endedAt: 0, won: false });
    sd.slots = [mk('silence', 3, { text: 'dmg', dmg: 0.15, ms: 12000 }), mk('knife', 1, { text: 'spd', speed: 0.2, ms: 12000 })]; for (let i = 0; i < 3; i++) { pin.foe = [360, 330]; if (!S.sanct) K.doSanctuary('player'); run(2); pin.foe = [700, 330]; run(2); } const sil = sd.slots[0].won, mult = c.damageMult('player'); K.doTechnique('player', 360, 320); pin.foe = [360, 320]; run(2); K.doTechnique('player', 360, 320); run(1); const kn = sd.slots[1].won, spd = K.getPlayerSpeedMult(); const old = sd.slots[0]; run(300); const fresh = !!sd.slots[0] && sd.slots[0] !== old; const c0 = sd.slots[0]; c0.movedAt = -1e6; run(300); return { bare, two, hunt, sil, mult, kn, spd, fresh, stale: !c0.won && !!sd.slots[0] && sd.slots[0] !== c0 };`);
  ok('two contracts, done by playing, paid at once, replaced', r && r.bare === 0 && r.two === 2 && !r.hunt && r.sil && Math.abs(r.mult - 1.15) < 1e-6 && r.kn && Math.abs(r.spd - 1.2) < 1e-6 && r.fresh && r.stale, r);
}
if (part === 'bounty') {
  const src = await (await fetch('http://localhost:5173/src/elements/kits/SilenceContracts.ts')).text();
  const all = [...src.matchAll(/text: ['"]([^'"]{4,})['"]/g)].map((m) => m[1]);
  const w = await at(`const wide = {}; for (const [t, b] of ${JSON.stringify(all.map((t) => [t, /^(Silence|Land|Detonate|Deal|Wound|Slash|Panic|Kill)/.test(t)]))}) { const o = A.add.text(0, 0, b || /20s|80|fully/.test(t) ? t : t + '  0/3', { fontFamily: 'Arial', fontSize: '11px', fontStyle: b ? 'bold' : 'normal' }); if (o.width > 170) wide[t] = o.width; o.destroy(); } return wide;`);
  ok('every line fits its paper', w && all.length >= 24 && !Object.keys(w).length, { n: all.length, w });
}
if (part === 'hunt') {
  const r = await at(`gear('player', ['q']); const f2 = { x: 0, y: 0 }; const T = K.targetsOf.bind(K); const other = me === foe ? null : Object.create(foe); Object.defineProperties(other, { x: { value: 800, writable: true }, y: { value: 100, writable: true }, hp: { value: 50, writable: true } }); K.targetsOf = (o) => (o === 'player' ? [foe, other] : T(o)); K.contracts.reset(); K.contracts.tick('player'); const sd = K.contracts.side('player'), h = sd.hunt; const has = !!h; h.target = foe; h.goal = { way: 'knife', text: 'x' }; h.reward = { text: 'big', dmg: 0.5, ms: 20000 }; K.contracts.noteKill('player', foe, ['knife', 'silenced']); const paid = [h.won, K.contracts.damageMult('player')]; K.contracts.reset(); K.contracts.tick('player'); const h2 = K.contracts.side('player').hunt; h2.target = foe; h2.goal = { way: 'knife', text: 'x' }; K.contracts.noteKill('player', foe, ['bullet']); const lost = [h2.won, h2.endedAt > 0];
    K.contracts.reset(); K.contracts.tick('player'); const h3 = K.contracts.side('player').hunt; h3.target = foe; h3.goal = { way: 'bullet', text: 'x' }; let seen = null; const nk = K.contracts.noteKill.bind(K.contracts); K.contracts.noteKill = (o, f, w) => { seen = w; nk(o, f, w); }; foe.hp = 1; foe.silencedUntil = Date.now() + 500; K.hit('player', foe, 50, undefined, 'bullet'); return { has, paid, lost, seen, real: h3.won };`);
  ok('an extreme contract on one of several, only for the right kill', r && r.has && r.paid.join() === 'true,1.5' && r.lost.join() === 'false,true' && r.seen?.join() === 'bullet,silenced' && r.real, r);
}
if (part === 'team') {
  // The real thing: two foes with a body each in a 2V2, and husks in an Invasion.
  const r = await at(`gear('player', ${ALL}); master('player'); A.pairKit.foes[0].isInvincible = false; pin.foe = [700, 200]; K.contracts.reset(); run(3); const foes = K.targetsOf('player'), h = K.contracts.side('player').hunt; const second = foes.find((f) => f !== foe); if (!second || !h) return { n: foes.length, h: !!h }; h.target = second; h.goal = { way: 'detonation', text: 'x' }; const before = K.contracts.damageMult('player'); h.reward = { text: 'x', dmg: 0.5, ms: 20000 }; second.setPosition(me.x + 150, me.y); K.mark('player', second); K.wound('player', second); run(2); const gems = K.relics.gemsOn(second); second.hp = 5; run(1); second.hp = 5; K.doFocus('player'); const won = h.won, m = K.contracts.damageMult('player'); run(700); return { n: foes.length, gems, won, before, m, plain: K.oppression.plainLevel(second), lead: K.oppression.levels('player') };`, { ...DUEL, format: 'pair', pair: { ally: 'ice', foe: 'earth' } });
  ok('in a 2V2: a relic on the second foe, and the extreme contract pays for the right kill', r && r.n === 2 && r.gems.join() === 'hollow,wound' && r.won && r.m === 1.5, r);
  const v = await at(`gear('player', ${ALL}); master('player'); pin.foe = null; me.isInvincible = true; let n = 0, most = 0, hunt = false, gems = 0, pull = 0; for (let i = 0; i < 20 && A.enemies.length < 3; i++) window.step(120); const waited = A.enemies.length; A.enemies.slice(0, 3).forEach((f, i) => { f.roomIndex = A.invasionKit.mansion?.currentRoom ?? f.roomIndex; f.maxHp = f.hp = 9000; f.body.reset(560 + i * 40, 280 + i * 40); }); me.body.reset(330, 320); A.invasionKit.refreshRoomVisibility(); const hk = A.enemies[0]; K.mark('player', hk); K.wound('player', hk); run(3); const onHusk = K.relics.gemsOn(hk); K.doFocus('player'); run(2); const burst = K.relics.shatters.length, panicked = K.panics.has(hk); K.doHush('player'); run(1100, (i) => { me.hp = me.maxHp; const T = K.targetsOf('player'); n = Math.max(n, T.length); hunt = hunt || !!K.contracts.side('player').hunt; const t = K.nearest('player', me.x, me.y); if (t) aim(t.x, t.y); K.pull('player'); for (const f of T) { gems = Math.max(gems, K.relics.gemsOn(f).length); most = Math.max(most, 1 - f.muteOutgoingMult); } }); return { waited, onHusk, burst, panicked, n, most, hunt, gems, inv: A.isInvasion };`, { elementId: 'mute', enemyElementId: 'fire', mode: 'invasion', invasionDifficulty: 'normal' });
  ok('in an Invasion: relics on husks, and they weaken', v && v.inv && v.n > 0 && v.onHusk.join() === 'hollow,wound' && v.burst > 0 && v.panicked && v.hunt && v.most > 0, v);
}
if (part === 'fade') {
  const r = await at(`foe.doAI = () => null; run(200); const off = K.oppression.levels('player').E; master('player'); for (const a of foe.element.abilities) foe.resetCooldown(a.id); run(110); const early = K.oppression.levels('player').E; run(480); const mid = K.oppression.levels('player').E; run(330); const full = K.oppression.levels('player').E; const e = foe.element.abilities.find((a) => a.displayKey === 'E'); const base = foe.storedCooldown(e.id, e); foe.stampCast(e.id); const cd = foe.storedCooldown(e.id, e) / base; run(1); const m1 = me.muteIncomingMult, back = K.oppression.levels('player').E; run(170); return { off, early, mid, full, cd, m1, back, m2: me.muteIncomingMult };`);
  ok('a ready ability bleeds white', r && r.off === 0 && r.early === 0 && r.mid > 0.4 && r.mid < 0.8 && r.full === 1, r);
  ok('its next use is weaker and slower to return, once', r && Math.abs(r.cd - 1.6) < 0.01 && Math.abs(r.m1 - 0.6) < 0.01 && r.back === 0 && r.m2 === 1, r);
  const v = await at(`foe.doAI = () => null; master('npc'); for (const a of me.element.abilities) me.resetCooldown(a.id); run(900); const white = A.abilityBars.map((b) => b.drain ?? 0); master('npc', false); run(2); return { d: white, after: A.abilityBars.map((b) => b.drain ?? 0) };`, { elementId: 'fire', enemyElementId: 'mute', difficulty: 3 });
  ok('and the victim sees it on their own cards', v && v.d[0] === 0 && v.d.slice(1, 4).every((x) => x > 0.9) && v.after.every((x) => x === 0), v);
}
if (part === 'hush') {
  const r = await at(`const no = K.doHush('player'); master('player'); K.doHush('player'); run(60); const slow = K.getPlayerSpeedMult(); const at1 = S.quiet.phase; run(135); const at3 = S.quiet.phase, spd = K.getPlayerSpeedMult(); took = []; S.focus = null; run(63, () => { K.pull('player'); }); const shots = SMG = 40 - S.quiet.clip, dealt = sum(); run(170, () => { K.pull('player'); }); const empty = [S.quiet.clip, S.quiet.loadFrom > 0]; run(120); const wait = S.quiet.clip; run(90); const full = S.quiet.clip;
    pin.foe = [360, 320]; run(2); clear(); took = []; run(63, () => { K.pull('player'); }); const stabs = took.length, clip = S.quiet.clip; pin.foe = [600, 320]; run(2); clear(); took = []; const kn = K.throwKnife('player', 0), kn2 = K.throwKnife('player', 0); run(24); const knife = [took[0], K.isWounded(foe, 'player')]; K.doHush('player'); run(60); const out = S.quiet?.phase; run(135); const done = S.quiet; K.doHush('player'); run(20); const cut = K.cancelCharges(me); return { no, slow, at1, at3, spd, shots, dealt, empty, wait, full, stabs, clip, kn, kn2, knife, out, done, cut, end: S.quiet };`.replace('SMG = ', ''));
  ok('three seconds in, three out, slower throughout, and it can be interrupted', r && !r.no && r.slow === 0.55 && r.at1 === 'in' && r.at3 === 'on' && r.spd === 0.72 && r.out === 'out' && r.done === null && r.cut.join() === 'Hush' && r.end === null, r);
  ok('the gun is fast, runs dry and takes its time', r && r.shots >= 11 && r.shots <= 14 && r.dealt >= 20 && r.empty.join() === '0,true' && r.wait === 0 && r.full === 40, r);
  ok('a flurry up close, and a knife that wounds', r && r.stabs >= 7 && r.stabs <= 10 && r.clip === 40 && r.kn && !r.kn2 && r.knife[0] === 14 && r.knife[1], r);
}
if (part === 'bot') {
  const r = await at(`window.__why = ${!!process.env.WHY}; gear('npc', ${ALL}); master('npc'); me.isInvincible = true; const seen = {}; const note = (k, v) => { if (v) seen[k] = (seen[k] ?? 0) + 1; }; const rs = K.restockNow.bind(K); K.restockNow = (o, x, y) => { note('restock', o === 'npc'); rs(o, x, y); }; const ss = K.strongStrike.bind(K); K.strongStrike = (o, t) => { note('strong', o === 'npc'); ss(o, t); }; const lk = K.launchKnife.bind(K); K.launchKnife = (o, a) => { note('knife', o === 'npc'); lk(o, a); };
    window.__blind = true; for (let i = 0; i < 4200; i++) { me.hp = me.maxHp; foe.hp = foe.maxHp; foe.ultCharge = i % 2100 < 60 ? 1e4 : 0; if (!me.body.moves) me.body.moves = true; const near = i % 1400 < 600; const tx = near ? foe.x + 70 : 480 + Math.sin(i / 90) * 260, ty = near ? foe.y : 320 + Math.cos(i / 70) * 160; me.body.reset(me.x + Math.max(-3, Math.min(3, tx - me.x)), me.y + Math.max(-3, Math.min(3, ty - me.y))); window.step(1);
      note('can', N.can); if (window.__why) { const g = (k) => foe.getCooldownRatio('mute-' + k); note('w-gun', !N.strikes && !N.rounds && !N.loadUntil); note('w-E', g('hollow') < 0.75); note('w-R', g('sanctuary') < 0.85); note('w-Q', g('muffle') < 0.8); note('w-hush', K.hasHush('npc')); note('w-all', K.npcQuietWorth(me)); } note('panic', K.panics.has(me)); note('quiet', N.quiet?.phase === 'on'); note('smg', N.bullets.some((b) => b.smg)); note('contract', K.contracts.side('npc').slots.some((c) => c?.won)); } window.__blind = false; window.step(1); seen.stuck = K.contracts.side('npc').slots.map((c) => c && [c.goal.deed, c.have, c.need]); return seen;`, { elementId: 'fire', enemyElementId: 'mute', difficulty: 5 }); if (process.env.WHY) console.log(JSON.stringify(r)); else console.log('     contracts at the end:', JSON.stringify(r?.stuck));
  for (const k of ['can', 'strong', 'restock', 'panic', 'quiet', 'smg', 'knife', 'contract']) ok('the bot plays: ' + k, r?.[k] > 0, r?.[k] ?? 0);
}
if (part === 'net') {
  let r = await at(`const sent = []; const a = K.api; Object.defineProperty(a, 'isOnline', { configurable: true, get: () => true }); Object.defineProperty(a, 'broadcast', { configurable: true, value: (id) => sent.push(id) }); gear('player', ${ALL}); master('player'); K.toggleCan('player'); run(66); K.doHollow('player'); run(100); pin.foe = [370, 320]; run(2); K.doHollow('player'); K.doTechnique('player', 370, 320); run(12); K.doFocus('player'); K.doSanctuary('player'); run(3); K.doRestock('player', 0, 0); run(20); me.silencedUntil = 0; K.doHush('player'); run(195); K.tellTrigger(); K.throwKnife('player', 0.5); return sent;`);
  const kinds = [...new Set((r ?? []).map((s) => s.split(':')[0]))];
  ok('the owner tells of everything', ['mte-su', 'mte-bh', 'mte-bs', 'mte-wd', 'mte-pa', 'mte-dt', 'mte-rs', 'mte-qs', 'mte-qf', 'mte-qk'].every((k) => kinds.includes(k)), kinds);
  r = await at(`const sent = []; Object.defineProperty(K.api, 'isOnline', { configurable: true, get: () => true }); Object.defineProperty(K.api, 'broadcast', { configurable: true, value: (id) => sent.push(id) }); foe.netGhost = true; gear('npc', ${ALL}); master('npc'); pin.foe = [660, 320]; pin.me = [340, 320]; run(2); let hurt = 0; const t2 = me.takeDamage.bind(me); me.takeDamage = (n, o) => { hurt += n; return t2(n, o); }; const say = (id) => K.replayNet(id), W = K.api.width;
    say('mte-wd'); say('mte-pa:4'); say('mte-mk'); run(3); const gems = K.relics.gemsOn(me); say('mte-dt:3'); const burst = K.relics.shatters.length, gone = K.wounds.size + K.panics.size; say('mte-bs:3'); const st = N.strikes; say('mte-su:1'); run(66); const can = K.suppressed('npc'); say('mte-qs:1'); run(200); const waits = N.quiet.phase; say('mte-qs:2'); say('mte-qf'); run(12); const fires = N.bullets.length > 0; const slow = K.getNpcSpeedMult(); N.bullets = []; run(20); N.bullets = []; say('mte-qk:0.5'); const kx = N.knives[0].vx < 0; say('mte-qs:0'); K.doSanctuary('npc'); say('mte-rs:' + (W - 660) + ':320'); const to = N.step.tx; for (const a of me.element.abilities) me.resetCooldown(a.id); run(700); const op = sent.some((s) => s.startsWith('mte-op')); say('mte-op:0.5:0:1:0'); return { gems, burst, gone, st, can, waits, fires, slow, kx, to, hurt, op, heard: K.oppression.levels('player') };`, { elementId: 'fire', enemyElementId: 'mute', difficulty: 3 });
  ok('the other machine shows it, flipped', r && r.gems.length === 3 && r.burst === 1 && r.gone === 0 && r.st === 3 && r.can && r.waits === 'in' && r.fires && r.kx && r.to === 660 && r.slow === 1, r);
  ok('it decides no damage; Oppression runs there and reports back', r && r.hurt === 0 && r.op && r.heard.E === 0.5 && r.heard.F === 1, r);
}
if (part === 'look') {
  mkdirSync(out, { recursive: true });
  const shot = (n, x, y, w, h) => page.screenshot({ path: `${out}/silence-${n}.png`, clip: { x: x * 2, y: y * 2, width: w * 2, height: h * 2 } });
  const all = `K.mark('player', foe); K.wound('player', foe); foe.silencedUntil = Date.now() + 3000; for (let i = 0; i < 6; i++) K.addSlice('player', foe); S.focus = { t: foe, stacks: 14, lastHit: A.time.now, tickAt: Infinity }; K.panics.set(foe, { by: 'player', n: 4, until: A.time.now + 6000 }); K.bleeds.set(foe, { by: 'player', until: A.time.now + 6000, dropAt: 1e12 });`;
  await at(`foe.doAI = () => null; gear('player', ${ALL}); ${all} aim(500, 256); run(30); return 1;`); await shot('relic', 400, 190, 360, 280);
  await at(`foe.doAI = () => null; gear('player', ${ALL}); ${all} run(30); K.doFocus('player'); run(9); return 1;`); await shot('shatter', 380, 180, 260, 220);
  await at(`foe.doAI = () => null; gear('player', ${ALL}); K.doSanctuary('player'); K.toggleCan('player'); pin.foe = [390, 320]; run(66); K.doHollow('player'); run(20); return 1;`); await shot('full', 0, 0, 960, 640);
  await at(`foe.doAI = () => null; gear('player', ['e', 'click']); S.can = true; pin.foe = [380, 320]; run(5); K.doHollow('player'); S.rounds = 5; K.doTechnique('player', 380, 320); run(11); return 1;`); await shot('strong', 220, 230, 260, 180);
  await at(`foe.doAI = () => null; master('player'); gear('player', ${ALL}); K.doHush('player'); run(90); return 1;`); await shot('charge', 190, 210, 220, 220);
  await at(`foe.doAI = () => null; master('player'); K.doHush('player'); run(700); K.throwKnife('player', 0); run(8, () => K.pull('player')); return 1;`); await shot('quiet', 220, 210, 400, 220);
  await at(`foe.doAI = () => null; master('npc'); for (const a of me.element.abilities) me.resetCooldown(a.id); run(640); return 1;`, { elementId: 'fire', enemyElementId: 'mute', difficulty: 5 }); await shot('faded', 0, 200, 960, 440);
}
ok('no errors', errs.length === 0, errs.slice(0, 3).join(' | ').slice(0, 900));
b.process()?.kill('SIGKILL');
process.exit(bad ? 1 : 0);
