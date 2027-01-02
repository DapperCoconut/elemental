// Focus checks for one set of elements; run through .verify-focuses.mjs, which passes the helpers in.
export default ({ start, step, sc, kit, shot, hp, cast, begin, check, hits, still, ev, sleep }) => ({
  async astra() {
    await begin('astra', 'astra-annihilation');
    await sc((sc) => { sc.npc.setPosition(600, 320); sc.astraKit.doComet('player', 550, 320); }); await step(36);
    const h0 = await hp();
    await sc((sc) => sc.astraKit.doAntimatter('player', 550, 320));
    let a = [0, 0, false];
    for (let i = 0; i < 40 && !a[0]; i++) { await step(1); a = await sc((sc) => { const k = sc.astraKit; return [k.photons.length, k.photonMax('player'), !!k.sides.player.comet]; }); }
    const boom = h0 - await hp(); await step(4); await shot('astra-annihilation-photons');
    check('blast on its own comet: 18, five photons, comet spent', a.join() === '5,25,false' && boom === 18, [a, boom]);
    await begin('astra', 'astra-red-giant');
    const g0 = await hp();
    const g = await sc((sc) => { const k = sc.astraKit, s = k.sides.player; sc.npc.setPosition(480, 320); s.mass = 100; k.doSingularity('player'); const none = s.singSince; k.doSupernova('player'); return [none, s.mass, k.dustMass('player'), k.getBarRatio('astra-singularity')]; });
    const nova = g0 - await hp(); await step(10); await shot('astra-red-giant-nova');
    check('no collapse, 80 mass thrown for 52', g.join() === '0,20,15,0' && nova === 52, [g, nova]);
    await begin('astra', 'astra-satellite');
    await sc((sc) => { const k = sc.astraKit; k.doComet('player', 300, 320); k.fighter('player'); }); await step(40);
    await sc((sc) => { const k = sc.astraKit; k.api.fKey.isDown = true; sc.npc.setPosition(350, 320); k.beginSpin('player'); });
    const s0 = await hp(); await step(107); await shot('astra-satellite-orbit');
    const s = await sc((sc) => { const c = sc.astraKit.sides.player.comet; sc.astraKit.api.fKey.isDown = false; return [c?.state, c?.heat, sc.astraKit.photonCount('player')]; });
    const swung = s0 - await hp(); check('orbit hits for 10, at most twice a second, full spin in 1.7s', s[0] === 'held' && s[1] >= 0.98 && s[2] === 1 && swung >= 20 && swung <= 40 && swung % 10 === 0, [s, swung]);
  },
  async memory() {
    await begin('memory', 'memory-paparazzi');
    await sc((sc) => { sc.npc.memoryShards = [Date.now() + 60000, Date.now() + 60000]; sc.memoryKit.doForget('player', 600, 320); });
    const p0 = await hp(); await step(118); const early = p0 - await hp(); await shot('memory-paparazzi-cone'); await step(10);
    const ttl = await sc((sc) => Math.max(...sc.npc.memoryShards.filter((u) => u < Date.now() + 30000).map((u) => u - Date.now())));
    check('flash at 2s, 18 + 5 a stack, 8s static', early === 0 && p0 - await hp() === 28 && ttl > 6000 && ttl <= 8000, [early, p0 - await hp(), ttl]);
    await begin('memory', 'memory-drill');
    await sc((sc) => { sc.memoryKit.handleInput = () => {}; sc.memoryKit.doRebirth('player', 600, 160); }); await step(12); await shot('memory-drill-cross');
    const d0 = await hp();
    const strike = () => sc((sc) => { const k = sc.memoryKit; k.doRebirth('player', 600, 160); const w = k.sides.player.sweep; w.px = 600; w.py = 160; w.ang = 0; const h = sc.npc.hp; k.fireRebirth('player'); return h - sc.npc.hp; });
    const d = [await strike(), await strike()]; check('the crossing line lands, 24 then 30', d.join() === '24,30', [d, d0]);
    await begin('memory', 'memory-final-cut');
    const w = await sc((sc) => { const k = sc.memoryKit; k.startRecording('player', { x: 520, y: 220, w: 200, h: 200 }); return [Math.round(k.frameRect(150, 100, 900, 500).w), k.practiceDamage('player')]; });
    const c0 = await hp(); await step(330); await shot('memory-final-cut-copy'); const before = c0 - await hp();
    await step(312); await shot('memory-final-cut-burst'); await step(20); const after = c0 - await hp();
    check('copy bursts for 18 at the end, 600 frame', w.join() === '600,16' && before === 0 && after === 18, [w, before, after]);
  },
  async string() {
    await begin('string', 'string-unravel');
    await sc((sc) => { const k = sc.stringKit; for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28; k.tie('player', 'snag', sc.npc, 600, 320, undefined, Math.cos(a) * 18, Math.sin(a) * 18); } }); await step(4); await shot('string-unravel-tied');
    const u0 = await hp(); const u = await sc((sc) => { const k = sc.stringKit; const m = k.strandsOf('player', 'snag'); const life = Math.round((m[0].dies - m[0].born) / 1000); k.snap(m[0], sc.npc, 600, 320); return [m.length, life, k.strandsOf('player', 'snag').length]; });
    check('seven strings all go: 16 + 6 x 12', u.join() === '7,18,0' && u0 - await hp() === 88, [u, u0 - await hp()]);
    await begin('string', 'string-nursery');
    await sc((sc) => { const k = sc.stringKit; sc.npc.setPosition(600, 560); k.tie('player', 'snag', null, 860, 200); k.tie('player', 'snag', null, 500, 80); k.doSpiders('player'); }); await step(20); await shot('string-nursery-dance');
    const n0 = await hp(); const n = await sc((sc) => { const k = sc.stringKit; const m = k.strandsOf('player', 'snag'); const left = Math.round((k.spiders[0].until - sc.time.now) / 100); k.snap(m[0], sc.npc, 600, 560); return [k.spiders.length, k.spiders.filter((s) => s.strand === m[1]).length, left]; });
    check('eight spiders move to the other string, 10 a snap', n[0] === 8 && n[1] === 8 && n[2] >= 115 && n0 - await hp() === 10, [n, n0 - await hp()]);
    await begin('string', 'string-puppeteer');
    const p = await sc((sc) => { const k = sc.stringKit; sc.npc.setPosition(600, 390); k.tie('player', 'snag', null, 920, 320); k.makePuppet('player', sc.npc); return [k.puppets.get(sc.npc).until - sc.time.now, k.spiderCount('player')]; });
    const p0 = await hp(); await shot('string-puppeteer-string');
    let gone = -1;
    await sc((sc) => { sc.stringKit.api.upKey.isDown = true; });
    for (let i = 0; i < 30 && gone < 0; i++) { await step(1); if (await sc((sc) => sc.stringKit.strandsOf('player', 'snag').length) === 0) gone = i; }
    await sc((sc) => { sc.stringKit.api.upKey.isDown = false; });
    check('puppet snaps it on touch, 7.5s', p.join() === '7500,3' && gone >= 0 && gone < 15 && p0 - await hp() === 16, [p, gone, p0 - await hp()]);
  },
  async snow() {
    await begin('snow', 'snow-avalanche');
    await kit('snow', (sc, k) => { k.side('player').piles = []; k.addPile('player', 430, 320, 0.5); k.doSnowball('player', 600, 320); });
    const a0 = await hp(); await step(22); await shot('snow-avalanche-ball'); await step(24);
    const a = await kit('snow', (sc, k) => k.side('player').piles.length);
    check('swallows the pile, about 14 + 14', a === 0 && a0 - await hp() >= 27 && a0 - await hp() <= 29, [a, a0 - await hp()]);
    await begin('snow', 'snow-snowplough');
    const p = await kit('snow', (sc, k) => { const s = k.side('player'); s.piles = []; sc.npc.setPosition(520, 320); k.addPile('player', 400, 320, 0.5); k.doSnowblow('player', 600, 320); k.doMachine('player', 300, 450); k.doMachine('player', 400, 450); return [s.blowUntil - sc.time.now, s.machines.length]; });
    const p0 = await hp(); let cones = 0; for (let i = 0; i < 40 && !cones; i++) { await kit('snow', (sc, k) => { k.side('player').blowHeading = 0; }); await step(1); cones = await kit('snow', (sc, k) => k.side('player').cones.length); }
    const dealt = p0 - await hp(); await step(4); await shot('snow-snowplough-cone');
    check('pile thrown ahead for 17, 7.5s, one machine', p.join() === '7500,1' && cones === 1 && dealt === 17, [p, cones, dealt]);
    await begin('snow', 'snow-deep-freeze');
    await step(60);
    await kit('snow', (sc, k) => { k.doMachine('player', 540, 320); k.victim(sc.npc, 'player').chill = 99.9; }); await step(2);
    const f = await kit('snow', (sc, k) => { const v = k.victims.get(sc.npc); return [Math.round((v.frozenUntil - sc.time.now) / 100), v.chill, sc.npc.snowSlowMult, Math.round((k.side('player').machines[0].litUntil - sc.time.now) / 1000), sc.npc.stunnedUntil > Date.now()]; });
    await step(8); await shot('snow-deep-freeze-block'); await step(100);
    const t = await kit('snow', (sc, k) => sc.time.now > k.victims.get(sc.npc).frozenUntil && sc.npc.snowSlowMult > 0);
    check('frozen 1.5s at full chill, then moving', f[0] >= 14 && f[1] === 0 && f[2] === 0 && f[3] === 8 && f[4] && t, [f, t]);
  },
  async space() {
    await begin('space', 'space-rebound');
    const p0 = await hp();
    await kit('space', (sc, k) => { window.__booms = []; const e = k.erupt; k.erupt = function (o, x, y, w, k) { window.__booms.push([Math.round(x), Math.round(y), +w.toFixed(2)]); return e.call(this, o, x, y, w, k); }; const top = k.api.bounds.top; sc.player.setPosition(300, top + 160); sc.npc.setPosition(360, top + 30); k.doBlitz('player', 300, 0); });
    await step(12); await shot('space-rebound-bounce'); await step(110);
    const p = await kit('space', (sc, k) => { delete k.erupt; return [window.__booms, !!k.side('player').blitz]; });
    const hit = p0 - await hp(); check('three eruptions, none above 40', p[0].length === 3 && !p[1] && hit > 20 && hit <= 80, [p, hit]);
    await begin('space', 'space-tesseract');
    const t = await kit('space', (sc, k) => { sc.npc.setPosition(600, 320); k.doSwap('player', 600, 320); const r = k.clusterReach('player'); k.doSwap('player', 600, 320); sc.player.setPosition(300, 500); return [k.side('player').blocks.length, r]; });
    const t0 = await hp(); await step(20); await shot('space-tesseract-squares'); await step(285); const held = t0 - await hp(); await step(12); await shot('space-tesseract-burst');
    check('six squares, burst for 9 each at the end', t.join() === '6,330' && held === 0 && t0 - await hp() >= 18 && (t0 - await hp()) % 9 === 0, [t, held, t0 - await hp()]);
    await begin('space', 'space-vise');
    const v0 = await hp();
    const c0 = await kit('space', (sc, k) => { k.doConstrict('player', 560, 320); const c = k.side('player').cuts[0]; return [c.c, c.until - sc.time.now]; });
    await step(188); await shot('space-vise-seam');
    const c = await kit('space', (sc, k) => [k.side('player').cuts[0].c, sc.npc.x]);
    const cut = v0 - await hp(); check('slides 60px in 3s, 16 then 6 a half second', c0[1] === 7000 && Math.abs(c0[0] - c[0] - 60) < 3 && c[1] < 520 && (cut === 46 || cut === 52), [c0, c, cut]);
  },
});
