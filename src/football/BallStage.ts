import Phaser from 'phaser';
import { findElementDef } from '../data/ElementRoster';
import { FONT_DISPLAY, FONT_UI, mix } from '../ui';
import { drawFootball, drawGoal, drawHeld, drawKeeper, drawKick, KICK_MS, paintGround, Roll } from './BallArt';
import type { Man } from './BallSim';
import { BALL_R, KICKOFF_MS, SETUP_MS, Tally, Team, TEAM_COLOR, TEAM_NAME, teamOf, TURN_MS, World, worthOf } from './BallTypes';

/** A match as it is seen: the layers, the scoreboard, and the table at the end. */

interface Chip { x: number; y: number; vx: number; vy: number; life: number; c: number; s: number; paper: boolean }
interface Act { a: number; m: Man; x: number; y: number; t: number; seed: number; c: number }
const hex = (c: number): string => `#${c.toString(16).padStart(6, '0')}`;
export const clockText = (ms: number): string => { const s = Math.ceil(Math.max(0, ms) / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

export class BallStage {
  private under: Phaser.GameObjects.Graphics;
  private g: Phaser.GameObjects.Graphics;
  private over: Phaser.GameObjects.Graphics;
  private hud: Phaser.GameObjects.Graphics;
  private note: Phaser.GameObjects.Text;
  private tips: Phaser.GameObjects.Text;
  private clock: Phaser.GameObjects.Text;
  private scores: Phaser.GameObjects.Text[];
  private keys: Phaser.GameObjects.Text;
  private plates: Phaser.GameObjects.Text[] = [];
  private chips: Chip[] = [];
  private acts: Act[] = [];
  private ball = new Roll();
  private last = { x: 0, y: 0 };
  private trail: { x: number; y: number; v: number }[] = [];
  private nets = [{ k: 0, y: 0 }, { k: 0, y: 0 }];
  private tipFor = 0;
  private count = 9;

  constructor(private scene: Phaser.Scene) {
    const W = scene.scale.width, H = scene.scale.height, layer = (d: number): Phaser.GameObjects.Graphics => scene.add.graphics().setDepth(d);
    paintGround(scene, W, H);
    this.under = layer(1); this.g = layer(5.2); this.over = layer(12); this.hud = layer(21);
    const text = (x: number, y: number, size: number, color = '#ffffff', font = FONT_DISPLAY): Phaser.GameObjects.Text => scene.add.text(x, y, '', { fontFamily: font, fontSize: `${size}px`, color, stroke: '#07100c', strokeThickness: 5, align: 'center' }).setOrigin(0.5).setDepth(23);
    this.note = text(W / 2, 330, 54).setAlpha(0);
    this.tips = text(W / 2, 664, 18, '#f2fff0', FONT_UI).setAlpha(0);
    this.clock = text(W / 2, 74, 25, '#ffe9a6');
    this.scores = [text(W / 2 - 86, 73, 36), text(W / 2 + 86, 73, 36)];
    this.keys = text(W / 2, 108, 14, '#ffffff', FONT_UI);
  }

  say(s: string, color: string, ms: number, wait = 0): void {
    const go = (): void => { this.scene.tweens.killTweensOf(this.note); this.note.setText(s).setColor(color).setAlpha(1).setScale(1.3); this.scene.tweens.add({ targets: this.note, scale: 1, duration: 240, ease: 'Back.easeOut' }); this.scene.tweens.add({ targets: this.note, alpha: 0, delay: ms, duration: 380 }); };
    if (wait) this.scene.time.delayedCall(wait, go); else go();
  }
  tip(s: string, ms: number): void { this.tips.setText(s).setAlpha(1); this.tipFor = ms; }
  burst(x: number, y: number, c: number, n: number, v: number, paper = false): void { for (let k = 0; k < n && this.chips.length < 320; k++) { const a = Math.random() * 6.283, q = v * (0.25 + Math.random()); this.chips.push({ x, y, vx: Math.cos(a) * q, vy: Math.sin(a) * q - (paper ? 160 : 40), life: (paper ? 1.2 : 0.3) + Math.random() * 0.7, c: mix(c, 0xffffff, Math.random() * 0.5), s: 2 + Math.random() * (paper ? 5 : 3), paper }); } }
  /** Paper from the stand, in the colours of whoever scored. */
  cheer(team: Team, x: number, y: number): void { this.burst(x, y, TEAM_COLOR[team], 90, 420, true); for (let i = 0; i < 6; i++) this.burst(120 + i * 190, 120, i % 2 ? 0xffffff : TEAM_COLOR[team], 16, 200, true); }
  net(side: 0 | 1, y: number): void { this.nets[side] = { k: 1, y }; }
  act(m: Man, a: number, x: number, y: number): void { if (this.acts.length < 40) this.acts.push({ a, m, x, y, t: 0, seed: Math.random(), c: findElementDef(m.slot.el)?.color ?? 0xffffff }); }

  draw(q: { time: number; delta: number; w: World; men: Man[]; me: Man | undefined; myTurn: boolean; spent: string[] }): void {
    const { time, delta, w } = q, dt = delta / 1000, { under, g, over, hud } = this, b = w.ball;
    for (const x of [under, g, over, hud]) x.clear();
    // Whose is whose: a ring in the side's colour under everybody, brighter under you.
    for (const m of q.men) {
      const c = TEAM_COLOR[m.team], out = w.shoot && w.stage === 'shoot' && m.i !== w.shoot.who[w.shoot.turn];
      under.fillStyle(c, out ? 0.12 : 0.24); under.fillEllipse(m.x, m.y + 17, 56, 25); under.lineStyle(m.mine ? 4 : 2.6, m.mine ? mix(c, 0xffffff, 0.45) : c, out ? 0.4 : 0.95); under.strokeEllipse(m.x, m.y + 17, 56, 25);
      if (m.mine) { const h = 47 + Math.sin(time / 260) * 2.5; over.fillStyle(0x07100c, 0.9); over.fillTriangle(m.x - 9, m.y - h - 12, m.x + 9, m.y - h - 12, m.x, m.y - h + 2); over.fillStyle(mix(c, 0xffffff, 0.35), 1); over.fillTriangle(m.x - 6, m.y - h - 10, m.x + 6, m.y - h - 10, m.x, m.y - h - 1.5); }
    }

    const jump = Math.hypot(b.x - this.last.x, b.y - this.last.y), v = Math.hypot(b.vx, b.vy);
    if (jump < 120) this.ball.turn(b.x - this.last.x, b.y - this.last.y, BALL_R); else this.trail = [];
    this.last = { x: b.x, y: b.y };
    this.trail.push({ x: b.x, y: b.y, v }); if (this.trail.length > 11) this.trail.shift();
    this.trail.forEach((p, i) => { if (p.v > 380) { g.fillStyle(p.v > 760 ? 0xffd27a : 0xffffff, (i / 11) * 0.2); g.fillCircle(p.x, p.y, BALL_R * (0.35 + (i / 11) * 0.62)); } });
    g.fillStyle(0, 0.34); g.fillEllipse(b.x + 6, b.y + BALL_R * 0.72, BALL_R * 2.1, BALL_R * 0.95);
    drawFootball(g, b.x, b.y, BALL_R, this.ball);
    drawHeld(g, b, time);
    if (w.shoot && w.stage === 'shoot') drawKeeper(over, w.shoot, TEAM_COLOR[w.shoot.turn ? 0 : 1], time);
    this.nets.forEach((n, i) => { n.k = Math.max(0, n.k - dt * 1.4); drawGoal(over, i ? 1 : -1, n.k * (0.7 + 0.3 * Math.cos(n.k * 22)), n.y, w.shoot ? 0xffd23a : TEAM_COLOR[i as Team]); });

    this.acts = this.acts.filter((a) => { a.t += delta; const k = a.t / (KICK_MS[a.a] ?? 300); if (k >= 1) return false; drawKick(over, a.a, a.m.x, a.m.y - 8, a.x, a.y, k, a.c, a.seed); return true; });
    for (const c of this.chips) {
      c.life -= dt; c.vy += (c.paper ? 190 : 380) * dt; if (c.paper) { c.vx *= 1 - 1.6 * dt; c.vy *= 1 - 1.6 * dt; } c.x += c.vx * dt; c.y += c.vy * dt;
      over.fillStyle(c.c, Math.max(0, Math.min(1, c.life * 3)));
      if (c.paper) { const f = Math.abs(Math.sin(time / 90 + c.s * 9)); over.fillRect(c.x - c.s, c.y - c.s * 0.7 * f, c.s * 2, c.s * 1.4 * f + 0.6); } else over.fillCircle(c.x, c.y, c.s * 0.7);
    }
    this.chips = this.chips.filter((c) => c.life > 0);
    if (this.tipFor > 0 && (this.tipFor -= delta) <= 600) this.tips.setAlpha(Math.max(0, this.tipFor / 600));
    q.men.forEach((m, i) => {
      const p = (this.plates[i] ??= this.scene.add.text(0, 0, m.slot.name, { fontFamily: FONT_UI, fontSize: '12px', color: hex(mix(TEAM_COLOR[m.team], 0xffffff, 0.6)), stroke: '#07100c', strokeThickness: 3 }).setOrigin(0.5).setDepth(12.5));
      if (p.text !== m.slot.name) p.setText(m.slot.name);
      p.setVisible(!m.mine).setPosition(m.x, m.y - 44);
    });
    if (w.stage === 'over') { this.clock.setVisible(false); this.keys.setVisible(false); this.scores.forEach((s) => s.setVisible(false)); return; }
    this.board(q);
    this.counting(w, q.myTurn);
  }

  /** 3, 2, 1 before a kick-off, and before a turn in a shootout. */
  private counting(w: World, mine: boolean): void {
    const left = w.stage === 'kickoff' ? KICKOFF_MS - w.at : w.stage === 'shoot' && w.shoot?.st === 'set' ? SETUP_MS - w.shoot.at : -1, n = left < 0 ? 0 : Math.ceil(left / 800);
    if (n === this.count) return;
    const was = this.count; this.count = n;
    if (n > 0 && n <= 2 + +(w.stage === 'kickoff')) { if (w.stage === 'kickoff') this.say(String(n), '#ffffff', 420); } else if (n === 0 && was > 0 && was < 9) this.say(w.stage === 'shoot' ? (mine ? 'SHOOT' : '') : 'PLAY', '#ffe9a6', 500);
  }

  private board(q: { w: World; me: Man | undefined; men: Man[]; myTurn: boolean; spent: string[] }): void {
    const { hud, scene } = this, { w } = q, W = scene.scale.width, x = W / 2, s = w.stage === 'shoot' ? w.shoot : null;
    hud.fillStyle(0x07100c, 1); hud.fillRoundedRect(x - 156, 46, 312, s ? 74 : 56, 9); hud.lineStyle(2, 0x8a96a4, 1); hud.strokeRoundedRect(x - 156, 46, 312, s ? 74 : 56, 9);
    for (const t of [0, 1] as Team[]) { const px = t ? x + 48 : x - 150; hud.fillStyle(mix(TEAM_COLOR[t], 0, 0.45), 1); hud.fillRoundedRect(px, 52, 102, 44, 6); hud.fillStyle(TEAM_COLOR[t], 1); hud.fillRoundedRect(px, 52, 102, 6, 3); if (q.me?.team === t) { hud.fillStyle(0xffffff, 0.9); hud.fillTriangle(t ? px + 96 : px + 6, 68, t ? px + 96 : px + 6, 82, t ? px + 88 : px + 14, 75); } }
    const set = (t: Phaser.GameObjects.Text, v: string): void => { if (t.text !== v) t.setText(v); };
    set(this.scores[0], String(s ? s.goals[0] : w.score[0])); set(this.scores[1], String(s ? s.goals[1] : w.score[1]));
    set(this.clock, clockText(w.left));
    this.clock.setColor(w.left < (s ? TURN_MS / 4 : 30_000) ? '#ff8a7a' : '#ffe9a6');
    this.keys.setVisible(!!s);
    if (s) set(this.keys, q.myTurn ? `LEFT   ${['Click', 'E', 'R', 'F', 'Q'].map((k) => (q.spent.includes(k) ? ' -- ' : k.toUpperCase())).join('    ')}` : `ROUND ${s.round}     ${q.men[s.who[s.turn]].slot.name.toUpperCase()} SHOOTS`);
  }

  /** Everybody's match, best first on each side. */
  table(w: World, men: Man[], me: Man | undefined, prizes: string[]): void {
    const { scene } = this, W = scene.scale.width, D = 40, g = scene.add.graphics().setDepth(D), x = W / 2 - 390, y = 116, win = w.winner as Team;
    const text = (s: string, px: number, py: number, size: number, color: string, ox = 0, font = FONT_UI): void => { scene.add.text(px, py, s, { fontFamily: font, fontSize: `${size}px`, color, stroke: '#07100c', strokeThickness: 3 }).setOrigin(ox, 0.5).setDepth(D + 1); };
    g.fillStyle(0, 0.55); g.fillRect(0, 0, W, scene.scale.height); g.fillStyle(0x0c1713, 0.98); g.fillRoundedRect(x, y, 780, 548, 14); g.lineStyle(3, TEAM_COLOR[win], 1); g.strokeRoundedRect(x, y, 780, 548, 14);
    const mine = me && me.team === win;
    text(me ? (mine ? 'YOU WIN' : 'YOU LOSE') : `${TEAM_NAME[win]} WIN`, W / 2, y + 40, 38, mine || !me ? '#ffe9a6' : '#ff9a8a', 0.5, FONT_DISPLAY);
    text(`${w.score[0]}  -  ${w.score[1]}${w.shoot ? `     SHOOTOUT  ${w.shoot.goals[0]} - ${w.shoot.goals[1]}` : ''}`, W / 2, y + 80, 21, '#ffffff', 0.5, FONT_DISPLAY);
    const cols: [string, (t: Tally) => string][] = [['GOALS', (t) => String(t.g)], ['ASSISTS', (t) => String(t.a)], ['SHOTS', (t) => String(t.s)], ['SAVES', (t) => String(t.v)], ['GROUND', (t) => `${Math.round(t.p / 50)} m`], ['SCORE', (t) => String(Math.round(worthOf(t)))]];
    cols.forEach(([n], i) => text(n, x + 334 + i * 80, y + 114, 13, '#9fb8aa', 0.5));
    let row = 0;
    for (const t of [0, 1] as Team[]) {
      for (const m of men.filter((o) => teamOf(o.i) === t).sort((a, b) => worthOf(w.tally[b.i]) - worthOf(w.tally[a.i]))) {
        const py = y + 146 + row * 47 + t * 14, best = m.i === w.mvp;
        g.fillStyle(mix(TEAM_COLOR[t], 0x0c1713, m.mine ? 0.55 : 0.78), 1); g.fillRoundedRect(x + 16, py - 20, 748, 41, 7); g.fillStyle(TEAM_COLOR[t], 1); g.fillRoundedRect(x + 16, py - 20, 7, 41, 3); if (best) { g.lineStyle(2.5, 0xffd23a, 1); g.strokeRoundedRect(x + 16, py - 20, 748, 41, 7); }
        text(m.mine ? `${m.slot.name}  (you)` : m.slot.name, x + 36, py - 7, 17, '#ffffff'); text(findElementDef(m.slot.el)?.name ?? '', x + 36, py + 11, 12, hex(mix(findElementDef(m.slot.el)?.color ?? 0xffffff, 0xffffff, 0.45)));
        if (best) { g.fillStyle(0xffd23a, 1); g.fillRoundedRect(x + 214, py - 12, 56, 24, 6); scene.add.text(x + 242, py, 'MVP', { fontFamily: FONT_DISPLAY, fontSize: '15px', color: '#2a1c00' }).setOrigin(0.5).setDepth(D + 1); }
        cols.forEach(([, f], i) => text(f(w.tally[m.i]), x + 334 + i * 80, py, 17, i === 5 ? '#ffe9a6' : '#ffffff', 0.5));
        row++;
      }
    }
    text(prizes.length ? prizes.join('     ') : me ? 'Winning pays a crate. The best player of the winning side also gets an Adrenaline Shard.' : '', W / 2, y + 472, prizes.length ? 21 : 15, prizes.length ? '#ffe9a6' : '#9fb8aa', 0.5, prizes.length ? FONT_DISPLAY : FONT_UI);
    text('E   back to the Hub', W / 2, y + 516, 15, '#d8eade', 0.5);
  }
}
