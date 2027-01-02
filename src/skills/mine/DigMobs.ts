import type Phaser from 'phaser';
import { Sfx } from '../../audio';
import { slowOf } from '../../hub/MineFoes';
import { can } from '../Ladders';
import { BOX, H, W } from './DigFloor';
import { type DigWorld, type G, type Loose, type Mob, type MobKind, mobsOf, nodesOf, type Thing } from './DigTypes';
import type { GuardDef, Move } from './Mines';

/**
 * Everything in a mine that fights, and what it throws. A move winds up where it can be seen, goes, and rests, and the rest is when to hit back.
 * What is heavy enough breaks rock as well as people: getting a guardian to do your digging is half the trick of it.
 */

type M = Thing & { mob: Mob };
interface Bolt { x: number; y: number; vx: number; vy: number; life: number; dmg: number; c: number; r: number; orb?: { a: number; d: number; who: M } }
interface Fall { x: number; y: number; r: number; t: number; dmg: number; hit: boolean; spin: number; star?: true }
interface Pool { x: number; y: number; r: number; t: number; fly: number; fx: number; fy: number; c: number; tick: number; dmg: number }
interface Shock { x: number; y: number; r: number; max: number; v: number; dmg: number; hit: boolean; c: number }
interface Beam { who: M; t: number; len: number; turn: number; tick: number }

const FALL = 1.05;
const MOVE: Record<Move, { wind: number; go: number; rest: number }> = {
  charge: { wind: 0.75, go: 0.62, rest: 1.0 }, volley: { wind: 0.55, go: 0.5, rest: 0.8 }, ring: { wind: 0.7, go: 0.45, rest: 0.9 }, slam: { wind: 0.85, go: 0.12, rest: 1.1 }, falls: { wind: 0.8, go: 0.3, rest: 1.0 }, beam: { wind: 0.95, go: 0.9, rest: 1.1 },
  summon: { wind: 0.9, go: 0.1, rest: 0.9 }, pools: { wind: 0.6, go: 0.1, rest: 0.9 }, leap: { wind: 0.5, go: 0.7, rest: 1.0 }, sweep: { wind: 0.7, go: 0.22, rest: 0.9 }, orbit: { wind: 0.6, go: 2.6, rest: 1.0 }, burrow: { wind: 0.5, go: 1.5, rest: 1.1 },
};
const SLAM_R = 168, SWEEP_R = 215, LEAP_R = 104, BEAM_W = 20;
const SPEED: Record<MobKind, number> = { crawler: 122, spitter: 46, burster: 158, digger: 92, floater: 88, eater: 104, sleeper: 112, glutton: 74, old: 62, guard: 66 };
const big = (k: MobKind): boolean => k === 'guard' || k === 'glutton' || k === 'old';
const EATER_MOVES: GuardDef = { name: 'Glutton', look: 'toad', color: 0xb0604a, trim: 0xffe0a0, moves: ['charge', 'slam', 'leap', 'ring'] };

export const newMob = (kind: MobKind, color: number, bite: number): Mob => ({ kind, color, bite, look: Math.PI / 2, hop: Math.random() * 6, gape: 0, act: 'idle', phase: 'rest', t: 0, len: 1, aim: 0, cool: 0.9 + Math.random() * 1.2, landed: false, woke: 0, tx: 0, ty: 0, z: 0, under: false, order: 0, rage: false, ate: {}, full: 0, baited: 0, chew: null, stay: 46 });
/** How much an Eater can hold before it makes off with the lot. */
export const roomIn = (w: DigWorld, m: Mob): number => (m.pet ? (w.def.home === 'eaters' ? 24 : 12) : 10);

export class DigMobs {
  bolts: Bolt[] = []; falls: Fall[] = []; pools: Pool[] = []; shocks: Shock[] = []; beams: Beam[] = [];
  constructor(private w: DigWorld) {}
  clear(): void { this.bolts = []; this.falls = []; this.pools = []; this.shocks = []; this.beams = []; }

  private at(o: M): { dx: number; dy: number; d: number; a: number } { const p = this.w.player, dx = p.x - o.x, dy = p.y - o.y; return { dx, dy, d: Math.hypot(dx, dy) || 1, a: Math.atan2(dy, dx) }; }
  private near(x: number, y: number, r: number): boolean { const p = this.w.player; return Math.hypot(p.x - x, p.y - y) < r + 15; }

  think(o: M, dt: number): void {
    const { w } = this, { player: p } = w, m = o.mob, f = o.f, now = w.scene.time.now;
    m.woke += dt;
    if (f && (now < f.frozenUntil || now < f.earthStunnedUntil || Date.now() < f.stunnedUntil) && !big(m.kind)) return;
    if (m.woke < 0.6) return;
    const slow = f && !m.pet ? Math.max(big(m.kind) ? 0.6 : 0.2, slowOf(f)) : 1;
    if (m.kind === 'eater') { this.eater(o, dt, slow); return; }
    if (p.hp <= 0) { m.act = 'idle'; return; }
    if (m.act !== 'idle') { this.go(o, dt); return; }
    const q = this.at(o);
    m.look = q.a; m.gape += (0.15 - m.gape) * 0.1; m.cool -= dt;
    m.rage = big(m.kind) && o.hp < o.max * 0.5;
    const v = SPEED[m.kind] * slow * (m.rage ? 1.25 : 1), keep = m.kind === 'spitter' ? 290 : m.kind === 'floater' ? 200 : o.r + 24, far = q.d - keep;
    if (Math.abs(far) > 12) { const s = Math.sign(far); this.step(o, (q.dx / q.d) * v * s * dt, (q.dy / q.d) * v * s * dt); m.hop += dt * 9 * slow; }
    if (m.cool > 0) return;
    if (big(m.kind)) { const g = m.guard ?? EATER_MOVES, n = Math.min(g.moves.length, m.kind === 'guard' ? 2 + Math.ceil(w.floor / 6) + +m.rage : 4); this.start(o, g.moves[m.order++ % n]); return; }
    if (m.kind === 'spitter') this.wind(o, 'spit', 0.55);
    else if (m.kind === 'floater') this.wind(o, 'spit', 0.7);
    else if (m.kind === 'burster') { if (q.d < 92) this.wind(o, 'fuse', 0.75); }
    else if (m.kind === 'digger' && q.d > 150) { this.wind(o, 'pop', 0.4); Sfx.playAt('burrow', o.x * 0.8); }
    else if (q.d < 96 + o.r) this.wind(o, 'lunge', m.kind === 'sleeper' ? 0.5 : 0.4);
  }

  private wind(o: M, act: Mob['act'], t: number): void { const m = o.mob, q = this.at(o); m.act = act; m.phase = 'wind'; m.t = m.len = t; m.aim = m.look = q.a; m.landed = false; m.tx = this.w.player.x; m.ty = this.w.player.y; }
  private start(o: M, mv: Move): void {
    this.wind(o, mv, MOVE[mv].wind * (o.mob.rage ? 0.8 : 1));
    Sfx.playAt(({ charge: 'roar', slam: 'roar', leap: 'whoosh', falls: 'quake', beam: 'beam-charge', summon: 'golem-ritual', sweep: 'flail-swing', burrow: 'burrow', orbit: 'dark-drain', pools: 'acid-spray', ring: 'sonic-pulse', volley: 'claw' } as Record<Move, string>)[mv], o.x * 0.8);
  }
  private rest(o: M, t: number, cool: number): void { o.mob.phase = 'rest'; o.mob.t = o.mob.len = t; o.mob.cool = cool; }
  private step(o: M, dx: number, dy: number): void { o.x = Math.max(BOX.l - 20, Math.min(BOX.r + 20, o.x + dx)); o.y = Math.max(BOX.t - 20, Math.min(BOX.b + 20, o.y + dy)); }
  private bolt(o: M, a: number, v: number, dmg: number, r = 8): void { this.bolts.push({ x: o.x + Math.cos(a) * o.r * 0.8, y: o.y - o.r * 0.2 + Math.sin(a) * o.r * 0.8, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 3.4, dmg: dmg * o.mob.bite, c: o.mob.guard?.trim ?? o.mob.color, r }); }

  private go(o: M, dt: number): void {
    const { w } = this, m = o.mob, { player: p } = w, c = Math.cos(m.aim), s = Math.sin(m.aim);
    m.t -= dt;
    if (m.phase === 'rest') { m.gape *= 0.9; m.z *= 0.7; if (m.t <= 0) m.act = 'idle'; return; }
    if (m.phase === 'wind') {
      m.gape = Math.min(1, m.gape + dt * 2.4);
      // It keeps its eye on you for the first half, and then it has made up its mind.
      if (m.t > m.len * 0.45 && ['charge', 'volley', 'beam', 'sweep', 'spit', 'lunge'].includes(m.act)) m.aim = m.look = this.at(o).a;
      if (m.act === 'fuse') { const q = this.at(o); this.step(o, (q.dx / q.d) * 90 * dt, (q.dy / q.d) * 90 * dt); }
      if (m.t <= 0) this.launch(o);
      return;
    }
    switch (m.act) {
      case 'lunge': case 'charge': {
        const v = m.act === 'charge' ? 900 : 540, x0 = o.x, y0 = o.y;
        this.step(o, c * v * dt, s * v * dt); m.hop += dt * 20; m.gape = 0.4;
        if (m.act === 'charge') w.smash(o.x, o.y, o.r + 4, 0.9);
        if (!m.landed && this.near(o.x, o.y, o.r)) { m.landed = true; w.hurt((m.act === 'charge' ? 34 : 15) * m.bite); w.shake(130, 0.006); }
        // Straight into the wall: it has to shake that off.
        if (m.act === 'charge' && m.t > 0 && Math.hypot(o.x - x0, o.y - y0) < v * dt * 0.5) { w.shake(260, 0.01); Sfx.playAt('stone-slam', o.x * 0.8); w.burst(o.x, o.y, w.def.look.rock, 18, 240); this.rest(o, 1.7, 0.7); return; }
        if (m.t <= 0) this.rest(o, m.act === 'charge' ? MOVE.charge.rest : 0.5, m.act === 'charge' ? 0.7 : 0.7);
        return;
      }
      case 'leap': {
        const k = 1 - m.t / m.len; m.z = Math.sin(k * Math.PI) * 130;
        o.x += (m.tx - o.x) * Math.min(1, dt * 7); o.y += (m.ty - o.y) * Math.min(1, dt * 7);
        if (m.t <= 0) { m.z = 0; w.shake(300, 0.012); Sfx.playAt('stone-slam', o.x * 0.8); w.ring(o.x, o.y, LEAP_R, m.guard?.trim ?? 0xffffff); w.smash(o.x, o.y, LEAP_R, 1.4); w.burst(o.x, o.y + 10, w.def.look.rock, 22, 260); if (this.near(o.x, o.y, LEAP_R)) w.hurt(34 * m.bite); this.rest(o, MOVE.leap.rest, 0.6); }
        return;
      }
      case 'pop': case 'burrow': {
        m.under = true;
        const v = m.act === 'burrow' ? 330 : 210, q = this.at(o);
        if (m.t > 0.45) { this.step(o, (q.dx / q.d) * Math.min(v, q.d * 6) * dt, (q.dy / q.d) * Math.min(v, q.d * 6) * dt); if (Math.random() < dt * 24) w.burst(o.x, o.y, w.def.look.ground, 2, 80); }
        if (m.t <= 0) { const R = m.act === 'burrow' ? 92 : 52; m.under = false; w.shake(160, 0.007); Sfx.playAt('stone-rise', o.x * 0.8); w.burst(o.x, o.y, w.def.look.ground, 20, 250); w.smash(o.x, o.y, R, 1); if (this.near(o.x, o.y, R)) w.hurt((m.act === 'burrow' ? 34 : 17) * m.bite); this.rest(o, m.act === 'burrow' ? 1.2 : 0.8, 1.4); }
        return;
      }
      case 'volley': case 'spit': if (m.act === 'volley' && !m.landed && m.t < m.len * 0.4) { m.landed = true; for (let i = -3; i <= 3; i++) this.bolt(o, m.aim + (i + 0.5) * 0.17, 300, 14); Sfx.playAt('thorn', o.x * 0.8); } break;
      case 'ring': if (m.rage && !m.landed && m.t < m.len * 0.3) { m.landed = true; for (let i = 0; i < 14; i++) this.bolt(o, (i + 0.5) * Math.PI / 7, 230, 13); } break;
      default:
    }
    if (m.t <= 0) { m.under = false; this.rest(o, m.act in MOVE ? MOVE[m.act as Move].rest : 0.45, big(m.kind) ? (m.rage ? 0.35 : 0.8) : 1.5); }
  }

  private launch(o: M): void {
    const { w } = this, m = o.mob, { player: p } = w, go = (t: number): void => { m.phase = 'go'; m.t = m.len = t; };
    m.landed = false;
    switch (m.act) {
      case 'lunge': go(0.24); Sfx.playAt('dash', o.x * 0.8); return;
      case 'charge': go(MOVE.charge.go); Sfx.playAt('whoosh', o.x * 0.8); return;
      case 'spit': { const n = m.kind === 'floater' ? 1 : 3; for (let i = 0; i < n; i++) this.bolt(o, m.aim + (i - (n - 1) / 2) * 0.22, m.kind === 'floater' ? 330 : 250, m.kind === 'floater' ? 17 : 12); Sfx.playAt('acid-spray', o.x * 0.8); this.rest(o, 0.4, 1.7); return; }
      case 'fuse': {
        // It takes the rock with it, which is the best thing about it.
        w.shake(200, 0.009); Sfx.playAt('explosion-small', o.x * 0.8); w.ring(o.x, o.y, 104, 0xffb04a); w.burst(o.x, o.y, 0xff8a3a, 30, 300);
        if (this.near(o.x, o.y, 104)) w.hurt(30 * m.bite);
        w.smash(o.x, o.y, 104, 1.6);
        w.finish(o, 'rock');
        return;
      }
      case 'volley': for (let i = -3; i <= 3; i++) this.bolt(o, m.aim + i * 0.17, 290, 14); Sfx.playAt('thorn', o.x * 0.8); go(MOVE.volley.go); return;
      case 'ring': for (let i = 0; i < 14; i++) this.bolt(o, i * Math.PI / 7, 210, 13); Sfx.playAt('ice-shatter', o.x * 0.8); go(MOVE.ring.go); return;
      case 'slam':
        w.shake(420, 0.014); Sfx.playAt('quake', o.x * 0.8); w.burst(o.x, o.y + o.r * 0.6, w.def.look.rock, 30, 300); w.smash(o.x, o.y, SLAM_R, 1.5);
        if (this.near(o.x, o.y, SLAM_R)) w.hurt(34 * m.bite);
        this.shocks.push({ x: o.x, y: o.y, r: SLAM_R * 0.5, max: 620, v: 400, dmg: 18 * m.bite, hit: this.near(o.x, o.y, SLAM_R), c: m.guard?.trim ?? m.color });
        if (m.rage) this.shocks.push({ x: o.x, y: o.y, r: -80, max: 620, v: 400, dmg: 18 * m.bite, hit: false, c: m.guard?.trim ?? m.color });
        go(MOVE.slam.go); return;
      case 'falls': this.rain(m.rage ? 13 : 9, 28 * m.bite, m.guard?.look === 'snail'); go(MOVE.falls.go); return;
      case 'beam': this.beams.push({ who: o, t: MOVE.beam.go, len: MOVE.beam.go, turn: (Math.random() < 0.5 ? -1 : 1) * (m.rage ? 0.75 : 0.45), tick: 0 }); Sfx.playAt('beam-fire', o.x * 0.8); go(MOVE.beam.go); return;
      case 'summon': { const n = m.rage ? 3 : 2; for (let i = 0; i < n; i++) { const a = m.aim + Math.PI + (i - 1) * 0.9, k = w.def.id === 'shackle' ? 'eater' : w.def.foes[i % 2]; w.addMob(k, o.x + Math.cos(a) * 90, o.y + Math.sin(a) * 70); } go(0.1); return; }
      case 'pools': for (let i = 0; i < (m.rage ? 6 : 4); i++) { const a = Math.random() * 6.28, d = i ? 60 + Math.random() * 130 : 0; this.pools.push({ x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d * 0.8, r: 50, t: 5.5, fly: 0.75, fx: o.x, fy: o.y - o.r, c: m.guard?.trim ?? m.color, tick: 0, dmg: 7 * m.bite }); } Sfx.playAt('mortar-launch', o.x * 0.8); go(0.1); return;
      case 'sweep': {
        const q = this.at(o), off = Math.abs(Math.atan2(Math.sin(q.a - m.aim), Math.cos(q.a - m.aim)));
        if (q.d < SWEEP_R + 15 && off < 1.15) w.hurt(32 * m.bite);
        for (const n of nodesOf(w)) { const a = Math.atan2(n.y - o.y, n.x - o.x); if (Math.hypot(n.x - o.x, n.y - o.y) < SWEEP_R && Math.abs(Math.atan2(Math.sin(a - m.aim), Math.cos(a - m.aim))) < 1.15) w.smash(n.x, n.y, 6, 1); }
        w.shake(160, 0.007); Sfx.playAt('chain', o.x * 0.8); go(MOVE.sweep.go); return;
      }
      case 'orbit': for (let i = 0; i < 8; i++) this.bolts.push({ x: o.x, y: o.y, vx: 0, vy: 0, life: 2.6, dmg: 18 * m.bite, c: m.guard?.trim ?? m.color, r: 14, orb: { a: i * Math.PI / 4, d: 30, who: o } }); go(MOVE.orbit.go); return;
      case 'leap': go(MOVE.leap.go); m.tx = p.x; m.ty = p.y; return;
      case 'burrow': go(MOVE.burrow.go); return;
      case 'pop': go(1.1); return;
      default: m.act = 'idle';
    }
  }

  /** The roof, or the sky. `safe`: props that hold it off. */
  rain(n: number, dmg: number, star = false, safe: { x: number; y: number }[] = []): void {
    const { player: p } = this.w, v = (p.body as Phaser.Physics.Arcade.Body).velocity;
    for (let i = 0; i < n; i++) {
      const x = i === 0 ? p.x : i === 1 ? p.x + v.x * 0.7 : BOX.l + Math.random() * (BOX.r - BOX.l), y = i === 0 ? p.y : i === 1 ? p.y + v.y * 0.7 : BOX.t + Math.random() * (BOX.b - BOX.t);
      if (safe.some((s) => Math.hypot(s.x - x, s.y - y) < 112)) continue;
      this.falls.push({ x: Math.max(BOX.l, Math.min(BOX.r, x)), y: Math.max(BOX.t, Math.min(BOX.b, y)), r: 40 + Math.random() * 16, t: -i * 0.07, dmg, hit: false, spin: Math.random() * 6, ...(star ? { star: true as const } : {}) });
    }
  }

  // ── Ore Eaters ───────────────────────────────────────────────────────

  private eater(o: M, dt: number, slow: number): void {
    const { w } = this, m = o.mob, p = w.player, fill = m.full / roomIn(w, m);
    m.stay -= dt; m.hop += dt * (6 + 6 * (1 - fill)) * slow;
    o.r += (22 + Math.min(1.6, fill) * 22 - o.r) * Math.min(1, dt * 5);
    const walk = (x: number, y: number, v: number, stop = 4): number => { const dx = x - o.x, dy = y - o.y, d = Math.hypot(dx, dy) || 1; m.look = Math.atan2(dy, dx); if (d > stop) this.step(o, (dx / d) * v * slow * dt, (dy / d) * v * slow * dt); return d; };
    if (m.pet) { walk(p.x - 46, p.y + 30, 260, 34); m.gape *= 0.9; return; }
    // Going: a hole opens under it, and it takes everything along.
    if (m.act === 'burrow') { m.t -= dt; m.gape *= 0.9; if (Math.random() < dt * 20) w.burst(o.x, o.y + o.r * 0.6, w.def.look.ground, 2, 90); if (m.t <= 0) w.remove(o); return; }
    if (m.act === 'lunge') { this.go(o, dt); return; }
    const v = (SPEED.eater - fill * 42) * (o.hp < o.max ? 1.15 : 1), wants = (mat: string): boolean => !m.shadow || mat === 'shadowore';
    // Hurt, and you are standing right there.
    const q = this.at(o);
    m.cool -= dt;
    if (o.hp < o.max && q.d < 90 + o.r && m.cool <= 0 && m.full > 2 && p.hp > 0) { this.wind(o, 'lunge', 0.45); m.cool = 2; return; }
    const ore = w.loose.filter((l) => l.t > 0.35 && wants(l.mat)).sort((a, b) => Math.hypot(a.x - o.x, a.y - o.y) - Math.hypot(b.x - o.x, b.y - o.y))[0];
    if (ore) {
      if (walk(ore.x, ore.y, v * 1.25, 2) < o.r + 8) this.swallow(o, ore);
      else m.gape = Math.min(0.7, m.gape + dt * 3);
      return;
    }
    // Nothing loose, so it starts on the walls. One with a nose goes for a vein, and the boldest for its Heart.
    if (!m.chew?.up) {
      const list = nodesOf(w).filter((n) => !n.node.hidden && (m.shadow ? n.node.kind === 'shadow' : n.node.kind === 'ore' || (n.node.kind === 'heart' && can('eater-glutton') && m.full >= 4))), rank = (n: Thing): number => Math.hypot(n.x - o.x, n.y - o.y) - (m.nose && n.node?.vein ? 900 - n.node.vein.i * 60 : 0) - (n.node?.kind === 'heart' ? 500 : 0);
      m.chew = list.sort((a, b) => rank(a) - rank(b))[0] ?? null;
    }
    const n = m.chew;
    if (n?.node && walk(n.x, n.y, v, n.r + o.r * 0.7) < n.r + o.r + 6) {
      m.gape = 0.5 + Math.sin(m.hop * 2) * 0.5; n.shake = Math.max(n.shake, 0.3);
      n.hp -= n.max * dt * (n.node.kind === 'heart' ? 0.14 : 0.24);
      if (Math.random() < dt * 10) w.burst(n.x, n.y, w.def.look.rock, 1, 90);
      if (n.hp <= 0) {
        const heart = n.node.kind === 'heart', mat = n.node.mat ?? 'clinker';
        for (let i = 0; i < n.node.n; i++) this.swallow(o, null, heart ? 'veinheart' : mat);
        w.remove(n); m.chew = null;
        if (heart) { this.glut(o); return; }
      }
    } else if (!n) walk(W / 2, H / 2, v * 0.5, 60);
    if (m.full >= roomIn(w, m) || m.stay <= 0) { m.act = 'burrow'; m.t = m.len = 3; w.say('IT IS DIGGING ITS WAY OUT', '#ffb08a', 1400); Sfx.playAt('burrow', o.x * 0.8); }
  }

  swallow(o: M, l: Loose | null, mat = l?.mat ?? 'clinker'): void {
    const { w } = this, m = o.mob, was = o.max;
    if (l) w.loose = w.loose.filter((x) => x !== l);
    m.ate[mat] = (m.ate[mat] ?? 0) + 1; m.full++; m.gape = 1;
    o.max = Math.round(o.max * 1.07); o.hp += o.max - was;
    w.burst(o.x, o.y - o.r * 0.4, m.color, 3, 80); Sfx.playAt('bubble', o.x * 0.8, { rate: 1.3 - Math.min(0.6, m.full * 0.05) });
  }
  /** It has a Heart in it. */
  private glut(o: M): void {
    const { w } = this, m = o.mob;
    m.kind = 'glutton'; m.act = 'idle'; m.cool = 1.4; m.woke = 0; m.bite *= 1.5; m.guard = EATER_MOVES;
    o.r = 54; o.max = Math.round(o.max * 3.2); o.hp = o.max;
    w.ring(o.x, o.y, 220, 0xff4a6a); w.shake(500, 0.014); w.burst(o.x, o.y, 0xff4a6a, 50, 320); Sfx.play('beast-transform'); w.say('IT ATE THE HEART', '#ff8a9a', 2200);
  }

  // ── What is in the air and on the floor ──────────────────────────────

  update(dt: number): void {
    const { w } = this, p = w.player;
    for (const o of mobsOf(w)) this.think(o, dt);
    const on = mobsOf(w).filter((o) => !o.mob.under && o.mob.act === 'idle' && !o.mob.pet);
    for (let i = 0; i < on.length; i++) for (let j = i + 1; j < on.length; j++) { const a = on[i], b = on[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, want = (a.r + b.r) * 0.9; if (d < want) { const k = (want - d) * 0.1 / d; a.x -= dx * k; a.y -= dy * k; b.x += dx * k; b.y += dy * k; } }
    for (const b of this.bolts) {
      b.life -= dt;
      if (b.orb) { if (!b.orb.who.up) b.life = 0; b.orb.a += dt * 2.1; b.orb.d = 46 + Math.sin(Math.min(1, (2.6 - b.life) / 2.6) * Math.PI) * 250; b.x = b.orb.who.x + Math.cos(b.orb.a) * b.orb.d; b.y = b.orb.who.y + Math.sin(b.orb.a) * b.orb.d * 0.8; } else { b.x += b.vx * dt; b.y += b.vy * dt; }
      if (!p.projectilePhase && Math.hypot(p.x - b.x, p.y - b.y) < b.r + 13) { if (!b.orb) b.life = 0; else if (b.orb.d < 0) continue; w.hurt(b.dmg); w.burst(b.x, b.y, b.c, 5, 120); if (b.orb) b.life = Math.min(b.life, 0); }
      else if (!b.orb && (b.x < 34 || b.x > W - 34 || b.y < 50 || b.y > H - 60)) b.life = 0;
    }
    this.bolts = this.bolts.filter((b) => b.life > 0);
    for (const f of this.falls) {
      f.t += dt;
      if (f.hit || f.t < FALL) continue;
      f.hit = true; w.burst(f.x, f.y, f.star ? 0x8af0ff : w.def.look.rock, 9, 190); w.smash(f.x, f.y, f.r, 0.8); w.shake(90, 0.004); Sfx.playAt('rock-throw', f.x * 0.8);
      if (this.near(f.x, f.y, f.r - 6)) w.hurt(f.dmg);
    }
    this.falls = this.falls.filter((f) => f.t < FALL + 0.26);
    for (const q of this.pools) { if (q.fly > 0) { q.fly -= dt; if (q.fly <= 0) { w.burst(q.x, q.y, q.c, 8, 140); Sfx.playAt('slime-splat', q.x * 0.8); } continue; } q.t -= dt; q.tick -= dt; if (q.tick <= 0 && Math.hypot(p.x - q.x, (p.y - q.y) * 1.4) < q.r) { q.tick = 0.4; w.hurt(q.dmg); } }
    this.pools = this.pools.filter((q) => q.t > 0);
    for (const s of this.shocks) { s.r += s.v * dt; const d = Math.hypot(p.x - s.x, (p.y - s.y) * 1.15); if (!s.hit && s.r > 0 && Math.abs(d - s.r) < 15) { s.hit = true; w.hurt(s.dmg); } }
    this.shocks = this.shocks.filter((s) => s.r < s.max);
    for (const b of this.beams) {
      b.t -= dt; b.who.mob.aim += b.turn * dt; b.who.mob.look = b.who.mob.aim; b.tick -= dt;
      const c = Math.cos(b.who.mob.aim), s = Math.sin(b.who.mob.aim), on2 = (x: number, y: number): boolean => { const al = (x - b.who.x) * c + (y - b.who.y) * s; return al > 0 && Math.abs(-(x - b.who.x) * s + (y - b.who.y) * c) < BEAM_W + 12; };
      if (b.tick <= 0) { b.tick = 0.15; if (on2(p.x, p.y)) w.hurt(11 * b.who.mob.bite); for (const n of nodesOf(w)) if (on2(n.x, n.y)) w.smash(n.x, n.y, 4, 0.3); }
    }
    this.beams = this.beams.filter((b) => b.t > 0 && b.who.up);
  }

  /** Warnings and everything flat. */
  drawGround(g: G, t: number): void {
    for (const q of this.pools) if (q.fly <= 0) { const a = Math.min(1, q.t); g.fillStyle(0x000000, 0.3 * a); g.fillEllipse(q.x, q.y + 3, q.r * 2.1, q.r * 1.5); g.fillStyle(q.c, 0.42 * a); g.fillEllipse(q.x, q.y, q.r * 2, q.r * 1.4); g.fillStyle(0xffffff, 0.18 * a); for (let i = 0; i < 4; i++) { const k = (t * 0.7 + i * 0.27) % 1; g.fillCircle(q.x + Math.cos(i * 2.1) * q.r * 0.55, q.y + Math.sin(i * 2.1) * q.r * 0.34, 5 * k * (1 - k) * 4); } } else { g.lineStyle(2, q.c, 0.7); g.strokeEllipse(q.x, q.y, q.r * 2 * (1 - q.fly), q.r * 1.4 * (1 - q.fly)); }
    for (const f of this.falls) if (f.t > 0 && !f.hit) { const k = f.t / FALL; g.fillStyle(f.star ? 0x3a9ae0 : 0x000000, 0.16 + k * 0.3); g.fillEllipse(f.x, f.y, f.r * 2 * (0.4 + k * 0.6), f.r * 1.5 * (0.4 + k * 0.6)); g.lineStyle(2, 0xff6a5a, 0.35 + k * 0.5); g.strokeEllipse(f.x, f.y, f.r * 2, f.r * 1.5); }
    for (const o of mobsOf(this.w)) {
      const m = o.mob;
      if (m.phase !== 'wind' && !(m.phase === 'go' && ['leap', 'burrow', 'pop'].includes(m.act))) continue;
      const k = 1 - Math.max(0, m.t) / m.len, c = Math.cos(m.aim), s = Math.sin(m.aim), red = 0xff4a4a;
      const strip = (l: number, w2: number): void => { for (const [q, a] of [[1, 0.13], [k, 0.17]]) { g.fillStyle(red, a); g.fillPoints([{ x: o.x - s * w2, y: o.y + c * w2 }, { x: o.x + c * l * q - s * w2, y: o.y + s * l * q + c * w2 }, { x: o.x + c * l * q + s * w2, y: o.y + s * l * q - c * w2 }, { x: o.x + s * w2, y: o.y - c * w2 }] as Phaser.Math.Vector2[], true, true); } };
      const disc = (x: number, y: number, r: number): void => { g.fillStyle(red, 0.13); g.fillEllipse(x, y, r * 2, r * 1.75); g.fillStyle(red, 0.17); g.fillEllipse(x, y, r * 2 * k, r * 1.75 * k); g.lineStyle(2, red, 0.6); g.strokeEllipse(x, y, r * 2, r * 1.75); };
      if (m.act === 'charge') strip(560, o.r * 0.9); else if (m.act === 'lunge') strip(130 + o.r, o.r * 0.7); else if (m.act === 'beam') strip(1300, BEAM_W * (0.3 + k * 0.7));
      else if (m.act === 'slam') disc(o.x, o.y, SLAM_R); else if (m.act === 'fuse') disc(o.x, o.y, 104); else if (m.act === 'leap') disc(m.phase === 'go' ? m.tx : this.w.player.x, m.phase === 'go' ? m.ty : this.w.player.y, LEAP_R);
      else if ((m.act === 'burrow' || m.act === 'pop') && m.phase === 'go') disc(o.x, o.y, m.act === 'burrow' ? 92 : 52);
      else if (m.act === 'sweep') { g.fillStyle(red, 0.12 + k * 0.14); g.slice(o.x, o.y, SWEEP_R, m.aim - 1.15, m.aim + 1.15, false); g.fillPath(); }
      else if (m.act === 'ring' || m.act === 'orbit') { g.lineStyle(3, m.guard?.trim ?? red, 0.25 + k * 0.5); g.strokeCircle(o.x, o.y, o.r * (2.4 - k * 1.2)); }
    }
    for (const q of this.shocks) if (q.r > 0) { const a = 1 - q.r / q.max; g.lineStyle(20, 0x000000, 0.22 * a); g.strokeEllipse(q.x, q.y + 5, q.r * 2, q.r * 1.75); g.lineStyle(12, q.c, 0.75 * a); g.strokeEllipse(q.x, q.y, q.r * 2, q.r * 1.75); g.lineStyle(3, 0xffffff, 0.8 * a); g.strokeEllipse(q.x, q.y - 4, q.r * 2, q.r * 1.75); }
  }

  drawAir(g: G, t: number): void {
    for (const b of this.beams) { const c = Math.cos(b.who.mob.aim), s = Math.sin(b.who.mob.aim), x0 = b.who.x + c * b.who.r * 0.7, y0 = b.who.y - b.who.r * 0.2 + s * b.who.r * 0.7, k = Math.min(1, (b.len - b.t) * 10, b.t * 8), col = b.who.mob.guard?.trim ?? 0xffffff; for (const [q, a, cc] of [[2.1, 0.22, col], [1.2, 0.6, col], [0.6, 1, 0xffffff]] as [number, number, number][]) { g.lineStyle(BEAM_W * q * k * (1 + Math.sin(t * 50) * 0.08), cc, a); g.lineBetween(x0, y0, x0 + c * 1300, y0 + s * 1300); } g.fillStyle(0xffffff, 0.9); g.fillCircle(x0, y0, BEAM_W * 0.8 * k); }
    for (const f of this.falls) {
      if (f.t <= 0) continue;
      if (f.hit) { const q = (f.t - FALL) / 0.26; g.lineStyle(4 * (1 - q) + 1, f.star ? 0x8af0ff : 0xe8dcc8, 1 - q); g.strokeEllipse(f.x, f.y, f.r * (2 + q), f.r * (1.5 + q * 0.7)); continue; }
      const k = f.t / FALL; if (k < 0.45) continue;
      const q = (k - 0.45) / 0.55, x = f.x + (f.star ? (1 - q) * 180 : 0), y = f.y - (1 - q * q) * 520, r = f.r * 0.7, a = f.spin + k * 4, col = f.star ? 0x5ac8ff : this.w.def.look.rock;
      if (f.star) for (let i = 1; i < 7; i++) { g.fillStyle(0x8af0ff, 0.3 - i * 0.04); g.fillCircle(x + i * 9, y - i * 20, r * (1 - i * 0.12)); }
      const pts = (m: number, oy = 0): Phaser.Math.Vector2[] => Array.from({ length: 7 }, (_, i) => { const u = a + (i / 7) * Math.PI * 2, w2 = m * (i % 2 ? 0.84 : 1.05); return { x: x + Math.cos(u) * r * w2, y: y + oy + Math.sin(u) * r * w2 } as Phaser.Math.Vector2; });
      g.fillStyle(0x17121c, 1); g.fillPoints(pts(1.13), true, true); g.fillStyle(col, 1); g.fillPoints(pts(1), true, true); g.fillStyle(0xffffff, 0.25); g.fillPoints(pts(0.55, -r * 0.2), true, true);
    }
    for (const q of this.pools) if (q.fly > 0) { const k = 1 - q.fly / 0.75, x = q.fx + (q.x - q.fx) * k, y = q.fy + (q.y - q.fy) * k - Math.sin(k * Math.PI) * 130; g.fillStyle(0x17121c, 1); g.fillCircle(x, y, 13); g.fillStyle(q.c, 1); g.fillCircle(x, y, 10.5); g.fillStyle(0xffffff, 0.7); g.fillCircle(x - 3, y - 4, 3); }
    for (const b of this.bolts) { g.fillStyle(b.c, 0.22); g.fillCircle(b.x, b.y, b.r * 1.9); g.fillStyle(0x17121c, 1); g.fillCircle(b.x, b.y, b.r * 1.2); g.fillStyle(b.c, 1); g.fillCircle(b.x, b.y, b.r); g.fillStyle(0xffffff, 0.85); g.fillCircle(b.x - b.r * 0.3, b.y - b.r * 0.32, b.r * 0.36); }
  }
}
