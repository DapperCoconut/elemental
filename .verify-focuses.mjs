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
  async oil() {
    await begin('oil', 'oil-swarm');
    check('nine drones', await sc((sc) => { for (let i = 0; i < 12; i++) sc.oilKit.doSpawnDrone('player'); return sc.oilKit.playerDrones.length; }) === 9); await step(20); await shot('oil-swarm-drones');
    await begin('oil', 'oil-wildfire');
    await sc((sc) => { const k = sc.oilKit; for (const x of [420, 520, 620]) k.spawnOilPuddle(x, 320, 'player'); k.shootPuddleAlight(k.playerOilPuddles[0]); }); const o0 = await hp(); await step(80);
    check('fire spreads and burns', await sc((sc) => sc.oilKit.playerOilPuddles.every((p) => p.ignited)) && await hp() < o0, o0 - await hp()); await shot('oil-wildfire-lit');
    await begin('oil', 'oil-express');
    await cast('train-morph'); const left = await sc((sc) => { const k = sc.oilKit; if (!k.playerTrainActive) k.doStartTrainMorph('player'); return [k.playerTrainEndsAt - sc.time.now, k.trainSpeedBonus, k.trainDamageMult, k.droneCap('player')]; });
    check('longer, faster, harder train', left[0] > 9900 && left[1] === 1.3 && left[2] === 1.5 && left[3] === 3, left); await step(60); await shot('oil-express-train');
  },
  async shadow() {
    const K = 'const k = sc.kits.get("shadow"); ';
    const s = (body) => ev((b) => { const sc = window.game.scene.getScene('ArenaScene'); return (new Function('sc', b))(sc); }, K + body);
    await begin('shadow', 'shadow-trapper');
    check('six traps, quick build', JSON.stringify(await s('for (let i = 0; i < 8; i++) k.doTrap("player", 200 + i * 40, 480); return [k.traps.length, k.buildMs("player"), k.power(k.traps[0])]')) === '[6,500,1.3]'); await step(10); await shot('shadow-trapper-traps');
    await begin('shadow', 'shadow-haunting');
    check('pours more', Math.abs(await s('sc.npc.hopelessness = 0; k.addShadow("player", sc.npc, 20); return sc.npc.hopelessness') - 27) < 0.01);
    const h0 = await hp(); await s('k.wake("player", sc.npc)'); await step(140);
    check('living shadow slashes for 21', (h0 - await hp()) >= 21 && (h0 - await hp()) % 21 === 0, h0 - await hp()); await shot('shadow-haunting-living');
    await begin('shadow', 'shadow-blacklight');
    await s('sc.npc.hopelessness = 40; for (const x of [560, 600, 640]) k.doLantern("player", x, 320);'); const l0 = await hp(); await step(45);
    check('three lamps burn at 40%', await s('return k.lanterns.length') === 3 && await hp() < l0, l0 - await hp()); await shot('shadow-blacklight-lamps');
  },
  async ice() {
    await begin('ice', 'ice-fracture');
    const f = await sc((sc) => { const k = sc.iceKit; k.crack(sc.npc, 'player'); k.crack(sc.npc, 'player'); const a = sc.npc.brittleHp; k.crackMiss('player', false); return [a, sc.npc.brittleHp]; });
    check('bigger cracks survive a miss', f[0] === 17 && f[1] === 17, f);
    await begin('ice', 'ice-summit');
    await sc((sc) => { sc.player.setPosition(60, 320); }); await cast('piton', 0, 320); await step(40);
    const m = await sc((sc) => { const x = sc.iceKit.sides.player.mount; return x && [Math.round(x.until - sc.time.now), sc.player.iceMountDodge]; });
    await sc((sc) => { const p = sc.iceKit.pitons[0]; if (p && !sc.iceKit.sides.player.mount) sc.player.setPosition(p.x + 24, p.y); }); await step(4);
    const m2 = m ?? await sc((sc) => { const x = sc.iceKit.sides.player.mount; return x && [Math.round(x.until - sc.time.now), sc.player.iceMountDodge]; });
    check('ten second hang, half dodge', !!m2 && m2[0] > 9000 && m2[1] === 0.5, m2);
    const dmg = await sc((sc) => { sc.iceKit.doFireIceSpike('player', 600, 320); const p = sc.projectiles.getChildren().filter((q) => q.active); return p[p.length - 1].damage; }); check('rifle 20', dmg === 20, dmg); await step(6); await shot('ice-summit-rifle');
    await begin('ice', 'ice-permafrost');
    const fr = await sc((sc) => { sc.iceKit.onIceSpikeHitEnemy(sc.npc, 0); return [sc.npc.frostStacks, sc.npc.frostStackTimers[0] - Date.now()]; });
    check('two stacks, twice as long', fr[0] === 2 && fr[1] > 15000, fr); await sc((sc) => sc.iceKit.doFireFrozenSolid('player', 600, 320)); await step(8); await shot('ice-permafrost-cone');
  },
  async growth() {
    await begin('growth', 'growth-epidemic');
    await sc((sc) => { const k = sc.growthKit; k.infect(sc.npc, 'player', k.fighterBody, sc.time.now); }); await step(135);
    const g = await sc((sc) => [sc.growthKit.floorViruses.length, sc.growthKit.infections[0]?.until - sc.time.now]);
    check('five a cough, longer', g[0] >= 3 && g[0] <= 5 && g[1] > 9000, g); await shot('growth-epidemic-floor');
    await begin('growth', 'growth-thicket');
    await sc((sc) => { sc.npc.setPosition(395, 320); }); const t0 = await hp(); await sc((sc) => sc.growthKit.doSporeSpray(600, 320, 'player')); await step(110);
    const n = await sc((sc) => [sc.growthKit.spores.length, Math.round(sc.growthKit.spores[0].maxHp)]); check('eight tough spores that sting', n[0] === 8 && n[1] > 75 && await hp() < t0, [n, t0 - await hp()]); await shot('growth-thicket-wall');
    await begin('growth', 'growth-colony');
    const c = await sc((sc) => { const k = sc.growthKit; k.playerDna = 5; k.doAuxiliaryGrowth(420, 420, 'player'); const nests = k.nests.length; k.spawnClone(420, 420, 'player', null); return [nests, k.playerDna, k.clones[0].maxHp, k.bacteriumDamage(k.clones[0].body, 'player'), k.bacteriumDamage(k.fighterBody, 'player')]; });
    check('cheap nest, strong clone, weak self', c.join() === '1,0,280,15,8', c); await step(20); await shot('growth-colony-clone');
  },
  async crystal() {
    await begin('crystal', 'crystal-ricochet');
    const r = await sc((sc) => { const k = sc.crystalKit; for (let i = 0; i < 11; i++) k.placeCrystalNode(true, 340 + i * 30, 160); k.fireCrystalLaser(true, 600, 320); const p = sc.projectiles.getChildren().filter((q) => q.active).pop(); const a = p.damage; const b = k.bounceDamage(p, 0); p.damage = 80; const c = k.bounceDamage(p, 3); p.damage = 9; return [k.crystalNodes.length, a, b, c]; });
    check('nine crystals, 9 then 27, never past 90', r.join() === '9,9,27,90', r); await step(10); await shot('crystal-ricochet-lattice');
    await begin('crystal', 'crystal-threshold');
    const g0 = await hp(); await sc((sc) => { const k = sc.crystalKit; k.placeCrystalPortal(true, 600, 320); k.placeCrystalPortal(true, 380, 320); }); await step(4);
    check('gate hits for 25', g0 - await hp() === 25, g0 - await hp());
    await sc((sc) => { sc.npc.setPosition(800, 100); }); const pd = await sc((sc) => { sc.crystalKit.fireCrystalLaser(true, 600, 320); return 0; }); void pd; await step(12);
    const after = await sc((sc) => sc.projectiles.getChildren().filter((q) => q.active && q.texture.key === 'proj-crystal-kite').map((q) => q.damage)); check('gate sharpens a shard', after.includes(23), after); await shot('crystal-threshold-gate');
    await begin('crystal', 'crystal-mirage');
    const cl = await sc((sc) => { const k = sc.crystalKit; k.activateCrystalTrick(true); k.fireCrystalLaser(true, 600, 320); return [k.crystalClones.length, k.crystalTrickEnd - sc.time.now, sc.projectiles.getChildren().filter((q) => q.active).map((q) => q.damage)]; });
    check('four clones, 18s, 9s and a 10', cl[0] === 4 && cl[1] >= 17900 && cl[2].filter((d) => d === 9).length === 4 && cl[2].includes(10), cl); await step(8); await shot('crystal-mirage-clones');
  },
};
const IDS = { fire: ['burn', 'destruction', 'rush'], water: ['splash', 'riptide', 'lance'], life: ['grove', 'bloom', 'bramble'], air: ['phantom', 'flurry', 'cyclone'], earth: ['bulwark', 'rockslide', 'stampede'],
  oil: ['swarm', 'wildfire'], shadow: ['trapper', 'haunting', 'blacklight'], ice: ['fracture', 'summit', 'permafrost'], growth: ['epidemic', 'thicket', 'colony'], crystal: ['ricochet', 'mirage'] };
for (const el of ONLY) {
  if (process.env.PART !== 'bot') await T[el]();
  if (!process.env.PART) continue;
  // The same three on a bot at the top difficulty, left to fight a player who only stands there.
  for (const f of IDS[el]) {
    if (process.env.FOCUS && process.env.FOCUS !== f) continue; // one focus per process, to run them side by side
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
