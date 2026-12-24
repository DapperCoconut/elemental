// Focus checks for one set of elements; run through .verify-focuses.mjs, which passes the helpers in.
export default ({ start, step, sc, kit, shot, hp, cast, begin, check, hits, still, ev, sleep }) => ({
  async code() {
    await begin('code', 'code-daemon');
    const d = await kit('code', (sc, k) => {
      const s = k.side('player'); k.doE('player');
      for (let i = 0; i < 5; i++) { k.loadDraft('player', i); k.draftTrigger('player', 'hurt'); k.draftEffect('player', i ? 'shield' : 'heal'); k.saveDraft('player'); s.readyAt.e = 0; k.doE('player'); }
      return [s.ifs.length, k.ifMax('player')];
    });
    await step(30); await shot('code-daemon-app');
    const d2 = await kit('code', (sc, k) => { const p = sc.player; k.closeApp('player'); p.shieldHp = 0; p.hp = 4000; k.fireTrigger('player', 'hurt'); return [p.shieldHp, p.hp - 4000]; });
    await step(70); const early = await kit('code', (sc, k) => { sc.player.shieldHp = 0; k.fireTrigger('player', 'hurt'); return sc.player.shieldHp; });
    await step(28); const late = await kit('code', (sc, k) => { k.fireTrigger('player', 'hurt'); return sc.player.shieldHp; });
    check('five statements, 4 heal, 10 shield, again after 1.5s', d.join() === '5,5' && d2.join() === '40,4' && early === 0 && late === 40, [d, d2, early, late]);

    await begin('code', 'code-mainframe');
    await kit('code', (sc, k) => { k.side('player').mod = 0; const t = k.side('player').term; k.moveTerm(t, 450, 320); k.side('player').mod = 1; k.doClick('player', 600, 320); });
    const m0 = await hp(); await step(16); await shot('code-mainframe-lens'); await step(24); const lens = m0 - await hp();
    await kit('code', (sc, k) => { k.moveTerm(k.side('player').term, 450, 120); k.side('player').readyAt.click = 0; k.doClick('player', 600, 320); });
    const m1 = await hp(); await step(40); const plain = m1 - await hp();
    await kit('code', (sc, k) => { const t = k.side('player').term; k.moveTerm(t, 600, 320); t.burnAt = 0; }); const m2 = await hp(); await step(2);
    check('21 through the terminal, 14 past it, 9 a burn', lens === 21 && plain === 14 && m2 - await hp() === 9, [lens, plain, m2 - await hp()]);

    await begin('code', 'code-segfault');
    await kit('code', (sc, k) => { k.moveTerm(k.side('player').term, 600, 150); k.doR('player'); }); await step(30);
    await kit('code', (sc, k) => { k.moveTerm(k.side('player').term, 600, 155); });
    const s0 = await hp(); await kit('code', (sc, k) => { const a = k.side('player').codexTarget.element.abilities[0].id; for (let i = 0; i < 5; i++) k.codexChange('player', a, 'dmg', -1); });
    const boom = s0 - await hp(); const cd = await kit('code', (sc, k) => [k.side('player').app, k.side('player').readyAt.r - sc.time.now]); await step(8); await shot('code-segfault-crash');
    check('crash hits for 60 from 165px away, back in 8s', boom === 60 && cd.join() === 'none,8000', [boom, cd]);
  },
  async signal() {
    await begin('signal', 'signal-reruns');
    const r0 = await hp(); await kit('signal', (sc, k) => k.doClick('player', 700, 320)); await step(75); const one = r0 - await hp();
    await kit('signal', (sc, k) => k.doClick('player', 700, 200)); await step(9); await shot('signal-reruns-replay'); await step(51); const two = r0 - await hp() - one;
    await step(80); const left = await kit('signal', (sc, k) => k.bcs.length);
    check('14, then 7 again from the old TV, still on after 3s', one === 14 && two === 7 && left === 2, [one, two, left]);
    await begin('signal', 'signal-appraiser');
    const h = await kit('signal', (sc, k) => { k.doE('player', 600, 320); const s = k.side('player'); const c = s.hold.nextAt - sc.time.now; s.hold.item = 5; return c; });
    await step(2); await kit('signal', (sc, k) => { k.side('player').hold.item = 5; k.doE('player', 600, 320); });
    const a0 = await hp(); await step(12); await shot('signal-appraiser-diamond'); let back = 0; for (let i = 0; i < 20 && !back; i++) { await step(1); if (await hp() < a0) back = await kit('signal', (sc, k) => k.side('player').readyAt.e - sc.time.now); }
    check('260ms cycle, a diamond for 60 is back in 1.5s', h === 260 && a0 - await hp() === 60 && back > 1450 && back <= 1500, [h, a0 - await hp(), back]);
    await begin('signal', 'signal-primetime');
    await kit('signal', (sc, k) => { k.setChannel(0, 'player', 7); }); await step(20); await shot('signal-primetime-show');
    const p = await kit('signal', (sc, k) => { const n = sc.npc, p = sc.player; const a = n.hp; k.host.hit('player', 16); const b = n.hp; k.host.self('npc', 8); const c = n.hp; p.hp = 4000; k.host.heal('player', 10); const d = p.hp; k.host.hit('npc', 16); return [a - b, b - c, d - 4000, d - p.hp, k.rigCd('player')]; });
    check('TV: 24 and 12 to them, 15 healed, still 16 to you', p.join() === '24,12,15,16,7000', p);
  },
  async mercury() {
    await begin('mercury', 'mercury-contamination');
    const c0 = await hp(); await kit('mercury', (sc, k) => k.doClick('player', 600, 320)); await step(30);
    const c = await kit('mercury', (sc, k) => { const n = k.puddles.length; k.poison('player', sc.npc, 12); const p = k.poisons.player.get(sc.npc); return [n, Math.round(p.vuln * 100), p.vulnUntil - sc.time.now]; });
    await step(12); await shot('mercury-contamination-puddle');
    const c1 = await hp(); await sc((sc) => { sc.npc.lastDamageOwner = 'player'; sc.npc.takeDamage(100); });
    check('a hit leaves a puddle, 45% for 6s', c0 - await hp() > 0 && c.join() === '1,45,6000' && c1 - await hp() === 145, [c, c1 - await hp()]);
    await begin('mercury', 'mercury-quicksilver');
    await sc((sc) => { sc.npc.setPosition(420, 320); sc.kits.get('mercury').aimPoint = () => ({ x: 900, y: 320 }); });
    const q0 = await hp(); await kit('mercury', (sc, k) => k.doR('player', 900, 320)); await step(18); await shot('mercury-quicksilver-slide'); await step(30);
    const q = await kit('mercury', (sc, k) => [k.puddles.length, k.slideCd('player'), Math.round(sc.player.x)]);
    check('cuts for 14, leaves a trail, 4s', q0 - await hp() === 14 && q[0] >= 3 && q[1] === 4000 && q[2] > 450, [q0 - await hp(), q]);
    await begin('mercury', 'mercury-liquefaction');
    await sc((sc) => sc.npc.setPosition(400, 320)); const l0 = await hp();
    const l = await kit('mercury', (sc, k) => { sc.player.applySelfDamage(99999); const s = k.side('player'); return [!!s.slime, s.slime ? s.slime.until - sc.time.now : 0, k.puddles.length]; });
    await step(10); await shot('mercury-liquefaction-burst'); const burst = l0 - await hp();
    const re = await kit('mercury', (sc, k) => { k.side('player').baseMax = 100; k.reform('player', true); return sc.player.hp; });
    check('melts for 20 and five puddles, 11s, back at 70', l.join() === 'true,11000,5' && burst === 20 && re === 70, [l, burst, re]);
  },
  async economy() {
    await begin('economy', 'economy-change');
    const e = await kit('economy', (sc, k) => { k.doClick('player', 300, 100); return k.coins.length; }); await step(8); await shot('economy-change-toss'); await step(45);
    const e2 = await kit('economy', (sc, k) => { const n = k.piles.length, p = k.piles[0]; sc.player.setPosition(p.x, p.y); const h = k.moneyOf('player'); k.tickPiles(); return [n, k.piles.length < n, Math.round((k.moneyOf('player') - h) / 1000) >= 6]; }); await step(2); await shot('economy-change-piles');
    check('five coins, five left on the floor, worth picking up', e === 5 && e2.join() === '5,true,true', [e, e2]);
    await begin('economy', 'economy-trader');
    const t = await kit('economy', (sc, k) => { k.prices[0] = 20000; for (let i = 0; i < 25; i++) k.trade('player', 0, true); const n = k.side('player').shares[0]; k.prices[0] = 21000; k.trade('player', 0, false); const no = k.coins.length; k.prices[0] = 23000; k.trade('player', 0, false); k.trade('player', 0, false); return [n, no, k.coins.length]; });
    const t0 = await hp(); await step(10); await shot('economy-trader-coin'); await step(30);
    check('20 shares; one coin for a 15% gain, none for 5%, 10 damage', t.join() === '20,0,1' && t0 - await hp() === 10, [t, t0 - await hp()]);
    await begin('economy', 'economy-leverage');
    const v0 = await hp(); const v = await kit('economy', (sc, k) => { const a = k.moneyOf('player'); k.doR('player'); const b = k.moneyOf('player'); k.hurt('player', sc.npc, 10, 0, 0); return Math.round((b - a) / 1000); }); await step(20); await shot('economy-leverage-loan');
    const owed = v0 - await hp(); const v2 = await kit('economy', (sc, k) => { const a = k.moneyOf('player'); k.side('player').loanDue = sc.time.now; k.tickLoans(); return Math.round((a - k.moneyOf('player')) / 1000); });
    check('$350k in, 40% more, $475k back', v === 350 && owed === 14 && v2 === 475, [v, owed, v2]);
  },
  async sugar() {
    const aim = () => kit('sugar', (sc, k) => { k.aimPoint = () => ({ x: 600, y: 320 }); });
    await begin('sugar', 'sugar-onslaught'); await aim();
    const o = await kit('sugar', (sc, k) => { sc.npc.setPosition(420, 320); k.side('player').pain = 100; k.doE('player'); return [k.side('player').barrage.left, k.side('player').pain]; });
    const o0 = await hp(); await step(30); await shot('sugar-onslaught-barrage'); await step(110); const od = o0 - await hp(); const oc = await kit('sugar', (sc, k) => k.side('player').pain);
    check('23 punches, all the pain, 2 back a hit', o.join() === '23,0' && od >= 45 && od <= 69 && oc === od / 3 * 2, [o, od, oc]);
    await begin('sugar', 'sugar-grudge'); await aim();
    const g = await kit('sugar', (sc, k) => { k.doR('player'); const n = k.side('player').grudge; k.doR('player'); return [n, k.side('player').grudge]; }); await step(2);
    const g0 = await hp(); await kit('sugar', (sc, k) => k.doClick('player', 600, 320)); await step(14); await shot('sugar-grudge-fist'); await step(25); const gd = g0 - await hp();
    await kit('sugar', (sc, k) => k.doClick('player', 600, 320)); await step(40); const g2 = g0 - gd - await hp();
    check('25, capped at 40, on one Bout only', g.join() === '25,40' && gd === 47 && g2 === 7, [g, gd, g2]);
    await begin('sugar', 'sugar-piledriver');
    await kit('sugar', (sc, k) => { sc.npc.setPosition(420, 320); k.side('player').pain = 50; k.doF('player', 600, 320); }); await step(30);
    const p0 = await hp(); const slams = [];
    for (let i = 0; i < 4; i++) { slams.push(await kit('sugar', (sc, k) => k.recastF('player'))); await step(28); if (i === 1) await shot('sugar-piledriver-slam'); }
    const pd = await kit('sugar', (sc, k) => k.side('player').pain);
    check('three slams of 22 for 45 pain, no fourth', slams.join() === 'true,true,true,false' && p0 - await hp() === 66 && pd === 5, [slams, p0 - await hp(), pd]);
  },
});
