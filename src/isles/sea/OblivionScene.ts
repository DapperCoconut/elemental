import Phaser from 'phaser';
import { Music, Sfx } from '../../audio';
import { findElementDef } from '../../data/ElementRoster';
import { bottleName, getPotion } from '../../potions/PotionDefs';
import { drawBottle } from '../../potions/PotionArt';
import { earned } from '../../potions/PotionSave';
import { can } from '../../skills/Ladders';
import { xpOn } from '../../skills/Lists';
import { xpAt } from '../../skills/Materials';
import { deed } from '../../skills/Deeds';
import { listOf, pay } from '../../skills/Pay';
import { addMat, gain, keep, matCount, SK, tool } from '../../skills/Skills';
import { Currents } from '../../skills/seafaring/Currents';
import { drawSailor } from '../../skills/seafaring/GulperArt';
import { Gulpers } from '../../skills/seafaring/Gulpers';
import { enrich, flotsam } from '../../skills/seafaring/Haul';
import { IsletPart } from '../../skills/seafaring/IsletPart';
import { ISLETS } from '../../skills/seafaring/Islets';
import { type Dot, type Foe, gap, type SeaPart } from '../../skills/seafaring/Parts';
import { Powers } from '../../skills/seafaring/Powers';
import { SeaChart } from '../../skills/seafaring/SeaChart';
import { SeaHud } from '../../skills/seafaring/SeaHud';
import { Cargo, Races } from '../../skills/seafaring/Trade';
import { CREW, deliver } from '../../skills/seafaring/TradeRules';
import { isWater, maySail, nearestIsle, SEA_H as H, SEA_W as W, seaAt, shutOut, SIDE_SEAS, tierAt } from '../../skills/seafaring/Waters';
import { Weather } from '../../skills/seafaring/Weather';
import { Wrecks } from '../../skills/seafaring/Wrecks';
import { yardOf } from '../../skills/seafaring/Yards';
import { FONT_DISPLAY, FONT_UI } from '../../ui';
import { mulberry } from '../art/IsleArt';
import { courtOfArea, getArea, isleOf, ISLES, PINNACLE, routeOpen } from '../IslesRegistry';
import * as Save from '../IslesSave';
import type { IsleDef, Pt } from '../IslesTypes';
import { woodButton, type WoodButton } from '../world/IslesUi';
import { netCatch, NET_SECS } from './Nets';
import { bottlesFor, fightSin, getTrip, pour, runeOf, setTrip, Sin, SINS } from './Runes';
import { drawIsle, drawStone, drawThing, ISLE_R, type Kind, type Thing } from './SeaArt';
import { BLUEPRINTS, blueprintCells, ShipCells, shipFaults, shipStats, ShipStats, wreck } from './ShipBlocks';
import { drawTrail, ShipDeck } from './ShipDeck';

/**
 * The Seas of Oblivion: open ocean, steered by hand. This is the ship, the water, what drifts in it and the seven rune stones. Everything
 * else out here is a `SeaPart` (`src/skills/seafaring/`): currents, wrecks, Gulpers, weather, islands, trade. Each gets its frame from `sail`,
 * puts a word under the bow with `offer`, and pays through `award`.
 *
 * The camera is moved by hand: this game's canvas is twice the size its code sees, which Phaser's own follow gets wrong.
 */

const SW = 960, SH = 640;
/** How big a block of the ship is out here. */
const CELL = 20;
const RUNE_REACH = 200;
/** A stone can be felt from this far off. */
const HUM = 2200;
const RANGE = 440, SPEAR = 380, SPEAR_CD = 0.85;
const HOUR = 3600_000;

interface Ball { x: number; y: number; vx: number; vy: number; life: number }
/** A harpoon out on its line: at a foe, or at something worth pulling in. */
interface Spear { x: number; y: number; to: { x: number; y: number }; foe?: Foe; thing?: Thing; back: boolean; t: number }
interface Drop { x: number; y: number; vx: number; vy: number; t: number; life: number; c: number; r: number }
type G = Phaser.GameObjects.Graphics;

export class OblivionScene extends Phaser.Scene {
  // What the parts of the sea work with.
  x = 0; y = 0;
  /** Which way she points; 0 is to the right. */
  heading = 0;
  v = 0;
  hull = 1;
  haul = 0;
  /** Seconds, by the scene's clock. */
  t = 0;
  seed = 1;
  cells!: ShipCells;
  stats!: ShipStats;
  deck!: ShipDeck;
  things: Thing[] = [];
  isles: { def: IsleDef; x: number; y: number }[] = [];
  /** What has been emptied, sunk or finished on this trip, by id. */
  done = new Set<string>();
  /** Back from a worm: nothing is put in front of her a second time. */
  returned = false;
  /** Whose quay she left from, if it was one. */
  court: string | undefined;
  /** Water pushing at her this frame, and how much faster than her sails she goes. Parts add to both. */
  push: Pt = { x: 0, y: 0 };
  boost = 1;
  /** She does not move: a cable is down, a line is out, a race is about to start. */
  anchored = false;
  wrecks!: Wrecks; gulpers!: Gulpers; weather!: Weather; powers!: Powers; currents!: Currents; islets!: IsletPart; races!: Races; cargo!: Cargo;
  private parts: SeaPart[] = [];
  private hud!: SeaHud;
  chart!: SeaChart;
  qText!: Phaser.GameObjects.Text;

  private flinch = 0;
  private balls: Ball[] = [];
  private shells: Ball[] = [];
  private spear: Spear | null = null;
  private spearAt = 0;
  private sprays: Drop[] = [];
  private pops: { x: number; y: number; t: number }[] = [];
  private wake: { x: number; y: number; t: number; a: number }[] = [];
  private guns: { cd: number; ang: number }[] = [];
  private netT = NET_SECS;
  private pumpT = 0;
  private gateAt = -9;
  private over = false;
  private panel: { objs: { destroy(): void }[]; sin: Sin; g: G } | null = null;
  private near: { label: string; run: () => void; prio: number } | null = null;
  private towArmed = 0;
  private accent = 0xff7a2f;
  private gSea!: G; private gThings!: G; private gAir!: G; private gSky!: G; private gHud!: G; private gTop!: G; private gRig!: G;
  private ship!: Phaser.GameObjects.Container;
  private whisper!: Phaser.GameObjects.Text;
  private tow!: WoodButton;
  private keys!: Record<'W' | 'A' | 'S' | 'D' | 'UP' | 'LEFT' | 'DOWN' | 'RIGHT' | 'SPACE' | 'E', Phaser.Input.Keyboard.Key>;
  private start: { area?: string; pos?: Pt } = {};
  area = 'emberport';
  private pos: Pt = { x: -1, y: -1 };
  /** Keys and clicks since the last frame, for a line that is out. */
  private struck = false; private backed = false;

  constructor() { super('OblivionScene'); }

  init(d: { area?: string; pos?: Pt }): void {
    this.start = d ?? {};
    this.over = false; this.panel = null; this.near = null; this.v = 0; this.t = 0; this.flinch = 0; this.balls = []; this.shells = []; this.sprays = []; this.pops = []; this.spear = null; this.spearAt = 0; this.wake = []; this.netT = NET_SECS; this.pumpT = 0; this.towArmed = 0;
    this.gateAt = -9; this.push = { x: 0, y: 0 }; this.boost = 1; this.anchored = false; this.parts = []; this.done = new Set(); this.struck = false; this.backed = false;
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
    this.returned = !!back;
    this.area = back?.area ?? this.start.area ?? s.area; this.pos = back?.pos ?? this.start.pos ?? s.pos;
    const yard = yardOf(courtOfArea(this.area)?.id);
    this.court = yard?.court;
    if (back) { this.x = back.x; this.y = back.y; this.heading = back.heading; this.hull = Math.min(this.stats.hull, back.hull); this.haul = back.haul; this.seed = back.seed; this.done = new Set(back.done ?? []); } else {
      const home = this.isles.find((i) => i.def.id === isleOf(this.area)) ?? this.isles[0], out = Math.atan2(H / 2 - home.y, W / 2 - home.x);
      this.x = home.x + Math.cos(out) * (ISLE_R + 190); this.y = home.y + Math.sin(out) * (ISLE_R + 190);
      if (home.def.pinnacle) { this.x = home.x; this.y = home.y + ISLE_R + 190; }
      this.heading = out; this.hull = this.stats.hull; this.haul = 0; this.seed = Math.floor(Math.random() * 1e9);
      if (this.court === 'lodestar') { SK().left['lodestar:sail'] = Date.now(); keep(); }
      s.stats.voyages++; Save.persist();
    }

    this.gSea = this.add.graphics().setDepth(-100).setScrollFactor(0);
    for (const i of this.isles) drawIsle(this, i.def, i.x, i.y);
    this.gThings = this.add.graphics().setDepth(0);
    this.deck = new ShipDeck(this.cells, CELL, 0, 0);
    const blocks = this.add.graphics();
    this.deck.drawBlocks(blocks, false);
    this.gRig = this.add.graphics();
    this.ship = this.add.container(this.x, this.y, [blocks, this.gRig]).setDepth(10);
    this.guns = this.deck.fits('cannon').map((_, i) => ({ cd: i * 0.3, ang: -Math.PI / 2 }));
    this.gAir = this.add.graphics().setDepth(20);
    this.gSky = this.add.graphics().setDepth(60).setScrollFactor(0);
    this.gHud = this.add.graphics().setDepth(100).setScrollFactor(0);
    this.gTop = this.add.graphics().setDepth(130).setScrollFactor(0);
    this.whisper = this.add.text(SW / 2, 62, '', { fontFamily: FONT_DISPLAY, fontSize: '16px', color: '#d8c8ff', stroke: '#000', strokeThickness: 4 }).setOrigin(0.5).setDepth(101).setScrollFactor(0);
    this.qText = this.add.text(0, 0, 'Q', { fontFamily: FONT_DISPLAY, fontSize: '20px', color: '#ffffff', stroke: '#000', strokeThickness: 4 }).setOrigin(0.5).setDepth(114).setScrollFactor(0).setVisible(false);
    this.hud = new SeaHud(this);
    this.chart = new SeaChart(this);

    // The wrecks come before whatever eats them, and the weather before whatever lives in it.
    this.scatter();
    this.powers = new Powers(this); this.weather = new Weather(this); this.currents = new Currents(this); this.wrecks = new Wrecks(this); this.gulpers = new Gulpers(this); this.islets = new IsletPart(this); this.cargo = new Cargo(this); this.races = new Races(this);
    this.parts = [this.currents, this.weather, this.islets, this.wrecks, this.races, this.gulpers, this.cargo, this.powers];

    this.tow = woodButton(this, SW - 92, SH - 26, 164, 30, 'Tow me home', () => {
      if (this.over || this.panel || this.chart.big) return;
      if (this.time.now < this.towArmed) { this.ashore(this.area, this.pos); return; }
      this.towArmed = this.time.now + 2500;
      this.tow.text.setText('Click again to go');
      this.time.delayedCall(2500, () => this.tow.text.active && this.tow.text.setText('Tow me home'));
    }, { depth: 102, fontSize: 13, accent: 0x6ac8ff });
    const kb = this.input.keyboard!, free = (): boolean => !this.over && !this.panel && !this.chart.big && !this.anchored;
    this.keys = kb.addKeys('W,A,S,D,UP,LEFT,DOWN,RIGHT,SPACE,E') as typeof this.keys;
    kb.on('keydown-E', () => { if (this.islets.busy) this.struck = true; else if (free()) this.near?.run(); });
    kb.on('keydown-SPACE', () => { if (this.islets.busy) this.struck = true; else if (free()) this.harpoon(); });
    kb.on('keydown-B', () => { if (free()) this.gulpers.throwChum(); });
    kb.on('keydown-Q', () => { if (free()) this.powers.use(); });
    kb.on('keydown-H', () => { if (free()) this.mend(); });
    kb.on('keydown-M', () => { if (!this.over && !this.panel && !this.anchored) { this.chart.toggle(); Sfx.play('ui-click'); } });
    kb.on('keydown-ESC', () => { if (this.chart.big) this.chart.toggle(false); else if (this.panel) this.shut(); else if (this.islets.busy) this.backed = true; else if (!this.wrecks.leave()) this.races.leave(); });
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => { if (this.islets.busy) { if (p.rightButtonDown()) this.backed = true; else this.struck = true; } });
    this.events.on('wake', () => { this.input.keyboard?.resetKeys(); this.cameras.main.fadeIn(300, 0, 0, 0); this.v = 0; Music.play(this.weather.here?.music ?? 'campaign'); });
    this.events.once('shutdown', () => this.events.off('wake'));
    if (!back) { this.say(['W A S D, or hold the mouse, to steer']); if (this.court) this.say([yard!.rule], '#ffe08a'); }
    this.cameras.main.fadeIn(350, 0, 0, 0);
    this.look();
  }

  // ── What the parts ask of her ────────────────────────────────────────

  get busy(): boolean { return !!this.wrecks?.busy || !!this.islets?.busy; }
  get quiet(): boolean { return this.busy || this.over || !!this.panel || !!this.races?.busy; }
  get ghostly(): boolean { return this.powers.ghost; }
  /** How good the needle is. An hour out of Lodestar it is better. */
  get compass(): number { return tool('compass') + (Date.now() - (SK().left['lodestar:sail'] ?? 0) < HOUR ? 2 : 0); }
  rng(k: number): () => number { return mulberry((this.seed + k * 7919) >>> 0); }
  /** Water, and nowhere near an isle, a stone or an island. */
  clear(x: number, y: number, pad: number): boolean {
    return isWater(x, y) && this.isles.every((i) => Math.hypot(i.x - x, i.y - y) > ISLE_R + pad + 40) && SINS.every((s) => Math.hypot(s.at.x * W - x, s.at.y * H - y) > 90 + pad) && ISLETS.every((i) => Math.hypot(i.x - x, i.y - y) > i.r + pad * 0.6 + 20);
  }
  inView(x: number, y: number, r: number): boolean { const c = this.cameras.main; return x > c.scrollX - r && x < c.scrollX + SW + r && y > c.scrollY - r && y < c.scrollY + SH + r; }
  isleNear(): string | undefined { const n = nearestIsle(this.x, this.y); return n.d < 1500 ? n.id : undefined; }
  hold(): boolean { return this.keys.SPACE.isDown || (this.input.activePointer.leftButtonDown()); }
  xp(n: number): void { gain('seafaring', n * xpOn(this.isleNear())); this.hud.glow = 1; }
  say(lines: readonly string[], color?: string): void { this.hud.say(lines, color); }
  title(name: string, sub: string, color: number, ms?: number): void { this.hud.title(name, sub, color, ms); }
  goalText(t: string, c: string | number): void { this.hud.goalText(t, typeof c === 'number' ? `#${c.toString(16).padStart(6, '0')}` : c); }
  bossText(t: string): void { this.hud.bossText(t); }
  offer(label: string, run: () => void, prio: number): void { if (!this.near || prio > this.near.prio) this.near = { label, run, prio }; }
  /** Paid, and seen coming aboard from where it was won. */
  award(tokens: readonly string[], x: number, y: number, o: { xp?: number } = {}): void {
    if (!tokens.length) return;
    const all = enrich(tokens, this.isleNear(), this.stats.hold);
    this.hud.fly(all, x, y);
    this.say([`+${listOf(pay(all))}`], '#ffe8b0');
    Sfx.play('ui-confirm', { volume: 0.5 });
    if (o.xp) this.xp(o.xp);
  }
  drop(kind: Kind, x: number, y: number, o: { tokens?: string[]; life?: number } = {}): void { if (isWater(x, y)) this.things.push({ kind, x, y, r: 13, hp: 1, seed: Math.floor(Math.random() * 999), ...(o.tokens ? { tokens: o.tokens } : {}), ...(o.life ? { until: this.t + o.life } : {}) }); }
  spray(x: number, y: number, n: number, color: number, speed: number): void { if (!this.inView(x, y, 200)) return; for (let i = 0; i < n && this.sprays.length < 420; i++) { const a = Math.random() * 6.283, v = speed * (0.3 + Math.random() * 0.7), life = 0.4 + Math.random() * 0.5; this.sprays.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.7 - speed * 0.35, t: 0, life, c: color, r: 2 + Math.random() * 3.4 }); } }
  burstCrate(x: number, y: number): void { this.pops.push({ x, y, t: 0 }); this.spray(x, y, 16, 0xffd24a, 210); this.spray(x, y, 14, 0xdff6ff, 180); }
  drawCrate(g: G, x: number, y: number, r: number, color: number): void { g.fillStyle(0x2a180a, 1); g.fillRect(x - r - 1.5, y - r - 1.5, r * 2 + 3, r * 2 + 3); g.fillStyle(color, 1); g.fillRect(x - r, y - r, r * 2, r * 2); g.lineStyle(2, 0x5a3a1c, 1); g.lineBetween(x - r, y - r, x + r, y + r); g.strokeRect(x - r + 1, y - r + 1, r * 2 - 2, r * 2 - 2); g.fillStyle(0xffffff, 0.3); g.fillRect(x - r, y - r, r * 2, 2); }
  foes(): Foe[] { return this.parts.flatMap((p) => p.foes?.() ?? []); }
  dots(): Dot[] { return this.parts.flatMap((p) => p.dots?.() ?? []); }
  /** Solid: the ship is put back at its edge. */
  bump(x: number, y: number, r: number): void {
    const d = Math.hypot(this.x - x, this.y - y) || 1, min = r + this.deck.length * 0.4;
    if (d < min) { this.x = x + (this.x - x) / d * min; this.y = y + (this.y - y) / d * min; this.v *= 0.94; }
  }
  /** A ball fired at her. */
  shell(x: number, y: number, a: number, v: number): void { this.shells.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 2.4 }); }
  /** Off the ship and onto an island. The sea waits. */
  goAshore(id: string): void {
    if (this.over) return;
    this.v = 0; this.haul && this.bank(); Sfx.play('whoosh');
    this.scene.launch('IslandScene', { id }); this.scene.sleep();
  }
  private mend(): void {
    if (this.hull >= this.stats.hull) return;
    if (!matCount('patch')) { this.say(['No Patch Kit. Any workbench makes three from Driftwood'], '#ffd9a0'); Sfx.play('ui-denied'); return; }
    addMat('patch', -1); this.hull = Math.min(this.stats.hull, this.hull + 3); Sfx.play('hammer-forge'); this.spray(this.x, this.y, 12, 0xd8b078, 120); this.say(['Hull +3'], '#9dffb0');
  }

  /** Rocks, mines and flotsam: the same for the whole trip, and clear of anywhere a ship has to be. */
  private scatter(): void {
    const r = mulberry(this.seed);
    this.things = [];
    const add = (kind: Kind, n: number, size: () => number, hp: (r: number) => number, b = { x0: 0, y0: 0, x1: W, y1: H }): void => {
      for (let i = 0; i < n; i++) { const x = b.x0 + r() * (b.x1 - b.x0), y = b.y0 + r() * (b.y1 - b.y0), rr = size(); if (this.clear(x, y, 200) && Math.hypot(this.x - x, this.y - y) > 380) this.things.push({ kind, x, y, r: rr, hp: hp(rr), seed: Math.floor(r() * 999) }); }
    };
    add('rock', 420, () => 16 + r() * 22, (q) => Math.ceil(q / 12));
    add('reef', 90, () => 44 + r() * 26, () => 7);
    add('mine', 90, () => 14, () => 1);
    add('crate', 190, () => 13, () => 1);
    add('barrel', 40, () => 12, () => 1);
    for (const s of SIDE_SEAS) { add('crate', 34, () => 13, () => 1, s.box); add('barrel', 8, () => 12, () => 1, s.box); if (s.id !== 'calm') add(s.id === 'dark' || s.id === 'squall' ? 'mine' : 'rock', 26, () => (s.id === 'dark' || s.id === 'squall' ? 14 : 22), () => 2, s.box); }
    // A little of it drifts out past the port: the first is aboard within ten seconds of leaving.
    if (!this.returned) for (let i = 0; i < 6; i++) { const d = 170 + i * 62, a = this.heading + Math.sin(i * 1.3) * 0.13; this.things.push({ kind: i === 4 ? 'barrel' : 'crate', x: this.x + Math.cos(a) * d, y: this.y + Math.sin(a) * d, r: 13, hp: 1, seed: i * 31 }); }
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
    if (n || note) this.title(note ?? 'Towed home', n ? `+${n} coins` : '', 0x9dffb0);
    this.cameras.main.fadeOut(900, 0, 0, 0);
    this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('IsleWorldScene', { area, pos }));
  }

  private land(def: IsleDef): void {
    const port = getArea(def.port), moor = port?.pois.find((p) => p.kind === 'mooring'), at = moor && 'at' in moor ? moor.at : port?.spawn ?? { x: -1, y: -1 };
    const first = !Save.S().waystones.includes(def.port);
    Save.touchWaystone(def.port);
    this.say(deliver(`isle:${def.id}`), '#ffe08a');
    this.ashore(def.port, at, first ? `${def.name}: first landing` : def.name);
  }

  hit(n: number): void {
    if (this.flinch > 0 || this.over || this.ghostly) return;
    this.flinch = 1; this.hull -= n; this.v *= 0.25;
    this.cameras.main.shake(200, 0.008); Sfx.play('hit-heavy'); this.spray(this.x, this.y, 14, 0xc89a6a, 200);
    if (this.hull > 0) return;
    if (this.powers.rise()) { this.hull = Math.max(1, Math.ceil(this.stats.hull / 2)); this.flinch = 2.5; return; }
    this.over = true; this.wrecks.leave(); this.chart.toggle(false);
    const s = Save.S(), lost = wreck(s.boat);
    s.stats.sunk++; Save.persist(); setTrip(null);
    Sfx.play('defeat');
    this.tweens.add({ targets: this.ship, alpha: 0, scale: 0.7, angle: this.ship.angle + 40, duration: 1500 });
    this.time.delayedCall(1300, () => {
      const g = this.add.graphics().setDepth(200).setScrollFactor(0);
      g.fillStyle(0x08121c, 0.94); g.fillRoundedRect(220, 200, 520, 240, 14); g.lineStyle(2, 0x6ac8ff, 1); g.strokeRoundedRect(220, 200, 520, 240, 14);
      const t = (y: number, size: number, str: string, c: string) => this.add.text(SW / 2, y, str, { fontFamily: size > 20 ? FONT_DISPLAY : FONT_UI, fontSize: `${size}px`, color: c, align: 'center', lineSpacing: 6 }).setOrigin(0.5).setDepth(201).setScrollFactor(0);
      t(242, 34, 'SUNK', '#ff8a7a');
      t(314, 16, `${this.haul} coins in the hold went down with her. All else you found is safe.\n${lost} blocks are gone. The rest was towed back to port.\nThe shipwright patches her with Driftwood and Ship's Iron.`, '#e8f4ff');
      const go = () => this.scene.start('IsleWorldScene', { area: this.area, pos: this.pos });
      woodButton(this, SW / 2, 404, 200, 36, 'Go ashore (ENTER)', go, { depth: 202, accent: 0x6ac8ff });
      this.input.keyboard!.once('keydown-ENTER', go);
    });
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
    setTrip({ x: this.x, y: this.y, heading: this.heading, hull: this.hull, haul: 0, area: this.area, pos: this.pos, seed: this.seed, done: [...this.done] });
    Sfx.play('roar');
    this.cameras.main.shake(600, 0.01);
    this.cameras.main.fadeOut(600, 0, 0, 0);
    this.cameras.main.once('camerafadeoutcomplete', () => fightSin(this, sin.id));
  }

  // ── Each frame ───────────────────────────────────────────────────────

  update(_time: number, delta: number): void {
    if (!this.ship) return;
    const dt = Math.min(delta, 40) / 1000;
    if (!this.chart.big) this.t += dt;
    const t = this.t;
    if (this.chart.big) { /* The chart is read at leisure. */ } else if (!this.over && !this.panel) this.sail(dt); else this.v *= Math.pow(0.2, dt);
    for (const w of this.wake) w.t += dt;
    this.wake = this.wake.filter((w) => w.t < 2.2);
    for (const d of this.sprays) { d.t += dt; d.x += d.vx * dt; d.y += d.vy * dt; d.vy += 420 * dt; }
    this.sprays = this.sprays.filter((d) => d.t < d.life);
    for (const p of this.pops) p.t += dt * 1.6;
    this.pops = this.pops.filter((p) => p.t < 1);
    this.ship.setPosition(this.x, this.y).setRotation(this.heading + Math.PI / 2 + (this.over ? this.ship.rotation - this.heading - Math.PI / 2 : 0));
    this.look();
    this.draw(t, dt);
    this.struck = false; this.backed = false;
  }

  private look(): void { const k = this.anchored ? 0 : 0.35; this.cameras.main.setScroll(this.x + Math.cos(this.heading) * this.v * k - SW / 2, this.y + Math.sin(this.heading) * this.v * k - SH / 2); }

  /** A point of the sea in the ship's own terms: bow up, middle at 0. */
  toShip(x: number, y: number): Pt { const a = -(this.heading + Math.PI / 2), dx = x - this.x, dy = y - this.y; return { x: dx * Math.cos(a) - dy * Math.sin(a), y: dx * Math.sin(a) + dy * Math.cos(a) }; }
  fromShip(p: Pt): Pt { const a = this.heading + Math.PI / 2; return { x: this.x + p.x * Math.cos(a) - p.y * Math.sin(a), y: this.y + p.x * Math.sin(a) + p.y * Math.cos(a) }; }

  private sail(dt: number): void {
    const S = this.stats;
    this.flinch = Math.max(0, this.flinch - dt);
    if (this.anchored) this.v = 0; else this.steer(dt);
    this.push.x = 0; this.push.y = 0; this.boost = 1; this.near = null;

    // Land and stone do not move; the ship does.
    const long = this.deck.length / 2;
    for (const i of this.isles) {
      this.bump(i.x, i.y, ISLE_R);
      if (Math.hypot(this.x - i.x, this.y - i.y) > ISLE_R + long + 90) continue;
      if (routeOpen(i.def.id)) this.offer(`E: land at ${i.def.name}`, () => this.land(i.def), 3); else this.offer(`The storm round ${i.def.name} will not let you in yet`, () => Sfx.play('ui-denied'), 3);
    }
    for (const s of SINS) {
      const x = s.at.x * W, y = s.at.y * H;
      this.bump(x, y, 62);
      if (Math.hypot(this.x - x, this.y - y) < RUNE_REACH + long) this.offer(runeOf(s.id).seen ? `E: ${s.name}` : 'E: look at the stone', () => { this.v = 0; this.open(s); }, 3);
    }
    for (const p of this.parts) p.step(dt);
    if (this.islets.busy) this.islets.line(dt * 1000, this.struck, this.hold() || this.keys.E.isDown, this.backed);
    this.drift(dt);
    this.fire(dt);

    // Nets fill and pumps run by themselves, but a net has to be dragged.
    if (S.nets && Math.abs(this.v) > 40) {
      this.netT -= dt * S.nets;
      if (this.netT <= 0) {
        this.netT = NET_SECS;
        const f = netCatch(seaAt(this.x, this.y)?.fishIsle ?? this.isleNear() ?? null), p = this.fromShip({ x: 0, y: this.deck.y1 + 30 });
        this.say([`In the net: ${f.name}`, ...deed('netted', 1, this.isleNear())], '#bfe8ff'); this.xp(xpAt(tierAt(this.x, this.y), 4)); Sfx.play('splash'); this.spray(p.x, p.y, 12, 0xbfe8ff, 130);
      }
    }
    const pump = Save.S().boat.upgrades.pump ?? 0;
    if (pump && this.hull < S.hull) { this.pumpT += dt; if (this.pumpT > 16 - pump * 5) { this.pumpT = 0; this.hull++; } }
  }

  private steer(dt: number): void {
    const k = this.keys, S = this.stats, ptr = this.input.activePointer, cam = this.cameras.main;
    let go = (k.W.isDown || k.UP.isDown ? 1 : 0) - (k.S.isDown || k.DOWN.isDown ? 0.45 : 0), turn = (k.D.isDown || k.RIGHT.isDown ? 1 : 0) - (k.A.isDown || k.LEFT.isDown ? 1 : 0);
    const mx = ptr.worldX, my = ptr.worldY;
    if (ptr.leftButtonDown() && !go && !turn && my - cam.scrollY < SH - 50) {
      const off = Phaser.Math.Angle.Wrap(Math.atan2(my - this.y, mx - this.x) - this.heading);
      turn = Phaser.Math.Clamp(off * 3, -1, 1); go = Math.abs(off) < 1.9 ? 1 : 0.4;
    }
    this.v += (go * S.speed * 1.15 * this.boost - this.v) * Math.min(1, dt * (go ? (this.boost > 1 ? 2.2 : 1.1) : 0.6));
    this.heading = Phaser.Math.Angle.Wrap(this.heading + turn * S.handling * 0.5 * (0.35 + 0.65 * Math.min(1, Math.abs(this.v) / 120)) * dt);
    this.goTo(this.x + (Math.cos(this.heading) * this.v + this.push.x) * dt, this.y + (Math.sin(this.heading) * this.v + this.push.y) * dt);
    if (Math.abs(this.v) > 30 && (!this.wake.length || this.wake[this.wake.length - 1].t > 0.09)) { const p = this.fromShip({ x: 0, y: this.deck.y1 }); this.wake.push({ x: p.x, y: p.y, t: 0, a: this.heading }); }
  }
  /** Where there is sea, and where this ship may go in it. Along the edge, she slides. */
  private goTo(x: number, y: number): void {
    const ok = (a: number, b: number): boolean => maySail(a, b);
    if (ok(x, y)) { this.x = x; this.y = y; return; }
    const s = seaAt(x, y), why = s && shutOut(s);
    if (ok(x, this.y)) this.x = x; else if (ok(this.x, y)) this.y = y;
    this.v *= 0.97;
    if (this.t - this.gateAt < 7) return;
    this.gateAt = this.t;
    if (s && why) { this.title(s.name, why, s.color, 4200); Sfx.play('ui-denied'); } else this.say(['Nothing but fog that way'], '#bcd0e0');
  }

  /** Everything adrift. */
  private drift(dt: number): void {
    const S = this.stats, pull = 60 + Math.min(2, S.nets) * 60;
    for (const h of this.things) {
      if (h.until && this.t > h.until) { h.gone = true; continue; }
      const dx = h.x - this.x, dy = h.y - this.y;
      if (h.gone || Math.abs(dx) > 700 || Math.abs(dy) > 700) continue;
      const p = this.toShip(h.x, h.y), d = this.deck.dist(p.x, p.y);
      if (h.kind === 'crate' || h.kind === 'barrel' || h.kind === 'find') {
        if (S.nets && d < pull) { const q = Math.hypot(dx, dy) || 1; h.x -= dx / q * 190 * dt; h.y -= dy / q * 190 * dt; }
        if (d > 24 || !can('wreck')) continue;
        h.gone = true;
        if (h.kind === 'barrel') { const was = this.hull; this.hull = Math.min(S.hull, this.hull + 1); this.say([this.hull > was ? 'A barrel of pitch: hull +1' : 'A barrel of pitch'], '#9dffb0'); Sfx.play('heal'); this.spray(h.x, h.y, 10, 0x9dffb0, 140); continue; }
        const t = tierAt(h.x, h.y); this.burstCrate(h.x, h.y); Sfx.play('rock-throw', { volume: 0.5 });
        if (h.kind === 'crate') this.haul += Math.round((6 + Math.random() * 8) * S.hold);
        this.award(h.tokens ?? flotsam(t), h.x, h.y, { xp: xpAt(t, 2) });
      } else if (d < h.r * 0.85 && !this.ghostly) { this.smash(h); this.hit(h.kind === 'reef' ? 2 : 1); }
    }
    this.things = this.things.filter((h) => !h.gone);
    for (const b of this.shells) {
      b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
      const p = this.toShip(b.x, b.y);
      if (this.deck.dist(p.x, p.y) < 8) { b.life = 0; this.hit(1); } else if (b.life <= 0) this.spray(b.x, b.y, 9, 0xdff6ff, 140);
    }
    this.shells = this.shells.filter((b) => b.life > 0);
  }

  // ── Guns and harpoon ─────────────────────────────────────────────────

  private marks(range: number): Foe[] {
    const rocks: Foe[] = this.things.filter((h) => (h.kind === 'rock' || h.kind === 'mine' || h.kind === 'reef') && !h.gone && Math.hypot(h.x - this.x, h.y - this.y) < range).map((h) => ({ x: h.x, y: h.y, r: h.r, worry: this.worry(h), hit: (n) => { h.hp -= n * 0.6; if (h.hp <= 0 && !h.gone) this.smash(h, true); } }));
    return [...rocks, ...this.foes().filter((f) => gap(f, this) < range + f.r)].sort((a, b) => a.worry - b.worry);
  }
  /** The guns see to whatever is ahead, one mark each; a balled shot hits the first thing in its way. */
  private fire(dt: number): void {
    const marks = this.marks(RANGE), aims = marks.filter((m) => !m.calm), mate = SK().crew >= 2 && can('crew');
    if (!this.anchored) this.deck.fits('cannon').forEach((p, i) => {
      const gun = this.guns[i], m = aims[i % Math.max(1, Math.min(aims.length, 3))];
      gun.cd -= dt * (mate ? 1.5 : 1);
      if (!m) return;
      const to = this.toShip(m.x, m.y);
      gun.ang = Phaser.Math.Angle.RotateTo(gun.ang, Math.atan2(to.y - p.y, to.x - p.x), dt * 6);
      if (gun.cd > 0) return;
      const o = this.fromShip(p), a = Math.atan2(m.y - o.y, m.x - o.x);
      this.balls.push({ x: o.x, y: o.y, vx: Math.cos(a) * 560, vy: Math.sin(a) * 560, life: 1 }); gun.cd = 1.5;
      this.spray(o.x + Math.cos(a) * 16, o.y + Math.sin(a) * 16, 5, 0xffe8c0, 120); Sfx.play('fireball');
    });
    for (const b of this.balls) {
      b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
      const m = marks.find((q) => Math.hypot(q.x - b.x, q.y - b.y) < q.r + 6);
      if (m) { b.life = 0; m.hit(2.5, b); this.spray(b.x, b.y, 8, 0xffc07a, 170); } else if (b.life <= 0) this.spray(b.x, b.y, 6, 0xdff6ff, 110);
    }
    this.balls = this.balls.filter((b) => b.life > 0);
    if (mate && !this.spear && !this.anchored && this.t > this.spearAt + 0.6 && aims.some((m) => gap(m, this) < SPEAR + m.r && m.worry < 400)) this.harpoon();
    this.flyLine(dt);
  }
  /** A harpoon off the bow: into whatever is worst, or else into flotsam, which comes back with it. */
  private harpoon(): void {
    if (this.spear || this.t < this.spearAt) return;
    this.spearAt = this.t + SPEAR_CD;
    const foe = this.marks(SPEAR)[0], near = this.things.filter((h) => !h.gone && (h.kind === 'crate' || h.kind === 'find' || h.kind === 'barrel') && gap(h, this) < SPEAR).sort((a, b) => gap(a, this) - gap(b, this))[0];
    const at = near && (!foe || gap(near, this) < gap(foe, this) * 0.7) ? { thing: near, to: near } : foe ? { foe, to: foe } : { to: { x: this.x + Math.cos(this.heading) * SPEAR * 0.8, y: this.y + Math.sin(this.heading) * SPEAR * 0.8 } };
    const o = this.fromShip({ x: 0, y: this.deck.y0 });
    this.spear = { x: o.x, y: o.y, back: false, t: 0, ...at }; Sfx.play('spear-throw');
  }
  private flyLine(dt: number): void {
    const q = this.spear;
    if (!q) return;
    const home = this.fromShip({ x: 0, y: this.deck.y0 }), to = q.back ? home : q.to, d = gap(to, q), v = (q.back ? 620 : 820) * dt;
    q.t += dt;
    if (q.thing && q.back && !q.thing.gone) { q.thing.x = q.x; q.thing.y = q.y; }
    if (d > v && q.t < 2.5) { q.x += (to.x - q.x) / d * v; q.y += (to.y - q.y) / d * v; return; }
    if (q.back || q.t >= 2.5) { this.spear = null; return; }
    q.back = true; this.spray(q.x, q.y, 9, 0xdff6ff, 150);
    if (q.foe) { q.foe.hit(3.4, q); this.cameras.main.shake(60, 0.002); } else Sfx.play('splash', { volume: 0.5 });
  }

  /** How much a thing is in the way: near and ahead first. */
  private worry(h: Thing): number { const d = Math.hypot(h.x - this.x, h.y - this.y); return d * (1.6 - Math.cos(Math.atan2(h.y - this.y, h.x - this.x) - this.heading)); }

  smash(h: Thing, shot = false): void {
    h.gone = true;
    Sfx.play(h.kind === 'mine' ? 'explosion-large' : 'stone-slam');
    const c = this.add.circle(h.x, h.y, h.r + (h.kind === 'mine' ? 50 : 12), 0xffe8c0, 0.5).setScale(0.3).setDepth(15);
    this.tweens.add({ targets: c, scale: 1, alpha: 0, duration: 320, onComplete: () => c.destroy() });
    this.spray(h.x, h.y, 14, h.kind === 'mine' ? 0xffb04a : 0x9aa4b0, 210);
    if (shot && h.kind !== 'mine' && Math.random() < (h.kind === 'reef' ? 0.9 : 0.35)) this.drop('crate', h.x, h.y);
  }

  // ── Drawing ──────────────────────────────────────────────────────────

  private draw(t: number, dt: number): void {
    const cam = this.cameras.main, sx = cam.scrollX, sy = cam.scrollY, stone = [...SINS].sort((a, b) => Math.hypot(a.at.x * W - this.x, a.at.y * H - this.y) - Math.hypot(b.at.x * W - this.x, b.at.y * H - this.y))[0], sd = Math.hypot(stone.at.x * W - this.x, stone.at.y * H - this.y);
    this.water(t, sx, sy, stone, sd);
    const o = this.gThings;
    o.clear();
    for (const w of this.wake) { const k = w.t / 2.2, hw = this.deck.halfBeam * (0.8 + k * 1.3), nx = -Math.sin(w.a), ny = Math.cos(w.a); o.fillStyle(0xffffff, 0.3 * (1 - k)); o.fillCircle(w.x + nx * hw, w.y + ny * hw, 5 * (1 - k) + 2); o.fillCircle(w.x - nx * hw, w.y - ny * hw, 5 * (1 - k) + 2); o.fillStyle(0xffffff, 0.14 * (1 - k)); o.fillCircle(w.x, w.y, 9 + k * 8); }
    for (const p of this.parts) p.under?.(o, t);
    for (const h of this.things) if (this.inView(h.x, h.y, 80)) drawThing(o, h, t);
    for (const s of SINS) { const x = s.at.x * W, y = s.at.y * H; if (this.inView(x, y, 260)) drawStone(o, s, x, y, 1.25, !!Save.S().runes[s.id]?.lit, t, true); }
    for (const i of this.isles) if (!routeOpen(i.def.id) && this.inView(i.x, i.y, 420)) for (let k = 0; k < 26; k++) { const a = k * 0.242 + t * 0.12 * (k % 2 ? 1 : 0.7), r = ISLE_R * (0.75 + 0.42 * ((k * 0.37) % 1)); o.fillStyle(k % 3 ? 0x2a2c3a : 0x4a4c60, 0.55); o.fillEllipse(i.x + Math.cos(a) * r, i.y + Math.sin(a) * r, 170, 96); }

    this.gRig.clear();
    this.deck.drawFits(this.gRig, t, { accent: this.accent, aim: (p) => { const c = this.deck.fits('cannon'), i = c.findIndex((q) => q.x === p.x && q.y === p.y); return this.guns[i]?.ang ?? -Math.PI / 2; } });
    for (const n of this.deck.fits('net')) drawTrail(this.gRig, { x: n.x, y: Math.max(n.y + 4, this.deck.y1 - 3) }, 52, 17, t, 1 - this.netT / NET_SECS);
    this.ship.setAlpha(this.over ? this.ship.alpha : this.ghostly ? 0.5 : this.flinch > 0 ? 0.65 + 0.35 * Math.sin(t * 40) : 1);

    const a = this.gAir;
    a.clear();
    if (can('crew') && !this.over) for (let i = 0; i < Math.min(3, SK().crew); i++) { const p = this.fromShip(this.deck.stand([-9, 10, 0][i], this.deck.y0 * [0.35, 0, -0.75][i], 8)); drawSailor(a, p.x, p.y - 5, 8, CREW[i].color, CREW[i].hat, i === 0 && this.wrecks.busy ? this.heading : this.heading + Math.sin(t * 0.7 + i * 2) * 1.2, t, i === 0 && this.wrecks.busy ? 1 : 0); }
    for (const b of this.balls) { a.fillStyle(this.accent, 0.4); a.fillCircle(b.x, b.y, 8); a.fillStyle(0xffffff, 1); a.fillCircle(b.x, b.y, 3.5); }
    for (const b of this.shells) { a.fillStyle(0xff5a3a, 0.45); a.fillCircle(b.x, b.y, 11); a.fillStyle(0x14121a, 1); a.fillCircle(b.x, b.y, 7); a.fillStyle(0xffffff, 0.6); a.fillCircle(b.x - 2, b.y - 2, 2); }
    if (this.spear) { const q = this.spear, h = this.fromShip({ x: 0, y: this.deck.y0 }), b = Math.atan2(q.y - h.y, q.x - h.x), c = Math.cos(b), n = Math.sin(b); a.lineStyle(2, 0xd8c8a0, 1); a.lineBetween(h.x, h.y, q.x, q.y); a.lineStyle(5, 0x1a1a22, 1); a.lineBetween(q.x - c * 24, q.y - n * 24, q.x, q.y); a.lineStyle(2.5, 0xc8d0dc, 1); a.lineBetween(q.x - c * 24, q.y - n * 24, q.x, q.y); a.fillStyle(0xf0f4fa, 1); a.fillTriangle(q.x + c * 9, q.y + n * 9, q.x - c * 5 - n * 6, q.y - n * 5 + c * 6, q.x - c * 5 + n * 6, q.y - n * 5 - c * 6); }
    for (const p of this.parts) p.over?.(a, t);
    for (const p of this.pops) { const e = 1 - (1 - p.t) ** 2; a.lineStyle(4 * (1 - p.t), 0xffe08a, 1 - p.t); a.strokeCircle(p.x, p.y, 10 + e * 44); for (let i = 0; i < 5; i++) { const b = i * 1.256 + 0.4, x = p.x + Math.cos(b) * e * 46, y = p.y + Math.sin(b) * e * 34 - Math.sin(p.t * Math.PI) * 24; a.lineStyle(5, 0x8a5a2a, 1 - p.t); a.lineBetween(x - Math.cos(b + p.t * 6) * 8, y - Math.sin(b + p.t * 6) * 8, x + Math.cos(b + p.t * 6) * 8, y + Math.sin(b + p.t * 6) * 8); } }
    for (const d of this.sprays) { a.fillStyle(d.c, 0.9 * (1 - d.t / d.life)); a.fillCircle(d.x, d.y, d.r * (1 - d.t / d.life * 0.6)); }
    this.hud.over(a, dt);

    this.gSky.clear(); this.weather.sky(this.gSky, t, this.x - sx, this.y - sy);
    const g = this.gHud; g.clear(); this.gTop.clear();
    for (const p of this.parts) p.hud?.(g, t);
    this.hud.draw(g, t, this.over || this.panel || this.anchored || this.chart.big ? '' : this.near?.label ?? '');
    this.chart.draw(this.chart.big ? this.gTop : g, t);
    this.hum(g, t, stone, sd);
  }

  /** Each sea in its own colour: darker the further from any isle, and tinted near a stone. Fog where there is none. */
  private water(t: number, sx: number, sy: number, stone: Sin, sd: number): void {
    const g = this.gSea, land = Math.min(...this.isles.map((i) => Math.hypot(i.x - this.x, i.y - this.y))), deep = Phaser.Math.Clamp((land - 500) / 1500, 0, 1), hum = Phaser.Math.Clamp(1 - sd / 1100, 0, 1);
    const mix = (a: number, b: number, k: number): number => [16, 8, 0].reduce((n, s) => n | (Math.round(((a >> s) & 255) + (((b >> s) & 255) - ((a >> s) & 255)) * k) << s), 0), mod = (a: number, m: number): number => ((a % m) + m) % m;
    g.clear();
    g.fillStyle(0x46525e, 1); g.fillRect(0, 0, SW, SH);
    const lay = (x0: number, y0: number, x1: number, y1: number, c: number): void => { const a = Math.max(0, x0 - sx), b = Math.max(0, y0 - sy), w = Math.min(SW, x1 - sx) - a, h = Math.min(SH, y1 - sy) - b; if (w > 0 && h > 0) { g.fillStyle(c, 1); g.fillRect(a, b, w, h); } };
    lay(0, 0, W, H, mix(mix(0x1e5876, 0x0c2036, deep), stone.color, hum * 0.16));
    for (const s of SIDE_SEAS) lay(s.box.x0, s.box.y0, s.box.x1, s.box.y1, mix(s.water, s.deep, 0.35 + 0.2 * Math.sin(this.x * 0.0011 + this.y * 0.0007)));
    const calm = this.weather.here?.id === 'calm' ? 0.35 : this.weather.here?.id === 'squall' ? 2.1 : 1;
    for (let row = 0; row < 13; row++) {
      const y = mod(row * 58 - sy, 58 * 13) - 40, wy = y + sy;
      g.lineStyle(2, 0xbfe2f4, 0.12); g.beginPath();
      for (let x = 0; x <= SW; x += 24) { const yy = y + Math.sin((x + sx) * 0.013 + t * 0.9 * calm + wy * 0.02) * 8 * calm; if (x) g.lineTo(x, yy); else g.moveTo(x, yy); }
      g.strokePath();
    }
    for (let i = 0; i < 46; i++) { const x = mod(i * 211 - sx, SW + 60) - 30, y = mod(i * 137 - sy, SH + 60) - 30, k = (t * 0.5 + i * 0.31) % 1; g.fillStyle(0xffffff, 0.26 * Math.sin(k * Math.PI)); g.fillEllipse(x, y, 10 + k * 14, 3); }
    // Fog banks over whatever is no sea at all.
    for (let cx = Math.floor((sx - 60) / 90); cx * 90 < sx + SW + 90; cx++) for (let cy = Math.floor((sy - 60) / 70); cy * 70 < sy + SH + 90; cy++) {
      const x = cx * 90 + 45, y = cy * 70 + 35;
      if (isWater(x, y)) continue;
      const k = Math.sin(cx * 12.9 + cy * 78.2), w = Math.sin(t * 0.3 + k * 9) * 12; g.fillStyle(k > 0 ? 0x8a98a6 : 0x6c7a88, 0.5); g.fillEllipse(x - sx + w, y - sy, 190, 112);
    }
  }

  /** A stone nobody has found yet pulls at the edge of the screen. */
  private hum(g: G, t: number, stone: Sin, sd: number): void {
    const pulls = !Save.S().runes[stone.id]?.seen && sd < HUM && sd > 420 && !this.quiet;
    this.whisper.setText(pulls && sd < 1300 ? 'Something hums under the water' : '').setAlpha(0.6 + 0.3 * Math.sin(t * 2.4));
    if (!pulls) return;
    const a = Math.atan2(stone.at.y * H - this.y, stone.at.x * W - this.x), x = SW / 2 + Math.cos(a) * 250, y = SH / 2 + Math.sin(a) * 210, k = 0.4 + 0.6 * (1 - sd / HUM), q = 13 + Math.sin(t * 5) * 2;
    g.fillStyle(stone.color, k); g.fillTriangle(x + Math.cos(a) * q, y + Math.sin(a) * q, x + Math.cos(a + 2.5) * q, y + Math.sin(a + 2.5) * q, x + Math.cos(a - 2.5) * q, y + Math.sin(a - 2.5) * q);
    g.lineStyle(2, stone.color, k * 0.6); g.strokeCircle(x, y, q + 6 + (t * 14) % 12);
  }
}
