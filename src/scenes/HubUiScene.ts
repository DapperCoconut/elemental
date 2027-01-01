import Phaser from 'phaser';
import { Sfx } from '../audio';
import { getCharm } from '../data/charms/CharmDefs';
import { CHARMS } from '../data/charms/CharmDefs';
import { CharmDef, describeCharm } from '../data/charms/CharmTypes';
import { allSelectableElements, findElementDef } from '../data/ElementRoster';
import { focusLabel } from '../data/Focuses';
import * as PlayerData from '../data/PlayerData';
import { CHAT_MAX, cleanText } from '../hub/ChatFilter';
import { Auction } from '../hub/HubAuction';
import { Barter } from '../hub/HubBarter';
import { getBot, STOCK_MS } from '../hub/HubBots';
import { CallId, Calls } from '../hub/HubCalls';
import { Duels } from '../hub/HubDuel';
import { allOwned, drawGoods, goodsColor, goodsCount, GoodsKind, goodsKind, goodsLabel, goodsName, goodsState, goodsText, hasOnlyOne, ownsGoods, SHARD_ELEMENTS, shardId } from '../hub/HubGoods';
import { myPlot } from '../hub/HubMe';
import { Football } from '../football/BallLobby';
import { buildFootball } from '../football/BallPanel';
import { Hub } from '../hub/HubNet';
import { hubElement, hubName, listCharm, myListings, mySales, SALES_FOR_ECONOMY, salesEarned, setHubElement, setHubName, setStallColor, stallColor, takeEconomyNews, unlist } from '../hub/HubSave';
import { Trade } from '../hub/HubTrade';
import { Listing, MAX_LISTINGS, MAX_PRICE, STALL_COLORS } from '../hub/HubTypes';
import { priceNote, saleText, worthOf } from '../hub/HubWorth';
import {
  addButton, addCurrencyMenu, addIconButton, addModal, addWell, C, drawIcon, DEPTH, ElementPortrait, FONT_DISPLAY, FONT_UI, hex, IconName, mix, PanelOptions, showToast, T,
} from '../ui';
import { drawRod } from '../isles/art/FishArt';
import { BASIC_RODS } from '../isles/content/stores';
import * as IslesSave from '../isles/IslesSave';
import { drawBottle } from '../potions/PotionArt';
import { bottleName, ISLE_NAMES } from '../potions/PotionDefs';
import * as Potions from '../potions/PotionSave';
import { openFishBag } from '../ui/bag/CampaignTab';
import { drawRune, runeColor } from '../ui/charms/RuneArt';
import { CATEGORY_COLOR } from '../ui/charms/Strokes';
import { openCrest } from './CrestScene';
import type { HubPickData } from './HubPickScene';
import { buildAuctionPanel, Offering } from './hub/AuctionPanel';
import { buildCalls, buildVisit } from './hub/CallPanel';
import { buildGarden } from './hub/GardenPanel';
import { buildNexus, freshNexus } from './hub/NexusPanel';
import { buildTrade } from './hub/TradePanel';

/** What the ground scene does for its menus. */
export interface HubHost {
  /** My card changed: tell everyone. */
  changed(): void;
  packUp(): void;
  leave(): void;
  mine(): void;
  /** Give the shrine a shard. */
  ritual(element: string): void;
  fightBot(id: string): void;
  /** Pull the line in. False when there was none out. */
  stopFishing(): boolean;
  /** Shout one of the callouts. */
  call(id: CallId): void;
}

const TEAL = 0x2ee6c0;
const tint = (id: string): number => (hasOnlyOne(id) ? runeColor(getCharm(id)!) : goodsColor(id));
const ownsElement = (id: string): boolean => allSelectableElements().some((e) => e.id === id);
/** The headings over what you own. */
const SHELVES: readonly [string, readonly GoodsKind[] | null][] = [['ALL', null], ['CHARMS', ['charm']], ['POTIONS', ['potion']], ['FISH', ['fish']], ['OTHER', ['shard', 'seed', 'crate', 'stuff']]];
const LEVEL = (l: { xp: number; asc: number }): string => (l.asc >= 2 ? 'ASCENDED TWICE' : `${l.asc ? 'ASCENDED  ·  ' : ''}LEVEL ${l.xp >= 8 ? 3 : l.xp >= 3 ? 2 : 1}`);

/** Everything in the Hub that is not ground: the readouts, chat, and the cards and counters you open. Runs over HubScene. */
export class HubUiScene extends Phaser.Scene {
  host!: HubHost;
  /** What the keyboard is going into. */
  typing: 'chat' | 'name' | null = null;
  private text = '';
  private panel: Phaser.GameObjects.GameObject[] = [];
  private portrait: ElementPortrait | null = null;
  private again: (() => void) | null = null;
  /** Which of `SHELVES` your things are showing. */
  private shelf = 0;
  private keep = false;
  private sel: string | null = null;
  private price = 300;
  /** Runs once when what is open shuts or gives way to something else. */
  private onShut: (() => void) | null = null;
  private scroll = 0;
  private wheel: ((d: number) => void) | null = null;
  /** What is open answers the number keys, or runs every frame, until it shuts. */
  digits: ((n: number) => void) | null = null;
  ticker: (() => void) | null = null;
  /** The regular who came over and is being talked to. */
  talking: string | null = null;
  private bidding = false;
  private duelObjs: Phaser.GameObjects.GameObject[] = [];
  private prompt!: Phaser.GameObjects.Text;
  private promptG!: Phaser.GameObjects.Graphics;
  private status!: Phaser.GameObjects.Text;
  private purse!: { refresh: () => void };
  private shardsSeen = -1;
  private log: { t: Phaser.GameObjects.Text; at: number }[] = [];
  private entry!: Phaser.GameObjects.Text;
  private entryG!: Phaser.GameObjects.Graphics;
  private nameText: Phaser.GameObjects.Text | null = null;

  constructor() { super({ key: 'HubUiScene' }); }

  get isOpen(): boolean { return this.panel.length > 0; }
  /** The ground should not answer the keyboard or the mouse. */
  get blocking(): boolean { return this.isOpen || !!this.typing || !this.sys.isActive(); }
  /** TAB opens the quest log, but not while somebody is mid-word or a duel may start under it. */
  ownsTab(): boolean { return !!this.typing || Duels.linking || !!Duels.outgoing || !!Barter.deal || !!Barter.outgoing; }

  create(d: { host: HubHost }): void {
    this.host = d.host;
    this.typing = null; this.panel = []; this.portrait = null; this.again = null; this.duelObjs = []; this.log = []; this.shardsSeen = -1; this.wheel = null; this.nameText = null; this.scroll = 0; this.onShut = null; this.digits = null; this.ticker = null; this.talking = null; this.bidding = false;
    const W = this.scale.width, H = this.scale.height;
    this.status = this.add.text(16, 14, '', { fontFamily: FONT_UI, fontSize: '13px', color: '#d6f5ee', backgroundColor: 'rgba(12,16,30,0.78)', padding: { x: 9, y: 5 } });
    this.purse = addCurrencyMenu(this, { y: 28 });
    const icons: [IconName, string, number, () => void][] = [
      ['door', 'Leave', C.steel, () => this.openLeave()],
      ['shield', 'Crest', 0x58a6ff, () => { this.closePanel(); openCrest(this, hubElement(), 'other'); this.events.once('resume', () => this.host.changed()); }],
      ['flame', 'Change element', C.ember, () => this.pickElement()],
      ['eye', 'Your card', TEAL, () => this.openProfile(Hub.uid)],
      ['speaker', 'Call out (C)', C.gold, () => this.openCalls()],
    ];
    icons.forEach(([iconArt, tooltip, accent, onClick], i) => addIconButton(this, { x: W - 34 - i * 48, y: 74, r: 19, iconArt, tooltip, accent, onClick }));
    this.promptG = this.add.graphics().setDepth(DEPTH.panel);
    this.prompt = this.add.text(W / 2, H - 58, '', { fontFamily: FONT_DISPLAY, fontSize: '15px', color: '#fff3d8' }).setOrigin(0.5).setDepth(DEPTH.panel + 1);
    this.add.text(W - 16, H - 14, 'WASD walk  ·  E use, or call out  ·  click anyone  ·  ENTER chat', { fontFamily: FONT_UI, fontSize: '11px', color: '#cfd4ea', stroke: '#0b0d18', strokeThickness: 3 }).setOrigin(1, 1).setAlpha(0.85);
    this.entryG = this.add.graphics().setDepth(DEPTH.panel);
    this.entry = this.add.text(24, H - 27, '', { fontFamily: FONT_UI, fontSize: '14px', color: '#ffffff' }).setOrigin(0, 0.5).setDepth(DEPTH.panel + 1);

    this.input.keyboard!.on('keydown', (e: KeyboardEvent) => this.key(e));
    this.input.on('wheel', (_p: unknown, _o: unknown, _dx: number, dy: number) => { if (dy) this.wheel?.(Math.sign(dy)); });
    this.time.addEvent({ delay: 500, loop: true, callback: () => { if (takeEconomyNews()) { Sfx.play('unlock'); showToast(this, 'Economy is yours!', { accent: C.gold, y: this.scale.height - 176, holdMs: 4000 }); } } });
    Trade.events = { note: (s, good) => this.toast(s, good ? C.gold : C.blood), changed: () => { this.host.changed(); this.redo(); } };
    Duels.onChange = (n) => { if (n) this.toast(n, C.frost); this.drawDuel(); };
    Barter.events = {
      note: (s, good) => this.toast(s, good ? C.gold : C.blood), asked: () => this.drawDuel(), opened: () => this.openTrade(),
      changed: () => { this.host.changed(); this.redo(); }, closed: () => { this.host.changed(); if (this.onShut) { this.onShut = null; this.closePanel(); } },
    };
    Auction.onChange = () => { if (this.bidding) this.redo(); };
    Football.onChange = () => { if (this.again === this.football) this.redo(); };
    this.events.once('shutdown', () => { Football.onChange = null; Auction.onChange = null; Barter.cancel(); if (Barter.outgoing) Barter.unask(); Trade.events = null; Duels.onChange = null; Barter.events = null; });
    this.drawDuel();
  }

  update(): void {
    const n = Hub.count, room = Hub.room;
    this.status.setText(Hub.status === 'joined' || Hub.status === 'open' ? `HUB ${room}  ·  ${n === 1 ? 'nobody else here yet' : `${n} players`}` : Hub.status === 'looking' ? 'Looking for other players…' : 'Offline. Trying again soon.');
    const s = PlayerData.getShards();
    if (s !== this.shardsSeen) { this.shardsSeen = s; this.purse.refresh(); }
    this.ticker?.();
    const now = this.time.now;
    for (const l of this.log) l.t.setAlpha(this.typing === 'chat' ? 1 : Phaser.Math.Clamp((l.at + 14_000 - now) / 1500, 0, 1));
    if (this.typing) {
      const caret = Math.floor(now / 450) % 2 ? '|' : ' ';
      if (this.typing === 'chat') this.entry.setText(`${this.text}${caret}`);
      else this.nameText?.setText(`${this.text}${caret}`);
    }
  }

  // ── Small things ─────────────────────────────────────────────────────

  toast(s: string, accent = C.gold): void { showToast(this, s, { accent, y: this.scale.height - 120 }); }

  setPrompt(s: string | null): void {
    const show = s && !this.isOpen && this.typing !== 'chat' ? s : '';
    if (this.prompt.text === show) return;
    this.prompt.setText(show);
    this.promptG.clear();
    if (!show) return;
    const w = this.prompt.width + 34, x = this.prompt.x - w / 2, y = this.prompt.y - 17;
    this.promptG.fillStyle(0x120e20, 0.86); this.promptG.fillRoundedRect(x, y, w, 34, 9); this.promptG.lineStyle(1.5, 0xffc873, 0.8); this.promptG.strokeRoundedRect(x, y, w, 34, 9);
  }

  chat(name: string, s: string, color: number): void {
    const t = this.add.text(18, 0, `${name}:  ${s}`, { fontFamily: FONT_UI, fontSize: '13px', color: hex(mix(color, 0xffffff, 0.68)), stroke: '#0a0b16', strokeThickness: 4, wordWrap: { width: 360 } }).setOrigin(0, 1).setDepth(DEPTH.panel);
    this.log.push({ t, at: this.time.now });
    while (this.log.length > 7) this.log.shift()!.t.destroy();
    let y = this.scale.height - 50;
    for (const l of [...this.log].reverse()) { l.t.setY(y); y -= l.t.height + 1; }
  }

  /** Phaser hands over the frame's whole key queue again for every key in it, so fast typing would double up. */
  private heard = new WeakSet<KeyboardEvent>();
  private key(e: KeyboardEvent): void {
    if (this.heard.has(e)) return;
    this.heard.add(e);
    if (e.key === 'Escape') {
      if (this.typing === 'chat') this.stopChat();
      else if (this.keep) return;
      else if (this.isOpen) this.closePanel();
      else if (!this.host.stopFishing()) this.openLeave();
      return;
    }
    if (!this.typing) {
      if (this.digits && /^[1-9]$/.test(e.key) && !e.repeat) { this.digits(+e.key); return; }
      if (e.key === 'Enter' && !this.isOpen && !e.repeat) { this.typing = 'chat'; this.text = ''; this.drawEntry(true); }
      return;
    }
    if (e.key === 'Enter') { if (this.typing === 'chat') this.sendChat(); else this.saveName(); return; }
    if (e.key === 'Backspace') this.text = this.text.slice(0, -1);
    else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey && this.text.length < (this.typing === 'chat' ? CHAT_MAX : 14)) this.text += e.key;
  }

  private lastSaid = 0;
  private sendChat(): void {
    const s = this.text.trim(), now = Date.now();
    if (s && now - this.lastSaid < 900) return;
    this.stopChat();
    if (!s) return;
    this.lastSaid = now;
    const said = Hub.say(s);
    if (said) this.events.emit('said', said);
  }
  private stopChat(): void { this.typing = null; this.text = ''; this.entry.setText(''); this.drawEntry(false); }
  private drawEntry(on: boolean): void {
    this.entryG.clear();
    if (!on) return;
    const y = this.scale.height - 42;
    this.entryG.fillStyle(0x0d0b1a, 0.92); this.entryG.fillRoundedRect(14, y, 640, 30, 7); this.entryG.lineStyle(1.5, TEAL, 0.9); this.entryG.strokeRoundedRect(14, y, 640, 30, 7);
    this.setPrompt(null);
  }

  // ── Panels ───────────────────────────────────────────────────────────

  closePanel(): void {
    const was = this.isOpen;
    this.shut();
    this.clearPanel();
    this.again = null;
    this.wheel = null;
    if (was) Sfx.play('ui-close');
  }

  private shut(): void { const f = this.onShut; this.onShut = null; f?.(); }

  private clearPanel(): void {
    this.digits = null;
    this.ticker = null;
    this.portrait?.destroy();
    this.portrait = null;
    for (const o of this.panel) if (o.active) { this.tweens.killTweensOf(o); o.destroy(); }
    this.panel = [];
    this.keep = false;
    this.nameText = null;
    if (this.typing === 'name') this.typing = null;
  }

  onWheel(f: (d: number) => void): void { this.wheel = f; }
  redo(): void { if (this.isOpen && this.again) this.show(this.again, true); }

  private show(build: () => void, quiet = false): void {
    if (this.typing === 'chat') this.stopChat();
    if (!quiet) this.shut();
    this.clearPanel();
    this.setPrompt(null);
    const before = new Set(this.children.list);
    this.again = build;
    this.wheel = null;
    build();
    this.panel = this.children.list.filter((o) => !before.has(o));
    if (!quiet) Sfx.play('ui-open');
  }

  /** Add to the open panel after it was built. */
  later(build: () => void): Phaser.GameObjects.GameObject[] {
    const before = new Set(this.children.list);
    build();
    const made = this.children.list.filter((o) => !before.has(o));
    this.panel.push(...made);
    return made;
  }

  /** A plate that shuts when you click off it (unless `loose` is false), but not when you click on it. */
  plate(o: Omit<PanelOptions, 'x' | 'y'>, loose = true): { l: number; t: number; r: number; b: number } {
    const p = addModal(this, { ...o, scrimAlpha: 0.5, glow: 0.35, onScrimClick: () => { if (!this.keep && loose) this.closePanel(); } });
    this.tweens.killTweensOf(p.scrim);
    p.scrim.setAlpha(1);
    this.add.rectangle(this.scale.width / 2, this.scale.height / 2, o.w, o.h, 0, 0).setDepth(DEPTH.modal).setInteractive();
    return { l: p.left, t: p.contentTop, r: p.right, b: p.bottom };
  }

  label(x: number, y: number, s: string, size: number, color: string = T.normal, o: { ox?: number; oy?: number; wrap?: number; ui?: boolean } = {}): Phaser.GameObjects.Text {
    return this.add.text(x, y, s, { fontFamily: o.ui ? FONT_UI : FONT_DISPLAY, fontSize: `${size}px`, color, lineSpacing: 3, ...(o.wrap ? { wordWrap: { width: o.wrap } } : {}) }).setOrigin(o.ox ?? 0, o.oy ?? 0.5).setDepth(DEPTH.modalContent);
  }

  closeButton(r: number, t: number): void { addButton(this, { x: r - 30, y: t - 24, w: 34, h: 28, label: '✕', fontSize: 14, variant: 'quiet', depth: DEPTH.modalContent, onClick: () => this.closePanel() }); }

  /** A charm in full: its sign, what it does, and what its greater form does. */
  private charmDetail(c: CharmDef, state: { xp: number; asc: number } | null, x: number, y: number, w: number): void {
    const g = this.add.graphics().setDepth(DEPTH.modalContent);
    drawRune(g, c, x + 34, y + 34, 29, { greater: (state?.asc ?? 0) > 0 });
    this.label(x + 74, y + 18, c.name, 15, hex(mix(runeColor(c), 0xffffff, 0.6)), { wrap: w - 76 });
    this.label(x + 74, y + 48, `${c.category.toUpperCase()}${state ? `   ·   ${LEVEL(state)}` : ''}`, 10, hex(mix(CATEGORY_COLOR[c.category], 0xffffff, 0.35)), { ui: true });
    const base = this.label(x, y + 78, describeCharm(c.base).join('\n'), 12, T.bright, { oy: 0, wrap: w, ui: true });
    this.label(x, base.y + base.height + 12, 'GREATER', 9, T.gold);
    this.label(x, base.y + base.height + 20, describeCharm(c.greater).join('\n'), 12, T.dim, { oy: 0, wrap: w, ui: true });
  }

  readonly tint = tint;

  /** An invisible button over something drawn. */
  hit(x: number, y: number, w: number, h: number, click: (() => void) | null, hover?: () => void): void {
    const r = this.add.rectangle(x, y, w, h, 0, 0).setDepth(DEPTH.modalContent).setInteractive({ useHandCursor: !!click });
    if (click) r.on('pointerdown', click);
    if (hover) r.on('pointerover', hover);
  }

  /** −100 −10 [n] +10 +100, 256 wide, from its left edge. */
  stepper(x: number, y: number, n: number, set: (n: number) => void): void {
    addWell(this, x + 128, y, 104, 34, C.gold, DEPTH.modalContent - 2);
    this.label(x + 128, y, n.toLocaleString('en-US'), 17, T.gold, { ox: 0.5 });
    ([[-100, 18, '−100'], [-10, 57, '−10'], [10, 199, '+10'], [100, 238, '+100']] as const).forEach(([d, dx, l]) => addButton(this, {
      x: x + dx, y, w: 37, h: 30, label: l, fontSize: 10, accent: C.gold, depth: DEPTH.modalContent, onClick: () => set(n + d),
    }));
  }

  goodsDetail(id: string, state: { xp: number; asc: number }, x: number, y: number, w: number): void {
    if (hasOnlyOne(id)) { this.charmDetail(getCharm(id)!, state, x, y, w); return; }
    const g = this.add.graphics().setDepth(DEPTH.modalContent);
    drawGoods(g, id, x + 34, y + 34, 27);
    this.label(x + 74, y + 18, goodsName(id), 15, hex(mix(goodsColor(id), 0xffffff, 0.6)), { wrap: w - 76 });
    this.label(x + 74, y + 48, `${goodsLabel(id)}   ·   YOU HOLD ${goodsCount(id)}`, 10, T.dim, { ui: true });
    this.label(x, y + 78, goodsText(id), 12, T.bright, { oy: 0, wrap: w, ui: true });
  }

  // ── Somebody's card ──────────────────────────────────────────────────

  openProfile(uid: string): void {
    const card = Hub.cardOf(uid);
    if (!card) return;
    this.show(() => {
      const c = Hub.cardOf(uid) ?? card, mine = uid === Hub.uid, el = findElementDef(c.element), accent = el?.color ?? C.arcane, bot = getBot(uid);
      const p = this.plate({ w: 660, h: 440, accent: mix(accent, 0xffffff, 0.15), title: c.name.toUpperCase(), subtitle: `${el?.name ?? '?'}  ·  ${c.rank}` });
      this.closeButton(p.r, p.t);
      addWell(this, p.l + 116, p.t + 104, 190, 178, accent, DEPTH.modalContent - 2);
      this.portrait = new ElementPortrait(this, { x: p.l + 116, y: p.t + 104, w: 184, h: 172, elementId: c.element, mastered: c.mastered, skinId: mine ? undefined : c.skin, depth: DEPTH.modalContent, scale: 1.35 });
      const extras = [c.mastered ? 'MASTERED' : '', c.focus ? focusLabel(c.focus) ?? '' : ''].filter(Boolean).join('  ·  ');
      if (extras) this.label(p.l + 116, p.t + 204, extras, 11, T.gold, { ox: 0.5 });

      const g = this.add.graphics().setDepth(DEPTH.modalContent), purse: [IconName, string, number, number][] = [
        ['shard', 'Shards', c.shards, C.gold], ['nucleus', 'Nuclei', c.nuclei, C.arcane], ['nucleus', 'Divine nuclei', c.divine, 0xffe9b0], ['corrupt', 'Corrupt shards', c.corrupt, C.corrupt], ['moon', 'Nightmare fuel', c.fuel, 0x8a9cff],
      ];
      purse.forEach(([icon, name, n, col], i) => {
        const y = p.t + 26 + i * 27;
        drawIcon(g, icon, p.l + 244, y, 9, col);
        this.label(p.l + 262, y, name, 13, T.normal, { ui: true }); this.label(p.l + 440, y, n.toLocaleString('en-US'), 14, hex(mix(col, 0xffffff, 0.5)), { ox: 1 });
      });
      this.label(p.l + 234, p.t + 176, `CHARMS WORN   ·   ${c.charmCount} OF ${CHARMS.length} OWNED`, 11, T.dim);
      const tip = this.label(p.l + 234, p.t + 244, c.charms.length ? 'Point at a charm to read it.' : 'None in this element\'s crest.', 12, T.dim, { oy: 0, wrap: 392, ui: true });
      c.charms.forEach((ch, i) => {
        const def = getCharm(ch.id)!, x = p.l + 254 + i * 43, y = p.t + 212;
        drawRune(g, def, x, y, 18, { greater: ch.asc >= 2 });
        this.add.rectangle(x, y, 40, 44, 0, 0).setDepth(DEPTH.modalContent).setInteractive().on('pointerover', () => tip.setText(`${def.name}\n${describeCharm(ch.asc >= 2 ? def.greater : def.base).join('  ·  ')}`));
      });

      if (c.potions.length) { this.label(p.r - 30, p.t + 18, 'POTIONS READY', 10, T.dim, { ox: 1 }); c.potions.slice(0, 6).forEach((k, i) => drawBottle(g, k, p.r - 46 - (i % 3) * 40, p.t + 52 + Math.floor(i / 3) * 44, 17)); }
      const by = p.b - 36, bx = (i: number): number => p.l + 116 + i * 200, bn = (i: number): number => p.l + 96 + i * 156;
      if (mine) {
        addButton(this, { x: bx(0), y: by, w: 180, h: 42, label: 'CHANGE NAME', fontSize: 13, accent: TEAL, depth: DEPTH.modalContent, onClick: () => this.openName() });
        addButton(this, { x: bx(1), y: by, w: 180, h: 42, label: 'CHANGE ELEMENT', fontSize: 13, accent: C.ember, depth: DEPTH.modalContent, onClick: () => this.pickElement() });
        return;
      }
      const busy = Duels.linking || !!Duels.outgoing;
      addButton(this, {
        x: bn(0), y: by, w: 150, h: 46, label: 'CHALLENGE', iconArt: 'sword', fontSize: 14, accent: C.blood, variant: 'solid', disabled: busy, depth: DEPTH.modalContent,
        onClick: () => { this.closePanel(); if (bot) this.host.fightBot(uid); else Duels.challenge(uid); },
      });
      addButton(this, { x: bn(1), y: by, w: 150, h: 46, label: 'TRADE', iconArt: 'scales', fontSize: 14, accent: TEAL, variant: 'solid', disabled: !!Barter.outgoing, depth: DEPTH.modalContent, onClick: () => this.askTrade(uid) });
      if (c.stall) addButton(this, { x: bn(2), y: by, w: 150, h: 46, label: 'THEIR STALL', iconArt: 'cart', fontSize: 13, accent: C.gold, depth: DEPTH.modalContent, onClick: () => this.openStall(uid) });
      if (!bot) addButton(this, { x: bn(3), y: by, w: 150, h: 46, label: Hub.muted.has(uid) ? 'UNMUTE' : 'MUTE', iconArt: 'mute', fontSize: 13, accent: C.steel, depth: DEPTH.modalContent, onClick: () => { if (!Hub.muted.delete(uid)) Hub.muted.add(uid); this.redo(); } });
    });
  }

  // ── Trading ──────────────────────────────────────────────────────────

  /** A regular sits down at once; another player is asked first. */
  private askTrade(uid: string): void { this.closePanel(); Barter.start(uid); }

  private openTrade(): void {
    this.scroll = 0;
    this.show(() => buildTrade(this));
    this.onShut = () => Barter.cancel();
  }

  // ── Somebody's stall ─────────────────────────────────────────────────

  openStall(uid: string): void {
    if (uid === Hub.uid) { this.openMyStall(); return; }
    this.sel = null;
    this.show(() => {
      const c = Hub.cardOf(uid), stall = c?.stall;
      const p = this.plate({ w: 720, h: 514, accent: stall?.color ?? C.gold, title: `${(c?.name ?? 'A trader').toUpperCase()}'S STALL`, subtitle: getBot(uid) ? `New stock in ${Math.ceil((STOCK_MS - (Hub.now % STOCK_MS)) / 60_000)} min` : undefined });
      this.closeButton(p.r, p.t);
      if (!stall || !stall.items.length) { this.label(480, 330, stall ? 'Nothing for sale just now.' : 'The stall has been packed away.', 15, T.dim, { ox: 0.5, ui: true }); return; }
      if (!stall.items.some((i) => i.id === this.sel)) this.sel = stall.items[0].id;
      const g = this.add.graphics().setDepth(DEPTH.modalContent);
      stall.items.forEach((it, i) => this.row(g, it, p.l + 22, p.t + 12 + i * 45, 374, (() => { const w = Trade.blocker(uid, it); return w === 'TOO DEAR' ? null : w; })()));
      const it = stall.items.find((i) => i.id === this.sel)!, x = p.l + 424;
      this.goodsDetail(it.id, it, x, p.t + 10, 272);
      const worth = worthOf(it.id, it), note = priceNote(it.price, worth);
      this.label(x, p.b - 88, `Recommended ${worth.toLocaleString('en-US')}`, 12, T.dim, { ui: true });
      this.label(x + 268, p.b - 88, note.text, 12, note.side < 0 ? '#9dffb0' : note.side > 0 ? '#ff9a8a' : T.dim, { ox: 1, ui: true });
      addButton(this, { x: p.l + 209, y: p.b - 40, w: 374, h: 44, label: 'OFFER A TRADE INSTEAD', iconArt: 'scales', fontSize: 13, accent: TEAL, disabled: !!Barter.outgoing, depth: DEPTH.modalContent, onClick: () => this.askTrade(uid) });
      const why = Trade.pending ? 'WAITING…' : Trade.blocker(uid, it);
      addButton(this, {
        x: x + 136, y: p.b - 40, w: 268, h: 48, label: why === 'OWNED' ? 'YOU OWN THIS' : why === 'TOO DEAR' ? 'NOT ENOUGH SHARDS' : why ?? 'BUY', trailing: why ? undefined : it.price.toLocaleString('en-US'), iconArt: why ? undefined : 'shard',
        fontSize: 15, accent: C.gold, variant: 'solid', disabled: !!why, depth: DEPTH.modalContent, onClick: () => Trade.buy(uid, it),
      });
    });
  }

  /** One line of a stall: sign, name, how far along it is, what it costs. */
  private row(g: Phaser.GameObjects.Graphics, it: Listing, x: number, y: number, w: number, tag: string | null): void {
    const on = this.sel === it.id, col = tint(it.id);
    g.fillStyle(on ? mix(0x1c1830, col, 0.26) : 0x131022, 0.95); g.fillRoundedRect(x, y, w, 41, 7);
    if (on) { g.lineStyle(2, mix(col, 0xffffff, 0.3), 0.9); g.strokeRoundedRect(x, y, w, 41, 7); }
    drawGoods(g, it.id, x + 24, y + 20, 15, it.asc > 0);
    const name = this.label(x + 50, y + 14, goodsName(it.id), 13, tag ? T.dim : T.bright); this.label(x + 50, y + 30, goodsLabel(it.id) || LEVEL(it), 9, T.dim, { ui: true });
    let end: number;
    if (tag) end = x + w - 14 - this.label(x + w - 14, y + 20, tag, 11, T.dim, { ox: 1 }).width;
    else { const t = this.label(x + w - 14, y + 20, it.price.toLocaleString('en-US'), 14, T.gold, { ox: 1 }); drawIcon(g, 'shard', x + w - 26 - t.width, y + 20, 7, C.gold); end = x + w - 36 - t.width; }
    for (let size = 12; name.width > end - x - 54 && size > 8; size--) name.setFontSize(size);
    this.add.rectangle(x + w / 2, y + 20, w, 41, 0, 0).setDepth(DEPTH.modalContent).setInteractive({ useHandCursor: true })
      .on('pointerdown', () => { this.sel = it.id; this.price = it.price; Sfx.play('ui-click'); this.redo(); });
  }

  // ── My stall ─────────────────────────────────────────────────────────

  openMyStall(): void {
    this.sel = null;
    this.scroll = 0;
    this.show(() => this.buildMyStall());
  }

  private buildMyStall(): void {
    const items = myListings(), g0 = stallColor();
    const p = this.plate({ w: 880, h: 552, accent: g0, title: 'YOUR STALL', subtitle: 'Open while you are in the Hub' });
    this.closeButton(p.r, p.t);
    const g = this.add.graphics().setDepth(DEPTH.modalContent);

    // Left: everything you own.
    const px = p.l + 22;
    this.goodsGrid(g, px, p.t + 16, g0, {
      on: (id) => this.sel === id, marked: (id) => items.some((l) => l.id === id),
      pick: (id) => { this.sel = id; this.price = items.find((l) => l.id === id)?.price ?? worthOf(id, goodsState(id)); this.redo(); },
    });

    // Middle: the one in hand, and what you want for it.
    const mx = p.l + 304, id = this.sel;
    if (id && ownsGoods(id)) {
      const listed = items.find((l) => l.id === id), full = !listed && items.length >= MAX_LISTINGS;
      this.goodsDetail(id, goodsState(id), mx, p.t + 8, 256);
      const y = p.t + 304;
      const worth = worthOf(id, goodsState(id)), note = priceNote(this.price, worth), set = (n: number): void => { this.price = Phaser.Math.Clamp(n, 5, MAX_PRICE); this.redo(); };
      this.label(mx, y - 28, 'YOUR PRICE', 10, T.dim);
      addButton(this, { x: mx + 178, y: y - 30, w: 156, h: 22, label: `RECOMMENDED ${worth.toLocaleString('en-US')}`, fontSize: 10, accent: C.gold, variant: 'quiet', disabled: this.price === worth, depth: DEPTH.modalContent, onClick: () => set(worth) });
      this.stepper(mx, y, this.price, set);
      this.label(mx + 128, y + 27, `${saleText(this.price, worth)}${note.side ? `  ·  ${note.text}` : ''}`, 11, note.side < 0 ? '#9dffb0' : note.side > 0 ? '#ffb38a' : T.normal, { ox: 0.5, ui: true });
      addButton(this, {
        x: mx + 128, y: y + 58, w: 256, h: 38, label: full ? 'YOUR STALL IS FULL' : !listed ? 'PUT IT ON THE STALL' : listed.price === this.price ? 'ON THE STALL' : 'CHANGE THE PRICE', fontSize: 14, accent: C.verdant, variant: 'solid', disabled: full || listed?.price === this.price,
        depth: DEPTH.modalContent, onClick: () => { listCharm(id, this.price); this.host.changed(); this.redo(); },
      });
      if (listed) addButton(this, { x: mx + 128, y: y + 96, w: 256, h: 30, label: 'TAKE IT DOWN', fontSize: 12, accent: C.blood, variant: 'quiet', depth: DEPTH.modalContent, onClick: () => { unlist(id); this.host.changed(); this.redo(); } });
      else this.label(mx, y + 96, !hasOnlyOne(id) ? 'One sells at a time. Put the next out after.' : 'When it sells it leaves your collection and your crests, with its level and ascension.', 11, T.dim, { wrap: 256, ui: true });
    } else this.label(mx + 128, p.t + 180, 'Pick something to sell.', 14, T.dim, { ox: 0.5, ui: true });

    // Right: what is out, and the stall itself.
    const rx = p.l + 590;
    this.label(rx, p.t + 16, `FOR SALE  ·  ${items.length} OF ${MAX_LISTINGS}`, 11, T.dim);
    items.forEach((it, i) => this.row(g, it, rx, p.t + 32 + i * 44, 268, null));
    if (!items.length) this.label(rx, p.t + 52, 'Nothing out yet.', 13, T.dim, { ui: true });
    const sold = mySales()[0];
    if (sold && items.length < 7) this.label(rx, p.b - 78, `Last sale: ${goodsName(sold.id)} to ${sold.to}, ${sold.price}`, 11, T.dim, { wrap: 268, ui: true });

    if (!PlayerData.isElementUnlocked('economy')) this.label(p.l + 424, p.b - 34, `SOLD  ${salesEarned().toLocaleString('en-US')} / ${SALES_FOR_ECONOMY.toLocaleString('en-US')} SHARDS\nUnlocks Economy`, 11, T.gold);

    this.label(px, p.b - 62, 'STALL COLOUR', 10, T.dim);
    STALL_COLORS.forEach((col, i) => {
      const x = px + 14 + i * 32, y = p.b - 34;
      g.fillStyle(col, 1); g.fillRoundedRect(x - 12, y - 12, 24, 24, 6);
      if (col === g0) { g.lineStyle(3, 0xffffff, 1); g.strokeRoundedRect(x - 13, y - 13, 26, 26, 7); }
      this.add.rectangle(x, y, 30, 30, 0, 0).setDepth(DEPTH.modalContent).setInteractive({ useHandCursor: true }).on('pointerdown', () => { setStallColor(col); Sfx.play('ui-click'); this.host.changed(); this.redo(); });
    });
    if (myPlot() !== null) addButton(this, { x: p.r - 100, y: p.b - 34, w: 160, h: 38, label: 'PACK UP', fontSize: 13, accent: C.steel, depth: DEPTH.modalContent, onClick: () => { this.closePanel(); this.host.packUp(); } });
  }

  /** Everything you own, five across, under its own heading. */
  goodsGrid(g: Phaser.GameObjects.Graphics, px: number, top: number, accent: number, o: { on(id: string): boolean; marked(id: string): boolean; pick(id: string): void; hover?(id: string): void }): void {
    const all = allOwned(), kinds = SHELVES[this.shelf][1], owned = kinds ? all.filter((id) => kinds.includes(goodsKind(id))) : all, cols = 5, rows = 7, cell = 50, py = top + 18, most = Math.max(0, Math.ceil(owned.length / cols) - rows);
    this.scroll = Math.min(this.scroll, most);
    let tx = px;
    SHELVES.forEach(([name], i) => {
      const t = this.label(tx, top, name, 11, i === this.shelf ? T.gold : T.dim);
      this.hit(tx + t.width / 2, top, t.width + 12, 24, () => { this.shelf = i; this.scroll = 0; Sfx.play('ui-click'); this.redo(); });
      tx += t.width + 14;
    });
    addWell(this, px + (cols * cell) / 2, py + (rows * cell) / 2, cols * cell + 8, rows * cell + 8, accent, DEPTH.modalContent - 2);
    owned.slice(this.scroll * cols, (this.scroll + rows) * cols).forEach((id, i) => {
      const x = px + (i % cols + 0.5) * cell, y = py + (Math.floor(i / cols) + 0.5) * cell;
      if (o.on(id)) { g.fillStyle(mix(0x1c1830, tint(id), 0.4), 1); g.fillRoundedRect(x - 24, y - 24, 48, 48, 7); }
      drawGoods(g, id, x, y, 18, goodsState(id).asc > 0);
      const n = goodsCount(id);
      if (n > 1) this.label(x + 22, y + 17, n > 999 ? '999+' : String(n), 10, T.bright, { ox: 1 }).setStroke('#0a0810', 4);
      if (o.marked(id)) { g.fillStyle(C.gold, 1); g.fillCircle(x + 16, y - 16, 6); g.fillStyle(0x3a2608, 1); g.fillCircle(x + 16, y - 16, 2.4); }
      this.hit(x, y, cell, cell, () => { Sfx.play('ui-click'); o.pick(id); }, o.hover && (() => o.hover!(id)));
    });
    if (!owned.length) this.label(px + 125, py + 170, all.length ? 'You have none of these.' : 'You have nothing to sell yet.\nThe stalls here have plenty.', 13, T.dim, { ox: 0.5, ui: true });
    if (!most) return;
    this.wheel = (d) => { const to = Phaser.Math.Clamp(this.scroll + d, 0, most); if (to !== this.scroll) { this.scroll = to; Sfx.play('ui-scroll'); this.redo(); } };
    const th = (rows / (most + rows)) * rows * cell; g.fillStyle(mix(accent, 0xffffff, 0.3), 0.7); g.fillRoundedRect(px + cols * cell + 7, py + (this.scroll / most) * (rows * cell - th), 4, th, 2);
  }

  // ── Name, element, leaving ───────────────────────────────────────────

  openName(first = false): void {
    this.show(() => {
      const p = this.plate({ w: 440, h: 250, accent: TEAL, title: first ? 'WELCOME TO THE HUB' : 'YOUR NAME' });
      this.keep = first;
      this.label(480, p.t + 24, 'What should people call you? Everyone here can see it.', 13, T.normal, { ox: 0.5, ui: true });
      addWell(this, 480, p.t + 72, 320, 44, TEAL, DEPTH.modalContent - 2);
      this.nameText = this.label(480, p.t + 72, '', 20, T.bright, { ox: 0.5 });
      addButton(this, { x: 480, y: p.b - 38, w: 200, h: 44, label: first ? 'COME IN' : 'SAVE', fontSize: 15, accent: TEAL, variant: 'solid', depth: DEPTH.modalContent, onClick: () => this.saveName() });
    });
    this.typing = 'name';
    this.text = hubName();
  }

  private saveName(): void {
    const s = cleanText(this.text);
    if (s.length < 2 || s.includes('*')) { Sfx.play('ui-denied'); this.toast(s.includes('*') ? 'Pick another name.' : 'A little longer.', C.blood); return; }
    setHubName(s);
    this.closePanel();
    this.host.changed();
  }

  /** The element you walk, fight and mine as. `then` runs once one is picked. */
  pickElement(then?: () => void): void {
    this.closePanel();
    this.scene.launch('HubPickScene', {
      title: then ? 'WHO GOES DOWN THE MINE?' : 'YOUR ELEMENT', sub: then ? 'Your whole kit works down there. Some of the crystals fight back.' : 'What you walk about, fight and play football as.', accent: then ? 0xc77dff : C.ember, host: this.scene.key,
      onPick: (id) => { setHubElement(id); this.host.changed(); then?.(); },
    } satisfies HubPickData);
    this.scene.bringToTop('HubPickScene');
    this.scene.setVisible(false);
    this.scene.pause();
  }

  // ── Football ─────────────────────────────────────────────────────────

  openFootball(): void { this.show(this.football); }
  private football = (): void => buildFootball(this);
  /** Choose what a regular plays as, or yourself, and come back to the two sides. */
  pickFor(seat: number, name: string): void { this.pickPlayer(`WHAT SHOULD ${name.toUpperCase()} PLAY?`, 'They bring its whole kit to the match.', (id) => Football.pick(seat, id)); }
  pickMine(): void { this.pickPlayer('YOUR ELEMENT', 'Your whole kit works on the ball.', (id) => { setHubElement(id); this.host.changed(); Football.me(); }); }
  private pickPlayer(title: string, sub: string, onPick: (id: string) => void): void {
    this.closePanel();
    this.events.once('resume', () => { if (Football.seat >= 0) this.openFootball(); });
    this.scene.launch('HubPickScene', { title, sub, accent: 0x62b556, host: this.scene.key, onPick } satisfies HubPickData);
    this.scene.bringToTop('HubPickScene');
    this.scene.setVisible(false);
    this.scene.pause();
  }

  openCave(): void { this.pickElement(() => this.host.mine()); }

  // ── The shrine ───────────────────────────────────────────────────────

  /** Drag a shard you hold onto the altar (or click it), then attune. */
  openShrine(): void {
    let on: string | null = null;
    this.show(() => {
      const held = SHARD_ELEMENTS.filter((el) => PlayerData.getElementShards(el) > 0);
      if (on && !held.includes(on)) on = null;
      const p = this.plate({ w: 820, h: 424, accent: 0xb79cff, title: 'THE SHRINE', subtitle: 'One elemental shard, one element' });
      this.closeButton(p.r, p.t);
      const inX = p.l + 24, inW = 440, sx = p.r - 176, sy = p.t + 122, SLOT = 58;
      this.label(inX + 4, p.t + 14, 'YOUR SHARDS', 11, T.dim);
      const plate = this.add.graphics().setDepth(DEPTH.modalContent - 1), altar = this.add.graphics().setDepth(DEPTH.modalContent);
      const COLS = 5, cw = inW / COLS, rh = 118;
      for (let i = 0; i < COLS * 2; i++) {
        const x = inX + (i % COLS + 0.5) * cw, y = p.t + 86 + Math.floor(i / COLS) * (rh + 6), el = held[i], c = el ? goodsColor(shardId(el)) : 0;
        plate.fillStyle(el ? mix(C.plate, c, 0.2) : C.well, el ? 1 : 0.6); plate.fillRoundedRect(x - cw / 2 + 3, y - rh / 2, cw - 6, rh, 8);
        if (!el) continue;
        plate.lineStyle(1.5, c, 0.6); plate.strokeRoundedRect(x - cw / 2 + 3, y - rh / 2, cw - 6, rh, 8);
        this.label(x, y + 30, findElementDef(el)?.name ?? el, 12, T.bright, { ox: 0.5 });
        const n = PlayerData.getElementShards(el) - (on === el ? 1 : 0);
        this.label(x, y + 46, ownsElement(el) ? `×${n}   unlocked` : `×${n}`, 10, ownsElement(el) ? T.dim : T.gold, { ox: 0.5, ui: true });
        if (!n) { drawGoods(plate, shardId(el), x, y - 14, 14); continue; }
        const g = this.add.graphics({ x, y: y - 14 }).setDepth(DEPTH.modalContent + 2);
        drawGoods(g, shardId(el), 0, 0, 26);
        g.setInteractive(new Phaser.Geom.Rectangle(-cw / 2 + 3, -rh / 2 + 14, cw - 6, rh), Phaser.Geom.Rectangle.Contains);
        this.input.setDraggable(g);
        g.input!.cursor = 'grab';
        let moved = false;
        g.on('dragstart', () => { moved = false; Sfx.play('ui-click'); });
        g.on('drag', (q: Phaser.Input.Pointer) => { if (!moved && Math.hypot(q.worldX - x, q.worldY - g.y) < 8 && g.x === x) return; moved = true; g.setPosition(q.worldX, q.worldY).setScale(1.15).setDepth(DEPTH.modalContent + 6); });
        // A press that never went anywhere puts it on the altar too.
        g.on('dragend', () => { if (!moved || Math.hypot(g.x - sx, g.y - sy) < SLOT + 34) { on = el; Sfx.play('ui-equip'); this.redo(); } else g.setPosition(x, y - 14).setScale(1).setDepth(DEPTH.modalContent + 2); });
      }
      if (!held.length) this.label(inX + inW / 2, p.t + 148, 'You have no elemental shards.', 15, T.bright, { ox: 0.5 });
      this.label(inX + inW / 2, p.b - 26, 'Found in the mine\'s dungeons, on pollinated plants, on the football field and with the campaign\'s secret bosses. Any of them sells or trades in the market.', 11, T.dim, { ox: 0.5, wrap: inW, ui: true }).setAlign('center');

      const c = on ? goodsColor(shardId(on)) : 0xb79cff, have = !!on && ownsElement(on), name = on ? findElementDef(on)?.name ?? on : '';
      this.ticker = () => {
        const t = this.time.now / 1000;
        altar.clear();
        altar.fillStyle(0x0c0818, 1); altar.fillCircle(sx, sy, SLOT); altar.fillStyle(c, on ? 0.2 : 0.07); altar.fillCircle(sx, sy, SLOT);
        for (let i = 0; i < 6; i++) { const a = t * (on ? 0.7 : 0.2) + i * Math.PI / 3; altar.lineStyle(4, c, on ? 0.95 : 0.4); altar.beginPath(); altar.arc(sx, sy, SLOT + 6, a, a + 0.66); altar.strokePath(); altar.fillStyle(mix(c, 0xffffff, 0.5), on ? 1 : 0.35); altar.fillCircle(sx + Math.cos(-a) * (SLOT + 17), sy + Math.sin(-a) * (SLOT + 17), 3); }
        if (on) { for (let k = 3; k > 0; k--) { altar.fillStyle(c, 0.09); altar.fillCircle(sx, sy, 20 + k * 11 + Math.sin(t * 3) * 3); } drawGoods(altar, shardId(on), sx, sy + Math.sin(t * 2.2) * 4, 36); }
      };
      this.ticker();
      if (on) this.hit(sx, sy, SLOT * 2, SLOT * 2, () => { on = null; Sfx.play('ui-click'); this.redo(); });
      this.label(sx, sy + 98, on ? name.toUpperCase() : 'DRAG A SHARD HERE', on ? 20 : 13, on ? hex(mix(c, 0xffffff, 0.6)) : T.dim, { ox: 0.5 });
      if (have) this.label(sx, sy + 122, 'You already have this element.', 12, T.dim, { ox: 0.5, ui: true });
      addButton(this, { x: sx, y: sy + 160, w: 220, h: 48, label: 'ATTUNE', fontSize: 17, accent: c, variant: 'solid', disabled: !on || have, depth: DEPTH.modalContent, onClick: () => { const el = on; if (!el) return; this.closePanel(); this.host.ritual(el); } });
    });
  }

  // ── The angler ───────────────────────────────────────────────────────

  /** Rods for shards, a buyer for your fish, and the Sea Potions that change the water. */
  openAngler(): void {
    this.show(() => {
      const p = this.plate({ w: 780, h: 420, accent: 0x3a9aff, title: 'THE ANGLER', subtitle: 'Rods, fish and the water in the pool' });
      this.closeButton(p.r, p.t);
      const g = this.add.graphics().setDepth(DEPTH.modalContent), slot = IslesSave.hasActive();
      this.label(p.l + 30, p.t + 18, slot ? 'RODS   ·   they go in your campaign bag' : 'RODS   ·   start a campaign in the Ten Isles to keep one', 11, slot ? T.dim : T.bad);
      BASIC_RODS.forEach((rod, i) => {
        const x = p.l + 92 + i * 132, y = p.t + 118, cost = Math.round((rod.price ?? 0) / 2), own = slot && IslesSave.count(rod.id) > 0, can = slot && !own && PlayerData.getShards() >= cost;
        addWell(this, x, y, 122, 170, rod.color, DEPTH.modalContent - 2);
        drawRod(g, rod, x, y - 34, 30);
        this.label(x, y + 18, rod.name, 12, T.bright, { ox: 0.5 });
        this.label(x, y + 36, `Control ×${rod.control}`, 11, T.dim, { ox: 0.5, ui: true });
        addButton(this, { x, y: y + 64, w: 110, h: 32, label: own ? 'OWNED' : `${cost}`, iconArt: own ? undefined : 'shard', fontSize: 13, accent: C.gold, variant: 'solid', disabled: !can, depth: DEPTH.modalContent, onClick: () => {
          if (!PlayerData.spendShards(cost)) return;
          IslesSave.gainRod(rod.id); Sfx.play('ui-purchase'); this.toast(`${rod.name} bought.`); this.redo();
        } });
      });
      addButton(this, { x: p.l + 224, y: p.t + 246, w: 386, h: 40, label: 'SELL FISH', fontSize: 14, accent: 0x3a9aff, disabled: !slot, depth: DEPTH.modalContent, onClick: () => { this.closePanel(); openFishBag(this.game); } });
      // The water.
      const wx = p.l + 446, isle = Potions.poolIsle(), keys = Object.keys(Potions.bag()).filter((k) => k.startsWith('sea@'));
      this.label(wx, p.t + 18, 'THE POOL', 11, T.dim);
      this.label(wx, p.t + 42, isle ? `The sea of ${ISLE_NAMES[isle]}, for ${Math.max(1, Math.ceil(Potions.poolMs() / 60_000))} more min.` : 'Plain water, plain fish.', 13, T.bright, { oy: 0, wrap: 300, ui: true });
      if (!keys.length) this.label(wx, p.t + 92, 'A Sea Potion of an isle turns this pool into that isle\'s sea for ten minutes, with everything that swims in it. The angler of each isle makes one.', 12, T.dim, { oy: 0, wrap: 300, ui: true });
      keys.slice(0, 10).forEach((k, i) => {
        const x = wx + 32 + (i % 5) * 60, y = p.t + 116 + Math.floor(i / 5) * 84;
        addWell(this, x, y, 54, 74, 0x3a9aff, DEPTH.modalContent - 2);
        drawBottle(g, k, x, y - 10, 20);
        this.label(x, y + 26, `×${Potions.countOf(k)}`, 11, T.gold, { ox: 0.5 });
        this.hit(x, y, 54, 74, () => { if (Potions.changePool(k)) { Sfx.play('splash'); this.toast(`${bottleName(k)}: the water turns.`, 0x3a9aff); this.redo(); } }, () => tip.setText(`${bottleName(k)}. Click to pour it in.`));
      });
      const tip = this.label(wx, p.t + 246, '', 12, T.normal, { wrap: 300, ui: true });
      this.label(p.l + 390, p.b - 22, 'Walk to the bank and press E to fish.', 12, T.dim, { ox: 0.5, ui: true });
    });
  }

  // ── Callouts and the auction ─────────────────────────────────────────

  openCalls(): void { this.show(() => buildCalls(this, (id) => { this.closePanel(); this.host.call(id); })); }

  /** One of the regulars who came when called. */
  openVisit(bot: string): void {
    const v = Calls.waiting(bot);
    if (!v) return;
    if (v.call === 'trade') { this.closePanel(); Calls.swap(v); return; }
    if (v.call === 'fight') this.openProfile(bot); else this.show(() => buildVisit(this, v));
    this.talking = bot;
    this.onShut = () => { this.talking = null; };
  }

  openAuction(): void {
    const o: Offering = { id: null, open: 5 };
    this.scroll = 0;
    this.show(() => buildAuctionPanel(this, o));
    this.bidding = true;
    this.onShut = () => { this.bidding = false; };
  }

  openNexus(): void { freshNexus(); this.show(() => buildNexus(this)); }
  /** The gardener's seeds, or what you hold of them when `bed` is waiting for one. */
  openGarden(bed: number | null = null): void { this.show(() => buildGarden(this, bed)); }

  openLeave(): void {
    this.show(() => {
      const p = this.plate({ w: 400, h: 206, accent: C.steel, title: 'LEAVE THE HUB?' });
      this.label(480, p.t + 22, myPlot() !== null ? 'Your stall closes until you come back.' : 'Back to the title screen.', 13, T.normal, { ox: 0.5, ui: true });
      addButton(this, { x: 392, y: p.b - 42, w: 160, h: 44, label: 'STAY', fontSize: 14, accent: TEAL, depth: DEPTH.modalContent, onClick: () => this.closePanel() });
      addButton(this, { x: 568, y: p.b - 42, w: 160, h: 44, label: 'LEAVE', fontSize: 14, accent: C.blood, variant: 'danger', depth: DEPTH.modalContent, onClick: () => this.host.leave() });
    });
  }

  // ── Challenges ───────────────────────────────────────────────────────

  private drawDuel(): void {
    for (const o of this.duelObjs) if (o.active) o.destroy();
    const before = new Set(this.children.list), c = Duels.incoming[0], out = Duels.outgoing;
    if (!c && !out && !Duels.linking) this.drawAsk();
    else {
      const who = Hub.cardOf(c?.who ?? out?.who ?? '')?.name ?? 'Somebody', y = 66, w = c ? 430 : 330, g = this.add.graphics().setDepth(DEPTH.overlay);
      g.fillStyle(0x1a0d16, 0.95); g.fillRoundedRect(480 - w / 2, y - 38, w, 76, 10); g.lineStyle(2, C.blood, 0.9); g.strokeRoundedRect(480 - w / 2, y - 38, w, 76, 10);
      this.add.text(480, y - 18, Duels.linking ? 'Getting the arena ready…' : c ? `${who} challenges you to a duel!` : `Waiting for ${who} to answer…`, { fontFamily: FONT_DISPLAY, fontSize: '14px', color: T.bright }).setOrigin(0.5).setDepth(DEPTH.overlay + 1);
      if (!Duels.linking && c) {
        addButton(this, { x: 390, y: y + 14, w: 160, h: 34, label: 'FIGHT', iconArt: 'sword', fontSize: 13, accent: C.blood, variant: 'solid', depth: DEPTH.overlay + 1, onClick: () => Duels.answer(c, true) });
        addButton(this, { x: 570, y: y + 14, w: 160, h: 34, label: 'NOT NOW', fontSize: 13, accent: C.steel, depth: DEPTH.overlay + 1, onClick: () => Duels.answer(c, false) });
        Sfx.play('ui-toast');
      } else if (!Duels.linking) addButton(this, { x: 480, y: y + 14, w: 150, h: 32, label: 'NEVER MIND', fontSize: 12, accent: C.steel, depth: DEPTH.overlay + 1, onClick: () => Duels.cancel() });
    }
    this.duelObjs = this.children.list.filter((o) => !before.has(o));
  }

  /** Somebody wants to trade, or I am waiting to hear. */
  private drawAsk(): void {
    const a = Barter.incoming[0], out = Barter.outgoing;
    if (!a && !out) return;
    const who = Hub.cardOf(a?.who ?? out!.who)?.name ?? 'Somebody', y = 66, w = a ? 430 : 330, g = this.add.graphics().setDepth(DEPTH.overlay);
    g.fillStyle(0x0b1a1c, 0.95); g.fillRoundedRect(480 - w / 2, y - 38, w, 76, 10); g.lineStyle(2, TEAL, 0.9); g.strokeRoundedRect(480 - w / 2, y - 38, w, 76, 10);
    this.add.text(480, y - 18, a ? `${who} wants to trade with you.` : `Waiting for ${who} to answer…`, { fontFamily: FONT_DISPLAY, fontSize: '14px', color: T.bright }).setOrigin(0.5).setDepth(DEPTH.overlay + 1);
    if (!a) { addButton(this, { x: 480, y: y + 14, w: 150, h: 32, label: 'NEVER MIND', fontSize: 12, accent: C.steel, depth: DEPTH.overlay + 1, onClick: () => Barter.unask() }); return; }
    addButton(this, { x: 390, y: y + 14, w: 160, h: 34, label: 'TRADE', iconArt: 'scales', fontSize: 13, accent: TEAL, variant: 'solid', depth: DEPTH.overlay + 1, onClick: () => Barter.answer(a, true) });
    addButton(this, { x: 570, y: y + 14, w: 160, h: 34, label: 'NOT NOW', fontSize: 13, accent: C.steel, depth: DEPTH.overlay + 1, onClick: () => Barter.answer(a, false) });
    Sfx.play('ui-toast');
  }
}
