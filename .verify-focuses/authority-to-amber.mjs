// Focus checks for one set of elements; run through .verify-focuses.mjs, which passes the helpers in.
const near = (a, b, by = 1) => Math.abs(a - b) <= by;
export default ({ start, step, sc, kit, shot, hp, cast, begin, check, hits, still, ev, sleep }) => ({
  async authority() {
    const K = (fn, ...a) => kit('authority', fn, ...a);
    await begin('authority', 'authority-phalanx');
    for (let i = 0; i < 6; i++) { await K((sc, k) => { const s = k.shield('player'), a = s.face; k.thrown.push({ owner: 'npc', kind: 'brick', x: s.x + Math.cos(a) * 40, y: s.y + Math.sin(a) * 40, vx: -Math.cos(a) * 400, vy: -Math.sin(a) * 400, dmg: 5, until: sc.time.now + 1000, spin: 0 }); }); await step(8); }
    await shot('authority-phalanx-shield');
    const p0 = await hp(); const p = await K((sc, k) => { sc.npc.setPosition(360, 320); k.doCripple('player', 360, 320); k.doTase('player', 360, 320); return [k.shield('player').len, k.darts.length, k.side('player').guard, 5000 - sc.player.hp]; });
    check('72px shield, five stops, 24 baton, one dart', p.join() === '72,1,0,0' && p0 - await hp() === 24, [p, p0 - await hp()]);
    await begin('authority', 'authority-agitator');
    const a = await K((sc, k) => { for (let i = 0; i < 4; i++) k.doRiot('player'); const live = k.liveProtestors(); live.slice(0, 3).forEach((q, i) => { q.x = 345; q.y = 295 + i * 25; q.kind = 'brawler'; }); sc.npc.setPosition(350, 320); const h = sc.npc.hp; k.doCripple('player', 350, 320); sc.npc.setPosition(520, 320); return [live.length, h - sc.npc.hp, live.slice(0, 3).every((q) => q.hp === q.maxHp)]; });
    await step(8); await shot('authority-agitator-crowd'); const a0 = await hp();
    const t = await K((sc, k) => k.liveProtestors().filter((q) => k.rallied(q)).map((q) => q.target === sc.npc).join()); await step(170);
    check('eight at most, 6 baton, three sent and hitting', a.join() === '8,6,true' && t === 'true,true,true' && a0 - await hp() > 0, [a, t, a0 - await hp()]);
    await begin('authority', 'authority-riotact');
    await K((sc, k) => { sc.npc.setPosition(450, 320); k.doGas('player', 450, 320); }); await step(40); await K((sc, k) => { k.gases[0].nextTick = 1e12; });
    const f0 = await hp(); await K((sc, k) => k.doTase('player', 450, 320)); await step(8); await shot('authority-riotact-blast'); await step(6);
    const f = await K((sc, k) => [k.gases.length, Math.round((k.victims.get(sc.npc).taseUntil - sc.time.now) / 100)]); check('45 blast, cloud spent, half-second darts', f0 - await hp() === 45 && f[0] === 0 && f[1] >= 12 && f[1] <= 15, [f0 - await hp(), f]);
  },
  async gas() {
    const K = (fn, ...a) => kit('gas', fn, ...a);
    await begin('gas', 'gas-wildcat');
    const w0 = await hp(); await K((sc, k) => { sc.npc.setPosition(640, 320); for (const x of [440, 540, 640]) k.addCloud('player', x, 320, 40, 9000, true); k.doMatch('player', 440, 320); }); await step(37); await shot('gas-wildcat-chain'); await step(25);
    check('jumps 100px gaps, third link 1.6x', w0 - await hp() === 22, w0 - await hp());
    await begin('gas', 'gas-poltergeist');
    const p0 = await hp(); await K((sc, k) => { sc.npc.setPosition(480, 320); k.doGhouls('player', 480, 320); }); await step(24); await shot('gas-poltergeist-ghouls'); await step(140);
    check('five ghouls, two bites of 6 each', p0 - await hp() === 60, p0 - await hp());
    await begin('gas', 'gas-exhaust');
    const key = (type) => ev((type) => { const e = new Event(type); Object.defineProperty(e, 'keyCode', { value: 68 }); Object.assign(e, { key: 'd', code: 'KeyD' }); window.dispatchEvent(e); }, type);
    await K((sc, k) => { sc.player.setPosition(150, 320); sc.npc.setPosition(600, 480); k.doPush('player'); }); await key('keydown'); await step(127); await shot('gas-exhaust-trail');
    const e = await K((sc, k) => { const c = k.clouds.filter((q) => q.owner === 'player'); const gaps = c.slice(1).every((q, i) => k.links(c[i], q)); const r = [Math.round(k.gasOf('player')), c.length, gaps, k.getPlayerSpeedMult()]; k.doPush('player'); return [...r, Math.max(...k.clouds.map((q) => q.r)) >= 75]; }); await key('keyup');
    check('drains 8 in 2s, a trail that links, 1.55x, a big cloud', e[0] === 92 && e[1] >= 7 && e[2] && e[3] === 1.55 && e[4], e);
  },
  async lead() {
    const K = (fn, ...a) => kit('lead', fn, ...a);
    await begin('lead', 'lead-homecoming');
    await sc((sc) => sc.npc.setPosition(450, 320)); const trips = [];
    // On the last trip they stand in front of the hand it comes home to.
    for (let i = 0; i < 7; i++) { const h = await hp(); await K((sc, k) => k.doHandgun('player', 450, 320)); await step(18); await K((sc, k) => k.doHandgun('player', 450, 320)); if (i === 6) { await step(4); await shot('lead-homecoming-slug'); await sc((sc) => sc.npc.setPosition(335, 320)); } await step(90); trips.push(h - await hp()); }
    check('2 more each trip, 10 at most, both ways', trips.join() === '14,16,18,20,22,24,44', trips);
    await begin('lead', 'lead-armsdealer');
    const d = await K((sc, k) => { const r = []; for (let i = 0; i < 4; i++) { k.addGun('player', 'pistol'); r.push(k.arsenalOf('player').length); } return r; }); await step(40); const d0 = await hp(); await K((sc, k) => k.doBarrage('player', 600, 320)); await step(5); await shot('lead-armsdealer-barrage'); await step(35); const dealt = d0 - await hp();
    await K((sc, k) => k.doDisposal('player', 600, 500)); await step(45); const sh = await K((sc, k) => k.sides.player.shards.length);
    check('pairs up to six, six pistols, half the shrapnel', d.join() === '2,4,6,6' && dealt === 84 && sh === 4, [d, dealt, sh]);
    await begin('lead', 'lead-scrapyard');
    const g = await K((sc, k) => { for (let i = 0; i < 3; i++) k.addGun('player', 'mg'); sc.npc.setPosition(600, 540); k.doDisposal('player', 560, 250); return k.arsenalOf('player').length; }); await step(125); await shot('lead-scrapyard-floor');
    const s = await K((sc, k) => { const r = k.sides.player.shards.filter((q) => q.phase === 'rest'); const at = r[0]; sc.npc.setPosition(at.x, at.y); return [r.length, Math.round((at.until - sc.time.now) / 1000)]; }); const s0 = await hp(); await step(3); const cut = s0 - await hp(); await step(20);
    check('two guns, 26 pieces for 16s, 4 a piece once each', g === 1 && s[0] === 26 && s[1] >= 14 && cut >= 4 && cut % 4 === 0 && s0 - await hp() === cut, [g, s, cut]);
  },
  async debt() {
    const K = (fn, ...a) => kit('debt', fn, ...a);
    await begin('debt', 'debt-usurer');
    await sc((sc) => sc.player.takeDamage(40, { source: sc.npc, sourceX: 600, sourceY: 320 })); await step(2);
    const u1 = await K((sc, k) => k.debtOf('player', sc.npc)); await step(125); const u2 = await K((sc, k) => k.debtOf('player', sc.npc));
    const cap = await K((sc, k) => { k.side('player').debt.set(sc.npc, 199); }); void cap; await step(125); const u3 = await K((sc, k) => k.debtOf('player', sc.npc)); await shot('debt-usurer-tab');
    check('52 owed for 40, 4 a second, stops at 200', near(u1, 52, 0.3) && near(u2 - u1, 8, 0.2) && u3 === 200, [u1, u2, u3]);
    await begin('debt', 'debt-repeater');
    const r0 = await hp(); const left = [];
    for (let i = 0; i < 3; i++) { await K((sc, k) => k.doBolt('player', 600, 320)); await step(4); left.push(await K((sc, k) => k.canFire('player'))); if (i === 1) await shot('debt-repeater-rounds'); } await step(30);
    const r = await K((sc, k) => { k.side('player').debt.set(sc.npc, 100); sc.npc.setPosition(360, 320); const h = sc.npc.hp; k.kickflip('player', sc.npc); return h - sc.npc.hp; });
    check('three rounds of 13, then the bolt; kick stops at 35', left.join() === 'true,true,false' && r0 - r - await hp() === 39 && r === 35, [left, r0 - r - await hp(), r]);
    await begin('debt', 'debt-repoman');
    await sc((sc) => { sc.npc.setPosition(810, 320); sc.player.hp = 4000; }); await K((sc, k) => { k.side('player').prevHp = 4000; }); const m0 = await hp(); await K((sc, k) => k.doShark('player', 810, 320)); await step(24); await shot('debt-repoman-claw'); await step(60);
    const m = await sc((sc) => sc.player.hp - 4000); check('hooks at 510px, kicks for 16, heals 8', m0 - await hp() === 16 && m === 8, [m0 - await hp(), m]);
  },
  async amber() {
    const K = (fn, ...a) => kit('amber', fn, ...a);
    await begin('amber', 'amber-excavator');
    const x = await K((sc, k) => { const p = k.sitePos(0); sc.player.setPosition(p.x + 20, p.y + 30); const n = []; for (let i = 0; i < 3; i++) { k.stroke('player', 0); n.push(k.runesOf('player').length); } return [...n, k.sites[0].refillAt - sc.time.now]; }); await step(20); await shot('amber-excavator-dig');
    const y = await K((sc, k) => { k.setRunes('player', ['fly', 'spike', 'rush']); k.doSummon('player'); return [k.orders.length, k.runesOf('player').join()]; }); await step(90); await shot('amber-excavator-summon');
    check('three strokes, 18s refill, three raised and the newest kept', x.join() === '0,0,1,18000' && y.join() === '3,rush', [x, y]);
    await begin('amber', 'amber-trebuchet');
    const swing = await K((sc, k) => { const s = k.side('player'); k.startWind('player', false); s.pouchAng = k.aimOf('player') - 1; k.updateWind('player', 0); const c = s.charge; s.wind = false; s.charge = 0.8; sc.npc.setPosition(480, 320); k.doSling('player', 480, 320); return Math.round(c * 1000); });
    const t0 = await hp(); await step(20); await shot('amber-trebuchet-block'); const held = await K((sc, k) => [k.encased.get(sc.npc).until - sc.time.now, sc.npc.earthStunnedUntil > sc.time.now]); await step(30); const mid = await sc((sc) => sc.npc.earthStunnedUntil > sc.time.now); await step(20); const after = await sc((sc) => sc.npc.earthStunnedUntil > sc.time.now);
    check('a turn is a full charge, 31 damage, held 0.8s', near(swing, 159) && t0 - await hp() === 31 && held[0] > 400 && held[0] <= 800 && held[1] && mid && !after, [swing, t0 - await hp(), held, mid, after]);
    await begin('amber', 'amber-bloodsucker');
    const b0 = await hp(); await K((sc, k) => { sc.npc.setPosition(480, 320); sc.player.hp = 4000; k.doMoskeeters('player', 480, 320); }); await step(20); await shot('amber-bloodsucker-drones'); await step(300);
    const h = await K((sc, k) => [sc.player.hp - 4000, k.mosks.length]); check('four drones, two drinks of 10, all of it home', b0 - await hp() === 80 && h.join() === '80,0', [b0 - await hp(), h]);
  },
});
