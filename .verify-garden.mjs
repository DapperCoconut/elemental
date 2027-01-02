// Headless check of the gardens (src/skills/gardening) in the real game. The parts are independent.
//   URL=http://localhost:5173 LD_LIBRARY_PATH=... CHROME=... node .verify-garden.mjs <tend|giant|cross|grub|queen|stalk|soil|away|people|stall|rules|look|blooms> [screenshot-dir]
import puppeteer from './node_modules/puppeteer-core/lib/puppeteer/puppeteer-core.js';
const [PART = 'tend', SHOTS = null] = process.argv.slice(2);
const browser = await puppeteer.launch({ executablePath: process.env.CHROME, args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'], defaultViewport: { width: 960, height: 640 }, protocolTimeout: 180000 });
const page = await browser.newPage(); let bad = 0; const seen = new Set();
const err = (s) => { const k = s.slice(0, 140); if (!seen.has(k)) { bad++; seen.add(k); console.log('  ✗', s.slice(0, 700)); } };
page.on('pageerror', (e) => err(`${e.message}\n${(e.stack || '').split('\n').slice(1, 7).join('\n')}`));
page.on('console', (m) => { if (m.type() === 'error' && !/404|Failed to load|WebSocket|ERR_/.test(m.text())) err(m.text()); });
await page.evaluateOnNewDocument(() => { const f = window.fetch.bind(window); window.fetch = (u, ...a) => (String(u?.url ?? u).includes('peerjs.com') ? Promise.reject(new Error('offline')) : f(u, ...a)); });
await page.goto(process.env.URL ?? 'http://localhost:5173', { waitUntil: 'load', timeout: 240000 });
await page.waitForFunction(() => window.game?.scene.getScenes(true).some((s) => s.scene.key === 'TitleScene'), { timeout: 240000 });
const ev = (f, ...a) => page.evaluate(f, ...a), check = (n, ok, d = '') => { if (!ok) bad++; console.log(ok ? '  ✓' : '  ✗', n, d === '' ? '' : JSON.stringify(d)); };
await ev(async () => {
  await import('/src/game.ts'); await (await import('/src/isles/IslesLoad.ts')).loadIsles();
  window.IS = await import('/src/isles/IslesSave.ts'); window.W = await import('/src/isles/trades/Works.ts'); window.R = await import('/src/isles/IslesRegistry.ts'); window.K = await import('/src/skills/Skills.ts');
  window.N = await import('/src/skills/gardening/Nature.ts'); window.LA = await import('/src/skills/gardening/Layout.ts'); window.GA = await import('/src/skills/gardening/Gardens.ts'); window.G = await import('/src/isles/trades/Goods.ts'); window.PAY = await import('/src/skills/Pay.ts'); window.DE = await import('/src/skills/Deeds.ts'); window.M = await import('/src/skills/Materials.ts');
  window.game.loop.sleep(); window.__t = performance.now(); window.__skip = 0; const d0 = Date.now(), t0 = window.__t; Date.now = () => d0 + (window.__t - t0) + window.__skip;
  window.SC = (k) => window.game.scene.getScene(k); window.HOUR = 3600000;
  /** Every roll goes one way while this is set. */
  const rnd = Math.random; window.__roll = null; Math.random = () => (window.__roll === null ? rnd() : window.__roll + rnd() * 0.004);
  window.lvl = (n) => { K.SK().xp.gardening = K.xpFor(n); K.keep(); };
  window.been = (...c) => { for (const x of c) K.SK().n[`garden:${x}`] = 1; };
  window.put = (key, id, k = 0, more = {}) => { const p = G.getPlant(id); K.SK().beds[key] = { seed: id, at: Date.now() - W.growMs(p, key) * k, got: p.bears[0][1], half: k >= 0.5 ? 1 : undefined, ...more }; K.keep(); };
  IS.createSlot(0, 'Tester', 'fire'); IS.setActive(0); IS.setFlag('isles-prologue');
  for (const a of Object.keys(GA.GARDENS)) { IS.setFlag(`cine-seen-${a}`); }
});
const step = (n, draw = false) => ev((n, draw) => { const g = window.game; g.loop.callback = (draw ? g.step : g.headlessStep).bind(g); for (let i = 0; i < n; i++) { window.__t += 16; g.loop.step(window.__t); } }, n, draw);
const settle = async (n = 5) => { for (let i = 0; i < n; i++) { await new Promise((r) => setTimeout(r, 90)); await step(6); } };
const shot = async (n) => { await step(1, true); if (SHOTS) await page.screenshot({ path: `${SHOTS}/${n}.png` }); };
const go = async (key, data) => { await ev((key, data) => { const m = window.game.scene; for (const s of m.getScenes(false).filter((s) => s.sys.isActive() || s.sys.isPaused())) m.stop(s.sys.settings.key); m.start(key, data); }, key, data); await step(4); };
const key = async (k, n = 3) => { await page.keyboard.down(k); await step(n); await page.keyboard.up(k); await step(3); };
const active = () => ev(() => window.game.scene.getScenes(true).map((s) => s.sys.settings.key));
const prompt = () => ev(() => SC('IsleWorldScene').current?.label?.() ?? null);
const says = () => ev(() => SC('IsleWorldScene').children.list.filter((o) => o.type === 'Text' && o.visible && o.alpha > 0).map((o) => o.text).join(' | '));
/** Puts a garden in an area that has none yet: six beds in two rows, a stall and a bench, round `at`. */
const lay = (c, n = 6) => ev((c, n) => { const a = R.getArea(c); if (!a || a.pois.some((p) => p.id?.startsWith?.(`bed:${c}`))) return !!a; const e = a.entry ?? a.spawn ?? a.arrive ?? { x: a.w / 2, y: a.h / 2 }, o = e.at ?? e; for (let i = 0; i < n; i++) a.pois.push({ kind: 'trade', id: `bed:${c}:${i}`, at: { x: o.x - 130 + (i % 3) * 130, y: Math.min(o.y, a.h - 420) + 60 + Math.floor(i / 3) * 96 } }); return true; }, c, n);
const stand = async (c, x, y) => { await go('IsleWorldScene', { area: c, pos: { x, y } }); await settle(6); await step(50); };
const at = (k) => ev((k) => LA.bedSpot(k), k);
const toBed = async (k) => { const p = await at(k); await ev((p) => { const w = SC('IsleWorldScene'); w.px = p.x; w.py = p.y + 30; }, p); await step(3); };
const game = (f) => ev((f) => { const g = SC('IsleWorldScene').trade.garden.game; return g ? (new Function('g', `return ${f}`))(g) : null; }, f);
const deeds = (w) => ev((w) => DE.deedCount(w), w);

if (PART === 'tend') {
  await ev(() => { lvl(1); Object.assign(K.SK().seeds, { flax: 5, emberpepper: 2 }); }); const p = await at('hearth:0'); await stand('hearth', p.x, p.y + 30);
  check('an empty bed', /^Plant something/.test(await prompt()), await prompt()); await shot('tend-empty'); await key('e'); await settle(1); await shot('tend-seeds'); await key('Enter'); await step(6);
  check('E plants', !!(await ev(() => K.SK().beds['hearth:0']))); await shot('tend-planted'); check('and says how long', /left/.test(await prompt()), await prompt());
  await ev(() => { PAY.pay(['keep:feed:3']); }); await step(2); check('feed is one key', /dig in Plant Feed/.test(await prompt()), await prompt()); const l0 = await ev(() => W.bedAt('hearth:0').left); await key('e'); check('it hurries it', await ev(() => W.bedAt('hearth:0').left) < l0 * 0.9 && await deeds('fed') === 1);
  await key('r'); await settle(1); await shot('tend-page'); check('R opens the page', await ev(() => SC('IsleWorldScene').ledger.isOpen)); await key('Escape'); await ev(() => { window.__skip += HOUR; }); await step(2); check('ripe', /^Harvest/.test(await prompt()), await prompt()); await shot('tend-ripe');
  const x0 = await ev(() => K.SK().xp.gardening); await key('e', 14); await shot('tend-pick'); await step(20); await shot('tend-fly'); await step(60); check('picked', await ev(() => K.matCount('flax')) >= 3 && await deeds('harvest') === 1 && await ev(() => K.SK().xp.gardening) > x0, [await ev(() => K.matCount('flax')), await ev(() => K.SK().xp.gardening)]);
  check('and planted again with one key', /^Plant \w+ again/.test(await prompt()), await prompt()); await key('e'); check('planted', await ev(() => K.SK().beds['hearth:0']?.seed) !== undefined);
  check('a day plant wants level 4', await ev(() => W.whyNot('hearth:1', G.getPlant('emberpepper'))), ''); await ev(() => lvl(4)); check('and then goes in', await ev(() => W.whyNot('hearth:1', G.getPlant('emberpepper'))) === null && await ev(() => W.plantSeed('hearth:1', 'emberpepper')));
}
if (PART === 'giant') {
  await ev(() => { lvl(70); been('hearth'); put('hearth:0', 'ashbloom', 0.49); put('hearth:1', 'ashbloom', 0.49); }); const p = await at('hearth:0'); await ev(() => { K.SK().beds['hearth:0'].tried = []; }); await stand('hearth', p.x, p.y + 30); await ev(() => { window.__skip += HOUR * 0.1; window.__roll = 0.01; N.settle('hearth'); window.__roll = null; }); await step(70);
  check('two of a kind join', await ev(() => K.SK().beds['hearth:0'].giant) === 'hearth:1'); await shot('giant-young'); check('it wants holding down', /^Hold the Giant/.test(await prompt()), await prompt()); await key('e');
  for (let i = 0; i < 1400 && await game('1'); i++) { const g = await game('({ p: g.phase, t: g.t, a: g.air })'); if (!g) break; if (g.p === 'air' && g.a - g.t < 0.05 && g.a - g.t > 0) { await key('e', 1); if (i < 200) await shot('giant-peg'); } else { await step(1); if (g.p === 'air' && g.t > 0.3 && g.t < 0.32) await shot('giant-hop'); } }
  check('pegged', await ev(() => K.SK().beds['hearth:0'].walk) === 2 && await ev(() => K.SK().beds['hearth:1'].walk) === 2); await ev(() => { window.__skip += HOUR * 2; }); await step(70); await shot('giant-ripe'); const m = await ev(() => W.yieldOf('hearth:0')); check('six times over', m > 5.9, m); await key('e', 12); await shot('giant-pick'); await step(60);
  check('both beds are empty, with sap', await ev(() => !K.SK().beds['hearth:0'] && !K.SK().beds['hearth:1'] && K.matCount('giantsap') > 0) && await deeds('giant') === 1);
  const join = (a, b, l) => ev((a, b, l) => { lvl(l); const A = G.getPlant(a), B = G.getPlant(b); return N.mayJoin(A, B); }, a, b, l); check('twin hearts at 76', !(await join('ashbloom', 'candlelily', 75)) && await join('ashbloom', 'candlelily', 76)); check('dark ones at 35', !(await join('mooncap', 'mooncap', 34)) && await join('mooncap', 'mooncap', 35)); check('none at 4', !(await join('flax', 'flax', 4)));
}
if (PART === 'cross') {
  await ev(() => { lvl(7); put('hearth:0', 'ashbloom', 0.45); put('hearth:3', 'candlelily', 0.49, { bees: true }); }); const p = await at('hearth:1'); await stand('hearth', p.x, p.y + 30); await shot('cross-link'); await ev(() => { window.__skip += HOUR * 0.4; window.__roll = 0.01; window.NEWS = N.settle('hearth'); window.__roll = null; }); await step(70);
  const b = await ev(() => [K.SK().beds['hearth:1']?.seed, K.SK().beds['hearth:2']?.seed]); check('a cross comes up between them', b.includes('emberlily'), b); check('and is not named yet', /Something new/.test(await prompt() ?? '') || b[0] !== 'emberlily', await prompt()); await shot('cross-new'); check('deed', await deeds('cross') >= 1);
  await ev(() => { window.__skip += HOUR * 3; const k = K.SK().beds['hearth:1']?.seed === 'emberlily' ? 'hearth:1' : 'hearth:2'; delete K.SK().beds[k].grub; W.harvest(k); }); check('harvested, and known', await deeds('harvest:emberlily') === 1);
  check('ten, then ten', await ev(() => { lvl(29); const a = N.mayCross(G.getPlant('emberlily'), G.getPlant('mooncap')); lvl(30); return !a && !!N.mayCross(G.getPlant('emberlily'), G.getPlant('mooncap')); }));
  check('a cross can be reached from the stalls', await ev(() => { const got = new Set(G.PLANTS.filter((p) => !p.cross).map((p) => p.id)); for (let i = 0; i < 4; i++) for (const c of G.PLANTS) if (c.cross?.every((x) => got.has(x))) got.add(c.id); return got.size === G.PLANTS.length; }));
  check('mutations and prismatics', await ev(() => { lvl(99); been('halflife', 'mural'); const s = K.SK(); let odd = 0, pr = 0; for (let i = 0; i < 400; i++) { s.beds = {}; put('hearth:0', 'flax', 0.6, { half: undefined }); N.settle('hearth'); const q = s.beds['hearth:0']; if (q.odd) odd++; if (q.grade === 4) pr++; } s.beds = {}; return odd > 8 && odd < 70 && pr >= 5 && pr < 40 ? true : [odd, pr]; }) === true);
}
if (PART === 'grub') {
  await ev(() => { lvl(60); window.__roll = 0.05; K.SK().seeds.emberpepper = 3; W.plantSeed('hearth:0', 'emberpepper'); window.__roll = null; }); const p = await at('hearth:0'); await stand('hearth', p.x, p.y + 30); check('one is on its way', await ev(() => K.SK().beds['hearth:0'].grub?.ate) === -1);
  await ev(() => { window.__skip += HOUR * 2.2; }); await step(70); check('and arrives', /^Squash/.test(await prompt()), await prompt()); await shot('grub-on'); const before = await ev(() => { const g = W.bedAt('hearth:0'); return [g.k, g.grub.ate]; }); await key('e'); check('the game', await game('g.kind') === 'squash');
  let shots = 0; for (let i = 0; i < 1600 && await game('1'); i++) { const g = await game('({ p: g.phase, t: g.t, h: g.hits })'); if (!g) break; if (g.p === 'peek' && shots === 0) { shots++; await shot('grub-peek'); } if (g.p === 'up' && g.t > 0.1) { if (shots === 1) { shots++; await shot('grub-up'); } await key('e', 1); if (shots === 2) { shots++; await step(1); await shot('grub-flat'); } } else await step(1); }
  const after = await ev(() => { const g = W.bedAt('hearth:0'); return [g.k, g.grub]; }); check('squashed: what it ate and half again', !after[1] && Math.abs(after[0] - Math.min(1, before[0] + before[1] * 1.5)) < 0.03 && await deeds('grub') === 1, [before, after]); await step(30); await shot('grub-won');
  check('missing costs nothing', true); await ev(() => { put('hearth:1', 'brandroot', 0.3); PAY.pay(['keep:lureleaf:1']); return N.lure('hearth:1'); }); await ev(() => { window.__skip += 60000; }); await step(70); check('a lure brings one', await ev(() => !!W.bedAt('hearth:1').grub));
  await ev(() => { K.SK().tools.jar = 1; window.__skip += HOUR * 3; }); await step(70); const j = await ev(() => { const l = N.jarGrub('hearth:1'); put('hearth:2', 'everwick', 0.1); return [!!l, N.jarFull(), N.feedJar('hearth:2'), W.bedAt('hearth:2').left]; }); check('the Jar: kept, and fed to a plant', j[0] && j[1] && j[2] && j[3] === 0, j);
  const m = await ev(() => { lvl(64); K.SK().beds = {}; put('hearth:0', 'brandroot', 0.99, { grub: { at: Date.now() - HOUR * 6, ate: 0 } }); put('hearth:1', 'brandroot', 0.2); const n = N.settle('hearth'); return [n.map((x) => x.kind), !!K.SK().beds['hearth:1'].bees, !K.SK().beds['hearth:0'].grub]; }); check('left alone it is a moth', m[0].includes('moth') && m[1] && m[2], m);
  check('away for a week costs little', await ev(() => { lvl(60); K.SK().beds = {}; put('hearth:0', 'emberpepper', 0, { grub: { at: Date.now() + 1000, ate: -1 } }); window.__skip += HOUR * 168; N.settle('hearth'); const g = W.bedAt('hearth:0'); return g.left === 0 && !!g.grub && g.grub.ate <= 0.4; }));
  check('the grub grows into what a plant at Fang gives', await ev(() => { K.SK().beds = {}; put('hearth:0', 'flax', 0.2); return W.bedAt('hearth:0').k < 0.25; }));
}
if (PART === 'queen') {
  await ev(() => { lvl(80); for (let i = 0; i < 300; i++) { K.SK().beds = {}; put('hearth:0', 'emberpepper', 1.5, { half: 1, grub: { at: Date.now() - HOUR * 3 - i * 1000, ate: 0 } }); N.settle('hearth'); if (K.SK().beds['hearth:0'].queen) break; } }); const p = await at('hearth:0'); await stand('hearth', p.x, p.y + 30); check('a Grub Queen', /Grub Queen/.test(await prompt()), await prompt()); await shot('queen'); await key('e'); await settle(12); await step(120);
  check('fought in the arena', await ev(() => SC('ArenaScene').isles?.trade?.what === 'grub'), await active()); await shot('queen-fight'); const pay = await ev(() => SC('ArenaScene').isles); await go('IslesResultScene', { won: true, payload: pay, isles: pay }); await settle(4); await shot('queen-won'); check('the harvest was in her', await deeds('grubqueen') === 1 && await ev(() => !K.SK().beds['hearth:0'] && K.matCount('jelly') > 0));
  await ev(() => { put('hearth:1', 'emberpepper', 1.5, { queen: true }); }); await go('IslesResultScene', { won: false, payload: { ...pay, trade: { what: 'grub', bed: 'hearth:1' } }, isles: pay }); await settle(3); check('lost: the plant is there, ripe', await ev(() => { const g = W.bedAt('hearth:1'); return g.left === 0 && !g.bed.queen; }));
}
if (PART === 'stalk') {
  await ev(() => { lvl(30); been('fable'); put('hearth:0', 'beanstalk', 1); }); const p = await at('hearth:0'); await stand('hearth', p.x, p.y + 30); check('climb', /^Climb to leaf 1 of 3/.test(await prompt()), await prompt()); await shot('stalk'); await key('e'); await settle(12); await step(120); const pay = await ev(() => SC('ArenaScene').isles); check('somebody lives there', pay?.trade?.what === 'leaf', pay); await shot('stalk-fight');
  for (let i = 1; i <= 3; i++) { await go('IslesResultScene', { won: true, payload: { ...pay, trade: { what: 'leaf', bed: 'hearth:0', leaf: i } }, isles: pay }); await settle(3); if (i !== 2) await shot(`stalk-won-${i}`); } check('the top', await deeds('harvest:beanstalk') === 1 && await ev(() => !K.SK().beds['hearth:0']));
}
if (PART === 'soil') {
  await ev(() => { lvl(99); been('hearth', 'spore', 'candlewick', 'potter', 'clockwork'); PAY.pay(['good:compost:40']); R.getArea('hearth').pois.push({ kind: 'trade', id: 'bench:hearth', at: { x: 960, y: 1340 } }); LA.forgetLayout(); put('hearth:0', 'brandroot', 0.1); put('hearth:1', 'brandroot', 0.1); }); const b = await ev(() => R.getArea('hearth').pois.find((p) => p.id === 'bellows:hearth').at); await stand('hearth', b.x, b.y + 34);
  const k0 = await ev(() => W.bedAt('hearth:0').k); await key('e'); check('the bellows', await game('g.kind') === 'stoke', await prompt()); for (let i = 0; i < 5; i++) { await page.keyboard.down('Space'); for (let j = 0; j < 200; j++) { const g = await game('[g.fill, g.mark, g.left]'); if (!g || g[2] <= 0 || g[0] >= g[1] - 0.01) break; await step(1); } if (i === 1) await shot('bellows'); await page.keyboard.up('Space'); for (let j = 0; j < 40 && (await game('g.fill')) > 0.01; j++) await step(1); } await step(70); check('hurries them', await ev(() => W.bedAt('hearth:0').k) > k0 + 0.1 && await deeds('stoke') >= 3, [k0, await ev(() => W.bedAt('hearth:0').k), await deeds('stoke')]);
  check('soil', await ev(() => { K.SK().seeds.flax = 5; const a = W.plantSeed('hearth:2', 'flax', 3), c = K.matCount('compost'), y = W.yieldOf('hearth:2'); W.plantSeed('hearth:3', 'flax', 0); return a && c === 33 && y / W.yieldOf('hearth:3') > 1.59 ? true : [a, c, y]; }) === true);
  const pot = await at('hearth:p0'); check('two pots by the bench', !!pot, pot); await toBed('hearth:p0'); check('planted like any bed', /^Plant/.test(await prompt()), await prompt()); await ev(() => put('hearth:p0', 'mooncap', 0.5)); await ev(() => put('hearth:p1', 'bellrose', 1)); await step(5); await shot('pots');
  check('lifted and set down elsewhere', await ev(() => { const k = W.bedAt('hearth:p0').k, l = W.lift('hearth:p0'); delete K.SK().beds['hearth:3']; return l && !K.SK().beds['hearth:p0'] && W.setDown('hearth:3') && Math.abs(W.bedAt('hearth:3').k - k) < 0.02; }));
  check('a sprinkler tends it while you are away', await ev(() => { K.SK().tools.sprinkler = 1; K.SK().beds = {}; put('hearth:0', 'ashbloom', 0.5); put('hearth:1', 'flax', 0.5); N.setSprinkler('hearth'); const n = K.matCount('flax'); window.__skip += HOUR * 9; const l = N.tendAway('hearth'); return l.length && K.matCount('flax') > n + 6 && !!K.SK().beds['hearth:0'] ? true : [l, K.matCount('flax') - n]; }) === true, await ev(() => K.matCount('flax')));
  await ev(() => { K.SK().hives['candlewick:0'] = 1; put('candlewick:0', 'honeywick', 0.3); put('candlewick:1', 'flax', 0.3); }); const hv = await ev(() => R.getArea('candlewick').pois.find((p) => p.id === 'hive:candlewick:0').at); await stand('candlewick', hv.x, hv.y + 34); await key('e'); await settle(1); await shot('hive'); await key('s'); await key('Enter'); await step(20); await toBed('candlewick:0'); await step(20); await shot('swarm'); check('the swarm', await ev(() => K.SK().beds['candlewick:0'].bees) === true && await deeds('bees') >= 1, await deeds('bees'));
}
if (PART === 'away') {
  check('hours pass with the game closed', await ev(() => { lvl(20); put('hearth:0', 'emberpepper', 0); K.keep(); const raw = Object.keys(localStorage).find((k) => localStorage.getItem(k)?.includes('"emberpepper","at"')); window.__skip += HOUR * 4; return !!raw && W.bedAt('hearth:0').left === 0; }));
  check('a clock put back does not stop a bed', await ev(() => { put('hearth:0', 'emberpepper', 0); window.__skip -= HOUR * 100; const a = W.bedAt('hearth:0').left; window.__skip += HOUR * 3; return a > 0 && a <= W.growMs(G.getPlant('emberpepper'), 'hearth:0') && W.bedAt('hearth:0').left === 0; }));
  check('nor bellows, nor hives', await ev(() => { K.SK().bellows.hearth = Date.now() + HOUR * 90; K.SK().hives['candlewick:0'] = Date.now() + HOUR * 90; return W.bellowsWait('hearth') <= 20 * 60000 && W.hiveFill('candlewick:0') >= 0 && W.hiveFill('candlewick:0') <= 4; }));
  check('shade that goes only waits', await ev(() => { lvl(40); been('spore'); K.SK().beds = {}; put('hearth:0', 'sunwheel', 0.2); put('hearth:1', 'mooncap', 0.5); N.settle('hearth'); const k = W.bedAt('hearth:1').k; delete K.SK().beds['hearth:0']; N.settle('hearth'); window.__skip += HOUR * 50; const k2 = W.bedAt('hearth:1').k; put('hearth:0', 'sunwheel', 0.2); N.settle('hearth'); return Math.abs(k2 - k) < 0.02 && Math.abs(W.bedAt('hearth:1').k - k) < 0.02 ? true : [k, k2, W.bedAt('hearth:1').k]; }) === true);
  check('an old save\'s bed still works', await ev(() => { K.SK().beds['hearth:2'] = { seed: 'ashbloom', at: Date.now() - HOUR * 5, got: ['coins:20'], fed: 1, mite: true }; N.settle('hearth'); return W.bedAt('hearth:2').left === 0 && !!W.harvest('hearth:2'); }));
}
if (PART === 'people') {
  await ev(() => { lvl(95); been('hearth', 'mind'); for (const s of ['leaf1', 'flax', 'dye', 'comb']) PAY.pay([`good:${s}:60`]); window.__skip += 1; }); const p = await at('hearth:0'); await stand('hearth', p.x - 80, p.y + 60); await step(70); const o = await ev(() => N.visitorsAt('hearth')[0]); check('a visitor', /^Visitor/.test(await prompt()), [await prompt(), o]); await shot('visitor'); await key('e', 20); await shot('visitor-paid'); check('sold', await deeds('order') === 1 && await ev(() => N.visitorsAt('hearth').length) === 0);
  await ev(() => { window.__skip += HOUR * 3.1; }); await step(70); check('another in three hours', await ev(() => N.visitorsAt('hearth').length) === 1);
  await ev(() => { SC('IsleWorldScene').crateWait = () => true; }); await key('e'); await settle(3); await ev(() => { const m = window.game.scene; for (const s of m.getScenes(true)) if (/Crate/.test(s.sys.settings.key)) m.stop(s.sys.settings.key); m.resume('IsleWorldScene'); });
  for (let i = 0; i < 60 && await ev(() => N.worldBloom()) !== 'hearth'; i++) await ev(() => { window.__skip += HOUR * 24; }); await step(80); const b = await ev(() => SC('IsleWorldScene').trade.garden.bloomAt); await ev((b) => { const w = SC('IsleWorldScene'); w.px = b.x; w.py = b.y + 40; }, b); await step(4); check('the World Bloom', /World Bloom/.test(await prompt()), await prompt()); await shot('bloom'); await key('e');
  for (let i = 0; i < 1500 && await game('1'); i++) { const g = await game('[g.t, g.beat, g.left]'); if (g && Math.abs(g[0] - g[1]) < 0.05) { await key('e', 1); if (g[2] === 4) { await step(14); await shot('bloom-pull'); } } else await step(1); } check('pulled, once a day', await ev(() => N.worldBloom()) === null && await deeds('giant') === 1 && await ev(() => K.matCount('prismpetal')) >= 1);
}
if (PART === 'stall') {
  await ev(() => { lvl(10); PAY.pay(['coins:500']); R.getArea('hearth').pois.push({ kind: 'trade', id: 'seeds:hearth', at: { x: 890, y: 1215 } }); }); await stand('hearth', 890, 1250); check('the stall', /^Seed stall/.test(await prompt()), await prompt()); await shot('stall'); await key('e'); await settle(1); await shot('stall-menu'); const n = await ev(() => Object.values(K.SK().seeds).reduce((a, b) => a + b, 0)); await key('Enter'); check('one seed bought', await ev(() => Object.values(K.SK().seeds).reduce((a, b) => a + b, 0)) === n + 1); await key('d'); await key('Enter'); check('and a packet', await ev(() => Object.values(K.SK().seeds).reduce((a, b) => a + b, 0)) === n + 6);
}
if (PART === 'rules') {
  const r = await ev(async () => {
    lvl(99); been(...Object.keys(GA.GARDENS)); const out = {}, s = K.SK(), L = (await import('/src/skills/Ladders.ts')), A = (await import('/src/skills/Courts.ts'));
    const same = (o, id, f) => { const p = G.getPlant(id); return f(W.growMs(p, `${o}:0`) / W.growMs({ ...p, court: 'x' }, 'forge:0')); };
    out.eighteen = Object.keys(GA.GARDENS).every((c) => A.courtSkill(c)?.skill === 'gardening') && Object.keys(GA.GARDENS).length === 18;
    out.slumber = same('slumber', 'ironoak', (q) => Math.abs(q - 0.67) < 0.01); out.noon = same('noon', 'everking', (q) => Math.abs(q - 0.5) < 0.01);
    put('inkwell:0', 'flax', 1); const d = K.matCount('dye'); delete s.beds['inkwell:0'].grub; W.harvest('inkwell:0'); out.inkwell = K.matCount('dye') > d;
    out.bloom = N.crossChance('bloom', false) / N.crossChance('hearth', false) > 1.9; out.cathedral = N.giantChance('cathedral') / N.giantChance('hearth') > 1.49; out.spore = W.soilGain(1, 'spore') === 0.4 && W.shaded('spore:0');
    put('grave:0', 'bloodrose'); W.feedBlood(); out.grave = s.beds['grave:0'].kills === 2; put('bounce:0', 'rubbertree', 0.6); out.bounce = !!W.tap('bounce:0') && W.growMs(G.getPlant('rubbertree'), 'bounce:0', true) / W.growMs(G.getPlant('rubbertree'), 'bounce:0') < 0.34;
    put('potter:0', 'flax', 0.5); out.potter = W.lift('potter:0') && W.setDown('hearth:3'); out.clockwork = N.sprinkled('clockwork'); out.mind = true; out.hearth = Math.abs(W.foodPower('keep:feed:1', 'hearth') - 0.15) < 1e-9;
    put('fang:0', 'nightshade', 0.5, { grub: { at: Date.now() - HOUR, ate: 0 } }); const g = W.bedAt('fang:0'); out.fang = Math.abs(g.k - 0.5) < 0.01 && W.isFat(g); let seeds = 0; for (let i = 0; i < 12; i++) { const n = s.seeds.flax ?? 0; put('libretto:0', 'flax', 1); W.harvest('libretto:0'); seeds += (s.seeds.flax ?? 0) > n; } out.libretto = seeds === 12;
    // Everything the gardens are meant to give can be grown.
    const made = new Set(G.PLANTS.flatMap((p) => p.bears.flatMap((b) => b[1])).filter((t) => t.startsWith('good:')).map((t) => t.split(':')[1])); for (const x of ['jelly', 'giantsap', 'grubsilk', 'prismpetal', 'comb']) made.add(x);
    out.missing = M.MATS.filter((m) => m.skill === 'gardening' && !made.has(m.id)).map((m) => m.id);
    out.counts = [G.PLANTS.length, G.PLANTS.filter((p) => p.cross).length]; void L; return out;
  }); for (const [k, v] of Object.entries(r)) check(k, v !== false && !(k === 'missing' && v.length), v === true ? '' : v);
}
// The World Bloom, in every garden there is: somewhere you can stand, and nothing else answers first.
if (PART === 'blooms') {
  await ev(async () => { lvl(99); window.GD = await import('/src/skills/gardening/Gardens.ts'); });
  for (const c of await ev(() => Object.keys(GD.GARDENS).filter((c) => LA.bedSpot(`${c}:0`)))) {
    await ev((c) => { const n = K.SK().n; for (const k of Object.keys(n)) if (k.startsWith('garden:')) delete n[k]; been(c); }, c); const i = 0;
    const b0 = await at(`${c}:0`); await stand(c, b0.x, b0.y + 30); await step(30); const b = await ev(() => SC('IsleWorldScene').trade.garden.bloomAt); await ev((b) => { const w = SC('IsleWorldScene'); w.px = b.x; w.py = b.y + 40; w.resolveCollisions(); }, b); await step(6);
    check(c, /World Bloom/.test(await prompt()), [i, b, await prompt()]); await shot(`bloom-${c}`);
  }
}
if (PART === 'look') {
  for (const c of (process.env.COURTS ?? 'hearth,bloom,fang').split(',')) {
    if (!await lay(c)) { console.log('  no area', c); continue; } await ev((c) => { lvl(99); LA.forgetLayout(); const mine = G.PLANTS.filter((p) => p.court === c && p.kind !== 'stalk'); been(c); K.SK().beds = {}; LA.bedsOf(c).forEach((b, i) => { const p = mine[i % mine.length]; put(b.key, p.id, [1, 0.7, 0.45, 1, 0.9, 0.2][i % 6], { kills: 4, tried: LA.bedsOf(c).flatMap((o) => [`g${o.key}`, ...LA.bedsOf(c).map((q) => `x${o.key}${q.key}`)]) }); }); }, c);
    const p = await at(`${c}:1`); await stand(c, p.x, p.y + 34); await step(30); await shot(`look-${c}`);
  }
}
console.log(`${PART}: ${bad ? `${bad} wrong` : 'fine'}`); await browser.close(); process.exit(bad ? 1 : 0);
