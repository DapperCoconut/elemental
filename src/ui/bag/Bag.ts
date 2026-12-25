import Phaser from 'phaser';
import { Sfx } from '../../audio';
import type { Row } from '../../isles/world/Counters';
import type { SplashHand } from '../../potions/SplashHand';
import { addButton } from '../Button';
import { C, DEPTH, FONT_DISPLAY, FONT_UI, hex, mix, T } from '../Theme';

/** Where the TAB menu was opened over: it decides what can be done with what is in it. */
export type BagPlace = 'menu' | 'campaign' | 'hub' | 'fight';

/** What `QuestLogScene` lends to the pages that live in their own files. */
export interface BagHost {
  scene: Phaser.Scene;
  g: Phaser.GameObjects.Graphics;
  parts: Phaser.GameObjects.GameObject[];
  /** The leaf of the book. */
  box: { x: number; y: number; w: number; h: number };
  place: BagPlace;
  /** What a splash potion would be thrown by, where there is anything to throw one at. */
  splash?: SplashHand | null;
  /** Shut the whole menu. */
  close?(): void;
  render(): void;
}

export function bagText(h: BagHost, x: number, y: number, s: string, size: number, color: string, o: { display?: boolean; ox?: number; oy?: number; wrap?: number; depth?: number } = {}): Phaser.GameObjects.Text {
  const t = h.scene.add.text(x, y, s, {
    fontSize: `${size}px`, fontFamily: o.display ? FONT_DISPLAY : FONT_UI, color, align: o.ox === 0.5 ? 'center' : 'left', lineSpacing: 3, ...(o.wrap ? { wordWrap: { width: o.wrap } } : {}),
  }).setOrigin(o.ox ?? 0, o.oy ?? 0).setDepth(o.depth ?? DEPTH.content);
  h.parts.push(t);
  return t;
}

export function bagHit(h: BagHost, x: number, y: number, w: number, ht: number, fn: () => void): Phaser.GameObjects.Rectangle {
  const r = h.scene.add.rectangle(x + w / 2, y + ht / 2, w, ht, 0xffffff, 0).setDepth(DEPTH.content + 1).setInteractive({ useHandCursor: true });
  r.on('pointerdown', fn);
  r.on('pointerover', () => r.setFillStyle(0xffffff, 0.05)); r.on('pointerout', () => r.setFillStyle(0xffffff, 0));
  h.parts.push(r);
  return r;
}

export function bagButton(h: BagHost, x: number, y: number, w: number, label: string, accent: number, fn: () => void, o: { disabled?: boolean; h?: number; size?: number } = {}): void {
  const b = addButton(h.scene, { x, y, w, h: o.h ?? 34, label, accent, variant: o.disabled ? 'quiet' : 'solid', fontSize: o.size ?? 13, depth: DEPTH.content + 2, onClick: () => { if (o.disabled) Sfx.play('ui-denied'); else fn(); } });
  if (o.disabled) b.container.setAlpha(0.45);
  h.parts.push(b.container);
}

/** Small tabs along the top of a page. Returns the first free y. */
export function bagTabs<V extends string>(h: BagHost, tabs: { id: V; label: string }[], on: V, accent: number, pick: (id: V) => void): number {
  let x = h.box.x + 16;
  const y = h.box.y + 14;
  for (const t of tabs) {
    const mine = t.id === on, txt = bagText(h, x + 10, y + 13, t.label, 12, mine ? '#fff4dc' : T.dim, { display: true, oy: 0.5 }), w = txt.width + 20;
    h.g.fillStyle(mine ? mix(C.plate, accent, 0.4) : C.well, 1); h.g.fillRoundedRect(x, y, w, 26, 6);
    if (mine) { h.g.lineStyle(1.5, accent, 1); h.g.strokeRoundedRect(x, y, w, 26, 6); }
    bagHit(h, x, y, w, 26, () => { if (!mine) { Sfx.play('ui-tab'); pick(t.id); } });
    x += w + 6;
  }
  return y + 36;
}

export interface ListState { sel: number; scroll: number }

/** A list with the picked row's detail beside it: the same `Row`s the campaign's counters use. */
export function bagList(h: BagHost, rows: Row[], st: ListState, top: number, accent: number, empty: string): void {
  const { x, w, y, h: ht } = h.box, listW = Math.round(w * 0.54), rowH = 33, bottom = y + ht - 14, n = Math.floor((bottom - top) / rowH);
  if (!rows.length) { bagText(h, x + w / 2, (top + bottom) / 2, empty, 14, T.dim, { ox: 0.5, oy: 0.5, wrap: w - 160 }); return; }
  st.sel = Phaser.Math.Clamp(st.sel, 0, rows.length - 1);
  st.scroll = Phaser.Math.Clamp(st.scroll, 0, Math.max(0, rows.length - n));
  rows.slice(st.scroll, st.scroll + n).forEach((r, k) => {
    const i = k + st.scroll, ry = top + k * rowH, on = i === st.sel;
    h.g.fillStyle(on ? mix(C.plate, accent, 0.3) : C.well, 1); h.g.fillRoundedRect(x + 16, ry, listW, rowH - 3, 6);
    if (on) { h.g.lineStyle(1.5, accent, 1); h.g.strokeRoundedRect(x + 16, ry, listW, rowH - 3, 6); }
    r.draw?.(h.g, x + 36, ry + rowH / 2 - 2, 12);
    bagText(h, x + (r.draw ? 56 : 28), ry + rowH / 2 - 1, r.draw || !r.icon ? r.name : `${r.icon}  ${r.name}`, 13, r.dim ? T.faint : T.bright, { oy: 0.5 });
    bagText(h, x + 16 + listW - 10, ry + rowH / 2 - 1, r.right, 11, r.rightColor ?? T.gold, { ox: 1, oy: 0.5 });
    bagHit(h, x + 16, ry, listW, rowH - 3, () => { st.sel = i; Sfx.play('ui-hover'); h.render(); });
  });
  if (rows.length > n) {
    const sx = x + 16 + listW + 5, span = n * rowH - 3, th = Math.max(20, span * n / rows.length);
    h.g.fillStyle(C.well, 1); h.g.fillRoundedRect(sx, top, 5, span, 2);
    h.g.fillStyle(accent, 0.9); h.g.fillRoundedRect(sx, top + (span - th) * st.scroll / (rows.length - n), 5, th, 2);
  }
  const r = rows[st.sel], dx = x + listW + 36, dw = w - listW - 52;
  h.g.fillStyle(0x0e0b14, 1); h.g.fillRoundedRect(dx, top, dw, bottom - top, 8);
  h.g.lineStyle(1, mix(accent, 0x000000, 0.4), 1); h.g.strokeRoundedRect(dx, top, dw, bottom - top, 8);
  let ty = top + 14;
  if (r.draw) { r.draw(h.g, dx + dw / 2, top + 54, 34); ty = top + 104; }
  ty += bagText(h, dx + dw / 2, ty, r.name, 16, hex(mix(accent, 0xffffff, 0.6)), { display: true, ox: 0.5, wrap: dw - 24 }).height + 8;
  bagText(h, dx + 16, ty, r.detail.filter((l) => l !== undefined).join('\n'), 13, T.normal, { wrap: dw - 32 });
  if (r.verb && r.act) bagButton(h, dx + dw / 2, bottom - 26, dw - 40, r.verb, accent, () => { const msg = r.act!(); if (msg) bagSay(h, msg); h.render(); });
}

/** The wheel, for whichever list is showing. `QuestLogScene` calls this. */
export function bagWheel(st: ListState | null, dir: number, h: () => void): void { if (st) { st.scroll = Math.max(0, st.scroll + dir); h(); } }

let said = '', until = 0;
/** One line under the page, for a couple of seconds. */
export function bagSay(h: BagHost, s: string): void { said = s; until = h.scene.time.now + 3200; h.scene.time.delayedCall(3300, () => { if (h.scene.scene.isActive() && h.scene.time.now >= until) h.render(); }); }
export function bagSaid(scene: Phaser.Scene): string { return scene.time.now < until ? said : ''; }
export function bagHush(): void { until = 0; }
