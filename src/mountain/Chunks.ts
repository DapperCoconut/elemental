import type Phaser from 'phaser';
import { hash } from '../boss/venom/VenomShapes';
import { ROOM, cos, hypot, sin, type G, type Pt } from './Field';
import { cloud, css, light, paintGrove, show, sky, still, type Ctx } from './Paint';

/** The four strokes that take the world apart, as a point on each and its angle. */
export const STROKES: readonly { x: number; y: number; a: number }[] = [{ x: 325, y: 300, a: 1.27 }, { x: 640, y: 300, a: 1.84 }, { x: 480, y: 212, a: 0.11 }, { x: 480, y: 398, a: -0.14 }];

function split(p: Pt[], x: number, y: number, a: number): Pt[][] {
  const s = (q: Pt): number => (q.y - y) * cos(a) - (q.x - x) * sin(a), out: Pt[][] = [[], []];
  p.forEach((q, i) => { const n = p[(i + 1) % p.length], u = s(q), w = s(n); out[u >= 0 ? 0 : 1].push(q); if (u * w < 0) { const k = u / (u - w), c = { x: q.x + (n.x - q.x) * k, y: q.y + (n.y - q.y) * k }; out[0].push(c); out[1].push(c); } });
  return out.filter((o) => o.length > 2);
}
const inPoly = (p: Pt[], x: number, y: number): boolean => { let on = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i].y > y !== p[j].y > y && x < ((p[j].x - p[i].x) * (y - p[i].y)) / (p[j].y - p[i].y) + p[i].x) on = !on; return on; };

export function paintSky(c: Ctx): void { sky(c, 960, 640, [[0, 0x3a4fa8], [0.45, 0xd87aa8], [0.8, 0xffb892], [1, 0xffe6c0]]); light(c, 700, 560, 420, 0xfff0c0, 0.75); for (let i = 0; i < 60; i++) { c.fillStyle = css(0xffffff, 0.5 * hash(i)); c.fillRect(hash(i * 3) * 960, hash(i * 7) * 230, 2, 2); } }

interface Chunk { poly: Pt[]; c: Pt; img: Phaser.GameObjects.Image; bob: number; /** When it began to go, or 0. */ going: number; gone: boolean; x: number; y: number }

/** What is left of the grove: nine pieces of its ground, dropping through the sky with everybody on them. */
export class Chunks {
  readonly list: Chunk[] = []; private clouds: { img: Phaser.GameObjects.Image; v: number }[] = []; private t = 0; private back: Phaser.GameObjects.Image;
  constructor(scene: Phaser.Scene) {
    const k = 1.5, M = 60; this.back = show(scene, still(scene, 'mountain-fall-sky', 960, 640, 1, paintSky), 0, 0, 1, -49);
    for (let i = 0; i < 9; i++) { const key = still(scene, `mountain-fall-cloud-${i % 4}`, 520, 190, 1, (c) => cloud(c, 260, 110, 480, i * 17, 0xfff0ec, 0xd9a0c0, 0.85)); this.clouds.push({ img: scene.add.image(hash(i * 3) * 960, hash(i * 5) * 800, key).setDepth(-48 + (i > 6 ? 0.5 : 0)).setScale(0.5 + (i / 9) * 0.9).setAlpha(0.55 + (i / 9) * 0.35), v: 190 + i * 62 }); }
    let parts: Pt[][] = [[{ x: ROOM.l - 16, y: ROOM.t - 16 }, { x: ROOM.r + 16, y: ROOM.t - 16 }, { x: ROOM.r + 16, y: ROOM.b + 12 }, { x: ROOM.l - 16, y: ROOM.b + 12 }]]; for (const s of STROKES) parts = parts.flatMap((p) => split(p, s.x, s.y, s.a));
    const ground = document.createElement('canvas'); ground.width = 960 * k; ground.height = 640 * k; const gc = ground.getContext('2d')!; gc.scale(k, k); paintGrove(gc, true);
    parts.forEach((p, i) => {
      const c = { x: p.reduce((n, q) => n + q.x, 0) / p.length, y: p.reduce((n, q) => n + q.y, 0) / p.length }, poly = p.map((q) => { const d = hypot(q.x - c.x, q.y - c.y); return { x: q.x - ((q.x - c.x) / d) * 17, y: q.y - ((q.y - c.y) / d) * 15 }; }), x0 = Math.min(...poly.map((q) => q.x)), y0 = Math.min(...poly.map((q) => q.y)), w = Math.max(...poly.map((q) => q.x)) - x0, h = Math.max(...poly.map((q) => q.y)) - y0, key = `mountain-chunk-${i}`;
      if (scene.textures.exists(key)) scene.textures.remove(key);
      still(scene, key, w + 20, h + M + 20, k, (g) => {
        const path = (dy: number, q = 1): void => { g.beginPath(); for (const v of poly) g.lineTo(c.x - x0 + (v.x - c.x) * q + 10, c.y - y0 + (v.y - c.y) * q + 10 + dy); g.closePath(); }, n = 11;
        for (let j = n; j > 0; j--) { g.fillStyle = css([0x2a1220, 0x3c1a2e, 0x54263e][j % 3]); path(j * 4.4, 1 - (j / n) * 0.12); g.fill(); }
        g.save(); path(0); g.clip(); g.drawImage(ground, 10 - x0, 10 - y0, 960, 640); g.restore(); g.lineWidth = 3; g.strokeStyle = css(0xffe4ee, 0.95); path(0, 0.993); g.stroke();
      });
      this.list.push({ poly, c, img: scene.add.image(x0 - 10, y0 - 10, key).setOrigin(0).setScale(1 / k).setDepth(-46), bob: i * 1.7, going: 0, gone: false, x: x0 - 10, y: y0 - 10 });
    });
    scene.events.once('shutdown', () => { for (const q of ['mountain-fall-sky', ...parts.map((_, i) => `mountain-chunk-${i}`), ...[0, 1, 2, 3].map((i) => `mountain-fall-cloud-${i}`)]) if (scene.textures.exists(q)) scene.textures.remove(q); });
  }
  private off(c: Chunk): number { return sin(this.t * 1.3 + c.bob) * 4; }
  /** Whether there is ground there to stand on. */
  holds(x: number, y: number): boolean { return this.list.some((c) => !c.gone && inPoly(c.poly, x, y - this.off(c))); }
  nearest(x: number, y: number): Pt { const l = this.list.filter((c) => !c.going); return l.reduce((a, b) => (hypot(a.c.x - x, a.c.y - y) < hypot(b.c.x - x, b.c.y - y) ? a : b)).c; }
  get standing(): number { return this.list.filter((c) => !c.going).length; }
  /** Let the one furthest from the middle go. */
  drop(): void { const l = this.list.filter((c) => !c.going).sort((a, b) => hypot(b.c.x - ROOM.cx, (b.c.y - ROOM.cy) * 1.6) - hypot(a.c.x - ROOM.cx, (a.c.y - ROOM.cy) * 1.6)); if (l.length > 4) l[0].going = this.t; }
  step(dt: number): void {
    this.t += dt; for (const c of this.clouds) { c.img.y -= c.v * dt; if (c.img.y < -160) { c.img.y = 800; c.img.x = Math.random() * 960; } }
    for (const c of this.list) { const k = c.going ? this.t - c.going : 0; if (c.gone) { const u = Math.min(1, (k - 1.5) / 1.1); c.img.setScale((1 - u * 0.75) / 1.5).setAlpha(1 - u).setPosition(c.x + (c.c.x - c.x) * u * 0.75, c.y + (c.c.y - c.y) * u * 0.75 + u * 90); if (u >= 1) c.img.setVisible(false); continue; } c.img.setPosition(c.x + (k ? sin(this.t * 60) * 3 : 0), c.y + this.off(c)); if (k > 1.5) c.gone = true; }
  }
  /** A piece about to go is marked. */
  draw(g: G): void { for (const c of this.list) if (c.going && !c.gone) { g.fillStyle(0xff2448, 0.16 + 0.14 * sin(this.t * 22)); g.fillPoints(c.poly as never, true); g.lineStyle(3, 0xff2448, 0.9); g.strokePoints(c.poly as never, true); } }
  close(): void { for (const c of this.clouds) c.img.destroy(); for (const c of this.list) c.img.destroy(); this.back.destroy(); }
}
