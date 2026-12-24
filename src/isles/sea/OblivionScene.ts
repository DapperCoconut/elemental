import Phaser from 'phaser';
import { Music, Sfx } from '../../audio';
import { findElementDef } from '../../data/ElementRoster';
import { bottleName, getPotion } from '../../potions/PotionDefs';
import { drawBottle } from '../../potions/PotionArt';
import { earned } from '../../potions/PotionSave';
import { FONT_DISPLAY, FONT_UI } from '../../ui';
import { mulberry } from '../art/IsleArt';
import { getArea, isleOf, ISLES, PINNACLE, routeOpen } from '../IslesRegistry';
import * as Save from '../IslesSave';
import type { IsleDef, Pt } from '../IslesTypes';
import { woodButton, type WoodButton } from '../world/IslesUi';
import { netCatch, NET_SECS } from './Nets';
import { bottlesFor, fightSin, getTrip, pour, runeOf, setTrip, Sin, SINS } from './Runes';
import { BLUEPRINTS, blueprintCells, ShipCells, shipFaults, shipStats, ShipStats, wreck } from './ShipBlocks';
import { drawTrail, ShipDeck } from './ShipDeck';

/**
 * The Seas of Oblivion: open ocean, steered by hand. The ten isles and the Pinnacle lie where the sea chart puts them
 * and can be landed on if their waters are open; between them are rocks, mines, flotsam and the seven rune stones.
 *
 * The camera is moved by hand: this game's canvas is twice the size its code sees, which Phaser's own follow gets wrong.
 */

const W = 9600, H = 7200;
const SW = 960, SH = 640;
/** How big a block of the ship is out here. */
const CELL = 20;
const ISLE_R = 250;
const RUNE_REACH = 200;
/** A stone can be felt from this far off. */
const HUM = 2200;
const RANGE = 440;

type Kind = 'rock' | 'reef' | 'mine' | 'crate' | 'barrel';
interface Thing { kind: Kind; x: number; y: number; r: number; hp: number; seed: number; gone?: boolean }
interface Ball { x: number; y: number; vx: number; vy: number; life: number }
type G = Phaser.GameObjects.Graphics;

export class OblivionScene extends Phaser.Scene {
  private cells!: ShipCells;
  private stats!: ShipStats;
  private deck!: ShipDeck;
  private x = 0; private y = 0;
  /** Which way she points; 0 is to the right. */
  private heading = 0;
  private v = 0;
  private hull = 1;
  private haul = 0;
  private flinch = 0;
  private seed = 1;
  private things: Thing[] = [];
  private balls: Ball[] = [];
  private wake: { x: number; y: number; t: number; a: number }[] = [];
  private guns: { cd: number; ang: number }[] = [];
  private netT = NET_SECS;
  private pumpT = 0;
  private over = false;
  private panel: { objs: { destroy(): void }[]; sin: Sin; g: G } | null = null;
  private near: { label: string; run: () => void } | null = null;
  private towArmed = 0;
  private accent = 0xff7a2f;
  private gSea!: G; private gThings!: G; private gAir!: G; private gHud!: G; private gRig!: G;
  private ship!: Phaser.GameObjects.Container;
  private prompt!: Phaser.GameObjects.Text;
  private info!: Phaser.GameObjects.Text;
  private whisper!: Phaser.GameObjects.Text;
  private tow!: WoodButton;
  private keys!: Record<'W' | 'A' | 'S' | 'D' | 'UP' | 'LEFT' | 'DOWN' | 'RIGHT', Phaser.Input.Keyboard.Key>;
  private start: { area?: string; pos?: Pt } = {};
  private area = 'emberport';
  private pos: Pt = { x: -1, y: -1 };
  private isles: { def: IsleDef; x: number; y: number }[] = [];

  constructor() { super('OblivionScene'); }

  init(d: { area?: string; pos?: Pt }): void {
    this.start = d ?? {};
    this.over = false; this.panel = null; this.near = null; this.v = 0; this.flinch = 0; this.balls = []; this.wake = []; this.netT = NET_SECS; this.pumpT = 0; this.towArmed = 0;
  }

  create(): void {
    if (!Save.hasActive()) { this.scene.start('IslesSlotScene'); return; }
    Music.play('campaign');
    const s = Save.S();
    this.accent = findElementDef(s.element)?.color ?? this.accent;
    this.cells = shipFaults(s.boat.cells).length ? blueprintCells(BLUEPRINTS[0]) : s.boat.cells;
    this.stats = shipStats(this.cells, s.boat.upgrades);
    this.isles = [...ISLES, PINNACLE].map((def) => ({ def, x: def.chart.x * W, y: def.chart.y * H }));
    const back = getTrip();
    this.area = back?.area ?? this.start.area ?? s.area; this.pos = back?.pos ?? this.start.pos ?? s.pos;
    if (back) { this.x = back.x; this.y = back.y; this.heading = back.heading; this.hull = Math.min(this.stats.hull, back.hull); this.haul = back.haul; this.seed = back.seed; }
    else {
      const home = this.isles.find((i) => i.def.id === isleOf(this.area)) ?? this.isles[0], out = Math.atan2(H / 2 - home.y, W / 2 - home.x);
      this.x = home.x + Math.cos(out) * (ISLE_R + 190); this.y = home.y + Math.sin(out) * (ISLE_R + 190);
      if (home.def.pinnacle) { this.x = home.x; this.y = home.y + ISLE_R + 190; }
      this.heading = out; this.hull = this.stats.hull; this.haul = 0; this.seed = Math.floor(Math.random() * 1e9);
      s.stats.voyages++; Save.persist();
    }
    this.scatter();

    this.gSea = this.add.graphics().setDepth(-100).setScrollFactor(0);
    for (const i of this.isles) this.drawIsle(i.def, i.x, i.y);
    this.gThings = this.add.graphics().setDepth(0);
    this.deck = new ShipDeck(this.cells, CELL, 0, 0);
    const blocks = this.add.graphics();
    this.deck.drawBlocks(blocks, false);
    this.gRig = this.add.graphics();
    this.ship = this.add.container(this.x, this.y, [blocks, this.gRig]).setDepth(10);
    this.guns = this.deck.fits('cannon').map((_, i) => ({ cd: i * 0.3, ang: -Math.PI / 2 }));
    this.gAir = this.add.graphics().setDepth(20);
    this.gHud = this.add.graphics().setDepth(100).setScrollFactor(0);
    const text = (x: number, y: number, size: number, color: string): Phaser.GameObjects.Text => this.add.text(x, y, '', { fontFamily: FONT_DISPLAY, fontSize: `${size}px`, color, stroke: '#000', strokeThickness: 4, align: 'center' }).setDepth(101).setScrollFactor(0);
    this.prompt = text(SW / 2, 556, 18, '#ffe2b0').setOrigin(0.5);
    this.whisper = text(SW / 2, 40, 16, '#d8c8ff').setOrigin(0.5);
    this.info = text(24, 566, 14, '#e8f4ff');
    this.tow = woodButton(this, SW - 92, SH - 26, 164, 30, '⚓ Tow me home', () => {
      if (this.over || this.panel) return;
      if (this.time.now < this.towArmed) { this.ashore(this.area, this.pos); return; }
      this.towArmed = this.time.now + 2500;
      this.tow.text.setText('Click again to go');
      this.time.delayedCall(2500, () => this.tow.text.active && this.tow.text.setText('⚓ Tow me home'));
    }, { depth: 102, fontSize: 13, accent: 0x6ac8ff });
    const kb = this.input.keyboard!;
    this.keys = kb.addKeys('W,A,S,D,UP,LEFT,DOWN,RIGHT') as typeof this.keys;
    kb.on('keydown-E', () => { if (!this.over && !this.panel) this.near?.run(); });
    kb.on('keydown-ESC', () => this.shut());
    if (!back) this.toast('W A S D, or hold the mouse, to steer', '#cfe4f4', 4200);
    this.cameras.main.fadeIn(350, 0, 0, 0);
    this.look();
  }

  /** Rocks, mines and flotsam: the same for the whole trip, and clear of anywhere a ship has to be. */
  private scatter(): void {
    const r = mulberry(this.seed), clear = (x: number, y: number): boolean =>
      this.isles.every((i) => Math.hypot(i.x - x, i.y - y) > ISLE_R + 250) && SINS.every((s) => Math.hypot(s.at.x * W - x, s.at.y * H - y) > 290) && Math.hypot(this.x - x, this.y - y) > 380;
    this.things = [];
    const add = (kind: Kind, n: number, size: () => number, hp: (r: number) => number): void => {
      for (let i = 0; i < n; i++) { const x = r() * W, y = r() * H, rr = size(); if (clear(x, y)) this.things.push({ kind, x, y, r: rr, hp: hp(rr), seed: Math.floor(r() * 999) }); }
    };
    add('rock', 420, () => 16 + r() * 22, (q) => Math.ceil(q / 12));
    add('reef', 90, () => 44 + r() * 26, () => 7);
    add('mine', 90, () => 14, () => 1);
    add('crate', 150, () => 13, () => 1);
    add('barrel', 40, () => 12, () => 1);
  }

  // ── Coming and going ─────────────────────────────────────────────────

  private bank(): number { const n = earned(this.haul, true); if (n) Save.addCoins(n); this.haul = 0; return n; }

  private ashore(area: string, pos: Pt, note?: string): void {
    if (this.over) return;
    this.over = true;
    const n = this.bank();
    setTrip(null);
    Save.setPlace(area, pos);
    Sfx.play('reward-big');
    if (n || note) this.toast([note, n ? `+${n} 🪙` : ''].filter(Boolean).join('   '), '#9dffb0', 1500);
    this.cameras.main.fadeOut(900, 0, 0, 0);
    this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('IsleWorldScene', { area, pos }));
  }

  private land(def: IsleDef): void {
    const port = getArea(def.port), moor = port?.pois.find((p) => p.kind === 'mooring'), at = moor && 'at' in moor ? moor.at : port?.spawn ?? { x: -1, y: -1 };
    const first = !Save.S().waystones.includes(def.port);
    Save.touchWaystone(def.port);
    this.ashore(def.port, at, first ? `${def.name}: first landing` : def.name);
  }

  private hit(n: number): void {
    if (this.flinch > 0 || this.over) return;
    this.flinch = 1; this.hull -= n; this.v *= 0.25;
    this.cameras.main.shake(200, 0.008); Sfx.play('hit-heavy');
    if (this.hull > 0) return;
    this.over = true;
    const s = Save.S(), lost = wreck(s.boat);
    s.stats.sunk++; Save.persist(); setTrip(null);
    Sfx.play('defeat');
    this.tweens.add({ targets: this.ship, alpha: 0, scale: 0.7, angle: this.ship.angle + 40, duration: 1500 });
    this.time.delayedCall(1300, () => {
      const g = this.add.graphics().setDepth(200).setScrollFactor(0);
      g.fillStyle(0x08121c, 0.94); g.fillRoundedRect(220, 200, 520, 240, 14); g.lineStyle(2, 0x6ac8ff, 1); g.strokeRoundedRect(220, 200, 520, 240, 14);
      const t = (y: number, size: number, str: string, c: string) => this.add.text(SW / 2, y, str, { fontFamily: size > 20 ? FONT_DISPLAY : FONT_UI, fontSize: `${size}px`, color: c, align: 'center', lineSpacing: 6 }).setOrigin(0.5).setDepth(201).setScrollFactor(0);
      t(242, 34, 'SUNK', '#ff8a7a');
      t(314, 16, `She took the hold (${this.haul} 🪙) down with her.\n${lost} blocks are gone. The rest was towed back to port.\nThe shipwright can patch her up.`, '#e8f4ff');
      const go = () => this.scene.start('IsleWorldScene', { area: this.area, pos: this.pos });
      woodButton(this, SW / 2, 404, 200, 36, 'Go ashore (ENTER)', go, { depth: 202, accent: 0x6ac8ff });
      this.input.keyboard!.once('keydown-ENTER', go);
    });
  }

  private toast(s: string, color: string, ms = 1800): void {
    const t = this.add.text(SW / 2, 100, s, { fontFamily: FONT_DISPLAY, fontSize: '18px', color, stroke: '#000', strokeThickness: 5 }).setOrigin(0.5).setDepth(150).setScrollFactor(0);
    this.tweens.add({ targets: t, alpha: 0, y: 80, delay: ms, duration: 500, onComplete: () => t.destroy() });
  }
  private float(x: number, y: number, s: string, color: string): void {
    const t = this.add.text(x, y, s, { fontFamily: FONT_DISPLAY, fontSize: '15px', color, stroke: '#000', strokeThickness: 4 }).setOrigin(0.5).setDepth(40);
    this.tweens.add({ targets: t, y: y - 40, alpha: 0, duration: 1200, onComplete: () => t.destroy() });
  }

  // ── Rune stones ──────────────────────────────────────────────────────

  private shut(): void { if (!this.panel) return; for (const o of this.panel.objs) o.destroy(); this.panel = null; Sfx.play('ui-close'); }

  private open(sin: Sin): void {
    if (this.panel) for (const o of this.panel.objs) o.destroy();
    const st = runeOf(sin.id);
    if (!st.seen) { st.seen = true; Save.persist(); Sfx.play('incantation'); }
    const objs: { destroy(): void }[] = [], g = this.add.graphics().setDepth(120).setScrollFactor(0), hex = `#${sin.color.toString(16).padStart(6, '0')}`;
    objs.push(g);
    const text = (x: number, y: number, s: string, size: number, color: string, o: Phaser.Types.GameObjects.Text.TextStyle = {}, ox = 0.5) => { const t = this.add.text(x, y, s, { fontFamily: FONT_UI, fontSize: `${size}px`, color, align: 'center', ...o }).setOrigin(ox, 0.5).setDepth(121).setScrollFactor(0); objs.push(t); return t; };
    const btn = (x: number, y: number, w: number, label: string, fn: () => void, off = false) => objs.push(woodButton(this, x, y, w, 34, label, fn, { depth: 122, fontSize: 14, accent: sin.color, disabled: off }));
    g.fillStyle(0x000000, 0.45); g.fillRect(0, 0, SW, SH);
    g.fillStyle(0x15121c, 0.97); g.fillRoundedRect(200, 96, 560, 440, 16); g.lineStyle(3, sin.color, 0.9); g.strokeRoundedRect(200, 96, 560, 440, 16);
    drawStone(g, sin, 270, 192, 1, !!st.lit, 0);
    text(500, 138, sin.name.toUpperCase(), 28, hex, { fontFamily: FONT_DISPLAY, stroke: '#000', strokeThickness: 5 });
    text(500, 172, `“${sin.verse}”`, 16, '#d8ccec', { fontStyle: 'italic' });
    const el = findElementDef(sin.element);
    if (st.lit) {
      text(520, 236, `${sin.worm}, ${sin.title}`, 20, '#ffffff', { fontFamily: FONT_DISPLAY });
      text(480, 316, sin.warning, 16, '#e8e0f4', { wordWrap: { width: 460 }, lineSpacing: 5 });
      text(480, 392, st.slain ? `Killed ${st.slain === 1 ? 'once' : `${st.slain} times`}. ${el?.name} is yours.` : `Kill it to unlock ${el?.name}.`, 16, hex);
      text(480, 424, 'You fight on your own deck. Losing costs you nothing.', 13, '#a89cc0');
      btn(380, 488, 220, 'Fight it', () => this.fight(sin));
    } else {
      text(500, 214, 'It is asleep. Pour these on it, and it wakes:', 15, '#e8e0f4');
      sin.needs.forEach((n, i) => {
        const y = 262 + i * 62, done = st.poured[i] >= n.n, have = bottlesFor(n.id);
        g.fillStyle(done ? 0x1e3a26 : 0x241e30, 1); g.fillRoundedRect(236, y - 26, 488, 54, 10);
        drawBottle(g, `${n.id}:b`, 268, y + 2, 18, { dim: !done && !have.length });
        text(300, y - 8, getPotion(n.id)?.name ?? n.id, 17, '#ffffff', { fontFamily: FONT_DISPLAY }, 0);
        text(300, y + 13, done ? 'Poured' : `${st.poured[i]} of ${n.n} poured · ${have.length ? `next: ${bottleName(have[0])}` : 'you have none'}`, 13, done ? '#9dffb0' : have.length ? '#d8ccec' : '#e08a7a', {}, 0);
        if (!done) btn(664, y, 100, 'Pour', () => {
          if (!pour(sin.id, i)) return;
          Sfx.play('potion-drink');
          if (runeOf(sin.id).lit) { Sfx.play('boss-phase'); this.cameras.main.shake(700, 0.01); this.cameras.main.flash(500, (sin.color >> 16) & 255, (sin.color >> 8) & 255, sin.color & 255); }
          this.open(sin);
        }, !have.length);
      });
      text(480, 446, 'Any size will do. What you pour stays poured.', 13, '#a89cc0');
    }
    btn(st.lit ? 610 : 480, 488, 200, 'Sail away (ESC)', () => this.shut());
    this.panel = { objs, sin, g };
  }

  private fight(sin: Sin): void {
    if (this.over) return;
    this.over = true;
    // The hold is counted into the purse first: nothing in it can be lost to the worm.
    this.bank();
    setTrip({ x: this.x, y: this.y, heading: this.heading, hull: this.hull, haul: 0, area: this.area, pos: this.pos, seed: this.seed });
    Sfx.play('roar');
    this.cameras.main.shake(600, 0.01);
    this.cameras.main.fadeOut(600, 0, 0, 0);
    this.cameras.main.once('camerafadeoutcomplete', () => fightSin(this, sin.id));
  }

  // ── Each frame ───────────────────────────────────────────────────────

  update(time: number, delta: number): void {
    if (!this.ship) return;
    const dt = Math.min(delta, 40) / 1000, t = time / 1000;
    if (!this.over && !this.panel) this.sail(dt);
    else this.v *= Math.pow(0.2, dt);
    for (const w of this.wake) w.t += dt;
    this.wake = this.wake.filter((w) => w.t < 2.2);
    this.ship.setPosition(this.x, this.y).setRotation(this.heading + Math.PI / 2 + (this.over ? this.ship.rotation - this.heading - Math.PI / 2 : 0));
    this.look();
    this.draw(t);
  }

  private look(): void { this.cameras.main.setScroll(Phaser.Math.Clamp(this.x + Math.cos(this.heading) * this.v * 0.35 - SW / 2, -200, W + 200 - SW), Phaser.Math.Clamp(this.y + Math.sin(this.heading) * this.v * 0.35 - SH / 2, -200, H + 200 - SH)); }

  /** A point of the sea in the ship's own terms: bow up, middle at 0. */
  private toShip(x: number, y: number): Pt { const a = -(this.heading + Math.PI / 2), dx = x - this.x, dy = y - this.y; return { x: dx * Math.cos(a) - dy * Math.sin(a), y: dx * Math.sin(a) + dy * Math.cos(a) }; }
  private fromShip(p: Pt): Pt { const a = this.heading + Math.PI / 2; return { x: this.x + p.x * Math.cos(a) - p.y * Math.sin(a), y: this.y + p.x * Math.sin(a) + p.y * Math.cos(a) }; }

  private sail(dt: number): void {
    const k = this.keys, S = this.stats, ptr = this.input.activePointer;
    let go = (k.W.isDown || k.UP.isDown ? 1 : 0) - (k.S.isDown || k.DOWN.isDown ? 0.45 : 0), turn = (k.D.isDown || k.RIGHT.isDown ? 1 : 0) - (k.A.isDown || k.LEFT.isDown ? 1 : 0);
    const cam = this.cameras.main, mx = ptr.worldX, my = ptr.worldY;
    if (ptr.leftButtonDown() && !go && !turn && my - cam.scrollY < SH - 50) {
      const off = Phaser.Math.Angle.Wrap(Math.atan2(my - this.y, mx - this.x) - this.heading);
      turn = Phaser.Math.Clamp(off * 3, -1, 1); go = Math.abs(off) < 1.9 ? 1 : 0.4;
    }
    this.v += (go * S.speed * 1.15 - this.v) * Math.min(1, dt * (go ? 1.1 : 0.6));
    this.heading = Phaser.Math.Angle.Wrap(this.heading + turn * S.handling * 0.5 * (0.35 + 0.65 * Math.min(1, Math.abs(this.v) / 120)) * dt);
    this.x = Phaser.Math.Clamp(this.x + Math.cos(this.heading) * this.v * dt, 0, W);
    this.y = Phaser.Math.Clamp(this.y + Math.sin(this.heading) * this.v * dt, 0, H);
    this.flinch = Math.max(0, this.flinch - dt);
    if (Math.abs(this.v) > 30 && (!this.wake.length || this.wake[this.wake.length - 1].t > 0.09)) { const p = this.fromShip({ x: 0, y: this.deck.y1 }); this.wake.push({ x: p.x, y: p.y, t: 0, a: this.heading }); }

    // Land and stone do not move; the ship does.
    const long = this.deck.length / 2;
    const bump = (x: number, y: number, r: number): void => { const d = Math.hypot(this.x - x, this.y - y) || 1, min = r + long * 0.8; if (d < min) { this.x = x + (this.x - x) / d * min; this.y = y + (this.y - y) / d * min; this.v *= Math.pow(0.02, dt); } };
    this.near = null;
    for (const i of this.isles) {
      bump(i.x, i.y, ISLE_R);
      if (Math.hypot(this.x - i.x, this.y - i.y) > ISLE_R + long + 90) continue;
      const open = routeOpen(i.def.id);
      this.near = open ? { label: `E: land at ${i.def.name}`, run: () => this.land(i.def) } : { label: `The storm round ${i.def.name} will not let you in yet`, run: () => Sfx.play('ui-denied') };
    }
    for (const s of SINS) {
      const x = s.at.x * W, y = s.at.y * H;
      bump(x, y, 62);
      if (Math.hypot(this.x - x, this.y - y) < RUNE_REACH + long) this.near = { label: runeOf(s.id).seen ? `E: ${s.name}` : 'E: look at the stone', run: () => { this.v = 0; this.open(s); } };
    }

    // Everything adrift.
    const pull = 60 + Math.min(2, S.nets) * 60;
    for (const h of this.things) {
      const dx = h.x - this.x, dy = h.y - this.y;
      if (h.gone || Math.abs(dx) > 700 || Math.abs(dy) > 700) continue;
      const p = this.toShip(h.x, h.y), d = this.deck.dist(p.x, p.y);
      if (h.kind === 'crate' || h.kind === 'barrel') {
        if (S.nets && d < pull) { const q = Math.hypot(dx, dy) || 1; h.x -= dx / q * 190 * dt; h.y -= dy / q * 190 * dt; }
        if (d > 22) continue;
        h.gone = true;
        if (h.kind === 'crate') { const n = Math.round((10 + Math.random() * 14) * S.hold); this.haul += n; this.float(h.x, h.y, `+${n} 🪙`, '#ffd27a'); Sfx.play('money'); }
        else { this.hull = Math.min(S.hull, this.hull + 1); this.float(h.x, h.y, '+1 hull', '#9dffb0'); Sfx.play('heal'); }
      } else if (d < h.r * 0.85) { this.smash(h); this.hit(h.kind === 'reef' ? 2 : 1); }
    }
    this.things = this.things.filter((h) => !h.gone);

    // The guns see to whatever is ahead, one mark each.
    const marks = this.things.filter((h) => (h.kind === 'rock' || h.kind === 'mine' || h.kind === 'reef') && Math.hypot(h.x - this.x, h.y - this.y) < RANGE)
      .sort((a, b) => this.worry(a) - this.worry(b));
    this.deck.fits('cannon').forEach((p, i) => {
      const gun = this.guns[i], m = marks[i % Math.max(1, Math.min(marks.length, 3))];
      gun.cd -= dt;
      if (!m) return;
      const to = this.toShip(m.x, m.y);
      gun.ang = Phaser.Math.Angle.RotateTo(gun.ang, Math.atan2(to.y - p.y, to.x - p.x), dt * 6);
      if (gun.cd > 0) return;
      const o = this.fromShip(p), a = Math.atan2(m.y - o.y, m.x - o.x);
      this.balls.push({ x: o.x, y: o.y, vx: Math.cos(a) * 560, vy: Math.sin(a) * 560, life: 1 }); gun.cd = 1.5;
      Sfx.play('fireball');
    });
    for (const b of this.balls) {
      b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
      const h = this.things.find((q) => !q.gone && q.kind !== 'crate' && q.kind !== 'barrel' && Math.hypot(q.x - b.x, q.y - b.y) < q.r + 6);
      if (h) { b.life = 0; h.hp -= 1.5; if (h.hp <= 0) this.smash(h, true); }
    }
    this.balls = this.balls.filter((b) => b.life > 0);

    // Nets fill and pumps run by themselves, but a net has to be dragged.
    if (S.nets && Math.abs(this.v) > 40) {
      this.netT -= dt * S.nets;
      if (this.netT <= 0) {
        this.netT = NET_SECS;
        const isle = this.isles.find((i) => !i.def.pinnacle && Math.hypot(i.x - this.x, i.y - this.y) < 1500), f = netCatch(isle?.def.id ?? null), p = this.fromShip({ x: 0, y: this.deck.y1 + 30 });
        this.float(p.x, p.y, `🎣 ${f.name}`, '#bfe8ff'); Sfx.play('splash');
      }
    }
    const pump = Save.S().boat.upgrades.pump ?? 0;
    if (pump && this.hull < S.hull) { this.pumpT += dt; if (this.pumpT > 16 - pump * 5) { this.pumpT = 0; this.hull++; } }
  }

  /** How much a thing is in the way: near and ahead first. */
  private worry(h: Thing): number { const d = Math.hypot(h.x - this.x, h.y - this.y); return d * (1.6 - Math.cos(Math.atan2(h.y - this.y, h.x - this.x) - this.heading)); }

  private smash(h: Thing, shot = false): void {
    h.gone = true;
    Sfx.play(h.kind === 'mine' ? 'explosion-large' : 'stone-slam');
    const c = this.add.circle(h.x, h.y, h.r + (h.kind === 'mine' ? 50 : 12), 0xffe8c0, 0.5).setScale(0.3).setDepth(15);
    this.tweens.add({ targets: c, scale: 1, alpha: 0, duration: 320, onComplete: () => c.destroy() });
    if (shot && h.kind !== 'mine' && Math.random() < (h.kind === 'reef' ? 0.9 : 0.35)) this.things.push({ kind: 'crate', x: h.x, y: h.y, r: 13, hp: 1, seed: h.seed });
  }

  // ── Drawing ──────────────────────────────────────────────────────────

  private draw(t: number): void {
    const cam = this.cameras.main, sx = cam.scrollX, sy = cam.scrollY, g = this.gSea;
    // The further from any isle, the darker the water, and near a stone it takes the stone's colour.
    const land = Math.min(...this.isles.map((i) => Math.hypot(i.x - this.x, i.y - this.y))), deep = Phaser.Math.Clamp((land - 500) / 1500, 0, 1);
    const stone = [...SINS].sort((a, b) => Math.hypot(a.at.x * W - this.x, a.at.y * H - this.y) - Math.hypot(b.at.x * W - this.x, b.at.y * H - this.y))[0], sd = Math.hypot(stone.at.x * W - this.x, stone.at.y * H - this.y), hum = Phaser.Math.Clamp(1 - sd / 1100, 0, 1);
    const mix = (a: number, b: number, k: number): number => [16, 8, 0].reduce((n, s) => n | (Math.round(((a >> s) & 255) + (((b >> s) & 255) - ((a >> s) & 255)) * k) << s), 0);
    g.clear();
    g.fillStyle(mix(mix(0x1e5876, 0x0c2036, deep), stone.color, hum * 0.16), 1); g.fillRect(0, 0, SW, SH);
    const mod = (a: number, m: number): number => ((a % m) + m) % m;
    for (let row = 0; row < 13; row++) {
      const y = mod(row * 58 - sy, 58 * 13) - 40, wy = y + sy;
      g.lineStyle(2, 0xbfe2f4, 0.12); g.beginPath();
      for (let x = 0; x <= SW; x += 24) { const yy = y + Math.sin((x + sx) * 0.013 + t * 0.9 + wy * 0.02) * 8; if (x) g.lineTo(x, yy); else g.moveTo(x, yy); }
      g.strokePath();
    }
    for (let i = 0; i < 46; i++) { const x = mod(i * 211 - sx, SW + 60) - 30, y = mod(i * 137 - sy, SH + 60) - 30, k = (t * 0.5 + i * 0.31) % 1; g.fillStyle(0xffffff, 0.26 * Math.sin(k * Math.PI)); g.fillEllipse(x, y, 10 + k * 14, 3); }

    const o = this.gThings;
    o.clear();
    for (const w of this.wake) { const k = w.t / 2.2, hw = this.deck.halfBeam * (0.8 + k * 1.3), nx = -Math.sin(w.a), ny = Math.cos(w.a); o.fillStyle(0xffffff, 0.3 * (1 - k)); o.fillCircle(w.x + nx * hw, w.y + ny * hw, 5 * (1 - k) + 2); o.fillCircle(w.x - nx * hw, w.y - ny * hw, 5 * (1 - k) + 2); o.fillStyle(0xffffff, 0.14 * (1 - k)); o.fillCircle(w.x, w.y, 9 + k * 8); }
    const seen = (x: number, y: number, r: number): boolean => x > sx - r && x < sx + SW + r && y > sy - r && y < sy + SH + r;
    for (const h of this.things) if (seen(h.x, h.y, 80)) drawThing(o, h, t);
    for (const s of SINS) { const x = s.at.x * W, y = s.at.y * H; if (seen(x, y, 260)) drawStone(o, s, x, y, 1.25, !!Save.S().runes[s.id]?.lit, t, true); }
    for (const i of this.isles) if (!routeOpen(i.def.id) && seen(i.x, i.y, 420)) for (let k = 0; k < 26; k++) { const a = k * 0.242 + t * 0.12 * (k % 2 ? 1 : 0.7), r = ISLE_R * (0.75 + 0.42 * ((k * 0.37) % 1)); o.fillStyle(k % 3 ? 0x2a2c3a : 0x4a4c60, 0.55); o.fillEllipse(i.x + Math.cos(a) * r, i.y + Math.sin(a) * r, 170, 96); }

    this.gRig.clear();
    this.deck.drawFits(this.gRig, t, { accent: this.accent, aim: (p) => { const c = this.deck.fits('cannon'), i = c.findIndex((q) => q.x === p.x && q.y === p.y); return this.guns[i]?.ang ?? -Math.PI / 2; } });
    for (const n of this.deck.fits('net')) drawTrail(this.gRig, { x: n.x, y: Math.max(n.y + 4, this.deck.y1 - 3) }, 52, 17, t, 1 - this.netT / NET_SECS);
    this.ship.setAlpha(this.over ? this.ship.alpha : this.flinch > 0 ? 0.65 + 0.35 * Math.sin(t * 40) : 1);

    const a = this.gAir;
    a.clear();
    for (const b of this.balls) { a.fillStyle(this.accent, 0.4); a.fillCircle(b.x, b.y, 8); a.fillStyle(0xffffff, 1); a.fillCircle(b.x, b.y, 3.5); }
    this.drawHud(t, stone, sd);
  }

  private drawHud(t: number, stone: Sin, sd: number): void {
    const g = this.gHud, S = this.stats;
    g.clear();
    this.prompt.setText(this.over || this.panel ? '' : this.near?.label ?? '');
    g.fillStyle(0x0a1622, 0.88); g.fillRoundedRect(12, 560, 250, 68, 10);
    const pip = Math.min(18, 226 / S.hull);
    for (let i = 0; i < S.hull; i++) { g.fillStyle(i < this.hull ? 0x8ad8a0 : 0x3a2a2a, 1); g.fillRoundedRect(24 + i * pip, 608, pip - Math.min(4, pip * 0.25), 11, 3); }
    this.info.setText(`Hull ${Math.max(0, this.hull)}/${S.hull}    Hold ${this.haul} 🪙\n${Math.round(Math.abs(this.v))} knots`).setLineSpacing(-1).setAlign('left').setFontSize(14);

    // The chart: isles, stones already seen, and you.
    const mw = 188, mh = mw * H / W, mx = SW - mw - 14, my = 14, X = (x: number): number => mx + x / W * mw, Y = (y: number): number => my + y / H * mh;
    g.fillStyle(0x0a1622, 0.82); g.fillRoundedRect(mx - 5, my - 5, mw + 10, mh + 10, 8); g.lineStyle(1.5, 0x6ac8ff, 0.6); g.strokeRoundedRect(mx - 5, my - 5, mw + 10, mh + 10, 8);
    for (const i of this.isles) { const open = routeOpen(i.def.id); g.fillStyle(open ? i.def.color : 0x4a4c60, 1); g.fillCircle(X(i.x), Y(i.y), i.def.pinnacle ? 4 : 6); g.lineStyle(1, 0x000000, 0.6); g.strokeCircle(X(i.x), Y(i.y), i.def.pinnacle ? 4 : 6); }
    for (const s of SINS) {
      const st = Save.S().runes[s.id];
      if (!st?.seen) continue;
      const x = X(s.at.x * W), y = Y(s.at.y * H);
      g.fillStyle(s.color, 1); g.fillPoints([{ x, y: y - 6 }, { x: x + 4, y }, { x, y: y + 6 }, { x: x - 4, y }] as Phaser.Geom.Point[], true);
      if (st.slain) { g.lineStyle(1.5, 0xffffff, 1); g.lineBetween(x - 4, y - 4, x + 4, y + 4); g.lineBetween(x + 4, y - 4, x - 4, y + 4); }
      else if (st.lit) { g.lineStyle(1.2, 0xffffff, 0.5 + 0.5 * Math.sin(t * 5)); g.strokeCircle(x, y, 8); }
    }
    const px = X(this.x), py = Y(this.y), c = Math.cos(this.heading), s = Math.sin(this.heading);
    g.fillStyle(0xffffff, 1); g.fillTriangle(px + c * 7, py + s * 7, px - c * 4 - s * 4, py - s * 4 + c * 4, px - c * 4 + s * 4, py - s * 4 - c * 4);

    // A stone nobody has found yet pulls at the edge of the screen.
    const found = !!Save.S().runes[stone.id]?.seen;
    this.whisper.setText(!found && sd < HUM && sd > 420 && !this.panel ? 'Something hums under the water' : '').setAlpha(0.6 + 0.3 * Math.sin(t * 2.4));
    if (!found && sd < HUM && sd > 420 && !this.panel) {
      const a = Math.atan2(stone.at.y * H - this.y, stone.at.x * W - this.x), x = SW / 2 + Math.cos(a) * 250, y = SH / 2 + Math.sin(a) * 210, k = 0.4 + 0.6 * (1 - sd / HUM), q = 13 + Math.sin(t * 5) * 2;
      g.fillStyle(stone.color, k); g.fillTriangle(x + Math.cos(a) * q, y + Math.sin(a) * q, x + Math.cos(a + 2.5) * q, y + Math.sin(a + 2.5) * q, x + Math.cos(a - 2.5) * q, y + Math.sin(a - 2.5) * q);
      g.lineStyle(2, stone.color, k * 0.6); g.strokeCircle(x, y, q + 6 + (t * 14) % 12);
    }
  }

  /** An isle from above, drawn once: shoals, a beach, the land in its own colour, a peak, and a jetty. */
  private drawIsle(d: IsleDef, x: number, y: number): void {
    const g = this.add.graphics().setDepth(-50), r = mulberry(d.id.length * 977 + d.color), f = Array.from({ length: 7 }, () => r() * Math.PI * 2);
    const blob = (R: number, ox = 0, oy = 0): Phaser.Geom.Point[] => Array.from({ length: 60 }, (_, i) => { const a = i / 60 * Math.PI * 2, q = R * (1 + 0.07 * Math.sin(a * 3 + f[0]) + 0.05 * Math.sin(a * 5 + f[1]) + 0.03 * Math.sin(a * 9 + f[2])); return new Phaser.Geom.Point(x + ox + Math.cos(a) * q, y + oy + Math.sin(a) * q); });
    const col = Phaser.Display.Color.ValueToColor(d.color), dk = (n: number): number => col.clone().darken(n).color, lt = (n: number): number => col.clone().lighten(n).color;
    for (const [R, c, a] of [[1.28, 0x7ad8e8, 0.12], [1.14, 0xa8f0f0, 0.2], [1.02, 0xffffff, 0.45], [0.98, d.pinnacle ? 0x2a2438 : 0xe8d4a0, 1], [0.86, dk(35), 1], [0.8, dk(18), 1]] as const) { g.fillStyle(c, a); g.fillPoints(blob(ISLE_R * R), true); }
    for (let i = 0; i < 70; i++) { const a = r() * Math.PI * 2, q = Math.sqrt(r()) * ISLE_R * 0.72, s = 7 + r() * 13, px = x + Math.cos(a) * q, py = y + Math.sin(a) * q; g.fillStyle(0x000000, 0.18); g.fillEllipse(px + 4, py + s * 0.8, s * 2, s); g.fillStyle(r() > 0.5 ? dk(28) : lt(8), 1); g.fillCircle(px, py, s); g.fillStyle(lt(24), 0.5); g.fillCircle(px - s * 0.3, py - s * 0.35, s * 0.4); }
    const ph = d.pinnacle ? 210 : 104, pw = d.pinnacle ? 46 : 84;
    g.fillStyle(0x000000, 0.25); g.fillEllipse(x + 22, y + 34, pw * 2.4, 52);
    g.fillStyle(dk(40), 1); g.fillTriangle(x - pw, y + 30, x + pw, y + 30, x, y - ph); g.fillStyle(dk(10), 1); g.fillTriangle(x - pw, y + 30, x + pw * 0.12, y + 30, x, y - ph); g.fillStyle(d.pinnacle ? 0xc9b0ff : 0xffffff, 0.9); g.fillTriangle(x - pw * 0.24, y - ph * 0.68, x + pw * 0.24, y - ph * 0.68, x, y - ph);
    const jx = x, jy = y + ISLE_R * 0.9;
    g.fillStyle(0x4a3018, 1); g.fillRect(jx - 13, jy, 26, 64); g.fillRect(jx - 40, jy + 52, 80, 16); for (let i = 0; i < 6; i++) { g.lineStyle(1.5, 0x8a6238, 1); g.lineBetween(jx - 13, jy + 5 + i * 9, jx + 13, jy + 5 + i * 9); }
    this.add.text(x, y + ISLE_R * 0.56, d.name, { fontFamily: FONT_DISPLAY, fontSize: '24px', color: '#ffffff', stroke: '#000', strokeThickness: 6 }).setOrigin(0.5).setDepth(5);
  }
}

function drawThing(g: G, h: Thing, t: number): void {
  const bob = Math.sin(t * 2 + h.seed) * 2, { x, r } = h, y = h.y + (h.kind === 'rock' || h.kind === 'reef' ? 0 : bob);
  g.fillStyle(0xffffff, 0.22); g.fillEllipse(x, y + r * 0.5, r * 2.7 + bob * 2, r * 1.5);
  if (h.kind === 'rock' || h.kind === 'reef') {
    const n = h.kind === 'reef' ? 4 : 1;
    for (let i = 0; i < n; i++) {
      const a = i * 1.7 + h.seed, px = x + (n > 1 ? Math.cos(a) * r * 0.5 : 0), py = y + (n > 1 ? Math.sin(a) * r * 0.35 : 0), q = n > 1 ? r * 0.55 : r;
      const pts = (k: number, oy = 0): Phaser.Geom.Point[] => Array.from({ length: 8 }, (_, j) => { const b = j / 8 * Math.PI * 2, w = q * k * (0.82 + 0.26 * Math.abs(Math.sin(h.seed + j * 2.3 + i))); return new Phaser.Geom.Point(px + Math.cos(b) * w, py + oy + Math.sin(b) * w * 0.85); });
      g.fillStyle(0x20242c, 1); g.fillPoints(pts(1.1, 3), true); g.fillStyle(n > 1 ? 0x6a5a5e : 0x5a626e, 1); g.fillPoints(pts(1), true); g.fillStyle(n > 1 ? 0xb88a8a : 0x8e98a6, 1); g.fillPoints(pts(0.6, -q * 0.22), true); g.fillStyle(0xffffff, 0.25); g.fillEllipse(px - q * 0.2, py - q * 0.42, q * 0.5, q * 0.2);
    }
  } else if (h.kind === 'mine') {
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + h.seed; g.lineStyle(4, 0x2a2a32, 1); g.lineBetween(x, y, x + Math.cos(a) * r * 1.4, y + Math.sin(a) * r * 1.4); g.fillStyle(0x8a8a96, 1); g.fillCircle(x + Math.cos(a) * r * 1.4, y + Math.sin(a) * r * 1.4, 2.4); }
    g.fillStyle(0x17171d, 1); g.fillCircle(x, y, r + 1.5); g.fillStyle(0x3c3c48, 1); g.fillCircle(x, y, r); g.fillStyle(0xff3a2a, 0.55 + 0.45 * Math.sin(t * 6 + h.seed)); g.fillCircle(x, y, 4.5); g.fillStyle(0xffffff, 0.35); g.fillCircle(x - 4, y - 5, 3);
  } else if (h.kind === 'crate') {
    g.fillStyle(0x3a2410, 1); g.fillRect(x - r, y - r, r * 2, r * 2); g.fillStyle(0xa8743a, 1); g.fillRect(x - r + 2, y - r + 2, r * 2 - 4, r * 2 - 4); g.lineStyle(3, 0x6a4420, 1); g.lineBetween(x - r + 3, y - r + 3, x + r - 3, y + r - 3); g.strokeRect(x - r + 3, y - r + 3, r * 2 - 6, r * 2 - 6); g.fillStyle(0xffd24a, 1); g.fillCircle(x, y, 4); g.fillStyle(0xfff4b0, 1); g.fillCircle(x - 1, y - 1, 1.6);
  } else {
    g.fillStyle(0x2a180a, 1); g.fillCircle(x, y, r + 1.5); g.fillStyle(0x8a5a2e, 1); g.fillCircle(x, y, r); g.lineStyle(2.5, 0x9aa0aa, 1); g.strokeCircle(x, y, r * 0.75); g.lineStyle(3.5, 0x9dffb0, 1); g.lineBetween(x - 4, y, x + 4, y); g.lineBetween(x, y - 4, x, y + 4);
  }
}

/** Two or three strokes for each sin, in a square from −1 to 1. */
const GLYPHS: Record<Sin['id'], [number, number][][]> = {
  wrath: [[[-0.7, 0.8], [0, -0.9], [0.7, 0.8]], [[-0.9, -0.2], [0, 0.35], [0.9, -0.2]]],
  sloth: [[[-0.7, -0.6], [0.7, -0.6], [-0.7, 0.6], [0.7, 0.6]]],
  envy: [[[-0.9, 0], [0, -0.6], [0.9, 0], [0, 0.6], [-0.9, 0]], [[0, -0.25], [0, 0.25]]],
  greed: [[[0.7, -0.7], [-0.7, -0.7], [-0.7, 0.7], [0.7, 0.7], [0.7, 0], [0, 0]]],
  lust: [[[0, 0.9], [-0.8, -0.1], [-0.45, -0.7], [0, -0.3], [0.45, -0.7], [0.8, -0.1], [0, 0.9]]],
  pride: [[[-0.8, 0.6], [-0.8, -0.6], [-0.35, 0], [0, -0.8], [0.35, 0], [0.8, -0.6], [0.8, 0.6], [-0.8, 0.6]]],
  gluttony: [[[-0.8, -0.5], [-0.4, 0.7], [0.4, 0.7], [0.8, -0.5]], [[-0.8, -0.5], [-0.4, -0.1], [0, -0.5], [0.4, -0.1], [0.8, -0.5]]],
};
/** A rune stone: a leaning black slab on its own rock, dead grey until it is fed, then lit from inside. */
function drawStone(g: G, s: Sin, x: number, y: number, k: number, lit: boolean, t: number, sea = false): void {
  const P = (u: number, v: number): Phaser.Geom.Point => new Phaser.Geom.Point(x + u * k, y + v * k), pulse = lit ? 0.75 + 0.25 * Math.sin(t * 2.6) : 0.3;
  if (sea) {
    for (let i = 0; i < 3; i++) { const q = (t * 0.22 + i / 3) % 1; g.lineStyle(2.5, s.color, (lit ? 0.6 : 0.25) * (1 - q)); g.strokeEllipse(x, y + 42 * k, (90 + q * 220) * k, (40 + q * 110) * k); }
    // What is under it, going round.
    if (lit) for (let i = 0; i < 22; i++) { const a = t * 0.5 - i * 0.13; g.fillStyle(0x000000, 0.3); g.fillCircle(x + Math.cos(a) * 150 * k, y + 40 * k + Math.sin(a) * 82 * k, (17 - i * 0.6) * k); }
    g.fillStyle(0xffffff, 0.3); g.fillEllipse(x, y + 46 * k, 118 * k, 44 * k);
  }
  g.fillStyle(0x23242c, 1); g.fillPoints([P(-52, 48), P(-36, 26), P(38, 24), P(54, 46), P(24, 62), P(-28, 62)], true); g.fillStyle(0x3c3e4a, 1); g.fillPoints([P(-40, 42), P(-30, 28), P(32, 27), P(40, 40), P(10, 48)], true);
  if (lit) { g.fillStyle(s.color, 0.13 * pulse); g.fillCircle(x, y - 10 * k, 78 * k); g.fillStyle(s.color, 0.16 * pulse); g.fillCircle(x, y - 10 * k, 56 * k); }
  g.fillStyle(0x0c0c12, 1); g.fillPoints([P(-31, 42), P(-26, -52), P(6, -76), P(30, -46), P(29, 42)], true); g.fillStyle(0x2c2c3a, 1); g.fillPoints([P(-26, 39), P(-21, -49), P(5, -69), P(16, -48), P(17, 39)], true); g.fillStyle(0x1c1c26, 1); g.fillPoints([P(17, 39), P(16, -48), P(5, -69), P(26, -44), P(25, 39)], true);
  g.fillStyle(0x4a7a5a, 0.8); g.fillEllipse(x - 18 * k, y + 37 * k, 18 * k, 7 * k); g.fillEllipse(x + 10 * k, y + 39 * k, 22 * k, 6 * k);
  for (const [w, c, a] of [[lit ? 9 : 4.5, lit ? s.color : 0x000000, lit ? 0.35 * pulse : 0.6], [3.2, lit ? s.color : mixGrey(s.color), lit ? 1 : 0.85], [1.2, 0xffffff, lit ? pulse : 0]] as const) for (const line of GLYPHS[s.id]) for (let i = 1; i < line.length; i++) { g.lineStyle(w * k, c, a); const p = P(-4 + line[i - 1][0] * 15, -14 + line[i - 1][1] * 21), q = P(-4 + line[i][0] * 15, -14 + line[i][1] * 21); g.lineBetween(p.x, p.y, q.x, q.y); }
}
const mixGrey = (c: number): number => [16, 8, 0].reduce((n, s) => n | (Math.round(((c >> s) & 255) * 0.4 + 60) << s), 0);
