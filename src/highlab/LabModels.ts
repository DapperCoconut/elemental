import * as THREE from 'three';
import { type Champion, dyeColor, type Gear, gearColor, gearGlow } from './Champion';
import { ORE_MAP, SIZES, TRAIT_MAP, WEAPON_MAP, WOOD_MAP, oreNeeded, POTION_MAP } from './Parts';
import type { Loose } from './LabSave';

/**
 * Everything in the High Lab that can be picked up, built out of blocks. `STUD` is the unit a body is made of: legs 2,
 * trunk 2, head a little over 1. A mesh says what it is part of in `userData.part`, which is what dyes and hands go by.
 * Materials and shapes are shared through `Shapes`, so a room full of things costs few of either; it frees them all.
 */
export const STUD = 0.118;
const TAU = Math.PI * 2;
export type Part = 'skin' | 'hair' | 'shirt' | 'pants' | 'power' | 'weapon' | 'helm' | 'chest' | 'legs' | 'boots';
interface MatOpt { rough?: number; metal?: number; glow?: number; glowK?: number; alpha?: number; flat?: boolean; map?: THREE.Texture; add?: boolean }

const mixed = (a: number, b: number, k: number): number => new THREE.Color(a).lerp(new THREE.Color(b), k).getHex();
export const lighter = (c: number, k = 0.35): number => mixed(c, 0xffffff, k);
export const darker = (c: number, k = 0.4): number => mixed(c, 0x000000, k);

export class Shapes {
  private readonly mats = new Map<string, THREE.Material>();
  private readonly geos = new Map<string, THREE.BufferGeometry>();
  private readonly maps = new Map<string, THREE.Texture>();

  mat(color: number, o: MatOpt = {}): THREE.Material {
    const key = [color, o.rough, o.metal, o.glow, o.glowK, o.alpha, o.flat, o.map?.uuid, o.add].join(); let m = this.mats.get(key);
    if (!m) {
      m = o.add ? new THREE.MeshBasicMaterial({ color, transparent: true, opacity: o.alpha ?? 1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, ...(o.map ? { map: o.map } : {}) })
        : new THREE.MeshStandardMaterial({ color, roughness: o.rough ?? 0.75, metalness: o.metal ?? 0, flatShading: !!o.flat, ...(o.map ? { map: o.map } : {}), ...(o.glow !== undefined ? { emissive: o.glow, emissiveIntensity: o.glowK ?? 0.9 } : {}), ...(o.alpha !== undefined ? { transparent: true, opacity: o.alpha, depthWrite: o.alpha > 0.6 } : {}) });
      this.mats.set(key, m);
    }
    return m;
  }
  geo<T extends THREE.BufferGeometry>(key: string, make: () => T): T { let g = this.geos.get(key); if (!g) this.geos.set(key, (g = make())); return g as T; }
  /** A picture painted once and kept. */
  map(key: string, w: number, h: number, paint: (c: CanvasRenderingContext2D, w: number, h: number) => void): THREE.CanvasTexture {
    let t = this.maps.get(key) as THREE.CanvasTexture | undefined;
    if (!t) { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; paint(cv.getContext('2d')!, w, h); t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; this.maps.set(key, t); }
    return t;
  }
  box(w: number, h: number, d: number, m: THREE.Material | THREE.Material[], x = 0, y = 0, z = 0): THREE.Mesh { const b = new THREE.Mesh(this.geo('box', () => new THREE.BoxGeometry(1, 1, 1)), m); b.scale.set(w, h, d); b.position.set(x, y, z); return shade(b); }
  rod(r: number, h: number, m: THREE.Material, x = 0, y = 0, z = 0, top = r, sides = 14): THREE.Mesh { const k = (n: number): string => n.toFixed(3), b = new THREE.Mesh(this.geo(`rod${k(r)},${k(top)},${k(h)},${sides}`, () => new THREE.CylinderGeometry(top, r, h, sides)), m); b.position.set(x, y, z); return shade(b); }
  ball(r: number, m: THREE.Material, x = 0, y = 0, z = 0, detail = 14): THREE.Mesh { const b = new THREE.Mesh(this.geo(`ball${detail}`, () => new THREE.SphereGeometry(1, detail, Math.ceil(detail * 0.7))), m); b.scale.setScalar(r); b.position.set(x, y, z); return shade(b); }
  loop(r: number, thick: number, m: THREE.Material, arc = TAU, x = 0, y = 0, z = 0): THREE.Mesh { const b = new THREE.Mesh(this.geo(`loop${r.toFixed(3)},${thick.toFixed(3)},${arc.toFixed(2)}`, () => new THREE.TorusGeometry(r, thick, 8, 26, arc)), m); b.position.set(x, y, z); return shade(b); }
  cone(r: number, h: number, m: THREE.Material, x = 0, y = 0, z = 0, sides = 4): THREE.Mesh { return this.rod(r, h, m, x, y, z, 0.001, sides); }
  /** A flat outline (in x and y) given some thickness: blades, axe heads, horns. */
  cut(key: string, pts: readonly (readonly [number, number])[], thick: number, m: THREE.Material): THREE.Mesh {
    return shade(new THREE.Mesh(this.geo(`cut${key}`, () => { const s = new THREE.Shape(); pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); const g = new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: true, bevelSize: thick * 0.4, bevelThickness: thick * 0.45, bevelSegments: 1 }); g.translate(0, 0, -thick / 2); return g; }), m));
  }
  free(): void { for (const m of [...this.mats.values(), ...this.geos.values(), ...this.maps.values()]) m.dispose(); this.mats.clear(); this.geos.clear(); this.maps.clear(); }
}
const shade = (m: THREE.Mesh): THREE.Mesh => { m.castShadow = true; m.receiveShadow = true; return m; };
export function tag(o: THREE.Object3D, part: Part): THREE.Object3D { o.traverse((q) => { q.userData.part = part; }); return o; }

/** Metal the color of a forged thing's ores, shining the way they do. */
function metalOf(k: Shapes, g: Gear): { m: THREE.Material; lit: THREE.Material; dark: THREE.Material; spark: THREE.Material; grip: THREE.Material } {
  const c = gearColor(g), glow = gearGlow(g), rough = ORE_MAP.get(g.m[0])?.rough ?? 0.36, wood = g.h ? WOOD_MAP.get(g.h)! : null;
  return {
    m: k.mat(c, { rough, metal: rough > 0.8 ? 0.1 : 0.7, ...(glow !== undefined ? { glow, glowK: 0.28 } : {}) }), lit: k.mat(lighter(c), { rough: 0.25, metal: 0.6, ...(glow !== undefined ? { glow, glowK: 0.45 } : {}) }), dark: k.mat(darker(c), { rough: 0.5, metal: 0.6 }),
    spark: k.mat(glow ?? lighter(c, 0.6), { glow: glow ?? lighter(c, 0.4), glowK: glow !== undefined ? 1.6 : 0.3 }), grip: k.mat(wood?.color ?? darker(c, 0.5), { rough: 0.85, ...(wood?.glow !== undefined ? { glow: wood.glow, glowK: 0.45 } : {}) }),
  };
}

/** A weapon standing on its grip, business end up, in studs. `bare`: fresh from the forge with no handle yet. */
export function weaponModel(k: Shapes, g: Gear, bare = false): THREE.Group {
  const o = new THREE.Group(), { m, lit, dark, spark, grip } = metalOf(k, g), def = WEAPON_MAP.get(g.t); if (!def) return o;
  const add = (...a: THREE.Object3D[]): void => { o.add(...a); }, stick = (from: number, to: number, r = 0.11): void => { if (!bare) add(k.rod(r, to - from, grip, 0, (from + to) / 2, 0)); };
  if (g.gun) {
    const long = { bow: 4, spear: 3.7, crossbow: 3, sword: 3, greatsword: 3, staff: 3.3 }[g.t] ?? 2.2, fat = { greatsword: 0.75, hammer: 0.75, mace: 0.62, axe: 0.5, flail: 0.6 }[g.t] ?? 0.42;
    const butt = k.box(0.28, 0.95, 0.3, grip, -0.34, -0.12, 0); butt.rotation.z = 1.25; add(butt, k.box(fat, long * 0.55, fat * 0.8, m, 0, long * 0.27, 0), k.box(fat * 0.3, long * 0.5, fat * 0.84, lit, fat * 0.4, long * 0.27, 0));
    const at = g.t === 'trident' ? [-0.28, 0, 0.28] : g.t === 'dagger' || g.t === 'wand' ? [-0.17, 0.17] : [0]; for (const x of at) { const r = fat * (at.length > 1 ? 0.2 : 0.3); add(k.rod(r, long * 0.5, dark, x, long * 0.75, 0), k.rod(r * 0.6, 0.04, spark, x, long + 0.01, 0)); }
    if (g.t === 'mace') { const c = k.rod(0.2, 0.7, m, 0, long, 0, 0.55); add(c); } if (g.t === 'flail') for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; add(k.rod(0.06, long * 0.6, lit, Math.cos(a) * 0.24, long * 0.75, Math.sin(a) * 0.24)); }
    if (g.t === 'hammer' || g.t === 'chakram') { const d = k.rod(0.5, 0.5, dark, -0.5, long * 0.35, 0); d.rotation.x = Math.PI / 2; add(d); } if (g.t === 'bow') { add(k.rod(0.17, 1.2, dark, 0.45, long * 0.35, 0), k.rod(0.14, 0.04, k.mat(0x70d8ff, { glow: 0x70d8ff }), 0.45, long * 0.35 + 0.61, 0)); }
    if (g.t === 'scythe' || g.t === 'whip') add(k.loop(0.4, 0.07, lit, 3.4, 0.3, long, 0)); if (g.t === 'sword' || g.t === 'katana') { const b = k.cut('bayonet', [[-0.12, 0], [0.12, 0], [-0.05, 1.4]], 0.05, lit); b.position.set(-0.32, long * 0.75, 0); add(b); }
    if (g.t === 'staff' || g.t === 'spear') for (let i = 0; i < 3; i++) add(k.loop(0.24, 0.05, spark, TAU, 0, long * (0.55 + i * 0.16), 0)); if (g.t === 'gauntlets') add(k.box(0.7, 0.7, 0.7, m, 0, 0.1, 0));
    const loops = o.children.filter((c) => (c as THREE.Mesh).geometry?.type === 'TorusGeometry' && g.t !== 'scythe' && g.t !== 'whip'); for (const l of loops) l.rotation.x = Math.PI / 2;
    return o;
  }
  const blade = (len: number, w: number, bend = 0): void => { stick(-0.75, 0.25); add(k.box(w * 2 + 0.7, 0.16, 0.24, dark, 0, 0.3, 0), k.ball(0.15, lit, 0, -0.82, 0, 10)); const b = k.cut(`blade${len},${w},${bend}`, bend ? [[-w, 0.35], [w, 0.35], [w + bend * 0.3, len * 0.6], [bend + w, len], [bend * 0.5 - w, len * 0.72]] : [[-w, 0.35], [w, 0.35], [w * 0.9, len - w * 2], [0, len], [-w * 0.9, len - w * 2]], 0.07, m); add(b, k.box(0.06, len * 0.62, 0.19, lit, bend * 0.18, len * 0.45, 0)); };
  switch (def.shape) {
    case 'blade': blade(3.4, 0.26); break; case 'dagger': blade(1.75, 0.2); break; case 'great': blade(4.5, 0.42); break; case 'curved': blade(3.5, 0.17, 0.45); break;
    case 'spear': stick(-1.4, 3.3); add(k.cut('spear', [[-0.32, 3.2], [0, 3.4], [0.32, 3.2], [0, 4.5]], 0.09, m), k.rod(0.17, 0.3, dark, 0, 3.25, 0)); break;
    case 'trident': stick(-1.4, 3.2); add(k.box(1.4, 0.18, 0.2, m, 0, 3.2, 0)); for (const x of [-0.6, 0, 0.6]) add(k.cone(0.15, 1.2, x ? m : lit, x, x ? 3.85 : 4, 0)); break;
    case 'axe': stick(-0.9, 3); add(k.cut('axe', [[0.05, 1.9], [1, 1.5], [1.35, 2.3], [1, 3.1], [0.05, 2.75]], 0.16, m), k.cut('axeedge', [[1.02, 1.5], [1.36, 2.3], [1.02, 3.1], [1.2, 2.3]], 0.09, lit), k.box(0.4, 0.5, 0.3, dark, -0.18, 2.3, 0)); break;
    case 'hammer': stick(-0.9, 2.9); add(k.box(2.1, 1.1, 1.05, m, 0, 3, 0)); for (const s of [-1, 1]) add(k.box(0.24, 1.26, 1.2, s < 0 ? lit : dark, s * 1.05, 3, 0)); break;
    case 'mace': stick(-0.8, 2.3); add(k.ball(0.55, m, 0, 2.7, 0)); spikes(k, o, 0, 2.7, 0, 0.55, dark); break;
    case 'flail': { stick(-0.8, 1.8); for (let i = 0; i < 4; i++) { const l = k.loop(0.13, 0.04, lit, TAU, 0.12 + i * 0.24, 1.85 - i * i * 0.05, 0); l.rotation.y = i % 2 ? Math.PI / 2 : 0; add(l); } add(k.ball(0.5, m, 1.15, 1.05, 0)); spikes(k, o, 1.15, 1.05, 0, 0.5, dark); break; }
    case 'scythe': stick(-1.3, 3.4, 0.13); add(k.cut('scythe', [[-0.1, 3.1], [0.35, 3.75], [1.4, 3.7], [2.6, 2.7], [1.5, 3.2], [0.4, 3.1]], 0.1, m), k.rod(0.2, 0.4, dark, 0, 3.3, 0)); break;
    case 'whip': stick(-0.7, 0.6, 0.15); for (let i = 0; i < 15; i++) { const a = i * 0.42; add(k.ball(0.15 - i * 0.006, i % 2 ? m : dark, Math.sin(a) * (0.5 + i * 0.03), 0.75 + i * 0.13, Math.cos(a) * 0.3, 8)); } add(k.cone(0.12, 0.4, spark, Math.sin(6.3) * 0.9, 2.8, 0.3)); break;
    case 'bow': { const w = bare ? m : grip, b = k.loop(1.75, 0.12, w, 2.5, -0.9, 0.6, 0); b.rotation.z = -1.25; add(b); for (const s of [-1, 1]) add(k.ball(0.17, m, -0.9 + Math.cos(1.25) * 1.75, 0.6 + s * Math.sin(1.25) * 1.75, 0, 10)); add(k.rod(0.025, 3.3, k.mat(0xf4f0e8), -0.35, 0.6, 0)); const s = k.rod(0.05, 2, lit, 0.3, 0.6, 0); s.rotation.z = Math.PI / 2; const tip = k.cone(0.14, 0.4, m, 1.45, 0.6, 0); tip.rotation.z = -Math.PI / 2; add(s, tip); break; }
    case 'crossbow': { stick(-0.8, 2.3, 0.2); const b = k.loop(1.2, 0.12, m, 2.3, 0, 0.8, 0); b.rotation.z = Math.PI / 2 - 1.15; add(b, k.rod(0.05, 2.4, lit, 0, 1.5, 0.25), k.cone(0.12, 0.35, spark, 0, 2.8, 0.25), k.rod(0.025, 2.1, k.mat(0xf4f0e8), 0, 1.25, 0)); o.children[o.children.length - 1].rotation.z = Math.PI / 2; break; }
    case 'staff': { stick(-1.7, 3.1, 0.14); const c = k.loop(0.55, 0.12, m, 5, 0, 3.75, 0); c.rotation.z = -Math.PI / 2 + 0.64; add(c, k.ball(0.32, spark, 0, 3.75, 0)); break; }
    case 'wand': { stick(-0.5, 1.7, 0.1); add(k.cut('wand', [...Array(10)].map((_, i) => { const a = (i / 10) * TAU + Math.PI / 2, r = i % 2 ? 0.24 : 0.6; return [Math.cos(a) * r, 2.1 + Math.sin(a) * r] as [number, number]; }), 0.12, m), k.ball(0.16, spark, 0, 2.1, 0.1, 10)); break; }
    case 'ring': { add(k.loop(0.95, 0.15, m, TAU, 0, 1, 0), k.loop(1.1, 0.05, lit, TAU, 0, 1, 0)); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU, c = k.cone(0.18, 0.55, lit, Math.cos(a) * 1.3, 1 + Math.sin(a) * 1.3, 0); c.rotation.z = a - Math.PI / 2 - 0.7; add(c); } break; }
    case 'fist': add(k.box(1.15, 1, 1.15, m, 0, 0.1, 0), k.box(1.2, 0.24, 1.2, dark, 0, -0.35, 0)); for (const x of [-0.38, 0, 0.38]) add(k.box(0.28, 0.28, 0.3, spark, x, 0.2, 0.6)); break;
  }
  return o;
}
function spikes(k: Shapes, o: THREE.Group, x: number, y: number, z: number, r: number, m: THREE.Material): void {
  const up = new THREE.Vector3(0, 1, 0); for (let i = 0; i < 12; i++) { const h = 1 - (2 * (i + 0.5)) / 12, a = i * 2.4, q = Math.sqrt(1 - h * h), d = new THREE.Vector3(Math.cos(a) * q, h, Math.sin(a) * q), c = k.cone(0.13, 0.42, m, x + d.x * r * 1.15, y + d.y * r * 1.15, z + d.z * r * 1.15); c.quaternion.setFromUnitVectors(up, d); o.add(c); }
}

/** A piece of armor by itself, where it sits on a body (in studs from the feet). */
export function armorPieces(k: Shapes, g: Gear): THREE.Object3D[] {
  const { m, lit, dark, spark } = metalOf(k, g), glows = gearGlow(g) !== undefined;
  switch (g.t) {
    case 'helm': { const cap = k.rod(0.78, 0.75, m, 0, 5.05, 0, 0.7, 18), brow = k.box(1.62, 0.16, 1.62, dark, 0, 4.7, 0), crest = k.cut('crest', [[-0.7, 5.35], [0.75, 5.35], [0.2, 6.2], [-0.5, 5.9]], 0.12, glows ? spark : lit); crest.rotation.y = Math.PI / 2; return [cap, brow, crest, k.box(0.16, 0.9, 0.14, lit, 0, 4.75, 0.78), k.box(0.2, 0.75, 0.7, m, -0.76, 4.45, -0.1), k.box(0.2, 0.75, 0.7, m, 0.76, 4.45, -0.1)]; }
    case 'chest': return [k.box(2.24, 1.7, 1.24, m, 0, 3.12, 0), k.box(2.3, 0.18, 1.3, lit, 0, 3.9, 0), k.box(1.6, 0.14, 1.34, dark, 0, 2.62, 0), k.box(0.12, 1.3, 1.32, dark, 0, 3.2, 0), k.box(0.44, 0.44, 1.36, glows ? spark : lit, 0, 3.4, 0), k.box(1.12, 0.5, 1.2, m, -1.52, 4, 0), k.box(1.12, 0.5, 1.2, m, 1.52, 4, 0), k.box(1.16, 0.12, 1.24, lit, -1.52, 4.22, 0), k.box(1.16, 0.12, 1.24, lit, 1.52, 4.22, 0)];
    case 'legs': return [-0.5, 0.5].flatMap((x) => [k.box(1.02, 1.15, 1.16, m, x, 1.4, 0), k.box(0.6, 0.36, 1.26, lit, x, 1.15, 0)]);
    case 'boots': return [-0.5, 0.5].flatMap((x) => [k.box(1.06, 0.72, 1.24, m, x, 0.37, 0.06), k.box(1.1, 0.16, 1.34, dark, x, 0.1, 0.1), k.box(1.08, 0.14, 1.26, lit, x, 0.72, 0.06)]);
    default: return [];
  }
}

const pathRound = (c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void => { c.beginPath(); c.roundRect(x, y, w, h, r); };
function faceMap(k: Shapes, face: string, shirt: number): THREE.CanvasTexture {
  return k.map(`face${face}${face === 'mask' ? shirt : ''}`, 128, 128, (c) => {
    const ink = '#1c1420', eye = (x: number, s = 1): void => { c.fillStyle = ink; c.beginPath(); c.ellipse(x, 52, 7, 12 * s, 0, 0, TAU); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(x - 2, 47, 2.6 * s, 0, TAU); c.fill(); };
    const line = (w: number, ...p: number[]): void => { c.strokeStyle = ink; c.lineWidth = w; c.lineCap = 'round'; c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke(); };
    const mouth = (up: number, w = 18): void => { c.strokeStyle = ink; c.lineWidth = 5; c.lineCap = 'round'; c.beginPath(); if (up > 0) c.arc(64, 74, w, 0.35, Math.PI - 0.35); else c.arc(64, 102, w, Math.PI + 0.45, -0.45); c.stroke(); };
    if (face !== 'shades') { eye(44, face === 'sleepy' ? 0.35 : 1); if (face !== 'patch') eye(84, face === 'sleepy' ? 0.35 : 1); }
    switch (face) {
      case 'stern': line(6, 32, 30, 54, 38); line(6, 96, 30, 74, 38); mouth(-1); break; case 'grin': c.fillStyle = '#fff'; pathRound(c, 42, 78, 44, 18, 8); c.fill(); c.strokeStyle = ink; c.lineWidth = 4; c.stroke(); line(3, 44, 87, 84, 87); break;
      case 'shades': c.fillStyle = '#101016'; pathRound(c, 24, 40, 36, 24, 7); c.fill(); pathRound(c, 68, 40, 36, 24, 7); c.fill(); line(5, 58, 46, 70, 46); c.fillStyle = 'rgba(255,255,255,.55)'; c.fillRect(30, 44, 12, 5); c.fillRect(74, 44, 12, 5); mouth(1, 16); break;
      case 'patch': c.fillStyle = '#16121a'; c.beginPath(); c.ellipse(84, 53, 17, 16, 0, 0, TAU); c.fill(); line(4, 14, 22, 110, 58); mouth(-1, 15); break; case 'scar': mouth(1, 14); c.strokeStyle = '#a02828'; c.lineWidth = 4; c.beginPath(); c.moveTo(74, 30); c.lineTo(96, 78); c.moveTo(78, 52); c.lineTo(94, 46); c.moveTo(82, 66); c.lineTo(98, 60); c.stroke(); break;
      case 'sleepy': mouth(1, 9); break; case 'mask': c.fillStyle = `#${darker(shirt, 0.35).toString(16).padStart(6, '0')}`; c.fillRect(0, 68, 128, 44); c.fillStyle = 'rgba(255,255,255,.75)'; c.fillRect(30, 88, 68, 3); break; default: mouth(1);
    }
  });
}

/** A whole champion, feet at 0, looking along +z. Named groups: `armR`, `armL`, `head`, `aura`. */
export function championModel(k: Shapes, c: Champion): THREE.Group {
  const o = new THREE.Group(), b = new THREE.Group(); o.add(b); b.name = 'body';
  const skin = dyeColor(c, 'skin'), hair = dyeColor(c, 'hair'), shirt = dyeColor(c, 'shirt'), pants = dyeColor(c, 'pants'), power = dyeColor(c, 'power');
  const mS = k.mat(skin, { rough: 0.55 }), mT = k.mat(shirt, { rough: 0.8 }), mP = k.mat(pants, { rough: 0.85 }), mH = k.mat(hair, { rough: 0.9 }), mHl = k.mat(lighter(hair, 0.2), { rough: 0.9 }), put = (to: THREE.Object3D, part: Part, ...m: THREE.Object3D[]): void => { for (const x of m) { tag(x, part); to.add(x); } };
  put(b, 'pants', k.box(0.96, 2, 0.98, mP, -0.5, 1, 0), k.box(0.96, 2, 0.98, mP, 0.5, 1, 0), k.box(0.98, 0.3, 1.06, k.mat(darker(pants), {}), -0.5, 0.15, 0.04), k.box(0.98, 0.3, 1.06, k.mat(darker(pants), {}), 0.5, 0.15, 0.04));
  put(b, 'shirt', k.box(2, 1.98, 1, mT, 0, 3, 0), k.box(2.03, 0.16, 1.03, k.mat(darker(shirt, 0.45)), 0, 2.08, 0));
  const head = new THREE.Group(); head.name = 'head'; b.add(head);
  put(head, 'skin', k.rod(0.66, 1.18, mS, 0, 4.62, 0, 0.66, 22), k.rod(0.4, 0.12, mS, 0, 5.26, 0));
  const face = new THREE.Mesh(k.geo('face', () => new THREE.CylinderGeometry(0.672, 0.672, 1.18, 20, 1, true, -0.95, 1.9)), new THREE.MeshStandardMaterial({ map: faceMap(k, c.look.face, shirt), transparent: true, roughness: 0.7 })); face.position.set(0, 4.62, 0); face.userData.own = true; put(head, 'skin', face);
  for (const s of [-1, 1]) {
    const arm = new THREE.Group(), held = c.weapon && (s > 0 || c.weapon.t === 'gauntlets' || (c.weapon.t === 'dagger' && c.weapon.gun)); arm.name = s > 0 ? 'armR' : 'armL'; arm.position.set(-s * 1.5, 3.85, 0); b.add(arm);
    put(arm, 'shirt', k.box(0.96, 0.75, 0.98, mT, 0, -0.23, 0)); put(arm, 'skin', k.box(0.92, 0.85, 0.94, mS, 0, -1, 0)); put(arm, 'power', k.box(0.96, 0.42, 0.98, k.mat(mixed(skin, power, 0.35), { rough: 0.5, glow: power, glowK: 0.22 }), 0, -1.62, 0));
    if (held && c.weapon) { arm.rotation.x = -0.95; const w = weaponModel(k, c.weapon); w.position.set(0, -1.65, 0.1); w.rotation.set(1.05, 0, c.weapon.t === 'bow' ? Math.PI / 2 : 0.5, 'ZXY'); if (c.weapon.t === 'gauntlets' && !c.weapon.gun) w.rotation.x = 1.57; put(arm, 'weapon', w); }
  }
  if (!c.armor.helm) {
    const m: THREE.Object3D[] = [], cap = (): void => { m.push(k.rod(0.72, 0.36, mH, 0, 5.2, 0, 0.62, 20), k.box(1.3, 0.75, 0.4, mH, 0, 4.86, -0.5)); };
    switch (c.look.hair) {
      case 'short': cap(); m.push(k.box(1.1, 0.24, 0.3, mHl, 0.1, 5.14, 0.55)); break; case 'spiky': cap(); for (let i = 0; i < 9; i++) { const a = (i / 8) * TAU, q = k.cone(0.24, 0.85, i % 2 ? mHl : mH, Math.cos(a) * (i < 8 ? 0.45 : 0), 5.6, Math.sin(a) * (i < 8 ? 0.45 : 0)); q.rotation.set(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5); m.push(q); } break;
      case 'long': cap(); m.push(k.box(1.45, 1.9, 0.4, mH, 0, 4.3, -0.62), k.box(0.26, 1.5, 0.8, mHl, -0.74, 4.5, -0.15), k.box(0.26, 1.5, 0.8, mHl, 0.74, 4.5, -0.15)); break; case 'bun': cap(); m.push(k.ball(0.42, mHl, 0, 5.6, -0.25)); break;
      case 'mohawk': for (let i = 0; i < 6; i++) m.push(k.cone(0.26, 1.15 - Math.abs(i - 2) * 0.12, i % 2 ? mHl : mH, 0, 5.65 - Math.max(0, i - 3) * 0.24, 0.5 - i * 0.26)); break;
      case 'curly': for (let i = 0; i < 16; i++) { const h = 0.95 - i * 0.07, a = i * 2.4, q = Math.sqrt(Math.max(0, 1 - h * h)) * 0.62; const z = Math.sin(a) * q; m.push(k.ball(0.3, i % 2 ? mH : mHl, Math.cos(a) * q, 4.98 + h * 0.5, z > 0.35 ? 0.35 : z, 9)); } break;
      case 'crown': { const gold = k.mat(0xffc838, { rough: 0.25, metal: 0.8 }); m.push(k.rod(0.7, 0.32, gold, 0, 5.32, 0, 0.74, 10)); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; m.push(k.cone(0.2, 0.5, gold, Math.cos(a) * 0.62, 5.7, Math.sin(a) * 0.62), k.ball(0.09, k.mat(i % 2 ? 0xe03050 : 0x50a0ff, { glow: i % 2 ? 0xe03050 : 0x50a0ff, glowK: 0.5 }), Math.cos(a) * 0.72, 5.34, Math.sin(a) * 0.72, 8)); } break; }
    }
    put(head, 'hair', ...m);
  }
  for (const s of ['helm', 'chest', 'legs', 'boots'] as const) { const g = c.armor[s]; if (g) put(s === 'helm' ? head : b, s, ...armorPieces(k, g)); }
  if (c.look.aura) { const a = auraModel(k, c.look.aura, power); a.name = 'aura'; o.add(a); }
  const z = SIZES[c.size].scale * (TRAIT_MAP.get(c.trait)?.scale ?? 1) * c.p.reduce((n, id) => n * (POTION_MAP.get(id)?.scale ?? 1), 1); o.scale.setScalar(STUD * Math.max(0.62, Math.min(1.65, z)));
  return o;
}

/** Bits that drift round a body. `spinAura` moves them. */
function auraModel(k: Shapes, id: string, color: number): THREE.Group {
  const o = new THREE.Group(), lit = lighter(color, 0.4), glow = k.mat(id === 'smoke' ? 0x5a5060 : color, { add: id !== 'smoke', alpha: id === 'smoke' ? 0.3 : 0.7, ...(id === 'smoke' ? { rough: 1 } : {}) }); o.userData.sort = id;
  if (id === 'halo') { const h = k.loop(0.75, 0.09, k.mat(lit, { glow: color, glowK: 1.5 }), TAU, 0, 6.2, 0); h.rotation.x = Math.PI / 2; h.castShadow = false; o.add(h); return o; }
  if (id === 'glow') { for (const r of [2.2, 2.9]) { const b = k.ball(r, k.mat(color, { add: true, alpha: 0.09 }), 0, 3, 0, 20); b.castShadow = b.receiveShadow = false; o.add(b); } return o; }
  for (let i = 0; i < 16; i++) { const s = id === 'smoke' ? 0.5 : id === 'flame' ? 0.42 : 0.16, m = id === 'flame' ? k.cone(s * 0.6, s * 2.4, glow) : id === 'petal' ? k.box(0.34, 0.03, 0.18, k.mat(i % 2 ? color : lit, { rough: 0.6 })) : id === 'spark' ? k.box(0.05, 0.9, 0.05, k.mat(lit, { add: true, alpha: 0.9 })) : k.ball(s, glow, 0, 0, 0, 7); m.castShadow = m.receiveShadow = false; m.userData.i = i; o.add(m); }
  return o;
}
export function spinAura(o: THREE.Object3D, t: number): void {
  const a = o.getObjectByName('aura'); if (!a) return; const id = a.userData.sort as string;
  if (id === 'halo') { a.position.y = Math.sin(t * 2) * 0.1; return; } if (id === 'glow') { a.scale.setScalar(1 + Math.sin(t * 2.5) * 0.04); return; }
  for (const m of a.children) {
    const i = m.userData.i as number, f = (t * (id === 'petal' ? 0.18 : id === 'flame' ? 0.9 : 0.4) + i * 0.137) % 1, w = i * 2.4 + (id === 'stars' ? t * 0.8 : id === 'petal' ? f * 5 : 0);
    if (id === 'spark') { const n = Math.floor(t * 12) + i * 7, r = (q: number): number => (((Math.sin((n + q) * 91.7) * 4371.3) % 1) + 1) % 1; m.visible = r(0) > 0.6; m.position.set((r(1) - 0.5) * 4, r(2) * 5.5, (r(3) - 0.5) * 3); m.rotation.set(r(4) * 3, 0, r(5) * 3); continue; }
    const d = id === 'flame' ? 1.4 - f * 0.5 : id === 'stars' ? 2.2 : 1.8; m.position.set(Math.cos(w) * d, id === 'petal' ? 6 - f * 6 : id === 'stars' ? 3 + Math.sin(w * 2 + i) * 2 : f * 5.5, Math.sin(w) * d); const q = id === 'stars' ? 1 : Math.sin(f * Math.PI); m.scale.setScalar(Math.max(0.001, q) * (id === 'smoke' ? 0.55 : id === 'stars' ? 0.13 : id === 'flame' ? 1 : id === 'petal' ? 1 : 0.16)); if (id === 'petal') { m.scale.set(0.34 * q + 0.001, 0.03, 0.18 * q + 0.001); m.rotation.set(t * 2 + i, i, t + i); }
  }
}

/** A chunk of ore: a rock with its metal showing. */
export function oreModel(k: Shapes, id: string): THREE.Group {
  const o = new THREE.Group(), d = ORE_MAP.get(id)!, seed = id.charCodeAt(0) + id.length * 7, m = k.mat(d.color, { rough: d.rough ?? 0.35, metal: (d.rough ?? 0) > 0.8 ? 0.05 : 0.65, flat: true, ...(d.glow !== undefined ? { glow: d.glow, glowK: 0.45 } : {}) });
  const rock = new THREE.Mesh(k.geo('rock', () => new THREE.DodecahedronGeometry(1, 0)), k.mat(mixed(darker(d.color, 0.55), 0x4a4038, 0.5), { rough: 1, flat: true })); shade(rock); rock.scale.set(0.062, 0.048, 0.056); rock.position.y = 0.045; o.add(rock);
  for (let i = 0; i < 6; i++) { const a = i * 1.9 + seed, c = shade(new THREE.Mesh(k.geo('gem', () => new THREE.OctahedronGeometry(1, 0)), m)); c.scale.set(0.022, 0.034 + (i % 3) * 0.008, 0.022); c.position.set(Math.cos(a) * 0.04, 0.055 + (i % 2) * 0.026, Math.sin(a) * 0.036); c.rotation.set(Math.sin(a) * 0.9, a, -Math.cos(a) * 0.9); o.add(c); }
  return o;
}
export function woodModel(k: Shapes, id: string): THREE.Group {
  const o = new THREE.Group(), d = WOOD_MAP.get(id)!, ends = k.mat(lighter(d.color, 0.35), { rough: 0.9, map: k.map('rings', 64, 64, (c) => { c.fillStyle = '#fff'; c.fillRect(0, 0, 64, 64); c.strokeStyle = 'rgba(70,40,20,.55)'; c.lineWidth = 2; for (let r = 4; r < 32; r += 5) { c.beginPath(); c.arc(32, 32, r, 0, TAU); c.stroke(); } }) }), bark = k.mat(d.color, { rough: 0.95, ...(d.glow !== undefined ? { glow: d.glow, glowK: 0.4 } : {}) });
  const log = shade(new THREE.Mesh(k.geo('log', () => new THREE.CylinderGeometry(0.036, 0.04, 0.26, 11)), [bark, ends, ends])); log.rotation.z = Math.PI / 2; log.position.y = 0.04; o.add(log);
  const twig = k.rod(0.009, 0.07, bark, 0.05, 0.085, 0, 0.006, 6); twig.rotation.z = -0.5; o.add(twig); if (d.glow !== undefined) for (let i = 0; i < 4; i++) o.add(k.ball(0.007, k.mat(d.glow, { glow: d.glow, glowK: 2 }), -0.09 + i * 0.055, 0.077, 0.01, 6));
  return o;
}
export function bottleModel(k: Shapes, color: number, sort: 'base' | 'gear' | 'dye' | 'look'): THREE.Group {
  const o = new THREE.Group(), glass = k.mat(0xdfeee8, { rough: 0.1, alpha: 0.32 }), juice = k.mat(color, { rough: 0.3, glow: color, glowK: 0.4 }), cork = k.mat(0x8a5c34);
  if (sort === 'base') o.add(k.ball(0.036, juice, 0, 0.036, 0), k.ball(0.041, glass, 0, 0.04, 0), k.rod(0.013, 0.05, glass, 0, 0.095, 0), k.rod(0.014, 0.02, cork, 0, 0.125, 0));
  else if (sort === 'gear') o.add(k.box(0.05, 0.062, 0.05, juice, 0, 0.034, 0), k.box(0.06, 0.08, 0.06, glass, 0, 0.041, 0), k.rod(0.012, 0.035, glass, 0, 0.097, 0), k.rod(0.015, 0.02, k.mat(0x9a9aa4, { metal: 0.7 }), 0, 0.12, 0));
  else if (sort === 'dye') o.add(k.rod(0.026, 0.05, juice, 0, 0.028, 0), k.rod(0.031, 0.066, glass, 0, 0.034, 0), k.rod(0.026, 0.02, juice, 0, 0.077, 0));
  else o.add(k.cone(0.042, 0.085, juice, 0, 0.044, 0, 18), k.cone(0.05, 0.115, glass, 0, 0.056, 0, 18), k.rod(0.012, 0.04, glass, 0, 0.11, 0), k.ball(0.016, k.mat(0xffd34a, { metal: 0.6, rough: 0.3 }), 0, 0.135, 0));
  return o;
}
export function bookModel(k: Shapes, color: number, sign: string, lit: boolean): THREE.Group {
  const o = new THREE.Group(), cover = k.mat(color, { rough: 0.7, ...(lit ? { glow: color, glowK: 0.25 } : {}) }), front = k.mat(0xffffff, { rough: 0.7, map: k.map(`book${sign}${color}`, 96, 128, (c) => { c.fillStyle = `#${color.toString(16).padStart(6, '0')}`; c.fillRect(0, 0, 96, 128); c.strokeStyle = lit ? '#ffd34a' : 'rgba(0,0,0,.35)'; c.lineWidth = 4; c.strokeRect(8, 8, 80, 112); c.font = 'bold 48px serif'; c.textAlign = 'center'; c.fillStyle = lit ? '#ffe89a' : 'rgba(0,0,0,.4)'; c.fillText(sign, 48, 80); }) });
  // Lying flat, front cover up, its foot towards you.
  o.add(k.box(0.2, 0.032, 0.27, k.mat(0xe8dcc0, { rough: 1 }), 0.004, 0.025, 0), k.box(0.215, 0.008, 0.29, cover, 0, 0.005, 0), k.box(0.215, 0.008, 0.29, [cover, cover, front, cover, cover, cover], 0, 0.045, 0), k.box(0.012, 0.045, 0.29, cover, -0.105, 0.025, 0));
  return o;
}
/** A slab of fired sand with the shape pressed into it. */
export function moldModel(k: Shapes, id: string): THREE.Group {
  const o = new THREE.Group(), sand = k.mat(0xb08a58, { rough: 1 }), g = { t: id, m: Array.from({ length: oreNeeded(id) }, () => 'basalt') } as Gear, shape = new THREE.Group();
  o.add(k.box(0.24, 0.035, 0.16, sand, 0, 0.018, 0)); for (const [w, d, x, z] of [[0.24, 0.02, 0, 0.07], [0.24, 0.02, 0, -0.07], [0.02, 0.16, 0.11, 0], [0.02, 0.16, -0.11, 0]]) o.add(k.box(w, 0.02, d, k.mat(0x8a6a40, { rough: 1 }), x, 0.043, z));
  if (WEAPON_MAP.has(id)) { shape.add(weaponModel(k, g, false)); shape.rotation.set(0, 0, 0); } else shape.add(...armorPieces(k, g));
  const box = new THREE.Box3().setFromObject(shape), at = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3()), lay = new THREE.Group(), fit = Math.min(0.17 / Math.max(s.y, 0.1), 0.1 / Math.max(s.x, 0.1)); shape.position.sub(at); lay.add(shape); lay.rotation.set(-Math.PI / 2, 0, -Math.PI / 2, 'ZYX'); lay.scale.set(fit, fit, 0.012 / Math.max(0.3, s.z)); lay.rotation.set(Math.PI / 2, 0, Math.PI / 2, 'YXZ'); lay.position.y = 0.042; o.add(lay); return o;
}

/** Any loose thing, standing on 0. */
export function looseModel(k: Shapes, it: Loose): THREE.Group {
  if (it.k === 'base') return championModel(k, it.c);
  if (it.k === 'ore') return oreModel(k, it.id);
  if (it.k === 'wood') return woodModel(k, it.id);
  const o = new THREE.Group(), isWeapon = WEAPON_MAP.has(it.g.t), m = new THREE.Group(); if (isWeapon) m.add(weaponModel(k, it.g, it.k === 'head')); else m.add(...armorPieces(k, it.g));
  const box = new THREE.Box3().setFromObject(m), at = box.getCenter(new THREE.Vector3()); m.position.sub(at); const turn = new THREE.Group(); turn.add(m); o.add(turn);
  // Weapons lie down along the counter; armor stands.
  if (isWeapon) turn.rotation.set(-Math.PI / 2, 0, Math.PI / 2, 'YXZ'); turn.scale.setScalar(STUD * (isWeapon ? 0.95 : 1));
  const low = new THREE.Box3().setFromObject(turn); turn.position.y = -low.min.y; return o;
}
/** Shapes are shared, but a face's material is its own. */
export function drop(o: THREE.Object3D): void { o.removeFromParent(); o.traverse((q) => { if (q.userData.own) ((q as THREE.Mesh).material as THREE.Material).dispose(); }); }
