import { ELEMENT_DATA_MAP } from '../data/ElementRoster';

/** Who stands on the mountain, and the battle that is on. The small screen (`MountainBattleScene`) runs it; the arena (`Rounds`) plays its turns. */
export interface Encounter { id: string; who: readonly string[]; hp: number; /** 0 to 1 up the mountain. */ h: number; say: string; place: string }
export const ENCOUNTERS: readonly Encounter[] = [
  { id: 'e1', who: ['life'], hp: 300, h: 0.05, say: 'The path starts with me.', place: 'KIRI MEADOW' },
  { id: 'e2', who: ['nature', 'water'], hp: 200, h: 0.16, say: 'Two of us. Pick one.', place: 'KIRI MEADOW' },
  { id: 'e3', who: ['hunt'], hp: 400, h: 0.27, say: 'I heard you from the meadow.', place: 'PINE STEPS' },
  { id: 'e4', who: ['earth', 'spore'], hp: 250, h: 0.38, say: 'Mind your feet.', place: 'PINE STEPS' },
  { id: 'e5', who: ['air', 'electricity'], hp: 260, h: 0.48, say: 'Long way down from here.', place: 'CLOUD CLIFFS' },
  { id: 'e6', who: ['ice'], hp: 520, h: 0.57, say: 'The falls froze for me.', place: 'CLOUD CLIFFS' },
  { id: 'e7', who: ['sound', 'paper'], hp: 290, h: 0.68, say: 'You can hear the blossom now.', place: 'WHITE FALLS' },
  { id: 'e8', who: ['fire', 'light'], hp: 310, h: 0.8, say: 'The trees do not burn. You might.', place: 'CHERRY GROVE' },
  { id: 'e9', who: ['shadow', 'hunt', 'ice'], hp: 250, h: 0.92, say: 'Nobody has come past us.', place: 'CHERRY GROVE' },
  { id: 'splice', who: ['splice'], hp: 1150, h: 1, say: '', place: 'THE SUMMIT' },
];
export const encounter = (id: string): Encounter => ENCOUNTERS.find((e) => e.id === id)!;
export const nameOf = (id: string): string => (id === 'splice' ? 'Splice' : ELEMENT_DATA_MAP[id]?.name ?? id);

export interface Foe { id: string; hp: number; max: number; /** What Devotion has talked into it so far: kept from turn to turn, as its wounds are. */ faith: number }
export type Turn = { kind: 'dodge'; /** Whose turn it is to attack. */ foe: number; short: boolean; guard: boolean } | { kind: 'attack'; foe: number; sec: number; mult: number };
export interface Battle { enc: Encounter; foes: Foe[]; round: number; /** What the arena should play next; it clears this as it takes it up. */ order: Turn | null; /** Set by the arena as a turn ends. */ over: 'done' | 'fell' | null; /** The arena stands, and can take orders. */ ready: boolean }
let on: Battle | null = null;
export const battle = (): Battle | null => on;
export function openBattle(id: string): Battle { const enc = encounter(id); return on = { enc, foes: enc.who.map((w) => ({ id: w, hp: enc.hp, max: enc.hp, faith: 0 })), round: 0, order: null, over: null, ready: false }; }
export function shutBattle(): void { on = null; }
