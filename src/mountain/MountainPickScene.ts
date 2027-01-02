import Phaser from 'phaser';
import { Music, Sfx } from '../audio';
import { ELEMENT_DATA_MAP } from '../data/ElementRoster';
import { addPosterBackdrop, addPosterHeader, ElementPanels, renderElementGrid } from '../ui';
import { addPosterButton, type PosterButton, type PosterHeader } from '../ui/Poster';
import { PER_TEAM } from './Goods';
import { freshDuel } from './SpliceFight';
import { begin } from './Run';

const ACCENT = 0xe0709c;
/** Theirs is not a kit for ten seconds at a time against one foe. */
const STAYS_HOME: Record<string, string> = { gluttony: 'WOOD ONLY HEALS. NO GOOD ALONE', death: 'DEATH NEEDS LONGER THAN A TURN', immortality: 'NO TIME TO BUILD A CHAMPION' };

/** Behind the crack on the title screen: the five who will climb. */
export class MountainPickScene extends Phaser.Scene {
  team: string[] = []; private page = 0; private parts: Phaser.GameObjects.GameObject[] = []; private panels!: ElementPanels; private header!: PosterHeader; private go: PosterButton | null = null; private row!: Phaser.GameObjects.Graphics;
  constructor() { super({ key: 'MountainPickScene' }); }
  init(): void { this.team = []; this.page = 0; this.parts = []; this.go = null; }
  create(): void {
    Music.play('mountain', { intensity: 0.1 }); addPosterBackdrop(this, 0x3f9a5a, ACCENT); this.panels = new ElementPanels(this, () => this.render());
    const back = (): void => { if (this.panels.isOpen()) this.panels.closeElementInfo(); else this.scene.start('TitleScene'); };
    this.header = addPosterHeader(this, { title: 'MOUNT KIRI', sub: 'PICK FIVE', color: ACCENT, onBack: back }); this.input.keyboard!.on('keydown-ESC', back); this.row = this.add.graphics().setDepth(40); this.render();
  }
  private render(): void {
    for (const o of this.parts) if (o.active) o.destroy();
    this.parts = renderElementGrid(this, { page: this.page, panels: this.panels, accent: ACCENT, chosen: this.team, onPageChange: (p) => { this.page = p; this.render(); }, onSelect: (id) => { if (this.team.length < PER_TEAM) { this.team.push(id); Sfx.play('ui-equip'); } else Sfx.play('ui-denied'); this.render(); }, lockedLabel: (el) => (this.team.includes(el.id) ? 'IN THE FIVE. CLICK TO TAKE OUT' : STAYS_HOME[el.id] ? STAYS_HOME[el.id] : this.team.length >= PER_TEAM ? 'THE FIVE ARE PICKED' : null), onLockedSelect: (id) => { if (this.team.includes(id)) { this.team = this.team.filter((t) => t !== id); Sfx.play('ui-drop'); this.render(); } else Sfx.play('ui-denied'); }, other: null, tag: `NUMBER ${Math.min(PER_TEAM, this.team.length + 1)}` });
    const g = this.row; g.clear(); for (let i = 0; i < PER_TEAM; i++) { const x = 622 + i * 30, id = this.team[i]; g.fillStyle(0x0a0812, 0.9); g.fillCircle(x, 34, 12); g.fillStyle(id ? ELEMENT_DATA_MAP[id].color : 0x3a3450, 1); g.fillCircle(x, 34, 9); if (id) { g.fillStyle(0xffffff, 0.5); g.fillEllipse(x - 3, 30, 6, 4); } }
    this.go?.container.destroy(); this.go = addPosterButton(this, { x: 862, y: 34, w: 150, h: 40, label: 'CLIMB', size: 20, color: 0x3f9a5a, depth: 42, disabled: this.team.length < PER_TEAM, onClick: () => { begin(this.team); freshDuel(); Sfx.play('scene-transition'); this.scene.start('MountainScene', {}); } });
  }
}
