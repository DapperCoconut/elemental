import { CharmEffect, describeCharm, mergeCharms } from '../data/charms/CharmTypes';

/**
 * Potions: the only things you use up in Elemental. Pure data and pure functions; `PotionSave` remembers who has
 * what, `PotionsKit` makes the fight ones real.
 *
 * A bottle is written as a key, `<id>:<size>`, or `<id>+<id>:<size>` for two mixed in the Lab. The size only says how
 * long it lasts. `x` is an X-potion: much stronger, and gone after one fight.
 */

export type PotionSize = 'l' | 'b' | 'g' | 'x';
export const SIZES: Record<PotionSize, { name: string; vessel: string; fights: number; minutes: number }> = {
  l: { name: 'Lesser', vessel: 'a small vial', fights: 1, minutes: 10 },
  b: { name: 'Basic', vessel: 'a chemical flask', fights: 2, minutes: 20 },
  g: { name: 'Greater', vessel: 'a metal canteen', fights: 3, minutes: 30 },
  x: { name: 'X', vessel: 'an X-marked flask', fights: 1, minutes: 10 },
};

/**
 * What drinking one does with it:
 * `fight` lasts a number of fights; `timed` runs on a clock; `quest` is poured on a quest; `once` works there and then;
 * `held` waits in the bag for its moment (Divine Respite, the Chalice); `sea` is for fishing; `inert` does nothing yet;
 * `splash` is held out and thrown (`SplashHand`), never in a fight.
 */
export type PotionUse = 'fight' | 'timed' | 'quest' | 'once' | 'held' | 'sea' | 'inert' | 'splash';
export type PotionEmblem =
  | 'skull' | 'plus' | 'wing' | 'cog' | 'flame' | 'fish' | 'leaf' | 'feather' | 'fist' | 'bolt' | 'fang' | 'dice' | 'note' | 'halo'
  | 'hook' | 'pick' | 'coin' | 'arrow' | 'sword' | 'heart' | 'eye' | 'cup' | 'pumpkin' | 'cauldron' | 'mug' | 'snowflake' | 'burst' | 'wilt' | 'bee';

export interface PotionDef {
  id: string;
  name: string;
  color: number;
  emblem: PotionEmblem;
  use: PotionUse;
  /** The isle it is brewed on. */
  isle?: string;
  /** What it does, normal and X. */
  text: string;
  xText?: string;
  /** Numbers for `CharmsKit`, for the fight potions that are only numbers. */
  effect?: CharmEffect;
  xEffect?: CharmEffect;
  /** Shards for a Basic one. */
  worth: number;
  /** Comes in one size only. */
  oneSize?: boolean;
}

const list: PotionDef[] = [
  // Found everywhere.
  { id: 'damage', name: 'Damage Potion', color: 0xe2374a, emblem: 'skull', use: 'fight', worth: 30, text: '+15% damage.', xText: '+35% damage.', effect: { stats: { damage: 15 } }, xEffect: { stats: { damage: 35 } } },
  { id: 'heal', name: 'Heal Potion', color: 0x43c463, emblem: 'plus', use: 'fight', worth: 30, text: 'Once a fight, dropping to 50 HP heals 50 at once.', xText: 'Once a fight, dropping to 50 HP heals 120 at once.' },
  { id: 'speed', name: 'Speed Potion', color: 0x3f8cf0, emblem: 'wing', use: 'fight', worth: 30, text: '+12% move speed and +20% dash distance.', xText: '+26% move speed and +45% dash distance.', effect: { stats: { speed: 12 } }, xEffect: { stats: { speed: 26 } } },
  { id: 'clock', name: 'Clock Potion', color: 0xf08a2a, emblem: 'cog', use: 'fight', worth: 30, text: '12% shorter cooldowns.', xText: '28% shorter cooldowns.', effect: { stats: { cdr: 12 } }, xEffect: { stats: { cdr: 28 } } },

  // One for each isle.
  { id: 'burning', name: 'Burning Potion', color: 0xff6a1a, emblem: 'flame', use: 'fight', isle: 'fire', worth: 70, text: 'Damage over time does 30% more and lasts 25% longer.', xText: 'Damage over time does 70% more and lasts 50% longer.', effect: { stats: { dotDmg: 30, dotDur: 25 } }, xEffect: { stats: { dotDmg: 70, dotDur: 50 } } },
  { id: 'sea', name: 'Sea Potion', color: 0x2aa8c8, emblem: 'fish', use: 'sea', isle: 'water', worth: 60, oneSize: true, text: 'Name a fish. Your next 5 catches are 4 times as likely to be it.', xText: 'Name a fish. Your next 8 catches are 12 times as likely to be it.' },
  { id: 'growth', name: 'Growth Potion', color: 0x7ac943, emblem: 'leaf', use: 'once', isle: 'life', worth: 160, oneSize: true, text: '+10 max HP, for good. Five in a lifetime.', xText: '+20 max HP, for good. Counts as one of your five.' },
  { id: 'swift', name: 'Swift-Skip Potion', color: 0xbfe6f5, emblem: 'feather', use: 'quest', isle: 'air', worth: 90, oneSize: true, text: 'Finishes 20% of a quest\'s counted tasks. Once a quest.', xText: 'Finishes 40% of a quest\'s counted tasks. Once a quest.' },
  { id: 'brawler', name: 'Brawler Brew', color: 0xb07a48, emblem: 'fist', use: 'fight', isle: 'earth', worth: 70, text: 'Near your target: +15% damage and 12% less damage taken.', xText: 'Near your target: +32% damage and 25% less damage taken.', effect: { when: { close: { damage: 15, armor: 12 } } }, xEffect: { when: { close: { damage: 32, armor: 25 } } } },
  { id: 'charge', name: 'Charge Potion', color: 0xffe14a, emblem: 'bolt', use: 'fight', isle: 'electricity', worth: 90, text: 'Your other potions are 25% stronger. Drinking it adds 10 minutes to each timed potion that is running.', xText: 'Your other potions are 60% stronger. Drinking it adds 20 minutes to each timed potion that is running.' },
  { id: 'vile', name: 'Vile Potion', color: 0x8fd61e, emblem: 'fang', use: 'quest', isle: 'slime', worth: 80, oneSize: true, text: 'A quest asks half as much again, and pays half as much again. Up to 3 on one quest.', xText: 'Counts as two Vile Potions on the same quest.' },
  { id: 'gamble', name: 'Gamble Potion', color: 0xd24ae0, emblem: 'dice', use: 'fight', isle: 'fate', worth: 60, text: 'Has the effects of two other potions, rolled as you drink it.', xText: 'Has the effects of two other X-potions, rolled as you drink it.' },
  { id: 'harmony', name: 'Harmony Potion', color: 0x9aa8ff, emblem: 'note', use: 'fight', isle: 'sound', worth: 90, text: 'Wear one more charm of your choice, and every charm is 10% stronger.', xText: 'Wear one more charm of your choice, and every charm is 25% stronger.' },
  { id: 'respite', name: 'Divine Respite', color: 0xfff0a8, emblem: 'halo', use: 'held', isle: 'light', worth: 400, oneSize: true, text: 'Drink it when you die to carry on the same fight at half health. Once a fight.', xText: 'Drink it when you die to carry on the same fight at full health. Once a fight.' },

  // On a clock.
  { id: 'angler', name: 'Angler Potion', color: 0x2ad0a8, emblem: 'hook', use: 'timed', worth: 60, text: 'Fish bite twice as fast, and rare ones twice as often.', xText: 'Fish bite three times as fast, and rare ones four times as often.' },
  { id: 'mining', name: 'Mining Potion', color: 0x9a8a7a, emblem: 'pick', use: 'timed', worth: 80, text: 'Double damage to the rocks and crystals of the mine.', xText: 'Triple damage to the rocks and crystals of the mine.' },
  { id: 'economy', name: 'Economy Potion', color: 0xf0c030, emblem: 'coin', use: 'timed', worth: 120, text: '+25% shards, corrupt shards, coins and orbs from everything you earn.', xText: '+60% shards, corrupt shards, coins and orbs from everything you earn.' },
  { id: 'progression', name: 'Progression Potion', color: 0x5a7aff, emblem: 'arrow', use: 'timed', worth: 110, text: 'Mastery and Splice attunement progress count 50% more.', xText: 'Mastery and Splice attunement progress count twice over.' },
  { id: 'slayer', name: 'Slayer Potion', color: 0x9a2a5a, emblem: 'sword', use: 'timed', worth: 90, text: '+30% damage to husks.', xText: '+70% damage to husks.' },

  // Grown from the garden's event seeds, and got no other way.
  { id: 'pumpkin', name: 'Pumpkin Potion', color: 0xff8a1e, emblem: 'pumpkin', use: 'fight', worth: 80, text: '+8% move speed, and +30% damage to foes below 30% HP.', xText: '+18% move speed, and +70% damage to foes below 30% HP.', effect: { stats: { speed: 8 }, when: { foeLow: { damage: 30 } } }, xEffect: { stats: { speed: 18 }, when: { foeLow: { damage: 70 } } } },
  { id: 'witch', name: 'Witch\'s Brew', color: 0x9a4af0, emblem: 'cauldron', use: 'fight', worth: 80, text: '+8% damage, and 8% of the damage you deal heals you.', xText: '+18% damage, and 18% of the damage you deal heals you.', effect: { stats: { damage: 8, lifesteal: 8 } }, xEffect: { stats: { damage: 18, lifesteal: 18 } } },
  { id: 'cocoa', name: 'Hot Cocoa Potion', color: 0x9a5a34, emblem: 'mug', use: 'fight', worth: 80, text: 'Heals 1 HP a second.', xText: 'Heals 2.5 HP a second.', effect: { stats: { regen: 1 } }, xEffect: { stats: { regen: 2.5 } } },
  { id: 'frost', name: 'Frost Potion', color: 0x9adcff, emblem: 'snowflake', use: 'fight', worth: 80, text: '10% less damage taken, and an 8% chance to dodge a hit.', xText: '22% less damage taken, and an 18% chance to dodge a hit.', effect: { stats: { armor: 10, dodge: 8 } }, xEffect: { stats: { armor: 22, dodge: 18 } } },

  // Got in one way only.
  { id: 'cure', name: 'The Cure', color: 0xf4f4ff, emblem: 'heart', use: 'once', worth: 1500, oneSize: true, text: 'You can hold one more potion before you are intoxicated, for good.' },
  { id: 'nightmare', name: 'Nightmare Potion', color: 0x5a2a8a, emblem: 'eye', use: 'inert', worth: 200, oneSize: true, text: 'It does nothing. For now.' },
  { id: 'chalice', name: 'Chalice of Eternity', color: 0xffd86a, emblem: 'cup', use: 'held', worth: 0, oneSize: true, text: 'Pour a potion into it and that potion never wears off in the campaign.' },

  // Thrown. (New potions go at the end: a cheat profile is stocked from where it left off.)
  { id: 'blast', name: 'Splash Blast Potion', color: 0xff5a3a, emblem: 'burst', use: 'splash', worth: 60, oneSize: true, text: 'Throw it in the mine: 650 damage to every rock and crystal it splashes.', xText: 'Throw it in the mine: 2,400 damage to every rock and crystal on the floor.' },
  { id: 'weaken', name: 'Splash Weakening Potion', color: 0x9a7ae0, emblem: 'wilt', use: 'splash', worth: 220, oneSize: true, text: 'Throw it at a campaign foe before you fight: they do 20% less damage in that fight.' },
  { id: 'grow', name: 'Splash Growth Potion', color: 0x6fdc4a, emblem: 'leaf', use: 'splash', worth: 70, oneSize: true, text: 'Throw it in a garden: every plant it splashes grows 3 hours at once.', xText: 'Throw it in a garden: every plant it splashes grows 12 hours at once.' },
  { id: 'pollen', name: 'Splash Pollination Potion', color: 0xffcf3a, emblem: 'bee', use: 'splash', worth: 260, oneSize: true, text: 'Throw it at one growing plant: bees pollinate it and it bears double. In the Hub\'s garden it may hold a Wax Shard.' },

  // Brewed at one court's notice board, out of what only that court has.
  { id: 'magmaskin', name: 'Magmaskin Potion', color: 0xc8401a, emblem: 'flame', use: 'fight', worth: 90, text: '8% less damage taken, and 15% of it is thrown back.', xText: '18% less damage taken, and 35% of it is thrown back.', effect: { stats: { armor: 8, reflect: 15 } }, xEffect: { stats: { armor: 18, reflect: 35 } } },
  { id: 'cinderjaw', name: 'Cinderjaw Potion', color: 0x8a1a10, emblem: 'fang', use: 'fight', worth: 110, text: '+10% critical chance, and crits hit 30% harder.', xText: '+22% critical chance, and crits hit 70% harder.', effect: { stats: { crit: 10, critDmg: 30 } }, xEffect: { stats: { crit: 22, critDmg: 70 } } },
  { id: 'sunspill', name: 'Sunspill Potion', color: 0xffd86a, emblem: 'bolt', use: 'fight', worth: 100, text: 'Your ultimate needs 12% less charge and starts 15% full.', xText: 'Your ultimate needs 25% less charge and starts 40% full.', effect: { stats: { ultCost: 12, ultStart: 15 } }, xEffect: { stats: { ultCost: 25, ultStart: 40 } } },
  { id: 'mead', name: 'Candle Mead', color: 0xe8a83a, emblem: 'mug', use: 'fight', worth: 90, text: '+20 max HP, and every heal is 12% stronger.', xText: '+45 max HP, and every heal is 30% stronger.', effect: { stats: { maxHp: 20, heal: 12 } }, xEffect: { stats: { maxHp: 45, heal: 30 } } },

  // Two from the courts of each of the other isles, brewed at the workbench.
  { id: 'pearlskin', name: 'Pearlskin Potion', color: 0xe8f4ff, emblem: 'heart', use: 'fight', worth: 90, text: 'Start every fight with a 25 HP shield, and 5% less damage taken.', xText: 'Start every fight with a 60 HP shield, and 12% less damage taken.', effect: { stats: { shieldHp: 25, armor: 5 } }, xEffect: { stats: { shieldHp: 60, armor: 12 } } },
  { id: 'inkblot', name: 'Inkblot Potion', color: 0x3a3ab0, emblem: 'feather', use: 'fight', worth: 90, text: 'For 3s after being hit: a 15% chance to dodge, and +12% move speed.', xText: 'For 3s after being hit: a 32% chance to dodge, and +26% move speed.', effect: { when: { hurt: { dodge: 15, speed: 12 } } }, xEffect: { when: { hurt: { dodge: 32, speed: 26 } } } },
  { id: 'marrowmilk', name: 'Marrow Milk', color: 0xf0e4c8, emblem: 'mug', use: 'fight', worth: 90, text: '+35 max HP.', xText: '+85 max HP.', effect: { stats: { maxHp: 35 } }, xEffect: { stats: { maxHp: 85 } } },
  { id: 'briarheart', name: 'Briarheart Potion', color: 0xd84a7a, emblem: 'leaf', use: 'fight', worth: 90, text: '20% of the damage you take is thrown back, and you heal 0.5 HP a second.', xText: '45% of the damage you take is thrown back, and you heal 1.2 HP a second.', effect: { stats: { reflect: 20, regen: 0.5 } }, xEffect: { stats: { reflect: 45, regen: 1.2 } } },
  { id: 'stardust', name: 'Stardust Potion', color: 0x6ae0ff, emblem: 'burst', use: 'fight', worth: 100, text: '+25% damage for the first 10 seconds of a fight.', xText: '+60% damage for the first 10 seconds of a fight.', effect: { when: { opening: { damage: 25 } } }, xEffect: { when: { opening: { damage: 60 } } } },
  { id: 'featherfall', name: 'Featherfall Potion', color: 0xd8ecff, emblem: 'wing', use: 'fight', worth: 95, text: 'An 8% chance to dodge a hit, and +7% move speed.', xText: 'An 18% chance to dodge a hit, and +16% move speed.', effect: { stats: { dodge: 8, speed: 7 } }, xEffect: { stats: { dodge: 18, speed: 16 } } },
  { id: 'stonebelly', name: 'Stonebelly Potion', color: 0x9a8a78, emblem: 'fist', use: 'fight', worth: 95, text: 'Standing still: 20% less damage taken, and +10% damage.', xText: 'Standing still: 42% less damage taken, and +24% damage.', effect: { when: { still: { armor: 20, damage: 10 } } }, xEffect: { when: { still: { armor: 42, damage: 24 } } } },
  { id: 'mirage', name: 'Mirage Potion', color: 0xf0c878, emblem: 'eye', use: 'fight', worth: 95, text: 'Far from your target: +12% damage, and a 10% chance to dodge.', xText: 'Far from your target: +28% damage, and a 24% chance to dodge.', effect: { when: { far: { damage: 12, dodge: 10 } } }, xEffect: { when: { far: { damage: 28, dodge: 24 } } } },
  { id: 'overclock', name: 'Overclock Potion', color: 0x7affc0, emblem: 'cog', use: 'fight', worth: 110, text: '8% shorter cooldowns, and +20% damage for 6s after your ultimate.', xText: '18% shorter cooldowns, and +48% damage for 6s after your ultimate.', effect: { stats: { cdr: 8 }, when: { ult: { damage: 20 } } }, xEffect: { stats: { cdr: 18 }, when: { ult: { damage: 48 } } } },
  { id: 'rubberblood', name: 'Rubberblood Potion', color: 0xe07a8a, emblem: 'heart', use: 'fight', worth: 100, text: 'Hits of 25 or more do 25% less.', xText: 'Hits of 25 or more do 55% less.', effect: { powers: { bigHit: 25 } }, xEffect: { powers: { bigHit: 55 } } },
  { id: 'nightshade', name: 'Nightshade Potion', color: 0x6a3aa0, emblem: 'wilt', use: 'fight', worth: 105, text: 'Damage over time does 20% more, and +15% critical chance against foes below 30% HP.', xText: 'Damage over time does 48% more, and +35% critical chance against foes below 30% HP.', effect: { stats: { dotDmg: 20 }, when: { foeLow: { crit: 15 } } }, xEffect: { stats: { dotDmg: 48 }, when: { foeLow: { crit: 35 } } } },
  { id: 'chainbreaker', name: 'Chainbreaker Potion', color: 0xa0a0b0, emblem: 'fang', use: 'fight', worth: 105, text: 'Below 35% HP: +28% damage and 12% less damage taken.', xText: 'Below 35% HP: +65% damage and 28% less damage taken.', effect: { when: { low: { damage: 28, armor: 12 } } }, xEffect: { when: { low: { damage: 65, armor: 28 } } } },
  { id: 'jackpot', name: 'Jackpot Potion', color: 0xffd24a, emblem: 'dice', use: 'fight', worth: 120, text: '4% chance for a hit to do triple damage.', xText: '9% chance for a hit to do triple damage.', effect: { powers: { fate: 4 } }, xEffect: { powers: { fate: 9 } } },
  { id: 'keepsake', name: 'Keepsake Potion', color: 0xe0b0c8, emblem: 'halo', use: 'fight', worth: 140, text: 'Once a fight, a killing blow leaves you on 15 HP.', xText: 'Once a fight, a killing blow leaves you on 60 HP.', effect: { powers: { cheatDeath: 15 } }, xEffect: { powers: { cheatDeath: 60 } } },
  { id: 'encore', name: 'Encore Potion', color: 0xff9ad0, emblem: 'note', use: 'fight', worth: 125, text: '12% chance for a hit to strike again at half damage.', xText: '28% chance for a hit to strike again at half damage.', effect: { powers: { echo: 12 } }, xEffect: { powers: { echo: 28 } } },
  { id: 'hush', name: 'Hush Potion', color: 0x8a98b8, emblem: 'feather', use: 'fight', worth: 120, text: 'After 3s without landing a hit, the next is a crit with +40% damage.', xText: 'After 3s without landing a hit, the next is a crit with +110% damage.', effect: { powers: { ambush: 40 } }, xEffect: { powers: { ambush: 110 } } },
  { id: 'noonday', name: 'Noonday Potion', color: 0xfff07a, emblem: 'bolt', use: 'fight', worth: 130, text: '+7% damage, and your ultimate starts 20% full.', xText: '+16% damage, and your ultimate starts 55% full.', effect: { stats: { damage: 7, ultStart: 20 } }, xEffect: { stats: { damage: 16, ultStart: 55 } } },
  { id: 'masterwork', name: 'Masterwork Potion', color: 0xb0fff0, emblem: 'sword', use: 'fight', worth: 150, text: '+6% damage, +6% move speed, 6% less damage taken and 6% shorter cooldowns.', xText: '+14% damage, +14% move speed, 14% less damage taken and 14% shorter cooldowns.', effect: { stats: { damage: 6, speed: 6, armor: 6, cdr: 6 } }, xEffect: { stats: { damage: 14, speed: 14, armor: 14, cdr: 14 } } },
];
export const POTIONS: readonly PotionDef[] = list;
const byId = new Map(list.map((p) => [p.id, p]));
export const getPotion = (id: string): PotionDef | undefined => byId.get(id);

/** How far a thrown one reaches, and what the blast does to stone. The X blast reaches the whole floor. */
export const SPLASH_REACH: Record<string, number> = { blast: 150, weaken: 80, grow: 120, pollen: 46 };
/** Hours a splashed plant skips. */
export const GROW_HOURS = 3, X_GROW_HOURS = 12;
export const BLAST = 650, X_BLAST = 2400;
/** What a weakened foe's damage is multiplied by. */
export const WEAKENED = 0.8;

/** From event seeds only: nothing else may roll them. */
export const SEASONAL = ['pumpkin', 'witch', 'cocoa', 'frost'];
/** From one court's trade only: nothing else may roll them. */
export const COURT_BREWS = ['magmaskin', 'cinderjaw', 'sunspill', 'mead', 'pearlskin', 'inkblot', 'marrowmilk', 'briarheart', 'stardust', 'featherfall', 'stonebelly', 'mirage', 'overclock', 'rubberblood', 'nightshade', 'chainbreaker', 'jackpot', 'keepsake', 'encore', 'hush', 'noonday', 'masterwork'];
export const COMMON = ['damage', 'heal', 'speed', 'clock'];
export const ISLE_POTION: Record<string, string> = Object.fromEntries(list.filter((p) => p.isle).map((p) => [p.isle!, p.id]));
/** Fight potions the Lab will mix with each other, and that a Gamble can turn into. */
export const MIXABLE = ['damage', 'heal', 'speed', 'clock', 'burning', 'brawler'];
export const TIMED = list.filter((p) => p.use === 'timed').map((p) => p.id);
/** What each half of a mixture keeps of its strength. */
export const DILUTION = 0.75;

// ── Keys ───────────────────────────────────────────────────────────────

export interface Bottle { parts: string[]; size: PotionSize; /** Sea Potions of one isle: what they turn the Hub's pool into. */ isle?: string }

export const bottleKey = (parts: string[], size: PotionSize, isle?: string): string => `${[...parts].sort().join('+')}${isle ? `@${isle}` : ''}:${size}`;

export function parseBottle(key: string): Bottle | null {
  const m = /^([a-z+]+)(?:@([a-z]+))?:([lbgx])$/.exec(key);
  if (!m) return null;
  const parts = m[1].split('+');
  if (parts.length > 2 || parts.some((p) => !byId.has(p))) return null;
  return { parts, size: m[3] as PotionSize, ...(m[2] ? { isle: m[2] } : {}) };
}

export const ISLE_NAMES: Record<string, string> = {
  fire: 'Brandmark', water: 'the Drowned Reach', life: 'Thornwild', air: 'Highspire', earth: 'Bedrock Hold', electricity: 'Voltreach',
  slime: 'Fangmire', fate: 'Lotterhaven', sound: 'Choirholm', light: 'Solmara',
};

const short = (id: string): string => (byId.get(id)?.name ?? id).replace(/ (Potion|Brew)$/, '');

export function bottleName(key: string): string {
  const b = parseBottle(key);
  if (!b) return key;
  const d = byId.get(b.parts[0])!;
  if (b.isle) return `Sea Potion of ${ISLE_NAMES[b.isle] ?? b.isle}`;
  const base = b.parts.length > 1 ? `${b.parts.map(short).join('-')} Potion` : d.name;
  if (b.size === 'x' && d.use === 'splash') return `X-${base}`;
  if (b.size === 'x') return /Potion$/.test(base) ? base.replace(/Potion$/, 'X-Potion') : `${base} X`;
  return d.oneSize ? base : `${SIZES[b.size].name} ${base}`;
}
export const bottleColors = (key: string): number[] => (parseBottle(key)?.parts ?? []).map((p) => byId.get(p)!.color);

/** The four sorts that matter to screens and to the rules. */
export const useOf = (key: string): PotionUse => byId.get(parseBottle(key)?.parts[0] ?? '')?.use ?? 'inert';

export function lastsText(key: string): string {
  const b = parseBottle(key);
  if (!b) return '';
  const u = useOf(key), s = SIZES[b.size];
  return u === 'fight' ? `Lasts ${s.fights === 1 ? 'one fight' : `${s.fights} fights`}` : u === 'timed' ? `Lasts ${s.minutes} minutes` : '';
}

export function bottleText(key: string): string[] {
  const b = parseBottle(key);
  if (!b) return [];
  if (b.isle) return [`Use it at the Hub's pool: for 10 minutes it holds the fish of ${ISLE_NAMES[b.isle] ?? b.isle}.`];
  const out = b.parts.map((p) => { const d = byId.get(p)!; return b.size === 'x' ? d.xText ?? d.text : d.text; });
  if (b.parts.length > 1) out.push(`Mixed: each works at ${DILUTION * 100}% strength.`);
  return out;
}

// ── How the bag sorts them ─────────────────────────────────────────────

/** Every size of a potion is one type; so is every isle's Sea Potion, and each mixture. */
export const typeOf = (key: string): string => key.split(/[@:]/)[0];
export const bottleTypeName = (type: string): string => (type.includes('+') ? type.split('+').map(short).join('-') : (byId.get(type)?.name ?? type).replace(/ Potion$/, ''));

export type CatalogueId = 'stats' | 'isles' | 'courts' | 'rates' | 'mixed' | 'garden' | 'splash' | 'rare';
export const CATALOGUES: readonly { id: CatalogueId; name: string; color: number }[] = [
  { id: 'stats', name: 'BASIC BUFFS', color: 0xe2374a },
  { id: 'isles', name: 'ISLE BREWS', color: 0x2aa8c8 },
  { id: 'courts', name: 'COURT BREWS', color: 0xc8401a },
  { id: 'rates', name: 'TIMED RATES', color: 0xf0c030 },
  { id: 'mixed', name: 'MIXED IN THE LAB', color: 0xd24ae0 },
  { id: 'garden', name: 'GARDEN BREWS', color: 0x7ac943 },
  { id: 'splash', name: 'SPLASH POTIONS', color: 0xff5a3a },
  { id: 'rare', name: 'RARE', color: 0xf4f4ff },
];
export function catalogueOf(key: string): CatalogueId {
  const parts = typeOf(key).split('+'), d = byId.get(parts[0]);
  if (parts.length > 1) return 'mixed';
  if (COMMON.includes(parts[0])) return 'stats';
  return d?.use === 'splash' ? 'splash' : COURT_BREWS.includes(parts[0]) ? 'courts' : d?.isle ? 'isles' : d?.use === 'timed' ? 'rates' : SEASONAL.includes(parts[0]) ? 'garden' : 'rare';
}

/** Recommended price in shards. */
export function bottleWorth(key: string): number {
  const b = parseBottle(key);
  if (!b) return 0;
  const sum = b.parts.reduce((n, p) => n + byId.get(p)!.worth, 0) * (b.parts.length > 1 ? 0.8 : 1);
  return Math.round(sum * (b.size === 'x' ? 3 : byId.get(b.parts[0])!.oneSize ? 1 : { l: 0.6, b: 1, g: 1.4 }[b.size]));
}

/** What two bottles make in the Lab, or why they do not. */
export function mixOf(a: string, b: string): { key: string } | { why: string } {
  const x = parseBottle(a), y = parseBottle(b);
  if (!x || !y) return { why: 'Pick two potions.' };
  if (x.parts.length > 1 || y.parts.length > 1) return { why: 'A mixed potion cannot be mixed again.' };
  const [p] = x.parts, [q] = y.parts;
  if (p === q) return { why: 'Pick two different potions.' };
  const kind = (id: string): string => (MIXABLE.includes(id) ? 'fight' : TIMED.includes(id) ? 'timed' : '');
  if (!kind(p) || !kind(q)) return { why: `${byId.get(kind(p) ? q : p)!.name} cannot be mixed.` };
  if (kind(p) !== kind(q)) return { why: 'One is counted in fights, the other in minutes.' };
  if (x.size !== y.size) return { why: 'They must be the same size.' };
  return { key: bottleKey([p, q], x.size) };
}

// ── What a drunk potion is worth in a fight ────────────────────────────

/** A potion that has been drunk. `parts` never holds a Gamble's own id: it holds what was rolled. */
export interface Drunk {
  parts: string[];
  x?: boolean;
  /** Fights left. */
  left: number;
  /** It came from a Gamble Potion. */
  gamble?: boolean;
  /** The charm a Harmony Potion holds. */
  charm?: string;
}

const scaled = (e: CharmEffect, k: number): CharmEffect => {
  const s = <V extends object>(o: V): V => Object.fromEntries(Object.entries(o).map(([a, v]) => [a, Math.round((v as number) * k * 10) / 10])) as V;
  return {
    ...(e.stats ? { stats: s(e.stats) } : {}), ...(e.powers ? { powers: s(e.powers) } : {}),
    ...(e.when ? { when: Object.fromEntries(Object.entries(e.when).map(([c, v]) => [c, s(v!)])) } : {}),
  };
};

/** A charm made `pct`% stronger: its stats only, and only the ones that help. Blocks are whole things, and stay as they are. */
export function boostCharm(e: CharmEffect, pct: number): CharmEffect {
  if (!pct) return e;
  const up = <V extends object>(o: V): V => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, (v as number) > 0 && k !== 'shieldCharges' ? Math.round((v as number) * (100 + pct)) / 100 : v])) as V;
  return { ...e, ...(e.stats ? { stats: up(e.stats) } : {}), ...(e.when ? { when: Object.fromEntries(Object.entries(e.when).map(([c, v]) => [c, up(v!)])) } : {}) };
}

export interface Brew {
  effect: CharmEffect;
  /** Healed at 50 HP, once a fight. */
  healAt50: number;
  /** % added to the length of a dash. */
  dash: number;
  /** % added to every charm in the crest, and the extra ones worn. */
  charmBoost: number;
  charms: string[];
  /** Potions past the limit. */
  drunkBy: number;
}
export const EMPTY_BREW: Brew = { effect: {}, healAt50: 0, dash: 0, charmBoost: 0, charms: [], drunkBy: 0 };

export const BASE_LIMIT = 3;
export const MAX_CURES = 2;
export const TOXIC_TAKEN = 8;
export const TOXIC_DRAIN = 0.6;

/** Everything a set of drunk potions adds up to. `limit` is how many can be held without harm. */
export function brew(drunk: readonly Drunk[], limit: number, extra: readonly Drunk[] = []): Brew {
  const all = [...drunk, ...extra];
  const charge = all.reduce((k, d) => (d.parts.includes('charge') ? k + (d.x ? 0.6 : 0.25) : k), 1);
  const out: Brew = { effect: {}, healAt50: 0, dash: 0, charmBoost: 0, charms: [], drunkBy: Math.max(0, drunk.length - limit) };
  const effects: CharmEffect[] = [];
  for (const d of all) {
    const k = charge * (d.parts.length > 1 && !d.gamble ? DILUTION : 1);
    for (const id of d.parts) {
      const p = byId.get(id);
      const e = d.x ? p?.xEffect : p?.effect;
      if (e) effects.push(scaled(e, k));
      if (id === 'heal') out.healAt50 += Math.round((d.x ? 120 : 50) * k);
      if (id === 'speed') out.dash += (d.x ? 45 : 20) * k;
      if (id === 'harmony') { out.charmBoost += (d.x ? 25 : 10) * k; if (d.charm) out.charms.push(d.charm); }
    }
  }
  if (out.drunkBy) effects.push({ stats: { armor: -TOXIC_TAKEN * out.drunkBy } });
  out.effect = mergeCharms(effects);
  return out;
}

export function brewLines(b: Brew): string[] {
  const out = describeCharm(b.effect);
  if (b.healAt50) out.push(`At 50 HP: heal ${b.healAt50}, once a fight`);
  if (b.dash) out.push(`+${Math.round(b.dash)}% dash distance`);
  if (b.charmBoost) out.push(`Charms are ${Math.round(b.charmBoost)}% stronger`);
  if (b.drunkBy) out.push(`Intoxicated: losing ${(b.drunkBy * TOXIC_DRAIN).toFixed(1)} HP a second`);
  return out;
}

/** Two different potions for a Gamble. */
export function rollGamble(rng: () => number = Math.random): string[] {
  const a = Math.floor(rng() * MIXABLE.length), b = (a + 1 + Math.floor(rng() * (MIXABLE.length - 1))) % MIXABLE.length;
  return [MIXABLE[a], MIXABLE[b]].sort();
}
