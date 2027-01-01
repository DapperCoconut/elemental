// Headless test for Emotion's five upgrades. Needs the dev server, and Chrome on :9222 or a local shell in CHROME.
//   node .verify-emotion.mjs <base|special|levy|despair|loyal|muster|bot|net|codex|shots|refund>   — parts share nothing: run them side by side.
import puppeteer from 'puppeteer-core';
const URL = process.env.URL ?? 'http://localhost:5173';
const part = process.argv[2] ?? 'base';
const defaultViewport = { width: 1280, height: 800 };
const browser = process.env.CHROME
  ? await puppeteer.launch({ executablePath: process.env.CHROME, defaultViewport, args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'] })
  : await puppeteer.connect({ browserURL: 'http://127.0.0.1:9222', defaultViewport });
const page = await browser.newPage();
const errors = [];
page.on('pageerror', (e) => { errors.push(e.message); console.log('PAGE EXC', e.message, (e.stack || '').split('\n').slice(1, 5).join(' | ')); });
await page.goto(URL, { waitUntil: 'load', timeout: 60000 });
await page.waitForFunction(() => window.game && window.game.loop.frame > 5, { timeout: 60000 });
await new Promise((r) => setTimeout(r, 800));
let failed = 0;
const check = (name, ok, detail = '') => { if (!ok) failed++; console.log(ok ? '  ✓' : '  ✗', name, detail); };


/** Start a fight and take the clock over. `up`: the player's upgrades; `npcUp`: the bot's. */
async function match(P, N, { up = [], npcUp = [], difficulty = 0, ai = false } = {}) {
  await page.evaluate((P, N, difficulty) => {
    if (window.__realNow) Date.now = window.__realNow;
    for (const s of window.game.scene.getScenes(true)) window.game.scene.stop(s.sys.settings.key);
    window.game.loop.wake();
    window.game.scene.start('ArenaScene', { elementId: P, enemyElementId: N, difficulty });
  }, P, N, difficulty);
  await page.waitForFunction(() => { const s = window.game.scene.getScene('ArenaScene'); return s?.sys.isActive() && s.player?.active && s.emotionKit; }, { timeout: 60000 });
  await new Promise((r) => setTimeout(r, 300));
  await page.evaluate((o) => {
    window.game.loop.sleep();
    window.__t = performance.now();
    window.__realNow ??= Date.now;
    const at = window.__realNow.call(Date), t0 = window.__t;
    Date.now = () => at + (window.__t - t0);
    const sc = window.sc = window.game.scene.getScene('ArenaScene');
    window.K = sc.emotionKit; window.S = K.sides.player; window.N = K.sides.npc;
    window.step = (n) => { window.game.scene.render = () => { window.game.scene.isProcessing = false; }; for (let i = 0; i < n; i++) { window.__t += 16; window.game.loop.step(window.__t); } delete window.game.scene.render; };
    window.put = (f, x, y) => { f.body.reset(x, y); };
    window.lost = (f, fn) => { const h = f.hp; fn(); return h - f.hp; };
    window.dist = () => Math.hypot(sc.player.x - sc.npc.x, sc.player.y - sc.npc.y);
    sc.activeUpgrades = o.up; sc.npcUpgrades = o.npcUp;
    if (!o.ai) sc.npc.doAI = () => { sc.npc.body?.setVelocity(0, 0); return null; };
    sc.npc.maxHp = sc.npc.hp = 9000; sc.player.maxHp = sc.player.hp = 9000;
    window.ptr = sc.input.activePointer; ptr.updateWorldPoint = () => {};
    window.aim = (x, y) => { ptr.worldX = x; ptr.worldY = y; };
    // One real press of a mouse button, through the arena's own input path.
    window.press = (bit) => { ptr.buttons = bit; ptr.isDown = true; step(1); ptr.buttons = 0; ptr.isDown = false; step(1); };
    window.hit = (k) => { sc[k].isDown = true; sc[k]._justDown = true; step(1); sc[k].isDown = false; sc[k]._justDown = false; };
    // `n` soldiers of a kind, up and ready; the bout stands still in the open.
    window.troop = (o, kind, x, y) => { const t = K.spawn(o, kind, x, y); t.bornAt -= 1000; t.nextAtkAt = 0; return t; };
    window.clear = () => { for (const o of ['player', 'npc']) { K.clearTroops(o); K.sides[o].fallen = []; } K.arrows = []; K.axes = []; K.meteors = []; };
    window.hold = (tr) => { aim(tr.x, tr.y - 4); ptr.buttons = 1; ptr.isDown = true; step(1); };
    window.order = (x, y) => { aim(x, y); ptr.buttons = 3; step(1); ptr.buttons = 1; step(1); };
    window.letGo = () => { ptr.buttons = 0; ptr.isDown = false; step(1); };
    if (!o.ai) clear(); // the bot may have got a cast off before the clock was taken
    put(sc.player, 200, 300); put(sc.npc, 700, 300);
    aim(600, 400); step(5);
  }, { up, npcUp, ai });
}
const ev = (fn, ...a) => page.evaluate(fn, ...a);
const J = JSON.stringify;
const ALL = ['click', 'e', 'r', 'f', 'q'];

const parts = {
  async base() {
    await match('conquest', 'fire');
    let r = await ev(() => { hit('eKey'); step(70); return S.troops.map((t) => t.kind).join(); });
    check('no upgrade: three knights', r === 'knight,knight,knight', r);
    r = await ev(() => { hold(S.troops[0]); order(700, 300); const w = S.troops.some((t) => t.whirlUntil); letGo(); return w; });
    check('no upgrade: right click does nothing', !r);
    r = await ev(() => { clear(); const k = troop('player', 'knight', 300, 300); k.ecstaticUntil = sc.time.now + 4000; k.body.takeDamage(500); step(2); return [S.troops.length, S.fallen.length]; });
    check('no upgrade: the dead stay dead', J(r) === '[0,0]', J(r));
    r = await ev(() => { hit('qKey'); sc.player.creditUltDamage?.(999); if (!S.stance) K.doNationalism('player'); step(40); const roll = !!K.roll; K.slam('player'); step(400); return { roll, n: S.troops.map((t) => t.kind).join() }; });
    check('no upgrade: no cards, the usual six', !r.roll && r.n === 'knight,knight,knight,archer,archer,barbarian', J(r));
  },
  async special() {
    await match('conquest', 'fire', { up: ['click'] });
    const run = (kind, gap, frames) => ev((kind, gap, frames) => {
      clear(); put(sc.npc, 600, 300); const t = troop('player', kind, 600 - gap, 300); t.nextAtkAt = 1e12; step(1);
      const d = lost(sc.npc, () => { hold(t); order(600, 300); letGo(); t.postX = t.x; t.postY = t.y; step(frames); });
      return { d, cd: Math.round(t.specialAt - sc.time.now) };
    }, kind, gap, frames);
    let r = await run('knight', 40, 190); check('knight whirls: about 13 ticks of 2', r.d >= 22 && r.d <= 28, J(r));
    r = await run('archer', 200, 90); check('archer looses a barrage', r.d >= 15 && r.d <= 24, J(r));
    r = await run('barbarian', 200, 80); check('the axe hits for 30', r.d === 30, J(r));
    r = await run('mage', 250, 200); check('meteors land', r.d >= 24 && r.d <= 84, J(r));
    r = await ev(() => { clear(); put(sc.npc, 800, 600); sc.player.hp = 5000; const p = troop('player', 'paladin', 230, 300), k = troop('player', 'knight', 260, 330); k.body.hp = 5; step(1); hold(p); order(p.x, p.y); letGo(); const h = sc.player.hp; step(330); return { k: k.body.hp, me: sc.player.hp - h, whirled: k.specialAt > 0 }; });
    check('paladin mends the others, and the squad acts as one', r.k === 30 && r.me >= 8 && r.whirled, J(r));
    r = await ev(() => { const p = S.troops[0]; const at = p.specialAt; hold(p); order(400, 200); letGo(); return p.specialAt === at; });
    check('not again before its time', r);
  },
  async levy() {
    await match('conquest', 'fire', { up: ['e'] });
    let r = await ev(() => { hit('eKey'); step(80); return S.troops.map((t) => t.kind).sort().join(); });
    check('two knights, two archers, a paladin', r === 'archer,archer,knight,knight,paladin', r);
    r = await ev(() => {
      clear(); put(sc.npc, 850, 600); const p = troop('player', 'paladin', 300, 300), k = troop('player', 'knight', 350, 300), far = troop('player', 'knight', 300, 500);
      step(1); k.body.takeDamage(20); far.body.takeDamage(20); const a = [k.body.hp, far.body.hp, p.field]; k.body.takeDamage(40); const b = [k.body.hp, p.field]; k.body.takeDamage(5); const c = k.body.hp; step(520); return { a, b, c, back: p.field };
    });
    check('the field takes 50 for those near it, then breaks and returns', J(r) === J({ a: [30, 10, 30], b: [20, 0], c: 15, back: 50 }), J(r));
  },
  async despair() {
    // Against another Emotion: its soldiers turn on it.
    await match('conquest', 'conquest', { up: ['r'] });
    let r = await ev(() => {
      const a = troop('npc', 'knight', 660, 300), b = troop('npc', 'archer', 640, 420); put(sc.npc, 700, 300); step(2); K.depress('player', a.body); K.depress('player', b.body); const me = sc.player.hp;
      const d = lost(sc.npc, () => step(200)); return { d, me: me - sc.player.hp, ab: [a.body.hp, b.body.hp] };
    });
    check('their soldiers strike their own commander', r.d > 8 && r.me === 0, J(r));
    r = await ev(() => { clear(); sc.npc.emotionDepressedUntil = 0; const a = troop('npc', 'paladin', 560, 300); a.field = 0; a.fieldDownUntil = 1e12; K.depress('player', sc.npc); const t = K.npcDespairTarget() === a.body; const h = a.body.hp; step(200); return { t, d: h - a.body.hp }; });
    check('the bot turns on its soldier: 10 every 1.2s', r.t && r.d >= 20 && r.d <= 35, J(r));
    r = await ev(() => { clear(); step(2); const t = K.npcDespairTarget(); const d = lost(sc.npc, () => step(200)); return { t, d, me: sc.player.hp }; });
    check('alone, nothing extra happens', r.t === null && r.d === 0, J(r));
    // Summons without bodies: whatever answers Graft.
    await match('conquest', 'soul', { up: ['r'] });
    r = await ev(() => {
      const { summonsOf, razeSummons } = K.api; const razed = []; const pts = [{ x: 640, y: 380 }, { x: 610, y: 240 }];
      K.api.summonsOf = (v, x, y, rr) => (v === 'npc' ? pts.filter((p) => Math.hypot(p.x - x, p.y - y) <= rr) : []);
      K.api.razeSummons = (v, x, y) => { razed.push(v); pts.splice(pts.findIndex((p) => p.x === x && p.y === y), 1); };
      K.depress('player', sc.npc); const m = K.npcDespairTarget(); step(300); const out = { m: !!m, razed: razed.join(), left: pts.length, after: K.npcDespairTarget() }; Object.assign(K.api, { summonsOf, razeSummons }); return out;
    });
    check('bodiless summons are struck down one by one', r.m && r.razed === 'npc,npc' && r.left === 0 && r.after === null, J(r));
    await match('steel', 'conquest', { npcUp: ['r'] });
    r = await ev(() => {
      sc.kits.get('steel').doConstruct('player', 260, 380); step(150);
      const count = () => K.api.summonsOf('player', sc.player.x, sc.player.y, 420).length; const a = count(); K.depress('npc', sc.player); step(330); return { a, b: count() };
    });
    check("a depressed player's own summons (Steel's turret) go too", r.a > 0 && r.b < r.a, J(r));
  },
  async loyal() {
    await match('conquest', 'fire', { up: ['f'] });
    const r = await ev(() => {
      put(sc.npc, 850, 600); const k = troop('player', 'knight', 300, 300), p = troop('player', 'paladin', 420, 420); p.field = 0; p.fieldDownUntil = 1e12; step(1); K.makeEcstatic(k); K.makeEcstatic(p); step(60);
      k.body.takeDamage(500); p.body.takeDamage(500); step(2); const down = [S.troops.length, S.fallen.length, sc.player.bodySections.length]; step(150); const mid = S.troops.length; step(60);
      const up = S.troops.map((t) => [t.kind, t.body.hp]); step(40); const again = S.troops[0]; again.body.takeDamage(500); step(2); return { down, mid, up, bodies: sc.player.bodySections.length, left: S.troops.length, fallen: S.fallen.length };
    });
    check('they fall, then rise at 20%', J(r.down) === '[0,2,0]' && r.mid === 0 && J(r.up) === '[["knight",6],["paladin",22]]', J(r));
    check('a second death is final', r.left === 1 && r.fallen === 0 && r.bodies === 1, '');
  },
  async muster() {
    await match('conquest', 'fire', { up: ['q'] });
    let r = await ev(() => { K.doNationalism('player'); step(5); const c = K.roll.cards; const tap = (i, right) => c[i].hit.emit('pointerdown', { rightButtonDown: () => right }); tap(4); tap(4); tap(3); const a = [...S.picks]; tap(4, true); tap(3); tap(2); const b = [...S.picks]; for (const x of c) x.hover = false; hit('qKey'); step(30); if (S.stance) { hit('qKey'); } step(400); return { a, b, open: !!K.roll, got: S.troops.map((t) => t.kind).join() }; });
    check('two mages is ten credits, a Barbarian no longer fits', J(r.a) === '["mage","mage"]', J(r));
    check('one put back buys a Barbarian and a paladin; exactly those come', J(r.b) === '["mage","barbarian","paladin"]' && r.got === 'mage,barbarian,paladin' && !r.open, '');
    r = await ev(() => { clear(); K.doNationalism('player'); for (let i = 0; i < 14; i++) K.roll.add('knight'); const n = S.picks.length; K.slam('player'); step(400); return { n, got: S.troops.length }; });
    check('twelve knights, all inside six seconds', r.n === 12 && r.got === 12, J(r));
    r = await ev(() => { clear(); K.doNationalism('player'); step(3); K.slam('player'); step(400); return S.troops.length; });
    check('nobody chosen: the usual six', r === 6, `${r}`);
    r = await ev(() => { K.doNationalism('player'); step(3); const roll = K.roll; K.reset(); return { gone: K.roll === null, had: !!roll }; });
    check('a reset lets go of the cards', r.gone && r.had, J(r));
  },
  async bot() {
    await match('earth', 'conquest', { npcUp: ALL, difficulty: 5, ai: true });
    const r = await ev(() => {
      const seen = { specials: 0, paladin: 0, mage: 0, meteors: 0, fallen: 0, depress: 0 };
      const sp = K.special.bind(K); K.special = (t, a) => { seen.specials++; return sp(t, a); };
      const dp = K.depress.bind(K); K.depress = (...a) => { seen.depress++; return dp(...a); };
      for (let i = 0; i < 2800; i++) {
        if (i % 3 === 0) { const a = i / 90; sc.player.body.setVelocity(Math.cos(a) * 150, Math.sin(a) * 150); }
        if (i % 90 === 0) { const t = N.troops.find((o) => sc.time.now < o.ecstaticUntil); t?.body.takeDamage(200); sc.npc.takeDamage(60); }
        sc.npc.hp = Math.max(sc.npc.hp, 5000); sc.player.hp = 3000; step(1);
        for (const t of N.troops) if (t.kind in seen) seen[t.kind] = 1;
        seen.meteors = Math.max(seen.meteors, K.meteors.length); seen.fallen = Math.max(seen.fallen, N.fallen.length);
      }
      return seen;
    });
    for (const k of Object.keys(r)) check(`bot: ${k}`, r[k] > 0, `${r[k]}`);
  },
  async net() {
    await match('conquest', 'conquest', { up: ALL, npcUp: ALL });
    const r = await ev(() => {
      const sent = []; const api = K.api; Object.defineProperty(api, 'isOnline', { configurable: true, get: () => true }); api.broadcast = (id) => sent.push(id); sc.npc.netGhost = true;
      const last = (re) => sent.filter((s) => re.test(s)).at(-1); const W = sc.scale.width;
      const p = troop('player', 'paladin', 200, 400), m = troop('player', 'mage', 220, 480), b = troop('player', 'barbarian', 300, 480), k = troop('player', 'knight', 260, 560); p.field = 25; p.fieldHitAt = sc.time.now; step(1); K.replayNet((sent.length = 0, S.snapAt = 0, step(1), last(/^emx-t/)));
      K.makeEcstatic(k); k.body.takeDamage(999, { netApplied: true }); step(3); S.snapAt = 0; step(1); K.replayNet(last(/^emx-t/));
      const kinds = N.troops.map((t) => t.kind).join(); const field = N.troops[0].field, x = N.troops[0].netX; const fallen = N.fallen.length;
      K.doSpecials('player', [m, b], 700, 300); step(1); K.axes = []; K.replayNet(last(/^emx-axe/)); const axe = K.axes[0]; step(40); K.meteors = []; K.replayNet(last(/^emx-met/)); const met = K.meteors.length, live = K.meteors.some((o) => o.live) || axe.live;
      const theirs = N.troops[1]; K.depress('player', theirs.body); const dep = last(/^emx-dep/); K.replayNet(`emx-dep:${b.id}:8000:0`); const turned = K.turnedBy(b.body), mine = K.turnedBy(theirs.body);
      const hp = sc.player.hp; put(sc.player, b.x + 40, b.y); step(150); const struck = hp - sc.player.hp; K.replayNet('emx-sorrow:100:100:200:200:1'); const bolt = K.despair.boltsFx.length;
      const row = () => { S.snapAt = 0; step(1); K.replayNet(last(/^emx-t/)); }; row(); const rep = N.troops[0]; rep.body.hp = 0; row(); const stays = rep.body.hp; for (let i = 0; i < 9; i++) { step(9); row(); } const back = rep.body.hp;
      return { stays, back, kinds, field, mx: x === W - 200, fallen, ax: !!axe, met, live, dep: !!dep, turned, mine, struck, bolt, long: Math.max(...sent.map((s) => s.length)) };
    });
    check('the army, the field and the fallen mirror', r.kinds === 'paladin,mage,barbarian' && r.field === 25 && r.mx && r.fallen === 1, J(r));
    check('a soldier their field saved gets up again here', r.stays === 0 && r.back > 0, `${r.stays} ${r.back}`);
    check('axe and meteors replay as pictures', r.ax && r.met === 7 && !r.live);
    check('their soldiers despair on their own machine, ours on ours', r.dep && r.turned === 'npc' && r.mine === null && r.struck > 0 && r.bolt > 0);
  },
  async codex() {
    await ev(() => { for (const s of window.game.scene.getScenes(true)) window.game.scene.stop(s.sys.settings.key); window.game.scene.start('MenuScene'); });
    await new Promise((r) => setTimeout(r, 1200));
    await ev(() => { window.game.loop.sleep(); window.__t = performance.now(); });
    const id = `emotion-${process.argv[3] ?? 'stab'}`;
    const box = await ev((id) => { const sc = window.game.scene.getScene('MenuScene'); const p = sc.panels; p.infoSelected = { kind: 'ability', id }; p.infoUpgraded = true; p.showElementInfo('conquest', sc.scale.width, sc.scale.height, sc.scale.width / 2); return !!p.infoPreview; }, id);
    const run = (n) => page.evaluate((n) => { window.game.scene.render = () => { window.game.scene.isProcessing = false; }; for (let i = 0; i < n; i++) { window.__t += 16; window.game.loop.step(window.__t); } delete window.game.scene.render; window.game.loop.step(window.__t += 16); }, n);
    for (const [i, n] of [[1, 125], [2, 90], [3, 380]]) { await run(n); if (process.env.SHOTS && i < 3) await page.screenshot({ path: `${process.env.SHOTS}/codex-${id}-${i}.png` }); }
    check(`${id} upgraded loop runs`, box && !errors.length);
  },
  async refund() {
    // A throwaway profile: this browser's storage is empty and dies with it.
    const r = await ev(async () => {
      const P = await import('/src/data/PlayerData.ts'), C = await import('/src/data/Cheats.ts');
P.addCorruptShards(1); // so that there is a save at all
      const key = Object.keys(localStorage).find((k) => { try { return 'corruptShards' in JSON.parse(localStorage[k]); } catch { return false; } });
      const read = () => JSON.parse(localStorage[key]);
      const old = (over) => { const d = read(); delete d.refundedReworks; Object.assign(d, { corruptShards: 10, shards: 5, owned: { conquest: ['click', 'r', 'q'], fire: ['e'] }, active: { conquest: ['click'], fire: ['e'] } }, over); localStorage[key] = JSON.stringify(d); };
      old({}); P.getShards(); const a = read();
      P.getShards(); const twice = read().corruptShards;
      const d = read(); d.owned.conquest = ['e']; d.active.conquest = ['e']; localStorage[key] = JSON.stringify(d); P.getShards(); const later = read();
      old({ owned: {}, active: {} }); P.getShards(); const none = read().corruptShards;
      return { key, cheat: C.isCheatMode(), got: a.corruptShards, sh: a.shards, conq: a.owned.conquest ?? null, act: a.active.conquest ?? null, fire: a.owned.fire, twice, kept: later.owned.conquest, keptAt: later.corruptShards, none };
    });
    check('three old upgrades: 1200 corrupt back, and gone', !r.cheat && r.got === 1210 && r.sh === 5 && r.conq === null && r.act === null, J(r));
    check('the rest of the save is left alone', J(r.fire) === '["e"]');
    check('paid once, and a later purchase stays', r.twice === 1210 && J(r.kept) === '["e"]' && r.keptAt === 1210);
    check('nothing owned, nothing paid', r.none === 10);
    const c = await ev(async () => { const m = await import('/src/data/CheatSave.ts'); m.createCheatSave(); return m.verifyCheatSave().filter((g) => /conquest/.test(g)); });
    check('a cheat save keeps all five', c.length === 0, J(c));
  },
  async shots() {
    const dir = process.env.SHOTS ?? '.';
    await match('conquest', 'conquest', { up: ALL });
    const snap = async (name, fn) => { await ev(fn); await ev(() => { window.game.loop.step(window.__t += 16); }); await page.screenshot({ path: `${dir}/emo-${name}.png` }); };
    await snap('levy', () => { put(sc.npc, 640, 300); put(sc.player, 330, 300); hit('eKey'); step(75); S.troops.forEach((t) => { t.postX = t.x; t.postY = t.y; }); });
    await snap('specials', () => { clear(); const t = [['knight', 590, 300], ['archer', 400, 400], ['barbarian', 380, 230], ['paladin', 450, 320], ['mage', 330, 400]].map(([k, x, y]) => troop('player', k, x, y)); step(2); K.doSpecials('player', t, 640, 300); step(42); });
    await snap('meteors', () => { step(38); });
    await snap('despair', () => { clear(); const a = troop('npc', 'knight', 720, 380), b = troop('npc', 'archer', 560, 420); void b; K.depress('player', sc.npc); K.depress('player', a.body); step(14); });
    await snap('fallen', () => { clear(); sc.npc.emotionDepressedUntil = 0; const t = ['knight', 'paladin', 'mage'].map((k, i) => troop('player', k, 400 + i * 80, 400)); step(1); t[1].field = 0; t.forEach((o) => K.makeEcstatic(o)); t.forEach((o) => o.body.takeDamage(900)); step(110); });
    await snap('cards', () => { clear(); K.doNationalism('player'); step(20); K.roll.add('mage'); K.roll.add('paladin'); step(15); });
  },
};
if (!parts[part]) { console.log(`unknown part ${part}`); process.exit(2); }
try { await parts[part](); } catch (e) { failed++; console.log('  ✗ threw', e.message); }
if (errors.length) { failed++; console.log('  page errors:', [...new Set(errors)].slice(0, 5).join(' | ')); }
await page.close();
if (process.env.CHROME) await browser.close(); else browser.disconnect();
console.log(failed ? `${part}: ${failed} FAILED` : `${part}: ok`);
process.exit(failed ? 1 : 0);
