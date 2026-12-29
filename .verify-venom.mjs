// Headless check of the Venom boss in the real game. Parts are independent: run them side by side, as separate processes.
//   URL=http://localhost:5173 CHROME=... LD_LIBRARY_PATH=... node .verify-venom.mjs <part> [arg] [screenshot-dir]
//   sheet            every shot, floor, bubble, creature and coat on contact sheets
//   look <a>[,<b>]   his body after eating a (and b); `end` / `hardend` the last bodies; add `h` as arg 2 of a pair for hard: hard:<a>,<b>
//   moves <a,b,…>    every move and the ultimate once, counting errors and damage to a player who stands still
//   sweep <k>/<n>    moves for a share of all the strains (about 10s each: 1/8 … 8/8, four at a time)
//   board <quests|keeper|results|start|bounty>  the quest counter, trapdoor and tabs; who keeps it; what a win pays; the way in; a 2V2 bounty
//   tagin            falling, picking another element, and coming back to the same body
//   anomaly          the snake anomaly, whose body sections he shares
//   full <normal|hard> the whole fight, the choice and what is saved
import puppeteer from './node_modules/puppeteer-core/lib/puppeteer/puppeteer-core.js';
const [PART = 'full', ARG = 'normal', SHOTS = null] = process.argv.slice(2);
const browser = await puppeteer.launch({ executablePath: process.env.CHROME, args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'], defaultViewport: { width: 960, height: 640 } });
let bad = 0; const seen = new Set();
const err = (s) => { bad++; const k = s.slice(0, 160); if (!seen.has(k)) { seen.add(k); console.log('  ✗', s.slice(0, 900)); } };
const check = (name, ok, d = '') => { if (!ok) bad++; console.log(ok ? '  ✓' : '  ✗', `[${PART} ${ARG}]`, name, d === '' ? '' : JSON.stringify(d)); };
const page = await browser.newPage();
page.on('pageerror', (e) => err(`${e.message}\n${(e.stack || '').split('\n').slice(1, 6).join('\n')}`));
page.on('console', (m) => { if (m.type() === 'error' && !/404|Failed to load|WebSocket|ERR_/.test(m.text())) err(m.text()); });
await page.goto(process.env.URL ?? 'http://localhost:5173', { waitUntil: 'load', timeout: 90000 });
await page.waitForFunction(() => window.game && window.game.loop.frame > 5, { timeout: 90000 });
const ev = (f, ...a) => page.evaluate(f, ...a);
await ev(async () => {
  const im = (p) => import(/* @vite-ignore */ p);
  await im('/src/game.ts'); window.PD = await im('/src/data/PlayerData.ts'); window.S = { ...(await im('/src/boss/venom/VenomStrains.ts')), ...(await im('/src/boss/venom/VenomStrainsHard.ts')) }; window.LK = await im('/src/boss/venom/VenomLooks.ts'); window.ART = await im('/src/boss/venom/VenomArt.ts'); window.FF = await im('/src/data/FightFormats.ts');
  for (let i = 0; i < 100 && !window.game.scene.keys.ArenaScene; i++) await new Promise((r) => setTimeout(r, 100));
  window.game.loop.sleep(); window.__t = performance.now();
});
const step = (n, draw = false, ms = 16) => ev((n, draw, ms) => { const g = window.game; g.loop.callback = (draw ? g.step : g.headlessStep).bind(g); for (let i = 0; i < n; i++) { window.__t += ms; g.loop.step(window.__t); } }, n, draw, ms);
const shot = async (n) => { if (SHOTS) { await step(2, true); await page.screenshot({ path: `${SHOTS}/${n}.png` }); } };
const fight = async (hard, el = 'fire') => {
  await ev(() => { for (const s of window.game.scene.getScenes(true)) window.game.scene.stop(s.sys.settings.key); }); await step(2);
  await ev((hard, el) => window.game.scene.start('ArenaScene', { mode: 'boss', bossHard: hard, elementId: el, enemyElementId: 'venom-beast', difficulty: 2, tagTeam: FF.freshVenomTagTeam() }), hard, el);
  await step(5); await ev(() => { window.A = window.game.scene.getScene('ArenaScene'); window.K = A.bossKit; A.player.maxHp = 1e6; A.player.hp = 1e6; });
};
/** Straight into a body, past the eating. */
const wear = (eaten, phase) => ev((eaten, phase) => { K.eaten = eaten; K.phase = phase; K.bubbles.slice().forEach((b) => b); K.clearField(); K.grown = 1; K.become(); K.nextMove = 1e9; }, eaten, phase);
const pairOf = async (id) => ev(async (id) => { const { RECIPES } = await import('/src/data/Recipes.ts'); return RECIPES.find((r) => r.result === id)?.ingredients ?? null; }, id);

if (PART === 'board') {
  await ev(async () => { const im = (p) => import(/* @vite-ignore */ p); window.Q = await im('/src/quests/Quests.ts'); window.QD = await im('/src/quests/QuestData.ts'); window.VS = await im('/src/boss/venom/VenomSave.ts'); window.EO = await im('/src/data/ElementObtain.ts');
    const key = 'elemental_quests'; window.setLine = (o) => { const p = JSON.parse(localStorage.getItem(key) ?? '{}'); for (const [k, v] of Object.entries(o)) p[k] = { open: true, done: 0, accepted: false, count: [], seen: [], ...p[k], ...v }; localStorage.setItem(key, JSON.stringify(p)); }; });
  const go = async (scene, data, frames = 60) => { await ev(() => { for (const s of window.game.scene.getScenes(true)) window.game.scene.stop(s.sys.settings.key); }); await step(2); await ev((s, d) => window.game.scene.start(s, d), scene, data); await step(frames); };
  // Tweens run on the wall clock: tie it to the steps.
  await ev(() => { const t0 = window.__t, d0 = Date.now(); Date.now = () => d0 + (window.__t - t0); }); const settle = () => step(110);
  await ev(() => { setLine({ hunt: { done: 1, journal: true }, venom: { done: 4 } }); PD.unlockElement('oil'); });
  if (ARG === 'quests') {
    await go('QuestScene', { giver: 'venom' }); check('locked before quest 5 is paid', await ev(() => !Q.hasTrapdoorKey() && Q.giverPhase('venomHard') === 'locked'));
    await shot('q1-locked'); await ev(() => setLine({ venom: { done: 5 } })); check('quest 5 pays the key', await ev(() => Q.hasTrapdoorKey() && !Q.hasForbiddenKey()));
    await ev(() => game.scene.getScene('QuestScene').openHatch()); await step(20); await settle(); await step(10); await shot('q2-hatch'); await ev(() => game.scene.getScene('QuestScene').closePaid());
    await ev(() => { PD.markVenomDefeated(); setLine({ venomHard: { done: 9 } }); Q.acceptQuest('venom'); }); check('one at a time', await ev(() => { Q.acceptQuest('venomHard'); return Q.busyWith('venomHard') === 'venom' && Q.giverPhase('venomHard') === 'offer'; }));
    await go('QuestScene', { giver: 'venom' }); await ev(() => { const s = game.scene.getScene('QuestScene'); s.line = 'venomHard'; s.drawSheet(); }); await step(10); await shot('q3-hardline');
    await ev(() => { setLine({ venom: { accepted: false }, venomHard: { done: 19 } }); Q.acceptQuest('venomHard'); }); await go('QuestScene', { giver: 'venom' }); await shot('q4-last'); await ev(() => game.scene.getScene('QuestScene').openHatch()); await step(20); await settle(); await step(10); await shot('q5-hatch2');
    await go('QuestLogScene', { tab: 'quests' }); await shot('q6-log'); check('how to get', true, await ev(() => ['ink', 'alcohol', 'void', 'dream', 'justice', 'radiation'].map((e) => EO.howToGet(e))));
  }
  if (ARG === 'keeper') for (const fate of ['spare', 'kill']) {
    await ev((f) => { VS.settleVenom('fire', true, f); setLine({ venom: { done: 20 }, venomHard: { done: 20 }, venomEndless: { done: 9 } }); }, fate); check(`after ${fate}`, true, await ev(() => [QD.getGiver('venom').name, QD.getGiver('venomEndless').name, Q.mainLine('venom'), Q.giverPhase('venomEndless')]));
    await go('QuestScene', { giver: 'venom' }, 90); await shot(`k-${fate}`); await go('LabScene', {}, 60); await shot(`k-${fate}-lab`); await go('DisgracedLabScene', {}, 60); await shot(`k-${fate}-grave`);
  }
  if (ARG === 'results') {
    const purse = () => ev(() => [PD.getDivineNuclei(), JSON.parse(localStorage.getItem(Object.keys(localStorage).find((k) => k.includes('potion'))) ?? '{}').crates ?? {}]);
    for (const [tag, d, want] of [['normal-new', { bossHard: false, playerElementId: 'fire' }, 1], ['normal-again', { bossHard: false, playerElementId: 'fire' }, 0], ['normal-other', { bossHard: false, playerElementId: 'water' }, 1], ['hard-new', { bossHard: true, playerElementId: 'fire', venomChoice: 'spare' }, 2], ['hard-again', { bossHard: true, playerElementId: 'fire', venomChoice: 'kill' }, 0]]) {
      const was = await purse(); await go('GameOverScene', { playerWon: true, mode: 'boss', difficulty: 3, enemyElementId: 'venom-beast', ...d }, 60); await settle(1200); await step(5); const now = await purse(); check(`${tag} pays ${want} divine`, now[0] - was[0] === want, now[1]); await shot(`r-${tag}`);
    }
    check('fate', await ev(() => VS.venomFate() === 'kill'));
  }
  if (ARG === 'start') {
    await ev(() => PD.markVenomHardDefeated('kill')); for (const hard of [false, true]) { await go('MenuScene', { mode: 'boss', hard }, 10); await ev(() => { const m = game.scene.getScene('MenuScene'); m.playerChoice = 'water'; m.selectionPhase = 'difficulty'; m.renderPhase(960, 640, 480); }); await step(30); await settle(); await step(5); await shot(`r-start-${hard ? 'hard' : 'normal'}`); }
    await ev(() => game.scene.getScene('MenuScene').launchBoss()); await step(20); check('the hard fight starts from the menu', await ev(() => { const a = game.scene.getScene('ArenaScene'); return !!a.bossKit && a.isBossHard; }));
  }
  if (ARG === 'bounty') {
    await ev(() => { PD.markVenomDefeated(); setLine({ venomHard: { done: 1 } }); Q.acceptQuest('venomHard'); }); await go('MenuScene', { encounterWith: 'fire', bounties: true }, 40); await settle(); await step(5); await shot('b-poster');
    await ev(async () => { const { bountyFight } = await import('/src/quests/BountyFoes.ts'); window.F = bountyFight(Q.openBounties()[0].bounty, 'fire'); }); await go('EncounterScene', { playerElement: 'fire', fight: await ev(() => F), shown: 0 }, 30); await settle(); await step(5); await shot('b-versus');
    await ev(async () => { const { startEncounterFight } = await import('/src/scenes/EncounterScene.ts'); startEncounterFight(game.scene.getScene('EncounterScene'), F); }); await step(120); await shot('b-fight');
    check('two a side', await ev(() => { const a = game.scene.getScene('ArenaScene'), k = a.pairKit; return a.npcElement.id === 'oil' && !!k; }));
    await ev(async () => { const { noteFoeBeaten } = await import('/src/scenes/arena/ArenaQuests.ts'); noteFoeBeaten(game.scene.getScene('ArenaScene')); }); check('the win is counted', await ev(() => Q.giverPhase('venomHard') === 'ready'));
  }
}
if (PART === 'tagin') {
  await ev(() => { PD.markVenomDefeated(); PD.markVenomHardDefeated('kill'); }); await fight(true); await step(260); await wear(['fate', 'light'], 2); await ev(() => { K.hp = 500; A.npc.hp = 500; }); await step(20);
  const was = await ev(() => K.getResumeState()); await ev(() => { A.player.maxHp = 100; A.player.hp = 0; A.player.emit('defeated'); }); await step(160);
  check('back to the picker', await ev(() => { const m = game.scene.getScene('MenuScene'); return m.sys.isActive() && m.isBossHard && m.bossTag?.usedElements.includes('fire'); }));
  await ev(() => { const m = game.scene.getScene('MenuScene'); m.handleElementClick('water', 960, 640, 480); }); await step(5); await shot('tagin'); await ev(() => game.scene.getScene('MenuScene').launchBoss()); await step(40);
  const now = await ev(() => { window.A = game.scene.getScene('ArenaScene'); return { ...A.bossKit.getResumeState(), as: A.elementId, hard: A.isBossHard, left: A.tagTeam.pledgesLeft }; }); check('the same body and wounds, one switch fewer', now.as === 'water' && now.hard && now.phaseIdx === was.phaseIdx && JSON.stringify(now.eaten) === JSON.stringify(was.eaten) && Math.abs(now.hp - was.hp) < 60 && now.left === 1, { was, now });
}
if (PART === 'anomaly') {
  for (const kind of ['snake', 'arena']) {
    await ev(() => { for (const s of window.game.scene.getScenes(true)) window.game.scene.stop(s.sys.settings.key); }); await step(2); await ev(() => game.scene.start('ArenaScene', { elementId: 'fire', enemyElementId: 'water', difficulty: 3 })); await step(60);
    await ev((kind) => { window.A = game.scene.getScene('ArenaScene'); for (const f of [A.player, A.npc]) { f.maxHp = 1e6; f.hp = 1e6; } const k = A.anomalyKit; for (let i = 0; i < 200 && !k.rune; i++) k.reset(true); k.rune.kind = kind; k.wake(); }, kind);
    await step(240); check(`${kind}: sections in the field`, await ev(() => { window.SEC = A.anomalyKit.parts; return SEC.length > 0 && A.npc.active; }), await ev(() => SEC.length));
    const hp = await ev(() => { const h = A.npc.hp; for (const p of SEC) p.takeDamage(20); return h; }); await step(3); const now = await ev(() => A.npc.hp); check(`${kind}: a hit on one reaches the foe`, now < hp, hp - now); await shot(`anomaly-${kind}`);
  }
}
if (PART === 'sheet') {
  await ev(() => { for (const s of window.game.scene.getScenes(true)) window.game.scene.stop(s.sys.settings.key); window.game.scene.start('GameOverScene', { playerWon: true, playerElementId: 'fire', difficulty: 1 }); }); await step(4);
  const all = await ev(() => { window.ALL = [S.PLAIN, ...S.BASE_STRAINS, ...S.FUSED_STRAINS, ...S.ABSTRACT_STRAINS, ...S.ABSTRACT_FUSED, S.UNSTABLE, S.FLESH]; return ALL.length; });
  for (let from = 0; from < all; from += 8) {
    await ev((from) => { const sc = window.game.scene.getScene('GameOverScene'); window.gg?.destroy(); const g = window.gg = sc.add.graphics().setDepth(9999); g.fillStyle(0x1a201a, 1); g.fillRect(0, 0, 960, 640);
      ALL.slice(from, from + 8).forEach((s, i) => { const y = 42 + i * 78, now = 51234, p = s.pal;
        const segs = Array.from({ length: 5 }, (_, k) => ({ x: 170 - k * 26, y: y + Math.sin(k) * 6, a: 0, r: k ? 26 - k * 2 : 27 })); ART.drawSlug(g, { segs, pal: p, id: s.id, now, hard: false, open: 0.3, claws: 0.2, charge: 0, hurt: 0, rot: 0.3, look: 0.4, spent: false, grown: 1 });
        LK.drawShot(g, { ...s.shot, x: 270, y, a: 0.3, born: 0, pal: p, n: 3 }, now); LK.drawPool(g, { x: 350, y, r: 34, spec: s.floor, pal: p, born: now - 2000, dies: now + 3000, hitAt: 0, seed: 0.37 }, now); LK.drawPool(g, { x: 430, y, r: 34, spec: s.floor, pal: p, born: now - 2000, dies: now + 3000, hitAt: 0, seed: 0.77, litAt: 1 }, now + 400);
        LK.drawBubble(g, { spec: s.bubble, pal: p, x: 520, y, fx: 520, fy: y, born: 0, lands: now - 3000, seed: 1, mem: s.id === 'fate' ? 5 : 0, size: 1 }, now, 0.5);
        (s.broods ?? [s.brood]).forEach((b, k) => LK.drawMinion(g, { spec: b, pal: p, x: 600 + k * 50, y, a: 0.4, born: 0, seed: 1, mode: 0, healer: !s.broods }, now)); LK.drawBeam(g, { x: 750, y, a: 0, w: 40, len: 190, born: 0, fires: 1, ends: now + 999, pal: p, look: s.beam.look }, now); }); }, from);
    await shot(`sheet${from / 8}`);
  }
}
if (PART === 'look') {
  const hard = ARG.startsWith('hard:') || ARG === 'hardend', what = ARG.replace('hard:', ''); await fight(hard); await step(60); if (ARG === 'plain') await shot('plain-intro'); await step(160);
  if (what === 'end' || what === 'hardend') await wear(hard ? ['slime', 'fate', 'light'] : ['fire', 'water', 'air'], 3); else if (what !== 'plain') { const e = what.split(','); await wear(e, e.length); }
  const go = (m) => ev((m) => { K.setMode('slither'); K.nextMove = K.now + 99999; K.last = m; K.moves[m](); K.nextMove = K.now + 99999; }, m), tag = ARG.replace(/[:,]/g, '-');
  await ev(() => A.player.body.reset(520, 380)); await step(70); await go('bubbles'); await step(100); await shot(`${tag}-1bubbles`); await go('laser'); await step(70); await shot(`${tag}-2warn`); await step(28); await shot(`${tag}-3laser`); await step(80); await go('barrage'); await step(80); await shot(`${tag}-4barrage`); await step(70); await go('cone'); await step(70); await shot(`${tag}-5cone`); await step(130);
  await go('charge'); await step(40); await shot(`${tag}-6charge`); await step(120); if (what !== 'plain') { await go('ult'); await step(100); await shot(`${tag}-7ult`); await step(90); await shot(`${tag}-8ult`); }
}
if (PART === 'moves' || PART === 'sweep') {
  const ids = await ev(() => [...S.BASE_STRAINS, ...S.FUSED_STRAINS].map((s) => [false, s.id]).concat([...S.ABSTRACT_STRAINS, ...S.ABSTRACT_FUSED].map((s) => [true, s.id]), [[false, 'unstable'], [true, 'flesh']]));
  const [k, n] = ARG.split('/').map(Number), list = PART === 'moves' ? ids.filter((i) => ARG.split(',').includes(i[1])) : ids.filter((_, i) => i % n === k - 1);
  for (const [hard, id] of list) {
    const pair = await pairOf(id); await fight(hard); await step(180);
    if (id === 'unstable' || id === 'flesh') await wear(hard ? ['slime', 'fate', 'light'] : ['fire', 'water', 'air'], 3); else await wear(pair ?? [id], pair ? 2 : 1);
    const r = await ev((id) => {
      const g = window.game, out = { id: K.strain.id, dmg: {}, most: {}, minions: 0, lost: false }; g.loop.callback = g.headlessStep.bind(g); const run = (n, f) => { for (let i = 0; i < n; i++) { window.__t += 16; g.loop.step(window.__t); A.npc.hp = A.npc.maxHp; f?.(); } };
      for (const m of ['bubbles', 'bubbles', 'laser', 'cone', 'barrage', 'charge', 'ult']) {
        if (m === 'ult' && !K.strain.ult) continue; A.player.body.reset(500, 330); const was = A.player.hp; if (K.mode === 'done') { out.lost = true; break; }
        K.nextMove = K.now + 1e6; K.setMode('slither'); K.last = m; K.moves[m](); K.nextMove = K.now + 1e6; let most = 0;
        run(m === 'ult' ? 420 : 200, () => { K.nextMove = K.now + 1e6; most = Math.max(most, K.shots.length + K.pools.length + K.blasts.length); out.minions = Math.max(out.minions, K.minions.length); }); out.dmg[m] = Math.round(was - A.player.hp); out.most[m] = most; A.player.hp = 1e6;
      }
      out.wants = id; out.nan = [K.x, K.y, A.player.x, A.player.y].some((v) => !Number.isFinite(v)); return out;
    }, id);
    check(id, r.id === id && !r.nan && !r.lost && r.dmg.ult !== 0, { ...r.dmg, brood: r.minions, most: r.most.ult });
  }
}
if (PART === 'full') {
  const hard = ARG === 'hard'; await fight(hard); await step(200); const forms = [];
  for (let ph = 0; ph < 4; ph++) {
    forms.push(await ev(() => K.strain.id)); await step(700); check(`body ${ph + 1} still up after 11s`, await ev((ph) => K.phase === ph, ph), await ev(() => [K.phase, K.mode, Math.round(A.npc.hp)]));
    if (ph === 0) { const r = await ev(() => { const hp = A.npc.hp, s = K.parts[4]; s.takeDamage(20); const one = hp - A.npc.hp; return one; }); check('his body can be hit', r > 0, r); }
    await ev(() => { A.npc.isInvincible = false; A.npc.takeDamage(99999); }); await step(150); if (ph < 3) { await shot(`${ARG}-eat${ph}`); const r = await ev(() => K.getResumeState()); check('handed on whole while he eats', r?.phaseIdx === ph + 1 && r.eaten.length === ph + 1, r); await step(150); }
  }
  forms.push('…'); check('what he turned into', true, forms); await step(60); await shot(`${ARG}-down`);
  if (hard) { await step(180); await shot(`${ARG}-choice`); check('two endings offered', await ev(() => K.choice.length > 4)); await ev(() => K.decide('spare')); await step(110); await shot(`${ARG}-spared`); await step(120); check('Dream is given', await ev(() => PD.isElementUnlocked('dream'))); } else await step(200);
  await step(200); check('the fight ends as a win', await ev(() => window.game.scene.isActive('GameOverScene')), await ev(() => window.game.scene.getScenes(true).map((s) => s.sys.settings.key))); await step(120); await shot(`${ARG}-results`);
}
console.log(bad ? `✗ ${bad} problem(s)` : '✓ clean'); await browser.close(); process.exit(bad ? 1 : 0);
