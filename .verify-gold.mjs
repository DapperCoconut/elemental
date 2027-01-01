// Headless test for Gold (element id `fortune`). Needs the dev server, and Chrome on :9222 or a local shell in CHROME.
//   node .verify-gold.mjs <base|bot|mirror|pass|passfight|passbot|passlook> [screenshot-dir]   — parts share nothing: run them side by side.
import puppeteer from 'puppeteer-core';
const URL = process.env.URL ?? 'http://localhost:5173';
const part = process.argv[2] ?? 'base';
const SHOTS = process.argv[3] ?? null;
const defaultViewport = { width: 1280, height: 800 };
const browser = process.env.CHROME
  ? await puppeteer.launch({ executablePath: process.env.CHROME, defaultViewport, args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'] })
  : await puppeteer.connect({ browserURL: 'http://127.0.0.1:9222', defaultViewport });
const page = await browser.newPage();
const errors = [];
page.on('pageerror', (e) => { errors.push(e.message); console.log('PAGE EXC', e.message, '\n', (e.stack || '').split('\n').slice(0, 8).join('\n')); });
page.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) { errors.push(m.text()); console.log('CONSOLE', m.text().slice(0, 300)); } });
const client = await page.target().createCDPSession();
await client.send('Emulation.setFocusEmulationEnabled', { enabled: true });
try { await client.send('Page.setWebLifecycleState', { state: 'active' }); } catch {}
await page.bringToFront();
await page.goto(URL, { waitUntil: 'load', timeout: 60000 });
await page.waitForFunction(() => window.game && window.game.loop.frame > 5, { timeout: 60000 });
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
  await sleep(1500);
  await ev(() => { window.game.loop.sleep(); window.__t = performance.now(); });
}
// Only the last frame of a run is drawn: the software renderer is what takes the time.
const step = (n) => ev((n) => { const sm = window.game.scene; sm.render = () => { sm.isProcessing = false; }; for (let i = 0; i < n; i++) { if (i === n - 1) delete sm.render; window.__t += 16; window.game.loop.step(window.__t); } }, n);
const sc = (fn, ...a) => ev((src, ...a) => { const sc = window.game.scene.getScene('ArenaScene'); return (new Function('sc', ...a.map((_, i) => 'a' + i), 'return (' + src + ')(sc,' + a.map((_, i) => 'a' + i).join(',') + ')'))(sc, ...a); }, fn.toString(), ...a);
const shot = async (name) => { if (SHOTS) { await step(1); await page.screenshot({ path: `${SHOTS}/${name}.png` }); } };
const still = () => sc((sc) => { sc.npc.doAI = () => { sc.npc.body.setVelocity(0, 0); return null; }; sc.npc.speed = 0; sc.npc.maxHp = 5000; sc.npc.hp = 5000; });

if (part === 'base') {
console.log('\n[1] the tycoon');
await startMatch('fortune', 'fire');
await step(10);
await still();
// The harness has no real cursor; the kit's own input is switched off and its methods called directly.
await sc((sc) => { sc.fortuneKit.handleInput = () => {}; sc.npc.setPosition(620, 380); sc.player.setPosition(300, 380); });
check('kit + avatar', await sc((sc) => !!sc.fortuneKit && !!sc.fortuneKit.playerAvatar));
// A piece takes about 7s from the start of the match to reach the refiner.
await step(62 * 10);
const g1 = await sc((sc) => sc.fortuneKit.sides.player.gold);
check('first dropper pays about 1 gold per 2s', g1 >= 2 && g1 <= 4, `gold ${g1} after 10s`);
await shot('01-tycoon-start');
await sc((sc) => { sc.fortuneKit.sides.player.gold = 30; });
const pads = await sc((sc) => sc.fortuneKit.padsOf('player').map((p) => `${p.id}:${p.price}`));
check('three pads on show', pads.length === 3, pads.join(' '));
await sc((sc) => { const k = sc.fortuneKit; k.pressPad('player', k.padsOf('player').find((p) => p.id === 'drop2')); k.pressPad('player', k.padsOf('player').find((p) => p.id === 'up1')); });
check('bought drop2 + up1', await sc((sc) => { const s = sc.fortuneKit.sides.player; return s.tycoon.owned.has('drop2') && s.tycoon.owned.has('up1') && s.gold === 16; }));
await step(62 * 3);
await shot('02-tycoon-two-parts');
await sc((sc) => { const k = sc.fortuneKit; const s = k.sides.player; s.gold = 999; for (let i = 0; i < 12; i++) { const p = s.tycoon.cheapest(); if (p) k.pressPad('player', p); } s.gold = 0; });
check('complete', await sc((sc) => sc.fortuneKit.sides.player.tycoon.complete && sc.fortuneKit.canRebirth('player')));
await step(62 * 8);
const g2 = await sc((sc) => sc.fortuneKit.sides.player.gold);
check('a complete tycoon pays a lot more', g2 > 40, `gold ${g2} in 8s`);
await shot('03-tycoon-complete');

console.log('\n[2] rebirth + gold health');
await sc((sc) => { sc.player.resetCooldown('fortune-rebirth'); sc.player.castAbility('fortune-rebirth', sc.buildPlayerContext(600, 380)); });
await step(20);
await shot('04-rebirth-flash');
await step(60);
const rb = await sc((sc) => { const s = sc.fortuneKit.sides.player; return { n: s.rebirths, owned: s.tycoon.owned.size, ghp: sc.player.goldHp }; });
check('rebirth: tycoon reset, 150 gold health', rb.n === 1 && rb.owned === 0 && rb.ghp === 150, JSON.stringify(rb));
const gb = await sc((sc) => { sc.fortuneKit.sides.player.gold = 0; sc.fortuneKit.sides.player.frac = 0; const hp = sc.player.hp; sc.player.takeDamage(40); return { hp, after: sc.player.hp, ghp: sc.player.goldHp }; });
await step(5);
const gold3 = await sc((sc) => sc.fortuneKit.sides.player.gold);
check('gold health is spent first and pays', gb.after === gb.hp && gb.ghp < 150 && gold3 >= 3, `${JSON.stringify(gb)} gold ${gold3}`);
check('second rebirth refused until complete', await sc((sc) => { sc.fortuneKit.doRebirth('player'); return sc.fortuneKit.sides.player.rebirths === 1; }));
await shot('05-reborn');

console.log('\n[3] billiards');
await sc((sc) => { sc.player.setPosition(300, 380); sc.npc.setPosition(560, 380); sc.player.resetCooldown('fortune-billiards'); sc.player.castAbility('fortune-billiards', sc.buildPlayerContext(560, 380)); });
await step(10);
await shot('06-toss');
await step(30);
const b0 = await sc((sc) => ({ balls: sc.fortuneKit.balls.length, cue: !!sc.fortuneKit.sides.player.cue }));
check('5 balls down, cue out', b0.balls === 5 && b0.cue, JSON.stringify(b0));
// Walk up behind the nearest ball and shoot it at the bot.
await sc((sc) => { const k = sc.fortuneKit; const b = k.balls.slice().sort((a, c) => a.x - c.x)[0]; sc.player.setPosition(b.x - 70, b.y); sc.player.body.reset(b.x - 70, b.y); sc.npc.setPosition(b.x + 160, b.y); sc.npc.body.reset(b.x + 160, b.y); for (const o of k.balls) if (o !== b) { o.y += 60; } const s = k.sides.player; s.cue.pullFrom = sc.time.now - 1000; s.aimX = b.x + 60; s.aimY = b.y; });
await step(3);
await shot('07-cue-drawn');
const hp0 = await sc((sc) => sc.npc.hp);
await sc((sc) => { const k = sc.fortuneKit; const b = k.balls.slice().sort((a, c) => a.x - c.x)[0]; k.strike('player', sc.player.x, sc.player.y, Math.atan2(sc.npc.y - b.y, sc.npc.x - b.x) * 0 + 0, 1); });
await step(8);
await shot('08-break');
await step(90);
const b1 = await sc((sc) => ({ hp: sc.npc.hp, moved: sc.fortuneKit.balls.filter((b) => Math.abs(b.vx) + Math.abs(b.vy) > 0 || b.x > 500).length, cue: !!sc.fortuneKit.sides.player.cue }));
check('balls ran and something got hit', b1.hp < hp0, `npc ${hp0} -> ${b1.hp}, ${JSON.stringify(b1)}`);
await shot('09-after-break');
const hp1 = await sc((sc) => { sc.player.setPosition(sc.npc.x - 60, sc.npc.y); sc.player.body.reset(sc.npc.x - 60, sc.npc.y); return sc.npc.hp; });
await sc((sc) => sc.fortuneKit.strike('player', sc.player.x, sc.player.y, 0, 1));
await step(4);
check('the cane itself hurts', (await sc((sc) => sc.npc.hp)) <= hp1 - 15);

console.log('\n[4] mastery dagger + glory machines + life-support (forced)');
await sc((sc) => { sc.player.setPosition(480, 420); sc.player.body.reset(480, 420); });
const hpP = await sc((sc) => sc.player.hp + sc.player.goldHp);
await sc((sc) => sc.fortuneKit.tryPain('player', 700, 420));
await step(12);
await shot('10-pain-blood');
await step(90);
const pn = await sc((sc) => ({ lost: sc.player.hp + sc.player.goldHp, patches: sc.fortuneKit.patches.length }));
check('dagger: 18 self damage (15 after one rebirth), 14 blots', Math.abs(hpP - pn.lost - 15) < 0.5 && pn.patches === 14, JSON.stringify({ hpP, ...pn }));
await sc((sc) => { const p = sc.fortuneKit.patches[2]; sc.player.setPosition(p.x, p.y - 10); sc.player.body.reset(p.x, p.y - 10); sc.fortuneKit.sides.player.gold = 0; sc.fortuneKit.sides.player.tycoon.lifeSupport = true; });
await step(62 * 5);
const fl = await sc((sc) => ({ on: sc.fortuneKit.sides.player.onFloor, gold: sc.fortuneKit.sides.player.gold }));
check('gold floor pays 1 per 2s (life-support on, so the tycoon pays none)', fl.on && fl.gold >= 2 && fl.gold <= 3, JSON.stringify(fl));
await shot('11-pain-gold');
await sc((sc) => { const s = sc.fortuneKit.sides.player; for (const g of ['midas', 'drill', 'dragon', 'tunnel', 'shredder', 'furnace']) s.tycoon.glory.add(g); s.tycoon.shardDropper = true; s.gold = 999; for (let i = 0; i < 12; i++) { const p = s.tycoon.cheapest(); if (p) sc.fortuneKit.pressPad('player', p); } });
await step(62 * 6);
await shot('12-glory-life-support');
await sc((sc) => { sc.fortuneKit.sides.player.tycoon.lifeSupport = false; });
await step(62 * 4);
await shot('13-glory-all');

}

if (part === 'bot') {
console.log('\n[5] a Gold bot on its own');
await startMatch('fire', 'fortune');
await step(10);
await sc((sc) => { sc.player.maxHp = 9000; sc.player.hp = 9000; sc.npc.maxHp = 9000; sc.npc.hp = 9000; });
for (let i = 0; i < 12; i++) await step(62 * 5);
const bot = await sc((sc) => { const s = sc.fortuneKit.sides.npc; return { owned: [...s.tycoon.owned], gold: s.gold, rebirths: s.rebirths, picks: Object.values(s.plain).reduce((a, b) => a + b, 0) }; });
check('the bot shops its tycoon', bot.owned.length >= 3 || bot.rebirths > 0, JSON.stringify(bot));
await shot('14-bot');
for (let i = 0; i < 12; i++) await step(62 * 5);
const bot2 = await sc((sc) => { const s = sc.fortuneKit.sides.npc; return { owned: s.tycoon.owned.size, gold: s.gold, rebirths: s.rebirths, ghp: sc.npc.goldHp, balls: sc.fortuneKit.balls.length }; });
check('...and gets reborn inside two minutes', bot2.rebirths >= 1, JSON.stringify(bot2));
await shot('15-bot-later');

}

if (part === 'mirror') {
console.log('\n[6] mirror match');
await startMatch('fortune', 'fortune');
await step(62 * 6);
await shot('16-mirror');

}

/** A mastered Gold with a full purse and its own input off; `npc` puts it on the other side instead. */
async function passMatch(npc = false) {
  await startMatch(npc ? 'fire' : 'fortune', npc ? 'fortune' : 'fire');
  await step(5);
  await sc((sc, npc) => {
    const k = sc.fortuneKit;
    const on = npc ? 'npc' : 'player';
    const was = k.masteryOn.bind(k);
    k.masteryOn = (o) => o === on || was(o);
    if (!npc) k.handleInput = () => {};
  }, npc);
}
const buyTo = (n) => sc((sc, n) => { const k = sc.fortuneKit, s = k.sides.player; while (s.pass.tier < n) { s.gold = 1e12; if (!k.buyTier('player')) return false; } s.gold = 0; return true; }, n);

if (part === 'pass') {
  console.log('\n[pass] the Battle Pass');
  await startMatch('fortune', 'fire');
  await step(5);
  check('no pass without the mastery', await sc((sc) => { const k = sc.fortuneKit; k.sides.player.gold = 99; return !k.masteryOn('player') && !k.buyTier('player') && k.sides.player.gold === 99; }));
  await still();
  await sc((sc) => { sc.fortuneKit.handleInput = () => {}; sc.fortuneKit.sides.player.gold = 50; sc.player.hp = sc.player.maxHp * 0.2; });
  await step(30);
  check('Gilded Augment is baseline', await sc((sc) => sc.fortuneKit.sides.player.augment && sc.player.goldHp > 3));

  const aug = await sc((sc) => { const p = sc.player, k = sc.fortuneKit; p.goldHp = 0; k.sides.player.gold = 500; p.hp = p.maxHp * 0.2; return p.maxHp; });
  await step(63);
  const g1 = await sc((sc) => sc.player.goldHp);
  await step(62 * 9);
  const full = await sc((sc) => ({ share: (sc.player.hp + sc.player.goldHp) / sc.player.maxHp, on: sc.fortuneKit.sides.player.augment }));
  check('it heals about 24 a second, up to 70%', g1 > 21 && g1 < 27 && !full.on && Math.abs(full.share - 0.7) < 0.02, JSON.stringify({ aug, g1, ...full }));
  check('Fray is 3 a blade', await sc((sc) => { const k = sc.fortuneKit; k.blades = []; k.doFray('player', 600, 300); const d = k.blades.map((b) => b.dmg); k.blades = []; return d.length === 7 && d.every((x) => x === 3); }));

  await passMatch();
  await still();
  const track = await ev(async () => { const m = await import('/src/elements/kits/FortunePass.ts'); let up = true; for (let t = 2; t <= 200; t++) up &&= m.tierPrice(t) > m.tierPrice(t - 1); const names = Array.from({ length: 200 }, (_, i) => m.rewardName(m.rewardAt(i + 1))); return { up, all: names.every(Boolean), n: new Set(names).size }; });
  check('every tier to 200 has a reward and costs more', track.up && track.all, JSON.stringify(track));
  const click = await sc((sc) => {
    const k = sc.fortuneKit, s = k.sides.player; delete k.handleInput;
    const cam = sc.cameras.main;
    const press = (i) => { const x = 36 + 47 + 23 + i * 49 + cam.scrollX, y = 115 + 21 + cam.scrollY; k.wasDown = false; k.handleInput(0, { isDown: true, rightButtonDown: () => false }, x, y); k.handleInput(0, { isDown: false, rightButtonDown: () => false }, x, y); };
    s.gold = 7; press(0); const poor = s.pass.tier;
    s.gold = 100; press(2); const skip = s.pass.tier;
    press(0); const out = { poor, skip, tier: s.pass.tier, gold: s.gold, blades: k.blades.length };
    k.handleInput = () => {}; return out;
  });
  check('clicks: refused when poor, no skipping, first card buys, no grass thrown', click.poor === 0 && click.skip === 0 && click.tier === 1 && click.gold === 92 && click.blades === 0, JSON.stringify(click));
  await buyTo(30);
  await step(3);
  const t30 = await sc((sc) => { const s = sc.fortuneKit.sides.player; return { m: Object.keys(s.tycoon.machines).length, might: s.stats.might, max: sc.fortuneKit.rebirthMax('player'), ghp: sc.player.goldHp, chute: s.pass.gear.parachute, coupon: s.tycoon.price('ref3') }; });
  check('thirty tiers: 8 machines, 6 Might, 4 rebirths, 120 gold health, coupon', t30.m === 8 && t30.might === 6 && t30.max === 4 && t30.ghp === 120 && t30.chute === 1 && t30.coupon === 30, JSON.stringify(t30));
  await sc((sc) => { const s = sc.fortuneKit.sides.player; s.gold = 9999; for (let i = 0; i < 9; i++) { const p = s.tycoon.cheapest(); if (p) sc.fortuneKit.pressPad('player', p); } sc.fortuneKit.doRebirth('player'); });
  check('Rebirth keeps the pass, and Head Start its three parts', await sc((sc) => { const s = sc.fortuneKit.sides.player; return s.rebirths === 1 && s.pass.tier === 30 && s.tycoon.owned.size === 3 && s.tycoon.level('goose') === 1; }));
  const chute = await sc((sc) => { const p = sc.player; p.goldHp = 0; p.takeDamage(99999); const one = { hp: p.hp, ghp: p.goldHp, left: sc.fortuneKit.sides.player.pass.gear.parachute, hook: !!p.deathDefier }; return one; });
  check('Golden Parachute opens once', chute.hp === 1 && chute.ghp === 80 && chute.left === 0 && !chute.hook, JSON.stringify(chute));
  await buyTo(300);
  await step(5);
  check('tier 300 is reachable and finite', await sc((sc) => { const s = sc.fortuneKit.sides.player; return s.pass.tier === 300 && Object.values(s.stats).every(Number.isFinite) && Number.isFinite(sc.player.maxHp); }));
}

if (part === 'passfight') {
  console.log('\n[passfight] what the pass brings to the fight');
  await passMatch();
  await still();
  await buyTo(27);
  await sc((sc) => { sc.player.setPosition(300, 420); sc.npc.setPosition(640, 420); sc.npc.body.reset(640, 420); const k = sc.fortuneKit, s = k.sides.player; s.gold = 9999; for (let i = 0; i < 9; i++) { const p = s.tycoon.cheapest(); if (p) k.pressPad('player', p); } s.gold = 0; window.__shots = 0; const f = k.launchShell.bind(k); k.launchShell = (...a) => { window.__shots++; f(...a); }; });
  const kinds = new Set();
  const flashes = new Set();
  const hp0 = await sc((sc) => sc.npc.hp);
  for (let i = 0; i < 40; i++) {
    await step(31);
    const r = await sc((sc) => { const t = sc.fortuneKit.sides.player.tycoon; return { k: t.ores.map((o) => o.kind + (o.looped ? '+loop' : '')), f: Object.keys(t.passFlash) }; });
    r.k.forEach((x) => kinds.add(x)); r.f.forEach((x) => flashes.add(x));
    if (i === 6) await shot('pass-machines');
  }
  const end = await sc((sc) => ({ shots: window.__shots, hp: sc.npc.hp, gold: sc.fortuneKit.sides.player.gold }));
  check('eggs, meteors and looped pieces on the belt', kinds.has('egg') && kinds.has('meteor') && [...kinds].some((x) => x.endsWith('+loop')), [...kinds].join(' '));
  check('every clocked machine ran', ['goose', 'meteor', 'tesla', 'vault', 'portal', 'miner', 'cannon'].every((x) => flashes.has(x)), [...flashes].join(' '));
  check('the cannon fires and hurts', end.shots > 2 && end.hp < hp0, JSON.stringify(end));
  const ing = await sc((sc) => { const k = sc.fortuneKit; let n = 0; k.sides.player.pass.throws = 0; for (let i = 0; i < 8; i++) { k.doFray('player', 640, 300); } n = k.blades.filter((b) => b.ingot).length; k.blades = []; return n; });
  check('an ingot every fourth throw', ing === 2, `${ing} in 8`);
  await sc((sc) => { const k = sc.fortuneKit; k.balls = []; k.doBilliards('player', 420, 420); });
  await step(30);
  const boom = await sc((sc) => { const k = sc.fortuneKit; const black = k.balls.filter((b) => k.eights.has(b)); k.fireCannon = () => {}; k.shells = []; const b = black[0]; k.balls = [b]; b.x = sc.npc.x - 50; b.y = sc.npc.y; b.vx = 900; b.vy = 0; window.__hp = sc.npc.hp; return black.length; });
  await step(4);
  await shot('pass-eight');
  await step(6);
  const after = await sc((sc) => ({ d: window.__hp - sc.npc.hp, balls: sc.fortuneKit.balls.length }));
  check('one black ball a rack, and it explodes once', boom === 1 && after.balls === 0 && after.d > 30, JSON.stringify({ boom, ...after }));
  const net = await sc((sc) => { const k = sc.fortuneKit; k.replayNet('gold-net:tier:16'); k.replayNet('gold-net:shot:500:500'); const n = k.sides.npc; return { tier: n.pass.tier, goose: n.tycoon.level('goose'), shells: k.shells.filter((s) => s.owner === 'npc').length }; });
  check('relays: tier catches up, shot flies', net.tier === 16 && net.goose === 1 && net.shells === 1, JSON.stringify(net));
}

if (part === 'passlook') {
  await passMatch();
  await still();
  await step(20);
  await sc((sc) => { const s = sc.fortuneKit.sides.player; s.gold = 12; s.aimX = 36 + 47 + 23 + 98; s.aimY = 136; });
  await shot('look-start');
  for (const n of [6, 12, 18, 24]) { await buyTo(n); await sc((sc) => { const k = sc.fortuneKit, s = k.sides.player; s.gold = 9999; const p = s.tycoon.cheapest(); if (p) k.pressPad('player', p); s.gold = 60; s.aimX = 106; }); await step(180); await shot(`look-t${n}`); }
  await buyTo(34);
  await step(400);
  await shot('look-t34');
  check('drawn', true);
}

if (part === 'passbot') {
  console.log('\n[passbot] a mastered Gold bot');
  await passMatch(true);
  await sc((sc) => { sc.player.maxHp = 1e6; sc.player.hp = 1e6; sc.npc.maxHp = 1e6; sc.npc.hp = 1e6; });
  for (let i = 0; i < 30; i++) await step(62 * 5);
  const b = await sc((sc) => { const s = sc.fortuneKit.sides.npc; return { tier: s.pass.tier, rebirths: s.rebirths, picks: Object.values(s.plain).reduce((a, c) => a + c, 0), gold: s.gold }; });
  check('it climbs the pass, is reborn, and still takes Advance cards', b.tier >= 5 && b.rebirths >= 1 && b.picks > 0, JSON.stringify(b));
  await shot('pass-bot');
}

const bad = results.filter((r) => !r.ok);
console.log(`\n${results.length - bad.length}/${results.length} checks passed, ${errors.length} page errors`);
await page.close();
await (process.env.CHROME ? browser.close() : browser.disconnect());
process.exit(bad.length || errors.length ? 1 : 0);
