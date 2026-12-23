// Headless smoke test for the 2026-12-18 Gravity revamp. Needs the dev server on :5173.
//   CHROME=/path/to/chrome-headless-shell LD_LIBRARY_PATH=... node .verify-gravity.mjs [screenshot-dir]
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
const K = (sc) => sc.kits.get('gravity');

console.log('\n[1] player Gravity vs a still Fire bot');
await startMatch('gravity', 'fire');
await step(10);
check('kit registered + avatar', await sc((sc) => { const k = sc.kits.get('gravity'); return !!k && !!k.playerAvatar; }));
await sc((sc) => { sc.npc.doAI = () => { sc.npc.body.setVelocity(0, 0); return null; }; sc.npc.speed = 0; sc.npc.maxHp = 5000; sc.npc.hp = 5000; sc.npc.setPosition(600, 320); sc.player.setPosition(300, 320); });

// Meteor
const hp0 = await sc((sc) => sc.npc.hp);
await sc((sc) => sc.kits.get('gravity').doMeteor('player', sc.npc.x, sc.npc.y));
await step(70);
await shot('01-meteor-falling');
check('meteor not landed at 1.1s', (await sc((sc) => sc.npc.hp)) === hp0);
await step(75);
await shot('02-meteor-impact');
check('meteor lands for 24 by 2.3s', (await sc((sc) => sc.npc.hp)) <= hp0 - 24, `${hp0} -> ${await sc((sc) => sc.npc.hp)}`);

// Crumple shatter
await sc((sc) => { const k = sc.kits.get('gravity'); k.doMeteor('player', sc.npc.x, sc.npc.y); });
await step(60);
await sc((sc) => sc.kits.get('gravity').doCrumple('player', sc.npc.x, sc.npc.y));
await step(2);
const cr = await sc((sc) => { const k = sc.kits.get('gravity'); return { shards: k.meteors.filter((m) => m.kind === 'shard').length, flat: k.flats.has(sc.npc), slow: sc.npc.gravitySlowMult }; });
check('crumple: 5 shards, flattened, slowed', cr.shards === 5 && cr.flat && cr.slow <= 0.56, JSON.stringify(cr));
await shot('03-crumple');
await step(60);
await shot('04-shards');

// Field capture
await sc((sc) => { sc.npc.setPosition(700, 320); sc.player.setPosition(300, 320); });
await step(5);
await sc((sc) => { sc.player.maxHp = 50000; sc.player.hp = 50000; });
let caught = 0;
for (let i = 0; i < 24; i++) {
  await sc((sc) => { sc.npc.element.abilities[0].cast(sc.buildNpcContext(sc.player.x, sc.player.y + (Math.random() - 0.5) * 60)); });
  caught = await sc((sc) => sc.kits.get('gravity').orbiters.length);
  await step(9);
}
await step(20);
const orb = await sc((sc) => { const k = sc.kits.get('gravity'); return { n: k.orbiters.length, owners: k.orbiters.map((o) => o.p.isFromPlayer) }; });
check('field caught some npc shots, now the player\'s', orb.n > 0 && orb.owners.every(Boolean), `fired ${caught}, orbiting ${orb.n}`);
await shot('05-orbit');

// Slam: player picks the direction by moving (d = right)
const hpS = await sc((sc) => { sc.npc.setPosition(600, 320); return sc.npc.hp; });
await sc((sc) => { sc.player.resetCooldown('grav-slam'); sc.kits.get('gravity').doSlam('player'); });
await step(3);
await ev(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'd', code: 'KeyD', keyCode: 68 })));
await sc((sc) => { sc.dKey.isDown = true; });
await step(2);
await sc((sc) => { sc.dKey.isDown = false; });
await step(40);
const sl = await sc((sc) => ({ x: sc.npc.x, right: sc.physics.world.bounds.right, hp: sc.npc.hp, rel: sc.kits.get('gravity').released.length }));
check('slam threw npc right into the wall for 26', sl.x > sl.right - 60 && sl.hp <= hpS - 26, JSON.stringify(sl));
await shot('06-slam');

// Handicap + tension
await sc((sc) => { const k = sc.kits.get('gravity'); k.doHandicap('player'); k.doHandicap('player'); k.doHandicap('player'); k.doHandicap('player'); });
await step(5);
const w = await sc((sc) => { const k = sc.kits.get('gravity'); return { w: k.weightsOf('player'), spd: k.getPlayerSpeedMult(), cd: sc.player.gravityCooldownMult }; });
check('3 weights max, slower, cooldowns longer', w.w === 3 && Math.abs(w.spd - 0.64) < 0.02 && Math.abs(w.cd - 1.45) < 0.02, JSON.stringify(w));
await step(62 * 3);
const tn = await sc((sc) => sc.kits.get('gravity').tensionOf('player'));
check('tension builds 12/s with 3 weights', tn > 0.33 && tn < 0.39, `${tn}`);
await shot('07-weights');
await sc((sc) => { sc.lastDodgeAt = sc.time.now + 1; });
await step(3);
check('dodge drops weights', (await sc((sc) => sc.kits.get('gravity').weightsOf('player'))) === 0);

// Cataclysm
await sc((sc) => { const k = sc.kits.get('gravity'); k.sides.player.tension = 100; sc.player.resetCooldown('grav-cataclysm'); });
check('cataclysm ready at full', await sc((sc) => sc.kits.get('gravity').cataclysmReady('player')));
await sc((sc) => { const k = sc.kits.get('gravity'); k.doCataclysm('player', 0, 0); k.placeMark('player', sc.npc.x - 100, sc.npc.y, 4); k.placeMark('player', 400, 200, 2); k.placeMark('player', 400, 450, 1); });
await step(5);
await shot('08-cata-placing');
const cp = await sc((sc) => { const k = sc.kits.get('gravity'); return { held: k.meteors.filter((m) => m.held).length, t: k.sides.player.tension }; });
check('3 marks placed, budget spent', cp.held === 3 && Math.abs(cp.t - (100 - 50 - 18 - 10)) < 0.01, JSON.stringify(cp));
await sc((sc) => sc.kits.get('gravity').cataGo('player'));
await step(60);
await shot('09-cata-falling');
await step(60);
check('all fell', (await sc((sc) => sc.kits.get('gravity').meteors.length)) === 0);
await shot('10-cata-impact');

console.log('\n[2] bot Gravity vs player Fire — 20s of AI');
await startMatch('fire', 'gravity');
await sc((sc) => { sc.player.maxHp = 5000; sc.player.hp = 5000; sc.player.isInvincible = false; });
await step(62 * 20);
const bot = await sc((sc) => ({ hp: sc.player.hp, met: sc.kits.get('gravity').scorches.length, t: sc.kits.get('gravity').sides.npc.tension }));
check('bot casts (player took damage, craters)', bot.hp < 5000 && bot.met > 0, JSON.stringify(bot));
await shot('11-bot');

console.log(`\n${results.filter((r) => r.ok).length}/${results.length} passed, ${errors.length} page errors`);
await browser.close();
process.exit(results.every((r) => r.ok) && errors.length === 0 ? 0 : 1);
