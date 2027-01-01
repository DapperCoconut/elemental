import { PreviewScript, PreviewCtx } from '../../../ui/AbilityPreview';
import { SND, SandAvatar, coin, drawSlab, drawWall, flameJet, laserSpinner, refugeBubble } from '../../../elements/kits/SandVisuals';
import {
  SandMagicFx, SellCoin, WareId, ankh, curseBullet, djinnEye, sandBomb, sandShield, sandTentacle, scarab, sellout, smuggleWheel, soulBar, tombFloor, wareIcon,
} from '../../../elements/kits/SandMagicVisuals';
import { Slab, SlabKind, Wall } from '../../../elements/kits/SandCourse';

/** Sand's showcases: the kit's own painters over a small staged course, and a caster who hops along it. */

const TAU = Math.PI * 2;

interface Actor { x: number; y: number; z: number; hop: number; dashes: number; max: number; gold: number; cling: number; aim: number; soul: boolean; wings: boolean; boots: boolean }
type Pen = Phaser.GameObjects.Graphics;

const slab = (x: number, y: number, z: number, o: Partial<Slab> = {}): Slab => ({
  x, y, r: 25, z, kind: 'stone' as SlabKind, loot: 'none', gold: 0, refuge: 0, refugeMax: 0, goal: false, check: false, leap: false, seed: (x * 0.13) % 1,
  x0: x, y0: y, dx: 0, dy: 0, phase: 0, stoodAt: 0, goneUntil: 0, bornAt: -1e9, ...o,
});
const wall = (x: number, y: number, ang: number, grip: number): Wall => ({ x, y, half: 34, ang, grip, top: grip + 56, to: 1, bornAt: -1e9, seed: 3 });

/** A caster, a dummy and two layers to paint on: `paint(ground, air, seconds, elapsed ms)` runs every frame. */
function stage(ctx: PreviewCtx, o: { start?: [number, number]; foe?: [number, number]; slabs?: Slab[]; walls?: Wall[]; temple?: boolean; mastered?: boolean; paint?: (g: Pen, a: Pen, t: number, ms: number) => void }): { me: Actor; fx: SandMagicFx; av: () => SandAvatar | null; foe: { x: number; y: number }; to: (at: number, x: number, y: number, z: number, hop?: number, ms?: number) => void } {
  const ground = ctx.adopt(ctx.scene.add.graphics().setDepth(2)), air = ctx.adopt(ctx.scene.add.graphics().setDepth(9));
  const fx = ctx.capture(() => new SandMagicFx(ctx.scene, ctx.tint).setSink(ctx.sink) as SandMagicFx);
  const [sx, sy] = o.start ?? [ctx.w * 0.25, ctx.cy], foe = { x: o.foe?.[0] ?? ctx.w * 0.8, y: o.foe?.[1] ?? ctx.cy };
  const me: Actor = { x: sx, y: sy, z: 0, hop: 0, dashes: o.mastered ? 2 : 1, max: o.mastered ? 2 : 1, gold: 0, cling: 0, aim: 0, soul: false, wings: false, boots: false };
  const rig = ctx.useAvatar(() => new SandAvatar(ctx.scene, ctx.tint)), av = (): SandAvatar | null => (rig instanceof SandAvatar ? rig : null);
  rig.setMastered(!!o.mastered);
  const dummy = ctx.adopt(ctx.scene.add.graphics().setDepth(4));
  dummy.fillStyle(0x2b2f3d, 1); dummy.fillCircle(foe.x, foe.y, 17); dummy.fillStyle(0x3c4254, 1); dummy.fillCircle(foe.x, foe.y, 13);
  dummy.fillStyle(0x8e97ad, 1); dummy.fillCircle(foe.x - 5, foe.y - 4, 3); dummy.fillCircle(foe.x + 5, foe.y - 4, 3);
  ctx.onFrame((_d, ms) => {
    const t = ms / 1000; ground.clear(); air.clear();
    for (const w of o.walls ?? []) drawWall(ground, ctx.tint, w, ms, { temple: o.temple, held: me.cling ? 0.4 : 0 });
    (o.slabs ?? []).forEach((s, i) => {
      drawSlab(ground, ctx.tint, s, ms, { first: i === 0 && !o.temple, temple: o.temple, lit: me.hop < 2 && Math.hypot(me.x - s.x, me.y - s.y) < 8 ? 1 : 0 });
      if (s.kind === 'spin') laserSpinner(ground, ctx.tint, s.x, s.y, s.r, t * 1.6, 1, t, 1);
      if (s.kind === 'flame') flameJet(ground, ctx.tint, s.x - s.r, s.y, s.x + s.r, s.y, 11, t % 2 > 1.1 ? 1 : 0, 1, t, 1, { seed: s.seed });
      if (s.refuge > 0) refugeBubble(air, ctx.tint, s.x, s.y - 4, s.r + 20, s.refuge / s.refugeMax, t, 0.9);
    });
    o.paint?.(ground, air, t, ms);
    ctx.moveCaster(me.x, me.y - me.hop, { facing: me.aim });
    const r = av();
    if (r) { r.setHeight(me.z, me.hop); r.setDashes(me.dashes, me.max); r.setBag(me.gold); r.setSoulShot(me.soul); r.setWings(me.wings); r.setBoots(me.boots); r.setCling(me.cling); }
  });
  const to = (at: number, x: number, y: number, z: number, hop = 30, len = 420): void => {
    ctx.at(at, () => {
      const x0 = me.x, y0 = me.y, z0 = me.z; let gone = 0; av()?.bounce(1);
      ctx.onFrame((d) => {
        if (gone >= len) return;
        gone = Math.min(len, gone + d); const k = gone / len;
        me.x = x0 + (x - x0) * k; me.y = y0 + (y - y0) * k; me.z = z0 + (z - z0) * k; me.hop = Math.sin(k * Math.PI) * hop;
        if (gone >= len) { me.hop = 0; av()?.bounce(-1); }
      });
    });
  };
  return { me, fx, av, foe, to };
}
/** A flat dash, with its streaks, spending one tail. */
function dash(ctx: PreviewCtx, s: ReturnType<typeof stage>, at: number, dx: number, dy: number, white = false): void {
  ctx.at(at, () => {
    const { me } = s, x = me.x, y = me.y; let gone = 0; me.dashes--;
    ctx.capture(() => s.fx.dash(x, y - me.hop, Math.atan2(dy, dx), white));
    ctx.onFrame((d) => { if (gone >= 170) return; gone = Math.min(170, gone + d); me.x = x + dx * (gone / 170); me.y = y + dy * (gone / 170); });
  });
}
function fire(ctx: PreviewCtx, s: ReturnType<typeof stage>, at: number, white = false): void {
  ctx.at(at, () => {
    s.me.soul = white; s.me.aim = Math.atan2(s.foe.y - s.me.y, s.foe.x - s.me.x); s.av()?.aim(700);
  });
  ctx.at(at + 260, () => {
    const a = s.av(), m = a?.muzzle() ?? { x: s.me.x + 20, y: s.me.y - s.me.hop }; a?.fireRecoil(); s.me.soul = false;
    ctx.capture(() => { s.fx.shot(m.x, m.y, s.foe.x, s.foe.y, white); s.fx.ping(s.foe.x, s.foe.y, white ? 34 : 22, white ? SND.soul : SND.sand); });
  });
}
const course = (ctx: PreviewCtx): Slab[] => [
  slab(ctx.w * 0.27, ctx.h * 0.74, 46), slab(ctx.w * 0.41, ctx.h * 0.5, 72, { loot: 'coins', gold: 4 }), slab(ctx.w * 0.56, ctx.h * 0.74, 98, { kind: 'sand' }), slab(ctx.w * 0.7, ctx.h * 0.42, 124, { loot: 'coins', gold: 6 }),
];
/** Lifts the gold off a slab as the caster lands on it. */
function loot(ctx: PreviewCtx, s: ReturnType<typeof stage>, at: number, q: Slab): void {
  ctx.at(at, () => { s.me.gold += q.gold; q.loot = 'none'; ctx.capture(() => s.fx.riches(q.x, q.y - 8, 8)); });
}

// ── Click ──

export const striker: PreviewScript = {
  duration: 5600, scale: 0.9, caption: '30 from the floor, 40 from your course, 45 in the air',
  run(ctx) {
    const p = slab(ctx.w * 0.4, ctx.h * 0.62, 60), s = stage(ctx, { slabs: [p], start: [ctx.w * 0.22, ctx.h * 0.7] });
    fire(ctx, s, 300); s.to(1500, p.x, p.y, 60); fire(ctx, s, 2300); s.to(3900, p.x, p.y, 60, 44, 800); fire(ctx, s, 3980);
  },
};
export const strikerUpgraded: PreviewScript = {
  duration: 4200, scale: 0.9, caption: 'Right click spends 15 soul sand on a white shot of double damage',
  run(ctx) {
    let soul = 50; const s = stage(ctx, { paint: (g, _a, t) => soulBar(g, ctx.tint, ctx.w / 2 - 80, 12, 160, 10, soul, 120, t, 0, []) });
    fire(ctx, s, 200);
    ctx.at(1500, () => { soul = 35; s.me.soul = true; s.av()?.aim(1400); ctx.capture(() => s.fx.puff(s.me.x + 20, s.me.y, 16, 16, 380, SND.soul)); });
    fire(ctx, s, 2300, true);
  },
};

// ── E ──

export const adventure: PreviewScript = {
  duration: 6800, scale: 0.9, caption: 'A course rises around the enemy; landing on gold puts it in the bag',
  run(ctx) {
    const q = course(ctx), s = stage(ctx, { slabs: q, foe: [ctx.w * 0.52, ctx.h * 0.3], start: [ctx.w * 0.12, ctx.h * 0.72] });
    q.forEach((p, i) => { p.bornAt = 300 + i * 90; ctx.at(300 + i * 90, () => ctx.capture(() => s.fx.puff(p.x, p.y + 14, 12, p.r, 420))); });
    q.forEach((p, i) => { const at = 1300 + i * 900; s.to(at, p.x, p.y, p.z); if (p.gold) loot(ctx, s, at + 420, p); });
    fire(ctx, s, 4800);
  },
};
export const adventureUpgraded: PreviewScript = {
  duration: 5000, scale: 0.9, caption: 'A bubble heals you and takes the hits until it shatters',
  run(ctx) {
    const p = slab(ctx.w * 0.4, ctx.h * 0.6, 60, { refuge: 40, refugeMax: 40 }), s = stage(ctx, { slabs: [p], start: [ctx.w * 0.2, ctx.h * 0.7] });
    s.to(300, p.x, p.y, 60);
    for (let i = 0; i < 4; i++) ctx.at(1300 + i * 650, () => { p.refuge -= 10; ctx.capture(() => { s.fx.ping(p.x + 30, p.y - 10, 26, SND.rune); if (p.refuge <= 0) s.fx.shatter(p.x, p.y, p.r + 20, SND.rune); }); });
  },
};

// ── R ──

function sell(favor: boolean): PreviewScript {
  return {
    duration: 4200, scale: 0.9, caption: favor ? 'Every piece sold is also half a percent of a random stat' : 'The djinn buys your gold: 3 soul sand for each piece',
    run(ctx) {
      const coins: SellCoin[] = Array.from({ length: 18 }, (_, i) => ({ a: (i / 18) * TAU, d: 50 + (i % 4) * 10, spin: i, delay: i / 18 })); let soul = 20;
      const s = stage(ctx, { start: [ctx.w * 0.45, ctx.cy + 8], paint: (g, a, t, ms) => {
        const k = (ms - 700) / 1500; if (k > 0 && k < 1) { sellout(a, ctx.tint, s.me.x, s.me.y, coins, k, t); soul = 20 + 80 * Math.min(1, Math.max(0, (k - 0.3) / 0.5)); }
        soulBar(g, ctx.tint, ctx.w / 2 - 80, 10, 160, 10, soul, 120, t, k > 0.3 && k < 0.9 ? 0.6 : 0, []);
      } });
      s.me.gold = 40; ctx.at(700, () => { s.me.gold = 0; s.av()?.play('raise', undefined, 1100); });
      if (favor) ['⚔️', '💨', '🔫', '🛡️', '💰'].forEach((e, i) => ctx.at(1600 + i * 180, () => { const q = ctx.adopt(ctx.scene.add.text(s.me.x + (i - 2) * 42, s.me.y - 58, e, { fontSize: '18px' }).setOrigin(0.5).setDepth(12)); ctx.scene.tweens.add({ targets: q, y: q.y - 14, alpha: 0, delay: 900, duration: 500 }); }));
    },
  };
}
export const selloutShow = sell(false);
export const selloutUpgraded = sell(true);

// ── F ──

function wheel(ids: WareId[], costs: number[], run: (ctx: PreviewCtx, s: ReturnType<typeof stage>, air: ((a: Pen, t: number, ms: number) => void)[]) => void, caption: string, duration: number): PreviewScript {
  return {
    duration, scale: 0.72, caption,
    run(ctx) {
      const air: ((a: Pen, t: number, ms: number) => void)[] = [];
      const s = stage(ctx, { start: [ctx.w * 0.3, ctx.cy], foe: [ctx.w * 0.62, ctx.cy], paint: (_g, a, t, ms) => {
        const k = Math.min(1, ms / 150, Math.max(0, (1300 - ms) / 150)); if (k > 0) smuggleWheel(a, ctx.tint, s.me.x, s.me.y, ids.map((id, i) => ({ id, cost: costs[i], afford: true })), Math.floor(ms / 320) % ids.length, k, t);
        for (const f of air) f(a, t, ms);
      } });
      run(ctx, s, air);
    },
  };
}
export const smuggle = wheel(['bomb', 'whip', 'tomb', 'shield'], [25, 20, 35, 30], (ctx, s, air) => {
  let bomb = -1, shield = false, tomb = -1;
  air.push((a, t, ms) => {
    if (bomb > 0 && ms - bomb < 260) { const k = (ms - bomb) / 260; sandBomb(a, ctx.tint, s.me.x + (s.foe.x - s.me.x) * k * 0.8, s.me.y - Math.sin(k * Math.PI) * 40, 12, t, 1); }
    if (shield) sandShield(a, ctx.tint, s.me.x, s.me.y - s.me.hop, 1, t, 1);
    if (tomb > 0 && ms - tomb < 2000) tombFloor(a, ctx.tint, s.foe.x, s.foe.y, 74, t, 0.7);
  });
  ctx.at(1400, () => { bomb = 1400; s.av()?.play('punch', 0); });
  ctx.at(1660, () => ctx.capture(() => s.fx.blast(s.me.x + (s.foe.x - s.me.x) * 0.8, s.me.y, 90)));
  s.to(1670, ctx.w * 0.3, ctx.cy, 0, 60, 800);
  ctx.at(2900, () => { s.av()?.play('sweep', 0); ctx.capture(() => s.fx.whip(s.me.x, s.me.y, 0, 235, 0.78)); });
  ctx.at(3800, () => { tomb = 3800; });
  for (let i = 0; i < 6; i++) ctx.at(4100 + i * 260, () => ctx.capture(() => s.fx.tombSpike(s.foe.x + Math.cos(i * 2.2) * 34, s.foe.y + Math.sin(i * 2.2) * 24, 42)));
  ctx.at(6000, () => { shield = true; ctx.capture(() => s.fx.puff(s.me.x, s.me.y, 24, 34, 480, SND.sand)); });
}, 'A bomb that throws you up, a whip, a tomb of sand blasts, and a 50 health shield', 7200);
export const smuggleUpgraded = wheel(['bomb', 'whip', 'tomb', 'shield', 'boots', 'ankh'], [25, 20, 35, 30, 15, 55], (ctx, s, air) => {
  const at = 1500; ctx.at(at, () => { s.me.boots = true; });
  const spot = (t: number, i: number): { x: number; y: number } => ({ x: s.me.x + Math.cos(t * 1.5 + i * Math.PI) * 62, y: s.me.y - s.me.hop + Math.sin(t * 1.5 + i * Math.PI) * 53 });
  air.push((a, t, ms) => {
    if (ms < at) return;
    for (let i = 0; i < 2; i++) { const p = spot(t, i); ankh(a, ctx.tint, p.x, p.y, 15, Math.sin(t * 2 + i) * 0.16, t, 1, (ms % 1600) / 1600); }
    wareIcon(a, ctx.tint, 'boots', s.me.x, s.me.y - 46 - s.me.hop, t, 1, 0.9);
  });
  for (let k = 0; k < 3; k++) for (let i = 0; i < 2; i++) ctx.at(2200 + k * 1100 + i * 300, () => { const p = spot((2200 + k * 1100 + i * 300) / 1000, i); ctx.capture(() => s.fx.zap(p.x, p.y, s.foe.x, s.foe.y)); });
  s.to(3000, ctx.w * 0.3, ctx.cy, 0, 46, 700);
}, 'Winged Boots for your next fall, and Assault Ankhs that stay for good', 5600);

// ── Q ──

function swarm(cursed: boolean): PreviewScript {
  return {
    duration: cursed ? 6200 : 4400, scale: 0.85, caption: cursed ? 'A cursed enemy is shot by the eye every time you jump' : 'Twelve scarabs of 5 each, up to two and a half times that from high up',
    run(ctx) {
      const p = slab(ctx.w * 0.24, ctx.h * 0.6, 200), bugs = Array.from({ length: 12 }, (_, i) => ({ at: 700 + i * 55, dir: (i % 2 ? 1 : -1) * (0.7 + (i * 0.37) % 1.8), sway: (i % 2 ? 1 : -1) * 34, seed: i * 7, ox: Math.cos(i * 2.4) * 34, oy: Math.sin(i * 2.4) * 30, done: false }));
      const shots: { x: number; y: number; at: number }[] = [];
      const s = stage(ctx, { slabs: [p], start: [p.x, p.y], foe: [ctx.w * 0.74, ctx.cy], paint: (_g, a, t, ms) => {
        for (const b of bugs) {
          const k = (ms - b.at) / 560; if (k < 0 || b.done) continue;
          const e = Math.min(1, k) ** 1.5, tx = s.foe.x + b.ox, ty = s.foe.y + b.oy, at = (q: number): { x: number; y: number } => ({ x: (1 - q) ** 2 * p.x + 2 * q * (1 - q) * (p.x + Math.cos(b.dir) * 150) + q * q * tx, y: (1 - q) ** 2 * p.y + 2 * q * (1 - q) * (p.y + Math.sin(b.dir) * 110) + q * q * ty }), n = at(e), m = at(Math.max(0, e - 0.04));
          if (k >= 1) { b.done = true; ctx.capture(() => { s.fx.scry(tx, ty, 58, 1); s.fx.tentacleFade(p.x, p.y, tx, ty, b.sway, b.seed); }); continue; }
          sandTentacle(a, ctx.tint, p.x, p.y, n.x, n.y, b.sway * Math.sin(k * Math.PI), 6, t, 0, b.seed); scarab(a, ctx.tint, n.x, n.y, Math.atan2(n.y - m.y, n.x - m.x), 1.25, t, 1);
        }
        if (!cursed || ms < 2000) return;
        const ex = s.foe.x + Math.cos(t * 0.9) * 54, ey = s.foe.y - 30 + Math.sin(t * 1.5) * 14; djinnEye(a, ctx.tint, ex, ey, 19, 0.9, Math.atan2(s.foe.y - ey, s.foe.x - ex), t, 0.95);
        for (const q of shots) { const k = (ms - q.at) / 380; if (k > 0 && k < 1) curseBullet(a, ctx.tint, ex + (s.foe.x - ex) * k, ey + (s.foe.y - ey) * k + Math.sin(k * Math.PI) * q.y, Math.atan2(s.foe.y - ey, s.foe.x - ex), t, 1); }
      } });
      ctx.at(700, () => s.av()?.play('raise', 0, 1000));
      if (cursed) for (const at of [2700, 4300]) { s.to(at, p.x, p.y, 200, 44, 800); for (let i = 0; i < 3; i++) shots.push({ x: 0, y: (i - 1) * 26, at: at + 60 + i * 80 }); }
    },
  };
}
export const scry = swarm(false);
export const scryUpgraded = swarm(true);

// ── Passives ──

export const scarfPassive: PreviewScript = {
  duration: 4600, scale: 0.9, caption: 'Space jumps; Space again in the air dashes, and the scarf goes grey until you land',
  run(ctx) {
    const a = slab(ctx.w * 0.22, ctx.h * 0.68, 46), b = slab(ctx.w * 0.66, ctx.h * 0.5, 60), s = stage(ctx, { slabs: [a, b], start: [a.x, a.y], foe: [ctx.w * 0.9, ctx.h * 0.3] });
    s.to(500, a.x + 70, a.y - 14, 90, 40, 330); dash(ctx, s, 840, b.x - a.x - 110, b.y - a.y + 14); s.to(1030, b.x, b.y, 60, 12, 260);
    ctx.at(1300, () => { s.me.dashes = 1; }); s.to(2500, b.x - 90, a.y - 20, 60, 40, 380); dash(ctx, s, 2890, a.x - b.x + 110, 14); s.to(3080, a.x, a.y, 46, 12, 240); ctx.at(3330, () => { s.me.dashes = 1; });
  },
};
export const wallPassive: PreviewScript = {
  duration: 4600, scale: 0.9, caption: 'Touch a wall in the air and you hang from it: jump off before you slip',
  run(ctx) {
    const a = slab(ctx.w * 0.2, ctx.h * 0.68, 46), b = slab(ctx.w * 0.74, ctx.h * 0.5, 110, { loot: 'coins', gold: 6 }), w = wall(ctx.w * 0.47, ctx.h * 0.56, 0.1, 80);
    const s = stage(ctx, { slabs: [a, b], walls: [w], start: [a.x, a.y], foe: [ctx.w * 0.9, ctx.h * 0.82] });
    s.to(500, w.x - 22, w.y, 80, 26, 420); ctx.at(930, () => { s.me.cling = 1; s.me.hop = 14; s.me.dashes = 1; }); ctx.at(2100, () => { s.me.cling = 0; }); s.to(2110, b.x, b.y, 110, 44, 560); loot(ctx, s, 2680, b);
  },
};

// ── Mastery ──

export const soulScarf: PreviewScript = {
  duration: 3800, scale: 0.9, caption: 'A white scarf with two tails: two dashes before you must touch down',
  run(ctx) {
    const a = slab(ctx.w * 0.16, ctx.h * 0.68, 46, { leap: true }), b = slab(ctx.w * 0.82, ctx.h * 0.5, 60), s = stage(ctx, { slabs: [a, b], mastered: true, start: [a.x, a.y], foe: [ctx.w * 0.5, ctx.h * 0.22] }), gap = (b.x - a.x - 100) / 2;
    s.to(600, a.x + 60, a.y - 10, 90, 40, 320); dash(ctx, s, 930, gap, -4, true); dash(ctx, s, 1160, gap, -10, true); s.to(1350, b.x, b.y, 60, 14, 260); ctx.at(1620, () => { s.me.dashes = 2; });
  },
};
export const gauntlet: PreviewScript = {
  duration: 7600, scale: 0.72, caption: 'Spinners, flames and crumbling blocks, then a god\'s favour: 100 gold and phoenix wings',
  run(ctx) {
    const x = (k: number): number => ctx.w * k, y = (k: number): number => ctx.h * k;
    const q = [slab(x(0.1), y(0.75), 46), slab(x(0.25), y(0.45), 72, { kind: 'spin', r: 28 }), slab(x(0.4), y(0.75), 98, { kind: 'flame', r: 28 }), slab(x(0.55), y(0.45), 124, { kind: 'sand' }), slab(x(0.78), y(0.6), 150, { goal: true, r: 34 })];
    const s = stage(ctx, { slabs: q, temple: true, mastered: true, start: [q[0].x, q[0].y], foe: [x(0.92), y(0.25)], paint: (_g, a, t) => { if (s.me.wings) for (let i = 0; i < 6; i++) coin(a, ctx.tint, s.me.x + Math.cos(t + i) * 46, s.me.y + Math.sin(t + i) * 34, 5, t * 3 + i, 0.9); } });
    q.slice(1).forEach((p, i) => s.to(600 + i * 950, p.x, p.y, p.z, 36, 460));
    ctx.at(3960, () => { s.me.wings = true; s.me.gold = 100; ctx.capture(() => { s.fx.riches(s.me.x, s.me.y, 30); s.fx.fireLanding(s.me.x, s.me.y, 100); }); });
    s.to(5400, q[4].x, q[4].y, 150, 64, 900); ctx.at(6310, () => ctx.capture(() => s.fx.fireLanding(s.me.x, s.me.y, 90)));
  },
};
