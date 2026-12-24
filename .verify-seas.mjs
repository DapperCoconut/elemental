// Headless check of the shipyard, the Seas of Oblivion and the seven worms in the real game. Parts are independent: run them as separate processes.
//   LD_LIBRARY_PATH=... CHROME=... node .verify-seas.mjs <yard|sea|save|voyage|wrath|sloth|envy|greed|lust|pride|gluttony> [screenshot-dir]
import puppeteer from './node_modules/puppeteer-core/lib/puppeteer/puppeteer-core.js';
const [PART = 'yard', SHOTS = null] = process.argv.slice(2);
const browser = await puppeteer.launch({ executablePath: process.env.CHROME, args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'], defaultViewport: { width: 960, height: 640 }, protocolTimeout: 90000 });
const page = await browser.newPage(); await page.evaluateOnNewDocument(() => performance.setResourceTimingBufferSize(8000)); let bad = 0; const seen = new Set();
const err = (s) => { bad++; const k = s.slice(0, 140); if (!seen.has(k)) { seen.add(k); console.log('  ✗', s.slice(0, 700)); } };
page.on('pageerror', (e) => err(`${e.message}\n${(e.stack || '').split('\n').slice(1, 7).join('\n')}`));
page.on('console', (m) => { if (m.type() === 'error' && !/404|Failed to load|WebSocket|ERR_/.test(m.text())) err(m.text()); });
const boot = async () => {
  await page.waitForFunction(() => window.game?.scene.getScenes(true).some((s) => s.scene.key === 'TitleScene'), { timeout: 80000 });
  await page.evaluate(async () => {
    const live = (p) => import(/* @vite-ignore */ performance.getEntriesByType('resource').map((e) => e.name).filter((n) => n.includes(p)).pop());
    window.P = await live('/src/potions/PotionSave.ts'); window.PD = await live('/src/data/PlayerData.ts'); window.IS = await live('/src/isles/IslesSave.ts'); window.SB = await live('/src/isles/sea/ShipBlocks.ts'); window.RU = await live('/src/isles/sea/Runes.ts'); window.RO = await live('/src/data/ElementRoster.ts');
    window.game.loop.sleep(); window.__t = performance.now(); const d0 = Date.now(), t0 = window.__t; Date.now = () => d0 + (window.__t - t0);
    window.A = () => window.game.scene.getScene('ArenaScene'); window.V = () => Object.values(A()).find((x) => x?.voyage !== undefined && x?.payload !== undefined)?.voyage;
    window.SC = (k) => window.game.scene.getScene(k);
  });
};
await page.goto(process.env.URL ?? 'http://localhost:5173', { waitUntil: 'load', timeout: 80000 }); await boot();
const ev = (f, ...a) => page.evaluate(f, ...a), check = (n, ok, d = '') => { if (!ok) bad++; console.log(ok ? '  ✓' : '  ✗', n, d === '' ? '' : JSON.stringify(d)); };
const step = (n, draw = false) => ev((n, draw) => { const g = window.game; g.loop.callback = (draw ? g.step : g.headlessStep).bind(g); for (let i = 0; i < n; i++) { window.__t += 16; g.loop.step(window.__t); } }, n, draw);
const go = async (key, data, n = 10) => { await ev((key, data) => { const m = window.game.scene; for (const s of m.getScenes(true)) m.stop(s.sys.settings.key); m.start(key, data); }, key, data); await step(n); };
const shot = async (n) => { if (SHOTS) { await step(2, true); await new Promise((r) => setTimeout(r, 250)); await page.screenshot({ path: `${SHOTS}/${n}.png` }); } };
const active = () => ev(() => window.game.scene.getScenes(true).map((s) => s.sys.settings.key));
const settle = async () => { for (let i = 0; i < 6; i++) { await new Promise((r) => setTimeout(r, 90)); await step(12); } };
const slot = (print = 'brig', coins = 20000) => ev((print, coins) => { IS.createSlot(0, 'Tester', 'fire'); IS.setActive(0); const s = IS.S(), b = SB.BLUEPRINTS.find((x) => x.id === print); s.coins = coins; if (b) { s.boat.tier = b.tier; s.boat.cells = SB.blueprintCells(b); } IS.persist(); }, print, coins);
const sins = ['wrath', 'sloth', 'envy', 'greed', 'lust', 'pride', 'gluttony'];

if (PART === 'yard') {
  await slot('none', 6000); await go('ShipyardScene', { area: 'emberport', pos: { x: 400, y: 400 } }, 20); await shot('yard-empty');
  // By hand: paint a little hull, then try a mast where there is nothing under it.
  const at = (c, r) => ev((c, r) => { const s = SC('ShipyardScene'), p = s.spot(c, r); return [p.x + s.cell / 2, p.y + s.cell / 2]; }, c, r);
  const press = async (c, r, button = 'left') => { const [x, y] = await at(c, r); await page.mouse.move(x, y); await step(2); await page.mouse.down({ button }); await step(2); await page.mouse.up({ button }); await step(2); };
  for (const r of [0, 1, 2]) for (const c of [-1, 0, 1]) await press(c, r);
  check('nine blocks laid and paid for', await ev(() => Object.keys(IS.S().boat.cells).length === 9 && IS.S().coins === 6000 - 90), await ev(() => [Object.keys(IS.S().boat.cells).length, IS.S().coins]));
  check('no mast, no sailing', await ev(() => SB.shipFaults(IS.S().boat.cells).length) === 1);
  await ev(() => { SC('ShipyardScene').tool = 'mast'; }); await press(0, 1); await press(2, 5);
  check('a mast is free, and needs a block', await ev(() => IS.S().boat.cells['0,1'].f === 'mast' && IS.S().coins === 5910 && !IS.S().boat.cells['2,5'])); check('ready to sail', await ev(() => !SB.shipFaults(IS.S().boat.cells).length));
  await press(1, 0, 'right'); check('right button takes off into stock', await ev(() => !IS.S().boat.cells['1,0'] && IS.S().boat.stock.wood === 1)); await shot('yard-hand');
  await ev(() => { const s = SC('ShipyardScene'); s.prints = true; s.render(); }); await step(4); await shot('yard-prints');
  await ev(() => { IS.S().coins = 40000; IS.S().boat.tier = 3; const s = SC('ShipyardScene'); s.prints = false; s.buy(SB.BLUEPRINTS[3], SB.blueprintPrice(SB.BLUEPRINTS[3])); }); await step(4); await shot('yard-dreadnought');
  const st = await ev(() => SB.BLUEPRINTS.map((b) => ({ id: b.id, price: SB.blueprintPrice(b), faults: SB.shipFaults(SB.blueprintCells(b)), fits: Object.keys(SB.blueprintCells(b)).every((k) => SB.inYard(b.tier, ...SB.at(k))), ...SB.shipStats(SB.blueprintCells(b)) }))); console.log(st.map((s) => '    ' + JSON.stringify(s)).join('\n')); check('every blueprint floats and fits its yard', st.every((s) => !s.faults.length && s.fits));
  check('stronger stuff, stronger ship', await ev(() => { const of = (b) => SB.shipStats(Object.fromEntries(Array.from({ length: 20 }, (_, i) => [`${i % 4},${i >> 2}`, { b }]))).hull; return of('wood') < of('scrap') && of('scrap') < of('refined'); }));
  const w = await ev(() => { const b = IS.S().boat, n = Object.keys(b.cells).length, lost = SB.wreck(b), left = Object.keys(b.cells).length, c = SB.patchCost(b); SB.patch(b); return { n, lost, left, c, back: Object.keys(b.cells).length, fits: SB.countFit(b.cells, 'cannon') }; }); check('a wreck patches back to what it was', w.left === w.n - w.lost && w.back === w.n && w.fits === 4 && w.c.coins > 0, w);
}
if (PART === 'save') {
  await ev(() => { IS.createSlot(0, 'Old Hand', 'fire'); IS.persist(); }); const key = await ev(() => Object.keys(localStorage).find((k) => (localStorage.getItem(k) ?? '').includes('Old Hand')));
  await ev((key) => { const d = JSON.parse(localStorage.getItem(key)), s = d.slots[0]; s.coins = 100; delete s.runes; s.boat = { owned: 'sloop', upgrades: { hull: 2, sails: 1, cannon: 1, net: 1 }, ubers: ['uber-brazier'], uber: 'uber-brazier' }; localStorage.setItem(key, JSON.stringify(d)); }, key);
  await page.reload({ waitUntil: 'load' }); await boot();
  const s = await ev(() => { IS.setActive(0); const s = IS.S(); return { coins: s.coins, boat: { ...s.boat, cells: Object.keys(s.boat.cells).length }, faults: SB.shipFaults(s.boat.cells), runes: s.runes }; });
  check('the sloop is blocks now, and sails', s.boat.cells > 20 && !s.faults.length && s.boat.tier === 1, s); check('hull, cannon and net paid back', s.coins === 100 + 460 + 160 + 90, s.coins); check('sails and the Uber kept', s.boat.upgrades.sails === 1 && !('hull' in s.boat.upgrades) && s.boat.uber === 'uber-brazier' && !('owned' in s.boat));
  await page.reload({ waitUntil: 'load' }); await boot(); check('paid once', await ev(() => IS.S().coins) === s.coins);
  await go('IsleWorldScene', { area: 'emberport' }, 60); await ev(() => SC('IsleWorldScene').openDockPanel()); await step(6); await shot('dock');
  const tabs = await ev(() => SC('IsleWorldScene').ledger.tabs.map((t) => [t.label, t.rows().map((r) => `${r.name}: ${r.right}`)])); check('the dock knows the ship', tabs[0][1][0].startsWith('The Seas of Oblivion') && tabs[1][1][0].includes('HULL'), tabs.slice(0, 2));
  await ev(() => SC('IsleWorldScene').ledger.tabs[1].rows()[0].act()); await step(20); await settle(); check('the shipwright opens', (await active()).includes('ShipyardScene'), await active());
  await ev(() => SC('ShipyardScene').leave()); await step(30); check('and lets you go', (await active()).includes('IsleWorldScene'));
  await ev(() => SC('IsleWorldScene').sail('oblivion')); await step(60); await settle(); check('and out to sea', (await active()).includes('OblivionScene'), await active());
}
if (PART === 'sea') {
  await slot('brig'); await go('OblivionScene', { area: 'emberport', pos: { x: 400, y: 400 } }, 30); await shot('sea-start');
  const p0 = await ev(() => { const s = SC('OblivionScene'); return [s.x, s.y, s.hull]; }); await ev(() => { SC('OblivionScene').keys.W.isDown = true; }); await step(300); const p1 = await ev(() => { const s = SC('OblivionScene'); return [s.x, s.y, s.hull]; });
  check('she sails', Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) > 500, [p0, p1]); await shot('sea-under-way');
  await ev(() => { SC('OblivionScene').keys.W.isDown = false; const s = SC('OblivionScene'); s.things = [{ kind: 'rock', x: s.x + Math.cos(s.heading) * 330, y: s.y + Math.sin(s.heading) * 330, r: 24, hp: 2, seed: 4 }]; s.v = 0; }); await step(260); check('cannons break what is ahead', await ev(() => !SC('OblivionScene').things.some((h) => h.kind === 'rock')));
  await ev(() => { const s = SC('OblivionScene'); s.keys.W.isDown = true; s.netT = 0.3; s.things = []; }); const fish = await ev(() => IS.S().stats.fish); await step(120); check('nets catch fish', await ev(() => IS.S().stats.fish) > fish);
  await ev(() => { const s = SC('OblivionScene'); s.keys.W.isDown = false; s.v = 0; s.flinch = 0; s.things = [{ kind: 'rock', x: s.x, y: s.y, r: 24, hp: 99, seed: 4 }]; }); const h = await ev(() => SC('OblivionScene').hull); await step(4); check('a rock costs hull', await ev(() => SC('OblivionScene').hull) === h - 1);
  // Each stone: found, read, fed, awake.
  for (const id of sins) {
    const r = await ev((id) => { const s = SC('OblivionScene'), d = RU.getSin(id); s.things = []; s.x = d.at.x * 9600 + 190; s.y = d.at.y * 7200 + 30; s.v = 0; return { seen: !!IS.S().runes[id]?.seen }; }, id); await step(4);
    const near = await ev(() => SC('OblivionScene').near?.label); await ev(() => SC('OblivionScene').near.run()); await step(3); if (id === 'gluttony' || id === 'wrath') await shot(`stone-${id}`);
    const dry = await ev((id) => RU.pour(id, 0), id); await ev((id) => { for (const n of RU.getSin(id).needs) P.givePotion(RU.bottlesFor(n.id)[0] ?? `${n.id}:b`, n.n); }, id);
    const lit = await ev((id) => { const d = RU.getSin(id); d.needs.forEach((n, i) => { for (let k = 0; k < n.n; k++) RU.pour(id, i); }); return !!IS.S().runes[id].lit; }, id); await ev((id) => SC('OblivionScene').open(RU.getSin(id)), id); await step(3); if (id === 'wrath') await shot('stone-awake');
    const el = await ev((id) => !!RO.findElementDef(RU.getSin(id).element) && !!RO.ELEMENT_DATA_MAP[RU.getSin(id).element], id); check(`${id}: ${near}`, !r.seen && !dry && lit && el, { r, dry, lit, el }); await ev(() => SC('OblivionScene').shut()); await step(2);
  }
  await ev(() => { const s = SC('OblivionScene'), d = RU.getSin('lust'); s.x = d.at.x * 9600 + 40; s.y = d.at.y * 7200 + 230; }); await step(6); await shot('stone-lit-sea');
  // Every stone can be reached: none sits on an isle or on another stone.
  check('stones stand clear of the isles', await ev(() => { const s = SC('OblivionScene'); return RU.SINS.every((d) => s.isles.every((i) => Math.hypot(i.x - d.at.x * 9600, i.y - d.at.y * 7200) > 620)); }), await ev(() => { const s = SC('OblivionScene'); return RU.SINS.map((d) => [d.id, Math.round(Math.min(...s.isles.map((i) => Math.hypot(i.x - d.at.x * 9600, i.y - d.at.y * 7200))))]); }));
  await ev(() => { const s = SC('OblivionScene'), i = s.isles.find((q) => q.def.id === 'water'); s.x = i.x; s.y = i.y + 330; }); await step(6); check('no landing before its time', /storm/.test(await ev(() => SC('OblivionScene').near?.label))); await shot('sea-storm');
  await ev(() => { const s = SC('OblivionScene'), i = s.isles.find((q) => q.def.id === 'fire'); s.x = i.x; s.y = i.y + 330; s.haul = 50; }); await step(6); await shot('sea-isle'); const c = await ev(() => IS.S().coins); await ev(() => SC('OblivionScene').near.run()); await step(90); await settle(); check('landed, and the hold is paid', (await active()).includes('IsleWorldScene') && await ev(() => IS.S().coins) === c + 50, await active());
  await go('OblivionScene', { area: 'emberport', pos: { x: 400, y: 400 } }, 20); const n = await ev(() => Object.keys(IS.S().boat.cells).length); await ev(() => { const s = SC('OblivionScene'); s.hull = 1; s.hit(1); }); await step(120); await shot('sea-sunk'); check('sunk: a third of her is gone', await ev(() => Object.keys(IS.S().boat.cells).length) < n * 0.7);
}
if (PART === 'voyage') {
  for (const [print, dest] of [['raft', 'wastes'], ['dreadnought', 'water']]) {
    await slot(print); await ev(() => { const s = IS.S(); s.boat.uber = 'uber-hydraprow'; }); await go('ArenaScene', { elementId: 'fire', enemyElementId: 'water', difficulty: 1, isles: { slot: 0, kind: 'voyage', id: dest, voyage: { dest }, area: 'emberport', pos: { x: 400, y: 400 }, hard: false } }, 60);
    await step(700); await shot(`voyage-${print}`); const s = await ev(() => { const v = V(), p = A().player; return { dist: v.dist, hull: v.hull, aboard: v.deck.on(p.x, p.y), guns: v.guns.length, over: v.over, cell: v.deck.cell }; }); check(`${print} sails to ${dest}`, s.dist > 80 && s.aboard, s);
    await ev(() => { const v = V(); v.invuln = 0; v.damageBoat(99); }); await step(20); check('and can sink', await ev(() => V().over && Object.keys(IS.S().boat.cells).length > 0 && !!IS.S().boat.plan));
  }
}
if (sins.includes(PART)) {
  await slot(PART === 'greed' ? 'sloop' : 'brig', PART === 'greed' ? 5000 : 500); const el = await ev((id) => RU.getSin(id).element, PART);
  await ev((id) => { RU.setTrip({ x: 3000, y: 3000, heading: 0, hull: 5, haul: 0, area: 'emberport', pos: { x: 400, y: 400 }, seed: 5 }); RU.runeOf(id).lit = true; const m = window.game.scene; for (const s of m.getScenes(true)) m.stop(s.sys.settings.key); m.start('OblivionScene', {}); }, PART); await step(20);
  await ev((id) => RU.fightSin(SC('OblivionScene'), id), PART); await step(30); check('on the deck with it', (await active()).includes('ArenaScene') && await ev(() => !!V()?.sin), await active());
  // A crew that never moves and cannot die, to see that every move goes off and that they hurt.
  let took = 0, n = 0; const modes = new Set();
  for (let i = 0; i < 24; i++) { const r = await ev(() => { const a = A(), hp0 = a.player.hp; a.player.hp = a.player.maxHp; a.player.takeDamage; return { lost: a.player.maxHp - hp0, modes: V().sin.worms.map((w) => w.mode) }; }); took += r.lost; r.modes.forEach((m) => modes.add(m)); await step(75); if ([3, 6, 9, 13, 18].includes(i)) await shot(`${PART}-${++n}`); }
  // Whatever it is doing, it does it where it can be seen: a move never starts from under the planks.
  let hidden = 0, moves = 0; for (let i = 0; i < 12; i++) { const r = await ev(() => { const v = V(), a = A(); let hidden = 0, moves = 0; const g = window.game; g.loop.callback = g.headlessStep.bind(g); for (let k = 0; k < 120; k++) { window.__t += 16; a.player.hp = a.player.maxHp; g.loop.step(window.__t); for (const w of v.sin.worms) if (w.mode === 'hold' || w.mode === 'aim') { moves++; if (!w.over && v.deck.dist(w.head.x, w.head.y) <= 0) hidden++; } } return { hidden, moves }; }); hidden += r.hidden; moves += r.moves; }
  check('its head is never under the deck when it attacks', moves > 50 && hidden / moves < 0.02, { hidden, moves });
  const mid = await ev(() => { const a = A(), v = V(), p = a.player; return { hp: v.sin.worms.map((w) => Math.round(w.hp)), max: v.sin.worms.map((w) => w.maxHp), aboard: v.deck.on(p.x, p.y), enemies: a.enemies?.length }; }); check('it fights', took > 60 && modes.size > 2, { took: Math.round(took), modes: [...modes], ...mid });
  // Then a crew that hits back at everything it can reach, about a hundred a second.
  let secs = 0; for (; secs < 400; secs += 4) { const over = await ev(() => { const a = A(), v = V(); for (let k = 0; k < 10; k++) { if (v.over) return true; a.player.hp = a.player.maxHp; const foes = (a.enemies ?? []).filter((e) => e.active && e.element?.id === 'strike-target'); foes.sort((p, q) => Math.hypot(p.x - a.player.x, p.y - a.player.y) - Math.hypot(q.x - a.player.x, q.y - a.player.y)); const e = foes[k % Math.min(4, foes.length || 1)]; if (e) { e.lastDamageOwner = 'player'; e.takeDamage(40, { source: a.player }); } const g = window.game; g.loop.callback = g.headlessStep.bind(g); for (let i = 0; i < 25; i++) { window.__t += 16; g.loop.step(window.__t); } } return v.over; }); if (over) break; if (secs === 40) await shot(`${PART}-late`); }
  check('it can be killed', await ev(() => V().sin.won), { secs, hp: await ev(() => V().sin.worms.map((w) => Math.round(w.hp))) }); await step(80); await shot(`${PART}-dead`);
  check('and gives its element', await ev((el) => PD.isElementUnlocked(el) && RO.allSelectableElements().some((e) => e.id === el), el), el); check('nothing left on the field', await ev(() => (A().enemies ?? []).filter((e) => e.active && e.element?.id === 'strike-target').length) === 0);
  // Losing: the rune stays awake, the ship is whole, and it can be tried again.
  await ev((id) => { RU.setTrip({ x: 3000, y: 3000, heading: 0, hull: 5, haul: 0, area: 'emberport', pos: { x: 400, y: 400 }, seed: 5 }); RU.fightSin(A(), id); }, PART); await step(120); const blocks = await ev(() => Object.keys(IS.S().boat.cells).length); await ev(() => A().player.takeDamage(99999)); await step(80); check('losing keeps the rune awake and the ship whole', await ev((id, n) => V().over && !V().sin.won && IS.S().runes[id].lit && Object.keys(IS.S().boat.cells).length === n, PART, blocks)); await shot(`${PART}-lost`);
  await page.keyboard.press('Enter'); await step(60); check('and back to sea', (await active()).includes('OblivionScene'), await active());
}
await browser.close(); console.log(bad ? `${PART}: ${bad} problems` : `${PART}: ok`); process.exit(bad ? 1 : 0);
