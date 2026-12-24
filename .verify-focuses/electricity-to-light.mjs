// Focus checks for one set of elements; run through .verify-focuses.mjs, which passes the helpers in.
export default ({ start, step, sc, kit, shot, hp, cast, begin, check, hits, still, ev, sleep }) => {
  /** Step until the enemy loses health, and say how much the first loss was. */
  const firstHit = async (max = 80) => { const h = await hp(); for (let i = 0; i < max; i++) { await step(1); const d = h - await hp(); if (d > 0) return d; } return 0; };
  return {
    async electricity() {
      const E = (fn, ...a) => kit('electricity', fn, ...a);
      await begin('electricity', 'electricity-grid');
      const g0 = await hp(); await E((sc, k) => { k.side('player').strikeNext = true; k.doSpear('player', 620, 320); }); await step(20);
      const g = await E((sc, k) => [k.conduits.length, k.conduits[0]?.charges.length, k.conduits[0]?.until - k.conduits[0]?.born]);
      await step(66); await shot('electricity-grid-conduit'); await step(66); const gd = g0 - await hp();
      check('conduit lands charged, stands 25s, shocks by itself', g.join() === '1,1,25000' && gd >= 19, [g, gd]);
      await E((sc, k) => k.doSpear('player', 600, 320)); check('spear deals 8', await sc((sc) => sc.projectiles.getChildren().filter((p) => p.active).pop().damage) === 8);

      await begin('electricity', 'electricity-overload');
      await sc((sc) => sc.npc.setPosition(860, 560)); await E((sc, k) => { k.side('player').charge = 5; k.setDischarge('player', true); });
      const seen = await E((sc, k) => { k.__n = 0; const s = k.spawnSpark.bind(k); k.spawnSpark = (o, a) => { k.__n++; s(o, a); }; return k.__n; }); await step(62);
      const rate = await E((sc, k) => k.__n); await E((sc, k) => { k.side('player').charge = 5; }); await sc((sc) => sc.npc.setPosition(340, 320));
      const o0 = await hp(); await step(125); await shot('electricity-overload-spray');
      const left = await E((sc, k) => k.side('player').charge); check('23 sparks a second, fed by hits', seen === 0 && rate >= 21 && rate <= 25 && left > 5 - 2.6 + 0.8 && left < 5, [rate, left, o0 - await hp()]);

      await begin('electricity', 'electricity-skyfall');
      await E((sc, k) => k.doFlash('player')); await step(60); await shot('electricity-skyfall-mark'); await step(30);
      const up = await E((sc, k) => { const f = k.side('player').flash; if (f) sc.npc.setPosition(Math.min(f.x + 120, 900), f.y); return !!f; }); const s0 = await hp();
      await step(1); for (let i = 0; i < 8 && await E((sc, k) => !!k.side('player').flash); i++) await step(1);
      const s = await E((sc, k) => [!!k.side('player').flash, k.sparks.length]); const sd = s0 - await hp(); await step(3); await shot('electricity-skyfall-land');
      check('down in 1.5s for 24 at 120px, 16 sparks', up && !s[0] && s[1] >= 12 && sd >= 24 && sd <= 32, [up, s, sd]);
    },
    async slime() {
      await begin('slime', 'slime-apothecary');
      // The floor's own burn is switched off, so only the shot is measured.
      const shots = await sc((sc) => { const k = sc.slimeKit; k.loadPoison('player', 1); const n = k.side('player').loadedShots; k.side('player').loadedShots = 0; k.side('player').loaded = null; const g = k.grid('player'); g.coolUnder = () => 0; g.isAcid = () => false; const t = sc.time.now + 8000; sc.npc.venomParalyzedUntil = t; sc.npc.purgedUntil = t; k.doInject('player', 600, 320); return n; });
      await step(6); await shot('slime-apothecary-shot'); const a = await firstHit(); check('two shots a vial, 12 + 10 with two poisons in', shots === 2 && a === 22, [shots, a]);

      await begin('slime', 'slime-cluster');
      await sc((sc) => sc.slimeKit.doBomb('player', 600, 320)); let n = 0; for (let i = 0; i < 90 && !n; i++) { await step(1); n = await sc((sc) => sc.slimeKit.bomblets.length); }
      const c0 = await hp(); await step(14); await shot('slime-cluster-burst'); await step(40); check('eight cluster bombs off the burst', n === 8 && await sc((sc) => sc.slimeKit.bomblets.length) === 0, [n, c0 - await hp()]);

      await begin('slime', 'slime-lurker');
      await sc((sc) => { const k = sc.slimeKit; sc.player.setPosition(440, 320); k.addSplat('player', 440, 320, 60); k.doBurrow('player'); }); await step(4);
      const l0 = await hp(); const l = await sc((sc) => { const k = sc.slimeKit; const c = k.coverage('player'); k.surface('player'); return [k.side('player').ammo, k.coverage('player') >= c, k.side('player').burrowLockUntil - sc.time.now]; }); const ld = l0 - await hp(); await step(5); await shot('slime-lurker-bite');
      check('bites 42 from 160px, two shots', ld === 42 && l[0] === 2 && l[1], [ld, l]);
    },
    async fate() {
      await begin('fate', 'fate-snakeeyes');
      const uses = await sc((sc) => sc.fateKit.playerHand.map((c) => c.uses)); await sc((sc) => { sc.fateKit.doDice('player'); sc.fateKit.playerDie.face = 1; }); await step(36); await shot('fate-snakeeyes-die');
      await sc((sc) => sc.fateKit.launchDie('player', 600, 320)); const d = await firstHit(); const die = await sc((sc) => sc.fateKit.playerDie?.rerolls ?? -1);
      const last = await sc((sc) => { const k = sc.fateKit; k.playerDie = null; k.onDieHit({ owner: 'player', face: 1, dmg: 1, rerolls: 0 }, sc.npc, sc.time.now); return !!k.playerDie; });
      check('32 die rolls again, twice more, then stops; two-throw cards', d === 32 && die === 2 && !last && uses.length === 3 && uses.every((u) => u === 2), [d, die, last, uses]);

      await begin('fate', 'fate-hexer');
      await sc((sc) => sc.fateKit.doTalisman('player', 600, 320)); await step(60); await shot('fate-hexer-curse');
      const h = await sc((sc) => { const t = sc.fateKit.talismans[0]; return [t.victim === sc.npc, Math.round(sc.npc.fateCurseCrit * 100), Math.round((t.expiresAt - sc.time.now) / 1000)]; });
      const h0 = await hp(); await sc((sc) => { sc.fateKit.talismans[0].hp = 0; }); await step(2); check('35% crits, 20s, bursts for 30', h[0] && h[1] === 35 && h[2] >= 19 && h0 - await hp() === 30, [h, h0 - await hp()]);

      await begin('fate', 'fate-highstakes');
      const bet = (x) => sc((sc, x) => { const k = sc.fateKit; sc.npc.setPosition(x, 320); k.playerHand.forEach((c) => { c.uses = 3; c.enchanted = false; }); k.doAllIn('player', [...k.playerHand]); const h = k.playerHand.length; for (const [m, v] of [['lastMouseX', 600], ['lastMouseY', 320]]) Object.defineProperty(k, m, { get: () => v, set: () => {}, configurable: true }); return h; }, x);
      const w0 = await hp(); const empty = await bet(462); await step(150); await shot('fate-highstakes-wheel'); await step(45);
      const won = await sc((sc) => sc.fateKit.playerHand.length); const wd = w0 - await hp();
      const p0 = await sc((sc) => sc.player.hp); await bet(880); await step(195); const lost = await sc((sc) => [sc.player.hp, sc.fateKit.playerHand.length]);
      check('win: 114 and the cards back; lose: 30 health', empty === 0 && won === 3 && wd === 114 && p0 - lost[0] === 30 && lost[1] <= 1, [empty, won, wd, p0 - lost[0], lost[1]]);
    },
    async sound() {
      const away = (x) => sc((sc, x) => { const s = sc.soundKit.sides.player; for (const k of ['aimX', 'aimY']) Object.defineProperty(s, k, { get: () => (k === 'aimX' ? x : 320), set: () => {}, configurable: true }); }, x);
      await begin('sound', 'sound-percussion');
      await sc((sc) => sc.npc.setPosition(600, 560)); await away(900); await step(90); const reach = await sc((sc) => Math.round(sc.soundKit.sides.player.bx - sc.player.x));
      const p = await sc((sc) => { const k = sc.soundKit, s = k.sides.player; sc.npc.setPosition(s.bx + 70, s.by); const h = sc.npc.hp; s.metroStart = sc.time.now - 1000; s.lastHitBeat = -1; k.judgeBeat('player', sc.time.now); return h - sc.npc.hp; }); await step(4); await shot('sound-percussion-beat');
      check('240px leash, 12 a beat (x1.2 Staccato)', reach === 240 && p === 14, [reach, p]);

      await begin('sound', 'sound-encore');
      await sc((sc) => sc.npc.setPosition(420, 320)); await away(100); await step(30); const e0 = await hp(); await sc((sc) => sc.soundKit.startDance('player'));
      const at = []; for (const f of [58, 10, 52, 10, 52, 12]) { await step(f); at.push(e0 - await hp()); if (at.length === 2) await shot('sound-encore-wave'); }
      check('a wave of 20 at 1s, 2s and 3s (x1.2 Staccato)', at.join() === '0,24,24,48,48,72', at);

      await begin('sound', 'sound-discord');
      const pop = (ms) => sc((sc, ms) => { const k = sc.soundKit; k.sides.player.tuned.set(sc.npc, Date.now() + ms); const h = sc.npc.hp; k.detonate('player'); return h - sc.npc.hp; }, ms);
      const fresh = await pop(10000), ripe = await pop(60); await step(4); await shot('sound-discord-resolve');
      const slam = await sc((sc) => { const k = sc.soundKit; sc.player.setPosition(540, 320); k.slam('player', 600, 320); return Math.round((sc.npc.outOfTuneUntil - Date.now()) / 1000); });
      check('25 fresh, 60 ripe (x1.2 Staccato), 10s', fresh === 30 && ripe >= 70 && ripe <= 72 && slam === 10, [fresh, ripe, slam]);
    },
    async light() {
      await begin('light', 'light-prismatic');
      const r1 = await sc((sc) => { const k = sc.lightKit; sc.npc.setPosition(860, 560); k.placeRamp('player', 100, 200, 0); k.placeRamp('player', 340, 200, 0.5); k.rideRamp(k.ramps[0], sc.player, true, sc.time.now); return k.prismLances.length; });
      await step(20); const early = await sc((sc) => sc.lightKit.prismLances.length); await step(14); await shot('light-prismatic-chain');
      const r2 = await sc((sc) => { const l = sc.lightKit.prismLances; return [l.length, l.at(-1).proj.damage]; }); check('five lances, the next ramp adds five of 12', r1 === 5 && early === 5 && r2[0] === 10 && r2[1] === 12, [r1, early, r2]);

      await begin('light', 'light-pulsar');
      await sc((sc) => sc.lightKit.startNova('player', sc.time.now, 6000)); const n0 = await hp();
      const behind = (o) => sc((sc, o) => { const a = sc.lightKit.playerNova.angle + o; sc.npc.setPosition(sc.player.x + Math.cos(a) * 120, sc.player.y + Math.sin(a) * 120); }, o);
      for (let i = 0; i < 26; i++) { await behind(Math.PI); await step(1); } const back = n0 - await hp(); await shot('light-pulsar-beams');
      const s0 = await hp(); for (let i = 0; i < 26; i++) { await behind(Math.PI / 2); await step(1); } const side = s0 - await hp();
      const turn = await sc((sc) => { const k = sc.lightKit, v = k.playerNova; v.angle += 2.5; const a = v.angle; k.updateNova(v, sc.time.now, 100); return Math.round(Math.abs(v.angle - a) * 1000); });
      check('hits behind, not beside, turns at twice the rate', back === 18 && side === 0 && turn === 170, [back, side, turn]);

      await begin('light', 'light-afterimage');
      const a0 = await hp(); const f = await sc((sc) => { const k = sc.lightKit; const n = k.blinkCharges; k.leaveFlickerGhost('player', 570, 320, 0, sc.time.now); for (let i = 0; i < 5; i++) k.placeRamp('player', 200, 150 + i * 60, 0); return [n, k.blinkRechargeMs(), k.ramps.length, k.novaMsFor('player', 620)]; });
      await step(16); await shot('light-afterimage-double'); await step(12); check('four blinks of 3s, an 18 burst, three ramps, 4s nova', f.join() === '4,3000,3,4000' && a0 - await hp() === 18, [f, a0 - await hp()]);
    },
  };
};
