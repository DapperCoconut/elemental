import Phaser from 'phaser';
import * as PlayerData from '../data/PlayerData';
import { equippedSigils, equipSigil, FishKind, ownsSigil, SIGILS, sigil, SIGIL_SLOTS, voidCrystals } from '../data/VoidSigils';
import { drawFish, FISH_R, FISH_TINT } from '../elements/kits/VoidFishArt';
import { Sfx } from '../audio';
import { FONT_DISPLAY, FONT_UI, hex, mix } from './Theme';

export interface SigilPickerOpts {
  cx: number; colX: number; colW: number; y: number;
  inView: (localY: number) => boolean;
  rebuild: () => void;
  openShop: () => void;
}

const plain = (c: number): number => c;
/** The slot the next fish goes into. Kept between rebuilds of the page. */
let slot = 0;

/**
 * Void's part of the customize screen: the four sigils a fight is played with, and every fish there is to put in them.
 * Goes into the page's scrolling container; returns where the next section starts.
 */
export function addSigilPicker(scene: Phaser.Scene, page: Phaser.GameObjects.Container, o: SigilPickerOpts): number {
  const market = PlayerData.isUpgradeActive('void', 'e'), dark = PlayerData.isUpgradeActive('void', 'q'), four = equippedSigils(market);
  const art = scene.add.graphics();
  page.add(art);
  let hover: FishKind | null = null;
  const text = (x: number, y: number, s: string, size: number, color: string, font = FONT_UI, wrap = 0): Phaser.GameObjects.Text => {
    const t = scene.add.text(x, y, s, { fontSize: `${size}px`, fontFamily: font, color, ...(wrap ? { wordWrap: { width: wrap } } : {}) });
    page.add(t);
    return t;
  };
  const zone = (x: number, y: number, w: number, h: number, cb: () => void, id: FishKind | null): void => {
    const z = scene.add.rectangle(x, y, w, h, 0xffffff, 0).setInteractive({ useHandCursor: true });
    z.on('pointerdown', () => { if (o.inView(y)) cb(); }).on('pointerover', () => { hover = id; say(); }).on('pointerout', () => { hover = null; say(); });
    page.add(z);
  };

  // ── The four ──
  const slotW = 128, slotH = 76, y4 = o.y + slotH / 2 + 2, sx = (i: number): number => o.colX + slotW / 2 + i * (slotW + 10);
  four.forEach((id, i) => {
    text(sx(i), y4 + 22, sigil(id).name, 11, hex(mix(FISH_TINT[id], 0xffffff, 0.45)), FONT_DISPLAY).setOrigin(0.5);
    zone(sx(i), y4, slotW, slotH, () => { slot = i; Sfx.play('ui-tab', { volume: 0.4 }); }, id);
  });
  // ── What the one under the cursor does ──
  const tx = sx(SIGIL_SLOTS - 1) + slotW / 2 + 18, tw = o.colX + o.colW - tx;
  const name = text(tx, o.y + 2, '', 14, '#ffffff', FONT_DISPLAY), body = text(tx, o.y + 20, '', 10, '#c4b4e4', FONT_UI, tw).setLineSpacing(1);
  const say = (): void => {
    const d = sigil(hover ?? four[slot]);
    name.setText(`${d.name.toUpperCase()}  ·  ${d.cost} remnant`).setColor(hex(mix(FISH_TINT[d.id], 0xffffff, 0.4)));
    body.setText(`${d.text}\nIn the sea: hits for ${d.sea.dmg}, ${d.sea.hp} health. ${d.charge}${dark ? `\n${d.dark.name}: ${d.dark.text}` : ''}`);
  };

  // ── All of them ──
  const COLS = 5, gap = 8, w = (o.colW - gap * (COLS - 1)) / COLS, h = 58, y0 = o.y + slotH + 14;
  const cell = (i: number): { x: number; y: number } => ({ x: o.colX + w / 2 + (i % COLS) * (w + gap), y: y0 + h / 2 + Math.floor(i / COLS) * (h + gap) });
  const open = (id: FishKind): boolean => sigil(id).price === undefined || (market && ownsSigil(id));
  SIGILS.forEach((d, i) => {
    const c = cell(i), ok = open(d.id), left = c.x - w / 2 + 60;
    text(left, c.y - 20, d.name, 12, ok ? '#ffffff' : '#6a5f80', FONT_DISPLAY);
    text(left, c.y - 4, d.role, 9, ok ? '#a99ac8' : '#574e6a', FONT_UI, w - 64);
    text(left, c.y + 13, ok ? `${d.cost} remnant` : market ? `${d.price} crystals, void shop` : 'needs E+ Void Market', 9, ok ? '#c9a8ff' : '#7a6a94');
    zone(c.x, c.y, w, h, () => {
      if (!ok) { if (market) o.openShop(); else Sfx.play('ui-denied', { volume: 0.4 }); return; }
      equipSigil(slot, d.id, market);
      slot = (slot + 1) % SIGIL_SLOTS;
      Sfx.play('ui-equip', { volume: 0.5 });
      o.rebuild();
    }, d.id);
  });
  // ── The way into the shop: the last two cells of the grid ──
  const a = cell(SIGILS.length), b = cell(SIGILS.length + 1), door = { x: (a.x + b.x) / 2, y: a.y, w: w * 2 + gap };
  text(door.x - door.w / 2 + 66, door.y - 18, market ? 'THE VOID SHOP' : 'THE VOID SHOP IS SHUT', 15, market ? '#f0dcff' : '#6a5f80', FONT_DISPLAY);
  text(door.x - door.w / 2 + 66, door.y + 3, market ? `${voidCrystals()} void crystals to spend` : 'E+ Void Market opens it', 11, market ? '#b06cff' : '#574e6a');
  zone(door.x, door.y, door.w, h, () => { if (market) { Sfx.play('ui-open'); o.openShop(); } else Sfx.play('ui-denied', { volume: 0.4 }); }, null);

  const paint = (time: number): void => {
    const t = time / 1000;
    art.clear();
    four.forEach((id, i) => {
      const x = sx(i), on = i === slot;
      art.fillStyle(0x0a0416, 1); art.fillRoundedRect(x - slotW / 2, y4 - slotH / 2, slotW, slotH, 9);
      art.fillStyle(FISH_TINT[id], on ? 0.16 : 0.07); art.fillRoundedRect(x - slotW / 2, y4 - slotH / 2, slotW, slotH, 9);
      art.lineStyle(on ? 3 : 1.4, on ? 0xf0dcff : FISH_TINT[id], on ? 0.7 + 0.3 * Math.sin(t * 5) : 0.6); art.strokeRoundedRect(x - slotW / 2, y4 - slotH / 2, slotW, slotH, 9);
      drawFish(art, plain, id, x, y4 - 9, { ang: 0, t: t + i, scale: Math.min(1.5, 20 / FISH_R[id]), charge: 0.5 + 0.5 * Math.sin(t * 1.5 + i), dark: dark && hover === id });
    });
    SIGILS.forEach((d, i) => {
      const c = cell(i), ok = open(d.id), used = four.includes(d.id), hot = hover === d.id;
      art.fillStyle(used ? 0x241040 : 0x0d0620, 1); art.fillRoundedRect(c.x - w / 2, c.y - h / 2, w, h, 7);
      art.lineStyle(hot ? 2.4 : 1.2, used || hot ? FISH_TINT[d.id] : 0x3a2a5a, ok ? 1 : 0.5); art.strokeRoundedRect(c.x - w / 2, c.y - h / 2, w, h, 7);
      drawFish(art, plain, d.id, c.x - w / 2 + 31, c.y, { ang: 0, t: t + i, alpha: ok ? 1 : 0.28, scale: Math.min(1.2, 15 / FISH_R[d.id]) });
    });
    art.fillStyle(market ? 0x2a0f4a : 0x0d0620, 1); art.fillRoundedRect(door.x - door.w / 2, door.y - h / 2, door.w, h, 9);
    art.lineStyle(2, market ? 0xb06cff : 0x3a2a5a, 1); art.strokeRoundedRect(door.x - door.w / 2, door.y - h / 2, door.w, h, 9);
    drawVoidCrystal(art, door.x - door.w / 2 + 34, door.y, 17, t, market ? 1 : 0.3);
  };
  say();
  paint(scene.time.now);
  scene.events.on('update', paint);
  art.once('destroy', () => scene.events.off('update', paint));
  return y0 + Math.ceil((SIGILS.length + 2) / COLS) * (h + gap) + 10;
}

/** A void crystal: black glass with something violet turning in it. */
export function drawVoidCrystal(g: Phaser.GameObjects.Graphics, x: number, y: number, r: number, t: number, a = 1): void {
  const k = 0.5 + 0.5 * Math.sin(t * 2.4 + x), p = (l: number[]): Phaser.Math.Vector2[] => { const v = []; for (let i = 0; i < l.length; i += 2) v.push(new Phaser.Math.Vector2(x + l[i] * r, y + l[i + 1] * r)); return v; };
  g.fillStyle(0xb06cff, (0.12 + 0.1 * k) * a); g.fillCircle(x, y, r * 1.25);
  g.fillStyle(0x07030e, a); g.fillPoints(p([0, -1.05, 0.62, -0.35, 0.5, 0.55, 0, 1.05, -0.5, 0.55, -0.62, -0.35]), true, true);
  g.fillStyle(0x5a2a9a, a); g.fillPoints(p([0, -0.9, 0.5, -0.3, 0, 0.1]), true, true);
  g.fillStyle(0x3a1a6a, a); g.fillPoints(p([0, 0.1, 0.5, -0.3, 0.4, 0.48, 0, 0.9]), true, true);
  g.fillStyle(0xc9a8ff, (0.4 + 0.5 * k) * a); g.fillPoints(p([-0.1, -0.6, 0.08, -0.2, -0.1, 0.35, -0.28, -0.15]), true, true);
  g.lineStyle(Math.max(1, r * 0.09), 0xd9b8ff, a); g.strokePoints(p([0, -1.05, 0.62, -0.35, 0.5, 0.55, 0, 1.05, -0.5, 0.55, -0.62, -0.35]), true, true);
}
