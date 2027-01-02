import type Phaser from 'phaser';
import { unlockElement, isElementUnlocked, getEquippedFocus } from '../../data/PlayerData';
import { bag, takePotion } from '../../potions/PotionSave';
import { bottleWorth, parseBottle } from '../../potions/PotionDefs';
import * as Save from '../IslesSave';
import type { IslesFightPayload, Pt } from '../IslesTypes';

/**
 * The seven rune stones of the Seas of Oblivion. Each stands somewhere in the open ocean (`OblivionScene`) and shows
 * what it wants poured on it only to someone who has sailed up to it. Fed, it stays awake for good, and the giant sea
 * worm under it can be fought from the deck as often as it takes (`SinWorms`).
 */

export type SinId = 'wrath' | 'sloth' | 'envy' | 'greed' | 'lust' | 'pride' | 'gluttony';

export interface Sin {
  id: SinId;
  name: string;
  /** The worm. */
  worm: string;
  title: string;
  /** Where the stone stands on the sea chart, 0–1 like an isle's. */
  at: Pt;
  color: number;
  /** Potions by id, any size. */
  needs: { id: string; n: number }[];
  /** Cut into the stone. */
  verse: string;
  /** What to know before the fight. */
  warning: string;
  /** Element unlocked by killing it. An element id, not a sin: `gluttony` here is Wood, which Sloth gives. */
  element: string;
}

export const SINS: Sin[] = [
  {
    id: 'wrath', name: 'Rune of Wrath', worm: 'WRATH', title: 'The Boiling Worm', at: { x: 0.32, y: 0.44 }, color: 0xff4a2a, element: 'sugar',
    needs: [{ id: 'damage', n: 3 }, { id: 'burning', n: 1 }],
    verse: 'Strike me and I will strike sooner.',
    warning: 'Fast and strong, and faster with every wound. Near death it does not stop.',
  },
  {
    id: 'sloth', name: 'Rune of Sloth', worm: 'SLOTH', title: 'The Snowbound Worm', at: { x: 0.36, y: 0.1 }, color: 0xa8dcf4, element: 'gluttony',
    needs: [{ id: 'heal', n: 2 }, { id: 'swift', n: 1 }],
    verse: 'I will get up tomorrow.',
    warning: 'Slow, and very hard to kill. Its cold drags at your feet and its spit fouls the deck.',
  },
  {
    id: 'envy', name: 'Rune of Envy', worm: 'ENVY', title: 'The Black and the White', at: { x: 0.69, y: 0.68 }, color: 0x7af0a8, element: 'illusion',
    needs: [{ id: 'gamble', n: 1 }, { id: 'speed', n: 1 }, { id: 'clock', n: 1 }],
    verse: 'Whatever she has, I want.',
    warning: 'Two worms that hunt together. Hurt one far more than the other and the other takes it badly.',
  },
  {
    id: 'greed', name: 'Rune of Greed', worm: 'GREED', title: 'The Gilded Worm', at: { x: 0.07, y: 0.9 }, color: 0xffc83a, element: 'fortune',
    needs: [{ id: 'economy', n: 1 }, { id: 'angler', n: 1 }],
    verse: 'Come rich. Leave otherwise.',
    warning: 'It has more health and hits harder the more coins you carry. Break the treasure it throws and keep what falls out.',
  },
  {
    id: 'lust', name: 'Rune of Lust', worm: 'LUST', title: 'The Wired Worm', at: { x: 0.64, y: 0.4 }, color: 0xff4fc0, element: 'romance',
    needs: [{ id: 'charge', n: 1 }, { id: 'harmony', n: 1 }],
    verse: 'Look all you like. You cannot touch.',
    warning: 'Its lasers bounce, and nothing hurts it until its force field nodes are broken.',
  },
  {
    id: 'pride', name: 'Rune of Pride', worm: 'PRIDE', title: 'The Crowned Worm', at: { x: 0.92, y: 0.06 }, color: 0xb07aff, element: 'conquest',
    needs: [{ id: 'brawler', n: 2 }, { id: 'progression', n: 1 }],
    verse: 'I do not fight. I am fought for.',
    warning: 'It cannot be hurt while it has a brood. Every wormling you kill takes a piece of it.',
  },
  {
    id: 'gluttony', name: 'Rune of Gluttony', worm: 'GLUTTONY', title: 'The Bottomless Worm', at: { x: 0.44, y: 0.94 }, color: 0x9ad83a, element: 'gum',
    needs: [{ id: 'sea', n: 1 }, { id: 'vile', n: 1 }, { id: 'heal', n: 2 }],
    verse: 'More.',
    warning: 'Hurt it enough before its belly empties, or it eats and heals. Its acid eats the deck you stand on.',
  },
];
export const getSin = (id: string): Sin | undefined => SINS.find((s) => s.id === id);

export interface RuneState { seen?: boolean; poured: number[]; lit?: boolean; slain?: number }
export function runeOf(id: SinId): RuneState {
  const r = Save.S().runes, sin = getSin(id)!;
  r[id] ??= { poured: sin.needs.map(() => 0) };
  return r[id];
}

/** The bottles in the bag that would do for one need, cheapest first. A mixture is not one potion. */
export function bottlesFor(potion: string): string[] {
  return Object.entries(bag()).filter(([k, n]) => {
    const b = n > 0 ? parseBottle(k) : null;
    return !!b && !b.isle && b.parts.length === 1 && b.parts[0] === potion;
  }).map(([k]) => k).sort((a, b) => bottleWorth(a) - bottleWorth(b));
}

/** Pour one. True if the stone took it. */
export function pour(id: SinId, need: number): boolean {
  const sin = getSin(id)!, st = runeOf(id), want = sin.needs[need];
  if (st.lit || st.poured[need] >= want.n) return false;
  const key = bottlesFor(want.id)[0];
  if (!key || !takePotion(key)) return false;
  st.poured[need]++;
  if (sin.needs.every((n, i) => st.poured[i] >= n.n)) st.lit = true;
  Save.persist();
  return true;
}

export const SIN_COINS = 900;
const AGAIN_COINS = 200;
/** The worm is dead. What it was worth, and the element the first time. */
export function slay(id: SinId): { coins: number; element: string | null; first: boolean } {
  const st = runeOf(id), sin = getSin(id)!, first = !st.slain, fresh = !isElementUnlocked(sin.element);
  st.slain = (st.slain ?? 0) + 1;
  const coins = first ? SIN_COINS : AGAIN_COINS;
  Save.addCoins(coins);
  unlockElement(sin.element);
  return { coins, element: fresh ? sin.element : null, first };
}

/** Where the ship is, kept while a fight takes the screen. Not saved: quitting the game puts you back ashore. */
export interface Trip { x: number; y: number; heading: number; hull: number; haul: number; area: string; pos: Pt; seed: number; done?: string[] }
let trip: Trip | null = null;
export const getTrip = (): Trip | null => trip;
export const setTrip = (t: Trip | null): void => { trip = t; };

/** Straight to the deck with the worm coming up. */
export function fightSin(scene: Phaser.Scene, id: SinId): void {
  const s = Save.S(), dest = `sin:${id}`;
  const payload: IslesFightPayload = {
    slot: Save.activeIndex(), kind: 'voyage', id: dest, voyage: { dest }, area: trip?.area ?? s.area, pos: trip?.pos ?? s.pos, hard: s.hard,
  };
  scene.scene.start('ArenaScene', { elementId: s.element, enemyElementId: 'water', difficulty: 1, isles: payload, playerFocus: getEquippedFocus(s.element) });
}
