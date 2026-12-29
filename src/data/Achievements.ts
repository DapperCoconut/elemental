export interface AchievementDef {
  id: string;
  name: string;
  emoji: string;
  description: string;
  /** Skin id granted on unlock (shown in the achievements list). */
  skinReward?: string;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'oops',
    name: 'Oops',
    emoji: '💥',
    description: "Blow yourself up with Fire's Flame Charge (Q+).",
    skinReward: 'candle',
  },
  {
    id: 'great-drought',
    name: 'The Great Drought',
    emoji: '🏜️',
    description: 'Carry five enemies at once on a single Tide Run (Water, Invasion).',
    skinReward: 'coral',
  },
  {
    id: 'sharpshooter',
    name: 'Unseen',
    emoji: '🌫️',
    description: 'Fill the stealth bar in a single fight (Air).',
    skinReward: 'sand',
  },
  {
    id: 'plants-vs-zombies',
    name: 'Plants vs Zombies',
    emoji: '🧟',
    description: 'Clear wave 8 of an Invasion while playing Life.',
    skinReward: 'wither',
  },
  {
    id: 'fifth-night',
    name: 'The Last Night',
    emoji: '🐻',
    description: 'Survive the golden disc\'s night on the broken computer in the Hush Court.',
    skinReward: 'animatronic',
  },
  {
    id: 'swoon',
    name: 'Swoon',
    emoji: '💘',
    description: 'Defeat an Expert Life opponent while playing Metal.',
    skinReward: 'roaring',
  },
  {
    id: 'unkillable',
    name: 'Unkillable',
    emoji: '🛡️',
    description: 'Take 400 damage in a single fight without dying, playing Shadow.',
    skinReward: 'angelic',
  },
];

export function getAchievementDef(id: string): AchievementDef | undefined {
  return ACHIEVEMENTS.find((a) => a.id === id);
}
