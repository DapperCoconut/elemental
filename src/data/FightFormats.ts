/** Fights that go on past the player's fall: the Disgraced King's tags and Reality's vessels. */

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
   * `setPieceUsed` is the Disgraced King's addition: two of his bodies fire a once-per-fight
   * set piece off an HP threshold, and a body handed on below that threshold would open with
   * the set piece it had already spent.
   */
  bossResume?: { phaseIdx: number; hp: number; setPieceUsed?: boolean } | null;
  /**
   * Reality only. Five phases and, in one of them, two bodies — `bossResume`'s
   * single `{phaseIdx, hp}` cannot carry that, and widening it would drag every
   * King and Sovereign code path along. A parallel slot keeps them untouched.
   */
  realityResume?: RealityResumeState | null;
  /** Wood's Cycle of Life: where this bout's Woods fell. Their roots stay for every later element. */
  woodRoots?: { x: number; y: number }[];
}

/** Where the Reality fight stands when an element falls and the next one walks in. */
export interface RealityResumeState {
  phase: 'scripted' | 'prime' | 'split' | 'survivor' | 'final' | 'laststand';
  /** Reality's own pool — the prime/final/laststand body, or the survivor twin's. */
  hpMain: number;
  /** Split phase only. */
  hpChaos?: number;
  hpOrder?: number;
  /** Set the moment the first twin dies; decides the survivor and, later, the shard. */
  killOrder?: 'chaos-first' | 'order-first';
  /** The scripted 999 beam and its fake death screen have already run — never replay them. */
  fakeDeathDone: boolean;
  /** "You should have given up by now" has been said. */
  saidCuriousLine: boolean;
}

/** True for the Amalgam's lives system — one foe, several elements. */
export function isPledgeFight(t: TagTeamState | null | undefined): boolean {
  return t?.pledgesLeft !== undefined;
}

/**
 * The Disgraced King and the Devourer behind him are fought as a tag team:
 * three elements, two switches. Mechanically that is the pledge system — one
 * foe, several elements, every wound sticks — rather than a chain of opponents,
 * so it travels in the same `TagTeamState` and the same `bossResume` slot.
 */
export const KING_TAG_SWITCHES = 2;

/** A fresh tag-team run at the sealed door. */
export function freshKingTagTeam(): TagTeamState {
  return {
    enemies: ['king'],
    index: 0,
    enemyHp: null,
    usedElements: [],
    pledgesLeft: KING_TAG_SWITCHES,
    bossResume: null,
  };
}

/**
 * A fresh run at Reality. The whole unlocked roster is the bench: every element
 * is one life and fights at most once, so a save with the full game open walks
 * in with up to ~50 lives — and needs them.
 */
export function freshRealityTagTeam(unlockedCount: number): TagTeamState {
  return {
    enemies: ['reality'],
    index: 0,
    enemyHp: null,
    usedElements: [],
    pledgesLeft: Math.max(0, unlockedCount - 1),
    bossResume: null,
    realityResume: null,
  };
}

/** One line for briefings and scouting reports. */
