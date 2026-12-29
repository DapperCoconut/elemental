/**
 * A small software renderer for the night game's stills: shapes are ray-traced into a buffer of depth, normal and
 * material, then lit once per light so each light is a picture of its own that the game can fade in and out. Nothing here
 * touches Phaser. All of it is generators, so a long bake can be spread over frames (`runFor`).
 *
 * World: metres, x right, y up, z into the screen.
 */

export type V3 = readonly [number, number, number];
export type Weave = 'plain' | 'fur' | 'cloth' | 'china' | 'metal' | 'wood' | 'plaster' | 'tiles' | 'boards' | 'paper' | 'grate' | 'dust';
export interface Mat {
  c: number;
  weave?: Weave;
  /** Second colour of the weave (cracks, grout, stripes). */
  c2?: number;
  /** Size of the weave, in features a metre. */
  scale?: number;
  /** 0–1: how glossy. */
  spec?: number;
  /** 0–1: shines by itself; it is drawn in the `glow` picture instead of the lit ones. */
  glow?: number;
  /** Throws no shadow: a shade with the light inside it. */
  thin?: boolean;
}
export interface Light { at: V3; c: number; power: number; /** Points only this way, `cone` is the cosine at its rim. */ to?: V3; cone?: number; size?: number; shadow?: boolean }

interface Prim { kind: 0 | 1 | 2; mat: Mat; cx: number; cy: number; cz: number; br: number; /** ellipsoid: inverse rows; cone: a, b, ra, rb; quad: o, u, v, n. */ d: number[] }

const len = (x: number, y: number, z: number): number => Math.sqrt(x * x + y * y + z * z);
export const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const lerp3 = (a: V3, b: V3, k: number): V3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];

/** Shapes, placed through a movable frame: `at` shifts and turns everything added inside it. */
export class Model {
  readonly prims: Prim[] = [];
  private ox = 0; private oy = 0; private oz = 0; private s = 1;
  private m = [1, 0, 0, 0, 1, 0, 0, 0, 1];

  /** Everything `fn` adds is scaled by `scale`, turned (yaw about y, then pitch about x, then roll about z) and moved to `p`. */
  at(p: V3, yaw: number, fn: () => void, pitch = 0, roll = 0, scale = 1): void {
    const { ox, oy, oz, s, m } = this, q = this.pt(p);
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cx = Math.cos(pitch), sx = Math.sin(pitch), cz = Math.cos(roll), sz = Math.sin(roll);
    const r = [cy * cz + sy * sx * sz, -cy * sz + sy * sx * cz, sy * cx, cx * sz, cx * cz, -sx, -sy * cz + cy * sx * sz, sy * sz + cy * sx * cz, cy * cx], n: number[] = [];
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) n.push(m[i * 3] * r[j] + m[i * 3 + 1] * r[3 + j] + m[i * 3 + 2] * r[6 + j]);
    [this.ox, this.oy, this.oz] = q; this.m = n; this.s = s * scale;
    fn();
    this.ox = ox; this.oy = oy; this.oz = oz; this.s = s; this.m = m;
  }
  /** A point of the current frame in the world. */
  pt(p: V3): [number, number, number] {
    const { m, s } = this, [x, y, z] = p;
    return [this.ox + (m[0] * x + m[1] * y + m[2] * z) * s, this.oy + (m[3] * x + m[4] * y + m[5] * z) * s, this.oz + (m[6] * x + m[7] * y + m[8] * z) * s];
  }
  private dir(p: V3): [number, number, number] { const { m, s } = this, [x, y, z] = p; return [(m[0] * x + m[1] * y + m[2] * z) * s, (m[3] * x + m[4] * y + m[5] * z) * s, (m[6] * x + m[7] * y + m[8] * z) * s]; }

  /** An egg: `r` its half sizes. `yaw`, `pitch`, `roll` turn it on the spot. */
  egg(p: V3, r: V3 | number, mat: Mat, yaw = 0, pitch = 0, roll = 0): void {
    const q = typeof r === 'number' ? [r, r, r] : r;
    this.at(p, yaw, () => {
      const { m, s } = this, d: number[] = [];
      for (let j = 0; j < 3; j++) { const k = 1 / (Math.max(0.0005, q[j]) * s); d.push(m[j] * k, m[3 + j] * k, m[6 + j] * k); }
      this.prims.push({ kind: 0, mat, cx: this.ox, cy: this.oy, cz: this.oz, br: Math.max(q[0], q[1], q[2]) * s, d });
    }, pitch, roll);
  }
  /** A straight piece from `a` to `b`, flat at its ends. */
  cone(a: V3, b: V3, ra: number, rb: number, mat: Mat): void {
    const p = this.pt(a), q = this.pt(b), s = this.s, h = len(q[0] - p[0], q[1] - p[1], q[2] - p[2]) / 2;
    if (h < 1e-6) return;
    this.prims.push({ kind: 1, mat, cx: (p[0] + q[0]) / 2, cy: (p[1] + q[1]) / 2, cz: (p[2] + q[2]) / 2, br: Math.hypot(h, Math.max(ra, rb) * s), d: [...p, ...q, ra * s, rb * s] });
  }
  /** The same with round ends. */
  limb(a: V3, b: V3, ra: number, rb: number, mat: Mat): void { this.cone(a, b, ra, rb, mat); this.egg(a, ra, mat); this.egg(b, rb, mat); }
  /** Limbs through a row of points, thinning from `ra` to `rb`. */
  rope(pts: readonly V3[], ra: number, rb: number, mat: Mat): void { const n = pts.length - 1; for (let i = 0; i < n; i++) this.limb(pts[i], pts[i + 1], ra + ((rb - ra) * i) / n, ra + ((rb - ra) * (i + 1)) / n, mat); }
  /** A flat four-sided piece from corner `o` along `u` and `v`; seen from both sides. */
  quad(o: V3, u: V3, v: V3, mat: Mat): void {
    const p = this.pt(o), a = this.dir(u), b = this.dir(v);
    let nx = a[1] * b[2] - a[2] * b[1], ny = a[2] * b[0] - a[0] * b[2], nz = a[0] * b[1] - a[1] * b[0]; const l = len(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    this.prims.push({ kind: 2, mat, cx: p[0] + (a[0] + b[0]) / 2, cy: p[1] + (a[1] + b[1]) / 2, cz: p[2] + (a[2] + b[2]) / 2, br: Math.max(len(a[0] + b[0], a[1] + b[1], a[2] + b[2]), len(a[0] - b[0], a[1] - b[1], a[2] - b[2])) / 2, d: [...p, ...a, ...b, nx, ny, nz, a[0] ** 2 + a[1] ** 2 + a[2] ** 2, b[0] ** 2 + b[1] ** 2 + b[2] ** 2] });
  }
  /** A box by its low corner and size. */
  box(o: V3, size: V3, mat: Mat): void {
    const [x, y, z] = o, [w, h, d] = size;
    this.quad([x, y, z], [w, 0, 0], [0, h, 0], mat); this.quad([x, y, z + d], [w, 0, 0], [0, h, 0], mat);
    this.quad([x, y, z], [0, 0, d], [0, h, 0], mat); this.quad([x + w, y, z], [0, 0, d], [0, h, 0], mat);
    this.quad([x, y + h, z], [w, 0, 0], [0, 0, d], mat); this.quad([x, y, z], [w, 0, 0], [0, 0, d], mat);
  }
}

// ── Looking ──────────────────────────────────────────────────────────────

/** A camera: a ray for every pixel, and a pixel for every point in front of it. */
export interface View { w: number; h: number; eye: V3; ray(px: number, py: number, out: Float64Array): void; spot(x: number, y: number, z: number): [number, number, number] | null; /** Pixels a metre covers, one metre away. */ f: number }

/** An ordinary lens. `fov` is the width of its view. */
export function lens(w: number, h: number, eye: V3, yaw: number, pitch: number, fov: number): View {
  const f = w / 2 / Math.tan(fov / 2), cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
  return {
    w, h, eye, f,
    ray(px, py, o) { const x = (px - w / 2) / f, y = -(py - h / 2) / f, l = 1 / Math.sqrt(x * x + y * y + 1), y1 = y * cp + sp, z1 = cp - y * sp; o[0] = (x * cy + z1 * sy) * l; o[1] = y1 * l; o[2] = (-x * sy + z1 * cy) * l; },
    spot(x, y, z) { const dx = x - eye[0], dy = y - eye[1], dz = z - eye[2], a = dx * cy - dz * sy, c = dx * sy + dz * cy, u = dy * cp - c * sp, d = dy * sp + c * cp; return d < 0.05 ? null : [w / 2 + (a / d) * f, h / 2 - (u / d) * f, d]; },
  };
}
/** All round, unrolled: `perRad` pixels a radian across, and as much a unit of tangent up and down. */
export function drum(eye: V3, half: number, up: number, perRad: number): View {
  const w = Math.round(half * 2 * perRad), h = Math.round(up * 2 * perRad);
  return {
    w, h, eye, f: perRad,
    ray(px, py, o) { const a = (px - w / 2) / perRad, y = -(py - h / 2) / perRad, l = 1 / Math.sqrt(1 + y * y); o[0] = Math.sin(a) * l; o[1] = y * l; o[2] = Math.cos(a) * l; },
    spot(x, y, z) { const dx = x - eye[0], dz = z - eye[2], d = Math.sqrt(dx * dx + dz * dz); return d < 0.02 ? null : [w / 2 + Math.atan2(dx, dz) * perRad, h / 2 - ((y - eye[1]) / d) * perRad, d]; },
  };
}

// ── Tracing ──────────────────────────────────────────────────────────────

export interface Shot { view: View; x0: number; y0: number; w: number; h: number; t: Float32Array; n: Float32Array; m: Int16Array; mats: Mat[]; prims: Prim[]; /** Where each material's weave is measured from. */ org: V3[] }

const hit = new Float64Array(4);
/** Nearest hit of a ray on a shape, into `hit` (distance, normal). */
function cast(p: Prim, ox: number, oy: number, oz: number, dx: number, dy: number, dz: number): boolean {
  const d = p.d;
  if (p.kind === 0) {
    const a = ox - p.cx, b = oy - p.cy, c = oz - p.cz;
    const x = d[0] * a + d[1] * b + d[2] * c, y = d[3] * a + d[4] * b + d[5] * c, z = d[6] * a + d[7] * b + d[8] * c, u = d[0] * dx + d[1] * dy + d[2] * dz, v = d[3] * dx + d[4] * dy + d[5] * dz, w = d[6] * dx + d[7] * dy + d[8] * dz;
    const A = u * u + v * v + w * w, B = x * u + y * v + z * w, C = x * x + y * y + z * z - 1, q = B * B - A * C;
    if (q < 0) return false;
    const t = (-B - Math.sqrt(q)) / A; if (t < 0.01) return false;
    const i = x + u * t, j = y + v * t, k = z + w * t, nx = d[0] * i + d[3] * j + d[6] * k, ny = d[1] * i + d[4] * j + d[7] * k, nz = d[2] * i + d[5] * j + d[8] * k, l = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz);
    hit[0] = t; hit[1] = nx * l; hit[2] = ny * l; hit[3] = nz * l; return true;
  }
  if (p.kind === 1) {
    const bx = d[3] - d[0], by = d[4] - d[1], bz = d[5] - d[2], ax = ox - d[0], ay = oy - d[1], az = oz - d[2], ex = ox - d[3], ey = oy - d[4], ez = oz - d[5], ra = d[6], rb = d[7];
    const m0 = bx * bx + by * by + bz * bz, m1 = ax * bx + ay * by + az * bz, m2 = dx * bx + dy * by + dz * bz, m3 = dx * ax + dy * ay + dz * az, m5 = ax * ax + ay * ay + az * az, m9 = ex * bx + ey * by + ez * bz;
    if (m1 < 0 && m2 > 0) { const t = -m1 / m2, x = ax + dx * t, y = ay + dy * t, z = az + dz * t; if (x * x + y * y + z * z < ra * ra) { if (t < 0.01) return false; const l = -1 / Math.sqrt(m0); hit[0] = t; hit[1] = bx * l; hit[2] = by * l; hit[3] = bz * l; return true; } }
    else if (m9 > 0 && m2 < 0) { const t = -m9 / m2, x = ex + dx * t, y = ey + dy * t, z = ez + dz * t; if (x * x + y * y + z * z < rb * rb) { if (t < 0.01) return false; const l = 1 / Math.sqrt(m0); hit[0] = t; hit[1] = bx * l; hit[2] = by * l; hit[3] = bz * l; return true; } }
    const rr = ra - rb, hy = m0 + rr * rr, k2 = m0 * m0 - m2 * m2 * hy, k1 = m0 * m0 * m3 - m1 * m2 * hy + m0 * ra * rr * m2, k0 = m0 * m0 * m5 - m1 * m1 * hy + m0 * ra * (rr * m1 * 2 - m0 * ra), h = k1 * k1 - k2 * k0;
    if (h < 0) return false;
    const t = (-k1 - Math.sqrt(h)) / k2, y = m1 + t * m2; if (y < 0 || y > m0 || t < 0.01) return false;
    const nx = m0 * (m0 * (ax + t * dx) + rr * bx * ra) - bx * hy * y, ny = m0 * (m0 * (ay + t * dy) + rr * by * ra) - by * hy * y, nz = m0 * (m0 * (az + t * dz) + rr * bz * ra) - bz * hy * y, l = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz);
    hit[0] = t; hit[1] = nx * l; hit[2] = ny * l; hit[3] = nz * l; return true;
  }
  const den = dx * d[9] + dy * d[10] + dz * d[11]; if (den > -1e-7 && den < 1e-7) return false;
  const rx = d[0] - ox, ry = d[1] - oy, rz = d[2] - oz, t = (rx * d[9] + ry * d[10] + rz * d[11]) / den; if (t < 0.01) return false;
  const x = dx * t - rx, y = dy * t - ry, z = dz * t - rz, u = (x * d[3] + y * d[4] + z * d[5]) / d[12]; if (u < 0 || u > 1) return false;
  const v = (x * d[6] + y * d[7] + z * d[8]) / d[13]; if (v < 0 || v > 1) return false;
  const s = den > 0 ? -1 : 1; hit[0] = t; hit[1] = d[9] * s; hit[2] = d[10] * s; hit[3] = d[11] * s; return true;
}

/** The part of the picture a shape can be in. */
function frameOf(p: Prim, v: View): [number, number, number, number] {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const take = (x: number, y: number, z: number): boolean => { const q = v.spot(x, y, z); if (!q) return false; if (q[0] < x0) x0 = q[0]; if (q[0] > x1) x1 = q[0]; if (q[1] < y0) y0 = q[1]; if (q[1] > y1) y1 = q[1]; return true; };
  let whole = true, pad = 2;
  if (p.kind === 2) { for (let i = 0; i <= 8; i++) for (let j = 0; j <= 8; j++) if (!take(p.d[0] + (p.d[3] * i + p.d[6] * j) / 8, p.d[1] + (p.d[4] * i + p.d[7] * j) / 8, p.d[2] + (p.d[5] * i + p.d[8] * j) / 8)) whole = false; pad = 14; }
  else { const d = len(p.cx - v.eye[0], p.cy - v.eye[1], p.cz - v.eye[2]); if (d < p.br * 1.3) whole = false; else { const q = v.spot(p.cx, p.cy, p.cz); if (!q) return [0, 0, -1, -1]; const r = (p.br / Math.max(0.05, q[2] - p.br * 0.8)) * v.f * 1.25; x0 = q[0] - r; x1 = q[0] + r; y0 = q[1] - r; y1 = q[1] + r; } }
  if (!whole && x1 < x0) return p.kind === 2 ? [0, 0, -1, -1] : [0, 0, v.w - 1, v.h - 1];
  if (!whole) return [0, 0, v.w - 1, v.h - 1];
  return [Math.max(0, Math.floor(x0 - pad)), Math.max(0, Math.floor(y0 - pad)), Math.min(v.w - 1, Math.ceil(x1 + pad)), Math.min(v.h - 1, Math.ceil(y1 + pad))];
}

/** What a view of a model shows. With `behind`, only what stands in front of that picture. */
export function* trace(model: Model, view: View, opts: { behind?: Shot; crop?: boolean } = {}): Generator<void, Shot> {
  let x0 = 0, y0 = 0, x1 = view.w - 1, y1 = view.h - 1; const boxes = model.prims.map((p) => frameOf(p, view));
  if (opts.crop) { x0 = view.w; y0 = view.h; x1 = y1 = 0; for (const b of boxes) if (b[2] >= b[0]) { x0 = Math.min(x0, b[0]); y0 = Math.min(y0, b[1]); x1 = Math.max(x1, b[2]); y1 = Math.max(y1, b[3]); } if (x1 < x0) { x0 = y0 = 0; x1 = y1 = 1; } }
  const w = x1 - x0 + 1, h = y1 - y0 + 1, t = new Float32Array(w * h).fill(Infinity), n = new Float32Array(w * h * 3), m = new Int16Array(w * h).fill(-1), mats: Mat[] = [], org: V3[] = [], ray = new Float64Array(3), [ex, ey, ez] = view.eye;
  if (opts.behind) { const b = opts.behind; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) t[y * w + x] = b.t[(y + y0) * b.w + x + x0]; }
  let work = 0;
  for (let i = 0; i < model.prims.length; i++) {
    const p = model.prims[i], b = boxes[i]; mats.push(p.mat); org.push(p.kind === 2 ? [0, 0, 0] : [p.cx, p.cy, p.cz]);
    for (let y = b[1]; y <= b[3]; y++) {
      for (let x = b[0]; x <= b[2]; x++) {
        view.ray(x + 0.5, y + 0.5, ray); const k = (y - y0) * w + x - x0;
        if (cast(p, ex, ey, ez, ray[0], ray[1], ray[2]) && hit[0] < t[k]) { t[k] = hit[0]; m[k] = i; n[k * 3] = hit[1]; n[k * 3 + 1] = hit[2]; n[k * 3 + 2] = hit[3]; }
      }
      work += b[2] - b[0]; if (work > 60000) { work = 0; yield; }
    }
  }
  return { view, x0, y0, w, h, t, n, m, mats, prims: model.prims, org };
}

// ── Noise and weaves ─────────────────────────────────────────────────────

const RAND = new Float32Array(4096); { let s = 1234567; for (let i = 0; i < 4096; i++) { s = (s * 1103515245 + 12345) & 0x7fffffff; RAND[i] = s / 0x7fffffff; } }
const cell = (x: number, y: number, z: number): number => RAND[((x * 73) ^ (y * 179) ^ (z * 283)) & 4095];
export function noise3(x: number, y: number, z: number): number {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); let u = x - i, v = y - j, w = z - k; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
  const a = cell(i, j, k) * (1 - u) + cell(i + 1, j, k) * u, b = cell(i, j + 1, k) * (1 - u) + cell(i + 1, j + 1, k) * u, c = cell(i, j, k + 1) * (1 - u) + cell(i + 1, j, k + 1) * u, d = cell(i, j + 1, k + 1) * (1 - u) + cell(i + 1, j + 1, k + 1) * u;
  return (a * (1 - v) + b * v) * (1 - w) + (c * (1 - v) + d * v) * w;
}
const fbm = (x: number, y: number, z: number): number => noise3(x, y, z) * 0.55 + noise3(x * 2.1, y * 2.1, z * 2.1) * 0.29 + noise3(x * 4.3, y * 4.3, z * 4.3) * 0.16;

/** How light the weave is here (into `out[0]`), how much of the second colour (`out[1]`), and how rough the surface (`out[2]`). */
function weave(mat: Mat, x: number, y: number, z: number, nx: number, ny: number, nz: number, out: Float64Array): void {
  const s = mat.scale ?? 10; let k = 1, two = 0, bump = 0;
  // Across the face of flat things: the two directions it lies along.
  const ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz), u = ax > ay && ax > az ? z : x, v = ay > ax && ay > az ? z : y;
  switch (mat.weave) {
    case 'fur': { const f = noise3(x * s * 6, y * s * 1.3, z * s * 6), g = noise3(x * s * 13, y * s * 2.5, z * s * 13); k = 0.5 + f * 0.6 + g * 0.35; two = f < 0.3 ? 0.4 : 0; bump = 0.55; break; }
    case 'cloth': { const a = Math.sin(x * s * 22 + z * s * 22), b = Math.sin(y * s * 22), f = fbm(x * s, y * s, z * s); k = 0.62 + f * 0.62 + a * b * 0.09; two = f > 0.64 ? 0.5 : 0; bump = 0.25; break; }
    case 'china': { const f = fbm(x * s, y * s, z * s), c = Math.abs(noise3(x * s * 1.7 + 9, y * s * 1.7, z * s * 1.7) - 0.5), d = Math.abs(noise3(x * s * 3.6, y * s * 3.6 + 5, z * s * 3.6) - 0.5); k = 0.86 + f * 0.2; two = c < 0.018 ? 1 : d < 0.012 ? 0.7 : f > 0.7 ? 0.25 : 0; break; }
    case 'metal': { const f = fbm(u * s * 0.4, v * s * 3, 1), g = fbm(x * s * 0.5, y * s * 0.5, z * s * 0.5); k = 0.72 + f * 0.4; two = g > 0.6 ? Math.min(1, (g - 0.6) * 6) : 0; bump = 0.08; break; }
    case 'wood': { const f = Math.sin((x + z) * s * 3 + fbm(x * s, y * s * 0.2, z * s) * 9); k = 0.78 + f * 0.13 + fbm(x * s * 5, y * s, z * s * 5) * 0.24; bump = 0.08; break; }
    case 'boards': { const q = u * s, i = Math.floor(q), e = q - i, off = cell(i, 3, 7), j = Math.floor(v * s * 0.13 + off * 7); k = 0.6 + cell(i, j, 2) * 0.42 + fbm(q * 3, v * s * 0.3, i) * 0.34; two = e < 0.05 || e > 0.95 || (v * s * 0.13 + off * 7) % 1 < 0.008 ? 1 : 0; bump = 0.06; break; }
    case 'tiles': { const a = u * s, b = v * s, i = Math.floor(a), j = Math.floor(b), e = a - i, f = b - j; k = 0.72 + cell(i, j, 4) * 0.28 + fbm(a * 2, b * 2, 3) * 0.24; two = e < 0.045 || f < 0.045 ? 1 : (i + j) & 1 && mat.c2 !== undefined ? 0.82 : 0; bump = 0.03; break; }
    case 'plaster': { const f = fbm(u * s * 0.24, v * s * 0.24, 5), g = noise3(u * s * 3, v * s * 3, 7), c = Math.abs(noise3(u * s * 0.34, v * s * 0.34, 11) - 0.5); k = 0.62 + f * 0.52 + g * 0.14; two = c < 0.006 ? 0.9 : f < 0.3 ? 0.55 : 0; bump = 0.12; break; }
    case 'paper': { const f = Math.sin(u * s * 2) > 0.0 ? 1 : 0, g = fbm(u * s * 0.3, v * s * 0.3, 2); k = 0.66 + g * 0.5; two = f * 0.7 * (0.6 + 0.4 * (Math.sin(v * s * 3 + Math.sin(u * s * 2) * 2) > 0.2 ? 1 : 0)); if (g > 0.68) two = 0.2; bump = 0.05; break; }
    case 'grate': { const q = (v * s) % 1; k = 0.7 + 0.3 * q; two = q < 0.42 ? 1 : 0; break; }
    case 'dust': { const f = fbm(x * s, y * s, z * s); k = 0.55 + f * 0.8; two = f > 0.58 ? 0.6 : 0; bump = 0.4; break; }
    default: k = 0.92 + noise3(x * s, y * s, z * s) * 0.16;
  }
  out[0] = k; out[1] = two; out[2] = bump;
}

// ── Lighting ─────────────────────────────────────────────────────────────

const rgb = (c: number): [number, number, number] => [((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255];
/** Light straight onto a picture's own pixels: what is dark because something is close by. */
function* nooks(s: Shot): Generator<void, Float32Array> {
  const { w, h, t, n, m } = s, hw = (w + 1) >> 1, hh = (h + 1) >> 1, out = new Float32Array(hw * hh).fill(1), pos = new Float32Array(hw * hh * 3), ray = new Float64Array(3), [ex, ey, ez] = s.view.eye;
  for (let y = 0; y < hh; y++) for (let x = 0; x < hw; x++) { const k = Math.min(h - 1, y * 2) * w + Math.min(w - 1, x * 2), i = (y * hw + x) * 3; if (!Number.isFinite(t[k])) { pos[i] = 1e6; continue; } s.view.ray(x * 2 + s.x0 + 0.5, y * 2 + s.y0 + 0.5, ray); pos[i] = ex + ray[0] * t[k]; pos[i + 1] = ey + ray[1] * t[k]; pos[i + 2] = ez + ray[2] * t[k]; }
  yield;
  for (let y = 0; y < hh; y++) {
    for (let x = 0; x < hw; x++) {
      const k = Math.min(h - 1, y * 2) * w + Math.min(w - 1, x * 2); if (m[k] < 0) continue;
      const i = (y * hw + x) * 3, r = (s.view.f * 0.16) / t[k], a0 = RAND[(x * 31 + y * 57) & 4095] * 6.28; let o = 0;
      for (let j = 0; j < 9; j++) {
        const a = a0 + j * 2.4, d = r * Math.sqrt((j + 0.6) / 9), px = Math.round(x + Math.cos(a) * d), py = Math.round(y + Math.sin(a) * d); if (px < 0 || py < 0 || px >= hw || py >= hh) continue;
        const q = (py * hw + px) * 3; if (pos[q] > 1e5) continue;
        const dx = pos[q] - pos[i], dy = pos[q + 1] - pos[i + 1], dz = pos[q + 2] - pos[i + 2], l = Math.sqrt(dx * dx + dy * dy + dz * dz) + 1e-4;
        o += Math.max(0, (dx * n[k * 3] + dy * n[k * 3 + 1] + dz * n[k * 3 + 2]) / l - 0.12) / (1 + l * l * 14);
      }
      out[y * hw + x] = Math.max(0.2, 1 - o * 0.2);
    }
    if (y % 24 === 0) yield;
  }
  return out;
}

export interface Lit { px: Uint8ClampedArray; w: number; h: number; x0: number; y0: number }
export interface LightOpts { lights: readonly Light[]; ambient?: number; /** Only what shines by itself. */ glow?: boolean; /** What else throws shadows. */ blockers?: readonly Prim[]; /** Thicken the dark with distance. */ fog?: number; gain?: number }

/** One picture of a shot under some lights. Empty pixels are left clear. */
export function* light(s: Shot, o: LightOpts, ao: Float32Array | null): Generator<void, Lit> {
  const { w, h, t, n, m, mats, org } = s, px = new Uint8ClampedArray(w * h * 4), ray = new Float64Array(3), wv = new Float64Array(3), [ex, ey, ez] = s.view.eye, hw = (w + 1) >> 1;
  const base = mats.map((q) => rgb(q.c)), two = mats.map((q) => rgb(q.c2 ?? 0x0a0808)), amb = o.ambient ?? 0, gain = (o.gain ?? 1) * 255, fog = o.fog ?? 0;
  const blockers = [...s.prims, ...(o.blockers ?? [])].filter((p) => !p.mat.glow && !p.mat.thin), lamps = o.lights.map((l) => { const c = rgb(l.c); let tx = 0, ty = 0, tz = 0; if (l.to) { tx = l.to[0] - l.at[0]; ty = l.to[1] - l.at[1]; tz = l.to[2] - l.at[2]; const k = 1 / len(tx, ty, tz); tx *= k; ty *= k; tz *= k; } return { l, c, tx, ty, tz, near: blockers }; });
  // Shadows are found on every second pixel, from a point somewhere on the lamp: their soft edges come out as grain.
  const shade = lamps.map((lp) => (lp.l.shadow === false ? null : new Float32Array(hw * ((h + 1) >> 1)).fill(1)));
  for (let q = 0; q < lamps.length; q++) {
    const lp = lamps[q], sh = shade[q]; if (!sh) continue; const size = lp.l.size ?? 0.06; let last = 0;
    for (let y = 0; y < h; y += 2) {
      for (let x = 0; x < w; x += 2) {
        const k = y * w + x; if (m[k] < 0) continue;
        s.view.ray(x + s.x0 + 0.5, y + s.y0 + 0.5, ray); const e = 0.004, X = ex + ray[0] * t[k] + n[k * 3] * e, Y = ey + ray[1] * t[k] + n[k * 3 + 1] * e, Z = ez + ray[2] * t[k] + n[k * 3 + 2] * e, j = (x * 13 + y * 101) & 4095;
        let dx = lp.l.at[0] + (RAND[j] - 0.5) * 2 * size - X, dy = lp.l.at[1] + (RAND[(j + 77) & 4095] - 0.5) * 2 * size - Y, dz = lp.l.at[2] + (RAND[(j + 191) & 4095] - 0.5) * 2 * size - Z; const d = len(dx, dy, dz); dx /= d; dy /= d; dz /= d;
        if (dx * n[k * 3] + dy * n[k * 3 + 1] + dz * n[k * 3 + 2] <= 0 || (lp.l.to && -(dx * lp.tx + dy * lp.ty + dz * lp.tz) < (lp.l.cone ?? 0.7) - 0.12)) continue;
        const blocks = (p: Prim): boolean => { const bx = p.cx - X, by = p.cy - Y, bz = p.cz - Z, along = bx * dx + by * dy + bz * dz; if (along < -p.br || along > d + p.br || bx * bx + by * by + bz * bz - along * along > p.br * p.br) return false; return cast(p, X, Y, Z, dx, dy, dz) && hit[0] < d - 0.02; };
        // The shape that shaded the last pixel most likely shades this one.
        if (last < blockers.length && blocks(blockers[last])) { sh[(y >> 1) * hw + (x >> 1)] = 0; continue; }
        for (let i = 0; i < blockers.length; i++) if (blocks(blockers[i])) { sh[(y >> 1) * hw + (x >> 1)] = 0; last = i; break; }
      }
      if (y % 8 === 0) yield;
    }
    // Two passes of a small blur take the sand out of the soft edges.
    const hh = (h + 1) >> 1;
    for (let pass = 0; pass < 2; pass++) { const src = shade[q]!, dst = new Float32Array(src.length); for (let y = 0; y < hh; y++) for (let x = 0; x < hw; x++) { let a = 0, c = 0; const z = t[Math.min(h - 1, y * 2) * w + Math.min(w - 1, x * 2)]; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const X = x + i, Y = y + j; if (X < 0 || Y < 0 || X >= hw || Y >= hh) continue; const zz = t[Math.min(h - 1, Y * 2) * w + Math.min(w - 1, X * 2)]; if (Math.abs(zz - z) > z * 0.06) continue; a += src[Y * hw + X]; c++; } dst[y * hw + x] = c ? a / c : 1; } shade[q] = dst; }
    yield;
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const k = y * w + x, i = m[k]; if (i < 0) continue;
      const mat = mats[i]; px[k * 4 + 3] = 255; if (o.glow ? !mat.glow : (mat.glow ?? 0) >= 1) { if (o.glow) px[k * 4 + 3] = 0; continue; }
      s.view.ray(x + s.x0 + 0.5, y + s.y0 + 0.5, ray);
      const X = ex + ray[0] * t[k], Y = ey + ray[1] * t[k], Z = ez + ray[2] * t[k]; let nx = n[k * 3], ny = n[k * 3 + 1], nz = n[k * 3 + 2];
      weave(mat, X - org[i][0], Y - org[i][1], Z - org[i][2], nx, ny, nz, wv);
      const b = base[i], c2 = two[i], u = wv[1], kk = wv[0], cr = (b[0] * (1 - u) + c2[0] * u) * kk, cg = (b[1] * (1 - u) + c2[1] * u) * kk, cb = (b[2] * (1 - u) + c2[2] * u) * kk;
      if (o.glow) { const f = mat.glow! * gain; px[k * 4] = cr * f; px[k * 4 + 1] = cg * f; px[k * 4 + 2] = cb * f; continue; }
      if (wv[2]) { const q = wv[2], S = (mat.scale ?? 10) * 5; nx += (noise3(X * S, Y * S, Z * S) - 0.5) * q; ny += (noise3(X * S + 31, Y * S, Z * S) - 0.5) * q; nz += (noise3(X * S, Y * S + 57, Z * S) - 0.5) * q; const l = 1 / len(nx, ny, nz); nx *= l; ny *= l; nz *= l; }
      const nook = ao ? ao[(y >> 1) * hw + (x >> 1)] : 1; let r = amb * nook, g = amb * nook, bl = amb * nook * 1.12, sr = 0, sg = 0, sb = 0;
      for (let q = 0; q < lamps.length; q++) {
        const lp = lamps[q]; let dx = lp.l.at[0] - X, dy = lp.l.at[1] - Y, dz = lp.l.at[2] - Z; const d2 = dx * dx + dy * dy + dz * dz, inv = 1 / Math.sqrt(d2); dx *= inv; dy *= inv; dz *= inv;
        const face = nx * dx + ny * dy + nz * dz; if (face <= 0) continue;
        let p = lp.l.power / (0.35 + d2); if (lp.l.to) { const a = -(dx * lp.tx + dy * lp.ty + dz * lp.tz), rim = lp.l.cone ?? 0.7; p *= Math.max(0, Math.min(1, (a - rim) / Math.max(0.02, (1 - rim) * 0.5))); }
        const sh = shade[q]; if (sh) { const xx = x >> 1, yy = (y >> 1) * hw, x2 = Math.min(hw - 1, xx + (x & 1)), y2 = Math.min(((h + 1) >> 1) - 1, (y >> 1) + (y & 1)) * hw; p *= (sh[yy + xx] + sh[yy + x2] + sh[y2 + xx] + sh[y2 + x2]) / 4; }
        if (p <= 0) continue;
        const f = p * face * (0.35 + 0.65 * nook); r += f * lp.c[0]; g += f * lp.c[1]; bl += f * lp.c[2];
        if (mat.spec) { const hx = dx - ray[0], hy = dy - ray[1], hz = dz - ray[2], hl = 1 / len(hx, hy, hz), sp = Math.pow(Math.max(0, (nx * hx + ny * hy + nz * hz) * hl), 38) * mat.spec * p; sr += sp * lp.c[0]; sg += sp * lp.c[1]; sb += sp * lp.c[2]; }
      }
      const far = fog ? Math.exp(-t[k] * fog) : 1, q = k * 4;
      // Film: bright things level off instead of clipping.
      const tone = (v: number): number => { const e = Math.max(0, v) * far; return Math.pow(e / (e + 0.62) * 1.5, 0.74) * gain; };
      px[q] = tone(cr * r + sr); px[q + 1] = tone(cg * g + sg); px[q + 2] = tone(cb * bl + sb);
    }
    if (y % 10 === 0) yield;
  }
  return { px, w, h, x0: s.x0, y0: s.y0 };
}
export const nooksOf = nooks;

/** Take a bake along for `ms`. True when it is done. */
export function runFor(job: Iterator<void, unknown>, ms: number): boolean { const end = performance.now() + ms; do { if (job.next().done) return true; } while (performance.now() < end); return false; }
/** All of it, now. */
export function finish<T>(job: Generator<void, T>): T { for (;;) { const r = job.next(); if (r.done) return r.value; } }
