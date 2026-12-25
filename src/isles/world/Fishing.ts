import Phaser from 'phaser';
import { FONT_DISPLAY, FONT_UI } from '../../ui';
import { Sfx } from '../../audio';
import * as Save from '../IslesSave';
import { getFishery, getRod } from '../IslesRegistry';
import { fishIn, rodControl, rodPull, rollHaul } from '../content/stores';
import { drawFish } from '../art/FishArt';
import { biteSpeed, fishLuck, giveCrate, givePotion, seaCall, spendSea } from '../../potions/PotionSave';
import { bottleName } from '../../potions/PotionDefs';
import { CRATES } from '../../potions/Crates';
import { drawBottle, drawCrate } from '../../potions/PotionArt';
import { deliverCatch, note } from '../../quests/Quests';
import type { FishDef, FisheryDef, Pt } from '../IslesTypes';
import type { CrateId } from '../../potions/PotionSave';
import * as Quests from '../systems/Quests';
import { rollFishCharm } from '../../data/charms/CharmSave';
import { revealCharm } from '../../ui/charms/CharmReveal';

/**
 * Fishing: cast, wait for the bite, strike, then the reel — keep the catch band (held key raises
 * it, gravity drops it) over a fish that darts about the gauge. Fill the line meter to land it.
 * A thrashing fish (`fight` 5) moves fast and erratically; a better rod gives a wider band.
 */

type Phase = 'idle' | 'cast' | 'wait' | 'bite' | 'reel' | 'done';

const Z = 29000;
const GAUGE_H = 260;

export const WATER_TINT: Record<FisheryDef['kind'], number> = {
  sea: 0x6ac8ff, lava: 0xff7a2f, pond: 0x7ad8c8, wax: 0xffe2a8, steam: 0xd8e8f0, oil: 0x6a5a3a,
  ice: 0xc8f0ff, ink: 0x2a2a3a, abyss: 0x3a6ab8, bog: 0x6a7a3a, syrup: 0xd88a3a,
  cloud: 0xf4f8ff, aurora: 0x8ae8d8, sand: 0xe0c080, cavern: 0x2a4a5a,
  charged: 0x8ad8ff, coolant: 0x7aff8a, quantum: 0xc8a8ff,
  venom: 0x9ae04a, blackwater: 0x1a1a24,
  gilded: 0xffd24a, lethe: 0xd8dce8,
  resonant: 0x7ab8e8, still: 0xb8c4d0,
  sunpool: 0xfff2b8, mana: 0x9ad8ff,
};

export class Fishing {
  private phase: Phase = 'idle';
  private fishery: FisheryDef | null = null;
  /** Whose waters these are: each isle's hold their own charms. */
  private isle = '';
  /** Perma-potions only help in the campaign. */
  private campaign = true;
  private bob: Pt = { x: 0, y: 0 };
  private from: Pt = { x: 0, y: 0 };
  private t = 0;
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
  start(water: string | FisheryDef, from: Pt, to: Pt, onEnd: (msg: string[]) => void, campaign = true): void {
    deliverCatch();
    this.fishery = typeof water === 'string' ? getFishery(water) ?? null : water;
    if (!this.fishery) return;
    this.isle = this.fishery.isle;
    this.campaign = campaign;
    this.onEnd = onEnd;
    this.from = { ...from };
    this.bob = { ...to };
    this.phase = 'cast';
    this.t = 0;
    this.fish = null;
    Sfx.play('whoosh');
  }

  private pick(): FishDef | null {
    const rod = getRod(Save.S().rod ?? ''), sea = seaCall(), luck = fishLuck(this.campaign);
    const pull = rod ? rodPull(rod, this.isle) : 1;
    const pool = fishIn(this.isle, this.fishery!.ocean).map((fish) => ({
      fish, weight: fish.weight * (fish.home === 'rare' ? luck * pull : fish.home === 'isle' ? pull : 1) * (sea?.fish === fish.id ? sea.pull : 1),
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
    if (cancel && this.phase !== 'done') { this.end(['You reel in your line.']); return; }

    if (this.phase === 'cast' && this.t > 0.55) {
      this.phase = 'wait';
      this.biteAt = this.t + (1.6 + Math.random() * 4.2) / biteSpeed(this.campaign);
      Sfx.play('splash');
    } else if (this.phase === 'wait') {
      if (strike) { this.end(['Too early — the water goes still.']); return; }
      if (this.t >= this.biteAt) {
        this.fish = this.pick();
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
        Sfx.play('whip');
      } else if (this.t > this.biteUntil) {
        this.end(['It got away before you struck.']);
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
    if (this.progress >= 1) this.land();
    else if (this.progress <= 0) this.end([`The ${f.name} snapped free.`]);
  }

  private bandHalf(f: FishDef): number {
    const rod = getRod(Save.S().rod ?? '');
    return 0.09 + 0.05 * (rod ? rodControl(rod, this.isle) : 1) - f.fight * 0.008;
  }

  private land(): void {
    const f = this.fish!;
    const size = Math.round(f.size[0] + Math.random() * (f.size[1] - f.size[0]));
    const best = Save.S().fishLog[f.id]?.best ?? 0;
    const first = !Save.S().fishLog[f.id];
    Save.give(f.id, 1);
    Save.logFish(f.id, size);
    spendSea();
    Sfx.play('reward-big');
    const msg = [`🎣 ${f.name}: ${size} cm${first ? '  (new!)' : size > best ? '  (record!)' : ''}`];
    msg.push(...Quests.notify({ kind: 'fish', fish: f.id }));
    note({ on: 'fish', fish: f.id, home: f.home, isle: this.isle, size: (size - f.size[0]) / Math.max(1, f.size[1] - f.size[0]) });
    const rod = getRod(Save.S().rod ?? ''), haul = rod ? rollHaul(rod) : null;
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
    this.end(msg);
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
    this.label.setVisible(false);
    const cb = this.onEnd;
    this.onEnd = null;
    cb?.(msg);
  }

  private draw(): void {
    const g = this.gWorld, h = this.gHud;
    g.clear(); h.clear();
    const tint = WATER_TINT[this.fishery?.kind ?? 'sea'];
    // Line + bobber.
    const k = this.phase === 'cast' ? Math.min(1, this.t / 0.55) : 1;
    const bx = this.from.x + (this.bob.x - this.from.x) * k;
    const by = this.from.y + (this.bob.y - this.from.y) * k - Math.sin(k * Math.PI) * 80;
    const tug = this.phase === 'bite' ? Math.sin(this.t * 40) * 3 : this.phase === 'reel' ? Math.sin(this.t * 25) * 2 : Math.sin(this.t * 3) * 1.2;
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

    const W = this.scene.scale.width, H = this.scene.scale.height;
    if (this.phase === 'bite') {
      this.label.setVisible(true).setPosition(W / 2, H * 0.28).setText('❗ STRIKE! [E / click]').setScale(1 + Math.sin(this.t * 20) * 0.08);
    } else if (this.phase === 'wait') {
      this.label.setVisible(true).setPosition(W / 2, H * 0.28).setScale(1).setText('…wait for the bite…');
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
    this.label.setVisible(true).setPosition(gx + 18, gy - 26).setScale(0.85).setText('HOLD [E / mouse]');
    void FONT_UI;
  }
}
