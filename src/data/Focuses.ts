import { isCheatMode } from './Cheats';

/**
 * Focuses — the system that replaced perks (2026-12-22). A focus is one part of an element's kit it
 * can pour itself into: it recolours the element, weakens much of the kit and pushes one thing far
 * past where it normally goes. One focus per element at most, and never needing an upgrade.
 *
 * This file is the table: names, tints, card text and the plain numbers. `FocusKit` applies the
 * numbers in a fight; what a focus *does* lives in the element's own kit behind
 * `hasFocus(owner, id)`. How to add one: docs/claude/focuses.md.
 *
 * Cheat mode only for now — every read below that hands a focus to a fight goes through
 * `focusesLive()`, so releasing them is that one function.
 */

export interface FocusStats {
  /** Multiplier on every direct hit this fighter lands. */
  hit?: number;
  /** Multiplier on this fighter's damage over time. Defaults to 1, not to `hit`. */
  dot?: number;
  /** Multiplier on damage this fighter takes. */
  taken?: number;
  /** Multiplier on splash and blast radii (`splashOf`). */
  splash?: number;
  /** Multiplier on walking speed. */
  speed?: number;
  /** Multiplier on every cooldown (and the ultimate's cost). */
  cooldown?: number;
  /** Per-ability cooldown multipliers, on top of `cooldown`. */
  cooldowns?: Record<string, number>;
  /** Cooldowns stretch as the fight goes on: up to `to` times as long, reached after `ms`. */
  tiring?: { to: number; ms: number };
}

export interface FocusDef {
  id: string;
  elementId: string;
  /** Shown as "<name> Focus". */
  name: string;
  emoji: string;
  /** The hue everything the element draws is turned to. */
  tint: number;
  description: string;
  /** The ability the info screen stages, in this focus's colours. */
  showcase: string;
  gains: string[];
  costs: string[];
  stats: FocusStats;
  /** Built on something a bot of this element never does, so bots don't roll it. */
  playerOnly?: boolean;
}

export const FOCUSES: FocusDef[] = [
  // ── Fire ────────────────────────────────────────────────────────
  {
    id: 'fire-burn', elementId: 'fire', name: 'Burn', emoji: '♨️', tint: 0xd8301a,
    description: 'Let the fire do the work. Everything ignites, and the burns pile up.',
    showcase: 'pressure-bomb',
    gains: [
      'Every hit sets the target burning, and each hit makes the burn hotter (3 up to 7 damage a tick)',
      'Pressure Bomb and Flame Nuke leave the ground on fire',
      'Blasts are 35% wider',
    ],
    costs: ['Direct hits deal 40% less damage'],
    stats: { hit: 0.6, splash: 1.35 },
  },
  {
    id: 'fire-destruction', elementId: 'fire', name: 'Destruction', emoji: '💥', tint: 0x2f86ff,
    description: 'Blue flame. Hits like nothing else, and burns its owner too.',
    showcase: 'fireball',
    gains: [
      'All damage is up 35%',
      'While you are on fire yourself, it is up 65% instead',
    ],
    costs: ['You take 25% more damage', 'Being hit sets you on fire'],
    stats: { hit: 1.35, dot: 1.35, taken: 1.25 },
  },
  {
    id: 'fire-rush', elementId: 'fire', name: 'Rush', emoji: '⚡', tint: 0xffe02e,
    description: 'Never stop moving. Win before you run out of breath.',
    showcase: 'flame-dash',
    gains: [
      'Flame Dash comes back twice as fast and flies quicker',
      'Flame Body runs 35% faster',
      'Both leave a trail of burning ground',
    ],
    costs: ['Direct hits deal 25% less damage', 'Cooldowns grow through the fight, to twice as long after 90 seconds'],
    stats: { hit: 0.75, cooldowns: { 'flame-dash': 0.5 }, tiring: { to: 2, ms: 90_000 } },
  },
  // ── Water ───────────────────────────────────────────────────────
  {
    id: 'water-splash', elementId: 'water', name: 'Splash', emoji: '💦', tint: 0x1c48d0,
    description: 'Flood the arena and make them fight in it.',
    showcase: 'splash',
    gains: [
      'Water Cut bursts on whoever it hits, soaking everyone near them',
      'Splash radii are 50% wider',
      'Splash pools are 35% wider and last two and a half times as long',
    ],
    costs: ['Cooldowns are 35% longer', 'Pressure Dagger deals 30% less damage'],
    stats: { splash: 1.5, cooldown: 1.35 },
  },
  {
    id: 'water-riptide', elementId: 'water', name: 'Riptide', emoji: '🌊', tint: 0x18cfae,
    description: 'Live on the wave. Tide Run is the whole fight.',
    showcase: 'tide-run',
    gains: [
      'Tide Run comes back in half the time, and its wave is 30% faster and hits 60% harder',
      'The wave leaves pools in its wake',
      'You move 25% faster standing in your own water',
    ],
    costs: ['Water Cut deals 35% less damage', 'Splash and Pressure Dagger take 40% longer to come back'],
    stats: { cooldowns: { 'tide-run': 0.5, splash: 1.4, 'pressure-dagger': 1.4 } },
  },
  {
    id: 'water-lance', elementId: 'water', name: 'Lance', emoji: '🗡️', tint: 0xb4dcff,
    description: 'One perfect dagger, again and again.',
    showcase: 'pressure-dagger',
    gains: [
      'Pressure Dagger charges twice as fast and hits 50% harder',
      'Every Water Cut that lands takes 0.4s off its cooldown',
    ],
    costs: ['Splash pools are 40% smaller', 'Tide Run takes 60% longer to come back', 'You take 10% more damage'],
    stats: { taken: 1.1, cooldowns: { 'tide-run': 1.6 } },
  },
  // ── Life ────────────────────────────────────────────────────────
  {
    id: 'life-grove', elementId: 'life', name: 'Grove', emoji: '🌳', tint: 0x1f7a34,
    description: 'Stand behind a forest and let it fight.',
    showcase: 'plant',
    gains: [
      'Seven plants at once instead of five',
      'Plant comes back 40% sooner',
      'Plants have 30% more health and hit 15% harder',
    ],
    costs: ['Your petals deal half damage', 'You walk 10% slower'],
    stats: { speed: 0.9, cooldowns: { plant: 0.6 } },
  },
  {
    id: 'life-bloom', elementId: 'life', name: 'Bloom', emoji: '🌸', tint: 0xff6fb4,
    description: 'Forget the garden. You are the flower.',
    showcase: 'petal-shotgun',
    gains: [
      'Petal Shotgun throws two extra petals',
      'Petals heal you 1 as they land',
      'Every 12 petals landed, the next shot also bursts petals in a full ring',
    ],
    costs: ['Two plants at most, with 30% less health', 'Fertilize and Thrive! take 30% longer'],
    stats: { cooldowns: { grow: 1.3, 'thorn-drag': 1.3 } },
  },
  {
    id: 'life-bramble', elementId: 'life', name: 'Bramble', emoji: '🥀', tint: 0xd8882a,
    description: 'Swing in, land on thorns, swing out.',
    showcase: 'thorns',
    gains: [
      'Vine Swing comes back in less than half the time, and flies faster',
      'Its wall is always thorned: it grinds whoever touches it and bursts when it ends',
      'Landing a swing slams thorns into everyone around the plant',
    ],
    costs: ['Plants hit 35% weaker and have 15% less health'],
    stats: { cooldowns: { thorns: 0.45 } },
  },
  // ── Air ─────────────────────────────────────────────────────────
  {
    id: 'air-phantom', elementId: 'air', name: 'Phantom', emoji: '🌑', tint: 0x6450dc,
    description: 'Never seen, never fair. Only the knife in the back counts.',
    showcase: 'pierce-the-skies',
    gains: [
      'Stealth builds 70% faster',
      'Backstabs deal triple damage instead of double',
    ],
    costs: ['A stab from the front deals 40% less', 'Being hit costs you 15 stealth', 'Tornado Blade takes 30% longer'],
    stats: { cooldowns: { 'tornado-blade': 1.3 } },
  },
  {
    id: 'air-flurry', elementId: 'air', name: 'Flurry', emoji: '🔪', tint: 0xe23a56,
    description: 'Knives, knives, knives.',
    showcase: 'air-combo',
    gains: [
      'The knife combo comes back 45% sooner and throws half as many knives again',
      'The held barrage jabs 40% faster',
    ],
    costs: ['Stealth builds at half speed', 'Cloud Cover and Tornado Blade take 40% longer'],
    stats: { cooldowns: { 'air-combo': 0.55, 'cloud-cover': 1.4, 'tornado-blade': 1.4 } },
  },
  {
    id: 'air-cyclone', elementId: 'air', name: 'Cyclone', emoji: '🌪️', tint: 0x30d48c,
    description: 'Wind up the Tornado Blade and never let it stop.',
    showcase: 'tornado-blade',
    gains: [
      'Tornado Blade charges in just over half the time',
      'It spins 60% longer and cuts 40% wider',
      'It skates 20% faster',
    ],
    costs: ['Pierce the Skies deals 30% less damage', 'Everything else takes 20% longer to come back'],
    stats: { cooldowns: { 'tornado-blade': 0.55, 'air-knock': 1.2, 'cloud-cover': 1.2, 'air-combo': 1.2 } },
  },
  // ── Earth ───────────────────────────────────────────────────────
  {
    id: 'earth-bulwark', elementId: 'earth', name: 'Bulwark', emoji: '🛡️', tint: 0x7f9cc0,
    description: 'Be the wall. Let them break themselves on it.',
    showcase: 'shield-strike',
    gains: [
      'Your shield has 60% more health and grows back 40% sooner',
      'It returns 35% of what it blocks to whoever hit it',
    ],
    costs: ['You deal 25% less damage', 'You walk 12% slower', 'Bull Rush takes 30% longer'],
    stats: { hit: 0.75, speed: 0.88, cooldowns: { 'bull-rush': 1.3 } },
  },
  {
    id: 'earth-rockslide', elementId: 'earth', name: 'Rockslide', emoji: '🪨', tint: 0xc44a2c,
    description: 'More rocks. Then throw them.',
    showcase: 'rock-dance',
    gains: [
      'Rock Dance raises seven rocks, spins them 50% faster and comes back 40% sooner',
      'Launched rocks burst, hurting everyone near where they land',
    ],
    costs: ['Your shield has 45% less health', 'Shield Strike takes 40% longer', 'A launched rock stuns for half as long'],
    stats: { cooldowns: { 'rock-dance': 0.6, 'shield-strike': 1.4 } },
  },
  {
    id: 'earth-stampede', elementId: 'earth', name: 'Stampede', emoji: '🐂', tint: 0xeab02c,
    description: 'Bull Rush, and nobody is stopping it.',
    showcase: 'bull-rush',
    gains: [
      'Bull Rush comes back in half the time, runs 25% faster and turns harder',
      'It tramples straight through people and only a wall ends it',
      'Bash charges 40% faster',
    ],
    costs: ['Your shield takes 60% longer to grow back', 'Rock Dance takes 50% longer', 'You take 10% more damage'],
    stats: { taken: 1.1, cooldowns: { 'bull-rush': 0.5, 'rock-dance': 1.5 } },
  },
  // ── Oil ─────────────────────────────────────────────────────────────
  {
    id: 'oil-swarm', elementId: 'oil', name: 'Swarm', emoji: '🚁', tint: 0x2fb8c8,
    description: 'Fill the sky with drones and let them do the shooting.',
    showcase: 'drone-command',
    gains: [
      'Three more drones at once: nine instead of six',
      'Drones are built twice as fast',
      'Drone Destroy and On a Roll come back about a third sooner',
    ],
    costs: [
      'Arm Laser fires half as fast',
      'Shredder takes 50% longer',
    ],
    stats: { cooldowns: { 'drone-destroy': 0.65, 'barrel-roll': 0.7, 'shield-gen': 1.5 } },
  },
  {
    id: 'oil-wildfire', elementId: 'oil', name: 'Wildfire', emoji: '🔥', tint: 0xf0401c,
    description: 'Spill it everywhere. Then drop one match.',
    showcase: 'barrel-roll',
    gains: [
      'Fire spreads from a lit puddle to every puddle it touches',
      'Burning oil hurts about 60% more',
      'Puddles you shoot alight burn for their full time instead of half',
      'Puddles and blasts are 30% wider',
    ],
    costs: [
      'Direct hits deal 30% less damage',
      'Three drones at most',
    ],
    stats: { hit: 0.7, splash: 1.3 },
  },
  {
    id: 'oil-express', elementId: 'oil', name: 'Express', emoji: '🚂', tint: 0x8a5ae0, playerOnly: true,
    description: 'The train is always coming.',
    showcase: 'train-morph',
    gains: [
      'Train Morph costs 40% less to charge',
      'It runs for 10 seconds instead of 7',
      'It starts 30% faster and hits 50% harder',
    ],
    costs: [
      'Arm Laser fires 40% slower',
      'Three drones at most',
    ],
    stats: { cooldowns: { 'train-morph': 0.6 } },
  },
  // ── Shadow ──────────────────────────────────────────────────────────
  {
    id: 'shadow-trapper', elementId: 'shadow', name: 'Trapper', emoji: '🪤', tint: 0x58b850,
    description: 'Know where they will step before they do.',
    showcase: 'shd-trap',
    gains: [
      'Traps are built in half the time and come back 40% sooner',
      'Six traps at once instead of four',
      'Traps are 30% stronger',
    ],
    costs: [
      'Abyss Claw deals 40% less damage',
      'Dark Lantern takes 50% longer',
    ],
    stats: { cooldowns: { 'shd-trap': 0.6, 'shd-lantern': 1.5 } },
  },
  {
    id: 'shadow-haunting', elementId: 'shadow', name: 'Haunting', emoji: '👤', tint: 0x7fb0f0,
    description: 'Wake their shadows and let those do the killing.',
    showcase: 'shd-claw',
    gains: [
      'You pour 35% more shadow, and it fades less than half as fast',
      'Living shadows hit 50% harder and slash 40% more often',
    ],
    costs: [
      'Everything else that hits directly deals 35% less damage',
    ],
    stats: { hit: 0.65 },
  },
  {
    id: 'shadow-blacklight', elementId: 'shadow', name: 'Blacklight', emoji: '🔦', tint: 0xff3fd0,
    description: 'Three lamps, one room, nowhere to stand.',
    showcase: 'shd-lantern',
    gains: [
      'Three lanterns at once instead of two, back 40% sooner',
      'Their light reaches 30% further',
      'They burn 60% hotter, and from a third of a bar instead of half',
    ],
    costs: [
      'Traps are 30% weaker',
      'Abyss Claw deals 30% less damage',
    ],
    stats: { cooldowns: { 'shd-lantern': 0.6 } },
  },
  // ── Ice ─────────────────────────────────────────────────────────────
  {
    id: 'ice-fracture', elementId: 'ice', name: 'Fracture', emoji: '💔', tint: 0x9a5cff,
    description: 'Crack them open, then break everything at once.',
    showcase: 'crackshot',
    gains: [
      'Crackshot cracks 60% more health with each hit',
      'A miss only resets the streak: the cracks no longer heal over',
    ],
    costs: [
      'Frost Blast deals half as much for each frost stack',
      'Piton takes 40% longer',
    ],
    stats: { cooldowns: { piton: 1.4 } },
  },
  {
    id: 'ice-summit', elementId: 'ice', name: 'Summit', emoji: '🏔️', tint: 0x2ed8b0,
    description: 'Climb the wall and shoot down.',
    showcase: 'piton',
    gains: [
      'Piton comes back in half the time',
      'You can hang for 10 seconds instead of 6, with a 50% dodge instead of 33%',
      'The ice rifle hits 40% harder',
    ],
    costs: [
      'Ice Spike deals 30% less damage from the ground',
      'Frozen Solid costs 40% more to charge',
    ],
    stats: { cooldowns: { piton: 0.5, 'frozen-solid': 1.4 } },
  },
  {
    id: 'ice-permafrost', elementId: 'ice', name: 'Permafrost', emoji: '❄️', tint: 0x2a5cf0,
    description: 'Bury them in frost that never thaws.',
    showcase: 'frozen-solid',
    gains: [
      'Ice shots lay two frost stacks instead of one',
      'Frost stacks last twice as long',
      'Frozen Solid sweeps a cone 60% wider',
    ],
    costs: [
      'Ice Spike takes 50% longer to come back',
      'Crackshot cracks half as much',
    ],
    stats: { cooldowns: { 'ice-spike': 1.5 } },
  },
  // ── Growth ──────────────────────────────────────────────────────────
  {
    id: 'growth-epidemic', elementId: 'growth', name: 'Epidemic', emoji: '🦠', tint: 0xa23ad8,
    description: 'One infection is enough.',
    showcase: 'growth-virus',
    gains: [
      'Virus comes back 40% sooner',
      'The infection lasts 12 seconds instead of 8',
      'Each cough drops five viruses instead of three',
    ],
    costs: [
      'Bacterium deals half damage',
      'Spore Spray takes 40% longer',
    ],
    stats: { cooldowns: { 'growth-virus': 0.6, 'spore-spray': 1.4 } },
  },
  {
    id: 'growth-thicket', elementId: 'growth', name: 'Thicket', emoji: '🍄', tint: 0xe07038,
    description: 'Grow a wall, then push them into it.',
    showcase: 'spore-spray',
    gains: [
      'Spore Spray grows three more spores and comes back 35% sooner',
      'Spores start with 50% more health and stand for 16 seconds instead of 10',
      'Spores sting enemies pressed against them',
    ],
    costs: [
      'You walk 10% slower',
      'Virus takes 40% longer',
    ],
    stats: { speed: 0.9, cooldowns: { 'spore-spray': 0.65, 'growth-virus': 1.4 } },
  },
  {
    id: 'growth-colony', elementId: 'growth', name: 'Colony', emoji: '🧫', tint: 0x28c8d8,
    description: 'You are not the dangerous one. Your clone is.',
    showcase: 'auxiliary-growth',
    gains: [
      'Auxiliary Growth costs 5 DNA instead of 8, and the nest hatches twice as fast',
      'Clones have 40% more health',
      'Clones hit 25% harder',
    ],
    costs: [
      'The body you are in hits 30% weaker with bacteria and viruses',
      'You take 10% more damage',
    ],
    stats: { taken: 1.1 },
  },
  // ── Crystal ─────────────────────────────────────────────────────────
  {
    id: 'crystal-ricochet', elementId: 'crystal', name: 'Ricochet', emoji: '🔶', tint: 0xffb020,
    description: 'Never aim at them. Aim at everything else.',
    showcase: 'crystal-laser',
    gains: [
      'Each bounce multiplies damage by 1.8 instead of 1.5, up to 90',
      'Bounced shards home from a wider angle',
      'Nine crystals at once instead of six, and Place Crystal comes back 40% sooner',
    ],
    costs: [
      'A shard that has not bounced deals 40% less damage',
      'Crystal Portal takes 50% longer',
    ],
    stats: { cooldowns: { 'crystal-place': 0.6, 'crystal-portal': 1.5 } },
  },
  {
    id: 'crystal-threshold', elementId: 'crystal', name: 'Threshold', emoji: '🚪', tint: 0x30d078, playerOnly: true,
    description: 'Every door in the room is yours.',
    showcase: 'crystal-portal',
    gains: [
      'Crystal Portal comes back in half the time',
      'A gate deals 25 damage to an enemy that touches it instead of 10',
      'Shards that pass through a gate hit 50% harder and always home',
      'You leave a gate 45% faster',
    ],
    costs: [
      'Three crystals at most',
      'Trick of the Light costs 40% more to charge',
    ],
    stats: { cooldowns: { 'crystal-portal': 0.5, 'crystal-trick': 1.4 } },
  },
  {
    id: 'crystal-mirage', elementId: 'crystal', name: 'Mirage', emoji: '🪞', tint: 0xff5ca8,
    description: 'Which one is you? It hardly matters.',
    showcase: 'crystal-trick',
    gains: [
      'Trick of the Light calls two more clones and costs 30% less to charge',
      'Clones last 18 seconds instead of 12',
      'Their shards hit 50% harder',
    ],
    costs: [
      'Your own shards deal 35% less damage, and bounces stop adding at 60',
      'You take 10% more damage',
    ],
    stats: { taken: 1.1, cooldowns: { 'crystal-trick': 0.7 } },
  },
];

const BY_ID = new Map(FOCUSES.map((f) => [f.id, f]));

/** Focuses exist only in cheat mode until they are released. */
export function focusesLive(): boolean {
  return isCheatMode();
}

export function getFocusById(id: string | null | undefined): FocusDef | undefined {
  return id ? BY_ID.get(id) ?? extraFocus?.(id) : undefined;
}

/** Focuses that are made rather than listed: Legends' plain ones, which fit any element. */
let extraFocus: ((id: string) => FocusDef | undefined) | null = null;
export function registerFocusResolver(fn: (id: string) => FocusDef | undefined): void { extraFocus = fn; }

/** What the pickers offer: empty outside cheat mode, and for elements not reached yet. */
export function getFocusesForElement(elementId: string): FocusDef[] {
  return focusesLive() ? FOCUSES.filter((f) => f.elementId === elementId) : [];
}

export function focusLabel(id: string | null | undefined): string | null {
  const f = getFocusById(id);
  return f ? `${f.emoji} ${f.name}` : null;
}

/** The focus a bot brings: the top two difficulties take one at random (as they once did a perk). */
export function rollNpcFocus(elementId: string, difficultyLevel = 5, rng: () => number = Math.random): string | null {
  if (difficultyLevel < 4) return null;
  const pool = getFocusesForElement(elementId).filter((f) => !f.playerOnly);
  return pool.length > 0 ? pool[Math.floor(rng() * pool.length)].id : null;
}

// ── Tint ────────────────────────────────────────────────────────────

/** Each element's own hue, which a focus turns away from. */
const HOME_HUE: Record<string, number> = { fire: 22, water: 205, life: 125, air: 200, earth: 32,
  oil: 34, shadow: 275, ice: 205, growth: 85, crystal: 200 };
/** How saturated a colour must be to count as fully coloured; Air and Earth are drawn in near-greys. */
const GREY_LIFT: Record<string, number> = { air: 0.45, earth: 0.3, ice: 0.4, crystal: 0.45, oil: 0.25 };

function toHsl(c: number): [number, number, number] {
  const r = ((c >> 16) & 0xff) / 255, g = ((c >> 8) & 0xff) / 255, b = (c & 0xff) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  const l = (max + min) / 2;
  if (d === 0) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}

function fromHsl(h: number, s: number, l: number): number {
  const a = s * Math.min(l, 1 - l);
  const ch = (n: number): number => {
    const k = (n + h / 30) % 12;
    return Math.round((l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))) * 255);
  };
  return (ch(0) << 16) | (ch(8) << 8) | ch(4);
}

const tintCache = new Map<FocusDef, Map<number, number>>();

/**
 * One drawn colour, turned to the focus's hue. Brightness is kept, so shading survives; a colour that
 * stood apart from the element's main hue still stands a little apart; blacks, whites and greys stay put.
 */
export function focusTint(def: FocusDef | undefined, base: number): number {
  if (!def) return base;
  let cache = tintCache.get(def);
  if (!cache) tintCache.set(def, cache = new Map());
  const hit = cache.get(base);
  if (hit !== undefined) return hit;
  const [h, s, l] = toHsl(base);
  const [th, ts, tl] = toHsl(def.tint);
  const off = ((h - (HOME_HUE[def.elementId] ?? h) + 540) % 360) - 180;
  const lift = GREY_LIFT[def.elementId] ?? 0;
  const sat = Math.max(Math.min(1, s * 1.15) * ts, lift * ts);
  // Pull the midtones toward the tint's own depth, so a dark tint reads dark and a pale one pale.
  const mid = 1 - Math.abs(2 * l - 1);
  const light = l + (tl - l) * 0.3 * mid;
  const hue = (th + (s > 0.08 ? Math.max(-60, Math.min(60, off)) * 0.22 : 0) + 360) % 360;
  const out = fromHsl(hue, sat, light);
  cache.set(base, out);
  return out;
}

/** The flat body and shot repaint that goes with the tint: a lit top and a shaded foot. */
export function focusPair(def: FocusDef): [number, number] {
  const [h, s, l] = toHsl(def.tint);
  return [fromHsl(h, s, Math.min(0.86, l + 0.16)), fromHsl(h, s, Math.max(0.14, l - 0.16))];
}
