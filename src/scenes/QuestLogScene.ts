import Phaser from 'phaser';
import { findElementDef } from '../data/ElementRoster';
import * as PlayerData from '../data/PlayerData';
import { RECIPES } from '../data/Recipes';
import { UNSTABLE_RECIPES } from '../data/UnstableRecipes';
import { JournalBook, journalTotals } from '../invasion/HuskJournal';
import { getGiver, GIVERS, lineLength } from '../quests/QuestData';
import { counterPhase, currentQuest, giverPhase, hasJournal, mainLine, pour, pourBlocker, questsDone, refreshGivers } from '../quests/Quests';
import { bottleName } from '../potions/PotionDefs';
import { countOf } from '../potions/PotionSave';
import type { SplashHand } from '../potions/SplashHand';
import { type BagHost, bagButton, bagHush, type BagPlace, bagSaid } from '../ui/bag/Bag';
import { campaignList, renderCampaign } from '../ui/bag/CampaignTab';
import { inventoryLeft, inventoryWheel, renderInventory } from '../ui/bag/InventoryTab';
import { renderSkills, skillsLeft, skillsWheel } from '../ui/bag/SkillsTab';
import { fishBookWheel, renderFishBook } from '../ui/bag/FishBook';
import { journalBack, openJournal, renderHunterJournal, turnJournal } from '../journal/JournalPage';
import { JOURNAL_NAMES } from '../quests/QuestText';
import type { GiverId, JournalId } from '../quests/QuestTypes';
import { addButton, addIconButton, C, DEPTH, drawIcon, ElementPortrait, FONT_DISPLAY, FONT_UI, hex, type IconName, mix, T } from '../ui';
import { drawQuestSheet } from '../ui/quests/QuestSheet';
import { Sfx } from '../audio';

export type LogTab = 'inventory' | 'skills' | 'quests' | 'campaign' | JournalId;
const TABS: { id: LogTab; label: string; icon: IconName; accent: number }[] = [
  { id: 'inventory', label: 'INVENTORY', icon: 'bag', accent: 0xe07aff },
  { id: 'skills', label: 'SKILLS', icon: 'star', accent: 0x8ad06a },
  { id: 'quests', label: 'QUESTS', icon: 'scroll', accent: 0xe0a060 },
  { id: 'campaign', label: 'CAMPAIGN', icon: 'map', accent: 0xffa050 },
  { id: 'hunter', label: 'HUNTER', icon: 'target', accent: 0xe0702a },
  { id: 'lab', label: 'LAB', icon: 'flask', accent: 0x66cc44 },
  { id: 'husk', label: 'HUSKS', icon: 'skull', accent: 0xb9b9c6 },
  { id: 'fish', label: 'FISHING', icon: 'book', accent: 0x4a9ad8 },
];
const JOURNALS: readonly LogTab[] = ['hunter', 'lab', 'husk', 'fish'];
const L = 60, TOP = 74, W = 840, H = 500;

/** Which giver the log was left on. */
let lastGiver: GiverId = 'hunt';

/**
 * TAB, anywhere: what is in the bag, every quest under way, the campaign's own things (in the campaign and the Hub), and
 * the journals won so far. An overlay; `QuestHotkey` launches it, holds
 * whatever was running and hands it back afterwards.
 */
export class QuestLogScene extends Phaser.Scene {
  private tab: LogTab = 'inventory';
  private place: BagPlace = 'menu';
  private campaign = false;
  private splash: SplashHand | null = null;
  private parts: Phaser.GameObjects.GameObject[] = [];
  private book: JournalBook | null = null;
  private onClosed: () => void = () => {};

  constructor() { super({ key: 'QuestLogScene' }); }

  create(data: { onClosed?: () => void; tab?: LogTab; place?: BagPlace; campaign?: boolean; splash?: SplashHand | null }): void {
    this.onClosed = data.onClosed ?? (() => {});
    this.tab = data.tab ?? 'inventory';
    this.place = data.place ?? 'menu';
    this.campaign = !!data.campaign;
    this.splash = data.splash ?? null;
    if (this.tab === 'campaign' && !this.campaign) this.tab = 'quests';
    this.parts = [];
    this.book = new JournalBook(this);
    refreshGivers();
    const { width, height } = this.scale;
    this.add.rectangle(width / 2, height / 2, width, height, 0x05040a, 0.82).setInteractive();
    this.input.keyboard!.on('keydown-ESC', () => this.close());
    this.input.on('wheel', (_p: unknown, _o: unknown, _dx: number, dy: number) => {
      const dir = Math.sign(dy);
      if (this.tab === 'inventory') inventoryWheel(dir); else if (this.tab === 'skills') skillsWheel(dir); else if (this.tab === 'campaign') campaignList().scroll += dir; else if (this.tab === 'fish') fishBookWheel(dir); else { this.turn(dir); return; }
      this.render();
    });
    openJournal();
    for (const k of ['A', 'LEFT']) this.input.keyboard!.on(`keydown-${k}`, () => this.turn(-1));
    for (const k of ['D', 'RIGHT']) this.input.keyboard!.on(`keydown-${k}`, () => this.turn(1));
    this.render();
    Sfx.play('ui-open');
  }

  /** TAB or ESC: shut the husk book if that is open, then the log. */
  close(): void {
    if (this.book?.isOpen) { this.book.close(); return; }
    if (this.tab === 'hunter' && journalBack()) { this.render(); return; }
    inventoryLeft();
    skillsLeft();
    Sfx.play('ui-close');
    const done = this.onClosed;
    this.scene.stop();
    done();
  }

  private turn(dir: number): void { if (this.tab === 'hunter' && hasJournal('hunter') && !this.book?.isOpen) turnJournal(this.host(this.parts[0] as Phaser.GameObjects.Graphics), dir); }

  private render(): void {
    for (const o of this.parts) o.destroy();
    this.parts = [];
    const at = TABS.find((t) => t.id === this.tab)!;
    const g = this.add.graphics().setDepth(DEPTH.panel);
    this.parts.push(g);
    // A travelling journal: board cover, brass corners, one wide leaf.
    g.fillStyle(0x000000, 0.5); g.fillRoundedRect(L + 4, TOP + 8, W, H, 14);
    g.fillStyle(0x2a1a14, 1); g.fillRoundedRect(L, TOP, W, H, 14); g.lineStyle(2, mix(at.accent, 0x2a1a14, 0.3), 1); g.strokeRoundedRect(L, TOP, W, H, 14);
    g.fillStyle(0x16121c, 1); g.fillRoundedRect(L + 12, TOP + 12, W - 24, H - 24, 8);
    g.lineStyle(1, 0x5a4030, 0.9); for (let x = L + 24; x < L + W - 24; x += 14) { g.lineBetween(x, TOP + 6, x + 7, TOP + 6); g.lineBetween(x, TOP + H - 6, x + 7, TOP + H - 6); }
    for (const [x, y, a, b] of [[L, TOP, 1, 1], [L + W, TOP, -1, 1], [L, TOP + H, 1, -1], [L + W, TOP + H, -1, -1]]) { g.fillStyle(0xb08a3c, 1); g.fillTriangle(x, y + b * 4, x + a * 30, y, x, y + b * 30); g.fillStyle(0xe8c878, 1); g.fillCircle(x + a * 8, y + b * 8, 2.4); }

    const tabs = TABS.filter((t) => t.id !== 'campaign' || this.campaign), step = 780 / tabs.length, tw = step - 6;
    tabs.forEach((t, i) => {
      const mine = t.id === this.tab, locked = JOURNALS.includes(t.id) && !hasJournal(t.id as JournalId), x = L + 14 + (i + 0.5) * step, y = TOP - 16;
      g.fillStyle(mine ? 0x2a1a14 : 0x18100e, 1); g.fillRoundedRect(x - tw / 2, y - 20, tw, 42, { tl: 10, tr: 10, bl: 0, br: 0 });
      if (mine) { g.fillStyle(t.accent, 1); g.fillRoundedRect(x - tw / 2, y - 20, tw, 4, { tl: 4, tr: 4, bl: 0, br: 0 }); }
      const c = locked ? 0x5a5a6a : mix(t.accent, 0xffffff, mine ? 0.5 : 0.15);
      // The hunter's is there for the asking, so it is marked rather than locked.
      const call = locked && t.id === 'hunter', ix = x - tw / 2 + 17;
      if (call) { g.fillStyle(C.gold, 1); g.fillCircle(ix, y + 2, 9); g.fillStyle(0x181008, 1); g.fillRoundedRect(ix - 1.5, y - 4, 3, 7, 1.5); g.fillCircle(ix, y + 6, 1.7); }
      else drawIcon(g, locked ? 'lock' : t.icon, ix, y + 2, 9, c);
      this.parts.push(this.add.text(x - tw / 2 + 32, y + 2, t.label, { fontSize: tabs.length > 6 ? '11px' : '13px', fontFamily: FONT_DISPLAY, color: hex(c) }).setOrigin(0, 0.5).setDepth(DEPTH.content));
      const hit = this.add.rectangle(x, y, tw, 40, 0xffffff, 0).setDepth(DEPTH.content + 1).setInteractive({ useHandCursor: true });
      hit.on('pointerdown', () => { if (this.tab === t.id) return; this.tab = t.id; journalBack(); bagHush(); Sfx.play('ui-tab'); this.render(); });
      this.parts.push(hit);
    });
    this.parts.push(addIconButton(this, { x: L + W - 20, y: TOP - 18, r: 15, iconArt: 'cross', accent: C.blood, onClick: () => this.close() }));
    this.parts.push(this.add.text(this.scale.width / 2, TOP + H + 24, bagSaid(this) || 'TAB or ESC to close', { fontSize: bagSaid(this) ? '14px' : '11px', fontFamily: FONT_UI, color: bagSaid(this) ? T.gold : T.dim }).setOrigin(0.5).setDepth(DEPTH.content));

    if (this.tab === 'inventory') renderInventory(this.host(g));
    else if (this.tab === 'skills') renderSkills(this.host(g));
    else if (this.tab === 'campaign') renderCampaign(this.host(g));
    else if (this.tab === 'quests') this.renderQuests(g);
    else if (!hasJournal(this.tab)) this.renderLocked(this.tab);
    else if (this.tab === 'hunter') renderHunterJournal(this.host(g));
    else if (this.tab === 'lab') this.renderLab(g);
    else if (this.tab === 'fish') renderFishBook(this.host(g));
    else this.renderHusks();
  }

  private host(g: Phaser.GameObjects.Graphics): BagHost {
    return { scene: this, g, parts: this.parts, box: { x: L + 12, y: TOP + 12, w: W - 24, h: H - 24 }, place: this.place, splash: this.splash, close: () => this.close(), render: () => this.render() };
  }

  private text(x: number, y: number, s: string, size: number, color: string, o: { display?: boolean; center?: boolean; wrap?: number } = {}): Phaser.GameObjects.Text {
    const t = this.add.text(x, y, s, {
      fontSize: `${size}px`, fontFamily: o.display ? FONT_DISPLAY : FONT_UI, color, align: o.center ? 'center' : 'left', ...(o.wrap ? { wordWrap: { width: o.wrap } } : {}),
    }).setOrigin(o.center ? 0.5 : 0, o.center ? 0.5 : 0).setDepth(DEPTH.content);
    this.parts.push(t);
    return t;
  }

  // ── Quests ─────────────────────────────────────────────────────────

  private renderQuests(g: Phaser.GameObjects.Graphics): void {
    const x = L + 26, w = 268, gap = 4, rowH = Math.floor((H - 48) / GIVERS.length) - gap, py = (rowH - 46) / 2;
    if (counterPhase(lastGiver) === 'locked') lastGiver = 'hunt';
    const shown = mainLine(lastGiver);
    GIVERS.forEach((giver, i) => {
      const y = TOP + 26 + i * (rowH + gap), quests = mainLine(giver.id), phase = giverPhase(quests), locked = phase === 'locked', mine = giver.id === lastGiver, c = locked ? 0x4a4a5a : giver.accent;
      g.fillStyle(mix(C.plate, c, mine ? 0.3 : 0.1), 1); g.fillRoundedRect(x, y, w, rowH, 8);
      g.lineStyle(mine ? 2 : 1, c, mine ? 1 : 0.5); g.strokeRoundedRect(x, y, w, rowH, 8);
      const face = new ElementPortrait(this, { x: x + 42, y: y + rowH / 2, w: 74, h: rowH - 8, elementId: giver.element, mastered: false, depth: DEPTH.content, scale: 0.56, skinId: giver.skinId ?? null });
      if (locked) { const veil = this.add.rectangle(x + 42, y + rowH / 2, 74, rowH - 8, 0x08070c, 0.93).setDepth(DEPTH.content + 1); this.parts.push(veil); const lock = this.add.graphics().setDepth(DEPTH.content + 2); drawIcon(lock, 'lock', x + 42, y + rowH / 2, 12, 0x7a7a8a); this.parts.push(lock); }
      const handle = this.add.rectangle(x + w / 2, y + rowH / 2, w, rowH, 0xffffff, 0).setDepth(DEPTH.content + 3).setInteractive({ useHandCursor: !locked });
      handle.once(Phaser.GameObjects.Events.DESTROY, () => face.destroy());
      handle.on('pointerdown', () => { if (locked) { Sfx.play('ui-denied'); return; } lastGiver = giver.id; Sfx.play('ui-click'); this.render(); });
      this.parts.push(handle);
      this.text(x + 86, y + py, locked ? '???' : giver.name.toUpperCase(), 14, hex(mix(c, 0xffffff, 0.45)), { display: true });
      this.text(x + 86, y + py + 17, locked ? giver.unlock : currentQuest(quests)?.name ?? 'Every quest done', locked ? 10 : 12, locked ? T.dim : T.normal, { wrap: w - 92 });
      if (locked) return;
      const say = { offer: 'New quest waiting', active: 'In progress', ready: 'Done. Collect your pay', finished: '' }[phase as Exclude<typeof phase, 'locked'>];
      this.text(x + 86, y + py + 33, `${questsDone(quests)}/${lineLength(getGiver(quests))}${say ? `   ${say}` : ''}`, 11, phase === 'ready' ? T.gold : T.dim);
    });
    const sheet = drawQuestSheet(this, shown, { x: L + 326, y: TOP + 34, w: W - 360 }, DEPTH.content, { where: true });
    this.parts.push(...sheet.objects);
    const phase = giverPhase(shown);
    if (phase === 'active' && this.place !== 'fight') (['vile', 'swift'] as const).forEach((p, i) => {
      const key = [`${p}:b`, `${p}:x`].find((k) => countOf(k));
      if (key && !pourBlocker(shown, p)) bagButton(this.host(g), L + 446 + i * 256, TOP + H - 38, 244, `POUR ${bottleName(key).toUpperCase()} (${countOf(key)})`, p === 'vile' ? 0x8fd61e : 0x9ae0ff, () => { if (pour(shown, key)) Sfx.play('splash'); this.render(); }, { size: 11 });
    });
    if (phase === 'offer' || phase === 'ready') this.text(L + 326, TOP + H - 44, `${phase === 'offer' ? 'Take this quest' : 'Collect your pay'} at the Quest Board: Adventure, then Quests.`, 12, T.gold);
  }

  // ── Journals ───────────────────────────────────────────────────────

  private renderLocked(j: JournalId): void {
    if (j === 'hunter') {
      this.text(L + W / 2, TOP + H / 2 - 20, JOURNAL_NAMES[j].toUpperCase(), 24, T.gold, { display: true, center: true });
      this.text(L + W / 2, TOP + H / 2 + 16, 'Talk to the hunter at the Quest Board: Adventure, then Quests.', 14, T.normal, { center: true });
      return;
    }
    const giver = GIVERS.find((g) => g.quests.some((q) => q.reward.journal === j))!, n = giver.quests.findIndex((q) => q.reward.journal === j) + 1;
    const known = giverPhase(giver.id) !== 'locked';
    this.text(L + W / 2, TOP + H / 2 - 20, JOURNAL_NAMES[j].toUpperCase(), 24, T.dim, { display: true, center: true });
    this.text(L + W / 2, TOP + H / 2 + 16, known ? `${giver.name}'s quest ${n} pays with this.` : 'Nobody you have met has this to give.', 14, T.normal, { center: true });
  }

  /** Which pairs have been tried and which have not. What an untried one makes is not written down. */
  private renderLab(g: Phaser.GameObjects.Graphics): void {
    const king = PlayerData.isVenomDefeated(), forge = king ? UNSTABLE_RECIPES : [];
    const groups: { label: string; accent: number; rows: { a: string; b: string; result: string }[] }[] = [
      { label: 'BASE  +  BASE', accent: 0x66cc44, rows: RECIPES.slice(0, 10).map((r) => ({ a: r.ingredients[0], b: r.ingredients[1], result: r.result })) },
      { label: 'ABSTRACT  +  ABSTRACT', accent: C.corrupt, rows: RECIPES.slice(10).map((r) => ({ a: r.ingredients[0], b: r.ingredients[1], result: r.result })) },
      ...(forge.length ? [{ label: 'UNSTABLE: TWO BASES + ONE ABSTRACT', accent: 0x7cc93d, rows: forge.map((r) => ({ a: r.bases[0], b: r.bases[1], result: r.result })) }] : []),
    ];
    const all = groups.flatMap((x) => x.rows), found = all.filter((r) => PlayerData.isElementUnlocked(r.result)).length;
    this.text(L + W / 2, TOP + 34, `LAB JOURNAL   ${found}/${all.length}`, 19, '#b8f0a0', { display: true, center: true });
    const colW = (W - 48) / groups.length;
    groups.forEach((group, c) => {
      const x = L + 24 + c * colW + 6, w = colW - 12;
      this.text(x + w / 2, TOP + 62, group.label, groups.length > 2 ? 10 : 12, hex(mix(group.accent, 0xffffff, 0.3)), { display: true, center: true });
      group.rows.forEach((r, i) => {
        const y = TOP + 78 + i * 39, have = PlayerData.isElementUnlocked(r.result), el = findElementDef(r.result)!, a = findElementDef(r.a)!, b = findElementDef(r.b)!;
        g.fillStyle(have ? mix(C.plate, el.color, 0.24) : 0x0e0c14, 1); g.fillRoundedRect(x, y, w, 34, 6);
        g.lineStyle(1, have ? el.color : 0x3a3448, have ? 0.8 : 0.7); g.strokeRoundedRect(x, y, w, 34, 6);
        const size = groups.length > 2 ? 10 : 12;
        this.text(x + 8, y + 17, `${a.name} + ${b.name}`, size, have ? T.bright : T.normal).setOrigin(0, 0.5);
        this.text(x + w - 8, y + 17, have ? el.name : 'not found', size + 1, have ? hex(mix(el.color, 0xffffff, 0.55)) : T.dim, { display: have }).setOrigin(1, 0.5);
      });
    });
  }

  private renderHusks(): void {
    const { known, total } = journalTotals();
    this.text(L + W / 2, TOP + H / 2 - 70, 'HUSK JOURNAL', 24, '#e8e8f0', { display: true, center: true });
    this.text(L + W / 2, TOP + H / 2 - 34, `${known} of ${total} kinds written down. One is added the first time you kill it.`, 14, T.normal, { center: true });
    const b = addButton(this, { x: L + W / 2, y: TOP + H / 2 + 24, w: 260, h: 52, label: 'OPEN THE BOOK', iconArt: 'book', accent: 0xb9b9c6, variant: 'solid', fontSize: 17, onClick: () => this.book?.show() });
    this.parts.push(b.container);
  }
}
