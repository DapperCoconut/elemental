import Phaser from 'phaser';
import { Fighter } from '../entities/Fighter';
import type { Projectile } from './Projectile';

/**
 * A kit often keeps its own notes on a shot it fired (a list of spears, a map of blessed shots): what
 * it does in flight and on a hit lives there, not on the projectile. A clone that is in none of those
 * notes is a bare bullet. `findShotRecords` finds every place a kit mentions a shot, and
 * `joinShotRecords` writes a clone into the same places, so it is treated as one of the kit's own.
 */

type Rec = Record<string, unknown>;

export interface ShotRecord {
  holder: Rec;
  key: string;
  /** What to file under the clone: the clone itself, or a copy of the note. */
  note: unknown;
  /** The shot is the key of a map (or a member of a set), not a field of a note. */
  keyed: boolean;
}

const SKIP = new Set(['api', 'arena', 'scene', 'known', 'splits']);
const isRec = (v: unknown): v is Rec => typeof v === 'object' && v !== null && Object.getPrototypeOf(v) === Object.prototype;
const isNode = (v: unknown): v is Phaser.GameObjects.GameObject => v instanceof Phaser.GameObjects.GameObject;

function mentions(note: unknown, src: Projectile): boolean {
  return isRec(note) && Object.values(note).includes(src);
}

/** Everywhere in `kits` that names `src`, with a copy of each note as it is now. */
export function findShotRecords(kits: readonly object[], src: Projectile): ShotRecord[] {
  const out: ShotRecord[] = [];
  const seen = new Set<object>();
  const walk = (holder: Rec, depth: number): void => {
    if (seen.has(holder)) return;
    seen.add(holder);
    for (const key of Object.keys(holder)) {
      if (SKIP.has(key)) continue;
      const v = holder[key];
      if (typeof v !== 'object' || v === null || isNode(v)) continue;
      if (v instanceof WeakMap || v instanceof Map) {
        if (v.has(src)) out.push({ holder, key, note: freeze(v.get(src)), keyed: true });
      } else if (v instanceof WeakSet || v instanceof Set) {
        if (v.has(src)) out.push({ holder, key, note: null, keyed: true });
        else if (v instanceof Set) for (const n of v) if (mentions(n, src)) out.push({ holder, key, note: freeze(n), keyed: false });
      } else if (Array.isArray(v)) {
        if (v.includes(src)) out.push({ holder, key, note: src, keyed: false });
        else for (const n of v) if (mentions(n, src)) out.push({ holder, key, note: freeze(n), keyed: false });
      } else if (depth > 0 && isRec(v)) walk(v, depth - 1);
    }
  };
  for (const k of new Set(kits)) walk(k as Rec, 2);
  return out;
}

const freeze = (n: unknown): unknown => (isRec(n) ? { ...n } : n);

/** A note's sprite belongs to the original: the clone's note gets a hidden one of the same kind. */
function twin(scene: Phaser.Scene, o: Phaser.GameObjects.GameObject): Phaser.GameObjects.GameObject | null {
  if (o instanceof Phaser.GameObjects.Graphics) return scene.add.graphics().setDepth(o.depth);
  if (o instanceof Phaser.GameObjects.Image) return scene.add.image(o.x, o.y, o.texture.key).setVisible(false);
  if (o instanceof Phaser.GameObjects.Arc) return scene.add.circle(o.x, o.y, 1, 0, 0).setVisible(false);
  return null;
}

function copyNote(scene: Phaser.Scene, note: Rec, src: Projectile, clone: Projectile, share: number): Rec | null {
  const made: Phaser.GameObjects.GameObject[] = [];
  const out: Rec = {};
  for (const [k, v] of Object.entries(note)) {
    if (v === src) out[k] = clone;
    else if (typeof v === 'number') out[k] = /^(dmg|damage)$/i.test(k) ? v * share : v;
    else if (typeof v !== 'object' || v === null || v instanceof Fighter) out[k] = v;
    else if (isNode(v)) {
      const t = twin(scene, v);
      if (!t) { made.forEach((m) => m.destroy()); return null; }
      made.push(t);
      out[k] = t;
    } else if (v instanceof Phaser.Time.TimerEvent || v instanceof Phaser.Tweens.Tween) { made.forEach((m) => m.destroy()); return null; }
    else if (v instanceof Set) out[k] = new Set(v);
    else if (v instanceof Map) out[k] = new Map(v);
    else if (Array.isArray(v)) out[k] = v.map((e) => (isRec(e) ? { ...e } : e));
    else out[k] = isRec(v) ? { ...v } : v;
  }
  if (typeof out.x === 'number' && typeof out.y === 'number') { out.x = clone.x; out.y = clone.y; }
  // The hidden sprites go with the clone, whether or not the kit clears its own notes.
  if (made.length) clone.once(Phaser.GameObjects.Events.DESTROY, () => made.forEach((m) => m.destroy()));
  return out;
}

/** File `clone` everywhere `src` was. `share` scales any damage written in the note. */
export function joinShotRecords(scene: Phaser.Scene, found: readonly ShotRecord[], src: Projectile, clone: Projectile, share: number): void {
  for (const r of found) {
    const v = r.holder[r.key];
    let note: unknown = r.note === src ? clone : r.note;
    if (isRec(note)) { note = copyNote(scene, note, src, clone, share); if (!note) continue; }
    if (r.keyed) {
      if (v instanceof WeakMap || v instanceof Map) v.set(clone, note);
      else if (v instanceof WeakSet || v instanceof Set) v.add(clone);
    } else if (Array.isArray(v)) v.push(note);
    else if (v instanceof Set) v.add(note);
  }
}
