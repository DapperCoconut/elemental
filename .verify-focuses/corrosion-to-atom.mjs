// Focus checks for one set of elements; run through .verify-focuses.mjs, which passes the helpers in.
export default ({ start, step, sc, kit, shot, hp, cast, begin, check, hits, still, ev, sleep }) => {
  // Cooldowns run on Date.now(): hold it still so a refund can be read exactly.
  const freeze = () => ev(() => { window.__now ??= Date.now; const t = window.__now.call(Date); Date.now = () => t; });
  const thaw = () => ev(() => { if (window.__now) Date.now = window.__now; });
  return {
    async corrosion() {
      const C = (fn, ...a) => kit('corrosion', fn, ...a);
      await begin('corrosion', 'corrosion-ballast');
      await step(3);
      const b0 = await hp();
      await C((sc, k) => { sc.npc.setPosition(400, 320); sc.npc.knockbackImmune = true; Object.assign(k.side('player').anchor, { x: 372, y: 320, vx: 400, vy: 0 }); });
      await step(1); await shot('corrosion-ballast-slam');
      const b = await C((sc, k) => { const a = k.side('player').anchor; return [a.ropeLen, Math.round(a.vx), k.mineCount('player')]; });
      check('slams for 28 (16 before), keeps its swing, chain 111', b0 - await hp() === 28 && b[0] === 111 && b[1] > 330 && b[2] === 4, [b0 - await hp(), b]);

      await begin('corrosion', 'corrosion-daisychain');
      const laid = await C((sc, k) => { k.doMines('player'); return k.mines.length; }); await step(20); await shot('corrosion-daisychain-field');
      const d0 = await hp();
      await C((sc, k) => { sc.npc.knockbackImmune = true; k.mines = []; for (const x of [600, 680, 760]) k.addMine('player', 900 + x, x, 320); });
      await step(42); await shot('corrosion-daisychain-blast'); await step(25);
      const left = await C((sc, k) => k.mines.length);
      check('12 mines; 24 then 12, the far one goes too', laid === 12 && left === 0 && d0 - await hp() === 36, [laid, left, d0 - await hp()]);

      await begin('corrosion', 'corrosion-tetanus');
      const t = await C((sc, k) => {
        const s = k.side('player'), now = sc.time.now; k.select('player', 'e'); s.pendingRust = 'lockdown'; k.doRust('player');
        k.select('player', 'q'); const id = sc.npc.element.abilities.find((a) => a.displayKey === 'R').id; k.onCast(sc.npc, id);
        return [s.rust.e?.until - now, s.rust.r?.until - now, s.rust.f, k.stunUntil.get(sc.npc) - now];
      }); await step(8); await shot('corrosion-tetanus-rust');
      check('E and R rusted 36s, R fires while Q is selected, 0.7s stun', t.join() === '36000,36000,,700', t);
    },

    async eclipse() {
      const C = (fn, ...a) => kit('eclipse', fn, ...a);
      await begin('eclipse', 'eclipse-syzygy');
      const y0 = await hp();
      await C((sc, k) => { sc.npc.setPosition(345, 320); k.doStrike('player', 345, 320); });
      const stab = y0 - await hp();
      const y = await C((sc, k) => { const m = k.marksOf('player', sc.npc); m.marks = []; m.sunHits = 0; for (let i = 0; i < 4; i++) k.addMark('player', sc.npc, i < 3 ? 's' : 'm'); const after = m.marks.join(''); k.sunHit('player', sc.npc, 3); return [after, m.marks.join('')]; });
      await step(5); await shot('eclipse-syzygy-combo');
      check('stab for 2; a combo leaves its mark, 3 hits make another', stab === 2 && y.join() === 'm,ms', [stab, y]);

      await begin('eclipse', 'eclipse-masquerade');
      const m = await C((sc, k) => { const s = k.side('player'), now = sc.time.now; sc.npc.setPosition(380, 320); k.doMask('player'); const a = s.mask.max, cd = s.maskReadyAt.sun - now; s.form = 'moon'; k.doMask('player'); return [a, s.mask.max, cd]; });
      await step(4); await shot('eclipse-masquerade-on'); const m0 = await hp();
      await C((sc) => { sc.player.takeDamage(400, { source: sc.npc, sourceX: 380, sourceY: 320 }); }); await step(2); await shot('eclipse-masquerade-burst');
      const mk = await C((sc, k) => [k.side('player').mask, k.marksOf('player', sc.npc).marks.join('')]);
      check('35 then 140 of mask, back in 10s, bursts for 24 and marks both faces', m.join() === '35,140,10000' && mk[0] === null && mk[1] === 'sm' && m0 - await hp() === 24, [m, mk, m0 - await hp()]);

      await begin('eclipse', 'eclipse-twilight');
      const w = await C((sc, k) => {
        const s = k.side('player'), n = sc.npc; n.setPosition(350, 320); k.swap('player');
        const a = n.hp; k.doStrike('player', 350, 320); const b = n.hp;
        s.strikeReadyAt = 0; k.doStrike('player', 350, 320); const c = n.hp;
        s.lastSwapAt = sc.time.now - 4000; s.strikeReadyAt = 0; k.doStrike('player', 350, 320); return [a - b, b - c, c - n.hp];
      }); await step(4); await shot('eclipse-twilight-cleave');
      check('34 off a swap, then 18, then 14 once stale', w.join() === '34,18,14', w);
    },

    async copper() {
      const C = (fn, ...a) => kit('copper', fn, ...a);
      await begin('copper', 'copper-grid');
      const g = await C((sc, k) => { for (const [x, y] of [[-80, -80], [80, -80], [80, 80], [-80, 80]]) k.doPylon('player', 600 + x, 320 + y); return k.pylons.length; });
      await step(22); const g0 = await hp();
      const l = await C((sc, k) => { k.doChain('player'); return [k.links('player').length, k.wiring(k.mine('player')).length, k.side('player').chainUntil - sc.time.now]; });
      await step(30); await shot('copper-grid-live'); await step(200);
      check('6 links where there were 3, the middle burns for 3.5s', g === 4 && l.join() === '6,3,3500' && g0 - await hp() >= 64 && g0 - await hp() <= 76, [l, g0 - await hp()]);

      await begin('copper', 'copper-bankshot');
      const p0 = await hp();
      const ph = await C((sc, k) => { sc.npc.setPosition(780, 320); k.doPylon('player', 560, 320); return k.pylons[0].hp; });
      await step(22); await C((sc, k) => { k.launch(k.pylons[0], 1000, 0); }); await step(12); await shot('copper-bankshot-flight'); await step(80);
      check('rams for 18, comes back off the wall for 18 more', ph === 24 && p0 - await hp() === 36, [ph, p0 - await hp()]);

      await begin('copper', 'copper-overcurrent');
      await C((sc, k) => { for (const x of [450, 520, 590]) k.doPylon('player', x, 380); k.doPylon('player', 200, 180); }); await step(22);
      const o0 = await hp();
      const o = await C((sc, k) => { const [a, b, c, far] = k.pylons; b.hp = c.hp = 20; k.damagePylon(a, 99); return [k.pylons.length, far.hp]; });
      await step(5); await shot('copper-overcurrent-chain');
      const half = await C((sc, k) => { k.doShortCircuit('player'); return k.pylons[0].hp; });
      check('one goes, three go, 18 a burst; Short Circuit costs half', o.join() === '1,40' && o0 - await hp() === 18 && half === 20, [o, o0 - await hp(), half]);
    },

    async glass() {
      const C = (fn, ...a) => kit('glass', fn, ...a);
      await begin('glass', 'glass-splinter');
      const s0 = await hp();
      await C((sc, k) => { k.launchBulb('player', 600, 320); }); await step(28);
      const n = await C((sc, k) => k.missiles.filter((m) => m.kind === 'shard').length); await step(4); await shot('glass-splinter-break');
      const back = await C((sc, k) => { k.missiles = []; k.spawnShard('player', k.api.bounds.right - 60, 200, 0, null); return k.missiles[0].vx; }); await step(14);
      const v = await C((sc, k) => k.missiles[0]?.vx);
      check('five shards, and they come back off a wall', n === 5 && s0 - await hp() === 12 && back > 0 && v < 0, [n, s0 - await hp(), back, v]);

      await begin('glass', 'glass-kiln');
      await C((sc, k) => { k.doTemper('player'); }); await step(63);
      const t = await C((sc) => sc.player.temperedHp);
      await C((sc) => { sc.player.takeDamage(10, { source: sc.npc, sourceX: 600, sourceY: 320 }); }); await step(1);
      const sp = await C((sc, k) => k.missiles.filter((m) => m.kind === 'shard').length); await step(5); await shot('glass-kiln-spray');
      check('10 health hardened in a second, a hit sprays 3', t > 9.4 && t < 10.6 && sp === 3, [t, sp]);

      await begin('glass', 'glass-glazier');
      await C((sc, k) => { k.doForge('player'); }); await step(77);
      const z = await C((sc, k) => {
        const s = k.side('player'); const forged = s.weapons.length;
        while (k.canForge('player')) s.weapons.push({ kind: 'dagger', uses: 1, born: sc.time.now }); return [forged, s.weapons.length];
      }); await step(3); await shot('glass-glazier-rack');
      const ms = await C((sc, k) => { const s = k.side('player'); for (const w of s.weapons) w.uses = 1; k.doPurpose('player'); const out = []; while (s.weapons.length) { k.strike('player', 600, 320); out.push(s.purposeUntil - s.purposeAt); } return out; });
      check('forged in 1.2s, five on the rack, each break adds 2s up to 16', z.join() === '1,5' && ms.join() === '10000,12000,14000,16000,16000', [z, ms]);
    },

    async atom() {
      const C = (fn, ...a) => kit('atom', fn, ...a);
      await begin('atom', 'atom-quark');
      await freeze(); const q0 = await hp();
      await C((sc, k) => { k.setSize('player', 0.5); sc.npc.setPosition(500, 320); }); await cast('atom-click', 500, 320); await step(4); await shot('atom-quark-dash'); await step(10);
      const q = await C((sc) => [Math.round(sc.player.getCooldownRatio('atom-click') * 100), Math.round(sc.player.x)]); const cut = q0 - await hp();
      await C((sc) => { sc.player.setPosition(420, 320); }); await cast('atom-r', 500, 320); await step(8);
      const frail = await C((sc) => sc.npc.atomFrailHp); await thaw();
      check('200 of dash, 20 damage, half the wait gone, 50 frail', q[0] === 50 && Math.abs(q[1] - 500) < 6 && cut === 20 && frail > 30 && frail <= 50, [q, cut, frail]);

      await begin('atom', 'atom-covalent');
      await freeze(); await C((sc, k) => { sc.npc.setPosition(405, 320); for (let i = 0; i < 3; i++) k.addElectron('player', 'main'); }); await cast('atom-r', 300, 500);
      const cd = await C((sc) => Math.round(sc.player.getCooldownRatio('atom-r') * 100)); await thaw();
      let e = 3; for (let i = 0; i < 40 && e === 3; i++) { await step(6); e = await C((sc, k) => k.electronCount('player')); } await step(6); e = await C((sc, k) => k.electronCount('player')); await shot('atom-covalent-bond');
      const boom = await C((sc, k) => { const a = k.atoms[0] ?? k.newAtom('player', 405, 320); const h = sc.npc.hp; a.x = 405; a.y = 320; k.explodeAtom(a); return h - sc.npc.hp; });
      check('a ram gives 2 electrons, Bond in 3.6s, 24 blast', e === 5 && cd === 55 && boom === 24, [e, cd, boom]);

      await begin('atom', 'atom-fission');
      await freeze();
      const f = await C((sc, k) => { const s = k.side('player'); s.growing = true; k.tickSize('player', 1); const grown = Math.round(s.size * 100); k.setSize('player', 2); sc.player.triggerCooldown('atom-r'); k.doCut('player'); return [grown, k.shards.length, s.size, Math.round(sc.player.getCooldownRatio('atom-r') * 100)]; }); await thaw();
      await step(8); await shot('atom-fission-cut');
      check('grows .72 a second, 26 chunks, 4s off R', f.join() === '172,26,1,50', f);
    },
  };
};
