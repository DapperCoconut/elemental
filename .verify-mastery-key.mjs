// Headless test: every element's mastery ability is on C and takes nothing away from R, F and Q.
// Needs the dev server, and Chrome on :9222 or a local shell in CHROME.
//   node .verify-mastery-key.mjs [shard/of | element ids…]     e.g. `1/4`. BOTS=1 runs Nightmare bots instead. Shards share nothing: run them side by side.
import puppeteer from 'puppeteer-core';
const URL = process.env.URL ?? 'http://localhost:5173';
const defaultViewport = { width: 1280, height: 800 };
const browser = process.env.CHROME
  ? await puppeteer.launch({ executablePath: process.env.CHROME, defaultViewport, args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'] })
  : await puppeteer.connect({ browserURL: 'http://127.0.0.1:9222', defaultViewport });
const page = await browser.newPage();
const errors = [];
page.on('pageerror', (e) => { errors.push(e.message); console.log('PAGE EXC', e.message, (e.stack || '').split('\n').slice(1, 4).join(' | ')); });
await page.goto(URL, { waitUntil: 'load', timeout: 60000 });
await page.waitForFunction(() => window.game && window.game.loop.frame > 5, { timeout: 60000 });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
await sleep(800);
const all = await page.evaluate(async () => {
  const M = await import('/src/data/Mastery.ts');
  return Object.keys(M.MASTERY_DEFS).map((id) => [id, M.getBindableEnhancements(id).map((e) => e.id)]).filter(([, b]) => b.length);
});
// Kits check that a mastery is finished as well as switched on, so play on the cheat save (this browser profile only).
await page.evaluate(async () => {
  const Cheats = await import('/src/data/Cheats.ts'), C = await import('/src/data/CheatSave.ts');
  C.createCheatSave(); Cheats.setCheatMode(true);
});
const args = process.argv.slice(2);
const shard = /^(\d+)\/(\d+)$/.exec(args[0] ?? '');
const mine = shard ? all.filter((_, i) => i % +shard[2] === +shard[1] - 1) : args.length ? all.filter(([id]) => args.includes(id)) : all;
let failed = 0;
const check = (name, ok, detail = '') => { if (!ok) failed++; console.log(ok ? '  ✓' : '  ✗', name, detail); };

async function match(el, mastery) {
  await page.evaluate(async (el, mastery) => {
    if (window.__realNow) Date.now = window.__realNow;
    const PD = await import('/src/data/PlayerData.ts');
    PD.setMasteryEnabled(el, mastery);
    for (const s of window.game.scene.getScenes(true)) window.game.scene.stop(s.sys.settings.key);
    window.game.loop.wake();
    window.game.scene.start('ArenaScene', { elementId: el, enemyElementId: 'fire', difficulty: 0 });
  }, el, mastery);
  await sleep(350);
  return page.evaluate(() => {
    window.game.loop.sleep();
    window.__t = performance.now();
    window.__realNow ??= Date.now;
    const at = window.__realNow.call(Date), t0 = window.__t;
    Date.now = () => at + (window.__t - t0);
    const sc = window.__sc = window.game.scene.getScene('ArenaScene');
    const step = window.__step = (n) => { window.game.scene.render = () => { window.game.scene.isProcessing = false; }; for (let i = 0; i < n; i++) { window.__t += 16; window.game.loop.step(window.__t); } delete window.game.scene.render; };
    step(5);
    sc.npc.doAI = () => { sc.npc.body?.setVelocity(0, 0); return null; };
    sc.npc.maxHp = sc.npc.hp = 5000; sc.player.maxHp = Math.max(sc.player.maxHp, 100);
    sc.npc.setPosition(560, 320); sc.player.setPosition(sc.elementId === 'space' ? 150 : 380, 320); // Thousand Paths wants a wall in reach
    sc.player.ultCharge = 99999;
    const p = sc.input.activePointer; p.updateWorldPoint = () => {}; p.worldX = 545; p.worldY = 320;
    window.__calls = [];
    const cast = sc.player.castAbility.bind(sc.player);
    sc.player.castAbility = (id, ctx) => { const ok = cast(id, ctx); window.__calls.push(id); return ok; };
    const say = sc.broadcastMasteryCast?.bind(sc);
    if (say) sc.broadcastMasteryCast = (...a) => { window.__said.push(a[0]); return say(...a); };
    window.__said = [];
    window.__press = (name, hold) => {
      const k = sc.input.keyboard.addKey(name);
      const ev = { timeStamp: window.__t, preventDefault() {}, altKey: false, ctrlKey: false, shiftKey: false, metaKey: false, location: 0, repeat: 0 };
      k.onDown(ev); step(hold); k.onUp({ ...ev, timeStamp: window.__t });
    };
    step(20);
    return sc.abilityBars.map((b) => b.abilityId + '|' + (b.lbl?.text ?? ''));
  });
}
const pressBase = () => page.evaluate(() => ['R', 'F', 'Q'].map((k) => {
  window.__calls = [];
  window.__press(k, 4); window.__step(4);
  return `${k}:${[...new Set(window.__calls)].join('+')}`;
}).join(' '));

// The ones whose card does not dip at once, or that need something on the field: [kit, the call C must reach, what it leaves behind].
// No third entry: the ability refuses without a cell, a plant, a grave, a drone or banked acid, so reaching the kit is all there is to see.
const PROBE = {
  slime: ['slimeKit', 'tryShed'], marrow: ['marrowKit', 'tryBrainstem'], life: ['lifeKit', 'tryCastReap'], soul: ['soulKit', /grave/i],
  magnet: ['magnetKit', 'tryMagLev', (k) => k.sides.player.maglevAt > 0], psychic: ['psychicKit', 'beginPremove', () => true],
  dream: ['dreamKit', 'handleBoxKey', (k) => k.boxLastAt.player > 0], passion: ['passionKit', 'tryArk', (k) => k.arks.length > 0],
  oil: ['oilKit', 'trySummonTurret'], illusion: ['illusionKit', 'tryMasquerade', (k) => k.sides.player.masked],
  radiation: ['radiationKit', 'tryTestDummy', (k) => k.side('player').dummyAt > 0], fortune: ['fortuneKit', 'tryPain', (k) => k.side('player').painAt > 0],
  fate: ['fateKit', 'handleFormKey', (k) => k.weaver.isActive('player')],
  gluttony: ['gluttony', 'updateWall', (k) => k.wall.walls.player.upAt > 0],
  gravity: ['gravity', 'startPlacing', (k) => !!k.side('player').placing], sound: ['soundKit', 'tryPiano', (k) => !!k.sides.player.piano],
};

if (process.env.BOTS) {
  // A Nightmare bot keeps all five of its own abilities and plays the mastery one as well.
  for (const [el] of mine) {
    const n = errors.length;
    const r = await page.evaluate(async (el) => {
      if (window.__realNow) Date.now = window.__realNow;
      const { buildNpcLoadout } = await import('/src/data/NpcLoadout.ts');
      for (const s of window.game.scene.getScenes(true)) window.game.scene.stop(s.sys.settings.key);
      window.game.loop.wake();
      window.game.scene.start('ArenaScene', { elementId: 'fire', enemyElementId: el, difficulty: 5, npcLoadout: buildNpcLoadout(el, 5) });
      await new Promise((r) => setTimeout(r, 400));
      window.game.loop.sleep();
      window.__t = performance.now(); window.__realNow ??= Date.now;
      const at = window.__realNow.call(Date), t0 = window.__t; Date.now = () => at + (window.__t - t0);
      const sc = window.game.scene.getScene('ArenaScene'), seen = {};
      const cast = sc.npc.castAbility.bind(sc.npc);
      sc.npc.castAbility = (id, c) => { const ok = cast(id, c); if (ok) seen[id] = (seen[id] ?? 0) + 1; return ok; };
      // Phaser clears isProcessing in render; left set, a scene launched mid-step (Respite, on a death) loops its queue forever.
      window.game.scene.render = () => { window.game.scene.isProcessing = false; };
      sc.player.maxHp = 5000; // Some bots kill 100 hp between two refills.
      const end = performance.now() + 5500; let i = 0;
      for (; i < 5000 && performance.now() < end && sc.sys.isActive(); i++) {
        sc.player.hp = sc.player.maxHp; sc.npc.hp = Math.max(sc.npc.hp, sc.npc.maxHp * (i % 1500 < 700 ? 0.7 : 0.35));
        const pk = sc.passionKit; if (pk?.convert) pk.convert = () => {}; // Passion wins outright at full Faith, on a target that never dodges.
        if (i % 90 === 0) sc.player.setPosition(300 + Math.random() * 350, 200 + Math.random() * 250);
        window.__t += 16; window.game.loop.step(window.__t);
      }
      delete window.game.scene.render;
      return { secs: Math.round(i * 0.016), ended: !sc.sys.isActive(), on: sc.npcMasteryOn, bind: sc.npcMasteryBindFor('shift'), never: sc.npc.element.abilities.slice(0, 5).filter((a) => !seen[a.id]).map((a) => a.displayKey).join('') };
    }, el);
    check(`${el} bot: mastered, no errors`, r.on && errors.length === n, JSON.stringify(r));
  }
}
else for (const [el, [enh]] of mine) {
  const n = errors.length;
  await match(el, false);
  const off = await pressBase();
  await match(el, true);
  const on = await pressBase();
  check(`${el}: R, F and Q unchanged by mastery`, on === off, on === off ? on : `off ${off}   on ${on}`);
  const bars = await match(el, true);
  check(`${el}: C card`, bars.at(-1).startsWith(`${enh}|C`) && bars.filter((b) => b.startsWith(enh + '|')).length === 1, bars.at(-1));
  const cast = await page.evaluate((enh, probe, re, left) => {
    const sc = window.__sc;
    const k = probe && (sc[probe[0]] ?? sc.kits.get(probe[0]));
    const names = !k ? [] : re ? Object.getOwnPropertyNames(Object.getPrototypeOf(k)).filter((m) => /^(try|do|start)/.test(m) && new RegExp(re, 'i').test(m)) : [probe[1]];
    let hit = 0;
    for (const m of names) { const o = k[m].bind(k); k[m] = (...a) => { hit++; return o(...a); }; }
    const bar = () => sc.abilityBars.find((b) => b.abilityId === enh)?.fill.width ?? -1;
    if (sc.fateKit?.picker) sc.fateKit.picker = null; // The cheat save owns Stacked Decks, which asks for a deck first.
    const kids = sc.children.length, before = bar();
    window.__press('C', 3);
    let low = bar(), most = sc.children.length;
    for (let i = 0; i < 40; i++) { window.__step(1); low = Math.min(low, bar()); most = Math.max(most, sc.children.length); }
    if (k) return { via: names.join(), hit, left: left ? !!(new Function('return ' + left)())(k) : 'n/a' };
    return { before: Math.round(before), low: Math.round(low), kids: most - kids, said: window.__said.join(), max: Math.round(sc.abilityBars.at(-1).maxWidth) };
  }, enh, PROBE[el] ? [PROBE[el][0], String(PROBE[el][1])] : null, PROBE[el]?.[1] instanceof RegExp ? PROBE[el][1].source : null, PROBE[el]?.[2]?.toString() ?? null);
  check(`${el}: C casts ${enh}`, PROBE[el] ? cast.hit > 0 && cast.left !== false : cast.low < cast.before - 1 || cast.said.length > 0, JSON.stringify(cast));
  if (errors.length > n) check(`${el}: no errors`, false, errors.at(-1));
}
console.log(failed ? `${failed} FAILED` : 'all passed', `(${mine.length} elements)`);
if (process.env.CHROME) await browser.close(); else await page.close();
process.exit(failed ? 1 : 0);
