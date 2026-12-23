// Headless check of Legends in the real game: every screen, fights with full builds on both sides, champions, and the
// last boss. Needs the dev server on :5173. Parts are independent, so run them as separate processes (three at most).
// Use a dev server started after your last edit (URL=...): one that has hot-reloaded holds two copies of the save.
//   CHROME=... LD_LIBRARY_PATH=... node .verify-legends.mjs <screens|fights|fights2|zodiac|melt|loops|hunt> [screenshot-dir]
import puppeteer from './node_modules/puppeteer-core/lib/puppeteer/puppeteer-core.js';
const PART = process.argv[2] ?? 'screens', SHOTS = process.argv[3] ?? null;
const browser = process.env.CHROME
  ? await puppeteer.launch({ executablePath: process.env.CHROME, args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'], defaultViewport: { width: 1200, height: 800 } })
  : await puppeteer.connect({ browserURL: 'http://127.0.0.1:9222', defaultViewport: { width: 1200, height: 800 } });
const page = await browser.newPage();
let bad = 0, where = 'boot';
const seen = new Set();
const err = (s) => { bad++; const k = s.slice(0, 160); if (!seen.has(k)) { seen.add(k); console.log(`  ✗ [${where}]`, s.slice(0, s.startsWith('DEEP') ? 6000 : 700)); } };
page.on('pageerror', (e) => err(`${e.message}\n${(e.stack || '').split('\n').slice(1, 5).join('\n')}`));
page.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) err(m.text()); });
// A frozen page answers nothing: after twenty seconds without a reply, stop it where it is and print the stack.
const cdp = await page.createCDPSession(); await cdp.send('Debugger.enable');
let beat = Date.now();
cdp.on('Debugger.paused', (e) => { console.log(`  ✗ [${where}] FROZEN at`); for (const f of e.callFrames.slice(0, 60)) console.log('     ', f.functionName, f.url.replace(/.*\//, '').replace(/\?.*/, ''), f.location.lineNumber + 1); process.exit(1); });
setInterval(() => { if (Date.now() - beat > 20000) { beat = Infinity; cdp.send('Debugger.pause').catch(() => {}); } }, 1000).unref();
// A runaway loop only shows itself in the frames that repeat, so keep a deep stack and print it once.
await page.evaluateOnNewDocument(() => { Error.stackTraceLimit = 60; const o = console.error; console.error = (...a) => { const e = a.find((x) => x instanceof RangeError); if (e && !window.__deep) { window.__deep = e; setTimeout(() => o('DEEP ' + e.stack.split('\n').slice(1).map((l) => l.trim().split('http')[0] + (/([\w]+\.\w+)(\?[^:]*)?(:\d+)/.exec(l) ?? []).slice(1).filter((x) => x && x[0] !== '?').join('')).join(' < ')), 0); } o(...a); }; });
await page.goto(process.env.URL ?? 'http://localhost:5173', { waitUntil: 'load', timeout: 60000 });
await page.waitForFunction(() => window.game && window.game.loop.frame > 5, { timeout: 60000 });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ev = async (fn, ...a) => { beat = Date.now(); const r = await page.evaluate(fn, ...a); beat = Date.now(); return r; };
const check = (name, ok, detail = '') => { if (!ok) bad++; console.log(ok ? '  ✓' : '  ✗', name, detail === '' ? '' : JSON.stringify(detail)); };
await ev(async () => {
  const [run, save, relics, boons, tree, foes, focus] = await Promise.all(['legends/LegendsRun', 'legends/LegendsSave', 'legends/Relics', 'legends/Boons', 'data/MutationTree', 'legends/LegendsFoes', 'legends/GenericFocuses'].map((p) => import(`/src/${p}.ts`)));
  window.L = { run, save, relics, boons, tree, foes, focus };
});
await ev(() => { window.game.loop.sleep(); window.__t = performance.now(); });
const step = (n, draw = false) => ev((n, draw) => { const g = window.game; g.loop.callback = (draw ? g.step : g.headlessStep).bind(g); for (let i = 0; i < n; i++) { window.__t += 16; g.loop.step(window.__t); } }, n, draw);
const shot = async (name) => { if (SHOTS) { await step(1, true); beat = Infinity; await page.screenshot({ path: `${SHOTS}/${name}.png` }); beat = Date.now(); } };
const go = async (key, data) => { await ev((key, data) => { for (const s of window.game.scene.getScenes(true)) window.game.scene.stop(s.sys.settings.key); window.game.scene.start(key, data); }, key, data); await step(4); };
// Tweens run on the wall clock, so what they bring in needs real time to pass.
const settle = async () => { for (let i = 0; i < 6; i++) { await sleep(130); await step(2); } };
const active = () => ev(() => window.game.scene.getScenes(true).map((s) => s.sys.settings.key));

if (PART === 'screens') {
  const map = async (name, mod) => { where = name; await ev((src) => { const run = window.L.save.getRun(0); run.offers = []; run.open = null; run.shop = null; delete run.camp; delete run.event; delete run.crowning; (new Function('run', 'L', src))(run, window.L); }, mod ?? ''); await go('LegendsMapScene', { slot: 0 }); await settle(); check(name, (await active()).includes('LegendsMapScene')); await shot(name); };
  const press = (k) => ev((k) => { const s = window.game.scene.getScene('LegendsMapScene'), r = window.L.save.getRun(0); (new Function('s', 'r', 'L', k))(s, r, window.L); }, k);
  where = 'sky'; await ev(() => { window.L.save.inscribe({ element: 'fire', sign: 'leo', tier: 0, at: Date.now(), wins: 19 }); window.L.save.inscribe({ element: 'water', sign: 'leo', tier: 1, at: Date.now(), wins: 21 }); window.L.save.inscribe({ element: 'snow', sign: 'pisces', tier: 1, at: Date.now(), wins: 21 }); window.L.run.newRun(0, 'fire', 0); });
  await go('LegendsScene', {}); await settle(); await shot('sky');
  await ev(() => { const s = window.game.scene.getScene('LegendsScene'); s.phase = 'element'; s.render(); }); await settle(); await shot('pick-element');
  await ev(() => { const s = window.game.scene.getScene('LegendsScene'); s.phase = 'tier'; s.tier = 1; s.render(); }); await settle(); await shot('pick-tier'); check('the door', (await active()).includes('LegendsScene'));
  await map('map-1');
  await press(`s.press(r.map.nodes.find((n) => n.foe))`); await settle(); await shot('foe-first');
  await press(`s.openFoe(r.map.nodes.find((n) => n.kind === 'boss'), false)`); await settle(); await shot('foe-champion');
  await map('offer', `const rng = L.run.dice(run, 'x'); run.offers.push({ title: 'Take one', cards: L.run.dealHand(run, 'fight', 3, rng), skip: 12, reroll: 10, from: 'fight' });`);
  await map('offer-boss', `run.offers.push({ title: 'Spoils of the champion', cards: L.run.dealHand(run, 'boss', 3, L.run.dice(run, 'y')), from: 'boss' });`);
  await map('offer-mastery', `run.offers.push({ title: 'The trial is passed', cards: [{ kind: 'mastery' }] });`);
  await map('offer-focus', `run.offers.push({ title: 'Take a focus', cards: L.run.focusCards(run) });`);
  await map('offer-charms', `run.offers.push({ title: 'Take a charm', cards: L.run.charmCards(run, 3, L.run.dice(run, 'z'), 0.5) });`);
  const at = (kind) => `const n = run.map.nodes.find((x) => x.kind === '${kind}') ?? run.map.nodes.find((x) => x.row === 2); n.kind = '${kind}'; run.at = n.id; run.open = n.id; run.done = run.done.filter((d) => d !== n.id);`;
  const rich = `const rng = L.run.dice(run, 'r'); for (let i = 0; i < 16; i++) { const h = L.run.dealHand(run, i % 4 ? 'elite' : 'boss', 3, rng); L.run.takeCard(run, h[i % 3]); } for (const s of ['click', 'e', 'r']) L.run.takeCard(run, { kind: 'upgrade', slot: s }); L.run.takeCard(run, { kind: 'mastery' }); L.run.takeCard(run, { kind: 'focus', id: L.focus.legendFocuses(run.element)[0] }); run.dust = 210;`;
  await map('shop', `${rich} ${at('shop')} run.shop = L.run.stockShop(run);`);
  await map('forge', at('forge')); await map('mutagen', at('mutagen')); await map('campfire', at('campfire'));
  await map('campfire-lit', `${at('campfire')} run.camp = { boon: run.build.boons[0], n: 2 };`);
  await map('event', `${at('event')} run.event = 'sleeping-giant';`);
  await press(`s.showEvent()`); await settle();
  await map('build'); await press('s.openBuild()'); await settle(); await shot('build-sheet');
  await map('summit', `const b = run.map.nodes.find((n) => n.kind === 'boss'); run.at = b.id; run.done.push(b.id);`);
  await map('map-2', `L.run.climbOn(0, run);`);
  await press(`s.openFoe(r.map.nodes.find((n) => n.kind === 'elite') ?? r.map.nodes.find((n) => n.foe), true)`); await settle(); await shot('foe-elite');
  await map('map-3', `L.run.climbOn(0, run);`);
  await press(`s.openFoe(r.map.nodes.find((n) => n.kind === 'final'), true)`); await settle(); await shot('foe-zodiac');
  await map('crowning', `run.crowning = ['scorpio', 'leo', 'aquarius'];`);
  await map('map-4', `run.endless = true; L.run.climbOn(0, run);`);
  where = 'over'; const over = await ev(() => { const r = window.L.save.getRun(0); r.lives = 0; return JSON.parse(JSON.stringify(r)); });
  await go('LegendsMapScene', { slot: 0, result: { won: false, nodeId: '1-0', rank: 'fight', dust: 0, shards: 0, over } }); await settle(); await shot('over'); check('the end', (await active()).includes('LegendsMapScene'));
}

const arena = (fn, ...a) => ev((src, ...a) => { const sc = window.game.scene.getScene('ArenaScene'); return (new Function('sc', 'a', `return (${src})(sc,...a)`))(sc, a); }, fn.toString(), ...a);
/** Start the fight on a kind of square, with both sides carrying `n` of everything. */
const fight = async (el, map, kind, n, more = null) => {
  await ev((el, map, kind, n, more) => {
    const { run: R, save, foes, relics } = window.L, run = R.newRun(0, el, 0), rng = window.L.tree.seededRng(`${el}${map}${kind}`);
    for (let i = 0; i < map; i++) R.climbOn(0, run);
    for (const c of ['click', 'e', 'r', 'f', 'q']) if (n) R.takeCard(run, { kind: 'upgrade', slot: c });
    if (n) { R.takeCard(run, { kind: 'mastery' }); R.takeCard(run, { kind: 'focus', id: window.L.focus.legendFocuses(el)[0] }); }
    for (let i = 0; i < n; i++) { const h = R.dealHand(run, i % 2 ? 'boss' : 'elite', 4, rng); h.forEach((c) => R.takeCard(run, c)); }
    const node = run.map.nodes.find((x) => x.kind === kind) ?? run.map.nodes.find((x) => x.foe);
    node.foe.items.push(...foes.sample(relics.relicPool('item'), n, rng).map((x) => x.id)); node.foe.artifacts.push(...foes.sample(relics.relicPool('artifact'), n >> 1, rng).map((x) => x.id));
    if (more) for (const b of [run.build, node.foe]) { b.artifacts.push(...more.artifacts.filter((x) => !b.artifacts.includes(x))); b.boons.push(...more.boons); }
    run.at = node.id; run.done = run.done.filter((d) => d !== node.id); save.setRun(0, run); window.__node = node.id;
  }, el, map, kind, n, more);
  await go('LegendsMapScene', { slot: 0 });
  await ev(() => { const s = window.game.scene.getScene('LegendsMapScene'); s.fight(s.run.map.nodes.find((x) => x.id === window.__node)); });
  await step(30);
};

const FIGHTS = { fights: [['fire', 0, 'fight', 0], ['fire', 0, 'boss', 3], ['snow', 1, 'boss', 5]], fights2: [['earth', 1, 'elite', 5], ['mirror', 2, 'elite', 6], ['sand', 3, 'boss', 8]] };
if (FIGHTS[PART]) {
  for (const [el, map, kind, n] of FIGHTS[PART]) {
    where = `${el} map ${map + 1} ${kind}`;
    await fight(el, map, kind, n);
    const s = await arena((sc) => ({ foe: sc.npcElementId, hp: [sc.player.maxHp, sc.npc.maxHp], up: sc.activeUpgrades?.length, nUp: sc.npcUpgrades.length, mast: sc.npcMasteryOn, kit: sc.legendsKit.hosts.map((h) => h.scripts.length + h.items.behaviors.length + (h.vault ? 100 : 0)) }));
    check(where, s.hp.every((x) => Number.isFinite(x) && x > 0) && s.up === (n ? 5 : 0), s);
    await arena((sc) => { sc.player.immortal = true; sc.npc.immortal = true; });
    // Ten seconds of it, casting everything there is.
    for (let i = 0; i < 20; i++) {
      await arena((sc, i) => { sc.player.setPosition(300 + (i % 5) * 60, 260 + (i % 3) * 70); const ab = sc.playerElement.abilities[i % 5]; if (ab) { sc.player.resetCooldown?.(ab.id); try { sc.player.castAbility(ab.id, sc.buildPlayerContext(sc.npc.x, sc.npc.y)); } catch (e) { console.error('cast', ab.id, e.stack); } } if (sc.npc.hp < sc.npc.maxHp * 0.3) sc.npc.hp = sc.npc.maxHp * 0.55; }, i);
      await step(30);
      if (i === 10) { if (kind === 'boss') { await arena((sc) => { sc.npc.hp = Math.round(sc.npc.maxHp * 0.5); }); await step(200); check('  the champion rises', await arena((sc) => sc.legendsKit.champion?.risen === true)); } await shot(`fight-${el}-${kind}`); }
      if (!(await active()).includes('ArenaScene')) break;
    }
    if ((await active()).includes('ArenaScene')) {
      check('  numbers stay numbers', await arena((sc) => [sc.player.hp, sc.npc.hp, sc.player.x, sc.npc.x, sc.gauntletSpeedMult, sc.npcBuildSpeedMult, sc.npc.islesIncomingMult, sc.player.islesIncomingMult].every(Number.isFinite)));
      await arena((sc) => { sc.gameEnded = false; sc.endGame(true); });
    }
    await step(80); await settle(); await step(60);
    check('  back on the map, with cards', (await active()).includes('LegendsMapScene') && await ev(() => window.L.save.getRun(0).done.includes(window.__node) && window.L.save.getRun(0).offers.length > 0), await active());
  }
  where = 'giving up'; await fight('water', 0, 'fight', 0);
  await ev(() => { const g = window.game; g.scene.getScene('ArenaScene').openPauseMenu?.(); }); await step(10); await shot('pause');
  await arena((sc) => sc.endGame(false)); await step(80); await settle();
  check('a loss costs a life', await ev(() => window.L.save.getRun(0).lives) === 2, await active());
}

// How fast a finished build takes the last boss apart while its owner stands still, and with what.
if (PART === 'melt') {
  for (const n of [0, 3, 6]) {
    where = `melt ${n}`; await fight('ice', 2, 'final', n); await step(330);
    const at = await arena((sc) => {
      sc.player.immortal = true; const o = sc.npc.takeDamage.bind(sc.npc), log = (window.__log = {}); let who = 'game';
      const h = sc.legendsKit.hosts[0], ids = sc.legends.you.items.concat(sc.legends.you.artifacts);
      h.scripts.forEach((s, i) => { for (const k of ['update', 'onCast', 'onHitDealt', 'onHitTaken']) { const f = s[k]; if (f) s[k] = (...a) => { const w = who; who = `script ${i} ${k}`; try { return f.apply(s, a); } finally { who = w; } }; } });
      sc.npc.takeDamage = (amt, ...r) => { const b = sc.npc.hp; o(amt, ...r); const d = b - sc.npc.hp, e = (log[who] ??= [0, 0, 0]); e[0]++; e[1] += Math.round(amt); e[2] += Math.round(d); };
      return { hp: sc.npc.hp, ids: ids.length, taken: sc.npc.islesIncomingMult };
    });
    await step(450);
    console.log(`n=${n}`, JSON.stringify(at), 'after 7s:', JSON.stringify(await arena((sc) => ({ hp: sc.npc.hp, phase: sc.worldBossKit.phaseIdx, taken: sc.npc.islesIncomingMult }))), JSON.stringify(await ev(() => Object.entries(window.__log).sort((a, b) => b[1][2] - a[1][2]).slice(0, 7))));
  }
}

// Random full builds on both sides, struck with plain blows while they fight: any two effects that answer each other for ever
// overflow the stack here. `hunt` picks new builds every run, so run a few at once.
if (PART.startsWith('hunt')) {
  const els = process.env.ELS?.split(',') ?? ['mirror', 'mirror', 'growth', 'fire', 'light', 'gravity'], until = Date.now() + 60_000; let n = 0, hurt = 0;
  for (; Date.now() < until; n++) {
    const el = els[n % els.length]; where = `${PART} ${n} ${el}`; await fight(el, 2, 'elite', 6);
    hurt += await arena((sc) => { sc.player.immortal = sc.npc.immortal = true; let c = 0; for (const f of [sc.player, sc.npc]) { const o = f.onDamaged; f.onDamaged = (x) => { c++; window.__hurts = c; if (f === sc.player) { const st = Error.stackTraceLimit; (window.__blows ??= []).push([+(x / f.maxHp).toFixed(2), Math.round(x), sc.npcElementId, x > f.maxHp * 0.7 ? new Error().stack.split('\n').slice(3, 12).map((l) => (/at (\S+)/.exec(l) ?? [])[1]).join('<') : '']); } return o?.(x); }; } window.__hurts = 0; return 0; });
    for (let i = 0; i < 10; i++) {
      // Every other build fights with healing turned to harm (Radiation), which makes "heal when hit" answer itself.
      if (n % 2) await arena((sc) => { for (const f of [sc.player, sc.npc]) f.healInvertedUntil = Date.now() + 60_000; });
      await arena((sc, i) => { for (const [f, by] of [[sc.npc, sc.player], [sc.player, sc.npc]]) { f.hp = Math.max(f.hp, f.maxHp * 0.6); f.lastDamageOwner = by === sc.player ? 'player' : 'npc'; for (const d of [12, 45]) f.takeDamage(d, { source: by }); } const ab = sc.playerElement.abilities[i % 5]; sc.player.resetCooldown?.(ab.id); sc.player.castAbility(ab.id, sc.buildPlayerContext(sc.npc.x, sc.npc.y)); }, i);
      await step(12);
    }
    hurt += await ev(() => window.__hurts);
  }
  const bl = await ev(() => { const a = window.__blows.sort((a, b) => b[0] - a[0]); return { all: a.length, over70: a.filter((x) => x[0] > 0.7).length, over35: a.filter((x) => x[0] > 0.35).length, top: a.slice(0, 6) }; });
  console.log('  blows on you, as a share of your health', JSON.stringify(bl));
  check('no hit takes more than its share', bl.top[0][0] <= 0.61, bl.top[0][0]);
  where = PART; check(`${n} random builds, blows landed`, n > 3 && hurt > n * 10, { n, hurt });
}

// Any single hit past ten times a fighter's health is one effect feeding another: say which.
if (PART === 'loops') {
  // Worst case, the same every time: everything in the Vault, thorns, echoes and raw damage, on both sides.
  const all = await ev(() => window.L.relics.relicPool('artifact').map((r) => r.id).filter(window.L.relics.isVaultArtifact)), more = { artifacts: all, boons: ['mirror', 'mirror', 'mirror', 'echo', 'echo', 'godhand', 'godhand', 'collapse', 'lastStand'] };
  const quit = Date.now() + 55_000, one = process.env.ELS;
  // The foe is random, so ELS=sand repeats that one matchup for a minute instead.
  for (const [el, map, kind] of one ? Array(40).fill([one, 3, 'boss']) : [['sand', 3, 'boss'], ['mirror', 2, 'elite'], ['light', 2, 'elite']]) {
    if (one && Date.now() > quit) break;
    where = `${PART} ${el}`; await fight(el, map, kind, 4, more); where += ` vs ${await arena((sc) => sc.npcElementId)}`;
    await arena((sc) => {
      window.__big = {}; window.__max = 0;
      // What a blow comes to after every multiplier, and what they were.
      window.__blow = [];
      for (const f of [sc.player, sc.npc]) f.on('damaged', (x) => { if (x > 1500) { const w = f === sc.player ? sc.npc : sc.player; window.__blow.push([Math.round(x), f === sc.player ? 'on you' : 'on foe', { taken: f.islesIncomingMult, charm: f.charmIncomingMult, crit: f.pendingCrits, out: w.outgoingDamageMult, card: w.cardOutgoingDamageMult, mut: f.mutationIncomingMult }, new Error().stack.split('\n').slice(2, 14).map((l) => (/at (\S+)/.exec(l) ?? [])[1]).join('<')]); } });
      for (const f of [sc.player, sc.npc]) { f.immortal = true; const o = f.takeDamage.bind(f); f.takeDamage = (n, ...r) => { const h = f.hp; const cut = Math.max(n, h - f.hp); const v = o(Math.min(n, 20000), ...r); window.__max = Math.max(window.__max, cut); if (cut > 1500) { const k = new Error().stack.split('\n').slice(2, 9).map((l) => l.replace(/https?:\/\/[^/]+\/src\//, '').replace(/\?t=\d+/, '').trim()).join(' < '); (window.__big[k] ??= []).push(Math.round(cut)); } return v; }; }
    });
    for (let i = 0; i < 16; i++) { await arena((sc, i) => { sc.player.setPosition(330 + (i % 5) * 60, 260 + (i % 3) * 70); const ab = sc.playerElement.abilities[i % 5]; sc.player.resetCooldown?.(ab.id); sc.player.castAbility(ab.id, sc.buildPlayerContext(sc.npc.x, sc.npc.y)); }, i); await step(30); }
    const r = await ev(() => ({ max: Math.round(window.__max), big: Object.entries(window.__big).sort((a, b) => b[1].length - a[1].length).slice(0, 6).map(([k, v]) => [k, v.length, Math.max(...v)]) }));
    check(where, r.max < 6000, r.max); for (const b of r.big) console.log('     ', JSON.stringify(b));
    for (const b of await ev(() => window.__blow.sort((a, b) => b[0] - a[0]).slice(0, 4))) console.log('      blow', JSON.stringify(b));
  }
}

if (PART === 'zodiac') {
  where = 'zodiac'; await fight('fire', 2, 'final', 0); await step(330);
  const st = () => arena((sc) => { const k = sc.worldBossKit; return { phase: k.phaseIdx, hp: sc.npc.hp, max: sc.npc.maxHp, me: Math.round(sc.player.hp) }; });
  check('it stands up', (await st()).hp > 500, await st()); await arena((sc) => { sc.player.immortal = true; });
  // What its blows really cost, by where they come from.
  await arena((sc) => { window.__hits = {}; const o = sc.player.takeDamage.bind(sc.player); sc.player.takeDamage = (n, ...r) => { const k = `${Math.round(n)} ` + new Error().stack.split('\n').slice(2, 6).map((l) => (/at (\S+)/.exec(l) || [])[1]).join('<'); window.__hits[k] = (window.__hits[k] ?? 0) + 1; return o(n, ...r); }; });
  for (let p = 0; p < 5; p++) {
    where = `zodiac phase ${p + 1}`;
    for (let i = 0; i < 12; i++) { await arena((sc, i) => { const a = i * 0.7; sc.player.setPosition(480 + Math.cos(a) * 260, 350 + Math.sin(a) * 170); sc.npc.invincible = false; }, i); await step(50); if (i === 5 || i === 11) await shot(`zodiac-${p + 1}-${i}`); }
    const s = await st(); check(`season ${p + 1}`, s.phase === p && Number.isFinite(s.hp), s);
    // End the season the way a player does: with a blow.
    for (let i = 0; i < 40; i++) { const q = await st(); if (q.phase !== p || (await arena((sc) => sc.gameEnded || sc.worldBossKit.flow === 'done'))) break; await arena((sc) => { sc.npc.lastDamageOwner = 'player'; sc.npc.takeDamage(4000); }); await step(20); }
    if (p === 1) { await step(60); await shot('zodiac-season-turns'); }
    await step(p === 4 ? 100 : 200); if (p === 4) await shot('zodiac-falls');
  }
  const top = await ev(() => Object.entries(window.__hits).sort((a, b) => parseInt(b[0], 10) - parseInt(a[0], 10)).slice(0, 8)); console.log('  hardest blows', JSON.stringify(top)); check('only its own attacks land, and none takes a quarter of a bare fighter', top.every(([k]) => k.includes('BossToolkit')) && parseInt(top[0]?.[0] ?? '0', 10) <= 100);
  await step(500); await settle(); await step(80);
  check('three signs are held out', (await active()).includes('LegendsMapScene') && (await ev(() => window.L.save.getRun(0)?.crowning?.length)) === 3, await active());
}
console.log(bad ? `\n${PART}: ${bad} problems` : `\n${PART}: all good`);
if (process.env.CHROME) await browser.close(); else { await page.close(); browser.disconnect(); }
process.exit(bad ? 1 : 0);
