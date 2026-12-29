import { theFive, type Entity, type EntityId } from '../entities';
import { HALL, Night, SIDES, type Side, type Sighting } from '../Night';

/**
 * The night inside a fight: Fear's Haunt with its upgrade. The same office and the same five as `Night`, but short, and
 * nothing hunts by itself: whoever plays Fear sends each of them (`order`) and may change their mind on the way. Being
 * caught is not the end of it, it hurts (`bites`) and that one goes home.
 *
 * Where an order points: 0 left / 1 right for the ones that use doors, 0 / 1 / 2 for the Skitter's grates, 0 for the lamp.
 * Rules only, no Phaser: `.check-haunt.mjs` plays hundreds of these with the bots in `HauntBots.ts`.
 */

export const HAUNT_S = 40;
export const FIVE: readonly EntityId[] = ['longlegs', 'sprinter', 'skitter', 'twins', 'lightsout'];
/** How many can be out at once. */
export const MAX_OUT = 3;
/** What getting in costs the one in the chair. */
export const BITE: Record<EntityId, { dmg: number; fear: number }> = {
  longlegs: { dmg: 32, fear: 18 }, sprinter: { dmg: 34, fear: 16 }, skitter: { dmg: 28, fear: 14 },
  twins: { dmg: 28, fear: 16 }, lightsout: { dmg: 26, fear: 20 },
};
/** Seconds each rests at home after an outing, and before its first. */
const REST: Record<EntityId, number> = { longlegs: 5, sprinter: 7, skitter: 5.5, twins: 7.5, lightsout: 9 };
const FIRST: Record<EntityId, number> = { longlegs: 0.5, sprinter: 3.5, skitter: 1.5, twins: 6, lightsout: 9 };
const sideOf = (at: number): Side => (at === 1 ? 'right' : 'left');
const panOf = (s: Side): number => (s === 'left' ? -0.85 : 0.85);

/** Where a thing is on Fear's map (a room's number, or a place by the office) and how far along it is, 0 to 1. */
export interface Spot { at: string; k: number }

export abstract class Driven implements Entity {
  readonly id: EntityId; readonly name: string; readonly from = 0; readonly sign: string; readonly stop: string;
  readonly poses: Entity['poses']; readonly stands: Entity['stands']; readonly scare: Entity['scare'];
  rest: number; private full: number;
  constructor(base: Entity) {
    this.id = base.id; this.name = base.name; this.sign = base.sign; this.stop = base.stop; this.poses = base.poses; this.stands = base.stands; this.scare = base.scare;
    this.rest = this.full = FIRST[base.id];
  }
  begin(): void { /* The constructor did it: `Night` calls this before a subclass has its fields. */ }
  abstract get out(): boolean;
  /** 0 to 1: how rested. Only at 1 can it be sent. */
  get ready(): number { return this.out ? 0 : 1 - Math.max(0, this.rest) / this.full; }
  /** Send it, or change its mind. False when it will not go. */
  abstract order(at: number, n: HauntNight): boolean;
  abstract hunt(dt: number, n: HauntNight): void;
  abstract spot(): Spot;
  abstract sightings(n: Night): Sighting[];
  /** Back where it lives, tired. */
  goHome(n: HauntNight): void { for (const s of SIDES) if (n.holds[s] === this.id) n.holds[s] = null; this.full = this.rest = REST[this.id] * n.restMult; }
  protected canGo(n: HauntNight): boolean { return this.ready >= 1 && n.outNow < MAX_OUT; }
  update(dt: number, n: Night): void { if (!this.out) this.rest = Math.max(0, this.rest - dt); else this.hunt(dt, n as HauntNight); }
}

/** Walks: stage, gallery, hall, doorway. Turn him round from anywhere, even from a shut door. */
class Tall extends Driven {
  step = 0; private left = 0; side: Side = 'left'; private wait = 0; private stay = 0;
  get out(): boolean { return this.step > 0; }
  /** The doorway he stands in. */
  get at(): Side | null { return this.step === 3 ? this.side : null; }
  order(at: number, n: HauntNight): boolean {
    const side = sideOf(at);
    if (!this.out) { if (!this.canGo(n)) return false; this.side = side; this.step = 1; this.left = 1.9; return true; }
    if (side === this.side) return false;
    if (n.holds[this.side] === this.id) { n.holds[this.side] = null; n.cue('footstep', panOf(this.side), 0.9, 0.5); }
    if (this.step > 1) this.left = 1.5;
    this.side = side; this.step = 1; this.wait = 0; return true;
  }
  goHome(n: HauntNight): void { super.goHome(n); this.step = 0; this.wait = 0; }
  hunt(dt: number, n: HauntNight): void {
    const pan = panOf(this.side);
    if (this.step < 3) {
      this.left -= dt; if (this.left > 0) return;
      if (this.step === 2) { if (n.holds[this.side]) { this.left = 0.4; return; } n.holds[this.side] = this.id; this.stay = 4.4; this.wait = 0; n.cue('fear-breath', pan, 0.8, 0.6); }
      else n.cue('footstep', pan * 0.6, 0.7, 0.6);
      this.step++; this.left = 1.9; return;
    }
    if (n.doors[this.side].shut) {
      const was = this.wait; this.wait += dt; if (was === 0) n.cue('drum-hit', pan, 0.55, 0.5);
      if (this.wait > 2.4) { n.cue('footstep', pan, 0.9, 0.5); this.goHome(n); }
      return;
    }
    if (this.wait > 0) { this.stay = Math.min(this.stay, 1.8); this.wait = 0; }
    this.stay -= dt * (n.dark ? 1.3 : 1); if (this.stay <= 0) n.catch(this.id);
  }
  spot(): Spot { return this.step === 0 ? { at: '1', k: 0 } : this.step === 1 ? { at: '6', k: 1 - this.left / 1.9 } : this.step === 2 ? { at: `${HALL[this.side]}`, k: 1 - this.left / 1.9 } : { at: this.side === 'left' ? 'dL' : 'dR', k: 1 - this.stay / 4.4 }; }
  sightings(n: Night): Sighting[] {
    if (n.out) return n.t - n.outAt > 1 ? [{ who: this.id, at: { door: 'left' }, pose: 'stoop', near: 1 }] : [];
    if (this.step === 3) return [{ who: this.id, at: { door: this.side }, pose: this.stay < 1.6 ? 'reach' : 'stoop', near: Math.max(0, 1 - this.stay / 4.4) }];
    return [{ who: this.id, at: { cam: this.step === 0 ? 1 : this.step === 1 ? 6 : HALL[this.side] }, pose: this.step === 2 ? 'stoop' : 'stand', near: this.step / 4 }];
  }
}

/** One charge at one door. It can swerve to the other once, if it is not too close. Being watched keeps it asleep. */
class Runner extends Driven {
  run: { side: Side; left: number; again: boolean } | null = null; private step = 0;
  get out(): boolean { return !!this.run; }
  order(at: number, n: HauntNight): boolean {
    const side = sideOf(at), r = this.run;
    if (r) { if (r.again || r.side === side || r.left < 0.7) return false; r.side = side; r.again = true; r.left = Math.max(1.5, r.left); n.cue('fear-scream', panOf(side), 0.8, 1.9); return true; }
    if (!this.canGo(n)) return false;
    this.run = { side, left: 2.7, again: false }; n.cue('fear-scream', panOf(side), 0.8, 1.7); return true;
  }
  goHome(n: HauntNight): void { super.goHome(n); this.run = null; }
  update(dt: number, n: Night): void { if (!this.out && n.monitor && n.cam === 3) return; super.update(dt, n); }
  hunt(dt: number, n: HauntNight): void {
    const r = this.run!, pan = panOf(r.side); r.left -= dt; this.step -= dt;
    if (this.step <= 0) { this.step = 0.14; n.cue('footstep', pan, 0.5 + 0.5 * (1 - r.left / 3), 1.5); }
    if (r.left > 0) return;
    if (!n.doors[r.side].shut) { n.catch(this.id); return; }
    n.hit(r.side); n.cue('clang', pan, 1, 0.5); n.drain(1, 'sprinter'); this.goHome(n);
  }
  spot(): Spot { return this.run ? { at: this.run.side === 'left' ? 'rL' : 'rR', k: 1 - this.run.left / 2.7 } : { at: '3', k: 0 }; }
  sightings(): Sighting[] { return this.run ? [{ who: this.id, at: { cam: HALL[this.run.side] }, pose: 'run', near: 1 }] : [{ who: this.id, at: { cam: 3 }, pose: this.ready < 0.35 ? 'curled' : this.ready < 0.9 ? 'sitting' : 'wire', near: this.ready }]; }
}

/** Behind one of the three grates. It can change grates once, and loses a little ground doing it. */
class Crawler extends Driven {
  active = false; near = 0; grate: 0 | 1 | 2 = 0; private hopped = false; private tick = 0;
  get out(): boolean { return this.active; }
  order(at: number, n: HauntNight): boolean {
    const g = Math.max(0, Math.min(2, Math.round(at))) as 0 | 1 | 2;
    if (this.active) { if (this.hopped || g === this.grate) return false; this.hopped = true; this.grate = g; this.near = Math.min(this.near, 0.62); this.tick = 0; return true; }
    if (!this.canGo(n)) return false;
    this.active = true; this.near = 0; this.hopped = false; this.grate = g; this.tick = 0; return true;
  }
  goHome(n: HauntNight): void { super.goHome(n); this.active = false; this.near = 0; }
  hunt(dt: number, n: HauntNight): void {
    this.near += dt / 6; this.tick -= dt;
    if (this.tick <= 0) { this.tick = 0.7 - 0.45 * this.near; n.cue('fear-vent', (this.grate - 1) * 0.95, 0.3 + this.near * 0.7, 0.85 + n.random() * 0.4); }
    if (this.near >= 1) n.catch(this.id);
  }
  heated(g: 0 | 1 | 2, n: Night): void { if (!this.active || g !== this.grate) return; n.cue('screech', g - 1, 0.5, 1.8); this.goHome(n as HauntNight); }
  spot(): Spot { return this.active ? { at: `g${this.grate}`, k: this.near } : { at: 'duct', k: 0 }; }
  sightings(): Sighting[] { return this.active ? [{ who: this.id, at: { grate: this.grate }, pose: 'crouch', near: this.near }] : []; }
}

/** One in each doorway, one of them real. They can change places once. */
class Pair extends Driven {
  real: Side | null = null; private go: Side = 'left'; private hall = 0; private fuse = 0; private swapped = false; private fooled = false;
  get out(): boolean { return this.hall > 0 || !!this.real; }
  order(at: number, n: HauntNight): boolean {
    const side = sideOf(at);
    if (this.real) { if (this.swapped || side === this.real) return false; this.swapped = true; this.real = side; this.fuse = Math.max(this.fuse, 2.6); n.cue('fear-giggle', panOf(side), 0.55, 1.15); return true; }
    if (this.hall > 0) { if (this.go === side) return false; this.go = side; return true; }
    if (!this.canGo(n) || n.holds.left || n.holds.right) return false;
    for (const s of SIDES) n.holds[s] = this.id; this.go = side; this.hall = 1.8; this.swapped = this.fooled = false; return true;
  }
  goHome(n: HauntNight): void { super.goHome(n); this.real = null; this.hall = 0; }
  hunt(dt: number, n: HauntNight): void {
    if (!this.real) { this.hall -= dt; if (this.hall > 0) return; this.real = this.go; this.fuse = 7; n.cue('fear-giggle', 0, 0.8, 1); return; }
    this.fuse -= dt; const wrong: Side = this.real === 'left' ? 'right' : 'left';
    if (n.shutFor(this.real) > 0.6) { n.cue('fear-giggle', 0, 0.35, 1.5); this.goHome(n); return; }
    if (n.doors[wrong].shut && !this.fooled) { this.fooled = true; this.fuse = Math.min(this.fuse, 3); n.cue('fear-giggle', panOf(wrong), 0.9, 0.8); }
    if (this.fuse <= 0) n.catch(this.id);
  }
  spot(): Spot { return this.real || this.hall > 0 ? { at: (this.real ?? this.go) === 'left' ? 'tL' : 'tR', k: this.real ? 1 - this.fuse / 7 : 0 } : { at: '4', k: 0 }; }
  sightings(): Sighting[] {
    if (!this.out) return [{ who: this.id, at: { cam: 4 }, pose: 'real', near: 0 }, { who: this.id, at: { cam: 4 }, pose: 'fake', near: 0, fake: true }];
    const real = this.real ?? this.go, near = this.real ? 1 - this.fuse / 7 : 0;
    return SIDES.flatMap((s): Sighting[] => { const o = { who: this.id, pose: s === real ? 'real' : 'fake', near, fake: s !== real }; return this.real ? [{ ...o, at: { door: s } }, { ...o, at: { cam: HALL[s] } }] : [{ ...o, at: { cam: HALL[s] } }]; });
  }
}

/** To the lamp. It stays while there is any light, and bites if there is light for too long. */
class Moth extends Driven {
  private fly = 0; inside = false; private rage = 0; private sulk = 0; private beat = 0;
  get out(): boolean { return this.inside || this.fly > 0; }
  order(_at: number, n: HauntNight): boolean { if (this.out || !this.canGo(n)) return false; this.fly = 1.6; return true; }
  goHome(n: HauntNight): void { super.goHome(n); this.inside = false; this.fly = 0; }
  hunt(dt: number, n: HauntNight): void {
    if (!this.inside) { this.fly -= dt; if (this.fly <= 0) { this.inside = true; this.rage = 6.5; this.sulk = 0; n.cue('fear-breath', 0, 0.9, 1.4); } return; }
    this.beat -= dt; if (this.beat <= 0) { this.beat = 0.32; n.cue('whoosh', Math.sin(n.t * 1.7) * 0.5, 0.3, 0.6); }
    if (n.dark) { this.sulk += dt; if (this.sulk > 1.9) { n.cue('whoosh', 0.6, 0.6, 0.4); this.goHome(n); } return; }
    this.sulk = Math.max(0, this.sulk - dt * 2); this.rage -= dt; if (this.rage <= 0) n.catch(this.id);
  }
  spot(): Spot { return this.out ? { at: 'lamp', k: this.inside ? 1 - this.rage / 6.5 : 0 } : { at: '5', k: 0 }; }
  sightings(): Sighting[] { return this.inside ? [{ who: this.id, at: 'office', pose: 'beat', near: 1 - this.rage / 6.5 }] : [{ who: this.id, at: { cam: 5 }, pose: this.ready >= 1 ? 'open' : 'hang', near: this.ready }]; }
}

export type Pack = [Tall, Runner, Crawler, Pair, Moth];
const pack = (): Pack => { const [a, b, c, d, e] = theFive(); return [new Tall(a), new Runner(b), new Crawler(c), new Pair(d), new Moth(e)]; };

/** All that Fear's map shows. Small enough to send five times a second. */
export interface HauntView {
  t: number; length: number; power: number; out: boolean; shut: [boolean, boolean]; lit: [boolean, boolean]; lamp: boolean; monitor: boolean; cam: number; heat: number; bites: number;
  mons: Record<EntityId, Spot & { ready: number }>;
}

export class HauntNight extends Night {
  /** Everything that has got in. The scene and the kit each take from their own end of it. */
  readonly bites: EntityId[] = [];
  readonly pack: Pack;
  constructor(private readonly seconds = HAUNT_S, readonly restMult = 1, random: () => number = Math.random) { const five = pack(); super(five, false, random); this.pack = five; }
  get length(): number { return this.seconds; }
  protected get thirst(): number { return 3.4; }
  get outNow(): number { return this.pack.filter((m) => m.out).length; }
  order(who: EntityId, at: number): boolean { if (this.over || this.out) return false; return this.pack[FIVE.indexOf(who)]?.order(at, this) ?? false; }
  catch(by: EntityId): void {
    if (this.over) return;
    this.bites.push(by);
    // The battery died and he walked in: it comes back with a little in it.
    if (this.out) { this.outAt = -1; this.power = 28; this.lamp = true; }
    for (const m of this.pack) if (m.id === by) m.goHome(this);
  }
  view(): HauntView {
    const { left, right } = this.doors, hot = this.heated.findIndex((h) => this.t - h < 1.2);
    return { t: this.t, length: this.length, power: this.power, out: this.out, shut: [left.shut, right.shut], lit: [left.light, right.light], lamp: this.lamp, monitor: this.monitor, cam: this.cam, heat: hot, bites: this.bites.length,
      mons: Object.fromEntries(this.pack.map((m) => [m.id, { ...m.spot(), ready: m.ready }])) as HauntView['mons'] };
  }
}

const bit = (b: boolean): number => (b ? 1 : 0);
export const packView = (v: HauntView): string => [v.t.toFixed(1), v.length, Math.round(v.power), [v.out, ...v.shut, ...v.lit, v.lamp, v.monitor].map(bit).join(''), v.cam, v.heat, v.bites, ...FIVE.map((id) => `${v.mons[id].at},${v.mons[id].k.toFixed(2)},${v.mons[id].ready.toFixed(2)}`)].join('|');
/** Null for anything that is not one of ours: it comes from another machine. */
export function readView(s: string): HauntView | null {
  const p = s.split('|'); if (p.length !== 12) return null;
  const num = (x: string, lo: number, hi: number): number => { const v = Number(x); return Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : lo; }, f = [...p[3]].map((c) => c === '1'); if (f.length !== 7) return null;
  const mons = Object.fromEntries(FIVE.map((id, i) => { const [at = '', k = '0', r = '0'] = p[7 + i].split(','); return [id, { at: at.slice(0, 5), k: num(k, 0, 1), ready: num(r, 0, 1) }]; })) as HauntView['mons'];
  return { t: num(p[0], 0, 999), length: num(p[1], 1, 999), power: num(p[2], 0, 100), out: f[0], shut: [f[1], f[2]], lit: [f[3], f[4]], lamp: f[5], monitor: f[6], cam: num(p[4], 1, 8), heat: num(p[5], -1, 2), bites: num(p[6], 0, 99), mons };
}
