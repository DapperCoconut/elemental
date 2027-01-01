import { crateForWin } from '../../potions/Crates';
import { note } from '../../quests/Quests';
import * as Save from '../IslesSave';
import * as Quests from '../systems/Quests';
import type { FishDef } from '../IslesTypes';
import { deed, pay } from './Works';

/** A fish is yours: reeled in, or beaten. Returns what to say. */
export function landFish(f: FishDef, size: number, isle: string, campaign: boolean, water?: string): string[] {
  const best = Save.S().fishLog[f.id]?.best ?? 0, first = !Save.S().fishLog[f.id];
  Save.give(f.id, 1);
  Save.logFish(f.id, size);
  const msg = [`🎣 ${f.name}: ${size} cm${first ? '  (new!)' : size > best ? '  (record!)' : ''}`];
  msg.push(...Quests.notify({ kind: 'fish', fish: f.id }));
  note({ on: 'fish', fish: f.id, home: f.home, isle, size: (size - f.size[0]) / Math.max(1, f.size[1] - f.size[0]) });
  if (campaign) {
    msg.push(...deed(`fish:${f.id}`));
    if (water === 'caldera-lava') msg.push(...deed('lava'));
    if (water === 'corona-glasspool') msg.push(...deed('glass'));
  }
  return msg;
}

/** A fish that came out of the water swinging, and lost. */
export function beatFish(f: FishDef, size: number, isle: string, water?: string): string[] {
  const purse = pay([`coins:${12 + f.fight * 9}`, `crate:${crateForWin(8 + f.fight * 9)}`]);
  return [...landFish(f, size, isle, true, water), `+${purse[0]}`, purse[1], ...deed('fishfight')];
}

/** How likely a landed fish is to fight for it. */
export const wildness = (f: FishDef): number => f.wild ?? [0, 0.01, 0.03, 0.08, 0.2, 0.35][f.fight] ?? 0;
