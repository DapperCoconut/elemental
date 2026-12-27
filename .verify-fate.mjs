// Headless test for Fate. Needs the dev server, and Chrome on :9222 or a local shell in CHROME.
//   node .verify-fate.mjs [part|all] [screenshot-dir]
// Parts: base, clover, upgrades, luck, form, cards, keys, bot, net. They share nothing, so run them side by side.
import puppeteer from 'puppeteer-core';
const URL = process.env.URL ?? 'http://localhost:5173';
const PART = process.argv[2] ?? 'all';
const SHOTS = process.argv[3] ?? null;
const defaultViewport = { width: 1280, height: 800 };
const browser = process.env.CHROME
  ? await puppeteer.launch({ executablePath: process.env.CHROME, defaultViewport, args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'] })
  : await puppeteer.connect({ browserURL: 'http://127.0.0.1:9222', defaultViewport });
const page = await browser.newPage();
const errors = [];
page.on('pageerror', (e) => { errors.push(e.message); console.log('PAGE EXC', e.message, '\n', (e.stack || '').split('\n').slice(0, 8).join('\n')); });
page.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) { errors.push(m.text()); console.log('CONSOLE', m.text().slice(0, 300)); } });
const client = await page.target().createCDPSession();
await client.send('Emulation.setFocusEmulationEnabled', { enabled: true });
try { await client.send('Page.setWebLifecycleState', { state: 'active' }); } catch {}
await page.bringToFront();
await page.goto(URL, { waitUntil: 'load', timeout: 60000 });
await page.waitForFunction(() => window.game && window.game.loop.frame > 5, { timeout: 60000 });
await new Promise((r) => setTimeout(r, 1500));
const ev = (fn, ...a) => page.evaluate(fn, ...a);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
const check = (name, ok, detail = '') => { results.push({ name, ok }); console.log(ok ? '  ✓' : '  ✗', name, detail); };
async function startMatch(P, N, D = 0) {
  await ev((P, N, D) => {
    if (window.__realNow) Date.now = window.__realNow;
    for (const s of window.game.scene.getScenes(true)) window.game.scene.stop(s.sys.settings.key);
    window.game.scene.start('ArenaScene', { elementId: P, enemyElementId: N, difficulty: D });
  }, P, N, D);
  await sleep(1500);
  // Stuns run on Date.now(), so it follows the stepped clock rather than the (much shorter) real one.
  await ev(() => {
    window.game.loop.sleep();
    window.__t = performance.now();
    window.__realNow ??= Date.now;
    const at = window.__realNow.call(Date), t0 = window.__t;
    Date.now = () => at + (window.__t - t0);
  });
}
// The sim steps in full; only screenshots draw, since a software GL frame costs far more than the sim does.
const step = (n, draw = false) => ev((n, draw) => {
  const scenes = window.game.scene;
  if (!draw) scenes.render = () => {};
  try { for (let i = 0; i < n; i++) { window.__t += 16; window.game.loop.step(window.__t); } } finally { delete scenes.render; }
}, n, draw);
const sc = (fn, ...a) => ev((src, ...a) => { const sc = window.game.scene.getScene('ArenaScene'); return (new Function('sc', ...a.map((_, i) => 'a' + i), 'return (' + src + ')(sc,' + a.map((_, i) => 'a' + i).join(',') + ')'))(sc, ...a); }, fn.toString(), ...a);
const shot = async (name) => { if (SHOTS) { await step(1, true); await page.screenshot({ path: `${SHOTS}/${name}.png` }); } };
const still = () => sc((sc) => {
  sc.npc.doAI = () => { sc.npc.body.setVelocity(0, 0); return null; };
  sc.npc.speed = 0; sc.npc.maxHp = 5000; sc.npc.hp = 5000;
  sc.npc.setPosition(560, 320); sc.player.setPosition(300, 320);
  sc.__input = sc.fateKit.handleInput.bind(sc.fateKit); sc.fateKit.handleInput = () => {};
});

/** A fresh match with these upgrades on, and mastery: Fateweaver on SHIFT. */
const begin = async (ups = [], { mastery = false } = {}) => {
  await startMatch('fate', 'fire');
  await sc((sc, ups, mastery) => {
    sc.hasUpgradeFor = (id, slot) => ups.includes(slot);
    sc.fateMasteryOn = mastery;
    const api = sc.fateKit.arena;
    Object.defineProperty(api, 'hasUpgrade', { value: (s) => ups.includes(s), configurable: true });
    Object.defineProperty(api, 'masteryBindFor', { value: (s) => (mastery && s === 'shift' ? 'fateweaver' : null), configurable: true });
    sc.fateKit.reset();
  }, ups, mastery);
  await step(4); await still(); await aim(560, 320); await step(2);
};
const aim = (x, y) => sc((sc, x, y) => { sc.fateKit.lastMouseX = x; sc.fateKit.lastMouseY = y; }, x, y);
const K = (fn, ...a) => sc(fn, ...a);
const hp = () => sc((sc) => sc.npc.hp);
const near = (d) => sc((sc, d) => { sc.npc.setPosition(sc.player.x + d, sc.player.y); }, d);
const SECOND = 63;

const PARTS = {
  async base() {
    await begin();
    check('five abilities', (await K((sc) => sc.player.element.abilities.map((a) => a.id).join())) === 'fate-card-throw,fate-side-shuffle,fate-dice-of-doom,fate-clover-cleave,fate-all-in');
    const kinds = await K((sc) => { const s = {}; for (let i = 0; i < 4000; i++) { const t = sc.fateKit.drawCardFor('player').type; s[t] = (s[t] ?? 0) + 1; } return s; });
    check('all 17 cards draw, Emperor rare', Object.keys(kinds).length === 17 && kinds.emperor < 60 && kinds.striker > 150, kinds.emperor);
    // Every card can be thrown without a crash, plain and with every modifier.
    for (const t of Object.keys(kinds)) {
      await K((sc, t) => { const c = sc.fateKit.drawCardFor('player'); c.type = t; c.mods = ['twin', 'sharp', 'slicing', 'blessed', 'drawing']; sc.fateKit.playerHand = [c]; sc.fateKit.playerSelected = 0; sc.fateKit.doThrowCard(560, 320, 'player'); }, t);
      await step(6);
    }
    await step(200);
    check('every card thrown with five modifiers', errors.length === 0);
    await shot('fate-base');
  },
  async clover() {
    await begin();
    await near(58);
    const h0 = await hp();
    await K((sc) => sc.fateKit.castClover('player', 'bad'));
    await step(40); await shot('fate-clover-bad'); await step(200);
    check('leaves hit, and 25 damage passes it on', h0 - await hp() >= 25 && await K((sc) => sc.fateKit.clovers.player?.passedTo === sc.npc), h0 - await hp());
    await step(90);
    const s = await K((sc) => ({ n: sc.npc.fateIncomingMult, p: sc.player.fateIncomingMult, cd: sc.npc.fateCooldownMult, sp: sc.fateKit.speedMult('npc'), mine: sc.fateKit.speedMult('player') }));
    check('the red clover weakens them, not us', s.n === 1.3 && s.cd === 1.3 && s.sp === 0.75 && s.mine === 1 && s.p === 0.75, JSON.stringify(s));
    await shot('fate-clover-landed');
    await begin();
    await near(500);
    await K((sc) => sc.fateKit.castClover('player', 'good')); await step(330);
    const g = await K((sc) => ({ take: sc.player.fateIncomingMult, sp: sc.playerSpeedMult, deal: sc.fateKit.dmgMultFor('player', sc.time.now), cd: sc.player.fateCooldownMult }));
    check('a green one kept is ours, speed included', g.take === 0.75 && Math.abs(g.sp - 1.3) < 0.01 && Math.abs(g.deal - 1.3) < 0.01 && g.cd === 0.75, JSON.stringify(g));
    await step(SECOND * 9);
    check('and it ends', await K((sc) => sc.player.fateIncomingMult === 1 && sc.playerSpeedMult === 1));
  },
  async upgrades() {
    await begin(['click', 'e', 'r', 'f', 'q']);
    check('deck picker is up, hand held back', await K((sc) => !!sc.fateKit.picker && sc.fateKit.playerHand.length === 0 && !!sc.fateKit.arena.player));
    await step(30); await shot('fate-decks');
    await K((sc) => sc.fateKit.picker.onPick(0)); await step(3);
    const types = await K((sc) => { const s = new Set(); for (let i = 0; i < 500; i++) s.add(sc.fateKit.drawCardFor('player').type); return [...s].sort().join(); });
    check('draws only from that deck', types === 'burst,coin,laser,phase,striker', types);
    const h0 = await hp();
    await K((sc) => sc.fateKit.doSideShuffle('player', 560, 320)); await step(170); await shot('fate-cutters'); await step(150);
    check('expired decoys cut them', h0 - await hp() >= 18, h0 - await hp());
    await K((sc) => { sc.rKey.isDown = true; sc.fateKit.doDice('player'); });
    for (let i = 0; i < 130; i++) { await K((sc) => { sc.fateKit.loadDie(sc.time.now); }); await step(1); if (i === 90) await shot('fate-loaded-die'); }
    const face = await K((sc) => { const f = sc.fateKit.playerDie.face; sc.rKey.isDown = false; sc.fateKit.loadDie(sc.time.now); return [f, sc.fateKit.heldFace('player')]; });
    check('held 1.9s: the die reads 4, and is usable', face.join() === '4,4', face);
    const jack = await K((sc) => { const n = { good: 0, bad: 0, jackpot: 0 }; for (let i = 0; i < 4000; i++) { sc.fateKit.doClover('player'); n[sc.fateKit.clovers.player.kind]++; } sc.fateKit.clovers.player = null; return n; });
    check('50 / 40 / 10', Math.abs(jack.good - 2000) < 160 && Math.abs(jack.bad - 1600) < 160 && Math.abs(jack.jackpot - 400) < 90, JSON.stringify(jack));
    await K((sc) => { sc.fateKit.playerDie = null; sc.fateKit.playerMods = []; sc.player.setPosition(300, 320); sc.npc.setPosition(sc.player.x + 100, sc.player.y); sc.fateKit.playerHand.forEach((c) => { c.type = 'burst'; c.uses = 3; c.mods = []; c.enchanted = false; }); sc.fateKit.stars?.clear?.(); sc.fateKit.doAllIn('player', [...sc.fateKit.playerHand]); sc.qKey.isDown = true; });
    const w = await K((sc) => [sc.fateKit.playerAllIn.wager, sc.fateKit.playerAllIn.radius]);
    const q0 = await hp();
    for (let i = 0; i < 200; i++) { await K((sc) => { sc.qKey.isDown = true; sc.fateKit.lastMouseX = 560; sc.fateKit.lastMouseY = 320; sc.npc.setPosition(sc.player.x + 100, sc.player.y); }); await step(1); if (i === 120) await shot('fate-never-quit'); }
    const dq = q0 - await hp();
    check('held the whole way: about 2.2x', dq >= w[0] * 2 && dq <= w[0] * 2.4, [w, dq]);
  },
  async luck() {
    await begin([], { mastery: true });
    await K((sc) => { const k = sc.fateKit; k.luck.player.luck = 0; k.doDice('player'); });
    const l = await K((sc) => [sc.fateKit.playerDie.face, sc.fateKit.luck.player.luck]);
    check('a low roll is luck', l[1] === ([14, 9, 5][l[0] - 1] ?? 0), l);
    await K((sc) => { const L = sc.fateKit.luck.player; L.luck = 100; L.pouring = true; }); await step(100); await shot('fate-luck-pour'); await step(120);
    check('a whole bar pours in 3s', await K((sc) => sc.fateKit.luck.player.stake === 1 && sc.fateKit.luck.player.luck < 1));
    await K((sc) => sc.fateKit.doDice('player')); await step(40);
    check('two sixes', await K((sc) => sc.fateKit.playerDie.face === 6 && sc.fateKit.playerDie.pair === true)); await shot('fate-two-sixes');
    await K((sc) => sc.fateKit.launchDie('player', 560, 320));
    check('throwing one leaves the other', await K((sc) => sc.fateKit.playerDie?.face === 6 && !sc.fateKit.playerDie.pair));
    const m = await K((sc) => { const k = sc.fateKit; k.luck.player.stake = 1; const c = k.playerHand[0]; c.mods = []; k.playerSelected = 0; k.doThrowCard(560, 320, 'player'); return c.mods.length; });
    check('three modifiers', m === 3, m);
    check('a sure jackpot', await K((sc) => { const k = sc.fateKit; k.luck.player.stake = 1; k.doClover('player'); return k.clovers.player.kind; }) === 'jackpot');
    check('60% never red', await K((sc) => { const k = sc.fateKit; for (let i = 0; i < 500; i++) { k.luck.player.stake = 0.6; k.doClover('player'); if (k.clovers.player.kind === 'bad') return false; } return true; }));
    await step(20); await shot('fate-modded');
  },
  async form() {
    await begin(['click', 'e', 'r', 'f', 'q'], { mastery: true });
    await K((sc) => sc.fateKit.picker?.onPick(4)); await step(2);
    await K((sc) => sc.fateKit.weaver.enter('player')); await step(25);
    check('starter decks', await K((sc) => !!sc.fateKit.weaver.picker)); await shot('fate-weaver-starters');
    await K((sc) => sc.fateKit.weaver.picker.onPick(1)); await step(20);
    check('three cards dealt', await K((sc) => { const s = sc.fateKit.weaver.peek('player'); return s.hand.length === 3 && s.deck.length === 3; }));
    await shot('fate-weaver');
    await K((sc) => sc.fateKit.weaver.doDraw('player', 560, 320)); await step(15); await shot('fate-weaver-draw');
    await K((sc) => { sc.fateKit.weaver.pick(0); sc.fateKit.weaver.pick(1); });
    check('two picks: deck of five, 15 karma', await K((sc) => { const s = sc.fateKit.weaver.peek('player'); return s.deck.length === 5 && s.hand.length === 5 && s.karma === 15; }));
    for (let i = 0; i < 3; i++) { await K((sc) => sc.fateKit.weaver.doModify('player')); await step(20); if (i === 1) await shot('fate-weaver-mod'); await step(30); }
    check('three modifiers on one card, then no more', await K((sc) => { const w = sc.fateKit.weaver, s = w.peek('player'); return s.hand[s.sel].mods.length === 3 && !w.canModify('player') && Math.round(s.karma) === 64; }), await K((sc) => sc.fateKit.weaver.peek('player').karma));
    const before = await K((sc) => sc.fateKit.weaver.peek('player').hand.length);
    await K((sc) => sc.fateKit.weaver.doReroll('player')); await step(25); await shot('fate-weaver-reroll');
    check('reroll redraws', await K((sc) => sc.fateKit.weaver.peek('player').hand.length) >= before, before);
    await K((sc) => { sc.fateKit.weaver.peek('player').karma = 95; }); await step(50);
    for (let i = 0; i < 200 && !await K((sc) => !!sc.fateKit.weaver.peek('player').bolt); i++) await step(2);
    await step(25); await shot('fate-weaver-bolt'); const p0 = await K((sc) => sc.player.hp); await step(30);
    check('lightning hits where you stood', await K((sc) => sc.player.hp) === p0 - 10, p0 - await K((sc) => sc.player.hp));
    await K((sc) => sc.fateKit.weaver.openPurge()); await step(3); await K((sc) => { const w = sc.fateKit.weaver; for (const c of w.peek('player').deck) w.markPurge(c); }); await step(3); await shot('fate-weaver-purge');
    const h0 = await hp(); const k0 = await K((sc) => sc.fateKit.weaver.peek('player').karma);
    await near(80); await K((sc) => { sc.fateKit.weaver.payForPurge = () => true; sc.fateKit.weaver.confirmPurge(); }); await step(30); await shot('fate-weaver-purged');
    const a = await K((sc) => { const s = sc.fateKit.weaver.peek('player'); return [s.deck.length, s.karma]; });
    check('one card has to stay, karma drains, the field hits', a[0] === 1 && a[1] < k0 - 60 && h0 - await hp() >= 34, [a, k0, h0 - await hp()]);
    await K((sc) => sc.fateKit.weaver.leave('player')); await step(5);
    check('hood off: playing cards back, on a clock', await K((sc) => !sc.fateKit.weaver.isActive('player') && !sc.fateKit.weaver.canEnter('player') && sc.fateKit.barSlots[0].card.visible));
  },
  async cards() {
    await begin([], { mastery: true });
    await K((sc) => sc.fateKit.weaver.enter('player')); await step(5);
    const play = (t, plague = false, kings = 0) => K((sc, t, plague, kings) => sc.fateKit.weaver.playCard('player', t, [], plague, kings, false, 560, 320), t, plague, kings);
    const run = async (t, d, frames, snap, ...a) => { await K((sc) => { sc.player.setPosition(300, 320); sc.npc.hp = 5000; sc.npc.burningUntil = 0; sc.fateKit.playerMods = []; }); await near(d); const h = await hp(); await play(t, ...a); await step(snap); await shot(`fate-card-${t}${a[0] ? '-plague' : ''}`); await step(frames - snap); return h - await hp(); };
    const out = {};
    out.fool = await run('fool', 220, 320, 60); check('fool: three thrown for 14', out.fool === 42, out.fool);
    out.king = await run('king', 220, 90, 22); check('king: 3 x 13', out.king === 39, out.king);
    out.stick = await run('stick', 90, 30, 6); check('stick 24', out.stick === 24, out.stick);
    out.queen = await run('queen', 220, 90, 14, false, 2); check('queen with two kings 42', out.queen === 42, out.queen);
    out.traitor = await run('traitor', 200, 140, 40); check('traitor about 50', out.traitor >= 40 && out.traitor <= 55, out.traitor);
    out.demon = await run('demon', 200, 260, 60); check('demon 10 + 8 x 4', out.demon === 42, out.demon);
    out.exec = await run('executioner', 200, 40, 14); check('executioner lands after its dash', out.exec >= 20 && out.exec <= 22, out.exec);
    out.flame = await run('flame', 120, 130, 60); check('flame about 40 plus burn', out.flame >= 34 && out.flame <= 75, out.flame);
    out.reaper = await run('reaper', 200, 400, 38); check('reaper 16 + 15 poison', out.reaper >= 28 && out.reaper <= 34, out.reaper);
    check('and leaves the next attack plagued', await K((sc) => sc.fateKit.weaver.peek('player').plagueNext));
    out.flameP = await run('flame', 120, 200, 60, true); check('a plagued flame is stronger', out.flameP > out.flame, out.flameP);
    const m = await K((sc) => { sc.fateKit.playerMods = []; sc.player.hp = 100; sc.fateKit.weaver.playCard('player', 'martyr', [], false, 0, false, 560, 320); return [sc.player.hp, sc.fateKit.dmgMultFor('player', sc.time.now)]; });
    check('martyr: 12 health for +35%', m[0] === 88 && Math.abs(m[1] - 1.35) < 0.01, m); await step(10); await shot('fate-card-martyr');
    const g = await K((sc) => { const h = sc.player.hp; sc.fateKit.weaver.playCard('player', 'angel', [], false, 0, false, 560, 320); return sc.player.hp - h; });
    check('angel heals 22', g === 22, g); await step(12); await shot('fate-card-angel');
    // The combo: struck balls go faster and stay up longer.
    const f = await K((sc) => { const w = sc.fateKit.weaver; w.playCard('player', 'fool', [], false, 0, false, 560, 320); const a = w.peek('player').balls[0].launchAt; w.playCard('player', 'stick', [], false, 0, false, 560, 320); const b = w.peek('player').balls[0]; return b.fast && b.launchAt - a; });
    check('the stick keeps the balls up 4s longer', f === 4000, f); await step(20); await shot('fate-card-fool-stick');
    const t = await K((sc) => { const w = sc.fateKit.weaver, s = w.peek('player'); s.hand = [w.make('king'), w.make('traitor')]; s.deck = [...s.hand]; s.sel = 0; w.useCard('player', 560, 320); return s.hand.length; });
    await step(40); check('a king sets off the traitor', t === 1 && await K((sc) => sc.fateKit.weaver.peek('player').discard.length) >= 1);
  },
  async keys() {
    // Through the real keyboard and the real cooldowns.
    await begin(['click', 'e', 'r', 'f', 'q'], { mastery: true });
    await K((sc) => { sc.fateKit.handleInput = sc.__input; }); await K((sc) => sc.fateKit.picker?.onPick(4)); await step(3);
    const tap = async (k, frames = 2) => { await page.keyboard.down(k); await step(frames); await page.keyboard.up(k); await step(2); };
    await tap('Shift'); check('SHIFT puts the hood up', await K((sc) => sc.fateKit.weaver.isActive('player')));
    await K((sc) => sc.fateKit.weaver.picker?.onPick(0)); await step(5);
    check('the tray is renamed', await K((sc) => sc.abilityBars.filter((b) => ['fate-card-throw', 'fate-side-shuffle', 'fate-dice-of-doom', 'fate-clover-cleave', 'fate-all-in'].includes(b.abilityId)).map((b) => b.lbl.text.split('  ')[1]).join()), await K((sc) => sc.abilityBars.map((b) => b.abilityId + ':' + b.lbl?.text).join(' | ')));
    await tap('e'); check('E opens the draw', await K((sc) => sc.fateKit.weaver.choosing));
    await tap('2'); await tap('e'); check('2 then E takes one card', await K((sc) => !sc.fateKit.weaver.choosing && sc.fateKit.weaver.deckSize('player') === 4));
    await tap('r'); await step(45); check('R writes a modifier', await K((sc) => sc.fateKit.weaver.peek('player').deck.some((c) => c.mods.length === 1)));
    await tap('f'); check('a tap of F rerolls', await K((sc) => !!sc.fateKit.weaver.peek('player').swirl && sc.fateKit.weaver.isActive('player')));
    await K((sc) => { sc.player.ultCharge = 99999; }); await tap('q'); check('Q opens the purge', await K((sc) => sc.fateKit.weaver.purging));
    await K((sc) => { const w = sc.fateKit.weaver; w.markPurge(w.peek('player').deck[0]); }); await tap('q'); check('Q again burns it', await K((sc) => !sc.fateKit.weaver.purging && sc.fateKit.weaver.deckSize('player') === 3));
    await K((sc) => { for (const c of sc.fateKit.weaver.peek('player').deck) { c.mods = []; c.uses = 1; } });
    const c0 = await K((sc) => sc.fateKit.weaver.peek('player').hand.length); await page.mouse.move(900, 500); await page.mouse.down(); await step(3); await page.mouse.up(); await step(2);
    check('click plays a card', await K((sc) => sc.fateKit.weaver.peek('player').hand.length) < c0 + 1 && await K((sc) => sc.fateKit.weaver.peek('player').discard.length + sc.fateKit.weaver.peek('player').draw.length) > 0);
    await tap('Shift');
    check('SHIFT again takes it off', await K((sc) => !sc.fateKit.weaver.isActive('player')));
    await step(SECOND * 8); await tap('r', 60); check('base R loads the die', await K((sc) => sc.fateKit.playerDie?.face >= 1));
  },
  async bot() {
    await startMatch('fire', 'fate', 5);
    await sc((sc) => {
      sc.npcUpgrades = ['click', 'e', 'r', 'f', 'q']; sc.npcMasteryOn = true; sc.npcMasteryBinds = { shift: 'fateweaver' };
      sc.fateKit.reset(); sc.player.maxHp = 1e6; sc.player.hp = 1e6; sc.npc.maxHp = 1e5; sc.npc.hp = 1e5; sc.__casts = {}; sc.__cards = {};
      const cast = sc.npc.castAbility.bind(sc.npc); sc.npc.castAbility = (id, c) => { const ok = cast(id, c); if (ok) { const k = (sc.fateKit.weaver.isActive('npc') ? 'form:' : '') + id; sc.__casts[k] = (sc.__casts[k] ?? 0) + 1; } return ok; };
      const w = sc.fateKit.weaver, play = w.playCard.bind(w); w.playCard = (o, t, ...a) => { sc.__cards[t] = (sc.__cards[t] ?? 0) + 1; play(o, t, ...a); };
    });
    for (let i = 0; i < 12; i++) { await step(320); if (i === 5) await shot('fate-bot-form'); }
    const r = await sc((sc) => ({ casts: sc.__casts, cards: sc.__cards, dealt: 1e6 - sc.player.hp, deck: sc.fateKit.weaver.deckSize('npc'), karma: sc.fateKit.weaver.karma('npc') }));
    console.log('   ', JSON.stringify(r));
    check('the bot plays the base kit, then the form', r.casts['fate-clover-cleave'] >= 1 && r.casts['fate-card-throw'] >= 3 && r.casts['form:fate-card-throw'] >= 6);
    check('and drafts, modifies and purges', r.casts['form:fate-side-shuffle'] >= 2 && r.casts['form:fate-dice-of-doom'] >= 1 && r.deck > 2);
    check('with a mix of cards', Object.keys(r.cards).length >= 4 && r.dealt > 100);
  },
  async net() {
    // Our half: what goes out.
    await begin(['f'], { mastery: true });
    await K((sc) => { sc.__sent = []; const api = sc.fateKit.arena; Object.defineProperty(api, 'isOnline', { get: () => true, configurable: true }); Object.defineProperty(api, 'broadcast', { value: (id) => sc.__sent.push(id), configurable: true }); });
    await K((sc) => { const k = sc.fateKit; k.doThrowCard(560, 320, 'player'); k.doDice('player'); k.doClover('player'); k.weaver.enter('player'); k.weaver.useCard('player', 560, 320); k.weaver.leave('player'); });
    const sent = await K((sc) => sc.__sent.map((s) => s.split('.')[0]).join());
    check('card, die, clover, form and tarot are relayed', ['fte-c', 'fte-d', 'fte-f', 'fte-form', 'fte-w'].every((k) => sent.split(',').includes(k)), sent);
    // Their half: played out on ours as the npc.
    await startMatch('fire', 'fate'); await step(5);
    await K((sc) => { sc.npc.doAI = () => null; const api = sc.fateKit.arena; Object.defineProperty(api, 'isOnline', { get: () => true, configurable: true }); sc.npc.setPosition(560, 320); sc.player.setPosition(500, 320); sc.player.maxHp = 5000; sc.player.hp = 5000; });
    const tell = (id) => K((sc, id) => sc.fateKit.replayNet(id, sc.player.x, sc.player.y), id);
    await tell('fte-c.burst.1.02'); await tell('fte-d.6.1'); await step(40);
    check('their die is theirs', await K((sc) => sc.fateKit.npcDie.face === 6 && !!sc.fateKit.npcDie.pair)); await tell('fte-dl.6'); await tell('fte-du'); await step(3);
    check('spent twice, gone', await K((sc) => sc.fateKit.npcDie === null));
    await tell('fte-f.1'); await step(30); await tell('fte-ft.1.1.8000'); await step(2);
    check('their red clover lands on us', await K((sc) => sc.fateKit.speedMult('player') === 0.75 && sc.fateKit.cloverMarks.has(sc.player)));
    await tell('fte-form.1'); await tell('fte-k.60'); await tell('fte-w.reaper.0.0.0'); await tell('fte-m.2'); await step(60); await tell('fte-w.queen..1.2'); await tell('fte-b.1.1'); await tell('fte-q.3.1'); await step(120);
    check('their form plays out', await K((sc) => sc.fateKit.weaver.isActive('npc') && sc.npc.fateCurseCrit > 0.2)); await tell('fte-form.0'); await step(5);
    check('and ends', await K((sc) => !sc.fateKit.weaver.isActive('npc') && sc.npc.fateCurseCrit === 0), await K((sc) => [sc.fateKit.weaver.isActive('npc'), sc.npc.fateCurseCrit, sc.player.hp, sc.npc.hp, sc.matchOver, sc.scene.isActive()]));
    // A co-op ally's replayed half has nobody to hit.
    check('an ally cannot hit us', await K((sc) => { sc.player.allyDamageBlocked = true; const n = sc.fateKit.opponentsOf('npc').length; sc.player.allyDamageBlocked = false; return n; }) === 0);
  },
};

for (const [name, run] of Object.entries(PARTS)) {
  if (PART !== 'all' && PART !== name) continue;
  console.log(`\n[${name}]`);
  await run();
}
console.log(`\n${results.filter((r) => r.ok).length}/${results.length} passed, ${errors.length} page error(s)`);
await page.close();
if (process.env.CHROME) await browser.close(); else await browser.disconnect();
process.exit(results.every((r) => r.ok) && errors.length === 0 ? 0 : 1);
