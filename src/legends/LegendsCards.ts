import Phaser from 'phaser';
import { Sfx } from '../audio';
import { getCharm } from '../data/charms/CharmDefs';
import { drawRune } from '../ui/charms/RuneArt';
import { darken, FONT_DISPLAY, FONT_UI, hex, lighten, mix } from '../ui/Theme';
import { star } from './LegendsArt';
import { cardFace, CardFace } from './LegendsRun';
import type { Build, Card, Rarity } from './LegendsTypes';
import { drawBottle } from '../potions/PotionArt';

type G = Phaser.GameObjects.Graphics;
type Obj = Phaser.GameObjects.GameObject;

/** Shrink a text until it fits a height. */
export function fit(t: Phaser.GameObjects.Text, maxH: number, from: number, min = 9): Phaser.GameObjects.Text {
  for (let s = from; s >= min && t.height > maxH; s--) t.setFontSize(s);
  return t;
}

function emblem(scene: Phaser.Scene, parent: Phaser.GameObjects.Container, g: G, c: Card, f: CardFace, x: number, y: number, r: number): void {
  const charm = c.kind === 'charm' || c.kind === 'temper' ? getCharm(c.id) : undefined;
  if (charm) { drawRune(g, charm, x, y, r * 0.92); return; }
  if (c.kind === 'potion') { drawBottle(g, c.id, x, y, r); return; }
  parent.add(scene.add.text(x, y, f.emoji, { fontSize: `${Math.round(r * 1.05)}px`, fontFamily: FONT_UI }).setOrigin(0.5));
}

const PIPS: Record<Rarity, number> = { common: 1, rare: 2, epic: 3, legendary: 4 };

export interface CardOpts { x: number; y: number; w: number; h: number; depth: number; price?: number; broke?: boolean; sold?: boolean; delay?: number; note?: string; onTake?: () => void }

/**
 * One card, face up. The colour is what it is, the stars along its foot are how rare it is. It lifts when pointed at, and is taken
 * on a click.
 */
export function addCard(scene: Phaser.Scene, run: { element: string; build: Build }, c: Card, o: CardOpts): Phaser.GameObjects.Container {
  const f = cardFace(run, c), { w, h } = o, small = h < 220;
  const box = scene.add.container(o.x, o.y).setDepth(o.depth);
  const g = scene.add.graphics();
  box.add(g);
  const L = -w / 2, T = -h / 2, dim = o.sold || o.broke;
  const paint = (hot: boolean): void => {
    g.clear();
    g.fillStyle(0x000000, 0.45); g.fillRoundedRect(L + 4, T + (hot ? 12 : 6), w, h, 12);
    if (hot) { g.fillStyle(f.color, 0.18); g.fillRoundedRect(L - 7, T - 7, w + 14, h + 14, 17); }
    g.fillStyle(darken(f.color, 0.45), 1); g.fillRoundedRect(L, T, w, h, 12);
    g.fillStyle(mix(0x15131f, f.color, hot ? 0.2 : 0.12), 1); g.fillRoundedRect(L + 4, T + 4, w - 8, h - 8, 9);
    // The window the emblem sits in.
    const wh = small ? 50 : 92, wy = T + 26;
    g.fillStyle(mix(0x0a0912, f.color, 0.28), 1); g.fillRoundedRect(L + 12, wy, w - 24, wh, 7);
    for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2 + 0.2; g.lineStyle(5, f.color, 0.09); g.lineBetween(0, wy + wh / 2, Math.cos(a) * (w / 2 - 14), wy + wh / 2 + Math.sin(a) * (wh / 2 - 2)); }
    g.fillStyle(f.color, 0.16); g.fillCircle(0, wy + wh / 2, wh * 0.42);
    g.lineStyle(2, lighten(f.color, hot ? 0.5 : 0.15), 0.9); g.strokeRoundedRect(L + 12, wy, w - 24, wh, 7);
    g.lineStyle(hot ? 3 : 2, lighten(f.color, hot ? 0.55 : 0.1), 1); g.strokeRoundedRect(L + 1.5, T + 1.5, w - 3, h - 3, 11);
    const n = PIPS[f.rarity];
    for (let i = 0; i < n; i++) star(g, (i - (n - 1) / 2) * 15, -T - 13, 5, lighten(f.color, 0.35), 1);
  };
  paint(false);
  const art = scene.add.graphics();
  box.add(art);
  const wh = small ? 50 : 92;
  emblem(scene, box, art, c, f, 0, T + 26 + wh / 2, small ? 21 : 36);
  const tag = scene.add.text(0, T + 15, f.tag, { fontSize: '10px', fontFamily: FONT_UI, fontStyle: 'bold', color: hex(lighten(f.color, 0.4)), letterSpacing: 1 }).setOrigin(0.5);
  while (tag.width > w - 18 && tag.style.fontSize !== '7px') tag.setFontSize(parseInt(String(tag.style.fontSize), 10) - 1);
  const title = scene.add.text(0, T + 26 + wh + (small ? 5 : 9), f.title, { fontSize: small ? '13px' : '16px', fontFamily: FONT_DISPLAY, color: '#fffaf0', align: 'center', wordWrap: { width: w - 20 } }).setOrigin(0.5, 0);
  const top = title.y + title.height + 5;
  const body = scene.add.text(0, top, f.lines.concat(o.note ? [o.note] : []).join('\n'), { fontSize: small ? '11px' : '13px', fontFamily: FONT_UI, color: '#d6d2e6', align: 'center', lineSpacing: 2, wordWrap: { width: w - 24 } }).setOrigin(0.5, 0);
  const room = h / 2 - top - 24;
  fit(body, room, small ? 11 : 13, 9);
  // Too much to say in the space: cut it short here, and hold the whole card up beside it when pointed at.
  let peek: Phaser.GameObjects.Container | null = null;
  const cut = body.height > room;
  if (cut) { const all = body.getWrappedText(); let k = all.length; while (k > 1 && body.height > room) body.setText(`${all.slice(0, --k).join('\n')}…`); }
  if (cut) box.once('destroy', () => peek?.destroy());
  box.add([tag, title, body]);
  if (o.price !== undefined) {
    const tagG = scene.add.graphics(), text = scene.add.text(0, h / 2 + 15, o.sold ? 'SOLD' : `✨ ${o.price}`, { fontSize: '14px', fontFamily: FONT_DISPLAY, color: o.sold ? '#8a8ab0' : o.broke ? '#ff6b85' : '#ffd970' }).setOrigin(0.5);
    tagG.fillStyle(0x0c0a14, 0.95); tagG.fillRoundedRect(-38, h / 2 + 3, 76, 24, 8); tagG.lineStyle(1.5, o.broke ? 0xff6b85 : 0xffd970, o.sold ? 0.2 : 0.7); tagG.strokeRoundedRect(-38, h / 2 + 3, 76, 24, 8);
    box.add([tagG, text]);
  }
  if (dim) box.setAlpha(o.sold ? 0.32 : 0.72);

  const hit = scene.add.rectangle(0, 0, w, h, 0, 0).setInteractive({ useHandCursor: !!o.onTake && !o.sold });
  box.add(hit);
  let taken = false;
  hit.on('pointerover', () => {
    if (o.sold) return;
    paint(true);
    if (cut && small) { const px = o.x + (o.x < scene.scale.width / 2 ? 1 : -1) * (w / 2 + 122); peek ??= addCard(scene, run, c, { x: px, y: Phaser.Math.Clamp(o.y, 190, scene.scale.height - 190), w: 226, h: 364, depth: o.depth + 20 }); }
    Sfx.play('ui-hover'); scene.tweens.add({ targets: box, y: o.y - 9, scale: 1.035, duration: 120, ease: 'Quad.easeOut' }); });
  hit.on('pointerout', () => { peek?.destroy(); peek = null; paint(false); scene.tweens.add({ targets: box, y: o.y, scale: 1, duration: 140 }); });
  hit.on('pointerdown', () => {
    if (taken || o.sold || !o.onTake || !hit.input?.enabled) return;
    if (o.broke) { Sfx.play('ui-denied'); scene.tweens.add({ targets: box, x: o.x + 6, duration: 45, yoyo: true, repeat: 2 }); return; }
    taken = true;
    Sfx.play(f.rarity === 'legendary' ? 'reward-big' : 'ui-equip');
    scene.tweens.killTweensOf(box);
    scene.tweens.add({ targets: box, scale: 1.12, alpha: 0, y: o.y - 46, duration: 230, ease: 'Quad.easeIn', onComplete: () => o.onTake!() });
  });
  // Dealt: up from the table, one after another. Not to be clicked through until it lands.
  if (o.delay !== undefined) {
    const a = box.alpha;
    box.setAlpha(0).setScale(0.8); box.y = o.y + 60;
    hit.disableInteractive();
    scene.tweens.add({ targets: box, alpha: a, scale: 1, y: o.y, delay: o.delay, duration: 280, ease: 'Back.easeOut', onStart: () => Sfx.play('card-throw'), onComplete: () => hit.setInteractive({ useHandCursor: !!o.onTake }) });
  }
  return box;
}

/** Everything in a build as cards, in the groups a sheet shows them in. */
export function buildGroups(b: Build): { name: string; cards: { card: Card; n: number }[] }[] {
  const one = (cards: Card[]) => cards.map((card) => ({ card, n: 1 }));
  const boons = [...new Set(b.boons)].map((id) => ({ card: { kind: 'boon', id } as Card, n: b.boons.filter((x) => x === id).length }));
  return [
    { name: 'UPGRADES', cards: one([...b.upgrades.map((slot): Card => ({ kind: 'upgrade', slot })), ...(b.masteryOn ? [{ kind: 'mastery' } as Card] : []), ...(b.focus ? [{ kind: 'focus', id: b.focus } as Card] : [])]) },
    { name: 'CHARMS', cards: one(b.charms.map((c): Card => ({ kind: 'charm', id: c.id, form: c.form }))) },
    { name: 'POTIONS', cards: [...new Set(b.potions)].map((id) => ({ card: { kind: 'potion', id } as Card, n: b.potions.filter((x) => x === id).length })) },
    { name: 'BOONS', cards: boons },
    { name: 'MUTATIONS', cards: one(b.mutations.map((id): Card => ({ kind: 'mutation', id }))) },
  ];
}

const HEAD: Record<string, string> = { UPGRADES: 'UPGRADES, MASTERY AND FOCUS' };

/**
 * A build laid out in tiles, every one of which explains itself when pointed at. The same sheet shows a foe before a fight
 * and your own at any time, so the two can be read against each other.
 */
export function addBuildSheet(scene: Phaser.Scene, element: string, b: Build, o: { x: number; y: number; w: number; h: number; depth: number; dim?: (c: Card) => boolean; onPick?: (c: Card) => void }): { objects: Obj[] } {
  const objects: Obj[] = [], run = { element, build: b }, groups = buildGroups(b).filter((s) => s.cards.length);
  const add = <V extends Obj>(v: V): V => { objects.push(v); return v; };
  const noteH = 92, area = o.h - noteH - 8;
  // Tiles as large as let everything fit.
  let size = 44;
  const height = (s: number): number => groups.reduce((n, gr) => n + 19 + Math.ceil(gr.cards.length / Math.floor((o.w + 5) / (s + 5))) * (s + 5) + 3, 0);
  while (size > 20 && height(size) > area) size -= 2;
  const cols = Math.floor((o.w + 5) / (size + 5));

  const ng = add(scene.add.graphics().setDepth(o.depth)), ny = o.y + o.h - noteH;
  ng.fillStyle(0x07060d, 0.85); ng.fillRoundedRect(o.x, ny, o.w, noteH, 8); ng.lineStyle(1.5, 0xffffff, 0.14); ng.strokeRoundedRect(o.x, ny, o.w, noteH, 8);
  const nt = add(scene.add.text(o.x + 12, ny + 8, '', { fontSize: '14px', fontFamily: FONT_DISPLAY, color: '#ffffff' }).setDepth(o.depth + 1));
  const nb = add(scene.add.text(o.x + 12, ny + 28, groups.length ? 'Point at anything to read it.' : 'Nothing but its own two hands.', { fontSize: '13px', fontFamily: FONT_UI, color: '#b9b4cc', lineSpacing: 1, wordWrap: { width: o.w - 24 } }).setDepth(o.depth + 1));
  const tell = (c: Card, n: number): void => {
    const f = cardFace(run, c);
    nt.setText(`${f.title}${n > 1 ? `  ×${n}` : ''}`).setColor(hex(lighten(f.color, 0.35)));
    nb.setFontSize(13).setText(f.lines.join('   ·   '));
    fit(nb, noteH - 34, 13, 8);
  };

  let y = o.y;
  for (const gr of groups) {
    add(scene.add.text(o.x, y, HEAD[gr.name] ?? gr.name, { fontSize: '11px', fontFamily: FONT_UI, fontStyle: 'bold', color: '#9c96b4', letterSpacing: 1.5 }).setDepth(o.depth));
    y += 17;
    gr.cards.forEach(({ card, n }, i) => {
      const x = o.x + (i % cols) * (size + 5) + size / 2, ty = y + Math.floor(i / cols) * (size + 5) + size / 2;
      const f = cardFace(run, card), faded = o.dim?.(card) ?? false;
      const tile = add(scene.add.container(x, ty).setDepth(o.depth + 1)), g = scene.add.graphics(), art = scene.add.graphics();
      tile.add([g, art]);
      const paint = (hot: boolean): void => {
        g.clear();
        const s = size / 2;
        if (hot) { g.fillStyle(f.color, 0.3); g.fillRoundedRect(-s - 3, -s - 3, size + 6, size + 6, 9); }
        g.fillStyle(mix(0x0c0b14, f.color, hot ? 0.36 : 0.2), 1); g.fillRoundedRect(-s, -s, size, size, 7);
        g.lineStyle(f.rarity === 'legendary' || f.rarity === 'epic' ? 2.4 : 1.6, lighten(f.color, hot ? 0.5 : 0), 0.95); g.strokeRoundedRect(-s, -s, size, size, 7);
      };
      paint(false);
      emblem(scene, tile, art, card, card.kind === 'upgrade' ? { ...f, emoji: card.slot === 'click' ? '🖱️' : card.slot.toUpperCase() } : f, 0, 0, size * 0.5);
      if (n > 1) tile.add(scene.add.text(size / 2 - 2, size / 2 - 1, `×${n}`, { fontSize: '12px', fontFamily: FONT_DISPLAY, color: '#ffffff', stroke: '#000000', strokeThickness: 4 }).setOrigin(1, 1));
      if (card.kind === 'charm' && card.form === 'greater') star(art, size / 2 - 6, -size / 2 + 6, 4.5, 0xffe08a, 1);
      if (faded) tile.setAlpha(0.4);
      const hit = scene.add.rectangle(0, 0, size, size, 0, 0).setInteractive({ useHandCursor: !!o.onPick });
      tile.add(hit);
      hit.on('pointerover', () => { paint(true); tell(card, n); });
      hit.on('pointerout', () => paint(false));
      if (o.onPick) hit.on('pointerdown', () => o.onPick!(card));
    });
    y += Math.ceil(gr.cards.length / cols) * (size + 5) + 5;
  }
  return { objects };
}
