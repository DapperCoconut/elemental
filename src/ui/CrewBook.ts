import Phaser from 'phaser';
import { FONT_DISPLAY, FONT_UI } from './Theme';
import { MOBSTERS } from '../data/SubterfugeCrew';
import * as PlayerData from '../data/PlayerData';
import { drawCrew, drawCrewRank, drawMoneyButton } from '../elements/kits/SubterfugeCrewVisuals';
import { SUB, SubColorFn } from '../elements/kits/SubterfugeVisuals';
import { Sfx } from '../audio';

export interface CrewBookHost {
  depth: number;
  /** Fixed to the camera (the arena), not to the world. */
  fixed: boolean;
  tint?: SubColorFn;
  onClose?: () => void;
}

const PAPER = '#efe4c8', DIM = '#9a8f80', GOLD = '#ffd166', RED = '#ff5a5f';

/**
 * Subterfuge's book of mobsters: who can be hired, and what three promotions do for each. Plain GameObjects in one
 * container, so the arena (opened off the Rolodex) and the codex (its own tab) show the same page.
 * Call `update` every frame, or give it to `scene.events`; the portraits are drawn live.
 */
export class CrewBook {
  readonly container: Phaser.GameObjects.Container;
  private readonly art: Phaser.GameObjects.Graphics;
  private body: Phaser.GameObjects.GameObject[] = [];
  private picked = 0;
  private hover = -1;
  private readonly tint: SubColorFn;
  private readonly tabW: number;
  private readonly tabH: number;
  private rankY: number[] = [];
  private favourY = 0;

  constructor(
    private scene: Phaser.Scene,
    readonly x: number, readonly y: number, readonly w: number, readonly h: number,
    private host: CrewBookHost,
  ) {
    this.tint = host.tint ?? ((c) => c);
    this.tabW = Math.min(188, w * 0.27);
    this.tabH = (h - 62) / MOBSTERS.length;
    this.container = scene.add.container(0, 0).setDepth(host.depth);
    if (host.fixed) this.container.setScrollFactor(0);

    const bg = this.add(scene.add.graphics());
    bg.fillStyle(0x000000, 0.55); bg.fillRoundedRect(x + 4, y + 5, w, h, 8);
    bg.fillStyle(0x120c10, 0.97); bg.fillRoundedRect(x, y, w, h, 8);
    bg.lineStyle(2, this.tint(SUB.crimson), 1); bg.strokeRoundedRect(x, y, w, h, 8);
    bg.lineStyle(1, this.tint(SUB.gold), 0.5); bg.strokeRoundedRect(x + 4, y + 4, w - 8, h - 8, 6);
    bg.fillStyle(this.tint(SUB.blood), 1); bg.fillRect(x + 12, y + 40, w - 24, 2);
    // Swallow presses on the page itself, so nothing underneath reacts.
    this.add(scene.add.zone(x, y, w, h).setOrigin(0).setInteractive());
    this.text(x + 16, y + 10, 'THE ROLODEX', 20, RED, FONT_DISPLAY);
    if (host.onClose) {
      this.text(x + w - 26, y + 23, '✕', 16, PAPER, FONT_DISPLAY).setOrigin(0.5);
      this.zone(x + w - 42, y + 7, 32, 30, () => host.onClose?.());
    }
    this.art = this.add(scene.add.graphics());
    MOBSTERS.forEach((m, i) => {
      const ty = this.tabY(i);
      this.text(x + 76, ty + this.tabH / 2 - 17, m.name.toUpperCase(), 15, PAPER, FONT_DISPLAY);
      this.text(x + 76, ty + this.tabH / 2 + 3, m.role, 10, DIM).setWordWrapWidth(this.tabW - 72);
      const z = this.zone(x + 12, ty, this.tabW, this.tabH - 6, () => {
        if (this.picked === i) return;
        this.picked = i;
        Sfx.play('ui-page', { volume: 0.35 });
        this.page();
      });
      z.on('pointerover', () => { this.hover = i; });
      z.on('pointerout', () => { if (this.hover === i) this.hover = -1; });
    });
    this.page();
    this.update(scene.time.now);
  }

  contains(sx: number, sy: number): boolean {
    return sx >= this.x && sx <= this.x + this.w && sy >= this.y && sy <= this.y + this.h;
  }
  destroy(): void { this.container.destroy(true); }

  private tabY(i: number): number { return this.y + 50 + i * this.tabH; }

  private add<T extends Phaser.GameObjects.GameObject>(o: T): T {
    this.container.add(o);
    if (this.host.fixed && 'setScrollFactor' in o) (o as unknown as Phaser.GameObjects.Components.ScrollFactor).setScrollFactor(0);
    return o;
  }
  private text(x: number, y: number, s: string, size: number, color: string, font = FONT_UI): Phaser.GameObjects.Text {
    return this.add(this.scene.add.text(x, y, s, { fontSize: `${size}px`, fontFamily: font, color, lineSpacing: 2 }));
  }
  private zone(x: number, y: number, w: number, h: number, cb: () => void): Phaser.GameObjects.Zone {
    const z = this.add(this.scene.add.zone(x, y, w, h).setOrigin(0).setInteractive({ useHandCursor: true }));
    z.on('pointerdown', cb);
    return z;
  }

  /** The right-hand page: the man picked, and what each rank adds. */
  private page(): void {
    for (const o of this.body) o.destroy();
    this.body = [];
    const m = MOBSTERS[this.picked];
    const px = this.x + 12 + this.tabW + 18, pw = this.x + this.w - 16 - px;
    const put = (x: number, y: number, s: string, size: number, color: string, font = FONT_UI, wrap = 0): Phaser.GameObjects.Text => {
      const t = this.text(x, y, s, size, color, font);
      if (wrap) t.setWordWrapWidth(wrap);
      this.body.push(t);
      return t;
    };
    const y0 = this.y + 50;
    put(px + 104, y0, m.name.toUpperCase(), 24, PAPER, FONT_DISPLAY);
    const how = m.rolodex ? (PlayerData.isUpgradeOwned('subterfuge', 'r') ? 'Hired off the bar over R' : 'Needs R+ The Rolodex') : 'Hired with R';
    put(px + 104 + 44, y0 + 32, how, 11, DIM);
    put(px + 104, y0 + 50, m.about, 12, PAPER, FONT_UI, pw - 108);
    const colW = pw / m.stats.length;
    m.stats.forEach(([label, value], i) => {
      put(px + i * colW, y0 + 92, label.toUpperCase(), 9, DIM, FONT_DISPLAY);
      put(px + i * colW, y0 + 104, value, 12, GOLD);
    });
    let y = y0 + 130;
    put(px, y, 'PROMOTIONS', 12, RED, FONT_DISPLAY);
    put(px + 96, y + 1, 'one for each Bribe with F+, or from a big heist', 10, DIM);
    y += 20;
    const room = this.y + this.h - 12 - y, rowH = Math.min(46, room / 4);
    this.rankY = [];
    m.ranks.forEach((r) => {
      this.rankY.push(y + rowH / 2 - 2);
      put(px + 48, y + 3, r.name, 13, PAPER, FONT_DISPLAY);
      put(px + 48, y + 19, r.text, 11, '#c9bfae', FONT_UI, pw - 56);
      y += rowH;
    });
    this.favourY = y + rowH / 2 - 2;
    put(px + 48, y + 3, `${m.favour.name}  ·  for sale at rank 3`, 13, GOLD, FONT_DISPLAY);
    put(px + 48, y + 19, m.favour.text, 11, '#c9bfae', FONT_UI, pw - 56);
  }

  update(time: number): void {
    const g = this.art, t = time / 1000, tint = this.tint;
    if (!g.active) return;
    g.clear();
    const px = this.x + 12 + this.tabW + 18, pw = this.x + this.w - 16 - px;
    MOBSTERS.forEach((m, i) => {
      const ty = this.tabY(i), on = i === this.picked;
      g.fillStyle(tint(on ? SUB.wine : SUB.charcoal), on ? 1 : this.hover === i ? 0.95 : 0.6);
      g.fillRoundedRect(this.x + 12, ty, this.tabW, this.tabH - 6, 5);
      if (on || this.hover === i) {
        g.lineStyle(1.5, tint(on ? SUB.gold : SUB.crimson), 1);
        g.strokeRoundedRect(this.x + 12, ty, this.tabW, this.tabH - 6, 5);
      }
      this.man(g, i, this.x + 46, ty + this.tabH / 2 + 2, 0, on ? t : 0.4, 0);
    });
    // His portrait, going up through the ranks, with a burst from the gun now and then.
    const y0 = this.y + 50, rank = Math.floor(t / 1.6) % 4;
    g.fillStyle(tint(SUB.charcoal), 1); g.fillRoundedRect(px, y0, 92, 84, 6);
    g.lineStyle(1.5, tint(SUB.brass), 0.9); g.strokeRoundedRect(px, y0, 92, 84, 6);
    g.fillStyle(tint(SUB.gold), 0.1); g.fillEllipse(px + 46, y0 + 62, 74, 24);
    this.man(g, this.picked, px + 42, y0 + 50, rank, t, 1);
    const m = MOBSTERS[this.picked];
    drawMoneyButton(g, tint, px + 104, y0 + 31, 36, 15, t, {
      cost: m.cost, affordable: true, hover: false, progress: -1, icon: m.type === 'thug' ? 'crew' : m.type,
    });
    g.lineStyle(1, tint(SUB.crimson), 0.5);
    g.lineBetween(px, y0 + 86 + 38, px + pw, y0 + 86 + 38);
    this.rankY.forEach((y, i) => {
      g.fillStyle(tint(SUB.charcoal), 0.9); g.fillRoundedRect(px, y - 14, 40, 28, 5);
      drawCrewRank(g, tint, px + 20, y + 1, i + 1, t, 1);
    });
    drawMoneyButton(g, tint, px, this.favourY - 8, 40, 16, t, {
      cost: m.favour.cost, affordable: true, hover: false, progress: -1,
      icon: ({ thug: 'reload', enforcer: 'chopper', sniper: 'airstrike', medic: 'savior' } as const)[m.type],
    });
  }

  private man(g: Phaser.GameObjects.Graphics, i: number, x: number, y: number, level: number, t: number, live: number): void {
    const m = MOBSTERS[i];
    drawCrew(g, this.tint, x, y, live ? Math.sin(t * 0.7) * 0.35 : 0, t, 1, {
      type: m.type, level, reloading: false, ignited: false, enemy: false,
      firedAgoMs: live && t % 1.6 < 0.5 ? (t * 1000) % (m.type === 'thug' ? 110 : 480) : 9999,
      shielded: false, healing: live > 0 && m.type === 'medic', seated: false,
    });
    if (live) drawCrewRank(g, this.tint, x, y - 38, level, t, 1);
  }
}
