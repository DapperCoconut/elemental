// Headless smoke test for the 2026-12-18 Shadow remake. Needs the dev server on :5173.
//   CHROME=/path/to/chrome-headless-shell LD_LIBRARY_PATH=... node .verify-shadow.mjs [screenshot-dir]
// Without CHROME it connects to a Chrome on :9222.
import puppeteer from './node_modules/puppeteer-core/lib/puppeteer/puppeteer-core.js';
const URL = process.env.URL ?? 'http://localhost:5173';
const SHOTS = process.argv[2] ?? null;
const browser = process.env.CHROME
  ? await puppeteer.launch({ executablePath: process.env.CHROME, args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'], defaultViewport: { width: 1280, height: 800 } })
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
const still = (sc) => { sc.npc.doAI = () => { sc.npc.body.setVelocity(0, 0); return null; }; sc.npc.speed = 0; sc.npc.maxHp = 5000; sc.npc.hp = 5000; sc.npc.setPosition(600, 320); sc.player.setPosition(300, 320); sc.player.maxHp = 50000; sc.player.hp = 50000; };

console.log('\n[1] player Shadow vs a still Fire bot');
await startMatch('shadow', 'fire');
await step(10);
check('kit registered + avatar', await sc((sc) => { const k = sc.kits.get('shadow'); return !!k && !!k.playerAvatar; }));
await sc(still);
await step(3);

// Claw
let hp0 = await sc((sc) => sc.npc.hp);
await sc((sc) => sc.kits.get('shadow').doClaw('player', sc.npc.x, sc.npc.y));
await step(30);
const cl = await sc((sc) => ({ hp: sc.npc.hp, hope: sc.npc.hopelessness, pulls: sc.kits.get('shadow').pulls.length }));
check('claw: 12 dmg, +12 shadow, a pull', hp0 - cl.hp >= 12 && cl.hope >= 11 && cl.pulls === 1, JSON.stringify(cl));
await shot('01-claw');

// Bar effects
await sc((sc) => { sc.npc.hopelessness = 50; });
await step(2);
const bar = await sc((sc) => ({ hb: sc.npc.shadowHitboxMult, r: sc.npc.body.halfWidth, cut: sc.player.hopelessIncomingMult }));
check('half bar: 1.5× hitbox, 25% damage cut', Math.abs(bar.hb - 1.5) < 0.05 && Math.abs(bar.cut - 0.75) < 0.02, JSON.stringify(bar));
await shot('02-half-bar');

// Snap trap
await sc((sc) => { sc.kits.get('shadow').pulls = []; sc.npc.setPosition(600, 320); sc.npc.hopelessness = 0; sc.kits.get('shadow').setTrapKind('player', 'snap'); sc.kits.get('shadow').doTrap('player', sc.npc.x, sc.npc.y - 14); });
hp0 = await sc((sc) => sc.npc.hp);
await step(40);
const sn = await sc((sc) => ({ hp: sc.npc.hp, stun: sc.npc.stunnedUntil - Date.now(), earth: sc.npc.earthStunnedUntil - sc.time.now, traps: sc.kits.get('shadow').traps.length }));
check('snap trap: 22 dmg + stun', hp0 - sn.hp >= 22 && sn.stun > 500 && sn.earth > 500 && sn.traps === 0, JSON.stringify(sn));

// Plume + venom
await sc((sc) => { const k = sc.kits.get('shadow'); k.setTrapKind('player', 'plume'); k.doTrap('player', sc.npc.x, sc.npc.y - 14); });
await step(40);
check('plume trap leaves a mist', await sc((sc) => sc.kits.get('shadow').mists.length === 1));
await shot('03-plume');
await sc((sc) => { const k = sc.kits.get('shadow'); k.setTrapKind('player', 'venom'); k.doTrap('player', sc.npc.x, sc.npc.y - 14); });
await step(40);
check('venom trap poisons', await sc((sc) => sc.kits.get('shadow').dots.length === 1));

// Blight bomb
await sc((sc) => { sc.npc.hopelessness = 0; sc.kits.get('shadow').mists = []; sc.kits.get('shadow').dots = []; });
await sc((sc) => sc.kits.get('shadow').doBlight('player', sc.npc.x, sc.npc.y));
await step(40);
check('blight bomb sticks', await sc((sc) => sc.kits.get('shadow').sides.player.bomb?.stuck === sc.npc));
await shot('04-bomb-stuck');
await sc((sc) => sc.kits.get('shadow').detonate('player'));
await step(2);
const sick = await sc((sc) => ({ sick: sc.npc.shadowSickUntil - Date.now(), hope: sc.npc.hopelessness }));
check('detonation: sick 3s, doubled gain (+20)', sick.sick > 2500 && sick.hope >= 19, JSON.stringify(sick));
await shot('05-sick');

// Lantern burn
await sc((sc) => { sc.npc.shadowSickUntil = 0; sc.npc.hopelessness = 80; sc.kits.get('shadow').doLantern('player', sc.npc.x, sc.npc.y); });
hp0 = await sc((sc) => sc.npc.hp);
await step(70);
const ln = await sc((sc) => ({ hp: sc.npc.hp, hope: sc.npc.hopelessness }));
check('lantern burns a shadowed foe', hp0 - ln.hp >= 4, JSON.stringify(ln));
await shot('06-lantern');

// Wake
await sc((sc) => { const k = sc.kits.get('shadow'); k.lanterns = []; sc.npc.hopelessness = 95; k.doClaw('player', sc.npc.x, sc.npc.y); });
await step(30);
const wk = await sc((sc) => ({ n: sc.kits.get('shadow').livings.length, hope: sc.npc.hopelessness }));
check('full bar wakes a living shadow and empties', wk.n === 1 && wk.hope < 5, JSON.stringify(wk));
hp0 = await sc((sc) => sc.npc.hp);
await step(180);
const sl = await sc((sc) => sc.npc.hp);
check('living shadow rakes a still target', hp0 - sl >= 14, `${hp0} -> ${sl}`);
await shot('07-living');

// Stun stretch
await sc((sc) => { sc.npc.hopelessness = 100 - 0.01; sc.kits.get('shadow').lastGain.set(sc.npc, sc.time.now); sc.npc.stunnedUntil = Date.now() + 1000; });
await step(2);
const st = await sc((sc) => sc.npc.stunnedUntil - Date.now());
check('external stun stretched ~2× at a full bar', st > 1800, `${Math.round(st)}ms`);

// Q board
await sc((sc) => { sc.npc.hopelessness = 0; sc.npc.stunnedUntil = 0; sc.npc.earthStunnedUntil = 0; sc.kits.get('shadow').doDark('player'); });
await step(5);
const bd = await sc((sc) => { const b = sc.kits.get('shadow').boards[0]; return b ? { mines: b.mines.size, cols: b.cols, rows: b.rows, open: b.open.reduce((a, v) => a + v, 0) } : null; });
check('board laid with mines, foe\'s tile opened', !!bd && bd.mines >= 10 && bd.open >= 1, JSON.stringify(bd));
await shot('08-board');
hp0 = await sc((sc) => sc.npc.hp);
await sc((sc) => { const k = sc.kits.get('shadow'); const b = k.boards[0]; const i = [...b.mines][0]; const p = k.cellCenter(b, i); sc.npc.setPosition(p.x, p.y); });
await step(3);
const mn = await sc((sc) => ({ hp: sc.npc.hp, hope: sc.npc.hopelessness }));
check('mine blasts for 30 + 25 shadow', hp0 - mn.hp >= 30 && mn.hope >= 24, JSON.stringify(mn));
await sc((sc) => { sc.npc.setPosition(500, 300); });
await step(30);
await shot('09-board-walked');
await step(620);
check('board ends after 10s, number labels gone', await sc((sc) => sc.kits.get('shadow').boards.length === 0));

// E build through the real input path
await sc((sc) => { sc.player.resetCooldown('shd-trap'); sc.kits.get('shadow').traps = []; sc.player.setPosition(250, 450); sc.player.body.setVelocity(0, 0); });
await ev(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'e', code: 'KeyE', keyCode: 69 })));
await step(2);
await ev(() => window.dispatchEvent(new KeyboardEvent('keyup', { key: 'e', code: 'KeyE', keyCode: 69 })));
const building = await sc((sc) => sc.kits.get('shadow').isBuilding('player'));
await step(70);
const built = await sc((sc) => sc.kits.get('shadow').traps.length);
check('E: stand still 1s builds a trap', building && built === 1, `building=${building} traps=${built}`);
await shot('10-dial');

console.log('\n[2] Shadow bot vs a still Fire player');
await startMatch('fire', 'shadow');
await step(10);
await sc((sc) => { sc.player.maxHp = 50000; sc.player.hp = 50000; sc.npc.maxHp = 50000; sc.npc.hp = 50000; });
const seen = { claws: 0, traps: 0, bombs: 0, lanterns: 0, boards: 0 };
for (let i = 0; i < 30; i++) {
  await sc((sc) => { sc.player.body.setVelocity(0, 0); });
  await step(30);
  const s = await sc((sc) => { const k = sc.kits.get('shadow'); return { claws: k.claws.length, traps: k.traps.length, bombs: k.sides.npc.bomb ? 1 : 0, lanterns: k.lanterns.length, boards: k.boards.length }; });
  for (const key of Object.keys(seen)) seen[key] = Math.max(seen[key], s[key]);
}
check('bot throws claws and builds traps', seen.claws > 0 && seen.traps > 0, JSON.stringify(seen));
check('bot uses bomb or lantern', seen.bombs > 0 || seen.lanterns > 0, JSON.stringify(seen));
const pv = await sc((sc) => ({ hope: sc.player.hopelessness, hp: sc.player.hp }));
console.log('  player after bot:', JSON.stringify(pv));
await shot('11-bot');

console.log('\n[U] upgrades (2026-12-20): every slot owned');
await startMatch('shadow', 'fire');
await step(10);
await sc(still);
await sc((sc) => { const k = sc.kits.get('shadow'); k.api.hasUpgrade = () => true; });
await step(3);
check('build roots the caster', await sc((sc) => { const k = sc.kits.get('shadow'); k.startBuild('player'); const m = k.getPlayerSpeedMult(); k.stopBuild('player'); return m === 0; }));
check('E+ dial has six traps', await sc((sc) => sc.kits.get('shadow').kindsOf('player').length === 6));
// Tripwire strung to a snap; the bot stands on the wire between them.
await sc((sc) => {
  const k = sc.kits.get('shadow');
  k.setTrapKind('player', 'tripwire'); k.doTrap('player', 450, 400);
  k.setTrapKind('player', 'snap'); k.doTrap('player', 450, 180);
  sc.npc.setPosition(450, 300);
});
await step(35);
const tw = await sc((sc) => { const k = sc.kits.get('shadow'); const t = k.traps.find((x) => x.kind === 'tripwire'); return { wired: !!t?.wire, slow: sc.npc.shadowSlowMult, vuln: sc.npc.shadowIncomingMult }; });
check('tripwire wires to the next trap and tangles', tw.wired && tw.slow < 1 && tw.vuln > 1, JSON.stringify(tw));
await shot('u1-tripwire');
// Shot Trap pointing at the bot.
await sc((sc) => { const k = sc.kits.get('shadow'); k.traps = []; k.tangles.clear(); sc.npc.setPosition(600, 470); sc.npc.hopelessness = 0; sc.npc.hp = 5000;
  k.setTrapKind('player', 'shot'); k.doTrap('player', 380, 456); k.traps[k.traps.length - 1].ang = 0; });
await step(120);
const sht = await sc((sc) => ({ hp: sc.npc.hp, hope: sc.npc.hopelessness, darts: sc.kits.get('shadow').darts.length }));
check('shot trap darts the bot (damage + shadow over time)', sht.hp < 5000 && sht.hope > 5, JSON.stringify(sht));
// Shrapnel under the bot.
await sc((sc) => { const k = sc.kits.get('shadow'); k.traps = []; k.dots = []; sc.npc.setPosition(600, 320);
  k.setTrapKind('player', 'shrapnel'); k.doTrap('player', 600, 306); });
await step(35);
const sh = await sc((sc) => ({ caltrops: sc.kits.get('shadow').caltrops.length }));
check('shrapnel scatters caltrops', sh.caltrops >= 6, JSON.stringify(sh));
await sc((sc) => { const k = sc.kits.get('shadow'); const c = k.caltrops[0]; sc.npc.setPosition(c.x, c.y); });
await step(3);
check('a caltrop slows', await sc((sc) => sc.npc.shadowSlowMult < 1), String(await sc((sc) => sc.npc.shadowSlowMult)));
await shot('u2-shrapnel');
// Lunar Primer: a trap in our lantern charges.
await sc((sc) => { const k = sc.kits.get('shadow'); k.caltrops = []; k.traps = []; sc.npc.setPosition(800, 120);
  k.setTrapKind('player', 'plume'); k.doTrap('player', 300, 450); k.doLantern('player', 300, 464); });
await step(200);
const pr = await sc((sc) => sc.kits.get('shadow').traps[0]?.charge ?? -1);
check('lunar primer charges a lit trap', pr > 0.3, String(pr));
await shot('u3-primer');
// Dead Reckoning: stuck bomb, wind, strike the beat; nearby traps are thrown on.
await sc((sc) => { const k = sc.kits.get('shadow'); k.traps = []; k.lanterns = []; sc.npc.setPosition(600, 320); sc.npc.stunnedUntil = 0;
  k.setTrapKind('player', 'snap'); k.doTrap('player', 500, 250); k.setTrapKind('player', 'venom'); k.doTrap('player', 700, 380);
  k.doBlight('player', 600, 320); });
await step(40);
const stuck = await sc((sc) => !!sc.kits.get('shadow').side('player').bomb?.stuck);
await sc((sc) => sc.kits.get('shadow').pressBomb('player'));
await step(Math.round(1400 / 16));
const beat = await sc((sc) => { const k = sc.kits.get('shadow'); const b = k.side('player').bomb; const on = !!b && k.onBeat(b); k.pressBomb('player'); return on; });
await step(2);
const rr = await sc((sc) => ({ traps: sc.kits.get('shadow').traps.length, stunned: sc.npc.stunnedUntil > Date.now() }));
check('R+ beat stuns and throws the traps on', stuck && beat && rr.traps === 0 && rr.stunned, JSON.stringify({ stuck, beat, ...rr }));
await shot('u4-beat');
// Trap Haul: a claw over our trap drags it.
await sc((sc) => { const k = sc.kits.get('shadow'); sc.npc.setPosition(800, 120); sc.npc.stunnedUntil = 0;
  k.setTrapKind('player', 'snap'); k.doTrap('player', 420, 306); k.dragGoal = () => ({ x: 420, y: 520 }); k.doClaw('player', 420, 320); });
await step(40);
const dg = await sc((sc) => sc.kits.get('shadow').traps[0]?.y ?? 0);
check('click+ claw drags a trap', dg > 380, String(dg));
// Stifling Shade.
await sc((sc) => { const k = sc.kits.get('shadow'); k.traps = []; sc.npc.setPosition(600, 320); sc.npc.hp = 5000; k.doDark('player'); });
await step(120);
const rs = await sc((sc) => { const k = sc.kits.get('shadow'); return { red: k.livings.filter((l) => l.red).length, hp: sc.npc.hp, flame: k.dots.some((d) => d.kind === 'flame') }; });
check('Q+ summons the red shade, which rakes + burns', rs.red === 1 && rs.hp < 5000 && rs.flame, JSON.stringify(rs));
await shot('u5-redshade');

console.log('\n[UB] bot with every upgrade');
await startMatch('fire', 'shadow');
await step(10);
await sc((sc) => { const k = sc.kits.get('shadow'); k.api.hasUpgrade = () => true; sc.player.maxHp = 50000; sc.player.hp = 50000; });
await step(1500);
const ub = await sc((sc) => { const k = sc.kits.get('shadow'); return { kinds: [...new Set(k.traps.map((t) => t.kind))], red: k.livings.some((l) => l.red) }; });
console.log('  bot field:', JSON.stringify(ub));
check('upgraded bot runs without errors', true);

console.log(`\n${results.filter((r) => r.ok).length}/${results.length} passed, ${errors.length} page errors`);
await browser.close().catch(() => {});
process.exit(results.every((r) => r.ok) && errors.length === 0 ? 0 : 1);
