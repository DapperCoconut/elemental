import type { Entity, EntityId } from './entities/Entity';

/**
 * One night, as rules only: clock, power, doors, lights, heaters, monitor, and the things that come. No Phaser and no
 * drawing, so a whole night can be played out in a millisecond (the verify script does). `NightScene` turns the player's
 * hands into the methods here and shows what `sightings` and `cues` say.
 */

export type Side = 'left' | 'right';
export const SIDES: readonly Side[] = ['left', 'right'];
export type CamId = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
export const HALL: Record<Side, CamId> = { left: 7, right: 8 };
export const HOURS = 6;
export const NIGHT_S = 240;
export const HOUR_S = NIGHT_S / HOURS;

/** Where a thing can be seen. `false` marks a picture of it that is not it. */
export interface Sighting { who: EntityId; at: { cam: CamId } | { door: Side } | { grate: number } | 'office'; pose: string; /** 0–1: how close it is to coming in. */ near: number; fake?: boolean }
/** Something to be heard, once. `pan` −1 left to 1 right. */
export interface Cue { sound: string; pan: number; vol: number; rate: number }

/** What everything costs, in percent of the battery; the rates are a second. */
export const COST = { idle: 0.115, lamp: 0.03, door: 0.34, light: 0.3, monitor: 0.24, heat: 2.4 };
export const HARD_COST = 0.87;
/** A heater warms for this long, and then all three rest. */
export const HEAT_S = 1.2, HEAT_REST_S = 3.4;
const OUT_S: [number, number] = [9, 15];

export class Night {
  t = 0;
  power = 100;
  readonly doors: Record<Side, { shut: boolean; at: number; light: boolean; bang: number }> = { left: { shut: false, at: -9, light: false, bang: -9 }, right: { shut: false, at: -9, light: false, bang: -9 } };
  lamp = true;
  monitor = false;
  cam: CamId = 1;
  /** When each heater last came on. */
  readonly heated: [number, number, number] = [-99, -99, -99];
  /** The last second the office was not dark. */
  litAt = 0;
  dead: EntityId | null = null;
  won = false;
  /** Power ran out then, or −1. */
  outAt = -1; private outEnds = 0;
  cues: Cue[] = [];
  /** Who stands in each doorway. */
  readonly holds: Record<Side, EntityId | null> = { left: null, right: null };
  readonly spent: Record<string, number> = {};

  constructor(readonly entities: readonly Entity[], readonly hard: boolean, readonly random: () => number = Math.random) { for (const e of entities) e.begin(this); }

  /** Seconds from 12 to 6, and how thirsty everything is: a night inside a fight is short (`duel/HauntNight.ts`). */
  get length(): number { return NIGHT_S; }
  protected get thirst(): number { return 1; }
  get hour(): number { return Math.min(HOURS, Math.floor((this.t / this.length) * HOURS)); }
  get over(): boolean { return this.won || this.dead !== null; }
  get out(): boolean { return this.outAt >= 0; }
  /** Nothing in the room gives any light. */
  get dark(): boolean { return this.out || (!this.lamp && !this.monitor && !this.doors.left.light && !this.doors.right.light); }
  /** Bars on the usage meter, 1 to 5. */
  get usage(): number { const { left, right } = this.doors; return this.out ? 0 : 1 + +left.shut + +right.shut + +(left.light || right.light) + +this.monitor; }
  get heatReady(): boolean { return this.t - Math.max(...this.heated) > HEAT_S + HEAT_REST_S; }

  // ── The player's hands ───────────────────────────────────────────────

  door(side: Side, shut = !this.doors[side].shut): void {
    const d = this.doors[side]; if (this.over || this.out || d.shut === shut) return;
    if (this.monitor) this.screen(false);
    d.shut = shut; d.at = this.t; if (shut) d.light = false;
    this.cue('fear-door', side === 'left' ? -0.8 : 0.8, 0.9, shut ? 1 : 1.25);
  }
  /** Held, not toggled. A shut door has nothing to light. */
  light(side: Side, on: boolean): void {
    const d = this.doors[side], v = on && !this.over && !this.out && !d.shut; if (d.light === v) return;
    if (v && this.monitor) this.screen(false);
    d.light = v; if (v) this.cue('electric-charge', side === 'left' ? -0.7 : 0.7, 0.25, 2);
  }
  switchLamp(on = !this.lamp): void { if (this.over || this.out || this.lamp === on) return; this.lamp = on; this.cue('ui-toggle-on', 0, 0.8, on ? 0.7 : 0.5); }
  screen(up = !this.monitor): void { if (this.over || this.out || this.monitor === up) return; this.monitor = up; if (up) for (const s of SIDES) this.doors[s].light = false; this.cue('digital-beep', 0, 0.45, up ? 0.8 : 0.6); }
  look(cam: CamId): void { if (!this.monitor || this.cam === cam) return; this.cam = cam; this.cue('ui-tab', 0, 0.6, 0.8); }
  /** 0 left, 1 middle, 2 right. */
  heat(i: 0 | 1 | 2): boolean {
    if (this.over || this.out || !this.heatReady) { if (!this.over) this.cue('ui-denied', 0, 0.4, 0.7); return false; }
    this.heated[i] = this.t; this.drain(COST.heat, 'heat'); this.cue('sizzle', i - 1, 0.7, 0.8);
    for (const e of this.entities) e.heated?.(i, this);
    return true;
  }

  // ── What the things may do ───────────────────────────────────────────

  cue(sound: string, pan = 0, vol = 1, rate = 1): void { this.cues.push({ sound, pan, vol, rate }); }
  drain(n: number, why: string): void { const k = n * (this.hard ? HARD_COST : 1) * this.thirst; this.power = Math.max(0, this.power - k); this.spent[why] = (this.spent[why] ?? 0) + k; }
  /** It got in. */
  catch(by: EntityId): void { if (!this.over) this.dead = by; }
  hit(side: Side): void { this.doors[side].bang = this.t; }
  between(a: number, b: number): number { return a + this.random() * (b - a); }
  /** How long this door has been shut. */
  shutFor(side: Side): number { const d = this.doors[side]; return d.shut ? this.t - d.at : 0; }

  sightings(): Sighting[] { return this.entities.flatMap((e) => e.sightings(this)); }

  update(dt: number): void {
    if (this.over) return;
    this.t += dt;
    if (this.t >= this.length) { this.won = true; return; }
    if (!this.dark) this.litAt = this.t;
    if (this.out) {
      // Nothing works, and the tall one takes his time. The clock may still beat him.
      if (this.t > this.outEnds) this.catch('longlegs');
      return;
    }
    const { left, right } = this.doors;
    this.drain(COST.idle * dt, 'idle');
    if (this.lamp) this.drain(COST.lamp * dt, 'lamp');
    for (const d of [left, right]) { if (d.shut) this.drain(COST.door * dt, 'door'); if (d.light) this.drain(COST.light * dt, 'light'); }
    if (this.monitor) this.drain(COST.monitor * dt, 'monitor');
    if (this.power <= 0) {
      this.outAt = this.t; this.outEnds = this.t + this.between(...OUT_S); this.lamp = this.monitor = left.shut = right.shut = left.light = right.light = false;
      this.cue('robot-power', 0, 1, 0.4); this.cue('fear-door', 0, 0.8, 0.8); return;
    }
    for (const e of this.entities) { e.update(dt, this); if (this.over) return; }
  }
}
