// Headless test for Soul's harvest: The Reaping, Soul Drain, soul fire, the Alpha's split. Needs the dev server, and Chrome on :9222 or a local shell in CHROME.
//   node .verify-soul.mjs [part|all] [screenshot-dir]
// Parts: reap, chain, harvest, drain, alpha, fire, bot, whistle, net, and codex-lantern, codex-reap, codex-harvest, codex-alpha. They share nothing, so run them side by side.
import puppeteer from 'puppeteer-core';
const URL = process.env.URL ?? 'http://localhost:5173';
const PART = process.argv[2] ?? 'all';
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
async function startMatch(P, N, D = 0) {
  await ev((P, N, D) => {
    if (window.__realNow) Date.now = window.__realNow;
    for (const s of window.game.scene.getScenes(true)) window.game.scene.stop(s.sys.settings.key);
    window.game.scene.start('ArenaScene', { elementId: P, enemyElementId: N, difficulty: D });
  }, P, N, D);
  await sleep(1500);
  // Stuns run on Date.now(), so it follows the stepped clock rather than the (much shorter) real one.
  await ev(() => {
    window.game.loop.sleep();
    window.__t = performance.now();
    window.__realNow ??= Date.now;
    const at = window.__realNow.call(Date), t0 = window.__t;
    Date.now = () => at + (window.__t - t0);
  });
}
// The sim steps in full; only screenshots draw, since a software GL frame costs far more than the sim does.
const step = (n, draw = false) => ev((n, draw) => {
  const scenes = window.game.scene;
  if (!draw) scenes.render = () => {};
  try { for (let i = 0; i < n; i++) { window.__t += 16; window.game.loop.step(window.__t); } } finally { delete scenes.render; }
}, n, draw);
const sc = (fn, ...a) => ev((src, ...a) => { const sc = window.game.scene.getScene('ArenaScene'); return (new Function('sc', ...a.map((_, i) => 'a' + i), 'return (' + src + ')(sc,' + a.map((_, i) => 'a' + i).join(',') + ')'))(sc, ...a); }, fn.toString(), ...a);
const shot = async (name) => { if (SHOTS) { await step(1, true); await page.screenshot({ path: `${SHOTS}/${name}.png` }); } };

const begin = async (ups = [], opts = {}) => {
  await startMatch(opts.me ?? 'soul', opts.foe ?? 'fire', opts.d ?? 0);
  await step(6);
  await sc((sc, ups, opts) => {
    if (!opts.live) sc.npc.doAI = () => { sc.npc.body.setVelocity(0, 0); return null; };
    for (const f of [sc.npc, sc.player]) { f.maxHp = 1000; f.hp = 1000; }
    sc.npc.setPosition(800, 540); sc.player.setPosition(200, 320);
    sc.hasUpgradeFor = (id, slot) => ups.includes(slot);
    sc.hasNpcUpgrade = (slot) => ups.includes(slot);
    const k = sc.soulKit;
    window.zombie = (owner, x, y, hp, max = 100) => { k.spawnGraveZombieAt(owner, x, y, k.constructor.__basic ?? sc.__basic, false, { hp: max, size: 1 }); const z = k.graveZombies.at(-1).husk; z.hp = hp; z.speed = 0; return z; };
  }, ups, opts);
  // The plain husk definition, taken off a grave's own spawn.
  await sc((sc) => { const k = sc.soulKit; k.doGrave(480, 60, 'player'); k.arena.hasUpgrade = () => false; k.spawnGraveZombie(k.graves[0]); sc.__basic = k.graveZombies[0].variant; k.removeGraveZombieQuietly(k.graveZombies[0]); k.graves[0].sprite.destroy(); k.graves[0].aura.destroy(); k.graves = []; delete k.arena.hasUpgrade; });
  await sc((sc, ups) => { Object.defineProperty(sc.soulKit.arena, 'hasUpgrade', { value: (s) => ups.includes(s), configurable: true, writable: true }); }, ups);
  await step(2);
};
const S = (fn, ...a) => sc(fn, ...a);
const near = (a, b, e) => Math.abs(a - b) <= e;
const cast = () => S((sc) => { sc.player.ultCharge = Math.max(sc.player.ultCharge, sc.player.__none ?? 0); return sc.player.castAbility('soul-reaping', sc.buildPlayerContext(0, 0)); });
const charge = () => S((sc) => sc.player.resetCooldown('soul-reaping'));
const ready = () => S((sc) => sc.player.getCooldownRatio('soul-reaping') >= 1);
const R = () => S((sc) => { const s = sc.soulKit.reaping.s.player; return { chain: s.chain, final: s.final, limit: Math.round(sc.soulKit.reaping.limit('player') * 1000) / 10, souls: sc.soulKit.kills.player, corpses: sc.soulKit.corpseQueue.player.length }; });

const PARTS = {
  async reap() {
    await begin(); await charge();
    await S(() => { zombie('player', 420, 320, 30); zombie('player', 600, 200, 100); }); await step(1); await shot('reap-mark');
    await cast(); let r = await R();
    check('goes to the nearest body and stops just short', await S((sc) => Math.round(sc.player.x)) === 384, await S((sc) => [sc.player.x, sc.player.y]));
    check('30/100 cut to 18 is executed: one soul, one corpse, chain 1', r.chain === 1 && r.souls === 1 && r.corpses === 1, r);
    check('ready again, limit 30.5%', await ready() && r.limit === 30.5, r); await step(5); await shot('reap-cut');
    const e = await S((sc) => sc.npc.hp); await cast(); r = await R();
    check('a healthy body survives: chain gone, on cooldown', r.chain === 0 && !(await ready()) && r.souls === 1, r);
    check('it took 13 (one soul) and the enemy nothing', await S((sc) => sc.soulKit.graveZombies[0].husk.hp) === 87 && await S((sc) => sc.npc.hp) === e, await S((sc) => sc.soulKit.graveZombies[0].husk.hp));
    check('refused while on cooldown', !(await cast()));
    await begin(); await charge(); await cast(); check('nothing to reap: handed back', await ready() && await S((sc) => sc.player.x) === 200);
    await S((sc) => { const k = sc.soulKit; k.spawnAmalgam('player', { maxHp: 100 }, { x: 260, y: 320, hp: 20, quiet: true }); k.spawnAmalgam('npc', { maxHp: 100 }, { x: 420, y: 320, hp: 20, quiet: true }); });
    await cast(); r = await R(); check('passes over your own Amalgam for the enemy one', r.chain === 1 && r.souls === 1 && await S((sc) => sc.soulKit.amalgams.length === 1 && sc.soulKit.amalgams[0].owner === 'player' && sc.soulKit.amalgams[0].husk.hp === 20), r);
    await cast(); check('only your own Amalgam left: handed back, untouched', await ready() && await S((sc) => sc.soulKit.amalgams[0].husk.hp === 20));
  },
  async chain() {
    await begin(); await charge(); const seen = [];
    for (let i = 0; i < 9; i++) {
      await S((sc) => { const z = zombie('npc', sc.player.x + 90 * (sc.player.x < 480 ? 1 : -1), 320, 100); z.hp = Math.max(1, Math.floor(100 * sc.soulKit.reaping.limit('player'))); });
      await cast(); seen.push((await R()).limit); await step(2); if ((await R()).final) break;
    }
    let r = await R(); check('the limit climbs by 10% (and the souls) to 100%, then primes the final blow', r.final && seen.length === 9 && seen[7] === 100, seen); await shot('chain-final');
    check('and the tray says so', await S((sc) => sc.player.soulReapFinal && sc.player.soulReapLimit === 0));
    await S((sc) => { zombie('player', sc.player.x + 30, 320, 100); }); const h = await S((sc) => sc.npc.hp); await cast();
    const d = h - await S((sc) => sc.npc.hp); r = await R();
    check('the final blow passes the zombies by and hits the enemy for 40+', d >= 40 && d <= 60 && await S((sc) => Math.abs(Math.hypot(sc.player.x - sc.npc.x, sc.player.y - sc.npc.y) - 36) < 3), d);
    check('then it is spent', !r.final && r.chain === 0 && !(await ready()), r);
    await S((sc) => { sc.npc.hp = 190; sc.soulKit.reaping.s.player.final = true; }); await charge(); await cast(); check('and executes at 15%', await S((sc) => sc.npc.hp <= 0 || !sc.npc.active), await S((sc) => sc.npc.hp));
    await begin(); await S((sc) => { sc.soulKit.kills.player = 40; }); r = await R(); check('40 souls: limit starts at 40%, cut is 36', r.limit === 40 && await S((sc) => sc.soulKit.reaping.reapDamage('player')) === 36, r);
  },
  async harvest() {
    await begin(['q']); await charge();
    await S((sc) => { zombie('player', 420, 320, 20); zombie('player', 480, 320, 100); zombie('player', 700, 320, 100); sc.npc.setPosition(420, 400); }); const h = await S((sc) => sc.npc.hp);
    await cast(); const r = await R(); check('two souls', r.souls === 2, r); await step(3); await shot('harvest');
    const z = await S((sc) => sc.soulKit.graveZombies.map((g) => g.husk.hp)); check('the burst hurts what is near, not what is far', z[0] === 82 && z[1] === 100, z);
    check('the enemy too', h - await S((sc) => sc.npc.hp) === 18, h - await S((sc) => sc.npc.hp));
  },
  async drain() {
    await begin(); await S((sc) => { sc.soulKit.alphaState = 'defeated'; sc.npc.setPosition(450, 320); const k = sc.soulKit; k.spawnAmalgam('player', { maxHp: 100 }, { x: 450, y: 400, hp: 20, quiet: true }); k.spawnAmalgam('player', { maxHp: 100 }, { x: 200, y: 560, hp: 20, quiet: true }); for (const a of k.amalgams) { a.husk.speed = 0; a.husk.onBite = null; a.nextDashAt = 1e12; } });
    const h = await S((sc) => sc.npc.hp); await S((sc) => sc.soulKit.tryCastGraveMistake(450, 320)); await step(20); await shot('drain'); await step(300);
    const a = await S((sc) => [sc.npc.hp, ...sc.soulKit.amalgams.map((x) => x.husk.hp), !!sc.soulKit.reaping.s.player.drain]);
    check('40 over five seconds, and no healing for the enemy', h - a[0] === 40, h - a[0]); check('the Amalgam beside it heals, the far one does not', a[1] === 70 && a[2] === 20 && !a[3], a);
    check('cooldown runs from the cast', near(await S((sc) => sc.soulKit.getGraveMistakeCooldownRatio(sc.time.now)), 5.1 / 12, 0.03));
    await S((sc) => { const k = sc.soulKit; k.reaping.s.player.drainedAt = -1e9; sc.npc.setPosition(800, 540); sc.player.hp = 500; const x = k.amalgams[0].husk; x.hp = 100; k.tryCastGraveMistake(x.x, x.y); }); await step(64);
    const o = await S((sc) => [sc.player.hp, sc.soulKit.amalgams[0].husk.hp]); check('draining your own heals you 1.5 times what it loses', o[1] < 100 && near(o[0] - 500, (100 - o[1]) * 1.5, 2), o);
    await S((sc) => { sc.player.setPosition(900, 60); }); await step(2); check('too far and it snaps', await S((sc) => !sc.soulKit.reaping.s.player.drain));
    await S((sc) => { sc.soulKit.reaping.s.player.drainedAt = -1e9; sc.player.setPosition(60, 60); sc.soulKit.tryCastGraveMistake(100, 60); }); check('nothing in reach costs nothing', await S((sc) => sc.soulKit.getGraveMistakeCooldownRatio(sc.time.now)) === 1);
  },
  async alpha() {
    await begin(); await S((sc) => { sc.soulKit.doGrave(500, 320, 'player'); sc.soulKit.tryCastGraveMistake(0, 0); }); await step(10);
    await S((sc) => { const a = sc.soulKit.alphaHusk; a.takeDamage(a.hp + 1, { pierce: true }); }); const r = await R();
    const z = await S((sc) => sc.soulKit.graveZombies.map((g) => [g.husk.hp, g.husk.sizeMult])); await step(3); await shot('alpha-split');
    check('no Alpha corpse, ten souls', r.corpses === 0 && r.souls === 10, r); check('five small husks', z.length === 5 && z.every(([h, s]) => h === 30 && s === 0.75), z);
    await S((sc) => { for (const g of [...sc.soulKit.graveZombies]) g.husk.takeDamage(99); }); check('each one is a corpse', (await R()).corpses === 5); check('the key is Soul Drain now', await S((sc) => sc.soulKit.alphaState) === 'defeated');
    await S((sc) => sc.soulKit.doArise('player')); await step(5); check('and rises as an ordinary Amalgam', await S((sc) => sc.soulKit.amalgams.length === 1 && sc.soulKit.amalgams[0].husk.maxHp === 30));
    await begin(); await S((sc) => { sc.soulKit.doGrave(300, 320, 'player'); sc.soulKit.tryCastGraveMistake(0, 0); sc.soulKit.alphaHusk.hp = 40; }); await charge(); await cast(); const x = await R(); check('The Reaping can execute the Alpha, for its ten souls once', x.souls === 10 && x.chain === 1, x);
  },
  async fire() {
    await begin(); await S((sc) => { sc.npc.setPosition(440, 320); zombie('player', 400, 300, 100); sc.soulKit.spawnAmalgam('player', { maxHp: 100 }, { x: 320, y: 320, hp: 100, quiet: true }); sc.soulKit.amalgams[0].husk.speed = 0; sc.soulKit.amalgams[0].nextDashAt = 1e12; sc.soulKit.fireBeam('player', 700, 320, 0.5); });
    const n = await S((sc) => sc.soulKit.soulFires.length); check('the beam leaves a line of fire', n >= 12, n); const a = await S((sc) => [sc.npc.hp, sc.soulKit.graveZombies[0].husk.hp, sc.player.hp]);
    await step(30); await shot('fire'); await step(95); const b = await S((sc) => [sc.npc.hp, sc.soulKit.graveZombies[0].husk.hp, sc.player.hp, sc.soulKit.amalgams[0].husk.hp]);
    check('3 every half second to foe and zombie', a[0] - b[0] >= 12 && a[0] - b[0] <= 27 && (a[1] - b[1]) % 3 === 0 && a[1] > b[1], [a, b]); check('never your own Amalgam', b[3] === 100, b);
    await step(140); check('out after four seconds', await S((sc) => sc.soulKit.soulFires.length) === 0);
    await S((sc) => { sc.soulKit.kills.player = 40; sc.soulKit.fireBeam('player', 700, 320, 0.5); }); check('stronger with souls', await S((sc) => sc.soulKit.soulFires[0].damage) === 9);
    const hz = await ev(async () => { const m = await import('/src/combat/FloorHazards.ts'); return m.floorHazards(window.game.scene.getScene('ArenaScene'), 'player').filter((h) => h.r === 20).length; }); check('listed as a floor hazard', hz >= 12, hz);
  },
  async bot() {
    await begin([], { me: 'fire', foe: 'soul', d: 3, live: true });
    await S((sc) => { sc.player.setPosition(860, 560); sc.npc.setPosition(200, 200); sc.npc.resetCooldown('soul-reaping'); sc.npc.difficulty = { ...sc.npc.difficulty, castSkipChance: 0 }; zombie('npc', 300, 200, 25); zombie('npc', 420, 200, 30); window.__c = []; const k = sc.soulKit, d = k.doReaping.bind(k); k.doReaping = (o) => { window.__c.push(o); d(o); }; });
    await step(150); const c = await S((sc) => [window.__c.length, sc.soulKit.kills.npc]); check('chains its wounded zombies by itself', c[0] >= 2 && c[1] >= 2, c);
    await S((sc) => { sc.soulKit.reaping.s.npc.final = true; sc.npc.resetCooldown('soul-reaping'); }); const h = await S((sc) => sc.player.hp); await step(60); check('and takes the final blow', await S((sc) => sc.player.hp) <= h - 38, h - await S((sc) => sc.player.hp));
    await S((sc) => { delete sc.soulKit.doReaping; });
  },
  async whistle() {
    await begin(['f']); await S((sc) => {
      const k = sc.soulKit; k.doGrave(480, 60, 'player'); k.tryCastGraveMistake(0, 0); const al = k.alphaHusk; al.update = () => {}; al.setPosition(300, 150); al.body.setVelocity(0, 0); al.maxHp = al.hp = 5000; k.updateAlpha = () => {};
      sc.npc.setPosition(700, 320); k.spawnAmalgam('player', { maxHp: 100 }, { x: 360, y: 200, hp: 100, quiet: true });
    });
    const who = () => S((sc) => { const k = sc.soulKit, r = k.amalgams[0]; return k.quarryOf(r, sc.time.now).map((f) => (f === sc.npc ? 'enemy' : 'alpha')).join(); });
    check('unwhistled, it hunts both', await who() === 'enemy,alpha', await who());
    await S((sc) => sc.soulKit.doDeathWhistle(480, 500, 'player')); check('blown at bare floor, still both', await who() === 'enemy,alpha');
    await S((sc) => { sc.soulKit.amalgams[0].husk.setPosition(640, 320); sc.soulKit.doDeathWhistle(690, 330, 'player'); }); check('blown at the enemy, only the enemy', await who() === 'enemy'); await shot('whistle');
    await step(90); const q = await S((sc) => { const r = sc.soulKit.amalgams[0]; return [r.waypoint === null, r.quarry && r.quarry.until === r.carrionUntil]; }); check('lasts exactly as long as the buff', q[0] && q[1], q);
    await S((sc) => { sc.soulKit.amalgams[0].husk.setPosition(330, 150); }); const x = await S((sc) => sc.soulKit.amalgams[0].husk.x); await step(30); check('walks away from the Alpha beside it, to the enemy', await S((sc) => sc.soulKit.amalgams[0].husk.x) > x + 10, await S((sc) => sc.soulKit.amalgams[0].husk.x));
    await S((sc) => { sc.soulKit.amalgams[0].quarry.until = sc.time.now; }); check('then back to both', await who() === 'enemy,alpha');
  },
  async net() {
    await begin(['q'], { me: 'fire', foe: 'soul' }); await S((sc) => { sc.npc.netGhost = true; sc.player.netAuthoritativeDamage = true; zombie('npc', 500, 300, 40); });
    const W = await S((sc) => sc.scale.width), h = await S((sc) => sc.player.hp);
    await S((sc) => sc.soulKit.doReaping('npc')); check('a replayed cast alone does nothing', await S((sc) => sc.soulKit.graveZombies.length) === 1);
    await S((sc, W) => sc.replayNpcMastery(`soul-reap:bx:${W - 505}:300:0`, 0, 0), W); check('the relay kills our copy and pays two souls', await S((sc) => sc.soulKit.graveZombies.length === 0 && sc.soulKit.kills.npc === 2), await S((sc) => sc.soulKit.kills.npc));
    await S((sc, W) => { sc.player.setPosition(560, 300); sc.npc.setPosition(400, 300); sc.replayNpcMastery(`soul-reap:fx:${W - 560}:300:1`, 0, 0); sc.replayNpcMastery(`soul-drain:f:${W - 560}:300:2`, 0, 0); }, W); await step(60); await shot('net-drain');
    check('drain is drawn on us, and nothing hurts by itself', await S((sc) => sc.soulKit.reaping.s.npc.drain?.target === sc.player) && await S((sc) => sc.player.hp) === h);
  },
};

// One showcase to a part: each draws its whole loop, so together they are slow.
for (const [name, key, at] of [['lantern', 'lantern', 270], ['reap', 'reaping', 170], ['harvest', 'reapingUpgraded', 115], ['alpha', 'masteryGraveMistake', 350]]) {
  PARTS[`codex-${name}`] = async () => {
    await begin();
    await ev(async (key) => {
      const { AbilityPreviewBox: Stage } = await import('/src/ui/AbilityPreview.ts'); const m = await import('/src/data/codex/previews/soul.ts');
      window.__pv = new Stage(window.game.scene.getScene('ArenaScene'), m[key], { x: 180, y: 120, w: 600, h: 380, depth: 500, accent: 0xccaaff, tint: (c) => c, bodyTexture: 'elem-soul' });
    }, key);
    await step(at); await shot(`codex-${name}`); await step(430 - at); check('plays through its loop', errors.length === 0);
  };
}

for (const [name, run] of Object.entries(PARTS)) {
  if (PART !== 'all' && PART !== name) continue;
  const t0 = Date.now();
  console.log(`\n[${name}]`);
  await run();
  console.log(`  (${Math.round((Date.now() - t0) / 1000)}s)`);
}
console.log(`\n${results.filter((r) => r.ok).length}/${results.length} passed, ${errors.length} page error(s)`);
await page.close();
if (process.env.CHROME) await browser.close(); else await browser.disconnect();
process.exit(results.every((r) => r.ok) && errors.length === 0 ? 0 : 1);
