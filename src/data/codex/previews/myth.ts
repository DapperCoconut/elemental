import Phaser from 'phaser';
import { MythCrowd } from '../../../elements/kits/MythCrowd';
import { PreviewScript, PreviewCtx } from '../../../ui/AbilityPreview';
import {
  GunKind, MYTH, MythAvatar, MythFx, cloud as paintCloud, gun as paintGun,
  jitter, rift as paintRift, shard as paintShard, spear as paintSpear, beyonder as paintBeyonder,
  star, voidDisc, lastStandAura, mythRealm, realmBolt, realmBrute, realmCaptive, realmLancer,
  realmSpearman, realmStalker, trapPortal, wormDisc,
} from '../../../elements/kits/MythVisuals';
import { creepingStone, eyeOfHorus, gazeCone, guardWall, mjolnir, statue, stoneShard, sunOrb } from '../../../elements/kits/MythArmsVisuals';

/**
 * Myth's showcases. The legends are Graphics the kit repaints every frame, so these loops keep the
 * same little records the kit keeps and paint with the real painters; one-shots go through a real
 * `MythFx` with a sticky sink. Final Destiny cannot put the box in first person (the view is the whole
 * screen), so its loop shows what everyone *else* sees, with the gun in the corner.
 */

/** The stands along the top and bottom of the window. */
const crowdRound = (ctx: PreviewCtx): MythCrowd => {
  const crowd = new MythCrowd(ctx.scene, ctx.tint, { x: 0, y: 26, right: ctx.w, bottom: ctx.h - 24, strip: true, stands: true }, 3);
  ctx.adopt(crowd.root);
  return crowd;
};

function fxOf(ctx: PreviewCtx): MythFx {
  return ctx.capture(() => new MythFx(ctx.scene, ctx.tint).setSink(ctx.sink));
}

interface Dummy { x: number; y: number; alive: boolean; stunUntil: number; hp: number }

function dummyAt(ctx: PreviewCtx, d: Dummy, depth = 5): void {
  const g = ctx.adopt(ctx.scene.add.graphics().setDepth(depth));
  ctx.onFrame((_d, elapsed) => {
    g.clear();
    if (!d.alive) return;
    g.fillStyle(0x2b2f3d, 1); g.fillCircle(d.x, d.y, 17);
    g.fillStyle(0x3c4254, 1); g.fillCircle(d.x, d.y, 13);
    g.fillStyle(0x8e97ad, 0.9); g.fillCircle(d.x - 5, d.y - 4, 3.2); g.fillCircle(d.x + 5, d.y - 4, 3.2);
    g.fillStyle(0x11131b, 1); g.fillCircle(d.x - 5.6, d.y - 4, 1.6); g.fillCircle(d.x + 4.4, d.y - 4, 1.6);
    if (elapsed < d.stunUntil) {
      for (let i = 0; i < 3; i++) {
        const a = elapsed / 160 + (i / 3) * Math.PI * 2;
        star(g, d.x + Math.cos(a) * 16, d.y - 24 + Math.sin(a) * 5, 3, 0xffcc55, 1, { points: 4, rot: a });
      }
    }
  });
}

function float(ctx: PreviewCtx, x: number, y: number, text: string, color: string, size = 11): void {
  const t = ctx.adopt(ctx.scene.add.text(x, y, text, {
    fontSize: `${size}px`, fontFamily: 'Arial Black', color,
  }).setOrigin(0.5).setDepth(24));
  ctx.scene.tweens.add({ targets: t, y: y - 16, alpha: 0, duration: 900 });
}

function label(ctx: PreviewCtx, x: number, y: number, color: string, size = 11): Phaser.GameObjects.Text {
  return ctx.adopt(ctx.scene.add.text(x, y, '', {
    fontSize: `${size}px`, fontFamily: 'Arial Black', color,
  }).setOrigin(0.5).setDepth(24));
}

const hex = (c: number): string => `#${c.toString(16).padStart(6, '0')}`;

/** The void rig, or null when a skin has replaced the character. */
function rig(av: unknown): MythAvatar | null {
  return av instanceof MythAvatar ? av : null;
}

/** Shards over the caster's head, from a counter the loop owns. */
function shardsOver(ctx: PreviewCtx, count: () => number, depth = 12): void {
  const g = ctx.adopt(ctx.scene.add.graphics().setDepth(depth));
  ctx.onFrame((_d, elapsed) => {
    g.clear();
    const c = ctx.casterAt();
    const n = count();
    for (let i = 0; i < n; i++) {
      paintShard(g, ctx.tint, c.x + (i - (n - 1) / 2) * 14, c.y - 46 + Math.sin(elapsed / 300 + i) * 2, 6, elapsed / 400 + i * 1.2, 0.95);
    }
  });
}

// ══ CLICK: Mjolnir ════════════════════════════════════════════════════

export const mjolnirThrow: PreviewScript = {
  duration: 7000,
  scale: 0.9,
  caption: 'Click: Mjolnir. Out through the cursor and back to your hand: 16 going, 10 coming home, and 10 of lightning to everyone else within 90px of a hit.',
  run(ctx) {
    const fx = fxOf(ctx);
    const av = ctx.useAvatar(() => new MythAvatar(ctx.scene, ctx.tint));
    av.setFacing(ctx.aim); rig(av)?.setHammer(true);
    const a: Dummy = { x: ctx.cx + 175, y: ctx.cy, alive: true, stunUntil: 0, hp: 100 };
    const b: Dummy = { x: ctx.cx + 215, y: ctx.cy + 48, alive: true, stunUntil: 0, hp: 100 };
    dummyAt(ctx, a); dummyAt(ctx, b);
    const readout = label(ctx, ctx.w * 0.5, 12, hex(MYTH.haze), 11);
    const g = ctx.adopt(ctx.scene.add.graphics().setDepth(9));
    let born = -1, side = 1, out = false, back = false;
    const strike = (n: number): void => {
      fx.thunder(a.x, a.y, 90); fx.arc(a.x, a.y, b.x, b.y);
      float(ctx, a.x, a.y - 32, `${n}`, '#ffb3aa', 12); float(ctx, b.x, b.y - 32, '10', hex(MYTH.starBlue), 11);
    };
    ctx.onFrame((_d, elapsed) => {
      g.clear();
      if (born < 0) return;
      const t = (elapsed - born) / 850, c = ctx.casterAt();
      if (t >= 1) { born = -1; rig(av)?.setHammer(true); return; }
      const u = Math.sin(t * Math.PI), bow = Math.sin(t * Math.PI * 2) * 52 * side;
      const x = c.x + 185 * u, y = c.y + bow;
      mjolnir(g, ctx.tint, x, y, elapsed / 45, 0.9, 1, 1, elapsed / 1000);
      if (!out && t > 0.4) { out = true; strike(16); }
      if (!back && t > 0.62) { back = true; strike(10); }
    });
    const hurl = (at: number, s: number) => ctx.at(at, () => { born = at; side = s; out = back = false; rig(av)?.setHammer(false); av.play('sweep', ctx.aim, 260); });
    ctx.at(200, () => readout.setText('it hits on the way out and on the way back'));
    hurl(700, 1); hurl(2300, -1);
    ctx.at(3600, () => readout.setText('each hit calls lightning onto everyone near it'));
    hurl(4000, 1); hurl(5400, -1);
  },
};

// ══ E: Excalibur ══════════════════════════════════════════════════════

export const excalibur: PreviewScript = {
  duration: 7600,
  scale: 0.9,
  caption: 'Hold E: Excalibur blocks everything in front of you for up to 2.5s. Let go: a flurry, 9 a cut, one more cut for every 12 blocked (8 at most).',
  run(ctx) {
    const fx = fxOf(ctx);
    const av = ctx.useAvatar(() => new MythAvatar(ctx.scene, ctx.tint));
    av.setFacing(ctx.aim);
    const d: Dummy = { x: ctx.cx + 150, y: ctx.cy, alive: true, stunUntil: 0, hp: 100 };
    dummyAt(ctx, d);
    const readout = label(ctx, ctx.w * 0.5, 12, hex(MYTH.gold), 11);
    const g = ctx.adopt(ctx.scene.add.graphics().setDepth(9));
    const shots: { x: number }[] = [];
    let up = -1, power = 0, clangAt = -999;
    ctx.onFrame((delta, elapsed) => {
      g.clear();
      const c = ctx.casterAt();
      if (up >= 0) guardWall(g, ctx.tint, c.x, c.y, ctx.aim, Phaser.Math.DegToRad(75), 1 - (elapsed - up) / 2500, power, Math.max(0, 1 - (elapsed - clangAt) / 200), elapsed / 1000);
      for (let i = shots.length - 1; i >= 0; i--) {
        const sh = shots[i]; sh.x -= 430 * delta / 1000;
        g.fillStyle(0xff6644, 1); g.fillCircle(sh.x, c.y, 6); g.fillStyle(0xffc9a8, 0.9); g.fillCircle(sh.x + 2, c.y - 1, 2.5);
        if (sh.x < c.x + 42) { shots.splice(i, 1); power = Math.min(1, power + 0.25); clangAt = elapsed; rig(av)?.setBladePower(power); fx.clang(c.x + 42, c.y, ctx.aim); float(ctx, c.x + 20, c.y - 46, 'BLOCKED 15', hex(MYTH.gold), 11); }
      }
    });
    ctx.at(200, () => readout.setText('hold E: the front is closed'));
    ctx.at(500, () => { up = 500; rig(av)?.setBlade(true); rig(av)?.setHold('brace'); });
    for (const at of [700, 1150, 1600, 2050]) ctx.at(at, () => shots.push({ x: d.x - 20 }));
    ctx.at(1700, () => readout.setText('what it blocks goes into the blade'));
    ctx.at(2900, () => { up = -1; readout.setText('let go: 60 blocked is six cuts'); ctx.glideCaster({ to: { x: ctx.cx + 60, y: ctx.cy }, ms: 560, ease: 'out' }); });
    for (let i = 0; i < 6; i++) ctx.at(2920 + i * 95, () => { const c = ctx.casterAt(); av.play('sweep', ctx.aim, 95); fx.cut(c.x, c.y, ctx.aim, 145, i % 2 ? 1 : -1, 0.8); float(ctx, d.x + (i % 3 - 1) * 14, d.y - 30 - i * 5, '9', '#ffb3aa', 12); });
    ctx.at(3900, () => { rig(av)?.setBlade(false); rig(av)?.setBladePower(0); rig(av)?.setHold(null); power = 0; });
    ctx.at(4300, () => ctx.glideCaster({ to: { x: ctx.cx, y: ctx.cy }, ms: 500, ease: 'out' }));
    ctx.at(5000, () => { readout.setText('nothing blocked: one cut'); rig(av)?.setBlade(true); });
    ctx.at(5400, () => { fx.cut(ctx.cx, ctx.cy, ctx.aim, 120, 1, 0); av.play('sweep', ctx.aim, 160); float(ctx, d.x, d.y - 30, '9', '#ffb3aa', 12); });
    ctx.at(5900, () => rig(av)?.setBlade(false));
  },
};

// ══ R: Gorgon's Head ══════════════════════════════════════════════════

export const gorgonsHead: PreviewScript = {
  duration: 8000,
  scale: 0.9,
  caption: 'R: the head of a gorgon, a green cone for 3s. Look at it for 0.9s and you are stone. Break the statue with 25 damage: 20 more, and shards for 7 each. R again puts the head away.',
  run(ctx) {
    const fx = fxOf(ctx);
    const av = ctx.useAvatar(() => new MythAvatar(ctx.scene, ctx.tint));
    av.setFacing(ctx.aim);
    const d: Dummy = { x: ctx.cx + 150, y: ctx.cy, alive: true, stunUntil: 0, hp: 100 };
    const e: Dummy = { x: ctx.cx + 235, y: ctx.cy - 44, alive: true, stunUntil: 0, hp: 100 };
    dummyAt(ctx, d); dummyAt(ctx, e);
    const readout = label(ctx, ctx.w * 0.5, 12, hex(0x7dff9a), 11);
    const g = ctx.adopt(ctx.scene.add.graphics().setDepth(9));
    let out = -1, gaze = 0, stone = -1;
    const shards: { x: number; y: number; a: number; born: number }[] = [];
    ctx.onFrame((delta, elapsed) => {
      g.clear();
      const c = ctx.casterAt(), t = elapsed / 1000;
      if (out >= 0) {
        const k = Math.min(1, (elapsed - out) / 200, (out + 3000 - elapsed) / 250);
        if (k <= 0) { out = -1; rig(av)?.setGorgon(false); }
        else {
          gazeCone(g, ctx.tint, c.x, c.y, ctx.aim, Phaser.Math.DegToRad(28), 260, k, t);
          if (stone < 0 && d.alive) { gaze = Math.min(1, gaze + delta / 900); if (gaze >= 1) { stone = elapsed; d.alive = false; fx.petrified(d.x, d.y); } }
        }
      }
      if (stone >= 0) statue(g, ctx.tint, d.x, d.y, 20, 1, 1 - (elapsed - stone) / 3500, 0, 5, t);
      else creepingStone(g, ctx.tint, d.x, d.y, 18, gaze, t);
      for (const s of shards) { const u = (elapsed - s.born) / 1000; if (u < 0.62) stoneShard(g, ctx.tint, s.x + Math.cos(s.a) * 430 * u, s.y + Math.sin(s.a) * 430 * u, s.a + u * 12, 0.9, s.a); }
    });
    ctx.at(200, () => readout.setText('look at the head and stone creeps up you'));
    ctx.at(600, () => { out = 600; rig(av)?.setGorgon(true); });
    ctx.at(1900, () => readout.setText('a statue: stunned until it breaks'));
    ctx.at(3600, () => readout.setText('25 damage shatters it'));
    ctx.at(4100, () => {
      stone = -1; gaze = 0; d.alive = true; fx.shattered(d.x, d.y); float(ctx, d.x, d.y - 34, '20', '#ffb3aa', 13);
      for (let i = 0; i < 10; i++) shards.push({ x: d.x, y: d.y, a: (i / 10) * Math.PI * 2 - 0.48, born: 4100 });
    });
    ctx.at(4320, () => float(ctx, e.x, e.y - 32, '7', '#ffb3aa', 12));
    ctx.at(5000, () => readout.setText('freed, and slowed 40% for a while'));
  },
};

// ══ F: Eye of Horus ═══════════════════════════════════════════════════

export const horusEye: PreviewScript = {
  duration: 7000,
  scale: 0.75,
  caption: 'F: the Eye of Horus. Every negative effect on you is purged, and ten suns circle out from you for 4.2s, 8 damage each.',
  run(ctx) {
    const fx = fxOf(ctx);
    const av = ctx.useAvatar(() => new MythAvatar(ctx.scene, ctx.tint));
    av.setFacing(ctx.aim);
    const d: Dummy = { x: ctx.cx + 130, y: ctx.cy, alive: true, stunUntil: 0, hp: 100 };
    dummyAt(ctx, d);
    const readout = label(ctx, ctx.w * 0.5, 12, hex(MYTH.gold), 11);
    const g = ctx.adopt(ctx.scene.add.graphics().setDepth(9));
    let sick = true, born = -1;
    const lit = Array.from({ length: 10 }, () => true);
    ctx.onFrame((_d, elapsed) => {
      g.clear();
      const c = ctx.casterAt(), t = elapsed / 1000;
      if (sick) for (let i = 0; i < 5; i++) { const a = t * 2 + i * 1.26; g.fillStyle(0x7ac943, 0.75); g.fillCircle(c.x + Math.cos(a) * 21, c.y + Math.sin(a) * 15 - (t * 18 + i * 7) % 16, 3.4); }
      if (born < 0) return;
      const u = (elapsed - born) / 1000;
      if (u < 0.8) eyeOfHorus(g, ctx.tint, c.x, c.y - 52, 0.62, Math.min(1, u * 6), Math.min(1, (0.8 - u) * 4), t);
      if (u > 4.2) return;
      lit.forEach((on, i) => {
        if (!on) return;
        const r = 34 + 62 * u, a = (i / 10) * Math.PI * 2 + u * 2.4, x = c.x + Math.cos(a) * r, y = c.y + Math.sin(a) * r;
        if (Math.hypot(x - d.x, y - d.y) < 24) { lit[i] = false; fx.sunHit(x, y); float(ctx, d.x, d.y - 30, '8', '#ffb3aa', 12); return; }
        sunOrb(g, ctx.tint, x, y, a + Math.PI / 2, 8, 1, t, i);
      });
    });
    ctx.at(200, () => readout.setText('slowed, burning, poisoned'));
    ctx.at(1100, () => { sick = false; born = 1100; rig(av)?.setEye(true); av.play('raise', undefined, 500); fx.sunburst(ctx.cx, ctx.cy); readout.setText('all of it gone, and ten suns out'); });
    ctx.at(2000, () => rig(av)?.setEye(false));
    ctx.at(3200, () => readout.setText('they drift outward, and move when you do'));
  },
};

// ══ Q — Final Destiny ═════════════════════════════════════════════════

export const finalDestiny: PreviewScript = {
  duration: 11000,
  scale: 0.9,
  caption: 'Q — fifteen seconds in first person with five guns on the five keys. This is what the arena sees; the gun in the corner is what you see.',
  run(ctx) {
    const fx = fxOf(ctx);
    const av = ctx.useAvatar(() => new MythAvatar(ctx.scene, ctx.tint));
    av.setFacing(ctx.aim);
    const d: Dummy = { x: ctx.cx + 200, y: ctx.cy, alive: true, stunUntil: 0, hp: 100 };
    dummyAt(ctx, d);
    const readout = label(ctx, ctx.w * 0.5, 12, hex(MYTH.gold), 11);
    const hud = ctx.adopt(ctx.scene.add.graphics().setDepth(14));
    let gun: GunKind | null = null;
    let recoil = 0;
    ctx.onFrame((delta, elapsed) => {
      hud.clear();
      recoil = Math.max(0, recoil - delta / 160);
      if (!gun) return;
      // The HUD's gun model, scaled into the corner of the box.
      hud.fillStyle(ctx.tint(MYTH.void), 0.55);
      hud.fillRoundedRect(ctx.w - 190, ctx.h - 92, 184, 86, 6);
      hud.lineStyle(1, ctx.tint(MYTH.iris), 0.6);
      hud.strokeRoundedRect(ctx.w - 190, ctx.h - 92, 184, 86, 6);
      paintGun(hud, ctx.tint, gun, ctx.w - 60, ctx.h - 14, recoil, elapsed / 1000);
      star(hud, ctx.w - 120, ctx.h - 60, 3, ctx.tint(MYTH.star), 0.9, { points: 4 });
    });
    const arm = (at: number, k: GunKind, text: string, fire: () => void) => {
      ctx.at(at, () => { gun = k; rig(av)?.setGun(k); readout.setText(text); });
      ctx.at(at + 500, () => { recoil = 1; rig(av)?.recoil(); fire(); });
    };
    ctx.at(300, () => { rig(av)?.setHold('brace'); fx.ring(ctx.cx, ctx.cy, 10, 70, 600, MYTH.gold, 3, 10); fx.starSpray(ctx.cx, ctx.cy, 14, 60, 700, 10); float(ctx, ctx.cx, ctx.cy - 60, 'FINAL DESTINY', hex(MYTH.gold)); });
    arm(900, 'pistol', 'Click — Pistol: 8, and a stack of 5% vulnerability', () => { fx.muzzle(ctx.cx, ctx.cy, ctx.aim, 8); fx.tracer(ctx.cx + 22, ctx.cy, d.x, d.y); float(ctx, d.x, d.y - 32, '8', '#ffb3aa', 12); });
    arm(2700, 'shotgun', 'E — Shotgun: seven pellets of 6, doubled by vulnerability', () => { fx.muzzle(ctx.cx, ctx.cy, ctx.aim, 16); for (let i = 0; i < 7; i++) { const a = ctx.aim + (i / 6 - 0.5) * 0.49; fx.tracer(ctx.cx + 20, ctx.cy, ctx.cx + Math.cos(a) * 200, ctx.cy + Math.sin(a) * 200); } float(ctx, d.x, d.y - 32, '42 × 1.2', hex(MYTH.gold), 12); });
    arm(4500, 'launcher', 'R — Grenade Barrage: three × 14, stacking ×1.25 and ×1.5', () => { fx.muzzle(ctx.cx, ctx.cy, ctx.aim, 10); for (let i = 0; i < 3; i++) ctx.scene.time.delayedCall(700 + i * 60, () => { const a = ctx.aim + (i - 1) * 0.35; fx.explosion(ctx.cx + Math.cos(a) * 230, ctx.cy + Math.sin(a) * 230, 72, 9); }); ctx.scene.time.delayedCall(800, () => float(ctx, d.x, d.y - 32, '14 + 17.5', hex(MYTH.gold), 12)); });
    arm(6300, 'rifle', 'F — Hunter Rifle: 26 through everyone on the line; 39 on a centre hit', () => { fx.muzzle(ctx.cx, ctx.cy, ctx.aim, 12); fx.tracer(ctx.cx + 24, ctx.cy, ctx.w, ctx.cy); fx.headshot(d.x, d.y); float(ctx, d.x, d.y - 32, '39  HEADSHOT', hex(MYTH.gold), 12); });
    arm(8100, 'rocket', 'Q — Shadow Rocket: 30 in 150px, +20 direct, and a cloud', () => { fx.muzzle(ctx.cx, ctx.cy, ctx.aim, 18); ctx.scene.time.delayedCall(900, () => { fx.explosion(d.x, d.y, 150, 10); float(ctx, d.x, d.y - 32, '50  DIRECT HIT', hex(MYTH.gold), 12); }); });
    ctx.at(10400, () => { gun = null; rig(av)?.setGun(null); rig(av)?.setHold(null); });
  },
};

// ══ Final Destiny's guns ═══════════════════════════════════════════════

function gunLoop(kind: GunKind, caption: string, fire: (ctx: PreviewCtx, fx: MythFx, av: MythAvatar | null, d: Dummy, n: number) => void, every: number, duration: number): PreviewScript {
  return {
    duration,
    scale: 0.9,
    caption,
    run(ctx) {
      const fx = fxOf(ctx);
      const av = ctx.useAvatar(() => new MythAvatar(ctx.scene, ctx.tint));
      av.setFacing(ctx.aim);
      rig(av)?.setGun(kind);
      rig(av)?.setHold('brace');
      const d: Dummy = { x: ctx.cx + 190, y: ctx.cy, alive: true, stunUntil: 0, hp: 100 };
      dummyAt(ctx, d);
      let n = 0;
      for (let at = 500; at < duration - 600; at += every) {
        ctx.at(at, () => { rig(av)?.recoil(); fire(ctx, fx, rig(av), d, n++); });
      }
    },
  };
}

export const pistol: PreviewScript = gunLoop('pistol', 'Click (first person) — 8 damage, and every hit is 5% more vulnerability for 5s, up to four stacks.', (ctx, fx, _av, d, n) => {
  fx.muzzle(ctx.cx, ctx.cy, ctx.aim, 8);
  fx.tracer(ctx.cx + 22, ctx.cy, d.x, d.y);
  const stacks = Math.min(4, n + 1);
  float(ctx, d.x, d.y - 32, `8   EXPOSED ×${stacks}`, hex(MYTH.gold), 12);
}, 900, 6000);

export const shotgun: PreviewScript = gunLoop('shotgun', 'E (first person) — seven pellets of 6 out to 200px; a 15% vulnerable target takes 30% more.', (ctx, fx, _av, d, n) => {
  fx.muzzle(ctx.cx, ctx.cy, ctx.aim, 16);
  for (let i = 0; i < 7; i++) {
    const a = ctx.aim + (i / 6 - 0.5) * 0.49;
    fx.tracer(ctx.cx + 20, ctx.cy, ctx.cx + Math.cos(a) * 200, ctx.cy + Math.sin(a) * 200);
  }
  const vuln = [0, 0.1, 0.2][n % 3];
  float(ctx, d.x, d.y - 32, vuln > 0 ? `${Math.round(42 * (1 + 2 * vuln))}  (${Math.round(vuln * 100)}% vuln ×${(1 + 2 * vuln).toFixed(1)})` : '42  point blank', hex(MYTH.gold), 12);
}, 2400, 7600);

export const grenades: PreviewScript = gunLoop('launcher', 'R (first person) — three grenades, 14 each in 72px; a body under two takes ×1.25 from the second, ×1.5 from a third.', (ctx, fx, _av, d) => {
  fx.muzzle(ctx.cx, ctx.cy, ctx.aim, 10);
  for (let i = 0; i < 3; i++) {
    ctx.scene.time.delayedCall(700 + i * 60, () => {
      const a = ctx.aim + (i - 1) * 0.35;
      fx.explosion(ctx.cx + Math.cos(a) * 230, ctx.cy + Math.sin(a) * 230, 72, 9);
    });
  }
  ctx.scene.time.delayedCall(760, () => float(ctx, d.x, d.y - 32, '14', '#ffb3aa', 12));
  ctx.scene.time.delayedCall(840, () => float(ctx, d.x + 30, d.y - 44, '17.5  ×1.25', hex(MYTH.gold), 12));
}, 3600, 7600);

export const hunterRifle: PreviewScript = gunLoop('rifle', 'F (first person) — one piercing round for 26 to everyone on the line; within 9px of the centre it is a 39 headshot.', (ctx, fx, _av, d, n) => {
  fx.muzzle(ctx.cx, ctx.cy, ctx.aim, 12);
  const head = n % 2 === 1;
  fx.tracer(ctx.cx + 24, ctx.cy + (head ? 0 : 11), ctx.w, ctx.cy + (head ? 0 : 11));
  if (head) { fx.headshot(d.x, d.y); float(ctx, d.x, d.y - 32, '39  HEADSHOT', hex(MYTH.gold), 12); }
  else float(ctx, d.x, d.y - 32, '26', '#ffb3aa', 12);
}, 2400, 7600);

export const shadowRocket: PreviewScript = {
  duration: 8000,
  scale: 0.9,
  caption: 'Q (first person) — a 190 px/s rocket: 30 in 150px, +20 to a direct hit, and a 110px cloud doing 5 a second for 5s.',
  run(ctx) {
    const fx = fxOf(ctx);
    const av = ctx.useAvatar(() => new MythAvatar(ctx.scene, ctx.tint));
    av.setFacing(ctx.aim);
    rig(av)?.setGun('rocket');
    rig(av)?.setHold('brace');
    const d: Dummy = { x: ctx.cx + 260, y: ctx.cy, alive: true, stunUntil: 0, hp: 100 };
    dummyAt(ctx, d);
    const g = ctx.adopt(ctx.scene.add.graphics().setDepth(9));
    const gg = ctx.adopt(ctx.scene.add.graphics().setDepth(4));
    let rocket: { x: number; y: number } | null = null;
    let cloud: { x: number; y: number; until: number } | null = null;
    let nextTick = 0;
    const seed = Math.random() * 999;
    ctx.onFrame((delta, elapsed) => {
      g.clear(); gg.clear();
      const t = elapsed / 1000;
      if (rocket) {
        rocket.x += 190 * delta / 1000;
        for (let i = 1; i <= 4; i++) star(g, rocket.x - 16 * i, rocket.y, 4 * (1 - i / 4) + 1, ctx.tint(MYTH.haze), 0.8 - i * 0.15, { points: 4, rot: t * 5 + i });
        voidDisc(g, ctx.tint, rocket.x, rocket.y, 11, 1, seed, t, 5);
        star(g, rocket.x + 10, rocket.y, 6, ctx.tint(MYTH.red), 0.95, { points: 4 });
        if (rocket.x >= d.x - 22) {
          fx.explosion(d.x, d.y, 150, 10);
          float(ctx, d.x, d.y - 36, '50  DIRECT HIT', hex(MYTH.gold), 13);
          cloud = { x: d.x, y: d.y, until: elapsed + 5000 };
          nextTick = elapsed + 500;
          rocket = null;
        }
      }
      if (cloud) {
        if (elapsed >= cloud.until) cloud = null;
        else {
          paintCloud(gg, ctx.tint, cloud.x, cloud.y, 110, t, seed, 0.85 * Phaser.Math.Clamp((cloud.until - elapsed) / 800, 0, 1));
          if (elapsed >= nextTick) { nextTick = elapsed + 500; float(ctx, d.x, d.y - 30, '2.5', '#ffb3aa', 10); }
        }
      }
    });
    ctx.at(600, () => { rig(av)?.recoil(); fx.muzzle(ctx.cx, ctx.cy, ctx.aim, 18); rocket = { x: ctx.cx + 26, y: ctx.cy }; });
  },
};

// ══ Passives ═══════════════════════════════════════════════════════════

export const theCrowd: PreviewScript = {
  duration: 9000,
  scale: 0.9,
  caption: 'Passive — the crowd. 45 damage in four seconds and it cheers and throws a shard; 50 taken and it jeers: 10% more damage taken.',
  run(ctx) {
    const fx = fxOf(ctx);
    const av = ctx.useAvatar(() => new MythAvatar(ctx.scene, ctx.tint));
    av.setFacing(ctx.aim);
    const d: Dummy = { x: ctx.cx + 150, y: ctx.cy, alive: true, stunUntil: 0, hp: 100 };
    dummyAt(ctx, d);
    const readout = label(ctx, ctx.w * 0.5, 40, hex(MYTH.haze), 11);
    let shards = 0;
    shardsOver(ctx, () => shards);
    const g = ctx.adopt(ctx.scene.add.graphics().setDepth(3));
    let cheerUntil = 0;
    let booUntil = 0;
    let dealt = 0;
    const crowd = crowdRound(ctx);
    ctx.onFrame((delta, elapsed) => {
      g.clear();
      const t = elapsed / 1000;
      const cheer = elapsed < cheerUntil;
      const boo = elapsed < booUntil;
      crowd.update(delta, { cheer, boo, frenzy: false, watch: { x: ctx.cx, y: ctx.cy } });
      g.fillStyle(ctx.tint(MYTH.void), 0.7);
      g.fillRoundedRect(ctx.w / 2 - 70, 50, 140, 8, 3);
      g.fillStyle(ctx.tint(MYTH.shard), 1);
      g.fillRoundedRect(ctx.w / 2 - 70, 50, 140 * Math.min(1, dealt / 45), 8, 3);
    });
    const lash = (at: number, dmg: number) => ctx.at(at, () => {
      av.play('sweep', ctx.aim, 280);
      fx.tipHit(d.x, d.y);
      float(ctx, d.x, d.y - 32, `${dmg}`, '#ffb3aa', 12);
      dealt += dmg;
      if (dealt >= 45) { dealt = 0; cheerUntil = at + 2600; shards = Math.min(3, shards + 1); fx.shardGain(ctx.cx, ctx.cy); float(ctx, ctx.cx, ctx.cy - 66, 'ECHO SHARD', hex(MYTH.shard)); }
    });
    ctx.at(300, () => readout.setText('the meter: 45 damage dealt inside a rolling four seconds'));
    lash(800, 24); lash(1500, 12); lash(2200, 12);
    ctx.at(2700, () => readout.setText('the crowd is on its feet — and throws you a shard'));
    ctx.at(5000, () => readout.setText('take 50 in four seconds instead and they turn on you'));
    ctx.at(5600, () => { booUntil = 5600 + 2600; float(ctx, ctx.cx, ctx.cy - 50, '-30', '#ff8866', 12); });
    ctx.at(6200, () => { float(ctx, ctx.cx, ctx.cy - 50, '-24', '#ff8866', 12); float(ctx, ctx.cx, ctx.cy - 70, 'JEERED  +10% TAKEN', hex(MYTH.red)); });
  },
};

export const echoShards: PreviewScript = {
  duration: 8000,
  scale: 0.9,
  caption: 'Passive: Echo Shards, three at most. Press E, R or F on cooldown and a shard casts it anyway.',
  run(ctx) {
    const fx = fxOf(ctx);
    const av = ctx.useAvatar(() => new MythAvatar(ctx.scene, ctx.tint));
    av.setFacing(ctx.aim);
    const readout = label(ctx, ctx.w * 0.5, 12, hex(MYTH.shard), 11);
    let shards = 3;
    shardsOver(ctx, () => shards);
    const g = ctx.adopt(ctx.scene.add.graphics().setDepth(9));
    const rows: { key: string; what: string; x: number }[] = [
      { key: 'E', what: 'Excalibur again', x: ctx.w * 0.25 },
      { key: 'R', what: 'the head again', x: ctx.w * 0.5 },
      { key: 'F', what: 'the eye again', x: ctx.w * 0.75 },
    ];
    const labels = rows.map((r) => {
      const a = label(ctx, r.x, ctx.h - 34, hex(MYTH.gold), 10);
      a.setText(r.key);
      const b = label(ctx, r.x, ctx.h - 20, hex(MYTH.haze), 9);
      b.setText(r.what);
      return a;
    });
    ctx.onFrame((_d, elapsed) => {
      g.clear();
      rows.forEach((r, i) => {
        paintShard(g, ctx.tint, r.x, ctx.h - 54, 7, elapsed / 500 + i, 0.9);
      });
    });
    const spend = (at: number, i: number, text: string) => ctx.at(at, () => {
      if (shards <= 0) return;
      shards--;
      labels[i].setColor(hex(MYTH.star));
      fx.starSpray(ctx.cx, ctx.cy - 40, 6, 24, 380, 12, MYTH.shard);
      float(ctx, ctx.cx, ctx.cy - 66, text, hex(MYTH.shard));
      readout.setText(`${shards} left. The cooldown runs on as it was`);
    });
    ctx.at(300, () => readout.setText('three shards, held over your head'));
    spend(1200, 0, 'EXCALIBUR');
    spend(2600, 1, 'GORGON');
    spend(4000, 2, 'EYE OF HORUS');
    ctx.at(5200, () => readout.setText('none left: the next press waits for its cooldown'));
    ctx.at(5600, () => { labels[0].setColor(hex(MYTH.red)); float(ctx, ctx.cx, ctx.cy - 66, 'NO ECHO SHARD', hex(MYTH.haze)); });
  },
};

// ══ Shop upgrades ══════════════════════════════════════════════════════

export const crowdUpgraded: PreviewScript = {
  duration: 9000,
  scale: 0.9,
  caption: 'Click+ Unquenched — five shards held instead of three; two cheers inside 10s and the crowd goes wild, throwing stars at your foe.',
  run(ctx) {
    const fx = fxOf(ctx);
    const av = ctx.useAvatar(() => new MythAvatar(ctx.scene, ctx.tint));
    av.setFacing(ctx.aim);
    const d: Dummy = { x: ctx.cx + 150, y: ctx.cy, alive: true, stunUntil: 0, hp: 100 };
    dummyAt(ctx, d);
    const readout = label(ctx, ctx.w * 0.5, 42, hex(MYTH.shard), 11);
    let shards = 3;
    shardsOver(ctx, () => shards);
    const g = ctx.adopt(ctx.scene.add.graphics().setDepth(3));
    const sg = ctx.adopt(ctx.scene.add.graphics().setDepth(11));
    let cheerUntil = 0;
    let frenzyUntil = 0;
    let nextThrow = 0;
    const thrown: { x: number; y: number; vx: number; vy: number; rot: number }[] = [];
    const crowd = crowdRound(ctx), { seats } = crowd;
    ctx.onFrame((delta, elapsed) => {
      g.clear(); sg.clear();
      const t = elapsed / 1000;
      const wild = elapsed < frenzyUntil;
      const cheer = wild || elapsed < cheerUntil;
      crowd.update(delta, { cheer, boo: false, frenzy: wild, watch: { x: ctx.cx, y: ctx.cy } });
      if (wild && elapsed >= nextThrow) {
        nextThrow = elapsed + 450;
        const src = seats[Math.floor(Math.random() * seats.length)];
        const a = Math.atan2(d.y - src.y, d.x - src.x);
        thrown.push({ x: src.x, y: src.y, vx: Math.cos(a) * 400, vy: Math.sin(a) * 400, rot: 0 });
      }
      for (let i = thrown.length - 1; i >= 0; i--) {
        const s = thrown[i];
        s.x += s.vx * delta / 1000; s.y += s.vy * delta / 1000; s.rot += delta / 90;
        star(sg, s.x, s.y, 5, ctx.tint(MYTH.star), 1, { points: 5, rot: s.rot });
        if (Math.hypot(s.x - d.x, s.y - d.y) < 18) { thrown.splice(i, 1); float(ctx, d.x, d.y - 30, '3', hex(MYTH.star), 11); fx.graze(d.x, d.y); }
      }
    });
    const cheerAt = (at: number) => ctx.at(at, () => {
      av.play('sweep', ctx.aim, 280); fx.tipHit(d.x, d.y); float(ctx, d.x, d.y - 32, '24', '#ffb3aa', 12);
      cheerUntil = at + 2600; shards = Math.min(5, shards + 1); fx.shardGain(ctx.cx, ctx.cy);
      float(ctx, ctx.cx, ctx.cy - 66, `ECHO SHARD  ${shards}/5`, hex(MYTH.shard));
    });
    ctx.at(200, () => readout.setText('the hand holds five now, not three'));
    cheerAt(900);
    ctx.at(2400, () => readout.setText('win the crowd again inside ten seconds...'));
    cheerAt(3200);
    ctx.at(3300, () => { frenzyUntil = 3300 + 6000; readout.setText('...and it goes wild: stars over the wall, 3 each'); float(ctx, ctx.cx, ctx.cy - 86, 'FRENZY', hex(MYTH.gold), 13); });
  },
};

export const excaliburUpgraded: PreviewScript = {
  duration: 9000,
  scale: 0.9,
  caption: 'E+ World Shatter — Excalibur\'s flurry leaves a rift. Cross one for 30% speed and Indomitable for 3s; it recharges for 8s. A spent shard relights them all.',
  run(ctx) {
    const fx = fxOf(ctx);
    const av = ctx.useAvatar(() => new MythAvatar(ctx.scene, ctx.tint));
    av.setFacing(ctx.aim);
    const readout = label(ctx, ctx.w * 0.5, 12, hex(MYTH.haze), 11);
    let shards = 1;
    shardsOver(ctx, () => shards);
    const g = ctx.adopt(ctx.scene.add.graphics().setDepth(3));
    const rifts: { x0: number; y0: number; x1: number; y1: number; born: number; usedAt: number; seed: number }[] = [];
    let buffUntil = 0;
    ctx.onFrame((_delta, elapsed) => {
      g.clear();
      for (const r of rifts) {
        const open = Math.min(1, (elapsed - r.born) / 300);
        const ready = r.usedAt === 0 || elapsed - r.usedAt >= 8000;
        paintRift(g, ctx.tint, r.x0, r.y0, r.x1, r.y1, r.seed, elapsed / 1000, 1, ready, open);
      }
      if (elapsed < buffUntil) {
        const c = ctx.casterAt();
        g.lineStyle(2, ctx.tint(MYTH.gold), 0.5); g.strokeCircle(c.x, c.y, 32);
      }
    });
    const slashAt = (at: number, x: number, y: number) => ctx.at(at, () => {
      rig(av)?.setBlade(true); av.play('sweep', ctx.aim, 260);
      for (let i = 0; i < 3; i++) ctx.scene.time.delayedCall(i * 95, () => fx.cut(x, y, ctx.aim, 130, i % 2 ? 1 : -1, 0.5));
      const px = -Math.sin(ctx.aim) * 70; const py = Math.cos(ctx.aim) * 70;
      const mx = x + Math.cos(ctx.aim) * 90; const my = y + Math.sin(ctx.aim) * 90;
      rifts.push({ x0: mx - px, y0: my - py, x1: mx + px, y1: my + py, born: at, usedAt: 0, seed: at });
      ctx.scene.time.delayedCall(450, () => rig(av)?.setBlade(false));
    });
    const cross = (at: number, i: number) => ctx.at(at, () => {
      rifts[i].usedAt = at; buffUntil = at + 3000;
      const c = ctx.casterAt();
      fx.ring(c.x, c.y, 8, 46, 380, MYTH.gold, 3, 10);
      float(ctx, c.x, c.y - 52, 'INDOMITABLE  +30%', hex(MYTH.gold));
    });
    ctx.at(200, () => readout.setText('Excalibur cracks the floor where it strikes'));
    slashAt(500, ctx.cx - 60, ctx.cy);
    ctx.at(1500, () => { readout.setText('walk across a rift: 30% speed, Indomitable for 3s'); ctx.glideCaster({ to: { x: ctx.cx + 90, y: ctx.cy }, ms: 900, ease: 'out' }); });
    cross(2000, 0);
    ctx.at(3200, () => readout.setText('it goes dark for 8 seconds...'));
    ctx.at(4400, () => { readout.setText('...unless an Echo Shard is spent on anything'); shards = 0; fx.shardGain(ctx.casterAt().x, ctx.casterAt().y); for (const r of rifts) r.usedAt = 0; float(ctx, ctx.cx, ctx.cy - 70, 'RIFTS RELIT', hex(MYTH.haze)); });
    ctx.at(5600, () => ctx.glideCaster({ to: { x: ctx.cx - 60, y: ctx.cy }, ms: 900, ease: 'out' }));
    cross(6000, 0);
    ctx.at(7600, () => ctx.glideCaster({ to: { x: ctx.cx, y: ctx.cy }, ms: 700, ease: 'out' }));
  },
};

export const destinyUpgraded: PreviewScript = {
  duration: 11000,
  scale: 0.9,
  caption: 'Q+ Slayer — every gun gets a second act for a shard: rapid pistol, gun-butt stun, a red second blast, headshot-chained rifle, and a re-aimed rocket.',
  run(ctx) {
    const fx = fxOf(ctx);
    const av = ctx.useAvatar(() => new MythAvatar(ctx.scene, ctx.tint));
    av.setFacing(ctx.aim);
    rig(av)?.setHold('brace');
    const d: Dummy = { x: ctx.cx + 150, y: ctx.cy, alive: true, stunUntil: 0, hp: 100 };
    dummyAt(ctx, d);
    const readout = label(ctx, ctx.w * 0.5, 12, hex(MYTH.gold), 11);
    let shards = 5;
    shardsOver(ctx, () => shards);
    const spend = () => { shards = Math.max(0, shards - 1); };
    const gunAt = (at: number, k: GunKind) => ctx.at(at, () => rig(av)?.setGun(k));
    const shot = () => { rig(av)?.recoil(); fx.muzzle(ctx.cx, ctx.cy, ctx.aim, 8); fx.tracer(ctx.cx + 22, ctx.cy, d.x, d.y); };
    gunAt(200, 'pistol');
    ctx.at(300, () => { spend(); readout.setText('right-click: 5s of the pistol at double rate'); float(ctx, ctx.cx, ctx.cy - 50, 'RAPID FIRE', hex(MYTH.gold)); });
    for (let at = 500; at < 2000; at += 180) ctx.at(at, () => { shot(); float(ctx, d.x, d.y - 30, '8', '#ffb3aa', 11); });
    gunAt(2200, 'shotgun');
    ctx.at(2300, () => { readout.setText('E on cooldown: the gun butt — 8 and a 3s stun'); ctx.glideCaster({ to: { x: d.x - 60, y: d.y }, ms: 400, ease: 'out' }); });
    ctx.at(2800, () => { spend(); const c = ctx.casterAt(); av.play('sweep', ctx.aim, 260); fx.cut(c.x, c.y, ctx.aim, 78, 1, 0); d.stunUntil = 2800 + 3000; float(ctx, d.x, d.y - 34, '8  STUNNED', hex(MYTH.red), 12); });
    ctx.at(3300, () => ctx.glideCaster({ to: { x: ctx.cx, y: ctx.cy }, ms: 500, ease: 'out' }));
    gunAt(3900, 'launcher');
    const pts = [-1, 0, 1].map((i) => ({ x: d.x + i * 40, y: d.y + i * 26 }));
    ctx.at(4000, () => { readout.setText('R on cooldown: the spent grenades blow again, red and bigger'); rig(av)?.recoil(); for (const p of pts) fx.explosion(p.x, p.y, 72, 9); });
    ctx.at(4900, () => { spend(); for (const p of pts) fx.redExplosion(p.x, p.y, 104); float(ctx, d.x, d.y - 34, '18 × 3', hex(MYTH.red), 12); });
    gunAt(5800, 'rifle');
    ctx.at(5900, () => readout.setText('F on cooldown: the rifle back — and every headshot refreshes it'));
    ctx.at(6300, () => { spend(); float(ctx, ctx.cx, ctx.cy - 50, 'RIFLE READY', hex(MYTH.gold)); });
    for (const at of [6600, 7200, 7800]) ctx.at(at, () => { rig(av)?.recoil(); fx.muzzle(ctx.cx, ctx.cy, ctx.aim, 12); fx.tracer(ctx.cx + 24, ctx.cy, ctx.w, ctx.cy); fx.headshot(d.x, d.y); float(ctx, d.x, d.y - 32, '39  HEADSHOT — READY', hex(MYTH.gold), 11); });
    gunAt(8600, 'rocket');
    ctx.at(8700, () => { readout.setText('Q on cooldown: the rocket turns onto the crosshair at double speed'); rig(av)?.recoil(); fx.muzzle(ctx.cx, ctx.cy, ctx.aim, 18); });
    ctx.at(9300, () => { spend(); float(ctx, ctx.cx, ctx.cy - 50, 'RE-AIMED  ×2', hex(MYTH.gold)); });
    ctx.at(9700, () => { fx.explosion(d.x, d.y, 150, 10); float(ctx, d.x, d.y - 32, '50  DIRECT HIT', hex(MYTH.gold), 12); });
    ctx.at(10600, () => { rig(av)?.setGun(null); rig(av)?.setHold(null); });
  },
};

// ══ MASTERY ═══════════════════════════════════════════════════════════

export const masteryLastStand: PreviewScript = {
  duration: 8400,
  scale: 0.9,
  caption: 'Indomitable — the killing hit leaves you at 1 HP for 8s. Deal 75 in that time and the crowd gives you a second breath at full health (shown sped up)',
  run(ctx) {
    const fx = fxOf(ctx);
    const av = ctx.useAvatar(() => new MythAvatar(ctx.scene, ctx.tint));
    av.setMastered(true);
    av.setFacing(ctx.aim);
    const d: Dummy = { x: ctx.cx + 120, y: ctx.cy, alive: true, stunUntil: 0, hp: 100 };
    dummyAt(ctx, d);
    const readout = label(ctx, ctx.w * 0.5, 12, hex(MYTH.red), 11);
    const g = ctx.adopt(ctx.scene.add.graphics().setDepth(9));
    let live = false;
    let dealt = 0;
    let hp = 0.18;
    ctx.onFrame((_dl, elapsed) => {
      g.clear();
      const c = ctx.casterAt();
      if (live) lastStandAura(g, ctx.tint, c.x, c.y, elapsed / 1000, 1, dealt / 75);
      // A little health bar under the caster.
      g.fillStyle(0x000000, 0.7); g.fillRect(c.x - 26, c.y + 26, 52, 6);
      g.fillStyle(live ? 0xff4a5e : 0x6bdc6b, 1); g.fillRect(c.x - 25, c.y + 27, 50 * hp, 4);
    });
    ctx.at(300, () => readout.setText('the hit that should kill you…'));
    ctx.at(900, () => ctx.fly({ texture: 'proj-fire', from: { x: ctx.tx, y: ctx.ty }, to: ctx.casterAt(), speed: 620, onHit: () => {
      hp = 0.01; live = true;
      fx.ring(ctx.casterAt().x, ctx.casterAt().y, 10, 90, 600, MYTH.red, 4, 10);
      float(ctx, ctx.casterAt().x, ctx.casterAt().y - 50, 'INDOMITABLE — DEAL 75', hex(MYTH.red), 12);
      readout.setText('…leaves you at 1 HP, enraged, for 8 seconds');
    } }));
    const strike = (ms: number, dmg: number) => ctx.at(ms, () => {
      if (!live) return;
      av.play('sweep', ctx.aim, 300);
      fx.cut(ctx.casterAt().x, ctx.casterAt().y, ctx.aim, 130, 1, 0.4);
      dealt += dmg;
      float(ctx, d.x, d.y - 30, `${dmg}`, '#ffd166', 12);
    });
    strike(2200, 22);
    strike(3100, 32);
    ctx.at(3400, () => readout.setText('deal 75 damage before it runs out'));
    strike(4200, 24);
    ctx.at(5400, () => {
      live = false; hp = 1;
      fx.ring(ctx.casterAt().x, ctx.casterAt().y, 10, 110, 700, MYTH.gold, 4, 10);
      fx.starSpray(ctx.casterAt().x, ctx.casterAt().y, 18, 80, 800, 10, MYTH.gold);
      float(ctx, ctx.casterAt().x, ctx.casterAt().y - 56, 'SECOND BREATH!', hex(MYTH.gold), 13);
      readout.setText('the crowd gives you a second breath — full health. Once a match');
    });
  },
};

export const masteryWormhole: PreviewScript = {
  duration: 9600,
  scale: 0.9,
  caption: 'Wormhole — a portal thrown forward. Its catch is trapped in the Lands of Myth for 8s with beasts and beyonders; stand by the red portal to peer in',
  run(ctx) {
    const av = ctx.useAvatar(() => new MythAvatar(ctx.scene, ctx.tint));
    av.setMastered(true);
    av.setFacing(ctx.aim);
    const fx = fxOf(ctx);
    const d: Dummy = { x: ctx.cx + 200, y: ctx.cy, alive: true, stunUntil: 0, hp: 100 };
    dummyAt(ctx, d);
    const readout = label(ctx, ctx.w * 0.5, ctx.h - 14, hex(MYTH.haze), 10);
    const g = ctx.adopt(ctx.scene.add.graphics().setDepth(9));
    // The realm window: drawn in its own 960×640 space and scaled into the corner of the box.
    const win = ctx.adopt(ctx.scene.add.graphics().setDepth(14));
    const frame = ctx.adopt(ctx.scene.add.graphics().setDepth(15));
    const worm = { x: ctx.cx + 20, y: ctx.cy, flying: false, caughtAt: -1 };
    const capt = { x: 480, y: 440, face: 1 };
    const foes = [
      { kind: 'brute', x: 220, y: 470 }, { kind: 'stalker', x: 760, y: 400 },
      { kind: 'lancer', x: 820, y: 560 }, { kind: 'spearman', x: 300, y: 330 },
    ];
    const bolts: { x: number; y: number; a: number }[] = [];
    let peek = false;
    ctx.onFrame((delta, elapsed) => {
      const dt = delta / 1000;
      const t = elapsed / 1000;
      g.clear(); win.clear(); frame.clear();
      if (worm.flying) {
        worm.x += 440 * dt;
        wormDisc(g, ctx.tint, worm.x, worm.y, 0, t, 3);
        if (worm.x >= d.x) {
          worm.flying = false; worm.caughtAt = elapsed; d.alive = false;
          fx.ring(d.x, d.y, 4, 70, 520, MYTH.red, 4, 10);
          float(ctx, d.x, d.y - 50, 'TRAPPED', hex(MYTH.red), 12);
        }
      }
      if (worm.caughtAt >= 0) {
        const remain = Math.max(0, 1 - (elapsed - worm.caughtAt) / 6000);
        trapPortal(g, ctx.tint, d.x, d.y, t, Math.min(1, (elapsed - worm.caughtAt) / 260), remain, peek);
        if (peek) {
          const sc = 0.2;
          const ox = d.x - 96;
          const oy = d.y - 128 - 60;
          win.setPosition(ox, oy).setScale(sc);
          mythRealm(win, ctx.tint, 960, 640, 150, t, 9);
          capt.x += Math.sin(t * 1.3) * 60 * dt;
          capt.face = Math.cos(t * 1.3) > 0 ? 1 : -1;
          for (const f of foes) {
            const a = Math.atan2(capt.y - f.y, capt.x - f.x);
            const sp = f.kind === 'stalker' ? 90 : f.kind === 'brute' ? 25 : 45;
            if (Math.hypot(capt.x - f.x, capt.y - f.y) > 90) { f.x += Math.cos(a) * sp * dt; f.y += Math.sin(a) * sp * dt; }
            const face = capt.x > f.x ? 1 : -1;
            if (f.kind === 'brute') realmBrute(win, ctx.tint, f.x, f.y, face, t, 0, 0, 0.8);
            else if (f.kind === 'stalker') realmStalker(win, ctx.tint, f.x, f.y, face, t, 0, 0.6);
            else if (f.kind === 'lancer') realmLancer(win, ctx.tint, f.x, f.y, face, t, (t % 1.8) / 1.8, 0, 1, a + Math.PI);
            else realmSpearman(win, ctx.tint, f.x, f.y, face, t, Math.max(0, Math.sin(t * 4)), 0, 0.9);
          }
          if (Math.floor(t * 2) !== Math.floor((t - dt) * 2)) bolts.push({ x: capt.x, y: capt.y, a: Math.atan2(foes[1].y - capt.y, foes[1].x - capt.x) });
          for (let i = bolts.length - 1; i >= 0; i--) {
            const b = bolts[i];
            b.x += Math.cos(b.a) * 560 * dt; b.y += Math.sin(b.a) * 560 * dt;
            realmBolt(win, b.x, b.y, b.a, 0x6bb6ff);
            if (b.x < 0 || b.x > 960 || b.y < 0 || b.y > 640) bolts.splice(i, 1);
          }
          realmCaptive(win, capt.x, capt.y, 0x6bb6ff, capt.face, t, 0);
          frame.lineStyle(4, ctx.tint(MYTH.void), 0.9);
          frame.strokeRoundedRect(ox - 2, oy - 2, 960 * sc + 4, 640 * sc + 4, 6);
          frame.lineStyle(1.5, ctx.tint(MYTH.red), 0.95);
          frame.strokeRoundedRect(ox - 2, oy - 2, 960 * sc + 4, 640 * sc + 4, 6);
        }
        if (remain <= 0 && !d.alive) {
          d.alive = true; worm.caughtAt = -1; peek = false;
          fx.ring(d.x, d.y, 50, 6, 420, MYTH.red, 3, 10);
          float(ctx, d.x, d.y - 50, 'BACK FROM THE LANDS OF MYTH', hex(MYTH.haze), 11);
        }
      }
    });
    ctx.at(300, () => readout.setText('throw a portal straight ahead'));
    ctx.at(700, () => { worm.flying = true; av.play('punch', ctx.aim, 300); fx.ring(ctx.cx, ctx.cy, 6, 44, 380, MYTH.iris, 3, 9); });
    ctx.at(1500, () => readout.setText('whoever it catches is gone for 8 seconds — the portal stays, red'));
    ctx.at(2600, () => ctx.glideCaster({ to: { x: d.x - 90, y: d.y + 40 }, ms: 600, ease: 'out', onDone: () => {
      peek = true;
      readout.setText('stand by it to peer into the Lands of Myth: beasts and beyonders, and more always come');
    } }));
    ctx.at(8800, () => ctx.glideCaster({ to: { x: ctx.cx, y: ctx.cy }, ms: 500, ease: 'out' }));
  },
};
