import Phaser from 'phaser';
import { Sfx } from '../audio';
import { TownWalker } from '../campaign/town/TownWalker';
import { FONT_DISPLAY, mix } from '../ui';
import { getBot } from './HubBots';
import { drawGoods, goodsColor, goodsName, hasOnlyOne } from './HubGoods';
import { crowdOf, GOING_ONCE, GOING_TWICE, limitOf, lotSeller, moodOf, nextBid } from './HubLots';
import { BLOCK } from './HubMap';
import { Hub } from './HubNet';
import type { Lot } from './HubTypes';

/** The auction block: how it looks, the lot on it, the board behind, and what everybody there says as the bidding goes. */

type G = Phaser.GameObjects.Graphics;
const WOOD = 0x7a5638, RED = 0xa32c3c, GOLD = 0xffd27a;
const { x: BX, y: BY, w: BW, d: BD } = BLOCK, L = BX - BW / 2, R = BX + BW / 2, BACK = BY - BD;
/** The board hangs right of the middle, clear of what the auctioneer says. */
const SX = BX + 42;
const say = (n: number): string => n.toLocaleString('en-US');

/** The key the auctioneer's speech bubble goes by. */
export const AUCTIONEER = 'auctioneer';
export const AUCTIONEER_AT = { x: BX - 106, y: BY - 34 };

function drawBack(g: G): void {
  const top = BACK - 128;
  g.fillStyle(0x000000, 0.25); g.fillEllipse(BX, BACK + 4, BW + 40, 22);
  // Curtain, gathered in folds and lit from above.
  const n = 22, fw = (BW - 16) / n;
  for (let i = 0; i < n; i++) {
    const x = L + 8 + i * fw, k = 0.5 + 0.5 * Math.sin(i * 1.7);
    g.fillStyle(mix(RED, 0x240610, 0.2 + k * 0.36), 1); g.fillRect(x, top + 10, fw + 0.6, 122);
    g.fillStyle(mix(RED, 0xffffff, 0.16), 0.5 * (1 - k)); g.fillRect(x + fw * 0.2, top + 14, fw * 0.26, 112);
  }
  // Posts, with a ball on each.
  for (const x of [L, R]) {
    g.fillStyle(0x3a2617, 1); g.fillRect(x - 7, top - 4, 14, 134); g.fillStyle(WOOD, 1); g.fillRect(x - 6, top - 4, 9, 134); g.fillStyle(0xa67c52, 1); g.fillRect(x - 6, top - 4, 3, 134);
    g.fillStyle(0x8a5a1c, 1); g.fillCircle(x, top - 10, 9); g.fillStyle(GOLD, 1); g.fillCircle(x - 1, top - 11, 7.5); g.fillStyle(0xffffff, 0.7); g.fillCircle(x - 3.5, top - 14, 2.2);
  }
  // Swags along the rail.
  const m = 6, sw = (BW - 14) / m;
  for (let i = 0; i < m; i++) {
    const x = L + 7 + sw * (i + 0.5);
    g.fillStyle(mix(RED, 0x000000, 0.35), 1); g.fillEllipse(x, top + 12, sw, 42); g.fillStyle(mix(RED, 0xffffff, 0.08), 1); g.fillEllipse(x, top + 9, sw - 3, 36); g.fillStyle(mix(RED, 0x000000, 0.18), 1); g.fillEllipse(x, top + 5, sw - 12, 24);
    g.lineStyle(2, GOLD, 0.9); g.beginPath(); g.arc(x, top + 4, sw * 0.47, 0.35, Math.PI - 0.35); g.strokePath();
  }
  for (let i = 1; i < m; i++) { const x = L + 7 + sw * i; g.fillStyle(GOLD, 1); g.fillCircle(x, top + 12, 3.4); g.fillTriangle(x - 3.5, top + 28, x + 3.5, top + 28, x, top + 13); }
  g.fillStyle(0x3a2617, 1); g.fillRect(L - 4, top - 6, BW + 8, 14); g.fillStyle(WOOD, 1); g.fillRect(L - 4, top - 6, BW + 8, 10); g.fillStyle(0xa67c52, 1); g.fillRect(L - 4, top - 6, BW + 8, 3);
}

function drawDeck(g: G): void {
  g.fillStyle(0x000000, 0.32); g.fillEllipse(BX, BY + 22, BW + 46, 30);
  g.fillStyle(0x6b4a2f, 1); g.fillRect(L - 8, BACK, BW + 16, BD);
  for (let i = 0; i < 7; i++) {
    const y = BACK + i * 12; g.fillStyle(i % 2 ? 0x8a6342 : 0x80593a, 1); g.fillRect(L - 8, y, BW + 16, 11.2);
    for (let k = 0; k < 4; k++) { const x = L + ((i * 53 + k * 79) % BW); g.fillStyle(0x4a3322, 0.6); g.fillRect(x, y, 1.4, 11); g.fillCircle(x - 4, y + 5, 0.9); g.fillCircle(x + 5, y + 5, 0.9); }
  }
  // A carpet down the middle, and the face of the block.
  g.fillStyle(mix(RED, 0x000000, 0.25), 1); g.fillRect(BX - 44, BACK + 8, 88, BD - 8); g.lineStyle(2, GOLD, 0.8); g.lineBetween(BX - 39, BACK + 8, BX - 39, BY); g.lineBetween(BX + 39, BACK + 8, BX + 39, BY);
  g.fillStyle(0xc99b6a, 1); g.fillRect(L - 10, BY - 2, BW + 20, 5); g.fillStyle(0x4f3622, 1); g.fillRect(L - 8, BY + 3, BW + 16, 20);
  for (let x = L - 8; x < R; x += 34) { g.fillStyle(0x3a2617, 1); g.fillRect(x, BY + 3, 2, 20); g.fillStyle(0xffffff, 0.05); g.fillRect(x + 2, BY + 3, 13, 20); }
  g.fillStyle(mix(RED, 0x000000, 0.1), 1); g.fillRect(BX - 44, BY + 3, 88, 20); g.fillStyle(GOLD, 1); g.fillRect(BX - 44, BY + 20, 88, 2.5);
}

/** The auctioneer's desk, and the stand the lot goes on. */
function drawDesk(g: G): void {
  const { x, y } = AUCTIONEER_AT, f = y + 24;
  g.fillStyle(0x000000, 0.3); g.fillEllipse(x, f + 2, 60, 12);
  g.fillStyle(0x3f2a1a, 1); g.fillRect(x - 22, f - 20, 44, 21); g.fillStyle(0x5d402a, 1); g.fillRect(x - 20, f - 18, 40, 17); g.lineStyle(1.5, GOLD, 0.8); g.strokeRect(x - 15, f - 16, 30, 13);
  // A hammer, in gold.
  g.fillStyle(GOLD, 1); g.fillRect(x - 6, f - 14, 10, 4); g.fillRect(x - 2, f - 11, 2.4, 6);
  g.fillStyle(0x8a6342, 1); g.fillPoints([new Phaser.Math.Vector2(x - 26, f - 19), new Phaser.Math.Vector2(x + 26, f - 19), new Phaser.Math.Vector2(x + 22, f - 24), new Phaser.Math.Vector2(x - 22, f - 24)], true, true);
}
function drawStand(g: G): void {
  const x = BX, y = BY - 26;
  g.fillStyle(0x000000, 0.3); g.fillEllipse(x, y + 2, 58, 14);
  g.fillStyle(0x5d566e, 1); g.fillEllipse(x, y - 1, 48, 13); g.fillStyle(0x857c9a, 1); g.fillEllipse(x, y - 4, 44, 11); g.fillStyle(0x6d6582, 1); g.fillRect(x - 13, y - 26, 26, 22); g.fillStyle(0xa79dbb, 1); g.fillRect(x - 13, y - 26, 7, 22);
  g.fillStyle(0xb1a8c4, 1); g.fillEllipse(x, y - 28, 42, 12); g.fillStyle(mix(RED, 0xffffff, 0.1), 1); g.fillEllipse(x, y - 30, 36, 9);
}

export function buildAuction(at: (y: number) => G): void {
  drawBack(at(BACK));
  drawDeck(at(BACK + 0.5));
  drawDesk(at(AUCTIONEER_AT.y + 24));
  drawStand(at(BY - 26));
}

const WAR = ['{p}!', 'Not today. {p}!', '{p}. It is mine.', 'You again? {p}!', '{p}, and I have more.'];
const DONE = ['Too rich for me.', 'Have it, then.', 'Next time.'];

export class AuctionStage {
  private g: G;
  private hammer: G;
  private board: G;
  private title: Phaser.GameObjects.Text;
  private money: Phaser.GameObjects.Text;
  private under: Phaser.GameObjects.Text;
  private keeper: TownWalker;
  private was: { id: string; c: number; end: string; b: string } | null = null;
  private drawn = '';
  private called = 0;
  private spokeAt = 0;
  private duel = 0;
  private lastTwo: string[] = [];
  private bangAt = -9999;

  constructor(private scene: Phaser.Scene, private speak: (who: string, s: string) => void) {
    const text = (y: number, size: number, c: string): Phaser.GameObjects.Text => scene.add.text(SX, y, '', { fontFamily: FONT_DISPLAY, fontSize: `${size}px`, color: c, align: 'center' }).setOrigin(0.5).setDepth(BACK + 0.4);
    this.board = scene.add.graphics().setDepth(BACK + 0.3);
    this.title = text(BACK - 82, 13, '#f3e8cf');
    this.money = text(BACK - 60, 19, '#ffd98a');
    this.under = text(BACK - 40, 11, '#cdbfe0');
    this.g = scene.add.graphics().setDepth(BY - 25);
    this.hammer = scene.add.graphics().setDepth(AUCTIONEER_AT.y + 25);
    this.keeper = new TownWalker(scene, 'gold', AUCTIONEER_AT.x, AUCTIONEER_AT.y, { bare: true });
    // A lot already going when you walk in is old news.
    const l = Hub.lot;
    if (l) this.was = { id: l.id, c: l.c, end: l.end, b: l.b };
  }

  update(time: number, delta: number): void {
    const l = Hub.lot, now = Hub.now, cam = this.scene.cameras.main;
    const seen = BX > cam.scrollX - 220 && BX < cam.scrollX + 1180 && BY > cam.scrollY - 80 && BACK - 140 < cam.scrollY + 640;
    this.news(l, now, time, seen);
    if (!seen) return;
    this.keeper.update(delta, AUCTIONEER_AT.x, AUCTIONEER_AT.y, false, l && !l.end ? 0.5 : Math.PI / 2);
    this.showBoard(l, now, time);
    const { g } = this, s = time / 1000, y = BY - 78 + Math.sin(s * 1.8) * 3;
    g.clear();
    if (l && l.end !== 'none') {
      const c = goodsColor(l.it.id), k = Math.min(1, Math.max(0, (now - l.at) / 500));
      for (let i = 3; i > 0; i--) { g.fillStyle(hasOnlyOne(l.it.id) ? 0xffe6a8 : c, 0.07); g.fillCircle(BX, y, 15 + i * 9); }
      for (let i = 0; i < 6; i++) { const a = s * 0.7 + i * 1.047; g.fillStyle(0xfff2c8, 0.5 + 0.4 * Math.sin(s * 4 + i)); g.fillCircle(BX + Math.cos(a) * 32, y + Math.sin(a) * 11, 1.5); }
      drawGoods(g, l.it.id, BX, y, 20 * k, l.it.asc > 0);
    }
    // The hammer: raised as the time runs out, down when it has.
    const h = this.hammer, since = time - this.bangAt, left = l && !l.end ? l.ends - now : 9e9, up = since < 160 ? 0.5 - since / 160 : left < GOING_ONCE ? 0.9 : 0.35;
    const hx = AUCTIONEER_AT.x + 13, hy = AUCTIONEER_AT.y - 16, a = -Math.PI / 2 + (1 - up) * 1.1, ex = hx + Math.cos(a) * 17, ey = hy + Math.sin(a) * 17, nx = -Math.sin(a), ny = Math.cos(a);
    h.clear();
    h.lineStyle(3.5, 0x4a3322, 1); h.lineBetween(hx, hy, ex, ey); h.lineStyle(10, 0x5d402a, 1); h.lineBetween(ex - nx * 8, ey - ny * 8, ex + nx * 8, ey + ny * 8); h.lineStyle(10, GOLD, 1); h.lineBetween(ex - nx * 1.5, ey - ny * 1.5, ex + nx * 1.5, ey + ny * 1.5);
    if (since < 420) { const q = since / 420; h.lineStyle(3 * (1 - q) + 0.5, 0xfff2c8, 1 - q); h.strokeEllipse(hx + 16, hy + 2, 12 + q * 44, 6 + q * 18); }
  }

  private showBoard(l: Lot | null, now: number, time: number): void {
    const left = l && !l.end ? Math.max(0, Math.ceil((l.ends - now) / 1000)) : 0, hot = left > 0 && left <= 6;
    const sig = l ? `${l.id}|${l.c}|${l.end}|${left}|${hot && Math.floor(time / 220) % 2}` : '';
    if (sig === this.drawn && this.title.text) return;
    this.drawn = sig;
    const b = this.board, top = BACK - 100;
    b.clear();
    b.fillStyle(0x3a2617, 1); b.fillRoundedRect(SX - 94, top - 4, 188, 78, 7); b.fillStyle(0x17131f, 1); b.fillRoundedRect(SX - 89, top + 1, 178, 68, 5); b.lineStyle(1.5, hot && Math.floor(time / 220) % 2 ? 0xff6a4a : GOLD, 0.8); b.strokeRoundedRect(SX - 89, top + 1, 178, 68, 5);
    if (l && !l.end) { const k = Phaser.Math.Clamp((l.ends - now) / 11_000, 0, 1); b.fillStyle(0x2c2438, 1); b.fillRect(SX - 82, top + 63, 164, 3); b.fillStyle(hot ? 0xff6a4a : GOLD, 1); b.fillRect(SX - 82, top + 63, 164 * k, 3); }
    this.title.setText(l ? goodsName(l.it.id) : 'THE AUCTION');
    this.title.setScale(Math.min(1, 168 / Math.max(1, this.title.width)));
    this.money.setText(!l ? 'NOTHING UP' : l.end === 'none' ? 'NOT SOLD' : l.b ? say(l.p) : `FROM ${say(l.it.price)}`);
    this.under.setScale(1);
    this.under.setText(!l ? 'Put up something of yours' : l.end === 'sold' ? `Sold to ${l.bn}` : l.end ? `Back to ${lotSeller(l)}` : `${l.b ? l.bn : `Selling: ${lotSeller(l)}`}   ·   ${left}s`);
    this.under.setScale(Math.min(1, 168 / Math.max(1, this.under.width)));
  }

  // ── What is said ─────────────────────────────────────────────────────

  private news(l: Lot | null, now: number, time: number, seen: boolean): void {
    const was = this.was;
    this.was = l && { id: l.id, c: l.c, end: l.end, b: l.b };
    if (!l) return;
    const call = (s: string): void => { this.speak(AUCTIONEER, s); this.spokeAt = time; };
    if (was?.id !== l.id) {
      this.called = 0; this.duel = 0; this.lastTwo = [];
      call(`${goodsName(l.it.id)}, from ${lotSeller(l)}. Who will give me ${say(l.it.price)}?`);
    }
    if (l.b && (was?.id !== l.id || l.c !== was.c)) {
      this.called = 0;
      // The same two, over and over.
      this.duel = this.lastTwo[1] === l.b ? this.duel + 1 : 0;
      this.lastTwo = [l.b, this.lastTwo[0] ?? ''];
      const heated = this.duel >= 2 && !!getBot(l.b), line = heated ? WAR[(l.c + l.p) % WAR.length] : '{p}!';
      this.speak(l.b, line.replace('{p}', say(l.p)));
      if (seen) Sfx.play('ui-click', { volume: 0.6 });
      if (time - this.spokeAt > 5200) call(heated ? `${say(l.p)} with ${l.bn}. Neither will let it go!` : `${say(l.p)} from ${l.bn}. Do I hear ${say(nextBid(l))}?`);
    }
    if (l.end) {
      if (was?.id !== l.id || was.end) return;
      this.bangAt = time;
      if (seen) Sfx.play('drum-hit', { volume: 0.8 });
      call(l.end === 'sold' ? `Sold to ${l.bn} for ${say(l.p)}!` : `No takers. Back to ${lotSeller(l)}.`);
      const lost = l.end === 'sold' && moodOf(l) === 'war' && crowdOf(l).slice(0, 2).find((b) => b.id !== l.b && limitOf(b, l, now) > l.p * 0.6);
      if (lost) this.scene.time.delayedCall(900, () => this.speak(lost.id, DONE[l.p % DONE.length]));
      return;
    }
    const left = l.ends - now;
    if (left < GOING_TWICE && this.called < 2) { this.called = 2; call('Going twice…'); } else if (left < GOING_ONCE && left >= GOING_TWICE && this.called < 1) { this.called = 1; call('Going once…'); }
  }
}
