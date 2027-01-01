// The Hunter's Journal with a real mouse: photographs open and shut, stay shut in a fight, and leave the arena as they found it.
//   OUT=/dir node .verify-journal.mjs        (dev server on :5173)
//   PART=mouse,pages,combos,affinity,gift         just those
import puppeteer from './node_modules/puppeteer-core/lib/puppeteer/puppeteer-core.js';
const OUT = process.env.OUT, browser = await puppeteer.launch({
  executablePath: process.env.HOME + '/.cache/ms-playwright/chromium_headless_shell-1228/chrome-headless-shell-linux64/chrome-headless-shell',
  args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'], defaultViewport: { width: 960, height: 640 }, protocolTimeout: 60000,
});
let bad = 0;
const check = (name, ok, more = '') => { if (!ok) bad++; console.log(ok ? 'ok ' : 'BAD', name, more); };
/** Each part has a browser profile of its own, so they run side by side. */
async function part(name, cheat, body) {
if (process.env.PART && !process.env.PART.split(',').includes(name)) return;
const page = await (await browser.createBrowserContext()).newPage(), errs = [];
page.on('pageerror', (e) => errs.push(e.message));
const live = () => page.evaluate(() => window.game.scene.getScenes(true).map((s) => s.scene.key));
const step = (n) => page.evaluate((n) => { for (let i = 0; i < n; i++) { window.__draw = i === n - 1; window.__t += 16; window.game.loop.step(window.__t); } }, n);
const click = async (x, y) => { await page.mouse.move(x, y); await step(2); await page.mouse.down(); await step(2); await page.mouse.up(); await step(4); };
const key = async (k) => { await page.keyboard.down(k); await step(2); await page.keyboard.up(k); await step(4); };
const journal = async () => { await page.evaluate(async () => { (await import('/src/quests/QuestHotkey.ts')).openQuestLog(window.game, 'hunter'); }); for (let i = 0; i < 6; i++) { await step(4); await new Promise((r) => setTimeout(r, 120)); } };
try {
  // The game's own copy of a module: once a file has been edited the dev server adds ?t= to its URL, and a plain import is a second copy.
  await page.evaluateOnNewDocument(() => {
    performance.setResourceTimingBufferSize(9999); // It stops at 250 files otherwise.
    window.__own = (file) => import(performance.getEntriesByType('resource').map((r) => r.name).find((u) => u.includes(file)) ?? file);
  });
  await page.goto('http://localhost:5173', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForFunction(() => window.game?.scene.getScenes(true).some((s) => s.scene.key === 'TitleScene'), { timeout: 60000 });
  await page.evaluate(async (cheat) => {
    if (cheat === true) { (await import('/src/data/CheatSave.ts')).createCheatSave(); (await import('/src/data/Cheats.ts')).setCheatMode?.(true); }
    else if (cheat !== 'new') localStorage.setItem('elemental_quests', JSON.stringify({ hunt: { open: true, done: 3 } }));
    const g = window.game, d0 = Date.now(), t0 = (window.__t = g.loop.now); g.loop.raf.stop(); g.loop.smoothStep = false; Date.now = () => d0 + (window.__t - t0);
    const sm = g.scene, r = sm.render.bind(sm); window.__draw = true; sm.render = (x) => { if (window.__draw) r(x); };
  }, cheat);
  await body({ page, live, step, click, key, journal });
  check(`${name}: no errors`, !errs.length, errs.slice(0, 2).join(' | '));
} catch (e) { bad++; console.log('BAD', name, e.message.slice(0, 400), errs[0] ?? ''); }
}

const FIRST = [204, 288]; // the fireball photograph
const mouse = part('mouse', true, async ({ page, live, step, click, key, journal }) => {
  const save = () => page.evaluate(() => JSON.stringify(Object.fromEntries(Object.entries(localStorage).sort())));
  await journal();
  if (OUT) await page.screenshot({ path: OUT + '/page.png' });
  const before = await save();
  await click(...FIRST);
  check('a photograph opens the preview', (await live()).join() === 'ArenaScene,JournalPreviewScene', (await live()).join());
  const seen = () => page.evaluate(() => { const all = window.game.scene.scenes, i = all.findIndex((s) => s.scene.key === 'ArenaScene'); return all.slice(i).filter((s) => s.sys.isVisible() && s.sys.settings.status >= 5 && s.sys.settings.status <= 7).map((s) => s.scene.key).join(); });
  check('nothing is drawn over the fight', (await seen()) === 'ArenaScene,JournalPreviewScene', await seen());
  await step(150);
  // The real mouse and keys must not reach the fight.
  const at = await page.evaluate(() => { const p = window.game.scene.getScene('ArenaScene').player; return [p.x, p.y]; });
  await page.keyboard.down('w'); await page.mouse.move(500, 100); await step(30); await page.keyboard.up('w');
  const y = await page.evaluate(() => window.game.scene.getScene('ArenaScene').player.y);
  check('real keys do not reach it', Math.abs(y - at[1]) < 1, `y ${at[1]} -> ${y}`);
  await step(40);
  if (OUT) await page.screenshot({ path: OUT + '/preview.png' });
  await step(400); // Round again at least once.
  await key('Escape'); await step(5);
  check('ESC goes back to the journal, not past it', (await live()).join() === 'QuestLogScene', (await live()).join());
  await click(...FIRST); await step(40); await click(20, 320); await step(5);
  check('a click outside goes back', (await live()).join() === 'QuestLogScene', (await live()).join());
  await click(...FIRST); await step(40); await key('Tab'); await step(5);
  check('TAB goes back', (await live()).join() === 'QuestLogScene', (await live()).join());
  // Over a menu that is drawn above the arena.
  await key('Escape'); await page.evaluate(() => window.game.scene.getScenes(true)[0].scene.start('QuestScene', {})); await step(20);
  await journal(); await click(...FIRST); await step(68);
  check('nor from the Quest Board', (await seen()) === 'ArenaScene,JournalPreviewScene', await seen());
  if (OUT) await page.screenshot({ path: OUT + '/preview-board.png' });
  await key('Escape'); await step(5);
  const back = await page.evaluate(() => window.game.scene.scenes.filter((s) => s.sys.isVisible() && (s.sys.isActive() || s.sys.isPaused())).map((s) => s.scene.key).join());
  check('and everything comes back', back === 'QuestScene,QuestLogScene', back);
  check('nothing was saved', (await save()) === before);
  await key('Escape');
  // A normal fight afterwards.
  await page.evaluate(() => window.game.scene.getScenes(true)[0].scene.start('ArenaScene', { elementId: 'fire', enemyElementId: 'water', difficulty: 1 })); await step(20);
  const fight = await page.evaluate(async () => { const a = window.game.scene.getScene('ArenaScene'), lock = await window.__own('/src/data/ProgressLock.ts'); return { show: a.showcase, cam: [a.cameras.main.x, a.cameras.main.width, a.cameras.main.scrollX], input: a.input.enabled, kb: a.input.keyboard.enabled, own: Object.hasOwn(a.input, 'activePointer'), locked: lock.isProgressLocked(), ups: a.activeUpgrades.length, ult: a.player.ultChargeEnabled, y: a.player.y }; });
  check('the next fight is a normal one', !fight.show && fight.cam.join() === '0,1920,0' && fight.input && fight.kb && !fight.own && !fight.locked && fight.ups === 5 && fight.ult, JSON.stringify(fight));
  await page.keyboard.down('w'); await step(30); await page.keyboard.up('w');
  check('and the real keys work in it', (await page.evaluate(() => window.game.scene.getScene('ArenaScene').player.y)) < fight.y - 30);
  await journal();
  if (OUT) await page.screenshot({ path: OUT + '/page-fight.png' });
  await click(...FIRST);
  check('photographs stay shut in a fight', (await live()).join() === 'QuestLogScene', (await live()).join());
  await key('Escape'); await step(5);
  check('and the fight goes on', (await live()).join() === 'ArenaScene', (await live()).join());
});

const shot = (page, n) => (OUT ? page.screenshot({ path: `${OUT}/${n}.png` }) : null);
const texts = (page) => page.evaluate(() => { const out = []; const walk = (o) => { if (o.type === 'Text') out.push(o.text); (o.list ?? []).forEach(walk); }; window.game.scene.getScene('QuestLogScene').children.list.forEach(walk); return out.join(' | '); });

// A new player: Fire is known, nothing has been bought or landed.
const pages = part('pages', false, async ({ page, live, step, click, key, journal }) => {
  await journal();
  let t = await texts(page);
  check('abilities are written', t.includes('Fireball') && t.includes('Flame Nuke'));
  await click(204, 225); await step(4); t = await texts(page);
  check('a red pin has the full text', t.includes('Rate of fire') && !/perk/i.test(t)); await shot(page, 'note');
  await key('Escape');
  check('ESC puts the note down and keeps the book open', (await live()).join() === 'QuestLogScene' && !(await texts(page)).includes('Rate of fire'));
  await page.keyboard.press('d'); await step(8); await shot(page, 'turning'); await step(30); t = await texts(page);
  check('D turns to the upgrades, all unwritten', t.includes('Upgrades') && t.includes('Buy the E upgrade') && !t.includes('Propulsion')); await shot(page, 'upgrades-locked');
  await click(870, 545); await step(30); t = await texts(page);
  check('the corner turns to mastery and combos', t.includes('Mastery') && t.includes('Combos') && t.includes('Finish the mastery') && !t.includes('One, Two')); await shot(page, 'combos-locked');
  await click(755, 293); await step(4); t = await texts(page);
  check('a grey pin hints and does not name it', t.includes('What if you were leaving') && !t.includes('One, Two')); await shot(page, 'hint');
  await key('Escape'); await page.keyboard.press('d'); await step(30); await page.keyboard.press('d'); await step(30);
  check('it stops at the last page', (await live()).join() === 'QuestLogScene' && !(await texts(page)).includes('Mastery'));
  await page.evaluate(async () => { (await import('/src/data/PlayerData.ts')).purchaseUpgrade('fire', 'e'); });
  for (let i = 0; i < 2; i++) { await page.keyboard.press('a'); await step(30); await new Promise((r) => setTimeout(r, 200)); } await step(4);
  check('buying an upgrade writes it', (await texts(page)).includes('Propulsion'));
});

// Every combo, played by its own script with the save switched on.
const combos = part('combos', false, async ({ page, step, journal }) => {
  const ids = ['one-two', 'furnace', 'sunstruck', 'molten', 'getaway'], have = () => page.evaluate(() => JSON.parse(localStorage.getItem('elemental_journal') ?? '{"combos":[]}').combos.join());
  const run = async (id, locked) => { await page.evaluate(async (id, locked) => {
    const m = window.game.scene, lock = await window.__own('/src/data/ProgressLock.ts'); m.stop('JournalPreviewScene'); m.stop('ArenaScene'); m.start('JournalPreviewScene', { id: 'fire:' + id, from: 'TitleScene' });
    for (let i = 0; i < 3; i++) { window.__draw = false; window.__t += 16; window.game.loop.step(window.__t); } if (!locked) lock.setProgressLocked(false);
  }, id, locked); const len = await page.evaluate(() => window.game.scene.getScene('JournalPreviewScene').show.script.length); await step(Math.floor((len - 100) / 16)); };
  await run('one-two', true);
  check('a preview writes nothing', (await have()) === '', await have());
  for (const x of ['up-click', 'up-f', 'fireball', 'flame-nuke', 'up-q']) await run(x, false);
  check('single moves are not combos', (await have()) === '', await have());
  let want = [];
  for (const id of ids) { await run(id, false); want.push('fire:' + id); check(`${id} is written when landed`, (await have()) === want.join(), await have()); }
  await page.evaluate(() => { const m = window.game.scene; m.stop('JournalPreviewScene'); m.stop('ArenaScene'); m.getScene('TitleScene').sys.setVisible(true); }); await step(4);
  await journal(); await page.keyboard.press('d'); await step(30); await page.keyboard.press('d'); await step(30); await new Promise((r) => setTimeout(r, 300)); await step(5); await shot(page, 'combos-landed');
  check('and is on the page', (await texts(page)).includes('One, Two') && (await texts(page)).includes('Furnace'));
});
// What Fire deals with Flame Affinity lit, against the same moves without it.
const affinity = part('affinity', false, async ({ page, step }) => {
  // The game's own script object, to be rewritten for each case.
  await page.evaluate(() => { window.game.scene.start('JournalPreviewScene', { id: 'fire:up-f', from: 'TitleScene' }); }); await step(3);
  await page.evaluate(() => { window.__script = window.game.scene.getScene('JournalPreviewScene').show.script; });
  const hits = async (steps, lit, extra = {}) => {
    const script = { you: [540, 330], foe: [600, 300], length: 9e5, photo: { at: 0, x: 0, y: 0, w: 1 }, upgrades: ['f', ...(extra.upgrades ?? [])], binds: extra.binds, steps: [{ at: 50, aim: 'foe' }, ...(lit ? [{ at: 200, press: 'F' }] : []), ...steps] };
    await page.evaluate((script) => { Object.assign(window.__script, { binds: undefined }, script); const s = window.game.scene; s.stop('JournalPreviewScene'); s.stop('ArenaScene'); s.start('JournalPreviewScene', { id: 'fire:up-f', from: 'TitleScene' }); }, script);
    // In turns: a page that never gets to draw between fights locks up.
    await step(3);
    await page.evaluate(() => { window.__out = []; window.game.scene.getScene('ArenaScene').npc.on('damaged', (n) => window.__out.push(Math.round(n))); });
    for (let ms = extra.ms ?? 4500; ms > 0; ms -= 1500) await step(94);
    return page.evaluate(() => window.__out);
  };
  const cases = {
    Fireball: [[{ at: 600, press: 'Click' }], [20]], 'Flame Dash': [[{ at: 600, press: 'E' }], [18]], 'Pressure Bomb': [[{ at: 600, press: 'R' }], [32]], 'Flame Nuke': [[{ at: 600, press: 'Q' }], [80]],
    'the burn': [[{ at: 600, press: 'Click' }], [20, 3, 3, 3, 3, 3, 3], { upgrades: ['click'] }], Molten: [[{ at: 600, press: 'C' }, { at: 1500, press: 'Click' }], [30, 5, 5, 5], { upgrades: ['click'], binds: { shift: 'heatwave' }, ms: 5500 }],
  };
  for (const [name, [steps, want, extra]] of Object.entries(cases)) {
    // The doubled hits can set off mastery's bomblets; only the ones the move itself makes are compared.
    const off = await hits(steps, false, extra), on = await hits(steps, true, extra), first = extra?.binds ? on.filter((n) => n !== 24) : on;
    check(`${name} doubles once`, off.join() === want.join() && first.join() === want.map((n) => n * 2).join(), `${off} -> ${on}`);
  }
  const split = await hits([{ at: 600, press: 'R' }], true, { upgrades: ['r'] }), trail = await hits([{ at: 600, press: 'E' }], true, { upgrades: ['e'] }), charge = await hits([{ at: 600, press: 'Q' }], true, { upgrades: ['q'], ms: 5500 });
  check('Cluster Bomb', split[0] === 64 && split.length > 1 && split.slice(1).every((n) => n === 24), split.join());
  check('Propulsion', trail.includes(36) && trail.length > 1 && trail.filter((n) => n !== 36).every((n) => n >= 10 && n <= 16), trail.join());
  check('Flame Charge', charge.join() === '160', charge.join());
});
// A new player, led by the exclamation marks to the hunter, who hands the journal over.
const gift = part('gift', 'new', async ({ page, live, step, click, key }) => {
  const shot = async (n) => { if (OUT) await page.screenshot({ path: `${OUT}/gift-${n}.png` }); };
  const texts = (k) => page.evaluate((k) => { const out = [], walk = (o) => { if (o.list) o.list.forEach(walk); else if (o.type === 'Text' && o.visible) out.push(o.text); }; window.game.scene.getScene(k).children.list.forEach(walk); return out.join('|'); }, k);
  const marks = () => page.evaluate(() => { const all = [], walk = (o) => { if (o.type === 'Container') { if (o.name === 'alert') all.push(o); o.list.forEach(walk); } }; window.game.scene.getScene('TitleScene').children.list.forEach(walk); return all.filter((o) => { let p = o; while (p) { if (!p.visible) return false; p = p.parentContainer; } return true; }).length; });
  const settle = async () => { for (let i = 0; i < 6; i++) { await step(12); await new Promise((r) => setTimeout(r, 80)); } };
  const title = async () => { await page.evaluate(() => window.game.scene.getScenes(true)[0].scene.start('TitleScene')); await settle(); };
  // Three fights in: the Quests door has just opened (`FirstSteps.ts`).
  await page.evaluate(() => localStorage.setItem('elemental_first_steps', JSON.stringify({ done: false, guided: true, fights: 3, told: 3 })));
  await title(); await shot('title');
  check('a mark on the title', (await marks()) === 1, `${await marks()}`);
  await key('Tab'); await settle(); await click(400, 60); await shot('tab');
  check('the TAB menu says where to go', (await texts('QuestLogScene')).includes('Talk to the hunter'));
  await key('Tab'); await settle();
  await click(700, 200); await settle(); await shot('adventure');
  check('and one on Quests', (await marks()) === 1 && (await texts('TitleScene')).includes('The hunter has something for you'), `${await marks()}`);
  await click(800, 400); await settle(); await shot('board');
  check('the board opens', (await live()).join() === 'QuestScene', (await live()).join());
  const owned = () => page.evaluate(() => JSON.parse(localStorage.getItem('elemental_quests') ?? '{}').hunt?.journal === true);
  check('nothing given yet', !(await owned()));
  await click(310, 330); await settle(); await shot('handed');
  check('talking gives it', (await owned()) && (await texts('QuestScene')).includes('OPEN IT'));
  await click(382, 508); await settle(); await shot('open');
  check('OPEN IT opens it', (await live()).join() === 'QuestLogScene' && (await texts('QuestLogScene')).includes('Fireball'), (await live()).join());
  await key('Escape'); await settle();
  check('and back at the counter', (await live()).join() === 'QuestScene' && (await texts('QuestScene')).includes('Fresh Tracks') && !(await texts('QuestScene')).includes('OPEN IT'));
  await key('Escape'); await settle(); await click(310, 330); await settle();
  check('given only once', !(await texts('QuestScene')).includes('OPEN IT'));
  await title(); await shot('after');
  check('no mark after', (await marks()) === 0, `${await marks()}`);
  await click(700, 200); await settle();
  check('nor on Quests', (await marks()) === 0 && (await texts('TitleScene')).includes('Eight quest givers'));
});
await Promise.all([mouse, pages, combos, affinity, gift]);
await browser.close();
process.exit(bad ? 1 : 0);
