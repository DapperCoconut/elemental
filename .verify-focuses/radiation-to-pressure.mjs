// Focus checks for one set of elements; run through .verify-focuses.mjs, which passes the helpers in.
export default ({ start, step, sc, kit, shot, hp, cast, begin, check, hits, still, ev, sleep }) => ({
  async radiation() {
    const R = (fn) => sc(`(sc) => (${fn})(sc, sc.radiationKit)`);
    await begin('radiation', 'radiation-quickscope');
    const h0 = await hp();
    await cast('radiation-railgun'); await step(30);
    await R((sc, k) => { k.onTracerHit('player', sc.npc); k.sides.player.stuck.set(sc.npc, 1); });
    const h1 = await hp();
    await cast('radiation-railgun'); await step(8); await shot('radiation-quickscope-tracer'); await step(20);
    const h2 = await hp();
    const m = await R((sc, k) => { k.sides.player.stuck.set(sc.npc, 2); k.onTracerMiss('player', 0, 0); const left = k.sides.player.stuck.get(sc.npc); k.doBunker('player'); return [left, k.sides.player.bunker.hp]; });
    check('second tracer fires the 50 rail, a miss costs one, 50 HP bunker', h0 - h1 === 50 && h1 - h2 === 50 && m.join() === '1,50', [h0 - h1, h1 - h2, m]);
    await begin('radiation', 'radiation-meltdown');
    await R((sc, k) => { sc.npc.setPosition(420, 320); k.doBunker('player'); k.damageBunker('player', 40, 300, 320); }); await step(4); await shot('radiation-meltdown-bunker');
    const b0 = await hp(); await R((sc, k) => { k.sides.player.bunker.until = sc.time.now + 20; }); await step(6); await shot('radiation-meltdown-blast');
    const b1 = await hp(); await R((sc, k) => { k.doBunker('player'); k.damageBunker('player', 500, 300, 320); }); const b2 = await hp();
    check('20 + half of 40 soaked, 58 when broken, and dosed', b0 - b1 === 40 && b1 - b2 === 58 && await R((sc, k) => k.isIrradiated(sc.npc)), [b0 - b1, b1 - b2]);
    await begin('radiation', 'radiation-exposure');
    await sc((sc) => sc.npc.setPosition(415, 320)); const e0 = await hp(); await cast('radiation-baton', 415, 320); await step(1); const rod = e0 - await hp();
    await step(120); await shot('radiation-exposure-ring'); const near = e0 - rod - await hp();
    const far0 = await sc((sc) => { sc.npc.setPosition(620, 320); return sc.npc.hp; }); await step(60); const far = far0 - await hp();
    await R((sc, k) => k.fireRailgun('player', sc.npc)); const rail = far0 - far - await hp();
    check('rod reaches 115px, 6 a second near, none far, 30 rail', rod >= 8 && near >= 9 && near <= 15 && far === 0 && rail === 30, [rod, near, far, rail]);
  },
  async bind() {
    const B = (fn) => sc(`(sc) => (${fn})(sc, sc.bindKit)`);
    await begin('bind', 'bind-maiden');
    const n = await B((sc, k) => { for (let i = 0; i < 11; i++) k.throwDagger('player', 300, 60 + i * 4, -Math.PI / 2, false); return k.daggers.length; }); await step(30);
    const d = await B((sc, k) => { const w = k.daggers.filter((q) => q.stuckUntil); const f = k.frags.length; for (const q of w) q.nextSprayAt = 0; const life = Math.round((w[w.length - 1].stuckUntil - sc.time.now) / 1000); w.slice(1).forEach((q) => { q.nextSprayAt = 1e12; }); return [w.length, life, f]; });
    await step(1); const fr = await B((sc, k) => k.frags.length); await step(6); await shot('bind-maiden-wall');
    check('nine stuck for 9s, five fragments', n === 11 && d[0] === 9 && d[1] >= 8 && fr - d[2] === 5, [d, fr]);
    await begin('bind', 'bind-choke');
    await sc((sc) => sc.npc.setPosition(430, 320)); await cast('bind-chain', 430, 320); const c0 = await hp(); await step(52); await shot('bind-choke-chain');
    const c = await sc((sc) => [Math.round(sc.npc.x - sc.player.x), sc.npc.bindCooldownMult]); const c1 = await hp();
    await sc((sc) => sc.npc.setPosition(360, 320)); await step(1); const c2 = await hp(); await step(40);
    check('yanked to 110, hurt at the end of it only, cooldowns 40% longer', c[0] === 110 && Math.abs(c[1] - 1.4) < 0.001 && c0 - c1 >= 6 && c0 - c1 <= 9 && c2 === await hp(), [c, c0 - c1, c2 - await hp()]);
    await begin('bind', 'bind-hatred');
    await B((sc, k) => { k.souls = []; k.spawnSoul(); const s = k.souls[0]; s.boundTo = 'player'; s.x = 330; s.y = 320; }); await cast('bind-siphon', 330, 320); await step(100);
    const g = await B((sc, k) => [Math.round(k.sides.player.gain * 100), k.revenants.length]); await step(100);
    const r = await B((sc, k) => { const made = k.revenants.length; const every = k.revenants[0] ? k.revenants[0].nextChargeAt - sc.time.now : 0; while (k.revsOf('player').length < k.revMax('player')) k.spawnRevenant('player', 200, 300); return [made, every, k.revsOf('player').length]; }); await step(20); await shot('bind-hatred-pack');
    const q = await B((sc, k) => { const v = k.revenants[0]; k.revenants = [v]; sc.player.setPosition(300, 320); v.x = 200; v.y = 320; sc.npc.setPosition(420, 320); sc.player.hp = 5000; k.startDash(v, 300, 320); return sc.npc.hp; }); await step(20);
    const back = await sc((sc) => [5000 - sc.player.hp, sc.npc.hp]);
    check('drunk dry in 3s, a pack of five, 18 to you', g[0] >= 28 && g[0] <= 36 && g[1] === 0 && r[0] === 1 && r[1] <= 2000 && r[2] === 5 && back[0] === 18 && q - back[1] >= 30, [g, r, back, q - back[1]]);
  },
  async gum() {
    const S = (fn) => sc(`(sc) => { const k = sc.kits.get('gum'); return (${fn})(sc, k); }`);
    await begin('gum', 'gum-butcher');
    const h0 = await hp(); await cast('savor-cleave', 900, 320); await step(20); const out = h0 - await hp(); await step(16); await shot('gum-butcher-bounce'); await step(80);
    const b = await S((sc, k) => { const s = k.sides.player; return [s.knives.length, s.knives.filter((q) => q.state === 'stuck').length, k.stackMax('player')]; });
    check('22 out, 12 back, four cleavers, plate of three', out === 22 && h0 - await hp() === 34 && b[0] === 4 && b[2] === 3, [out, h0 - await hp(), b]);
    await begin('gum', 'gum-five-star');
    const f = await S((sc, k) => {
      const s = k.sides.player; s.queue = []; s.buffs.resist = 0.1; s.buffs.resistUntil = sc.time.now + 500;
      k.addCustomer('player', [{ kind: 'veg', cooked: true }], 1e6); k.feed('player', [{ kind: 'veg', cooked: true }]);
      return [Math.round(s.buffs.speed * 1000), s.buffs.resistUntil - sc.time.now, k.patienceFor('player', [{ kind: 'veg', cooked: false }])];
    });
    await S((sc, k) => { k.sides.player.stack = [{ kind: 'wheat', cooked: true }, { kind: 'meat', cooked: true }, { kind: 'veg', cooked: false }]; }); await step(90); await shot('gum-five-star-line');
    const f0 = await hp(); await cast('savor-cleave'); await step(30);
    check('0.18 speed becomes 0.252, old buff renewed, 27s wait, 15 cleave', f[0] === 252 && f[1] === 10000 && f[2] === 27000 && f0 - await hp() === 15, [f, f0 - await hp()]);
    await begin('gum', 'gum-slow-roast');
    await cast('savor-cook', 356, 320); await sc((sc) => sc.npc.setPosition(356, 450)); await step(4); await step(20); const y = await sc((sc) => sc.npc.y); await shot('gum-slow-roast-oven'); await step(80);
    const o = await S((sc, k) => { const v = k.sides.player.oven; return [!!v.victim, v.victimUntil - sc.time.now, k.sides.player.knives.length]; });
    check('dragged in and held for 3s, two cleavers', y < 430 && y > 405 && o[0] && o[1] > 2000 && o[2] === 2, [y, o]);
  },
  async gluttony() {
    const W = (fn) => sc(`(sc) => { const k = sc.kits.get('gluttony'); return (${fn})(sc, k); }`);
    await begin('gluttony', 'gluttony-brewmaster');
    const sap = await sc((sc) => sc.player.sapHp);
    await W((sc, k) => { k.api.eKey.isDown = true; k.sides.player.brewKind = 'swift'; k.startCook('player'); }); await step(60); await shot('gluttony-brewmaster-cook'); await step(56);
    const w = await W((sc, k) => { k.api.eKey.isDown = false; return [!!k.sides.player.cook, k.potOf(sc.player, 'swift'), k.potOf(sc.player, 'fury'), k.potOf(sc.player, 'bark')]; });
    check('served itself in 1.8s, half a Thornwine on the side, 100 sap', sap === 100 && !w[0] && w[1] > 0.97 && Math.abs(w[2] - w[1] / 2) < 0.01 && w[3] === 0, [sap, w]);
    await begin('gluttony', 'gluttony-briar');
    const h0 = await hp(); await cast('wood-mend'); await step(16); await shot('gluttony-briar-thorn'); await step(18);
    const flying = await W((sc, k) => k.thorns.length); await step(30);
    check('10 to an enemy, once, and flies on', h0 - await hp() === 10 && flying === 1, [h0 - await hp(), flying]);
    await begin('gluttony', 'gluttony-deep-roots');
    await sc((sc) => { sc.player.hp = 4000; });
    await W((sc, k) => { k.sides.player.aimX = 370; k.sides.player.aimY = 330; k.handleInput = () => {}; }); await cast('wood-escape-root', 370, 330); await step(70); await shot('gluttony-deep-roots-circle');
    const c = await W((sc, k) => [k.circles.length, Math.round(k.circles[0]?.x ?? 0), sc.player.hp - 4000, Math.round(sc.player.woodIncomingMult * 100)]); await step(470);
    check('a circle at the cursor that heals and hardens, gone after 8s', c[0] === 1 && Math.abs(c[1] - 370) < 25 && c[2] >= 4 && c[3] === 80 && await W((sc, k) => k.circles.length) === 0, c);
  },
  async pressure() {
    const P = (fn) => sc(`(sc) => (${fn})(sc, sc.pressureKit)`);
    await begin('pressure', 'pressure-jackhammer');
    await sc((sc) => sc.npc.setPosition(350, 320));
    const j = await P((sc, k) => { const rate = k.rate('player', 'click') / k.rate('player', 'e'); const h = sc.npc.hp; k.landPunch('player', 60, 0); const dealt = h - sc.npc.hp; k.startCharge('player', 'click'); return [Math.round(rate * 100), dealt, k.sides.player.charge.click]; });
    await P((sc, k) => { k.dropCharge('player'); k.landPunch('player', 100, 0); }); await step(3); await shot('pressure-jackhammer-punch');
    const pin = await P((sc, k) => { k.resolveSlam('player', 100); return sc.npc.pressureGroundedUntil - Date.now(); });
    check('40% faster, next starts at 35, 1.5s in the floor', j[0] === 140 && j[1] === 27 && j[2] === 35 && pin > 1300 && pin <= 1500, [j, pin]);
    await begin('pressure', 'pressure-old-faithful');
    const o = await P((sc, k) => { k.handleInput = () => {}; const r = k.rate('player', 'f') / k.rate('player', 'e'); k.sides.player.aimX = 300; k.sides.player.aimY = 600; k.resolveRelease('player', 60, 300, 600); k.sides.player.aimX = 610; k.sides.player.aimY = 320; return [Math.round(r * 1000), k.vents[0].len]; });
    const v0 = await hp(); await step(20); const early = v0 - await hp(); await step(75); await shot('pressure-old-faithful-jet');
    const a = await P((sc, k) => k.vents[0]?.ang ?? 9);
    check('banks at two thirds, 330px, swung onto them', o.join() === '667,330' && early === 0 && Math.abs(a) < 0.1 && await hp() < v0, [o, early, a, v0 - await hp()]);
    await begin('pressure', 'pressure-aftershock');
    await sc((sc) => sc.npc.setPosition(510, 320)); const s0 = await hp();
    await P((sc, k) => k.resolveSlam('player', 100)); const first = s0 - await hp(); await step(31); const second = s0 - await hp(); await step(28); await shot('pressure-aftershock-ring');
    const third = s0 - await hp(); const g = await sc((sc) => sc.npc.pressureGroundedUntil > Date.now()); await step(60);
    const x = await P((sc, k) => { k.doExceed('player'); return k.sides.player.exceedUntil - sc.time.now; });
    check('160 misses at 210px, 200 and 240 reach: 20 each, floored', first === 0 && second === 20 && third === 40 && g && s0 - await hp() === 40 && x === 10000, [first, second, third, g, x]);
  },
});
