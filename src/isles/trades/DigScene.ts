import Phaser from 'phaser';
import { Music, Sfx } from '../../audio';
import { TownWalker } from '../../campaign/town/TownWalker';
import { drawPad } from '../../hub/MineArt';
import { rockMult } from '../../potions/PotionSave';
import { FONT_DISPLAY, FONT_UI } from '../../ui';
import * as PlayerData from '../../data/PlayerData';
import { getArea, getEncounter } from '../IslesRegistry';
import * as Save from '../IslesSave';
import type { IslesFightPayload } from '../IslesTypes';
import { WorldDialogue } from '../world/WorldDialogue';
import { drawCrawler, drawGauge, drawHandTool, drawHeart, drawLadder, drawLift, drawTiles, steamPuff } from './DigArt';
import { at, type Cell, CELL, COLS, type Floor, genFloor, mid, ROWS } from './DigGen';
import { DIG_SITES, type DigSite, TWIST_TEXT } from './DigSites';
import { getGood } from './Goods';
import { drawGood, drawKeg, drawToken } from './TradeArt';
import { GUARD_FLOORS, guardId } from './TradeFights';
import type { DigRun } from './TradeState';
import { deed, gather, settleHaul, T, tokenName } from './Works';

/**
 * Down a court's mine. A floor is solid rock to be dug through in the dark: ore and chests to carry off, things that live
 * down there, and a ladder under one of the rocks that the draught gives away. The Boilerworks drill is kept off the red;
 * the powder mine is blown apart with a few kegs. `T().dig` holds the run, so a guardian can be fought in the arena between floors.
 */

const RAD = 12, SPEED = 188, REACH = 76, W_PX = COLS * CELL, H_PX = ROWS * CELL;
const VENT_R = 104, BLAST = CELL * 2.15, SEAM = CELL * 1.45, FUSE = 1.9, LODE_MS = 80;
/** How far the dark hangs over the edge of the screen, so that a shake never shows past it. */
const OVER = 40;

interface Crawler { x: number; y: number; hp: number; max: number; a: number; moth: boolean; stun: number; hurt: number; vx: number; vy: number; turn: number }
interface Keg { x: number; y: number; t: number; chain: Chain }
interface Chain { ore: string[]; pending: number }
interface Fx { kind: 'bit' | 'puff' | 'boom' | 'pick'; x: number; y: number; vx: number; vy: number; t: number; life: number; c: number; r: number; token?: string }

export class DigScene extends Phaser.Scene {
  private site!: DigSite;
  private run!: DigRun;
  private f!: Floor;
  private walker!: TownWalker;
  private px = 0; private py = 0;
  private aim = 0;
  private t = 0;
  private dirty = true;
  private seen = '';
  private gChest!: Phaser.GameObjects.Graphics;
  private gTiles!: Phaser.GameObjects.Graphics; private gLow!: Phaser.GameObjects.Graphics; private gTool!: Phaser.GameObjects.Graphics; private gHigh!: Phaser.GameObjects.Graphics; private gHud!: Phaser.GameObjects.Graphics;
  private dark!: Phaser.GameObjects.RenderTexture;
  private light!: Phaser.GameObjects.Graphics; private glim!: Phaser.GameObjects.Graphics;
  private title!: Phaser.GameObjects.Text; private prompt!: Phaser.GameObjects.Text; private count!: Phaser.GameObjects.Text;
  private toasts: { t: Phaser.GameObjects.Text; until: number }[] = [];
  private keys!: Record<string, Phaser.Input.Keyboard.Key>;
  private menu!: WorldDialogue;
  private crawlers: Crawler[] = []; private kegs: Keg[] = []; private fx: Fx[] = [];
  private falls: { x: number; y: number; t: number }[] = []; private gas: { x: number; y: number; r: number; until: number }[] = [];
  private steam = 0; private swing = 0; private stunned = 0; private safe = 0; private choke = 0; private nextFall = 0; private quake = 0;
  private digging = false; private right = false; private click = false;
  private over: Phaser.GameObjects.GameObject[] | null = null;
  private leaving = false;
  private drift: { x: number; y: number; a: number }[] = [];

  constructor() { super({ key: 'DigScene' }); }

  /** Nothing is held or opened over a mine: crates wait for daylight. */
  ownsTab(): boolean { return true; }
  crateWait(): boolean { return true; }

  init(data: { site: string; floor: number }): void {
    const was = T().dig;
    this.site = DIG_SITES[data.site] ?? DIG_SITES.boilerworks;
    this.run = data.floor === 0 && was ? was : { site: this.site.id, floor: data.floor || 1, hearts: this.maxHearts(), kegs: 4 + 2 * (T().tools.pouch ?? 0), haul: [], best: 0 };
    this.site = DIG_SITES[this.run.site] ?? this.site;
    T().dig = this.run;
    Save.persist();
  }
  private maxHearts(): number { return 4 + (T().tools.vest ?? 0); }

  create(): void {
    this.t = 0; this.leaving = false; this.over = null; this.toasts = [];
    Music.play('campaign');
    this.cameras.main.setBackgroundColor(0x050304);
    this.gTiles = this.add.graphics().setDepth(-100); this.gLow = this.add.graphics().setDepth(-50); this.gTool = this.add.graphics(); this.gHigh = this.add.graphics().setDepth(1000);
    this.gChest = this.add.graphics().setDepth(-49).setScale(0.5);
    this.gHud = this.add.graphics().setScrollFactor(0).setDepth(3000);
    const { width: W, height: H } = this.scale;
    this.dark = this.add.renderTexture(-OVER, -OVER, W + OVER * 2, H + OVER * 2).setOrigin(0, 0).setScrollFactor(0).setDepth(1500);
    this.light = this.make.graphics({}, false); this.glim = glow(this.make.graphics({}, false), 64);
    const text = (x: number, y: number, size: number, ox = 0): Phaser.GameObjects.Text => this.add.text(x, y, '', { fontFamily: FONT_DISPLAY, fontSize: `${size}px`, color: '#ffe2b0', stroke: '#000', strokeThickness: 5 }).setOrigin(ox, 0).setScrollFactor(0).setDepth(3001);
    this.title = text(18, 12, 18); this.count = text(0, 0, 14); this.prompt = text(W / 2, H - 58, 16, 0.5);
    this.keys = this.input.keyboard!.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT,E,SPACE,Q,ESC,ENTER') as Record<string, Phaser.Input.Keyboard.Key>;
    this.input.keyboard!.addCapture('SPACE');
    this.click = this.right = false;
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => { if (p.rightButtonDown()) this.right = true; else this.click = true; });
    this.menu = new WorldDialogue(this);
    this.walker = new TownWalker(this, Save.S().element, 0, 0);
    this.drift = Array.from({ length: 34 }, () => ({ x: Math.random() * W, y: Math.random() * H, a: Math.random() }));
    this.enter();
  }
  private lamp(): number { return Math.round((178 + 38 * (T().tools.lamp ?? 0)) * (this.f?.twists.includes('dark') ? 0.68 : 1)); }

  /** A new floor. */
  private enter(): void {
    this.f = genFloor(this.site, this.run.floor, Math.random);
    glow(this.light, this.lamp());
    this.px = mid(this.f.start[0]); this.py = mid(this.f.start[1]) + 6;
    this.crawlers = this.f.crawlers.map((c) => this.crawler(c.x, c.y, c.moth));
    this.kegs = []; this.fx = []; this.falls = []; this.gas = []; this.steam = 0; this.swing = 0; this.stunned = 0; this.choke = 0;
    this.safe = this.t + 1.5; this.nextFall = this.t + 6; this.quake = this.f.twists.includes('lode') ? this.t + LODE_MS : 0;
    this.dirty = true;
    Save.persist();
    this.title.setText(`${this.site.name.replace(/^the /, 'THE ').toUpperCase()}: FLOOR ${this.run.floor}`);
    this.follow(true);
    this.cameras.main.fadeIn(350, 0, 0, 0);
    for (const w of this.f.twists) this.toast(TWIST_TEXT[w]);
    this.say(deed(`depth:${this.site.id}:${this.run.floor}`));
  }
  private crawler(x: number, y: number, moth: boolean): Crawler { const hp = (moth ? 2 : 3) + Math.floor(this.run.floor / 3); return { x, y, hp, max: hp, a: Math.random() * 6.28, moth, stun: 0, hurt: 0, vx: 0, vy: 0, turn: 0 }; }

  // ── The rock ─────────────────────────────────────────────────────────

  private cell(x: number, y: number): Cell | undefined { const cx = Math.floor(x / CELL), cy = Math.floor(y / CELL); return cx < 0 || cy < 0 || cx >= COLS || cy >= ROWS ? undefined : this.f.cells[at(cx, cy)]; }
  private blocked(x: number, y: number, r = RAD): boolean {
    for (let cy = Math.floor((y - r) / CELL); cy <= Math.floor((y + r) / CELL); cy++) for (let cx = Math.floor((x - r) / CELL); cx <= Math.floor((x + r) / CELL); cx++) {
      const c = this.f.cells[at(cx, cy)];
      if (!c || c.k === 'floor') continue;
      const qx = Phaser.Math.Clamp(x, cx * CELL, (cx + 1) * CELL), qy = Phaser.Math.Clamp(y, cy * CELL, (cy + 1) * CELL);
      if (Math.hypot(x - qx, y - qy) < r) return true;
    }
    return false;
  }
  /** The first solid thing in front of the tool. */
  private facing(): [number, number] | null {
    for (let d = 14; d <= REACH; d += 4) {
      const x = this.px + Math.cos(this.aim) * d, y = this.py + Math.sin(this.aim) * d, c = this.cell(x, y);
      if (c && c.k !== 'floor') return [Math.floor(x / CELL), Math.floor(y / CELL)];
    }
    return null;
  }

  private strike(cx: number, cy: number, dmg: number): void {
    const c = this.f.cells[at(cx, cy)], x = mid(cx), y = mid(cy);
    if (c.k === 'wall' || (c.k === 'hard' && this.site.tool === 'powder')) { if (this.site.tool === 'powder') { Sfx.play('clang'); this.toastOnce(c.k === 'wall' ? 'That is the edge of the diggings.' : 'Granite. Only a keg will shift it.'); } return; }
    c.hp -= dmg * rockMult();
    this.dirty = true;
    for (let i = 0; i < 2; i++) this.bit(x, y, c.ore ? getGood(c.ore)!.color : this.site.wall);
    if (c.hp <= 0) this.shatter(cx, cy, null);
  }

  /** A cell gives way. `chain`: it was a blast that did it. */
  private shatter(cx: number, cy: number, chain: Chain | null): void {
    const i = at(cx, cy), c = this.f.cells[i], x = mid(cx), y = mid(cy);
    if (c.k === 'floor' || c.k === 'wall') return;
    this.f.cells[i] = { k: 'floor', hp: 0, max: 0 };
    this.dirty = true;
    for (let k = 0; k < 7; k++) this.bit(x, y, c.ore ? getGood(c.ore)!.color : c.k === 'seam' ? 0x2a2624 : c.k === 'hard' ? this.site.hard : this.site.wall);
    if (!chain) Sfx.play(c.ore ? 'crystal-shatter' : 'rock-throw');
    if (c.ore) { if (chain) chain.ore.push(c.ore); this.keep(`good:${c.ore}:1`, x, y); this.say([...deed('mined'), ...deed(`ore:${c.ore}`)]); }
    if (c.k === 'seam' && chain) { chain.pending++; this.time.delayedCall(130, () => { if (!this.leaving) this.blast(x, y, SEAM, chain); }); }
    if (c.hides === 'ladder') { this.f.found = true; Sfx.play('unlock'); this.toast('The way down'); }
    if (c.hides === 'keg') { this.run.kegs++; Sfx.play('unlock'); this.toast('A keg'); }
    if (c.hides === 'gas') { this.gas.push({ x, y, r: 74, until: this.t + 10 }); Sfx.play('smoke'); }
    if (c.hides === 'crawler') this.crawlers.push(this.crawler(x, y, false));
  }
  private bit(x: number, y: number, c: number): void { const a = Math.random() * 6.28, v = 40 + Math.random() * 130; this.fx.push({ kind: 'bit', x: x + Math.cos(a) * 12, y: y + Math.sin(a) * 12, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, t: 0, life: 0.5 + Math.random() * 0.3, c, r: 2 + Math.random() * 4 }); }
  private keep(token: string, x: number, y: number): void { this.run.haul.push(token); this.fx.push({ kind: 'pick', x, y, vx: 0, vy: 0, t: 0, life: 0.55, c: 0, r: 0, token }); }

  // ── Kegs and steam ───────────────────────────────────────────────────

  private special(): void {
    if (this.site.tool === 'steam') {
      if (this.steam < 0.25) { Sfx.play('ui-denied'); return; }
      const power = this.steam; this.steam = 0;
      Sfx.play('gust');
      this.fx.push({ kind: 'puff', x: this.px, y: this.py, vx: 0, vy: 0, t: 0, life: 0.55, c: 0xe8f0f4, r: VENT_R });
      this.gas = this.gas.filter((g) => Math.hypot(g.x - this.px, g.y - this.py) > g.r + 50);
      for (const c of this.crawlers) { const d = Math.hypot(c.x - this.px, c.y - this.py); if (d < VENT_R + 14) { const k = 420 * (1 - d / 240); c.vx = (c.x - this.px) / (d || 1) * k; c.vy = (c.y - this.py) / (d || 1) * k; c.stun = 1.4; this.wound(c, 1 + power); } }
      return;
    }
    if (this.run.kegs < 1) { Sfx.play('ui-denied'); this.toastOnce('No kegs left. There are some in the walls.'); return; }
    let x = this.px + Math.cos(this.aim) * 26, y = this.py + Math.sin(this.aim) * 26;
    if (this.blocked(x, y, 8)) { x = this.px; y = this.py; }
    this.run.kegs--;
    this.kegs.push({ x, y, t: FUSE, chain: { ore: [], pending: 1 } });
    Sfx.play('sizzle');
  }

  private blast(x: number, y: number, r: number, chain: Chain): void {
    Sfx.play(r > SEAM ? 'explosion-large' : 'explosion-small');
    this.cameras.main.shake(r > SEAM ? 260 : 120, r > SEAM ? 0.012 : 0.006);
    this.fx.push({ kind: 'boom', x, y, vx: 0, vy: 0, t: 0, life: 0.45, c: 0xffb04a, r });
    for (let cy = Math.floor((y - r) / CELL); cy <= Math.floor((y + r) / CELL); cy++) for (let cx = Math.floor((x - r) / CELL); cx <= Math.floor((x + r) / CELL); cx++) if (this.f.cells[at(cx, cy)] && cx >= 0 && cx < COLS && Math.hypot(mid(cx) - x, mid(cy) - y) < r) this.shatter(cx, cy, chain);
    for (const c of this.crawlers) { const d = Math.hypot(c.x - x, c.y - y); if (d < r + 16) { c.vx = (c.x - x) / (d || 1) * 300; c.vy = (c.y - y) / (d || 1) * 300; this.wound(c, r > SEAM ? 8 : 3); } }
    for (const k of this.kegs) if (k.t > 0.12 && Math.hypot(k.x - x, k.y - y) < r + 10) k.t = 0.12;
    if (Math.hypot(this.px - x, this.py - y) < r * 0.92) this.hurt('Your own keg');
    if (r > SEAM && this.f.twists.includes('loose')) for (let i = 0; i < 3; i++) this.drop(x + (Math.random() - 0.5) * 260, y + (Math.random() - 0.5) * 220);
    if (--chain.pending > 0) return;
    if (chain.ore.length >= 3) { for (const o of chain.ore) this.keep(`good:${o}:1`, x, y); this.toast(`${chain.ore.length} in one blast: double ore`); Sfx.play('reward-big'); }
    if (chain.ore.length >= 4) this.say(deed('blast4'));
  }
  private drop(x: number, y: number): void { if (this.cell(x, y)?.k === 'floor') this.falls.push({ x, y, t: 1 }); }

  private wound(c: Crawler, n: number): void {
    c.hp -= n; c.hurt = 0.12;
    if (c.hp > 0) return;
    this.crawlers.splice(this.crawlers.indexOf(c), 1);
    for (let i = 0; i < 10; i++) this.bit(c.x, c.y, c.moth ? 0xb8a8e8 : 0x8a7880);
    Sfx.play('whip');
    if (Math.random() < 0.45) this.keep(`coins:${3 + this.run.floor}`, c.x, c.y);
    this.say(deed('pest'));
  }

  private hurt(by: string): void {
    if (this.t < this.safe || this.over) return;
    this.safe = this.t + 1.4; this.run.hearts--;
    Sfx.play('ui-denied'); Sfx.play('explosion-small');
    this.cameras.main.shake(180, 0.01); this.cameras.main.flash(120, 160, 20, 20);
    if (this.run.hearts <= 0) this.finish(false, by);
  }

  // ── Coming and going ─────────────────────────────────────────────────

  private near(x: number, y: number, r: number): boolean { return Math.hypot(this.px - x, this.py - y) < r; }
  private offer(): { text: string; go: () => void } | null {
    for (const c of this.f.chests) if (!c.open && this.near(c.x, c.y, 46)) return { text: 'Open the chest', go: () => this.openChest(c) };
    const [lx, ly] = this.f.ladder, guard = GUARD_FLOORS.includes(this.run.floor);
    if (this.f.found && this.near(mid(lx), mid(ly), 44)) return { text: guard ? 'Climb down. Something is awake down there' : 'Climb down', go: () => this.down(guard) };
    if (this.near(mid(this.f.start[0]), mid(this.f.start[1]), 40)) return { text: 'Take the lift up, and keep everything', go: () => this.finish(true) };
    return null;
  }
  private openChest(c: Floor['chests'][number]): void {
    c.open = 0.01;
    Sfx.play('unlock');
    const n = this.run.floor, r = Math.random(), ore = this.site.ore[Math.min(5, n)], got = [`coins:${14 + n * 7}`];
    got.push(r < 0.3 ? `good:${ore[ore.length - 1][0]}:1` : r < 0.5 ? 'seed:emberthirst:1' : r < 0.68 ? `seed:${n > 3 ? 'everwick' : 'emberpepper'}:1` : r < 0.86 ? `crate:treasure-${n > 3 ? 'rare' : 'common'}` : 'orbs:1');
    for (const g of got) this.keep(g, c.x, c.y);
    this.toast(got.map(tokenName).join(', '));
    this.say(deed('chest'));
  }
  private down(guard: boolean): void {
    Sfx.play('gear-turn');
    if (!guard) { this.go(() => { this.run.floor++; this.enter(); this.leaving = false; }); return; }
    const s = Save.S(), area = getArea(this.site.id)!, spot = area.pois.find((p) => p.kind === 'trade' && p.id === `dig:${this.site.id}`);
    const pos = spot && 'at' in spot ? { x: spot.at.x, y: spot.at.y + 46 } : { ...area.spawn };
    const id = guardId(this.site.id, this.run.floor), foe = getEncounter(id)!;
    const isles: IslesFightPayload = { slot: Save.activeIndex(), kind: 'trade', id, court: this.site.id, trade: { what: 'dig', site: this.site.id, floor: this.run.floor }, area: this.site.id, pos, hard: s.hard };
    Save.setPlace(this.site.id, pos);
    Sfx.play('boss-intro');
    this.go(() => this.scene.start('ArenaScene', { elementId: s.element, enemyElementId: foe.foeElement, difficulty: Math.min(5, foe.difficulty + (s.hard ? 1 : 0)), isles, playerFocus: PlayerData.getEquippedFocus(s.element) }));
  }
  private go(then: () => void): void {
    if (this.leaving) return;
    this.leaving = true;
    this.cameras.main.fadeOut(300, 0, 0, 0);
    this.cameras.main.once('camerafadeoutcomplete', then);
  }

  /** Out: by the lift with all of it, or carried out with half. */
  private finish(whole: boolean, by = ''): void {
    if (this.over) return;
    T().dig = null;
    const got = settleHaul(this.run.haul, whole), { width: W, height: H } = this.scale, objs: Phaser.GameObjects.GameObject[] = [];
    Sfx.play(whole ? 'reward-big' : 'boss-intro');
    const g = this.add.graphics().setScrollFactor(0).setDepth(4000), rows = Math.max(1, Math.ceil(got.tokens.length / 2)), h = 130 + rows * 38, y = H / 2 - h / 2;
    g.fillStyle(0x000000, 0.66); g.fillRect(0, 0, W, H); g.fillStyle(0x24160c, 1); g.fillRoundedRect(W / 2 - 290, y, 580, h, 16); g.lineStyle(3, whole ? 0xffc43a : 0x9a3b3b, 1); g.strokeRoundedRect(W / 2 - 290, y, 580, h, 16);
    objs.push(g);
    const text = (x: number, ty: number, s: string, size: number, color: string, ox: number, ui = false): void => { objs.push(this.add.text(x, ty, s, { fontFamily: ui ? FONT_UI : FONT_DISPLAY, fontSize: `${size}px`, color, stroke: '#000', strokeThickness: 3 }).setOrigin(ox, 0.5).setScrollFactor(0).setDepth(4001)); };
    text(W / 2, y + 30, whole ? 'BACK IN DAYLIGHT' : 'CARRIED OUT', 26, whole ? '#ffd27a' : '#e07a7a', 0.5);
    text(W / 2, y + 58, whole ? `Floor ${this.run.floor}` : `${by} got you on floor ${this.run.floor}. You kept half of it.`, 14, '#d8c8b0', 0.5, true);
    got.tokens.forEach((t, i) => { const x = W / 2 - 250 + (i % 2) * 280, ty = y + 92 + Math.floor(i / 2) * 38; drawToken(g, t, x, ty, 14); text(x + 28, ty, tokenName(t), 15, '#f2e6d0', 0, true); });
    if (!got.tokens.length) text(W / 2, y + 92, 'Nothing but dust.', 15, '#a89880', 0.5, true);
    text(W / 2, y + h - 18, '[E / click]', 13, '#b8a890', 0.5, true);
    this.over = objs;
    this.safe = this.t + 0.7;
  }

  // ── Frame ────────────────────────────────────────────────────────────

  private say(m: string[]): void { for (const s of m) this.toast(s); }
  private told = new Map<string, number>();
  private toastOnce(s: string): void { if ((this.told.get(s) ?? -9) > this.t - 5) return; this.told.set(s, this.t); this.toast(s); }
  private toast(s: string): void {
    const t = this.add.text(this.scale.width / 2, 0, s, { fontFamily: FONT_UI, fontSize: '16px', color: '#fff2d8', stroke: '#000', strokeThickness: 5, align: 'center', wordWrap: { width: 720 } }).setOrigin(0.5).setScrollFactor(0).setDepth(3002);
    this.toasts.push({ t, until: this.t + 3 + s.length * 0.02 });
    if (this.toasts.length > 5) this.toasts.shift()!.t.destroy();
  }
  private follow(snap: boolean): void {
    const cam = this.cameras.main, { width, height } = this.scale, fit = (v: number, span: number, view: number): number => (span <= view ? (span - view) / 2 : Phaser.Math.Clamp(v, 0, span - view));
    const x = fit(this.px - width / 2, W_PX, width), y = fit(this.py - height / 2, H_PX, height), k = snap ? 1 : 0.16;
    cam.setScroll(Math.round((cam.scrollX + (x - cam.scrollX) * k) * 2) / 2, Math.round((cam.scrollY + (y - cam.scrollY) * k) * 2) / 2);
  }

  update(_n: number, raw: number): void {
    const dt = Math.min(raw, 50) / 1000, k = this.keys, JD = Phaser.Input.Keyboard.JustDown;
    const act = JD(k.E) || JD(k.ENTER), esc = JD(k.ESC), q = JD(k.Q), click = this.click, right = this.right || q;
    this.click = this.right = false;
    if (this.leaving) return;
    this.menu.update(raw);
    if (this.menu.isOpen) {
      if (JD(k.W) || JD(k.UP)) this.menu.move(-1);
      if (JD(k.S) || JD(k.DOWN)) this.menu.move(1);
      if (act) this.menu.advance(); else if (click) this.menu.advance(true);
      if (esc) this.menu.close();
      return;
    }
    this.t += dt;
    if (this.over) {
      if ((act || click || JD(k.SPACE)) && this.t > this.safe) {
        const area = getArea(this.site.id)!, p = area.pois.find((o) => o.kind === 'trade' && o.id === `dig:${this.site.id}`);
        this.go(() => this.scene.start('IsleWorldScene', { area: this.site.id, pos: p && 'at' in p ? { x: p.at.x, y: p.at.y + 46 } : area.spawn }));
      }
      this.paint(dt, null);
      return;
    }
    if (esc) {
      this.menu.open({ name: 'Paused', lines: ['The lift is where you came in.'], accent: this.site.color, choices: [{ label: 'Back to work', pick: () => {} }, { label: 'Give up: be carried out with half of it', pick: () => this.finish(false, 'Good sense') }] });
      return;
    }
    const ptr = this.input.activePointer;
    ptr.updateWorldPoint(this.cameras.main);
    this.aim = Math.atan2(ptr.worldY - this.py, ptr.worldX - this.px);
    let vx = +(k.D.isDown || k.RIGHT.isDown) - +(k.A.isDown || k.LEFT.isDown), vy = +(k.S.isDown || k.DOWN.isDown) - +(k.W.isDown || k.UP.isDown);
    const free = this.t > this.stunned, len = Math.hypot(vx, vy) || 1;
    if (!free) vx = vy = 0;
    const v = SPEED * (this.digging ? 0.72 : 1) * dt, nx = this.px + vx / len * v, ny = this.py + vy / len * v;
    if (vx && !this.blocked(nx, this.py)) this.px = nx;
    if (vy && !this.blocked(this.px, ny)) this.py = ny;
    // Slip round a corner that is only just in the way.
    if (vx && !vy && this.blocked(nx, this.py)) for (const s of [-1, 1]) if (!this.blocked(nx, this.py + s * 14)) { if (!this.blocked(this.px, this.py + s * v)) this.py += s * v; break; }
    if (vy && !vx && this.blocked(this.px, ny)) for (const s of [-1, 1]) if (!this.blocked(this.px + s * 14, ny)) { if (!this.blocked(this.px + s * v, this.py)) this.px += s * v; break; }

    this.digging = free && (ptr.leftButtonDown() || k.SPACE.isDown);
    if (free && right) this.special();
    this.dig(dt);
    this.dangers(dt);
    if (this.over || this.leaving) { this.paint(dt, null); return; }
    const o = this.offer();
    if (act && o) o.go();
    this.walker.update(raw, this.px, this.py, !!(vx || vy), this.aim);
    if (!this.leaving) { this.follow(false); this.paint(dt, o?.text ?? null); }
  }

  private dig(dt: number): void {
    const cell = this.facing();
    if (this.site.tool === 'steam') {
      const bore = T().tools.drill ?? 0;
      if (!this.digging) { this.steam = Math.max(0, this.steam - dt * 0.5); return; }
      this.steam += dt * 0.3 / (1 + bore * 0.18);
      if (this.steam >= 1) {
        this.steam = 0; this.stunned = this.t + 1.1; this.digging = false;
        Sfx.play('explosion-medium');
        for (let i = 0; i < 6; i++) this.fx.push({ kind: 'puff', x: this.px + Math.cos(i) * 24, y: this.py + Math.sin(i) * 24, vx: 0, vy: 0, t: 0, life: 0.7, c: 0xffffff, r: 40 });
        this.hurt('A burst drill');
        return;
      }
      const s = this.steam, rate = (s < 0.3 ? 2.2 : s < 0.45 ? 4 : s < 0.8 ? 8 : 12) * (1 + bore * 0.25);
      if (Math.floor(this.t * 9) !== Math.floor((this.t - dt) * 9)) Sfx.play('hammer-forge');
      if (cell) this.strike(cell[0], cell[1], rate * dt);
      for (const c of [...this.crawlers]) if (this.reached(c, 62)) this.wound(c, rate * 0.7 * dt);
      return;
    }
    const was = this.swing;
    this.swing = this.swing > 0 ? this.swing + dt / 0.3 : this.digging ? 0.01 : 0;
    if (was < 0.5 && this.swing >= 0.5) {
      for (const c of [...this.crawlers]) if (this.reached(c, 60)) { c.vx = Math.cos(this.aim) * 220; c.vy = Math.sin(this.aim) * 220; c.stun = Math.max(c.stun, 0.25); this.wound(c, 1); }
      if (cell) { Sfx.play('rock-throw'); this.strike(cell[0], cell[1], 1); }
    }
    if (this.swing >= 1) this.swing = 0;
  }
  private reached(c: Crawler, r: number): boolean { const dx = c.x - this.px, dy = c.y - this.py; return Math.hypot(dx, dy) < r && Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(dy, dx) - this.aim)) < 0.8; }

  private dangers(dt: number): void {
    for (const c of [...this.crawlers]) {
      c.hurt = Math.max(0, c.hurt - dt); c.stun = Math.max(0, c.stun - dt);
      const dx = this.px - c.x, dy = this.py - c.y, d = Math.hypot(dx, dy);
      const step = (mx: number, my: number): void => { if (c.moth) { c.x = Phaser.Math.Clamp(c.x + mx, 60, W_PX - 60); c.y = Phaser.Math.Clamp(c.y + my, 60, H_PX - 60); return; } if (!this.blocked(c.x + mx, c.y, 11)) c.x += mx; else c.turn = 0; if (!this.blocked(c.x, c.y + my, 11)) c.y += my; else c.turn = 0; };
      step(c.vx * dt, c.vy * dt); const drag = 0.02 ** dt; c.vx *= drag; c.vy *= drag;
      if (c.stun > 0) continue;
      const sees = d < (c.moth ? 190 : 230);
      if (sees) c.a = Math.atan2(dy, dx) + (c.moth ? Math.sin(this.t * 3 + c.max) * 0.9 : 0); else if (this.t > c.turn) { c.a = Math.random() * 6.28; c.turn = this.t + 1 + Math.random() * 2; }
      const v = (sees ? (c.moth ? 92 : 104 + this.run.floor * 4) : 34) * dt; step(Math.cos(c.a) * v, Math.sin(c.a) * v);
      if (d < 25) { c.vx = -dx / (d || 1) * 260; c.vy = -dy / (d || 1) * 260; this.hurt(c.moth ? 'A lamp moth' : 'A soot crawler'); }
    }
    for (const g of [...this.kegs]) { g.t -= dt; if (g.t <= 0) { this.kegs.splice(this.kegs.indexOf(g), 1); this.blast(g.x, g.y, BLAST, g.chain); } }
    for (const r of [...this.falls]) { r.t -= dt; if (r.t <= 0) { this.falls.splice(this.falls.indexOf(r), 1); Sfx.play('rock-throw'); for (let i = 0; i < 8; i++) this.bit(r.x, r.y, this.site.wall); if (this.near(r.x, r.y, 36)) this.hurt('A falling rock'); for (const c of [...this.crawlers]) if (Math.hypot(c.x - r.x, c.y - r.y) < 36) this.wound(c, 4); } }
    const loose = this.f.twists.includes('loose'), late = this.quake > 0 && this.t > this.quake;
    if (late && this.t - dt <= this.quake) { this.toast('The roof is going. Get out!'); Sfx.play('quake'); this.cameras.main.shake(900, 0.008); }
    if ((loose || late) && this.t > this.nextFall) { this.nextFall = this.t + (late ? 0.55 : 3.2 + Math.random() * 2.4); this.drop(this.px + (Math.random() - 0.5) * (late ? 260 : 90), this.py + (Math.random() - 0.5) * (late ? 220 : 90)); }
    this.gas = this.gas.filter((g) => g.until > this.t);
    const inGas = this.gas.some((g) => this.near(g.x, g.y, g.r));
    this.choke = inGas ? this.choke + dt : Math.max(0, this.choke - dt * 1.5);
    if (this.choke > 1.5) { this.choke = 0.4; this.hurt('Bad air'); }
    for (const w of this.f.vents) if (blowing(this.t, w.off) > 0 && this.near(w.x, w.y, 31)) this.hurt('A steam jet');
  }

  // ── Paint ────────────────────────────────────────────────────────────

  private paint(dt: number, offer: string | null): void {
    const cam = this.cameras.main, { width: W, height: H } = this.scale, t = this.t, x0 = Math.floor(cam.scrollX / CELL), y0 = Math.floor(cam.scrollY / CELL), view = `${x0},${y0}`;
    if (this.dirty || view !== this.seen) { this.dirty = false; this.seen = view; this.gTiles.clear(); drawTiles(this.gTiles, this.site, this.f, x0, y0, x0 + Math.ceil(W / CELL) + 1, y0 + Math.ceil(H / CELL) + 1); }
    const lo = this.gLow, hi = this.gHigh, h = this.gHud, tool = this.gTool, [lx, ly] = [mid(this.f.ladder[0]), mid(this.f.ladder[1])], sx = mid(this.f.start[0]), sy = mid(this.f.start[1]);
    this.gChest.clear(); lo.clear(); hi.clear(); h.clear(); tool.clear();
    drawLift(lo, sx, sy, t, this.near(sx, sy, 40));
    if (this.f.found) drawLadder(lo, lx, ly, GUARD_FLOORS.includes(this.run.floor), t, this.near(lx, ly, 44));
    for (const w of this.f.vents) {
      lo.fillStyle(0x141214, 1); lo.fillCircle(w.x, w.y, 17); lo.lineStyle(3, 0x8a7a5a, 1); lo.strokeCircle(w.x, w.y, 16); for (let i = -1; i <= 1; i++) lo.lineBetween(w.x + i * 8, w.y - 13, w.x + i * 8, w.y + 13);
      const b = blowing(t, w.off);
      if (b > 0) { for (let i = 0; i < 5; i++) { const q = (t * 2.2 + i / 5) % 1; steamPuff(hi, w.x + Math.sin(i * 5 + t * 8) * 6, w.y - q * 56, 12 + q * 18, 0.7 * (1 - q)); } } else if (b > -0.9) { lo.fillStyle(0xffffff, 0.3 + Math.sin(t * 30) * 0.2); lo.fillCircle(w.x, w.y, 12); }
    }
    for (const c of this.f.chests) { if (c.open) c.open = Math.min(1, c.open + dt * 3); drawPad(this.gChest, 'chest', c.x * 2, c.y * 2, 0, t * 1000, c.open); }
    for (const g of this.gas) { const a = Math.min(1, g.until - t); for (let i = 0; i < 9; i++) { const q = i * 0.7 + t * 0.35, r = g.r * (0.25 + (i % 3) * 0.26); hi.fillStyle(i % 2 ? 0xb8d84a : 0x8ab03a, 0.17 * a); hi.fillCircle(g.x + Math.cos(q) * r, g.y + Math.sin(q * 1.2) * r * 0.8, g.r * 0.52); } }
    for (const r of this.falls) { const q = 1 - r.t; lo.fillStyle(0x000000, 0.25 + q * 0.4); lo.fillEllipse(r.x, r.y + 4, 24 + q * 46, 12 + q * 24); lo.lineStyle(2, 0xff5a3a, 0.9); lo.strokeEllipse(r.x, r.y + 4, 72, 38); hi.fillStyle(0x1a1412, 1); hi.fillCircle(r.x, r.y - r.t * 330 - 8, 20); hi.fillStyle(this.site.wall, 1); hi.fillCircle(r.x - 2, r.y - r.t * 330 - 10, 16); }
    for (const g of this.kegs) { lo.lineStyle(2, 0xff7a3a, 0.35 + (g.t * 5 % 1) * 0.4); lo.strokeCircle(g.x, g.y, BLAST); drawKeg(hi, g.x, g.y, 12 + Math.max(0, 0.4 - g.t) * 8, t, true); }
    for (const c of this.crawlers) drawCrawler(hi, c.x, c.y + (c.moth ? Math.sin(t * 5 + c.max) * 5 : 0), c.a, t, c.moth, c.hurt > 0, c.stun > 0, c.hp / c.max);
    // What would be dug.
    const cell = this.over ? null : this.facing();
    if (cell && this.f.cells[at(...cell)].k !== 'wall') { lo.lineStyle(2, 0xffe2b0, 0.65); lo.strokeRect(cell[0] * CELL + 2, cell[1] * CELL + 2, CELL - 4, CELL - 4); }
    tool.setDepth(this.py + (Math.sin(this.aim) > -0.3 ? 2 : -2));
    if (!this.over) drawHandTool(tool, this.px, this.py + 4, this.aim, this.site.tool === 'steam', this.swing, this.digging ? Math.max(0.05, this.steam) : 0, t);
    this.walker.container.setAlpha(t < this.safe && !this.over && Math.sin(t * 30) > 0 ? 0.45 : 1);
    for (const f of [...this.fx]) {
      f.t += dt; const q = f.t / f.life;
      if (q >= 1) { this.fx.splice(this.fx.indexOf(f), 1); continue; }
      if (f.kind === 'bit') { f.x += f.vx * dt; f.y += f.vy * dt; f.vy += 420 * dt; hi.fillStyle(0x0c0808, 1 - q); hi.fillCircle(f.x, f.y, f.r + 1); hi.fillStyle(f.c, 1 - q * 0.6); hi.fillCircle(f.x, f.y, f.r); }
      else if (f.kind === 'puff') { for (let i = 0; i < 12; i++) { const a = i * 0.524; steamPuff(hi, f.x + Math.cos(a) * f.r * q, f.y + Math.sin(a) * f.r * q * 0.85, 15 + q * 12, 1 - q); } } else if (f.kind === 'boom') {
        hi.fillStyle(0xffffff, 0.9 * (1 - q)); hi.fillCircle(f.x, f.y, f.r * Math.min(1, q * 3) * 0.7); hi.fillStyle(f.c, 0.7 * (1 - q)); hi.fillCircle(f.x, f.y, f.r * Math.min(1, q * 2.2)); hi.lineStyle(9 * (1 - q), 0xff6a2a, 1 - q); hi.strokeCircle(f.x, f.y, f.r * (0.6 + q * 0.5));
        for (let i = 0; i < 9; i++) { const a = i * 0.7 + f.x; hi.fillStyle(0x2a2220, 0.5 * (1 - q)); hi.fillCircle(f.x + Math.cos(a) * f.r * q, f.y + Math.sin(a) * f.r * q - q * 24, 14 + q * 16); }
      } else if (f.token) drawToken(hi, f.token, f.x + (this.px - f.x) * q * q, f.y + (this.py - 20 - f.y) * q * q - Math.sin(q * 3.14) * 34, 13 * (1.1 - q * 0.5));
    }
    // Dust, leaning towards the ladder: harder the nearer it is.
    const pull = Math.atan2(ly - this.py, lx - this.px), far = Math.hypot(lx - this.px, ly - this.py), wind = this.f.found ? 6 : Phaser.Math.Clamp(60 - far * 0.07, 12, 52);
    for (const p of this.drift) { p.x += (Math.cos(pull) * wind + Math.sin(t + p.a * 9) * 6) * dt; p.y += (Math.sin(pull) * wind + Math.cos(t * 0.8 + p.a * 7) * 6) * dt; p.x = (p.x + W) % W; p.y = (p.y + H) % H; const wx = p.x + cam.scrollX, wy = p.y + cam.scrollY, a = 0.25 + p.a * 0.35; hi.lineStyle(1.6, 0xe8dcc8, a); hi.lineBetween(wx, wy, wx - Math.cos(pull) * wind * 0.22, wy - Math.sin(pull) * wind * 0.22); }

    const R = this.lamp(), flick = Math.sin(t * 9) * 2;
    this.dark.clear(); this.dark.fill(0x040205, 0.95);
    this.dark.erase(this.light, this.px - cam.scrollX - R + flick + OVER, this.py - cam.scrollY - R + OVER);
    const spots: [number, number][] = [[sx, sy - 14], ...(this.f.found ? [[lx, ly] as [number, number]] : []), ...this.kegs.map((g): [number, number] => [g.x, g.y]), ...this.fx.filter((f) => f.kind === 'boom').map((f): [number, number] => [f.x, f.y])];
    for (const [ax, ay] of spots) this.dark.erase(this.glim, ax - cam.scrollX - 64 + OVER, ay - cam.scrollY - 64 + OVER);

    // HUD
    const hearts = this.maxHearts();
    for (let i = 0; i < hearts; i++) drawHeart(h, 30 + i * 30, 56, 11, i < this.run.hearts);
    if (this.site.tool === 'steam') { drawGauge(h, W - 66, H - 66, 42, this.steam, t); this.count.setPosition(W - 252, H - 34).setText('RIGHT CLICK  vent').setVisible(true); } else { for (let i = 0; i < Math.min(10, this.run.kegs); i++) drawKeg(h, W - 26 - i * 24, H - 34, 9, t, false); this.count.setPosition(W - 214, H - 80).setText(`RIGHT CLICK  keg ×${this.run.kegs}`).setVisible(true); }
    gather(this.run.haul).slice(0, 9).forEach((tok, i) => { const [kind, a, n] = tok.split(':'), y = 96 + i * 30, good = kind === 'good' ? getGood(a) : undefined; h.fillStyle(0x000000, 0.45); h.fillRoundedRect(12, y - 13, 84, 27, 8); if (good) drawGood(h, good, 28, y, 9); else drawToken(h, tok, 28, y, 9); this.tally(i, kind === 'good' || kind === 'seed' ? n : kind === 'crate' ? '1' : a, 46, y); });
    for (let i = Math.min(9, gather(this.run.haul).length); i < this.tallies.length; i++) this.tallies[i].setVisible(false);
    this.prompt.setText(offer && !this.over ? `[E]  ${offer}` : '');
    if (this.quake && !this.over) { const left = Math.max(0, this.quake - t); h.fillStyle(0x000000, 0.5); h.fillRoundedRect(W / 2 - 130, 16, 260, 14, 6); h.fillStyle(left < 15 ? 0xff4a3a : 0xffc43a, 1); h.fillRoundedRect(W / 2 - 128, 18, 256 * left / LODE_MS, 10, 5); }
    if (this.choke > 0.1) { h.fillStyle(0x8ab03a, Math.min(0.35, this.choke * 0.22)); h.fillRect(0, 0, W, H); }
    this.toasts = this.toasts.filter((o) => { if (t > o.until) { o.t.destroy(); return false; } return true; });
    this.toasts.forEach((o, i) => o.t.setY(H - 104 - (this.toasts.length - 1 - i) * 26).setAlpha(Math.min(1, (o.until - t) * 2.5)));
  }
  private tallies: Phaser.GameObjects.Text[] = [];
  private tally(i: number, s: string, x: number, y: number): void {
    if (this.tallies[i] && !this.tallies[i].active) this.tallies = [];
    this.tallies[i] ??= this.add.text(0, 0, '', { fontFamily: FONT_DISPLAY, fontSize: '15px', color: '#ffe2b0', stroke: '#000', strokeThickness: 4 }).setOrigin(0, 0.5).setScrollFactor(0).setDepth(3001);
    this.tallies[i].setText(s).setPosition(x, y).setVisible(true);
  }
}

/** A round light with no edge to it, for rubbing out the dark. */
function glow(g: Phaser.GameObjects.Graphics, r: number): Phaser.GameObjects.Graphics {
  g.clear();
  for (let k = 30; k >= 1; k--) { g.fillStyle(0xffffff, 0.012 + 0.16 * (1 - k / 30)); g.fillCircle(r, r, r * k / 30); }
  return g;
}

/** Above 0 while a jet blows; from -0.9 it is about to. */
const blowing = (t: number, off: number): number => { const k = (t + off) % 4.6; return k > 3.4 ? 1 : k - 3.4; };
