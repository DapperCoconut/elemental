import { drawHaul } from './TokenArt';
import { FONT_DISPLAY } from '../../ui';
import { can } from '../Ladders';
import { matCount, towards, level } from '../Skills';
import { clamp, type G, type Sea } from './Parts';

/** What the sailor reads: the hull, what has just come aboard, the job in hand, and the word under the bow. */

interface Line { t: Phaser.GameObjects.Text; at: number }
interface Fly { token: string; x: number; y: number; t: number; a: number; d: number }
export class SeaHud {
  private prompt: Phaser.GameObjects.Text; private info: Phaser.GameObjects.Text; private goal: Phaser.GameObjects.Text; private boss: Phaser.GameObjects.Text;
  private head: Phaser.GameObjects.Text; private sub: Phaser.GameObjects.Text; private keys: Phaser.GameObjects.Text;
  private headUntil = 0;
  private feed: Line[] = [];
  private flying: Fly[] = [];
  private goalNow = false; private bossNow = false;
  /** The last of the xp, glowing on the bar. */
  glow = 0;

  constructor(private s: Sea) {
    const text = (x: number, y: number, size: number, c: string, ox = 0.5, oy = 0.5): Phaser.GameObjects.Text => s.add.text(x, y, '', { fontFamily: FONT_DISPLAY, fontSize: `${size}px`, color: c, stroke: '#000', strokeThickness: size > 20 ? 7 : 4, align: ox ? 'center' : 'left' }).setOrigin(ox, oy).setDepth(113).setScrollFactor(0);
    this.prompt = text(480, 578, 18, '#ffe2b0'); this.info = text(24, 562, 14, '#e8f4ff', 0, 0); this.goal = text(16, 14, 15, '#ffe08a', 0, 0); this.boss = text(480, 21, 13, '#ffd0c0');
    this.head = text(480, 176, 40, '#ffffff'); this.sub = text(480, 214, 16, '#e8f4ff'); this.keys = text(272, 606, 12, '#bcd0e0', 0, 0);
  }
  title(name: string, sub: string, color: number, ms = 2600): void { this.head.setText(name).setColor(`#${color.toString(16).padStart(6, '0')}`); this.sub.setText(sub); this.headUntil = this.s.t + ms / 1000; }
  say(lines: readonly string[], color = '#e8f4ff'): void {
    for (const l of lines) {
      if (!l) continue;
      this.feed.push({ t: this.s.add.text(24, 0, l, { fontFamily: FONT_DISPLAY, fontSize: '14px', color, stroke: '#000', strokeThickness: 4, wordWrap: { width: 380 } }).setScrollFactor(0).setDepth(112), at: this.s.t });
      if (this.feed.length > 7) this.feed.shift()!.t.destroy();
    }
  }
  fly(tokens: readonly string[], x: number, y: number): void { tokens.slice(0, 10).forEach((token, i) => this.flying.push({ token, x, y, t: -i * 0.07, a: i * 2.4 + 0.6, d: 46 + (i % 3) * 16 })); }
  goalText(t: string, c: string): void { this.goalNow = true; if (this.goal.text !== t) this.goal.setText(t); this.goal.setColor(c); }
  bossText(t: string): void { this.bossNow = true; this.boss.setText(t); }

  /** In the world: what is on its way to the ship. */
  over(g: G, dt: number): void {
    const s = this.s;
    for (const f of this.flying) {
      f.t += dt * 1.35;
      if (f.t < 0) continue;
      // Out with a pop, a moment to be seen, then home.
      const out = clamp(f.t / 0.28, 0, 1), home = clamp((f.t - 0.55) / 0.45, 0, 1), e = home * home, px = f.x + Math.cos(f.a) * f.d * out, py = f.y + Math.sin(f.a) * f.d * out * 0.7 - Math.sin(out * Math.PI) * 20, x = px + (s.x - px) * e, y = py + (s.y - py) * e, r = (15 * out + 2) * (1 - e * 0.5);
      g.fillStyle(0xffffff, 0.22 * (1 - e)); g.fillCircle(x, y, r * 1.5); drawHaul(g, f.token, x, y, r);
    }
    this.flying = this.flying.filter((f) => f.t < 1);
  }

  draw(g: G, t: number, label: string): void {
    const s = this.s, S = s.stats;
    this.prompt.setText(label); this.prompt.setY(s.busy ? 420 : 578);
    if (!this.goalNow) this.goal.setText(''); if (!this.bossNow) this.boss.setText('');
    this.goalNow = false; this.bossNow = false;
    const left = this.headUntil - t; this.head.setAlpha(clamp(left * 2, 0, 1)); this.sub.setAlpha(clamp(left * 2, 0, 1));
    let y = 546;
    for (let i = this.feed.length - 1; i >= 0; i--) { const f = this.feed[i], age = t - f.at; y -= f.t.height - 1; f.t.setY(y).setAlpha(clamp((6.5 - age) * 1.5, 0, 1)); if (age > 6.5) { f.t.destroy(); this.feed.splice(i, 1); } }
    g.fillStyle(0x0a1622, 0.88); g.fillRoundedRect(12, 556, 250, 74, 10);
    const pip = Math.min(18, 226 / S.hull);
    for (let i = 0; i < S.hull; i++) { g.fillStyle(i < s.hull ? 0x8ad8a0 : 0x3a2a2a, 1); g.fillRoundedRect(24 + i * pip, 604, pip - Math.min(4, pip * 0.25), 11, 3); }
    this.info.setText(`Hull ${Math.max(0, s.hull)}/${S.hull}    Hold ${s.haul} coins\n${Math.round(Math.abs(s.v))} knots    Seafaring ${level('seafaring')}`);
    this.glow = Math.max(0, this.glow - 0.02); g.fillStyle(0x14222e, 1); g.fillRect(24, 620, 226, 5); g.fillStyle(this.glow > 0 ? 0xffffff : 0x6ac8ff, 1); g.fillRect(24, 620, 226 * towards('seafaring'), 5);
    const p = s.powers.mine, chum = can('gulp-bait') ? `B chum ${matCount('chum')}   ` : '', patch = matCount('patch') ? `H patch ${matCount('patch')}   ` : '';
    this.keys.setText(s.busy ? '' : `SPACE harpoon   ${chum}${patch}M chart`);
    if (!p || p.id === 'phoenix') return;
    // The ship's power: a dial that fills.
    const k = clamp(1 - (s.powers.ready - t) / p.cd, 0, 1), x = 694, yy = 604;
    g.fillStyle(0x0a1622, 0.9); g.fillCircle(x, yy, 24); g.fillStyle(p.color, k >= 1 ? 0.5 + 0.2 * Math.sin(t * 5) : 0.22); g.slice(x, yy, 21, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2 - 0.001); g.fillPath(); g.lineStyle(2, p.color, 1); g.strokeCircle(x, yy, 24); s.qText.setPosition(x, yy).setVisible(true);
  }
}
