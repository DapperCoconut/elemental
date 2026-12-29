// 2V2 and TAG TEAM in plain duels. node .verify-formats.mjs <part>, against the dev server on :5173.
//   menu | pair | revive1 | revive2 | revive3 | respite | tag | sweep0..sweep7 (every element as ally, second and lead) | mercury,void (just those; solo:mercury for the same in a 1V1)     OUT=<dir> for the menu's screenshots
// Each part is its own browser, half a minute or so: run up to four at once.
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'fs';
const part = process.argv[2] ?? 'pair', out = process.env.OUT;
const b = await puppeteer.launch({ executablePath: process.env.HOME + '/.cache/ms-playwright/chromium_headless_shell-1228/chrome-headless-shell-linux64/chrome-headless-shell', args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'], defaultViewport: { width: 960, height: 640 }, protocolTimeout: 60000 });
const page = await b.newPage(), errs = [];
let bad = 0;
const ok = (name, pass, info = '') => { if (!pass) bad++; console.log(pass ? 'ok  ' : 'FAIL', name, info); };
page.on('pageerror', (e) => errs.push(e.message + ' ' + (e.stack ?? '').split('\n').slice(1, 4).join(' < ')));
await page.goto('http://localhost:5173', { waitUntil: 'domcontentloaded', timeout: 30000 });
await page.waitForFunction(() => window.game?.scene.getScenes(true).some((s) => s.scene.key === 'TitleScene'), { timeout: 40000 });
await page.evaluate(async () => {
  (await import('/src/data/CheatSave.ts')).createCheatSave(); (await import('/src/data/Cheats.ts')).setCheatMode?.(true);
  const g = window.game; g.loop.raf.stop(); g.loop.smoothStep = false; window.__t = g.loop.now;
  const t0 = window.__t, d0 = Date.now(); Date.now = () => d0 + (window.__t - t0);
  const sm = g.scene, r = sm.render.bind(sm); window.__draw = false; // Phaser drops this flag at the end of a render; without it a scene change queued in `update` never drains.
  sm.render = (x) => { if (window.__draw) r(x); else sm.isProcessing = false; };
  window.step = (n) => { for (let i = 0; i < n; i++) { window.__draw = i === n - 1; window.__t += 16; g.loop.step(window.__t); } };
  window.go = (key, data) => { const a = sm.getScenes(true); for (const s of a.slice(1)) sm.stop(s.scene.key); a[0].scene.start(key, data); window.step(8); return sm.getScene(key); };
  window.live = () => sm.getScenes(true).map((s) => s.scene.key);
});
const run = (fn, arg) => page.evaluate(fn, arg).catch((e) => { errs.push('step: ' + e.message.split('\n').slice(0, 4).join(' < ')); return null; });
const shot = async (n) => { if (out) { mkdirSync(out, { recursive: true }); await page.screenshot({ path: `${out}/${n}.png` }); } };
const PAIR = { elementId: 'fire', enemyElementId: 'water', difficulty: 3, format: 'pair', pair: { ally: 'ice', foe: 'earth' } };

if (part === 'menu') {
  const menu = async (name, js) => { const r = await run((js) => { const s = window.go('MenuScene', {}); s.playerChoice = 'fire'; const v = new Function('s', js)(s); window.step(70); return v ?? { phase: s.selectionPhase, live: window.live() }; }, js); await shot(name); return r; };
  const at = "const R=(p)=>{s.selectionPhase=p;s.renderPhase(960,640,480)};const press=(t)=>{const walk=(o)=>o.list?o.list.flatMap(walk):[o];const c=s.children.list.find(o=>o.list&&walk(o).some(k=>k.text===t));if(!c)throw new Error('no button '+t);const h=walk(c).find(k=>k.input)??c;h.emit('pointerdown',{event:{stopPropagation(){}}});h.emit('pointerup',{event:{stopPropagation(){}}})};";
  let r = await menu('setup-1v1', at + "R('encounterSetup');"); ok('set-up', r?.phase === 'encounterSetup');
  r = await menu('setup-2v2', at + "R('encounterSetup');press('2V2');"); ok('2V2 picked', r?.phase === 'encounterSetup');
  r = await menu('ally', at + "R('encounterSetup');press('PICK YOUR ALLY');"); ok('asks for an ally', r?.phase === 'partner', JSON.stringify(r));
  r = await menu('enc-pair', at + "R('encounterSetup');press('PICK YOUR ALLY');s.handleElementClick('ice',960,640,480);"); ok('2V2 rolls the other side', r?.live.includes('EncounterScene'), JSON.stringify(r?.live));
  await run(() => window.step(80)); await shot('enc-pair');
  r = await menu('setup-tag', at + "R('encounterSetup');press('TAG TEAM');"); ok('tag picked', r?.phase === 'encounterSetup');
  r = await menu('enc-tag', at + "R('encounterSetup');press('PICK YOUR TEAM');s.handleElementClick('ice',960,640,480);s.handleElementClick('earth',960,640,480);"); ok('tag rolls the other side', r?.live.includes('EncounterScene'), JSON.stringify(r?.live));
  await run(() => window.step(80)); await shot('enc-tag');
  r = await run(() => { const s = window.game.scene.getScene('EncounterScene'); const z = s.children.list.filter((o) => o.type === 'Zone' && o.width > 140 && o.width < 160); z[1]?.emit('pointerdown'); window.step(60); const n = window.game.scene.getScene('EncounterScene'); return { zones: z.length, second: n.foe === n.fight.foes[1] }; });
  ok('a foe can be read up on', r?.zones === 3 && r.second, JSON.stringify(r)); await shot('enc-tag-2');
  r = await menu('custom-plates', at + "s.enemyChoice='water';R('difficulty');"); ok('custom', r?.phase === 'difficulty');
  r = await menu('custom-tag', at + "s.enemyChoice='water';R('difficulty');press('TAG TEAM');press('START FIGHT');s.goBack();"); ok('back from the bench', r?.phase === 'difficulty', r?.phase);
  r = await menu('custom-pair-foe', at + "s.enemyChoice='water';R('difficulty');press('2V2');press('START FIGHT');s.handleElementClick('ice',960,640,480);"); ok('custom 2V2 asks for a second foe', r?.phase === 'duoEnemy', r?.phase);
  r = await run(() => { const s = window.game.scene.getScene('MenuScene'); s.goBack(); const a = s.selectionPhase; s.goBack(); const b2 = s.selectionPhase; s.pickSides('difficulty'); s.handleElementClick('ice', 960, 640, 480); s.handleElementClick('earth', 960, 640, 480); window.step(30); const A = window.game.scene.getScene('ArenaScene'); return { a, b2, live: window.live(), ally: A.pairKit?.allies?.[0]?.elementId, npc: A.npcElement?.id }; });
  ok('custom 2V2 backs out and starts', r?.a === 'partner' && r.b2 === 'difficulty' && r.ally === 'ice' && r.npc === 'water', JSON.stringify(r));
  await run(() => window.step(60)); await shot('fight-pair');
}
if (part === 'pair') {
  let r = await run((d) => {
    const A = window.go('ArenaScene', d), k = A.pairKit, a = k.ally.body, f = k.foe.body, at = { a: [a.x, a.y], f: [f.x, f.y] };
    A.player.isInvincible = true;
    const hp = { npc: A.npc.hp, a: a.hp, f: f.hp }; let eyes = 0;
    for (let i = 0; i < 80 && !k.leadOut; i++) { window.step(12); if (k.eyeOnAlly) eyes++; }
    return { at, hp, now: { npc: A.npc.hp, a: a.hp, f: f.hp }, eyes, inList: A.enemies.includes(f), anomaly: A.anomalyKit?.active ?? null };
  }, PAIR);
  ok('both seconds stand', r && r.at.a[0] < 400 && r.at.f[0] > 560, JSON.stringify(r?.at));
  ok('the ally hurts foes', r && (r.now.npc < r.hp.npc || r.now.f < r.hp.f), JSON.stringify(r?.now));
  ok('foes hurt the ally', r && r.now.a < r.hp.a); ok('the lead looks at the ally sometimes', r?.eyes > 0, String(r?.eyes)); ok('the second can be hit', r?.inList);
  await shot('pair');
  r = await run((d) => {
    const A = window.go('ArenaScene', d), k = A.pairKit, f = k.foe.body; A.player.isInvincible = true; k.ally.body.isInvincible = true;
    const before = f.hp; A.dealAoeDamageFromOwner(f.x, f.y, 40, 15, 'player'); const aoe = before - f.hp;
    const wasCharge = A.player.ultCharge; k.strike(A.npc, 10); const free = A.player.ultCharge === wasCharge;
    A.npc.takeDamage(9999); window.step(20);
    const mid = { out: k.leadOut, ended: A.gameEnded, x: A.npc.x, listed: A.enemies.includes(A.npc) };
    window.step(120); const still = A.gameEnded;
    f.takeDamage(9999); window.step(3); const won = A.gameEnded; window.step(80);
    return { aoe, free, mid, still, won, live: window.live() };
  }, PAIR);
  ok('a blast hits the second', r?.aoe > 0, String(r?.aoe)); ok("an ally's blow charges nobody's ultimate", r?.free);
  ok('the lead falling is not the end', r?.mid.out && r.mid.x < -500 && !r.mid.ended && !r.still && !r.mid.listed, JSON.stringify(r?.mid)); ok('both down wins', r?.won && r.live.includes('GameOverScene'), JSON.stringify(r?.live));
  r = await run((d) => { const A = window.go('ArenaScene', d), k = A.pairKit; A.player.isInvincible = true; k.foe.body.takeDamage(9999); window.step(10); const e1 = A.gameEnded; A.npc.takeDamage(9999); window.step(3); return { e1, e2: A.gameEnded }; }, PAIR);
  ok('the other order wins too', r && !r.e1 && r.e2, JSON.stringify(r));
  r = await run(() => { const A = window.go('ArenaScene', { elementId: 'fire', enemyElementId: 'water', difficulty: 3 }); window.step(30); const one = A.pairKit.active; A.npc.takeDamage(9999); window.step(2); return { one, ended: A.gameEnded, n: A.enemies.length }; });
  ok('a 1V1 after it is untouched', r && !r.one && r.ended && r.n === 1, JSON.stringify(r));
}
if (part.startsWith('revive')) {
  const n = part.slice(6), quiet = "const A=window.go('ArenaScene',d),k=A.pairKit;A.potionsKit.revived=true;for(const x of [A.npc,k.foe.body,k.ally.body])x.isInvincible=true;";
  let r;
  if (n === '1') {
  r = await run(({ d, quiet }) => new Function('d', quiet + `
    A.player.takeDamage(9999); window.step(2); const down = k.playerDowned, ended = A.gameEnded;
    let n = 0; while (k.playerDowned && !A.gameEnded && n < 60) { window.step(15); n++; }
    const up = !k.playerDowned && A.player.hp > 0, hp = A.player.hp; A.player.isInvincible = false;
    A.player.takeDamage(9999); window.step(3); return { down, ended, up, hp, secs: n * 15 * 16 / 1000, second: A.gameEnded };`)(d), { d: PAIR, quiet });
  ok('the ally picks you up', r?.down && !r.ended && r.up, JSON.stringify(r)); ok('once', r?.second);
  } else if (n === '2') {
  r = await run(({ d, quiet }) => new Function('d', quiet + `
    A.player.takeDamage(9999); window.step(2); k.ally.body.isInvincible = false; k.ally.body.takeDamage(9999); window.step(3); return A.gameEnded;`)(d), { d: PAIR, quiet });
  ok('both of you down loses', r === true);
  } else {
  r = await run(({ d, quiet }) => new Function('d', quiet + `
    const c = k.ally.body; A.player.isInvincible = true; c.isInvincible = false; c.takeDamage(9999); window.step(3); const down = c.downed;
    A.player.body.reset(c.x + 20, c.y); let n = 0; while (c.downed && n < 30) { window.step(10); A.player.body.reset(c.x + 20, c.y); n++; }
    const up = !c.downed && c.hp > 0; c.takeDamage(9999); window.step(3); for (let i = 0; i < 20; i++) { window.step(10); A.player.body.reset(c.x + 20, c.y); }
    const stays = c.downed; A.player.isInvincible = false; A.player.takeDamage(9999); window.step(2); return { down, up, stays, lost: A.gameEnded };`)(d), { d: PAIR, quiet });
  ok('you pick the ally up, once', r?.down && r.up && r.stays, JSON.stringify(r)); ok('alone, a fall is the end', r?.lost);
  }
}
if (part === 'respite') {
  const r = await run((d) => {
    const A = window.go('ArenaScene', d), k = A.pairKit; for (const x of [A.npc, k.foe.body]) x.isInvincible = true;
    A.player.takeDamage(9999); window.step(2); const down = k.playerDowned; k.ally.body.takeDamage(9999); window.step(3);
    const R = window.game.scene.getScene('RespiteScene'), asked = window.live().includes('RespiteScene'); if (!asked) return { down, asked, ended: A.gameEnded };
    const walk = (o) => (o.list ? o.list.flatMap(walk) : [o]), c = R.children.list.find((o) => o.list && walk(o).some((x) => x.text === 'DRINK AND FIGHT ON')), h = walk(c).find((x) => x.input) ?? c;
    for (const e of ['pointerdown', 'pointerup']) h.emit(e, { event: { stopPropagation() {} } });
    window.step(20);
    return { down, asked, up: !k.playerDowned && !A.player.downed && A.player.hp > 0, ended: A.gameEnded };
  }, PAIR);
  ok('a Potion of Respite still works when both are down', r?.down && (!r.asked ? r.ended : r.up && !r.ended), JSON.stringify(r));
}
if (part === 'tag') {
  const r = await run(async () => {
    const url = (f) => performance.getEntriesByType('resource').map((e) => e.name).filter((n) => n.includes(f)).pop();
    const E = await import(url('/src/data/Encounters.ts')), fight = E.rollFight('fire', 4, 6, 'tag', ['fire', 'ice', 'earth']), log = [];
    const A = window.go('ArenaScene', E.encounterArena(fight));
    const note = () => log.push([A.selectedElementId, A.npcSelectedElementId, JSON.stringify(A.npcUpgrades) === JSON.stringify(fight.foes[A.secretTag.enemyIndex].upgrades), A.encounter.foe.elementId, Math.round(A.npc.hp / A.npc.maxHp * 100)]);
    note();
    const drop = (f) => { f.isInvincible = false; f.shieldHp = 0; f.shieldCharges = 0; f.deathDefier = null; f.hp = 1; for (let i = 0; i < 40 && f.hp > 0; i++) f.takeDamage(9999); window.step(130); };
    A.npc.hp = Math.round(A.npc.maxHp / 2); drop(A.player); note(); drop(A.npc); note(); drop(A.npc); note();
    drop(A.npc); return { log, foes: fight.foes.map((f) => f.elementId), live: window.live() };
  });
  const L = r?.log ?? [], F = r?.foes ?? [];
  ok('starts one against one', L[0]?.[0] === 'fire' && L[0][1] === F[0] && L[0][2], JSON.stringify(r));
  ok('the next element steps up, wounds kept', L[1]?.[0] === 'ice' && L[1][1] === F[0] && L[1][4] < 80);
  ok('each foe brings its own gear', L[2]?.[1] === F[1] && L[2][2] && L[2][3] === F[1] && L[3]?.[1] === F[2] && L[3][2]);
  ok('three down wins', r?.live.includes('GameOverScene'));
}
const named = !/^(menu|pair|revive\d|respite|tag|sweep\d)$/.test(part);
if (part.startsWith('sweep') || named) {
  const solo = part.startsWith('solo:'), k = +part.slice(5), ids = await run(async () => { const m = await import(performance.getEntriesByType('resource').map((e) => e.name).filter((n) => n.includes('/src/data/ElementRoster.ts')).pop()); return Object.keys(m.ELEMENT_DATA_MAP).filter((x) => x !== 'quantum'); });
  const mine = named ? part.replace('solo:', '').split(',') : ids.filter((_, i) => i % 8 === k); let n = 0; const t = Date.now();
  for (const id of mine) {
    const before = errs.length, other = ids[(ids.indexOf(id) + 1) % ids.length];
    const r = await run(({ id, other, solo }) => { const A = window.go('ArenaScene', { elementId: 'fire', enemyElementId: id, difficulty: 5, ...(solo ? {} : { format: 'pair', pair: { ally: id, foe: other } }) }), p = A.pairKit; A.player.isInvincible = true; const h = p.ally?.body.hp; window.step(200); const hurt = p.ally?.body.hp < h; let i = 0; const lead = A.npc; while (!p.leadOut && !A.gameEnded && i++ < 100) { lead.isInvincible = false; lead.shieldHp = 0; lead.shieldCharges = 0; lead.hp = 1; lead.takeDamage(9999); window.step(6); } window.step(60); const out = p.leadOut || solo; const f = p.foe?.body; if (f) { f.hp = 1; f.takeDamage(9999); } window.step(4); return { out, won: A.gameEnded, hurt }; }, { id, other, solo });
    n++;
    // Mercury melts and Void wards itself: this blunt a killing does not finish them in a 1V1 either.
    const tough = ['mercury', 'void'].includes(id);
    if (errs.length > before || !r || (!tough && (!r.out || !r.won))) ok(id, false, JSON.stringify(r) + ' ' + errs.slice(before).join(' | ').slice(0, 400));
  }
  console.log(`${n} elements in ${Math.round((Date.now() - t) / 1000)}s`);
}
ok('no errors', errs.length === 0, errs.slice(0, 3).join(' | ').slice(0, 900));
b.process()?.kill('SIGKILL');
process.exit(bad ? 1 : 0);
