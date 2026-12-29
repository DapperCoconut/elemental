import { BallSim, force, goalX, Man, onTarget, wayOf } from './BallSim';
import { BALL_R, BODY_R, GOAL, KICK, PITCH, Team } from './BallTypes';

/**
 * The regulars on the pitch, thought for by the host: footwork, a kick, and one trick that suits the element. Each side sorts
 * out among itself who minds the goal, who goes for the ball and who waits up the pitch, people included.
 */

type Trick = 'blast' | 'slow' | 'stun' | 'pull' | 'curve';
const TRICKS: Record<Exclude<Trick, 'blast'>, string> = {
  slow: 'ice water snow goo oil clay gum depths tempest amber mercury alcohol corrosion memory sand authority slime gas alkaline',
  stun: 'electricity bind cloth silence crystal technology magnet stone authority code mute chalk psychic nature copper glass steel',
  pull: 'gravity space void leather echo string gluttony soul magnet dream romance black ruin forsake eclipse hunt passion',
  curve: 'air light fate rubber wax paper laser friction adrenaline illusion joviality spore arcana magic signal quantum plasma sound mirror',
};
export const trickOf = (el: string): Trick => (Object.keys(TRICKS) as (keyof typeof TRICKS)[]).find((k) => TRICKS[k].split(' ').includes(el)) ?? 'blast';

interface Mind { cool: number; trick: number; big: number; dither: number; sx: number; sy: number; swing: { at: number; vx: number; vy: number; spin: number; a: number } | null; left: number; think: number }
interface Pt { x: number; y: number }

const SPEED = 172, REACH = 132, CLOSE = BALL_R + BODY_R + 6;
const hyp = Math.hypot;
const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));
const jitter = (n: number): number => (Math.random() + Math.random() - 1) * n;

export class BallBots {
  private minds = new Map<number, Mind>();
  constructor(private api: { sim: BallSim; men: Man[]; act(m: Man, a: number, x: number, y: number): void }) {}

  private mind(m: Man): Mind {
    let q = this.minds.get(m.i);
    if (!q) { q = { cool: 300 + m.i * 90, trick: 5000 + m.i * 900, big: 16_000 + Math.random() * 9000, dither: 0, sx: 0, sy: 0, swing: null, left: 5, think: 0 }; this.minds.set(m.i, q); }
    return q;
  }

  /** Their turn in a shootout: five kicks, like anybody. */
  /** How well this side plays: regulars with fewer people among them than the side they face go a little easy on it. */
  private keen(t: Team): number { const n = [0, 1].map((k) => this.api.men.filter((m) => !m.slot.bot && m.team === k).length); return n[t] < n[t ? 0 : 1] ? 0.72 : 1; }

  arm(seat: number): void { const m = this.api.men[seat]; if (m) { const q = this.mind(m); q.left = 5; q.cool = 500 + Math.random() * 500; q.swing = null; } }

  update(ms: number): void {
    const { sim, men } = this.api, { w } = sim;
    for (const m of men) if (m.slot.bot) { m.moving = false; const q = this.mind(m); q.cool -= ms; q.trick -= ms; q.big -= ms; q.dither -= ms; q.think -= ms; this.land(m, q, ms); }
    if (w.stage === 'shoot') { this.shooter(ms); return; }
    if (w.stage !== 'play') { for (const m of men) if (m.slot.bot) { m.vx = m.vy = 0; } return; }
    for (const t of [0, 1] as Team[]) this.side(t, ms);
  }

  /** A kick lands a moment after it is thrown, wherever the ball has got to by then. */
  private land(m: Man, q: Mind, ms: number): void {
    const s = q.swing;
    if (!s || (s.at -= ms) > 0) return;
    q.swing = null;
    const { w } = this.api.sim, b = w.ball;
    if (hyp(b.x - m.x, b.y - m.y) > REACH * 1.9 && s.a !== KICK.pull && w.stage === 'play') return;
    // Most of what it was already doing has to be stopped first, and there is only so much in one kick.
    let dx = s.vx - b.vx * 0.8, dy = s.vy - b.vy * 0.8;
    const n = hyp(dx, dy), top = hyp(s.vx, s.vy) * 1.25 + 60;
    if (n > top) { dx *= top / n; dy *= top / n; }
    this.api.sim.kick(m.i, dx, dy);
    if (s.spin && this.api.sim.takes(m.i)) b.spin = s.spin;
  }

  private side(t: Team, ms: number): void {
    const { men, sim } = this.api, b = sim.w.ball, own = goalX(t ? 0 : 1), dir = wayOf(t), us = men.filter((m) => m.team === t);
    const ahead = { x: b.x + b.vx * 0.3, y: b.y + b.vy * 0.3 }, gap = (m: Man, p: Pt): number => hyp(m.x - p.x, m.y - p.y);
    // The one nearest home minds the goal, unless somebody has gone to stand in it already.
    const keeper = [...us].sort((a, c) => (a.x - c.x) * dir + (a.i % 3 === 0 ? -90 : 0) + (c.i % 3 === 0 ? 90 : 0))[0];
    const danger = (b.x - own) * dir < 230;
    const field = us.filter((m) => m !== keeper), chaser = [...field].sort((a, c) => gap(a, ahead) - gap(c, ahead))[0];
    for (const m of us) {
      if (!m.slot.bot) continue;
      const q = this.mind(m);
      let to: Pt, pace = SPEED;
      if (m === keeper) {
        const mine = danger && field.every((o) => gap(o, ahead) > gap(m, ahead) * 0.9);
        if (mine) to = this.behind(b, m, { x: own + dir * 500, y: PITCH.cy + Math.sign(b.y - PITCH.cy || 1) * 200 });
        else {
          const shot = onTarget(b, t ? 0 : 1), y = shot ?? PITCH.cy + (b.y - PITCH.cy) * 0.42;
          to = { x: own + dir * (danger ? 34 : 54), y: clamp(y, PITCH.cy - GOAL.half + 12, PITCH.cy + GOAL.half - 12) };
          pace = shot !== null ? SPEED * 0.92 : SPEED * 0.8;
        }
      } else if (m === chaser) to = this.behind(ahead, m, this.wanted(m));
      else {
        // Up the pitch and away from the ball, where a pass can find them.
        if (q.dither <= 0) { q.dither = 1100 + Math.random() * 900; q.sx = jitter(90); q.sy = jitter(120); }
        const attack = (b.x - PITCH.cx) * dir > -160, far = Math.sign(PITCH.cy - b.y || (m.i % 2 ? 1 : -1));
        to = { x: clamp(b.x + dir * (attack ? 215 : -120) + q.sx, PITCH.l + 130, PITCH.r - 130), y: clamp(PITCH.cy + far * 105 + q.sy, PITCH.t + 50, PITCH.b - 50) };
        pace = SPEED * 0.9;
      }
      this.go(m, to, pace * (0.45 + 0.55 * this.keen(m.team)), ms);
      if (this.api.sim.w.ball.held <= 0 || q.cool < -500) this.strike(m, q, m === keeper);
      this.play(m, q, t);
    }
    this.spread(us, ms);
  }

  /** Where this one would send the ball from here. */
  private wanted(m: Man): Pt { const gx = goalX(m.team); return { x: gx, y: PITCH.cy }; }

  /** Round to the far side of the ball from where it should go. */
  private behind(b: Pt, m: Man, aim: Pt): Pt {
    const a = Math.atan2(aim.y - b.y, aim.x - b.x), gx = b.x - Math.cos(a) * (CLOSE + 14), gy = b.y - Math.sin(a) * (CLOSE + 14), away = Math.atan2(m.y - b.y, m.x - b.x);
    let turn = away - (a + Math.PI); turn = Math.atan2(Math.sin(turn), Math.cos(turn));
    if (Math.abs(turn) < 1 || hyp(m.x - b.x, m.y - b.y) > 170) return { x: gx, y: gy };
    const step = away - Math.sign(turn) * 0.9;
    return { x: b.x + Math.cos(step) * (CLOSE + 26), y: b.y + Math.sin(step) * (CLOSE + 26) };
  }

  /** How open the way is: 0 blocked, 1 clear. */
  private lane(from: Pt, to: Pt, t: Team): number {
    const dx = to.x - from.x, dy = to.y - from.y, n = hyp(dx, dy) || 1;
    let open = 1;
    for (const o of this.api.men) {
      if (o.team === t) continue;
      const k = clamp(((o.x - from.x) * dx + (o.y - from.y) * dy) / (n * n), 0, 1), d = hyp(from.x + dx * k - o.x, from.y + dy * k - o.y);
      if (k > 0.05) open = Math.min(open, clamp((d - 22) / 60, 0, 1));
    }
    return open;
  }

  private strike(m: Man, q: Mind, keeping: boolean): void {
    const { sim, men } = this.api, b = sim.w.ball, d = hyp(b.x - m.x, b.y - m.y), dir = wayOf(m.team), gx = goalX(m.team);
    if (q.cool > 0 || q.swing || d > REACH) return;
    const goalFar = Math.abs(gx - b.x), v = (p: Pt, speed: number, off: number): Pt => { const a = Math.atan2(p.y - b.y, p.x - b.x) + jitter(off / this.keen(m.team) ** 2); return { x: Math.cos(a) * speed, y: Math.sin(a) * speed }; };
    let best: { p: Pt; speed: number; off: number; a: number; score: number } | null = null;
    const offer = (p: Pt, speed: number, off: number, a: number, score: number): void => {
      // Only what this one can get behind: a kick goes away from whoever kicks it.
      let turn = Math.atan2(p.y - b.y, p.x - b.x) - Math.atan2(b.y - m.y, b.x - m.x); turn = Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn)));
      if (turn > 1.25) return;
      const s = score - turn * 0.18;
      if (!best || s > best.score) best = { p, speed, off, a, score: s };
    };
    if (goalFar < 470) for (const y of [-64, -32, 0, 32, 64]) { const p = { x: gx, y: PITCH.cy + y }, open = this.lane(b, p, m.team); if (open > 0.1) offer(p, 640 + goalFar * 0.35, 0.2, KICK.shot, open * (1.35 - goalFar / 620) + (q.big <= 0 ? 0.3 : 0)); }
    for (const o of men) {
      if (o === m || o.team !== m.team) continue;
      const p = { x: o.x + o.vx * 0.4 + dir * 24, y: o.y + o.vy * 0.4 }, far = hyp(p.x - b.x, p.y - b.y), up = (p.x - b.x) * dir;
      if (far > 90 && far < 560 && up > -60) offer(p, 170 + far * 1.02, 0.14, KICK.shot, this.lane(b, p, m.team) * (0.42 + up / 900));
    }
    // Nothing on: up the pitch, wide of the middle. A keeper does not wait for something better.
    offer({ x: b.x + dir * 300, y: b.y + (b.y > PITCH.cy ? 60 : -60) }, keeping ? 560 : 300, 0.3, KICK.shot, keeping ? 0.4 : 0.16);
    const c = best as { p: Pt; speed: number; off: number; a: number; score: number } | null;
    if (!c) return;
    const shooting = c.p.x === gx, trick = trickOf(m.slot.el), big = shooting && q.big <= 0;
    const k = v(c.p, big ? 1000 : c.speed * (shooting && trick === 'blast' ? 1.12 : 1), big ? c.off * 0.7 : c.off), spin = shooting && trick === 'curve' && q.trick <= 0 ? (Math.random() < 0.5 ? -1 : 1) * 0.9 : 0;
    if (spin) { q.trick = 7000; const a = -spin * 0.35, x = k.x; k.x = x * Math.cos(a) - k.y * Math.sin(a); k.y = x * Math.sin(a) + k.y * Math.cos(a); }
    if (big) q.big = 24_000 + Math.random() * 9000;
    q.cool = (1300 + Math.random() * 700) / this.keen(m.team);
    q.swing = { at: 90 + d * 0.5, vx: k.x, vy: k.y, spin, a: KICK.shot };
    m.face = Math.atan2(b.y - m.y, b.x - m.x);
    this.api.act(m, big ? KICK.big : spin ? KICK.curve : KICK.shot, b.x, b.y);
  }

  /** The element's own trick, when it would help. */
  private play(m: Man, q: Mind, t: Team): void {
    if (q.trick > 0 || q.swing) return;
    const { sim, men } = this.api, b = sim.w.ball, trick = trickOf(m.slot.el), d = hyp(b.x - m.x, b.y - m.y), threat = onTarget(b, t ? 0 : 1) !== null && hyp(b.vx, b.vy) > 300;
    if (trick === 'slow' && threat && d < 420) { q.trick = 13_000; sim.botSlow = { k: 0.5, for: 1300 }; this.api.act(m, KICK.slow, b.x, b.y); }
    else if (trick === 'stun' && threat && d < 330) { q.trick = 15_000; sim.stop(650); this.api.act(m, KICK.stun, b.x, b.y); }
    else if (trick === 'pull' && d > 130 && d < 340 && men.some((o) => o.team !== t && hyp(o.x - b.x, o.y - b.y) < d * 0.8)) {
      q.trick = 10_000;
      const s = force(24), a = Math.atan2(m.y - b.y, m.x - b.x);
      q.swing = { at: 160, vx: Math.cos(a) * s, vy: Math.sin(a) * s, spin: 0, a: KICK.pull };
      this.api.act(m, KICK.pull, b.x, b.y);
    }
  }

  // ── Feet ─────────────────────────────────────────────────────────────

  private go(m: Man, to: Pt, pace: number, ms: number): void {
    const dx = to.x - m.x, dy = to.y - m.y, d = hyp(dx, dy), s = ms / 1000, b = this.api.sim.w.ball;
    const want = d < 7 ? 0 : Math.min(pace, d * 7), k = Math.min(1, ms / 90);
    m.vx += ((d > 0 ? (dx / d) * want : 0) - m.vx) * k; m.vy += ((d > 0 ? (dy / d) * want : 0) - m.vy) * k;
    m.x = clamp(m.x + m.vx * s, PITCH.l - 8, PITCH.r + 8); m.y = clamp(m.y + m.vy * s, PITCH.t - 4, PITCH.b + 4);
    m.moving = hyp(m.vx, m.vy) > 26;
    const want2 = Math.atan2(b.y - m.y, b.x - m.x); let turn = want2 - m.face; turn = Math.atan2(Math.sin(turn), Math.cos(turn)); m.face += turn * Math.min(1, ms / 110);
  }

  private spread(us: Man[], ms: number): void {
    for (const m of us) for (const o of this.api.men) {
      if (o === m || !m.slot.bot) continue;
      const dx = m.x - o.x, dy = m.y - o.y, d = hyp(dx, dy), room = o.team === m.team ? 60 : 42;
      if (d >= room) continue;
      const a = d > 1 ? Math.atan2(dy, dx) : m.i, k = Math.min(room - d, (120 * ms) / 1000);
      m.x = clamp(m.x + Math.cos(a) * k, PITCH.l - 8, PITCH.r + 8); m.y = clamp(m.y + Math.sin(a) * k, PITCH.t - 4, PITCH.b + 4);
    }
  }

  // ── A shootout ───────────────────────────────────────────────────────

  private shooter(ms: number): void {
    const { sim, men } = this.api, s = sim.w.shoot!, m = men[s.who[s.turn]], b = sim.w.ball;
    if (!m?.slot.bot || s.st !== 'aim') return;
    const q = this.mind(m), y = PITCH.cy + (s.ky > PITCH.cy ? -1 : 1) * 52, aim = { x: PITCH.r, y };
    const a = Math.atan2(aim.y - b.y, aim.x - b.x), far = CLOSE + 20;
    this.go(m, { x: clamp(b.x - Math.cos(a) * far, PITCH.l, PITCH.r - 60), y: b.y - Math.sin(a) * far }, SPEED, ms);
    if (q.left <= 0) { if (!q.swing) sim.spent(m.i); return; }
    if (q.cool > 0 || q.swing || hyp(b.vx, b.vy) > 120 || hyp(b.x - m.x, b.y - m.y) > REACH + 20) return;
    q.left--;
    q.cool = 1500 + Math.random() * 900;
    const power = q.left === 0 ? 900 : 560 + Math.random() * 240, turn = a + jitter(0.36 / this.keen(m.team));
    q.swing = { at: 140, vx: Math.cos(turn) * power, vy: Math.sin(turn) * power, spin: 0, a: KICK.shot };
    this.api.act(m, q.left === 0 ? KICK.big : KICK.shot, b.x, b.y);
  }
}
