// Headless check of the Glass fight in the real game. Parts are independent: run them side by side, as separate processes.
// Restart the dev server after editing src/boss/glass. `courses` needs no browser.
//   URL=http://localhost:5202 CHROME=... LD_LIBRARY_PATH=... node .verify-glass.mjs <part> [arg] [screenshot-dir]
//   courses            every course can be climbed, and how long and how hard it is
//   spot               walk to the door on the isle, E, the climb, and back
//   climb [element]    the keyboard climbs all four storeys
//   boss <win|lose>    the whole fight by keys and mouse; win takes [element] from ELEMENT=
//   look <climb|moves|end>   screenshots
//   sweep <k>/6        every element: moves, jumps the same, casts everything, lands on them, hurts them
import puppeteer from './node_modules/puppeteer-core/lib/puppeteer/puppeteer-core.js';
import { build } from 'esbuild';
const [PART = 'climb', ARG = '1', SHOTS = null] = process.argv.slice(2);
/**
 * Finds a way from one pane to the next by playing it ahead of time in the game's own movement: how long to wait, where to take
 * off, how long to hold SPACE. Runs here and, as text, in the page. Returns the keys for every 16 ms frame.
 */
function planner(M) {
  const DT = 0.016, copy = (b) => ({ ...b });
  const cutAt = (hz, b, t) => hz.some((h) => M.cuts(h, b.x, b.y, t));
  /** One try: walk to `from` on this pane, wait, jump, steer for the middle of the next. */
  function attempt(g, hz, b0, t0, a, z, o) {
    const landed = new Map(g.landed), gg = { panes: g.panes, landed, gone: g.gone }, b = copy(b0), keys = []; let t = t0, f = 0, stage = 0, jumped = 0, left = false;
    const tick = (k) => { keys.push(k); t += DT; if (k.jump && !left) b.asked = 0; left = k.jump; M.stepBody(b, k, DT, gg, t); return !cutAt(hz, b, t); };
    const toward = (x, slack) => { const d = x - b.x - b.vx * 0.045; return { left: d < -slack, right: d > slack, down: false, jump: false }; };
    for (; f < o.max; f++) {
      const A = M.paneAt(a, t), Z = M.paneAt(z, t), dir = Math.sign(Z.x + z.w / 2 - (A.x + a.w / 2)) || 1;
      if (stage === 0) {
        if (a.kind === 'bounce') { if (f * DT >= o.wait && t - (landed.get(a) ?? -9) < 0.02) { stage = 2; continue; } if (f * DT > o.wait + 2.4 || !tick(toward(A.x + a.w / 2, 4))) return null; continue; }
        const x = o.off === 'edge' ? (dir > 0 ? A.x + a.w - 5 : A.x + 5) : o.off === 'mid' ? A.x + a.w / 2 : dir > 0 ? A.x + a.w * 0.2 : A.x + a.w * 0.8;
        const d = Math.abs(b.x - x), wait = f * DT < o.wait;
        if (!b.on) { if (!tick(toward(x, 4))) return null; continue; }
        if (wait || d > 9) { if (f * DT > o.wait + 2.4) return null; if (!tick(toward(x, 4))) return null; continue; }
        stage = 1; jumped = t;
      }
      if (stage === 1) { if (!tick({ ...toward(Z.x + z.w / 2, 5), jump: true })) return null; stage = 2; continue; }
      const k = toward(Z.x + z.w / 2, 5); k.jump = t - jumped < o.hold; if (o.late && t - jumped < o.late) { k.left = k.right = false; }
      if (!tick(k)) return null;
      if (b.on === z || (z.kind === 'bounce' && landed.get(z) > t0)) {
        const end = { b: copy(b), t, keys, landed: new Map(landed) };
        for (let i = 0; i < 10; i++) if (z.kind !== 'bounce' && !tick(toward(M.paneAt(z, t).x + z.w / 2, 5))) return null;
        keys.length -= z.kind === 'bounce' ? 0 : 10; return end;
      }
      if (b.on && b.on !== a) return null;
      if (b.y > 640) return null;
    }
    return null;
  }
  function* ways(g, hz, b, t, a, z, waits = null) {
    let skip = -1;
    for (const wait of waits ?? Array.from({ length: 56 }, (_, i) => i * 0.1)) for (const off of ['edge', 'mid', 'far']) for (const late of [0, 0.14, 0.26]) for (const hold of [0.4, 0.22, 0.1]) {
      if (wait < skip) continue;
      const r = attempt(g, hz, b, t, a, z, { wait, off, hold, late, max: Math.ceil((wait + 4.5) / DT) }); if (r) { yield { ...r, wait }; skip = wait + 0.35; }
    }
  }
  const step = (...a) => ways(...a).next().value ?? null;
  /** The whole way up, going back and trying another moment when one leads nowhere. */
  function solve(g, hz, b, t, order, i = 0, budget = { n: 400 }) {
    if (i + 1 >= order.length) return [];
    let tries = 0;
    for (const r of ways(g, hz, b, t, order[i], order[i + 1])) {
      if (--budget.n < 0 || ++tries > 9) return null;
      const rest = solve({ ...g, landed: r.landed }, hz, r.b, r.t, order, i + 1, budget); if (rest) return [r, ...rest];
      budget.deep = Math.max(budget.deep ?? 0, i + 1);
    }
    budget.deep = Math.max(budget.deep ?? 0, i);
    return null;
  }
  /** How often a try begun at a random moment gets there first time without waiting: how hard a jump is. */
  function ease(g, hz, a, z) {
    let n = 0; const N = 24;
    for (let i = 0; i < N; i++) { const t = 20 + i * 0.77, p = M.paneAt(a, t), b = M.newBody(p.x + a.w / 2, p.y - M.FEET); b.on = a; if (step({ panes: g.panes, landed: new Map() }, hz, b, t, a, z, [0, 0.12])) n++; }
    return n / N;
  }
  return { step, ease, solve };
}

if (PART === 'courses') {
  const { mkdtempSync } = await import('node:fs'), out = mkdtempSync('/tmp/glass-') + '/c.mjs';
  await build({ stdin: { contents: "export * as M from './src/boss/glass/GlassMove.ts'; export * as C from './src/boss/glass/GlassCourses.ts';", resolveDir: process.cwd() }, bundle: true, format: 'esm', outfile: out, logLevel: 'error' });
  const { M, C } = await import(out), P = planner(M), check = (n, ok, d) => { if (!ok) process.exitCode = 1; console.log(ok ? '  ✓' : '  ✗', n, d); };
  const climb = (name, c, start, floor) => {
    const ground = { panes: [...(floor ?? []), ...c.panes], landed: new Map() }, order = c.way.map((i) => c.panes[i]); if (floor) order.unshift(floor[0]);
    let worst = 1, where = 0, total = 0, stuck = -1;
    for (const t0 of [10, 11.3, 13.9]) {
      const b = M.newBody(start.x, start.y), budget = { n: 400 }; ground.landed = new Map(); if (floor) order[0] = floor.find((p) => start.x >= p.x && start.x <= p.x + p.w) ?? floor[0]; b.on = order[0];
      const r = P.solve(ground, c.hazards, b, t0, order, 0, budget); if (!r) { stuck = budget.deep; break; } total = Math.max(total, r.at(-1).t - t0);
    }
    if (stuck < 0) for (let i = 0; i + 1 < order.length; i++) if (order[i].kind !== 'bounce') { const e = P.ease(ground, c.hazards, order[i], order[i + 1]); if (e < worst) { worst = e; where = i; } }
    check(name, stuck < 0, stuck >= 0 ? `no way from ${stuck} to ${stuck + 1}` : `${total.toFixed(1)}s, hardest jump ${where}→${where + 1} open ${Math.round(worst * 100)}% of the time`);
    return total;
  };
  let sum = 0; for (const s of C.STOREYS) sum += climb(s.name, s, s.start, null); console.log(`  the whole climb played perfectly: ${sum.toFixed(0)}s`);
  C.COURSES.forEach((three, ph) => three.forEach((c) => { const fl = ph === 2 ? C.BROKEN_FLOOR : C.SOUND_FLOOR, x = ph === 2 && c.name === 'the gallery' ? 400 : 100; climb(`${ph + 1} ${c.name}`, c, { x, y: C.FLOOR_Y - M.FEET }, fl); const p = c.panes[c.way.at(-1)], top = Array.from({ length: 60 }, (_, i) => i / 8).map((t) => M.paneAt(p, t)).reduce((a, q) => (q.x > a.x ? q : a)); if (top.y > 240 || C.STAND - 62 - (top.x + p.w) > 120) check('looks down on them', false, top); }));
  process.exit();
}

const browser = await puppeteer.launch({ executablePath: process.env.CHROME, args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'], defaultViewport: { width: 960, height: 640 }, protocolTimeout: 240000 });
let bad = 0; const seen = new Set();
const err = (s) => { const k = s.slice(0, 160); if (!seen.has(k)) { bad++; seen.add(k); console.log('  ✗', s.slice(0, 700)); } };
const check = (name, ok, d = '') => { if (!ok) bad++; console.log(ok ? '  ✓' : '  ✗', name, d === '' ? '' : JSON.stringify(d)); };
const page = await browser.newPage();
page.on('pageerror', (e) => err(`${e.message}\n${(e.stack || '').split('\n').slice(1, 6).join('\n')}`));
page.on('console', (m) => { if (m.type() === 'error' && !/404|Failed to load|WebSocket|ERR_/.test(m.text())) err(m.text()); });
await page.evaluateOnNewDocument(() => { const f = window.fetch.bind(window); window.fetch = (u, ...a) => (String(u?.url ?? u).includes('peerjs.com') ? Promise.reject(new Error('offline')) : f(u, ...a)); });
await page.goto(process.env.URL ?? 'http://localhost:5202', { waitUntil: 'load', timeout: 120000 });
await page.waitForFunction(() => window.game?.scene.getScenes(true).some((s) => s.scene.key === 'TitleScene'), { timeout: 120000 });
const ev = (f, ...a) => page.evaluate(f, ...a);
await ev(async () => {
  const im = (p) => import(/* @vite-ignore */ p);
  window.PD = await im('/src/data/PlayerData.ts'); window.IS = await im('/src/isles/IslesSave.ts'); window.P = await im('/src/potions/PotionSave.ts');
  window.M = await im('/src/boss/glass/GlassMove.ts'); window.CO = await im('/src/boss/glass/GlassCourses.ts'); window.SV = await im('/src/boss/glass/GlassSave.ts'); window.ROSTER = await im('/src/data/ElementRoster.ts');
  window.game.loop.sleep(); window.__t = performance.now(); const d0 = Date.now(), t0 = window.__t; Date.now = () => d0 + (window.__t - t0);
  window.SC = (k) => window.game.scene.getScene(k);
  IS.createSlot(0, 'Tester', 'fire'); IS.setActive(0); IS.setFlag('isles-prologue');
});
const step = (n, draw = false, ms = 16) => ev((n, draw, ms) => { const g = window.game; g.loop.callback = (draw ? g.step : g.headlessStep).bind(g); for (let i = 0; i < n; i++) { window.__t += ms; g.loop.step(window.__t); } }, n, draw, ms);
const settle = async (n = 5) => { for (let i = 0; i < n; i++) { await new Promise((r) => setTimeout(r, 90)); await step(6); } };
const shot = async (n) => { await step(1, true); if (SHOTS) await page.screenshot({ path: `${SHOTS}/${n}.png` }); };
const go = async (key, data) => { await ev((key, data) => { const m = window.game.scene; for (const s of m.getScenes(false).filter((s) => s.sys.isActive() || s.sys.isPaused())) m.stop(s.sys.settings.key); m.start(key, data); }, key, data); };

await ev((src) => { window.PLAN = eval(`(${src})`)(M); }, planner.toString());
const CODE = { left: 65, right: 68, down: 83, jump: 32 };
/** Into the tower: a storey, or 4 for the hall. */
const enter = async (el, storey) => { await ev((el, storey) => { PD.unlockElement(el); SV.startAt(storey); }, el, storey); await go('ArenaScene', { elementId: el, enemyElementId: 'fire', difficulty: 1, playerFocus: null, secret: { id: 'glass', area: 'dunesea', pos: { x: 1880, y: 1560 } } }); await step(4); await ev(() => { window.A = SC('ArenaScene'); window.B = A.secretBoss; window.S = B.stage; window.R = S.runner; }); };
/** Plays a list of keys, one entry a frame, through real key events. Stops early when `until` says so. */
const play = (keys, until = 'false') => ev((keys, until, CODE) => {
  const g = window.game, held = window.HELD ??= {}, stop = eval(`() => (${until})`); g.loop.callback = g.headlessStep.bind(g);
  const press = (k, on) => { if (!!held[k] === on) return; held[k] = on; window.dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { keyCode: CODE[k], which: CODE[k], bubbles: true })); };
  let i = 0; for (; i < keys.length; i++) { for (const k of Object.keys(CODE)) press(k, !!keys[i][k]); window.__t += 16; g.loop.step(window.__t); if (stop()) break; }
  return i;
}, keys, until, CODE);
const tap = async (k, n = 3) => { await page.keyboard.down(k); await step(n); await page.keyboard.up(k); await step(1); };
const none = (n) => Array.from({ length: n }, () => ({}));
const where = () => ev(() => ({ x: Math.round(R.b.x), y: Math.round(R.b.y), on: R.b.on ? S.ground.panes.indexOf(R.b.on) : -1, hp: Math.round(A.player.hp), t: +S.t.toFixed(2) }));

if (PART === 'spot') {
  await go('IsleWorldScene', { area: 'dunesea', pos: { x: 1700, y: 1470 } }); await settle(6);
  await ev(() => { IS.setFlag('cine-seen-dunesea'); window.IW = SC('IsleWorldScene'); }); await settle(4); await shot('spot-far');
  // On foot, by the keys.
  let near = null; for (let i = 0; i < 60 && !near; i++) { const p = await ev(() => [IW.px, IW.py]); await play(Array.from({ length: 8 }, () => ({ right: p[0] < 1872, left: p[0] > 1892, down: p[1] < 1532 }))); near = await ev(() => (Math.hypot(IW.px - 1880, IW.py - 1524) < 40 ? [IW.px, IW.py] : null)); }
  check('walked to the door', !!near, near ?? await ev(() => [IW.px, IW.py])); await play(none(4)); await shot('spot-door');
  await tap('e'); await settle(3); await step(30);
  const talk = async () => { for (let i = 0; i < 6 && !await ev(() => IW.dialogue.choiceTexts.length); i++) { await tap('e'); await step(40); } await step(20); };
  await talk(); await shot('spot-talk');
  const labels = () => ev(() => IW.dialogue.choiceTexts?.length ?? -1); check('a first visit offers the climb and nothing else', await labels() === 2, await labels());
  await tap('e'); await settle(6); await step(60); check('in the tower', await ev(() => SC('ArenaScene').sys.isActive() && !!SC('ArenaScene').secretBoss?.climb), await ev(() => window.game.scene.getScenes(true).map((q) => q.sys.settings.key)));
  // Beaten on the way: back to the door, nothing lost.
  await ev(() => { const A = SC('ArenaScene'); A.player.isInvincible = false; A.player.takeDamage(99999, { trueDamage: true }); }); await step(80); await settle(8);
  const at = await ev(() => { const w = SC('IsleWorldScene'); return w.sys.isActive() ? [w.px, w.py] : null; }); check('a loss puts you back at the door', at && Math.hypot(at[0] - 1880, at[1] - 1540) < 60, at);
  await ev(() => { IS.setFlag('glass-climbed'); IS.setFlag('glass-lantern-2'); window.IW = SC('IsleWorldScene'); }); await step(60); await tap('e'); await settle(3); await step(30); await talk(); await shot('spot-talk2'); check('later it offers the boss and the lantern', await labels() === 4, await labels());
  await tap('e'); await settle(6); await step(20); check('straight to them', await ev(() => !!SC('ArenaScene').secretBoss?.duel));
}

/** Up one storey or one course by keys alone, planning each jump from where the body really is. */
const ascend = async (order, tries = 60) => {
  for (let n = 0; n < tries; n++) {
    const got = await ev((order) => {
      const g = S.ground, b = R.b, i = order.findIndex((k) => (k === 'floor' ? b.on?.kind === 'floor' : g.panes[k] === b.on)); if (i === order.length - 1) return { top: true };
      if (!b.on) return { keys: [], air: true }; if (i < 0) return { keys: [], lost: true };
      const path = order.slice(i).map((k) => (k === 'floor' ? b.on : g.panes[k])), at = { ...b };
      const hz = [...S.hazards], r = PLAN.solve({ panes: g.panes, landed: new Map(g.landed), gone: undefined }, hz, at, S.t, path, 0, { n: 60 }); if (!r) return { keys: [], none: true, i };
      // A bounce cannot be paused on: take the next one with it.
      const keys = []; for (const [j, q] of r.entries()) { keys.push(...q.keys); if (path[j + 1].kind !== 'bounce') break; } return { keys, i };
    }, order);
    if (got.top) return n; if (!got.keys.length) { await play(none(12)); continue; } await play(got.keys, 'A.gameEnded');
  }
  return -1;
};
if (PART === 'climb') {
  const el = ARG === '1' ? 'fire' : ARG; await enter(el, 0); const t0 = await ev(() => S.t); let falls = 0;
  for (let k = 0; k < 4; k++) {
    check(`storey ${k + 1} begins`, await ev((k) => B.climb?.storey === k, k)); await play(none(24)); const way = await ev((k) => CO.STOREYS[k].way, k), hp = await ev(() => A.player.hp);
    const n = await ascend(way); falls += await ev((h) => (A.player.hp < h ? 1 : 0), hp); if (n < 0) { check(`storey ${k + 1} climbed`, false, await where()); await shot(`stuck-${k}`); break; }
    const door = await ev((k) => CO.STOREYS[k].door, k); for (let i = 0; i < 80 && await ev((k) => B.climb?.storey === k && !R.held, k); i++) { const p = await where(); await play([{ left: p.x > door.x + 6, right: p.x < door.x - 6 }]); }
    await play(none(24)); check(`storey ${k + 1} climbed`, true, await where());
  }
  check('at the top', await ev(() => !!B.duel)); check('remembered', await ev(() => IS.hasFlag('glass-climbed') && IS.hasFlag('glass-lantern-3'))); check('healed at the door', await ev(() => A.player.hp === A.player.maxHp)); console.log(`  ${(await ev(() => S.t) - t0).toFixed(0)}s, storeys that cost health: ${falls}`);
}

const aim = (x, y, down = false, right = false) => ev((x, y, down, right) => { const p = A.input.activePointer; for (const [k, v] of [['worldX', x], ['worldY', y], ['x', x], ['y', y]]) Object.defineProperty(p, k, { value: v, writable: true, configurable: true }); p.updateWorldPoint = () => p; p.isDown = down || right; p.primaryDown = down; p.buttons = (down ? 1 : 0) | (right ? 2 : 0); }, x, y, down, right);
if (PART === 'boss') {
  const el = process.env.ELEMENT ?? 'fire'; await enter(el, 4); const t0 = await ev(() => S.t); await play(none(60)); await shot(`boss-0`);
  if (ARG === 'lose') { let i = 0; for (; i < 400 && !await ev(() => A.gameEnded); i++) await play(none(60), 'A.gameEnded'); check('standing still loses', await ev(() => A.gameEnded && !B.duel.gone), { after: await ev(() => +S.t.toFixed(1)) }); await step(80); await settle(6); check('back on the isle, no shard', await ev(() => SC('IsleWorldScene').sys.isActive() && !PD.load?.().elementShards?.glass)); }
  else {
    let last = '', hits = 0, mended = 0; const told = [];
    for (let n = 0; n < 1500; n++) {
      const d = await ev(() => ({ mode: B.duel?.mode, phase: B.duel?.phase, hp: Math.round(A.npc.hp), me: Math.round(A.player.hp), max: A.player.maxHp, smashes: B.duel?.smashes, t: S.t, over: A.gameEnded })); if (d.over) break;
      if (d.me < d.max * 0.3) { mended++; await ev(() => { A.player.hp = A.player.maxHp; }); }
      if (`${d.mode}${d.phase}` !== last) { last = `${d.mode}${d.phase}`; if (d.mode === 'stun' || d.mode === 'turn') told.push(`${d.t.toFixed(0)}s ${last} boss ${d.hp} me ${d.me}`); }
      if (d.mode === 'fight') {
        await aim(480, 300);
        // One step at a time: up the course, and off the top of it onto their head.
        const got = await ev(() => {
          const q = B.duel, b = R.b, g = S.ground; if (!q.course || S.t - q.courseAt < 1.4) return { keys: 1 }; if (!b.on) return { keys: 1 };
          const way = q.course.way.map((i) => q.course.panes[i]), i = way.indexOf(b.on), a = q.anchors(), head = { x: a.head[0] - 30, y: a.top, w: 60, kind: 'slab' }, mid = (q) => q.x + q.w / 2, to = mid(way[0]), at = mid(b.on), between = i < 0 && b.on.kind === 'floor' ? g.panes.filter((q) => q !== b.on && q.kind === 'floor' && (mid(q) - at) * Math.sign(to - at) > 0 && Math.abs(mid(q) - at) < Math.abs(to - at) + q.w / 2).sort((u, v) => Math.abs(mid(u) - at) - Math.abs(mid(v) - at)) : [], path = [b.on, ...between, ...way.slice(i + 1), head], strikesOf = q.strikes;
          const hz = [...S.hazards], cut = M.cuts, r = PLAN.solve({ panes: [...g.panes, head], landed: new Map(g.landed) }, hz, { ...b }, S.t, path, 0, { n: 40 }); void strikesOf; void cut; if (!r) return { keys: 1, none: true };
          const keys = []; for (const [j, z] of r.entries()) { keys.push(...z.keys); if (path[j + 1].kind !== 'bounce') break; } return { list: keys };
        });
        if (got.list) await play(got.list, "A.gameEnded || B.duel.mode !== 'fight' || R.b.dazed > 0"); else await play(none(8));
        // Something is coming along the floor: jump it.
        if (await ev(() => R.b.on?.kind === 'floor' && B.duel.strikes.some((q) => q.kind === 'wave' && S.t > q.at - 0.05 && Math.abs(q.x + q.dir * q.speed * (S.t + 0.22 - q.at) - R.b.x) < q.speed * 0.16))) await play(Array.from({ length: 22 }, () => ({ jump: true })));
      } else if (d.mode === 'stun') {
        const a = await ev(() => ({ c: B.duel.anchors().chest, x: R.b.x, want: B.duel.x + B.duel.dir * 150 })); await aim(a.c[0], a.c[1] + 20, true);
        await play(Array.from({ length: 6 }, () => ({ left: a.x > a.want + 12, right: a.x < a.want - 12 }))); if (n % 5 === 0) for (const k of ['e', 'r', 'f', 'q']) await tap(k);
      } else { await aim(480, 300); await play(none(10)); }
      if (n % 60 === 7) await shot(`boss-${n}`);
    }
    hits = await ev(() => B.duel?.smashes); for (const l of told) console.log('   ', l); const t = await ev(() => S.t) - t0;
    check(`beaten with ${el}`, await ev(() => A.gameEnded && B.duel?.gone), { landings: hits, seconds: Math.round(t), mended }); await shot('boss-over'); await step(80); await settle(7); await step(120); await shot('boss-back');
    check('back on the isle with the shard', await ev(() => SC('IsleWorldScene').sys.isActive() && JSON.stringify(localStorage).includes('elementShards') && IS.hasFlag('glass-beaten')), await ev(() => { const k = Object.keys(localStorage).map((k) => localStorage[k]).join(); return k.match(/.{0,2}elementShards.{0,40}/)?.[0]; }));
  }
}
if (PART === 'look') {
  if (ARG === 'climb') for (let k = 0; k < 4; k++) { await enter('fire', k); await play(none(70)); await shot(`climb-${k}`); }
  if (ARG === 'moves') {
    await enter('fire', 4); await play(none(30)); await shot('duel-form'); await play(none(150)); await shot('duel-1'); await ev(() => { A.player.isInvincible = true; });
    for (const [p, list] of [[0, ['swing', 'slam', 'volley', 'fan', 'rain']], [1, ['swing', 'rain']], [2, ['slam', 'storm', 'swing']]]) {
      if (p) { await ev((p) => { const q = B.duel; q.ward = p === 1 ? 1500 : 700; q.set('shake'); q.knight.pose('spread'); }, p); await play(none(100)); await shot(`turn-${p}`); await play(none(190)); }
      for (const m of list) { await ev((m) => { const q = B.duel; q.strikes = []; q.jobs = []; q.nextMove = S.t + 99; q.strike(m); q.nextMove = S.t + 99; }, m); await play(none(46)); await shot(`p${p + 1}-${m}-a`); await play(none(32)); await shot(`p${p + 1}-${m}-b`); await play(none(110)); }
    }
  }
  if (ARG === 'end') {
    await enter('fire', 4); await play(none(260)); await ev(() => { A.player.isInvincible = true; B.duel.jobs = []; B.duel.strikes = []; B.duel.nextMove = S.t + 9; R.b.x = B.duel.x - 6; R.b.y = B.duel.anchors().top - 90; R.b.on = null; R.b.vy = 0; A.player.body.reset(R.b.x, R.b.y); }); await play(none(16)); await shot('smash'); await play(none(60)); await shot('stun'); const s = await ev(() => B.duel.modeAt);
    await play(none(600), "B.duel.mode !== 'stun'"); check('stunned for eight seconds', Math.abs(await ev(() => B.duel.modeAt) - s - 8) < 0.04, +(await ev(() => B.duel.modeAt) - s).toFixed(2)); await play(none(6)); await shot('wake'); await play(none(120));
    await ev(() => { B.duel.ward = 100; B.duel.smash(); }); await play(none(70)); await shot('die-1'); await play(none(62)); await shot('die-2'); await play(none(14)); await shot('die-3'); await play(none(60)); await shot('die-4');
  }
}
if (PART === 'sweep') {
  // Indirect damage: nothing to see from a few casts, and landings alone win. Savor and Astra do hurt a stunned Glass, but the ward test has spent their knives and mass.
  const slow = ['death', 'gluttony', 'passion', 'gas', 'rubber', 'gum', 'astra'], [k, of] = ARG.split('/').map(Number), all = await ev(() => Object.keys(ROSTER.ELEMENT_DATA_MAP)), mine = (process.env.ELEMENT ? process.env.ELEMENT.split(',') : all.filter((_, i) => i % of === k - 1)); console.log(`  ${mine.length} of ${all.length}`); let ref = null;
  for (const el of mine) {
    const was = bad; await enter(el, 4); await play(none(100)); const r = { el };
    const p0 = await where(); await play(Array.from({ length: 30 }, () => ({ right: true }))); const p1 = await where(); r.walk = p1.x - p0.x; await play(none(20));
    const f = await where(); let top = f.y; for (let i = 0; i < 40; i++) { await play([{ jump: true }]); top = Math.min(top, (await where()).y); } r.jump = f.y - top; await play(none(20)); ref ??= 117;
    // Everything the element has, aimed at them while nothing should work.
    const cast = async () => { const c = await ev(() => B.duel.anchors().chest); await aim(c[0], c[1], true); await play(none(14)); for (const q of ['e', 'r', 'f', 'q']) { await page.keyboard.down(q); await play(none(9)); await page.keyboard.up(q); await play(none(7)); } await aim(c[0], c[1], false); await play(none(5)); await aim(c[0], c[1], true); await play(none(20)); };
    await ev(() => { A.player.isInvincible = true; B.duel.nextMove = S.t + 999; }); const hp0 = await ev(() => A.npc.hp); await cast(); await cast(); r.warded = hp0 - await ev(() => A.npc.hp); r.at = await ev(() => Math.round(Math.hypot(A.player.x - R.b.x, A.player.y - R.b.y)));
    await aim(300, 300);
    // Again if something of their own (Justice's ring, Earth's rush) was still carrying them.
    for (r.tries = 0; r.tries < 4 && !r.smash; r.tries++) { await play(none(r.tries ? 200 : 20)); await ev(() => { R.put(B.duel.x - 8, B.duel.anchors().top - 80); R.max = 900; }); await play(none(40), "B.duel.mode === 'stun'"); r.smash = await ev(() => B.duel.mode === 'stun'); } await play(none(40)); const h1 = await ev(() => A.npc.hp);
    // Up close, as a player would be.
    await ev(() => { for (let i = 0; i < 1; i++) R.put(B.duel.x + B.duel.dir * 135, 540); }); for (let i = 0; i < 4 && await ev(() => B.duel.mode === 'stun'); i++) {
      await cast(); if (await ev((h) => A.npc.hp < h, h1)) continue;
      // Nothing yet: nearer, quick clicks, then one long hold let go.
      await ev(() => R.put(B.duel.x + B.duel.dir * 84, 540)); const c = await ev(() => B.duel.anchors().chest); for (let j = 0; j < 5; j++) { await aim(c[0], c[1] + 30, true); await play(none(3)); await aim(c[0], c[1] + 30, false); await play(none(9)); } await aim(c[0], c[1] + 30, true); await play(none(60)); await aim(c[0], c[1] + 30, false); await play(none(12));
    } r.dealt = Math.round(h1 - await ev(() => A.npc.hp)); r.mode = await ev(() => B.duel.mode + (A.gameEnded ? ' over' : ''));
    const fine = Math.abs(r.jump - ref) <= 12 && r.walk > 70 && r.warded === 0 && r.smash && (r.dealt > 0 || slow.includes(el)) && r.at < 60 && bad === was; if (!fine) { bad++; await shot(`sweep-${el}`); } console.log(fine ? '  ✓' : '  ✗', JSON.stringify(r)); await aim(300, 300);
  }
}
console.log(bad ? `✗ ${bad} wrong` : '✓ all right'); await browser.close(); process.exit(bad ? 1 : 0);
