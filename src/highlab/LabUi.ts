import Phaser from 'phaser';
import { Sfx } from '../audio';
import { FONT_DISPLAY, FONT_UI } from '../ui/Theme';
import { type Champion, build, type Built, gearName, MAX_PRICE } from './Champion';
import { ARMOR_SLOTS, POTION_MAP, RARITY, RARITY_COLOR, SIZES, TRAIT_MAP } from './Parts';
import { MOD_MAP, SKILL_SLOTS, type SkillSlot, TECH_MAP } from './Techniques';

/**
 * The flat half of the High Lab: grimy gold plates with writing on them. One `Plate` is one panel; everything on it goes
 * when it does. The Nexus and the customize screen write champions out with the same words (`statLines`, `abilityLines`).
 */
export const LIT = '#ffe9ad', GOLD = '#ffc84a', DIM = '#b09a70', PALE = '#efe4cc', RED = '#ff7a60', GREEN = '#9be88a';
const css = (n: number): string => `#${n.toString(16).padStart(6, '0')}`;
export const rarityName = (r: number): string => RARITY[r];
export const rarityCss = (r: number): string => css(RARITY_COLOR[r as 0]);

export interface PlateText { size?: number; color?: string; wrap?: number; ox?: number; oy?: number; bold?: boolean; max?: number }
export class Plate {
  readonly box: Phaser.GameObjects.Container;
  readonly g: Phaser.GameObjects.Graphics;
  constructor(readonly scene: Phaser.Scene, readonly x: number, readonly y: number, readonly w: number, readonly h: number, title = '', depth = 50, onClose?: () => void) {
    this.box = scene.add.container(x, y).setDepth(depth); this.g = scene.add.graphics(); const g = this.g;
    g.fillStyle(0x0c0703, 0.9); g.fillRect(0, 0, w, h); g.fillStyle(0x3a2810, 0.55); g.fillRect(3, 3, w - 6, h - 6); g.fillStyle(0x140c05, 0.86); g.fillRect(6, 6, w - 12, h - 12);
    g.lineStyle(2, 0xb8862a, 0.95); g.strokeRect(1, 1, w - 2, h - 2); g.lineStyle(1, 0x5a3e14, 1); g.strokeRect(6, 6, w - 12, h - 12);
    for (const [a, b] of [[9, 9], [w - 9, 9], [9, h - 9], [w - 9, h - 9]]) { g.fillStyle(0x3a240a, 1); g.fillCircle(a, b, 3.4); g.fillStyle(0xe0b050, 1); g.fillCircle(a - 0.6, b - 0.6, 1.9); }
    const hit = scene.add.rectangle(w / 2, h / 2, w, h, 0, 0).setInteractive(); this.box.add([g, hit]);
    if (title) this.text(18, 22, title, { size: 17, color: LIT, bold: true, oy: 0.5, max: w - 70 });
    if (onClose) this.button(w - 23, 22, 28, 24, 'X', onClose, { color: 0x6a3018 });
  }
  text(x: number, y: number, s: string, o: PlateText = {}): Phaser.GameObjects.Text {
    const t = this.scene.add.text(x, y, s, { fontFamily: o.bold ? FONT_DISPLAY : FONT_UI, fontSize: `${o.size ?? 12}px`, color: o.color ?? PALE, lineSpacing: 1, ...(o.wrap ? { wordWrap: { width: o.wrap } } : {}) }).setOrigin(o.ox ?? 0, o.oy ?? 0);
    if (o.max && t.width > o.max) t.setScale(o.max / t.width); this.box.add(t); return t;
  }
  /** `off`: drawn dull and refuses. `on`: drawn as the one chosen. */
  button(x: number, y: number, w: number, h: number, label: string, go: () => void, o: { color?: number; size?: number; off?: boolean; on?: boolean; align?: 'left'; hover?: (on: boolean) => void } = {}): Phaser.GameObjects.Text {
    const g = this.scene.add.graphics(), c = o.color ?? 0x8a6420, paint = (hot: boolean): void => { g.clear(); g.fillStyle(0x080402, 0.9); g.fillRect(x - w / 2, y - h / 2, w, h); g.fillStyle(c, o.off ? 0.16 : o.on ? 0.95 : hot ? 0.75 : 0.42); g.fillRect(x - w / 2 + 2, y - h / 2 + 2, w - 4, h - 4); if (!o.off) { g.fillStyle(0xffffff, 0.09); g.fillRect(x - w / 2 + 2, y - h / 2 + 2, w - 4, h * 0.4); } g.lineStyle(o.on ? 2 : 1, o.on || hot ? 0xffe9ad : 0xb8862a, o.off ? 0.25 : 0.95); g.strokeRect(x - w / 2 + 0.5, y - h / 2 + 0.5, w - 1, h - 1); };
    paint(false); this.box.add(g); const t = this.text(o.align === 'left' ? x - w / 2 + 10 : x, y, label, { size: o.size ?? 13, color: o.off ? '#7a6a4c' : LIT, ox: o.align === 'left' ? 0 : 0.5, oy: 0.5, bold: true, max: w - 14 });
    const hit = this.scene.add.rectangle(x, y, w, h, 0, 0).setInteractive({ useHandCursor: !o.off }); this.box.add(hit);
    hit.on('pointerover', () => { if (!o.off) { paint(true); Sfx.play('ui-hover', { volume: 0.25 }); } o.hover?.(true); }).on('pointerout', () => { paint(false); o.hover?.(false); }).on('pointerdown', (p: Phaser.Input.Pointer) => { if (p.rightButtonDown()) return; if (o.off) { Sfx.play('ui-denied', { volume: 0.4 }); return; } Sfx.play('ui-click', { volume: 0.5 }); go(); });
    return t;
  }
  add(...o: Phaser.GameObjects.GameObject[]): void { this.box.add(o); }
  /** Shrinks whatever `write` puts on the plate, from (x, y) down, until it ends above `limit`. `write` gives back where it ended. */
  fit(x: number, y: number, limit: number, write: () => number): void {
    const from = this.box.length, end = write(); if (end <= limit) return; const k = (limit - y) / (end - y);
    for (const o of this.box.list.slice(from) as Phaser.GameObjects.Text[]) { o.x = x + (o.x - x) * k; o.y = y + (o.y - y) * k; o.setScale(o.scaleX * k); }
  }
  destroy(): void { this.box.destroy(); }
}

const pct = (n: number): string => `${n > 0 ? '+' : ''}${Math.round(n * 100)}%`;
/** What a body is worth in a fight, one line each: name, value. */
export function statLines(b: Built): [string, string][] {
  const l: [string, string][] = [['Health', String(b.hp)], ['Speed', pct(b.speed - 1)], ['Damage', pct(b.dmg - 1)]];
  if (b.resist < 0.995) l.push(['Damage taken', pct(b.resist - 1)]); if (b.rate < 0.995) l.push(['Cooldowns', pct(b.rate - 1)]); if (b.dodge > 0) l.push(['Dodges', `${Math.round(b.dodge * 100)}% of hits`]); if (b.regen > 0) l.push(['Heals', `${+b.regen.toFixed(1)} a second`]);
  if (b.leech > 0) l.push(['Life steal', `${Math.round(b.leech * 100)}%`]); if (b.crit > 0) l.push(['Double hits', `${Math.round(b.crit * 100)}%`]); if (b.thorns > 0) l.push(['Hurts hitters', `${+b.thorns.toFixed(1)}`]); if (b.low > 0) l.push(['On the wounded', pct(b.low)]);
  return l;
}
export interface AbilityLine { key: string; name: string; text: string; mods: { name: string; text: string }[]; empty: boolean }
export function abilityLines(c: Champion, b: Built = build(c)): AbilityLine[] {
  const out: AbilityLine[] = [{ key: 'Click', name: b.clickName, text: b.clickText, mods: [], empty: !c.weapon }];
  for (const s of SKILL_SLOTS) { const k = c.skills[s], t = k && TECH_MAP.get(k.t); out.push(t ? { key: s.toUpperCase(), name: t.name, text: t.text, mods: k.m.map((m) => MOD_MAP.get(m)!).map((m) => ({ name: m.name, text: m.text })), empty: false } : { key: s.toUpperCase(), name: s === 'q' ? 'Martyrdom' : 'Untrained', text: s === 'q' ? 'Explode, ending this champion.' : 'Train it on the training grounds.', mods: [], empty: s !== 'q' }); }
  return out;
}
/** Everything a champion is, on two columns of a plate: the body to the left of `split`, what it can do to the right. */
export function writeChampion(p: Plate, c: Champion, x: number, y: number, w: number, o: { abilities?: boolean } = {}): number {
  const b = build(c), trait = TRAIT_MAP.get(c.trait); let cy = y;
  p.text(x, cy, `${SIZES[c.size].name} base`, { size: 12, color: DIM }); const cost = p.text(x + w, cy - 3, `${b.price} power`, { size: 16, color: b.price > MAX_PRICE ? RED : GOLD, bold: true, ox: 1 }); void cost; cy += 20;
  if (b.price > MAX_PRICE) { p.text(x, cy, `Over ${MAX_PRICE}: it can never be sent into a fight.`, { size: 11, color: RED, wrap: w }); cy += 17; }
  if (trait) { p.text(x, cy, trait.name, { size: 12, color: rarityCss(trait.rarity), bold: true }); cy += 16; cy += p.text(x, cy, trait.text, { size: 11, color: PALE, wrap: w }).height + 4; }
  const st = statLines(b); st.forEach(([n, v], i) => { const cx = x + (i % 2) * (w / 2 + 4), ly = cy + Math.floor(i / 2) * 17; p.text(cx, ly, n, { size: 11, color: DIM }); p.text(cx + w / 2 - 6, ly, v, { size: 11, color: PALE, ox: 1 }); }); cy += Math.ceil(st.length / 2) * 17 + 4;
  if (c.p.length) cy += p.text(x, cy, `Potions: ${c.p.map((id) => POTION_MAP.get(id)!.name).join(', ')}`, { size: 11, color: DIM, wrap: w }).height + 4;
  const worn = [c.weapon, ...ARMOR_SLOTS.map((s) => c.armor[s])].filter((g) => !!g); if (worn.length) cy += p.text(x, cy, worn.map((g) => gearName(g!)).join('  ·  '), { size: 11, color: LIT, wrap: w }).height + 4;
  if (o.abilities) cy = writeAbilities(p, c, x, cy + 4, w);
  return cy;
}
export function writeAbilities(p: Plate, c: Champion, x: number, y: number, w: number): number {
  let cy = y; for (const a of abilityLines(c)) { p.text(x, cy, a.key, { size: 12, color: GOLD, bold: true }); p.text(x + 40, cy, a.name, { size: 12, color: a.empty ? DIM : LIT, bold: true, max: w - 40 }); cy += 16; cy += p.text(x + 40, cy, a.text, { size: 11, color: a.empty ? '#8a7a5a' : PALE, wrap: w - 40 }).height + 1; if (a.mods.length) cy += p.text(x + 40, cy, a.mods.map((m) => m.name).join('  +  '), { size: 11, color: '#ffb040', wrap: w - 40 }).height + 1; cy += 6; }
  return cy;
}
export const slotName = (s: SkillSlot): string => s.toUpperCase();
