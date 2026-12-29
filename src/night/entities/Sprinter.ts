import type { Night, Side, Sighting } from '../Night';
import { HALL } from '../Night';
import type { Mat, Model, V3 } from '../Render';
import { awake, heatOf, mixed, sway, type Entity } from './Entity';

/**
 * The Sprinter: a starved rust-red hare with split teeth, asleep in its hutch.
 *
 * It wakes when nobody watches it and settles while the hutch camera is on it: curled, then sitting up, then at the wire.
 * Left alone too long it shrieks and runs, and the red lamp over one door says which. There are a few seconds to shut that
 * door. It breaks against it, and takes some of the battery with it, more every time. On the hard night it may turn round
 * and come straight back at the other door.
 */

const FROM = 0.5;
const FUR: Mat = { c: 0x8a3a26, c2: 0x3a140e, weave: 'fur', scale: 6 }, PALE: Mat = { c: 0xb98a6a, c2: 0x6a3a2a, weave: 'fur', scale: 7 }, EAR: Mat = { c: 0x9a5a4a, c2: 0x5a2018, weave: 'dust', scale: 14 };
const TOOTH: Mat = { c: 0xd8c890, c2: 0x7a5a2a, weave: 'dust', scale: 30, spec: 0.7 }, GUM: Mat = { c: 0x5a1a1c, spec: 0.5 }, DARK: Mat = { c: 0x0c0405 }, NAIL: Mat = { c: 0x1a100c, spec: 0.7 }, EYE: Mat = { c: 0xffd23a, glow: 1 }, BALL: Mat = { c: 0xe8c040, spec: 1 }, PUPIL: Mat = { c: 0x060302, spec: 1 };

/** Long skull, facing −z. `jaw` 0–1 open, `ears` −1 flat back to 1 straight up, `lit` with shining eyes. */
function skull(m: Model, jaw: number, ears: number, lit: boolean): void {
  m.egg([0, 0, 0], [0.15, 0.16, 0.19], FUR); m.egg([0, -0.03, -0.17], [0.095, 0.085, 0.14], PALE); m.egg([0, 0.0, -0.3], [0.035, 0.025, 0.025], DARK);
  for (const s of [-1, 1]) {
    m.egg([s * 0.055, -0.055, -0.24], [0.055, 0.045, 0.06], PALE); m.egg([s * 0.092, 0.045, -0.125], [0.056, 0.062, 0.052], DARK, -s * 0.4);
    const e: V3 = [s * 0.096, 0.042, -0.152]; m.egg(e, 0.032, lit ? EYE : BALL); m.egg([e[0] - s * 0.003, e[1], e[2] - 0.0285], 0.0062, PUPIL);
    m.rope([[s * 0.03, 0.075, -0.19], [s * 0.09, 0.112, -0.165], [s * 0.148, 0.07, -0.12]], 0.02, 0.012, FUR);
    for (let i = 0; i < 4; i++) m.limb([s * 0.07, -0.05 - i * 0.012, -0.27], [s * 0.26, -0.03 - i * 0.035, -0.25 + sway(i) * 0.05], 0.0028, 0.001, PALE);
    // Ears, one of them torn through and folded.
    const up = mixed(-0.1, 0.42, (ears + 1) / 2), back = mixed(0.44, 0.1, (ears + 1) / 2), a: V3 = [s * 0.07, 0.13, 0.03], b: V3 = [s * 0.12, 0.13 + up * 0.55, 0.03 + back * 0.55], c: V3 = s > 0 ? [s * 0.13, 0.13 + up, 0.03 + back] : [s * 0.25, 0.1 + up * 0.62, 0.02 + back * 0.9];
    m.rope([a, b, c], 0.05, 0.02, FUR); m.rope([[a[0], a[1], a[2] - 0.022], [b[0], b[1], b[2] - 0.03], [c[0], c[1], c[2] - 0.016]], 0.032, 0.012, EAR);
  }
  // Two long upper teeth, and a jaw that goes much too far.
  m.at([0, -0.09, -0.06], 0, () => {
    m.egg([0, -0.02, -0.13], [0.07, 0.03, 0.13], PALE); m.egg([0, 0.005, -0.14], [0.052, 0.02, 0.1], GUM);
    for (let i = 0; i < 7; i++) { const a = (i / 6 - 0.5) * 2.4; m.cone([Math.sin(a) * 0.055, 0.0, -0.14 - Math.cos(a) * 0.1], [Math.sin(a) * 0.05, 0.045 + Math.abs(sway(i)) * 0.03, -0.14 - Math.cos(a) * 0.09], 0.011, 0.002, TOOTH); }
  }, -jaw * 0.95);
  if (jaw > 0.2) m.egg([0, -0.1, -0.12], [0.06, 0.03 + jaw * 0.07, 0.12], DARK);
  for (const s of [-1, 1]) { m.cone([s * 0.019, -0.075, -0.284], [s * 0.017, -0.18 - (s > 0 ? 0.02 : 0), -0.29], 0.018, 0.011, TOOTH); for (let i = 0; i < 4; i++) m.cone([s * (0.05 + i * 0.008), -0.095, -0.24 + i * 0.035], [s * (0.048 + i * 0.008), -0.135 - Math.abs(sway(i + s)) * 0.03, -0.24 + i * 0.035], 0.01, 0.002, TOOTH); }
}
function paw(m: Model, p: V3, s: number): void { m.egg(p, [0.045, 0.035, 0.09], FUR); for (let i = -1; i <= 1; i++) m.cone([p[0] + i * 0.025, p[1], p[2] - 0.08], [p[0] + i * 0.03 * s, p[1] - 0.02, p[2] - 0.15], 0.012, 0.001, NAIL); }
/** Ribs and a hollow belly round a spine from hip to neck. */
function trunk(m: Model, hip: V3, neck: V3): void {
  const at = (k: number): V3 => [hip[0] + (neck[0] - hip[0]) * k, hip[1] + (neck[1] - hip[1]) * k + Math.sin(k * 3.1) * 0.07, hip[2] + (neck[2] - hip[2]) * k];
  m.egg(hip, [0.17, 0.17, 0.2], FUR); m.limb(hip, at(0.72), 0.1, 0.085, PALE); m.egg(at(0.36), [0.095, 0.1, 0.14], PALE); m.egg(at(0.72), [0.155, 0.18, 0.18], FUR); m.limb(at(0.85), neck, 0.075, 0.06, FUR);
  for (let i = 0; i < 5; i++) { const p = at(0.48 + i * 0.1); for (const s of [-1, 1]) m.rope([[p[0], p[1] + 0.13, p[2] + 0.02], [p[0] + s * 0.15, p[1] + 0.02, p[2] - 0.03], [p[0] + s * 0.06, p[1] - 0.14, p[2] - 0.1]], 0.017, 0.012, PALE); }
}

export class Sprinter implements Entity {
  readonly id = 'sprinter'; readonly name = 'the Sprinter'; readonly from = FROM;
  readonly sign = 'Asleep in the Hutch, camera 3. It wakes when nobody watches, and a red lamp blinks over the door it runs for.';
  readonly stop = 'Look at camera 3 often. If it shrieks, shut the door under the red lamp at once.';
  readonly poses = {
    curled: (m: Model) => { m.egg([0, 0.2, 0.1], [0.33, 0.2, 0.28], FUR); m.egg([0.05, 0.3, 0.15], [0.2, 0.13, 0.17], FUR); m.at([-0.2, 0.17, -0.16], 0.9, () => skull(m, 0, -1, false), 0.25, 0.4); for (const s of [-1, 1]) paw(m, [0.1 + s * 0.09, 0.05, -0.2], 1); },
    sitting: (m: Model) => { trunk(m, [0, 0.2, 0.12], [0, 0.74, -0.02]); for (const s of [-1, 1]) { m.rope([[s * 0.14, 0.22, 0.1], [s * 0.25, 0.34, -0.1], [s * 0.2, 0.05, -0.06]], 0.08, 0.04, FUR); paw(m, [s * 0.2, 0.04, -0.17], 1); m.rope([[s * 0.13, 0.62, 0], [s * 0.2, 0.42, -0.1], [s * 0.1, 0.32, -0.24]], 0.045, 0.028, FUR); paw(m, [s * 0.1, 0.3, -0.28], 1); } m.at([0, 0.88, -0.05], 0, () => skull(m, 0.08, 1, true), 0.05, 0.12); },
    wire: (m: Model) => { trunk(m, [0, 0.62, 0.2], [0, 1.24, -0.02]); for (const s of [-1, 1]) { m.rope([[s * 0.12, 0.6, 0.2], [s * 0.24, 0.42, -0.04], [s * 0.18, 0.2, 0.2], [s * 0.18, 0.04, 0.02]], 0.085, 0.035, FUR); paw(m, [s * 0.18, 0.04, -0.05], 1); m.rope([[s * 0.13, 1.12, 0], [s * 0.36, 1.24, -0.06], [s * 0.34, 1.56, -0.22]], 0.045, 0.028, FUR); paw(m, [s * 0.34, 1.6, -0.24], 1); } m.at([0, 1.4, -0.1], 0, () => skull(m, 0.6, 0.6, true), -0.1, -0.24); },
    run: (m: Model) => { trunk(m, [0, 0.52, 0.5], [0, 0.72, -0.05]); for (const s of [-1, 1]) { m.rope([[s * 0.12, 0.5, 0.5], [s * 0.2, 0.34, 0.2 + s * 0.2], [s * 0.18, 0.12, 0.55 + s * 0.3]], 0.08, 0.035, FUR); m.rope([[s * 0.12, 0.62, 0], [s * 0.18, 0.4, -0.2 - s * 0.14], [s * 0.14, 0.14 + s * 0.08, -0.42 - s * 0.16]], 0.045, 0.028, FUR); paw(m, [s * 0.14, 0.12 + s * 0.08, -0.47 - s * 0.16], 1); } m.at([0, 0.8, -0.16], 0, () => skull(m, 0.9, -1, true), -0.05); },
  };
  readonly stands = [
    { cam: 3, pose: 'curled', p: [0.2, 0.06, 3.5], yaw: 0.4 }, { cam: 3, pose: 'sitting', p: [0.1, 0.06, 3.2], yaw: 0.1 }, { cam: 3, pose: 'wire', p: [-0.1, 0.04, 2.62], yaw: 0 },
    { cam: 7, pose: 'run', p: [0, 0, 2.6], yaw: 0 }, { cam: 8, pose: 'run', p: [0, 0, 2.6], yaw: 0 },
  ] as Entity['stands'];
  readonly scare = {
    frames: 4, sound: 'fear-scream', rate: 1.5, light: [{ at: [-0.3, 0.6, -0.2], c: 0xffd8b0, power: 1.1, size: 0.04 }, { at: [0.8, -0.5, 0.1], c: 0xff3018, power: 0.5, shadow: false }],
    build: (m: Model, i: number) => {
      const z = [1.35, 0.86, 0.64, 0.58][i];
      m.at([sway(i + 3) * 0.1, [-0.12, 0.0, 0.06, 0.05][i], z], 0, () => skull(m, [0.3, 0.8, 1.15, 1.2][i], -0.2, true), -0.12, [0.4, -0.25, 0.12, -0.1][i]);
      m.at([0, -0.35, z + 0.2], 0, () => trunk(m, [0, -0.5, 0.5], [0, 0.2, 0]));
      for (const s of [-1, 1]) { m.rope([[s * 0.2, -0.5, z + 0.2], [s * 0.42, -0.3, z], [s * 0.3, [0, 0.1, 0.18, 0.16][i], z - 0.12]], 0.05, 0.03, FUR); m.at([s * 0.3, [0.04, 0.14, 0.22, 0.2][i], z - 0.14], 0, () => paw(m, [0, 0, 0], 1), 0.5); }
    },
  } as Entity['scare'];

  wake = 0; run: { side: Side; left: number; again: boolean } | null = null; private bumps = 0; private step = 0;

  begin(): void { this.wake = 0; this.run = null; this.bumps = 0; }
  private go(n: Night, side: Side, again: boolean): void {
    this.run = { side, left: n.hard ? 2.6 : mixed(4.2, 3.4, heatOf(FROM, n)), again }; this.wake = 1;
    n.cue('fear-scream', side === 'left' ? -0.85 : 0.85, 0.8, 1.7);
  }
  update(dt: number, n: Night): void {
    if (!awake(FROM, n)) return;
    const r = this.run;
    if (r) {
      r.left -= dt; this.step -= dt; const pan = r.side === 'left' ? -0.85 : 0.85;
      if (this.step <= 0) { this.step = 0.14; n.cue('footstep', pan, 0.5 + 0.5 * (1 - r.left / 4), 1.5); }
      if (r.left > 0) return;
      if (!n.doors[r.side].shut) { n.catch('sprinter'); return; }
      n.hit(r.side); n.cue('clang', pan, 1, 0.5); n.drain((n.hard ? 2.2 : 3) + this.bumps * (n.hard ? 0.5 : 1), 'sprinter'); this.bumps++;
      this.run = null; this.wake = 0;
      const other: Side = r.side === 'left' ? 'right' : 'left';
      if (n.hard && r.again) this.go(n, other, false);
      return;
    }
    const seen = n.monitor && n.cam === 3;
    if (seen) this.wake = Math.max(0, this.wake - dt / (n.hard ? 3.6 : 3));
    // While somebody else has the doors it holds its breath.
    else this.wake = Math.min(1, this.wake + dt / (n.hard ? 21 : mixed(38, 25, heatOf(FROM, n))));
    if (this.wake >= 1 && !n.holds.left && !n.holds.right) this.go(n, n.random() < 0.5 ? 'left' : 'right', n.random() < 0.4);
  }
  sightings(): Sighting[] {
    if (this.run) return [{ who: 'sprinter', at: { cam: HALL[this.run.side] }, pose: 'run', near: 1 }];
    return [{ who: 'sprinter', at: { cam: 3 }, pose: this.wake < 0.35 ? 'curled' : this.wake < 0.7 ? 'sitting' : 'wire', near: this.wake }];
  }
}
