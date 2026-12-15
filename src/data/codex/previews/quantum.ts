import Phaser from 'phaser';
import { PreviewScript, PreviewCtx } from '../../../ui/AbilityPreview';
import {
  SP, Pt, drawGroundCut, drawGuide, drawPit, drawRing, drawRock, drawSlash, drawSplit, drawStitches, drawStormEdge, drawZone,
} from '../../../elements/kits/SpliceVisuals';
import { QuantumAvatar } from '../../../elements/kits/QuantumAvatar';
import { drawCritterEyes, drawCritterOrb } from '../../../elements/kits/ElementVisuals';

/**
 * Splice's showcases (element id `quantum`).
 *
 * The caster is the one character a Splice wears, the `quantum-body` orb with `QuantumAvatar`
 * round it. Every effect is painted with the same `SpliceVisuals` functions `SpliceKit` calls,
 * fed the kit's numbers (see the constants at the top of `kits/SpliceKit.ts`). Only damage
 * numbers float.
 */

// ── Staging ───────────────────────────────────────────────────────────

const GREEN = SP.green;
const ZONE_R = 190;

interface Slash { ax: number; ay: number; bx: number; by: number; born: number; ms: number; w: number }
interface Ring { x: number; y: number; r: number; born: number; ms: number; col: number }

/** Stand the caster at `at`. Afterwards it moves only by `moveCaster`/`glideCaster`; read it back with `casterAt`. */
function caster(ctx: PreviewCtx, at: Pt): void {
  ctx.useAvatar(() => new QuantumAvatar(ctx.scene));
  ctx.moveCaster(at.x, at.y);
}

/** A grey stand-in enemy that can be moved: pass a live point. */
function dummy(ctx: PreviewCtx, at: Pt, depth = 5): void {
  const g = ctx.adopt(ctx.scene.add.graphics().setDepth(depth));
  ctx.onFrame(() => {
    g.clear();
    g.fillStyle(0x2b2f3d, 1); g.fillCircle(at.x, at.y, 17);
    g.fillStyle(0x3c4254, 1); g.fillCircle(at.x, at.y, 13);
    g.fillStyle(0x8e97ad, 0.9); g.fillCircle(at.x - 5, at.y - 4, 3.2); g.fillCircle(at.x + 5, at.y - 4, 3.2);
    g.fillStyle(0x11131b, 1); g.fillCircle(at.x - 5.6, at.y - 4, 1.6); g.fillCircle(at.x + 4.4, at.y - 4, 1.6);
  });
}

/** A damage number, the only text that floats. */
function num(ctx: PreviewCtx, x: number, y: number, n: number, color = '#ffb3aa'): void {
  const t = ctx.adopt(ctx.scene.add.text(x, y, `${Math.round(n)}`, {
    fontSize: '12px', fontFamily: 'Arial Black', color,
  }).setOrigin(0.5).setDepth(24));
  ctx.scene.tweens.add({ targets: t, y: y - 16, alpha: 0, duration: 900 });
}

/** The kit's fx list: slashes in the air and soft rings. */
function fxLayer(ctx: PreviewCtx, slashes: Slash[], rings: Ring[], depth = 12): void {
  const g = ctx.adopt(ctx.scene.add.graphics().setDepth(depth));
  ctx.onFrame((_d, elapsed) => {
    g.clear();
    for (let i = slashes.length - 1; i >= 0; i--) {
      const s = slashes[i];
      const k = (elapsed - s.born) / s.ms;
      if (k >= 1) { slashes.splice(i, 1); continue; }
      if (k >= 0) drawSlash(g, s.ax, s.ay, s.bx, s.by, k, GREEN, s.w);
    }
    for (let i = rings.length - 1; i >= 0; i--) {
      const r = rings[i];
      const k = (elapsed - r.born) / r.ms;
      if (k >= 1) { rings.splice(i, 1); continue; }
      if (k >= 0) drawRing(g, r.x, r.y, r.r, k, r.col);
    }
  });
}

/** Distance from a point to a segment. */
function segDist(px: number, py: number, s: { ax: number; ay: number; bx: number; by: number }): number {
  const dx = s.bx - s.ax, dy = s.by - s.ay;
  const l2 = dx * dx + dy * dy || 1;
  const t = Phaser.Math.Clamp(((px - s.ax) * dx + (py - s.ay) * dy) / l2, 0, 1);
  return Math.hypot(px - (s.ax + dx * t), py - (s.ay + dy * t));
}

/** A static zone painted under everything. */
function zoneLayer(ctx: PreviewCtx, at: () => Pt | null, inside: () => boolean, depth = 2): void {
  const g = ctx.adopt(ctx.scene.add.graphics().setDepth(depth));
  ctx.onFrame((_d, elapsed) => {
    g.clear();
    const z = at();
    if (z) drawZone(g, z.x, z.y, ZONE_R, elapsed / 1000, GREEN, 1, inside());
  });
}

/** A critter summon: red for the enemy's, green once it is yours. */
interface Critter { x: number; y: number; mine: boolean; stacks: number; stitchAt: number; converted: boolean }

function critters(ctx: PreviewCtx, list: Critter[], target: () => Pt, depth = 6): void {
  const g = ctx.adopt(ctx.scene.add.graphics().setDepth(depth));
  ctx.onFrame((_d, elapsed) => {
    g.clear();
    for (const c of list) {
      const r = 10 + c.stacks * 2;
      const bob = Math.sin(elapsed / 180 + c.x) * 1.5;
      const t = target();
      drawCritterOrb(g, c.x, c.y + bob, r, c.mine ? GREEN : 0xd04848, 1);
      drawCritterEyes(g, c.x, c.y + bob, r, Math.atan2(t.y - c.y, t.x - c.x), 1);
      const k = (elapsed - c.stitchAt) / 700;
      if (k >= 0 && k < 1) drawStitches(g, c.x, c.y + bob, k, GREEN, c.converted);
    }
  });
}

// ══ CLICK — Splice ═════════════════════════════════════════════════════

export const slash: PreviewScript = {
  duration: 9000,
  scale: 0.9,
  bodyTexture: 'quantum-body',
  caption: 'Click — drag and release: 20 true damage along the line. In your zone it spans the whole zone for 30.',
  run(ctx) {
    const me = { x: ctx.w * 0.2, y: ctx.cy };
    caster(ctx, me);
    const a = { x: ctx.w * 0.45, y: ctx.cy - 30 };
    const b = { x: ctx.w * 0.52, y: ctx.cy + 40 };
    dummy(ctx, a); dummy(ctx, b);
    const zone: Pt = { x: ctx.w * 0.75, y: ctx.cy };
    const zc = { x: zone.x - 30, y: zone.y + 20 };
    const zc2 = { x: zone.x + 70, y: zone.y - 10 };
    dummy(ctx, zc); dummy(ctx, zc2);
    const slashes: Slash[] = [];
    const rings: Ring[] = [];
    fxLayer(ctx, slashes, rings);
    const live = { zone: false };
    zoneLayer(ctx, () => (live.zone ? zone : null), () => Math.hypot(ctx.casterAt().x - zone.x, ctx.casterAt().y - zone.y) <= ZONE_R);

    // A drag being drawn: the dashed guide from the press to the cursor.
    const drag = { from: null as Pt | null, to: { x: 0, y: 0 } };
    const gd = ctx.adopt(ctx.scene.add.graphics().setDepth(11));
    ctx.onFrame((_d, elapsed) => {
      gd.clear();
      if (drag.from) drawGuide(gd, drag.from.x, drag.from.y, drag.to.x, drag.to.y, GREEN, elapsed / 1000);
    });

    const cut = (s: { ax: number; ay: number; bx: number; by: number }, dmg: number, foes: Pt[], born: number, w = 12): void => {
      slashes.push({ ...s, born, ms: 320, w });
      for (const f of foes) if (segDist(f.x, f.y, s) <= 17 + 12) num(ctx, f.x, f.y - 26, dmg);
    };

    // 1: drag across both dummies.
    const s1 = { ax: ctx.w * 0.42, ay: ctx.cy - 70, bx: ctx.w * 0.55, by: ctx.cy + 80 };
    ctx.at(500, () => { drag.from = { x: s1.ax, y: s1.ay }; });
    ctx.onFrame((_d, e) => {
      if (drag.from && e < 1500 && e > 500) {
        const k = (e - 500) / 1000;
        drag.to = { x: s1.ax + (s1.bx - s1.ax) * k, y: s1.ay + (s1.by - s1.ay) * k };
      }
    });
    ctx.at(1500, () => { drag.from = null; cut(s1, 20, [a, b], 1500); });

    // 2: a tap — from the body toward the cursor.
    ctx.at(2600, () => {
      const ang = Math.atan2(a.y - me.y, a.x - me.x);
      const ax = me.x + Math.cos(ang) * 22, ay = me.y + Math.sin(ang) * 22;
      const reach = Math.min(240, Math.hypot(a.x - ax, a.y - ay) + 70);
      cut({ ax, ay, bx: ax + Math.cos(ang) * reach, by: ay + Math.sin(ang) * reach }, 20, [a], 2600);
    });

    // 3: the zone goes down and the caster steps in: the same short drag now spans the zone.
    ctx.at(3600, () => { live.zone = true; rings.push({ x: zone.x, y: zone.y, r: ZONE_R * 1.1, born: 3600, ms: 520, col: GREEN }); });
    ctx.at(4300, () => ctx.glideCaster({ to: { x: zone.x - 120, y: zone.y + 50 }, ms: 900, ease: 'out' }));
    const short = { ax: zone.x - 50, ay: zone.y + 5, bx: zone.x + 40, by: zone.y + 5 };
    ctx.at(5800, () => { drag.from = { x: short.ax, y: short.ay }; drag.to = { x: short.bx, y: short.by }; });
    ctx.at(6500, () => {
      drag.from = null;
      // The line extended to the zone's full chord.
      const dx = short.bx - short.ax, dy = short.by - short.ay;
      const l = Math.hypot(dx, dy);
      const ux = dx / l, uy = dy / l;
      const fx = short.ax - zone.x, fy = short.ay - zone.y;
      const bq = fx * ux + fy * uy;
      const disc = Math.sqrt(Math.max(0, bq * bq - (fx * fx + fy * fy - ZONE_R * ZONE_R)));
      const t0 = -bq - disc, t1 = -bq + disc;
      cut({ ax: short.ax + ux * t0, ay: short.ay + uy * t0, bx: short.ax + ux * t1, by: short.ay + uy * t1 }, 30, [zc, zc2], 6500, 16);
    });
  },
};

// ══ E — Domination Zone ════════════════════════════════════════════════

export const domination: PreviewScript = {
  duration: 9000,
  scale: 0.9,
  bodyTexture: 'quantum-body',
  caption: 'E — a 190px green zone: inside it +20% damage, +10% speed, and dodge teleports to the mouse',
  run(ctx) {
    const me = { x: ctx.w * 0.15, y: ctx.cy };
    caster(ctx, me);
    const zone = { x: ctx.w * 0.5, y: ctx.cy };
    const live = { on: false };
    const slashes: Slash[] = [];
    const rings: Ring[] = [];
    fxLayer(ctx, slashes, rings);
    zoneLayer(ctx, () => (live.on ? zone : null), () => Math.hypot(ctx.casterAt().x - zone.x, ctx.casterAt().y - zone.y) <= ZONE_R);

    ctx.at(500, () => { live.on = true; rings.push({ x: zone.x, y: zone.y, r: ZONE_R * 1.1, born: 500, ms: 520, col: GREEN }); });
    ctx.at(1300, () => ctx.glideCaster({ to: { x: zone.x - 90, y: zone.y + 30 }, ms: 1200, ease: 'out' }));
    // Dodge with the mouse inside: a teleport, drawn as the kit draws it.
    const tp = (to: Pt, at: number): void => {
      ctx.at(at, () => {
        const from = ctx.casterAt();
        slashes.push({ ax: from.x, ay: from.y, bx: to.x, by: to.y, born: at, ms: 260, w: 8 });
        rings.push({ x: to.x, y: to.y, r: 34, born: at, ms: 320, col: GREEN });
        ctx.moveCaster(to.x, to.y);
      });
    };
    tp({ x: zone.x + 60, y: zone.y + 110 }, 4500);
    tp({ x: zone.x - 120, y: zone.y - 90 }, 5600);
    // Recast moves it: the old circle rings out, the new one rings in.
    ctx.at(7000, () => {
      rings.push({ x: zone.x, y: zone.y, r: ZONE_R, born: 7000, ms: 380, col: GREEN });
      zone.x = ctx.w * 0.3; zone.y = ctx.cy + 10;
      rings.push({ x: zone.x, y: zone.y, r: ZONE_R * 1.1, born: 7000, ms: 520, col: GREEN });
    });
  },
};

// ══ R — Area Divide ════════════════════════════════════════════════════

export const divide: PreviewScript = {
  duration: 11000,
  scale: 0.8,
  bodyTexture: 'quantum-body',
  caption: 'R — 4 cuts close a piece of floor: lift it, drop it for 22 + 0.28 per px of radius (max 95). Loose cuts burn 7.',
  run(ctx) {
    const me = { x: ctx.w * 0.14, y: ctx.cy };
    caster(ctx, me);
    const c = { x: ctx.w * 0.38, y: ctx.cy };
    const h = 70;
    const corners: Pt[] = [
      { x: c.x - h, y: c.y - h }, { x: c.x + h, y: c.y - h }, { x: c.x + h, y: c.y + h }, { x: c.x - h, y: c.y + h },
    ];
    const ext = 24;
    const cuts = corners.map((p, i) => {
      const q = corners[(i + 1) % 4];
      const l = Math.hypot(q.x - p.x, q.y - p.y);
      const ux = (q.x - p.x) / l, uy = (q.y - p.y) / l;
      return { ax: p.x - ux * ext, ay: p.y - uy * ext, bx: q.x + ux * ext, by: q.y + uy * ext };
    });
    const target = { x: ctx.w * 0.78, y: ctx.cy - 10 };
    dummy(ctx, target);
    const walker = { x: ctx.w * 0.56, y: -30 };
    dummy(ctx, walker);

    const slashes: Slash[] = [];
    const rings: Ring[] = [];
    fxLayer(ctx, slashes, rings, 14);
    const st = { cuts: 0, lifted: -1, held: false, fall: -1, landed: false, loose: -1, hitAt: -9999 };
    const rock = { ox: 0, oy: 0, raise: 0 };
    const r = Math.sqrt((2 * h) * (2 * h) / Math.PI);
    const dmg = Math.min(95, 22 + r * 0.28);
    const loose = { ax: ctx.w * 0.56 - 110, ay: ctx.cy + 70, bx: ctx.w * 0.56 + 110, by: ctx.cy + 70 };

    cuts.forEach((s, i) => ctx.at(600 + i * 600, () => { slashes.push({ ...s, born: 600 + i * 600, ms: 320, w: 9 }); st.cuts = i + 1; }));
    ctx.at(3000, () => { st.lifted = 3000; });
    ctx.at(4600, () => { st.held = true; });
    ctx.at(6400, () => { st.fall = 6400; st.held = false; });
    ctx.at(6780, () => {
      st.landed = true;
      rings.push({ x: target.x, y: target.y, r: Phaser.Math.Clamp(r, 55, 180) * 1.2, born: 6780, ms: 520, col: SP.rockLit });
      rings.push({ x: target.x, y: target.y, r: Phaser.Math.Clamp(r, 55, 180) * 0.8, born: 6780, ms: 380, col: GREEN });
      num(ctx, target.x, target.y - 28, dmg);
    });
    // A cut that closes nothing stays on the floor.
    ctx.at(7600, () => { slashes.push({ ...loose, born: 7600, ms: 320, w: 9 }); st.loose = 7600; });

    const g = ctx.adopt(ctx.scene.add.graphics().setDepth(3));
    const gr = ctx.adopt(ctx.scene.add.graphics().setDepth(10));
    const dx = target.x - c.x, dy = target.y - c.y;
    ctx.onFrame((_d, e) => {
      g.clear(); gr.clear();
      const t = e / 1000;
      if (st.lifted < 0) {
        for (let i = 0; i < st.cuts; i++) drawGroundCut(g, cuts[i].ax, cuts[i].ay, cuts[i].bx, cuts[i].by, t, GREEN, 1, i);
      } else if (!st.landed) {
        drawPit(g, corners, GREEN, 1);
        if (st.fall >= 0) {
          const k = Math.min(1, (e - st.fall) / 380);
          rock.ox = dx; rock.oy = dy; rock.raise = 70 * (1 - k * k);
        } else if (st.held) {
          const k = Math.min(1, (e - 4600) / 1600);
          const ease = 1 - (1 - k) * (1 - k);
          rock.ox = dx * ease; rock.oy = dy * ease; rock.raise = 70 + Math.sin(t * 3) * 3;
        } else {
          const k = Math.min(1, (e - st.lifted) / 450);
          rock.raise = 70 * Phaser.Math.Easing.Back.Out(k) + (k >= 1 ? Math.sin(t * 3) * 3 : 0);
        }
        drawRock(gr, corners, rock.ox, rock.oy, rock.raise, t, GREEN, { glow: st.held ? 1 : 0, seed: 3 });
      } else {
        drawPit(g, corners, GREEN, Math.max(0, 1 - (e - 6780) / 2000));
      }
      if (st.loose >= 0) {
        const left = Math.max(0, 1 - (e - st.loose) / 6000);
        drawGroundCut(g, loose.ax, loose.ay, loose.bx, loose.by, t, GREEN, left, 7);
        // A foe walks across it: 7 at most every 0.6s.
        walker.y = -30 + ((e - st.loose) / 2600) * (ctx.h + 60);
        if (segDist(walker.x, walker.y, loose) <= 22 && e - st.hitAt >= 600) { st.hitAt = e; num(ctx, walker.x + 24, walker.y, 7); }
      }
    });
  },
};

// ══ F — Graft ══════════════════════════════════════════════════════════

export const graft: PreviewScript = {
  duration: 9500,
  scale: 0.9,
  bodyTexture: 'quantum-body',
  caption: 'F — a 150px cut for 10: enemy summons in 95px change sides; yours gain ×1.5 health and +30% damage (max 2)',
  run(ctx) {
    const me = { x: ctx.w * 0.16, y: ctx.cy };
    caster(ctx, me);
    const foe = { x: ctx.w * 0.86, y: ctx.cy };
    dummy(ctx, foe);
    const spot = { x: ctx.w * 0.46, y: ctx.cy };
    const list: Critter[] = [
      { x: spot.x - 30, y: spot.y - 35, mine: false, stacks: 0, stitchAt: -9999, converted: false },
      { x: spot.x + 25, y: spot.y + 30, mine: false, stacks: 0, stitchAt: -9999, converted: false },
      { x: ctx.w * 0.3, y: ctx.cy + 50, mine: true, stacks: 0, stitchAt: -9999, converted: false },
    ];
    critters(ctx, list, () => foe);
    const slashes: Slash[] = [];
    const rings: Ring[] = [];
    fxLayer(ctx, slashes, rings);

    const cast = (at: number, c: Pt, foes: Pt[]): void => {
      ctx.at(at, () => {
        const ang = Math.atan2(c.y - me.y, c.x - me.x) + Math.PI / 2;
        const s = { ax: c.x - Math.cos(ang) * 75, ay: c.y - Math.sin(ang) * 75, bx: c.x + Math.cos(ang) * 75, by: c.y + Math.sin(ang) * 75 };
        slashes.push({ ...s, born: at, ms: 440, w: 12 });
        rings.push({ x: c.x, y: c.y, r: 95, born: at, ms: 460, col: GREEN });
        for (const f of foes) if (segDist(f.x, f.y, s) <= 29) num(ctx, f.x, f.y - 26, 10);
        for (const cr of list) {
          if (Math.hypot(cr.x - c.x, cr.y - c.y) > 95) continue;
          if (!cr.mine) { cr.mine = true; cr.converted = true; cr.stitchAt = at; }
          else if (cr.stacks < 2) { cr.stacks++; cr.converted = false; cr.stitchAt = at; }
        }
      });
    };
    // Two enemy critters turn.
    cast(900, spot, []);
    // Graft your own twice: bigger each time, and the third does nothing.
    const own = list[2];
    cast(3200, own, []);
    cast(5000, own, []);
    // Now the grafted pack goes for the enemy.
    ctx.at(6400, () => {
      for (const cr of list) {
        const from = { x: cr.x, y: cr.y };
        ctx.scene.tweens.addCounter({
          from: 0, to: 1, duration: 900,
          onUpdate: (tw) => { const k = Number(tw.getValue()); cr.x = from.x + (foe.x - 34 - from.x) * k; cr.y = from.y + (foe.y - from.y) * k * 0.6; },
        });
      }
    });
  },
};

// ══ Q — Death by a Million Cuts ════════════════════════════════════════

export const millionCuts: PreviewScript = {
  duration: 12500,
  scale: 0.85,
  bodyTexture: 'quantum-body',
  caption: 'Q — 5s of slashes around you, 40 damage a second (8 every 0.2s). Slow, but dodge teleports. In your zone it fills the zone.',
  run(ctx) {
    const me = { x: ctx.w * 0.3, y: ctx.cy };
    caster(ctx, me);
    ctx.onFrame(() => { const c = ctx.casterAt(); me.x = c.x; me.y = c.y; });
    const a = { x: ctx.w * 0.3 + 90, y: ctx.cy - 30 };
    const b = { x: ctx.w * 0.55, y: ctx.cy + 20 };
    dummy(ctx, a); dummy(ctx, b);
    const zone = { x: ctx.w * 0.78, y: ctx.cy };
    const z1 = { x: zone.x - 60, y: zone.y + 50 };
    const z2 = { x: zone.x + 90, y: zone.y - 40 };
    dummy(ctx, z1); dummy(ctx, z2);
    const slashes: Slash[] = [];
    const rings: Ring[] = [];
    fxLayer(ctx, slashes, rings);
    zoneLayer(ctx, () => zone, () => Math.hypot(me.x - zone.x, me.y - zone.y) <= ZONE_R);

    const storm = { until: -1, tick: 0, slash: 0, inZone: false };
    const ge = ctx.adopt(ctx.scene.add.graphics().setDepth(4));
    ctx.onFrame((_d, e) => {
      ge.clear();
      if (e >= storm.until) return;
      const c = storm.inZone ? { x: zone.x, y: zone.y, r: ZONE_R } : { x: me.x, y: me.y, r: 150 };
      drawStormEdge(ge, c.x, c.y, c.r, e / 1000, GREEN, 1);
      while (e - storm.slash >= 55) {
        storm.slash += 55;
        const ang = Math.random() * Math.PI;
        const d = Math.random() * c.r * 0.8;
        const pa = Math.random() * Math.PI * 2;
        const mx = c.x + Math.cos(pa) * d, my = c.y + Math.sin(pa) * d;
        const L = 40 + Math.random() * 50;
        slashes.push({ ax: mx - Math.cos(ang) * L, ay: my - Math.sin(ang) * L, bx: mx + Math.cos(ang) * L, by: my + Math.sin(ang) * L, born: e, ms: 260, w: 7 });
      }
      while (e - storm.tick >= 200) {
        storm.tick += 200;
        for (const f of storm.inZone ? [z1, z2] : [a, b]) {
          if (Math.hypot(f.x - c.x, f.y - c.y) <= c.r + 8) num(ctx, f.x + (Math.random() * 16 - 8), f.y - 26, 8);
        }
      }
    });

    const start = (at: number, inZone: boolean): void => ctx.at(at, () => {
      storm.until = at + 5000; storm.tick = at; storm.slash = at; storm.inZone = inZone;
    });
    // Around you: crawl at 35% speed, then a teleport dodge carries the storm onto the second dummy.
    start(400, false);
    ctx.at(600, () => ctx.glideCaster({ to: { x: ctx.w * 0.3 + 25, y: ctx.cy + 10 }, ms: 2000, ease: 'linear' }));
    ctx.at(2800, () => {
      const from = ctx.casterAt();
      const to = { x: b.x - 40, y: b.y + 30 };
      slashes.push({ ax: from.x, ay: from.y, bx: to.x, by: to.y, born: 2800, ms: 260, w: 8 });
      rings.push({ x: to.x, y: to.y, r: 34, born: 2800, ms: 320, col: GREEN });
      ctx.moveCaster(to.x, to.y);
    });
    // Cast from inside the zone: the storm fills the zone and stays there.
    ctx.at(5800, () => ctx.glideCaster({ to: { x: zone.x - 20, y: zone.y }, ms: 900, ease: 'out' }));
    start(7000, true);
  },
};

// ══ Passive — Split ════════════════════════════════════════════════════

export const split: PreviewScript = {
  duration: 9000,
  scale: 0.9,
  bodyTexture: 'quantum-body',
  caption: 'Passive — once every 8s the first shot that would hit you passes through you, cut in half around it',
  run(ctx) {
    const me = { x: ctx.w * 0.4, y: ctx.cy };
    caster(ctx, me);
    const shooter = { x: ctx.w * 0.88, y: ctx.cy };
    dummy(ctx, shooter);
    const splits: { born: number; ang: number }[] = [];
    const g = ctx.adopt(ctx.scene.add.graphics().setDepth(13));
    ctx.onFrame((_d, e) => {
      g.clear();
      for (const s of splits) {
        const k = (e - s.born) / 500;
        if (k >= 0 && k < 1) drawSplit(g, me.x, me.y, s.ang, k, GREEN);
      }
    });
    const ready = { at: 0 };
    const shoot = (at: number): void => ctx.at(at, () => {
      let hit = false;
      ctx.fly({
        texture: 'proj-fire', from: shooter, to: { x: -40, y: me.y }, speed: 520, pierce: true,
      });
      // The shot reaches the body ~ (shooter - me) / speed later.
      const reach = ((shooter.x - me.x) / 520) * 1000;
      ctx.at(at + reach, () => {
        if (at + reach >= ready.at) {
          ready.at = at + reach + 8000;
          splits.push({ born: at + reach, ang: Math.PI });
        } else hit = true;
        if (hit) num(ctx, me.x, me.y - 30, 10);
      });
    });
    // The first passes through; the second, 1.5s later, lands.
    shoot(600);
    shoot(2100);
  },
};

// ══ Passive — Two Sets of Five ═════════════════════════════════════════

export const twoSets: PreviewScript = {
  duration: 8000,
  scale: 0.9,
  bodyTexture: 'quantum-body',
  caption: 'Passive — right click flips all five keys between Splice\'s own and the loadout\'s; the zone keeps running',
  run(ctx) {
    const me = { x: ctx.w * 0.35, y: ctx.cy };
    caster(ctx, me);
    const zone = { x: ctx.w * 0.4, y: ctx.cy };
    zoneLayer(ctx, () => zone, () => true);
    const foe = { x: ctx.w * 0.8, y: ctx.cy };
    dummy(ctx, foe);
    const slashes: Slash[] = [];
    const rings: Ring[] = [];
    fxLayer(ctx, slashes, rings);
    // Splice's Click.
    ctx.at(700, () => {
      slashes.push({ ax: foe.x - 50, ay: foe.y - 60, bx: foe.x + 30, by: foe.y + 60, born: 700, ms: 320, w: 12 });
      num(ctx, foe.x, foe.y - 26, 20);
    });
    // The flip: the shift ring in the loadout element's colour.
    ctx.at(2200, () => rings.push({ x: me.x, y: me.y, r: 76, born: 2200, ms: 380, col: 0xff7a3d }));
    // The loadout's Click — Fire's real projectile — while the zone stays down.
    ctx.at(3000, () => ctx.fly({ texture: 'proj-fire', from: me, to: foe, speed: 520, onHit: () => num(ctx, foe.x, foe.y - 26, 12) }));
    ctx.at(4000, () => ctx.fly({ texture: 'proj-fire', from: me, to: foe, speed: 520, onHit: () => num(ctx, foe.x, foe.y - 26, 12) }));
    // And back.
    ctx.at(5400, () => rings.push({ x: me.x, y: me.y, r: 76, born: 5400, ms: 380, col: GREEN }));
    ctx.at(6100, () => {
      slashes.push({ ax: foe.x - 60, ay: foe.y + 40, bx: foe.x + 50, by: foe.y - 50, born: 6100, ms: 320, w: 12 });
      num(ctx, foe.x, foe.y - 26, 20);
    });
  },
};

// ══ Passive — Entangled ════════════════════════════════════════════════

export const entangled: PreviewScript = {
  duration: 7000,
  scale: 0.9,
  bodyTexture: 'quantum-body',
  caption: 'Passive — each loadout key is one entangled element\'s ability for that key; what they leave keeps working',
  run(ctx) {
    const me = { x: ctx.w * 0.25, y: ctx.cy };
    caster(ctx, me);
    const foe = { x: ctx.w * 0.78, y: ctx.cy };
    dummy(ctx, foe);
    const rings: Ring[] = [];
    fxLayer(ctx, [], rings);
    // Click (Fire) then E (Water): one body, a ring for each element change.
    ctx.at(500, () => rings.push({ x: me.x, y: me.y, r: 76, born: 500, ms: 380, col: 0xff7a3d }));
    ctx.at(700, () => ctx.fly({ texture: 'proj-fire', from: me, to: foe, speed: 520, onHit: () => num(ctx, foe.x, foe.y - 26, 12) }));
    ctx.at(2400, () => rings.push({ x: me.x, y: me.y, r: 76, born: 2400, ms: 380, col: 0x4aa8ff }));
    ctx.at(2600, () => ctx.fly({ texture: 'proj-water', from: me, to: foe, speed: 480, onHit: () => num(ctx, foe.x, foe.y - 26, 10) }));
    ctx.at(4200, () => rings.push({ x: me.x, y: me.y, r: 76, born: 4200, ms: 380, col: 0xff7a3d }));
    ctx.at(4400, () => ctx.fly({ texture: 'proj-fire', from: me, to: foe, speed: 520, onHit: () => num(ctx, foe.x, foe.y - 26, 12) }));
  },
};

// ══ Passive — Quantum Instability ══════════════════════════════════════

export const instability: PreviewScript = {
  duration: 12000,
  scale: 0.9,
  bodyTexture: 'quantum-body',
  caption: 'Passive — 1 point a hit, 1% more damage taken per point, capped at 50 and shed 1 per 2s',
  run(ctx) {
    const me = { x: ctx.w * 0.34, y: ctx.cy };
    caster(ctx, me);
    const shooter = { x: ctx.w * 0.88, y: ctx.cy };
    dummy(ctx, shooter);
    const s = { v: 0, decay: 0 };
    const meter = ctx.adopt(ctx.scene.add.graphics().setDepth(22));
    ctx.onFrame((delta) => {
      meter.clear();
      if (s.v > 0) {
        s.decay += delta;
        while (s.decay >= 2000 && s.v > 0) { s.decay -= 2000; s.v -= 1; }
      } else s.decay = 0;
      const x = me.x - 30, y = me.y - 46, w = 60, h = 6;
      meter.fillStyle(SP.dark, 0.9);
      meter.fillRect(x, y, w, h);
      meter.fillStyle(s.v >= 40 ? 0xff5577 : 0x7df9ff, 1);
      meter.fillRect(x, y, w * (s.v / 50), h);
    });
    const reach = ((shooter.x - me.x) / 520) * 1000;
    for (let i = 0; i < 12; i++) {
      const at = 500 + i * 380;
      ctx.at(at, () => ctx.fly({ texture: 'proj-fire', from: shooter, to: me, speed: 520 }));
      ctx.at(at + reach, () => {
        s.v = Math.min(50, s.v + 1);
        num(ctx, me.x, me.y - 26, 10 * (1 + s.v / 100));
      });
    }
  },
};
