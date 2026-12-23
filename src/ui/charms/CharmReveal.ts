import Phaser from 'phaser';
import { FONT_DISPLAY, FONT_UI } from '../Theme';
import { Sfx } from '../../audio';
import { CharmDef, describeCharm } from '../../data/charms/CharmTypes';
import { drawRune, runeColor } from './RuneArt';
import { glowing } from './Strokes';

/** A charm coming up out of the water on the line: over the world, gone by itself. */
export function revealCharm(scene: Phaser.Scene, c: CharmDef): void {
  const W = scene.scale.width, H = scene.scale.height, col = glowing(runeColor(c));
  const g = scene.add.graphics().setScrollFactor(0).setDepth(32000);
  const st = { y: H + 60, r: 40, heat: 1, a: 0 };
  const label = (y: number, s: string, size: number, color: string, font: string) => scene.add.text(W / 2, y, s, {
    fontFamily: font, fontSize: `${size}px`, color, stroke: '#000', strokeThickness: 5, align: 'center',
  }).setOrigin(0.5).setScrollFactor(0).setDepth(32001).setAlpha(0);
  const texts = [
    label(H / 2 + 62, c.name.toUpperCase(), 26, '#ffe2b0', FONT_DISPLAY),
    label(H / 2 + 96, describeCharm(c.base).join('\n'), 16, '#f2e6d0', FONT_UI),
  ];
  const draw = () => {
    g.clear();
    g.fillStyle(0x05040a, 0.55 * st.a); g.fillRect(-20, -20, W + 40, H + 40);
    for (let i = 0; i < 12; i++) {
      const a = scene.time.now / 1800 + (i / 12) * Math.PI * 2, len = 130 + (i % 3) * 46;
      g.fillStyle(col, 0.1 * st.a);
      g.fillTriangle(W / 2, st.y, W / 2 + Math.cos(a - 0.07) * len, st.y + Math.sin(a - 0.07) * len, W / 2 + Math.cos(a + 0.07) * len, st.y + Math.sin(a + 0.07) * len);
    }
    drawRune(g, c, W / 2, st.y, st.r, { heat: st.heat });
  };
  scene.events.on('update', draw);
  const end = () => { scene.events.off('update', draw); scene.events.off('shutdown', end); };
  scene.events.once('shutdown', end);
  scene.tweens.add({ targets: st, y: H / 2 - 40, r: 72, a: 1, duration: 520, ease: 'Back.easeOut', onComplete: () => Sfx.play('charm-slam') });
  scene.tweens.add({ targets: st, heat: 0.1, delay: 520, duration: 700 });
  scene.tweens.add({ targets: texts, alpha: 1, delay: 560, duration: 240 });
  scene.tweens.add({ targets: texts, alpha: 0, delay: 3600, duration: 300 });
  scene.tweens.add({ targets: st, a: 0, r: 0.1, delay: 3600, duration: 300, onComplete: () => { end(); g.destroy(); texts.forEach((t) => t.destroy()); } });
}
