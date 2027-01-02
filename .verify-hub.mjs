// Headless check of the Hub in the real game. Parts are independent: run them as separate processes.
// Restart the dev server after editing src/hub: a hot-reloaded module is a second copy, and this script would hold the wrong one.
//   URL=http://localhost:5173 CHROME=... LD_LIBRARY_PATH=... node .verify-hub.mjs <title|look|nexus|panels|market|sell|trade|goods|swap|mine|floors|mimic|elder|dungeon|kick|shrine|garden|calls|auction|sweep|duel|online|bids|exits|pause> [screenshot-dir] [element,element,… | 0/6 for a sixth of the roster]
import puppeteer from './node_modules/puppeteer-core/lib/puppeteer/puppeteer-core.js';
const [PART = 'look', SHOTS = null, ELS = 'fire'] = process.argv.slice(2);
const browser = await puppeteer.launch({ executablePath: process.env.CHROME, args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'], defaultViewport: { width: 1200, height: 800 } });
let bad = 0, where = 'boot'; const seen = new Set();
const err = (s) => { bad++; const k = s.slice(0, 160); if (!seen.has(k)) { seen.add(k); console.log(`  ✗ [${where}]`, s.slice(0, 700)); } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const check = (name, ok, d = '') => { if (!ok) bad++; console.log(ok ? '  ✓' : '  ✗', name, d === '' ? '' : JSON.stringify(d)); };
async function client(name, el = 'fire', shards = 50000, charms = {}) {
  const ctx = await browser.createBrowserContext(), page = await ctx.newPage();
  page.on('pageerror', (e) => err(`${name}: ${e.message}\n${(e.stack || '').split('\n').slice(1, 6).join('\n')}`));
  page.on('console', (m) => { if (m.type() === 'error' && !/404|Failed to load|WebSocket|ERR_/.test(m.text())) err(`${name}: ${m.text()}`); });
  // Only the parts about other players may reach the broker: clients of two parts run side by side would meet in one room.
  if (PART !== 'online' && PART !== 'nexus' && PART !== 'exits' && PART !== 'bids') await page.evaluateOnNewDocument(() => { const f = window.fetch.bind(window); window.fetch = (u, ...a) => (String(u?.url ?? u).includes('peerjs.com') ? Promise.reject(new Error('offline')) : f(u, ...a)); });
  await page.goto(process.env.URL ?? 'http://localhost:5173', { waitUntil: 'load', timeout: 60000 });
  await page.waitForFunction(() => window.game && window.game.loop.frame > 5, { timeout: 60000 });
  const ev = (f, ...a) => page.evaluate(f, ...a);
  await ev(async (n, el, shards, charms) => {
    const im = (p) => import(/* @vite-ignore */ p);
    window.PD = await im('/src/data/PlayerData.ts'); window.CS = await im('/src/data/charms/CharmSave.ts'); window.HS = await im('/src/hub/HubSave.ts');
    window.Hub = (await im('/src/hub/HubNet.ts')).Hub; window.HM = await im('/src/hub/HubMe.ts'); window.MAP = await im('/src/hub/HubMap.ts'); window.Trade = (await im('/src/hub/HubTrade.ts')).Trade; window.Duels = (await im('/src/hub/HubDuel.ts')).Duels;
    if (n) HS.setHubName(n); HS.setHubElement(el); PD.addShards(shards - PD.getShards());
    for (const [id, s] of Object.entries(charms)) CS.receiveCharm(id, s);
    window.game.loop.sleep(); window.__t = performance.now();
  }, name, el, shards, charms);
  const c = { page, ev };
  c.step = (n, draw = false) => ev((n, draw) => { const g = window.game; g.loop.callback = (draw ? g.step : g.headlessStep).bind(g); for (let i = 0; i < n; i++) { window.__t += 16; g.loop.step(window.__t); } }, n, draw);
  c.shot = async (n) => { if (SHOTS) { await c.step(2, true); await page.screenshot({ path: `${SHOTS}/${n}.png` }); } };
  c.go = async (key, data) => { await ev((key, data) => { for (const s of window.game.scene.getScenes(true)) window.game.scene.stop(s.sys.settings.key); window.game.scene.start(key, data); }, key, data); await c.step(4); };
  c.settle = async (n = 6) => { for (let i = 0; i < n; i++) { await sleep(110); await c.step(3); } };
  c.hub = async (data = {}) => { await c.go('HubScene', data); await ev(() => { window.H = window.game.scene.getScene('HubScene'); window.U = window.game.scene.getScene('HubUiScene'); }); await c.settle(); };
  c.at = async (x, y, n = 90) => { await ev((x, y) => { H.me.x = x; H.me.y = y; }, x, y); await c.step(n); };
  c.scenes = () => ev(() => window.game.scene.getScenes(true).map((s) => s.sys.settings.key));
  /** Run it live for a while: both sides of a connection have to keep breathing. */
  c.live = async (ms) => { const t = Date.now(); while (Date.now() - t < ms) { await c.step(4); await sleep(40); } };
  return c;
}

if (PART === 'title') { const c = await client('Tester'); await c.go('TitleScene', {}); await c.settle(14); await c.shot('title'); check('title', true); }
if (PART === 'look') {
  const c = await client('Tester'); await c.hub();
  const only = process.env.ONLY?.split(','); const spots = { nexus: [1862, 1030], market: [1050, 770], stalls: [700, 520], cave: [1050, 1225], shrine: [262, 474], gate: [1720, 650], pitch: [2170, 740], exit: [330, 660], pond: [500, 1130], auction: [1490, 1252], bench: [806, 1330] };
  await c.ev(async () => { const K = await import('/src/skills/Skills.ts'); K.SK().cape = 'mining'; K.keep(); });
  for (const [n, [x, y]] of Object.entries(spots)) { if (only && !only.includes(n)) continue; where = n; await c.at(x, y); console.log(n, await c.ev(() => [H.me.x, H.me.y, Math.round(H.cameras.main.scrollX), Math.round(H.cameras.main.scrollY), H.going, H.sys.isActive()])); await c.shot(`look-${n}`); }
  check('look', true, await c.ev(() => ({ status: Hub.status, actors: [...H.actors.keys()], stalls: [...H.stalls.keys()] })));
}
if (PART === 'panels') {
  const c = await client('Tester', 'fire', 50000, {}); await c.hub();
  const ids = await c.ev(async () => { const { CHARMS } = await import('/src/data/charms/CharmDefs.ts'); CHARMS.slice(0, 48).forEach((x, i) => CS.receiveCharm(x.id, { xp: i % 9, asc: i % 3 })); HS.listCharm(CHARMS[0].id, 300); HS.listCharm(CHARMS[5].id, 1250); return CHARMS.slice(0, 12).map((x) => x.id); });
  await c.ev(() => H.setUp(3)); await c.settle(3); await c.ev((id) => { U.sel = id; U.redo(); }, ids[5]); await c.settle(3); await c.shot('panel-mystall');
  await c.ev(() => { U.closePanel(); }); await c.step(60); await c.shot('panel-stallup');
  await c.ev(() => U.openStall('bot-marlo')); let k = await c.ev(() => U.isOpen);
  if (!k) { const b = await c.ev(async () => (await import('/src/hub/HubBots.ts')).BOTS.map((x) => [x.id, x.job])); console.log(b); await c.ev((id) => U.openStall(id), b[0][0]); }
  await c.settle(3); await c.shot('panel-stall');
  const bots = await c.ev(async () => (await import('/src/hub/HubBots.ts')).BOTS.map((x) => [x.id, x.job]));
  await c.ev((id) => U.openProfile(id), bots.find((b) => b[1] === 'player')[0]); await c.settle(3); await c.shot('panel-profile');
  await c.ev(() => U.openProfile(Hub.uid)); await c.settle(3); await c.shot('panel-me');
  await c.ev(() => U.openName(true)); await c.settle(3); await c.shot('panel-name');
  await c.ev(() => { U.keep = false; U.closePanel(); U.openLeave(); }); await c.settle(3); await c.shot('panel-leave');
  await c.ev(() => { U.closePanel(); U.openCave(); }); await c.settle(5); await c.shot('panel-pick');
  await c.page.keyboard.press('Escape'); await c.settle(3); check('pick closes', !(await c.scenes()).includes('HubPickScene'), await c.scenes());
  await c.page.keyboard.press('Enter'); await c.step(2); await c.page.keyboard.type('hello fuck world wasd'); await c.step(2); await c.page.keyboard.press('Enter'); await c.settle(2); await c.shot('panel-chat');
  check('chat', !(await c.ev(() => U.typing)), await c.ev(() => U.log.map((l) => l.t.text)));
}
if (PART === 'market') {
  const c = await client('Tester', 'fire', 200000); await c.hub();
  const r = await c.ev(async () => { const B = await import('/src/hub/HubBots.ts'), b = B.BOTS.find((x) => x.job === 'trader'), it = Hub.cardOf(b.id).stall.items.find((x) => x.kind === 'charm'), s0 = PD.getShards(), own0 = CS.ownsCharm(it.id); Trade.buy(b.id, it); return { it, own0, own: CS.ownsCharm(it.id), st: CS.charmState(it.id), paid: s0 - PD.getShards(), again: Trade.blocker(b.id, it) }; });
  check('buy from a bot', !r.own0 && r.own && r.paid === r.it.price && !!r.again, r);
  // Walk with the keys, and use a stall with E.
  await c.at(1050, 770, 10); await c.page.keyboard.down('d'); await c.step(30); await c.page.keyboard.up('d'); check('walks', (await c.ev(() => H.me.x)) > 1130);
  const plot = await c.ev(() => MAP.PLOT_AT.findIndex((_, i) => !MAP.isBotPlot(i))); await c.ev((i) => { H.me.x = MAP.PLOT_AT[i].x; H.me.y = MAP.PLOT_AT[i].y + 26; }, plot); await c.step(3);
  check('plot prompt', true, await c.ev(() => H.use?.label)); await c.page.keyboard.down('e'); await c.step(3); await c.page.keyboard.up('e'); check('stall set up', (await c.ev(() => HM.myPlot())) === plot && await c.ev(() => U.isOpen));
  const map = await c.ev(() => { const q = [[MAP.SPAWN.x, MAP.SPAWN.y]], S = 12, seen = new Set(), k = (x, y) => `${x},${y}`; const all = new Set(MAP.PLOT_AT.keys()); while (q.length) { const [x, y] = q.pop(); if (seen.has(k(x, y))) continue; seen.add(k(x, y)); for (const [a, b] of [[S, 0], [-S, 0], [0, S], [0, -S]]) if (!seen.has(k(x + a, y + b)) && MAP.walkable(x + a, y + b, all)) q.push([x + a, y + b]); } const near = (p, r) => [...seen].some((s) => { const [x, y] = s.split(',').map(Number); return Math.hypot(x - p.x, y - p.y) < r; }); return { n: seen.size, cave: near(MAP.CAVE, 14), exit: near(MAP.EXIT, 40), shrine: near({ x: MAP.SHRINE.x, y: MAP.SHRINE.y + 30 }, 20), pitch: near(MAP.FIELD, 14), plots: MAP.PLOT_AT.map((p) => near({ x: p.x, y: p.y + 26 }, 24)) }; });
  check('everywhere is reachable with every stall up', map.cave && map.shrine && map.exit && map.pitch && map.plots.every(Boolean), map);
}
if (PART === 'sell') {
  const c = await client('Tester', 'fire', 1000); await c.hub();
  const eco = await c.ev(async () => {
    const { CHARMS } = await import('/src/data/charms/CharmDefs.ts'), { Barter } = await import('/src/hub/HubBarter.ts'), R = await import('/src/data/ElementRoster.ts'), id = CHARMS[2].id, out = [];
    const mark = () => out.push([HS.salesEarned(), PD.isElementUnlocked('economy'), R.allSelectableElements().some((e) => e.id === 'economy')]);
    const sell = (p) => { CS.receiveCharm(id, { xp: 0, asc: 0 }); HS.listCharm(id, p); CS.takeCharm(id); Trade.sold(id, p, 'Bess'); mark(); };
    mark(); sell(600); Barter.bank({ goods: [], shards: 0 }, { goods: [], shards: 900 }); mark(); Barter.bank({ goods: [{ id }], shards: 50 }, { goods: [], shards: 449 }); mark(); H.setUp(3); return out;
  });
  await c.settle(3); await c.shot('sell-economy');
  await c.ev(() => { U.closePanel(); Trade.sold('shard:copper', 1, 'Bess'); }); await c.step(45); await c.shot('sell-economy-won');
  const won = await c.ev(async () => [HS.salesEarned(), PD.isElementUnlocked('economy'), (await import('/src/data/ElementRoster.ts')).allSelectableElements().some((e) => e.id === 'economy')]);
  check('Economy comes at 1000 shards sold, not before', JSON.stringify([eco, won]) === JSON.stringify([[[0, false, false], [600, false, false], [600, false, false], [999, false, false]], [1000, true, true]]), [eco, won]);
  await c.ev(() => { HM.setMyPlot(null); PD.addShards(1000 - PD.getShards()); });
  const w = await c.ev(async () => {
    const W = await import('/src/hub/HubWorth.ts'), { CHARMS } = await import('/src/data/charms/CharmDefs.ts'), B = await import('/src/hub/HubBots.ts'), of = (k) => CHARMS.filter((x) => x.source.kind === k).map((x) => W.worthOf(x.id, { xp: 0, asc: 0 }));
    const span = (a) => [Math.min(...a), Math.round(a.reduce((x, y) => x + y, 0) / a.length), Math.max(...a)], ratios = []; for (let i = 0; i < 60; i++) for (const b of B.BOTS) for (const it of B.botPack(b, 1e12 + i * B.STOCK_MS)) ratios.push(it.price / W.worthOf(it.id, it));
    const id = CHARMS[0].id; return { court: span(of('court')), fish: span(of('fish')), star: span(of('star')), asc: [0, 1, 2].map((asc) => W.worthOf(id, { xp: 0, asc })), wait: [0.5, 0.7, 1, 1.3, 1.6, 2.3].map((k) => Math.round(W.saleMs(k * 1000, 1000) / 1000)), n: ratios.length, under: ratios.filter((x) => x < 0.93).length / ratios.length, over: ratios.filter((x) => x > 1.1).length / ratios.length, spread: span(ratios) };
  }); console.log(JSON.stringify(w));
  check('rarer is dearer', w.court[1] < w.fish[1] && w.fish[2] < w.star[0] && w.asc[0] < w.asc[1] && w.asc[1] < w.asc[2]); check('dearer is slower', w.wait.every((x, i) => !i || x === null || x > w.wait[i - 1])); check('some bots ask less, some more', w.under > 0.1 && w.under < 0.3 && w.over > 0.1 && w.over < 0.3);
  // Roll the shoppers by hand: the same hour, over and over, at three prices.
  const sold = await c.ev(async () => {
    const W = await import('/src/hub/HubWorth.ts'), { CHARMS } = await import('/src/data/charms/CharmDefs.ts'), id = CHARMS[9].id, out = {}, ev = Trade.events; Trade.events = null; HM.setMyPlot(3);
    for (const k of [0.7, 1, 1.3]) { let t = 0; for (let n = 0; n < 60; n++) { CS.receiveCharm(id, { xp: 0, asc: 0 }); const p = Math.round(W.worthOf(id, { xp: 0, asc: 0 }) * k), had = PD.getShards(); HS.listCharm(id, p); let s = 0; while (CS.ownsCharm(id) && s < 20000) { s += 2; Trade.browsed = 0; Trade.browse(2000); } t += s; if (PD.getShards() - had !== p) return 'bad pay'; } out[k] = Math.round(t / 60); }
    HM.setMyPlot(null); CS.receiveCharm(id, { xp: 0, asc: 0 }); HS.listCharm(id, 5); for (let i = 0; i < 500; i++) { Trade.browsed = 0; Trade.browse(2000); } out.shut = CS.ownsCharm(id); Trade.browsed = Date.now(); HS.unlist(id); Trade.events = ev; return out;
  }); check('they buy, sooner the cheaper, and only from an open stall', sold['0.7'] < sold['1'] && sold['1'] < sold['1.3'] && sold.shut, sold);
  await c.ev(async () => { const { CHARMS } = await import('/src/data/charms/CharmDefs.ts'); CHARMS.slice(0, 48).forEach((x, i) => CS.receiveCharm(x.id, { xp: i % 9, asc: i % 3 })); PD.addElementShard('copper'); H.setUp(3); U.sel = CHARMS[7].id; U.price = 700; HS.listCharm(CHARMS[7].id, 690); U.redo(); }); await c.settle(2); await c.shot('sell-listed');
  await c.ev(async () => { const { CHARMS } = await import('/src/data/charms/CharmDefs.ts'); U.sel = CHARMS[147].id; CS.receiveCharm(U.sel, { xp: 0, asc: 0 }); U.price = 1500; U.redo(); }); await c.settle(2); await c.shot('sell-fresh');
  await c.ev(() => U.openStall('bot-quill')); await c.settle(2); await c.shot('sell-buying');
  await c.ev(() => U.openProfile('bot-quill')); await c.settle(2); await c.shot('sell-profile');
}
if (PART === 'trade') {
  const c = await client('Tester', 'fire', 3000); await c.hub();
  await c.ev(async () => { window.Barter = (await import('/src/hub/HubBarter.ts')).Barter; window.B = await import('/src/hub/HubBots.ts'); window.W = await import('/src/hub/HubWorth.ts'); window.GG = await import('/src/hub/HubGoods.ts'); window.CH = (await import('/src/data/charms/CharmDefs.ts')).CHARMS; CH.slice(0, 40).forEach((x, i) => CS.receiveCharm(x.id, { xp: i % 9, asc: i % 3 })); PD.addElementShard('steel'); });
  const fair = await c.ev(async () => { const { sideWorth } = await import('/src/hub/HubBarter.ts'), out = []; const own = CH.filter((x) => CS.ownsCharm(x.id)); for (const b of B.BOTS) { Barter.start(b.id); for (const n of [1, 2]) { for (let i = 0; i < n; i++) Barter.toggleMine(own[(i * 7 + b.id.length) % own.length].id); for (let k = 0; k < 5; k++) { const d = Barter.deal; out.push([b.id, +(sideWorth(d.theirs) / sideWorth(d.mine)).toFixed(2), d.theirs.goods.length, d.theirs.shards, Barter.verdict().ok, B.botPurse(b, Hub.now)]); Barter.another(); } for (const g of [...Barter.deal.mine.goods]) Barter.toggleMine(g.id); } Barter.cancel(); } return out; });
  const near = fair.filter((f) => Math.abs(f[1] - 1) < 0.2); check('their offers are about even, and they stand by them', near.length > fair.length * 0.7 && fair.every((f) => f[4] && f[1] < 1.2), { near: near.length, of: fair.length, far: fair.filter((f) => !near.includes(f)).slice(0, 4) }); check('mostly with goods in them', fair.filter((f) => f[2]).length > fair.length * 0.6);
  await c.ev(() => U.openProfile('bot-bess')); await c.settle(2); await c.ev(() => U.askTrade('bot-bess')); await c.settle(2); await c.shot('trade-empty'); check('the table opens', await c.ev(() => U.isOpen && !!Barter.deal));
  await c.ev(() => { Barter.toggleMine(CH[3].id); Barter.toggleMine('shard:steel'); }); await c.settle(2);
  // Point at one of theirs with the real mouse, then click it.
  const at = await c.ev(() => { const it = Barter.pack(Barter.deal), r = U.children.list.filter((o) => o.type === 'Rectangle' && o.width === 56 && o.x > 666)[0], k = window.game.canvas.getBoundingClientRect(); return [k.x + (r.x / 960) * k.width, k.y + (r.y / 640) * k.height, it.length]; });
  await c.page.mouse.move(at[0] - 3, at[1]); await c.step(3, true); await c.page.mouse.move(at[0], at[1]); await c.step(4, true); console.log('  pointer', at, await c.ev(() => [U.input.activePointer.x, U.input.activePointer.y, U.input.enabled])); await c.shot('trade-offer'); check('pointing at one reads it', await c.ev(() => U.children.list.some((o) => o.text === 'GREATER' || /YOU HOLD/.test(o.text ?? ''))));
  const r = await c.ev(() => { const d = Barter.deal, m = d.mine.goods.map((g) => g.id), t = d.theirs.goods.map((g) => g.id), s = PD.getShards(), ds = d.theirs.shards - d.mine.shards, purse = B.botPurse(d.bot, Hub.now); if (Barter.blocker()) return { why: Barter.blocker() }; Barter.accept(); return { gone: !CS.ownsCharm(m[0]) && !PD.getElementShards('steel'), got: t.every((id) => GG.ownsGoods(id)), shards: PD.getShards() - s === ds, purse: purse - B.botPurse(d.bot, Hub.now) === ds, left: Barter.pack(Barter.deal).every((g) => !t.includes(g.id)) }; });
  check('a trade goes through, both ways', r.gone && r.got && r.shards && r.purse && r.left, r);
  const low = await c.ev(() => { const it = Barter.pack(Barter.deal).find((g) => g.kind === 'charm' && !CS.ownsCharm(g.id)); if (!it) return null; Barter.toggleTheirs(it.id); Barter.setMyShards(20); const no = Barter.blocker(), v = Barter.verdict(); return { no, v }; }); await c.settle(2); await c.shot('trade-short'); check('a poor offer is refused, with what is missing', low === null || (low.no === 'NO DEAL YET' && low.v.lack > 0), low);
  if (low) check('and adding that settles it', await c.ev(() => { const v = Barter.verdict(); Barter.setMyShards(Barter.deal.mine.shards + v.lack); return Barter.blocker() === null; }));
  await c.page.keyboard.press('Escape'); await c.step(3); check('ESC gets up from the table', await c.ev(() => !U.isOpen && !Barter.deal));
}
if (PART === 'goods') {
  // Every sort of thing: on a stall, over the table, at the auction, to a caller, and dealt by the regulars.
  const c = await client('Tester', 'fire', 90000); await c.hub();
  await c.ev(async () => {
    window.GG = await import('/src/hub/HubGoods.ts'); window.W = await import('/src/hub/HubWorth.ts'); window.B = await import('/src/hub/HubBots.ts'); window.T = await import('/src/hub/HubTypes.ts'); window.Barter = (await import('/src/hub/HubBarter.ts')).Barter; window.AU = (await import('/src/hub/HubAuction.ts')).Auction; window.L = await import('/src/hub/HubLots.ts'); window.CA = (await import('/src/hub/HubCalls.ts')).Calls; window.IS = await import('/src/isles/IslesSave.ts');
    window.ONE = ['shard:copper', 'seed:golden', 'potion:damage+heal:g', 'potion:sea@fire:b', 'potion:cure:b', 'crate:item-rare', 'crate:vile-fire', 'fish:fish-pike', 'fish:fish-kingscale', 'stuff:nucleus', 'stuff:divine', 'stuff:fuel', 'stuff:corrupt']; window.Z = { xp: 0, asc: 0 };
  });
  const bag = await c.ev(() => { const why = GG.noRoomFor('fish:fish-pike'), s0 = PD.getShards(); GG.receiveGoods('fish:fish-pike', Z); Trade.buy('bot-marlo', { kind: 'fish', id: 'fish:fish-pike', price: 5, ...Z }); return { why, spent: s0 - PD.getShards(), owned: GG.allOwned().length }; }); check('no campaign, no fish, and nothing spent', bag.why === 'NEEDS A CAMPAIGN' && bag.spent === 0, bag);
  await c.ev(() => { IS.createSlot(0, 'T', 'fire'); IS.setActive(0); });
  const each = await c.ev(() => ONE.map((id) => { const n0 = GG.goodsCount(id); GG.receiveGoods(id, Z); GG.receiveGoods(id, Z); const n1 = GG.goodsCount(id), took = GG.takeGoods(id), n2 = GG.goodsCount(id), l = T.cleanListings([{ id, price: 50 }])[0]; return { id, ok: n1 === n0 + 2 && took && n2 === n0 + 1 && l?.id === id && GG.goodsName(id) !== '?' && !!GG.goodsLabel(id) && W.worthOf(id, Z) >= 5 && GG.allOwned().includes(id), worth: W.worthOf(id, Z) }; })); check('all kinds come, go, and pass the wire', each.every((x) => x.ok), each);
  check('nonsense does not', await c.ev(() => ['potion:nope:b', 'potion:heal+damage:b', 'potion:heal@fire:b', 'potion:chalice:b', 'crate:constructor', 'crate:x', 'fish:x', 'stuff:shards', 'potion:'].every((id) => !GG.isGoods(id))));
  const stall = await c.ev(() => { const put = ONE.map((id) => HS.listCharm(id, W.worthOf(id, Z))), n = HS.myListings().length; HM.setMyPlot(3); const out = [], r = Math.random, ev = Trade.events; Trade.events = null; Math.random = () => 0; for (const l of HS.myListings()) { const s = PD.getShards(), k = GG.goodsCount(l.id); Trade.browsed = 0; Trade.browse(Date.now()); out.push(PD.getShards() - s === l.price && GG.goodsCount(l.id) === k - 1); } Math.random = r; Trade.events = ev; Trade.browsed = Date.now(); return { put: put.filter(Boolean).length, n, sold: out, left: HS.myListings().length }; }); check('eight at once and no more, and the regulars buy each', stall.put === 8 && stall.n === 8 && stall.sold.length === 8 && stall.sold.every(Boolean) && stall.left === 0, stall);
  const swap = await c.ev(() => { const bad = []; for (const id of ONE) { if (!GG.ownsGoods(id)) GG.receiveGoods(id, Z); const n = GG.goodsCount(id); HS.shiftPurse('bot-marlo', Hub.now, 5000); Barter.start('bot-marlo'); Barter.toggleMine(id); Barter.setTheirShards(5); if (Barter.blocker()) bad.push([id, Barter.blocker()]); else { Barter.accept(); if (GG.goodsCount(id) > n) bad.push([id, 'kept']); } Barter.cancel(); } return bad; }); check('a trader takes each in trade', !swap.length, swap);
  const block = await c.ev(() => { const bad = [], was = Hub.putUp.bind(Hub); for (const id of ONE) { GG.receiveGoods(id, Z); let it = null; Hub.putUp = (x) => { it = x; }; Hub.lot = null; const why = AU.putUpBlocker(id); AU.putUp(id, 5); AU.asked = null; const l = it && L.newLot('me', 'Me', it, Hub.now), top = l && Math.max(...L.crowdOf(l).map((b) => L.limitOf(b, l, Hub.now))); if (!l || !T.cleanLot(l) || !(top >= 5)) bad.push([id, why, top]); } Hub.putUp = was; return bad; }); check('each can go on the block, and somebody bids', !block.length, block);
  const call = await c.ev(() => { const r = new Set(); HM.setMyPlot(null); for (let i = 0; i < 300; i++) { const a = CA.think(B.getBot('bot-bram'), 'sell', new Set()); if (a) r.add(a.it.kind); } return [...r]; }); check('callers ask after every sort', ['shard', 'seed', 'potion', 'crate', 'fish', 'stuff'].every((k) => call.includes(k)), call);
  const dealt = await c.ev(() => { const by = {}, sizes = new Set(), lots = new Set(); let bad = 0, dear = 0; for (let i = 0; i < 80; i++) { const now = 1e12 + i * B.STOCK_MS, ids = new Set(); for (const b of B.BOTS) { const p = B.botPack(b, now); if (b.plot !== undefined) sizes.add(p.length); for (const it of p) { by[it.kind] = (by[it.kind] ?? 0) + 1; if (!GG.isGoods(it.id) || ids.has(it.id) || T.cleanListings([it])[0]?.price !== it.price) bad++; ids.add(it.id); if (it.price > W.worthOf(it.id, it) * 1.8) dear++; } } } for (let i = 0; i < 400; i++) lots.add(L.botLot(1e12).it.kind); return { by, sizes: [...sizes].sort(), lots: [...lots], bad, dear }; }); check('the regulars sell and auction every sort, eight at most', !dealt.bad && !dealt.dear && Math.max(...dealt.sizes) === 8 && ['charm', 'shard', 'seed', 'potion', 'crate', 'fish', 'stuff'].every((k) => dealt.by[k] && dealt.lots.includes(k)), dealt);
  await c.ev(async () => { const { CHARMS } = await import('/src/data/charms/CharmDefs.ts'); CHARMS.slice(0, 20).forEach((x) => CS.receiveCharm(x.id, Z)); ONE.forEach((id, i) => { for (let k = 0; k < i; k++) GG.receiveGoods(id, Z); HS.listCharm(id, W.worthOf(id, Z)); }); Barter.cancel(); H.setUp(3); U.sel = 'potion:damage+heal:g'; U.price = 70; U.redo(); }); await c.settle(2); await c.shot('goods-stall');
  await c.ev(() => { U.shelf = 3; U.sel = 'fish:fish-kingscale'; U.redo(); }); await c.settle(2); await c.shot('goods-fish');
  await c.ev(() => { U.shelf = 4; U.sel = 'crate:vile-fire'; U.redo(); }); await c.settle(2); await c.shot('goods-other');
  await c.ev(() => { U.shelf = 0; U.openStall('bot-marlo'); }); await c.settle(2); await c.shot('goods-bot');
  await c.ev(() => { U.closePanel(); U.askTrade('bot-bess'); }); await c.settle(2); await c.ev(() => { Barter.toggleMine('crate:vile-fire'); Barter.toggleMine('potion:cure:b'); }); await c.settle(2); await c.shot('goods-trade');
  await c.ev(() => U.closePanel()); await c.ev(() => { Hub.lot = null; U.openAuction(); }); await c.settle(2); await c.shot('goods-auction');
}
if (PART === 'swap') {
  // Two players, their direct messages carried by this script instead of the broker. `cut` drops what it matches.
  const a = await client('Ada', 'water', 1000), b = await client('Ben', 'fire', 5000), two = [a, b]; let cut = () => false; const said = [];
  for (const [i, c] of two.entries()) { await c.hub(); await c.page.exposeFunction('__post', async (m) => { said.push(`${'ab'[i]}:${m.k}`); if (!cut(i, m)) await two[1 - i].ev((from, m) => Barter.hear(from, m), 'abcdefghi'[i] + '-uid', m); }); }
  for (const [i, c] of two.entries()) await c.ev(async (me, them, name) => { window.Barter = (await import('/src/hub/HubBarter.ts')).Barter; const { CHARMS } = await import('/src/data/charms/CharmDefs.ts'); window.CH = CHARMS; Hub.uid = me; Hub.others.set(them, { uid: them, card: { ...Hub.cardOf(me), name }, pos: { z: 'hub', x: 1000, y: 700, f: 0, m: false }, at: Date.now() + 1e8 }); Hub.sendTo = (_u, m) => { void window.__post(JSON.parse(JSON.stringify(m))); }; }, 'ab'[i] + '-uid', 'ab'[1 - i] + '-uid', ['Ben', 'Ada'][i]);
  const beat = async (ms = 500) => { await sleep(ms); await a.step(2); await b.step(2); };
  await a.ev(() => { CS.receiveCharm(CH[3].id, { xp: 5, asc: 1 }); CS.receiveCharm(CH[4].id, { xp: 0, asc: 0 }); }); await b.ev(() => { CS.receiveCharm(CH[60].id, { xp: 2, asc: 0 }); CS.receiveCharm(CH[4].id, { xp: 0, asc: 0 }); });
  const until = async (c, f) => { for (let i = 0; i < 30; i++) { if (await c.ev(f)) return true; await beat(200); } console.log('  gave up waiting', said.slice(-12), await a.ev(() => [!!Barter.deal, !!Barter.outgoing]), await b.ev(() => [!!Barter.deal, !!Barter.events, Hub.others.size])); return false; };
  const meet = async () => { await a.ev(() => Barter.start('b-uid')); await until(b, () => Barter.incoming.length > 0); await b.shot('swap-asked'); await b.ev(() => Barter.answer(Barter.incoming[0], true)); await until(a, () => !!Barter.deal); await beat(200); };
  await meet(); check('both sit down', (await a.ev(() => !!Barter.deal && U.isOpen)) && await b.ev(() => !!Barter.deal && U.isOpen));
  await a.ev(() => Barter.toggleMine(CH[4].id)); await beat(1800); check('nobody can take a second of the same', (await b.ev(() => Barter.blocker()))?.startsWith('YOU OWN'), await b.ev(() => Barter.blocker())); await a.ev(() => Barter.toggleMine(CH[4].id));
  await a.ev(() => Barter.toggleMine(CH[3].id)); await b.ev(() => { Barter.toggleMine(CH[60].id); Barter.setMyShards(150); }); await beat(300); check('a fresh change cannot be agreed to at once', (await a.ev(() => Barter.blocker())) === 'THEY CHANGED IT…');
  await beat(1700); await a.ev(() => Barter.accept()); await beat(); await b.shot('swap-agreed'); check('a nod shows', await b.ev(() => Barter.deal.theirs.ok));
  await b.ev(() => Barter.setMyShards(100)); await beat(1900); check('and a change takes it back', await a.ev(() => !Barter.deal.mine.ok && Barter.deal.theirs.shards === 100));
  const have = (c) => c.ev(() => [PD.getShards(), !!CS.charmState(CH[3].id), !!CS.charmState(CH[60].id)]);
  await b.ev(() => Barter.accept()); await beat(300); await a.ev(() => Barter.accept()); await beat(900);
  check('the swap', JSON.stringify([await have(a), await have(b)]) === '[[1100,false,true],[4900,true,false]]', [await have(a), await have(b)]); check('levels came along', await b.ev(() => { const s = CS.charmState(CH[3].id); return s.xp === 5 && s.asc === 1; })); check('and both got up', (await a.ev(() => !Barter.deal && !U.isOpen)) && await b.ev(() => !Barter.deal && !U.isOpen));
  // Swap them back over a bad line: the first go, the first two dones and the first fin are lost.
  const drops = { 'tr-go': 1, 'tr-done': 2, 'tr-fin': 1 }; cut = (_i, m) => (drops[m.k] ?? 0) > 0 && drops[m.k]-- > 0;
  await meet(); await a.ev(() => { Barter.toggleMine(CH[60].id); Barter.setMyShards(100); }); await b.ev(() => Barter.toggleMine(CH[3].id)); await beat(1900); await a.ev(() => Barter.accept()); await beat(300); await b.ev(() => Barter.accept()); for (let i = 0; i < 15; i++) await beat(900);
  check('a bad line loses nothing and pays once', JSON.stringify([await have(a), await have(b)]) === '[[1000,true,false],[5000,false,true]]', [await have(a), await have(b), drops]); cut = () => false;
  await meet(); await a.ev(() => U.closePanel()); await beat(); check('leaving ends it for both', await b.ev(() => !Barter.deal && !U.isOpen)); await a.ev(() => Barter.start('b-uid')); await until(b, () => Barter.incoming.length > 0); await b.ev(() => Barter.answer(Barter.incoming[0], false)); await beat(); check('a no is a no', await a.ev(() => !Barter.outgoing && !Barter.deal));
  await Promise.all([a.ev(() => Barter.start('b-uid')), b.ev(() => Barter.start('a-uid'))]); await beat(900); check('asking each other at once opens one table', (await a.ev(() => Barter.deal?.id)) && (await a.ev(() => Barter.deal.id)) === await b.ev(() => Barter.deal?.id));
}
if (PART === 'mine') for (const el of ELS.split(',')) {
  where = el; const c = await client('Tester', el); await c.hub(); await c.ev((el) => { HS.setHubElement(el); H.ui.host.mine(); }, el); await c.settle(4);
  await c.ev(() => { window.A = window.game.scene.getScene('ArenaScene'); }); check(`${el}: in the cave`, (await c.scenes()).includes('ArenaScene') && await c.ev(() => A.hubKit.mining));
  await c.step(120); await c.shot(`mine-${el}`);
  const s0 = await c.ev(() => [PD.getShards(), Hub.gems.map((g) => Math.round(g.hp)), A.hubKit.mine.foes.length]);
  // Real casts: stand by the great gem and press everything.
  await c.ev(() => { A.player.setPosition(480, 330); A.player.body.reset(480, 330); });
  for (let i = 0; i < 10; i++) { await c.page.mouse.move(600, 270); await c.page.mouse.down(); await c.step(25); await c.page.mouse.up(); await c.page.keyboard.press('erfq'[i % 4], { delay: 30 }); await c.step(35); }
  await c.shot(`mine-${el}-hit`);
  const s1 = await c.ev(() => [PD.getShards(), Hub.gems.map((g) => Math.round(g.hp)), A.gameEnded, Math.round(A.player.hp)]); check(`${el}: casts wear the gems down`, s1[1].some((h, i) => h < s0[1][i]), { s0, s1 }); check(`${el}: still going`, !s1[2]);
  if (el === ELS.split(',')[0]) {
    const r = await c.ev(async () => { const a = PD.getShards(), g = A.hubKit.mine.foes[4]; for (let i = 0; i < 40 && g.up; i++) { g.f.takeDamage(90); Hub.dig(4, 1); await new Promise((r) => setTimeout(r, 120)); window.__t += 16; window.game.loop.step(window.__t); } return { up: g.up, back: Hub.gems[4].back > 0, got: PD.getShards() - a, active: g.f.active, ended: A.gameEnded }; });
    check('a gem breaks and pays', !r.up && r.got > 0 && !r.ended, r); await c.step(10); await c.shot('mine-broken');
    const g = await c.ev(async () => { Hub.gems[4].back = Hub.now - 1; await new Promise((r) => setTimeout(r, 1500)); return Hub.gems[4]; }); await c.step(5); check('and grows back', await c.ev(() => A.hubKit.mine.foes[4].up && A.hubKit.mine.foes[4].f.active), g);
    // The great gem sits in the npc seat: breaking it must not win a match.
    const big = await c.ev(async () => { const g = A.hubKit.mine.foes[0]; Hub.gems[0].hp = 60; for (let i = 0; i < 20 && g.up; i++) { g.f.takeDamage(90); await new Promise((r) => setTimeout(r, 120)); window.__t += 16; window.game.loop.step(window.__t); } return { up: g.up, ended: A.gameEnded, npc: A.npc === g.f }; }); await c.step(60); check('breaking the great gem ends nothing', !big.up && !big.ended && big.npc && !(await c.ev(() => A.gameEnded)), big);
    await c.shot('mine-greatbroken');
    await c.page.keyboard.press('Escape'); await c.settle(3); await c.shot('mine-pause'); check('pause', (await c.scenes()).includes('PauseMenuScene'), await c.scenes());
    await c.ev(() => window.game.scene.getScene('PauseMenuScene').scene.stop('ArenaScene')); await c.go('HubScene', { from: 'mine', shards: 9 }); await c.settle(4); await c.shot('mine-back');
  }
  await c.page.close();
}
// ── The deeper mine ──
async function down(el = 'fire') { const c = await client('Tester', el, 1000); await c.hub(); await c.ev(() => H.ui.host.mine()); await c.settle(4); await c.ev(async () => { window.A = window.game.scene.getScene('ArenaScene'); window.M = A.hubKit.mine; window.HMine = await import('/src/hub/HubMine.ts'); }); await c.step(20); return c; }
/** Tick the Hub's own clock as well as the game's. */
const run = async (c, n) => { for (let i = 0; i < n; i++) { await c.step(8); await sleep(30); } };
if (PART === 'floors') {
  const c = await down(); await c.shot('floor-1');
  for (const n of [2, 3, 4]) { await c.ev(() => { const p = M.pads.find((q) => q.kind === 'down'); A.player.body.reset(p.x, p.y); }); await c.step(110); const r = await c.ev(() => ({ floor: M.floor, up: M.foes.filter((o) => o.up).length, seat: M.foes[0].f === A.npc, ended: A.gameEnded, x: A.player.x, enemies: A.enemies.length })); check(`down to ${n}`, r.floor === n && r.seat && !r.ended && r.enemies === r.up, r); await c.step(120); await c.shot(`floor-${n}`); }
  check('nothing deeper', !(await c.ev(() => M.pads.some((p) => p.kind === 'down'))));
  for (const n of [3, 2, 1]) { await c.ev(() => { const p = M.pads.find((q) => q.kind === 'up'); A.player.body.reset(p.x, p.y); }); await c.step(110); check(`up to ${n}`, (await c.ev(() => M.floor)) === n, await c.ev(() => A.player.x)); }
  await c.ev(() => { const p = M.pads.find((q) => q.kind === 'up'); A.player.body.reset(p.x, p.y); }); await c.step(80); await c.settle(3); check('up to the Hub', (await c.scenes()).includes('HubScene'), await c.scenes());
}
if (PART === 'mimic') {
  const c = await down(); await c.ev(() => { Hub.gems[8].m = 1; Hub.gems[8].hp = HMine.gemMax(8, Hub.gems[8]); M.openFloor(2); }); await run(c, 4);
  const sel = 'M.foes.find((o) => o.gem === 8)'; check('asleep it is only a crystal', await c.ev(`!${sel}.awake && ${sel}.kind === 'mimic'`)); await c.step(200); check('and leaves you alone', await c.ev(() => A.player.hp === A.player.maxHp && !M.foes[1].awake)); await c.shot('mimic-asleep');
  await c.ev(() => { A.player.body.reset(330, 330); M.foes.find((o) => o.gem === 8).f.takeDamage(40); }); await c.step(1); await run(c, 4); await c.shot('mimic-wakes');
  const x0 = await c.ev(`[${sel}.x, ${sel}.y]`), hp0 = await c.ev(() => A.player.hp); await run(c, 50); await c.shot('mimic-fights'); const r = await c.ev(() => { const o = M.foes.find((q) => q.gem === 8); return { awake: o.awake, at: [o.x, o.y], body: [o.f.x, o.f.y], hp: A.player.hp }; });
  check('hit, it wakes and comes for you', r.awake && Math.hypot(r.at[0] - x0[0], r.at[1] - x0[1]) > 20 && r.body[0] === r.at[0], { x0, r }); check('and hurts', r.hp < hp0, [hp0, r.hp]);
  const b = await c.ev(() => [PD.getShards(), PD.getCorruptShards()]); await c.ev(() => { A.player.hp = A.player.maxHp; Hub.gems[8].hp = 5; Hub.dig(8, 50); }); await run(c, 10); const a = await c.ev(() => [PD.getShards(), PD.getCorruptShards(), Hub.gems[8].back > 0, M.foes[1].up]); check('dead, it pays corrupt shards and no others', a[2] && !a[3] && a[0] === b[0], { b, a });
  // It took over 6 % of it this time.
  await c.ev(() => { const g = Hub.gems[9]; g.m = 1; g.hp = 300; Hub.dig(9, 390); }); await run(c, 8); const e = await c.ev(() => PD.getCorruptShards()); check('to those who did the work', e > b[1], [b[1], e]);
  await c.ev(() => { const g = Hub.gems[10]; g.m = 1; g.hp = 200; Hub.struck.set(10, Hub.now - 60000); }); await run(c, 60); check('left alone it settles again', await c.ev(() => { const o = M.foes.find((q) => q.gem === 10); return !o.awake && o.left === 1; }));
}
if (PART === 'elder') {
  const c = await down(); await c.ev(() => { M.openFloor(4); }); await run(c, 4); await c.shot('elder-asleep'); check('the Elder sleeps', await c.ev(() => !M.foes[0].awake && M.foes[0].kind === 'elder' && M.foes[0].f === A.npc));
  await c.ev(() => { window.__acts = {}; A.player.body.reset(480, 420); A.npc.takeDamage(60); }); await run(c, 5); await c.shot('elder-wakes'); const want = new Set(['snip', 'slam', 'lunge']);
  for (let i = 0; i < 260 && want.size; i++) { await c.step(6); await sleep(5); const [act, phase, , , hits] = await c.ev((low) => { const o = M.foes[0]; if (A.player.hp < A.player.maxHp) window.__acts[o.act] = 1; A.player.hp = A.player.maxHp; return [o.act, o.phase, o.reach, o.t, Object.keys(window.__acts)]; }); if (want.has(act) && phase !== 'wind') { want.delete(act); await c.step(act === 'slam' ? 44 : 3); await c.shot(`elder-${act}`); } if (i === 259) console.log(hits); }
  check('snips, slams and lunges', !want.size, [...want]); check('and they land', (await c.ev(() => Object.keys(__acts).length)) > 0, await c.ev(() => Object.keys(__acts)));
  const b = await c.ev(() => PD.getNightmareFuel()); await c.ev(() => { const g = Hub.gems[HMine.floorGems(4)[0]]; g.hp = 30; g.by = { [Hub.uid]: 5000 }; A.npc.takeDamage(60); }); await run(c, 12); await c.shot('elder-dead');
  check('dead, it pays nightmare fuel', (await c.ev(() => PD.getNightmareFuel())) === b + 3); check('and ends nothing', await c.ev(() => !A.gameEnded && !M.foes[0].up)); await c.step(200); check('the floor goes on', (await c.scenes()).includes('ArenaScene'));
}
if (PART === 'dungeon') {
  const c = await down(); await c.ev(() => { Math.__r = Math.random; Math.random = () => 0.01; const i = 5; Hub.gems[i].hp = 5; Hub.gems[i].by = { [Hub.uid]: 300 }; Hub.dig(i, 50); }); await run(c, 10); await c.ev(() => { Math.random = Math.__r; }); check('a rock uncovers a trapdoor', await c.ev(() => M.pads.some((p) => p.kind === 'trap'))); await c.shot('trapdoor');
  await c.ev(() => { A.player.body.reset(700, 300); }); await c.step(5); await c.ev(() => { const p = M.pads.find((q) => q.kind === 'trap'); A.player.body.reset(p.x, p.y); }); await c.step(110); check('it leads down', !!(await c.ev(() => M.dungeon)));
  for (let n = 0; n < 5; n++) {
    await c.step(130); await c.shot(`room-${n + 1}`); const r = await c.ev(() => ({ room: M.dungeon.room, n: M.foes.length, left: M.dungeon.left, seat: M.foes.some((o) => o.f === A.npc && o.up), enemies: A.enemies.length, helpers: M.ghosts.size, walls: M.foes.filter((o) => o.x < 40 || o.x > 920).length })); check(`floor ${n + 1}`, r.room === n && r.seat && r.enemies === r.n && r.helpers === 2, r);
    // Kill them by real hits, the npc seat first: another has to take it.
    const k = await c.ev(() => { A.player.hp = A.player.maxHp; const hit = (o) => { for (let i = 0; i < 30 && o.hp > 0; i++) o.f.takeDamage(300); }; hit(M.foes.find((o) => o.f === A.npc)); return M.foes.length; }); await c.step(3); check('  the seat is taken again', await c.ev(() => A.npc.active && M.foes.filter((o) => o.up).every((o) => o.f.active)), k);
    await c.ev(() => { for (const o of M.foes) for (let i = 0; i < 30 && o.up && o.hp > 0; i++) o.f.takeDamage(300); }); await c.step(12); if (await c.ev(() => A.gameEnded)) { check('still going', false); break; } if (n < 4) await c.step(100);
  }
  await c.step(100); await c.shot('chest'); check('a chest', await c.ev(() => M.dungeon.phase === 'chest' && M.pads.some((p) => p.kind === 'chest'))); await c.ev(() => A.player.body.reset(480, 320)); await c.step(75); await c.step(40); await c.shot('chest-open');
  const got = await c.ev(() => ({ prize: M.dungeon.prize, n: PD.getElementShards(M.dungeon.prize ?? '') })); check('with a shard in it', got.n === 1, got); await c.ev(() => A.player.body.reset(480, 500)); await c.step(110); check('and the way back', await c.ev(() => !M.dungeon && M.floor === 1), await c.ev(() => A.player.x));
}
if (PART === 'kick') {
  const c = await down(); await c.ev(() => { M.openFloor(2); M.enterDungeon(); }); await c.step(60); await c.ev(() => { M.dungeon.left = 200; }); await c.step(60); await c.shot('kicked'); check('out of time, back where you were', await c.ev(() => !M.dungeon && M.floor === 2 && !A.gameEnded));
  await c.ev(() => { M.enterDungeon(); }); await c.step(40); await c.ev(() => { for (let i = 0; i < 40 && A.player.hp > 0; i++) A.player.takeDamage(300); }); await c.step(80); await c.settle(4); check('dying there carries you up to the Hub', (await c.scenes()).includes('HubScene'), await c.scenes());
}
if (PART === 'shrine') {
  const c = await client('Tester', 'fire', 1000); await c.ev(() => { for (const e of ['copper', 'copper', 'steel', 'lead']) PD.addElementShard(e); }); await c.hub(); await c.at(262, 474, 40); await c.shot('shrine'); check('prompt', (await c.ev(() => H.use?.label)) === 'Use the shrine');
  await c.ev(() => U.openShrine()); await c.settle(2); await c.shot('shrine-panel'); await c.ev(() => { U.closePanel(); H.ritual('copper'); }); await c.step(90); await c.shot('ritual-1'); await c.step(85); await c.shot('ritual-2'); await c.step(80);
  const r = await c.ev(async () => ({ left: PD.getElementShards('copper'), have: PD.isElementUnlocked('copper'), pick: (await import('/src/data/ElementRoster.ts')).allSelectableElements().some((e) => e.id === 'copper'), steel: PD.isElementUnlocked('steel'), rite: H.rite })); check('the shard is spent and the element is yours', r.left === 1 && r.have && r.pick && !r.steel && !r.rite, r);
  await c.ev(() => U.openStall('bot-marlo')); await c.settle(2); await c.shot('shrine-sell'); check('a trader takes one in trade', await c.ev(async () => { const { Barter } = await import('/src/hub/HubBarter.ts'), B = await import('/src/hub/HubBots.ts'); Barter.start('bot-marlo'); Barter.toggleMine('shard:copper'); const s = PD.getShards(), d = Barter.deal, got = d.theirs.shards; if (Barter.blocker()) return false; Barter.accept(); const ok = PD.getElementShards('copper') === 0 && PD.getShards() - s === got; Barter.cancel(); return ok; }));
  await c.ev(() => { HS.listCharm('shard:steel', 950); H.setUp(3); U.sel = 'shard:steel'; U.redo(); }); await c.settle(2); await c.shot('shrine-mystall'); check('one can go on the stall', await c.ev(() => HS.myListings().some((l) => l.id === 'shard:steel' && l.kind === 'shard')));
  // The other half of a sale to another player: they ask, they pay, it goes.
  const t = await c.ev(() => { const sent = []; const was = Hub.sendTo.bind(Hub); Hub.sendTo = (u, m) => sent.push(m); Hub.others.set('zz', { uid: 'zz', card: Hub.cardOf(Hub.uid), pos: { z: 'hub', x: 1, y: 1, f: 0, m: false }, at: Date.now() + 1e7 }); HM.setMyPlot(3); H.pushCard(); Trade.hear('zz', { k: 'buy', tx: 't', id: 'shard:steel', price: 950 }); const b = PD.getShards(); Trade.hear('zz', { k: 'paid', tx: 't', id: 'shard:steel' }); Hub.sendTo = was; return { sent: sent.map((m) => m.k), paid: PD.getShards() - b, left: PD.getElementShards('steel') }; }); check('and be bought off it', t.sent.join() === 'deal,done' && t.paid === 950 && t.left === 0, t);
}
if (PART === 'calls') {
  const c = await client('Tester', 'fire', 9000); await c.hub();
  await c.ev(async () => { window.CA = await import('/src/hub/HubCalls.ts'); window.Barter = (await import('/src/hub/HubBarter.ts')).Barter; const { CHARMS } = await import('/src/data/charms/CharmDefs.ts'); CHARMS.slice(0, 30).forEach((x, i) => CS.receiveCharm(x.id, { xp: i % 9, asc: i % 3 })); PD.addElementShard('steel'); Hub.lotAt = 1e15; });
  await c.at(1050, 770, 30); const press = async (k) => { await c.page.keyboard.down(k); await c.step(2); await c.page.keyboard.up(k); await c.step(3); };
  await press('e'); check('E with nothing near opens the callouts', await c.ev(() => U.isOpen && !!U.digits), await c.ev(() => H.use?.label)); await c.settle(2); await c.shot('calls-menu'); await c.ev(() => U.closePanel()); await c.step(3);
  // Hub time is the wall clock and the walking is the frame's, so hold the clock still while they come.
  const come = async (id) => { await c.ev((id) => { CA.Calls.visits = []; CA.Calls.party = []; CA.Calls.again = 0; H.callOut(id); }, id); const want = await c.ev(() => CA.Calls.visits.length); for (let i = 0; i < 25 && !(await c.ev(() => CA.Calls.visits.length && CA.Calls.visits.every((v) => v.state === 'here'))); i++) await c.step(40); return [want, await c.ev(() => CA.Calls.visits.map((v) => [v.bot.name, v.state, v.ask && [v.ask.kind, v.ask.it.id, v.ask.price, v.ask.last]]))]; };
  for (const id of ['sell', 'buy', 'trade', 'fight', 'ball', 'mine']) { const [n, v] = await come(id); check(`${id}: they come`, n >= 2 && v.length === n && v.every((x) => x[1] === 'here'), v); await c.step(4); await c.shot(`calls-${id}`);
    if (id === 'sell') { await press('e'); await c.settle(2); await c.shot('calls-offer'); const r = await c.ev(() => { const v = CA.Calls.waiting(U.talking), a = v.ask, p0 = a.price; let k = 0; while (CA.Calls.haggle(v) === 'moved' && k++ < 9); const s = PD.getShards(); if (!CA.Calls.visits.includes(v)) return 'left'; const n = CS.ownsCharm(a.it.id); CA.Calls.take(v); return { p0, p1: a.price, last: a.last, paid: PD.getShards() - s, gone: a.it.id.includes(':') || (n && !CS.ownsCharm(a.it.id)) }; }); check('haggling, then selling', r.paid === r.p1 && r.p1 === r.last && r.p1 >= r.p0 && r.gone, r); }
    if (id === 'buy') { const r = await c.ev(() => { const v = CA.Calls.visits[0], a = v.ask, s = PD.getShards(); if (CA.Calls.dealBlocker(a)) return CA.Calls.dealBlocker(a); U.openVisit(v.bot.id); CA.Calls.take(v); U.closePanel(); return { ok: s - PD.getShards() === a.price && (a.it.id.includes(':') || CS.ownsCharm(a.it.id)) }; }); check('buying', r.ok, r); }
    if (id === 'trade') { await press('e'); await c.settle(2); await c.shot('calls-swap'); check('their thing is on the table', await c.ev(() => Barter.deal?.theirs.goods.length === 1)); }
    if (id === 'fight') { await press('e'); await c.settle(2); await c.shot('calls-challenge'); }
    if (id === 'mine') { await press('e'); await c.settle(2); await c.shot('calls-along'); await c.ev(() => { for (const v of [...CA.Calls.visits]) CA.Calls.bring(v); }); }
    await c.ev(() => U.closePanel()); await c.step(3); }
  const party = await c.ev(() => CA.Calls.party.length); await c.at(1050, 1000, 200); check('they follow', await c.ev(() => CA.Calls.party.every((id) => { const a = H.actors.get(id); return Math.hypot(a.x - H.me.x, a.y - H.me.y) < 140; }))); await c.shot('calls-follow');
  await c.ev(() => H.ui.host.mine()); await c.settle(4); await c.ev(() => { window.A = window.game.scene.getScene('ArenaScene'); }); await c.step(60); const mk = await c.ev(() => { const k = Object.values(A.hubKit).find((x) => x?.ghosts); return [CA.Calls.party.length, k && [...k.ghosts.keys()]]; });
  check('and come down the mine', mk[0] === party && party >= 2 && mk[1]?.filter((x) => !/dig|opal/.test(x)).length >= party, mk); await c.shot('calls-mine');
  await c.go('HubScene', { from: 'mine' }); await c.settle(3); check('and go their way after', await c.ev(() => CA.Calls.party.length === 0));
  await c.page.keyboard.press('Enter'); await c.step(2); await c.page.keyboard.type('im buying'); await c.step(2); await c.ev(() => { CA.Calls.again = 0; }); await c.page.keyboard.press('Enter'); await c.settle(2); check('typed in chat does it too', await c.ev(() => CA.Calls.visits.length > 0));
}
if (PART === 'auction') {
  const c = await client('Tester', 'fire', 9000); await c.hub();
  await c.ev(async () => { window.AU = (await import('/src/hub/HubAuction.ts')).Auction; window.LO = await import('/src/hub/HubLots.ts'); window.CH = (await import('/src/data/charms/CharmDefs.ts')).CHARMS; CH.slice(0, 20).forEach((x) => CS.receiveCharm(x.id, { xp: 3, asc: 0 })); Hub.lotAt = 1e15; Hub.lot = null; });
  await c.at(1490, 1252, 60); await c.shot('auction-empty'); check('prompt', (await c.ev(() => H.use?.label)) === 'Auction something off');
  await c.ev(() => { U.openAuction(); }); await c.settle(2); await c.ev(() => { const r = U.children.list.filter((o) => o.type === 'Rectangle' && o.width === 50)[2]; r.emit('pointerdown'); }); await c.settle(2); await c.shot('auction-offer');
  const id = await c.ev(() => { const id = CH[4].id; U.closePanel(); AU.putUp(id, 100); return id; }); await c.step(3); check('it goes up', await c.ev(() => AU.isMine && AU.live)); check('and is spoken for', await c.ev((id) => Trade.promised(id) && !!AU.putUpBlocker(id), id));
  // The hammer by hand: jump the lot's clock instead of waiting it out.
  const hurry = async () => { await c.ev(() => { const l = Hub.lot; l.nx = Math.min(l.nx, Hub.now); }); await sleep(130); await c.step(10); };
  await c.step(500); await c.shot('auction-crowd'); for (let i = 0; i < 4; i++) await hurry(); await c.shot('auction-bids'); const bids = await c.ev(() => [Hub.lot.c, Hub.lot.bn, Hub.lot.p]); check('the regulars bid', bids[0] >= 1, bids);
  await c.ev(() => H.callOut('bid')); await c.step(5); check('calling brings more', await c.ev(() => Hub.lot.hot === 1));
  await c.ev(() => U.openAuction()); await c.settle(2); await c.shot('auction-mine'); await c.ev(() => U.closePanel());
  await c.ev(() => { Hub.lot.ends = Hub.now + 2500; Hub.lot.nx = 1e15; }); await c.step(5); await c.shot('auction-going'); const s0 = await c.ev(() => PD.getShards()); await sleep(2700); await c.step(10); await c.shot('auction-sold');
  check('sold, paid, gone', await c.ev(([id, s0]) => Hub.lot.end === 'sold' && !CS.ownsCharm(id) && PD.getShards() - s0 === Hub.lot.p, [id, s0]), await c.ev(() => [Hub.lot.p, Hub.lot.end]));
  // One of theirs, that nobody else is after.
  await c.ev(() => { Hub.lot = LO.botLot(Hub.now); Hub.lot.it = { kind: 'charm', id: CH[90].id, price: 200, xp: 2, asc: 0 }; Hub.lot.nx = 1e15; Hub.lotChanged(); }); await c.step(200); check('prompt to bid', (await c.ev(() => H.use?.label))?.startsWith('Bid on'), await c.ev(() => H.use?.label));
  await c.ev(() => U.openAuction()); await c.settle(2); await c.shot('auction-bidding'); const s1 = await c.ev(() => { AU.bid(200); return PD.getShards(); }); await c.settle(2); await c.shot('auction-ahead'); check('ahead, and nothing spent yet', await c.ev(() => Hub.lot.b === Hub.uid && AU.bidBlocker(900) === 'YOU ARE AHEAD' && PD.getShards()) === s1);
  await c.ev(() => { Hub.lot.ends = Hub.now + 100; }); await sleep(400); await c.step(5); check('won and paid for', await c.ev((s1) => CS.ownsCharm(CH[90].id) && CS.charmState(CH[90].id).xp === 2 && s1 - PD.getShards() === 200, s1)); await c.shot('auction-won');
  // Between two players it is collected like a sale: the winner asks, and only the winner, at that price.
  const deal = await c.ev(async () => { const sent = []; Hub.others.set('ben', { uid: 'ben', card: { ...Hub.cardOf(Hub.uid), name: 'Ben' }, pos: { z: 'hub', x: 1300, y: 1300, f: 0, m: false }, at: Date.now() + 1e8 }); Hub.sendTo = (u, m) => { sent.push([u, m.k]); }; U.closePanel(); const id = CH[7].id; Hub.lot = null; AU.putUp(id, 100); Hub.takeBid('ben', 'Ben', Hub.lot.id, 300); Hub.lot.ends = Hub.now - 1; Hub.runBlock(Hub.now); const s = PD.getShards(), kept = CS.ownsCharm(id); Trade.hear('eve', { k: 'buy', tx: 'x', id, price: 300 }); Trade.hear('ben', { k: 'buy', tx: 'y', id, price: 5 }); Trade.hear('ben', { k: 'buy', tx: 'z', id, price: 300 }); Trade.hear('ben', { k: 'paid', tx: 'z', id }); return { sent, kept, gone: !CS.ownsCharm(id), got: PD.getShards() - s, free: !AU.holds(id) }; });
  check('sold to another player', deal.kept && deal.gone && deal.got === 300 && deal.free && deal.sent.map((x) => x.join(':')).join() === 'eve:no,ben:no,ben:deal,ben:done', deal);
}
if (PART === 'garden') {
  // Every sort of plant at four ages, both seasons' counters, picking them, the wax ritual, and seeds on the stall and the table.
  const c = await client('Tester', 'fire', 20000); await c.ev(async () => { window.GD = await import('/src/hub/HubGarden.ts'); window.GG = await import('/src/hub/HubGoods.ts'); const real = Date.now.bind(Date); window.__off = 0; Date.now = () => real() + __off; window.when = (y, m, d) => { __off = new Date(y, m - 1, d, 12).getTime() - real(); }; when(2026, 10, 20); while (GD.nextBedPrice() !== null) GD.buyBed(); });
  await c.hub(); const text = () => c.ev(() => U.children.list.filter((o) => o.text).map((o) => o.text).join(' | '));
  const cx = await c.ev(() => MAP.BED_AT[5]); const toGarden = () => c.at(cx.x, cx.y + 34, 40);
  await c.ev(() => U.openGarden()); await c.settle(2); await c.shot('garden-shop-halloween'); let t = await text(); check('the Dark Seed is sold at Halloween', t.includes('DARK SEED') && !t.includes('JOLLY') && !t.includes('GOLDEN'), t.slice(0, 200));
  await c.ev(() => { U.closePanel(); when(2026, 12, 23); U.openGarden(); }); await c.settle(2); await c.shot('garden-shop-christmas'); t = await text(); check('the Jolly Seed at Christmas', t.includes('JOLLY SEED') && t.includes('9 DAYS LEFT') && !t.includes('DARK'));
  await c.ev(() => { U.closePanel(); when(2027, 3, 1); U.openGarden(); }); await c.settle(2); t = await text(); check('neither in March', !t.includes('JOLLY') && !t.includes('DARK'));
  await c.ev(() => { U.closePanel(); for (const s of GD.SEEDS) for (let i = 0; i < 4; i++) GD.giveSeed(s.id); U.openGarden(0); }); await c.settle(2); await c.shot('garden-plant-all'); check('all seven to plant', (await text()).split('You hold').length === 8);
  await c.ev(() => { U.closePanel(); let r = 0; const lucky = () => 0.01 + 0 * r++; ['golden', 'dark', 'jolly', 'golden', 'dark', 'jolly', 'shard', 'potion', 'crate', 'nucleus', 'dark', 'jolly'].forEach((id, i) => GD.plant(i, id, i % 3 === 1 || i === 0 ? lucky : () => 0.7)); });
  for (const [k, h] of [['sprout', 4], ['half', 14], ['nearly', 20], ['ripe-events', 25], ['ripe-all', 169]]) { await c.ev((h) => { window.__h0 ??= __off; __off = __h0 + h * 3600e3; }, h); await toGarden(); await c.shot(`garden-${k}`); }
  const pick = async (i) => { await c.ev((i) => { const p = MAP.BED_AT[i]; H.me.x = p.x; H.me.y = p.y + 30; }, i); await c.step(3); return c.ev((i) => { const u = H.useBed(i), was = Math.random; Math.random = () => 0.1; u.run?.(); Math.random = was; return u.label; }, i); };
  const g0 = await c.ev(() => GD.seedCount('golden')); await pick(0); await c.step(20); await c.shot('garden-pick'); await c.step(150); await c.shot('garden-pick-2'); check('the golden seed is back, and wax came with it', await c.ev((g0) => GD.seedCount('golden') === g0 + 1 && PD.getElementShards('wax') === 1, g0));
  await pick(1); await pick(2); await c.step(20); await c.shot('garden-pick-events'); check('Harvest and Festivity', await c.ev(() => PD.isElementUnlocked('harvest') && PD.isElementUnlocked('joviality')));
  // The picked crates open themselves over everything and hold the Hub still until they are put away.
  for (let i = 0; i < 6; i++) { await c.step(90); await c.settle(1); await c.ev(() => { const C = window.game.scene.getScene('CrateScene'); if (!C?.sys.isActive()) return; if (!C.finished) C.skip(); C.left ? C.start(true) : C.finished && C.close(); }); } await c.ev(() => { PD.addElementShard('wax'); window.__wax = PD.getElementShards('wax'); U.openShrine(); }); await c.settle(2); await c.shot('garden-shrine'); await c.ev(() => U.closePanel()); await c.at(262, 474, 40); await c.ev(() => H.ritual('wax')); await c.step(150); await c.shot('garden-wax-ritual'); await c.step(120); check('the shrine takes Wax', await c.ev(() => PD.isElementUnlocked('wax') && PD.getElementShards('wax') === __wax - 1 && !H.rite));
  await c.ev(() => { HS.listCharm('seed:golden', 1500); HS.listCharm('seed:jolly', 600); H.setUp(3); U.sel = 'seed:golden'; U.redo(); }); await c.settle(2); await c.shot('garden-stall'); check('seeds on the stall', await c.ev(() => HS.myListings().map((l) => `${l.kind} ${l.id}`).join() === 'seed seed:golden,seed seed:jolly'));
  const s = await c.ev(() => { const sent = [], was = Hub.sendTo.bind(Hub); Hub.sendTo = (u, m) => sent.push(m.k); Hub.others.set('zz', { uid: 'zz', card: Hub.cardOf(Hub.uid), pos: { z: 'hub', x: 1, y: 1, f: 0, m: false }, at: Date.now() + 1e7 }); HM.setMyPlot(3); H.pushCard(); const b = PD.getShards(), n = GD.seedCount('jolly'); Trade.hear('zz', { k: 'buy', tx: 't', id: 'seed:jolly', price: 600 }); Trade.hear('zz', { k: 'paid', tx: 't', id: 'seed:jolly' }); Hub.sendTo = was; return { sent: sent.join(), paid: PD.getShards() - b, gone: n - GD.seedCount('jolly') }; }); check('one is bought by a player', s.sent === 'deal,done' && s.paid === 600 && s.gone === 1, s);
  check('a trader takes one in trade', await c.ev(async () => { U.closePanel(); const { Barter } = await import('/src/hub/HubBarter.ts'); Barter.start('bot-marlo'); const n = GD.seedCount('dark'); Barter.toggleMine('seed:dark'); const why = Barter.blocker(); if (why) return false; Barter.accept(); return n - GD.seedCount('dark') === 1; })); await c.settle(2); await c.shot('garden-trade');
}
if (PART === 'sweep') {
  // Every element given, down the cave in one page: does its kit run against gems, and does it hurt them?
  const c = await client('Tester'); const none = []; let n = 0;
  await c.ev(() => { window.__dug = Array(64).fill(0); const dig = Hub.dig.bind(Hub); Hub.dig = (i, a) => { __dug[i] += a; dig(i, a); }; });
  const list = ELS.includes('/') ? await c.ev(async (part) => { const [i, k] = part.split('/').map(Number), R = await import('/src/data/ElementRoster.ts'); return Object.keys(R.ELEMENT_DATA_MAP).filter((_, j) => j % k === i); }, ELS) : ELS.split(',');
  const t0 = Date.now();
  for (const el of list) {
    if (Date.now() - t0 > 70000) { console.log('  out of time before', el); bad++; break; }
    where = el; n++; await c.ev(() => __dug.fill(0));
    await c.go('ArenaScene', { elementId: el, enemyElementId: 'fire', difficulty: 1, ...(process.env.CONTROL ? { dummyPractice: true } : { hub: { mode: 'mine' } }) });
    // CONTROL=1: the same hands against an ordinary fighter standing where the great gem is, to tell a deaf gem from a clumsy test.
    await c.ev((control) => { window.A = window.game.scene.getScene('ArenaScene'); if (control) { A.npc.on('damaged', (n) => { __dug[0] += n; }); A.events.on('update', () => { if (A.npc.active) { A.npc.body.reset(480, 196); if (A.npc.hp < A.npc.maxHp) { __dug[1] += A.npc.maxHp - A.npc.hp; A.npc.hp = A.npc.maxHp; } } }); } }, !!process.env.CONTROL); await c.step(20);
    // Between the great gem and a small one, aiming at each in turn.
    const LONG = !!process.env.LONG; for (let i = 0; i < (LONG ? 26 : 10); i++) { const low = !process.env.CONTROL && i % 2; if (await c.ev(() => A.gameEnded || !A.player.body)) break; await c.ev((low) => A.player.body.reset(low ? 700 : 480, low ? 380 : 282), low); await c.page.mouse.move(low ? 865 : 600, low ? 530 : 250); await c.step(2); await c.page.mouse.down(); await c.step(LONG ? 45 : 16); await c.page.mouse.up(); await c.page.keyboard.down('erfq'[i % 4]); await c.step(3); await c.page.keyboard.up('erfq'[i % 4]); await c.step(LONG ? 60 : 26); }
    const r = await c.ev(() => ({ dug: __dug.map(Math.round), over: A.gameEnded, up: window.game.scene.isActive('ArenaScene'), hp: A.player?.hp }));
    if (r.over || !r.up) check(el, false, r); if (process.env.CONTROL) console.log('   ', el, 'event', r.dug[0], 'health', r.dug[1]); if (!r.dug.some((d) => d > 0)) none.push(el); else if (!r.dug.slice(1).some((d) => d > 0)) none.push(`${el} (great gem only)`);
  }
  console.log(`  ${n} elements; no damage seen from: ${none.join(', ') || 'none'}`);
}
if (PART === 'duel') {
  const c = await client('Tester', 'fire'); await c.hub(); await c.at(1050, 770);
  const id = await c.ev(async () => (await import('/src/hub/HubBots.ts')).BOTS.find((x) => x.job === 'player').id);
  await c.ev((id) => U.openProfile(id), id); await c.settle(3); await c.shot('duel-ask');
  for (const won of [true, false]) {
    const s0 = await c.ev(() => PD.getShards()); await c.ev((id) => H.ui.host.fightBot(id), id); await c.settle(4); await c.ev(() => { window.A = window.game.scene.getScene('ArenaScene'); }); await c.step(240); await c.shot(`duel-${won}`);
    check('fight on', await c.ev(() => !A.gameEnded && A.hub.mode === 'duel'), await c.ev(() => ({ hp: [A.player.hp, A.npc.hp], pos: Hub.others.size })));
    await c.ev((won) => { const f = won ? A.npc : A.player; for (let i = 0; i < 60 && !A.gameEnded; i++) f.takeDamage(500); }, won); for (let i = 0; i < 10; i++) { await sleep(120); await c.step(10); }
    check(`${won ? 'won' : 'lost'} and back`, await c.ev(() => { const h = window.game.scene.getScene('HubScene').sys; return h.isActive() || h.isPaused(); }), { s: await c.scenes(), got: (await c.ev(() => PD.getShards())) - s0 }); await c.ev(() => { window.H = window.game.scene.getScene('HubScene'); window.U = window.game.scene.getScene('HubUiScene'); }); await c.settle(2); await c.shot(`duel-back-${won}`);
  }
}
if (PART === 'pause') {
  const c = await client('Tester'); await c.hub(); await c.ev(() => H.ui.host.mine()); await c.settle(4); await c.step(40);
  const click = async (x, y) => { await c.step(3, true); await c.page.mouse.move(x, y); await c.step(3, true); await c.page.mouse.down(); await c.step(3, true); await c.page.mouse.up(); await c.step(3, true); await c.settle(5); };
  await c.page.keyboard.press('Escape'); await c.settle(5); await click(320, 338); check('RESUME', !(await c.scenes()).includes('PauseMenuScene'), await c.scenes());
  await c.page.keyboard.press('Escape'); await c.settle(5); await click(310, 572); check('BACK TO THE HUB', (await c.scenes()).includes('HubScene') && !(await c.scenes()).includes('ArenaScene'), await c.scenes());
  await c.ev(() => { window.H = window.game.scene.getScene('HubScene'); }); await c.at(1050, 1225); await c.shot('exit-cave');
}
if (PART === 'exits') {
  // A rival who drops out mid-duel.
  const a = await client('Ada', 'water'), b = await client('Ben', 'fire'); const both = (ms) => Promise.all([a.live(ms), b.live(ms)]);
  await a.hub(); await a.live(4000);
  await b.hub(); let ok = false; for (let i = 0; i < 14 && !ok; i++) { await both(1200); ok = (await b.ev(() => [...Hub.others.values()].some((o) => o.card.name === 'Ada'))); } check('they meet', ok);
  if (ok) {
    await b.ev(() => Duels.challenge([...Hub.others.values()].find((o) => o.card.name === 'Ada').uid)); await both(900); await a.ev(() => Duels.answer(Duels.incoming[0], true));
    let on = false; for (let i = 0; i < 12 && !on; i++) { await both(800); on = (await a.scenes()).includes('ArenaScene') && (await b.scenes()).includes('ArenaScene'); } check('duel on', on); await both(1200); await b.page.close();
    let back = false; const t = Date.now(); while (Date.now() - t < 45000 && !back) { await a.live(1200); back = (await a.scenes()).includes('HubScene'); } check('the one left behind goes back to the Hub', back, [await a.scenes(), Math.round((Date.now() - t) / 1000)]);
  }
}
if (PART === 'bids') {
  // The auction between two real clients, over the broker: the keeper sells to the guest, then the guest to the keeper.
  const a = await client('Ada', 'water', 1000), b = await client('Ben', 'fire', 5000), two = [a, b];
  for (const c of two) await c.ev(async () => { window.AU = (await import('/src/hub/HubAuction.ts')).Auction; window.CH = (await import('/src/data/charms/CharmDefs.ts')).CHARMS; });
  await a.ev(() => CS.receiveCharm(CH[3].id, { xp: 5, asc: 1 })); await a.hub(); const both = (ms) => Promise.all([a.live(ms), b.live(ms)]);
  await a.live(6000); await b.hub(); let ok = false; for (let i = 0; i < 14 && !ok; i++) { await both(1000); ok = (await a.ev(() => Hub.others.size)) > 0 && (await b.ev(() => Hub.others.size)) > 0; }
  check('they meet', ok);
  const purses = async () => [await a.ev(() => PD.getShards()), await b.ev(() => PD.getShards())], keeper = (await a.ev(() => Hub.isHost)) ? a : b;
  const sell = async (from, to, price, p) => { await keeper.ev(() => { Hub.lot = null; Hub.lotAt = 1e15; Hub.lotChanged(); }); await both(300); await from.ev((p) => AU.putUp(CH[3].id, p), price); await both(700); await keeper.ev(() => { Hub.lot.nx = 1e15; }); const seen = await to.ev(() => Hub.lot?.it.price); await to.ev((p) => AU.bid(p), p); await both(700); const ahead = await from.ev(() => Hub.lot?.bn); await keeper.ev(() => { Hub.lot.ends = Hub.now + 100; }); await both(3500); return [seen, ahead, await from.ev(() => CS.ownsCharm(CH[3].id)), await to.ev(() => CS.charmState(CH[3].id))]; };
  if (ok) { const m0 = await purses(), r1 = await sell(a, b, 300, 420), m1 = await purses(); check('one way', r1[0] === 300 && r1[1] === 'Ben' && !r1[2] && r1[3]?.xp === 5 && r1[3].asc === 1 && m1[0] - m0[0] === 420 && m0[1] - m1[1] === 420, [r1, m0, m1]); const r2 = await sell(b, a, 200, 250), m2 = await purses(); check('and the other', r2[1] === 'Ada' && !r2[2] && !!r2[3] && m2[1] - m1[1] === 250 && m1[0] - m2[0] === 250, [r2, m2]); }
}
if (PART === 'nexus') {
  // Ada posts, Ben hears of it over the real line, Ada leaves, and Ben still has it.
  const a = await client('Ada', 'water'), b = await client('Ben', 'fire'), both = (ms) => Promise.all([a.live(ms), b.live(ms)]);
  for (const c of [a, b]) await c.ev(async () => { window.NX = (await import('/src/hub/Nexus.ts')).Nexus; window.LM = (await import('/src/highlab/Makers.ts')).MADE; });
  await a.hub(); await a.live(6000); await b.hub(); let ok = false; for (let i = 0; i < 12 && !ok; i++) { await both(1200); ok = (await a.ev(() => Hub.others.size)) > 0 && (await b.ev(() => Hub.others.size)) > 0; }
  check('they meet', ok, [await a.ev(() => Hub.status), await b.ev(() => Hub.status)]);
  const why = await a.ev(() => { const c = JSON.parse(JSON.stringify(LM[2])); c.by = ''; c.n = 'Adas Own'; return NX.post(c); }); await both(5000);
  check('a post reaches the other machine', why === null && await b.ev(() => NX.all().some((p) => p.c.n === 'Adas Own' && p.c.by === 'Ada')), why);
  await a.ev(() => window.game.scene.getScene('HubScene').leave()); await b.live(1500); check('and outlives its maker leaving', await b.ev(() => NX.all().some((p) => p.c.n === 'Adas Own')));
}
if (PART === 'online') {
  const a = await client('Ada', 'water', 1000), b = await client('Ben', 'fire', 5000);
  const id = await a.ev(async () => { const { CHARMS } = await import('/src/data/charms/CharmDefs.ts'); const c = CHARMS[3].id; CS.receiveCharm(c, { xp: 5, asc: 1 }); HS.listCharm(c, 750); return c; });
  await a.hub(); const both = (ms) => Promise.all([a.live(ms), b.live(ms)]);
  await a.live(7000); await b.hub(); let ok = false; for (let i = 0; i < 14 && !ok; i++) { await both(1500); ok = (await a.ev(() => Hub.others.size)) > 0 && (await b.ev(() => Hub.others.size)) > 0; }
  check('they meet', ok, [await a.ev(() => [Hub.status, Hub.room, Hub.count]), await b.ev(() => [Hub.status, Hub.room, Hub.count])]);
  if (ok) {
    await a.ev(() => H.setUp(3)); await a.ev(() => U.closePanel()); await both(1500);
    const uid = await b.ev(() => [...Hub.others.values()][0].uid); await b.at(700, 620, 5); await both(600); await b.ev((u) => U.openStall(u), uid); await both(400); await b.shot('online-stall');
    const m0 = [await a.ev(() => PD.getShards()), await b.ev(() => PD.getShards())]; await b.ev((u) => Trade.buy(u, Hub.cardOf(u).stall.items[0]), uid); await both(3500);
    const m1 = [await a.ev(() => PD.getShards()), await b.ev(() => PD.getShards())]; check('a sale', m1[0] - m0[0] === 750 && m0[1] - m1[1] === 750 && !(await a.ev((i) => CS.ownsCharm(i), id)) && await b.ev((i) => CS.ownsCharm(i), id), { m0, m1, st: await b.ev((i) => CS.charmState(i), id), sales: await a.ev(() => HS.mySales()) });
    for (const c of [a, b]) await c.ev(async () => { window.Barter = (await import('/src/hub/HubBarter.ts')).Barter; }); await b.ev((u) => U.askTrade(u), uid); await both(900); await a.ev(() => Barter.answer(Barter.incoming[0], true)); await both(900); await b.ev((i) => { Barter.toggleMine(i); }, id); await a.ev(() => Barter.setMyShards(120)); await both(2200); await a.ev(() => Barter.accept()); await b.ev(() => Barter.accept()); await both(2500);
    check('a trade', (await a.ev((i) => CS.ownsCharm(i), id)) && !(await b.ev((i) => CS.ownsCharm(i), id)) && (await a.ev(() => PD.getShards())) === m1[0] - 120, [await a.ev(() => PD.getShards()), m1]);
    await b.ev(() => { U.closePanel(); }); await a.page.keyboard.press('Enter'); await a.step(2); await a.page.keyboard.type('hi Ben'); await a.step(1); await a.page.keyboard.press('Enter'); await both(700); await b.ev(() => { H.me.x = 1000; }); await a.ev(() => { H.me.x = 1080; H.me.y = 780; }); await both(700); await b.shot('online-chat'); check('chat arrives', (await b.ev(() => U.log.map((l) => l.t.text))).some((t) => t.includes('hi Ben')));
    await a.ev(() => { H.me.x = 1000; H.me.y = 800; }); await b.ev(() => { H.me.x = 1300; H.me.y = 700; }); await both(1200); await b.ev((u) => Duels.challenge(u), uid); await both(800); await a.shot('online-challenged');
    await a.ev(() => Duels.answer(Duels.incoming[0], true)); let on = false; for (let i = 0; i < 12 && !on; i++) { await both(1000); on = (await a.scenes()).includes('ArenaScene') && (await b.scenes()).includes('ArenaScene'); } check('duel starts on both', on, [await a.scenes(), await b.scenes()]);
    if (on) {
      for (const c of [a, b]) await c.ev(() => { window.A = window.game.scene.getScene('ArenaScene'); }); await both(2500); await a.shot('online-duel-a'); await b.shot('online-duel-b');
      check('hub still joined mid-duel', (await a.ev(() => Hub.others.size)) > 0, await a.ev(() => [...Hub.others.values()].map((o) => o.pos)));
      await a.ev(() => { for (let i = 0; i < 60 && !A.gameEnded; i++) A.player.takeDamage(500, { netApplied: true }); }); let back = false; for (let i = 0; i < 10 && !back; i++) { await both(800); back = (await a.scenes()).includes('HubScene') && (await b.scenes()).includes('HubScene'); } await both(800); check('both come back', back, [await a.scenes(), await b.scenes()]); await b.shot('online-back'); await both(1500); check('and still see each other', (await b.ev(() => Hub.others.size)) > 0);
    }
    // The host walks out: the other takes over and carries on.
    const hostA = await a.ev(() => Hub.status), left = hostA === 'open' ? a : b, stay = left === a ? b : a; await left.ev(() => window.game.scene.getScene('HubScene').leave()); await both(9000); check('the one left behind keeps a hub', ['open', 'joined'].includes(await stay.ev(() => Hub.status)), await stay.ev(() => [Hub.status, Hub.count]));
  }
}
console.log(bad ? `${PART}: ${bad} PROBLEMS` : `${PART}: ok`);
await browser.close(); process.exit(bad ? 1 : 0);
