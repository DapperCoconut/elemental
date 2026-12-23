import type Phaser from 'phaser';
import { LOGICAL_HEIGHT, LOGICAL_WIDTH, RENDER_SCALE, setSceneView } from '../../render/SuperSample';
import type { Fighter } from '../../entities/Fighter';
import { NAV_H, NAV_W } from './JourneyNav';

/**
 * How a journey room meets the screen. Rooms are 1200×800; the screen is 960×640.
 *
 * 'wide': the camera stands back so the whole room shows (everybody is a fifth smaller).
 * 'close': the old closeness. Same rooms, same content; the camera follows the player round them.
 *
 * THIS ONE LINE is the whole choice. Nothing else has to change with it.
 */
export const JOURNEY_CAMERA: 'wide' | 'close' = 'wide';

/** What the wide camera multiplies by. */
export const WIDE = LOGICAL_WIDTH / NAV_W;
/** Things at or over this depth are the HUD. */
const HUD_DEPTH = 20;
/** The ability tray, as ArenaHud lays it along the bottom. */
const TRAY_H = 56;

type Cams = Phaser.Cameras.Scene2D.CameraManager & { getVisibleChildren(list: Phaser.GameObjects.GameObject[], cam: Phaser.Cameras.Scene2D.Camera): Phaser.GameObjects.GameObject[] };
type Scaled = { scale: Phaser.Scale.ScaleManager };
const real = new WeakMap<Phaser.Scene, Phaser.Scale.ScaleManager>();

/**
 * Call first thing in ArenaScene.create. On a journey the arena scene is simply told the world is
 * 1200×800: every kit asks `scene.scale` how big the arena is, so all of them just work.
 */
export function setArenaSize(scene: Phaser.Scene, journey: boolean): void {
  const s = scene as unknown as Scaled, was = real.get(scene) ?? s.scale;
  real.set(scene, was);
  if (!journey) { s.scale = was; setSceneView(scene, 1); return; }
  const big = Object.create(was) as Phaser.Scale.ScaleManager;
  Object.defineProperty(big, 'width', { get: () => NAV_W });
  Object.defineProperty(big, 'height', { get: () => NAV_H });
  s.scale = big;
  setSceneView(scene, JOURNEY_CAMERA === 'wide' ? WIDE : 1);
}

/** The cameras, once the HUD exists. */
export function setArenaCameras(scene: Phaser.Scene): void {
  const cams = scene.cameras as Cams, main = scene.cameras.main, R = RENDER_SCALE;
  const depth = (o: Phaser.GameObjects.GameObject): number => (o as unknown as { depth?: number }).depth ?? 0;
  const base = Object.getPrototypeOf(cams).getVisibleChildren as Cams['getVisibleChildren'];
  // The ability tray at its proper size, over the small one the main camera draws.
  const tray = scene.cameras.add(0, (LOGICAL_HEIGHT - TRAY_H) * R, LOGICAL_WIDTH * R, TRAY_H * R, false, 'journey-tray');
  tray.setBackgroundColor(0x07070c);
  tray.setScroll((NAV_W - LOGICAL_WIDTH) / 2, NAV_H - TRAY_H);
  setSceneView(tray, 1);
  let hud: Phaser.Cameras.Scene2D.Camera | null = null;
  if (JOURNEY_CAMERA === 'close') {
    // Everything else in the HUD is laid out for the big room: shown whole, over a world that scrolls.
    hud = scene.cameras.add(0, 0, undefined, undefined, false, 'journey-hud');
    setSceneView(hud, WIDE);
    scene.cameras.cameras.splice(scene.cameras.cameras.indexOf(tray), 1);
    scene.cameras.cameras.push(tray);
  }
  cams.getVisibleChildren = function (list, cam) {
    if (cam === tray || cam === hud) return list.filter((o) => depth(o) >= HUD_DEPTH && o.willRender(cam));
    if (hud && cam === main) return list.filter((o) => depth(o) < HUD_DEPTH && o.willRender(cam));
    return base.call(this, list, cam);
  };
}

/** 'close' only: keep the player in the middle, and the room's edges at the edges. */
export function followPlayer(scene: Phaser.Scene, p: Fighter, delta: number, snap = false): void {
  if (JOURNEY_CAMERA !== 'close') return;
  const cam = scene.cameras.main, k = snap ? 1 : Math.min(1, delta / 180);
  const x = Math.max(0, Math.min(NAV_W - LOGICAL_WIDTH, p.x - LOGICAL_WIDTH / 2)), y = Math.max(0, Math.min(NAV_H - LOGICAL_HEIGHT, p.y - LOGICAL_HEIGHT / 2));
  cam.setScroll(cam.scrollX + (x - cam.scrollX) * k, cam.scrollY + (y - cam.scrollY) * k);
}

/** Where a spot in the room is on the HUD's own sheet. */
export function onHud(scene: Phaser.Scene, x: number, y: number): { x: number; y: number } {
  if (JOURNEY_CAMERA === 'wide') return { x, y };
  const cam = scene.cameras.main;
  return { x: (x - cam.scrollX) / WIDE, y: (y - cam.scrollY) / WIDE };
}
