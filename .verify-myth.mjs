// Headless test for Myth. Needs the dev server, and Chrome on :9222 or a local shell in CHROME.
//   node .verify-myth.mjs <hammer|sword|gorgon|eye|echo|online|bot|view|rematch|crowd|codex|bodies|shots|fps>   — parts share nothing: run them side by side, three at a time.
//   `shots`, `fps` and `bodies` save pictures to OUT; FOE picks who stands in them, SKIN dresses the player (doom), FOES=a,b lists who `bodies` photographs.
import puppeteer from 'puppeteer-core';
const URL = process.env.URL ?? 'http://localhost:5173';
const part = process.argv[2] ?? 'hammer';
const defaultViewport = { width: 1280, height: 854 };
const browser = process.env.CHROME
  ? await puppeteer.launch({ executablePath: process.env.CHROME, defaultViewport, args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'] })
  : await puppeteer.connect({ browserURL: 'http://127.0.0.1:9222', defaultViewport });
const page = await browser.newPage();
const errors = [];
page.on('pageerror', (e) => { errors.push(e.message); console.log('PAGE EXC', e.message, (e.stack || '').split('\n').slice(1, 5).join(' | ')); });
page.on('console', (m) => { if (/shader|GL_|WebGL|ERROR|Myth/i.test(m.text())) { console.log('PAGE', m.text().slice(0, 600)); if (/ERROR|no 3D/.test(m.text())) errors.push(m.text().slice(0, 200)); } if (m.text().startsWith('[load]')) process.exit(1); });
await page.goto(URL, { waitUntil: 'load', timeout: 60000 });
await page.waitForFunction(() => window.game && window.game.loop.frame > 5, { timeout: 60000 });
await new Promise((r) => setTimeout(r, 800));
// Headless Chrome answers a pointer lock with mouse moves of its own making, faster and faster, until the page stops.
await page.evaluate(() => { HTMLCanvasElement.prototype.requestPointerLock = () => Promise.reject(new Error('no lock in tests')); });
let failed = 0;
const check = (name, ok, detail = '') => { if (!ok) failed++; console.log(ok ? '  ✓' : '  ✗', name, detail); };

/** Start a fight and take the clock over. */
async function match(P, N, { up = [], npcUp = [], mastery = false, difficulty = 0, ai = false } = {}) {
  await page.evaluate((P, N, difficulty) => {
    if (window.__realNow) Date.now = window.__realNow;
    for (const s of window.game.scene.getScenes(true)) window.game.scene.stop(s.sys.settings.key);
    window.game.loop.wake();
    window.game.scene.start('ArenaScene', { elementId: P, enemyElementId: N, difficulty });
  }, P, N, difficulty);
  await page.waitForFunction(() => { const s = window.game.scene.getScene('ArenaScene'); return s?.sys.isActive() && s.player?.active && s.mythKit; }, { timeout: 60000 });
  await new Promise((r) => setTimeout(r, 300));
  await page.evaluate((o) => {
    window.game.loop.sleep();
    window.__t = performance.now();
    window.__realNow ??= Date.now;
    const at = window.__realNow.call(Date), t0 = window.__t;
    Date.now = () => at + (window.__t - t0);
    const sc = window.sc = window.game.scene.getScene('ArenaScene');
    window.K = sc.mythKit; window.A = K.arms; window.S = K.sides.player; window.N = K.sides.npc;
    // Frames nobody looks at skip the 3D picture: a software GPU takes a fifth of a second over each. `all3d` keeps them.
    window.step = (n) => { const w = K.view?.world; if (w && !window.all3d) w.render = () => {}; stepAll(n); for (const q of [w, K.view?.world]) if (q) delete q.render; };
    window.stepAll = (n) => { window.game.scene.render = () => { window.game.scene.isProcessing = false; }; for (let i = 0; i < n; i++) { window.__t += 16; window.game.loop.step(window.__t); } delete window.game.scene.render; };
    const E = { timeStamp: 0, location: 0, preventDefault() {} };
    window.down = (k) => sc[`${k}Key`].onDown(E); window.lift = (k) => sc[`${k}Key`].onUp(E);
    window.tap = (k) => { down(k); step(1); lift(k); };
    window.click = (n) => { const p = sc.input.activePointer; p.isDown = true; p.buttons = 1; step(n); p.isDown = false; p.buttons = 0; };
    window.put = (f, x, y) => f.body.reset(x, y);
    window.lost = (f, fn) => { const h = f.hp; fn(); return h - f.hp; };
    window.extra = (x, y) => { const e = sc.npc; const c = new e.constructor(sc, x, y, e.element, e.difficulty); return c; };
    sc.activeUpgrades = o.up; sc.npcUpgrades = o.npcUp;
    if (o.mastery) sc.mythMasteryOn = true;
    if (!o.ai) sc.npc.doAI = () => { sc.npc.body?.setVelocity(0, 0); return null; };
    sc.npc.maxHp = sc.npc.hp = 9000; sc.player.maxHp = sc.player.hp = 9000;
    window.B = sc.physics.world.bounds;
    window.aim = (x, y) => { const p = sc.input.activePointer; p.updateWorldPoint = () => {}; p.worldX = x; p.worldY = y; };
    aim(480, 320); step(5);
  }, { up, npcUp, mastery, ai });
}
const ev = (fn, ...a) => page.evaluate(fn, ...a);
const draw = () => ev(() => { window.__t += 16; window.game.loop.step(window.__t); });
const shot = async (n) => { await draw(); await page.screenshot({ path: `${process.env.OUT}/${n}.png` }); };

const parts = {
  async hammer() {
    await match('myth', 'fire');
    let r = await ev(() => {
      put(sc.player, 250, 320); put(sc.npc, 500, 320); aim(500, 320); let far = 0, bow = 0;
      const d = lost(sc.npc, () => { click(2); for (let i = 0; i < 80; i++) { step(1); const h = A.hammers[0]; if (h) { far = Math.max(far, h.x - 250); bow = Math.max(bow, Math.abs(h.y - 320)); } } });
      return { d, far: Math.round(far), bow: Math.round(bow), left: A.hammers.length };
    });
    check('Mjolnir hits going out and coming back, on a bowed path', r.d === 26 && Math.abs(r.far - 250) < 8 && r.bow > 40 && r.left === 0, JSON.stringify(r));
    r = await ev(() => { aim(500, 320); const n = []; const p = sc.input.activePointer; p.isDown = true; p.buttons = 1; for (let i = 0; i < 150; i++) { step(1); n.push(A.hammers.length); } p.isDown = false; p.buttons = 0; step(80); return Math.max(...n); });
    check('held: never two in the air', r === 1, String(r));
    r = await ev(() => {
      const two = { x: 560, y: 320, active: true, hp: 100, sizeMult: 1, alpha: 1, took: 0, takeDamage(n) { this.took += n; }, body: { velocity: { x: 0, y: 0 }, setVelocity() {} } };
      const real = Object.getOwnPropertyDescriptor(sc, 'reachableEnemies') ?? Object.getOwnPropertyDescriptor(Object.getPrototypeOf(sc), 'reachableEnemies');
      Object.defineProperty(sc, 'reachableEnemies', { configurable: true, get: () => [sc.npc, two] });
      sc.player.resetCooldown('myth-mjolnir'); put(sc.npc, 470, 320); aim(470, 320); click(2); step(25);
      Object.defineProperty(sc, 'reachableEnemies', real); step(60); return two.took;
    });
    check('the blast takes someone standing near', r >= 10, String(r));
  },
  async sword() {
    await match('myth', 'fire', { up: ['e'] });
    let r = await ev(() => {
      put(sc.player, 300, 320); put(sc.npc, 420, 320); aim(420, 320); down('e'); step(6);
      const up = A.guarding('player'); const f = sc.player;
      const front = lost(f, () => f.takeDamage(30, { sourceX: 420, sourceY: 320 })), pierce = lost(f, () => f.takeDamage(30, { pierce: true, sourceX: 420, sourceY: 320 }));
      const back = lost(f, () => f.takeDamage(30, { sourceX: 200, sourceY: 320 }));
      const slow = K.getPlayerSpeedMult(); const bank = A.bankOf('player'); step(20); lift('e');
      const d = lost(sc.npc, () => step(90)); return { up, front, pierce, back, slow, bank, d, still: A.cutting('player'), rifts: K.rifts.length, block: !!f.mythBlock };
    });
    check('blocks the front, piercing too, and not the back', r.up && r.front === 0 && r.pierce === 0 && r.back === 30 && r.bank === 60, JSON.stringify(r));
    check('60 blocked pays back six cuts', r.d === 54 && !r.still && r.rifts === 1 && !r.block);
    r = await ev(() => { step(520); put(sc.player, 300, 320); put(sc.npc, 420, 320); down('e'); step(1); lift('e'); const d = lost(sc.npc, () => step(60)); return d; });
    check('a tap with nothing blocked is one cut', r === 9, String(r));
    r = await ev(() => { step(520); down('e'); step(120); const a = A.guarding('player'); step(60); const b = A.guarding('player'); lift('e'); step(40); return { a, b }; });
    check('it comes down by itself after 2.5s', r.a && !r.b, JSON.stringify(r));
  },
  async gorgon() {
    await match('myth', 'fire');
    let r = await ev(() => {
      put(sc.player, 300, 320); put(sc.npc, 450, 320); aim(450, 320); tap('r'); step(30); const early = A.isStone(sc.npc); step(32);
      const stone = A.isStone(sc.npc), stun = sc.npc.stunnedUntil > Date.now(); const soak = lost(sc.npc, () => sc.npc.takeDamage(20));
      tap('r'); step(2); const kept = A.isStone(sc.npc) && !A.gorgonLive('player') && A.shards.length === 0; const d = lost(sc.npc, () => { sc.npc.takeDamage(5); }); const shards = A.shards.length; step(3);
      return { early, stone, stun, soak, kept, d, shards, free: sc.npc.stunnedUntil <= Date.now(), slow: sc.npc.mythSlowMult, still: A.isStone(sc.npc), again: (() => { step(80); return A.gorgonLive('player') || A.isStone(sc.npc); })() };
    });
    check('0.9s of looking is stone, which soaks damage', !r.early && r.stone && r.stun && r.soak === 0, JSON.stringify(r));
    check('R puts the head away and leaves the statue', r.kept, JSON.stringify(r));
    check('25 damage shatters it: 20, ten shards, freed and slowed', r.d === 20 && r.shards === 10 && r.free && r.slow === 0.6 && !r.still && !r.again);
    r = await ev(() => {
      step(720); sc.npc.mythStoneSlowUntil = 0; put(sc.npc, 450, 320); tap('r'); step(32); put(sc.npc, 300, 560); step(3); const half = sc.npc.mythSlowMult; step(200);
      sc.npc.mythStoneSlowUntil = 0; step(560); put(sc.npc, 450, 320); tap('r'); step(62); const was = A.isStone(sc.npc); const d = lost(sc.npc, () => sc.npc.takeDamage(30)); return { half, was, d, now: A.isStone(sc.npc) };
    });
    check('leaving half turned slows; 25 damage breaks the stone', r.half === 0.6 && r.was && r.d === 20 && !r.now, JSON.stringify(r));
    r = await ev(() => { step(760); sc.npc.mythStoneSlowUntil = 0; put(sc.npc, 450, 320); tap('r'); step(62); const a = A.isStone(sc.npc); step(230); return { a, b: A.isStone(sc.npc), slow: sc.npc.mythSlowMult, block: !!sc.npc.mythBlock }; });
    check('left alone it crumbles', r.a && !r.b && r.slow === 0.6 && !r.block, JSON.stringify(r));
  },
  async eye() {
    await match('myth', 'fire');
    const r = await ev(() => {
      put(sc.player, 480, 320); put(sc.npc, 480, 90); sc.player.mythStoneSlowUntil = Date.now() + 5000; tap('f'); const n = A.suns.length, clean = sc.player.mythSlowMult;
      const r0 = A.suns[0].r; const near = lost(sc.npc, () => step(120)); const r1 = A.suns[0].r; const d = near + lost(sc.npc, () => step(170)); const left = A.suns.length; step(700); sc.player.resetCooldown('myth-horus'); put(sc.npc, 480, 250); tap('f'); const close = lost(sc.npc, () => step(270)); return { n, clean, r0, r1, near, d, left, close };
    });
    check('purges, and ten suns spiral out', r.n === 10 && r.clean === 1 && r.r1 > r.r0 + 90 && r.left === 0, JSON.stringify(r));
    check('they hit for 8 when they reach someone', r.near === 0 && r.d >= 8 && r.d % 8 === 0 && r.close >= 24);
  },
  async echo() {
    await match('myth', 'fire');
    const r = await ev(() => {
      put(sc.player, 480, 320); put(sc.npc, 480, 90); tap('f'); step(40); tap('f'); const dry = A.suns.length; S.shards = 2; tap('f'); return { dry, n: A.suns.length, left: S.shards };
    });
    check('a shard buys a cooling key back', r.dry === 10 && r.n === 20 && r.left === 1, JSON.stringify(r));
    const m = await ev(() => { step(300); tap('q'); step(3); const live = S.destinyLive; const g = K.getBarRatio('myth-mjolnir', 0); const f = sc.player; f.ultCharge = 9999; return { live, g }; });
    console.log('  Q pressed uncharged:', JSON.stringify(m));
  },
  async online() {
    await match('fire', 'myth');
    const r = await ev(() => {
      const out = {}; put(sc.player, 480, 320); put(sc.npc, 600, 320); aim(600, 320); sc.npc.facingAngle = Math.PI;
      Object.defineProperty(sc, 'isOnline', { value: true, configurable: true, writable: true }); const h = sc.player.hp; sc.player.netAuthoritativeDamage = true;
      try {
        K.replayNet('myth-stone', 0, 0); step(1); out.stone = A.isStone(sc.player); out.block = !!sc.player.mythBlock;
        sc.player.stunnedUntil = Date.now() + 3000; K.replayNet('myth-stone-break', 0, 0); out.freed = sc.player.stunnedUntil <= Date.now() && !A.isStone(sc.player); out.lost = h - sc.player.hp;
        K.doExcalibur('npc', 480, 320); step(3); out.ghost = !sc.npc.mythBlock; K.replayNet('myth-excal-end:5', 480, 320); out.cuts = N.destinyLive ? -1 : A.sides.npc.flurry.left;
        K.doGorgon('npc', 480, 320); step(80); out.self = A.isStone(sc.player);
        const sh = N.shards; N.shards = 2; K.replayNet('myth-echo', 0, 0); out.echo = N.shards; void sh;
      } finally { sc.isOnline = false; sc.player.netAuthoritativeDamage = false; }
      return out;
    });
    check('a relayed statue is only a picture, and frees on the break', r.stone && !r.block && r.freed && r.lost === 0, JSON.stringify(r));
    check('a replica never blocks, petrifies or cuts by itself', r.ghost && r.cuts === 5 && !r.self && r.echo === 1);
  },
  async bot() {
    await match('fire', 'myth', { ai: true, difficulty: 3, npcUp: ['click', 'e', 'q'] });
    const r = await ev(() => {
      const seen = {}; const real = sc.npc.castAbility.bind(sc.npc); sc.npc.castAbility = (id, c) => { const ok = real(id, c); if (ok) seen[id] = (seen[id] ?? 0) + 1; return ok; };
      let stone = 0, broke = 0, was = false, blocked = 0, released = 0, up = false;
      for (let i = 0; i < 4200; i++) {
        const a = i / 90; put(sc.player, 480 + Math.cos(a) * 190, 320 + Math.sin(a) * 150);
        if (i % 40 === 0) { sc.player.resetCooldown('fireball'); const ab = sc.playerElement.abilities[0]; sc.player.resetCooldown(ab.id); sc.player.castAbility(ab.id, sc.buildPlayerContext(sc.npc.x, sc.npc.y)); }
        step(1); const s = A.isStone(sc.player); if (s && !was) stone++; if (!s && was) broke++; was = s; blocked = Math.max(blocked, A.bankOf('npc')); const g = A.guarding('npc'); if (up && !g) released++; up = g;
        sc.player.hp = 9000;
      }
      return { seen, stone, broke, blocked, released, dealt: Math.round(K.sides.npc.standDealt) };
    });
    check('the bot plays every legend and the guns', ['myth-mjolnir', 'myth-excalibur', 'myth-gorgon', 'myth-horus'].every((k) => r.seen[k] > 0), JSON.stringify(r));
    check('it turns someone to stone, breaks it, and blocks', r.stone > 0 && r.broke > 0 && r.blocked > 0 && r.released > 0);
  },
  async view() {
    await match('myth', process.env.FOE ?? 'fire', { up: ['q'] });
    const r = await ev(() => {
      put(sc.player, 300, 320); put(sc.npc, 520, 320); aim(520, 320); K.doDestiny('player', 520, 320); step(3);
      const threeD = !!K.view.world; const hands = sc.npc && window.sc.npc.facingAngle; const d = lost(sc.npc, () => { K.doPistol('player', 520, 320); step(20); K.doRifle('player', 520, 320); step(20); });
      put(sc.player, 480, 320); A.petrify('player', sc.npc); step(5); const st = A.isStone(sc.npc); window.all3d = true; step(3); const many = () => { const m = {}; for (const q of K.api.fieldThings()) m[q.name] = (m[q.name] ?? 0) + 1; return m; }; const first = many(); const R = sc.renderer, make = R.createFramebuffer; let made = 0; R.createFramebuffer = function (...a) { made++; return make.apply(this, a); }; step(25); R.createFramebuffer = make; window.all3d = false; step(190); const last = many(); const frames = S.destinyLive && !!K.view.world && made === 0; const grew = Object.keys(last).filter((k) => /^myth/.test(k)); S.destinyUntil = K.now + 40; step(30); return { grew, first, last, made, frames, threeD, d, st, over: !S.destinyLive, open: K.view.isOpen(), left: window.game.textures.getTextureKeys().filter((k) => k.startsWith('myth3d')).length, hands, again: (() => { const keys = () => window.game.textures.getTextureKeys().filter((k) => k.startsWith('myth3d')).length; K.doDestiny('player', 520, 320); step(3); S.destinyUntil = K.now + 40; step(10); return keys(); })(), asleep: !K.view.world.shader.displayList };
    });
    check('the 3D frame opens, guns land, and it cleans up', r.threeD && r.frames && r.grew.length === 0 && r.d >= 30 && r.over && !r.open && r.left === 4 && r.again === 4 && r.asleep, JSON.stringify(r));
  },
  /** A new match after one that never opened the 3D view, one that closed it, and one that ended inside it. */
  async rematch() {
    const keys = [];
    for (const how of ['unopened', 'closed', 'inside', 'after']) {
      await match('myth', 'fire');
      keys.push(await ev((how) => { if (how !== 'unopened') { K.doDestiny('player', 430, 320); step(4); } if (how === 'closed') { S.destinyUntil = K.now + 40; step(10); } return [how, K.inView(), window.game.textures.getTextureKeys().filter((k) => k.startsWith('myth3d')).length]; }, how));
      await draw();
    }
    await match('fire', 'water'); const left = await ev(() => window.game.textures.getTextureKeys().filter((k) => k.startsWith('myth3d')).length);
    check('rematches open the view again and leave nothing behind', left === 0 && keys.every((k) => k[2] === 4) && keys[2][1] && keys[3][1] && !keys[1][1], JSON.stringify({ keys, left }));
  },
  /** Is every element's body there to be seen? Counts what the atlas holds for a bot standing in front of the camera. FOES=a,b,c. */
  async bodies() {
    for (const foe of (process.env.FOES ?? 'electricity,fire').split(',')) {
      await match('myth', foe, { ai: true, difficulty: 2 });
      const r = await ev(() => {
        put(sc.player, 300, 320); put(sc.npc, 430, 320); K.doDestiny('player', 430, 320); const out = [];
        for (let i = 0; i < 6; i++) { step(18); const f = sc.npc; const a = Math.atan2(f.y - sc.player.y, f.x - sc.player.x); S.yaw = a; window.all3d = true; step(1); window.all3d = false; const w = K.view.world; if (!w) break; out.push([w.bodyU[0].toFixed(0), +f.alpha.toFixed(2), f.visible, w.lastLayers, K.things().length]); if (i === 3) put(sc.player, Math.max(60, f.x - 190), f.y); }
        return out;
      });
      console.log('  ', foe, JSON.stringify(r)); await shot(`body-${foe}`);
    }
  },
  /** Pictures of the stands in the ordinary view, in each mood. SKIN dresses the player. */
  async crowd() {
    await match('myth', process.env.FOE ?? 'fire', {});
    if (process.env.SKIN) await ev((skin) => { sc.skinsKit.playerSkin = skin; }, process.env.SKIN);
    await ev(() => { put(sc.player, 300, 340); put(sc.npc, 600, 300); step(40); }); await shot('crowd-calm');
    await ev(() => { K.cheerUntil = K.now + 9000; step(34); }); await shot('crowd-cheer');
    await ev(() => K.crowdFx.root.setScale(4).setPosition(-20, 60).setDepth(50)); await shot('crowd-close'); await ev(() => K.crowdFx.root.setScale(1).setPosition(0, 0).setDepth(2));
    await ev(() => { K.frenzyUntil = K.now + 9000; step(34); }); await shot('crowd-frenzy');
    await ev(() => { K.frenzyUntil = K.cheerUntil = 0; K.booUntil = K.now + 9000; step(40); }); await shot('crowd-boo');
    const r = await ev(() => { const n = K.crowdFx.seats.length; const t = performance.now(); for (let i = 0; i < 200; i++) K.paintCrowd(16); const ms = (performance.now() - t) / 200; K.booUntil = 0; K.doDestiny('player', 600, 300); step(4); const hid = !K.crowdFx.root.visible; S.destinyUntil = K.now + 40; step(10); return { n, ms: +ms.toFixed(2), hid, back: K.crowdFx.root.visible }; });
    check('the stands are full, quick to draw, and step aside for first person', r.n > 200 && r.ms < 3 && r.hid && r.back, JSON.stringify(r));
  },
  /** The crowd's two clips on the info screen. */
  async codex() {
    await ev(() => { window.game.loop.sleep(); window.__t = performance.now(); for (const s of window.game.scene.getScenes(true)) window.game.scene.stop(s.sys.settings.key); window.game.scene.start('MenuScene');
      window.go = (n) => { const g = window.game; for (let i = 0; i < n; i++) { g.loop.callback = (i === n - 1 ? g.step : g.headlessStep).bind(g); window.__t += 16; g.loop.step(window.__t); } }; go(6); });
    for (const tab of ['base', 'up']) {
      const open = await ev((up) => { const m = window.game.scene.getScene('MenuScene'), p = m.panels; p.infoTab = 'abilities'; p.infoUpgraded = up; p.infoSelected = up ? { kind: 'ability', id: 'myth-mjolnir' } : { kind: 'passive', index: 0 }; p.showElementInfo('myth', m.scale.width, m.scale.height, m.scale.width / 2); go(up ? 330 : 190); return !!p.infoPreview; }, tab === 'up');
      await page.screenshot({ path: `${process.env.OUT}/codex-${tab}.png` }); check(`the crowd's clip plays (${tab})`, open);
    }
  },
  async shots() {
    await match('myth', process.env.FOE ?? 'fire', { up: ['e'], mastery: !!process.env.MASTERED });
    await ev(() => { put(sc.player, 300, 340); put(sc.npc, 540, 300); aim(540, 300); step(40); }); await shot('idle');
    await ev(() => { click(2); step(16); }); await shot('hammer');
    await ev(() => { step(9); }); await shot('thunder');
    await ev(() => { step(80); put(sc.npc, 430, 320); aim(430, 320); down('e'); step(14); for (let i = 0; i < 5; i++) { sc.player.takeDamage(14, { sourceX: 430, sourceY: 320 }); step(4); } }); await shot('guard');
    await ev(() => { lift('e'); step(12); }); await shot('flurry');
    await ev(() => { step(120); put(sc.player, 300, 340); put(sc.npc, 480, 320); aim(480, 320); tap('r'); step(38); }); await shot('gaze');
    await ev(() => { step(30); }); await shot('statue');
    await ev(() => { sc.npc.takeDamage(30); step(7); }); await shot('shatter');
    await ev(() => { step(80); tap('f'); step(12); }); await shot('eye');
    await ev(() => { step(90); }); await shot('suns');
  },
  async fps() {
    const foe = process.env.FOE ?? 'fire';
    await match('myth', foe, { up: ['q'], ai: true, difficulty: 2 });
    if (process.env.SKIN) await ev((skin) => { K.api.skinId = (o) => (o === 'player' ? skin : null); }, process.env.SKIN);
    await ev(() => { sc.npc.__ai = sc.npc.doAI; sc.npc.doAI = () => { sc.npc.body?.setVelocity(0, 0); return null; }; put(sc.player, 260, 380); put(sc.npc, 430, 340); aim(430, 340); S.shards = 2; K.doDestiny('player', 430, 340); step(30); }); await shot('fps-pistol');
    await ev(() => { K.doPistol('player', 430, 340); step(2); }); await shot('fps-fire');
    await ev(() => { delete sc.npc.doAI; sc.npc.doAI = sc.npc.__ai; for (let i = 0; i < 90; i++) { S.yaw = Math.atan2(sc.npc.y - sc.player.y, sc.npc.x - sc.player.x); step(1); } }); await shot('fps-fight1');
    await ev(() => { for (let i = 0; i < 50; i++) { S.yaw = Math.atan2(sc.npc.y - sc.player.y, sc.npc.x - sc.player.x); step(1); } S.gun = 'shotgun'; }); await shot('fps-fight2');
    await ev(() => { S.yaw += 1.4; S.gun = 'launcher'; step(4); }); await shot('fps-side');
    await ev(() => { S.yaw += 1.6; S.pitch = 90; S.gun = 'rifle'; K.cheerUntil = K.now + 4000; step(20); }); await shot('fps-sky');
    await ev(() => { S.pitch = 0; S.gun = 'rocket'; S.yaw = Math.atan2(sc.npc.y - sc.player.y, sc.npc.x - sc.player.x); step(2); }); await shot('fps-rocket');
  },
};
await parts[part]();
check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
console.log(`[${part}] ${failed ? failed + ' FAILED' : 'all passed'}`);
await page.close();
if (process.env.CHROME) await browser.close(); else await browser.disconnect();
process.exit(failed ? 1 : 0);
