import Phaser from 'phaser';
import { Music, Sfx } from '../../audio';
import { drawToken } from '../../isles/trades/TradeArt';
import { addPosterBackdrop, FONT_DISPLAY, FONT_UI, posterText } from '../../ui';
import { getMat } from '../Materials';
import { pay, tokenName } from '../Pay';
import { keep, realLevel, SK, towards } from '../Skills';
import type { DigOver } from './DigKit';
import { MINES } from './Mines';

/** Back at the top: the haul is weighed, multiplied and put away. Paid as the scene opens, so leaving early loses nothing. */
export class HaulScene extends Phaser.Scene {
  private o!: DigOver;
  constructor() { super({ key: 'HaulScene' }); }
  init(d: { dig: DigOver }): void { this.o = d.dig; }

  create(): void {
    const { o } = this, m = MINES[o.site], W = 960, H = 640, got: { t: string; raw: number; n: number }[] = [];
    Music.play('campaign');
    for (const [k, raw] of Object.entries(o.haul)) {
      const good = k.startsWith('good:'), rare = good && (getMat(k.slice(5))?.sell ?? 0) >= 60, kept = o.alive || k.startsWith('crate') || k === 'marks' ? raw : Math.ceil(raw / 2);
      // Hearts and the like are too good to multiply outright, but the odds still lean your way.
      const x = good ? kept * (rare ? 1 + (o.mult - 1) * 0.5 : o.mult) : kept, n = Math.floor(x) + (Math.random() < x % 1 ? 1 : 0);
      if (n > 0) got.push({ t: k, raw, n });
    }
    got.sort((a, b) => +b.t.startsWith('crate') - +a.t.startsWith('crate') || (getMat(b.t.slice(5))?.sell ?? 0) - (getMat(a.t.slice(5))?.sell ?? 0));
    pay(got.flatMap(({ t, n }) => (t.startsWith('crate') ? Array<string>(n).fill(t) : [`${t}:${n}`]))); SK().dig = null; SK().left[`mine:${o.site}`] = Date.now(); keep();

    addPosterBackdrop(this, o.alive ? m.look.rock : 0x5a3038, m.look.glow);
    posterText(this, 44, 62, o.alive ? 'THE HAUL' : 'DRAGGED OUT', { size: 58, ox: 0, stroke: 10 });
    const sub = this.add.text(50, 112, o.alive ? `${m.name.replace(/^the /, 'The ')}, up from floor ${o.floor}` : `${m.name.replace(/^the /, 'The ')}, floor ${o.floor}. Half the haul came up with you.`, { fontFamily: FONT_UI, fontSize: '17px', color: '#ffe9c4', stroke: '#120d12', strokeThickness: 4 }); void sub;
    const g = this.add.graphics().setDepth(2), shown = got.slice(0, 20), cells = shown.map((_, i) => ({ x: 44 + (i % 5) * 178, y: 158 + Math.floor(i / 5) * 76 }));
    const nums = shown.map((s, i) => { const c = cells[i]; this.add.text(c.x + 66, c.y + 44, s.t === 'coins' ? 'Coins' : s.t === 'marks' ? 'Marks' : s.t === 'orbs' ? 'Orbs' : tokenName(s.t.startsWith('crate') ? s.t : `${s.t}:1`).replace(/^1 (× )?/, ''), { fontFamily: FONT_UI, fontSize: '12px', color: '#d8cce0', wordWrap: { width: 98 } }).setOrigin(0, 0.5).setDepth(3); return this.add.text(c.x + 66, c.y + 21, '', { fontFamily: FONT_DISPLAY, fontSize: '24px', color: '#fff', stroke: '#120d12', strokeThickness: 5 }).setOrigin(0, 0.5).setDepth(3); });
    const pct = Math.round((o.mult - 1) * 100), tally = posterText(this, W - 44, 74, pct > 0 ? `+${pct}%` : '', { size: 44, ox: 1, stroke: 9, color: '#ffe08a' }).setAlpha(0);
    this.add.text(W - 44, 112, pct > 0 ? 'level, tools, perks and depth' : '', { fontFamily: FONT_UI, fontSize: '13px', color: '#ffe9c4', stroke: '#120d12', strokeThickness: 4 }).setOrigin(1, 0);
    const lines = [...new Set(o.notes)].slice(-5);
    lines.forEach((s, i) => this.add.text(44, 606 - (lines.length - 1 - i) * 19, s, { fontFamily: FONT_UI, fontSize: '14px', color: '#9dd8ff', stroke: '#120d12', strokeThickness: 4 }).setOrigin(0, 0.5).setDepth(3));
    this.add.text(W - 44, 560, `Mining ${realLevel('mining')}${o.xp ? `   +${o.xp} xp` : ''}`, { fontFamily: FONT_DISPLAY, fontSize: '20px', color: '#fff', stroke: '#120d12', strokeThickness: 5 }).setOrigin(1, 0.5).setDepth(3);
    if (!got.length) this.add.text(W / 2, 320, 'Nothing but dust', { fontFamily: FONT_DISPLAY, fontSize: '28px', color: '#c8bcc8', stroke: '#120d12', strokeThickness: 6 }).setOrigin(0.5);
    let t = 0, last = -1, fused = false, done = false;
    const start = this.time.now, each = Math.min(0.16, 1.5 / Math.max(1, shown.length)), mid = 0.35 + shown.length * each + 0.25;
    const tick = (): void => {
      t = (this.time.now - start) / 1000;
      if (done) t = 99;
      g.clear();
      const k2 = Phaser.Math.Clamp((t - mid) / 0.6, 0, 1);
      if (t > mid && !fused) { fused = true; tally.setAlpha(1).setScale(1.7); this.tweens.add({ targets: tally, scale: 1, duration: 260, ease: 'Back.easeOut' }); Sfx.play(pct > 0 ? 'reward-big' : 'shard-gain'); if (pct > 0) this.cameras.main.shake(140, 0.005); }
      shown.forEach((s, i) => {
        const q = Phaser.Math.Clamp((t - 0.35 - i * each) / 0.18, 0, 1), c = cells[i], y = c.y + (1 - q) * 26, mat = getMat(s.t.slice(5)), col = s.t.startsWith('crate') ? 0xffd24a : mat?.color ?? 0xffd27a;
        if (q > 0 && i > last) { last = i; Sfx.play('shard-gain', { rate: 1 + i * 0.05, volume: 0.6 }); }
        if (q <= 0) return;
        g.fillStyle(0x120d16, 0.84 * q); g.fillRoundedRect(c.x, y, 168, 64, 12); g.fillStyle(col, 0.9 * q); g.fillRoundedRect(c.x, y, 6, 64, 3); g.fillStyle(col, 0.16 * q); g.fillCircle(c.x + 36, y + 32, 25);
        drawToken(g, s.t.startsWith('crate') ? s.t : `${s.t}:1`, c.x + 36, y + 32, 19);
        const a = o.alive ? s.raw : Math.ceil(s.raw / 2), v = String(Math.round(a + (s.n - a) * k2)); if (nums[i].text !== v) nums[i].setText(v);
      });
      const bw = 300 * towards('mining'); g.fillStyle(0x120d16, 0.8); g.fillRoundedRect(W - 348, 580, 304, 15, 6); g.fillStyle(0xe8a04a, 1); g.fillRoundedRect(W - 346, 582, Math.max(4, bw * Phaser.Math.Clamp(t / 1.2, 0, 1)), 11, 4);
    };
    this.events.on('update', tick); this.events.once('shutdown', () => this.events.off('update', tick));
    this.add.text(W - 44, 616, 'SPACE or click', { fontFamily: FONT_UI, fontSize: '13px', color: '#c8bcc8' }).setOrigin(1, 0.5);
    const go = (): void => { if (this.time.now - start < 350) return; if (!done && t < mid + 0.6) { done = true; return; } this.scene.start('IsleWorldScene', { area: o.area, pos: o.pos }); };
    for (const k of ['SPACE', 'E', 'ENTER', 'ESC']) this.input.keyboard?.on(`keydown-${k}`, go);
    this.input.on('pointerdown', go); void H;
  }
}
