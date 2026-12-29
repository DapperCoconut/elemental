import { FIELD, Pt } from '../hub/HubMap';
import { PITCH } from './BallTypes';

/** The pitch in the Hub: where the arena's places fall on it, and what Rook and Fenn do there all day. By the clock, so everybody sees the same. */

export const FIELD_K = FIELD.w / (PITCH.r - PITCH.l);
/** A place in a match, on the grass here. */
export const fieldPoint = (x: number, y: number): Pt => ({ x: FIELD.x + (x - PITCH.cx) * FIELD_K, y: FIELD.y + (y - PITCH.cy) * FIELD_K });

const BEAT = 1500, BEATS = 8, IDS = ['bot-rook', 'bot-fenn'];
const jog = (who: number, t: number): Pt => { const s = t / 1000, o = who * 2.1; return { x: PITCH.cx + (who ? 170 : -150) + Math.sin(s * 0.31 + o) * 120 + Math.sin(s * 0.83 + o) * 26, y: PITCH.cy + (who ? -60 : 70) + Math.sin(s * 0.43 + o * 2) * 110 }; };
const out = (k: number): number => 1 - (1 - k) * (1 - k);

/** Where the two of them are, in the arena's coordinates, and where the ball is. `kick`: how lately it was struck, 0–1. */
export function kickabout(now: number): { men: (Pt & { f: number })[]; ball: Pt; kick: number } {
  const round = Math.floor(now / BEAT), k = (now - round * BEAT) / BEAT, beat = round % BEATS, at = (n: number, who: number): Pt => jog(who, n * BEAT), t = (now % 86_400_000);
  const day = Math.floor((now - t) / BEAT), n = round - day;
  const men = [0, 1].map((i) => jog(i, t)), from = (b: number): number => b % 2;
  // Six passes, a shot at the far goal, and the ball thrown back out.
  let a: Pt, b: Pt;
  const goal = { x: PITCH.r + 24, y: PITCH.cy + Math.sin(round * 1.7) * 62 };
  if (beat < 6) { a = at(n, from(beat)); b = at(n + 1, from(beat + 1)); } else if (beat === 6) { a = at(n, 0); b = goal; } else { a = { x: PITCH.r + 24, y: PITCH.cy + Math.sin((round - 1) * 1.7) * 62 }; b = at(n + 1, 0); }
  const q = beat === 6 ? Math.min(1, out(Math.min(1, k * 1.7))) : out(k), ball = { x: a.x + (b.x - a.x) * q, y: a.y + (b.y - a.y) * q };
  return { ball, kick: Math.max(0, 1 - k * 5), men: men.map((m) => ({ ...m, f: Math.atan2(ball.y - m.y, ball.x - m.x) })) };
}

/** Which of them this is, or -1. */
export const kicker = (id: string): number => IDS.indexOf(id);
export function kickerPos(id: string, now: number): Pt & { f: number } { const m = kickabout(now).men[Math.max(0, kicker(id))]; return { ...fieldPoint(m.x, m.y), f: m.f }; }
/** Out of the way on the touchline, while somebody has a match on. */
export const sideline = (id: string): Pt => ({ x: FIELD.x + (kicker(id) ? 60 : -60), y: FIELD.y - FIELD.h / 2 - 12 });
