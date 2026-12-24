// Headless check of the focuses (src/data/Focuses.ts). Needs the dev server on :5173.
//   CHROME=/path/to/chrome-headless-shell LD_LIBRARY_PATH=... node .verify-focuses.mjs [element,element] [screenshot-dir]
// Bot fights are off by default: PART=bot runs only those, PART=all runs both. Use them for a focus that
// changes how the bot plays. Elements are independent, so run them as separate
// processes to go faster (three at a time at most).
import { readdirSync } from 'node:fs';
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
  async soul() {
    await begin('soul', 'soul-horde');
    const h = await sc((sc) => { const k = sc.soulKit; for (let i = 0; i < 6; i++) k.corpseQueue.player.push({ maxHp: 40 }); for (let i = 0; i < 6; i++) k.doArise('player'); return [k.huskCount('player'), k.amalgams[0].husk.maxHp, k.graveMs('player'), k.lanternDamage('player')]; });
    await step(3); const hm = await sc((sc) => sc.player.soulTankIncomingMult);
    check('five frail bodies, 35% shield', h.join() === '5,30,3000,4.8' && Math.abs(hm - 0.65) < 0.001, [h, hm]); await shot('soul-horde-crew');
    await begin('soul', 'soul-reaper');
    const b0 = await hp(); await sc((sc) => { sc.npc.setPosition(860, 320); sc.soulKit.fireBeam('player', 860, 320, 1); });
    check('beam reaches 560 for 31', b0 - await hp() === 31, b0 - await hp());
    check('half the charge time', await sc((sc) => { const k = sc.soulKit; k.beamCharge.player = { startedAt: 0, tx: 0, ty: 0 }; const f = k.beamChargeFrac('player', 300); k.beamCharge.player = null; return f; }) === 0.5);
    await step(2); await shot('soul-reaper-beam');
    await begin('soul', 'soul-champion');
    const c = await sc((sc) => { const k = sc.soulKit; for (let i = 0; i < 3; i++) k.corpseQueue.player.push({ maxHp: 40 }); for (let i = 0; i < 3; i++) k.doArise('player'); return [k.huskCount('player'), k.amalgams[0].husk.maxHp, k.amalgams[0].baseBiteDamage]; });
    await step(3); const cm = await sc((sc) => sc.player.soulTankIncomingMult);
    check('two big bodies, 40% shield', c.join() === '2,72,13' && Math.abs(cm - 0.6) < 0.001, [c, cm]); await shot('soul-champion-crew');
  },
  async hunt() {
    await begin('hunt', 'hunt-feral');
    const f0 = await hp(); await cast('hunt-crossbow'); await step(35);
    check('bolt 20 of 30', f0 - await hp() === 20, f0 - await hp());
    const cl = await sc((sc) => { const k = sc.huntKit, s = k.sides.player, now = sc.time.now; const due = s.nextBeastAt - now; k.enterBeast('player', false); const lasts = s.beastUntil - now; k.leaveBeast('player'); const back = s.nextBeastAt - now; k.enterBeast('player', false); return [due, lasts, back]; });
    check('beast clock 15/18/32', cl[0] <= 15000 && cl[0] > 12000 && cl[1] === 18000 && cl[2] === 32000, cl); await step(5); await shot('hunt-feral-beast');
    await begin('hunt', 'hunt-deadeye');
    const d0 = await hp(); for (let i = 0; i < 6; i++) { await cast('hunt-crossbow'); await step(25); }
    const st = await sc((sc) => sc.huntKit.stuckCount(sc.npc)); check('six bolts at 36, five stay in', st === 5 && d0 - await hp() === 216, [st, d0 - await hp()]); await shot('hunt-deadeye-bolts');
    const r0 = await hp(); await sc((sc) => { sc.huntKit.enterBeast('player', false); sc.player.setPosition(540, 320); }); await cast('hunt-slash');
    check('ripped bolt 24', r0 - await hp() === 24, r0 - await hp());
    await begin('hunt', 'hunt-sapper');
    const s0 = await hp(); await sc((sc) => { sc.npc.setPosition(445, 480); }); await cast('hunt-grenade', 600, 320); await step(40); await shot('hunt-sapper-grenade'); await step(70);
    check('short fuse, 160px away', s0 - await hp() === 35, s0 - await hp());
    check('three charges', await sc((sc) => sc.huntKit.getBlastCharges('player')) === 3);
  },
  async sand() {
    await begin('sand', 'sand-epoch');
    const e = await sc((sc) => { const k = sc.kits.get('sand'); for (let i = 0; i < 6; i++) k.spawnBubble('player', 250 + i * 90, 320, 'blue'); const h = sc.npc.hp; k.weaponHurt('player', sc.npc, 20, 0, 0); return [k.bubbles.length, k.bubbles[0].r, h - sc.npc.hp, k.bubbleSpeed(sc.npc)]; });
    check('five wide bubbles, soft weapon, deep slow', e[0] === 5 && e[1] === 125 && e[2] === 14 && e[3] === 0.125, e);
    await sc((sc) => { const k = sc.kits.get('sand'); k.flipBubble(k.bubbles[0]); }); await step(40); await shot('sand-epoch-bubbles');
    await begin('sand', 'sand-decay');
    const a0 = await hp(); await sc((sc) => { sc.npc.setPosition(450, 320); }); await cast('time-anomaly', 450, 320); await step(20);
    const x = await sc((sc) => { const k = sc.kits.get('sand'), t = k.toxins.get(sc.npc); k.side('player').fChargeStart = k.now - 1200; const c = k.chargeOf('player'); k.side('player').fChargeStart = null; return [t?.left ?? 0, c]; });
    check('arc poisons, cusp at 1.2s', x[0] > 2000 && x[0] <= 3000 && x[1] === 1, x); await step(55);
    check('arc 12, first tick 4', a0 - await hp() === 16, a0 - await hp()); await shot('sand-decay-toxin');
    await begin('sand', 'sand-standstill');
    const s0 = await hp(); await sc((sc) => { sc.kits.get('sand').spawnBubble('player', 600, 320, 'blue'); }); await cast('time-full-stop');
    await sc((sc) => { const k = sc.kits.get('sand'); k.hurt('player', sc.npc, 20, 0, 0); }); await step(20); await shot('sand-standstill-stop');
    await sc((sc) => { const k = sc.kits.get('sand'); k.stop.until = k.now; }); await step(2);
    check('held 20 lands 25, bubble 28', s0 - await hp() === 53, s0 - await hp());
  },
  async gravity() {
    await begin('gravity', 'gravity-starfall');
    const g0 = await hp(); await cast('grav-meteor'); await step(50); await shot('gravity-starfall-meteor'); const mid = g0 - await hp(); await step(52);
    check('32 after 1.5s', mid === 0 && g0 - await hp() === 32, [mid, g0 - await hp()]);
    check('ten shards', await sc((sc) => { const k = sc.kits.get('gravity'); k.doMeteor('player', 300, 150); const m = k.meteors[k.meteors.length - 1]; const n = k.meteors.length; k.shatter(m, 300, 150); return k.meteors.length - n; }) === 10);
    await begin('gravity', 'gravity-crush');
    const c0 = await hp(); await sc((sc) => { const k = sc.kits.get('gravity'); k.startFlight(sc.npc, 'player', 0, false, 'slam'); }); await step(60); const slam = c0 - await hp();
    await sc((sc) => { const k = sc.kits.get('gravity'); sc.npc.setPosition(600, 320); k.setFloating(sc.npc, 'player'); k.startFlight(sc.npc, 'player', 0, false, 'float'); }); await step(70); await shot('gravity-crush-wall');
    check('slam 38, thrown floater 8 once', slam === 38 && c0 - await hp() === 46, [slam, c0 - await hp()]);
    await begin('gravity', 'gravity-ace');
    const j = await sc((sc) => { const k = sc.kits.get('gravity'); k.doUnbound('player'); return [k.side('player').jet.until - k.now, k.jetArms('player'), k.pierceDmg('player')]; });
    check('12s jet, armed, soft claws', j.join() === '12000,1.25,8.25', j); await step(60); await shot('gravity-ace-jet');
  },
  async creation() {
    await begin('creation', 'creation-rocketeer');
    const r = await sc((sc) => { const k = sc.kits.get('creation'); k.side('player').nodes = new Set(); k.fireRockets('player', 600, 320, 1); return [k.rocketMaxTier('player'), k.rockets[0].dmg, k.craftMult('player')]; });
    check('seven rockets of 11, weak crafts', r[0] === 7 && Math.abs(r[1] - 11.2) < 0.01 && r[2] === 0.65, r);
    await sc((sc) => { sc.kits.get('creation').fireRockets('player', 600, 320, 7); }); await step(8); await shot('creation-rocketeer-fan');
    await begin('creation', 'creation-workshop');
    await sc((sc) => { const k = sc.kits.get('creation'); k.side('player').nodes = new Set(); k.side('player').inv = []; }); await cast('crt-scavenge'); await step(130);
    const w = await sc((sc) => { const k = sc.kits.get('creation'); const n = k.side('player').inv.length; k.doEnhance('player'); return [n, k.side('player').armorMax, k.craftMult('player'), k.botLife('player')]; });
    check('three finds, 30 cog, strong crafts', w.join() === '3,30,1.25,1.5', w); await sc((sc) => { sc.kits.get('creation').useItem('player', 'sawBot', 600, 320); }); await step(20); await shot('creation-workshop-bot');
    await begin('creation', 'creation-ironclad');
    const i = await sc((sc) => { const k = sc.kits.get('creation'); k.side('player').nodes = new Set(); k.doEnhance('player'); const a = k.side('player').armorMax; const n = k.lobs.length; k.fireBarrage('player'); return [a, k.lobs.length - n, sc.focusKit.speedMult('player')]; });
    check('85 cog, six rockets, slow', i.join() === '85,6,0.88', i); await step(45); await shot('creation-ironclad-armor');
  },
  async magnet() {
    await begin('magnet', 'magnet-mint');
    const m0 = await hp(); const m = await sc((sc) => { const k = sc.magnetKit; for (let i = 0; i < 14; i++) k.doCoin('player', 600, 320); return [k.coins.length, k.nailDamage('player'), k.ripDamage('player')]; });
    await step(30); await shot('magnet-mint-coins'); await sc((sc) => { const c = sc.magnetKit.coins[0]; sc.npc.setPosition(420, c.y - c.z); sc.magnetKit.doRepulse('player', 600, 320); }); await step(60);
    check('twelve coins of 8, soft nails', m.join() === '12,6,9' && m0 - await hp() === 96, [m, m0 - await hp()]);
    await begin('magnet', 'magnet-pincushion');
    const p0 = await hp(); await sc((sc) => sc.magnetKit.doNail('player', 600, 320)); await step(30); await shot('magnet-pincushion-nail'); const p1 = await hp(); await sc((sc) => sc.magnetKit.doRecall('player'));
    const storm = await sc((sc) => sc.magnetKit.up('player', 'r')); check('nail 10, rip 21', storm ? p1 - await hp() >= 21 : p0 - p1 === 10 && p1 - await hp() === 21, [storm, p0 - p1, p1 - await hp()]);
    await begin('magnet', 'magnet-colossus');
    const c = await sc((sc) => { const k = sc.magnetKit; k.doMecha('player'); const g = k.sides.player.gatherUntil - sc.time.now; const h = sc.npc.hp; k.hit('player', sc.npc, 20); return [g, h - sc.npc.hp]; });
    await step(290); const up = await sc((sc) => { const k = sc.magnetKit, s = k.sides.player; if (!s.mech) return null; const u = s.mech.until; k.coreHit('player', 10); const h = sc.npc.hp; s.mech.api.hit(sc.npc, 20); return [u - s.mech.until, h - sc.npc.hp]; });
    check('mech after 4.5s, half core drain, full mech hits', c.join() === '4500,14' && up?.join() === '250,20', [c, up]); await step(20); await shot('magnet-colossus-mech');
  },
  async metal() {
    await begin('metal', 'metal-wrecker');
    const w0 = await hp(); await sc((sc) => { sc.npc.setPosition(360, 320); sc.metalKit.doMetalSlash(600, 320, 'player'); }); const sl = w0 - await hp();
    await sc((sc) => { sc.metalKit.doMetalFlailCraft('player'); sc.metalKit.triggerFlailSwing('player'); }); await step(40); await shot('metal-wrecker-flail'); await step(220);
    const spin = await sc((sc) => sc.metalKit.playerFlail?.swinging); await step(500);
    check('slash 16, still swinging at 4s, still there at 12s', sl === 16 && spin === true && await sc((sc) => !!sc.metalKit.playerFlail), [sl, spin]);
    await begin('metal', 'metal-bloodletter');
    const b0 = await hp(); await sc((sc) => { sc.npc.setPosition(360, 320); sc.metalKit.doMetalSlash(600, 320, 'player'); }); await step(200); await shot('metal-bloodletter-puddle'); await step(200);
    const b = await sc((sc) => { const p = sc.metalKit.metalBloodPuddles[0]; return p && [p.radius, p.blood]; }); const bl = b0 - await hp() - 25;
    check('slash bleeds 5 a second for 6s, big puddles', bl >= 25 && bl <= 30 && b?.[0] >= 40 && b[1] > 25, [bl, b]);
    await begin('metal', 'metal-ironblood');
    const i = await sc((sc) => { const k = sc.metalKit; k.blood.player = 50; k.doMetalClotArmor('player'); const a = sc.player.shieldHp; const n = k.metalShardProjectiles.length; sc.player.damageAbsorber(18); return [a, k.metalShardProjectiles.length - n, sc.focusKit.speedMult('player')]; });
    check('50 blood is 100 shield, bursts at 18', i.join() === '100,5,0.9', i); await step(4); await shot('metal-ironblood-armor');
  },
  async plasma() {
    await begin('plasma', 'plasma-livewire');
    const l0 = await hp(); await sc((sc) => { sc.npc.setPosition(650, 320); sc.plasmaKit.doPlasmaBurst(600, 320, 'player'); }); await step(3); await shot('plasma-livewire-burst'); await step(60); const hit = l0 - await hp();
    const me = await sc((sc) => { const h = sc.player.hp; sc.plasmaKit.doPlasmaClickBlast(600, 100, 'player'); return h - sc.player.hp; });
    check('five strikes of 4 from 50px, free misses', hit === 20 && me === 0, [hit, me]);
    await begin('plasma', 'plasma-faultline');
    const f0 = await hp(); await sc((sc) => sc.plasmaKit.doPlasmaUnstableArena(600, 320, 'player')); await step(70); await shot('plasma-faultline-arena'); const mid = f0 - await hp(); await step(62);
    const self = await sc((sc) => { const h = sc.player.hp; sc.plasmaKit.doPlasmaArenaExplode({ x: 300, y: 320, radius: 80, owner: 'player' }); return h - sc.player.hp; });
    check('80 after 2s, 30 to yourself', mid === 0 && f0 - await hp() === 80 && self === 30, [mid, f0 - await hp(), self]);
    await begin('plasma', 'plasma-entropy');
    const e = await sc((sc) => { const k = sc.plasmaKit; const up = k.arena.hasUpgrade('f'); k.doPlasmaChaosBlades('player'); const b = k.plasmaBlades; const r = [b.length - (up ? 3 : 0), b[0].expiresAt - sc.time.now]; k.doPlasmaPureChaos('player'); k.plasmaSeekers.length = 0; return r; });
    await step(25); await shot('plasma-entropy-blades'); await step(196); const v = await sc((sc) => sc.plasmaKit.plasmaPureChaos[0].volleyAccum);
    check('five blades for 11s, volley at 3.5s', e.join() === '5,11000' && v < 200, [e, v]);
  },
  async gunpowder() {
    const K = (fn, ...a) => sc(`(sc, ...a) => { const k = sc.kits.get('gunpowder'); return (${fn})(sc, k, ...a); }`, ...a);
    await begin('gunpowder', 'gunpowder-fusilier');
    const f0 = await hp(); const f = await K((sc, k) => { k.doClick('player', 600, 320); const r = k.side('player').reloadUntil - sc.time.now; for (let i = 0; i < 3; i++) k.doR('player', 600, 100); return [r, k.mortarCount('player'), k.thrustDmg('player')]; }); await step(4); await shot('gunpowder-fusilier-shot'); await step(30);
    check('36 ball, 3.2s reload, one mortar', f.join() === '3200,1,7' && f0 - await hp() === 36, [f, f0 - await hp()]);
    await begin('gunpowder', 'gunpowder-bombardier');
    const b = await K((sc, k) => { for (let i = 0; i < 7; i++) { sc.player.setPosition(200 + i * 40, 420); k.doR('player', 600, 320); } return [k.mortarCount('player'), k.shotDmg('player')]; }); await step(70); await shot('gunpowder-bombardier-battery');
    const nx = await K((sc, k) => Math.round(k.mortars[0].nextAt - k.mortars[0].firedAt)); check('five mortars on a 6.5s cycle', b.join() === '5,20' && nx > 6450 && nx <= 6500, [b, nx]);
    await begin('gunpowder', 'gunpowder-grenadier');
    const g0 = await hp(); const g = await K((sc, k) => { sc.npc.setPosition(360, 320); k.powder(sc.npc, 'player'); k.side('player').reloadUntil = sc.time.now + 3000; k.doClick('player', 600, 320); return [k.powders.get(sc.npc).until - sc.time.now, k.reloadMs('player')]; }); await step(2); await shot('gunpowder-grenadier-burst'); await step(6);
    check('thrust 18 sets off a 24 burst, 9s powder', g.join() === '9000,7000' && g0 - await hp() === 42, [g, g0 - await hp()]);
  },
  async echo() {
    await begin('echo', 'echo-resonance');
    const r = await sc((sc) => { const k = sc.echoKit; k.doEcholocation(600, 320, 'player'); return [k.echoProjs[0].vx, k.shoutDamage('player', 0), k.shoutDamage('player', 5), k.guessDamage('player', true)]; }); await step(12); await shot('echo-resonance-shout');
    const h0 = await hp(); await sc((sc) => { const k = sc.echoKit; k.echoProjs.length = 0; sc.npc.setPosition(800, 320); k.doEcholocation(800, 320, 'player'); k.echoProjs[0].bounceCount = 2; }); await step(70);
    check('12 + 8 a wall, fast', Math.round(r[0]) === 572 && r.slice(1).join() === '12,52,18' && h0 - await hp() === 28, [r, h0 - await hp()]);
    await begin('echo', 'echo-oracle');
    const o0 = await hp(); await sc((sc) => sc.echoKit.doGuess(645, 320, 'player')); await step(6); check('38 from 45px off', o0 - await hp() === 38, o0 - await hp()); await shot('echo-oracle-guess');
    await begin('echo', 'echo-vampire');
    const v0 = await hp(); await sc((sc) => { sc.player.hp = 1000; sc.echoKit.doBatForm(600, 320, 'player'); }); await step(100); await shot('echo-vampire-latch'); await step(170);
    const v = await sc((sc) => [sc.player.hp - 1000, sc.echoKit.isPlayerBatAttaching()]); const bit = v0 - await hp(); check('bites of 5, healed as much, let go after 4s', bit >= 30 && bit % 5 === 0 && v[0] === bit && v[1] === false, [bit, v]);
  },
  async rubber() {
    await begin('rubber', 'rubber-heavyweight');
    const h0 = await hp(); const h = await sc((sc) => { const k = sc.rubberKit; sc.npc.setPosition(460, 320); k.startStretchPunch('player', 100, 320, 1); return [k.punchDamage('player', 0), k.punchReach('player'), k.slingDamage('player', 0), sc.player.focusCooldown('rubberage')]; });
    await step(8); await shot('rubber-heavyweight-punch'); await step(20); check('48 from 160px, 4 unwound, sling 20', h.join() === '4,169,20,1.4' && h0 - await hp() === 48, [h, h0 - await hp()]);
    await begin('rubber', 'rubber-slingshot');
    const s0 = await hp(); const s = await sc((sc) => { const k = sc.rubberKit; sc.npc.setPosition(450, 320); k.doRubberSlingShotStart(0, 'player'); sc.player.setPosition(180, 320); k.releaseSling(600, 320, sc.time.now); return [Math.round(k.slingSpeed / (400 + 460 * 120 / 130) * 100), k.slingBouncesLeft - (k.arena.hasUpgrade('e') ? 3 : 0), Math.round(k.punchDamage('player', 1))]; });
    await step(14); await shot('rubber-slingshot-launch'); await step(10); const first = s0 - await hp(); const rep = await sc((sc) => { const k = sc.rubberKit, h = sc.npc.hp; k.slingHitThisFlight.clear(); sc.npc.setPosition(sc.player.x, sc.player.y); k.checkSlingContact('player', sc.time.now); return h - sc.npc.hp; });
    check('125% launch, two bounces, 40 then 20', s.join() === '125,2,23' && first === 40 && rep === 20, [s, first, rep]);
    await begin('rubber', 'rubber-ballpit');
    const b = await sc((sc) => { const k = sc.rubberKit, up = k.arena.hasUpgrade('q'); k.doRubberage('player'); return [k.rubberageBalls.length - (up ? 25 : 15), k.rubberageEnd - sc.time.now - (up ? 14000 : 10000), Math.round(k.punchDamage('player', 1) * 10)]; }); await step(50); await shot('rubber-ballpit-balls');
    check('nine more balls, 3s more', b.join() === '9,3000,245', b);
  },
  async magic() {
    await begin('magic', 'magic-abacus');
    const a0 = await hp(); const n = await sc((sc) => { const k = sc.mathKit; for (let i = 0; i < 9; i++) k.solve('player'); return k.sides.player.pillars; }); await step(4); await shot('magic-abacus-ring');
    await sc((sc) => { const s = sc.mathKit.sides.player; s.aimX = 480; s.aimY = 320; s.hasAim = true; sc.npc.setPosition(480, 320); sc.mathKit.doCrunch('player', 480, 320); }); await step(60);
    check('seven pillars of 16', n === 7 && a0 - await hp() === 112, [n, a0 - await hp()]);
    await begin('magic', 'magic-integral');
    const i = await sc((sc) => { const k = sc.mathKit, b = k.api.bounds; k.doIntegrate('player'); k.doRate('player'); const d = (k.rungY('player', 2, b.centerX) - b.centerY) / (b.height / 2) / 0.86; return [k.sides.player.rateUntil - sc.time.now, Math.round(d * 100)]; }); await step(60); await shot('magic-integral-burn');
    const i0 = await hp(); await sc((sc) => { sc.npc.setPosition(480, 560); }); await step(34); check('burns 5.5s, sinks half as far', i.join() === '5500,8' && i0 - await hp() >= 12, [i, i0 - await hp()]);
    await begin('magic', 'magic-demolition');
    const d = await sc((sc) => { const k = sc.mathKit; k.doDerive('player'); return [k.bombs.length, Math.round(k.bombs[0].r / 87 * 100), k.rateMs('player')]; }); await step(30); await shot('magic-demolition-fuses'); await step(26);
    const small = await sc((sc) => sc.mathKit.bombs.filter((b) => !b.big).length); check('nine wide bombs, five bomblets each', d[0] === 9 && d[1] >= 120 && d[2] === 2200 && small >= 40, [d, small]);
  },
  async technology() {
    await begin('technology', 'technology-streak');
    const s = await sc((sc) => { const k = sc.techKit; k.bumpCruncher('player', true); k.bumpCruncher('player', true); const up = k.cruncherDmg.player; k.bumpCruncher('player', false); k.doTechAdsCast('player'); k.doTechCruncherFire('player', 600, 320); return [up, k.cruncherDmg.player, k.ads.length, Math.round(k.crunchers[0].vx)]; }); await step(6); await shot('technology-streak-shot');
    check('10% a hit, seven popups, fast', s.join() === '20,0,7,525', s);
    await begin('technology', 'technology-adware');
    const a = await sc((sc) => { const k = sc.techKit; k.doTechAdsCast('player'); const r = [k.ads.length, k.ads[0].expiresAt - sc.time.now]; k.infect(sc.npc, 'player', sc.time.now); return [...r, k.bugs.filter((b) => b.kind === 'virus').length]; }); await step(4); await shot('technology-adware-popups'); check('eighteen for 5s, three critters', a.join() === '18,5000,3', a);
    await begin('technology', 'technology-superuser');
    const r = await sc((sc) => { const k = sc.techKit; k.doTechAdminCast('player'); k.admin.player.abuse = 100; const can = !!k.adminPrice('player', 'kill'); k.useAdminCommand('player', 'jail'); return [can, k.admin.player.abuse, k.jails[0].expiresAt - sc.time.now]; }); await step(10); await shot('technology-superuser-console'); check('still open past 100, 4.5s cell', r.join() === 'true,120,4500', r);
  },
  async silence() {
    const F = (fn) => sc(`(sc) => { const k = sc.kits.get('silence'); return (${fn})(sc, k); }`);
    await begin('silence', 'silence-stalker');
    const s = await F((sc, k) => { k.doCreep('player'); const c = k.side('player').creepUntil - sc.time.now; sc.npc.setPosition(330, 320); k.doScare('player', 330, 320); const f = k.fearOf(sc.npc); k.side('player').scare = null; k.side('player').primedUntil = 0; k.doScare('player', 330, 320); return [c, Math.round(f), k.side('player').scare.fireAt - sc.time.now]; }); await step(4); await shot('silence-stalker-uncloak'); check('5s hidden, 70 fear at 30px, slow in the open', s[0] === 5000 && s[1] >= 68 && s[1] <= 74 && s[2] === 900, s);
    await begin('silence', 'silence-warden');
    const w0 = await hp(); await F((sc, k) => k.doCage('player', 600, 320)); await step(125); await shot('silence-warden-cage'); const w = await F((sc, k) => [Math.round(k.fearOf(sc.npc)), k.side('player').cage.ms, k.side('player').cage.r0]); check('28 fear in 2s, 7s cage', w[0] >= 26 && w[0] <= 30 && w[1] === 7000 && w[2] === 160, w);
    await begin('silence', 'silence-nightshift');
    const n = await F((sc, k) => { k.doHaunt('player'); const room = k.side('player').haunt; const h = sc.npc.hp; k.hauntHurt(room, 10, 0); k.panic('player', sc.npc); return [room.until - room.start, h - sc.npc.hp, k.victims.get(sc.npc).panicUntil - sc.time.now]; }); await step(120); await shot('silence-nightshift-haunt'); check('22s, 14 for 10, 4s panic', n.join() === '22000,14,4000', n);
  },
  async subterfuge() {
    await begin('subterfuge', 'subterfuge-cutthroat');
    const c0 = await hp(); await sc((sc) => { const k = sc.subterfugeKit; k._throwDagger('player', 700, 320, 'red'); }); await step(30); const thrown = c0 - await hp(); await sc((sc) => sc.subterfugeKit._recallDaggers('player')); await step(8); await shot('subterfuge-cutthroat-recall'); await step(30);
    const c = await sc((sc) => { const k = sc.subterfugeKit; return [k._daggerMax('player'), k._bulletsMax('player'), k._daggerGap('player')]; }); check('four daggers, 8 out and 24 back', c.join() === '4,25,280' && thrown === 8 && c0 - await hp() === 32, [c, thrown, c0 - await hp()]);
    await begin('subterfuge', 'subterfuge-triggerman');
    const t = await sc((sc) => { const k = sc.subterfugeKit; k.bullets = 0; const m = k._reload('player'); k._doBribe('player', 600, 320, sc.time.now); return [m, k._bulletsMax('player'), k.npcBribedUntil - sc.time.now, k._returnDmg('player')]; });
    const shots = await sc((sc) => { const k = sc.subterfugeKit; k.bullets = 80; k._fireSprayShot('player', 600, 320); return k.bullets; }); await step(1); await shot('subterfuge-triggerman-spray'); check('40 a reload, 80 held, 5s bribe', t.join() === '40,80,5000,11' && shots === 79, [t, shots]);
    await begin('subterfuge', 'subterfuge-kingpin');
    const k = await sc((sc) => { const k = sc.subterfugeKit; for (let i = 0; i < 6; i++) { k.money = 3; k._tryHire('player', 'thug', 600, 320); } k.money = 0; k.moneyAccumMs = 0; k._tickMoney('player', 4000); return [k._crewOf('player').length, k.lackeys[0].loyaltyMaxMs, k.money]; }); await step(12); await shot('subterfuge-kingpin-crew'); check('four thugs for 60s, money every 4s', k.join() === '4,60000,1', k);
  },
};
const IDS = { fire: ['burn', 'destruction', 'rush'], water: ['splash', 'riptide', 'lance'], life: ['grove', 'bloom', 'bramble'], air: ['phantom', 'flurry', 'cyclone'], earth: ['bulwark', 'rockslide', 'stampede'],
  oil: ['swarm', 'wildfire'], shadow: ['trapper', 'haunting', 'blacklight'], ice: ['fracture', 'summit', 'permafrost'], growth: ['epidemic', 'thicket', 'colony'], crystal: ['ricochet', 'mirage'],
  soul: ['horde', 'reaper', 'champion'], hunt: ['feral', 'deadeye', 'sapper'], sand: ['epoch', 'decay', 'standstill'], gravity: ['starfall', 'crush', 'ace'], creation: ['rocketeer', 'workshop', 'ironclad'],
  magnet: ['mint', 'pincushion', 'colossus'], metal: ['wrecker', 'bloodletter', 'ironblood'], plasma: ['livewire', 'faultline', 'entropy'],
  gunpowder: ['fusilier', 'bombardier', 'grenadier'], echo: ['resonance', 'oracle', 'vampire'],
  rubber: ['heavyweight', 'slingshot', 'ballpit'], magic: ['abacus', 'integral', 'demolition'], technology: ['streak', 'adware', 'superuser'],
  silence: ['stalker', 'warden', 'nightshift'], subterfuge: ['cutthroat', 'triggerman', 'kingpin'] };
// Later elements keep their checks in .verify-focuses/<set>.mjs. `kit(id, fn, ...args)` runs fn(sc, kit, ...args) on a registered kit.
const kit = (id, fn, ...a) => sc(`(sc, ...a) => (${fn})(sc, sc.kits.get('${id}'), ...a)`, ...a);
const helpers = { start, step, sc, kit, shot, hp, cast, begin, check, hits, still, ev, sleep };
for (const f of readdirSync('.verify-focuses')) Object.assign(T, (await import(`./.verify-focuses/${f}`)).default(helpers));
const focusIds = await ev(async () => (await import('/src/data/Focuses.ts')).FOCUSES.map((f) => [f.elementId, f.id, !!f.playerOnly]));
for (const el of ONLY) {
  if (process.env.PART !== 'bot') await T[el]();
  if (!process.env.PART) continue;
  // The same three on a bot at the top difficulty, left to fight a player who only stands there.
  for (const f of IDS[el] ?? focusIds.filter(([e, , mine]) => e === el && !mine).map(([, id]) => id.slice(el.length + 1))) {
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
