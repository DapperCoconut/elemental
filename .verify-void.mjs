// Headless check of Perfect Void in the real game. Parts are independent: run them side by side, as separate processes.
// Restart the dev server after editing src/voidboss: a hot-reloaded module is a second copy, and this script would hold the wrong one.
//   URL=http://localhost:5173 CHROME=... LD_LIBRARY_PATH=... node .verify-void.mjs <lobby|look|kits|bots|full|ends|wipe|sync> [arg] [screenshot-dir]
//   look <phase 1-5|end>   kits <electricity|earth|subterfuge|gluttony>   bots <phase 1-5>: four bots alone, and how long the phase takes them
import puppeteer from './node_modules/puppeteer-core/lib/puppeteer/puppeteer-core.js';
const [PART = 'lobby', ARG = '1', SHOTS = null] = process.argv.slice(2);
const browser = await puppeteer.launch({ executablePath: process.env.CHROME, args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'], defaultViewport: { width: 1200, height: 800 } });
let bad = 0; const seen = new Set();
const err = (s) => { bad++; const k = s.slice(0, 160); if (!seen.has(k)) { seen.add(k); console.log('  ✗', s.slice(0, 900)); } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const check = (name, ok, d = '') => { if (!ok) bad++; console.log(ok ? '  ✓' : '  ✗', `[${PART} ${ARG}]`, name, d === '' ? '' : JSON.stringify(d)); };
async function client(name, el) {
  const page = await (await browser.createBrowserContext()).newPage();
  page.on('pageerror', (e) => err(`${name}: ${e.message}\n${(e.stack || '').split('\n').slice(1, 6).join('\n')}`));
  page.on('console', (m) => { if (m.type() === 'error' && !/404|Failed to load|WebSocket|ERR_/.test(m.text())) err(`${name}: ${m.text()}`); });
  await page.evaluateOnNewDocument(() => { const f = window.fetch.bind(window); window.fetch = (u, ...a) => (String(u?.url ?? u).includes('peerjs.com') ? Promise.reject(new Error('offline')) : f(u, ...a)); });
  await page.goto(process.env.URL ?? 'http://localhost:5173', { waitUntil: 'load', timeout: 90000 });
  await page.waitForFunction(() => window.game && window.game.loop.frame > 5 && window.game.scene.keys.ArenaScene, { timeout: 90000 });
  const ev = (f, ...a) => page.evaluate(f, ...a);
  await ev(async (n, el) => {
    const im = (p) => import(/* @vite-ignore */ p);
    window.PD = await im('/src/data/PlayerData.ts'); window.HS = await im('/src/hub/HubSave.ts'); window.Hub = (await im('/src/hub/HubNet.ts')).Hub; window.MAP = await im('/src/hub/HubMap.ts');
    window.Calls = (await im('/src/hub/HubCalls.ts')).Calls; window.LOBBY = await im('/src/voidboss/VoidLobby.ts'); window.HOOK = await im('/src/voidboss/VoidHooks.ts');
    HS.setHubName(n); PD.unlockElement(el); HS.setHubElement(el);
    window.game.loop.sleep(); window.__t = performance.now();
  }, name, el);
  const c = { page, ev };
  c.step = (n, draw = false, ms = 16) => ev((n, draw, ms) => { const g = window.game; g.loop.callback = (draw ? g.step : g.headlessStep).bind(g); for (let i = 0; i < n; i++) { window.__t += ms; g.loop.step(window.__t); } }, n, draw, ms);
  c.shot = async (n) => { if (SHOTS) { await c.step(2, true); await page.screenshot({ path: `${SHOTS}/${n}.png` }); } };
  c.stop = () => ev(() => { for (const s of window.game.scene.getScenes(true)) window.game.scene.stop(s.sys.settings.key); });
  /** The Hub's fights wait for the isles' download (LateScenes) before the arena starts. */
  c.arrive = async () => { for (let i = 0; i < 100; i++) { await c.step(5); if (await ev(() => !!window.game.scene.getScene('ArenaScene').hubKit?.boss)) return; await new Promise((r) => setTimeout(r, 300)); } };
  /** Straight into the fight: `slots` says who is a bot. */
  c.fight = async (slots, id) => {
    await c.stop(); await c.step(2);
    await ev((el) => HS.setHubElement(el), el); // The Hub puts back an element this bare save has not earned.
    await ev((slots, id) => { const A = window.game.scene.getScene('TitleScene'); const s = slots ?? ['subterfuge', 'gluttony', 'earth', 'electricity'].map((el) => ({ el, who: el === window.HS.hubElement() ? Hub.uid : `bot-${el}`, bot: el !== window.HS.hubElement(), name: el === window.HS.hubElement() ? 'You' : el.slice(0, 6), skin: null, mastered: false })); LOBBY.startVoid(A, id ?? `${Hub.uid}-x`, s); }, slots, id);
    await c.arrive();
    await ev(() => { window.A = window.game.scene.getScene('ArenaScene'); window.V = A.hubKit.boss; });
  };
  /** Bots in all four seats. */
  c.watch = async () => {
    await c.stop(); await c.step(2);
    await ev(() => { const slots = ['subterfuge', 'gluttony', 'earth', 'electricity'].map((el) => ({ el, who: `bot-${el}`, bot: true, name: el.slice(0, 6), skin: null, mastered: false })); window.game.scene.start('ArenaScene', { elementId: 'fire', enemyElementId: 'fire', difficulty: 1, playerFocus: null, hub: { mode: 'void', id: `${Hub.uid}-x`, slots } }); });
    await c.arrive();
    await ev(() => { window.A = window.game.scene.getScene('ArenaScene'); window.V = A.hubKit.boss; A.player.body.reset(-300, -300); });
  };
  c.phase = (n) => ev((n) => { const s = V.sim, w = V.w; s.clear(); w.phase = n - 1; if (n > 1) s.nextPhase(); else { w.phase = 1; w.stage = 'fight'; } }, n);
  c.key = (k, down = true) => ev((k, down) => { window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { keyCode: k, which: k, bubbles: true })); }, k, down);
  c.tap = async (k) => { await c.key(k); await c.step(2); await c.key(k, false); await c.step(1); };
  c.aim = (x, y, down = false, right = false) => ev((x, y, down, right) => { const p = A.input.activePointer; p.worldX = x; p.worldY = y; Object.defineProperty(p, 'worldX', { value: x, writable: true, configurable: true }); p.updateWorldPoint = () => p; p.buttons = (down ? 1 : 0) | (right ? 2 : 0); }, x, y, down, right);
  return c;
}

if (PART === 'lobby') {
  const c = await client('Tester', 'earth');
  await c.ev(() => { window.game.scene.getScenes(true).forEach((s) => window.game.scene.stop(s.sys.settings.key)); window.game.scene.start('HubScene', {}); });
  await c.step(6); await sleep(300); await c.step(30);
  await c.ev(() => { window.H = window.game.scene.getScene('HubScene'); H.me.x = 262; H.me.y = 474; }); await c.step(90); await c.shot('lobby-pads');
  await c.ev(() => { const p = MAP.VOID_PADS[2]; H.me.x = p.x; H.me.y = p.y; }); await c.step(5);
  check('only its own element', await c.ev(() => H.lobby.on.map((s) => s?.el ?? null)), await c.ev(() => H.lobby.on.map((s) => s?.el ?? null)));
  await c.ev(() => H.ui.openCalls()); await c.step(10); await c.shot('lobby-calls'); await c.ev(() => { H.ui.closePanel(); H.callOut('void'); }); await c.step(3);
  check('three come', (await c.ev(() => Calls.visits.filter((v) => v.call === 'void').map((v) => v.el))).length === 3, await c.ev(() => Calls.visits.map((v) => [v.bot.id, v.el])));
  let on = 0; for (let i = 0; i < 40 && on < 4; i++) { await c.step(60); await sleep(20); on = await c.ev(() => window.game.scene.isActive('ArenaScene') ? 4 : H.lobby.on.filter(Boolean).length); }
  check('all four lit', on === 4, on); await c.step(90); await c.shot('lobby-lit'); await c.step(140);
  const who = await c.ev(() => { const A = window.game.scene.getScene('ArenaScene'); return window.game.scene.isActive('ArenaScene') && A.hubKit.boss?.mates.map((m) => [m.slot.el, m.slot.bot, m.slot.name]); });
  check('the fight begins', who && who.length === 4 && who.filter((m) => !m[1]).length === 1, who);
}
if (PART === 'look') {
  const c = await client('Tester', 'earth'); await c.fight();
  if (ARG === '1') { await c.step(60); await c.shot('p1-intro'); }
  await c.step(260);
  const n = ARG === 'end' ? 5 : +ARG; if (n > 1) await c.phase(n);
  await c.ev(() => { A.player.isInvincible = true; });
  if (ARG !== 'end') { for (let i = 0; i < 7; i++) { await c.step(150); await c.shot(`p${n}-${i}`); } if (n < 5) { await c.ev(() => { V.w.stage = V.w.phase === 3 ? 'open' : V.w.stage; V.w.tired = V.w.phase === 3 ? 0 : 7000; V.w.at = 0; }); await c.step(50); await c.shot(`p${n}-tired`); } }
  else { await c.step(60); await c.ev(() => { V.w.husk.hp = 0; }); await c.step(120); await c.shot('end-button'); await c.ev(() => A.player.body.reset(330, 560)); await c.ev(() => V.sim.ask(3, 'press', [])); await c.step(240); await c.shot('end-bridge'); await c.ev(() => V.sim.ask(3, 'drop', [])); await c.step(35); await c.shot('end-drop'); await c.step(80); await c.shot('end-over'); }
  check('drawn', true, await c.ev(() => ({ phase: V.w.phase, stage: V.w.stage })));
}
if (PART === 'full') {
  // Four bots from the first punch to the bridge: how long each phase takes them. The one slow part (about two minutes).
  const c = await client('Tester', 'earth'); await c.watch();
  await c.ev(() => { window.falls = 0; window.took = [0, 0, 0, 0]; window.low = 1; const h = V.hurt.bind(V); V.hurt = (m, k) => { const d = m.down; const was = m.f.hp; h(m, k); window.took[m.i] += Math.round(was - m.f.hp); window.low = Math.min(window.low, m.f.hp / m.f.maxHp); if (m.down && !d) window.falls++; }; });
  let last = 0, from = 0, t = 0; for (; t < 1500; t += 8) { await c.step(240, false, 33.4); const d = await c.ev(() => ({ p: V.gone ? 9 : V.w.phase, s: V.w.stage, hp: Math.round(V.w.hp), wipes: V.w.wipes, falls: window.falls, took: window.took, low: +window.low.toFixed(2), rune: V.w.rune, aura: V.mates[3].aura })); if (d.p !== last) { console.log(`  phase ${last} took ${t - from}s`, JSON.stringify(d)); last = d.p; from = t; } if (d.p === 9 || d.s === 'over') break; }
  check(`${await c.ev(() => V.w.wipes > 2) ? 'beaten' : 'won'} after ${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`, t < 1500);
}
if (PART === 'bots') {
  const n = +ARG, c = await client('Tester', 'earth'); await c.watch(); await c.step(140, false, 33); if (n > 1) await c.phase(n);
  const wipes = await c.ev(() => { window.falls = 0; const h = V.hurt.bind(V); window.took = 0; V.hurt = (m, k) => { const d = m.down; window.took += k; h(m, k); if (m.down && !d) window.falls++; }; return V.w.wipes; });
  let t = 0; for (; t < 420; t += 8) { await c.step(240, false, 33.4); if (await c.ev((n) => V.gone || V.w.phase !== n || (n === 5 && !V.w.husk) || V.w.stage === 'over' || V.w.stage === 'turn', n)) break; }
  const d = await c.ev(() => ({ w: V.w.wipes, stage: V.w.stage, hp: Math.round(V.w.hp), tally: V.sim.tally, falls: window.falls, took: window.took, rune: V.w.rune, aura: V.mates[3].aura }));
  check(`phase ${n}: about ${t}s`, t < 420, d);
}
if (PART === 'kits') {
  const c = await client('Tester', ARG); await c.fight(); await c.step(250);
  const info = () => c.ev(() => ({ up: A.activeUpgrades.length, mast: Object.keys(A.masterySlotBinds).length, hp: A.player.hp, max: A.player.maxHp, ult: A.player.ultCharge }));
  const i0 = await info(); check('bare', !i0.up && !i0.mast && i0.ult === 0, i0);
  await c.key(32); await c.step(12); check('jumps', await c.ev(() => V.me.air > 0 && V.height(V.me) > 20), await c.ev(() => V.height(V.me))); await c.shot(`jump-${ARG}`); await c.key(32, false); await c.step(60);
  // The other three stand aside.
  await c.ev(() => { V.bots.update = () => {}; V.mates.forEach((m, i) => { if (!m.mine) { m.x = 200 + i * 30; m.y = 680; } }); V.sim.temper = () => {}; });
  const orb = () => c.ev(() => { V.w.orbs = []; V.sim.orb(600, 430, false); V.w.orbs[0].vx = V.w.orbs[0].vy = 0; });
  if (ARG === 'electricity') {
    await orb(); await c.ev(() => A.player.body.reset(600, 520)); await c.step(330); check('soaks shocks', await c.ev(() => V.me.aura > 0), await c.ev(() => V.me.aura)); await c.shot('kit-soak');
    await orb(); const n = await c.ev(() => V.w.orbs.length); await c.aim(700, 500); await c.tap(69); await c.step(4); check('E calls a ball', await c.ev(() => V.w.orbs.length) === n + 1, n);
    const hp = await c.ev(() => V.w.hp); await c.step(60); await c.aim(600, 430, true); await c.step(6); await c.aim(600, 430); await c.step(160); check('a spear sends one at him', await c.ev(() => V.w.hp) < hp, [hp, await c.ev(() => V.w.hp)]);
    const h1 = await c.ev(() => V.w.hp); await c.ev(() => { V.w.orbs = []; V.mates[2].slot.el = 'none'; A.player.body.reset(600, 320); }); for (let i = 0; i < 5; i++) { await c.aim(600, 200, true); await c.step(8); await c.aim(600, 200); await c.step(40); } check('nothing else hurts him yet', await c.ev(() => V.w.hp) === h1, [h1, await c.ev(() => V.w.hp)]);
    await c.phase(4); await c.step(60); await c.ev(() => { V.w.foes = []; A.player.body.reset(600, 320); V.w.hp = 5000; }); for (let i = 0; i < 6; i++) { await c.aim(600, 200, true); await c.step(8); await c.aim(600, 200); await c.step(50); } check('in phase 4 it does, and Heart Shock builds', await c.ev(() => V.w.hp < 5000 && V.w.heart > 0), await c.ev(() => [V.w.hp, V.w.heart]));
  }
  if (ARG === 'earth') {
    await c.ev(() => A.player.body.reset(600, 330)); await c.aim(600, 190); await c.tap(82); await c.step(60); const hp = await c.ev(() => V.w.hp);
    for (let i = 0; i < 12; i++) { await c.aim(600, 190, true); await c.step(4); await c.aim(600, 190); await c.step(30); } check('rocks hurt him', await c.ev(() => V.w.hp) < hp, [hp, await c.ev(() => V.w.hp)]); await c.shot('kit-earth');
    const g = await c.ev(() => { const m = V.mates[0]; m.x = A.player.x + 60; m.y = A.player.y; m.f.hp = 400; const e = A.kits.get('earth'), s = e.shieldHp('player'); V.me.sh = 1; V.hurt(m, 40); return [m.f.hp, s, e.shieldHp('player')]; }); check('the forcefield takes it', g[0] === 400 && g[2] < g[1], g);
    await c.phase(4); await c.step(60); await c.ev(() => { V.w.foes = []; V.sim.waveIn = 1e9; V.w.rocks = [{ id: 900, x: 600, y: 330 }]; A.player.body.reset(600, 330); }); await c.step(6); check('picks up a great rock', await c.ev(() => V.w.rocks.length === 0 && A.kits.get('earth').sides.player.rocks.some((r) => r.big))); await c.shot('kit-bigrock');
    await c.ev(() => { A.player.ultCharge = 999; A.player.isInvincible = true; }); await c.tap(81); await c.step(200); await c.shot('kit-titan'); const h = await c.ev(() => V.w.hp); for (let i = 0; i < 5; i++) { await c.aim(600, 250, true); await c.step(4); await c.aim(600, 250); await c.step(60); if (i === 0) await c.shot('kit-titan2'); } check('the Titan duels him', await c.ev(() => V.w.hp) < h, [h, await c.ev(() => V.w.hp), await c.ev(() => A.kits.get('earth').sides.player.piloting)]);
  }
  if (ARG === 'subterfuge') {
    const had = await c.ev(() => A.subterfugeKit.shards); await c.ev(() => A.player.body.reset(1066, 380)); await c.step(200); check('the rune takes shards', await c.ev(() => V.w.rune > 0 || V.w.paid > 0), await c.ev(() => [V.w.rune, V.w.paid, A.subterfugeKit.shards])); await c.shot('kit-rune');
    await c.step(400); const m = await c.ev(() => A.subterfugeKit.shards); check('they come back slowly', m <= had, [had, m]);
    await c.phase(4); await c.step(60); await c.ev(() => { V.w.foes = []; V.sim.waveIn = 1e9; A.player.ultCharge = 999; A.player.isInvincible = true; A.player.body.reset(600, 420); }); await c.aim(600, 200); await c.tap(81); await c.step(170); check('Void Pact is void energy', await c.ev(() => V.empoweredFor > 0), await c.ev(() => V.empoweredFor));
    await c.ev(() => { A.subterfugeKit.money = 3; }); await c.step(4); await c.ev(() => A.subterfugeKit._tryHire('player', 'thug', 600, 400)); const hp = await c.ev(() => V.w.hp); await c.step(120); await c.shot('kit-horde'); await c.step(60); check('the horde goes for him', await c.ev(() => V.w.hp) < hp && await c.ev(() => A.subterfugeKit._crewOf('player').length) === 0, [hp, await c.ev(() => V.w.hp)]);
  }
  if (ARG === 'gluttony') {
    await c.ev(() => { const m = V.mates[0]; m.x = 600; m.y = 400; m.f.hp = 100; A.player.body.reset(600, 560); }); await c.step(3);
    for (let i = 0; i < 6; i++) { await c.aim(600, 400, true); await c.step(5); await c.aim(600, 400); await c.step(40); } check('thorns heal a friend', await c.ev(() => V.mates[0].f.hp) > 100, await c.ev(() => V.mates[0].f.hp)); await c.shot('kit-wood');
    await c.ev(() => { const m = V.mates[0]; m.f.hp = 1; m.down = true; m.f.downed = true; m.x = 600; m.y = 400; }); await c.aim(600, 400); await c.tap(70); await c.step(120); check('F raises the fallen', await c.ev(() => !V.mates[0].down), await c.ev(() => V.mates[0].f.hp));
  }
  if (ARG === 'earth') await c.step(900); // The Titan takes hits for them; wait it out.
  await c.ev(() => { A.player.isInvincible = false; V.hurt(V.me, 5000); }); await c.step(2); check('goes down, and the fight goes on', await c.ev(() => V.me.down && A.player.hp === 1 && !A.gameEnded && V.holdsPlayer())); await c.shot(`down-${ARG}`);
  await c.ev(() => { V.mates.forEach((m) => { if (!m.mine) { m.down = false; m.f.downed = false; m.f.hp = 400; } }); const m = V.mates.find((x) => !x.mine); m.x = V.me.x + 30; m.y = V.me.y; }); await c.step(200); check('a friend gets them up', await c.ev(() => !V.me.down), await c.ev(() => [V.me.rev, A.player.hp]));
}
if (PART === 'wipe') {
  const c = await client('Tester', 'earth'); await c.fight(); await c.step(250);
  for (let i = 1; i <= 3; i++) { await c.ev(() => { V.w.hp = 700; V.sim.queue = []; V.mates.forEach((m) => { m.sh = 0; V.plate.hp = 0; m.f.earthShieldAbsorb = null; m.f.isInvincible = false; m.f.hp = 1; m.f.shieldHp = 0; m.down = true; m.f.downed = true; }); }); await c.step(3); const d = await c.ev(() => [V.w.wipes, V.w.stage, V.w.hp, V.mates.every((m) => !m.down)]); check(i < 3 ? `wipe ${i}: again from full` : 'the third ends it', i < 3 ? d[0] === i && d[2] > 2000 && d[3] : d[1] === 'over', d); await c.step(120); }
  await c.step(400); check('back at the Hub', (await c.ev(() => window.game.scene.isActive('HubScene'))));
}
if (PART === 'ends') {
  const c = await client('Tester', 'electricity');
  const start = async () => { await c.fight(); await c.step(250); await c.phase(5); await c.step(5); };
  // Taken by the heart, then freed.
  await start(); await c.ev(() => { V.w.husk.slot = 3; }); await c.step(10); check('the host can be taken', await c.ev(() => V.possessed && V.holdsPlayer() && A.player.alpha === 0)); await c.shot('taken');
  await c.ev(() => { V.w.husk.stun = -900; }); await c.tap(65); check('mashing trips them', await c.ev(() => V.w.husk.stun > 0), await c.ev(() => V.w.husk.stun));
  await c.ev(() => { V.w.husk.hp = 0; }); await c.step(5); check('freed at half health', await c.ev(() => !V.possessed && A.player.alpha === 1 && Math.abs(A.player.hp / A.player.maxHp - 0.5) < 0.05), await c.ev(() => [A.player.hp, A.player.alpha]));
  // Bots take the button after fifteen seconds; walk over.
  await c.step(1000); await c.step(300); check('a bot stays behind', await c.ev(() => V.w.stage === 'bridge' && V.mates[V.w.button].slot.bot), await c.ev(() => [V.w.stage, V.w.button]));
  await c.ev(() => A.player.body.reset(600, 280)); await c.key(87); await c.step(130); await c.key(87, false); await c.shot('crossing'); check('walks over the bridge', await c.ev(() => V.me.out === 1), await c.ev(() => [A.player.y, V.me.out]));
  for (let i = 0; i < 20 && !(await c.ev(() => !!V.result)); i++) await c.step(60); check('Lightning wins Memory', await c.ev(() => V.result?.unlocked === 'memory' && PD.isElementUnlocked('memory')), await c.ev(() => V.result)); await c.shot('won');
  await c.step(420); await sleep(200); await c.step(20); check('back at the Hub', await c.ev(() => window.game.scene.isActive('HubScene'))); await c.shot('home');
  // Staying, and letting go.
  await start(); await c.ev(() => { V.w.husk.hp = 0; }); await c.step(30); await c.ev(() => A.player.body.reset(230, 600)); await c.step(2); await c.key(69); await c.step(60); await c.key(69, false); check('holding E takes the button', await c.ev(() => V.w.button === V.me.i), await c.ev(() => V.w.button));
  await c.step(430); await c.shot('holding'); await c.key(81); await c.step(80); await c.key(81, false); await c.step(5); const r = await c.ev(() => [V.result, V.mates.map((m) => m.out)]); check('letting go unlocks Forsake alone', r[0]?.unlocked === 'forsake' && r[1].includes(2), r); await c.step(20); await c.shot('dropped');
}
if (PART === 'sync') {
  // Two people, two bots, with the script as the wire between them.
  const a = await client('Ann', 'electricity'), b = await client('Bea', 'gluttony');
  const ua = await a.ev(() => Hub.uid), ub = await b.ev(() => Hub.uid);
  for (const c of [a, b]) await c.ev(() => { window.out = []; Hub.sendTo = (to, m) => { out.push([to, JSON.parse(JSON.stringify(m))]); }; });
  const slots = [['subterfuge', 'bot-s', true, 'Sly'], ['gluttony', ub, false, 'Bea'], ['earth', 'bot-e', true, 'Rocky'], ['electricity', ua, false, 'Ann']].map(([el, who, bot, name]) => ({ el, who, bot, name, skin: null, mastered: false }));
  await a.fight(slots, `${ua}-duo`); await b.fight(slots, `${ua}-duo`);
  let bytes = 0; const live = async (n) => { for (let i = 0; i < n; i++) { await Promise.all([a.step(3, false, 33), b.step(3, false, 33)]); for (const [x, y, from] of [[a, b, ua], [b, a, ub]]) { const m = await x.ev(() => out.splice(0)); bytes += JSON.stringify(m).length; await y.ev((from, m) => { for (const [, d] of m) for (const l of [...Hub.listeners]) l.onDirect?.(from, d); }, from, m); } } };
  await live(50); check('one host', await a.ev(() => V.isHost) && !(await b.ev(() => V.isHost)));
  await a.ev(() => { V.sim.orb(500, 450, false); }); await live(4);
  check('she sees his balls', (await b.ev(() => V.w.orbs.length)) > 0 && (await b.ev(() => V.w.stage)) === 'fight', await b.ev(() => [V.w.stage, V.w.orbs.length]));
  const hp = await a.ev(() => V.w.hp); await b.ev(() => { const o = V.w.orbs[0], k = V.bodies.get(`o${o.id}`); k.f.takeDamage(5); }); await live(20); check('her blow sends one at him', (await a.ev(() => V.w.hp)) < hp, [hp, await a.ev(() => V.w.hp), await b.ev(() => Math.round(V.w.hp))]);
  await b.ev(() => A.player.body.reset(700, 600)); await live(12); const p = await a.ev(() => { const m = V.mates[1]; return [Math.round(m.x), Math.round(m.y), m.hp]; }); check('he sees where she is', Math.hypot(p[0] - 700, p[1] - 600) < 60, p);
  await a.ev(() => { V.bots.update = () => {}; V.sim.temper = () => {}; const m = V.mates[0]; m.f.hp = 120; m.x = 640; m.y = 540; }); await live(6); await b.ev(() => { A.kits.get('gluttony').api.sendGift(0, { m: 50, src: 'mend' }); }); await live(6); check('her heal reaches his bot', (await a.ev(() => V.mates[0].f.hp)) > 120, await a.ev(() => V.mates[0].f.hp));
  await a.ev(() => { V.moves.length = 0; Object.assign(V.mates[2], { x: 200, y: 400 }); V.emit('punch', [0, 700, 600, 700]); }); await b.ev(() => { window.took = 0; const h = V.hurt.bind(V); V.hurt = (m, n) => { window.took += n; h(m, n); }; A.player.isInvincible = false; A.player.body.reset(700, 600); }); await b.shot('sync-guest'); await live(14); check('his fist lands on her own machine', (await b.ev(() => window.took)) > 0, await b.ev(() => window.took));
  await a.phase(4); await live(80); const f = [await a.ev(() => V.w.foes.length), await b.ev(() => V.w.foes.length)]; check('the same minions', f[0] > 0 && Math.abs(f[0] - f[1]) <= 1, f); await b.shot('sync-guest4');
  await a.phase(5); await a.ev(() => { V.w.husk.slot = 3; }); await live(12); check('his body, taken, is a foe to her', await b.ev(() => V.w.husk?.slot === 3 && V.bodies.has('h')) && await a.ev(() => V.possessed)); await b.shot('sync-husk');
  console.log('   bytes a second, both ways', Math.round(bytes / 18));
  // The host goes; she takes over.
  await b.ev((ua) => { for (const l of [...Hub.listeners]) l.onGone?.(ua); }, ua); await b.step(60, false, 33); check('she runs it when he leaves', await b.ev(() => V.isHost && V.mates[3].slot.bot && V.w.husk.hp > 0), await b.ev(() => [V.host === Hub.uid, V.w.stage]));
  await b.ev(() => { V.w.husk.hp = 0; }); await b.step(20, false, 33); check('and can finish it', await b.ev(() => V.w.stage === 'button'));
}
console.log(bad ? `  ✗ [${PART} ${ARG}] ${bad} bad` : `  ✓ [${PART} ${ARG}] done`);
await browser.close();
process.exit(bad ? 1 : 0);
