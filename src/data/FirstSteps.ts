import { isCheatMode } from './Cheats';

/**
 * A new player's first hour: one guided fight, then the title screen's doors a few at a time, by fights finished (won
 * or lost). Anyone who already had a save when this arrived has everything open, and so does whoever asks for it.
 *
 * Imports only `Cheats`, so anything may read it.
 */

const KEY = 'elemental_first_steps';
const PLAYER_SAVE = 'elemental_save';

interface Steps { done: boolean; guided: boolean; fights: number; told: number }

/** Every door on the title screen that starts shut, and how many finished fights open it. The guided one is the first. */
const OPENS = {
  duel: 1, online: 1, shop: 2, trophies: 2, campaign: 3, quests: 3, lab: 4, legends: 4, hub: 5, invasion: 6, stronghold: 6, ranked: 8,
} as const;
export type Door = keyof typeof OPENS;
const LAST = Math.max(...Object.values(OPENS));

function write(s: Steps): void {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage unavailable */ }
}

function read(): Steps {
  const open: Steps = { done: true, guided: true, fights: 0, told: 0 };
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { ...open, ...(JSON.parse(raw) as Partial<Steps>) };
    // First visit since this was built: a save means somebody who knows the game.
    const s: Steps = localStorage.getItem(PLAYER_SAVE) ? open : { done: false, guided: false, fights: 0, told: 0 };
    write(s);
    return s;
  } catch {
    return open;
  }
}

export const isNewPlayer = (): boolean => { const s = read(); return !s.done && !isCheatMode(); };
/** The guided fight is still ahead. */
export const needsGuide = (): boolean => isNewPlayer() && !read().guided;
/** How many more fights until a door opens; 0 when it is open. */
export const fightsUntil = (door: Door): number => (isNewPlayer() ? Math.max(0, OPENS[door] - read().fights) : 0);

/** What `ArenaScene` is started with for the guided fight (`src/guide/GuideKit.ts`). */
export const GUIDED_FIGHT = { elementId: 'fire', enemyElementId: 'water', difficulty: 1, mutations: [], playerFocus: null, guide: true };

export function openEverything(): void { write({ ...read(), done: true, guided: true }); }

/** A fight has ended, however it went. */
export function noteFightDone(): void {
  if (!isNewPlayer()) return;
  const s = read();
  s.guided = true;
  s.fights++;
  if (s.fights >= LAST) s.done = true;
  write(s);
}

/** Doors opened since this was last asked, for the title screen to announce. */
export function newlyOpen(): Door[] {
  const s = read();
  if (s.told >= s.fights || isCheatMode()) return [];
  const doors = (Object.keys(OPENS) as Door[]).filter((d) => OPENS[d] > s.told && OPENS[d] <= s.fights);
  write({ ...s, told: s.fights });
  return doors;
}
