import Phaser from 'phaser';
import { Sfx } from '../audio';
import { HAND, INK } from '../journal/Ink';
import { entryById } from '../journal/JournalContent';
import { MOVE_SCRIPTS } from '../journal/MoveScripts';
import { addIconButton, C } from '../ui';
import type { ArenaSceneData } from './ArenaScene';
import { SHOWN, type Showcase } from './arena/ArenaShowcase';

const FRAME = { x: 72, y: 16, w: 816, h: 544 }, CARD = { x: 60, y: 5, w: 840, h: 630 };
const FADE_MS = 200;

/**
 * A photograph from the Hunter's Journal, held up close: the real arena runs in the window (see `ArenaShowcase`), and
 * this draws the photograph's white edge round it, the cursor, and the keys as they are pressed.
 */
export class JournalPreviewScene extends Phaser.Scene {
  private id = '';
  private from = '';
  private show!: Showcase;
  private cursor!: Phaser.GameObjects.Graphics;
  private shutter!: Phaser.GameObjects.Rectangle;
  private caps: { key: string; g: Phaser.GameObjects.Graphics; x: number; w: number; label: Phaser.GameObjects.Text; lit: boolean | null }[] = [];
  /** What was on screen: some of it is drawn above the arena, so all of it is put out of sight meanwhile. */
  private hidden: Phaser.Scene[] = [];
  private ending = false;
  private closing = false;

  constructor() { super({ key: 'JournalPreviewScene' }); }

  create(data: { id: string; from: string }): void {
    this.id = data.id; this.from = data.from;
    this.ending = this.closing = false;
    this.hidden = this.game.scene.scenes.filter((s) => s !== this && s.sys.isVisible() && (s.sys.isActive() || s.sys.isPaused()));
    for (const s of this.hidden) s.sys.setVisible(false);
    const script = MOVE_SCRIPTS[this.id], { width, height } = this.scale;
    this.show = { script, frame: FRAME, now: { t: 0, aim: { x: 0, y: 0 }, down: new Set() } };

    // Everything but the window: the arena shows through that from the scene below.
    const g = this.add.graphics(), around = (o: typeof FRAME, i: typeof FRAME): void => {
      g.fillRect(o.x, o.y, o.w, i.y - o.y); g.fillRect(o.x, i.y + i.h, o.w, o.y + o.h - i.y - i.h);
      g.fillRect(o.x, i.y, i.x - o.x, i.h); g.fillRect(i.x + i.w, i.y, o.x + o.w - i.x - i.w, i.h);
    };
    g.fillStyle(0x0c0910, 1); around({ x: 0, y: 0, w: width, h: height }, CARD);
    g.fillStyle(0xfbf8ef, 1); around(CARD, FRAME);
    g.lineStyle(2, 0x2a2018, 0.5); g.strokeRect(FRAME.x, FRAME.y, FRAME.w, FRAME.h);

    this.shutter = this.add.rectangle(FRAME.x, FRAME.y, FRAME.w, FRAME.h, 0x0b0a10, 1).setOrigin(0);
    this.cursor = this.add.graphics();
    this.add.text(FRAME.x + 6, 598, entryById(this.id)!.name, { fontSize: '40px', fontFamily: HAND, fontStyle: '700', color: INK, padding: { left: 4, right: 12, top: 2, bottom: 2 } }).setOrigin(0, 0.5);

    // The keys the script uses, in the order it first uses them; walking is one group at the end.
    const used = [...new Set(script.steps.flatMap((s) => (s.press ? [s.press] : [])))], walk = ['W', 'A', 'S', 'D'].filter((k) => used.includes(k));
    let x = FRAME.x + FRAME.w - 60;
    this.caps = [...used.filter((k) => !walk.includes(k)), ...walk].reverse().map((key) => {
      const w = key === 'Click' ? 64 : 34;
      x -= w + 8;
      return { key, g: this.add.graphics(), x, w, lit: null, label: this.add.text(x + w / 2, 598, key, { fontSize: '16px', fontFamily: '"Trebuchet MS", sans-serif', fontStyle: 'bold', color: INK }).setOrigin(0.5).setDepth(1) };
    });
    addIconButton(this, { x: FRAME.x + FRAME.w - 24, y: 598, r: 17, iconArt: 'cross', accent: C.blood, onClick: () => this.shut() });

    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => { if (!Phaser.Geom.Rectangle.Contains(new Phaser.Geom.Rectangle(CARD.x, CARD.y, CARD.w, CARD.h), p.worldX, p.worldY)) this.shut(); });
    for (const k of ['ESC', 'TAB']) this.input.keyboard!.addKey(k).once('down', () => this.shut());
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.input.keyboard!.removeAllKeys(true));
    Sfx.play('ui-open');
    this.play();
  }

  /** The TAB menu stays out of the way while this is up. */
  ownsTab(): boolean { return true; }

  /** From the top. A new fight each time round, so nothing is left over from the last. */
  private play(): void {
    const data: ArenaSceneData = { elementId: this.id.split(':')[0], enemyElementId: 'water', difficulty: 1, secretMode: 'dummy', showcase: this.show };
    this.show.now.t = 0;
    const arena = this.scene.get('ArenaScene');
    arena.events.once(Phaser.Scenes.Events.CREATE, () => {
      if (this.closing) return;
      this.ending = false;
      this.tweens.add({ targets: this.shutter, alpha: 0, duration: FADE_MS });
    });
    if (arena.sys.isActive()) arena.scene.restart(data);
    else { this.scene.launch('ArenaScene', data); this.scene.bringToTop(); }
  }

  update(): void {
    const { now, script } = this.show, scale = FRAME.w / SHOWN.w;
    for (const c of this.caps) {
      const lit = now.down.has(c.key);
      if (lit === c.lit) continue;
      c.lit = lit;
      c.g.clear();
      if (!lit) { c.g.fillStyle(0xb8ab92, 1); c.g.fillRoundedRect(c.x, 584, c.w, 32, 6); }
      c.g.fillStyle(lit ? 0xd8401e : 0xefe6d2, 1); c.g.fillRoundedRect(c.x, lit ? 584 : 581, c.w, 32, 6);
      c.g.lineStyle(1.5, 0x33261c, 0.8); c.g.strokeRoundedRect(c.x, lit ? 584 : 581, c.w, 32, 6);
      c.label.setY(lit ? 600 : 597).setColor(lit ? '#ffffff' : INK);
    }
    const x = FRAME.x + (now.aim.x - SHOWN.x) * scale, y = FRAME.y + (now.aim.y - SHOWN.y) * scale, hot = now.down.has('Click');
    this.cursor.clear();
    this.cursor.lineStyle(4, 0x000000, 0.5); this.cursor.strokeCircle(x, y, hot ? 7 : 10);
    this.cursor.lineStyle(2, 0xffffff, 1); this.cursor.strokeCircle(x, y, hot ? 7 : 10);
    this.cursor.fillStyle(0xffffff, 1); this.cursor.fillCircle(x, y, 2);
    if (now.t < script.length || this.ending || this.closing) return;
    this.ending = true;
    this.tweens.add({ targets: this.shutter, alpha: 1, duration: FADE_MS, onComplete: () => { if (!this.closing) this.play(); } });
  }

  private shut(): void {
    if (this.closing) return;
    this.closing = true;
    Sfx.play('ui-close');
    const { game } = this, from = this.from;
    for (const s of this.hidden) s.sys.setVisible(true);
    this.scene.stop('ArenaScene');
    this.scene.stop();
    // A frame late, so the key that shut this does not also shut the journal.
    game.events.once(Phaser.Core.Events.POST_STEP, () => { const s = game.scene.getScene(from); s.input.keyboard?.resetKeys(); s.sys.resume(); });
  }
}
