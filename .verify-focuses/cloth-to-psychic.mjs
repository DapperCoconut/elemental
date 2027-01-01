// Focus checks for one set of elements; run through .verify-focuses.mjs, which passes the helpers in.
export default ({ start, step, sc, kit, shot, hp, cast, begin, check, hits, still, ev, sleep }) => ({
  async cloth() {
    await begin('cloth', 'cloth-haberdasher');
    const n = await sc((sc) => { sc.clothKit.doNeedles('player', 600, 320); return sc.clothKit.needles.length; }); await step(40); await shot('cloth-haberdasher-needles');
    const h0 = await hp();
    await sc((sc) => { const k = sc.clothKit; k.launchNeedle('player', k.needles[0], 480, 320, 800, 0, false); }); await step(45);
    const once = h0 - await hp(); const state = await sc((sc) => sc.clothKit.needles[0].state);
    await sc((sc) => { const k = sc.clothKit; k.launchNeedle('player', k.needles[0], 700, 320, -800, 0, false); }); await step(20);
    check('five needles; one goes through for 26, sticks, and hits again', n === 5 && once === 26 && state === 'wall' && h0 - await hp() === 52, [n, once, state, h0 - await hp()]);
    await begin('cloth', 'cloth-ragdoll');
    const r0 = await hp(); const w = await sc((sc) => { const k = sc.clothKit; k.wrap('player', sc.npc, false); k.fling('player', sc.npc, 900, 0); return k.wraps.get(sc.npc).until - sc.time.now; });
    await step(30); await shot('cloth-ragdoll-bounce'); const first = r0 - await hp(); await step(90);
    const r = await sc((sc) => [Math.round(sc.npc.x), sc.clothKit.stuckUntil.has(sc.npc)]); check('8s bind, 30 at each wall, pinned to the far one', w === 8000 && first === 30 && r0 - await hp() === 60 && r[0] < 60 && r[1], [w, first, r0 - await hp(), r]);
    await begin('cloth', 'cloth-voodoo');
    await sc((sc) => { const k = sc.clothKit; k.doCushion('player', 560, 320); const c = k.sides.player.cushion; c.x = 560; c.y = 320; c.touching = false; sc.player.setPosition(560, 320); }); await step(2);
    const armed = await sc((sc) => sc.clothKit.sides.player.pinnedCharges); await sc((sc) => sc.player.setPosition(300, 320)); await step(2); await shot('cloth-voodoo-pinned');
    const v0 = await hp(); await sc((sc) => sc.player.takeDamage(40, { source: sc.npc })); const stab = v0 - await hp(); await step(12);
    const v = await sc((sc) => [sc.clothKit.sides.player.pinnedCharges, sc.clothKit.sides.player.cushion.pins]); check('five hits armed, 18 back, and the far cushion fires', armed === 5 && stab === 18 && v.join() === '4,4' && v0 - await hp() >= 25, [armed, stab, v, v0 - await hp()]);
  },
  async marrow() {
    await begin('marrow', 'marrow-vaccine');
    const a0 = await hp();
    await sc((sc) => { const k = sc.marrowKit; k.doMacrosma('player'); const c = k.summons[0]; c.x = 575; c.y = 320; c.nextActionAt = sc.time.now + 99999; k.throwAntibody('player', 500, 320, 0, null); }); await step(12);
    const bit = a0 - await hp(); const coat = await sc((sc) => { const k = sc.marrowKit; for (let i = 0; i < 20; i++) k.attachAntibody('player', sc.npc); return k.stuck.length; }); await step(2); await shot('marrow-vaccine-coat');
    check('12 and a bite of 16 or 17 at once, coat of 14', bit >= 28 && bit <= 29 && coat === 14, [bit, coat]);
    await begin('marrow', 'marrow-burnout');
    await sc((sc) => { const k = sc.marrowKit; k.doNeutralize('player'); k.summons[0].x = 590; k.summons[0].y = 320; }); await step(240);
    const m = await sc((sc) => { const k = sc.marrowKit; return [k.summons.length, k.nets.length, k.nets[0] ? k.nets[0].diesAt - sc.time.now : 0]; }); const m0 = await hp(); await step(63); await shot('marrow-burnout-web'); const burn = m0 - await hp();
    check('gone on its third hit; a 9s web at 8 a second', m[0] === 0 && m[1] === 1 && m[2] > 7000 && m[2] <= 9000 && burn >= 6 && burn <= 9, [m, burn]);
    await begin('marrow', 'marrow-anaphylaxis');
    const q0 = await hp(); const q = await sc((sc) => { const k = sc.marrowKit; k.doMastacre('player'); return k.masts.length; }); await step(60); await shot('marrow-anaphylaxis-masts');
    await sc((sc) => { for (const x of sc.marrowKit.masts) { x.x = 590; x.y = 320; x.explodeAt = sc.time.now; } }); await step(2);
    const stuck = await sc((sc) => sc.marrowKit.stuck.length); check('seven blasts of 25, and a full coat', q === 7 && q0 - await hp() === 175 && stuck === 10, [q, q0 - await hp(), stuck]);
  },
  async tempest() {
    await begin('tempest', 'tempest-squall');
    const s0 = await hp(); const c0 = await sc((sc) => { sc.npc.setPosition(890, 320); sc.player.setPosition(780, 320); return sc.tempestKit.sides.player.charges; }); await step(2);
    await sc((sc) => sc.tempestKit.doGale('player', 878, 320)); await step(10); await shot('tempest-squall-wall'); await step(20);
    const c1 = await sc((sc) => sc.tempestKit.sides.player.charges); check('four charges, and a wall slam pays one back', c0 === 4 && c1 === 4 && s0 - await hp() === 22, [c0, c1, s0 - await hp()]);
    await begin('tempest', 'tempest-slipstream');
    const live = await sc((sc) => { const k = sc.tempestKit; for (let i = 0; i < 5; i++) k.doFront('player', 300 + 100 * Math.cos(i * 1.2 + 1.5), 320 + 100 * Math.sin(i * 1.2 + 1.5)); return k.fronts.filter((f) => f.fadeAt === 0).length; });
    await step(25); await shot('tempest-slipstream-fronts');
    await sc((sc) => { const k = sc.tempestKit; k.fronts = []; sc.npc.setPosition(600, 320); sc.player.setPosition(300, 320); k.doFront('player', 600, 320); }); const f0 = await hp(); for (let i = 0; i < 16; i++) { await step(5); await sc((sc) => sc.npc.setPosition(600, 320)); }
    check('four fronts, 8 every half second in one', live === 4 && f0 - await hp() === 24, [live, f0 - await hp()]);
    await begin('tempest', 'tempest-skydiver');
    const up = await sc((sc) => { const k = sc.tempestKit; sc.player.setPosition(560, 320); k.currents = [{ x: 560, y: 320, bornAt: 0, diesAt: sc.time.now + 9000, seed: 1 }]; k.doUpdraft('player'); return [k.sides.player.vz, k.sides.player.charges]; });
    const l0 = await hp(); await step(60); await shot('tempest-skydiver-air'); await step(150);
    const l = await sc((sc) => { const k = sc.tempestKit; const s = k.sides.player; const down = !s.airborne; k.doUpdraft('player'); return [down, s.airborne]; });
    check('up at 800, lands for 30 to 40, and rides its own current back up', up.join() === '800,1' && l0 - await hp() >= 30 && l0 - await hp() <= 40 && l.join() === 'true,true', [up, l0 - await hp(), l]);
  },
  async myth() {
    await begin('myth', 'myth-morningstar');
    const w0 = await hp(); await sc((sc) => { sc.npc.setPosition(500, 320); sc.mythKit.doMjolnir('player', 500, 320); }); await step(70);
    const out = w0 - await hp(); await shot('myth-stormcaller');
    const gl = await sc((sc) => { sc.eKey.isDown = true; sc.mythKit.doExcalibur('player', 600, 320); return Math.round(sc.mythKit.arms.guardLeft('player') * 100) / 100; });
    check('Stormcaller: a heavier hammer, a guard of 1.5s', out > 26 && gl > 0, [out, gl]); await step(100);
    check('and the guard is down by then', !(await sc((sc) => sc.mythKit.arms.guarding('player'))));
    await begin('myth', 'myth-duelist');
    await sc((sc) => { sc.eKey.isDown = true; sc.mythKit.doExcalibur('player', 600, 320); }); await step(30);
    const sh = await sc((sc) => { const h = sc.player.hp; const a = sc.mythKit.aimAngle('player'); sc.player.takeDamage(24, { sourceX: sc.player.x + Math.cos(a) * 200, sourceY: sc.player.y + Math.sin(a) * 200 }); return [h === sc.player.hp, sc.mythKit.sides.player.shards]; });
    await step(130); const up = await sc((sc) => sc.mythKit.arms.guarding('player')); await shot('myth-duelist');
    const d0 = await hp(); await sc((sc) => { const a = sc.mythKit.aimAngle('player'); sc.npc.setPosition(sc.player.x + Math.cos(a) * 80, sc.player.y + Math.sin(a) * 80); sc.eKey.isDown = false; }); await step(50); const cut = d0 - await hp();
    check('Duelist: a shard for a block, still up at 2.6s, three cuts of 12', sh.join() === 'true,1' && up && cut === 36, [sh, up, cut]);
    await begin('myth', 'myth-highnoon');
    const g0 = await hp(); const g = await sc((sc) => { const k = sc.mythKit; k.doDestiny('player', 600, 320); const ms = k.sides.player.destinyUntil - sc.time.now; k.doRifle('player', 600, 320); return ms; }); const head = g0 - await hp(); await step(6); await shot('myth-highnoon-fps');
    for (let i = 0; i < 8; i++) { await sc((sc) => sc.mythKit.doPistol('player', 600, 320)); await step(4); } await step(24);
    const st = await sc((sc) => sc.npc.mythVulnStacks); check('22s, 52 headshot, six stacks', g === 22000 && head === 52 && st === 6, [g, head, st]);
  },
  async psychic() {
    await begin('psychic', 'psychic-promotion');
    await sc((sc) => { for (let i = 0; i < 3; i++) sc.psychicKit.doEnPassant('player', 700, 320); }); await step(192);
    const p = await sc((sc) => { const k = sc.psychicKit; const q = k.pieces[0]; return [k.pieces.length, q?.kind, Math.round(q?.x), q ? q.until - q.born : 0]; }); await step(20); await shot('psychic-promotion-knight');
    const p0 = await hp(); await sc((sc) => { const k = sc.psychicKit; sc.npc.setPosition(648, 395); k.movePiece(k.pieces[0], 648, 395); }); await step(30);
    check('the third pawn is a knight 180px out for 5s, and it jumps for 35', p.join() === '1,knight,498,5000' && p0 - await hp() === 35, [p, p0 - await hp()]);
    await begin('psychic', 'psychic-blitz');
    await sc((sc) => sc.psychicKit.doRook('player', 450, 320)); await step(20);
    const b0 = await hp(); await sc((sc) => sc.psychicKit.movePiece(sc.psychicKit.pieces[0], 750, 320)); await step(22); await shot('psychic-blitz-slide'); await step(62);
    const b = await sc((sc) => { const k = sc.psychicKit, q = k.pieces[0]; const again = k.movePiece(q, 450, 320); return [again, q.until - q.born, Math.round(k.auraStep('player') * 100)]; }); await step(25);
    check('moves again inside 1.4s, a second longer to live, 8% auras', b.join() === 'true,9000,8' && b0 - await hp() === 90, [b, b0 - await hp()]);
    await begin('psychic', 'psychic-matriarch');
    const q = await sc((sc) => { const k = sc.psychicKit; k.doQueen('player'); return k.sides.player.queenUntil - sc.time.now; }); await step(20);
    const m0 = await hp(); const left = await sc((sc) => { const k = sc.psychicKit; k.queenMove('player', 700, 320); return [k.pawns.length, Math.round(k.pawns[0]?.x)]; }); await step(14); const path = m0 - await hp(); await shot('psychic-matriarch-queen');
    await sc((sc) => sc.npc.setPosition(340, 350)); await step(12);
    const strike = m0 - path - await hp(); check('22s; a pawn left behind that captures for 16 (23 as queen)', q === 22000 && left.join() === '1,300' && path === 36 && strike === 23, [q, left, path, strike]);
  },
});
