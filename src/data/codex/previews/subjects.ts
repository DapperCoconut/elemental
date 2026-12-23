import Phaser from 'phaser';
import { PreviewScript, PreviewCtx } from '../../../ui/AbilityPreview';
import { BaseAvatar } from '../../../elements/kits/ElementVisuals';
import { FireFx, FIRE, FireAvatar, FireWreath } from '../../../elements/kits/FireVisuals';
import { WaterFx, WATER, WaterAvatar } from '../../../elements/kits/WaterVisuals';
import { LifeFx, LIFE, LifeAvatar, PlantArtType, SEED_COLOR } from '../../../elements/kits/LifeVisuals';
import { EarthFx, EARTH, EarthAvatar, StoneShield } from '../../../elements/kits/EarthVisuals';

/**
 * Showcases for the things that are not keyed abilities: passives, perks and mastery
 * enhancements.
 *
 * These are often the ones most worth watching. A passive has no cast to look for, so a
 * player has nothing to go on but the text; a perk can replace what a key does outright
 * (Hawk reverses the grapple, Alcohol removes Flame Dash's damage); and a mastery
 * enhancement is bought blind from a menu. Same rules as the ability scripts — call the
 * element's real `Fx`, never redraw the art.
 */

// ── Staging helpers, one per element ──────────────────────────────────

function fireStage(ctx: PreviewCtx): { fx: FireFx; av: BaseAvatar } {
  const fx = ctx.capture(() => new FireFx(ctx.scene, ctx.tint).setSink(ctx.sink));
  const av = ctx.useAvatar(() => new FireAvatar(ctx.scene, ctx.tint));
  av.setFacing(ctx.aim);
  return { fx, av };
}
function waterStage(ctx: PreviewCtx): { fx: WaterFx; av: BaseAvatar } {
  const fx = ctx.capture(() => new WaterFx(ctx.scene, ctx.tint).setSink(ctx.sink));
  const av = ctx.useAvatar(() => new WaterAvatar(ctx.scene, ctx.tint));
  av.setFacing(ctx.aim);
  return { fx, av };
}
function lifeStage(ctx: PreviewCtx): { fx: LifeFx; av: BaseAvatar } {
  const fx = ctx.capture(() => new LifeFx(ctx.scene, ctx.tint).setSink(ctx.sink));
  const av = ctx.useAvatar(() => new LifeAvatar(ctx.scene, ctx.tint));
  av.setFacing(ctx.aim);
  return { fx, av };
}
function earthStage(ctx: PreviewCtx): { fx: EarthFx; av: BaseAvatar } {
  const fx = ctx.capture(() => new EarthFx(ctx.scene, ctx.tint).setSink(ctx.sink));
  const av = ctx.useAvatar(() => new EarthAvatar(ctx.scene, ctx.tint));
  av.setFacing(ctx.aim);
  return { fx, av };
}

/** A labelled meter, for passives whose whole content is a number that moves. */
function meter(
  ctx: PreviewCtx, o: { x: number; y: number; w: number; color: number; read: (ms: number) => number },
): void {
  const g = ctx.adopt(ctx.scene.add.graphics().setDepth(9));
  ctx.onFrame((_dt, elapsed) => {
    const v = Phaser.Math.Clamp(o.read(elapsed), 0, 1);
    g.clear();
    g.fillStyle(0x0b0d16, 0.9);
    g.fillRoundedRect(o.x, o.y, o.w, 9, 4);
    g.fillStyle(ctx.tint(o.color), 0.95);
    g.fillRoundedRect(o.x + 1, o.y + 1, Math.max(0, (o.w - 2) * v), 7, 3);
    g.lineStyle(1, ctx.tint(o.color), 0.5);
    g.strokeRoundedRect(o.x, o.y, o.w, 9, 4);
  });
}

// ══ EARTH — passive ═══════════════════════════════════════════════════

export const earthShieldPassive: PreviewScript = {
  duration: 4600,
  caption: 'Passive — 75 HP, tracks the cursor, rebuilds 8s after it breaks',
  run(ctx) {
    const { fx, av } = earthStage(ctx);
    ctx.addDummy();
    // The real slab, swung round the caster to show it only ever guards where you look.
    const s = ctx.capture(() => new StoneShield(ctx.scene, ctx.tint, { depth: 7 }));
    let hp = 1;
    let broken = false;
    ctx.onFrame((dt, elapsed) => {
      // Sweeps through a full arc: the guard is directional, and that is its weakness.
      const ang = Math.sin(elapsed / 700) * 1.5;
      s.setHp(hp);
      s.setPose(ctx.cx + Math.cos(ang) * 34, ctx.cy + Math.sin(ang) * 34, ang);
      s.update(dt);
      void broken;
    });
    // Chipped down, broken, then back up.
    [900, 1500, 2100].forEach((at, i) => ctx.at(at, () => {
      hp = 0.66 - i * 0.33;
      fx.impact(ctx.cx + 34, ctx.cy, 22);
      fx.shatter(ctx.cx + 34, ctx.cy, ctx.aim, EARTH.stone, 6);
    }));
    ctx.at(2600, () => {
      broken = true; hp = 0;
      fx.shatter(ctx.cx + 34, ctx.cy, ctx.aim, EARTH.pale, 16);
      fx.debris(ctx.cx + 34, ctx.cy, 14, { speed: 240, life: 620 });
    });
    ctx.at(3700, () => { hp = 1; broken = false; av.play('slam', ctx.aim); fx.pillar(ctx.cx + 34, ctx.cy, 20, 54); });
  },
};

// ══ PERKS ═════════════════════════════════════════════════════════════

export const firePerkAlcohol: PreviewScript = {
  duration: 5000,
  caption: 'Perk — E is now the flask: 25% less damage for 6s, then a 50% slow for 2s',
  run(ctx) {
    const { fx, av } = fireStage(ctx);
    ctx.addDummy();
    ctx.at(300, () => { av.play('raise', ctx.aim, 400); fx.embers(ctx.cx, ctx.cy - 10, 4, { speed: 50, size: 2, life: 400, rise: 30 }); });
    ctx.at(900, () => {
      av.play('flex');
      fx.bloom(ctx.cx, ctx.cy, 54, 10);
      fx.ring(ctx.cx, ctx.cy, 10, 62, FIRE.gold, 420, 4, 6);
      // Six seconds of resistance, then the comedown.
      const aura = ctx.adopt(ctx.scene.add.graphics().setDepth(4));
      ctx.onFrame((_dt, elapsed) => {
        const t = (elapsed - 900) / 3000;
        aura.clear();
        if (t < 0 || t > 1) return;
        aura.fillStyle(ctx.tint(FIRE.gold), 0.14 + 0.06 * Math.sin(elapsed / 180));
        aura.fillCircle(ctx.cx, ctx.cy, 34);
      });
      ctx.at(3000, () => {
        fx.smoke(ctx.cx, ctx.cy - 6, 4, 22, 5);
        // The slow: the caster visibly stops.
        const slow = ctx.adopt(ctx.scene.add.graphics().setDepth(4));
        ctx.onFrame((_dt, elapsed) => {
          const t = (elapsed - 3900) / 1000;
          slow.clear();
          if (t < 0 || t > 1) return;
          slow.lineStyle(2, ctx.tint(FIRE.deep), 0.5 * (1 - t));
          slow.strokeCircle(ctx.cx, ctx.cy, 26 + 8 * t);
        });
      });
    });
  },
};

export const waterPerkStalagmite: PreviewScript = {
  duration: 4400,
  scale: 0.95,
  caption: 'Perk — Splash plants spikes; your own clicks are relaunched off them for 7',
  run(ctx) {
    const { fx, av } = waterStage(ctx);
    ctx.addDummy();
    const spikes: { x: number; y: number }[] = [];
    ctx.at(300, () => {
      av.play('sweep', ctx.aim);
      for (let i = 0; i < 3; i++) {
        const px = ctx.cx + 80 + i * 62, py = ctx.cy + 10;
        ctx.at(i * 220, () => {
          spikes.push({ x: px, y: py });
          fx.waterSpout(px, py, 9, 34, 5);
          fx.crown(px, py, 22, 7, 3);
        });
      }
    });
    // A click caught by the first spike and thrown on from it — the relay the perk builds.
    ctx.at(1800, () => {
      av.play('punch', ctx.aim);
      fx.muzzleSpray(ctx.cx + 32, ctx.cy, ctx.aim, 0.85);
      ctx.fly({
        texture: 'proj-water', from: { x: ctx.cx + 32, y: ctx.cy }, to: { x: ctx.cx + 80, y: ctx.cy + 10 }, speed: 620,
        onHit: () => {
          fx.splash(ctx.cx + 80, ctx.cy + 10, 20);
          ctx.fly({
            texture: 'proj-water', from: { x: ctx.cx + 80, y: ctx.cy + 10 }, to: { x: ctx.tx, y: ctx.ty }, speed: 500,
            onHit: () => fx.splash(ctx.tx, ctx.ty, 24),
          });
        },
      });
    });
  },
};

export const lifePerkMycology: PreviewScript = {
  duration: 3800,
  caption: 'Perk — every seed grows as a mushroom; those within 170px gain bonus HP',
  run(ctx) {
    const { fx, av } = lifeStage(ctx);
    av.setHold('sow', ctx.aim);
    const spots = [[96, 12], [154, 26], [206, 4]];
    spots.forEach(([dx, dy], i) => {
      const px = ctx.cx + dx, py = ctx.cy + dy;
      ctx.at(300 + i * 500, () => {
        fx.overgrowth(px, py, 22);
        fx.spores(px, py, 6, 26, 5);
        const g = ctx.adopt(ctx.scene.add.graphics().setDepth(4));
        const born = 300 + i * 500;
        ctx.onFrame((_dt, elapsed) => {
          const age = elapsed - born;
          g.clear();
          if (age < 0) return;
          // `mushroom` is the perk's own flag on the arena's plant art.
          LifeFx.drawPlant(g, ctx.tint, 'sunflower', px, py, elapsed / 1000,
            { scale: Phaser.Math.Clamp(age / 300, 0, 1), mushroom: true });
        });
      });
    });
    // The clustering bonus, drawn as the 170px link between neighbours.
    ctx.at(1900, () => {
      const link = ctx.adopt(ctx.scene.add.graphics().setDepth(3));
      ctx.onFrame((_dt, elapsed) => {
        link.clear();
        const a = 0.18 + 0.1 * Math.sin(elapsed / 220);
        link.lineStyle(1.5, ctx.tint(LIFE.glow), a);
        for (let i = 0; i < spots.length - 1; i++) {
          link.lineBetween(ctx.cx + spots[i][0], ctx.cy + spots[i][1],
            ctx.cx + spots[i + 1][0], ctx.cy + spots[i + 1][1]);
        }
      });
      for (const [dx, dy] of spots) fx.healBloom(ctx.cx + dx, ctx.cy + dy, 22);
    });
  },
};

export const earthPerkObsidian: PreviewScript = {
  duration: 3600,
  caption: 'Perk — shield to 100 HP in volcanic glass, and you move 15% slower for it',
  run(ctx) {
    const { fx, av } = earthStage(ctx);
    ctx.addDummy();
    const s = ctx.capture(() => new StoneShield(ctx.scene, ctx.tint, { depth: 7, enhanced: true }));
    ctx.onFrame((dt) => { s.setHp(1); s.setPose(ctx.cx + 34, ctx.cy, 0); s.update(dt); });
    ctx.at(400, () => { av.play('flex'); fx.dust(ctx.cx, ctx.cy + 14, 6, 40, 5); });
    // Blows that would have broken a 75 HP guard simply do not.
    [1100, 1800, 2500].forEach((at) => ctx.at(at, () => {
      fx.impact(ctx.cx + 34, ctx.cy, 26);
      fx.shatter(ctx.cx + 34, ctx.cy, ctx.aim, EARTH.chrome, 5);
    }));
    // And the weight: the caster's own footfalls drag.
    ctx.onFrame((_dt, elapsed) => { if (elapsed % 800 < 20) fx.grit(ctx.cx, ctx.cy + 16, 3, { speed: 60, life: 420 }); });
  },
};

// ══ MASTERY ═══════════════════════════════════════════════════════════

export const fireMasteryBurningBody: PreviewScript = {
  duration: 4200,
  caption: 'Mastery passive — 50 damage in a second and the enemy throws 3 cluster bombs (they can hit you)',
  run(ctx) {
    const { fx } = fireStage(ctx);
    ctx.addDummy();
    const dx = ctx.cx + 110, dy = ctx.cy;
    // A quick flurry of hits adds up to 50 inside the second.
    [400, 650, 900].forEach((at) => ctx.at(at, () => { fx.flash(dx, dy, 14); fx.embers(dx, dy, 3, { speed: 70, size: 2, life: 300 }); }));
    // It blows: three bomblets thrown around it, then crackling off in sequence.
    ctx.at(1100, () => {
      fx.flash(dx, dy, 22);
      for (let i = 0; i < 3; i++) {
        const ang = Math.PI + (i - 1) * 2.1;
        const bx = dx + Math.cos(ang) * 65, by = dy + Math.sin(ang) * 65;
        fx.embers(dx, dy, 4, { angle: ang, spread: 0.22, speed: 140, size: 2.6, life: 300, rise: 10 });
        ctx.at(700 + i * 70, () => fx.explosion(bx, by, 55, { shards: 9, smoke: 1, duration: 320 }));
      }
    });
  },
};

export const fireMasteryHeatwave: PreviewScript = {
  duration: 4000,
  scale: 0.9,
  caption: 'Mastery — 0 damage, but everyone it passes is Exposed for 5s: next hit ×1.5',
  run(ctx) {
    const { fx, av } = fireStage(ctx);
    ctx.addDummy();
    ctx.at(400, () => {
      av.play('sweep', ctx.aim);
      // The wave: 420px at 520 px/s, piercing, doing nothing on contact.
      const g = ctx.adopt(ctx.scene.add.graphics().setDepth(7));
      ctx.onFrame((_dt, elapsed) => {
        const t = Phaser.Math.Clamp((elapsed - 400) / ((420 / 520) * 1000), 0, 1);
        g.clear();
        if (t <= 0 || t >= 1) return;
        const wx = ctx.cx + 30 + 420 * t;
        g.fillStyle(ctx.tint(FIRE.yellow), 0.55 * (1 - t * 0.4));
        g.fillRect(wx - 13, ctx.cy - 45, 26, 90);
        g.fillStyle(ctx.tint(FIRE.white), 0.8 * (1 - t * 0.5));
        g.fillRect(wx - 4, ctx.cy - 45, 8, 90);
      });
      // The mark it leaves, ticking down for its real 5s.
      ctx.at(320, () => {
        const mark = ctx.adopt(ctx.scene.add.graphics().setDepth(8));
        ctx.onFrame((_dt, elapsed) => {
          const t = Phaser.Math.Clamp((elapsed - 720) / 2600, 0, 1);
          mark.clear();
          if (t >= 1) return;
          mark.lineStyle(2, ctx.tint(FIRE.gold), 0.85 * (1 - t));
          mark.strokeCircle(ctx.tx, ctx.ty - 30, 9);
          mark.fillStyle(ctx.tint(FIRE.gold), 0.8 * (1 - t));
          for (let i = 0; i < 8; i++) {
            const a = (i / 8) * Math.PI * 2 + elapsed / 500;
            mark.fillCircle(ctx.tx + Math.cos(a) * 13, ctx.ty - 30 + Math.sin(a) * 13, 1.8);
          }
        });
        // Then the hit that cashes it, landing for half again.
        ctx.at(1600, () => {
          av.play('punch', ctx.aim);
          ctx.fly({
            texture: 'proj-fire', from: { x: ctx.cx + 32, y: ctx.cy }, to: { x: ctx.tx, y: ctx.ty }, speed: 520,
            onHit: () => { fx.explosion(ctx.tx, ctx.ty, 62); mark.clear(); },
          });
        });
      });
    });
  },
};

export const waterMasterySlipstream: PreviewScript = {
  duration: 3600,
  caption: 'Mastery passive — 25% faster in any of your own water',
  run(ctx) {
    const { fx, av } = waterStage(ctx);
    // A road of pools, and the caster visibly quicker along it.
    for (let i = 0; i < 5; i++) {
      const px = ctx.cx + 40 + i * 52;
      ctx.at(150 + i * 120, () => {
        fx.crown(px, ctx.cy + 12, 30, 8, 3);
        const g = ctx.adopt(ctx.scene.add.graphics().setDepth(2));
        ctx.onFrame((_dt, elapsed) => {
          g.clear();
          WaterFx.drawPool(g, ctx.tint, px, ctx.cy + 12, 36, elapsed / 600, 0.9, px * 0.01);
        });
      });
    }
    ctx.at(1000, () => {
      av.play('dash', ctx.aim);
      for (let i = 0; i < 6; i++) {
        ctx.at(i * 260, () => fx.wake(ctx.cx + 40 + i * 40, ctx.cy + 6, ctx.cx + 80 + i * 40, ctx.cy + 6));
      }
    });
  },
};

export const lifeMasteryThornThrash: PreviewScript = {
  duration: 3600,
  caption: 'Mastery passive — clipping your own plant fires 5 thorns at 5 damage, once per 3s',
  run(ctx) {
    const { fx, av } = lifeStage(ctx);
    ctx.addDummy();
    const px = ctx.cx + 120, py = ctx.cy + 10;
    const g = ctx.adopt(ctx.scene.add.graphics().setDepth(4));
    ctx.onFrame((_dt, elapsed) => {
      g.clear();
      LifeFx.drawPlant(g, ctx.tint, 'frost-lily', px, py, elapsed / 1000, {});
    });
    ctx.at(500, () => {
      av.play('punch', ctx.aim);
      ctx.fly({
        texture: 'proj-life', from: { x: ctx.cx + 32, y: ctx.cy }, to: { x: px, y: py }, speed: 480,
        onHit: () => {
          // Five thorns, random directions — the real count and the real damage.
          fx.thornSpray(px, py, 5);
          fx.bloomBurst(px, py, 46, 8, 5);
          for (let i = 0; i < 5; i++) {
            const a = (i / 5) * Math.PI * 2 + 0.6;
            fx.vineLash(px, py, px + Math.cos(a) * 90, py + Math.sin(a) * 90, LIFE.thorn);
          }
        },
      });
    });
    // The 3s per-plant gate: nothing happens on the second clip.
    ctx.at(2200, () => {
      av.play('punch', ctx.aim);
      ctx.fly({
        texture: 'proj-life', from: { x: ctx.cx + 32, y: ctx.cy }, to: { x: px, y: py }, speed: 480,
        onHit: () => fx.pollen(px, py, 5, { speed: 50, life: 420 }),
      });
    });
  },
};

export const lifeMasteryReap: PreviewScript = {
  duration: 5200,
  caption: 'Mastery — harvest a plant: take its HP, and wear it on your back still firing',
  run(ctx) {
    const { fx, av } = lifeStage(ctx);
    ctx.addDummy();
    const px = ctx.cx + 130, py = ctx.cy + 10;
    const g = ctx.adopt(ctx.scene.add.graphics().setDepth(4));
    let strapped = false;
    let shotAt = 0;
    ctx.onFrame((_dt, elapsed) => {
      const t = elapsed / 1000;
      g.clear();
      if (!strapped) {
        LifeFx.drawPlant(g, ctx.tint, 'frost-lily', px, py, t, {});
        return;
      }
      // Riding behind the shoulders, opposite the aim, with a vine harness across the chest.
      const at = ctx.casterAt();
      const back = ctx.aim + Math.PI;
      const bx = at.x + Math.cos(back) * 15, by = at.y - 8 + Math.sin(back) * 7;
      LifeFx.drawPlant(g, ctx.tint, 'frost-lily', bx, by, t, { scale: 0.62, aim: ctx.aim });
      g.lineStyle(3.2, ctx.tint(LIFE.deep), 0.95);
      g.lineBetween(at.x - 8, at.y - 10, at.x + 8, at.y + 8);
      g.lineBetween(at.x + 8, at.y - 10, at.x - 8, at.y + 8);
      g.lineStyle(1.4, ctx.tint(LIFE.lime), 0.9);
      g.lineBetween(at.x - 8, at.y - 10, at.x + 8, at.y + 8);
      g.lineBetween(at.x + 8, at.y - 10, at.x - 8, at.y + 8);
      // Still a Frost Lily: a shard at the enemy every 1.7s.
      if (elapsed - shotAt > 1700) {
        shotAt = elapsed;
        ctx.fly({ texture: 'proj-life', from: { x: bx, y: by - 10 }, to: { x: ctx.tx, y: ctx.ty }, speed: 560,
          onHit: () => fx.pollen(ctx.tx, ctx.ty, 5, { speed: 50, life: 420, color: LIFE.frost }) });
      }
    });
    ctx.at(700, () => {
      av.play('sweep', ctx.aim);
      strapped = true;
      shotAt = 700;
      fx.petalShards(px, py, 10, 210, 520, 6, LIFE.frost);
      fx.vineLash(px, py, ctx.cx, ctx.cy, LIFE.frost);
      ctx.at(160, () => fx.healBloom(ctx.cx, ctx.cy, 40));
    });
  },
};

export const earthMasteryUnbreakable: PreviewScript = {
  duration: 4000,
  caption: 'Mastery passive — cannot be moved, slowed or stunned, and no single hit exceeds 30 damage',
  run(ctx) {
    const { fx, av } = earthStage(ctx);
    ctx.addDummy();
    ctx.onFrame((_dt, elapsed) => { void elapsed; });
    // Blows that would knock anybody else across the arena simply stop.
    [700, 1600, 2500].forEach((at, i) => ctx.at(at, () => {
      fx.impact(ctx.cx + 30, ctx.cy, 46);
      fx.debris(ctx.cx + 30, ctx.cy, 10, { speed: 240, life: 520 });
      // The caster does not move a pixel — the ring stops dead at the body.
      fx.ring(ctx.cx, ctx.cy, 44, 30, EARTH.chrome, 420, 4, 8);
      if (i === 2) { av.play('flex'); fx.dust(ctx.cx, ctx.cy + 14, 8, 46, 5); }
    }));
  },
};

export const lifeTheGarden: PreviewScript = {
  duration: 11000,
  scale: 0.9,
  caption: 'Passive — five plants at once from eight seeds. The board is the kit',
  run(ctx) {
    const { fx, av } = lifeStage(ctx);
    const CAP = 5;
    const seeds: { type: PlantArtType; name: string; hp: number; note: string }[] = [
      { type: 'sunflower', name: 'Sunflower', hp: 30, note: '3s solar link, heats up' },
      { type: 'frost-lily', name: 'Frost Lily', hp: 30, note: 'piercing ice · slow + brittle' },
      { type: 'lotus', name: 'Lotus', hp: 35, note: 'orb: +10 HP, +1 petal' },
      { type: 'mushroom', name: 'Colony', hp: 35, note: '8 spores in a ring' },
      { type: 'pitcher', name: 'Pitcher', hp: 50, note: 'waters plants nearby' },
      { type: 'helicopter', name: 'Helicopter', hp: 70, note: 'spinning blades' },
      { type: 'nightcap', name: 'Nightcap', hp: 25, note: 'poison bombs' },
      { type: 'flaming-sprout', name: 'Fire Sprout', hp: 20, note: 'rapid fire · lives 5s' },
    ];

    interface Planted { type: PlantArtType; x: number; y: number; born: number }
    const bed: Planted[] = [];
    let beamUntil = 0;
    const g = ctx.adopt(ctx.scene.add.graphics().setDepth(4));
    ctx.onFrame((_dt, elapsed) => {
      const t = elapsed / 1000;
      g.clear();
      for (const p of bed) {
        // Growing in: the first half-second of a plant's life is it coming up.
        const grow = Phaser.Math.Clamp((elapsed - p.born) / 500, 0, 1);
        const heat = p.type === 'sunflower' && elapsed < beamUntil ? 1 - (beamUntil - elapsed) / 3000 : 0;
        LifeFx.drawPlant(g, ctx.tint, p.type, p.x, p.y, t, {
          scale: 0.55 + grow * 0.35,
          charge: p.type === 'lotus' ? Math.min(1, (elapsed - p.born) / 2500) : heat,
          spin: t * 7,
        });
        if (heat > 0) LifeFx.drawSolarBeam(g, ctx.tint, p.x, p.y - 16, ctx.tx, ctx.ty, heat, t);
      }
    });
    ctx.addDummy();

    // The seed bar at the top — the choice the codex says is the real decision.
    const bar = ctx.adopt(ctx.scene.add.graphics().setDepth(9));
    let selected = 0;
    ctx.onFrame(() => {
      bar.clear();
      seeds.forEach((s, i) => {
        const x = ctx.cx - (seeds.length * 22) / 2 + i * 22 + 11;
        bar.fillStyle(0x0b0d16, 0.9);
        bar.fillRoundedRect(x - 9, 8, 18, 18, 4);
        bar.fillStyle(ctx.tint(SEED_COLOR[s.type]), i === selected ? 1 : 0.4);
        bar.fillCircle(x, 17, i === selected ? 6 : 4);
        if (i !== selected) return;
        bar.lineStyle(1.5, ctx.tint(LIFE.glow), 0.9);
        bar.strokeRoundedRect(x - 9, 8, 18, 18, 4);
      });
    });

    const say = (x: number, y: number, text: string, color: number): void => {
      const label = ctx.adopt(ctx.scene.add.text(x, y, text, {
        fontSize: '10px', fontFamily: '"Trebuchet MS", "Segoe UI", Tahoma, sans-serif',
        color: `#${color.toString(16).padStart(6, '0')}`, stroke: '#0b0d16', strokeThickness: 3,
      }).setOrigin(0.5).setDepth(11));
      const y0 = y;
      let age = 0;
      ctx.onFrame((dt) => {
        age += dt;
        label.setY(y0 - (age / 900) * 22);
        label.setAlpha(Phaser.Math.Clamp(1 - age / 900, 0, 1));
      });
    };

    // Five plantings, one seed each, filling the board to the cap.
    const spots = [
      { x: ctx.w * 0.22, y: ctx.h * 0.68 },
      { x: ctx.w * 0.38, y: ctx.h * 0.4 },
      { x: ctx.w * 0.62, y: ctx.h * 0.72 },
      { x: ctx.w * 0.78, y: ctx.h * 0.42 },
      { x: ctx.w * 0.5, y: ctx.h * 0.86 },
    ];
    spots.forEach((spot, i) => {
      ctx.at(600 + i * 1200, () => {
        selected = i;
        const s = seeds[i];
        av.play('slam', Math.atan2(spot.y - ctx.cy, spot.x - ctx.cx));
        fx.overgrowth(spot.x, spot.y, 26);
        fx.pollen(spot.x, spot.y, 8, { life: 600 });
        bed.push({ type: s.type, x: spot.x, y: spot.y, born: 600 + i * 1200 });
        say(spot.x, spot.y - 30, `${s.name} · ${s.hp} HP`, SEED_COLOR[s.type]);
        say(spot.x, spot.y - 46, s.note, LIFE.pale);
      });
    });

    // A sixth planting: the oldest plant wilts to make room — the kit's actual rule.
    ctx.at(6800, () => {
      selected = 5;
      const old = bed.shift();
      if (!old) return;
      fx.wilt(old.x, old.y, 22);
      say(ctx.cx, ctx.cy - 26, `🌱 ${CAP}/${CAP} — the oldest makes way`, LIFE.rot);
      const s = seeds[5];
      bed.push({ type: s.type, x: old.x, y: old.y, born: 7000 });
      say(old.x, old.y - 30, `${s.name} · ${s.hp} HP`, SEED_COLOR[s.type]);
    });
    // Then the board earns its keep: the sunflower links up and heats, the lotus orb is eaten.
    ctx.at(7600, () => { beamUntil = 7600 + 3000; });
    ctx.at(9200, () => {
      const lotus = bed.find((p) => p.type === 'lotus');
      if (!lotus) return;
      fx.vineLash(lotus.x, lotus.y - 14, ctx.cx, ctx.cy, LIFE.pollen);
      fx.healBloom(ctx.cx, ctx.cy, 34, 6, LIFE.pollen);
      say(ctx.cx, ctx.cy - 34, '🪷 +10 · +1 petal', LIFE.pollen);
    });
  },
};
