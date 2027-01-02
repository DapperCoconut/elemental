/** Fights that go on past the player's fall: Venom's tags. */

/**
 * Tag-team run state, carried between ArenaScene restarts and the element
 * re-select on death. The Amalgam's pledge system is the same machinery with a
 * one-entry `enemies` list and a fall counter — see `pledgesLeft`.
 */
export interface TagTeamState {
  enemies: string[];
  index: number;
  /** Carried HP for the current enemy after a player death — damage sticks. */
  enemyHp: number | null;
  /** Elements burned by deaths. Each element fights at most once per bout. */
  usedElements: string[];
  /**
   * Pledge fights only: falls still owed to you. Hits zero and the next death ends the
   * bout. Absent on an ordinary tag-team chain, where the enemy list is the limit.
   */
  pledgesLeft?: number;
  /**
   * Pledge fights against a phased Sovereign: the body the next element inherits. A boss's
   * HP lives in per-phase pools, so `enemyHp` alone would hand the Amalgam its first phase
   * back every time somebody died.
   *
   * `eaten` is Venom's: the elements he has taken in, which decide what his body is.
   */
  bossResume?: { phaseIdx: number; hp: number; eaten?: string[] } | null;
  /** Wood's Cycle of Life: where this bout's Woods fell. Their roots stay for every later element. */
  woodRoots?: { x: number; y: number }[];
}

/** True for the Amalgam's lives system — one foe, several elements. */
export function isPledgeFight(t: TagTeamState | null | undefined): boolean {
  return t?.pledgesLeft !== undefined;
}

/**
 * Venom is fought as a tag team, both ways:
 * three elements, two switches. Mechanically that is the pledge system — one
 * foe, several elements, every wound sticks — rather than a chain of opponents,
 * so it travels in the same `TagTeamState` and the same `bossResume` slot.
 */
export const VENOM_TAG_SWITCHES = 2;

/** A fresh tag-team run under Venom's counter. */
export function freshVenomTagTeam(): TagTeamState {
  return {
    enemies: ['venom-beast'],
    index: 0,
    enemyHp: null,
    usedElements: [],
    pledgesLeft: VENOM_TAG_SWITCHES,
    bossResume: null,
  };
}

/** One line for briefings and scouting reports. */
