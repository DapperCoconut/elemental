import type { CamId, Side } from './Night';
import { Model, drum, lens, type Light, type Mat, type V3, type View } from './Render';

/** The old playhouse the night is spent in: the office you sit in, and the eight rooms its cameras watch. */

const PLASTER: Mat = { c: 0x6a6472, c2: 0x342e38, weave: 'plaster', scale: 5 }, PAPER: Mat = { c: 0x5a4650, c2: 0x3a2a36, weave: 'paper', scale: 9 }, BOARDS: Mat = { c: 0x5c4434, c2: 0x140e0a, weave: 'boards', scale: 5, spec: 0.12 }, WOOD: Mat = { c: 0x5e4030, c2: 0x20140e, weave: 'wood', scale: 5, spec: 0.18 }, DARKWOOD: Mat = { c: 0x38261e, weave: 'wood', scale: 6, spec: 0.2 };
const STEEL: Mat = { c: 0x747a84, c2: 0x6a3c24, weave: 'metal', scale: 5, spec: 0.5 }, IRON: Mat = { c: 0x3c4048, c2: 0x4a2c1c, weave: 'metal', scale: 7, spec: 0.4 }, TILE: Mat = { c: 0x847e88, c2: 0x2c2630, weave: 'tiles', scale: 2.6, spec: 0.3 }, CHECK: Mat = { c: 0x8a8088, c2: 0x2a2028, weave: 'tiles', scale: 2, spec: 0.35 }, BLACK: Mat = { c: 0x0a0a0c }, CLOTH: Mat = { c: 0x6e1a28, c2: 0x36080e, weave: 'cloth', scale: 5 };
const SHEET: Mat = { c: 0xb8aea0, c2: 0x6a6058, weave: 'cloth', scale: 7 }, LEAF: Mat = { c: 0xd8cca8, c2: 0x8a7a58, weave: 'dust', scale: 9 }, GRATE: Mat = { c: 0x5a5e66, c2: 0x08080a, weave: 'grate', scale: 20, spec: 0.3 }, HAZARD: Mat = { c: 0xc89a18, c2: 0x14120e, weave: 'dust', scale: 6 }, PLASTIC: Mat = { c: 0x8a8272, c2: 0x4a4436, weave: 'dust', scale: 6, spec: 0.35 }, GLASS: Mat = { c: 0x101820, spec: 1 }, BRASS: Mat = { c: 0x9a7430, c2: 0x4a3414, weave: 'metal', scale: 10, spec: 0.8 }, STRAW: Mat = { c: 0xa08848, c2: 0x5a4820, weave: 'fur', scale: 6 };
const SHADE: Mat = { ...IRON, thin: true };
const BULB: Mat = { c: 0xfff0c8, glow: 1 };
const dye = (c: number, c2 = 0x18141a): Mat => ({ c, c2, weave: 'dust', scale: 8 });

/** Four walls (no near one), floor and ceiling. */
function shell(m: Model, w: number, h: number, d: number, wall: Mat, floor: Mat, roof: Mat = PLASTER, near = -1): void {
  m.quad([-w / 2, 0, near], [w, 0, 0], [0, 0, d - near], floor); m.quad([-w / 2, h, near], [w, 0, 0], [0, 0, d - near], roof);
  m.quad([-w / 2, 0, near], [0, 0, d - near], [0, h, 0], wall); m.quad([w / 2, 0, near], [0, 0, d - near], [0, h, 0], wall); m.quad([-w / 2, 0, d], [w, 0, 0], [0, h, 0], wall);
  for (const s of [-1, 1]) m.box([s * (w / 2 - 0.02) - 0.02, 0, near], [0.04, 0.14, d - near], DARKWOOD); m.box([-w / 2, 0, d - 0.04], [w, 0.14, 0.04], DARKWOOD);
}
function chair(m: Model, p: V3, yaw: number, mat = WOOD, roll = 0): void { m.at(p, yaw, () => { for (const x of [-0.19, 0.16]) { m.box([x, 0, -0.19], [0.035, 0.45, 0.035], mat); m.box([x, 0, 0.17], [0.035, 0.95, 0.035], mat); } m.box([-0.21, 0.44, -0.21], [0.42, 0.04, 0.42], mat); for (const y of [0.62, 0.78, 0.9]) m.box([-0.19, y, 0.175], [0.38, 0.06, 0.02], mat); }, 0, roll); }
function table(m: Model, p: V3, w: number, d: number, h: number, mat = WOOD): void { m.at(p, 0, () => { m.box([-w / 2, h - 0.05, -d / 2], [w, 0.05, d], mat); for (const x of [-1, 1]) for (const z of [-1, 1]) m.box([x * (w / 2 - 0.06) - 0.03, 0, z * (d / 2 - 0.06) - 0.03], [0.06, h - 0.05, 0.06], mat); }); }
function lamp(m: Model, p: V3, drop: number, lit = true): void { m.cone([p[0], p[1], p[2]], [p[0], p[1] - drop, p[2]], 0.008, 0.008, BLACK); m.cone([p[0], p[1] - drop, p[2]], [p[0], p[1] - drop - 0.16, p[2]], 0.05, 0.2, SHADE); if (lit) m.egg([p[0], p[1] - drop - 0.17, p[2]], 0.055, BULB); }
/** Hanging cloth from (x0) to (x1), gathered in folds. */
function drape(m: Model, x0: number, x1: number, z: number, top: number, bottom: number, mat = CLOTH, folds = 9): void { const w = (x1 - x0) / folds; for (let i = 0; i < folds; i++) m.cone([x0 + (i + 0.5) * w, top, z], [x0 + (i + 0.5) * w + Math.sin(i * 2.3) * 0.02, bottom, z + Math.sin(i * 1.7) * 0.04], Math.abs(w) * 0.52, Math.abs(w) * 0.66, mat); }

// ── The office ───────────────────────────────────────────────────────────

export const EYE: V3 = [0, 1.28, 0];
const W = 2.35, D = 3.1, H = 2.7, DZ: [number, number] = [0.5, 1.62], DH = 2.12;
/** Out to 111° either side, and up and down as far as the screen's middle column can see. */
export const officeView = (perRad: number): View => drum(EYE, 1.94, 0.6, perRad);
export const GRATES: readonly V3[] = [[-1.45, 2.05, D - 0.03], [0, 2.05, D - 0.03], [1.45, 2.05, D - 0.03]];
/** Where things stand, or hover, for the office to see. */
export const doorSpot = (side: Side): { p: V3; yaw: number } => { const s = side === 'left' ? -1 : 1; return { p: [s * (W + 0.95), 0, 1.02], yaw: s < 0 ? -1.2 : 1.2 }; };
/** Things on the office's walls and desk that answer a click: their middle, and half their size in metres. */
export const HANDLES: Record<'doorL' | 'doorR' | 'lightL' | 'lightR' | 'heat0' | 'heat1' | 'heat2' | 'lamp', { at: V3; r: number }> = {
  doorL: { at: [-W + 0.03, 1.42, 1.9], r: 0.13 }, lightL: { at: [-W + 0.03, 1.12, 1.9], r: 0.13 }, doorR: { at: [W - 0.03, 1.42, 1.9], r: 0.13 }, lightR: { at: [W - 0.03, 1.12, 1.9], r: 0.13 },
  heat0: { at: [-0.16, 0.93, 1.14], r: 0.07 }, heat1: { at: [0, 0.93, 1.14], r: 0.07 }, heat2: { at: [0.16, 0.93, 1.14], r: 0.07 }, lamp: { at: [0.82, 1.0, 1.3], r: 0.17 },
};
export const LAMP_AT: V3 = [0.72, 1.2, 1.24];

export function office(): Model {
  const m = new Model(), near = -1.9;
  m.quad([-W, 0, near], [W * 2, 0, 0], [0, 0, D - near], CHECK); m.quad([-W, H, near], [W * 2, 0, 0], [0, 0, D - near], PLASTER); m.quad([-W, 0, D], [W * 2, 0, 0], [0, 1.0, 0], WOOD); m.quad([-W, 1.0, D], [W * 2, 0, 0], [0, H - 1, 0], PAPER); m.box([-W, 0.98, D - 0.04], [W * 2, 0.06, 0.04], DARKWOOD);
  for (const s of [-1, 1]) {
    const x = s * W;
    m.quad([x, 0, near], [0, 0, DZ[0] - near], [0, H, 0], PLASTER); m.quad([x, 0, DZ[1]], [0, 0, D - DZ[1]], [0, H, 0], PLASTER); m.quad([x, DH, DZ[0]], [0, 0, DZ[1] - DZ[0]], [0, H - DH, 0], PLASTER);
    // The door's iron frame, and the corridor it opens on, straight away from you.
    const f = (z: number, y: number, dz: number, dy: number): void => m.box([s > 0 ? x - 0.05 : x - 0.2, y, z], [0.25, dy, dz], IRON); f(DZ[0] - 0.09, 0, 0.09, DH + 0.09); f(DZ[1], 0, 0.09, DH + 0.09); f(DZ[0], DH, DZ[1] - DZ[0], 0.1);
    for (let i = 0; i < 8; i++) m.quad([s > 0 ? x - 0.052 : x + 0.052, DH + 0.012, DZ[0] + 0.02 + i * 0.14], [0, 0, 0.07], [0, 0.07, 0.03], HAZARD);
    const a = DZ[0] - 0.3, b = DZ[1] + 0.35, l = 6.5, x1 = x + s * 0.2;
    m.quad([x1, 0, a], [s * l, 0, 0], [0, 0, b - a], BOARDS); m.quad([x1, 2.5, a], [s * l, 0, 0], [0, 0, b - a], PLASTER); m.quad([x1, 0, a], [s * l, 0, 0], [0, 2.5, 0], PAPER); m.quad([x1, 0, b], [s * l, 0, 0], [0, 2.5, 0], PAPER); m.quad([x1 + s * l, 0, a], [0, 0, b - a], [0, 2.5, 0], BLACK);
    for (let i = 1; i < 4; i++) { m.box([x1 + s * i * 1.6 - 0.05, 0, a], [0.1, 2.5, 0.07], DARKWOOD); m.box([x1 + s * i * 1.6 - 0.05, 0, b - 0.07], [0.1, 2.5, 0.07], DARKWOOD); m.box([x1 + s * i * 1.6 - 0.05, 2.42, a], [0.1, 0.08, b - a], DARKWOOD); }
    // The switch plate beside the door, on the side nearest the desk.
    m.box([s > 0 ? x - 0.03 : x, 0.95, 1.77], [0.03, 0.64, 0.26], IRON);
    m.box([s > 0 ? x - 0.05 : x + 0.0, 1.33, 1.81], [0.05, 0.18, 0.18], dye(0x7a2018)); m.box([s > 0 ? x - 0.05 : x + 0.0, 1.03, 1.81], [0.05, 0.18, 0.18], dye(0x8a8468));
    m.cone([x - s * 0.02, 2.36, 1.06], [x - s * 0.1, 2.36, 1.06], 0.07, 0.055, dye(0x5a0c08)); // the runner's lamp
    m.rope([[x - s * 0.02, 1.6, 1.9], [x - s * 0.02, 2.3, 1.92], [x - s * 0.02, 2.36, 1.12]], 0.012, 0.012, BLACK);
  }
  // Grates over the desk, and the duct behind them.
  for (const [x, y] of GRATES) { m.box([x - 0.36, y - 0.25, D - 0.06], [0.72, 0.5, 0.06], IRON); m.quad([x - 0.3, y - 0.19, D - 0.065], [0.6, 0, 0], [0, 0.38, 0], GRATE); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) m.egg([x + a * 0.33, y + b * 0.22, D - 0.065], 0.014, STEEL); }
  m.rope([[-W, 2.5, D - 0.12], [W, 2.5, D - 0.12]], 0.07, 0.07, STEEL); m.rope([[-0.8, H, D - 0.14], [-0.8, 0, D - 0.14]], 0.035, 0.035, IRON);
  // Drawings by whoever sat here before, a clock, a coat.
  for (const [x, y, w, h, r] of [[-2.0, 1.3, 0.26, 0.34, 0.06], [-1.62, 1.24, 0.24, 0.3, -0.09], [-1.2, 1.32, 0.25, 0.33, 0.03], [1.15, 1.28, 0.25, 0.33, -0.05], [1.55, 1.24, 0.26, 0.32, 0.08]]) m.at([x, y, D - 0.05], 0, () => m.quad([0, 0, 0], [w, 0, 0], [0, h, 0], LEAF), 0, r);
  m.at([0, 1.5, D - 0.05], 0, () => { m.cone([0, 0, 0], [0, 0, -0.03], 0.17, 0.17, DARKWOOD); m.cone([0, 0, -0.02], [0, 0, -0.034], 0.145, 0.145, LEAF); m.limb([0, 0, -0.04], [0, 0.1, -0.04], 0.006, 0.004, BLACK); m.limb([0, 0, -0.04], [0.045, 0.045, -0.04], 0.008, 0.005, BLACK); });
  m.egg([2.12, 1.25, 2.75], [0.16, 0.5, 0.2], dye(0x2c3a34)); m.cone([2.12, 0, 2.8], [2.12, 1.75, 2.8], 0.025, 0.02, DARKWOOD);
  // The desk: heaters on a panel in the middle, a dead terminal, the lamp, a fan, papers.
  m.box([-1.18, 0.78, 0.98], [2.36, 0.05, 0.72], WOOD); m.box([-1.14, 0, 1.0], [0.5, 0.78, 0.66], DARKWOOD); m.box([0.64, 0, 1.0], [0.5, 0.78, 0.66], DARKWOOD); m.quad([-0.7, 0.2, 1.64], [1.4, 0, 0], [0, 0.6, 0], DARKWOOD);
  m.at([0, 0.83, 1.1], 0, () => { m.box([-0.27, 0, -0.03], [0.54, 0.05, 0.2], IRON); for (let i = -1; i <= 1; i++) { m.cone([i * 0.16, 0.05, 0.05], [i * 0.16, 0.085, 0.045], 0.048, 0.043, dye(0x8a3418)); } }, 0.18);
  m.box([-0.72, 0.83, 1.28], [0.52, 0.08, 0.36], PLASTIC); m.box([-0.7, 0.91, 1.24], [0.48, 0.4, 0.38], PLASTIC); m.quad([-0.66, 0.95, 1.236], [0.4, 0, 0], [0, 0.31, 0], GLASS); m.box([-0.74, 0.83, 1.02], [0.44, 0.025, 0.16], PLASTIC);
  for (let i = 0; i < 24; i++) m.box([-0.72 + (i % 8) * 0.05, 0.855, 1.03 + Math.floor(i / 8) * 0.047], [0.04, 0.012, 0.037], dye(0x9a9280));
  m.cone([0.82, 0.83, 1.38], [0.82, 0.85, 1.38], 0.11, 0.1, BRASS); m.rope([[0.82, 0.85, 1.38], [0.9, 1.05, 1.42], [0.8, 1.27, 1.34]], 0.014, 0.012, BRASS); m.cone([0.8, 1.29, 1.33], [0.69, 1.16, 1.21], 0.05, 0.13, { ...dye(0x24483a, 0x10241c), thin: true }); m.egg(LAMP_AT, 0.045, BULB);
  m.cone([1.0, 0.83, 1.15], [1.0, 0.93, 1.15], 0.043, 0.047, dye(0xa09888)); m.box([0.32, 0.83, 1.2], [0.24, 0.02, 0.32], LEAF); m.box([0.36, 0.85, 1.24], [0.22, 0.012, 0.3], dye(0xb8a888)); m.rope([[0.4, 0.87, 1.16], [0.52, 0.87, 1.28]], 0.007, 0.004, dye(0xb08020));
  m.at([-1.0, 0.83, 1.36], 0.4, () => { m.cone([0, 0, 0], [0, 0.03, 0], 0.1, 0.09, IRON); m.cone([0, 0.03, 0], [0, 0.2, 0], 0.015, 0.015, IRON); for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283, b = a + 0.52; m.limb([Math.cos(a) * 0.15, 0.3 + Math.sin(a) * 0.15, -0.06], [Math.cos(b) * 0.15, 0.3 + Math.sin(b) * 0.15, -0.06], 0.006, 0.006, STEEL); m.limb([0, 0.3, -0.07], [Math.cos(a) * 0.15, 0.3 + Math.sin(a) * 0.15, -0.06], 0.003, 0.003, STEEL); } for (let i = 0; i < 3; i++) { const a = i * 2.09 + 0.4; m.egg([Math.cos(a) * 0.075, 0.3 + Math.sin(a) * 0.075, -0.03], [0.065, 0.035, 0.008], STEEL, 0.3, 0, a); } });
  // The ends of the room, at the corners of your eyes.
  m.box([-W + 0.02, 0, -1.2], [0.5, 1.5, 0.9], IRON); for (let i = 0; i < 3; i++) { m.quad([-W + 0.525, 0.1 + i * 0.47, -1.14], [0, 0, 0.78], [0, 0.4, 0], STEEL); m.box([-W + 0.52, 0.28 + i * 0.47, -0.85], [0.03, 0.03, 0.2], BRASS); }
  m.box([W - 0.42, 0, -1.3], [0.4, 0.9, 1.1], DARKWOOD); m.egg([W - 0.25, 1.05, -0.5], [0.14, 0.17, 0.14], SHEET); m.box([W - 0.36, 0.9, -1.1], [0.26, 0.3, 0.32], dye(0x5a4a3a));
  return m;
}
/** One light, one picture. */
export const OFFICE_LIGHTS: Record<'lamp' | 'left' | 'right' | 'night', { lights: Light[]; ambient: number }> = {
  lamp: { lights: [{ at: LAMP_AT, c: 0xffcf90, power: 1.35, size: 0.05 }, { at: [0.55, 1.75, 1.0], c: 0xffc890, power: 0.55, shadow: false }], ambient: 0.05 },
  left: { lights: [{ at: [-W - 0.5, 2.3, 1.05], c: 0xd8f0ff, power: 1.7, size: 0.05 }, { at: [-W - 3.2, 2.3, 1.05], c: 0xd8f0ff, power: 0.7, shadow: false }], ambient: 0 },
  right: { lights: [{ at: [W + 0.5, 2.3, 1.05], c: 0xd8f0ff, power: 1.7, size: 0.05 }, { at: [W + 3.2, 2.3, 1.05], c: 0xd8f0ff, power: 0.7, shadow: false }], ambient: 0 },
  night: { lights: [{ at: [0, 2.5, -1.4], c: 0x7088d8, power: 0.42, shadow: false }, { at: [0, 1.9, 2.2], c: 0x4858a0, power: 0.12, shadow: false }], ambient: 0.055 },
};
/** The door when it is down: a slab on its own, to be slid over the opening. */
export function slab(side: Side): Model {
  const m = new Model(), s = side === 'left' ? -1 : 1, x = s * (W + 0.03), w = DZ[1] - DZ[0], q = (z: number, y: number, dz: number, dy: number, out: number, mat: Mat): void => m.box([s > 0 ? x - out : x, y, DZ[0] + z], [out, dy, dz], mat);
  q(0, 0, w, DH, 0.02, STEEL); for (const y of [0.04, 0.72, 1.98]) q(0.04, y, w - 0.08, 0.1, 0.055, IRON); for (const z of [0.04, w - 0.14]) q(z, 0.04, 0.1, DH - 0.08, 0.05, IRON); m.rope([[x - s * 0.05, 0.16, DZ[0] + 0.12], [x - s * 0.05, 0.7, DZ[1] - 0.12]], 0.025, 0.025, IRON);
  q(0.28, 1.4, w - 0.56, 0.26, 0.05, IRON); q(0.33, 1.45, w - 0.66, 0.16, 0.055, BLACK); for (let i = 0; i < 9; i++) q(0.02 + i * 0.125, 0.0, 0.062, 0.05, 0.03, HAZARD);
  for (let i = 0; i < 7; i++) for (const y of [0.09, 0.77, 2.03]) m.egg([x - s * 0.058, y, DZ[0] + 0.12 + i * 0.15], 0.014, STEEL);
  return m;
}
/** The slit in a shut door. */
export const slitAt = (side: Side): V3 => [side === 'left' ? -W : W, 1.53, (DZ[0] + DZ[1]) / 2];
export const doorBox = (side: Side): { a: V3; b: V3 } => { const x = (side === 'left' ? -1 : 1) * W; return { a: [x, DH, DZ[0]], b: [x, 0, DZ[1]] }; };
export const alarmAt = (side: Side): V3 => [(side === 'left' ? -1 : 1) * (W - 0.1), 2.36, 1.06];

// ── What the cameras watch ───────────────────────────────────────────────

export interface Room { id: CamId; name: string; /** On the map: middle and size, in map units. */ map: [number, number, number, number]; eye: V3; yaw: number; pitch: number; fov: number; lights: Light[]; build(m: Model): void }
export const roomView = (r: Room, w: number, h: number): View => lens(w, h, r.eye, r.yaw, r.pitch, r.fov);

/** A corridor away from the camera, its far end the office door. */
function hall(m: Model, s: number): void {
  shell(m, 2.2, 2.6, 8.2, PAPER, BOARDS); m.quad([-0.35, 0.004, -1], [0.7, 0, 0], [0, 0, 9], dye(0x5a1c26));
  for (let i = 0; i < 4; i++) { const z = 1.7 + i * 1.8; m.box([s * 1.08 - 0.03, 0, z], [0.06, 2.05, 0.85], DARKWOOD); m.egg([s * 1.02, 1.0, z + 0.12], 0.035, BRASS); m.box([-s * 1.08 - 0.02, 1.3, z + 0.1], [0.04, 0.5, 0.4], BRASS); m.quad([-s * 1.055, 1.34, z + 0.14], [0, 0, 0.32], [0, 0.42, 0], dye([0x2a2030, 0x3a2a20, 0x20302a, 0x30202a][i])); }
  m.box([-0.6, 0, 8.05], [1.2, 2.1, 0.1], IRON); m.box([-0.5, 0, 8.0], [1.0, 2.0, 0.08], BLACK); lamp(m, [0, 2.6, 4.6], 0.35); if (s < 0) chair(m, [0.75, 0, 2.6], 1.9, WOOD); else { m.box([-1.05, 0, 2.3], [0.4, 0.75, 0.9], DARKWOOD); m.egg([-0.85, 0.92, 2.7], [0.1, 0.18, 0.1], dye(0x4a5a6a)); }
}
export const ROOMS: readonly Room[] = [
  { id: 1, name: 'STAGE', map: [50, 12, 34, 16], eye: [-0.9, 2.3, 0], yaw: 0.14, pitch: -0.1, fov: 1.16, lights: [{ at: [0.6, 2.7, 3.4], c: 0xf0f4ff, power: 3.2, to: [0.4, 0.6, 5.4], cone: 0.62, size: 0.04 }, { at: [-0.6, 2.6, 0.5], c: 0xa0b0d8, power: 0.8, shadow: false }],
    build(m) { shell(m, 7, 3.6, 7.2, PLASTER, BOARDS); m.box([-3.5, 0, 4.2], [7, 0.62, 3], WOOD); m.box([-3.5, 0.6, 4.14], [7, 0.05, 0.1], DARKWOOD); drape(m, -3.4, -1.5, 4.7, 3.4, 0.62, CLOTH, 8); drape(m, 2.3, 3.4, 4.7, 3.4, 0.62, CLOTH, 5); drape(m, -3.4, 3.4, 4.6, 3.5, 2.85, CLOTH, 26); drape(m, -3.4, 3.4, 6.9, 3.4, 0.62, dye(0x2c2434), 22);
      for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) if (i + j !== 2) chair(m, [-1.9 + i * 1.15, 0, 1.9 + j * 1.05], Math.PI + (i - 1.5) * 0.1, WOOD, i === 3 && j === 0 ? 0 : 0); m.at([-2.2, 0.62, 6.2], 0, () => { m.cone([0, 0, 0], [0, 1.3, 0], 0.02, 0.015, IRON); m.egg([0, 1.36, 0], [0.045, 0.07, 0.045], IRON); }); for (let i = 0; i < 6; i++) m.cone([-2.4 + i * 0.95, 0.65, 4.3], [-2.4 + i * 0.95, 0.73, 4.28], 0.06, 0.08, IRON); } },
  { id: 2, name: 'DRESSING ROOM', map: [18, 24, 24, 18], eye: [1.7, 2.3, 0.1], yaw: -0.34, pitch: -0.18, fov: 1.2, lights: [{ at: [-1.75, 1.7, 3.0], c: 0xffe8c0, power: 1.5, size: 0.04 }, { at: [1.2, 2.5, 0.6], c: 0x90a0d0, power: 0.9, shadow: false }],
    build(m) { shell(m, 4.6, 2.7, 5.2, PAPER, BOARDS); m.box([-2.28, 0, 1.8], [0.55, 0.8, 2.4], WOOD); m.quad([-2.26, 0.95, 2.0], [0, 0, 2.0], [0, 1.2, 0], GLASS); for (let i = 0; i < 6; i++) for (const y of [0.92, 2.18]) m.egg([-2.22, y, 2.05 + i * 0.38], 0.045, i === 3 && y > 1 ? dye(0x504840) : BULB); chair(m, [-1.35, 0, 2.6], 1.2);
      m.cone([0.6, 1.75, 4.6], [2.2, 1.75, 4.6], 0.018, 0.018, STEEL); for (const x of [0.6, 2.2]) m.cone([x, 0, 4.6], [x, 1.75, 4.6], 0.018, 0.018, STEEL); [0x7a2434, 0x2c4a5a, 0x6a5a2a, 0x3a2a4a, 0x5a5a5a].forEach((c, i) => { const x = 0.75 + i * 0.31; m.cone([x, 1.68, 4.6], [x, 0.5, 4.58], 0.07, 0.17, { ...dye(c), weave: 'cloth', scale: 6 }); m.egg([x, 1.55, 4.6], [0.13, 0.1, 0.08], dye(c)); });
      for (const [x, z] of [[1.6, 2.9], [1.95, 3.2]]) { m.cone([x, 0, z], [x, 0.95, z], 0.02, 0.02, IRON); m.egg([x, 1.25, z], [0.16, 0.3, 0.12], SHEET); m.egg([x, 1.66, z], [0.09, 0.12, 0.1], SHEET); } } },
  { id: 3, name: 'HUTCH', map: [82, 24, 22, 18], eye: [0, 1.75, 0], yaw: 0, pitch: -0.2, fov: 1.05, lights: [{ at: [0.9, 2.3, 1.6], c: 0xf4f0e0, power: 1.7, size: 0.05 }, { at: [0, 1.7, 0.2], c: 0x90a0c0, power: 0.6, shadow: false }],
    build(m) { shell(m, 3.8, 2.6, 4.6, { c: 0x5a5048, c2: 0x241c18, weave: 'boards', scale: 4 }, STRAW); for (const x of [-1.35, 1.35]) m.box([x - 0.05, 0, 2.3], [0.1, 2.1, 0.1], WOOD); m.box([-1.4, 2.0, 2.3], [2.8, 0.1, 0.1], WOOD); m.box([-1.4, 0, 2.3], [2.8, 0.1, 0.1], WOOD);
      // Wire, pushed out in the middle from the inside.
      for (let i = 0; i < 17; i++) { const x = -1.28 + i * 0.16, b = 0.16 * Math.exp(-x * x * 3); m.rope([[x, 0.1, 2.34], [x, 1.1, 2.34 - b], [x, 2.0, 2.34]], 0.0055, 0.0055, STEEL); } for (let j = 0; j < 12; j++) { const y = 0.22 + j * 0.16, b = 0.16 * Math.exp(-((y - 1.1) ** 2) * 3); m.rope([[-1.3, y, 2.34], [0, y, 2.34 - b], [1.3, y, 2.34]], 0.005, 0.005, STEEL); }
      m.egg([0.3, 0.02, 3.6], [0.9, 0.1, 0.6], STRAW); m.cone([-0.85, 0.05, 3.0], [-0.85, 0.16, 3.0], 0.12, 0.15, IRON); for (let i = 0; i < 5; i++) m.limb([-0.6 + i * 0.11, 0.1, 2.9 + (i % 3) * 0.1], [-0.52 + i * 0.12, 0.09, 3.06 + (i % 2) * 0.1], 0.02, 0.016, dye(0xc8bc9c)); lamp(m, [0.9, 2.6, 1.6], 0.2); } },
  { id: 4, name: 'NURSERY', map: [18, 48, 24, 18], eye: [-1.5, 2.2, 0], yaw: 0.26, pitch: -0.18, fov: 1.15, lights: [{ at: [0.1, 2.1, 2.2], c: 0xffd8c8, power: 1.6, size: 0.04 }, { at: [-1.4, 2.4, 0.4], c: 0x98a8d8, power: 0.7, shadow: false }],
    build(m) { shell(m, 4.8, 2.7, 5, { c: 0x7a6474, c2: 0x54445c, weave: 'paper', scale: 7 }, BOARDS); m.at([1.6, 0, 3.9], 0, () => { m.box([-0.55, 0.3, -0.35], [1.1, 0.06, 0.7], SHEET); for (let i = 0; i < 10; i++) for (const z of [-0.36, 0.36]) m.cone([-0.52 + i * 0.115, 0.1, z], [-0.52 + i * 0.115, 0.95, z], 0.013, 0.013, SHEET); for (const z of [-0.36, 0.36]) m.rope([[-0.55, 0.95, z], [0.55, 0.95, z]], 0.024, 0.024, SHEET); });
      table(m, [0.02, 0, 4.4], 1.3, 0.5, 0.42, dye(0x8a6a7a)); for (const [x, c] of [[-0.35, 0xb0a090], [0.05, 0xa8606a], [0.4, 0xb0a090]]) m.cone([x, 0.42, 4.35], [x, 0.5, 4.35], 0.035, 0.05, dye(c)); m.at([-1.7, 0, 4.0], 0.7, () => { for (const x of [-0.14, 0.14]) m.rope([[x, 0.1, -0.5], [x, 0.03, 0], [x, 0.1, 0.5]], 0.022, 0.022, WOOD); m.egg([0, 0.55, 0], [0.14, 0.17, 0.34], dye(0x8a7a6a)); m.rope([[0, 0.62, -0.24], [0, 0.95, -0.42], [0, 0.86, -0.62]], 0.09, 0.055, dye(0x8a7a6a)); for (const x of [-1, 1]) for (const z of [-1, 1]) m.cone([x * 0.09, 0.5, z * 0.22], [x * 0.14, 0.08, z * 0.34], 0.035, 0.025, dye(0x8a7a6a)); });
      [0x9a4a4a, 0x4a6a8a, 0x9a8a4a, 0x5a7a5a].forEach((c, i) => m.at([-0.9 + i * 0.27 + (i === 3 ? -0.4 : 0), i === 3 ? 0.2 : 0, 2.5 + (i % 2) * 0.12], i * 0.5, () => m.box([-0.1, 0, -0.1], [0.2, 0.2, 0.2], dye(c)))); lamp(m, [0.1, 2.7, 2.2], 0.35); } },
  { id: 5, name: 'LAMP STORE', map: [82, 48, 22, 18], eye: [0.5, 2.0, -0.1], yaw: -0.12, pitch: -0.08, fov: 1.12, lights: [{ at: [0.85, 1.15, 2.6], c: 0xffc070, power: 1.4, size: 0.04 }, { at: [0.3, 2.3, 0.3], c: 0x8090c8, power: 0.55, shadow: false }],
    build(m) { shell(m, 4.0, 2.8, 5, PLASTER, TILE); for (const s of [-1, 1]) for (const y of [0.5, 1.15, 1.8]) m.box([s > 0 ? 1.5 : -1.98, y, 1.4], [0.48, 0.04, 3.2], WOOD); const c = [0x6a3a2a, 0x3a5a4a, 0x7a6a3a, 0x4a3a5a, 0x6a5a5a]; for (let i = 0; i < 16; i++) { const s = i % 2 ? 1 : -1, y = [0.54, 1.19, 1.84][i % 3], z = 1.7 + Math.floor(i / 2) * 0.37; m.cone([s * 1.72, y, z], [s * 1.72, y + 0.16, z], 0.05, 0.03, BRASS); m.cone([s * 1.72, y + 0.16, z], [s * 1.72, y + 0.34, z], 0.13, 0.075, dye(c[i % 5])); }
      m.cone([0.85, 0, 2.6], [0.85, 1.0, 2.6], 0.02, 0.018, BRASS); m.cone([0.85, 0, 2.6], [0.85, 0.03, 2.6], 0.14, 0.12, BRASS); m.cone([0.85, 1.24, 2.6], [0.85, 1.34, 2.6], 0.12, 0.05, { ...dye(0x7a4a2a), thin: true }); m.egg([0.85, 1.14, 2.6], 0.06, BULB); m.rope([[-1.9, 2.6, 3.5], [0, 2.5, 3.6], [1.9, 2.6, 3.5]], 0.03, 0.03, IRON); for (let i = 0; i < 4; i++) m.cone([-1.4 + i * 0.95, 2.55, 3.6], [-1.4 + i * 0.95, 2.25, 3.6], 0.006, 0.006, BLACK); } },
  { id: 6, name: 'GALLERY', map: [50, 46, 26, 22], eye: [-0.3, 2.4, 0], yaw: 0.04, pitch: -0.13, fov: 1.22, lights: [{ at: [0.1, 2.5, 3.1], c: 0xe8ecff, power: 2.1, size: 0.04 }, { at: [-0.2, 2.4, 0.3], c: 0x8898c8, power: 0.7, shadow: false }],
    build(m) { shell(m, 5, 2.9, 7, { ...PAPER, c: 0x4c5450, c2: 0x323a38 }, CHECK); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const z = 1.6 + i * 1.6; m.box([s * 2.48 - 0.03, 1.0, z], [0.06, 1.1, 0.9], BRASS); m.quad([s * 2.44, 1.08, z + 0.08], [0, 0, 0.74], [0, 0.94, 0], dye([0x3a2a2a, 0x2a3038, 0x38302a, 0x2a382e, 0x382a38, 0x30302a][i + (s > 0 ? 3 : 0)])); m.egg([s * 2.42, 1.6, z + 0.45], [0.02, 0.2, 0.15], dye(0x9a8a7a)); }
      for (const [x, z] of [[-1.25, 4.2], [1.55, 3.4]]) { m.box([x - 0.2, 0, z - 0.2], [0.4, 0.9, 0.4], PLASTER); m.egg([x, 1.12, z], [0.11, 0.15, 0.12], SHEET); m.cone([x, 0.9, z], [x, 1.02, z], 0.1, 0.05, SHEET); } m.box([-0.5, 0.4, 2.2], [1.1, 0.07, 0.42], WOOD); for (const x of [-0.42, 0.45]) m.box([x, 0, 2.24], [0.07, 0.4, 0.34], WOOD); for (const x of [-1.5, 1.5]) m.box([x - 0.55, 0, 6.9], [1.1, 2.2, 0.1], BLACK); lamp(m, [0.1, 2.9, 3.1], 0.25); } },
  { id: 7, name: 'WEST HALL', map: [36, 74, 11, 28], eye: [0.55, 2.2, 0], yaw: -0.08, pitch: -0.16, fov: 1.1, lights: [{ at: [0, 2.1, 4.6], c: 0xffe8c8, power: 1.7, size: 0.05 }, { at: [0.3, 2.2, 0.6], c: 0x8898c8, power: 0.85, shadow: false }], build: (m) => hall(m, -1) },
  { id: 8, name: 'EAST HALL', map: [64, 74, 11, 28], eye: [-0.55, 2.2, 0], yaw: 0.08, pitch: -0.16, fov: 1.1, lights: [{ at: [0, 2.1, 4.6], c: 0xffe8c8, power: 1.7, size: 0.05 }, { at: [-0.3, 2.2, 0.6], c: 0x8898c8, power: 0.85, shadow: false }], build: (m) => hall(m, 1) },
];
export const roomOf = (id: CamId): Room => ROOMS[id - 1];
