import * as PlayerData from './PlayerData';

export interface MasteryRequirement {
  key: string;
  label: string;
  howTo: string;
  target: number;
  /** true = stat is a "best single instance" value (recordMasteryBest), false = cumulative counter (addMasteryStat) */
  isBest?: boolean;
}

/**
 * The one slot a mastery ability sits on: the C key, its own. It never replaces an ability.
 * The id still says 'shift', the key it used to be: saved Legends runs and the online handshake carry it.
 */
export const MASTERY_SLOT = 'shift';

export interface MasteryEnhancement {
  /** Stable id — also the ability id of an active one. */
  id: string;
  name: string;
  description: string;
  /** True for the active ability, cast on C (at most one per element). Passives omit it. */
  bindable?: boolean;
  /** Short blurb for the in-arena ability card (falls back to `description`). */
  hudDescription?: string;
}

export interface MasteryDef {
  elementId: string;
  name: string;
  enhancedEmoji: string;
  enhancedColor: number;
  requirements: MasteryRequirement[];
  enhancements: MasteryEnhancement[];
}

export const MASTERY_DEFS: Record<string, MasteryDef> = {
  fire: {
    elementId: 'fire',
    name: 'Fire Mastery',
    enhancedEmoji: '🌋',
    enhancedColor: 0x991100,
    requirements: [
      {
        key: 'flameBodyKills',
        label: 'Flame Body Killer',
        howTo: 'Kill entities while Flame Body (F) is active',
        target: 50,
      },
      {
        key: 'burstBursts',
        label: 'Damage Burst',
        howTo: 'Deal 200 damage in a 3 second period',
        target: 20,
      },
      {
        key: 'nukeZombieBest',
        label: 'Nuclear Cleansing',
        howTo: 'Kill 10 enemies with one Flame Nuke blast — a single qualifying blast completes this permanently',
        target: 10,
        isBest: true,
      },
      {
        key: 'clickIgnites',
        label: 'Arsonist',
        howTo: 'Set entities on fire with the upgraded click',
        target: 200,
      },
    ],
    enhancements: [
      {
        id: 'burning-body',
        name: 'Blazing Blasts',
        description: 'Passive: whenever an enemy takes 50 damage within 1 second, they release 3 cluster bombs around them. Each bomb deals 12 damage in a small blast after a short fuse — and they can hurt you too. The same enemy can only blow once every 1.5 seconds.',
      },
      {
        id: 'heatwave',
        name: 'Heatwave',
        bindable: true,
        hudDescription: 'Piercing wave that Exposes every enemy it hits',
        description: 'Launch a yellow wave forward that pierces every enemy it touches. It deals no damage — instead each enemy hit becomes Exposed for 5s (☀️ icon), taking 1.5x damage from the next hit. Fire damage over time ignores Exposed entirely — burn and molten ticks are not amplified and will not use it up. If a hit sets an Exposed target on fire, they burn molten instead: 5 damage per second.',
      },
    ],
  },
  water: {
    elementId: 'water',
    name: 'Water Mastery',
    enhancedEmoji: '🌊',
    enhancedColor: 0x00337a,
    requirements: [
      {
        // Key kept from the old Geyser requirement so progress already earned still counts.
        key: 'geyserBoosts',
        label: 'Pressure Rider',
        howTo: 'Ride your own Tide Run (R)',
        target: 50,
      },
      {
        // Key kept from the old Laminar Laceration split so progress already earned still counts.
        key: 'daggerSplits',
        label: 'Laminar Surgeon',
        howTo: 'Hit enemies with a fully-charged Pressure Dagger (F)',
        target: 25,
      },
      {
        key: 'killSprees',
        label: 'Riptide',
        howTo: 'Kill 5 enemies within a 3 second window',
        target: 20,
      },
      {
        key: 'painRainKills',
        label: 'Downpour',
        howTo: 'Land the killing blow on enemies with Pain Rain (Q) drops',
        target: 25,
      },
    ],
    enhancements: [
      {
        id: 'slipstream',
        name: 'Slipstream',
        description: 'Passive: you move 25% faster while standing in any of your own water puddles — base Splash, the E+ tidal pool, and Q+ Squall Splashes all count.',
      },
      {
        // Id kept from Siphon, the ability this replaced, so saved binds carry over.
        id: 'siphon',
        name: 'Bubble Barrage',
        bindable: true,
        hudDescription: '10 clinging bubbles in a tight cone',
        description: 'Blow 10 bubbles in a tight cone in front of you — the alternate ultimate\'s volley, smaller. A bubble that touches a foe sticks to them (up to 4 each), and 50% of any damage a bubble takes passes to whoever wears it. 12 second cooldown.',
      },
    ],
  },
  oil: {
    elementId: 'oil',
    name: 'Oil Mastery',
    enhancedEmoji: '🚂',
    enhancedColor: 0x000000,
    requirements: [
      {
        key: 'puddleIgnites',
        label: 'Arsonist Rig',
        howTo: 'Set your own oil puddles alight — the Arm Laser, drone lasers, burning barrels and rockets into puddles all count',
        target: 100,
      },
      {
        key: 'shieldBlocks',
        label: 'Wood Chipper',
        howTo: 'Shred enemy projectiles with the Shredder (F)',
        target: 200,
      },
      {
        key: 'coalOverloads',
        label: 'Guzzler',
        howTo: 'Slurp up your own oil puddles with the Train Morph (Q)',
        target: 60,
      },
      {
        key: 'trainKills',
        label: 'Right of Way',
        howTo: 'Run enemies down with the train — head or any segment',
        target: 50,
      },
    ],
    enhancements: [
      {
        id: 'drone-fleet',
        name: 'Drone Fleet',
        description: 'Passive: a dial (bottom right — scroll the mouse wheel or click it) picks which drones you build. Base Drones: the normal drones, but their rotors shred enemies they touch. Medi Drones: weaker lasers, but they heal you in small bursts, and puddles they shoot turn green and heal you while you stand in them (green puddles can still be lit). Bruiser Drones: ram to the cursor for heavy damage and a light shove, and can\'t attack again until they are back; Overclock sends one in for a burst of punches before it explodes. Rocket Drones: fire exploding rockets instead of lasers but only carry 2; a rocket into one of your puddles blows the puddle up.',
      },
      {
        id: 'turret',
        name: 'Turret',
        bindable: true,
        hudDescription: 'Build all your drones into a turret and jump in',
        description: 'Builds a turret where you stand out of every drone you have (needs at least 1) and puts you straight in it. It has 50 health, takes the hits meant for you, and lasts 10 seconds or until destroyed. Hold click to fire: each drone built in fires its own round in turn — lasers, Medi lasers that heal you, rockets, or Bruiser fists — so one drone fires slowly and a full six fire fast. Recast to climb out (the turret is dismantled). 20 second cooldown.',
      },
    ],
  },
  life: {
    elementId: 'life',
    name: 'Life Mastery',
    enhancedEmoji: '🌼',
    enhancedColor: 0xddbb22,
    requirements: [
      {
        key: 'fertilized',
        label: 'Master Gardener',
        howTo: 'Fertilize plants with Fertilize (R) — every plant caught in the ring counts',
        target: 150,
      },
      {
        key: 'selfHealed',
        label: 'Vitality',
        howTo: 'Heal yourself for 300 HP — Lotus orbs, Reap and Cycle of Life all count',
        target: 300,
      },
      {
        key: 'plantDamage',
        label: 'Attack Garden',
        howTo: 'Have your plants deal 300 damage — solar links, rotor blades, spore volleys, ice shards, sprout fire and Nightcap bombs all count',
        target: 300,
      },
      {
        key: 'thriveRedirect',
        label: 'Shared Burden',
        howTo: 'Redirect 300 damage into your plants with Thrive! (Q)',
        target: 300,
      },
    ],
    enhancements: [
      {
        id: 'thorn-thrash',
        name: 'Thorn Thrash',
        description: 'Passive: hitting one of your plants with your click petals makes it launch a barrage of 5 thorns (5 damage each) in random directions. Each plant can thrash once every 3 seconds.',
      },
      {
        id: 'reap',
        name: 'Reap',
        bindable: true,
        hudDescription: 'Harvest a plant: take its HP and wear it on your back',
        description: 'Harvest the plant under your cursor (nearest otherwise): you heal for the HP it had left, and the plant is strapped to your back, still attacking as it did in the ground — for 20 seconds, +10s per fertilizer star and +10s if it was freshly fertilized, up to 60. One plant at a time; a new harvest replaces it. 15 second cooldown.',
      },
    ],
  },
  earth: {
    elementId: 'earth',
    name: 'Earth Mastery',
    enhancedEmoji: '🌍',
    enhancedColor: 0x8a8a8a,
    requirements: [
      {
        key: 'bashStuns',
        label: 'Rock Solid',
        howTo: 'Stun enemies with a fully-charged Bash',
        target: 100,
      },
      {
        key: 'shieldBlocked',
        label: 'Bulwark',
        howTo: 'Block 1000 damage with your shields',
        target: 1000,
      },
      {
        key: 'rushHits',
        label: 'Rammer',
        howTo: 'Hit enemies with Bull Rush (F)',
        target: 50,
      },
      {
        key: 'strikeKills',
        label: 'Shrapnel',
        howTo: 'Kill enemies with Shield Strike (E)',
        target: 5,
      },
    ],
    enhancements: [
      {
        id: 'unbreakable',
        name: 'Unbreakable',
        description: 'Passive: you cannot be knocked back, dragged, or otherwise forcibly moved by any ability, and slows and stuns do not take hold of you. You also cannot take more than 30 damage from a single hit — anything above that is reduced back down to 30.',
      },
      {
        id: 'tectonic-shift',
        name: 'Tectonic Shift',
        bindable: true,
        hudDescription: 'Split shield: hold Click to strike',
        description: 'Press to split your shield into two halves, one in each hand, each with half its health. Click becomes a flurry of strikes you can hold down, and E throws both halves in a tight V. Your front is left open between them, and a broken half takes 50% longer to grow back. Press again to rejoin them.',
      },
    ],
  },
  ice: {
    elementId: 'ice',
    name: 'Ice Mastery',
    enhancedEmoji: '❄️',
    enhancedColor: 0x0c2f4d,
    requirements: [
      {
        key: 'frostBlast5StackHits',
        label: 'Absolute Zero',
        howTo: 'Hit enemies with Frost Blast (E) while they have 5 or more frost stacks',
        target: 100,
      },
      {
        key: 'brittleCracked',
        label: 'Hairline',
        howTo: 'Crack enemy health into brittle health with Crackshot (R)',
        target: 400,
      },
      {
        key: 'pitonKicks',
        label: 'Kick Off',
        howTo: 'Kick off an enemy you have a Piton (F) stuck in',
        target: 40,
      },
      {
        key: 'bigHits',
        label: 'Shatterpoint',
        howTo: 'Deal over 50 damage in a single hit',
        target: 5,
      },
    ],
    enhancements: [
      {
        id: 'viral-frost',
        name: 'Viral Frost',
        description: 'Passive: an enemy carrying frost stacks spreads 1 stack to every other enemy within 110px of it. Each enemy can only catch a spread stack once every 2 seconds.',
      },
      {
        id: 'curling-bomb',
        name: 'Curling Bomb',
        bindable: true,
        hudDescription: 'Set a bomb down; shoot it to launch it, it blows 1.5s later. Piton it to ride it',
        description: 'Set an icy bomb down in front of you. It sits inert until one of your own shots strikes it: that lights the wick and launches it the way the shot was travelling, bouncing off the arena walls, and 1.5 seconds later it goes off. Another shot in the meantime steers it. The blast deals 35 damage in a wide ring, lands 2 frost stacks on everyone in it, and leaves them thawing slowly for the rest of the match — every stack they already carry gets 2 more seconds, and every stack they take from now on lasts 10 seconds instead of 8. Under Crackshot it turns black ice. Harder-hitting shots throw it faster. A Piton fired into it sticks, and you can climb onto it: ride it, and every shot you fire from on top launches you along with it. An unlit bomb melts after 20 seconds. 20 second cooldown.',
      },
    ],
  },
  crystal: {
    elementId: 'crystal',
    name: 'Crystal Mastery',
    enhancedEmoji: '🔮',
    enhancedColor: 0x8833cc,
    requirements: [
      {
        key: 'doubleBounceHits',
        label: 'Ricochet Marksman',
        howTo: 'Hit enemies with a Diamond Shard that has already bounced off walls or crystals (any mix) at least twice',
        target: 50,
      },
      {
        key: 'portalTraversals',
        label: 'Frequent Flyer',
        howTo: 'Step through your own Crystal Portal (F) to teleport',
        target: 100,
      },
      {
        key: 'shardOverload',
        label: 'Overload',
        howTo: 'Have 25 of your own Diamond Shards active on screen at once',
        target: 10,
      },
      {
        key: 'movingMirrorBounces',
        label: 'Kinetic Deflection',
        howTo: 'Bounce a Diamond Shard off a moving crystal (E+ Moving Crystals)',
        target: 250,
      },
    ],
    enhancements: [
      {
        id: 'resonance',
        name: 'Resonance',
        description: 'Passive: getting hit by one of your own Diamond Shards grants you a 3x speed boost for 0.2 seconds. The shard passes through you and keeps flying.',
      },
      {
        id: 'crystal-shredder',
        name: 'Crystal Shredder',
        bindable: true,
        hudDescription: 'Spinning chakram with 12 shards that shred anything it touches',
        description: 'Launch a spinning chakram at your cursor with 12 shards poking out of it. Each shard that touches an enemy disappears and deals 2 damage. The chakram stops once it reaches your cursor. Atune (R) makes the chakram larger, with more and stronger purple shards (once), and sends it — parked or still flying — at your current cursor. With Trick of the Light active, each clone also throws a mini chakram carrying 4 shards. 14 second cooldown.',
      },
    ],
  },
  electricity: {
    elementId: 'electricity',
    name: 'Electricity Mastery',
    enhancedEmoji: '🌩️',
    enhancedColor: 0x2244cc,
    requirements: [
      {
        key: 'shocksApplied',
        label: 'Live Wire',
        howTo: 'Shock enemies',
        target: 600,
      },
      {
        key: 'conduitReleases',
        label: 'Grounded',
        howTo: 'Have a conduit (right click) release a charge into something',
        target: 100,
      },
      {
        key: 'flashHits',
        label: 'Bolt From the Blue',
        howTo: 'Land Flash Step (F) on an enemy',
        target: 50,
      },
      {
        key: 'dragonHits',
        label: 'Dragon of Rome',
        howTo: 'Ram enemies with the Lightning Dragon (Q)',
        target: 100,
      },
    ],
    enhancements: [
      {
        id: 'conductive-armor',
        name: 'Conductive Armor',
        description: 'Passive: your armor turns to gold and conducts. Shocks can jump into you, do you no harm, and leave again a second later like they would from an enemy or a conduit.',
      },
      {
        id: 'theseus-binds',
        name: 'Theseus\' Binds',
        bindable: true,
        hudDescription: 'Golden cord that binds enemies and shocks them for 3s',
        description: 'Throw a golden cord (2 battery). Every enemy it catches is shocked through it for 3 seconds: slowed, jolted to brief stops, and any other shock they take leaves an orange burn for 3s that bites more often with every stack. A conduit it touches throws out a lightning field for 4s, a Lightning Ball turns back toward you, and the dragon pulls you up onto it.',
      },
    ],
  },
  soul: {
    elementId: 'soul',
    name: 'Soul Mastery',
    enhancedEmoji: '💀',
    enhancedColor: 0x7744aa,
    requirements: [
      {
        key: 'amalgamsSummoned',
        label: 'Necromancer',
        howTo: 'Raise amalgams with Arise (E)',
        target: 200,
      },
      {
        key: 'amalgamHealed',
        label: 'Shepherd',
        howTo: 'Heal your amalgams by recalling them with Death Whistle (F)',
        target: 200,
      },
      {
        key: 'amalgamDamage',
        label: 'Swarm Lord',
        howTo: 'Deal damage with your amalgams',
        target: 1000,
      },
      {
        key: 'amalgamsTurned',
        label: 'Grim Harvest',
        howTo: 'Execute summons with The Reaping (Q)',
        target: 50,
      },
    ],
    enhancements: [
      {
        id: 'corpse-prince',
        name: 'Corpse Prince',
        description: 'Passive: you start every match with a special corpse at the front of your queue — the Corpse Prince, an amalgam that still looks human, crowned and carrying a sword. 50 HP, a 6-damage sword and a 10-damage lunge. He never falls off a full queue, and when he dies he returns to your queue 12 seconds later — a permanent defender, on a cooldown.',
      },
      {
        id: 'grave-mistake',
        name: 'Grave Mistake',
        bindable: true,
        hudDescription: 'Awaken a hostile Alpha; slay it to claim Soul Drain',
        description: 'Destroy your nearest grave to awaken the Alpha Amalgam — a 340 HP mini-boss that turns on you. It bites for 20, blasts cones of green bullets that anti-heal you for 5s, crouches and leaps onto you (watch the cracked ring where it will land), and at 66% and 33% health howls the dead up out of the ground to help it. Under 33% it enrages: faster, wider cones, more leaps. Kill it for 10 souls. It breaks into five small husks that still hunt you, and each one leaves a corpse for your queue. The ability then becomes Soul Drain: a beam that holds onto whatever is nearest your cursor for 5 seconds, draining 4 damage every half second and healing every Amalgam near the target. Drain one of your own summons and the health comes to you instead. Souls make it stronger. 12 second cooldown.',
      },
    ],
  },
  sand: {
    elementId: 'sand',
    name: 'Time Mastery',
    enhancedEmoji: '⏱️',
    enhancedColor: 0x6688cc,
    requirements: [
      {
        key: 'eraDamage',
        label: 'Through the Ages',
        howTo: 'Deal damage as Time, in any era',
        target: 5000,
      },
      {
        key: 'bubbleFlips',
        label: 'Turn of the Tide',
        howTo: 'Flip time bubbles blue ⇄ yellow with an Anomaly arc (F)',
        target: 60,
      },
      {
        key: 'toxinTicks',
        label: 'Slow Poison',
        howTo: 'Land ticks of Time Toxin',
        target: 300,
      },
      {
        key: 'stopBlasts',
        label: 'Full Stop',
        howTo: 'Catch enemies in the bubbles that explode when Full Stop (Q) ends',
        target: 25,
      },
    ],
    enhancements: [
      {
        id: 'reputation-repair',
        name: 'Reputation Repair',
        description: 'Passive: a bad exchange does not get to stand. Take more than 75 damage inside two seconds and you are moved backwards in time three seconds automatically — your health and your position both revert to what they were, and a blue time bubble is left where you were hauled back from. 20 second recovery, and it cannot be aimed or held: it fires on the ledger.',
      },
      {
        id: 'time-bomb',
        name: 'Time Bomb',
        bindable: true,
        hudDescription: 'Sticky bomb that ages into a bigger blast; time the ring for 1.5x',
        description: 'Lob a time bomb at the enemy. If it lands it straps itself to them and starts ageing — a 10 damage blast the moment it sticks, reddening all the way up to 50 damage after 30 seconds. Re-cast to arm it: a white ring closes in on the bomb over 1.4 seconds and it goes off on its own when the ring lands. Re-cast a third time just as the ring reaches the bomb and it detonates on the beat for 1.5x damage — go early and it just goes off for normal damage. 14 second cooldown, running from the throw, so a bomb left to ripen costs you nothing.',
      },
    ],
  },
  fate: {
    elementId: 'fate',
    name: 'Fate Mastery',
    enhancedEmoji: '🔮',
    enhancedColor: 0x6b2fa8,
    requirements: [
      {
        key: 'cardsDrawn',
        label: 'Fortune Teller',
        howTo: 'Draw cards — every card that enters your hand counts, including the ones Side Shuffle (E) draws when its decoys are shot',
        target: 250,
      },
      {
        key: 'coinBounces',
        label: 'Ricochet',
        howTo: 'Bounce your own shots off a Coin card',
        target: 50,
      },
      {
        key: 'allInHits',
        label: 'High Roller',
        howTo: 'Land All In (Q) on an enemy instead of throwing the wagered cards away',
        target: 5,
      },
      {
        key: 'bigCardHits',
        label: 'Big Hand',
        howTo: 'Deal 50 damage with a single card',
        target: 3,
      },
    ],
    enhancements: [
      {
        id: 'force-the-hand',
        name: 'Force the Hand of Fate',
        description: 'Passive: a golden luck bar. Drawing plain cards, rolling 1 to 3, missing All In (more if you held it) and red clovers all fill it, and the fuller it is the more often an attack crits for 2x, which spends some. Now and then a card is dealt with a modifier: Twin throws twice, Lasting has 2 more throws, Honed hits 50% harder, Drawing deals you a card, Crimson sends out red cutting cards, Blessed heals you. Hold the button under the bar, or right-click, to pour luck into your next throw, die, clover or All In. Pour most of a bar for a sure modified card, a 5 or 6, or a clover that is never red. Pour a whole bar for three modifiers, two 6 dice, or a jackpot.',
      },
      {
        id: 'fateweaver',
        name: 'Fateweaver',
        bindable: true,
        hudDescription: 'Put up the hood: tarot cards, a deck you build, and karma',
        description: 'Become a hooded scribe with a deck of tarot cards. You start with 3 random cards and each has one use; a used card goes back round. Right-click draws one now, for karma. E dashes back and offers three cards for your deck, R rolls a permanent modifier onto the card you hold, F swirls dark orbs and redraws your hand, and Q burns cards out of your deck to drain karma. Karma makes hits on you crit, bends enemy shots toward you and, when high, calls down red lightning; taking damage pays it off. Tap this key for the ability it replaced, hold it to take the hood off. 20 second cooldown after leaving.',
      },
    ],
  },
  // Magnet's mastery (Metal Detector / Mag-Lev) was retired with the 2026-10-15 scrap rework; a new one is owed.
  growth: {
    elementId: 'growth',
    name: 'Growth Mastery',
    enhancedEmoji: '🦠',
    enhancedColor: 0x66aa33,
    requirements: [
      {
        key: 'sporeBlocks',
        label: 'Living Wall',
        howTo: 'Block enemy projectiles with your Spore Spray (F) walls',
        target: 50,
      },
      {
        key: 'upgrades',
        label: 'Ever-Evolving',
        howTo: 'Buy Evolve-tree tiers — every purchase counts, across all your matches',
        target: 200,
      },
      {
        key: 'finalUpgrades',
        label: 'Apex Organism',
        howTo: 'Unlock each of the three Ultimate evolutions at least once (one per match)',
        target: 3,
        isBest: true,
      },
      {
        key: 'auxClones',
        label: 'Hive Mind',
        howTo: 'Summon auxiliary clones with Auxiliary Growth (Q)',
        target: 5,
      },
    ],
    enhancements: [
      {
        id: 'secret-upgrades',
        name: 'Secret Upgrades',
        description: 'Passive: every time you load in, two random Secret Upgrades are unlocked in your Evolve menu. They cost 8 DNA, have a single tier, and cannot be sold. The pool: Brood (slow, heavy-hitting red bacteria that home from farther with Chemotaxis), Ruler (keep 2 clones, SPACE cycles), Viral Consumption (healthy viruses grant +20% speed and damage for 3s), Mitosis (20% chance DNA pays out double), Crawling Spores (spores crawl at the enemy and jostle past each other), Pandemic (floor viruses also infect for 3s), R Specialized (-25% size, +25% speed), K Specialized (+30% size, +50 max HP and HP), and Apex (Tier 3 upgrades cost 1 less DNA, Ultimates 2 less).',
      },
      {
        id: 'plague-pal',
        name: 'Plague Pal',
        bindable: true,
        hudDescription: 'Your pet virus dashes ahead and lashes nearby enemies with its tentacles',
        description: 'A blobby virus pet follows you around. Casting sends it dashing out in front of you, where it throws out all its tentacles for 18 damage to every enemy nearby. 7 second cooldown. Equipping it adds a Plague Pal tree to the Evolve screen — Offensive, Defensive and Efficiency — that upgrades the pet on its own: harder lashes, rage from your viruses, exploding spores, a projectile-blocking shell that eats what it stops, healing, dodge, auto-aim, two charges, and the ultimates Zoochosis (it shoots bacteria by itself), Symbiosis (you merge with it) and Mitosis (two Pals).',
      },
    ],
  },
  slime: {
    elementId: 'slime',
    name: 'Venom Mastery',
    enhancedEmoji: '☣️',
    enhancedColor: 0x1b3d10,
    requirements: [
      {
        key: 'acidCoverageTotal',
        label: 'Acid Flood',
        howTo: 'Cover the arena in acid — every cell you lay adds up across all your matches (500% total)',
        target: 5,
      },
      {
        key: 'acidCoverageBestPct',
        label: 'Total Saturation',
        howTo: 'Cover 80% of the screen in acid at once in a single match',
        target: 80,
        isBest: true,
      },
      {
        key: 'melts',
        label: 'Meltdown',
        howTo: 'Finish enemies off with venom — the floor, the poisons, bombs, the bite, rain and footprints all count',
        target: 20,
      },
      {
        key: 'burrowAttacks',
        label: 'Ambush Predator',
        howTo: 'Bite enemies by coming up out of Burrow next to them',
        target: 50,
      },
    ],
    enhancements: [
      {
        id: 'acid-walker',
        name: 'Acid Walker',
        description: 'Passive: after stepping through acid, you leave burning acid footprints for 5 seconds as you walk onto clean ground. Each print lasts ~3s and eats anyone standing on it like an acid puddle. Footprints laid within 3s of surfacing from Burrow are larger, darker, and hurt more.',
      },
      {
        // Test Subject replaced Shed Skin; the id stays so saved bindings still work.
        id: 'shed-skin',
        name: 'Test Subject',
        bindable: true,
        hudDescription: 'Grow a sickly copy of the enemy: poison it and the real one catches it',
        description: 'No cooldown. Instead, one Test Subject is earned at each acidification milestone: 20%, 40%, 60% and 80% of the arena. A sickly copy of the enemy grows out of your acid nearest the cursor and stands there for 10 seconds. Any poison you put in it, by shot, cluster or bomb, also goes into the real enemy at half length.',
      },
    ],
  },
  magic: {
    elementId: 'magic',
    name: 'Math Mastery',
    enhancedEmoji: '🎓',
    enhancedColor: 0x5a48b0,
    requirements: [
      {
        key: 'sumsSolved',
        label: 'Human Calculator',
        howTo: 'Answer sums correctly on your slate',
        target: 300,
      },
      {
        key: 'fullVolleys',
        label: 'Full Marks',
        howTo: 'Hit one enemy with 5 pillars from a single click',
        target: 25,
      },
      {
        key: 'rateDamage',
        label: 'Area Under the Curve',
        howTo: 'Deal damage with Rate of Pain (R)',
        target: 3000,
      },
      {
        key: 'examsFlunked',
        label: 'Failing Grade',
        howTo: 'Have an enemy fail all five problems of one 42 (Q)',
        target: 3,
      },
    ],
    enhancements: [
      {
        id: 'expected-value',
        name: 'Expected Value',
        description: 'Passive: every 5th hit you land is a critical hit for double damage. A whole Rate of Pain counts as one hit, and so does a whole Derivitize, so when one of them is the 5th, all of its damage crits. A tally beside your slate counts the hits, and the slate turns gold when the next one crits.',
      },
      {
        id: 'math-by-parts',
        name: 'Integration by Parts',
        bindable: true,
        hudDescription: 'Integrate just a slice of the graph at your cursor',
        description: 'Cut a narrow slice out of your graph at the cursor and integrate it alone for 7 seconds. Rate of Pain burns at the higher step inside it, and half again on top. The two lines at its edges slow enemies who touch or cross them to 35% speed. Derivitize blows the slice up with the rest of the graph. Puts Integrate on cooldown. 11 second cooldown.',
      },
    ],
  },
  // Fear
  silence: {
    elementId: 'silence',
    name: 'Fear Mastery',
    enhancedEmoji: '🐙',
    enhancedColor: 0x2a1040,
    requirements: [
      { key: 'scareHits', label: 'Behind You', howTo: 'Hit enemies with Jumpscare (Click)', target: 120 },
      { key: 'uncloakScares', label: 'Out of the Dark', howTo: 'Frighten enemies by coming out of Creep beside them (E)', target: 50 },
      { key: 'panicked', label: 'Hyperventilate', howTo: 'Give enemies a Panic Attack (F)', target: 60 },
      { key: 'nightBites', label: 'Graveyard Shift', howTo: 'Have something get in during Haunt (Q)', target: 60 },
    ],
    enhancements: [
      {
        id: 'only-thing-to-fear',
        name: 'The Only Thing to Fear...',
        description: 'Passive: the farther you are from the nearest enemy, the less of you is a person. Arms, swellings and eyes grow out of you, you take up to 35% less damage and you deal up to 35% more. Nothing at 130 away, all of it at 520.',
      },
      {
        id: 'banshee-wail',
        name: 'Banshee Wail',
        bindable: true,
        hudDescription: 'Stand still 3s, then wail: big fear, and their soul is torn out',
        description: 'Stand still for 3 seconds, then wail in a wide cone: 30 damage, 50 fear, and their soul is torn out of their body for 7 seconds. The soul can be hit as well, for half damage, and a shot that hits body and soul together deals 50% more. When the time is up the body snaps back to its soul. 16 second cooldown.',
      },
    ],
  },
  metal: {
    elementId: 'metal',
    name: 'Metal Mastery',
    enhancedEmoji: '🗡️',
    enhancedColor: 0x8b0000,
    requirements: [
      {
        key: 'flailHits',
        label: 'Ring Thrower',
        howTo: 'Hit enemies with the Chakram (R)',
        target: 150,
      },
      {
        key: 'transfusionHealed',
        label: 'Blood Doctor',
        howTo: 'Heal health with Blood Siphon (E)',
        target: 500,
      },
      {
        key: 'parries',
        label: 'Duelist',
        howTo: 'Slice Bounce your chakram (R+)',
        target: 25,
      },
      {
        key: 'bloodBladeKills',
        label: 'Forbidden Reaper',
        howTo: 'Land the killing blow while wearing Bloodsteel (Q)',
        target: 5,
      },
    ],
    enhancements: [
      {
        id: 'bloodsteel-flail',
        name: 'Bloodsteel Flail',
        description: 'Passive: a flail hangs off you on a loose chain. Hit it with your sword to send it flying: the faster it goes, the harder it hits. It also bats your chakrams at enemies with more power. While you wear Bloodsteel it turns bloodsteel: it hits harder, drinks the puddles it touches into blood health, and any chakram it bats bounces off nearby blood puddles to hit again.',
      },
      {
        id: 'blood-letter',
        name: 'Blood Letter',
        bindable: true,
        hudDescription: 'Stab with a spear and hold it in them to bleed puddles',
        description: 'Poke a metal spear forward for 18 damage and a medium blood puddle. If it hits, it stays out for 3 seconds: keep it on them to deal constant damage and spill small puddles. They bleed for 15 seconds after, dropping a small puddle every few seconds. It can also push your flail. 10 second cooldown.',
      },
    ],
  },
  rubber: {
    elementId: 'rubber',
    name: 'Rubber Mastery',
    enhancedEmoji: '🛞',
    enhancedColor: 0x992233,
    requirements: [
      {
        key: 'bazookaHits',
        label: 'Haymaker',
        howTo: 'Punch entities with the Rubber Bazooka fist (needs the Click+ upgrade)',
        target: 100,
      },
      {
        key: 'reflects',
        label: 'Backboard',
        howTo: 'Reflect enemy projectiles with Bounce Form (R)',
        target: 250,
      },
      {
        key: 'bounceCombos',
        label: 'Trick Shot',
        howTo: 'Bounce a reeled-in anchor off yourself with a Bounce Combo (needs the R+ upgrade)',
        target: 10,
      },
      {
        key: 'rubberageKills',
        label: 'Ball Pit',
        howTo: 'Land the killing blow on entities with Rubberage (Q) balls',
        target: 3,
      },
    ],
    enhancements: [
      {
        id: 'vulcanization',
        name: 'Vulcanization',
        description: 'Passive: every 5 damage you take cures 1% more Vulcanization, up to 100%. Vulcanized rubber charges its punch faster, slings faster and off more walls, holds Bounce Form longer, whips its anchor around harder, spins Rubberage up quicker, and shortens every cooldown. The curve is slow at first and brutal at the top — barely there at 20%, dangerous by 60%. At 75% you run hot: your sling becomes a fireball that hits 50% harder, reflected bullets deal 1.5x and set fires, Rubberage balls hit for 2 more, charged punches ignite, and your anchor pulses a 15-damage fire blast every 3 seconds. Everything it burns catches fire.',
      },
      {
        id: 'atom-nhilego',
        name: 'Atom-Nhilego',
        bindable: true,
        hudDescription: 'Blast zones you must stand inside to keep the chain alive',
        description: 'A pulsing collapse zone opens somewhere in the arena and detonates 3 seconds later for 25 damage to every enemy inside it. If YOU are standing in it when it goes off, the chain continues: the next zone opens 10% larger, and so on for as long as you keep chasing them down. The first zone you fail to reach ends the run and you are healed 10 HP for every zone you did make. 20 second cooldown.',
      },
    ],
  },
  technology: {
    elementId: 'technology',
    name: 'Technology Mastery',
    enhancedEmoji: '🌐',
    enhancedColor: 0x2288cc,
    requirements: [
      {
        key: 'cruncherStreak',
        label: 'Flawless Streak',
        howTo: 'Hit 25 Addicting Cruncher (Click) shots in a row without a single miss — one qualifying streak completes this permanently',
        target: 25,
        isBest: true,
      },
      {
        key: 'cordHits',
        label: 'Bandwidth Hog',
        howTo: 'Land your Zip Bomb (R) file on entities',
        target: 50,
      },
      {
        key: 'adminBans',
        label: 'Banhammer',
        howTo: 'Kill an enemy with the Admin Console (Q) ban command — it only runs on a target below 15% HP',
        target: 1,
      },
      {
        key: 'webCoins',
        label: 'Coin Farmer',
        howTo: 'Collect pain coins in the Surf the web! (F+) PainClicker',
        target: 500,
      },
    ],
    enhancements: [
      {
        id: 'glitch-abuse',
        name: 'Glitch Abuse',
        description: 'Passive: keep walking into any edge of the arena — a side wall, the ceiling or the floor — for about half a second and the collision gives up — you flicker in and out of the wall like a real clip, then get launched across the arena in the direction of your cursor. Anyone you pass through on the way takes 15 damage. Aim into the wall and you are thrown straight out of it instead. 8 second cooldown between launches.',
      },
    ],
  },
  gunpowder: {
    elementId: 'gunpowder',
    name: 'Gunpowder Mastery',
    enhancedEmoji: '🔫',
    enhancedColor: 0x8a8a8a,
    requirements: [
      {
        key: 'musketHits',
        label: 'Dead Eye',
        howTo: 'Land Fire! (Click) musket balls on entities',
        target: 50,
      },
      {
        key: 'powderBursts',
        label: 'Powder Keg',
        howTo: 'Make powdered enemies explode (coat them with Powder Slam (E), then hit them)',
        target: 40,
      },
      {
        key: 'mortarHits',
        label: 'Grand Battery',
        howTo: 'Hit entities with Mortar Battery (R) shells',
        target: 60,
      },
      {
        key: 'selfDestructWins',
        label: 'Blaze of Glory',
        howTo: 'Win a fight by taking the enemy down with your Self-Destruct blast',
        target: 3,
      },
    ],
    enhancements: [
      {
        id: 'fireworks',
        name: 'Fireworks',
        description: 'Passive: scraping the edge of the arena plants a firework on the wall behind you. One second later it screams straight across the arena — an enemy it runs into takes 10 damage, and it bursts for another 10 damage in a wide area (the one it hit is spared the burst). If nothing gets in its way it goes off against the far wall instead. You can plant one every half second, and never two on the same patch of wall.',
      },
      {
        id: 'blast-infuse',
        name: 'Blast Infuse',
        bindable: true,
        hudDescription: 'Dash and turn the first object you touch into a bomb',
        description: 'Dash forward with glowing hands and charge the first object you touch: a summon, a building, a shot, something orbiting, a puddle, even a shield somebody is holding. It glows orange, turns red, and after 2.2 seconds explodes for 42 damage in a huge radius, destroying itself. It does not work on the enemy directly. If you touch nothing, you charge the floor in front of you instead. 11 second cooldown.',
      },
    ],
  },
  light: {
    elementId: 'light',
    name: 'Light Mastery',
    enhancedEmoji: '☀️',
    enhancedColor: 0xff8800,
    requirements: [
      {
        key: 'trickHits',
        label: 'Showboat',
        howTo: 'Land a Light Trick (F), off a ramp or beside a foe',
        target: 100,
      },
      {
        key: 'drillHits',
        label: 'Hard Landing',
        howTo: 'Hit foes with the light blast as you land off a Prism Ramp (R)',
        target: 50,
      },
      {
        key: 'rampRides',
        label: 'Stunt Course',
        howTo: 'Drive over your own Prism Ramps (R)',
        target: 150,
      },
      {
        key: 'speedOLightKills',
        label: 'Hit and Run',
        howTo: 'Land the killing blow by striking a foe during Supernova (Q)',
        target: 5,
      },
    ],
    enhancements: [
      {
        id: 'unstoppable',
        name: 'Unstoppable',
        description: 'Passive: your lance bites into the corner — hard turns bleed off far less acceleration, so you keep your speed through the whole course. You also cannot be stunned, frozen, rooted or slowed by anything: every slowing effect applied to you is ignored outright.',
      },
      {
        id: 'killer-kebab',
        name: 'Killer Kebab',
        bindable: true,
        hudDescription: 'Enhance your lance — stabbed enemies ride it until you hit a wall',
        description: 'Enhance your lance for 5 seconds. Anything you stab during that window is skewered onto it instead of taking the hit: they are dragged along wherever you drive, disarmed the whole time, and you can carry up to 3 at once. Every rider drags on you, steadily draining your speed, though phased ones weigh far less. Ram a wall to rip them off for heavy damage — the more speed you still have, the worse it is for them. The slam uses up all of your speed, but you take no wall damage while anything is on the lance. Riders that survive slide free on their own after 12 seconds. 20 second cooldown.',
      },
    ],
  },
  echo: {
    elementId: 'echo',
    name: 'Echo Mastery',
    enhancedEmoji: '🌸',
    enhancedColor: 0x7f6fd0,
    requirements: [
      {
        key: 'echolocationHits',
        label: 'Sonar Sniper',
        howTo: 'Hit entities with your bouncing Echolocation (Click)',
        target: 100,
      },
      {
        key: 'correctGuesses',
        label: 'Sixth Sense',
        howTo: 'Land a Guess (E) on an entity instead of missing it',
        target: 50,
      },
      {
        key: 'hypersenseDodges',
        label: 'Untouchable',
        howTo: 'Let Hypersense dodge a bullet for you',
        target: 25,
      },
      {
        key: 'lanternHealed',
        label: 'Warm Glow',
        howTo: 'Keep your Lantern (R) lit, in seconds',
        target: 100,
      },
    ],
    enhancements: [
      {
        id: 'vibration-detection',
        name: 'Vibration Detection',
        description: 'Passive: you feel the floor. Whenever an enemy moves or casts an ability, a short ring segment flares around you pointing at the quadrant the disturbance came from — a cast flares brighter and wider than a footstep. It never tells you the distance, only roughly which way to look.',
      },
      {
        id: 'echo-bloom',
        name: 'Echo Bloom',
        bindable: true,
        hudDescription: 'Tap to plant a bloom, hold to see through its eye',
        description: 'Tap to launch an echo seed. It plants a bloom on the first wall or enemy it touches, and you may keep 3 at once — they never wilt, but planting a fourth replaces the oldest. Aim the cast directly at an enemy instead and a red terror bloom sprouts straight out of them for 15 seconds, cutting their damage by 25%. Hold the key to see through a bloom: it shines a thin beam at your cursor, on a battery that lasts 7 seconds and refills while you are not looking through it. Click to spit a bullet at your cursor (5 damage, 10 from a terror bloom, and shooting yourself gives +25 shield HP), right-click to hop to the next bloom, and Space to teleport to it — the bloom is spent, but you glow with bioluminescence for 8 seconds and your own light is 25% wider. Looking through a terror bloom instead paints every trail the enemy has walked. Entering the view grants 100 shield HP; lose it and you are thrown out instantly, and leaving strips whatever is left. Casting Total Eclipse makes your blooms flourish for 8 seconds: bigger, recharged, and shooting at enemies on their own. 12 second cooldown.',
      },
    ],
  },
  subterfuge: {
    elementId: 'subterfuge',
    name: 'Subterfuge Mastery',
    enhancedEmoji: '🚬',
    enhancedColor: 0x6b0f1a,
    requirements: [
      {
        key: 'bulletsFired',
        label: 'Trigger Discipline',
        howTo: 'Fire bullets out of your Spray (E) — every round out of the barrel counts',
        target: 500,
      },
      {
        key: 'recruitBestLevel',
        label: 'Made Man',
        howTo: 'Bribe one recruit all the way to level 3 (needs the F+ Hardened Criminals upgrade)',
        target: 3,
        isBest: true,
      },
      {
        key: 'moneySpent',
        label: 'Cash Flow',
        howTo: 'Spend money — reloads, recruits, bribes and heists all count',
        target: 50,
      },
      {
        key: 'heistCash',
        label: 'Bank Job',
        howTo: 'Pick up cash thrown out of safes you broke open with Heist (Q)',
        target: 40,
      },
    ],
    enhancements: [
      {
        id: 'big-pockets',
        name: 'Big Pockets',
        description: 'Passive: you can hold 4 money at a time instead of 3, so a full wallet can steal a tank.',
      },
      {
        id: 'hijack',
        name: 'Hijack',
        bindable: true,
        hudDescription: 'Tap to steal a car, hold to pay for a better ride — Space gets in and out',
        description: 'Steal a ride and leave it beside you. A tap costs 1 money and gets a car; hold the key and every step up costs one more: a motorcycle for 2, a sports car for 3, a tank for 4. Press Space next to it to get in and Space again to get out. W and S are the throttle, A and D steer, and it slides like a car. Ramming an enemy hurts them more the faster you are going. While you drive, hits land on the ride instead of you, and when it runs out of health it explodes without harming you; parked, it stops enemy shots while yours pass through. You can Spray (E) from the driver\'s seat and nothing else. Hire a recruit right beside a ride with a free seat and he climbs in and shoots as you drive. Car: 75 HP, one seat. Motorcycle: 50 HP, very fast, no seat, and a 35% chance for any hit to miss. Sports car: 150 HP, fast, sharp steering, two seats. Tank: 250 HP, two seats, very slow — but click to fire its gun for 35 damage in a wide blast, every 2.5 seconds. 15 second cooldown.',
      },
    ],
  },
  plasma: {
    elementId: 'plasma',
    name: 'Plasma Mastery',
    enhancedEmoji: '⚛️',
    enhancedColor: 0xff2f8f,
    requirements: [
      {
        key: 'arenaCrumbles',
        label: 'Wrong Place',
        howTo: 'Hit an enemy with the dash of your Unstable Charge (R)',
        target: 10,
      },
      {
        key: 'voltRelays',
        label: 'Relay Race',
        howTo: 'Strike enemies with lightning from a phaser that has been through a Plasma Current (E)',
        target: 100,
      },
      {
        key: 'pureChaosKills',
        label: 'Eye of the Storm',
        howTo: 'Kill enemies while Pure CHAOS! (Q) is still wrapped around you',
        target: 5,
      },
      {
        key: 'chaosBladeKills',
        label: 'Cut to Ribbons',
        howTo: 'Land the killing blow with a Chaos Blade (F)',
        target: 3,
      },
    ],
    enhancements: [
      {
        id: 'chaos-storm',
        name: 'Chaos Storm',
        description: 'Passive: the arena itself is unstable. From the first second of the match the walls creep inward, and after 120 seconds all that is left is a small square in the middle. The live edge crackles with plasma — step onto or past it and a bolt comes down on you for 5 damage, once a second, until you get back inside. It does not care whose mastery it is: you and the enemy are both being herded.',
      },
      {
        id: 'plasmorb',
        name: 'Plasmorb',
        bindable: true,
        hudDescription: 'Your phasers launch orbs that circle whoever they hit',
        description: 'Your phasers open up and launch plasma orbs at the cursor. An orb that hits someone circles them for 8 seconds and burns them the whole time. It burns anyone else it brushes past too, and it can catch you. Bump the orb with a phaser and it circles much faster and burns much faster for 3 seconds. A phaser fed by a Plasma Current fires an instant laser that puts the orb on the first body in line. 14 second cooldown.',
      },
    ],
  },
  hunt: {
    elementId: 'hunt',
    name: 'Hunt Mastery',
    enhancedEmoji: '👹',
    enhancedColor: 0x7a4a1e,
    requirements: [
      {
        key: 'normalKills',
        label: 'Tracker',
        howTo: 'Kill entities while in normal (human) form',
        target: 100,
      },
      {
        key: 'beastKills',
        label: 'Apex Predator',
        howTo: 'Kill entities while transformed into the beast (Q)',
        target: 50,
      },
      {
        key: 'hybridKills',
        label: 'Best of Both',
        howTo: 'Kill entities while in Hybrid form (needs the Q+ upgrade — press Q as a human)',
        target: 50,
      },
      {
        key: 'grenadeHits',
        label: 'Frag Out',
        howTo: 'Catch entities in your grenade explosions',
        target: 50,
      },
    ],
    enhancements: [
      {
        id: 'weak-points',
        name: 'Weak Points',
        description: 'Passive: you read the seams in anything you are hunting. A red weak-point wedge sweeps slowly around every enemy, and anything of yours that comes in through it deals double damage — a crossbow bolt, a shotgun cone, a claw, a pounce. It is about the angle you attack from, not the weapon.',
      },
      {
        id: 'beastling',
        name: 'Beastling',
        bindable: true,
        hudDescription: 'Send it forward to maul them, or to bring your grenade back red',
        description: 'A beastling is always at your side. C sends it forward: the first enemy it catches is torn up, for more if one of your bolts is in them. Send it at a grenade you lobbed and it brings it back to you with a fresh fuse, red: twice the damage and a much wider blast. In beast form it rides on you, giving a shield as you change and adding its claws to every Slash. Hold C there and it dashes ahead to latch on and scratch; let go and you leap to it. Use Blood Scent and it turns red and shaggy, and hits harder in every form for the rest of the fight. In hybrid form it fights the way it does beside the hunter.',
      },
    ],
  },
  illusion: {
    elementId: 'illusion',
    name: 'Illusion Mastery',
    enhancedEmoji: '🃏',
    enhancedColor: 0x5a189a,
    requirements: [
      {
        key: 'veilDeflects',
        label: 'Bent Light',
        howTo: 'Deflect enemy projectiles with your Illusion Veil (E) — a pane kicks each enemy shot that crosses it 10° off',
        target: 100,
      },
      {
        key: 'danceBladeHits',
        label: 'Party Tricks',
        howTo: 'Catch entities in Bomb Dance blasts — the volley a Dance teleport throws (needs the Q+ upgrade)',
        target: 25,
      },
      {
        key: 'teleports',
        label: 'Never There',
        howTo: 'Teleport — Relocate (R), a Dance hop, and, once mastered, a Reality Shift all count',
        target: 150,
      },
      {
        key: 'crackShotHits',
        label: 'Off The Wall',
        howTo: 'Land Crack Shot (Click) hits — the bullet in a body and the splinter its wall crack throws both count',
        target: 300,
      },
    ],
    enhancements: [
      {
        id: 'reality-shift',
        name: 'Reality Shift',
        description: 'Passive: take 50 damage inside 2.5 seconds and you are not there any more — you teleport to a random corner on your own, no key and no cooldown bar (the tally starts over, and it cannot fire again for 1.5s). A shift is a teleport like any other: during Illusion Dance with Bomb Dance owned it throws a volley of bombs, doubled while Duplication is running.',
      },
      {
        id: 'masquerade',
        name: 'Masquerade',
        bindable: true,
        hudDescription: 'Wear a masquerade mask: +50% damage, invisible to them, until somebody clicks it off',
        description: 'Put on a masquerade mask. While it is on you deal 50% more damage, and the mask stays on until it is taken off you — there is no duration.\n\nThe opponent never sees it. It is not drawn on their screen, and the damage numbers over them do not go up either: a 20 still reads as a 20 while it takes 30. The only way to find out is to reach for your face — clicking directly on you takes the mask off. Guess wrong and reaching into an empty face costs them 15.\n\n14 second cooldown, counted from the moment you put it on.',
      },
    ],
  },
  // Sand answers to `dune` in code — `sand` is Time's element id.
  dune: {
    elementId: 'dune',
    name: 'Sand Mastery',
    enhancedEmoji: '🪽',
    enhancedColor: 0xdfe8f6,
    requirements: [
      { key: 'duneGold', label: 'Treasure Hunter', howTo: 'Pick up gold from the platforms of an Adventure (E)', target: 300 },
      { key: 'duneSold', label: 'Friend of the Djinn', howTo: 'Sell gold to the djinn with Sellout (R)', target: 250 },
      { key: 'duneWares', label: 'Good Customer', howTo: 'Buy items with Smuggle (F)', target: 50 },
      { key: 'duneAirShots', label: 'Full Power', howTo: 'Hit enemies with Sand Striker (Click) while you are in the air', target: 75 },
    ],
    enhancements: [
      {
        id: 'soul-scarf',
        name: 'Soul Scarf',
        description: 'Passive: a better scarf, white and made of soul sand, with two tails. You can dash twice in the air before you have to touch down.',
      },
      {
        id: 'dune-gauntlet',
        name: 'Gauntlet',
        bindable: true,
        hudDescription: 'Raise a hard temple course round the arena: finish it for 100 gold and phoenix wings',
        description: 'Raise a sprawling course of dark temple sandstone that snakes around the sides of the arena for 50 seconds, with laser spinners, flames, crumbling blocks, wall jumps and leaps that take both of your dashes. Checkpoints lift you back up if you fall.\n\nReach the end and a god favours you: 100 gold, and phoenix wings for the rest of the match. With them you jump higher, gain 2.5 soul sand a second, land in a blast of fire (10 damage) and take up to 35% less damage the higher up you are.\n\n50 second cooldown after the course is gone. Once you have the wings you cannot cast it again.',
      },
    ],
  },
  bind: {
    elementId: 'bind',
    name: 'Bind Mastery',
    enhancedEmoji: '🗿',
    enhancedColor: 0xd8202a,
    requirements: [
      { key: 'soulsLinked', label: 'Kindred Spirits', howTo: 'Link to souls with Soul Link (E)', target: 60 },
      { key: 'clawLaunches', label: 'Swinger', howTo: 'Launch yourself off a Chain Claw (R)', target: 40 },
      { key: 'flogHits', label: 'Taskmaster', howTo: 'Hit enemies with Positional Bind (F)', target: 60 },
      { key: 'finalDamage', label: 'Blood Debt', howTo: 'Send damage back to enemies through Final Bind (Q)', target: 400 },
    ],
    enhancements: [
      {
        id: 'unbroken-binds',
        name: 'Unbroken Binds',
        description: 'Passive: binds that cross or overlap are enhanced. They last twice as long, their effects are stronger, and enemies who walk through them take 7 damage every 0.4 seconds. Small bind idols appear around the arena: press E next to one to move every bind on you over to it. Binds on the same idol always count as overlapping.',
      },
      {
        id: 'bind-offer',
        name: 'Offer',
        bindable: true,
        hudDescription: 'Blast every corpse near you into faith',
        description: 'Dead souls no longer disappear. Offer consumes every corpse near you in a blast that deals 10 damage plus 7 for each, and each one adds 10% to the faith bar at the top of the screen. The more faith you have, the more your curse fades. Past half it becomes a blessing. At full faith the ancient Bound God wakes for 18 seconds and attacks the enemy, then faith falls back to half. 5 second cooldown.',
      },
    ],
  },
  death: {
    elementId: 'death',
    name: 'Death Mastery',
    enhancedEmoji: '🕰️',
    enhancedColor: 0xb9902e,
    requirements: [
      {
        key: 'riposteCuts',
        label: 'Two Halves',
        howTo: 'Cut shots out of the air with Riposte (R) — every projectile the held blade splits counts one',
        target: 100,
      },
      {
        key: 'maxDisarms',
        label: 'Paid In Full',
        howTo: 'Land Disarm (E) on somebody carrying all three Styx stacks — the full three-second stun',
        target: 20,
      },
      {
        key: 'amputations',
        label: 'Nothing Grows Back',
        howTo: 'Take a limb off an entity with Amputate (F)',
        target: 25,
      },
      {
        key: 'dealsHonoured',
        label: 'Good Faith',
        howTo: 'Honour a Deal with Death (Q) — reach the end of the ten seconds under the toll',
        target: 3,
      },
    ],
    enhancements: [
      {
        id: 'inevitability',
        name: 'Inevitability',
        description: 'Passive: the moment 50 damage lands on you inside any two seconds, the reaper stops pretending to be a person. For 5 seconds you dodge a third of everything, regenerate 5 health a second, and move 25% faster. It does not stack with itself — a second burst refreshes the five seconds rather than doubling them — and the two seconds of damage that lit it are spent, so the next one has to be earned again. Everything else you are carrying stacks with it normally.',
      },
      {
        id: 'delay-the-inevitable',
        name: 'Delay The Inevitable',
        bindable: true,
        hudDescription: 'Put 8 seconds back on the clock, and spend them at half damage taken, +50% speed and a quarter dodge',
        description: 'Hold the hand of the clock back. Midnight moves 8 seconds further away — the only thing in the kit that ever makes the minute longer — and you spend those 8 seconds as something that cannot be finished off.\n\nWhile it runs: you take 50% less damage, move 50% faster, dodge 25% of everything, and regenerate 5 health a second. Space dodges carry three times as far, so the arena is one roll wide. The price on top of the clock is that your own cooldowns run 25% slower for the whole window — the delay is on everything, not only on them.\n\nThe katana never leaves the saya for it, so it is the one cast in the element that does not empty the sheath. 26 second cooldown.',
      },
    ],
  },
  chalk: {
    elementId: 'chalk',
    name: 'Paint Mastery',
    enhancedEmoji: '☯️',
    enhancedColor: 0xfaf8f0,
    requirements: [
      {
        key: 'wallBlocks',
        label: 'Set Like Stone',
        howTo: 'Block 50 projectiles with Congealed Paint (R) — shots, splotches and paint chip pellets all count',
        target: 50,
      },
      {
        key: 'stillLifes',
        label: 'Life Drawing',
        howTo: 'Turn 10 enemies into a Still Life (F)',
        target: 10,
      },
      {
        key: 'mpKills',
        label: 'Gallery Opening',
        howTo: 'Kill 3 enemies with red Masterpiece (Q) paint',
        target: 3,
      },
      {
        key: 'orangeHits',
        label: 'Volatile',
        howTo: 'Blow up 45 enemies with Volatile Orange (E) — each enemy a line damages counts once',
        target: 45,
      },
    ],
    enhancements: [
      {
        id: 'paint-unfinished',
        name: 'Unfinished Study',
        description: 'Passive: still on the easel. This passive is coming in a later update and does nothing yet.',
      },
      {
        id: 'yin-yang',
        name: 'Yin-Yang',
        bindable: true,
        hudDescription: '3.5s to paint the ability bars — white on yours recharges them faster, black on theirs slower',
        description: 'For three and a half seconds your brush paints on cooldown bars instead of the floor. Hold the mouse over your own ability bars to paint them white, or over your opponent\'s — their tray appears at the top of the screen — to paint them black.\n\nOnly the bars you painted are touched. A fully white bar recharges twice as fast; a fully black one recharges at half speed. A few strokes is a little; covering the whole bar is the most.\n\nThe paint flakes off 30 seconds after it was laid. In Invasion there is no opponent tray, so black paint goes on the horde\'s one bar and slows every husk\'s attacks instead.\n\n40 second cooldown.',
      },
    ],
  },
  psychic: {
    elementId: 'psychic',
    name: 'Psychic Mastery',
    enhancedEmoji: '♟️',
    enhancedColor: 0xb98cff,
    requirements: [
      {
        key: 'pieceSmashes',
        label: 'Material Advantage',
        howTo: 'Smash enemies with chess pieces — every hit from a pawn, a bishop or rook slide, a knight landing, a queen move or a castle slam counts',
        target: 100,
      },
      {
        key: 'castles',
        label: 'King Safety',
        howTo: 'Castle with a rook (F) — needs the F+ Castle upgrade',
        target: 15,
      },
      {
        key: 'queenCheckmates',
        label: 'Long Live The Queen',
        howTo: 'Checkmate foes as the queen: let a reign run its course with them under 15% health (needs the Q+ Checkmate upgrade)',
        target: 3,
      },
      {
        key: 'rookCaptures',
        label: 'Rook Takes',
        howTo: 'Destroy chess pieces by sliding a rook through them — yours, theirs, and enemy pawns all count',
        target: 20,
      },
    ],
    enhancements: [
      {
        id: 'outplayed',
        name: 'Outplayed',
        description: 'Passive: an enemy who is losing starts to play slower. Their health is measured against yours in **percent**, not in points — a tank on 300 of 400 is exactly as far behind as a duellist on 75 of 100.\n\n• **25 points** behind you (you on 100%, them on 75%): their cooldowns run **10% longer**.\n• **50 points** behind: **25% longer**.\n• **75 points** behind: **33% longer**.\n\nA **purple aura** surrounds them while it holds, and it grows louder with every step — a ring of chess squares, then a second counter-turning ring and a full checker band, then a crown of chevrons closing in on them. Close the gap and it lifts.',
      },
      {
        id: 'pre-move',
        name: 'Pre-move',
        bindable: true,
        hudDescription: 'Call a key: the next one you press. If they press it in the next 1.5s — 25 damage, a stun, and a slow or a longer cooldown',
        description: 'Make your move before they make theirs. Press Pre-move and a chess clock appears beside your head; **the next key you press is your prediction** — Click, E, R, F, Q, Space or any of W/A/S/D. Your press still does whatever it normally does.\n\nFrom that moment, if the enemy presses **that same key** within **1.5 seconds**, they are punished:\n\n• **25 damage** in a burst, and a **light stun** (0.6s).\n• If it was an **ability key**, that ability\'s cooldown runs **50% longer** — the cast they just made and every cast of it for the next 8 seconds.\n• If it was a **movement key** (Space included), they move **30% slower** for 3 seconds.\n\nOnly you can see which key you called; they only see that the clock is running. Bots get read too — their keys are the way they move, the abilities they reach for and (for Space) their dodges. 14 second cooldown; if you do not choose within 4 seconds it lapses.',
      },
    ],
  },
  clay: {
    elementId: 'clay',
    name: 'Clay Mastery',
    enhancedEmoji: '🗿',
    enhancedColor: 0x1f1b1a,
    requirements: [
      { key: 'golemAbsorbed', label: 'Damage Sponge', howTo: 'Have your golem swallow 250 damage worth of shots', target: 250 },
      { key: 'shardHits', label: 'Shredder', howTo: 'Hit enemies with 100 clay shards — Rupture, barrages, splits and upgrade shards all count', target: 100 },
      { key: 'clotBlocks', label: 'Clay Bulwark', howTo: 'Stop 25 shots with a Clay Clot (R)', target: 25 },
      { key: 'fusionKills', label: 'Annihilator', howTo: 'Kill 5 enemies while fused with your golem (Q)', target: 5 },
    ],
    enhancements: [
      {
        id: 'bedrock',
        name: 'Bedrock',
        description: 'Passive: your golem is fired to black bedrock. Standing within 175px of it you take 20% less damage — and since Fuse keeps the golem on you, the fused body has it too.\n\nWhile fused, Space is no longer a dash: you leap to the cursor over 0.6s and come down in a bedrock crash — a 150px Slam that stuns everyone it hits for 2s. The crash recharges three times slower than a dash; Slipstream still banks three of them.',
      },
      {
        id: 'give-life',
        name: 'Give Life',
        bindable: true,
        hudDescription: 'Draw a clay creature in the circle ahead; it wakes and hunts for 12s',
        description: 'A blue circle opens 112px ahead of you and for 3 seconds the cursor may draw inside it. When the clay runs out or the time does, the drawing stands up and goes looking for someone: 12 seconds of life, a bite every 0.7s.\n\nWhat you drew is what it is. The sharper the stroke\'s corners, the harder it bites — 7 for a smooth loop up to 22 for a jagged star. The rounder and more closed the shape, the faster it runs — 120px/s for a scribble up to 270 for a clean ring. Shots that hit it wear away only the clay around where they land; it dies when too little is left.\n\n6 second cooldown.',
      },
    ],
  },
  ruin: {
    elementId: 'ruin',
    name: 'Ruin Mastery',
    enhancedEmoji: '🔊',
    enhancedColor: 0x8f1f18,
    requirements: [
      {
        key: 'shotsShredded',
        label: 'Nothing Gets Through',
        howTo: 'Tear shots out of the air with Shred Slice (Click) — every projectile a wedge eats counts one, including the ones that never joined a group',
        target: 200,
      },
      {
        key: 'crystalsBlown',
        label: 'Chain Of Custody',
        howTo: 'Detonate ruin crystals — every link of a chain counts one (needs the Click+ Shatter Starter and F+ Chain Reaction upgrades)',
        target: 150,
      },
      {
        key: 'impalements',
        label: 'On The Spike',
        howTo: 'Thread an entity onto a Rusty Skewer (R)',
        target: 50,
      },
      {
        key: 'bestSkewer',
        label: 'Three On A Stick',
        howTo: 'Carry three bodies on one skewer at the same time — a single qualifying throw completes this permanently',
        target: 3,
        isBest: true,
      },
    ],
    enhancements: [
      {
        id: 'combo-breaker',
        name: 'Combo Breaker',
        description: 'Passive: half of this game is a bar filling up. Kinetic charge, terror, inflammation, love, hunger, a patron\'s anger, hype, Authority, DNA, blood, a stomach, a stress total — an element without a bar is the exception, and every one of them is a promise that if the fight goes on long enough the thing at the end of it arrives.\n\nAgainst you it arrives half as fast. Every meter every enemy on the field owns fills at 50% of its normal rate, whatever fills it: hits landed, seconds survived, damage taken, bodies eaten. Nothing about the bar changes except how long it takes to get anywhere — the payoff at the top is exactly as big as it always was, and a bar already full stays full.\n\nWhat it does not do is drain them. A meter that empties on a timer still empties at its own speed, so this is not a counter to anybody\'s upkeep — it is a tax on their ramp. The elements that open strong barely notice. The ones that were counting on minute three notice a great deal.'
      },
      {
        id: 'screeching-steel',
        name: 'Screeching Steel',
        bindable: true,
        hudDescription: 'A shriek that throws everyone within 190px clear, 3s immune to stuns and slows, then a 10s rusty aura that blunts melee against you by 40%',
        description: 'Drag two rusted plates of yourself across each other and let the sound out.\n\nEverybody within 190px is **thrown straight away from you** — a full throw at point blank, about half of one at the edge of the shriek. Somebody threaded on your skewer stays on it.\n\nWhatever had hold of you lets go, and for **3 seconds nothing can stun, freeze, root or slow you**. It can be screamed out of a stun: it is the escape, and an escape a stun switches off is not one.\n\nThe rust the shriek shook loose settles on you as an **aura for 10 seconds**. Every weapon within 150px of you visibly rots, and anybody rusted who gets close enough to swing at you — inside 90px — **deals 40% less**.\n\n16 second cooldown.'
      },
    ],
  },
  paper: {
    elementId: 'paper',
    name: 'Paper Mastery',
    enhancedEmoji: '📜',
    enhancedColor: 0xe8c65c,
    requirements: [
      {
        key: 'journalPct',
        label: 'Well Read',
        howTo: 'Fill in a quarter of the Journal — every element\'s six entries counted together, and 25% of the whole book written up',
        target: 25,
        isBest: true,
      },
      {
        key: 'healedHp',
        label: 'Taped Back Together',
        howTo: 'Heal 150 health by any means — the Herbology lotus, a potion, a map pickup, anything that puts health back on',
        target: 150,
      },
      {
        key: 'pinwheelBleeds',
        label: 'A Thousand Paper Cuts',
        howTo: 'Open a bleed with the pinwheel — every entity the spinning wheel cuts counts one (needs the R+ Paper Pinwheel upgrade)',
        target: 50,
      },
      {
        key: 'climaxKills',
        label: 'How It Ends',
        howTo: 'Land the killing blow with a Climax (Q) — the cavalry, the bombardment, or the flame spirit and the fire it leaves',
        target: 5,
      },
    ],
    enhancements: [
      {
        id: 'spirit-of-the-story',
        name: 'Spirit of the Story',
        description: 'Passive: you stop reading the book and start being it. Whichever storybook is open is now a statline as well as an attack, and right-click is a stance change.\n\n📗 **Knight** — 20% less damage taken. The armour is the whole point of the chapter.\n📘 **Alien** — 20% more damage dealt, by every source in the kit: the laser, the shuriken, the monsters, the bleed, all of it.\n📕 **Fantasy** — 25% more movement speed.\n📙 **Bible** — a 20% slow on everyone you are fighting, for as long as the book stays open. It is the only one of the five that is worn by somebody else, and the only way off it is you turning the page.\n📓 **Herbology** — 3 health a second, forever.\n\nThe Larger Library upgrade is not required — without it you have the first three, and the ring is three stances instead of five.',
      },
      {
        id: 'restructure',
        name: 'Restructure',
        bindable: true,
        hudDescription: 'Come apart into 14 sharp shards. Invisible and invincible while they are out; they reassemble at your cursor. Costs 25 HP, returned as weak HP',
        description: 'Tear yourself up.\n\nThe body goes into **14 shards** that fly out across the whole arena and ricochet off the walls. Each one cuts for **5** and opens the same bleed the pinwheel does — 2% of what the victim has left, every second, for 2 seconds. A shard can cut the same body twice, but not inside half a second, so a room full of them is a grinder rather than a single enormous hit.\n\nThere is nothing left of you while they are out. **Invisible and invincible** — no body, no health bar, and a bot has nothing to aim at, so it stops fighting and wanders. You cannot act either: no clicks, no keys, no book. You are a scatter of paper.\n\nAfter a couple of seconds they start turning round, one at a time, and coming to **your cursor**. You reassemble where they land — the pieces rebuild you as they arrive, so the whole thing doubles as a slow, unstoppable reposition that finishes wherever you were pointing. When the last one is back on, you are whole and the tray comes back.\n\nThe price is written into what comes back: **25 of your health is returned as weak HP**, the grey layer that soaks a hit and then drains away at 3 a second. You spend the reassembly watching it go. 32 second cooldown.',
      },
    ],
  },
  // Fortune Mastery (Battle Pass / Drive by Flex) was retired with the 2026-10-15 Gold rework;
  // a new one is owed.
  // Dream Mastery (Dream Duel / Lifelong Dream) was retired with the 2026-10-17 sandman rework;
  // a new one is owed.
  justice: {
    elementId: 'justice',
    name: 'Justice Mastery',
    enhancedEmoji: '🗡️',
    enhancedColor: 0xff8a3c,
    requirements: [
      {
        key: 'evidence',
        label: 'Building the Case',
        howTo: 'Knock 40 pieces of evidence out of enemies. Hurt somebody enough and one drops, up to three on each body',
        target: 40,
      },
      {
        key: 'guiltyVerdicts',
        label: 'Found Guilty',
        howTo: 'Convict somebody with Judge, Jury three times. Bring more evidence, and be badly hurt',
        target: 3,
      },
      {
        key: 'lastStandKills',
        label: 'The Last Word',
        howTo: 'Land the killing blow while you are sitting on exactly 1 health — Indomitable Will is the only thing in the kit that will put you there and leave you there. One is enough, and it completes permanently',
        target: 1,
        isBest: true,
      },
      {
        key: 'realityShard',
        label: 'The Verdict\'s Shard',
        howTo: 'Beat the Obsidian King in the Fall, the campaign\'s hard mode. He carries it',
        target: 1,
        isBest: true,
      },
    ],
    enhancements: [
      {
        id: 'combo-excelsius',
        name: 'Combo Excelsius',
        description: 'Passive: a **style meter** across the top of the screen, and a letter above it.\n\nIt does not measure damage. Damage is worth nothing — hitting somebody is the job, not the art. What it pays for is **arrangement**: something you set up earlier being the reason something that just happened worked. Pushing a body into a wall of fire you laid two seconds ago is style. Shooting them is a Tuesday.\n\n**Six ranks — D, C, B, A, S and SS — 100 style each.** The bar fills, the letter climbs, the bar empties and starts again. It **bleeds the whole time**, and faster the higher you are: D loses 2 a second, SS loses 11. A rank is something you hold, not something you reach.\n\nEvery rank is worth three things at once — **faster Willpower regeneration, more movement speed, and shorter cooldowns**. At **S and above** it is worth a fourth, and it is not small: **the jury never acquits**. One piece of evidence is enough, and the words *I AM BEYOND JUSTICE* go across the screen as court opens.\n\nThere are **thirty-five** ways to earn style and they are all written out on the **Rules of Law** page of this element\'s info screen. Trial by Fire is a pillar raised inside a coliseum somebody is trapped in. Into the Blaze is a ripped-out wall pushing them into the fire. Compacted is riding that wall the whole way to the far side. Sheer Will is surviving on one health because Indomitable Will would not let you go. Last Word is a kill made under a tenth of your own health.\n\nNone of them are basic, and none of them are accidents.',
      },
      {
        id: 'testament',
        name: 'Testament',
        bindable: true,
        hudDescription: 'On the ground: 4s of blue aura, and every step gathers a spear that strikes when it ends. In the air: a dash on a wave of Willpower that carries enemies with it and shatters moving walls',
        description: 'Two halves, one for each stance. Both cost Willpower.\n\n**On the ground: 30 Willpower for a blue aura.** It lasts 4 seconds, and while you have it **moving gathers small spears**: one for every 26 pixels, 48 at most. When the aura ends they all go for the nearest enemy, 2 damage each. The faster you move the more you gather, so Sheer Will and your own arena are worth having first. 15 second cooldown.\n\n**In the air: 25 Willpower for a dash.** A wave of blue currents goes in front of you. It deals 22 damage and carries everybody it meets where you are going. **Dash into a wall you have ripped out and it shatters**: anybody touching it takes 45 damage and is stunned for 1.2 seconds. 9 second cooldown.',
      },
    ],
  },
  magma: {
    elementId: 'magma',
    name: 'Magma Mastery',
    enhancedEmoji: '🌋',
    enhancedColor: 0xff3a14,
    requirements: [
      { key: 'rollShots', label: 'Sea Legs', howTo: 'Fire Blunderblast (Click) straight out of a dodge, so the recoil throws you', target: 75 },
      { key: 'numbSwallowed', label: 'Feeling No Pain', howTo: 'Swallow damage while Numb from Nice Hot Drink (R)', target: 3000 },
      { key: 'coresCracked', label: 'Core Meltdown', howTo: 'Crack an Unstable Core (F) so that it erupts on somebody', target: 40 },
      { key: 'shipHits', label: 'Broadsides', howTo: 'Hit enemies with the cannons or the anchor of your ship (Q)', target: 60 },
    ],
    enhancements: [
      {
        id: 'magma-shell',
        name: 'Magma Shell',
        description: 'Passive: taking damage hardens your magma into black crust, and you take less damage while it lasts. You get 0.4% resistance for every point of damage you took in the last 4 seconds, up to 40% at 100 damage.',
      },
      {
        id: 'magma-hand-cannon',
        name: 'Hand Cannon',
        bindable: true,
        hudDescription: 'Hold to charge, let go to fire a cannonball that softens enemies and leaves slowing lava',
        description: 'Hold C to charge a cannon in your arms, and let go to fire it. The ball deals damage around where it lands, makes everyone it hits take more damage for a while, and leaves a pool of magma that burns and slows. Everything about it grows with the charge, and the ball gets redder. A full charge takes 1.8 seconds: 90 damage, 30% more damage taken for 6 seconds, and a big pool that lasts 7 seconds. You cannot use your click while charging. 10 second cooldown.',
      },
    ],
  },
  // Sound's mastery was retired with the 2026-10-15 marching-band rework; a new one is owed.
  // Wood (id `gluttony`). The chef's Snacking / Chef's Friend and Harvest's Invasive Species /
  // Corrupt Predation masteries were retired with their elements.
  gluttony: {
    elementId: 'gluttony',
    name: 'Wood Mastery',
    enhancedEmoji: '🌳',
    enhancedColor: 0xe0a21e,
    requirements: [
      { key: 'woodHealed', label: 'Green Thumb', howTo: 'Give health and Sap HP, to yourself or allies', target: 5000 },
      { key: 'fullBrews', label: 'Slow Brew', howTo: 'Serve fully cooked brews with Oakbrew (E)', target: 60 },
      { key: 'rootSwaps', label: 'Trading Places', howTo: 'Swap with allies through Escape Root (R)', target: 40 },
      { key: 'woodRevives', label: 'Second Spring', howTo: 'Bring back fallen allies with ambrosia (F) or the sprite (Q)', target: 10 },
    ],
    enhancements: [
      {
        id: 'rings-of-age',
        name: 'Rings of Age',
        description: 'Passive: every 150 healing you do adds a growth ring to your bark, up to 10. Each ring gives you and your allies 10 more maximum health for the rest of the match, and you visibly age as they add up.',
      },
      {
        id: 'wood-root-protect',
        name: 'Root Protect',
        bindable: true,
        hudDescription: 'Hold up a long wall of roots. 100 health, kept between uses',
        description: 'Hold C to hold up a long wall of roots in front of you. Shots stop in it, enemies cannot walk through it, and an area attack that touches it hurts the wall and nobody else on your side. It has 100 health, which does not come back between uses. There is no cooldown until it shatters: then it takes 12 seconds to grow back whole.',
      },
    ],
  },
  copper: {
    elementId: 'copper',
    name: 'Copper Mastery',
    enhancedEmoji: '⚡',
    enhancedColor: 0x3fb8e8,
    requirements: [
      { key: 'chainHits', label: 'Live Wire', howTo: 'Shock enemies with Chain (E)', target: 400 },
      { key: 'ramHits', label: 'Battering Ram', howTo: 'Hit enemies with flying pylons', target: 80 },
      { key: 'landings', label: 'Look Up', howTo: 'Drop pylons on enemies', target: 60 },
      { key: 'overloads', label: 'Blown Fuse', howTo: 'Blow up pylons with System Overload (Q)', target: 60 },
    ],
    enhancements: [
      {
        id: 'pylon-attachment',
        name: 'Pylon Attachment',
        description: 'Passive: you wear a pylon on your head and count as one in all your attacks. Chain wires you in, Short Circuit and System Overload go off around you too, and a flying pylon that hits you is knocked on toward your cursor. Standing in your own lightning field (Q upgrade) makes your cooldowns run 75% faster and you 30% faster, but it hurts you.',
      },
      {
        id: 'copper-spark',
        name: 'Living Spark',
        bindable: true,
        hudDescription: 'A beam turns round your nearest pylon. Click to strike along it',
        description: 'A blue beam starts turning around your nearest pylon. Click to send a lightning strike along it that damages enemies. If it hits another pylon, that pylon takes the beam. Every strike that lands makes it turn faster and hit harder. Go on until a strike hits nothing, or you wait 6 seconds. 14 second cooldown.',
      },
    ],
  },
  steel: {
    elementId: 'steel',
    name: 'Steel Mastery',
    enhancedEmoji: '🛠️',
    enhancedColor: 0xff6a1e,
    requirements: [
      { key: 'gunHits', label: 'Suppressing Fire', howTo: 'Hit enemies with your turrets\' shots', target: 500 },
      { key: 'merges', label: 'Some Assembly Required', howTo: 'Merge turrets', target: 80 },
      { key: 'ramHits', label: 'Right of Way', howTo: 'Ram enemies with a launched or boosted turret (Click or R)', target: 40 },
      { key: 'wrangleHits', label: 'Remote Work', howTo: 'Hit enemies with turrets you are aiming with Wrangle (F)', target: 150 },
    ],
    enhancements: [
      {
        id: 'steel-shield-force',
        name: 'Shield Force',
        description: 'Passive: every turret has a shield that takes all shots and damage until it shatters. Merging gives it a new one, bigger and stronger with each tier. Stand inside one and it covers you too, but a small turret\'s shield only just fits the turret.',
      },
      {
        id: 'steel-destroyer',
        name: 'Destroyer',
        bindable: true,
        hudDescription: 'Build a turret that charges enemies. Merge it for a shotgun or a flamethrower',
        description: 'Build a Destroyer, a turret that charges at enemies who come near. It merges with a turret of any tier: a gun turret becomes a shotgun, and a Punisher becomes a flamethrower. Both are deadly up close. All of them fit the Mecha. 16 second cooldown.',
      },
    ],
  },
  space: {
    elementId: 'space',
    name: 'Space Mastery',
    enhancedEmoji: '🧊',
    enhancedColor: 0xff3b48,
    requirements: [
      { key: 'redHits', label: 'Point Blank', howTo: 'Hit enemies with the red dagger nearest your hand (Click)', target: 150 },
      { key: 'eruptHits', label: 'Hit the Wall', howTo: 'Hit enemies with Blitz eruptions (F)', target: 100 },
      { key: 'clusterHits', label: 'Square Hole', howTo: 'Pull enemies all the way into the cluster (R)', target: 50 },
      { key: 'cutHits', label: 'Severed', howTo: 'Land a Constrict cut on enemies (E)', target: 50 },
    ],
    enhancements: [
      {
        id: 'space-unconstricted',
        name: 'Unconstricted',
        description: 'Passive: walk off one side of the arena and you come in at the other. You can also walk into the space you have cut off, and into the nothing around your Reformation. In there you are faster, hit harder, your cooldowns come back sooner and bad effects wear off twice as fast, and far more so where two cuts overlap. Blitzing out of cut space erupts as you leave, and again when you hit something.',
      },
      {
        id: 'space-paths',
        name: 'Thousand Paths',
        bindable: true,
        hudDescription: 'Teleport to every surface near you, throwing a dagger from each',
        description: 'Fill the air around you with red, then teleport to every surface inside it and throw a dagger at the enemy from each one. A wall is one surface and a cube is four, so the more there is around you, the more daggers you throw, up to 16. 13 second cooldown.',
      },
    ],
  },
  lead: {
    elementId: 'lead',
    name: 'Lead Mastery',
    enhancedEmoji: '🤠',
    enhancedColor: 0x9a5cff,
    requirements: [
      { key: 'recallHits', label: 'Return to Sender', howTo: 'Hit enemies with the Hand Gun\'s bullet on its way back', target: 120 },
      { key: 'barrageHits', label: 'Lead Rain', howTo: 'Hit enemies with the guns of Barrage of Lead (E)', target: 500 },
      { key: 'shardHits', label: 'Waste Not', howTo: 'Hit enemies with shrapnel you have called back', target: 400 },
      { key: 'builderHits', label: 'Your Bullet, I Believe', howTo: 'Hit enemies with their own shots out of Bullet Builder (Q)', target: 40 },
    ],
    enhancements: [
      {
        id: 'lead-suppressing-fire',
        name: 'Suppressing Fire',
        description: 'Passive: two small pistols held up by purple magic float around the arena, fly to enemies and shoot them. They deal very little, but an enemy they hit takes 12% more damage from everything for 2.5 seconds. Using Barrage of Lead (E) makes them empty their magazines.',
      },
      {
        id: 'lead-bite',
        name: 'Bite the Bullet',
        bindable: true,
        hudDescription: 'Inject lead: heal 50, but get weaker. Five times, or hold 5s: lead plagued',
        description: 'Inject yourself with lead and heal 50. Each time, you deal 8% less damage, take 8% more and move 7% slower for the rest of the fight. There is no cooldown. The fifth makes you lead plagued, and so does holding it for 5 seconds: those penalties go away, and using it again gives 6 seconds of 35% more damage, 20% less damage taken and 30% more speed, with a 16 second cooldown. But you can never heal again, you lose 1% of your health every 1.5 seconds, and every hit you take gives you a headache.',
      },
    ],
  },
  pressure: {
    elementId: 'pressure',
    name: 'Pressure Mastery',
    enhancedEmoji: '🚂',
    enhancedColor: 0xd4281c,
    requirements: [
      { key: 'fullHits', label: 'Full Steam', howTo: 'Hit enemies with abilities charged to 100', target: 100 },
      { key: 'grounds', label: 'Groundbreaking', howTo: 'Drive enemies into the floor with a full Seismic Slam', target: 50 },
      { key: 'painLocks', label: 'Touched a Nerve', howTo: 'PainLock enemies with Pressure Point', target: 50 },
      { key: 'steamHits', label: 'Letting Off Steam', howTo: 'Hit enemies with Release\'s jet (4 hits a second)', target: 250 },
    ],
    enhancements: [
      {
        id: 'pressure-dual-cycle',
        name: 'Dual-Cycle',
        description: 'Passive: you can hold two abilities at once and both charge. Each has its own bar and goes off when you let go of its own key.',
      },
      {
        id: 'pressure-build',
        name: 'Build',
        bindable: true,
        hudDescription: 'Fists out for 2s: hits do no damage and charge your next ability',
        description: 'Hold your fists out in front of you for 2 seconds. Attacks that hit you do no damage and build pressure inside you instead, 2 for every point of damage, up to 100, and your smoke turns thick and black. The next ability you hold uses it all up to start that far charged. You walk at half speed and cannot use anything else while your fists are out. 14 second cooldown.',
      },
    ],
  },
  authority: {
    elementId: 'authority',
    name: 'Authority Mastery',
    enhancedEmoji: '🎖️',
    enhancedColor: 0xff2a1e,
    requirements: [
      { key: 'batonHits', label: 'Excessive Force', howTo: 'Hit slowed or stunned enemies with Cripple (Click)', target: 200 },
      { key: 'riotHits', label: 'Civil Unrest', howTo: 'Have your protestors hit enemies (E)', target: 250 },
      { key: 'gasHits', label: 'Crowd Control', howTo: 'Burn enemies in Tear Gas (R)', target: 300 },
      { key: 'dartHits', label: 'Stop Resisting', howTo: 'Hit enemies with Tase darts (F)', target: 90 },
    ],
    enhancements: [
      {
        id: 'authority-rap-sheet',
        name: 'Rap Sheet',
        description: 'Passive: enemies earn wanted stars by hitting you, your protestors or your officers, attacking inside your gas, or using an ultimate. Police come for them: beat cops at 1 star, a squad car at 2, a SWAT van at 3, a helicopter at 4 and heavy armour at 5. Each star also makes your slows and stuns on them stronger. Stars wear off if they stop.',
      },
      {
        id: 'authority-embolden',
        name: 'Embolden',
        bindable: true,
        hudDescription: 'Bash your shield: you hit harder, and everything near you gets faster',
        description: 'Bash your baton on your shield, and red energy makes everything near you angry for 6 seconds. You deal 30% more damage and move 35% faster. Everything else near you gets the same speed: protestors, police and enemies too. 14 second cooldown.',
      },
    ],
  },
  friction: {
    elementId: 'friction',
    name: 'Friction Mastery',
    enhancedEmoji: '🛼',
    enhancedColor: 0xff4b14,
    requirements: [
      { key: 'loopHits', label: 'Full Circle', howTo: 'Catch enemies in loops you close, Figure 8s included', target: 120 },
      { key: 'magmaHits', label: 'Plate Tectonics', howTo: 'Catch enemies in loops closed on the Final Fault (Q)', target: 20 },
      { key: 'cornerHits', label: 'End of the Line', howTo: 'Hit enemies with the burst at the end of a Wall Grind (E)', target: 30 },
      { key: 'sparkHits', label: 'Spark Plug', howTo: 'Hit enemies with the sparks of Spark Dance (F)', target: 400 },
    ],
    enhancements: [
      {
        id: 'friction-burnout',
        name: 'Burnout',
        description: 'Passive: momentum can go past full into the red. There your skates catch fire, your scratches burn enemies, and your loops deal 50% more. Stay in the red for 5 seconds and you wipe out, losing all your momentum. Closing a loop spends the heat and saves you.',
      },
      {
        id: 'fric-tag',
        name: 'Tag',
        bindable: true,
        hudDescription: 'Spray graffiti under you. Close a loop round it for a big boost',
        description: 'Spray graffiti on the floor under you. It never goes away. Close a loop round it for 8 seconds of 30% more damage, 25% more speed and 25% shorter cooldowns, and hits stop costing you momentum. Circle several pieces at once and each one adds more, up to 5. 10 second cooldown.',
      },
    ],
  },
  flint: {
    elementId: 'flint',
    name: 'Flint Mastery',
    enhancedEmoji: '🔱',
    enhancedColor: 0x2a8cff,
    requirements: [
      { key: 'starterHits', label: 'First Spark', howTo: 'Hit enemies with Flame Starter (Click)', target: 250 },
      { key: 'barrageHits', label: 'Busy Hands', howTo: 'Hit enemies with the Flaming Hands barrage (E)', target: 600 },
      { key: 'strikeOffs', label: 'Strike While Hot', howTo: 'Run through burning enemies with Firestriker (R)', target: 60 },
      { key: 'eruptions', label: 'Flash Fire', howTo: 'Detonate the flames on enemies with Thermal Shock (Q)', target: 30 },
    ],
    enhancements: [
      {
        id: 'midnight-vigil',
        name: 'Midnight Vigil',
        description: 'Passive: two flaming spears with flint tips rest on your back. When an enemy\'s flames are about to go out, one flies to them and brings every flame on them back to its full duration. Each spear grows back after 15 seconds.',
      },
      {
        id: 'flint-geomancy',
        name: 'Geomancy',
        bindable: true,
        hudDescription: 'Turn your flames red, blue, green or purple. Each colour burns on its own',
        description: 'Change the colour of your flames: red, blue, green, then purple. Each colour burns an enemy separately, with its own heat, so they can carry all four at once. Anything that makes a flame last longer does it for every colour. 4 second cooldown.',
      },
    ],
  },
  snow: {
    elementId: 'snow',
    name: 'Snow Mastery',
    enhancedEmoji: '⛄',
    enhancedColor: 0x27324a,
    requirements: [
      { key: 'ballHits', label: 'Snowball Fight', howTo: 'Hit enemies with Snowballs (Click)', target: 250 },
      { key: 'coneHits', label: 'Shovel Duty', howTo: 'Hit enemies with wet snow (E)', target: 60 },
      { key: 'blowHits', label: 'Right of Way', howTo: 'Chew enemies with the Snowblow auger (R)', target: 300 },
      { key: 'bites', label: 'Cold Snap', howTo: 'Close the jaws of Frost\'s Bite (Q)', target: 15 },
    ],
    enhancements: [
      {
        id: 'black-blizzard',
        name: 'Black Blizzard',
        description: 'Passive: a black blizzard blows from one direction for the whole fight. Enemies in it get colder even while they run, and faster the longer they stay out. Anything solid on the field shelters whoever hides behind it, and they warm up there. A very cold enemy can turn into a snowman, frozen in place until they break out by spamming Space.',
      },
      {
        id: 'snow-cocoa',
        name: 'Cocoa Shock',
        bindable: true,
        hudDescription: 'Pour hot cocoa forward. The colder the enemy, the more it hurts',
        description: 'Pour a cup of hot cocoa forward. It takes all the cold off every enemy it hits and damages them by how much it took, up to 59. It melts a snowman, too. 9 second cooldown.',
      },
    ],
  },
  obsidian: {
    elementId: 'obsidian',
    name: 'Obsidian Mastery',
    enhancedEmoji: '🐦‍⬛',
    enhancedColor: 0xff2a3a,
    requirements: [
      { key: 'shardsFed', label: 'Feeding Time', howTo: 'Shoot arrows to your eagle', target: 150 },
      { key: 'swoopHits', label: 'Eyes in the Sky', howTo: 'Have your eagles swoop on marked enemies', target: 80 },
      { key: 'moltHits', label: 'Shedding Season', howTo: 'Hit enemies with blades from Molt (R)', target: 400 },
      { key: 'slashHits', label: 'Trading Places', howTo: 'Slice enemies with Become (F)', target: 50 },
    ],
    enhancements: [
      {
        id: 'crows-cry',
        name: 'Crow\'s Cry',
        description: 'Passive: you wear an obsidian crow mask with red eyes, and see a weak spot on every enemy. A shot that strikes it does 50% more damage. Molt throws the mask off for 20 seconds, launching 7 shards toward your cursor; until it grows back there are no weak spots.',
      },
      {
        id: 'obsidian-brood',
        name: 'Brood',
        bindable: true,
        hudDescription: 'Split your eagle into 3 birds that hunt where your arrows land',
        description: 'Split every eagle into 3 small birds of prey for 12 seconds. They fly to wherever your arrow lands and attack enemies there for 3 seconds, so do not miss. Perch makes them attack marked enemies twice as fast, but they cannot mark anyone. Molt is much weaker, and Become swaps you with the flock. 22 second cooldown.',
      },
    ],
  },
  mute: {
    elementId: 'mute',
    name: 'Silence Mastery',
    enhancedEmoji: '🤫',
    enhancedColor: 0xe0141e,
    requirements: [
      { key: 'detonated', label: 'Loose Ends', howTo: 'Detonate effects on enemies with Deadly Focus (F)', target: 200 },
      { key: 'silences', label: 'Not a Word', howTo: 'Silence enemies', target: 100 },
      { key: 'markedStabs', label: 'X Marks the Spot', howTo: 'Knife enemies marked by a hollow point', target: 80 },
      { key: 'execStabs', label: 'Black and White', howTo: 'Land stabs in a Muffle (Q) execution', target: 50 },
    ],
    enhancements: [
      {
        id: 'mute-oppression',
        name: 'Oppression',
        description: 'Passive: an enemy ability that is ready but not used slowly bleeds its colour. The whiter it gets, the less damage its next use deals (up to 40% less) and the longer it takes to come back (up to 60% longer). It takes 14 seconds to go fully white, and using it brings the colour back. Enemies with no abilities just get weaker, up to 25%.',
      },
      {
        id: 'mute-hush',
        name: 'Hush',
        bindable: true,
        hudDescription: 'Charge 3s to swap to the quiet weapons, or back',
        description: 'Charge for 3 seconds to enter Quiet mode. You are slower and cannot use your other abilities, but you carry a submachine gun with 40 rounds that fires very fast, and up close you stab in a flurry. Right click throws a long range knife that wounds. Reloading takes 3.2 seconds. Press C again to leave, which also takes 3 seconds.',
      },
    ],
  },
  // Marrow (test element, restored 2026-10-12). Its first mastery — there is no retired one under it.
  marrow: {
    elementId: 'marrow',
    name: 'Marrow Mastery',
    enhancedEmoji: '🧠',
    enhancedColor: 0xd1435c,
    requirements: [
      {
        key: 'mastacreKills',
        label: 'Degranulated',
        howTo: 'Kill an enemy with the blast of a Mastacre (Q) mast cell',
        target: 1,
      },
      {
        key: 'cellsSummoned',
        label: 'Immune Response',
        howTo: 'Summon 25 immune cells into the bone bar — macrophages, neutrophils and T-cells all count',
        target: 25,
      },
      {
        key: 'feverPeaks',
        label: 'Running a Fever',
        howTo: 'Push your inflammation to 75 or more, 5 times — it has to fall back under 60 before the next one counts',
        target: 5,
      },
      {
        key: 'tcellsArmed',
        label: 'Antigen Presented',
        howTo: 'Activate the T-cell 5 times by landing 4 of Dendricles\' (F) 5 tentacles on one enemy',
        target: 5,
      },
    ],
    enhancements: [
      {
        id: 'marrow-cellular-defense',
        name: 'Cellular Defense',
        description: 'Passive: the arena is **bricked in with your cells**. A wall of square bone cells lines every edge, edge to edge — dozens of them, **40 HP each**. Enemy shots that reach the border are spent on them, and enemies cannot walk through them; leaning on one grinds it down.\n\nEvery wall cell that dies hands you **3 inflammation**. And below **35% HP** the wall keeps you alive: you regenerate up to **8 HP a second**, scaled by how much of the wall is still standing. They never come back — keep them alive.',
      },
      {
        id: 'marrow-brainstem',
        name: 'Brainstem',
        bindable: true,
        hudDescription: 'Ride the cell nearest your cursor: WASD walks it, Click is its attack. You become an invincible bone flower until it dies',
        description: 'Take over **the summon nearest your cursor** and fight as it. **WASD walks the cell, Click is its attack** — a macrophage bites and feeds, a neutrophil stabs, a killer T throws its lunge when it is ready, and a T-cell hands its buff to the nearest cell it can touch.\n\nWhile you are out, your body folds into a **bone flower**: rooted to the spot and **invincible**. The ride lasts **until the cell dies** (at most 12 seconds), or press C again to let go.\n\nNo cell on the board, no ride. **30 second cooldown**, counted from when the ride ends.',
      },
    ],
  },
  // Wax (test element). Its first mastery came 2026-10-18; the swarm revamp (2026-12-18) kept
  // Honey Shell, dropped the Smoke-out ability with the apiarist, and re-pointed the requirements.
  wax: {
    elementId: 'wax',
    name: 'Wax Mastery',
    enhancedEmoji: '🍯',
    enhancedColor: 0x5fb6ff,
    requirements: [
      {
        key: 'stings',
        label: 'Swarming',
        howTo: 'Sting enemies 300 times — every tick of formation, Swarm (Click) or Queen Bee stinging counts',
        target: 300,
      },
      {
        key: 'pincerSmashes',
        label: 'The Claw',
        howTo: 'Smash enemies with 100 bees in Pincher (E) — every bee that reaches an enemy counts',
        target: 100,
      },
      {
        key: 'combSplits',
        label: 'Honeyed',
        howTo: 'Burst 5 Cluster Combs (R) that held enough honey to split into smaller combs',
        target: 5,
      },
      {
        key: 'queenSeconds',
        label: 'Long Live the Queen',
        howTo: 'Spend 60 seconds in total as the Queen Bee (Q)',
        target: 60,
      },
    ],
    enhancements: [
      {
        id: 'wax-honey-shell',
        name: 'Honey Shell',
        description: 'Passive: you start every match **sealed in honey comb**. The shell **blocks the next attack of 30 damage or more** outright, whichever bee it was aimed at — anything smaller goes straight through and leaves it standing.\n\nOnce it cracks it **re-forms 8 seconds later**, as many times as you can make it crack.',
      },
    ],
  },
  // Dream (the sandman, 2026-10-17 rework). Its new mastery, 2026-10-18 — Dream Duel went with
  // the pendulum, so this one has to be earned again (see `dreamMasteryOn`).
  dream: {
    elementId: 'dream',
    name: 'Dream Mastery',
    enhancedEmoji: '🕸️',
    enhancedColor: 0xa87b52,
    requirements: [
      {
        key: 'sleeps',
        label: 'Lights Out',
        howTo: 'Put enemies to sleep 25 times',
        target: 25,
      },
      {
        key: 'dreamKills',
        label: 'Never Woke Up',
        howTo: 'Kill 10 enemies while you are inside their dream',
        target: 10,
      },
      {
        key: 'nightmares',
        label: 'Bad Dreams',
        howTo: 'Give enemies a nightmare 10 times — the walking nightmare catching them counts',
        target: 10,
      },
      {
        key: 'reloads',
        label: 'Sandman\'s Hours',
        howTo: 'Reload 50 times — Sandmen, the dream pistols, and every Amnesia throw count',
        target: 50,
      },
    ],
    enhancements: [
      {
        id: 'dream-dreamcatcher',
        name: 'Dreamcatcher',
        description: 'Passive: a **large dreamcatcher** is slung on your back. While you are inside somebody\'s dream, they sometimes let a dream slip — a small **green orb, a good dream**, that flies to you and is caught in the web. If they are **in a nightmare** the orbs come out **red** instead.\n\nA caught dream takes **5 seconds to digest**. A good dream then **heals 10**; a nightmare is **+10% damage for 10 seconds**, stacking up to five.',
      },
      {
        id: 'dream-music-box',
        name: 'Music-box',
        bindable: true,
        hudDescription: 'Hold to wind a music box, release to throw it. Its lullaby makes anyone standing in it drowsy — up to 20s after a 5s wind',
        description: 'Hold C to **wind up a music box** — the longer you wind it, the longer it plays. Let go to **throw it to your cursor**, where it opens and plays a lullaby: everyone standing in its reach grows **a little drowsy**, 4 every second.\n\nFive seconds of winding is the most it takes — **20 seconds of music** — and at five seconds it throws itself. **12 second cooldown.**',
      },
    ],
  },
  // Tempest (test element, 2026-10-12). Its first mastery — it shipped without one.
  tempest: {
    elementId: 'tempest',
    name: 'Tempest Mastery',
    enhancedEmoji: '🌩️',
    enhancedColor: 0x4f6d99,
    requirements: [
      {
        key: 'wallBlasts',
        label: 'Wall Slam',
        howTo: 'Blast enemies into a wall 25 times — every Wall Slam counts, the Eye of the Storm\'s bounces included',
        target: 25,
      },
      {
        key: 'airSeconds',
        label: 'Frequent Flyer',
        howTo: 'Spend 60 seconds in the air in total, over as many flights as it takes',
        target: 60,
      },
      {
        key: 'slamKills',
        label: 'Grounded',
        howTo: 'Kill an enemy by slamming them into the ground — the crash of a Final Forecast (Q) grapple',
        target: 1,
      },
      {
        key: 'forecastKills',
        label: 'As Forecast',
        howTo: 'Kill an enemy during your forecasted storm 3 times — the weather Herald of Doom (Q+) brings',
        target: 3,
      },
    ],
    enhancements: [
      {
        id: 'tempest-unrelenting-storm',
        name: 'Unrelenting Storm',
        description: 'Passive: **your storm never lifts**. A very tame Herald\'s weather hangs over every match — a **rare, random thunderstrike**, a **spotty fall of hail**, **a few rain puddles**, and a **light breeze that pushes enemies toward the right of the screen** (never you). It gives no extra elevation.\n\nA bank of cloud lines the top of the arena the whole time, and it **turns dark and dangerous** while your Herald of Doom weather is live.',
      },
      {
        id: 'tempest-gale-uppercut',
        name: 'Gale Uppercut',
        bindable: true,
        hudDescription: 'Dash and uppercut: 8 damage, and the enemy is thrown into the air. Click juggles them higher; the floor hurts the faster they hit it',
        description: 'Dash forward and drive a **deadly uppercut** into the first enemy you meet. It only deals **8 damage** — but it **launches them into the air**, where they cannot move until they come down.\n\nWhen they hit the floor they take damage **by how fast they were falling**: up to **60**. A **Click** that bursts on them while they are up **juggles them higher**, and higher is harder.\n\n**9 second cooldown.**',
      },
    ],
  },
  // Myth (test element, 2026-10-15). Its first mastery — it shipped without one.
  myth: {
    elementId: 'myth',
    name: 'Myth Mastery',
    enhancedEmoji: '🌀',
    enhancedColor: 0xff4a5e,
    requirements: [
      {
        key: 'shardsSpent',
        label: 'Echoes',
        howTo: 'Spend 25 Echo Shards',
        target: 25,
      },
      {
        key: 'fpsDamage',
        label: 'First Person',
        howTo: 'Deal 250 damage in Final Destiny\'s (Q) first person, over as many casts as it takes',
        target: 250,
      },
      {
        key: 'parries',
        label: 'Turned Aside',
        howTo: 'Block 25 hits with Excalibur (E)',
        target: 25,
      },
      {
        key: 'excaliburSlashes',
        label: 'Excalibur',
        howTo: 'Land 25 cuts of Excalibur\'s flurry (E)',
        target: 25,
      },
    ],
    enhancements: [
      {
        id: 'myth-last-stand',
        name: 'Indomitable',
        description: 'Passive: the hit that should kill you **leaves you at 1 HP** instead, enraged and running red, **for 8 seconds**. Nothing can take that last point.\n\nDeal **75 damage** in those eight seconds and **the crowd gives you a second breath**: you are back up at **full health**. Fall short, and you fall.\n\n**Once a match.**',
      },
      {
        id: 'myth-wormhole',
        name: 'Wormhole',
        bindable: true,
        hudDescription: 'Throw a portal forward. Whoever it catches is trapped in the Lands of Myth for 8s, fighting beasts and beyonders. Stand by the red portal to peer in',
        description: 'Launch a **portal** straight ahead. The first enemy it catches is **trapped in the Lands of Myth for 8 seconds** — gone from the arena, untouchable, and fighting for their life on a starry plain of obsidian against **tanky slow beasts, fast small ones, mounted beyonders that throw spears and beyonders on foot that stab**. They can kill them; **more always come**.\n\nThe portal **stays on the field, glowing red**, until they come back out of it. **Stand next to it to peer in** and watch.\n\n**20 second cooldown.**',
      },
    ],
  },
  // Gold. The element id is `fortune` (it replaced the shopkeeper of that name); the shopkeeper's
  // Battle Pass / Drive by Flex mastery was retired with it on 2026-10-15 (this one's Battle Pass is new), and its stat keys
  // (`coinsEarned` and friends) are deliberately not reused.
  fortune: {
    elementId: 'fortune',
    name: 'Gold Mastery',
    enhancedEmoji: '👑',
    enhancedColor: 0xf0c33c,
    requirements: [
      {
        key: 'goldMade',
        label: 'Prospector',
        howTo: 'Earn 100 gold — build up your tycoon, gild hearts and lose gold health',
        target: 100,
      },
      {
        key: 'jewelsBought',
        label: 'Artisan',
        howTo: 'Buy jeweled cards from Advance (needs the E+ Artisan corrupt upgrade)',
        target: 10,
      },
      {
        key: 'heartAttacks',
        label: 'Cardiologist',
        howTo: 'Give enemies heart attacks with Heart of Gold (F)',
        target: 20,
      },
      {
        key: 'rebirths',
        label: 'Born Again',
        howTo: 'Complete your tycoon and Rebirth (Q)',
        target: 5,
      },
    ],
    enhancements: [
      {
        id: 'battle-pass',
        name: 'Battle Pass',
        description: 'Passive: an **endless Battle Pass** appears under your tycoon, paid for with gold. Click the first card to buy **the next tier** — there is no skipping, and each one costs **a little more** than the last (8 gold, then 11, then 13...).\n\nThe first **30 tiers** hold **stat boosts**, **gold health**, a fourth **Rebirth**, and machines nothing else can build: the **Golden Goose**, the **Lucky Cat**, a **Tesla Coil**, a **Refinery Cannon** that fires on your enemy, a **portal** that sends ore round twice, falling **meteors**...\n\nAfter that come **seasons of 10 tiers, forever**: bigger stats, better machines, and one more Rebirth each. Everything you buy **lasts the match and survives Rebirth**.',
      },
      {
        id: 'no-pain-no-gain',
        name: 'No Pain, No Gain',
        bindable: true,
        hudDescription: 'Stab yourself for 18. Your blood sprays out behind you, away from the cursor, and turns to gold. Stand on it: 1 gold every 2 seconds',
        description: 'Stab yourself with a **golden dagger** for **18 damage** (it never kills you). The blood **sprays out the other side of you** — away from your cursor — in a rough, widening splatter, and a moment later **every drop of it turns to gold**.\n\n**Stand on your gold** and it pays **1 gold every 2 seconds**. The gold stays for the rest of the match, and you can lay more.\n\nGold health takes the dagger first — and gold health pays you when it is cut.\n\n**7 second cooldown.**',
      },
    ],
  },
  // Sound. The marching-band rework (2026-10-15) retired Audience Participation / Compose; this is
  // the drum major's own (2026-10-18). Its stat keys are new, and `soundMasteryOn` checks
  // completion, because the old mastery may have left the flag on.
  sound: {
    elementId: 'sound',
    name: 'Sound Mastery',
    enhancedEmoji: '🎹',
    enhancedColor: 0xf0c04e,
    requirements: [
      {
        key: 'metronomeHits',
        label: 'Keeping Time',
        howTo: 'Hit the metronome 100 times — click while the note is in the gold window',
        target: 100,
      },
      {
        key: 'voidNotes',
        label: 'First Chair',
        howTo: 'Play 25 notes successfully in Call of the Void (Q)',
        target: 25,
      },
      {
        key: 'songsMaxed',
        label: 'Repertoire',
        howTo: 'Max out all 3 soul songs in one game — level 10 Staccato, Melody and Smooth (needs the F+ Practice Makes Perfect upgrade)',
        target: 1,
      },
      {
        key: 'tuneDetonations',
        label: 'Resolution',
        howTo: 'Detonate 25 Out of Tune enemies',
        target: 25,
      },
    ],
    enhancements: [
      {
        id: 'autotune',
        name: 'Autotune',
        description: 'Passive: your soul song changes itself to whatever the moment calls for.\n\n• **Low on health** (under 35%) — always **Smooth**, wherever the enemy is.\n• **In fighting distance** of an enemy — **Staccato**.\n• **Far from every enemy and healthy** (60%+) — **Melody**.\n\nAnywhere in between it leaves the song alone, and a song you pick yourself with F is respected for 3 seconds. A switch **right below your HP bar** turns Autotune on and off.',
      },
      {
        id: 'forte-piano',
        name: 'Forte Piano',
        bindable: true,
        hudDescription: 'Sit at a grand piano for 5s and click its 8 white keys — the more melodious, the more charge. Then fling it: 2s later it crashes on your cursor, harder the more charge. High charge leaves them Out of Tune; recast to detonate',
        description: 'Sit down at a **grand piano** for **5 seconds**. Eight real white keys appear in front of you (the black keys are there too, but they do not count) — **click them to play**. The more **melodious** the tune, the more **charge** the piano builds: steps, thirds, fifths and octaves sound good, a steady rhythm sounds better, mashing sounds awful, and ending on a C resolves it.\n\nThen you pick the piano up and **fling it into the air**. **2 seconds** later it comes **crashing down on your cursor** — the more charge, the harder it hits (20 up to 110).\n\nAt **high charge** (60%+) everyone it crushes is left **Out of Tune** — **recast** to detonate them.\n\n**Two stacks**: an enemy out of tune from both a Fermata *and* the piano is **Dissonant** — 40% slower and bleeding health until it is detonated, and then **both stacks go off at once**.\n\nRecast while seated to fling early. 12 second cooldown, from the crash.',
      },
    ],
  },
  // Magnet. The scrap rework (2026-10-15) retired Metal Detector / Mag-Lev board; this is the
  // mastery built for the new kit (2026-10-17). Its stat keys are new, so an old save's progress
  // does not carry over — and `magnetMasteryOn` checks completion, because the old flag may linger.
  magnet: {
    elementId: 'magnet',
    name: 'Magnet Mastery',
    enhancedEmoji: '🚄',
    enhancedColor: 0xff3344,
    requirements: [
      {
        key: 'coinHits',
        label: 'Pocket Change',
        howTo: 'Hit foes 100 times with coins — Repulsed coin shots and Shatter Shot fragments both count',
        target: 100,
      },
      {
        key: 'scrapBlocks',
        label: 'Scrap Shield',
        howTo: 'Block 10 projectiles with your orbiting scrap',
        target: 10,
      },
      {
        key: 'nailedRepulses',
        label: 'Hammer and Tongs',
        howTo: 'Shove nailed foes with Repulse (E) 25 times',
        target: 25,
      },
      {
        key: 'mechKills',
        label: 'Scrap Heap',
        howTo: 'Destroy 10 foes while piloting the Mecha Massacre mech (Q)',
        target: 10,
      },
    ],
    enhancements: [
      {
        id: 'magnetic-field',
        name: 'Magnetic Field',
        description: 'Passive: a very faint blue field hangs round you. Every enemy projectile that enters it is **bent 2°** off its line, away from your centre — not much, but a shot that would have clipped you now goes by.',
      },
      {
        id: 'mag-lev',
        name: 'Mag-Lev',
        bindable: true,
        hudDescription: 'Lay a steerable track of crackling maglev ground for 10s: you float on it 50% faster, magnetised/nailed foes on it move 50% slower, coins over it never land, Repulse it to fly backward',
        description: 'Magnetise the ground. A track of **crackling red energy** runs out from your feet toward the cursor — and keeps following the cursor while it is laid, so you can **steer it** round corners, like Shadow\'s tentacle wall. The ground stays magnetised for **10 seconds**.\n\nOn your maglev ground:\n\n• **You float** — like Magic\'s Levitate, the floor\'s own hazards cannot touch you — and move **50% faster**.\n• **Magnetised foes move 50% slower** (a nail in them counts).\n• **Coins never touch the ground** — a coin over the track hangs in the air until the magnetism wears off.\n• **Repulse (E) the ground** and it throws *you*: you fly backward, away from where you aimed.\n\n14 second cooldown.',
      },
    ],
  },
  // Devotion (id `passion`). The charmer's Attraction/Perfume mastery was retired with it; this is
  // the priest's (2026-10-17). Its stat keys are new, and `passionMasteryOn` checks completion,
  // because the old mastery may have left the flag on.
  passion: {
    elementId: 'passion',
    name: 'Devotion Mastery',
    enhancedEmoji: '🕊️',
    enhancedColor: 0xe8b93a,
    requirements: [
      {
        key: 'souls',
        label: 'Shepherd',
        howTo: 'Convert 50 souls — every foe whose faith bar fills counts',
        target: 50,
      },
      {
        key: 'chariotRides',
        label: 'Swing Low',
        howTo: 'Be carried off by your own Ascendance chariot (Q) 3 times',
        target: 3,
      },
      {
        key: 'holyWaterFaith',
        label: 'Baptism of Fire',
        howTo: 'Burn foes for 150 faith in total with Holy Water (E)',
        target: 150,
      },
      {
        key: 'grenadeHits',
        label: 'Count to Three',
        howTo: 'Catch 10 foes in Holy Hand Grenade (R) blasts',
        target: 10,
      },
    ],
    enhancements: [
      {
        id: 'pray-always',
        name: 'Pray Always',
        description: 'Passive: every **8 seconds** you say a prayer of your own accord — your hands come together and a little prayer hangs over your head — and **5 seconds** later it is answered with one of:\n\n• **Shelter** — 25% less damage for 5 seconds.\n• **Mercy** — heal 50 HP.\n• **Revelation** — a ray of light from the sky gives the nearest enemy **35 faith** at once.\n\nMercy is never sent at full health, nor Revelation with nobody to shine on.',
      },
      {
        id: 'ark-of-the-covenant',
        name: 'Ark of the Covenant',
        bindable: true,
        hudDescription: 'Set down the Ark for 12s: foes who look toward it gain faith slowly. Under half faith they try to look away; over half their sight — and a player\'s aim — is pulled toward it',
        description: 'Set down the golden box of legend, up to 380px away. For **12 seconds**, every enemy who **looks toward it** gains faith slowly (5 a second).\n\n• **Under 50% faith**, enemies try to **avert their eyes** — and their aim goes with them.\n• **Over 50% faith**, their sight is **pulled toward the Ark**, a little more the more devout they are. That includes a player: their aim bends toward it.\n\nPlayers never avert their eyes; they only feel the pull once they are past half. 18 second cooldown.',
      },
    ],
  },
  // Radiation. The 2026-10-15 rework retired Sniper's Instinct / Gamma Tether; this is the mastery
  // built for the new kit (2026-10-17). Its stat keys are new, and `radiationMasteryOn` checks
  // completion, because the old mastery may have left the flag on.
  radiation: {
    elementId: 'radiation',
    name: 'Radiation Mastery',
    enhancedEmoji: '🩻',
    enhancedColor: 0x7cff3d,
    requirements: [
      {
        key: 'snipes',
        label: 'Marksman',
        howTo: 'Snipe enemies 50 times — every confirmed Railgun shot counts',
        target: 50,
      },
      {
        key: 'flickHits',
        label: 'No-Scope',
        howTo: 'Land 5 Flick Shots (needs the Click+ Flick Shot corrupt upgrade)',
        target: 5,
      },
      {
        key: 'mutations',
        label: 'Mad Scientist',
        howTo: 'Mutate 20 enemies with the hot Rod Baton (needs the F+ Mutation corrupt upgrade)',
        target: 20,
      },
      {
        key: 'barrageHits',
        label: 'Suppressing Fire',
        howTo: 'Hit 35 enemies with your Barrage (E) — each burst that lands counts once',
        target: 35,
      },
    ],
    enhancements: [
      {
        id: 'x-ray-vision',
        name: 'X-Ray Vision',
        description: 'Passive: you see straight through them. Every enemy carries a **green outline** on your screen — and the outline does not care whether they are visible. Stealthed, camouflaged, faded or hiding, **you can see where they are**.',
      },
      {
        id: 'test-dummy',
        name: 'Test Dummy',
        bindable: true,
        hudDescription: 'Throw out a 25 HP test dummy tied to you by a green link. Until it dies you cannot be hurt — every hit runs down the link into it — and bots switch to attacking it',
        description: 'Throw out a **crash-test dummy**, tied to you by a faint **green link**. It has **25 HP**.\n\nUntil the dummy dies, **you cannot be hurt**: every hit that would land on you runs down the link and into the dummy instead. Bots and husks know it — they **switch to attacking the dummy**, and shots that hit it stop there.\n\nIt stands for 12 seconds if nobody breaks it, and it takes your own airdrop for you, like the bunker does.\n\n16 second cooldown.',
      },
    ],
  },
  // Quantum's mastery is unlike every other: its three enhancements are not a passive and a
  // bindable of Quantum's own but three *permissions* on the customization page — see
  // `QuantumLoadout.ts`. None of them is bindable, so Quantum
  // has no C ability of its own: its sixth slot puts another element's there.
  quantum: {
    elementId: 'quantum',
    name: 'Quantum Mastery',
    enhancedEmoji: '🌀',
    enhancedColor: 0x2a7f8a,
    requirements: [
      {
        key: 'entangled',
        label: 'Many Worlds',
        howTo: 'Entangle 8 elements in the Entanglement Lab (Fire and Water count)',
        target: 8,
        isBest: true,
      },
      {
        key: 'shifts',
        label: 'Collapse',
        howTo: "Shift element 250 times mid-fight by pressing another slot's key",
        target: 250,
      },
      {
        key: 'wins',
        label: 'Superposition',
        howTo: 'Win 10 fights as Quantum',
        target: 10,
      },
      {
        key: 'spreadWins',
        label: 'Full Spread',
        howTo: 'Win 5 fights as Quantum having used all five slots in the fight',
        target: 5,
      },
    ],
    enhancements: [
      {
        id: 'borrowed-passive',
        name: 'Borrowed Passive',
        description: "Carry one mastery passive from any entangled element whose mastery you have completed — Fire's Burning Body, Air's dodge, whichever one you choose on Quantum's customization page. It is always on, like it would be on its own element.",
      },
      {
        id: 'sixth-slot',
        name: 'Sixth Slot',
        description: 'A sixth slot, on C, carrying any mastery ability from any entangled element whose mastery you have completed. Pressing C makes you that element for the cast, exactly as the five slots do; the ability keeps its own cooldown.',
      },
      {
        id: 'alternate-collapse',
        name: 'Alternate Collapse',
        description: "Your Q slot can be switched to its element's alternate ultimate, when that element has one unlocked.",
      },
    ],
  },
  sugar: {
    elementId: 'sugar',
    name: 'Pain Mastery',
    enhancedEmoji: '🩸',
    enhancedColor: 0x7a0c14,
    requirements: [
      { key: 'barrageHits', label: 'Punching Bag', howTo: 'Land punches from Barrage (E)', target: 400 },
      { key: 'selfDamage', label: 'Glutton for Punishment', howTo: 'Deal 1500 damage to yourself with Torture (R)', target: 1500 },
      { key: 'slamHits', label: 'Follow Through', howTo: 'Hit enemies with the leap slam (F, then F again)', target: 50 },
      { key: 'standRevives', label: 'Down But Not Out', howTo: 'Get back up with Final Stand (Q)', target: 10 },
    ],
    enhancements: [
      {
        id: 'endure',
        name: 'Endure',
        description: 'Passive: you can lose at most 50 health to enemies every 3 seconds. Anything past that still gives you pain, but does no damage. You also take less damage the more pain you hold, up to 33% less at 200.',
      },
      {
        id: 'pain-amplifier',
        name: 'Pain Amplifier',
        bindable: true,
        hudDescription: 'Kick a wave that plants a charge fed by damage',
        description: 'Kick forward and send out a wave of crackling red energy. Every enemy it hits carries a charge for 8 seconds, then it goes off. The more damage they take while they carry it, the wilder the lightning gets and the bigger the blast: 14 damage plus 40% of what they took, up to 90. 14 second cooldown.',
      },
    ],
  },
  joviality: {
    elementId: 'joviality',
    name: 'Festivity Mastery',
    enhancedEmoji: '🐐',
    enhancedColor: 0xb3121c,
    requirements: [
      { key: 'giftsOpened', label: 'Better to Give', howTo: 'Have enemies open your gifts', target: 120 },
      { key: 'presentsOpened', label: 'And to Receive', howTo: 'Open presents from your own tree', target: 80 },
      { key: 'wishesGranted', label: 'Dear Santa', howTo: 'Have wishes on your Wishlist come true', target: 40 },
      { key: 'wrapped', label: 'With a Bow On', howTo: 'Shut enemies in a present with Wrap', target: 60 },
    ],
    enhancements: [
      {
        id: 'jov-naughty',
        name: 'Naughty',
        description: 'Passive: half of your gifts are mimics that bite for 14 damage when an enemy opens them. They still hold their boost. Mimics also spawn from your tree, run to you, latch on and heal you 3 health a second for 8 seconds each.',
      },
      {
        id: 'jov-pierce',
        name: "Sinner\'s Pierce",
        bindable: true,
        hudDescription: 'Throw a sharpened candy cane through everyone',
        description: 'Throw a sharpened candy cane that goes through every enemy. It deals 16 damage plus 4 for every boost you have, up to 90, and makes all their gifts and wishes 15% weaker for the rest of the match. Any present it hits is destroyed, yours included. 10 second cooldown.',
      },
    ],
  },
  gravity: {
    elementId: 'gravity',
    name: 'Gravity Mastery',
    enhancedEmoji: '☄️',
    enhancedColor: 0xaa66ff,
    requirements: [
      { key: 'pierceHits', label: 'Four Hands', howTo: 'Hit enemies with Gravity Pierce', target: 400 },
      { key: 'meteorsReaped', label: 'Stone Harvest', howTo: 'Shatter your own falling meteors with Gravity Reap', target: 60 },
      { key: 'floatLaunches', label: 'Lift Off', howTo: 'Hit weightless enemies and send them flying', target: 40 },
      { key: 'jetRams', label: 'Head On', howTo: 'Ram airborne enemies with the Unbounded jet', target: 15 },
    ],
    enhancements: [
      {
        id: 'force-of-nature',
        name: 'Force of Nature',
        description: 'Passive: the first enemy shot that comes at you is caught and held behind you, with everything it does. Right-click throws it back for 300% more damage. Gravity Reap splits it into a tight burst of five, each dealing a third of that.',
      },
      {
        id: 'apocalypse',
        name: 'Apocalypse',
        bindable: true,
        hudDescription: 'Drop your planned meteors on the cursor. Right-click to plan again',
        description: 'The first use plans it: click to place meteors out of a budget, scroll to size them, and press again to drop them all. Every use after that drops the same pattern centred on your cursor. Right-click plans a new one. The largest size covers the whole screen but its corners: it takes the entire budget and 25 ultimate charge. 12 second cooldown.',
      },
    ],
  },
};

export function getMasteryDef(elementId: string): MasteryDef | undefined {
  return MASTERY_DEFS[elementId];
}

/** `{ shift: ability id }` for an element with an active mastery ability, else empty. What the arena and the wire carry. */
export function masteryBinds(elementId: string): Record<string, string> {
  const enh = getBindableEnhancements(elementId)[0];
  return enh ? { [MASTERY_SLOT]: enh.id } : {};
}

/** The active mastery ability of an element (a list of at most one). */
export function getBindableEnhancements(elementId: string): MasteryEnhancement[] {
  return (MASTERY_DEFS[elementId]?.enhancements ?? []).filter((e) => e.bindable);
}

export function getEnhancement(elementId: string, enhId: string): MasteryEnhancement | undefined {
  return MASTERY_DEFS[elementId]?.enhancements.find((e) => e.id === enhId);
}

export function isMasteryComplete(elementId: string): boolean {
  const def = MASTERY_DEFS[elementId];
  if (!def) return false;
  return def.requirements.every((r) => PlayerData.getMasteryStat(elementId, r.key) >= r.target);
}

/** Elements whose old saves may carry a retired mastery's switch, left on: the new one has to be finished as well. */
const REDONE = new Set(['fortune', 'gluttony', 'psychic', 'magnet', 'radiation', 'passion', 'sound', 'dream', 'gravity']);

/** Whether the player's own mastery of an element really counts in a fight. The switch alone is not enough for a redone one. */
export function isMasteryLive(elementId: string): boolean {
  return PlayerData.isMasteryEnabled(elementId) && (!REDONE.has(elementId) || isMasteryComplete(elementId));
}
