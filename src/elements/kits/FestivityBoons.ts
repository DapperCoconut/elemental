import { Fighter } from '../../entities/Fighter';
import { wishesOf, wishText, type WishStats } from '../../data/FestivityWishes';
import { JOV } from './JovialityVisuals';

/**
 * Who carries which of Festivity's boosts, and what they add up to. Two kinds: gifts (seven effects, in units that stack)
 * and granted wishes (the real buffs of an element, `data/FestivityWishes.ts`). Golden gifts raise the potency of all of
 * them on one body, Sinner's Pierce lowers it. Sums only: `JovialityKit` decides who gets what and writes it to fighters.
 */
export type BoonKind = 'might' | 'ward' | 'haste' | 'vigor' | 'cheer' | 'quick' | 'shield';
/** `gold` is a golden gift: no effect of its own, only potency. */
export type GiftKind = BoonKind | 'gold';
export const BOON_KINDS: BoonKind[] = ['might', 'ward', 'haste', 'vigor', 'cheer', 'quick', 'shield'];
export const GIFT_KINDS: GiftKind[] = [...BOON_KINDS, 'gold'];

/** Each buff has a wrapping colour, so a gift says what is inside it. */
export const BOON_COLOR: Record<GiftKind, number> = { might: 0xe0312f, ward: 0x3a7be0, haste: 0x3cc45a, vigor: 0xff6fae, cheer: 0xffc93c, quick: 0x9b5de5, shield: 0x9fe7ff, gold: 0xffc21f };
export const BOON_RIBBON: Record<GiftKind, number> = { might: JOV.gold, ward: JOV.white, haste: JOV.gold, vigor: JOV.white, cheer: JOV.red, quick: JOV.gold, shield: JOV.red, gold: JOV.white };
export const BOON_EMOJI: Record<GiftKind, string> = { might: '💪', ward: '🛡️', haste: '👟', vigor: '❤️', cheer: '🎶', quick: '⏳', shield: '🔰', gold: '🌟' };
export const BOON_NAME: Record<GiftKind, string> = { might: 'Might', ward: 'Ward', haste: 'Haste', vigor: 'Vigor', cheer: 'Cheer', quick: 'Quickness', shield: 'Shield', gold: 'Golden' };

/** Per gift, and the most gifts alone can reach. */
const MIGHT_PER = 0.15, MIGHT_MAX = 1.2;
const WARD_PER = 0.88, WARD_FLOOR = 0.4;
const HASTE_PER = 0.12, HASTE_MAX = 0.75;
export const VIGOR_HP = 25;
const CHEER_HPS = 1.5, CHEER_EVERY = 2000;
const QUICK_PER = 0.88, QUICK_FLOOR = 0.45;
/** A blocked hit every 15s, the wait divided by the gifts (to 3s). */
const SHIELD_EVERY = 15, SHIELD_MIN = 3;
const POOL_EVERY = 15000;

/** What gifts and wishes together can never pass, however potent. */
const DMG_CAP = 3, TAKEN_FLOOR = 0.25, SPEED_CAP = 2.2, CD_FLOOR = 0.3, DODGE_CAP = 0.6, LEECH_CAP = 0.6;

export const GOLD_POTENCY = 0.15, SAP_POTENCY = 0.15;
const POTENCY_MIN = 0.4, POTENCY_MAX = 2.5;

export interface Boons {
  units: Record<GiftKind, number>;
  /** Times Sinner's Pierce has gone through them. */
  sap: number;
  wishes: { element: string; stats: WishStats }[];
  cheerClock: number; guardClock: number; poolClock: number;
  /** The colour of everything opened, oldest first (the boxes drawn under them). */
  pips: number[];
}
export interface BoonTotals { dmg: number; taken: number; speed: number; cd: number; regen: number; dodge: number; leech: number; pool: number; guard: number }

const fresh = (): Boons => ({ units: { might: 0, ward: 0, haste: 0, vigor: 0, cheer: 0, quick: 0, shield: 0, gold: 0 }, sap: 0, wishes: [], cheerClock: 0, guardClock: 0, poolClock: 0, pips: [] });
const NONE: BoonTotals = { dmg: 1, taken: 1, speed: 1, cd: 1, regen: 0, dodge: 0, leech: 0, pool: 0, guard: 0 };

export class BoonBook {
  readonly all = new Map<Fighter, Boons>();

  of(f: Fighter): Boons { let b = this.all.get(f); if (!b) this.all.set(f, b = fresh()); return b; }
  units(f: Fighter | null | undefined, k: GiftKind): number { return (f && this.all.get(f)?.units[k]) || 0; }

  /** How strong every boost on them is: 1 is as written. */
  potency(f: Fighter | null | undefined): number {
    const b = f && this.all.get(f);
    return b ? Math.max(POTENCY_MIN, Math.min(POTENCY_MAX, 1 + GOLD_POTENCY * b.units.gold - SAP_POTENCY * b.sap)) : 1;
  }

  /** How many boosts they carry, for the cane: a gift's units and every buff a wish brought. */
  count(f: Fighter | null | undefined): number {
    const b = f && this.all.get(f);
    if (!b) return 0;
    let n = 0;
    for (const k of GIFT_KINDS) n += b.units[k];
    for (const w of b.wishes) n += Object.keys(w.stats).length;
    return n;
  }

  addGift(f: Fighter, kind: GiftKind, units: number): void {
    const b = this.of(f);
    b.units[kind] += units;
    for (let i = 0; i < units; i++) b.pips.push(BOON_COLOR[kind]);
    if (kind === 'vigor') f.raiseMaxHp(Math.round(VIGOR_HP * units * this.potency(f)));
    if (kind === 'shield' && !f.netGhost) f.shieldCharges = Math.max(f.shieldCharges, 1);
  }

  addWish(f: Fighter, element: string, color: number): void {
    const b = this.of(f), pot = this.potency(f);
    for (const [, stats] of wishesOf(element)) {
      b.wishes.push({ element, stats });
      b.pips.push(color);
      if (stats.hp) f.raiseMaxHp(Math.round(stats.hp * pot));
      if (f.netGhost) continue;
      if (stats.shield) f.shieldHp = Math.max(f.shieldHp, Math.round(stats.shield * pot));
      if (stats.guard) f.shieldCharges = Math.max(f.shieldCharges, 1);
    }
  }

  totals(f: Fighter | null | undefined): BoonTotals {
    const b = f && this.all.get(f);
    if (!b) return NONE;
    const pot = this.potency(f), u = b.units;
    let dmg = Math.min(MIGHT_MAX, MIGHT_PER * u.might), speed = Math.min(HASTE_MAX, HASTE_PER * u.haste), regen = CHEER_HPS * u.cheer, dodge = 0, leech = 0, pool = 0, rate = u.shield / SHIELD_EVERY;
    const less = (v: number): number => Math.max(0.1, 1 - v * pot);
    let taken = less(1 - Math.max(WARD_FLOOR, WARD_PER ** u.ward)), cd = less(1 - Math.max(QUICK_FLOOR, QUICK_PER ** u.quick));
    for (const { stats: s } of b.wishes) {
      dmg += s.dmg ?? 0; speed += s.speed ?? 0; regen += s.regen ?? 0; leech += s.leech ?? 0; pool += s.shield ?? 0;
      dodge = 1 - (1 - dodge) * (1 - (s.dodge ?? 0));
      if (s.armor) taken *= less(s.armor);
      if (s.cd) cd *= less(s.cd);
      if (s.guard) rate += 1 / s.guard;
    }
    return {
      dmg: Math.min(DMG_CAP, 1 + dmg * pot), taken: Math.max(TAKEN_FLOOR, taken), speed: Math.min(SPEED_CAP, 1 + speed * pot), cd: Math.max(CD_FLOOR, cd),
      regen: regen * pot, dodge: Math.min(DODGE_CAP, dodge * pot), leech: Math.min(LEECH_CAP, leech * pot), pool: Math.round(pool * pot),
      guard: rate > 0 ? Math.max(SHIELD_MIN, 1 / (rate * pot)) : 0,
    };
  }

  /** What ticks by itself on a body this machine owns: healing, the blocked hit, the shield filling up. */
  tick(f: Fighter, t: BoonTotals, dt: number): void {
    const b = this.all.get(f);
    if (!b || f.netGhost || f.hp <= 0) return;
    const ms = dt * 1000;
    if (t.regen > 0 && (b.cheerClock += ms) >= CHEER_EVERY) { b.cheerClock -= CHEER_EVERY; f.heal(Math.max(1, Math.round(t.regen * (CHEER_EVERY / 1000)))); }
    if (t.guard > 0 && (b.guardClock += ms) >= t.guard * 1000) { b.guardClock = 0; f.shieldCharges = Math.max(f.shieldCharges, 1); }
    if (t.pool > 0 && (b.poolClock += ms) >= POOL_EVERY) { b.poolClock = 0; f.shieldHp = Math.max(f.shieldHp, t.pool); }
  }

  /** What a stack of one gift comes to on them, for the tray. */
  giftText(f: Fighter, k: GiftKind): string {
    const n = this.units(f, k), pot = this.potency(f), pct = (v: number): string => `${Math.round(v * 100)}%`;
    switch (k) {
      case 'might': return `You deal ${pct(Math.min(MIGHT_MAX, MIGHT_PER * n) * pot)} more damage.`;
      case 'ward': return `You take ${pct((1 - Math.max(WARD_FLOOR, WARD_PER ** n)) * pot)} less damage.`;
      case 'haste': return `You move ${pct(Math.min(HASTE_MAX, HASTE_PER * n) * pot)} faster.`;
      case 'vigor': return `+${VIGOR_HP * n} max health.`;
      case 'cheer': return `You heal ${+(CHEER_HPS * n * pot).toFixed(1)} health a second.`;
      case 'quick': return `Your cooldowns are ${pct((1 - Math.max(QUICK_FLOOR, QUICK_PER ** n)) * pot)} shorter.`;
      case 'shield': return `Blocks a hit every ${Math.max(SHIELD_MIN, SHIELD_EVERY / (n * pot)).toFixed(1)}s.`;
      case 'gold': return `All your gifts and wishes are ${pct(Math.abs(pot - 1))} ${pot >= 1 ? 'stronger' : 'weaker'}.`;
    }
  }

  wishText(element: string): string { return wishesOf(element).map(([n, s]) => `${n}: ${wishText(s)}.`).join(' '); }
}
