import { cleanText } from '../hub/ChatFilter';
import { findElementDef } from '../data/ElementRoster';

/**
 * Football's shared vocabulary: the pitch, the state of a match, what goes over the Hub's line, and the checks everything
 * from another machine passes before it is used.
 */

/** Seats 0–2 are blue, who start on the left and attack to the right; 3–5 are red. */
export type Team = 0 | 1;
export const TEAM_NAME = ['BLUE', 'RED'] as const;
export const TEAM_COLOR = [0x4a9bff, 0xff5a4e] as const;
export const SEATS = 6;
export const teamOf = (seat: number): Team => (seat < 3 ? 0 : 1);

/** The grass inside the lines, in the big arena's own 1200×800. */
export const PITCH = { l: 100, r: 1100, t: 168, b: 700, cx: 600, cy: 434 };
/** Half the goal's mouth, how deep its net is, and how thick a post. */
export const GOAL = { half: 96, deep: 56, post: 8 };
export const BALL_R = 21, BODY_R = 22;
export const MATCH_MS = 5 * 60_000, GOALS_TO_WIN = 3;
export const KICKOFF_MS = 2600, GOAL_MS = 2600;
/** A shootout: where the ball and the shooter stand, and how long a turn lasts. */
export const SPOT = { x: 730, y: PITCH.cy, from: 600 }, TURN_MS = 20_000, SETUP_MS = 2400, SHOW_MS = 2000;

export interface BallSlot { who: string; bot: boolean; name: string; el: string; skin: string | null; mastered: boolean }
export interface BallHub { mode: 'ball'; id: string; slots: BallSlot[] }

/** Goals, assists, shots on goal, saves, ground gained (px), touches, shootout goals. */
export interface Tally { g: number; a: number; s: number; v: number; p: number; t: number; o: number }
export const freshTally = (): Tally => ({ g: 0, a: 0, s: 0, v: 0, p: 0, t: 0, o: 0 });
/** What a player's match was worth. The best of the winning team is its MVP. */
export const worthOf = (t: Tally): number => t.g * 25 + t.a * 12 + t.s + t.v * 2 + t.o * 6 + t.p / 600;

export interface Ball {
  x: number; y: number; vx: number; vy: number;
  /** Turns its path, radians a second; dies away. */
  spin: number;
  /** Everybody's slows on it, multiplied, and how much longer it is held still. */
  slow: number; held: number;
  /** Struck while held: this much waits to be let go. */
  bx: number; by: number;
}

export interface Shoot {
  /** Which seat each side sent, whose turn it is, the round, and goals this round. */
  who: [number, number]; turn: Team; round: number; goals: [number, number];
  /** set: walking up. aim: theirs to shoot. show: a goal, or the turn is over. */
  st: 'set' | 'aim' | 'show'; at: number;
  /** The board in the goal: where its middle is, and half its height. */
  ky: number; kh: number;
}

export type Stage = 'kickoff' | 'play' | 'goal' | 'shoot' | 'over';
export interface World {
  stage: Stage; at: number; left: number; score: [number, number]; ball: Ball; shoot: Shoot | null; tally: Tally[]; winner: Team | -1; mvp: number;
}
const STAGES: Stage[] = ['kickoff', 'play', 'goal', 'shoot', 'over'];
const SHOOT: Shoot['st'][] = ['set', 'aim', 'show'];

export const freshBall = (x: number = PITCH.cx, y: number = PITCH.cy): Ball => ({ x, y, vx: 0, vy: 0, spin: 0, slow: 1, held: 0, bx: 0, by: 0 });
export const freshWorld = (): World => ({
  stage: 'kickoff', at: 0, left: MATCH_MS, score: [0, 0], ball: freshBall(), shoot: null, tally: Array.from({ length: SEATS }, freshTally), winner: -1, mvp: -1,
});

// ── The line ───────────────────────────────────────────────────────────

/** What a kick looks like to everybody else. */
export const KICK = { shot: 0, big: 1, slow: 2, stun: 3, pull: 4, curve: 5 } as const;
/** goal [team, scorer|-1, assist|-1, own], post [x, y], touch [x, y, hard], save [seat], kickoff [], shoot [seat, seat], turn [team, round], net [team], spent [team], over [winner, mvp] */
export type BallEvent = 'goal' | 'post' | 'touch' | 'save' | 'kickoff' | 'shoot' | 'turn' | 'net' | 'spent' | 'over';
const EVENTS: BallEvent[] = ['goal', 'post', 'touch', 'save', 'kickoff', 'shoot', 'turn', 'net', 'spent', 'over'];

/** One place at the table while people gather: a person, or a regular keeping it warm. */
export interface Seat extends BallSlot { ready: boolean; /** A bot's element somebody asked for. */ asked: boolean }
export interface LobbyState { id: string; owner: string; seats: Seat[]; /** ms until it starts by itself. */ left: number }
export type LobbyAsk = 'join' | 'leave' | 'side' | 'pick' | 'ready' | 'me';
const ASKS: LobbyAsk[] = ['join', 'leave', 'side', 'pick', 'ready', 'me'];

export type BallMsg =
  /** The host's match. */
  | { k: 'fb-s'; id: string; w: number[]; b: number[] }
  /** Where I am: x, y, face, moving, my slow on the ball, my hold on it (ms). */
  | { k: 'fb-m'; id: string; m: number[] }
  /** What I did to the ball: speed added, ground moved, how hard. */
  | { k: 'fb-h'; id: string; h: number[] }
  /** My turn is over: everything is spent. */
  | { k: 'fb-d'; id: string }
  | { k: 'fb-e'; id: string; a: BallEvent; v: number[] }
  | { k: 'fb-a'; id: string; s: number; a: number; x: number; y: number }
  | { k: 'fb-l'; l: LobbyState | null }
  | { k: 'fb-j'; id: string; a: LobbyAsk; seat: number; el: string; n: string; skin: string | null; mastered: boolean }
  | { k: 'fb-go'; id: string; slots: BallSlot[] };

const num = (v: unknown, lo: number, hi: number, or = 0): number => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : or);
const nums = (v: unknown, n: number): number[] => (Array.isArray(v) ? v.slice(0, n).map((x) => num(x, -1e6, 1e6)) : []);
const str = (v: unknown, n: number): string => (typeof v === 'string' ? v.slice(0, n) : '');

export const isBallMsg = (m: { k: string }): m is BallMsg => m.k.startsWith('fb-');

export function cleanSlot(v: unknown): BallSlot {
  const s = (v ?? {}) as Partial<BallSlot>;
  return {
    who: str(s.who, 16), bot: !!s.bot, name: cleanText(str(s.name, 14)) || 'Somebody', el: typeof s.el === 'string' && findElementDef(s.el) ? s.el : 'fire', skin: typeof s.skin === 'string' ? s.skin.slice(0, 40) : null, mastered: !!s.mastered,
  };
}

function cleanLobby(v: unknown): LobbyState | null {
  const l = v as Partial<LobbyState> | null;
  if (!l || !Array.isArray(l.seats) || l.seats.length !== SEATS) return null;
  return { id: str(l.id, 40), owner: str(l.owner, 16), left: num(l.left, 0, 120_000), seats: l.seats.map((s) => ({ ...cleanSlot(s), ready: !!s?.ready, asked: !!s?.asked })) };
}

/** A message with everything in it checked, or null. */
export function cleanBall(raw: BallMsg): BallMsg | null {
  const m = raw as unknown as Record<string, unknown>, id = str(m.id, 40);
  switch (raw.k) {
    case 'fb-s': return { k: 'fb-s', id, w: nums(m.w, 90), b: nums(m.b, SEATS * 7) };
    case 'fb-m': { const v = nums(m.m, 6); return v.length === 6 ? { k: 'fb-m', id, m: v } : null; }
    case 'fb-h': { const v = nums(m.h, 5); return v.length === 5 ? { k: 'fb-h', id, h: v } : null; }
    case 'fb-d': return { k: 'fb-d', id };
    case 'fb-e': return EVENTS.includes(raw.a) ? { k: 'fb-e', id, a: raw.a, v: nums(m.v, 6) } : null;
    case 'fb-a': return { k: 'fb-a', id, s: Math.round(num(m.s, 0, SEATS - 1)), a: Math.round(num(m.a, 0, 5)), x: num(m.x, -200, 1400), y: num(m.y, -200, 1000) };
    case 'fb-l': return { k: 'fb-l', l: cleanLobby(m.l) };
    case 'fb-j': {
      if (!ASKS.includes(raw.a) || typeof m.el !== 'string' || !findElementDef(m.el)) return null;
      const s = cleanSlot({ who: '', name: m.n, el: m.el, skin: m.skin, mastered: m.mastered });
      return { k: 'fb-j', id, a: raw.a, seat: Math.round(num(m.seat, 0, SEATS - 1)), el: s.el, n: s.name, skin: s.skin, mastered: s.mastered };
    }
    case 'fb-go': return Array.isArray(raw.slots) && raw.slots.length === SEATS ? { k: 'fb-go', id, slots: raw.slots.map(cleanSlot) } : null;
    default: return null;
  }
}

const r1 = (n: number): number => Math.round(n * 10) / 10;

export function packWorld(w: World): number[] {
  const { ball: b, shoot: s } = w;
  return [
    STAGES.indexOf(w.stage), Math.round(w.at), Math.round(w.left), w.score[0], w.score[1], w.winner, w.mvp,
    r1(b.x), r1(b.y), r1(b.vx), r1(b.vy), Math.round(b.spin * 100) / 100, Math.round(b.slow * 100) / 100, Math.round(b.held), r1(b.bx), r1(b.by),
    ...(s ? [1, s.who[0], s.who[1], s.turn, s.round, s.goals[0], s.goals[1], SHOOT.indexOf(s.st), Math.round(s.at), r1(s.ky), r1(s.kh)] : [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]),
    ...w.tally.flatMap((t) => [t.g, t.a, t.s, t.v, Math.round(t.p), t.t, t.o]),
  ];
}

/** The host's word on everything but the ball, whose new place and speed are handed back for the caller to ease into. */
export function unpackWorld(w: World, v: number[]): Ball | null {
  if (v.length < 27 + SEATS * 7) return null;
  const seat = (n: number): number => Math.max(-1, Math.min(SEATS - 1, Math.round(n)));
  w.stage = STAGES[v[0]] ?? w.stage; w.at = v[1]; w.left = v[2]; w.score = [v[3], v[4]]; w.winner = (v[5] === 0 || v[5] === 1 ? v[5] : -1); w.mvp = seat(v[6]);
  w.shoot = v[16] ? { who: [Math.max(0, seat(v[17])), Math.max(0, seat(v[18]))], turn: v[19] ? 1 : 0, round: v[20], goals: [v[21], v[22]], st: SHOOT[v[23]] ?? 'set', at: v[24], ky: v[25], kh: v[26] } : null;
  w.tally = Array.from({ length: SEATS }, (_, i) => { const q = v.slice(27 + i * 7, 34 + i * 7); return { g: q[0], a: q[1], s: q[2], v: q[3], p: q[4], t: q[5], o: q[6] }; });
  return { x: v[7], y: v[8], vx: v[9], vy: v[10], spin: v[11], slow: Math.max(0.1, v[12]), held: v[13], bx: v[14], by: v[15] };
}
