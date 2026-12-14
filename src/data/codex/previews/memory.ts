import Phaser from 'phaser';
import { PreviewScript, PreviewCtx } from '../../../ui/AbilityPreview';
import {
  MEMORY, MemoryAvatar, MemoryFx, flashCone, latchedShard, rebirthLine, saltBall, saltBorder, saltPhantom,
  staticBubble, staticEcho, staticGlitch, staticRect, viewfinder, woundMark,
} from '../../../elements/kits/MemoryVisuals';
import { LENSES } from '../../../elements/kits/MemoryKit';

/**
 * Memory's showcases.
 *
 * Each loop fires the kit's own `MemoryFx` painters at the kit's numbers. The box's walls stand in
 * for the arena's: Rebirth's line runs to the edge of the box.
 */

// ── Kit numbers the loops replay ───────────────────────────────────────
const FLASH_CHARGE_MS = 3000;
const SPIN_MS = 2000;
const SNATCH_W = 22;
const SLICE_HALF_ANGLE = Phaser.Math.DegToRad(30);
const SLICE_SWEEP_MS = 240;
const SLICE_W = 14;
const SWEEP_RAD_PER_S = Math.PI * 1.5;
const REBIRTH_W = 40;
const ECHO_R = 20;
const TRAUMA_MS = 5000;
const SALT_SPEED = 950;
const SALT_R = 7;

// ── Staging ───────────────────────────────────────────────────────────

function fxOf(ctx: PreviewCtx): MemoryFx {
  return ctx.capture(() => new MemoryFx(ctx.scene, ctx.tint).setSink(ctx.sink));
}

/** The gentleman's rig, or null when a skin has replaced the character. */
function gent(av: unknown): MemoryAvatar | null {
  return av instanceof MemoryAvatar ? av : null;
}

const hex = (c: number): string => `#${c.toString(16).padStart(6, '0')}`;

function label(ctx: PreviewCtx, x: number, y: number, color: string, size = 11): Phaser.GameObjects.Text {
  return ctx.adopt(ctx.scene.add.text(x, y, '', {
    fontSize: `${size}px`, fontFamily: 'Arial Black', color,
  }).setOrigin(0.5).setDepth(19));
}

function float(ctx: PreviewCtx, x: number, y: number, text: string, color: number, size = 11): void {
  const t = ctx.adopt(ctx.scene.add.text(x, y, text, {
    fontSize: `${size}px`, fontFamily: 'Arial Black', color: hex(color), stroke: '#0d0b12', strokeThickness: 3,
  }).setOrigin(0.5).setDepth(19));
  ctx.scene.tweens.add({ targets: t, y: y - 16, alpha: 0, duration: 900 });
}

/** A training dummy that can be moved; returns its live position. */
function dummy(ctx: PreviewCtx, start: { x: number; y: number }): { x: number; y: number } {
  const at = { ...start };
  const g = ctx.adopt(ctx.scene.add.graphics().setDepth(4));
  ctx.onFrame(() => {
    g.clear();
    g.fillStyle(0x2b2f3d, 1); g.fillCircle(at.x, at.y, 17);
    g.fillStyle(0x3c4254, 1); g.fillCircle(at.x, at.y, 13);
    g.fillStyle(0x8e97ad, 0.9); g.fillCircle(at.x - 5, at.y - 4, 3.2); g.fillCircle(at.x + 5, at.y - 4, 3.2);
  });
  return at;
}

function stand(ctx: PreviewCtx): MemoryAvatar | null {
  const av = gent(ctx.useAvatar(() => new MemoryAvatar(ctx.scene, ctx.tint)));
  av?.setFacing(ctx.aim);
  return av;
}

/** A camera flash at `to` from the caster, down the given lens; `onHit` as it lands. */
function snap(ctx: PreviewCtx, to: { x: number; y: number }, lens: number, onHit: () => void): void {
  const fx = fxOf(ctx);
  const c = ctx.casterAt();
  const ang = Math.atan2(to.y - c.y, to.x - c.x);
  const L = LENSES[lens];
  fx.cameraFlash(c.x + Math.cos(ang) * 22, c.y + Math.sin(ang) * 22, ang, L.half, L.range);
  fx.flashHit(to.x, to.y);
  onHit();
}

// ══ PASSIVE ════════════════════════════════════════════════════════════

export const guilt: PreviewScript = {
  duration: 4600,
  scale: 0.85,
  caption: 'Guilt — every hit an enemy takes makes every hit after it 1% worse, for the rest of the match',
  run(ctx) {
    const av = stand(ctx);
    const victim = dummy(ctx, { x: ctx.cx + 170, y: ctx.cy });
    const readout = label(ctx, ctx.w * 0.5, 14, hex(MEMORY.staticHi), 11);
    const stacks = label(ctx, victim.x, victim.y + 34, hex(0xff8aa0), 11);
    let n = 0;
    for (let i = 0; i < 8; i++) {
      ctx.at(300 + i * 480, () => {
        av?.play('punch', 0, 160);
        snap(ctx, victim, 1, () => {
          const dmg = 6 * (1 + 0.01 * n);
          n++;
          float(ctx, victim.x, victim.y - 30, `-${dmg.toFixed(2)}`, MEMORY.staticHi);
          stacks.setText(`GUILT ×${n}  (+${n}%)`);
        });
        readout.setText(i < 4 ? 'a stack for every hit taken' : 'each one makes the next hit bigger — no cap, no fading');
      });
    }
  },
};

// ══ Click — Forget ═════════════════════════════════════════════════════

export const forget: PreviewScript = {
  duration: 9000,
  scale: 0.75,
  caption: 'Click — stand still 3s, then the flash fills the cone: damage, a stun and static. Right click swaps lens',
  run(ctx) {
    const av = stand(ctx);
    const victim = dummy(ctx, { x: ctx.cx + 170, y: ctx.cy });
    const readout = label(ctx, ctx.w * 0.5, 14, hex(MEMORY.staticHi), 11);
    const g = ctx.adopt(ctx.scene.add.graphics().setDepth(9));
    let latched = 0;
    let lens = 1;
    let chargeAt = -1;
    const angs = [Math.PI - 0.5, Math.PI + 0.5, Math.PI];
    const CHARGE = FLASH_CHARGE_MS * 0.5;
    ctx.onFrame((_dt, e) => {
      const t = e / 1000;
      g.clear();
      for (let i = 0; i < latched; i++) latchedShard(g, ctx.tint, victim.x, victim.y, 17, angs[i], t + i, 1);
      if (chargeAt >= 0) {
        const c = ctx.casterAt();
        const L = LENSES[lens];
        const k = Math.min(1, (e - chargeAt) / CHARGE);
        flashCone(g, ctx.tint, c.x + 22, c.y - 2, 0, L.half, Math.min(L.range, ctx.w * 0.6), k, 0.9);
        av?.setShot(0, k);
      } else av?.setShot(null);
    });
    const shot = (at: number, l: number, text: string, after: string): void => {
      ctx.at(at, () => {
        lens = l;
        av?.setLens(l);
        av?.setHold('gun', 0);
        chargeAt = at;
        readout.setText(text);
      });
      ctx.at(at + CHARGE, () => {
        chargeAt = -1;
        av?.setHold(null);
        av?.play('punch', 0, 160);
        snap(ctx, victim, l, () => {
          float(ctx, victim.x, victim.y - 30, `-${LENSES[l].dmg}  STUN ${(LENSES[l].stunMs / 1000).toFixed(1)}s`, MEMORY.staticHi);
          latched = Math.min(3, latched + 1);
        });
        readout.setText(after);
      });
    };
    shot(300, 1, 'Standard lens — hold still while it charges (shown at 2× speed)', '18 damage, 1s stun, one stack of static');
    shot(2400, 0, 'Right click: Wide lens — a big cone, a light hit', '10 damage, 0.5s stun — two stacks: their health is static');
    shot(4500, 2, 'Right click: Zoom lens — a thin cone that reaches far', '30 damage, 1.7s stun — three stacks: their cooldowns are static');
    ctx.at(7800, () => {
      const fx = fxOf(ctx);
      for (let i = 0; i < latched; i++) fx.shardBreak(victim.x + Math.cos(angs[i]) * 22, victim.y + Math.sin(angs[i]) * 22);
      latched = 0;
      readout.setText('after 5s the static fades');
    });
  },
};

// ══ E — Memory Snatch ══════════════════════════════════════════════════

export const snatch: PreviewScript = {
  duration: 4600,
  scale: 0.75,
  caption: 'E — spin the cane for 2s, then a static beam that splits into a cone. It takes back the time their abilities sat ready',
  run(ctx) {
    const av = stand(ctx);
    const fx = fxOf(ctx);
    const main = dummy(ctx, { x: ctx.cx + 230, y: ctx.cy });
    const side = dummy(ctx, { x: ctx.cx + 190, y: ctx.cy + 95 });
    const readout = label(ctx, ctx.w * 0.5, 14, hex(MEMORY.staticHi), 11);
    ctx.at(200, () => { av?.setSpin(true); av?.setHold('charge', 0); readout.setText('2s of spinning, at 40% speed'); });
    ctx.at(200 + SPIN_MS, () => {
      av?.setSpin(false);
      av?.setHold(null);
      av?.play('sweep', 0);
      const c = ctx.casterAt();
      const len = 280;
      fx.snatchBeam(c.x + 16, c.y, c.x + len, c.y, SNATCH_W);
      fx.snatchSlice(c.x + 16, c.y, 0, -SLICE_HALF_ANGLE, len, SLICE_SWEEP_MS, SLICE_W);
      fx.snatchSlice(c.x + 16, c.y, 0, SLICE_HALF_ANGLE, len, SLICE_SWEEP_MS, SLICE_W);
      fx.snatchHit(main.x, main.y, true);
      float(ctx, main.x, main.y - 30, '-20  FORGOTTEN', MEMORY.staticHi, 12);
      fx.timeSteal(main.x, main.y, () => ctx.casterAt(), 7);
      readout.setText('the beam: their ready abilities restart — yours lose the time they sat ready');
    });
    ctx.at(200 + SPIN_MS + SLICE_SWEEP_MS, () => {
      fx.snatchHit(side.x, side.y, false);
      float(ctx, side.x, side.y - 30, '-9  +2s', MEMORY.staticMid);
      fx.timeSteal(side.x, side.y, () => ctx.casterAt(), 2);
    });
    ctx.at(200 + SPIN_MS + 900, () => {
      const c = ctx.casterAt();
      float(ctx, c.x, c.y - 52, '-7.0s', MEMORY.staticHi, 12);
      readout.setText('the slices: their ready abilities locked 2s, yours −2s');
    });
  },
};

// ══ R — Practice ════════════════════════════════════════════════════════

export const rebirth: PreviewScript = {
  duration: 4400,
  scale: 0.75,
  caption: 'R — a white line sweeps round the cursor; Click strikes it. Every strike adds 4 damage for the rest of the match',
  run(ctx) {
    const av = stand(ctx);
    const fx = fxOf(ctx);
    const victim = dummy(ctx, { x: ctx.cx + 200, y: ctx.cy - 40 });
    const readout = label(ctx, ctx.w * 0.5, 14, hex(MEMORY.white), 11);
    const pivot = { x: ctx.cx + 140, y: ctx.cy + 40 };
    const g = ctx.adopt(ctx.scene.add.graphics().setDepth(9.5));
    const target = Math.atan2(victim.y - pivot.y, victim.x - pivot.x);
    let ang = target - SWEEP_RAD_PER_S * 1.6;
    let sweeping = false;
    const trail: { x0: number; y0: number; x1: number; y1: number }[] = [];
    const chord = (a: number) => {
      const L = Math.max(ctx.w, ctx.h) * 1.5;
      return { x0: pivot.x - Math.cos(a) * L, y0: pivot.y - Math.sin(a) * L, x1: pivot.x + Math.cos(a) * L, y1: pivot.y + Math.sin(a) * L };
    };
    ctx.onFrame((dt, e) => {
      g.clear();
      if (!sweeping) return;
      trail.push(chord(ang));
      if (trail.length > 5) trail.shift();
      ang += SWEEP_RAD_PER_S * dt / 1000;
      rebirthLine(g, ctx.tint, pivot.x, pivot.y, chord(ang), trail, e / 1000, 1);
    });
    ctx.at(300, () => { sweeping = true; av?.play('raise', -Math.PI / 2, 380); readout.setText('the line sweeps round your cursor'); });
    ctx.at(1900, () => {
      sweeping = false;
      g.clear();
      const e = chord(target);
      fx.rebirthBeam(e.x0, e.y0, e.x1, e.y1, REBIRTH_W);
      fx.rebirthHit(victim.x, victim.y);
      float(ctx, victim.x, victim.y - 30, '-24', MEMORY.white, 12);
      readout.setText('click: 24 damage along the line');
    });
    ctx.at(2400, () => float(ctx, ctx.cx, ctx.cy - 60, 'PRACTICE +4', MEMORY.white, 11));
    ctx.at(2700, () => readout.setText('every strike adds 4 damage to the next — for the rest of the match'));
  },
};

// ══ F — Repression ═════════════════════════════════════════════════════

export const repression: PreviewScript = {
  duration: 9200,
  scale: 0.7,
  caption: 'F — drag a frame; 5s in it are recorded, then play back as static copies — their casts at your cursor, summons become glitches',
  run(ctx) {
    const av = stand(ctx);
    const fx = fxOf(ctx);
    const caster = ctx.casterAt();
    const foe = dummy(ctx, { x: ctx.cx + 170, y: ctx.cy - 40 });
    const readout = label(ctx, ctx.w * 0.5, 14, hex(MEMORY.grey), 11);
    const cursor = { x: ctx.cx + 150, y: ctx.cy + 110 };
    const rect = { x: caster.x - 40, y: ctx.cy - 110, w: 300, h: 190 };
    const summon = { x: ctx.cx + 60, y: ctx.cy + 40 };
    const path = (k: number) => ({ x: ctx.cx + 170 - 50 * Math.sin(k * Math.PI), y: ctx.cy - 40 + 40 * Math.sin(k * Math.PI * 2) });
    const g = ctx.adopt(ctx.scene.add.graphics().setDepth(9));
    const REC = 2600;
    const DRAG = 700;
    const T0 = 1100;
    let dragAt = -1;
    let recAt = -1;
    let playAt = -1;
    ctx.onFrame((_dt, e) => {
      const t = e / 1000;
      g.clear();
      g.lineStyle(1.5, 0xffffff, 0.8);
      g.strokeCircle(cursor.x, cursor.y, 7);
      if (playAt < 0) {
        // A summon standing in the field, in its owner's colour.
        g.fillStyle(0xff6a2a, 0.9); g.fillCircle(summon.x, summon.y, 9);
        g.fillStyle(0xffffff, 0.9); g.fillCircle(summon.x - 3, summon.y - 2, 2); g.fillCircle(summon.x + 3, summon.y - 2, 2);
      }
      if (dragAt >= 0 && recAt < 0) {
        const k = Math.min(1, (e - dragAt) / DRAG);
        viewfinder(g, ctx.tint, rect.x, rect.y, Math.max(20, rect.w * k), Math.max(20, rect.h * k), 'frame', 0, t, 0.95);
      }
      if (recAt >= 0 && playAt < 0) {
        const k = (e - recAt) / REC;
        viewfinder(g, ctx.tint, rect.x, rect.y, rect.w, rect.h, 'rec', k, t, 0.95);
        const p = path(Math.min(1, k));
        foe.x = p.x; foe.y = p.y;
      }
      if (playAt >= 0 && e - playAt < REC) {
        const k = (e - playAt) / REC;
        viewfinder(g, ctx.tint, rect.x, rect.y, rect.w, rect.h, 'play', k, t, 0.9);
        const p = path(k);
        staticEcho(g, ctx.tint, p.x, p.y, ECHO_R, 0xff6a2a, Math.atan2(cursor.y - p.y, cursor.x - p.x), t, 0.92);
        staticEcho(g, ctx.tint, caster.x, caster.y + 34, ECHO_R, MEMORY.slate, 0, t, 0.92, true);
        staticGlitch(g, ctx.tint, summon.x, summon.y, 0xff6a2a, Math.atan2(foe.y - summon.y, foe.x - summon.x), t, 1, 3);
      }
    });
    ctx.at(200, () => { dragAt = 200; readout.setText('F, then drag a frame over the fight'); });
    ctx.at(T0, () => {
      recAt = T0;
      av?.play('punch', 0);
      fx.shutter(caster.x + 22, caster.y);
      readout.setText('5s of everything in frame is recorded (shown at half length)');
    });
    ctx.at(T0 + 900, () => fx.echoBurst(caster.x, caster.y, 30, 0xff6a2a));
    ctx.at(T0 + 1800, () => { av?.play('punch', 0, 160); snap(ctx, foe, 1, () => float(ctx, foe.x, foe.y - 30, '-18', MEMORY.staticHi)); });
    const P0 = T0 + REC + 100;
    ctx.at(P0, () => {
      playAt = P0;
      fx.echoBurst(summon.x, summon.y, 26, 0xff6a2a);
      readout.setText('playback: their copy, your copy (in its hat) — and the summon is a glitch now');
    });
    ctx.at(P0 + 900, () => {
      const p = path(900 / REC);
      fx.echoLine(p.x, p.y, cursor.x, cursor.y, 10, 0xff6a2a);
      fx.echoBurst(cursor.x, cursor.y, 22, 0xff6a2a);
    });
    [1300, 2200].forEach((d) => ctx.at(P0 + d, () => {
      fx.echoBolt(summon.x, summon.y, Math.atan2(foe.y - summon.y, foe.x - summon.x), 0xff6a2a);
      fx.shardHit(foe.x, foe.y);
    }));
    ctx.at(P0 + 1800, () => {
      const L = LENSES[1];
      fx.cameraFlash(caster.x + 16, caster.y + 34, 0, L.half, L.range * 0.6);
      readout.setText('your copy flashes again, right when you did');
    });
  },
};

// ══ Q — Trauma ═════════════════════════════════════════════════════════

export const trauma: PreviewScript = {
  duration: 9600,
  scale: 0.85,
  caption: 'Q — a 5s red window. Afterwards they take 5% of everything they took in it, every second, for the rest of the match',
  run(ctx) {
    const av = stand(ctx);
    const fx = fxOf(ctx);
    const victim = dummy(ctx, { x: ctx.cx + 170, y: ctx.cy });
    const readout = label(ctx, ctx.w * 0.5, 14, hex(MEMORY.redHot), 11);
    const g = ctx.adopt(ctx.scene.add.graphics().setDepth(9));
    let wounded = -1;
    ctx.onFrame((_dt, e) => {
      g.clear();
      if (wounded >= 0) woundMark(g, ctx.tint, victim.x + 20, victim.y - 30, (e - wounded) / 1000, 1);
    });
    ctx.at(300, () => {
      const c = ctx.casterAt();
      fx.traumaPulse(c.x, c.y);
      av?.play('raise', -Math.PI / 2, 520);
      readout.setText('5s: everything they take is remembered');
    });
    ctx.onFrame((_dt, e) => {
      if (e > 300 && e < 300 + TRAUMA_MS) av?.setAura('red', (e - 300) / TRAUMA_MS);
      else av?.setAura(null);
    });
    [700, 1500, 2300, 3100, 3900].forEach((t) => ctx.at(t, () => {
      av?.play('punch', 0);
      fx.snatchHit(victim.x, victim.y, false);
      float(ctx, victim.x, victim.y - 30, '-20', MEMORY.staticHi);
    }));
    ctx.at(300 + TRAUMA_MS, () => {
      fx.traumaSeal(victim.x, victim.y);
      float(ctx, victim.x, victim.y - 40, 'TRAUMA  100 taken', MEMORY.redHot, 12);
      wounded = 300 + TRAUMA_MS;
      readout.setText('5% of 100 — 5 a second, forever');
    });
    for (let i = 1; i <= 4; i++) {
      ctx.at(300 + TRAUMA_MS + i * 1000, () => {
        fx.traumaTick(victim.x, victim.y);
        float(ctx, victim.x, victim.y - 30, '-5', MEMORY.red);
      });
    }
  },
};

// ══ Upgraded ═══════════════════════════════════════════════════════════

/** E+ Shutdown: the snatch, and red-gold sparks of ultimate charge pulled out of both of them. */
export const snatchUpgraded: PreviewScript = {
  duration: 4800,
  scale: 0.75,
  caption: 'E+ Shutdown — the snatch steals ultimate charge too: a slice a little, the beam a lot, more from a fuller bank',
  run(ctx) {
    const av = stand(ctx);
    const fx = fxOf(ctx);
    const main = dummy(ctx, { x: ctx.cx + 230, y: ctx.cy });
    const side = dummy(ctx, { x: ctx.cx + 190, y: ctx.cy + 95 });
    const readout = label(ctx, ctx.w * 0.5, 14, hex(MEMORY.bandLit), 11);
    ctx.at(200, () => { av?.setSpin(true); av?.setHold('charge', 0); readout.setText('spin the cane…'); });
    ctx.at(200 + SPIN_MS, () => {
      av?.setSpin(false);
      av?.setHold(null);
      av?.play('sweep', 0);
      const c = ctx.casterAt();
      const len = 280;
      fx.snatchBeam(c.x + 16, c.y, c.x + len, c.y, SNATCH_W);
      fx.snatchSlice(c.x + 16, c.y, 0, -SLICE_HALF_ANGLE, len, SLICE_SWEEP_MS, SLICE_W);
      fx.snatchSlice(c.x + 16, c.y, 0, SLICE_HALF_ANGLE, len, SLICE_SWEEP_MS, SLICE_W);
      fx.snatchHit(main.x, main.y, true);
      fx.ultSteal(main.x, main.y, () => ctx.casterAt(), 74);
      float(ctx, main.x, main.y - 30, '-74 ULT', MEMORY.redHot, 12);
      readout.setText('the beam: 14 + 30% of their bank (200 banked → 74)');
    });
    ctx.at(200 + SPIN_MS + SLICE_SWEEP_MS, () => {
      fx.snatchHit(side.x, side.y, false);
      fx.ultSteal(side.x, side.y, () => ctx.casterAt(), 21);
      float(ctx, side.x, side.y - 30, '-21 ULT', MEMORY.redHot);
    });
    ctx.at(200 + SPIN_MS + 900, () => {
      const c = ctx.casterAt();
      float(ctx, c.x, c.y - 56, '+95 ULT', MEMORY.bandLit, 12);
      readout.setText('a slice: 6 + 15% (100 banked → 21). All of it is banked as yours');
    });
  },
};

/** R+ Brain Drain: the strike, then what it took dragged out of them and into the hat. */
export const rebirthUpgraded: PreviewScript = {
  duration: 4600,
  scale: 0.75,
  caption: 'R+ Brain Drain — a strike seals their passives for 8s and drains what their kit has built up, pulled out of them into you',
  run(ctx) {
    stand(ctx);
    const fx = fxOf(ctx);
    const victim = dummy(ctx, { x: ctx.cx + 210, y: ctx.cy - 20 });
    const readout = label(ctx, ctx.w * 0.5, 14, hex(MEMORY.white), 11);
    ctx.at(400, () => {
      const L = Math.max(ctx.w, ctx.h);
      fx.rebirthBeam(victim.x - L, victim.y + L * 0.2, victim.x + L, victim.y - L * 0.2, REBIRTH_W);
      fx.rebirthHit(victim.x, victim.y);
      float(ctx, victim.x, victim.y - 30, '-24  SEALED', MEMORY.white, 12);
      readout.setText('the strike seals their passives for 8s…');
    });
    ctx.at(800, () => {
      fx.brainDrain(victim.x, victim.y, () => ctx.casterAt());
      readout.setText('…and drains part of what their kit built up');
    });
    ['−3 HEAT', '−40% CHARGE'].forEach((text, i) => ctx.at(950 + i * 180, () => {
      const t = label(ctx, victim.x, victim.y - 34 + i * 12, hex(MEMORY.staticHi), 11);
      t.setText(text);
      const sx = t.x;
      const sy = t.y;
      let el = 0;
      ctx.onFrame((dt) => {
        if (!t.active || el > 950) return;
        el += dt;
        const k = Math.min(1, el / 950);
        const e = k * k * k;
        const c = ctx.casterAt();
        t.setPosition(sx + (c.x - sx) * e, sy + (c.y - 34 - sy) * e - Math.sin(e * Math.PI) * 26);
        t.setScale(1 - 0.65 * e);
        t.setAlpha(k < 0.85 ? 1 : (1 - k) / 0.15);
      });
    }));
  },
};

/** F+ Unforgettable: a copy walks out and back; the next recording copies it as well. */
export const repressionUpgraded: PreviewScript = {
  duration: 7600,
  scale: 0.75,
  caption: 'F+ Unforgettable — copies last 8s, playing the tape back; a recording films the copies too, up to 10',
  run(ctx) {
    const av = stand(ctx);
    const fx = fxOf(ctx);
    const readout = label(ctx, ctx.w * 0.5, 14, hex(MEMORY.grey), 11);
    const cursor = { x: ctx.cx + 200, y: ctx.cy + 90 };
    const pathA = (k: number) => ({ x: ctx.cx + 220 - 70 * Math.sin(k * Math.PI), y: ctx.cy - 60 + 40 * Math.sin(k * Math.PI * 2) });
    const pathB = (k: number) => ({ x: ctx.cx + 120 + 60 * Math.cos(k * Math.PI), y: ctx.cy + 20 - 50 * Math.sin(k * Math.PI) });
    const g = ctx.adopt(ctx.scene.add.graphics().setDepth(9));
    const LEG = 1600;
    const copies: { at: number; path: (k: number) => { x: number; y: number }; color: number }[] = [];
    // Forward, then back again: a triangle wave over the recording.
    const walk = (el: number) => { const p = (el % (2 * LEG)) / LEG; return p <= 1 ? p : 2 - p; };
    ctx.onFrame((_dt, e) => {
      g.clear();
      g.lineStyle(1.5, 0xffffff, 0.8);
      g.strokeCircle(cursor.x, cursor.y, 7);
      for (const c of copies) {
        if (e < c.at || e > c.at + LEG * 2.6) continue;
        const p = c.path(walk(e - c.at));
        staticEcho(g, ctx.tint, p.x, p.y, ECHO_R, c.color, Math.atan2(cursor.y - p.y, cursor.x - p.x), e / 1000, 0.92);
      }
    });
    ctx.at(200, () => {
      copies.push({ at: 200, path: pathA, color: 0xff6a2a });
      fx.repressMark(pathA(0).x, pathA(0).y, false);
      readout.setText('a copy walks the recording, then walks it back — 8s in all');
    });
    ctx.at(200 + LEG, () => readout.setText('…and back again, still clicking'));
    ctx.at(200 + LEG * 1.2, () => {
      av?.setAura('grey');
      const c = ctx.casterAt();
      fx.repressMark(c.x, c.y, true);
      readout.setText('record again while it walks: the copy is recorded too');
    });
    ctx.at(200 + LEG * 2.6, () => {
      av?.setAura(null);
      copies.push({ at: 200 + LEG * 2.6, path: pathA, color: 0xff6a2a });
      copies.push({ at: 200 + LEG * 2.6, path: pathB, color: 0xff6a2a });
      fx.repressMark(pathB(0).x, pathB(0).y, false);
      readout.setText('two copies now — a copy of them, and a copy of the copy. Up to 10');
    });
    [900, 2900, 4900, 5600].forEach((t) => ctx.at(t, () => {
      fx.echoBurst(cursor.x, cursor.y, 22, 0xff6a2a);
    }));
  },
};

/** Q+ Salt in the Wound: the walls in red static, phantoms shouting static, balls of it thrown hard. */
export const traumaUpgraded: PreviewScript = {
  duration: 6200,
  scale: 0.85,
  caption: 'Q+ Salt in the Wound — for the 5s window, phantoms in red static along the walls shout at them and throw static balls (12 each)',
  run(ctx) {
    const av = stand(ctx);
    const fx = fxOf(ctx);
    const victim = dummy(ctx, { x: ctx.cx + 150, y: ctx.cy + 10 });
    const readout = label(ctx, ctx.w * 0.5, 30, hex(MEMORY.redHot), 11);
    const g = ctx.adopt(ctx.scene.add.graphics().setDepth(9));
    const START = 300;
    const inset = 26;
    const phantoms = [
      { x: inset, y: ctx.h * 0.3, color: 0xff6a2a, seed: 0.3 },
      { x: ctx.w * 0.5, y: inset, color: 0x3a8cff, seed: 1.9 },
      { x: ctx.w - inset, y: ctx.h * 0.25, color: 0x55d66b, seed: 3.4 },
      { x: ctx.w - inset, y: ctx.h * 0.8, color: 0xffe24a, seed: 5.2 },
      { x: ctx.w * 0.3, y: ctx.h - inset, color: 0x8a5cff, seed: 6.6 },
    ];
    const throws = new Map<number, number>();
    const balls: { x: number; y: number; vx: number; vy: number; trail: { x: number; y: number }[]; done: boolean }[] = [];
    ctx.onFrame((dt, e) => {
      g.clear();
      const on = e > START && e < START + TRAUMA_MS;
      if (on) {
        const a = Math.min(1, (e - START) / 300, (START + TRAUMA_MS - e) / 300);
        saltBorder(g, ctx.tint, 0, 0, ctx.w, ctx.h, 20, e / 1000, a * 0.85);
        phantoms.forEach((ph, i) => {
          const aim = Math.atan2(victim.y - ph.y, victim.x - ph.x);
          const tk = (e - (throws.get(i) ?? -1e9)) / 420;
          saltPhantom(g, ctx.tint, ph.x, ph.y, ph.color, aim, e / 1000, a, tk >= 0 && tk < 1 ? tk : 0, ph.seed);
          // Each one shouts for a beat, every couple of seconds.
          if ((e - START + i * 380) % 1900 < 800) {
            const bx = Phaser.Math.Clamp(ph.x + Math.sign(ctx.cx - ph.x) * 40, 36, ctx.w - 36);
            const by = Phaser.Math.Clamp(ph.y + Math.sign(ctx.cy - ph.y) * 32 - 20, 18, ctx.h - 18);
            staticBubble(g, ctx.tint, bx, by, 54, 22, ph.x, ph.y, e / 1000, a, ph.seed * 5);
          }
        });
      }
      for (const b of balls) {
        if (b.done) continue;
        b.trail.push({ x: b.x, y: b.y });
        if (b.trail.length > 7) b.trail.shift();
        b.x += b.vx * dt / 1000;
        b.y += b.vy * dt / 1000;
        if (Phaser.Math.Distance.Between(b.x, b.y, victim.x, victim.y) < SALT_R + 17) {
          b.done = true;
          fx.saltBurst(b.x, b.y);
          float(ctx, victim.x, victim.y - 30, '-12', MEMORY.redHot, 12);
          continue;
        }
        saltBall(g, ctx.tint, b.x, b.y, b.trail, SALT_R, e / 1000);
      }
    });
    ctx.at(START, () => {
      const c = ctx.casterAt();
      fx.traumaPulse(c.x, c.y);
      av?.play('raise', -Math.PI / 2, 520);
      for (const ph of phantoms) fx.phantomRise(ph.x, ph.y);
      readout.setText('the walls fill with red static — and the phantoms in it');
    });
    ctx.onFrame((_dt, e) => {
      if (e > START && e < START + TRAUMA_MS) av?.setAura('red', (e - START) / TRAUMA_MS);
      else av?.setAura(null);
    });
    [700, 1150, 1600, 2300, 2750, 3200, 3700, 4400].forEach((t, n) => ctx.at(t, () => {
      const i = n % phantoms.length;
      const ph = phantoms[i];
      throws.set(i, t);
      const ang = Math.atan2(victim.y - ph.y, victim.x - ph.x);
      ctx.at(t + 170, () => balls.push({
        x: ph.x + Math.cos(ang) * 22, y: ph.y + Math.sin(ang) * 22,
        vx: Math.cos(ang) * SALT_SPEED * 0.6, vy: Math.sin(ang) * SALT_SPEED * 0.6, trail: [], done: false,
      }));
    }));
    ctx.at(1900, () => readout.setText('static balls, thrown hard: 12 each (shown at 0.6× speed)'));
    ctx.at(START + TRAUMA_MS, () => {
      for (const ph of phantoms) fx.phantomFade(ph.x, ph.y, ph.color);
      fx.traumaSeal(victim.x, victim.y);
      readout.setText('and every ball that landed is in the wound');
    });
  },
};
