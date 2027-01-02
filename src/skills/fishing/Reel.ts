import Phaser from 'phaser';
import type { FishDef } from '../../isles/IslesTypes';
import { Sfx } from '../../audio';
import type { WaterRule } from './Waters';

/**
 * The fight on the line. Keep the catch band (held, it rises; let go, it sinks) over the fish until the line is full. What a strange water
 * asks for happens in here as well, and so does a Snatcher coming up for the fish. Rules and numbers only: `GaugeArt.ts` draws it.
 */

export interface ReelOpts {
  fish: FishDef; rules: readonly WaterRule[];
  /** Half the catch band, 0 to 1 of the gauge. */
  band: number; fill: number;
  /** How long a line lasts in lava, and whether the dark hides it. */
  heatproof: number; hidden: boolean;
  /** A spirit keeps slipping out of an ordinary line. */
  slips: boolean;
  /** A thief, and how full it is. */
  belly?: number;
  /** When a Snatcher comes for this one, in seconds, or never. */
  thiefAt?: number;
}
export type ReelEnd = { what: 'land' | 'lost' | 'burnt' | 'frozen' | 'taken' };
/** A discharge: how long it is seen coming, and how long it lasts. */
export const WARN = 0.75, SURGE = 0.42;
/** A gust: the gap between two, and how long each blows. Shared with the water outside, so that one wind does both. */
export const GUST_EVERY = 4.6, GUST = 1.7;
export const gusting = (t: number): boolean => t % GUST_EVERY > GUST_EVERY - GUST;
export const gustIn = (t: number): number => (gusting(t) ? 0 : GUST_EVERY - GUST - (t % GUST_EVERY));
/** A beam of light on the gauge. */
export const BEAM = 0.13;

export class Reel {
  t = 0;
  bandY = 0.5; bandV = 0;
  fishY = 0.5; fishV = 0;
  private target = 0.5; private nextDart = 0;
  progress = 0.3;
  /** It has not been out of the band once since it was first in it. */
  clean = true;
  heat = 0;
  surgeAt = 2.4; zapped = false; dodged = 0;
  iceLo = 0; iceHi = 1; chips: { y: number; t: number }[] = [];
  /** The one that is not there. */
  falseY = 0.5; private falseV = 0; private falseTarget = 0.5; private falseDart = 0;
  beam = 0.2; private beamV = 0.16;
  /** A spirit: gone just now. */
  gone = false;
  ripples: { y: number; t: number }[] = []; private nextRipple = 0;
  thief: { y: number; at: number; jaw: number } | null = null;
  shock = 0;
  constructor(readonly o: ReelOpts) { if (o.rules.includes('twin')) { this.fishY = 0.3; this.falseY = 0.7; this.target = 0.3; this.falseTarget = 0.7; if (Math.random() < 0.5) { this.fishY = this.target = 0.7; this.falseY = this.falseTarget = 0.3; } } }

  get half(): number { return Math.min(this.o.band, (this.iceHi - this.iceLo) * 0.42); }
  get caught(): boolean { return !this.gone && Math.abs(this.fishY - this.bandY) <= this.half; }
  get lit(): boolean { return this.has('light') && !this.o.hidden && Math.abs(this.bandY - this.beam) < BEAM; }
  has(r: WaterRule): boolean { return this.o.rules.includes(r); }

  /** `wind`: the time the gusts go by. */
  update(dt: number, hold: boolean, wind: number): ReelEnd | null {
    const f = this.o.fish, full = this.o.belly ?? 0;
    this.t += dt; this.shock = Math.max(0, this.shock - dt * 3);
    this.bandV += (hold ? 1.9 : -1.6) * dt;
    if (this.has('gust') && gusting(wind)) this.bandV += 1.15 * dt;
    this.bandV *= Math.pow(0.18, dt);
    const half = this.half, lo = this.iceLo + half, hi = this.iceHi - half, was = this.bandV;
    this.bandY = Phaser.Math.Clamp(this.bandY + this.bandV * dt * 1.6, lo, Math.max(lo, hi));
    if (this.bandY <= lo || this.bandY >= hi) {
      if (this.has('ice') && Math.abs(was) > 0.17) this.chip(was > 0 ? 1 : 0);
      this.bandV *= -0.3;
    }
    if (this.has('ice')) {
      this.iceLo = Math.min(0.46, this.iceLo + dt * 0.034); this.iceHi = Math.max(0.54, this.iceHi - dt * 0.034);
      if (this.iceHi - this.iceLo < 0.24) return { what: 'frozen' };
    }
    // The stronger the fish, the oftener it darts and the further.
    const strong = f.fight + full * 0.22;
    if (this.t >= this.nextDart) {
      this.target = Phaser.Math.Clamp(this.fishY + (Math.random() * 2 - 1) * (0.18 + strong * 0.12), this.iceLo + 0.06, this.iceHi - 0.06);
      this.nextDart = this.t + Math.max(0.33, 1.5 - strong * 0.2) * (0.6 + Math.random() * 0.8);
    }
    this.fishV = (this.fishV + (this.target - this.fishY) * (2.2 + strong * 1.1) * dt * 6) * Math.pow(0.08, dt);
    this.fishY = Phaser.Math.Clamp(this.fishY + this.fishV * dt, this.iceLo + 0.03, this.iceHi - 0.03);
    if (this.has('twin')) {
      if (this.t >= this.falseDart) { this.falseTarget = Phaser.Math.Clamp(this.falseY + (Math.random() * 2 - 1) * (0.18 + strong * 0.12), 0.06, 0.94); this.falseDart = this.t + Math.max(0.35, 1.5 - strong * 0.2) * (0.6 + Math.random() * 0.8); }
      this.falseV = (this.falseV + (this.falseTarget - this.falseY) * (2.2 + strong * 1.1) * dt * 6) * Math.pow(0.08, dt); this.falseY = Phaser.Math.Clamp(this.falseY + this.falseV * dt, 0.03, 0.97);
    }
    if (this.has('ripple') && this.t >= this.nextRipple) { this.ripples.push({ y: this.fishY, t: this.t }); this.nextRipple = this.t + 0.24; this.ripples = this.ripples.filter((r) => this.t - r.t < 0.9); }
    if (this.o.slips) this.gone = this.t % 3.1 > 2.25;
    const on = this.caught;
    if (this.t > 1.2 && !on && !this.gone) this.clean = false;
    if (this.has('light') && !this.o.hidden) {
      this.beam += this.beamV * dt; if (this.beam > 0.9 || this.beam < 0.1) this.beamV = -Math.sign(this.beam - 0.5) * Math.abs(this.beamV);
      // Seen: the line stops filling, and the fish goes for the far end.
      if (this.lit && this.nextDart - this.t > 0.3) { this.target = this.bandY > 0.5 ? 0.1 : 0.9; this.nextDart = this.t + 0.3; }
    }
    if (on && !this.lit) this.progress += 0.32 * this.o.fill * dt / (1 + full * 0.09); else if (!this.gone) this.progress -= (on ? 0.04 : 0.22 + Math.min(5, f.fight) * 0.03) * dt;
    if (this.has('heat')) { this.heat = Phaser.Math.Clamp(this.heat + (hold ? 0.36 / this.o.heatproof : -0.38) * dt, 0, 1); if (this.heat >= 1) return { what: 'burnt' }; }
    if (this.has('surge') && this.t >= this.surgeAt) {
      if (hold && !this.zapped) { this.zapped = true; this.shock = 1; this.clean = false; this.progress -= 0.2; this.fishV += (Math.random() < 0.5 ? -1 : 1) * 2.4; Sfx.play('zap'); }
      if (this.t >= this.surgeAt + SURGE) { if (!this.zapped) { this.progress += 0.07; this.dodged++; } this.zapped = false; this.surgeAt = this.t + 1.9 + Math.random() * 1.6; }
    }
    if (this.o.thiefAt !== undefined && !this.thief && this.t >= this.o.thiefAt) { this.thief = { y: -0.16, at: this.t, jaw: 0 }; Sfx.play('roar', { volume: 0.5 }); }
    if (this.thief) {
      const d = this.fishY - this.thief.y;
      this.thief.y += Math.sign(d) * Math.min(Math.abs(d), (0.17 + (this.t - this.thief.at) * 0.035) * dt);
      this.thief.jaw = Math.abs(d) < 0.09 ? this.thief.jaw + dt * 2.4 : Math.max(0, this.thief.jaw - dt * 2);
      if (this.thief.jaw >= 1) return { what: 'taken' };
    }
    return this.progress >= 1 ? { what: 'land' } : this.progress <= 0 ? { what: 'lost' } : null;
  }
  private chip(top: 0 | 1): void {
    if (this.chips.some((c) => this.t - c.t < 0.16)) return;
    const deep = top ? 1 - this.iceHi : this.iceLo;
    if (deep < 0.015) return;
    this.chips.push({ y: top ? this.iceHi : this.iceLo, t: this.t }); this.chips = this.chips.slice(-4);
    if (top) this.iceHi = Math.min(1, this.iceHi + 0.17); else this.iceLo = Math.max(0, this.iceLo - 0.17);
    Sfx.play('ice-shatter', { volume: 0.5 });
  }
}
