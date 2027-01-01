// Headless smoke test for the 2026-12-20 Earth rework. Needs the dev server on :5173.
//   CHROME=/path/to/chrome-headless-shell LD_LIBRARY_PATH=... node .verify-earth.mjs [screenshot-dir]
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
// The sim steps in full; only screenshots draw, since a software GL frame costs far more than the sim does.
const step = (n, draw = false) => ev((n, draw) => {
  if (!draw) window.game.scene.render = () => { window.game.scene.isProcessing = false; };
  try { for (let i = 0; i < n; i++) { window.__t += 16; window.game.loop.step(window.__t); } } finally { delete window.game.scene.render; }
}, n, draw);
const sc = (fn, ...a) => ev((src, ...a) => { const sc = window.game.scene.getScene('ArenaScene'); return (new Function('sc', ...a.map((_, i) => 'a' + i), 'return (' + src + ')(sc,' + a.map((_, i) => 'a' + i).join(',') + ')'))(sc, ...a); }, fn.toString(), ...a);
const shot = async (name) => { if (SHOTS) { await step(1, true); await page.screenshot({ path: `${SHOTS}/${name}.png` }); } };
/** Give the player a set of Earth upgrades for this match (the save is not touched). */
const upgrades = (slots) => sc((sc, slots) => { const k = sc.kits.get('earth'); k.api.hasUpgrade = (o, s) => o === 'player' && slots.includes(s); }, slots);
const freezeNpc = () => sc((sc) => {
  sc.npc.doAI = () => { if (!sc.kits.get('earth').locksNpc()) sc.npc.body.setVelocity(0, 0); return null; };
  sc.npc.speed = 0; sc.npc.maxHp = 5000; sc.npc.hp = 5000;
});
const place = (px, py, nx, ny) => sc((sc, px, py, nx, ny) => { sc.player.setPosition(px, py); sc.player.body.reset(px, py); sc.npc.setPosition(nx, ny); sc.npc.body.reset(nx, ny); }, px, py, nx, ny);
/** Phaser recomputes the real pointer every frame, so the test pins the kit's aim instead. */
const aimAt = (x, y) => sc((sc, x, y) => {
  const k = sc.kits.get('earth');
  if (!k.__aimPatched) { const orig = k.aimPoint.bind(k); k.aimPoint = (o) => (o === 'player' && k.__aim ? k.__aim : orig(o)); k.__aimPatched = true; }
  k.__aim = { x, y };
}, x, y);

console.log('\n[1] player Earth vs a still Fire bot');
await startMatch('earth', 'fire');
await step(10);
await freezeNpc();
await place(300, 320, 600, 320);
await aimAt(600, 320);
await step(5);
const s0 = await sc((sc) => { const k = sc.kits.get('earth'); const s = k.sides.player; return { reg: !!k, av: !!k.avatars.player, hp: s.main.hp, max: s.main.max, abs: !!sc.player.earthShieldAbsorb }; });
check('kit registered, avatar, 75 HP plate, absorber on', s0.reg && s0.av && s0.hp === 75 && s0.max === 75 && s0.abs, JSON.stringify(s0));
await shot('01-shield');

// Directional block: from the front the plate takes it, from behind the body does.
await sc((sc) => { sc.player.maxHp = 5000; sc.player.hp = 5000; });
await sc((sc) => sc.player.takeDamage(20, { sourceX: sc.player.x + 100, sourceY: sc.player.y }));
const fr = await sc((sc) => ({ hp: sc.player.hp, sh: sc.kits.get('earth').sides.player.main.hp }));
check('front hit soaked by the plate', fr.hp === 5000 && fr.sh === 55, JSON.stringify(fr));
await sc((sc) => sc.player.takeDamage(20, { sourceX: sc.player.x - 100, sourceY: sc.player.y }));
const bk = await sc((sc) => ({ hp: sc.player.hp, sh: sc.kits.get('earth').sides.player.main.hp }));
check('back hit ignores the plate', bk.hp === 4980 && bk.sh === 55, JSON.stringify(bk));

// Break + regrow.
await sc((sc) => sc.player.takeDamage(80, { sourceX: sc.player.x + 100, sourceY: sc.player.y }));
await step(2);
const br = await sc((sc) => { const m = sc.kits.get('earth').sides.player.main; return { broken: m.broken, hp: sc.player.hp, bar: sc.kits.get('earth').getBarRatio('shield-strike') }; });
check('plate broke, overflow reached the body', br.broken && br.hp === 4955, JSON.stringify(br));
await step(62 * 4);
await shot('02-regrowing');
const mid = await sc((sc) => sc.kits.get('earth').getBarRatio('shield-strike'));
check('regrow bar about half way at 4s', mid > 0.4 && mid < 0.6, `${mid}`);
await step(62 * 4.2);
check('plate back after 8s', await sc((sc) => { const m = sc.kits.get('earth').sides.player.main; return !m.broken && m.hp === 75; }));

// Bash at full charge.
let hp = await sc((sc) => sc.npc.hp);
await place(480, 320, 600, 320);
await sc((sc) => { const k = sc.kits.get('earth'); k.sides.player.pendingCharge = 1; k.doBash('player', sc.npc.x, sc.npc.y); });
await step(20);
const bs = await sc((sc) => ({ hp: sc.npc.hp, stun: sc.npc.stunnedUntil > Date.now() || sc.npc.earthStunnedUntil > sc.time.now }));
check('full bash: 45 + stun', bs.hp <= hp - 45 && bs.stun, `${hp} -> ${JSON.stringify(bs)}`);

// Shield Strike.
await step(60);
await place(300, 320, 600, 320);
hp = await sc((sc) => sc.npc.hp);
await sc((sc) => sc.kits.get('earth').doStrike('player', sc.npc.x, sc.npc.y));
await step(3);
await shot('03-strike');
check('strike: plate in the air, main broken', await sc((sc) => { const k = sc.kits.get('earth'); return k.thrown.length === 1 && k.sides.player.main.broken; }));
await step(40);
const st = await sc((sc) => sc.npc.hp);
check('strike hit for 53 (full 75 plate)', hp - st === 53, `${hp} -> ${st}`);
// Strike smashes a shot: fire one at the player and throw into it.
await step(62 * 8.5);
await sc((sc) => { sc.npc.element.abilities[0].cast(sc.buildNpcContext(sc.player.x, sc.player.y)); });
await step(6);
const before = await sc((sc) => sc.projectiles.getChildren().filter((p) => p.active && !p.isFromPlayer).length);
await sc((sc) => sc.kits.get('earth').doStrike('player', sc.npc.x, sc.npc.y));
await step(25);
const after = await sc((sc) => sc.projectiles.getChildren().filter((p) => p.active && !p.isFromPlayer).length);
check('flying plate destroyed the incoming shot', before > 0 && after < before, `${before} -> ${after}`);

// Ouroboros.
await upgrades(['e']);
await step(62 * 9);
await sc((sc) => sc.kits.get('earth').doStrike('player', sc.npc.x, sc.npc.y));
await step(2);
const ou = await sc((sc) => { const m = sc.kits.get('earth').sides.player.main; return Math.round(m.regrowMs); });
check('Ouroboros: regrow 5333ms', ou === 5333, `${ou}`);
await step(62 * 6);

// Backup shield.
await upgrades(['click']);
await step(5);
const bkp = await sc((sc) => { const s = sc.kits.get('earth').sides.player; return { back: s.back.max, main: s.main.max, sprite: !!s.back.sprite }; });
check('Backup Shield: full main + 25 backup', bkp.back === 25 && bkp.main === 75 && bkp.sprite, JSON.stringify(bkp));
await sc((sc) => sc.player.takeDamage(20, { sourceX: sc.player.x - 100, sourceY: sc.player.y }));
check('backup soaks a rear hit', await sc((sc) => sc.kits.get('earth').sides.player.back.hp === 5));
await shot('04-backup');

// Rock Dance + launch stun.
await upgrades([]);
await sc((sc) => sc.kits.get('earth').doRocks('player'));
await step(10);
check('4 rocks orbit', await sc((sc) => sc.kits.get('earth').sides.player.rocks.length === 4));
await shot('05-rocks');
await sc((sc) => { const k = sc.kits.get('earth'); const s = k.sides.player; s.rocks[0].g.setPosition(sc.player.x + 52, sc.player.y); k.launchRock('player', 0, 0); });
hp = await sc((sc) => sc.npc.hp);
await step(40);
const lr = await sc((sc) => ({ hp: sc.npc.hp, stun: sc.npc.earthStunnedUntil > sc.time.now }));
check('launched rock: 40 + 3s stun', lr.hp <= hp - 40 && lr.stun, JSON.stringify(lr));

// Last Dance: knocked into the right wall and pinned.
await upgrades(['r']);
await sc((sc) => { const k = sc.kits.get('earth'); for (const r of k.sides.player.rocks) r.g.destroy(); k.sides.player.rocks = []; k.doRocks('player'); });
await place(700, 320, 820, 320);
await step(62 * 3.5);
await sc((sc) => { const k = sc.kits.get('earth'); const s = k.sides.player; s.rocks[0].g.setPosition(sc.player.x + 52, sc.player.y); k.launchRock('player', 0, 0); });
await step(30);
const pin = await sc((sc) => { const k = sc.kits.get('earth'); return { pinned: k.pins.has(sc.npc), x: Math.round(sc.npc.x), right: sc.physics.world.bounds.right, sharp: k.sides.player.rocks.every((r) => r.sharp) }; });
check('Last Dance: sharp rocks, knocked into the wall and pinned', pin.pinned && pin.sharp && pin.x > pin.right - 60, JSON.stringify(pin));
await shot('06-pinned');
await step(62 * 2);

// Bull Rush.
await upgrades([]);
await place(250, 320, 600, 320);
await aimAt(600, 320);
hp = await sc((sc) => sc.npc.hp);
await sc((sc) => { sc.player.resetCooldown('bull-rush'); sc.kits.get('earth').doRush('player', sc.npc.x, sc.npc.y); });
await step(8);
await shot('07-rush');
await step(50);
const ru = await sc((sc) => ({ hp: sc.npc.hp, rush: !!sc.kits.get('earth').sides.player.rush }));
check('Bull Rush: 38 and the rush ends on the hit', ru.hp <= hp - 38 && !ru.rush, JSON.stringify(ru));

// Dredge: carried to the right wall.
await upgrades(['f']);
await place(250, 320, 420, 320);
await aimAt(900, 320);
hp = await sc((sc) => sc.npc.hp);
await sc((sc) => { sc.fKey.isDown = true; sc.kits.get('earth').doRush('player', 900, 320); });
await step(24);
const dg = await sc((sc) => !!sc.kits.get('earth').sides.player.rush?.carried);
check('Dredge: scooped up', dg);
await shot('08-dredge');
await step(80);
await sc((sc) => { sc.fKey.isDown = false; });
const dd = await sc((sc) => ({ hp: sc.npc.hp, rush: !!sc.kits.get('earth').sides.player.rush }));
check('Dredge: dragged and slammed (≥40 total)', dd.hp <= hp - 40 && !dd.rush, `${hp} -> ${JSON.stringify(dd)}`);

// Titan + Salvage.
await upgrades(['q']);
await place(300, 320, 600, 320);
await sc((sc) => sc.kits.get('earth').doTitan('player'));
await step(30);
const ti = await sc((sc) => { const s = sc.kits.get('earth').sides.player; return { pil: s.piloting, act: !!s.titan?.active, inv: sc.player.isInvincible }; });
check('Titan: piloting, untouchable', ti.pil && ti.act && ti.inv, JSON.stringify(ti));
await shot('09-titan');
hp = await sc((sc) => sc.npc.hp);
await sc((sc) => sc.kits.get('earth').titanKey('player', 'smash', sc.npc.x, sc.npc.y));
await step(30);
check('Titan Smash lands', (await sc((sc) => sc.npc.hp)) <= hp - 22);
await sc((sc) => sc.kits.get('earth').titanKey('player', 'erupt', sc.npc.x, sc.npc.y));
await step(60);
const er = await sc((sc) => { const k = sc.kits.get('earth'); return { pil: k.sides.player.piloting, piles: k.piles.length, vis: !sc.player.forceInvisible }; });
check('Eruption: pilot back, 3 scrap piles clear of the landing', !er.pil && er.piles === 3 && er.vis, JSON.stringify(er));
await shot('10-scrap');
await sc((sc) => { const m = sc.kits.get('earth').sides.player.main; m.hp = 75; m.spiked = false; });
const pilesBefore = await sc((sc) => sc.kits.get('earth').piles.length);
await sc((sc) => { const k = sc.kits.get('earth'); const p = k.piles[0]; sc.player.setPosition(p.x, p.y); sc.player.body.reset(p.x, p.y); });
await step(3);
const sv = await sc((sc) => { const m = sc.kits.get('earth').sides.player.main; return { hp: m.hp, spiked: m.spiked, piles: sc.kits.get('earth').piles.length }; });
check('Salvage: +25 past max, spiked', sv.hp === 100 && sv.spiked && sv.piles === pilesBefore - 1, JSON.stringify(sv));
await shot('11-spiked');

// Mastery: Unbreakable + Tectonic Shift.
await sc((sc) => { const k = sc.kits.get('earth'); k.api.masteryOn = () => true; k.api.masteryBind = (s) => (s === 'shift' ? 'tectonic-shift' : null); });
await place(300, 320, 600, 320);
await aimAt(600, 320);
await step(3);
await sc((sc) => { sc.player.hp = 5000; sc.player.takeDamage(100, { sourceX: sc.player.x - 100, sourceY: sc.player.y }); });
const ub = await sc((sc) => ({ hp: sc.player.hp, imm: sc.player.knockbackImmune, un: sc.player.unstoppable }));
check('Unbreakable: 100 capped to 30, immovable, unstoppable', ub.hp === 4970 && ub.imm && ub.un, JSON.stringify(ub));
await sc((sc) => { sc.player.stunnedUntil = Date.now() + 5000; });
await step(2);
check('Unbreakable: stuns do not stick', await sc((sc) => sc.player.stunnedUntil <= Date.now()));
await sc((sc) => sc.kits.get('earth').toggleShift('player'));
await step(3);
const sp = await sc((sc) => { const s = sc.kits.get('earth').sides.player; return { split: s.split, l: s.left.hp, r: s.right.hp }; });
check('Tectonic Shift: two halves of the plate', sp.split && sp.l === 50 && sp.r === 50, JSON.stringify(sp)); // the spiked 100 plate
await place(300, 320, 360, 320);
await aimAt(360, 320);
hp = await sc((sc) => sc.npc.hp);
// Held Click: the input handler reads the real button, so the test holds it through the pointer.
await sc((sc) => { const p = sc.input.activePointer; sc.__ld = p.leftButtonDown; p.leftButtonDown = () => true; });
await step(40);
await sc((sc) => { sc.input.activePointer.leftButtonDown = sc.__ld; });
await shot('12-split');
check('flurry strikes', (await sc((sc) => sc.npc.hp)) < hp - 20);
await sc((sc) => sc.player.takeDamage(20, { sourceX: sc.player.x + 100, sourceY: sc.player.y }));
check('split leaves the front open', await sc((sc) => sc.player.hp === 4950));
await place(300, 320, 600, 320);
await aimAt(600, 320);
await sc((sc) => sc.kits.get('earth').doStrike('player', 600, 320));
await step(2);
check('E while split throws both halves', await sc((sc) => sc.kits.get('earth').thrown.length === 2));
await step(62 * 1.5);
await sc((sc) => sc.kits.get('earth').toggleShift('player'));
await step(2);
check('rejoined', await sc((sc) => !sc.kits.get('earth').sides.player.split));

console.log('\n[2] bot Earth vs player Fire — 25s of AI');
await startMatch('fire', 'earth');
await sc((sc) => { sc.player.maxHp = 5000; sc.player.hp = 5000; sc.npc.ultCharge = 9999; });
for (let i = 0; i < 10; i++) await step(62 * 2.5);
const bot = await sc((sc) => ({ hp: sc.player.hp, rocks: sc.kits.get('earth').sides.npc.rocks.length }));
check('bot casts (player took damage)', bot.hp < 5000, JSON.stringify(bot));
await shot('13-bot');

console.log(`\n${results.filter((r) => r.ok).length}/${results.length} passed, ${errors.length} page errors`);
await browser.close();
process.exit(results.every((r) => r.ok) && errors.length === 0 ? 0 : 1);
