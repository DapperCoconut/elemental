import { isCheatMode } from './Cheats';
import { electricityToLight } from './focuses/electricity-to-light';
import { justiceToClay } from './focuses/justice-to-clay';
import { waxToSand } from './focuses/wax-to-sand';
import { emotionToGold } from './focuses/emotion-to-gold';
import { clothToPsychic } from './focuses/cloth-to-psychic';
import { radiationToPressure } from './focuses/radiation-to-pressure';
import { astraToSpace } from './focuses/astra-to-space';
import { jovialityToFriction } from './focuses/joviality-to-friction';
import { slimeToSteel } from './focuses/slime-to-steel';
import { authorityToAmber } from './focuses/authority-to-amber';
import { natureToVoid } from './focuses/nature-to-void';
import { corrosionToAtom } from './focuses/corrosion-to-atom';
import { codeToPain } from './focuses/code-to-pain';
import { adrenalineToAlcohol } from './focuses/adrenaline-to-alcohol';
import { miracleToImmortality } from './focuses/miracle-to-immortality';

/**
 * Focuses — the system that replaced perks (2026-12-22). A focus is one part of an element's kit it
 * can pour itself into: it recolours the element, weakens much of the kit and pushes one thing far
 * past where it normally goes. One focus per element at most, and never needing an upgrade.
 *
 * This file is the table: names, tints, card text and the plain numbers. `FocusKit` applies the
 * numbers in a fight; what a focus *does* lives in the element's own kit behind
 * `hasFocus(owner, id)`. How to add one: docs/claude/focuses.md.
 *
 * A player uses the focuses their save has unlocked (`PlayerData.getUsableFocuses`), mostly mixed in the labs
 * (`FocusRecipes.ts`). Cheat mode has all of them, and only there do bots bring one (`focusesLive()`).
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

/** One file's worth of elements under `focuses/`: their entries, home hues and grey lifts (see `HOME_HUE`, `GREY_LIFT`). */
export interface FocusSet {
  homeHue: Record<string, number>;
  greyLift: Record<string, number>;
  focuses: FocusDef[];
}

const SETS: FocusSet[] = [
  electricityToLight, justiceToClay, waxToSand, emotionToGold, clothToPsychic,
  radiationToPressure, astraToSpace, jovialityToFriction, slimeToSteel, authorityToAmber,
  natureToVoid, corrosionToAtom, codeToPain, adrenalineToAlcohol, miracleToImmortality,
];

/** The base five and the Lab fusions are listed here; every later element is in `focuses/`. */
export const FOCUSES: FocusDef[] = [
  ...SETS.flatMap((s) => s.focuses),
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

  // ── Soul ────────────────────────────────────────────────────────
  {
    id: 'soul-horde', elementId: 'soul', name: 'Horde', emoji: '🧟', tint: 0x58c838,
    description: 'There is always room for one more.',
    showcase: 'soul-grave',
    gains: [
      'Five bodies can stand at once instead of three',
      'Graves raise one every 3 seconds instead of 5',
      'Arise comes back 40% sooner',
    ],
    costs: [
      'Amalgams you raise have 25% less health',
      'Each summon takes 7% of a hit aimed at you instead of 12%',
      'The lantern deals 40% less damage',
    ],
    stats: { cooldowns: { 'soul-arise': 0.6 } },
  },
  {
    id: 'soul-reaper', elementId: 'soul', name: 'Reaper', emoji: '🔦', tint: 0x28c4e0,
    description: 'One clean line through everything.',
    showcase: 'soul-lantern',
    gains: [
      'Soul Beam charges in half the time',
      'It hits 40% harder',
      'It reaches a third further',
    ],
    costs: [
      'The lantern deals 40% less damage',
      'Amalgams bite and lunge 40% softer',
      'Graves raise one every 7 seconds instead of 5',
    ],
    stats: {},
  },
  {
    id: 'soul-champion', elementId: 'soul', name: 'Champion', emoji: '🏆', tint: 0xf0a828,
    description: 'Not an army. A bodyguard.',
    showcase: 'soul-arise',
    gains: [
      'Amalgams you raise have 80% more health',
      'They are bigger, and bite and lunge 60% harder',
      'Each summon takes 20% of a hit aimed at you instead of 12%',
    ],
    costs: [
      'Two bodies can stand at once instead of three',
      'Arise takes 60% longer to come back',
      'Death Whistle takes 25% longer',
    ],
    stats: { cooldowns: { 'soul-arise': 1.6, 'soul-death-whistle': 1.25 } },
  },

  // ── Hunt ────────────────────────────────────────────────────────
  {
    id: 'hunt-feral', elementId: 'hunt', name: 'Feral', emoji: '🌕', tint: 0xa058e8,
    description: 'You are only dressed as a hunter.',
    showcase: 'hunt-slash',
    gains: [
      'The beast first comes out after 15 seconds instead of 30',
      'It stays for 18 seconds instead of 12',
      'It is back 32 seconds later instead of 50',
    ],
    costs: [
      'Crossbow, Blast and Grenade deal 35% less damage',
    ],
    stats: {},
  },
  {
    id: 'hunt-deadeye', elementId: 'hunt', name: 'Deadeye', emoji: '🎯', tint: 0x3f8cf0,
    description: 'Put it in them now. Collect it later.',
    showcase: 'hunt-crossbow',
    gains: [
      'Bolts hit 20% harder and fly 40% faster',
      'Five bolts can stay in one body instead of three',
      'A bolt the beast rips out deals 24 instead of 15',
    ],
    costs: [
      'The beast first comes out after 45 seconds instead of 30',
      'It stays for 7 seconds instead of 12',
      'Blast deals 40% less damage',
    ],
    stats: {},
  },
  {
    id: 'hunt-sapper', elementId: 'hunt', name: 'Sapper', emoji: '🧨', tint: 0xb8d028,
    description: 'Why track it when you can level the hill?',
    showcase: 'hunt-grenade',
    gains: [
      'Grenade comes back in half the time',
      'Its fuse is 1.6 seconds instead of 3, and its blast 35% wider',
      'Blast holds three charges instead of two',
    ],
    costs: [
      'Bolts deal 40% less damage',
      'The beast needs 65 seconds to come back instead of 50',
    ],
    stats: { cooldowns: { 'hunt-grenade': 0.5 } },
  },

  // ── Time ────────────────────────────────────────────────────────
  {
    id: 'sand-epoch', elementId: 'sand', name: 'Epoch', emoji: '🫧', tint: 0x3f9cf0,
    description: 'Slice the room into hours and rule each one.',
    showcase: 'time-bubble',
    gains: [
      'Five bubbles at once instead of three',
      'Bubbles are 25% wider, and slow or quicken 25% more',
      'Time Bubble comes back 35% sooner',
    ],
    costs: [
      'Click and E deal 30% less damage',
      'Anomaly takes 25% longer to come back',
    ],
    stats: { cooldowns: { 'time-bubble': 0.65, 'time-anomaly': 1.25 } },
  },
  {
    id: 'sand-decay', elementId: 'sand', name: 'Decay', emoji: '☠️', tint: 0x60c83c,
    description: 'Everything ends. You just hurry it along.',
    showcase: 'time-anomaly',
    gains: [
      'Anomaly sharpens into a cusp in 1.2 seconds instead of 2',
      'A plain arc leaves 3 seconds of Time Toxin too',
      'Time Toxin starts at 4 a tick instead of 2',
    ],
    costs: [
      'Click and E deal 30% less damage',
      'Bubbles last 10 seconds instead of 18',
    ],
    stats: {},
  },
  {
    id: 'sand-standstill', elementId: 'sand', name: 'Standstill', emoji: '⏸️', tint: 0xa868f0,
    description: 'One perfect moment, held as long as you like.',
    showcase: 'time-full-stop',
    gains: [
      'Full Stop costs 30% less to charge',
      'Everything it held back lands 25% harder',
      'Bubbles explode for 28 instead of 15 when it ends',
    ],
    costs: [
      'Time Bubble and Anomaly take 40% longer to come back',
      'You move 8% slower',
    ],
    stats: { speed: 0.92, cooldowns: { 'time-full-stop': 0.7, 'time-bubble': 1.4, 'time-anomaly': 1.4 } },
  },

  // ── Gravity ─────────────────────────────────────────────────────
  {
    id: 'gravity-starfall', elementId: 'gravity', name: 'Starfall', emoji: '🌠', tint: 0xff7a28,
    description: 'Why reach for them? Let the sky do it.',
    showcase: 'grav-meteor',
    gains: [
      'Meteors land in 1.5 seconds instead of 2.2',
      'They hit 35% harder',
      'A meteor the scythe shatters breaks into ten shards instead of seven',
    ],
    costs: [
      'Pierce deals 40% less damage',
      'Gravity Slam takes 40% longer to come back',
    ],
    stats: { cooldowns: { 'grav-slam': 1.4 } },
  },
  {
    id: 'gravity-crush', elementId: 'gravity', name: 'Crush', emoji: '🧱', tint: 0x28c0a0,
    description: 'Every wall is a weapon.',
    showcase: 'grav-slam',
    gains: [
      'A slam into a wall deals 38 instead of 26',
      'Gravity Slam comes back 35% sooner',
      'Weightless enemies take 8 damage from every wall they are thrown into',
    ],
    costs: [
      'Meteor Fall takes twice as long to come back',
      'Unbounded costs 25% more to charge',
    ],
    stats: { cooldowns: { 'grav-slam': 0.65, 'grav-meteor': 2, 'grav-unbound': 1.25 } },
  },
  {
    id: 'gravity-ace', elementId: 'gravity', name: 'Ace', emoji: '✈️', tint: 0x4098ff,
    description: 'The ground was only ever a place to take off from.',
    showcase: 'grav-unbound',
    gains: [
      'The jet flies for 12 seconds instead of 8',
      'Unbounded costs 25% less to charge',
      'Its ram, strikes and rockets hit 25% harder, and its guns 50% harder',
    ],
    costs: [
      'Pierce and meteors deal 25% less damage',
      'Reap takes 40% longer to come back',
    ],
    stats: { cooldowns: { 'grav-unbound': 0.75, 'grav-reap': 1.4 } },
  },

  // ── Creation ────────────────────────────────────────────────────
  {
    id: 'creation-rocketeer', elementId: 'creation', name: 'Rocketeer', emoji: '🚀', tint: 0x3f90ff,
    description: 'Every problem has a rocket-shaped answer.',
    showcase: 'crt-rocket',
    gains: [
      'Rocket Spray charges twice as fast',
      'Rockets hit 40% harder',
      'It fans two more rockets',
    ],
    costs: [
      'Everything you build or throw from the hotbar deals 35% less damage',
      'Scavenge takes 40% longer to come back',
    ],
    stats: { cooldowns: { 'crt-scavenge': 1.4 } },
  },
  {
    id: 'creation-workshop', elementId: 'creation', name: 'Workshop', emoji: '🔧', tint: 0x50c060,
    description: 'Give me ten seconds and some scrap.',
    showcase: 'crt-craft',
    gains: [
      'Scavenge finds one more item and comes back 30% sooner',
      'Everything you build or throw from the hotbar deals 25% more damage',
      'Toy robots last 50% longer',
    ],
    costs: [
      'Rockets deal 40% less damage',
      'Enhancements build 40% less cog health',
    ],
    stats: { cooldowns: { 'crt-scavenge': 0.7 } },
  },
  {
    id: 'creation-ironclad', elementId: 'creation', name: 'Ironclad', emoji: '🛡️', tint: 0xa068e0,
    description: 'Bolt it on. Then bolt some more on.',
    showcase: 'crt-enhance',
    gains: [
      'Enhancements build 85 cog health instead of 50',
      'Barrages come 35% sooner',
      'Each barrage fires two more rockets',
    ],
    costs: [
      'You move 12% slower',
      'Scavenge takes 50% longer to come back',
    ],
    stats: { speed: 0.88, cooldowns: { 'crt-scavenge': 1.5 } },
  },

  // ── Magnet ────────────────────────────────────────────────────────
  {
    id: 'magnet-mint', elementId: 'magnet', name: 'Mint', emoji: '🪙', tint: 0xf0b020,
    description: 'Make your own ammunition. Make far too much of it.',
    showcase: 'magnet-coin',
    gains: [
      'Twelve coins in the air instead of eight',
      'A fired coin hits for 8 instead of 6',
      'Coin Flip comes back 25% sooner',
    ],
    costs: [
      'Nails hit and rip 40% softer',
      'Steel Spike takes 40% longer to come back',
    ],
    stats: { cooldowns: { 'magnet-coin': 0.75, 'magnet-spike': 1.4 } },
  },
  {
    id: 'magnet-pincushion', elementId: 'magnet', name: 'Pincushion', emoji: '📌', tint: 0x40c468,
    description: 'In is easy. Out is the part they remember.',
    showcase: 'magnet-nail',
    gains: [
      'Nail Implant comes back 45% sooner',
      'Ripping a nail out deals 21 instead of 15',
      'Nails fly 40% faster and 40% further',
    ],
    costs: [
      'A fired coin hits for 4 instead of 6',
      'Steel Spike deals 30% less damage, dropped or launched',
    ],
    stats: { cooldowns: { 'magnet-nail': 0.55 } },
  },
  {
    id: 'magnet-colossus', elementId: 'magnet', name: 'Colossus', emoji: '🤖', tint: 0xa060f0,
    description: 'Everything before the mech is just waiting for the mech.',
    showcase: 'magnet-mecha',
    gains: [
      'The scrap gathers in 4.5 seconds instead of 7.5',
      'Mecha Massacre costs 25% less to charge',
      'Hits to the core shorten the mech half as much',
    ],
    costs: [
      'Everything you do outside the mech deals 30% less damage',
      'Steel Spike takes 30% longer to come back',
    ],
    stats: { cooldowns: { 'magnet-mecha': 0.75, 'magnet-spike': 1.3 } },
  },

  // ── Metal ────────────────────────────────────────────────────────
  {
    id: 'metal-wrecker', elementId: 'metal', name: 'Wrecker', emoji: '⛓️', tint: 0xf08028,
    description: 'Give it a push and stand well back.',
    showcase: 'metal-chakram',
    gains: [
      'The Chakram deals 40% more damage',
      'It flies 35% further',
      'It can bounce to 6 enemies instead of 4',
    ],
    costs: [
      'Your blades deal 35% less damage',
      'Scrap Shield takes 40% longer to come back',
    ],
    stats: { cooldowns: { 'metal-scrap-shield': 1.4 } },
  },
  {
    id: 'metal-bloodletter', elementId: 'metal', name: 'Bloodletter', emoji: '🩸', tint: 0xe040a0,
    description: 'It was theirs. Now it is a puddle. Soon it is yours.',
    showcase: 'metal-slash',
    gains: [
      'Your sword makes them bleed: 3 damage a second for 6 seconds',
      'Bleeding enemies drop small blood puddles as they go',
      'Every blood puddle is worth 40% more',
    ],
    costs: [
      'Blood Siphon lasts 2 seconds instead of 3',
      'You take 10% more damage',
    ],
    stats: { taken: 1.1 },
  },
  {
    id: 'metal-ironblood', elementId: 'metal', name: 'Ironblood', emoji: '🛡️', tint: 0x4088e8,
    description: 'Let them hit you. It is the worst thing they could do.',
    showcase: 'metal-bloodsteel',
    gains: [
      'Bloodsteel gives 40 more blood health',
      'It bursts into shrapnel every 14 blood health lost instead of 20',
      'It costs 30% less to charge',
    ],
    costs: [
      'Blood Siphon heals half as much',
      'You move 10% slower',
    ],
    stats: { speed: 0.9, cooldowns: { 'metal-bloodsteel': 0.7 } },
  },

  // ── Plasma ────────────────────────────────────────────────────────
  {
    id: 'plasma-livewire', elementId: 'plasma', name: 'Livewire', emoji: '⚡', tint: 0xf0c828,
    description: 'Keep it fed and it does the rest.',
    showcase: 'plasma-phaser',
    gains: [
      'Your pulses pull phasers 35% harder',
      'A phaser stays fed by a Plasma Current twice as long',
      'Its lightning deals 50% more',
    ],
    costs: [
      'The Unstable Charge dash deals 30% less',
      'Pure CHAOS! costs 40% more to charge',
    ],
    stats: { cooldowns: { 'plasma-pure-chaos': 1.4 } },
  },
  {
    id: 'plasma-faultline', elementId: 'plasma', name: 'Faultline', emoji: '🌋', tint: 0x38c878,
    description: 'A wall only one of you can walk through.',
    showcase: 'plasma-current',
    gains: [
      'The lightning of your own Plasma Current never burns you',
      'Plasma Current lasts 50% longer',
      'Plasma Current comes back 35% sooner',
    ],
    costs: [
      'Touching a phaser hurts 30% less',
      'Chaos Blades take 30% longer to come back',
    ],
    stats: { cooldowns: { 'plasma-current': 0.65, 'plasma-chaos-blades': 1.3 } },
  },
  {
    id: 'plasma-entropy', elementId: 'plasma', name: 'Entropy', emoji: '🎲', tint: 0x3c90f8,
    description: 'Throw it all in the air. Something will land on them.',
    showcase: 'plasma-chaos-blades',
    gains: [
      'Chaos Blades throws two more blades',
      'Blades turn at the wall in about half the time',
      'Chaos Blades come back 20% sooner',
    ],
    costs: [
      'Your own plasma hurts you in full instead of 60%',
      'Plasma Current takes 50% longer to come back',
    ],
    stats: { cooldowns: { 'plasma-current': 1.5, 'plasma-chaos-blades': 0.8 } },
  },

  // ── Gunpowder ────────────────────────────────────────────────────────
  {
    id: 'gunpowder-fusilier', elementId: 'gunpowder', name: 'Fusilier', emoji: '🎖️', tint: 0x4080f0,
    description: 'Prime, load, present, fire. Again.',
    showcase: 'gunpowder-fire',
    gains: [
      'Reloading takes 3.2 seconds instead of 5',
      'A musket ball hits for 36 instead of 30',
    ],
    costs: [
      'A bayonet thrust deals 7 instead of 12',
      'One mortar at most',
    ],
    stats: {},
  },
  {
    id: 'gunpowder-bombardier', elementId: 'gunpowder', name: 'Bombardier', emoji: '💣', tint: 0x60b840,
    description: 'Pick a patch of ground. Nobody stands there any more.',
    showcase: 'gunpowder-mortar-battery',
    gains: [
      'Five mortars at once instead of three',
      'Each one fires every 6.5 seconds instead of 8',
      'Mortar Battery comes back 30% sooner',
    ],
    costs: [
      'A musket ball hits for 20 instead of 30',
      'Cannon Barrage takes 40% longer to come back',
    ],
    stats: { cooldowns: { 'gunpowder-mortar-battery': 0.7, 'gunpowder-cannon-barrage': 1.4 } },
  },
  {
    id: 'gunpowder-grenadier', elementId: 'gunpowder', name: 'Grenadier', emoji: '🔥', tint: 0xf04830,
    description: 'Close enough to smell the powder on them.',
    showcase: 'gunpowder-powder-slam',
    gains: [
      'Powder Slam comes back 40% sooner, and its powder clings for 9 seconds instead of 6',
      'Powder explodes for 24 instead of 18',
      'A bayonet thrust deals 18 instead of 12',
    ],
    costs: [
      'Reloading takes 7 seconds instead of 5',
      'Mortar Battery takes 60% longer to come back',
    ],
    stats: { cooldowns: { 'gunpowder-powder-slam': 0.6, 'gunpowder-mortar-battery': 1.6 } },
  },

  // ── Echo ────────────────────────────────────────────────────────
  {
    id: 'echo-resonance', elementId: 'echo', name: 'Resonance', emoji: '🔊', tint: 0xff9030,
    description: 'Every wall says it louder.',
    showcase: 'echo-shot',
    gains: [
      'A shout gains 8 damage with every wall it bounces off, up to 52',
      'Shouts travel 30% faster',
    ],
    costs: [
      'A shout that has not bounced deals 12 instead of 18',
      'Guess deals 40% less damage',
    ],
    stats: {},
  },
  {
    id: 'echo-oracle', elementId: 'echo', name: 'Oracle', emoji: '👁️', tint: 0x28c8a0,
    description: 'You were never guessing.',
    showcase: 'echo-guess',
    gains: [
      'A Guess right on them deals 38 instead of 30',
      'It counts as right on them from 62 away instead of 44',
      'Guess comes back 30% sooner',
    ],
    costs: [
      'A shout deals 11 instead of 18',
      'Bat Form takes 40% longer to come back',
    ],
    stats: { cooldowns: { 'echo-guess': 0.7, 'echo-bat': 1.4 } },
  },
  {
    id: 'echo-vampire', elementId: 'echo', name: 'Vampire', emoji: '🧛', tint: 0xe03850,
    description: 'It is dark, you are hungry, and they are right there.',
    showcase: 'echo-bat',
    gains: [
      'Latched on, you drain and heal 8 a bite instead of 5',
      'You stay latched for 4 seconds instead of 3, and fly for 8 instead of 5',
      'Bat Form comes back 20% sooner',
    ],
    costs: [
      'A shout deals 13 instead of 18',
      'Guess deals 30% less damage',
    ],
    stats: { cooldowns: { 'echo-bat': 0.8 } },
  },

  // ── Rubber ────────────────────────────────────────────────────────
  {
    id: 'rubber-heavyweight', elementId: 'rubber', name: 'Heavyweight', emoji: '🥊', tint: 0xf0b020,
    description: 'Wind it all the way back. They only need hitting once.',
    showcase: 'rubber-punch',
    gains: [
      'A fully wound Rubber Punch deals 48 instead of 35',
      'Your fist reaches 30% further',
    ],
    costs: [
      'A barely pulled punch deals 4 instead of 8',
      'Sling Shot hits for 20 instead of 28',
      'Rubberage costs 40% more to charge',
    ],
    stats: { cooldowns: { rubberage: 1.4 } },
  },
  {
    id: 'rubber-slingshot', elementId: 'rubber', name: 'Slingshot', emoji: '🏹', tint: 0x3c98f0,
    description: 'You are the ammunition.',
    showcase: 'rubber-sling',
    gains: [
      'A launch hits for 40 instead of 28, and bounces you off two more walls towards your cursor',
      'You fly 25% faster',
      'Sling Shot comes back 35% sooner',
    ],
    costs: [
      'Every hit after the first in one launch deals 20',
      'Rubber Punch deals 35% less',
      'Bounce Form takes 50% longer to come back',
    ],
    stats: { cooldowns: { 'rubber-sling': 0.65, 'rubber-bounce-form': 1.5 } },
  },
  {
    id: 'rubber-ballpit', elementId: 'rubber', name: 'Ball Pit', emoji: '🟢', tint: 0x48c848,
    description: 'Fill the room. Let physics sort it out.',
    showcase: 'rubberage',
    gains: [
      'Rubberage throws nine more balls',
      'They bounce for 3 seconds longer',
      'It costs 25% less to charge',
    ],
    costs: [
      'Rubber Punch deals 30% less',
      'Sling Shot takes 50% longer to come back',
    ],
    stats: { cooldowns: { rubberage: 0.75, 'rubber-sling': 1.5 } },
  },

  // ── Math (id `magic`) ────────────────────────────────────────────────────────
  {
    id: 'magic-abacus', elementId: 'magic', name: 'Abacus', emoji: '🧮', tint: 0xf0b028,
    description: 'Show your working. Then throw it at them.',
    showcase: 'math-crunch',
    gains: [
      'Seven pillars can circle your cursor instead of five',
      'They fly 30% faster',
    ],
    costs: [
      'Rate of Pain burns 35% less',
      'Derivitize takes 40% longer to come back',
    ],
    stats: { cooldowns: { 'math-derive': 1.4 } },
  },
  {
    id: 'magic-integral', elementId: 'magic', name: 'Integral', emoji: '∫', tint: 0x9858f0,
    description: 'Everything under the line belongs to you.',
    showcase: 'math-rate',
    gains: [
      'Rate of Pain burns for 5.5 seconds instead of 3.5',
      'Integrating sinks your graph half as far, so more of the ground burns',
      'Integrate comes back 40% sooner',
    ],
    costs: [
      'A pillar deals 10 instead of 16',
      'Derivitize\'s big bombs deal 16 instead of 24',
    ],
    stats: { cooldowns: { 'math-integrate': 0.6 } },
  },
  {
    id: 'magic-demolition', elementId: 'magic', name: 'Demolition', emoji: '💥', tint: 0xf07830,
    description: 'The best thing to do with a curve is blow it up.',
    showcase: 'math-derive',
    gains: [
      'Each of Derivitize\'s bombs throws five bomblets instead of three',
      'Every blast is 20% wider',
      'Derivitize comes back 30% sooner',
    ],
    costs: [
      'Rate of Pain burns for 2.2 seconds instead of 3.5',
      '42 costs 30% more to charge',
    ],
    stats: { splash: 1.2, cooldowns: { 'math-derive': 0.7, 'math-42': 1.3 } },
  },

  // ── Technology ────────────────────────────────────────────────────────
  {
    id: 'technology-streak', elementId: 'technology', name: 'Streak', emoji: '🔥', tint: 0xf08030,
    description: 'Do not miss.',
    showcase: 'tech-cruncher',
    gains: [
      'Each Cruncher hit speeds you up, and hardens and hastens your shots, twice as much',
      'Crunchers fly 25% faster',
    ],
    costs: [
      'A miss costs you twice as much',
      'Overt Advertisement opens seven popups instead of twelve',
    ],
    stats: {},
  },
  {
    id: 'technology-adware', elementId: 'technology', name: 'Adware', emoji: '📢', tint: 0xe850b8,
    description: 'Congratulations! There is nowhere left to stand.',
    showcase: 'tech-ads',
    gains: [
      'Overt Advertisement opens eighteen popups instead of twelve',
      'They stay up for 5 seconds instead of 3',
      'A touched popup lets out three critters instead of two',
    ],
    costs: [
      'Crunchers deal 30% less',
      'Zip Bomb takes 50% longer to come back',
    ],
    stats: { cooldowns: { 'tech-zip': 1.5 } },
  },
  {
    id: 'technology-superuser', elementId: 'technology', name: 'Superuser', emoji: '🔑', tint: 0x4080f8,
    description: 'Permission granted. You granted it.',
    showcase: 'tech-admin',
    gains: [
      'The Admin Console\'s abuse bar holds 150 instead of 100',
      'It costs 25% less to charge',
      'Jail holds them for 4.5 seconds instead of 3',
    ],
    costs: [
      'Crunchers deal 25% less',
      'Overt Advertisement takes 50% longer to come back',
    ],
    stats: { cooldowns: { 'tech-admin': 0.75, 'tech-ads': 1.5 } },
  },

  // ── Fear (id `silence`) ────────────────────────────────────────────────────────
  {
    id: 'silence-stalker', elementId: 'silence', name: 'Stalker', emoji: '👣', tint: 0x38c078,
    description: 'They will not see you until you want them to.',
    showcase: 'fear-creep',
    gains: [
      'Creep hides you for 5 seconds instead of 3',
      'Uncloaking frightens them up to 45% more',
      'Creep comes back 30% sooner',
      'A scream trap (F+) leaves 60 fear instead of 45',
    ],
    costs: [
      'A Jumpscare cast in the open takes 0.9 seconds to fire instead of 0.6',
      'Claustrophobia lasts 3.5 seconds instead of 5',
    ],
    stats: { cooldowns: { 'fear-creep': 0.7 } },
  },
  {
    id: 'silence-warden', elementId: 'silence', name: 'Warden', emoji: '⛓️', tint: 0xf08838,
    description: 'Take your time. They are not going anywhere.',
    showcase: 'fear-cage',
    gains: [
      'Claustrophobia holds for 7 seconds instead of 5, and drops 23% wider',
      'Fear builds inside it more than twice as fast',
      'You drag it 48% faster (R+)',
      'Banshee Wail charges in 2 seconds instead of 3 while it holds somebody',
    ],
    costs: [
      'Jumpscare deals 17 instead of 24',
      'Creep takes 40% longer to come back',
    ],
    stats: { cooldowns: { 'fear-creep': 1.4 } },
  },
  {
    id: 'silence-nightshift', elementId: 'silence', name: 'Night Shift', emoji: '🚪', tint: 0xf03848,
    description: 'Six hours until morning. It will feel longer.',
    showcase: 'fear-haunt',
    gains: [
      'Haunt lasts 22 seconds instead of 16, and the night in the office (Q+) 52 instead of 40',
      'What gets in hurts them 40% more',
      'In the office, each monster rests 25% less before it can go out again',
      'It costs 25% less to charge',
    ],
    costs: [
      'Panic lasts 4 seconds instead of 6',
      'Claustrophobia takes 40% longer to come back',
    ],
    stats: { cooldowns: { 'fear-haunt': 0.75, 'fear-cage': 1.4 } },
  },

  // ── Subterfuge ────────────────────────────────────────────────────────
  {
    id: 'subterfuge-cutthroat', elementId: 'subterfuge', name: 'Cutthroat', emoji: '🗡️', tint: 0x4090f0,
    description: 'The knife in front is a distraction.',
    showcase: 'sub-cutter',
    gains: [
      'You carry one more dagger',
      'A recalled dagger hits for 24 instead of 18',
      'You throw them 25% faster',
    ],
    costs: [
      'Spray holds 25 bullets instead of 50',
      'Recruits stay 40% less time',
    ],
    stats: {},
  },
  {
    id: 'subterfuge-triggerman', elementId: 'subterfuge', name: 'Triggerman', emoji: '🔫', tint: 0xf08830,
    description: 'Negotiations have broken down.',
    showcase: 'sub-spray',
    gains: [
      'Spray fires 25% faster',
      'It holds 80 bullets instead of 50',
      '1 money buys 40 rounds instead of 25',
    ],
    costs: [
      'A recalled dagger hits for 11 instead of 18',
      'A bribed enemy stays bribed for 5 seconds instead of 8',
    ],
    stats: {},
  },
  {
    id: 'subterfuge-kingpin', elementId: 'subterfuge', name: 'Kingpin', emoji: '👑', tint: 0x40c060,
    description: 'You have people for that.',
    showcase: 'sub-recruit',
    gains: [
      'Four recruits at once instead of three',
      'They stay 50% longer',
      'You earn 1 money every 4 seconds instead of 5',
    ],
    costs: [
      'A dagger hits for 5 thrown and 12 recalled, instead of 8 and 18',
      'Heist costs 30% more to charge',
    ],
    stats: { cooldowns: { 'sub-heist': 1.3 } },
  },
];

const BY_ID = new Map(FOCUSES.map((f) => [f.id, f]));

/** Every focus free to use, and bots rolling them: cheat mode only. A normal save uses what it has unlocked. */
export function focusesLive(): boolean {
  return isCheatMode();
}

export function getFocusById(id: string | null | undefined): FocusDef | undefined {
  return id ? BY_ID.get(id) ?? extraFocus?.(id) : undefined;
}

/** Focuses that are made rather than listed: Legends' plain ones, which fit any element. */
let extraFocus: ((id: string) => FocusDef | undefined) | null = null;
export function registerFocusResolver(fn: (id: string) => FocusDef | undefined): void { extraFocus = fn; }

/** An element's three, whoever owns them. */
export const getAllFocuses = (elementId: string): FocusDef[] => FOCUSES.filter((f) => f.elementId === elementId);

/** What bots and drafts roll from: empty outside cheat mode. */
export function getFocusesForElement(elementId: string): FocusDef[] {
  return focusesLive() ? getAllFocuses(elementId) : [];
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
  oil: 34, shadow: 275, ice: 205, growth: 85, crystal: 200,
  soul: 270, hunt: 18, sand: 45, gravity: 275, creation: 25,
  magnet: 350, metal: 350, plasma: 285, gunpowder: 25, echo: 235,
  rubber: 348, magic: 165, technology: 160, silence: 268, subterfuge: 352,
  ...Object.assign({}, ...SETS.map((x) => x.homeHue)) };
/** How saturated a colour must be to count as fully coloured; Air and Earth are drawn in near-greys. */
const GREY_LIFT: Record<string, number> = { air: 0.45, earth: 0.3, ice: 0.4, crystal: 0.45, oil: 0.25, creation: 0.3,
  metal: 0.35, gunpowder: 0.3, echo: 0.4, technology: 0.25, silence: 0.3, subterfuge: 0.3,
  ...Object.assign({}, ...SETS.map((x) => x.greyLift)) };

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
