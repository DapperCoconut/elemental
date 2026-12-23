import {
  ABSTRACT_COMBINED_ELEMENTS, ABSTRACT_ELEMENTS, COMBINED_ELEMENTS, DIVINE_ELEMENTS, ELEMENTS, UNSTABLE_ELEMENTS, VAULT_ELEMENTS,
} from '../data/ElementRoster';
import { CHARMS } from '../data/charms/CharmDefs';
import { getMasteryDef } from '../data/Mastery';
import { rollMutations } from '../data/MutationTree';
import { npcMasteryBinds } from '../data/NpcLoadout';
import { getElementUpgrades } from '../data/Upgrades';
import { BOONS } from './Boons';
import { legendFocuses } from './GenericFocuses';
import type { Foe, Rarity } from './LegendsTypes';
import { emptyBuild } from './LegendsTypes';
import { relicPool } from './Relics';

type Rng = () => number;

export const pick = <V>(a: readonly V[], rng: Rng): V => a[Math.floor(rng() * a.length)];
export function sample<V>(a: readonly V[], n: number, rng: Rng): V[] {
  const p = [...a], out: V[] = [];
  while (p.length && out.length < n) out.push(p.splice(Math.floor(rng() * p.length), 1)[0]);
  return out;
}
export function rollRarity(w: Record<Rarity, number>, rng: Rng): Rarity {
  let r = rng() * (w.common + w.rare + w.epic + w.legendary);
  for (const k of ['legendary', 'epic', 'rare'] as const) { if (r < w[k]) return k; r -= w[k]; }
  return 'common';
}

/** Who can be met on each map. Later maps reach further up the roster and keep everyone from the ones before. */
function roster(map: number): string[] {
  const lists = [[...ELEMENTS, ...COMBINED_ELEMENTS]];
  if (map >= 1) lists.push([...ABSTRACT_ELEMENTS, ...ABSTRACT_COMBINED_ELEMENTS]);
  if (map >= 2) lists.push([...VAULT_ELEMENTS, ...UNSTABLE_ELEMENTS, ...DIVINE_ELEMENTS]);
  return lists.flat().map((e) => e.id);
}

/** A map's champion: a base element on the first, something abstract on the second, anything at all past the end. */
export function championElement(map: number, not: string, rng: Rng): string {
  const pool = map === 0 ? ELEMENTS : map === 1 ? [...ABSTRACT_ELEMENTS, ...COMBINED_ELEMENTS] : [...ABSTRACT_ELEMENTS, ...ABSTRACT_COMBINED_ELEMENTS, ...COMBINED_ELEMENTS];
  return pick(pool.map((e) => e.id).filter((id) => id !== not), rng);
}

/**
 * Writes one foe. `depth` is squares climbed since the bottom of the first map (12 a map), and everything grows from
 * it: how well it plays, how far it has mutated, and how much it is carrying. A foe is written when its map is
 * drawn, so what the square shows is exactly who is standing there.
 */
export function writeFoe(o: { map: number; row: number; tier: number; rank: Foe['rank']; elementId?: string; not: string }, rng: Rng): Foe {
  const { tier, rank } = o, big = rank !== 'fight', boss = rank === 'boss' || rank === 'final';
  const depth = o.map * 12 + o.row + tier * 3;
  const elementId = o.elementId ?? pick(roster(o.map).filter((id) => id !== o.not), rng);
  const f: Foe = {
    ...emptyBuild(), elementId, rank,
    difficulty: Math.min(4, (o.map === 0 ? (o.row <= 4 ? 2 : 3) : o.map === 1 ? (o.row <= 5 ? 3 : 4) : 4) + (tier >= 3 ? 1 : 0) + (rank === 'elite' && o.map === 0 && o.row > 4 ? 1 : 0)),
    hpMult: +((1 + depth * 0.075) * (boss ? 1.75 : big ? 1.3 : 1) * (1 + tier * 0.12)).toFixed(2),
    dmgMult: +((1 + depth * 0.012) * (boss ? 1.1 : 1) * (1 + tier * 0.06)).toFixed(2),
  };
  // The Zodiac wears nothing. It is fought by its own rules (see Zodiac.ts), so there is nothing here to list.
  if (rank === 'final') return { ...f, difficulty: 4, hpMult: 1, dmgMult: 1 };
  const some = (n: number): number => Math.max(0, Math.floor(n + rng() * 0.99));
  const extra = big ? 2 : 0;

  const slots = getElementUpgrades(elementId).map((u) => u.slot);
  f.upgrades = sample(slots, boss ? slots.length : some(depth / 5 - 0.6 + (big ? 1 : 0)), rng);
  if (getMasteryDef(elementId) && (boss ? o.map >= 1 : rank === 'trial' || (depth >= 16 && rng() < (depth - 10) / 40))) {
    f.masteryOn = true;
    f.binds = npcMasteryBinds(elementId);
  }
  if (depth >= 9 && (boss || rng() < Math.min(0.8, depth / 40))) f.focus = pick(legendFocuses(elementId), rng);

  f.charms = sample(CHARMS.filter((c) => c.source.kind !== 'star'), Math.min(9, some(depth / 7 - 0.7) + extra), rng)
    .map((c) => ({ id: c.id, form: rng() < (depth - 14) / 30 ? 'greater' as const : 'base' as const }));
  const rarity = (): Rarity => rollRarity({ common: Math.max(0, 70 - depth * 3), rare: 40, epic: depth * 1.4, legendary: Math.max(0, depth - 14) }, rng);
  const relics = (n: number): void => {
    for (let i = 0; i < n; i++) {
      const r = rarity(), it = pick(relicPool('item', r === 'legendary' ? 'epic' : r), rng);
      if (!f.items.includes(it.id)) f.items.push(it.id);
    }
  };
  relics(Math.min(6, some(depth / 8 - 0.6) + (big ? 1 : 0)));
  f.artifacts = sample(relicPool('artifact'), Math.min(3, Math.floor(Math.max(0, depth - 11) / 12 + rng() * 0.6) + (boss ? 1 : 0)), rng).map((r) => r.id);
  for (let i = some(depth / 4.5 - 0.5) + extra; i > 0; i--) { const r = rarity(); f.boons.push(pick(BOONS.filter((b) => b.rarity === r), rng).id); }
  f.mutations = rollMutations(Math.min(40, Math.round(depth * 0.5) + (big ? 2 : 0) + (boss ? 3 : 0)), rng);
  return f;
}
