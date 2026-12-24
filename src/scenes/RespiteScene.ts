import Phaser from 'phaser';
import { Sfx } from '../audio';
import { drawBottle } from '../potions/PotionArt';
import { bottleName, bottleText } from '../potions/PotionDefs';
import { countOf } from '../potions/PotionSave';
import { addPosterButton, addScrim, DEPTH, posterText } from '../ui';

/** "You died!", with a Divine Respite in the bag: drink it and carry on, or let the fight end. Over a paused arena. */
export class RespiteScene extends Phaser.Scene {
  private art!: Phaser.GameObjects.Graphics;
  private have: string[] = [];
  private at = 0;

  constructor() { super({ key: 'RespiteScene' }); }

  create(data: { have: string[]; done: (key: string | null) => void }): void {
    const { width, height } = this.scale, cx = width / 2, depth = DEPTH.modalContent;
    this.have = data.have; this.at = data.have.length - 1;
    let over = false;
    const end = (key: string | null): void => {
      if (over) return;
      over = true;
      Sfx.play(key ? 'golem-ritual' : 'ui-close');
      this.scene.stop();
      data.done(key);
    };
    addScrim(this, 0.74, DEPTH.modal);
    posterText(this, cx, 110, 'YOU DIED!', { size: 84, stroke: 13, color: '#ff5a6a', depth });
    this.art = this.add.graphics().setDepth(depth);
    const name = posterText(this, cx, 366, '', { size: 28, depth, color: '#fff0a8' });
    const say = this.add.text(cx, 402, '', { fontSize: '16px', color: '#f2f2ff', align: 'center', wordWrap: { width: 560 } }).setOrigin(0.5).setDepth(depth);
    const show = (): void => { const k = this.have[this.at]; name.setText(`${bottleName(k)}   ×${countOf(k)}`); say.setText(bottleText(k)[0]); };
    show();
    if (this.have.length > 1) addPosterButton(this, { x: cx + 230, y: 250, w: 150, h: 44, label: 'THE OTHER ONE', size: 15, color: 0x4a4a6a, depth, onClick: () => { this.at = 1 - this.at; Sfx.play('ui-tab'); show(); } });
    addPosterButton(this, { x: cx, y: 474, w: 440, h: 76, label: 'DRINK AND FIGHT ON', size: 30, color: 0xe0a92e, depth, onClick: () => end(this.have[this.at]) });
    addPosterButton(this, { x: cx, y: 560, w: 300, h: 54, label: 'ACCEPT DEFEAT', size: 21, color: 0xe8213c, depth, onClick: () => end(null) });
    Sfx.play('defeat');
  }

  update(time: number): void {
    const g = this.art, cx = this.scale.width / 2, bob = Math.sin(time / 500) * 5;
    g.clear();
    for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6 + time / 4200; g.fillStyle(0xfff0a8, 0.07); g.fillTriangle(cx, 250, cx + Math.cos(a) * 190, 250 + Math.sin(a) * 150, cx + Math.cos(a + 0.2) * 190, 250 + Math.sin(a + 0.2) * 150); }
    drawBottle(g, this.have[this.at], cx, 250 + bob, 76, { t: time });
  }
}
