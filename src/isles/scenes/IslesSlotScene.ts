import Phaser from 'phaser';
import { addPosterButton, addPosterHeader, addPosterPanel, C, ElementPanels, FONT_UI, PosterHeader, PosterPanel, posterText, renderElementGrid } from '../../ui';
import { Music, Sfx } from '../../audio';
import { findElementDef } from '../../data/ElementRoster';
import * as Save from '../IslesSave';
import { getArea, ISLES } from '../IslesRegistry';
import { drawPinnacle } from '../art/PinnacleArt';
import { Coop } from '../net/IslesCoop';
import { onRightClick } from '../world/IslesUi';

/**
 * The Ten Isles' front door: three save slots over a moonlit sea, and — for an empty slot — the
 * choice of which element walks ashore. The element can be changed later from the bag; this only
 * picks who you arrive as.
 */

type Mode = 'slots' | 'pick' | 'confirmDelete';

export class IslesSlotScene extends Phaser.Scene {
  private mode: Mode = 'slots';
  private sel = 0;
  private page = 0;
  private panels: PosterPanel[] = [];
  private overlays!: ElementPanels;
  private header!: PosterHeader;
  private dyn: { destroy(): void }[] = [];
  private bg!: Phaser.GameObjects.Graphics;
  private keys!: Record<string, Phaser.Input.Keyboard.Key>;

  constructor() { super({ key: 'IslesSlotScene' }); }

  create(): void {
    Music.play('campaign');
    this.mode = 'slots';
    // Back at the front door: any party is over.
    Coop.leave();
    this.sel = Save.activeIndex();
    this.dyn = [];
    this.panels = [];
    this.page = 0;
    this.bg = this.add.graphics();
    this.overlays = new ElementPanels(this, () => this.render());
    this.header = addPosterHeader(this, { title: 'THE TEN ISLES', color: C.ember, onBack: () => this.back() });
    onRightClick(this, () => this.back());
    this.keys = this.input.keyboard!.addKeys('W,S,A,D,UP,DOWN,LEFT,RIGHT,E,SPACE,ENTER,ESC,X,DELETE,J') as Record<string, Phaser.Input.Keyboard.Key>;
    this.render();
  }

  update(time: number): void {
    this.drawBackdrop(time / 1000);
    const k = this.keys, JD = Phaser.Input.Keyboard.JustDown;
    const up = JD(k.W) || JD(k.UP), down = JD(k.S) || JD(k.DOWN);
    const go = JD(k.E) || JD(k.SPACE) || JD(k.ENTER);
    const back = JD(k.ESC);
    if (this.mode === 'slots') {
      if (up) this.point((this.sel + 2) % 3);
      if (down) this.point((this.sel + 1) % 3);
      if (go) this.choose(this.sel);
      // J: take this voyage into a friend's world.
      if (JD(k.J) && Save.slots()[this.sel]) { this.join(this.sel); return; }
      if ((JD(k.X) || JD(k.DELETE)) && Save.slots()[this.sel]) { this.mode = 'confirmDelete'; this.render(); }
      if (back) this.scene.start('TitleScene');
    } else if (this.mode === 'pick') {
      if (back) this.back();
    } else if (this.mode === 'confirmDelete') {
      if (JD(k.E) || JD(k.ENTER)) { Save.deleteSlot(this.sel); Sfx.play('ui-back'); this.mode = 'slots'; this.render(); }
      if (back || JD(k.SPACE)) { this.mode = 'slots'; this.render(); }
    }
  }

  /** Esc / right-click / the Back button: one step out. */
  private back(): void {
    if (this.mode === 'slots') this.scene.start('TitleScene');
    else { this.mode = 'slots'; this.render(); }
  }

  private join(i: number): void {
    if (!Save.slots()[i]) return;
    Save.setActive(i); Sfx.play('ui-click'); this.scene.start('IslesJoinScene');
  }

  /** Light the voyage being pointed at, by mouse or by key. */
  private point(i: number): void {
    if (this.mode !== 'slots') return;
    if (i !== this.sel) Sfx.play('ui-hover');
    this.sel = i;
    this.panels.forEach((p, k) => p.repaint(k === i));
  }

  private btn(x: number, y: number, w: number, h: number, label: string, color: number, fn: () => void): void {
    this.dyn.push(addPosterButton(this, { x, y, w, h, label, color, size: Math.round(h * 0.4), onClick: fn }).container);
  }

  private choose(i: number): void {
    this.sel = i;
    const s = Save.slots()[i];
    Sfx.play('ui-click');
    if (s) {
      Save.setActive(i);
      this.scene.start('IsleWorldScene', {});
    } else {
      this.mode = 'pick';
      this.page = 0;
      this.render();
    }
  }

  private create_(i: number, element: string): void {
    const s = Save.createSlot(i, `Wanderer ${i + 1}`, element);
    const port = getArea('emberport');
    if (port) s.pos = { ...port.spawn };
    Save.persist();
    Sfx.play('unlock');
    this.scene.start('IsleWorldScene', {});
  }

  private drawBackdrop(t: number): void {
    const W = this.scale.width, H = this.scale.height;
    const g = this.bg;
    g.clear();
    g.fillStyle(0x0a0812, 1); g.fillRect(0, 0, W, H);
    // Sky glow from the volcano.
    for (let k = 12; k >= 1; k--) { g.fillStyle(0xff5a1a, 0.012); g.fillCircle(W * 0.72, H * 0.55, 30 + k * 30); }
    // Sea
    g.fillStyle(0x0e1424, 1); g.fillRect(0, H * 0.6, W, H * 0.4);
    for (let i = 0; i < 18; i++) {
      const y = H * 0.62 + i * 14;
      g.lineStyle(1.5, 0x2a3a5a, 0.5 - i * 0.02);
      g.beginPath();
      for (let x = 0; x <= W; x += 20) {
        const yy = y + Math.sin(x * 0.02 + t * 1.2 + i) * 3;
        if (x === 0) g.moveTo(x, yy); else g.lineTo(x, yy);
      }
      g.strokePath();
    }
    // Brandmark silhouette with its volcano.
    g.fillStyle(0x140c0c, 1);
    g.fillTriangle(W * 0.48, H * 0.62, W * 0.98, H * 0.62, W * 0.72, H * 0.3);
    g.fillStyle(0x1a0e0c, 1);
    g.fillTriangle(W * 0.55, H * 0.62, W * 0.9, H * 0.62, W * 0.74, H * 0.4);
    g.fillStyle(0xff6a1a, 0.7 + Math.sin(t * 2) * 0.2); g.fillEllipse(W * 0.72, H * 0.31, 26, 6);
    for (let i = 0; i < 12; i++) {
      const k = ((t * 0.3 + i / 12) % 1);
      g.fillStyle(0xff8a3a, (1 - k) * 0.7); g.fillCircle(W * 0.72 + Math.sin(i * 7 + t) * 18 * k, H * 0.31 - k * 120, 2);
    }
    // The Pinnacle far off, wound in the Shroud.
    drawPinnacle(g, W * 0.11, H * 0.62, H * 0.42, { t, storm: 1 });
  }

  private clear(): void {
    for (const d of this.dyn) d.destroy();
    this.dyn = [];
    this.panels = [];
  }

  private render(): void {
    this.clear();
    if (this.mode === 'pick') { this.renderPick(); return; }
    const slots = Save.slots(), sure = this.mode === 'confirmDelete';
    this.header.set('THE TEN ISLES', sure ? 'This cannot be undone.' : 'Ten tyrants. Sixty courts. One sea.');
    slots.forEach((s, i) => {
      const y = 158 + i * 146, el = s ? findElementDef(s.element) : undefined, x = 390 + (1 - i) * 146 * 0.17;
      const panel = addPosterPanel(this, {
        x, y, w: 700, h: 136, color: el?.color ?? 0x4a4a66, label: s ? s.name.toUpperCase() : 'NEW VOYAGE', size: s ? 32 : 40, muted: sure && i !== this.sel,
        textAt: s ? { x: -150, y: -36, ox: 0 } : { x: 0, y: 0, ox: 0.5 }, textW: s ? 330 : 500,
        fighters: s ? [{ id: s.element, scale: 1.8, dx: -246, dy: 0, look: 'right' }] : [],
        onClick: sure ? undefined : () => this.choose(i), onHover: () => this.point(i),
      });
      this.panels.push(panel);
      this.dyn.push(panel);
      if (!s) return;
      const isle = ISLES.find((k) => k.port === s.area || k.courts.includes(s.area)), area = getArea(s.area);
      const line = (tx: number, ty: number, str: string, ox = 0): Phaser.GameObjects.Text => this.add.text(tx, ty, str, { fontSize: '14px', fontFamily: FONT_UI, fontStyle: 'bold', color: '#ffffff', align: ox ? 'right' : 'left', lineSpacing: 5 }).setOrigin(ox, 0.5).setShadow(0, 1, '#000000', 3, false, true);
      panel.add([
        line(-156, -4, `${el?.name ?? s.element} at ${area?.name ?? s.area}${isle ? `, ${isle.name}` : ''}`),
        line(-161, 22, `Princes ${s.princes.length}/60   Monarchs ${s.monarchs.filter((m) => m !== 'obsidian-king').length}/10   Quests ${Object.values(s.quests).filter((q) => q.done).length}`),
        line(328, 0, `${s.coins} coins\n${s.orbs} orbs\n${s.keys} keys`, 1),
      ]);
      if (s.hard) panel.add([posterText(this, -165, 48, 'THE FALL', { size: 15, ox: 0, color: '#ffb0a0' })]);
      if (sure) return;
      this.btn(x + 452 + 5, y - 32, 176, 50, 'JOIN FRIEND', 0x2563eb, () => this.join(i));
      this.btn(x + 452 - 5, y + 30, 176, 42, 'DELETE', 0x7f1d2d, () => { this.sel = i; this.mode = 'confirmDelete'; this.render(); });
    });
    if (sure) {
      const y = 580;
      this.dyn.push(posterText(this, 40, y, `DELETE ${(slots[this.sel]?.name ?? 'THIS VOYAGE').toUpperCase()} FOREVER?`, { size: 24, ox: 0, max: 400, color: '#ff9aa6' }));
      this.btn(590, y, 250, 58, 'DELETE FOREVER', C.blood, () => { Save.deleteSlot(this.sel); Sfx.play('ui-back'); this.mode = 'slots'; this.render(); });
      this.btn(832, y, 200, 58, 'KEEP IT', 0x55557a, () => { this.mode = 'slots'; this.render(); });
    } else this.point(this.sel);
  }

  private renderPick(): void {
    this.header.set('WHO WALKS ASHORE?', 'You can change element later from your bag.');
    this.dyn.push(...renderElementGrid(this, {
      page: this.page, panels: this.overlays, accent: C.ember, other: null, showCustomize: false,
      onPageChange: (p) => { this.page = p; this.render(); },
      lockedLabel: (e) => (e.id === 'quantum' ? 'CANNOT SAIL' : null),
      onSelect: (id) => this.create_(this.sel, id),
    }));
  }
}
