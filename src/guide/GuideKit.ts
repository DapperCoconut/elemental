import Phaser from 'phaser';
import type { ArenaScene } from '../scenes/ArenaScene';
import { C, DEPTH, FONT_UI, hex, mix, posterText } from '../ui';
import { Sfx } from '../audio';

/**
 * The guided first fight: Fire against a Water that stands still until each of Fire's five abilities has been used once,
 * and then fights back for real. ENTER skips the lessons.
 *
 * Nobody can lose during the lessons: both sides are kept topped up until the last one is done.
 */

interface Lesson {
  key: string; title: string; text: string;
  /** Called as the lesson opens. */
  begin?(): void;
  done(): boolean;
}

const WALK = 260, HITS = 3;
/** A breath between a lesson being done and the next one being asked for. */
const BEAT = 650;

export class GuideKit {
  private readonly box: Phaser.GameObjects.Container;
  private readonly cap: Phaser.GameObjects.Text;
  private readonly title: Phaser.GameObjects.Text;
  private readonly text: Phaser.GameObjects.Text;
  private readonly pips: Phaser.GameObjects.Graphics;
  private readonly skipHint: Phaser.GameObjects.Text;
  private readonly lessons: Lesson[];
  private at = 0;
  private passedFor = -1;
  private walked = 0;
  private lastX: number;
  private lastY: number;
  private hits = 0;
  private cast = new Set<string>();
  private bye = 0;

  constructor(private readonly arena: ArenaScene) {
    const used = (id: string) => (): boolean => this.cast.has(id);
    this.lessons = [
      { key: 'W A S D', title: 'MOVE', text: 'Walk around the arena.', done: () => this.walked >= WALK },
      { key: 'CLICK', title: 'FIREBALL', text: `Aim with the mouse. Hit Water ${HITS} times.`, begin: () => { this.hits = 0; }, done: () => this.hits >= HITS },
      { key: 'E', title: 'FLAME DASH', text: 'Dash toward your cursor. It burns whoever you pass.', done: used('flame-dash') },
      { key: 'R', title: 'PRESSURE BOMB', text: 'Plant a bomb at your cursor. It blows 1.5 seconds later.', done: used('pressure-bomb') },
      { key: 'F', title: 'FLAME BODY', text: 'Run twice as fast, but it burns you too. Press F again to stop.', done: () => arena.fireKit.isFlameBodyActive() },
      {
        key: 'Q', title: 'YOUR ULTIMATE', text: 'It charges as you deal and take damage. This one is on the house.',
        begin: () => arena.player.addUltCharge(9999), done: () => this.cast.has('flame-nuke') || this.cast.has('supernova'),
      },
    ];
    const { player, npc } = arena;
    this.lastX = player.x; this.lastY = player.y;
    player.on('cast', this.onCast);
    npc.on('damaged', this.onHit);

    const back = arena.add.graphics();
    back.fillStyle(0x0a0812, 0.82).fillRoundedRect(-280, -46, 560, 92, 10);
    back.lineStyle(2, C.ember, 0.9).strokeRoundedRect(-280, -46, 560, 92, 10);
    this.cap = posterText(arena, -196, -4, '', { size: 24, ox: 0.5, max: 120, color: hex(mix(C.ember, 0xffffff, 0.35)) });
    this.title = posterText(arena, -130, -24, '', { size: 21, ox: 0 });
    this.text = arena.add.text(-128, -6, '', { fontSize: '14px', fontFamily: FONT_UI, fontStyle: 'bold', color: '#f0ecff', wordWrap: { width: 396 } }).setOrigin(0, 0);
    this.pips = arena.add.graphics();
    this.skipHint = arena.add.text(268, 38, 'ENTER TO SKIP', { fontSize: '10px', fontFamily: FONT_UI, fontStyle: 'bold', color: '#a8a4c0' }).setOrigin(1, 1);
    this.box = arena.add.container(arena.scale.width / 2, 132, [back, this.cap, this.title, this.text, this.pips, this.skipHint]).setDepth(DEPTH.overlay);
    arena.input.keyboard!.on('keydown-ENTER', this.skip);
    this.show();
  }

  /** Water does nothing at all until the lessons are over. */
  get holdsNpc(): boolean { return this.at < this.lessons.length; }

  destroy(): void {
    this.arena.input.keyboard?.off('keydown-ENTER', this.skip);
    this.box.destroy();
  }

  private readonly onCast = (id: string): void => { this.cast.add(id); };
  private readonly onHit = (): void => { this.hits++; };
  private readonly skip = (): void => { if (this.holdsNpc && !this.arena.gameEnded) { this.at = this.lessons.length; this.fight(); } };

  private show(): void {
    const l = this.lessons[this.at];
    // An ability pressed early, during another lesson, is asked for again in its own.
    this.cast.clear();
    l.begin?.();
    this.cap.setText(l.key); this.title.setText(l.title); this.text.setText(l.text);
    this.drawPips();
  }

  private drawPips(): void {
    const g = this.pips.clear();
    this.lessons.forEach((_, i) => g.fillStyle(i < this.at ? C.gold : i === this.at ? 0xffffff : 0x55556a, 1).fillCircle(192 + i * 14, -28, 4));
  }

  private fight(): void {
    const { player, npc } = this.arena;
    player.hp = player.maxHp; npc.hp = npc.maxHp;
    this.cap.setText('GO'); this.title.setText('NOW BEAT WATER'); this.text.setText('Water fights back from here. Keep moving, and use everything.');
    this.drawPips();
    this.skipHint.setVisible(false);
    this.bye = 6000;
    Sfx.play('reward-big');
  }

  update(delta: number): void {
    const { player, npc } = this.arena;
    if (!this.holdsNpc) {
      if (this.bye > 0 && (this.bye -= delta) <= 600) this.box.setAlpha(Math.max(0, this.bye / 600));
      return;
    }
    (npc.body as Phaser.Physics.Arcade.Body).setVelocity(0, 0);
    npc.hp = npc.maxHp;
    player.hp = Math.max(player.hp, player.maxHp * 0.5);
    this.walked += Math.min(20, Math.hypot(player.x - this.lastX, player.y - this.lastY));
    this.lastX = player.x; this.lastY = player.y;

    if (this.passedFor < 0) {
      if (!this.lessons[this.at].done()) return;
      this.passedFor = 0;
      Sfx.play('ui-equip');
      this.title.setText('GOOD');
    }
    // The ultimate is left to land before Water starts moving.
    const last = this.at === this.lessons.length - 1;
    if ((this.passedFor += delta) < (last ? 2600 : BEAT)) return;
    this.passedFor = -1;
    this.at++;
    if (this.holdsNpc) this.show(); else this.fight();
  }
}
