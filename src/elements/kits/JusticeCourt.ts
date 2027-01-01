import Phaser from 'phaser';
import { FONT_DISPLAY, FONT_UI } from '../../ui/Theme';
import { Sfx } from '../../audio';
import type { Fighter } from '../../entities/Fighter';
import { EVIDENCE_KINDS } from '../../data/Evidence';
import { ELEMENT_TEXTURES } from '../../scenes/arena/arenaConstants';
import { TAU, drawCritterBall, drawCritterEyes, drawCritterGlint, drawCritterOrb, easeOut, shadeDark, shadeLight } from './ElementVisuals';
import { logicalView } from './AstraMassVisuals';
import { Exhibit, drawExhibit } from './JusticeEvidence';
import { JUS, JusticeColorFn, chainRun, laurelCrown, padlock, scalesMark } from './JusticeVisuals';

/**
 * Judge, Jury: the trial. The arena stops, the exhibits come off the accused's head and onto the
 * prosecutor's table, up to three are shown to a jury of six, and the jury votes.
 *
 * JusticeKit owns who is being tried and what a sentence does; this file owns the case itself (its
 * phases, its odds) and the courtroom it is drawn in.
 */

type Owner = 'player' | 'npc';

export const JURORS = 6;
const JURY_MAJORITY = 4;

const OPEN_MS = 900;
const CHOOSE_MS = 9000;
const SHOW_MS = 720;
const VOTE_MS = 1100;
const VERDICT_MS = 1500;
/** The accused's machine waits this much longer than the timer for the prosecutor's answer. */
const WIRE_SLACK_MS = 4000;

/** What one exhibit is worth to a jury, plain and reinforced, and what your own wounds are worth. */
const WEIGHT_PLAIN = 0.24;
const WEIGHT_BLUE = 0.36;
const WEIGHT_WOUNDS = 0.4;
/** A case lighter than this convinces nobody; one heavier than the second is certain. */
const CASE_FLOOR = 0.3;
const CASE_SURE = 0.9;

/** The odds of a conviction, 0–1. `wounds` is the share of their own health the prosecutor is missing. */
export function convictionOdds(items: Exhibit[], wounds: number, beyond = false): number {
  if (!items.length) return 0;
  if (beyond) return 1;
  let w = Phaser.Math.Clamp(wounds, 0, 1) * WEIGHT_WOUNDS;
  for (const it of items) w += it.blue ? WEIGHT_BLUE : WEIGHT_PLAIN;
  return Phaser.Math.Clamp((w - CASE_FLOOR) / (CASE_SURE - CASE_FLOOR), 0, 1);
}

/** How heavy a sentence is: 1 for each exhibit, 2 for each reinforced one. 6 at most. */
export function caseWeight(items: Exhibit[]): number {
  return items.reduce((n, it) => n + (it.blue ? 2 : 1), 0);
}

export interface CourtCase {
  owner: Owner;
  victim: Fighter;
  phase: 'open' | 'choose' | 'show' | 'vote' | 'verdict';
  phaseAt: number;
  openedAt: number;
  items: Exhibit[];
  picked: Set<number>;
  wounds: number;
  /** Combo Excelsius at S: the jury has stopped being asked. */
  beyond: boolean;
  /** Somebody else's machine is choosing. */
  spectator: boolean;
  /** When a bot prosecutor puts its case. */
  botAt: number;
  shown: number;
  guilty: boolean;
  votes: number;
}

export interface CourtHooks {
  col(owner: Owner): JusticeColorFn;
  /** The case is closed to changes: relay it. */
  onPresent(c: CourtCase): void;
  /** The verdict has been read. */
  onVerdict(c: CourtCase, items: Exhibit[]): void;
}

const WOOD = { dark: 0x24130b, deep: 0x351d10, mid: 0x5a3219, lit: 0x7d4a26, edge: 0xa86a38, floor: 0x1b1210, wall: 0x2e2030 };
const JURY_COLORS = [0x5fa8d8, 0xd87a5f, 0x7cc46a, 0xb48ad8, 0xe0b84f, 0x6fc9bd];

const CARD_W = 204, CARD_H = 112, CARD_GAP = 16;

export class JusticeCourt {
  case: CourtCase | null = null;
  private g: Phaser.GameObjects.Graphics | null = null;
  private top: Phaser.GameObjects.Graphics | null = null;
  private face: Phaser.GameObjects.Image | null = null;
  private texts = new Map<string, Phaser.GameObjects.Text>();
  private keys: Phaser.Input.Keyboard.Key[] | null = null;
  private wasDown = true;
  private hover = -1;
  private hoverGo = false;
  private t = 0;

  constructor(private scene: Phaser.Scene, private hooks: CourtHooks) {}

  private get now(): number { return this.scene.time.now; }

  reset(): void { this.case = null; this.close(); }

  private close(): void {
    this.g?.destroy(); this.g = null;
    this.top?.destroy(); this.top = null;
    this.face?.destroy(); this.face = null;
    for (const t of this.texts.values()) t.destroy();
    this.texts.clear();
    this.hover = -1;
    this.hoverGo = false;
  }

  begin(o: Pick<CourtCase, 'owner' | 'victim' | 'items' | 'wounds' | 'beyond' | 'spectator'>): void {
    this.close();
    const now = this.now;
    this.case = {
      ...o, items: o.items.map((i) => ({ ...i })), picked: new Set(), phase: 'open', phaseAt: now, openedAt: now,
      botAt: now + OPEN_MS + 1300, shown: 0, guilty: false, votes: 0,
    };
    this.wasDown = true;
    Sfx.playAt('stone-slam', logicalView(this.scene).centerX, { rate: 1.5, volume: 0.8 });
  }

  isOpen(): boolean { return !!this.case; }

  chosen(c = this.case): Exhibit[] { return c ? c.items.filter((i) => c.picked.has(i.slot)) : []; }

  // ── The case ───────────────────────────────────────────────────────────────

  private go(phase: CourtCase['phase']): void {
    if (!this.case) return;
    this.case.phase = phase;
    this.case.phaseAt = this.now;
  }

  toggle(slot: number): void {
    const c = this.case;
    if (!c || c.phase !== 'choose' || !c.items.some((i) => i.slot === slot)) return;
    if (c.picked.has(slot)) c.picked.delete(slot); else c.picked.add(slot);
    Sfx.play(c.picked.has(slot) ? 'ui-toggle-on' : 'ui-toggle-off');
  }

  /** Put the case. The jury's mind is made up here, on the prosecutor's machine, and only drawn later. */
  present(): void {
    const c = this.case;
    if (!c || c.phase !== 'choose' || c.spectator) return;
    if (!c.picked.size) for (const i of c.items) c.picked.add(i.slot);
    const odds = convictionOdds(this.chosen(c), c.wounds, c.beyond);
    c.guilty = Math.random() < odds;
    c.votes = c.guilty
      ? JURY_MAJORITY + Math.round((JURORS - JURY_MAJORITY) * odds)
      : Math.min(JURY_MAJORITY - 1, Math.round(JURORS * odds));
    this.hooks.onPresent(c);
    this.go('show');
  }

  /** The prosecutor's answer, from the other machine. */
  answer(slots: number[], guilty: boolean, votes: number): void {
    const c = this.case;
    if (!c || !c.spectator || (c.phase !== 'open' && c.phase !== 'choose')) return;
    c.picked = new Set(slots);
    c.guilty = guilty;
    c.votes = votes;
    this.go('show');
  }

  /** The local prosecutor's hands. Clicks and 1–3 pick exhibits; the button, Q or SPACE puts the case. */
  input(pointer: Phaser.Input.Pointer, confirm: boolean): void {
    const c = this.case;
    const down = pointer.leftButtonDown();
    const rising = down && !this.wasDown;
    this.wasDown = down;
    this.hover = -1;
    this.hoverGo = false;
    if (!c || c.spectator || c.phase !== 'choose') return;
    if (!this.keys) {
      const kb = this.scene.input.keyboard;
      this.keys = kb ? ['ONE', 'TWO', 'THREE', 'SPACE'].map((k) => kb.addKey(k, false)) : [];
    }
    const L = this.layout();
    const px = pointer.worldX, py = pointer.worldY;
    const inside = (r: { x: number; y: number; w: number; h: number }) => px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
    this.hover = c.items.findIndex((_, i) => inside(L.card(i, c.items.length)));
    this.hoverGo = inside(L.go);
    if (rising && this.hover >= 0) this.toggle(c.items[this.hover].slot);
    else if (rising && this.hoverGo) { this.present(); return; }
    this.keys.forEach((k, i) => {
      if (!Phaser.Input.Keyboard.JustDown(k)) return;
      if (i < 3) { if (c.items[i]) this.toggle(c.items[i].slot); } else this.present();
    });
    if (confirm && this.now - c.phaseAt > 250) this.present();
  }

  update(delta: number): void {
    this.t += delta / 1000;
    const c = this.case;
    if (!c) return;
    const at = this.now - c.phaseAt;
    if (!c.victim.active || c.victim.hp <= 0) { this.case = null; this.close(); return; }
    switch (c.phase) {
      case 'open':
        if (at >= OPEN_MS) this.go('choose');
        break;
      case 'choose':
        if (c.spectator) {
          // The answer never came: the case is dropped rather than leaving anybody frozen.
          if (at > CHOOSE_MS + WIRE_SLACK_MS) { this.case = null; this.close(); return; }
        } else if (c.owner === 'npc') {
          if (this.now >= c.botAt) this.present();
          else {
            const due = Math.floor((1 - (c.botAt - this.now) / 1300) * (c.items.length + 0.4));
            for (let i = 0; i < Math.min(due, c.items.length); i++) c.picked.add(c.items[i].slot);
          }
        } else if (at >= CHOOSE_MS) this.present();
        break;
      case 'show': {
        const n = this.chosen(c).length;
        const shown = Math.min(n, Math.floor(at / SHOW_MS) + 1);
        if (shown > c.shown) {
          c.shown = shown;
          Sfx.playAt('stone-slam', c.victim.x, { rate: 1.15 + shown * 0.12, volume: 0.9 });
          this.scene.cameras.main.shake(130, 0.004);
        }
        if (at >= n * SHOW_MS) this.go('vote');
        break;
      }
      case 'vote':
        if (at >= VOTE_MS) {
          this.go('verdict');
          Sfx.playAt(c.guilty ? 'judgement' : 'ui-denied', c.victim.x, { rate: c.guilty ? 1 : 0.7, volume: 1 });
          this.scene.cameras.main.shake(260, 0.008);
        }
        break;
      default:
        if (at >= VERDICT_MS) {
          const items = this.chosen(c);
          this.case = null;
          this.close();
          this.hooks.onVerdict(c, items);
          return;
        }
    }
    this.draw(c);
  }

  // ── The room ───────────────────────────────────────────────────────────────

  private layout() {
    // Not `worldView`: under supersampling that is the backbuffer. Oversized, so a shake never shows the arena.
    const v = logicalView(this.scene);
    Phaser.Geom.Rectangle.Inflate(v, 14, 14);
    const cx = v.centerX, cy = v.centerY;
    const bottom = cy + 320;
    const cardsY = bottom - 150;
    return {
      v, cx, cy, top: cy - 320, bottom, cardsY,
      card: (i: number, n: number) => {
        const total = n * CARD_W + (n - 1) * CARD_GAP;
        return { x: cx - 74 - total / 2 + i * (CARD_W + CARD_GAP), y: cardsY, w: CARD_W, h: CARD_H };
      },
      go: { x: cx + 292, y: cardsY + 18, w: 150, h: 76 },
    };
  }

  private text(key: string, size: number, color: string, o: { font?: string; stroke?: number; wrap?: number; depth?: number; x?: number; y?: number } = {}): Phaser.GameObjects.Text {
    let t = this.texts.get(key);
    if (!t) {
      t = this.scene.add.text(0, 0, '', { fontFamily: o.font ?? FONT_DISPLAY, fontSize: `${size}px`, color, align: 'center' })
        .setOrigin(o.x ?? 0.5, o.y ?? 0.5).setDepth(o.depth ?? 48);
      if (o.stroke) t.setStroke('#120a06', o.stroke);
      if (o.wrap) t.setWordWrapWidth(o.wrap);
      this.texts.set(key, t);
    }
    return t.setVisible(true).setScale(1).setAlpha(1).setRotation(0);
  }

  private draw(c: CourtCase): void {
    const scene = this.scene;
    if (!this.g) this.g = scene.add.graphics().setDepth(45);
    if (!this.top) this.top = scene.add.graphics().setDepth(47);
    if (!this.face) {
      const tex = ELEMENT_TEXTURES[c.victim.element?.id ?? ''];
      this.face = scene.add.image(0, 0, tex && scene.textures.exists(tex) ? tex : 'husk').setDepth(46);
      const big = Math.max(this.face.width, this.face.height, 1);
      this.face.setScale(92 / big);
    }
    for (const t of this.texts.values()) t.setVisible(false);
    const g = this.g, h = this.top;
    g.clear();
    h.clear();
    const col = this.hooks.col(c.owner);
    const L = this.layout();
    const at = this.now - c.phaseAt;
    const open = easeOut(Math.min(1, (this.now - c.openedAt) / 420));
    const { cx, cy } = L;
    const shut = c.phase === 'verdict' && at > VERDICT_MS - 220 ? (at - (VERDICT_MS - 220)) / 220 : 0;
    const chosen = this.chosen(c);
    // What the jury has heard so far decides how they lean.
    const heard = c.phase === 'show' ? chosen.slice(0, c.shown) : chosen;
    const odds = convictionOdds(heard, c.wounds, c.beyond);
    const convicted = c.phase === 'verdict' && c.guilty;

    this.drawRoom(g, col, L, open);
    this.drawJudge(g, col, cx, cy - 178, c, at);
    this.drawJury(g, cx, cy + 6, c, at, odds);

    // ── The two sides ──
    const slam = c.phase === 'show' ? Math.max(0, 1 - (at % SHOW_MS) / 260) : 0;
    const px = cx - 330 - (1 - open) * 260, dx = cx + 330 + (1 - open) * 260;
    this.drawProsecutor(g, col, px, cy - 8, c.phase === 'show' || c.phase === 'verdict', slam);
    const sweat = c.phase === 'show' || c.phase === 'vote' ? 1 : odds;
    const jitter = slam * 6 * Math.sin(this.t * 70);
    this.drawDock(g, col, dx, cy + 30, false);
    this.face.setPosition(dx + jitter, cy - 12 + (convicted ? 10 : 0)).setVisible(open > 0.05);
    drawCritterEyes(h, dx + jitter, cy - 16 + (convicted ? 10 : 0), 38, Math.PI, 1, { brow: -0.4 - sweat * 0.8, squint: convicted ? 0.6 : 0 });
    if (sweat > 0.35 && !convicted) this.drawSweat(h, dx + jitter, cy - 40, sweat);
    this.drawDock(h, col, dx, cy + 30, true);
    if (convicted) this.drawConvict(h, col, dx, cy - 2, Math.min(1, at / 240));

    this.text('pros', 13, '#f0d68a', { stroke: 4 }).setText('PROSECUTION').setPosition(px, cy + 88);
    this.text('def', 13, '#f0d68a', { stroke: 4 }).setText((c.victim.element?.name ?? 'The accused').toUpperCase()).setPosition(dx, cy + 88);

    if (c.phase === 'open') this.drawTitle(h, col, cx, cy - 6, at);
    if (c.phase === 'open' || c.phase === 'choose') this.drawTable(h, col, L, c, at, odds, open);
    if (c.phase === 'show' && chosen[c.shown - 1]) this.drawShown(h, col, L, chosen[c.shown - 1], at % SHOW_MS);
    if (c.phase === 'verdict') this.drawVerdict(h, L, c, at, col);

    // In from black, and out to white.
    if (open < 1) { h.fillStyle(0x000000, 1 - open); h.fillRect(L.v.x - 4, L.v.y - 4, L.v.width + 8, L.v.height + 8); }
    if (shut > 0) { h.fillStyle(0xffffff, shut * 0.8); h.fillRect(L.v.x - 4, L.v.y - 4, L.v.width + 8, L.v.height + 8); }
  }

  private drawRoom(g: Phaser.GameObjects.Graphics, col: JusticeColorFn, L: ReturnType<JusticeCourt['layout']>, open: number): void {
    const { v, cx, cy } = L;
    const x0 = v.x - 4, w = v.width + 8;
    const floorY = cy + 70;
    g.fillStyle(WOOD.wall, 1);
    g.fillRect(x0, v.y - 4, w, v.height + 8);
    // Wood wainscot behind everybody.
    g.fillStyle(WOOD.deep, 1);
    g.fillRect(x0, cy - 90, w, floorY - cy + 90);
    g.fillStyle(WOOD.edge, 0.9);
    g.fillRect(x0, cy - 94, w, 4);
    g.fillStyle(WOOD.dark, 1);
    g.fillRect(x0, cy - 90, w, 5);
    for (let x = cx - Math.ceil(w / 160) * 80 + 40; x < x0 + w; x += 80) {
      g.fillStyle(WOOD.dark, 0.7);
      g.fillRect(x - 32, cy - 72, 64, 128);
      g.fillStyle(WOOD.mid, 0.55);
      g.fillRect(x - 28, cy - 68, 56, 120);
      g.fillStyle(WOOD.lit, 0.35);
      g.fillRect(x - 28, cy - 68, 56, 2);
    }
    // Two tall windows, and the light they let in.
    for (const s of [-1, 1]) {
      const wx = cx + s * 330;
      const wy = cy - 208;
      g.fillStyle(WOOD.dark, 1);
      g.fillRect(wx - 58, wy - 62, 116, 156);
      g.fillEllipse(wx, wy - 62, 116, 74);
      g.fillStyle(0xf7dfa8, 1);
      g.fillRect(wx - 50, wy - 60, 100, 146);
      g.fillEllipse(wx, wy - 60, 100, 60);
      g.fillStyle(0xfff6da, 0.8);
      g.fillRect(wx - 22, wy - 88, 44, 174);
      g.fillStyle(WOOD.dark, 1);
      g.fillRect(wx - 2, wy - 92, 4, 180);
      g.fillRect(wx - 52, wy - 14, 104, 4);
      g.fillRect(wx - 52, wy + 36, 104, 4);
      g.fillStyle(0xfff0c4, 0.09 * open);
      g.fillTriangle(wx - 50, wy - 60, wx + 50, wy + 86, wx - s * 340, floorY + 150);
      g.fillStyle(0xfff0c4, 0.07 * open);
      g.fillTriangle(wx + 50, wy - 60, wx - 50, wy + 86, wx - s * 200, floorY + 170);
    }
    // Two marble columns frame the bench.
    for (const s of [-1, 1]) {
      const px = cx + s * 196;
      g.fillStyle(0x9c9382, 1); g.fillRect(px - 17, v.y, 34, cy - 90 - v.y);
      g.fillStyle(0xe6e1d2, 1); g.fillRect(px - 17, v.y, 15, cy - 90 - v.y);
      g.fillStyle(0x5d564a, 0.5);
      for (const f of [-6, 2, 9]) g.fillRect(px + f, v.y, 2, cy - 90 - v.y);
      g.fillStyle(0xe6e1d2, 1); g.fillRect(px - 23, cy - 104, 46, 14);
      g.fillStyle(col(JUS.gold), 1); g.fillRect(px - 23, cy - 104, 46, 3);
    }
    // Floor boards running away from us.
    g.fillStyle(WOOD.floor, 1);
    g.fillRect(x0, floorY, w, v.bottom - floorY + 8);
    g.lineStyle(1.5, WOOD.deep, 1);
    for (let i = -10; i <= 10; i++) g.lineBetween(cx + i * 52, floorY, cx + i * 150, v.bottom + 6);
    g.fillStyle(WOOD.lit, 0.8);
    g.fillRect(x0, floorY - 5, w, 5);
  }

  private drawJudge(g: Phaser.GameObjects.Graphics, col: JusticeColorFn, x: number, y: number, c: CourtCase, at: number): void {
    // The seal of the court, over the chair.
    g.fillStyle(WOOD.dark, 1); g.fillCircle(x, y - 78, 50);
    g.lineStyle(4, col(JUS.gold), 1); g.strokeCircle(x, y - 78, 47);
    scalesMark(g, col, x, y - 80, 30, Math.sin(this.t * 1.3) * 0.12);
    // The chair, and whoever is in it: an old marble head in a wig.
    g.fillStyle(0x7a1f28, 1); g.fillRoundedRect(x - 42, y - 44, 84, 90, 22);
    g.lineStyle(3, col(JUS.gold), 1); g.strokeRoundedRect(x - 42, y - 44, 84, 90, 22);
    drawCritterOrb(g, x, y + 4, 29, 0xcfc6b2, 1);
    for (let i = 0; i < 9; i++) {
      const a = Math.PI + (i / 8) * Math.PI;
      g.fillStyle(i % 2 ? 0xf4f1ea : 0xdcd7cb, 1);
      g.fillCircle(x + Math.cos(a) * 28, y - 2 + Math.sin(a) * 25, 9);
    }
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { g.fillStyle(i % 2 ? 0xdcd7cb : 0xf4f1ea, 1); g.fillCircle(x + s * 30, y + 6 + i * 12, 7.5); }
    const look = c.phase === 'show' ? Math.PI * 0.85 : Math.PI / 2;
    drawCritterEyes(g, x, y + 6, 28, look, 1, { squint: 0.35, brow: 0.5, browColor: 0xf4f1ea });
    // The gavel: raised in the opening and just before the verdict, down on the word.
    const lift = c.phase === 'open' ? Math.max(0, 1 - at / 260) : c.phase === 'vote' ? Math.min(1, at / 500) : 0;
    const hx = x + 46, hy = y + 34 - lift * 34;
    g.lineStyle(5, WOOD.lit, 1); g.lineBetween(hx, hy, hx + 26, hy - 6 - lift * 12);
    g.fillStyle(WOOD.mid, 1); g.fillRoundedRect(hx + 18, hy - 22 - lift * 12, 17, 28, 4);
    g.fillStyle(col(JUS.gold), 1); g.fillRect(hx + 18, hy - 12 - lift * 12, 17, 4);
    drawCritterBall(g, hx, hy, 9, 0xcfc6b2, 1);
    // The bench.
    g.fillStyle(WOOD.dark, 1); g.fillRect(x - 146, y + 38, 292, 62);
    g.fillStyle(WOOD.mid, 1); g.fillRect(x - 142, y + 42, 284, 54);
    g.fillStyle(WOOD.edge, 1); g.fillRect(x - 152, y + 34, 304, 8);
    g.fillStyle(WOOD.lit, 0.5); for (let i = 0; i < 4; i++) g.fillRect(x - 132 + i * 68, y + 50, 58, 2);
    g.lineStyle(2, WOOD.dark, 0.8); for (let i = 0; i < 4; i++) g.strokeRect(x - 132 + i * 68, y + 50, 58, 38);
  }

  private drawJury(g: Phaser.GameObjects.Graphics, x: number, y: number, c: CourtCase, at: number, odds: number): void {
    const leaning = c.phase === 'vote' || c.phase === 'verdict' ? c.votes : Math.round(odds * JURORS);
    const counted = c.phase === 'vote' ? Math.floor((at / (VOTE_MS * 0.8)) * JURORS) : c.phase === 'verdict' ? JURORS : 0;
    for (let i = 0; i < JURORS; i++) {
      const jx = x + (i - (JURORS - 1) / 2) * 46;
      // Votes spread out from the middle, so a split jury does not look sorted.
      const order = [2, 3, 1, 4, 0, 5].indexOf(i);
      const guilty = order < leaning;
      const said = order < counted;
      const hop = said && c.phase === 'vote' ? 5 : 0;
      const jy = y - 8 - hop + Math.sin(this.t * 2 + i * 1.7) * 1.5;
      drawCritterOrb(g, jx, jy, 17, JURY_COLORS[i], 1);
      drawCritterGlint(g, jx, jy, 17, 0.8);
      drawCritterEyes(g, jx, jy, 17, c.phase === 'show' ? -Math.PI / 2 : guilty ? 0.25 : Math.PI - 0.25, 1, { brow: guilty ? 0.8 : 0 });
      if (said) {
        // A held-up card: red for guilty, green for not.
        g.lineStyle(3, WOOD.lit, 1); g.lineBetween(jx + 11, jy + 4, jx + 11, jy - 20);
        g.fillStyle(0xffffff, 1); g.fillCircle(jx + 11, jy - 27, 11);
        g.fillStyle(guilty ? 0xd8283c : 0x2f9e5a, 1); g.fillCircle(jx + 11, jy - 27, 9);
        g.lineStyle(2.6, 0xffffff, 1);
        if (guilty) { g.lineBetween(jx + 7, jy - 31, jx + 15, jy - 23); g.lineBetween(jx + 15, jy - 31, jx + 7, jy - 23); }
        else { g.lineBetween(jx + 6.5, jy - 27, jx + 10, jy - 23.5); g.lineBetween(jx + 10, jy - 23.5, jx + 15.5, jy - 31); }
      }
    }
    g.fillStyle(WOOD.dark, 1); g.fillRect(x - 146, y + 5, 292, 58);
    g.fillStyle(WOOD.mid, 1); g.fillRect(x - 142, y + 9, 284, 50);
    g.fillStyle(WOOD.edge, 1); g.fillRect(x - 150, y + 2, 300, 7);
    g.fillStyle(WOOD.dark, 0.6); for (let i = 0; i < 12; i++) g.fillRect(x - 130 + i * 23, y + 16, 8, 36);
  }

  private drawProsecutor(g: Phaser.GameObjects.Graphics, col: JusticeColorFn, x: number, y: number, pointing: boolean, slam: number): void {
    const by = y - 6 - slam * 6;
    drawCritterOrb(g, x, by, 40, col(JUS.bright), 1);
    drawCritterGlint(g, x, by, 40, 0.9);
    drawCritterEyes(g, x, by, 40, 0, 1, { brow: 0.7 });
    laurelCrown(g, col, x, by - 30, 26, 1);
    // One hand on the desk, one thrown out at the accused.
    if (pointing) {
      const reach = 74 + slam * 14;
      drawCritterBall(g, x + reach, by - 6, 13, col(JUS.pale), 1);
      g.fillStyle(col(JUS.pale), 1); g.fillRoundedRect(x + reach + 6, by - 10, 18, 7, 3.5);
      g.fillStyle(shadeDark(col(JUS.pale), 0.3), 1); g.fillRect(x + reach + 7, by - 4.5, 15, 1.5);
    }
    g.fillStyle(WOOD.dark, 1); g.fillRect(x - 84, y + 38, 168, 54);
    g.fillStyle(WOOD.mid, 1); g.fillRect(x - 80, y + 42, 160, 46);
    g.fillStyle(WOOD.edge, 1); g.fillRect(x - 92, y + 32, 184, 8);
    drawCritterBall(g, x - 34, y + 30, 12, col(JUS.pale), 1);
    if (!pointing) drawCritterBall(g, x + 34, y + 30, 12, col(JUS.pale), 1);
    // The case file.
    g.fillStyle(0xd9c79a, 1); g.fillRect(x - 18, y + 22, 36, 11);
    g.fillStyle(0xf6efdc, 1); g.fillRect(x - 15, y + 19, 30, 4);
  }

  /** The dock, in two passes: its back rail behind the accused, its front over them. */
  private drawDock(g: Phaser.GameObjects.Graphics, col: JusticeColorFn, x: number, y: number, front: boolean): void {
    if (!front) {
      g.fillStyle(WOOD.dark, 1); g.fillRect(x - 74, y - 62, 148, 8);
      for (const s of [-1, 1]) g.fillRect(x + s * 70 - 5, y - 62, 10, 90);
      return;
    }
    g.fillStyle(WOOD.dark, 1); g.fillRect(x - 78, y + 4, 156, 50);
    for (let i = 0; i < 7; i++) {
      g.fillStyle(WOOD.mid, 1); g.fillRect(x - 70 + i * 21, y + 8, 14, 44);
      g.fillStyle(WOOD.lit, 0.5); g.fillRect(x - 70 + i * 21, y + 8, 3, 44);
    }
    g.fillStyle(WOOD.edge, 1); g.fillRect(x - 84, y - 2, 168, 8);
    g.fillStyle(col(JUS.gold), 1);
    for (const s of [-1, 1]) g.fillCircle(x + s * 82, y + 1, 7);
  }

  private drawSweat(g: Phaser.GameObjects.Graphics, x: number, y: number, k: number): void {
    for (let i = 0; i < 3; i++) {
      const p = (this.t * 1.3 + i * 0.37) % 1;
      const sx = x + (i - 1) * 27 + 6, sy = y + p * 26;
      g.fillStyle(0x9fdcff, (1 - p) * k);
      g.fillCircle(sx, sy, 3.6);
      g.fillTriangle(sx - 3, sy - 1.5, sx + 3, sy - 1.5, sx, sy - 9);
    }
  }

  private drawConvict(g: Phaser.GameObjects.Graphics, col: JusticeColorFn, x: number, y: number, k: number): void {
    const out = 60 * (1 - k);
    chainRun(g, col, x - 56 - out, y - 30 - out, x + 56 + out, y + 24 + out, k, 15, 4);
    chainRun(g, col, x + 56 + out, y - 30 - out, x - 56 - out, y + 24 + out, k, 15, 4);
    padlock(g, col, x, y + 2, 15 + (1 - k) * 12, k);
  }

  private drawTitle(g: Phaser.GameObjects.Graphics, col: JusticeColorFn, x: number, y: number, at: number): void {
    const k = Math.min(1, Math.max(0, at - 120) / 160);
    const out = Math.max(0, (at - (OPEN_MS - 160)) / 160);
    const a = k * (1 - out);
    g.fillStyle(0x120a06, 0.86 * a);
    g.fillRect(x - 520, y - 42, 1040, 84);
    g.fillStyle(col(JUS.gold), a);
    g.fillRect(x - 520, y - 44, 1040, 3);
    g.fillRect(x - 520, y + 41, 1040, 3);
    this.text('title', 44, '#fff3cf', { stroke: 8 }).setText('COURT IS IN SESSION').setPosition(x, y).setAlpha(a).setScale(1 + (1 - k) * 0.7);
  }

  /** The prosecutor's table: the exhibits, how the jury leans, and the button that puts the case. */
  private drawTable(
    g: Phaser.GameObjects.Graphics, col: JusticeColorFn, L: ReturnType<JusticeCourt['layout']>, c: CourtCase, at: number, odds: number, open: number,
  ): void {
    const mine = c.owner === 'player' && !c.spectator;
    const slide = (1 - open) * 220;
    const { cx, bottom, v } = L;
    const top = bottom - 214 + slide;
    g.fillStyle(0x120a06, 0.9);
    g.fillRect(v.x - 4, top, v.width + 8, v.bottom - top + 8);
    g.fillStyle(col(JUS.gold), 1);
    g.fillRect(v.x - 4, top, v.width + 8, 3);

    // How the jury leans, filling toward certain.
    const bx = cx - 240, bw = 480, by = top + 24;
    g.fillStyle(0x000000, 0.7); g.fillRect(bx - 3, by - 3, bw + 6, 18);
    g.fillStyle(col(JUS.umber), 1); g.fillRect(bx, by, bw, 12);
    g.fillStyle(odds >= 1 ? col(JUS.bright) : col(JUS.gold), 1); g.fillRect(bx, by, bw * odds, 12);
    g.fillStyle(0xffffff, 0.35); g.fillRect(bx, by, bw * odds, 4);
    this.text('odds', 15, '#fff3cf', { stroke: 4, x: 0 }).setText(`CONVICTION ${Math.round(odds * 100)}%`).setPosition(bx + bw + 14, by + 6);
    this.text('hurt', 12, '#ff9aa8', { stroke: 4, x: 1 }).setText(`YOUR WOUNDS +${Math.round((c.wounds * WEIGHT_WOUNDS / (CASE_SURE - CASE_FLOOR)) * 100)}%`).setPosition(bx - 14, by + 6);

    c.items.forEach((it, i) => {
      const r = L.card(i, c.items.length);
      const on = c.picked.has(it.slot);
      const hot = this.hover === i;
      const y = r.y + slide - (on ? 12 : hot ? 5 : 0);
      g.fillStyle(0x000000, 0.45); g.fillRoundedRect(r.x + 3, y + 5, r.w, r.h, 8);
      g.fillStyle(it.blue ? col(JUS.willDeep) : 0x3a2a1c, 1); g.fillRoundedRect(r.x, y, r.w, r.h, 8);
      g.fillStyle(it.blue ? shadeLight(col(JUS.willDeep), 0.12) : 0x4b3826, 1); g.fillRoundedRect(r.x + 4, y + 4, r.w - 8, r.h * 0.5, 6);
      g.lineStyle(on ? 4 : 2, on ? 0xffffff : hot ? col(JUS.bright) : it.blue ? col(JUS.will) : col(JUS.bronze), 1);
      g.strokeRoundedRect(r.x, y, r.w, r.h, 8);
      drawExhibit(g, col, r.x + 38, y + 44, 23, it, this.t + i);
      this.text(`ic${i}`, 26, '#ffffff').setText(it.icon).setPosition(r.x + 38, y + 47);
      this.text(`nm${i}`, 14, '#fff3cf', { x: 0, wrap: r.w - 78 }).setAlign('left').setText(it.name).setPosition(r.x + 70, y + 40);
      this.text(`ef${i}`, 12, it.blue ? '#a8ccff' : '#d8c9a4', { font: FONT_UI, wrap: r.w - 16 }).setText(EVIDENCE_KINDS[it.kind].text).setPosition(r.x + r.w / 2, y + 92);
      if (mine) {
        g.fillStyle(0x120a06, 1); g.fillCircle(r.x + r.w - 14, y + 14, 10);
        this.text(`ky${i}`, 12, '#f0d68a').setText(String(i + 1)).setPosition(r.x + r.w - 14, y + 14);
      }
    });

    if (!mine) {
      this.text('wait', 15, '#f0d68a', { stroke: 4 }).setText('THE PROSECUTION CHOOSES ITS EVIDENCE').setPosition(cx, bottom - 18 + slide);
      return;
    }
    const b = L.go;
    const y = b.y + slide;
    const armed = c.picked.size > 0;
    g.fillStyle(0x000000, 0.5); g.fillRoundedRect(b.x + 3, y + 5, b.w, b.h, 10);
    g.fillStyle(this.hoverGo ? 0xe8384c : armed ? 0xc0202f : 0x5a2a2e, 1); g.fillRoundedRect(b.x, y, b.w, b.h, 10);
    g.fillStyle(0xffffff, 0.18); g.fillRoundedRect(b.x + 4, y + 4, b.w - 8, b.h * 0.4, 7);
    g.lineStyle(3, col(JUS.bright), armed ? 1 : 0.5); g.strokeRoundedRect(b.x, y, b.w, b.h, 10);
    this.text('go', 24, '#ffffff', { stroke: 5 }).setText('PRESENT').setPosition(b.x + b.w / 2, y + 30);
    this.text('goq', 12, '#ffd0d4').setText(armed ? 'Q' : 'Q: ALL OF IT').setPosition(b.x + b.w / 2, y + 57);
    if (c.phase === 'choose') {
      const left = Phaser.Math.Clamp(1 - at / CHOOSE_MS, 0, 1);
      g.fillStyle(left < 0.3 ? 0xff5a5a : col(JUS.pale), 1); g.fillRect(b.x, y + b.h + 8, b.w * left, 4);
    }
  }

  /** One exhibit thrown across the whole screen, with the room falling away behind it. */
  private drawShown(g: Phaser.GameObjects.Graphics, col: JusticeColorFn, L: ReturnType<JusticeCourt['layout']>, it: Exhibit, at: number): void {
    const { cx, cy, v } = L;
    const k = Math.min(1, at / 130);
    const y = cy + 184;
    const c0 = it.blue ? col(JUS.will) : 0xc0202f;
    g.fillStyle(it.blue ? col(JUS.willDeep) : 0x4a0a12, 0.95);
    g.fillRect(v.x - 4, y - 92 * k, v.width + 8, 184 * k);
    // Speed lines.
    for (let i = 0; i < 26; i++) {
      const ly = y - 86 * k + ((i * 53) % 172) * k;
      const lx = v.x + (((i * 131 + this.t * 2600 * (0.6 + (i % 5) * 0.14)) % (v.width + 260)) - 200);
      g.fillStyle(i % 3 ? c0 : col(JUS.pale), 0.55);
      g.fillRect(lx, ly, 120 + (i % 4) * 46, 2 + (i % 3));
    }
    g.fillStyle(col(JUS.bright), 1);
    g.fillRect(v.x - 4, y - 92 * k - 3, v.width + 8, 4);
    g.fillRect(v.x - 4, y + 92 * k - 1, v.width + 8, 4);
    const s = 1 + (1 - k) * 1.6;
    drawExhibit(g, col, cx - 170, y, 58 * s, it, this.t);
    this.text('bigi', 72, '#ffffff').setText(it.icon).setPosition(cx - 170, y + 7).setScale(s);
    this.text('bign', 40, '#ffffff', { stroke: 8, x: 0, wrap: 420 }).setAlign('left').setText(it.name.toUpperCase()).setPosition(cx - 84 + (1 - k) * 200, y - 6);
    this.text('bige', 16, it.blue ? '#a8ccff' : '#ffd0a0', { stroke: 4, x: 0 }).setText(EVIDENCE_KINDS[it.kind].text).setPosition(cx - 82 + (1 - k) * 200, y + 62);
    if (at < 90) { g.fillStyle(0xffffff, 0.75 * (1 - at / 90)); g.fillRect(v.x - 4, v.y - 4, v.width + 8, v.height + 8); }
  }

  private drawVerdict(g: Phaser.GameObjects.Graphics, L: ReturnType<JusticeCourt['layout']>, c: CourtCase, at: number, col: JusticeColorFn): void {
    const { cx, cy, v } = L;
    const y = cy + 184;
    const k = Math.min(1, at / 150);
    const s = 1 + (1 - easeOut(k)) * 2.4;
    g.fillStyle(0x120a06, 0.9 * k); g.fillRect(v.x - 4, y - 74, v.width + 8, 148);
    g.fillStyle(c.guilty ? col(JUS.gold) : 0x8a9aa8, k);
    g.fillRect(v.x - 4, y - 76, v.width + 8, 4); g.fillRect(v.x - 4, y + 72, v.width + 8, 4);
    this.text('verdict', 88, c.guilty ? '#ffd24a' : '#c8d4de', { stroke: 14 })
      .setText(c.guilty ? 'GUILTY' : 'NOT GUILTY').setPosition(cx, y).setScale(s).setAlpha(k).setRotation(-0.03);
    if (c.guilty) {
      for (let i = 0; i < 34; i++) {
        const p = Math.min(1, at / 1100) * (0.6 + (i % 5) * 0.1);
        const a = (i / 34) * TAU;
        const d = 120 + 420 * easeOut(p);
        g.fillStyle(i % 3 ? col(JUS.bright) : 0xffffff, 1 - p);
        g.fillCircle(cx + Math.cos(a) * d, y + Math.sin(a) * d * 0.5 + p * p * 90, 4 - p * 2);
      }
    }
    if (at < 110) { g.fillStyle(0xffffff, 0.9 * (1 - at / 110)); g.fillRect(v.x - 4, v.y - 4, v.width + 8, v.height + 8); }
  }
}
