import {
  Ball, BALL_R, BallEvent, BallSlot, BODY_R, freshBall, freshWorld, GOAL, GOAL_MS, GOALS_TO_WIN, KICKOFF_MS, PITCH, SEATS, SETUP_MS, SHOW_MS, Shoot, SPOT, Team, teamOf, TURN_MS, World, worthOf,
} from './BallTypes';

/**
 * The match itself: how a ball rolls and what the referee makes of it. No Phaser in here. The host runs `BallSim`; everybody
 * else only calls `roll` between one word from the host and the next.
 */

/** Somebody on the pitch, whoever thinks for them. */
export interface Man {
  i: number; slot: BallSlot; team: Team; mine: boolean;
  x: number; y: number; vx: number; vy: number; face: number; moving: boolean;
  /** Their abilities' slow on the ball, and how much longer they hold it still. */
  slow: number; held: number;
}

export const TOP = 1150;
const DRAG = 0.85, GRIND = 34, CORNER = 84;
/** How fast a ball bound for the goal has to be going to count as a shot, and stopping it as a save. */
const SHOT = 430;
const HOLD_MAX = 2500, HOLD_REST = 2000, BANK = 0.6;
/** Where each seat lines up, for blue; red is its mirror. */
const HOME = [{ x: 190, y: PITCH.cy }, { x: 420, y: PITCH.cy - 118 }, { x: 420, y: PITCH.cy + 118 }];
export const homeOf = (seat: number): { x: number; y: number } => { const h = HOME[seat % 3]; return teamOf(seat) ? { x: PITCH.cx * 2 - h.x, y: h.y } : { ...h }; };
/** +1 when this side attacks to the right. */
export const wayOf = (t: Team): 1 | -1 => (t ? -1 : 1);
export const goalX = (scorer: Team): number => (scorer ? PITCH.l : PITCH.r);

/** What a kick of `n` damage is worth, in px/s. A click is a pass; an ultimate crosses the pitch. */
export const force = (n: number): number => 150 * Math.pow(Math.max(0, n), 0.42);

type Bump = 'post' | 'board' | 'keeper';

/** Rolls the ball on. Returns the side that has scored, if one has, and tells `bump` about anything it bounced off. */
export function roll(b: Ball, dt: number, shoot: Shoot | null, netted: boolean, bump?: (what: Bump, speed: number) => void): Team | -1 {
  if (b.held > 0) { b.held = Math.max(0, b.held - dt * 1000); b.vx = b.vy = 0; if (b.held <= 0) { b.vx = b.bx; b.vy = b.by; b.bx = b.by = 0; } return -1; }
  if (b.spin) { const a = b.spin * dt, c = Math.cos(a), s = Math.sin(a); [b.vx, b.vy] = [b.vx * c - b.vy * s, b.vx * s + b.vy * c]; b.spin *= Math.exp(-1.5 * dt); if (Math.abs(b.spin) < 0.05) b.spin = 0; }
  const v = Math.hypot(b.vx, b.vy), k = v > 1 ? Math.max(0, Math.min(1, TOP / v) * Math.exp(-(netted ? 5 : DRAG) * dt) - (GRIND * dt) / v) : 0;
  b.vx *= k; b.vy *= k;
  const steps = Math.max(1, Math.ceil((v * k * b.slow * dt) / 9));
  let scored: Team | -1 = -1;
  for (let i = 0; i < steps; i++) {
    b.x += (b.vx * b.slow * dt) / steps; b.y += (b.vy * b.slow * dt) / steps;
    const s = contain(b, shoot, netted, bump);
    if (s >= 0) scored = s;
  }
  return scored;
}

/** Off the boards, the posts and the back of the net. */
export function contain(b: Ball, shoot: Shoot | null, netted: boolean, bump?: (what: Bump, speed: number) => void): Team | -1 {
  const { l, r, t, b: bot, cy } = PITCH, R = BALL_R;
  const back = (nx: number, ny: number, e: number, what: Bump): void => {
    const vn = b.vx * nx + b.vy * ny;
    if (vn >= 0) return;
    b.vx -= (1 + e) * vn * nx; b.vy -= (1 + e) * vn * ny; b.spin *= 0.4;
    if (vn < -60) bump?.(what, -vn);
  };
  const side = b.x < PITCH.cx ? -1 : 1, line = side < 0 ? l : r, past = (b.x - line) * side;
  if (Math.abs(b.y - cy) < GOAL.half && past > -R) {
    for (const p of [-1, 1]) {
      const dx = b.x - line, dy = b.y - (cy + p * GOAL.half), d = Math.hypot(dx, dy), reach = R + GOAL.post;
      if (d < reach && d > 0.01) { b.x = line + (dx / d) * reach; b.y = cy + p * GOAL.half + (dy / d) * reach; back(dx / d, dy / d, 0.6, 'post'); }
    }
    if (shoot && side > 0 && !netted) {
      const face = r - 16;
      if (b.x + R > face && past < 4 && Math.abs(b.y - shoot.ky) < shoot.kh + R * 0.55) { b.x = face - R; back(-1, 0, 0.6, 'keeper'); return -1; }
    }
    const deep = GOAL.deep - R;
    if ((b.x - line) * side > deep) { b.x = line + side * deep; back(-side, 0, 0.15, 'board'); }
    if ((b.x - line) * side > 0) { const h = GOAL.half - R; if (Math.abs(b.y - cy) > h) { const q = Math.sign(b.y - cy); b.y = cy + q * h; back(0, -q, 0.2, 'board'); } }
    return (b.x - line) * side > 7 ? (side < 0 ? 1 : 0) : -1;
  }
  if (b.x < l + R) { b.x = l + R; back(1, 0, 0.72, 'board'); } else if (b.x > r - R) { b.x = r - R; back(-1, 0, 0.72, 'board'); }
  if (b.y < t + R) { b.y = t + R; back(0, 1, 0.72, 'board'); } else if (b.y > bot - R) { b.y = bot - R; back(0, -1, 0.72, 'board'); }
  // Round corners, so it always comes out of them.
  const cx = b.x < l + CORNER ? l + CORNER : b.x > r - CORNER ? r - CORNER : 0, ccy = b.y < t + CORNER ? t + CORNER : b.y > bot - CORNER ? bot - CORNER : 0;
  if (cx && ccy) { const dx = b.x - cx, dy = b.y - ccy, d = Math.hypot(dx, dy), m = CORNER - R; if (d > m) { b.x = cx + (dx / d) * m; b.y = ccy + (dy / d) * m; back(-dx / d, -dy / d, 0.72, 'board'); } }
  return -1;
}

/** A body in the way: it stops a shot, and walking into the ball takes it along. Returns how hard they met. */
export function meet(b: Ball, m: Man): number {
  const dx = b.x - m.x, dy = b.y - m.y, d = Math.hypot(dx, dy), reach = BALL_R + BODY_R;
  if (d >= reach) return 0;
  const nx = d > 0.5 ? dx / d : 1, ny = d > 0.5 ? dy / d : 0, vn = (b.vx - m.vx) * nx + (b.vy - m.vy) * ny;
  b.x = m.x + nx * reach; b.y = m.y + ny * reach;
  if (vn >= 0 || b.held > 0) return 0;
  const e = vn < -320 ? 0.3 : 0.1;
  b.vx -= (1 + e) * vn * nx; b.vy -= (1 + e) * vn * ny;
  return -vn;
}

/** Where along the goal line a side's shot would cross, if it gets there at all. */
export function onTarget(b: Ball, t: Team, room = GOAL.half - 6): number | null {
  const gx = goalX(t), dir = wayOf(t);
  if (b.vx * dir < 60) return null;
  const far = Math.abs(gx - b.x), y = b.y + (b.vy / b.vx) * (gx - b.x), v = Math.hypot(b.vx, b.vy);
  return Math.abs(y - PITCH.cy) < room && (v / DRAG) * b.slow > Math.hypot(far, y - b.y) * 1.05 ? y : null;
}

export class BallSim {
  readonly w: World = freshWorld();
  /** Bots' own tricks on the ball. */
  botSlow = { k: 1, for: 0 };
  private hold = { on: 0, rest: 0 };
  private touches: { seat: number; at: number }[] = [];
  private shot: { seat: number; until: number } | null = null;
  private shotAt: number[] = [];
  private clock = 0;
  private spentAt = 0;
  private wait = 0;
  private lastX: number = PITCH.cx;

  constructor(private api: { men: Man[]; emit(a: BallEvent, v: number[]): void }) {}

  /** Taking over from a host who has gone: what they knew and never said starts again. */
  adopt(): void { this.touches = []; this.shot = null; this.lastX = this.w.ball.x; this.spentAt = 0; }

  /** Whether hits move the ball just now, and whose. */
  takes(seat: number): boolean { const { w } = this; return w.stage === 'play' || (w.stage === 'shoot' && w.shoot?.st === 'aim' && w.shoot.who[w.shoot.turn] === seat); }

  /** `dx, dy`: speed added. `mx, my`: carried this far. */
  kick(seat: number, dx: number, dy: number, mx = 0, my = 0): void {
    if (!this.takes(seat)) return;
    const { ball: b } = this.w, hard = Math.hypot(dx, dy);
    if (b.held > 0) { b.bx += dx * BANK; b.by += dy * BANK; const v = Math.hypot(b.bx, b.by); if (v > TOP * 0.8) { b.bx *= (TOP * 0.8) / v; b.by *= (TOP * 0.8) / v; } } else { b.vx += dx; b.vy += dy; }
    if (mx || my) { b.x += mx; b.y += my; contain(b, null, false); }
    if (hard > 40) this.touch(seat, hard); else if (hard > 4) this.mark(seat);
  }

  /** Held still, by whoever: it can only be kept so for so long. */
  stop(ms: number): void { const b = this.w.ball; if (this.hold.rest <= 0 && ms > b.held) { if (b.held <= 0) { b.bx = b.vx * 0.35; b.by = b.vy * 0.35; } b.held = Math.min(HOLD_MAX, ms); } }

  private mark(seat: number): void {
    const last = this.touches[this.touches.length - 1];
    if (last?.seat === seat) { last.at = this.clock; return; }
    this.touches.push({ seat, at: this.clock });
    if (this.touches.length > 8) this.touches.shift();
  }

  private touch(seat: number, hard: number): void {
    const { w } = this, t = w.tally[seat], team = teamOf(seat), last = this.touches[this.touches.length - 1];
    if (last?.seat !== seat || this.clock - last.at > 600) t.t++;
    this.mark(seat);
    if (hard > 140) this.api.emit('touch', [w.ball.x, w.ball.y, hard]);
    if (this.shot && teamOf(this.shot.seat) !== team && onTarget(w.ball, team ? 0 : 1) === null) { if (Math.abs(w.ball.x - goalX(team ? 0 : 1)) < 230) { t.v++; this.api.emit('save', [seat]); } this.shot = null; }
    if (w.stage === 'play' && Math.abs(w.ball.x - goalX(team)) < 560 && Math.hypot(w.ball.vx, w.ball.vy) > SHOT && onTarget(w.ball, team) !== null && this.shot?.seat !== seat) { if (this.clock > (this.shotAt[seat] ?? 0)) { t.s++; this.shotAt[seat] = this.clock + 1500; } this.shot = { seat, until: this.clock + 1600 }; }
  }

  update(dtMs: number): void {
    const { w } = this, dt = dtMs / 1000, b = w.ball;
    this.clock += dtMs; w.at += dtMs;
    this.botSlow.for -= dtMs;
    b.slow = Math.max(0.35, this.api.men.reduce((n, m) => n * (m.slot.bot ? 1 : m.slow), this.botSlow.for > 0 ? this.botSlow.k : 1));
    this.hold.rest -= dtMs;
    if (this.takesAny()) for (const m of this.api.men) if (!m.slot.bot && m.held > 0 && this.takes(m.i)) this.stop(m.held);
    if (b.held > 0) { this.hold.on += dtMs; if (this.hold.on > HOLD_MAX) { b.held = Math.min(b.held, 1); this.hold.on = 0; this.hold.rest = HOLD_REST; } } else this.hold.on = Math.max(0, this.hold.on - dtMs);

    switch (w.stage) {
      case 'kickoff': if (w.at >= KICKOFF_MS) { w.stage = 'play'; w.at = 0; } return;
      case 'play': this.play(dt, dtMs); return;
      case 'goal': roll(b, dt, null, true); if (w.at >= GOAL_MS) { if (Math.max(...w.score) >= GOALS_TO_WIN) this.over(w.score[0] > w.score[1] ? 0 : 1); else this.kickoff(); } return;
      case 'shoot': this.shootout(dt, dtMs); return;
      default: roll(b, dt, null, true);
    }
  }

  private takesAny(): boolean { const { w } = this; return w.stage === 'play' || w.shoot?.st === 'aim'; }

  kickoff(): void {
    const { w } = this;
    w.stage = 'kickoff'; w.at = 0; w.ball = freshBall(); this.adopt(); this.botSlow.for = 0; this.hold = { on: 0, rest: 0 };
    this.api.emit('kickoff', []);
  }

  private play(dt: number, ms: number): void {
    const { w } = this, b = w.ball;
    const scorer = roll(b, dt, null, false, (what, v) => { if (v > 130) this.api.emit('post', [b.x, b.y, v, what === 'post' ? 1 : 0]); });
    for (const m of this.api.men) { const hit = meet(b, m); if (hit > 0) { contain(b, null, false); this.touch(m.i, hit * 0.8); } }
    const last = this.touches[this.touches.length - 1];
    if (last) { const gain = (b.x - this.lastX) * wayOf(teamOf(last.seat)); if (gain > 0) w.tally[last.seat].p += gain; }
    this.lastX = b.x;
    if (this.shot && this.clock > this.shot.until) this.shot = null;
    if (scorer >= 0) { this.goal(scorer as Team); return; }
    w.left = Math.max(0, w.left - ms);
    if (w.left > 0) return;
    if (w.score[0] !== w.score[1]) this.over(w.score[0] > w.score[1] ? 0 : 1); else this.startShootout();
  }

  private goal(team: Team): void {
    const { w } = this;
    w.score[team]++; w.stage = 'goal'; w.at = 0;
    // Whoever on that side touched it last, unless the other side has had it to themselves since.
    const mine = this.touches.filter((t) => teamOf(t.seat) === team && this.clock - t.at < 9000), last = this.touches[this.touches.length - 1], by = mine[mine.length - 1];
    const own = !by || (last && teamOf(last.seat) !== team && last.at - by.at > 3500), help = own ? undefined : [...mine].reverse().find((t) => t.seat !== by.seat && by.at - t.at < 4500);
    if (!own) { w.tally[by.seat].g++; if (this.shot?.seat !== by.seat) w.tally[by.seat].s++; }
    if (help) w.tally[help.seat].a++;
    this.shot = null;
    this.api.emit('goal', [team, own ? -1 : by.seat, help?.seat ?? -1, own ? last?.seat ?? -1 : -1]);
  }

  // ── A shootout ───────────────────────────────────────────────────────

  startShootout(): void {
    const { w } = this;
    const pick = (t: Team): number => {
      const side = this.api.men.filter((m) => m.team === t).sort((a, b) => +a.slot.bot - +b.slot.bot || worthOf(w.tally[b.i]) - worthOf(w.tally[a.i]));
      return side[0]?.i ?? t * 3;
    };
    w.stage = 'shoot'; w.at = 0;
    w.shoot = { who: [pick(0), pick(1)], turn: 0, round: 1, goals: [0, 0], st: 'set', at: 0, ky: PITCH.cy, kh: 36 };
    this.api.emit('shoot', [...w.shoot.who]);
    this.turn(0);
  }

  private turn(t: Team): void {
    const s = this.w.shoot!;
    s.turn = t; s.st = 'set'; s.at = 0; s.kh = Math.min(56, 32 + s.round * 5); this.w.left = TURN_MS; this.spentAt = 0;
    this.w.ball = freshBall(SPOT.x, SPOT.y);
    this.api.emit('turn', [t, s.round]);
  }

  /** The one shooting has nothing left to shoot with. */
  spent(seat: number): void { const s = this.w.shoot; if (s && s.who[s.turn] === seat && !this.spentAt && s.st !== 'set') this.spentAt = this.clock; }

  private shootout(dt: number, ms: number): void {
    const { w } = this, s = w.shoot!, b = w.ball;
    s.at += ms;
    s.ky = PITCH.cy + Math.sin((this.clock / 1000) * (1.35 + s.round * 0.3)) * (GOAL.half - s.kh);
    if (s.st === 'set') { if (s.at >= SETUP_MS) { s.st = 'aim'; s.at = 0; } return; }
    if (s.st === 'show') { roll(b, dt, s, true); this.wait -= ms; if (this.wait > 0) return; if (this.done()) this.nextTurn(); else { w.ball = freshBall(SPOT.x, SPOT.y); s.st = 'aim'; s.at = 0; } return; }
    w.left = Math.max(0, w.left - ms);
    const scorer = roll(b, dt, s, false, (_w, v) => { if (v > 130) this.api.emit('post', [b.x, b.y, v, _w === 'board' ? 0 : 1]); });
    // Only the goal with the board in it counts; the other one gives the ball back.
    if (scorer === 1) { w.ball = freshBall(SPOT.x, SPOT.y); return; }
    if (scorer === 0) {
      s.goals[s.turn]++; w.tally[s.who[s.turn]].o++;
      this.api.emit('net', [s.turn, s.who[s.turn]]);
      s.st = 'show'; s.at = 0; this.wait = SHOW_MS * 0.6;
    } else if (this.done()) { this.api.emit('spent', [s.turn]); s.st = 'show'; s.at = 0; this.wait = SHOW_MS * 0.5; }
  }

  private done(): boolean {
    const { w } = this, b = w.ball, slow = Math.hypot(b.vx, b.vy) * b.slow < 45 && b.held <= 0;
    return w.left <= 0 || (this.spentAt > 0 && (w.shoot!.st === 'show' || (slow && this.clock - this.spentAt > 900) || this.clock - this.spentAt > 4500));
  }

  private nextTurn(): void {
    const s = this.w.shoot!;
    if (s.turn === 0) { this.turn(1); return; }
    if (s.goals[0] !== s.goals[1]) { this.over(s.goals[0] > s.goals[1] ? 0 : 1); return; }
    s.round++; s.goals = [0, 0];
    this.turn(0);
  }

  private over(winner: Team): void {
    const { w } = this;
    w.stage = 'over'; w.at = 0; w.winner = winner;
    w.mvp = Array.from({ length: SEATS }, (_, i) => i).filter((i) => teamOf(i) === winner).sort((a, b) => worthOf(w.tally[b]) - worthOf(w.tally[a]) || a - b)[0];
    this.api.emit('over', [winner, w.mvp]);
  }
}
