import Phaser from 'phaser';
import { Sfx } from '../audio';
import { drawBottle } from '../potions/PotionArt';
import { bottleColors, bottleName, bottleText, lastsText, MIXABLE, mixOf, parseBottle, TIMED } from '../potions/PotionDefs';
import * as Potions from '../potions/PotionSave';
import { addIconButton, addScrim, C, DEPTH, hex, mix, T } from '../ui';
import { BagHost, bagButton, bagHit, bagText } from '../ui/bag/Bag';
import { sortedBag } from '../ui/bag/InventoryTab';

/** The Lab's other bench, over the Lab: two potions go in, one with both effects comes out. */

const L = 90, TOP = 70, W = 780, H = 500, COLS = 5, CELL = 66, ROWS = 5;
const POUR_MS = 1100, TAU = Math.PI * 2;

export class PotionBenchScene extends Phaser.Scene {
  private parts: Phaser.GameObjects.GameObject[] = [];
  private live!: Phaser.GameObjects.Graphics;
  private pair: string[] = [];
  private made: string | null = null;
  /** How long the pour has been going, or -1. */
  private pouring = -1;
  private scroll = 0;

  constructor() { super({ key: 'PotionBenchScene' }); }

  create(): void {
    this.parts = []; this.pair = []; this.made = null; this.pouring = -1; this.scroll = 0;
    addScrim(this, 0.72, DEPTH.modal - 200);
    this.live = this.add.graphics().setDepth(DEPTH.content + 1);
    this.input.keyboard!.on('keydown-ESC', () => this.close());
    this.input.on('wheel', (_p: unknown, _o: unknown, _dx: number, dy: number) => { this.scroll += Math.sign(dy); this.render(); });
    this.render();
    Sfx.play('ui-open');
  }

  private close(): void {
    if (this.pouring >= 0) return;
    Sfx.play('ui-close');
    this.scene.resume('LabScene');
    this.scene.stop();
  }

  /** Bottles that could go in next. */
  private stock(): string[] {
    const [a] = this.pair;
    return sortedBag().filter((k) => { const b = parseBottle(k)!; return b.parts.length === 1 && [...MIXABLE, ...TIMED].includes(b.parts[0]) && (!a || this.pair.length > 1 || k === a || 'key' in mixOf(a, k)); });
  }

  private render(): void {
    for (const o of this.parts) o.destroy();
    this.parts = [];
    const g = this.add.graphics().setDepth(DEPTH.panel), green = 0x43c463;
    this.parts.push(g);
    const h: BagHost = { scene: this, g, parts: this.parts, box: { x: L, y: TOP, w: W, h: H }, place: 'menu', render: () => this.render() };
    g.fillStyle(0x000000, 0.5); g.fillRoundedRect(L + 5, TOP + 9, W, H, 14);
    g.fillStyle(0x15201c, 1); g.fillRoundedRect(L, TOP, W, H, 14); g.lineStyle(2, mix(green, 0x15201c, 0.25), 1); g.strokeRoundedRect(L, TOP, W, H, 14);
    bagText(h, L + 24, TOP + 28, 'MIX POTIONS', 20, hex(mix(green, 0xffffff, 0.55)), { display: true, oy: 0.5 });
    bagText(h, L + 200, TOP + 30, 'Two of the same size make one with both effects, each at 75% strength.', 12, T.dim, { oy: 0.5 });
    this.parts.push(addIconButton(this, { x: L + W - 28, y: TOP + 28, r: 15, iconArt: 'cross', accent: C.blood, onClick: () => this.close() }));

    const keys = this.stock(), x0 = L + 22, y0 = TOP + 62, rows = Math.ceil(keys.length / COLS);
    this.scroll = Phaser.Math.Clamp(this.scroll, 0, Math.max(0, rows - ROWS));
    if (!keys.length) bagText(h, x0 + COLS * CELL / 2, y0 + 160, this.pair.length ? 'Nothing else you have mixes with it.' : 'You have no potions that mix.\nCommon ones, Burning Potions, Brawler Brews and the timed ones do.', 13, T.dim, { ox: 0.5, oy: 0.5, wrap: COLS * CELL - 30 });
    keys.slice(this.scroll * COLS, (this.scroll + ROWS) * COLS).forEach((k, i) => {
      const x = x0 + (i % COLS) * CELL, y = y0 + Math.floor(i / COLS) * CELL, left = Potions.countOf(k) - (this.made ? 0 : this.pair.filter((p) => p === k).length);
      g.fillStyle(this.pair.includes(k) ? 0x24402f : 0x0e1512, 1); g.fillRoundedRect(x, y, CELL - 6, CELL - 6, 8); g.lineStyle(1, this.pair.includes(k) ? green : 0x2c4038, 1); g.strokeRoundedRect(x, y, CELL - 6, CELL - 6, 8);
      drawBottle(g, k, x + 30, y + 29, 22);
      if (left > 1) bagText(h, x + CELL - 10, y + CELL - 8, `${left}`, 11, T.bright, { display: true, ox: 1, oy: 1 }).setStroke('#0a0f0c', 4);
      bagHit(h, x, y, CELL - 6, CELL - 6, () => this.put(k));
    });
    if (rows > ROWS) { const span = ROWS * CELL - 6, th = span * ROWS / rows; g.fillStyle(0x0e1512, 1); g.fillRoundedRect(x0 + COLS * CELL, y0, 5, span, 2); g.fillStyle(green, 0.9); g.fillRoundedRect(x0 + COLS * CELL, y0 + (span - th) * this.scroll / (rows - ROWS), 5, th, 2); }

    // The stand: two bottles over a bowl. The bottles and what is in the bowl are drawn live.
    const bx = L + 580;
    g.fillStyle(0x0e1512, 1); g.fillRoundedRect(L + 384, TOP + 62, W - 406, H - 84, 10);
    const out = this.made ?? (this.pair.length === 2 ? (mixOf(this.pair[0], this.pair[1]) as { key?: string }).key : undefined);
    this.pair.forEach((k, i) => { if (this.pouring < 0 && !this.made) bagHit(h, bx + (i ? 40 : -120), TOP + 76, 80, 90, () => { this.pair.splice(i, 1); Sfx.play('ui-click'); this.render(); }); });
    if (out) {
      const col = bottleColors(out)[0];
      bagText(h, bx, TOP + 312, `${this.made ? 'MADE:  ' : ''}${bottleName(out)}`, 17, hex(mix(col, 0xffffff, 0.55)), { display: true, ox: 0.5, wrap: 350 });
      bagText(h, bx, TOP + 340, [...bottleText(out).slice(0, 2), lastsText(out)].join('\n'), 12, T.normal, { ox: 0.5, wrap: 350 });
    } else bagText(h, bx, TOP + 330, this.pair.length ? 'Pick the second one.' : 'Pick two potions.', 14, T.dim, { ox: 0.5, oy: 0.5 });
    if (this.pouring < 0) {
      if (this.made) bagButton(h, bx, TOP + H - 52, 220, 'MIX ANOTHER', green, () => { this.made = null; this.pair = []; this.render(); });
      else bagButton(h, bx, TOP + H - 52, 220, 'MIX', green, () => { this.pouring = 0; Sfx.play('potion-drink'); this.render(); }, { disabled: !out });
    }
  }

  private put(k: string): void {
    if (this.pouring >= 0) return;
    if (this.made) { this.made = null; this.pair = []; }
    const at = this.pair.indexOf(k);
    if (at >= 0) this.pair.splice(at, 1);
    else if (this.pair.length === 2) this.pair[1] = 'key' in mixOf(this.pair[0], k) ? k : this.pair[1];
    else this.pair.push(k);
    Sfx.play('ui-hover');
    this.render();
  }

  update(time: number, delta: number): void {
    if (this.pouring >= 0) {
      this.pouring += delta;
      if (this.pouring >= POUR_MS) { this.pouring = -1; this.made = Potions.mix(this.pair[0], this.pair[1]); Sfx.play(this.made ? 'craft-complete' : 'ui-denied'); this.render(); }
    }
    const g = this.live, x = L + 580, y = TOP + 226, k = this.pouring < 0 ? 0 : Math.min(1, this.pouring / POUR_MS), cols = this.pair.flatMap((p) => bottleColors(p));
    g.clear();
    // The bowl, on a burner.
    g.fillStyle(0x3a2a20, 1); g.fillRoundedRect(x - 40, y + 58, 80, 10, 3); g.fillStyle(0x5a6472, 1); g.fillRect(x - 34, y + 44, 5, 16); g.fillRect(x + 29, y + 44, 5, 16);
    if (k > 0) for (let i = 0; i < 5; i++) { const f = 10 + Math.sin(time / 60 + i * 2) * 4; g.fillStyle([0x3a9aff, 0x7ad0ff, 0xffd27a][i % 3], 0.8); g.fillTriangle(x - 20 + i * 9, y + 58, x - 12 + i * 9, y + 58, x - 16 + i * 9, y + 58 - f); }
    g.fillStyle(0xdfeaf6, 0.25); g.slice(x, y, 62, 0, Math.PI, false); g.fillPath();
    const full = this.made ? 0 : k;
    if (full > 0 && cols.length) {
      const c = mix(cols[0], cols[cols.length - 1], 0.5 + 0.5 * Math.sin(time / 130)), a = Math.asin(1 - full * 0.85);
      g.fillStyle(c, 0.95); g.beginPath(); g.arc(x, y, 57, a, Math.PI - a, false); g.closePath(); g.fillPath();
      for (let i = 0; i < 7; i++) { const q = (time / 500 + i * 0.29) % 1; g.fillStyle(0xffffff, 0.6 * (1 - q)); g.fillCircle(x + Math.sin(i * 5) * 34, y + 40 - q * 40, 2.5); }
    }
    g.lineStyle(3, 0xc8d4e4, 0.9); g.beginPath(); g.arc(x, y, 62, 0, Math.PI, false); g.strokePath(); g.lineBetween(x - 68, y, x + 68, y);
    if (this.made) { for (let i = 0; i < 10; i++) { const a = i * TAU / 10 + time / 1600; g.fillStyle(bottleColors(this.made)[i % 2], 0.14); g.slice(x, y - 46, 92, a, a + 0.26, false); g.fillPath(); } drawBottle(g, this.made, x, y - 46 + Math.sin(time / 400) * 3, 46, { t: time }); return; }
    for (let i = 0; i < 2; i++) {
      const bx = x + (i ? 80 : -80), by = TOP + 122, key = this.pair[i];
      if (!key) { g.lineStyle(2, 0x3a5448, 1); g.strokeCircle(bx, by, 34); continue; }
      drawBottle(g, key, bx + (i ? -24 : 24) * k, by + 16 * k, 34, { t: time });
      if (k > 0.05 && k < 0.92) { g.lineStyle(6, bottleColors(key)[0], 0.9); g.lineBetween(bx + (i ? -36 : 36) * 1.1, by + 34, x + (i ? 14 : -14), y + 10); }
    }
  }
}
