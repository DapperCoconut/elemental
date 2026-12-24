import Phaser from 'phaser';
import { Music } from '../audio';
import { allSelectableElements, findElementDef } from '../data/ElementRoster';
import { freshRealityTagTeam, type TagTeamState } from '../data/FightFormats';
import * as PlayerData from '../data/PlayerData';
import { addPosterBackdrop, addPosterHeader, ElementPanels, renderElementGrid } from '../ui';

const ACCENT = 0x2b4fd8;

/** Behind the crack on the title screen: who walks into the five trials, and who takes the next life in the chapel. */
export class RealityPickScene extends Phaser.Scene {
  private kind: 'trials' | 'boss' = 'trials';
  /** Set when an element has just fallen in the chapel. */
  private tagTeam: TagTeamState | null = null;
  private page = 0;
  private parts: Phaser.GameObjects.GameObject[] = [];
  private panels!: ElementPanels;

  constructor() { super({ key: 'RealityPickScene' }); }

  init(data: { kind: 'trials' | 'boss'; tagTeam?: TagTeamState }): void {
    this.kind = data.kind;
    this.tagTeam = data.tagTeam ?? null;
    this.page = 0;
    this.parts = [];
  }

  create(): void {
    Music.play('campaign');
    addPosterBackdrop(this, ACCENT);
    const lost = this.tagTeam?.usedElements ?? [];
    const sub = this.kind === 'trials' ? 'THE CRACK IN THE WORLD   ·   FIVE TRIALS WAIT BELOW'
      : `◈ ${this.tagTeam?.pledgesLeft ?? 0} VESSELS IN RESERVE${lost.length ? `   ·   LOST: ${lost.map((id) => findElementDef(id)?.emoji ?? id).join(' ')}` : ''}`;
    this.panels = new ElementPanels(this, () => this.render());
    const back = (): void => { if (this.panels.isOpen()) this.panels.closeElementInfo(); else this.scene.start('TitleScene'); };
    addPosterHeader(this, { title: lost.length ? 'ANOTHER VESSEL' : 'CHOOSE YOUR VESSEL', sub, color: ACCENT, onBack: back });
    this.input.keyboard!.on('keydown-ESC', back);
    this.render();
  }

  private render(): void {
    for (const o of this.parts) if (o.active) o.destroy();
    this.parts = renderElementGrid(this, {
      page: this.page,
      panels: this.panels,
      accent: ACCENT,
      onPageChange: (pg) => { this.page = pg; this.render(); },
      onSelect: (id) => this.pick(id),
      lockedLabel: (el) => (this.tagTeam?.usedElements.includes(el.id) ? '⟳ ALREADY FOUGHT' : null),
      onLockedSelect: () => this.cameras.main.shake(150, 0.004),
      other: { elementId: null },
      emptyText: 'No extra elements unlocked yet.\nVisit the LAB to unlock combined elements.',
    });
  }

  private pick(elementId: string): void {
    const playerFocus = PlayerData.getEquippedFocus(elementId);
    if (this.kind === 'boss') {
      this.scene.start('ArenaScene', {
        elementId, enemyElementId: 'reality', difficulty: 5, reality: { kind: 'boss' }, playerFocus,
        tagTeam: this.tagTeam ?? freshRealityTagTeam(allSelectableElements().length),
      });
      return;
    }
    // The fifth trial mirrors whatever has killed this save the most; the roster test keeps a dead id from being asked to
    // fight. The npc walks in as the inert `reality` and only takes the mirror's shape in the fifth room.
    const real = (id: string): boolean => id !== 'quantum' && findElementDef(id) !== undefined;
    const pool = allSelectableElements().filter((e) => real(e.id));
    const mirrorId = PlayerData.mostDiedToElement(real) ?? pool[Math.floor(Math.random() * pool.length)]?.id ?? 'fire';
    this.scene.start('ArenaScene', { elementId, enemyElementId: 'reality', difficulty: 3, reality: { kind: 'trials', roomIdx: 0, mirrorId }, playerFocus });
  }
}
