// Headless check of the courts' mines in the real game. The parts are independent; each takes under a minute.
//   URL=... LD_LIBRARY_PATH=... CHROME=... node .verify-mines.mjs <look|vein|eater|kegs|light|guard|flow|rooms|kits|perf> [screenshot-dir]
//   look: MINES=a,b (default all) FLOOR=n   guard: MINES=a,b   kits: ELS=a,b
import puppeteer from './node_modules/puppeteer-core/lib/puppeteer/puppeteer-core.js';
const [PART = 'flow', SHOTS = null] = process.argv.slice(2);
const browser = await puppeteer.launch({ executablePath: process.env.CHROME, args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'], defaultViewport: { width: 960, height: 640 }, protocolTimeout: 60000 });
const page = await browser.newPage(); let bad = 0; const seen = new Set();
const err = (s) => { const k = s.slice(0, 140); if (!seen.has(k)) { bad++; seen.add(k); console.log('  ✗', s.slice(0, 700)); } };
page.on('pageerror', (e) => err(`${e.message}\n${(e.stack || '').split('\n').slice(1, 6).join('\n')}`));
page.on('console', (m) => { if (m.type() === 'error' && !/404|Failed to load|WebSocket|ERR_/.test(m.text())) err(m.text()); });
await page.evaluateOnNewDocument(() => { const f = window.fetch.bind(window); window.fetch = (u, ...a) => (String(u?.url ?? u).includes('peerjs.com') ? Promise.reject(new Error('offline')) : f(u, ...a)); });
await page.goto(process.env.URL ?? 'http://localhost:5173', { waitUntil: 'load', timeout: 45000 });
await page.waitForFunction(() => window.game?.scene.getScenes(true).some((s) => s.scene.key === 'TitleScene'), { timeout: 45000 });
const ev = (f, ...a) => page.evaluate(f, ...a), check = (n, ok, d = '') => { if (!ok) bad++; console.log(ok ? '  ✓' : '  ✗', n, d === '' ? '' : JSON.stringify(d)); };
await ev(async () => {
  window.K = await import('/src/skills/Skills.ts'); window.IS = await import('/src/isles/IslesSave.ts'); window.M = await import('/src/skills/mine/Mines.ts'); window.KG = await import('/src/skills/mine/DigKegs.ts'); window.DE = await import('/src/skills/Deeds.ts');
  window.game.loop.sleep(); window.__t = performance.now(); const d0 = Date.now(), t0 = window.__t; Date.now = () => d0 + (window.__t - t0);
  window.SC = (k) => window.game.scene.getScene(k);
  await (await import('/src/isles/IslesLoad.ts')).loadIsles(); IS.createSlot(0, 'Tester', 'fire'); IS.setActive(0); IS.setFlag('isles-prologue');
  window.skill = (lvl, tools = {}) => { const s = K.SK(); for (const k of Object.keys(s.xp)) s.xp[k] = K.xpFor(lvl); Object.assign(s.tools, tools); s.mats.keg = 40; K.keep(); };
});
const step = (n, draw = false) => ev((n, draw) => { const g = window.game; g.loop.callback = (draw ? g.step : g.headlessStep).bind(g); for (let i = 0; i < n; i++) { window.__t += 16; try { g.loop.step(window.__t); } catch (e) { throw new Error(`${e.message} ${(e.stack || '').split('\n').filter((l) => l.includes('/src/')).slice(0, 5).join(' | ')}`); } } }, n, draw);
const settle = async (n = 5) => { for (let i = 0; i < n; i++) { await new Promise((r) => setTimeout(r, 60)); await step(6); } };
const shot = async (n) => { await step(2, true); if (SHOTS) await page.screenshot({ path: `${SHOTS}/${n}.png` }); };
const active = () => ev(() => window.game.scene.getScenes(true).map((s) => s.sys.settings.key));
const dig = async (site, floor = 1, el = 'fire') => {
  await ev((site, floor, el) => { const m = window.game.scene; for (const s of m.getScenes(false).filter((s) => s.sys.isActive() || s.sys.isPaused())) m.stop(s.sys.settings.key); m.start('ArenaScene', { elementId: el, enemyElementId: 'fire', difficulty: 1, hub: { mode: 'dig', site, floor, area: 'powder', pos: { x: 400, y: 400 } } }); }, site, floor, el);
  await settle(5); await ev(() => { window.A = SC('ArenaScene'); window.D = A.hubKit.dig; window.nodes = () => D.things.filter((o) => o.up && o.node && !o.node.hidden); window.mobs = () => D.things.filter((o) => o.up && o.mob); A.player.hp = A.player.maxHp = 9999; }); await step(20); await step(2, true);
};
const key = async (k, n = 2) => { await page.keyboard.down(k); await step(n); await page.keyboard.up(k); await step(2); };
const calm = () => ev(() => { for (const o of mobs()) { o.hp = 0; D.finish(o, 'rock'); } });

if (PART === 'look') {
  await ev(() => skill(70, { pickaxe: 3, lamp: 3, pouch: 2, collar: 1 }));
  for (const id of (process.env.MINES?.split(',') ?? await ev(() => M.MINE_LIST.map((m) => m.id)))) { await dig(id, Number(process.env.FLOOR ?? 2)); await ev(() => { A.player.setPosition(600, 420); }); await step(50); const n = await ev(() => [D.plan.nodes.length, D.plan.foes.length, D.plan.veins, D.plan.dark]); check(`${id}`, n[0] > 14, n); await shot(`mine-${id}`); }
}
if (PART === 'vein') {
  await ev(() => skill(70, { pickaxe: 4, lamp: 2 })); await dig('powder', 2); await calm();
  let ok = false; for (let i = 0; i < 8 && !ok; i++) { ok = await ev(() => D.plan.veins > 0); if (!ok) { await dig('powder', 2); await calm(); } }
  check('a vein runs through the floor', ok); await step(20); await shot('vein');
  const heart = await ev(() => { const h = nodes().find((o) => o.node.kind === 'heart'); window.H = h; return h ? [h.hp, D.sealed(h)] : null; }); check('its Heart is sealed', heart?.[1] === true, heart);
  const seq = await ev(() => { const id = H.node.vein.id, out = []; for (let i = 0; i < 12; i++) { const n = nodes().filter((o) => o.node.vein?.id === id && !o.node.vein.side && o !== H).sort((a, b) => a.node.vein.i - b.node.vein.i)[0]; if (!n) break; out.push(Math.round(n.hp / n.max * 100)); n.hp = 0; D.finish(n, 'hand'); } return out; }); check('each piece comes away easier', seq.length > 2 && seq[seq.length - 1] < seq[0], seq);
  check('and the Heart opens', await ev(() => !D.sealed(H))); await ev(() => { H.hp = 0; D.finish(H, 'hand'); }); await step(20); await shot('vein-heart'); check('a Heart drops', await ev(() => D.loose.some((l) => /heart/.test(l.mat)) || Object.keys(D.haul).some((k) => /heart/.test(k))), await ev(() => D.loose.map((l) => l.mat)));
}
if (PART === 'eater') {
  await ev(() => skill(99, { pickaxe: 4, lamp: 2, collar: 1 })); await dig('shackle', 2); await calm();
  await ev(() => { D.addMob('eater', 420, 300); for (let i = 0; i < 6; i++) D.drop(430 + i * 24, 320, 'sunsteel', 1); }); await step(40); await shot('eater-eats'); await step(400);
  check('an Eater eats what is lying about', await ev(() => mobs().some((o) => o.mob.full > 1)), await ev(() => mobs().map((o) => [o.mob.kind, o.mob.full, o.mob.act]))); await shot('eater-full');
  const full = await ev(() => { const o = mobs().find((m) => m.mob.kind === 'eater'); if (!o) return 0; D.loose = []; const f = o.mob.full; o.hp = 0; D.finish(o, 'hand'); window.BACK = D.loose.filter((l) => !l.mat.startsWith('eater')).length; return f; }); check('and gives back half as much again', full > 0 && await ev((f) => BACK >= Math.ceil(f * 1.5) - 1, full), [full, await ev(() => BACK)]);
  await ev(() => { D.loose = []; D.haul['good:sunsteel'] = 30; const o = D.addMob('eater', A.player.x + 60, A.player.y - 60); o.mob.stay = 99; }); await key('b'); await step(6); await ev(() => { const o = mobs()[0]; o.x = A.player.x + 60; o.y = A.player.y - 40; }); await key('b'); await step(5);
  check('bait, then a collar', await ev(() => mobs().some((o) => o.mob.pet)), await ev(() => mobs().map((o) => [o.mob.kind, o.mob.baited]))); for (let i = 0; i < 12; i++) await key('b', 1); await step(20); await shot('eater-pet'); check('it is fed on the chain', await ev(() => (mobs().find((o) => o.mob.pet)?.mob.full ?? 0) >= 12), await ev(() => mobs().find((o) => o.mob.pet)?.mob.full));
  await ev(() => { const o = mobs().find((m) => m.mob.pet); D.unchain(o); }); await step(70); await shot('glutton'); check('off the chain it is a Glutton', await ev(() => mobs().some((o) => o.mob.kind === 'glutton')));
  await calm(); await ev(() => D.addMob('old', 600, 300, { ate: { sunsteel: 14, prism: 6 }, full: 20 })); await step(60); await shot('old-glutton');
}
if (PART === 'kegs') {
  await ev(() => skill(99, { pickaxe: 4, lamp: 2, pouch: 6 })); await dig('slickharbor', 4); await calm(); const kinds = await ev(() => KG.openKegs().map((k) => k.id)); check('kinds of keg', kinds.length >= 5, kinds);
  for (const k of kinds) { const n0 = await ev(() => nodes().length); const at = await ev((k) => { const o = nodes().filter((n) => n.node.kind === 'ore' || n.node.vein).sort((a, b) => nodes().filter((q) => Math.hypot(q.x - b.x, q.y - b.y) < 150).length - nodes().filter((q) => Math.hypot(q.x - a.x, q.y - a.y) < 150).length)[0]; if (!o) return null; D.player.setPosition(o.x < 600 ? o.x + 200 : o.x - 200, o.y); D.kegs.throwAt(k, o.x, o.y - 8); return [o.x, o.y]; }, k); if (!at) break; await step(k === 'linked' ? 20 : 48); await shot(`keg-${k}`); await step(150); check(k, await ev(() => nodes().length) < n0, [n0, await ev(() => nodes().length)]); await calm(); }
  const k0 = await ev(() => D.kegsLeft()); await key('g'); await step(5); check('G throws one from the pouch', await ev(() => D.kegsLeft()) === k0 - 1); await key('v'); check('V picks another', await ev(() => D.kegKind) === 1);
  check('rock goes up in threes', await ev(() => DE.deedCount('blast3')) > 0, await ev(() => DE.deedCount('blast3')));
}
if (PART === 'light') {
  await ev(() => skill(70, { pickaxe: 3 })); await dig('slickharbor', 6); await calm(); await step(60); await shot('dark-none'); await ev(() => { K.SK().tools.lamp = 3; }); await step(60); await shot('dark-lamp'); await key('t'); await step(60); await shot('dark-dim'); check('T dims it', await ev(() => D.dimmed)); await key('t');
  await ev(() => { const o = D.addNode({ kind: 'shadow', x: A.player.x + 60, y: A.player.y - 60, r: 30, n: 1, mat: 'shadowore', hp: 50, tier: 2, seed: 3 }); window.Q = o; }); await step(60); check('shadow ore is solid in the light', await ev(() => Q.node.solid > 0.9)); await ev(() => { Q.x += 500; A.player.x = 200; }); await step(90); check('and not out of it', await ev(() => Q.node.solid < 0.1), await ev(() => Q.node.solid));
  await dig('shackle', 5); await calm(); await ev(() => { const o = D.nodeThing({ kind: 'sleeper', mat: 'duskgold', x: A.player.x + 70, y: A.player.y - 60, r: 28, n: 1, hp: 50, tier: 2, seed: 3 }); D.things.push(o); D.stand(o); D.plan.dark = true; }); await step(110); check('light wakes a sleeper', await ev(() => mobs().some((o) => o.mob.kind === 'sleeper'))); await shot('sleeper');
}
if (PART === 'guard') {
  await ev(() => skill(60, { pickaxe: 3, lamp: 3 }));
  for (const id of (process.env.MINES?.split(',') ?? await ev(() => M.MINE_LIST.map((m) => m.id)))) { await dig(id, 3); const n0 = await ev(() => [nodes().length, mobs().map((o) => o.mob.guard?.name)[0]]); await step(90); await ev(() => { A.player.setPosition(700, 470); }); const hp0 = await ev(() => (A.player.hp = 9999)); await step(60); await shot(`guard-${id}`); for (let i = 0; i < 5; i++) { await ev((i) => A.player.setPosition(300 + i * 130, i % 2 ? 250 : 540), i); await step(110); if (i === 2) await shot(`guard-${id}-b`); } const hp1 = await ev(() => A.player.hp); await ev(() => { const o = mobs().find((m) => m.mob.guard); o.hp = 0; }); await step(4); check(`${id}: ${n0[1]}`, hp1 < hp0 && await ev(() => !!D.hatch), [hp0 - hp1, n0[0], await ev(() => nodes().length)]); }
}
if (PART === 'flow') {
  await ev(() => skill(30, { pickaxe: 2, lamp: 1, pouch: 1 })); await dig('powder', 1); const n0 = await ev(() => nodes().length);
  // A real click at the nearest rock.
  await calm(); const t = await ev(() => { const p = A.player, o = nodes().filter((n) => n.node.kind === 'ore').sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0]; p.setPosition(o.x, o.y + 90); window.Q = o; return o.hp; }); await step(3); await step(1, true); const at = await ev(() => [Q.x * 0.8, Q.y * 0.8]); await page.mouse.move(at[0], at[1]); await step(2, true); await page.mouse.down(); for (let i = 0; i < 30 && await ev(() => Q.up); i++) { await step(10); if (i === 3) await shot('flow-hit'); } await page.mouse.up(); check('your own click breaks ore', !(await ev(() => Q.up)), [t, await ev(() => Q.hp)]);
  await step(60); check('and it comes to you', await ev(() => Object.keys(D.haul).length) > 0, await ev(() => [D.haul, D.loose.map((l) => [l.mat, Math.round(l.x), Math.round(l.y), l.t]), A.player.x, A.player.y]));
  await ev(() => { const h = nodes().find((o) => o.node.hatch); if (h) { h.hp = 0; D.finish(h, 'hand'); } else D.findHatch(600, 340); A.player.setPosition(300, 600); }); await step(30); await shot('flow-hatch'); await ev(() => A.player.setPosition(D.hatch.x, D.hatch.y)); await step(90); await settle(4); check('down a floor', await ev(() => D.floor) === 2, [await ev(() => D.floor), n0]);
  await ev(() => { for (let i = 0; i < 20; i++) D.take(i % 5 ? 'clinker' : 'brasslode'); D.take('smallheart'); D.haul['crate:item-rare'] = 1; }); await step(160); const xp = await ev(() => K.SK().xp.mining); check('mining xp', xp > await ev(() => K.xpFor(30)), xp); await calm(); await ev(() => A.player.setPosition(600, 480)); await step(5); await ev(() => { const L = 600; A.player.setPosition(L, 600); }); const m0 = await ev(() => K.matCount('clinker')); await ev(async () => { const f = await import('/src/skills/mine/DigFloor.ts'); window.LF = f.LIFT; A.player.setPosition(LF.x, LF.y); }); await step(120); await settle(4); check('up the lift', (await active()).includes('HaulScene'), await active()); await step(40); await shot('haul-1'); await step(150); await shot('haul-2'); check('the haul is paid, once', await ev(() => K.matCount('clinker')) >= m0 + 16 && await ev(() => K.SK().dig === null), [m0, await ev(() => K.matCount('clinker'))]);
  await page.keyboard.press('Space'); await step(3); await page.keyboard.press('Space'); await settle(6); check('and back in the court, where the crate opens', (await active()).some((k) => ['IsleWorldScene', 'CrateScene'].includes(k)), await active());
  await dig('powder', 1); await ev(() => { D.haul['good:clinker'] = 20; A.player.hp = 1; A.player.takeDamage(50); }); await step(80); await settle(3); check('falling still pays half', (await active()).includes('HaulScene'), await active()); await step(150); await shot('haul-lost');
}
if (PART === 'rooms') {
  await ev(() => skill(60, { pickaxe: 3, lamp: 2 })); for (const k of ['hoard', 'choice', 'rush', 'hearts']) { await dig('brass', 2); const n = await ev(() => D.things.length); await ev((k) => D.enterRoom(k), k); await step(70); await shot(`room-${k}`); await ev(() => D.leaveRoom()); await step(20); check(k, await ev(() => D.things.length) === n && await ev(() => !D.room), [n, await ev(() => D.things.length)]); }
}
if (PART === 'kits') {
  await ev(() => skill(40, { pickaxe: 2 })); for (const el of (process.env.ELS ?? 'fire,water,ice,earth,air,magnet,life,gunpowder,silence,laser,stone,gluttony').split(',')) { await dig('powder', 1, el); await calm(); await ev(() => { const p = A.player, o = nodes().filter((n) => n.node.kind === 'ore' || n.node.kind === 'rock').sort((a, b) => Math.hypot(a.x - 600, a.y - 420) - Math.hypot(b.x - 600, b.y - 420))[0]; window.Q = o; p.setPosition(o.x, o.y + 80); window.S0 = nodes().reduce((s, n) => s + n.hp, 0); }); await step(3); const at = await ev(() => [Q.x * 0.8, Q.y * 0.8]); await page.mouse.move(at[0], at[1]); await step(2, true); const s0 = await ev(() => S0); for (let c = 0; c < 3; c++) { await page.mouse.down(); await step(34); await page.mouse.up(); await step(14); } for (const k of ['e', 'r', 'f']) { await key(k, 6); await step(30); } const s1 = await ev(() => nodes().reduce((s, n) => s + Math.max(0, n.hp), 0)); check(el, s1 < s0, Math.round(s0 - s1)); }
}
if (PART === 'one') {
  // ELS=x: everything that lands on a body, and why it counted or not.
  await ev(() => skill(40, { pickaxe: 2 })); for (const el of process.env.ELS.split(',')) { await dig('powder', 1, el); await calm(); await ev(() => { const p = A.player, o = nodes().filter((n) => n.node.kind === 'ore' || n.node.kind === 'rock').sort((a, b) => Math.hypot(a.x - 600, a.y - 420) - Math.hypot(b.x - 600, b.y - 420))[0]; window.Q = o; p.setPosition(o.x, o.y + 80); window.LOG = []; for (const x of D.things) if (x.f) { const f = x.f, t = f.takeDamage.bind(f); f.takeDamage = (...a) => { const h = f.hp; const r = t(...a); LOG.push([a[0], h, f.hp, x === Q, f === A.npc, D.takes(x), f.isInvincible]); return r; }; } }); await step(3); const at = await ev(() => [Q.x * 0.8, Q.y * 0.8]); await page.mouse.move(at[0], at[1]); await step(2, true); for (let c = 0; c < 3; c++) { await page.mouse.down(); await step(20); if (c === 1) await shot(`one-${el}`); await step(14); await page.mouse.up(); await step(14); } console.log(el, JSON.stringify(await ev(() => ({ log: LOG.slice(0, 6), n: LOG.length, hp: [Q.hp, Q.max], el: A.elementId, proj: (A.projectiles ?? A.playerProjectiles)?.getChildren?.().length, npc: [A.npc.active, A.npc.x, A.npc.y] })))); }
}
if (PART === 'perf') {
  await ev(() => skill(99, { pickaxe: 4, lamp: 4, pouch: 6 })); for (const id of ['slickharbor', 'circuit']) { await dig(id, 8); await ev(() => { for (let i = 0; i < 60; i++) D.drop(300 + i * 9, 300, 'clinker', 1); }); const ms = await ev(() => { const g = window.game; g.loop.callback = g.step.bind(g); const a = []; for (let i = 0; i < 120; i++) { window.__t += 16; const t = performance.now(); g.loop.step(window.__t); a.push(performance.now() - t); } a.sort((x, y) => x - y); return [a[60], a[114]].map((v) => Math.round(v * 10) / 10); }); console.log('   ', id, 'step median, p95 ms (software GL)', ms); }
}
console.log(bad ? `${bad} wrong` : 'ok'); await browser.close(); process.exit(bad ? 1 : 0);
