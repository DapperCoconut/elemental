// Focus checks for one set of elements; run through .verify-focuses.mjs, which passes the helpers in.
export default ({ start, step, sc, kit, shot, hp, cast, begin, check, hits, still, ev, sleep }) => ({
  async nature() {
    const N = (fn, ...a) => kit('nature', fn, ...a);
    await begin('nature', 'nature-briar');
    const b0 = await hp();
    // Bare ground under the enemy: the first thorn there grows the grass the second one feeds on.
    await N((sc, k) => { k.grass.fill(0); k.doThorn('player', 600, 320); }); await step(250);
    const n1 = await N((sc, k) => { const first = k.thorns[0].power; k.thorns = []; for (let i = 0; i < 80; i++) k.doThorn('player', 600, 320); return [first, k.thorns.filter((t) => t.power).length, k.thorns.length]; });
    await step(16); const h1 = await hp(); await step(19); await shot('nature-briar-patch');
    const tick = h1 - await hp(); await step(360); const standing = await N((sc, k) => k.thorns.length); await step(180);
    check('thorns feed the next, 80 stand past 5s, gone by 9.5s', !n1[0] && n1[1] > 40 && n1[2] === 80 && tick >= 4 && standing === 80 && await N((sc, k) => k.thorns.length) === 0, [n1, tick, standing, b0 - h1]);
    await begin('nature', 'nature-drive');
    const d = await N((sc, k) => { k.doCows('player'); k.doCows('player'); const [a, b, c, e] = k.cows; [a, b, c, e].forEach((w, i) => { w.x = 420 + i * 28; w.y = 450; }); k.stampede(a, 380, 450); a.vx = 340; a.vy = 0; return [a.stampedeUntil - sc.time.now, k.cows.length]; });
    await step(14); await shot('nature-drive-stampede'); const run = await N((sc, k) => k.cows.filter((c) => c.state === 'stampede').length);
    const d0 = await hp(); await N((sc, k) => { k.thorns = []; const c = k.cows.find((w) => w.state === 'stampede'); k.cows = [c]; c.x = sc.npc.x; c.y = sc.npc.y; }); await step(1); const tr = d0 - await hp();
    check('one poke starts others, 6s, 16 a trample', d[0] === 6000 && d[1] === 4 && run >= 2 && tr === 16, [d, run, tr]);
    await begin('nature', 'nature-pack');
    await N((sc, k) => { for (let i = 0; i < 4; i++) k.doWolf('player'); k.doCows('player'); const w = k.wolves[0]; w.hungryAt = sc.time.now; w.fedAt = sc.time.now; w.x = k.cows[0].x; w.y = k.cows[0].y; w.eaten = true; });
    const p0 = await N((sc, k) => [k.wolves.length, k.cows.length]); await step(66);
    const f0 = await N((sc, k) => { const w = k.wolves.find((v) => v.eaten); k.wolves = [w]; w.x = 570; w.y = 320; return Math.round(w.frenzyUntil - sc.time.now); });
    await step(20); const p1 = await hp(); await step(125); await shot('nature-pack-frenzy'); const bites = (p1 - await hp()) / 16;
    check('three wolves, one cow, four bites in 2s after a meal', p0.join() === '3,1' && f0 > 5500 && f0 <= 6000 && bites >= 3.8 && bites <= 4.2, [p0, f0, bites]);
  },
  async arcana() {
    const A = (fn, ...a) => kit('arcana', fn, ...a);
    await begin('arcana', 'arcana-friend');
    const fam = await A((sc, k) => { const f = k.familiars.fams.player; k.familiars.heal('player', 999); const h = sc.npc.hp; k.familiars.h.hurt('player', sc.npc, 10, 0, 0); const own = h - sc.npc.hp; const g = sc.npc.hp; k.hurt('player', sc.npc, 10, 0, 0); return [f.hp, own, g - sc.npc.hp]; });
    await A((sc, k) => { k.familiars.fams.player.x = 540; k.familiars.fams.player.y = 360; }); await step(25); await shot('arcana-friend-familiar');
    const fc = await A((sc, k) => { k.sides.player.cruxReadyAt = 0; k.doCrux('player', 600, 320); return k.shots[k.shots.length - 1].p.damage; });
    check('150 health, 14 for 10, its caster unchanged, Crux 10', fam.join() === '150,14,10' && fc === 10, [fam, fc]);
    await begin('arcana', 'arcana-polymath');
    const cr = await A((sc, k) => {
      const crux = () => { k.sides.player.cruxReadyAt = 0; k.doCrux('player', 600, 320); return k.shots[k.shots.length - 1].p.damage; };
      const plain = crux(); sc.player.triggerCooldown('arcana-spellbook'); const cd0 = sc.player.getCooldownRatio('arcana-spellbook');
      k.setSchool('player', 1); k.setSchool('player', 0); const lit = k.sides.player.charged; const hot = crux(); const cd = (sc.player.getCooldownRatio('arcana-spellbook') - cd0) * 8000;
      const after = crux(); k.setSchool('player', 1); const again = k.sides.player.charged; k.setSchool('player', 0); return [plain, lit, hot, after, again, Math.round(cd / 100) * 100]; });
    await step(130); await A((sc, k) => { k.setSchool('player', 2); }); await step(4); await shot('arcana-polymath-charge');
    check('10 plain, 28 charged and a second off, no charge twice in 2s', cr.join() === '10,true,28,10,false,1000' && await A((sc, k) => k.sides.player.charged), cr);
    await begin('arcana', 'arcana-wayfarer');
    await sc((sc) => { sc.player.triggerCooldown('arcana-spellbook'); sc.player.triggerCooldown('arcana-side'); });
    const w = await A((sc, k) => { const was = sc.player.getCooldownRatio('arcana-spellbook'); k.doTeleport('player'); return [was < 0.1, sc.player.getCooldownRatio('arcana-spellbook'), sc.player.getCooldownRatio('arcana-side'), k.realms.r.until - sc.time.now]; });
    await step(40); await shot('arcana-wayfarer-realm'); await step(960); const at16 = await A((sc, k) => k.realms.realmOf('player')); await step(170);
    check('spells ready on arrival, realm still up at 16s, gone at 18.7', w.join() === 'true,1,1,18000' && at16 === 'fire' && await A((sc, k) => k.realms.realmOf('player')) === null, [w, at16]);
  },
  async obsidian() {
    const O = (fn, ...a) => kit('obsidian', fn, ...a);
    await begin('obsidian', 'obsidian-falconer');
    await step(100);
    const f = await O((sc, k) => { const e = k.eagles[0]; const d0 = Math.hypot(e.x - sc.player.x, e.y - sc.player.y); sc.player.setPosition(420, 380); return Math.round(d0); }); await step(40);
    const fd = await O((sc, k) => { const e = k.eagles[0]; return Math.round(Math.hypot(e.x - sc.player.x, e.y - sc.player.y)); });
    const fed = [];
    for (let i = 0; i < 6; i++) { fed.push(await O((sc, k) => { const e = k.eagles[0]; const s = e.shards; k.doArrow('player', e.x, e.y); return s; })); await step(14); }
    await shot('obsidian-falconer-heel'); const dmg = await O((sc, k) => { k.setDraw('player', 1); k.doArrow('player', 0, 0); return k.shots[k.shots.length - 1].p.damage; });
    check('rides 110 out, follows, holds four, arrows 20', f >= 100 && f <= 120 && fd >= 100 && fd <= 120 && fed[5] === 4 && dmg === 20, [f, fd, fed, dmg]);
    await begin('obsidian', 'obsidian-longbow');
    const shoot = async (k0) => { const h = await hp(); await O((sc, k, k0) => { k.setDraw('player', k0); k.doArrow('player', 600, 320); }, k0); await step(4); const marked = async () => O((sc, k) => Math.max(0, Math.round((k.marks.player.get(sc.npc) ?? 0) - sc.time.now))); let m = 0; for (let i = 0; i < 30 && await hp() === h; i++) await step(1); m = await marked(); return [h - await hp(), m]; };
    const quick = await shoot(0); const full = await shoot(1); const l0 = await hp(); await step(20); await shot('obsidian-longbow-eye'); await step(60);
    check('5 quick and no eye, 38 full and the eye for 3s, eagle swoops', quick.join() === '5,0' && full[0] === 38 && full[1] >= 2900 && full[1] <= 3000 && l0 - await hp() >= 8, [quick, full, l0 - await hp()]);
    await begin('obsidian', 'obsidian-switchblade');
    const x = await O((sc, k) => { const e = k.eagles[0]; e.shards = 2; sc.npc.setPosition(e.x + 60, e.y + 40); const h = sc.npc.hp; k.doBecome('player'); return [h - sc.npc.hp, k.side('player').boostUntil - sc.time.now]; });
    await step(8); await shot('obsidian-switchblade-slash');
    const cd = await sc((sc) => [sc.player.focusCooldown('obsidian-become'), sc.player.focusCooldown('obsidian-molt')]);
    check('22 where you land, 4s boost', x.join() === '22,4000' && cd.join() === '0.6,1.4', [x, cd]);
  },
  async spore() {
    const S = (fn, ...a) => kit('spore', fn, ...a);
    await begin('spore', 'spore-minefield');
    const n = await S((sc, k) => { for (let i = 0; i < 8; i++) { sc.player.setPosition(200 + i * 60, 440); k.doMine('player'); } sc.player.setPosition(300, 200); return k.mines.length; }); await step(40);
    const m0 = await hp(); await S((sc, k) => { const m = k.mines[5]; sc.npc.setPosition(m.x, m.y); }); await step(3); await shot('spore-minefield-chain');
    check('six hide, one sets off the row, 32 from the two in reach', n === 6 && await S((sc, k) => k.mines.length) === 0 && m0 - await hp() === 32, [n, m0 - await hp()]);
    await begin('spore', 'spore-shellshock');
    await step(20); const real = await S((sc, k) => Math.round(k.realDrone('player').hp)); await S((sc, k) => { sc.npc.setPosition(900, 560); k.doShellGame('player'); }); await step(150);
    const s0 = await hp(); await S((sc, k) => { const d = k.drones.find((v) => v.decoy); sc.npc.setPosition(d.x + 24, d.y); }); await step(2); await shot('spore-shellshock-pop'); const s1 = s0 - await hp();
    await S((sc, k) => { sc.npc.setPosition(900, 560); const d = k.drones.find((v) => v.decoy); k.hitDrone(d, 5, sc.npc); }); const s2 = s0 - s1 - await hp();
    check('14 to whoever steps on one or shoots one, 35 health drone', s1 === 14 && s2 === 14 && real === 35, [s1, s2, real]);
    await begin('spore', 'spore-mycelium');
    await S((sc, k) => { const d = k.realDrone('player'); d.x = d.tx = 800; d.y = d.ty = 330; sc.player.hp = 3000; k.doDecompose('player'); });
    await step(3); const y0 = await hp(); await step(125); await shot('spore-mycelium-threads'); const y1 = y0 - await hp(); const heal = await sc((sc) => sc.player.hp - 3000);
    await sc((sc) => sc.npc.setPosition(600, 500)); await step(5); const y2 = await hp(); await step(63);
    check('16 in 2s across a thread, none off it, 7 a second healed', y1 === 16 && y2 - await hp() === 0 && heal >= 13 && heal <= 15, [y1, y2 - await hp(), heal]);
  },
  async void() {
    const V = (fn, ...a) => kit('void', fn, ...a);
    await begin('void', 'void-undertow');
    const u0 = await V((sc, k) => { const c = k.crystal('player'); sc.npc.setPosition(c.x + 380, c.y + 180); k.doRepulse('player'); return [Math.round(Math.hypot(sc.npc.x - c.x, sc.npc.y - c.y)), sc.npc.voidHollow]; }); await step(12); await shot('void-undertow-drag'); await step(20);
    const u1 = await V((sc, k) => { const c = k.crystal('player'); k.doSaw('player'); return [Math.round(Math.hypot(sc.npc.x - c.x, sc.npc.y - c.y)), k.side('player').saw.until - sc.time.now]; });
    check('dragged from 420 to 70, hollowed 15, saw 4s', u0.join() === '420,15' && u1[0] >= 65 && u1[0] <= 80 && u1[1] === 4000, [u0, u1]);
    await begin('void', 'void-leash');
    await V((sc, k) => { sc.npc.setPosition(440, 400); sc.player.setPosition(300, 400); k.aimPoint = () => ({ x: 700, y: 400 }); k.doSaw('player'); }); const l0 = await hp(); await step(45); await shot('void-leash-saw');
    const l = await V((sc, k) => [Math.round(k.side('player').saw.x - sc.player.x), k.side('player').saw.until - k.now]); const far = l0 - await hp();
    const sh = await V((sc, k) => { sc.npc.voidHollow = 0; k.doShard('player', 440, 400); k.shots[k.shots.length - 1].p.hitOverride(sc.npc); return sc.npc.voidHollow; });
    check('saw 170 out, cuts someone 140 away, 8s, shards hollow 4', l[0] >= 165 && l[0] <= 171 && l[1] > 7200 && far >= 8 && (sh === 4 || sh === 6), [l, far, sh]);
    await begin('void', 'void-procession');
    await V((sc, k) => { sc.npc.setPosition(900, 500); k.doKin('player'); window.__kin = new Map(); }); const spots = [];
    for (let i = 0; i < 13; i++) { await step(50); await V((sc, k) => k.kin.forEach((c) => window.__kin.set(c.id, c.kind))); if (i === 5) await shot('void-procession-march'); if (i === 1 || i === 3) spots.push(await V((sc, k) => k.kin[0].y)); }
    const kinds = await ev(() => [...window.__kin.values()]); const pace = (spots[1] - spots[0]) / 1.6;
    const col = await V((sc, k) => { const h = sc.npc.hp; k.hollowBy.set(sc.npc, 'player'); sc.npc.voidHollow = 100; k.collapse('player'); return h - sc.npc.hp; });
    check('fourteen, two Titans, walkers at 75, Collapse 115', kinds.length === 14 && kinds.filter((v) => v === 'titan').length === 2 && pace > 66 && pace <= 76 && col === 115, [kinds.length, pace, col]);
  },
});
