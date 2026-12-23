import type { FlatScreen, JourneyDef } from '../JourneyTypes';
import { BRANDMARK_JOURNEY } from './brandmark';
import { WATER_JOURNEY } from './water';
import { LIFE_JOURNEY } from './life';
import { AIR_JOURNEY } from './air';
import { EARTH_JOURNEY } from './earth';
import { ELECTRICITY_JOURNEY } from './electricity';
import { SLIME_JOURNEY } from './slime';
import { FATE_JOURNEY } from './fate';
import { SOUND_JOURNEY } from './sound';
import { LIGHT_JOURNEY } from './light';

/** The isles that can be escaped so far. An isle missing from here shows on the chart as not yet charted. */
export const JOURNEYS: Record<string, JourneyDef> = {};
for (const j of [BRANDMARK_JOURNEY, WATER_JOURNEY, LIFE_JOURNEY, AIR_JOURNEY, EARTH_JOURNEY, ELECTRICITY_JOURNEY, SLIME_JOURNEY, FATE_JOURNEY, SOUND_JOURNEY, LIGHT_JOURNEY]) if (j) JOURNEYS[j.isle] = j;

/** The chart: every isle, in order, with what hunts you there. Copy for the ones still to come. */
export const JOURNEY_CHART: { isle: string; name: string; color: number; hook: string; /** Out of five. */ rating: number }[] = [
  { isle: 'fire', name: 'Brandmark', color: 0xff6a1a, hook: 'Outrun the eruption', rating: 2 },
  { isle: 'water', name: 'The Drowned Reach', color: 0x2a8aff, hook: 'The tide decides the road', rating: 2 },
  { isle: 'life', name: 'Thornwild', color: 0x4ac84a, hook: 'Every bite takes root', rating: 3 },
  { isle: 'air', name: 'Highspire', color: 0xb8e4ff, hook: 'The only way is down', rating: 3 },
  { isle: 'earth', name: 'Bedrock Hold', color: 0xb89a6a, hook: 'Dig out of the tomb', rating: 2 },
  { isle: 'electricity', name: 'Voltreach', color: 0x5a8ad8, hook: 'Power for one thing at a time', rating: 3 },
  { isle: 'slime', name: 'Fangmire', color: 0x8ad040, hook: 'You are already poisoned', rating: 4 },
  { isle: 'fate', name: 'Lotterhaven', color: 0x88eecc, hook: 'The Wheel sets the rules', rating: 4 },
  { isle: 'sound', name: 'Choirholm', color: 0xe0c070, hook: 'They hunt by ear', rating: 4 },
  { isle: 'light', name: 'Solmara', color: 0xfff0a8, hook: 'The sun is the enemy', rating: 5 },
];

export const isJourneyOpen = (isle: string): boolean => !!JOURNEYS[isle];

const flat = new Map<string, FlatScreen[]>();

/** Every screen of an isle's journey, in walking order. */
export function journeyScreens(isle: string): FlatScreen[] {
  let list = flat.get(isle);
  if (!list) {
    list = [];
    JOURNEYS[isle]?.sections.forEach((s, si) => s.screens.forEach((def, i) => list!.push({ def, section: si, index: list!.length, first: i === 0 })));
    flat.set(isle, list);
  }
  return list;
}
