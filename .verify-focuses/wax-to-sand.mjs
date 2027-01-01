// Focus checks for one set of elements; run through .verify-focuses.mjs, which passes the helpers in.
export default ({ start, step, sc, kit, shot, hp, cast, begin, check, hits, still, ev, sleep }) => ({
  async wax() {
    // `still` gives the player 5000 hp; the swarm's total has to be what its bees hold.
    const tidy = () => kit('wax', (sc, k) => { sc.player.hp = k.side('player').bees.reduce((n, b) => n + b.hp, 0); });
    await begin('wax', 'wax-drone');
    await tidy(); await cast('wax-bee-swarm'); const n = await kit('wax', (sc, k) => k.side('player').bees.filter((b) => b.state === 'sortie').length);
    await step(70); await sc((sc) => sc.npc.setPosition(600, 430)); await step(60); const d0 = await hp(); await step(32); await shot('wax-drone-chase');
    const d = await kit('wax', (sc, k) => k.side('player').bees.filter((b) => b.state === 'sortie').map((b) => Math.round(Math.hypot(b.tx - sc.npc.x, b.ty - sc.npc.y))));
    check('eight bees, and they follow and sting (8 a tick)', n === 8 && d.length === 8 && Math.max(...d) < 20 && d0 - await hp() >= 14, [n, d, d0 - await hp()]);
    await begin('wax', 'wax-honeypot');
    await kit('wax', (sc, k) => { const s = k.side('player'); for (const b of s.bees) { b.hp = s.base * 0.3; b.body.hp = b.hp; } }); await tidy();
    await kit('wax', (sc, k) => k.doComb('player', 300, 320)); await step(30); await shot('wax-honeypot-comb');
    const h = await kit('wax', (sc, k) => { const s = k.side('player'), c = s.comb; const r = [Math.round(c.hpMax / s.base * 25), c.cells.filter(Boolean).length, Math.round(c.honey * 10) / 10]; k.burst('player'); s.lastBurstAt = 0; return r; });
    const e = await kit('wax', (sc, k) => { const s = k.side('player'); s.shards = []; k.doComb('player', 600, 320); k.burst('player'); return [s.shards.length, k.combTier('player', 20), k.combTier('player', 60)]; }); await step(4); await shot('wax-honeypot-split');
    check('50 hp, brews about 40 a second, an empty comb still splits', h[0] === 50 && h[1] === 6 && h[2] > 14 && h[2] < 24 && e.join() === '6,2,3', [h, e]);
    await begin('wax', 'wax-monarch');
    await kit('wax', (sc, k) => { const s = k.side('player'); for (const b of s.bees.slice(0, 4)) k.killBee('player', b); }); await tidy();
    const m = await kit('wax', (sc, k) => { k.doSwarm('player', 600, 320); const party = k.side('player').bees.filter((b) => b.state === 'sortie').length; k.doQueen('player'); return [party, k.side('player').queen.until - sc.time.now]; });
    const alive = () => kit('wax', (sc, k) => k.livingBees('player').length); const a0 = await alive(); await step(200); await shot('wax-monarch-reign');
    check('three bees, 15s reign, two hatch in 3.2s', m.join() === '3,15000' && a0 === 21 && await alive() === 23, [m, a0, await alive()]);
  },
  async illusion() {
    await begin('illusion', 'illusion-kaleidoscope');
    const k0 = await sc((sc) => { sc.npc.setPosition(480, 570); sc.illusionKit.doVeil('player', 600, 320); sc.illusionKit.doCrackShot('player', 600, 320); return sc.npc.hp; });
    await step(12); const n = await sc((sc) => sc.illusionKit.decoyShots.length); await shot('illusion-kaleidoscope-fan'); await step(110);
    check('nine illusions, 27 off the walls plus the real 10', n === 9 && k0 - await hp() === 37, [n, k0 - await hp()]);
    await begin('illusion', 'illusion-double');
    const g = await sc((sc) => { const k = sc.illusionKit; k.doGuise('player', 600, 320); return k.side('player').guiseUntil - sc.time.now; }); await step(30); await shot('illusion-double-clone');
    const g0 = await hp(); await sc((sc) => { const s = sc.illusionKit.side('player'); s.cloneX = 600; s.cloneY = 320; s.cloneStored = 100; s.guiseUntil = sc.time.now + 1; }); await step(3); await shot('illusion-double-burst');
    check('5s, pays 40 of 100 and bursts for 25', g === 5000 && g0 - await hp() === 65, [g, g0 - await hp()]);
    await begin('illusion', 'illusion-quickchange');
    const q = await sc((sc) => { const k = sc.illusionKit; k.doRelocate('player'); k.doCrackShot('player', 600, 320); const a = k.shots.length; k.doCrackShot('player', 600, 320); return [a, k.shots.length, k.hopMs('player')]; }); await step(9); await shot('illusion-quickchange-fan');
    const w0 = await hp(); await sc((sc) => { const k = sc.illusionKit; for (const s of k.shots) s.proj.destroy(); k.crack('player', 900, 320, 0); });
    check('three bullets then one, cracks for 5', q.join() === '3,4,2000' && w0 - await hp() === 5, [q, w0 - await hp()]);
  },
  async depths() {
    await begin('depths', 'depths-redtide');
    const s = await kit('depths', (sc, k) => { k.doEutrophication('player', 600, 320); const n = k.shots.length; k.shots = []; k.addAlgae('player', sc.npc, 20); return [n, k.algaeOf(sc.npc), k.o2Of(sc.npc)]; }); await step(60);
    const o = await kit('depths', (sc, k) => k.o2Of(sc.npc)); const drop = Math.round((s[2] - o) * 1000) / 10; await kit('depths', (sc, k) => { k.doEutrophication('player', 600, 320); k.doKraken('player'); }); await step(20); await shot('depths-redtide-spray'); await step(80); await shot('depths-redtide-red-eye');
    check('ten shots, twelve clumps, air goes 2.5 times as fast', s[0] === 10 && s[1] === 12 && drop > 10 && drop < 12, [s, drop]);
    await begin('depths', 'depths-trawler');
    await kit('depths', (sc, k) => { k.doAngler('player', 600, 320); }); await step(40); await shot('depths-trawler-line'); await step(60); const got = await kit('depths', (sc, k) => !!k.heldFish('player'));
    const f0 = await hp(); await kit('depths', (sc, k) => { k.land('player', 'icefish'); k.useFish('player', 600, 320); }); await step(12); await shot('depths-trawler-fish'); await step(45);
    const mid = f0 - await hp(); const left = await kit('depths', (sc, k) => { const l = k.heldFish('player'); k.useFish('player', 600, 320); return [l, k.heldFish('player')]; }); await step(50);
    check('bites in 1.6s, the same fish twice', got && mid === 12 && left[0] === 'icefish' && left[1] === null && f0 - await hp() === 24, [got, mid, left, f0 - await hp()]);
    await begin('depths', 'depths-bait');
    await step(105); await shot('depths-bait-gone'); const b = await kit('depths', (sc, k) => { const s = k.side('player'); const fakes = k.bubbles.filter((x) => x.fake); const h = sc.npc.hp; sc.npc.setPosition(fakes[0].x, fakes[0].y); return [s.hidden, s.lureIds.length, fakes.length, h]; });
    await step(18); await shot('depths-bait-strike'); const st = await kit('depths', (sc, k) => k.stuck.length); check('gone in 1.7s, three baits, 22 and a tooth', b[0] >= 0.98 && b[1] === 3 && b[2] === 3 && st === 1 && b[3] - await hp() >= 22, [b, st, b[3] - await hp()]);
  },
  async ruin() {
    await begin('ruin', 'ruin-buzzsaw');
    const s0 = await hp(); await sc((sc) => sc.ruinKit.doShred('player', 600, 320)); await step(65); await shot('ruin-buzzsaw-return'); await step(115); const thrice = s0 - await hp();
    const f0 = await hp(); await sc((sc) => { sc.ruinKit.doShred('player', 600, 320); sc.ruinKit.wedges.at(-1).eaten = 9; }); await step(35);
    check('cuts three times for 12, 32 when fed', thrice === 36 && f0 - await hp() === 32, [thrice, f0 - await hp()]);
    await begin('ruin', 'ruin-impaler');
    const all = () => sc((sc) => sc.npc.hp + sc.npc.weakHp); await sc((sc) => sc.ruinKit.doSkewer('player', 600, 320)); await step(22); const on = await all(); const rust = await sc((sc) => Math.round(sc.npc.weakHp)); await shot('ruin-impaler-ride'); await step(36);
    const lost = on - await all(); check('rusts 18%, 18 more at the wall, short lock', rust > 885 && rust < 900 && lost >= 18 && lost < 22 && await sc((sc) => [sc.ruinKit.lockMs('player'), sc.ruinKit.fuseMs('player'), sc.ruinKit.skewers.length].join()) === '10000,3000,0', [rust, lost]);
    await begin('ruin', 'ruin-epicentre');
    const r0 = await sc((sc) => { sc.npc.setPosition(390, 320); sc.ruinKit.doSpikes('player'); return sc.npc.hp; }); await step(60); const sp = await sc((sc) => sc.ruinKit.getPlayerSpeedMult()); await step(68); await shot('ruin-epicentre-first'); const one = r0 - await hp(); await step(130);
    check('three eruptions of 15, 25% faster till the last', one === 15 && r0 - await hp() === 45 && sp === 1.25 && await sc((sc) => sc.ruinKit.getPlayerSpeedMult()) === 1, [one, r0 - await hp(), sp]);
  },
  async dune() {
    const shot1 = (o = 600) => sc((sc, o) => { const k = sc.kits.get('dune'), h = sc.npc.hp; sc.player.resetCooldown('dune-striker'); k.doStriker('player', o, 320); return h - sc.npc.hp; }, o);
    const swarm = async () => { await sc((sc) => { const k = sc.kits.get('dune'), s = k.sides.player; for (const [n, v] of [['aimX', 600], ['aimY', 320]]) Object.defineProperty(s, n, { configurable: true, get: () => v, set() {} }); sc.npc.setPosition(600, 320); k.doScry('player', 600, 320); }); const h = await hp(); for (let i = 0; i < 20; i++) { await sc((sc) => sc.npc.setPosition(600, 320)); await step(5); } return h - await hp(); };
    await begin('dune', 'dune-airborne');
    const floor = await shot1(); const d = await sc((sc) => { const f = sc.kits.get('dune').feet; f.jump('player'); return f.h.dashesMax('player'); }); await step(8); const air = await shot1(); await shot('dune-airborne-air'); await step(70);
    const sa = await swarm(); check('18 on the floor, 45 in the air, 2 dashes, a weaker swarm', floor === 18 && air === 45 && d === 2 && sa > 30 && sa <= 48, [floor, air, d, sa]);
    await begin('dune', 'dune-pharaoh');
    const p = await shot1(); const ps = await swarm(); await shot('dune-pharaoh-swarm'); check('17 scarabs, a 21 shot', p === 21 && ps >= 75 && ps <= 85, [p, ps]);
    await begin('dune', 'dune-caravan');
    const c = await sc((sc) => { const k = sc.kits.get('dune'), q = sc.player; q.castAbility('dune-striker', sc.buildPlayerContext(600, 320)); return [k.price('player', 'bomb'), k.soulMax('player'), sc.focusKit.has('player', 'dune-caravan')]; }); const t1 = Date.now(); const r0 = await sc((sc) => sc.player.getCooldownRatio('dune-striker')); await sleep(900); const r = Math.round((Date.now() - t1) / ((await sc((sc) => sc.player.getCooldownRatio('dune-striker'))) - r0));
    await shot('dune-caravan'); check('a bomb for 19, a bar of 180, a slower reload', c[0] === 19 && c[1] === 180 && Math.abs(r - 2700) < 250, [c, r]);
  },
});
