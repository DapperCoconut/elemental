import { fitGear, gearLevels, gearReady, gearText } from '../../skills/seafaring/DockGear';
import { powerAt } from '../../skills/seafaring/Powers';
import { cargoRows, crewRows, powerRows, trawlRows } from '../../skills/seafaring/TradeRows';
import { crewAt } from '../../skills/seafaring/TradeRules';
import Phaser from 'phaser';
import { FONT_DISPLAY, FONT_UI, FONT_MONO } from '../../ui';
import { Sfx } from '../../audio';
import * as Save from '../IslesSave';
import { isCheatMode } from '../../data/Cheats';
import {
  allFish, getFish, dockUpgrades, getUber, getRod, ISLES, ALL_ISLE_IDS, routeOpen, getIsle, PINNACLE,
  meteorArea, getMeteor,
} from '../IslesRegistry';
import type { CourtDef, RodDef, ShopDef } from '../IslesTypes';
import { anglerRecipes, BASIC_RODS, coinsBack, coinsFor, crateCoins } from '../content/stores';
import { drawFish, drawRod } from '../art/FishArt';
import { drawBottle, drawCrate } from '../../potions/PotionArt';
import { bottleName, bottleText, bottleWorth, ISLE_NAMES, lastsText, parseBottle } from '../../potions/PotionDefs';
import { CRATES } from '../../potions/Crates';
import { bag, countOf, CrateId, giveCrate, givePotion, takePotion } from '../../potions/PotionSave';
import { charmPrice, courtCharms } from '../../data/charms/CharmDefs';
import { grantCharm, ownsCharm } from '../../data/charms/CharmSave';
import { describeCharm } from '../../data/charms/CharmTypes';
import { drawRune } from '../../ui/charms/RuneArt';
import * as Quests from '../systems/Quests';
import { shipFaults, shipStats } from '../sea/ShipBlocks';
import { SINS } from '../sea/Runes';
import { woodButton, onRightClick, onWheel } from './IslesUi';

/**
 * The counters you walk up to: a shop, the isle's angler, the dock. Each is one
 * screen-space ledger panel (rows on the left, the selected row's detail on the right) drawn over
 * the living world. Mouse first: click a row to pick it (click it again, or the button, to act),
 * the wheel scrolls, click a tab, ✕ or right-click leaves. Keyboard still works: W/S pick, E acts,
 * A/D or Tab switches tab, Esc/Q leaves.
 */

const Z = 31000;

export interface Row {
  icon: string;
  /** A drawn icon in place of the glyph, centred on (x, y) with half height `r`. */
  draw?: (g: Phaser.GameObjects.Graphics, x: number, y: number, r: number) => void;
  name: string;
  /** Right-aligned price / status. */
  right: string;
  rightColor?: string;
  detail: string[];
  /** Button label for E, or null when nothing can be done. */
  verb: string | null;
  act?: () => string | null;
  dim?: boolean;
}

export interface Tab { label: string; rows: () => Row[] }

export class LedgerPanel {
  private root: Phaser.GameObjects.Container;
  private g: Phaser.GameObjects.Graphics;
  private dyn: Phaser.GameObjects.GameObject[] = [];
  private tabs: Tab[] = [];
  private tab = 0;
  private sel = 0;
  private scroll = 0;
  private title = '';
  private accent = 0xff9d5c;
  private onClose: (() => void) | null = null;
  private note = '';
  private noteUntil = 0;
  /** Keep the selection on screen (keyboard); the wheel turns this off and scrolls freely. */
  private followSel = true;
  private openedAt = 0;

  constructor(private scene: Phaser.Scene) {
    this.root = scene.add.container(0, 0).setScrollFactor(0).setDepth(Z).setVisible(false);
    this.g = scene.add.graphics();
    this.root.add(this.g);
    onWheel(scene, (dir) => {
      if (!this.isOpen) return;
      this.followSel = false;
      this.scroll += dir;
      this.render();
    });
    onRightClick(scene, () => { if (this.isOpen && scene.time.now - this.openedAt > 150) this.close(); });
  }

  get isOpen(): boolean { return this.root.visible; }

  open(title: string, tabs: Tab[], accent: number, onClose?: () => void): void {
    this.title = title;
    this.tabs = tabs;
    this.tab = 0;
    this.sel = 0;
    this.scroll = 0;
    this.accent = accent;
    this.onClose = onClose ?? null;
    this.followSel = true;
    this.openedAt = this.scene.time.now;
    this.root.setVisible(true);
    Sfx.play('ui-open');
    this.render();
  }

  close(): void {
    if (!this.isOpen) return;
    this.root.setVisible(false);
    for (const d of this.dyn) d.destroy();
    this.dyn = [];
    Sfx.play('ui-close');
    const cb = this.onClose;
    this.onClose = null;
    cb?.();
  }

  key(k: 'up' | 'down' | 'left' | 'right' | 'act' | 'back'): void {
    if (!this.isOpen) return;
    const rows = this.rows();
    if (k === 'back') { this.close(); return; }
    this.followSel = true;
    if (k === 'up') this.sel = Math.max(0, this.sel - 1);
    if (k === 'down') this.sel = Math.min(rows.length - 1, this.sel + 1);
    if (k === 'left' || k === 'right') {
      if (this.tabs.length > 1) {
        this.tab = (this.tab + (k === 'left' ? -1 : 1) + this.tabs.length) % this.tabs.length;
        this.sel = 0; this.scroll = 0;
        Sfx.play('ui-tab');
      }
    }
    if (k === 'act') this.act();
    this.render();
  }

  private setTab(i: number): void {
    if (i === this.tab) return;
    this.tab = i; this.sel = 0; this.scroll = 0; this.followSel = true;
    Sfx.play('ui-tab');
    this.render();
  }

  private rows(): Row[] { return this.tabs[this.tab]?.rows() ?? []; }

  private act(): void {
    const r = this.rows()[this.sel];
    if (!r?.act || !r.verb) { Sfx.play('ui-denied'); return; }
    const msg = r.act();
    if (msg) { this.note = msg; this.noteUntil = this.scene.time.now + 2600; }
    this.render();
  }

  update(): void {
    if (this.isOpen && this.note && this.scene.time.now > this.noteUntil) { this.note = ''; this.render(); }
  }

  render(): void {
    for (const d of this.dyn) d.destroy();
    this.dyn = [];
    const W = this.scene.scale.width, H = this.scene.scale.height;
    const g = this.g;
    g.clear();
    g.fillStyle(0x000000, 0.55); g.fillRect(0, 0, W, H);
    const x = 60, y = 54, w = W - 120, h = H - 108;
    g.fillStyle(0x000000, 0.5); g.fillRoundedRect(x + 6, y + 8, w, h, 16);
    g.fillStyle(0x3a2412, 1); g.fillRoundedRect(x - 4, y - 4, w + 8, h + 8, 18);
    g.fillStyle(0x24160c, 1); g.fillRoundedRect(x, y, w, h, 16);
    g.fillStyle(this.accent, 1); g.fillRect(x + 16, y + 52, w - 32, 2);
    const txt = (tx: number, ty: number, s: string, o: Phaser.Types.GameObjects.Text.TextStyle) => {
      const t = this.scene.add.text(tx, ty, s, o);
      this.root.add(t); this.dyn.push(t); return t;
    };
    txt(x + 22, y + 14, this.title, { fontFamily: FONT_DISPLAY, fontSize: '22px', color: '#ffe2b0' });
    txt(x + w - 70, y + 18, `🪙 ${Save.S().coins}   🔮 ${Save.S().orbs}   🗝️ ${Save.S().keys}`, { fontFamily: FONT_MONO, fontSize: '15px', color: '#ffd27a' }).setOrigin(1, 0);
    const btn = (bx: number, by: number, bw: number, bh: number, label: string, fn: () => void, fs = 15, disabled = false) => {
      const b = woodButton(this.scene, bx, by, bw, bh, label, fn, { accent: this.accent, parent: this.root, fontSize: fs, disabled });
      this.dyn.push(...b.objs);
      return b;
    };
    btn(x + w - 32, y + 26, 36, 32, '✕', () => this.close(), 16);

    // Tabs
    if (this.tabs.length > 1) {
      let tx = x + 22;
      this.tabs.forEach((tb, i) => {
        const t = txt(tx, y + 62, tb.label, { fontFamily: FONT_DISPLAY, fontSize: '14px', color: i === this.tab ? '#ffe2b0' : '#8a6a4a', padding: { x: 4, y: 4 } });
        t.setScrollFactor(0).setInteractive({ useHandCursor: true })
          .on('pointerover', () => { if (i !== this.tab) t.setColor('#d8b890'); })
          .on('pointerout', () => { if (i !== this.tab) t.setColor('#8a6a4a'); })
          .on('pointerdown', (p: Phaser.Input.Pointer) => { if (!p.rightButtonDown()) this.setTab(i); });
        if (i === this.tab) { g.fillStyle(this.accent, 1); g.fillRect(tx, y + 82, t.width, 2); }
        tx += t.width + 26;
      });
    }

    const rows = this.rows();
    const listY = y + 94, rowH = 38, listW = w * 0.52;
    const visible = Math.floor((h - 150) / rowH);
    if (this.followSel) {
      if (this.sel < this.scroll) this.scroll = this.sel;
      if (this.sel >= this.scroll + visible) this.scroll = this.sel - visible + 1;
    }
    this.scroll = Phaser.Math.Clamp(this.scroll, 0, Math.max(0, rows.length - visible));
    if (rows.length === 0) txt(x + 30, listY + 10, 'Nothing here yet.', { fontFamily: FONT_UI, fontSize: '16px', color: '#8a6a4a' });
    rows.slice(this.scroll, this.scroll + visible).forEach((r, k) => {
      const i = k + this.scroll;
      const ry = listY + k * rowH;
      const on = i === this.sel;
      g.fillStyle(on ? 0x4a2e1a : 0x2e1c10, 1); g.fillRoundedRect(x + 18, ry, listW, rowH - 4, 8);
      if (on) { g.lineStyle(2, this.accent, 1); g.strokeRoundedRect(x + 18, ry, listW, rowH - 4, 8); }
      const zone = this.scene.add.zone(x + 18, ry, listW, rowH - 4).setOrigin(0).setScrollFactor(0).setInteractive({ useHandCursor: true });
      const hov = this.scene.add.graphics();
      zone.on('pointerover', () => { if (!on) { hov.clear(); hov.lineStyle(1, this.accent, 0.6); hov.strokeRoundedRect(x + 18, ry, listW, rowH - 4, 8); } });
      zone.on('pointerout', () => hov.clear());
      zone.on('pointerdown', (p: Phaser.Input.Pointer) => {
        if (p.rightButtonDown()) return;
        if (this.sel === i) this.act(); else { this.sel = i; Sfx.play('ui-hover'); }
        this.render();
      });
      this.root.add([hov, zone]); this.dyn.push(hov, zone);
      if (r.draw) r.draw(g, x + 42, ry + rowH / 2 - 2, 14);
      txt(x + (r.draw ? 64 : 30), ry + 7, r.draw ? r.name : `${r.icon}  ${r.name}`, { fontFamily: FONT_UI, fontSize: '16px', color: r.dim ? '#7a6050' : '#f2e2c8' });
      txt(x + 18 + listW - 12, ry + 8, r.right, { fontFamily: FONT_MONO, fontSize: '14px', color: r.rightColor ?? '#ffd27a' }).setOrigin(1, 0);
    });
    if (rows.length > visible) {
      // Scrollbar: a track down the list's right edge with ▲ / ▼ buttons; the wheel works anywhere.
      const sbx = x + 18 + listW + 12, top = listY + 16, bot = listY + visible * rowH - 20;
      g.fillStyle(0x1a100a, 1); g.fillRoundedRect(sbx - 4, top, 8, bot - top, 4);
      const span = bot - top, th = Math.max(24, span * visible / rows.length);
      const ty = top + (span - th) * (this.scroll / Math.max(1, rows.length - visible));
      g.fillStyle(this.accent, 0.9); g.fillRoundedRect(sbx - 4, ty, 8, th, 4);
      const step = (d: number) => { this.followSel = false; this.scroll += d; this.render(); };
      btn(sbx, listY + 4, 20, 20, '▲', () => step(-visible + 1), 10, this.scroll <= 0);
      btn(sbx, listY + visible * rowH - 8, 20, 20, '▼', () => step(visible - 1), 10, this.scroll >= rows.length - visible);
      txt(x + 18 + listW / 2, y + h - 40, `${this.scroll + 1}–${Math.min(rows.length, this.scroll + visible)} of ${rows.length}  ·  scroll for more`, { fontFamily: FONT_UI, fontSize: '12px', color: '#8a6a4a' }).setOrigin(0.5, 0);
    }

    // Detail
    const r = rows[this.sel];
    const dx = x + listW + 40, dw = w - listW - 60;
    g.fillStyle(0x1a100a, 1); g.fillRoundedRect(dx - 8, listY, dw + 8, h - 150, 12);
    if (r) {
      const top = r.draw ? 96 : 0;
      if (r.draw) r.draw(g, dx + dw / 2, listY + 54, 38);
      txt(dx + 6, listY + 12 + top, `${r.icon} ${r.name}`.trim(), { fontFamily: FONT_DISPLAY, fontSize: '18px', color: '#ffe2b0', wordWrap: { width: dw - 12 } });
      txt(dx + 6, listY + 46 + top, r.detail.join('\n'), { fontFamily: FONT_UI, fontSize: '14px', color: '#e2ccaa', wordWrap: { width: dw - 16 }, lineSpacing: 5 });
      if (r.verb) btn(dx + dw / 2, y + h - 70, 240, 40, r.verb, () => this.act(), 16);
    }
    txt(x + 22, y + h - 26, 'Click to pick · click again or the button to act · wheel scrolls · right-click or ✕ to leave', { fontFamily: FONT_UI, fontSize: '12px', color: '#8a6a4a' });
    if (this.note) {
      txt(W / 2, y + h - 30, this.note, { fontFamily: FONT_DISPLAY, fontSize: '15px', color: '#9dffb0', stroke: '#000', strokeThickness: 3 }).setOrigin(0.5, 1);
    }
  }
}

// ── Rows ───────────────────────────────────────────────────────────────

const GOOD = '#9dffb0', PRICE = '#ffd27a', POOR = '#c86a5a';
const afford = (n: number): string => (Save.S().coins >= n ? PRICE : POOR);

function potionRow(key: string, markup = 1): Row {
  const price = Math.round(coinsFor(key) * markup), have = countOf(key);
  return {
    icon: '', draw: (g, x, y, r) => drawBottle(g, key, x, y, r), name: bottleName(key) + (have ? `  ×${have}` : ''),
    right: `${price} 🪙`, rightColor: afford(price),
    detail: [...bottleText(key), lastsText(key)].filter(Boolean), verb: 'BUY',
    act: () => {
      if (!Save.spendCoins(price)) { Sfx.play('ui-denied'); return 'Not enough coins.'; }
      givePotion(key);
      Sfx.play('ui-purchase');
      return `Bought a ${bottleName(key)}.`;
    },
  };
}

function crateRow(id: CrateId, markup = 1): Row {
  const price = Math.round(crateCoins(id) * markup), d = CRATES[id];
  return {
    icon: '', draw: (g, x, y, r) => drawCrate(g, id, x, y, r * 1.7), name: d.name,
    right: `${price} 🪙`, rightColor: afford(price), detail: [d.text, '', 'It opens as soon as you have paid.'], verb: 'BUY',
    act: () => {
      if (!Save.spendCoins(price)) { Sfx.play('ui-denied'); return 'Not enough coins.'; }
      giveCrate(id);
      Sfx.play('ui-purchase');
      return `Bought a ${d.name}.`;
    },
  };
}

export function rodDetail(rod: RodDef): string[] {
  return [`“${rod.flavor}”`, '', `Control ×${rod.control}: a wider catch band.`,
    ...(rod.isle ? [`In the waters of ${ISLE_NAMES[rod.isle]}: a wider band still, and its own fish bite twice as often.`] : []),
    ...(rod.haul ? [`${Math.round(rod.haul.chance * 100)}% of catches bring up a crate or a potion as well${rod.haul.rich ? ', and good ones' : ''}.`] : [])];
}

function rodRow(id: string): Row {
  const rod = getRod(id)!, mine = Save.count(id) > 0, price = rod.price ?? 0;
  return {
    icon: '', draw: (g, x, y, r) => drawRod(g, rod, x, y, r), name: rod.name, right: mine ? 'OWNED' : `${price} 🪙`, rightColor: mine ? GOOD : afford(price),
    detail: rodDetail(rod), verb: mine ? null : 'BUY', dim: mine,
    act: () => {
      if (!Save.spendCoins(price)) { Sfx.play('ui-denied'); return 'Not enough coins.'; }
      Save.gainRod(id);
      Sfx.play('ui-purchase');
      return `Bought the ${rod.name}.`;
    },
  };
}

const fishRows = (): Row[] => allFish().filter((f) => Save.count(f.id) > 0).map((f) => ({
  icon: '', draw: (g, x, y, r) => drawFish(g, f, x, y, r), name: `${f.name}  ×${Save.count(f.id)}`, right: `+${f.sell} 🪙`, rightColor: GOOD,
  detail: [`“${f.flavor}”`, '', f.home === 'rare' ? 'Rare. Anglers need it for X-Potions and for their rod.' : 'Anglers brew with it.'], verb: 'SELL ONE',
  act: () => {
    if (!Save.take(f.id, 1)) return null;
    Save.addCoins(f.sell);
    Sfx.play('money');
    return `Sold a ${f.name} for ${f.sell} coins.`;
  },
}));

const sellRows = (): Row[] => [...fishRows(), ...Object.keys(bag()).filter((k) => bottleWorth(k) > 0).map((key): Row => ({
  icon: '', draw: (g, x, y, r) => drawBottle(g, key, x, y, r), name: `${bottleName(key)}  ×${countOf(key)}`, right: `+${coinsBack(key)} 🪙`, rightColor: GOOD,
  detail: bottleText(key), verb: 'SELL ONE',
  act: () => {
    if (!takePotion(key)) return null;
    Save.addCoins(coinsBack(key));
    Sfx.play('money');
    return `Sold a ${bottleName(key)} for ${coinsBack(key)} coins.`;
  },
}))];

/** The two charms this court cuts, in its own element's signs. */
function charmRows(court: CourtDef): Row[] {
  const price = charmPrice(court.tier);
  return courtCharms(court.id).map((c) => {
    const mine = ownsCharm(c.id);
    return {
      icon: '', draw: (g, x, y, r) => drawRune(g, c, x, y, r), name: c.name,
      right: mine ? 'OWNED' : `${price} 🪙`, rightColor: mine ? '#9dffb0' : Save.S().coins >= price ? '#ffd27a' : '#c86a5a',
      detail: [`${c.category[0].toUpperCase()}${c.category.slice(1)} charm — yours for good`, '', ...describeCharm(c.base).map((l) => `• ${l}`), '', 'Ascended:', ...describeCharm(c.greater).map((l) => `• ${l}`), '', 'Set it in your crest (C).'],
      verb: mine ? null : 'BUY', dim: mine,
      act: () => {
        if (mine) return null;
        if (!Save.spendCoins(price)) { Sfx.play('ui-denied'); return 'Not enough coins.'; }
        grantCharm(c.id);
        Sfx.play('charm-slam');
        return `Bought the ${c.name}.`;
      },
    };
  });
}

/** A shop: potions, Item crates and (in a port) rods. The dark market of a court in anarchy keeps other stock. */
export function openShop(p: LedgerPanel, title: string, stock: ShopDef, accent: number, onClose?: () => void, court?: CourtDef): void {
  const tabs: Tab[] = [
    { label: 'POTIONS', rows: () => stock.potions.map((k) => potionRow(k, stock.markup)) },
    { label: 'CRATES', rows: () => stock.crates.map((c) => crateRow(c, stock.markup)) },
  ];
  if (stock.rods.length) tabs.push({ label: 'RODS', rows: () => stock.rods.map(rodRow) });
  if (court) tabs.push({ label: 'CHARMS', rows: () => charmRows(court) });
  tabs.push({ label: 'SELL', rows: sellRows });
  p.open(title, tabs, accent, onClose);
}

/** The isle's angler: turns fish into potions, makes the isle's rod, sells the plain ones and buys the catch. */
export function openAngler(p: LedgerPanel, title: string, isle: string, accent: number, onClose?: () => void, toast?: (s: string) => void): void {
  const rows = (): Row[] => anglerRecipes(isle).map((r) => {
    const rod = r.rod ? getRod(r.rod) : undefined, key = r.potion ?? '';
    const has = r.inputs.every((i) => Save.count(i.fish) >= i.count), mine = !!rod && Save.count(rod.id) > 0;
    const need = r.inputs.map((i) => `${Save.count(i.fish) >= i.count ? '✓' : '✗'} ${getFish(i.fish)?.name ?? i.fish}  ${Save.count(i.fish)}/${i.count}`);
    const can = has && !mine && Save.S().coins >= r.coins;
    return {
      icon: '', draw: (g, x, y, rr) => (rod ? drawRod(g, rod, x, y, rr) : drawBottle(g, key, x, y, rr)),
      name: rod ? rod.name : bottleName(key), right: mine ? 'OWNED' : `${r.coins} 🪙`, rightColor: mine ? GOOD : can ? PRICE : POOR,
      detail: ['Takes:', ...need, '', ...(rod ? rodDetail(rod) : [...bottleText(key), lastsText(key)]).filter(Boolean)],
      verb: can ? (rod ? 'MAKE' : 'BREW') : null, dim: !can,
      act: () => {
        if (!r.inputs.every((i) => Save.count(i.fish) >= i.count)) return 'Not enough fish.';
        if (!Save.spendCoins(r.coins)) return 'Not enough coins.';
        for (const i of r.inputs) Save.take(i.fish, i.count);
        Sfx.play('craft-complete');
        if (rod) { Save.gainRod(rod.id); return `The ${rod.name} is yours.`; }
        givePotion(key);
        for (const part of parseBottle(key)?.parts ?? []) for (const l of Quests.notify({ kind: 'brew', potion: part })) toast?.(l);
        return `Brewed a ${bottleName(key)}.`;
      },
    };
  });
  p.open(title, [{ label: 'BREW', rows }, { label: 'RODS', rows: () => BASIC_RODS.map((r) => rodRow(r.id)) }, { label: 'SELL', rows: sellRows }], accent, onClose);
}

/** The dock: the shipyard, upgrades, uber-upgrades and casting off. */
/** `here` is the isle the dock stands on — every other charted isle is a crossing from it. */
export function openDock(p: LedgerPanel, accent: number, here: string, setSail: (dest: string) => void, toYard: () => void, onClose?: () => void): void {
  const s = () => Save.S();
  const yardRows = (): Row[] => {
    const b = s().boat, st = shipStats(b.cells, b.upgrades), faults = shipFaults(b.cells);
    return [{
      icon: '🔨', name: 'The shipwright', right: !st.blocks ? 'NO SHIP' : faults.length ? 'NOT READY' : `HULL ${st.hull}`, rightColor: faults.length ? '#ffb07a' : '#9dffb0',
      detail: [
        ...(st.blocks ? [`${st.blocks} blocks · hull ${st.hull} · speed ${st.speed} · hold ×${st.hold}`, `Masts ${st.masts} · engines ${st.engines} · nets ${st.nets} · cannons ${st.cannons}`, ''] : []),
        ...faults, ...(faults.length ? [''] : []),
        'Build a ship block by block, or start from a blueprint.', 'A ship that sinks loses about a third of its blocks. The rest is towed home.',
      ],
      verb: 'BUILD', act: () => { toYard(); return null; },
    }];
  };
  const upRows = (): Row[] => dockUpgrades().map((u) => {
    const lvl = s().boat.upgrades[u.id] ?? 0;
    const max = lvl >= gearLevels(u.id), ok = gearReady(u.id, lvl);
    return {
      icon: '🔧', name: `${u.name}  ${'◆'.repeat(lvl)}${'◇'.repeat(gearLevels(u.id) - lvl)}`,
      right: max ? 'MAX' : ok ? 'READY' : 'SHORT',
      rightColor: max || ok ? '#9dffb0' : '#c86a5a',
      detail: [u.text, '', ...(max ? [] : ['The next level takes:', ...gearText(u.id, lvl), '']), 'Upgrades stay with you whatever you build.'],
      verb: max ? null : 'UPGRADE',
      act: () => {
        if (!fitGear(u.id, lvl)) return 'You are short of something.';
        s().boat.upgrades[u.id] = lvl + 1;
        Save.persist();
        Sfx.play('hammer-forge');
        return `${u.name} — level ${lvl + 1}.`;
      },
    };
  });
  const uberRows = (): Row[] => {
    const rows: Row[] = s().boat.ubers.map((id) => {
      const u = getUber(id);
      const on = s().boat.uber === id;
      return {
        icon: '⚓', name: u?.name ?? id, right: on ? 'FITTED' : 'OWNED', rightColor: '#9dffb0',
        detail: [u?.text ?? '', '', 'Only one Uber-upgrade can be fitted at a time.'],
        verb: on ? 'UNFIT' : 'FIT',
        act: () => { s().boat.uber = on ? null : id; Save.persist(); return on ? 'Unfitted.' : `${u?.name} fitted.`; },
      };
    });
    if (!rows.length) rows.push({ icon: '🐉', name: 'No Uber-upgrades yet', right: '', detail: ['Sea beasts of the Far Wastes carry the makings of Uber-upgrades.', 'Sail out, go deep, and bring one down.'], verb: null, dim: true });
    return rows;
  };
  const sailRows = (): Row[] => {
    const has = !shipFaults(s().boat.cells).length;
    const slain = SINS.filter((x) => s().runes[x.id]?.slain).length, awake = SINS.filter((x) => s().runes[x.id]?.lit).length;
    const rows: Row[] = [
      {
        icon: '🗿', name: 'The Seas of Oblivion', right: has ? `${slain}/7 worms` : 'NO SHIP', rightColor: '#c9b0ff',
        detail: ['Open ocean. Steer her yourself, and land at any isle whose waters are open.', '', 'Seven rune stones stand out there. Sail up to one and it shows what potions it wants. Something lives under each.', '', `Awake: ${awake} of 7. Killed: ${slain} of 7.`],
        verb: has ? 'SET SAIL' : null,
        act: () => { setSail('oblivion'); return null; },
      },
      {
        icon: '🌊', name: 'The Far Wastes', right: has ? `best ${s().wastesBest}m` : 'NO SHIP',
        detail: ['Endless sea. Deeper is darker, richer and stranger.', 'Sea beasts surface out there — they drop Uber-upgrade parts.', 'Turn back any time with the coins you have hauled.'],
        verb: has ? 'SET SAIL' : null,
        act: () => { setSail('wastes'); return null; },
      },
    ];
    for (const isle of ISLES) {
      if (isle.id === here) continue;
      const open = routeOpen(isle.id);
      const prev = getIsle(ALL_ISLE_IDS[ALL_ISLE_IDS.indexOf(isle.id) - 1] ?? '');
      rows.push({
        icon: isle.outer ? '⛈️' : '🧭', name: isle.name, right: !open ? 'NO CHART' : has ? (isle.outer ? 'ROUGH SEAS' : 'CROSSING') : 'NO SHIP',
        rightColor: open && has ? (isle.outer ? '#ffb07a' : '#9dd8ff') : '#8a6a4a',
        detail: open
          ? [`Held by ${isle.monarch.name}, ${isle.monarch.title}.`, '',
            ...(isle.outer
              ? ['Beyond the Breakwater: the Outer Sea. A long crossing in black water;', 'the swell throws the boat about and breakers roll in. Thread their gaps.', 'Sink and you wash up back here.']
              : ['A crossing: open sea until landfall. Sink and you wash up back here.']),
            s().waystones.includes(isle.port) ? 'You have landed there before.' : 'You have never set foot there.']
          : [`Held by ${isle.monarch.name}, ${isle.monarch.title}.`, '', `No pilot will chart the way while ${prev ? prev.monarch.name : 'the tyrant here'} still reigns.`],
        verb: open && has ? 'SET SAIL' : null,
        dim: !open,
        act: () => { setSail(isle.id); return null; },
      });
    }
    if (here !== PINNACLE.id) {
      const open = routeOpen(PINNACLE.id);
      const fallen = ISLES.filter((i) => s().monarchs.includes(i.monarch.id)).length;
      rows.push({
        icon: '🗡️', name: PINNACLE.name, right: !open ? 'THE SHROUD' : has ? 'THE LAST CROSSING' : 'NO SHIP',
        rightColor: open && has ? '#c9b0ff' : '#8a6a4a',
        detail: open
          ? ['The black spire in the middle of the sea. The storm that hid it is gone.', '',
            'Sixty councilors sit on its ten benches, and above them the Obsidian King.',
            'The water round it is glass-black and full of the spire’s own shards.',
            s().waystones.includes(PINNACLE.port) ? 'You have landed there before.' : 'Nobody has landed there and come back.']
          : ['The black spire in the middle of the sea, wrapped in a wall of storm: the Shroud.', '',
            `No pilot will go near it while a monarch still reigns. ${fallen} of ${ISLES.length} have fallen.`],
        verb: open && has ? 'SET SAIL' : null,
        dim: !open,
        act: () => { setSail(PINNACLE.id); return null; },
      });
    }
    // The second star: once it is down the Ferryman waits at every dock, and rows you out for nothing.
    if (Save.hasFlag(Save.FLAG_STAR_FELL) || isCheatMode()) {
      const fp = meteorArea();
      const open = Save.hasFlag(Save.FLAG_METEOR_OPEN);
      rows.push({
        icon: '☄️', name: fp.name, right: 'THE FERRYMAN ROWS', rightColor: '#ff9a78',
        detail: [
          'Where the second star came down: a ring of fused glass in open water.', '',
          open ? (s().hard ? 'The star is open. You are inside the Fall — it is the way back out.' : 'The star is open. The Fall waits inside it.')
            : `Something lies in the crater, shut with ${getMeteor().keys} locks. You hold ${s().keys} 🗝️.`,
          'No boat needed. He will not take a coin for it.',
        ],
        verb: 'GO',
        act: () => { setSail(fp.id); return null; },
      });
    }
    const uncharted = ALL_ISLE_IDS.length - ISLES.length;
    if (uncharted > 0) rows.push({
      icon: '🏝️', name: 'The other isles', right: 'UNCHARTED', rightColor: '#8a6a4a',
      detail: [`${uncharted} more isles lie out there, each under its own tyrant.`, 'Their charts are not drawn yet.'],
      verb: null, dim: true,
    });
    return rows;
  };
  p.open('THE DOCKS', [
    { label: 'SAIL', rows: sailRows },
    { label: 'CARGO', rows: () => [...cargoRows(here, undefined, () => setSail('oblivion')), ...trawlRows(here), ...(crewAt() ? crewRows() : []), ...(powerAt() ? powerRows() : [])] },
    { label: 'SHIPYARD', rows: yardRows },
    { label: 'UPGRADES', rows: upRows },
    { label: 'UBER', rows: uberRows },
  ], accent, onClose);
}
