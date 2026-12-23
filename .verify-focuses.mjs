// Headless check of the focuses (src/data/Focuses.ts). Needs the dev server on :5173.
//   CHROME=/path/to/chrome-headless-shell LD_LIBRARY_PATH=... node .verify-focuses.mjs [element,element] [screenshot-dir]
// Bot fights are off by default: PART=bot runs only those, PART=all runs both. Use them for a focus that
// changes how the bot plays. Elements are independent, so run them as separate
// processes to go faster (three at a time at most).
import puppeteer from './node_modules/puppeteer-core/lib/puppeteer/puppeteer-core.js';
const URL = process.env.URL ?? 'http://localhost:5173';
const ONLY = (process.argv[2] ?? 'fire,water,life,air,earth').split(',');
const SHOTS = process.argv[3] ?? null;
const browser = process.env.CHROME
  ? await puppeteer.launch({ executablePath: process.env.CHROME, args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'], defaultViewport: { width: 1280, height: 800 } })
  : await puppeteer.connect({ browserURL: 'http://127.0.0.1:9222', defaultViewport: { width: 1280, height: 800 } });
const page = await browser.newPage();
const errors = [];
page.on('pageerror', (e) => { errors.push(e.message); console.log('PAGE EXC', e.message, '\n', (e.stack || '').split('\n').slice(0, 6).join('\n')); });
page.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) { errors.push(m.text()); console.log('CONSOLE', m.text().slice(0, 300)); } });
await page.goto(URL, { waitUntil: 'load', timeout: 60000 });
await page.waitForFunction(() => window.game && window.game.loop.frame > 5, { timeout: 60000 });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
await sleep(1000);
const ev = (fn, ...a) => page.evaluate(fn, ...a);
let bad = 0;
const check = (name, ok, detail = '') => { if (!ok) bad++; console.log(ok ? '  ✓' : '  ✗', name, detail === '' ? '' : JSON.stringify(detail)); };
async function start(P, N, focus, npcFocus, difficulty = 0) {
  await ev((P, N, playerFocus, npcFocus, difficulty) => {
    window.game.loop.wake();
    for (const s of window.game.scene.getScenes(true)) window.game.scene.stop(s.sys.settings.key);
    window.game.scene.start('ArenaScene', { elementId: P, enemyElementId: N, difficulty, playerFocus, npcFocus });
  }, P, N, focus, npcFocus, difficulty);
  await sleep(1300);
  await ev(() => { window.game.loop.sleep(); window.__t = performance.now(); });
}
// Software WebGL is the slow part, so frames are only drawn for a screenshot.
const step = (n, draw = false) => ev((n, draw) => { const g = window.game; g.loop.callback = (draw ? g.step : g.headlessStep).bind(g); for (let i = 0; i < n; i++) { window.__t += 16; window.game.loop.step(window.__t); } }, n, draw);
const sc = (fn, ...a) => ev((src, ...a) => { const sc = window.game.scene.getScene('ArenaScene'); return (new Function('sc', 'a', 'return (' + src + ')(sc,...a)'))(sc, a); }, fn.toString(), ...a);
const shot = async (name) => { if (SHOTS) { await step(1, true); await page.screenshot({ path: `${SHOTS}/${name}.png` }); } };
const still = (sc) => { sc.npc.doAI = () => { sc.npc.body.setVelocity(0, 0); return null; }; sc.npc.maxHp = 5000; sc.npc.hp = 5000; sc.npc.setPosition(600, 320); sc.player.setPosition(300, 320); sc.player.maxHp = 5000; sc.player.hp = 5000; };
const hp = () => sc((sc) => sc.npc.hp);
const cast = (id, x = 600, y = 320) => sc((sc, id, x, y) => { sc.player.resetCooldown?.(id); return sc.player.castAbility(id, sc.buildPlayerContext(x, y)); }, id, x, y);
const begin = async (el, id) => { console.log(`\n[${id}]`); await start(el, 'metal', id, null); await step(5); await sc(still); await step(2); check('in play', await sc((sc, id) => sc.focusKit.has('player', id), id)); await shot(id); };
// What one plain 40-damage hit from the player does, and what the player takes from one.
const hits = () => sc((sc) => { const n = sc.npc, p = sc.player; const a = n.hp; n.lastDamageOwner = 'player'; n.takeDamage(40); const b = p.hp; p.takeDamage(40, { source: n, sourceX: 100, sourceY: 320 }); return { out: a - n.hp, in: b - p.hp, npcBurn: n.burningUntil > sc.time.now, meBurn: sc.playerBurningUntil > sc.time.now, stoke: n.fireStokeBonus }; });

const T = {
  async fire() {
    await begin('fire', 'fire-burn');
    check('hits ignite', (await hits()).npcBurn);
    for (let i = 0; i < 4; i++) { await step(20); await hits(); }
    check('burn stacks', (await hits()).stoke >= 3, (await hits()).stoke);
    await cast('pressure-bomb'); await step(130);
    check('bomb leaves burning ground', await sc((sc) => sc.fireKit.flamePools.length) >= 1);
    await begin('fire', 'fire-destruction');
    const d = await hits(); await step(2); const d2 = await hits();
    check('hits harder, takes more, catches fire, hits harder still', d.out > 40 && d.in > 40 && d.meBurn && d2.out > d.out, [d, d2]);
    await cast('fireball'); await step(8); await shot('fire-destruction-shot');
    await begin('fire', 'fire-rush');
    await sc((sc) => { sc.fireKit.startRushTrail('player'); }); await cast('flame-dash', 600, 100); await step(16);
    check('dash leaves fire', await sc((sc) => sc.fireKit.flamePools.length) >= 3, await sc((sc) => sc.fireKit.flamePools.length));
    await sc((sc) => { sc.fireKit.flameBodyActive = true; });
    check('flame body 2.7x', await sc((sc) => sc.fireKit.getPlayerSpeedMult()) === 2.7);
    await shot('fire-rush-trail');
    const cds = await sc((sc) => { const a = sc.player.focusCooldown('fireball'); sc.focusKit.elapsed = 90000; return [a, sc.player.focusCooldown('fireball')]; });
    check('cooldowns grow to double', cds[0] < 1.05 && Math.abs(cds[1] - 2) < 0.01, cds);
  },
  async water() {
    await begin('water', 'water-splash');
    check('wide pools, wide splash, longer', await sc((sc) => [sc.waterKit.tides.poolScale('player'), sc.player.splashRadiusMult, sc.waterKit.poolLife('player')]).then((v) => v[0] === 1.35 && v[1] >= 1.5 && v[2] === 2.5));
    await begin('water', 'water-riptide');
    const h0 = await hp(); await sc((sc) => { sc.npc.setPosition(380, 320); }); await cast('tide-run'); await step(60);
    check('wave hits hard, leaves pools', (h0 - await hp()) >= 25 && await sc((sc) => sc.puddles.length) >= 3, [h0 - await hp(), await sc((sc) => sc.puddles.length)]);
    await shot('water-riptide-wave');
    check('quicker in own water', await sc((sc) => { const p = sc.puddles.find((q) => q.owner === 'player'); sc.player.setPosition(p.x, p.y); return sc.waterKit.getPlayerSpeedMult(); }) >= 1.25);
    await begin('water', 'water-lance');
    const cd = await sc((sc) => { sc.player.triggerCooldown('pressure-dagger'); const a = sc.player.getCooldownRatio('pressure-dagger'); sc.waterKit.onWaterCutHit(sc.npc, 'player'); return [a, sc.player.getCooldownRatio('pressure-dagger')]; });
    check('cut feeds the dagger', cd[1] > cd[0], cd);
    check('charges twice as fast, 1.5x', await sc((sc) => sc.waterKit.chargeRate() === 2 && sc.waterKit.daggerMult('player') === 1.5));
  },
  async life() {
    const plant = (n) => sc((sc, n) => { for (let i = 0; i < n; i++) sc.lifeKit.createPlant(330 + (i % 3) * 90, 200 + Math.floor(i / 3) * 90, 'player'); return sc.lifeKit.playerPlants.length; }, n);
    await begin('life', 'life-grove');
    check('seven plants', await plant(9) === 7); await step(30); await shot('life-grove-garden');
    await begin('life', 'life-bloom');
    check('two plants', await plant(4) === 2);
    const before = await sc((sc) => { sc.player.hp = 4000; return sc.player.hp; });
    await sc((sc) => { sc.npc.setPosition(370, 320); }); await cast('petal-shotgun'); await step(25);
    check('petals heal', await sc((sc) => sc.player.hp) > before, await sc((sc) => sc.player.hp - 4000));
    const ring = await sc((sc) => { const k = sc.lifeKit; k.petalsLanded.player = 12; const n = sc.projectiles.getChildren().filter((p) => p.active).length; sc.player.resetCooldown('petal-shotgun'); k.doPetalShotgun(600, 320); return [n, sc.projectiles.getChildren().filter((p) => p.active).length, k.petalsLanded.player]; });
    check('full ring at 12', ring[1] - ring[0] >= 17 && ring[2] === 0, ring); await step(6); await shot('life-bloom-ring');
    await begin('life', 'life-bramble');
    await sc((sc) => { sc.lifeKit.createPlant(560, 320, 'player'); }); const b0 = await hp();
    await sc((sc) => { sc.lifeKit.doVineSwing('player', 560, 320); }); await step(18);
    const b1 = await hp(); check('landing slams', b0 - b1 >= 16, b0 - b1); await shot('life-bramble-wall');
    await sc((sc) => { sc.npc.setPosition(600, 320); }); await step(40); check('wall grinds', await hp() < b1, b1 - await hp());
  },
  async air() {
    await begin('air', 'air-phantom');
    check('stab worth', await sc((sc) => [sc.airKit.stabMult('player', true), sc.airKit.stabMult('player', false)]).then((v) => v[0] === 3 && v[1] === 0.6));
    check('a hit costs 15 stealth', await sc((sc) => { const s = sc.airKit.sides.player; const r = Math.random; Math.random = () => 0.999; s.stealth = 60; sc.airKit.absorb('player', 10); Math.random = r; return s.stealth; }) === 45);
    await begin('air', 'air-flurry');
    await cast('air-combo'); check('nine knives', await sc((sc) => sc.airKit.knives.length) === 9); await step(12); await shot('air-flurry-volley');
    await begin('air', 'air-cyclone');
    const c0 = await hp(); await sc((sc) => { sc.airKit.doTornadoBlade('player'); });
    check('stamina and width', await sc((sc) => sc.airKit.sides.player.bey.max >= 9.6 && sc.airKit.beyRadius('player') === 42)); await step(20); await shot('air-cyclone-blade');
    for (let i = 0; i < 6; i++) { await sc((sc) => { sc.npc.setPosition(sc.player.x + 40, sc.player.y); }); await step(15); }
    check('blade cuts', await hp() < c0, c0 - await hp());
  },
  async earth() {
    const E = '(sc.kits.get("earth"))';
    const e = (body) => ev((b) => { const sc = window.game.scene.getScene('ArenaScene'); const k = sc.kits.get('earth'); return (new Function('sc', 'k', b))(sc, k); }, body);
    void E;
    await begin('earth', 'earth-bulwark');
    const m = await e('return k.side("player").main.max'); 
    const th = await e('const a = sc.npc.hp; k.side("player").angle = 0; k.absorb("player", 40, { source: sc.npc, sourceX: 600, sourceY: 320 }); return a - sc.npc.hp');
    check('thorns', th > 0, th); await shot('earth-bulwark-shield');
    await begin('earth', 'earth-rockslide');
    const m2 = await e('return k.side("player").main.max'); check('shield 1.6x vs 0.55x', Math.abs(m / m2 - 1.6 / 0.55) < 0.1, [m, m2]);
    await cast('rock-dance'); check('seven rocks', await e('return k.side("player").rocks.length') === 7); await step(10); await shot('earth-rockslide-rocks');
    const r0 = await hp(); await e('sc.npc.setPosition(420, 320); const s = k.side("player"); s.rocks[0].g.setPosition(350, 390); k.launchRock("player", 0, 0);'); await step(30);
    await e('k.burstRock("player", sc.npc.x + 50, sc.npc.y, null)'); check('burst hurts nearby', await hp() < r0, r0 - await hp());
    await begin('earth', 'earth-stampede');
    const s0 = await hp(); await e('sc.npc.setPosition(420, 320); k.doRush("player", 900, 320);'); await step(28);
    const s = await e('return { rushing: !!k.side("player").rush, x: sc.player.x, speed: k.side("player").rush?.speed }');
    check('tramples and keeps going', s.rushing && s0 - await hp() > 0 && s.x > 440, [s, s0 - await hp()]); await step(150);
    check('a wall ends it', !(await e('return !!k.side("player").rush')));
  },
};
const IDS = { fire: ['burn', 'destruction', 'rush'], water: ['splash', 'riptide', 'lance'], life: ['grove', 'bloom', 'bramble'], air: ['phantom', 'flurry', 'cyclone'], earth: ['bulwark', 'rockslide', 'stampede'] };
for (const el of ONLY) {
  if (process.env.PART !== 'bot') await T[el]();
  if (!process.env.PART) continue;
  // The same three on a bot at the top difficulty, left to fight a player who only stands there.
  for (const f of IDS[el]) {
    const id = `${el}-${f}`; const n = errors.length;
    await start('metal', el, null, id, 4); await step(5);
    await sc((sc) => { sc.player.maxHp = 5000; sc.player.hp = 5000; });
    for (let i = 0; i < 6; i++) await step(100);
    const r = await sc((sc, id) => ({ on: sc.focusKit.has('npc', id), dealt: 5000 - sc.player.hp }), id);
    check(`bot ${id} fights`, r.on && r.dealt > 0 && errors.length === n, r); await shot(`bot-${id}`);
  }
}
console.log(`\n${ONLY.join(',')}: ${bad} failed, ${errors.length} page errors`);
await page.close(); if (process.env.CHROME) await browser.close(); else browser.disconnect();
process.exit(bad || errors.length ? 1 : 0);
