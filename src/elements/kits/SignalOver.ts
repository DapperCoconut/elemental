import Phaser from 'phaser';
import type { SignalCanvas } from './SignalCanvas';
import { CHANNEL_COLORS, CHANNEL_NAMES, ChannelId, SCREEN_H, SCREEN_W, SIDES, Side, otherSide } from './SignalDefs';
import { GameHost, TvGame, makeGame } from './SignalGames';
import { SG } from './SignalVisuals';

/**
 * Overstimulate (Signal's Q): the arena freezes and five fast head-to-head minigames flood the
 * screen, one per channel, ~6s each. Each round is the channel's own game in its quick rules,
 * played through a *scoring* host: whatever would have been damage or healing is tallied as points
 * instead. The caster's machine decides each round (online the other machine sends its tallies over)
 * and deals the loser a big hit; a tie hurts no one.
 */

export const OVER_ROUNDS: ChannelId[] = ['show', 'cook', 'game', 'history', 'nature'];
const INTRO_MS = 700;
const PLAY_MS = 4600;
const RESULT_MS = 700;
export const ROUND_MS = INTRO_MS + PLAY_MS + RESULT_MS;
export const OVER_MS = ROUND_MS * OVER_ROUNDS.length;
export const LOSS_DMG = 18;

type Result = Side | 'tie';

export interface OverHost {
  readonly base: GameHost;
  /** This machine decides the rounds (it cast the Q, or is offline). */
  readonly caster: boolean;
  /** Relay `o:` messages (online only). */
  send(msg: string): void;
}

export class OverShow {
  private idx = -1;
  private game: TvGame | null = null;
  private roundAt = 0;
  private score: Record<Side, number> = { player: 0, npc: 0 };
  readonly results: Result[] = [];
  private decided = false;
  private host: GameHost;
  readonly start: number;

  constructor(private o: OverHost, private seed: number) {
    const b = o.base;
    const self = this;
    this.start = b.now;
    // The scoring host: points instead of damage. Only events this machine owns are tallied
    // here; the other machine sends its own.
    this.host = {
      get now() { return b.now; },
      ctrl: (s) => b.ctrl(s),
      get skill() { return b.skill; },
      get authority() { return o.caster; },
      fast: true,
      hit: (att, dmg) => self.addScore(att, dmg),
      self: (side, dmg) => self.addScore(otherSide(side), dmg),
      heal: (side, amt) => self.addScore(side, amt),
      send: (msg) => o.send(`g:${self.idx}:${msg}`),
      sfx: (n, r, v) => b.sfx(n, r, v),
      keys: () => b.keys(),
      float: (x, y, t, c) => b.float(x, y, t, c),
    };
    this.next();
  }

  private addScore(side: Side, n: number): void {
    this.score[side] += n;
    // Tell the other machine — 0: the sender's own side, 1: the sender's opponent.
    this.o.send(`s:${this.idx}:${side === 'player' ? 0 : 1}:${Math.round(n)}`);
  }

  private next(): void {
    this.idx++;
    this.game = null;
    this.roundAt = this.o.base.now;
    this.score = { player: 0, npc: 0 };
    this.decided = false;
  }

  get round(): number { return this.idx; }
  get current(): TvGame | null { return this.game; }
  get over(): boolean { return this.idx >= OVER_ROUNDS.length; }
  get channel(): ChannelId { return OVER_ROUNDS[Math.min(this.idx, OVER_ROUNDS.length - 1)]; }
  private get el(): number { return this.o.base.now - this.roundAt; }

  update(dt: number): void {
    if (this.over) return;
    const el = this.el;
    if (!this.game && el >= INTRO_MS) this.game = makeGame(this.channel, this.host, this.seed + this.idx * 31);
    if (this.game && !this.decided) {
      this.game.update(dt);
      if (this.o.caster && (this.game.done() || el >= INTRO_MS + PLAY_MS)) this.decide();
    }
    // The other machine waits for the caster's word, but not forever.
    if (el >= ROUND_MS + (this.o.caster ? 0 : 600)) this.next();
  }

  private decide(): void {
    this.decided = true;
    const d = this.score.player - this.score.npc;
    const r: Result = Math.abs(d) < 0.5 ? 'tie' : d > 0 ? 'player' : 'npc';
    this.results[this.idx] = r;
    this.o.send(`r:${this.idx}:${r === 'tie' ? 2 : r === 'player' ? 0 : 1}`);
    this.punish(r);
    this.roundAt = Math.min(this.roundAt, this.o.base.now - INTRO_MS - PLAY_MS);
  }

  private punish(r: Result): void {
    const b = this.o.base;
    if (r === 'tie') { b.sfx('ui-click', 0.8, 0.4); return; }
    const loser = otherSide(r);
    b.sfx('hit-heavy', 1, 0.45);
    // The winner's machine owns the hit if it can; otherwise the loser's owner takes it.
    const wc = b.ctrl(r);
    if (wc === 'local' || wc === 'bot') b.hit(r, LOSS_DMG);
    else b.self(loser, LOSS_DMG);
  }

  net(args: string[]): void {
    const head = args[0];
    const i = Math.round(Number(args[1]));
    if (head === 's') {
      if (i !== this.idx) return;
      const side: Side = args[2] === '0' ? 'npc' : 'player';
      this.score[side] += Number(args[3]) || 0;
    } else if (head === 'r') {
      if (this.o.caster) return;
      const w = args[2] === '2' ? 'tie' : args[2] === '0' ? 'npc' : 'player';
      this.results[i] = w;
      if (i === this.idx) {
        this.decided = true;
        this.roundAt = Math.min(this.roundAt, this.o.base.now - INTRO_MS - PLAY_MS);
      }
    } else if (head === 'g') {
      if (i === this.idx) this.game?.net(args.slice(2));
    }
  }

  // ── Drawing ──────────────────────────────────────────────────────────────

  /** The whole screen: `view` is the visible screen rect in screen-logical coordinates. */
  draw(c: SignalCanvas, t: number, view: { x: number; y: number; w: number; h: number }, interactive: boolean): void {
    const raw = c.raw;
    const cx = view.x + view.w / 2;
    const ch = this.channel;
    const col = CHANNEL_COLORS[ch];
    // Strobing studio backdrop.
    raw.fillStyle(0x0a0614, 0.96);
    raw.fillRect(view.x, view.y, view.w, view.h);
    for (let i = 0; i < 9; i++) {
      const a = t * (0.6 + i * 0.05) + i;
      const x = cx + Math.sin(a) * view.w * 0.45;
      raw.fillStyle(i % 3 === 0 ? SG.pink : i % 3 === 1 ? SG.gold : col, 0.07);
      raw.fillTriangle(x, view.y, x - 120, view.y + view.h, x + 120, view.y + view.h);
    }
    // Scale the game screen to the width, centred.
    const s = Math.min((view.w - 60) / SCREEN_W, (view.h * 0.55) / SCREEN_H);
    const gw = SCREEN_W * s, gh = SCREEN_H * s;
    const gx = cx - gw / 2, gy = view.y + view.h * 0.5 - gh / 2;
    c.setView(gx, gy, s);
    // Frame round the game: a thick neon bezel that flashes on a swap.
    const flash = Math.max(0, 1 - this.el / 300);
    raw.fillStyle(0x000000, 1);
    raw.fillRoundedRect(gx - 14, gy - 14, gw + 28, gh + 28, 18);
    raw.lineStyle(5, col, 0.9);
    raw.strokeRoundedRect(gx - 12, gy - 12, gw + 24, gh + 24, 16);
    raw.lineStyle(2, 0xffffff, 0.4 + flash * 0.6);
    raw.strokeRoundedRect(gx - 6, gy - 6, gw + 12, gh + 12, 12);
    const title = view.y + (gy - 14 - view.y) / 2;
    c.rawText(cx, title - 16, 'OVERSTIMULATE!', { size: 30, bold: true, color: SG.pink, ox: 0.5, oy: 0.5 });
    c.rawText(cx, title + 18, `ROUND ${Math.min(this.idx + 1, OVER_ROUNDS.length)} / ${OVER_ROUNDS.length} — ${CHANNEL_NAMES[ch]}`, { size: 16, bold: true, color: col, ox: 0.5, oy: 0.5 });
    // Round chips: results so far.
    const by = gy + gh + 30;
    for (let i = 0; i < OVER_ROUNDS.length; i++) {
      const x = cx + (i - 2) * 64;
      const r = this.results[i];
      const fill = r === 'player' ? 0x2a7a4a : r === 'npc' ? 0x7a2a3a : r === 'tie' ? 0x555566 : 0x1a1a24;
      raw.fillStyle(fill, 1);
      raw.fillRoundedRect(x - 28, by, 56, 26, 6);
      raw.lineStyle(2, i === this.idx ? 0xffffff : CHANNEL_COLORS[OVER_ROUNDS[i]], i === this.idx ? 1 : 0.6);
      raw.strokeRoundedRect(x - 28, by, 56, 26, 6);
      c.rawText(x, by + 13, r === 'player' ? 'WIN' : r === 'npc' ? 'LOSS' : r === 'tie' ? 'TIE' : CHANNEL_NAMES[OVER_ROUNDS[i]].slice(0, 4), { size: 10, bold: true, color: 0xffffff, ox: 0.5, oy: 0.5 });
    }
    // The round timer and the running score.
    const el = this.el;
    const k = Phaser.Math.Clamp((el - INTRO_MS) / PLAY_MS, 0, 1);
    raw.fillStyle(0x000000, 0.7);
    raw.fillRect(gx, gy - 30, gw, 8);
    raw.fillStyle(k > 0.75 ? SG.red : col, 1);
    raw.fillRect(gx, gy - 30, gw * (1 - k), 8);
    c.rawText(gx, by + 48, `YOU ${Math.round(this.score.player)}`, { size: 14, bold: true, color: 0x4fc3ff });
    c.rawText(gx + gw, by + 48, `FOE ${Math.round(this.score.npc)}`, { size: 14, bold: true, color: 0xff5a6a, ox: 1 });
    c.rawText(cx, by + 56, `Loser of each round takes ${LOSS_DMG}`, { size: 11, color: 0xbbbbcc, ox: 0.5 });
    if (this.game) this.game.draw(c, t, interactive && !this.decided);
    else {
      c.g.fillStyle(0x000000, 1);
      c.g.fillRect(0, 0, SCREEN_W, SCREEN_H);
      c.text(SCREEN_W / 2, SCREEN_H / 2, CHANNEL_NAMES[ch], { size: 34, bold: true, color: col, ox: 0.5, oy: 0.5 });
    }
    const r = this.results[this.idx];
    if (r !== undefined) {
      c.g.fillStyle(0x000000, 0.55);
      c.g.fillRect(0, 0, SCREEN_W, SCREEN_H);
      c.text(SCREEN_W / 2, SCREEN_H / 2, r === 'tie' ? 'TIE!' : r === 'player' ? 'YOU WIN!' : 'YOU LOSE!', {
        size: 32, bold: true, color: r === 'tie' ? 0xffffff : r === 'player' ? SG.green : SG.red, ox: 0.5, oy: 0.5,
      });
    }
    void SIDES;
  }
}
