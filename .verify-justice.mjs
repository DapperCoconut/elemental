// Headless check of Justice's evidence, court, Executioner, Will Strike and Testament (2026-12-29). Needs the dev server on :5173.
//   CHROME=... LD_LIBRARY_PATH=... node .verify-justice.mjs <kit|court|air|mastery|bot|net|horde|look|codex> [screenshot-dir]
import puppeteer from './node_modules/puppeteer-core/lib/puppeteer/puppeteer-core.js';
const PART = process.argv[2] ?? 'kit', SHOTS = process.argv[3] ?? null;
const browser = await puppeteer.launch({ executablePath: process.env.CHROME, args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'], defaultViewport: { width: 960, height: 640 }, protocolTimeout: 180000 });
const page = await browser.newPage(); let bad = 0; const seen = new Set();
const err = (s) => { const k = s.slice(0, 140); if (!seen.has(k)) { bad++; seen.add(k); console.log('  ✗', s.slice(0, 700)); } };
page.on('pageerror', (e) => err(`${e.message}\n${(e.stack || '').split('\n').slice(1, 6).join('\n')}`));
page.on('console', (m) => { if (m.type() === 'error' && !/404|Failed to load|WebSocket|ERR_/.test(m.text())) err(m.text()); });
await page.goto(process.env.URL ?? 'http://localhost:5173', { waitUntil: 'load', timeout: 120000 });
await page.waitForFunction(() => window.game?.scene.getScene('ArenaScene'), { timeout: 120000 });
const ev = (f, ...a) => page.evaluate(f, ...a), check = (n, ok, d = '') => { if (!ok) bad++; console.log(ok ? '  ✓' : '  ✗', n, d === '' ? '' : JSON.stringify(d)); };
await ev(() => { window.game.loop.sleep(); window.__t = performance.now(); const d0 = Date.now(), t0 = window.__t; Date.now = () => d0 + (window.__t - t0); });
const step = (n, draw = false) => ev((n, draw) => { const g = window.game; g.loop.callback = (draw ? g.step : g.headlessStep).bind(g); for (let i = 0; i < n; i++) { window.__t += 16; g.loop.step(window.__t); } }, n, draw);
const shot = async (n) => { if (SHOTS) { await step(1, true); await page.screenshot({ path: `${SHOTS}/${n}.png` }); } };
const sc = (fn, ...a) => ev((src, a) => { const sc = window.game.scene.getScene('ArenaScene'), k = sc.justiceKit; return (new Function('return (' + src + ')'))()(sc, k, ...a); }, fn.toString(), a);
async function start(P, N, { still = true, mastered = true, up = true, more = {} } = {}) {
  await ev((P, N, more) => { for (const s of window.game.scene.getScenes(true)) window.game.scene.stop(s.sys.settings.key); window.game.scene.start('ArenaScene', { elementId: P, enemyElementId: N, difficulty: 3, ...more }); }, P, N, more);
  for (let i = 0; i < 6; i++) { await new Promise((r) => setTimeout(r, 120)); await step(4); }
  await sc((sc, k, still, mastered, up) => {
    const own = window.__own ??= k.api; const v = (value) => ({ value, configurable: true });
    k.api = Object.create(own, { hasUpgrade: v(() => up), hasNpcUpgrade: v(() => up), masteryActive: v(mastered), npcMasteryActive: v(mastered), masteryBindFor: v(() => (mastered ? 'testament' : null)), npcMasteryBindFor: v(() => (mastered ? 'testament' : null)), recordMasteryStat: v(() => {}), recordMasteryBestStat: v(() => {}) });
    for (const f of [sc.player, sc.npc]) { f.maxHp = 400; f.hp = 400; f.critChance = 0; }
    if (still) { k.sides.npc = { ...k.sides.npc, form: 'ground', sheerActive: false, retaliateUntil: 0 }; sc.npc.doAI = () => { sc.npc.body.setVelocity(0, 0); return null; }; sc.npc.setPosition(600, 320); sc.player.setPosition(300, 320); }
  }, still, mastered, up);
  await step(2, true); await step(2);
}
const mouse = async (x, y, button) => { await page.mouse.move(x, y); await step(1); await page.mouse.down({ button }); await step(2); await page.mouse.up({ button }); await step(2); };
/** Hurt them until `n` exhibits are out, then give the health back. */
const evidence = async (side, n) => { await sc((sc, k, side, n) => { const f = side === 'player' ? sc.npc : sc.player; for (let i = 0; i < n; i++) f.takeDamage(62); f.hp = f.maxHp; }, side, n); await step(20); };

if (PART === 'kit') {
  await start('justice', 'fire');
  await sc((sc, k) => { k.sides.player.will = 100; });
  await sc((sc) => sc.npc.takeDamage(30)); await step(2); check('evidence: a scratch is not enough', await sc((sc, k) => k.locker.items(sc.npc).length === 0));
  await sc((sc) => sc.npc.takeDamage(40)); await step(3); const e1 = await sc((sc, k) => k.locker.items(sc.npc).map((i) => i.kind)); check('evidence: enough hurt drops the first', e1.length === 1, e1); await shot('k-ev1');
  await evidence('player', 4); const w = await sc((sc, k) => ({ n: k.locker.items(sc.npc).map((i) => i.kind), me: sc.player.justiceIncomingMult, slow: sc.npc.justiceSlowMult, cd: sc.npc.justiceCooldownMult })); check('evidence: three, each its own weakness', w.n.length === 3 && w.me === 0.85 && w.slow === 0.86 && w.cd === 1.2, w); await shot('k-ev3');
  const speed = await sc((sc, k) => k.getNpcSpeedMult()); check('evidence: slows', speed === 0.86, speed);
  // Will Strike by the real buttons.
  await sc((sc, k) => { sc.player.setPosition(520, 320); sc.npc.setPosition(600, 320); k.sides.player.will = 100; }); await step(60);
  await mouse(600, 330, 'right'); const c = await sc((sc, k) => ({ on: k.sides.player.charged, will: k.sides.player.will })); check('will strike: right click loads it for 20', c.on && c.will < 82, c); await step(12); await shot('k-charged');
  const h0 = await sc((sc) => sc.npc.hp); await page.mouse.move(600, 330); await step(1); await page.mouse.down(); await step(5); await shot('k-thrust'); await page.mouse.up(); await step(10); await shot('k-blue');
  const b = await sc((sc, k) => ({ on: k.sides.player.charged, burning: k.burns.has(sc.npc), hurt: sc.npc.justiceIncomingMult })); const h1 = await sc((sc) => sc.npc.hp);
  check('will strike: spent, blue, and they are easier to hurt', !b.on && b.burning && Math.abs(b.hurt - 1.2) < 0.001 && h1 < h0, { ...b, dmg: h0 - h1 });
  await step(80); const h2 = await sc((sc) => sc.npc.hp); check('blue flame burns', h2 < h1 && h1 - h2 < 40, h1 - h2); await step(230); check('and goes out', await sc((sc, k) => !k.burns.has(sc.npc)));
  // Blind Justice.
  const at = await sc((sc, k) => { k.sides.player.will = 100; const d = k.locker.docketOf(sc.npc); return k.locker.place(d)[1]; });
  const cast = await sc((sc) => sc.player.getCooldownRatio('justice-stab')); await mouse(at.x, at.y, 'left');
  const bj = await sc((sc, k) => ({ blue: k.locker.items(sc.npc).map((i) => i.blue), will: k.sides.player.will, ready: sc.player.getCooldownRatio('justice-stab') })); check('blind justice: a click on it, 20 will, and no stab', bj.blue[1] && !bj.blue[0] && bj.will < 82 && bj.ready >= 1, { ...bj, cast }); await shot('k-bluebag');
  await sc((sc, k) => { k.sides.player.will = 5; }); await mouse(at.x - 25, at.y, 'left'); check('blind justice: not without the will', await sc((sc, k) => !k.locker.items(sc.npc)[0].blue));
}
if (PART === 'court') {
  await start('justice', 'fire');
  await page.keyboard.down('KeyQ'); await step(2); await page.keyboard.up('KeyQ'); check('no evidence, no court', await sc((sc, k) => !k.court.isOpen()));
  await evidence('player', 5); await sc((sc) => { sc.player.hp = 60; sc.player.ultCharge = 1e6; });
  await page.keyboard.down('KeyQ'); await step(2); await page.keyboard.up('KeyQ'); check('Q opens court', await sc((sc, k) => k.court.case?.phase === 'open' && k.court.case.items.length === 3)); await step(24); await shot('c-open'); await step(40);
  const x0 = await sc((sc) => sc.player.x); await page.keyboard.down('KeyD'); await step(15); await page.keyboard.up('KeyD'); check('nobody walks out', Math.abs(await sc((sc) => sc.player.x) - x0) < 2);
  await page.keyboard.down('Digit1'); await step(2); await page.keyboard.up('Digit1'); const L = await sc((sc, k) => k.court.layout().card(1, 3)); await mouse(L.x + 90, L.y + 60, 'left');
  check('1 and a click pick two', await sc((sc, k) => k.court.case.picked.size === 2)); await shot('c-choose');
  await sc((sc, k) => { const own = k.court.present.bind(k.court); k.court.present = () => { const r = Math.random; Math.random = () => 0.01; own(); Math.random = r; delete k.court.present; }; });
  const go = await sc((sc, k) => k.court.layout().go); await mouse(go.x + 60, go.y + 30, 'left'); check('PRESENT', await sc((sc, k) => k.court.case.phase === 'show')); await step(14); await shot('c-show'); await step(110); await shot('c-vote');
  await step(50); await shot('c-guilty'); await step(110);
  const s = await sc((sc, k) => ({ open: k.court.isOpen(), left: k.locker.items(sc.npc).length, chained: k.sentences.has(sc.npc), stun: sc.npc.earthStunnedUntil > sc.time.now, slow: sc.npc.justiceSlowMult, heal: sc.npc.justiceHealMult, armor: sc.npc.justiceIncomingMult, ult: sc.npc.justiceUltMult, me: sc.player.justiceIncomingMult, guard: sc.player.menuGuards?.size }));
  check('convicted: chained and nerfed all round, and two exhibits gone', !s.open && s.left === 1 && s.chained && s.stun && s.slow < 0.85 && s.heal < 0.6 && s.armor > 1.1 && s.ult < 0.7 && s.me < 0.85, s); await shot('c-chains');
  await step(520); const f = await sc((sc, k) => ({ on: k.sentences.has(sc.npc), heal: sc.npc.justiceHealMult })); check('the sentence ends', !f.on && f.heal === 1, f);
  // Acquitted.
  await evidence('player', 5); await sc((sc, k) => { sc.player.hp = 400; k.doJudgementDay('player'); k.court.go('choose'); k.court.toggle(0); Math.__r = Math.random; Math.random = () => 0.99; k.court.present(); Math.random = Math.__r; }); await step(120); await shot('c-not'); await step(120);
  check('one plain exhibit at full health: acquitted, and it is still spent', await sc((sc, k) => !k.sentences.has(sc.npc) && !k.court.isOpen() && k.locker.items(sc.npc).length === 2));
  // In the dock.
  await start('fire', 'justice'); await evidence('npc', 5); check('evidence on you', await sc((sc, k) => k.locker.items(sc.player).length === 3)); await shot('c-onyou');
  await sc((sc, k) => { sc.npc.hp = 40; k.doJudgementDay('npc'); }); await step(130); await shot('c-dock'); await step(420); check('the bot puts its own case', await sc((sc, k) => !k.court.isOpen() && k.locker.items(sc.player).length === 0 && k.sentences.has(sc.player))); await shot('c-convicted');
}
if (PART === 'air') {
  await start('justice', 'fire', { mastered: false }); await evidence('player', 5);
  await sc((sc, k) => { k.doFlight('player'); }); await step(30); await page.mouse.move(600, 320); await shot('a-fly');
  await sc((sc) => { sc.player.ultCharge = 1e6; }); const q = async () => { await page.keyboard.down('KeyQ'); await step(2); await page.keyboard.up('KeyQ'); await step(2); };
  await q(); const a = await sc((sc, k) => ({ on: k.isExecutioner('player'), dmg: k.boosted('player', 100), inc: sc.player.justiceIncomingMult })); check('Q: the angel, and no flight weakness', a.on && a.dmg === 110 && a.inc < 0.96, a); await step(10); await shot('a-turn'); await step(40); await shot('a-angel');
  await q(); await step(6); await shot('a-devour'); await q(); await q(); await q(); const b = await sc((sc, k) => ({ fed: k.sides.player.execFed, dmg: k.boosted('player', 100), left: k.locker.items(sc.npc).length, ms: k.sides.player.execUntil - sc.time.now, sp: k.getPlayerSpeedMult() })); check('Q again: three burned, and that is all', b.fed === 3 && b.left === 0 && b.dmg === 140 && b.ms > 12000 && b.sp > 1.6, b);
  await sc((sc, k) => { k.sides.player.will = 100; k.sides.player.charged = true; k.doSpearThrow(600, 320, 'player'); }); await step(12); await shot('a-spear'); await step(14); await shot('a-burst'); await step(40); await shot('a-blaze');
  const z = await sc((sc, k) => ({ n: k.blazes.length, burning: k.burns.has(sc.npc) })); check('a loaded spear leaves the floor burning', z.n === 1 && z.burning, z); await step(260); check('the puddle keeps them alight', await sc((sc, k) => k.burns.has(sc.npc)));
  await step(700); check('and it all ends', await sc((sc, k) => !k.isExecutioner('player') && !k.burns.size && !k.blazes.length));
}
if (PART === 'mastery') {
  await start('justice', 'fire'); await sc((sc, k) => { k.sides.player.will = 100; });
  const shift = async () => { await page.keyboard.down('c'); await step(2); await page.keyboard.up('c'); };
  await shot('m-rest'); await page.mouse.move(600, 320); await shift(); check('C: the aura, for 30', await sc((sc, k) => k.sides.player.auraUntil > sc.time.now && k.sides.player.will < 72));
  for (const key of ['KeyD', 'KeyS', 'KeyA', 'KeyW']) { await page.keyboard.down(key); await step(45); await page.keyboard.up(key); } await shot('m-aura'); const n = await sc((sc, k) => k.sides.player.auraSpears); check('running gathers spears', n > 12 && n <= 48, n);
  const h = await sc((sc) => sc.npc.hp); await step(75); await step(18); await shot('m-volley'); await step(150); const d = h - await sc((sc) => sc.npc.hp); check('and they go', d >= n && d < 130, d);
  await sc((sc, k) => { k.sides.player.testamentReadyAt = 0; k.sides.player.will = 100; k.doFlight('player'); sc.player.setPosition(300, 320); sc.npc.setPosition(430, 320); }); await step(4); await page.mouse.move(700, 320); await step(1);
  const x = await sc((sc) => sc.npc.x); await shift(); await step(8); await shot('m-wave'); await step(20); const c = await sc((sc, k) => ({ me: sc.player.x, foe: sc.npc.x, wave: !!k.sides.player.wave })); check('in the air: a dash that takes them along', c.me > 560 && c.foe > x + 120 && !c.wave, c);
  await sc((sc, k) => { k.sides.player.testamentReadyAt = 0; k.sides.player.will = 100; sc.player.setPosition(200, 320); sc.npc.setPosition(420, 320); k.ripWall({ owner: 'player', edge: 'left', x: 32, y: 320, until: 1e12 }, 'player'); k.walls[0].travelled = 330; }); await step(2); await shot('m-wall');
  const h3 = await sc((sc) => { sc.npc.hp = 400; return 400; }); await shift(); await step(14); await shot('m-shatter'); const w = await sc((sc, k) => ({ walls: k.walls.length, dmg: 400 - sc.npc.hp, stun: sc.npc.earthStunnedUntil > sc.time.now + 500 })); check('into a moving wall: it breaks on them', w.walls === 0 && w.dmg >= 45 && w.stun, w);
  await sc((sc, k) => { k.awardStyle('low-hp-kill'); k.awardStyle('one-hp-survive'); k.awardStyle('wall-pillar'); }); await step(4); await shot('m-style');
}
if (PART === 'bot') {
  await start('fire', 'justice', { still: false }); const n = { court: 0, exec: 0, fed: 0, blue: 0, charged: 0, aura: 0, wave: 0, ev: 0 };
  await sc((sc, k) => { sc.player.maxHp = sc.npc.maxHp = 400; }); const errs = [];
  for (let i = 0; i < 260; i++) { await step(20); const s = await sc((sc, k, i) => { const s = k.sides.npc; sc.player.hp = 380; sc.npc.hp = 180; if (i === 130) { s.execUntil = 0; s.form = 'ground'; } if (i >= 130) sc.player.setPosition(Math.min(880, sc.npc.x + 100), sc.npc.y); sc.npc.ultCharge = i % 65 < 30 ? 1e6 : 0; if (i % 6 === 0) sc.player.takeDamage(30); if (i < 130 && i % 40 === 0) sc.player.setPosition(i % 80 ? 120 : 800, i % 80 ? 500 : 150); return { court: +k.court.isOpen(), exec: +k.isExecutioner('npc'), fed: +(s.execFed > 0), blue: +k.locker.items(sc.player).some((x) => x.blue), charged: +s.charged, aura: +(s.auraUntil > sc.time.now), wave: +!!s.wave, ev: k.locker.items(sc.player).length }; }, i); for (const [k, v] of Object.entries(s)) n[k] += v; }
  check('the bot plays all of it', Object.values(n).every((v) => v > 0), n);
}
if (PART === 'net') {
  // The victim's machine: every relay, as the other side would send it.
  await start('fire', 'justice'); await sc((sc, k) => { const on = { value: true, configurable: true }; k.api = Object.create(k.api, { isOnline: on }); }); await step(2);
  await evidence('npc', 4); check('this side does not count for them', await sc((sc, k) => k.locker.items(sc.player).length === 0));
  await sc((sc, k) => { k.replayNet('jus-ev:120:0', 0, 0); k.replayNet('jus-wc:1', 0, 0); }); await step(3); const a = await sc((sc, k) => ({ ev: k.locker.encode(sc.player), c: k.sides.npc.charged, slow: sc.player.justiceSlowMult, foe: sc.npc.justiceIncomingMult })); check('docket and loaded spear arrive; the slow is left to the wire', a.ev === '120' && a.c && a.slow === 1 && a.foe < 1, a);
  await sc((sc, k) => { k.doJudgementDay('npc'); }); await step(300); check('it waits for their answer', await sc((sc, k) => k.court.case?.phase === 'choose')); await sc((sc, k) => k.replayNet('jus-ans:01:1:5:2', 0, 0)); await step(330); const b = await sc((sc, k) => ({ open: k.court.isOpen(), s: k.sentences.has(sc.player), ev: k.locker.encode(sc.player) })); check('and passes the sentence it was told', !b.open && b.s && b.ev === '000', b);
  await sc((sc, k) => { k.replayNet('jus-ev:111:3', 0, 0); k.doFlight('npc'); k.doSeraphim('npc'); k.replayNet('jus-dev:1:4', 0, 0); k.replayNet('jus-tst:5', 300, 320); }); await step(4); const d = await sc((sc, k) => ({ fed: k.sides.npc.execFed, ev: k.locker.encode(sc.player), wave: !!k.sides.npc.wave })); check('devour and Testament land', d.fed === 1 && d.ev === '101' && d.wave, d);
  await sc((sc, k) => { k.sentences.clear(); k.doJudgementDay('npc'); }); await step(900); check('no answer: nobody is left standing in court', await sc((sc, k) => !k.court.isOpen()));
  // The Justice's machine: what it says.
  await start('justice', 'fire'); await sc((sc, k) => { const v = (value) => ({ value, configurable: true }); window.__said = []; k.api = Object.create(k.api, { isOnline: v(true), broadcast: v((id) => window.__said.push(id)) }); }); await evidence('player', 5); await sc((sc, k) => { k.sides.player.will = 100; k.chargeStrike('player'); k.castTestament('player', 0, 0); k.doJudgementDay('player'); k.court.go('choose'); k.court.present(); }); await step(320); const said = await ev(() => window.__said); check('everything is relayed', ['jus-ev:111', 'jus-wc', 'jus-tst', 'jus-ans:012', 'jus-ev:000'].every((s) => said.some((x) => x.startsWith(s))), said);
}
if (PART === 'horde') {
  await start('justice', 'fire', { still: false, more: { mode: 'invasion', invasionDifficulty: 'normal' } }); for (let i = 0; i < 20 && await sc((sc) => sc.enemies.length) < 2; i++) await step(120);
  const n = await sc((sc, k) => { const e = sc.enemies.slice(0, 2); e.forEach((f, i) => { f.roomIndex = sc.invasionKit.mansion?.currentRoom ?? f.roomIndex; f.maxHp = f.hp = 3000; f.body.reset(500 + i * 40, 300); }); return e.length; }); await step(3); await sc((sc) => { for (const f of sc.enemies.slice(0, 2)) f.takeDamage(200, { source: sc.player }); }); await step(3);
  const h = await sc((sc, k) => { const f = sc.enemies[0]; return { ev: k.locker.items(f).length, out: f.justiceOutgoingMult, all: k.updateMults() ?? 0, slow: f.justiceSlowMult }; }); check('husks drop it too', n === 2 && h.ev >= 1, h); await shot('h-ev');
  await sc((sc, k) => k.doJudgementDay('player')); await step(60); check('and can be tried', await sc((sc, k) => k.court.isOpen())); await shot('h-court'); await sc((sc, k) => k.court.present()); await step(330); check('court closes', await sc((sc, k) => !k.court.isOpen()));
}
if (PART === 'look') {
  await start('justice', 'fire', { mastered: false, up: false }); await page.mouse.move(600, 330); await step(20); await shot('l-ground');
  await sc((sc, k) => k.doColiseum('player')); await step(40); await shot('l-coliseum'); await sc((sc, k) => { k.doSheerWill('player'); k.doPillar(600, 0, 'player'); }); await step(40); await shot('l-sheer');
  await sc((sc, k) => { k.doFlight('player'); k.doBind(900, 320, 'player'); }); await step(26); await shot('l-chain'); await sc((sc, k) => { k.doSpearThrow(800, 200, 'player'); }); await step(16); await shot('l-throw');
  await sc((sc, k) => { k.doDescend('player'); k.sides.player.axeUntil = sc.time.now + 5000; k.doStab(600, 320, 'player'); }); await step(5); await shot('l-axe');
}
if (PART === 'codex') {
  await ev(() => { for (const s of window.game.scene.getScenes(true)) window.game.scene.stop(s.sys.settings.key); window.game.scene.start('MenuScene'); }); await step(10);
  const sel = [['stab', { kind: 'ability', id: 'justice-stab' }, 60], ['court', { kind: 'ability', id: 'justice-judgement-day' }, 190], ['exec', { kind: 'ability', id: 'justice-seraphim' }, 200], ['evidence', { kind: 'passive', index: 0 }, 150], ['excelsius', { kind: 'mastery', id: 'combo-excelsius' }, 150], ['testament', { kind: 'mastery', id: 'testament' }, 110]];
  for (const [name, s, at] of sel) {
    const was = bad; await ev((s) => { const sc = window.game.scene.getScene('MenuScene'), p = sc.panels; p.infoTab = s.kind === 'mastery' ? 'mastery' : 'abilities'; p.elementInfoHuntForm = s.id === 'justice-seraphim' ? 1 : 0; p.infoSelected = s; p.showElementInfo('justice', sc.scale.width, sc.scale.height, sc.scale.width / 2); }, s);
    await step(at); await shot(`x-${name}`); await step(700); check(`codex: ${name}`, bad === was && await ev((s) => { const p = window.game.scene.getScene('MenuScene').panels; return !!p.infoPreview && p.infoSelected.kind === s.kind && p.infoSelected.id === s.id; }, s));
  }
}
console.log(bad ? `${PART}: ${bad} wrong` : `${PART}: all good`); await browser.close(); process.exit(bad ? 1 : 0);
