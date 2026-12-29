import type { Night, Sighting } from '../Night';
import type { Mat, Model, V3 } from '../Render';
import { awake, claw, heatOf, mixed, sway, type Entity } from './Entity';

/**
 * The Skitter: a mossy ball on six scrabbling legs with one green eye, and the eye opens the wrong way.
 *
 * It lives in the ducts and no camera finds it. You hear it: scrabbling behind one of the three grates over the desk,
 * left, middle or right, louder as it comes, and dust shaken from that grate. That grate's heater sends it off; the wrong
 * one only spends power, and all three heaters rest after any of them. On the hard night it changes grates on the way.
 */

const FROM = 1;
const MOSS: Mat = { c: 0x4e6038, c2: 0x20280f, weave: 'fur', scale: 7 }, LEG: Mat = { c: 0x3a4628, c2: 0x141a0a, weave: 'dust', scale: 16 }, WHITE: Mat = { c: 0xd8dcb0, c2: 0xa05a40, weave: 'china', scale: 7, spec: 1 }, IRIS: Mat = { c: 0x7aff4a, glow: 1 };
const PUPIL: Mat = { c: 0x050803 }, LID: Mat = { c: 0x5c6a44, c2: 0x2a3018, weave: 'dust', scale: 12 }, GUM: Mat = { c: 0x5c1a24, spec: 0.8 }, TOOTH: Mat = { c: 0xd0c896, c2: 0x6a5a2a, weave: 'dust', scale: 30, spec: 0.7 }, NAIL: Mat = { c: 0x12140a, spec: 0.8 };

/** Facing −z. `open`: 0 an eye, 1 the pupil split into a mouth. */
function eyeball(m: Model, open: number, r = 0.28): void {
  m.egg([0, 0, 0.03], r, MOSS);
  for (let i = 0; i < 26; i++) { const a = sway(i) * 6.3, b = 0.6 + (sway(i + 40) + 0.5) * 1.5, p: V3 = [Math.sin(a) * Math.sin(b) * r, Math.cos(a) * Math.sin(b) * r, 0.03 - Math.cos(b) * r], k = 1.35 + sway(i + 9) * 0.3; m.limb(p, [p[0] * k, p[1] * k - 0.02, p[2] * k + 0.02], 0.011, 0.002, LEG); }
  m.egg([0, 0, -r * 0.42], [r * 0.66, r * 0.66, r * 0.56], WHITE);
  const z = -r * 0.93;
  if (open < 0.15) { m.egg([0, 0, z], [r * 0.3, r * 0.3, r * 0.1], IRIS); m.egg([0, 0, z - r * 0.07], [r * 0.05, r * 0.23, r * 0.06], PUPIL); }
  else {
    const w = r * (0.12 + open * 0.42), h = r * (0.34 + open * 0.24);
    m.egg([0, 0, z + r * 0.02], [w * 1.22, h * 1.16, r * 0.1], IRIS); m.egg([0, 0, z - r * 0.03], [w * 1.06, h * 1.04, r * 0.1], GUM); m.egg([0, 0, z - r * 0.08], [w * 0.92, h * 0.92, r * 0.08], PUPIL);
    for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2, p: V3 = [Math.sin(a) * w * 1.02, Math.cos(a) * h * 1.02, z - r * 0.08], k = 0.42 + sway(i) * 0.2; m.cone(p, [p[0] * k, p[1] * k, z - r * (0.2 + open * 0.12)], r * 0.05, 0.001, TOOTH); }
  }
  for (const s of [-1, 1]) for (let i = 0; i < 7; i++) { const a = (i / 6 - 0.5) * 1.9, lift = 0.66 + open * 0.1; m.egg([Math.sin(a) * r * 0.62, s * Math.cos(a) * r * lift, -r * 0.62], [r * 0.17, r * 0.12, r * 0.2], LID, 0, 0, -s * a); }
}
function legs(m: Model, spread: number, front: number): void {
  for (let i = 0; i < 6; i++) {
    const s = i < 3 ? -1 : 1, k = (i % 3) - 1, a: V3 = [s * 0.2, -0.04, k * 0.13], b: V3 = [s * (0.42 + spread * 0.12), 0.22 + spread * 0.12 + sway(i) * 0.08, k * 0.3 - front * 0.2], c: V3 = [s * (0.56 + spread * 0.2), -0.3 + spread * 0.2 * Math.abs(k), k * 0.44 - front * 0.42];
    m.limb(a, b, 0.032, 0.024, LEG); m.egg(b, 0.036, LEG); m.limb(b, c, 0.024, 0.014, LEG); claw(m, c, [s * 0.2, -1, -0.3 * front], 0.075, LEG, NAIL, 3, 0.6);
  }
}

export class Skitter implements Entity {
  readonly id = 'skitter'; readonly name = 'the Skitter'; readonly from = FROM;
  readonly sign = 'Scrabbling behind a grate over the desk, louder and louder, and dust falling from it.';
  readonly stop = 'Turn on the heater of that grate: 1 left, 2 middle, 3 right.';
  readonly poses = { crouch: (m: Model) => m.at([0, 0.36, 0], 0, () => { eyeball(m, 0); legs(m, 0, 0); }), pounce: (m: Model) => m.at([0, 0.6, 0], 0, () => { eyeball(m, 0.9); legs(m, 1, 1); }) };
  readonly stands = [];
  readonly scare = {
    frames: 4, sound: 'fear-scream', rate: 2.1, light: [{ at: [0.5, 0.8, -0.1], c: 0xe8ffd0, power: 1.2, size: 0.04 }, { at: [-0.5, -0.9, 0.2], c: 0x40c060, power: 0.5, shadow: false }],
    build: (m: Model, i: number) => {
      const z = [1.25, 0.95, 0.82, 0.76][i], open = [0, 0.45, 0.95, 1.1][i];
      m.at([sway(i) * 0.07, [0.3, 0.06, 0, 0.01][i], z], 0, () => { eyeball(m, open); legs(m, 1.2, 1); }, 0, [0.5, -0.3, 0.1, -0.12][i]);
    },
  } as Entity['scare'];

  /** Which grate, and how near, 0 to 1. */
  grate: 0 | 1 | 2 = 1; near = 0; active = false;
  private rest = 0; private tick = 0; private hopped = false;
  begin(n: Night): void { this.active = false; this.near = 0; this.rest = n.hard ? 9 : 4; }
  private leave(n: Night): void { this.active = false; this.near = 0; const k = heatOf(FROM, n); this.rest = n.hard ? n.between(9, 14) : mixed(27, 14, k) * n.between(0.8, 1.2); }
  update(dt: number, n: Night): void {
    if (!awake(FROM, n)) return;
    if (!this.active) { this.rest -= dt; if (this.rest <= 0) { this.active = true; this.near = 0; this.hopped = false; this.grate = Math.floor(n.random() * 3) as 0 | 1 | 2; this.tick = 0; } return; }
    this.near += dt / (n.hard ? 5.8 : mixed(10.5, 8, heatOf(FROM, n)));
    if (n.hard && !this.hopped && this.near > 0.42) { this.hopped = true; if (n.random() < 0.55) { this.grate = ((this.grate + 1 + Math.floor(n.random() * 2)) % 3) as 0 | 1 | 2; this.tick = 0; } }
    this.tick -= dt;
    if (this.tick <= 0) { this.tick = mixed(0.75, 0.24, this.near); n.cue('fear-vent', (this.grate - 1) * 0.95, 0.3 + this.near * 0.7, 0.85 + n.random() * 0.4); }
    if (this.near >= 1) n.catch('skitter');
  }
  heated(grate: 0 | 1 | 2, n: Night): void { if (!this.active || grate !== this.grate) return; n.cue('screech', grate - 1, 0.5, 1.8); this.leave(n); }
  sightings(): Sighting[] { return this.active ? [{ who: 'skitter', at: { grate: this.grate }, pose: 'crouch', near: this.near }] : []; }
}
export const skitterFace = (m: Model): void => { eyeball(m, 0); };
