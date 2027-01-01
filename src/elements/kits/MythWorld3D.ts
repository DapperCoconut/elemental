import Phaser from 'phaser';
import type { Fighter } from '../../entities/Fighter';
import { withCurveScale } from '../../render/FastGraphics';
import { BaseAvatar } from './ElementVisuals';
import { MYTH, MythColorFn } from './MythVisuals';
import { BODY_H, BODY_MAX, CELL_MAX, CELL_SPAN, EYE, FOCAL, MYTH_VIEW_FRAG } from './MythViewShader';

/**
 * The 3D half of Final Destiny's frame. Every frame it photographs the real arena three times (the
 * floor, the air over it, and each body from the camera's side) and a shader rebuilds the place from
 * the pictures, so whatever any kit draws on the field is there to be seen and dodged, with no kit
 * knowing about it. WebGL only: `make` answers null without it and `MythView` draws its plain frame.
 */
export interface ViewBody {
  f: Fighter;
  hpRatio: number;
  label?: string;
  /** Paint this in place of the body and its rig (a statue). World coordinates. */
  paint?: (g: Phaser.GameObjects.Graphics) => void;
}

/** Something on the field that is not a fighter: a summon, a turret, a shot a kit keeps to itself. */
export interface ViewProp { x: number; y: number; r: number; shot: boolean }

export interface WorldCam { x: number; y: number; yaw: number; horizon: number; bounds: Phaser.Geom.Rectangle }
export interface WorldMood { cheer: number; boo: number; frenzy: number; hurt: number }

/**
 * Every picture is exactly the canvas's size. Phaser draws a DynamicTexture through one shared capture
 * target and remakes its framebuffer whenever the size changes; three sizes a frame ran the GPU out of them.
 */
const MAP_W = 1920;
const MAP_H = 1280;
const CELL = 480;
/** Nothing is drawn nearer than this, or somebody in your face would be all you could see. */
const CLOSE = 56;
const AIR_FROM = 5;
const AIR_TO = 18;

type Drawable = Phaser.GameObjects.GameObject & { visible: boolean; depth: number; scrollFactorX?: number };
let serial = 0;

export class MythWorld3D {
  private floor: Phaser.Textures.DynamicTexture;
  private air: Phaser.Textures.DynamicTexture;
  private atlas: Phaser.Textures.DynamicTexture;
  private shader: Phaser.GameObjects.Shader;
  private picture: Phaser.GameObjects.Image;
  private pen: Phaser.GameObjects.Graphics;
  private bodyU = new Float32Array(BODY_MAX * 4);
  private spotU = new Float32Array(BODY_MAX * 4);
  private keys: string[] = [];
  private t = 0;
  private slow = 0;
  private dead = false;
  private quality = 1.5;
  /** Layers in the nearest body's picture, for the test script. */
  lastLayers = 0;

  static make(scene: Phaser.Scene, tint: MythColorFn, W: number, H: number): MythWorld3D | null {
    if (scene.renderer.type !== Phaser.WEBGL) return null;
    try { return new MythWorld3D(scene, tint, W, H); } catch (e) { console.warn('Myth: no 3D view here', e); return null; }
  }

  private constructor(private scene: Phaser.Scene, private tint: MythColorFn, private W: number, private H: number) {
    const id = `myth3d-${serial++}`;
    const tex = (n: string, w: number, h: number): Phaser.Textures.DynamicTexture => {
      this.keys.push(`${id}-${n}`);
      const t = scene.textures.addDynamicTexture(`${id}-${n}`, w, h)!;
      t.camera.setOrigin(0, 0);
      return t;
    };
    this.floor = tex('floor', MAP_W, MAP_H);
    this.air = tex('air', MAP_W, MAP_H);
    this.atlas = tex('bodies', MAP_W, MAP_H);
    this.pen = scene.make.graphics({}, false);
    [this.shader, this.picture] = this.lens();
    scene.events.once('shutdown', this.destroy, this);
  }

  private lens(): [Phaser.GameObjects.Shader, Phaser.GameObjects.Image] {
    const { scene } = this, key = `myth3d-out-${serial++}`;
    const rgb = (c: number): { x: number; y: number; z: number } => { const v = this.tint(c); return { x: (v >> 16 & 255) / 255, y: (v >> 8 & 255) / 255, z: (v & 255) / 255 }; };
    const v4 = { type: '4f', value: { x: 0, y: 0, z: 0, w: 0 } }, col = (c: number): object => ({ type: '3f', value: rgb(c) });
    const base = new Phaser.Display.BaseShader('myth-view', MYTH_VIEW_FRAG, undefined, {
      uCam: v4, uBounds: v4, uMap: v4, uMood: v4, uT: { type: '1f', value: 0 },
      uBody: { type: '4fv', value: null }, uSpot: { type: '4fv', value: null },
      uVoid: col(MYTH.void), uDusk: col(MYTH.dusk), uIris: col(MYTH.iris), uGold: col(MYTH.gold), uStar: col(MYTH.star), uRed: col(MYTH.red),
    });
    const sh = scene.add.shader(base, 0, 0, Math.round(this.W * this.quality), Math.round(this.H * this.quality)).setDepth(18.9);
    sh.setUniform('uBody.value', this.bodyU);
    sh.setUniform('uSpot.value', this.spotU);
    this.keys.slice(0, 3).forEach((k, i) => sh.setSampler2D(`iChannel${i}`, k, i));
    sh.setRenderToTexture(key);
    this.keys[3] = key;
    const im = scene.add.image(this.W / 2, this.H / 2, key).setDepth(19).setDisplaySize(this.W, this.H).setScrollFactor(0);
    return [sh, im];
  }

  render(delta: number, cam: WorldCam, bodies: ViewBody[], props: ViewProp[], skip: Set<Phaser.GameObjects.GameObject>, mood: WorldMood): void {
    this.t += delta / 1000;
    this.pace(delta);
    const { scene } = this, b = cam.bounds;
    // The pictures cover the arena, or the part of a big one around the player.
    const w = Math.min(b.width, 1650), h = w * (MAP_H / MAP_W) >= b.height ? w * (MAP_H / MAP_W) : Math.min(b.height, 1100);
    const span = Math.max(w, h * (MAP_W / MAP_H)), tall = span * (MAP_H / MAP_W);
    const mx = b.width <= span ? b.centerX - span / 2 : Phaser.Math.Clamp(cam.x - span / 2, b.x, b.right - span);
    const my = b.height <= tall ? b.centerY - tall / 2 : Phaser.Math.Clamp(cam.y - tall / 2, b.y, b.bottom - tall);

    const ca = Math.cos(cam.yaw), sa = Math.sin(cam.yaw);
    const seen = <T extends { x: number; y: number }>(l: T[], max: number): { q: T; z: number; s: number }[] => l.map((q) => {
      const dx = q.x - cam.x, dy = q.y - cam.y, z = dx * ca + dy * sa, far = Math.max(z, CLOSE);
      return { q, z: z > 8 ? far : -1, s: ((-dx * sa + dy * ca) / z) * far };
    }).filter((p) => p.z > 0 && Math.abs(p.s) < p.z * 1.05 + 70).sort((p, r) => p.z - r.z).slice(0, max);
    const near = seen(bodies.map((q) => ({ x: q.f.x, y: q.f.y, body: q })), CELL_MAX);
    // What stands apart from every fighter gets a cut-out of its own; what is worn is in the fighter's.
    const apart = seen(props.filter((p) => Math.hypot(p.x - cam.x, p.y - cam.y) > 30 && !bodies.some((q) => Math.hypot(p.x - q.f.x, p.y - q.f.y) < 34)), BODY_MAX - near.length);

    const rigs = BaseAvatar.layersIn(scene);
    const floor: Drawable[] = [], air: Drawable[] = [];
    for (const o of scene.children.list as Drawable[]) {
      if (!o.visible || o.scrollFactorX === 0 || o.depth >= AIR_TO || skip.has(o) || rigs.has(o) || o.type === 'Text' || o.type === 'Shader') continue;
      (o.depth < AIR_FROM ? floor : air).push(o);
    }
    this.shoot(this.floor, floor, mx, my, MAP_W / span);
    this.shoot(this.air, air, mx, my, MAP_W / span);

    this.atlas.clear();
    this.bodyU.fill(0); this.spotU.fill(0);
    const spots: { z: number; s: number; cell: number; size: number; x: number; y: number; a: number; up: number }[] = [];
    near.forEach(({ q: { body: q }, z, s }, i) => {
      const f = q.f, size = Math.max(0.3, f.sizeMult || 1), zoom = CELL / (CELL_SPAN * size), cx = (i % 4) * CELL, cy = Math.floor(i / 4) * CELL;
      const posed = withCurveScale(3, () => (q.paint ? null : BaseAvatar.posedFor(scene, f.x, f.y, Math.atan2(f.y - cam.y, f.x - cam.x))));
      try {
        let list: Phaser.GameObjects.GameObject[] = [f, ...(posed?.layers ?? [])];
        if (q.paint) { this.pen.clear(); withCurveScale(3, () => q.paint!(this.pen)); list = [this.pen]; }
        if (i === 0) this.lastLayers = list.length;
        const c = this.atlas.camera;
        c.setZoom(zoom).setScroll(f.x - (cx + CELL / 2) / zoom, f.y - (cy + CELL / 2) / zoom);
        this.atlas.draw(sorted(list as Drawable[]));
      } finally { posed?.undo(); }
      spots.push({ z, s, cell: i, size, x: f.x, y: f.y, a: q.paint ? 1 : Math.max(0.3, f.alpha), up: BODY_H * size });
    });
    for (const { q, z, s } of apart) {
      const size = Phaser.Math.Clamp((q.r + 16) / 44, 0.4, 1.7);
      spots.push({ z, s, cell: -1, size, x: q.x, y: q.y, a: 1, up: q.shot ? 24 : BODY_H * size });
    }
    spots.sort((p, q) => p.z - q.z).forEach((p, i) => {
      this.bodyU.set([p.z, p.s, p.cell, p.size], i * 4);
      this.spotU.set([p.x, p.y, p.a, p.up], i * 4);
    });

    const set = (k: string, x: number, y: number, z: number, v: number): void => { this.shader.setUniform(`${k}.value`, { x, y, z, w: v }); };
    set('uCam', cam.x, cam.y, cam.yaw, cam.horizon);
    set('uBounds', b.x, b.y, b.right, b.bottom);
    set('uMap', mx, my, span, tall);
    set('uMood', mood.cheer, mood.boo, mood.frenzy, mood.hurt);
    this.shader.setUniform('uT.value', this.t % 1000);
  }

  private shoot(t: Phaser.Textures.DynamicTexture, list: Drawable[], x: number, y: number, zoom: number): void {
    t.clear();
    t.camera.setZoom(zoom).setScroll(x, y);
    if (list.length) t.draw(sorted(list));
  }

  /** A machine that cannot keep up gets the smaller picture. */
  private pace(delta: number): void {
    this.slow = delta > 24 ? this.slow + 1 : Math.max(0, this.slow - 0.5);
    if (this.slow < 70 || this.quality <= 0.75) return;
    this.slow = 0;
    this.quality = this.quality > 1 ? 1 : 0.75;
    const [sh, im, key] = [this.shader, this.picture, this.keys[3]];
    [this.shader, this.picture] = this.lens();
    im.destroy(); sh.destroy();
    if (this.scene.textures.exists(key)) this.scene.textures.remove(key);
  }

  /**
   * Off between uses rather than thrown away: compiling the shader is the slow part, so the kit makes
   * the world at the start of the match and only wakes it for each Final Destiny.
   */
  setAwake(on: boolean): void {
    if (this.dead) return;
    this.picture.setVisible(on);
    // A shader that renders to a texture does so whenever it is on the display list, visible or not.
    if (on) this.shader.addToDisplayList(); else this.shader.removeFromDisplayList();
  }

  /** Where a point `up` px over the floor lands on the screen, and how far off it is. Null behind the camera. */
  static project(cam: WorldCam, x: number, y: number, up: number, W: number): { x: number; y: number; z: number; k: number } | null {
    const dx = x - cam.x, dy = y - cam.y, ca = Math.cos(cam.yaw), sa = Math.sin(cam.yaw), z = dx * ca + dy * sa;
    if (z < 6) return null;
    const far = Math.max(z, CLOSE);
    return { x: W / 2 + ((-dx * sa + dy * ca) / z) * FOCAL, y: cam.horizon + ((EYE - up) / far) * FOCAL, z, k: FOCAL / far };
  }

  /** The match ending and the kit's reset both come here, in either order. */
  destroy(): void {
    if (this.dead) return;
    this.dead = true;
    this.scene.events.off('shutdown', this.destroy, this);
    // The shader takes its own output texture with it, so it goes before the rest are dropped.
    this.picture.destroy(); this.shader.destroy(); this.pen.destroy();
    for (const k of this.keys) if (this.scene.textures.exists(k)) this.scene.textures.remove(k);
    this.keys = [];
  }
}

export { BODY_H };
const sorted = (l: Drawable[]): Drawable[] => l.filter((o) => o.visible !== false).sort((a, b) => a.depth - b.depth);
