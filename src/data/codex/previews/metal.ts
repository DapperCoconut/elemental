import Phaser from 'phaser';
import { PreviewScript, PreviewCtx } from '../../../ui/AbilityPreview';
import { MetalAvatar } from '../../../elements/kits/MetalKnight';
import {
  METAL, MetalFx, Pt, bloodDrop, chainRun, drawChakram, drawScrapShield, drawSiphon, drawSpear, drawStab, drawSwing, flailHead,
} from '../../../elements/kits/MetalVisuals';

/**
 * Metal's showcases. Everything is painted each frame by the same painters `MetalKit.draw` calls,
 * from a small floor of puddles and a list of one-shot jobs; `MetalFx` covers the bursts.
 *
 * Containment: anything built inside `ctx.at` / `ctx.onFrame` goes through `ctx.capture` /
 * `ctx.adopt`; `MetalFx` instances carry a sticky sink and need no help.
 */

const R = [13, 21, 33];
interface Pool { x: number; y: number; tier: number; seed: number; pull?: boolean; dir?: number }
type Paint = (g: Phaser.GameObjects.Graphics, t: number) => void;

interface Stage {
  fx: MetalFx; av: MetalAvatar; pools: Pool[];
  /** Paint something every frame, over the bodies, for `ms` (u runs 0 to 1). */
  job(ms: number, paint: (g: Phaser.GameObjects.Graphics, u: number, t: number) => void): void;
  always(paint: Paint): void;
  spill(x: number, y: number, tier: number): void;
  swing(ang: number, dir?: number, blood?: boolean): void;
  /** The sword is being drawn somewhere other than his hand for this long. */
  sheathe(ms: number): void;
}

function stage(ctx: PreviewCtx): Stage {
  const fx = ctx.capture(() => new MetalFx(ctx.scene, ctx.tint).setSink(ctx.sink));
  const av = ctx.useAvatar(() => new MetalAvatar(ctx.scene, ctx.tint)) as MetalAvatar;
  av.setFacing(ctx.aim);
  const floor = ctx.adopt(ctx.scene.add.graphics().setDepth(3));
  const air = ctx.adopt(ctx.scene.add.graphics().setDepth(8));
  const pools: Pool[] = [];
  const paints: Paint[] = [];
  const jobs: { start: number; ms: number; paint: (g: Phaser.GameObjects.Graphics, u: number, t: number) => void }[] = [];
  let now = 0;
  let swingUntil = -1;
  ctx.onFrame((_dt, elapsed) => {
    now = elapsed;
    av.swordInHand = elapsed >= swingUntil;
    floor.clear();
    air.clear();
    for (const p of pools) MetalFx.drawPuddle(floor, ctx.tint, p.x, p.y, R[p.tier] * (p.pull ? 0.7 : 1), p.seed, elapsed / 1000, p.pull, p.dir);
    for (const p of paints) p(air, elapsed / 1000);
    for (let i = jobs.length - 1; i >= 0; i--) {
      const j = jobs[i];
      const u = (elapsed - j.start) / j.ms;
      if (u >= 1) jobs.splice(i, 1);
      else j.paint(air, Math.max(0, u), elapsed / 1000);
    }
  });
  const s: Stage = {
    fx, av, pools,
    job: (ms, paint) => { jobs.push({ start: now, ms, paint }); },
    always: (paint) => { paints.push(paint); },
    spill: (x, y, tier) => {
      pools.push({ x, y, tier, seed: (x * 0.13 + y * 0.07) % 10 });
      fx.spray(x, y, 4 + tier * 3, { speed: 110, size: 2.8, life: 420, depth: 4 });
    },
    sheathe: (ms) => { swingUntil = now + ms; },
    swing: (ang, dir = 1, blood = false) => {
      av.play('sweep', ang);
      s.sheathe(260);
      s.job(260, (g, u) => drawSwing(g, ctx.tint, ctx.cx, ctx.cy, ang, 92, u, { dir, blood }));
    },
  };
  return s;
}

/** A target that stays put, for scenes that need more than the box's own one. */
function dummy(ctx: PreviewCtx, x: number, y: number): Pt {
  ctx.capture(() => {
    const g = ctx.scene.add.graphics().setDepth(4);
    g.fillStyle(0x2b2f3d, 1); g.fillCircle(x, y, 17);
    g.fillStyle(0x3c4254, 1); g.fillCircle(x, y, 13);
    g.fillStyle(0x8e97ad, 0.9); g.fillCircle(x - 5, y - 4, 3.2); g.fillCircle(x + 5, y - 4, 3.2);
    return g;
  });
  return { x, y };
}

function pop(ctx: PreviewCtx, x: number, y: number, text: string, color: string): void {
  const t = ctx.adopt(ctx.scene.add.text(x, y, text, { fontSize: '12px', fontFamily: 'Arial Black', color }).setOrigin(0.5).setDepth(14));
  ctx.scene.tweens.add({ targets: t, y: y - 18, alpha: 0, duration: 900 });
}
const hit = (ctx: PreviewCtx, s: Stage, p: Pt, n: number, ang = 0): void => {
  s.fx.spray(p.x, p.y, 9, { speed: 240, angle: ang, spread: 0.9, size: 3.6 });
  s.fx.sparks(p.x, p.y, 4, ang, 10);
  pop(ctx, p.x, p.y - 26, String(n), '#ffffff');
};

// ══ Passive ═══════════════════════════════════════════════════════════

export const passivePuddles: PreviewScript = {
  duration: 4600,
  caption: 'Two puddles of a size run together into a bigger one',
  run(ctx) {
    const s = stage(ctx);
    const at = [[60, -34], [92, -26], [66, 26], [98, 34]];
    at.forEach(([x, y], i) => ctx.at(300 + i * 350, () => s.spill(ctx.cx + x, ctx.cy + y, 0)));
    const merge = (delay: number, a: number, b: number): void => ctx.at(delay, () => {
      const p = s.pools[a], q = s.pools[b];
      if (!p || !q) return;
      p.x = (p.x + q.x) / 2; p.y = (p.y + q.y) / 2; p.tier++;
      s.pools.splice(b, 1);
      s.fx.ring(p.x, p.y, 6, R[p.tier] + 6, METAL.crimson, 260, 5, 3);
    });
    merge(1900, 0, 1);
    merge(2300, 1, 2);
    merge(3200, 0, 1);
  },
};

// ══ CLICK ═════════════════════════════════════════════════════════════

export const slash: PreviewScript = {
  duration: 3000,
  caption: 'Click — 25 damage all round you, and a small puddle',
  run(ctx) {
    const s = stage(ctx);
    const d = dummy(ctx, ctx.cx + 68, ctx.cy);
    [300, 1100, 1900].forEach((t, i) => ctx.at(t, () => {
      s.swing(0, i % 2 ? -1 : 1);
      hit(ctx, s, d, 25);
      s.spill(d.x - 12 + i * 14, d.y + 14 - i * 8, 0);
    }));
  },
};

export const slashUp: PreviewScript = {
  duration: 3200,
  caption: 'Click+ — slice, slice back, stab',
  run(ctx) {
    const s = stage(ctx);
    const d = dummy(ctx, ctx.cx + 74, ctx.cy);
    for (const t of [300, 1700]) {
      ctx.at(t, () => { s.swing(0, 1); hit(ctx, s, d, 16); s.spill(d.x - 14, d.y + 14, 0); });
      ctx.at(t + 220, () => { s.swing(0, -1); hit(ctx, s, d, 16); s.spill(d.x + 14, d.y + 16, 0); });
      ctx.at(t + 480, () => {
        s.av.play('dash', 0);
        s.sheathe(320);
        s.job(320, (g, u) => drawStab(g, ctx.tint, ctx.cx, ctx.cy, 0, 110, u));
        hit(ctx, s, d, 24);
        s.spill(d.x + 2, d.y - 18, 0);
      });
    }
  },
};

// ══ E ═════════════════════════════════════════════════════════════════

const siphonScript = (up: boolean): PreviewScript => ({
  duration: 4200,
  caption: up ? 'E+ — drags blood out of them too, then hits them with it' : 'E — 3s of pulling puddles in a cone, healing you',
  run(ctx) {
    const s = stage(ctx);
    const half = Phaser.Math.DegToRad(32);
    const ox = ctx.cx + 34;
    [[70, -20, 0], [104, 24, 1], [128, -30, 1], [88, 8, 0]].forEach(([x, y, k]) => s.spill(ctx.cx + x, ctx.cy + y, k));
    const d = up ? dummy(ctx, ctx.cx + 112, ctx.cy) : null;
    let eaten = 0;
    ctx.at(400, () => {
      s.av.setHold('reach', 0);
      s.job(2600, (g, u, t) => {
        drawSiphon(g, ctx.tint, ox, ctx.cy, 0, half, 150, t, Math.min(1, eaten / 24), Math.min(1, (1 - u) * 10));
        if (d) for (let i = 0; i < 9; i++) {
          const k = (t * 1.6 + i / 9) % 1;
          bloodDrop(g, ctx.tint, d.x + (ox - d.x) * k, d.y + Math.sin(k * 9 + t * 6) * 8 * (1 - k), Math.PI, 3.2, METAL.rose, 1);
        }
        for (const p of [...s.pools]) {
          p.pull = true;
          p.dir = Math.atan2(ctx.cy - p.y, ox - p.x);
          p.x += Math.cos(p.dir) * 0.9; p.y += Math.sin(p.dir) * 0.9;
          if (Math.hypot(p.x - ox, p.y - ctx.cy) > 12) continue;
          s.pools.splice(s.pools.indexOf(p), 1);
          eaten += [4, 8, 16][p.tier];
          pop(ctx, ctx.cx, ctx.cy - 34, `+${[4, 8, 16][p.tier]}`, '#66ff88');
        }
      });
    });
    ctx.at(3000, () => {
      s.av.setHold(null);
      if (!d) return;
      s.av.play('punch', 0);
      s.fx.boom(d.x, d.y, 46, { color: METAL.crimson, shards: 0, spray: 14 });
      pop(ctx, d.x, d.y - 28, '18', '#ffffff');
    });
  },
});
export const siphon = siphonScript(false);
export const siphonUp = siphonScript(true);

// ══ R ═════════════════════════════════════════════════════════════════

/** Fly a chakram along a list of points at a steady speed, calling `at` as each is reached. */
function fly(ctx: PreviewCtx, s: Stage, path: Pt[], ms: number, power: (leg: number) => number, blood: boolean, at: (leg: number) => void): void {
  let leg = 0;
  s.job(ms * (path.length - 1), (g, u, t) => {
    const k = Math.min(path.length - 1.001, u * (path.length - 1));
    const i = Math.floor(k);
    while (leg < i) at(++leg);
    const a = path[i], b = path[i + 1], f = k - i;
    drawChakram(g, ctx.tint, a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f, 13, t * 22, Math.atan2(b.y - a.y, b.x - a.x), power(i), blood);
  });
}

export const chakram: PreviewScript = {
  duration: 3400,
  caption: 'R — cuts, leaves a medium puddle, bounces, comes back',
  run(ctx) {
    const s = stage(ctx);
    const a = dummy(ctx, ctx.cx + 104, ctx.cy - 40), b = dummy(ctx, ctx.cx + 112, ctx.cy + 42);
    const home = { x: ctx.cx, y: ctx.cy };
    ctx.at(500, () => {
      s.av.play('punch', 0);
      fly(ctx, s, [home, a, b, home], 420, () => 1, false, (l) => {
        const p = [a, b][l - 1];
        if (p) { hit(ctx, s, p, 20); s.spill(p.x, p.y + 10, 1); }
      });
    });
  },
};

export const chakramUp: PreviewScript = {
  duration: 4200,
  caption: 'R+ — swing as it comes home and it goes back out, up to 3 times',
  run(ctx) {
    const s = stage(ctx);
    const d = dummy(ctx, ctx.cx + 112, ctx.cy);
    const home = { x: ctx.cx + 30, y: ctx.cy };
    let n = 0;
    ctx.at(400, () => fly(ctx, s, [home, d, home, d, home, d, home], 380, (i) => 1 + Math.floor(i / 2) * 0.15, false, (l) => {
      if (l % 2) { hit(ctx, s, d, [20, 23, 26][n++]); s.spill(d.x - 20 + n * 12, d.y + 14, 1); return; }
      s.swing(0, l % 4 ? 1 : -1);
      s.fx.sparks(home.x + 20, home.y, 12, 0, 10);
    }));
  },
};

// ══ F ═════════════════════════════════════════════════════════════════

const shieldScript = (up: boolean): PreviewScript => ({
  duration: 4000,
  caption: up ? 'F+ — hold to drink puddles: longer, and it bleeds when hit' : 'F — blocks everything for 3s',
  run(ctx) {
    const s = stage(ctx);
    if (up) [[-70, 30], [64, 40], [50, -44]].forEach(([x, y]) => s.spill(ctx.cx + x, ctx.cy + y, 1));
    let clot = 0, hitAt = -999, now = 0;
    ctx.onFrame((_dt, e) => { now = e; });
    ctx.at(300, () => {
      s.av.setHold(up ? 'brace' : null, 0);
      s.job(3000, (g, u, t) => {
        drawScrapShield(g, ctx.tint, ctx.cx, ctx.cy, t, Math.min(1, u * 18, (1 - u) * 9 + 0.4), clot, Phaser.Math.Clamp(1 - (now - hitAt) / 180, 0, 1));
        if (!up || u > 0.5) return;
        for (const p of [...s.pools]) {
          p.pull = true;
          p.dir = Math.atan2(ctx.cy - p.y, ctx.cx - p.x);
          p.x += Math.cos(p.dir) * 1.6; p.y += Math.sin(p.dir) * 1.6;
          if (Math.hypot(p.x - ctx.cx, p.y - ctx.cy) < 18) { s.pools.splice(s.pools.indexOf(p), 1); clot = Math.min(1, clot + 0.4); }
        }
      });
    });
    [1700, 2150, 2600].forEach((at, i) => ctx.at(at, () => {
      s.job(220, (g, u) => { g.fillStyle(0xffcc55, 1); g.fillCircle(ctx.cx + 140 - 100 * u, ctx.cy - 20 + i * 18, 5); });
      ctx.at(at + 220, () => {
        hitAt = now;
        s.fx.sparks(ctx.cx + 38, ctx.cy - 20 + i * 18, 6, 0, 10);
        if (up) s.spill(ctx.cx + 58, ctx.cy - 34 + i * 34, 0);
      });
    }));
    ctx.at(3300, () => s.av.setHold(null));
  },
});
export const shield = shieldScript(false);
export const shieldUp = shieldScript(true);

// ══ Q ═════════════════════════════════════════════════════════════════

/** Draw the floor's blood in and put the armour on. */
function wear(ctx: PreviewCtx, s: Stage, at: number, then: () => void): void {
  ctx.at(at, () => {
    s.av.play('raise');
    const from = s.pools.splice(0);
    s.job(480, (g, u) => {
      const k = u * u;
      for (const p of from) {
        bloodDrop(g, ctx.tint, p.x + (ctx.cx - p.x) * k, p.y + (ctx.cy - p.y) * k - Math.sin(u * Math.PI) * 30,
          Math.atan2(ctx.cy - p.y, ctx.cx - p.x), R[p.tier] * 0.45, METAL.crimson, 1);
      }
    });
  });
  ctx.at(at + 480, () => {
    s.av.armor = 1;
    s.fx.flash(ctx.cx, ctx.cy, 30, 9, METAL.rose);
    s.fx.ring(ctx.cx, ctx.cy, 18, 74, METAL.crimson, 420, 8, 6);
    then();
  });
}

export const bloodsteel: PreviewScript = {
  duration: 4400,
  caption: 'Q — wears every puddle as blood health; losing it fires shrapnel',
  run(ctx) {
    const s = stage(ctx);
    [[-90, 20, 1], [70, 36, 2], [100, -30, 1], [-60, -40, 0]].forEach(([x, y, k]) => s.spill(ctx.cx + x, ctx.cy + y, k));
    wear(ctx, s, 500, () => pop(ctx, ctx.cx, ctx.cy - 46, '+86', '#ff6a7e'));
    [1900, 2700, 3500].forEach((at, i) => ctx.at(at, () => {
      s.av.armor = 0.75 - i * 0.25;
      s.spill(ctx.cx - 34 + i * 30, ctx.cy + 34, 0);
      s.job(480, (g, u, t) => {
        for (let k = 0; k < 6; k++) {
          const a = i * 0.4 + (k / 6) * Math.PI * 2;
          MetalFx.drawShardBolt(g, ctx.tint, ctx.cx + Math.cos(a) * (24 + u * 120), ctx.cy + Math.sin(a) * (24 + u * 120), a, 16, METAL.crimson, t);
        }
      });
    }));
  },
};

export const bloodsteelUp: PreviewScript = {
  duration: 4400,
  caption: 'Q+ — a bloodsteel sword: twice as fast, and it feeds the armor',
  run(ctx) {
    const s = stage(ctx);
    const d = dummy(ctx, ctx.cx + 70, ctx.cy);
    [[-80, 20, 1], [30, 44, 1]].forEach(([x, y, k]) => s.spill(ctx.cx + x, ctx.cy + y, k));
    wear(ctx, s, 400, () => { s.av.bloodSword = true; });
    for (let i = 0; i < 8; i++) ctx.at(1300 + i * 330, () => {
      s.swing(0, i % 2 ? -1 : 1, true);
      hit(ctx, s, d, 25);
      pop(ctx, ctx.cx, ctx.cy - 40, '+9', '#ff6a7e');
      if (i % 2) s.spill(d.x - 20 + i * 6, d.y + 16, 0);
    });
  },
};

// ══ Mastery ═══════════════════════════════════════════════════════════

export const masteryFlail: PreviewScript = {
  duration: 4600,
  caption: 'Mastery — hit the flail to throw it; it bats chakrams on',
  run(ctx) {
    const s = stage(ctx);
    s.av.setMastered(true);
    const d = dummy(ctx, ctx.cx + 118, ctx.cy);
    const l = { x: ctx.cx + 36, y: ctx.cy + 26, vx: 0, vy: 0, spin: 0 };
    let hot = 0;
    ctx.onFrame((ms) => {
      const dt = ms / 1000;
      const v = Math.hypot(l.vx, l.vy);
      const drag = Math.exp(-(v < 130 ? 2.6 : 0.8) * dt);
      l.vx = l.vx * drag - Math.max(0, Math.abs(l.x - ctx.cx) - 40) * Math.sign(l.x - ctx.cx) * 5 * dt;
      l.vy = l.vy * drag - Math.max(0, Math.abs(l.y - ctx.cy) - 24) * Math.sign(l.y - ctx.cy) * 5 * dt;
      l.x += l.vx * dt; l.y += l.vy * dt;
      l.spin += dt * (0.4 + v * 0.02);
      if (Math.hypot(d.x - l.x, d.y - l.y) < 30 && ctx.scene.time.now > hot && v > 170) {
        hot = ctx.scene.time.now + 400;
        hit(ctx, s, d, 26);
        l.vx *= -0.5; l.vy *= 0.6;
      }
    });
    s.always((g) => {
      const v = Math.hypot(l.vx, l.vy);
      const len = Math.hypot(l.x - ctx.cx, l.y - ctx.cy);
      chainRun(g, ctx.tint, ctx.cx, ctx.cy + 8, l.x, l.y, Math.max(0, 24 - len * 0.18), METAL.iron, 0.95, 0.85);
      flailHead(g, ctx.tint, l.x, l.y, l.spin, 12, METAL.iron, METAL.steel, Phaser.Math.Clamp((v - 300) / 700, 0, 1), 1, 9);
    });
    for (const at of [500, 1900]) ctx.at(at, () => { s.swing(0); l.vx = 620; l.vy = -160; });
    ctx.at(3200, () => {
      const start = { x: ctx.cx - 90, y: ctx.cy - 40 };
      const meet = { x: l.x, y: l.y };
      fly(ctx, s, [start, meet, d], 380, (i) => 1 + i * 0.7, false, (leg) => {
        if (leg === 1) { s.fx.flash(meet.x, meet.y, 18, 9, METAL.goldHi); s.fx.sparks(meet.x, meet.y, 12, 0, 10); }
      });
      ctx.at(3200 + 750, () => { hit(ctx, s, d, 34); s.spill(d.x, d.y + 12, 1); });
    });
  },
};

export const masterySpear: PreviewScript = {
  duration: 4600,
  caption: 'Mastery — a spear that stays in for 3s, then they bleed for 15s',
  run(ctx) {
    const s = stage(ctx);
    s.av.setMastered(true);
    const d = dummy(ctx, ctx.cx + 118, ctx.cy);
    ctx.at(400, () => {
      s.av.setHold('reach', 0);
      s.job(3000, (g, u, t) => drawSpear(g, ctx.tint, ctx.cx + 12, ctx.cy, 0, Math.min(1, u * 23, (1 - u) * 18) * 122 + 20, t, u > 0.05));
    });
    ctx.at(540, () => { hit(ctx, s, d, 18); s.spill(d.x, d.y + 14, 1); });
    for (let i = 1; i < 11; i++) ctx.at(540 + i * 250, () => { s.fx.spray(d.x, d.y, 3, { speed: 150, angle: Math.PI, spread: 0.8, size: 3 }); pop(ctx, d.x, d.y - 26, '3', '#ff8899'); });
    [1240, 1940, 2640, 3900].forEach((t, i) => ctx.at(t, () => s.spill(d.x - 30 + i * 22, d.y + 22, 0)));
    ctx.at(3400, () => s.av.setHold(null));
  },
};
