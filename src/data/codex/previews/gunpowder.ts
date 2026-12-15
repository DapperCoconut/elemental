import Phaser from 'phaser';
import { PreviewScript, PreviewCtx } from '../../../ui/AbilityPreview';
import { GUNPOWDER, GunpowderAvatar, GunpowderFx } from '../../../elements/kits/GunpowderVisuals';

/**
 * Gunpowder's showcases. Since the 2026-12-14 revamp only the mastery passive (Fireworks) has
 * one; the new abilities fall back to the codex placeholder card until they get theirs.
 */

function dummy(ctx: PreviewCtx, x: number, y: number): void {
  ctx.capture(() => {
    const g = ctx.scene.add.graphics().setDepth(4);
    g.fillStyle(0x2b2f3d, 1); g.fillCircle(x, y, 17);
    g.fillStyle(0x3c4254, 1); g.fillCircle(x, y, 13);
    g.fillStyle(0x8e97ad, 0.9); g.fillCircle(x - 5, y - 4, 3.2); g.fillCircle(x + 5, y - 4, 3.2);
    return g;
  });
}

function float(ctx: PreviewCtx, x: number, y: number, text: string, color: string, size = 11): void {
  const t = ctx.adopt(ctx.scene.add.text(x, y, text, {
    fontSize: `${size}px`, fontFamily: 'Arial Black', color,
  }).setOrigin(0.5).setDepth(14));
  ctx.scene.tweens.add({ targets: t, y: y - 16, alpha: 0, duration: 900 });
}

export const masteryFireworks: PreviewScript = {
  duration: 7000,
  scale: 0.9,
  bodyTexture: '',
  caption: 'Fireworks — scrape the wall to plant one; 1s later it crosses for 10, then bursts for 10',
  run(ctx) {
    const fx = ctx.capture(() => new GunpowderFx(ctx.scene, ctx.tint).setSink(ctx.sink));
    const at = { x: 46, y: ctx.cy };
    if (ctx.scene.textures.exists('elem-gunpowder')) {
      const body = ctx.adopt(ctx.scene.add.image(at.x, at.y, 'elem-gunpowder').setDepth(5));
      ctx.onFrame(() => body.setPosition(at.x, at.y));
    }
    const av = ctx.useAvatar(() => new GunpowderAvatar(ctx.scene, ctx.tint, 'player'));
    av.setMastered(true);
    ctx.onFrame((dt) => av.update(dt, at.x, at.y, 1));
    const victim = { x: ctx.w * 0.62, y: ctx.cy - 40 };
    dummy(ctx, victim.x, victim.y);

    const tubes: { x: number; y: number; born: number; fired: boolean }[] = [];
    const flights: { x: number; y: number; live: boolean }[] = [];
    const g = ctx.adopt(ctx.scene.add.graphics().setDepth(6));

    ctx.onFrame((dt, elapsed) => {
      g.clear();
      // Scraping the left wall plants one every 0.5s, never within 48px of another.
      if (elapsed > 400 && elapsed < 3000) {
        at.y = ctx.cy + Math.sin(elapsed / 400) * 70;
        const last = tubes[tubes.length - 1];
        if (!last || (elapsed - last.born >= 500 && Math.abs(at.y - last.y) >= 48)) {
          tubes.push({ x: 6, y: at.y, born: elapsed, fired: false });
        }
      }
      for (const t of tubes) {
        const fuse = Phaser.Math.Clamp((elapsed - t.born) / 1000, 0, 1);
        if (!t.fired) {
          GunpowderFx.drawFireworkTube(g, ctx.tint, t.x, t.y, 1, 0, fuse, GUNPOWDER.orchid, elapsed / 1000);
          if (fuse >= 1) { t.fired = true; flights.push({ x: t.x, y: t.y, live: true }); }
        }
      }
      for (const f of flights) {
        if (!f.live) continue;
        f.x += 780 * (dt / 1000);
        GunpowderFx.drawFireworkFlight(g, ctx.tint, f.x, f.y, 1, 0, GUNPOWDER.orchid, elapsed / 1000);
        const hit = Phaser.Math.Distance.Between(f.x, f.y, victim.x, victim.y) <= 14;
        if (hit || f.x > ctx.w - 12) {
          f.live = false;
          if (hit) float(ctx, victim.x, victim.y - 24, '10', '#cc44ff', 13);
          fx.starShell(f.x, f.y, 74, GUNPOWDER.orchid, 11);
          float(ctx, f.x, f.y - 40, hit ? 'burst 10 (they are spared)' : 'burst 10', '#e0a8ff', 10);
        }
      }
    });
  },
};
