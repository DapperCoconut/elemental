/** How many go up. */
export const PER_TEAM = 5;

/** The mountain's own potions: found in its chests, drunk in its battles, and nothing to do with the bag's. */
export type PotionId = 'tea' | 'salve' | 'dew' | 'bark' | 'whet' | 'bell' | 'plum';
export interface MountainPotion { id: PotionId; name: string; text: string; /** Bottle, and what is in it. */ color: string; /** Who it is for: somebody standing, somebody fallen, or the next turn. */ on: 'hurt' | 'fallen' | 'turn' }

export const POTIONS: readonly MountainPotion[] = [
  { id: 'tea', name: 'Peach Tea', text: 'Heals one of the team by half.', color: '#ffb07a', on: 'hurt' },
  { id: 'salve', name: 'Moss Salve', text: 'Heals one of the team fully.', color: '#7be08a', on: 'hurt' },
  { id: 'dew', name: 'Dawn Dew', text: 'A fallen one stands up with half health.', color: '#ffe66b', on: 'fallen' },
  { id: 'bark', name: 'Bark Skin', text: 'Hits do half in the next enemy turn.', color: '#b88752', on: 'turn' },
  { id: 'bell', name: 'Slow Bell', text: 'The next enemy turn ends 4 seconds sooner.', color: '#8fb6ff', on: 'turn' },
  { id: 'whet', name: 'Whetstone', text: 'Your next attack hits half again as hard.', color: '#d6dbe8', on: 'turn' },
  { id: 'plum', name: 'Swift Plum', text: 'Your next attack lasts 6 seconds longer.', color: '#c27aff', on: 'turn' },
];
export const potionOf = (id: string): MountainPotion | undefined => POTIONS.find((p) => p.id === id);
