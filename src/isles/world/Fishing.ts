import Phaser from 'phaser';
import { FONT_DISPLAY, FONT_UI } from '../../ui';
import { Sfx } from '../../audio';
import * as Save from '../IslesSave';
import { allRods, getFishery, getRod } from '../IslesRegistry';
import { fishIn, rodControl, rodPull, rollHaul } from '../content/stores';
import { drawFish, drawShadow, WATER_TINT } from '../art/FishArt';
import { biteSpeed, fishLuck, giveCrate, givePotion, seaCall, spendSea } from '../../potions/PotionSave';
import { bottleName } from '../../potions/PotionDefs';
import { CRATES } from '../../potions/Crates';
import { drawBottle, drawCrate } from '../../potions/PotionArt';
import { deliverCatch, note } from '../../quests/Quests';
import type { FishDef, FisheryDef, Pt, Rect, RodDef } from '../IslesTypes';
import type { CrateId } from '../../potions/PotionSave';
import { landFish, wildness } from '../trades/Catch';
import { deed } from '../trades/Works';
import { rollFishCharm } from '../../data/charms/CharmSave';
import { revealCharm } from '../../ui/charms/CharmReveal';

/**
 * Fishing. In an isle's water the fish are there to be seen: aim at a shadow, land the bobber near it but not on it, sit
 * through its nibbles, and strike when it takes the hook. (The Hub's pool casts by itself.) Then the reel — keep the catch band (held key raises
 * it, gravity drops it) over a fish that darts about the gauge. Fill the line meter to land it.
 * A thrashing fish (`fight` 5) moves fast and erratically; a better rod gives a wider band.
 * Some waters have a `twist`: lava heats a line that is held, and the glass pool sends discharges up it.
 */

type Phase = 'idle' | 'aim' | 'cast' | 'wait' | 'bite' | 'reel' | 'done';

const Z = 29000;
const GAUGE_H = 260;


/** A fish under the surface. */
interface Shade { fish: FishDef; x: number; y: number; tx: number; ty: number; a: number; scared: number; born: number }
/** Water with a shape is fished by eye, over and over, until the player leaves it. */
export interface Waters {
  shape: Rect;
  /** Said without leaving the water. */
  say(msg: string[]): void;
  /** This one will not come quietly. Missing where there is no fighting (a party, somebody else's world). */
  fight?(f: FishDef, size: number, water: string): void;
}
/** A discharge: how long it is seen coming, and how long it lasts. */
const WARN = 0.75, SURGE = 0.42;
const CAST_REACH = 270, SPOOK = 26, NOTICE = 130;

export class Fishing {
  private open: Waters | null = null;
  private shades: Shade[] = [];
  private hooked: Shade | null = null;
  private nibbles: number[] = [];
  private dip = -9;
  /** Caldera: how hot the line is. Corona: when the next discharge is due, and how this one is going. */
  private heat = 0;
  private surgeAt = 0;
  private zapped = false;

  private phase: Phase = 'idle';
  private fishery: FisheryDef | null = null;
  /** Whose waters these are: each isle's hold their own charms. */
  private isle = '';
  /** Perma-potions only help in the campaign. */
  private campaign = true;
  private bob: Pt = { x: 0, y: 0 };
  private from: Pt = { x: 0, y: 0 };
  private t = 0;
  private castAt = 0;
  private biteAt = 0;
  private biteUntil = 0;
  private fish: FishDef | null = null;
  // Reel state
  private bandY = 0.5;
  private bandV = 0;
  private fishY = 0.5;
  private fishV = 0;
  private fishTarget = 0.5;
  private progress = 0.3;
  private nextDart = 0;
  private gWorld: Phaser.GameObjects.Graphics;
  private gHud: Phaser.GameObjects.Graphics;
  private label: Phaser.GameObjects.Text;
  private onEnd: ((msg: string[]) => void) | null = null;

  constructor(private scene: Phaser.Scene) {
    this.gWorld = scene.add.graphics().setDepth(9500);
    this.gHud = scene.add.graphics().setScrollFactor(0).setDepth(Z);
    this.label = scene.add.text(0, 0, '', {
      fontFamily: FONT_DISPLAY, fontSize: '16px', color: '#ffffff', stroke: '#000', strokeThickness: 4, align: 'center',
    }).setScrollFactor(0).setDepth(Z + 1).setOrigin(0.5).setVisible(false);
  }

  get busy(): boolean { return this.phase !== 'idle'; }

  /** Why this water can't be fished right now, or null if it can. */
  static blocker(): string | null {
    if (!Save.hasActive()) return 'You need a campaign to keep fish and rods in.';
    deliverCatch();
    return Save.S().rod ? null : 'You need a fishing rod. Any port sells them, and so does the Hub.';
  }

  /** `water`: a fishery of the isles by id, or the Hub's own pool. */
  start(water: string | FisheryDef, from: Pt, to: Pt, onEnd: (msg: string[]) => void, campaign = true, open?: Waters): void {
    deliverCatch();
    this.fishery = typeof water === 'string' ? getFishery(water) ?? null : water;
    if (!this.fishery) return;
    this.isle = this.fishery.isle;
    this.campaign = campaign;
    this.onEnd = onEnd;
    this.from = { ...from };
    this.bob = { ...to };
    this.t = 0; this.castAt = 0; this.dip = -9; this.nibbles = [];
    this.shades = []; this.hooked = null;
    this.fish = null;
    this.open = open ?? null;
    if (open) {
      if (this.fishery.kind === 'lava' && !this.rod()?.heatproof) {
        this.end(['Your line would burn before it sank. Lava wants a heatproof rod. The notice board here has one.']);
        return;
      }
      this.phase = 'aim';
      this.shades = Array.from({ length: 6 }, () => this.newShade(true)).filter((s): s is Shade => !!s);
      return;
    }
    this.phase = 'cast';
    Sfx.play('whoosh');
  }

  /** The rod in hand, or over lava the best one owned that will live through it. */
  private rod(): RodDef | undefined {
    const held = getRod(Save.S().rod ?? '');
    if (this.fishery?.kind !== 'lava' || held?.heatproof) return held;
    return allRods().filter((r) => r.heatproof && Save.count(r.id) > 0).sort((a, b) => b.control - a.control)[0] ?? held;
  }

  // ── Shadows ──────────────────────────────────────────────────────────

  /** Somewhere in this water that a line can reach. */
  private spot(): Pt {
    const { shape } = this.open!, ell = (x: number, y: number): boolean => ((x - shape.x - shape.w / 2) / (shape.w / 2)) ** 2 + ((y - shape.y - shape.h / 2) / (shape.h / 2)) ** 2 < 0.72;
    for (let i = 0; i < 60; i++) {
      const x = shape.x + 16 + Math.random() * Math.max(1, shape.w - 32), y = shape.y + 14 + Math.random() * Math.max(1, shape.h - 28);
      if (Math.hypot(x - this.from.x, y - this.from.y) < CAST_REACH - 20 && (ell(x, y) || shape.h < 130 || i > 40)) return { x, y };
    }
    return { ...this.bob };
  }
  private newShade(here = false): Shade | null {
    const fish = this.pick();
    if (!fish) return null;
    const at = this.spot(), to = this.spot();
    return { fish, x: at.x, y: at.y, tx: to.x, ty: to.y, a: Math.random() * 6.28, scared: 0, born: here ? this.t - 1 : this.t };
  }
  private swim(dt: number): void {
    for (const s of this.shades) {
      const lured = s === this.hooked && (this.phase === 'wait' || this.phase === 'bite');
      if (lured) { s.tx = this.bob.x; s.ty = this.bob.y + 6; } else if (Math.hypot(s.tx - s.x, s.ty - s.y) < 12) { const p = this.spot(); s.tx = p.x; s.ty = p.y; }
      const d = Math.hypot(s.tx - s.x, s.ty - s.y), want = Math.atan2(s.ty - s.y, s.tx - s.x);
      s.a += Phaser.Math.Angle.Wrap(want - s.a) * Math.min(1, dt * (this.t < s.scared ? 9 : 3));
      const v = Math.min(d * (lured ? 2.2 : 4), this.t < s.scared ? 230 : lured ? 60 : 20 + s.fish.fight * 7);
      s.x += Math.cos(s.a) * v * dt; s.y += Math.sin(s.a) * v * dt;
      if (lured && d < 10) { s.x += (s.tx - s.x) * dt * 6; s.y += (s.ty - s.y) * dt * 6; }
    }
  }
  private scare(s: Shade): void { const p = this.spot(); s.tx = p.x; s.ty = p.y; s.scared = this.t + 1.6; }
  /** Back to looking at the water. */
  private again(msg: string[]): void {
    if (!this.open) { this.end(msg); return; }
    this.phase = 'aim';
    this.hooked = null; this.fish = null;
    this.gHud.clear();
    while (this.shades.length < 6) { const s = this.newShade(); if (!s) break; this.shades.push(s); }
    this.open.say(msg);
  }
  private aim(): Pt {
    const p = this.scene.input.activePointer, { shape } = this.open!;
    p.updateWorldPoint(this.scene.cameras.main);
    let x = p.worldX, y = p.worldY;
    const d = Math.hypot(x - this.from.x, y - this.from.y);
    if (d > CAST_REACH) { x = this.from.x + (x - this.from.x) / d * CAST_REACH; y = this.from.y + (y - this.from.y) / d * CAST_REACH; }
    x = Phaser.Math.Clamp(x, shape.x + 8, shape.x + shape.w - 8); y = Phaser.Math.Clamp(y, shape.y + 8, shape.y + shape.h - 8);
    return this.inside(x, y);
  }
  /** The lava lake has rock in its corners. */
  private inside(x: number, y: number): Pt {
    const { shape } = this.open!, a = shape.w / 2 - 14, b = shape.h / 2 - 14, cx = shape.x + shape.w / 2, cy = shape.y + shape.h / 2, k = Math.hypot((x - cx) / a, (y - cy) / b);
    return this.fishery?.kind !== 'lava' || k <= 1 ? { x, y } : { x: cx + (x - cx) / k, y: cy + (y - cy) / k };
  }
  /** The bobber is down: whoever it landed on bolts, and the nearest that saw it comes over. */
  private settle(): void {
    const near = this.shades.map((s) => ({ s, d: Math.hypot(s.x - this.bob.x, s.y - this.bob.y) })).sort((a, b) => a.d - b.d);
    const hit = near.filter((n) => n.d < SPOOK);
    for (const n of hit) this.scare(n.s);
    this.hooked = near.find((n) => n.d >= SPOOK && n.d < NOTICE && this.t >= n.s.scared)?.s ?? null;
    if (!this.hooked) { this.again([hit.length ? 'Right on its head. It bolted.' : 'Nothing saw it. Land it nearer a shadow.']); return; }
    // It noses at the hook a few times before it means it.
    const speed = biteSpeed(this.campaign);
    let at = this.t + (1 + Math.random() * 0.9) / speed;
    this.nibbles = [];
    for (let n = Math.floor(Math.random() * 3.4); n > 0; n--) { this.nibbles.push(at); at += (0.6 + Math.random() * 0.8) / Math.sqrt(speed); }
    this.biteAt = at + 0.15;
  }

  private pick(): FishDef | null {
    const rod = this.rod(), sea = seaCall(), luck = fishLuck(this.campaign);
    const pull = rod ? rodPull(rod, this.isle) : 1;
    const pool = fishIn(this.isle, this.fishery!.ocean, this.open ? this.fishery!.id : undefined).map((fish) => ({
      fish, weight: fish.weight * (fish.home === 'rare' || fish.wild === 1 ? luck * pull : fish.home === 'isle' ? pull : 1) * (sea?.fish === fish.id ? sea.pull : 1),
    }));
    if (!pool.length) return null;
    const total = pool.reduce((a, f) => a + f.weight, 0);
    let r = Math.random() * total;
    for (const f of pool) { r -= f.weight; if (r <= 0) return f.fish; }
    return pool[pool.length - 1].fish;
  }

  /** `strike` = the action key went down this frame; `hold` = it is held. */
  update(dtMs: number, strike: boolean, hold: boolean, cancel: boolean): void {
    if (this.phase === 'idle') return;
    const dt = dtMs / 1000;
    this.t += dt;
    if (cancel && this.phase !== 'done') {
      // Out of a cast first, and out of the water second.
      if (this.open && this.phase !== 'aim') { if (this.hooked) this.scare(this.hooked); this.again(['You reel in your line.']); } else this.end(this.open ? [] : ['You reel in your line.']);
      return;
    }
    if (this.open) this.swim(dt);

    if (this.phase === 'aim') {
      if (strike) { this.bob = this.aim(); this.phase = 'cast'; this.castAt = this.t; Sfx.play('whoosh'); }
    } else if (this.phase === 'cast' && this.t - this.castAt > 0.55) {
      this.phase = 'wait';
      this.biteAt = this.t + (1.6 + Math.random() * 4.2) / biteSpeed(this.campaign);
      Sfx.play(this.fishery?.kind === 'lava' ? 'sizzle' : 'splash');
      if (this.open) { this.settle(); if (this.phase !== 'wait') { this.draw(); return; } }
    } else if (this.phase === 'wait') {
      if (strike) {
        if (this.hooked) this.scare(this.hooked);
        this.again([this.open ? 'Only a nibble. It bolted.' : 'Too early — the water goes still.']);
        return;
      }
      if (this.nibbles.length && this.t >= this.nibbles[0]) { this.nibbles.shift(); this.dip = this.t; Sfx.play('ui-hover'); }
      if (this.t >= this.biteAt) {
        this.fish = this.open ? this.hooked!.fish : this.pick();
        if (!this.fish) { this.end(['Nothing is biting here.']); return; }
        this.phase = 'bite';
        this.biteUntil = this.t + 0.85;
        Sfx.play('ui-toast');
      }
    } else if (this.phase === 'bite') {
      if (strike) {
        this.phase = 'reel';
        this.bandY = 0.5; this.bandV = 0; this.fishY = 0.5; this.fishV = 0; this.fishTarget = 0.5;
        this.progress = 0.3; this.nextDart = this.t;
        this.heat = 0; this.zapped = false; this.surgeAt = this.t + 2.4;
        this.shades = this.shades.filter((s) => s !== this.hooked);
        Sfx.play('whip');
      } else if (this.t > this.biteUntil) {
        if (this.hooked) this.scare(this.hooked);
        this.again(['It got away before you struck.']);
        return;
      }
    } else if (this.phase === 'reel') {
      this.reel(dt, hold);
    }
    this.draw();
  }

  private reel(dt: number, hold: boolean): void {
    const f = this.fish!;
    const bandHalf = this.bandHalf(f);
    // The band: hold to rise, release to sink.
    this.bandV += (hold ? 1.9 : -1.6) * dt;
    this.bandV *= Math.pow(0.18, dt);
    this.bandY = Phaser.Math.Clamp(this.bandY + this.bandV * dt * 1.6, bandHalf, 1 - bandHalf);
    if (this.bandY <= bandHalf || this.bandY >= 1 - bandHalf) this.bandV *= -0.3;
    // The fish darts between targets; stronger fish dart more often and further.
    if (this.t >= this.nextDart) {
      const reach = 0.18 + f.fight * 0.12;
      this.fishTarget = Phaser.Math.Clamp(this.fishY + (Math.random() * 2 - 1) * reach, 0.06, 0.94);
      this.nextDart = this.t + Math.max(0.35, 1.5 - f.fight * 0.22) * (0.6 + Math.random() * 0.8);
    }
    const pull = 2.2 + f.fight * 1.1;
    this.fishV += (this.fishTarget - this.fishY) * pull * dt * 6;
    this.fishV *= Math.pow(0.08, dt);
    this.fishY = Phaser.Math.Clamp(this.fishY + this.fishV * dt, 0.03, 0.97);
    const inBand = Math.abs(this.fishY - this.bandY) <= bandHalf;
    this.progress += (inBand ? 0.32 : -0.22 - f.fight * 0.03) * dt;
    const twist = this.open ? this.fishery?.twist : undefined;
    if (twist === 'heat') {
      this.heat = Phaser.Math.Clamp(this.heat + (hold ? 0.36 / (this.rod()?.heatproof ?? 1) : -0.38) * dt, 0, 1);
      if (this.heat >= 1) { Sfx.play('sizzle'); this.again([`The line burned through. Let go of the ${f.name} now and then, and it cools.`]); return; }
    } else if (twist === 'surge' && this.t >= this.surgeAt) {
      if (hold && !this.zapped) { this.zapped = true; this.progress -= 0.2; this.fishV += (Math.random() < 0.5 ? -1 : 1) * 2.4; Sfx.play('zap'); this.scene.cameras.main.shake(120, 0.005); }
      if (this.t >= this.surgeAt + SURGE) {
        if (!this.zapped) { this.progress += 0.07; const said = deed('surge'); if (said.length) this.open!.say(said); }
        this.zapped = false; this.surgeAt = this.t + 1.9 + Math.random() * 1.6;
      }
    }
    if (this.progress >= 1) this.land();
    else if (this.progress <= 0) this.again([`The ${f.name} snapped free.`]);
  }

  private bandHalf(f: FishDef): number {
    const rod = this.rod();
    return 0.09 + 0.05 * (rod ? rodControl(rod, this.isle) : 1) - f.fight * 0.008;
  }

  private land(): void {
    const f = this.fish!;
    const size = Math.round(f.size[0] + Math.random() * (f.size[1] - f.size[0]));
    spendSea();
    if (this.open?.fight && Math.random() < wildness(f)) {
      const go = this.open.fight, water = this.fishery!.id;
      Sfx.play('roar');
      this.end([]);
      go(f, size, water);
      return;
    }
    Sfx.play('reward-big');
    const msg = landFish(f, size, this.isle, this.campaign && !!this.open, this.fishery?.id);
    const rod = this.rod(), haul = rod ? rollHaul(rod) : null;
    if (haul) {
      if ('crate' in haul) giveCrate(haul.crate); else givePotion(haul.potion);
      note({ on: 'haul' });
      msg.push(`${'crate' in haul ? CRATES[haul.crate].name : bottleName(haul.potion)} came up on the grapple`);
      this.showHaul(haul);
    }
    // Now and then there is a bottle on the line as well.
    if (Math.random() < 0.03) { const key = Math.random() < 0.08 ? 'angler:x' : Math.random() < 0.5 ? 'angler:l' : 'angler:b'; givePotion(key); msg.push(`${bottleName(key)} came up with it`); }
    const charm = rollFishCharm(this.isle);
    if (charm) { msg.push(`${charm.name} was in the net`); revealCharm(this.scene, charm); }
    this.again(msg);
  }

  /** It breaks the surface, swings over and drops into your hands. */
  hauling = false;
  private showHaul(haul: { crate: CrateId } | { potion: string }): void {
    this.hauling = true;
    const g = this.scene.add.graphics().setDepth(9600), k = { v: 0 }, { x, y } = this.bob, to = { x: this.from.x, y: this.from.y - 40 }, tint = WATER_TINT[this.fishery?.kind ?? 'sea'];
    this.scene.tweens.add({
      targets: k, v: 1, duration: 1100, ease: 'Sine.easeInOut',
      onUpdate: () => {
        g.clear();
        const px = x + (to.x - x) * k.v, py = y + (to.y - y) * k.v - Math.sin(k.v * Math.PI) * 70, a = k.v > 0.85 ? (1 - k.v) / 0.15 : 1;
        for (let i = 0; i < 8; i++) { const q = i / 8 * Math.PI * 2; g.fillStyle(tint, Math.max(0, 0.8 - k.v * 1.6)); g.fillCircle(x + Math.cos(q) * 60 * k.v, y + Math.sin(q) * 22 * k.v - Math.sin(Math.min(1, k.v * 2) * Math.PI) * 26, 4); }
        g.lineStyle(2, 0xb0b8c4, a); g.lineBetween(this.from.x + 14, this.from.y - 36, px, py - 16);
        for (let i = 0; i < 3; i++) { g.fillStyle(tint, 0.7 * a); g.fillEllipse(px - 10 + i * 10, py + 18 + ((this.scene.time.now / 6 + i * 13) % 26), 3, 6); }
        if ('crate' in haul) drawCrate(g, haul.crate, px, py + 14, 38); else drawBottle(g, haul.potion, px, py, 19);
        g.setAlpha(a);
      },
      onComplete: () => { g.destroy(); this.hauling = false; },
    });
  }

  private end(msg: string[]): void {
    this.phase = 'idle';
    this.gWorld.clear();
    this.gHud.clear();
    this.shades = []; this.hooked = null; this.open = null;
    this.label.setVisible(false).setAlpha(1);
    const cb = this.onEnd;
    this.onEnd = null;
    cb?.(msg);
  }

  private draw(): void {
    const g = this.gWorld, h = this.gHud;
    g.clear(); h.clear();
    const tint = WATER_TINT[this.fishery?.kind ?? 'sea'], W = this.scene.scale.width, H = this.scene.scale.height;
    for (const s of this.shades) drawShadow(g, s.fish, s.x, s.y, s.a, this.t, Math.min(1, this.t - s.born), this.fishery?.kind === 'lava' ? 0x4a0c04 : 0x0a1a2a, s.fish.home === 'rare' || s.fish.wild === 1);
    if (this.phase === 'aim') {
      const at = this.aim();
      g.lineStyle(1.5, 0xffffff, 0.25); g.strokeCircle(this.from.x, this.from.y, CAST_REACH);
      const mx = (this.from.x + at.x) / 2, my = (this.from.y + at.y) / 2 - 80;
      for (let i = 1; i < 12; i++) { const q = (i + this.t * 4 % 1) / 12, z = 1 - q; g.fillStyle(0xffffff, 0.7); g.fillCircle(z * z * (this.from.x + 14) + 2 * z * q * mx + q * q * at.x, z * z * (this.from.y - 36) + 2 * z * q * my + q * q * at.y, 1.8); }
      g.lineStyle(2, 0xff6a5a, 0.8); g.strokeEllipse(at.x, at.y, SPOOK * 2, SPOOK * 1.7);
      g.lineStyle(1.5, 0xffffff, 0.45);
      for (let i = 0; i < 14; i++) { const a = i * 0.449 + this.t * 0.4; g.beginPath(); g.arc(at.x, at.y, NOTICE, a, a + 0.24); g.strokePath(); }
      this.label.setVisible(true).setAlpha(0.9).setScale(0.85).setPosition(W / 2, H - 46).setText('Cast near a shadow, not on it   [E / click]      Leave [Esc / right-click]');
      return;
    }
    // Line + bobber.
    const k = this.phase === 'cast' ? Math.min(1, (this.t - this.castAt) / 0.55) : 1;
    const bx = this.from.x + (this.bob.x - this.from.x) * k;
    const by = this.from.y + (this.bob.y - this.from.y) * k - Math.sin(k * Math.PI) * 80;
    const tug = this.phase === 'bite' ? Math.sin(this.t * 40) * 3 : this.phase === 'reel' ? Math.sin(this.t * 25) * 2 : this.t - this.dip < 0.22 ? 4 * Math.sin((this.t - this.dip) / 0.22 * Math.PI) : Math.sin(this.t * 3) * 1.2;
    g.lineStyle(1, 0xf2f2f2, 0.7);
    g.lineBetween(this.from.x + 14, this.from.y - 36, bx, by + tug);
    if (this.phase !== 'cast') {
      for (let r = 0; r < 3; r++) {
        const ph = ((this.t * 0.8 + r / 3) % 1);
        g.lineStyle(1.5, tint, (1 - ph) * 0.6);
        g.strokeEllipse(bx, by + 2, 10 + ph * 34, 4 + ph * 12);
      }
    }
    g.fillStyle(0xffffff, 1); g.fillCircle(bx, by + tug - 2, 4);
    g.fillStyle(0xe03a2a, 1); g.fillCircle(bx, by + tug + 1, 4);

    if (this.phase === 'bite') {
      this.label.setVisible(true).setPosition(W / 2, H * 0.28).setText('❗ STRIKE! [E / click]').setScale(1 + Math.sin(this.t * 20) * 0.08);
    } else if (this.phase === 'wait') {
      this.label.setVisible(true).setPosition(W / 2, H * 0.28).setScale(1).setText(this.t - this.dip < 0.5 ? '…a nibble…' : '…wait for the bite…');
      this.label.setAlpha(0.6);
    } else {
      this.label.setVisible(false).setAlpha(1);
    }
    if (this.phase !== 'reel') return;
    this.label.setAlpha(1);
    const f = this.fish!;
    const gx = W - 150, gy = H / 2 - GAUGE_H / 2;
    h.fillStyle(0x000000, 0.45); h.fillRoundedRect(gx - 36, gy - 50, 120, GAUGE_H + 90, 14);
    h.fillStyle(0x1a2a34, 1); h.fillRoundedRect(gx - 14, gy, 36, GAUGE_H, 10);
    const bandHalf = this.bandHalf(f);
    const yOf = (v: number) => gy + GAUGE_H - v * GAUGE_H;
    const inBand = Math.abs(this.fishY - this.bandY) <= bandHalf;
    h.fillStyle(inBand ? 0x6aff9a : 0x9ad8ff, 0.55);
    h.fillRoundedRect(gx - 12, yOf(this.bandY + bandHalf), 32, bandHalf * 2 * GAUGE_H, 6);
    h.lineStyle(2, 0xffffff, 0.8); h.strokeRoundedRect(gx - 12, yOf(this.bandY + bandHalf), 32, bandHalf * 2 * GAUGE_H, 6);
    // Fish icon
    const fy = yOf(this.fishY);
    drawFish(h, f, gx + 3, fy, 17, this.t);
    // Progress
    h.fillStyle(0x2a1a10, 1); h.fillRoundedRect(gx + 34, gy, 12, GAUGE_H, 5);
    h.fillStyle(this.progress > 0.66 ? 0x6aff9a : this.progress > 0.33 ? 0xffd27a : 0xff7a5a, 1);
    h.fillRoundedRect(gx + 34, gy + GAUGE_H * (1 - this.progress), 12, GAUGE_H * this.progress, 5);
    const twist = this.open ? this.fishery?.twist : undefined;
    if (twist === 'heat') {
      // The line itself, glowing hotter down its length.
      const hx = gx - 52, c = this.heat > 0.75 ? 0xffffff : this.heat > 0.45 ? 0xffb03a : 0xd84a1a, shake = this.heat > 0.75 ? Math.sin(this.t * 60) * 2 : 0;
      h.fillStyle(0x000000, 0.45); h.fillRoundedRect(hx - 12, gy - 50, 30, GAUGE_H + 90, 10);
      h.fillStyle(0x2a1a14, 1); h.fillRoundedRect(hx - 3 + shake, gy, 12, GAUGE_H, 5);
      h.fillStyle(0xff3a1a, 0.25); h.fillRect(hx - 3 + shake, gy, 12, GAUGE_H * 0.22);
      h.fillStyle(c, 1); h.fillRoundedRect(hx - 3 + shake, gy + GAUGE_H * (1 - this.heat), 12, GAUGE_H * this.heat, 5);
      for (let i = 0; i < 4; i++) { const q = (this.t * 0.9 + i / 4) % 1; h.fillStyle(0xffd27a, this.heat * (1 - q)); h.fillCircle(hx + 3 + Math.sin(i * 4 + this.t * 5) * 7, gy + GAUGE_H * (1 - this.heat) - q * 34, 2.4); }
      g.lineStyle(3, c, this.heat); g.lineBetween(this.from.x + 14, this.from.y - 36, bx, by + tug);
    } else if (twist === 'surge') {
      const till = this.surgeAt - this.t, live = till <= 0;
      if (till < WARN) {
        const q = live ? 1 : 1 - till / WARN, x0 = this.from.x + 14, y0 = this.from.y - 36;
        // It climbs the line from the water, and arrives.
        g.lineStyle(live ? 4 : 2, live ? 0xffffff : 0xe8b0ff, 1); g.beginPath(); g.moveTo(bx, by);
        for (let i = 1; i <= 8; i++) { const z = q * i / 8; g.lineTo(bx + (x0 - bx) * z + (Math.random() - 0.5) * 12, by + (y0 - by) * z + (Math.random() - 0.5) * 12); }
        g.strokePath();
        h.lineStyle(live ? 6 : 3, live ? 0xffffff : 0xe8b0ff, live ? 1 : 0.4 + q * 0.6); h.strokeRoundedRect(gx - 36, gy - 50, 120, GAUGE_H + 90, 14);
      }
    }
    const due = twist === 'surge' && this.surgeAt - this.t < WARN;
    this.label.setVisible(true).setPosition(gx + 18, gy - 26).setScale(0.85).setText(due ? 'LET GO!' : twist === 'heat' && this.heat > 0.6 ? 'LET IT COOL' : 'HOLD [E / mouse]');
    void FONT_UI;
  }
}
