import Phaser from 'phaser';
import type { Fighter } from '../../entities/Fighter';
import { EVIDENCE_KINDS, EvidenceDef, EvidenceKind, evidenceFor } from '../../data/Evidence';
import { JUS, JusticeColorFn } from './JusticeVisuals';
import { TAU } from './ElementVisuals';

/**
 * Justice's passive: hurt somebody enough and they drop evidence, which hangs over their head and
 * weakens them until it is used in court or burned by Executioner.
 *
 * One docket per victim, three exhibits at most, each a different kind (see `data/Evidence.ts`).
 * This file owns what is on the docket, what it does to a body, and how it is drawn. JusticeKit
 * decides who may be put on trial, and relays the docket online: only the Justice's own machine
 * counts damage, so the other side is told what it is carrying.
 */

type Owner = 'player' | 'npc';

/** Damage per exhibit: a share of the body's health, so a husk and a boss both give some up. */
const EVIDENCE_HP_FRAC = 0.15;
const EVIDENCE_MIN = 25;
const EVIDENCE_MAX = 75;
export const EVIDENCE_SLOTS = 3;
/** How near the pointer has to be to an exhibit to pick it. */
const PICK_R = 15;
const GAP = 25;
/** Clears the health bar and the charge bar over it. */
const HEAD_Y = 64;

export interface Exhibit extends EvidenceDef {
  /** Which of the element's three this is: 0–2. */
  slot: number;
  /** Blind Justice: reinforced with Willpower, and shining blue. */
  blue: boolean;
  bornAt: number;
}

export interface Docket {
  victim: Fighter;
  by: Owner;
  items: Exhibit[];
  /** Damage banked toward the next exhibit. */
  banked: number;
  lastRaw: number;
}

/** What everything held against one body adds up to. */
export interface Weakness {
  damage: number; speed: number; cooldown: number; click: number; armor: number; heal: number; ult: number;
}
export const noWeakness = (): Weakness => ({ damage: 1, speed: 1, cooldown: 1, click: 1, armor: 1, heal: 1, ult: 1 });

interface Tag { icon: Phaser.GameObjects.Text; text: string }

export class EvidenceLocker {
  private dockets = new Map<Fighter, Docket>();
  private gfx: Phaser.GameObjects.Graphics | null = null;
  private tags: Tag[] = [];
  private t = 0;
  /** The exhibit under the pointer, if it may be reinforced. */
  hover: { victim: Fighter; slot: number } | null = null;

  constructor(
    private scene: Phaser.Scene,
    private col: (owner: Owner) => JusticeColorFn,
  ) {}

  reset(): void {
    this.dockets.clear();
    this.gfx?.destroy(); this.gfx = null;
    for (const tag of this.tags) tag.icon.destroy();
    this.tags = [];
    this.hover = null;
    this.t = 0;
  }

  // ── The docket ─────────────────────────────────────────────────────────────

  docketOf(f: Fighter | null | undefined): Docket | null { return (f && this.dockets.get(f)) || null; }
  items(f: Fighter | null | undefined): Exhibit[] { return this.docketOf(f)?.items ?? []; }
  victims(): Docket[] { return [...this.dockets.values()]; }

  private open(f: Fighter, by: Owner): Docket {
    let d = this.dockets.get(f);
    if (!d || d.by !== by) {
      d = { victim: f, by, items: [], banked: 0, lastRaw: f.rawDamageTaken };
      this.dockets.set(f, d);
    }
    return d;
  }

  /** Damage one exhibit costs on this body. */
  price(f: Fighter): number { return Phaser.Math.Clamp(f.maxHp * EVIDENCE_HP_FRAC, EVIDENCE_MIN, EVIDENCE_MAX); }

  /**
   * Bank what a body has been hurt by since the last look. Returns the exhibits it dropped.
   * Read off the fighter's own tally, so every one of Justice's attacks counts without each one
   * having to report itself.
   */
  bank(f: Fighter, by: Owner, now: number): Exhibit[] {
    const d = this.open(f, by);
    const hurt = Math.max(0, f.rawDamageTaken - d.lastRaw);
    d.lastRaw = f.rawDamageTaken;
    if (hurt <= 0 || d.items.length >= EVIDENCE_SLOTS) return [];
    d.banked += hurt;
    const out: Exhibit[] = [];
    const price = this.price(f);
    while (d.banked >= price && d.items.length < EVIDENCE_SLOTS) {
      d.banked -= price;
      const item = this.add(d, now);
      if (item) out.push(item);
    }
    if (d.items.length >= EVIDENCE_SLOTS) d.banked = 0;
    return out;
  }

  private add(d: Docket, now: number): Exhibit | null {
    const defs = evidenceFor(d.victim.element?.id);
    const slot = defs.findIndex((_, i) => !d.items.some((it) => it.slot === i));
    if (slot < 0) return null;
    const item: Exhibit = { ...defs[slot], slot, blue: false, bornAt: now };
    d.items.push(item);
    d.items.sort((a, b) => a.slot - b.slot);
    return item;
  }

  /** Damage goes on being tallied during a trial, but none of it may count as fresh evidence. */
  skip(f: Fighter): void { const d = this.dockets.get(f); if (d) d.lastRaw = f.rawDamageTaken; }

  /** Take exhibits off the docket (used in court, or eaten by Executioner). */
  spend(f: Fighter, slots: number[]): void {
    const d = this.dockets.get(f);
    if (d) d.items = d.items.filter((it) => !slots.includes(it.slot));
  }

  drop(f: Fighter): void { this.dockets.delete(f); }

  /** The docket as the wire sees it: one digit per slot, 0 none, 1 held, 2 reinforced. */
  encode(f: Fighter): string {
    const items = this.items(f);
    return [0, 1, 2].map((i) => { const it = items.find((e) => e.slot === i); return !it ? '0' : it.blue ? '2' : '1'; }).join('');
  }

  /** Online, the accused's side: this is what is being held against you. */
  decode(f: Fighter, by: Owner, code: string, now: number): Exhibit[] {
    const d = this.open(f, by);
    const defs = evidenceFor(f.element?.id);
    const had = d.items;
    d.items = [0, 1, 2].filter((i) => code[i] === '1' || code[i] === '2').map((i) => ({
      ...defs[i], slot: i, blue: code[i] === '2', bornAt: had.find((e) => e.slot === i)?.bornAt ?? now,
    }));
    return d.items.filter((e) => !had.some((h) => h.slot === e.slot));
  }

  /** Bodies that are gone take their evidence with them. */
  sweep(): void {
    for (const [f] of [...this.dockets]) if (!f.active || f.hp <= 0) this.dockets.delete(f);
  }

  /** Fold what a body is carrying into `w`. */
  weaken(f: Fighter, w: Weakness): void {
    for (const it of this.items(f)) w[it.kind] *= EVIDENCE_KINDS[it.kind as EvidenceKind].value;
  }

  // ── Placing and picking ────────────────────────────────────────────────────

  /** Where each exhibit hangs. */
  place(d: Docket): { x: number; y: number }[] {
    const n = d.items.length;
    const v = d.victim;
    const top = this.scene.cameras.main.scrollY + 46;
    return d.items.map((_, i) => ({
      x: v.x + (i - (n - 1) / 2) * GAP,
      y: Math.max(top, v.y - HEAD_Y - Math.max(0, v.displayHeight / 2 - 24) + Math.sin(this.t * 2.2 + i * 1.3) * 2.5),
    }));
  }

  /** The exhibit nearest the pointer that `by` could reinforce, or null. */
  pick(by: Owner, x: number, y: number): { victim: Fighter; item: Exhibit } | null {
    let best: { victim: Fighter; item: Exhibit } | null = null;
    let bestD = PICK_R;
    for (const d of this.dockets.values()) {
      if (d.by !== by) continue;
      this.place(d).forEach((p, i) => {
        const dist = Math.hypot(p.x - x, p.y - y);
        if (dist < bestD && !d.items[i].blue) { bestD = dist; best = { victim: d.victim, item: d.items[i] }; }
      });
    }
    return best;
  }

  // ── Drawing ────────────────────────────────────────────────────────────────

  /** `hide`: the court has the exhibits on its own table. */
  draw(delta: number, now: number, hide: boolean): void {
    this.t += delta / 1000;
    if (!this.gfx) this.gfx = this.scene.add.graphics().setDepth(11);
    const g = this.gfx;
    g.clear();
    let n = 0;
    if (!hide) {
      for (const d of this.dockets.values()) {
        if (!d.victim.active || d.victim.forceInvisible) continue;
        const col = this.col(d.by);
        this.place(d).forEach((p, i) => {
          const it = d.items[i];
          const pop = Phaser.Math.Clamp((now - it.bornAt) / 260, 0, 1);
          const s = pop < 1 ? 0.4 + 1.0 * Math.sin(pop * Math.PI * 0.62) : 1;
          const hot = this.hover?.victim === d.victim && this.hover.slot === it.slot;
          drawExhibit(g, col, p.x, p.y, 10 * s * (hot ? 1.15 : 1), it, this.t + i, hot);
          this.tag(n++, it.icon, p.x, p.y + 1, 12 * s, 11.5);
        });
      }
    }
    for (let i = n; i < this.tags.length; i++) this.tags[i].icon.setVisible(false);
  }

  private tag(i: number, text: string, x: number, y: number, size: number, depth: number): void {
    let tag = this.tags[i];
    if (!tag) {
      tag = { icon: this.scene.add.text(0, 0, '', { fontSize: '24px' }).setOrigin(0.5).setDepth(depth), text: '' };
      this.tags[i] = tag;
    }
    if (tag.text !== text) { tag.text = text; tag.icon.setText(text); }
    tag.icon.setPosition(x, y).setScale(size / 24).setVisible(true);
  }
}

/**
 * An exhibit: an evidence bag with a coloured seal saying what it takes away. Reinforced, the bag
 * is lit from inside and blue light turns slowly behind it.
 */
export function drawExhibit(
  g: Phaser.GameObjects.Graphics, col: JusticeColorFn,
  x: number, y: number, r: number, it: { kind: EvidenceKind; blue: boolean }, t: number, hot = false, alpha = 1,
): void {
  const kind = EVIDENCE_KINDS[it.kind].color;
  if (it.blue) {
    for (let i = 0; i < 8; i++) {
      const a = t * 0.7 + (i / 8) * TAU;
      const len = r * (i % 2 ? 1.75 : 2.15);
      g.fillStyle(col(JUS.will), alpha * 0.4);
      g.fillTriangle(x + Math.cos(a - 0.16) * r, y + Math.sin(a - 0.16) * r, x + Math.cos(a + 0.16) * r, y + Math.sin(a + 0.16) * r, x + Math.cos(a) * len, y + Math.sin(a) * len);
    }
    g.fillStyle(col(JUS.willPale), alpha * (0.3 + 0.1 * Math.sin(t * 5)));
    g.fillCircle(x, y, r * 1.5);
  }
  const w = r * 1.8, h = r * 2;
  g.fillStyle(0x05070f, alpha * 0.4);
  g.fillRoundedRect(x - w / 2 + 1.5, y - h / 2 + 2.5, w, h, r * 0.28);
  g.fillStyle(it.blue ? col(JUS.willDeep) : 0x23262f, alpha);
  g.fillRoundedRect(x - w / 2, y - h / 2, w, h, r * 0.28);
  g.fillStyle(it.blue ? col(JUS.will) : 0xe8ecf2, alpha * (it.blue ? 0.75 : 0.9));
  g.fillRoundedRect(x - w / 2 + 1.2, y - h / 2 + 1.2, w - 2.4, h - 2.4, r * 0.22);
  // The seal along the top, in the colour of what it does.
  g.fillStyle(kind, alpha);
  g.fillRect(x - w / 2 + 1.2, y - h / 2 + 1.2, w - 2.4, r * 0.36);
  g.fillStyle(0xffffff, alpha * 0.4);
  g.fillRect(x - w / 2 + 1.2, y - h / 2 + 1.2, w - 2.4, r * 0.12);
  g.lineStyle(hot ? 2.2 : 1.2, hot || it.blue ? col(JUS.willPale) : col(JUS.gold), alpha);
  g.strokeRoundedRect(x - w / 2, y - h / 2, w, h, r * 0.28);
}
