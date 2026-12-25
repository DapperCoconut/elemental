import Phaser from 'phaser';
import { Sfx } from '../../audio';
import { drawBottle } from '../../potions/PotionArt';
import { bottleKey, bottleTypeName, CATALOGUES, catalogueOf, getPotion, ISLE_NAMES, parseBottle, SIZES, typeOf } from '../../potions/PotionDefs';
import * as Potions from '../../potions/PotionSave';
import { C, hex, mix, T } from '../Theme';
import { BagHost, bagHit, bagText } from './Bag';

/**
 * The bag's potions, in catalogues. One tile is one type of potion, whatever sizes of it you hold; pressing it opens a
 * tray under its row with each size (and the X) in it.
 */

const COLS = 7, CELL = 68, HEAD = 24, TRAY = 74, ACCENT = 0xe07aff;

let open = '';
let picked = '';
let scroll = 0;
/** The tray has just been opened: bring it into view. */
let reveal = false;

export function shelfWheel(dir: number): void { scroll = Math.max(0, scroll + dir); }
export function shelfReset(): void { scroll = 0; }

interface Strip { h: number; draw(y: number): void }

const variantLabel = (key: string): string => {
  const b = parseBottle(key)!;
  if (b.isle) return (ISLE_NAMES[b.isle] ?? b.isle).replace(/^the /, '');
  return b.size !== 'x' && getPotion(b.parts[0])!.oneSize ? 'Normal' : SIZES[b.size].name;
};

/** Draws the shelf and says which bottle is picked, '' for none. `keys` come sorted. */
export function potionShelf(h: BagHost, top: number, bottom: number, keys: string[]): string {
  const x0 = h.box.x + 16, w = COLS * CELL;
  if (!keys.length) {
    bagText(h, x0 + w / 2, (top + bottom) / 2, 'No potions. Win Item Crates from the campaign\'s bosses, buy them in the Shop, or do a quest.', 14, T.dim, { ox: 0.5, oy: 0.5, wrap: w - 80 });
    return '';
  }
  const types = new Map<string, string[]>();
  for (const k of keys) { const t = typeOf(k); types.set(t, [...(types.get(t) ?? []), k]); }
  if (!types.has(open)) open = picked = '';
  else if (!types.get(open)!.includes(picked)) picked = types.get(open)![0];

  const strips: Strip[] = [];
  let tileRow = -1, trayEnd = -1;
  for (const cat of CATALOGUES) {
    const mine = [...types.keys()].filter((t) => catalogueOf(types.get(t)![0]) === cat.id);
    if (!mine.length) continue;
    strips.push({ h: HEAD, draw: (y) => {
      const t = bagText(h, x0 + 4, y + HEAD / 2, cat.name, 11, hex(mix(cat.color, 0xffffff, 0.4)), { display: true, oy: 0.5 });
      h.g.lineStyle(1, cat.color, 0.45); h.g.lineBetween(x0 + 12 + t.width, y + HEAD / 2, x0 + w - 4, y + HEAD / 2);
    } });
    for (let i = 0; i < mine.length; i += COLS) {
      const row = mine.slice(i, i + COLS), at = row.indexOf(open);
      if (at >= 0) tileRow = strips.length;
      strips.push({ h: CELL, draw: (y) => row.forEach((t, c) => typeTile(h, x0 + c * CELL, y, t, types.get(t)!)) });
      if (at < 0) continue;
      const vars = types.get(open)!;
      for (let v = 0; v < vars.length; v += COLS) strips.push({ h: TRAY, draw: (y) => tray(h, x0, y, vars.slice(v, v + COLS), v ? -1 : at) });
      trayEnd = strips.length - 1;
    }
  }

  const room = bottom - top;
  /** The first strip to draw so that `end` is the last that fits. */
  const startFor = (end: number): number => { let s = end, used = strips[end].h; while (s > 0 && used + strips[s - 1].h <= room) used += strips[--s].h; return s; };
  const last = startFor(strips.length - 1);
  if (reveal && trayEnd >= 0) scroll = Math.min(Math.max(scroll, startFor(trayEnd)), tileRow);
  reveal = false;
  scroll = Phaser.Math.Clamp(scroll, 0, last);
  let y = top;
  // A heading waits until there is room for a row under it.
  for (let i = scroll; i < strips.length && y + strips[i].h + (strips[i].h === HEAD ? CELL : 0) <= bottom; i++) { strips[i].draw(y); y += strips[i].h; }

  if (last > 0) {
    const all = strips.reduce((n, s) => n + s.h, 0), th = Math.max(24, room * room / all), sx = x0 + w + 2;
    h.g.fillStyle(C.well, 1); h.g.fillRoundedRect(sx, top, 5, room, 2);
    h.g.fillStyle(ACCENT, 0.9); h.g.fillRoundedRect(sx, top + (room - th) * scroll / last, 5, th, 2);
  }
  return picked;
}

function typeTile(h: BagHost, x: number, y: number, type: string, vars: string[]): void {
  const on = type === open, s = CELL - 5, total = vars.reduce((n, k) => n + Potions.countOf(k), 0);
  h.g.fillStyle(on ? 0x33263f : C.well, 1); h.g.fillRoundedRect(x + 2, y + 2, s, s, 8);
  h.g.lineStyle(on ? 2 : 1, on ? ACCENT : C.line, 1); h.g.strokeRoundedRect(x + 2, y + 2, s, s, 8);
  drawBottle(h.g, bottleKey(parseBottle(vars[0])!.parts, 'b'), x + CELL / 2, y + 26, 18);
  const name = bagText(h, x + CELL / 2, y + CELL - 13, bottleTypeName(type), 9, on ? T.bright : T.normal, { ox: 0.5, oy: 0.5 });
  if (name.width > s - 6) name.setScale((s - 6) / name.width);
  if (total > 1) bagText(h, x + CELL - 8, y + 5, `${total}`, 12, T.bright, { display: true, ox: 1 }).setStroke('#0a0810', 4);
  bagHit(h, x + 2, y + 2, s, s, () => {
    open = on ? '' : type; picked = on ? '' : vars[0]; reveal = !on;
    Sfx.play('ui-click'); h.render();
  });
}

/** One row of the open type's sizes. `from` is the column it hangs from, -1 for a second row. */
function tray(h: BagHost, x0: number, y: number, vars: string[], from: number): void {
  const w = COLS * CELL - 3;
  h.g.fillStyle(0x33263f, 1); h.g.fillRoundedRect(x0 + 2, y + 2, w - 2, TRAY - 6, 8);
  if (from >= 0) { const cx = x0 + (from + 0.5) * CELL; h.g.fillTriangle(cx - 8, y + 3, cx + 8, y + 3, cx, y - 5); }
  vars.forEach((k, i) => {
    const x = x0 + i * CELL - 1, on = k === picked, s = CELL - 10, n = Potions.countOf(k);
    h.g.fillStyle(on ? mix(C.well, ACCENT, 0.3) : C.well, 1); h.g.fillRoundedRect(x + 6, y + 6, s, TRAY - 14, 7);
    if (on) { h.g.lineStyle(2, ACCENT, 1); h.g.strokeRoundedRect(x + 6, y + 6, s, TRAY - 14, 7); }
    drawBottle(h.g, k, x + 6 + s / 2, y + 29, 17);
    const label = bagText(h, x + 6 + s / 2, y + TRAY - 17, variantLabel(k), 10, on ? T.bright : T.normal, { ox: 0.5, oy: 0.5 });
    if (label.width > s - 6) label.setScale((s - 6) / label.width);
    if (n > 1) bagText(h, x + s + 2, y + 8, `${n}`, 11, T.bright, { display: true, ox: 1 }).setStroke('#0a0810', 4);
    bagHit(h, x + 6, y + 6, s, TRAY - 14, () => { picked = k; Sfx.play('ui-hover'); h.render(); });
  });
}
