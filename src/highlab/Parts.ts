import { skill, type Skill } from './Skill';

/**
 * Everything a champion is built out of, apart from techniques: bases and their traits, ores, woods, weapons and armor,
 * potions, dyes and looks. Pure data. Lists that go into a saved champion are read by id, so rows may move but an id
 * must never be reused for something else.
 */

export type Rarity = 0 | 1 | 2 | 3 | 4;
export const RARITY = ['Common', 'Uncommon', 'Rare', 'Epic', 'Divine'] as const;
export const RARITY_COLOR = [0xb8b0a0, 0x7ad06a, 0x5aa8ff, 0xc07aff, 0xffd34a] as const;
/** How often each comes up, in a hundred. */
export const RARITY_ODDS = [46, 28, 16, 8, 2] as const;

export function rollRarity(r = Math.random()): Rarity {
  let k = r * 100;
  for (let i = 0; i < 4; i++) { if (k < RARITY_ODDS[i]) return i as Rarity; k -= RARITY_ODDS[i]; }
  return 4;
}

/** What rare materials and enhancing potions add to every hit of a weapon, or to a body in armor. All shares are of 1. */
export interface Boon {
  burn?: number; poison?: number; slow?: number; zap?: number; leech?: number; crit?: number; stun?: number; expose?: number; weaken?: number; low?: number; knock?: number; bleed?: number;
  /** For the body, whatever it is on. */
  regen?: number; thorns?: number; dodge?: number; speed?: number; haste?: number; hp?: number; resist?: number; dmg?: number;
}

// ── Bases ────────────────────────────────────────────────────────────────

export type SizeId = 'small' | 'normal' | 'big';
export interface SizeDef { id: SizeId; name: string; scale: number; hp: readonly [number, number]; speed: readonly [number, number]; dmg: readonly [number, number]; odds: number }
export const SIZES: Record<SizeId, SizeDef> = {
  small: { id: 'small', name: 'Small', scale: 0.78, hp: [75, 105], speed: [1.12, 1.26], dmg: [0.88, 1.04], odds: 30 },
  normal: { id: 'normal', name: 'Normal', scale: 1, hp: [115, 155], speed: [0.96, 1.08], dmg: [0.95, 1.12], odds: 45 },
  big: { id: 'big', name: 'Big', scale: 1.28, hp: [180, 240], speed: [0.76, 0.88], dmg: [1.04, 1.24], odds: 25 },
};
export const isSize = (s: unknown): s is SizeId => s === 'small' || s === 'normal' || s === 'big';

export interface TraitDef { id: string; name: string; text: string; rarity: Rarity; boon: Boon; scale?: number }
/** One base in three has one. */
export const TRAIT_ODDS = 0.34;
export const TRAITS: readonly TraitDef[] = [
  { id: 'hearty', name: 'Hearty', text: '15% more health.', rarity: 0, boon: { hp: 0.15 } },
  { id: 'quick', name: 'Quick Feet', text: '10% faster.', rarity: 0, boon: { speed: 0.1 } },
  { id: 'strong', name: 'Strong Arm', text: '10% more damage.', rarity: 0, boon: { dmg: 0.1 } },
  { id: 'scarred', name: 'Scarred', text: 'Takes 10% less damage.', rarity: 0, boon: { resist: 0.1 } },
  { id: 'focused', name: 'Focused', text: 'Cooldowns are 12% shorter.', rarity: 1, boon: { haste: 0.12 } },
  { id: 'lucky', name: 'Lucky', text: '10% of hits land twice as hard.', rarity: 1, boon: { crit: 0.1 } },
  { id: 'mending', name: 'Quick Mender', text: 'Heals 2 health a second.', rarity: 1, boon: { regen: 2 } },
  { id: 'featherlight', name: 'Featherlight', text: '18% faster and dodges 1 hit in 12, with 10% less health.', rarity: 2, boon: { speed: 0.18, dodge: 0.08, hp: -0.1 } },
  { id: 'spiked', name: 'Spiked Skin', text: 'Anyone who hits it takes 3 damage.', rarity: 2, boon: { thorns: 3 } },
  { id: 'hungry', name: 'Hungry', text: 'Heals for 8% of the damage it deals.', rarity: 2, boon: { leech: 0.08 } },
  { id: 'giant', name: 'Giant Blood', text: 'Bigger, with 35% more health, and 8% slower.', rarity: 3, boon: { hp: 0.35, speed: -0.08 }, scale: 1.15 },
  { id: 'savage', name: 'Savage', text: '18% more damage. Hits deal up to 25% more to a wounded enemy.', rarity: 3, boon: { dmg: 0.18, low: 0.25 } },
  { id: 'ghostly', name: 'Half Ghost', text: 'Dodges 1 hit in 6.', rarity: 3, boon: { dodge: 0.16 } },
  { id: 'divine', name: 'Divine Spark', text: '15% more health and damage, cooldowns 12% shorter, heals 2 health a second.', rarity: 4, boon: { hp: 0.15, dmg: 0.15, haste: 0.12, regen: 2 } },
];

// ── Ores ─────────────────────────────────────────────────────────────────

export interface OreDef {
  id: string; name: string; rarity: Rarity; color: number; glow?: number; rough?: number;
  /** Multiplies a weapon's damage and its swing time (lower is faster). */
  dmg: number; rate: number;
  /** Health each piece of armor ore is worth, the share of damage it stops, and the speed it costs. */
  hp: number; resist: number; weight: number;
  boon?: Boon; armor?: Boon; text: string;
}
export const ORES: readonly OreDef[] = [
  { id: 'copper', name: 'Copper', rarity: 0, color: 0xc07040, dmg: 0.95, rate: 0.96, hp: 5, resist: 0.008, weight: 0.006, text: 'Soft and quick to swing.' },
  { id: 'tin', name: 'Tin', rarity: 0, color: 0xb0b4b0, dmg: 0.88, rate: 0.88, hp: 4, resist: 0.006, weight: 0.002, text: 'Very light. Fast, but it does not hit hard.' },
  { id: 'iron', name: 'Iron', rarity: 0, color: 0x8a8f98, dmg: 1, rate: 1, hp: 7, resist: 0.012, weight: 0.01, text: 'Good at everything, best at nothing.' },
  { id: 'lead', name: 'Lead', rarity: 0, color: 0x5c6470, dmg: 1.16, rate: 1.18, hp: 10, resist: 0.016, weight: 0.022, text: 'Heavy. Hits hard and slowly, and wears the same way.' },
  { id: 'silver', name: 'Silver', rarity: 1, color: 0xd8e0ec, dmg: 1.04, rate: 0.94, hp: 7, resist: 0.012, weight: 0.007, text: 'Light for how well it cuts.' },
  { id: 'steel', name: 'Steelstone', rarity: 1, color: 0x9ab0c8, dmg: 1.1, rate: 1, hp: 10, resist: 0.018, weight: 0.011, text: 'Iron, but better.' },
  { id: 'basalt', name: 'Basalt', rarity: 1, color: 0x3c3a44, rough: 1, dmg: 1.22, rate: 1.14, hp: 13, resist: 0.02, weight: 0.02, text: 'A rock with an edge on it.' },
  { id: 'quartz', name: 'Rose Quartz', rarity: 1, color: 0xf0a8c0, rough: 0.2, dmg: 0.98, rate: 0.86, hp: 6, resist: 0.01, weight: 0.003, text: 'Brittle and very fast.' },
  { id: 'ember', name: 'Emberite', rarity: 2, color: 0xd8502a, glow: 0xff6a20, dmg: 1.08, rate: 1, hp: 9, resist: 0.014, weight: 0.01, boon: { burn: 3 }, armor: { thorns: 2 }, text: 'Weapon: hits burn. Armor: anyone who hits you is scorched.' },
  { id: 'frost', name: 'Frostglass', rarity: 2, color: 0x9ae0ff, glow: 0x60c8ff, rough: 0.15, dmg: 1.04, rate: 0.98, hp: 9, resist: 0.016, weight: 0.008, boon: { slow: 0.2 }, armor: { resist: 0.03 }, text: 'Weapon: hits slow. Armor: stops more than it should.' },
  { id: 'venom', name: 'Venomite', rarity: 2, color: 0x6ac04a, glow: 0x60ff40, dmg: 1, rate: 0.94, hp: 8, resist: 0.012, weight: 0.007, boon: { poison: 3 }, armor: { regen: 1 }, text: 'Weapon: hits poison. Armor: heals you slowly.' },
  { id: 'blood', name: 'Bloodstone', rarity: 2, color: 0xa01830, dmg: 1.08, rate: 1.02, hp: 11, resist: 0.012, weight: 0.012, boon: { leech: 0.09 }, armor: { leech: 0.03 }, text: 'Hits heal you.' },
  { id: 'storm', name: 'Stormite', rarity: 3, color: 0x6a7af0, glow: 0x80a0ff, dmg: 1.1, rate: 0.9, hp: 11, resist: 0.018, weight: 0.006, boon: { zap: 0.3 }, armor: { haste: 0.03 }, text: 'Weapon: hits jump on as lightning. Armor: shortens cooldowns.' },
  { id: 'shadow', name: 'Shadowsteel', rarity: 3, color: 0x382850, glow: 0x7a40d0, dmg: 1.14, rate: 0.94, hp: 11, resist: 0.018, weight: 0.004, boon: { crit: 0.15 }, armor: { dodge: 0.03 }, text: 'Weapon: some hits land twice as hard. Armor: some hits miss you.' },
  { id: 'star', name: 'Star Iron', rarity: 3, color: 0xe8e0ff, glow: 0xb0a0ff, dmg: 1.24, rate: 1.02, hp: 15, resist: 0.022, weight: 0.01, boon: { expose: 0.1 }, armor: { hp: 0.04 }, text: 'Weapon: whoever it hits takes more from the next hit. Armor: more health.' },
  { id: 'sun', name: 'Sungold', rarity: 4, color: 0xffc830, glow: 0xffb020, rough: 0.25, dmg: 1.3, rate: 0.92, hp: 16, resist: 0.024, weight: 0.004, boon: { burn: 3, leech: 0.05 }, armor: { regen: 1, dmg: 0.02 }, text: 'Weapon: hits burn and heal you. Armor: heals you and lends strength.' },
  { id: 'void', name: 'Voidheart', rarity: 4, color: 0x140a24, glow: 0xc040ff, rough: 0.1, dmg: 1.38, rate: 0.98, hp: 17, resist: 0.026, weight: 0.006, boon: { expose: 0.08, low: 0.35 }, armor: { thorns: 2, haste: 0.02 }, text: 'Weapon: tears at the wounded. Armor: bites back.' },
];

// ── Woods ────────────────────────────────────────────────────────────────

export interface WoodDef { id: string; name: string; rarity: Rarity; color: number; glow?: number; dmg: number; rate: number; reach: number; boon?: Boon; text: string }
export const WOODS: readonly WoodDef[] = [
  { id: 'oak', name: 'Oak', rarity: 0, color: 0x9a6a3a, dmg: 1.04, rate: 1.02, reach: 1, text: 'Solid. A little more weight behind each hit.' },
  { id: 'pine', name: 'Pine', rarity: 0, color: 0xc89a5a, dmg: 1, rate: 0.96, reach: 1, text: 'Light. A little faster.' },
  { id: 'birch', name: 'Birch', rarity: 0, color: 0xe4d8c0, dmg: 0.98, rate: 1, reach: 1.06, text: 'Straight and long. A little more reach.' },
  { id: 'ash', name: 'Ash', rarity: 1, color: 0xb8a888, dmg: 1.02, rate: 0.96, reach: 1.05, text: 'Springy. Faster, with more reach.' },
  { id: 'maple', name: 'Maple', rarity: 1, color: 0xb0582c, dmg: 1.08, rate: 1, reach: 1, text: 'Dense. Hits harder.' },
  { id: 'willow', name: 'Willow', rarity: 1, color: 0x8a9a58, dmg: 0.98, rate: 0.9, reach: 1.02, text: 'Bends with the swing. Much faster.' },
  { id: 'bone', name: 'Bonewood', rarity: 2, color: 0xe8e0c8, dmg: 1.08, rate: 1, reach: 1.02, boon: { bleed: 3 }, text: 'Hits make the enemy bleed while they move.' },
  { id: 'ebony', name: 'Ebony', rarity: 2, color: 0x2c2028, dmg: 1.12, rate: 1, reach: 1.02, boon: { weaken: 0.08 }, text: 'Whoever you hit deals less to you.' },
  { id: 'spirit', name: 'Spiritwood', rarity: 3, color: 0x80d8b8, glow: 0x40ffb0, dmg: 1.06, rate: 0.92, reach: 1.06, boon: { leech: 0.05 }, text: 'Hits heal you a little.' },
  { id: 'thunder', name: 'Thunderbark', rarity: 3, color: 0x504a90, glow: 0x7080ff, dmg: 1.1, rate: 0.96, reach: 1.04, boon: { stun: 0.08 }, text: 'About 1 hit in 12 stuns for a moment.' },
  { id: 'world', name: 'World Tree', rarity: 4, color: 0xd8b040, glow: 0xffe060, dmg: 1.16, rate: 0.9, reach: 1.1, boon: { regen: 1, crit: 0.06 }, text: 'Better in every way. Heals you, and some hits land twice as hard.' },
];

export const ORE_MAP = new Map(ORES.map((o) => [o.id, o]));
export const WOOD_MAP = new Map(WOODS.map((o) => [o.id, o]));
export const TRAIT_MAP = new Map(TRAITS.map((o) => [o.id, o]));

// ── Weapons ──────────────────────────────────────────────────────────────

export type Shape = 'blade' | 'curved' | 'dagger' | 'great' | 'spear' | 'trident' | 'axe' | 'hammer' | 'mace' | 'flail' | 'scythe' | 'whip' | 'bow' | 'crossbow' | 'staff' | 'wand' | 'ring' | 'fist';
export interface WeaponDef {
  id: string; name: string; shape: Shape; ore: number; handle: boolean; text: string; hit: Skill;
  /** What Transmogrify makes of it. */
  gun: { name: string; text: string; hit: Skill };
}
const melee = (o: Partial<Skill>): Skill => skill({ form: 'arc', look: 'steel', fan: 1.9, r: 72, cd: 450, ...o });
const shot = (o: Partial<Skill>): Skill => skill({ form: 'shot', look: 'bullet', speed: 780, range: 520, r: 4, ...o });

export const WEAPONS: readonly WeaponDef[] = [
  { id: 'sword', name: 'Sword', shape: 'blade', ore: 2, handle: true, text: 'A quick slash in front.', hit: melee({ dmg: 10 }),
    gun: { name: 'Edge Rifle', text: 'Bullets keep their edge and cut through everyone in line.', hit: shot({ dmg: 9, cd: 430, pierce: 9, range: 600 }) } },
  { id: 'dagger', name: 'Dagger', shape: 'dagger', ore: 1, handle: true, text: 'Tiny, very fast stabs that hit hardest from behind.', hit: melee({ dmg: 6, r: 52, fan: 1.3, cd: 250, behind: 0.6 }),
    gun: { name: 'Twin Needlers', text: 'Fast needles that hit hardest from behind.', hit: shot({ look: 'needle', dmg: 3.6, cd: 165, range: 380, r: 3, behind: 0.6 }) } },
  { id: 'greatsword', name: 'Greatsword', shape: 'great', ore: 3, handle: true, text: 'A slow, wide swing.', hit: melee({ dmg: 21, r: 92, fan: 2.3, cd: 950, wind: 130 }),
    gun: { name: 'Slab Cannon', text: 'One huge slug that knocks people back.', hit: shot({ look: 'shell', dmg: 21, cd: 1000, r: 13, speed: 560, knock: 260 }) } },
  { id: 'katana', name: 'Katana', shape: 'curved', ore: 2, handle: true, text: 'Every third cut lands much harder.', hit: melee({ dmg: 9, r: 78, fan: 1.5, cd: 420, third: 0.8 }),
    gun: { name: 'Quickdraw', text: 'A revolver. Every third shot lands much harder.', hit: shot({ dmg: 8.5, cd: 420, range: 480, third: 0.8 }) } },
  { id: 'spear', name: 'Spear', shape: 'spear', ore: 1, handle: true, text: 'A long, narrow thrust.', hit: skill({ form: 'beam', look: 'steel', dmg: 11, range: 128, r: 13, cd: 520 }),
    gun: { name: 'Lancer Railgun', text: 'Charges for a moment, then hits everything in a line at once.', hit: skill({ form: 'beam', look: 'bolt', dmg: 17, range: 620, r: 6, cd: 1100, wind: 240 }) } },
  { id: 'trident', name: 'Trident', shape: 'trident', ore: 2, handle: true, text: 'A broad thrust that slows.', hit: skill({ form: 'beam', look: 'steel', dmg: 11, range: 112, r: 22, cd: 600, slow: 0.2, slowMs: 900 }),
    gun: { name: 'Tri-Barrel', text: 'Three bullets side by side that slow.', hit: shot({ dmg: 5, n: 3, fan: 0.2, cd: 560, range: 460, slow: 0.2, slowMs: 900 }) } },
  { id: 'axe', name: 'Axe', shape: 'axe', ore: 2, handle: true, text: 'A heavy chop that makes them bleed as they move.', hit: melee({ dmg: 13, r: 70, fan: 1.7, cd: 640, bleed: 3 }),
    gun: { name: 'Cleaver Shotgun', text: 'A blast of shot, brutal up close, that makes them bleed.', hit: shot({ dmg: 4.2, n: 6, fan: 0.55, cd: 900, range: 280, near: 0.5, bleed: 3 }) } },
  { id: 'hammer', name: 'Warhammer', shape: 'hammer', ore: 3, handle: true, text: 'Slams the ground at the cursor and staggers.', hit: skill({ form: 'drop', look: 'steel', dmg: 19, range: 86, r: 60, delay: 200, cd: 900, stun: 180 }),
    gun: { name: 'Thumper', text: 'Lobs a grenade that staggers.', hit: skill({ form: 'shot', look: 'bomb', lob: true, dmg: 17, range: 380, speed: 520, boom: 62, cd: 1050, stun: 180 }) } },
  { id: 'mace', name: 'Mace', shape: 'mace', ore: 2, handle: true, text: 'A blunt swing that knocks people away.', hit: melee({ dmg: 12, r: 66, fan: 1.8, cd: 620, knock: 240 }),
    gun: { name: 'Blunderbuss', text: 'A loud burst that shoves everyone back.', hit: shot({ look: 'shell', dmg: 6.2, n: 4, fan: 0.45, cd: 880, range: 280, r: 6, knock: 240 }) } },
  { id: 'flail', name: 'Flail', shape: 'flail', ore: 2, handle: true, text: 'A full circle at arm\'s length.', hit: skill({ form: 'ring', look: 'steel', dmg: 11, r: 96, cd: 760, wind: 120 }),
    gun: { name: 'Chain Gun', text: 'Bullets swing from side to side as they fly.', hit: shot({ dmg: 3.6, cd: 150, weave: 26, range: 460 }) } },
  { id: 'scythe', name: 'Scythe', shape: 'scythe', ore: 2, handle: true, text: 'A wide reap that heals you.', hit: melee({ dmg: 11, r: 88, fan: 2.5, cd: 680, leech: 0.12 }),
    gun: { name: 'Soul Reaper', text: 'Slow crescents that heal you.', hit: shot({ look: 'crescent', dmg: 10, cd: 660, speed: 460, r: 15, pierce: 9, range: 380, leech: 0.12 }) } },
  { id: 'whip', name: 'Whip', shape: 'whip', ore: 1, handle: true, text: 'A long lash that drags them closer.', hit: skill({ form: 'beam', look: 'thorn', dmg: 9, range: 175, r: 9, cd: 620, knock: -180 }),
    gun: { name: 'Lash Gun', text: 'Fires hooks that drag them closer.', hit: shot({ look: 'hook', dmg: 8.5, cd: 640, speed: 700, r: 6, range: 440, knock: -180 }) } },
  { id: 'gauntlets', name: 'Gauntlets', shape: 'fist', ore: 2, handle: false, text: 'Rapid punches. Each hit on the same enemy adds to the next.', hit: melee({ dmg: 5.5, r: 50, fan: 1.4, cd: 240, grudge: 0.06 }),
    gun: { name: 'Knuckle Blasters', text: 'Short-range blasts that add up on the same enemy.', hit: shot({ look: 'orb', dmg: 4.4, cd: 210, range: 250, r: 7, grudge: 0.06 }) } },
  { id: 'chakram', name: 'Chakram', shape: 'ring', ore: 2, handle: false, text: 'Thrown out, and it comes back.', hit: skill({ form: 'shot', look: 'disc', dmg: 8, cd: 720, speed: 560, range: 270, r: 12, pierce: 9, back: true }),
    gun: { name: 'Disc Launcher', text: 'Spinning discs that bounce off three walls.', hit: shot({ look: 'disc', dmg: 9, cd: 560, speed: 620, r: 10, range: 1100, bounce: 3 }) } },
  { id: 'bow', name: 'Bow', shape: 'bow', ore: 1, handle: true, text: 'An arrow that hits harder the further it flies.', hit: shot({ look: 'arrow', dmg: 8, cd: 720, speed: 640, range: 700, r: 5, far: 1 }),
    gun: { name: 'Longshot', text: 'A sniper rifle. Slow, very far, and hardest at full range.', hit: shot({ dmg: 13, cd: 1250, wind: 160, speed: 1300, range: 900, r: 5, pierce: 2, far: 0.9 }) } },
  { id: 'crossbow', name: 'Crossbow', shape: 'crossbow', ore: 2, handle: true, text: 'A heavy bolt that goes through two people.', hit: shot({ look: 'arrow', dmg: 15, cd: 980, speed: 760, range: 600, r: 6, pierce: 2 }),
    gun: { name: 'Burst Carbine', text: 'Three quick bullets at a time.', hit: shot({ dmg: 4.6, times: 3, every: 75, cd: 760, range: 520 }) } },
  { id: 'staff', name: 'Staff', shape: 'staff', ore: 2, handle: true, text: 'An orb that bursts where it lands.', hit: skill({ form: 'shot', look: 'orb', dmg: 11, cd: 760, speed: 430, range: 480, r: 10, boom: 46 }),
    gun: { name: 'Plasma Rod', text: 'A steady stream of short beams.', hit: skill({ form: 'beam', look: 'holy', dmg: 3, range: 330, r: 6, cd: 150 }) } },
  { id: 'wand', name: 'Wand', shape: 'wand', ore: 1, handle: true, text: 'Little stars that seek the enemy.', hit: skill({ form: 'shot', look: 'star', dmg: 6, cd: 400, speed: 420, range: 460, r: 6, home: 3 }),
    gun: { name: 'Seeker Pistol', text: 'Two seeking stars at once.', hit: skill({ form: 'shot', look: 'star', dmg: 5, n: 2, fan: 0.5, cd: 580, speed: 500, range: 520, r: 5, home: 3.4 }) } },
];
export const WEAPON_MAP = new Map(WEAPONS.map((w) => [w.id, w]));
/** A champion with nothing in its hands. */
export const FISTS: Skill = melee({ look: 'orb', dmg: 5, r: 46, fan: 1.4, cd: 340 });

export type ArmorSlot = 'helm' | 'chest' | 'legs' | 'boots';
export const ARMOR_SLOTS: readonly ArmorSlot[] = ['helm', 'chest', 'legs', 'boots'];
export interface ArmorDef { id: ArmorSlot; name: string; ore: number }
export const ARMOR: readonly ArmorDef[] = [
  { id: 'helm', name: 'Helmet', ore: 2 }, { id: 'chest', name: 'Chestplate', ore: 4 }, { id: 'legs', name: 'Leg Plates', ore: 3 }, { id: 'boots', name: 'Boots', ore: 1 },
];
export const ARMOR_MAP = new Map<string, ArmorDef>(ARMOR.map((a) => [a.id, a]));
export const oreNeeded = (mold: string): number => WEAPON_MAP.get(mold)?.ore ?? ARMOR_MAP.get(mold)?.ore ?? 0;
export const moldName = (mold: string): string => WEAPON_MAP.get(mold)?.name ?? ARMOR_MAP.get(mold)?.name ?? '?';

// ── Potions ──────────────────────────────────────────────────────────────

export type PourOn = 'base' | 'gear' | 'dye' | 'look';
export interface PotionDef { id: string; name: string; on: PourOn; color: number; text: string; boon?: Boon; scale?: number; gearDmg?: number; gearRate?: number; gearHp?: number }
/** The most enhancing pours one base, or one piece of gear, will hold. Dyes and looks are never counted. */
export const MAX_BASE_POURS = 3, MAX_GEAR_POURS = 2;
export const POTIONS: readonly PotionDef[] = [
  { id: 'vigor', name: 'Vigor', on: 'base', color: 0xe04848, text: '+18% health.', boon: { hp: 0.18 } },
  { id: 'might', name: 'Might', on: 'base', color: 0xf08030, text: '+10% damage.', boon: { dmg: 0.1 } },
  { id: 'swift', name: 'Swiftness', on: 'base', color: 0x60d8f0, text: '+10% speed.', boon: { speed: 0.1 } },
  { id: 'iron', name: 'Ironhide', on: 'base', color: 0x98a4b4, text: 'Takes 10% less damage.', boon: { resist: 0.1 } },
  { id: 'clear', name: 'Clear Mind', on: 'base', color: 0x8a7af0, text: 'Cooldowns are 10% shorter.', boon: { haste: 0.1 } },
  { id: 'renew', name: 'Renewal', on: 'base', color: 0x60d070, text: 'Heals 2 health a second.', boon: { regen: 2 } },
  { id: 'luck', name: 'Fortune', on: 'base', color: 0xf0d040, text: '8% of hits land twice as hard.', boon: { crit: 0.08 } },
  { id: 'thirst', name: 'Thirst', on: 'base', color: 0x98183a, text: 'Heals for 6% of the damage it deals.', boon: { leech: 0.06 } },
  { id: 'mist', name: 'Mist', on: 'base', color: 0xc8d4e8, text: 'Dodges 1 hit in 14.', boon: { dodge: 0.07 } },
  { id: 'bristle', name: 'Bristle', on: 'base', color: 0x80602c, text: 'Anyone who hits it takes 2 damage.', boon: { thorns: 2 } },
  { id: 'growth', name: 'Growth', on: 'base', color: 0x48a050, text: 'Bigger. +14% health and +6% damage, 5% slower.', boon: { hp: 0.14, dmg: 0.06, speed: -0.05 }, scale: 1.12 },
  { id: 'shrink', name: 'Shrinking', on: 'base', color: 0xe080d0, text: 'Smaller and harder to hit. +8% speed, 8% less health.', boon: { speed: 0.08, hp: -0.08 }, scale: 0.88 },
  { id: 'whet', name: 'Whetstone Oil', on: 'gear', color: 0xc8c0b0, text: 'Weapon: +10% damage. Armor: +6 health.', gearDmg: 1.1, gearHp: 6 },
  { id: 'quick', name: 'Quicksilver', on: 'gear', color: 0xd8e8f4, text: 'Weapon: 10% faster. Armor: +2% speed.', gearRate: 0.9, boon: { speed: 0.02 } },
  { id: 'emberoil', name: 'Ember Oil', on: 'gear', color: 0xff6a20, text: 'Weapon: hits burn. Armor: scorches whoever hits you.', boon: { burn: 2, thorns: 1 } },
  { id: 'frostoil', name: 'Frost Oil', on: 'gear', color: 0x80d8ff, text: 'Weapon: hits slow. Armor: stops 2% more.', boon: { slow: 0.14, resist: 0.02 } },
  { id: 'stormoil', name: 'Storm Oil', on: 'gear', color: 0x7a80ff, text: 'Weapon: hits jump on as lightning. Armor: cooldowns 2% shorter.', boon: { zap: 0.18, haste: 0.02 } },
  { id: 'bloodoil', name: 'Blood Oil', on: 'gear', color: 0xb02040, text: 'Hits heal you.', boon: { leech: 0.04 } },
  { id: 'temper', name: 'Tempering Brine', on: 'gear', color: 0x40788c, text: 'Weapon: 5% of hits land twice as hard. Armor: +10 health.', boon: { crit: 0.05 }, gearHp: 10 },
];
export const POTION_MAP = new Map(POTIONS.map((p) => [p.id, p]));

export const DYES: readonly { id: number; name: string; color: number }[] = [
  ['Scarlet', 0xd83030], ['Orange', 0xf08028], ['Gold', 0xffc838], ['Lime', 0x9ad838], ['Forest', 0x2f8a44], ['Teal', 0x22b8a8], ['Sky', 0x58b8f8], ['Navy', 0x2a48a8],
  ['Violet', 0x8a48e0], ['Magenta', 0xe048b8], ['Pink', 0xf8a8c8], ['Brown', 0x7a4c2c], ['Tan', 0xe0b088], ['White', 0xf4f0e8], ['Grey', 0x888890], ['Black', 0x24222c],
].map(([name, color], id) => ({ id, name: name as string, color: color as number }));

/** The looks a body can wear, one of each sort at a time. `glow` colors its techniques too. */
export type LookSort = 'aura' | 'trail' | 'hair' | 'face';
export const LOOKS: Record<LookSort, readonly { id: string; name: string }[]> = {
  aura: [{ id: '', name: 'None' }, { id: 'glow', name: 'Holy glow' }, { id: 'flame', name: 'Flames' }, { id: 'stars', name: 'Stars' }, { id: 'smoke', name: 'Smoke' }, { id: 'spark', name: 'Sparks' }, { id: 'petal', name: 'Petals' }, { id: 'halo', name: 'Halo' }],
  trail: [{ id: '', name: 'None' }, { id: 'dust', name: 'Gold dust' }, { id: 'ember', name: 'Embers' }, { id: 'frost', name: 'Frost' }, { id: 'ghost', name: 'Afterimages' }],
  hair: [{ id: 'short', name: 'Short' }, { id: 'bald', name: 'Bald' }, { id: 'spiky', name: 'Spiky' }, { id: 'long', name: 'Long' }, { id: 'bun', name: 'Bun' }, { id: 'mohawk', name: 'Mohawk' }, { id: 'curly', name: 'Curly' }, { id: 'crown', name: 'Crown' }],
  face: [{ id: 'smile', name: 'Smile' }, { id: 'stern', name: 'Stern' }, { id: 'grin', name: 'Grin' }, { id: 'shades', name: 'Shades' }, { id: 'patch', name: 'Eyepatch' }, { id: 'scar', name: 'Scar' }, { id: 'sleepy', name: 'Sleepy' }, { id: 'mask', name: 'Mask' }],
};
export const LOOK_SORTS: readonly LookSort[] = ['aura', 'trail', 'hair', 'face'];
export const LOOK_BOTTLE: Record<LookSort, { name: string; color: number; text: string }> = {
  aura: { name: 'Aura Draught', color: 0xffe080, text: 'Each pour gives the base the next aura.' },
  trail: { name: 'Trail Draught', color: 0xff90b0, text: 'Each pour gives the base the next trail.' },
  hair: { name: 'Hair Tonic', color: 0xa86a30, text: 'Each pour changes its hair.' },
  face: { name: 'Face Tonic', color: 0xf0c8a0, text: 'Each pour changes its face.' },
};

/** What of a base a dye colors, by where it is poured. `power` is the light of its techniques and aura. */
export type DyePart = 'skin' | 'hair' | 'shirt' | 'pants' | 'power';
export const DYE_PARTS: readonly DyePart[] = ['skin', 'hair', 'shirt', 'pants', 'power'];
