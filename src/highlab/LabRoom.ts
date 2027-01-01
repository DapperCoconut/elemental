import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { bookModel, bottleModel, darker, drop, lighter, looseModel, moldModel, oreModel, Shapes, spinAura } from './LabModels';
import type { Loose } from './LabSave';
import { DYES, LOOK_BOTTLE, LOOK_SORTS, POTIONS } from './Parts';
import { MOD_DRAWERS, TECH_DRAWERS } from './Techniques';

/**
 * The High Lab itself: the golden room, its machines, and the things lying about in it, drawn by three.js onto a canvas of
 * its own that `HighLabScene` lays under the game's. It knows where everything is and what the mouse is over; what
 * touching a thing does is the scene's business. Distances are metres; the player stands at the origin, facing -z.
 *
 * Whatever can be touched carries an id: `altar mine forest` (their buttons), `drawer`, `mold`, `melt`, `tray`, `pad`,
 * `tech:n` / `mod:n` (the little drawers), `podium`, `slots`, `bin`, `rune`, `tv`, `door:n`, `book:dup`, `pot:id`, `item:n`.
 */
export type V3 = [number, number, number];
export const EYE = 1.62, TOP = 0.95, HALF = 2.6, LIP = 1.9;
/** Where a thing stands when it is given to one of these. */
export const SPOT = { podium: [0, 1.1, -2.2], altar: [2.24, 1.07, -1.25], pad: [-2.22, 1.03, 0.75], rune: [0, 0.97, 2.2], mold: [-2.07, 0.99, -0.5], tray: [-2.05, 0.99, -1.62], mine: [2.04, 1, 0.24], forest: [2.04, 1, 1.52] } as const satisfies Record<string, V3>;
/** Machines a loose thing cannot lie in: x0, z0, x1, z1. */
const SOLID: readonly [number, number, number, number][] = [[2.18, -0.42, 2.6, 0.5], [2.18, 0.85, 2.6, 1.85], [-2.6, -1.45, -2.2, -0.62], [-1.9, 2.24, -0.55, 2.6], [0.55, 2.24, 1.9, 2.6], [1.28, -2.5, 1.72, -2.02]];
const GOLD = 0xc8922c, BRASS = 0x8c6420, GRIME = 0x2a1e10;

export interface Hit { id: string; part: string; point: THREE.Vector3; up: boolean }
interface Item { root: THREE.Group; to: THREE.Vector3; held: boolean; vy: number; born: number; spin: boolean }

const hash = (n: number): number => (((Math.sin(n * 127.1) * 43758.5) % 1) + 1) % 1;

export class LabRoom {
  readonly canvas: HTMLCanvasElement;
  yaw = 0; pitch = -0.16;
  private readonly gl: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly eye = new THREE.PerspectiveCamera(64, 1.5, 0.05, 20);
  private readonly k = new Shapes();
  private readonly solid = new THREE.Group();
  private readonly loose = new THREE.Group();
  private readonly ray = new THREE.Raycaster();
  private readonly things = new Map<string, THREE.Object3D>();
  private readonly items = new Map<number, Item>();
  private readonly home = new Map<string, { p: THREE.Vector3; r: THREE.Euler }>();
  private readonly halo: THREE.Sprite;
  private readonly glow: THREE.Texture;
  private readonly specks: { s: THREE.Sprite; v: THREE.Vector3; t: number; life: number; fall: number }[] = [];
  private readonly lamps: Record<'main' | 'forge' | 'pad' | 'rune' | 'tv' | 'altar', THREE.PointLight | THREE.SpotLight>;
  private env: THREE.WebGLRenderTarget | null = null;
  private t = 0;
  private busy: Partial<Record<string, number>> = {};
  private readonly dips = new Map<string, number>();
  private slide = 0; private slideTo = 0;
  private flash = 0;
  private spinner = 0;
  private readonly moldRoot = new THREE.Group();
  private readonly meltRoot = new THREE.Group();
  private tvMap!: THREE.CanvasTexture; private slotMap!: THREE.CanvasTexture;

  constructor(w: number, h: number) {
    this.canvas = document.createElement('canvas'); this.canvas.width = w; this.canvas.height = h;
    this.gl = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    this.gl.setPixelRatio(1); this.gl.setSize(w, h, false); this.gl.shadowMap.enabled = true; this.gl.shadowMap.type = THREE.PCFShadowMap; this.gl.toneMapping = THREE.ACESFilmicToneMapping; this.gl.toneMappingExposure = 1.02;
    this.eye.aspect = w / h; this.eye.updateProjectionMatrix(); this.eye.position.set(0, EYE, 0); this.eye.rotation.order = 'YXZ';
    this.scene.background = new THREE.Color(0x0a0704); this.scene.fog = new THREE.Fog(0x140d05, 2.6, 7);
    const pm = new THREE.PMREMGenerator(this.gl), room = new RoomEnvironment(); this.env = pm.fromScene(room, 0.05); this.scene.environment = this.env.texture; this.scene.environmentIntensity = 0.24; room.dispose(); pm.dispose();
    this.glow = this.k.map('glow', 64, 64, (c) => { const g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); });
    this.halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glow, color: 0xffe08a, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false })); this.halo.visible = false; this.halo.raycast = () => undefined;
    this.scene.add(this.solid, this.loose, this.halo);
    this.scene.add(new THREE.HemisphereLight(0xffdca0, 0x2a1808, 0.55));
    const main = new THREE.SpotLight(0xffcf88, 15, 9, 0.95, 0.7, 1.6); main.position.set(0, 3, -0.35); main.target.position.set(0, 1, -2.1); main.castShadow = true; main.shadow.mapSize.set(1024, 1024); main.shadow.bias = -0.002; main.shadow.radius = 3; this.scene.add(main, main.target);
    const point = (c: number, n: number, x: number, y: number, z: number, far = 4): THREE.PointLight => { const l = new THREE.PointLight(c, n, far, 1.8); l.position.set(x, y, z); this.scene.add(l); return l; };
    this.lamps = { main, forge: point(0xff7a28, 3.4, -1.95, 1.35, -1.05), pad: point(0x58d8ff, 1.6, -1.95, 1.6, 0.75), rune: point(0xb070ff, 1.5, 0, 1.4, 1.95), tv: point(0x90c8ff, 1.1, 0, 2.1, 2.1), altar: point(0xffd860, 1.8, 1.95, 1.9, -1.25) };
    point(0xffc070, 4.5, 0.4, 2.7, 0.9, 6);
    this.build();
  }

  // ── The room ─────────────────────────────────────────────────────────────

  private touch(id: string, o: THREE.Object3D, to: THREE.Object3D = this.solid): THREE.Object3D { o.userData.id = id; this.things.set(id, o); to.add(o); return o; }
  private group(id: string | null, x: number, y: number, z: number, turn: number, ...m: THREE.Object3D[]): THREE.Group { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = turn; g.add(...m); if (id) this.touch(id, g); else this.solid.add(g); return g; }

  private build(): void {
    const k = this.k, dirt = (c: CanvasRenderingContext2D, w: number, h: number, n: number, seed: number): void => {
      for (let i = 0; i < n; i++) { const a = hash(seed + i), b = hash(seed + i * 1.7 + 9), r = 3 + hash(i + seed * 3) * 40; const g = c.createRadialGradient(a * w, b * h, 0, a * w, b * h, r); g.addColorStop(0, `rgba(26,14,4,${0.08 + hash(i * 5 + seed) * 0.2})`); g.addColorStop(1, 'rgba(26,14,4,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); }
      for (let i = 0; i < n * 0.6; i++) { const x = hash(seed * 2 + i) * w, y = hash(seed + i * 3) * h * 0.8, l = 20 + hash(i + 4) * h * 0.5, g = c.createLinearGradient(0, y, 0, y + l); g.addColorStop(0, `rgba(22,12,4,${0.12 + hash(i) * 0.3})`); g.addColorStop(1, 'rgba(22,12,4,0)'); c.fillStyle = g; c.fillRect(x, y, 1 + hash(i * 7) * 5, l); }
      for (let i = 0; i < 700; i++) { c.fillStyle = hash(i + seed) > 0.5 ? 'rgba(255,230,160,.05)' : 'rgba(0,0,0,.09)'; c.fillRect(hash(i * 1.3 + seed) * w, hash(i * 2.9 + seed) * h, 2, 2); }
    };
    const wall = k.map('wall', 1024, 512, (c, w, h) => {
      const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#6e4f1a'); g.addColorStop(0.45, '#a87a2a'); g.addColorStop(1, '#5a3e14'); c.fillStyle = g; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) { const x = i * 256, y = j * 256; c.strokeStyle = 'rgba(30,16,4,.8)'; c.lineWidth = 7; c.strokeRect(x + 3, y + 3, 250, 250); c.strokeStyle = 'rgba(255,220,130,.28)'; c.lineWidth = 2; c.strokeRect(x + 10, y + 10, 236, 236); c.strokeStyle = 'rgba(50,28,8,.5)'; c.lineWidth = 3; c.strokeRect(x + 38, y + 38, 180, 180); for (const [a, b] of [[20, 20], [236, 20], [20, 236], [236, 236]]) { c.fillStyle = '#3a240a'; c.beginPath(); c.arc(x + a, y + b, 6, 0, 7); c.fill(); c.fillStyle = '#e0b050'; c.beginPath(); c.arc(x + a - 1.4, y + b - 1.4, 3.4, 0, 7); c.fill(); } }
      dirt(c, w, h, 90, 3);
    });
    const floor = k.map('floor', 512, 512, (c, w, h) => { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { c.fillStyle = (i + j) % 2 ? '#4a3414' : '#221a12'; c.fillRect(i * 128, j * 128, 128, 128); c.strokeStyle = 'rgba(0,0,0,.6)'; c.lineWidth = 4; c.strokeRect(i * 128, j * 128, 128, 128); } dirt(c, w, h, 60, 11); });
    const top = k.map('top', 512, 128, (c, w, h) => { c.fillStyle = '#3c2c1c'; c.fillRect(0, 0, w, h); for (let i = 0; i < 40; i++) { c.fillStyle = `rgba(${hash(i) > 0.5 ? '120,84,44' : '12,8,4'},.2)`; c.fillRect(0, hash(i * 3) * h, w, 1 + hash(i) * 3); } dirt(c, w, h, 26, 5); });
    const door = k.map('door', 256, 256, (c, w, h) => { const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#94691f'); g.addColorStop(1, '#5a3d12'); c.fillStyle = g; c.fillRect(0, 0, w, h); c.strokeStyle = '#2a1a08'; c.lineWidth = 8; c.strokeRect(4, 4, 248, 248); c.strokeStyle = 'rgba(255,214,120,.4)'; c.lineWidth = 3; c.strokeRect(26, 26, 204, 204); dirt(c, w, h, 34, 21); });
    const mWall = k.mat(0xffffff, { map: wall, rough: 0.52, metal: 0.42 }), mTop = k.mat(0xffffff, { map: top, rough: 0.6 }), mDoor = k.mat(0xffffff, { map: door, rough: 0.5, metal: 0.45 }), gold = k.mat(GOLD, { rough: 0.35, metal: 0.75 }), brass = k.mat(BRASS, { rough: 0.5, metal: 0.65 }), dark = k.mat(GRIME, { rough: 0.8, metal: 0.2 }), iron = k.mat(0x34302e, { rough: 0.6, metal: 0.6 });
    const plane = (w: number, h: number, m: THREE.Material, x: number, y: number, z: number, rx: number, ry: number): void => { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); p.position.set(x, y, z); p.rotation.set(rx, ry, 0, 'YXZ'); p.receiveShadow = true; p.userData.bare = true; this.solid.add(p); };
    const H = 3.15, W = HALF * 2; plane(W, H, mWall, 0, H / 2, -HALF, 0, 0); plane(W, H, mWall, 0, H / 2, HALF, 0, Math.PI); plane(W, H, mWall, HALF, H / 2, 0, 0, -Math.PI / 2); plane(W, H, mWall, -HALF, H / 2, 0, 0, Math.PI / 2);
    plane(W, W, k.mat(0xffffff, { map: floor, rough: 0.45, metal: 0.2 }), 0, 0, 0, -Math.PI / 2, 0); plane(W, W, k.mat(0x3a2a14, { rough: 0.95 }), 0, H, 0, Math.PI / 2, 0);

    // Cabinets all the way round, a wooden top over them, and a wall shelf above with old things on it.
    let doors = 0;
    for (let side = 0; side < 4; side++) {
      const s = new THREE.Group(); s.rotation.y = -side * Math.PI / 2; this.solid.add(s); // 0 front, 1 right, 2 back, 3 left
      s.add(k.box(W, 0.07, 0.72, mTop, 0, TOP - 0.035, -2.25), k.box(W, 0.045, 0.03, gold, 0, TOP - 0.045, -LIP + 0.005), k.box(W, TOP - 0.13, 0.62, dark, 0, (TOP - 0.1) / 2 + 0.03, -2.28), k.box(W, 0.08, 0.66, iron, 0, 0.04, -2.26));
      for (let i = 0; i < 4; i++) {
        const x = -1.425 + i * 0.95; if (side === 3 && (i === 0 || i === 1)) continue; // The training drawers are here instead.
        const d = new THREE.Group(); d.position.set(x, 0.46, -1.965); d.add(k.box(0.9, 0.7, 0.03, mDoor), k.box(0.11, 0.15, 0.03, gold, 0, 0.06, 0.02), k.rod(0.016, 0.02, dark, 0, 0.085, 0.032), k.box(0.012, 0.045, 0.02, dark, 0, 0.055, 0.032)); d.children[2].rotation.x = Math.PI / 2; this.touch(`door:${doors++}`, d, s);
      }
      if (side !== 2) { s.add(k.box(4.2, 0.05, 0.3, mTop, 0, 2.18, -2.44), k.box(4.2, 0.03, 0.02, gold, 0, 2.18, -2.29)); for (const x of [-1.9, -0.6, 0.6, 1.9]) s.add(k.box(0.05, 0.2, 0.22, brass, x, 2.06, -2.48)); this.clutter(s, side); }
      for (const x of [-1, 1]) s.add(k.box(0.12, H, 0.12, brass, x * (HALF - 0.04), H / 2, -HALF + 0.04));
      const pipe = k.rod(0.05, W, brass, 0, 2.86, -2.5); pipe.rotation.z = Math.PI / 2; s.add(pipe); for (const x of [-1.6, 0.2, 1.7]) { const c = k.rod(0.075, 0.09, iron, x, 2.86, -2.5); c.rotation.z = Math.PI / 2; s.add(c); }
    }
    // The lamp over everything.
    this.group(null, 0, 2.86, -0.35, 0, k.rod(0.012, 0.5, iron, 0, 0.2, 0), k.rod(0.26, 0.17, brass, 0, -0.06, 0, 0.07, 20), k.ball(0.075, k.mat(0xfff0c0, { glow: 0xffe0a0, glowK: 3 }), 0, -0.13, 0));

    this.front(gold, brass, iron, dark); this.right(gold, brass, iron); this.left(gold, brass, iron, dark, mTop); this.behind(gold, brass, iron, mTop);
  }

  private sign(text: string, x: number, y: number, z: number, turn: number, w = 0.42): void {
    const p = this.k.box(w, 0.075, 0.012, this.k.mat(0xffffff, { rough: 0.5, metal: 0.3, map: this.k.map(`sign${text}`, 256, 46, (c) => { c.fillStyle = '#2a1a08'; c.fillRect(0, 0, 256, 46); c.strokeStyle = '#c8922c'; c.lineWidth = 4; c.strokeRect(3, 3, 250, 40); c.fillStyle = '#ffe0a0'; c.font = 'bold 27px "Trebuchet MS", sans-serif'; c.textAlign = 'center'; c.fillText(text, 128, 33, 236); }) }), x, y, z); p.rotation.y = turn; this.solid.add(p);
  }
  private button(id: string, x: number, y: number, z: number, color: number, r: number): void {
    const cap = this.k.rod(r, 0.045, this.k.mat(color, { rough: 0.35, glow: color, glowK: 0.55 }), 0, 0.045, 0, r * 0.9, 24); cap.name = 'cap'; this.group(id, x, y, z, 0, this.k.rod(r * 1.3, 0.035, this.k.mat(0x1c1610, { rough: 0.6, metal: 0.5 }), 0, 0.015, 0, r * 1.22, 24), cap);
  }

  /** Jars, skulls of machines, dead bulbs: what gathers on a shelf nobody dusts. */
  private clutter(s: THREE.Group, side: number): void {
    const k = this.k;
    for (let i = 0; i < 13; i++) {
      const x = -1.95 + i * 0.325 + (hash(i + side * 31) - 0.5) * 0.1, q = hash(i * 7 + side * 13), c = [0x7a5a2a, 0x5a6a50, 0x6a3a28, 0x3a4a5a, 0x8a7a5a][Math.floor(hash(i * 3 + side) * 5)], g = new THREE.Group(); g.position.set(x, 2.205, -2.42); g.rotation.y = q * 6;
      if (q < 0.28) g.add(k.rod(0.05, 0.13, k.mat(0xcfe0d0, { alpha: 0.35, rough: 0.1 }), 0, 0.065, 0), k.rod(0.043, 0.07, k.mat(c, { rough: 0.4 }), 0, 0.037, 0), k.rod(0.053, 0.02, k.mat(BRASS, { metal: 0.7, rough: 0.4 }), 0, 0.138, 0)); else if (q < 0.45) g.add(k.box(0.17, 0.12, 0.13, k.mat(c, { rough: 0.9 }), 0, 0.06, 0), k.box(0.18, 0.02, 0.14, k.mat(darker(c)), 0, 0.12, 0)); else if (q < 0.6) { const w = k.loop(0.07, 0.016, k.mat(BRASS, { metal: 0.7, rough: 0.5 }), 6.283, 0, 0.09, 0); g.add(w); for (let j = 0; j < 8; j++) g.add(k.box(0.025, 0.025, 0.025, w.material as THREE.Material, Math.cos(j * 0.785) * 0.09, 0.09 + Math.sin(j * 0.785) * 0.09, 0)); }
      else if (q < 0.78) for (let j = 0; j < 3; j++) g.add(k.box(0.17 - j * 0.02, 0.03, 0.12, k.mat([c, 0x5a2a20, 0x2a3a4a][j], { rough: 0.9 }), 0, 0.016 + j * 0.031, 0)); else g.add(k.rod(0.018, 0.14, k.mat(0xe8dcc0), 0, 0.07, 0), k.rod(0.05, 0.015, k.mat(BRASS, { metal: 0.6 }), 0, 0.008, 0), k.cone(0.009, 0.03, k.mat(0xffb040, { glow: 0xffa030, glowK: 2.4 }), 0, 0.158, 0, 8));
      s.add(g);
    }
  }

  private front(gold: THREE.Material, brass: THREE.Material, iron: THREE.Material, dark: THREE.Material): void {
    const k = this.k, step = k.loop(0.245, 0.01, k.mat(0xffe8a0, { glow: 0xffd060, glowK: 1.7 }), 6.283, 0, 0.138, 0); step.rotation.x = Math.PI / 2; step.name = 'ring';
    this.group('podium', 0, TOP, -2.2, 0, k.rod(0.31, 0.06, brass, 0, 0.03, 0, 0.3, 30), k.rod(0.28, 0.09, gold, 0, 0.1, 0, 0.265, 30), step);
    this.sign('PODIUM', 0, TOP - 0.045, -1.878, 0);
    this.slotMap = new THREE.CanvasTexture(Object.assign(document.createElement('canvas'), { width: 512, height: 192 })); this.slotMap.colorSpace = THREE.SRGBColorSpace;
    const scr = new THREE.MeshStandardMaterial({ map: this.slotMap, emissive: 0xffffff, emissiveMap: this.slotMap, emissiveIntensity: 0.75, roughness: 1 });
    this.group('slots', -1.32, 1.42, -2.5, 0.1, k.box(1, 0.5, 0.08, iron), k.box(0.92, 0.42, 0.02, scr, 0, 0, 0.042), k.box(0.06, 0.24, 0.05, brass, -0.3, -0.34, 0), k.box(0.06, 0.24, 0.05, brass, 0.3, -0.34, 0)); this.sign('SAVED CHAMPIONS', -1.32, 1.74, -2.49, 0.1, 0.62);
    // The scrap chute: a dark mouth with teeth.
    const teeth = [...Array(5)].map((_, i) => { const c = k.cone(0.035, 0.07, k.mat(0xd8cba8), -0.13 + i * 0.065, 0.33, 0.1, 4); c.rotation.x = Math.PI; return c; });
    this.group('bin', 1.5, TOP, -2.26, -0.1, k.box(0.44, 0.42, 0.42, iron, 0, 0.21, 0), k.box(0.46, 0.04, 0.44, brass, 0, 0.43, 0), k.box(0.34, 0.24, 0.02, dark, 0, 0.24, 0.205), k.box(0.3, 0.2, 0.024, k.mat(0x080402, { glow: 0x601808, glowK: 0.6 }), 0, 0.24, 0.206), ...teeth.map((c) => { c.position.z = 0.22; return c; })); this.sign('SCRAP', 1.5, TOP + 0.52, -2.24, -0.1, 0.3);
  }

  private right(gold: THREE.Material, brass: THREE.Material, iron: THREE.Material): void {
    const k = this.k, stone = k.mat(0x6a5a44, { rough: 0.95 }), T = -Math.PI / 2;
    // The altar: steps, two horns and a sun.
    const sun = k.loop(0.17, 0.02, k.mat(0xffe070, { glow: 0xffd040, glowK: 1.4 }), 6.283, 0, 0.92, -0.17); sun.name = 'sun';
    const horn = (s: number): THREE.Mesh => k.rod(0.035, 0.85, gold, s * 0.34, 0.46, -0.17, 0.02);
    this.group(null, 2.24, TOP, -1.25, T, k.box(0.86, 0.06, 0.64, stone, 0, 0.03, 0), k.box(0.68, 0.06, 0.5, stone, 0, 0.09, -0.02), horn(-1), horn(1), k.box(0.74, 0.05, 0.06, gold, 0, 0.9, -0.17), sun, k.ball(0.04, gold, -0.34, 0.92, -0.17), k.ball(0.04, gold, 0.34, 0.92, -0.17)).name = 'altarRoot';
    this.button('altar', 1.99, TOP, -0.68, 0xffd020, 0.1); this.sign('ALTAR', LIP - 0.022, TOP - 0.045, -1.25, T);
    // The mine: a hill with a mouth, rails, and a drill in it.
    const hill = [...Array(11)].map((_, i) => { const r = 0.1 + hash(i + 3) * 0.12, b = new THREE.Mesh(k.geo('rock', () => new THREE.DodecahedronGeometry(1, 0)), k.mat([0x4a4038, 0x5a4a3a, 0x3a322c][i % 3], { rough: 1, flat: true })); b.scale.setScalar(r); b.position.set(-0.36 + (i % 6) * 0.145, i < 6 ? 0.1 : 0.34, -0.16 + hash(i) * 0.06); b.castShadow = true; return b; });
    const drill = new THREE.Group(); drill.name = 'drill'; drill.position.set(0, 0.17, -0.02); const bit = k.cone(0.09, 0.24, iron, 0, 0, 0.05, 6); bit.rotation.x = Math.PI / 2; drill.add(bit, k.rod(0.09, 0.05, gold, 0, 0, -0.08)); drill.children[1].rotation.x = Math.PI / 2;
    const gems = [0xd8502a, 0x9ae0ff, 0x6a7af0, 0xffc830].map((c, i) => k.ball(0.018, k.mat(c, { glow: c, glowK: 1.2 }), -0.3 + i * 0.2, 0.3 + (i % 2) * 0.12, 0.0, 6));
    this.group(null, 2.39, TOP, 0.04, T, k.box(0.92, 0.04, 0.42, iron, 0, 0.02, 0), ...hill, k.box(0.34, 0.32, 0.05, k.mat(0x080504), 0, 0.18, 0.0), k.box(0.05, 0.36, 0.08, k.mat(0x6a4422), -0.18, 0.18, 0.03), k.box(0.05, 0.36, 0.08, k.mat(0x6a4422), 0.18, 0.18, 0.03), k.box(0.46, 0.05, 0.08, k.mat(0x6a4422), 0, 0.37, 0.03), drill, ...gems, k.box(0.03, 0.012, 0.4, brass, -0.08, 0.045, 0.14), k.box(0.03, 0.012, 0.4, brass, 0.08, 0.045, 0.14)).name = 'mineRoot';
    this.button('mine', 1.99, TOP, -0.26, 0xe04830, 0.062); this.sign('MINE', LIP - 0.022, TOP - 0.045, 0.04, T, 0.3);
    // The forest: a bed of earth under glass with a saw standing over it.
    const trees = [...Array(9)].flatMap((_, i) => { const x = -0.38 + (i % 5) * 0.19 + (i > 4 ? 0.09 : 0), z = i > 4 ? 0.02 : -0.12, h = 0.2 + hash(i) * 0.1, c = [0x3a6a30, 0x5a8a3a, 0x2f5a44, 0xb08a30][i % 4]; return [k.rod(0.012, h, k.mat(0x5a3a20), x, 0.06 + h / 2, z), k.cone(0.075, 0.2, k.mat(c, { rough: 1, flat: true }), x, 0.06 + h, z, 6), k.cone(0.055, 0.16, k.mat(lighter(c, 0.12), { rough: 1, flat: true }), x, 0.15 + h, z, 6)]; });
    const saw = k.rod(0.1, 0.012, k.mat(0xc8ccd0, { metal: 0.9, rough: 0.25 }), 0, 0.2, 0.14, 0.1, 12); saw.rotation.x = Math.PI / 2; saw.name = 'saw';
    this.group(null, 2.39, TOP, 1.32, T, k.box(0.98, 0.08, 0.42, k.mat(0x3a2a18, { rough: 1 }), 0, 0.04, 0), k.box(1, 0.05, 0.44, brass, 0, 0.02, 0), ...trees, saw, k.box(0.98, 0.6, 0.005, k.mat(0xcfe8d8, { alpha: 0.12, rough: 0.05 }), 0, 0.36, -0.2), k.box(1, 0.03, 0.44, brass, 0, 0.66, 0), ...[-0.49, 0.49].map((x) => k.box(0.03, 0.62, 0.03, brass, x, 0.35, 0.2))).name = 'forestRoot';
    this.button('forest', 1.99, TOP, 0.98, 0x50b048, 0.062); this.sign('FOREST', LIP - 0.022, TOP - 0.045, 1.32, T, 0.34);
  }

  private left(gold: THREE.Material, brass: THREE.Material, iron: THREE.Material, dark: THREE.Material, wood: THREE.Material): void {
    const k = this.k, T = Math.PI / 2, brick = k.mat(0x5a2e20, { rough: 1 });
    // The mini forge. Ore goes in its mouth; what it makes slides out beside it.
    const fire = k.box(0.3, 0.2, 0.02, k.mat(0xff7a20, { glow: 0xff6010, glowK: 1.5 }), 0, 0.2, 0.182); fire.name = 'fire';
    this.group('melt', -2.4, TOP, -1.03, T, k.box(0.8, 0.5, 0.34, brick, 0, 0.25, 0), ...[...Array(12)].map((_, i) => k.box(0.17, 0.07, 0.02, k.mat([0x6e3a28, 0x4a2418, 0x7a4630][i % 3], { rough: 1 }), -0.3 + (i % 4) * 0.2, 0.06 + Math.floor(i / 4) * 0.19, 0.172)), k.box(0.4, 0.3, 0.03, iron, 0, 0.21, 0.17), fire, k.box(0.86, 0.06, 0.4, iron, 0, 0.52, 0), k.rod(0.13, 0.5, iron, 0, 0.78, -0.04, 0.09), k.rod(0.17, 0.05, brass, 0, 1.02, -0.04));
    this.meltRoot.position.set(-2.1, TOP + 0.02, -1.03); this.solid.add(this.meltRoot);
    this.group('mold', SPOT.mold[0], TOP, SPOT.mold[2], T, k.box(0.3, 0.035, 0.22, iron, 0, 0.018, 0), k.box(0.32, 0.05, 0.02, gold, 0, 0.03, -0.11), k.box(0.02, 0.05, 0.22, gold, -0.155, 0.03, 0), k.box(0.02, 0.05, 0.22, gold, 0.155, 0.03, 0)); this.moldRoot.position.set(SPOT.mold[0], SPOT.mold[1], SPOT.mold[2]); this.moldRoot.rotation.y = T; this.solid.add(this.moldRoot);
    this.group('tray', SPOT.tray[0], TOP, SPOT.tray[2], T, k.box(0.44, 0.03, 0.26, brass, 0, 0.015, 0), k.box(0.4, 0.012, 0.22, dark, 0, 0.032, 0)); this.sign('FORGE', -LIP + 0.022, TOP - 0.045, -1.03, T, 0.34); this.sign('MOLD GOES HERE', -2.44, TOP + 0.09, -0.42, T, 0.3);
    // Its drawer, full of molds, in the cabinet under it.
    this.group('drawer', -LIP + 0.02, 0.74, -0.5, T, k.box(0.62, 0.22, 0.3, wood, 0, 0, -0.14), k.box(0.66, 0.25, 0.03, gold, 0, 0, 0.02), k.box(0.2, 0.03, 0.04, iron, 0, 0, 0.05), k.box(0.16, 0.025, 0.12, k.mat(0xb08a58, { rough: 1 }), -0.18, 0.11, -0.12), k.box(0.16, 0.025, 0.12, k.mat(0xb08a58, { rough: 1 }), 0.02, 0.11, -0.12), k.box(0.16, 0.025, 0.12, k.mat(0xb08a58, { rough: 1 }), 0.2, 0.11, -0.12)); this.sign('MOLDS', -LIP + 0.045, 0.9, -0.5, T, 0.24);
    // The holographic training grounds.
    const holo = (r: number, y: number, a: number): THREE.Mesh => { const m = k.loop(r, 0.006, k.mat(0x60e0ff, { add: true, alpha: a }), 6.283, 0, y, 0); m.rotation.x = Math.PI / 2; m.castShadow = false; m.raycast = () => undefined; return m; };
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.26, 0.95, 28, 1, true), k.mat(0x40c8f0, { add: true, alpha: 0.07 })); cone.position.y = 0.55; cone.raycast = () => undefined;
    const rings = new THREE.Group(); rings.name = 'holo'; rings.add(holo(0.28, 0.1, 0.35), holo(0.3, 0.4, 0.25), holo(0.33, 0.7, 0.2), holo(0.36, 1, 0.14));
    this.group('pad', SPOT.pad[0], TOP, SPOT.pad[2], T, k.rod(0.31, 0.06, iron, 0, 0.03, 0, 0.3, 8), k.rod(0.26, 0.02, k.mat(0x103848, { glow: 0x30b0e0, glowK: 0.8 }), 0, 0.07, 0, 0.26, 24), cone, rings, ...[0, 1, 2, 3].map((i) => k.box(0.05, 0.12, 0.05, brass, Math.cos(i * 1.571 + 0.785) * 0.3, 0.06, Math.sin(i * 1.571 + 0.785) * 0.3))); this.sign('TRAINING GROUNDS', -LIP + 0.022, TOP - 0.045, 0.95, T, 0.62);
    // Its little drawers: nine of techniques over six of mods.
    const all = [...TECH_DRAWERS.map((d, i) => ({ id: `tech:${i}`, d, c: 0x58d8ff })), ...MOD_DRAWERS.map((d, i) => ({ id: `mod:${i}`, d, c: 0xffb040 }))];
    this.solid.add(k.box(0.04, 0.74, 1.86, brass, -LIP - 0.045, 0.47, 0.95));
    all.forEach(({ id, d, c }, i) => {
      const row = Math.floor(i / 3), label = k.map(`dr${id}`, 256, 64, (q) => { q.fillStyle = '#1c140a'; q.fillRect(0, 0, 256, 64); q.fillStyle = `#${c.toString(16).padStart(6, '0')}`; q.fillRect(0, 0, 10, 64); q.font = 'bold 32px "Trebuchet MS", sans-serif'; q.textAlign = 'center'; q.fillText(d.toUpperCase(), 132, 43, 232); });
      this.group(id, -LIP - 0.01, 0.76 - row * 0.142, 1.55 - (i % 3) * 0.6, T, k.box(0.56, 0.125, 0.05, gold), k.box(0.42, 0.075, 0.012, k.mat(0xffffff, { map: label, glow: c, glowK: 0.05 }), 0, 0.012, 0.028), k.ball(0.014, iron, 0, -0.042, 0.035, 8));
    });
  }

  private behind(gold: THREE.Material, brass: THREE.Material, iron: THREE.Material, wood: THREE.Material): void {
    const k = this.k, T = Math.PI;
    // The bookshelf, on the left as you turn to it.
    const shelf: THREE.Object3D[] = [k.box(1.34, 0.95, 0.04, k.mat(0x2c1c10, { rough: 1 }), 0, 0.475, -0.14), k.box(0.04, 0.95, 0.32, wood, -0.67, 0.475, 0), k.box(0.04, 0.95, 0.32, wood, 0.67, 0.475, 0)]; for (const y of [0.015, 0.47, 0.935]) shelf.push(k.box(1.34, 0.03, 0.32, wood, 0, y, 0));
    for (let row = 0; row < 2; row++) for (let i = 0; i < 24; i++) { if (row === 0 && i > 5 && i < 18) continue; const h = 0.26 + hash(i + row * 40) * 0.11, c = [0x4a2420, 0x24384a, 0x3a4228, 0x4a3a20, 0x38284a, 0x2a2a2e][Math.floor(hash(i * 3 + row * 7) * 6)], b = k.box(0.042, h, 0.2, k.mat(c, { rough: 0.95 }), -0.61 + i * 0.053, 0.03 + row * 0.455 + h / 2, 0); b.rotation.z = hash(i * 5 + row) > 0.86 ? 0.1 : 0; shelf.push(b); }
    this.group('shelf', 1.23, TOP, 2.42, T, ...shelf); this.sign('BOOKS', 1.23, TOP + 1.02, 2.4, T, 0.3);
    for (const [id, x, c, s] of [['book:dup', 1.42, 0x2a5ac8, 'II'], ['book:gun', 1.06, 0xb02a48, '⚙']] as const) { const b = bookModel(k, c, s, true); b.position.set(x, TOP + 0.05, 2.3); b.rotation.set(1.3, T, 0, 'YXZ'); b.position.y = TOP + 0.17; this.touch(id, b); this.home.set(id, { p: b.position.clone(), r: b.rotation.clone() }); }
    // The rune.
    const circle = k.map('rune', 256, 256, (c) => { c.strokeStyle = '#fff'; c.fillStyle = '#fff'; c.lineWidth = 5; for (const r of [120, 96, 44]) { c.beginPath(); c.arc(128, 128, r, 0, 7); c.stroke(); } c.beginPath(); for (let i = 0; i <= 7; i++) { const a = (i * 3 * Math.PI * 2) / 7 - 1.57; c.lineTo(128 + Math.cos(a) * 94, 128 + Math.sin(a) * 94); } c.stroke(); c.font = '20px serif'; c.textAlign = 'center'; [...'ᚠᚢᚦᚨᚱᚲᚷᚹᚺᚾᛁᛃᛇᛈ'].forEach((q, i) => { c.save(); c.translate(128, 128); c.rotate((i / 14) * 6.283); c.fillText(q, 0, -102); c.restore(); }); });
    const face = new THREE.Mesh(k.geo('runeface', () => new THREE.CircleGeometry(0.275, 40)), k.mat(0xb070ff, { add: true, alpha: 0.85, map: circle })); face.rotation.x = -Math.PI / 2; face.position.y = 0.024; face.name = 'runeFace'; face.raycast = () => undefined;
    this.group('rune', 0, TOP, 2.2, T, k.rod(0.3, 0.02, k.mat(0x241830, { rough: 0.8 }), 0, 0.01, 0, 0.29, 36), face); this.sign('RUNE', 0, TOP - 0.045, LIP - 0.022, T, 0.26);
    // Potions: stats at the back, oils and looks in the middle, dyes in front.
    const rows = [POTIONS.filter((p) => p.on === 'base').map((p) => ({ id: `pot:${p.id}`, c: p.color, s: 'base' as const })), [...POTIONS.filter((p) => p.on === 'gear').map((p) => ({ id: `pot:${p.id}`, c: p.color, s: 'gear' as const })), ...LOOK_SORTS.map((l) => ({ id: `look:${l}`, c: LOOK_BOTTLE[l].color, s: 'look' as const }))], DYES.map((d) => ({ id: `dye:${d.id}`, c: d.color, s: 'dye' as const }))];
    rows.forEach((row, i) => { const y = TOP + 0.36 - i * 0.17, z = 2.5 - i * 0.12; this.solid.add(k.box(1.34, 0.025, 0.13, wood, -1.23, y, z), k.box(1.34, 0.03, 0.012, gold, -1.23, y + 0.008, z - 0.068)); if (y > TOP + 0.06) for (const s of [-1, 1]) this.solid.add(k.box(0.03, y - TOP, 0.12, brass, -1.23 + s * 0.65, TOP + (y - TOP) / 2, z)); row.forEach((p, j) => { const b = bottleModel(k, p.c, p.s); b.position.set(-1.23 + 0.6 - (j + 0.5) * (1.2 / row.length), y + 0.013, z); this.touch(p.id, b); this.home.set(p.id, { p: b.position.clone(), r: b.rotation.clone() }); }); });
    this.sign('POTIONS', -1.23, TOP + 0.66, 2.54, T, 0.36);
    // The television.
    this.tvMap = new THREE.CanvasTexture(Object.assign(document.createElement('canvas'), { width: 640, height: 400 })); this.tvMap.colorSpace = THREE.SRGBColorSpace;
    this.group('tv', 0, 2.05, 2.42, T, k.box(1.02, 0.72, 0.28, iron, 0, 0, -0.03), k.box(0.88, 0.56, 0.02, new THREE.MeshStandardMaterial({ map: this.tvMap, emissive: 0xffffff, emissiveMap: this.tvMap, emissiveIntensity: 0.95, roughness: 1 }), -0.03, 0.02, 0.12), k.rod(0.02, 0.02, gold, 0.465, 0.1, 0.12), k.rod(0.02, 0.02, gold, 0.465, 0.02, 0.12), k.rod(0.006, 0.4, iron, -0.15, 0.54, 0), k.rod(0.006, 0.4, iron, 0.15, 0.54, 0)); const tv = this.things.get('tv')!; tv.children[2].rotation.x = tv.children[3].rotation.x = Math.PI / 2; tv.children[4].rotation.z = 0.4; tv.children[5].rotation.z = -0.4; this.sign('LAB TASKS', 0, 1.64, 2.55, T, 0.36);
  }

  // ── What the scene asks for ──────────────────────────────────────────────

  /** Paint one of the two screens. */
  screen(which: 'tv' | 'slots', paint: (c: CanvasRenderingContext2D, w: number, h: number) => void): void { const t = which === 'tv' ? this.tvMap : this.slotMap, cv = t.image as HTMLCanvasElement; paint(cv.getContext('2d')!, cv.width, cv.height); t.needsUpdate = true; }

  look(dx: number, dy: number): void { this.yaw -= dx; this.pitch = Math.max(-1.15, Math.min(0.75, this.pitch - dy)); }
  private aim(nx: number, ny: number): void { this.eye.rotation.set(this.pitch, this.yaw, 0); this.eye.updateMatrixWorld(); this.ray.setFromCamera(new THREE.Vector2(nx, ny), this.eye); }
  /** What is under a point of the screen (-1..1, up is +). `skip`: the thing in the hand. */
  pick(nx: number, ny: number, skip?: string): Hit | null {
    this.aim(nx, ny);
    for (const h of this.ray.intersectObjects([this.loose, this.solid], true)) {
      let o: THREE.Object3D | null = h.object, id = '', seen = true; while (o) { if (!id && o.userData.id) id = o.userData.id as string; if (!o.visible) seen = false; o = o.parent; }
      if (!seen || (skip && id === skip)) continue;
      return { id, part: (h.object.userData.part as string) ?? '', point: h.point, up: !!h.face && h.face.normal.clone().transformDirection(h.object.matrixWorld).y > 0.6 };
    }
    return null;
  }
  /** Where something held at the pointer hangs. */
  reach(nx: number, ny: number, skip?: string): THREE.Vector3 { const h = this.pick(nx, ny, skip), d = Math.min(2.35, h ? h.point.distanceTo(this.eye.position) - 0.12 : 1.8), p = this.ray.ray.at(Math.max(0.7, d), new THREE.Vector3()); if (h?.up) p.y = Math.max(p.y, h.point.y + 0.04); p.y = Math.max(0.03, p.y); return p; }
  /** A point in the room as a point on the screen, 0..1 from the top left; null when it is behind. */
  onScreen(p: { x: number; y: number; z: number }): { x: number; y: number } | null { const v = new THREE.Vector3(p.x, p.y, p.z).project(this.eye); return v.z > 1 ? null : { x: (v.x + 1) / 2, y: (1 - v.y) / 2 }; }

  addItem(n: number, it: Loose, at: V3, turn: number): void { const root = looseModel(this.k, it); root.position.set(...at); root.rotation.y = turn; root.userData.id = `item:${n}`; root.userData.full = root.scale.x; this.loose.add(root); this.items.set(n, { root, to: new THREE.Vector3(...at), held: false, vy: 0, born: this.t, spin: it.k === 'base' }); }
  /** The same thing, changed: drawn afresh where it stands. */
  redo(n: number, it: Loose): void { const i = this.items.get(n); if (!i) return; const p = i.root.position.clone(), r = i.root.rotation.y, held = i.held, to = i.to; drop(i.root); this.items.delete(n); this.addItem(n, it, [p.x, p.y, p.z], r); const j = this.items.get(n)!; j.held = held; j.to = to; j.born = -9; }
  removeItem(n: number): void { const i = this.items.get(n); if (i) { drop(i.root); this.items.delete(n); } }
  itemAt(n: number): V3 { const p = this.items.get(n)!.root.position; return [p.x, p.y, p.z]; }
  itemTurn(n: number, turn?: number): number { const r = this.items.get(n)!.root.rotation; if (turn !== undefined) r.y = turn; return r.y; }
  hold(n: number, p: THREE.Vector3 | null): void { const i = this.items.get(n); if (!i) return; i.held = !!p; i.vy = 0; if (p) i.to.copy(p); }
  /** Send a loose thing gliding to a spot, where it stays. */
  settle(n: number, at: V3, turn?: number): void { const i = this.items.get(n); if (!i) return; i.held = false; i.vy = 0; i.to.set(...at); i.root.userData.fixed = true; if (turn !== undefined) i.root.rotation.y = turn; }
  release(n: number): void { const i = this.items.get(n); if (!i) return; i.held = false; i.root.userData.fixed = false; i.vy = 0; }

  /** A bottle or a book in the hand, or back where it lives (`p` null). `tip` is how far it is poured, 0 to 1. */
  carry(id: string, p: THREE.Vector3 | null, tip = 0): void { const o = this.things.get(id), h = this.home.get(id); if (!o || !h) return; if (!p) { o.userData.to = h.p; o.rotation.copy(h.r); return; } o.userData.to = p.clone(); if (id.startsWith('book')) o.rotation.set(0, this.yaw, 0); else o.rotation.set(0, this.yaw, tip * 2.2, 'YXZ'); }
  /** Lay a book on the rune, or put it back. */
  lay(id: string, on: boolean): void { const o = this.things.get(id); if (!o) return; if (on) { o.userData.to = new THREE.Vector3(0, TOP + 0.025, 2.2); o.rotation.set(0, Math.PI, 0); } else this.carry(id, null); }

  mold(id: string | null): void { while (this.moldRoot.children.length) drop(this.moldRoot.children[0]); if (id) this.moldRoot.add(moldModel(this.k, id)); }
  /** The mold in the player's hand. */
  heldMold: THREE.Group | null = null;
  holdMold(id: string | null): void { if (this.heldMold) drop(this.heldMold); this.heldMold = null; if (id) { this.heldMold = moldModel(this.k, id); this.heldMold.userData.id = 'held'; this.loose.add(this.heldMold); } }
  /** The ores waiting in the forge's mouth. */
  ores(ids: readonly string[]): void { while (this.meltRoot.children.length) drop(this.meltRoot.children[0]); ids.forEach((id, i) => { const o = oreModel(this.k, id); o.position.set((i % 2) * 0.09, 0, (i - (ids.length - 1) / 2) * 0.13); this.meltRoot.add(o); }); }

  press(id: string): void { this.dips.set(id, this.t); }
  run(id: 'altar' | 'mine' | 'forest' | 'melt' | 'rune' | 'pad', ms: number): void { this.busy[id] = this.t + ms / 1000; }
  running(id: string): boolean { return (this.busy[id] ?? 0) > this.t; }
  drawer(open: boolean): void { this.slideTo = open ? 1 : 0; }
  bright(k = 1): void { this.flash = k; }
  rattle(id: string): void { this.dips.set(id, this.t); }
  burst(at: V3, color: number, n = 16, speed = 0.9, fall = 1.6): void {
    for (let i = 0; i < n; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glow, color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); s.raycast = () => undefined; s.scale.setScalar(0.03 + Math.random() * 0.05); s.position.set(...at); this.scene.add(s); const a = Math.random() * 6.283, u = Math.random(); this.specks.push({ s, v: new THREE.Vector3(Math.cos(a) * speed * (1 - u * 0.5), speed * (0.4 + u), Math.sin(a) * speed * (1 - u * 0.5)), t: 0, life: 0.5 + Math.random() * 0.5, fall }); }
  }
  /** Drips of a potion, from the hand to where it lands. */
  drip(from: THREE.Vector3, color: number): void { this.burst([from.x, from.y, from.z], color, 2, 0.12, 5); }
  /** The base on the grounds shows off what it was just taught. */
  perform(n: number, color: number): void { const i = this.items.get(n); if (i) { i.root.userData.act = this.t; const p = i.root.position; for (let q = 0; q < 26; q++) { const a = (q / 26) * 6.283; this.burst([p.x + Math.cos(a) * 0.2, p.y + 0.3, p.z + Math.sin(a) * 0.2], color, 1, 0.7, 0.4); } } }

  hover(id: string | null, warm = false): void {
    let o: THREE.Object3D | undefined | null = id ? this.things.get(id) ?? (id.startsWith('item:') ? this.items.get(Number(id.slice(5)))?.root : null) : null;
    this.halo.visible = !!o; if (!o) return; const b = new THREE.Box3().setFromObject(o), s = b.getSize(new THREE.Vector3()); b.getCenter(this.halo.position); this.halo.scale.setScalar(Math.min(1.5, Math.max(0.2, Math.max(s.x, s.y, s.z) * 1.6))); (this.halo.material as THREE.SpriteMaterial).color.set(warm ? 0x90ff90 : 0xffe08a); (this.halo.material as THREE.SpriteMaterial).opacity = 0.26 + 0.08 * Math.sin(this.t * 5); o = null;
  }

  // ── Every frame ──────────────────────────────────────────────────────────

  /** How high a loose thing lies at a point of the floor plan. */
  private under(x: number, z: number): number { if (Math.max(Math.abs(x), Math.abs(z)) < LIP) return 0; if (Math.hypot(x, z + 2.2) < 0.29) return SPOT.podium[1]; return TOP; }
  /** Out of the walls and the machines, and not inside another thing. */
  private nudge(n: number, i: Item): void {
    const p = i.root.position, onTop = p.y > TOP - 0.12; p.x = Math.max(-HALF + 0.1, Math.min(HALF - 0.1, p.x)); p.z = Math.max(-HALF + 0.1, Math.min(HALF - 0.1, p.z));
    if (!onTop) { const m = LIP - 0.12; p.x = Math.max(-m, Math.min(m, p.x)); p.z = Math.max(-m, Math.min(m, p.z)); }
    for (const [x0, z0, x1, z1] of SOLID) if (p.x > x0 && p.x < x1 && p.z > z0 && p.z < z1) { if (Math.abs(x0 + x1) > Math.abs(z0 + z1)) p.x = x0 > 0 ? x0 - 0.05 : x1 + 0.05; else p.z = z0 > 0 ? z0 - 0.05 : z1 + 0.05; }
    for (const [m, j] of this.items) { if (m === n || j.held) continue; const q = j.root.position, dx = p.x - q.x, dz = p.z - q.z, d = Math.hypot(dx, dz), far = i.spin || j.spin ? 0.21 : 0.11; if (Math.abs(p.y - q.y) < 0.4 && d < far) { const a = d > 0.001 ? Math.atan2(dz, dx) : n * 2.4; p.x += Math.cos(a) * (far - d) * 0.3; p.z += Math.sin(a) * (far - d) * 0.3; } }
  }

  update(dt: number): void {
    this.t += dt; const t = this.t, near = (id: string): number => ((this.busy[id] ?? 0) > t ? 1 : 0);
    this.eye.rotation.set(this.pitch + Math.sin(t * 0.8) * 0.0025, this.yaw + Math.sin(t * 0.53) * 0.003, 0);
    for (const [n, i] of this.items) {
      const r = i.root, fresh = Math.min(1, (t - i.born) / 0.25), act = t - ((r.userData.act as number) ?? -9); r.scale.setScalar((r.userData.full as number) * (0.2 + 0.8 * fresh) * (act < 0.5 ? 1 + 0.12 * Math.sin(act * 6.28) : 1));
      if (i.held || r.userData.fixed) r.position.lerp(i.to, Math.min(1, dt * 14)); else { const y = this.under(r.position.x, r.position.z); if (r.position.y > y + 0.002) { i.vy -= 7 * dt; r.position.y = Math.max(y, r.position.y + i.vy * dt); if (r.position.y === y && i.vy < -1.4) i.vy *= -0.2; } else { r.position.y = y; i.vy = 0; } this.nudge(n, i); }
      if (!i.spin) continue; spinAura(r, t);
      const b = r.getObjectByName('body'), aR = r.getObjectByName('armR'), aL = r.getObjectByName('armL'); if (!b || !aR || !aL) continue; b.position.y = Math.abs(Math.sin(t * 1.6 + n)) * 0.03 + (act < 0.5 ? Math.sin(act * 6.28) * 0.8 : 0); aL.rotation.z = -0.04 + Math.sin(t * 1.5 + n) * 0.04; if (i.held) { aL.rotation.x = Math.sin(t * 11) * 0.5; }
      if (act < 0.6) aR.rotation.x = -0.95 - Math.sin((act / 0.6) * 3.14) * 1.5; if (!i.held && r.userData.turnTo !== undefined) r.rotation.y += Math.sin((r.userData.turnTo as number) - r.rotation.y) * Math.min(1, dt * 8);
    }
    for (const id of this.home.keys()) { const o = this.things.get(id)!, to = o.userData.to as THREE.Vector3 | undefined; if (to) o.position.lerp(to, Math.min(1, dt * 13)); }
    // Buttons go down, doors rattle, machines run.
    for (const [id, at] of this.dips) { const o = this.things.get(id), q = t - at; if (!o || q > 0.5) { this.dips.delete(id); if (o && id.startsWith('door')) o.rotation.y = 0; continue; } const cap = o.getObjectByName('cap'); if (cap) cap.position.y = 0.045 - Math.sin(Math.min(1, q / 0.35) * 3.14) * 0.026; else if (id.startsWith('door')) o.rotation.y = Math.sin(q * 60) * 0.012 * (1 - q * 2); }
    this.slide += (this.slideTo - this.slide) * Math.min(1, dt * 9); this.things.get('drawer')!.position.x = -LIP + 0.02 + this.slide * 0.24;
    const find = (n: string): THREE.Object3D => this.solid.getObjectByName(n)!; this.spinner += dt * (1 + near('mine') * 20); find('drill').rotation.z = this.spinner; find('drill').position.z = -0.02 + near('mine') * (0.05 + Math.sin(t * 40) * 0.012);
    const saw = find('saw'); saw.rotation.y += dt * (near('forest') ? 30 : 0.4); saw.position.x = near('forest') ? Math.sin(t * 2.4) * 0.38 : saw.position.x * 0.96;
    find('sun').rotation.z = t * 0.5; find('sun').scale.setScalar(1 + near('altar') * 0.3 * Math.abs(Math.sin(t * 9))); find('ring').scale.setScalar(1 + Math.sin(t * 2) * 0.015); find('runeFace').rotation.z = t * (0.12 + near('rune') * 3); find('holo').children.forEach((h, i) => { h.position.y = 0.1 + ((i * 0.25 + t * (0.05 + near('pad') * 0.6)) % 1) * 0.92; });
    if (near('mine') && Math.random() < 0.4) this.burst([2.2, TOP + 0.2, 0.04], 0xffa040, 2, 0.7); if (near('forest') && Math.random() < 0.4) this.burst([2.2, TOP + 0.2, 1.32 - saw.position.x], 0xd8b070, 2, 0.6); if (near('melt') && Math.random() < 0.6) this.burst([-2.15, TOP + 0.25, -1.03], 0xff8030, 2, 0.8); if (near('rune') && Math.random() < 0.7) { const a = t * 7; this.burst([Math.cos(a) * 0.3, TOP + 0.05, 2.2 + Math.sin(a) * 0.3], 0xb070ff, 2, 0.4, -1.2); }
    // Tired bulbs.
    const L = this.lamps, blink = hash(Math.floor(t * 14)) > 0.985 ? 0.35 : 1; this.flash = Math.max(0, this.flash - dt * 2.2);
    L.main.intensity = 15 * blink * (0.96 + 0.04 * Math.sin(t * 7.3)) + this.flash * 60; L.forge.intensity = (2.6 + near('melt') * 6) * (0.8 + 0.2 * Math.sin(t * 11) * Math.sin(t * 7.7)); L.pad.intensity = 1.5 + near('pad') * 3; L.rune.intensity = 1.3 + 0.4 * Math.sin(t * 1.7) + near('rune') * 6; L.tv.intensity = 1 + 0.25 * hash(Math.floor(t * 9)); L.altar.intensity = 1.6 + near('altar') * 9;
    for (const p of [...this.specks]) { p.t += dt; if (p.t > p.life) { p.s.removeFromParent(); p.s.material.dispose(); this.specks.splice(this.specks.indexOf(p), 1); continue; } p.v.y -= p.fall * dt; p.s.position.addScaledVector(p.v, dt); if (p.s.position.y < TOP + 0.01 && Math.max(Math.abs(p.s.position.x), Math.abs(p.s.position.z)) > LIP) { p.s.position.y = TOP + 0.01; p.v.set(0, 0, 0); } p.s.material.opacity = 1 - p.t / p.life; }
    this.gl.render(this.scene, this.eye);
  }
  /** Face things on the podium, the altar and the grounds towards the player. */
  static facing(at: V3): number { return Math.atan2(-at[0], -at[2]); }

  destroy(): void {
    for (const p of this.specks) p.s.material.dispose(); this.scene.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); for (const q of Array.isArray(m.material) ? m.material : [m.material]) q.dispose(); } });
    (this.halo.material as THREE.SpriteMaterial).dispose(); this.tvMap.dispose(); this.slotMap.dispose(); this.lamps.main.dispose(); this.env?.dispose(); this.k.free(); this.gl.dispose(); this.gl.forceContextLoss();
  }
}
