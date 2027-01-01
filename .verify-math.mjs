// Headless test for Math. Needs the dev server, and Chrome on :9222 or a local shell in CHROME.
//   node .verify-math.mjs <base|rush|graph|exam|parts|bot|online|shots>   — parts share nothing: run them side by side.
import puppeteer from 'puppeteer-core';
const URL = process.env.URL ?? 'http://localhost:5173';
const part = process.argv[2] ?? 'base';
const defaultViewport = { width: 1280, height: 800 };
const browser = process.env.CHROME
  ? await puppeteer.launch({ executablePath: process.env.CHROME, defaultViewport, args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'] })
  : await puppeteer.connect({ browserURL: 'http://127.0.0.1:9222', defaultViewport });
const page = await browser.newPage();
const errors = [];
page.on('pageerror', (e) => { errors.push(e.message); console.log('PAGE EXC', e.message, (e.stack || '').split('\n').slice(1, 5).join(' | ')); });
await page.goto(URL, { waitUntil: 'load', timeout: 60000 });
await page.waitForFunction(() => window.game && window.game.loop.frame > 5, { timeout: 60000 });
await new Promise((r) => setTimeout(r, 800));
let failed = 0;
const check = (name, ok, detail = '') => { if (!ok) failed++; console.log(ok ? '  ✓' : '  ✗', name, detail); };

/** Start a fight and take the clock over. `up`: the player's upgrades; `npcUp`/`mastery` likewise. */
async function match(P, N, { up = [], npcUp = [], mastery = false, npcMastery = false, difficulty = 0, ai = false, seed = false } = {}) {
  await page.evaluate((P, N, difficulty) => {
    if (window.__realNow) Date.now = window.__realNow;
    for (const s of window.game.scene.getScenes(true)) window.game.scene.stop(s.sys.settings.key);
    window.game.loop.wake();
    window.game.scene.start('ArenaScene', { elementId: P, enemyElementId: N, difficulty });
  }, P, N, difficulty);
  await page.waitForFunction(() => { const s = window.game.scene.getScene('ArenaScene'); return s?.sys.isActive() && s.player?.active && s.mathKit; }, { timeout: 60000 });
  await new Promise((r) => setTimeout(r, 300));
  await page.evaluate((o) => {
    window.game.loop.sleep();
    window.__t = performance.now();
    window.__realNow ??= Date.now;
    const at = window.__realNow.call(Date), t0 = window.__t;
    Date.now = () => at + (window.__t - t0);
    const sc = window.sc = window.game.scene.getScene('ArenaScene');
    window.K = sc.mathKit; window.S = K.sides.player; window.N = K.sides.npc;
    window.step = (n) => { window.game.scene.render = () => { window.game.scene.isProcessing = false; }; for (let i = 0; i < n; i++) { window.__t += 16; window.game.loop.step(window.__t); } delete window.game.scene.render; };
    window.key = (k) => window.dispatchEvent(new KeyboardEvent('keydown', { key: k }));
    window.type = (n) => { for (const c of String(n)) key(c); };
    window.solve = () => type(S.problem.answer);
    window.put = (f, x, y) => { f.body.reset(x, y); K.knocks.clear(); };
    window.lost = (f, fn) => { const h = f.hp; fn(); return h - f.hp; };
    sc.activeUpgrades = o.up; sc.npcUpgrades = o.npcUp;
    if (o.mastery) { sc.magicMasteryOn = true; sc.masterySlotBinds = { shift: 'math-by-parts' }; }
    if (o.npcMastery) { sc.npcMasteryOn = true; sc.npcMasteryBinds = { shift: 'math-by-parts' }; }
    if (!o.ai) sc.npc.doAI = () => { sc.npc.body?.setVelocity(0, 0); return null; };
    sc.npc.maxHp = sc.npc.hp = 9000; sc.player.maxHp = sc.player.hp = 9000;
    window.B = sc.physics.world.bounds;
    window.aim = (x, y) => { const p = sc.input.activePointer; p.updateWorldPoint = () => {}; p.worldX = x; p.worldY = y; };
    aim(480, 320); step(5);
  }, { up, npcUp, mastery, npcMastery, ai });
}
const ev = (fn, ...a) => page.evaluate(fn, ...a);

const parts = {
  async base() {
    await match('magic', 'fire');
    let r = await ev(() => { solve(); const one = S.pillars; for (let i = 0; i < 5; i++) solve(); return { one, all: S.pillars }; });
    check('sums make pillars, five at most', r.one === 1 && r.all === 5, JSON.stringify(r));
    r = await ev(() => {
      const c = Array.from({ length: 5 }, (_, i) => K.pillarPos('player', i));
      return Math.max(...c.flatMap((a) => c.map((b) => Math.hypot(a.x - b.x, a.y - b.y))));
    });
    check('they clump', r < 32, `${r.toFixed(1)}px across`);
    for (const [name, orbit] of [['right', Math.PI], ['down', -Math.PI / 2], ['left', 0]]) {
      r = await ev((orbit) => {
        step(60); while (S.pillars < 5) solve();
        put(sc.npc, 480, 320); put(sc.player, 480, 560); aim(480, 320); step(1); S.orbit = orbit;
        const x = sc.npc.x, y = sc.npc.y;
        const dmg = lost(sc.npc, () => { K.doCrunch('player', 480, 320); step(40); });
        return { dmg, dx: Math.round(sc.npc.x - x), dy: Math.round(sc.npc.y - y) };
      }, orbit);
      const ok = name === 'right' ? r.dx > 100 && Math.abs(r.dy) < 25 : name === 'left' ? r.dx < -100 && Math.abs(r.dy) < 25 : r.dy > 100 && Math.abs(r.dx) < 25;
      check(`a full clump deals 80 and pushes ${name}`, r.dmg === 80 && ok, JSON.stringify(r));
    }
    r = await ev(() => { put(sc.npc, 480, 560); const a = lost(sc.npc, () => { K.doRate('player'); step(20); }); step(230); return { a, rush: S.rush, tang: K.tangents.length }; });
    check('no upgrade leaks in', r.a > 0 && r.rush === 0 && r.tang === 0, JSON.stringify(r));
  },
  async rush() {
    await match('magic', 'fire', { up: ['click'] });
    let r = await ev(() => { const out = []; for (let i = 0; i < 6; i++) { if (S.pillars >= 5) S.pillars = 0; solve(); step(50); out.push(+S.rush.toFixed(2)); } return out; });
    check('quick solves fill the bar and catch fire', r.at(-1) >= 0.7, r.join(' '));
    r = await ev(() => {
      put(sc.player, 480, 580); put(sc.npc, 200, 120); aim(200, 120);
      const d = lost(sc.npc, () => step(20)); aim(800, 500); const after = lost(sc.npc, () => step(140)); const later = lost(sc.npc, () => step(60)); return { d, after, later };
    });
    check('the cursor burns, and the burn wears off', r.d > 0 && r.after > 0 && r.later === 0, JSON.stringify(r));
    r = await ev(() => {
      S.pillars = 1; S.rush = 1; S.lastSolveAt = K.now; put(sc.npc, 480, 320); aim(480, 320); step(1); K.burns.clear(); S.rush = 1; S.hasAim = false;
      const d = lost(sc.npc, () => { K.doCrunch('player', 480, 320); S.rush = 0; step(30); });
      return { d, ache: sc.npc.mathHeadacheUntil > K.now };
    });
    check('a full-speed pillar deals 26 and gives a Headache', r.d === 26 && r.ache, JSON.stringify(r));
    r = await ev(() => {
      const tick = () => { S.degree = 2; put(sc.npc, 480, 560); S.rateUntil = 0; K.doRate('player'); return lost(sc.npc, () => { for (let i = 0; i < 4; i++) { put(sc.npc, 480, 560); step(4); } step(1); }); };
      S.rush = 0; const hurt = tick(); sc.npc.mathHeadacheUntil = 0; const plain = tick(); return { hurt, plain };
    });
    check('Headache adds 35% to Rate of Pain', r.plain === 6 && r.hurt === 8, JSON.stringify(r));
    r = await ev(() => { S.rateUntil = 0; S.rush = 1; S.lastSolveAt = K.now; S.pillars = 0; step(200); return S.rush; });
    check('the bar drains', r < 0.9 && r > 0.5, r.toFixed(2));
  },
  async graph() {
    await match('magic', 'fire', { up: ['e', 'r', 'f'] });
    let r = await ev(() => { put(sc.npc, 480, 180); const y = sc.npc.y; const d = lost(sc.npc, () => { K.doIntegrate('player'); step(70); }); return { d, dy: Math.round(sc.npc.y - y), left: K.tangents.length }; });
    check('Tangent hits for 18 and pushes away from the curve', r.d === 18 && r.dy < -60 && r.left === 0, JSON.stringify(r));
    r = await ev(() => {
      const ticks = []; K.doRate('player');
      for (let i = 0; i < 13; i++) ticks.push(lost(sc.npc, () => { for (let k = 0; k < 15; k++) { put(sc.npc, 480, 560); step(1); } }));
      return ticks;
    });
    check('Accumulation climbs', r.at(-2) > r[1] && r.at(-2) >= 10, r.join(' '));
    r = await ev(() => {
      step(60); S.degree = 2; K.doRate('player'); for (let i = 0; i < 100; i++) { put(sc.npc, 480, 560); step(1); }
      const n = S.accum.get(sc.npc); put(sc.npc, 480, 60); step(20); return { n, after: S.accum.get(sc.npc) ?? 0 };
    });
    check('and resets outside the red', r.n > 3 && r.after === 0, JSON.stringify(r));
    r = await ev(() => {
      step(230); S.degree = 2; S.morphAt = -9999; const y = K.curveY('player', B.centerX);
      put(sc.npc, B.centerX, y - 125); K.doDerive('player');
      const c = K.bombs.filter((b) => b.critical).length; let stun = false;
      const d = lost(sc.npc, () => { for (let i = 0; i < 45; i++) { step(1); stun ||= sc.npc.stunnedUntil > Date.now(); } });
      return { c, d, stun, deg: S.degree };
    });
    check('x² has one critical bomb: wide, 36, stuns', r.c === 1 && r.d >= 36 && r.stun && r.deg === 1, JSON.stringify(r));
    r = await ev(() => { step(120); K.doDerive('player'); const none = K.bombs.filter((b) => b.critical).length; step(120); K.doDerive('player'); const all = K.bombs.filter((b) => b.critical).length; step(120); return { none, all, deg: S.degree, left: K.bombs.length }; });
    check('y = x has none, y = 1 has nine', r.none === 0 && r.all === 9 && r.deg === 1 && r.left === 0, JSON.stringify(r));
  },
  async exam() {
    await match('magic', 'fire', { up: ['q'] });
    let r = await ev(() => { K.startExam('player'); step(20); const ex = K.exams.player; ex.rollAt = Infinity; const d = lost(sc.npc, () => type(ex.problems[0].answer)); return { slate: K.slateText.text, d, res: ex.results[0], beaten: ex.beaten, typed: S.typed }; });
    check('answering first fails them', r.d === 10 && r.res === false && r.beaten && r.typed === '', JSON.stringify(r));
    r = await ev(() => { step(50); const ex = K.exams.player; ex.rollAt = Infinity; key('Enter'); step(2); const t = K.slateText.text; solve(); return { t, sum: S.pillars, i: ex.index, res: ex.results[1] }; });
    check('Enter goes back to sums for that problem', r.sum === 1 && r.res === null, JSON.stringify(r));
    r = await ev(() => { const ex = K.exams.player; K.resolveExam(ex, true); step(50); ex.rollAt = Infinity; ex.problems[2] = { text: '3 − 15', answer: -12 }; const d = lost(sc.npc, () => type('-12')); return { d, res: ex.results[2] }; });
    check('negative answers can be typed', r.res === false && r.d === 15, JSON.stringify(r));
    await match('fire', 'magic', { npcUp: ['q'], difficulty: 5 });
    r = await ev(() => { K.startExam('npc'); step(20); const ex = K.exams.npc; const at = ex.raceAt - K.now; const d = lost(sc.player, () => step(Math.ceil(at / 16) + 5)); return { at: Math.round(at), d, beaten: ex.beaten, head: K.examTexts.npc.head.text }; });
    check('a bot scholar beats a slow human', r.d === 10 && r.beaten && r.at < 6900, JSON.stringify(r));
  },
  async parts() {
    await match('magic', 'fire', { mastery: true });
    let r = await ev(() => {
      const d = []; for (let i = 0; i < 2; i++) { step(80); while (S.pillars < 5) solve(); put(sc.npc, 480, 320); aim(480, 320); step(1); S.orbit = Math.PI; d.push(lost(sc.npc, () => { K.doCrunch('player', 480, 320); step(40); })); } return { d, m: K.playerAvatar.mastered };
    });
    check('one pillar in five crits (96)', r.d.every((v) => v === 96) && r.m, JSON.stringify(r));
    r = await ev(() => {
      const run = (hits) => { step(230); S.hits = hits; S.degree = 2; K.doRate('player'); const t = []; for (let i = 0; i < 6; i++) t.push(lost(sc.npc, () => { for (let k = 0; k < 15; k++) { put(sc.npc, 480, 560); step(1); } })); return { sum: t.reduce((a, b) => a + b), hits: S.hits }; };
      return { plain: run(1), crit: run(4) };
    });
    check('a whole Rate of Pain is one hit and crits entirely', r.crit.sum === r.plain.sum * 2 && r.plain.hits === 2 && r.crit.hits === 0, JSON.stringify(r));
    r = await ev(() => { step(230); S.hits = 4; S.degree = 2; put(sc.npc, 480, 330); const c = K; c.doDerive('player'); const cast = K.bombs[0].cast; step(120); return { crit: cast.crit, hits: S.hits }; });
    check('so does a whole Derivitize', r.crit === true && r.hits === 0, JSON.stringify(r));
    r = await ev(() => {
      S.degree = 1; S.morphAt = -9999; S.hits = 0; sc.player.resetCooldown('math-integrate'); put(sc.player, 480, 200); aim(700, 320); step(1);
      sc.masteryKey.isDown = true; sc.masteryKey._justDown = true; step(1); sc.masteryKey.isDown = false; step(30);
      const c = S.section; const inside = K.curveY('player', 700), out = K.curveY('player', 480);
      return { c: c && [c.x0, c.x1, c.degree], e: sc.player.getCooldownRatio('math-integrate'), bar: K.getPartsRatio(), inside, want: K.rungY('player', 2, 700), out: out === K.rungY('player', 1, 480), deg: S.degree };
    });
    check('C cuts a slab one rung up and spends Integrate', r.c?.[2] === 2 && r.e < 0.4 && r.bar < 0.2 && Math.abs(r.inside - r.want) < 1 && r.out && r.deg === 1, JSON.stringify(r));
    r = await ev(() => {
      const at = (x) => { S.rateUntil = 0; S.hits = 0; K.doRate('player'); return lost(sc.npc, () => { for (let i = 0; i < 17; i++) { put(sc.npc, x, 590); step(1); } }); };
      return { in: at(700), out: at(480) };
    });
    check('Rate of Pain burns 9 inside, 3 outside', r.in === 9 && r.out === 3, JSON.stringify(r));
    r = await ev(() => { S.rateUntil = 0; step(70); put(sc.npc, 700, 100); step(70); const mid = sc.npc.mathSlowMult; put(sc.npc, S.section.x1, 100); step(3); const on = sc.npc.mathSlowMult, sp = sc.npcSpeedMult; put(sc.npc, 300, 100); step(3); step(70); return { mid, on, sp, off: sc.npc.mathSlowMult }; });
    check('the bounds slow whoever touches them', r.mid === 1 && r.on === 0.35 && r.sp <= 0.36 && r.off === 1, JSON.stringify(r));
    r = await ev(() => { K.doDerive('player'); const s = S.section; step(100); return s; });
    check('Derivitize takes the slab with it', r === null);
  },
  async bot() {
    await match('fire', 'magic', { npcUp: ['click', 'e', 'r', 'f', 'q'], npcMastery: true, difficulty: 5, ai: true });
    const r = await ev(() => {
      const seen = { parts: 0, tang: 0, crit: 0, rushMax: 0, vol: 0, rate: 0, cast: {} };
      const wrap = (k, n) => { const f = K[k].bind(K); K[k] = (...a) => { seen[n]++; return f(...a); }; };
      wrap('doParts', 'parts'); wrap('fireTangent', 'tang'); wrap('doCrunch', 'vol'); wrap('doRate', 'rate');
      const d = K.doDerive.bind(K); K.doDerive = (o) => { d(o); seen.crit += K.bombs.filter((b) => b.critical).length; };
      const h = sc.player.hp;
      for (let i = 0; i < 2400; i++) { if (i % 90 === 0) sc.player.body.setVelocity(Math.cos(i) * 200, Math.sin(i * 1.7) * 200); step(1); sc.player.hp = Math.max(sc.player.hp, 3000); seen.rushMax = Math.max(seen.rushMax, N.rush); }
      return { ...seen, lost: h - sc.player.hp };
    });
    check('a Nightmare bot throws, burns, cuts slabs, fires tangents and gets fast', r.vol > 3 && r.rate > 0 && r.parts > 0 && r.tang > 0 && r.rushMax > 0.3, JSON.stringify(r));
  },
  // What a peer's relays do to us, without a peer: the arena is told it is online for the replay only.
  async online() {
    await match('fire', 'magic');
    const r = await ev(() => {
      const out = {};
      Object.defineProperty(sc, 'isOnline', { value: true, configurable: true, writable: true });
      try {
        K.replayNet('math-spd:80'); out.rush = N.rush;
        K.replayNet('math-pil:4'); K.replayNet('math-cur:300:200:0'); out.pil = N.pillars; out.x = N.aimX; out.orbit = N.orbit;
        K.replayNet('math-prt:200:2'); out.sec = [N.section.x0, N.section.x1, K.api.worldW];
        put(sc.player, 480, 320); K.replayNet('math-kn:-600:0:220'); out.kn = K.knocks.get(sc.player)?.vx;
        K.startExam('npc'); N.examSeed = 0; const ex = K.exams.npc; ex.askedAt = K.now; const h = sc.player.hp; K.replayNet('math-xc:0'); out.res = ex.results[0]; out.dmg = h - sc.player.hp;
      } finally { sc.isOnline = false; }
      return out;
    });
    check('relays land mirrored', r.rush === 0.8 && r.pil === 4 && r.x === 660 && Math.abs(r.orbit - Math.PI) < 0.01 && r.sec[0] === 665 && r.kn === 600, JSON.stringify(r));
    check('a beaten problem fails here, damage left to them', r.res === false && r.dmg === 0, JSON.stringify(r));
  },
  async shots() {
    const dir = process.env.OUT; const shot = (n) => page.screenshot({ path: `${dir}/${n}.png` });
    const draw = () => ev(() => { window.__t += 16; window.game.loop.step(window.__t); });
    await match('magic', 'fire', { up: ['click', 'e', 'r', 'f', 'q'], mastery: true });
    await ev(() => { put(sc.player, 300, 420); put(sc.npc, 640, 300); aim(640, 300); for (let i = 0; i < 4; i++) solve(); step(20); }); await draw(); await shot('clump');
    await ev(() => { S.rush = 1; S.lastSolveAt = K.now + 5000; S.pillars = 5; S.orbit = Math.PI; step(6); S.orbit = Math.PI; K.doCrunch('player', 640, 300); step(10); S.pillars = 5; }); await draw(); await shot('ablaze');
    await ev(() => { step(60); put(sc.npc, 700, 500); K.doParts('player', 700); K.doRate('player'); step(40); put(sc.npc, 700, 560); }); await draw(); await shot('parts');
    await ev(() => { S.rush = 0.4; S.rateUntil = 0; put(sc.npc, 480, 140); K.doIntegrate('player'); step(17); }); await draw(); await shot('tangent');
    await ev(() => { step(60); K.doDerive('player'); step(18); }); await draw(); await shot('critical');
    console.log('  shots in', dir);
  },
};
await parts[part]();
check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
console.log(`[${part}] ${failed ? failed + ' FAILED' : 'all passed'}`);
await page.close();
if (process.env.CHROME) await browser.close(); else await browser.disconnect();
process.exit(failed ? 1 : 0);
