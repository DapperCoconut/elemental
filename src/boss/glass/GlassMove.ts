/**
 * How everybody moves in Glass's tower, and what they move among: gravity, one jump, thin glass, and the things
 * that cut. No Phaser in here, and everything that moves by itself is a plain function of the clock, so the check script can
 * play a course ahead of time and find a way up it. Seconds and pixels throughout.
 */

export const GRAV = 1750, JUMP_V = 640, RUN = 232, MAX_FALL = 880, BOUNCE_V = 1000;
/** Letting go of SPACE on the way up keeps this much of the rise. */
export const JUMP_CUT = 0.45;
export const COYOTE = 0.1, BUFFER = 0.13;
/** From the middle of the body to its feet, and to its sides. */
export const FEET = 18, HALF = 12;
export const HURT_R = 13;
/** How long a cracked pane holds after you land, and how long until it is back. */
export const CRACK_HOLD = 0.62, CRACK_BACK = 3.2;

const TAU = Math.PI * 2;

/** There and back: from the place it is drawn at to `dx`, `dy` away. */
export interface Glide { dx: number; dy: number; period: number; phase?: number }

/** `x` is the left edge, `y` the top. You rise through all of them; S drops through all but a floor. */
export interface Pane { x: number; y: number; w: number; kind: 'slab' | 'pane' | 'crack' | 'bounce' | 'floor'; glide?: Glide }

export type Hazard =
  /** A spinning blade, still, gliding, or going round `x`, `y` at `orbit`. */
  | { kind: 'blade'; x: number; y: number; r: number; glide?: Glide; orbit?: number; period?: number; phase?: number }
  /** Light through a prism. It turns from `a0` to `a1` and back, and shines for `on` out of every `every` seconds. */
  | { kind: 'beam'; x: number; y: number; a0: number; a1: number; period: number; len: number; on: number; every: number; phase?: number }
  /** A mouth in the wall that spits a splinter every `every` seconds. */
  | { kind: 'spitter'; x: number; y: number; a: number; speed: number; every: number; range: number; phase?: number }
  /** Broken glass standing on something. */
  | { kind: 'spikes'; x: number; y: number; w: number };

export const BEAM_WARN = 0.7;

const swing = (g: { period: number; phase?: number }, t: number): number => 0.5 - 0.5 * Math.cos((t / g.period + (g.phase ?? 0)) * TAU);
const wrap = (v: number, m: number): number => ((v % m) + m) % m;

export function paneAt(p: Pane, t: number): { x: number; y: number } {
  if (!p.glide) return p;
  const k = swing(p.glide, t);
  return { x: p.x + p.glide.dx * k, y: p.y + p.glide.dy * k };
}

export function bladeAt(h: Extract<Hazard, { kind: 'blade' }>, t: number): { x: number; y: number } {
  if (h.orbit) { const a = (t / (h.period ?? 3) + (h.phase ?? 0)) * TAU; return { x: h.x + Math.cos(a) * h.orbit, y: h.y + Math.sin(a) * h.orbit }; }
  if (!h.glide) return h;
  const k = swing(h.glide, t);
  return { x: h.x + h.glide.dx * k, y: h.y + h.glide.dy * k };
}

/** Where the beam points, whether it burns, and 0–1 how near it is to burning. */
export function beamAt(h: Extract<Hazard, { kind: 'beam' }>, t: number): { a: number; lit: boolean; warn: number } {
  const u = wrap(t + (h.phase ?? 0) * h.every, h.every), left = h.every - u;
  return { a: h.a0 + (h.a1 - h.a0) * swing(h, t), lit: u < h.on, warn: u >= h.on && left < BEAM_WARN ? 1 - left / BEAM_WARN : 0 };
}

/** The splinter in the air, if there is one, and 0–1 how near the next is. */
export function splinterAt(h: Extract<Hazard, { kind: 'spitter' }>, t: number): { x: number; y: number; flying: boolean; warn: number } {
  const u = wrap(t + (h.phase ?? 0) * h.every, h.every), d = u * h.speed, left = h.every - u;
  return { x: h.x + Math.cos(h.a) * d, y: h.y + Math.sin(h.a) * d, flying: d < h.range, warn: left < 0.45 ? 1 - left / 0.45 : 0 };
}

export function segDist(px: number, py: number, x0: number, y0: number, x1: number, y1: number): number {
  const dx = x1 - x0, dy = y1 - y0, k = Math.max(0, Math.min(1, ((px - x0) * dx + (py - y0) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(px - x0 - dx * k, py - y0 - dy * k);
}

/** Does it touch a body at `x`, `y`? */
export function cuts(h: Hazard, x: number, y: number, t: number): boolean {
  switch (h.kind) {
    case 'blade': { const p = bladeAt(h, t); return Math.hypot(x - p.x, y - p.y) < h.r * 0.86 + HURT_R; }
    case 'beam': { const b = beamAt(h, t); return b.lit && segDist(x, y, h.x, h.y, h.x + Math.cos(b.a) * h.len, h.y + Math.sin(b.a) * h.len) < 5 + HURT_R; }
    case 'spitter': { const s = splinterAt(h, t); return s.flying && Math.hypot(x - s.x, y - s.y) < 6 + HURT_R; }
    case 'spikes': return x > h.x - 6 && x < h.x + h.w + 6 && y + FEET > h.y - 14 && y < h.y;
  }
}

/** What a body stands and falls among. */
export interface Ground {
  panes: Pane[];
  /** When each cracked pane was last landed on. */
  landed: Map<Pane, number>;
  /** A pane that is not there now: the course still rising, or a crack that has gone. */
  gone?: (p: Pane, t: number) => boolean;
}

export const crackGone = (g: Ground, p: Pane, t: number): boolean => {
  const at = g.landed.get(p);
  return at !== undefined && t - at > CRACK_HOLD && t - at < CRACK_BACK;
};
export const isGone = (g: Ground, p: Pane, t: number): boolean => crackGone(g, p, t) || !!g.gone?.(p, t);

export interface Keys { left: boolean; right: boolean; down: boolean; jump: boolean }

export interface Body {
  x: number; y: number; vx: number; vy: number;
  on: Pane | null;
  /** Since the last footing, and since SPACE went down: both only ever count for an instant. */
  air: number; asked: number;
  /** Rising on its own jump, so letting go cuts it short. */
  jumping: boolean;
  /** The keys do nothing for this long: just knocked back. */
  dazed: number;
  /** What happened on the last step. */
  did: '' | 'jump' | 'land' | 'bounce';
}

export const newBody = (x: number, y: number): Body => ({ x, y, vx: 0, vy: 0, on: null, air: 9, asked: 9, jumping: false, dazed: 0, did: '' });

/** One moment for one body. `t` is the clock at the end of it. */
export function moveBody(b: Body, k: Keys, dt: number, g: Ground, t: number): void {
  b.did = '';
  const free = b.dazed <= 0; b.dazed = Math.max(0, b.dazed - dt);
  const t0 = t - dt;
  // Carried by what it stands on.
  if (b.on) {
    if (isGone(g, b.on, t)) b.on = null;
    else { const a = paneAt(b.on, t0), c = paneAt(b.on, t); b.x += c.x - a.x; b.y = c.y - FEET; b.vy = 0; b.air = 0; }
  }
  if (!b.on) b.air += dt;
  b.asked += dt;

  const want = free ? ((k.right ? 1 : 0) - (k.left ? 1 : 0)) * RUN : 0;
  const pull = (b.on ? 2600 : free ? 1700 : 500) * dt;
  b.vx += Math.max(-pull, Math.min(pull, want - b.vx));

  if (free && b.asked < BUFFER && b.air < COYOTE && !(b.jumping && b.vy < 0)) {
    b.vy = -JUMP_V; b.on = null; b.air = b.asked = 9; b.jumping = true; b.did = 'jump';
  } else if (b.jumping && !k.jump && b.vy < 0) { b.vy *= JUMP_CUT; b.jumping = false; }

  const y0 = b.y;
  if (!b.on) {
    // Half the pull before and half after, so the height is the same at any frame rate.
    const v = b.vy; b.vy = Math.min(MAX_FALL, b.vy + GRAV * dt); b.y += ((v + b.vy) / 2) * dt;
    if (b.vy >= 0) b.jumping = false;
  }
  b.x += b.vx * dt;

  if (b.on) {
    const p = b.on, at = paneAt(p, t);
    if (b.x < at.x - HALF * 0.7 || b.x > at.x + p.w + HALF * 0.7) b.on = null;
    else if (k.down && free && p.kind !== 'floor') { b.on = null; b.air = 9; b.y += 2; }
    return;
  }
  if (b.vy < 0) return;
  for (const p of g.panes) {
    if (isGone(g, p, t) || (k.down && free && p.kind !== 'floor')) continue;
    const a = paneAt(p, t0), c = paneAt(p, t);
    if (b.x < c.x - HALF * 0.7 || b.x > c.x + p.w + HALF * 0.7) continue;
    if (y0 + FEET > a.y + 3 || b.y + FEET < c.y) continue;
    b.y = c.y - FEET;
    if (p.kind === 'bounce') { b.vy = -BOUNCE_V; b.on = null; b.air = 9; b.jumping = false; b.did = 'bounce'; g.landed.set(p, t); return; }
    b.on = p; b.vy = 0; b.air = 0; b.did = 'land';
    if (p.kind === 'crack' && !g.landed.has(p)) g.landed.set(p, t);
    else if (p.kind === 'crack' && t - g.landed.get(p)! > CRACK_BACK) g.landed.set(p, t);
    return;
  }
}

/** A frame, cut into pieces small enough that nothing is skipped over. */
export function stepBody(b: Body, k: Keys, dt: number, g: Ground, t: number): Body['did'] {
  const n = Math.max(1, Math.ceil(dt / 0.009)); let did: Body['did'] = '';
  for (let i = 1; i <= n; i++) { moveBody(b, k, dt / n, g, t - dt + (dt * i) / n); if (b.did && did !== 'jump') did = b.did; }
  return did;
}
