import Phaser from 'phaser';
import type { Night, Side } from './Night';
import { HEAT_S, SIDES } from './Night';
import { PER_RAD, VIEW, doorKey, still } from './NightArt';
import { GRATES, HANDLES, LAMP_AT, alarmAt, doorBox, slitAt } from './Rooms';
import type { V3 } from './Render';

/**
 * The office as you see it from the chair. Everything is put together on one unrolled picture (`pano`): the room under
 * each of its lights, whoever is in the doorways, the doors, the moth. A strip of narrow columns then bends that picture
 * back into straight lines for whichever way you look.
 */

export type Handle = keyof typeof HANDLES;
type Img = Phaser.GameObjects.Image;
/** Narrow, because each column is two flat triangles: wide ones put teeth on every line. */
const COLS = 640, F = 480 / Math.tan((39 * Math.PI) / 180);
export const YAW_MAX = 1.02;
const spot = (p: V3): [number, number] => { const q = VIEW.spot(p[0], p[1], p[2])!; return [q[0], q[1]]; };

export class NightOffice {
  yaw = 0; private vy = 0;
  private pano: Phaser.Textures.DynamicTexture; private rope: Phaser.GameObjects.Rope; private g: Phaser.GameObjects.Graphics; private pool: Img[] = []; private used = 0; private list: Phaser.GameObjects.GameObject[] = [];
  private lampK = 1; private lit: Record<Side, number> = { left: 0, right: 0 }; private flick = 1; private moth = { x: VIEW.w / 2, y: 60 };

  constructor(private scene: Phaser.Scene) {
    const key = 'night-pano'; if (scene.textures.exists(key)) scene.textures.remove(key);
    this.pano = scene.textures.addDynamicTexture(key, VIEW.w, VIEW.h)!; this.pano.setFilter(Phaser.Textures.FilterMode.LINEAR);
    this.g = scene.make.graphics({}, false);
    this.rope = scene.add.rope(0, 0, key, undefined, Array.from({ length: COLS + 1 }, (_, i) => new Phaser.Math.Vector2(i, 0))).setDepth(0);
    this.bend();
  }
  destroy(): void { for (const i of this.pool) i.destroy(); this.g.destroy(); this.rope.destroy(); if (this.scene.textures.exists('night-pano')) this.scene.textures.remove('night-pano'); }
  setVisible(v: boolean): void { this.rope.setVisible(v); }

  /** Turn by a push of −1 to 1. */
  turn(push: number, dt: number): void { this.vy += (push * 2.9 - this.vy) * Math.min(1, dt * 9); this.yaw = Phaser.Math.Clamp(this.yaw + this.vy * dt, -YAW_MAX, YAW_MAX); if (Math.abs(this.yaw) >= YAW_MAX) this.vy = 0; }

  /** Where something in the room is on the screen, or null when it is out of view. */
  toScreen(p: V3): { x: number; y: number; r: number } | null {
    const a = Math.atan2(p[0], p[2]) - this.yaw; if (Math.abs(a) > 0.75) return null;
    const d = Math.hypot(p[0], p[2]), c = Math.cos(a); return { x: 480 + Math.tan(a) * F, y: 320 - ((p[1] - 1.28) / d / c) * F, r: F / d / c };
  }
  handleAt(x: number, y: number): Handle | null {
    let best: Handle | null = null, bd = Infinity;
    for (const [k, h] of Object.entries(HANDLES) as [Handle, { at: V3; r: number }][]) { const s = this.toScreen(h.at); if (!s) continue; const d = Math.hypot(s.x - x, s.y - y); if (d < Math.max(24, h.r * s.r) && d < bd) { bd = d; best = k; } }
    return best;
  }

  private img(name: string, alpha: number, o: { add?: boolean; tint?: number; dx?: number; dy?: number } = {}): Img | null {
    const s = still(name); if (!s || alpha <= 0.004) return null;
    const i = this.pool[this.used] ?? (this.pool[this.used] = this.scene.make.image({ key: s.key }, false).setOrigin(0)); this.used++;
    i.setTexture(s.key).setCrop().setScale(1).setRotation(0).setPosition(s.x + (o.dx ?? 0), s.y + (o.dy ?? 0)).setAlpha(alpha).setBlendMode(o.add ? Phaser.BlendModes.ADD : Phaser.BlendModes.NORMAL).clearTint(); if (o.tint !== undefined) i.setTint(o.tint);
    this.list.push(i); return i;
  }

  draw(n: Night, dt: number, over: Handle | null): void {
    const { g } = this, t = n.t; g.clear(); this.used = 0; this.list = [];
    const sights = n.sightings(), here = sights.find((s) => s.at === 'office'), wild = here ? 0.35 + here.near * 0.65 : 0;
    // The mains is never quite steady; with the moth in it is not steady at all.
    this.flick = here ? (Math.sin(t * 41) * Math.sin(t * 17.3) > 0.62 - wild * 0.75 ? 0.25 : 0.86) : Math.sin(t * 13.7) * Math.sin(t * 2.3) * Math.sin(t * 0.7) > 0.72 ? 0.82 : 1;
    this.lampK += ((n.lamp ? 1 : 0) - this.lampK) * Math.min(1, dt * 14); const lamp = this.lampK * this.flick, night = n.out ? 0.42 : 0.75;
    this.img('office-night', night); if (night < 1) g.setAlpha(1);
    this.img('office-lamp', lamp, { add: true });
    for (const side of SIDES) {
      const d = n.doors[side]; this.lit[side] += ((d.light ? 1 : 0) - this.lit[side]) * Math.min(1, dt * 22); const l = this.lit[side] * (0.85 + 0.15 * Math.sin(t * 47)) * (here ? this.flick : 1);
      this.img(`office-${side}`, l, { add: true });
      for (const s of sights) if (typeof s.at === 'object' && 'door' in s.at && s.at.door === side) {
        const key = doorKey(s.who, side, s.pose), sway = s.who === 'longlegs' ? Math.sin(t * 0.9) * 1.5 : 0;
        this.img(key, 0.9, { tint: 0x1c1a26, dx: sway }); this.img(key, l, { dx: sway });
        this.img(`${key}:glow`, s.who === 'longlegs' ? (Math.sin(t * 0.8 + 1) > 0.985 ? 0.1 : 1) : l, { add: true, dx: sway });
      }
      const run = n.entities.find((e) => e.id === 'sprinter') as { run?: { side: Side; left: number } | null } | undefined;
      if (run?.run?.side === side && run.run.left < 0.4) { const key = doorKey('sprinter', side, 'run'); this.img(key, 1, { tint: 0x60504c }); this.img(key, l); this.img(`${key}:glow`, 1, { add: true }); }
    }
    this.img('office-glow', lamp, { add: true });
    for (const side of SIDES) {
      const d = n.doors[side], k = Phaser.Math.Clamp((t - d.at) / 0.16, 0, 1), down = d.shut ? k * k : 1 - k; if (down <= 0.01) continue;
      const s = still(`slab-${side}-night`); if (!s) continue; const up = (1 - down) * s.h, shake = Math.max(0, 1 - (t - d.bang) / 0.4) * 5 * Math.sin(t * 90);
      for (const [name, a, add] of [[`slab-${side}-night`, 0.75, false], [`slab-${side}-lamp`, lamp, true]] as const) this.img(name, a, { add, dy: -up, dx: shake })?.setCrop(0, up, s.w, s.h - up);
      const who = sights.find((q) => typeof q.at === 'object' && 'door' in q.at && q.at.door === side && q.who === 'longlegs');
      if (who && down > 0.97) { const [x, y] = spot(slitAt(side)), o = Math.sin(t * 0.9) * 3; for (const e of [-1, 1]) { g.fillStyle(0xfff6e0, 0.25); g.fillCircle(x + o + e * 7, y, 6); g.fillStyle(0xfff6e0, 1); g.fillCircle(x + o + e * 7, y, 2.6); } }
    }
    this.grates(n, sights.find((s) => typeof s.at === 'object' && 'grate' in s.at), lamp);
    this.marks(n, lamp, over);
    this.list.push(g);
    if (here) {
      // Round and round the lamp, and a little nearer every time.
      const [lx, ly] = spot(LAMP_AT), a = t * 2.1, tx = lx - 95 + Math.cos(a) * 85, ty = ly - 92 + Math.sin(a * 1.7) * 38; this.moth.x += (tx - this.moth.x) * Math.min(1, dt * 5); this.moth.y += (ty - this.moth.y) * Math.min(1, dt * 5);
      const f = `beat${[0, 1, 2, 1][Math.floor(t * 17) % 4]}`, k = 0.62 + here.near * 0.4, roll = Math.sin(a) * 0.16;
      for (const [name, al, add, tint] of [[f, 1, false, 0x34303c], [f, 0.25 + 0.75 * lamp, false, 0xffffff], [`${f}:glow`, 0.9, true, 0xffffff]] as const) { const i = this.img(name, al, { add, tint }); i?.setPosition(this.moth.x - Math.cos(roll) * 150 * k + Math.sin(roll) * 105 * k, this.moth.y - Math.cos(roll) * 105 * k - Math.sin(roll) * 150 * k).setScale(k).setRotation(roll); }
    } else { this.moth.x = VIEW.w * 0.5; this.moth.y = -160; }
    this.pano.clear(); this.pano.draw(this.list); this.bend();
  }

  /** Dust, a grate that shakes, and at the last an eye behind it. */
  private grates(n: Night, s: { at: unknown; near: number } | undefined, lamp: number): void {
    const { g } = this, t = n.t;
    GRATES.forEach((p, i) => {
      const [x, y] = spot(p), hot = t - n.heated[i], w = (0.36 / Math.hypot(p[0], p[2])) * PER_RAD, h = w * 0.66;
      if (hot < HEAT_S + 0.8) { const k = 1 - Math.max(0, hot - HEAT_S) / 0.8; g.fillStyle(0xff5a18, 0.34 * k); g.fillRect(x - w * 0.86, y - h * 0.8, w * 1.72, h * 1.6); for (let j = 0; j < 7; j++) { const f = (hot * 1.6 + j / 7) % 1; g.fillStyle(0xffa050, 0.4 * k * (1 - f)); g.fillCircle(x + Math.sin(j * 2.3 + t * 3) * w * 0.7, y - f * 30, 2 + f * 5); } }
      if (!s || (s.at as { grate: number }).grate !== i) return;
      const k = s.near, box = [x - w * 1.02, y - h * 1.08, w * 2.04, h * 2.16] as const, jx = Math.sin(t * 83) * 2.6 * k, jy = Math.cos(t * 71) * 1.8 * k;
      if (k > 0.12 && Math.sin(t * 5.1) > -0.4 - k) for (const [name, a, add] of [['office-night', 0.75, false], ['office-lamp', lamp, true]] as const) { const m = this.img(name, a, { add, dx: jx, dy: jy }); m?.setCrop(box[0], box[1], box[2], box[3]); }
      for (let j = 0; j < 12; j++) { const f = (t * (0.5 + k * 0.5) + j * 0.083) % 1; g.fillStyle(0xb8ac98, 0.75 * k * (1 - f)); g.fillCircle(x + Math.sin(j * 5.7) * w * 0.85, y + h + f * f * 150, 1 + (j % 3) * 0.5); }
      if (k > 0.6) { const e = (k - 0.6) / 0.4, ex = x + Math.sin(t * 1.3) * 6; g.fillStyle(0x7aff4a, 0.22 * e); g.fillCircle(ex, y, 17); g.fillStyle(0x7aff4a, 0.9 * e); g.fillCircle(ex, y, 9); g.fillStyle(0x050803, e); g.fillEllipse(ex, y, 3.4, 15); for (let q = -3; q <= 3; q++) { g.fillStyle(0x24262c, 1); g.fillRect(x - w * 0.8, y + q * 6.4 - 1.2, w * 1.6, 2.4); } }
    });
  }
  /** Lamps, buttons, and a line round whatever the pointer is on. */
  private marks(n: Night, lamp: number, over: Handle | null): void {
    const { g } = this, t = n.t, dot = (p: V3, c: number, r: number, a: number): void => { const [x, y] = spot(p); g.fillStyle(c, a * 0.28); g.fillCircle(x, y, r * 2.6); g.fillStyle(c, a); g.fillCircle(x, y, r); };
    for (const side of SIDES) {
      const s = side === 'left' ? 'L' : 'R', d = n.doors[side], run = (n.entities.find((e) => e.id === 'sprinter') as { run?: { side: Side } | null } | undefined)?.run;
      if (run?.side === side) { const [x, y] = spot(alarmAt(side)), k = Math.sin(t * 16) > 0 ? 1 : 0.25; g.fillStyle(0xff2010, 0.2 * k); g.fillCircle(x, y, 46); g.fillStyle(0xff2010, 0.35 * k); g.fillCircle(x, y, 22); g.fillStyle(0xffb0a0, k); g.fillCircle(x, y, 7); }
      if (!n.out) { dot(HANDLES[`door${s}`].at, d.shut ? 0x50ff80 : 0xff4030, 4.5, 0.95); dot(HANDLES[`light${s}`].at, d.light ? 0xffffff : 0xc8c090, 4, d.light ? 1 : 0.5); }
    }
    for (const i of [0, 1, 2] as const) if (!n.out) dot(HANDLES[`heat${i}`].at, t - n.heated[i] < HEAT_S ? 0xff7a20 : n.heatReady ? 0xff4a30 : 0x3a2420, 3.6, 0.95);
    if (n.dark) return; void lamp;
    if (over) { const h = HANDLES[over], [x, y] = spot(h.at), r = (h.r / Math.hypot(h.at[0], h.at[2])) * PER_RAD * 0.8; g.lineStyle(2, 0xffffff, 0.55); g.strokeRoundedRect(x - r, y - r, r * 2, r * 2, 5); }
  }
  /** The door's own corners, for tests and hints. */
  static doorBox = doorBox;

  private bend(): void {
    const { rope } = this, v = rope.vertices as unknown as Float32Array, half = VIEW.w / 2 / PER_RAD, up = VIEW.h / 2 / PER_RAD;
    for (let i = 0; i <= COLS; i++) { const a = Phaser.Math.Clamp(-half + (2 * half * i) / COLS - this.yaw, -1.25, 1.25), x = 480 + Math.tan(a) * F, h = (up * F) / Math.cos(a), k = i * 4; v[k] = x; v[k + 1] = 320 - h; v[k + 2] = x; v[k + 3] = 320 + h; }
    rope.dirty = false;
  }
}
