import Phaser from 'phaser';
import { C, DEPTH, FONT_UI, addPosterButton, addScrim, addSlider, addToggle, leanPoints, paintLean, posterText } from '../ui';
import { Sfx } from '../audio';

/**
 * Audio settings, launched as an overlay over whatever scene asked for it.
 *
 * Changes apply and persist as you make them, so there is no OK/Cancel — the
 * only button closes the panel. Dragging the sound slider ticks a reference blip
 * (see `Sfx.setSfxVolume`) so the choice is audible while you make it.
 */
export class AudioSettingsScene extends Phaser.Scene {
  private parentSceneKey: string | null = null;

  constructor() {
    super({ key: 'AudioSettingsScene' });
  }

  init(data: { parentSceneKey?: string }): void {
    this.parentSceneKey = data?.parentSceneKey ?? null;
  }

  create(): void {
    const accent = 0x2ee6c0;

    const close = (): void => {
      if (this.parentSceneKey) this.scene.resume(this.parentSceneKey);
      this.scene.stop();
    };

    addScrim(this, 0.74, DEPTH.modal);
    const cx = this.scale.width / 2, depth = DEPTH.modalContent, g = this.add.graphics().setDepth(DEPTH.modal + 1);
    g.fillStyle(0x07060e, 0.97); g.fillPoints(leanPoints({ x: cx, y: 330, w: 520, h: 400 }), true, true);
    g.lineStyle(3, accent, 1); g.strokePoints(leanPoints({ x: cx, y: 330, w: 520, h: 400 }), true, true);
    paintLean(g, { x: cx - 60, y: 130, w: 320, h: 62 }, 0x0f9f86);
    posterText(this, cx - 60, 130, 'AUDIO', { size: 40, depth });
    const label = (y: number, s: string): void => { posterText(this, cx - 180, y, s, { size: 18, ox: 0, depth }); };

    label(198, 'SOUND EFFECTS');
    addSlider(this, { x: cx - 26, y: 232, w: 300, value: Sfx.getSfxVolume(), accent, depth, onChange: (v) => Sfx.setSfxVolume(v) });
    label(284, 'MUSIC');
    addSlider(this, { x: cx - 26, y: 318, w: 300, value: Sfx.getMusicVolume(), accent: C.arcane, depth, onChange: (v) => Sfx.setMusicVolume(v) });
    label(374, 'MUTE EVERYTHING');
    addToggle(this, { x: cx + 120, y: 374, value: Sfx.isMuted(), accent: C.blood, depth, onChange: (on) => Sfx.setMuted(on) });
    this.add.text(cx - 10, 418, 'Every sound in this game is generated in code.', { fontSize: '13px', fontFamily: FONT_UI, color: '#c9c6e8' }).setOrigin(0.5).setDepth(depth);
    addPosterButton(this, { x: cx - 24, y: 480, w: 300, h: 64, label: 'DONE', size: 28, color: 0x16a34a, depth, onClick: close });

    this.input.keyboard!.on('keydown-ESC', close);
  }
}
