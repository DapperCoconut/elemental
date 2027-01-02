import Phaser from 'phaser';
import { Music, Sfx } from '../audio';
import * as PlayerData from '../data/PlayerData';
import { ELEMENT_DATA_MAP } from '../data/ElementRoster';
import { FONT_DISPLAY } from '../ui/Theme';
import { addPosterPanel, type PosterPanel } from '../ui/Poster';
import { hash, line, poly } from '../boss/venom/VenomShapes';
import { PI, TAU, abs, clamp, cos, ease, floor, min, sin, type G } from './Field';
import { blossom, cherry, cloud, css, light, paintGrove, petalMark, show, sky, still } from './Paint';
import { Rig } from './Rig';
import { lead, nextUp, persist, restTeam, run, setLead } from './Run';
import { Petals, SEAM, drawGrave, drawSplice } from './SpliceArt';
import { duel, freshDuel } from './SpliceFight';
import { paintSky } from './Chunks';
import { nameOf } from './Battle';

/**
 * What lies behind the small screen once Splice has cut it: a quiet hill of cherry trees, walked side-on to the top. There
 * he stands with his back turned, takes the ground for his own, and turns round; then one of the five goes in. Everybody
 * who falls to him comes back to this last picture to send the next.
 */
const WIDE = 2800, TALL = 980, TOP = 2150, HIM = 2460;
/** The path: a rise in three steps, then level ground. */
export const groundAt = (x: number): number => { const s = (a: number, b: number): number => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); }; return 850 - 120 * s(350, 800) - 130 * s(1000, 1450) - 140 * s(1620, TOP) + sin(x * 0.012) * 5; };
type Mode = 'walk' | 'open' | 'pick' | 'go' | 'lost';

export class GroveScene extends Phaser.Scene {
  mode: Mode = 'walk'; private t = 0; private at = 0; x = 120; private a = 0; private rig: Rig | null = null; private petals!: Petals; private layers: { o: Phaser.GameObjects.Image; k: number }[] = []; private mid!: G; private near!: G; private over!: G; private ring!: G; private arena!: Phaser.GameObjects.Image; private dark!: Phaser.GameObjects.Image; private keys!: Record<string, Phaser.Input.Keyboard.Key>; private panels: PosterPanel[] = []; private tags: Phaser.GameObjects.GameObject[] = []; private healed = -9; private hint!: Phaser.GameObjects.Text; private from: 'walk' | 'pick' | 'lost' = 'walk'; private lift = 0; private stepAt = 0; private word: Phaser.GameObjects.Text[] = [];
  constructor() { super({ key: 'GroveScene' }); }
  init(data: { mode?: 'walk' | 'pick' | 'lost'; under?: boolean }): void { this.from = data.mode ?? 'walk'; this.mode = this.from; this.t = this.at = 0; this.x = 120; this.a = 0; this.panels = []; this.tags = []; this.layers = []; this.healed = -9; this.rig = null; this.word = []; this.lift = data.under ? 4.4 : 0; }
  create(): void {
    this.cameras.main.setBackgroundColor('#f6b6ce'); this.petals = new Petals(70); this.keys = this.input.keyboard!.addKeys('A,D,LEFT,RIGHT') as Record<string, Phaser.Input.Keyboard.Key>; const G0 = (d: number): G => this.add.graphics().setDepth(d); this.mid = G0(3); this.near = G0(9); this.ring = G0(20); this.over = G0(30);
    if (this.from === 'walk') { freshDuel(); this.paintHill(); nextUp(); this.rig = new Rig(this, lead().id, 5); this.hint = this.add.text(480, 606, 'A / D to walk', { fontFamily: FONT_DISPLAY, fontSize: '15px', color: '#ffffff', stroke: '#7a2a52', strokeThickness: 5 }).setOrigin(0.5).setDepth(31).setAlpha(0); if (!this.lift) Music.play('grove', { intensity: 0.4 }); } else Music.play('grove', { intensity: 0.15 });
    const k = 1.5; this.arena = show(this, still(this, 'grove-arena', 960, 640, k, (c) => { if (duel.phase === 3) paintSky(c); else paintGrove(c, duel.phase > 1); }), 0, 0, k, 18).setVisible(this.from !== 'walk'); this.dark = this.add.image(0, 0, 'grove-arena').setVisible(false);
    this.input.keyboard!.on('keydown-ESC', () => { if (this.mode === 'walk' && this.t > this.lift) this.scene.start('MountainScene', { at: 'shrine' }); });
    this.events.once('shutdown', () => { this.rig?.destroy(); this.input.removeAllListeners(); for (const q of ['grove-arena', 'grove-sky', 'grove-far', 'grove-mid', 'grove-hill', 'grove-front']) if (this.textures.exists(q)) this.textures.remove(q); });
    if (this.from === 'pick') this.choose(); if (this.from === 'lost') this.lose(); this.cameras.main.fadeIn(this.from === 'walk' ? (this.lift ? 1 : 500) : 380, 255, 225, 236);
  }
  ownsTab(): boolean { return true; }
  private set(m: Mode): void { this.mode = m; this.at = this.t; }
  private get age(): number { return this.t - this.at; }

  private paintHill(): void {
    const add = (key: string, w: number, h: number, q: number, y: number, move: number, depth: number, draw: (c: CanvasRenderingContext2D) => void): Phaser.GameObjects.Image => { const o = show(this, still(this, key, w, h, q, draw), 0, y, q, depth).setScrollFactor(move, move); this.layers.push({ o, k: move }); return o; };
    add('grove-sky', 960, 640, 1, 0, 0, -20, (c) => { sky(c, 960, 640, [[0, 0x8fb8ea], [0.4, 0xf3c2d8], [0.72, 0xffe2d2], [1, 0xfff4de]]); light(c, 700, 250, 330, 0xffffff, 0.85); c.fillStyle = css(0xfffaf0); c.beginPath(); c.arc(700, 250, 62, 0, TAU); c.fill(); for (let i = 0; i < 7; i++) cloud(c, hash(i * 3) * 1000, 80 + hash(i * 5) * 210, 180 + hash(i) * 170, i * 11, 0xfff6fa, 0xf0c0d8, 0.7); });
    add('grove-far', 1700, 700, 1, 60, 0.22, -18, (c) => { for (const [b, amp, col, s] of [[330, 190, 0xb9a6d6, 2], [420, 150, 0xd7a6cc, 8], [500, 90, 0xeab4cc, 15]] as const) { c.fillStyle = css(col); c.beginPath(); c.moveTo(0, 700); for (let x = 0; x <= 1700; x += 10) { const u = x / 210 + s, i = floor(u), k = u - i, e = k * k * (3 - 2 * k), y = b - amp * (hash(i) * (1 - e) + hash(i + 1) * e) - hash(x) * 4; c.lineTo(x, y); } c.lineTo(1700, 700); c.fill(); } const m = c.createLinearGradient(0, 330, 0, 640); m.addColorStop(0, css(0xffeef2, 0)); m.addColorStop(1, css(0xffeef2, 0.9)); c.fillStyle = m; c.fillRect(0, 330, 1700, 370); });
    add('grove-mid', 2100, 820, 1, 90, 0.5, -16, (c) => { for (let x = 0; x < 2100; x += 74) { const s = 190 + hash(x) * 130, y = 640 - (x / 2100) * 190 + hash(x * 3) * 26; c.globalAlpha = 0.85; cherry(c, x, y, s, x * 0.37 + 3); } c.globalAlpha = 1; c.fillStyle = css(0xe9a5c0); c.beginPath(); c.moveTo(0, 820); for (let x = 0; x <= 2100; x += 20) c.lineTo(x, 634 - (x / 2100) * 190 + sin(x * 0.02) * 8); c.lineTo(2100, 820); c.fill(); c.globalCompositeOperation = 'source-atop'; c.fillStyle = css(0xffe0ea, 0.42); c.fillRect(0, 0, 2100, 820); c.globalCompositeOperation = 'source-over'; });
    add('grove-hill', WIDE, TALL, 1.4, 0, 1, -10, (c) => {
      for (const [x, s, n] of [[40, 330, 3], [250, 260, 9], [520, 350, 14], [1000, 300, 31], [1290, 370, 37], [1560, 290, 43], [1800, 360, 58], [2050, 280, 61]]) cherry(c, x, groundAt(x) + 10, s, n);
      // The oldest of them, over the place where he waits.
      cherry(c, 2570, groundAt(2570) + 16, 640, 77); for (let i = 0; i < 7; i++) blossom(c, 2330 + i * 76, groundAt(2570) - 430 - sin((i / 6) * PI) * 90, 110, 70, i * 19, 0.9);
      const top = new Path2D(); top.moveTo(0, TALL); for (let x = 0; x <= WIDE; x += 12) top.lineTo(x, groundAt(x)); top.lineTo(WIDE, TALL); top.closePath(); const g = c.createLinearGradient(0, 450, 0, TALL); g.addColorStop(0, css(0xf0a0bc)); g.addColorStop(1, css(0x8f4a72)); c.fillStyle = g; c.fill(top); c.save(); c.clip(top);
      for (let x = 0; x < WIDE; x += 3) { const y = groundAt(x); c.strokeStyle = css(hash(x) > 0.5 ? 0xffd0de : 0xd9789f, 0.9); c.lineWidth = 2; c.beginPath(); c.moveTo(x, y + 14); c.lineTo(x + (hash(x * 3) - 0.5) * 6, y - 2 + hash(x * 5) * 6); c.stroke(); } for (let i = 0; i < 5200; i++) { const x = hash(i * 1.3) * WIDE, y = groundAt(x) + 6 + hash(i * 2.7) ** 1.6 * 300; petalMark(c, x, y, 2.6 + hash(i) * 3, hash(i * 7) * TAU, css([0xffe6ee, 0xffc2d6, 0xe97ba4, 0xfff6f8][i % 4], 0.8)); }
      c.strokeStyle = css(0xfff0e2, 0.9); c.lineWidth = 15; c.beginPath(); for (let x = 0; x <= WIDE; x += 12) c.lineTo(x, groundAt(x) + 32); c.stroke(); c.restore();
      for (let x = 60; x < TOP + 200; x += 46) { const y = groundAt(x) + 33; c.fillStyle = css(0xb9a0ae); c.beginPath(); c.ellipse(x, y + 2, 17, 6, 0, 0, TAU); c.fill(); c.fillStyle = css(0xf2e6ec); c.beginPath(); c.ellipse(x, y, 16, 5, 0, 0, TAU); c.fill(); }
      const gate = (x: number): void => { const y = groundAt(x) + 22, P = (a: number, b: number, w: number, h: number, col: number): void => { c.fillStyle = css(col); c.fillRect(x + a, y + b, w, h); }; for (const s of [-1, 1]) { P(s * 74 - 9, -190, 18, 190, 0xa32436); P(s * 74 - 9, -190, 7, 190, 0xe2483f); P(s * 74 - 12, -12, 24, 12, 0x3a2236); } P(-92, -150, 184, 13, 0xa32436); P(-92, -150, 184, 5, 0xe2483f); c.fillStyle = css(0x3a2236); c.beginPath(); c.moveTo(x - 124, y - 212); c.quadraticCurveTo(x, y - 190, x + 124, y - 212); c.lineTo(x + 116, y - 194); c.quadraticCurveTo(x, y - 174, x - 116, y - 194); c.fill(); c.fillStyle = css(0xc7333a); c.beginPath(); c.moveTo(x - 114, y - 196); c.quadraticCurveTo(x, y - 176, x + 114, y - 196); c.lineTo(x + 108, y - 180); c.quadraticCurveTo(x, y - 162, x - 108, y - 180); c.fill(); P(-11, -174, 22, 26, 0x3a2236); P(-8, -171, 16, 20, 0xf3c34a); }; gate(900);
      for (const x of [640, 1180, 1500, 2120]) { const y = groundAt(x) + 18; for (const [w, h, b, col] of [[30, 8, 8, 0x77687c], [12, 34, 42, 0x94869a], [30, 7, 49, 0x77687c], [22, 20, 69, 0xffe2a0], [38, 9, 78, 0x77687c], [18, 7, 85, 0x94869a]] as const) { c.fillStyle = css(col); c.fillRect(x - w / 2, y - b, w, h); } light(c, x, y - 58, 46, 0xffdf90, 0.5); }
    });
    add('grove-front', 2400, 300, 0.7, -30, 1.25, 12, (c) => { for (let x = 0; x < 2400; x += 420) { c.strokeStyle = css(0x3a1c2c); c.lineWidth = 15; c.beginPath(); c.moveTo(x - 60, -10); c.quadraticCurveTo(x + 120, 30 + hash(x) * 40, x + 250, 74 + hash(x * 3) * 40); c.stroke(); for (let i = 0; i < 4; i++) blossom(c, x + 20 + i * 72, 26 + i * 18, 62, 36, x + i * 9, 0.6, [0xb45a88, 0xdb86ac, 0xf3aac6, 0xffcfdf]); } });
  }

  // ── Walking up ───────────────────────────────────────────────────────

  private walk(dt: number): void {
    const k = this.keys, free = this.t > this.lift, d = free ? (k.D.isDown || k.RIGHT.isDown ? 1 : 0) - (k.A.isDown || k.LEFT.isDown ? 1 : 0) : 0; if (d) { this.a = d > 0 ? 0 : PI; this.x = clamp(this.x + d * 185 * dt, 60, HIM - 250); this.stepAt += dt; if (this.stepAt > 0.34) { this.stepAt = 0; Sfx.play('footstep', { volume: 0.35 }); } }
    this.hint.setAlpha(clamp((this.t - this.lift - 0.8) * 2, 0, 1) * (1 - clamp((this.x - 260) / 160, 0, 1)));
    if (this.healed < 0 && abs(this.x - 900) < 34) { this.healed = this.t; restTeam(); Sfx.play('holy-chord'); Sfx.play('heal'); } if (this.x >= HIM - 255) { this.set('open'); Music.stop(1.6); this.hint.setAlpha(0); }
  }
  private hill(dt: number): void {
    const cam = this.cameras.main, y = groundAt(this.x), push = this.mode === 'open' ? ease.io(clamp(this.age / 2.2, 0, 1)) : 0, tx = clamp(this.x - 400 + push * 130, 0, WIDE - 960), ty = clamp(y - 430 + push * 20, 0, TALL - 640); cam.scrollX += (tx - cam.scrollX) * min(1, this.t < 0.1 ? 1 : dt * 4); cam.scrollY += (ty - cam.scrollY) * min(1, this.t < 0.1 ? 1 : dt * 4); cam.setZoom(cam.zoom);
    const g = this.mid; g.clear(); const moving = this.keys.D.isDown || this.keys.A.isDown || this.keys.LEFT.isDown || this.keys.RIGHT.isDown, hop = this.mode === 'walk' && moving && this.t > this.lift ? abs(sin(this.t * 11)) * 5 : sin(this.t * 2) * 2; g.fillStyle(0x6a2448, 0.3); g.fillEllipse(this.x, y + 32, 56, 13); this.rig?.place(this.x, y - 2 - hop, this.a, dt);
    drawSplice(g, { x: HIM, y: groundAt(HIM) - 6, a: 0, t: this.t, hold: 'back', k: 0, cloak: this.mode === 'open' && this.age > 1 ? 0.15 : 1, size: 1.1 });
    if (this.healed >= 0 && this.t - this.healed < 1.6) { const k = (this.t - this.healed) / 1.6; for (let i = 0; i < 16; i++) { const q = (i / 16) * TAU + k * 3, r = 20 + k * 46; g.fillStyle(i % 2 ? 0xffffff : 0xffe28a, 1 - k); g.fillCircle(this.x + cos(q) * r, y - 10 - k * 60 + sin(q) * r * 0.5, 4 * (1 - k) + 1); } }
  }

  // ── He takes the ground, and turns round ─────────────────────────────

  private opening(dt: number): void {
    const t = this.age, o = this.ring, at = (s: number): boolean => t >= s && t - dt < s; o.clear(); const cam = this.cameras.main; if (at(1.9)) { Sfx.play('blink', { rate: 0.5 }); Sfx.play('judgement'); }
    const k = ease.io(clamp((t - 2) / 1.5, 0, 1)), sx = HIM - cam.scrollX, sy = groundAt(HIM) - cam.scrollY; if (t > 2 && t < 3.6) { const r = k * 1080; if (!this.arena.visible) { this.arena.setVisible(true).setScrollFactor(0); this.ring.setScrollFactor(0); this.cover = this.make.graphics({}, false); this.cover.setScrollFactor(0); this.arena.setMask(this.cover.createGeometryMask()); } this.cover!.clear(); this.cover!.fillStyle(0xffffff); this.cover!.fillCircle(sx, sy, r); o.lineStyle(16, 0x14080f, 0.8); o.strokeCircle(sx, sy, r); o.lineStyle(7, SEAM, 1); o.strokeCircle(sx, sy, r); o.lineStyle(2, 0xffffff, 1); o.strokeCircle(sx, sy, r + 7); for (let i = 0; i < 22; i++) { const q = (i / 22) * TAU + t, u = r + 12; poly(o, sx + cos(q) * u, sy + sin(q) * u, q + PI / 2, [[-30, 0], [0, -5], [30, 0], [0, 5]], i % 2 ? SEAM : 0xffffff); } }
    if (t >= 3.6) { if (this.cover) { this.arena.clearMask(true); this.cover = null; cam.setScroll(0, 0); this.rig?.place(-900, -900, 0, 0, 0); this.mid.clear(); for (const l of this.layers) l.o.setVisible(false); } this.stage(o, t - 3.6, dt); }
    const bar = ease.io(clamp(t / 0.9, 0, 1)) * 62 * (1 - clamp((t - 9.2) / 0.5, 0, 1)), v = this.over; v.clear(); v.setScrollFactor(0); v.fillStyle(0x0a0408, 1); v.fillRect(-10, -10, 980, bar + 10); v.fillRect(-10, 640 - bar, 980, bar + 10); if (t > 9.7) this.choose();
  }
  private cover: G | null = null;
  /** From above: stones come up round him, one after another; then his head comes round, and his eyes open. */
  private stage(g: G, t: number, dt: number): void {
    const at = (s: number): boolean => t >= s && t - dt < s, cam = this.cameras.main, z = 1 + 0.9 * ease.io(clamp((t - 1.7) / 1.4, 0, 1)) - 0.9 * ease.io(clamp((t - 4.9) / 0.7, 0, 1)); g.setScrollFactor(1); this.arena.setScrollFactor(1); cam.setScroll(0, 0); this.zoom(z);
    for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + 0.4, r = 200 + hash(i * 3) * 120, s = 0.15 + i * 0.15; if (at(s)) { Sfx.play('stone-rise', { rate: 1.1 + i * 0.05, volume: 0.5 }); cam.shake(60, 0.002); } if (t > s) drawGrave(g, 480 + cos(a) * r * 1.25, 310 + sin(a) * r * 0.8, i * 7, Object.values(ELEMENT_DATA_MAP)[(i * 13) % 90]?.color ?? 0xffffff, this.t, { rise: ease.out(clamp((t - s) / 0.35, 0, 1)) }); }
    const turned = t > 3.1, look = clamp((t - 3.35) / 0.5, 0, 1); if (at(3.1)) Sfx.play('whoosh', { rate: 0.6 }); if (at(3.5)) { Sfx.play('crystal-chime', { rate: 0.5 }); Sfx.play('heartbeat'); } drawSplice(g, { x: 480, y: 300, a: PI / 2, t: this.t, hold: !turned ? 'back' : t > 4.9 ? 'swing' : 'idle', k: clamp((t - 4.9) / 0.4, 0, 1), eyes: turned ? look : 0, cloak: turned ? 1.2 : 0.2 }); if (at(4.9)) { Sfx.play('space-slash'); cam.shake(240, 0.01); Music.play('splice', { intensity: 0.3 }); this.nameCard(); }
  }
  private zoom(z: number): void { const c = this.cameras.main, b = this.base; c.setZoom(b * z); c.setScroll(0, -20 * (z - 1)); }
  private base = 1;
  private nameCard(): void { for (const s of [0, 1]) { const w = this.add.text(480, 470, 'SPLICE', { fontFamily: FONT_DISPLAY, fontSize: '112px', color: '#fff4f8', stroke: '#1a0814', strokeThickness: 16 }).setOrigin(0.5).setDepth(28); w.setCrop(0, s ? w.height * 0.5 : 0, w.width, w.height * 0.5); w.x += s ? -70 : 70; this.word.push(w); this.tweens.add({ targets: w, x: 480 + (s ? 9 : -9), duration: 260, ease: 'Cubic.easeOut' }); this.tweens.add({ targets: w, x: s ? -500 : 1460, alpha: 0, delay: 1150, duration: 260, ease: 'Cubic.easeIn', onComplete: () => w.destroy() }); } }

  // ── Who goes in ──────────────────────────────────────────────────────

  private choose(): void {
    this.set('pick'); this.zoom(1); for (const l of this.layers) l.o.setVisible(false); this.rig?.place(-900, -900, 0, 0, 0); this.arena.setVisible(true); const r = run(), W = 176; Sfx.play('ui-open');
    const head = this.add.text(480, 338, 'WHO GOES IN?', { fontFamily: FONT_DISPLAY, fontSize: '30px', color: '#ffffff', stroke: '#1a0814', strokeThickness: 8 }).setOrigin(0.5).setDepth(32); this.tags.push(head);
    r.team.forEach((m, i) => { const el = ELEMENT_DATA_MAP[m.id], x = 480 + (i - 2) * W, y = 486, out = m.hp <= 0; this.panels.push(addPosterPanel(this, { x, y, w: W - 12, h: 236, color: el?.color ?? 0xffffff, muted: out, label: nameOf(m.id).toUpperCase(), size: 21, sub: out ? 'Fallen' : `${Math.round(m.hp * 100)}% health`, from: 'bottom', delay: i * 60, depth: 32, fighters: [{ id: m.id, scale: 1.5, dy: -18, mastered: PlayerData.isMasteryEnabled?.(m.id) ?? false }], ...(out ? {} : { onClick: () => this.enter(m.id) }) })); if (out) { const c = this.add.graphics().setDepth(40); poly(c, x - 84, y + 70, -0.95, [[0, 0], [115, -7], [235, 0], [115, 7]], 0x14080f); poly(c, x - 84, y + 70, -0.95, [[6, 0], [115, -3.5], [229, 0], [115, 3.5]], 0xff5f98); this.tags.push(c); } });
    ['ONE', 'TWO', 'THREE', 'FOUR', 'FIVE'].forEach((k, i) => this.input.keyboard!.on(`keydown-${k}`, () => { const m = r.team[i]; if (m?.hp > 0) this.enter(m.id); }));
  }
  private enter(id: string): void { if (this.mode !== 'pick') return; this.set('go'); setLead(id); persist(); Sfx.play('ui-click'); Sfx.play('blink'); this.cameras.main.fadeOut(320, 20, 8, 15); this.time.delayedCall(340, () => this.scene.start('ArenaScene', { elementId: id, enemyElementId: 'fire', difficulty: 1, playerFocus: PlayerData.getEquippedFocus(id), secret: { id: 'splice', area: '', pos: { x: 0, y: 0 } } })); }
  private lose(): void { const w = this.add.text(480, 480, 'ALL FIVE HAVE FALLEN', { fontFamily: FONT_DISPLAY, fontSize: '40px', color: '#ffffff', stroke: '#1a0814', strokeThickness: 10 }).setOrigin(0.5).setDepth(32).setAlpha(0); this.tweens.add({ targets: w, alpha: 1, delay: 700, duration: 700 }); this.time.delayedCall(3600, () => this.cameras.main.fadeOut(700, 20, 8, 15)); this.time.delayedCall(4350, () => { freshDuel(); restTeam(); run().lead = 0; persist(); this.scene.start('MountainScene', { at: 'shrine', note: 'Back at the last red gate, healed. He is still up there.' }); }); }

  update(_t: number, delta: number): void {
    const dt = min(0.05, delta / 1000); if (!this.t) this.base = this.cameras.main.zoom; this.t += dt; const hush = this.mode === 'open' && this.age > 1 && this.age < 6.7; this.petals.step(hush ? 0 : dt, this.mode === 'open' && this.age > 6.7 ? -260 : -34, duel.phase === 3 && this.mode !== 'walk' ? -260 : 40); this.near.clear();
    if (this.mode === 'walk') this.walk(dt); if (this.mode === 'walk' || (this.mode === 'open' && this.age < 3.6)) this.hill(dt); if (this.mode === 'open') this.opening(dt); const above = this.mode !== 'walk' && !(this.mode === 'open' && this.age < 3.6);
    if (this.mode === 'pick' || this.mode === 'go' || this.mode === 'lost') { const g = this.ring; g.clear(); g.setScrollFactor(1); drawSplice(g, { x: 480, y: this.mode === 'lost' ? 290 : 190, a: PI / 2, t: this.t, hold: this.mode === 'lost' && this.t > 1.6 ? 'back' : 'idle', k: 0, size: 1.5, alpha: 1, air: duel.phase === 3 }); this.over.clear(); this.over.fillStyle(0x1a0814, 0.35); this.over.fillRect(-10, 360, 980, 290); line(this.over, [[-10, 360], [970, 360]], 3, 0xff5f98); }
    const f = above ? this.over : this.near; f.setScrollFactor(0); if (above && this.mode === 'open' && this.age >= 3.6) { this.petals.draw(f, 0.95); } else if (!above) { f.setDepth(19); this.petals.draw(f, 0.95); } else this.petals.draw(f, 0.8);
  }
}
