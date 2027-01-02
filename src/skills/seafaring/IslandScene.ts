import Phaser from 'phaser';
import { Sfx } from '../../audio';
import { TownWalker } from '../../campaign/town/TownWalker';
import { findElementDef } from '../../data/ElementRoster';
import { WATER_TINT } from '../../isles/art/FishArt';
import { mulberry } from '../../isles/art/IsleArt';
import * as Save from '../../isles/IslesSave';
import * as Quests from '../../isles/systems/Quests';
import { getPlant, PLANTS } from '../../isles/trades/Goods';
import { Fishing } from '../../isles/world/Fishing';
import { FONT_DISPLAY } from '../../ui';
import { deed } from '../Deeds';
import { seaWater } from '../fishing/Waters';
import { drawCrop } from '../gardening/PlantArt';
import { can } from '../Ladders';
import { xpAt } from '../Materials';
import { listOf, pay } from '../Pay';
import { gain, keep, SK, tool } from '../Skills';
import { enrich, pick as anyOf } from './Haul';
import { CX, CY, drawBell, drawChest, drawKing, drawPick, drawPool, drawSceneryBit, drawSkiff, onLand, paintGround, RX, RY, scenery } from './IslandArt';
import { CAY, charted, getIslet, type Islet, opened, type Spot } from './Islets';
import { clamp, type G, type Pt, TAU, turnTo } from './Parts';
import { drawHaul } from './TokenArt';
import { seaAt } from './Waters';

/**
 * Ashore on one of the small islands, over a sea that is asleep: walk about it, open what is there, and go back to the ship. The cross on a
 * treasure chart is one of these too, made up on the spot, with the chest under the ground.
 */

const WALK = 205, REACH = 62, HOUR = 3600_000;
const BELLS = [0xff6a5a, 0xffd24a, 0x6ae08a, 0x6ab8ff] as const, KINGS = 5;
const JETTY = { x0: CX - 17, x1: CX + 17, y1: CY + RY * 0.84 + 92 }, SKIFF: Pt = { x: CX + 82, y: JETTY.y1 - 12 };

interface Use { at: Pt; label: string; run: () => void; r?: number }
interface Fly { token: string; x: number; y: number; t: number; a: number; d: number }
interface Hole extends Pt { near: number; a: number; born: number }

export class IslandScene extends Phaser.Scene {
  private i!: Islet;
  private px = CX; private py = JETTY.y1 - 20; private face = -Math.PI / 2;
  private walker!: TownWalker;
  private gPool!: G; private gBack!: G; private gFront!: G; private gAir!: G; private gHud!: G;
  private keys!: Record<'W' | 'A' | 'S' | 'D' | 'UP' | 'LEFT' | 'DOWN' | 'RIGHT' | 'E' | 'SPACE', Phaser.Input.Keyboard.Key>;
  private prompt!: Phaser.GameObjects.Text; private note!: Phaser.GameObjects.Text; private head!: Phaser.GameObjects.Text; private sub!: Phaser.GameObjects.Text;
  private bits: { x: number; y: number; r: number; s: number }[] = [];
  private fishing!: Fishing;
  private t = 0;
  private lines: { t: Phaser.GameObjects.Text; at: number }[] = [];
  private flying: Fly[] = [];
  private sparks: { x: number; y: number; vx: number; vy: number; t: number; c: number }[] = [];
  private lift = new Map<number, number>();
  private jolt = new Map<number, number>();
  private struck = false; private backed = false; private leaving = false;
  /** The bells' tune, what has been rung of it, and when each is next to sound by itself. */
  private tune: number[] = []; private rung = 0; private upTo = 2; private playing = 0; private rings = [0, 0, 0, 0];
  private kings: number[] = [];
  /** The cross: where the chest is, what has been dug, and how deep into the right spot. */
  private hidden: Pt = { x: 0, y: 0 }; private holes: Hole[] = []; private deep = 0; private needle = 0; private found = 0;

  constructor() { super('IslandScene'); }

  init(d: { id: string }): void {
    const m = SK().map;
    this.i = d.id === CAY && m ? { id: CAY, name: 'The cross', x: m.x, y: m.y, ground: (['sand', 'sand', 'moss', 'rock', 'bone', 'ash'] as const)[m.tier], tier: m.tier, r: 74, text: 'Follow the needle, and dig.', spots: [] } : getIslet(d.id)!;
    this.px = CX; this.py = JETTY.y1 - 20; this.face = -Math.PI / 2; this.t = 0; this.lines = []; this.flying = []; this.sparks = []; this.lift.clear(); this.jolt.clear(); this.leaving = false; this.struck = false; this.backed = false; this.holes = []; this.deep = 0; this.found = 0;
  }

  create(): void {
    const i = this.i, r = mulberry(Math.abs(i.x * 5 + i.y)), sea = seaAt(i.x, i.y);
    this.add.graphics().setDepth(-3).fillStyle(sea?.water ?? 0x1e5876, 1).fillRect(0, 0, 960, 640);
    paintGround(this.add.graphics().setDepth(-1), i);
    this.gPool = this.add.graphics().setDepth(0); this.gBack = this.add.graphics(); this.gFront = this.add.graphics(); this.gAir = this.add.graphics().setDepth(9000); this.gHud = this.add.graphics().setDepth(9800);
    this.bits = scenery(i);
    this.walker = new TownWalker(this, Save.S().element, this.px, this.py);
    this.fishing = new Fishing(this);
    const text = (y: number, size: number, c: string): Phaser.GameObjects.Text => this.add.text(CX, y, '', { fontFamily: FONT_DISPLAY, fontSize: `${size}px`, color: c, stroke: '#000', strokeThickness: size > 20 ? 7 : 4, align: 'center' }).setOrigin(0.5).setDepth(9900);
    this.prompt = text(606, 18, '#ffe2b0'); this.note = text(86, 15, '#e8f4ff'); this.head = text(38, 32, '#ffffff'); this.sub = text(66, 15, '#d8e8f4');
    this.add.text(946, 626, 'ESC back to the ship', { fontFamily: FONT_DISPLAY, fontSize: '13px', color: '#d8e8f4', stroke: '#000', strokeThickness: 4 }).setOrigin(1, 1).setDepth(9900);
    this.head.setText(i.name); this.sub.setText(i.text);
    const kb = this.input.keyboard!;
    this.keys = kb.addKeys('W,A,S,D,UP,LEFT,DOWN,RIGHT,E,SPACE') as typeof this.keys;
    kb.on('keydown-E', () => { this.struck = true; }); kb.on('keydown-SPACE', () => { this.struck = true; }); kb.on('keydown-ESC', () => { this.backed = true; });
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => { if (p.rightButtonDown()) this.backed = true; else this.struck = true; });
    // The tune and the kings are the island's own, the same each time.
    this.tune = Array.from({ length: i.tier > 2 ? 6 : 5 }, () => Math.floor(r() * 4)); this.upTo = 3; this.rung = 0; this.playing = 0;
    this.kings = Array.from({ length: KINGS }, () => 1);
    for (let k = 0, at = Math.floor(r() * KINGS); k < (i.tier > 4 ? 3 : 2); k++, at += 2) for (let n = 1 + Math.floor(r() * 2); n > 0; n--) this.turn(at % KINGS);
    if (this.done('statues')) this.kings = this.kings.map(() => 1);
    if (i.id === CAY) for (let n = 0; n < 200; n++) { const a = Math.random() * TAU, q = 0.3 + Math.random() * 0.46; this.hidden = { x: CX + Math.cos(a) * RX * q, y: CY + Math.sin(a) * RY * q }; if (this.bits.every((b) => Math.hypot(b.x - this.hidden.x, b.y - this.hidden.y) > 42)) break; }
    this.cameras.main.fadeIn(350, 0, 0, 0);
    if (i.id !== CAY && !charted(i.id)) this.time.delayedCall(500, () => this.first());
    // One already on the chart still does for an errand that wants an island landed on.
    else if (i.id !== CAY) { const q = Quests.notify({ kind: 'trade', what: 'island', n: 1 }); if (q.length) this.time.delayedCall(500, () => this.say(q, '#ffe08a')); }
  }

  // ── What is here ─────────────────────────────────────────────────────

  private first(): void {
    const i = this.i; SK().isles.push(i.id); keep();
    gain('seafaring', xpAt(i.tier, 60)); Sfx.play('victory');
    this.say([`${i.name} is on your chart`, ...deed('island', 1)], '#ffe08a');
  }
  private done(what: string): boolean { return SK().paid.includes(`puzzle:${this.i.id}:${what}`); }
  private solve(what: string): void {
    SK().paid.push(`puzzle:${this.i.id}:${what}`); keep();
    Sfx.play('unlock'); Sfx.play('victory'); this.cameras.main.shake(260, 0.006); this.say(['Something unlocks'], '#9dffb0');
    for (const s of this.i.spots) if (s.kind === 'chest' && s.lock) this.burst(s.at.x, s.at.y - 20, 30, 0xffe08a);
  }
  private get shut(): boolean { return this.i.spots.some((s) => (s.kind === 'bells' || s.kind === 'statues') && !this.done(s.kind)); }
  private key(n: number): string { return `islet:${this.i.id}:${n}`; }
  private back(n: number, hours: number): number { return (SK().left[this.key(n)] ?? 0) + hours * HOUR - Date.now(); }
  private static wait(ms: number): string { const m = Math.ceil(ms / 60000); return m > 90 ? `${Math.round(m / 60)} hours` : `${m} minutes`; }

  private award(tokens: string[], x: number, y: number, xp: number): void {
    const all = enrich(tokens, undefined);
    all.slice(0, 10).forEach((token, k) => this.flying.push({ token, x, y, t: -k * 0.08, a: k * 2.4 + 0.5, d: 52 + (k % 3) * 18 }));
    this.say([`+${listOf(pay(all))}`], '#ffe8b0'); gain('seafaring', xp);
  }
  private open(s: Extract<Spot, { kind: 'chest' }>, n: number): void {
    if (s.lock && this.shut) { this.say(['Chained. Something here opens it'], '#ffd9a0'); Sfx.play('chain'); this.jolt.set(n, 1); return; }
    // It rattles, it jumps, it opens.
    SK().paid.push(`chest:${this.i.id}:${n}`); keep(); this.lift.set(n, 0.001); Sfx.play('chain');
    this.time.delayedCall(620, () => { Sfx.play('reward-big'); this.cameras.main.shake(240, 0.008); this.burst(s.at.x, s.at.y - 26, 46, 0xffd24a); this.award(s.gives, s.at.x, s.at.y - 30, xpAt(this.i.tier, 40)); });
  }
  private gather(s: Extract<Spot, { kind: 'pick' }>, n: number): void {
    const left = this.back(n, s.hours);
    if (left > 0) { this.say([`${s.name}: back in ${IslandScene.wait(left)}`], '#d8ccb8'); return; }
    const k = (this.jolt.get(n + 100) ?? 0) + 1; this.jolt.set(n, 1); this.jolt.set(n + 100, k);
    Sfx.play(s.look === 'tree' ? 'stone-slam' : s.look === 'crystal' || s.look === 'star' ? 'ice-shard' : s.look === 'scrap' ? 'anvil' : 'slash', { rate: 0.85 + k * 0.12 }); this.burst(s.at.x, s.at.y - 14, 9, 0xffffff); this.cameras.main.shake(60, 0.002);
    if (k < 3) return;
    this.jolt.set(n + 100, 0); SK().left[this.key(n)] = Date.now(); keep();
    Sfx.play('ui-confirm'); this.burst(s.at.x, s.at.y - 20, 22, 0xffe08a); this.award(s.gives, s.at.x, s.at.y - 24, xpAt(this.i.tier, 9));
  }
  private wild(s: Extract<Spot, { kind: 'bed' }>): string[] { const r = mulberry(Math.abs(this.i.x + s.at.x)), list = PLANTS.filter((p) => p.tier === s.tier && !p.cross); return Array.from({ length: 3 }, () => list[Math.floor(r() * list.length)]?.id ?? 'flax'); }
  private seed(s: Extract<Spot, { kind: 'bed' }>, n: number): void {
    const left = this.back(n, 10);
    if (left > 0) { this.say([`Nothing in seed yet. ${IslandScene.wait(left)}`], '#d8ccb8'); return; }
    SK().left[this.key(n)] = Date.now(); keep(); Sfx.play('vine-grow'); this.burst(s.at.x, s.at.y - 16, 20, 0x9ae06a);
    const w = this.wild(s); this.award([`seed:${w[0]}:2`, `seed:${anyOf(w)}:1`], s.at.x, s.at.y - 20, xpAt(this.i.tier, 10));
  }
  private bellAt(s: Spot, k: number): Pt { return { x: s.at.x - 135 + k * 90, y: s.at.y + (k === 0 || k === 3 ? 26 : -8) }; }
  private ring(k: number, mine: boolean): void {
    this.rings[k] = 1; Sfx.play('crystal-chime', { rate: [0.7, 0.9, 1.1, 1.36][k] });
    if (!mine) return;
    if (this.tune[this.rung] !== k) { this.rung = 0; Sfx.play('ui-denied'); this.say(['Not that one. Listen again'], '#ffd9a0'); this.playing = this.t + 1; return; }
    this.rung++;
    if (this.rung < this.upTo) return;
    this.rung = 0; this.upTo++;
    if (this.upTo > this.tune.length) { this.time.delayedCall(400, () => this.solve('bells')); this.playing = 0; } else { this.say(['Good. One more now'], '#9dffb0'); this.playing = this.t + 1.1; }
  }
  private kingAt(s: Spot, k: number): Pt { const a = -Math.PI / 2 + k * TAU / KINGS; return { x: s.at.x + Math.cos(a) * 112, y: s.at.y + Math.sin(a) * 70 + 14 }; }
  private turn(k: number): void { for (const d of [-1, 0, 1]) { const n = (k + d + KINGS) % KINGS; this.kings[n] = (this.kings[n] + 1) % 4; } }

  // ── The dig ──────────────────────────────────────────────────────────

  private dig(): void {
    if (this.found) return;
    const d = Math.hypot(this.px - this.hidden.x, this.py - this.hidden.y), x = this.px + Math.cos(this.face) * 14, y = this.py + 6;
    Sfx.play('rock-throw', { rate: 0.8 + Math.random() * 0.2 }); this.burst(x, y, 16, 0xb08a54);
    if (d > 40) { this.holes.push({ x, y, near: d, a: Math.atan2(this.hidden.y - this.py, this.hidden.x - this.px), born: this.t }); this.say([d < 90 ? 'Very close' : d < 170 ? 'Warmer' : 'Nothing here'], d < 90 ? '#ffb04a' : '#d8ccb8'); return; }
    this.deep++; this.cameras.main.shake(90 + this.deep * 40, 0.002 + this.deep * 0.002); Sfx.play(this.deep > 2 ? 'anvil' : 'burrow');
    if (this.deep < 4) { this.say([['The ground is soft here', 'Something knocks back', 'Wood! Once more'][this.deep - 1]], '#ffe08a'); return; }
    this.found = this.t; const s = SK(), t = this.i.tier, neat = this.holes.length <= 3;
    s.map = null; keep(); Sfx.play('geyser'); this.burst(this.hidden.x, this.hidden.y, 50, 0xb08a54);
    this.time.delayedCall(750, () => {
      Sfx.play('reward-big'); this.cameras.main.shake(400, 0.011); this.burst(this.hidden.x, this.hidden.y - 30, 60, 0xffd24a);
      this.award([`coins:${120 + t * 90}`, `good:sea${t}:${8 + t * 2}`, `crate:treasure-${t > 4 ? 'legend' : t > 2 ? 'epic' : 'rare'}`, `orbs:${t}`, t > 3 ? 'good:kingsgold:1' : 'good:relic:1', ...(neat ? ['part:refined:4', 'good:ambergris:2'] : [])], this.hidden.x, this.hidden.y - 30, xpAt(t, 120));
      this.say([...(neat ? ['Hardly a hole in the place: something extra'] : []), ...deed('chart', 1)], '#9dffb0');
    });
  }

  // ── Each frame ───────────────────────────────────────────────────────

  private uses(): Use[] {
    const out: Use[] = [{ at: SKIFF, r: 88, label: 'E: back to the ship', run: () => this.leave() }];
    this.i.spots.forEach((s, n) => {
      if (s.kind === 'chest' && !opened(this.i.id, n)) out.push({ at: s.at, label: s.lock && this.shut ? 'E: a chained chest' : 'E: open it', run: () => this.open(s, n) });
      if (s.kind === 'pick') { const w = this.back(n, s.hours); out.push({ at: s.at, label: w > 0 ? `${s.name}: back in ${IslandScene.wait(w)}` : `E: ${s.name}`, run: () => this.gather(s, n) }); }
      if (s.kind === 'bed') { const w = this.back(n, 10); out.push({ at: s.at, label: w > 0 ? `In seed again in ${IslandScene.wait(w)}` : `E: gather wild ${getPlant(this.wild(s)[0])?.name ?? ''} seed`, run: () => this.seed(s, n) }); }
      if (s.kind === 'pool') out.push({ at: s.at, r: 150, label: 'E: fish here', run: () => this.cast(s) });
      if (s.kind === 'bells' && !this.done('bells')) for (let k = 0; k < 4; k++) out.push({ at: this.bellAt(s, k), r: 48, label: this.playing ? 'Listen' : 'E: ring it', run: () => { if (!this.playing) this.ring(k, true); } });
      if (s.kind === 'statues' && !this.done('statues')) for (let k = 0; k < KINGS; k++) out.push({ at: this.kingAt(s, k), r: 50, label: 'E: turn the king. His neighbours turn too', run: () => { this.turn(k); Sfx.play('stone-slam', { rate: 1.3, volume: 0.6 }); this.cameras.main.shake(60, 0.002); if (this.kings.every((q) => q === 1)) this.time.delayedCall(300, () => { if (!this.done('statues')) this.solve('statues'); }); } });
      if (s.kind === 'sign') out.push({ at: s.at, label: 'E: read', run: () => this.say([s.text]) });
    });
    return out;
  }
  private cast(s: Extract<Spot, { kind: 'pool' }>): void {
    const why = Fishing.blocker(), w = seaWater(s.water, s.isle);
    if (why || !w) { this.say([why ?? ''], '#ffd9a0'); Sfx.play('ui-denied'); return; }
    this.face = Math.atan2(s.at.y - this.py, s.at.x - this.px);
    this.fishing.start(w, { x: this.px, y: this.py }, s.at, (m) => this.say(m), true, { shape: this.poolBox(s), say: (m) => this.say(m) });
  }
  private poolBox(s: Spot): { x: number; y: number; w: number; h: number } { return { x: s.at.x - 110, y: s.at.y - 66, w: 220, h: 132 }; }
  private leave(): void {
    if (this.leaving) return;
    this.leaving = true; Sfx.play('whoosh'); this.cameras.main.fadeOut(300, 0, 0, 0);
    this.cameras.main.once('camerafadeoutcomplete', () => { this.scene.wake('OblivionScene'); this.scene.stop(); });
  }
  private say(lines: readonly string[], color = '#e8f4ff'): void {
    for (const l of lines) { if (!l) continue; this.lines.push({ t: this.add.text(22, 0, l, { fontFamily: FONT_DISPLAY, fontSize: '15px', color, stroke: '#000', strokeThickness: 4, wordWrap: { width: 330 } }).setDepth(9900), at: this.t }); if (this.lines.length > 7) this.lines.shift()!.t.destroy(); }
  }
  private burst(x: number, y: number, n: number, c: number): void { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = 60 + Math.random() * 190; this.sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.7 - 90, t: 0, c }); } }

  private free(x: number, y: number): boolean {
    if (!(onLand(x, y, 12) || (x > JETTY.x0 && x < JETTY.x1 && y > CY && y < JETTY.y1))) return false;
    for (const s of this.i.spots) {
      if (s.kind === 'pool' && ((x - s.at.x) / 128) ** 2 + ((y - s.at.y) / 84) ** 2 < 1) return false;
      if (s.kind === 'chest' && Math.abs(x - s.at.x) < 34 && y > s.at.y - 16 && y < s.at.y + 10) return false;
    }
    return !this.bits.some((b) => Math.abs(x - b.x) < b.r + 9 && Math.abs(y - b.y) < b.r * 0.8);
  }

  update(_now: number, ms: number): void {
    if (!this.walker) return;
    const dt = Math.min(ms, 40) / 1000, k = this.keys, ptr = this.input.activePointer; this.t += dt;
    let vx = 0, vy = 0, near: Use | undefined;
    if (this.fishing.busy) this.fishing.update(dt * 1000, this.struck, k.E.isDown || k.SPACE.isDown || ptr.leftButtonDown(), this.backed); else if (!this.leaving) {
      vx = (k.D.isDown || k.RIGHT.isDown ? 1 : 0) - (k.A.isDown || k.LEFT.isDown ? 1 : 0); vy = (k.S.isDown || k.DOWN.isDown ? 1 : 0) - (k.W.isDown || k.UP.isDown ? 1 : 0);
      const all = this.uses().map((u) => ({ u, d: Math.hypot(u.at.x - this.px, u.at.y - this.py) })).filter((q) => q.d < (q.u.r ?? REACH)).sort((a, b) => a.d / (a.u.r ?? REACH) - b.d / (b.u.r ?? REACH)); near = all[0]?.u;
      // Held, the mouse walks; on the thing in reach, it is the same as E.
      const onIt = near && Math.hypot(ptr.worldX - near.at.x, ptr.worldY - near.at.y + 14) < 62;
      if (!vx && !vy && ptr.leftButtonDown() && !onIt && Math.hypot(ptr.worldX - this.px, ptr.worldY - this.py) > 14) { vx = ptr.worldX - this.px; vy = ptr.worldY - this.py; }
      const act = this.struck && (!ptr.leftButtonDown() || onIt || (this.i.id === CAY && Math.hypot(ptr.worldX - this.px, ptr.worldY - this.py) < 46));
      if (act) { if (near) near.run(); else if (this.i.id === CAY && can('chart')) this.dig(); }
      if (this.backed) this.leave();
    }
    this.struck = false; this.backed = false;
    const len = Math.hypot(vx, vy);
    if (len) { const nx = this.px + vx / len * WALK * dt, ny = this.py + vy / len * WALK * dt; if (this.free(nx, this.py)) this.px = nx; if (this.free(this.px, ny)) this.py = ny; this.face = Math.atan2(vy, vx); }
    this.walker.update(dt * 1000, this.px, this.py, len > 0, this.face);
    this.listen(dt);
    for (const [n, v] of this.lift) this.lift.set(n, Math.min(1, v + dt * 1.6));
    for (const [n, v] of this.jolt) if (n < 100) this.jolt.set(n, Math.max(0, v - dt * 4));
    this.prompt.setText(this.fishing.busy || this.leaving ? '' : near?.label ?? (this.i.id === CAY && !this.found ? 'E: dig here' : ''));
    this.draw(dt, near);
  }

  /** The bells play their tune to whoever comes near. */
  private listen(dt: number): void {
    for (let k = 0; k < 4; k++) this.rings[k] = Math.max(0, this.rings[k] - dt * 1.7);
    const s = this.i.spots.find((q) => q.kind === 'bells');
    if (!s || this.done('bells')) { this.note.setText(''); return; }
    const d = Math.hypot(s.at.x - this.px, s.at.y - this.py);
    if (!this.playing && this.rung === 0 && this.upTo === 3 && d < 190 && !this.lift.has(-1)) { this.lift.set(-1, 0); this.playing = this.t + 0.6; }
    this.note.setText(d < 220 ? (this.playing ? 'Listen' : `Your turn  ${this.rung}/${this.upTo}`) : '');
    if (!this.playing) return;
    const n = Math.floor((this.t - this.playing) / 0.52), was = Math.floor((this.t - dt - this.playing) / 0.52);
    if (n >= this.upTo) this.playing = 0; else if (n >= 0 && n !== was) this.ring(this.tune[n], false);
  }

  private draw(dt: number, near?: Use): void {
    const t = this.t, i = this.i, P = this.gPool, B = this.gBack, F = this.gFront, A = this.gAir, H = this.gHud;
    P.clear(); B.clear(); F.clear(); A.clear(); H.clear(); B.setDepth(this.py - 0.5); F.setDepth(this.py + 0.5);
    const at = (p: Pt): boolean => near?.at.x === p.x && near.at.y === p.y, rows: { y: number; draw: (g: G) => void }[] = this.bits.map((b) => ({ y: b.y, draw: (g: G) => drawSceneryBit(g, i.ground, b.x, b.y, b.s, t) }));
    i.spots.forEach((s, n) => {
      const { x, y } = s.at;
      if (s.kind === 'pool') drawPool(P, this.poolBox(s), WATER_TINT[seaWater(s.water)?.kind ?? 'sea'] ?? 0x2a7aa0, t);
      if (s.kind === 'chest') { const l = this.lift.get(n) ?? 0, open = opened(i.id, n) && (l === 0 || l > 0.98), j = l > 0 && l < 1 ? Math.abs(Math.sin(l * 26)) * 14 * l : (this.jolt.get(n) ?? 0) * 4; rows.push({ y, draw: (g) => drawChest(g, x, y, { open, lock: !!s.lock && this.shut, lift: j, t, rich: i.tier > 3 ? 2 : i.tier > 1 ? 1 : 0 }) }); }
      if (s.kind === 'pick') rows.push({ y, draw: (g) => drawPick(g, s.look, x, y, this.back(n, s.hours) <= 0, t, this.jolt.get(n) ?? 0) });
      if (s.kind === 'bed') { const ripe = this.back(n, 10) <= 0, w = this.wild(s); rows.push({ y, draw: (g) => { g.fillStyle(0x000000, 0.2); g.fillEllipse(x, y + 5, 124, 40); g.fillStyle(0x4a3020, 1); g.fillEllipse(x, y + 2, 116, 34); g.fillStyle(0x6a4830, 0.8); g.fillEllipse(x - 8, y - 1, 84, 20); [-36, 0, 36].forEach((d, k) => { const p = getPlant(w[k]); if (p) drawCrop(g, x + d, y + (k === 1 ? 5 : -2), { plant: p, k: ripe ? 1 : 0.35, ripe, size: 0.85 }, t); }); } }); }
      if (s.kind === 'bells') for (let k = 0; k < 4; k++) { const b = this.bellAt(s, k); rows.push({ y: b.y, draw: (g) => drawBell(g, b.x, b.y, BELLS[k], this.rings[k], at(b), t) }); }
      if (s.kind === 'statues') for (let k = 0; k < KINGS; k++) { const b = this.kingAt(s, k); rows.push({ y: b.y, draw: (g) => drawKing(g, b.x, b.y, this.kings[k], this.kings[k] === 1, at(b), t) }); }
    });
    if (i.id === CAY) this.cross(P, rows, dt);
    drawSkiff(P, SKIFF.x, SKIFF.y, findElementDef(Save.S().element)?.color ?? 0xff7a2f, t, at(SKIFF));
    for (const q of rows.sort((a, b) => a.y - b.y)) q.draw(q.y <= this.py ? B : F);

    for (const s of this.sparks) { s.t += dt; s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 460 * dt; A.fillStyle(s.c, 1 - s.t / 0.8); A.fillCircle(s.x, s.y, 4.4 * (1 - s.t)); } this.sparks = this.sparks.filter((s) => s.t < 0.8);
    for (const f of this.flying) { f.t += dt * 1.15; if (f.t < 0) continue; const o = clamp(f.t / 0.28, 0, 1), e = clamp((f.t - 0.6) / 0.4, 0, 1) ** 2, x0 = f.x + Math.cos(f.a) * f.d * o, y0 = f.y + Math.sin(f.a) * f.d * o * 0.6 - Math.sin(o * Math.PI) * 30, x = x0 + (this.px - x0) * e, y = y0 + (this.py - 20 - y0) * e, r = (17 * o + 2) * (1 - e * 0.5); A.fillStyle(0xffffff, 0.24 * (1 - e)); A.fillCircle(x, y, r * 1.5); drawHaul(A, f.token, x, y, r); } this.flying = this.flying.filter((f) => f.t < 1);
    const sea = seaAt(i.x, i.y)?.id;
    if (sea === 'dark') { for (const [q, a] of [[0.9, 0.22], [1.1, 0.3], [1.35, 0.42]]) { H.lineStyle(1000, 0x02030a, a); H.strokeCircle(this.px, this.py - 10, 210 * q + 500 + Math.sin(t * 6) * 3); } } else if (sea === 'squall') for (let k = 0; k < 70; k++) { const q = (t * (1.5 + (k % 5) * 0.15) + k * 0.137) % 1, x = (k * 89.3) % 1000; H.lineStyle(1.5, 0xbfd8ff, 0.34); H.lineBetween(x - q * 30, q * 680 - 20, x - q * 30 - 5, q * 680 - 3); } else if (sea === 'ice') for (let k = 0; k < 50; k++) { const q = (t * (0.1 + (k % 4) * 0.03) + k * 0.113) % 1; H.fillStyle(0xffffff, 0.8); H.fillCircle((k * 131.7 + Math.sin(t + k) * 26) % 960, q * 660 - 10, 1.5 + (k % 3) * 0.8); }
    let y = 566; for (let k = this.lines.length - 1; k >= 0; k--) { const l = this.lines[k], age = t - l.at; y -= l.t.height; l.t.setY(y).setAlpha(clamp((6.5 - age) * 1.5, 0, 1)); if (age > 6.5) { l.t.destroy(); this.lines.splice(k, 1); } }
  }

  private cross(P: G, rows: { y: number; draw: (g: G) => void }[], dt: number): void {
    const t = this.t, H = this.hidden;
    for (const h of this.holes) { P.fillStyle(0x8a6a3e, 0.9); P.fillEllipse(h.x + 9, h.y - 7, 30, 15); P.fillStyle(0x2a1c10, 1); P.fillEllipse(h.x, h.y, 32, 17); const c = h.near < 90 ? 0xff9a3a : h.near < 170 ? 0xffe08a : 0x8ab0d0, a = clamp(1.6 - (t - h.born), 0, 1); if (a > 0) { P.lineStyle(4, c, a); P.strokeEllipse(h.x, h.y, 44 + (1 - a) * 70, 24 + (1 - a) * 38); } }
    if (this.deep) { P.fillStyle(0x8a6a3e, 1); P.fillEllipse(H.x, H.y, 40 + this.deep * 14, 22 + this.deep * 7); P.fillStyle(0x1e140a, 1); P.fillEllipse(H.x, H.y, 26 + this.deep * 12, 13 + this.deep * 6); }
    if (this.found) { const k = clamp((t - this.found) / 0.75, 0, 1); rows.push({ y: H.y + 2, draw: (g) => drawChest(g, H.x, H.y + (1 - k) * 22, { open: k >= 1, lock: false, lift: k * 10 + (k < 1 ? Math.abs(Math.sin(k * 30)) * 6 : 0), t, rich: this.i.tier > 3 ? 2 : 1 }) }); return; }
    // The needle floats by the digger: it swings wide far off and settles as it nears. A better compass swings less.
    const d = Math.hypot(H.x - this.px, H.y - this.py), want = Math.atan2(H.y - this.py, H.x - this.px) + Math.sin(t * 2.3) * clamp(d / 420, 0.04, 0.8) / Math.max(1, tool('compass')); this.needle = turnTo(this.needle, want, dt * 5);
    const A = this.gAir, x = this.px + 44, y = this.py - 62, c = Math.cos(this.needle), n = Math.sin(this.needle), hot = clamp(1 - d / 240, 0, 1);
    A.fillStyle(0x1a120a, 1); A.fillCircle(x, y, 23); A.fillStyle(0xd8a84a, 1); A.fillCircle(x, y, 21); A.fillStyle(0xf8f0dc, 1); A.fillCircle(x, y, 17); A.fillStyle(0xff6a3a, hot * (0.3 + 0.2 * Math.sin(t * (4 + hot * 12)))); A.fillCircle(x, y, 17);
    A.fillStyle(0xd8342a, 1); A.fillTriangle(x + c * 14, y + n * 14, x - n * 4.5, y + c * 4.5, x + n * 4.5, y - c * 4.5); A.fillStyle(0x3a4454, 1); A.fillTriangle(x - c * 14, y - n * 14, x - n * 4.5, y + c * 4.5, x + n * 4.5, y - c * 4.5); A.fillStyle(0xd8a84a, 1); A.fillCircle(x, y, 3);
  }
}
