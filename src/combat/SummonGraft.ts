/**
 * The contract behind Splice's Graft (F).
 *
 * Graft cuts through a circle and every summon inside it changes hands. An enemy's summon becomes
 * the caster's: it now fights for them, against their enemies. One of the caster's own summons
 * is "grafted": tougher and harder-hitting, stacking up to {@link GRAFT_MAX_STACKS} times.
 *
 * It is the sibling of `SummonPurge` (Ruin's Spikes, which destroys the same things), and for
 * the same reason it is one method per kit rather than a central registry: only the kit knows
 * which of its objects is a thing somebody summoned, and how to hand it to the other side.
 *
 * Rules for an implementation:
 * - Same scope as `purgeSummons`: things somebody built or summoned that walk, fly, shoot or
 *   stand on the field (creatures, soldiers, turrets, pylons, buildings). Never projectiles in
 *   flight, puddles, auras, decals, status effects, and never a `Fighter`.
 * - `owner !== caster` (the enemy's): flip its owner to `caster`. From the next frame it must
 *   target the caster's enemies, its damage must land on them (and credit the caster), and the
 *   caster's side must be able to keep it alive the way the original owner could. Clear any
 *   target lock it had. Skip anything that cannot meaningfully change sides (bound to its
 *   owner's body, a form, an orbiting part of the owner) instead of half-converting it.
 * - `owner === caster` (the caster's own): call {@link graftBoost} with the object. If it returns
 *   true, multiply the object's current and max health by {@link GRAFT_HP_MULT} (when it has
 *   health). Every place the kit deals that object's damage multiplies by {@link graftDamageMult}.
 *   A converted summon is not boosted by the same cast.
 * - Call `report` once per object affected, with where it stands and whether it changed sides.
 * - Return how many objects were affected.
 * - `dryRun`: change nothing at all — only count and `report` what *would* be affected (the bot
 *   reads it to decide where Graft is worth casting). Must be side-effect free.
 * - Online: the cast runs on both machines (Splice relays it), so the conversion is applied
 *   to each machine's own copy of the board. Do not relay it again.
 */
export interface SummonGraftTarget {
  graftSummons(
    x: number, y: number, radius: number, caster: 'player' | 'npc',
    report?: (px: number, py: number, converted: boolean) => void,
    dryRun?: boolean,
  ): number;
}

/** Health multiplier per graft on your own summon. */
export const GRAFT_HP_MULT = 1.5;
/** Damage bonus per graft stack (additive per stack: 1 stack = ×1.3, 2 = ×1.6). */
export const GRAFT_DMG_PER_STACK = 0.3;
/** How many times one summon can be grafted. */
export const GRAFT_MAX_STACKS = 2;

const stacks = new WeakMap<object, number>();

/**
 * Graft one of the caster's own summons. Returns true when a stack was added (the kit then
 * applies {@link GRAFT_HP_MULT} to its health); false when it is already at the cap.
 */
export function graftBoost(obj: object): boolean {
  const n = stacks.get(obj) ?? 0;
  if (n >= GRAFT_MAX_STACKS) return false;
  stacks.set(obj, n + 1);
  return true;
}

/** How many times `obj` has been grafted (0 if never). */
export function graftStacks(obj: object): number {
  return stacks.get(obj) ?? 0;
}

/** The damage multiplier for a summon: 1 when never grafted. */
export function graftDamageMult(obj: object): number {
  return 1 + GRAFT_DMG_PER_STACK * (stacks.get(obj) ?? 0);
}
