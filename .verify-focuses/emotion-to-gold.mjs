// Focus checks for one set of elements; run through .verify-focuses.mjs, which passes the helpers in.
export default ({ start, step, sc, kit, shot, hp, cast, begin, check, hits, still, ev, sleep }) => ({
  async conquest() {
    const cry = () => sc((sc) => Math.round((sc.npc.emotionDepressedUntil - Date.now()) / 100) / 10);
    const near = (a, b, d = 0.2) => Math.abs(a - b) <= d;
    await begin('conquest', 'conquest-despair');
    await sc((sc) => { sc.npc.setPosition(450, 320); sc.npc.hp = 2500; });
    await cast('emotion-depress', 450, 320); await step(3); await shot('conquest-despair-cry');
    const h0 = await hp(); await sc((sc) => { sc.npc.emotionDepressedUntil = Date.now() + 2000; }); await cast('emotion-stab', 450, 320); await step(1);
    const dmg = h0 - await hp(), left = await cry();
    await cast('emotion-rile'); await step(80);
    const n = await sc((sc) => sc.emotionKit.sides.player.troops.length);
    check('stab adds 1.5s, 14 becomes 20 at half a bar up, two knights', near(left, 3.5) && dmg >= 19 && dmg <= 20 && n === 2, [left, dmg, n]);

    await begin('conquest', 'conquest-elation');
    // The pointer would pull the aim off the enemy.
    await sc((sc) => { sc.emotionKit.handleInput = () => {}; });
    const F = [];
    for (let i = 0; i < 3; i++) {
      await sc((sc) => { sc.player.setPosition(300, 320); sc.npc.setPosition(450, 320); });
      const h = await hp(); await sc((sc) => { sc.emotionKit.sides.player.aimX = 600; sc.emotionKit.sides.player.aimY = 320; });
      const ok = await sc((sc, i) => { if (!i) sc.player.resetCooldown('emotion-euphoria'); return sc.player.castAbility('emotion-euphoria', sc.buildPlayerContext(600, 320)); }, i);
      await step(36); if (i === 1) await shot('conquest-elation-charge'); await step(24);
      F.push([ok, h - await hp()]);
    }
    const cd = await sc((sc) => sc.player.getCooldownRatio('emotion-euphoria'));
    check('three charges of 28 in a row, then the cooldown', F.every((f) => f[0] !== false && f[1] === 28) && cd < 0.5, [F, cd]);

    await begin('conquest', 'conquest-fervour');
    await sc((sc) => { sc.npc.setPosition(800, 560); }); await cast('emotion-rile'); await step(80);
    const f = await sc((sc) => { const t = sc.emotionKit.sides.player.troops; const n = t.length; t[0].body.takeDamage(500); return n; });
    await step(3); await shot('conquest-fervour-joy');
    const g = await sc((sc) => sc.emotionKit.sides.player.troops.map((t) => [Math.round((t.ecstaticUntil - sc.time.now) / 100), t.body.hp]));
    check('four knights; one falls, three ecstatic at 40 hp', f === 4 && g.length === 3 && g.every((t) => t[0] >= 39 && t[1] === 40), [f, g]);
  },
  async passion() {
    await begin('passion', 'passion-baptist');
    const b = await sc((sc) => sc.passionKit.sides.player.waterCharges);
    await cast('passion-holy-water'); await step(36); await shot('passion-baptist-puddle');
    const faith = await sc((sc) => sc.npc.devotionFaith), refill = await sc((sc) => sc.passionKit.sides.player.waterRefills[0] - sc.time.now);
    check('three bottles, back in 5s, 8 faith on the first step', b === 3 && faith >= 8 && faith < 10 && refill > 4000 && refill < 4500, [b, faith, refill]);

    await begin('passion', 'passion-sanctuary');
    await cast('passion-crucifix', 320, 320); await sc((sc) => { sc.npc.setPosition(430, 320); sc.player.hp = 4000; }); await step(63); await shot('passion-sanctuary-aura');
    const s = await sc((sc) => { const k = sc.passionKit; const reg = { owner: 'npc', getX: () => 330, getY: () => 330, damage: 5, steal() {} }; k.api.projectileRegistry.add(reg); const f0 = sc.npc.devotionFaith; k.updateCrucifixes(0); k.api.projectileRegistry.remove(reg);
      return [Math.round(Math.hypot(sc.npc.x - 320, sc.npc.y - 320)), Math.round(sc.player.hp - 4000), sc.npc.devotionFaith - f0]; });
    check('pushed out to 130, 4 hp in a second, 4 faith a shot', s[0] >= 129 && s[1] >= 3 && s[1] <= 5 && s[2] === 4, s);

    await begin('passion', 'passion-rapture');
    await cast('passion-ascendance'); await sc((sc) => { sc.player.setPosition(300, 500); }); await step(215); const one = await sc((sc) => sc.npc.devotionFaith);
    await step(18); await shot('passion-rapture-return'); await step(90);
    const two = await sc((sc) => [sc.npc.devotionFaith, sc.passionKit.sides.player.chariotDone]);
    check('60 out, 40 back', one >= 60 && one < 64 && two[0] - one >= 40 && two[0] - one < 45 && two[1], [one, two]);
  },
  async paper() {
    await begin('paper', 'paper-kirigami');
    const h0 = await hp(); await sc((sc) => { sc.npc.setPosition(340, 320); }); await cast('paper-shuriken', 600, 320); await step(10); await shot('paper-kirigami-fan');
    const k = await sc((sc) => [sc.paperKit.shurikens.length, Math.round((sc.paperKit.bleeds.get(sc.npc).until - sc.time.now) / 100)]); const cut = h0 - await hp();
    check('three shurikens of 10, 8s bleed', k[0] === 3 && k[1] >= 77 && k[1] <= 80 && cut === 30, [k, cut]);

    await begin('paper', 'paper-menagerie');
    await sc((sc) => { sc.player.setPosition(480, 320); sc.npc.setPosition(850, 560); }); await cast('paper-mache'); await step(4);
    const m = await sc((sc) => { const k = sc.paperKit, a = k.maches[0]; const n = k.maches.length;
      const close = k.maches.filter((o) => Math.hypot(o.x - a.x, o.y - a.y) <= 130).length;
      let live = true; const reg = { owner: 'npc', getX: () => a.x, getY: () => a.y, damage: 5, steal() { live = false; } }; k.api.projectileRegistry.add(reg);
      for (const o of k.maches) if (o !== a && Math.hypot(o.x - a.x, o.y - a.y) <= 26) o.x += 40;
      k.updateMaches(0); k.api.projectileRegistry.remove(reg); return [n, close, k.maches.filter((o) => o.enraged).length, live]; });
    await step(6); await shot('paper-menagerie-awake'); const h1 = await hp(); await step(180);
    check('nine monsters, one shot wakes the ones near it, 8 a bite', m[0] === 9 && m[1] > 1 && Math.abs(m[2] - m[1]) <= 1 && !m[3] && h1 - await hp() === m[2] * 8, [m, h1 - await hp()]);

    await begin('paper', 'paper-turner'); await sc((sc) => { sc.paperKit.handleInput = () => {}; });
    const cyc = () => sc((sc) => { sc.paperKit.freshPage('player'); return sc.paperKit.sides.player.fresh; });
    const b0 = await hp(); const f1 = await cyc(), f2 = await sc((sc) => { sc.player.castAbility('paper-storybook', sc.buildPlayerContext(600, 320)); const n = sc.paperKit.blades.length; sc.paperKit.freshPage('player'); return [n, sc.paperKit.sides.player.fresh]; });
    await step(8); await shot('paper-turner-swords'); await step(40); const blades = b0 - await hp();
    await step(150); await sc((sc) => { sc.paperKit.cycleBook('player'); }); const l0 = await hp(); await cast('paper-storybook'); await step(230); const laser = l0 - await hp();
    await sc((sc) => { sc.paperKit.cycleBook('player'); }); const s0 = await hp(); await cast('paper-storybook'); await step(220); const spike = s0 - await hp();
    check('two swords, once per 3s; 7 laser ticks; 5 strikes', f1 && f2[0] === 2 && !f2[1] && blades === 30 && laser === 28 && spike === 30, [f1, f2, blades, laser, spike]);
  },
  async death() {
    await begin('death', 'death-swordsman');
    const d = await sc((sc) => { const k = sc.deathKit; sc.player.castAbility('death-riposte', sc.buildPlayerContext(600, 320)); k.sides.player.aimX = 600; k.sides.player.aimY = 320; const c0 = k.sides.player.clockMs; const out = [];
      for (let i = 0; i < 10; i++) { const reg = { owner: 'npc', getX: () => 350, getY: () => 320, damage: 5, steal() {} }; k.api.projectileRegistry.add(reg); k.updateGuards(); k.api.projectileRegistry.remove(reg); if (i === 1 || i === 9) out.push(c0 - k.sides.player.clockMs); }
      return [...out, k.sides.player.guardUntil - sc.time.now]; });
    await step(3); await shot('death-swordsman-cut');
    check('two cuts a second off, ten stop at four, 4s guard', d.join() === '1000,4000,4000', d);

    await begin('death', 'death-anatomist');
    const b = await sc((sc) => { const k = sc.deathKit; const r = ['left-leg', 'right-leg', 'left-arm', 'right-arm'].map((l) => k.amputate('player', sc.npc, l)); sc.player.setPosition(200, 200); sc.player.castAbility('death-amputate', sc.buildPlayerContext(900, 200)); return [...r, Math.ceil(k.sides.player.clockMs / 1000)]; });
    await step(6); await shot('death-anatomist-dash'); await step(20); const bx = await sc((sc) => Math.round(sc.player.x));
    check('three limbs, not four; 440 dash; 75s clock', b.join() === 'true,true,true,false,75' && Math.abs(bx - 640) <= 2, [b, bx]);

    // The bot stops pressing F at "two taken"; as a Butcher it must still want the third.
    await start('metal', 'death', null, 'death-anatomist', 4); await step(5);
    const n = await sc((sc) => { const k = sc.deathKit, p = sc.player; k.amputate('npc', p, 'left-leg'); k.amputate('npc', p, 'right-leg'); const two = k.limbsTaken(p); const l = k.pickLimbFor(p); k.amputate('npc', p, l); return [two, l, k.limbsTaken(p), k.pickLimbFor(p)]; });
    check('a bot wants the third limb and then stops', n[0] < 2 && n[1] === 'left-arm' && n[2] === 2 && n[3] === null, n);

    await begin('death', 'death-broker');
    await cast('death-deal'); await step(60); await shot('death-broker-deal');
    const c0 = await sc((sc) => { const p = sc.player; p.dodgeChance = 0; p.takeDamage(70); return [sc.deathKit.sides.player.clockMs, sc.time.now, sc.deathKit.sides.player.deal.toll]; });
    await sc((sc) => { sc.npc.setPosition(60, 60); }); await step(620);
    const c1 = await sc((sc) => [sc.deathKit.sides.player.clockMs, sc.time.now, !!sc.deathKit.sides.player.deal]);
    const shaved = Math.round((c0[0] - c1[0] - (c1[1] - c0[1])) / 100) / 10;
    const stars = await sc((sc) => { sc.deathKit.shots = []; sc.deathKit.doStyxShot('player', 600, 320); return sc.deathKit.shots.length; });
    check('70 damage in, still 16s closer; two stars', shaved === 16 && !c1[2] && c0[2] === 80 && stars === 2, [shaved, c0, c1, stars]);
  },
  async fortune() {
    await begin('fortune', 'fortune-factory');
    const t = await sc((sc) => { const k = sc.fortuneKit, ty = k.sides.player.tycoon; let n = 0; ty.update(14000, { paid() {}, dropped() { n++; } });
      for (const id of ['drop2', 'drop3', 'drop4', 'up1', 'up2', 'up3', 'ref2', 'ref3']) ty.buy(id); return n; });
    await step(150); await shot('fortune-factory-belt'); await cast('fortune-rebirth'); await step(3);
    const own = await sc((sc) => [sc.fortuneKit.sides.player.rebirths, [...sc.fortuneKit.sides.player.tycoon.owned].join()]);
    check('9 drops in 14s instead of 7, droppers survive', t === 9 && own.join('|') === '1|drop2,drop3,drop4', [t, own]);

    await begin('fortune', 'fortune-shark');
    await cast('fortune-billiards', 400, 320); await step(26); const q = await sc((sc) => { const k = sc.fortuneKit; const n = k.balls.length; k.strike('player', 300, 320, 0, 1); const again = !!k.sides.player.cue; return [n, again]; });
    await step(14); await shot('fortune-shark-table'); const last = await sc((sc) => { const k = sc.fortuneKit; k.strike('player', 300, 320, 0, 1); return !!k.sides.player.cue; });
    check('seven balls, two shots', q.join() === '7,true' && !last, [q, last]);

    await begin('fortune', 'fortune-cardiac');
    await sc((sc) => { sc.npc.setPosition(420, 320); }); await cast('fortune-heart', 420, 320); await step(14);
    const left = await sc((sc) => Math.round((sc.npc.goldHeartUntil - sc.time.now) / 100)); await shot('fortune-cardiac-heart');
    const r = [await hp(), await sc((sc) => sc.fortuneKit.sides.player.gold)]; let moved = 0;
    for (let i = 0; i < 40 && await hp() === r[0]; i++) { await sc((sc) => { sc.npc.x += 10; }); moved += 10; await step(1); }
    const g = await sc((sc) => sc.fortuneKit.sides.player.gold);
    check('9s heart, gives out inside 300px, 28 damage and 5 gold and the blood money', left >= 87 && left <= 90 && moved >= 270 && moved <= 310 && r[0] - await hp() === 28 && g - r[1] >= 5 && g - r[1] <= 7, [left, moved, r[0] - await hp(), g - r[1]]);
  },
});
