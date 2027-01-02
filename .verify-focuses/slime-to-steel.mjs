// Focus checks for one set of elements; run through .verify-focuses.mjs, which passes the helpers in.
export default ({ step, sc, kit, shot, hp, begin, check }) => ({
  async goo() {
    await begin('goo', 'goo-sledge');
    const s0 = await hp(); await kit('goo', (sc, k) => { k.sides.player.order = ['slammy', 'sticky', 'stocky']; k.doLaunch('player', 600, 320); }); await step(100); await shot('goo-sledge-slam'); await step(80);
    check('one bonk of 5 and three slams of 24', s0 - await hp() === 77, s0 - await hp());
    await begin('goo', 'goo-treatbag');
    await kit('goo', (sc, k) => { k.sides.player.order = ['slammy', 'sticky', 'stocky']; k.doLaunch('player', 420, 320); }); await step(30); await kit('goo', (sc, k) => k.doSnack('player', 420, 320)); await step(20); await shot('goo-treatbag-fed');
    const t = await kit('goo', (sc, k) => { const all = k.sides.player.slimes; const fed = all.filter((s) => s.mut).length; for (const s of all) s.mut = null; const h = sc.npc.hp; k.slimeHit('player', sc.npc, 10, null); k.doShield('player'); return [fed, h - sc.npc.hp, k.sides.player.shield.max]; });
    check('one treat feeds three; hungry ones hit for 60%; 45 shield', t.join() === '3,6,45', t);
    await begin('goo', 'goo-fallguy');
    await kit('goo', (sc, k) => k.doShield('player')); await step(2);
    const f = await kit('goo', (sc, k) => { sc.npc.setPosition(370, 320); const s = k.sides.player, was = s.shield.kind, h = sc.npc.hp, me = sc.player.hp; sc.player.takeDamage(80, { source: sc.npc, sourceX: 370, sourceY: 320 }); return [was !== s.shield?.kind, s.shield?.hp, h - sc.npc.hp, me - sc.player.hp, k.slime('player', was).tiredMs]; });
    await step(6); await shot('goo-fallguy-burst'); check('bursts for 25, next slime takes over, 16s rest', f.join() === 'true,70,25,0,16000', f);
  },
  async mute() {
    await begin('mute', 'mute-backalley');
    const a = await kit('mute', (sc, k) => { sc.npc.setPosition(450, 320); const h = sc.npc.hp; k.doTechnique('player', 450, 320); return [h - sc.npc.hp, Math.round(sc.player.x)]; }); await step(3); await shot('mute-backalley-lunge');
    const b0 = await kit('mute', (sc, k) => { sc.player.setPosition(300, 320); sc.npc.setPosition(600, 320); k.shoot('player', 0); return sc.npc.hp; }); await step(30);
    check('lunges from 150 and stabs for 20; a bullet for 5', a[0] === 20 && a[1] > 360 && b0 - await hp() === 5, [a, b0 - await hp()]);
    await begin('mute', 'mute-vow');
    await kit('mute', (sc, k) => { k.doSanctuary('player'); k.doHollow('player'); }); await step(100); const far = await sc((sc) => sc.npc.silencedUntil > Date.now()); await sc((sc) => sc.player.setPosition(510, 320)); await step(3);
    const v = await kit('mute', (sc, k) => [Math.round(k.sides.player.sanct.x), sc.npc.silencedUntil > Date.now(), k.sides.player.rounds]); await shot('mute-vow-circle'); check('the circle comes along and silences them; three rounds', !far && v.join() === '510,true,3', [far, v]);
    await begin('mute', 'mute-silencer');
    await kit('mute', (sc, k) => k.doHollow('player')); await step(53); const r = await kit('mute', (sc, k) => k.sides.player.rounds); await shot('mute-silencer-rounds');
    await kit('mute', (sc, k) => { for (let i = 0; i < 3; i++) k.shoot('player', 0); }); await step(28); await shot('mute-silencer-slices');
    const c = await kit('mute', (sc, k) => { const n = k.sliceCount(sc.npc, 'player'); k.marks.clear(); k.sides.player.focus = null; sc.npc.setPosition(360, 320); const h = sc.npc.hp; k.stab('player', 0); return [n, h - sc.npc.hp]; }); check('eight rounds in 0.8s, three slices, 9 + 15 from the knife', r === 8 && c.join() === '3,24', [r, c]);
  },
  async flint() {
    await begin('flint', 'flint-blur');
    const ms = await kit('flint', (sc, k) => { k.doHands('player'); sc.npc.setPosition(400, 320); k.doStarter('player', 100, 320); return k.sides.player.handsUntil - sc.time.now; }); const b0 = await hp(); await step(20); const b1 = await hp(); await step(40);
    check('9s of hands; a shard thrown at the wall comes back into them', ms === 9000 && b1 === b0 && await hp() < b1 && await kit('flint', (sc, k) => k.isBurning(sc.npc, 'player')), [ms, b0 - b1, b1 - await hp()]);
    await sc((sc) => sc.npc.setPosition(600, 320)); for (let i = 0; i < 8; i++) { await kit('flint', (sc, k) => k.doStarter('player', 600, 320)); await step(4); } await shot('flint-blur-barrage');
    await begin('flint', 'flint-backdraft');
    const d = await kit('flint', (sc, k) => { const r = Math.random; Math.random = () => 0.999; k.doRefine('player'); Math.random = r; const alight = !!k.heatOn(sc.player, 'player', true); const h = sc.npc.hp; k.shardHits('player', { kind: 'starter', refine: 0 }, sc.npc); const hit = h - sc.npc.hp; const u = k.heatOn(sc.npc, 'player').until; sc.player.takeDamage(5, { source: sc.npc, sourceX: 600, sourceY: 320 }); return [alight, hit, k.heatOn(sc.npc, 'player').until - u]; });
    await step(12); await kit('flint', (sc, k) => k.doStarter('player', 600, 320)); await step(8); await shot('flint-backdraft-alight'); check('always alight, 13 a shard, 4s back at them', d.join() === 'true,13,4000', d);
    await begin('flint', 'flint-flashpoint');
    const f0 = await kit('flint', (sc, k) => { sc.npc.setPosition(460, 320); k.shardHits('player', { kind: 'starter', refine: 0 }, sc.npc); const h = sc.npc.hp; k.doShock('player'); return [h, h - sc.npc.hp]; }); await step(10); await shot('flint-flashpoint-blade'); await step(82);
    const left = await kit('flint', (sc, k) => [sc.npc.hp, k.burnLeft(sc.npc, 'player')]); await step(3); const after = await kit('flint', (sc, k) => [sc.npc.hp, k.burnLeft(sc.npc, 'player')]); await step(8); await shot('flint-flashpoint-erupt');
    check('cuts at 160px, erupts, keeps half the burn', f0[1] === 10 && left[0] - after[0] >= 20 && Math.abs(after[1] - left[1] / 2) < 0.4, [f0, left, after]);
  },
  async laser() {
    await begin('laser', 'laser-trickshot');
    const t = await kit('laser', (sc, k) => { const h = sc.npc.hp; k.doRefraction('player', 600, 320); const hit = h - sc.npc.hp; const m = k.muzzle('player', 0.8); const tr = k.trace('player', m.x, m.y, 0.8, 'click'); k.fire('player', 0.8); return [hit, tr.segs.length, k.hitDamage('player', 'click', { f: sc.npc, refl: 5 })]; });
    await step(3); await shot('laser-trickshot-bank'); check('4 straight and more on each way back, five walls, 40 off the fifth', t.join() === '92,6,40', t);
    await begin('laser', 'laser-lattice');
    const l0 = await hp(); const n = await kit('laser', (sc, k) => { for (let i = 0; i < 3; i++) k.doField('player', 580 + i * 20, 320); return k.fields.length; }); await step(36); await shot('laser-lattice-fields'); check('two fields, 4 a tick each', n === 2 && l0 - await hp() === 8, [n, l0 - await hp()]);
    await begin('laser', 'laser-dragnet');
    const d0 = await hp(); await kit('laser', (sc, k) => { sc.npc.setPosition(600, 420); k.doTripwire('player', 100, 320); }); await step(30); const early = d0 - await hp(); await step(60); await shot('laser-dragnet-wire');
    const d = await kit('laser', (sc, k) => [Math.round(k.sides.player.trip.ay), k.isMarked(sc.npc, 'player'), k.hitDamage('player', 'click', { f: sc.npc, refl: 1 })]); check('creeps 100px over to them, trips and marks', early === 0 && d0 - await hp() === 6 && d[0] > 395 && d[1] && d[2] === 15, [early, d0 - await hp(), d]);
  },
  async steel() {
    const shots = (n) => sc(`(sc) => { const k = sc.kits.get('steel'); k.shotsOf = {}; const f = k.fireRound.bind(k); k.fireRound = (t, ...rest) => { k.shotsOf[t.id] = (k.shotsOf[t.id] ?? 0) + 1; f(t, ...rest); }; }`).then(() => step(n)).then(() => kit('steel', (sc, k) => { delete k.fireRound; return k.shotsOf; }));
    const put = (list) => kit('steel', (sc, k, list) => { for (const [id, x, y, tier] of list) k.turrets.push(k.makeTurret('player', id, x, y, tier, 'plain', 'live', sc.time.now)); }, list);
    await begin('steel', 'steel-percussive');
    await put([[91, 355, 320, 1], [92, 500, 420, 1]]);
    const p = await kit('steel', (sc, k) => { const t = k.turrets[0]; t.hp = 4; const h = sc.npc.hp; k.doWrench('player', 600, 320); const out = [t.hp, t.tunedUntil - sc.time.now, Math.round(t.vx)]; sc.npc.setPosition(360, 320); k.doWrench('player', 600, 320); out.push(h - sc.npc.hp); k.pushes = []; sc.npc.setPosition(600, 320); t.x = 500; t.y = 320; t.vx = t.vy = 0; return out; });
    const c = await shots(290); await shot('steel-percussive-tuned'); check('repaired 25, tuned 5s, half slide, 16 a swing, twice the shots', p.join() === '29,5000,310,16' && c[91] >= 1.7 * c[92], [p, c]);
    await begin('steel', 'steel-derby');
    await put([[91, 340, 260, 1], [92, 360, 400, 2], [93, 240, 320, 3]]);
    const d = await kit('steel', (sc, k) => { k.doStrapOn('player', 600, 320); return k.turrets.map((t) => (t.booster ? t.booster.until - sc.time.now : 0)); }); await step(25); await shot('steel-derby-boost');
    const ram = await kit('steel', (sc, k) => { k.bullets = []; k.turrets = k.turrets.slice(0, 1); const t = k.turrets[0]; t.booster = null; t.nextShot = Infinity; t.x = 565; t.y = 320; t.vx = 400; t.vy = 0; return sc.npc.hp; }); await step(3); check('three boosters for 8s, 16 a ram', d.join() === '8000,8000,8000' && ram - await hp() === 16, [d, ram - await hp()]);
    await begin('steel', 'steel-overwatch');
    await put([[91, 250, 250, 1], [92, 250, 390, 2]]); const idle = await shots(60);
    const w = await kit('steel', (sc, k) => { k.handleInput = () => {}; k.doWrangle('player'); const s = k.sides.player; s.wrangleHold = true; s.wx = 600; s.wy = 320; return [s.wrangleUntil - sc.time.now, Math.round(k.range(k.turrets[0]))]; }); const o0 = await hp(); const o = await shots(290); await shot('steel-overwatch-aim');
    check('silent alone at 350px; 12s on the stick, 910ms a shot', Object.keys(idle).length === 0 && w.join() === '12000,119' && o[91] >= 5 && o[92] >= 12 && await hp() < o0, [idle, w, o, o0 - await hp()]);
    await kit('steel', (sc, k) => { delete k.handleInput; });
  },
});
