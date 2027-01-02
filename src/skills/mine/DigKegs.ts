import { Sfx } from '../../audio';
import { can } from '../Ladders';
import { deed } from '../Deeds';
import { socketCount } from '../Skills';
import { drawKeg } from '../MatArt';
import { BOX, ORE_HP } from './DigFloor';
import { type BlastKind, type DigWorld, type G, mobsOf, nodesOf, type Thing } from './DigTypes';

/** Kegs: throwing them, what each kind does, and fire. Three or more ore in one blast pay double, which is what all the rest of it is for. */

export const KEGS: { id: BlastKind; name: string; rung: string; cost: number; band: number; wood: number }[] = [
  { id: 'plain', name: 'Keg', rung: 'keg', cost: 1, band: 0x3a3a42, wood: 0xb0783a }, { id: 'oil', name: 'Oil Keg', rung: 'keg-oil', cost: 1, band: 0xff7a2a, wood: 0x3a4658 },
  { id: 'shaped', name: 'Shaped Keg', rung: 'keg-shaped', cost: 1, band: 0xe8e0d0, wood: 0x8a6a4a }, { id: 'sticky', name: 'Sticky Keg', rung: 'keg-sticky', cost: 1, band: 0x7ae05a, wood: 0x9a7a3a },
  { id: 'linked', name: 'Linked Kegs', rung: 'keg-linked', cost: 2, band: 0xc0c0cc, wood: 0xa0583a }, { id: 'vein', name: 'Vein Charge', rung: 'keg-vein', cost: 2, band: 0xff4a8a, wood: 0xd0a040 },
  { id: 'great', name: 'Great Keg', rung: 'keg-great', cost: 4, band: 0xffd24a, wood: 0x6a2a3a },
];
export const openKegs = (): typeof KEGS => KEGS.filter((k) => can(k.rung));

interface Keg { kind: BlastKind; x: number; y: number; x0: number; y0: number; x1: number; y1: number; fly: number; fuse: number; aim: number; on: Thing | null; dx: number; dy: number; small?: true }
interface Fire { x: number; y: number; r: number; t: number; tick: number }
interface Rush { list: Thing[]; i: number; t: number; x: number; y: number }

const FLY = 0.42, FUSE = 0.62, RANGE = 430;

export class DigKegs {
  kegs: Keg[] = []; fires: Fire[] = []; rushes: Rush[] = []; flash = 0;
  constructor(private w: DigWorld) {}
  clear(): void { this.kegs = []; this.fires = []; this.rushes = []; }

  get reach(): number { return 116 * (this.w.def.home === 'kegs' ? 1.34 : 1) * (1 + 0.05 * socketCount('fast', 'pouch')); }

  throwAt(kind: BlastKind, tx: number, ty: number): void {
    const p = this.w.player, d = Math.hypot(tx - p.x, ty - p.y) || 1, k = Math.min(1, RANGE / d), x1 = Math.max(BOX.l - 30, Math.min(BOX.r + 30, p.x + (tx - p.x) * k)), y1 = Math.max(BOX.t - 30, Math.min(BOX.b + 30, p.y + (ty - p.y) * k));
    this.kegs.push({ kind, x: p.x, y: p.y, x0: p.x, y0: p.y, x1, y1, fly: FLY, fuse: FUSE, aim: Math.atan2(ty - p.y, tx - p.x), on: null, dx: 0, dy: 0 });
    Sfx.play('grenade-throw');
  }

  update(dt: number): void {
    const { w } = this;
    this.flash = Math.max(0, this.flash - dt * 2.4);
    for (const k of this.kegs) {
      if (k.fly > 0) {
        k.fly -= dt; const q = 1 - Math.max(0, k.fly) / FLY; k.x = k.x0 + (k.x1 - k.x0) * q; k.y = k.y0 + (k.y1 - k.y0) * q;
        if ((k.kind === 'sticky' || k.kind === 'great') && q > 0.25) { const o = w.things.find((t) => t.up && !t.mob?.under && !t.mob?.pet && !t.node?.hidden && Math.hypot(t.x - k.x, t.y - k.y) < t.r + 10); if (o) { k.on = o; k.dx = (k.x - o.x) * 0.7; k.dy = (k.y - o.y) * 0.7; k.fly = 0; Sfx.playAt('slime-splat', k.x * 0.8); } }
        if (k.fly <= 0 && !k.on) Sfx.playAt('land', k.x * 0.8);
        continue;
      }
      if (k.on?.up) { k.x = k.on.x + k.dx; k.y = k.on.y + k.dy; }
      k.fuse -= dt;
      if (k.fuse <= 0) this.go(k);
    }
    this.kegs = this.kegs.filter((k) => k.fuse > 0);
    for (const f of this.fires) {
      f.t -= dt; f.tick -= dt;
      // Oil takes light from anything burning beside it, and the flame runs along.
      for (const run of w.plan.oil) for (const q of run) if (Math.hypot(q.x - f.x, q.y - f.y) < f.r + 26 && !this.fires.some((o) => Math.hypot(o.x - q.x, o.y - q.y) < 15) && f.t < 5.2) { this.fires.push({ x: q.x, y: q.y, r: 30, t: 5.4, tick: Math.random() * 0.4 }); break; }
      if (f.tick > 0) continue;
      f.tick = 0.4;
      for (const n of nodesOf(w)) if (!n.node.hidden && n.node.kind !== 'gate' && Math.hypot(n.x - f.x, n.y - f.y) < f.r + n.r * 0.8) { n.hp -= n.max * (f.r > 50 ? 0.1 : 0.05); n.shake = Math.max(n.shake, 0.2); if (n.hp <= 0) w.finish(n, 'hand'); }
      for (const m of mobsOf(w)) if (!m.mob.under && !m.mob.pet && Math.hypot(m.x - f.x, m.y - f.y) < f.r + m.r * 0.6) { m.hp -= ORE_HP[w.plan.tier] * 0.05; m.shake = 0.3; if (m.hp <= 0) w.finish(m, 'keg'); }
      if (Math.hypot(w.player.x - f.x, w.player.y - f.y) < f.r - 4) w.hurt(4);
    }
    this.fires = this.fires.filter((f) => f.t > 0).slice(-90);
    for (const r of this.rushes) {
      r.t -= dt;
      if (r.t > 0) continue;
      r.t = 0.085; const o = r.list[r.i++];
      if (o?.up) { r.x = o.x; r.y = o.y; w.burst(o.x, o.y, 0xffd24a, 16, 260); w.ring(o.x, o.y, 54, 0xffb04a, 260); w.shake(70, 0.004); Sfx.playAt('explosion-small', o.x * 0.8, { rate: 0.9 + r.i * 0.07 }); w.drop(o.x, o.y, o.node?.mat ?? 'clinker', Math.ceil((o.node?.n ?? 1) * 0.5)); w.finish(o, 'keg'); }
    }
    this.rushes = this.rushes.filter((r) => r.i < r.list.length);
  }

  private go(k: Keg): void {
    const { w } = this, great = k.kind === 'great';
    if (k.kind === 'linked' || great) for (let i = 0; i < 3; i++) { const a = k.aim + (i * Math.PI * 2) / 3, x1 = k.x + Math.cos(a) * 92, y1 = k.y + Math.sin(a) * 78; this.kegs.push({ kind: 'plain', x: k.x, y: k.y, x0: k.x, y0: k.y, x1, y1, fly: 0.24, fuse: 0.16 + i * 0.1, aim: a, on: null, dx: 0, dy: 0, small: true }); }
    if (k.kind === 'vein' || great) {
      const from = nodesOf(w).filter((n) => n.node.vein && !n.node.hidden && Math.hypot(n.x - k.x, n.y - k.y) < this.reach + n.r + (w.def.home === 'veins' ? 60 : 0)).sort((a, b) => Math.hypot(a.x - k.x, a.y - k.y) - Math.hypot(b.x - k.x, b.y - k.y))[0], id = from?.node.vein!.id;
      if (from) this.rushes.push({ list: nodesOf(w).filter((n) => n.node.vein?.id === id && n.node.kind !== 'heart').sort((a, b) => a.node.vein!.i - b.node.vein!.i), i: 0, t: 0.1, x: k.x, y: k.y });
    }
    this.blast(k.x, k.y, this.reach * (k.small ? 0.8 : k.kind === 'linked' ? 0.6 : 1), k.kind, k.aim);
    if (k.kind === 'oil' || great) this.fires.push({ x: k.x, y: k.y, r: 78, t: 5.6, tick: 0 });
  }

  /** `kind` decides what it spares. */
  blast(x: number, y: number, r: number, kind: BlastKind, aim = 0): void {
    const { w } = this, gentle = kind === 'shaped' || kind === 'vein' || kind === 'great', cone = kind === 'shaped';
    const inside = (o: Thing): boolean => { const d = Math.hypot(o.x - x, o.y - y); return cone ? d < r * 1.5 + o.r * 0.6 && (d < 24 || Math.abs(Math.atan2(Math.sin(Math.atan2(o.y - y, o.x - x) - aim), Math.cos(Math.atan2(o.y - y, o.x - x) - aim))) < 0.95) : d < r + o.r * 0.6; };
    this.flash = 1;
    w.ring(x, y, r, 0xffd27a); w.ring(x, y, r * 0.6, 0xffffff, 220); w.shake(240, 0.011); w.burst(x, y, 0xff9a3a, 34, 340); w.burst(x, y, 0x5a4a40, 16, 200);
    Sfx.playAt(r > 130 ? 'explosion-medium' : 'explosion-small', x * 0.8);
    for (const f of [...this.fires]) void f;
    if (w.plan.oil.some((run) => run.some((q) => Math.hypot(q.x - x, q.y - y) < r))) this.fires.push({ x, y, r: 44, t: 4, tick: 0.2 });
    const broke: (Thing & { node: NonNullable<Thing['node']> })[] = [];
    for (const n of nodesOf(w)) {
      if (n.node.hidden || n.node.kind === 'gate' || !inside(n)) continue;
      if (gentle && (n.node.kind === 'heart' || n.node.kind === 'fossil')) continue;
      if (n.node.kind === 'shadow' && n.node.solid < 0.5) continue;
      n.node.cut = 6;
      n.hp -= ORE_HP[w.plan.tier] * (n.node.kind === 'door' ? 2.8 : 2.1); n.shake = 1;
      if (n.hp <= 0) broke.push(n);
    }
    const ore = broke.filter((n) => ['ore', 'shadow', 'heart', 'star', 'geode'].includes(n.node.kind));
    if (ore.length >= 3) { for (const n of ore) if (n.node.kind !== 'heart') n.node.n *= 2; w.say(`${ore.length} IN ONE BLAST: DOUBLE`, '#ffd27a', 1300); Sfx.play('jackpot'); deed('blast3', 1, w.def.isle); }
    for (const n of broke) w.finish(n, 'keg');
    for (const m of mobsOf(w)) if (!m.mob.under && !m.mob.pet && inside(m)) { m.hp -= ORE_HP[w.plan.tier] * 1.15; m.shake = 1; if (m.hp <= 0) w.finish(m, 'keg'); }
    // Your own are kinder than the ones lying about.
    const p = w.player; if (Math.hypot(p.x - x, p.y - y) < r * 0.5) w.hurt(12);
  }

  drawGround(g: G, t: number): void {
    for (const run of this.w.plan.oil) for (const [i, q] of run.entries()) { g.fillStyle(0x07090e, 0.72); g.fillEllipse(q.x, q.y, 46 + (i * 7) % 14, 26 + (i * 5) % 9); g.fillStyle([0x7a4aff, 0x3ad0c0, 0xff7ac0][i % 3], 0.16 + Math.sin(t * 1.4 + i) * 0.05); g.fillEllipse(q.x - 4, q.y - 3, 28, 9); }
    for (const f of this.fires) { const a = Math.min(1, f.t); g.fillStyle(0xff5a1a, 0.18 * a); g.fillEllipse(f.x, f.y, f.r * 2.3, f.r * 1.7); }
    for (const k of this.kegs) if (k.fly <= 0) { const r = this.reach * (k.small ? 0.8 : 1), q = 1 - k.fuse / FUSE; g.lineStyle(2, 0xffb04a, 0.25 + q * 0.5); if (k.kind === 'shaped') { g.beginPath(); g.slice(k.x, k.y, r * 1.5, k.aim - 0.95, k.aim + 0.95, false); g.strokePath(); } else g.strokeEllipse(k.x, k.y, r * 2, r * 1.9); }
  }
  draw(g: G, t: number): void {
    for (const f of this.fires) { const a = Math.min(1, f.t), n = f.r > 50 ? 6 : 2; for (let i = 0; i < n; i++) { const q = (t * 1.5 + i * 0.37 + f.x * 0.013) % 1, px = f.x + Math.sin(i * 2.6 + f.y) * f.r * 0.6, py = f.y + Math.cos(i * 1.9 + f.x) * f.r * 0.4, h = (18 + f.r * 0.24) * (1 - q * 0.5); g.fillStyle(0xff5a1a, (1 - q) * 0.75 * a); g.fillTriangle(px - h * 0.34, py, px + h * 0.34, py, px + Math.sin(t * 9 + i) * 4, py - h * (0.6 + q)); g.fillStyle(0xffd24a, (1 - q) * 0.9 * a); g.fillTriangle(px - h * 0.17, py, px + h * 0.17, py, px, py - h * (0.36 + q * 0.5)); } }
    for (const k of this.kegs) {
      const d = KEGS.find((x) => x.id === k.kind)!, q = 1 - Math.max(0, k.fly) / (k.small ? 0.24 : FLY), z = k.fly > 0 ? Math.sin(q * Math.PI) * (k.small ? 26 : 74) : 0, r = k.small ? 9 : k.kind === 'great' ? 18 : 13, hot = k.fly <= 0 && Math.sin(k.fuse * 46) > 0;
      g.fillStyle(0x000000, 0.35); g.fillEllipse(k.x, k.y + 8, r * 2, r * 0.8);
      drawKeg(g, k.x, k.y - z, r * (hot ? 1.14 : 1), d.band, d.wood);
      if (k.fly <= 0) { g.fillStyle(0xfff0a0, 1); g.fillCircle(k.x + r * 0.2, k.y - r * 1.05, 3 + Math.random() * 3); g.lineStyle(2, 0xffd24a, 0.9); for (let i = 0; i < 4; i++) { const a = Math.random() * 6.28; g.lineBetween(k.x + r * 0.2, k.y - r, k.x + r * 0.2 + Math.cos(a) * 9, k.y - r + Math.sin(a) * 9); } }
    }
  }
}
