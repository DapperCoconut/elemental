import type { Night, Sighting } from '../Night';
import type { Mat, Model, V3 } from '../Render';
import { awake, heatOf, mixed, sway, type Entity } from './Entity';

/**
 * Lights-Out: a dusty moth the size of a child, with eyes on its wings that are better than the ones on its face.
 *
 * It hangs in the lamp store and wants light. Every second of monitor and door light draws it (the desk lamp a little),
 * and when it has had enough it comes in, over the desk, and the room starts to flicker. It stays for as long as there is
 * a light on, and not much longer than that before it puts them all out. Everything off, lamp and monitor and door
 * lights, and sit in the dark until the wings have gone. On the hard night it stays longer in the dark, and is drawn faster.
 */

const FROM = 3;
const DOWN: Mat = { c: 0xa89a7c, c2: 0x5a4c36, weave: 'fur', scale: 7 }, WING: Mat = { c: 0x7c6c50, c2: 0x3a2e20, weave: 'dust', scale: 9 }, VEIN: Mat = { c: 0x4a3c2a, weave: 'fur', scale: 8 }, SPOT: Mat = { c: 0x17110b }, RING: Mat = { c: 0xb08a4a, weave: 'dust', scale: 20 }, WET: Mat = { c: 0x140c06, spec: 1 };
const AMBER: Mat = { c: 0xffa83a, glow: 1 }, DIM: Mat = { c: 0xd08030, glow: 0.75 }, BONE: Mat = { c: 0xc4b48c, c2: 0x6a5836, weave: 'dust', scale: 22, spec: 0.5 }, HOLE: Mat = { c: 0x090504 };

/** One wing, its root at the origin, spread towards `s`. `up` lifts it. */
function wing(m: Model, s: number, up: number, ragged: number): void {
  m.at([0, 0, 0], 0, () => {
    for (const [cx, cy, rx, ry, tilt] of [[0.4, 0.2, 0.4, 0.27, 0.4], [0.62, 0.34, 0.27, 0.2, 0.5], [0.3, -0.18, 0.28, 0.24, -0.5], [0.42, -0.34, 0.15, 0.2, -0.3]] as const) m.egg([s * cx, cy, 0.02], [rx, ry, 0.012], WING, 0, 0, s * tilt);
    for (let i = 0; i < 7; i++) { const a = -0.95 + i * 0.32, l = i < 3 ? 0.5 : 0.82 - Math.abs(i - 4.6) * 0.08; m.rope([[0, 0, 0], [s * Math.cos(a) * l * 0.5, Math.sin(a) * l * 0.42 + 0.04, -0.008], [s * Math.cos(a) * l, Math.sin(a) * l * 0.74, 0]], 0.013, 0.004, VEIN); }
    // The eyes on it look forward.
    for (const [x, y, r] of [[0.52, 0.22, 0.13], [0.31, -0.2, 0.085]]) { m.egg([s * x, y, 0.004], [r, r, 0.012], RING); m.egg([s * x, y, -0.006], [r * 0.76, r * 0.76, 0.012], SPOT); m.egg([s * x, y, -0.014], [r * 0.4, r * 0.4, 0.012], DIM); m.egg([s * x, y, -0.024], [r * 0.12, r * 0.32, 0.01], SPOT); }
    for (let i = 0; i < 6 * ragged; i++) { const a = -0.8 + i * 0.36, l = 0.72 + sway(i) * 0.12; m.egg([s * Math.cos(a) * l, Math.sin(a) * l * 0.76, 0.012], [0.03 + Math.abs(sway(i + 3)) * 0.05, 0.02, 0.02], HOLE, 0, 0, a); }
  }, 0, s * up);
}
/** Facing −z. `open`: its face comes apart. */
function head(m: Model, open: number): void {
  m.egg([0, 0, 0], [0.13, 0.125, 0.12], DOWN);
  for (const s of [-1, 1]) {
    m.egg([s * 0.078, 0.02, -0.072], [0.055, 0.062, 0.05], WET);
    for (let i = 0; i < 7; i++) { const a = i * 0.9, r = i ? 0.03 : 0; m.egg([s * (0.084 + Math.cos(a) * r * 0.8), 0.022 + Math.sin(a) * r, -0.117 + r * 0.25], i ? 0.0085 : 0.014, AMBER); }
    const tip: V3 = [s * 0.3, 0.34, -0.06], mid: V3 = [s * 0.13, 0.25, -0.05], root: V3 = [s * 0.045, 0.11, -0.05]; m.rope([root, mid, tip], 0.009, 0.004, VEIN);
    for (let i = 1; i < 12; i++) { const k = i / 12, p: V3 = k < 0.5 ? [mixed(root[0], mid[0], k * 2), mixed(root[1], mid[1], k * 2), -0.05] : [mixed(mid[0], tip[0], k * 2 - 1), mixed(mid[1], tip[1], k * 2 - 1), -0.055], l = 0.075 * Math.sin(k * 2.7) + 0.012; m.limb(p, [p[0] + s * l, p[1] - l * 0.35, p[2]], 0.004, 0.0015, DOWN); m.limb(p, [p[0] - s * l * 0.5, p[1] + l * 0.8, p[2]], 0.004, 0.0015, DOWN); }
  }
  if (open < 0.1) { m.rope([[0, -0.05, -0.1], [0, -0.13, -0.15], [0.02, -0.11, -0.19], [0.015, -0.07, -0.165]], 0.012, 0.006, VEIN); return; }
  // Four jaws like fingers, round a hole.
  m.egg([0, -0.055, -0.07], [0.045 + open * 0.045, 0.045 + open * 0.05, 0.06], HOLE);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + 0.5, r = 0.045 + open * 0.055; m.rope([[Math.cos(a) * 0.05, -0.055 + Math.sin(a) * 0.05, -0.07], [Math.cos(a) * r * 1.35, -0.055 + Math.sin(a) * r * 1.35, -0.14], [Math.cos(a) * r * 0.6, -0.055 + Math.sin(a) * r * 0.6, -0.14 - 0.07 * open]], 0.016, 0.003, BONE); }
}
function body(m: Model, up: number, open: number): void {
  m.egg([0, 0, 0], [0.17, 0.19, 0.16], DOWN); m.egg([0, 0.14, -0.05], [0.15, 0.08, 0.13], DOWN); m.egg([0, -0.24, 0.05], [0.12, 0.2, 0.11], DOWN);
  for (let i = 0; i < 4; i++) m.egg([0, -0.14 - i * 0.075, -0.03 + i * 0.012], [0.118 - i * 0.012, 0.014, 0.1], VEIN);
  for (const s of [-1, 1]) { m.at([s * 0.1, 0.07, 0.07], s * 0.2, () => wing(m, s, up, 1)); for (let i = 0; i < 3; i++) { const y = 0.04 - i * 0.08; m.rope([[s * 0.12, y, -0.07], [s * (0.24 + i * 0.02), y - 0.06, -0.2], [s * (0.16 + i * 0.03), y - 0.22, -0.24]], 0.014, 0.006, VEIN); } }
  m.at([0, 0.24, -0.1], 0, () => head(m, open));
}

export class LightsOut implements Entity {
  readonly id = 'lightsout'; readonly name = 'Lights-Out'; readonly from = FROM;
  readonly sign = 'The room flickers and a great moth beats over the desk. Light draws it: the monitor most of all.';
  readonly stop = 'Put out every light, L for the lamp and the monitor down, and sit in the dark until it goes.';
  readonly poses = {
    hang: (m: Model) => m.at([0, 1.9, 0], 0, () => body(m, -1.05, 0), 0, 0), open: (m: Model) => m.at([0, 1.5, 0], 0, () => body(m, 0.1, 0)),
    beat0: (m: Model) => body(m, 0.55, 0.3), beat1: (m: Model) => body(m, 0.05, 0.3), beat2: (m: Model) => body(m, -0.45, 0.3),
  };
  readonly stands = [{ cam: 5, pose: 'hang', p: [-0.35, 0.25, 3.4], yaw: 0.3 }, { cam: 5, pose: 'open', p: [0, 0.1, 2.7], yaw: 0 }] as Entity['stands'];
  readonly scare = {
    frames: 4, sound: 'screech', rate: 0.55, light: [{ at: [0, 0.8, -0.2], c: 0xffe0a8, power: 1.0, size: 0.05 }, { at: [0, -0.7, 0], c: 0xff9030, power: 0.35, shadow: false }],
    build: (m: Model, i: number) => { const z = [1.4, 0.95, 0.68, 0.6][i]; m.at([0, [-0.05, -0.12, -0.15, -0.145][i], z], 0, () => body(m, [0.7, 0.1, -0.15, 0.2][i], [0.2, 0.7, 1.2, 1.4][i]), 0, sway(i) * 0.12); },
  } as Entity['scare'];

  /** 0–1: how much light it has smelt. */
  lure = 0; inside = false; private rage = 0; private long = 1; private sulk = 0; private beat = 0;
  begin(): void { this.lure = 0; this.inside = false; }
  update(dt: number, n: Night): void {
    if (!awake(FROM, n)) return;
    const k = heatOf(FROM, n);
    if (!this.inside) {
      const lit = (n.monitor ? 1 : 0) + (n.doors.left.light || n.doors.right.light ? 0.8 : 0) + (n.lamp ? 0.3 : 0);
      this.lure = Math.max(0, Math.min(1, this.lure + (lit ? (lit * dt) / (n.hard ? 17 : mixed(26, 20, k)) : -dt / 22)));
      if (this.lure >= 1) { this.inside = true; this.long = this.rage = n.hard ? 5 : mixed(11, 9, k); this.sulk = 0; n.cue('fear-breath', 0, 0.9, 1.4); }
      return;
    }
    this.beat -= dt; if (this.beat <= 0) { this.beat = 0.32; n.cue('whoosh', Math.sin(n.t * 1.7) * 0.5, 0.3, 0.6); }
    if (n.dark) { this.sulk += dt; if (this.sulk > (n.hard ? 3.6 : 3)) { this.inside = false; this.lure = 0; n.cue('whoosh', 0.6, 0.6, 0.4); } return; }
    this.sulk = Math.max(0, this.sulk - dt * 2); this.rage -= dt;
    if (this.rage <= 0) n.catch('lightsout');
  }
  sightings(n: Night): Sighting[] { return this.inside ? [{ who: 'lightsout', at: 'office', pose: 'beat', near: 1 - this.rage / this.long }] : n.hard || n.hour >= FROM - 1 ? [{ who: 'lightsout', at: { cam: 5 }, pose: this.lure > 0.6 ? 'open' : 'hang', near: this.lure }] : []; }
}
