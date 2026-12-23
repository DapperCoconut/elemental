import Phaser from 'phaser';
import { FONT_DISPLAY, FONT_MONO, FONT_UI, addButton } from '../ui';
import { Sfx } from '../audio';
import { findElementDef } from '../data/ElementRoster';
import { CHARMS, getCharm } from '../data/charms/CharmDefs';
import { CharmCategory, CharmDef, describeCharm } from '../data/charms/CharmTypes';
import {
  ascend, canAscend, charmLevel, charmState, clearSocket, crestCharms, crestMastered, CrestPlace, formFor, greaterEarned, LEVEL_AT, MAX_LEVEL,
  ownedCount, ownsCharm, setSocket, toggleGreater,
} from '../data/charms/CharmSave';
import { CrestSocket, socketsOf } from '../data/charms/Crests';
import { crestColor, drawCrest } from '../ui/charms/CrestArt';
import { drawRune, drawSocketHole, runeColor } from '../ui/charms/RuneArt';
import { CATEGORY_COLOR, glowing, mix } from '../ui/charms/Strokes';

/**
 * The crest: an element's emblem on a stone table with the charm pouch beside it. Opened over a paused host scene.
 * Drag a charm onto a socket of its own cut, or pick it and click again. Click a set charm to pull it.
 */

export interface CrestSceneData { element: string; place: CrestPlace; host: string }

/** Open the crest screen over `host`, which sleeps until it closes. */
export function openCrest(host: Phaser.Scene, element: string, place: CrestPlace): void {
  if (host.scene.isActive('CrestScene')) return;
  host.scene.launch('CrestScene', { element, place, host: host.scene.key } satisfies CrestSceneData);
  host.scene.bringToTop('CrestScene');
  host.scene.pause();
  // Covered edge to edge: no sense drawing a hundred live portraits under it.
  host.scene.setVisible(false);
}

const CX = 474, CY = 336, K = 1.42, SOCKET_R = 22 * K;
const POUCH = { x: 20, y: 122, cols: 4, rows: 7, cell: 66, r: 24 };
const DETAIL = { x: 700, w: 240 };
const FILTERS: { label: string; cat: CharmCategory | null }[] = [
  { label: 'ALL', cat: null }, { label: 'OFFENSE', cat: 'offense' }, { label: 'DEFENSE', cat: 'defense' }, { label: 'SUPPORT', cat: 'support' },
];
const css = (c: number): string => `#${c.toString(16).padStart(6, '0')}`;

interface Spark { x: number; y: number; vx: number; vy: number; life: number; max: number; color: number; size: number }

export class CrestScene extends Phaser.Scene {
  private element = 'fire';
  private place: CrestPlace = 'campaign';
  private host = '';
  private mastered = false;
  private filter: CharmCategory | null = null;
  private scroll = 0;
  private sel: string | null = null;
  private crestG!: Phaser.GameObjects.Graphics;
  private pouchG!: Phaser.GameObjects.Graphics;
  private topG!: Phaser.GameObjects.Graphics;
  private fxG!: Phaser.GameObjects.Graphics;
  private dyn: Phaser.GameObjects.GameObject[] = [];
  private sparks: Spark[] = [];
  /** Light running the outline after a slam. */
  private run = 0;
  private ignite = 0;
  private full = false;
  /** A charm between the pouch and a socket (or coming out of one). */
  private flying: { charm: CharmDef; x: number; y: number; r: number; heat: number; shadow: number } | null = null;
  private hidden = -1;
  private ring: { x: number; y: number; t: number; color: number } | null = null;
  private busy = false;
  private press: { charm: CharmDef; x: number; y: number; dragging: boolean } | null = null;
  private hover: string | null = null;
  private crestDirty = true;

  constructor() { super({ key: 'CrestScene' }); }

  init(d: CrestSceneData): void {
    this.element = d.element; this.place = d.place; this.host = d.host;
    this.filter = null; this.scroll = 0; this.sel = null; this.dyn = []; this.sparks = [];
    this.run = 0; this.ignite = 0; this.flying = null; this.hidden = -1; this.ring = null; this.busy = false; this.press = null;
    this.crestDirty = true;
  }

  create(): void {
    this.mastered = crestMastered(this.element);
    this.full = this.isFull();
    this.ignite = this.full ? 0.55 : 0;
    this.drawTable();
    this.crestG = this.add.graphics().setDepth(5);
    this.pouchG = this.add.graphics().setDepth(5);
    this.fxG = this.add.graphics().setDepth(30);
    this.topG = this.add.graphics().setDepth(40);

    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => this.onDown(p));
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => this.onMove(p));
    this.input.on('pointerup', (p: Phaser.Input.Pointer) => this.onUp(p));
    this.input.on('wheel', (_p: unknown, _o: unknown, _dx: number, dy: number) => this.scrollBy(dy > 0 ? 1 : -1));
    this.input.keyboard?.on('keydown-ESC', () => this.close());
    this.input.keyboard?.on('keydown-C', () => this.close());

    // Whatever opened this can leave without asking (a match found, a co-op host moving the party).
    const host = this.scene.get(this.host);
    const gone = () => this.scene.stop();
    host?.events.once('shutdown', gone);
    this.events.once('shutdown', () => host?.events.off('shutdown', gone));

    this.sel = this.list()[0]?.id ?? null;
    this.rebuild();
    Sfx.play('ui-open');
    this.run = 0.01;
  }

  private close(): void {
    if (this.busy) return;
    Sfx.play('ui-close');
    if (this.host) { this.scene.setVisible(true, this.host); this.scene.resume(this.host); }
    this.scene.stop();
  }

  // ── What is where ────────────────────────────────────────────────────

  private sockets(): CrestSocket[] { return socketsOf(this.element, this.mastered); }
  private at(s: CrestSocket): { x: number; y: number } { return { x: CX + s.x * K, y: CY + s.y * K }; }
  private isFull(): boolean { return crestCharms(this.element, this.place).every((c) => !!c); }

  /** The pouch: what you can use here first, then what you own but cannot use yet, then what is still out there. */
  private list(): CharmDef[] {
    const rank = (c: CharmDef) => (formFor(c.id, this.place) ? 0 : ownsCharm(c.id) ? 1 : c.source.kind === 'star' ? 3 : 2);
    return CHARMS.filter((c) => !this.filter || c.category === this.filter)
      .map((c, i) => ({ c, i, r: rank(c) })).sort((a, b) => a.r - b.r || a.i - b.i).map((x) => x.c);
  }

  private maxScroll(): number { return Math.max(0, Math.ceil(this.list().length / POUCH.cols) - POUCH.rows); }

  private scrollBy(d: number): void {
    const to = Phaser.Math.Clamp(this.scroll + d, 0, this.maxScroll());
    if (to === this.scroll) return;
    this.scroll = to;
    Sfx.play('ui-scroll');
    this.drawPouch();
  }

  private pouchCell(p: { worldX: number; worldY: number }): CharmDef | null {
    const c = Math.floor((p.worldX - POUCH.x) / POUCH.cell), r = Math.floor((p.worldY - POUCH.y) / POUCH.cell);
    if (c < 0 || c >= POUCH.cols || r < 0 || r >= POUCH.rows) return null;
    return this.list()[(r + this.scroll) * POUCH.cols + c] ?? null;
  }

  private cellPos(id: string): { x: number; y: number } {
    const i = this.list().findIndex((c) => c.id === id) - this.scroll * POUCH.cols;
    if (i < 0 || i >= POUCH.cols * POUCH.rows) return { x: POUCH.x + 132, y: POUCH.y + (i < 0 ? 0 : 400) };
    return { x: POUCH.x + (i % POUCH.cols + 0.5) * POUCH.cell, y: POUCH.y + (Math.floor(i / POUCH.cols) + 0.5) * POUCH.cell };
  }

  private socketAt(x: number, y: number, reach: number): number {
    let best = -1, bd = reach;
    this.sockets().forEach((s, i) => {
      const p = this.at(s), d = Math.hypot(p.x - x, p.y - y);
      if (d < bd) { bd = d; best = i; }
    });
    return best;
  }

  // ── Hands ────────────────────────────────────────────────────────────

  private onDown(p: Phaser.Input.Pointer): void {
    if (this.busy) return;
    const s = this.socketAt(p.worldX, p.worldY, SOCKET_R * 1.1);
    if (s >= 0) {
      const id = crestCharms(this.element, this.place)[s];
      if (id) { this.sel = id; this.pull(s); return; }
      const c = this.sel ? getCharm(this.sel) : undefined;
      if (c && c.category === this.sockets()[s].category && formFor(c.id, this.place)) this.setInto(c, s, this.cellPos(c.id));
      else { Sfx.play('ui-denied'); }
      return;
    }
    const c = this.pouchCell(p);
    if (!c) return;
    const again = this.sel === c.id;
    this.sel = c.id;
    this.press = { charm: c, x: p.worldX, y: p.worldY, dragging: false };
    if (!again) { Sfx.play('ui-hover'); this.rebuild(); }
    else this.press.x = p.worldX;
    this.pressedAgain = again;
  }
  private pressedAgain = false;

  private onMove(p: Phaser.Input.Pointer): void {
    if (this.busy) return;
    const pr = this.press;
    if (!pr) {
      const over = this.pouchCell(p)?.id ?? null;
      if (over !== this.hover) { this.hover = over; this.drawPouch(); }
      return;
    }
    if (!pr.dragging) {
      if (Math.hypot(p.worldX - pr.x, p.worldY - pr.y) < 7 || !formFor(pr.charm.id, this.place)) return;
      pr.dragging = true;
      Sfx.play('charm-lift');
      this.flying = { charm: pr.charm, x: p.worldX, y: p.worldY, r: SOCKET_R * 1.18, heat: 0.15, shadow: 1 };
      this.drawPouch();
    }
    this.flying!.x = p.worldX; this.flying!.y = p.worldY;
    this.crestDirty = true;
  }

  private onUp(p: Phaser.Input.Pointer): void {
    const pr = this.press;
    this.press = null;
    if (!pr || this.busy) return;
    if (!pr.dragging) { if (this.pressedAgain) this.setAuto(pr.charm); return; }
    const s = this.socketAt(p.worldX, p.worldY, SOCKET_R * 1.7);
    if (s >= 0 && this.sockets()[s].category === pr.charm.category) { this.setInto(pr.charm, s, { x: p.worldX, y: p.worldY }); return; }
    if (s >= 0) Sfx.play('ui-denied');
    this.goHome(pr.charm);
  }

  /** Into the first free socket of its cut, or over the last one if they are all taken. */
  private setAuto(c: CharmDef): void {
    if (this.busy) return;
    const now = crestCharms(this.element, this.place);
    if (now.includes(c.id)) { this.pull(now.indexOf(c.id)); return; }
    if (!formFor(c.id, this.place)) { Sfx.play('ui-denied'); return; }
    const fits = this.sockets().map((s, i) => ({ s, i })).filter(({ s }) => s.category === c.category);
    if (!fits.length) { Sfx.play('ui-denied'); return; }
    this.setInto(c, (fits.find(({ i }) => !now[i]) ?? fits[fits.length - 1]).i, this.cellPos(c.id));
  }

  /** The heavy part: up, over, a held breath, and down. */
  private setInto(c: CharmDef, i: number, from: { x: number; y: number }): void {
    if (this.busy) return;
    const now = crestCharms(this.element, this.place);
    if (now[i] === c.id) { this.flying = null; this.rebuild(); return; }
    this.busy = true;
    const to = this.at(this.sockets()[i]);
    const wasDragged = !!this.flying;
    const f = (this.flying = { charm: c, x: from.x, y: from.y, r: this.flying?.r ?? POUCH.r, heat: 0.15, shadow: 1 });
    if (!wasDragged) Sfx.play('charm-lift');
    this.drawPouch();
    const dist = Math.hypot(to.x - from.x, to.y - from.y);
    this.tweens.chain({
      targets: f,
      tweens: [
        { x: to.x, y: to.y - 26, r: SOCKET_R * 1.55, heat: 0.45, duration: 130 + dist * 0.42, ease: 'Cubic.easeOut' },
        { r: SOCKET_R * 1.64, heat: 0.7, duration: 90, ease: 'Sine.easeOut' },
        { x: to.x, y: to.y, r: SOCKET_R * 0.94, heat: 1, shadow: 0, duration: 74, ease: 'Quart.easeIn' },
      ],
      onComplete: () => this.land(c, i, to),
    });
  }

  private land(c: CharmDef, i: number, to: { x: number; y: number }): void {
    setSocket(this.element, this.place, i, c.id);
    const col = glowing(runeColor(c));
    Sfx.play('charm-slam');
    this.ring = { x: to.x, y: to.y, t: 0, color: 0xffffff };
    // The freeze: nothing moves for a moment, white hot, and then it all goes at once.
    this.time.delayedCall(70, () => {
      this.flying = null;
      this.cameras.main.shake(190, 0.0085);
      this.ring = { x: to.x, y: to.y, t: 0.001, color: col };
      for (let k = 0; k < 34; k++) {
        const a = Math.random() * Math.PI * 2, v = 90 + Math.random() * 330;
        this.sparks.push({ x: to.x + Math.cos(a) * SOCKET_R * 0.8, y: to.y + Math.sin(a) * SOCKET_R * 0.8, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60,
          life: 0, max: 0.35 + Math.random() * 0.5, color: k % 3 ? col : 0xfff4d8, size: 1.4 + Math.random() * 2.4 });
      }
      this.settle = { i, t: 1 };
      this.run = 0.01;
      this.busy = false;
      this.rebuild();
      const full = this.isFull();
      if (full && !this.full) {
        this.time.delayedCall(420, () => {
          Sfx.play('crest-ignite');
          this.cameras.main.shake(320, 0.004);
          this.tweens.add({ targets: this, ignite: { from: 1.6, to: 0.55 }, duration: 1300, ease: 'Cubic.easeOut' });
          for (const s of this.sockets()) {
            const q = this.at(s);
            for (let k = 0; k < 9; k++) this.sparks.push({ x: q.x, y: q.y, vx: (Math.random() - 0.5) * 160, vy: -60 - Math.random() * 200, life: 0, max: 0.7 + Math.random() * 0.6, color: crestColor(this.element, this.mastered), size: 1.5 + Math.random() * 2 });
          }
        });
      }
      this.full = full;
    });
  }
  /** The charm just set, still glowing from the blow. */
  private settle: { i: number; t: number } | null = null;

  private pull(i: number): void {
    const id = crestCharms(this.element, this.place)[i];
    const c = id ? getCharm(id) : undefined;
    if (!c || this.busy) return;
    const p = this.at(this.sockets()[i]);
    clearSocket(this.element, this.place, i);
    this.full = false;
    this.tweens.add({ targets: this, ignite: 0, duration: 260 });
    Sfx.play('charm-pull');
    this.cameras.main.shake(70, 0.0025);
    for (let k = 0; k < 10; k++) {
      const a = Math.random() * Math.PI * 2;
      this.sparks.push({ x: p.x, y: p.y, vx: Math.cos(a) * 110, vy: Math.sin(a) * 110, life: 0, max: 0.3 + Math.random() * 0.2, color: 0x8a8494, size: 1.6 });
    }
    this.flying = { charm: c, x: p.x, y: p.y, r: SOCKET_R, heat: 0, shadow: 0 };
    this.busy = true;
    this.rebuild();
    this.tweens.add({ targets: this.flying, y: p.y - 18, r: SOCKET_R * 1.25, shadow: 1, duration: 90, ease: 'Back.easeOut', onComplete: () => { this.busy = false; this.goHome(c); } });
  }

  private goHome(c: CharmDef): void {
    const f = this.flying;
    if (!f) return;
    this.busy = true;
    const to = this.cellPos(c.id);
    this.tweens.add({ targets: f, x: to.x, y: to.y, r: POUCH.r, heat: 0, duration: 190, ease: 'Cubic.easeIn', onComplete: () => { this.flying = null; this.busy = false; this.rebuild(); } });
  }

  // ── Growing one ──────────────────────────────────────────────────────

  private toggleForm(): void {
    if (!this.sel || this.busy || !toggleGreater(this.sel)) return;
    Sfx.play('ui-tab');
    this.rebuild();
  }

  private ascendSel(): void {
    const c = this.sel ? getCharm(this.sel) : undefined;
    if (!c || this.busy || !canAscend(c.id)) return;
    this.busy = true;
    for (const d of this.dyn) d.destroy();
    this.dyn = [];
    const W = this.scale.width, H = this.scale.height, col = glowing(runeColor(c));
    const g = this.add.graphics().setDepth(60);
    const wasGreater = charmState(c.id)!.asc >= 1;
    const st = { t: 0, r: 70, heat: 0, white: 0 };
    let done = false;
    const draw = () => {
      g.clear();
      g.fillStyle(0x040308, Math.min(0.86, st.t * 2.4)); g.fillRect(-20, -20, W + 40, H + 40);
      const n = 12, spin = this.time.now / 1400;
      for (let i = 0; i < n; i++) {
        const a = spin + (i / n) * Math.PI * 2, len = 90 + st.t * 280 + (i % 3) * 40, w = 0.035 + st.t * 0.05;
        g.fillStyle(col, 0.02 + st.t * 0.06);
        for (const k of [1, 0.75, 0.5]) g.fillTriangle(W / 2, H / 2 - 20, W / 2 + Math.cos(a - w) * len * k, H / 2 - 20 + Math.sin(a - w) * len * k, W / 2 + Math.cos(a + w) * len * k, H / 2 - 20 + Math.sin(a + w) * len * k);
      }
      const j = done ? 0 : st.t * 4;
      drawRune(g, c, W / 2 + (Math.random() - 0.5) * j, H / 2 - 20 + (Math.random() - 0.5) * j, st.r, { greater: done || wasGreater, heat: st.heat });
      if (st.white > 0) { g.fillStyle(0xffffff, st.white); g.fillRect(-20, -20, W + 40, H + 40); }
    };
    this.events.on('update', draw);
    this.events.once('shutdown', () => this.events.off('update', draw));
    Sfx.play('charm-ascend');
    this.tweens.add({
      targets: st, t: 1, r: 84, heat: 1, duration: 1200, ease: 'Quad.easeIn',
      onComplete: () => {
        ascend(c.id);
        done = true;
        st.white = 0.9; st.r = 132; st.heat = 1;
        this.cameras.main.shake(420, 0.012);
        for (let k = 0; k < 70; k++) {
          const a = Math.random() * Math.PI * 2, v = 120 + Math.random() * 460;
          this.sparks.push({ x: W / 2, y: H / 2 - 20, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0, max: 0.6 + Math.random() * 0.8, color: k % 2 ? 0xf0bc48 : col, size: 2 + Math.random() * 3 });
        }
        this.fxG.setDepth(70);
        this.tweens.add({ targets: st, white: 0, duration: 380 });
        this.tweens.add({ targets: st, r: 92, heat: 0.35, duration: 520, ease: 'Back.easeOut' });
        const asc = charmState(c.id)!.asc;
        const line = (y: number, s: string, size: number, color: string) => this.add.text(W / 2, y, s, {
          fontFamily: size > 18 ? FONT_DISPLAY : FONT_UI, fontSize: `${size}px`, color, stroke: '#000', strokeThickness: 4, align: 'center',
        }).setOrigin(0.5).setDepth(71);
        const texts = [
          line(H / 2 + 118, asc === 1 ? `GREATER ${c.name.toUpperCase()}` : `${c.name.toUpperCase()} — COMPLETE`, 26, '#ffd98a'),
          line(H / 2 + 150, asc === 1 ? 'Its greater form works in the campaign. Its base form now works in every other mode.' : 'Its greater form now works in every mode.', 16, '#efe6d2'),
          line(H - 40, 'Click to continue', 13, '#9a93a8'),
        ];
        this.time.delayedCall(500, () => this.input.once('pointerdown', () => {
          this.events.off('update', draw);
          g.destroy(); texts.forEach((t) => t.destroy());
          this.fxG.setDepth(30);
          // The click that dismissed this must not also press something under it.
          this.time.delayedCall(30, () => { this.busy = false; });
          this.rebuild();
        }));
      },
    });
  }

  // ── Drawing ──────────────────────────────────────────────────────────

  private drawTable(): void {
    const W = this.scale.width, H = this.scale.height;
    const g = this.add.graphics().setDepth(0);
    const col = crestColor(this.element, this.mastered);
    g.fillStyle(0x0b090f, 1); g.fillRect(-20, -20, W + 40, H + 40);
    // A round slab with rings cut in it, lit from above.
    for (let i = 14; i > 0; i--) { g.fillStyle(mix(0x15121b, col, 0.10), 0.09); g.fillCircle(CX, CY, 60 + i * 20); }
    g.fillStyle(0x14111a, 1); g.fillCircle(CX, CY, 238);
    for (let i = 8; i > 0; i--) { g.fillStyle(mix(0x231e2c, col, 0.08), 0.1); g.fillCircle(CX, CY - 20, i * 27); }
    g.lineStyle(3, 0x2d2638, 1); g.strokeCircle(CX, CY, 238);
    g.lineStyle(1, 0x4a4158, 0.8); g.strokeCircle(CX, CY, 230);
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * Math.PI * 2, r0 = i % 4 ? 223 : 216;
      g.lineStyle(i % 4 ? 1 : 2, 0x4a4158, 0.7);
      g.lineBetween(CX + Math.cos(a) * r0, CY + Math.sin(a) * r0, CX + Math.cos(a) * 229, CY + Math.sin(a) * 229);
    }
    let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 90; i++) { const a = rnd() * 6.28, d = rnd() * 225; g.fillStyle(rnd() > 0.5 ? 0x000000 : 0x5a5068, 0.22); g.fillCircle(CX + Math.cos(a) * d, CY + Math.sin(a) * d, 0.8 + rnd() * 1.6); }
    // Pouch and reading panels.
    const panel = (x: number, y: number, w: number, h: number) => {
      g.fillStyle(0x000000, 0.5); g.fillRoundedRect(x + 4, y + 6, w, h, 10);
      g.fillStyle(0x15121b, 0.97); g.fillRoundedRect(x, y, w, h, 10);
      g.lineStyle(2, 0x352d42, 1); g.strokeRoundedRect(x, y, w, h, 10);
    };
    panel(12, 58, 280, 566);
    panel(DETAIL.x - 14, 58, DETAIL.w + 22, 566);
  }

  private text(x: number, y: number, s: string, size: number, color: string, o: { font?: string; origin?: number; wrap?: number; align?: string } = {}): Phaser.GameObjects.Text {
    const t = this.add.text(x, y, s, {
      fontFamily: o.font ?? FONT_UI, fontSize: `${size}px`, color, align: o.align ?? 'left', lineSpacing: 3,
      ...(o.wrap ? { wordWrap: { width: o.wrap } } : {}),
    }).setOrigin(o.origin ?? 0, 0).setDepth(12);
    this.dyn.push(t);
    return t;
  }

  private button(x: number, y: number, w: number, h: number, label: string, accent: number, fn: () => void, o: { solid?: boolean; size?: number; disabled?: boolean } = {}): void {
    this.dyn.push(addButton(this, {
      x, y, w, h, label, accent, fontSize: o.size ?? 11, variant: o.solid ? 'solid' : 'ghost', cut: 6, depth: 12, disabled: o.disabled,
      onClick: () => { if (!this.busy) fn(); },
    }).container);
  }

  private rebuild(): void {
    for (const d of this.dyn) d.destroy();
    this.dyn = [];
    const W = this.scale.width;
    const el = findElementDef(this.element);
    const col = css(crestColor(this.element, this.mastered));
    this.text(CX, 12, `${(el?.name ?? this.element).toUpperCase()} CREST`, 24, col, { font: FONT_DISPLAY, origin: 0.5 });
    this.text(CX, 42, this.mastered ? 'MASTERED' : '', 11, col, { font: FONT_DISPLAY, origin: 0.5 });
    this.button(W - 62, 30, 96, 30, 'CLOSE', 0x8a8494, () => this.close());

    // Which of the two crests this is.
    const tab = (x: number, place: CrestPlace, label: string) => this.button(x, 74, 128, 26, label, this.place === place ? 0xf0bc48 : 0x5a5068, () => {
      if (this.place === place) return;
      this.place = place;
      this.full = this.isFull(); this.ignite = this.full ? 0.55 : 0; this.run = 0.01; this.settle = null;
      Sfx.play('ui-tab');
      this.rebuild();
    }, { solid: this.place === place, size: 10 });
    tab(CX - 68, 'campaign', 'CAMPAIGN');
    tab(CX + 68, 'other', 'OTHER MODES');
    this.text(CX, 592, this.place === 'campaign' ? 'Worn in the Ten Isles. Any charm you own works here.' : 'Worn everywhere else. Only ascended charms work here.', 12, '#8f879e', { origin: 0.5 });
    this.text(CX, 610, 'Drag or double-click to set. Click a set charm to pull it.', 12, '#6f687c', { origin: 0.5 });

    this.text(26, 66, 'CHARMS', 15, '#e8dcc8', { font: FONT_DISPLAY });
    this.text(278, 68, `${ownedCount()} / ${CHARMS.length}`, 13, '#9a93a8', { font: FONT_MONO, origin: 1 });
    FILTERS.forEach((f, i) => {
      const widths = [44, 70, 70, 70], x = 24 + widths.slice(0, i).reduce((a, b) => a + b + 2, 0) + widths[i] / 2;
      this.button(x, 102, widths[i], 22, f.label, f.cat ? CATEGORY_COLOR[f.cat] : 0xc8c0d8, () => { this.filter = f.cat; this.scroll = 0; Sfx.play('ui-tab'); this.rebuild(); }, { solid: this.filter === f.cat, size: 8 });
    });
    this.scroll = Math.min(this.scroll, this.maxScroll());
    this.drawPouch();
    this.drawDetail();
    this.crestDirty = true;
  }

  private drawPouch(): void {
    const g = this.pouchG;
    g.clear();
    const list = this.list(), set = crestCharms(this.element, this.place);
    for (let k = 0; k < POUCH.cols * POUCH.rows; k++) {
      const c = list[k + this.scroll * POUCH.cols];
      if (!c) break;
      const x = POUCH.x + (k % POUCH.cols + 0.5) * POUCH.cell, y = POUCH.y + (Math.floor(k / POUCH.cols) + 0.5) * POUCH.cell;
      const on = c.id === this.sel;
      g.fillStyle(on ? 0x2e2738 : c.id === this.hover ? 0x221d2b : 0x1a1621, 1); g.fillRoundedRect(x - 30, y - 30, 60, 60, 8);
      if (on) { g.lineStyle(2, 0xf0bc48, 1); g.strokeRoundedRect(x - 30, y - 30, 60, 60, 8); }
      if (set.includes(c.id) || this.flying?.charm.id === c.id) {
        // Its place in the pouch, empty while it is in the crest.
        g.fillStyle(0x0c0a10, 1); g.fillCircle(x, y, POUCH.r * 0.8);
        g.fillStyle(glowing(runeColor(c)), 0.8); g.fillCircle(x, y, 3);
        continue;
      }
      const form = formFor(c.id, this.place), st = charmState(c.id);
      drawRune(g, c, x, y - 2, POUCH.r, { locked: !st, greater: form === 'greater' || (!form && (st?.asc ?? 0) >= 1) });
      if (st && !form) { g.fillStyle(0x1a1621, 0.62); g.fillRoundedRect(x - 29, y - 29, 58, 58, 7); }
      if (st && st.asc < 2) {
        const lv = charmLevel(c.id);
        for (let i = 0; i < MAX_LEVEL; i++) { g.fillStyle(i < lv ? (lv === MAX_LEVEL ? 0xf0bc48 : 0x9fe8ff) : 0x3a3344, 1); g.fillCircle(x - 7 + i * 7, y + 26, 2); }
      }
    }
    const max = this.maxScroll();
    if (max > 0) {
      const top = POUCH.y + 4, h = POUCH.cell * POUCH.rows - 8, th = Math.max(28, h * POUCH.rows / (max + POUCH.rows));
      g.fillStyle(0x0c0a10, 1); g.fillRoundedRect(285, top, 4, h, 2);
      g.fillStyle(0x6a5f80, 1); g.fillRoundedRect(285, top + (h - th) * (this.scroll / max), 4, th, 2);
    }
  }

  private drawDetail(): void {
    const c = this.sel ? getCharm(this.sel) : undefined;
    const g = this.add.graphics().setDepth(11);
    this.dyn.push(g);
    if (!c) return;
    const { x, w } = DETAIL, mid = x + w / 2;
    const st = charmState(c.id), form = formFor(c.id, this.place);
    drawRune(g, c, mid, 122, 46, { locked: !st, greater: (st?.asc ?? 0) >= 1 && !st?.plain });
    const hidden = c.source.kind === 'star' && !st;
    this.text(mid, 178, c.name.toUpperCase(), 17, '#f4ead6', { font: FONT_DISPLAY, origin: 0.5 });
    this.text(mid, 200, `${c.source.kind === 'star' ? 'STAR SIGN · ' : ''}${c.category.toUpperCase()}`, 11, css(CATEGORY_COLOR[c.category]), { font: FONT_DISPLAY, origin: 0.5 });
    let y = 224;
    const block = (title: string, lines: string[], live: boolean) => {
      const t = this.text(x, y, title, 11, live ? '#f0bc48' : '#7a7288', { font: FONT_DISPLAY });
      y += t.height + 2;
      const b = this.text(x, y, lines.join('\n'), 14, live ? '#f4ead6' : '#8f879e', { wrap: w });
      y += b.height + 10;
    };
    block(form === 'base' ? 'BASE FORM — WORKS HERE' : 'BASE FORM', describeCharm(c.base), form === 'base');
    block(form === 'greater' ? 'GREATER FORM — WORKS HERE' : 'GREATER FORM', describeCharm(c.greater), form === 'greater');
    if (!st) {
      const where = c.source.kind === 'court' ? 'Sold in the court of its element, in the Ten Isles.' : c.source.kind === 'fish' ? 'Somewhere in the waters of the Ten Isles.' : 'Not found yet.';
      block('WHERE', [hidden ? 'Written in the stars. Finish a Legend to take one of the twelve.' : where], false);
      return;
    }
    // The track: three pips, an ascension, three pips, an ascension.
    const lv = charmLevel(c.id);
    const ty = Math.max(y + 4, 440);
    this.text(x, ty, st.asc >= 2 ? 'COMPLETE' : `LEVEL ${lv}`, 13, '#f4ead6', { font: FONT_DISPLAY });
    const next = LEVEL_AT[lv as 1 | 2];
    if (st.asc < 2) this.text(x + w, ty + 1, lv < MAX_LEVEL ? `${st.xp} / ${next} points` : 'Ready', 12, lv < MAX_LEVEL ? '#9a93a8' : '#f0bc48', { origin: 1 });
    const from = LEVEL_AT[(lv - 1) as 0 | 1], share = st.asc >= 2 || lv >= MAX_LEVEL ? 1 : (st.xp - from) / (next - from);
    g.fillStyle(0x0c0a10, 1); g.fillRoundedRect(x, ty + 22, w, 8, 4);
    if (share > 0) { g.fillStyle(lv >= MAX_LEVEL ? 0xf0bc48 : 0x9fe8ff, 1); g.fillRoundedRect(x, ty + 22, Math.max(8, w * share), 8, 4); }
    const note = st.asc >= 2 ? (st.plain ? 'Switched to its base form in every mode.' : 'Greater form in every mode.')
      : lv >= MAX_LEVEL ? (st.asc === 0 ? 'Ascend: greater form in the campaign, base form in every other mode.' : 'Ascend: greater form in every mode.')
        : 'Win campaign fights with it set. At level 3 it can ascend.';
    this.text(x, ty + 36, note, 12, '#9a93a8', { wrap: w });
    if (canAscend(c.id)) this.button(mid, 550, w, 34, 'ASCEND', 0xf0bc48, () => this.ascendSel(), { solid: true, size: 14 });
    if (greaterEarned(c.id, this.place)) {
      this.button(mid, canAscend(c.id) ? 514 : 554, w, 28, form === 'greater' ? 'GREATER FORM: ON' : 'GREATER FORM: OFF', form === 'greater' ? 0xf0bc48 : 0x8a8494, () => this.toggleForm(), { size: 12 });
    }
    const on = crestCharms(this.element, this.place).includes(c.id);
    const fits = this.sockets().some((s) => s.category === c.category);
    this.button(mid, 594, w, 32, on ? 'PULL' : !form ? 'ASCEND IT TO USE IT HERE' : fits ? 'SET' : 'NO SOCKET FOR IT', on ? 0x8a8494 : CATEGORY_COLOR[c.category], () => this.setAuto(c), { disabled: !on && (!form || !fits), size: 12 });
  }

  private drawCrestNow(): void {
    const g = this.crestG;
    g.clear();
    drawCrest(g, this.element, CX, CY, K, { mastered: this.mastered, run: this.run, ignite: this.ignite });
    const set = crestCharms(this.element, this.place);
    const held = this.flying && this.press?.dragging ? this.flying.charm.category : null;
    const line = mix(crestColor(this.element, this.mastered), 0x000000, 0.35);
    this.sockets().forEach((s, i) => {
      const p = this.at(s), id = set[i];
      drawSocketHole(g, s.category, p.x, p.y, SOCKET_R, line, held === s.category ? 0.75 + Math.sin(this.time.now / 120) * 0.25 : 0);
      const c = id ? getCharm(id) : undefined;
      if (!c || i === this.hidden) return;
      drawRune(g, c, p.x, p.y, SOCKET_R * 0.94, { greater: formFor(c.id, this.place) === 'greater', shadow: false, heat: Math.max(this.settle?.i === i ? this.settle.t : 0, Math.max(0, this.ignite - 0.55)) });
    });
  }

  update(_t: number, dtMs: number): void {
    const dt = Math.min(0.05, dtMs / 1000);
    const held = !!this.press?.dragging;
    if (this.run > 0) { this.run += dt * 1.55; if (this.run > 1.4) this.run = 0; this.crestDirty = true; }
    if (this.settle) { this.settle.t -= dt * 1.3; if (this.settle.t <= 0) this.settle = null; this.crestDirty = true; }
    if (this.crestDirty || held || this.ignite > 0) { this.drawCrestNow(); this.crestDirty = false; }

    const g = this.fxG;
    g.clear();
    if (this.ring) {
      const r = this.ring;
      if (r.t > 0) r.t += dt * 2.4;
      if (r.t >= 1) this.ring = null;
      else {
        const e = 1 - Math.pow(1 - r.t, 3);
        g.lineStyle(9 * (1 - e) + 1, r.color, 0.8 * (1 - e)); g.strokeCircle(r.x, r.y, SOCKET_R + e * 130);
        g.lineStyle(3 * (1 - e) + 0.5, 0xffffff, 0.7 * (1 - e)); g.strokeCircle(r.x, r.y, SOCKET_R + e * 88);
      }
    }
    for (const s of this.sparks) {
      s.life += dt;
      s.vy += 520 * dt; s.vx *= 1 - 1.6 * dt;
      const px = s.x, py = s.y;
      s.x += s.vx * dt; s.y += s.vy * dt;
      const a = 1 - s.life / s.max;
      if (a > 0) { g.lineStyle(s.size * a + 0.4, s.color, a); g.lineBetween(px, py, s.x, s.y); g.fillStyle(0xffffff, a * 0.7); g.fillCircle(s.x, s.y, s.size * a * 0.5); }
    }
    this.sparks = this.sparks.filter((s) => s.life < s.max);

    const t = this.topG;
    t.clear();
    const f = this.flying;
    if (f) {
      if (f.shadow > 0) { t.fillStyle(0x000000, 0.35 * f.shadow); t.fillEllipse(f.x + 6, f.y + f.r * 0.9 + 22 * f.shadow, f.r * 1.7, f.r * 0.8); }
      drawRune(t, f.charm, f.x, f.y, f.r, { heat: f.heat, greater: formFor(f.charm.id, this.place) === 'greater', shadow: false });
    }
  }
}
