// Focus checks for one set of elements; run through .verify-focuses.mjs, which passes the helpers in.
export default ({ start, step, sc, kit, shot, hp, cast, begin, check, hits, still, ev, sleep }) => ({
  async joviality() {
    const K = (fn, ...a) => kit('joviality', fn, ...a);
    await begin('joviality', 'joviality-naughty');
    const h0 = await hp();
    const reds = []; for (let i = 0; i < 7; i++) { reds.push(await K((sc, k) => { const r = k.side('player').nextRed; k.doOrnament('player', 600, 320); return r; })); await step(6); }
    await shot('joviality-naughty-throws'); await step(40);
    const lost = h0 - await hp(); const sent = reds.filter(Boolean).length; const green = reds.length - sent;
    check('red, red, green; nine a red, seven back a green', reds.slice(1).join() === 'true,true,false,true,true,false' && lost >= 9 * sent - 7 * green && lost <= 9 * sent, [reds, lost]);
    check('one wish, 1s Pacify', await K((sc, k) => { for (const w of ['fire', 'ice']) { k.side('player').pendingWish = w; k.doWishlist('player'); } k.doPacify('player'); return [k.side('player').wishes.length, k.side('player').pacifyUntil - sc.time.now].join(); }) === '1,1000');
    await begin('joviality', 'joviality-santa');
    const w = await K((sc, k) => { const s = k.side('player'); for (const id of ['fire', 'ice']) { s.pendingWish = id; k.doWishlist('player'); } const start = s.wishes.map((q) => q.left); s.wishes[0].left = 0.1; s.wishes[1].left = 12; return start; });
    await step(30); await shot('joviality-santa-wish');
    const w2 = await K((sc, k) => [k.side('player').wishes.length, k.side('player').wishes[0].left, k.boonsOf(sc.player).units.might]);
    check('16s, and one hurries the next by 5', w.join() === '16,16' && w2[0] === 1 && w2[1] > 6.3 && w2[1] < 6.7 && w2[2] === 3, [w, w2]);
    const back = await K((sc, k) => { const q = k.side('player').wishes[0]; q.left = 5; sc.player.hp -= 20; k.tickWishes('player', 0); return q.left; });
    check('20 damage costs 4.8s', Math.abs(back - 9.8) < 0.01, back);
    await begin('joviality', 'joviality-prankster');
    const p0 = await hp(); await K((sc, k) => { k.doGift('player', 600, 320); k.side('player').gifts[0].kind = 'haste'; }); await step(4); const p1 = await hp(); await shot('joviality-prankster-bang');
    await K((sc, k) => k.toss('player', 'shield')); await step(40); const p2 = await hp();
    const pac = await K((sc, k) => { sc.npc.shieldCharges = 0; k.doPacify('player'); return k.side('player').pacifyUntil - sc.time.now; });
    await sc((sc) => { sc.player.takeDamage(10, { source: sc.npc }); }); await step(40);
    check('gifts bang for 18, thrown ones and a Shield too, 2.2s spin', p0 - p1 === 18 && p1 - p2 === 18 && p2 - await hp() >= 15 && pac === 2200, [p0 - p1, p1 - p2, p2 - await hp(), pac]);
    await start('metal', 'joviality', null, 'joviality-prankster', 4); await step(150);
    check('the bot drops one at your feet', await K((sc, k) => k.side('npc').given.length + k.side('npc').gifts.length) >= 1);
  },
  async leather() {
    const K = (fn, ...a) => kit('leather', fn, ...a);
    const lash = async (aim) => { const a = await hp(); await K((sc, k, aim) => { k.side('player').whipHits.clear(); k.doWhip('player', aim, 320); }, aim); await step(30); return a - await hp(); };
    await begin('leather', 'leather-bullwhip');
    await sc((sc) => sc.npc.setPosition(520, 320)); const far = await lash(520);
    await K((sc, k) => { k.side('player').whipHits.clear(); k.doWhip('player', 520, 320); }); await step(8); await shot('leather-bullwhip-lash'); await step(24);
    await sc((sc) => sc.npc.setPosition(385, 320)); const near = await lash(700);
    check('cracks at 220 for 36, 6 with the rest of it', far === 36 && near === 6, [far, near]);
    await begin('leather', 'leather-gunslinger');
    const vol = async () => { const a = await hp(); await K((sc, k) => k.doBarrel('player', 500, 320)); await step(142); return a - await hp(); };
    const load = () => K((sc, k) => { const s = k.side('player'); if (!s.reload) return false; s.reload.start = sc.time.now - 1100 * 0.53; k.tryQuickReload('player'); return s.heat; });
    const v = [await vol(), await load(), await vol(), await load(), await vol(), await load()];
    await K((sc, k) => k.doBarrel('player', 500, 320)); await step(70); await shot('leather-gunslinger-volley'); await step(72);
    const miss = await K((sc, k) => { k.tryQuickReload('player'); return k.side('player').heat; });
    check('eight rounds at 7, 9, 11, unbranded; a miss resets', v.join() === '56,1,72,2,88,2' && miss === 0, [v, miss]);
    await begin('leather', 'leather-wrangler');
    await sc((sc) => sc.npc.setPosition(790, 320)); await K((sc, k) => k.doLasso('player', 790, 320)); await step(65);
    const l = await K((sc, k) => { const q = k.side('player').lasso; if (!q) return null; return [k.isBranded(sc.npc)]; }); await shot('leather-wrangler-rope');
    const tight = []; for (let i = 0; i < 38; i++) { await sc((sc, d) => { sc.npc.x += d; }, i % 2 ? 10 : -10); await step(1); } tight.push(await K((sc, k) => k.side('player').lasso?.tight));
    await K((sc, k) => k.yank('player')); await step(20);
    const br = await K((sc, k) => [k.isBranded(sc.npc), Math.round(Math.hypot(sc.npc.x - sc.player.x, sc.npc.y - sc.player.y))]); await shot('leather-wrangler-haul');
    check('catches at 490, 380px only half loosens it, the haul brands', !!l && !l[0] && tight[0] > 0.4 && tight[0] < 0.6 && br[0] && br[1] < 70, [l, tight, br]);
  },
  async romance() {
    const K = (fn, ...a) => kit('romance', fn, ...a);
    const bite = async (dy = 0) => { const a = await hp(); await K((sc, k, dy) => { k.side('player').bites.push({ x: 520, y: 320 + dy, vx: 640, vy: 0, traveled: 0, seed: 1 }); }, dy); await step(14); return a - await hp(); };
    await begin('romance', 'romance-cupid');
    const c = [await bite(), await bite(), await bite()]; await shot('romance-cupid-third'); c.push(await bite(), await bite(), await bite(28), await bite());
    check('22, 22, 42, and a graze resets it', c.slice(0, 5).join() === '22,22,42,22,22' && c[5] <= 3 && c[6] === 22, c);
    await begin('romance', 'romance-chocolatier');
    await K((sc, k) => k.doChocolates('player', 600, 320)); await step(12); await shot('romance-chocolatier-box');
    const n = await K((sc, k) => k.side('player').chocs.length); await step(60); await shot('romance-chocolatier-floor');
    // Stand them in a puddle past the goo's own 3 seconds, then out of it.
    await K((sc, k) => { const p = k.side('player').puddles[5]; sc.npc.setPosition(p.x, p.y); }); await step(230);
    const g0 = await hp(); const inside = await K((sc, k) => k.victims.get(sc.npc)?.goo.length ?? 0); await step(60); const g1 = await hp();
    await sc((sc) => sc.npc.setPosition(800, 520)); await step(40);
    const out = await K((sc, k) => k.victims.get(sc.npc)?.goo.length ?? 0);
    check('eleven in the box; goo holds while they stand in it', n === 11 && inside >= 1 && g1 < g0 && out === 0, [n, inside, g0 - g1, out]);
    await begin('romance', 'romance-heartbreaker');
    await sc((sc) => { sc.npc.hp = 3500; sc.npc.setPosition(400, 320); });
    const at70 = await K((sc, k) => k.canMakeout('player')); await K((sc, k) => k.doMakeout('player', 400, 320)); await step(30);
    const grabbed = await K((sc, k) => k.side('player').grab?.kind); await shot('romance-heartbreaker-grab'); await step(110);
    const after = await hp();
    await sc((sc) => { sc.npc.hp = 1000; sc.npc.setPosition(sc.player.x + 70, 320); }); await K((sc, k) => k.doMakeout('player', 900, 320)); await step(110);
    check('grabs at 70%, swoons at 20%', at70 && grabbed === 'makeout' && after < 3500 && after > 3000 && await hp() <= 0, [at70, grabbed, after, await hp()]);
  },
  async stone() {
    const K = (fn, ...a) => kit('stone', fn, ...a);
    const floor = () => K((sc, k) => k.frame().bottom);
    await begin('stone', 'stone-skipping');
    const fl = await floor();
    // Dropped straight from the same height, on the way down and after one and two skips.
    const drop = async (skips) => { const a = await hp(); await K((sc, k, fl, skips) => { sc.npc.setPosition(600, fl - 60); const r = k.makeRock('lob', 600, fl - 260, 0, 0, 11); r.skips = skips; k.side('player').rocks.push(r); }, fl, skips); await step(40); return a - await hp(); };
    const d = [await drop(0), await drop(1), await drop(2)];
    await sc((sc) => sc.npc.setPosition(800, 120)); await K((sc, k, fl) => { const r = k.makeRock('lob', 420, fl - 200, 160, 0, 11); k.side('player').rocks.push(r); }, fl);
    const seen = new Set(); for (let i = 0; i < 40; i++) { await step(4); if (i === 12) await shot('stone-skipping-skip'); seen.add(await K((sc, k) => k.side('player').rocks.filter((r) => r.kind === 'lob').map((r) => r.skips)[0] ?? 'gone')); }
    check('skips twice then breaks, 5 more a skip', [...seen].join() === '0,1,2,gone' && d[1] - d[0] === 5 && d[2] - d[1] === 5, [[...seen], d]);
    await begin('stone', 'stone-monolith');
    await sc((sc) => sc.npc.setPosition(300, 520)); const m0 = await hp();
    await K((sc, k) => k.statueImpact('player', 300, 520, null, false, 1)); const m1 = await hp(); await K((sc, k) => { k.side('player').rocks = []; }); await step(40); await shot('stone-monolith-second'); const m2 = await hp();
    const slabs = await K((sc, k) => { for (let i = 0; i < 3; i++) k.raiseSlab('player', 400 + i * 120, 300, 500 + i * 120, 330); return k.side('player').slabs.length; });
    check('52, then 31 half a second later; one slab', m0 - m1 === 52 && m1 - m2 === 31 && slabs === 1, [m0 - m1, m1 - m2, slabs]);
    await begin('stone', 'stone-landslide');
    await sc((sc) => sc.npc.setPosition(600, 480)); await K((sc, k) => k.raiseSlab('player', 500, 200, 700, 260)); const s0 = await hp();
    await step(340); await shot('stone-landslide-up'); const before = await K((sc, k) => !!k.side('player').slabs[0]?.falling); await step(80);
    const s1 = await hp(); const gone = await K((sc, k) => k.side('player').slabs.length);
    await K((sc, k) => { k.raiseSlab('player', 500, 200, 700, 260); const q = k.side('player').slabs[0]; q.hp = 0; k.spendSlab('player', q); }); await step(14); await shot('stone-landslide-fall'); await step(50);
    check('falls after 6s, or when broken, for 38', !before && s0 - s1 === 38 && gone === 0 && s1 - await hp() === 38, [before, s0 - s1, gone, s1 - await hp()]);
    await start('metal', 'stone', null, 'stone-landslide', 4); await K((sc, k) => { sc.player.setPosition(300, 480); k.side('npc').slabs = []; sc.npc.resetCooldown('stone-form'); }); await step(120);
    const over = await K((sc, k) => { const q = k.side('npc').slabs[0]; return q && [Math.abs(q.x + q.w / 2 - sc.player.x) < 60, q.y < sc.player.y - 60]; }); check('the bot raises one over your head', over?.join() === 'true,true', over);
  },
  async friction() {
    const K = (fn, ...a) => kit('friction', fn, ...a);
    const ring = (x, y) => K((sc, k, x, y) => { k.enclose('player', Array.from({ length: 12 }, (_, i) => ({ x: x + Math.cos(i / 12 * 6.283) * 70, y: y + Math.sin(i / 12 * 6.283) * 70 }))); }, x, y);
    await begin('friction', 'friction-hotlap');
    const h = [await hp()]; await ring(600, 320); h.push(await hp()); for (let i = 0; i < 3; i++) { await ring(200, 150); h.push(await hp()); await step(3); }
    await step(4); await shot('friction-hotlap-chain');
    const ls = h.slice(1).map((q, i) => h[i] - q); await step(300); const burning = await K((sc, k) => k.side('player').zones.length); await step(230); const cold = await K((sc, k) => k.side('player').zones.length);
    check('32, then 16 and 16 from loops elsewhere, no more; 8s of fire', ls.join() === '32,16,16,0' && burning > 0 && cold === 0, [ls, burning, cold]);
    await begin('friction', 'friction-topspeed');
    const t = await K((sc, k) => { const s = k.side('player'); s.momentum = 1; const m = k.speedMult('player'); return [Math.round(m * 100)]; });
    const f0 = await hp(); await K((sc, k) => { sc.npc.setPosition(380, 320); k.side('player').momentum = 1; k.startSlide('player', 600, 320, false); }); await step(5); await shot('friction-topspeed-slide'); const f1 = await hp(); await step(20);
    await K((sc, k) => { k.side('player').momentum = 1; k.side('player').lastHp = sc.player.hp; sc.player.hp -= 10; k.tickMomentum('player', 0); }); const mom = await K((sc, k) => k.side('player').momentum);
    check('1.8x, slides for 18, a hit costs half', t[0] === 180 && f0 - f1 >= 18 && f0 - f1 <= 20 && mom === 0.5, [t, f0 - f1, mom]);
    await begin('friction', 'friction-showstopper');
    const n0 = await K((sc, k) => k.side('player').dance.n);
    await K((sc, k) => k.doDance('player', 480, 320)); await step(20); await K((sc, k) => k.doDance('player', 480, 320)); const flip = await K((sc, k) => !!k.side('player').jump?.flip); await step(45);
    const b = await K((sc, k) => { k.side('player').sparks = []; sc.npc.setPosition(sc.player.x, sc.player.y); const a = sc.npc.hp; k.doDance('player', 600, 320); k.side('player').jump = null; return [k.side('player').sparks.length, k.side('player').dance.n, a]; }); await step(3); const dealt = b[2] - await hp(); await step(5); await shot('friction-showstopper-barrage');
    check('three charges; the third throws 64, 12 a body at most', n0 === 3 && flip && b[0] === 64 && b[1] === 0 && dealt === 60, [n0, flip, b, dealt]);
  },
});
