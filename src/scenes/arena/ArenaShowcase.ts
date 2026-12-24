// The journal's live preview: a practice fight run in a window, with a script at the mouse and keys instead of the player.

import Phaser from 'phaser';
import { setProgressLocked } from '../../data/ProgressLock';
import type { MoveScript } from '../../journal/MoveScripts';
import { RENDER_SCALE, setSceneView } from '../../render/SuperSample';
import type { ArenaScene } from '../ArenaScene';

/** The part of the arena the window shows. The health bar and the ability tray are outside it. */
export const SHOWN = { x: 96, y: 64, w: 768, h: 512 };

export interface Showcase {
  script: MoveScript;
  /** Where the window is, in screen places. Its shape must be `SHOWN`'s. */
  frame: { x: number; y: number; w: number; h: number };
  /** What the script is doing now, for whoever draws the cursor and the keys. */
  now: { t: number; aim: { x: number; y: number }; down: Set<string> };
}

interface Hands { pointer: Phaser.Input.Pointer; from: { x: number; y: number }; to: { x: number; y: number } | 'foe'; start: number; over: number; next: number; held: Map<string, number> }
const hands = new WeakMap<ArenaScene, Hands>();
const keyEvent = (): KeyboardEvent => new KeyboardEvent('keydown');

/** Before anything in `create` reads the mouse: take the real mouse and keys away and put stand-ins there. */
export function beginShowcase(arena: ArenaScene, show: Showcase): void {
  const input = arena.input, pointer = new Phaser.Input.Pointer(input.manager, 99), [x, y] = show.script.you;
  const start = { x: x + 60, y };
  show.now = { t: 0, aim: { ...start }, down: new Set() };
  hands.set(arena, { pointer, from: start, to: start, start: 0, over: 1, next: 0, held: new Map() });
  // The cursor is kept in arena places, so nothing has to be worked back through the window's camera.
  pointer.updateWorldPoint = () => { pointer.worldX = show.now.aim.x; pointer.worldY = show.now.aim.y; return pointer; };
  pointer.updateWorldPoint(arena.cameras.main);
  Object.defineProperty(input, 'activePointer', { value: pointer, configurable: true });
  input.enabled = false;
  input.keyboard!.enabled = false;
  arena.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
    delete (input as unknown as Record<string, unknown>).activePointer;
    input.enabled = true;
    input.keyboard!.enabled = true;
    input.keyboard!.resetKeys();
    hands.delete(arena);
    arena.showcase = null;
    setSceneView(arena, 1);
    // Phaser keeps the last data for a start that brings none.
    arena.sys.settings.data = {};
    setProgressLocked(false);
  });
}

/** After `create`: everyone in their places, and the camera in its window. */
export function stageShowcase(arena: ArenaScene, show: Showcase): void {
  const { frame, script } = show, cam = arena.cameras.main;
  (arena.player.body as Phaser.Physics.Arcade.Body).reset(...script.you);
  (arena.npc.body as Phaser.Physics.Arcade.Body).reset(...script.foe);
  // Hurt shows, but nothing ends the show.
  arena.player.minHpFloor = 1;
  // Nobody is going to fight for the ultimate first.
  arena.player.ultChargeEnabled = false;
  cam.setViewport(frame.x * RENDER_SCALE, frame.y * RENDER_SCALE, frame.w * RENDER_SCALE, frame.h * RENDER_SCALE);
  cam.setScroll(SHOWN.x, SHOWN.y);
  setSceneView(arena, frame.w / SHOWN.w);
}

/** Start of every arena frame: move the hands on. */
export function stepShowcase(arena: ArenaScene, show: Showcase, delta: number): void {
  const h = hands.get(arena);
  if (!h) return;
  const { now, script } = show;
  now.t += delta;
  (arena.npc.body as Phaser.Physics.Arcade.Body).setVelocity(0, 0);
  for (const [key, until] of h.held) if (now.t >= until) { h.held.delete(key); now.down.delete(key); lift(arena, h, key); }
  while (h.next < script.steps.length && script.steps[h.next].at <= now.t) {
    const s = script.steps[h.next++];
    if (s.aim) { h.from = { ...now.aim }; h.to = s.aim === 'foe' ? 'foe' : { x: s.aim[0], y: s.aim[1] }; h.start = now.t; h.over = s.over ?? 180; }
    if (s.press) { h.held.set(s.press, now.t + (s.hold ?? 70)); now.down.add(s.press); push(arena, h, s.press); }
  }
  const to = h.to === 'foe' ? arena.npc : h.to, k = Phaser.Math.Easing.Sine.InOut(Math.min(1, (now.t - h.start) / h.over));
  now.aim.x = h.from.x + (to.x - h.from.x) * k;
  now.aim.y = h.from.y + (to.y - h.from.y) * k;
  // `update` masks the button for a frame here and there; a held one comes back.
  if (now.down.has('Click')) { h.pointer.isDown = true; h.pointer.buttons |= 1; }
  h.pointer.updateWorldPoint(arena.cameras.main);
}

function push(arena: ArenaScene, h: Hands, key: string): void {
  if (key === 'Click') { h.pointer.isDown = true; h.pointer.buttons = 1; arena.input.emit('pointerdown', h.pointer, []); return; }
  arena.input.keyboard!.addKey(key).onDown(keyEvent());
}

function lift(arena: ArenaScene, h: Hands, key: string): void {
  if (key === 'Click') { h.pointer.isDown = false; h.pointer.buttons = 0; arena.input.emit('pointerup', h.pointer, []); return; }
  arena.input.keyboard!.addKey(key).onUp(keyEvent());
}
