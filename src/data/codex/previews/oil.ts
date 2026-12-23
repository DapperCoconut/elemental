import Phaser from 'phaser';
import { PreviewScript, PreviewCtx } from '../../../ui/AbilityPreview';
import { OIL_PUDDLE_RADIUS, OIL_PUDDLE_MS } from '../../../elements/kits/OilKit';
import { OilFx, OIL, OilAvatar, laserGun, laserGunMuzzle } from '../../../elements/kits/OilVisuals';

/**
 * Oil's showcases.
 *
 * Oil throws almost nothing — its damage arrives as drone beams, rolling drums and a
 * locomotive, all of which are Graphics the kit repaints rather than sprites it launches. So
 * these scripts lean on `OilFx`'s static draw helpers (`drawDrone`, `drawBarrel`, `drawPuddle`,
 * `drawShredder`, `drawScrap`, `drawTurret`, `drawTrainCar`, `drawConvoyCar`), which is the same art the arena
 * paints, driven from the same numbers.
 */

function stage(ctx: PreviewCtx, opts?: { noDummy?: boolean }): { fx: OilFx; av: OilAvatar } {
  const fx = ctx.capture(() => new OilFx(ctx.scene, ctx.tint).setSink(ctx.sink));
  const av = ctx.useAvatar(() => new OilAvatar(ctx.scene, ctx.tint)) as OilAvatar;
  av.setFacing(ctx.aim);
  if (!opts?.noDummy) ctx.addDummy();
  return { fx, av };
}

/** One drone on station, drawn by the kit's own `drawDrone` in its own Graphics. */
interface PreviewDrone { g: Phaser.GameObjects.Graphics; angle: number; shots: number; max: number; spin: number; overcharged: boolean }

function swarm(ctx: PreviewCtx, o: { count: number; max?: number; shots?: number }): PreviewDrone[] {
  const drones: PreviewDrone[] = [];
  const cap = o.max ?? 6;
  for (let i = 0; i < o.count; i++) {
    const g = ctx.adopt(ctx.scene.add.graphics().setDepth(8));
    drones.push({ g, angle: (i / cap) * Math.PI * 2, shots: o.shots ?? 3, max: o.shots ?? 3, spin: Math.random() * 6, overcharged: false });
  }
  ctx.onFrame((dt) => {
    for (const d of drones) {
      d.angle += (dt / 1000) * 0.9;
      d.spin += dt / 40;
      d.g.setPosition(ctx.cx + Math.cos(d.angle) * 46, ctx.cy + Math.sin(d.angle) * 46);
      d.g.clear();
      OilFx.drawDrone(d.g, ctx.tint, ctx.aim, d.spin, d.shots, d.max, 1, d.overcharged);
    }
  });
  return drones;
}

/** A live oil puddle, repainted the way `updateOilPuddles` repaints the real ones. */
function puddle(
  ctx: PreviewCtx, o: { x: number; y: number; born: number; life?: number; ignited?: boolean },
): { ignite: () => void; drink: () => void } {
  const g = ctx.adopt(ctx.scene.add.graphics().setDepth(2));
  const seed = (o.x * 0.31 + o.y * 0.17) % 10;
  const life = o.life ?? OIL_PUDDLE_MS;
  let lit = !!o.ignited;
  let gone = false;
  ctx.onFrame((_dt, elapsed) => {
    const age = elapsed - o.born;
    g.clear();
    if (gone || age < 0 || age > life) return;
    const left = life - age;
    OilFx.drawPuddle(g, ctx.tint, o.x, o.y, OIL_PUDDLE_RADIUS, elapsed / 1000,
      left < 600 ? left / 600 : 1, seed, lit);
  });
  return { ignite: () => { lit = true; }, drink: () => { gone = true; } };
}

/**
 * The arm laser on the avatar's right hand, run off the kit's numbers: `fire(from, to)` holds the
 * trigger over that window (one shot per 110ms, +0.046 heat each), and the gauge overheats at 1
 * into a 2.2s lockout. Returns a hook that fires on the overheat.
 */
function armGun(ctx: PreviewCtx, fx: OilFx, av: OilAvatar, windows: [number, number][], onOverheat?: (x: number, y: number) => void): void {
  const g = ctx.adopt(ctx.scene.add.graphics().setDepth(7));
  let heat = 0, kick = 0, ventUntil = 0, lastShot = -1e9;
  ctx.onFrame((dt, e) => {
    const held = windows.some(([a, b]) => e >= a && e < b);
    kick = Math.max(0, kick - dt / 1000 * 9);
    av.setHold(held ? 'gun' : null, ctx.aim);
    const hand = av.handPos(1);
    if (ventUntil > 0) {
      if (e >= ventUntil) { ventUntil = 0; heat = 0; } else heat = (ventUntil - e) / 2200;
      if (e % 120 < dt) fx.smoke(hand.x, hand.y - 6, 1, 5, 8);
    } else if (held && e - lastShot >= 110) {
      lastShot = e;
      kick = 1;
      heat = Math.min(1, heat + 0.046);
      const m = laserGunMuzzle(hand.x, hand.y, ctx.aim);
      fx.armLaser(m.x, m.y, ctx.tx - 14, ctx.ty, heat, true);
      if (e % 330 < 110) {
        const t = ctx.adopt(ctx.scene.add.text(ctx.tx + (Math.random() - 0.5) * 16, ctx.ty - 30, '2', {
          fontSize: '11px', fontFamily: 'Arial Black', color: '#2fd6c0',
        }).setOrigin(0.5).setDepth(12));
        ctx.scene.tweens.add({ targets: t, y: t.y - 16, alpha: 0, duration: 600 });
      }
      if (heat >= 1) {
        ventUntil = e + 2200;
        fx.overheat(hand.x, hand.y, ctx.aim, !!onOverheat, 110);
        onOverheat?.(hand.x, hand.y);
      }
    } else if (e - lastShot > 220) {
      heat = Math.max(0, heat - 0.5 * dt / 1000);
    }
    g.clear();
    laserGun(g, ctx.tint, hand.x, hand.y, ctx.aim, heat, ventUntil > 0, kick, e / 1000, 1);
  });
}

/** The rake on a four-leg loop, the way the kit drives it; returns the head for scripts to read. */
function trainLoop(
  ctx: PreviewCtx, draw: (g: Phaser.GameObjects.Graphics, cars: { x: number; y: number; a: number }[], e: number) => void,
): { x: number; y: number } {
  const hist: { x: number; y: number }[] = [];
  const g = ctx.adopt(ctx.scene.add.graphics().setDepth(9));
  const head = { x: ctx.cx - 60, y: ctx.cy - 40, dx: 1, dy: 0 };
  ctx.onFrame((dt, elapsed) => {
    const leg = Math.floor(elapsed / 1100) % 4;
    head.dx = leg === 0 ? 1 : leg === 2 ? -1 : 0;
    head.dy = leg === 1 ? 1 : leg === 3 ? -1 : 0;
    head.x += head.dx * 200 * (dt / 1000);
    head.y += head.dy * 200 * (dt / 1000);
    hist.unshift({ x: head.x, y: head.y });
    if (hist.length > 300) hist.length = 300;
    ctx.moveCaster(head.x, head.y, { alpha: elapsed < 200 ? 1 : 0 });
    const n = Math.min(6, Math.floor(hist.length / 12));
    const cars: { x: number; y: number; a: number }[] = [];
    for (let i = 0; i < n; i++) {
      const h = hist[Math.min((i + 1) * 12, hist.length - 1)];
      const ahead = i === 0 ? head : hist[Math.min(i * 12, hist.length - 1)];
      cars.push({ x: h.x, y: h.y, a: Math.atan2(ahead.y - h.y, ahead.x - h.x) });
    }
    g.clear();
    draw(g, cars, elapsed);
    OilFx.drawTrainCar(g, ctx.tint, head.x, head.y, Math.atan2(head.dy, head.dx), elapsed / 1000, true, false, 0);
  });
  return head;
}

// ══ ABILITIES ═════════════════════════════════════════════════════════

export const droneCommand: PreviewScript = {
  duration: 9000,
  caption: 'Click — hold the arm laser (2 per shot, ~9/s) until it overheats; RMB — hold to build drones, tap to fire the fleet',
  run(ctx) {
    const { fx, av } = stage(ctx);
    // The arm laser: held until the gauge tops out, then a 2.2s cook-off.
    armGun(ctx, fx, av, [[300, 3400]]);
    const drones = swarm(ctx, { count: 0 });
    // Right button held: one airframe assembles at 0.5s, then one a second.
    ctx.at(4900, () => av.setHold('charge', ctx.aim));
    for (let i = 0; i < 4; i++) {
      ctx.at(5300 + i * 550, () => {
        const g = ctx.adopt(ctx.scene.add.graphics().setDepth(8));
        drones.push({ g, angle: (i / 6) * Math.PI * 2, shots: 3, max: 3, spin: 0, overcharged: false });
        const sx = ctx.cx + Math.cos((i / 6) * Math.PI * 2) * 46;
        const sy = ctx.cy + Math.sin((i / 6) * Math.PI * 2) * 46;
        fx.sparks(sx, sy, 7, { speed: 110, life: 320, fall: 40, depth: 9 });
        fx.smoke(sx, sy, 2, 9, 6);
        fx.ring(sx, sy, 3, 24, OIL.gold, 300, 2.5, 8);
      });
    }
    // Then the right-click tap: every lens snaps to the cursor at once, 3 damage each.
    ctx.at(7800, () => {
      av.setHold(null);
      av.play('punch', ctx.aim);
      for (const d of drones) {
        const a = Math.atan2(ctx.ty - d.g.y, ctx.tx - d.g.x);
        fx.muzzleFlash(d.g.x + Math.cos(a) * 6, d.g.y + Math.sin(a) * 6, a, 0.55, 9);
        fx.beam(d.g.x, d.g.y, ctx.tx, ctx.ty, { width: 2.6, duration: 200, impact: 9, depth: 8 });
        d.shots -= 1;
      }
      fx.flash(ctx.tx, ctx.ty, 26);
      const t = ctx.adopt(ctx.scene.add.text(ctx.tx, ctx.ty - 34, '12', {
        fontSize: '13px', fontFamily: 'Arial Black', color: '#ffaa00',
      }).setOrigin(0.5).setDepth(12));
      ctx.scene.tweens.add({ targets: t, y: t.y - 20, alpha: 0, duration: 1200 });
    });
  },
};

export const droneCommandUpgraded: PreviewScript = {
  caption: 'Click+ — an overheat blows up round you (16 in 110px); a drone out of shots tumbles to the mark for 5 in 60px',
  duration: 8200,
  run(ctx) {
    const { fx, av } = stage(ctx);
    armGun(ctx, fx, av, [[200, 3300]], (x, y) => {
      const t = ctx.adopt(ctx.scene.add.text(x, y - 40, 'OVERHEAT — BOOM!', {
        fontSize: '12px', fontFamily: 'Arial Black', color: '#ff6600',
      }).setOrigin(0.5).setDepth(12));
      ctx.scene.tweens.add({ targets: t, y: t.y - 18, alpha: 0, duration: 1100 });
    });
    const drones = swarm(ctx, { count: 3, shots: 1 });
    ctx.at(3600, () => {
      av.play('punch', ctx.aim);
      for (const d of drones) {
        const a = Math.atan2(ctx.ty - d.g.y, ctx.tx - d.g.x);
        fx.beam(d.g.x, d.g.y, ctx.tx, ctx.ty, { width: 2.6, duration: 200, impact: 9, depth: 8 });
        d.shots = 0;
        void a;
      }
      // The spent frames: 0.4s tumble under smoke, then a real detonation each.
      ctx.at(300, () => {
        drones.forEach((d, i) => {
          const from = { x: d.g.x, y: d.g.y };
          d.g.clear();
          const tumble = ctx.adopt(ctx.scene.add.graphics().setDepth(8));
          const born = 3900 + i * 160;
          ctx.onFrame((_dt, elapsed) => {
            const t = Phaser.Math.Clamp((elapsed - born) / 400, 0, 1);
            tumble.clear();
            if (t <= 0 || t >= 1) return;
            tumble.setPosition(from.x + (ctx.tx - from.x) * t, from.y + (ctx.ty - from.y) * t);
            tumble.setRotation(t * Math.PI * 2);
            OilFx.drawDrone(tumble, ctx.tint, 0, elapsed / 40, 0, 3, 1, false);
            if (elapsed % 90 < 20) fx.smoke(tumble.x, tumble.y, 1, 4, 5);
          });
          ctx.at(600 + i * 160, () => {
            tumble.clear();
            fx.explosion(ctx.tx, ctx.ty, 60, { debris: 5, smoke: 3 });
          });
        });
      });
    });
    // And the drones' half of the upgrade: the orbit itself now bites.
    ctx.at(6800, () => {
      fx.ring(ctx.cx + 40, ctx.cy, 4, 26, OIL.gold, 280, 3, 9);
      fx.sparks(ctx.cx + 40, ctx.cy, 5, { speed: 120, life: 280, depth: 9 });
      const t = ctx.adopt(ctx.scene.add.text(ctx.cx + 40, ctx.cy - 28, '5', {
        fontSize: '12px', fontFamily: 'Arial Black', color: '#ffaa00',
      }).setOrigin(0.5).setDepth(12));
      ctx.scene.tweens.add({ targets: t, y: t.y - 16, alpha: 0, duration: 900 });
    });
  },
};

export const barrelRoll: PreviewScript = {
  duration: 5000,
  scale: 0.9,
  caption: 'E — 300 px/s, a puddle every 80px, and 20 damage in 50px when anything touches it',
  run(ctx) {
    const { fx, av } = stage(ctx);
    const g = ctx.adopt(ctx.scene.add.graphics().setDepth(8));
    const b = { x: ctx.cx, y: ctx.cy, roll: 0, dist: 0, lastDrop: 0, alive: false, trailX: ctx.cx, trailY: ctx.cy, trailAcc: 0 };
    ctx.onFrame((dt, elapsed) => {
      g.clear();
      if (!b.alive) return;
      const step = 300 * (dt / 1000);
      b.x += step;
      b.dist += step;
      // 21px half-drum, so the staves scroll at exactly the rate the ground demands.
      b.roll += step / 21;
      b.trailAcc += step;
      if (b.trailAcc >= 30) {
        b.trailAcc = 0;
        fx.skid(b.trailX, b.trailY, b.x, b.y, 2);
        b.trailX = b.x; b.trailY = b.y;
      }
      if (b.dist - b.lastDrop >= 80) {
        b.lastDrop = b.dist;
        puddle(ctx, { x: b.x, y: b.y, born: elapsed });
        fx.spatter(b.x, b.y, 5, { speed: 90, size: 3, life: 420, fall: 50, depth: 3 });
      }
      g.setPosition(b.x, b.y);
      OilFx.drawBarrel(g, ctx.tint, b.roll, 1, false);
      if (b.x >= ctx.tx) {
        b.alive = false;
        g.clear();
        // Touching the enemy sets it off — you never chose the moment.
        fx.explosion(b.x, b.y, 70, { spatter: 11, smoke: 3, debris: 8, duration: 440 });
        for (let i = 0; i < 2; i++) {
          puddle(ctx, { x: b.x + (i ? 22 : -18), y: b.y + (i ? -14 : 16), born: elapsed });
        }
      }
    });
    ctx.at(300, () => { av.play('sweep', ctx.aim); b.alive = true; fx.ring(ctx.cx, ctx.cy, 6, 40, OIL.amber, 320, 3, 5); });
  },
};

export const barrelRollUpgraded: PreviewScript = {
  duration: 5200,
  scale: 0.9,
  caption: 'Barrel Roll — ride it: 300 px/s steering 150°/s at the cursor, still a bomb underneath you',
  run(ctx) {
    const { fx } = stage(ctx, { noDummy: true });
    // The rider is glued to the drum, so the drum's position drives the caster — the real
    // body and rig, not a stand-in circle. `moveCaster` is what keeps them one object.
    const g = ctx.adopt(ctx.scene.add.graphics().setDepth(4));
    const b = { x: ctx.cx, y: ctx.cy, ang: 0, roll: 0, dist: 0, lastDrop: 0, dust: 0 };
    ctx.onFrame((dt, elapsed) => {
      const s = dt / 1000;
      // Steering toward a moving cursor at the real 150° per second.
      const want = Math.atan2(
        ctx.cy + Math.cos(elapsed / 700) * 60 - b.y,
        ctx.cx + 200 + Math.sin(elapsed / 520) * 90 - b.x,
      );
      const diff = Phaser.Math.Angle.Wrap(want - b.ang);
      b.ang += Math.sign(diff) * Math.min(Math.abs(diff), (150 * Math.PI / 180) * s);
      const step = 300 * s;
      b.x += Math.cos(b.ang) * step;
      b.y += Math.sin(b.ang) * step;
      b.dist += step;
      b.roll += step / 21;
      if (b.dist - b.lastDrop >= 80) { b.lastDrop = b.dist; puddle(ctx, { x: b.x, y: b.y, born: elapsed }); }
      b.dust += dt;
      if (b.dust >= 110) {
        b.dust -= 110;
        const back = b.ang + Math.PI;
        fx.spatter(b.x + Math.cos(back) * 20, b.y + Math.sin(back) * 20, 3,
          { angle: back, spread: 0.7, speed: 120, size: 3.6, life: 480, fall: 60, depth: 5 });
      }
      g.clear(); g.setPosition(b.x, b.y); g.setRotation(b.ang);
      OilFx.drawBarrel(g, ctx.tint, b.roll, 1, true);
      // The caster sits on top — the drum is at depth 4 for exactly this reason.
      ctx.moveCaster(b.x, b.y - 4, { facing: b.ang });
    });
  },
};

export const droneDestroy: PreviewScript = {
  duration: 3800,
  caption: 'R — one whole drone spent: 500ms of flight, then 20 damage in a 60px radius',
  run(ctx) {
    const { fx, av } = stage(ctx);
    const drones = swarm(ctx, { count: 3 });
    ctx.at(500, () => {
      av.play('punch', ctx.aim);
      const d = drones.pop()!;
      const from = { x: d.g.x, y: d.g.y };
      fx.muzzleFlash(from.x, from.y, Math.atan2(from.y - ctx.ty, from.x - ctx.tx), 0.7, 9);
      ctx.onFrame((_dt, elapsed) => {
        const t = Phaser.Math.Clamp((elapsed - 500) / 500, 0, 1);
        d.g.clear();
        if (t >= 1) return;
        d.g.setPosition(from.x + (ctx.tx - from.x) * t, from.y + (ctx.ty - from.y) * t);
        OilFx.drawDrone(d.g, ctx.tint, ctx.aim, elapsed / 40, d.shots, d.max, 1, false);
        // Exhaust out the back, and the arming lamp beating faster the closer it gets.
        if (elapsed % Math.max(40, 140 - t * 100) < 20) fx.smoke(d.g.x, d.g.y, 1, 4, 5);
      });
      ctx.at(500, () => fx.explosion(ctx.tx, ctx.ty, 68, { debris: 6, smoke: 3 }));
    });
  },
};

export const droneDestroyUpgraded: PreviewScript = {
  duration: 5200,
  caption: 'Overclock — dumps 4 damage per remaining shot at the cursor, then blasts for 5×shots+5',
  run(ctx) {
    const { fx, av } = stage(ctx);
    const drones = swarm(ctx, { count: 3 });
    ctx.at(400, () => {
      av.play('punch', ctx.aim);
      const d = drones.pop()!;
      // It glows blue for the whole sequence — the tell that the magazine is coming out first.
      d.overcharged = true;
      const from = { x: d.g.x, y: d.g.y };
      ctx.onFrame((_dt, elapsed) => {
        if (elapsed < 400 || elapsed > 1800) return;
        d.g.clear();
        d.g.setPosition(from.x, from.y);
        OilFx.drawDrone(d.g, ctx.tint, ctx.aim, elapsed / 30, d.shots, d.max, 1, true);
      });
      // 340ms charge, then three bullets 90ms apart at 4 damage each.
      fx.ring(from.x, from.y, 4, 30, OIL.teal, 340, 3, 9);
      for (let i = 0; i < 3; i++) {
        ctx.at(340 + i * 90, () => {
          fx.beam(from.x, from.y, ctx.tx, ctx.ty, { width: 2.2, color: OIL.teal, duration: 180, impact: 8, depth: 8 });
          const t = ctx.adopt(ctx.scene.add.text(ctx.tx + (i - 1) * 14, ctx.ty - 30, '4', {
            fontSize: '11px', fontFamily: 'Arial Black', color: '#2fd6c0',
          }).setOrigin(0.5).setDepth(12));
          ctx.scene.tweens.add({ targets: t, y: t.y - 18, alpha: 0, duration: 900 });
        });
      }
      // Then the run in, and a blast still sized off the magazine it started with.
      ctx.at(900, () => {
        ctx.onFrame((_dt, elapsed) => {
          const t = Phaser.Math.Clamp((elapsed - 1300) / 500, 0, 1);
          if (t <= 0) return;
          d.g.clear();
          if (t >= 1) return;
          d.g.setPosition(from.x + (ctx.tx - from.x) * t, from.y + (ctx.ty - from.y) * t);
          OilFx.drawDrone(d.g, ctx.tint, ctx.aim, elapsed / 30, 0, d.max, 1, true);
        });
        ctx.at(900, () => {
          fx.explosion(ctx.tx, ctx.ty, 68, { debris: 6, smoke: 3 });
          const t = ctx.adopt(ctx.scene.add.text(ctx.tx, ctx.ty - 40, '20', {
            fontSize: '13px', fontFamily: 'Arial Black', color: '#ff6600',
          }).setOrigin(0.5).setDepth(12));
          ctx.scene.tweens.add({ targets: t, y: t.y - 20, alpha: 0, duration: 1100 });
        });
      });
    });
  },
};

export const shieldGen: PreviewScript = {
  duration: 6000,
  scale: 0.9,
  caption: 'F — a wood chipper for 5s: shots shredded, 50% a puddle, 25% scrap for an instant drone',
  run(ctx) {
    const { fx, av } = stage(ctx);
    const sx = ctx.cx + 90, sy = ctx.cy;
    const g = ctx.adopt(ctx.scene.add.graphics().setDepth(4));
    const scrapG = ctx.adopt(ctx.scene.add.graphics().setDepth(3));
    let thrownAt = -1, chew = 0, jolt = 0;
    let scrap: { x: number; y: number } | null = null;
    ctx.onFrame((dt, e) => {
      g.clear();
      scrapG.clear();
      if (scrap) OilFx.drawScrap(scrapG, ctx.tint, scrap.x, scrap.y, 2.3, e / 1000, 1);
      if (thrownAt < 0) return;
      const k = Math.min(1, (e - thrownAt) / 300);
      chew += dt / 1000 * 9;
      jolt = Math.max(0, jolt - dt / 200);
      const x = ctx.cx + (sx - ctx.cx) * k;
      OilFx.drawShredder(g, ctx.tint, x, sy, 0, chew, false, jolt, e > 5600 ? Math.max(0, (6000 - e) / 400) : 1, k < 1 ? Math.sin(k * Math.PI) * 18 : 0);
    });
    ctx.at(200, () => { av.play('sweep', ctx.aim); thrownAt = 200; });
    // Enemy rounds coming back at you, chewed up in the mouth.
    [1100, 1900, 2700, 3500].forEach((at, i) => ctx.at(at, () => {
      jolt = 1;
      fx.shrapnel(sx + 30, sy + (i % 2 ? 8 : -8), 4, 22, 9);
      fx.sparks(sx + 30, sy, 5, { speed: 160, life: 260, depth: 9 });
      fx.spatter(sx - 52, sy, 4, { angle: Math.PI, spread: 0.6, speed: 140, size: 2.6, life: 380, depth: 5 });
      if (i === 0 || i === 2) puddle(ctx, { x: sx - 58, y: sy + (i ? 26 : -22), born: at, life: 4000 });
      if (i === 1) scrap = { x: sx - 60, y: sy + 40 };
    }));
    // Walking over the scrap: a drone is built on the spot.
    ctx.at(4300, () => {
      if (!scrap) return;
      ctx.moveCaster(scrap.x, scrap.y);
      fx.sparks(scrap.x, scrap.y, 7, { speed: 110, life: 320, depth: 9 });
      fx.ring(scrap.x, scrap.y, 3, 24, OIL.gold, 300, 2.5, 8);
      scrap = null;
      swarm(ctx, { count: 1 });
    });
  },
};

export const shieldGenUpgraded: PreviewScript = {
  duration: 6000,
  scale: 0.85,
  caption: 'Runaway Shredder — shoot it with a drone laser: it drives at them for 5s, +3s per puddle',
  run(ctx) {
    const { fx } = stage(ctx);
    const drones = swarm(ctx, { count: 2 });
    const sh = { x: ctx.cx + 40, y: ctx.cy + 70, a: 0, driving: false, chew: 0, jolt: 0 };
    const g = ctx.adopt(ctx.scene.add.graphics().setDepth(4));
    const fuel = puddle(ctx, { x: ctx.cx + 110, y: ctx.cy + 40, born: 0 });
    let drank = false;
    ctx.onFrame((dt, e) => {
      const s = dt / 1000;
      sh.jolt = Math.max(0, sh.jolt - s * 5);
      sh.chew += s * (sh.driving ? 22 : 9);
      if (sh.driving) {
        const want = Math.atan2(ctx.ty - sh.y, ctx.tx - sh.x);
        sh.a += Phaser.Math.Angle.Wrap(want - sh.a) * Math.min(1, s * 3.2);
        if (Phaser.Math.Distance.Between(sh.x, sh.y, ctx.tx, ctx.ty) > 34) {
          sh.x += Math.cos(sh.a) * 150 * s;
          sh.y += Math.sin(sh.a) * 150 * s;
        } else if (e % 300 < dt) { fx.shrapnel(ctx.tx, ctx.ty, 3, 18, 9); sh.jolt = 1; }
        if (!drank && Phaser.Math.Distance.Between(sh.x, sh.y, ctx.cx + 110, ctx.cy + 40) < 36) {
          drank = true; fuel.drink();
          fx.spatter(sh.x, sh.y, 6, { speed: 110, size: 3, life: 380, depth: 5 });
        }
      }
      g.clear();
      OilFx.drawShredder(g, ctx.tint, sh.x, sh.y, sh.a, sh.chew, sh.driving, sh.jolt, 1, 0);
    });
    ctx.at(700, () => {
      const d = drones[0];
      fx.beam(d.g.x, d.g.y, sh.x, sh.y, { width: 2.6, duration: 200, impact: 9, depth: 8 });
      fx.ring(sh.x, sh.y, 8, 60, OIL.flame, 360, 4, 5);
      sh.driving = true;
      sh.a = Math.atan2(ctx.cy + 40 - sh.y, ctx.cx + 110 - sh.x);
    });
  },
};

export const trainMorph: PreviewScript = {
  duration: 6400,
  scale: 0.63,
  caption: 'Q — 7s of train: 8 from the head, 3 per wagon; drive over your puddles for +1s, speed and damage',
  run(ctx) {
    const { fx } = stage(ctx, { noDummy: true });
    // Puddles already down on the loop for the locomotive to drink.
    const spots = [
      { x: ctx.cx + 100, y: ctx.cy - 40 }, { x: ctx.cx + 160, y: ctx.cy + 110 }, { x: ctx.cx - 30, y: ctx.cy + 180 },
    ];
    const pools = spots.map((p) => ({ ...p, pd: puddle(ctx, { x: p.x, y: p.y, born: 0 }), drunk: false }));
    let puddleAcc = 0;
    let lastTail = { x: ctx.cx, y: ctx.cy };
    const head = trainLoop(ctx, (g, cars, e) => {
      for (let i = cars.length - 1; i >= 0; i--) {
        OilFx.drawTrainCar(g, ctx.tint, cars[i].x, cars[i].y, cars[i].a, e / 1000, false, false, i);
      }
      if (cars.length) lastTail = cars[cars.length - 1];
    });
    ctx.onFrame((dt, e) => {
      puddleAcc += dt;
      if (puddleAcc >= 2000) { puddleAcc -= 2000; puddle(ctx, { x: lastTail.x, y: lastTail.y, born: e, life: 5000 }); }
      for (const p of pools) {
        if (p.drunk || Phaser.Math.Distance.Between(head.x, head.y, p.x, p.y) > 42) continue;
        p.drunk = true;
        p.pd.drink();
        fx.spatter(p.x, p.y, 8, { speed: 150, size: 3.4, life: 420, depth: 8 });
        fx.ring(head.x, head.y, 6, 44, OIL.gold, 300, 3, 8);
      }
    });
    ctx.at(200, () => {
      fx.ring(ctx.cx, ctx.cy, 8, 90, OIL.chrome, 420, 5, 8);
      fx.smoke(ctx.cx, ctx.cy, 5, 26, 4);
    });
  },
};

export const trainMorphUpgraded: PreviewScript = {
  duration: 6400,
  scale: 0.63,
  caption: 'Convoy — an Oil Car on the end, plus two of Gunner, Shredder and Rocket cars',
  run(ctx) {
    const { fx } = stage(ctx);
    const kinds: Array<'gunner' | 'rocket'> = ['gunner', 'rocket'];
    let gunAt = 0, rocketAt = 0, oilAt = 0;
    trainLoop(ctx, (g, cars, e) => {
      for (let i = cars.length - 1; i >= 0; i--) {
        const c = cars[i];
        OilFx.drawTrainCar(g, ctx.tint, c.x, c.y, c.a, e / 1000, false, false, i);
        const kind = i === cars.length - 1 ? 'oil' : i === 0 ? kinds[0] : i === 2 ? kinds[1] : null;
        if (!kind) continue;
        const aim = Math.atan2(ctx.ty - c.y, ctx.tx - c.x);
        OilFx.drawConvoyCar(g, ctx.tint, kind, c.x, c.y, c.a, e / 1000, aim, e - rocketAt);
        if (kind === 'gunner' && e - gunAt > 550) {
          gunAt = e;
          fx.beam(c.x, c.y, ctx.tx, ctx.ty, { width: 2.6, duration: 200, impact: 9, depth: 8 });
        }
        if (kind === 'rocket' && e - rocketAt > 2400) {
          rocketAt = e;
          const r = ctx.adopt(ctx.scene.add.graphics().setDepth(9).setPosition(c.x, c.y).setRotation(aim));
          OilFx.drawRocket(r, ctx.tint);
          ctx.scene.tweens.add({
            targets: r, x: ctx.tx, y: ctx.ty, duration: 700,
            onComplete: () => { r.destroy(); fx.explosion(ctx.tx, ctx.ty, 64, { debris: 4, smoke: 2 }); },
          });
        }
        if (kind === 'oil' && e - oilAt > 1500) {
          oilAt = e;
          puddle(ctx, { x: c.x, y: c.y, born: e, life: 4000 });
        }
      }
    });
  },
};

// ══ PASSIVES ══════════════════════════════════════════════════════════

export const passiveDroneSwarm: PreviewScript = {
  duration: 6000,
  caption: 'Passive — 6 drones, 3 shots each; every volley spends one from all of them at once',
  run(ctx) {
    const { fx, av } = stage(ctx);
    const drones = swarm(ctx, { count: 6 });
    // Three volleys, and the pip strips visibly emptying.
    [800, 2200, 3600].forEach((at) => ctx.at(at, () => {
      av.play('punch', ctx.aim);
      for (const d of drones) {
        fx.beam(d.g.x, d.g.y, ctx.tx, ctx.ty, { width: 2.6, duration: 200, impact: 9, depth: 8 });
        d.shots = Math.max(0, d.shots - 1);
      }
      fx.flash(ctx.tx, ctx.ty, 24);
    }));
    // Then they are gone — a drone at zero shots is destroyed, not reloaded.
    ctx.at(4000, () => {
      for (const d of drones) {
        fx.sparks(d.g.x, d.g.y, 4, { speed: 90, life: 320, depth: 8 });
        fx.smoke(d.g.x, d.g.y, 1, 7, 5);
        d.g.clear();
      }
      drones.length = 0;
    });
  },
};

export const passiveOilPuddles: PreviewScript = {
  duration: 6000,
  caption: 'Passive — 30px, 12s. Oily for 8s inside; lit, 2 dmg every 0.3s and Burning for 5s',
  run(ctx) {
    const { fx } = stage(ctx);
    const p = puddle(ctx, { x: ctx.tx, y: ctx.ty, born: 300 });
    ctx.at(300, () => fx.spatter(ctx.tx, ctx.ty, 5, { speed: 90, size: 3, life: 420, fall: 50, depth: 3 }));
    // Coated first — inert, but one laser away from being on fire.
    ctx.at(900, () => {
      const t = ctx.adopt(ctx.scene.add.text(ctx.tx, ctx.ty - 36, '🛢️ OILY 8s', {
        fontSize: '11px', fontFamily: 'Arial Black', color: '#c47a2a',
      }).setOrigin(0.5).setDepth(12));
      ctx.scene.tweens.add({ targets: t, y: t.y - 12, alpha: 0, duration: 1600 });
    });
    // Then a beam lights it: it burns twice as hot for half as long.
    ctx.at(2200, () => {
      fx.beam(ctx.cx + 30, ctx.cy, ctx.tx, ctx.ty, { width: 2.6, duration: 200, impact: 9, depth: 8 });
      p.ignite();
      fx.flash(ctx.tx, ctx.ty, 15, 4);
      fx.ring(ctx.tx, ctx.ty, 4, 38, OIL.flame, 340, 4, 3);
      fx.gusher(ctx.tx, ctx.ty, 24, 8, 3);
      fx.smoke(ctx.tx, ctx.ty, 2, 21, 3);
      // 2 damage every 0.3s while they stand in it.
      for (let i = 1; i <= 10; i++) {
        ctx.at(i * 300, () => {
          const t = ctx.adopt(ctx.scene.add.text(ctx.tx + ((i % 3) - 1) * 10, ctx.ty - 22, '2', {
            fontSize: '10px', fontFamily: 'Arial', color: '#ff6600',
          }).setOrigin(0.5).setDepth(12));
          ctx.scene.tweens.add({ targets: t, y: t.y - 14, alpha: 0, duration: 600 });
        });
      }
    });
  },
};

// ══ PERKS ═════════════════════════════════════════════════════════════

export const perkBioFuel: PreviewScript = {
  duration: 5600,
  caption: 'Perk — 5 shots a drone instead of 3: 67% more volleys off the same build-up',
  run(ctx) {
    const { fx, av } = stage(ctx);
    const drones = swarm(ctx, { count: 4, shots: 5 });
    // Five volleys off one build, which a 3-shot fleet cannot reach.
    for (let i = 0; i < 5; i++) {
      ctx.at(600 + i * 900, () => {
        av.play('punch', ctx.aim);
        for (const d of drones) {
          fx.beam(d.g.x, d.g.y, ctx.tx, ctx.ty, { width: 2.6, duration: 200, impact: 9, depth: 8 });
          d.shots = Math.max(0, d.shots - 1);
        }
        fx.flash(ctx.tx, ctx.ty, 22);
        const t = ctx.adopt(ctx.scene.add.text(ctx.tx, ctx.ty - 32, `VOLLEY ${i + 1}/5`, {
          fontSize: '10px', fontFamily: 'Arial Black', color: '#ffaa00',
        }).setOrigin(0.5).setDepth(12));
        ctx.scene.tweens.add({ targets: t, y: t.y - 14, alpha: 0, duration: 800 });
      });
    }
  },
};

export const perkGasoline: PreviewScript = {
  duration: 6400,
  caption: 'Divine perk — 50% of builds roll a special: Med, Bash, Blast or the 5-shot Prime',
  run(ctx) {
    const { fx, av } = stage(ctx);
    const drones = swarm(ctx, { count: 0 });
    const kinds: Array<{ kind: 'med' | 'bash' | 'blast' | 'prime'; tag: string }> = [
      { kind: 'med', tag: '💊 Med-Drone' },
      { kind: 'bash', tag: '🥊 Bash-Drone' },
      { kind: 'blast', tag: '💣 Blast-Drone' },
      { kind: 'prime', tag: '⭐ Drone-Prime' },
    ];
    av.setHold('spray', ctx.aim);
    kinds.forEach((k, i) => ctx.at(400 + i * 700, () => {
      const g = ctx.adopt(ctx.scene.add.graphics().setDepth(8));
      const d = { g, angle: (i / 4) * Math.PI * 2, shots: k.kind === 'prime' ? 5 : 3, max: k.kind === 'prime' ? 5 : 3, spin: 0, overcharged: false };
      drones.push(d);
      // The badge slung under the chassis, which is how you tell them apart on the orbit.
      ctx.onFrame((_dt, elapsed) => OilFx.drawDroneBadge(g, ctx.tint, k.kind, elapsed / 40));
      const sx = ctx.cx + Math.cos(d.angle) * 46, sy = ctx.cy + Math.sin(d.angle) * 46;
      fx.sparks(sx, sy, 7, { speed: 110, life: 320, fall: 40, depth: 9 });
      const t = ctx.adopt(ctx.scene.add.text(sx, sy - 28, `${k.tag}!`, {
        fontSize: '10px', fontFamily: 'Arial Black', color: '#ffaa33',
      }).setOrigin(0.5).setDepth(12));
      ctx.scene.tweens.add({ targets: t, y: t.y - 14, alpha: 0, duration: 1400 });
    }));
    // The Bash-Drone spending its shot: a ram, not a laser.
    ctx.at(4200, () => {
      av.setHold(null);
      av.play('punch', ctx.aim);
      fx.sparks(ctx.tx, ctx.ty, 8, { angle: Math.PI, spread: 1.1, speed: 220, life: 320 });
      fx.ring(ctx.tx, ctx.ty, 6, 40, OIL.gold, 280, 3, 9);
      const t = ctx.adopt(ctx.scene.add.text(ctx.tx, ctx.ty - 34, '10 + SHOVE', {
        fontSize: '11px', fontFamily: 'Arial Black', color: '#ffaa00',
      }).setOrigin(0.5).setDepth(12));
      ctx.scene.tweens.add({ targets: t, y: t.y - 18, alpha: 0, duration: 1200 });
    });
  },
};

// ══ MASTERY ═══════════════════════════════════════════════════════════

export const masteryDroneFleet: PreviewScript = {
  duration: 6400,
  caption: 'Mastery passive — a dial picks the build: Base (saw rotors), Medi, Bruiser or Rocket drones',
  run(ctx) {
    stage(ctx);
    const kinds: Array<'base' | 'medi' | 'bruiser' | 'rocket'> = ['base', 'medi', 'bruiser', 'rocket'];
    const badge: Record<string, 'medi' | 'bash' | 'rocket' | null> = { base: null, medi: 'medi', bruiser: 'bash', rocket: 'rocket' };
    const dial = ctx.adopt(ctx.scene.add.graphics().setDepth(12));
    const label = ctx.adopt(ctx.scene.add.text(ctx.cx, ctx.cy + 92, '', {
      fontSize: '11px', fontFamily: 'Arial Black', color: '#ffd27a',
    }).setOrigin(0.5).setDepth(12));
    const drones = [0, 1, 2].map(() => ctx.adopt(ctx.scene.add.graphics().setDepth(8)));
    let rot = 0;
    ctx.onFrame((dt, e) => {
      const i = Math.floor(e / 1600) % 4;
      const k = kinds[i];
      const want = -(i / 4) * Math.PI * 2;
      rot += Phaser.Math.Angle.Wrap(want - rot) * Math.min(1, dt / 66);
      dial.clear();
      OilFx.drawFleetDial(dial, ctx.tint, ctx.cx - 120, ctx.cy + 60, 30, rot, kinds, k, e / 1000);
      label.setText(k[0].toUpperCase() + k.slice(1) + ' Drones');
      drones.forEach((g, j) => {
        const a = e / 1000 * 0.9 + (j / 3) * Math.PI * 2;
        g.setPosition(ctx.cx + Math.cos(a) * 46, ctx.cy + Math.sin(a) * 46);
        g.clear();
        const spin = e / 40;
        OilFx.drawDrone(g, ctx.tint, ctx.aim, spin, k === 'rocket' ? 2 : 3, k === 'rocket' ? 2 : 3, 1, false);
        const b = badge[k];
        if (b) OilFx.drawDroneBadge(g, ctx.tint, b, spin);
        else OilFx.drawRotorBlades(g, ctx.tint, spin);
      });
    });
  },
};

export const masteryTurret: PreviewScript = {
  duration: 6000,
  scale: 0.9,
  caption: 'Mastery — every drone built into a 50 HP turret you sit in; more drones, faster fire',
  run(ctx) {
    const { fx, av } = stage(ctx);
    const drones = swarm(ctx, { count: 4 });
    const tx = ctx.cx, ty = ctx.cy;
    const g = ctx.adopt(ctx.scene.add.graphics().setDepth(4));
    let built = false;
    let heat = 0;
    ctx.onFrame((dt) => {
      g.clear();
      if (!built) return;
      heat = Math.max(0, heat - dt / 600);
      OilFx.drawTurret(g, ctx.tint, tx, ty, 24, ctx.aim, 1, true, heat, heat);
    });
    ctx.at(400, () => {
      av.play('slam', ctx.aim);
      for (const d of drones) { fx.beam(d.g.x, d.g.y, tx, ty, { width: 2, color: OIL.teal, duration: 260, impact: 8, depth: 9 }); d.g.clear(); }
      drones.length = 0;
      built = true;
      fx.ring(tx, ty, 6, 56, OIL.chrome, 380, 5, 5);
    });
    // Four drones in the rack: one round every 150ms, each drone's own kind in turn.
    for (let i = 0; i < 30; i++) {
      ctx.at(1000 + i * 150, () => {
        heat = 1;
        const mx = tx + Math.cos(ctx.aim) * 39, my = ty + Math.sin(ctx.aim) * 39;
        if (i % 4 === 3) {
          const r = ctx.adopt(ctx.scene.add.graphics().setDepth(9).setPosition(mx, my).setRotation(ctx.aim));
          OilFx.drawRocket(r, ctx.tint);
          ctx.scene.tweens.add({ targets: r, x: ctx.tx, y: ctx.ty, duration: 260, onComplete: () => { r.destroy(); fx.explosion(ctx.tx, ctx.ty, 40, { debris: 3, smoke: 1 }); } });
        } else {
          fx.beam(mx, my, ctx.tx, ctx.ty, { width: 2.4, color: OIL.teal, duration: 150, impact: 8, depth: 9 });
        }
      });
    }
  },
};
