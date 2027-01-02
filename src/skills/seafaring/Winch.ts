import { Sfx } from '../../audio';
import { FONT_DISPLAY } from '../../ui';
import { socketCount, tool } from '../Skills';
import { clamp, type G, type Pt, type Sea } from './Parts';
import { drawPiece } from './WreckArt';
import { wreckDef, type WreckKind } from './Haul';

/**
 * The winch. Hold, and the cable takes the strain; let go, and it eases. A piece comes up fastest with the strain in the green. The swell
 * pulls too, and can be seen coming along the bar. Into the red, and the cable goes. The last of a bigger wreck is a hatch: three heaves, each on the mark.
 */

const PULL = [1, 1.15, 1.3, 1.45, 1.6, 1.8, 2];
const GREEN: [number, number] = [0.42, 0.76];
const RED = 0.9;
/** How long a swell is seen coming, and how long it lasts. */
const WARN = 1.1, SURGE = 0.85;

export interface Raised { clean: boolean; hatch: boolean; left: number }

export class Winch {
  private strain = 0;
  /** 1 on the sea bed, 0 at the rail. */
  private deep = 1;
  private clean = true;
  private snaps = 0;
  private slack = 0;
  private surge = -2;
  private heave = { at: 0, mark: 0.6, dir: 1, hits: 0, flash: 0, good: false };
  private done = 0;
  private up: { t: number; from: Pt; n: number; hatch: boolean } | null = null;
  private handsOff = 0;
  private label: Phaser.GameObjects.Text;
  private creak = 0;

  constructor(private s: Sea, private at: Pt, private kind: WreckKind, private pieces: number, private hatch: boolean, private raised: (r: Raised) => void, private end: (why: 'done' | 'left') => void, private rough = 1) {
    this.label = s.add.text(480, 0, '', { fontFamily: FONT_DISPLAY, fontSize: '15px', color: '#ffffff', stroke: '#000', strokeThickness: 4, align: 'center' }).setOrigin(0.5).setScrollFactor(0).setDepth(112);
    this.surge = s.t + 1.6 + Math.random() * 1.5;
    Sfx.play('chain');
  }
  destroy(): void { this.label.destroy(); }

  private get onHatch(): boolean { return this.hatch && this.done === this.pieces - 1; }

  /** `hold`: key or button down. `tap`: pressed this frame. `crew`: somebody else is at the handle. */
  step(dt: number, hold: boolean, tap: boolean, crew: boolean): void {
    const s = this.s, d = wreckDef(this.kind), pull = PULL[Math.min(6, tool('winch'))] * (1 + 0.08 * socketCount('fast', 'winch'));
    this.label.setVisible(true);
    if (this.up) {
      this.up.t += dt * 1.9;
      if (this.up.t < 1) return;
      const hatch = this.up.hatch;
      this.up = null;
      this.done++;
      this.raised({ clean: this.clean, hatch, left: this.pieces - this.done });
      this.deep = 1; this.strain = 0; this.clean = true; this.snaps = 0; this.slack = 0.25;
      if (this.done >= this.pieces) this.end('done');
      return;
    }
    this.handsOff = hold ? 0 : this.handsOff + dt;
    if (this.onHatch) { this.force(dt, tap, crew && this.handsOff > 0.5); return; }
    if (this.slack > 0) { this.slack -= dt; return; }
    if (s.t > this.surge + SURGE) this.surge = s.t + WARN + (1.6 + Math.random() * 2.4) / this.rough;
    const swell = s.t > this.surge ? Math.sin((s.t - this.surge) / SURGE * Math.PI) : 0;
    const mate = crew && this.handsOff > 0.5, coming = this.surge - s.t < 0.4, work = hold || (mate && this.strain < (coming ? 0.36 : 0.64));
    if (work) this.strain += dt * (0.62 + 0.1 * d.weight) / Math.sqrt(pull); else this.strain -= dt * 1.05;
    this.strain = clamp(this.strain + swell * dt * 0.75 * this.rough, 0, 1.02);
    const sweet = this.strain > GREEN[0] && this.strain < GREEN[1];
    if (work) this.deep -= dt * pull * (sweet ? 0.42 : 0.17) * (mate ? 0.7 : 1) / d.weight; else this.deep = Math.min(1, this.deep + dt * 0.03);
    if (this.strain > RED) this.clean = false;
    this.creak -= dt * (work ? 1 + this.strain * 2 : 0);
    if (this.creak < 0) { this.creak = 0.34; Sfx.play(this.strain > 0.78 ? 'chain' : 'gear-turn', { rate: 0.7 + (1 - this.deep) * 0.8, volume: 0.35 + this.strain * 0.3 }); }
    if (this.strain > 0.8) s.cameras.main.shake(60, 0.0014 * (this.strain - 0.7) * 10);
    if (this.strain >= 1) { this.snap(); return; }
    if (this.deep <= 0) this.rise(false);
  }

  private snap(): void {
    const s = this.s;
    this.snaps++; this.clean = false; this.strain = 0; this.slack = 0.8; this.deep = Math.min(1, this.deep + 0.45);
    Sfx.play('snap-back'); s.cameras.main.shake(190, 0.007); s.spray(this.at.x, this.at.y, 16, 0xffffff, 170);
    if (this.snaps < 3) return;
    s.say(['It went to the bottom'], '#ffb0a0');
    this.done++; this.deep = 1; this.snaps = 0; this.clean = true;
    if (this.done >= this.pieces) this.end('done');
  }

  /** It breaks the surface, and swings in over the rail. */
  private rise(hatch: boolean): void {
    const s = this.s;
    this.up = { t: 0, from: { ...this.at }, n: this.done, hatch };
    Sfx.play('geyser'); if (hatch) Sfx.play('explosion-small');
    s.cameras.main.shake(140, 0.004);
    s.spray(this.at.x, this.at.y, hatch ? 46 : 28, 0xdff6ff, 250); s.spray(this.at.x, this.at.y, 12, 0x7ad8f0, 130);
    if (this.clean) Sfx.play('sparkle');
  }

  private force(dt: number, tap: boolean, mate: boolean): void {
    const h = this.heave, half = 0.085, speed = 0.75 + h.hits * 0.28;
    h.flash = Math.max(0, h.flash - dt * 2.4);
    if (this.slack > 0) { this.slack -= dt; return; }
    h.at += h.dir * speed * dt;
    if (h.at > 1 || h.at < 0) { h.at = clamp(h.at, 0, 1); h.dir *= -1; }
    const on = Math.abs(h.at - h.mark) < half;
    if (!tap && !(mate && Math.abs(h.at - h.mark) < 0.03)) return;
    h.flash = 1; h.good = on; this.slack = 0.22;
    if (!on) { this.clean = false; Sfx.play('snap-back', { volume: 0.7 }); this.s.cameras.main.shake(90, 0.004); return; }
    h.hits++; h.mark = 0.18 + Math.random() * 0.64;
    Sfx.play('anvil', { rate: 0.8 + h.hits * 0.18 }); this.s.cameras.main.shake(120, 0.004 + h.hits * 0.001); this.s.spray(this.at.x, this.at.y, 10 + h.hits * 6, 0xffe08a, 150);
    if (h.hits >= 3) this.rise(true);
  }

  over(g: G, t: number): void {
    const s = this.s, rail = s.fromShip({ x: 0, y: s.deck.y0 * 0.3 }), at = this.at, shake = this.strain > 0.76 ? Math.sin(t * 70) * (this.strain - 0.7) * 9 : 0;
    if (this.up) {
      const k = this.up.t, e = 1 - (1 - k) ** 2, x = at.x + (s.x - at.x) * e, y = at.y + (s.y - at.y) * e - Math.sin(k * Math.PI) * 74, r = 19 + Math.sin(k * Math.PI) * 9;
      g.fillStyle(0x000000, 0.2); g.fillEllipse(at.x + (s.x - at.x) * e, at.y + (s.y - at.y) * e + 12, r * 1.7, r * 0.7);
      g.lineStyle(3, 0x2a2018, 1); g.lineBetween(rail.x, rail.y, x, y - r * 0.6);
      drawPiece(g, x, y, r, this.up.n, Math.sin(k * 7) * 0.4, t, this.up.hatch);
      return;
    }
    // The cable, bowing when it is slack and singing when it is not, and a shadow growing under the water.
    const k = 1 - this.deep, sag = (1 - Math.min(1, this.strain * 1.6)) * 26, mx = (rail.x + at.x) / 2 + shake, my = (rail.y + at.y) / 2 + sag, tint = this.strain > RED ? 0xff5a4a : this.strain > GREEN[1] ? 0xffc06a : 0xd8c8a0;
    const bow = (w: number, c: number, a = 1): void => { g.lineStyle(w, c, a); g.beginPath(); g.moveTo(rail.x, rail.y); for (let i = 1; i <= 10; i++) { const u = i / 10, x = (1 - u) ** 2 * rail.x + 2 * u * (1 - u) * mx + u * u * at.x, y = (1 - u) ** 2 * rail.y + 2 * u * (1 - u) * my + u * u * at.y; g.lineTo(x, y); } g.strokePath(); };
    bow(6, 0x1a120a, 0.9); bow(3, tint);
    if (!this.onHatch) {
      const r = 10 + k * 15;
      g.fillStyle(0x04121c, 0.25 + k * 0.4); g.fillEllipse(at.x, at.y + 8, r * 2.6, r * 1.7);
      for (let i = 0; i < 3; i++) { const q = (t * (0.5 + this.strain) + i / 3) % 1; g.lineStyle(2, 0xffffff, 0.5 * (1 - q)); g.strokeEllipse(at.x, at.y + 6, 20 + q * 90, 12 + q * 52); }
      if (k > 0.35) { g.fillStyle(0xbfeaff, 0.2 * k); g.fillCircle(at.x, at.y, r + 6); }
      for (let i = 0; i < 6; i++) { const q = (t * 1.3 + i * 0.17) % 1, b = i * 2.4; g.lineStyle(1.5, 0xffffff, 0.6 * (1 - q)); g.strokeCircle(at.x + Math.cos(b) * r * 1.1, at.y + Math.sin(b) * r * 0.6 - q * 14, 2 + q * 3); }
    } else drawPiece(g, at.x + shake, at.y + 2 + Math.sin(t * 2) * 2, 23, 0, (this.heave.flash > 0 && this.heave.good ? Math.sin(t * 50) * 0.16 : 0) - this.heave.hits * 0.1, t, true);
  }

  hud(g: G, t: number, crew: boolean): void {
    const x = 270, y = 470, w = 420, h = 24;
    if (this.up) { this.label.setVisible(false); return; }
    g.fillStyle(0x0a1622, 0.9); g.fillRoundedRect(x - 16, y - 40, w + 32, 92, 12); g.lineStyle(2, this.strain > RED ? 0xff5a4a : 0x6ac8ff, 0.8); g.strokeRoundedRect(x - 16, y - 40, w + 32, 92, 12);
    for (let i = 0; i < this.pieces; i++) { const last = this.hatch && i === this.pieces - 1, px = x + 10 + i * 24; g.fillStyle(0x000000, 0.6); g.fillCircle(px, y - 22, 9); g.fillStyle(i < this.done ? 0x9dffb0 : i === this.done ? 0xffe08a : 0x3a4a5a, 1); if (last) g.fillRect(px - 6, y - 28, 12, 12); else g.fillCircle(px, y - 22, 6.5); }
    if (this.onHatch) {
      const b = this.heave;
      g.fillStyle(0x14222e, 1); g.fillRoundedRect(x, y, w, h, 7); g.fillStyle(0x6aff9a, 0.8); g.fillRect(x + (b.mark - 0.085) * w, y, 0.17 * w, h); g.fillStyle(0xffffff, 0.9); g.fillRect(x + b.mark * w - 1, y, 2, h);
      g.fillStyle(0xffffff, 1); g.fillRect(x + b.at * w - 3, y - 6, 6, h + 12);
      for (let i = 0; i < 3; i++) { g.fillStyle(i < b.hits ? 0xffc83a : 0x3a4a5a, 1); g.fillCircle(x + w - 50 + i * 20, y - 22, 7); }
      if (b.flash > 0) { g.lineStyle(4, b.good ? 0x6aff9a : 0xff5a4a, b.flash); g.strokeRoundedRect(x - 4, y - 4, w + 8, h + 8, 9); }
      this.label.setPosition(480, y + 38).setText(`The hatch: SPACE or click on the green  ${b.hits}/3${crew ? '   (the crew will have a go)' : ''}`);
      return;
    }
    // The strain bar: loose, good, hard, and the red.
    for (const [a, b, c] of [[0, GREEN[0], 0x2a4a5e], [GREEN[0], GREEN[1], 0x2f8a56], [GREEN[1], RED, 0xa87a2a], [RED, 1, 0xa82a24]] as const) { g.fillStyle(c, 1); g.fillRect(x + a * w, y, (b - a) * w, h); }
    const until = this.surge - t;
    if (until < WARN && until > -SURGE) { const k = until > 0 ? 1 - until / WARN : 1, sx = x + w + 12 - k * (w + 12 - this.strain * w); g.fillStyle(0x9ae8ff, 0.4 + 0.4 * k); for (let i = 0; i < 3; i++) g.fillTriangle(sx + i * 11, y - 1, sx + i * 11 + 12, y - 11 - k * 5, sx + i * 11 + 20, y - 1); }
    const nx = x + Math.min(1, this.strain) * w + (this.strain > 0.8 ? Math.sin(t * 60) * 2 : 0);
    g.fillStyle(0x000000, 0.5); g.fillRect(nx - 5, y - 7, 10, h + 14); g.fillStyle(0xffffff, 1); g.fillRect(nx - 3, y - 5, 6, h + 10);
    g.lineStyle(2, 0x000000, 0.6); g.strokeRect(x, y, w, h);
    // How far up it has come.
    const k = 1 - this.deep; g.fillStyle(0x14222e, 1); g.fillRoundedRect(x + 170, y - 28, 240, 12, 5); g.fillStyle(0x9ae8ff, 1); if (k > 0.02) g.fillRoundedRect(x + 170, y - 28, 240 * k, 12, 5); g.fillStyle(0xffffff, 0.35); g.fillRect(x + 172, y - 26, Math.max(0, 236 * k), 3);
    this.label.setPosition(480, y + 38).setText(this.slack > 0.3 ? 'The cable slipped!' : crew && this.handsOff > 0.5 ? 'The crew have the winch. Hold SPACE to take it' : 'Hold SPACE or the mouse to winch. Ease off before the red. ESC leaves');
  }
}
