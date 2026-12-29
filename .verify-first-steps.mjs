// Headless test of a new player's first hour (FirstSteps, GuideKit) and of the downloads behind the title (LateScenes).
//   CHROME=... LD_LIBRARY_PATH=... node .verify-first-steps.mjs <guide|doors|old|split> [screenshot-dir]
// Any server will do for guide, doors and old (URL, or the dev server on :5173). split needs a production build at URL.
import puppeteer from './node_modules/puppeteer-core/lib/puppeteer/puppeteer-core.js';
const [part = 'guide', SHOTS] = process.argv.slice(2), URL = process.env.URL ?? 'http://localhost:5173';
const browser = await puppeteer.launch({ executablePath: process.env.CHROME, args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'], defaultViewport: { width: 1200, height: 800 }, protocolTimeout: 60000 });
const page = await (await browser.createBrowserContext()).newPage();
let bad = 0;
const check = (name, ok, more = '') => { if (!ok) bad++; console.log(ok ? '✓' : '✗', name, ok ? '' : JSON.stringify(more)); };
page.on('pageerror', (e) => { bad++; console.log('PAGE EXC', (e.stack ?? e.message).split('\n').slice(0, 4).join('\n')); });
const ev = (f, ...a) => page.evaluate(f, ...a);
const boot = async (save) => {
  await page.evaluateOnNewDocument((save) => { if (!sessionStorage.seeded) { sessionStorage.seeded = 1; for (const [k, v] of Object.entries(save)) localStorage.setItem(k, v); } }, save);
  await page.goto(URL, { waitUntil: 'load', timeout: 60000 });
  await page.waitForFunction(() => window.game?.loop.frame > 5, { timeout: 60000 });
};
const own = () => ev(() => { window.game.loop.sleep(); window.__t = performance.now(); });
const step = (n) => ev((n) => { const g = window.game, sm = g.scene, r = sm.render; sm.render = () => { sm.isProcessing = false; }; try { for (let i = 0; i < n; i++) { window.__t += 16; g.loop.step(window.__t); } } finally { sm.render = r; } window.__t += 16; g.loop.step(window.__t); }, n);
const shot = async (n) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${n}.png` }); };
const scenes = () => ev(() => window.game.scene.getScenes(true).map((s) => s.sys.settings.key));
const texts = () => ev(() => { const out = []; const walk = (l) => l.forEach((o) => { if (o.type === 'Text' && o.visible) out.push(o.text); if (o.list) walk(o.list); }); walk((window.game.scene.getScenes(true).find((s) => s.sys.settings.key !== 'CrateScene') ?? window.game.scene.getScene('TitleScene')).children.list); return out.join(' | '); });

if (part === 'guide') {
  await boot({}); await own(); await step(80); await shot('title-new');
  let t = await texts();
  check('the title offers the first fight', t.includes('START HERE'), t);
  check('the other doors are shut', t.includes('Opens after'), t);
  await page.mouse.click(300, 400); await step(30);
  check('clicking it starts the fight', (await scenes()).includes('ArenaScene'), await scenes());
  await step(20); await shot('guide-1');
  const st = () => ev(() => { const a = window.game.scene.getScene('ArenaScene'), g = a.guideKit; return { at: g.at, title: g.title.text, npc: [a.npc.x, a.npc.y], held: g.holdsNpc, hp: a.player.hp, foe: a.npc.hp / a.npc.maxHp }; });
  const from = (await st()).npc;
  const key = async (k, frames = 4) => { await ev((k) => { const a = window.game.scene.getScene('ArenaScene'), q = a[k]; q.isDown = true; q._justDown = true; }, k); await step(2); await ev((k) => { const q = window.game.scene.getScene('ArenaScene')[k]; q.isDown = false; q._justDown = false; }, k); await step(frames); };
  const aim = () => ev(() => { const a = window.game.scene.getScene('ArenaScene'), p = a.input.activePointer; p.updateWorldPoint = () => {}; p.worldX = a.npc.x; p.worldY = a.npc.y; });
  // Walk with the real keyboard state.
  await page.keyboard.down('d'); for (let i = 0; i < 8 && (await st()).at === 0; i++) await step(12); await page.keyboard.up('d'); await step(50);
  check('walking passes the first lesson', (await st()).at === 1, await st());
  await aim();
  // Cooldowns run on the wall clock, which a stepped test outruns.
  const fresh = () => ev(() => { const a = window.game.scene.getScene('ArenaScene'); for (const x of a.player.element.abilities) if (x.cooldown < 5000) a.player.resetCooldown(x.id); });
  for (let i = 0; i < 9 && (await st()).at === 1; i++) { await fresh(); await ev(() => { const p = window.game.scene.getScene('ArenaScene').input.activePointer; p.isDown = true; p.buttons = 1; }); await step(45); }
  await ev(() => { const p = window.game.scene.getScene('ArenaScene').input.activePointer; p.isDown = false; p.buttons = 0; }); await step(50);
  check('three hits pass the second', (await st()).at === 2, await st()); await shot('guide-3');
  for (const [k, n] of [['eKey', 3], ['rKey', 4], ['fKey', 5]]) { await fresh(); await key(k, 60); check(`${k} passes its lesson`, (await st()).at === n, await st()); }
  await key('fKey', 10);
  check('Water has not moved or been worn down', Math.hypot((await st()).npc[0] - from[0], (await st()).npc[1] - from[1]) < 60 && (await st()).foe > 0.9, [from, await st()]);
  await shot('guide-ult'); await key('qKey', 200);
  const s = await st(); check('the ultimate ends the lessons', !s.held, s); check('both start the real fight fresh', s.hp > 0 && s.title === 'NOW BEAT WATER', s);
  const was = s.npc; await step(120); const now = (await st()).npc; check('Water moves now', Math.hypot(now[0] - was[0], now[1] - was[1]) > 10, [was, now]); await shot('guide-fight');
  await ev(() => window.game.scene.getScene('ArenaScene').endGame(true)); await step(90);
  check('the results come up', (await scenes()).includes('GameOverScene'), await scenes()); check('with one way on', (await texts()).includes('CONTINUE'), await texts()); await shot('guide-over');
  await ev(() => window.game.scene.getScene('GameOverScene').scene.start('TitleScene')); await step(90); await shot('title-after');
  t = await texts(); check('Battle is open, and said so', t.includes('BATTLE') && t.includes('NOW OPEN') && !t.includes('START HERE'), t);
} else if (part === 'doors') {
  // The title at each stage, and the way out.
  await boot({ elemental_first_steps: JSON.stringify({ done: false, guided: true, fights: 1, told: 1 }) }); await own();
  const at = async (n) => { await ev((n) => { localStorage.setItem('elemental_first_steps', JSON.stringify({ done: n >= 8, guided: true, fights: n, told: n })); window.game.scene.getScene('TitleScene').scene.restart(); }, n); await step(6);
    return ev(() => window.game.scene.getScene('TitleScene').categories().map((c) => `${c.label}:${c.shut ?? 0}:${c.modes.map((m) => (m.action ? 1 : 0)).join('')}`).join(' ')); };
  const want = { 1: 'HUB:4: BATTLE:0:101 ADVENTURE:2:000 SIEGE:5:00 WORKSHOP:1:000', 3: 'HUB:2: BATTLE:0:101 ADVENTURE:0:101 SIEGE:3:00 WORKSHOP:0:101', 6: 'HUB:0: BATTLE:0:101 ADVENTURE:0:101 SIEGE:0:11 WORKSHOP:0:111', 8: 'HUB:0: BATTLE:0:111 ADVENTURE:0:101 SIEGE:0:11 WORKSHOP:0:111' };
  for (const [n, w] of Object.entries(want)) { const got = await at(Number(n)); check(`after ${n} fights`, got === w, got); }
  await at(1); await step(70); await shot('doors-1'); await page.mouse.click(250, 690); await step(60);
  check('the strip opens everything', (await ev(() => window.game.scene.getScene('TitleScene').categories().every((c) => !c.shut))) && JSON.parse(await ev(() => localStorage.elemental_first_steps)).done); await shot('doors-all');
} else if (part === 'old') {
  await boot({ elemental_save: JSON.stringify({ shards: 40 }) }); await own(); await step(60);
  const t = await texts(); check('a player with a save sees no lessons and no shut doors', !t.includes('START HERE') && !t.includes('Opens after') && t.includes('RANKED'), t);
} else if (part === 'split') {
  // Production build, real clock: what is fetched, and when.
  const got = []; let hold = null, fail = false;
  await page.setRequestInterception(true);
  page.on('request', async (r) => { const f = r.url().split('/').pop(); if (f.endsWith('.js')) got.push(f); if (fail && f.startsWith('all-')) { await hold; await r.abort(); return; } if (hold && f.startsWith('game-')) await hold; await r.continue(); });
  let free; hold = new Promise((r) => { free = r; });
  await page.evaluateOnNewDocument(() => { if (!localStorage.elemental_save) localStorage.elemental_save = '{"shards":40}'; });
  await page.goto(URL, { waitUntil: 'domcontentloaded' });
  await new Promise((r) => setTimeout(r, 3500)); await shot('split-title');
  check('the title is up while the game is still on its way', !(await ev(() => !!window.game)) && await ev(() => !!document.querySelector('canvas')), got);
  fail = true; await page.mouse.click(1100, 480); await new Promise((r) => setTimeout(r, 900)); await shot('split-wait');
  check('a door opened early says LOADING', await ev(() => document.body.textContent.includes('LOADING')));
  free(); await page.waitForFunction(() => document.body.textContent.includes('COULD NOT LOAD'), { timeout: 20000 }).then(() => check('a failed download offers a reload', true), () => check('a failed download offers a reload', false));
  await shot('split-failed'); fail = false; hold = null; got.length = 0;
  await Promise.all([page.waitForNavigation({ waitUntil: 'load', timeout: 20000 }), page.mouse.click(600, 400)]);
  await page.waitForFunction(() => window.game?.loop.frame > 5, { timeout: 40000 }); await new Promise((r) => setTimeout(r, 1500));
  check('the isles are not fetched for the title', !got.some((f) => f.startsWith('all-')), got);
  await page.mouse.click(1100, 480); await page.waitForFunction(() => window.game.scene.isActive('HubScene'), { timeout: 30000 }).then(() => check('the Hub opens once the isles are in', true), () => check('the Hub opens once the isles are in', false));
  check('and the isles were fetched for it', got.some((f) => f.startsWith('all-')), got); await new Promise((r) => setTimeout(r, 1500)); await shot('split-hub');
}
await browser.close();
console.log(bad ? `${bad} BAD` : 'all good'); process.exit(bad ? 1 : 0);
