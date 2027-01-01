// Focus checks for one set of elements; run through .verify-focuses.mjs, which passes the helpers in.
export default ({ start, step, sc, kit, shot, hp, cast, begin, check, hits, still, ev, sleep }) => ({
  async miracle() {
    await begin('miracle', 'miracle-karma');
    const h0 = await hp();
    const k0 = await kit('miracle', (sc, k) => {
      k.doFortune('player'); const r = k.zones[0].r; k.doTunnel('player', 300, 100); const aura = k.zones[1].until - sc.time.now;
      const p = sc.projectiles.getChildren()[0];
      k.rebound({ owner: 'player', x: 60, y: 320, vx: -400, vy: 0, dmg: 10, size: 8, key: p?.texture.key ?? 'elem-fire', frame: p?.frame.name ?? '__BASE', scaleX: 0.4, scaleY: 0.4 });
      return [r, aura, k.blessed.length];
    });
    await step(8); await shot('miracle-karma-twins'); await step(90);
    check('wider, longer aura, the shot comes back as two', k0.join() === '160,9000,2' && h0 - await hp() === 20, [k0, h0 - await hp()]);
    await begin('miracle', 'miracle-third-strike');
    const t0 = await hp();
    const at = await kit('miracle', (sc, k) => { k.doTwice('player', 600, 320); const d = k.strikes[0].at - sc.time.now; k.strikes = []; k.addNextStrike('player', 600, 320, 2); return d; });
    await step(96);
    const third = await kit('miracle', (sc, k) => k.strikes.map((s) => [s.tier, Math.round(s.r)]).join()); await step(40); await shot('miracle-third-strike-mark'); await step(56);
    check('1.5s fuse, a third bolt 156 wide, both hit', at === 1500 && third === '3,156' && t0 - await hp() === 52, [at, third, t0 - await hp()]);
    check('and no fourth', await kit('miracle', (sc, k) => k.strikes.length) === 0);
    await begin('miracle', 'miracle-smithereens');
    const s0 = await hp(); await kit('miracle', (sc, k) => k.doCombust('player', 600, 320));
    await step(120); await shot('miracle-smithereens-pieces'); await step(170);
    const mid = [s0 - await hp(), await kit('miracle', (sc, k) => !!k.shatterOf(sc.npc))]; await step(40);
    check('still in pieces at 4.6s, then 15 more', mid.join() === '20,true' && s0 - await hp() === 35, [mid, s0 - await hp()]);
  },
  async ink() {
    await begin('ink', 'ink-pinball');
    const ms = await sc((sc) => { const k = sc.inkKit, s = k.sides.player; s.chargeStart = sc.time.now - 2500; k.releaseCharge('player', 300, 0); return s.bounce.until - sc.time.now; });
    await step(200);
    const w = await sc((sc) => { const p = sc.player; sc.npc.setPosition(p.x, p.y); return sc.inkKit.sides.player.bounce.walls; }); const p0 = await hp(); await step(1); await shot('ink-pinball-bounce');
    check('5s bounce from 2.5s, 3 damage a wall', ms === 5000 && w >= 2 && p0 - await hp() === Math.min(25, 10 + 3 * w), [ms, w, p0 - await hp()]);
    await begin('ink', 'ink-slapstick');
    const peels = await sc((sc) => { sc.inkKit.doBanana('player', 100, 320); return sc.inkKit.peels.length; }); await step(26); await shot('ink-slapstick-peels');
    const s0 = await hp(); await sc((sc) => { const p = sc.inkKit.peels[1]; sc.npc.setPosition(p.x, p.y); }); await step(3);
    check('three peels, a fall costs 10', peels === 3 && s0 - await hp() === 10, [peels, s0 - await hp()]);
    check('3s bounce at most', await sc((sc) => { const k = sc.inkKit; k.sides.player.chargeStart = sc.time.now - 6000; k.releaseCharge('player', 300, 0); return k.sides.player.bounce.until - sc.time.now; }) === 3000);
    await begin('ink', 'ink-acme');
    const a0 = await hp(); await sc((sc) => sc.inkKit.doAnvil('player', 600, 320)); await step(96);
    const held = await sc((sc) => { const k = sc.inkKit; const h = k.sides.player.anvil; k.slam('player', 600, 320); return h; }); await step(28); const a1 = await hp();
    await sc((sc) => { sc.npc.setPosition(710, 320); }); await step(12); await shot('ink-acme-hop'); await step(24);
    check('out in 1.5s, lands for 30 then 20', held === 'held' && a0 - a1 === 30 && a1 - await hp() === 20, [held, a0 - a1, a1 - await hp()]);
  },
  async quantum() {
    await begin('quantum', 'quantum-dominion');
    const d0 = await hp();
    await kit('quantum', (sc, k) => { k.doSlash('player', 600, 320); }); await kit('quantum', (sc, k) => { sc.npc.setPosition(420, 320); k.doSlash('player', 420, 320); }); const cut = d0 - await hp();
    await kit('quantum', (sc, k) => { k.doZone('player', 420, 320); sc.player.setPosition(100, 320); }); await step(20); const d1 = await hp();
    await kit('quantum', (sc, k) => { k.doZone('player', 700, 320); }); await step(8); await shot('quantum-dominion-cave');
    check('14 outside, the old zone caves in for 25', cut === 14 && d1 - await hp() === 25, [cut, d1 - await hp()]);
    const flip = await sc((sc) => {
      const k = sc.kits.get('quantum'), a = sc.skinsKit.colorFor('player', 0x5dff8a), z = k.col('player');
      sc.quantumKit.toggleSpliceMode();
      const h = sc.npc.hp; sc.npc.lastDamageOwner = 'player'; k.sides.player.inZone = false; sc.player.spliceOutgoingMult = 1; sc.npc.takeDamage(40);
      return { live: sc.elementId, def: sc.focusKit.def('player')?.id ?? null, zone: k.zoneR('player'), own: k.col('player') === z && z !== 0x5dff8a, carried: a === 0x5dff8a && sc.skinsKit.colorFor('player', 0x5dff8a) === 0x5dff8a, hit: h - sc.npc.hp };
    });
    check('flipped to the loadout: the zone keeps it, nothing carried does', flip.live !== 'quantum' && !flip.def && flip.zone === 240 && flip.own && flip.carried && flip.hit === 40, flip);
    await sc((sc) => { sc.quantumKit.toggleSpliceMode(); }); check('and back', await sc((sc) => sc.focusKit.has('player', 'quantum-dominion')));
    await start('quantum', 'metal', 'fire-burn', null); await step(5);
    check('a carried element\'s focus is dropped', await sc((sc) => sc.focusKit.id('player')) === null);
    await start('metal', 'quantum', null, 'quantum-dominion', 4); await step(5);
    check('a bot keeps it whatever it is playing', await kit('quantum', (sc, k) => { const own = k.focus('npc', 'dominion'); return own && sc.focusKit.id('npc') === 'quantum-dominion' && k.zoneR('npc') === 240; }));
    await begin('quantum', 'quantum-quarry');
    const q0 = await hp();
    const want = await kit('quantum', (sc, k) => {
      const s = k.sides.player, x = 460, y = 200, h = 90;
      s.cuts = [[-h - 20, -h, h + 20, -h], [h, -h - 20, h, h + 20], [h + 20, h, -h - 20, h], [-h, h + 20, -h, -h - 20]].map(([a, b, c, d]) => ({ ax: x + a, ay: y + b, bx: x + c, by: y + d }));
      k.resolveDivide('player'); const r = k.rocks[0]; k.dropRock(r, 600, 320); return Math.round((22 + r.r * 0.28) * 1.3);
    }); await step(24);
    const slam = q0 - await hp(); await step(20); await shot('quantum-quarry-cracks'); const lines = await kit('quantum', (sc, k) => k.lines.length); await step(20); const on = q0 - await hp() - slam;
    check('slams 30% harder and leaves three cuts', lines === 3 && (slam === want || slam === want + 7) && on >= 7 && on <= 14, { want, slam, lines, on });
    await begin('quantum', 'quantum-blender');
    const b = await kit('quantum', (sc, k) => {
      const s = k.sides.player; sc.npc.setPosition(420, 320); k.doCuts('player'); const a = s.stormUntil - sc.time.now; k.doSlash('player', 420, 320); const c = s.stormUntil - sc.time.now;
      for (let i = 0; i < 20; i++) k.doSlash('player', 420, 320); return [a, c, s.stormUntil - sc.time.now, k.getPlayerSpeedMult()];
    }); await step(20); await shot('quantum-blender-storm');
    check('each landed cut adds 0.5s, to 9s, at 80% speed', b.join() === '5000,5500,9000,0.8', b);
  },
  async mirror() {
    await begin('mirror', 'mirror-fractal');
    const n = await kit('mirror', (sc, k) => { k.spawnShard('player', { owner: 'player', ox: 300, oy: 320, base: 14, spent: new Map(), share: 1, until: 0, loose: false }, 0, 300, 320, -1.2, 0xffffff, null, 0); return 0; }); await step(11);
    const lv1 = await kit('mirror', (sc, k) => k.shards.filter((s) => s.lvl === 1).length); await step(9); await shot('mirror-fractal-tree');
    check('a split goes three ways', lv1 === 3, [n, lv1]);
    const copy = await kit('mirror', (sc, k) => { const st = k.copyOptions('player')[0]; k.choose('player', [st]); k.goCopy(); k.syncCooldowns('player'); return { live: sc.elementId, def: sc.focusKit.def('player')?.id ?? null, still: k.focus('player', 'fractal'), cd: sc.player.abilityCooldownMults.get(st.id), tint: sc.skinsKit.colorFor('player', 0x9aa7b8) === 0x9aa7b8, own: k.api.color('player', 0x9aa7b8) !== 0x9aa7b8 }; });
    check('holds while a copy is live: 30% slower, copy untinted', copy.live === 'metal' && !copy.def && copy.still && copy.cd === 1.3 && copy.tint && copy.own, copy);
    await start('mirror', 'fire', 'mirror-fractal', 'fire-burn'); await step(5);
    const leak = await kit('mirror', (sc, k) => { k.choose('player', [k.copyOptions('player')[0]]); k.goCopy(); return [sc.elementId, sc.focusKit.has('player', 'fire-burn'), sc.focusKit.has('npc', 'fire-burn')]; });
    check('the enemy\'s focus stays theirs', leak.join() === 'fire,false,true', leak);
    await begin('mirror', 'mirror-looking-glass');
    const g0 = await hp(); const cd = await kit('mirror', (sc, k) => { sc.npc.setPosition(390, 320); k.doR('player'); return [k.sides.player.readyAt.reflect - sc.time.now, k.shards.length]; });
    const g = g0 - await hp(); await step(4); await shot('mirror-looking-glass-rings'); check('3.5s, 18 damage, twelve shards', cd.join() === '3500,12' && g === 18, [cd, g]);
    await begin('mirror', 'mirror-gilded');
    const a = await kit('mirror', (sc, k) => { const s = k.sides.player, first = s.alts.join(); for (const x of ['static', 'prism', 'silver']) k.addAlteration('player', x); return [first, s.alts.length, s.readyAt.alter - sc.time.now]; });
    await kit('mirror', (sc, k) => k.openPicker('alter')); await step(20); await shot('mirror-gilded-cards'); check('starts with Twin Pane, holds four, 6s', a.join() === 'twin,4,6000', a);
  },
  async immortality() {
    await begin('immortality', 'immortality-legion'); await shot('immortality-legion-creation');
    const l = await kit('immortality', (sc, k) => {
      k.completeCreation('player', 'sword', new Set()); const s = k.sides.player, one = [s.champ.maxHp, s.power]; k.killChampion('player'); k.completeCreation('player', 'sword', new Set());
      const h = sc.npc.hp; k.hurt('player', sc.npc, 100, 0, 0); return [...one, h - sc.npc.hp];
    }); await step(20); await shot('immortality-legion');
    check('45 power, 105 health, the second hits 8% harder', l.join() === '105,355,108', l);
    check('Martyrdom costs 40% more', await sc((sc) => { const p = sc.player, q = p.element.abilities.find((x) => x.id === 'imm-q'), a = p.ultCost(q); sc.focusKit.equip('player', null); sc.focusKit.update?.(0.016); return +(a / p.ultCost(q)).toFixed(2); }) === 1.4);
    await begin('immortality', 'immortality-paragon');
    const p = await kit('immortality', (sc, k) => { k.completeCreation('player', 'jugg', new Set()); const s = k.sides.player; return [s.champ.maxHp, s.power]; }); await step(125);
    const back = await kit('immortality', (sc, k) => { const s = k.sides.player, r = s.power; s.regained = 200; return r; }); await step(60); await shot('immortality-paragon');
    check('405 health for 260, 3 power a second, capped', p.join() === '405,140' && Math.abs(back - 146) < 0.6 && await kit('immortality', (sc, k) => k.sides.player.power) === back, [p, back]);
    await begin('immortality', 'immortality-swansong');
    const m = await kit('immortality', (sc, k) => { k.completeCreation('player', 'sword', new Set()); const h = sc.npc.hp; k.hurt('player', sc.npc, 100, 0, 0); sc.npc.setPosition(sc.player.x - 210, sc.player.y); k.doQ('player'); return h - sc.npc.hp; });
    const m0 = await hp(); await step(20); await shot('immortality-swansong-shine'); await step(20); const pw = await kit('immortality', (sc, k) => k.sides.player.power); 
    check('blast at 210px in 0.6s, 30 power back, other hits 25% softer', m === 75 && Math.abs(m0 - await hp() - 82) <= 1 && pw === 355, [m, m0 - await hp(), pw]);
    check('for half the charge', await sc((sc) => { const p = sc.player, q = p.element.abilities.find((x) => x.id === 'imm-q'), a = p.ultCost(q); sc.focusKit.equip('player', null); sc.focusKit.update?.(0.016); return +(a / p.ultCost(q)).toFixed(2); }) === 0.5);
  },
});
