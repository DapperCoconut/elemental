// Steel. node .verify-steel.mjs <base|tinker|punish|bash|wrangle|mount|mecha|shield|destroyer|keys|bot|net|modes|look>, against the dev server on :5173. One page runs several: tinker,punish. Side by side, four at a time.
// Loading is most of a run. `serve` keeps a loaded page open on port 9333 until it is stopped; CDP=1 then runs parts in it. Start it again after changing src.
import puppeteer from 'puppeteer-core';
const parts = (process.argv[2] ?? 'base').split(','), out = process.env.OUT ?? '.';
const live = !!process.env.CDP, serve = parts[0] === 'serve';
const b = live ? await puppeteer.connect({ browserURL: 'http://127.0.0.1:9333', defaultViewport: null, protocolTimeout: 60000 }) : await puppeteer.launch({ executablePath: process.env.HOME + '/.cache/ms-playwright/chromium_headless_shell-1228/chrome-headless-shell-linux64/chrome-headless-shell', args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', ...(serve ? ['--remote-debugging-port=9333'] : [])], defaultViewport: parts[0] === 'look' ? { width: 1920, height: 1280 } : { width: 960, height: 640 }, protocolTimeout: 60000 });
const page = live ? (await b.pages()).pop() : await b.newPage(), errs = [], t0 = Date.now();
let bad = 0, part = 'load';
const ok = (name, pass, info) => { if (!pass) bad++; console.log(pass ? 'ok  ' : 'FAIL', `${part}: ${name}`, pass && !process.env.V ? '' : JSON.stringify(info) ?? ''); };
page.on('pageerror', (e) => errs.push(e.message + ' ' + (e.stack ?? '').split('\n').slice(1, 4).join(' < ')));
if (live) await page.setViewport(parts[0] === 'look' ? { width: 1920, height: 1280 } : { width: 960, height: 640 });
else {
await page.goto('http://localhost:5173', { waitUntil: 'domcontentloaded', timeout: 40000 });
await page.waitForFunction(() => window.game?.scene.getScenes(true).some((s) => s.scene.key === 'TitleScene'), { timeout: 50000 });
await page.evaluate(async () => {
  (await import('/src/data/CheatSave.ts')).createCheatSave(); (await import('/src/data/Cheats.ts')).setCheatMode?.(true);
  const g = window.game; g.loop.raf.stop(); g.loop.smoothStep = false; window.__t = g.loop.now;
  const t0 = window.__t, d0 = Date.now(); Date.now = () => d0 + (window.__t - t0);
  const sm = g.scene, r = sm.render.bind(sm); window.__draw = false; // Phaser drops this flag at the end of a render; without it a scene change queued in `update` never drains.
  sm.render = (x) => { if (window.__draw) r(x); else sm.isProcessing = false; };
  window.__proj = await import('/src/combat/Projectile.ts');
  window.step = (n) => { for (let i = 0; i < n; i++) { window.__draw = i === n - 1 && !window.__blind; window.__t += 16; g.loop.step(window.__t); } };
  window.go = (key, data) => { const a = sm.getScenes(true); for (const s of a.slice(1)) sm.stop(s.scene.key); a[0].scene.start(key, data); window.step(8); return sm.getScene(key); };
});
}
if (live) await page.evaluate(async () => { window.__proj ??= await import('/src/combat/Projectile.ts'); });
if (serve) { console.log('ready', ((Date.now() - t0) / 1000).toFixed(1)); await new Promise(() => {}); }
// A step: the arena `A`, the kit `K`, the player's side `S`. `run(n)` steps with both pinned; `took` is what the foe was dealt, before mitigation.
const DUEL = { elementId: 'steel', enemyElementId: 'fire', difficulty: 3 }, FOE = { elementId: 'fire', enemyElementId: 'steel', difficulty: 3 };
const at = (js, d = DUEL, a = null) => page.evaluate(({ js, d, a }) => new Function('d', 'arg', `
  const A = window.go('ArenaScene', d), K = A.kits.get('steel'), me = A.player, foe = A.npc, S = K.sides.player, N = K.sides.npc, B = K.api.bounds, now = () => A.time.now;
  const ptr = A.input.activePointer; const put = (x, y) => { ptr.x = ptr.position.x = x; ptr.y = ptr.position.y = y; ptr.updateWorldPoint(A.cameras.main); return [ptr.worldX, ptr.worldY]; };
  const aim = (x, y) => { const [ax, ay] = put(0, 0), [bx, by] = put(1000, 1000); put((x - ax) / (bx - ax) * 1000, (y - ay) / (by - ay) * 1000); };
  for (const [o, name, was] of (window.__undo ?? []).reverse()) { if (was) Object.defineProperty(o, name, was); else delete o[name]; } window.__undo = []; // kits outlive the match, so a step takes back what the last one swapped
  for (const key of Object.keys(K)) if (typeof K[key] === 'function' && key in Object.getPrototypeOf(K)) delete K[key];
  const own = (name, value) => { window.__undo.push([K.api, name, Object.getOwnPropertyDescriptor(K.api, name)]); Object.defineProperty(K.api, name, { configurable: true, ...value }); };
  const gear = (who, slots) => { const h = K.api.hasUpgrade.bind(K.api); own('hasUpgrade', { value: (o, s) => (o === who ? slots.includes(s) : h(o, s)) }); };
  gear('player', []); gear('npc', []);
  const master = (who, on = true) => { own(who === 'player' ? 'masteryOn' : 'npcMasteryOn', { value: () => on }); own(who === 'player' ? 'masteryBind' : 'npcMasteryBind', { value: () => (on ? 'steel-destroyer' : null) }); };
  master('player', false); master('npc', false);
  let took = []; const td = foe.takeDamage.bind(foe); foe.takeDamage = (n, o) => { took.push(n); return td(n, o); };
  const sum = () => took.reduce((x, y) => x + y, 0);
  const pin = { me: [200, 320], foe: [760, 560] };
  const run = (n, each) => { window.__blind = true; for (let i = 0; i < n; i++) { for (const [f, p] of [[me, pin.me], [foe, pin.foe]]) { if (p) f.body.reset(...p); f.hp = f.maxHp; } if (i === n - 1) window.__blind = false; window.step(1); if (each?.(i)) break; } };
  const cast = (id, x, y = 320) => { me.resetCooldown('steel-' + id); if (id === 'behemoth') me.ultCharge = 1e4; return me.castAbility('steel-' + id, K.api.buildPlayerContext(x, y)); };
  const add = (x, y, tier = 1, arms = 1, mecha = false, who = 'player', sheen = 'plain') => { const t = K.makeTurret(who, K.allocId(who), x, y, tier, sheen, 'live', now(), arms, mecha); K.turrets.push(t); return t; };
  const clear = () => { K.turrets = []; K.bullets = []; K.rockets = []; K.mortars = []; K.burning.clear(); took = []; };
   const pic = (t) => t && [t.tier, t.arms, t.mecha];
  if (!d.bot) { foe.doAI = () => null; foe.body.setVelocity(0, 0); }
  aim(500, 320); run(20); took = []; ` + js)(d, a), { js, d, a }).catch((e) => { errs.push('step: ' + e.message.split('\n').slice(0, 4).join(' < ')); return null; });
const ALL = `['click', 'e', 'r', 'f', 'q']`;

const P = {
  async base() {
    let r = await at(`pin.foe = [500, 320]; const t = add(330, 320, 4); run(260); const rockets = K.rockets.length + K.mortars.length; const n = took.length; clear(); cast('construct', 300); run(30); const held = K.developPunisher('player', S.buildId); run(110); const made = pic(K.turrets[0]); add(302, 320); run(2); return { rockets, n, held, made, two: K.turrets.map(pic), kinds: K.turrets.length, tink: K.startTinker('player', 300, 320) };`);
    ok('the top gun turret shoots, and has no rockets', r && r.n > 15 && r.rockets === 0, r);
    ok('guns still merge up; nothing extra without upgrades', r && !r.held && r.made.join() === '1,1,false' && r.two.join('|') === '2,1,false' && !r.tink, r);
    r = await at(`pin.me = null; const t = add(240, 320); cast('wrench', 400); run(6); const v = t.vx; add(700, 200, 1); cast('behemoth', 400); run(300); return { v, elites: K.turrets.filter((q) => q.sheen !== 'plain').length, mecha: K.turrets.filter((q) => q.mecha).length };`);
    ok('wrench launches; the plane brings elites and no Mecha', r && r.v > 300 && r.elites >= 2 && r.mecha === 0, r);
  },
  async tinker() {
    const r = await at(`gear('player', ['click']); const t = add(240, 320, 2); t.hp = 10; const go = () => { const q = K.startTinker('player', 240, 320); run(66); return [q, Math.round(t.hp), t.maxHp, t.tinker]; }; const out = [go(), go(), go()]; t.hp = 10; out.push(go()); const pw = K.power(t); pin.me = null; me.body.reset(200, 320); cast('wrench', 400); const v = t.vx; const u = add(230, 370, 2); cast('wrench', 230, 370); pin.me = [200, 320];
      clear(); const far = add(500, 320); const no = K.startTinker('player', 500, 320); clear(); const w = add(240, 320, 2); K.startTinker('player', 240, 320); run(20); pin.me = [200, 560]; run(3); const broke = S.tinkId; run(60); pin.me = [200, 320]; clear(); const a = add(600, 200, 1), c = add(606, 200, 1); a.tinker = 2; run(1); return { out, pw, v, vu: u.vx, uy: u.vy, no, broke, w: w.tinker, kept: [K.turrets[0].tinker, K.turrets[0].maxHp] };`);
    ok('heals, then 40% more health, then overclocks, then touches up', r && r.out[0].join() === 'true,46,60,1' && r.out[1].join() === 'true,70,84,2' && r.out[2].join() === 'true,70,84,3' && r.out[3].join() === 'true,39,84,3', r);
    ok('overclocked: 30% harder, launched 35% faster', r && Math.abs(r.pw - 1.3) < 0.01 && Math.abs(r.v / Math.hypot(r.vu, r.uy) - 1.35) < 0.03, r);
    ok('only in reach, lost by walking off, kept through a merge', r && !r.no && r.broke === 0 && r.w === 0 && r.kept.join() === '2,84', r);
  },
  async punish() {
    let r = await at(`gear('player', ['e']); cast('construct', 300); const q = K.developPunisher('player', S.buildId); run(123); const early = K.turrets[0].state; run(100); const t = K.turrets[0]; clear(); pin.foe = [560, 320]; const p = add(260, 320, 1, 2); run(150); const one = took.slice(); clear(); add(260, 320, 4, 2); let mort = 0; run(170, () => { mort = Math.max(mort, K.mortars.length); }); return { q, early, state: t.state, arms: t.arms, one, four: took, mort };`);
    ok('held E builds a Punisher, slower', r && r.q && r.early === 'build' && r.state === 'live' && r.arms === 2, r);
    ok('one rocket of 18 from 300px; the last tier fires 4 and 3 mortars', r && r.one.join() === '18' && r.four.filter((n) => n === 16).length >= 2 && r.mort === 3 && r.four.includes(14), r);
    r = await at(`pin.foe = [620, 420]; const bend = []; let n = 0; for (const arms of [2, 3]) { clear(); add(260, 250, 4, arms); run(150, () => { for (const k of K.rockets) { n++; const w = Math.atan2(420 - 250, 620 - 260), a = Math.atan2(k.y - k.sy, k.x - k.sx); if (Math.hypot(k.x - k.sx, k.y - k.sy) > 4) bend.push(Math.abs(a - w)); } }); } return { n, worst: Math.max(...bend) };`);
    ok('rockets fly straight at the target, side by side', r && r.n > 20 && r.worst < 0.01, r);
    r = await at(`const two = (a, c) => { clear(); add(500, 200, ...a); add(506, 200, ...c); run(1); return K.turrets.map(pic).join('|'); };
      return { pp: two([1, 2], [1, 2]), mix: two([2, 1], [2, 2]), odd: two([2, 1], [1, 2]), mm: two([1, 3], [1, 3]), mg: two([3, 3], [3, 1]), top: two([4, 1], [4, 2]), cap: two([4, 3], [4, 3]), hp: K.turrets[0].maxHp };`);
    ok('merging: same kind up, different kinds mix at their tier, a mix goes up with its own tier', r && r.pp === '2,2,false' && r.mix === '2,3,false' && r.odd.split('|').length === 2 && r.mm === '2,3,false' && r.mg === '4,3,false' && r.top === '4,3,false' && r.cap.split('|').length === 2, r);
    r = await at(`pin.foe = [420, 320]; add(260, 320, 2, 3); run(160); return { shells: took.filter((n) => n === 8).length, rockets: took.filter((n) => n === 16).length };`);
    ok('a mix fires both', r && r.shells > 1 && r.rockets > 0, r);
  },
  async bash() {
    const r = await at(`pin.foe = [500, 480]; const go = (up) => { clear(); K.pushes = []; gear('player', up ? ['r'] : []); const t = add(260, 320); t.nextShot = Infinity; cast('strapon', 420); const on = !!t.booster; let near = 1e9; run(330, () => { near = Math.min(near, Math.hypot(t.x - 500, t.y - 480)); }); return { on, took: took.slice(), near: Math.round(near) }; }; return { bare: go(false), up: go(true) };`);
    ok('thrusters steer into the enemy and the bumper hits for 20, again and again', r && r.bare.on && r.up.on && r.up.took.length >= 2 && r.up.took.every((n) => n === 20) && !r.bare.took.includes(20), r);
  },
  async mount() {
    const r = await at(`const a = add(240, 320, 2); cast('wrangle', 400); run(2); const bare = a.mounted; S.wrangleUntil = 0; gear('player', ['f']); cast('wrangle', 400); run(2); const on = a.mounted; S.wrangleUntil = 0; pin.me = [500, 400]; run(5); const at1 = [Math.round(a.x), Math.round(a.y)]; pin.foe = [600, 400]; run(220); const shot = took.length; pin.foe = [760, 560];
      const c = add(540, 400, 3); run(2); const sep = K.turrets.length; cast('wrangle', 400); run(2); const swap = [a.mounted, c.mounted, Math.round(a.x), Math.round(a.y)]; S.wrangleUntil = 0; pin.me = [200, 500]; run(4); cast('wrangle', 400); run(2); return { bare, on, at1, shot, sep, swap, still: c.mounted, cx: Math.round(c.x) };`);
    ok('Wrangle mounts the nearest, only with the upgrade', r && !r.bare && r.on, r);
    ok('it follows and keeps shooting', r && r.at1[0] === 500 && r.at1[1] < 400 && r.shot > 3, r);
    ok('another swaps in, the old one takes its place; with none about it stays', r && r.sep === 2 && !r.swap[0] && r.swap[1] && Math.abs(r.swap[2] - 540) < 3 && r.still && r.cx === 200, r);
  },
  async mecha() {
    let r = await at(`gear('player', ['q']); cast('behemoth', 400); run(60); const m = K.turrets.find((t) => t.mecha); const up = m?.state; run(250); const n = K.turrets.filter((t) => t.mecha).length; clear(); const t = add(260, 320, 1, 0, true); const x0 = t.x; pin.foe = [700, 320]; run(120); const walked = t.x - x0; pin.foe = [420, 320]; run(150); return { up, n, hp: t.maxHp, walked, took };`);
    ok('the plane brings one Mecha; 180 health, walks, cannons for 12', r && r.up === 'crate' && r.n === 1 && r.hp === 180 && r.walked > 60 && r.walked < 120 && r.took.includes(12), r);
    r = await at(`const two = (a, c) => { clear(); add(500, 200, ...a); add(506, 200, ...c); run(1); return K.turrets.map(pic).join('|') + ':' + K.turrets[0].maxHp; }; const o = { t3: two([1, 0, true], [3, 1]), mix: two([1, 0, true], [4, 2]), up: two([3, 1, true], [3, 1]), two: two([1, 0, true], [1, 0, true]), odd: two([3, 1, true], [1, 1]) }; clear(); const t = add(260, 320, 3, 1, true); pin.foe = [760, 320]; run(60); o.walk = t.x - 260; o.pw = K.power(t); return o;`);
    ok('it takes any tier on, doubles its health and 100 more, and walks it', r && r.t3 === '3,1,true:300' && r.mix.startsWith('4,2,true') && r.up.startsWith('4,1,true') && r.two.split('|').length === 2 && r.odd.split('|').length === 2 && r.walk > 30 && r.pw === 1.25, r);
  },
  async shield() {
    let r = await at(`const plain = add(500, 200, 2).shield; clear(); master('player'); const t = add(400, 320, 3); pin.me = [400, 340]; run(2); const cov = !!me.steelCover; const hp = me.hp; me.takeDamage(20, { source: foe, sourceX: 700, sourceY: 320 }); const safe = me.hp === hp, left = t.shield, body = t.hp === t.maxHp; me.takeDamage(6, { source: foe, sourceX: 410, sourceY: 330 }); const inside = me.hp < hp; me.hp = me.maxHp; K.notifyAoeDamage(460, 320, 20, 'npc', 500); const gone = [t.shield, t.hp === t.maxHp]; run(2); me.takeDamage(6, { source: foe, sourceX: 700, sourceY: 320 }); const bare = me.hp < me.maxHp, off = me.steelCover === null;
      clear(); const s1 = add(400, 320, 1); pin.me = [400, 345]; run(2); const small = !!me.steelCover; const radii = [1, 2, 3, 4].map((k) => K.shieldR({ tier: k })); return { plain, cov, safe, left, body, inside, gone, bare, off, small, radii };`);
    ok('standing in a shield: hits from outside land on it, from inside on you', r && r.plain === 0 && r.cov && r.safe && r.left === 70 && r.body && r.inside, r);
    ok('it shatters, and then covers nothing; the turret was not touched', r && r.gone[0] === 0 && r.gone[1] && r.bare && r.off, r);
    ok('a single\'s shield is too small for you', r && !r.small && r.radii.every((v, i) => !i || v > r.radii[i - 1]), r);
    r = await at(`master('player'); const t = add(500, 320, 3); pin.me = [500, 320]; pin.foe = [800, 320]; run(2); let meTook = 0; const mt = me.takeDamage.bind(me); me.takeDamage = (n, o) => { meTook += n; return mt(n, o); }; const s0 = t.shield; let nearest = 1e9, shots = 0; const { Projectile } = arg ?? window.__proj; for (let k = 0; k < 3; k++) { const p = new Projectile(A, 720, 320, 'proj-fire', 10, false); A.projectiles.add(p); p.body.setVelocity(-420, 0); let x = 720; run(50, () => { if (p.active) { x = p.x; } }); shots++; nearest = Math.min(nearest, Math.hypot(x - 500, 0)); } return { s0, s1: t.shield, hp: t.hp, meTook, nearest: Math.round(nearest), shots };`);
    ok('real shots stop at the bubble, not at you', r && r.shots > 0 && r.s1 === 60 && r.hp === 100 && r.meTook === 0 && r.nearest > 30, r);
  },
  async destroyer() {
    let r = await at(`const no = K.doDestroyer('player', 320, 320); master('player'); pin.foe = [430, 320]; const q = K.doDestroyer('player', 260, 320), again = K.doDestroyer('player', 260, 320); const bar = K.getBarRatio('steel-destroyer', now()); run(120); return { no, q, again, bar, made: pic(K.turrets[0]), took: took.slice() };`);
    ok('C builds one that charges for 18', r && !r.no && r.q && !r.again && r.bar < 0.1 && r.made.join() === '1,4,false' && r.took[0] === 18, r);
    r = await at(`const two = (a, c) => { clear(); add(500, 200, ...a); add(506, 200, ...c); run(1); return K.turrets.map(pic).join('|'); }; const o = { dd: two([1, 4], [1, 4]), gun: two([1, 4], [3, 1]), pun: two([1, 4], [2, 2]), all: two([1, 4], [4, 3]), mech: two([1, 0, true], [2, 5]), up: two([2, 5], [2, 5]) };
      const fight = (tier, arms) => { clear(); K.pushes = []; pin.foe = [360, 320]; const t = add(270, 320, tier, arms); t.nextCharge = Infinity; run(120); return [Math.round(sum() * 10) / 10, took.length]; }; o.shot = fight(1, 5); o.shot4 = fight(4, 5); o.flame = fight(1, 6); o.burn = K.burning.size; o.flame4 = fight(4, 6); o.gun4 = fight(4, 1); pin.foe = [760, 560]; run(200); o.out = K.burning.size;
      clear(); pin.foe = [480, 320]; const t = add(270, 320, 2, 5); run(60); o.closed = t.x; return o;`);
    ok('it bolts onto any tier: shotgun, flamethrower, all three, and the Mecha', r && r.dd === '2,4,false' && r.gun === '3,5,false' && r.pun === '2,6,false' && r.all === '4,7,false' && r.mech === '2,5,true' && r.up === '3,5,false', r);
    ok('up close both beat plain guns; the fire lingers, then goes out', r && r.shot4[0] > r.gun4[0] && r.flame4[0] > r.gun4[0] * 0.9 && r.flame[0] > 10 && r.burn === 1 && r.out === 0, r);
    ok('a shotgun charges to get close', r && r.closed > 330, r);
  },
  async wrangle() {
    const r = await at(`pin.foe = [600, 320]; const go = (tier, arms, focus) => { clear(); own('hasFocus', { value: (o, f) => focus && o === 'player' && f === 'steel-overwatch' }); add(250, 250, tier, arms); run(60); const idle = took.length; cast('wrangle', 600); K.handleInput = () => {}; S.wrangleHold = true; S.wx = 600; S.wy = 320; run(200); const n = took.length - idle; S.wrangleUntil = 0; S.wrangleHold = false; delete K.handleInput; run(2); return [idle, n]; };
      return { one: go(1, 1), four: go(4, 1), watch: go(1, 1, true), watch2: go(2, 1, true), pun: go(1, 2), focused: K.focus('player', 'overwatch') };`);
    ok('on the joystick every gun reaches 350px, Overwatch too', r && ['one', 'four', 'watch', 'watch2'].every((k) => r[k][0] === 0 && r[k][1] > 0) && r.pun[1] > 0, r);
  },
  async keys() {
    const r = await at(`gear('player', ${ALL}); master('player'); pin.foe = [700, 320]; aim(270, 320); const key = (t, c, n) => window.dispatchEvent(new KeyboardEvent(t, { keyCode: n, which: n, key: c, code: 'Key' + c.toUpperCase(), bubbles: true }));
      key('keydown', 'e', 69); run(3); key('keyup', 'e', 69); run(40); const tap = K.turrets[0]?.arms; clear(); me.resetCooldown('steel-construct'); key('keydown', 'e', 69); run(40); key('keyup', 'e', 69); const hold = [K.turrets[0]?.arms, K.turrets.length]; clear(); run(2);
      key('keydown', 'c', 67); run(2); key('keyup', 'c', 67); run(2); const c = K.turrets[0]?.arms; clear(); const t = add(240, 320, 2); t.nextShot = Infinity; const rb = ptr.rightButtonDown; ptr.rightButtonDown = () => true; run(66); ptr.rightButtonDown = rb; run(70); const tink = t.tinker;
      key('keydown', 'f', 70); run(2); key('keyup', 'f', 70); const mnt = t.mounted, wr = K.wrangling('player'); const lb = ptr.leftButtonDown; ptr.leftButtonDown = () => true; run(3); const held = S.wrangleHold, swung = S.swings.length; ptr.leftButtonDown = lb; return { tap, hold, c, tink, mnt, wr, held, swung };`);
    ok('tap E, hold E, C, right click, F and the joystick', r && r.tap === 1 && r.hold.join() === '2,1' && r.c === 4 && r.tink >= 1 && r.tink <= 3 && r.mnt && r.wr && r.held && !r.swung, r);
  },
  async bot() {
    const r = await at(`gear('npc', ${ALL}); master('npc'); const seen = {}; const tag = (n, k, test = (v, a) => v && a[0] === 'npc') => { const f = K[n].bind(K); K[n] = (...a) => { const v = f(...a); if (test(v, a)) seen[k] = (seen[k] ?? 0) + 1; return v; }; }; tag('startTinker', 'tinker'); tag('developPunisher', 'punisher'); tag('mountNearest', 'mount'); tag('doDestroyer', 'destroyer'); tag('finishTinker', 'finished', () => true); tag('merge', 'merges', () => true); tag('doBehemoth', 'q', () => true);
      let dealt = 0, top = 0, kinds = new Set(); const mt = me.takeDamage.bind(me); me.takeDamage = (n, o) => { dealt += n; return mt(n, o); }; window.__blind = true; for (let i = 0; i < 5000; i++) { me.hp = me.maxHp; foe.hp = foe.maxHp; if (i % 8 === 0) { const a = i * 0.006; me.body.setVelocity(Math.cos(a) * 130, Math.sin(a * 1.3) * 130); } if (i % 1700 === 900) foe.ultCharge = 1e4; window.step(1); for (const t of K.turrets) { top = Math.max(top, t.tier); kinds.add(t.arms + (t.mecha ? 'm' : '')); } } window.__blind = false; return { seen, dealt: Math.round(dealt), top, kinds: [...kinds] };`, { ...FOE, difficulty: 4, bot: 1 });
    ok('the bot tinkers, builds Punishers, mounts and calls Destroyers', r && ['tinker', 'finished', 'punisher', 'mount', 'destroyer', 'merges', 'q'].every((k) => r.seen[k]), r);
    ok('and gets somewhere with it', r && r.dealt > 300 && r.top >= 3 && r.kinds.length >= 4, r);
  },
  async net() {
    const sent = await at(`const out = []; own('isOnline', { get: () => true }); own('broadcast', { value: (id) => out.push(id) }); gear('player', ${ALL}); master('player'); const t = add(240, 320, 2); K.startTinker('player', 240, 320); run(66); cast('construct', 300); K.developPunisher('player', S.buildId); K.doDestroyer('player', 300, 250); cast('wrangle', 400); S.wrangleUntil = 0; add(500, 200); add(506, 200); run(30); return { out, w: K.api.width };`);
    const ids = (sent?.out ?? []).map((x) => x.split(':')[0]);
    ok('the owner tells of everything it decides', ['stl-tw', 'stl-tk', 'stl-pn', 'stl-ds', 'stl-mt', 'stl-mg', 'stl-ps'].every((x) => ids.includes(x)), [...new Set(ids)]);
    const r = await at(`const out = []; own('isOnline', { get: () => true }); own('broadcast', { value: (id) => out.push(id) }); gear('npc', ${ALL}); master('npc'); foe.netGhost = true; pin.me = [300, 320]; pin.foe = [700, 320]; run(2); let mine = 0; const mt = me.takeDamage.bind(me); me.takeDamage = (n, o) => { mine += n; return mt(n, o); }; const w = K.api.width;
      const t = add(700, 340, 3, 1, false, 'npc'); const id = t.id; run(2); K.replayNet('stl-tw:' + id); const tw = N.tinkId === id; K.replayNet('stl-tk:' + id); const tk = t.tinker; K.replayNet('stl-ps:' + id + ',200,330,50,0,77,x,40'); const ps = [t.x, t.vx, t.hp, t.shield]; K.replayNet('stl-ds:90:250:300'); const ds = K.byId('npc', 90); const dsx = [ds.x, ds.arms]; t.x = 700; t.y = 330; t.vx = 0; run(2); const cov = !!foe.steelCover; foe.takeDamage(9, { source: me, sourceX: 300, sourceY: 320 }); const sh = out.filter((x) => x.startsWith('stl-sh')); K.replayNet('stl-mt:' + id); const mnt = t.mounted; K.replayNet('stl-ps:' + id + ',200,330,0,0,77,x,0'); const broken = [t.shield, K.shatters.length];
      const own1 = add(300, 400, 2); master('player'); own1.shield = own1.shieldMax = 50; K.replayNet('stl-sh:' + own1.id + ':12'); const told = own1.shield; K.turrets = [own1]; for (let i = 0; i < 1; i++) add(330, 320, 4, 3, false, 'npc'); run(150); return { w, tw, tk, ps, dsx, cov, sh, mnt, broken, told, mine };`, FOE);
    ok('the other machine sees it all the other way round', r && r.tw && r.tk === 1 && r.ps.join() === `${r.w - 200},-50,77,40` && r.dsx.join() === `${r.w - 250},4` && r.mnt && r.broken.join() === '0,1', r);
    ok('their shield takes our hit and they are told; ours takes what we are told; no damage of its own', r && r.cov && r.sh.length === 1 && /:9$/.test(r.sh[0]) && r.told === 38 && r.mine === 0, r);
  },
  async modes() {
    const r = await at(`const out = []; own('isInvasion', { get: () => true }); own('isOnline', { get: () => true }); own('broadcast', { value: (id) => out.push(id) }); gear('player', ${ALL}); master('player'); pin.foe = [420, 320]; const t = add(300, 320, 3); pin.me = [300, 320]; run(3); const cov = !!me.steelCover; K.doDestroyer('player', 340, 320); cast('wrangle', 400); run(60); return { cov, hit: took.length, ids: [...new Set(out.map((x) => x.split(':')[0]))] };`);
    ok('co-op: it fights, covers, and the ally is told', r && r.cov && r.hit > 0 && ['stl-ds', 'stl-mt'].every((i) => r.ids.includes(i)), r);
    const g = await at(`own('isInvasion', { get: () => true }); own('isOnline', { get: () => true }); gear('npc', ${ALL}); master('npc'); foe.netGhost = true; pin.me = [470, 320]; pin.foe = [420, 320]; let mine = 0; const mt = me.takeDamage.bind(me); me.takeDamage = (n, o) => { mine += n; return mt(n, o); }; K.replayNet('stl-ds:5:250:300'); const x = K.byId('npc', 5)?.x; add(440, 360, 4, 3, false, 'npc'); run(120); return { x, mine, took: took.length };`, FOE);
    ok('an ally\'s turrets stand where they are and hurt nobody here', g && g.x === 250 && g.mine === 0 && g.took === 0, g);
    const q = await at(`gear('player', ${ALL}); master('player'); add(300, 320, 2, 3); K.doDestroyer('player', 340, 320); run(60); return { inv: K.api.isInvasion, n: K.turrets.length };`, { ...DUEL, invasion: true });
    ok('the invasion scene runs with it', !!q && q.n >= 1, q);
  },
  async look() {
    const shot = async (name, js, d) => { const r = await at(js, d); await (await page.$('canvas')).screenshot({ path: `${out}/stl-${name}.png` }); if (r === null) ok(name, false); };
    const grid = (shield) => `${shield ? `master('player');` : ''} pin.me = [90, 560]; pin.foe = [900, 560]; aim(900, 300); const arms = [1, 2, 3, 4, 5, 6, 7]; arms.forEach((m, i) => { for (let k = 1; k <= 4; k++) { const t = add(140 + i * 112, 90 + k * 92, k, m, false, 'player', k === 3 ? 'hybrid' : k === 2 ? 'elite' : 'plain'); t.aim = -0.5; t.tinker = k - 1; } }); K.tickMerges = () => {}; K.tickGun = () => {}; K.tickCharge = () => {}; K.walk = () => {}; run(4);`;
    await shot('grid', grid(false)); await shot('shields', grid(true));
    await shot('mecha', `pin.me = [90, 560]; pin.foe = [900, 560]; K.tickMerges = () => {}; K.tickGun = () => {}; K.tickCharge = () => {}; [0, 1, 2, 3, 4, 5, 6, 7].forEach((m, i) => { const t = add(150 + (i % 4) * 200, 200 + Math.floor(i / 4) * 200, m ? 1 + (i % 4) : 1, m, true, 'player', 'elite'); t.aim = i * 0.8 - 1; t.legT = i; }); K.walk = () => {}; run(4);`);
    await shot('fight', `gear('player', ${ALL}); master('player'); pin.me = [330, 330]; pin.foe = [520, 330]; aim(520, 330); add(430, 250, 4, 6); add(400, 440, 3, 5); add(180, 200, 4, 2); const w = add(300, 330, 3, 3); cast('wrangle', 500); K.turrets.forEach((t) => { t.nextCharge = Infinity; }); run(66);`);
    await shot('guns', `gear('player', ${ALL}); master('player'); pin.me = [200, 500]; pin.foe = [520, 330]; add(420, 260, 4, 6).nextCharge = Infinity; add(560, 210, 3, 5).nextCharge = Infinity; const p = add(180, 220, 4, 2); p.nextRocket = 0; run(56, () => K.mortars.some((m) => (now() - m.born) / (m.at - m.born) > 0.8)); const t = add(250, 500, 3, 1); t.tinker = 1; K.startTinker('player', 250, 500); run(20);`);
    await shot('rockets', `pin.me = [90, 560]; pin.foe = [700, 420]; const ts = [[200, 140, 1, 2], [180, 260, 3, 2], [180, 400, 4, 2], [330, 520, 4, 3]].map((a) => add(...a)); ts.forEach((t) => { t.nextShot = Infinity; t.aim = Math.atan2(420 - t.y, 700 - t.x); }); run(44);`);
    await shot('work', `gear('player', ${ALL}); master('player'); pin.me = [400, 330]; pin.foe = [700, 330]; aim(450, 330); const t = add(450, 330, 2, 1); t.tinker = 1; K.startTinker('player', 450, 330); const u = add(560, 440, 2, 1); u.booster = { ang: -0.6, spin: 0, until: now() + 9e3, bash: true }; u.nextShot = Infinity; cast('construct', 330); K.developPunisher('player', S.buildId); run(40); K.turrets.push(Object.assign(K.makeTurret('player', 900, 250, 440, 1, 'elite', 'crate', now() + 2000, 0, true), { dropAt: now() - 1500 })); run(3);`);
  },
};
console.log('loaded', ((Date.now() - t0) / 1000).toFixed(1));
for (part of parts) { const from = Date.now(); await P[part](); ok(`no errors, ${((Date.now() - from) / 1000).toFixed(1)}s`, !errs.length, errs.splice(0)); }
if (live) await b.disconnect(); else await b.close();
process.exit(bad ? 1 : 0);
