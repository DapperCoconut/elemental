import Phaser from 'phaser';
import { findElementDef } from '../data/ElementRoster';
import { drawCritterEyes, drawCritterGlint, drawCritterOrb } from '../elements/kits/ElementVisuals';
import { FIELD } from '../hub/HubMap';
import { Hub } from '../hub/HubNet';
import type { MatchView } from '../hub/HubTypes';
import { FONT_DISPLAY, mix } from '../ui';
import { drawFootball, drawGoal, drawLines, hash, Roll } from './BallArt';
import { Football } from './BallLobby';
import { clockText } from './BallStage';
import { BALL_R, GOAL, TEAM_COLOR, teamOf } from './BallTypes';
import { FIELD_K, fieldPoint, kickabout } from './Kickabout';

/** The football pitch as it stands in the Hub: grass, stand and goals, and whatever is being played on it. */

type G = Phaser.GameObjects.Graphics;
const INK = 0x141a16, GREEN = 0x4a9a44, { x: X, y: Y, w: W, h: H } = FIELD, L = X - W / 2, T = Y - H / 2;
const LIGHTS = [[L - 30, T - 34], [L + W + 30, T - 34], [L - 30, T + H + 64], [L + W + 30, T + H + 64]] as const;

/** Baked into the ground. */
export function drawPitchGround(g: G): void {
  g.fillStyle(0x000000, 0.16); g.fillRoundedRect(L - 40, T - 26, W + 80, H + 58, 60);
  g.fillStyle(0x6f6a5c, 1); g.fillRoundedRect(L - 34, T - 28, W + 68, H + 56, 58); g.fillStyle(0x857f6e, 1); g.fillRoundedRect(L - 34, T - 28, W + 68, H + 51, 58);
  for (let i = 0; i < 260; i++) { g.fillStyle(hash(i) > 0.5 ? 0x968f7c : 0x6b6557, 0.7); g.fillEllipse(L - 30 + hash(i + 9) * (W + 60), i % 2 ? T - 24 + hash(i + 70) * 14 : T + H + 8 + hash(i + 70) * 14, 5, 2.6); }
  g.fillStyle(mix(GREEN, 0, 0.32), 1); g.fillRoundedRect(L - 14, T - 9, W + 28, H + 20, 58); g.fillStyle(GREEN, 1); g.fillRoundedRect(L - 11, T - 8, W + 22, H + 15, 56);
  const n = 10, w = W / n;
  for (let i = 0; i < n; i += 2) { g.fillStyle(0x62b556, 0.6); if (i) g.fillRect(L + i * w, T, w, H); else g.fillRoundedRect(L, T, w, H, { tl: 50, bl: 50, tr: 0, br: 0 }); }
  for (let i = 0; i < 700; i++) { const x = L + hash(i + 40) * W, y = T + 4 + hash(i + 4100) * (H - 6); g.lineStyle(1, hash(i) > 0.5 ? 0x86cf70 : 0x337a33, 0.4); g.lineBetween(x, y, x - 1, y - 4); }
  drawLines(g, L, T, W, H, FIELD_K);
  for (const s of [-1, 1]) { const d = GOAL.deep * FIELD_K, h = GOAL.half * FIELD_K, x = s < 0 ? L - d : L + W; g.fillStyle(0, 0.3); g.fillRoundedRect(x - 3, Y - h - 3, d + 6, h * 2 + 10, 6); g.fillStyle(0x3a7c3a, 1); g.fillRect(x, Y - h, d, h * 2); }
  for (const [x, y] of LIGHTS) for (let k = 5; k > 0; k--) { g.fillStyle(0xfff6d0, 0.022); g.fillEllipse(x + (X - x) * 0.28, y + (Y - y) * 0.4, k * 88, k * 48); }
}

/** The stand with its benches, the lights and the two goals. */
export function buildPitchProps(scene: Phaser.Scene, at: (y: number) => G): void {
  const base = FIELD.stand.y, l = X - FIELD.stand.w / 2, w = FIELD.stand.w, g = at(base);
  // Three steps of planks on a timber frame, a rail along the back, and steps up at both ends.
  g.fillStyle(0, 0.3); g.fillEllipse(X, base + 3, w + 60, 26);
  g.fillStyle(0x3a2a1c, 1); g.fillRect(l, base - 26, w, 26); for (let i = 0; i <= 18; i++) { const x = l + 4 + (i * (w - 8)) / 18; g.fillStyle(0x2a1d13, 1); g.fillRect(x - 3, base - 26, 6, 26); g.lineStyle(2.4, 0x4f3a27, 1); if (i < 18) g.lineBetween(x, base - 2, x + (w - 8) / 18, base - 24); }
  for (let s = 0; s < 3; s++) {
    const y = base - 34 - s * 21, c = [0x9a7248, 0x8b6640, 0x7c5b39][s];
    g.fillStyle(0x4b3624, 1); g.fillRect(l, y - 4, w, 22); g.fillStyle(mix(c, 0, 0.25), 1); g.fillRect(l - 3, y - 6, w + 6, 10); g.fillStyle(c, 1); g.fillRect(l - 3, y - 10, w + 6, 8); g.fillStyle(0xffffff, 0.16); g.fillRect(l - 3, y - 10, w + 6, 2);
    for (let i = 0; i < 12; i++) { g.fillStyle(0x4b3624, 0.8); g.fillRect(l + (i * w) / 12, y - 10, 1.6, 14); }
    // A few seats have a cushion on them, one side's colour or the other's.
    for (let i = 0; i < 14; i++) if (hash(i * 7 + s * 31) > 0.62) { const x = l + 22 + i * ((w - 44) / 13); g.fillStyle(mix(TEAM_COLOR[x < X ? 0 : 1], 0, 0.3), 1); g.fillRoundedRect(x - 11, y - 14, 22, 7, 3); g.fillStyle(TEAM_COLOR[x < X ? 0 : 1], 1); g.fillRoundedRect(x - 11, y - 15, 22, 5, 2.5); }
  }
  const back = base - 88;
  g.fillStyle(0x3a2a1c, 1); for (let i = 0; i <= 10; i++) g.fillRect(l + (i * (w - 5)) / 10, back - 24, 5, 40); g.fillStyle(0x7c5b39, 1); g.fillRect(l - 3, back - 27, w + 6, 6); g.fillStyle(0xa67c52, 1); g.fillRect(l - 3, back - 27, w + 6, 2);
  for (let i = 0; i < 22; i++) { const x = l + 8 + i * ((w - 16) / 22), c = TEAM_COLOR[x < X ? 0 : 1]; g.fillStyle(i % 2 ? 0xf4ecd8 : c, 1); g.fillTriangle(x, back - 21, x + (w - 16) / 22 - 2, back - 21, x + (w - 16) / 44, back - 7); }
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const x = X + s * (w / 2 + 9), y = base - i * 14; g.fillStyle(0x3a2a1c, 1); g.fillRect(x - 9, y - 9, 18, 9); g.fillStyle(0xa67c52, 1); g.fillRect(x - 9, y - 11, 18, 4); }
  // The scoreboard over the middle of it.
  g.fillStyle(0x3a2a1c, 1); g.fillRect(X - 74, back - 60, 7, 56); g.fillRect(X + 67, back - 60, 7, 56);
  g.fillStyle(INK, 1); g.fillRoundedRect(X - 96, back - 84, 192, 58, 8); g.fillStyle(0x27332b, 1); g.fillRoundedRect(X - 92, back - 80, 184, 50, 6); g.lineStyle(2, 0x8a6544, 1); g.strokeRoundedRect(X - 96, back - 84, 192, 58, 8);
  for (const t of [0, 1]) { g.fillStyle(mix(TEAM_COLOR[t], 0, 0.4), 1); g.fillRoundedRect(t ? X + 44 : X - 86, back - 75, 42, 40, 5); g.fillStyle(TEAM_COLOR[t], 1); g.fillRoundedRect(t ? X + 44 : X - 86, back - 75, 42, 5, 2); }
  for (const [x, y] of LIGHTS) {
    const p = at(y);
    p.fillStyle(0, 0.3); p.fillEllipse(x, y + 1, 26, 8); p.fillStyle(0x4d5560, 1); p.fillRect(x - 7, y - 8, 14, 8); p.fillStyle(0x39414b, 1); p.fillRect(x - 3, y - 128, 6, 122); p.fillStyle(0x77828f, 1); p.fillRect(x - 3, y - 128, 2, 122);
    p.fillStyle(0x2a3038, 1); p.fillRoundedRect(x - 25, y - 154, 50, 28, 4); for (let i = 0; i < 6; i++) { const cx = x - 16 + (i % 3) * 16, cy = y - 147 + Math.floor(i / 3) * 13; p.fillStyle(0xfff3b8, 0.13); p.fillCircle(cx, cy, 15); p.fillStyle(0xfffbe4, 1); p.fillCircle(cx, cy, 5); }
  }
  for (const s of [-1, 1] as const) drawGoal(at(Y + GOAL.half * FIELD_K + 4), s, 0, 0, TEAM_COLOR[s < 0 ? 0 : 1], FIELD_K, X + (s * W) / 2, Y);
  scene.add.text(X, back - 95, 'FOOTBALL', { fontFamily: FONT_DISPLAY, fontSize: '12px', color: '#ffeccc', stroke: '#0c0a18', strokeThickness: 4 }).setOrigin(0.5).setDepth(base + 1);
}

/** What is being played on it: the match somebody has on, or Rook and Fenn passing to each other. */
export class PitchView {
  private g: G;
  private roll = new Roll();
  private last = { x: 0, y: 0 };
  private men = new Map<number, { x: number; y: number; f: number }>();
  private ball = { x: 0, y: 0 };
  private shown = '';
  private text: Phaser.GameObjects.Text[];

  constructor(scene: Phaser.Scene) {
    this.g = scene.add.graphics();
    const y = FIELD.stand.y - 144, t = (x: number, size: number, color: string): Phaser.GameObjects.Text => scene.add.text(x, y, '', { fontFamily: FONT_DISPLAY, fontSize: `${size}px`, color, align: 'center' }).setOrigin(0.5).setDepth(FIELD.stand.y + 1);
    this.text = [t(X - 65, 24, '#ffffff'), t(X, 13, '#ffe9a6'), t(X + 65, 24, '#ffffff')];
  }

  /** The match on show, if there is one: when there are several, everybody watches the same. */
  get match(): MatchView | null { let best: MatchView | null = null; for (const o of Hub.others.values()) if (o.pos.z === 'ball' && o.pos.b && (!best || o.pos.b.id < best.id)) best = o.pos.b; return best; }

  update(time: number, delta: number, near: boolean): void {
    const m = this.match, { g } = this, l = Football.state;
    const say = m ? [String(m.s[0]), clockText(m.t * 1000), String(m.s[1])] : l ? ['', `${Football.people} OF 6\n${Math.ceil(l.left / 1000)}s`, ''] : ['', 'NO MATCH', ''];
    say.forEach((s, i) => { if (this.text[i].text !== s) this.text[i].setText(s); });
    g.clear();
    if (!near) return;
    const k = Math.min(1, delta / 110), fresh = this.shown !== (m?.id ?? '');
    this.shown = m?.id ?? '';
    if (fresh) this.men.clear();
    if (m) {
      const to = fieldPoint(m.x, m.y);
      if (fresh) this.ball = to; else { this.ball.x += (to.x - this.ball.x) * k; this.ball.y += (to.y - this.ball.y) * k; }
      const order = m.e.map((_, i) => i).sort((a, b) => m.p[a * 2 + 1] - m.p[b * 2 + 1]);
      for (const i of order) {
        const p = fieldPoint(m.p[i * 2], m.p[i * 2 + 1]), was = this.men.get(i) ?? { ...p, f: 0 };
        was.x += (p.x - was.x) * k; was.y += (p.y - was.y) * k; was.f = Math.atan2(this.ball.y - was.y, this.ball.x - was.x);
        this.men.set(i, was);
        this.little(was.x, was.y, was.f, findElementDef(m.e[i])?.color ?? 0xffffff, TEAM_COLOR[teamOf(i)], time + i * 170, Math.hypot(p.x - was.x, p.y - was.y) > 1.5);
      }
    } else { const b = kickabout(Hub.now).ball; this.ball = fieldPoint(b.x, b.y); }
    const { x, y } = this.ball, r = BALL_R * FIELD_K * 0.8;
    if (Math.hypot(x - this.last.x, y - this.last.y) < 60) this.roll.turn(x - this.last.x, y - this.last.y, r);
    this.last = { x, y };
    g.fillStyle(0, 0.32); g.fillEllipse(x + 2, y + r * 0.75, r * 2.1, r);
    drawFootball(g, x, y, r, this.roll);
    g.setDepth(m ? Y : y);
  }

  /** Somebody in a match, seen from here: their element's orb in their side's bib. */
  private little(x: number, y: number, f: number, c: number, bib: number, t: number, moving: boolean): void {
    const { g } = this, r = 13, up = moving ? Math.abs(Math.sin(t / 90)) * 3 : 0;
    g.fillStyle(0, 0.3); g.fillEllipse(x, y + r * 0.9, r * 2, r * 0.7);
    for (const s of [-1, 1]) { g.fillStyle(mix(c, 0, 0.5), 1); g.fillCircle(x + s * 5.5, y + r * 0.75 - (moving ? Math.max(0, Math.sin(t / 90 + (s > 0 ? Math.PI : 0))) * 4 : 0), 4); }
    drawCritterOrb(g, x, y - up - 2, r, c, 1);
    g.fillStyle(mix(bib, 0, 0.3), 1); g.fillRoundedRect(x - r * 0.84, y - up + 2.5, r * 1.68, 7, 3); g.fillStyle(bib, 1); g.fillRoundedRect(x - r * 0.84, y - up + 2, r * 1.68, 5, 2.5);
    drawCritterEyes(g, x, y - up - 4, r, f, 1); drawCritterGlint(g, x, y - up - 2, r, 1);
  }
}
