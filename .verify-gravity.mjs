// Headless smoke test for the 2026-12-23 Gravity rework. Needs the dev server on :5173.
//   CHROME=/path/to/chrome-headless-shell LD_LIBRARY_PATH=... node .verify-gravity.mjs [screenshot-dir] [section]
// Sections (each stands alone, so they can run side by side): harvest [elements], basics, upgrades, jet, mastery, wiring, bot.
// With no section, all of them run in turn. Without CHROME it connects to a Chrome on :9222.
import puppeteer from './node_modules/puppeteer-core/lib/puppeteer/puppeteer-core.js';
const URL = process.env.URL ?? 'http://localhost:5173';
const SHOTS = process.argv[2] ?? null;
const ONLY = process.argv[3] ?? null;
const browser = process.env.CHROME
  ? await puppeteer.launch({ executablePath: process.env.CHROME, args: ['--no-sandbox', '--disable-dev-shm-usage', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'], defaultViewport: { width: 1280, height: 800 } })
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
  await ev(() => {
    window.game.loop.sleep(); window.__t = performance.now();
    // Software rendering is nearly all of the run time: only draw the frames that are photographed.
    const sm = window.game.scene;
    if (!sm.__draw) { sm.__draw = sm.render; sm.render = function (r) { if (window.__drawing) sm.__draw.call(sm, r); }; }
  });
}
/** Steps the game by hand. The kit reads Date.now() for stuns and floats, so that clock is stepped too. */
const step = (n) => ev((n) => {
  if (!window.__date) { window.__date = Date.now(); Date.now = () => Math.round(window.__date); }
  for (let i = 0; i < n; i++) { window.__t += 16; window.__date += 16; window.game.loop.step(window.__t); }
}, n);
const sc = (fn, ...a) => ev((src, ...a) => { const sc = window.game.scene.getScene('ArenaScene'); return (new Function('sc', 'k', ...a.map((_, i) => 'a' + i), 'return (' + src + ')(sc,k,' + a.map((_, i) => 'a' + i).join(',') + ')'))(sc, sc.kits.get('gravity'), ...a); }, fn.toString(), ...a);
const shot = async (name) => { if (SHOTS) { await ev(() => { window.__drawing = true; }); await step(1); await page.screenshot({ path: `${SHOTS}/${name}.png` }); await ev(() => { window.__drawing = false; }); } };
/** A bot that stands still and will not die. */
const dummy = () => sc((sc) => {
  sc.npc.doAI = () => { sc.npc.body.setVelocity(0, 0); return null; };
  sc.npc.speed = 0; sc.npc.maxHp = 50000; sc.npc.hp = 50000; sc.player.maxHp = 50000; sc.player.hp = 50000;
  sc.npc.setPosition(600, 320); sc.player.setPosition(300, 320);
});
/** Both back where a test wants them, with nothing left over from the last one. */
const place = async (px, py, nx, ny) => {
  await sc((sc, k, px, py, nx, ny) => {
    k.meteors = []; k.floats.forEach((_, f) => k.clearFloating(f)); k.walls.forEach((_, f) => k.releaseWall(f)); k.flights.clear();
    sc.npc.stunnedUntil = 0; sc.npc.highGravityUntil = 0;
    sc.player.body.reset(px, py); sc.npc.body.reset(nx, ny); k.plantAround('player');
  }, px, py, nx, ny);
  await step(3);
};
const hp = () => sc((sc) => sc.npc.hp);
const aim = (x, y) => sc((sc, k, x, y) => { k.aimPoint = (o) => (o === 'player' ? { x, y } : { x: sc.player.x, y: sc.player.y }); }, x, y);

/** A match against `el` with its summons standing at about (400, 320). Returns how many Harvest can see. */
async function summon(el) {
  await startMatch('gravity', el); await step(10); await dummy(); await step(5);
  await sc((sc, k) => { k.up = (o) => o === 'player'; });
  await place(300, 320, 480, 320);
  const look = () => sc((sc, k) => { let n = 0; k.api.graftSummons(400, 320, 100, 'player', (_x, _y, theirs) => { if (theirs) n++; }, true); return n; });
  // These two put theirs down somewhere of their own choosing: ask the kit for one here.
  await sc((sc, k, el) => {
    const kit = sc.kits.get(el);
    if (el === 'authority') kit.spawnProtestor('npc', 'thrower', { x: 400, y: 320 });
    if (el === 'debt') { kit.spawnHessians('npc', 1); kit.side('npc').squad.hitmen.forEach((h, i) => { h.x = 380 + i * 20; h.y = 320; }); }
  }, el);
  for (let i = 0; i < 5; i++) {
    await sc((sc, k, i) => { try { sc.npc.element.abilities[i].cast(sc.buildNpcContext(400, 300 + i * 10)); } catch (e) { void e; } }, i);
    for (let j = 0; j < 4; j++) { await step(8); const n = await look(); if (n) { await sc((sc) => sc.npc.body.reset(700, 520)); return n; } }
  }
  await step(130);
  const n = await look();
  await sc((sc) => sc.npc.body.reset(700, 520));
  return n;
}

const SECTIONS = {
  /** Every kit that learned to give up its summons for Harvest. */
  async harvest() {
    for (const el of (process.argv[4] ?? 'alkaline,authority,debt,gunpowder,nature,amber,creation,copper').split(',')) {
      const n = await summon(el);
      if (!n) { console.log(`  – ${el}: nothing in reach to try it on`); continue; }
      const r = await sc((sc, k) => {
        let spots = 0; const razed = k.api.purgeSummons(400, 320, 100, 'player', () => { spots++; });
        let left = 0; k.api.graftSummons(400, 320, 100, 'player', (_x, _y, theirs) => { if (theirs) left++; }, true);
        return { razed, spots, left };
      });
      await step(30);
      check(`${el}: uprooted, none left`, r.razed > 0 && r.spots === r.razed && r.left === 0, JSON.stringify({ n, ...r }));
    }
  },

  async basics() {
    await startMatch('gravity', 'fire');
    await step(10); await dummy(); await step(5);
    check('hovering on four claws', await sc((sc, k) => sc.player.airborne && sc.player.levitating && k.sides.player.claws.length === 4));
    await shot('01-stance');
    await place(300, 320, 600, 320);
    await sc((sc) => { sc.dKey.isDown = true; });
    await step(60);
    const w = await sc((sc) => { sc.dKey.isDown = false; return sc.player.x - 300; });
    check('walking only sways it', w > 4 && w < 25, `${w.toFixed(1)}px`);

    await place(300, 320, 480, 320);
    const h0 = await hp();
    await sc((sc, k) => k.doPierce('player', 540, 320));
    await step(8); await shot('02-pierce'); await step(8);
    const p1 = await sc((sc) => ({ hp: sc.npc.hp, slow: sc.npc.gravitySlowMult }));
    check('pierce hits and slows', h0 - p1.hp >= 11 && p1.slow < 0.7, JSON.stringify({ d: h0 - p1.hp, slow: p1.slow }));
    for (let i = 0; i < 3; i++) { await sc((sc, k) => k.doPierce('player', sc.player.x + 240, 320)); await step(26); }
    await step(30);
    const x4 = await sc((sc) => sc.player.x);
    check('four thrusts travel', x4 > 440, `x ${x4.toFixed(0)}`);
    await shot('03-travelled');
    await sc((sc) => { sc.player.body.reset(750, 500); });
    await step(40);
    const tp = await sc((sc) => ({ x: sc.player.x, y: sc.player.y }));
    check('a teleport is not undone', Math.hypot(tp.x - 750, tp.y - 500) < 25, JSON.stringify(tp));

    await place(300, 320, 600, 320);
    const h1 = await hp();
    await sc((sc, k) => k.doMeteor('player', 600, 320));
    await step(70);
    check('meteor still falling at 1.1s', (await hp()) === h1);
    await step(75);
    check('meteor lands for 24', h1 - (await hp()) >= 24, `${h1 - (await hp())}`);

    await place(300, 320, 420, 320);
    const h2 = await hp();
    await sc((sc, k) => { k.doMeteor('player', 400, 260); });
    await step(30);
    await sc((sc, k) => k.doReap('player', 420, 320));
    await step(5); await shot('04-reap'); await step(6);
    const r = await sc((sc, k) => ({ hp: sc.npc.hp, shards: k.meteors.filter((m) => m.kind === 'shard').length, whole: k.meteors.filter((m) => m.kind === 'meteor').length, fl: k.floats.has(sc.npc), x: sc.npc.x }));
    check('reap: 16 damage, floating, not thrown by the same swing', h2 - r.hp >= 16 && r.fl && Math.abs(r.x - 420) < 3, JSON.stringify(r));
    check('reap shattered the meteor into 7', r.shards === 7 && r.whole === 0);
    await sc((sc, k) => { k.meteors = []; });
    await step(8); await shot('05-floating');
    await sc((sc, k) => k.doPierce('player', 460, 320));
    await step(8); await shot('06-launched'); await step(60);
    const l = await sc((sc) => ({ x: sc.npc.x, right: sc.physics.world.bounds.right }));
    check('a hit throws a floating body to the wall', l.x > l.right - 60, JSON.stringify(l));
    await sc((sc, k) => { k.setFloating(sc.npc, 'player'); });
    await step(330);
    check('weightlessness ends after 5s', await sc((sc, k) => !k.floats.has(sc.npc) && !sc.npc.gravityFloatHit));

    await place(300, 320, 600, 320);
    const h3 = await hp();
    await sc((sc, k) => k.doSlam('player'));
    await step(3);
    await sc((sc) => { sc.wKey.isDown = true; }); await step(2);
    await sc((sc) => { sc.wKey.isDown = false; }); await step(40);
    const s = await sc((sc, k) => ({ y: sc.npc.y, top: sc.physics.world.bounds.top, hp: sc.npc.hp, w: k.walls.size }));
    check('slam throws up into the wall for 26, no wallbound without the upgrade', s.y < s.top + 60 && h3 - s.hp >= 26 && s.w === 0, JSON.stringify(s));
  },

  async upgrades() {
    await startMatch('gravity', 'metal');
    await step(10); await dummy(); await step(5);
    await sc((sc, k) => { k.up = (o) => o === 'player'; });
    // Click+
    await place(300, 320, 700, 320);
    await sc((sc) => { sc.wKey.isDown = true; }); await step(20);
    const wind = await sc((sc, k) => {
      const m = sc.npc.element; void m;
      const s = k.sides.player; return { up: Math.sin(s.windAng) < -0.9, live: s.windUntil > sc.time.now };
    });
    check('swaying up stirs a wind upward', wind.up && wind.live, JSON.stringify(wind));
    await shot('10-wind');
    await sc((sc) => { sc.wKey.isDown = false; });
    // E+
    await place(200, 320, 600, 320);
    let h = await hp();
    await sc((sc, k) => k.doMeteor('player', 600, 320)); await step(150);
    const dead = h - (await hp()); h = await hp();
    await sc((sc, k) => k.doMeteor('player', 600, 460)); await step(142); await shot('11-requiem'); await step(8);
    const far = h - (await hp());
    check('dead centre hits 2.2x, the shockwave reaches further for 6', dead >= 52 && far >= 6 && far < 12, JSON.stringify({ dead, far }));
    // F+
    await place(300, 320, 600, 320);
    await sc((sc, k) => { k.sides.player.slamVictim = sc.npc; k.fireSlam('player', 0); }); await step(40);
    const wb = await sc((sc, k) => ({ n: k.walls.size, side: k.walls.get(sc.npc)?.side, st: sc.npc.gravityWallUntil > Date.now() }));
    check('slammed right: held to the right wall', wb.n === 1 && wb.side === 'r' && wb.st, JSON.stringify(wb));
    await step(45);
    let out = 0, hopped = false; const right = await sc((sc) => sc.physics.world.bounds.right);
    for (let i = 0; i < 40; i++) { await step(5); const x = await sc((sc) => sc.npc.x); out = Math.max(out, right - x); if (right - x > 60) hopped = true; if (i === 12) await shot('12-wallbound'); }
    check('it hops, never leaves', hopped && out < 130, `${out.toFixed(0)}px at most`);
    await step(100);
    check('released after 5s', await sc((sc, k) => k.walls.size === 0 && sc.npc.gravityWallUntil === 0));
    // R+
    await place(300, 320, 700, 500);
    const got = await summon('steel');
    if (!got) { check('harvest: found a summon to try it on', false); return; }
    await shot('13-harvest-before');
    await sc((sc, k) => k.doReap('player', 420, 320)); await step(45);
    await shot('14-harvest-floating');
    const lf = await sc((sc, k) => { let left = 0; k.api.graftSummons(400, 320, 100, 'player', () => { left++; }, true); return { n: k.lifted.length, pic: k.lifted.filter((l) => l.img).length, left, fly: k.lifted.some((l) => l.flying) }; });
    check('harvest uproots and destroys them', lf.n > 0 && lf.left < got && !lf.fly, JSON.stringify({ got, ...lf }));
    await sc((sc, k) => { const l = k.lifted[0]; sc.npc.body.reset(700, l.y); }); await step(2);
    h = await hp();
    await sc((sc, k) => { k.sides.player.slamVictim = null; k.fireSlam('player', 0); }); await step(5);
    await shot('15-harvest-fired'); await step(40);
    check('slam fires the wreck into the enemy', h - (await hp()) >= 32 && (await sc((sc, k) => k.lifted.length)) === 0, `${h - (await hp())}`);
  },

  async jet() {
    await startMatch('gravity', 'fire');
    await step(10); await dummy(); await step(5);
    await place(250, 320, 650, 320); await aim(650, 320);
    let h = await hp();
    await sc((sc, k) => k.doUnbound('player'));
    await step(14); await shot('20-jet');
    const j = await sc((sc, k) => ({ x: sc.player.x, jet: !!k.sides.player.jet, red: k.sides.player.jet?.red, v: sc.player.body.velocity.length() }));
    check('jet flies at the cursor', j.jet && !j.red && j.x > 300 && j.v > 400, JSON.stringify(j));
    await step(20); await aim(650, 550); await step(12); await shot('21-jet-turn');
    let strikes = 0, bullets = 0;
    for (let i = 0; i < 20; i++) { await step(8); const c = await sc((sc, k) => ({ s: k.meteors.filter((m) => m.kind === 'strike').length, b: k.bullets.length })); strikes = Math.max(strikes, c.s); bullets = Math.max(bullets, c.b); if (c.s >= 4 && strikes === c.s) await shot('22-airstrike'); }
    check('guns and a 5-meteor airstrike', bullets > 0 && strikes === 5 && h - (await hp()) > 10, JSON.stringify({ strikes, bullets, dmg: h - (await hp()) }));
    // Someone in the air: rammed, rocketed, grounded.
    await sc((sc, k) => { k.strikes = []; k.meteors = []; k.sides.player.jet.strikeAt = Infinity; k.sides.player.jet.gunAt = Infinity; k.sides.player.jet.rocketAt = Infinity; sc.player.body.reset(400, 320); k.sides.player.jet.ang = 0; k.setFloating(sc.npc, 'player'); });
    await sc((sc) => sc.npc.body.reset(620, 320)); await aim(800, 320);
    h = await hp(); await step(24);
    check('ram: 40', h - (await hp()) >= 40, `${h - (await hp())}`);
    await sc((sc, k) => { k.flights.clear(); k.clearFloating(sc.npc); sc.npc.body.reset(500, 200); k.setFloating(sc.npc, 'player'); k.sides.player.jet.rocketAt = 0; });
    await step(4); await shot('23-rocket'); await step(50);
    const g = await sc((sc, k) => ({ fl: k.floats.has(sc.npc), hg: sc.npc.highGravityUntil > sc.time.now, aloft: k.isAloft(sc.npc) }));
    check('rocket grounds it', !g.fl && g.hg && !g.aloft, JSON.stringify(g));
    await step(500);
    check('jet ends in 8s, back on its claws', await sc((sc, k) => !k.sides.player.jet && k.sides.player.claws.length === 4));
    // Red
    await sc((sc, k) => { k.up = (o) => o === 'player'; });
    await place(250, 320, 650, 320); await aim(650, 330);
    await sc((sc, k) => k.doUnbound('player')); await step(10); await aim(650, 200); await step(16); await shot('24-red');
    let most = 0, shards = 0;
    for (let i = 0; i < 16; i++) { await step(8); const c = await sc((sc, k) => ({ s: k.meteors.filter((m) => m.kind === 'strike').length, h: k.meteors.filter((m) => m.kind === 'shard').length })); most = Math.max(most, c.s); shards = Math.max(shards, c.h); if (c.s >= 5 && c.s === most) await shot('25-red-strike'); }
    check('red airstrike is bigger, with shards', most > 5 && shards > 6, JSON.stringify({ most, shards }));
    await aim(500, 420);
    await sc((sc, k) => { k.sides.player.jet.until = sc.time.now; sc.npc.body.reset(560, 420); k.meteors = []; k.strikes = []; });
    h = await hp(); let up = true;
    for (let i = 0; i < 30 && up; i++) { await step(3); up = await sc((sc, k) => !!k.sides.player.jet); }
    await shot('26-crash'); await step(6);
    const c = await sc((sc) => ({ x: sc.player.x, y: sc.player.y }));
    check('crash lands on the cursor for 60', !up && h - (await hp()) >= 60 && Math.hypot(c.x - 500, c.y - 420) < 30, JSON.stringify({ ...c, d: h - (await hp()) }));
  },

  async mastery() {
    await startMatch('gravity', 'fire');
    await step(10); await dummy(); await step(5);
    await sc((sc, k) => { k.mastered = (o) => o === 'player'; k.bindSlot = (o) => (o === 'player' ? 'f' : null); });
    await place(300, 320, 640, 320); await aim(640, 320);
    const fire = () => sc((sc) => sc.npc.element.abilities[0].cast(sc.buildNpcContext(sc.player.x, sc.player.y)));
    const wait = async () => { for (let i = 0; i < 30; i++) { await step(4); if (await sc((sc, k) => !!k.sides.player.held)) return true; if (i % 10 === 9) await fire(); } return false; };
    await fire();
    check('catches the first shot', await wait());
    await step(22);
    const held = await sc((sc, k) => { const h = k.sides.player.held; return { mine: h.p.isFromPlayer, dmg: h.p.damage, behind: h.p.x < sc.player.x }; });
    check('held behind, ours now', held.mine && held.behind, JSON.stringify(held));
    await shot('30-held');
    let h = await hp();
    await sc((sc, k) => k.launchHeld('player', 0)); await step(6); await shot('31-thrown');
    const dm = await sc((sc, k) => k.released[0]?.p.damage);
    await step(50);
    check('thrown back at 4x', dm === Math.round(held.dmg * 4) && h - (await hp()) >= dm * 0.9, JSON.stringify({ dm, d: h - (await hp()) }));
    await step(100); await fire(); await wait(); await step(20);
    await sc((sc, k) => k.doReap('player', 640, 320)); await step(12); await shot('32-burst');
    const b = await sc((sc, k) => ({ n: k.released.length, dmg: k.released.map((r) => r.p.damage), held: !!k.sides.player.held }));
    check('reaped into five', b.n === 5 && !b.held, JSON.stringify(b));
    await step(60);
    // Apocalypse
    await place(200, 450, 640, 320);
    await sc((sc, k) => { k.sides.player.recatchAt = Infinity; k.pressApocalypse(); });
    await sc((sc, k) => { k.placeMark('player', 560, 260, 2); k.placeMark('player', 640, 320, 3); k.placeMark('player', 700, 400, 1); k.sides.player.tier = 3; });
    await step(4); await aim(420, 260); await step(4); await shot('33-planning');
    const pl = await sc((sc, k) => ({ held: k.meteors.filter((m) => m.held).length, left: k.sides.player.budget }));
    check('three placed out of the budget', pl.held === 3 && Math.abs(pl.left - 42) < 0.1, JSON.stringify(pl));
    await sc((sc, k) => k.pressApocalypse()); await step(70); await shot('34-falling'); await step(60);
    check('pattern remembered, on cooldown', await sc((sc, k) => k.sides.player.pattern?.length === 3 && !k.meteors.length && k.pressApocalypse() === false));
    await sc((sc, k) => { k.sides.player.skyReadyAt = 0; }); await aim(400, 300);
    await sc((sc, k) => k.pressApocalypse());
    const rp = await sc((sc, k) => { const m = k.meteors; return { n: m.length, cx: m.reduce((a, b) => a + b.x, 0) / m.length, cy: m.reduce((a, b) => a + b.y, 0) / m.length }; });
    check('repeat drops it round the cursor', rp.n === 3 && Math.abs(rp.cx - 400) < 2 && Math.abs(rp.cy - 300) < 2, JSON.stringify(rp));
    await step(150);
    // Massive
    await sc((sc, k) => { k.sides.player.skyReadyAt = 0; k.sides.player.pattern = null; sc.player.ultCharge = 10; k.pressApocalypse(); });
    const no = await sc((sc, k) => k.placeMark('player', 0, 0, 5));
    const yes = await sc((sc, k) => { sc.player.ultCharge = 60; const ok = k.placeMark('player', 0, 0, 5); return { ok, ult: sc.player.ultCharge, left: k.sides.player.budget }; });
    check('massive needs 25 ultimate and the whole bar', no === false && yes.ok && yes.ult === 35 && yes.left === 0, JSON.stringify(yes));
    await sc((sc, k) => { k.sides.player.tier = 5; }); await step(2); await shot('35-massive-plan');
    h = await hp(); await step(110); await shot('36-massive-falling'); await step(70);
    check('massive hits', h - (await hp()) >= 110, `${h - (await hp())}`);
  },

  /** The real save, keys, mouse and wheel. */
  async wiring() {
    await ev(async () => {
      const pd = await import('/src/data/PlayerData.ts');
      const { MASTERY_DEFS, isMasteryComplete } = await import('/src/data/Mastery.ts'); void MASTERY_DEFS;
      for (const [k, n] of [['pierceHits', 400], ['meteorsReaped', 60], ['floatLaunches', 40], ['jetRams', 15]]) pd.addMasteryStat('gravity', k, n);
      pd.setMasteryEnabled('gravity', true); pd.setMasteryBind('gravity', 'f', 'apocalypse');
      for (const s of ['click', 'e', 'r', 'f', 'q']) if (!pd.isUpgradeOwned('gravity', s)) pd.purchaseUpgrade('gravity', s);
      window.__done = isMasteryComplete('gravity');
    });
    await startMatch('gravity', 'fire'); await step(10); await dummy(); await step(5);
    const w = await sc((sc, k) => ({ done: window.__done, m: k.mastered('player'), bind: k.bindSlot('player'), ups: ['click', 'e', 'r', 'f', 'q'].filter((x) => k.up('player', x)).length, bars: k.api.abilityBars.map((b) => b.abilityId) }));
    check('save: mastery on, Apocalypse on F, five upgrades', w.done && w.m && w.bind === 'f' && w.ups === 5 && w.bars.includes('apocalypse'), JSON.stringify(w));
    await place(300, 320, 640, 320);
    await sc((sc, k) => { k.sides.player.recatchAt = Infinity; });
    const press = async (key) => { await page.keyboard.down(key); await step(2); await page.keyboard.up(key); await step(2); };
    await page.mouse.move(800, 300); await step(2);
    await press('e');
    check('E calls a meteor', (await sc((sc, k) => k.meteors.filter((m) => m.kind === 'meteor').length)) === 1);
    await page.mouse.down(); await step(80); await page.mouse.up(); await step(2);
    const x = await sc((sc) => sc.player.x);
    check('holding Click walks it along', x > 380, `x ${x.toFixed(0)}`);
    await press('f');
    check('F opens the plan', await sc((sc, k) => k.sides.player.placing));
    const t0 = await sc((sc, k) => k.sides.player.tier);
    await page.mouse.wheel({ deltaY: -100 }); await step(2);
    check('wheel sizes it', (await sc((sc, k) => k.sides.player.tier)) === t0 + 1);
    await page.mouse.click(700, 300, { delay: 20 }); await step(2);
    await page.mouse.down(); await step(2); await page.mouse.up(); await step(2);
    await shot('50-plan');
    const n = await sc((sc, k) => k.meteors.filter((m) => m.held).length);
    await press('f'); await step(5);
    check('Click places, F drops', n >= 1 && await sc((sc, k) => !k.sides.player.placing && k.sides.player.pattern?.length > 0), `${n} placed`);
    await sc((sc, k) => { k.sides.player.skyReadyAt = 0; });
    await page.mouse.down({ button: 'right' }); await step(2); await page.mouse.up({ button: 'right' }); await step(2);
    check('right-click plans again', await sc((sc, k) => k.sides.player.placing));
    await press('f'); await step(5);
    await press('r'); await step(3);
    check('R reaps', (await sc((sc) => sc.player.getCooldownRatio('grav-reap'))) < 1);
    await sc((sc) => { sc.player.ultCharge = 9999; });
    await press('q'); await step(5);
    check('Q takes off, red', await sc((sc, k) => !!k.sides.player.jet?.red));
    await step(20); await shot('51-jet');
    check('revert puts it back on its claws', await sc((sc, k) => { k.revertForms(sc.player); return !k.sides.player.jet && k.sides.player.claws.length === 4; }));
    // Everybody else is untouched by it.
    await startMatch('fire', 'water'); await step(60);
    check('nothing left behind in another match', await sc((sc, k) => !sc.player.airborne && !sc.npc.airborne && !k.playerAvatar && !k.bodyGfx));
  },

  async bot() {
    await startMatch('fire', 'gravity');
    await sc((sc, k) => {
      sc.player.maxHp = 50000; sc.player.hp = 50000; sc.npc.maxHp = 50000; sc.npc.hp = 50000;
      k.up = () => true; k.mastered = (o) => o === 'npc'; k.bindSlot = (o) => (o === 'npc' ? 'f' : null);
      window.__casts = {};
      for (const m of ['doPierce', 'doMeteor', 'doReap', 'doUnbound', 'botApocalypse', 'launchHeld', 'burstHeld', 'shatter', 'capture', 'floatStruck', 'crashLand']) {
        const o = k[m].bind(k); k[m] = (...a) => { window.__casts[m] = (window.__casts[m] ?? 0) + 1; return o(...a); };
      }
    });
    let path = 0, last = null;
    for (let i = 0; i < 40; i++) {
      if (i % 5 === 0) await sc((sc) => sc.player.element?.abilities?.[0]?.cast(sc.buildPlayerContext(sc.npc.x, sc.npc.y)));
      if (i === 20) await sc((sc) => { sc.npc.ultCharge = 9999; });
      await step(31);
      const p = await sc((sc) => ({ x: sc.npc.x, y: sc.npc.y }));
      if (last) path += Math.hypot(p.x - last.x, p.y - last.y); last = p;
      if (i === 8 || i === 24) await shot(`40-bot-${i}`);
    }
    const c = await ev(() => window.__casts);
    check('bot travels', path > 400, `${path.toFixed(0)}px`);
    check('bot plays its kit', c.doPierce > 5 && c.doMeteor > 1 && c.doReap > 0 && c.doUnbound > 0, JSON.stringify(c));
    check('player took damage', (await sc((sc) => sc.player.hp)) < 50000);
  },
};

for (const [name, run] of Object.entries(SECTIONS)) {
  if (ONLY && name !== ONLY) continue;
  console.log(`\n[${name}]`);
  try { await run(); } catch (e) { check(`${name} ran through`, false, e.message.slice(0, 300)); }
}
console.log(`\n${results.filter((r) => r.ok).length}/${results.length} passed, ${errors.length} page errors`);
await browser.close();
process.exit(results.every((r) => r.ok) && errors.length === 0 ? 0 : 1);
