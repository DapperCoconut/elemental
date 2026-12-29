import Phaser from 'phaser';
import { Music, Sfx } from '../audio';
import { setProgressLocked } from '../data/ProgressLock';
import { FONT_DISPLAY, FONT_MONO, FONT_UI, addPosterButton, posterText, type PosterButton } from '../ui';
import { theFive, type Entity } from './entities';
import { HOUR_S, Night, type CamId, type Side } from './Night';
import { bakeLater, bakeNight, lungeNow, portrait, screenTextures, still } from './NightArt';
import { NightMonitor } from './NightMonitor';
import { NightOffice, type Handle } from './NightOffice';
import { runFor } from './Render';

/**
 * A night at the desk: five things, two doors, three heaters, a lamp and a monitor, from 12 to 6. The rules are in
 * `Night.ts` and the five in `entities/`; this is the player's hands and eyes.
 *
 * Started with `NightData`. It knows nothing about who sent the player: `won` is called once when six strikes (with this
 * scene, so it can say something), and whatever it returns is handed to `back` as well.
 */

export interface NightData { hard?: boolean; back?: { key: string; data?: object }; won?: (scene: Phaser.Scene, hard: boolean) => object | void }
type Mode = 'bake' | 'play' | 'scare' | 'lost' | 'dawn' | 'gone';
const KEYS = 'A,D,Q,E,L,SPACE,LEFT,RIGHT,ONE,TWO,THREE,FOUR,FIVE,SIX,SEVEN,EIGHT,ESC';
const PALE = '#e8e2d4', DIM = '#9a94a4', GOLD = '#ffd46a';

export class NightScene extends Phaser.Scene {
  night!: Night; mode: Mode = 'bake';
  office: NightOffice | null = null; monitor: NightMonitor | null = null;
  protected hard = false; protected back: NightData['back']; protected won: NightData['won'];
  protected keys!: Record<string, Phaser.Input.Keyboard.Key>; protected job: Generator<void, void> | null = null; protected later: Generator<void, void> | null = null; protected ready = 0; protected clock = 0;
  protected hud!: Phaser.GameObjects.Graphics; protected time12!: Phaser.GameObjects.Text; protected power!: Phaser.GameObjects.Text; protected hints: { box: Phaser.GameObjects.Text; lit: () => boolean }[] = []; protected grain!: Phaser.GameObjects.TileSprite; protected up!: Phaser.GameObjects.Text; protected murk!: Phaser.GameObjects.Rectangle;
  protected card: Phaser.GameObjects.Container | null = null; protected bar: Phaser.GameObjects.Rectangle | null = null; protected start: PosterButton | null = null; protected note: Phaser.GameObjects.Container | null = null; protected noteEnds = 0; protected told = new Set<string>(); protected hour = -1;
  protected paused = false; protected lunge: Phaser.GameObjects.Image[] = []; protected over: Handle | null = null; protected held: Side | null = null; protected breath = 0; protected extra: object = {};

  /** How long a lunge is on the screen, in seconds. */
  protected scareS = 1.3;

  constructor(key = 'NightScene') { super({ key }); }
  init(d: NightData): void { this.hard = !!d.hard; this.back = d.back; this.won = d.won; }

  create(): void {
    // A fight may have left the save shut behind it; what is won here has to be kept.
    setProgressLocked(false); Music.stop(1);
    this.open();
  }
  protected bake(): Generator<void, void> | null { return bakeNight(this, (k) => { this.ready = k; }); }
  protected open(): void {
    this.cameras.main.setBackgroundColor('#040306').fadeIn(500, 0, 0, 0);
    this.mode = 'bake'; this.office = null; this.monitor = null; this.hints = []; this.card = this.note = null; this.lunge = []; this.told = new Set(); this.hour = -1; this.paused = false; this.ready = 0; this.clock = 0; this.extra = {}; this.held = null; this.over = null;
    screenTextures(this);
    this.keys = this.input.keyboard!.addKeys(KEYS) as Record<string, Phaser.Input.Keyboard.Key>;
    this.job = this.bake(); this.later = null;
    this.brief();
    const down = (p: Phaser.Input.Pointer): void => this.press(p), up = (): void => { this.held = null; };
    this.input.on('pointerdown', down); this.input.on('pointerup', up);
    this.input.keyboard!.on('keydown', this.key, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => { this.input.off('pointerdown', down); this.input.off('pointerup', up); this.input.keyboard?.off('keydown', this.key, this); this.office?.destroy(); this.monitor?.destroy(); this.office = null; this.monitor = null; });
  }

  // ── Before the clock starts ──────────────────────────────────────────

  protected brief(): void {
    const c = this.card = this.add.container(0, 0).setDepth(60), g = this.add.graphics(); c.add(g);
    g.fillStyle(0x08060c, 1); g.fillRect(0, 0, 960, 640);
    const txt = (x: number, y: number, s: string, size: number, color: string, w = 0, font = FONT_UI): Phaser.GameObjects.Text => { const t = this.add.text(x, y, s, { fontFamily: font, fontSize: `${size}px`, color, wordWrap: w ? { width: w } : undefined, lineSpacing: 2 }); c.add(t); return t; };
    txt(40, 22, this.hard ? 'THE GOLDEN DISC' : 'THE NIGHT', 34, this.hard ? GOLD : PALE, 0, FONT_DISPLAY); txt(42, 66, this.hard ? 'All five are awake from midnight, and each has a new trick. Stay in the chair until 6 AM.' : 'Five things live in this playhouse. Keep them out of the office until 6 AM.', 15, DIM);
    theFive().forEach((e, i) => {
      const y = 100 + i * 80, key = `night-face-${e.id}`; g.fillStyle(0x15111d, 1); g.fillRoundedRect(40, y, 880, 73, 6); g.lineStyle(1, 0x3a3348, 1); g.strokeRoundedRect(40, y, 880, 73, 6);
      portrait(this, key, e, { longlegs: 'stand', sprinter: 'sitting', skitter: 'crouch', twins: 'real', lightsout: 'open' }[e.id], 84, 70, { longlegs: 2.9, sprinter: 1.45, skitter: 0.95, twins: 1.15, lightsout: 2.3 }[e.id]); c.add(this.add.image(86, y + 36, key));
      txt(142, y + 8, e.name.replace(/^the /, 'The '), 17, PALE, 0, FONT_DISPLAY); txt(142, y + 32, e.sign, 12.5, DIM, 385); txt(540, y + 12, e.stop, 14, '#cfe8d4', 365);
      if (!this.hard) { const h = Math.floor(e.from); const t = txt(520, y + 12, h ? `from ${h} AM` : 'from 12 AM', 11, '#6f687c'); t.setOrigin(1, 0); }
    });
    txt(42, 508, 'Mouse to the edges: look round     A D: doors     Q E: door lights (hold)     1 2 3: heaters     L: lamp     SPACE: monitor, then 1 to 8', 13, PALE);
    txt(42, 530, 'Everything you use drains the battery. At 0% the doors open.', 13, DIM);
    this.bar = this.add.rectangle(42, 604, 1, 6, 0x8a7aa8).setOrigin(0, 0.5); c.add([this.add.rectangle(42, 604, 560, 6, 0x221c2c).setOrigin(0, 0.5), this.bar]);
    this.start = addPosterButton(this, { x: 800, y: 590, w: 230, h: 52, label: 'LOADING', color: this.hard ? 0xb8862a : 0x6a2a4a, depth: 62, onClick: () => this.begin() }); this.start.setDisabled(true); c.add(this.start.container);
  }
  /** From the first bell. Also what TRY AGAIN does. */
  begin(): void {
    if (this.ready < 1 || (this.mode !== 'bake' && this.mode !== 'lost')) return;
    this.card?.destroy(); this.card = null; this.start = null; for (const l of this.lunge) l.destroy(); this.lunge = []; this.note?.destroy(); this.note = null; this.told.clear(); this.hour = -1;
    this.night = this.rules(); this.mode = 'play'; this.held = null; if (!this.office) this.stage(); this.office!.yaw = 0;
    this.later ??= bakeLater(this); Sfx.play('clock-tick', { rate: 0.6 }); this.cameras.main.fadeIn(900, 0, 0, 0);
  }
  protected rules(): Night { return new Night(theFive(), this.hard); }
  protected stage(): void {
    this.office = new NightOffice(this); this.monitor = new NightMonitor(this);
    this.murk = this.add.rectangle(480, 320, 960, 640, 0x000000).setDepth(4).setAlpha(0);
    this.add.image(480, 320, 'night-edges').setDisplaySize(960, 640).setDepth(5).setAlpha(0.85);
    this.grain = this.add.tileSprite(0, 0, 960, 640, 'night-grain').setOrigin(0).setDepth(6).setAlpha(0.045).setBlendMode(Phaser.BlendModes.ADD);
    this.hud = this.add.graphics().setDepth(30);
    this.time12 = this.add.text(480, 16, '', { fontFamily: FONT_MONO, fontSize: '26px', fontStyle: 'bold', color: PALE }).setOrigin(0.5, 0).setDepth(31).setShadow(0, 2, '#000000', 4);
    this.power = this.add.text(28, 600, '', { fontFamily: FONT_MONO, fontSize: '19px', fontStyle: 'bold', color: PALE }).setOrigin(0, 0.5).setDepth(31).setShadow(0, 2, '#000000', 4);
    const strip: [string, number, () => boolean][] = [['A door', 252, () => this.night.doors.left.shut], ['Q light', 318, () => this.night.doors.left.light], ['1 2 3 heat', 396, () => !this.night.heatReady], ['L lamp', 475, () => this.night.lamp], ['E light', 540, () => this.night.doors.right.light], ['D door', 606, () => this.night.doors.right.shut]];
    for (const [s, x, lit] of strip) this.hints.push({ lit, box: this.add.text(x, 600, s, { fontFamily: FONT_UI, fontSize: '13px', fontStyle: 'bold', color: DIM }).setOrigin(0.5).setDepth(31).setShadow(0, 1, '#000000', 3) });
    this.up = this.add.text(790, 600, 'SPACE  monitor', { fontFamily: FONT_UI, fontSize: '14px', fontStyle: 'bold', color: PALE }).setOrigin(0.5).setDepth(31);
  }

  // ── Hands ────────────────────────────────────────────────────────────

  protected key(e: KeyboardEvent): void {
    if (e.repeat) return;
    if (e.code === 'Escape') { if (this.mode === 'play') this.pause(!this.paused); else if (this.mode === 'bake' || this.mode === 'lost') this.leave(); return; }
    if (this.mode === 'bake' || this.mode === 'lost') { if (e.code === 'Space' || e.code === 'Enter') this.begin(); return; }
    if (this.mode !== 'play' || this.paused) return;
    const n = this.night, d = /^(Digit|Numpad)([1-8])$/.exec(e.code);
    if (d) { const i = +d[2]; if (n.monitor) n.look(i as CamId); else if (i <= 3) n.heat((i - 1) as 0 | 1 | 2); return; }
    switch (e.code) { case 'KeyA': n.door('left'); break; case 'KeyD': n.door('right'); break; case 'KeyL': n.switchLamp(); break; case 'Space': n.screen(); break; default: }
  }
  protected press(p: Phaser.Input.Pointer): void {
    if (this.mode !== 'play' || this.paused) return; const n = this.night, x = p.worldX, y = p.worldY;
    if (y > 578 && x > 700 && x < 880 && !n.monitor) { n.screen(true); return; }
    if (n.monitor) { const c = this.monitor!.camAt(x, y); if (c) n.look(c); else if (y > 578 && x < 660) n.screen(false); return; }
    const h = this.office!.handleAt(x, y); if (!h) return;
    if (h === 'doorL') n.door('left'); else if (h === 'doorR') n.door('right'); else if (h === 'lamp') n.switchLamp(); else if (h === 'lightL') this.held = 'left'; else if (h === 'lightR') this.held = 'right'; else n.heat(+h[4] as 0 | 1 | 2);
  }
  protected pause(on: boolean): void {
    this.paused = on; this.card?.destroy(); this.card = null; if (!on) return;
    const c = this.card = this.add.container(0, 0).setDepth(80); c.add(this.add.rectangle(480, 320, 960, 640, 0x040308, 0.82).setInteractive()); c.add(posterText(this, 480, 210, 'PAUSED', { size: 46 }));
    c.add(addPosterButton(this, { x: 480, y: 320, w: 260, h: 54, label: 'RESUME', color: 0x4a6a5a, depth: 81, onClick: () => this.pause(false) }).container); c.add(addPosterButton(this, { x: 480, y: 392, w: 260, h: 54, label: 'LEAVE', color: 0x6a2a3a, depth: 81, quiet: true, onClick: () => this.leave() }).container);
  }
  /** Back to wherever this was started from. */
  leave(): void {
    if (this.mode === 'gone') return; this.mode = 'gone'; this.cameras.main.fadeOut(450, 0, 0, 0);
    const { key, data } = this.back ?? { key: 'TitleScene', data: {} }; this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start(key, { ...data, ...this.extra }));
  }

  // ── The night ────────────────────────────────────────────────────────

  update(_t: number, delta: number): void {
    const dt = Math.min(0.05, delta / 1000); this.clock += dt;
    if (this.mode === 'bake') { if (this.job && runFor(this.job, 26)) { this.job = null; this.ready = 1; this.start?.setDisabled(false); this.start?.setLabel('BEGIN'); } if (this.bar) this.bar.width = 560 * this.ready; return; }
    if (this.mode === 'gone' || this.paused) return;
    if (this.later && runFor(this.later, 4)) this.later = null;
    if (this.mode === 'scare') { this.scare(); return; }
    if (this.mode !== 'play') return;
    const n = this.night, p = this.input.activePointer, k = this.keys;
    // Eyes.
    const x = p.worldX - 480, edge = Math.max(0, Math.abs(x) - 210) / 270, push = (k.LEFT.isDown ? -1 : 0) + (k.RIGHT.isDown ? 1 : 0) || (p.worldY < 575 ? Math.sign(x) * Math.min(1, edge * 1.15) : 0);
    if (!n.monitor) this.office!.turn(push, dt); this.over = n.monitor || n.out ? null : this.office!.handleAt(p.worldX, p.worldY); this.input.setDefaultCursor(this.over ? 'pointer' : 'default');
    n.light('left', k.Q.isDown || this.held === 'left'); n.light('right', k.E.isDown || this.held === 'right');
    n.update(dt);
    for (const c of n.cues.splice(0)) Sfx.play(c.sound, { pan: Phaser.Math.Clamp(c.pan, -1, 1), volume: c.vol, rate: c.rate });
    if ((this.breath -= dt) < 0) { this.breath = 9 + Math.random() * 14; Sfx.play(['bone', 'fear-breath', 'gust', 'piano-key', 'wings'][Math.floor(Math.random() * 5)], { volume: 0.16, rate: 0.45, pan: Math.random() * 1.6 - 0.8 }); }
    this.show(dt);
    if (n.dead) this.caught(); else if (n.won) this.dawn();
  }
  protected show(dt: number): void {
    const n = this.night, o = this.office!, m = this.monitor!;
    m.draw(n, dt); o.setVisible(!m.covers); if (!m.covers) o.draw(n, dt, this.over);
    this.grain.setTilePosition(Math.random() * 256, Math.random() * 256);
    this.murk.setAlpha(n.out ? 0.45 + 0.1 * Math.sin(this.clock * 3) : n.dark ? 0.3 : 0);
    const { hud } = this; hud.clear();
    if (n.hour !== this.hour) { this.hour = n.hour; this.time12.setText(`${n.hour || 12} AM`); if (n.hour) Sfx.play('clock-tick', { rate: 0.6, volume: 0.9 }); }
    this.tell(n);
    const pw = Math.ceil(n.power), low = pw <= 20; this.power.setText(n.out ? 'NO POWER' : `POWER ${pw}%`).setColor(low && Math.sin(this.clock * 7) > 0 ? '#ff6a5a' : PALE);
    for (let i = 0; i < 5; i++) { hud.fillStyle(i < n.usage ? [0x6fd08a, 0x9fd06a, 0xe0c050, 0xf08a3a, 0xff4a3a][i] : 0x000000, i < n.usage ? 1 : 0.45); hud.fillRect(28 + i * 17, 572, 13, 13); }
    for (const h of this.hints) h.box.setVisible(!n.monitor && !n.out).setColor(h.lit() ? GOLD : '#b8b2c2');
    hud.fillStyle(n.out ? 0x14121a : 0x2c2638, n.monitor ? 0.35 : 0.85); this.up.setVisible(!n.monitor && !n.out); if (!n.monitor && !n.out) { hud.fillRoundedRect(702, 584, 176, 32, 6); hud.lineStyle(1.5, 0x8a80a0, 0.9); hud.strokeRoundedRect(702, 584, 176, 32, 6); }
    if (n.monitor) { hud.fillStyle(0x0a140e, 0.6); hud.fillRoundedRect(240, 584, 380, 32, 6); hud.lineStyle(1.5, 0xbfe0cb, 0.5); hud.strokeRoundedRect(240, 584, 380, 32, 6); hud.fillStyle(0xbfe0cb, 0.9); hud.fillTriangle(420, 595, 440, 595, 430, 607); }
  }
  /** A line about each of them as it wakes. */
  protected tell(n: Night): void {
    if (this.note && this.clock > this.noteEnds) { const o = this.note; this.note = null; this.tweens.add({ targets: o, alpha: 0, duration: 400, onComplete: () => o.destroy() }); }
    if (this.hard || this.note) return;
    const e = n.entities.find((q: Entity) => !this.told.has(q.id) && n.t >= q.from * HOUR_S + 1); if (!e) return; this.told.add(e.id);
    const c = this.note = this.add.container(480, 88).setDepth(32).setAlpha(0), t = this.add.text(0, 0, `${e.name.replace(/^the /, 'The ').toUpperCase()} IS AWAKE`, { fontFamily: FONT_DISPLAY, fontSize: '16px', color: GOLD }).setOrigin(0.5), b = this.add.text(0, 22, e.stop, { fontFamily: FONT_UI, fontSize: '15px', color: PALE }).setOrigin(0.5), g = this.add.graphics();
    const w = Math.max(b.width, t.width) + 44; g.fillStyle(0x0a0810, 0.86); g.fillRoundedRect(-w / 2, -18, w, 58, 6); g.lineStyle(1, 0x5a5068, 1); g.strokeRoundedRect(-w / 2, -18, w, 58, 6); c.add([g, t, b]); this.tweens.add({ targets: c, alpha: 1, duration: 300 }); this.noteEnds = this.clock + 7;
  }

  // ── Ends ─────────────────────────────────────────────────────────────

  protected caught(id = this.night.dead!): void {
    const e = this.night.entities.find((q) => q.id === id)!; if (!still(`scare-${id}-${e.scare.frames - 1}`)) lungeNow(this, id);
    this.mode = 'scare'; this.clock = 0; this.note?.destroy(); this.note = null; this.input.setDefaultCursor('default');
    const add = (name: string, glow: boolean): Phaser.GameObjects.Image => this.add.image(480, 320, still(name)!.key).setDepth(70).setVisible(false).setBlendMode(glow ? Phaser.BlendModes.ADD : Phaser.BlendModes.NORMAL);
    this.lunge = [this.add.image(480, 320, 'night-edges').setDisplaySize(1400, 1000).setDepth(69).setTint(0x000000)]; for (let i = 0; i < e.scare.frames; i++) { this.lunge.push(add(`scare-${id}-${i}`, false)); this.lunge.push(still(`scare-${id}-${i}:glow`) ? add(`scare-${id}-${i}:glow`, true) : this.add.image(0, 0, 'night-grain').setVisible(false)); }
    Sfx.play(e.scare.sound, { volume: 1.3, rate: e.scare.rate, force: true }); Sfx.play('fear-jumpscare', { volume: 1.2, force: true }); Sfx.play('screech', { volume: 0.7, rate: 0.6, force: true }); this.cameras.main.shake(1100, 0.022);
  }
  protected scare(): void {
    const t = this.clock, n = (this.lunge.length - 1) / 2, f = t < 0.1 ? 0 : t < 0.19 ? 1 : t < 0.27 ? 2 : Math.floor(t * 21) % 3 === 0 ? n - 2 : n - 1;
    for (let i = 0; i < n; i++) for (const j of [1, 2]) { const im = this.lunge[i * 2 + j]; im.setVisible(i === f && im.x !== 0); if (i === f && im.x !== 0) im.setPosition(480 + (Math.random() - 0.5) * 26, 320 + (Math.random() - 0.5) * 26).setScale(2.12 + Math.min(0.5, t * 0.4)).setRotation((Math.random() - 0.5) * 0.07); }
    this.grain.setDepth(71).setAlpha(0.12 + Math.max(0, t - 0.95) * 2.4).setTilePosition(Math.random() * 256, Math.random() * 256);
    if (t > this.scareS) this.lost();
  }
  protected lost(): void {
    this.mode = 'lost'; this.grain.setDepth(6).setAlpha(0.045); for (const l of this.lunge) l.destroy(); this.lunge = [];
    const n = this.night, e = n.entities.find((q) => q.id === n.dead)!, c = this.card = this.add.container(0, 0).setDepth(75); c.add(this.add.rectangle(480, 320, 960, 640, 0x060408).setInteractive());
    const key = `night-face-${e.id}`; if (this.textures.exists(key)) c.add(this.add.image(480, 178, key).setScale(2));
    c.add(posterText(this, 480, 288, `${e.name.replace(/^the /, 'the ').toUpperCase()} GOT YOU`, { size: 38, max: 860 }));
    const line = (y: number, s: string, color: string, size = 17): void => { c.add(this.add.text(480, y, s, { fontFamily: FONT_UI, fontSize: `${size}px`, color, align: 'center', wordWrap: { width: 700 } }).setOrigin(0.5)); };
    line(334, `${n.hour || 12} AM, ${Math.ceil(n.power)}% power left`, DIM, 15); line(376, n.out ? 'The battery ran out. Open the doors as soon as it is safe, and put the monitor down when you are not reading it.' : e.sign, PALE); line(424, n.out ? 'With no power the doors stay open and he walks in.' : e.stop, '#cfe8d4');
    c.add(addPosterButton(this, { x: 350, y: 510, w: 240, h: 56, label: 'TRY AGAIN', color: 0x7a2a4a, depth: 76, onClick: () => this.begin() }).container); c.add(addPosterButton(this, { x: 610, y: 510, w: 240, h: 56, label: 'LEAVE', color: 0x3a3450, depth: 76, quiet: true, onClick: () => this.leave() }).container);
  }
  protected dawn(): void {
    this.mode = 'dawn'; this.note?.destroy(); this.note = null; this.input.setDefaultCursor('default');
    const c = this.card = this.add.container(0, 0).setDepth(75).setAlpha(0), bg = this.add.graphics(); bg.fillGradientStyle(0x1a1830, 0x1a1830, 0xd8804a, 0xe8a860, 1); bg.fillRect(0, 0, 960, 640); c.add([bg, posterText(this, 480, 270, '6 AM', { size: 96, color: '#fff2d8' }), this.add.text(480, 350, 'They have gone back where they sleep.', { fontFamily: FONT_UI, fontSize: '18px', color: '#fff2d8' }).setOrigin(0.5)]);
    this.tweens.add({ targets: c, alpha: 1, duration: 1100 }); for (let i = 0; i < 6; i++) this.time.delayedCall(i * 520, () => Sfx.play('crystal-chime', { rate: 0.5, volume: 0.9 })); this.time.delayedCall(500, () => Sfx.play('victory'));
    this.extra = this.won?.(this, this.hard) ?? {};
    this.time.delayedCall(2600, () => c.add(addPosterButton(this, { x: 480, y: 480, w: 240, h: 56, label: 'LEAVE', color: 0x8a4a2a, depth: 76, onClick: () => this.leave() }).container));
  }
}
