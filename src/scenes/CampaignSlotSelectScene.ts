import Phaser from 'phaser';
import * as CP from '../data/CampaignProgress';
import { TOTAL_FIGHTS, TOTAL_CHALLENGES } from '../data/AbstractWorlds';
import {
  C, DEPTH, FONT_DISPLAY, FONT_UI, hex, mix, drawMeter,
  addPosterBackdrop, addPosterButton, addPosterHeader, addPosterPanel, LEAN, leanSpan, posterText,
} from '../ui';
import { Music } from '../audio';

const CARD_CENTERS = [160, 480, 800];
const CARD_CY = 372;

export class CampaignSlotSelectScene extends Phaser.Scene {
  private renameInput: HTMLInputElement | null = null;
  private renameSlotIdx: 0 | 1 | 2 | null = null;

  constructor() {
    super({ key: 'CampaignSlotSelectScene' });
  }

  create(): void {
    Music.play('campaign');
    this.renameInput = null;
    this.renameSlotIdx = null;

    const back = () => this.scene.start('TitleScene');
    addPosterBackdrop(this, C.ember, 0x5b21b6);
    addPosterHeader(this, { title: 'CLASSIC CAMPAIGN', sub: 'Choose a save slot.', color: C.ember, onBack: back });
    this.input.keyboard!.on('keydown-ESC', back);

    for (let i = 0; i < 3; i++) {
      const idx = i as 0 | 1 | 2;
      this.drawSlotCard(CARD_CENTERS[i], idx, CP.getSlot(idx));
    }
  }

  /** One save slot: a tall leaning panel, with its progress and what can be done with it down the middle. */
  private drawSlotCard(cx: number, idx: 0 | 1 | 2, slot: CP.CampaignSlot | null): void {
    const { width, height } = this.scale, summary = CP.getSlotSummary(idx), cheated = CP.isCheated(idx);
    const x0 = idx === 0 ? -60 : 320 * idx, x1 = idx === 2 ? width + 60 : 320 * (idx + 1), box = leanSpan(x0 + 3, x1 - 3, 74, height + 6);
    const play = (): void => { CP.setActiveSlot(idx); this.scene.start('CampaignWorldMapScene', { slotIdx: idx }); };
    addPosterPanel(this, {
      ...box, color: !slot ? 0x4a4a66 : cheated ? C.arcane : [0xe8213c, 0xe0702a, 0xd99a1c][idx], label: '', from: idx % 2 ? 'bottom' : 'top', delay: idx * 60,
      onClick: slot ? play : () => this.startCreate(idx),
    });
    // The lean moves the panel's middle as it falls; everything on it follows.
    const depth = DEPTH.content + 8, at = (y: number): number => cx + (height / 2 - y) * LEAN;
    posterText(this, at(118), 118, `SLOT ${idx + 1}`, { size: 20, depth });
    posterText(this, at(200), 200, slot ? slot.name.toUpperCase() : 'EMPTY', { size: 38, max: 250, depth, color: slot ? '#ffffff' : '#b0b0c8' });
    if (!slot) {
      addPosterButton(this, { x: at(400), y: 400, w: 220, h: 66, label: 'CREATE', size: 28, color: 0x16a34a, depth, onClick: () => this.startCreate(idx) });
      return;
    }
    if (cheated) posterText(this, at(236), 236, 'CHEAT-FLAGGED', { size: 14, stroke: 3, depth, color: hex(mix(C.arcane, 0xffffff, 0.6)) });

    const meters = this.add.graphics().setDepth(depth), meterW = 210;
    [
      { label: 'FIGHTS', value: summary.fights, total: TOTAL_FIGHTS, color: C.ember },
      { label: 'CHALLENGES', value: summary.challenges, total: TOTAL_CHALLENGES, color: C.gold },
    ].forEach((row, i) => {
      const y = 284 + i * 52, left = at(y) - meterW / 2, small = { fontSize: '14px', fontFamily: FONT_UI, fontStyle: 'bold', color: '#ffffff' };
      this.add.text(left, y, row.label, small).setOrigin(0, 0.5).setDepth(depth);
      this.add.text(left + meterW, y, `${row.value} / ${row.total}`, small).setOrigin(1, 0.5).setDepth(depth);
      drawMeter(meters, left, y + 12, meterW, 11, row.value / row.total, row.color);
    });

    addPosterButton(this, { x: at(440), y: 440, w: 240, h: 74, label: 'PLAY', size: 36, color: 0x16a34a, depth, onClick: play });
    addPosterButton(this, { x: at(516) - 58, y: 516, w: 110, h: 38, label: 'RENAME', size: 15, color: 0x2f7fc4, depth, onClick: () => this.startRename(idx) });
    addPosterButton(this, { x: at(516) + 58, y: 516, w: 110, h: 38, label: 'DELETE', size: 15, color: 0x7f1d2d, depth, onClick: () => this.confirmDelete(idx) });
  }

  private startCreate(idx: 0 | 1 | 2): void {
    this.openRenameInput(idx, `Save ${idx + 1}`, (name) => {
      CP.createSlot(idx, name);
      this.scene.restart();
    });
  }

  private startRename(idx: 0 | 1 | 2): void {
    const current = CP.getSlot(idx)?.name ?? '';
    this.openRenameInput(idx, current, (name) => {
      CP.renameSlot(idx, name);
      this.scene.restart();
    });
  }

  private confirmDelete(idx: 0 | 1 | 2): void {
    CP.deleteSlot(idx);
    this.scene.restart();
  }

  /**
   * Text entry rides on a real DOM input positioned over the canvas — Phaser has
   * no native text field, and this keeps IME and mobile keyboards working.
   */
  private openRenameInput(idx: 0 | 1 | 2, initial: string, onCommit: (name: string) => void): void {
    this.cleanupInput();
    this.renameSlotIdx = idx;

    const canvas = this.game.canvas;
    const rect = canvas.getBoundingClientRect();
    const scaleX = rect.width / this.scale.width;
    const scaleY = rect.height / this.scale.height;

    const gameX = CARD_CENTERS[idx];
    const gameY = CARD_CY;

    const inputEl = document.createElement('input');
    inputEl.type = 'text';
    inputEl.maxLength = 20;
    inputEl.value = initial;
    inputEl.style.position = 'fixed';
    inputEl.style.left = `${rect.left + (gameX - 80) * scaleX}px`;
    inputEl.style.top = `${rect.top + (gameY - 18) * scaleY}px`;
    inputEl.style.width = `${160 * scaleX}px`;
    inputEl.style.height = `${36 * scaleY}px`;
    inputEl.style.fontSize = `${16 * scaleX}px`;
    inputEl.style.background = '#0d0d1c';
    inputEl.style.color = '#f2f2ff';
    inputEl.style.border = `2px solid ${hex(C.ember)}`;
    inputEl.style.borderRadius = '2px';
    inputEl.style.textAlign = 'center';
    inputEl.style.outline = 'none';
    inputEl.style.letterSpacing = '1px';
    inputEl.style.boxShadow = `0 0 18px ${hex(C.ember)}66`;
    inputEl.style.zIndex = '9999';
    inputEl.style.fontFamily = FONT_DISPLAY;

    const commit = () => {
      const name = inputEl.value.trim() || `Save ${idx + 1}`;
      this.cleanupInput();
      onCommit(name);
    };

    const cancel = () => {
      this.cleanupInput();
    };

    inputEl.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Enter') commit();
      if (e.key === 'Escape') cancel();
    });

    document.body.appendChild(inputEl);
    this.renameInput = inputEl;
    setTimeout(() => { inputEl.focus(); inputEl.select(); }, 0);
  }

  private cleanupInput(): void {
    if (this.renameInput) {
      this.renameInput.remove();
      this.renameInput = null;
    }
    this.renameSlotIdx = null;
  }

  shutdown(): void {
    this.cleanupInput();
  }
}
