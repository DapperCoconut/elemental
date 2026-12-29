import Phaser from 'phaser';
import { Sfx } from '../../audio';
import { FONT_DISPLAY, FONT_MONO, FONT_UI, posterText } from '../../ui';
import { portrait } from '../NightArt';
import { HOURS } from '../Night';
import { ROOMS } from '../Rooms';
import { theFive, type EntityId } from '../entities';
import type { HauntDuel } from './HauntDuel';
import { FIVE, type HauntView } from './HauntNight';

/**
 * Fear's side of a haunted night: the playhouse from above, the five of them, and everything the one in the office is
 * doing about it. Pick one, then the door, grate or lamp it should go for. Most of them can be turned on the way.
 */
type P = { x: number; y: number };
const M = { x: 20, y: 74, w: 584, h: 436 };
const at = (x: number, y: number): P => ({ x: M.x + (x / 100) * M.w, y: M.y + (y / 92) * M.h });
const OFFICE = { x: 312, y: 572, w: 136, h: 62 };
/** Where each kind of order can point. */
const DOORS: P[] = [{ x: OFFICE.x - 92, y: OFFICE.y }, { x: OFFICE.x + 92, y: OFFICE.y }], GRATES: P[] = [-44, 0, 44].map((d) => ({ x: OFFICE.x + d, y: OFFICE.y - 47 })), LAMP: P = { x: OFFICE.x, y: OFFICE.y + 8 };
const TARGETS: Record<EntityId, P[]> = { longlegs: DOORS, sprinter: DOORS, twins: DOORS, skitter: GRATES, lightsout: [LAMP] };
const ORDER: Record<EntityId, [string, string]> = {
  longlegs: ['Walks to a door and waits.', 'Turn him round any time.'], sprinter: ['One dash. It can swerve once.', 'Cam 3 on it stops its rest.'],
  skitter: ['Crawls to a grate.', 'Can change grates once.'], twins: ['Pick the real one\'s door.', 'They can swap once.'], lightsout: ['Flies to the lamp.', 'Bites if any light stays on.'],
};
const COLOR: Record<EntityId, number> = { longlegs: 0xe8e2d4, sprinter: 0xff7a4a, skitter: 0x8aff5a, twins: 0xff9ad0, lightsout: 0xffd46a };
const POSE: Record<EntityId, [string, number]> = { longlegs: ['stand', 2.9], sprinter: ['sitting', 1.45], skitter: ['crouch', 0.95], twins: ['real', 1.15], lightsout: ['open', 2.3] };
const room = (id: number): P => at(ROOMS[id - 1].map[0], ROOMS[id - 1].map[1]);
const mix = (a: P, b: P, k: number): P => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k });

/** Where to draw each of them. */
function place(id: EntityId, v: HauntView): P {
  const { at: s, k } = v.mons[id], home: Record<EntityId, P> = { longlegs: room(1), sprinter: room(3), skitter: at(50, 72), twins: room(4), lightsout: room(5) };
  if (s === 'dL' || s === 'dR') return DOORS[s === 'dL' ? 0 : 1];
  if (s[0] === 'r') { const d = s === 'rL' ? 0 : 1, h = room(d ? 8 : 7), g = room(6); return k < 0.3 ? mix(home.sprinter, g, k / 0.3) : k < 0.6 ? mix(g, h, (k - 0.3) / 0.3) : mix(h, DOORS[d], (k - 0.6) / 0.4); }
  if (s[0] === 'g') return mix(at(50, 72), GRATES[+s[1]] ?? GRATES[1], k);
  if (s[0] === 't') return DOORS[s === 'tL' ? 0 : 1];
  if (s === 'lamp') return k > 0 ? LAMP : at(56, 80);
  if (s === '6') return mix(room(1), room(6), 0.35 + k * 0.65); if (s === '7' || s === '8') return mix(room(+s), DOORS[s === '7' ? 0 : 1], k * 0.55);
  return home[id];
}

export class HauntMapScene extends Phaser.Scene {
  private duel!: HauntDuel; private g!: Phaser.GameObjects.Graphics; private top!: Phaser.GameObjects.Graphics; private clock!: Phaser.GameObjects.Text; private power!: Phaser.GameObjects.Text; private says!: Phaser.GameObjects.Text;
  private pick: EntityId = 'longlegs'; private faces = {} as Record<EntityId, Phaser.GameObjects.Image>; private spots = {} as Record<EntityId, P>; private t = 0; private intro = 0; private wait!: Phaser.GameObjects.Container; private waitText!: Phaser.GameObjects.Text; private had = 0; private sayEnds = 0; private flash = 0;
  constructor() { super({ key: 'HauntMapScene' }); }
  init(d: { duel: HauntDuel }): void { this.duel = d.duel; }

  create(): void {
    this.cameras.main.setBackgroundColor('#07050c').fadeIn(350, 0, 0, 0); this.pick = 'longlegs'; this.t = 0; this.had = 0; this.sayEnds = 0; this.flash = 0; this.intro = this.duel.o.remote ? 0 : 3.2; this.spots = {} as Record<EntityId, P>;
    this.g = this.add.graphics(); this.top = this.add.graphics().setDepth(6);
    const txt = (x: number, y: number, s: string, size: number, color: string, font = FONT_UI): Phaser.GameObjects.Text => this.add.text(x, y, s, { fontFamily: font, fontSize: `${size}px`, color });
    txt(24, 14, 'HAUNT', 34, '#e8e2d4', FONT_DISPLAY); this.clock = txt(604, 16, '12 AM', 28, '#ffd46a', FONT_MONO).setOrigin(1, 0); this.power = txt(604, 48, '', 15, '#b8b2c2', FONT_MONO).setOrigin(1, 0);
    txt(150, 26, 'Send them where nobody is looking.', 15, '#a89cc0');
    for (const r of ROOMS) { const p = room(r.id); txt(p.x, p.y - (r.map[3] / 92) * M.h * 0.5 + 9, r.name, r.id > 6 ? 11 : 13, '#8f86a4', FONT_DISPLAY).setOrigin(0.5).setDepth(2); }
    theFive().forEach((e, i) => {
      const y = 16 + i * 112, key = `night-face-${e.id}`; portrait(this, key, e, POSE[e.id][0], 84, 70, POSE[e.id][1]); this.add.image(680, y + 50, key).setScale(0.95).setDepth(3);
      txt(734, y + 10, `${i + 1}  ${e.name.replace(/^the /, 'The ')}`, 18, '#f0eaf8', FONT_DISPLAY).setDepth(3); ORDER[e.id].forEach((s, j) => txt(734, y + 36 + j * 28, s, 13, j ? '#9c92b0' : '#d8d0e4').setWordWrapWidth(196).setLineSpacing(-1).setDepth(3));
      this.faces[e.id] = this.add.image(0, 0, key).setScale(0.62).setDepth(4);
    });
    this.says = txt(312, 520, '', 16, '#ff9a8a', FONT_DISPLAY).setOrigin(0.5).setDepth(8);
    txt(634, 584, '1 to 5: pick one     A: left     D: right', 14, '#b8b2c2'); txt(634, 606, 'S: middle grate or lamp     or click the map', 14, '#b8b2c2');
    const w = this.wait = this.add.container(0, 0).setDepth(20); w.add(this.add.rectangle(480, 320, 960, 640, 0x07050c, 0.86)); w.add(posterText(this, 480, 250, 'THEY ARE IN THE CHAIR', { size: 46 })); w.add(this.add.text(480, 318, 'Pick a monster, then click where it should go. Trick them: what they shut, they are not watching.', { fontFamily: FONT_UI, fontSize: '17px', color: '#c9b8e8' }).setOrigin(0.5)); this.waitText = this.add.text(480, 376, '', { fontFamily: FONT_DISPLAY, fontSize: '26px', color: '#ffd46a' }).setOrigin(0.5); w.add(this.waitText);
    const down = (p: Phaser.Input.Pointer): void => this.press(p.worldX, p.worldY); this.input.on('pointerdown', down); this.input.keyboard!.on('keydown', this.key, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => { this.input.off('pointerdown', down); this.input.keyboard?.off('keydown', this.key, this); });
    Sfx.play('fear-breath', { rate: 0.7 });
  }

  // ── Orders ───────────────────────────────────────────────────────────

  private key(e: KeyboardEvent): void {
    if (e.repeat) return; const d = /^(Digit|Numpad)([1-5])$/.exec(e.code); if (d) { this.choose(FIVE[+d[2] - 1]); return; }
    const n = TARGETS[this.pick].length, i = { KeyA: 0, ArrowLeft: 0, KeyD: n - 1, ArrowRight: n - 1, KeyS: n === 3 ? 1 : n === 1 ? 0 : -1, ArrowDown: n === 3 ? 1 : n === 1 ? 0 : -1, Space: n === 1 ? 0 : -1 }[e.code] ?? -1; if (i >= 0) this.send(i);
  }
  private choose(id: EntityId): void { this.pick = id; Sfx.play('ui-tab', { volume: 0.6, rate: 0.8 }); }
  private press(x: number, y: number): void {
    if (x > 624) { const i = Math.floor((y - 16) / 112); if (FIVE[i]) this.choose(FIVE[i]); return; }
    // Its own targets come first, then anybody standing under the pointer.
    const to = TARGETS[this.pick].map((p, i) => ({ i, d: Math.hypot(p.x - x, p.y - y) })).sort((a, b) => a.d - b.d)[0]; if (to.d < 26) { this.send(to.i); return; }
    const who = FIVE.find((id) => { const p = this.spots[id]; return p && Math.hypot(p.x - x, p.y - y) < 30; }); if (who) { this.choose(who); return; }
    if (y > OFFICE.y - 66) this.send(to.i);
  }
  private send(i: number): void {
    if (!this.duel.started) return; const id = this.pick;
    if (this.duel.order(id, i)) { Sfx.play({ longlegs: 'footstep', sprinter: 'fear-scream', skitter: 'fear-vent', twins: 'fear-giggle', lightsout: 'whoosh' }[id], { volume: 0.5 }); return; }
    Sfx.play('ui-denied', { volume: 0.5 }); const m = this.duel.view.mons[id]; this.say(m.ready > 0 && m.ready < 1 ? 'It is still resting.' : m.ready >= 1 ? 'Three are out already, or somebody is in the way.' : 'It cannot turn again.');
  }
  private say(s: string): void { this.says.setText(s); this.sayEnds = this.t + 1.8; }

  // ── The map ──────────────────────────────────────────────────────────

  update(_t: number, delta: number): void {
    const duel = this.duel; if (duel.closed) return; const dt = Math.min(0.05, delta / 1000); this.t += dt;
    if (!duel.started) {
      if (duel.o.remote) duel.wait(dt); else if ((this.intro -= dt) <= 0) duel.started = true;
      this.waitText.setText(duel.o.remote ? 'Waiting for the lights to come on...' : `${Math.max(1, Math.ceil(this.intro))}`);
    } else {
      this.wait.setVisible(false); const n = duel.night; if (n) { duel.think(dt); n.update(dt); for (const c of n.cues.splice(0)) Sfx.play(c.sound, { pan: Phaser.Math.Clamp(c.pan, -1, 1), volume: c.vol * 0.45, rate: c.rate }); }
      duel.settle(dt); if (duel.closed) return;
      if (duel.bitten.length > this.had) { this.had = duel.bitten.length; const id = duel.bitten[this.had - 1]; this.say(`${theFive().find((e) => e.id === id)!.name.replace(/^the /, 'The ')} got in!`); this.flash = 1; this.cameras.main.shake(260, 0.008); Sfx.play('fear-jumpscare', { volume: 0.7 }); }
    }
    if (this.t > this.sayEnds) this.says.setText(''); this.flash = Math.max(0, this.flash - dt * 1.6);
    this.draw(duel.view, dt);
  }
  private draw(v: HauntView, dt: number): void {
    const { g, top, t } = this; g.clear(); top.clear();
    this.clock.setText(`${Math.min(HOURS, Math.floor((v.t / v.length) * HOURS)) || 12} AM`); this.power.setText(v.out ? 'NO POWER' : `their battery ${Math.ceil(v.power)}%`).setColor(v.power < 25 ? '#ff7a6a' : '#b8b2c2');
    g.fillStyle(0x120d1c, 1); g.fillRoundedRect(M.x - 8, M.y - 4, M.w + 16, 560, 10); g.fillStyle(0x2a2238, 1); g.fillRect(28, 66, 576, 4); g.fillStyle(0xffd46a, 1); g.fillRect(28, 66, 576 * Math.min(1, v.t / v.length), 4);
    // The ways between the rooms, and the ducts.
    for (const [w, c] of [[17, 0x2b2240], [11, 0x3b3056]] as const) { g.lineStyle(w, c, 1); for (const [a, b] of [[1, 6], [2, 1], [2, 6], [3, 6], [4, 6], [5, 6], [6, 7], [6, 8]]) { const p = room(a), q = room(b); g.lineBetween(p.x, p.y, q.x, q.y); } for (const [r, d] of [[7, 0], [8, 1]]) { const p = room(r), q = DOORS[d]; g.lineBetween(p.x, p.y, q.x, q.y); } }
    const duct = at(50, 72); for (const q of GRATES) { g.lineStyle(5, 0x26402a, 1); g.lineBetween(duct.x, duct.y, q.x, q.y); }
    for (const r of ROOMS) {
      const p = room(r.id), w = (r.map[2] / 100) * M.w, h = (r.map[3] / 92) * M.h, seen = v.monitor && v.cam === r.id; g.fillStyle(seen ? 0x1f4a36 : 0x1d1630, 1); g.fillRoundedRect(p.x - w / 2, p.y - h / 2, w, h, 6); g.lineStyle(2, seen ? 0x6fffb0 : 0x5a4a80, 1); g.strokeRoundedRect(p.x - w / 2, p.y - h / 2, w, h, 6);
      if (seen) { const ex = p.x + w / 2 - 14, ey = p.y - h / 2 + 13; top.fillStyle(0xffffff, 1); top.fillEllipse(ex, ey, 20, 12); top.fillStyle(0x0a3a20, 1); top.fillCircle(ex, ey, 4.5); }
    }
    this.office(v);
    for (const id of FIVE) this.monster(id, v, dt);
    // Where the chosen one can be sent.
    const m = v.mons[this.pick], can = m.ready >= 1 || m.ready === 0, c = COLOR[this.pick], pulse = 0.5 + 0.5 * Math.sin(t * 7);
    for (const [i, p] of TARGETS[this.pick].entries()) { top.lineStyle(3, c, can ? 0.55 + 0.45 * pulse : 0.25); top.strokeCircle(p.x, p.y, 17 + (can ? pulse * 4 : 0)); void i; }
    FIVE.forEach((id, i) => {
      const y = 16 + i * 112, on = id === this.pick, r = v.mons[id].ready, out = r <= 0 && !/^[1-5]$|duct/.test(v.mons[id].at); g.fillStyle(on ? 0x2c2146 : 0x15101f, 1); g.fillRoundedRect(628, y, 316, 104, 8); g.lineStyle(on ? 2.5 : 1, on ? COLOR[id] : 0x3a3050, 1); g.strokeRoundedRect(628, y, 316, 104, 8);
      g.fillStyle(0x2a2238, 1); g.fillRoundedRect(640, y + 91, 292, 6, 3); g.fillStyle(out ? 0xff4a5a : r >= 1 ? COLOR[id] : 0x6a5a90, out ? 0.6 + 0.4 * pulse : 1); g.fillRoundedRect(640, y + 91, Math.max(6, 292 * (out ? 1 : r)), 6, 3);
    });
    if (this.flash > 0) { top.fillStyle(0xff2030, 0.28 * this.flash); top.fillRect(0, 0, 960, 640); }
  }
  private office(v: HauntView): void {
    const { g, top, t } = this, { x, y, w, h } = OFFICE, light = !v.out && (v.lamp || v.monitor); g.fillStyle(light ? 0x5a4522 : 0x120e18, 1); g.fillRoundedRect(x - w / 2, y - h / 2, w, h, 6); g.lineStyle(2, 0xb8a888, 1); g.strokeRoundedRect(x - w / 2, y - h / 2, w, h, 6);
    if (!v.out && v.lamp) { g.fillStyle(0xffd890, 0.22); g.fillCircle(LAMP.x, LAMP.y, 30); } g.fillStyle(!v.out && v.lamp ? 0xffe8b0 : 0x3a3440, 1); g.fillCircle(LAMP.x, LAMP.y, 7);
    // Whoever is in the chair, and which way they are busy.
    g.fillStyle(0xe8e2d4, 1); g.fillCircle(x, y + 22, 6); if (v.monitor) { g.fillStyle(0x6fffb0, 0.9); g.fillRect(x - 13, y + 11, 26, 4); }
    for (const [i, s] of [-1, 1].entries()) { const dx = x + s * (w / 2 + 3); g.fillStyle(v.shut[i] ? 0x50ff80 : 0x5a3030, 1); g.fillRect(dx - 4, y - (v.shut[i] ? 27 : 27), 8, v.shut[i] ? 54 : 11); if (v.lit[i]) { top.fillStyle(0xfff2c0, 0.35); top.fillTriangle(dx, y, dx + s * 62, y - 34, dx + s * 62, y + 34); } }
    GRATES.forEach((p, i) => { const hot = v.heat === i; g.fillStyle(hot ? 0xff6a20 : 0x34432f, 1); g.fillRect(p.x - 12, p.y + 8, 24, 9); if (hot) { top.fillStyle(0xff8a30, 0.35 + 0.2 * Math.sin(t * 20)); top.fillCircle(p.x, p.y + 6, 19); } });
  }
  private monster(id: EntityId, v: HauntView, dt: number): void {
    const { top, t } = this, to = place(id, v), p = this.spots[id] ?? (this.spots[id] = { ...to }), k = Math.min(1, dt * 7); p.x += (to.x - p.x) * k; p.y += (to.y - p.y) * k;
    const m = v.mons[id], home = m.at === 'duct' || /^[1-5]$/.test(m.at), c = COLOR[id], im = this.faces[id].setPosition(p.x, p.y).setAlpha(home && m.ready < 1 ? 0.45 : 1).setScale(id === this.pick ? 0.7 : 0.6); void im;
    if (id === this.pick) { this.g.fillStyle(c, 0.25); this.g.fillCircle(p.x, p.y, 30); }
    if (home) return;
    // How near it is to getting in, and the other twin.
    top.lineStyle(5, 0x000000, 0.7); top.strokeCircle(p.x, p.y, 27); top.lineStyle(3.5, m.k > 0.7 && Math.sin(t * 18) > 0 ? 0xffffff : c, 1); top.beginPath(); top.arc(p.x, p.y, 27, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0.03, m.k)); top.strokePath();
    if (id === 'twins') { const q = DOORS[m.at === 'tL' ? 1 : 0]; top.fillStyle(c, 0.35); top.fillCircle(q.x, q.y, 12); top.lineStyle(2, c, 0.6); top.strokeCircle(q.x, q.y, 12); }
  }
}
