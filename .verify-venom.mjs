// Headless test for Venom (element id `slime`). Needs the dev server, and Chrome on :9222 or a local shell in CHROME.
//   node .verify-venom.mjs [part|all] [screenshot-dir]
// Parts: core, poisons, synergy, bombs, self, host, subject, bot, net. They share nothing, so run them side by side.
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
const still = () => sc((sc) => {
  sc.npc.doAI = () => { sc.npc.body.setVelocity(0, 0); return null; };
  sc.npc.speed = 0; sc.npc.maxHp = 5000; sc.npc.hp = 5000;
  sc.npc.setPosition(560, 320); sc.player.setPosition(300, 320);
  sc.slimeKit.handleInput = () => {};
});

const begin = async (upgrades = []) => {
  await startMatch('slime', 'fire');
  await step(10);
  await still();
  await sc((sc, ups) => { sc.hasUpgradeFor = (id, slot) => ups.includes(slot); sc.npc.maxHp = 400; sc.npc.hp = 400; }, upgrades);
  await step(3);
};
// Lay a poison the way a shot does.
const dose = (...kinds) => sc((sc, kinds) => { for (const k of kinds) sc.slimeKit.applyPoison('player', sc.npc, k); }, kinds);
const SECOND = 63;

const PARTS = {
  async core() {
    await begin();
    check('five abilities, ids unchanged', (await sc((sc) => sc.player.element.abilities.map((a) => a.id).join(','))) === 'venom-inject,pick-your-poison,acid-reflux,venom-burrow,acid-apocalypse');
    const hp0 = await sc((sc) => sc.npc.hp);
    for (let i = 0; i < 3; i++) { await sc((sc) => sc.slimeKit.doInject('player', sc.npc.x, sc.npc.y)); await step(8); }
    check('third shot empties the barrel', await sc((sc) => { const s = sc.slimeKit.sides.player; return s.ammo === 0 && s.reloadUntil > sc.time.now; }));
    await step(32);
    const s2 = await sc((sc) => ({ hp: sc.npc.hp, tox: sc.npc.toxinStacks, on: sc.slimeKit.onAcid('player', sc.npc.x, sc.npc.y) }));
    check('three hits: 36 and the floor, toxin, a puddle', hp0 - s2.hp >= 36 && hp0 - s2.hp < 54 && s2.tox >= 6 && s2.on, JSON.stringify(s2));
    await step(60);
    check('the barrel refills', await sc((sc) => sc.slimeKit.sides.player.ammo) === 3);
    const picks = [];
    for (const [dx, dy] of [[0, -100], [100, 0], [0, 100], [-100, 0]]) picks.push(await sc((sc, dx, dy) => { sc.slimeKit.doPoison('player', sc.player.x + dx, sc.player.y + dy); return sc.slimeKit.sides.player.loaded; }, dx, dy));
    check('wheel order', picks.join() === '0,1,2,3', picks.join());
    // Bomb shot into clusters.
    await sc((sc) => { sc.npc.setPosition(840, 320); sc.slimeKit.sides.player.loadedShots = 0; sc.slimeKit.sides.player.loaded = null; sc.slimeKit.doBomb('player', 840, 320); });
    await step(12);
    await sc((sc) => { const k = sc.slimeKit; const b = k.bombs[0]; k.doInject('player', b.x + 60, b.y); });
    await step(14);
    check('a shot bursts the bomb into 5', await sc((sc) => sc.slimeKit.bomblets.length) === 5);
    await step(90);
    // Burrow, bite, rain.
    await sc((sc) => { sc.player.setPosition(790, 320); sc.npc.setPosition(840, 320); sc.npc.toxinStacks = 40; sc.slimeKit.applyPoison('player', sc.npc, 3); });
    await step(5);
    await sc((sc) => { sc.npc.venomMeltingUntil = sc.time.now + 1000; }); await step(2);
    await sc((sc) => sc.slimeKit.doBurrow('player')); await step(10);
    check('burrowed: invincible, ×1.35, no skin without F+', await sc((sc) => sc.player.isInvincible && Math.abs(sc.slimeKit.getPlayerSpeedMult() - 1.35) < 0.001 && !sc.slimeKit.symptoms.selves.player.host));
    const h1 = await sc((sc) => { const h = sc.npc.hp; sc.slimeKit.surface('player'); return h; }); await step(3);
    const u = await sc((sc) => ({ hp: sc.npc.hp, tox: sc.npc.toxinStacks, melt: sc.npc.venomMeltingUntil - sc.time.now }));
    check('bite: 30, toxin ×1.25, Melting back to full', h1 - u.hp >= 30 && Math.abs(u.tox - 50) < 2.5 && u.melt > 7000, JSON.stringify(u));
    await sc((sc) => { sc.npc.hp = 400; sc.slimeKit.doApocalypse('player'); }); await step(70);
    check('rain lands on acid', await sc((sc) => sc.npc.hp) < 390);
  },

  async poisons() {
    await begin();
    // Disintegrating.
    await dose(0); await step(SECOND * 4 + 8); await shot('p-disintegrating');
    const a = await sc((sc) => ({ hp: sc.npc.hp, max: sc.npc.maxHp }));
    check('four chunks: 3 damage and 4 max health each', a.max === 384 && a.hp <= 384 && a.hp >= 380, JSON.stringify(a));
    await step(SECOND * 6);
    check('it wears off, the loss stays', await sc((sc) => sc.npc.maxHp) === 368 && await sc((sc) => sc.npc.venomRotUntil < sc.time.now), await sc((sc) => sc.npc.maxHp));
    await sc((sc) => { for (let i = 0; i < 60; i++) sc.slimeKit.symptoms.dropChunk('player', sc.npc); });
    check('never more than a fifth of max health', await sc((sc) => sc.npc.maxHp) === 320, await sc((sc) => sc.npc.maxHp));
    // Paralyzing.
    await begin();
    await sc((sc) => { sc.__casts = []; sc.npc.on('cast', (id) => sc.__casts.push(id)); });
    await dose(1); let warned = false, fits = 0, down = false, was = 0;
    for (let i = 0; i < 80; i++) {
      await step(8);
      const s = await sc((sc) => { const b = sc.slimeKit.symptoms.sick.get(sc.npc); const t = sc.time.now; return { w: t < b.warnUntil, f: t < b.fitUntil, u: b.fitUntil, walk: sc.npc.walkSpeedMult, dis: sc.npc.disarmedUntil > Date.now() }; });
      if (s.w && !warned) { warned = true; await shot('p-paralyzing-twitch'); }
      if (s.f && s.u !== was) { was = s.u; fits++; down = s.walk === 0; if (fits === 1) await shot('p-paralyzing-fit'); }
    }
    const casts = await sc((sc) => sc.__casts);
    check('a twitch, then two fits a dose, held still', warned && fits === 2 && down, JSON.stringify({ warned, fits, down }));
    check('each fit fires one of their abilities, not the ultimate', casts.length === 2 && await sc((sc) => sc.__casts.every((id) => sc.npc.element.abilities.find((a) => a.id === id)?.displayKey !== 'Q')), casts.join());
    check('walking again afterwards', await sc((sc) => sc.npc.walkSpeedMult) === 1);
    // Purging.
    await begin();
    await sc((sc) => { sc.npc.shieldCharges = 2; sc.npc.shieldHp = 40; });
    await dose(2); await step(50); await shot('p-purging');
    const v1 = await sc((sc) => ({ c: sc.npc.shieldCharges, h: sc.npc.shieldHp, acid: sc.slimeKit.sides.player.grid.count }));
    check('first heave: one positive effect and a spray of acid', v1.c === 1 && v1.h === 40 && v1.acid > 8, JSON.stringify(v1));
    await step(SECOND * 4 + 10);
    check('two more, two more gone', await sc((sc) => sc.npc.shieldCharges === 0 && sc.npc.shieldHp === 0));
    // Melting.
    await begin();
    const r0 = await sc((sc) => sc.npc.body.radius);
    await dose(3); await step(4);
    const m = await sc((sc) => ({ r: sc.npc.body.radius, w: sc.npc.walkSpeedMult }));
    for (let i = 0; i < 20; i++) { await sc((sc) => { sc.npc.setPosition(sc.npc.x + 8, 320); }); await step(4); }
    await sc((sc) => { sc.npc.setPosition(560, 320); }); await step(2); await shot('p-melting');
    check('goo: wider, slower, acid behind', m.r > r0 * 1.3 && m.w === 0.65 && await sc((sc) => sc.slimeKit.sides.player.grid.count) > 8, JSON.stringify({ r0, ...m }));
    await step(SECOND * 8);
    check('and back to itself after', await sc((sc) => sc.npc.body.radius) === r0 && await sc((sc) => sc.npc.walkSpeedMult) === 1);
  },

  async synergy() {
    await begin(['e']); await dose(0, 1); await step(20);
    const c0 = await sc((sc) => sc.npc.maxHp);
    await sc((sc) => sc.slimeKit.symptoms.tryFit('player', sc.npc)); await step(1); await shot('s-rot-para');
    check('Disintegrating + Paralyzing: a fit shakes 3 chunks loose', c0 - await sc((sc) => sc.npc.maxHp) === 12);
    await begin(['e']); await sc((sc) => { sc.player.hp = 50; }); await dose(0, 2); await step(50); await shot('s-rot-purge');
    const o = await sc((sc) => sc.slimeKit.symptoms.organs[0] ?? null);
    if (o) await sc((sc, x, y) => { sc.player.setPosition(x, y); }, o.x, o.y);
    await step(20);
    const ph = await sc((sc) => sc.player.hp);
    check('Disintegrating + Purging: an organ, eaten for 10', !!o && ph >= 60 && await sc((sc) => sc.slimeKit.symptoms.organs.length) === 0, ph);
    await begin(['e']); await dose(0, 3); await sc((sc) => { sc.npc.venomMeltingUntil = sc.time.now + 9000; });
    await step(SECOND + 26);
    check('Disintegrating + Melting: chunks land as pools', await sc((sc) => sc.slimeKit.symptoms.gibs.some((g) => g.pool && g.landed && sc.slimeKit.onAcid('player', g.x1, g.y1))));
    await shot('s-rot-melt');
    await begin(['e']); await dose(2, 1); await sc((sc) => { sc.npc.shieldHp = 200; sc.npc.weakHp = 200; }); const n0 = await sc((sc) => sc.slimeKit.grid('player').count);
    await sc((sc) => sc.slimeKit.symptoms.tryFit('player', sc.npc)); await step(2); await shot('s-para-purge');
    const pp = await sc((sc) => ({ c: sc.npc.shieldHp, w: sc.npc.weakHp, n: sc.slimeKit.grid('player').count }));
    check('Paralyzing + Purging: all round, one more effect gone', pp.c === 0 && pp.w > 0 && pp.n - n0 > 70, JSON.stringify({ n0, ...pp }));
    await begin(['e']); await sc((sc) => sc.slimeKit.addSplat('player', sc.npc.x, sc.npc.y, 60)); await dose(1, 3); await step(3);
    check('Paralyzing + Melting: sliding on acid', await sc((sc) => sc.npc.inkSlipUntil > Date.now()));
    await begin(['e']); await dose(2, 3); await step(50); await shot('s-purge-melt');
    check('Purging + Melting: acid 200px out', await sc((sc) => sc.slimeKit.onAcid('player', sc.npc.x - 200, sc.npc.y)));
    await begin([]); await dose(0, 2); await step(50);
    check('none of it without E+', await sc((sc) => sc.slimeKit.symptoms.organs.length) === 0);
  },

  async bombs() {
    const boom = async (kind) => {
      await begin(['r']);
      await sc((sc, kind) => { const k = sc.slimeKit; k.holdBomb('player'); k.loadPoison('player', kind); k.doBomb('player', sc.npc.x, sc.npc.y); }, kind);
      for (let i = 0; i < 120; i++) { await step(1); if (await sc((sc) => sc.slimeKit.bombs.length) === 0) break; }
    };
    await boom(0); const m0 = await sc((sc) => sc.npc.maxHp); await step(70); await shot('b-cloud');
    const m1 = await sc((sc) => sc.npc.maxHp); check('cloud: a chunk every half second', m0 - m1 === 8 && await sc((sc) => sc.npc.venomRotUntil) === 0, m0 - m1);
    await step(SECOND * 4); check('…for 4s', await sc((sc) => sc.slimeKit.symptoms.zones.length) === 0);
    await boom(1); await step(2); await shot('b-gas');
    check('nerve gas: a fit on the spot', await sc((sc) => sc.slimeKit.symptoms.sick.get(sc.npc)?.fitUntil > sc.time.now && sc.npc.walkSpeedMult === 0));
    check('fits are capped, whatever sets them off', await sc((sc) => sc.slimeKit.symptoms.tryFit('player', sc.npc)) === false);
    await boom(2);
    await sc((sc) => { const z = sc.slimeKit.symptoms.zones[0]; sc.npc.setPosition(z.x + 80, z.y); sc.npc.shieldHp = 200; sc.npc.weakHp = 200; });
    await step(25); await shot('b-heave'); const near = await sc((sc) => Math.abs(sc.npc.x - sc.slimeKit.symptoms.zones[0].x));
    await step(40); const far = await sc((sc) => ({ d: Math.round(sc.npc.x), c: sc.npc.shieldHp, w: sc.npc.weakHp }));
    check('the Heave: in, then out, one positive effect lighter', near < 25 && far.c === 0 && far.w > 0 && Math.abs(far.d - 560) > 60, JSON.stringify({ near, ...far }));
    await boom(3); await step(50); const w = await sc((sc) => sc.npc.walkSpeedMult); await shot('b-sinkhole'); await step(56); const stuck = await sc((sc) => sc.npc.walkSpeedMult); await step(90);
    check('sinkhole: slower, stuck, then let go', w < 0.75 && w > 0.2 && stuck === 0 && await sc((sc) => sc.npc.walkSpeedMult) === 1, JSON.stringify({ w, stuck }));
  },

  async self() {
    const inject = (...kinds) => sc((sc, kinds) => { const k = sc.slimeKit; for (const kind of kinds) { const s = k.sides.player; s.selfInjectAt = 0; s.ammo = 3; s.reloadUntil = 0; s.loaded = kind; s.loadedShots = 1; k.doSelfInject('player'); } }, kinds);
    // An enemy shot on its way at the venom from the right.
    const shootMe = async (y = 0) => { await sc((sc, y) => { const P = sc.slimeKit.arena.projectiles; const src = sc.npc; const ctx = sc.buildNpcContext(sc.player.x, sc.player.y + y); src.setPosition(sc.player.x + 160, sc.player.y); src.resetCooldown(src.element.abilities[0].id); src.element.abilities[0].cast(ctx); return P.getLength(); }, y); };
    await begin(['click']);
    await inject(0); await step(2);
    await sc((sc) => { sc.npc.setPosition(420, 320); sc.player.takeDamage(10); }); await step(3); await shot('c-loose-flesh');
    const n = await sc((sc) => sc.slimeKit.symptoms.crawlers.length); const tx = await sc((sc) => sc.npc.toxinStacks); await step(70);
    check('Loose Flesh: a hit sends a chunk, 4 toxin', n === 1 && await sc((sc) => sc.npc.toxinStacks) - tx >= 4, JSON.stringify({ n, tx }));
    await begin(['click']); await sc((sc) => { sc.player.maxHp = 500; sc.player.hp = 500; }); await inject(1); await step(2);
    const y0 = await sc((sc) => sc.player.y); await shootMe(); await step(26); await shot('c-twitch');
    const j = await sc((sc) => ({ y: sc.player.y, hp: sc.player.hp })); check('Twitch Reflex: jerks aside, the shot misses', Math.abs(j.y - y0) > 30 && j.hp === 500, JSON.stringify({ y0, ...j }));
    await begin(['click']); await sc((sc) => { sc.player.burningUntil = sc.time.now + 4000; sc.npc.setPosition(400, 320); }); await inject(2); await step(1);
    const b0 = await sc((sc) => ({ burn: sc.player.burningUntil, hp: sc.npc.hp })); await sc((sc) => sc.slimeKit.doInject('player', sc.npc.x, sc.npc.y)); await step(2); await shot('c-vomit');
    const b1 = await sc((sc) => ({ hp: sc.npc.hp, blobs: sc.slimeKit.blobs.length })); check('Projectile Vomit: cleansed, and Inject is a spray', b0.burn === 0 && b1.blobs === 0 && b0.hp - b1.hp >= 9, JSON.stringify({ ...b0, ...b1 }));
    await begin(['click']); await sc((sc) => { sc.player.maxHp = 500; sc.player.hp = 300; }); await inject(3); await step(40); await shot('c-goo');
    const g = await sc((sc) => ({ hp: sc.player.hp, spd: sc.slimeKit.getPlayerSpeedMult(), shot: sc.player.venomShotMult })); check('Goo Form: ×1.4 and healing on acid, half from shots', g.hp > 300 && Math.abs(g.spd - 1.4) < 0.001 && g.shot === 0.5, JSON.stringify(g));
    // Combos.
    await begin(['click', 'e']); await inject(0); await step(1); const e0 = await sc((sc) => sc.player.venomBoonUntil[0]); await inject(1); await step(1);
    check('a new boon adds 4s to the last', Math.abs(await sc((sc) => sc.player.venomBoonUntil[0]) - e0 - 4000) < 1200);
    await shootMe(); await step(26); check('Loose Flesh + Twitch: the jerk throws a fast chunk', await sc((sc) => sc.slimeKit.symptoms.crawlers.some((c) => c.speed === 360) || sc.npc.toxinStacks >= 4));
    await begin(['click', 'e']); await inject(0, 2); await step(1); await sc((sc) => sc.slimeKit.doInject('player', 560, 320)); check('Loose Flesh + Vomit: a chunk comes up', await sc((sc) => sc.slimeKit.symptoms.crawlers.length) === 1); await step(3); await shot('c-combo-flesh-vomit');
    await begin(['click', 'e']); await sc((sc) => { sc.npc.setPosition(420, 320); sc.player.maxHp = 500; sc.player.hp = 300; }); await inject(0, 3); await step(1); await sc((sc) => { sc.player.takeDamage(10); }); let home = false; for (let i = 0; i < 25; i++) { await step(4); home ||= await sc((sc) => sc.slimeKit.symptoms.crawlers.some((c) => c.home)); }
    check('Loose Flesh + Goo: it comes home', home);
    await begin(['click', 'e']); await inject(1, 2); await step(1); const a0 = await sc((sc) => sc.slimeKit.sides.player.grid.count); await shootMe(); await step(26); await shot('c-combo-twitch-vomit'); check('Twitch + Vomit: acid all round', await sc((sc) => sc.slimeKit.sides.player.grid.count) - a0 > 40);
    await begin(['click', 'e']); await inject(1, 3); await step(1); const q0 = await sc((sc) => sc.player.y); await shootMe(); await step(26); const q = await sc((sc) => ({ y: sc.player.y, left: sc.slimeKit.symptoms.selves.player.jerkAt - sc.time.now })); check('Twitch + Goo: further, and twice as often', Math.abs(q.y - q0) > 58 && q.left < 1000, JSON.stringify({ q0, ...q }));
    await begin(['click', 'e']); await inject(2, 3); await step(1); await sc((sc) => sc.slimeKit.doInject('player', 560, 320)); await step(2); await shot('c-combo-stream'); check('Vomit + Goo: a 290px stream', await sc((sc) => sc.slimeKit.onAcid('player', sc.player.x + 270, sc.player.y)));
  },

  async host() {
    await begin(['f']);
    await sc((sc) => { sc.npc.setPosition(520, 500); sc.slimeKit.doBurrow('player'); }); await step(8);
    const p = await sc((sc) => { const h = sc.slimeKit.symptoms.selves.player.host; const d = sc.slimeKit.npcDecoyTarget(); sc.player.setPosition(300, 200); return h && { x: h.x, y: h.y, dx: d.x, under: sc.slimeKit.isBurrowed('player') }; });
    check('a dive off acid leaves a skin, and bots go for it', !!p && p.under && p.dx === p.x, JSON.stringify(p)); await shot('h-host');
    await step(40); check('up after half a second, the skin still there', await sc((sc) => !sc.slimeKit.isBurrowed('player') && !!sc.slimeKit.symptoms.selves.player.host));
    await sc((sc) => { const h = sc.slimeKit.symptoms.selves.player.host; const a = sc.npc.element.abilities[0]; a.cast(sc.buildNpcContext(h.x, h.y)); });
    for (let i = 0; i < 12; i++) { await step(4); if (await sc((sc) => !sc.slimeKit.symptoms.selves.player.host)) break; } await step(2); await shot('h-burst');
    const r = await sc((sc) => { const t = sc.time.now, n = sc.npc; return { gone: !sc.slimeKit.symptoms.selves.player.host, on: [n.venomRotUntil, n.venomParalyzedUntil, n.purgedUntil, n.venomMeltingUntil].filter((u) => u > t).length }; });
    check('shot, it bursts and gives them one poison', r.gone && r.on === 1, JSON.stringify(r));
    await begin(['f']); await sc((sc) => { sc.npc.setPosition(700, 500); sc.slimeKit.doBurrow('player'); }); await step(SECOND * 4 + 6);
    check('left alone it goes after 4s', await sc((sc) => !sc.slimeKit.symptoms.selves.player.host));
  },

  async subject() {
    await begin(['r']);
    await sc((sc) => { const k = sc.slimeKit; k.addSplat('player', 420, 200, 40); k.side('player').shedReached = 1; k.tryShed('player', 430, 200); }); await step(30); await shot('t-subject');
    const s = await sc((sc) => sc.slimeKit.symptoms.subjectAt('player') && { y: sc.slimeKit.symptoms.subjectAt('player').y, left: sc.slimeKit.shedCharges('player') });
    check('grows from the acid at the aim, spending one', !!s && Math.abs(s.y - 200) < 45 && s.left === 0, JSON.stringify(s));
    await sc((sc) => { const k = sc.slimeKit, t = k.symptoms.subjectAt('player'); k.doInject('player', t.x, t.y); }); await step(30);
    check('a plain shot flies through', await sc((sc) => sc.npc.toxinStacks) === 0);
    await sc((sc) => { const k = sc.slimeKit, t = k.symptoms.subjectAt('player'); k.loadPoison('player', 3); k.doInject('player', t.x, t.y); }); await step(20); await shot('t-dosed');
    const l = await sc((sc) => sc.npc.venomMeltingUntil - sc.time.now);
    check('a poisoned one doses the real enemy for 4s', l > 3000 && l <= 4000, Math.round(l));
    await step(SECOND * 10); check('gone after 10s', await sc((sc) => sc.slimeKit.symptoms.subjectAt('player')) === null);
  },

  async bot() {
    // `banked` Test Subjects: with one standing, poison goes into it, so boons are watched for without any.
    const play = async (banked, rounds, tag) => {
      await startMatch('fire', 'slime', 3); await step(10);
      await sc((sc, banked) => { sc.player.maxHp = 9000; sc.player.hp = 9000; sc.npc.maxHp = 9000; sc.npc.hp = 4500; sc.hasNpcUpgrade = () => true; const m = sc.slimeKit; m.hasTestSubject = (o) => o === 'npc'; m.side('npc').shedReached = banked; m.side('npc').shedUsed = 0; if (!banked) m.shedCharges = () => 0; else delete m.shedCharges; }, banked);
      const seen = {};
      for (let i = 0; i < rounds; i++) {
        await step(8);
        Object.assign(seen, await sc((sc) => { const k = sc.slimeKit, y = k.symptoms, t = sc.time.now, p = sc.player, o = {};
          if (p.venomRotUntil > t) o.rot = 1; if (p.venomParalyzedUntil > t) o.para = 1; if (p.purgedUntil > t) o.purge = 1; if (p.venomMeltingUntil > t) o.melt = 1;
          if (k.bombs.some((b) => b.poison !== null)) o.filled = 1; if (y.selves.npc.host) o.host = 1; if (y.selves.npc.subject) o.subject = 1; if (y.selves.npc.subject?.dosed.some((d) => d > t)) o.dosed = 1;
          if (sc.npc.venomBoonUntil.some((u) => u > t)) o.boon = 1; if (sc.npc.venomBoonUntil.filter((u) => u > t).length > 1) o.combo = 1; if (y.sick.get(p)?.fits.length) o.fit = 1; return o; }));
        if (i === 60) await shot(tag);
      }
      return seen;
    };
    // Two matches with subjects: now and then the bot spends its first vial straight on the player instead.
    const seen = { ...await play(2, 110, 'z-bot-subject'), ...await play(2, 110, 'z-bot-subject2'), ...await play(0, 300, 'z-bot-boons') };
    for (const [k, what] of Object.entries({ filled: 'fills its bombs', host: 'leaves skins', subject: 'grows a subject', dosed: 'and poisons it', boon: 'injects itself', combo: 'stacks boons' })) check(`bot ${what}`, !!seen[k]);
    check('bot lands several poisons on the player', ['rot', 'para', 'purge', 'melt'].filter((k) => seen[k]).length >= 2, JSON.stringify(seen));
  },

  async net() {
    // The victim's half: what the venom's machine tells ours it did to our own fighter.
    await startMatch('fire', 'slime'); await step(10);
    await sc((sc) => { sc.npc.doAI = () => null; sc.player.maxHp = 400; sc.player.hp = 400; sc.player.shieldCharges = 2; sc.__casts = []; sc.player.on('cast', (id) => sc.__casts.push(id)); sc.player.netAuthoritativeDamage = true; });
    const tell = (id) => sc((sc, id) => sc.slimeKit.replayNet(id), id);
    await tell('acid-chip-4-1-1'); check('chunk: our max health', await sc((sc) => sc.player.maxHp) === 396);
    await tell('acid-vom-0-1-2'); await step(2); check('vomit: our shield, their organ', await sc((sc) => sc.player.shieldCharges === 1 && sc.slimeKit.symptoms.organs.length === 1));
    await tell('acid-organ-3'); check('organ eaten', await sc((sc) => sc.slimeKit.symptoms.organs.length) === 0);
    await tell('acid-twitch-4'); await tell('acid-fit-5'); await step(2); check('fit: our ability, then we are down', await sc((sc) => sc.__casts.length === 1 && sc.player.disarmedUntil > Date.now() && sc.player.walkSpeedMult === 0));
    await sc((sc) => { sc.player.venomRotUntil = sc.time.now + 5000; sc.player.purgedUntil = sc.time.now + 5000; }); await step(SECOND * 3);
    check('mirrored timers alone never double a chunk or a vomit', await sc((sc) => sc.player.maxHp === 396 && sc.player.shieldCharges === 1));
    // The venom's half: everything it decides goes out, and no two ids repeat.
    await begin(['e', 'f']);
    await sc((sc) => { sc.__sent = []; const api = sc.slimeKit.arena; Object.defineProperty(api, 'isOnline', { get: () => true, configurable: true }); Object.defineProperty(api, 'broadcast', { value: (id) => sc.__sent.push(id), configurable: true }); sc.npc.netGhost = true; });
    await dose(0, 1, 2); await step(SECOND * 4);
    const sent = await sc((sc) => sc.__sent), max = await sc((sc) => sc.npc.maxHp);
    check('chunks, twitch, fit and vomit are relayed once each', ['acid-chip', 'acid-twitch', 'acid-fit', 'acid-vom'].every((k) => sent.some((i) => i.startsWith(k))) && new Set(sent).size === sent.length, sent.length);
    check('the replica\'s max health is left to its own machine', max === 400, max);
  },
};

for (const [name, run] of Object.entries(PARTS)) {
  if (PART !== 'all' && PART !== name) continue;
  console.log(`\n[${name}]`);
  await run();
}
console.log(`\n${results.filter((r) => r.ok).length}/${results.length} passed, ${errors.length} page error(s)`);
await page.close();
if (process.env.CHROME) await browser.close(); else await browser.disconnect();
process.exit(results.every((r) => r.ok) && errors.length === 0 ? 0 : 1);
