import Phaser from 'phaser';
import type { SignalCanvas } from './SignalCanvas';
import {
  ChannelId, PIXEL_COLORS, PIXEL_KINDS, PixelKind, Question, SCREEN_H, SCREEN_W, SIDES, Side, otherSide, question,
} from './SignalDefs';
import { FOODS, SG, drawCowboy, drawFood, drawPenguin, drawPixelSprite } from './SignalVisuals';

/**
 * The five channels of Signal's TV. Each is a small two-player game played in the TV's canonical
 * frame (`SCREEN_W` × `SCREEN_H`); the local player's side is always drawn on the left.
 *
 * Who decides what (online): a side's own outcomes are applied by the machine that owns it — your
 * answer heals or hurts you on your machine, your shot or your served dish damages the enemy from
 * your machine (attacker-authoritative). The Nature channel's shared physics runs on the
 * `authority` machine (whoever turned the channel on), which relays positions and falls.
 * Remote input arrives through `net()`; positions are mirrored (x → W − x) on the way.
 */

export type Ctrl = 'local' | 'bot' | 'remote' | 'none';

export interface GameHost {
  readonly now: number;
  ctrl(side: Side): Ctrl;
  /** The bot's skill, 0 (sloppy) … 1 (sharp). */
  readonly skill: number;
  /** This machine runs shared outcomes (Nature physics). */
  readonly authority: boolean;
  /** Overstimulate's quick round rules. */
  readonly fast: boolean;
  /** `attacker` scored on the other side: real damage to the other side's fighter. */
  hit(attacker: Side, dmg: number): void;
  /** `side` hurt itself (a wrong answer, a penguin falling): damage to its own fighter. */
  self(side: Side, dmg: number): void;
  heal(side: Side, amt: number): void;
  /** Relay to the other machine (online only; the kit adds the channel tag). */
  send(msg: string): void;
  sfx(name: string, rate?: number, vol?: number): void;
  keys(): { up: boolean; down: boolean; left: boolean; right: boolean };
  /** A short label on the TV at a canonical point. */
  float(x: number, y: number, text: string, color: number): void;
}

export interface TvGame {
  readonly id: ChannelId;
  update(dt: number): void;
  draw(c: SignalCanvas, t: number, interactive: boolean): void;
  /** The local player pressed / dragged / released the left button at a canonical point. */
  press?(x: number, y: number): void;
  move?(x: number, y: number): void;
  release?(x: number, y: number): void;
  /** A click anywhere (the Game channel's 8-bit shot). */
  fire?(side: Side): void;
  /** The Rig for this channel; false if it could not take right now. */
  rig(side: Side): boolean;
  /** Bot: the Rig is worth pressing right now (the synergy read). */
  rigValue(side: Side): boolean;
  net(args: string[]): void;
  /** Overstimulate: the round is over. */
  done(): boolean;
}

const W = SCREEN_W, H = SCREEN_H;
const YOU = 0x4fc3ff;
const FOE = 0xff5a6a;
const sideCol = (s: Side): number => (s === 'player' ? YOU : FOE);
const owned = (h: GameHost, s: Side): boolean => { const c = h.ctrl(s); return c === 'local' || c === 'bot'; };
const num = (v: string | undefined): number => Number(v) || 0;

/** A dark backdrop for the whole screen. */
function backdrop(c: SignalCanvas, top: number, bottom: number): void {
  c.g.fillGradientStyle(top, top, bottom, bottom, 1);
  c.g.fillRect(0, 0, W, H);
}

// ═══════════════════════════════════════════════════════════════════════════
// 1. Game Show
// ═══════════════════════════════════════════════════════════════════════════

const SHOW_RIGHT_HEAL = 10;
const SHOW_WRONG_HURT = 8;

export class ShowGame implements TvGame {
  readonly id = 'show' as const;
  private idx = 0;
  private q!: Question;
  private phase: 'ask' | 'reveal' = 'ask';
  private phaseAt = 0;
  private picks: Record<Side, number> = { player: -1, npc: -1 };
  private hidden: number[] = [];
  private botRig = false;
  private botAt = 0;
  private finished = false;

  constructor(private h: GameHost, private seed: number) { this.start(); }

  private get askMs(): number { return this.h.fast ? 3800 : 8000; }
  private get revealMs(): number { return this.h.fast ? 1300 : 3000; }

  private start(): void {
    this.q = question(this.seed, this.idx);
    this.phase = 'ask';
    this.phaseAt = this.h.now;
    this.picks = { player: -1, npc: -1 };
    this.hidden = [];
    this.botRig = false;
    this.botAt = this.h.now + 1200 + Math.random() * (this.askMs - 2600);
  }

  update(): void {
    const now = this.h.now;
    if (this.finished) return;
    if (this.phase === 'ask') {
      for (const s of SIDES) {
        if (this.h.ctrl(s) === 'bot' && this.picks[s] < 0 && now >= this.botAt) this.botPick(s);
      }
      if (now - this.phaseAt >= this.askMs) this.reveal();
    } else if (now - this.phaseAt >= this.revealMs) {
      if (this.h.fast) { this.finished = true; return; }
      this.idx++;
      this.start();
    }
  }

  private botPick(s: Side): void {
    const p = Math.min(0.95, 0.3 + 0.5 * this.h.skill + (this.botRig ? 0.35 : 0));
    if (Math.random() < p) this.picks[s] = this.q.correct;
    else {
      const wrong = [0, 1, 2, 3].filter((i) => i !== this.q.correct);
      this.picks[s] = wrong[Math.floor(Math.random() * wrong.length)];
    }
  }

  private reveal(): void {
    this.phase = 'reveal';
    this.phaseAt = this.h.now;
    let anyRight = false;
    for (const s of SIDES) {
      if (!owned(this.h, s)) continue;
      if (this.picks[s] === this.q.correct) { this.h.heal(s, SHOW_RIGHT_HEAL); anyRight = true; }
      else this.h.self(s, SHOW_WRONG_HURT);
    }
    this.h.sfx(anyRight ? 'star' : 'ui-denied', 1, 0.4);
  }

  private pickLocal(i: number): void {
    if (this.phase !== 'ask' || this.picks.player >= 0 || this.hidden.includes(i)) return;
    this.picks.player = i;
    this.h.send(`a:${i}`);
    this.h.sfx('ui-click', 1.1, 0.5);
  }

  net(args: string[]): void {
    if (args[0] === 'a' && this.phase === 'ask') this.picks.npc = Phaser.Math.Clamp(Math.round(num(args[1])), 0, 3);
  }

  rig(side: Side): boolean {
    if (this.phase !== 'ask' || this.h.now - this.phaseAt > this.askMs - 600) return false;
    if (side === 'player' && this.h.ctrl('player') === 'local') {
      const wrong = [0, 1, 2, 3].filter((i) => i !== this.q.correct && i !== this.picks.player);
      Phaser.Utils.Array.Shuffle(wrong);
      this.hidden = wrong.slice(0, 2);
    } else if (this.h.ctrl(side) === 'bot') this.botRig = true;
    return true;
  }

  rigValue(side: Side): boolean {
    return this.phase === 'ask' && this.picks[side] < 0 && this.h.now - this.phaseAt < this.askMs - 2500;
  }

  done(): boolean { return this.finished; }

  draw(c: SignalCanvas, t: number, interactive: boolean): void {
    const g = c.g;
    backdrop(c, 0x2a0f4a, 0x12062a);
    // Spotlights sweeping the back wall.
    for (let i = 0; i < 4; i++) {
      const x = 80 + i * 180 + Math.sin(t * 0.9 + i * 1.7) * 50;
      g.fillStyle(i % 2 ? SG.pink : SG.gold, 0.07);
      g.fillTriangle(x, 0, x - 60, H, x + 60, H);
    }
    // Marquee bulbs round the frame.
    for (let i = 0; i < 36; i++) {
      const on = (Math.floor(t * 6) + i) % 3 === 0;
      g.fillStyle(on ? 0xffe9a0 : 0x6a5530, on ? 1 : 0.7);
      g.fillCircle(6 + i * 19.6, 3, 1.8);
    }
    const now = this.h.now;
    const left = Math.max(0, this.askMs - (now - this.phaseAt));
    c.text(8, 8, `QUESTION ${this.idx + 1}`, { size: 8, color: SG.gold, bold: true });
    if (this.phase === 'ask') {
      g.fillStyle(0x000000, 0.5);
      g.fillRect(W - 128, 10, 120, 6);
      g.fillStyle(left < 2500 ? SG.red : SG.gold, 1);
      g.fillRect(W - 128, 10, 120 * (left / this.askMs), 6);
      c.text(W - 134, 13, `${Math.ceil(left / 1000)}`, { size: 9, color: 0xffffff, bold: true, ox: 1, oy: 0.5 });
    }
    c.text(W / 2, 30, this.q.text, { size: 14, bold: true, ox: 0.5, oy: 0.5, maxW: W - 40 });
    const bw = 164, bh = 42, by = 52;
    for (let i = 0; i < 4; i++) {
      const bx = 10 + i * 172;
      const hidden = this.hidden.includes(i);
      const reveal = this.phase === 'reveal';
      const right = i === this.q.correct;
      let fill = 0x3a1f6e, stroke = 0x9a7ad8;
      if (reveal) { fill = right ? 0x1f7a3a : 0x4a1424; stroke = right ? SG.green : 0x7a3040; }
      else if (this.picks.player === i) { fill = 0x1f4f7a; stroke = YOU; }
      g.fillStyle(fill, hidden ? 0.25 : 0.95);
      g.fillRoundedRect(bx, by, bw, bh, 8);
      g.lineStyle(2, stroke, hidden ? 0.3 : 1);
      g.strokeRoundedRect(bx, by, bw, bh, 8);
      g.fillStyle(SG.gold, hidden ? 0.3 : 1);
      g.fillCircle(bx + 14, by + bh / 2, 9);
      c.text(bx + 14, by + bh / 2, 'ABCD'[i], { size: 10, color: 0x2a0f4a, bold: true, ox: 0.5, oy: 0.5 });
      c.text(bx + 28, by + bh / 2, hidden ? '' : this.q.answers[i], { size: 10, color: 0xffffff, oy: 0.5, maxW: bw - 34, bold: true });
      // Who picked it (the foe's pick shows only at the reveal).
      if (reveal || this.picks.player === i) {
        for (const s of SIDES) {
          if (this.picks[s] !== i || (s === 'npc' && !reveal)) continue;
          const px = bx + bw - (s === 'player' ? 30 : 12);
          g.fillStyle(sideCol(s), 1);
          g.fillRoundedRect(px - 9, by - 7, 18, 11, 3);
          c.text(px, by - 1.5, s === 'player' ? 'YOU' : 'FOE', { size: 6, color: 0x000000, bold: true, ox: 0.5, oy: 0.5 });
        }
      }
      if (interactive && this.phase === 'ask' && this.picks.player < 0 && !hidden) c.area(bx, by, bw, bh, () => this.pickLocal(i));
    }
    // Podium strip.
    for (const s of SIDES) {
      const x = s === 'player' ? 10 : W - 230;
      g.fillStyle(0x000000, 0.45);
      g.fillRoundedRect(x, 104, 220, 38, 6);
      g.fillStyle(sideCol(s), 1);
      g.fillRect(x, 104, 5, 38);
      const p = this.picks[s];
      let line: string;
      if (this.phase === 'reveal') line = p < 0 ? 'NO ANSWER  ✗' : p === this.q.correct ? `${'ABCD'[p]}  ✓  +${SHOW_RIGHT_HEAL}` : `${'ABCD'[p]}  ✗  −${SHOW_WRONG_HURT}`;
      else if (s === 'player') line = p < 0 ? 'Click an answer!' : `Locked in: ${'ABCD'[p]}`;
      else line = p < 0 ? 'Thinking…' : 'LOCKED IN';
      c.text(x + 14, 112, s === 'player' ? 'YOU' : 'FOE', { size: 8, color: sideCol(s), bold: true });
      c.text(x + 14, 124, line, { size: 10, color: 0xffffff, bold: true, maxW: 200 });
    }
    if (this.hidden.length) c.text(W / 2, 123, 'RIGGED!', { size: 11, color: SG.pink, bold: true, ox: 0.5, oy: 0.5 });
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// 2. Cooking
// ═══════════════════════════════════════════════════════════════════════════

type Quality = 'raw' | 'perfect' | 'burnt';
const COOK_DMG: Record<Quality, number> = { raw: 7, perfect: 16, burnt: 4 };
const ZONE_LO = 0.6, ZONE_HI = 0.84;
const GOLD_HEAL = 0.6;

interface Station {
  dish: number;
  stage: 'chop' | 'cook' | 'serve';
  chops: number;
  cookAt: number;
  quality: Quality | null;
  gold: boolean;
  nextAt: number;
  servedAt: number;
  servedDish: number;
  servedQ: Quality;
  knifeAt: number;
  target: number;
}

const newStation = (dish: number): Station => ({
  dish, stage: 'chop', chops: 0, cookAt: 0, quality: null, gold: false, nextAt: 0, servedAt: -1e9, servedDish: 0, servedQ: 'perfect', knifeAt: -1e9, target: 0.72,
});

export class CookGame implements TvGame {
  readonly id = 'cook' as const;
  private st: Record<Side, Station>;
  private served = 0;

  constructor(private h: GameHost) {
    this.st = { player: newStation(Math.floor(Math.random() * FOODS.length)), npc: newStation(Math.floor(Math.random() * FOODS.length)) };
  }

  private get chopsNeeded(): number { return this.h.fast ? 4 : 6; }
  private get cookMs(): number { return this.h.fast ? 1500 : 3000; }
  private heat(s: Station): number { return s.stage === 'cook' ? (this.h.now - s.cookAt) / this.cookMs : 0; }

  private chop(side: Side): void {
    const s = this.st[side];
    if (s.stage !== 'chop') return;
    s.chops++;
    s.knifeAt = this.h.now;
    this.h.sfx('slash', 1.6 + Math.random() * 0.3, 0.3);
    if (s.chops >= this.chopsNeeded) {
      s.stage = 'cook';
      s.cookAt = this.h.now;
      s.target = 0.72 + (Math.random() - 0.5) * (0.08 + 0.55 * (1 - this.h.skill));
    }
  }

  private takeOff(side: Side, forced?: Quality): void {
    const s = this.st[side];
    if (s.stage !== 'cook') return;
    const k = this.heat(s);
    s.quality = forced ?? (k < ZONE_LO ? 'raw' : k <= ZONE_HI ? 'perfect' : 'burnt');
    s.stage = 'serve';
    this.h.sfx(s.quality === 'perfect' ? 'star' : 'ui-click', 1, 0.35);
  }

  private serve(side: Side): void {
    const s = this.st[side];
    if (s.stage !== 'serve' || !s.quality) return;
    const dmg = COOK_DMG[s.quality];
    if (owned(this.h, side)) {
      this.h.hit(side, dmg);
      if (s.gold) this.h.heal(side, Math.round(dmg * GOLD_HEAL));
    }
    this.h.float(side === 'player' ? 300 : 660, 40, `${s.gold ? 'GOLDEN ' : ''}${s.quality.toUpperCase()}  ${dmg}`, s.gold ? SG.gold : 0xffffff);
    s.servedAt = this.h.now;
    s.servedDish = s.dish;
    s.servedQ = s.quality;
    const next = newStation((s.dish + 1 + Math.floor(Math.random() * (FOODS.length - 1))) % FOODS.length);
    next.servedAt = s.servedAt; next.servedDish = s.servedDish; next.servedQ = s.servedQ;
    next.gold = false;
    this.st[side] = next;
    this.served++;
  }

  update(): void {
    const now = this.h.now;
    for (const side of SIDES) {
      const s = this.st[side];
      const c = this.h.ctrl(side);
      // Your own pot burns on your own machine.
      if (s.stage === 'cook' && owned(this.h, side) && this.heat(s) >= 1.25) {
        this.takeOff(side, 'burnt');
        if (c === 'local') this.h.send('o:burnt');
      }
      if (c !== 'bot' || now < s.nextAt) continue;
      if (s.stage === 'chop') { this.chop(side); s.nextAt = now + (550 - 330 * this.h.skill) * (0.7 + Math.random() * 0.6) * (this.h.fast ? 0.7 : 1); }
      else if (s.stage === 'cook') { if (this.heat(s) >= s.target) { this.takeOff(side); s.nextAt = now + 250 + Math.random() * 400; } }
      else { this.serve(side); s.nextAt = now + 300; }
    }
  }

  net(args: string[]): void {
    const s = this.st.npc;
    switch (args[0]) {
      case 'c': this.chop('npc'); break;
      case 'o': {
        const q = args[1] as Quality;
        this.takeOff('npc', q in COOK_DMG ? q : 'perfect');
        break;
      }
      case 's': this.serve('npc'); break;
      case 'g': s.gold = true; break;
    }
  }

  rig(side: Side): boolean {
    const s = this.st[side];
    if (s.gold) return false;
    s.gold = true;
    if (side === 'player') this.h.send('g');
    return true;
  }

  rigValue(side: Side): boolean { const s = this.st[side]; return !s.gold && s.stage !== 'chop'; }

  done(): boolean { return this.h.fast && this.served > 0 && SIDES.every((s) => this.st[s].stage === 'chop'); }

  private act(fn: 'chop' | 'off' | 'serve'): void {
    const s = this.st.player;
    if (fn === 'chop' && s.stage === 'chop') { this.chop('player'); this.h.send('c'); }
    if (fn === 'off' && s.stage === 'cook') { this.takeOff('player'); this.h.send(`o:${this.st.player.quality}`); }
    if (fn === 'serve' && s.stage === 'serve') { this.serve('player'); this.h.send('s'); }
  }

  draw(c: SignalCanvas, t: number, interactive: boolean): void {
    const g = c.g;
    backdrop(c, 0x3a2418, 0x1e120c);
    // Checkerboard back wall tiles.
    for (let x = 0; x < W; x += 20) {
      for (let y = 0; y < 30; y += 10) {
        g.fillStyle(((x / 20 + y / 10) % 2) ? 0xf2e6d0 : 0xc84a3a, 0.18);
        g.fillRect(x, y, 20, 10);
      }
    }
    g.fillStyle(0x000000, 0.4);
    g.fillRect(W / 2 - 2, 0, 4, H);
    for (const side of SIDES) this.drawStation(c, side, side === 'player' ? 6 : 356, t, interactive && side === 'player');
  }

  private drawStation(c: SignalCanvas, side: Side, x0: number, t: number, interactive: boolean): void {
    const g = c.g;
    const s = this.st[side];
    const now = this.h.now;
    c.text(x0 + 4, 4, side === 'player' ? 'YOUR KITCHEN' : 'FOE\'S KITCHEN', { size: 8, color: sideCol(side), bold: true });
    if (s.gold) c.text(x0 + 334, 4, '★ GOLDEN PLATTER', { size: 8, color: SG.gold, bold: true, ox: 1 });
    const steps: Array<[string, Station['stage']]> = [['1 CHOP', 'chop'], ['2 COOK', 'cook'], ['3 SERVE', 'serve']];
    // Cutting board.
    const bx = x0 + 6, by = 22, bw = 110, bh = 100;
    g.fillStyle(0x8a5a2a, 1);
    g.fillRoundedRect(bx, by + 18, bw, bh - 30, 8);
    g.fillStyle(0xb07a3e, 1);
    g.fillRoundedRect(bx + 3, by + 20, bw - 6, bh - 36, 6);
    if (s.stage === 'chop') drawFood(g, s.dish, bx + bw / 2, by + 52, 20, s.chops, this.chopsNeeded);
    // The knife comes down on each chop.
    const kk = Math.min(1, (now - s.knifeAt) / 160);
    const ky = by + 20 + (kk < 0.5 ? kk * 2 : 2 - kk * 2) * 26;
    g.fillStyle(0xd8dde6, 1);
    g.fillRect(bx + bw - 34, ky, 8, 30);
    g.fillStyle(0x3a2412, 1);
    g.fillRect(bx + bw - 35, ky - 14, 10, 14);
    // Stove and pan.
    const sx = x0 + 124, sw = 110;
    g.fillStyle(0x2c2c34, 1);
    g.fillRoundedRect(sx, by + 18, sw, bh - 30, 8);
    const heat = this.heat(s);
    const flame = s.stage === 'cook' ? 1 : 0;
    for (let i = 0; i < 6; i++) {
      const fx = sx + 22 + i * 13;
      const fh = (6 + Math.sin(t * 20 + i * 2) * 3) * flame;
      g.fillStyle(0x3a8bff, 0.8 * flame);
      g.fillTriangle(fx - 4, by + 88, fx + 4, by + 88, fx, by + 88 - fh);
    }
    g.fillStyle(0x15151a, 1);
    g.fillEllipse(sx + sw / 2, by + 60, 84, 46);
    g.fillStyle(0x3a3a44, 1);
    g.fillEllipse(sx + sw / 2, by + 58, 76, 38);
    g.fillRect(sx + sw / 2 + 36, by + 55, 30, 6);
    if (s.stage === 'cook') {
      drawFood(g, s.dish, sx + sw / 2, by + 58, 16, this.chopsNeeded, this.chopsNeeded, heat);
      if (heat > 0.85) {
        for (let i = 0; i < 3; i++) {
          g.fillStyle(0x333333, 0.4 * Math.min(1, heat - 0.85) * 3);
          g.fillCircle(sx + sw / 2 - 10 + i * 10, by + 40 - ((t * 30 + i * 9) % 26), 5);
        }
      }
    } else if (s.stage === 'serve' && s.quality) {
      drawFood(g, s.dish, sx + sw / 2, by + 58, 16, this.chopsNeeded, this.chopsNeeded, s.quality === 'burnt' ? 1.4 : s.quality === 'perfect' ? 0.75 : 0.15);
    }
    // Heat bar with its green zone.
    const hx = sx + 8, hy = by + 92, hw = sw - 16;
    g.fillStyle(0x000000, 0.6);
    g.fillRect(hx, hy, hw, 7);
    g.fillStyle(SG.green, 0.55);
    g.fillRect(hx + hw * ZONE_LO / 1.25, hy, hw * (ZONE_HI - ZONE_LO) / 1.25, 7);
    if (s.stage === 'cook') {
      g.fillStyle(0xffffff, 1);
      g.fillRect(hx + hw * Math.min(1, heat / 1.25) - 1.5, hy - 2, 3, 11);
    }
    // Platter.
    const px = x0 + 242, pw = 96;
    g.fillStyle(s.gold ? SG.goldDark : 0x9aa4b0, 1);
    g.fillEllipse(px + pw / 2, by + 62, 90, 40);
    g.fillStyle(s.gold ? SG.gold : 0xe8eef4, 1);
    g.fillEllipse(px + pw / 2, by + 60, 78, 32);
    if (s.stage === 'serve' && s.quality) {
      g.fillStyle(0xffffff, 0.25 + Math.sin(t * 8) * 0.15);
      g.fillEllipse(px + pw / 2, by + 60, 84, 36);
    }
    // Last served dish sliding away.
    const sk = (now - s.servedAt) / 700;
    if (sk >= 0 && sk < 1) {
      drawFood(g, s.servedDish, px + pw / 2 + (side === 'player' ? 1 : -1) * sk * 60, by + 56 - sk * 20, 14, 6, 6, s.servedQ === 'burnt' ? 1.4 : 0.75, 1 - sk);
    }
    // Step labels: the live step is lit.
    for (let i = 0; i < 3; i++) {
      const [label, stage] = steps[i];
      const lx = [bx + bw / 2, sx + sw / 2, px + pw / 2][i];
      const live = s.stage === stage;
      g.fillStyle(live ? sideCol(side) : 0x000000, live ? 0.95 : 0.4);
      g.fillRoundedRect(lx - 34, by - 2, 68, 15, 4);
      c.text(lx, by + 5.5, label, { size: 8, color: live ? 0x000000 : 0x999999, bold: true, ox: 0.5, oy: 0.5 });
    }
    if (s.stage === 'chop') c.text(bx + bw / 2, by + 82, `${s.chops}/${this.chopsNeeded}`, { size: 8, color: 0xffffff, bold: true, ox: 0.5, oy: 0.5 });
    if (interactive) {
      c.area(bx, by, bw, bh, () => this.act('chop'));
      c.area(sx, by, sw, bh, () => this.act('off'));
      c.area(px, by, pw, bh, () => this.act('serve'));
    }
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// 3. Game (8-bit Elemental)
// ═══════════════════════════════════════════════════════════════════════════

const PX_SPEED = 150;
const PX_SIZE = 3;
const PX_R = 9;
const PX_CD: Record<PixelKind, number> = { fire: 520, water: 300, life: 450 };
const PX_DMG: Record<PixelKind, number> = { fire: 5, water: 3, life: 4 };
const PX_SHOT_SPEED: Record<PixelKind, number> = { fire: 260, water: 380, life: 230 };

interface PixFighter { x: number; y: number; kind: PixelKind; readyAt: number; flash: number; tx: number; ty: number; known: boolean; dir: number }
interface PixShot { side: Side; x: number; y: number; vx: number; vy: number; r: number; dmg: number; kind: PixelKind; life: number; remote: boolean; grav: number }
interface Bramble { side: Side; x: number; y: number; born: number; until: number; nextHit: number; remote: boolean }

export class PixelGame implements TvGame {
  readonly id = 'game' as const;
  private f: Record<Side, PixFighter>;
  private shots: PixShot[] = [];
  private brambles: Bramble[] = [];
  private streamUntil: Record<Side, number> = { player: 0, npc: 0 };
  private streamNext: Record<Side, number> = { player: 0, npc: 0 };
  private sendAt = 0;
  private botDodge = 0;
  /** Overstimulate: the round ends at the first hit. */
  private firstHit = false;
  private started: number;

  constructor(private h: GameHost) {
    const pick = (): PixelKind => PIXEL_KINDS[Math.floor(Math.random() * PIXEL_KINDS.length)];
    this.f = {
      player: { x: 80, y: H / 2, kind: pick(), readyAt: 0, flash: 0, tx: 80, ty: H / 2, known: true, dir: 1 },
      npc: { x: W - 80, y: H / 2, kind: pick(), readyAt: 0, flash: 0, tx: W - 80, ty: H / 2, known: h.ctrl('npc') !== 'remote', dir: -1 },
    };
    this.started = h.now;
  }

  private minX(side: Side): number { return side === 'player' ? 14 : W / 2 + 14; }
  private maxX(side: Side): number { return side === 'player' ? W / 2 - 14 : W - 14; }

  fire(side: Side): void {
    const f = this.f[side];
    const now = this.h.now;
    if (now < f.readyAt || !owned(this.h, side)) return;
    f.readyAt = now + PX_CD[f.kind];
    this.spawnShot(side, f.x + f.dir * 12, f.y, f.dir * PX_SHOT_SPEED[f.kind], 0, f.kind, false);
    this.h.sfx('ui-click', f.kind === 'water' ? 1.8 : f.kind === 'fire' ? 0.8 : 1.2, 0.25);
  }

  private spawnShot(side: Side, x: number, y: number, vx: number, vy: number, kind: PixelKind, special: boolean, remote = false, grav = 0): void {
    this.shots.push({ side, x, y, vx, vy, r: kind === 'water' ? 3 : 4.5, dmg: special && kind === 'water' ? 2 : PX_DMG[kind], kind, life: 3, remote, grav });
    if (!remote && side === 'player') this.h.send(`s:${Math.round(W - x)}:${Math.round(y)}:${Math.round(-vx)}:${Math.round(vy)}:${PIXEL_KINDS.indexOf(kind)}:${special ? 1 : 0}:${grav}`);
  }

  private special(side: Side): void {
    const f = this.f[side];
    const now = this.h.now;
    if (f.kind === 'fire') {
      for (let i = 0; i < 6; i++) {
        const a = (i / 5 - 0.5) * 1.1;
        this.spawnShot(side, f.x + f.dir * 10, f.y, f.dir * Math.cos(a) * 230, Math.sin(a) * 230 - 40, 'fire', true, false, 120);
      }
      this.h.sfx('explosion-small', 1.6, 0.3);
    } else if (f.kind === 'water') {
      this.streamUntil[side] = now + 1600;
      this.streamNext[side] = now;
    } else {
      for (let i = 1; i <= 9; i++) this.addBramble(side, f.x + f.dir * i * 24, f.y, now + i * 60, false);
      this.h.sfx('hit-light', 0.7, 0.4);
    }
  }

  private addBramble(side: Side, x: number, y: number, born: number, remote: boolean): void {
    if (x < 6 || x > W - 6) return;
    this.brambles.push({ side, x, y, born, until: born + 3000, nextHit: 0, remote });
    if (!remote && side === 'player') this.h.send(`b:${Math.round(W - x)}:${Math.round(y)}:${Math.round(born - this.h.now)}`);
  }

  update(dt: number): void {
    const now = this.h.now;
    // Movement.
    for (const side of SIDES) {
      const f = this.f[side];
      f.flash = Math.max(0, f.flash - dt);
      const c = this.h.ctrl(side);
      if (c === 'local') {
        const k = this.h.keys();
        f.x += ((k.right ? 1 : 0) - (k.left ? 1 : 0)) * PX_SPEED * dt;
        f.y += ((k.down ? 1 : 0) - (k.up ? 1 : 0)) * PX_SPEED * dt;
      } else if (c === 'bot') this.botMove(side, dt);
      else if (c === 'remote') {
        f.x += (f.tx - f.x) * Math.min(1, dt * 12);
        f.y += (f.ty - f.y) * Math.min(1, dt * 12);
      }
      f.x = Phaser.Math.Clamp(f.x, this.minX(side), this.maxX(side));
      f.y = Phaser.Math.Clamp(f.y, 16, H - 14);
      // Water's special: a stream of droplets.
      if (now < this.streamUntil[side] && now >= this.streamNext[side]) {
        this.streamNext[side] = now + 55;
        this.spawnShot(side, f.x + f.dir * 10, f.y + (Math.random() - 0.5) * 4, f.dir * 420, (Math.random() - 0.5) * 20, 'water', true);
      }
    }
    if (this.h.ctrl('player') === 'local' && now >= this.sendAt) {
      this.sendAt = now + 90;
      const p = this.f.player;
      this.h.send(`m:${Math.round(W - p.x)}:${Math.round(p.y)}:${PIXEL_KINDS.indexOf(p.kind)}`);
    }
    // Shots.
    for (const s of this.shots) {
      s.vy += s.grav * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.life -= dt;
      const foe = otherSide(s.side);
      const tf = this.f[foe];
      if (Math.hypot(s.x - tf.x, s.y - tf.y) < PX_R + s.r) {
        s.life = 0;
        if (!s.remote && owned(this.h, s.side)) this.score(s.side, s.dmg);
      }
      if (s.y > H - 4 && s.grav > 0) s.life = 0;
    }
    this.shots = this.shots.filter((s) => s.life > 0 && s.x > -10 && s.x < W + 10 && s.y > -20 && s.y < H + 10);
    // Brambles.
    for (const b of this.brambles) {
      if (now < b.born || now > b.until) continue;
      const foe = otherSide(b.side);
      const tf = this.f[foe];
      if (now >= b.nextHit && Math.abs(tf.x - b.x) < 12 && Math.abs(tf.y - b.y) < 12) {
        b.nextHit = now + 500;
        if (!b.remote && owned(this.h, b.side)) this.score(b.side, 3);
      }
    }
    this.brambles = this.brambles.filter((b) => now <= b.until);
    // Bot firing.
    for (const side of SIDES) {
      if (this.h.ctrl(side) !== 'bot') continue;
      const f = this.f[side], o = this.f[otherSide(side)];
      if (Math.abs(f.y - o.y) < 14 + (1 - this.h.skill) * 10 && Math.random() < 0.08 + this.h.skill * 0.12) this.fire(side);
    }
  }

  private score(side: Side, dmg: number): void {
    const foe = otherSide(side);
    this.f[foe].flash = 0.18;
    this.h.hit(side, dmg);
    if (side === 'player') this.h.send('h');
    this.h.sfx('hit-light', 1.4, 0.35);
    this.firstHit = true;
  }

  private botMove(side: Side, dt: number): void {
    const f = this.f[side], o = this.f[otherSide(side)];
    const now = this.h.now;
    let goalY = o.y;
    // Dodge a shot heading down our lane.
    const threat = this.shots.find((s) => s.side !== side && Math.sign(f.x - s.x) === Math.sign(s.vx) && Math.abs(f.x - s.x) < 150 && Math.abs(f.y - s.y) < 14);
    if (threat && Math.random() < this.h.skill * 0.9 + 0.1) this.botDodge = now + 300;
    if (now < this.botDodge && threat) goalY = f.y + (f.y < H / 2 ? 40 : -40);
    const dy = goalY - f.y;
    f.y += Math.sign(dy) * Math.min(Math.abs(dy), PX_SPEED * (0.55 + this.h.skill * 0.45) * dt);
    const homeX = side === 'player' ? 90 : W - 90;
    const goalX = homeX + Math.sin(now / 900 + (side === 'npc' ? 2 : 0)) * 40;
    f.x += Math.sign(goalX - f.x) * Math.min(Math.abs(goalX - f.x), PX_SPEED * 0.4 * dt);
  }

  net(args: string[]): void {
    const o = this.f.npc;
    switch (args[0]) {
      case 'm':
        o.tx = num(args[1]); o.ty = num(args[2]);
        if (!o.known) { o.x = o.tx; o.y = o.ty; o.known = true; }
        o.kind = PIXEL_KINDS[Phaser.Math.Clamp(Math.round(num(args[3])), 0, 2)];
        break;
      case 's':
        this.spawnShot('npc', num(args[1]), num(args[2]), num(args[3]), num(args[4]), PIXEL_KINDS[Phaser.Math.Clamp(Math.round(num(args[5])), 0, 2)], args[6] === '1', true, num(args[7]));
        break;
      case 'b': this.addBramble('npc', num(args[1]), num(args[2]), this.h.now + num(args[3]), true); break;
      case 'h': this.f.player.flash = 0.18; break;
    }
  }

  rig(side: Side): boolean {
    if (!owned(this.h, side)) return false;
    this.special(side);
    return true;
  }

  rigValue(side: Side): boolean {
    const f = this.f[side], o = this.f[otherSide(side)];
    return f.kind === 'life' ? Math.abs(f.y - o.y) < 10 : Math.abs(f.y - o.y) < 30;
  }

  done(): boolean { return this.firstHit && this.h.now - this.started > 400; }

  draw(c: SignalCanvas, t: number): void {
    const g = c.g;
    // A chunky 8-bit field.
    g.fillStyle(0x10141c, 1);
    g.fillRect(0, 0, W, H);
    for (let x = 0; x < W; x += 20) for (let y = 0; y < H; y += 20) {
      g.fillStyle(((x + y) / 20) % 2 ? 0x1a2230 : 0x161d28, 1);
      g.fillRect(x, y, 20, 20);
    }
    for (let y = 0; y < H; y += 10) {
      g.fillStyle(0x3a4a66, 0.8);
      g.fillRect(W / 2 - 1, y, 2, 5);
    }
    g.lineStyle(2, 0x3a4a66, 1);
    g.strokeRect(1, 1, W - 2, H - 2);
    const now = this.h.now;
    for (const b of this.brambles) {
      if (now < b.born) continue;
      const k = Math.min(1, (now - b.born) / 150) * Math.min(1, (b.until - now) / 300);
      g.fillStyle(0x2f7a2a, k);
      g.fillRect(b.x - 9, b.y - 3, 18, 6);
      g.fillStyle(0x5fd35a, k);
      for (let i = -1; i <= 1; i++) g.fillTriangle(b.x + i * 6 - 3, b.y - 2, b.x + i * 6 + 3, b.y - 2, b.x + i * 6, b.y - 10 * k);
    }
    for (const s of this.shots) {
      const col = PIXEL_COLORS[s.kind];
      const r = Math.round(s.r);
      g.fillStyle(col, 1);
      g.fillRect(Math.round(s.x) - r, Math.round(s.y) - r, r * 2, r * 2);
      g.fillStyle(0xffffff, 0.8);
      g.fillRect(Math.round(s.x) - 1, Math.round(s.y) - 1, 2, 2);
    }
    for (const side of SIDES) {
      const f = this.f[side];
      if (!f.known) continue;
      drawPixelSprite(g, f.kind, Math.round(f.x), Math.round(f.y), PX_SIZE, f.dir, 1, f.flash);
      g.fillStyle(sideCol(side), 1);
      g.fillRect(f.x - 8, f.y - 15, 16, 3);
    }
    c.text(8, 6, `YOU: ${this.f.player.kind.toUpperCase()}`, { size: 8, color: YOU, bold: true, font: 'Courier New' });
    c.text(W - 8, 6, `FOE: ${this.f.npc.kind.toUpperCase()}`, { size: 8, color: FOE, bold: true, ox: 1, font: 'Courier New' });
    if (t % 4 < 2.5) c.text(W / 2, H - 9, 'ARROWS MOVE · CLICK FIRES', { size: 7, color: 0x8899bb, ox: 0.5, oy: 0.5, font: 'Courier New' });
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// 4. History (cowboy duel)
// ═══════════════════════════════════════════════════════════════════════════

const LANES = [38, 78, 118];
const VOLLEY_MS = 8000;
const SHOT_DMG = 16;

interface Cowboy { stand: number; aim: number; shown: number; triple: boolean; botAt: number; recoil: number; red: boolean }

export class HistoryGame implements TvGame {
  readonly id = 'history' as const;
  private cb: Record<Side, Cowboy>;
  private volleyAt: number;
  private flashAt = -1e9;
  private fired: Record<Side, number[]> = { player: [], npc: [] };
  private standCounts = [0, 0, 0];
  private volleys = 0;
  private tumble = 0;

  constructor(private h: GameHost) {
    const mk = (): Cowboy => ({ stand: 1, aim: 1, shown: 1, triple: false, botAt: 0, recoil: 0, red: false });
    this.cb = { player: mk(), npc: mk() };
    this.volleyAt = h.now + this.period;
    this.cb.npc.botAt = this.volleyAt - 1500 - Math.random() * 2500;
  }

  private get period(): number { return this.h.fast ? 3600 : VOLLEY_MS; }

  update(dt: number): void {
    const now = this.h.now;
    this.tumble += dt;
    for (const s of SIDES) this.cb[s].recoil = Math.max(0, this.cb[s].recoil - dt * 4);
    for (const s of SIDES) {
      const b = this.cb[s];
      if (this.h.ctrl(s) === 'bot' && b.botAt && now >= b.botAt) {
        b.botAt = 0;
        b.stand = Math.floor(Math.random() * 3);
        const fav = this.standCounts.indexOf(Math.max(...this.standCounts));
        b.aim = Math.random() < this.h.skill * 0.55 && this.volleys > 1 ? fav : Math.floor(Math.random() * 3);
      }
    }
    if (now >= this.volleyAt) this.volley();
  }

  private volley(): void {
    const now = this.h.now;
    this.volleys++;
    this.flashAt = now;
    this.standCounts[this.cb.player.stand]++;
    for (const s of SIDES) this.cb[s].shown = this.cb[s].stand;
    for (const s of SIDES) {
      const b = this.cb[s];
      const foe = this.cb[otherSide(s)];
      this.fired[s] = b.triple ? [0, 1, 2] : [b.aim];
      b.recoil = 1;
      b.red = b.triple;
      if (owned(this.h, s) && this.fired[s].includes(foe.stand)) {
        this.h.hit(s, SHOT_DMG);
        this.h.float(s === 'player' ? W - 70 : 70, LANES[foe.stand] - 22, `HIT ${SHOT_DMG}`, SG.red);
      }
      b.triple = false;
    }
    this.h.sfx('musket', 1.1, 0.4);
    this.volleyAt = now + this.period;
    if (this.h.ctrl('npc') === 'bot') this.cb.npc.botAt = this.volleyAt - 1500 - Math.random() * 3000;
  }

  private setStand(l: number): void { if (this.cb.player.stand !== l) { this.cb.player.stand = l; this.h.send(`s:${l}`); this.h.sfx('ui-click', 1, 0.3); } }
  private setAim(l: number): void { if (this.cb.player.aim !== l) { this.cb.player.aim = l; this.h.send(`a:${l}`); this.h.sfx('ui-click', 1.3, 0.3); } }

  net(args: string[]): void {
    const l = Phaser.Math.Clamp(Math.round(num(args[1])), 0, 2);
    if (args[0] === 's') this.cb.npc.stand = l;
    else if (args[0] === 'a') this.cb.npc.aim = l;
    else if (args[0] === 't') this.cb.npc.triple = true;
  }

  rig(side: Side): boolean {
    const b = this.cb[side];
    if (b.triple || this.volleyAt - this.h.now < 300) return false;
    b.triple = true;
    if (side === 'player') this.h.send('t');
    return true;
  }

  rigValue(side: Side): boolean { return !this.cb[side].triple && this.volleyAt - this.h.now > 800; }

  done(): boolean { return this.volleys > 0 && this.h.now - this.flashAt > 900; }

  draw(c: SignalCanvas, t: number, interactive: boolean): void {
    const g = c.g;
    const now = this.h.now;
    // A sepia desert street at noon.
    backdrop(c, 0xe8b878, 0xb07840);
    g.fillStyle(0xf6d7a0, 1);
    g.fillCircle(W / 2, 22, 16);
    g.fillStyle(0x9a6234, 1);
    g.fillTriangle(180, 40, 260, 12, 340, 40);
    g.fillTriangle(330, 40, 420, 6, 520, 40);
    g.fillStyle(0x7a4a24, 1);
    g.fillRect(0, 26, W, 2);
    // Lane dirt bands.
    for (let i = 0; i < 3; i++) {
      g.fillStyle(i % 2 ? 0xc98f52 : 0xd29a5c, 0.8);
      g.fillRect(0, LANES[i] - 18, W, 36);
    }
    // Tumbleweed rolling through.
    const tx = ((this.tumble * 60) % (W + 80)) - 40;
    g.lineStyle(1.5, 0x7a5a2a, 0.9);
    g.strokeCircle(tx, LANES[1] + 6 + Math.abs(Math.sin(this.tumble * 5)) * -6, 7);
    g.strokeCircle(tx + 1, LANES[1] + 5 + Math.abs(Math.sin(this.tumble * 5)) * -6, 4);
    // Shots of the last volley.
    const fk = (now - this.flashAt) / 500;
    if (fk >= 0 && fk < 1) {
      for (const s of SIDES) {
        const from = s === 'player' ? 92 : W - 92;
        const to = s === 'player' ? W - 30 : 30;
        for (const l of this.fired[s]) {
          g.lineStyle(3 * (1 - fk), this.cb[s].red ? SG.red : 0xfff2b0, 1 - fk);
          g.lineBetween(from, LANES[this.cb[s].shown] + 4, Phaser.Math.Linear(from, to, Math.min(1, fk * 3)), LANES[l]);
        }
      }
    }
    // Crosshair: only your own aim shows.
    const aim = this.cb.player.aim;
    g.lineStyle(2, this.cb.player.triple ? SG.red : YOU, 0.9);
    for (const l of this.cb.player.triple ? [0, 1, 2] : [aim]) {
      g.strokeCircle(W - 70, LANES[l], 12);
      g.lineBetween(W - 86, LANES[l], W - 54, LANES[l]);
      g.lineBetween(W - 70, LANES[l] - 16, W - 70, LANES[l] + 16);
    }
    // Cowboys: yours where you'll stand, theirs where they last stood (until the shot reveals it).
    for (const s of SIDES) {
      const b = this.cb[s];
      const lane = s === 'player' ? b.stand : b.shown;
      const x = s === 'player' ? 70 : W - 70;
      drawCowboy(g, x, LANES[lane], 12, s === 'player' ? 1 : -1, s === 'player' ? 0x5a8ad9 : 0xc85050, 1, b.triple || (b.red && fk < 1) ? 1 : 0, b.recoil);
    }
    const left = Math.max(0, this.volleyAt - now);
    c.text(W / 2, H - 10, left < 1000 ? 'DRAW!' : `DRAW IN ${Math.ceil(left / 1000)}`, { size: 11, color: left < 1000 ? SG.red : 0x3a2412, bold: true, ox: 0.5, oy: 0.5 });
    c.text(8, 4, 'YOU: click your lane to stand · click their lane to aim', { size: 7, color: 0x3a2412, bold: true });
    if (interactive) {
      for (let i = 0; i < 3; i++) {
        c.area(0, LANES[i] - 18, 200, 36, () => this.setStand(i));
        c.area(W - 200, LANES[i] - 18, 200, 36, () => this.setAim(i));
      }
    }
    void t;
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// 5. Nature (penguin knockout)
// ═══════════════════════════════════════════════════════════════════════════

const ICE = { x: W / 2, y: 80, rx: 250, ry: 60 };
const PEN_R = 11;
const PLAN_MS = 8000;
const SLIDE_MS = 2300;
const MAX_DRAG = 70;
const POWER = 3.4;
const FALL_DMG = 12;

interface Penguin { side: Side; i: number; x: number; y: number; vx: number; vy: number; dx: number; dy: number; out: boolean; outAt: number; rage: boolean; tx: number; ty: number }

const homeOf = (side: Side, i: number): { x: number; y: number } => ({ x: side === 'player' ? W / 2 - 110 : W / 2 + 110, y: ICE.y - 32 + i * 32 });

export class NatureGame implements TvGame {
  readonly id = 'nature' as const;
  private pens: Penguin[] = [];
  private phase: 'plan' | 'slide' = 'plan';
  private phaseAt: number;
  private drag: Penguin | null = null;
  private rageNext: Record<Side, boolean> = { player: false, npc: false };
  private botPlanned = false;
  private sendAt = 0;
  private rounds = 0;
  private falls: Record<Side, number> = { player: 0, npc: 0 };

  constructor(private h: GameHost) {
    for (const side of SIDES) for (let i = 0; i < 3; i++) {
      const p = homeOf(side, i);
      this.pens.push({ side, i, x: p.x, y: p.y, vx: 0, vy: 0, dx: 0, dy: 0, out: false, outAt: 0, rage: false, tx: p.x, ty: p.y });
    }
    this.phaseAt = h.now;
  }

  private get planMs(): number { return this.h.fast ? 2200 : PLAN_MS; }
  private get slideMs(): number { return this.h.fast ? 1900 : SLIDE_MS; }
  private onIce(x: number, y: number): number { return ((x - ICE.x) / ICE.rx) ** 2 + ((y - ICE.y) / ICE.ry) ** 2; }

  update(dt: number): void {
    const now = this.h.now;
    if (this.phase === 'plan') {
      if (!this.botPlanned && this.h.ctrl('npc') === 'bot' && now - this.phaseAt > 600 + Math.random() * 1500) { this.botPlanned = true; this.botDrags('npc'); }
      if (this.h.authority && now - this.phaseAt >= this.planMs) this.launch();
    } else if (this.h.authority) {
      const steps = Math.max(1, Math.ceil(dt / (1 / 120)));
      for (let k = 0; k < steps; k++) this.step(dt / steps);
      if (now >= this.sendAt) { this.sendAt = now + 70; this.sendState(); }
      if (now - this.phaseAt >= this.slideMs) this.endRound();
    } else {
      for (const p of this.pens) {
        p.x += (p.tx - p.x) * Math.min(1, dt * 14);
        p.y += (p.ty - p.y) * Math.min(1, dt * 14);
      }
    }
  }

  private launch(): void {
    this.phase = 'slide';
    this.phaseAt = this.h.now;
    for (const side of SIDES) {
      const mine = this.pens.filter((p) => p.side === side && !p.out);
      if (this.rageNext[side] && mine.length) {
        const best = mine.reduce((a, b) => (Math.hypot(b.dx, b.dy) > Math.hypot(a.dx, a.dy) ? b : a));
        best.rage = true;
        this.rageNext[side] = false;
      }
    }
    for (const p of this.pens) {
      if (p.out) continue;
      p.vx = p.dx * POWER;
      p.vy = p.dy * POWER;
      p.dx = p.dy = 0;
    }
    this.h.send('go');
    this.h.sfx('whoosh', 0.8, 0.35);
  }

  private step(dt: number): void {
    const live = this.pens.filter((p) => !p.out);
    for (const p of live) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const f = Math.max(0, 1 - 1.35 * dt);
      p.vx *= f; p.vy *= f;
      if (Math.hypot(p.vx, p.vy) < 4) p.vx = p.vy = 0;
    }
    for (let a = 0; a < live.length; a++) for (let b = a + 1; b < live.length; b++) {
      const p = live[a], q = live[b];
      const dx = q.x - p.x, dy = q.y - p.y;
      const d = Math.hypot(dx, dy);
      if (d >= PEN_R * 2 || d === 0) continue;
      const nx = dx / d, ny = dy / d;
      const enemies = p.side !== q.side;
      if (enemies && (p.rage || q.rage)) {
        // The enraged penguin ploughs through: the enemy is batted aside, it keeps going.
        const r = p.rage ? p : q, e = p.rage ? q : p;
        const sx = r === p ? nx : -nx, sy = r === p ? ny : -ny;
        const push = Math.max(110, Math.hypot(r.vx, r.vy) * 0.95);
        e.vx += sx * push; e.vy += sy * push;
        e.x = r.x + sx * PEN_R * 2; e.y = r.y + sy * PEN_R * 2;
        continue;
      }
      const rel = (p.vx - q.vx) * nx + (p.vy - q.vy) * ny;
      if (rel > 0) {
        p.vx -= rel * nx * 0.95; p.vy -= rel * ny * 0.95;
        q.vx += rel * nx * 0.95; q.vy += rel * ny * 0.95;
      }
      const ov = (PEN_R * 2 - d) / 2;
      p.x -= nx * ov; p.y -= ny * ov;
      q.x += nx * ov; q.y += ny * ov;
    }
    for (const p of live) {
      if (this.onIce(p.x, p.y) > 1) this.fall(p);
    }
  }

  private fall(p: Penguin): void {
    p.out = true;
    p.outAt = this.h.now;
    p.rage = false;
    this.falls[p.side]++;
    this.h.sfx('splash', 1, 0.4);
    this.h.float(p.x, p.y - 14, `SPLASH −${FALL_DMG}`, 0x9fe4ff);
    if (owned(this.h, p.side)) this.h.self(p.side, FALL_DMG);
    else this.h.send(`f:${p.i}`);
  }

  private endRound(): void {
    this.sendState();
    this.phase = 'plan';
    this.phaseAt = this.h.now;
    this.rounds++;
    this.respawn();
    this.h.send('e');
  }

  private respawn(): void {
    this.botPlanned = false;
    for (const p of this.pens) {
      p.vx = p.vy = p.dx = p.dy = 0;
      p.rage = false;
      if (!p.out) continue;
      const home = homeOf(p.side, p.i);
      p.out = false;
      p.x = p.tx = home.x;
      p.y = p.ty = home.y;
    }
  }

  private sendState(): void {
    // Sender's own side first, x mirrored for the receiver.
    const order = [...this.pens.filter((p) => p.side === 'player'), ...this.pens.filter((p) => p.side === 'npc')];
    this.h.send(`p:${order.map((p) => `${Math.round(W - p.x)}:${Math.round(p.y)}:${p.out ? 1 : 0}:${p.rage ? 1 : 0}`).join(':')}`);
  }

  private botDrags(side: Side): void {
    const mine = this.pens.filter((p) => p.side === side && !p.out);
    const theirs = this.pens.filter((p) => p.side !== side && !p.out);
    for (const p of mine) {
      let ax: number, ay: number, len: number;
      if (this.onIce(p.x, p.y) > 0.55 && Math.random() < 0.4 + this.h.skill * 0.5) {
        ax = ICE.x - p.x; ay = ICE.y - p.y; len = 30;
      } else {
        const tgt = theirs.reduce<Penguin | null>((best, q) => (!best || Math.hypot(q.x - p.x, q.y - p.y) < Math.hypot(best.x - p.x, best.y - p.y) ? q : best), null);
        if (!tgt) continue;
        ax = tgt.x - p.x; ay = tgt.y - p.y;
        len = Phaser.Math.Clamp(Math.hypot(ax, ay) * 0.5 + 25, 30, MAX_DRAG);
      }
      const err = (Math.random() - 0.5) * (0.12 + 0.8 * (1 - this.h.skill));
      const a = Math.atan2(ay, ax) + err;
      p.dx = Math.cos(a) * len;
      p.dy = Math.sin(a) * len;
    }
  }

  press(x: number, y: number): void {
    if (this.phase !== 'plan') return;
    const p = this.pens.find((q) => q.side === 'player' && !q.out && Math.hypot(q.x - x, q.y - y) < PEN_R + 8);
    if (p) { this.drag = p; this.move(x, y); }
  }

  move(x: number, y: number): void {
    const p = this.drag;
    if (!p) return;
    let dx = x - p.x, dy = y - p.y;
    const d = Math.hypot(dx, dy);
    if (d > MAX_DRAG) { dx *= MAX_DRAG / d; dy *= MAX_DRAG / d; }
    p.dx = dx; p.dy = dy;
  }

  release(): void {
    const p = this.drag;
    this.drag = null;
    if (!p) return;
    if (!this.h.authority) this.h.send(`d:${p.i}:${Math.round(-p.dx)}:${Math.round(p.dy)}`);
  }

  net(args: string[]): void {
    switch (args[0]) {
      case 'd': {
        const p = this.pens.find((q) => q.side === 'npc' && q.i === Math.round(num(args[1])));
        if (p && !p.out) { p.dx = num(args[2]); p.dy = num(args[3]); }
        break;
      }
      case 'r': this.rageNext.npc = true; break;
      case 'go':
        if (this.h.authority) break;
        this.phase = 'slide';
        this.phaseAt = this.h.now;
        for (const p of this.pens) p.dx = p.dy = 0;
        this.sfx();
        break;
      case 'p': {
        // The sender's own side first: their player = our npc.
        const order = [...this.pens.filter((p) => p.side === 'npc'), ...this.pens.filter((p) => p.side === 'player')];
        for (let k = 0; k < order.length; k++) {
          const p = order[k];
          p.tx = num(args[1 + k * 4]); p.ty = num(args[2 + k * 4]);
          const out = args[3 + k * 4] === '1';
          if (out && !p.out) { p.out = true; p.outAt = this.h.now; this.falls[p.side]++; }
          p.rage = args[4 + k * 4] === '1';
        }
        break;
      }
      case 'f': if (!this.h.authority) this.h.self('player', FALL_DMG); break;
      case 'e':
        if (this.h.authority) break;
        this.phase = 'plan';
        this.phaseAt = this.h.now;
        this.rounds++;
        this.respawn();
        break;
    }
  }

  private sfx(): void { this.h.sfx('whoosh', 0.8, 0.35); }

  rig(side: Side): boolean {
    if (this.phase !== 'plan' || this.rageNext[side]) return false;
    this.rageNext[side] = true;
    if (side === 'player' && !this.h.authority) this.h.send('r');
    return true;
  }

  rigValue(side: Side): boolean { return this.phase === 'plan' && !this.rageNext[side]; }

  done(): boolean { return this.rounds > 0; }

  /** Overstimulate: how many of each side's penguins went in. */
  fallsOf(side: Side): number { return this.falls[side]; }

  draw(c: SignalCanvas, t: number, interactive: boolean): void {
    const g = c.g;
    const now = this.h.now;
    // Open sea.
    backdrop(c, 0x1d5a8a, 0x0c2a48);
    for (let i = 0; i < 14; i++) {
      const y = 10 + i * 10;
      const off = Math.sin(t * 1.4 + i) * 12;
      g.lineStyle(1, 0x6ad4ff, 0.18);
      g.lineBetween(20 + off, y, 120 + off, y);
      g.lineBetween(W - 140 - off, y + 4, W - 30 - off, y + 4);
    }
    // The iceberg: a thick white ellipse with a blue rim of shadow.
    g.fillStyle(0x7fb8d9, 1);
    g.fillEllipse(ICE.x, ICE.y + 7, ICE.rx * 2, ICE.ry * 2);
    g.fillStyle(0xeaf6ff, 1);
    g.fillEllipse(ICE.x, ICE.y, ICE.rx * 2, ICE.ry * 2);
    g.fillStyle(0xffffff, 0.6);
    g.fillEllipse(ICE.x - 60, ICE.y - 18, 140, 22);
    for (const p of this.pens) {
      const fk = p.out ? (now - p.outAt) / 500 : 0;
      if (fk >= 1) continue;
      const scarf = p.side === 'player' ? YOU : FOE;
      const look = p.side === 'player' ? 0 : Math.PI;
      drawPenguin(g, p.x, p.y + fk * 8, PEN_R * (1 - fk * 0.6), scarf, look, 1 - fk, p.rage ? 1 : 0);
      if (p.out && fk < 1) {
        g.lineStyle(2, 0xffffff, 1 - fk);
        g.strokeCircle(p.x, p.y + 8, PEN_R * (0.8 + fk));
      }
      // Your arrows (theirs stay secret).
      if (this.phase === 'plan' && p.side === 'player' && (p.dx || p.dy)) {
        const ex = p.x + p.dx, ey = p.y + p.dy;
        g.lineStyle(3, this.rageNext.player ? SG.red : YOU, 0.9);
        g.lineBetween(p.x, p.y, ex, ey);
        const a = Math.atan2(p.dy, p.dx);
        g.fillStyle(this.rageNext.player ? SG.red : YOU, 0.9);
        g.fillTriangle(ex + Math.cos(a) * 7, ey + Math.sin(a) * 7, ex + Math.cos(a + 2.4) * 7, ey + Math.sin(a + 2.4) * 7, ex + Math.cos(a - 2.4) * 7, ey + Math.sin(a - 2.4) * 7);
      }
    }
    if (this.phase === 'plan') {
      const left = Math.max(0, this.planMs - (now - this.phaseAt));
      c.text(W / 2, H - 10, `LAUNCH IN ${Math.ceil(left / 1000)}`, { size: 10, color: 0xffffff, bold: true, ox: 0.5, oy: 0.5 });
      c.text(8, 4, 'Drag from your penguins to aim', { size: 7, color: 0xd0ecff, bold: true });
      if (this.rageNext.player) c.text(W - 8, 4, 'RAGE PENGUIN READY', { size: 8, color: SG.red, bold: true, ox: 1 });
    }
    void interactive;
  }
}

/** A fresh game for a channel. */
export function makeGame(id: ChannelId, h: GameHost, seed: number): TvGame {
  switch (id) {
    case 'show': return new ShowGame(h, seed);
    case 'cook': return new CookGame(h);
    case 'game': return new PixelGame(h);
    case 'history': return new HistoryGame(h);
    case 'nature': return new NatureGame(h);
  }
}
