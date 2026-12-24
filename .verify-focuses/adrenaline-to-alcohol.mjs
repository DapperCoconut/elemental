// Focus checks for one set of elements; run through .verify-focuses.mjs, which passes the helpers in.
export default ({ start, step, sc, kit, shot, hp, cast, begin, check, hits, still, ev, sleep }) => ({
  async adrenaline() {
    const A = 'adrenaline';
    // The ball meets the enemy at 600px/s, straight or after `n` walls.
    const ball = async (n) => { const h = await hp(); await kit(A, (sc, k, n) => { const b = k.spawnBall('player', 560, 320, 600, 0); b.strokes = n; }, n); await step(6); return h - await hp(); };
    await begin(A, 'adrenaline-backnine');
    const straight = await ball(0);
    await kit(A, (sc, k) => { k.balls = []; sc.npc.setPosition(600, 420); const b = k.api.bounds; k.spawnBall('player', 600, b.bottom - 60, 0, 700); });
    const h0 = await hp(); await step(5); await shot('adrenaline-backnine-putt'); await step(20);
    const w = await kit(A, (sc, k) => [k.balls[0]?.strokes, k.balls[0] ? k.par(k.balls[0]) : -1]); const banked = h0 - await hp();
    const five = await (async () => { await kit(A, (sc, k) => { k.balls = []; sc.npc.setPosition(600, 320); }); return ball(5); })();
    check('a real bank adds damage, five walls triple the straight putt', w[0] >= 1 && w[1] <= 4 && banked > straight && five >= straight * 2.8, { straight, banked, five, w });

    await begin(A, 'adrenaline-playbook');
    const p0 = await hp();
    await kit(A, (sc, k) => { k.prepE('player'); k.doE('player'); }); await step(80);
    const c = await kit(A, (sc, k) => { k.catchBall('player', 1); return k.side('player').td.receivers.filter((r) => r.caught).length; });
    await step(14); await shot('adrenaline-playbook-rush'); await step(130);
    check('all three charge: 24 + 14 + 14', c === 3 && p0 - await hp() === 52, [c, p0 - await hp()]);

    await begin(A, 'adrenaline-thrasher');
    const t0 = await hp();
    await kit(A, (sc, k) => { sc.npc.setPosition(420, 320); k.doF('player'); k.side('player').skate.combo = 20; k.startRam('player', true, 0); });
    await step(12);
    const t = await kit(A, (sc, k) => { const s = k.side('player'); return [s.skate?.combo, !!s.skate?.ram, s.helmet, k.skateMs('player')]; });
    await shot('adrenaline-thrasher-ride');
    check('ram for 38, still riding on half the combo with the helmet', t0 - await hp() === 38 && t[0] === 10 && !t[1] && t[2] === 3 && t[3] === 14000, [t0 - await hp(), t]);
  },

  async forsake() {
    const F = 'forsake';
    await begin(F, 'forsake-keg');
    const n = await kit(F, (sc, k) => { k.sticks = []; k.doE('player', 700, 320); const st = k.sticks[0]; st.x = 340; st.y = 320; st.born = sc.time.now - 500; k.bat(st, 0, 1.6); return [k.sticks.length, Math.round(k.side('player').readyAt.e - sc.time.now)]; });
    await step(9); await shot('forsake-keg-split');
    const k0 = await hp(); await kit(F, (sc, k) => { k.sticks[1].x = sc.npc.x - 20; k.sticks[1].y = 320; k.sticks = [k.sticks[1]]; }); await step(2);
    check('one hit, three sticks, a split one for 10, back in 4.5s', n[0] === 3 && n[1] === 4500 && k0 - await hp() === 10, [n, k0 - await hp()]);

    await begin(F, 'forsake-mine');
    const bite = async (d) => { const h = await hp(); await kit(F, (sc, k, d) => { k.ensureGrid(); k.depth.fill(d); k.side('player').drill = { until: sc.time.now + 40, nextTick: 0, len: 40 }; sc.npc.setPosition(350, 320); k.aimAngle = () => 0; }, d); await step(5); return h - await hp(); };
    const flat = await bite(0), deep = await bite(9);
    const dig = async (plain) => { await kit(F, (sc, k, plain) => { if (plain) k.focus = () => false; else delete k.focus; k.depth.fill(0); k.prog.fill(0); k.gridDirty = true; k.side('player').drill = { until: sc.time.now + 3000, nextTick: 0, len: 3000 }; }, plain); await step(120); return kit(F, (sc, k) => { const i = k.tileAt(sc.player.x, sc.player.y); return k.depth[i] * 10 + k.prog[i]; }); };
    const slow = await dig(true), fast = await dig(false); await shot('forsake-mine-pit');
    check('3 on flat ground, 6 at the bottom, digs 1.6x as fast', flat === 3 && deep === 6 && Math.abs(fast / slow - 1.6) < 0.05, [flat, deep, slow, fast]);

    await begin(F, 'forsake-damnation');
    const d0 = await hp();
    const a = await kit(F, (sc, k) => { k.ensureGrid(); k.depth.fill(6); k.gridDirty = true; k.doF('player'); const n = k.hands.length; k.side('player').sins = 15; return [n, k.handsFor('player')]; });
    await step(52); const h = await kit(F, (sc, k) => { const h = k.holds.get(sc.npc); return h ? [h.grips, Math.round(h.until - sc.time.now)] : null; }); await shot('forsake-damnation-hands'); await step(180);
    check('four hands (nine with sins), stacked grips burn hard', a[0] === 4 && a[1] === 9 && h && h[0] >= 3 && h[1] > 1800 && d0 - await hp() >= 28, [a, h, d0 - await hp()]);
  },

  async alkaline() {
    const K = 'alkaline';
    await begin(K, 'alkaline-handball');
    const c0 = await hp();
    // Up off the ceiling and into the enemy.
    await kit(K, (sc, k) => { const b = k.api.bounds; sc.npc.setPosition(300, b.top + 160); sc.player.setPosition(300, b.top + 330); k.shots = []; k.baseShot('player', 'cube', 300, b.top + 60, 0, -520, 9, 2400); });
    await step(26); const c1 = c0 - await hp(); await shot('alkaline-handball-cube');
    const c = await kit(K, (sc, k) => k.shots.filter((s) => s.kind === 'cube').map((s) => [s.walls, s.bodies, s.power])[0]);
    check('a wall is worth 35%, and the cube survives the hit', c1 >= 11 && c1 <= 13 && c && c[0] >= 1 && c[1] === 1, [c1, c]);

    await begin(K, 'alkaline-army');
    await kit(K, (sc, k) => { const s = k.side('player'); s.authority = 1000; s.form = 'acid'; for (const cx of [4, 6, 8, 10]) k.makeBuilding('player', 'barracks', cx, 9, 'acid'); });
    await step(170);
    const before = await kit(K, (sc, k) => { const s = k.side('player'); s.authority = 500; const n = k.liveTroops().length; k.buildings.find((b) => b.kind === 'barracks').nextAt = 0; return n; }); await step(1);
    const paid = await kit(K, (sc, k) => [k.liveTroops().length, 500 - k.side('player').authority]);
    for (let i = 0; i < 14; i++) { await kit(K, (sc, k) => { k.side('player').authority = 1000; for (const b of k.buildings) b.nextAt = 0; }); await step(2); }
    const army = await kit(K, (sc, k) => { const id = k.buildings[0].id; k.mark('player', sc.npc, k.markMs('player'), false); return [k.liveTroops().length, k.troops.filter((t) => t.home === id).length, k.side('player').marks.get(sc.npc).until - sc.time.now]; });
    await step(30); await shot('alkaline-army-troops');
    check('a troop for 21, twelve in all, four a barracks, 8s mark', paid[0] === before + 1 && Math.abs(paid[1] - 21) < 1 && army.join() === '12,4,8000', [before, paid, army]);

    await begin(K, 'alkaline-junta');
    const l = await kit(K, (sc, k) => { const s = k.side('player'); s.authority = 499; const no = k.canCast('player', 'q', 0, 0); s.authority = 500; const yes = k.canCast('player', 'q', 0, 0); k.doQ('player'); s.authority = 100; k.doClick('player', 600, 320); return [no, yes, s.mode, Math.round(s.modeUntil - sc.time.now), k.bombRuns[0].pts.length]; });
    const b0 = await hp(); await kit(K, (sc, k) => { const p = k.bombRuns[0].pts[5]; sc.npc.setPosition(p.x + 20, p.y); }); await step(55); await shot('alkaline-junta-bombs'); await step(40);
    check('500 authority, 15s, and the sixth bomb lands', l.join() === 'false,true,dictator,15000,6' && b0 - await hp() === 13, [l, b0 - await hp()]);
  },

  async harvest() {
    const H = 'harvest';
    await begin(H, 'harvest-overgrowth');
    await kit(H, (sc, k) => { const p = k.plant('player', 'purple', 300, 400); k.setStage(p, 3); k.plant('player', 'purple', 300, 200); });
    await step(285);
    const grown = await kit(H, (sc, k) => k.plants.find((p) => p.y === 200).stage); await step(285);
    const o = await kit(H, (sc, k) => { const n = k.plants.length; for (let i = 0; i < 40; i++) k.plant('player', 'purple', 60 + (i % 10) * 60, 220 + Math.floor(i / 10) * 60); return [n, k.plants.length]; });
    await step(20); await shot('harvest-overgrowth-garden');
    check('stage 2 inside 4.6s, one new plant by itself, 22 at most', grown === 2 && o[0] === 3 && o[1] === 22, [grown, o]);

    await begin(H, 'harvest-bumpercrop');
    await kit(H, (sc, k) => k.doE('player', 480, 200)); await step(75);
    const seeds = await kit(H, (sc, k) => k.plants.filter((p) => p.kind === 'red').length + k.lobs.length);
    await kit(H, (sc, k) => { k.plants = []; k.lobs = []; for (const [x, y] of [[600, 320], [660, 320], [540, 320], [600, 380], [600, 260]]) k.setStage(k.plant('player', 'red', x, y), 2); });
    const m0 = await hp(); await step(1); await shot('harvest-bumpercrop-chain');
    const m = await kit(H, (sc, k) => Math.round(Math.max(...k.plants.map((p) => p.armedAt)) - sc.time.now));
    // Stood on one, 60px from four more: 16 + 3 x 8.
    check('eight seeds, a chain of three for 8, back in 3.5s', seeds === 8 && m0 - await hp() === 40 && m > 3400 && m <= 3500, [seeds, m0 - await hp(), m]);

    await begin(H, 'harvest-skinwalker');
    const r = await kit(H, (sc, k) => { sc.npc.setPosition(360, 320); k.doF('player', 600, 320); return k.maxPlants('player'); }); await step(8);
    const pol = await kit(H, (sc, k) => k.pollen.has(sc.npc)); await shot('harvest-skinwalker-cut');
    const s0 = await kit(H, (sc, k) => { k.doR('player', 0, 0); const tm = k.torments.get(sc.npc); return tm ? Math.round(tm.until - tm.start) : 0; });
    await step(150); const w0 = await hp();
    await kit(H, (sc, k) => { const m = k.torments.get(sc.npc).mimic; m.state = 'rush'; m.repel = false; m.x = sc.npc.x + 60; m.y = sc.npc.y; }); await step(20); await shot('harvest-skinwalker-mimic');
    check('cut, pollinated, cracked open for 28s, 22 a blow', r === 8 && pol && s0 === 30200 && w0 - await hp() === 22, [r, pol, s0, w0 - await hp()]);
  },

  async alcohol() {
    const L = 'alcohol';
    await begin(L, 'alcohol-flambe');
    const ch = await kit(L, (sc, k) => k.side('player').charges);
    const f0 = await hp();
    await kit(L, (sc, k) => { for (const x of [555, 600, 645]) k.addPuddle('player', x, 320, 34, false); k.burnTickAt = sc.time.now + 1e6; k.ignite(k.puddles[0]); });
    const life = await kit(L, (sc, k) => Math.round(k.puddles[0].until - sc.time.now));
    await step(20); await shot('alcohol-flambe-flare'); await step(20); const one = f0 - await hp();
    check('three Molotovs, the fire runs and flares once for 10, 6.4s left on a lit puddle', ch === 3 && one === 10 && life === 6400 && await kit(L, (sc, k) => k.puddles.filter((p) => p.burnAt).length) === 3, [ch, one, life]);

    await begin(L, 'alcohol-bender');
    const b0 = await hp();
    const b = await kit(L, (sc, k) => { sc.npc.setPosition(500, 320); sc.player.drunkenness = 50; k.doRage('player'); k.doFlask('player', 600, 320); const up = sc.player.drunkenness; sc.npc.setPosition(620, 320); k.whip('player', 600, 320); return [up, sc.player.drunkenness, k.side('player').charges]; });
    await step(5); await shot('alcohol-bender-whip');
    check('reaches 200px and pours 4 back, nothing on a miss', b.join() === '54,54,1' && b0 - await hp() === 13, [b, b0 - await hp()]);

    await begin(L, 'alcohol-openbar');
    const flask = async (d) => { const h = await hp(); await kit(L, (sc, k, d) => { sc.npc.drunkenness = d; k.burst({ owner: 'player', molotov: false, tx: 600, ty: 320 }); }, d); return h - await hp(); };
    const dry = await flask(0), full = await flask(100);
    const o = await kit(L, (sc, k) => { sc.player.drunkenness = 100; const p = k.puddles[0]; return [Math.round(p.r * 10) / 10, p.until - p.born]; }); await step(3); await shot('alcohol-openbar-puddle');
    const inc = await sc((sc) => Math.round(sc.player.alcoholIncomingMult * 1000) / 1000);
    check('11 sober, 22 blind drunk, wide lasting puddle, half the armour', dry === 11 && full === 22 && o.join() === '47.6,10000' && inc >= 0.87 && inc <= 0.88, [dry, full, o, inc]);
  },
});
