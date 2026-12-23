// Headless smoke test for the 2026-12-18 Depths rework. Needs the dev server on :5173.
//   CHROME=/path/to/chrome-headless-shell LD_LIBRARY_PATH=... node .verify-depths.mjs [screenshot-dir]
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
  await ev(() => { window.game.loop.sleep(); window.__t = performance.now(); });
}
const step = (n) => ev((n) => { for (let i = 0; i < n; i++) { window.__t += 16; window.game.loop.step(window.__t); } }, n);
const sc = (fn, ...a) => ev((src, ...a) => { const sc = window.game.scene.getScene('ArenaScene'); return (new Function('sc', ...a.map((_, i) => 'a' + i), 'return (' + src + ')(sc,' + a.map((_, i) => 'a' + i).join(',') + ')'))(sc, ...a); }, fn.toString(), ...a);
const shot = async (name) => { if (SHOTS) { await step(1); await page.screenshot({ path: `${SHOTS}/${name}.png` }); } };

const still = (sc) => { sc.npc.doAI = () => { sc.npc.body.setVelocity(0, 0); return null; }; sc.npc.speed = 0; sc.npc.maxHp = 5000; sc.npc.hp = 5000; sc.player.maxHp = 5000; sc.player.hp = 5000; };

console.log('\n[1] player Depths vs a still Fire bot');
await startMatch('depths', 'fire');
await step(10);
check('kit registered + avatar + water', await sc((sc) => { const k = sc.kits.get('depths'); return !!k && !!k.playerAvatar && !!k.waterGfx; }));
await sc(still);
await sc((sc) => { sc.npc.setPosition(560, 320); sc.player.setPosition(320, 320); });
await step(5);
await shot('01-water');

// Eutrophication
let hp0 = await sc((sc) => sc.npc.hp);
await sc((sc) => sc.kits.get('depths').doEutrophication('player', sc.npc.x, sc.npc.y));
await step(4);
await shot('02-algae-flying');
await step(30);
const al = await sc((sc) => ({ hp: sc.npc.hp, algae: sc.kits.get('depths').algaeOf(sc.npc) }));
check('algae burst hits and sticks', al.hp < hp0 && al.algae >= 1, JSON.stringify(al));
await sc((sc) => { const k = sc.kits.get('depths'); k.air.get(sc.npc).algae = 8; });
await shot('03-algae-stuck');

// Air drains; drowning hurts
const o2a = await sc((sc) => sc.kits.get('depths').o2Of(sc.npc));
await step(62);
const o2b = await sc((sc) => sc.kits.get('depths').o2Of(sc.npc));
check('air drains (8 algae ≈ 9/s)', o2a - o2b > 0.07 && o2a - o2b < 0.11, `${o2a.toFixed(3)} -> ${o2b.toFixed(3)}`);
hp0 = await sc((sc) => { sc.kits.get('depths').air.get(sc.npc).o2 = 0; return sc.npc.hp; });
await step(62 * 3);
const dr = await sc((sc) => sc.npc.hp);
check('drowning ramps (2+4+6 ≈ 9-15 over 3s)', hp0 - dr >= 8 && hp0 - dr <= 20, `${hp0} -> ${dr}`);
await shot('04-drowning');

// Bubbles: one spawns, walking into it refills
await step(62 * 3);
const bub = await sc((sc) => sc.kits.get('depths').bubbles.filter((b) => !b.fake).map((b) => ({ x: b.x, y: b.y })));
check('air bubbles surface', bub.length >= 1, JSON.stringify(bub));
await sc((sc, b) => { const k = sc.kits.get('depths'); k.air.get(sc.npc).o2 = 10; sc.npc.setPosition(b.x, b.y); }, bub[0]);
await step(2);
const afterBub = await sc((sc) => ({ o2: sc.kits.get('depths').air.get(sc.npc).o2, out: sc.kits.get('depths').air.get(sc.npc).out }));
check('taking a bubble refills 35%', afterBub.o2 > 40 && afterBub.o2 < 46 && afterBub.out === 0, JSON.stringify(afterBub));
await shot('05-bubble');

// Sawtooth
await sc((sc) => { sc.npc.setPosition(560, 320); sc.player.setPosition(320, 320); sc.kits.get('depths').air.get(sc.npc).o2 = 100; });
hp0 = await sc((sc) => sc.npc.hp);
await sc((sc) => sc.kits.get('depths').doSawtooth('player', sc.npc.x, sc.npc.y));
await step(30);
const st = await sc((sc) => ({ stuck: sc.kits.get('depths').stuck.length, slow: sc.npc.depthsSlowMult, npcMult: sc.kits.get('depths').getNpcSpeedMult() }));
check('tooth lodges and slows 80%', st.stuck === 1 && Math.abs(st.slow - 0.2) < 0.01 && Math.abs(st.npcMult - 0.2) < 0.01, JSON.stringify(st));
await shot('06-tooth');
await step(62 * 3);
const stHp = await sc((sc) => sc.npc.hp);
check('tooth grinds ~39 total', hp0 - stHp >= 34 && hp0 - stHp <= 45, `${hp0} -> ${stHp}`);

// Angler: fish for 3s standing still
await sc((sc) => { sc.player.body.setVelocity(0, 0); sc.kits.get('depths').doAngler('player', sc.npc.x, sc.npc.y); });
await step(30);
await shot('07-fishing');
check('fishing in progress', await sc((sc) => sc.kits.get('depths').isFishing('player')));
await step(170);
const caught = await sc((sc) => sc.kits.get('depths').heldFish('player'));
check('landed a catch after 3s', !!caught, String(caught));
await shot('08-caught');
// Moving cancels
await sc((sc) => { sc.kits.get('depths').sides.player.fish = null; sc.kits.get('depths').doAngler('player', sc.npc.x, sc.npc.y); });
await step(5);
await sc((sc) => sc.player.setPosition(sc.player.x, sc.player.y + 40));
await step(3);
check('moving gives up fishing', !(await sc((sc) => sc.kits.get('depths').isFishing('player'))));
await sc((sc) => sc.player.setPosition(320, 320));

const use = async (kind, x, y) => sc((sc, kind, x, y) => { const k = sc.kits.get('depths'); k.sides.player.fish = kind; k.useFish('player', x ?? sc.npc.x, y ?? sc.npc.y); }, kind, x, y);
await use('jellyfish');
await step(40);
check('jellyfish: 3 float', (await sc((sc) => sc.kits.get('depths').jellies.length)) === 3);
await shot('09-jellies');
hp0 = await sc((sc) => sc.npc.hp);
await sc((sc) => { const j = sc.kits.get('depths').jellies[1]; sc.npc.setPosition(j.x, j.y); });
await step(3);
const jz = await sc((sc) => ({ hp: sc.npc.hp, stun: sc.npc.stunnedUntil > Date.now() }));
check('jelly shocks + stuns', jz.hp <= hp0 - 10 && jz.stun, JSON.stringify(jz));
await shot('10-zap');
await sc((sc) => { sc.kits.get('depths').jellies = []; sc.npc.setPosition(560, 320); sc.npc.stunnedUntil = 0; });
await step(70);

await sc((sc) => { const k = sc.kits.get('depths'); k.air.get(sc.npc).algae = 4; });
hp0 = await sc((sc) => sc.npc.hp);
await use('catfish');
await step(30);
const cf = await sc((sc) => ({ sw: sc.kits.get('depths').swallows.length, stun: sc.npc.stunnedUntil - Date.now() }));
check('catfish swallows, longer for 4 algae (~2.1s)', cf.sw === 1 && cf.stun > 1500 && cf.stun < 2200, JSON.stringify(cf));
await shot('11-catfish');
await step(62 * 2.5);
check('catfish damage 8+4*4', hp0 - (await sc((sc) => sc.npc.hp)) >= 20, `${hp0} -> ${await sc((sc) => sc.npc.hp)}`);

const px0 = await sc((sc) => sc.player.x);
await use('lionfish');
await step(20);
const lf = await sc((sc, px0) => ({ moved: sc.player.x - px0, barbs: sc.kits.get('depths').barbs.length }), px0);
check('lionfish dashes and drops 5 barbs', lf.moved > 200 && lf.barbs === 5, JSON.stringify(lf));
await shot('12-lionfish');
await sc((sc) => { const b = sc.kits.get('depths').barbs[2]; sc.npc.setPosition(b.x, b.y); });
await step(3);
const bp = await sc((sc) => ({ poison: sc.kits.get('depths').poisons.has(sc.npc), slow: sc.npc.depthsSlowMult }));
check('barb poisons + slows', bp.poison && bp.slow <= 0.56, JSON.stringify(bp));
await sc((sc) => { sc.kits.get('depths').barbs = []; sc.npc.setPosition(560, 320); sc.player.setPosition(320, 320); });
await step(70);

await use('icefish');
await step(30);
const ic = await sc((sc) => ({ frost: sc.kits.get('depths').frosts.length, big: sc.kits.get('depths').frosts.some((f) => f.r > 100) }));
check('icefish: trail + burst', ic.frost >= 4 && ic.big, JSON.stringify(ic));
await shot('13-icefish');
await sc((sc) => { sc.kits.get('depths').frosts = []; });

await sc((sc) => { sc.npc.setPosition(440, 320); });
await use('chum');
await step(10);
const ch = await sc((sc) => ({ arms: sc.kits.get('depths').chum.length, grab: sc.kits.get('depths').chum.some((a) => !!a.grab) }));
check('chum: 3 arms, one grabs', ch.arms === 3 && ch.grab, JSON.stringify(ch));
await sc((sc) => sc.npc.setPosition(560, 320));
await step(5);
const held = await sc((sc) => Math.hypot(sc.npc.x - sc.player.x, sc.npc.y - sc.player.y));
check('chum keeps them close', held <= 62, `${held.toFixed(1)}`);
await shot('14-chum');
await sc((sc) => { sc.kits.get('depths').chum = []; sc.npc.setPosition(560, 320); });
await step(5);

// Tentacle Thrash
await sc((sc) => { sc.npc.setPosition(560, 330); sc.player.setPosition(300, 320); });
await sc((sc) => sc.kits.get('depths').doThrash('player', 900, 320));
await step(62);
const wl = await sc((sc) => ({ tents: sc.kits.get('depths').walls[0]?.tents.length, npcY: sc.npc.y }));
check('wall grows (≥18 tentacles) and pushes the npc out', wl.tents >= 18 && Math.abs(wl.npcY - 320) > 18, JSON.stringify(wl));
await shot('15-wall');
hp0 = await sc((sc) => sc.npc.hp);
await sc((sc) => sc.kits.get('depths').slamWall('player', Math.PI / 2));
await step(20);
await shot('16-slam');
await step(30);
check('slam hits', (await sc((sc) => sc.npc.hp)) < hp0, `${hp0} -> ${await sc((sc) => sc.npc.hp)}`);

// Kraken
await sc((sc) => { sc.npc.setPosition(560, 360); sc.kits.get('depths').doKraken('player'); });
await step(62);
await shot('17-kraken-green');
hp0 = await sc((sc) => sc.npc.hp);
// Green phase (0–1.3s): moving is safe.
await sc((sc) => sc.npc.setPosition(sc.npc.x + 3, sc.npc.y));
await step(2);
check('green: moving is safe', (await sc((sc) => sc.npc.hp)) === hp0);
await step(Math.round((1300 + 600 - 1000) / 16));
await shot('18-kraken-red');
for (let i = 0; i < 6; i++) { await sc((sc) => sc.npc.setPosition(sc.npc.x + 3, sc.npc.y)); await step(1); }
await step(20);
check('red: moving gets struck for 20', hp0 - (await sc((sc) => sc.npc.hp)) >= 20, `${hp0} -> ${await sc((sc) => sc.npc.hp)}`);
await shot('19-kraken-strike');
await step(62 * 7);

// Lure
await sc((sc) => { sc.player.setPosition(300, 320); sc.player.body.setVelocity(0, 0); sc.npc.setPosition(800, 500); });
await step(62 * 3.2);
const lu = await sc((sc) => { const k = sc.kits.get('depths'); return { hidden: k.hiddenOf('player'), fake: k.bubbles.find((b) => b.fake) }; });
check('standing still → hidden, fake bubble out', lu.hidden > 0.97 && !!lu.fake, JSON.stringify({ h: lu.hidden, f: !!lu.fake }));
await shot('20-lure');
hp0 = await sc((sc) => sc.npc.hp);
await sc((sc, f) => sc.npc.setPosition(f.x, f.y), lu.fake);
await step(20);
const ls = await sc((sc) => ({ hp: sc.npc.hp, d: Math.hypot(sc.npc.x - sc.player.x, sc.npc.y - sc.player.y), hidden: sc.kits.get('depths').hiddenOf('player') }));
check('bait taken → dash + strike 22, revealed', hp0 - ls.hp >= 22 && ls.d < 70 && ls.hidden === 0, JSON.stringify(ls));
await shot('21-lure-strike');

console.log('\n[2] bot Depths vs player Fire — 25s of AI');
await startMatch('fire', 'depths');
await sc((sc) => { sc.player.maxHp = 5000; sc.player.hp = 5000; });
const casts = await sc((sc) => { const seen = {}; const orig = sc.npc.castAbility.bind(sc.npc); sc.npc.castAbility = (id, c) => { const ok = orig(id, c); if (ok) seen[id] = (seen[id] ?? 0) + 1; return ok; }; window.__seen = seen; return 0; });
void casts;
await step(62 * 25);
const bot = await sc((sc) => ({ hp: sc.player.hp, seen: window.__seen, o2: sc.kits.get('depths').o2Of(sc.player) }));
check('bot casts several abilities and hurts the player', bot.hp < 5000 && Object.keys(bot.seen).length >= 3, JSON.stringify(bot));
await shot('22-bot');

console.log('\n[3] bot Fire as the victim of a player Kraken');
await startMatch('depths', 'fire');
await sc((sc) => { sc.npc.maxHp = 5000; sc.npc.hp = 5000; sc.player.maxHp = 5000; sc.player.hp = 5000; });
await step(30);
await sc((sc) => sc.kits.get('depths').doKraken('player'));
await step(Math.round((1300 + 900) / 16));
const frozen = await sc((sc) => ({ locked: sc.kits.get('depths').locksNpc(), fumble: sc.kits.get('depths').botEye.fumble, v: Math.hypot(sc.npc.body.velocity.x, sc.npc.body.velocity.y) }));
// An easy bot fumbles some red windows on purpose; otherwise it must be standing still.
check('bot stops under the red eye (or fumbles by design)', (frozen.locked && frozen.v < 1) || frozen.fumble, JSON.stringify(frozen));

console.log(`\n${results.filter((r) => r.ok).length}/${results.length} passed, ${errors.length} page errors`);
await browser.close();
process.exit(results.every((r) => r.ok) && errors.length === 0 ? 0 : 1);
