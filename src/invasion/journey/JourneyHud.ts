import Phaser from 'phaser';
import { Sfx } from '../../audio';
import { mixC } from '../../isles/art/IsleArt';
import { NAV_W } from './JourneyNav';
import type { JourneyDef, NoteDef } from './JourneyTypes';

const HEAD = '"Arial Black", "Segoe UI Black", Impact, sans-serif';
const BODY = '"Segoe UI", "Helvetica Neue", Arial, sans-serif';
const HAND = '"Comic Sans MS", "Segoe Print", cursive';
/** Laid out as if the room were 960×640, then drawn that much bigger, so the words keep their size when the camera stands back. */
const W = 960, H = 640, UP = NAV_W / W;

/** The words of a journey: the objective plate, who is talking, what a note says, the title cards. */
export class JourneyHud {
  private g: Phaser.GameObjects.Graphics;
  private goal: Phaser.GameObjects.Text;
  private count: Phaser.GameObjects.Text;
  private route: Phaser.GameObjects.Text;
  private talk: Phaser.GameObjects.Text;
  private talkWho: Phaser.GameObjects.Text;
  private prompt: Phaser.GameObjects.Text;
  private noteTitle: Phaser.GameObjects.Text;
  private noteText: Phaser.GameObjects.Text;
  private cover: Phaser.GameObjects.Rectangle;
  private title: Phaser.GameObjects.Text;
  private sub: Phaser.GameObjects.Text;
  private queue: { who?: string; text: string }[] = [];
  private talkUntil = 0;
  private noteK = 0;
  private note: NoteDef | null = null;
  private fade = 1;
  private fadeTo = 1;
  private cardUntil = 0;
  private goalText = '';
  /** Where the talk strip sits: 0 along the bottom, 1 under the goal, out of the player's way. */
  private talkUp = 0;
  private popAt = 0;
  private big: Phaser.GameObjects.Text;
  private dial: Phaser.GameObjects.Text;
  private sheet: Phaser.GameObjects.Container;
  private over: Phaser.GameObjects.Container;
  private readonly hue: number;
  private readonly pale: string;

  constructor(private scene: Phaser.Scene, private journey: JourneyDef) {
    const text = (x: number, y: number, size: number, font: string, color: string, depth = 26): Phaser.GameObjects.Text =>
      scene.add.text(x, y, '', { fontSize: `${size}px`, fontFamily: font, color, stroke: '#0a0608', strokeThickness: size > 13 ? 4 : 3 }).setOrigin(0.5).setDepth(depth);
    this.hue = journey.color;
    this.pale = `#${mixC(journey.color, 0xffffff, 0.45).toString(16).padStart(6, '0')}`;
    this.g = scene.add.graphics().setDepth(25);
    this.goal = text(W / 2, 51, 14, HEAD, '#ffe9c0');
    this.count = text(W / 2, 51, 13, HEAD, this.pale).setOrigin(0, 0.5);
    this.route = text(16, 62, 10, HEAD, '#c8a890').setOrigin(0, 0.5);
    this.dial = text(16, 101, 9, HEAD, '#ffffff').setOrigin(0, 0.5);
    this.talkWho = text(W / 2, 528, 12, HEAD, this.pale);
    this.talk = text(W / 2, 552, 15, BODY, '#fff6e8').setFontStyle('bold').setWordWrapWidth(640).setAlign('center');
    this.prompt = text(0, 0, 13, HEAD, '#ffffff', 27);
    this.noteTitle = text(W / 2, 0, 13, HEAD, '#5a2a18', 28).setStroke('#000000', 0);
    this.noteText = text(W / 2, 0, 15, HAND, '#33241a', 28).setStroke('#000000', 0).setWordWrapWidth(400).setAlign('center').setLineSpacing(3);
    this.big = text(W / 2, 118, 42, HEAD, '#ffffff', 27);
    this.cover = scene.add.rectangle(W / 2, H / 2, W, H, 0x050304, 1).setDepth(40);
    this.title = text(W / 2, H / 2 - 12, 38, HEAD, '#ffe2b8', 41);
    this.sub = text(W / 2, H / 2 + 30, 15, BODY, '#d8b8a0', 41).setWordWrapWidth(620).setAlign('center').setLineSpacing(8);
    this.sheet = scene.add.container(0, 0, [this.g, this.goal, this.count, this.route, this.dial, this.talkWho, this.talk, this.noteTitle, this.noteText, this.prompt, this.big]).setScale(UP).setDepth(25);
    this.over = scene.add.container(0, 0, [this.cover, this.title, this.sub]).setScale(UP).setDepth(40);
  }

  destroy(): void {
    this.sheet.destroy(); this.over.destroy();
  }

  /** A line of talk. They queue, so nobody talks over anybody. */
  say(text: string, who?: string): void { this.queue.push({ who, text }); }

  /** Black, with words, for a while; then the screen comes up. */
  card(title: string, sub: string, ms: number, time: number): void {
    this.fade = 1; this.fadeTo = 1;
    this.title.setText(title); this.sub.setText(sub);
    this.sub.setY(title ? H / 2 + 34 + this.sub.height / 2 - 9 : H / 2);
    this.cardUntil = time + ms;
    this.queue = []; this.talkUntil = 0;
  }

  /** To black, and stay there. */
  leave(): void { this.fadeTo = 1; this.cardUntil = Infinity; this.title.setText(''); this.sub.setText(''); }

  update(time: number, delta: number, v: {
    goal: string; done: number; total: number; progress: number; secs: number; urgent: boolean;
    section: number; sectionName: string; retries: number;
    /** The isle's own rule, as a dial. */
    gauge: { label: string; k: number; color: number; urgent?: boolean } | null;
    note: NoteDef | null; prompt: { x: number; y: number; text: string; k: number } | null;
    /** The player is down where the talk strip would be. */
    low: boolean;
  }): void {
    const g = this.g, t = time / 1000;
    g.clear();
    if (time >= this.cardUntil) { this.fadeTo = 0; }
    this.fade += (this.fadeTo - this.fade) * Math.min(1, delta / (this.fadeTo ? 110 : 260));
    if (this.fade < 0.01) this.fade = 0;
    this.cover.setAlpha(this.fade); this.title.setAlpha(this.fade); this.sub.setAlpha(this.fade);

    // ── What to do ──
    if (v.goal !== this.goalText) { this.goalText = v.goal; this.popAt = time; if (v.goal) Sfx.play('ui-open', { volume: 0.5 }); }
    const pop = Math.max(0, 1 - (time - this.popAt) / 900);
    this.goal.setText(v.goal).setVisible(!!v.goal).setScale(1 + pop * 0.12).setColor(pop > 0 ? '#ffffff' : '#ffe9c0');
    const secs = v.secs >= 0 ? `${Math.floor(v.secs / 60)}:${String(Math.floor(v.secs % 60)).padStart(2, '0')}` : '';
    const right = secs || (v.total > 1 ? `${v.done} / ${v.total}` : '');
    this.count.setText(right).setVisible(!!v.goal && !!right).setColor(v.urgent ? '#ff6a4a' : this.pale);
    if (v.goal) {
      const gw = this.goal.width, cw = right ? this.count.width + 14 : 0, w = gw + cw + 40, x = W / 2 - w / 2;
      this.goal.setX(x + 20 + gw / 2); this.count.setX(x + 20 + gw + 14);
      g.fillStyle(0x0c0708, 0.82); g.fillRoundedRect(x, 37, w, 30, 5);
      g.lineStyle(1.5, v.urgent ? 0xff5a3a : mixC(this.hue, 0x201820, 0.3), 0.9); g.strokeRoundedRect(x, 37, w, 30, 5);
      if (v.progress >= 0) { g.fillStyle(0x2a1814, 1); g.fillRect(x + 6, 63, w - 12, 3); g.fillStyle(v.urgent ? 0xff6a3a : mixC(this.hue, 0xffffff, 0.25), 1); g.fillRect(x + 6, 63, (w - 12) * Math.min(1, v.progress), 3); }
    }

    // ── How far down ──
    const n = this.journey.sections.length;
    for (let i = 0; i < n; i++) {
      const x = 22 + i * 17, here = i === v.section;
      if (i) { g.lineStyle(2, i <= v.section ? this.hue : 0x4a4244, 1); g.lineBetween(x - 13, 82, x - 4, 82); }
      g.fillStyle(0x0c0708, 1); g.fillCircle(x, 82, here ? 6.6 : 5); g.fillStyle(i < v.section ? this.hue : here ? 0xfff0c0 : 0x4a4244, 1); g.fillCircle(x, 82, here ? 4.4 + Math.sin(t * 4) * 0.7 : 3.2);
    }
    this.route.setText(`${v.sectionName.toUpperCase()}   ${'♥'.repeat(v.retries)}${'♡'.repeat(Math.max(0, 2 - v.retries))}`);

    // ── What this isle does to you ──
    this.dial.setVisible(!!v.gauge && !!v.goal);
    if (v.gauge && v.goal) {
      const q = v.gauge, w = 132, on = q.urgent ? 0.65 + 0.35 * Math.sin(t * 9) : 1;
      this.dial.setText(q.label).setColor(q.urgent ? '#ffffff' : '#e8e0d8');
      g.fillStyle(0x0c0708, 0.8); g.fillRoundedRect(12, 93, w + 8, 24, 4);
      g.fillStyle(0x241c20, 1); g.fillRect(16, 109, w, 4); g.fillStyle(q.color, on); g.fillRect(16, 109, w * Math.max(0, Math.min(1, q.k)), 4);
    }

    // ── Who is talking ──
    if (time >= this.talkUntil) {
      const l = this.fade < 0.5 ? this.queue.shift() : undefined;
      if (l) { this.talk.setText(l.text); this.talkWho.setText(l.who ? l.who.toUpperCase() : ''); this.talkUntil = time + 1500 + l.text.length * 47; if (l.who) Sfx.play('ui-type', { volume: 0.5 }); }
      else { this.talk.setText(''); this.talkWho.setText(''); }
    }
    this.talkUp += ((v.low && !v.note ? 1 : 0) - this.talkUp) * Math.min(1, delta / 90);
    if (this.talk.text) {
      const w = Math.max(this.talk.width, this.talkWho.width) + 44, h = this.talk.height + (this.talkWho.text ? 24 : 10), y = 576 - h + (72 - (576 - h)) * this.talkUp;
      this.talk.setY(y + h - 5 - this.talk.height / 2); this.talkWho.setY(y + 12);
      g.fillStyle(0x0a0608, 0.76); g.fillRoundedRect(W / 2 - w / 2, y, w, h, 7);
      if (this.talkWho.text) { g.fillStyle(this.hue, 0.9); g.fillRect(W / 2 - w / 2, y + 6, 3, h - 12); }
    }

    // ── What it says ──
    if (v.note && v.note !== this.note) { this.note = v.note; this.noteTitle.setText(v.note.title); this.noteText.setText(v.note.text); Sfx.play('ui-page', { volume: 0.7 }); }
    this.noteK += ((v.note ? 1 : 0) - this.noteK) * Math.min(1, delta / 110);
    const nk = this.noteK;
    this.noteTitle.setVisible(nk > 0.02).setAlpha(nk); this.noteText.setVisible(nk > 0.02).setAlpha(nk);
    if (nk > 0.02) {
      const h = this.noteText.height + 54, y = 92 - (1 - nk) * 24;
      g.fillStyle(0x1a100a, 0.6 * nk); g.fillRoundedRect(W / 2 - 227, y + 5, 460, h, 4);
      g.fillStyle(0xe8d6ac, 0.97 * nk); g.fillRect(W / 2 - 230, y, 460, h); g.fillStyle(0xc8b080, 0.6 * nk); g.fillRect(W / 2 - 230, y, 460, 4); g.fillRect(W / 2 - 230, y + h - 4, 460, 4);
      g.fillStyle(0xb89868, 0.35 * nk); g.fillEllipse(W / 2 + 160, y + h - 22, 70, 30);
      this.noteTitle.setY(y + 19); this.noteText.setY(y + 34 + this.noteText.height / 2);
    } else if (!v.note) this.note = null;

    // ── What E would do ──
    this.prompt.setVisible(!!v.prompt && this.fade < 0.4);
    if (v.prompt && this.fade < 0.4) {
      const p = v.prompt;
      this.prompt.setText(p.text);
      const w = this.prompt.width + 40, x = Phaser.Math.Clamp(p.x / UP, w / 2 + 8, W - w / 2 - 8), y = Math.max(86, p.y / UP);
      g.fillStyle(0x0c0708, 0.86); g.fillRoundedRect(x - w / 2, y - 12, w, 24, 6);
      g.fillStyle(0xffe2a8, 1); g.fillRoundedRect(x - w / 2 + 5, y - 8, 17, 16, 3); g.lineStyle(2, 0x1a0c08, 1);
      const kx = x - w / 2 + 10.5; g.lineBetween(kx, y - 4.5, kx, y + 4.5); g.lineBetween(kx, y - 4, kx + 6, y - 4); g.lineBetween(kx, y, kx + 5, y); g.lineBetween(kx, y + 4, kx + 6, y + 4);
      if (p.k > 0) { g.fillStyle(0xffb040, 1); g.fillRect(x - w / 2 + 4, y + 9.5, (w - 8) * Math.min(1, p.k), 2.5); }
      this.prompt.setPosition(x + 10, y);
    }

    // ── The last ten seconds ──
    const last = v.secs >= 0 && v.secs <= 10 && v.urgent;
    this.big.setVisible(last);
    if (last) { const s = String(Math.ceil(v.secs)); if (s !== this.big.text) { this.big.setText(s); Sfx.play('countdown-tick', { volume: 0.6 }); } this.big.setScale(1 + (v.secs % 1) * 0.3).setAlpha(0.45 + (v.secs % 1) * 0.5); }
  }
}
