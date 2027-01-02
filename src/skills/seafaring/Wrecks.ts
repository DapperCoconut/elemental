import { Sfx } from '../../audio';
import { deed } from '../Deeds';
import { can, needText } from '../Ladders';
import { keep, SK, tool } from '../Skills';
import { holdLoot, lucky, piece, type WreckDef, wreckDef, type WreckKind, WRECKS, wreckXp } from './Haul';
import { clamp, type Dot, type Foe, type G, gap, type Pt, type Sea, type SeaPart } from './Parts';
import { SEA_H, SEA_W, type SeaId, seaAt, SIDE_SEAS } from './Waters';
import { luckyChart } from './TradeRules';
import { drawWreck } from './WreckArt';
import { Winch } from './Winch';

/** Wrecks: where they lie, what has to be true before one can be stripped, and the winching of it. */

const HOUR = 3600_000, CREW_WINCH = 1;
export interface Wreck extends Pt {
  id: string; kind: WreckKind; a: number; seed: number; left: number;
  /** Frozen in: hits it still takes before the ice lets go. */
  ice: number;
  /** Nothing is under it. It goes when you come close. */
  mirage?: true;
  gone?: number;
  /** The Boilerworks' own. */
  hourly?: true;
}

export class Wrecks implements SeaPart {
  list: Wreck[] = [];
  private winch: { w: Wreck; g: Winch } | null = null;
  private ghost: { w: Wreck; until: number; near: boolean } | null = null;
  private ghostAt = 0;
  private tap = false;

  constructor(private s: Sea) {
    const r = s.rng(23);
    const put = (kind: WreckKind, x: number, y: number, more: Partial<Wreck> = {}): boolean => {
      if (!s.clear(x, y, 130) || this.list.some((w) => gap(w, { x, y }) < 300)) return false;
      const id = more.id ?? `wr${this.list.length}`;
      this.list.push({ id, kind, x, y, a: r() * 6.28, seed: Math.floor(r() * 999), left: 1, ice: 0, ...more });
      return true;
    };
    // The first is always in sight of the port you left: a minute out, and there is something to do.
    if (!s.returned) put('small', s.x + Math.cos(s.heading + 0.22) * 640, s.y + Math.sin(s.heading + 0.22) * 640, { id: 'first' });
    const some = (kind: WreckKind, n: number, sea?: SeaId): void => {
      const b = sea ? SIDE_SEAS.find((q) => q.id === sea)!.box : { x0: 0, y0: 0, x1: SEA_W, y1: SEA_H };
      for (let go = 0, k = 0; go < n * 8 && k < n; go++) {
        const cold = sea === 'ice', lost = sea === 'calm' && k % 3 === 2;
        if (put(kind, b.x0 + 160 + r() * (b.x1 - b.x0 - 320), b.y0 + 160 + r() * (b.y1 - b.y0 - 320), { ...(cold ? { ice: 4 } : {}), ...(lost ? { mirage: true as const } : {}) })) k++;
      }
    };
    // The next kind up is out there too, to be looked at and wanted.
    const next = WRECKS.find((w) => !w.open())?.kind, here = (k: WreckKind): boolean => wreckDef(k).open() || next === k;
    some('small', can('wreck') ? 34 : 0);
    if (here('hold')) { some('hold', 15); some('hold', 6, 'kelp'); }
    if (here('war')) { some('war', 10); some('war', 5, 'squall'); some('war', 4, 'ice'); }
    some('hold', 4, 'ice');
    if (here('gold')) { some('gold', 6); some('gold', 3, 'ice'); some('gold', 5, 'dark'); }
    some('war', 4, 'calm'); some('gold', 5, 'calm');
    // The King's Fleet lies together: three hulls, in the deepest of the Dark.
    if (here('king')) { const b = SIDE_SEAS.find((q) => q.id === 'dark')!.box, x = b.x1 - 900, y = b.y1 - 900; for (let i = 0; i < 3; i++) put('king', x + (i - 1) * 330, y + (i % 2) * 260, { id: `king${i}`, a: -0.4 + i * 0.35 }); }
    this.boilerworks();
    this.list = this.list.filter((w) => !s.done.has(w.id));
    this.ghostAt = s.t + 20;
  }

  /** Boilerworks: a wreck off Brandmark that fills again every hour, as good as the sailor is ready for. */
  private boilerworks(): void {
    const i = this.s.isles.find((q) => q.def.id === 'fire'), ready = Date.now() - (SK().left['wreck:boilerworks'] ?? 0) >= HOUR;
    if (!i || !ready) return;
    const kind = [...WRECKS].reverse().find((w) => w.open() && tool('winch') >= w.winch && w.kind !== 'ghost' && w.kind !== 'king')?.kind ?? 'small';
    this.list.push({ id: 'boilerworks', kind, x: i.x + 520, y: i.y + 130, a: 0.7, seed: 41, left: 1, ice: 0, hourly: true });
  }

  /** Something else is eating it. What was in it goes down whole. */
  swallow(w: Wreck): string[] {
    const d = wreckDef(w.kind), t = seaAt(w.x, w.y)?.tier ?? 0, out: string[] = [];
    for (let i = 0; i < Math.round(d.pieces * w.left); i++) out.push(...piece(w.kind, false, t));
    if (d.hatch) out.push(...holdLoot(w.kind));
    this.take(w);
    return out;
  }
  private take(w: Wreck): void {
    this.s.done.add(w.id); w.gone = 0.01;
    if (w.hourly) { SK().left['wreck:boilerworks'] = Date.now(); keep(); }
  }
  get busy(): boolean { return !!this.winch; }

  private blocker(w: Wreck, d: WreckDef): string | null {
    if (!d.open()) return `${d.name}: needs ${needText(d.rung)}`;
    if (w.ice > 0) return 'Frozen in. Ram it, or let the guns at it';
    if (tool('winch') < d.winch) return `${d.name}: needs a better winch (${d.winch})`;
    if (this.s.gulpers.guarding(w)) return `${d.name}: something is guarding it`;
    return null;
  }

  private begin(w: Wreck): void {
    const s = this.s, d = wreckDef(w.kind), t = seaAt(w.x, w.y), hatch = d.hatch && tool('winch') >= 2, n = Math.max(1, Math.round((d.pieces + (hatch ? 1 : 0)) * w.left)), twice = tool('winch') >= 6 && lucky(16.7);
    if (d.hatch && !hatch) s.say(['She has a hold. It takes a second winch to open it'], '#ffd9a0');
    if (twice) s.say(['A rich one: it all comes up double'], '#ffe08a');
    s.anchored = true; s.v = 0;
    // The pieces come up beside her, on the side the ship is.
    const a = Math.atan2(s.y - w.y, s.x - w.x), at = { x: w.x + Math.cos(a) * 46, y: w.y + Math.sin(a) * 46 };
    const g = new Winch(s, at, w.kind, n, hatch, (r) => {
      const got = r.hatch ? holdLoot(w.kind) : piece(w.kind, r.clean, t?.tier ?? 0);
      s.award(twice ? [...got, ...got] : got, at.x, at.y, { xp: wreckXp(w.kind) * (r.hatch ? 0.5 : 0.12) });
      if (r.clean && !r.hatch) Sfx.play('crystal-chime');
      w.left = Math.max(0.01, r.left / n);
    }, (why) => {
      s.anchored = false; this.winch?.g.destroy(); this.winch = null;
      if (why === 'left') return;
      s.xp(wreckXp(w.kind)); s.say([`${d.name}: stripped`, ...luckyChart(d.hatch ? 18 : 7), ...deed('wreck', 1, s.isleNear())], '#9dffb0');
      Sfx.play('reward-big');
      if (this.ghost?.w === w) this.ghost = null;
      this.take(w);
    }, t?.id === 'squall' ? 1.5 : t?.id === 'calm' ? 0.6 : 1);
    this.winch = { w, g };
  }
  leave(): boolean { if (!this.winch) return false; this.winch.g.destroy(); this.winch = null; this.s.anchored = false; return true; }

  step(dt: number): void {
    const s = this.s, down = s.hold(), tap = down && !this.tap;
    this.tap = down;
    if (this.winch) { this.winch.g.step(dt, down, tap, SK().crew >= CREW_WINCH && can('crew')); return; }
    this.haunt(dt);
    for (const w of this.list) {
      if (w.gone) { w.gone += dt; continue; }
      const d = gap(w, s), def = wreckDef(w.kind);
      if (d > 420) continue;
      if (w.mirage && d < 210) { w.gone = 0.01; s.done.add(w.id); Sfx.play('ghost-wail'); s.say(['It was never there'], '#b8f0e0'); s.gulpers.wraith(w.x, w.y); continue; }
      if (w.ice > 0 && d < def.len * 0.5 + s.deck.halfBeam + 20 && Math.abs(s.v) > 70) { this.crack(w, 2); s.v *= -0.35; s.cameras.main.shake(140, 0.005); }
      const reach = def.len * 0.5 + s.deck.length * 0.5 + 62;
      if (d > reach) continue;
      const why = this.blocker(w, def);
      s.offer(why ?? `E: winch up the ${def.name.toLowerCase().replace('the king\'s', 'King\'s')}`, why ? () => { s.say([why], '#ffd9a0'); Sfx.play('ui-denied'); } : () => this.begin(w), 2);
    }
    this.list = this.list.filter((w) => !w.gone || w.gone < 1.6);
  }

  private crack(w: Wreck, n: number): void {
    w.ice -= n; Sfx.play(w.ice > 0 ? 'ice-shard' : 'ice-shatter'); this.s.spray(w.x, w.y, w.ice > 0 ? 14 : 40, 0xe8faff, 220);
    if (w.ice <= 0) this.s.say(['The ice lets go of her'], '#d8f4ff');
  }

  /** The ghost ship: one at a time, somewhere off to the side, and never for long. */
  private haunt(dt: number): void {
    const s = this.s;
    if (!can('wreck-ghost') || tool('compass') < 2) return;
    if (!this.ghost) {
      if (s.t < this.ghostAt) return;
      this.ghostAt = s.t + 45;
      const a = Math.random() * 6.28, x = s.x + Math.cos(a) * 2100, y = s.y + Math.sin(a) * 2100;
      if (!s.clear(x, y, 160) || !seaAtOk(x, y)) { this.ghostAt = s.t + 2; return; }
      const w: Wreck = { id: `ghost${Math.floor(s.t)}`, kind: 'ghost', x, y, a: Math.random() * 6.28, seed: 77, left: 1, ice: 0 };
      this.list.push(w); this.ghost = { w, until: s.t + 150, near: false };
      s.say(['The compass swings by itself: a ghost ship'], '#8affea'); Sfx.play('echo-ping');
      return;
    }
    const G = this.ghost, w = G.w, d = gap(w, s);
    if (d < 520 && !G.near) { G.near = true; G.until = s.t + 45; Sfx.play('ghost-wail'); s.say(['She will not stay'], '#8affea'); }
    // She sails until somebody has a cable on her.
    w.a += Math.sin(s.t * 0.3) * 0.12 * dt; const nx = w.x + Math.cos(w.a) * 42 * dt, ny = w.y + Math.sin(w.a) * 42 * dt;
    if (s.clear(nx, ny, 120) && seaAtOk(nx, ny)) { w.x = nx; w.y = ny; } else w.a += 1.4 * dt;
    if (s.t > G.until) { w.gone = 0.01; this.ghost = null; this.ghostAt = s.t + 60; s.say(['The ghost ship is gone'], '#8affea'); }
  }

  foes(): Foe[] { return this.list.filter((w) => w.ice > 0 && !w.gone && gap(w, this.s) < 440 && wreckDef(w.kind).open()).map((w) => ({ x: w.x, y: w.y, r: 60, worry: 400, hit: (n) => this.crack(w, n * 0.7) })); }

  under(g: G, t: number): void {
    for (const w of this.list) {
      const d = wreckDef(w.kind);
      if (!this.s.inView(w.x, w.y, d.len)) continue;
      const fade = w.gone ? clamp(1 - w.gone / 1.5, 0, 1) : 1, mist = w.kind === 'ghost' ? 0.5 + 0.2 * Math.sin(t * 1.4) : w.mirage ? 0.82 : 1;
      drawWreck(g, w.kind, w.x, w.y + (w.gone ?? 0) * 12, w.a, d.len * (1 - (1 - fade) * 0.2), w.seed, t, w.left, fade * mist, !w.mirage && w.kind !== 'ghost', w.ice > 0);
    }
  }
  over(g: G, t: number): void { this.winch?.g.over(g, t); }
  hud(g: G, t: number): void { this.winch?.g.hud(g, t, SK().crew >= CREW_WINCH && can('crew')); }

  dots(): Dot[] {
    return this.list.filter((w) => !w.gone).map((w) => { const d = wreckDef(w.kind), ghost = w.kind === 'ghost'; return { x: w.x, y: w.y, kind: ghost ? 'ghost' : 'wreck', color: ghost ? 0x8affea : w.kind === 'king' || w.kind === 'gold' ? 0xffc83a : w.kind === 'war' ? 0xff8a7a : 0xe0b080, name: d.name, far: ghost ? 99999 : w.hourly ? 3000 : d.far, lead: ghost, dim: !!this.blocker(w, d) }; });
  }
}
const seaAtOk = (x: number, y: number): boolean => x > 0 && y > 0 && x < SEA_W && y < SEA_H;
