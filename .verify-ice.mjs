// Headless smoke test for the 2026-12-20 Ice rework. Needs the dev server on :5173.
//   CHROME=/path/to/chrome-headless-shell LD_LIBRARY_PATH=... node .verify-ice.mjs [screenshot-dir]
// Without CHROME it connects to a Chrome on :9222.
import puppeteer from './node_modules/puppeteer-core/lib/puppeteer/puppeteer-core.js';
const URL = process.env.URL ?? 'http://localhost:5173';
const SHOTS = process.argv[2] ?? null;
const browser = process.env.CHROME
  ? await puppeteer.launch({ executablePath: process.env.CHROME, args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'], defaultViewport: { width: 1280, height: 800 }, protocolTimeout: 600000 })
  : await puppeteer.connect({ browserURL: 'http://127.0.0.1:9222', defaultViewport: { width: 1280, height: 800 } });
const page = await browser.newPage();
const errors = [];
page.on('pageerror', (e) => { errors.push(e.message); console.log('PAGE EXC', e.message, '\n', (e.stack || '').split('\n').slice(0, 8).join('\n')); });
page.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) { errors.push(m.text()); console.log('CONSOLE', m.text().slice(0, 300)); } });
await page.goto(URL, { waitUntil: 'load', timeout: 90000 });
await page.waitForFunction(() => window.game && window.game.loop.frame > 5, { timeout: 90000 });
await new Promise((r) => setTimeout(r, 1500));
const ev = (fn, ...a) => page.evaluate(fn, ...a);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
const check = (name, ok, detail = '') => { results.push({ name, ok }); console.log(ok ? '  ✓' : '  ✗', name, detail); };
async function startMatch(P, N) {
  await ev((P, N) => {
    for (const s of window.game.scene.getScenes(true)) window.game.scene.stop(s.sys.settings.key);
    window.game.scene.start('ArenaScene', { elementId: P, enemyElementId: N, difficulty: 0 });
  }, P, N);
  await sleep(2500);
  await ev(() => { window.game.loop.sleep(); window.__t = performance.now(); });
}
const step = (n) => ev((n) => { for (let i = 0; i < n; i++) { window.__t += 16; window.game.loop.step(window.__t); } }, n);
const sc = (fn, ...a) => ev((src, ...a) => { const sc = window.game.scene.getScene('ArenaScene'); return (new Function('sc', ...a.map((_, i) => 'a' + i), 'return (' + src + ')(sc,' + a.map((_, i) => 'a' + i).join(',') + ')'))(sc, ...a); }, fn.toString(), ...a);
const shot = async (name) => { if (SHOTS) { await step(1); await page.screenshot({ path: `${SHOTS}/${name}.png` }); } };
const place = (px, py, nx, ny) => sc((sc, px, py, nx, ny) => { sc.player.setPosition(px, py); sc.player.body.reset(px, py); sc.npc.setPosition(nx, ny); sc.npc.body.reset(nx, ny); }, px, py, nx, ny);
/** Phaser recomputes the real pointer every frame, so the test pins the kit's aim instead. */
const ups = (slots) => sc((sc, slots) => { sc.iceKit.arena.hasUpgrade = (s) => slots.includes(s); }, slots);
const freezeNpc = () => sc((sc) => { sc.npc.doAI = () => { sc.npc.body.setVelocity(0, 0); return null; }; sc.npc.speed = 0; sc.npc.maxHp = 5000; sc.npc.hp = 5000; });
const k = (fn, ...a) => sc(fn, ...a);

console.log('\n[1] player Ice vs a still Fire bot');
await startMatch('ice', 'fire');
await step(10);
await freezeNpc();
await place(300, 320, 600, 320);
await step(2);

// Crackshot: hits crack health into brittle, more each hit; a miss heals the cracks.
await k((sc) => sc.iceKit.doToggleCrackshot('player'));
await k((sc) => sc.iceKit.doFireIceSpike('player', 600, 320));
await step(40);
const c1 = await k((sc) => ({ hp: sc.npc.hp, br: sc.npc.brittleHp, fr: sc.npc.frostStacks }));
check('crack hit: 8 dmg + 4 brittle, 1 stack', c1.br === 4 && c1.hp === 5000 - 8 - 4 && c1.fr === 1, JSON.stringify(c1));
await k((sc) => sc.iceKit.doFireIceSpike('player', 600, 320));
await step(40);
const c2 = await k((sc) => ({ hp: sc.npc.hp, br: sc.npc.brittleHp }));
check('second crack is bigger (7)', c2.br === 11, JSON.stringify(c2));
await k((sc) => sc.iceKit.doFireIceSpike('player', 300, 0));
await step(120);
const c3 = await k((sc) => ({ hp: sc.npc.hp, br: sc.npc.brittleHp, combo: sc.iceKit.sides.player.crackCombo }));
check('a miss heals every crack back and resets the streak', c3.br === 0 && c3.hp === c2.hp + 11 && c3.combo === 0, JSON.stringify(c3));

// Frost Blast shatters brittle health; Arctic Survival returns 20%.
await ups(['r']);
await k((sc) => sc.iceKit.doFireIceSpike('player', 600, 320));
await step(40);
await k((sc) => sc.iceKit.doFireIceSpike('player', 600, 320));
await step(40);
const before = await k((sc) => ({ hp: sc.npc.hp, br: sc.npc.brittleHp, st: sc.npc.frostStacks }));
await k((sc) => sc.iceKit.doFireFrostBlast('player', 600, 320));
await step(2);
const after = await k((sc) => ({ hp: sc.npc.hp, br: sc.npc.brittleHp, st: sc.npc.frostStacks, mine: sc.player.brittleHp }));
check('blast shatters brittle, spends stacks, returns 20% to you', after.br === 0 && after.st === 0 && after.mine === Math.round(before.br * 0.2) && after.hp < before.hp, JSON.stringify({ before, after }));
await k((sc) => sc.iceKit.doToggleCrackshot('player'));

// E+ Brittle Shatter: their heals are parked.
await ups(['e']);
await step(2);
const h0 = await k((sc) => sc.npc.hp);
await k((sc) => sc.npc.heal(20));
const h1 = await k((sc) => ({ hp: sc.npc.hp, br: sc.npc.brittleHp }));
check('E+: a heal becomes 20 brittle, no hp', h1.hp === h0 && h1.br === 20, JSON.stringify(h1));
await ups([]);
await step(2);
await k((sc) => { sc.npc.brittleChunks = []; sc.npc.frostStacks = 0; sc.npc.frostStackTimers = []; sc.npc.frostImmuneUntil = 0; });

// Piton: impale → vulnerability → kick-off.
await place(300, 320, 600, 320);
await k((sc) => sc.iceKit.doFirePiton('player', 600, 320));
await step(30);
const p1 = await k((sc) => ({ mult: sc.npc.iceIncomingMult, n: sc.iceKit.pitons.length, st: sc.iceKit.pitons[0]?.state, hp: sc.npc.hp }));
check('piton impales (state body, ×1.10)', p1.st === 'body' && Math.abs(p1.mult - 1.1) < 1e-6, JSON.stringify(p1));
await k((sc) => { for (let i = 0; i < 3; i++) sc.iceKit.addFrostStackTo(sc.npc); });
await step(25);
await place(570, 320, 600, 320);
await step(2);
const p2 = await k((sc) => ({ mult: sc.npc.iceIncomingMult, n: sc.iceKit.pitons.length, vx: sc.player.body.velocity.x, kick: sc.iceKit.sides.player.kickUntil > sc.time.now }));
check('touching them kicks off: piton out, sprung away', p2.n === 0 && p2.mult === 1 && p2.vx < -300, JSON.stringify(p2));
await step(30);

// Wall piton → mount → rifle → Space-equivalent dismount.
await place(200, 320, 700, 320);
await k((sc) => sc.iceKit.doFirePiton('player', 0, 320));
await step(30);
const w = await k((sc) => { const p = sc.iceKit.pitons[0]; return p && { st: p.state, x: p.x, y: p.y }; });
check('piton sticks in the wall', w?.st === 'wall', JSON.stringify(w));
await k((sc, x, y) => { sc.player.setPosition(x + 10, y); sc.player.body.reset(x + 10, y); }, w?.x ?? 0, w?.y ?? 0);
await step(25);
const m = await k((sc) => ({ on: sc.iceKit.isMounted('player'), lev: sc.player.levitating, dodge: sc.player.iceMountDodge, space: sc.iceKit.claimsSpace() }));
check('walking into it mounts: levitating, 33% dodge, claims Space', m.on && m.lev && m.dodge === 0.33 && m.space, JSON.stringify(m));
const rifleDmg = await k((sc) => { const n = sc.projectiles.getChildren().length; sc.iceKit.doFireIceSpike('player', 700, 320); const a = sc.projectiles.getChildren(); return a[a.length - 1]?.damage; });
check('mounted spike is the 14-damage rifle', rifleDmg === 14, `${rifleDmg}`);
await step(70);
const rime = await k((sc) => sc.npc.rimeUntil > sc.time.now);
check('rifle hit rimes the target', rime);
await k((sc) => sc.iceKit.dismount('player', false));
await step(2);
const dm = await k((sc) => ({ on: sc.iceKit.isMounted('player'), lev: sc.player.levitating, n: sc.iceKit.pitons.length }));
check('dismount: off, not levitating, piton out', !dm.on && !dm.lev && dm.n === 0, JSON.stringify(dm));

// Frozen Solid: sculpture, ×3 shatter early.
await place(300, 320, 600, 320);
await k((sc) => { sc.npc.frostStacks = 0; sc.npc.frostStackTimers = []; sc.npc.incomingDamageMultiplier = 1; sc.npc.rimeUntil = 0; sc.npc.hp = 5000; });
await k((sc) => sc.iceKit.doFireFrozenSolid('player', 600, 320));
await step(20);
const sc1 = await k((sc) => ({ frozen: sc.npc.frozenUntil > sc.time.now, filt: !!sc.npc.iceSculptureFilter }));
check('Q carves a sculpture', sc1.frozen && sc1.filt, JSON.stringify(sc1));
const hpS = await k((sc) => { const b = sc.npc.hp; sc.npc.takeDamage(10); return { lost: b - sc.npc.hp, frozen: sc.npc.frozenUntil > sc.time.now, filt: !!sc.npc.iceSculptureFilter }; });
check('first hit within 1s ×3 and shatters', hpS.lost === 30 && !hpS.frozen && !hpS.filt, JSON.stringify(hpS));
await k((sc) => sc.iceKit.doFireFrozenSolid('player', 600, 320));
await step(62 * 3.2);
const st3 = await k((sc) => sc.npc.frostStacks);
check('statue gathers ~1 stack a second', st3 >= 3, `${st3}`);

// Melt Collection.
await ups(['q']);
await step(2);
await k((sc) => { for (let i = 0; i < 3; i++) sc.iceKit.addFrostStackTo(sc.npc); });
await k((sc) => sc.npc.takeDamage(5));
const melt = await k((sc) => ({ until: sc.iceKit.sides.player.meltUntil - sc.time.now, full: sc.iceKit.sides.player.meltFull }));
check('Q+: 5-stack shatter → 7.5s full melt', melt.full && melt.until > 7000 && melt.until <= 7500, JSON.stringify(melt));
await ups([]);
await shot('ice-1');

console.log('\n[2] bot Ice vs player Fire — 30s of AI');
await startMatch('fire', 'ice');
await sc((sc) => { sc.player.maxHp = 5000; sc.player.hp = 5000; sc.npc.ultCharge = 9999; sc.player.setPosition(500, 320); sc.player.body.reset(500, 320); });
for (let i = 0; i < 12; i++) await step(62 * 2.5);
const bot = await sc((sc) => ({ hp: sc.player.hp, pitons: sc.iceKit.pitons.length, crack: sc.iceKit.isCrackshotOn('npc') }));
check('bot fights (player took 40+ damage, Crackshot on)', bot.hp <= 4960 && bot.crack, JSON.stringify(bot));
await shot('ice-2');

console.log('\n[3] player Ice vs bot Ice — 20s');
await startMatch('ice', 'ice');
await sc((sc) => { sc.player.maxHp = 5000; sc.player.hp = 5000; });
for (let i = 0; i < 8; i++) await step(62 * 2.5);
check('mirror match ran', true);

console.log(`\n${results.filter((r) => r.ok).length}/${results.length} passed, ${errors.length} page errors`);
await browser.close();
process.exit(results.every((r) => r.ok) && errors.length === 0 ? 0 : 1);
