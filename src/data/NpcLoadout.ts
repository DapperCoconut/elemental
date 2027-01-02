import { getElementUpgrades } from './Upgrades';
import { MASTERY_DEFS, masteryBinds } from './Mastery';

/**
 * What a solo 1v1 bot brings into the arena beyond its base kit. Shaped exactly like the
 * online opponent's handshake payload, because it is consumed by the same ArenaScene
 * fields (`npcUpgrades` / `npcMasteryBinds` / `npcMasteryOn`) — a bot with a loadout is
 * mechanically indistinguishable from a remote player who owns the same things.
 */
export interface NpcLoadout {
  upgrades: string[];
  masteryOn: boolean;
  masteryBinds: Record<string, string>;
}

/**
 * The elements whose mastery ability a Nightmare bot can play. It is on C, so the bot keeps its
 * whole base kit too. The kit decides when to cast it. The rest run passive-only: Growth's Plague
 * Pal has no bot code, a bot cannot drive Subterfuge's Hijack, and Soul's Grave Mistake wakes a
 * hostile Alpha the AI would have to out-fight.
 *
 * Sand (`dune`) is missing for a different reason: its course autopilot falls off pillars
 * on purpose — a bot that never missed would make the element's one real cost invisible —
 * and Tempered Temptation makes a fall lethal. Handing it to the AI would be handing it a
 * suicide button. Nightmare Sand still gets the mastered look and Unsatiable's chain.
 */
const NPC_MASTERY_ELEMENTS = new Set([
  'fire', 'water', 'oil', 'life', 'earth', 'ice', 'gravity', 'crystal',
  'electricity', 'sand', 'slime', 'fate', 'metal', 'rubber', 'light', 'echo',
  'plasma', 'hunt', 'illusion', 'bind', 'death', 'chalk', 'psychic', 'clay',
  'marrow', 'tempest', 'dream', 'myth', 'fortune', 'magnet', 'sound', 'passion',
  'radiation', 'sugar', 'gunpowder', 'magic', 'silence', 'justice', 'magma',
  'gluttony', 'obsidian', 'mute', 'copper', 'snow', 'dune', 'flint', 'friction', 'authority', 'steel', 'pressure', 'lead', 'space', 'joviality',
]);

/** Upgrade slots granted per difficulty level. Below Hard a bot fights bare. */
const UPGRADE_SLOTS_BY_LEVEL: Record<number, number> = { 3: 3, 4: 4, 5: Infinity };

/**
 * The loadout a solo 1v1 bot of `elementId` fights with at `difficultyLevel` (1–5).
 * Hard draws 3 of the element's upgrade slots at random, Expert 4, Nightmare all of
 * them — regardless of what the player owns. Nightmare additionally switches the
 * element's mastery on (mastered look + passive) and the mastery ability it can play.
 */
export function buildNpcLoadout(elementId: string, difficultyLevel: number): NpcLoadout {
  const grant = UPGRADE_SLOTS_BY_LEVEL[difficultyLevel] ?? 0;
  const slots = getElementUpgrades(elementId).map((u) => u.slot);
  let upgrades: string[] = [];
  if (grant >= slots.length) {
    upgrades = slots;
  } else if (grant > 0) {
    const pool = [...slots];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    upgrades = pool.slice(0, grant);
  }

  const masteryOn = difficultyLevel >= 5 && !!MASTERY_DEFS[elementId];
  return {
    upgrades,
    masteryOn,
    masteryBinds: masteryOn ? npcMasteryBinds(elementId) : {},
  };
}

/** The mastery ability a bot can be trusted with, as binds. Empty: it fights with the passives alone. */
export function npcMasteryBinds(elementId: string): Record<string, string> {
  return NPC_MASTERY_ELEMENTS.has(elementId) ? masteryBinds(elementId) : {};
}
