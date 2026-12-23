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
  const pool = getFocusesForElement(elementId);
  return pool.length > 0 ? pool[Math.floor(rng() * pool.length)].id : null;
}

// ── Tint ────────────────────────────────────────────────────────────

/** Each element's own hue, which a focus turns away from. */
const HOME_HUE: Record<string, number> = { fire: 22, water: 205, life: 125, air: 200, earth: 32 };
/** How saturated a colour must be to count as fully coloured; Air and Earth are drawn in near-greys. */
const GREY_LIFT: Record<string, number> = { air: 0.45, earth: 0.3 };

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
