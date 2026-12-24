import Phaser from 'phaser';
import type { BagHost } from '../ui/bag/Bag';
import { DEPTH, mix } from '../ui/Theme';
import { Sfx } from '../audio';
import { type CodexEffect, getAbilityCodex, getMasteryCodex } from '../data/AbilityCodex';
import { ELEMENT_DATA_MAP } from '../data/ElementRoster';
import { getElementUpgrades } from '../data/Upgrades';
import { CHAPTERS, type Entry } from './JournalContent';
import { isWritten } from './JournalSave';
import { FADED, HAND, handReady, INK, photoKey, photosReady } from './Ink';

/**
 * The Hunter's Journal: two paper pages, handwriting, and photographs taped in. A photograph opens the real game doing
 * that move (`JournalPreviewScene`), but never in the middle of a fight or an adventure. A red pin opens the full text; a
 * grey one is a combo not landed yet, and only hints at it. Only Fire is written up so far.
 */

const PIC_W = 171, PIC_H = 114, EDGE = 7, CARD_W = PIC_W + EDGE * 2, CARD_H = PIC_H + EDGE + 17;
const RED = '#9a2c14', FAINT = '#b39b74';
const TILT = [-3, 2.2, 2.6, -2, 1.6];

/** Photographs only open where nothing is waiting on you, and where the arena is free to be used. */
function canLook(h: BagHost): boolean {
  const arena = h.scene.scene.get('ArenaScene').sys;
  return (h.place === 'menu' || h.place === 'hub') && !arena.isActive() && !arena.isPaused() && !arena.isSleeping();
}

const CHAPTER = CHAPTERS.fire;
const SPREADS = Math.ceil(CHAPTER.pages.length / 2);
type Box = Phaser.GameObjects.Container;

/** Where the journal is open, and the note being read. Kept while the game runs, so it opens where it was left. */
let spread = 0, reading: Entry | null = null, turning = false;

/** The TAB menu has just been opened: the book is where it was, with nothing in front of it. */
export function openJournal(): void { reading = null; turning = false; }
/** ESC or TAB: put the note down first. True when there was one. */
export function journalBack(): boolean { const had = !!reading; reading = null; return had; }

export function renderHunterJournal(h: BagHost): void {
  const { scene, box } = h, again = (): void => { if (scene.sys.isActive()) h.render(); };
  const ids = CHAPTER.pages.flatMap((p) => p.entries).filter(isWritten).map((e) => e.id);
  turning = false;
  drawPaper(h);
  // Text measured in the wrong hand would be laid out wrong, so the page waits for it.
  if (!handReady(again) || !photosReady(scene, ids, again)) return;

  for (const side of [0, 1] as const) page(h, spread * 2 + side, side);
  if (!canLook(h)) write(h, null, box.x + box.w / 4 + 10, box.y + box.h - 24, 'No time to look at photos now. They open from a menu or the Hub.', 16, FADED, { center: true });
  corner(h, -1); corner(h, 1);
  if (reading) note(h, reading);
}

/** Turn the page forward (1) or back (-1). */
export function turnJournal(h: BagHost, dir: number): void {
  if (turning || reading || !dir || spread + dir < 0 || spread + dir >= SPREADS) return;
  const { scene, box } = h, mid = box.x + box.w / 2, half = box.w / 2, from = dir > 0 ? 1 : 0;
  turning = true;
  const old = spread;
  spread += dir;
  Sfx.play('ui-tab');
  // The leaf lifts off one side showing its old face, and comes down on the other showing its new one.
  const leaf = (side: 0 | 1, index: number): Box => {
    const l = scene.add.container(mid, box.y).setDepth(DEPTH.content + 6), g = scene.add.graphics(), x = side ? 0 : -half;
    paper(g, x, 0, half, box.h);
    const content = page(h, index, side);
    l.add([g, content.setPosition(-mid, -box.y)]);
    const shade = scene.add.rectangle(x, 0, half, box.h, 0x2a1a0c, 1).setOrigin(0).setAlpha(0);
    l.add(shade).setData('shade', shade);
    h.parts.push(l);
    return l;
  };
  // What the leaf uncovers is already there underneath it.
  const under = scene.add.container(0, 0).setDepth(DEPTH.content + 4), ug = scene.add.graphics();
  paper(ug, from ? mid : box.x, box.y, half, box.h);
  under.add([ug, page(h, spread * 2 + from, from)]);
  h.parts.push(under);
  const up = leaf(from, old * 2 + from), down = leaf(from ? 0 : 1, spread * 2 + (from ? 0 : 1)).setScale(0, 1);
  scene.tweens.add({ targets: up, scaleX: 0, duration: 170, ease: 'Sine.easeIn' });
  scene.tweens.add({ targets: up.getData('shade'), alpha: 0.35, duration: 170 });
  (down.getData('shade') as Phaser.GameObjects.Rectangle).setAlpha(0.35);
  scene.tweens.add({ targets: down.getData('shade'), alpha: 0, delay: 170, duration: 190 });
  scene.tweens.add({ targets: down, scaleX: 1, delay: 170, duration: 190, ease: 'Sine.easeOut', onComplete: () => { if (turning && down.active) h.render(); } });
}

/** One page's writing. `side` 0 is the left. Laid out where it belongs, in a container of its own so it can be turned. */
function page(h: BagHost, index: number, side: 0 | 1): Box {
  const { scene, box } = h, half = box.w / 2, p = CHAPTER.pages[index], look = canLook(h);
  const c = scene.add.container(0, 0).setDepth(DEPTH.content);
  h.parts.push(c);
  if (!p) return c;
  const left = box.x + (side ? half + 22 : 40);
  if (p.heading) write(h, c, left + 6, box.y + 10, p.heading, 46, RED, { bold: true });
  if (p.intro) write(h, c, left + 6, box.y + 62, p.intro, 18, INK, { wrap: half - 76 });
  p.entries.forEach((e, i) => {
    const y = box.y + (p.heading ? 138 + i * 162 : 12 + i * 153), n = index * 3 + i, flip = (i + side) % 2 === 1;
    const px = (flip ? left + half - 62 - CARD_W : left) + CARD_W / 2, py = y + CARD_H / 2, tx = flip ? left + 4 : left + CARD_W + 16, wrap = half - 78 - CARD_W;
    if (isWritten(e)) {
      photo(h, c, e, px, py, TILT[n % TILT.length], look);
      write(h, c, tx, y + 4, e.name, 26, INK, { bold: true });
      write(h, c, tx, y + 34, e.key, 18, RED, { bold: true });
      write(h, c, tx, y + 56, e.note, 18, INK, { wrap });
    } else if (e.kind === 'combo') {
      // Nothing here yet but a pin.
      pin(h, c, e, px, py, false);
    } else {
      corners(h, c, px, py);
      write(h, c, tx, y + 34, '?', 40, FAINT, { bold: true });
      write(h, c, tx, y + 84, e.kind === 'upgrade' ? `Not seen yet. Buy the ${e.ref === 'click' ? 'Click' : e.ref.toUpperCase()} upgrade.` : 'Not seen yet. Finish the mastery.', 16, FADED, { wrap });
    }
  });
  return c;
}

function write(h: BagHost, into: Box | null, x: number, y: number, s: string, size: number, color: string, o: { bold?: boolean; wrap?: number; center?: boolean } = {}): Phaser.GameObjects.Text {
  const t = h.scene.add.text(x, y, s, {
    fontSize: `${size}px`, fontFamily: HAND, fontStyle: o.bold ? '700' : '500', color, lineSpacing: -3, padding: { left: 3, right: 9, top: 2, bottom: 2 }, ...(o.wrap ? { wordWrap: { width: o.wrap } } : {}),
  }).setOrigin(o.center ? 0.5 : 0, 0).setDepth(DEPTH.content);
  if (into) into.add(t); else h.parts.push(t);
  return t;
}

/** A pin pushed through the page: red has something to read behind it, grey only a hint. */
function pin(h: BagHost, into: Box, e: Entry, x: number, y: number, red: boolean): void {
  const { scene } = h, g = scene.add.graphics({ x, y }), c = red ? 0xc8281c : 0x8f8f94;
  g.fillStyle(0x2a1a0c, 0.3); g.fillEllipse(5, 9, 18, 8);
  g.fillStyle(0x6f6a64, 1); g.fillTriangle(-1.5, 3, 1.5, 3, 0, 11);
  g.fillStyle(mix(c, 0x000000, 0.35), 1); g.fillCircle(0, 0, 9); g.fillStyle(c, 1); g.fillCircle(-0.6, -0.8, 7.8);
  g.fillStyle(0xffffff, 0.65); g.fillCircle(-3, -3.4, 2.3);
  const hit = scene.add.zone(x, y, 32, 32).setInteractive({ useHandCursor: true });
  hit.on('pointerover', () => { g.setScale(1.25); Sfx.play('ui-hover'); });
  hit.on('pointerout', () => g.setScale(1));
  hit.on('pointerdown', () => { if (turning || reading) return; reading = e; Sfx.play('ui-open'); h.render(); });
  into.add([g, hit]);
}

/** Empty photo corners, where one will go. */
function corners(h: BagHost, into: Box, x: number, y: number): void {
  const g = h.scene.add.graphics({ x, y }), w = CARD_W / 2, t = CARD_H / 2;
  g.fillStyle(0x6a4a2a, 0.35);
  for (const a of [-1, 1]) for (const b of [-1, 1]) g.fillTriangle(a * w, b * t, a * (w - 22), b * t, a * w, b * (t - 22));
  into.add(g);
}

/** The dog-ear at the foot of the book. */
function corner(h: BagHost, dir: -1 | 1): void {
  if (spread + dir < 0 || spread + dir >= SPREADS) return;
  const { scene, box } = h, x = dir > 0 ? box.x + box.w : box.x, y = box.y + box.h, g = scene.add.graphics().setDepth(DEPTH.content + 2);
  const draw = (s: number): void => {
    g.clear();
    g.fillStyle(0x16121c, 1); g.fillTriangle(x, y, x - dir * s, y, x, y - s);
    g.fillStyle(0xd9c698, 1); g.fillTriangle(x - dir * s, y - s, x - dir * s, y, x, y - s);
    g.lineStyle(1, 0x7a5c34, 0.7); g.lineBetween(x - dir * s, y, x, y - s);
  };
  draw(28);
  const hit = scene.add.zone(x - dir * 26, y - 26, 52, 52).setDepth(DEPTH.content + 3).setInteractive({ useHandCursor: true });
  hit.on('pointerover', () => draw(38)); hit.on('pointerout', () => draw(28));
  hit.on('pointerdown', () => turnJournal(h, dir));
  h.parts.push(g, hit);
}

/** What a pin has to say, in full. */
function detailOf(e: Entry): { basics: string; effects: CodexEffect[]; notes: string[] } {
  const el = e.id.split(':')[0];
  let d: { basics?: string; effects: CodexEffect[]; notes?: string[] } | undefined = e.detail;
  if (e.kind === 'ability') d = getAbilityCodex(el, e.ref);
  else if (e.kind === 'mastery') d = getMasteryCodex(el, e.ref);
  else if (e.kind === 'upgrade') {
    const slot = getElementUpgrades(el).find((u) => u.slot === e.ref), ability = ELEMENT_DATA_MAP[el].abilities.find((a) => a.displayKey === slot?.displayKey);
    d = ability && getAbilityCodex(el, ability.id)?.upgrade;
  }
  // Perks are retired; the Codex still mentions them.
  return { basics: d?.basics ?? e.note, effects: (d?.effects ?? []).filter((x) => !x.requiresPerk), notes: (d?.notes ?? []).filter((n) => !/\bperks?\b|raid contexts/i.test(n)) };
}

/** A sheet of note paper held over the book. */
function note(h: BagHost, e: Entry): void {
  const { scene, box } = h, known = isWritten(e), w = known ? 620 : 380, depth = DEPTH.content + 8, cx = box.x + box.w / 2, cy = box.y + box.h / 2;
  const down = (): void => { if (!reading) return; reading = null; Sfx.play('ui-close'); h.render(); };
  const veil = scene.add.rectangle(cx, cy, box.w, box.h, 0x1a0f06, 0.5).setDepth(depth).setInteractive();
  veil.on('pointerdown', down);
  h.parts.push(veil);
  const lines: { s: string; size: number; color: string; bold?: boolean; gap: number }[] = [];
  if (known) {
    const d = detailOf(e);
    lines.push({ s: d.basics, size: 19, color: INK, gap: 10 }, ...d.effects.map((x) => ({ s: `${x.label}:  ${x.detail}`, size: 18, color: INK, gap: 4 })), ...d.notes.map((n) => ({ s: `* ${n}`, size: 16, color: FADED, gap: 4 })));
  } else lines.push({ s: e.hint ?? '', size: 22, color: INK, gap: 0 });
  // Written smaller when there is a lot to say.
  let texts: Phaser.GameObjects.Text[] = [], tall = 0;
  for (let k = 1; k > 0.7; k -= 0.06) {
    for (const t of texts) t.destroy();
    tall = 0;
    texts = lines.map((l) => { const t = write(h, null, 0, tall, l.s, Math.round(l.size * k), l.color, { wrap: w - 64 }).setDepth(depth + 2); tall += t.height + l.gap; return t; });
    if (tall < box.h - 100) break;
  }
  const head = known ? 58 : 34, ht = tall + head + 26, x = cx - w / 2, y = cy - ht / 2;
  texts.forEach((t) => t.setPosition(x + 32, y + head + t.y));
  const g = scene.add.graphics().setDepth(depth + 1);
  g.fillStyle(0x1a0f06, 0.35); g.fillRect(x + 5, y + 7, w, ht);
  g.fillStyle(0xfaf3dc, 1); g.fillRect(x, y, w, ht);
  g.lineStyle(1, 0x7f9fb8, 0.22); for (let l = y + head; l < y + ht - 8; l += 22) g.lineBetween(x + 10, l, x + w - 10, l);
  const paperHit = scene.add.zone(cx, cy, w, ht).setDepth(depth + 1).setInteractive();
  h.parts.push(g, paperHit);
  if (known) { write(h, null, x + 32, y + 12, e.name, 34, INK, { bold: true }).setDepth(depth + 2); write(h, null, x + w - 28, y + 22, e.key, 20, RED, { bold: true }).setOrigin(1, 0).setDepth(depth + 2); }
  const head2 = scene.add.graphics({ x: cx, y: y + 6 }).setDepth(depth + 3), c = known ? 0xc8281c : 0x8f8f94;
  head2.fillStyle(0x2a1a0c, 0.3); head2.fillEllipse(5, 9, 20, 9); head2.fillStyle(mix(c, 0, 0.35), 1); head2.fillCircle(0, 0, 10); head2.fillStyle(c, 1); head2.fillCircle(-0.6, -0.8, 8.8); head2.fillStyle(0xffffff, 0.65); head2.fillCircle(-3, -3.6, 2.5);
  h.parts.push(head2);
}

function drawPaper(h: BagHost): void {
  const { x, y, w, h: ht } = h.box, g = h.g, mid = x + w / 2;
  g.fillStyle(0xefe0bd, 1); g.fillRoundedRect(x, y, w, ht, 6);
  // Damp and age, always in the same places.
  const rnd = new Phaser.Math.RandomDataGenerator(['hunter']);
  for (let i = 0; i < 26; i++) { g.fillStyle(0xb98f52, 0.035); g.fillEllipse(rnd.between(x + 60, x + w - 60), rnd.between(y + 40, y + ht - 40), rnd.between(30, 110), rnd.between(20, 70)); }
  for (let i = 0; i < 7; i++) { g.lineStyle(3, 0xa87c42, 0.05); g.strokeRoundedRect(x + i * 1.5, y + i * 1.5, w - i * 3, ht - i * 3, 6); }
  g.lineStyle(1, 0x7f9fb8, 0.28); for (let l = y + 32; l < y + ht - 8; l += 22) { g.lineBetween(x + 8, l, mid - 10, l); g.lineBetween(mid + 10, l, x + w - 8, l); }
  g.lineStyle(1, 0xc0503c, 0.35); g.lineBetween(x + 32, y + 4, x + 32, y + ht - 4); g.lineBetween(x + w - 14, y + 4, x + w - 14, y + ht - 4);
  // The fold, and the stitching down it.
  for (let i = 0; i < 16; i++) { g.fillStyle(0x4a3018, 0.028); g.fillRect(mid - 16 + i, y, 32 - i * 2, ht); }
  g.lineStyle(1, 0x5a3c20, 0.5); g.lineBetween(mid, y, mid, y + ht);
  g.lineStyle(2, 0xf8f0da, 0.9); for (let s = y + 26; s < y + ht - 20; s += 42) g.lineBetween(mid, s, mid, s + 14);
}

/** A bare ruled page, for the one being turned and the one under it. */
function paper(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, ht: number): void {
  g.fillStyle(0xecdcb6, 1); g.fillRect(x, y, w, ht);
  g.lineStyle(1, 0x7f9fb8, 0.28); for (let l = y + 32; l < y + ht - 8; l += 22) g.lineBetween(x + 8, l, x + w - 8, l);
}

function photo(h: BagHost, into: Box, e: Entry, x: number, y: number, tilt: number, look: boolean): void {
  const { scene } = h, id = e.id, box = scene.add.container(x, y).setAngle(tilt), g = scene.add.graphics();
  const l = -CARD_W / 2, t = -CARD_H / 2;
  g.fillStyle(0x2a1a0c, 0.28); g.fillRect(l + 3, t + 4, CARD_W, CARD_H);
  g.fillStyle(0xfbf8ef, 1); g.fillRect(l, t, CARD_W, CARD_H);
  g.fillStyle(0x1a1a24, 1); g.fillRect(l + EDGE, t + EDGE, PIC_W, PIC_H);
  box.add(g);
  if (scene.textures.exists(photoKey(id))) box.add(scene.add.image(0, t + EDGE + PIC_H / 2, photoKey(id)).setDisplaySize(PIC_W, PIC_H));
  // Tape across two corners.
  const tape = scene.add.graphics();
  for (const [cx, a] of [[l + 8, -0.75], [-l - 8, 0.75]]) {
    const c = Math.cos(a), s = Math.sin(a), at = (u: number, v: number): Phaser.Math.Vector2 => new Phaser.Math.Vector2(cx + u * c - v * s, t + 6 + u * s + v * c);
    tape.fillStyle(0xe6d28c, 0.72); tape.fillPoints([at(-23, -7), at(23, -7), at(23, 7), at(-23, 7)], true);
    tape.lineStyle(1, 0xfff6cf, 0.5); tape.lineBetween(at(-23, -4).x, at(-23, -4).y, at(23, -4).x, at(23, -4).y);
  }
  box.add(tape);
  into.add(box);
  if (look) {
    const hit = scene.add.zone(0, 0, CARD_W, CARD_H).setInteractive({ useHandCursor: true });
    hit.on('pointerover', () => { box.setScale(1.05); Sfx.play('ui-hover'); });
    hit.on('pointerout', () => box.setScale(1));
    hit.on('pointerdown', () => { if (turning || reading) return; box.setScale(1); scene.scene.launch('JournalPreviewScene', { id, from: scene.scene.key }); scene.scene.pause(); });
    box.add(hit);
  }
  pin(h, into, e, x, y - CARD_H / 2 + 5, true);
}
