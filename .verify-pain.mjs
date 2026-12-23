// Headless smoke test for Pain (element id `sugar`). Needs the dev server on :5173.
//   CHROME=/path/to/chrome-headless-shell LD_LIBRARY_PATH=... node .verify-pain.mjs [screenshot-dir] [a|b|c|d]
// The four parts are independent: run them side by side. No part letter runs all of them.
import puppeteer from './node_modules/puppeteer-core/lib/puppeteer/puppeteer-core.js';
const URL = process.env.URL ?? 'http://localhost:5173';
const SHOTS = process.argv[2] || null;
const PART = process.argv[3] ?? 'abcd';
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
  await ev(() => { window.game.loop.sleep(); window.__t = performance.now();
    // Cooldowns and stuns run on Date.now(): make it follow the stepped clock.
    const real = window.__realNow ??= Date.now.bind(Date); const at = real(), t0 = window.__t; Date.now = () => at + (window.__t - t0); });
}
/** Steps the game without drawing it (software WebGL is most of the run time); `shot` draws one frame. */
const step = (n, draw = false) => ev((n, draw) => {
  const sm = window.game.scene; const render = sm.render;
  if (!draw) sm.render = () => {};
  try { for (let i = 0; i < n; i++) { window.__t += 16; window.game.loop.step(window.__t); } } finally { sm.render = render; }
}, n, draw);
const sc = (fn, ...a) => ev((src, ...a) => { const sc = window.game.scene.getScene('ArenaScene'); return (new Function('sc', ...a.map((_, i) => 'a' + i), 'return (' + src + ')(sc,' + a.map((_, i) => 'a' + i).join(',') + ')'))(sc, ...a); }, fn.toString(), ...a);
const shot = async (name) => { if (SHOTS) { await step(1, true); await page.screenshot({ path: `${SHOTS}/${name}.png` }); } };
/** Give the player a set of Pain upgrades for this match (the save is not touched). */
const upgrades = (slots) => sc((sc, slots) => { const k = sc.kits.get('sugar'); k.api.hasUpgrade = (o, s) => o === 'player' && slots.includes(s); }, slots);
const freezeNpc = () => sc((sc) => {
  sc.npc.doAI = () => { if (!sc.kits.get('sugar').locksNpc()) sc.npc.body.setVelocity(0, 0); return null; };
  sc.npc.speed = 0; sc.npc.maxHp = 5000; sc.npc.hp = 5000;
});
const place = (px, py, nx, ny) => sc((sc, px, py, nx, ny) => { sc.player.setPosition(px, py); sc.player.body.reset(px, py); sc.npc.setPosition(nx, ny); sc.npc.body.reset(nx, ny); }, px, py, nx, ny);
/** Phaser recomputes the real pointer every frame, so the test pins the kit's aim instead. */
const aimAt = (x, y) => sc((sc, x, y) => {
  const k = sc.kits.get('sugar');
  if (!k.__aimPatched) { const orig = k.aimPoint.bind(k); k.aimPoint = (o) => (o === 'player' && k.__aim ? k.__aim : orig(o)); k.__aimPatched = true; }
  k.__aim = { x, y };
}, x, y);

const slots = ['click', 'e', 'r', 'f', 'q'];
const side = (o = 'player') => sc((sc, o) => {
  const k = sc.kits.get('sugar'); const s = k.sides[o]; const f = o === 'player' ? sc.player : sc.npc;
  return { hp: f.hp, max: f.maxHp, pain: s.pain, dash: !!s.dash, leap: s.leap?.kind ?? null, combo: s.combo?.stage ?? null, fists: k.fists.size, damned: s.damned, boost: s.boostUntil > sc.time.now, x: f.x, y: f.y };
}, o);
const set = (o) => sc((sc, o) => {
  const s = sc.kits.get('sugar').sides.player;
  if (o.hp !== undefined) { sc.player.maxHp = o.max ?? sc.player.maxHp; sc.player.hp = o.hp; }
  if (o.pain !== undefined) s.pain = o.pain;
}, o);
const npcHp = () => sc((sc) => sc.npc.hp);
const kit = (m, ...a) => sc((sc, m, a) => { sc.kits.get('sugar')[m](...a); }, m, a);
const setup = async (foe = 'fire', up = []) => {
  await startMatch('sugar', foe); await step(5); await freezeNpc(); await upgrades(up);
  await place(300, 320, 600, 320); await aimAt(600, 320); await step(3);
};

if (PART.includes('a')) {
  console.log('\n[a] pain, fists, barrage, torture, scream');
  await setup();
  await set({ hp: 200, max: 200, pain: 0 });
  await sc((sc) => sc.player.takeDamage(20)); await step(1);
  let s = await side();
  check('20 damage = 20 pain', s.hp === 180 && s.pain === 20, JSON.stringify(s));
  await set({ pain: 95 }); await sc((sc) => sc.player.takeDamage(20));
  check('capped at 100', (await side()).pain === 100);
  await shot('a1-full-pain');

  const fist = () => sc((sc) => { const k = sc.kits.get('sugar'); k.doClick('player', 600, 320); const [p] = [...k.fists.keys()].slice(-1); return { d: p.damage, a: Math.atan2(p.body.velocity.y, p.body.velocity.x) * 180 / Math.PI }; });
  await set({ hp: 200 }); const full = await fist();
  await set({ hp: 20 }); const low = await fist();
  check('fist hits harder at low health', full.d === 7 && low.d === 16, `${full.d} -> ${low.d}`);
  const angs = []; for (let i = 0; i < 20; i++) angs.push((await fist()).a);
  check('aim within 2 degrees, and not perfect', Math.max(...angs.map(Math.abs)) <= 2.001 && new Set(angs).size > 10, `max ${Math.max(...angs.map(Math.abs)).toFixed(2)}`);
  let h = await npcHp(); await step(8); await shot('a2-fists'); await step(40);
  check('fists hit', (await npcHp()) < h, `${h} -> ${await npcHp()}`);
  await place(100, 320, 900, 100); await fist(); await step(60);
  check('fist despawns in flight', (await side()).fists === 0);

  await place(300, 320, 480, 320); await set({ hp: 200, pain: 100 });
  h = await npcHp();
  const n0 = await sc((sc) => sc.kits.get('sugar').sides.player.punches);
  await kit('doE', 'player'); await step(20); await shot('a3-barrage'); await step(60);
  const n1 = await sc((sc) => sc.kits.get('sugar').sides.player.punches);
  s = await side();
  check('barrage: half the pain, 13 punches', s.pain === 50 && n1 - n0 === 13, `${s.pain} pain, ${n1 - n0} punches, ${h} -> ${await npcHp()}`);

  await place(300, 320, 900, 100); await set({ hp: 200, pain: 0 });
  await kit('doR', 'player'); s = await side();
  check('tap: 25 health for 50 pain', s.hp === 175 && s.pain === 50, JSON.stringify(s));
  await set({ hp: 200, pain: 0 });
  await sc((sc) => { const k = sc.kits.get('sugar'); k.sides.player.holdCast = true; k.doR('player'); Object.defineProperty(k.api.rKey, 'isDown', { configurable: true, writable: true, value: true }); });
  await step(30); await shot('a4-torture'); await kit('tickFrenzy', 'player');
  s = await side();
  const ratio = s.pain / (200 - s.hp);
  check('hold: better ratio', ratio > 2.3 && s.hp < 200, `${ratio.toFixed(2)} at ${s.hp} hp`);
  await sc((sc) => { const k = sc.kits.get('sugar'); k.sides.player.frenzy = null; k.api.rKey.isDown = false; });

  await upgrades(slots);
  await place(300, 320, 400, 320); await set({ hp: 200, pain: 0 }); h = await npcHp();
  await kit('doR', 'player'); await step(6); await shot('a5-scream');
  check('R+: scream deals what the stab did', h - (await npcHp()) === 25, `${h} -> ${await npcHp()}`);

  // Click+: a punched shot keeps 75% of its damage and still pays all of its pain.
  await place(300, 320, 700, 320); await set({ hp: 200, pain: 0 }); await step(60);
  await sc((sc) => { for (const p of sc.projectiles.getChildren()) if (p.active) { p.setActive(false).setVisible(false); p.body.stop(); } sc.npc.element.abilities[0].cast(sc.buildNpcContext(sc.player.x, sc.player.y)); });
  await step(6);
  const shotDmg = await sc((sc) => { const p = sc.projectiles.getChildren().find((q) => q.active && !q.isFromPlayer); return p?.damage ?? 0; });
  await kit('doClick', 'player', 700, 320);
  await step(14); await shot('a6-punched'); await step(50);
  s = await side(); const lost = 200 - s.hp;
  check('Click+: less damage, full pain', shotDmg > 0 && lost > 0 && lost < shotDmg && s.pain > lost, `shot ${shotDmg}, lost ${lost}, pain ${s.pain.toFixed(1)}`);
}

if (PART.includes('b')) {
  console.log('\n[b] shoulder check, slam, throw, own traps');
  await setup('shadow', ['f']);
  await sc((sc) => { sc.kits.get('sugar').__aim = { x: 600, y: 320 }; });
  // Every row of the hazard table still points at something real.
  const bad = await sc(async (sc) => {
    const m = await import('/src/combat/FloorHazards.ts');
    return m.HAZARD_ROWS.filter((r) => !Array.isArray(m.hazardHost(sc, r.kit)?.[r.field])).map((r) => `${r.kit}.${r.field}`);
  });
  check('hazard table matches the kits', bad.length === 0, bad.join(', '));
  await set({ hp: 200, max: 200, pain: 100 });
  let h = await npcHp();
  await kit('doF', 'player', 600, 320); await step(12);
  let s = await side();
  check('dashing', s.dash && s.x > 360, `x ${s.x.toFixed(0)}`);
  await shot('b1-shoulder');
  const blocked = await sc((sc) => { const k = sc.kits.get('sugar'); const mk = (vx) => ({ active: true, isHeal: false, isFromPlayer: false, damage: 10, x: sc.player.x, y: sc.player.y, body: { velocity: { x: vx, y: 0 }, stop() {} }, setActive() { return this; }, setVisible() { return this; } }); return [k.blocksProjectile(mk(-300)), k.blocksProjectile(mk(300))]; });
  check('blocks from the front, not from behind', blocked[0] === true && blocked[1] === false, JSON.stringify(blocked));
  await step(34); s = await side();
  const nx = await sc((sc) => sc.npc.x);
  check('hit: 14, knocked back, recast armed', h - (await npcHp()) === 14 && nx > 640 && s.combo === 'leap', `${h - (await npcHp())} dmg, x ${nx.toFixed(0)}, ${s.combo}`);
  h = await npcHp(); const pain = s.pain;
  await sc((sc) => sc.kits.get('sugar').recastF('player')); await step(14); await shot('b2-leap'); await step(14);
  await shot('b3-slam'); s = await side();
  check('leap slam: 22 for 25 pain, grab armed', h - (await npcHp()) === 22 && pain - s.pain === 25 && s.combo === 'grab', JSON.stringify(s));
  // Throw them onto their own trap and into their own fire.
  await aimAt(500, 480);
  await sc((sc) => {
    const now = sc.time.now;
    const k = sc.kits.get('shadow'); window.__trap = { owner: 'npc', x: 500, y: 480, kind: 'snap', armAt: now, bornAt: now, born: now, until: now + 60000, hp: 1 };
    const real = sc.kits.get('sugar').api.floorHazards; window.__spent = 0;
    sc.kits.get('sugar').api.floorHazards = undefined;
    Object.defineProperty(sc.kits.get('sugar').api, 'floorHazards', { configurable: true, value: (o) => (o === 'npc' && !window.__spent ? [
      { key: window.__trap, x: 500, y: 480, r: 26, dmg: 22, everyMs: 0, spend: () => { window.__spent++; } }] : o === 'npc' ? [{ key: sc, x: 510, y: 480, r: 40, dmg: 4, everyMs: 500, spend() {} }] : real(o)) });
  });
  h = await npcHp();
  check('grab recast accepted', await sc((sc) => sc.kits.get('sugar').recastF('player')));
  await step(24); await shot('b4-thrown'); await step(30);
  const b = await sc((sc) => ({ x: sc.npc.x, y: sc.npc.y, buried: sc.kits.get('sugar').buried.size, stun: sc.npc.stunnedUntil > Date.now(), spent: window.__spent }));
  check('buried at the cursor and stunned', b.buried === 1 && b.stun && Math.abs(b.x - 500) < 8 && Math.abs(b.y - 480) < 8, JSON.stringify(b));
  await shot('b5-buried'); await step(120);
  const d = h - (await npcHp());
  check('own trap (22, once) and own fire (4s) hurt them', b.spent === 1 && d >= 14 + 22 + 12 && d < 80, `${d}`);
  await step(90);
  check('dug out after 3s', await sc((sc) => sc.kits.get('sugar').buried.size === 0));
  // The real reader: a real fire pool found on the floor.
  const real = await sc(async (sc) => { const m = await import('/src/combat/FloorHazards.ts'); sc.fireKit.flamePools.push({ owner: 'npc', x: 100, y: 100, radius: 40, damage: 5 }); const r = m.floorHazards(sc, 'npc').filter((z) => z.x === 100); sc.fireKit.flamePools.pop(); return r.map((z) => [z.x, z.r, z.dmg, z.everyMs]); });
  check('floorHazards reads a real flame pool', JSON.stringify(real) === '[[100,40,5,400]]', JSON.stringify(real));
}

if (PART.includes('c')) {
  console.log('\n[c] final stand, damnation, mastery, bot');
  await setup();
  await set({ hp: 30, max: 200, pain: 80 });
  await kit('doQ', 'player'); await step(10); await shot('c1-stand');
  await sc((sc) => sc.player.takeDamage(500)); let s = await side();
  check('Final Stand: up with health = pain', s.hp === 100 && s.pain === 0, JSON.stringify(s));
  await step(4); await shot('c2-revive'); await step(60);
  await upgrades(slots);
  await sc((sc) => { sc.player.ultCharge = 0; });
  // Torture to death inside a stand: whole-screen scream and boost.
  await place(80, 80, 900, 560); await set({ hp: 5, pain: 60 }); let h = await npcHp();
  await kit('doQ', 'player'); await kit('doR', 'player'); s = await side(); await step(12); await shot('c3-big-scream');
  check('R+: tortured to death: revive, big scream, boost', s.hp === 110 && s.boost && h - (await npcHp()) >= 40, `${JSON.stringify(s)} ${h} -> ${await npcHp()}`);
  await step(60);
  const ready = await sc((sc) => { sc.player.resetCooldown('pain-stand'); return sc.player.getCooldownRatio('pain-stand'); });
  await step(2); await set({ hp: 10, pain: 40 });
  await sc((sc) => sc.player.takeDamage(500)); s = await side();
  const after = await sc((sc) => sc.player.getCooldownRatio('pain-stand'));
  check('Damnation: 50 health, keeps pain and charge', ready >= 1 && s.hp === 50 && s.damned && s.pain >= 40 && after >= 1, JSON.stringify({ ...s, ready, after }));

  // Mastery on, bound over R.
  await setup();
  await sc((sc) => { sc.painMasteryOn = true; const k = sc.kits.get('sugar'); k.api.masteryBind = (x) => (x === 'r' ? 'pain-amplifier' : null); });
  await set({ hp: 300, max: 300, pain: 0 }); await step(2); await shot('c4-mastered');
  for (let i = 0; i < 4; i++) await sc((sc) => sc.player.takeDamage(30));
  s = await side();
  check('Endure: 120 damage costs 50 health', s.hp === 250 && s.pain === 100, JSON.stringify(s));
  await step(2);
  check('resistance from pain', Math.abs((await sc((sc) => sc.player.painIncomingMult)) - 0.835) < 0.001);
  await step(190); await sc((sc) => sc.player.takeDamage(20));
  check('budget comes back after 3s', (await side()).hp === 233, `${(await side()).hp}`);
  await place(300, 320, 480, 320); h = await npcHp();
  await kit('doAmplifier', 'player', 0); await step(10); await shot('c5-wave'); await step(14);
  check('wave plants a charge', await sc((sc) => sc.kits.get('sugar').implants.size === 1));
  await sc((sc) => sc.npc.takeDamage(100)); await step(20); await shot('c6-amplified');
  h = await npcHp(); await step(490);
  const boom = h - (await npcHp());
  check('detonates for 14 + 40% of the damage taken', boom === 54, `${boom}`);

}

if (PART.includes('d')) {
  console.log('\n[d] the bot, every upgrade on');
  const used = {};
  await startMatch('fire', 'sugar');
  await sc((sc) => { const k = sc.kits.get('sugar'); k.api.hasUpgrade = (o) => o === 'npc'; window.__used = {}; const b = k.bot.bind(k); k.bot = (x) => { const r = b(x); if (r) window.__used[r] = (window.__used[r] ?? 0) + 1; return r; };
    const rf = k.recastF.bind(k); k.recastF = (o) => { const st = k.sides[o].combo?.stage; const r = rf(o); if (r) window.__used['recast-' + st] = (window.__used['recast-' + st] ?? 0) + 1; return r; };
    sc.player.maxHp = 1e6; sc.player.hp = 1e6; sc.npc.castSkipChance = 0; });
  for (let i = 0; i < 24; i++) { await step(100); await sc((sc) => { if (sc.npc.hp > 60 && sc.npc.active) sc.npc.takeDamage(12, { sourceX: sc.player.x, sourceY: sc.player.y }); }); if (i === 6) await shot('d1-bot'); if (process.env.TRACE) console.log('   round', i, JSON.stringify(await side('npc')), JSON.stringify(await ev(() => window.__used))); }
  Object.assign(used, await ev(() => window.__used));
  check('bot uses its kit', ['pain-bout', 'pain-barrage', 'pain-torture', 'pain-shoulder', 'recast-leap'].every((k) => used[k]), JSON.stringify(used));
}

check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
if (process.env.CHROME) browser.process()?.kill('SIGKILL'); else { await page.close(); browser.disconnect(); }
process.exit(failed.length ? 1 : 0);
