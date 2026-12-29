import type { Night, Side, Sighting } from '../Night';
import { HALL, SIDES } from '../Night';
import type { Mat, Model, V3 } from '../Render';
import { awake, heatOf, mixed, sway, type Entity } from './Entity';

/**
 * The Twins: two china dolls with one shared hand, who are never in the same place and never apart.
 *
 * They come to both doorways at once, and only one of them is there. The real one throws a shadow and wears her bow on
 * your left; the other has no shadow, her bow is on your right, and there is nothing behind her eyes. Light a doorway (or
 * look at a hall camera) to tell. Shut the real one out and both are gone; shut the wrong one and she giggles, and the
 * real one hurries. On the hard night they change places at that giggle, and once more by themselves.
 */

const FROM = 2;
const CHINA: Mat = { c: 0xe6c2c4, c2: 0x3a2226, weave: 'china', scale: 8, spec: 0.7 }, BLUSH: Mat = { c: 0xc87080, c2: 0x6a3038, weave: 'china', scale: 9, spec: 0.5 }, BOW: Mat = { c: 0xa81838, c2: 0x5a0818, weave: 'cloth', scale: 12, spec: 0.2 }, DRESS: Mat = { c: 0x7c5464, c2: 0x3a2430, weave: 'cloth', scale: 9 }, LACE: Mat = { c: 0xc8b4a8, c2: 0x7a6a60, weave: 'cloth', scale: 16 };
const HAIR: Mat = { c: 0x2a1a1c, c2: 0x0e0708, weave: 'fur', scale: 8, spec: 0.3 }, HOLE: Mat = { c: 0x080405 }, SPARK: Mat = { c: 0xff3a30, glow: 1 }, GLINT: Mat = { c: 0xffffff, glow: 0.9 }, GLASS: Mat = { c: 0x2a3a4a, spec: 1 }, SEAM: Mat = { c: 0x1a0c0e }, SHADE: Mat = { c: 0x0a0809 }, TOOTH: Mat = { c: 0xd8cdb0, spec: 0.8 };

/** Facing −z. `side`: the bow, −1 on your left. `jaw` 0–1: a puppet's jaw, and it falls a long way. */
function head(m: Model, side: number, jaw: number, hollow: boolean, angry = 0): void {
  const r = 0.17;
  m.egg([0, 0, 0], [r, r * 1.04, r * 0.96], CHINA); m.egg([0, 0.035, 0.035], [r * 1.07, r * 1.08, r * 0.98], HAIR);
  for (let i = 0; i < 9; i++) { const a = (i / 8 - 0.5) * 1.9; m.egg([Math.sin(a) * r * 0.86, r * 0.76 - Math.abs(a) * 0.028, -Math.cos(a) * r * 0.72], [0.03, 0.036, 0.03], HAIR, a); }
  for (const s of [-1, 1]) {
    m.rope([[s * r * 0.95, 0.02, 0.02], [s * r * 1.16, -0.1, 0.0], [s * r * 1.02, -0.22, -0.01]], 0.042, 0.02, HAIR);
    m.egg([s * 0.062, 0.005, -r * 0.83], [0.044, 0.05, 0.03], HOLE);
    if (angry > 0.1) m.egg([s * 0.062, 0.005, -r * 0.94], 0.012 + angry * 0.006, SPARK);
    else if (!hollow) { m.egg([s * 0.062, 0.005, -r * 0.86], 0.034, GLASS); m.egg([s * 0.062 - 0.012, 0.022, -r * 1.05], 0.0065, GLINT); }
    m.egg([s * 0.1, -0.052, -r * 0.72], [0.03, 0.022, 0.018], BLUSH, -s * 0.6);
    m.limb([s * 0.036, 0.07 - angry * 0.018, -r * 0.93], [s * 0.095, 0.07 + angry * 0.012, -r * 0.8], 0.0055, 0.003, SEAM);
  }
  m.egg([0, -0.03, -r * 0.97], [0.012, 0.011, 0.012], CHINA);
  // The mouth: painted small, and cut from its corners to the chin.
  if (jaw < 0.1) { m.egg([0, -0.078, -r * 0.88], [0.026, 0.009, 0.012], BOW); for (const s of [-1, 1]) m.rope([[s * 0.036, -0.072, -r * 0.86], [s * 0.04, -0.12, -r * 0.72]], 0.0028, 0.0028, SEAM); }
  else {
    m.egg([0, -0.1 - jaw * 0.05, -r * 0.68], [0.056, 0.03 + jaw * 0.07, 0.06], HOLE);
    m.at([0, -0.1 - jaw * 0.13, -r * 0.1], 0, () => { m.egg([0, 0, -r * 0.62], [0.066, 0.03, 0.07], CHINA); for (let i = 0; i < 6; i++) { const a = (i / 5 - 0.5) * 1.7; m.cone([Math.sin(a) * 0.052, 0.022, -r * 0.64 - Math.cos(a) * 0.05], [Math.sin(a) * 0.05, 0.05 + Math.abs(sway(i)) * 0.02, -r * 0.64 - Math.cos(a) * 0.048], 0.009, 0.002, TOOTH); } }, -jaw * 0.35);
    for (let i = 0; i < 6; i++) { const a = (i / 5 - 0.5) * 1.5; m.cone([Math.sin(a) * 0.055, -0.066, -r * 0.44 - Math.cos(a) * 0.07], [Math.sin(a) * 0.05, -0.098 - Math.abs(sway(i + 8)) * 0.02, -r * 0.44 - Math.cos(a) * 0.07], 0.009, 0.002, TOOTH); }
  }
  const b: V3 = [side * 0.1, r * 1.02, -0.05]; m.egg(b, 0.024, BOW);
  for (const s of [-1, 1]) { m.egg([b[0] + s * 0.062, b[1] + 0.016, b[2]], [0.058, 0.038, 0.02], BOW, 0, 0, s * 0.35); m.rope([[b[0] + s * 0.012, b[1], b[2] - 0.01], [b[0] + s * 0.05, b[1] - 0.07, b[2] - 0.05]], 0.014, 0.008, BOW); }
}
function doll(m: Model, side: number, hollow: boolean, shadow: boolean): void {
  m.cone([0, 0.16, 0], [0, 0.62, 0], 0.27, 0.075, DRESS); m.cone([0, 0.13, 0], [0, 0.18, 0], 0.285, 0.268, LACE); m.cone([0, 0.4, 0], [0, 0.44, 0], 0.158, 0.148, BOW); m.egg([0, 0.62, 0], [0.105, 0.045, 0.095], LACE); m.cone([0, 0.62, 0], [0, 0.7, 0], 0.03, 0.032, CHINA);
  for (const s of [-1, 1]) {
    m.limb([s * 0.08, 0.18, 0], [s * 0.08, 0.05, 0], 0.03, 0.026, CHINA); m.egg([s * 0.08, 0.035, -0.03], [0.042, 0.035, 0.07], HAIR);
    // One hand held out, waiting for the other's.
    const out = s === side; m.egg([s * 0.12, 0.57, 0], [0.05, 0.05, 0.05], DRESS); const el: V3 = out ? [s * 0.24, 0.46, -0.04] : [s * 0.18, 0.42, 0.01], ha: V3 = out ? [s * 0.4, 0.5, -0.08] : [s * 0.17, 0.29, -0.07];
    m.limb([s * 0.12, 0.57, 0], el, 0.027, 0.022, CHINA); m.egg(el, 0.028, CHINA); m.limb(el, ha, 0.021, 0.018, CHINA); m.egg(ha, 0.034, CHINA);
  }
  m.at([0, 0.86, 0], 0, () => head(m, side, 0, hollow), 0, side * 0.16);
  if (shadow) for (const [z, w, l] of [[0.32, 0.27, 0.36], [0.72, 0.14, 0.22], [1.05, 0.2, 0.2]]) m.egg([side * z * 0.2, 0.006, z], [w, 0.004, l], SHADE);
}

export class Twins implements Entity {
  readonly id = 'twins'; readonly name = 'the Twins'; readonly from = FROM;
  readonly sign = 'A giggle, and one of them in each doorway. Only one is real: she has a shadow, and her bow on your left.';
  readonly stop = 'Light the doorways, find the real one, and shut her door only. The other one does not matter.';
  readonly poses = { real: (m: Model) => doll(m, -1, false, true), fake: (m: Model) => doll(m, 1, true, false) };
  readonly stands = [
    { cam: 4, pose: 'real', p: [-0.42, 0, 3.6], yaw: 0.1, scale: 1.25 }, { cam: 4, pose: 'fake', p: [0.46, 0, 3.6], yaw: -0.1, scale: 1.25 },
    { cam: 7, pose: 'real', p: [0, 0, 2.9], yaw: 0, scale: 1.25 }, { cam: 7, pose: 'fake', p: [0, 0, 2.9], yaw: 0, scale: 1.25 }, { cam: 8, pose: 'real', p: [0, 0, 2.9], yaw: 0, scale: 1.25 }, { cam: 8, pose: 'fake', p: [0, 0, 2.9], yaw: 0, scale: 1.25 },
  ] as Entity['stands'];
  readonly scare = {
    frames: 4, sound: 'fear-giggle', rate: 0.6, light: [{ at: [0.1, 0.9, -0.2], c: 0xffe0e8, power: 1.2, size: 0.04 }, { at: [0, -0.9, 0.1], c: 0xb01838, power: 0.55, shadow: false }],
    build: (m: Model, i: number) => {
      const z = [1.3, 0.85, 0.66, 0.6][i], jaw = [0, 0.35, 0.62, 0.78][i];
      for (const s of [-1, 1]) m.at([s * [0.5, 0.26, 0.165, 0.16][i], [0.12, 0.05, 0.03, 0.02][i] + s * 0.02, z], -s * [0.7, 0.4, 0.2, 0.18][i], () => { head(m, s, jaw, false, 0.4 + i * 0.25); m.cone([0, -0.3, 0.06], [0, -0.13, 0.03], 0.03, 0.032, CHINA); m.cone([0, -0.8, 0.1], [0, -0.28, 0.06], 0.3, 0.1, DRESS); }, 0, s * [0.5, -0.2, 0.25, 0.2][i]);
    },
  } as Entity['scare'];

  /** Which door she is really at, while they are here. */
  real: Side | null = null; private rest = 0; private fuse = 0; private long = 1; private fooled = false; private swapped = false; private hall = 0; private go: Side = 'left';
  begin(n: Night): void { this.real = null; this.hall = 0; this.rest = n.hard ? 16 : 5; }
  private leave(n: Night): void { for (const s of SIDES) if (n.holds[s] === 'twins') n.holds[s] = null; this.real = null; this.rest = n.hard ? n.between(17, 24) : mixed(36, 22, heatOf(FROM, n)) * n.between(0.85, 1.15); n.cue('fear-giggle', 0, 0.35, 1.5); }
  private swap(n: Night): void { this.real = this.real === 'left' ? 'right' : 'left'; n.cue('fear-giggle', this.real === 'left' ? -0.7 : 0.7, 0.55, 1.15); }
  update(dt: number, n: Night): void {
    if (!awake(FROM, n)) return;
    if (!this.real) {
      if (this.hall > 0) {
        this.hall -= dt; if (this.hall > 0) return;
        this.real = this.go; this.long = this.fuse = n.hard ? 6.5 : mixed(13, 10, heatOf(FROM, n)); this.fooled = this.swapped = false; n.cue('fear-giggle', 0, 0.8, 1); return;
      }
      this.rest -= dt; if (this.rest > 0) return;
      if (n.holds.left || n.holds.right || n.entities.some((e) => (e as { run?: unknown }).run)) { this.rest = 0.8; return; }
      for (const s of SIDES) n.holds[s] = 'twins';
      this.go = n.random() < 0.5 ? 'left' : 'right'; this.hall = n.hard ? 2.5 : 4; return;
    }
    this.fuse -= dt;
    const wrong: Side = this.real === 'left' ? 'right' : 'left';
    if (n.shutFor(this.real) > 0.7) { this.leave(n); return; }
    if (n.doors[wrong].shut && !n.doors[this.real].shut) { if (!this.fooled) { this.fooled = true; this.fuse = Math.min(this.fuse, this.long * 0.45); n.cue('fear-giggle', wrong === 'left' ? -0.8 : 0.8, 0.9, 0.8); if (n.hard) this.swap(n); } } else this.fooled = false;
    if (n.hard && !this.swapped && this.fuse < this.long * 0.62) { this.swapped = true; if (n.random() < 0.5) this.swap(n); }
    if (this.fuse <= 0) n.catch('twins');
  }
  sightings(n: Night): Sighting[] {
    if (!this.real && this.hall <= 0) return awake(FROM, n) || n.hour < FROM ? [{ who: 'twins', at: { cam: 4 }, pose: 'real', near: 0 }, { who: 'twins', at: { cam: 4 }, pose: 'fake', near: 0, fake: true }] : [];
    const real = this.real ?? this.go, near = this.real ? 1 - this.fuse / this.long : 0;
    return SIDES.flatMap((s): Sighting[] => { const o = { who: 'twins' as const, pose: s === real ? 'real' : 'fake', near, fake: s !== real }; return this.real ? [{ ...o, at: { door: s } }, { ...o, at: { cam: HALL[s] } }] : [{ ...o, at: { cam: HALL[s] } }]; });
  }
}
