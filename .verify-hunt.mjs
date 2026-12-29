// Headless test for Hunt's beastling. Needs the dev server on :5173.
//   CHROME=/path/to/chrome-headless-shell LD_LIBRARY_PATH=... node .verify-hunt.mjs <send|fetch|beast|hybrid|bot|net|look> [screenshot-dir]
// The parts are independent: run them side by side.
import puppeteer from './node_modules/puppeteer-core/lib/puppeteer/puppeteer-core.js';
const URL = process.env.URL ?? 'http://localhost:5173';
const PART = process.argv[2] ?? 'send', SHOTS = process.argv[3] || null;
const defaultViewport = { width: 1280, height: 800 };
const browser = process.env.CHROME
  ? await puppeteer.launch({ executablePath: process.env.CHROME, args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'], defaultViewport, protocolTimeout: 120000 })
  : await puppeteer.connect({ browserURL: 'http://127.0.0.1:9222', defaultViewport });
const page = await browser.newPage();
const errors = [];
page.on('pageerror', (e) => { errors.push(e.message); console.log('PAGE EXC', e.message, (e.stack || '').split('\n').slice(0, 6).join('\n')); });
page.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) { errors.push(m.text()); console.log('CONSOLE', m.text().slice(0, 700)); } });
await page.goto(URL, { waitUntil: 'load', timeout: 60000 });
await page.waitForFunction(() => window.game && window.game.loop.frame > 5 && window.game.scene.keys.ArenaScene, { timeout: 60000 });
const ev = (fn, ...a) => page.evaluate(fn, ...a), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let bad = 0;
const check = (name, ok, detail = '') => { if (!ok) bad++; console.log(ok ? '  ✓' : '  ✗', name, JSON.stringify(detail)); };
const step = (n, draw = false) => ev((n, draw) => {
  const sm = window.game.scene, render = sm.render; if (!draw) sm.render = () => {};
  try { for (let i = 0; i < n; i++) { window.__t += 16; window.game.loop.step(window.__t); } } finally { sm.render = render; }
}, n, draw);
const sc = (fn, ...a) => ev((src, a) => { const s = window.game.scene.getScene('ArenaScene'); return (0, eval)('(' + src + ')')(s, s.huntKit, ...a); }, fn.toString(), a);
const shot = async (name, clip) => { if (SHOTS) { await step(1, true); await page.screenshot({ path: `${SHOTS}/${name}.png`, ...(clip ? { clip } : name === 'look' || /tray/.test(name) ? {} : { clip: { x: 300, y: 260, width: 640, height: 340, scale: 1.6 } }) }); } };
const key = (name, down) => ev((name, down) => {
  const k = window.game.scene.getScene('ArenaScene').input.keyboard.addKey(name);
  const e = { timeStamp: window.__t, preventDefault() {}, altKey: false, ctrlKey: false, shiftKey: false, metaKey: false, location: 0, repeat: 0 };
  if (down) k.onDown(e); else k.onUp(e);
}, name, down);
const tap = async (name, n = 2) => { await key(name, true); await step(n); await key(name, false); await step(1); };
await ev(async () => { const Cheats = await import('/src/data/Cheats.ts'), C = await import('/src/data/CheatSave.ts'); C.createCheatSave(); Cheats.setCheatMode(true); });

async function setup({ me = 'hunt', foe = 'fire', still = true, npcMastery = false } = {}) {
  await ev(async (P, N, M) => {
    const PD = await import('/src/data/PlayerData.ts'); PD.setMasteryEnabled('hunt', true);
    const { buildNpcLoadout } = await import('/src/data/NpcLoadout.ts');
    for (const s of window.game.scene.getScenes(true)) window.game.scene.stop(s.sys.settings.key);
    window.game.scene.start('ArenaScene', { elementId: P, enemyElementId: N, difficulty: M ? 5 : 2, ...(M ? { npcLoadout: buildNpcLoadout(N, 5) } : {}) });
  }, me, foe, npcMastery);
  await page.waitForFunction(() => { const s = window.game.scene.getScene('ArenaScene'); return s.sys.isActive() && s.player && s.npc && s.huntKit; }, { timeout: 30000 });
  await sleep(500);
  await ev(() => { window.game.loop.sleep(); window.__t = performance.now(); const real = window.__realNow ??= Date.now.bind(Date), at = real(), t0 = window.__t; Date.now = () => at + (window.__t - t0); });
  await sc((sc, k, still) => {
    if (still) sc.npc.doAI = () => { sc.npc.body.setVelocity(0, 0); return null; };
    sc.npc.maxHp = sc.npc.hp = 5000; sc.player.maxHp = sc.player.hp = 5000;
    window.__aim = { x: 600, y: 340 }; const ptr = sc.input.activePointer;
    for (const [key, a] of [['worldX', 'x'], ['worldY', 'y']]) Object.defineProperty(ptr, key, { configurable: true, get: () => window.__aim[a], set: () => {} });
    k.api.hasUpgrade = () => false; k.api.hasFocus = () => false; k.api.recordMasteryStat = () => {};
    k.weakPointMult = () => 1;
    k.sides.player.nextBeastAt = Infinity; if (still) k.sides.npc.nextBeastAt = Infinity; // The parts call the beast out themselves.
    sc.crits = false;
    window.__hits = []; const td = sc.npc.takeDamage.bind(sc.npc); sc.npc.takeDamage = (n, o) => { window.__hits.push(n); return td(n, o); };
    window.__said = []; sc.broadcastMasteryCast = (id) => window.__said.push(id);
    sc.player.body.reset(300, 340); sc.npc.body.reset(600, 340);
  }, still);
  await step(6);
}
const pup = () => sc((sc, k) => { const p = k.pack.pups[0]; return p && { mode: p.mode, x: Math.round(p.x), y: Math.round(p.y), blood: +p.blood.toFixed(2), latch: p.latch }; });
const hits = () => ev(() => window.__hits.splice(0));
const until = async (fn, max = 200) => { for (let i = 0; i < max; i += 2) { if (await sc(fn)) return i; await step(2); } return -1; };

if (PART === 'send') {
  await setup();
  let p = await pup(); check('it is at heel from the start', p?.mode === 'heel', p);
  await tap('SHIFT'); p = await pup(); check('SHIFT sends it', p.mode === 'sent', p);
  await until((sc, k) => k.pack.pups[0].mode === 'maul'); await step(8); await shot('maul');
  await until((sc, k) => k.pack.pups[0].mode === 'heel'); const h = await hits();
  check('it mauls four times for 6 and comes home', h.join() === '6,6,6,6', h);
  await tap('SHIFT'); check('and has to rest', (await pup()).mode === 'heel');
  await step(520); await sc((sc, k) => { k.stuck.push({ owner: 'player', victim: sc.npc, offX: -8, offY: 0, angle: 0, stuckAt: sc.time.now }); });
  await tap('SHIFT'); await until((sc, k) => k.pack.pups[0].mode === 'heel'); const i = await hits();
  check('11 a strike with a bolt in them, and the bolt stays', i.join() === '11,11,11,11' && await sc((sc, k) => k.stuck.length) === 1, i);
  await step(520); await ev(() => { window.__aim = { x: 300, y: 600 }; }); await tap('SHIFT'); await until((sc, k) => k.pack.pups[0].mode === 'heel');
  check('sent at nobody it comes back', (await hits()).length === 0);
  await sc((sc, k) => k.purgeSummons(300, 340, 300, 'npc')); await step(5); check('purged', !(await pup())); await step(960); check('back after 15s', !!(await pup()));
  await sc((sc, k) => k.graftSummons(300, 340, 300, 'npc')); await step(200);
  const g = await sc((sc, k) => [k.pack.pups.length, k.pack.pups[0].owner, sc.player.hp]); check('grafted away, it fights for them', g[0] === 1 && g[1] === 'npc' && g[2] < 5000, g);
}
if (PART === 'fetch') {
  await setup();
  await tap('R'); await step(24);
  check('a plain frag is out', await sc((sc, k) => k.grenades.length === 1 && !k.grenades[0].red));
  await tap('SHIFT'); await until((sc, k) => k.pack.pups[0].carrying); await step(3); await shot('carry');
  await until((sc, k) => k.sides.player.redGrenades > 0); await step(3); await shot('red-held');
  let s = await sc((sc, k) => [k.sides.player.redGrenades, k.grenades.length, sc.player.getCooldownRatio('hunt-grenade') < 1]); check('it is in hand, red, with Grenade still cooling', s[0] === 1 && s[1] === 0 && s[2], s);
  await step(260); check('and waits there past its fuse', await sc((sc, k) => k.sides.player.redGrenades) === 1);
  await sc((sc) => sc.npc.body.reset(610, 340)); await hits(); await tap('R'); await step(24); await shot('red-landed');
  s = await sc((sc, k) => { const g = k.grenades[0]; return g && [g.red, Math.round(g.explodeAt - sc.time.now), Math.round(600 - g.x)]; }); check('R throws it with a fresh fuse', s?.[0] && s[1] > 2400 && s[2] > 130, s);
  await until((sc, k) => k.grenades.length === 0, 260); await step(4); await shot('red-blast'); const h = await hits(); check('70, from outside a plain blast', h.join() === '70', h);
  check('none left', await sc((sc, k) => k.sides.player.redGrenades) === 0);
  check('all of it relayed', (await ev(() => window.__said)).join() === 'beastling,beastling-grenade', await ev(() => window.__said));
}
if (PART === 'beast') {
  await setup();
  const sh = await sc((sc, k) => { const a = sc.player.shieldHp; k.enterBeast('player', false); return [a, sc.player.shieldHp]; }); check('25 shield on the way in', sh[1] - sh[0] === 25, sh);
  await step(24); check('it rides', (await pup()).mode === 'ride'); await step(60); await shot('ride');
  await sc((sc) => sc.npc.body.reset(360, 340)); await step(1); await sc((sc, k) => { k.doSlash(360, 340, 'player'); }); await step(5); await shot('ride-slash'); let h = await hits(); check('Slash 5 + 4', h.join() === '9', h);
  await sc((sc) => { sc.npc.body.reset(600, 340); sc.player.body.reset(300, 340); }); await step(2); await key('SHIFT', true); await step(2);
  await until((sc, k) => k.pack.pups[0].mode === 'maul'); await step(50); await shot('latch');
  let m = await sc((sc, k) => [k.pack.isChanneling('player'), k.pack.pups[0].mode, sc.player.x]); check('held, it hangs on and you stay', m[0] && m[1] === 'maul' && m[2] < 320, m);
  await key('SHIFT', false); await step(4); await shot('leap'); const n = await until((sc, k) => k.pack.pups[0].mode === 'ride'); await step(2);
  m = await sc((sc, k) => [Math.round(sc.player.x), k.pack.isChanneling('player'), sc.isDodging]); h = await hits();
  check('let go: you leap to it and it is back on', n >= 0 && m[0] > 520 && !m[1] && !m[2], m); check('4 a scratch', h.length >= 3 && h.every((x) => x === 4), h);
  await step(520); await sc((sc, k) => { k.sides.player.beastUntil += 60000; sc.npc.body.reset(300, 340); sc.player.body.reset(600, 340); }); await ev(() => { window.__aim = { x: 300, y: 340 }; }); await step(4); await hits();
  await key('SHIFT', true); await step(2); await until((sc, k) => k.pack.pups[0].mode === 'maul'); const lim = await until((sc, k) => k.pack.pups[0].mode === 'ride', 300); await key('SHIFT', false); await step(2); h = await hits();
  check('never let go: 1.8s, then the leap anyway', lim > 100 && lim < 160 && h.length === 7, [lim, h]);
  await step(520); await sc((sc) => { sc.npc.hp = 1000; sc.player.ultCharge = 99999; }); await tap('Q'); await step(60);
  let b = await pup(); check('Blood Scent changes it', b.blood > 0.8, b); await sc((sc) => { sc.npc.body.reset(sc.player.x + 50, sc.player.y); window.__aim = { x: sc.npc.x, y: sc.npc.y }; }); await hits(); await step(2); await sc((sc, k) => k.doSlash(sc.npc.x, sc.npc.y, 'player')); await step(4); await shot('ride-blood');
  h = await hits(); check('Slash 5 + 6', h.join() === '11', h);
  await key('SHIFT', true); await step(20); await sc((sc, k) => k.leaveBeast('player')); await step(4); check('losing the form mid-latch lets go of everything', !(await sc((sc, k) => k.pack.isChanneling('player') || sc.isDodging))); await key('SHIFT', false);
  await until((sc, k) => k.pack.pups[0].mode === 'heel'); await step(560); await sc((sc) => { sc.player.body.reset(300, 340); sc.npc.body.reset(600, 340); window.__aim = { x: 600, y: 340 }; }); await step(30); await hits(); await shot('heel-blood');
  await tap('SHIFT'); await until((sc, k) => k.pack.pups[0].mode === 'maul'); await step(8); await shot('maul-blood'); await until((sc, k) => k.pack.pups[0].mode === 'heel'); h = await hits(); check('still red as the hunter: 9 a strike', h.join() === '9,9,9,9', h);
}
if (PART === 'hybrid') {
  await setup();
  await sc((sc, k) => k.enterHybrid('player')); await step(10); check('at heel, not riding', (await pup()).mode === 'heel'); await shot('hybrid');
  await sc((sc, k) => { k.sides.player.nextSpiritAt = Infinity; }); await tap('SHIFT'); await until((sc, k) => k.pack.pups[0].mode === 'maul'); await until((sc, k) => k.pack.pups[0].mode === 'heel'); const h = await hits(); check('it mauls', h.join() === '6,6,6,6', h);
  await sc((sc, k) => { k.sides.player.redGrenades = 1; }); await tap('R'); let s = await sc((sc, k) => [k.sides.player.redGrenades, k.grenades[0]?.red, k.hooks.length]); check('R throws the red one first', s[0] === 0 && s[1] && s[2] === 0, s);
  await tap('R'); check('then the hook', await sc((sc, k) => k.hooks.length) === 1);
  const bars = await sc((sc) => sc.abilityBars.map((b) => b.lbl.text)); check('SHIFT card in hybrid', bars.length === 6 && /SHIFT/.test(bars[5]), bars);
  await sc((sc, k) => k.enterBeast('player', true)); await step(30); const beast = await sc((sc) => sc.abilityBars.map((b) => b.lbl.text)); check('and as the beast', /SHIFT {2}Latch/.test(beast[5] ?? ''), beast); check('Give In mounts it', (await pup()).mode === 'ride'); await shot('beast-tray');
}
if (PART === 'bot') {
  await setup({ me: 'fire', foe: 'hunt', still: false, npcMastery: true });
  const r = await sc((sc, k) => {
    const seen = {}, send = k.pack.send.bind(k.pack); let red = 0, sent = 0;
    k.pack.send = (o, ...a) => { const beast = k.sides.npc.form === 'beast', ok = send(o, ...a); if (ok) { sent++; seen[beast ? 'latch' : 'send'] = (seen[beast ? 'latch' : 'send'] ?? 0) + 1; } return ok; };
    const thr = k.throwRed.bind(k); k.throwRed = (...a) => { red++; return thr(...a); };
    const sm = window.game.scene, render = sm.render; sm.render = () => {};
    const end = performance.now() + 30000; let i = 0;
    for (; i < 7500 && performance.now() < end; i++) {
      sc.player.hp = i % 2500 < 1500 ? 5000 : 1200; sc.npc.hp = 5000;
      if (i % 80 === 0) sc.player.body.reset(250 + Math.random() * 450, 180 + Math.random() * 280);
      window.__t += 16; window.game.loop.step(window.__t);
      for (const p of k.pack.pups) seen[p.mode] = (seen[p.mode] ?? 0) + 1;
    }
    sm.render = render;
    return { secs: Math.round(i * 0.016), sent, red, blooded: k.pack.side.npc.blooded, seen };
  });
  check('the bot sends it, fetches, latches and bloods it', r.seen.send > 0 && r.seen.latch > 0 && r.seen.maul > 0 && r.blooded, r); check('and throws a red one back', r.red > 0, r.red);
}
if (PART === 'net') {
  await setup({ me: 'fire', foe: 'hunt', npcMastery: true });
  await sc((sc) => { sc.npc.netGhost = true; sc.player.isInvincible = false; });
  await sc((sc) => sc.replayNpcMastery('beastling', 300, 340)); await step(4); check('a relayed send', (await pup()).mode === 'sent'); await step(120); check('it mauls us', await sc((sc) => sc.player.hp) < 5000);
  await sc((sc) => sc.replayNpcMastery('beastling-grenade', 300, 340)); await step(2); check('a relayed red grenade', await sc((sc, k) => k.grenades.at(-1)?.red === true));
  await sc((sc) => sc.replayNpcMastery('beastling-blood', 0, 0)); await step(90); check('relayed blood', (await pup()).blood > 0.8);
  await sc((sc, k) => { k.enterBeast('npc', false); }); await step(30); await shot('foe-ride'); await sc((sc) => sc.replayNpcMastery('beastling', 300, 340)); await step(60); await sc((sc) => sc.replayNpcMastery('beastling-leap', 0, 0)); await until((sc, k) => k.pack.pups[0].mode === 'ride'); check('a relayed latch and reunion', (await pup()).mode === 'ride' && await sc((sc) => Math.round(sc.npc.x)) > 500);
}
if (PART === 'look') {
  // The pup at 4x in every state, on a plain floor.
  await ev(async () => {
    const V = await import('/src/elements/kits/HuntBeastlingVisuals.ts');
    for (const s of window.game.scene.getScenes(true)) window.game.scene.stop(s.sys.settings.key);
    const s = window.game.scene.add('PupLook', { create() {
      this.cameras.main.setBackgroundColor(0x2a2f3a); const base = { heading: 0, gait: 0.6, tailPhase: 1 };
      const poses = [{}, { heading: Math.PI * 0.8 }, { angry: true, gait: 2 }, { swipe: 0.5 }, { swipe: 0.5, swipeSide: -1, heading: 2.6 }, { carrying: 'red' }, { riding: true }, { blink: true }];
      poses.forEach((p, i) => [0, 1].forEach((b) => { const g = this.add.graphics().setScale(3.4).setPosition(75 + (i % 8) * 116, 200 + b * 210); V.drawBeastling(g, 0, 0, 500, b, { ...base, ...p }); }));
    } }, true); void s;
  });
  await sleep(900); if (SHOTS) await page.screenshot({ path: `${SHOTS}/look.png` });
}
check('no errors', errors.length === 0, errors.slice(0, 2));
console.log(bad ? `${bad} FAILED` : 'all passed', `(${PART})`);
if (process.env.CHROME) await browser.close(); else await page.close();
process.exit(bad ? 1 : 0);
