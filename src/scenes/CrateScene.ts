import Phaser from 'phaser';
import { Sfx } from '../audio';
import { findElementDef } from '../data/ElementRoster';
import { CRATES, CRATE_ORDER, openCrate, type Prize } from '../potions/Crates';
import { drawBottle, drawCrate } from '../potions/PotionArt';
import { bottleColors, bottleName } from '../potions/PotionDefs';
import { crates, type CrateId } from '../potions/PotionSave';
import { drawVoidCrystal } from '../ui/SigilPicker';
import { drawIcon, FONT_DISPLAY, FONT_UI, hex, mix, type IconName } from '../ui';

/**
 * Opening a crate. It drops in, rattles harder and harder against its straps, bursts, and throws its prizes out one at a
 * time. The prizes were paid before the first frame, so a click only ever skips the show. `CrateOpener` launches this; it
 * goes through every crate that is waiting, and ESC opens the rest of them together.
 */

const DROP = 420, RATTLE = 1250, BURST = 260, ROW = 9, CX = 480, FLOOR = 430, SIZE = 210;

const CASH: Record<string, { icon: IconName; color: number; one: string; many: string }> = {
  shards: { icon: 'shard', color: 0xffd36a, one: 'Shard', many: 'Shards' }, corrupt: { icon: 'corrupt', color: 0xd85a7a, one: 'Corrupt Shard', many: 'Corrupt Shards' },
  nuclei: { icon: 'nucleus', color: 0x7df9ff, one: 'Nucleus', many: 'Nuclei' }, divine: { icon: 'star', color: 0xc98aff, one: 'Divine Nucleus', many: 'Divine Nuclei' },
  fuel: { icon: 'moon', color: 0xa66ae0, one: 'Nightmare Fuel', many: 'Nightmare Fuel' }, coins: { icon: 'coin', color: 0xffc44d, one: 'Coin', many: 'Coins' }, orbs: { icon: 'portal', color: 0xb07aff, one: 'Orb', many: 'Orbs' },
  voidcrystal: { icon: 'portal', color: 0xb06cff, one: 'Void Crystal', many: 'Void Crystals' },
};
const colorOf = (p: Prize): number => (p.kind === 'potion' ? bottleColors(p.key)[0] ?? 0xffffff : p.kind === 'element' ? findElementDef(p.id)?.color ?? 0xffffff : CASH[p.kind].color);
const wordOf = (p: Prize): string => (p.kind === 'potion' ? `${bottleName(p.key)}${p.n > 1 ? ` ×${p.n}` : ''}` : p.kind === 'element' ? `${findElementDef(p.id)?.name.toUpperCase()}\nnew element` : `${p.n} ${p.n === 1 ? CASH[p.kind].one : CASH[p.kind].many}`);

/** The same things out of several crates, counted together. */
function addUp(all: Prize[]): Prize[] {
  const out = new Map<string, Prize>();
  for (const p of all) {
    const k = p.kind === 'potion' ? p.key : p.kind === 'element' ? p.id : p.kind, was = out.get(k);
    if (was && 'n' in was && 'n' in p) was.n += p.n; else out.set(k, { ...p });
  }
  return [...out.values()];
}

interface Spark { x: number; y: number; vx: number; vy: number; c: number; r: number; life: number; plank: boolean; a: number }

export class CrateScene extends Phaser.Scene {
  private crate: CrateId = 'treasure-common';
  private campaign = false;
  private done: () => void = () => {};
  private prizes: Prize[] = [];
  private g!: Phaser.GameObjects.Graphics;
  private title!: Phaser.GameObjects.Text;
  private hint!: Phaser.GameObjects.Text;
  private words: Phaser.GameObjects.Text[] = [];
  private sparks: Spark[] = [];
  private t = 0;
  private beat = 0;
  private landed = 0;
  private burst = false;
  private rumble = 0;

  constructor() { super({ key: 'CrateScene' }); }

  create(data: { campaign: boolean; done?: () => void }): void {
    this.campaign = data.campaign; this.done = data.done ?? (() => {});
    this.add.rectangle(480, 320, 960, 640, 0x06040c, 0.93).setInteractive();
    this.g = this.add.graphics();
    this.title = this.add.text(CX, 62, '', { fontFamily: FONT_DISPLAY, fontSize: '32px', color: '#ffffff', stroke: '#0a0610', strokeThickness: 6 }).setOrigin(0.5);
    this.hint = this.add.text(CX, 606, '', { fontFamily: FONT_UI, fontSize: '14px', color: '#c8c8e4' }).setOrigin(0.5);
    this.input.on('pointerdown', () => this.press());
    this.input.keyboard!.on('keydown', (e: KeyboardEvent) => { if (['Space', 'Enter', 'KeyE'].includes(e.code)) this.press(); else if (e.code === 'Escape') { if (!this.finished) this.skip(); else if (this.left) this.start(true); else this.close(); } });
    this.start();
  }

  /** Won as Void: something else has been at it. */
  private get dark(): boolean { return this.prizes.some((p) => p.kind === 'voidcrystal'); }
  private get left(): number { return Object.values(crates()).reduce((a, b) => a + b, 0); }
  private get each(): number { return Math.min(340, 2400 / Math.max(1, this.prizes.length)); }

  /** The next crate, or everything that is left at once. */
  private start(all = false): void {
    const next = CRATE_ORDER.filter((c) => crates()[c]), n = all ? this.left : 1;
    if (!next.length) { this.close(); return; }
    this.crate = next[all ? next.length - 1 : 0];
    let got: Prize[] = [];
    if (all) { for (const c of next) while (crates()[c]) got.push(...openCrate(c, this.campaign)!); got = addUp(got); } else got = openCrate(this.crate, this.campaign)!;
    // The best thing in it comes out last.
    const weight = (p: Prize): number => (p.kind === 'element' ? 9 : p.kind === 'divine' ? 8 : p.kind === 'potion' ? 3 + 'lbgx'.indexOf(p.key.slice(-1)) : p.kind === 'voidcrystal' ? 7 : p.kind === 'nuclei' ? 5 : 1);
    this.prizes = got.sort((a, b) => weight(a) - weight(b));
    for (const w of this.words) w.destroy();
    this.words = []; this.sparks = [];
    this.t = 0; this.beat = 0; this.landed = 0; this.burst = false; this.rumble = 0;
    const d = CRATES[this.crate], dark = this.dark;
    this.title.setText(n > 1 ? `${n} CRATES` : `${dark ? 'CORRUPTED ' : ''}${d.name.toUpperCase()}`).setColor(hex(mix(d.color, 0xffffff, 0.45)));
    this.hint.setText('');
    Sfx.play('whoosh');
  }

  private get burstAt(): number { return DROP + RATTLE; }
  private get finished(): boolean { return this.t > this.burstAt + BURST + this.prizes.length * this.each + 200; }
  private skip(): void { this.t = Math.max(this.t, this.burstAt + BURST + this.prizes.length * this.each + 201); this.boom(); }
  private press(): void {
    if (this.t < 180) return;
    if (!this.finished) { this.skip(); return; }
    if (this.left) this.start(); else this.close();
  }
  private close(): void { const done = this.done; this.scene.stop(); done(); }

  private boom(): void {
    if (this.burst) return;
    this.burst = true;
    const d = CRATES[this.crate], rich = d.tier === 'epic' || d.tier === 'legend';
    Sfx.play('explosion-small'); Sfx.play(rich ? 'reward-big' : 'shard-gain');
    this.cameras.main.shake(rich ? 260 : 150, rich ? 0.012 : 0.006);
    const n = { common: 26, rare: 38, epic: 54, legend: 80 }[d.tier];
    for (let i = 0; i < n; i++) {
      const a = -Math.PI * Math.random(), v = 180 + Math.random() * 460, plank = i % 5 === 0;
      this.sparks.push({ x: CX + (Math.random() - 0.5) * 120, y: FLOOR - 110, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120, c: plank ? mix(d.color, 0x140a08, 0.45) : mix(d.color, 0xffffff, Math.random() * 0.7), r: plank ? 9 : 2 + Math.random() * 3, life: 1, plank, a: Math.random() * 6 });
    }
  }

  private slot(i: number): { x: number; y: number; r: number } {
    const n = this.prizes.length;
    if (n <= ROW) return { x: CX + (i - (n - 1) / 2) * Math.min(158, 860 / n), y: 210, r: 40 };
    const rows = Math.ceil(n / ROW), row = Math.floor(i / ROW), inRow = Math.min(ROW, n - row * ROW), h = Math.min(104, 480 / rows);
    return { x: CX + (i % ROW - (inRow - 1) / 2) * 100, y: 140 + row * h, r: Math.min(30, h * 0.36) };
  }

  update(_time: number, delta: number): void {
    const dt = Math.min(delta, 50);
    this.t += dt;
    const { g, t } = this, d = CRATES[this.crate], at = this.burstAt;
    g.clear();
    if (!this.prizes.length) return;

    // The stage: a pool of light on a floor of boards, and rays behind once it is open.
    const open = Phaser.Math.Clamp((t - at) / BURST, 0, 1);
    if (open > 0) for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8 + t / 5200, w = 0.09; g.fillStyle(d.color, 0.075 * open); g.fillTriangle(CX, FLOOR - 120, CX + Math.cos(a - w) * 760, FLOOR - 120 + Math.sin(a - w) * 760, CX + Math.cos(a + w) * 760, FLOOR - 120 + Math.sin(a + w) * 760); }
    g.fillStyle(0x140e1a, 1); g.fillRect(0, FLOOR - 26, 960, 240);
    for (let i = 0; i < 9; i++) { g.lineStyle(1, 0x2a1e34, 1); g.lineBetween(CX + (i - 4) * 90, FLOOR - 26, CX + (i - 4) * 210, 640); }
    for (let i = 5; i > 0; i--) { g.fillStyle(d.color, 0.035); g.fillEllipse(CX, FLOOR + 6, 170 * i * 0.75, 40 * i * 0.75); }

    // The crate: falls, squashes, then fights its straps.
    const fall = Math.min(1, t / DROP), y = FLOOR - (1 - fall * fall) * 520, k = Phaser.Math.Clamp((t - DROP) / RATTLE, 0, 1);
    if (fall >= 1 && this.beat === 0) { this.beat = 1; Sfx.play('stone-slam'); this.cameras.main.shake(110, 0.006); for (let i = 0; i < 12; i++) this.sparks.push({ x: CX + (i - 6) * 18, y: FLOOR, vx: (i - 6) * 34, vy: -40 - Math.random() * 60, c: 0x8a7a6a, r: 5, life: 0.6, plank: false, a: 0 }); }
    if (k > 0 && k < 1 && t > this.rumble) { this.rumble = t + 230 - k * 150; Sfx.play(k > 0.7 ? 'stone-rise' : 'ui-drag'); }
    const shake = k > 0 && open === 0 ? Math.sin(t / (26 - k * 12)) * k * k * 13 : 0, hop = k > 0 && open === 0 ? Math.abs(Math.sin(t / 74)) * k * 10 : 0;
    if (k > 0.35 && open === 0) for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + (i - 2) * 0.42 + Math.sin(t / 90 + i) * 0.05, l = 150 * k; g.fillStyle(mix(d.color, 0xffffff, 0.6), 0.14 * k); g.fillTriangle(CX + shake - 8, y - 118, CX + shake + 8, y - 118, CX + Math.cos(a) * l * 1.5, y - 118 + Math.sin(a) * l); }
    if (t >= at) this.boom();
    const settle = Phaser.Math.Clamp((t - at - BURST) / 300, 0, 1);
    // A haul that fills the screen needs the crate out of its way.
    if (this.prizes.length <= ROW || settle < 1) drawCrate(g, this.crate, CX, y - hop + settle * 60, SIZE * (1 - settle * 0.25), { open: Phaser.Math.Easing.Back.Out(open), shake, t, dark: this.dark });

    // Prizes, thrown up out of it and across to their places.
    this.prizes.forEach((p, i) => {
      const u = Phaser.Math.Clamp((t - at - BURST * 0.5 - i * this.each) / 460, 0, 1);
      if (u <= 0) return;
      const to = this.slot(i), e = Phaser.Math.Easing.Cubic.Out(u), x = CX + (to.x - CX) * e, py = FLOOR - 110 + (to.y - FLOOR + 110) * e - Math.sin(u * Math.PI) * 70 + (u >= 1 ? Math.sin(t / 420 + i) * 4 : 0), c = colorOf(p), r = to.r * (0.35 + 0.65 * e);
      const special = p.kind === 'element' || p.kind === 'divine' || (p.kind === 'potion' && p.key.endsWith(':x'));
      if (special) for (let j = 0; j < 8; j++) { const a = j * Math.PI / 4 - t / 900; g.fillStyle(c, 0.16); g.fillTriangle(x, py, x + Math.cos(a - 0.14) * r * 2.1, py + Math.sin(a - 0.14) * r * 2.1, x + Math.cos(a + 0.14) * r * 2.1, py + Math.sin(a + 0.14) * r * 2.1); }
      for (let j = 3; j > 0; j--) { g.fillStyle(c, 0.09); g.fillCircle(x, py, r * (0.7 + j * 0.22)); }
      if (p.kind === 'potion') drawBottle(g, p.key, x, py, r, { t });
      else { g.fillStyle(0x0c0814, 0.9); g.fillCircle(x, py, r * 0.8); g.lineStyle(3, c, 1); g.strokeCircle(x, py, r * 0.8); if (p.kind === 'element') { g.fillStyle(c, 1); g.fillCircle(x, py, r * 0.55); g.fillStyle(0xffffff, 0.45); g.fillCircle(x - r * 0.18, py - r * 0.2, r * 0.15); } else if (p.kind === 'voidcrystal') drawVoidCrystal(g, x, py, r * 0.55, t / 1000); else drawIcon(g, CASH[p.kind].icon, x, py, r * 0.46, c); }
      if (u >= 1 && i >= this.landed) {
        this.landed = i + 1;
        if (!this.finished) Sfx.play(special ? 'star' : p.kind === 'potion' ? 'crystal-chime' : 'shard-gain');
        this.words.push(this.add.text(to.x, to.y + to.r * 1.35, wordOf(p), { fontFamily: FONT_DISPLAY, fontSize: to.r < 40 ? '10px' : '14px', color: hex(mix(c, 0xffffff, 0.5)), align: 'center', stroke: '#0a0610', strokeThickness: 4, wordWrap: { width: to.r < 40 ? 96 : Math.min(150, 850 / this.prizes.length) } }).setOrigin(0.5, 0));
      }
    });

    const blink = t < at ? 0 : 1 - (t - at) / 260;
    if (blink > 0) { g.fillStyle(0xfff2d8, 0.4 * blink); g.fillRect(0, 0, 960, 640); }
    this.sparks = this.sparks.filter((s) => s.life > 0);
    for (const s of this.sparks) {
      s.x += s.vx * dt / 1000; s.y += s.vy * dt / 1000; s.vy += 900 * dt / 1000; s.life -= dt / 1100; s.a += dt / 90;
      g.fillStyle(s.c, Math.max(0, s.life));
      if (s.plank) { const c = Math.cos(s.a) * s.r, q = Math.sin(s.a) * s.r; g.fillTriangle(s.x - c * 1.6, s.y - q * 1.6, s.x + c * 1.6, s.y + q * 1.6, s.x + q * 0.6, s.y - c * 0.6); } else g.fillCircle(s.x, s.y, s.r * s.life);
    }
    if (this.finished && !this.hint.text) { const left = this.left; this.hint.setText(left ? `Click for the next crate (${left} left)   ·   ESC opens them all` : 'Click to close'); }
  }
}
