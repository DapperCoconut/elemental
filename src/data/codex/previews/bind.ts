import Phaser from 'phaser';
import { PreviewScript, PreviewCtx } from '../../../ui/AbilityPreview';
import { BND, BindAvatar, BindFx, chainDagger, chainShard, lostSoul, revenant, shackle } from '../../../elements/kits/BindVisuals';
import { drawBond, drawClaw, drawCorpse, drawCorpseSlam, drawFlogSwing, drawSoulBar } from '../../../elements/kits/BindRiteVisuals';

/**
 * Bind's showcases: everything is painted each frame by the painters `BindKit.draw` calls, from a script of where things
 * are at `ms`. `BindFx` covers the bursts and carries its own sink.
 */
type G = Phaser.GameObjects.Graphics;
interface Stage { fx: BindFx; av: BindAvatar; paint(fn: (g: G, ms: number, t: number) => void): void }

function stage(ctx: PreviewCtx): Stage {
  const fx = ctx.capture(() => new BindFx(ctx.scene, ctx.tint).setSink(ctx.sink)), av = ctx.useAvatar(() => new BindAvatar(ctx.scene, ctx.tint)) as BindAvatar;
  const g = ctx.adopt(ctx.scene.add.graphics().setDepth(8)), jobs: ((g: G, ms: number, t: number) => void)[] = [];
  av.setFacing(ctx.aim);
  ctx.onFrame((_d, ms) => { g.clear(); for (const j of jobs) j(g, ms, ms / 1000); });
  return { fx, av, paint: (fn) => { jobs.push(fn); } };
}
const soul = (g: G, ctx: PreviewCtx, x: number, y: number, t: number, hp: number, bound = false): void => {
  lostSoul(g, ctx.tint, x, y, 1, { t, seed: 5, ang: 0, bound, essence: 0.4 + hp * 0.6 });
  drawSoulBar(g, ctx.tint, x, y - 23, hp, bound, 0);
};
const lerp = Phaser.Math.Linear, unit = (v: number): number => Phaser.Math.Clamp(v, 0, 1);
/** A body that is moved by the script, for when the enemy has to go somewhere. */
const foe = (g: G, x: number, y: number): void => {
  g.fillStyle(0x2b2f3d, 1); g.fillCircle(x, y, 17); g.fillStyle(0x3c4254, 1); g.fillCircle(x, y, 13);
  g.fillStyle(0x8e97ad, 0.9); g.fillCircle(x - 5, y - 4, 3.2); g.fillCircle(x + 5, y - 4, 3.2);
};

export const daggers: PreviewScript = {
  duration: 3200, caption: 'Daggers fly on a chain. Right click bursts them',
  run(ctx) {
    ctx.addDummy();
    const s = stage(ctx), x = (ms: number, at: number): number => ctx.cx + 18 + (ms - at) * 0.4;
    for (const at of [300, 1000]) ctx.at(at, () => s.av.play('punch', 0, 160));
    ctx.at(1230, () => s.fx.daggerBurst(x(1230, 1000), ctx.cy, 0));
    ctx.at(300 + (ctx.tx - ctx.cx - 30) / 0.4, () => s.fx.daggerHit(ctx.tx, ctx.ty, 0, false));
    s.paint((g, ms, t) => {
      if (ms > 300 && x(ms, 300) < ctx.tx - 12) chainDagger(g, ctx.tint, x(ms, 300), ctx.cy, 0, 1, { t });
      if (ms > 1000 && ms < 1230) chainDagger(g, ctx.tint, x(ms, 1000), ctx.cy, 0, 1, { t });
      if (ms > 1230 && ms < 1560) for (let i = 0; i < 7; i++) { const a = (i / 6 - 0.5) * 0.68, d = (ms - 1230) * 0.5; chainShard(g, ctx.tint, x(1230, 1000) + Math.cos(a) * d, ctx.cy + Math.sin(a) * d, a, 1); }
    });
  },
};
export const daggersUpgraded: PreviewScript = {
  duration: 2600, caption: 'Eternity Bind: right click a corpse to slam it down',
  run(ctx) {
    ctx.addDummy();
    const s = stage(ctx), from = { x: ctx.cx - 60, y: ctx.cy + 26 };
    ctx.at(700, () => s.av.play('slam', 0, 280));
    ctx.at(1100, () => s.fx.ritualDrive(ctx.tx, ctx.ty, 60));
    s.paint((g, ms, t) => {
      if (ms < 700) drawCorpse(g, ctx.tint, from.x, from.y, 0, t, 3, true);
      else if (ms < 1100) drawCorpseSlam(g, ctx.tint, from, { x: ctx.cx, y: ctx.cy }, { x: ctx.tx, y: ctx.ty }, (ms - 700) / 400, t, 3);
    });
  },
};
export const link: PreviewScript = {
  duration: 4000, caption: 'The soul shares your hits and heals you as it fades',
  run(ctx) {
    const s = stage(ctx), p = { x: ctx.cx + 74, y: ctx.cy - 22 };
    ctx.at(500, () => { s.av.play('punch', 0, 220); s.fx.soulBound(p.x, p.y, BND.soul); });
    ctx.at(3300, () => s.fx.soulPop(p.x, p.y, BND.soul));
    s.paint((g, ms, t) => {
      if (ms > 3300) { drawCorpse(g, ctx.tint, p.x, p.y + 10, unit((ms - 3500) / 500), t, 5, false); return; }
      if (ms > 500) drawBond(g, ctx.tint, 'soul', { x: ctx.cx, y: ctx.cy }, p, t, false);
      soul(g, ctx, p.x, p.y, t, 1 - unit((ms - 500) / 2800), ms > 500);
    });
  },
};
export const linkUpgraded: PreviewScript = {
  duration: 3600, caption: 'Linked Force: two souls become a shield',
  run(ctx) {
    const s = stage(ctx), x = ctx.cx + 62;
    ctx.at(700, () => { s.av.play('punch', 0, 220); s.fx.soulBound(x, ctx.cy + 45, BND.soul); });
    for (const at of [1500, 2200, 2900]) ctx.at(at + 180, () => s.fx.wardBlock(x + 6, ctx.cy));
    s.paint((g, ms, t) => {
      const a = { x, y: ctx.cy - 45 }, b = { x, y: ctx.cy + 45 };
      if (ms < 700) drawBond(g, ctx.tint, 'soul', { x: ctx.cx, y: ctx.cy }, a, t, false); else drawBond(g, ctx.tint, 'shield', a, b, t, false);
      soul(g, ctx, a.x, a.y, t, 0.9 - ms / 6000, true); soul(g, ctx, b.x, b.y, t, 1 - ms / 7000, ms > 700);
      for (const at of [1500, 2200, 2900]) if (ms > at && ms < at + 180) { g.fillStyle(0xff8844, 1); g.fillCircle(lerp(x + 100, x + 6, (ms - at) / 180), ctx.cy, 5); }
    });
  },
};
const hang = (ctx: PreviewCtx, whisp: boolean): PreviewScript['run'] => () => {
  const s = stage(ctx), x = ctx.cx + 60, y = ctx.cy - 18;
  ctx.at(200, () => s.av.play('flex'));
  ctx.at(900, () => ctx.glideCaster({ to: { x, y: y + 8 }, ms: 320 }));
  ctx.at(1900, () => { s.av.play('flex'); ctx.glideCaster({ to: { x: ctx.cx + 170, y: ctx.cy + 20 }, ms: 360, ease: 'out' }); });
  s.paint((g, ms, t) => {
    if (ms > 200) drawClaw(g, ctx.tint, x, y, ctx.cy - ctx.h, t, { drop: unit((ms - 200) / 220), grip: ms > 1220 && ms < 1900 ? 1 : 0, whisp: whisp && ms < 1220, hot: false, fade: 1 });
    if (!whisp || ms < 1220) return;
    const c = ctx.casterAt();
    for (let i = 0; i < 6; i++) { const p = t * 3.4 + i * Math.PI / 3; lostSoul(g, ctx.tint, c.x + Math.cos(p) * 46, c.y + Math.sin(p) * 36, 0.9, { t, seed: i, ang: p + 1.57, scale: 0.6 }); }
  });
};
export const claw: PreviewScript = { duration: 3000, caption: 'Grab the claw, then click to launch yourself', run(ctx) { hang(ctx, false)(ctx); } };
export const clawUpgraded: PreviewScript = { duration: 3400, caption: 'Whisp Heart: a whisped claw makes you a soulweaver', run(ctx) { hang(ctx, true)(ctx); } };
export const flog: PreviewScript = {
  duration: 3600, caption: 'Whoever is flogged moves as you move',
  run(ctx) {
    const s = stage(ctx), d = 82;
    ctx.at(300, () => s.av.play('sweep', 0, 300));
    ctx.at(900, () => ctx.glideCaster({ to: { x: ctx.cx, y: ctx.cy - 34 }, ms: 700, ease: 'linear' }));
    ctx.at(1700, () => ctx.glideCaster({ to: { x: ctx.cx, y: ctx.cy + 34 }, ms: 1200, ease: 'linear' }));
    s.paint((g, ms, t) => {
      const c = ctx.casterAt();
      foe(g, c.x + d, c.y);
      if (ms > 420) { drawBond(g, ctx.tint, 'flog', c, { x: c.x + d, y: c.y }, t, false); shackle(g, ctx.tint, c.x + d, c.y, 18, 0.9, t); }
      if (ms > 300 && ms < 600) drawFlogSwing(g, ctx.tint, c.x, c.y, 0, 110, (ms - 300) / 300, false);
    });
  },
};
export const flogUpgraded: PreviewScript = {
  duration: 3600, caption: 'Vile Flog: pull it taut and swing them round',
  run(ctx) {
    const s = stage(ctx);
    ctx.at(300, () => s.av.play('sweep', 0, 300));
    s.paint((g, ms, t) => {
      const a = unit((ms - 900) / 2600) * Math.PI * 4, p = { x: ctx.cx + Math.cos(a) * 88, y: ctx.cy + Math.sin(a) * 62 };
      foe(g, p.x, p.y);
      if (ms > 420) { drawBond(g, ctx.tint, ms > 900 ? 'taut' : 'flog', { x: ctx.cx, y: ctx.cy }, p, t, false); shackle(g, ctx.tint, p.x, p.y, 18, 0.9, t); }
      if (ms > 300 && ms < 600) drawFlogSwing(g, ctx.tint, ctx.cx, ctx.cy, 0, 110, (ms - 300) / 300, true);
    });
  },
};
export const final: PreviewScript = {
  duration: 3400, caption: 'Every hit you take lands on them instead',
  run(ctx) {
    ctx.addDummy();
    const s = stage(ctx);
    ctx.at(400, () => { s.av.play('slam', 0, 360); s.fx.revenantStreak(ctx.cx, ctx.cy, ctx.tx, ctx.ty); });
    for (const at of [1200, 1900, 2600]) ctx.at(at, () => s.fx.shardBurst(ctx.tx, ctx.ty, true));
    s.paint((g, ms, t) => {
      if (ms > 400) drawBond(g, ctx.tint, 'final', { x: ctx.cx, y: ctx.cy }, { x: ctx.tx, y: ctx.ty }, t, false);
      for (const at of [1200, 1900, 2600]) if (ms > at - 200 && ms < at) { g.fillStyle(0xff8844, 1); g.fillCircle(lerp(ctx.cx - 100, ctx.cx - 14, (ms - at + 200) / 200), ctx.cy, 5); }
    });
  },
};
export const finalUpgraded: PreviewScript = {
  duration: 3400, caption: 'Wrathful Revenant: a soul with a red temper',
  run(ctx) {
    ctx.addDummy();
    const s = stage(ctx), at = { x: ctx.cx + 34, y: ctx.cy - 40 }, end = { x: ctx.tx + 55, y: ctx.ty + 42 };
    ctx.at(400, () => { s.av.play('slam', 0, 360); s.fx.revenantRise(at.x, at.y); });
    ctx.at(1650, () => { s.fx.revenantStreak(at.x, at.y, end.x, end.y); s.fx.daggerHit(ctx.tx, ctx.ty, 0.6, true); });
    s.paint((g, ms, t) => {
      if (ms < 400) { soul(g, ctx, at.x, at.y, t, 1); return; }
      const u = unit((ms - 1500) / 200), ang = Math.atan2(end.y - at.y, end.x - at.x);
      revenant(g, ctx.tint, lerp(at.x, end.x, u), lerp(at.y, end.y, u), 1, { t, seed: 3, ang, charge: ms > 1100 && ms < 1750 ? 1 : 0, fury: 0.7, scale: 1.4 });
    });
  },
};
