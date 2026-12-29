import type { Night, Side, Sighting } from '../Night';
import { HALL } from '../Night';
import type { Mat, Model, V3 } from '../Render';
import { awake, claw, face, heatOf, mixed, sway, type Entity } from './Entity';

/**
 * Longlegs: a dusky ball in a stovepipe hat, on legs and arms far too long for it, with a grin sewn from ear to ear.
 *
 * He never hurries and never gives up. Room by room he comes, stands in a doorway with his eyes on you, and after a good
 * while stoops in. Only a shut door keeps him out, and he stands there and lets it eat the battery before he leaves: so
 * shut it late, and look through its slit before you open it. The dark makes him bolder. On the hard night he pretends to
 * go: the footsteps leave, the eyes stay.
 */

const FROM = 0;
const HIDE: Mat = { c: 0x4a4356, c2: 0x1c1824, weave: 'dust', scale: 9 }, LIMB: Mat = { c: 0x3b3546, c2: 0x15121b, weave: 'fur', scale: 5 }, HAT: Mat = { c: 0x1d1a24, c2: 0x3a3340, weave: 'cloth', scale: 7, spec: 0.2 };
const BAND: Mat = { c: 0x6a1326, weave: 'cloth', scale: 12, spec: 0.3 }, MAW: Mat = { c: 0x12060a }, TOOTH: Mat = { c: 0xc9b98e, c2: 0x5a4a30, weave: 'dust', scale: 40, spec: 0.7 }, THREAD: Mat = { c: 0xb8aa90, weave: 'cloth', scale: 30 };
const EYE: Mat = { c: 0xfff6e0, glow: 1 }, SOCKET: Mat = { c: 0x08060a }, NAIL: Mat = { c: 0x17131a, spec: 0.8 };

/** Ball, hat, eyes and grin. `open` 0 sewn shut to 1 torn wide. */
function head(m: Model, open: number, r = 0.36): void {
  m.egg([0, 0, 0], [r, r * 0.96, r * 0.94], HIDE);
  for (const s of [-1, 1]) {
    const p = face(r * 0.93, s * 0.42, 0.16); m.egg(p, [r * 0.22, r * 0.25, r * 0.14], SOCKET, -s * 0.42);
    const q = face(r * 1.05, s * 0.4, 0.15); m.egg(q, r * (0.05 + open * 0.02), EYE);
    m.rope([face(r * 1.02, s * 0.12, 0.34), face(r * 1.07, s * 0.36, 0.52), face(r * 1.02, s * 0.66, 0.4)], r * 0.05, r * 0.03, HIDE);
  }
  // The grin runs right round to where ears would be.
  const n = 17, lip = (i: number, up: number): V3 => { const k = i / (n - 1) * 2 - 1; return face(r * 1.0, k * 1.32, -0.42 + k * k * 0.44 + up * (1 - k * k) * (0.05 + open * 0.42)); };
  for (let i = 0; i < n; i++) {
    const k = i / (n - 1) * 2 - 1, deep = (1 - k * k * 0.8);
    m.egg(lip(i, 0), [r * 0.13, r * (0.055 + open * 0.42 * (1 - k * k)), r * 0.1], MAW, -k * 1.32);
    if (Math.abs(k) < 0.93) for (const u of [-1, 1]) { const p = lip(i, u), q = lip(i, u * (0.1 + open * 0.35)); m.limb([p[0] * 1.03, p[1], p[2] * 1.03], [q[0] * 1.05, q[1], q[2] * 1.05], r * 0.045 * deep, r * (0.028 - open * 0.018) * deep, TOOTH); }
    if (i % 2 === 0 && Math.abs(k) < 0.98) {
      const a = lip(i, 1.7 + open * 0.3), b = lip(i, -1.7 - open * 0.3), out = 1.1;
      if (open < 0.3) m.limb([a[0] * out, a[1], a[2] * out], [b[0] * out + sway(i) * 0.02, b[1], b[2] * out], r * 0.014, r * 0.014, THREAD);
      else { m.limb([a[0] * out, a[1], a[2] * out], [a[0] * out + sway(i) * 0.05, a[1] - r * 0.3, a[2] * 1.18], r * 0.014, r * 0.006, THREAD); m.limb([b[0] * out, b[1], b[2] * out], [b[0] * out + sway(i + 5) * 0.05, b[1] - r * 0.24, b[2] * 1.16], r * 0.014, r * 0.006, THREAD); }
    }
  }
  m.at([0, r * 0.8, 0.02], 0, () => {
    m.cone([0, 0, 0], [0, r * 0.07, 0], r * 0.98, r * 0.94, HAT); m.cone([0, r * 0.05, 0], [0.01, r * 0.72, 0], r * 0.58, r * 0.6, HAT); m.cone([0, r * 0.07, 0], [0, r * 0.26, 0], r * 0.605, r * 0.61, BAND);
    m.at([0.01, r * 0.72, 0], 0, () => { m.cone([0, -0.01, 0], [0.04, r * 0.72, 0.03], r * 0.6, r * 0.66, HAT); m.egg([0.04, r * 0.72, 0.03], [r * 0.66, r * 0.05, r * 0.66], HAT); }, -0.16, 0.22);
  }, -0.06, 0.1);
}

function body(m: Model, stoop: number, reach: number, open = 0): void {
  const y = mixed(2.02, 1.62, stoop), z = -stoop * 0.25;
  for (const s of [-1, 1]) {
    const hip: V3 = [s * 0.16, y - 0.24, z + 0.05], knee: V3 = [s * (0.3 + stoop * 0.3), 1.02 + stoop * 0.12, z - 0.12 + s * 0.1], foot: V3 = [s * 0.2, 0.07, 0.1 + s * 0.12];
    m.limb(hip, knee, 0.055, 0.04, LIMB); m.egg(knee, 0.066, LIMB); m.limb(knee, foot, 0.042, 0.032, LIMB); m.egg([foot[0], 0.07, foot[2] - 0.05], [0.085, 0.07, 0.15], LIMB);
    const sh: V3 = [s * 0.33, y - 0.02, z], el: V3 = [s * (0.62 + reach * 0.05), y - 0.62 + reach * 0.5, z + 0.12 - reach * 0.3], hand: V3 = reach > 0.4 ? [s * 0.34, y - 0.12, z - 0.86] : [s * 0.46, y - 1.3, z - 0.1];
    m.limb(sh, el, 0.045, 0.036, LIMB); m.egg(el, 0.055, LIMB); m.limb(el, hand, 0.036, 0.026, LIMB); claw(m, hand, reach > 0.4 ? [-s * 0.2, -0.1, -1] : [s * 0.05, -1, -0.1], 0.15, LIMB, NAIL);
    // Coat-tails, in rags.
    for (let i = 0; i < 3; i++) m.quad([s * (0.04 + i * 0.09), y - 0.26, z + 0.24 - i * 0.05], [s * 0.085, 0, -0.03], [s * 0.03 + sway(i) * 0.05, -0.42 - Math.abs(sway(i + s)) * 0.5, 0.06], HAT);
  }
  m.at([0, y, z], 0, () => head(m, open), stoop * 0.12, 0.05);
}

export class Longlegs implements Entity {
  readonly id = 'longlegs'; readonly name = 'Longlegs'; readonly from = FROM;
  readonly sign = 'Two pale eyes in a doorway. He stands there a long time before he steps in.';
  readonly stop = 'Shut that door, and keep it shut until his eyes are gone from its slit.';
  readonly poses = {
    stand: (m: Model) => body(m, 0, 0), stoop: (m: Model) => body(m, 0.7, 0), reach: (m: Model) => body(m, 1, 1, 0.25),
  };
  readonly stands = [
    { cam: 1, pose: 'stand', p: [0.5, 0.62, 5.4], yaw: 0.1 }, { cam: 2, pose: 'stoop', p: [-1.1, 0, 3.7], yaw: -0.5 }, { cam: 6, pose: 'stand', p: [0.35, 0, 5.2], yaw: 0.15 },
    { cam: 7, pose: 'stoop', p: [-0.1, 0, 3.4], yaw: 0.1 }, { cam: 8, pose: 'stoop', p: [0.1, 0, 3.4], yaw: -0.1 },
  ] as Entity['stands'];
  readonly scare = {
    frames: 4, sound: 'fear-scream', rate: 0.7, light: [{ at: [0.35, 0.16, -0.25], c: 0xffe8c8, power: 1.15, size: 0.03 }, { at: [-0.9, -0.7, 0.2], c: 0x5a78ff, power: 0.5, shadow: false }],
    build: (m: Model, i: number) => {
      const z = [1.5, 1.02, 0.8, 0.74][i];
      m.at([sway(i) * 0.06, [0.12, 0.02, 0.0, -0.02][i], z], 0, () => { head(m, [0.1, 0.55, 0.95, 1][i]); }, 0.1, [-0.2, 0.14, -0.08, 0.1][i]);
      for (const s of [-1, 1]) { const h: V3 = [s * [0.75, 0.52, 0.4, 0.42][i], [-0.4, -0.12, 0.08, 0.04][i], z - 0.28]; m.rope([[s * 0.5, -0.9, z + 0.4], [s * 0.95, -0.35, z + 0.1], h], 0.05, 0.03, LIMB); claw(m, h, [-s * 0.5, 0.5, -0.3], 0.14, LIMB, NAIL, 4, 0.7); }
    },
  } as Entity['scare'];

  /** Stage, dressing room, gallery, hall, doorway. */
  private step = 0; private next = 0; private side: Side = 'left'; private stay = 0; private wait = 0; private feint = false; private knock = 0;
  /** Kept for the bot and the tests: he is in a doorway now. */
  get at(): Side | null { return this.step === 4 ? this.side : null; }

  begin(n: Night): void { this.step = 0; this.next = n.hard ? 6 : 18; this.feint = false; }
  private pace(n: Night): number { const k = heatOf(FROM, n); return n.hard ? n.between(5.5, 8) : mixed(11.5, 7, k) * n.between(0.85, 1.15); }
  private away(n: Night): void { n.holds[this.side] = null; this.step = 1; this.next = this.pace(n) + (n.hard ? 2 : 5); this.feint = false; n.cue('footstep', this.side === 'left' ? -0.8 : 0.8, 0.9, 0.5); }

  update(dt: number, n: Night): void {
    if (!awake(FROM, n)) return;
    const pan = this.side === 'left' ? -0.85 : 0.85;
    if (this.step < 4) {
      this.next -= dt * (n.dark ? 1.6 : 1);
      if (this.next > 0) return;
      if (this.step === 2) this.side = n.random() < 0.5 ? 'left' : 'right';
      if (this.step === 3) {
        if (n.holds[this.side]) { this.next = 1; return; }
        n.holds[this.side] = 'longlegs'; this.stay = n.hard ? 4.6 : mixed(9.5, 7.5, heatOf(FROM, n)); this.wait = 0; this.knock = 2; this.feint = false; n.cue('fear-breath', pan, 0.8, 0.6);
      }
      this.step++; this.next = this.pace(n);
      if (this.step === 3) n.cue('footstep', pan * 0.6, 0.7, 0.6);
      return;
    }
    if (n.shutFor(this.side) > 0) {
      this.wait += dt; this.knock -= dt;
      if (this.knock <= 0) { this.knock = 2.2; n.cue('drum-hit', pan, 0.55, 0.5); }
      const need = n.hard ? 6 : 4.5;
      if (n.hard && !this.feint && this.wait > need * 0.5) { this.feint = true; n.cue('footstep', pan, 0.9, 0.5); }
      if (this.wait > need) this.away(n);
      return;
    }
    // Opened too soon: he has not gone anywhere.
    if (this.wait > 0) { this.stay = Math.min(this.stay, n.hard ? 1.1 : 2.2); this.wait = 0; }
    this.stay -= dt * (n.dark ? 1.4 : 1);
    if (this.stay <= 0) n.catch('longlegs');
  }

  sightings(n: Night): Sighting[] {
    if (n.out) return n.t - n.outAt > 3 ? [{ who: 'longlegs', at: { door: 'left' }, pose: 'stoop', near: Math.min(1, (n.t - n.outAt) / 12) }] : [];
    if (this.step === 4) return [{ who: 'longlegs', at: { door: this.side }, pose: this.stay < 2.4 ? 'reach' : 'stoop', near: Math.max(0, 1 - this.stay / 9) }];
    return [{ who: 'longlegs', at: { cam: ([1, 2, 6, HALL[this.side]] as const)[this.step] }, pose: this.step === 0 || this.step === 2 ? 'stand' : 'stoop', near: this.step / 5 }];
  }
}
