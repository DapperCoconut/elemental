/**
 * How many a side a plain duel is, picked beside the difficulty on both of its set-up screens. (Duo and Tag Team
 * under the difficulty plates are separate modes with a fixed difficulty and purse of their own.)
 */
export type DuelFormat = 'duel' | 'pair' | 'tag';

export interface DuelFormatDef {
  id: DuelFormat;
  label: string;
  sub: string;
  /** What a win is worth, times a one-on-one at the same difficulty. */
  pay: number;
}

export const DUEL_FORMATS: readonly DuelFormatDef[] = [
  { id: 'duel', label: '1V1', sub: 'You and one foe', pay: 1 },
  { id: 'pair', label: '2V2', sub: 'With a bot ally', pay: 1.5 },
  { id: 'tag', label: 'TAG TEAM', sub: 'Three each', pay: 2.5 },
];

export const formatPay = (f: DuelFormat | undefined): number => DUEL_FORMATS.find((x) => x.id === f)?.pay ?? 1;

/** The second body on each side of a 2V2. */
export interface PairSetup { ally: string; foe: string }
