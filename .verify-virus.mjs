// Headless check of the Virus: the night game, the boss, and the way to both.
//   URL=http://localhost:5173 LD_LIBRARY_PATH=... CHROME=... node .verify-virus.mjs <part> [k/6] [screenshot-dir]
// Parts: night-look, hands, spot, prizes, boss-look, hit [k/n], boss, swap, sweep k/6. The night's balance is `.check-night.mjs`.
import puppeteer from './node_modules/puppeteer-core/lib/puppeteer/puppeteer-core.js';
const argv = process.argv.slice(2), PART = argv.shift() ?? 'night-look', PIECE = /^\d+\/\d+$/.test(argv[0] ?? '') ? argv.shift().split('/').map(Number) : null, SHOTS = argv[0] ?? null;
const browser = await puppeteer.launch({ executablePath: process.env.CHROME, args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'], defaultViewport: { width: 960, height: 640 }, protocolTimeout: 180000 });
const page = await browser.newPage(); let bad = 0; const seen = new Set();
const err = (s) => { const k = s.slice(0, 140); if (!seen.has(k)) { bad++; seen.add(k); console.log('  ✗', s.slice(0, 700)); } };
page.on('pageerror', (e) => err(`${e.message}\n${(e.stack || '').split('\n').slice(1, 6).join('\n')}`));
page.on('console', (m) => { if (m.type() === 'error' && !/404|Failed to load|WebSocket|ERR_/.test(m.text())) err(m.text()); });
await page.evaluateOnNewDocument(() => { const f = window.fetch.bind(window); window.fetch = (u, ...a) => (String(u?.url ?? u).includes('peerjs.com') ? Promise.reject(new Error('offline')) : f(u, ...a)); });
await page.goto(process.env.URL ?? 'http://localhost:5173', { waitUntil: 'load', timeout: 120000 });
await page.waitForFunction(() => window.game?.scene.getScenes(true).some((s) => s.scene.key === 'TitleScene'), { timeout: 120000 });
await page.waitForFunction(() => window.game.scene.getScene('ArenaScene'), { timeout: 120000 });
const ev = (f, ...a) => page.evaluate(f, ...a), check = (n, ok, d = '') => { if (!ok) bad++; console.log(ok ? '  ✓' : '  ✗', n, d === '' ? '' : JSON.stringify(d)); };
await ev(async () => {
  window.IS = await import('/src/isles/IslesSave.ts'); window.PD = await import('/src/data/PlayerData.ts'); window.NR = await import('/src/night/Render.ts'); window.NA = await import('/src/night/NightArt.ts'); window.PL = await import('/src/data/ProgressLock.ts');
  window.game.loop.sleep(); window.__t = performance.now(); const d0 = Date.now(), t0 = window.__t; Date.now = () => d0 + (window.__t - t0);
  window.SC = (k) => window.game.scene.getScene(k);
});
const step = (n, draw = false) => ev((n, draw) => { const g = window.game; g.loop.callback = (draw ? g.step : g.headlessStep).bind(g); for (let i = 0; i < n; i++) { window.__t += 16; g.loop.step(window.__t); } }, n, draw);
const settle = async (n = 5) => { for (let i = 0; i < n; i++) { await new Promise((r) => setTimeout(r, 90)); await step(6); } };
const shot = async (n) => { await step(1, true); if (SHOTS) await page.screenshot({ path: `${SHOTS}/${n}.png` }); };
const go = async (key, data) => { await ev((key, data) => { const m = window.game.scene; for (const s of m.getScenes(false).filter((s) => s.sys.isActive() || s.sys.isPaused())) m.stop(s.sys.settings.key); m.start(key, data); }, key, data); await settle(); };
const active = () => ev(() => window.game.scene.getScenes(true).map((s) => s.sys.settings.key));
const button = async (key, label) => { const at = await ev((key, label) => { let at = null; const walk = (l, x, y) => l.forEach((o) => { if (o.list) walk(o.list, x + o.x, y + o.y); else if (o.text === label && o.visible) at = [x + o.x, y + o.y]; }); walk(SC(key).children.list, 0, 0); return at; }, key, label); if (!at) return false; await step(1, true); /* a camera that has never drawn a frame finds nothing under the pointer */ await page.mouse.move(...at); await step(2); await page.mouse.down(); await step(2); await page.mouse.up(); await step(3); return true; };
const baked = async (all) => { await ev(() => { const s = SC('NightScene'); if (s.job) { NR.finish(s.job); s.job = null; s.ready = 1; s.start.setDisabled(false); s.start.setLabel('BEGIN'); s.bar.width = 560; } }); if (all) await ev(() => NR.finish(NA.bakeLater(SC('NightScene')))); };

if (PART === 'night-look') {
  await go('NightScene', {}); await baked(true); await step(40); await shot('n-brief'); await page.keyboard.press('Space'); await step(70); check('the clock is running', await ev(() => SC('NightScene').mode === 'play'));
  await page.mouse.move(480, 300); await shot('n-office');
  // Everybody put where they can be, on a night that has stopped.
  await ev(() => { const s = SC('NightScene'), n = s.night; s.hold = true; n.update = (dt) => { n.t += dt; if (!n.dark) n.litAt = n.t; }; const [ll, sp, sk, tw, mo] = n.entities; n.t = 165; window.E = { n, s, ll, sp, sk, tw, mo, off() { ll.step = 0; sp.run = null; sp.wake = 0; sk.active = false; tw.real = null; tw.hall = 0; mo.inside = false; n.doors.left.shut = n.doors.right.shut = false; n.lamp = true; n.monitor = false; n.outAt = -1; for (const d of ['left', 'right']) n.doors[d].light = false; } }; });
  const pose = async (name, f, yaw = 0, n = 14) => { await ev((src, yaw) => { E.off(); (0, eval)(`(${src})`)(); E.s.office.yaw = yaw; }, f.toString(), yaw); await step(n); await ev((y) => { E.s.office.yaw = y; }, yaw); await shot(name); };
  await pose('n-tall-dark', () => { E.ll.step = 4; E.ll.side = 'left'; E.ll.stay = 6; }, -0.8);
  await page.keyboard.down('q'); await pose('n-tall-lit', () => { E.ll.step = 4; E.ll.side = 'left'; E.ll.stay = 1; }, -0.8); await page.keyboard.up('q');
  await pose('n-tall-shut', () => { E.ll.step = 4; E.ll.side = 'left'; E.ll.stay = 6; const d = E.n.doors.left; d.shut = true; d.at = E.n.t - 2; }, -0.8);
  await page.keyboard.down('e'); await pose('n-twin-real', () => { E.tw.real = 'right'; E.tw.long = 9; E.tw.fuse = 6; }, 0.8); await pose('n-twin-fake', () => { E.tw.real = 'left'; E.tw.long = 9; E.tw.fuse = 6; }, 0.8); await page.keyboard.up('e');
  await pose('n-run', () => { E.sp.run = { side: 'right', left: 0.3, again: false }; }, 0.8);
  await pose('n-vent', () => { E.sk.active = true; E.sk.grate = 2; E.sk.near = 0.85; }); await pose('n-heat', () => { E.n.heated[1] = E.n.t - 0.3; });
  await pose('n-moth', () => { E.mo.inside = true; E.mo.long = 10; E.mo.rage = 4; }, 0, 60); await pose('n-dark', () => { E.mo.inside = true; E.mo.long = 10; E.mo.rage = 7; E.n.lamp = false; }, 0, 60); await pose('n-out', () => { E.n.outAt = E.n.t - 5; E.n.lamp = false; }, -0.6);
  for (let c = 1; c <= 8; c++) await pose(`n-cam${c}`, `() => { E.n.monitor = true; E.n.cam = ${c}; if (${c} === 3) E.sp.wake = 0.8; if (${c} === 5) E.mo.lure = 0.8; E.ll.step = ${{ 1: 0, 2: 1, 6: 2, 7: 3 }[c] ?? 0}; E.ll.side = 'left'; if (${c} === 8) { E.tw.hall = 2; E.tw.go = 'right'; } }`, 0, 45);
  for (const id of ['longlegs', 'sprinter', 'skitter', 'twins', 'lightsout']) { await ev((id) => { E.off(); E.n.dead = id; }, id); await step(28); await shot(`n-scare-${id}`); await step(70); if (id === 'twins') await shot('n-lost'); check(`${id}: the card says who`, await ev(() => SC('NightScene').mode === 'lost')); await ev(() => { E.n.dead = null; SC('NightScene').begin(); const s = SC('NightScene'), n = s.night, [ll, sp, sk, tw, mo] = n.entities; n.update = (dt) => { n.t += dt; }; Object.assign(E, { n, ll, sp, sk, tw, mo }); }); await step(3); }
  await ev(() => { E.n.won = true; }); await step(200); await shot('n-dawn'); check('dawn', await ev(() => SC('NightScene').mode === 'dawn'));
}


const RUN = { id: 'virus', area: 'hush', pos: { x: 120, y: 340 } };
const slot = () => ev(() => { IS.createSlot(0, 'Tester', 'fire'); IS.setActive(0); IS.setFlag('isles-prologue'); });
const boss = async (el = 'fire', over = {}) => { await go('ArenaScene', { elementId: el, enemyElementId: 'fire', difficulty: 1, secret: RUN, ...over }); await ev(() => { window.B = () => SC('ArenaScene').secretBoss; }); };
/** To the fight itself, past the entrance or the list. */
const ready = async () => { for (let i = 0; i < 40 && await ev(() => B().mode !== 'fight'); i++) { if (await ev(() => B().mode === 'brief')) { await step(50); await page.mouse.down(); await step(3); await page.mouse.up(); await step(2); } else await step(10); } };
/** Straight through the crash, with the loans named (or whatever is rolled). */
const swap = async (ids = null) => { await ev(async (ids) => { window.SW = await import('/src/boss/virus/VirusSwap.ts'); window.LN = await import('/src/boss/virus/VirusLoans.ts'); window.__pick = ids; const n = SC('ArenaScene').npc; n.isInvincible = false; n.takeDamage(99999); }, ids); await step(215); await settle(6); if (ids) await ev((ids) => { const b = B(); ids.forEach((id) => { const l = LN.loanOf(id), i = b.carry.loans.findIndex((q) => q.slot === l.slot); b.carry.loans[i] = l; const el = SC('ArenaScene').player.element.abilities; el[i] = { ...el[i], id: SW.abilityId(l), name: l.name, cooldown: l.cd, cast: () => b.perform(l) }; }); }, ids); };

if (PART === 'boss-look') {
  await boss(); await step(60); await shot('b-intro'); await ready(); check('fighting', await ev(() => B().mode === 'fight'));
  const list = await ev(async () => { const A = await import('/src/boss/virus/VirusAttacks.ts'); window.AT = A; return A.ATTACKS.map((a) => a.id); }); const at = { flames: 46, tide: 95, statues: 95, scan: 58, ghosts: 100, hole: 110, volley: 62, fullstop: 60, stampede: 105, fists: 80, drones: 110, recall: 78, nodes: 68, unload: 70, chakram: 45, cards: 100, rings: 110, tornado: 110 };
  await ev(() => { const a = SC('ArenaScene'); a.player.setMaxHp?.(1e6); a.player.hp = a.player.maxHp; B().fight = () => {}; }); await page.mouse.move(700, 300);
  const mine = PIECE ? list.filter((_, i) => i % PIECE[1] === PIECE[0] - 1) : list;
  for (const id of mine) { await ev((id) => { const b = B(); b.f.clear(); b.f.bx = 560; b.f.by = 200; SC('ArenaScene').player.body.reset(400, 400); SC('ArenaScene').player.hp = SC('ArenaScene').player.maxHp; AT.attackOf(id).cast(b.f, 0.6); }, id); await step(Math.round(at[id] * 0.55)); await shot(`b-${id}-1`); await step(Math.round(at[id] * 0.45)); await shot(`b-${id}-2`); const hp = await ev(() => { const p = SC('ArenaScene').player; return p.maxHp - p.hp; }); console.log(`    ${id}: ${hp}`); }
  if (!PIECE || PIECE[0] === 1) { await ev(() => { B().set('hung'); B().f.clear(); }); await step(30); await shot('b-hung'); }
}
if (PART === 'hit') {
  // Each attack at its hardest: it must reach somebody who stands still, and some walk at 200 px/s must take nothing from it.
  await boss(); await ready(); const ids = await ev(async () => { const A = await import('/src/boss/virus/VirusAttacks.ts'); window.AT = A; const p = SC('ArenaScene').player; p.setMaxHp?.(1e6); B().fight = () => {}; B().jump = () => {}; return A.ATTACKS.map((a) => a.id); });
  for (const id of PIECE ? ids.filter((_, i) => i % PIECE[1] === PIECE[0] - 1) : ids) {
    const run = (walk) => ev((id, walk) => { const a = SC('ArenaScene'), b = B(), g = window.game; b.f.clear(); b.f.bx = 480; b.f.by = 200; let x = 200 + Math.random() * 560, y = 280 + Math.random() * 200, to = null; a.player.body.reset(x, y); a.player.hp = a.player.maxHp; const h0 = a.player.hp; AT.attackOf(id).cast(b.f, 1); g.loop.callback = g.headlessStep.bind(g);
      for (let i = 0; i < 380 && !(walk && a.player.hp < h0); i++) { if (walk) { if (!to || Math.hypot(to.x - x, to.y - y) < 5) to = { x: 60 + Math.random() * 840, y: 70 + Math.random() * 440 }; const d = Math.hypot(to.x - x, to.y - y); x += (to.x - x) / d * 3.2; y += (to.y - y) / d * 3.2; } if (walk) a.player.body.reset(x, y); window.__t += 16; g.loop.step(window.__t); } return h0 - a.player.hp; }, id, walk);
    const still = []; for (let i = 0; i < 6; i++) still.push(await run(false)); let n = 0, clean = false; while (n < 200 && !clean) { n++; clean = await run(true) === 0; }
    check(id, still.some((v) => v > 0) && clean, { still, cleanWalkAfter: clean ? n : null });
  }
}
if (PART === 'swap') {
  await slot(); await boss('nature'); await ready(); await swap(); check('it starts again without the element', await ev(() => [SC('ArenaScene').elementId, B().mode, !!B().carry]).then((v) => v[0] === 'virus-loan' && v[1] === 'brief' && v[2])); await step(30); await shot('s-list'); await ready(); await step(30); await shot('s-fight');
  const ids = await ev(() => LN.LOANS.map((l) => [l.id, l.slot])); await ev(() => { B().fight = () => {}; const f = B().f; const h = f.hurt.bind(f); void h; });
  const key = { e: 'e', r: 'r', f: 'f', q: 'q' }, mine = PIECE ? ids.filter((_, i) => i % PIECE[1] === PIECE[0] - 1) : ids;
  for (const [id, s] of mine) {
    await ev((id, s) => { const a = SC('ArenaScene'), b = B(), l = LN.loanOf(id), i = b.carry.loans.findIndex((q) => q.slot === s); b.carry.loans[i] = l; const el = a.player.element.abilities; el[i] = { ...el[i], id: SW.abilityId(l), name: l.name, cooldown: l.cd, cast: () => b.perform(l) }; b.f.clear(); b.f.bx = 560; b.f.by = 260; b.to = null; b.jumpAt = 1e12; a.player.body.reset(id === 'copy' ? 500 : 400, 300); a.player.hp = 200; a.player.shieldHp = 0; a.npc.hp = 900; a.player.ultCharge = 9999; a.player.resetCooldown(SW.abilityId(l)); b.past = [{ x: 200, y: 450, hp: 300, at: b.f.now }]; b.rush = null; if (id === 'sink' || id === 'turn') for (let j = 0; j < 4; j++) b.f.shot({ x: 520, y: 200 + j * 30, a: 3.1, v: 60, art: () => {} }); }, id, s);
    await page.mouse.move(id === 'copy' ? 300 : 560, 260); await step(2); if (s === 'click') await page.mouse.down(); else await page.keyboard.down(key[s]); await step(3); if (s === 'click') await page.mouse.up(); else await page.keyboard.up(key[s]);
    await step(s === 'q' ? 40 : 14); await shot(`s-${id}`); const mid = await ev(() => { const a = SC('ArenaScene'); return { shield: a.player.shieldHp, frozen: B().f.frozen, x: Math.round(a.player.x), hp: a.player.hp }; }); await step(id === 'puddle' || id === 'sink' ? 300 : 130);
    const r = await ev((id) => { const a = SC('ArenaScene'); return { cast: B().cast[id] ?? 0, dmg: 900 - a.npc.hp }; }, id), good = { shield: mid.shield > 0, undo: mid.x < 260 && mid.hp > 230, freeze: mid.frozen }[id] ?? r.dmg > 0; check(`${s} ${id}`, r.cast > 0 && good, { ...r, ...mid });
  }
}
/** A tap that lasts a frame or two: one shorter than a frame is never seen. */
const tap = async (k) => { await page.keyboard.down(k); await step(2); await page.keyboard.up(k); };
if (PART === 'boss') {
  // A plain player: keeps moving round it, holds the click, presses what is ready.
  // REAL=1: nothing mends you. The bot circles and never dodges, so it loses some.
  await ev((r) => { window.REAL = r; }, !!process.env.REAL);
  await slot(); const el = process.env.EL ?? 'fire'; await boss(el); await ready(); await ev(() => { window.TOOK = 0; const h = () => { const p = SC('ArenaScene').player; if (p.__w) return; p.__w = 1; p.on('damaged', (n) => { window.TOOK += Math.max(0, n); if (!window.REAL) p.hp = p.maxHp; }); }; window.HOOK = h; h(); });
  const play = async (max) => { let t = 0, q = 0; await step(1, true); await page.mouse.down(); while (t < max && await ev(() => SC('ArenaScene').sys.isActive() && ['fight', 'hung'].includes(B()?.mode))) { const s = await ev(() => { const a = SC('ArenaScene'), p = a.player, f = B().f, bad = f.shots.filter((s) => !s.mine && Math.hypot(s.x - p.x, s.y - p.y) < 130); return { x: p.x, y: p.y, bx: f.bx, by: f.by, d: Math.hypot(p.x - f.bx, p.y - f.by), n: bad.length }; }); await page.mouse.move(s.bx, s.by); const a = Math.atan2(s.y - s.by, s.x - s.bx) + (s.d > 260 ? 2.4 : s.d < 130 ? 0.6 : 1.5) * (q % 400 < 200 ? 1 : -1), w = [Math.cos(a) > 0.35 ? 'd' : Math.cos(a) < -0.35 ? 'a' : null, Math.sin(a) > 0.35 ? 's' : Math.sin(a) < -0.35 ? 'w' : null].filter(Boolean); for (const k of ['w', 'a', 's', 'd']) if (w.includes(k)) await page.keyboard.down(k); else await page.keyboard.up(k); const k = ['e', 'r', 'f', 'q'][Math.floor(q / 6) % 4]; if (q % 6 === 0) await tap(k); await page.mouse.up(); await step(2); await page.mouse.down(); await step(10); t += 12 * 16; q++; if (process.env.TRACE && q % 50 === 0) console.log(Math.round(t / 1000), await ev(() => [SC('ArenaScene').npc.hp, SC('ArenaScene').npc.isInvincible, B()?.mode, SC('ArenaScene').input.activePointer.worldX, SC('ArenaScene').input.activePointer.worldY, B()?.f.bx, B()?.f.by, SC('ArenaScene').player.x, SC('ArenaScene').player.y].map((v) => typeof v === 'number' ? Math.round(v) : v).join(' '))); } await page.mouse.up(); for (const k of ['w', 'a', 's', 'd']) await page.keyboard.up(k); return Math.round(t / 1000); };
  const a = await play(150000), took1 = await ev(() => Math.round(window.TOOK)); check('the first half falls', await ev(() => B().mode === 'crash'), { seconds: a, took: took1, hp: await ev(() => SC('ArenaScene').npc.hp) }); await step(120); await shot('w-crash');
  if (await ev(() => B().mode !== 'crash')) { await ev(() => { SC('ArenaScene').npc.isInvincible = false; SC('ArenaScene').npc.takeDamage(99999); }); await step(120); } await step(110); await settle(6); check('the second half starts', await ev(() => B()?.mode === 'brief')); const roll = await ev(() => B().carry.loans.map((l) => l.id)); await ready(); await ev(() => { const f = B().f, h = f.harm.bind(f); window.HARM = {}; f.harm = (n, k, g) => { const hp = SC('ArenaScene').npc.hp, r = h(n, k, g); if (r) { const q = window.HARM[n] ??= [0, 0]; q[0]++; q[1] += Math.round(hp - SC('ArenaScene').npc.hp); } return r; }; }); await ev(() => { window.TOOK = 0; HOOK(); });
  const b = await play(170000); check('the second half falls', await ev(() => B()?.mode === 'dying'), { seconds: b, took: await ev(() => Math.round(window.TOOK)), roll, casts: await ev(() => B()?.cast), byDamage: await ev(() => window.HARM) }); await step(100); await shot('w-dying'); await step(130); await settle(10); check('back on the isle', (await active()).includes('IsleWorldScene'), await active()); await step(80); await shot('w-back');
  check('a code shard, the golden disc', await ev(() => PD.getElementShards('code') === 1 && IS.hasFlag('virus-golden-disc') && IS.hasFlag('virus-beaten'))); check('the loan is out of the registry', await ev(async () => !('virus-loan' in (await import('/src/elements/ElementRegistry.ts')).ELEMENT_MAP)));
  await boss(); await ready(); await ev(() => SC('ArenaScene').player.takeDamage(9999)); await step(80); await settle(8); check('a loss goes back too, and pays nothing', (await active()).includes('IsleWorldScene') && await ev(() => PD.getElementShards('code') === 1), await active());
}
/** A dialogue is on screen: say all of it, then take the choice whose label matches. */
const choose = async (re) => { await step(140); return ev((re) => { const d = SC('IsleWorldScene').dialogue, c = d.opts?.choices?.find((q) => new RegExp(re).test(q.label)); if (!c) return false; const all = d.opts.choices.map((q) => q.label); d.close(); c.pick(); return all; }, re); };
const useSpot = async (id) => { const s = await ev((id) => { const w = SC('IsleWorldScene'), p = w.def.pois.find((q) => q.id === id), it = w.secretSpots.find((q) => q.x === p.at.x && q.y === p.at.y); w.px = p.at.x + 4; w.py = p.at.y + 24; const l = it.label(); if (l) it.use(); return l; }, id); await step(4); return s; };
if (PART === 'spot') {
  await slot(); await go('IsleWorldScene', { area: 'hush', pos: { x: 150, y: 350 } }); await settle(6); await step(60); await shot('i-computer');
  check('the computer', await useSpot('virus-computer') === 'Use the old computer'); await step(120); await shot('i-empty'); await ev(() => SC('IsleWorldScene').dialogue.close());
  await go('IsleWorldScene', { area: 'hush', pos: { x: 440, y: 215 } }); await settle(6); await step(60); await shot('i-disc'); check('the disc', await useSpot('virus-disc') === 'Pick up the disc'); await step(120); await shot('i-took'); await ev(() => SC('IsleWorldScene').dialogue.close()); const again = await useSpot('virus-disc'); check('it is gone', !again, again);
  await useSpot('virus-computer'); await step(140); check('no shard, no mending', await ev(() => /you have none/.test(SC('IsleWorldScene').dialogue.opts.lines[0]))); await ev(() => { SC('IsleWorldScene').dialogue.close(); PD.addElementShard('steel'); PD.addElementShard('wax'); });
  await useSpot('virus-computer'); await step(140); await shot('i-mend'); await choose('Steel'); check('a shard is spent', await ev(() => PD.getElementShards('steel') === 0 && PD.getElementShards('wax') === 1 && IS.hasFlag('virus-mended'))); await step(140); await shot('i-discs'); check('into the night', !!(await choose('mended disc'))); await step(60); await settle(4); check('the night opens', (await active()).includes('NightScene'), await active());
}
if (PART === 'hands') {
  // The real keys and the real mouse, with the night running.
  await go('NightScene', { back: { key: 'TitleScene', data: {} } }); await baked(false); await step(3); await tap('Space'); await step(10); const N = (f) => ev((f) => (0, eval)(`(${f})`)(SC('NightScene').night, SC('NightScene')), f.toString());
  for (const [k, side] of [['a', 'left'], ['d', 'right']]) { await tap(k); const shut = await N(side === 'left' ? (n) => n.doors.left.shut : (n) => n.doors.right.shut); await step(20); await tap(k); check(`${k} shuts and opens`, shut && !(await N(side === 'left' ? (n) => n.doors.left.shut : (n) => n.doors.right.shut))); }
  await page.keyboard.down('q'); await step(6); const lit = await N((n) => n.doors.left.light); await page.keyboard.up('q'); await step(4); check('q lights while held', lit && !(await N((n) => n.doors.left.light)));
  await tap('l'); check('l is the lamp', !(await N((n) => n.lamp))); await tap('l'); const p0 = await N((n) => n.power); await tap('1'); await step(2); check('1 heats a grate', await N((n) => !n.heatReady) && await N((n) => n.power) < p0 - 1);
  await tap('Space'); await step(20); await tap('5'); check('the monitor and its cameras', await N((n) => n.monitor && n.cam === 5)); await step(20); await shot('h-cam'); await tap('Space'); await step(20);
  await step(1, true); await page.mouse.move(2, 320); await step(90); await step(1, true); const at = await N((n, s) => { for (let y = 100; y < 560; y += 6) for (let x = 40; x < 920; x += 6) if (s.office.handleAt(x, y) === 'doorL') return [x + 6, y + 6]; return null; }); check('its button is in sight from the edge', !!at); if (at) { await page.mouse.move(...at); await page.mouse.down(); await step(2); await page.mouse.up(); await step(2); check('and can be clicked', await N((n) => n.doors.left.shut)); }
  await tap('Escape'); const t = await N((n) => n.t); await step(60); check('ESC stops the clock', await N((n) => n.t) === t); check('RESUME', await button('NightScene', 'RESUME') && await N((n, s) => !s.paused)); await tap('Escape'); await step(2); check('LEAVE', await button('NightScene', 'LEAVE')); await step(60); await settle(4); check('and it is left', !(await active()).includes('NightScene'), await active());
}
if (PART === 'prizes') {
  await slot(); await ev(() => { IS.setFlag('virus-disc'); IS.setFlag('virus-mended'); });
  const night = async (re) => { await go('IsleWorldScene', { area: 'hush', pos: { x: 120, y: 345 } }); await settle(6); await ev(() => PL.setProgressLocked(true)); await useSpot('virus-computer'); const c = await choose(re); await step(60); await settle(4); await baked(false); await step(3); await tap('Space'); await step(10); return c; };
  await night('mended disc'); check('lost first', await ev(() => { SC('NightScene').night.catch('twins'); return true; })); await step(120); check('the card', await ev(() => SC('NightScene').mode === 'lost'));
  const again = await button('NightScene', 'TRY AGAIN'); check('again from it', again && await ev(() => SC('NightScene').mode === 'play')); await shot('p-again');
  await ev(() => { SC('NightScene').night.t = 239.99; }); await step(200); await shot('p-dawn'); check('LEAVE at dawn', await button('NightScene', 'LEAVE')); await step(60); await settle(6); await step(60); await shot('p-viral'); check('the viral disc', (await active()).includes('IsleWorldScene') && await ev(() => IS.hasFlag('virus-viral-disc') && !PD.getUnlockedAchievements().includes('fifth-night')));
  await useSpot('virus-computer'); check('to the boss', !!(await choose('viral disc'))); await step(60); await settle(8); check('it is there', await ev(() => SC('ArenaScene').secretBoss?.mode), await active()); await ev(() => { IS.setFlag('virus-golden-disc'); });
  const c = await night('golden disc'); check('the hard one', await ev(() => SC('NightScene').night.hard), c); await ev(() => { SC('NightScene').night.t = 239.99; }); await step(210); await shot('p-golden'); check('the achievement, and its skin', await ev(async () => PD.getUnlockedAchievements().includes('fifth-night') && (await import('/src/data/Achievements.ts')).getAchievementDef('fifth-night').skinReward), 0);
  await page.evaluate(() => window.game.events); await button('NightScene', 'LEAVE'); await step(60); await settle(6); check('home', (await active()).includes('IsleWorldScene')); check('nothing of the night left', await ev(() => !window.game.textures.exists('night-pano')));
}
if (PART === 'walk') {
  await slot(); const go1 = async (n) => { await ev(() => { SC('ArenaScene').player.body.reset(300, 480); B().fight = () => {}; B().f.clear(); }); await page.keyboard.down('d'); await step(30); const v = await ev(() => { const p = SC('ArenaScene').player; return [p.x, p.body.velocity.x, SC('ArenaScene').physics.world.timeScale]; }); await page.keyboard.up('d'); console.log(n, v); };
  await boss('fire'); await ready(); await go1('own'); await swap(); await ready(); await go1('loan');
}
if (PART === 'sweep') {
  await slot(); const all = await ev(async () => { const R = await import('/src/data/ElementRoster.ts'); return Object.keys(R.ELEMENT_DATA_MAP); }), [k, n] = PIECE ?? [1, 1], mine = all.filter((_, i) => i % n === k - 1); console.log(`  ${mine.length} of ${all.length}`);
  for (const el of mine) { const b0 = bad; await boss(el, el === 'quantum' ? {} : {}); await ready(); await page.mouse.move(600, 200); await page.mouse.down(); await step(20); await page.mouse.up(); for (const q of ['e', 'r', 'f', 'q', 'Shift']) { await tap(q); await step(8); } await swap(); await ready();
    const r = await ev(() => { const a = SC('ArenaScene'); return { el: a.elementId, mode: B()?.mode, cards: a.abilityBars.length }; }); const x0 = await ev(() => { SC('ArenaScene').player.body.reset(400, 400); SC('ArenaScene').player.hp = 400; B().fight = () => {}; B().f.clear(); return 400; }); await page.keyboard.down('d'); await step(30); await page.keyboard.up('d'); const x1 = await ev(() => SC('ArenaScene').player.x); await page.mouse.down(); await step(6); await page.mouse.up(); for (const q of ['e', 'r', 'f']) { await tap(q); await step(5); } await ev(() => { SC('ArenaScene').player.ultCharge = 9999; }); await tap('q'); await step(8); await step(1, true);
    const c = await ev(() => Object.keys(B().cast).length); if (!(r.el === 'virus-loan' && r.mode === 'fight' && c === 5 && x1 - x0 > 60 && bad === b0)) check(el, false, { ...r, c, walked: Math.round(x1 - x0) }); }
  console.log(`  swept: ${mine.join(' ')}`);
}

console.log(bad ? `${PART}: ${bad} wrong` : `${PART}: all good`);
await Promise.race([browser.close(), new Promise((r) => setTimeout(r, 4000))]); process.exit(bad ? 1 : 0);
