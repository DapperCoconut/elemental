// Headless check of the invasion journeys in the real game. Needs the dev server on :5173. Parts are independent: run them as separate processes.
//   CHROME=... LD_LIBRARY_PATH=... node .verify-journeys.mjs <menu|screens|play|fair|legacy|coop|coop2|elements> [screenshot-dir] [from] [to] [isle] [party]
import puppeteer from './node_modules/puppeteer-core/lib/puppeteer/puppeteer-core.js';
const [PART = 'screens', SHOTS = null, FROM = '0', TO = '99', ISLE = 'fire', PARTY = '4'] = process.argv.slice(2);
const browser = await puppeteer.launch({ executablePath: process.env.CHROME, args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'], defaultViewport: { width: 1200, height: 800 } });
const page = await browser.newPage();
let bad = 0, where = 'boot'; const seen = new Set();
const err = (s) => { bad++; const k = s.slice(0, 160); if (!seen.has(k)) { seen.add(k); console.log(`  ✗ [${where}]`, s.slice(0, 700)); } };
page.on('pageerror', (e) => err(`${e.message}\n${(e.stack || '').split('\n').slice(1, 6).join('\n')}`));
page.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) err(m.text()); });
await page.goto(process.env.URL ?? 'http://localhost:5173', { waitUntil: 'load', timeout: 60000 });
await page.waitForFunction(() => window.game && window.game.loop.frame > 5, { timeout: 60000 });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), ev = (f, ...a) => page.evaluate(f, ...a);
const check = (name, ok, d = '') => { if (!ok) bad++; console.log(ok ? '  ✓' : '  ✗', name, d === '' ? '' : JSON.stringify(d)); };
await ev(() => { window.game.loop.sleep(); window.__t = performance.now(); });
const step = (n, draw = false) => ev((n, draw) => { const g = window.game; g.loop.callback = (draw ? g.step : g.headlessStep).bind(g); for (let i = 0; i < n; i++) { window.__t += 16; g.loop.step(window.__t); } }, n, draw);
const shot = async (n) => { if (SHOTS) { await step(2, true); await page.screenshot({ path: `${SHOTS}/${n}.png` }); } };
const go = async (key, data) => { await ev((key, data) => { for (const s of window.game.scene.getScenes(true)) window.game.scene.stop(s.sys.settings.key); window.game.scene.start(key, data); }, key, data); await step(4); };
const settle = async (n = 6) => { for (let i = 0; i < n; i++) { await sleep(110); await step(2); } };
const start = async (party = 4, el = 'fire') => {
  await go('ArenaScene', { elementId: el, mode: 'invasion', invasionDifficulty: 'normal', invasionMap: 'journey', invasionIsle: ISLE, invasionParty: party });
  await ev(() => { window.A = window.game.scene.getScene('ArenaScene'); window.K = window.A.invasionKit; window.D = window.K.journey; });
};
const st = () => ev(() => { const s = D.st; return { s: s.s, k: s.k, p: Math.round(s.p), t: Math.round(s.t), n: s.n, ex: s.ex, rt: s.rt, kl: s.kl, husks: K.livingHusks().length, hp: Math.round(A.player.hp), bots: D.party.list.map((c) => c.downed ? 'down' : Math.round(c.hp / c.maxHp * 100)).join() }; });

if (PART === 'menu') {
  await go('MenuScene', { mode: 'invasion' }); await settle(); await shot('menu-pick');
  await ev(() => { const s = window.game.scene.getScene('MenuScene'); s.playerChoice = 'fire'; s.phase = s.phases?.invasion ?? s.phase; });
  await ev(() => { const s = window.game.scene.getScene('MenuScene'); for (const o of s.phaseObjects) o.destroy(); s.phaseObjects = []; const el = { id: 'fire', name: 'Fire', emoji: '🔥' }; s.renderInvasionStartPhase(960, 640, 480, el); }); await settle(); await shot('menu-chart');
  const j = { isle: 'fire', section: 5, screen: 11, screens: 17, ms: 754000, kills: 143 };
  await go('GameOverScene', { playerWon: false, difficulty: 0, mode: 'invasion', wavesCompleted: 11, corruptShardsEarned: 88, invasionDifficulty: 'normal', journey: { ...j, escaped: false }, relaunch: { elementId: 'fire', mode: 'invasion', invasionMap: 'journey', invasionIsle: 'fire' } }); await settle(); await shot('over-lost');
  await go('GameOverScene', { playerWon: true, difficulty: 0, mode: 'invasion', wavesCompleted: 17, corruptShardsEarned: 288, invasionDifficulty: 'normal', journey: { ...j, section: 7, screen: 16, escaped: true } }); await settle(); await shot('over-won');
  check('menu', true);
}
if (PART === 'screens') {
  await start(); await step(30, false); await settle(3); if (FROM === '0') await shot('00-card');
  const n = await ev(() => D.screens.length);
  for (let i = +FROM; i < Math.min(n, +TO); i++) {
    where = `screen ${i}`;
    await ev((i) => { D.go(i); A.player.maxHp = A.player.hp = 9e5; }, i); await step(2);
    await ev(() => { D.st.c = 0; }); await sleep(700); await step(260); await sleep(300); await step(40);
    const id = await ev(() => D.def.id);
    check(`${i} ${id}`, true, await st()); await shot(`${String(i).padStart(2, '0')}-${id}`);
  }
}
if (PART === 'play') {
  // A tireless player: stands where the objective is, holds E, and the husks near them fall. Every step of every screen must finish by itself.
  await start(+PARTY); where = 'play';
  await ev((from) => { D.go(from); window.__bot = () => {
    const s = D.st, p = A.player, def = D.def; p.hp = p.maxHp = 9e4; if (!def || s.c < 0 || s.ex === 99) return;
    const step = D.step, th = s.th; let to = null, job = null; const near = (l) => l.sort((a, b) => Math.hypot(a[0] - p.x, a[1] - p.y) - Math.hypot(b[0] - p.x, b[1] - p.y))[0];
    const mine = D.carrying(0);
    if (s.ex) to = [def.exit.x, def.exit.y];
    else if (step) switch (step.kind) {
      case 'script': job = D.jobsFor({ id: 0, f: p, x: p.x, y: p.y, bot: false, hold: A.eKey.isDown, tap: false, rate: 1 })[0]; to = job ? [job.x, job.y] : null; break;
      case 'hold': to = step.at ? [step.at.x, step.at.y] : null; break;
      case 'work': case 'search': to = near(th.filter((q) => q[2] === 1)); break;
      case 'fetch': to = mine >= 0 ? [step.to.x, step.to.y] : near(th.filter((q) => q[2] === 3)); break;
      case 'relay': to = mine >= 0 ? near(th.filter((q, i) => i < step.at.length && q[2] === 1)) : [step.source.x, step.source.y]; break;
      case 'push': to = [th[0][0], th[0][1] + 44]; break; case 'ride': to = [step.pump.x, step.pump.y + 24]; break;
      case 'nests': case 'boss': { const h = K.livingHusks().filter((h) => h.variant.id.startsWith('jrn-n') || h.variant.id === 'jrn-captain')[0]; if (h) to = [h.x, h.y + 60]; } break;
      case 'guard': if (s.npc) to = [s.npc[0], s.npc[1] + 30]; break;
      default: break;
    }
    const fallen = D.party.list.find((c) => c.downed); if (fallen && !s.ex) to = [fallen.x, fallen.y];
    if (fallen && !s.ex) job = null; window.__held = !!to && Math.hypot(to[0] - p.x, to[1] - p.y) < 70; A.eKey.isDown = window.__held && (!job || !!job.work);
    if (to) { const nav = D.nav, g = nav.nearest(to[0], to[1]); let d; if (nav.sees(p.x, p.y, g.x, g.y)) { const l = Math.hypot(g.x - p.x, g.y - p.y) || 1; d = l < (job ? 5 : 8) ? { x: 0, y: 0 } : { x: (g.x - p.x) / l, y: (g.y - p.y) / l }; } else d = nav.dir(nav.field('t' + Math.round(g.x) + ',' + Math.round(g.y), [g], A.time.now), p.x, p.y) ?? { x: 0, y: 0 }; p.body.reset(p.x + d.x * 3.6, p.y + d.y * 3.6); }
    if ((window.__k = (window.__k ?? 0) + 1) % 24 === 0) { const h = K.livingHusks().sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0]; if (h && Math.hypot(h.x - p.x, h.y - p.y) < 210) h.takeForeignDamage(34); }
  }; A.events.on('update', window.__bot); }, +FROM);
  let last = '', stuck = 0; const t0 = Date.now(), log = new Map(); let sim = 0, lastAt = 0;
  while (Date.now() - t0 < 85000) {
    await step(100); sim += 1.6; const q = await st(), k = `${q.s}.${q.k}${q.ex ? 'x' : ''}`;
    if (q.s >= Math.min(+TO, await ev(() => D.screens.length))) { last = 'end'; break; }
    if (k !== last) { log.set(k, 0); if (last) console.log(`    ${last} took ${(sim - lastAt).toFixed(0)}s`); lastAt = sim; last = k; stuck = 0; } else if (++stuck === 6 && SHOTS && !q.ex) await shot(`play-${String(q.s).padStart(2, '0')}-${q.k}`); else if (stuck > 110) { check(`stuck at ${k}`, false, { ...q, at: await ev(() => ({ x: Math.round(A.player.x), y: Math.round(A.player.y), th: D.st.th, id: D.def.id, focus: D.focus, held: D.held, v: D.st.v, bots: D.party.list.map((c, i) => [Math.round(c.x), Math.round(c.y), D.takenJobs?.get(10 + i) ?? null]) })) }); await shot(`stuck-${k}`); break; }
  }
  check(`played to ${last}`, last === 'end', { simulated: Math.round(sim), ...(await st()), retries: await ev(() => D.st.rt) });
}
if (PART === 'fair') {
  // A middling player with their own health: hits what is close, backs off when crowded, does the objective. Reports where they fall.
  await start(+PARTY); where = 'fair';
  await ev((from) => { D.go(from); window.__log = {}; window.__bot = () => {
    const s = D.st, p = A.player, def = D.def; if (!def || s.c < 0 || s.ex === 99) return; const id = def.id, L = (window.__log[id] ??= { secs: 0, downs: 0, lost: 0, botDowns: 0, rt: s.rt });
    L.secs += 0.016; L.rt = s.rt; if (window.__hp > p.hp) L.lost += window.__hp - p.hp; window.__hp = p.hp;
    const dn = p.downed || D.party.isPlayerDowned; if (dn && !window.__dn) L.downs++; window.__dn = dn; const bd = D.party.list.filter((c) => c.downed).length; if (bd > (window.__bd ?? 0)) L.botDowns += bd - window.__bd; window.__bd = bd;
    if (dn || p.hp <= 0) { A.eKey.isDown = false; return; }
    const step = D.step, th = s.th; let job = null; const near = (l) => l.sort((a, b) => Math.hypot(a[0] - p.x, a[1] - p.y) - Math.hypot(b[0] - p.x, b[1] - p.y))[0], mine = D.carrying(0); let to = null;
    if (s.ex) to = [def.exit.x, def.exit.y];
    else if (step) switch (step.kind) {
      case 'script': job = D.jobsFor({ id: 0, f: p, x: p.x, y: p.y, bot: false, hold: A.eKey.isDown, tap: false, rate: 1 })[0]; to = job ? [job.x, job.y] : null; break;
      case 'hold': to = step.at ? [step.at.x, step.at.y] : null; break; case 'work': case 'search': to = near(th.filter((q) => q[2] === 1)); break;
      case 'fetch': to = mine >= 0 ? [step.to.x, step.to.y] : near(th.filter((q) => q[2] === 3)); break;
      case 'relay': to = mine >= 0 ? near(th.filter((q, i) => i < step.at.length && q[2] === 1)) : [step.source.x, step.source.y]; break;
      case 'push': to = [th[0][0], th[0][1] + 44]; break; case 'ride': to = [step.pump.x, step.pump.y + 24]; break; case 'guard': if (s.npc) to = [s.npc[0], s.npc[1] + 34]; break;
      case 'nests': { const h = K.livingHusks().find((h) => h.variant.id === 'jrn-nest'); if (h) to = [h.x, h.y + 100]; } break; case 'stand': to = [600, 400]; break; default: break;
    }
    const cr = (def.crates ?? []).map((c, i) => [c.x, c.y, i]).filter((c) => !(s.m[0] & (1 << c[2]))); if (p.hp < p.maxHp * 0.45 && cr.length) to = near(cr); const fallen = D.party.list.find((c) => c.downed); if (fallen && !s.ex && p.hp > p.maxHp * 0.4) to = [fallen.x, fallen.y];
    const husks = K.livingHusks().sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y)), h = husks[0], hd = h ? Math.hypot(h.x - p.x, h.y - p.y) : 999;
    if (to && (cr.some((c) => c[0] === to[0] && c[1] === to[1]) || (fallen && to[0] === fallen.x))) job = null; const doing = !!to && Math.hypot(to[0] - p.x, to[1] - p.y) < (job ? Math.min(job.near ?? 34, 40) : s.ex || step?.kind === 'push' ? 24 : 56); A.eKey.isDown = doing && (!job || !!job.work) && !(hd < 60 && p.hp < p.maxHp * 0.5);
    let d = { x: 0, y: 0 }; const nav = D.nav;
    if (hd < 74 && !doing && h.variant.id !== 'jrn-nest') d = { x: (p.x - h.x) / hd, y: (p.y - h.y) / hd };
    else if (to && !doing) { const g = nav.nearest(to[0], to[1]); if (nav.sees(p.x, p.y, g.x, g.y)) { const l = Math.hypot(g.x - p.x, g.y - p.y) || 1; if (l > 8) d = { x: (g.x - p.x) / l, y: (g.y - p.y) / l }; } else d = nav.dir(nav.field('t' + Math.round(g.x) + ',' + Math.round(g.y), [g], A.time.now), p.x, p.y) ?? d; }
    const nx = p.x + d.x * 3.2, ny = p.y + d.y * 3.2; if (!D.dangerAt(nx, ny) || D.dangerAt(p.x, p.y)) p.body.reset(nx, ny);
    const n = (window.__k = (window.__k ?? 0) + 1); if (h && n % 26 === 0 && hd < 340) h.takeForeignDamage(22); if (h && n % 380 === 0 && hd < 300) for (const q of husks) if (Math.hypot(q.x - h.x, q.y - h.y) < 110) q.takeForeignDamage(60);
  }; A.events.on('update', window.__bot); }, +FROM);
  const t0 = Date.now(); let q; while (Date.now() - t0 < 62000) { await step(100); q = await st(); if (q.s >= +TO || !(await ev(() => window.game.scene.isActive('ArenaScene') && !A.gameEnded))) break; }
  console.table(await ev(() => Object.fromEntries(Object.entries(window.__log).map(([k, v]) => [k, { ...v, secs: Math.round(v.secs), lost: Math.round(v.lost) }])))); check('fair run', true, q);
}
if (PART === 'coop') {
  // Two pages, joined by a pretend wire: no broker, nothing leaves this machine.
  const g = await browser.newPage(); g.on('pageerror', (e) => err(`GUEST ${e.message}\n${(e.stack || '').split('\n').slice(1, 6).join('\n')}`)); g.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) err('GUEST ' + m.text()); });
  await g.goto(process.env.URL ?? 'http://localhost:5173', { waitUntil: 'load', timeout: 60000 }); await g.waitForFunction(() => window.game && window.game.loop.frame > 5, { timeout: 60000 });
  const wire = (p, host) => p.evaluate(async (host) => {
    window.game.loop.sleep(); window.__t = performance.now(); const { Net } = await import('/src/network/NetworkManager.ts'); window.Net = Net; window.__out = []; window.__on = {};
    const conn = { open: true, send: (m) => window.__out.push(JSON.parse(JSON.stringify(m))), on: (k, f) => { window.__on[k] = f; }, close() {} };
    Net.peer = { destroyed: false, destroy() {} }; Net.isHost = host; Net.mySlot = 0; Net.slots = [0]; Net.adoptConnection(conn, host ? 1 : 0); window.__on.open();
  }, host);
  await wire(page, true); await wire(g, false);
  const pump = async () => { for (const [a, b] of [[page, g], [g, page]]) { const m = await a.evaluate(() => window.__out.splice(0)); if (m.length) await b.evaluate((m) => { for (const x of m) window.__on.data(x); }, m); } };
  const run = async (n) => { for (let i = 0; i < n; i += 5) { await Promise.all([page, g].map((p) => p.evaluate(() => { const G = window.game; G.loop.callback = G.headlessStep.bind(G); for (let k = 0; k < 5; k++) { window.__t += 16; G.loop.step(window.__t); } }))); await pump(); } };
  await pump(); await pump(); check('joined', await g.evaluate(() => Net.mySlot === 1 && Net.connected));
  const data = (host) => ({ elementId: host ? 'fire' : 'water', enemyElementId: host ? 'water' : 'fire', difficulty: 3, mode: 'invasion', invasionDifficulty: 'normal', invasionMap: 'journey', invasionIsle: ISLE, invasionParty: 3, online: { isHost: host, npcUpgrades: [], npcMasteryBinds: {}, npcMasteryOn: false, npcSkin: null, mySlot: host ? 0 : 1, npcSlot: host ? 1 : 0, extraAllies: [] } });
  for (const [p, h] of [[page, true], [g, false]]) await p.evaluate((d) => { for (const s of window.game.scene.getScenes(true)) window.game.scene.stop(s.sys.settings.key); window.game.scene.start('ArenaScene', d); }, data(h));
  await run(30);
  await page.evaluate(() => { window.A = window.game.scene.getScene('ArenaScene'); window.K = A.invasionKit; window.D = K.journey; }); await g.evaluate(() => { window.A = window.game.scene.getScene('ArenaScene'); window.K = A.invasionKit; window.J = A.invasionCoopKit.guestJourney; });
  const both = async () => ({ h: await page.evaluate(() => ({ s: D.st.s, k: D.st.k, rt: D.st.rt, husks: K.livingHusks().length, x: A.player.x | 0, dn: A.player.downed, c: D.st.c | 0 })), g: await g.evaluate(() => ({ s: J?.st.s, k: J?.st.k, rt: J?.st.rt, husks: K.livingHusks().length, bots: J?.bots.length, x: A.player.x | 0, y: A.player.y | 0, dn: A.player.downed, c: J?.st.c | 0 })) });
  const to = async (i) => { where = `coop ${i}`; await page.evaluate((i) => { D.go(i); D.st.c = -100; A.player.hp = A.player.maxHp = 9e4; }, i); await run(60); await g.evaluate(() => { A.player.hp = A.player.maxHp = 9e4; }); await run(120); const q = await both(); check(`screen ${i} on both`, q.g.s === i && q.g.k === q.h.k && q.g.bots === 1, q); };
  await to(3); if (SHOTS) { await g.evaluate(() => { const G = window.game; G.loop.callback = G.step.bind(G); for (let i = 0; i < 2; i++) G.loop.step(window.__t += 16); }); await g.bringToFront(); await g.screenshot({ path: `${SHOTS}/guest-3.png` }); }
  // The guest carries a keg.
  await g.evaluate(() => { const q = J.st.th.find((t) => t[2] === 3); A.player.body.reset(q[0], q[1] + 16); }); await run(20); await g.evaluate(() => { A.eKey.isDown = true; }); await run(40); check('guest lifts', await page.evaluate(() => D.carrying(1) >= 0)); await g.evaluate(() => { A.eKey.isDown = false; const t = J.step.to; A.player.body.reset(t.x, t.y); }); await run(40); check('guest delivers', await page.evaluate(() => D.st.n[0] >= 1), await page.evaluate(() => D.st.n));
  await to(7);
  await g.evaluate(() => { const q = J.st.th.find((t) => t[2] === 1); A.player.body.reset(q[0], q[1] + 20); }); await run(15); await g.evaluate(() => { A.eKey.isDown = true; }); const before = await page.evaluate(() => D.st.p); await run(60); check('guest works a pylon', (await page.evaluate(() => D.st.p)) > before, [before, await page.evaluate(() => D.st.p)]); await g.evaluate(() => { A.eKey.isDown = false; });
  await g.evaluate(() => { A.player.constructor.asNonAllyDamage(() => A.player.takeDamage(1e9)); }); await run(10); check('guest falls', (await both()).g.dn, (await both()).g); await run(700); check('guest is picked up', !(await both()).g.dn, (await both()).g);
  await g.evaluate(() => { A.player.constructor.asNonAllyDamage(() => A.player.takeDamage(1e9)); }); await page.evaluate(() => { A.player.constructor.asNonAllyDamage(() => A.player.takeDamage(1e9)); for (const c of D.party.list) c.takeDamage(1e9); }); await run(160); const w = await both(); check('all fall: the section again, both standing', w.h.rt === 1 && w.g.rt === 1 && !w.h.dn && !w.g.dn && w.g.s === w.h.s, w);
  await to(16); if (SHOTS) { await g.evaluate(() => { const G = window.game; G.loop.callback = G.step.bind(G); for (let i = 0; i < 2; i++) G.loop.step(window.__t += 16); }); await g.screenshot({ path: `${SHOTS}/guest-16.png` }); }
  await page.evaluate(() => { D.escaped = true; D.go(17); D.st.c = -60; }); await run(120); for (let i = 0; i < 4; i++) { await sleep(150); await run(20); }
  check('both see the end', (await Promise.all([page, g].map((p) => p.evaluate(() => window.game.scene.isActive('GameOverScene'))))).every(Boolean));
}
if (PART === 'coop2') {
  // Any isle, host and guest: each screen's numbers arrive, the guest draws it, and the guest's hands do the work.
  const g = await browser.newPage(); g.on('pageerror', (e) => err(`GUEST ${e.message}\n${(e.stack || '').split('\n').slice(1, 6).join('\n')}`)); g.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) err('GUEST ' + m.text()); });
  await g.goto(process.env.URL ?? 'http://localhost:5173', { waitUntil: 'load', timeout: 60000 }); await g.waitForFunction(() => window.game && window.game.loop.frame > 5, { timeout: 60000 });
  const wire = (p, host) => p.evaluate(async (host) => {
    window.game.loop.sleep(); window.__t = performance.now(); const { Net } = await import('/src/network/NetworkManager.ts'); window.Net = Net; window.__out = []; window.__on = {};
    const conn = { open: true, send: (m) => window.__out.push(JSON.parse(JSON.stringify(m))), on: (k, f) => { window.__on[k] = f; }, close() {} };
    Net.peer = { destroyed: false, destroy() {} }; Net.isHost = host; Net.mySlot = 0; Net.slots = [0]; Net.adoptConnection(conn, host ? 1 : 0); window.__on.open();
  }, host);
  await wire(page, true); await wire(g, false);
  const pump = async () => { for (const [a, b] of [[page, g], [g, page]]) { const m = await a.evaluate(() => window.__out.splice(0)); if (m.length) await b.evaluate((m) => { for (const x of m) window.__on.data(x); }, m); } };
  const run = async (n) => { for (let i = 0; i < n; i += 5) { await Promise.all([page, g].map((p) => p.evaluate(() => { const G = window.game; G.loop.callback = G.headlessStep.bind(G); for (let k = 0; k < 5; k++) { window.__t += 16; G.loop.step(window.__t); } }))); await pump(); } };
  await pump(); await pump();
  const data = (host) => ({ elementId: host ? 'fire' : 'water', enemyElementId: host ? 'water' : 'fire', difficulty: 3, mode: 'invasion', invasionDifficulty: 'normal', invasionMap: 'journey', invasionIsle: ISLE, invasionParty: 2, online: { isHost: host, npcUpgrades: [], npcMasteryBinds: {}, npcMasteryOn: false, npcSkin: null, mySlot: host ? 0 : 1, npcSlot: host ? 1 : 0, extraAllies: [] } });
  for (const [p, h] of [[page, true], [g, false]]) await p.evaluate((d) => { for (const s of window.game.scene.getScenes(true)) window.game.scene.stop(s.sys.settings.key); window.game.scene.start('ArenaScene', d); }, data(h));
  await run(30);
  await page.evaluate(() => { window.A = window.game.scene.getScene('ArenaScene'); window.K = A.invasionKit; window.D = K.journey; }); await g.evaluate(() => { window.A = window.game.scene.getScene('ArenaScene'); window.K = A.invasionKit; window.J = A.invasionCoopKit.guestJourney; });
  const n = await page.evaluate(() => D.screens.length);
  for (let i = +FROM; i < Math.min(n, +TO); i++) {
    where = `coop ${i}`; await page.evaluate((i) => { D.go(i); D.st.c = -100; A.player.hp = A.player.maxHp = 9e5; }, i); await run(40); await g.evaluate(() => { A.player.hp = A.player.maxHp = 9e5; }); await run(60);
    const before = await page.evaluate(() => JSON.stringify([D.st.v, D.st.th, D.st.k]));
    // Only the guest works; the host's player stands still.
    let worked = false, prompt = null;
    for (let q = 0; q < 14; q++) {
      const j = await page.evaluate(() => { const a = D.w.allies()[0]; const f = a?.fighter; const s = D.step; return f && s?.kind === 'script' ? D.jobsFor({ id: a.slot, f, x: f.x, y: f.y, bot: false, hold: true, tap: false, rate: 1 })[0] ?? null : null; });
      if (j) await g.evaluate((j) => { A.player.hp = A.player.maxHp; const at = J.nav.nearest(j.x, j.y); A.player.body.reset(at.x, at.y); A.eKey.isDown = false; }, j);
      await run(15); if (j?.work) await g.evaluate(() => { A.eKey.isDown = true; });
      await run(20); prompt ??= await g.evaluate(() => J.focus?.text ?? null); worked = true;
    }
    await g.evaluate(() => { A.eKey.isDown = false; }); await run(10);
    const same = await Promise.all([page.evaluate(() => [D.st.s, D.st.k, D.st.v.length, D.st.w.length, D.st.th.length]), g.evaluate(() => [J.st.s, J.st.k, J.st.v.length, J.st.w.length, J.st.th.length])]);
    check(`screen ${i}`, worked && JSON.stringify(same[0]) === JSON.stringify(same[1]) && before !== (await page.evaluate(() => JSON.stringify([D.st.v, D.st.th, D.st.k]))), { same, prompt });
    if (SHOTS) { await g.evaluate(() => { const G = window.game; G.loop.callback = G.step.bind(G); for (let i = 0; i < 2; i++) G.loop.step(window.__t += 16); }); await g.bringToFront(); await g.screenshot({ path: `${SHOTS}/guest-${String(i).padStart(2, '0')}.png` }); await page.bringToFront(); }
  }
}
if (PART === 'elements') {
  // Every shape of kit walks onto a journey, casts everything, survives a change of screen, and leaves nothing broken behind. FROM/TO slice the roster.
  const ids = (await ev(async () => { const m = await import('/src/data/ElementRoster.ts'); return Object.keys(m.ELEMENT_DATA_MAP); })).slice(+FROM, +TO), t0 = Date.now(); let n = 0;
  for (const id of ids) {
    if (Date.now() - t0 > 95000) break;
    where = id; n++; await start(2, id); await ev(() => { D.go(2); D.st.c = -30; A.player.hp = A.player.maxHp = 9e4; }); await step(40);
    for (const k of ['click', 'E', 'R', 'F', 'Q']) { await ev((k) => { const kb = A.input.keyboard; if (k === 'click') return; const key = kb.addKey(k); key.isDown = true; key._justDown = true; }, k); await step(3); await ev((k) => { if (k !== 'click') A.input.keyboard.addKey(k).isDown = false; }, k); await step(14); }
    await ev(() => { D.go(13); D.st.c = -30; }); await step(90);
    const q = await ev(() => ({ s: D.st.s, k: D.st.k, x: A.player.x | 0, y: A.player.y | 0, in: !D.nav || D.nav.reachable(A.player.x, A.player.y) })); if (q.s !== 13 || q.k !== 0) check(id, false, q); else if (!q.in) console.log('   ? outside the floor', id, JSON.stringify(q));
  }
  check(`${n} of ${ids.length} elements`, n === ids.length);
}
if (PART === 'leave') {
  await go('MenuScene', { mode: 'invasion' }); await settle(3); await ev(() => { const s = window.game.scene.getScene('MenuScene'); s.playerChoice = 'fire'; s.selectionPhase = 'difficulty'; s.renderPhase(960, 640, 480); }); await settle(4); await shot('menu-real');
  await start(4); await step(700); await ev(() => A.openPauseMenu()); await step(4); const c = await ev(() => D.st.c); await step(60); check('pause holds the clock', (await ev(() => D.st.c)) === c); await shot('paused');
  await ev(() => { for (const s of window.game.scene.getScenes(true)) if (s.sys.settings.key === 'PauseMenuScene') window.game.scene.stop('PauseMenuScene'); window.game.scene.resume('ArenaScene'); }); await step(5); await ev(() => A.endGame(false)); await settle(4); await step(200); await settle(4); check('left', await ev(() => window.game.scene.isActive('GameOverScene'))); await start(4); await step(700); check('again', (await st()).k === 0, await st());
}
if (PART === 'legacy') {
  for (const map of ['city', 'mansion']) { where = map; await go('ArenaScene', { elementId: 'water', mode: 'invasion', invasionDifficulty: 'normal', invasionMap: map, invasionParty: 3 }); await step(700); check(map, await ev(() => !!window.game.scene.getScene('ArenaScene').invasionKit.livingHusks), await ev(() => window.game.scene.getScene('ArenaScene').invasionKit.livingHusks().length)); await shot(`legacy-${map}`); }
  // Everyone down: back to the section's start twice, then out.
  where = 'wipe'; await start(2);
  for (let i = 0; i < 3; i++) {
    await ev((i) => { D.go([4, 4, 3][i]); }, i); await step(2); await ev(() => { D.st.c = 0; }); await step(20);
    await ev(() => { A.player.takeDamage(1e7); for (const c of D.party.list) c.takeDamage(1e7); }); await step(200);
    check(`wipe ${i + 1}`, true, await st());
  }
  await settle(12); check('run over', (await ev(() => window.game.scene.getScenes(true).map((s) => s.sys.settings.key))).includes('GameOverScene'));
}
console.log(bad ? `${bad} problem(s)` : 'ok'); await browser.close(); process.exit(bad ? 1 : 0);
