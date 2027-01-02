import Phaser from 'phaser';
import { Music, Sfx } from '../audio';
import * as PlayerData from '../data/PlayerData';
import { giveCrate } from '../potions/PotionSave';
import { FONT_DISPLAY, FONT_UI } from '../ui/Theme';
import { glow, hash, poly } from '../boss/venom/VenomShapes';
import { Cutter } from './CutFx';
import { PI, TAU, abs, clamp, cos, ease, floor, min, sin, type G } from './Field';
import { cherry, cloud, css, light, petalMark, show, sky, still } from './Paint';
import { Rig } from './Rig';
import { endClimb, lead } from './Run';
import { BLOOD, Petals, SEAM, drawBlade, drawSplice, type Hold } from './SpliceArt';
import { freshDuel } from './SpliceFight';

/**
 * How it ends: one piece of the grove left, still falling. He goes down in front of you. The offer to spare him is being
 * written when he cuts it in two and turns the sword round. What is left is the sword.
 */
const LAND = 424, HIM = 560;
export class KiriEndScene extends Phaser.Scene {
  t = 0; x = 300; private g!: G; private top!: G; private bars!: G; private rig!: Rig; private petals!: Petals; private cutter!: Cutter; private clouds: { o: Phaser.GameObjects.Image; v: number }[] = []; private offer: Phaser.GameObjects.Container[] = []; private keys!: Record<string, Phaser.Input.Keyboard.Key>; private base = 1; private taken = -1; private leaving = false; private isle!: Phaser.GameObjects.Image; private blade = true; private hint!: Phaser.GameObjects.Text; private fresh = false; private label: Phaser.GameObjects.Text | null = null;
  constructor() { super({ key: 'KiriEndScene' }); }
  init(): void { this.t = 0; this.x = 300; this.clouds = []; this.offer = []; this.taken = -1; this.leaving = false; this.blade = true; this.label = null; }
  create(): void {
    Music.stop(0.5); this.cameras.main.setBackgroundColor('#f6b08c'); show(this, still(this, 'end-sky', 960, 640, 1, (c) => { sky(c, 960, 640, [[0, 0x41418f], [0.4, 0xc46aa0], [0.72, 0xff9f84], [1, 0xffdfa8]]); light(c, 250, 470, 400, 0xfff0c0, 0.9); c.fillStyle = css(0xfff6dc); c.beginPath(); c.arc(250, 470, 54, 0, TAU); c.fill(); for (let i = 0; i < 50; i++) { c.fillStyle = css(0xffffff, 0.6 * hash(i)); c.fillRect(hash(i * 3) * 960, hash(i * 7) * 200, 2, 2); } }), 0, 0, 1, -20);
    for (let i = 0; i < 9; i++) { const key = still(this, `end-cloud-${i % 3}`, 520, 190, 1, (c) => cloud(c, 260, 110, 470, i * 23, 0xffe6dc, 0xd987a6, 0.9)); this.clouds.push({ o: this.add.image(hash(i * 3) * 960, hash(i * 5) * 760, key).setDepth(-19 + i * 0.1).setScale(0.4 + i * 0.1).setAlpha(0.45 + i * 0.05), v: 26 + i * 12 }); }
    const k = 2; this.isle = show(this, still(this, 'end-isle', 720, 560, k, (c) => {
      const edge = Array.from({ length: 30 }, (_, i) => [20 + (i / 29) * 680, 330 + sin(i * 0.9) * 2] as const); c.fillStyle = css(0x3c1a2e); c.beginPath(); for (const [x, y] of edge) c.lineTo(x, y); for (const [x, y] of [[640, 410], [560, 438], [500, 500], [420, 470], [350, 545], [270, 470], [190, 480], [120, 410], [60, 380]]) c.lineTo(x, y); c.fill(); c.fillStyle = css(0x6a3350); for (const [x, y, w] of [[90, 352, 90], [230, 372, 120], [420, 360, 130], [580, 354, 80], [300, 420, 70], [450, 428, 50]]) { c.beginPath(); c.moveTo(x, y); c.lineTo(x + w, y - 6); c.lineTo(x + w * 0.8, y + 22); c.lineTo(x + w * 0.2, y + 28); c.fill(); }
      cherry(c, 592, 336, 262, 21); cherry(c, 78, 338, 170, 5); const g = c.createLinearGradient(0, 322, 0, 356); g.addColorStop(0, css(0xffc4d8)); g.addColorStop(1, css(0xc05c88)); c.fillStyle = g; c.beginPath(); c.moveTo(14, 334); for (let x = 20; x <= 700; x += 10) c.lineTo(x, 324 + sin(x * 0.05) * 2); c.lineTo(706, 336); for (let x = 700; x >= 20; x -= 10) c.lineTo(x, 350 + hash(x) * 9); c.fill();
      for (let i = 0; i < 900; i++) { const x = 20 + hash(i * 1.3) * 680; petalMark(c, x, 326 + hash(i * 2.7) * 20, 2.4 + hash(i) * 2.6, hash(i * 7) * TAU, css([0xffe6ee, 0xffc2d6, 0xe97ba4, 0xfff6f8][i % 4], 0.9)); }
    }), 130, LAND - 330, k, -5);
    const G0 = (d: number): G => this.add.graphics().setDepth(d); this.g = G0(4); this.top = G0(9); this.bars = G0(30); this.rig = new Rig(this, lead().id, 5); this.petals = new Petals(54); this.cutter = new Cutter(this); this.keys = this.input.keyboard!.addKeys('A,D,LEFT,RIGHT') as Record<string, Phaser.Input.Keyboard.Key>; this.hint = this.add.text(480, 596, 'A / D to walk', { fontFamily: FONT_DISPLAY, fontSize: '14px', color: '#ffffff', stroke: '#5a1c3c', strokeThickness: 5 }).setOrigin(0.5).setDepth(31).setAlpha(0);
    const on = (): void => { if (this.taken >= 0 && this.t - this.taken > 3 && !this.leaving) { this.leaving = true; this.cameras.main.fadeOut(900, 255, 235, 242); this.time.delayedCall(950, () => this.scene.start('TitleScene')); } }; this.input.on('pointerdown', on); for (const q of ['SPACE', 'ENTER', 'E', 'ESC']) this.input.keyboard!.on(`keydown-${q}`, on);
    this.events.once('shutdown', () => { this.rig.destroy(); this.cutter.close(); this.input.removeAllListeners(); for (const q of ['end-sky', 'end-isle', 'end-cloud-0', 'end-cloud-1', 'end-cloud-2']) if (this.textures.exists(q)) this.textures.remove(q); }); this.cameras.main.fadeIn(900, 255, 240, 246);
  }
  ownsTab(): boolean { return true; }

  /** The only choice there is, and it is never finished. */
  private write(dt: number): void {
    const t = this.t, at = (s: number): boolean => t >= s && t - dt < s, full = 'SPARE HIM', x = 480, y = 500; if (at(5)) { Sfx.play('ui-open'); const c = this.add.container(x, y).setDepth(20), b = this.add.graphics(); b.fillStyle(0x1a0814, 0.92); b.fillPoints([[-150, -27], [158, -27], [150, 27], [-158, 27]].map(([p, q]) => new Phaser.Math.Vector2(p, q)), true); b.lineStyle(3, 0xffffff, 1); b.strokePoints([[-150, -27], [158, -27], [150, 27], [-158, 27]].map(([p, q]) => new Phaser.Math.Vector2(p, q)), true, true); this.label = this.add.text(0, 0, '', { fontFamily: FONT_DISPLAY, fontSize: '26px', color: '#ffffff' }).setOrigin(0.5); c.add([b, this.label]); this.offer = [c]; }
    if (this.label && t > 5.35 && t < 6.6) { const n = min(full.length - 1, floor((t - 5.35) / 0.15)); if (n !== this.label.text.length) { this.label.setText(full.slice(0, n)); Sfx.play('ui-type'); } }
    if (at(6.7) && this.offer[0]) { Sfx.play('space-slash'); this.cameras.main.shake(160, 0.006); const half = (s: 1 | -1): Phaser.GameObjects.Container => { const c = this.add.container(x, y).setDepth(20), b = this.add.graphics(), o = s < 0 ? [[-150, -27], [20, -27], [-30, 27], [-158, 27]] : [[20, -27], [158, -27], [150, 27], [-30, 27]], p = o.map(([a, q]) => new Phaser.Math.Vector2(a, q)); b.fillStyle(0x1a0814, 0.92); b.fillPoints(p, true); b.lineStyle(3, 0xffffff, 1); b.strokePoints(p, true, true); const l = this.add.text(s < 0 ? -58 : 58, 0, s < 0 ? 'SPAR' : ' HI', { fontFamily: FONT_DISPLAY, fontSize: '26px', color: '#ffffff' }).setOrigin(0.5); c.add([b, l]); this.tweens.add({ targets: c, x: x + s * 90, y: y + 170, angle: s * 24, alpha: 0, duration: 950, delay: 240, ease: 'Quad.easeIn', onComplete: () => c.destroy() }); return c; }; this.offer[0].destroy(); this.label = null; half(-1); half(1); this.offer = []; }
  }

  update(_t: number, delta: number): void {
    const dt = min(0.05, delta / 1000); if (!this.t) this.base = this.cameras.main.zoom; this.t += dt; const { t } = this, at = (s: number): boolean => t >= s && t - dt < s, still_ = t > 9.1 && t < 10.5; for (const c of this.clouds) { c.o.y -= c.v * (still_ ? 0.1 : 1) * dt; if (c.o.y < -130) { c.o.y = 770; c.o.x = Math.random() * 960; } } this.petals.step(still_ ? 0 : dt, -26, -74);
    const sway = sin(t * 0.8) * 4, L = LAND + sway; this.isle.y = LAND - 330 + sway; this.write(dt);
    // Where he is in it.
    let hold: Hold = 'kneel', k = 0, eyes = 0.35, y = L - 32, a = PI * 0.96, cloak = 0.3, seam = 1; if (t < 1.3) { hold = 'idle'; y = L - 30 - 200 * (1 - ease.in(t / 1.3)); eyes = 0.2; } if (at(1.3)) { Sfx.play('land'); Sfx.play('stone-slam', { volume: 0.5 }); this.cameras.main.shake(260, 0.008); } if (t >= 1.3 && t < 3.9) { hold = 'down'; eyes = 0; } if (at(4.1)) Sfx.play('stab', { rate: 0.5, volume: 0.5 }); if (t >= 3.9) { hold = 'kneel'; eyes = clamp((t - 4) / 0.7, 0, 0.7); } if (t > 6.6 && t < 7.05) { hold = 'swing'; k = clamp((t - 6.6) / 0.3, 0, 1); eyes = 0.8; }
    if (t >= 7.5) { hold = 'plunge'; k = 0; eyes = 0.5 * (1 - clamp((t - 8.1) / 0.6, 0, 1)); } if (at(7.6) || at(8.35) || at(9)) Sfx.play('heartbeat'); if (at(9.3)) { Sfx.play('stab', { rate: 0.7 }); Sfx.play('hush'); } if (t >= 9.3) k = ease.out(clamp((t - 9.3) / 0.1, 0, 1)); const over = clamp((t - 10.6) / 3.4, 0, 1); seam = 1 - over; if (t > 12.6) { hold = 'down'; if (at(12.62)) { Sfx.play('land', { rate: 0.7, volume: 0.6 }); Music.play('grove', { intensity: 0.15 }); } }
    this.cutter.set([], { ink: t > 9.3 && t < 9.95 ? 1 : 0 }); const gone = clamp((t - 14.2) / 2.2, 0, 1), { g, top } = this; g.clear(); top.clear();
    // What he leaves on the petals.
    if (t > 10.3) { const r = ease.out(clamp((t - 10.3) / 4, 0, 1)); g.fillStyle(0x5c0618, 0.9); g.fillEllipse(HIM - 6, L - 3, 130 * r, 17 * r); g.fillStyle(BLOOD, 1); g.fillEllipse(HIM - 10, L - 4, 112 * r, 13 * r); g.fillEllipse(HIM - 62 * r, L - 2, 40 * r, 7 * r); g.fillStyle(0xd2405a, 0.6); g.fillEllipse(HIM - 24, L - 6, 40 * r, 3.4 * r); for (let i = 0; i < 8; i++) { const u = clamp((t - 11 - i * 0.4) / 0.5, 0, 1); if (u) poly(g, HIM - 52 + hash(i) * 92, L - 7 + hash(i * 3) * 7, hash(i * 5) * TAU, [[-5, 0], [0, -4], [5, -1], [5, 1], [0, 4]], 0xffd6e4, u); } }
    const green = Phaser.Display.Color.IntegerToColor(SEAM), dim = Phaser.Display.Color.GetColor(green.red * (0.2 + 0.8 * seam), green.green * (0.15 + 0.85 * seam), green.blue * (0.25 + 0.75 * seam)); if (gone < 1) drawSplice(g, { x: HIM, y, a, t: hold === 'down' ? 0 : t, hold, k, eyes, cloak, seam: dim, alpha: 1 - gone, bare: hold === 'down' || t < 1.3, part: 1 + over * 2 }); if (gone > 0 && gone < 1) for (let i = 0; i < 40; i++) { const u = clamp(gone * 1.6 - hash(i) * 0.6, 0, 1), px = HIM - 34 + hash(i * 3) * 68 - u * 60, py = L - 14 - hash(i * 7) * 46 - u * 150; if (u > 0) poly(top, px, py, i + t * 3, [[-5, 0], [0, -4], [5, -1], [5, 1], [0, 4]], i % 3 ? 0xff9abf : 0xffffff, 1 - u); }
    // The sword: under him, and then standing where he was.
    const bx = HIM - 4, here = t > 12.6 && this.blade; if (here) { const up = ease.out(clamp((t - 15) / 0.8, 0, 1)); if (at(15)) Sfx.play('crystal-chime', { rate: 0.7 }); if (up < 1 && up === 0) drawBlade(g, HIM - 70, L - 8, 0.03, 88, { w: 5.5 }); else { glow(g, bx, L - 52, 64 + sin(t * 3) * 6, SEAM, 0.45 * up); drawBlade(g, bx, L - 80, PI / 2, 92, { w: 6, glow: 0.4 + 0.3 * sin(t * 3) }); } }
    // And you.
    const free = t > 16.2 && this.taken < 0, d = free ? (this.keys.D.isDown || this.keys.RIGHT.isDown ? 1 : 0) - (this.keys.A.isDown || this.keys.LEFT.isDown ? 1 : 0) : 0; if (t > 3 && t < 4.6) this.x = 300 + 110 * ease.io((t - 3) / 1.6); if (d) this.x = clamp(this.x + d * 130 * dt, 180, bx - 34); this.hint.setAlpha(free ? clamp((t - 16.4) * 2, 0, 1) : 0); const hop = d || (t > 3 && t < 4.6) ? abs(sin(t * 11)) * 5 : 0;
    if (free && abs(this.x - bx) < 42) this.take(); g.fillStyle(0x5a1c3c, 0.3); g.fillEllipse(this.x, L - 1, 52, 10); this.rig.place(this.x, L - 30 - hop, this.taken >= 0 ? -PI / 2 : 0, dt); if (at(4.7)) this.rig.play('raise', 0);
    if (this.taken >= 0) { const u = t - this.taken, r = ease.out(clamp(u / 0.7, 0, 1)), q = PI / 2 - PI * r, hx = this.x + 30, hy = L - 62 - r * 22; for (let i = 0; i < 12; i++) poly(top, hx, hy - 40, (i / 12) * TAU + t * 0.3, [[0, 0], [300 * r, -12], [300 * r, 12]], i % 2 ? SEAM : 0xffffff, 0.16 * r); drawBlade(top, hx, hy, q, 104, { w: 6.5, glow: 1 }); }
    this.petals.draw(top, 0.95); const near = ease.io(clamp((t - 0.4) / 2.6, 0, 1)) * (1 - ease.io(clamp((t - 15) / 1.4, 0, 1))), close = ease.io(clamp((t - 7.2) / 1.8, 0, 1)) * (1 - ease.io(clamp((t - 10.6) / 2, 0, 1))), z = 1 + near * 0.45 + close * 0.55; this.cameras.main.setZoom(this.base * z); const sx = near * 8 + close * 50, sy = (near * 0.45 + close * 0.3) * 90; this.cameras.main.setScroll(sx, sy);
    const v = this.bars, bar = near * 46; v.clear(); if (bar > 0.5) { const w = 960 / z, h = 640 / z, x0 = 480 + sx - w / 2 - 20, y0 = 320 + sy - h / 2, b = bar / z; v.fillStyle(0x0a0408, 1); v.fillRect(x0, y0 - 20, w + 40, b + 20); v.fillRect(x0, y0 + h - b, w + 40, b + 30); }
  }
  /** His blade, and with it his element. */
  private take(): void {
    this.taken = this.t; this.blade = false; this.fresh = !PlayerData.isElementUnlocked('quantum'); if (this.fresh) PlayerData.unlockElement('quantum'); else giveCrate('treasure-epic'); endClimb(true); freshDuel(); Sfx.play('unlock'); Sfx.play('holy-chord'); this.cameras.main.flash(500, 230, 255, 238); this.rig.play('raise', -PI / 2);
    const a = this.add.text(480, 120, this.fresh ? 'SPLICE UNLOCKED' : 'SPLICE BEATEN AGAIN', { fontFamily: FONT_DISPLAY, fontSize: '46px', color: '#eafff0', stroke: '#14301e', strokeThickness: 11 }).setOrigin(0.5).setDepth(32).setAlpha(0), b = this.add.text(480, 166, this.fresh ? 'A new element, yours to play in every mode.' : 'You found an Epic Treasure Crate.', { fontFamily: FONT_UI, fontSize: '17px', fontStyle: 'bold', color: '#ffffff', stroke: '#3a1228', strokeThickness: 5 }).setOrigin(0.5).setDepth(32).setAlpha(0), c = this.add.text(480, 606, 'Click to go back to the title', { fontFamily: FONT_UI, fontSize: '15px', fontStyle: 'bold', color: '#ffffff', stroke: '#3a1228', strokeThickness: 5 }).setOrigin(0.5).setDepth(32).setAlpha(0); this.tweens.add({ targets: [a, b], alpha: 1, delay: 600, duration: 500 }); this.tweens.add({ targets: c, alpha: 1, delay: 3000, duration: 400 });
  }
}
