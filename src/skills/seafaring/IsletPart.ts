import { Sfx } from '../../audio';
import { Fishing } from '../../isles/world/Fishing';
import { seaWater } from '../fishing/Waters';
import { can } from '../Ladders';
import { keep, SK } from '../Skills';
import { charted, CAY, gunsDown, type Islet, ISLETS, marked, reachable } from './Islets';
import { drawGun, drawIslet } from './IsletArt';
import { type Dot, type Foe, type G, gap, type Sea, type SeaPart, turnTo } from './Parts';
import { SEA_H, SEA_W, SIDE_SEAS } from './Waters';

/** The islands as a ship meets them, the cross on a treasure chart, and the shoals you can drop a line into from the rail. */

interface Gun { i: Islet; x: number; y: number; a: number; hp: number; max: number; next: number; kick: number }
interface Shoal { id: string; x: number; y: number; water: string; isle: string; left: number }

export class IsletPart implements SeaPart {
  private guns: Gun[] = [];
  private shoals: Shoal[] = [];
  private fishing: Fishing;
  private cross: { x: number; y: number; tier: number } | null;

  constructor(private s: Sea) {
    for (const i of ISLETS) if (!gunsDown(i)) for (let k = 0; k < i.guns!; k++) { const a = k / i.guns! * Math.PI * 2 + 0.5, hp = 5 + i.tier * 4; this.guns.push({ i, x: i.x + Math.cos(a) * i.r * 0.8, y: i.y + Math.sin(a) * i.r * 0.6, a, hp, max: hp, next: 1 + k, kick: 0 }); }
    const r = s.rng(83), put = (x: number, y: number, water: string, isle: string): void => { if (s.clear(x, y, 130)) this.shoals.push({ id: `sh${this.shoals.length}`, x, y, water, isle, left: 4 }); };
    for (let k = 0; k < 26; k++) put(r() * SEA_W, r() * SEA_H, 'sea-open', '');
    for (const q of SIDE_SEAS) for (let k = 0; k < 7; k++) put(q.box.x0 + 200 + r() * (q.box.x1 - q.box.x0 - 400), q.box.y0 + 200 + r() * (q.box.y1 - q.box.y0 - 400), q.fish, q.fishIsle);
    this.shoals = this.shoals.filter((h) => !s.done.has(h.id));
    this.fishing = new Fishing(s);
    this.cross = can('chart') ? SK().map : null;
  }
  get busy(): boolean { return this.fishing.busy; }
  leave(): boolean { return this.fishing.busy; }

  private cast(h: Shoal): void {
    const s = this.s, why = Fishing.blocker(), w = seaWater(h.water, h.isle || s.isleNear());
    if (why || !w) { s.say([why ?? ''], '#ffd9a0'); Sfx.play('ui-denied'); return; }
    s.anchored = true; s.v = 0;
    this.fishing.start(w, { x: s.x, y: s.y }, { x: h.x, y: h.y }, (m) => { s.anchored = false; s.say(m); }, true, { shape: { x: h.x - 105, y: h.y - 78, w: 210, h: 156 }, say: (m) => s.say(m) });
  }
  /** Keys and mouse, while a line is out. */
  line(dtMs: number, strike: boolean, hold: boolean, cancel: boolean): void { this.fishing.update(dtMs, strike, hold, cancel); }

  step(dt: number): void {
    const s = this.s, long = s.deck.length / 2;
    for (const i of ISLETS) {
      const d = gap(i, s);
      if (d > 900) continue;
      s.bump(i.x, i.y, i.r * 0.92);
      if (d > i.r + long + 84) continue;
      const armed = this.guns.some((g) => g.i === i);
      s.offer(armed ? `${i.name}: silence the guns before you land` : `E: land on ${i.name}`, armed ? () => Sfx.play('ui-denied') : () => s.goAshore(i.id), 3);
    }
    for (const g of this.guns) {
      const d = gap(g, s);
      g.kick = Math.max(0, g.kick - dt * 3);
      if (d > 520 || s.ghostly) continue;
      const lead = d / 330, x = s.x + Math.cos(s.heading) * s.v * lead * 0.8, y = s.y + Math.sin(s.heading) * s.v * lead * 0.8;
      g.a = turnTo(g.a, Math.atan2(y - g.y, x - g.x), dt * 2.2);
      if ((g.next -= dt) > 0) continue;
      g.next = 2.6 + Math.random() * 1.2; g.kick = 1; s.shell(g.x + Math.cos(g.a) * 30, g.y - 8 + Math.sin(g.a) * 30, g.a, 250); Sfx.play('explosion-small', { volume: 0.5 });
    }
    for (const h of this.shoals) if (gap(h, s) < 190 && gap(h, s) > 50) s.offer('E: cast a line into the shoal', () => this.cast(h), 1);
    const c = this.cross;
    if (c && gap(c, s) < 130 + long) s.offer('E: go ashore at the cross', () => s.goAshore(CAY), 5);
  }

  foes(): Foe[] {
    return this.guns.filter((g) => gap(g, this.s) < 480).map((g) => ({ x: g.x, y: g.y, r: 22, worry: 180, hit: (n) => {
      g.hp -= n; Sfx.play('hit-medium', { volume: 0.5 });
      if (g.hp > 0) return;
      this.guns.splice(this.guns.indexOf(g), 1); Sfx.play('explosion-medium'); this.s.spray(g.x, g.y, 24, 0xffc07a, 220);
      if (this.guns.some((q) => q.i === g.i)) return;
      SK().paid.push(`guns:${g.i.id}`); keep(); this.s.say([`${g.i.name}: the guns are out. Land when you like`], '#9dffb0'); Sfx.play('unlock');
    } }));
  }

  under(g: G, t: number): void {
    const s = this.s;
    for (const i of ISLETS) if (s.inView(i.x, i.y, i.r * 2.2)) drawIslet(g, i, t, charted(i.id));
    for (const q of this.guns) if (s.inView(q.x, q.y, 80)) drawGun(g, q.x, q.y, q.a, q.hp / q.max, q.kick);
    for (const h of this.shoals) {
      if (!s.inView(h.x, h.y, 120)) continue;
      g.fillStyle(0x0a2a3a, 0.22); g.fillEllipse(h.x, h.y, 200, 140);
      for (let i = 0; i < 9; i++) { const a = t * (0.5 + (i % 3) * 0.12) + i * 0.7, r = 26 + (i % 3) * 22, x = h.x + Math.cos(a) * r, y = h.y + Math.sin(a) * r * 0.66, d = a + Math.PI / 2; g.fillStyle(0x04141e, 0.5); g.fillEllipse(x, y, 17, 9); g.fillTriangle(x - Math.cos(d) * 7, y - Math.sin(d) * 7, x - Math.cos(d - 0.4) * 15, y - Math.sin(d - 0.4) * 15, x - Math.cos(d + 0.4) * 15, y - Math.sin(d + 0.4) * 15); }
      // One leaps, now and then.
      const q = (t * 0.55 + h.x) % 1, k = q / 0.36; if (k < 1) { const x = h.x - 30 + k * 60, y = h.y - Math.sin(k * Math.PI) * 34; g.fillStyle(0x0a2230, 1); g.fillEllipse(x, y, 21, 11); g.fillStyle(0xbfe8ff, 1); g.fillEllipse(x, y, 17, 8); g.fillStyle(0x0a2230, 1); g.fillCircle(x + 5, y - 1, 1.7); }
    }
    const c = this.cross;
    if (c && s.inView(c.x, c.y, 180)) {
      const isle = { id: CAY, name: '', x: c.x, y: c.y, r: 74, ground: 'sand', tier: c.tier, text: '', spots: [] } as Islet;
      drawIslet(g, isle, t, false); const k = 1 + 0.08 * Math.sin(t * 4);
      for (const [w, col] of [[15, 0x3a0a08], [9, 0xe0342a]]) { g.lineStyle(w, col, 1); g.lineBetween(c.x - 19 * k, c.y - 15 * k, c.x + 19 * k, c.y + 15 * k); g.lineBetween(c.x + 19 * k, c.y - 15 * k, c.x - 19 * k, c.y + 15 * k); }
    }
  }
  over(g: G, t: number): void {
    // The chart's needle: round the ship, toward the cross.
    const c = this.cross, s = this.s;
    if (!c || gap(c, s) < 260 || this.busy) return;
    const a = Math.atan2(c.y - s.y, c.x - s.x) + Math.sin(t * 3) * 0.05, r = s.deck.length * 0.5 + 46, x = s.x + Math.cos(a) * r, y = s.y + Math.sin(a) * r;
    for (const [k, col] of [[15, 0x2a0a08], [10, 0xff5a4a]]) { g.fillStyle(col, 1); g.fillTriangle(x + Math.cos(a) * k, y + Math.sin(a) * k, x + Math.cos(a + 2.5) * k, y + Math.sin(a + 2.5) * k, x + Math.cos(a - 2.5) * k, y + Math.sin(a - 2.5) * k); }
  }
  dots(): Dot[] {
    const c = this.cross;
    return [
      ...ISLETS.map((i): Dot => { const k = charted(i.id) || marked(i.id); return { x: i.x, y: i.y, kind: 'islet', color: charted(i.id) ? 0xffd24a : 0xe8d4a0, name: i.name, far: k ? 99999 : 1900 + 700 * Math.min(3, this.s.compass), dim: !reachable(i) }; }),
      ...this.shoals.map((h): Dot => ({ x: h.x, y: h.y, kind: 'shoal', color: 0x9adfff, name: 'Shoal', far: 1000 })),
      ...(c ? [{ x: c.x, y: c.y, kind: 'cross' as const, color: 0xff5a4a, name: 'The cross', far: 99999, lead: true }] : []),
    ];
  }
}
