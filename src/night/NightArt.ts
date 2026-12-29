import Phaser from 'phaser';
import { theFive, type Entity, type EntityId } from './entities';
import type { CamId, Side } from './Night';
import { Model, finish, lens, light, nooksOf, trace, type Light, type Lit, type Shot, type View } from './Render';
import { OFFICE_LIGHTS, ROOMS, doorSpot, office, officeView, roomView, slab } from './Rooms';

/**
 * Every still the night is made of, rendered once and kept as textures for as long as the game is open. `bakeNight` is
 * what has to be there before the clock starts; `bakeLater` (the lunges, the moth) can go on behind it.
 */

export const PER_RAD = 340, FEED_W = 440, FEED_H = 294, SCARE_W = 480, SCARE_H = 320;
export const VIEW = officeView(PER_RAD);
const FEED: { ambient: number; fog: number } = { ambient: 0.06, fog: 0.04 };

/** A picture and where it belongs in the one it was made for. */
export interface Still { key: string; x: number; y: number; w: number; h: number }
const stills = new Map<string, Still>();
export const still = (name: string): Still | undefined => stills.get(name);
export const camKey = (cam: CamId): string => `cam${cam}`;
export const standKey = (who: EntityId, cam: CamId, pose: string): string => `${who}-${cam}-${pose}`;
export const doorKey = (who: EntityId, side: Side, pose: string): string => `${who}-${side}-${pose}`;

function keep(scene: Phaser.Scene, name: string, l: Lit): void {
  const key = `night-${name}`; if (scene.textures.exists(key)) scene.textures.remove(key);
  const tex = scene.textures.createCanvas(key, l.w, l.h)!; tex.context.putImageData(new ImageData(l.px as Uint8ClampedArray<ArrayBuffer>, l.w, l.h), 0, 0); tex.refresh(); tex.setFilter(Phaser.Textures.FilterMode.LINEAR);
  stills.set(name, { key, x: l.x0, y: l.y0, w: l.w, h: l.h });
}
/** Lit, and what shines by itself on its own as `name:glow`. */
function* print(scene: Phaser.Scene, name: string, s: Shot, lights: readonly Light[], o: { ambient?: number; fog?: number; plain?: boolean }): Generator<void, void> {
  const ao = yield* nooksOf(s); keep(scene, name, yield* light(s, { lights, ...o }, ao));
  if (s.mats.some((m) => m.glow)) keep(scene, `${name}:glow`, yield* light(s, { lights: [], glow: true }, null));
}
const posed = (e: Entity, pose: string): ((m: Model) => void) => e.poses[pose];

/** The office, its doors, every room, and everybody wherever they can stand. `step` is told how far along it is, 0 to 1. */
export function* bakeNight(scene: Phaser.Scene, step: (k: number) => void): Generator<void, void> {
  if (stills.has('done')) { step(1); return; }
  const five = theFive(), view = VIEW, room = office(), shot = yield* trace(room, view), ao = yield* nooksOf(shot);
  step(0.06);
  let k = 0; for (const [name, o] of Object.entries(OFFICE_LIGHTS)) { keep(scene, `office-${name}`, yield* light(shot, { ...o, fog: 0.05 }, ao)); step(0.06 + ++k * 0.07); }
  keep(scene, 'office-glow', yield* light(shot, { lights: [], glow: true }, null));
  for (const side of ['left', 'right'] as const) {
    const s = yield* trace(slab(side), view, { crop: true }), a = yield* nooksOf(s); for (const l of ['lamp', 'night'] as const) keep(scene, `slab-${side}-${l}`, yield* light(s, { ...OFFICE_LIGHTS[l] }, a));
    for (const [e, pose] of [[five[0], 'stoop'], [five[0], 'reach'], [five[3], 'real'], [five[3], 'fake'], [five[1], 'run']] as const) {
      const m = new Model(), at = doorSpot(side), big = e.id === 'twins' ? 1.3 : 1;
      m.at(at.p, at.yaw, () => posed(e, pose)(m), 0, 0, big); yield* print(scene, doorKey(e.id, side, pose), yield* trace(m, view, { behind: shot, crop: true }), OFFICE_LIGHTS[side].lights, { ambient: 0.05 });
    }
    step(side === 'left' ? 0.44 : 0.54);
  }
  for (const r of ROOMS) {
    const m = new Model(); r.build(m); const v = roomView(r, FEED_W, FEED_H), s = yield* trace(m, v); yield* print(scene, camKey(r.id), s, r.lights, FEED);
    for (const e of five) for (const st of e.stands) if (st.cam === r.id) { const q = new Model(); q.at(st.p, st.yaw, () => posed(e, st.pose)(q), st.pitch ?? 0, 0, st.scale ?? 1); yield* print(scene, standKey(e.id, r.id, st.pose), yield* trace(q, v, { behind: s, crop: true }), r.lights, { ambient: 0.05, fog: FEED.fog }); }
    step(0.54 + r.id * 0.0575);
  }
  keep(scene, 'done', { px: new Uint8ClampedArray(4), w: 1, h: 1, x0: 0, y0: 0 });
}

/** The moth at the lamp and the five lunges. */
export function* bakeLater(scene: Phaser.Scene): Generator<void, void> {
  const five = theFive(), moth = five[4];
  for (const p of ['beat0', 'beat1', 'beat2']) if (!stills.has(p)) { const m = new Model(); posed(moth, p)(m); yield* print(scene, p, yield* trace(m, lens(300, 210, [0, 0.02, -2], 0, 0, 0.92), {}), [{ at: [0.4, -0.5, -0.7], c: 0xffd090, power: 1.3, size: 0.03 }, { at: [0, 1, -1], c: 0x8090c0, power: 0.4, shadow: false }], { ambient: 0.05 }); }
  for (const e of five) for (let i = 0; i < e.scare.frames; i++) yield* lunge(scene, e, i);
}
function* lunge(scene: Phaser.Scene, e: Entity, i: number): Generator<void, void> {
  const name = `scare-${e.id}-${i}`; if (stills.has(name)) return;
  const m = new Model(); e.scare.build(m, i); yield* print(scene, name, yield* trace(m, lens(SCARE_W, SCARE_H, [0, 0, 0], 0, 0, 1.15)), e.scare.light, { ambient: 0.03 });
}
/** It got in before its lunge was ready: finish it now. */
export function lungeNow(scene: Phaser.Scene, id: EntityId): void { const e = theFive().find((x) => x.id === id)!; for (let i = 0; i < e.scare.frames; i++) finish(lunge(scene, e, i)); }

/**
 * One of them by itself, for use outside the night: a texture of any size, clear around it. The view takes in `tall`
 * metres from the ground. The glowing parts are printed on as well.
 */
export function portrait(scene: Phaser.Scene, key: string, e: Entity, pose: string, w: number, h: number, tall = 2.6): void {
  if (scene.textures.exists(key)) return;
  const m = new Model(), d = tall * 1.6, v: View = lens(w, h, [d * 0.12, tall * 0.55, -d], -0.12, 0, 2 * Math.atan((tall * w) / h / 2 / d)); posed(e, pose)(m);
  const s = finish(trace(m, v)), a = finish(light(s, { lights: [{ at: [tall * 0.5, tall * 1.1, -tall * 0.8], c: 0xffe8d0, power: tall * tall * 0.5 }, { at: [-tall * 0.7, tall * 0.3, -tall * 0.4], c: 0x6080ff, power: tall * 0.3, shadow: false }], ambient: 0.06 }, finish(nooksOf(s)))), g = finish(light(s, { lights: [], glow: true }, null));
  for (let i = 0; i < a.px.length; i += 4) if (g.px[i + 3]) for (let c = 0; c < 3; c++) a.px[i + c] = Math.max(a.px[i + c], g.px[i + c]);
  scene.textures.createCanvas(key, w, h)!.context.putImageData(new ImageData(a.px as Uint8ClampedArray<ArrayBuffer>, w, h), 0, 0); (scene.textures.get(key) as Phaser.Textures.CanvasTexture).refresh();
}

/** Film grain, scan lines and the dark at the edges, painted straight onto a canvas. */
export function screenTextures(scene: Phaser.Scene): void {
  if (scene.textures.exists('night-grain')) return;
  const make = (key: string, w: number, h: number, paint: (c: CanvasRenderingContext2D) => void): void => { const t = scene.textures.createCanvas(key, w, h)!; paint(t.context); t.refresh(); };
  make('night-grain', 256, 256, (c) => { const d = c.createImageData(256, 256); for (let i = 0; i < d.data.length; i += 4) { const v = Math.random() * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; } c.putImageData(d, 0, 0); });
  make('night-lines', 8, 6, (c) => { c.fillStyle = 'rgba(0,0,0,0.55)'; c.fillRect(0, 0, 8, 2); });
  make('night-edges', 480, 320, (c) => { const g = c.createRadialGradient(240, 160, 110, 240, 160, 300); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.6, 'rgba(0,0,0,0.38)'); g.addColorStop(1, 'rgba(0,0,0,0.93)'); c.fillStyle = g; c.fillRect(0, 0, 480, 320); });
}
