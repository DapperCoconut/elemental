import { routeOpen } from '../../isles/IslesRegistry';
import * as Save from '../../isles/IslesSave';
import { SINS } from '../../isles/sea/Runes';
import { FONT_DISPLAY, FONT_UI } from '../../ui';
import { clamp, type Dot, type G, gap, type Sea } from './Parts';
import { drawCrown } from './WreckArt';
import { ALL_SEA, SEA_H, SEA_W, shutOut, SIDE_SEAS } from './Waters';

/** The chart in the corner, the same chart over the whole screen on M, and the marks at the edge of the screen for what is just off it. */

const W = ALL_SEA.x1 - ALL_SEA.x0, H = ALL_SEA.y1 - ALL_SEA.y0;

/** One little sign for each kind of thing, the same on the chart and at the edge. */
export function mark(g: G, d: Pick<Dot, 'kind' | 'color' | 'dim'>, x: number, y: number, r: number): void {
  const a = d.dim ? 0.4 : 1, c = d.color, tri = (q: number[], col: number): void => { g.fillStyle(col, a); g.fillTriangle(x + q[0] * r, y + q[1] * r, x + q[2] * r, y + q[3] * r, x + q[4] * r, y + q[5] * r); };
  if (d.kind === 'wreck' || d.kind === 'ghost') { g.fillStyle(c, a); g.slice(x, y + r * 0.1, r, 0.1, Math.PI - 0.1); g.fillPath(); g.lineStyle(Math.max(1, r * 0.22), c, a); g.lineBetween(x, y, x + r * 0.3, y - r); tri([0.3, -0.95, 0.9, -0.3, 0.14, -0.3], c); } else if (d.kind === 'current') { g.lineStyle(Math.max(1.2, r * 0.3), c, a); for (const k of [-0.5, 0.35]) { g.beginPath(); g.moveTo(x - r, y + k * r); g.lineTo(x - r * 0.3, y + (k - 0.35) * r); g.lineTo(x + r * 0.3, y + (k + 0.25) * r); g.lineTo(x + r, y + (k - 0.1) * r); g.strokePath(); } } else if (d.kind === 'islet') { g.fillStyle(c, a); g.fillEllipse(x, y + r * 0.35, r * 2, r); g.lineStyle(Math.max(1, r * 0.25), 0x3a8a4a, a); g.lineBetween(x, y + r * 0.2, x + r * 0.2, y - r * 0.8); g.fillStyle(0x3a8a4a, a); g.fillEllipse(x + r * 0.2, y - r * 0.8, r * 1.2, r * 0.5); } else if (d.kind === 'gulper') { g.fillStyle(c, a); g.fillCircle(x, y, r * 0.85); tri([-0.6, 0, -1.3, -0.6, -1.3, 0.6], c); g.fillStyle(0xffffff, a); g.fillCircle(x + r * 0.3, y - r * 0.2, r * 0.32); g.fillStyle(0x101018, a); g.fillCircle(x + r * 0.38, y - r * 0.2, r * 0.16); } else if (d.kind === 'cross') { g.lineStyle(Math.max(2, r * 0.45), c, a); g.lineBetween(x - r * 0.8, y - r * 0.8, x + r * 0.8, y + r * 0.8); g.lineBetween(x + r * 0.8, y - r * 0.8, x - r * 0.8, y + r * 0.8); } else if (d.kind === 'goal') { g.fillStyle(0x3a2410, a); g.fillRect(x - r, y - r, r * 2, r * 2); g.fillStyle(c, a); g.fillRect(x - r * 0.75, y - r * 0.75, r * 1.5, r * 1.5); g.lineStyle(1.2, 0x3a2410, a); g.lineBetween(x - r * 0.7, y - r * 0.7, x + r * 0.7, y + r * 0.7); } else if (d.kind === 'race') { g.lineStyle(Math.max(1, r * 0.25), 0xffffff, a); g.lineBetween(x - r * 0.6, y + r, x - r * 0.6, y - r); tri([-0.6, -1, 0.9, -0.5, -0.6, 0], c); } else if (d.kind === 'shoal') { g.fillStyle(c, a * 0.85); g.fillEllipse(x, y, r * 1.6, r * 0.8); tri([-0.6, 0, -1.2, -0.5, -1.2, 0.5], c); } else tri([0, -1, 1, 0.8, -1, 0.8], c);
}

export class SeaChart {
  big = false;
  private names: Phaser.GameObjects.Text[] = [];
  private tags: Phaser.GameObjects.Text[] = [];
  constructor(private s: Sea) {
    for (let i = 0; i < 7; i++) this.tags.push(s.add.text(0, 0, '', { fontFamily: FONT_UI, fontSize: '12px', color: '#ffffff', stroke: '#000', strokeThickness: 3 }).setOrigin(0.5).setScrollFactor(0).setDepth(101));
  }
  toggle(on = !this.big): void {
    this.big = on;
    for (const n of this.names) n.destroy();
    this.names = [];
    if (!on) return;
    const s = this.s, b = this.box(), say = (x: number, y: number, t: string, c: string, size = 12): void => { this.names.push(s.add.text(x, y, t, { fontFamily: size > 14 ? FONT_DISPLAY : FONT_UI, fontSize: `${size}px`, color: c, stroke: '#08131e', strokeThickness: 4, align: 'center', lineSpacing: 1 }).setOrigin(0.5, 0).setScrollFactor(0).setDepth(131)); };
    for (const i of s.isles) say(b.X(i.x), b.Y(i.y) + 10, i.def.name, routeOpen(i.def.id) ? '#ffffff' : '#8a90a4');
    for (const q of SIDE_SEAS) { const why = shutOut(q), cx = b.X((q.box.x0 + q.box.x1) / 2); this.names.push(s.add.text(cx, b.Y(q.box.y0) + 8, why ? `${q.name}\n${/opens/.test(why) ? why.split('. ').pop()!.replace(/ opens.*/, '') : q.part}` : q.name, { fontFamily: FONT_DISPLAY, fontSize: '14px', color: why ? '#98a4b4' : '#ffffff', stroke: '#08131e', strokeThickness: 4, align: 'center' }).setOrigin(0.5, 0).setScrollFactor(0).setDepth(131)); }
    for (const d of this.dots()) if (d.kind === 'islet' || d.kind === 'goal' || d.kind === 'cross' || d.kind === 'ghost') say(b.X(d.x), b.Y(d.y) + 7, d.name, d.kind === 'islet' ? '#ffe8b0' : '#ffb0a0', 10);
    say(480, 612, 'M or ESC closes the chart', '#bcd0e0', 12);
  }
  private box(): { x: number; y: number; w: number; h: number; X: (v: number) => number; Y: (v: number) => number } {
    const w = this.big ? 708 : 204, h = w * H / W, x = this.big ? 480 - w / 2 : 960 - w - 14, y = this.big ? 20 : 14;
    return { x, y, w, h, X: (v) => x + (v - ALL_SEA.x0) / W * w, Y: (v) => y + (v - ALL_SEA.y0) / H * h };
  }
  /** What is near enough to know of. */
  private dots(): Dot[] { const s = this.s; return s.dots().filter((d) => d.lead || gap(d, s) < d.far * (1 + 0.25 * s.compass)); }

  draw(g: G, t: number): void {
    const s = this.s, b = this.box(), k = this.big ? 1.7 : 1, dots = this.dots();
    if (this.big) { g.fillStyle(0x000000, 0.55); g.fillRect(0, 0, 960, 640); }
    g.fillStyle(this.big ? 0x0c1a28 : 0x0a1622, this.big ? 1 : 0.84); g.fillRoundedRect(b.x - 6, b.y - 6, b.w + 12, b.h + 12, 9);
    g.fillStyle(0x17405c, 0.9); g.fillRect(b.X(0), b.Y(0), b.X(SEA_W) - b.X(0), b.Y(SEA_H) - b.Y(0));
    for (const q of SIDE_SEAS) {
      const x = b.X(q.box.x0), y = b.Y(q.box.y0), w = b.X(q.box.x1) - x, h = b.Y(q.box.y1) - y, shut = !!shutOut(q);
      g.fillStyle(q.water, shut ? 0.35 : 0.95); g.fillRect(x, y, w, h);
      if (shut) { g.lineStyle(1, 0x8a98a8, 0.4); for (let i = 8 * k; i < w + h; i += 8 * k) { const x0 = Math.max(x, x + i - h), x1 = Math.min(x + w, x + i); g.lineBetween(x0, y + (x + i - x0), x1, y + (x + i - x1)); } }
      g.lineStyle(1, q.color, shut ? 0.35 : 0.8); g.strokeRect(x, y, w, h);
    }
    g.lineStyle(this.big ? 2.5 : 1.5, 0x6ac8ff, 0.6); g.strokeRoundedRect(b.x - 6, b.y - 6, b.w + 12, b.h + 12, 9);
    for (const i of s.isles) { const open = routeOpen(i.def.id), r = (i.def.pinnacle ? 3.4 : 5) * k; g.fillStyle(open ? i.def.color : 0x4a4c60, 1); g.fillCircle(b.X(i.x), b.Y(i.y), r); g.lineStyle(1, 0x000000, 0.6); g.strokeCircle(b.X(i.x), b.Y(i.y), r); }
    for (const q of SINS) {
      const st = Save.S().runes[q.id];
      if (!st?.seen) continue;
      const x = b.X(q.at.x * SEA_W), y = b.Y(q.at.y * SEA_H);
      g.fillStyle(q.color, 1); g.fillPoints([{ x, y: y - 6 * k }, { x: x + 4 * k, y }, { x, y: y + 6 * k }, { x: x - 4 * k, y }] as Phaser.Geom.Point[], true);
      if (st.slain) { g.lineStyle(1.5, 0xffffff, 1); g.lineBetween(x - 4 * k, y - 4 * k, x + 4 * k, y + 4 * k); g.lineBetween(x + 4 * k, y - 4 * k, x - 4 * k, y + 4 * k); } else if (st.lit) { g.lineStyle(1.2, 0xffffff, 0.5 + 0.5 * Math.sin(t * 5)); g.strokeCircle(x, y, 8 * k); }
    }
    for (const d of dots) { const lead = d.lead && Math.sin(t * 6) > -0.3; mark(g, d, b.X(d.x), b.Y(d.y), (d.lead ? 4.6 : d.kind === 'shoal' || d.kind === 'gulper' ? 2.4 : 3.2) * k); if (lead) { g.lineStyle(1.2, d.color, 0.9); g.strokeCircle(b.X(d.x), b.Y(d.y), 7 * k); } }
    const px = b.X(s.x), py = b.Y(s.y), c = Math.cos(s.heading), n = Math.sin(s.heading), q = k * 1.05;
    g.fillStyle(0x000000, 0.7); g.fillCircle(px, py, 7 * q); g.fillStyle(0xffffff, 1); g.fillTriangle(px + c * 7 * q, py + n * 7 * q, px - c * 4 * q - n * 4 * q, py - n * 4 * q + c * 4 * q, px - c * 4 * q + n * 4 * q, py - n * 4 * q - c * 4 * q);
    this.edges(g, this.big || s.quiet ? [] : dots, t);
  }

  /** The nearest of each kind that is off the screen, and all that must be found. */
  private edges(g: G, dots: Dot[], t: number): void {
    const s = this.s, seen = new Set<string>(), out: Dot[] = [];
    for (const d of [...dots].sort((a, b) => (b.lead ? 1 : 0) - (a.lead ? 1 : 0) || gap(a, s) - gap(b, s))) {
      if (out.length >= this.tags.length || s.inView(d.x, d.y, -30) || (!d.lead && (seen.has(d.kind) || d.dim || (d.kind === 'islet' && gap(d, s) > 2600)))) continue;
      if (!d.lead) seen.add(d.kind);
      out.push(d);
    }
    this.tags.forEach((tag, i) => {
      const d = out[i];
      if (!d) { tag.setText(''); return; }
      // Where the line from the ship to it leaves the screen, kept clear of the chart and the hull.
      const a = Math.atan2(d.y - s.y, d.x - s.x), c = Math.cos(a), n = Math.sin(a), k = Math.min(424 / Math.max(1e-3, Math.abs(c)), 262 / Math.max(1e-3, Math.abs(n)));
      let x = 480 + c * k, y = 320 + n * k;
      if (x > 720 && y < 212) { if (Math.abs(c) * 262 > Math.abs(n) * 424) y = 212; else x = 720; }
      if (x < 290 && y > 530) y = 530; if (y > 530) y = Math.min(y, 530);
      const r = (d.lead ? 9.5 : 7.5) + Math.sin(t * 4 + i) * 0.6, m = gap(d, s);
      g.fillStyle(0x0a1622, 0.82); g.fillCircle(x, y, 16); g.lineStyle(2, d.color, 0.9); g.strokeCircle(x, y, 16); mark(g, { ...d, dim: false }, x, y, r); g.fillStyle(d.color, 1); g.fillTriangle(x + c * 25, y + n * 25, x + Math.cos(a + 0.42) * 17, y + Math.sin(a + 0.42) * 17, x + Math.cos(a - 0.42) * 17, y + Math.sin(a - 0.42) * 17);
      tag.setPosition(clamp(x, d.lead ? 110 : 50, d.lead ? 850 : 910), y + 25).setText(d.lead ? `${d.name} ${Math.round(m / 10)}m` : `${Math.round(m / 10)}m`);
    });
  }
}
