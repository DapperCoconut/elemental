import Phaser from 'phaser';
import * as Ranked from '../data/RankedData';
import * as PlayerData from '../data/PlayerData';
import { findElementDef } from '../data/ElementRoster';
import { rollNpcFocus } from '../data/Focuses';
import { buildNpcLoadout } from '../data/NpcLoadout';
import { C, addPosterBackdrop, addPosterHeader, ElementPanels, playVersus, renderElementGrid } from '../ui';
import { Music, Sfx } from '../audio';
import { startRankedGame } from './RankedIntermissionScene';

/**
 * Ranked element pick. The shared element grid, with the bot's bans greyed out as
 * locked cards. Picking rolls the bot's element (its roster minus the player's bans),
 * shows the versus splash, and starts game one of the series.
 */
export class RankedSelectScene extends Phaser.Scene {
  private playerBans: string[] = [];
  private botBans: string[] = [];
  private panels!: ElementPanels;
  private phaseObjects: Phaser.GameObjects.GameObject[] = [];
  private elemPage = 0;
  private launching = false;

  constructor() {
    super({ key: 'RankedSelectScene' });
  }

  create(data: { playerBans?: string[]; botBans?: string[] }): void {
    Music.play('menu');
    this.playerBans = [...(data?.playerBans ?? [])];
    this.botBans = [...(data?.botBans ?? [])];
    this.phaseObjects = [];
    this.elemPage = 0;
    this.launching = false;

    const p = Ranked.getProfile();
    const accent = p.tier.color;
    addPosterBackdrop(this, accent, C.blood);

    this.panels = new ElementPanels(this, () => this.renderElements());
    const back = () => {
      if (this.launching) return;
      if (this.panels.isOpen()) this.panels.closeElementInfo();
      else this.scene.start('RankedScene');
    };
    const names = (ids: string[]) => ids.map((id) => findElementDef(id)?.name ?? id).join(', ') || 'nobody';
    addPosterHeader(this, { title: 'CHOOSE YOUR ELEMENT', sub: `The bot cannot play ${names(this.playerBans)}.`, color: accent, onBack: back });
    this.input.keyboard?.on('keydown-ESC', back);

    this.renderElements();
  }

  private renderElements(): void {
    for (const obj of this.phaseObjects) {
      if (obj.active) obj.destroy();
    }
    this.phaseObjects = renderElementGrid(this, {
      page: this.elemPage,
      panels: this.panels,
      accent: Ranked.getProfile().tier.color,
      onPageChange: (pg) => { this.elemPage = pg; this.renderElements(); },
      onSelect: (id) => this.selectElement(id),
      lockedLabel: (el) => (this.botBans.includes(el.id) ? '✖ BANNED' : null),
      onLockedSelect: () => Sfx.play('ui-denied'),
      showCustomize: true,
      other: { elementId: null, tag: 'THE BOT' },
      emptyText: 'No extra elements unlocked yet.',
    });
  }

  private selectElement(elementId: string): void {
    if (this.launching || this.botBans.includes(elementId)) return;
    this.launching = true;

    const p = Ranked.getProfile();
    const enemy = Ranked.rollBotElement(this.playerBans);
    const diff = Ranked.rankedDifficulty(p.step);
    const series: Ranked.RankedSeries = {
      playerElement: elementId,
      enemyElement: enemy,
      playerBans: this.playerBans,
      botBans: this.botBans,
      wins: 0,
      losses: 0,
      step: p.step,
      npcFocus: rollNpcFocus(enemy, diff.level),
      npcLoadout: buildNpcLoadout(enemy, diff.level),
    };
    this.showVersus(series);
  }

  /** The versus card, then the fight. */
  private showVersus(series: Ranked.RankedSeries): void {
    const you = findElementDef(series.playerElement), foe = findElementDef(series.enemyElement);
    playVersus(this,
      { elementId: series.playerElement, name: you?.name ?? '?', color: you?.color ?? C.verdant, tag: 'YOU', mastered: PlayerData.isMasteryEnabled(series.playerElement) },
      { elementId: series.enemyElement, name: foe?.name ?? '?', color: foe?.color ?? C.blood, tag: `${Ranked.rankName(series.step).toUpperCase()} BOT`, mastered: series.npcLoadout?.masteryOn },
      'BEST OF THREE  ·  GAME 1', () => startRankedGame(this, series));
  }
}
