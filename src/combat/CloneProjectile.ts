import Phaser from 'phaser';
import { Projectile } from './Projectile';

/**
 * A copy of a shot in flight: same texture, flags, hit override and whatever extras the kit that
 * fired it hung on it, so the copy does what the original does. Mirror's fractals and Gravity's
 * Force of Nature both use it.
 */

let baseKeys: Set<string> | null = null;

/** Every own key a fresh Projectile is born with; the rest on a live one are a kit's extras. */
function projectileBaseKeys(scene: Phaser.Scene, src: Projectile): Set<string> {
  if (baseKeys) return baseKeys;
  const probe = new Projectile(scene, -9999, -9999, src.texture.key, 0, true);
  baseKeys = new Set(Object.keys(probe));
  probe.destroy();
  for (const k of ['body', 'data', 'input', 'scene', 'displayList', 'parentContainer', 'preFX', 'postFX']) baseKeys.add(k);
  return baseKeys;
}

export function cloneProjectile(
  scene: Phaser.Scene, group: Phaser.Physics.Arcade.Group, src: Projectile,
  x: number, y: number, ang: number, speed: number, damage: number, scale = 1,
): Projectile | null {
  if (!src.texture) return null;
  const c = new Projectile(scene, x, y, src.texture.key, damage, src.isFromPlayer);
  if (src.frame?.name !== undefined && src.frame.name !== '__BASE') c.setFrame(src.frame.name);
  const base = projectileBaseKeys(scene, src);
  const rec = src as unknown as Record<string, unknown>;
  const out = c as unknown as Record<string, unknown>;
  for (const k of Object.keys(rec)) {
    if (base.has(k) || k.startsWith('_')) continue;
    const v = rec[k];
    // Numbers, strings, flags, callbacks and data are the effects; anything that lives in the
    // scene (a trail, a timer, a tween) belongs to the original. Collections are copied, so a
    // copy skips whoever the original already went through but does not write into its list.
    if (v === null || typeof v !== 'object') { out[k] = v; continue; }
    if (v instanceof Phaser.GameObjects.GameObject || v instanceof Phaser.Time.TimerEvent || v instanceof Phaser.Tweens.Tween) continue;
    if (v instanceof Set) out[k] = new Set(v);
    else if (v instanceof Map) out[k] = new Map(v);
    else if (Array.isArray(v)) out[k] = [...v];
    else if (Object.getPrototypeOf(v) === Object.prototype) out[k] = { ...(v as object) };
    else out[k] = v;
  }
  c.isPowered = src.isPowered;
  c.perkBoost = src.perkBoost;
  c.isHeal = src.isHeal;
  c.portalUsed = src.portalUsed;
  c.ruinRusted = src.ruinRusted;
  c.hitOverride = src.hitOverride;
  c.landed = src.landed;
  const data = src.data?.getAll?.();
  if (data) for (const [k, v] of Object.entries(data)) c.setData(k, v);
  c.setScale(src.scaleX * scale, src.scaleY * scale);
  c.setAlpha(src.alpha);
  c.setBlendMode(src.blendMode);
  c.setDepth(src.depth);
  if (src.isTinted) c.setTint(src.tintTopLeft, src.tintTopRight, src.tintBottomLeft, src.tintBottomRight);
  const srcBody = src.body as Phaser.Physics.Arcade.Body | null;
  const srcAng = srcBody ? Math.atan2(srcBody.velocity.y, srcBody.velocity.x) : ang;
  c.setRotation(src.rotation + (ang - srcAng));
  group.add(c);
  const body = c.body as Phaser.Physics.Arcade.Body | null;
  if (body && srcBody) body.setAllowGravity(srcBody.allowGravity);
  c.launch(Math.cos(ang) * speed, Math.sin(ang) * speed);
  return c;
}

/** The kit's own extras on a shot as they are now: a hit writes on the original ("already spent"), and its later copies must not inherit that. */
export function shotExtras(scene: Phaser.Scene, src: Projectile): Record<string, unknown> {
  const base = projectileBaseKeys(scene, src);
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(src as unknown as Record<string, unknown>)) {
    if (base.has(k) || k.startsWith('_') || v instanceof Phaser.GameObjects.GameObject || v instanceof Phaser.Time.TimerEvent || v instanceof Phaser.Tweens.Tween) continue;
    out[k] = v instanceof Set ? new Set(v) : v instanceof Map ? new Map(v) : Array.isArray(v) ? [...v] : v;
  }
  return out;
}

export function applyShotExtras(to: Projectile, extras: Record<string, unknown>): void {
  const out = to as unknown as Record<string, unknown>;
  for (const [k, v] of Object.entries(extras)) out[k] = v instanceof Set ? new Set(v) : v instanceof Map ? new Map(v) : Array.isArray(v) ? [...v] : v;
}
