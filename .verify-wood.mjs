// Wood and whoever it can help. node .verify-wood.mjs <root|heal|bots|coop|thorns|grow|log|rings|wall|infuse|net|npc|look>, against the dev server on :5173. Parts run side by side.
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'fs';
const part = process.argv[2] ?? 'pair', out = process.env.OUT;
const b = await puppeteer.launch({ executablePath: process.env.HOME + '/.cache/ms-playwright/chromium_headless_shell-1228/chrome-headless-shell-linux64/chrome-headless-shell', args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'], defaultViewport: part === 'look' ? { width: 1920, height: 1280 } : { width: 960, height: 640 }, protocolTimeout: 60000 });
const page = await b.newPage(), errs = [];
let bad = 0;
const ok = (name, pass, info = '') => { if (!pass) bad++; console.log(pass ? 'ok  ' : 'FAIL', name, info); };
page.on('pageerror', (e) => errs.push(e.message + ' ' + (e.stack ?? '').split('\n').slice(1, 4).join(' < ')));
await page.evaluateOnNewDocument(() => performance.setResourceTimingBufferSize(5000));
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
  window.live = () => sm.getScenes(true).map((s) => s.scene.key);
});
const run = (fn, arg) => page.evaluate(fn, arg).catch((e) => { errs.push('step: ' + e.message.split('\n').slice(0, 4).join(' < ')); return null; });
const shot = async (n) => { if (out) { mkdirSync(out, { recursive: true }); await page.screenshot({ path: `${out}/${n}.png` }); } };

const WOOD = { elementId: 'gluttony', enemyElementId: 'fire', difficulty: 3, format: 'pair', pair: { ally: 'ice', foe: 'earth' } };
// `S` in a step: the arena with nobody able to hurt anybody, and the kit driven as a player would: `aim(x, y)` moves the cursor, `root()` presses R.
const at = (js, d = WOOD) => run(({ js, d }) => new Function('d', `
  const A = window.go('ArenaScene', d), K = A.kits.get('gluttony'), P = A.pairKit, al = P.ally?.body, fo = P.foe?.body;
  for (const x of [A.npc, fo, al, A.player]) if (x) x.isInvincible = true;
  const ptr = A.input.activePointer; const put = (x, y) => { ptr.x = ptr.position.x = x; ptr.y = ptr.position.y = y; ptr.updateWorldPoint(A.cameras.main); return [ptr.worldX, ptr.worldY]; };
  const aim = (x, y) => { const [ax, ay] = put(0, 0), [bx, by] = put(1000, 1000); put((x - ax) / (bx - ax) * 1000, (y - ay) / (by - ay) * 1000); };
  const still = (f, x, y) => { f.body.reset(x, y); f.woodSpeedMult = 1; };
  const root = () => { A.player.resetCooldown('wood-escape-root'); A.player.castAbility('wood-escape-root', A.buildPlayerContext(ptr.worldX, ptr.worldY)); return K.roots[K.roots.length - 1]; };
  const tip = (r) => r.pts[r.pts.length - 1], D = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const gear = (who, slots, mast = false, focus = '') => { const a = K.api, h = a.hasUpgrade.bind(a), hf = a.hasFocus.bind(a);
    Object.defineProperty(a, 'hasUpgrade', { configurable: true, value: (o, s) => (o === who ? slots.includes(s) : h(o, s)) }); Object.defineProperty(a, 'hasFocus', { configurable: true, value: (o, id) => (o === who ? id === 'gluttony-' + focus : hf(o, id)) });
    Object.defineProperty(a, who === 'player' ? 'masteryOn' : 'npcMasteryOn', { configurable: true, value: () => mast }); Object.defineProperty(a, who === 'player' ? 'masteryBind' : 'npcMasteryBind', { configurable: true, value: () => (mast ? 'wood-root-protect' : null) }); };
  gear('player', []); gear('npc', []);
  const hold = (n, pins, each) => { window.__blind = true; for (let i = 0; i < n; i++) { for (const [f, x, y] of pins) f.body.reset(x, y); if (i === n - 1) window.__blind = false; window.step(1); each?.(i); } };
  const brew = (kind) => { K.sides.player.brewKind = kind; A.player.resetCooldown('wood-oakbrew'); A.eKey.isDown = true; K.startCook('player'); };
  window.step(20);` + js)(d), { js, d });

if (part === 'root') {
  let r = await at(`still(A.player, 200, 300); al.body.reset(880, 560); aim(500, 300); const r = root(), log = [];
    for (let i = 0; i < 12; i++) window.step(1); aim(420, 480); let n = 0; while (D(tip(r), { x: 420, y: 480 }) > 25 && n < 90) { al.body.reset(880, 560); window.step(1); n++; }
    const back = n * 16; aim(200, 420); n = 0; while (D(tip(r), { x: 200, y: 420 }) > 25 && n < 90) { al.body.reset(880, 560); window.step(1); n++; }
    return { ptr: [ptr.worldX, ptr.worldY], back, left: n * 16, grown: r.grownAt };`);
  ok('a flick of the mouse is followed', r && r.back < 500 && r.left < 500, JSON.stringify(r));
  r = await at(`still(A.player, 200, 300); al.body.reset(880, 560); aim(420, 300); const r = root(); let far = 0;
    for (let i = 0; i < 70; i++) { al.body.reset(880, 560); window.step(1); if (i > 40) far = Math.max(far, D(tip(r), { x: 420, y: 300 })); } const waits = !r.grownAt; window.step(95); return { far, waits, gone: !K.roots.includes(r) };`);
  ok('it waits at the cursor, then withers', r && r.far < 12 && r.waits && r.gone, JSON.stringify(r));
  r = await at(`still(A.player, 200, 300); al.body.reset(560, 460); al.hp = 40; aim(560, 460); root(); let n = 0; const w = { x: A.player.x, y: A.player.y };
    while (D(al, w) > 60 && n < 90) { al.body.setVelocity(0, 0); window.step(1); n++; } return { ms: n * 16, me: [A.player.x, A.player.y], al: [al.x, al.y], hp: al.hp, fast: al.woodSpeedMult };`);
  ok('it swaps you with your 2V2 ally', r && r.ms < 1000 && r.me[0] > 480 && r.hp > 40, JSON.stringify(r));
}
if (part === 'heal') {
  let r = await at(`still(A.player, 300, 400); al.body.reset(420, 400); al.hp = 30; const h0 = al.hp;
    K.doMend('player', al.x, al.y); for (let i = 0; i < 20; i++) { al.body.reset(420, 400); window.step(1); } const mend = al.hp - h0;
    al.hp = 30; K.doRegrowth('player', 420, 400); for (let i = 0; i < 45; i++) { al.body.reset(420, 400); window.step(1); } const dust = al.hp - 30;
    K.sides.player.brewKind = 'fury'; K.startCook('player'); window.step(5); K.doOakbrew('player'); window.step(2);
    return { mend, dust, dmg: al.woodDamageMult, taken: al.woodIncomingMult, foe: A.npc.woodIncomingMult, num: P.healed.size };`);
  ok('Mend heals the ally', r?.mend > 5, JSON.stringify(r)); ok('ambrosia heals the ally', r?.dust >= 45);
  ok('a brew reaches the ally, and Thornwine does not soften them', r && r.dmg > 1 && r.taken <= 1 && r.foe > 1);
  r = await at(`still(A.player, 300, 400); al.body.reset(420, 400); al.isInvincible = false; al.takeDamage(9999); window.step(3); const down = al.downed; K.doRegrowth('player', al.x, al.y); window.step(45); const up = !al.downed && al.hp > 0;
    aim(al.x, al.y); K.doSprite('player', al.x, al.y); window.step(5); const rode = !!K.sides.player.sprite && D(A.player, al) < 60; al.takeDamage(99999); al.sapHp = 0; if (al.hp > 0) al.takeDamage(99999); window.step(4);
    return { down, up, rode, saved: !al.downed && al.hp > 0, sap: al.sapHp };`);
  ok('ambrosia raises the ally', r?.down && r.up, JSON.stringify(r)); ok('the sprite rides and saves them', r?.rode && r.saved);
  r = await at(`return { a: K.alliesOf('player').length, c: K.corpsesOf('player').length, n: K.alliesOf('npc').length };`, { elementId: 'gluttony', enemyElementId: 'gluttony', difficulty: 3 });
  ok('a 1V1 still has no allies', r && !r.a && !r.c && !r.n, JSON.stringify(r));
}
if (part === 'bots') {
  let r = await at(`fo.hp = Math.round(fo.maxHp * 0.3); const h = fo.hp; let seen = {}; const n = A.npc, c0 = n.castAbility.bind(n); n.castAbility = (a, c) => { const id = a.id ?? a, y = c0(a, c); if (y) seen[id] = (seen[id] ?? 0) + 1; return y; };
    let top = h; for (let i = 0; i < 60; i++) { window.step(10); top = Math.max(top, fo.hp); } return { h, top, seen };`, { ...WOOD, elementId: 'fire', enemyElementId: 'gluttony', difficulty: 5 });
  ok('a Wood foe heals its second', r && r.top > r.h + 20, JSON.stringify(r));
  r = await at(`A.player.hp = Math.round(A.player.maxHp * 0.4); const h = A.player.hp; for (let i = 0; i < 50; i++) window.step(10); return { style: al.style, h, now: A.player.hp };`, { ...WOOD, elementId: 'fire', enemyElementId: 'water', pair: { ally: 'gluttony', foe: 'earth' } });
  ok('a Wood ally heals you', r && r.style === 'mend' && r.now > r.h, JSON.stringify(r));
  r = await at(`fo.isInvincible = false; A.npc.isInvincible = false; A.npc.sapHp = 0; const x = A.npc.x; for (let i = 0; i < 9 && !P.leadOut; i++) A.npc.takeDamage(9999); window.step(6); return { out: P.leadOut, x, roots: K.circles.map((c) => [Math.round(c.x), Math.round(c.y)]) };`, { ...WOOD, elementId: 'fire', enemyElementId: 'gluttony' });
  ok("a fallen Wood lead's roots are on the floor, if any", r?.out && r.roots.every((c) => c[0] > 0), JSON.stringify(r));
}
if (part === 'coop') {
  // No second machine: the party is faked at the session, and what would go on the wire is caught.
  const r = await run(async () => {
    const url = (f) => performance.getEntriesByType('resource').map((e) => e.name).filter((n) => n.includes(f)).pop();
    const { Coop } = await import(url('/src/isles/net/IslesCoop.ts'));
    const A = window.go('ArenaScene', { elementId: 'gluttony', enemyElementId: 'fire', difficulty: 3 }), K = A.kits.get('gluttony'), sent = [];
    const { CoopFight } = await import(url('/src/isles/fight/CoopFight.ts'));
    const coop = new CoopFight({ get scene() { return A; }, player: A.player, npc: A.npc, gameEnded: () => false, spawnHitFlash() {}, victory() {}, defeat() {}, woodGift: (g) => K.receiveGift(g) });
    coop.on = true; Coop.sendTo = (slot, m) => sent.push([slot, m]);
    A.isles = { kind: 'x' }; A.islesKit = { coop, npcSeekPoint: () => null, getNpcSpeedMult: () => 1, getPlayerSpeedMult: () => 1, update() {} };
    A.npc.isInvincible = A.player.isInvincible = true; A.player.body.reset(300, 400);
    const put = (down) => Coop.fighters.set(1, { slot: 1, x: 420, y: 400, hp: down ? 1 : 40, mx: 200, down, at: Date.now() });
    put(false); K.doMend('player', 420, 400); for (let i = 0; i < 20; i++) { put(false); window.step(1); } const mend = sent.splice(0);
    put(true); K.doRegrowth('player', 420, 400); for (let i = 0; i < 40; i++) { put(true); window.step(1); } const up = sent.splice(0);
    A.player.hp = 1; coop.downUntil = 1e12; coop.listener.onGift(undefined, true); const stood = A.player.hp; coop.listener.onGift({ m: 20, src: 'mend' }, false);
    return { mend, up, stood, healed: A.player.hp - stood, down: coop.down };
  });
  ok('a thorn is sent to a friend', r?.mend.some(([s, m]) => s === 1 && m.k === 'f-gift' && m.g.m > 0), JSON.stringify(r));
  ok('ambrosia gets a friend up', r?.up.some(([, m]) => m.up)); ok('and lands on this side', r && r.stood > 1 && r.healed > 0 && !r.down);
}
if (part === 'thorns') {
  let r = await at(`gear('player', ['click']); const out = {}; aim(420, 400);
    for (const f of ['snipe', 'barrage', 'shotgun']) { K.adapt('player', f); al.maxHp = 9999; al.hp = 5000; K.regens.clear(); A.player.resetCooldown('wood-mend'); const x = f === 'shotgun' ? 380 : 420; hold(3, [[A.player, 300, 400], [al, x, 400]]); const h = al.hp;
      A.player.castAbility('wood-mend', A.buildPlayerContext(al.x, al.y)); let n = 0; hold(40, [[A.player, 300, 400], [al, x, 400]], () => { n = Math.max(n, K.thorns.length); }); out[f] = { heal: Math.round(al.hp - h), n, ratio: +A.player.getCooldownRatio('wood-mend').toFixed(2) }; } return out;`);
  ok('three forms, three heals', r && r.snipe.n === 1 && r.shotgun.n === 7 && r.shotgun.heal > r.snipe.heal * 0.9 && r.snipe.heal > r.barrage.heal, JSON.stringify(r));
  ok('and cooldowns of their own', r && r.snipe.ratio < 0.6 && r.barrage.ratio > 0.7);
  r = await at(`gear('player', ['click']); const out = {}; aim(380, 400); for (const f of ['shotgun', 'barrage', 'snipe']) { K.adapt('player', f); al.hp = al.maxHp; al.sapHp = 0; K.buckets.delete(al);
      for (let k = 0; k < 14; k++) { K.doMend('player', al.x, al.y); hold(12, [[A.player, 300, 400], [al, 380, 400]]); } out[f] = Math.round(al.sapHp); } return out;`);
  ok('sap caps are 25, 50 and 80', r && r.shotgun === 25 && r.barrage === 50 && r.snipe === 80, JSON.stringify(r));
  r = await at(`gear('player', ['click']); const seen = [K.sides.player.form]; for (let i = 0; i < 3; i++) { K.handleInput(0, { leftButtonDown: () => false, rightButtonDown: () => true }, 500, 300); K.handleInput(0, { leftButtonDown: () => false, rightButtonDown: () => false }, 500, 300); seen.push(K.sides.player.form); } window.step(2);
    return { seen, card: A.abilityBars.find((b) => b.abilityId === 'wood-mend').lbl.text };`);
  ok('right-click goes round them', r && new Set(r.seen).size === 3 && r.seen[0] === r.seen[3], JSON.stringify(r));
  r = await at(`gear('player', ['r', 'f']); still(A.player, 300, 400); al.body.reset(520, 400); al.hp = 200; aim(520, 400); root(); for (let i = 0; i < 40 && !K.loftFields.length; i++) { al.body.setVelocity(0, 0); window.step(1); } hold(32, [[A.player, 700, 400], [al, 300, 400]]);
    const on = al.woodIncomingMult, off = A.player.woodIncomingMult; hold(380, [[A.player, 700, 400], [al, 300, 400]]); return { on, off, gone: !K.loftFields.length, after: al.woodIncomingMult };`);
  ok('a swap leaves a bed that shields whoever is on it', r && Math.abs(r.on - 0.7) < 0.01 && r.off === 1 && r.gone && r.after === 1, JSON.stringify(r));
  r = await at(`gear('player', ['f']); still(A.player, 300, 400); for (let i = 0; i < 4; i++) { K.doRegrowth('player', 420, 400); hold(34, [[A.player, 300, 400], [al, 420, 400]]); } const n = K.berries.get(al)?.n; al.sapHp = 0; K.buckets.delete(al); al.maxHp = 400; al.hp = 100; hold(3, [[al, 420, 400]]); const hp = al.hp, left = K.berries.get(al).n;
    al.hp = 300; hold(400, [[al, 420, 400]]); return { n, hp, left, sap: Math.round(al.sapHp) };`);
  ok('three berries at most, one eaten when low', r && r.n === 3 && r.left === 2 && r.hp >= 158 && r.sap >= 40 && r.sap <= 46, JSON.stringify(r));
}
if (part === 'grow') {
  let r = await at(`gear('player', ['e']); A.npc.castAbility = () => false; if (fo) fo.body.reset(900, 60); still(A.player, 300, 400); al.body.reset(420, 400); brew('fury'); hold(60, [[A.player, 300, 400], [al, 420, 400]]); A.eKey.isDown = false; hold(3, []); const half = K.grove.mandrakes.length;
    brew('fury'); hold(200, [[A.player, 300, 400], [al, 420, 400]]); const m = K.grove.mandrakes[0]; const full = K.grove.mandrakes.length, hp = m?.body.hp;
    K.buffs.clear(); hold(120, [[A.player, 100, 300], [al, 620, 300]]); const near = Math.round(D(m, al)); const aura = al.woodDamageMult;
    m.body.takeDamage(10); const hurt = m.body.hp; K.sides.player.form = 'barrage'; K.doMend('player', m.x, m.y); hold(60, [[A.player, m.x - 80, m.y], [al, 620, 300]]); const mended = m.body.hp; m.body.takeDamage(25); window.step(3); return { half, full, hp, near, aura, hurt, mended, dead: !K.grove.mandrakes.length, listed: A.player.bodySections.length };`);
  ok('only a full brew raises one', r && r.half === 0 && r.full === 1 && r.hp === 25, JSON.stringify(r));
  ok('it follows the ally and gives the aura', r && r.near < 90 && Math.abs(r.aura - 1.18) < 0.02);
  ok('it can be healed, and dies at 25', r && r.hurt === 15 && r.mended > 15 && r.dead && r.listed === 0);
  r = await at(`gear('player', ['e'], false, 'briar'); still(A.player, 300, 300); const n = A.npc; n.isInvincible = false; n.maxHp = n.hp = 5000; n.castAbility = () => false; const m = K.grove.sprout('player', 'bark', 340, 320); let dealt = 0;
    const run = (k) => { const s0 = m.shots, td = n.takeDamage; n.takeDamage = (a, o) => { if (o?.sourceX !== undefined) dealt += a; }; hold(k, [[A.player, 300, 300], [al, 330, 300], [n, 430, 300], [fo, 900, 60]]); n.takeDamage = td; return m.shots - s0; };
    run(60); const calm = run(170); K.doMend('player', m.x, m.y); run(6); const roused = run(170); return { calm, roused, dealt };`);
  ok('Briar: they fight, and a thorn rouses them', r && r.calm >= 2 && r.roused > r.calm && r.dealt >= 6 * r.roused, JSON.stringify(r));
  r = await at(`gear('player', ['e']); const n = A.npc; n.isInvincible = false; n.maxHp = n.hp = 5000; n.castAbility = () => false; K.grove.sprout('player', 'bark', 340, 320); let lost = 0; n.takeDamage = (a) => { if (a === 6) lost += a; }; hold(200, [[A.player, 300, 300], [al, 330, 300], [n, 430, 300]]); return { lost };`);
  ok('without Briar they do not', r && r.lost === 0, JSON.stringify(r));
  r = await at(`gear('player', ['e'], false, 'brewmaster'); brew('bark'); A.player.isInvincible = false; hold(20, []); const h = A.player.hp + A.player.sapHp; A.player.takeDamage(20); window.step(2); const kept = !!K.sides.player.cook, lost = h - A.player.hp - A.player.sapHp; A.player.isInvincible = true; hold(110, []); const two = K.grove.mandrakes.map((m) => m.kind);
    gear('player', ['e']); brew('bark'); A.player.isInvincible = false; hold(20, []); A.player.takeDamage(20); window.step(2); return { kept, lost, two, plain: !!K.sides.player.cook };`);
  ok('Brewmaster cooks through a hit, and raises two', r && r.kept && r.lost > 0 && r.two.length === 2 && !r.plain, JSON.stringify(r));
}
if (part === 'log') {
  let r = await at(`gear('player', ['q']); still(A.player, 300, 400); al.body.reset(420, 300); A.npc.body.reset(880, 100); K.doSprite('player', al.x, al.y); window.step(10); K.doSprite('player', 0, 0); window.step(3); const L = K.grove.logs[0]; const stood = !!L && Math.round(D(L, { x: 300, y: 400 }));
    const n = A.npc; n.speed = 200; n.body.reset(400, 440); window.step(1); for (let i = 0; i < 60 && !K.entraps.size; i++) { al.body.reset(700, 300); n.body.reset(400, 440); window.step(1); } window.step(2); const held = n.woodSpeedMult, x = n.x; for (let i = 0; i < 40; i++) { al.body.reset(700, 300); window.step(1); } const moved = Math.round(Math.abs(n.x - x)); hold(45, [[al, 700, 300]]); const free = n.woodSpeedMult;
    n.body.reset(880, 100); al.isInvincible = false; al.hp = 90; al.body.reset(520, 400); let into = -1; for (let i = 0; i < 150 && into < 0; i++) { n.body.reset(880, 100); window.step(1); if (K.refuges.has(al)) into = i; } const h = al.hp; al.takeDamage(50); hold(120, [[n, 880, 100]]); const inside = { h, now: al.hp, alpha: al.alpha, occ: L.occupied };
    L.body.takeDamage(60); window.step(1); const left = L.body.hp; L.body.takeDamage(60); window.step(4); return { stood, held, moved, free, into, inside, left, gone: !K.grove.logs.length, out: !al.woodTreeForm, alpha: al.alpha };`);
  ok('the tree stays as a log', r && r.stood !== false && r.stood < 12, JSON.stringify(r));
  ok('it holds an enemy still, then lets go', r && r.held === 0 && r.moved < 6 && r.free > 0);
  ok('a hurt bot runs to it, is safe and heals', r && r.into >= 0 && r.inside.now > r.inside.h && r.inside.alpha === 0 && r.inside.occ);
  ok('100 damage breaks it and throws them out', r && r.left === 40 && r.gone && r.out && r.alpha > 0);
}
if (part === 'rings') {
  const r = await at(`gear('player', [], true); al.maxHp = 1000; const m0 = A.player.maxHp, a0 = al.maxHp; al.hp = 1; hold(2, []); const given = K.give('player', { f: al, slot: null }, { m: 310, src: 'mend' }); window.step(3); const two = { rings: K.sides.player.rings, me: A.player.maxHp - m0, al: al.maxHp - a0, foe: A.npc.maxHp };
    al.maxHp = 9e5; al.hp = 1; K.give('player', { f: al, slot: null }, { m: 5000, src: 'mend' }); window.step(3); return { two, rings: K.sides.player.rings, me: A.player.maxHp - m0, drawn: K.playerAvatar.rings, stat: 1 };`);
  ok('a ring for every 150, +10 health each to both', r && r.two.rings === 2 && r.two.me === 20 && r.two.al === 20, JSON.stringify(r));
  ok('ten at most, and they show', r && r.rings === 10 && r.me === 100 && r.drawn === 10);
}
if (part === 'wall') {
  const D1 = { elementId: 'gluttony', enemyElementId: 'fire', difficulty: 3 };
  let r = await at(`gear('player', [], true); const n = A.npc, me = [A.player, 300, 400]; n.castAbility = () => false; A.player.isInvincible = false; A.masteryKey.isDown = true; aim(700, 400); hold(12, [me, [n, 600, 400]]); const up1 = K.wall.isUp('player'); const h = () => A.player.hp + A.player.sapHp, h0 = h();
    A.player.takeDamage(15, { source: n }); const w1 = K.wall.health('player'); A.player.takeDamage(10, { sourceX: 250, sourceY: 400 }); const behind = h0 - h(), w2 = K.wall.health('player'); const h1 = h();
    window.step(3); A.dealAoeDamageFromOwner(345, 400, 90, 20, 'npc'); const blast = { me: h1 - h(), w: K.wall.health('player') }; hold(4, [me]);
    A.masteryKey.isDown = false; hold(30, [me, [n, 600, 400]]); const kept = K.wall.health('player'); A.masteryKey.isDown = true; hold(3, [me, [n, 600, 400]]); A.player.takeDamage(90, { source: n }); window.step(2); const broke = !K.wall.isUp('player'), h2 = h(); A.player.takeDamage(8, { source: n }); const bare = h2 - h();
    A.player.isInvincible = true; const cd = K.getBarRatio('wood-root-protect'); hold(700, [me, [n, 600, 400]]); const early = K.wall.isUp('player'); hold(80, [me, [n, 600, 400]]); return { up1, w1, behind, w2, blast, kept, broke, bare, cd, early, back: K.wall.health('player'), again: K.wall.isUp('player') };`, D1);
  ok('a hit from the front lands on the wall, one from behind does not', r && r.up1 && r.w1 === 85 && r.behind > 0 && r.w2 === 85, JSON.stringify(r));
  ok('a blast that touches it hurts only it, once', r && r.blast.me === 0 && r.blast.w === 65);
  ok('damage stays between uses; it shatters, 12s, and is whole', r && r.kept === 65 && r.broke && r.bare > 0 && r.cd < 0.05 && !r.early && r.back === 100 && r.again);
  r = await at(`gear('player', [], true); const n = A.npc; n.castAbility = () => false; A.masteryKey.isDown = true; aim(700, 400); hold(10, [[A.player, 300, 400], [n, 500, 400]]); let min = 999; n.body.reset(420, 400); for (let i = 0; i < 40; i++) { A.player.body.reset(300, 400); n.setPosition(n.x - 14, 400); window.step(1); min = Math.min(min, n.x); }
    n.body.reset(600, 400); A.player.isInvincible = false; const h0 = A.player.hp + A.player.sapHp; let shots = 0; const log = [], td = A.player.takeDamage.bind(A.player); A.player.takeDamage = (a, o) => { log.push([a, o && [Math.round(o.sourceX), Math.round(o.sourceY)], K.wall.isUp('player'), new Error().stack.split(String.fromCharCode(10)).slice(2, 6).map((l) => l.trim().replace(/http.*src/, ''))]); td(a, o); }; A.npc.castAbility = () => false; const c = A.buildNpcContext(300, 400); const fire = A.npc.element.abilities[0]; fire.cast(c); shots = A.projectiles.getChildren().filter((p) => p.active && !p.isFromPlayer).length; hold(60, [[A.player, 300, 400], [n, 600, 400]]); return { min: Math.round(min), shots, lost: h0 - A.player.hp - A.player.sapHp, wall: K.wall.health('player'), log: log.slice(0, 3) };`, D1);
  ok('an enemy cannot push through it', r && r.min > 345, JSON.stringify(r));
  ok('a shot stops in it', r && r.lost === 0 && (!r.shots || r.wall < 100));
}
if (part === 'infuse') {
  // Gunpowder's Blast Infuse has to find what the upgrades put down, and nothing that is only bookkeeping.
  await run(async () => { window.__inf = await import('/src/combat/Infusables.ts'); });
  const r = await at(`gear('player', ['click', 'e', 'r', 'f', 'q'], true); still(A.player, 300, 400); K.grove.sprout('player', 'bark', 340, 440); K.grove.plantLog('player', 200, 300); K.layLoft('player', 500, 300); K.berries.set(al, { n: 2, nextAt: 1e15 }); A.masteryKey.isDown = true; aim(700, 400); hold(30, [[A.player, 300, 400], [al, 420, 400]]);
    const all = window.__inf.findInfusables(A, 'player'), wall = all.find((x) => x.name === 'gluttony.wall'); const names = all.map((x) => x.name); wall?.destroy(); window.step(2); return { names, broke: !K.wall.isUp('player') };`);
  ok('it finds the mandrake, the log, the bed and the wall', r && ['mandrake', 'log', 'loft', 'wall'].every((w) => r.names.some((n) => n.toLowerCase().includes(w))) && r.broke, JSON.stringify(r));
}
if (part === 'net') {
  // The owner's relays, played back into the other side's kit as another machine would hear them (mirrored).
  const r = await at(`gear('player', ['click', 'e', 'r', 'f', 'q'], true); const sent = []; A.masteryKey.isDown = true;
    Object.defineProperty(K.api, 'isOnline', { configurable: true, get: () => true }); Object.defineProperty(K.api, 'broadcast', { configurable: true, value: (id) => sent.push(id) });
    aim(700, 400); K.adapt('player', 'snipe'); K.grove.sprout('player', 'swift', 340, 420); K.layLoft('player', 200, 200); K.relay('player', 'wdx-bd:200:200'); K.credit('player', 160); hold(20, [[A.player, 300, 400]]); K.grove.mandrakes[0].body.takeDamage(5); const gated = K.grove.mandrakes[0].body.hp;
    const mine = sent.splice(0); for (const id of mine) K.replayNet(id); hold(3, [[A.player, 300, 400]]); const m = K.grove.mandrakes.find((q) => q.owner === 'npc'); const got = { form: K.sides.npc.form, m: m && [m.kind, Math.round(m.x), m.body.hp], loft: K.loftFields.some((l) => l.owner === 'npc'), rings: K.sides.npc.rings, wall: K.wall.isUp('npc') };
    sent.length = 0; A.npc.isInvincible = false; const h = A.npc.hp; m.body.takeDamage(7); A.npc.takeDamage(12, { source: A.player }); const back = sent.filter((x) => /mh|sd/.test(x)); const swallowed = A.npc.hp === h; const w0 = K.wall.health('player'); for (const id of back) K.replayNet(id); return { kinds: [...new Set(mine.map((x) => x.split(':')[0]))], got, back, swallowed, gated, hit: K.grove.mandrakes.find((q) => q.owner === 'player').body.hp, w0, w1: K.wall.health('player') };`, { elementId: 'gluttony', enemyElementId: 'gluttony', difficulty: 3 });
  ok('the other machine sees the form, mandrake, bed, ring and wall', r && r.got.form === 'snipe' && r.got.m?.[0] === 'swift' && r.got.loft && r.got.rings === 1 && r.got.wall, JSON.stringify(r));
  ok('ours only lose what it reports', r && r.gated === 25 && r.hit === 18 && r.swallowed && r.w1 === r.w0 - 12);
}
if (part === 'npc') {
  const N = { ...WOOD, elementId: 'fire', enemyElementId: 'gluttony', difficulty: 5 };
  let r = await at(`gear('npc', ['click', 'e', 'r', 'f', 'q'], true); fo.maxHp = 4000; fo.hp = 700; let hung = 0; const hb = K.hangBerry.bind(K); K.hangBerry = (f) => { hung++; hb(f); }; const forms = new Set(), seen = {}; const n = A.npc, c0 = n.castAbility.bind(n); n.castAbility = (a, c) => { const y = c0(a, c); if (y) seen[a] = (seen[a] ?? 0) + 1; return y; }; let grew = 0, log = 0, berries = 0, hid = 0, ringed = 0; n.ultCharge = 999;
    for (let i = 0; i < 150; i++) { hold(10, []); forms.add(K.sides.npc.form); grew = Math.max(grew, K.grove.of('npc').length); log ||= K.grove.logOf('npc') ? 1 : 0; berries = hung; hid ||= K.refuges.has(fo) ? 1 : 0; ringed = K.sides.npc.rings; } return { seen, forms: [...forms], grew, log, berries, hid, ringed, hp: fo.hp };`, N);
  ok('a Wood bot heals its second with every upgrade', r && r.forms.length >= 2 && r.log && r.berries > 0 && r.ringed > 0, JSON.stringify(r));
  ok('and the second hides in the log', r && r.hid);
  r = await at(`gear('npc', ['e'], true); let grew = 0, wall = 0; A.player.isInvincible = true; const f = A.player.element.abilities[0]; for (let i = 0; i < 160; i++) { A.player.body.reset(150, 320); if (i % 6 === 0) { A.player.resetCooldown(f.id); A.player.castAbility(f.id, A.buildPlayerContext(A.npc.x, A.npc.y)); } hold(10, []); grew = Math.max(grew, K.grove.of('npc').length); wall += K.wall.isUp('npc') ? 1 : 0; } gear('npc', ['e'], false); A.player.body.reset(100, 100); const m = K.grove.of('npc')[0] ?? K.grove.sprout('npc', 'bark', A.npc.x, A.npc.y); m.body.hp = 9; let mended = 9; for (let i = 0; i < 40; i++) { hold(6, [[A.player, 100, 100]]); mended = Math.max(mended, m.body.hp); } return { grew, wall, mended, left: K.wall.health('npc') };`, { elementId: 'fire', enemyElementId: 'gluttony', difficulty: 5 });
  ok('alone, it raises its wall at shots brews to the full, and mends its mandrake', r && r.wall > 0 && r.grew > 0 && r.mended > 9, JSON.stringify(r));
}
if (part === 'look') {
  const crop = (n, x, y, w, h) => { mkdirSync(out ?? '.', { recursive: true }); return page.screenshot({ path: `${out ?? '.'}/wood-${n}.png`, clip: { x: x * 2, y: y * 2, width: w * 2, height: h * 2 } }); };
  await at(`gear('player', ['click', 'e', 'r', 'f', 'q'], true); K.adapt('player', 'shotgun'); K.sides.player.rings = 6; still(A.player, 300, 400); al.body.reset(400, 400); A.npc.body.reset(560, 330); K.grove.sprout('player', 'fury', 330, 440); K.grove.sprout('player', 'swift', 250, 430); K.berries.set(al, { n: 3, nextAt: 1e15 }); K.layLoft('player', 210, 330); A.masteryKey.isDown = true; aim(700, 380);
    hold(60, [[A.player, 300, 400], [al, 400, 400], [A.npc, 560, 330]]); K.doMend('player', 500, 400); hold(3, [[A.player, 300, 400]]); return 1;`);
  await crop('wall', 90, 240, 540, 280);
  await at(`gear('player', ['click', 'e', 'r', 'f', 'q'], true); still(A.player, 300, 400); al.body.reset(420, 380); A.npc.body.reset(900, 100); aim(420, 380); K.doSprite('player', al.x, al.y); hold(90, [[al, 420, 380]]); return 1;`);
  await crop('sprite', 180, 260, 360, 220);
  await at(`gear('player', ['click', 'e', 'r', 'f', 'q']); still(A.player, 200, 400); al.hp = 60; const L = K.grove.plantLog('player', 320, 400); al.body.reset(322, 402); A.npc.body.reset(440, 330); aim(320, 400); K.sides.player.brewKind = 'swift'; brew('swift'); hold(174, [[A.player, 200, 400], [A.npc, 440, 330]]); return 1;`);
  await crop('log', 130, 260, 400, 220); await shot('wood-full');
}
ok('no errors', errs.length === 0, errs.slice(0, 3).join(' | ').slice(0, 900));
b.process()?.kill('SIGKILL');
process.exit(bad ? 1 : 0);
