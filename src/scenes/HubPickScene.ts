import Phaser from 'phaser';
import { addPosterBackdrop, addPosterHeader, C, ElementPanels, renderElementGrid } from '../ui';

export interface HubPickData { title: string; sub: string; accent?: number; host: string; onPick(id: string): void }

/** The Hub's element pick, over the paused Hub: who you walk about as, and who you take down the mine. */
export class HubPickScene extends Phaser.Scene {
  private page = 0;
  private objs: Phaser.GameObjects.GameObject[] = [];
  private panels!: ElementPanels;
  private d!: HubPickData;

  constructor() { super({ key: 'HubPickScene' }); }

  create(d: HubPickData): void {
    this.d = d;
    this.page = 0;
    this.objs = [];
    addPosterBackdrop(this, d.accent ?? C.arcane);
    this.panels = new ElementPanels(this, () => this.render());
    const back = (): void => { if (this.panels.isOpen()) this.panels.closeElementInfo(); else this.close(); };
    addPosterHeader(this, { title: d.title, sub: d.sub, color: d.accent ?? C.arcane, onBack: back });
    this.input.keyboard?.on('keydown-ESC', back);
    this.render();
  }

  private render(): void {
    for (const o of this.objs) if (o.active) o.destroy();
    this.objs = renderElementGrid(this, {
      other: null, page: this.page, panels: this.panels, accent: this.d.accent ?? C.arcane, showCustomize: true,
      onPageChange: (p) => { this.page = p; this.render(); },
      onSelect: (id) => { const { onPick } = this.d; this.close(); onPick(id); },
    });
  }

  private close(): void {
    this.scene.setVisible(true, this.d.host);
    this.scene.resume(this.d.host);
    this.scene.stop();
  }
}
