import { Sfx } from '../../audio';
import { routeOpen } from '../../isles/IslesRegistry';
import { shipStats } from '../../isles/sea/ShipBlocks';
import { FONT_DISPLAY } from '../../ui';
import { deed, deedCount } from '../Deeds';
import { can } from '../Ladders';
import { xpAt } from '../Materials';
import { doneToday, keep, markToday, SK, today } from '../Skills';
import { drawSailor } from './GulperArt';
import { clamp, type Dot, type Foe, type G, gap, type Pt, type Sea, type SeaPart, TAU, turnTo, wrap } from './Parts';
import { deliver, destOf, dropCargo, mayRun, startClock } from './TradeRules';
import { SEA_H, SEA_W, tierAt } from './Waters';

/** Cargo on the clock, patrols for what should not be aboard, and races round the buoys. */

const clock = (ms: number): string => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;
const secs = (s: number): string => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;

// ── Cargo and smuggling ────────────────────────────────────────────────

interface Patrol extends Pt { a: number; path: [Pt, Pt]; to: 0 | 1; stun: number; hp: number; seed: number }
const SIGHT = 330, CONE = 0.52;

export class Cargo implements SeaPart {
  private patrols: Patrol[] = [];
  /** How sure they are, 0 to 1; and until when they give chase. */
  private seen = 0;
  private chase = 0;
  private spotted = false;
  private made: string | null = null;
  constructor(private s: Sea) { startClock(); }

  private man(to: Pt): void {
    const s = this.s, r = s.rng(71), d = gap(to, s), a = Math.atan2(to.y - s.y, to.x - s.x), n = clamp(Math.round(d / 750), 3, 9);
    this.patrols = [];
    for (let i = 0; i < n; i++) {
      const k = (i + 0.8) / (n + 0.5) * d, x = s.x + Math.cos(a) * k, y = s.y + Math.sin(a) * k, w0 = 260 + r() * 220;
      // Between rocks the beat is a shorter one, so there is always a watch to slip past.
      for (const w of [w0, w0 * 0.6, w0 * 0.3]) {
        const p: Pt = { x: x - Math.sin(a) * w, y: y + Math.cos(a) * w }, q: Pt = { x: x + Math.sin(a) * w, y: y - Math.cos(a) * w };
        if (!s.clear(p.x, p.y, 20) || !s.clear(q.x, q.y, 20)) continue;
        this.patrols.push({ ...(i % 2 ? p : q), a: 0, path: [p, q], to: i % 2 ? 1 : 0, stun: 0, hp: 8, seed: i * 7 });
        break;
      }
    }
  }

  step(dt: number): void {
    const s = this.s, c = SK().cargo, d = c && destOf(c.to);
    if (!can('cargo') || !c || !d) { this.patrols = []; this.made = null; return; }
    if (c.hot && can('smuggle') && this.made !== c.to + c.what) { this.made = c.to + c.what; this.man(d); this.seen = 0; this.chase = 0; this.spotted = false; s.say(['Patrols are out. Keep out of their light'], '#ffd9a0'); }
    const reach = (c.to.startsWith('isle') ? 250 : 110) + s.deck.length / 2 + 110;
    if (gap(d, s) < reach) s.offer(`E: land the cargo at ${d.name}`, () => { s.say(deliver(c.to), '#ffe08a'); Sfx.play('reward-big'); Sfx.play('money'); s.spray(s.x, s.y, 26, 0xffd24a, 220); }, 6);
    this.watch(dt);
  }

  private watch(dt: number): void {
    const s = this.s;
    let sees = false;
    for (const p of this.patrols) {
      if (p.stun > 0) { p.stun -= dt; p.a += dt * 0.9; if (p.stun <= 0) p.hp = 8; continue; }
      const d = gap(p, s), a = Math.atan2(s.y - p.y, s.x - p.x), chasing = this.chase > 0 && d < 1100;
      const to = chasing ? s : p.path[p.to];
      p.a = turnTo(p.a, Math.atan2(to.y - p.y, to.x - p.x) + (chasing ? 0 : Math.sin(s.t * 0.8 + p.seed) * 0.5), dt * (chasing ? 1.7 : 0.9));
      const v = chasing ? Math.min(230, s.stats.speed * 0.9) : 62, nx = p.x + Math.cos(p.a) * v * dt, ny = p.y + Math.sin(p.a) * v * dt;
      if (s.clear(nx, ny, 10)) { p.x = nx; p.y = ny; }
      if (!chasing && gap(p, to) < 50) p.to = p.to ? 0 : 1;
      if (!s.ghostly && d < SIGHT && Math.abs(wrap(a - p.a)) < CONE) sees = true;
      if (chasing && d < 46 + s.deck.halfBeam && !s.ghostly) { this.caught(); return; }
    }
    if (this.chase > 0) { this.chase = sees ? 9 : this.chase - dt; if (this.chase <= 0) { this.seen = 0; s.say(['They have lost you'], '#9dffb0'); Sfx.play('ui-confirm'); } return; }
    this.seen = clamp(this.seen + (sees ? dt / 1.15 : -dt / 2.5), 0, 1);
    if (sees && !this.spotted) Sfx.play('ui-denied'); this.spotted = sees;
    if (this.seen >= 1) { this.chase = 9; Sfx.play('train-horn'); s.title('SEEN', 'Lose them, or lose the cargo.', 0xff6a5a); s.cameras.main.shake(200, 0.006); }
  }
  private caught(): void {
    const s = this.s; dropCargo(); this.patrols = []; this.chase = 0; this.seen = 0;
    Sfx.play('defeat'); s.v *= 0.2; s.title('BOARDED', 'They took the cargo, and nothing else.', 0xff6a5a);
  }

  foes(): Foe[] { return this.patrols.filter((p) => p.stun <= 0 && gap(p, this.s) < 460).map((p) => ({ x: p.x, y: p.y, r: 30, worry: 600, calm: this.chase <= 0, hit: (n) => { p.hp -= n; if (p.hp <= 0) { p.stun = 9; Sfx.play('explosion-small'); this.s.spray(p.x, p.y, 18, 0xffe8c0, 200); } else this.seen = Math.max(this.seen, 0.6); } })); }

  under(g: G, t: number): void {
    for (const p of this.patrols) {
      if (!this.s.inView(p.x, p.y, 420)) continue;
      if (p.stun <= 0) { const c = this.chase > 0 ? 0xff5a4a : 0xffe89a; for (const [k, al] of [[1, 0.1], [0.72, 0.1], [0.4, 0.12]]) { g.fillStyle(c, al); g.slice(p.x, p.y, SIGHT * k, p.a - CONE, p.a + CONE); g.fillPath(); } }
      const c = Math.cos(p.a), n = Math.sin(p.a), P = (u: number, v: number): Pt => ({ x: p.x + c * u - n * v, y: p.y + n * u + c * v + Math.sin(t * 2 + p.seed) * 1.5 }), poly = (q: [number, number][], col: number): void => { g.fillStyle(col, 1); g.fillPoints(q.map(([u, v]) => P(u, v)) as Phaser.Geom.Point[], true); };
      g.fillStyle(0xffffff, 0.25); g.fillEllipse(p.x, p.y + 4, 96, 60);
      poly([[44, 0], [22, -17], [-34, -16], [-38, 0], [-34, 16], [22, 17]], 0x141c2c); poly([[39, 0], [20, -13], [-30, -12], [-33, 0], [-30, 12], [20, 13]], 0x2e4a7a); poly([[30, 0], [16, -8], [-26, -8], [-26, 8], [16, 8]], 0xc8a070);
      const lamp = P(33, 0); g.fillStyle(this.chase > 0 ? 0xff5a4a : 0xfff0b0, 1); g.fillCircle(lamp.x, lamp.y, 5);
      for (const [u, v, cap] of [[-14, 0, true], [8, -3, false]] as const) { const q = P(u, v); drawSailor(g, q.x, q.y - 8, cap ? 9 : 7, 0xd8a078, 0x2a4ad0, p.a, t, 0, cap); }
      if (p.stun > 0) for (let i = 0; i < 4; i++) { const a = t * 4 + i * TAU / 4; g.fillStyle(0xffe08a, 1); g.fillCircle(p.x + Math.cos(a) * 30, p.y - 30 + Math.sin(a) * 9, 3.5); }
    }
  }
  hud(g: G): void {
    const s = this.s, c = SK().cargo, d = c && destOf(c.to);
    if (!c || !d || !can('cargo')) return;
    const left = c.until - Date.now();
    s.goalText(`${c.what} for ${d.name}\n${left > 0 ? `${clock(left)}  (half again if you are quick)` : 'Late, but it still pays'}`, left > 0 ? '#ffe08a' : '#d8ccb8');
    if (this.seen <= 0 && this.chase <= 0) return;
    const k = this.chase > 0 ? this.chase / 9 : this.seen; g.fillStyle(0x0a1622, 0.9); g.fillRoundedRect(390, 118, 180, 18, 7); g.fillStyle(this.chase > 0 ? 0xff5a4a : 0xffd24a, 1); g.fillRoundedRect(394, 122, 172 * k, 10, 4);
  }
  dots(): Dot[] {
    const c = SK().cargo, d = c && can('cargo') ? destOf(c.to) : null;
    return [...(d ? [{ x: d.x, y: d.y, kind: 'goal' as const, color: 0xffe08a, name: d.name, far: 99999, lead: true }] : []), ...this.patrols.map((p): Dot => ({ x: p.x, y: p.y, kind: 'patrol', color: 0xff6a5a, name: 'Patrol', far: 800 }))];
  }
}

// ── Races ──────────────────────────────────────────────────────────────

interface Course { isle: string; at: Pt; gates: { a: Pt; b: Pt; x: number; y: number }[]; len: number }
const MEDALS = [{ name: 'Gold', k: 0.86, c: 0xffd24a }, { name: 'Silver', k: 1.06, c: 0xd0d8e4 }, { name: 'Bronze', k: 1.5, c: 0xd08a4a }] as const;

export class Races implements SeaPart {
  private courses: Course[] = [];
  private run: { c: Course; i: number; t: number; from: number } | null = null;
  private beep = 0;
  private best: Phaser.GameObjects.Text;
  constructor(private s: Sea) {
    this.best = s.add.text(480, 116, '', { fontFamily: FONT_DISPLAY, fontSize: '20px', color: '#ffffff', stroke: '#000', strokeThickness: 5, align: 'center' }).setOrigin(0.5, 0).setScrollFactor(0).setDepth(112);
    if (can('race')) for (const i of s.isles) if (!i.def.pinnacle && routeOpen(i.def.id) && mayRun('race', i.def.id === 'air' ? 'stormeye' : undefined)) this.lay(i.def.id, i);
  }
  get busy(): boolean { return !!this.run; }

  /** Today's course off an isle: a loop of gates that comes back to the pontoon. */
  private lay(isle: string, at: Pt): void {
    const s = this.s;
    for (let go = 0; go < 24; go++) {
      const r = s.rng(900 + today() % 5000 * 13 + isle.length * 31 + isle.charCodeAt(0) * 7 + go * 101 - s.seed), a0 = r() * TAU, pad: Pt = { x: at.x + Math.cos(a0) * 460, y: at.y + Math.sin(a0) * 460 };
      const mid: Pt = { x: at.x + Math.cos(a0) * 1180, y: at.y + Math.sin(a0) * 1180 }, n = 7 + Math.floor(r() * 3), turn = r() < 0.5 ? 1 : -1, pts: Pt[] = [];
      for (let i = 1; i <= n; i++) { const a = a0 + Math.PI + turn * i / (n + 1) * TAU, q = 480 + r() * 300; pts.push({ x: mid.x + Math.cos(a) * q, y: mid.y + Math.sin(a) * q }); }
      pts.push({ x: pad.x + Math.cos(a0) * 90, y: pad.y + Math.sin(a0) * 90 });
      if (![pad, ...pts].every((p) => p.x > 120 && p.y > 120 && p.x < SEA_W - 120 && p.y < SEA_H - 120 && s.clear(p.x, p.y, 120))) continue;
      let len = 0;
      const gates = pts.map((p, i) => { const q = i ? pts[i - 1] : pad, z = pts[i + 1] ?? pad, a = Math.atan2(z.y - q.y, z.x - q.x) + Math.PI / 2; len += gap(p, q); return { x: p.x, y: p.y, a: { x: p.x + Math.cos(a) * 62, y: p.y + Math.sin(a) * 62 }, b: { x: p.x - Math.cos(a) * 62, y: p.y - Math.sin(a) * 62 } }; });
      this.courses.push({ isle, at: pad, gates, len });
      return;
    }
  }
  /** What a medal takes in this ship: a better ship is given less time. */
  private par(c: Course, k: number): number { return c.len / Math.max(90, shipStats(this.s.cells, {}).speed) * k; }

  private start(c: Course): void {
    const s = this.s, g = c.gates[0];
    this.run = { c, i: 0, t: -3, from: s.t }; this.beep = 3; s.anchored = true; s.v = 0;
    s.x = c.at.x; s.y = c.at.y - 78; s.heading = Math.atan2(g.y - s.y, g.x - s.x);
    // Nobody lays a course through a rock.
    s.things = s.things.filter((h) => (h.kind !== 'rock' && h.kind !== 'reef' && h.kind !== 'mine') || !c.gates.some((q, i) => { const p = i ? c.gates[i - 1] : c.at, L = gap(p, q) || 1, u = clamp(((h.x - p.x) * (q.x - p.x) + (h.y - p.y) * (q.y - p.y)) / L / L, 0, 1); return Math.hypot(h.x - p.x - (q.x - p.x) * u, h.y - p.y - (q.y - p.y) * u) < 70; }));
    Sfx.play('countdown-tick');
  }
  leave(): boolean { if (!this.run) return false; this.run = null; this.s.anchored = false; this.best.setText(''); this.s.say(['Out of the race'], '#d8ccb8'); return true; }

  step(dt: number): void {
    const s = this.s, R = this.run;
    if (!R) {
      for (const c of this.courses) if (gap(c.at, s) < 120 + s.deck.length / 2) s.offer(`E: race the buoys   gold ${secs(this.par(c, MEDALS[0].k))}`, () => this.start(c), 4);
      return;
    }
    const was = R.t; R.t += dt;
    if (was < 0) { if (Math.ceil(-R.t) < this.beep) { this.beep = Math.ceil(-R.t); Sfx.play(R.t >= 0 ? 'countdown-go' : 'countdown-tick'); } if (R.t >= 0) { s.anchored = false; s.v = s.stats.speed * 0.5; } return; }
    const g = R.c.gates[R.i];
    if (gap(g, s) < 66 + s.deck.halfBeam) {
      R.i++; Sfx.play('crystal-chime', { rate: 0.8 + R.i * 0.06 }); s.spray(g.a.x, g.a.y, 10, 0xffffff, 160); s.spray(g.b.x, g.b.y, 10, 0xffffff, 160);
      if (R.i >= R.c.gates.length) this.finish(R.t, R.c);
    } else if (R.t > this.par(R.c, 2.6)) this.leave();
  }
  private finish(t: number, c: Course): void {
    const s = this.s, m = MEDALS.findIndex((q) => t <= this.par(c, q.k)), tier = tierAt(c.at.x, c.at.y), key = `race:${c.isle}`, old = SK().n[key] ?? 0, ms = Math.round(t * 1000);
    this.run = null; this.best.setText('');
    if (m < 0) { s.title('Too slow', `${secs(t)}. Bronze is ${secs(this.par(c, MEDALS[2].k))}.`, 0xd8ccb8); Sfx.play('defeat'); return; }
    // One purse of each colour a day on a course; after that it is for the sport and a little xp.
    const day = `race:${c.isle}:${m}`, fresh = !doneToday(day), twice = m === 0 && c.isle === 'air' && !doneToday('stormeye-gold');
    if (!old || ms < old) { SK().n[key] = ms; keep(); }
    markToday(day); if (twice) markToday('stormeye-gold');
    const k = [1, 0.6, 0.35][m] * (fresh ? 1 : 0.25) * (twice ? 2 : 1), loot = [`coins:${Math.round((70 + tier * 40) * k)}`, `good:sea${tier}:${Math.max(1, Math.round(10 * k))}`, ...(fresh && m === 0 ? ['part:refined:2', `crate:${tier > 2 ? 'item-rare' : 'item-common'}`] : []), ...(twice ? ['crate:treasure-rare'] : [])];
    s.title(MEDALS[m].name.toUpperCase(), `${secs(t)}${!old || ms < old ? '. Your best here' : ''}${twice ? '. Stormeye pays double' : ''}`, MEDALS[m].c); Sfx.play('victory');
    s.award(loot, s.x, s.y - 90, { xp: xpAt(tier, [75, 50, 32][m] * (fresh ? 1 : 0.5)) }); s.say(deed('race', 1, c.isle), '#9dffb0');
  }

  under(g: G, t: number): void {
    const s = this.s, R = this.run;
    for (const c of this.courses) {
      if (R && R.c !== c) continue;
      if (s.inView(c.at.x, c.at.y, 140)) pontoon(g, c.at, t);
      c.gates.forEach((q, i) => {
        if (!s.inView(q.x, q.y, 130) || (R && i < R.i)) return;
        const next = R ? i === R.i : false, last = i === c.gates.length - 1;
        if (next) { g.lineStyle(7, 0xffe08a, 0.35 + 0.25 * Math.sin(t * 6)); g.lineBetween(q.a.x, q.a.y, q.b.x, q.b.y); }
        for (const [p, col] of [[q.a, 0xe0483a], [q.b, 0x3a9a5a]] as const) buoy(g, p.x, p.y, last ? 0xffd24a : col, t, next ? 1.25 : 1);
      });
    }
  }
  over(g: G, t: number): void {
    const R = this.run, s = this.s, q = R?.c.gates[R.i];
    if (!q) return;
    // Which way, ahead of the bow, until the gate is on the screen.
    const a = Math.atan2(q.y - s.y, q.x - s.x), r = s.deck.length * 0.6 + 54 + Math.sin(t * 7) * 5, x = s.x + Math.cos(a) * r, y = s.y + Math.sin(a) * r;
    for (const [k, c] of [[17, 0x2a1a08], [12, 0xffe08a]]) { g.fillStyle(c, 1); g.fillTriangle(x + Math.cos(a) * k, y + Math.sin(a) * k, x + Math.cos(a + 2.4) * k, y + Math.sin(a + 2.4) * k, x + Math.cos(a - 2.4) * k, y + Math.sin(a - 2.4) * k); }
  }
  hud(): void {
    const R = this.run;
    if (!R) return;
    if (R.t < 0) { this.best.setText(`${Math.ceil(-R.t)}`).setFontSize(64).setColor('#ffe08a'); return; }
    const m = MEDALS.find((q) => R.t <= this.par(R.c, q.k));
    this.best.setFontSize(20).setColor(m ? `#${m.c.toString(16)}` : '#d8ccb8').setText(`${secs(R.t)}   buoys ${R.i}/${R.c.gates.length}\n${m ? `${m.name} until ${secs(this.par(R.c, m.k))}` : 'Out of the medals'}`);
  }
  dots(): Dot[] {
    const R = this.run;
    if (R) { const q = R.c.gates[R.i]; return q ? [{ x: q.x, y: q.y, kind: 'race', color: 0xffe08a, name: 'Next buoys', far: 99999, lead: true }] : []; }
    return this.courses.map((c) => ({ x: c.at.x, y: c.at.y, kind: 'race', color: 0xe0483a, name: 'Race', far: deedCount('race') ? 2600 : 4200 }));
  }
}

function buoy(g: G, x: number, y: number, c: number, t: number, k: number): void {
  const tip = Math.sin(t * 1.8 + x) * 4, bob = Math.sin(t * 2.1 + y) * 2;
  g.lineStyle(2, 0xffffff, 0.35); g.strokeEllipse(x, y + 5, 34 * k + bob * 2, 18 * k);
  g.fillStyle(0x1a1214, 1); g.fillEllipse(x, y + bob, 25 * k, 17 * k); g.fillStyle(c, 1); g.fillEllipse(x, y + bob - 1, 21 * k, 13 * k);
  g.fillStyle(0x1a1214, 1); g.fillTriangle(x - 9 * k, y + bob - 2, x + 9 * k, y + bob - 2, x + tip, y + bob - 31 * k); g.fillStyle(c, 1); g.fillTriangle(x - 6.5 * k, y + bob - 4, x + 6.5 * k, y + bob - 4, x + tip * 0.9, y + bob - 27 * k); g.fillStyle(0xffffff, 0.9); g.fillRect(x - 4.4 * k + tip * 0.3, y + bob - 15 * k, 8.8 * k, 4 * k);
  g.fillStyle(0xfff0b0, 0.6 + 0.4 * Math.sin(t * 5 + x)); g.fillCircle(x + tip, y + bob - 31 * k, 4 * k);
}
function pontoon(g: G, p: Pt, t: number): void {
  const y = p.y + Math.sin(t * 1.4) * 2;
  g.fillStyle(0xffffff, 0.25); g.fillEllipse(p.x, p.y + 14, 150, 54);
  for (const k of [-44, 0, 44]) { g.fillStyle(0x1a1410, 1); g.fillEllipse(p.x + k, y + 16, 32, 20); g.fillStyle(0x6a7a8a, 1); g.fillEllipse(p.x + k, y + 14, 28, 16); }
  g.fillStyle(0x2a1a0e, 1); g.fillRect(p.x - 62, y - 14, 124, 30); g.fillStyle(0xa8743a, 1); g.fillRect(p.x - 60, y - 12, 120, 24); g.lineStyle(1.5, 0x5a3a1c, 1); for (let i = 1; i < 8; i++) g.lineBetween(p.x - 60 + i * 15, y - 12, p.x - 60 + i * 15, y + 12);
  for (const k of [-54, 54]) { g.lineStyle(5, 0x2a1a0e, 1); g.lineBetween(p.x + k, y, p.x + k, y - 58); g.lineStyle(2.5, 0xc8965a, 1); g.lineBetween(p.x + k, y, p.x + k, y - 58); }
  // The banner, in checks, and the steward under it.
  for (let i = 0; i < 12; i++) for (let j = 0; j < 2; j++) { g.fillStyle((i + j) % 2 ? 0x1a1a22 : 0xffffff, 1); g.fillRect(p.x - 54 + i * 9, y - 60 + j * 9 + Math.sin(t * 3 + i * 0.5) * 2, 9.3, 9.3); }
  drawSailor(g, p.x + 20, y - 12, 11, 0xe8b890, 0xe0483a, -2 + Math.sin(t) * 0.4, t, 0.6); g.fillStyle(0xe0483a, 1); g.fillTriangle(p.x + 34, y - 20, p.x + 34, y - 34, p.x + 50, y - 27 + Math.sin(t * 6) * 3);
}
