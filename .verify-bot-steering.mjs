// Headless test of registered-kit bots walking where they ask to (`NpcOpponent.kitSteer`), and of four kit fixes.
// Needs the dev server on :5173, or a build at URL, which starts far quicker when running several shards at once.
//   CHROME=... LD_LIBRARY_PATH=... node .verify-bot-steering.mjs steer | fixes | roster <shard/of>
import puppeteer from './node_modules/puppeteer-core/lib/puppeteer/puppeteer-core.js';
const [part = 'steer', arg = '1/1'] = process.argv.slice(2);
const browser = await puppeteer.launch({ executablePath: process.env.CHROME, args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'], defaultViewport: { width: 960, height: 640 }, protocolTimeout: 60000 });
const page = await browser.newPage(); let bad = 0, now = 'boot';
const check = (n, ok, more) => { if (!ok) bad++; console.log(ok ? '✓' : '✗', n, more === undefined ? '' : JSON.stringify(more)); };
page.on('pageerror', (e) => { bad++; console.log('PAGE EXC', now, (e.stack ?? e.message).split('\n').slice(0, 4).join('\n')); });
const ev = (f, ...a) => page.evaluate(f, ...a);
await page.goto(process.env.URL ?? 'http://localhost:5173', { waitUntil: 'load', timeout: 60000 });
await page.waitForFunction(() => window.game?.loop.frame > 5, { timeout: 60000 });
// Date.now is stepped too: cooldowns and stuns use it.
await ev(() => { window.game.loop.sleep(); window.__t = performance.now(); const d0 = Date.now() - window.__t; Date.now = () => d0 + window.__t; });
const step = (n) => ev((n) => { const g = window.game, sm = g.scene, r = sm.render; sm.render = () => { sm.isProcessing = false; }; try { for (let i = 0; i < n; i++) { window.__t += 16; g.loop.step(window.__t); } } finally { sm.render = r; } }, n);
const fight = async (el, foe, difficulty = 4) => { now = `${el} v ${foe}`; await ev((el, foe, difficulty) => { for (const s of window.game.scene.getScenes(true)) window.game.scene.stop(s.sys.settings.key); window.game.scene.start('ArenaScene', { elementId: el, enemyElementId: foe, difficulty }); }, el, foe, difficulty); await step(6); await ev(() => { window.A = window.game.scene.getScene('ArenaScene'); }); };
if (part === 'steer') {
  await fight('water', 'silence', 1);
  // A bot that only ever asks for one thing, at Easy's slow 420ms decisions.
  const run = async (order, frames = 60) => { await ev((src) => { A.npc.setPosition(600, 320); A.player.setPosition(200, 320); A.player.hp = A.player.maxHp; A.npc.kitSteer = null; A.kits.get('silence').bot = new Function('b', src); }, order); await step(frames); return ev(() => ({ x: Math.round(A.npc.x), y: Math.round(A.npc.y), v: Math.round(Math.hypot(A.npc.body.velocity.x, A.npc.body.velocity.y)), speed: Math.round(A.npc.speed) })); };
  let r = await run('b.moveToward(600, 120, 10); return null;', 180); check('walks all the way to a spot and waits there', Math.hypot(r.x - 600, r.y - 120) < 25 && r.v < 5, r);
  r = await run('b.stop(); return null;', 90); check('stop() holds still', Math.hypot(r.x - 600, r.y - 320) < 40 && r.v < 5, r);
  r = await run('b.moveToward(b.target.x, b.target.y, 90); return null;', 40); check('closes on its target', r.x < 560, r);
  await ev(() => { A.player.setPosition(200, 120); }); await step(8); const v = await ev(() => { const b = A.npc.body.velocity, a = Math.atan2(A.player.y - A.npc.y, A.player.x - A.npc.x); return Math.abs(Phaser_wrap(Math.atan2(b.y, b.x) - a)); function Phaser_wrap(x) { return Math.atan2(Math.sin(x), Math.cos(x)); } }); check('follows it when it moves, between decisions', v < 0.15, v);
  await ev(() => { A.kits.get('silence').bot = (b) => { b.moveToward(b.target.x, b.target.y, 300); return null; }; A.npc.setPosition(350, 320); A.player.setPosition(200, 320); }); let moving = 0; for (let i = 0; i < 6; i++) { await step(10); if ((await ev(() => Math.hypot(A.npc.body.velocity.x, A.npc.body.velocity.y))) > 20) moving++; } check('keeps its own footwork once close enough', moving >= 4, moving);
  await ev(() => { A.kits.get('silence').bot = () => null; }); await step(60); check('an order lapses', await ev(() => A.npc.kitSteer === null));
} else if (part === 'fixes') {
  await fight('romance', 'water', 0);
  const bite = async (dy) => { await ev((dy) => { A.npc.doAI = () => null; A.npc.body.setVelocity(0, 0); A.npc.setPosition(600, 320); A.player.setPosition(300, 320); A.npc.hp = A.npc.maxHp; const K = A.kits.get('romance'); window.D = []; if (!K.hit0) { K.hit0 = K.hit; K.hit = function (o, t, n, ...r) { D.push(n); return this.hit0(o, t, n, ...r); }; } K.side('player').bites = [{ x: 350, y: 320 + dy, vx: 640, vy: 0, traveled: 0, seed: 1 }]; }, dy); await step(40); return ev(() => D[0]); };
  const c = await bite(0), e = await bite(24); check('Love Bite: dead centre is 16, a graze is near 5', c > 15.5 && e < 8 && e >= 5, [c, e]);
  await fight('code', 'water', 0);
  check('Code: If[] shields stop at 60', await ev(() => { const K = A.kits.get('code'); A.player.shieldHp = 0; const seen = []; for (let i = 0; i < 8; i++) { K.runEffect('player', 'shield'); seen.push(A.player.shieldHp); } A.player.shieldHp = 90; K.runEffect('player', 'shield'); seen.push(A.player.shieldHp); return seen.join(); }) === '20,40,60,60,60,60,60,60,90');
  await fight('water', 'forsake', 3);
  // Kept at arm's length: out of the drill's reach, but nearer than the 220px it used to give up at.
  const longest = await ev(() => { let run = 0, most = 0; const g = window.game, sm = g.scene, r = sm.render; sm.render = () => { sm.isProcessing = false; }; for (let i = 0; i < 900; i++) { A.player.hp = A.player.maxHp; A.npc.hp = A.npc.maxHp; const a = Math.atan2(A.player.y - A.npc.y, A.player.x - A.npc.x); A.player.setPosition(Math.max(40, Math.min(920, A.npc.x + Math.cos(a) * 180)), Math.max(60, Math.min(560, A.npc.y + Math.sin(a) * 180))); window.__t += 16; g.loop.step(window.__t); run = A.kits.get('forsake').side('npc').rev ? run + 1 : 0; most = Math.max(most, run); } sm.render = r; return most * 16; });
  check('Forsake: no drill is held forever', longest > 0 && longest < 4000, `${longest}ms`);
} else {
  // Every registered kit's bot, 7 seconds each: nothing throws, it moves, and it does something.
  const [k, of] = arg.split('/').map(Number), ids = await ev(async () => { const s = window.game.scene; s.start('ArenaScene', { elementId: 'fire', enemyElementId: 'water', difficulty: 1 }); return null; }); void ids; await step(6);
  const all = await ev(() => { const K = window.game.scene.getScene('ArenaScene').kits; return [...(K.kits?.values?.() ?? K.list ?? K.all ?? [])].filter((q) => q.bot).map((q) => q.id); });
  if (!all.length) check('found the kits', false);
  for (const id of all.filter((_, i) => i % of === k - 1)) {
    await fight('water', id, 4);
    const r = await ev(() => { let walked = 0, still = 0, worst = 0; const casts = new Set(); A.npc.on('cast', (c) => casts.add(c)); const g = window.game, sm = g.scene, rr = sm.render; sm.render = () => { sm.isProcessing = false; }; let x = A.npc.x, y = A.npc.y, hurt = 0, hp = A.player.hp; for (let i = 0; i < 440 && !A.gameEnded; i++) { const a = i / 50; A.player.setPosition(300 + Math.cos(a) * 90, 320 + Math.sin(a) * 120); hurt += Math.max(0, hp - A.player.hp); A.player.hp = hp = A.player.maxHp; window.__t += 16; g.loop.step(window.__t); const d = Math.hypot(A.npc.x - x, A.npc.y - y); x = A.npc.x; y = A.npc.y; walked += Math.min(d, 20); still = d < 0.3 ? still + 1 : 0; worst = Math.max(worst, still); } sm.render = rr; return { walked: Math.round(walked), stillMs: worst * 16, casts: casts.size, hurt: Math.round(hurt) }; });
    check(id, r.walked > 60 && (r.casts > 0 || r.hurt > 0), r);
  }
}
await browser.close(); console.log(bad ? `${bad} BAD` : 'all good'); process.exit(bad ? 1 : 0);
