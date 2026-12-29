// Headless smoke test for the 2026-12-19 Fear revamp (element id `silence`). Needs the dev server on :5173.
//   CHROME=/path/to/chrome-headless-shell LD_LIBRARY_PATH=... node .verify-fear.mjs [screenshot-dir]      PART=1 or PART=2 runs half of it: side by side they are twice as quick
// Without CHROME it connects to a Chrome on :9222.
import puppeteer from './node_modules/puppeteer-core/lib/puppeteer/puppeteer-core.js';
const URL = process.env.URL ?? 'http://localhost:5173';
const SHOTS = process.argv[2] ?? null;
const browser = process.env.CHROME
  ? await puppeteer.launch({ executablePath: process.env.CHROME, args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'], defaultViewport: { width: 1280, height: 800 } })
  : await puppeteer.connect({ browserURL: 'http://127.0.0.1:9222', defaultViewport: { width: 1280, height: 800 } });
const page = await browser.newPage();
const errors = [];
page.on('pageerror', (e) => { errors.push(e.message); console.log('PAGE EXC', e.message, '\n', (e.stack || '').split('\n').slice(0, 8).join('\n')); });
page.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) { errors.push(m.text()); console.log('CONSOLE', m.text().slice(0, 300)); } });
await page.goto(URL, { waitUntil: 'load', timeout: 90000 });
await page.waitForFunction(() => window.game && window.game.loop.frame > 5, { timeout: 90000 });
await new Promise((r) => setTimeout(r, 1500));
const ev = (fn, ...a) => page.evaluate(fn, ...a);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
const check = (name, ok, detail = '') => { results.push({ name, ok }); console.log(ok ? '  ✓' : '  ✗', name, detail); };
async function startMatch(P, N) {
  await ev((P, N) => {
    for (const s of window.game.scene.getScenes(true)) window.game.scene.stop(s.sys.settings.key);
    window.game.scene.start('ArenaScene', { elementId: P, enemyElementId: N, difficulty: 0 });
  }, P, N);
  await sleep(2500);
  // Cooldowns run on the wall clock: it has to move with the frames, however fast they are stepped.
  await ev(() => { window.game.loop.sleep(); window.__t = performance.now(); window.__now ??= Date.now.bind(Date); const d0 = window.__now(), t0 = window.__t; Date.now = () => d0 + (window.__t - t0); });
}
// Software WebGL is the slow part, so a frame is only drawn for a screenshot.
const step = (n, draw = false) => ev((n, draw) => { const g = window.game; g.loop.callback = (draw ? g.step : g.headlessStep).bind(g); for (let i = 0; i < n; i++) { window.__t += 16; g.loop.step(window.__t); } }, n, draw);
const sc = (fn, ...a) => ev((src, ...a) => { const sc = window.game.scene.getScene('ArenaScene'); return (new Function('sc', ...a.map((_, i) => 'a' + i), 'return (' + src + ')(sc,' + a.map((_, i) => 'a' + i).join(',') + ')'))(sc, ...a); }, fn.toString(), ...a);
const shot = async (name) => { if (SHOTS) { await step(1, true); await page.screenshot({ path: `${SHOTS}/${name}.png` }); } };
const still = (sc) => { sc.npc.doAI = () => { sc.npc.body.setVelocity(0, 0); return null; }; sc.npc.speed = 0; sc.npc.maxHp = 5000; sc.npc.hp = 5000; sc.npc.setPosition(600, 320); sc.player.setPosition(300, 320); sc.player.maxHp = 50000; sc.player.hp = 50000; };
const K = (sc) => sc.kits.get('silence');

const PART = process.env.PART ?? '';
if (PART !== '2') {
console.log('\n[1] player Fear vs a still Fire bot');
await startMatch('silence', 'fire');
await step(10);
check('kit registered + masked avatar', await sc((sc) => { const k = sc.kits.get('silence'); return !!k && k.playerAvatar?.constructor?.name === 'FearAvatar'; }));
await sc(still);
await step(3);
await shot('01-mask');

// Jumpscare: wind-up, then the beam.
let hp0 = await sc((sc) => sc.npc.hp);
await sc((sc) => { sc.kits.get('silence').doScare('player', sc.npc.x, sc.npc.y); });
await step(20);
const mid = await sc((sc) => ({ hp: sc.npc.hp, lost: sc.kits.get('silence').isPlayerControlLost(), vx: sc.player.body.velocity.x }));
await shot('02-windup');
await step(14);
await shot('03-beam');
await step(31);
const after = await sc((sc) => ({ hp: sc.npc.hp, fear: sc.kits.get('silence').fearOf(sc.npc), lost: sc.kits.get('silence').isPlayerControlLost() }));
check('jumpscare: nothing during the wind-up, rooted', mid.hp === hp0 && mid.lost && mid.vx === 0, JSON.stringify(mid));
check('jumpscare: 24 dmg + 22 fear after, then free', hp0 - after.hp === 24 && after.fear >= 21 && !after.lost, JSON.stringify(after));

// The beam goes where it was cast, not where they went.
await sc((sc) => { sc.npc.setPosition(600, 320); sc.kits.get('silence').victims.clear(); sc.kits.get('silence').doScare('player', 600, 320); });
await step(10);
await sc((sc) => { sc.npc.setPosition(600, 480); });
hp0 = await sc((sc) => sc.npc.hp);
await step(40);
check('jumpscare: dodged by leaving the cast line', (await sc((sc) => sc.npc.hp)) === hp0);
await step(20);
await sc((sc) => { sc.npc.setPosition(600, 320); });

// Fear amp + spend.
await sc((sc) => { const k = sc.kits.get('silence'); k.victim(sc.npc, 'player').fear = 100; k.victim(sc.npc, 'player').gainAt = sc.time.now; k.doScare('player', sc.npc.x, sc.npc.y); });
hp0 = await sc((sc) => sc.npc.hp);
await step(45);
const amp = await sc((sc) => ({ hp: sc.npc.hp, fear: sc.kits.get('silence').fearOf(sc.npc) }));
check('full fear: +50% (36) and spends 40, then +22', hp0 - amp.hp === 36 && Math.abs(amp.fear - (100 - 40 + 22)) < 2, JSON.stringify({ dmg: hp0 - amp.hp, fear: amp.fear }));

// Slow by proximity, bolt at the top.
await sc((sc) => { const k = sc.kits.get('silence'); const v = k.victim(sc.npc, 'player'); v.fear = 80; v.gainAt = sc.time.now; v.fleeCdAt = sc.time.now + 1e6; sc.npc.setPosition(380, 320); });
await step(2);
const nearSlow = await sc((sc) => sc.npc.fearSlowMult);
await sc((sc) => { sc.npc.setPosition(860, 320); });
await step(2);
const farSlow = await sc((sc) => sc.npc.fearSlowMult);
check('slowed near the Fear user, not far away', nearSlow < 0.7 && farSlow === 1, `near=${nearSlow.toFixed(2)} far=${farSlow}`);
await sc((sc) => { sc.npc.doAI = () => null; const k = sc.kits.get('silence'); const v = k.victim(sc.npc, 'player'); v.fear = 100; v.gainAt = sc.time.now; v.fleeCdAt = 0; sc.npc.setPosition(450, 320); });
await step(2);
const bolt = await sc((sc) => ({ locked: sc.kits.get('silence').locksNpc(sc.time.now), vx: sc.npc.body.velocity.x }));
check('full fear up close: they bolt away', bolt.locked && bolt.vx > 50, JSON.stringify(bolt));
await step(80);
await sc(still);

// Creep → instant jumpscare, uncloak fear.
await sc((sc) => { const k = sc.kits.get('silence'); k.victims.clear(); sc.npc.setPosition(600, 320); sc.player.setPosition(540, 320); k.doCreep('player'); });
await step(3);
const cr = await sc((sc) => { const k = sc.kits.get('silence'); return { creeping: k.isCreeping('player'), blind: k.npcBlinded(), spd: k.getPlayerSpeedMult(), alpha: sc.player.alpha, hidden: k.isPlayerHidden() }; });
check('creep: hidden, bot blinded, 45% faster', cr.creeping && cr.blind && cr.spd > 1.4 && cr.alpha < 0.5 && cr.hidden, JSON.stringify(cr));
await shot('04-creep');
hp0 = await sc((sc) => sc.npc.hp);
await sc((sc) => { sc.kits.get('silence').doScare('player', sc.npc.x, sc.npc.y); });
await step(2);
const inst = await sc((sc) => ({ hp: sc.npc.hp, creeping: sc.kits.get('silence').isCreeping('player'), alpha: sc.player.alpha }));
check('primed jumpscare fires at once and uncloaks', hp0 - inst.hp >= 24 && !inst.creeping && inst.alpha === 1, JSON.stringify({ dmg: hp0 - inst.hp, ...inst }));
await step(30);
await sc((sc) => { const k = sc.kits.get('silence'); k.victims.clear(); sc.player.setPosition(560, 320); k.doCreep('player'); });
await step(195);
const unc = await sc((sc) => ({ creeping: sc.kits.get('silence').isCreeping('player'), fear: sc.kits.get('silence').fearOf(sc.npc) }));
check('creep runs out 40px away: big fright', !unc.creeping && unc.fear >= 35, JSON.stringify(unc));

// Claustrophobia (now R).
await sc((sc) => { const k = sc.kits.get('silence'); k.victims.clear(); sc.player.setPosition(300, 320); k.doCage('player', sc.npc.x, sc.npc.y); });
await step(62);
const cg = await sc((sc) => ({ fear: sc.kits.get('silence').fearOf(sc.npc), inside: sc.kits.get('silence').sides.player.cage?.inside.get(sc.npc) }));
check('cage: holds them, fear slowly (~6/s)', cg.inside === true && cg.fear > 4 && cg.fear < 8, JSON.stringify(cg));
await shot('05-cage');
await step(260);

// Panic Attack.
await sc((sc) => { const k = sc.kits.get('silence'); k.victims.clear(); sc.npc.setPosition(600, 320); k.doPanic('player', sc.npc.x, sc.npc.y); });
await step(50);
await shot('06-panic-fuse');
hp0 = await sc((sc) => sc.npc.hp);
await step(55);
await shot('07-panic-burst');
const pa = await sc((sc) => ({ hp: sc.npc.hp, r: sc.npc.body.radius, panic: sc.kits.get('silence').isPanicking(sc.npc), fear: sc.kits.get('silence').fearOf(sc.npc) }));
check('panic: 10 dmg, +15 fear, 20% bigger hitbox', hp0 - pa.hp === 10 && pa.panic && Math.abs(pa.r - 26) <= 1 && pa.fear >= 14, JSON.stringify({ dmg: hp0 - pa.hp, ...pa }));
const sealed = await sc((sc) => { const N = sc.npc, ab = (c) => N.element.abilities.find((x) => (x.displayKey === 'Click') === c && !x.isUltimate), go = (a) => { N.resetCooldown(a.id); return N.castAbility(a.id, sc.buildNpcContext(sc.player.x, sc.player.y)); }; return { other: go(ab(false)), click: go(ab(true)) }; });
check('panicked: nothing works but the click', !sealed.other && sealed.click, JSON.stringify(sealed));
await step(400);
check('panic ends, hitbox back', await sc((sc) => !sc.kits.get('silence').isPanicking(sc.npc) && sc.npc.body.radius === 22));

// Haunt on the bot.
await sc((sc) => { const k = sc.kits.get('silence'); k.victims.clear(); sc.npc.setPosition(600, 320); sc.npc.speed = 0; k.doHaunt('player'); });
await step(3);
const room = await sc((sc) => { const r = sc.kits.get('silence').sides.player.haunt; return r && { mode: r.mode, victim: r.victim === sc.npc }; });
check('haunt: a sim room on the bot', room?.mode === 'sim' && room.victim, JSON.stringify(room));
const seenKinds = new Set();
let maxIn = 0;
hp0 = await sc((sc) => sc.npc.hp);
for (let i = 0; i < 64; i++) {
  await step(16);
  const s = await sc((sc) => { const r = sc.kits.get('silence').sides.player.haunt; return r ? { coming: r.coming.map((c) => c.kind), inside: r.inside.map((c) => c.kind), shut: [0, 1, 2].map((d) => r.isShut(d)) } : null; });
  if (!s) break;
  for (const k of [...s.coming, ...s.inside]) seenKinds.add(k);
  maxIn = Math.max(maxIn, s.inside.length);
  if (i === 20 || i === 34) await shot(`08-haunt-${i}`);
}
const ended = await sc((sc) => sc.kits.get('silence').sides.player.haunt === null);
const hDmg = hp0 - (await sc((sc) => sc.npc.hp));
check('haunt: several kinds come, something gets in, it ends', seenKinds.size >= 3 && maxIn >= 1 && ended, `kinds=${[...seenKinds]} maxIn=${maxIn} dmg=${hDmg}`);

}
if (PART !== '1') {
console.log('\n[2] Fear bot vs a still Fire player');
await startMatch('fire', 'silence');
await step(10);
await sc((sc) => { sc.player.maxHp = 50000; sc.player.hp = 50000; sc.npc.maxHp = 50000; sc.npc.hp = 50000; });
const seen = { scares: 0, creeps: 0, cages: 0, panics: 0, haunts: 0 };
await sc((sc) => { sc.npc.ultCharge = 1e6; });
for (let i = 0; i < 40; i++) {
  await sc((sc) => { sc.player.body.setVelocity(0, 0); });
  await step(30);
  const s = await sc((sc) => { const k = sc.kits.get('silence'); const n = k.sides.npc; return { scares: n.scare ? 1 : 0, creeps: k.isCreeping('npc') ? 1 : 0, cages: n.cage ? 1 : 0, panics: n.grenades.length, haunts: n.haunt ? 1 : 0 }; });
  for (const key of Object.keys(seen)) seen[key] += s[key];
}
check('bot jumpscares', seen.scares > 0, JSON.stringify(seen));
// Easy bots skip specials at random: over 20s expect Haunt plus at least one of the others.
check('bot uses specials (ult pre-charged)', seen.haunts > 0 && (seen.cages > 0) + (seen.panics > 0) + (seen.creeps > 0) >= 1, JSON.stringify(seen));
const pv = await sc((sc) => ({ fear: sc.kits.get('silence').fearOf(sc.player), hp: sc.player.hp }));
console.log('  player after bot:', JSON.stringify(pv));
await shot('09-bot');

// Haunt on the local player: the 'me' room, switches flip from the player's attacks.
await sc((sc) => { const k = sc.kits.get('silence'); sc.npc.doAI = () => { sc.npc.body.setVelocity(0, 0); return null; }; k.sides.npc.haunt = null; k.doHaunt('npc'); });
await step(3);
const me = await sc((sc) => { const r = sc.kits.get('silence').sides.npc.haunt; return r && { mode: r.mode, sw: r.switches[0] }; });
check('haunt on you: a "me" room', me?.mode === 'me', JSON.stringify(me));
await sc((sc, x, y) => { sc.kits.get('silence').notifyAoeDamage(x, y, 20, 'player'); }, me.sw.x, me.sw.y);
check('a blast over the left switch shuts the left door', await sc((sc) => sc.kits.get('silence').sides.npc.haunt.isShut(0) && !sc.kits.get('silence').sides.npc.haunt.isShut(1)));
const t0 = Date.now();
await step(120);
console.log('  120 steps in', Date.now() - t0, 'ms; room:', JSON.stringify(await sc((sc) => { const r = sc.kits.get('silence').sides.npc.haunt; return r && { blackout: r.blackout, inside: r.inside.map((i) => i.kind), coming: r.coming.map((c) => c.kind) }; })));
await shot('10-haunt-me');
const ms = await sc((sc) => { const r = sc.kits.get('silence').sides.npc.haunt; return { statuses: !!r, fear: sc.kits.get('silence').fearOf(sc.player) }; });
console.log('  me-room:', JSON.stringify(ms));
// Panic on the player: blur + status, no errors.
await sc((sc) => { const k = sc.kits.get('silence'); k.panic('npc', sc.player); });
await step(20);
await shot('11-panic-me');
check('panic on you: hitbox swells', await sc((sc) => sc.player.body.radius === 26));

}
console.log(`\n${results.filter((r) => r.ok).length}/${results.length} passed, ${errors.length} page errors`);
await browser.close().catch(() => {});
process.exit(results.every((r) => r.ok) && errors.length === 0 ? 0 : 1);
