import Phaser from 'phaser';
import { findElementDef } from '../data/ElementRoster';
import * as PlayerData from '../data/PlayerData';
import { GIVERS, getGiver, linesOf } from '../quests/QuestData';
import { showJournalGift } from '../journal/JournalGift';
import { openQuestLog } from '../quests/QuestHotkey';
import { acceptQuest, busyWith, counterPhase, giverPhase, hasForbiddenKey, hasJournal, hasTrapdoorKey, mainLine, refreshGivers, takeHunterJournal, turnIn, type GiverPhase } from '../quests/Quests';
import { rewardChips } from '../quests/QuestText';
import type { GiverId, LineId, Quest } from '../quests/QuestTypes';
import {
  addBackButton, addButton, addCurrencyMenu, addIconButton, addModal, addPanel,
  C, DEPTH, drawIcon, ElementPortrait, FONT_DISPLAY, FONT_UI, hex, mix, T,
} from '../ui';
import { elementsUsed, VENOM_PAY } from '../boss/venom/VenomSave';
import { CRATES } from '../potions/Crates';
import { drawTrapdoor, TRAPDOOR } from '../ui/quests/Trapdoor';
import { drawQuestSheet } from '../ui/quests/QuestSheet';
import { LAST_W, STALL_W, STALLS } from '../ui/quests/StallArt';
import { Music, Sfx } from '../audio';

/** One keeper's place on the board, slid about as a whole. */
interface Booth {
  id: GiverId;
  /** Behind the keeper, and in front of them. */
  back: Phaser.GameObjects.Container;
  front: Phaser.GameObjects.Container;
  live: Phaser.GameObjects.Graphics;
  keeper: ElementPortrait;
  mark: Phaser.GameObjects.Graphics;
  phase: GiverPhase;
  /** Venom's: the way down, on the floor before the counter. */
  hatch?: Phaser.GameObjects.Graphics;
}

const MID = STALL_W / 2, KEEPER_Y = 306;
/** Where a keeper stands on screen while their panel is open, and the panel itself. */
const TALK_X = 288, PANEL = { x: 768, y: 340, w: 360, h: 508 };

/** The Quest Board: seven counters in a row, each with someone behind it. Slide along it, click a keeper, take their quest. */
export class QuestScene extends Phaser.Scene {
  private booths: Booth[] = [];
  private slide = 0;
  private slideTo = 0;
  private talking: GiverId | null = null;
  /** Which of the counter's lines is on the panel. */
  private line: LineId = 'hunt';
  private hatchHot = false;
  /** The hunter is still holding the player's journal. */
  private calling = false;
  private sheet: Phaser.GameObjects.GameObject[] = [];
  private paid: Phaser.GameObjects.GameObject[] | null = null;
  private purse!: { refresh: () => void };
  private keys!: Record<'A' | 'D' | 'LEFT' | 'RIGHT', Phaser.Input.Keyboard.Key>;
  private nextArrow!: Phaser.GameObjects.Container;
  private dots!: Phaser.GameObjects.Graphics;

  constructor() { super({ key: 'QuestScene' }); }

  create(data: { giver?: GiverId } = {}): void {
    Music.play('menu');
    refreshGivers();
    this.booths = []; this.sheet = []; this.paid = null; this.talking = null;
    this.calling = !hasJournal('hunter');
    const { width, height } = this.scale;
    GIVERS.forEach((g) => this.booths.push(this.buildBooth(g.id)));

    // The beam over the whole board, so the title never fights the paintings.
    const top = this.add.graphics().setDepth(DEPTH.overlay - 20);
    for (let i = 0; i < 14; i++) { top.fillStyle(0x07050c, 0.94 * (1 - i / 14)); top.fillRect(0, 48 + i * 3, width, 3); }
    top.fillStyle(0x07050c, 0.94); top.fillRect(0, 0, width, 48);
    this.add.text(134, 38, 'QUEST BOARD', { fontSize: '22px', fontFamily: FONT_DISPLAY, color: '#ffe0b0', letterSpacing: 4 }).setOrigin(0, 0.5).setDepth(DEPTH.overlay);
    const foot = this.add.graphics().setDepth(DEPTH.overlay - 20);
    for (let i = 0; i < 12; i++) { foot.fillStyle(0x07050c, 0.8 * (i / 12)); foot.fillRect(0, height - 48 + i * 4, width, 4); }
    this.dots = this.add.graphics().setDepth(DEPTH.overlay);
    this.add.text(width - 16, height - 14, 'A / D  or drag to look along the board   ·   TAB opens your quest log anywhere', {
      fontSize: '11px', fontFamily: FONT_UI, color: T.dim,
    }).setOrigin(1, 0.5).setDepth(DEPTH.overlay);

    const back = (): void => { if (this.paid) this.closePaid(); else if (this.talking) this.leave(); else this.scene.start('TitleScene'); };
    addBackButton(this, back, 0xe0a060).container.setDepth(DEPTH.overlay + 1);
    this.input.keyboard!.on('keydown-ESC', back);

    this.purse = addCurrencyMenu(this, { depth: DEPTH.overlay + 1 });

    addIconButton(this, { x: 26, y: 330, r: 19, iconArt: 'chevronLeft', accent: 0xe0a060, depth: DEPTH.overlay, onClick: () => this.stepTo(-1) });
    this.nextArrow = addIconButton(this, { x: width - 26, y: 330, r: 19, iconArt: 'chevronRight', accent: 0xe0a060, depth: DEPTH.overlay - 1, onClick: () => this.stepTo(1) });
    this.keys = this.input.keyboard!.addKeys('A,D,LEFT,RIGHT') as QuestScene['keys'];
    this.input.on('wheel', (_p: unknown, _o: unknown, dx: number, dy: number) => { if (!this.talking) this.pan((Math.abs(dx) > Math.abs(dy) ? dx : dy) * 0.9); });
    let from: number | null = null;
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => { from = this.talking || this.paid ? null : p.worldX; });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => { if (from === null || !p.isDown) return; this.pan(from - p.worldX); from = p.worldX; });
    this.input.on('pointerup', () => { from = null; });

    // Open on the hunter until the journal is handed over, then on whoever has something to pay out, or was asked for.
    const ready = this.calling ? 0 : GIVERS.findIndex((g) => counterPhase(g.id) === 'ready');
    this.slide = this.slideTo = this.clampPan((ready > 0 ? ready : 0) * STALL_W + MID - width / 2);
    if (data.giver) { this.talk(data.giver); this.slide = this.slideTo; }
    this.place(0);
    this.cameras.main.fadeIn(180, 0, 0, 0);
  }

  // ── The board ──────────────────────────────────────────────────────

  private buildBooth(id: GiverId): Booth {
    const giver = getGiver(id), phase = counterPhase(id), locked = phase === 'locked', art = STALLS[id];
    const w = id === 'myth' ? LAST_W : STALL_W;
    const back = this.add.container(0, 0).setDepth(1), front = this.add.container(0, 0).setDepth(6);
    const wall = this.add.graphics(), live = this.add.graphics(), counter = this.add.graphics();
    art.back(wall); art.front(counter);
    // The front edge of the board, and the post between this place and the next.
    counter.fillStyle(0x000000, 0.55); counter.fillRect(0, 0, 3, 640);
    back.add([wall, live]); front.add(counter);

    const keeper = new ElementPortrait(this, { x: MID, y: KEEPER_Y, w: 330, h: 330, elementId: giver.element, mastered: false, depth: 4, scale: 2.35, skinId: giver.skinId ?? null });

    if (locked) {
      const dark = this.add.graphics();
      dark.fillStyle(0x040308, 0.82); dark.fillRect(0, 0, w, 640);
      dark.fillStyle(0x0c0a14, 0.9); dark.fillCircle(MID, 330, 46); dark.lineStyle(2, giver.accent, 0.5); dark.strokeCircle(MID, 330, 46);
      drawIcon(dark, 'lock', MID, 330, 22, mix(giver.accent, 0xffffff, 0.3));
      front.add([dark,
        this.add.text(MID, 404, '???', { fontSize: '30px', fontFamily: FONT_DISPLAY, color: hex(mix(giver.accent, 0xffffff, 0.3)), letterSpacing: 6 }).setOrigin(0.5),
        this.add.text(MID, 440, giver.unlock, { fontSize: '15px', fontFamily: FONT_UI, color: T.normal, align: 'center', wordWrap: { width: 320 } }).setOrigin(0.5, 0)]);
    } else {
      const sign = this.add.graphics();
      sign.fillStyle(0x07050c, 0.78); sign.fillRoundedRect(MID - 134, 68, 268, 44, 8); sign.lineStyle(2, giver.accent, 0.85); sign.strokeRoundedRect(MID - 134, 68, 268, 44, 8);
      front.add([sign, this.add.text(MID, 90, giver.title, { fontSize: '17px', fontFamily: FONT_DISPLAY, color: hex(mix(giver.accent, 0xffffff, 0.55)), letterSpacing: 2 }).setOrigin(0.5)]);
    }
    const mark = this.add.graphics();
    front.add(mark);

    const hit = this.add.rectangle(MID, 330, 300, 420, 0xffffff, 0).setInteractive({ useHandCursor: !locked });
    hit.on('pointerover', () => { if (!locked) keeper.poke('raise'); });
    // On release, and only if the board was not being dragged.
    hit.on('pointerup', (p: Phaser.Input.Pointer) => {
      if (this.paid || p.getDistance() > 10 * (this.cameras.main.zoom || 1)) return;
      if (locked) { Sfx.play('ui-denied'); return; }
      if (this.talking !== id) this.talk(id);
    });
    front.add(hit);
    if (id !== 'venom' || locked) return { id, back, front, live, keeper, mark, phase };

    const hatch = this.add.graphics(), way = this.add.rectangle(TRAPDOOR.x, TRAPDOOR.y, TRAPDOOR.w, TRAPDOOR.h, 0xffffff, 0).setInteractive({ useHandCursor: true });
    way.on('pointerover', () => { this.hatchHot = true; });
    way.on('pointerout', () => { this.hatchHot = false; });
    way.on('pointerup', (p: Phaser.Input.Pointer) => { if (!this.paid && p.getDistance() <= 10 * (this.cameras.main.zoom || 1)) this.openHatch(); });
    front.addAt(hatch, 1); front.add(way);
    return { id, back, front, live, keeper, mark, phase, hatch };
  }

  private clampPan(x: number): number { return Phaser.Math.Clamp(x, 0, GIVERS.length * STALL_W - this.scale.width); }
  private pan(d: number): void { this.slideTo = this.clampPan(this.slideTo + d); this.slide = Math.abs(d) < 60 ? this.slideTo : this.slide; }

  private stepTo(d: number): void {
    if (this.paid) return;
    const at = this.talking ? GIVERS.findIndex((g) => g.id === this.talking) : Math.round((this.slideTo + this.scale.width / 2 - MID) / STALL_W);
    const next = Phaser.Math.Clamp(at + d, 0, GIVERS.length - 1);
    if (this.talking) {
      // Along to the next one who is talking; nobody there means stay put.
      for (let i = at + d; i >= 0 && i < GIVERS.length; i += d) if (counterPhase(GIVERS[i].id) !== 'locked') { this.talk(GIVERS[i].id); return; }
      return;
    }
    this.slideTo = this.clampPan(next * STALL_W + MID - this.scale.width / 2);
  }

  private place(t: number): void {
    const { width } = this.scale;
    this.booths.forEach((b, i) => {
      const x = Math.round(i * STALL_W - this.slide), w = b.id === 'myth' ? LAST_W : STALL_W, seen = x < width && x + w > 0;
      b.back.setPosition(x, 0).setVisible(seen); b.front.setPosition(x, 0).setVisible(seen);
      b.keeper.setShown(seen); b.keeper.moveTo(x + MID, KEEPER_Y);
      if (!seen || b.phase === 'locked') return;
      b.live.clear();
      STALLS[b.id].live(b.live, t);
      if (b.hatch) { b.hatch.clear(); drawTrapdoor(b.hatch, t, hasTrapdoorKey() ? (hasForbiddenKey() ? 'forbidden' : 'open') : 'locked', this.hatchHot); }
      b.mark.clear();
      this.paintMark(b, t);
    });
    this.dots.clear();
    const at = (this.slide + (this.talking ? TALK_X : width / 2) - MID) / STALL_W;
    GIVERS.forEach((g, i) => {
      const near = Math.max(0, 1 - Math.abs(at - i)), phase = this.booths[i].phase;
      this.dots.fillStyle(phase === 'locked' ? 0x4a4a5a : g.accent, 0.5 + near * 0.5);
      this.dots.fillCircle(24 + i * 22, this.scale.height - 14, 4 + near * 3);
      if (phase === 'ready') { this.dots.lineStyle(1.5, 0xffe08a, 0.6 + 0.4 * Math.sin(t * 5)); this.dots.strokeCircle(24 + i * 22, this.scale.height - 14, 10); }
    });
  }

  /** Over the keeper's head: a new quest, a quest done, or one still running. */
  private paintMark(b: Booth, t: number): void {
    const call = this.calling && b.id === 'hunt', phase = call ? 'offer' : b.phase;
    if (phase !== 'offer' && phase !== 'ready' && phase !== 'active') return;
    const g = b.mark, x = MID + 92, y = 196 + Math.sin(t * 3) * 5, done = phase === 'ready', c = phase === 'active' ? 0x9a9aaa : 0xffd24a;
    g.fillStyle(0x000000, 0.45); g.fillCircle(x + 2, y + 4, 23);
    if (done || call) for (let k = 3; k >= 1; k--) { g.fillStyle(0xffd24a, 0.1); g.fillCircle(x, y, 22 + k * 6 + Math.sin(t * 5) * 2); }
    g.fillStyle(0x140e08, 1); g.fillCircle(x, y, 22); g.lineStyle(3, c, 1); g.strokeCircle(x, y, 20);
    if (done) { g.lineStyle(5, c, 1); g.beginPath(); g.moveTo(x - 9, y); g.lineTo(x - 2, y + 8); g.lineTo(x + 10, y - 8); g.strokePath(); return; }
    if (phase === 'active') { g.fillStyle(c, 1); for (const d of [-8, 0, 8]) g.fillCircle(x + d, y, 2.8); return; }
    g.fillStyle(c, 1); g.fillRoundedRect(x - 3, y - 12, 6, 15, 3); g.fillCircle(x, y + 9, 3.6);
  }

  update(time: number, delta: number): void {
    if (!this.talking && !this.paid) {
      const d = (this.keys.D.isDown || this.keys.RIGHT.isDown ? 1 : 0) - (this.keys.A.isDown || this.keys.LEFT.isDown ? 1 : 0);
      if (d) { this.slideTo = this.clampPan(this.slideTo + d * delta * 0.9); }
    }
    this.slide += (this.slideTo - this.slide) * Math.min(1, delta * 0.011);
    if (Math.abs(this.slideTo - this.slide) < 0.4) this.slide = this.slideTo;
    this.place(time / 1000);
  }

  // ── Talking ────────────────────────────────────────────────────────

  private talk(id: GiverId): void {
    const i = GIVERS.findIndex((g) => g.id === id);
    if (counterPhase(id) === 'locked') return;
    this.talking = id;
    this.line = mainLine(id);
    this.slideTo = i * STALL_W + MID - TALK_X;
    this.booths[i].keeper.poke('raise');
    Sfx.play('ui-open');
    this.drawSheet();
    if (id === 'hunt' && takeHunterJournal()) this.giveJournal();
  }

  /** The first talk with the hunter, whatever quest is on the counter. */
  private giveJournal(): void {
    this.calling = false;
    Sfx.play('unlock');
    this.paid = showJournalGift(this, getGiver('hunt').accent, {
      open: () => { this.closePaid(); openQuestLog(this.game, 'hunter'); },
      close: () => this.closePaid(),
    });
  }

  private leave(): void {
    this.clearSheet();
    this.nextArrow.setX(this.scale.width - 26);
    this.talking = null;
    this.slideTo = this.clampPan(this.slideTo);
    Sfx.play('ui-close');
  }

  private clearSheet(): void { for (const o of this.sheet) o.destroy(); this.sheet = []; }

  private drawSheet(): void {
    this.clearSheet();
    const counter = this.talking!, id = this.line, giver = getGiver(id), phase = giverPhase(id);
    this.booths.find((b) => b.id === counter)!.phase = counterPhase(counter);
    const depth = DEPTH.overlay - 10, left = PANEL.x - PANEL.w / 2 + 22;
    this.nextArrow.setX(PANEL.x - PANEL.w / 2 - 26);
    const block = this.add.rectangle(PANEL.x, PANEL.y, PANEL.w, PANEL.h, 0x000000, 0).setDepth(depth - 1).setInteractive();
    const panel = addPanel(this, { ...PANEL, accent: giver.accent, glow: 0.35, title: giver.name.toUpperCase(), depth });
    const close = addIconButton(this, { x: PANEL.x + PANEL.w / 2 - 20, y: PANEL.y - PANEL.h / 2 + 20, r: 13, iconArt: 'cross', accent: giver.accent, depth: depth + 3, onClick: () => this.leave() });
    const lines = linesOf(counter), tabs = lines.length > 1 ? this.lineTabs(lines, panel.contentTop + 18, depth + 3) : [];
    const sheet = drawQuestSheet(this, id, { x: left, y: panel.contentTop + (tabs.length ? 44 : 12), w: PANEL.w - 44 }, depth + 1);
    this.sheet = [block, panel.g, ...panel.objects, close, ...tabs, ...sheet.objects];
    if (phase !== 'offer' && phase !== 'ready' && phase !== 'active') return;
    const wait = phase === 'offer' && !!busyWith(id);
    const btn = addButton(this, {
      x: PANEL.x, y: PANEL.y + PANEL.h / 2 - 34, w: PANEL.w - 60, h: 46, fontSize: 18, depth: depth + 3, accent: giver.accent,
      label: wait ? 'ONE AT A TIME' : phase === 'offer' ? 'ACCEPT' : phase === 'ready' ? 'COLLECT PAY' : 'IN PROGRESS', variant: phase === 'active' || wait ? 'quiet' : 'solid', disabled: phase === 'active' || wait,
      onClick: () => (phase === 'offer' ? this.accept(id) : this.collect(id)),
    });
    if (phase === 'ready') btn.pulse();
    this.sheet.push(btn.container);
  }

  /** The counter's lines, side by side. A badge says which has a quest running or done. */
  private lineTabs(lines: LineId[], y: number, depth: number): Phaser.GameObjects.GameObject[] {
    const w = (PANEL.w - 44 - 6 * (lines.length - 1)) / lines.length, out: Phaser.GameObjects.GameObject[] = [];
    lines.forEach((l, i) => {
      const g = getGiver(l), phase = giverPhase(l), on = l === this.line, x = PANEL.x - PANEL.w / 2 + 22 + i * (w + 6), c = phase === 'locked' ? 0x5a5a6a : g.accent;
      const art = this.add.graphics().setDepth(depth);
      art.fillStyle(mix(C.plate, c, on ? 0.45 : 0.12), 1); art.fillRoundedRect(x, y - 13, w, 26, 6); art.lineStyle(on ? 2 : 1, c, on ? 1 : 0.5); art.strokeRoundedRect(x, y - 13, w, 26, 6);
      if (phase === 'locked') drawIcon(art, 'lock', x + w - 13, y, 7, 0x8a8a9a);
      if (phase === 'ready' || phase === 'active') { art.fillStyle(phase === 'ready' ? 0xffd24a : 0x9a9aaa, 1); art.fillCircle(x + w - 11, y, 4); }
      const label = this.add.text(x + 10, y, g.tab ?? '', { fontSize: '12px', fontFamily: FONT_DISPLAY, color: on ? T.bright : phase === 'locked' ? T.dim : T.normal, letterSpacing: 1 }).setOrigin(0, 0.5).setDepth(depth + 1);
      const hit = this.add.rectangle(x + w / 2, y, w, 26, 0xffffff, 0).setDepth(depth + 2).setInteractive({ useHandCursor: true });
      hit.on('pointerdown', () => { if (l === this.line) return; this.line = l; Sfx.play('ui-click'); this.drawSheet(); });
      out.push(art, label, hit);
    });
    return out;
  }

  // ── The way down ─────────────────────────────────────────────────────

  /** The trapdoor: locked until Venom has paid the key for it, then a choice of the two fights under it. */
  private openHatch(): void {
    const open = hasTrapdoorKey(), forbidden = hasForbiddenKey();
    if (!open) { Sfx.play('ui-denied'); this.talk('venom'); return; }
    Sfx.play('ui-open');
    this.leaveQuietly();
    const cx = this.scale.width / 2, D = DEPTH.modalContent;
    const modal = addModal(this, { w: 600, h: 392, accent: 0x66cc44, title: 'UNDER THE BENCH', glow: 0.6, onScrimClick: () => this.closePaid() });
    const out: Phaser.GameObjects.GameObject[] = [modal.scrim, modal.g, ...modal.objects];
    ([false, true] as const).forEach((hard, i) => {
      const y = modal.contentTop + 54 + i * 150, on = !hard || forbidden, pay = VENOM_PAY[hard ? 'hard' : 'normal'], n = elementsUsed(hard).length, c = hard ? 0xe0405a : 0x66cc44;
      const b = addButton(this, {
        x: cx, y, w: 480, h: 62, label: hard ? (on ? 'USE THE FORBIDDEN KEY' : 'LOCKED FURTHER DOWN') : 'GO DOWN', accent: c, variant: on ? 'solid' : 'quiet', fontSize: 21, depth: D, disabled: !on,
        onClick: () => { this.cameras.main.fade(280, 0, 0, 0); this.time.delayedCall(300, () => this.scene.start('MenuScene', { mode: 'boss', hard })); },
      });
      const note = on
        ? `Win with a new element: ${pay.divine} Divine Nucle${pay.divine === 1 ? 'us' : 'i'}. With one already used: ${/^[AEIOU]/.test(CRATES[pay.crate].name) ? 'an' : 'a'} ${CRATES[pay.crate].name}.\n${n ? `Elements used so far: ${n}` : 'Not beaten yet.'}`
        : 'Hard mode. The key is the pay for quest 5 on the BELOW tab.';
      out.push(b.container, this.add.text(cx, y + 40, note, { fontSize: '14px', fontFamily: FONT_UI, color: T.normal, align: 'center', lineSpacing: 4, wordWrap: { width: 560 } }).setOrigin(0.5, 0).setDepth(D));
    });
    this.paid = out;
  }

  /** Put the panel away without the noise of saying goodbye. */
  private leaveQuietly(): void { if (this.talking) { this.clearSheet(); this.nextArrow.setX(this.scale.width - 26); this.talking = null; this.slideTo = this.clampPan(this.slideTo); } }

  private accept(id: LineId): void {
    acceptQuest(id);
    Sfx.play('ui-equip');
    this.booths.find((b) => b.id === this.talking)!.keeper.poke('clap');
    this.drawSheet();
  }

  private collect(id: LineId): void {
    const quest = turnIn(id);
    if (!quest) return;
    Sfx.play(quest.reward.element ? 'unlock' : 'reward-big');
    this.booths.find((b) => b.id === this.talking)!.keeper.poke('flex');
    this.purse.refresh();
    this.drawSheet();
    this.showPaid(quest, getGiver(id).accent);
  }

  /** What was handed over the counter. An element gets its portrait. */
  private showPaid(quest: Quest, accent: number): void {
    const { width, height } = this.scale, cx = width / 2, cy = height / 2;
    const el = quest.reward.element ? findElementDef(quest.reward.element) : undefined;
    const rows = rewardChips(quest.reward), h = 150 + rows.length * 30 + (el ? 176 : 0);
    const modal = addModal(this, { w: 420, h, accent: el?.color ?? accent, title: 'QUEST COMPLETE', glow: 0.6, onScrimClick: () => this.closePaid() });
    const out: Phaser.GameObjects.GameObject[] = [modal.scrim, modal.g, ...modal.objects];
    let y = modal.contentTop + 20;
    out.push(this.add.text(cx, y, quest.name, { fontSize: '16px', fontFamily: FONT_DISPLAY, color: T.bright }).setOrigin(0.5).setDepth(DEPTH.modalContent));
    y += 22;
    if (el) {
      const p = new ElementPortrait(this, { x: cx, y: y + 84, w: 220, h: 160, elementId: el.id, mastered: false, depth: DEPTH.modalContent, scale: 1.7, skinId: null });
      p.poke('flex');
      modal.g.once(Phaser.GameObjects.Events.DESTROY, () => p.destroy());
      y += 176;
    }
    for (const c of rows) {
      out.push(this.add.text(cx, y + 12, `${c.icon}  ${c.text}`, { fontSize: c.big ? '18px' : '15px', fontFamily: FONT_DISPLAY, color: hex(mix(c.color, 0xffffff, 0.45)) }).setOrigin(0.5).setDepth(DEPTH.modalContent));
      y += 30;
    }
    const ok = addButton(this, { x: cx, y: cy + h / 2 - 34, w: 200, h: 42, label: 'TAKE IT', accent: el?.color ?? accent, variant: 'solid', fontSize: 16, depth: DEPTH.modalContent, onClick: () => this.closePaid() });
    out.push(ok.container);
    this.paid = out;
  }

  private closePaid(): void {
    for (const o of this.paid ?? []) o.destroy();
    this.paid = null;
  }
}
