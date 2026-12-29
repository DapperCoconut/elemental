// Headless check of the ability tray: starts a match with every element, reads what each card shows, and
// spends charges on the elements that store them. Needs the dev server on :5173.
//   CHROME=/path/to/chrome-headless-shell LD_LIBRARY_PATH=... node .verify-tray.mjs [shard/of] [screenshot-dir] [element,element]
//   ... node .verify-tray.mjs forms [screenshot-dir]     upgrades, renamed cards, Mirror's copies and Splice's half cards
import puppeteer from './node_modules/puppeteer-core/lib/puppeteer/puppeteer-core.js';
const FORMS = process.argv[2] === 'forms';
const [shard, of] = (FORMS ? '1/1' : process.argv[2] ?? '1/1').split('/').map(Number);
const SHOTS = process.argv[3] || null;
const ONLY = process.argv[4]?.split(',');
const browser = process.env.CHROME
  ? await puppeteer.launch({ executablePath: process.env.CHROME, args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'], defaultViewport: { width: 1440, height: 960 }, protocolTimeout: 120000 })
  : await puppeteer.connect({ browserURL: 'http://127.0.0.1:9222', defaultViewport: { width: 1440, height: 960 } });
const page = await browser.newPage();
const errors = [];
let now = 'boot';
page.on('pageerror', (e) => { errors.push(`${now}: ${e.message}`); console.log('PAGE EXC', now, (e.stack ?? e.message).split('\n').slice(0, 5).join('\n')); });
await page.goto(process.env.URL ?? 'http://localhost:5173', { waitUntil: 'load', timeout: 90000 });
await page.waitForFunction(() => window.game && window.game.loop.frame > 5, { timeout: 90000 });
await page.evaluate(() => { window.game.loop.sleep(); window.__t = performance.now(); });
const step = (n, draw = false) => page.evaluate((n, draw) => {
  const sm = window.game.scene, render = sm.render;
  if (!draw) sm.render = () => {};
  try { for (let i = 0; i < n; i++) { window.__t += 16; window.game.loop.step(window.__t); } } finally { sm.render = render; }
}, n, draw);
const read = () => page.evaluate(() => window.game.scene.getScene('ArenaScene').abilityBars.map((b) => ({
  id: b.abilityId, name: b.lbl.text, tags: b.face.shownTags.join('+'),
  charges: b.charges ? `${b.charges.have}/${b.charges.max}` : '', fill: +(b.fill.width / b.maxWidth).toFixed(2),
})));
const shot = async (name) => { if (!SHOTS) return; await step(1, true); const v = page.viewport(); await page.screenshot({ path: `${SHOTS}/${name}.png`, clip: { x: 0, y: v.height * 0.9, width: v.width, height: v.height * 0.1 } }); };

async function start(el, foe = 'fire') {
  await page.evaluate((el, foe) => {
    for (const s of window.game.scene.getScenes(true)) window.game.scene.stop(s.sys.settings.key);
    window.game.scene.start('ArenaScene', { elementId: el, enemyElementId: foe, difficulty: 0 });
  }, el, foe);
  await step(20);
  await page.evaluate(() => { window.game.scene.getScene('ArenaScene').npc.doAI = () => null; });
}

/** Element → card that must report charges at the start of a match, and how many. */
const STORED = {
  hunt: ['hunt-blast', 2], light: ['blink', 2], magma: ['magma-blunder', 2], passion: ['passion-holy-water', 2], tempest: ['tempest-gale', 2],
  friction: ['fric-eight', 2], alcohol: ['alcohol-molotov', 2], dream: ['dream-sandmen', 30], slime: ['venom-inject', 3],
};
// (Subterfuge's Spray is left out: it starts at 25 of 50 on purpose.)
const all = FORMS ? [] : ONLY ?? await page.evaluate(async () => Object.keys((await import('/src/data/ElementRoster.ts')).ELEMENT_DATA_MAP));
let bad = 0;
for (const el of all.filter((_, i) => i % of === shard - 1)) {
  now = el;
  await start(el);
  const cards = await read();
  console.log(`${el}: ${cards.map((c) => `${c.name.replace(/\s+/g, ' ')}${c.tags ? ` [${c.tags}]` : ''}${c.charges ? ` <${c.charges}>` : ''}`).join(' | ')}`);
  await shot(el);
  const want = STORED[el];
  if (!want) continue;
  const card = (list) => list.find((c) => c.id === want[0]);
  const before = card(cards);
  if (before?.charges !== `${want[1]}/${want[1]}` || before.fill !== 1) { bad++; console.log(`  ✗ ${want[0]} should start full at ${want[1]}`, before); continue; }
  // Spend one, by the key a player would press.
  await page.evaluate((id) => {
    const sc = window.game.scene.getScene('ArenaScene'), ab = sc.playerElement.abilities.find((a) => a.id === id);
    if (ab.displayKey === 'Click') { const p = sc.input.activePointer; p.x = p.worldX = 700; p.y = p.worldY = 300; p.isDown = true; p.buttons = 1; } else {
      const k = sc[`${ab.displayKey.toLowerCase()}Key`]; k.isDown = true; k._justDown = true; }
  }, want[0]);
  await step(3);
  await page.evaluate(() => { const sc = window.game.scene.getScene('ArenaScene'); const p = sc.input.activePointer; p.isDown = false; p.buttons = 0; for (const k of ['e', 'r', 'f', 'q']) { sc[`${k}Key`].isDown = false; sc[`${k}Key`]._justDown = false; } });
  await step(4);
  const after = card(await read());
  const ok = Number(after.charges.split('/')[0]) < want[1] && after.fill < 1;
  if (!ok) bad++;
  console.log(ok ? '  ✓' : '  ✗', `${want[0]} ${before.charges} → ${after.charges}, fill ${after.fill}`);
  await shot(`${el}-spent`);
}
const expect = async (name, id, tags, charges = '') => {
  const c = (await read()).find((x) => x.id === id);
  const ok = c && c.tags === tags && c.charges === charges;
  if (!ok) bad++;
  console.log(ok ? '  ✓' : '  ✗', name, JSON.stringify(c));
};
const arena = (src) => page.evaluate((src) => { const sc = window.game.scene.getScene('ArenaScene'); return void new Function('sc', src)(sc); }, src);
if (FORMS) {
  now = 'upgrade'; await start('hunt');
  await expect('Blast without Mine Blast', 'hunt-blast', '', '2/2');
  await arena("sc.activeUpgrades = ['e']"); await step(40);
  await expect('Mine Blast adds HOLD', 'hunt-blast', 'hold', '2/2');
  await shot('forms-hunt');
  now = 'eclipse'; await start('eclipse');
  await arena("sc.kits.get('eclipse').side('player').form = 'moon'"); await step(3);
  await expect('Lunar Cleave', 'ecl-strike', 'rmb+hold'); await expect('Mask of Dusk', 'ecl-mask', '');
  now = 'atom'; await start('atom'); await expect('Atom click', 'atom-click', 'hold'); await shot('forms-atom');
  now = 'time'; await start('sand');
  for (const [era, tags, ch] of [[1, 'recast', ''], [3, 'hold', ''], [10, '', '3/3']]) {
    await arena(`sc.kits.get('sand').sides.player.era = ${era}`); await step(3);
    await expect(`Time era ${era}`, 'time-strike', tags, ch);
  }
  await shot('forms-future');
  now = 'mirror'; await start('mirror', 'hunt');
  await arena("sc.kits.get('mirror').choose('player', { el: 'hunt', id: 'hunt-blast', slot: 'e' })"); await step(3);
  await expect('Copied Blast', 'mir-slam', '', '2/2');
  await arena("sc.kits.get('mirror').choose('player', { el: 'hunt', id: 'hunt-trail', slot: 'f' }); sc.kits.get('mirror').addAlteration('player', 'twin')"); await step(3);
  await expect('Twin Pane on a copy', 'mir-slam', '', '2/2'); await shot('forms-mirror');
  now = 'growth'; await start('growth');
  await arena("const k = sc.growthKit; k.hasSweating = () => true; k.fighterBody.sweatR = 2; k.fighterBody.sweatF = 3"); await step(2);
  await expect('Virus with Sweating', 'growth-virus', '', '2/3'); await shot('forms-growth');
}
// Splice reads its loadout from the save, so this part runs only in a throwaway browser, never in a real one.
if (FORMS && process.env.CHROME) {
  now = 'splice';
  await page.evaluate(async () => {
    const P = await import('/src/data/PlayerData.ts');
    (await import('/src/data/CheatSave.ts')).createCheatSave(); (await import('/src/data/Cheats.ts')).setCheatMode(true); const want = { click: 'magma', e: 'hunt', r: 'plasma', f: 'friction', q: 'fire' };
    for (const [k, el] of Object.entries(want)) P.setQuantumSlot(k, el);
  });
  await start('quantum');
  await expect('Splice carrying Blast', 'hunt-blast', '', '2/2'); await expect('Splice carrying Blunderblast', 'magma-blunder', '', '2/2');
  await arena("sc.children.list.filter((o) => o.depth === 24 && o.type === 'Graphics').forEach((o) => o.setAlpha(0))"); await shot('forms-splice');
}
console.log(bad || errors.length ? `FAILED: ${bad} bad, ${errors.length} errors` : 'OK');
if (process.env.CHROME) await browser.close(); else await page.close();
process.exit(bad || errors.length ? 1 : 0);
