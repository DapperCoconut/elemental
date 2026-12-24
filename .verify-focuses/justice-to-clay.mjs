// Focus checks for one set of elements; run through .verify-focuses.mjs, which passes the helpers in.
export default ({ start, step, sc, kit, shot, hp, cast, begin, check, hits, still, ev, sleep }) => ({
  async justice() {
    await begin('justice', 'justice-gladiator');
    // Thrown away from the enemy, so only the way back can land. The stab's own wedge misses too.
    await sc((sc) => { sc.npc.setPosition(420, 320); sc.justiceKit.doColiseum('player'); }); await step(22);
    const g0 = await hp(); await sc((sc) => sc.justiceKit.doStab(100, 320, 'player')); await step(14); await shot('justice-gladiator-bounce'); await step(30);
    const gl = await sc((sc) => { const k = sc.justiceKit; k.sides.player.will = 50; k.sides.player.form = 'flight'; k.sides.player.lastRaw = sc.player.rawDamageTaken; return k.coliseums[0].until - k.coliseums[0].bornAt; });
    const back = g0 - await hp(); await step(63);
    const will = await sc((sc) => sc.justiceKit.sides.player.will);
    check('a missed spear comes back for 15, ring stands 12s, flight nets -1 Willpower a second', back === 15 && gl === 12000 && Math.abs(will - 49) < 0.1, [back, gl, will]);
    await begin('justice', 'justice-samson');
    const s0 = await hp();
    const n = await sc((sc) => { const k = sc.justiceKit; sc.npc.setPosition(800, 320); k.ripWall({ owner: 'player', edge: 'left', x: 32, y: 320, until: sc.time.now + 9999 }, 'player'); return [k.walls.length, Math.round(k.missingEdges.right - sc.time.now), Math.round(k.missingEdges.left - sc.time.now)]; });
    await step(60); await shot('justice-samson-walls'); await step(60);
    const x = await sc((sc) => [Math.round(sc.npc.x), sc.justiceKit.walls.length]);
    check('two walls carry them to the middle for 20 each, back in 9s', n.join() === '2,9000,9000' && Math.abs(x[0] - 480) < 60 && x[1] === 0 && s0 - await hp() === 40, [n, x, s0 - await hp()]);
    await begin('justice', 'justice-martyr');
    await sc((sc) => { sc.npc.setPosition(350, 320); sc.justiceKit.doSheerWill('player'); }); await step(2);
    await sc((sc) => sc.player.takeDamage(40, { source: sc.npc, sourceX: 100, sourceY: 320 })); await step(3);
    const m0 = await hp(); await sc((sc) => sc.justiceKit.doStab(350, 320, 'player')); const stab = m0 - await hp(); await shot('justice-martyr-will'); await step(20);
    check('the next hit is doubled to 40, the thrown spear is 9', stab === 40 && m0 - await hp() === 49, [stab, m0 - await hp()]);
    await step(130); const w0 = await sc((sc) => sc.justiceKit.sides.player.will); await step(125); const w1 = await sc((sc) => sc.justiceKit.sides.player.will);
    check('Sheer Will nets -1 a second', Math.abs((w0 - w1) / 2 - 1) < 0.1, [w0, w1]);
  },
  async dream() {
    await begin('dream', 'dream-sleepwalker');
    await sc((sc) => { sc.npc.setPosition(380, 320); sc.npc.dreamDrowsy = 60; sc.dreamKit.fallAsleep(sc.npc, 'player'); }); await step(2);
    await sc((sc) => sc.dreamKit.doDelve('player')); await step(10);
    const w = await sc((sc) => { const k = sc.dreamKit, v = k.realms.player.victim; v.setPosition(sc.player.x + 60, sc.player.y); const a = v.dreamDrowsy; k.doPillowFight('player', v.x, v.y); return [Math.round((v.dreamDrowsy - a) * 10) / 10, k.getPlayerSpeedMult()]; });
    await step(3); await shot('dream-sleepwalker-claw');
    check('claw puts 4 back, 60% faster inside', w.join() === '4,1.6', w);
    await begin('dream', 'dream-insomniac');
    const i0 = await hp(); const i = await sc((sc) => { const k = sc.dreamKit, g = k.guns.player; const mag = g.mag; k.kickRecoil('player', 0, 1, 0); g.recoilX = g.recoilY = 0; for (let n = 0; n < mag; n++) { g.recoilX = g.recoilY = 0; k.fireSandman('player', sc.player, 600, 320); } return [mag, Math.round(Math.hypot(g.recoilX, g.recoilY) * 10) / 10, g.reloadUntil - sc.time.now]; });
    await step(1); await shot('dream-insomniac-guns'); const shotDmg = i0 - await hp();
    const doze = await sc((sc) => { const k = sc.dreamKit; sc.npc.setPosition(350, 320); sc.npc.dreamDrowsy = 0; k.doPillowFight('player', 350, 320); return sc.npc.dreamDrowsy; });
    check('45 rounds of 4, half the kick, 3s reload, half the drowsiness', i.join() === '45,4.5,3000' && shotDmg === 180 && doze === 17, [i, shotDmg, doze]);
    await begin('dream', 'dream-nightterror');
    const t0 = await hp(); await sc((sc) => { sc.npc.dreamDrowsy = 35; }); await cast('dream-nightmare'); await sc((sc) => { sc.npc.setPosition(800, 100); }); await step(20);
    const [beasts, left] = await sc((sc) => [sc.dreamKit.beasts.length, sc.npc.dreamNightmareUntil - sc.time.now]); await shot('dream-nightterror-beast');
    await sc((sc) => { sc.dreamKit.beasts.length = 0; }); await step(320);
    check('cast at 35, a beast out here, 5s long, up to 20 ticks of 6', beasts === 1 && Math.abs(left - 4660) < 60 && t0 - await hp() >= 114, [beasts, left, t0 - await hp()]);
  },
  async chalk() {
    await begin('chalk', 'chalk-doublecoat');
    const line = () => sc((sc) => { const k = sc.chalkKit; k.doOrange('player'); const s = k.sides.player.session; const len = s.until - sc.time.now; for (let x = 500; x <= 700; x += 16) k.lay('player', s, x, 320, 'orange', x > 500); k.closeSession('player'); return [len, k.dabs.length]; });
    const d0 = await hp(); const d = await line(); await step(62); await shot('chalk-doublecoat-line'); await step(33); const once = d0 - await hp(); await step(90); const both = d0 - await hp();
    check('the line pays twice', d[0] === 2800 && once >= 6 && both >= once * 1.8 && both <= once * 2.4, [d, once, both]);
    await begin('chalk', 'chalk-muralist');
    await sc((sc) => { const k = sc.chalkKit; k.doCongeal('player'); const s = k.sides.player.session; for (let y = 260; y <= 380; y += 8) k.lay('player', s, 400, y, 'congeal', y > 260); window.__life = k.dabs[0].until - s.until; k.closeSession('player'); }); await step(2);
    const m0 = await hp();
    await sc((sc) => { const k = sc.chalkKit; k.onWallBlocked(k.dabs[0], 410, 320, -500, 0); }); const n = await sc((sc) => [sc.chalkKit.splotches.length, window.__life]); await step(12); await shot('chalk-muralist-answer'); await step(40);
    check('a stopped shot goes back and lands, wall stands 10s', n.join() === '1,10000' && m0 - await hp() > 5, [n, m0 - await hp()]);
    await begin('chalk', 'chalk-portraitist');
    const throwOne = async () => { const h = await hp(); await sc((sc) => { sc.npc.setPosition(600, 320); sc.chalkKit.doSplotch('player', 600, 320); }); await step(70); return h - await hp(); };
    const plain = await throwOne(); const same = await sc((sc) => { const k = sc.chalkKit; const r = k.bodyR(sc.npc); const reach = r - 4; k.transform('player', sc.npc, [{ dx: -reach, dy: 0, pdx: 0, pdy: 0, linked: false, kind: 'black', seed: 1 }, { dx: reach, dy: 0, pdx: 0, pdy: 0, linked: true, kind: 'black', seed: 2 }]); return k.stills[0].until - sc.time.now; });
    await sc((sc) => sc.chalkKit.doSplotch('player', 600, 320)); await step(20); await shot('chalk-portraitist-still'); await step(50);
    const painted = await throwOne();
    check('still for 11s, painted bodies take 40% more', same === 11000 && Math.abs(painted / plain - 1.4) < 0.15, [same, plain, painted]);
  },
  async magma() {
    await begin('magma', 'magma-grapeshot');
    await step(160); const c = await sc((sc) => sc.magmaKit.sides.player.blunderCharges);
    await sc((sc) => sc.magmaKit.doBlunder('player', 500, 480)); await step(37);
    const pools = await sc((sc) => [sc.magmaKit.pools.length, sc.magmaKit.sides.player.blunderCharges]); await shot('magma-grapeshot-pools');
    const g0 = await hp(); await sc((sc) => { const p = sc.magmaKit.pools[3]; sc.npc.setPosition(p.x, p.y); }); await step(30);
    check('three charges, every missed pellet a pool, and it burns', c === 3 && pools.join() === '8,2' && g0 - await hp() >= 8, [c, pools, g0 - await hp()]);
    await begin('magma', 'magma-grog');
    await sc((sc) => { sc.npc.setPosition(400, 320); sc.magmaKit.doDrink('player'); }); await step(5);
    const b = await sc((sc) => { const h = sc.player.hp; sc.player.takeDamage(120, { source: sc.npc }); return [h - sc.player.hp, sc.magmaKit.sides.player.numbUntil - sc.time.now]; }); await shot('magma-grog-numb');
    const r0 = await hp(); await step(425); const early = r0 - await hp(); await step(12); await shot('magma-grog-burst');
    check('numb for 7s, then half of 120 goes outward', b[0] === 0 && b[1] > 6900 && early === 0 && r0 - await hp() === 60, [b, early, r0 - await hp()]);
    await begin('magma', 'magma-broadside');
    await sc((sc) => sc.magmaKit.doLimoncello('player')); await step(75);
    const o = await sc((sc) => { const k = sc.magmaKit, s = k.sides.player.ship; const at = k.cannonPos(s, 1); sc.player.setPosition(at.x, at.y); const hull = Math.round(s.hp / 10) * 10; k.doBlunder('player', at.x, at.y); return [hull, s.cannons.filter((q) => q.fuseFrom > 0).length]; });
    await step(60); const balls = await sc((sc) => sc.magmaKit.balls.length); await shot('magma-broadside-guns');
    check('300 hull, one fuse fires three guns', o.join() === '300,3' && balls === 3, [o, balls]);
  },
  async clay() {
    await begin('clay', 'clay-wallcrawler');
    const w = await sc((sc) => { const k = sc.clayKit; sc.player.setPosition(300, 54); k.aimX = 300; k.aimY = 600; sc.npc.setPosition(300, 400); const s = k.side('player'); s.slink = 'wall'; s.wall = 'top'; k.doSlam('player'); s.slink = 'none'; return [k.shards.length, k.slinkBurstsLeft('player')]; });
    const w0 = await hp(); await step(47); const once = w0 - await hp(); await step(20); await shot('clay-wallcrawler-bounce'); await step(40);
    check('five barrages, and the shards hit again on the way back', w.join() === '8,4' && once > 0 && w0 - await hp() > once, [w, once, w0 - await hp()]);
    await begin('clay', 'clay-shatter');
    const s0 = await hp(); await sc((sc) => { sc.npc.setPosition(700, 520); const g = sc.clayKit.golem('player'); g.x = 480; g.y = 320; sc.clayKit.doRupture('player'); }); const first = await sc((sc) => sc.clayKit.shards.length); await step(32); const all = await sc((sc) => sc.clayKit.shards.length); await shot('clay-shatter-waves');
    await sc((sc) => { const k = sc.clayKit; k.spawnShard('player', 640, 520, 0); }); const s1 = await hp(); await step(10);
    check('three waves of eight, 8 a shard', first === 8 && all === 24 && s1 - await hp() === 8, [first, all, s1 - await hp(), s0]);
    await begin('clay', 'clay-strata');
    await sc((sc) => sc.clayKit.enterFuse('player')); await step(3);
    const m = await sc((sc) => { const k = sc.clayKit; const l = k.side('player').hitsLeft; const h = sc.player.hp; sc.player.takeDamage(80, { source: sc.npc }); return [l, k.side('player').hitsLeft, h - sc.player.hp, k.shards.length]; }); await step(8); await shot('clay-strata-chip');
    check('twelve layers, a hit costs one and throws four shards', m.join() === '12,11,0,4', m);
    const split = await sc((sc) => { const k = sc.clayKit; k.shards.length = 0; k.endFuse('player', true); return k.shards.length; });
    check('splitting throws four a layer', split === 44, split);
  },
});
