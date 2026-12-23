import Phaser from 'phaser';
import { PreviewScript, PreviewCtx } from '../../../ui/AbilityPreview';
import { BaseAvatar } from '../../../elements/kits/ElementVisuals';
import { LifeFx, LIFE, LifeAvatar } from '../../../elements/kits/LifeVisuals';

function stage(ctx: PreviewCtx): { fx: LifeFx; av: BaseAvatar } {
  const fx = ctx.capture(() => new LifeFx(ctx.scene, ctx.tint).setSink(ctx.sink));
  const av = ctx.useAvatar(() => new LifeAvatar(ctx.scene, ctx.tint));
  av.setFacing(ctx.aim);
  return { fx, av };
}

/** A plant standing on the floor, drawn with the arena's own `LifeFx.drawPlant`. */
function plantAt(ctx: PreviewCtx, x: number, y: number, kind: string, bornAt: number): void {
  const g = ctx.adopt(ctx.scene.add.graphics().setDepth(4));
  ctx.onFrame((_dt, elapsed) => {
    const age = elapsed - bornAt;
    g.clear();
    if (age < 0) return;
    // Sprouting scale over the first 300ms, then it just stands there breathing.
    const grow = Phaser.Math.Clamp(age / 300, 0, 1);
    LifeFx.drawPlant(g, ctx.tint, kind as never, x, y, elapsed / 1000, { scale: grow });
  });
}

export const petalShotgun: PreviewScript = {
  duration: 1500,
  caption: 'Click — three petals at 8 damage, −15° / 0° / +15°',
  run(ctx) {
    const { fx, av } = stage(ctx);
    ctx.addDummy();
    const fire = (delay: number): void => ctx.at(delay, () => {
      av.play('punch', ctx.aim);
      const angles = [-15, 0, 15].map((d) => d * (Math.PI / 180));
      for (const a of angles) {
        const sx = ctx.cx + Math.cos(a) * 32, sy = ctx.cy + Math.sin(a) * 32;
        fx.petalMuzzle(sx, sy, a, 0.8);
        // The real `proj-life` petal, at the ability's own 480 px/s.
        ctx.fly({
          texture: 'proj-life', from: { x: sx, y: sy },
          to: { x: sx + Math.cos(a) * 300, y: sy + Math.sin(a) * 300 }, speed: 480,
        });
      }
      // Litter shaken loose behind the throw — part of the real cast.
      fx.petalShards(ctx.cx, ctx.cy, 3, 90, 340, 5);
    });
    fire(200);
    fire(900);
  },
};

export const petalShotgunUpgraded: PreviewScript = {
  duration: 1500,
  caption: 'Petal Burst — five petals at 8 damage, a much wider fan',
  run(ctx) {
    const { fx, av } = stage(ctx);
    ctx.addDummy();
    ctx.at(220, () => {
      av.play('punch', ctx.aim);
      for (const deg of [-24, -12, 0, 12, 24]) {
        const a = deg * (Math.PI / 180);
        const sx = ctx.cx + Math.cos(a) * 32, sy = ctx.cy + Math.sin(a) * 32;
        fx.petalMuzzle(sx, sy, a, 0.8);
        // The real `proj-life` petal, at the ability's own 480 px/s.
        ctx.fly({
          texture: 'proj-life', from: { x: sx, y: sy },
          to: { x: sx + Math.cos(a) * 300, y: sy + Math.sin(a) * 300 }, speed: 480,
        });
      }
      fx.petalShards(ctx.cx, ctx.cy, 4, 90, 340, 5);
    });
  },
};

export const plant: PreviewScript = {
  duration: 3600,
  caption: 'E — one seed per cast, five in the ground at once',
  run(ctx) {
    const { fx, av } = stage(ctx);
    av.setHold('sow', ctx.aim);
    // The whole garden filling up, one seed every 5s in real time — compressed here so the
    // cap of five is legible in a single loop.
    const kinds = ['sunflower', 'frost-lily', 'lotus', 'pitcher', 'mushroom'];
    kinds.forEach((kind, i) => {
      const px = ctx.cx + 70 + i * 52;
      const py = ctx.cy + 14 + (i % 2) * 16;
      ctx.at(200 + i * 480, () => {
        fx.overgrowth(px, py, 22);
        fx.spores(px, py, 5, 24, 5);
        plantAt(ctx, px, py, kind, 200 + i * 480);
      });
    });
  },
};

export const plantUpgraded: PreviewScript = {
  duration: 5200,
  caption: 'Cross-Pollination — sow onto a plant to merge them. Frost Lily + Sunflower: Frostbeam',
  run(ctx) {
    const { fx, av } = stage(ctx);
    ctx.addDummy();
    const px = ctx.cx + 110, py = ctx.cy + 14;
    const g = ctx.adopt(ctx.scene.add.graphics().setDepth(4));
    let merged = false;
    let beam = 0;
    ctx.onFrame((dt, elapsed) => {
      const t = elapsed / 1000;
      g.clear();
      if (elapsed < 250) return;
      if (!merged) {
        LifeFx.drawPlant(g, ctx.tint, 'sunflower', px, py, t, { scale: Phaser.Math.Clamp((elapsed - 250) / 300, 0, 1) });
        return;
      }
      LifeFx.drawHybrid(g, ctx.tint, 'sunflower', 'frost-lily', px, py, t, { aim: ctx.aim }, { aim: ctx.aim });
      // Frostbeam: the solar link, sleeved in ice, slowing what it burns.
      beam = Math.min(1, beam + dt / 2600);
      if (elapsed > 2300) {
        LifeFx.drawSolarBeam(g, ctx.tint, px - 9, py - 18, ctx.tx, ctx.ty, beam, t);
        g.lineStyle(7, ctx.tint(LIFE.frost), 0.28);
        g.lineBetween(px - 9, py - 18, ctx.tx, ctx.ty);
      }
    });
    ctx.at(250, () => { av.play('slam', ctx.aim); fx.bloomBurst(px, py, 40, 9, 3); });
    // The second seed sown straight onto the first: they knot together into one plant.
    ctx.at(1300, () => {
      av.play('slam', ctx.aim);
      merged = true;
      fx.bloomBurst(px, py, 46, 12, 3);
      fx.ring(px, py, 6, 58, LIFE.frost, 460, 5, 4);
      ctx.at(110, () => fx.ring(px, py, 6, 66, LIFE.sun, 480, 4, 4));
      fx.vineLash(px - 14, py + 10, px + 14, py - 16, LIFE.frost, 5);
    });
    for (let i = 0; i < 6; i++) {
      ctx.at(2500 + i * 420, () => fx.pollen(ctx.tx, ctx.ty, 4, { speed: 60, life: 360, color: LIFE.frost }));
    }
  },
};

export const grow: PreviewScript = {
  duration: 2800,
  caption: 'R — plants healed 50% and boosted for 5s',
  run(ctx) {
    const { fx, av } = stage(ctx);
    const spots = [[100, 10], [156, 24], [212, 6]];
    spots.forEach(([dx, dy], i) => plantAt(ctx, ctx.cx + dx, ctx.cy + dy, ['sunflower', 'frost-lily', 'lotus'][i], 0));
    ctx.at(400, () => {
      av.play('sweep', ctx.aim);
      const gx = ctx.cx + 156, gy = ctx.cy + 14;
      fx.bloomBurst(gx, gy, 110, 16, 5);
      fx.ring(gx, gy, 20, 130, LIFE.sun, 520, 5, 5);
      fx.pollen(gx, gy, 22, { speed: 90, life: 900 });
      for (const [dx, dy] of spots) ctx.at(120, () => fx.healBloom(ctx.cx + dx, ctx.cy + dy, 26));
    });
  },
};

export const growUpgraded: PreviewScript = {
  duration: 7000,
  caption: 'Perma-Fertilize — each cast leaves a permanent stack, up to three blue stars',
  run(ctx) {
    const { fx, av } = stage(ctx);
    const spots: [number, number][] = [[100, 10], [156, 24], [212, 6]];
    const kinds = ['sunflower', 'frost-lily', 'lotus'];
    let stacks = 0;
    const g = ctx.adopt(ctx.scene.add.graphics().setDepth(4));
    const stars = ctx.adopt(ctx.scene.add.graphics().setDepth(9));
    ctx.onFrame((_dt, elapsed) => {
      const t = elapsed / 1000;
      g.clear();
      stars.clear();
      spots.forEach(([dx, dy], i) => {
        const x = ctx.cx + dx, y = ctx.cy + dy;
        // `fert` is the kit's own flag — the plant is genuinely painted bigger and faster.
        LifeFx.drawPlant(g, ctx.tint, kinds[i] as never, x, y, t, { fert: stacks > 0 });
        // The blue stars, which are the whole readout of a permanent stack.
        for (let s = 0; s < stacks; s++) {
          const sx = x - 8 + s * 8;
          const sy = y - 32 + Math.sin(t * 2.4 + s) * 1.6;
          stars.fillStyle(ctx.tint(0x66ccff), 0.95);
          for (let p = 0; p < 5; p++) {
            const a = -Math.PI / 2 + (p / 5) * Math.PI * 2;
            stars.fillCircle(sx + Math.cos(a) * 3, sy + Math.sin(a) * 3, 1.5);
          }
          stars.fillStyle(0xffffff, 0.9);
          stars.fillCircle(sx, sy, 1.6);
        }
      });
    });

    // Three casts, three stacks, and then a fourth that does nothing — the cap is the point.
    const cast = (at: number, capped: boolean): void => {
      ctx.at(at, () => {
        av.play('sweep', ctx.aim);
        const gx = ctx.cx + 156, gy = ctx.cy + 14;
        fx.bloomBurst(gx, gy, 110, 16, 5);
        fx.ring(gx, gy, 20, 130, capped ? LIFE.rot : LIFE.sun, 520, 5, 5);
        fx.pollen(gx, gy, 22, { speed: 90, life: 900 });
        for (const [dx, dy] of spots) fx.healBloom(ctx.cx + dx, ctx.cy + dy, 26);
        if (!capped) { stacks += 1; return; }
        const note = ctx.adopt(ctx.scene.add.text(gx, gy - 52, '3 STARS — CAPPED', {
          fontSize: '10px', fontFamily: '"Trebuchet MS", "Segoe UI", Tahoma, sans-serif',
          color: '#7a5a2a', stroke: '#2a1d12', strokeThickness: 3,
        }).setOrigin(0.5).setDepth(10));
        let age = 0;
        ctx.onFrame((dt) => { age += dt; note.setAlpha(Phaser.Math.Clamp(1 - age / 1400, 0, 1)); });
      });
    };
    cast(400, false);
    cast(1900, false);
    cast(3400, false);
    cast(5200, true);
  },
};

/** A Vine Swing: the caster swings to the plant and the wall goes up round it. */
function vineSwing(ctx: PreviewCtx, fx: LifeFx, av: BaseAvatar, px: number, py: number, thorny: boolean): void {
  const wall = ctx.adopt(ctx.scene.add.graphics().setDepth(7));
  ctx.at(300, () => {
    av.play('clap', ctx.aim);
    fx.vineLash(ctx.cx, ctx.cy, px, py, thorny ? LIFE.thorn : LIFE.leaf, 5);
    fx.ring(px, py, 10, 82, thorny ? LIFE.thorn : LIFE.leaf, 440, 5, 5);
    // Lands just inside the wall, between the plant and where it came from.
    ctx.glideCaster({ to: { x: px - 26, y: py }, ms: 320, ease: 'out' });
    ctx.onFrame((_dt, elapsed) => {
      wall.clear();
      const left = 3300 - elapsed;
      if (left <= 0) return;
      const fade = left < 500 ? 0.45 + 0.55 * Math.abs(Math.sin(left / 50)) : 1;
      LifeFx.drawVineWall(wall, ctx.tint, px, py, 82, elapsed / 1000 * 0.9, thorny, fade);
    });
  });
}

export const thorns: PreviewScript = {
  duration: 4400,
  caption: 'F — swing to a plant; for 3s it is invincible inside a wall that stops shots and enemies',
  run(ctx) {
    const { fx, av } = stage(ctx);
    const px = ctx.cx + 150, py = ctx.cy + 12;
    plantAt(ctx, px, py, 'frost-lily', 0);
    plantAt(ctx, px + 42, py + 28, 'lotus', 0);
    vineSwing(ctx, fx, av, px, py, false);
    // Incoming shots stop dead at the wall.
    [900, 1600, 2300].forEach((at) => ctx.at(at, () => ctx.fly({
      texture: 'proj-life', from: { x: ctx.cx + 420, y: py - 10 }, to: { x: px + 84, y: py - 6 }, speed: 520,
      onHit: () => fx.petalShards(px + 84, py - 6, 4, 140, 340, 6, LIFE.leaf),
    })));
    ctx.at(3300, () => { fx.healBloom(px, py, 40); fx.ring(px, py, 10, 70, LIFE.lily, 520, 4, 6); });
  },
};

export const thornsUpgraded: PreviewScript = {
  duration: 4400,
  caption: 'Thorn Guard — blocked shots stab back at the shooter; the wall bursts into 12 thorns',
  run(ctx) {
    const { fx, av } = stage(ctx);
    const px = ctx.cx + 130, py = ctx.cy + 12;
    plantAt(ctx, px, py, 'frost-lily', 0);
    ctx.addDummy();
    vineSwing(ctx, fx, av, px, py, true);
    [900, 1700, 2500].forEach((at) => ctx.at(at, () => ctx.fly({
      texture: 'proj-life', from: { x: ctx.tx, y: ctx.ty }, to: { x: px + 84, y: py - 4 }, speed: 520,
      onHit: () => {
        fx.vineLash(px + 84, py - 4, ctx.tx, ctx.ty, LIFE.thorn, 5);
        fx.thornSpray(ctx.tx, ctx.ty, 4, 6);
      },
    })));
    ctx.at(3300, () => {
      fx.thornSpray(px, py, 12, 6);
      fx.ring(px, py, 66, 107, LIFE.thorn, 360, 4, 5);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        ctx.fly({
          texture: 'proj-life', from: { x: px + Math.cos(a) * 82, y: py + Math.sin(a) * 82 },
          to: { x: px + Math.cos(a) * 260, y: py + Math.sin(a) * 260 }, speed: 420,
        });
      }
      fx.healBloom(px, py, 40);
    });
  },
};

export const thornDrag: PreviewScript = {
  duration: 5000,
  scale: 0.9,
  caption: 'Q — every plant fertilized, then 7.5s of your incoming damage split across the garden',
  run(ctx) {
    const { fx, av } = stage(ctx);
    const spots = [[92, 6], [140, 26], [190, 2], [232, 22]];
    spots.forEach(([dx, dy], i) => plantAt(ctx, ctx.cx + dx, ctx.cy + dy, ['sunflower', 'frost-lily', 'lotus', 'pitcher'][i], 0));
    ctx.at(300, () => {
      av.play('raise', ctx.aim, 900);
      fx.canopy(ctx.cx, ctx.cy, 24, 140, 6);
      fx.bloomBurst(ctx.cx, ctx.cy, 120, 18, 5);
      fx.ring(ctx.cx, ctx.cy, 22, 280, LIFE.pale, 620, 6, 5);
      ctx.at(140, () => fx.ring(ctx.cx, ctx.cy, 18, 350, LIFE.lime, 700, 4, 5));
      fx.spores(ctx.cx, ctx.cy, 7, 110, 4);
      // The whole garden fertilized at once.
      for (const [dx, dy] of spots) {
        fx.healBloom(ctx.cx + dx, ctx.cy + dy, 22, 5, LIFE.pollen);
        fx.pollen(ctx.cx + dx, ctx.cy + dy + 10, 6, { speed: 40, life: 700, color: LIFE.pollen });
      }
      // The redirect: damage arriving at the caster is shared out along tethers to the plants.
      for (let i = 0; i < 4; i++) {
        ctx.at(900 + i * 900, () => {
          fx.flash(ctx.cx, ctx.cy, 22);
          for (const [dx, dy] of spots) {
            fx.vineLash(ctx.cx, ctx.cy, ctx.cx + dx, ctx.cy + dy, LIFE.stem);
            fx.wilt(ctx.cx + dx, ctx.cy + dy, 20);
          }
        });
      }
    });
  },
};

export const thornDragUpgraded: PreviewScript = {
  duration: 4800,
  scale: 0.9,
  caption: 'Cycle of Life — each plant that dies during it heals you 20 and throws a pinecone',
  run(ctx) {
    const { fx, av } = stage(ctx);
    ctx.addDummy();
    const spots = [[92, 36], [140, 56], [190, 40]];
    spots.forEach(([dx, dy], i) => plantAt(ctx, ctx.cx + dx, ctx.cy + dy, ['sunflower', 'frost-lily', 'lotus'][i], 0));
    const cones = ctx.adopt(ctx.scene.add.graphics().setDepth(8));
    const flying: { x: number; y: number; t: number }[] = [];
    ctx.onFrame((dt, elapsed) => {
      cones.clear();
      for (let i = flying.length - 1; i >= 0; i--) {
        const c = flying[i];
        c.t += dt / 700;
        const k = Math.min(1, c.t);
        const x = c.x + (ctx.tx - c.x) * k, y = c.y + (ctx.ty - c.y) * k - Math.sin(k * Math.PI) * 30;
        LifeFx.drawPinecone(cones, ctx.tint, x, y, elapsed / 1000 * 9);
        if (k < 1) continue;
        flying.splice(i, 1);
        fx.flash(ctx.tx, ctx.ty, 26, 7);
        fx.petalShards(ctx.tx, ctx.ty, 10, 200, 460, 7, LIFE.bark);
        for (let p = 0; p < 8; p++) {
          const a = (p / 8) * Math.PI * 2;
          ctx.fly({
            texture: 'proj-life', from: { x: ctx.tx + Math.cos(a) * 26, y: ctx.ty + Math.sin(a) * 26 },
            to: { x: ctx.tx + Math.cos(a) * 200, y: ctx.ty + Math.sin(a) * 200 }, speed: 420,
          });
        }
      }
    });
    ctx.at(300, () => {
      av.play('raise', ctx.aim, 900);
      fx.canopy(ctx.cx, ctx.cy, 24, 140, 6);
      fx.bloomBurst(ctx.cx, ctx.cy, 120, 18, 5);
      // Plants going down one at a time: life back to the caster, a pinecone at the enemy.
      spots.forEach(([dx, dy], i) => {
        ctx.at(500 + i * 1100, () => {
          const x = ctx.cx + dx, y = ctx.cy + dy;
          fx.wilt(x, y, 30);
          fx.vineLash(x, y, ctx.cx, ctx.cy, LIFE.lime);
          ctx.at(160, () => fx.healBloom(ctx.cx, ctx.cy, 34));
          flying.push({ x, y: y - 12, t: 0 });
        });
      });
    });
  },
};
