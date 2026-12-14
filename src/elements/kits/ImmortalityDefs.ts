/**
 * Immortality's champion catalogue: the four hosts, their mods, what each costs in POWER, and the
 * tray text each host (and the mods that rework an ability) shows. Pure data — ImmortalityKit owns
 * every number that moves in a fight.
 */

export type HostId = 'sword' | 'archer' | 'gun' | 'jugg';
export type Slot = 'click' | 'e' | 'r' | 'f' | 'q';

export const START_POWER = 400;
/** The Creation screen closes itself after this long and sends whatever is picked. */
export const CREATE_MS = 15000;

export interface ModDef { id: string; name: string; cost: number; desc: string }
export interface AbilityText { name: string; description: string }

export interface HostDef {
  id: HostId;
  name: string;
  cost: number;
  hp: number;
  desc: string;
  abilities: Record<Slot, AbilityText>;
  mods: ModDef[];
  /** Per-mod replacements for an ability's tray text. */
  reworks?: Partial<Record<string, Partial<Record<Slot, AbilityText>>>>;
}

const SELF_DESTRUCT: AbilityText = {
  name: 'Martyrdom',
  description: 'Shine brighter and brighter, then explode. Kills this champion, but the blast hits harder the more health it had left.',
};

export const HOSTS: HostDef[] = [
  {
    id: 'sword', name: 'Swordsman', cost: 75, hp: 150,
    desc: '150 health, decent speed. A blade for close work.',
    abilities: {
      click: { name: 'Slash', description: 'A quick sword slash in front of you.' },
      e: { name: 'Energy Slice', description: 'Swing your sword and send a slice of golden energy flying out. It cuts through everything in its path.' },
      r: { name: 'Whirlwind', description: 'Spin round three times in quick succession, slashing everything around you.' },
      f: { name: 'Piercing Dash', description: 'Dash forward, running your sword through every enemy you pass.' },
      q: SELF_DESTRUCT,
    },
    mods: [
      { id: 'proficient', name: 'Proficient', cost: 25, desc: 'Faster attacks and shorter cooldowns.' },
      { id: 'tough', name: 'Tough', cost: 25, desc: '+60 health and 15% damage resistance.' },
      { id: 'sharpened', name: 'Sharpened Blades', cost: 50, desc: '+30% damage.' },
      { id: 'gladiator', name: 'Gladiator', cost: 100, desc: 'Trade the sword for a long pike. Every ability pokes and reaches further.' },
      { id: 'chosen', name: 'Chosen One', cost: 325, desc: 'Far more health, damage, speed and attack speed. Martyrdom no longer kills you.' },
    ],
    reworks: {
      gladiator: {
        click: { name: 'Pike Thrust', description: 'Thrust your pike forward in a long, narrow line.' },
        e: { name: 'Energy Lance', description: 'Thrust and send a long, fast lance of golden energy out. It cuts through everything in its path.' },
        r: { name: 'Pike Sweep', description: 'Sweep the pike round three times, hitting everything in a wide ring.' },
        f: { name: 'Pike Charge', description: 'Charge further forward with the pike levelled, skewering every enemy you pass.' },
      },
      chosen: {
        q: { name: 'Radiance', description: 'Shine brighter and brighter, then burst. Hits harder the more health you have, and you survive it.' },
      },
    },
  },
  {
    id: 'archer', name: 'Archer', cost: 100, hp: 100,
    desc: '100 health, fast. Hurts most from far away.',
    abilities: {
      click: { name: 'Longshot', description: 'A slow but strong arrow. It deals more damage the further it flies before it hits.' },
      e: { name: 'Volley', description: 'Fire three arrows in quick succession.' },
      r: { name: 'Blink', description: 'Teleport a set distance toward the cursor, damaging enemies you pass through.' },
      f: { name: 'Grapple', description: 'Throw a grappling hook. It sticks to walls and enemies. Press F again to pull yourself to it.' },
      q: SELF_DESTRUCT,
    },
    mods: [
      { id: 'speedy', name: 'Speedy', cost: 25, desc: 'Faster attacks and movement.' },
      { id: 'ninja', name: 'Ninja', cost: 25, desc: '25% chance to dodge hits, and a smaller body.' },
      { id: 'sniper', name: 'Sniper', cost: 50, desc: 'A much bigger distance bonus, and arrows pierce.' },
      { id: 'poacher', name: 'Poacher', cost: 100, desc: 'Much faster attacks but much weaker arrows, which hit harder up close instead of far away.' },
      { id: 'crossbow', name: 'Crossbowman', cost: 150, desc: 'More health and damage, slower attacks. Take less damage the further away the enemy is.' },
    ],
    reworks: {
      poacher: { click: { name: 'Quick Shot', description: 'A fast, light arrow. It deals more damage the closer the enemy is.' } },
      crossbow: {
        click: { name: 'Bolt', description: 'A slow, heavy crossbow bolt. It deals more damage the further it flies before it hits.' },
        e: { name: 'Bolt Volley', description: 'Fire three bolts in quick succession.' },
      },
    },
  },
  {
    id: 'gun', name: 'Gunsman', cost: 150, hp: 150,
    desc: '150 health, slow. 20 rounds, then a long reload.',
    abilities: {
      click: { name: 'Fire', description: 'Shoot a bullet. Hold for a steady stream. After 20 bullets, a 6 second reload.' },
      e: { name: 'Blast', description: 'Fire 8 bullets in a cone all at once.' },
      r: { name: 'Combat Roll', description: 'Roll backwards and reload at once. Long cooldown.' },
      f: { name: 'Bullet Rain', description: 'Shoot into the sky. Bullets rain down on the cursor, following it, for 2 seconds plus 1 second for every 5 rounds left. Forces a reload.' },
      q: SELF_DESTRUCT,
    },
    mods: [
      { id: 'barrage', name: 'Barrage', cost: 25, desc: 'Faster fire, and holding the trigger keeps speeding it up.' },
      { id: 'focus', name: 'Focus', cost: 50, desc: 'Hold your cursor over the enemy to build a focus bar under them: up to +60% damage. It drains fast when the cursor leaves.' },
      { id: 'strapped', name: 'Strapped', cost: 75, desc: 'More ammo: 32 rounds.' },
      { id: 'commando', name: 'Commando', cost: 100, desc: '+80 health and a minigun that has to rev up, then fires a torrent from 60 rounds. Bigger and slower.' },
      { id: 'burnout', name: 'Burnout', cost: 100, desc: 'Golden fire: hits no longer hurt you, but you burn for 12 health a second.' },
    ],
    reworks: {
      commando: { click: { name: 'Minigun', description: 'Hold to rev the minigun up, then it fires a torrent of bullets. 60 rounds, then a 6 second reload.' } },
    },
  },
  {
    id: 'jugg', name: 'Juggernaut', cost: 200, hp: 300,
    desc: '300 health, slow, big. Golden armour and a mace.',
    abilities: {
      click: { name: 'Mace Slam', description: 'Slam your mace down toward the cursor, hitting everything where it lands.' },
      e: { name: 'Quake', description: 'Slam the mace around you 5 times in random directions. Rocks fall from the sky: watch for their shadows.' },
      r: { name: 'Bulwark', description: 'Raise a shield with 25 health. Every projectile that hits you only deals 5, to the shield. Other attacks hit you in full.' },
      f: { name: 'Holy Rage', description: 'Your golden armour turns red: faster, tougher and harder-hitting for a while.' },
      q: SELF_DESTRUCT,
    },
    mods: [
      { id: 'fortified', name: 'Fortified', cost: 25, desc: '12% damage resistance, and your shield heals 5 every 2 seconds.' },
      { id: 'berserker', name: 'Berserker', cost: 25, desc: 'Faster attacks, and even faster in Holy Rage.' },
      { id: 'eternal', name: 'Eternal', cost: 50, desc: 'Regenerate health, faster while your shield is up.' },
      { id: 'flail', name: 'Flail', cost: 100, desc: 'The mace becomes a long flail: slams and Quake reach much further.' },
      { id: 'abyss', name: 'Abyss', cost: 100, desc: 'Martyrdom charges: hold Q to pour more and more of your health into a bigger blast. Charge until it kills you for a huge blast that also buffs your next champion.' },
    ],
    reworks: {
      flail: {
        click: { name: 'Flail Strike', description: 'Whip the flail out toward the cursor, crashing down far away.' },
        e: { name: 'Flail Quake', description: 'Swing the flail around you 5 times in random directions, far out. Rocks fall from the sky: watch for their shadows.' },
      },
      abyss: {
        q: { name: 'Abyssal Martyrdom', description: 'Hold Q to pour your health into the blast, release to fire. A tap costs a little health for a decent blast; holding until it kills you makes a huge one and buffs your next champion.' },
      },
    },
  },
];

export const HOST_MAP: Record<HostId, HostDef> = {
  sword: HOSTS[0], archer: HOSTS[1], gun: HOSTS[2], jugg: HOSTS[3],
};

export const MIN_HOST_COST = Math.min(...HOSTS.map((h) => h.cost));

export function buildCost(host: HostId, mods: Iterable<string>): number {
  const h = HOST_MAP[host];
  let c = h.cost;
  for (const m of mods) c += h.mods.find((d) => d.id === m)?.cost ?? 0;
  return c;
}

/** The tray text for a slot, with the mods that rework it. */
export function abilityText(host: HostId, mods: ReadonlySet<string>, slot: Slot): AbilityText {
  const h = HOST_MAP[host];
  let t = h.abilities[slot];
  for (const m of h.mods) {
    if (!mods.has(m.id)) continue;
    const r = h.reworks?.[m.id]?.[slot];
    if (r) t = r;
  }
  return t;
}

/** Mods as a bitmask over the host's mod list (for relays). */
export function encodeMods(host: HostId, mods: ReadonlySet<string>): number {
  let m = 0;
  HOST_MAP[host].mods.forEach((d, i) => { if (mods.has(d.id)) m |= 1 << i; });
  return m;
}

export function decodeMods(host: HostId, mask: number): Set<string> {
  const out = new Set<string>();
  HOST_MAP[host].mods.forEach((d, i) => { if (mask & (1 << i)) out.add(d.id); });
  return out;
}

export function isHostId(s: string): s is HostId {
  return s === 'sword' || s === 'archer' || s === 'gun' || s === 'jugg';
}
