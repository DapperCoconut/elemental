/**
 * Which sound every ability makes.
 *
 * `Fighter.stampCast` is the one place every ability in the game funnels through —
 * element abilities, mastery bindables, charge-and-release abilities that stamp
 * their own cooldown — so a single table here gives all ~200 of them a voice.
 *
 * Entries are either a bare recipe name or `[name, rate, volume]`, where `rate`
 * multiplies every frequency in the recipe (0.7 = a fifth down and heavier, 1.4 =
 * lighter and faster). Reusing one recipe at several pitches is deliberate: it is
 * how the game gets 200 distinct-sounding abilities out of ~140 recipes, and it
 * keeps a family of related abilities audibly related.
 *
 * Anything not listed still makes a sound — `soundForAbility` falls back to a
 * generic cast shaped by the ability's key (Click is light and fast, Q is huge)
 * and tinted by the element's voice. New abilities are therefore never silent.
 */

/** `[recipe, rate, volume]` — rate and volume optional. */
type Entry = string | [string, number] | [string, number, number];

export const ABILITY_SOUNDS: Record<string, Entry | null> = {
  // ── Fire ──
  'fireball': 'fireball',
  'flame-dash': ['flame-burst', 1.3, 0.85],
  // The charge being planted — FireKit plays the explosion itself when the fuse runs out.
  'pressure-bomb': ['flame-burst', 0.75, 0.5],
  'flame-body': ['inferno', 1.15, 0.6],
  'flame-nuke': 'explosion-large',
  // The beam opening — FireKit plays the detonation itself if it lasts the full six seconds.
  'supernova': ['beam-fire', 0.7, 0.9],

  // ── Water ──
  'water-cut': 'water-jet',
  'splash': 'splash',
  'geyser': 'geyser',
  'pressure-dagger': ['water-jet', 1.5, 0.9],
  'pain-rain': 'rain',
  'bubble-barrage': ['bubble', 0.8, 1],

  // ── Air (the assassin) — AirKit plays each sound itself, at the moment it lands ──

  // ── Earth ──
  'bash': ['stone-slam', 1.35, 0.9],
  'repair': ['stone-rise', 1.25, 0.85],
  'rock-dance': 'rock-throw',
  'quake': 'quake',
  'golem-ritual': 'golem-ritual',
  'biome-builder': ['golem-ritual', 0.8, 1.1],

  // ── Life ──
  'petal-shotgun': 'petal-burst',
  'plant': ['vine-grow', 1.2],
  'grow': 'bloom',
  'thorns': 'thorn',
  'thorn-drag': ['tentacle', 0.9, 1.15],

  // ── Ice ──
  'ice-spike': 'ice-shard',
  'frost-blast': 'frost-blast',
  'block-up': 'ice-wall',
  'skate': 'skate',
  'frozen-solid': 'ice-shatter',

  // ── Electricity ──
  'electro-ball': 'zap',
  'electro-dash': ['zap', 1.3, 0.85],
  'kinetic-discharge': 'thunder',
  'pain-battery': 'electric-charge',
  'restart': 'robot-power',

  // ── Metal ──
  'metal-slash': 'slash',
  'metal-flail-craft': 'anvil',
  'metal-blood-transfusion': ['status-drain', 0.9, 1.1],
  'metal-chain-tether': 'chain',
  'metal-clot-armor': ['shield-up', 0.8, 1.1],

  // ── Shadow ──
  'shadow-caltrop': ['chain', 1.4, 0.55],
  'tentacle': 'tentacle',
  'snap-trap': 'trap-snap',
  'tentacle-wall': ['tentacle', 0.7, 1.2],
  'black-hole': 'black-hole',
  'grim-gloom': ['black-hole', 0.6, 0.9],

  // ── Soul ──
  'soul-lantern': 'lantern',
  'soul-arise': 'ghost-wail',
  'soul-grave': 'bone',
  'soul-death-whistle': 'whistle',
  'soul-turn': 'ghost-wail',

  // ── Time (element id `sand`) ──
  'time-barrage': ['sand', 1.5, 0.85],
  'time-warp': 'time-warp',
  'time-remain': 'rewind',
  'time-halt': 'time-halt',
  'time-timeless': ['time-halt', 0.7, 1.15],

  // ── Crystal ──
  'crystal-laser': ['light-beam', 1.15],
  'crystal-place': 'crystal-chime',
  'crystal-atune': 'prism',
  'crystal-portal': 'portal',
  'crystal-trick': 'crystal-shatter',

  // ── Light ──
  'light-lance': 'light-beam',
  'blink': 'blink',
  'prism-ramp': 'prism',
  'light-trick': 'teleport',
  'light-supernova': ['light-beam', 0.7, 1],

  // ── Gravity ──
  'space-slash': 'space-slash',
  'meteor-rain': 'meteor',
  'space-slam': 'gravity-slam',
  'grav-bomb': ['black-hole', 1.45, 0.9],
  'lunar-landing': 'moon-landing',

  // ── Sound ──
  'baton': ['drum-hit', 1.6, 0.45],
  'crescendo': ['sonic-pulse', 1.3, 0.7],
  'fermata': ['drum-hit', 0.7, 0.9],
  'hum': ['sonic-pulse', 1.7, 0.5],
  'call-of-the-void': ['train-horn', 1.6, 0.75],

  // ── Echo (element id `echo`) ──
  'echo-shot': 'echo-ping',
  'echo-guess': ['echo-ping', 0.8],
  'echo-lantern': 'lantern',
  'echo-bat': ['screech', 1.6, 0.8],
  'echo-eclipse': ['sonic-pulse', 0.6, 1.2],

  // ── Subterfuge (element id `subterfuge`) ──
  'sub-cutter': 'stab',
  'sub-spray': 'claw',
  'sub-recruit': 'money',
  'sub-bribe': ['money', 0.85],
  'sub-treachery': 'curse-cast',

  // ── Venom (element id `slime`) ──
  'venom-inject': ['acid-spray', 1.5, 0.7],
  'pick-your-poison': ['slime-splat', 1.6, 0.8],
  'acid-reflux': ['acid-spray', 0.8, 1.1],
  'venom-burrow': 'burrow',
  'acid-apocalypse': ['acid-spray', 0.6, 1.35],

  // ── Oil ──
  'drone-command': 'drone-buzz',
  'barrel-roll': 'oil-splash',
  'drone-destroy': 'explosion-small',
  'shield-gen': 'shield-up',
  'train-morph': 'train-horn',

  // ── Magnet ──
  'magnet-coin': ['money', 1.6, 0.5],
  'magnet-repulse': ['magnet-pull', 0.75, 1],
  'magnet-nail': 'nail',
  'magnet-spike': ['magnet-pull', 1.2, 0.8],
  'magnet-mecha': ['electric-charge', 0.6],
  // Magnet Mastery: the kit plays the track going down itself.
  'mag-lev': null,
  // Sound Mastery: the kit plays every key of the piano itself.
  'forte-piano': null,
  'ark-of-the-covenant': null,

  // ── Fate ──
  'fate-card-throw': 'card-throw',
  'fate-side-shuffle': 'card-shuffle',
  'fate-dice-of-doom': ['sparkle', 0.85],
  'fate-cursed-talisman': 'card-throw',
  'fate-all-in': 'jackpot',

  // ── Math (element id `magic`) ──
  'math-crunch': ['whoosh', 0.8],
  'math-integrate': ['crystal-chime', 1.2],
  'math-rate': ['dark-drain', 1.1],
  'math-derive': ['crystal-shatter', 0.9],
  'math-42': 'incantation',

  // ── Growth ──
  'growth-click': ['slime-splat', 1.25, 0.9],
  'growth-evolve': 'mutate',
  'growth-virus': ['spore', 1.3, 0.9],
  'spore-spray': 'spore',
  'auxiliary-growth': ['mutate', 0.7, 1.2],

  // ── Gunpowder ──
  'gunpowder-musket-shot': 'musket',
  'gunpowder-explosive-retreat': 'explosion-small',
  'gunpowder-fire-at-will': ['musket', 1.15, 0.85],
  'gunpowder-arsenal-expansion': 'reload',
  'gunpowder-blunderblast': ['shotgun', 0.75, 1.25],

  // ── Hunt — hunter form ──
  'hunt-crossbow': 'crossbow',
  'hunt-blast': 'shotgun',
  'hunt-grenade': 'grenade-throw',
  'hunt-trail': 'trap-set',
  'hunt-release-beast': 'beast-transform',
  // ── Hunt — beast form ──
  'hunt-slash': 'claw',
  'hunt-pounce': ['roar', 1.45, 0.75],
  'hunt-roar': 'roar',
  'hunt-grapple': 'grapple',
  'hunt-blood-scent': 'status-mark',
  // ── Hunt — hybrid form ──
  'hunt-hybrid-shotgun': ['shotgun', 1.1, 0.95],
  'hunt-roll': 'dash',
  'hunt-hook': 'chain',
  'hunt-adrenaline': 'status-haste',
  'hunt-give-in': ['beast-transform', 0.8, 1.2],

  // ── Rubber ──
  'rubber-punch': ['boing', 1.35, 0.9],
  'rubber-sling': 'stretch',
  'rubber-bounce-form': 'boing',
  'rubber-band': 'snap-back',
  'rubberage': ['boing', 0.6, 1.3],

  // ── Silence ──
  // Fear (element id `silence`) — FearKit plays each ability's own sound; these are the cast cues under them.
  'fear-phobia': ['hush', 1.35, 0.6],
  'fear-grasp': ['tentacle', 0.9, 0.7],
  'fear-gaze': ['dark-drain', 0.8, 0.7],
  'fear-manifest': 'curse-cast',
  'fear-claustrophobia': ['quake', 0.7],
  'fear-massacre': ['whoosh', 0.7, 0.8],
  'fear-haunt': ['heartbeat', 0.8],
  'fear-signature': ['hush', 0.7],
  'fear-descent': ['dark-drain', 0.6],
  'fear-fall': ['stone-rise', 0.6],

  // ── Technology ──
  'tech-cruncher': 'glitch',
  'tech-ads': 'error-popup',
  'tech-zip': 'upload',
  'tech-webdrag': ['glitch', 0.8, 1.05],
  'tech-admin': ['robot-power', 0.9, 1.2],

  // ── Plasma ──
  'plasma-burst': 'plasma-arc',
  'plasma-arena': ['plasma-arc', 0.7, 1.1],
  'plasma-current': 'electric-charge',
  'plasma-chaos-blades': 'chaos',
  'plasma-pure-chaos': ['chaos', 0.7, 1.35],

  // ── Creation ──
  'dagger-spray': ['stab', 1.2, 0.9],
  'charged-bolt': ['beam-fire', 1.3, 0.85],
  'wrench-plans': 'gear-turn',
  'creation-block': 'craft-complete',
  // The button going down — CreationKit plays each beam and detonation itself.
  'self-destruct': ['beam-charge', 1.4, 0.7],

  // ── Dream ──
  // Sandmen fire eight a second, so the crack is pitched up and kept quiet; the dream pistols
  // add their own blast on top in the kit.
  'dream-sandmen': ['musket', 2.3, 0.22],
  'dream-delve': ['dream-chime', 0.8, 1],
  'dream-pillow-fight': 'pillow',
  'dream-sleep-tight': ['crossbow', 1.5, 0.7],
  'dream-nightmare': 'nightmare',

  // ── Paint (id `chalk`) ──
  // Splotch voices itself in the kit (it fires several times a second).
  'paint-splotch': null,
  'paint-orange': ['oil-splash', 1.3, 0.6],
  'paint-congeal': ['slime-splat', 0.7, 0.8],
  'paint-still-life': ['ui-open', 0.9, 0.9],
  'paint-masterpiece': ['craft-complete', 1.1],

  // ── Magma ──
  'magma-blunder': ['flame-burst', 0.85, 1.2],
  'magma-hotshot': ['sizzle', 0.85, 1.3],
  'magma-drink': ['inferno', 0.8, 1.15],
  'magma-core': ['stone-rise', 0.85, 1.35],
  'magma-limoncello': ['roar', 0.8, 0.9],

  // ── Wax ──
  'wax-stinger-strikes': ['spear-throw', 1.35, 0.75],
  'wax-swarm': ['whoosh', 1.65, 0.7],
  'wax-candle-mount': ['holy-chord', 1.5, 0.65],
  'wax-hive-hearth': ['stone-rise', 1.35, 0.7],
  'wax-sticky-bombs': ['grenade-launch', 1.25, 0.75],

  // ── Clay ──
  'clay-slam': ['stone-slam', 0.82, 0.95],
  'clay-rupture': ['rock-throw', 1.12, 0.95],
  'clay-clot': ['shield-up', 0.72, 0.85],
  'clay-slink': ['sand', 0.7, 0.9],
  'clay-fuse': ['mutate', 0.78, 1.05],
  'give-life': ['craft-complete', 0.72, 0.9],

  // ── Illusion ──
  'illusion-crack-shot': ['crossbow', 1.25, 0.85],
  'illusion-veil': ['prism', 0.85, 1.05],
  'illusion-relocate': 'blink',
  'illusion-guise': ['portal', 1.4, 0.8],
  'illusion-dance': ['teleport', 0.8, 1.15],

  // ── Sand (element id `dune`) ──
  // The click is voiced by the kit per shot so the golden barrel can be heard as a different
  // gun; the rest is masonry coming up out of the floor, wind, and something very large under
  // the sand. The Q takes the trap, not the worm — the worm announces itself when it arrives.
  'dune-striker': ['ui-click', 0.2, 1.5],
  'dune-ruins': ['stone-rise', 0.85, 1.15],
  'dune-pyramid': ['golem-ritual', 0.9, 0.85],
  'dune-sandwalk': ['stone-rise', 1.25, 0.7],
  'dune-final-trail': ['holy-chord', 0.7, 0.9],

  // ── Paper ──
  // The click and the Q are three abilities each, so both take a neutral page-turn rather than
  // committing to one book's sound — the kit plays the book-specific one itself on top.
  'paper-storybook': ['ui-page', 0.7, 1.15],
  'paper-plane': ['whoosh', 0.8, 1.4],
  'paper-shuriken': ['whoosh', 0.9, 0.8],
  'paper-mache': ['trap-set', 0.85, 1.05],
  'paper-climax': ['spellbook', 1.0, 0.75],

  // ── Gold (id `fortune`) ──
  // A rustle of grass, a till for the purse, a handful of balls thrown, the cane's thrust and a fanfare.
  'fortune-fray': ['whoosh', 0.35, 1.7],
  'fortune-advance': ['money', 0.7, 1.15],
  'fortune-billiards': ['whoosh', 0.6, 0.85],
  'fortune-heart': ['hit-heavy', 0.55, 1.3],
  'fortune-rebirth': ['beam-charge', 0.95, 0.7],
  // Gold Mastery: the kit plays the dagger itself.
  'no-pain-no-gain': null,

  // ── Tempest ──
  'tempest-gale': ['gust', 1.3, 0.75],
  'tempest-kick': ['whoosh', 1.1, 0.9],
  'tempest-front': ['tornado', 0.9, 0.65],
  'tempest-updraft': ['gust', 0.7, 0.9],
  'tempest-forecast': ['grapple', 0.8, 1.0],

  // ── Pressure ──
  // Everything is voiced on the release: a piston, a floor slab, a pulse, a hiss and the boiler.
  'pressure-punch': ['hit-heavy', 0.75, 0.8],
  'pressure-slam': ['stone-slam', 0.95, 0.85],
  'pressure-point': ['curse-cast', 0.75, 0.9],
  'pressure-release': ['sizzle', 1.0, 0.7],
  'pressure-exceed': ['beam-charge', 1.0, 0.6],

  // ── Astra ──
  // A crackle of solar shots, the flare's roar, a thunderclap, the wormhole and the star waking.
  'astra-antimatter': ['portal', 1.6, 0.45],
  'astra-supernova': ['flame-burst', 0.8, 0.9],
  'astra-fusion': ['flame-burst', 1.5, 0.7],
  'astra-comet': ['beam-charge', 1.6, 0.6],
  'astra-singularity': ['holy-chord', 0.5, 0.9],

  // ── Memory ──
  // A flicked shard, the static beam letting go, a white sweep, a recording and a pulse of dread.
  'memory-forget': ['glitch', 2.0, 0.4],
  'memory-snatch': ['glitch', 0.8, 0.85],
  'memory-rebirth': ['light-beam', 1.3, 0.7],
  'memory-repression': ['glitch', 0.6, 0.75],
  'memory-trauma': ['dark-drain', 0.8, 0.85],

  // ── String ──
  // A whipped line, a scuttle, a purple cord, a wooden clack and silk winding tight.
  'string-snag': ['whip', 1.5, 0.45],
  'string-spider-dance': ['tentacle', 1.5, 0.7],
  'string-hexing-strand': ['curse-cast', 1.1, 0.7],

  // ── Snow ── (SnowKit plays the impacts; these are the cast cues)
  'snow-ball': ['whoosh', 1.4, 0.4],
  'snow-shovel': ['whoosh', 0.8, 0.5],
  'snow-blow': ['skate', 0.7, 0.6],
  'snow-machine': ['stone-rise', 1.5, 0.5],
  'snow-bite': ['frost-blast', 0.7, 0.7],

  // ── Space ── (SpaceKit plays the impacts; these are the cast cues)
  'space-slice': ['stab', 1.2, 0.35],
  'space-constrict': ['space-slash', 0.9, 0.6],
  'space-swap': ['portal', 1.3, 0.5],
  'space-blitz': ['electric-charge', 1.4, 0.55],
  'space-crumple': ['blink', 0.7, 0.8],

  // ── Joviality ── (JovialityKit plays the shatters, unwrapping and tree; these are the cast cues)
  'jov-ornament': ['whoosh', 1.6, 0.35],
  'jov-gift': ['crystal-chime', 1.2, 0.5],
  'jov-wishlist': ['crystal-chime', 0.8, 0.45],
  'jov-pacify': ['skate', 1.4, 0.6],
  'jov-tree': ['stone-rise', 1.3, 0.6],
  // ── Stone ── (StoneKit plays the impales, blasts, pins and lightning; these are the cast cues)
  'stone-sail': ['curse-cast', 1.5, 0.25],
  'stone-rune': ['stone-rise', 1.0, 0.4],
  'stone-pin': ['nail', 1.4, 0.4],
  'stone-awaken': ['stone-rise', 0.7, 0.5],
  'stone-call': ['golem-ritual', 0.8, 0.6],
  // ── Friction ── (FrictionKit plays the grinds, blasts, sparks and the slip; these are the cast cues)
  'fric-slide': ['dash', 1.3, 0.3],
  'fric-grind': ['skate', 0.8, 0.4],
  'fric-eight': ['blink', 1.4, 0.3],
  'fric-dance': ['whoosh', 1.2, 0.35],
  'fric-fault': ['quake', 0.5, 0.5],

  // ── Slime (id `goo`) ── (GooKit plays the splats, slams, catches and the rain; these are the cast cues)
  'goo-launch': ['boing', 1.1, 0.25],
  'goo-snack': ['bubble', 1.4, 0.3],
  'goo-shield': ['slime-splat', 0.9, 0.35],
  'goo-slide': ['slime-splat', 0.7, 0.35],
  'goo-rain': ['slime-splat', 0.6, 0.5],
  // ── Silence (id `mute`) ── (SilenceKit plays the shots, stabs, reloads and blood; these are the cast cues)
  'mute-technique': null,
  'mute-hollow': ['cast-e', 0.8, 0.2],
  'mute-sanctuary': ['status-silence', 0.8, 0.4],
  'mute-focus': ['cast-f', 0.7, 0.3],
  'mute-muffle': ['hush', 0.7, 0.5],
  // ── Flint ── (FlintKit plays the throws, sparks, bursts and eruptions; these are the cast cues)
  'flint-starter': null,
  'flint-hands': ['flame-burst', 1.2, 0.4],
  'flint-fractile': ['rock-throw', 1.1, 0.45],
  'flint-refine': null,
  'flint-shock': ['inferno', 1.0, 0.6],
  // ── Laser ── (LaserKit plays the beams, field, tripwire, blink and railgun itself)
  'laser-refraction': null,
  'laser-field': null,
  'laser-tripwire': null,
  'laser-photon': null,
  'laser-splice': null,
  // ── Steel ── (SteelKit plays the swings, guns, merges and the plane; these are the cast cues)
  'steel-wrench': null,
  'steel-construct': null,
  'steel-strapon': null,
  'steel-wrangle': null,
  'steel-behemoth': ['engine', 0.5, 0.7],
  // ── Authority ── (AuthorityKit plays the swings, darts, crowd and helicopters; these are the cast cues)
  'authority-cripple': null,
  'authority-riot': null,
  'authority-gas': null,
  'authority-tase': null,
  'authority-martial': null,
  // ── Gas ── (GasKit plays the match, ghouls, clouds and every blast)
  'gas-match': null,
  'gas-ghouls': null,
  'gas-push': null,
  'gas-release': null,
  // ── Lead ── (LeadKit plays the shots, recalls, blasts and the shotgun)
  'lead-handgun': null,
  'lead-barrage': null,
  'lead-accumulate': null,
  'lead-disposal': null,
  'lead-builder': null,
  // ── Alcohol ── (AlcoholKit plays the throws, bursts, fire and the toast)
  'alcohol-flask': null,
  'alcohol-molotov': null,
  'alcohol-brewery': null,
  'alcohol-rage': null,
  'alcohol-toast': null,
  // ── Miracle ── (MiracleKit plays the bursts, strikes, teleports, blasts and the beam)
  'miracle-fortune': null,
  'miracle-twice': null,
  'miracle-tunnel': null,
  'miracle-combust': null,
  'miracle-hailmary': null,
  // ── Debt ── (DebtKit plays the rifle, the bolt, the shotgun, the claw and the Hessians)
  'debt-bolt': null,
  'debt-cycle': null,
  'debt-shark': null,
  'debt-hessians': null,
  'debt-taxes': null,
  // ── Amber ── (AmberKit plays the sling, the drones, the bones, the roar and the bite)
  'amber-sling': null,
  'amber-moskeeters': null,
  'amber-summon': null,
  'amber-ponder': null,
  'amber-king': null,
  // ── Nature ── (NatureKit plays the thorns, the sun, the cows, the wolf and the disasters)
  'nature-thorn': null,
  'nature-photo': null,
  'nature-cows': null,
  'nature-wolf': null,
  'nature-apocalypse': null,
  // ── Obsidian ── (ObsidianKit plays the bow, the eagle, the shards)
  // ── Magic (id `arcana`) ── (ArcanaKit plays every school's own sounds)
  'arcana-crux': null,
  'arcana-spellbook': null,
  'arcana-side': null,
  'arcana-meditate': null,
  'arcana-teleport': null,
  'obsidian-arrow': null,
  'obsidian-perch': null,
  'obsidian-molt': null,
  'obsidian-become': null,
  'obsidian-watch': null,
  // ── Spore ── (SporeKit plays the bursts, the drone, the mines and the clouds)
  'spore-burst': null,
  'spore-shell': null,
  'spore-mine': null,
  'spore-decompose': null,
  'spore-field': null,
  // ── Corrosion ── (CorrosionKit plays the waves, blasts and clanks; these are the cast cues)
  'crs-current': ['water-jet', 0.8, 0.35],
  'crs-rust': ['sizzle', 0.7, 0.4],
  'crs-misfire': ['error-popup', 0.8, 0.4],
  'crs-mines': ['trap-set', 0.8, 0.45],
  'crs-mount': ['geyser', 0.6, 0.6],
  // ── Eclipse ── (EclipseKit plays every strike, slam, mask and roar itself)
  'ecl-strike': null,
  'ecl-barrage': null,
  'ecl-mask': null,
  'ecl-path': null,
  'ecl-penumbra': null,
  // ── Copper ── (CopperKit plays every clank, zap and blast itself)
  'copper-pylon': null,
  'copper-chain': null,
  'copper-emp': null,
  'copper-short': null,
  'copper-overload': null,
  // ── Glass ── (GlassKit plays every chime, shatter and slash itself)
  'glass-blow': null,
  'glass-forge': null,
  'glass-temper': null,
  'glass-defenestrate': null,
  'glass-purpose': null,
  // ── Atom ── (AtomKit plays every zap, pull and blast itself)
  // ── Mirror ── (MirrorKit plays every flute note, slam, screech and shatter itself)
  'mir-flare': null,
  'mir-slam': null,
  'mir-leech': null,
  'mir-swap': null,
  'mir-fortunes': null,
  // ── Code ── (CodeKit plays every zap, keystroke, snap and crash itself)
  'cde-blast': null,
  'cde-if': null,
  'cde-codex': null,
  'cde-quit': null,
  'cde-mod': null,
  'sig-broadcast': null,
  'sig-appraise': null,
  'sig-channel': null,
  'sig-rig': null,
  'sig-over': null,
  // ── Mercury ── (MercuryKit plays its own splashes and chimes)
  'mercury-shot': null,
  'mercury-splatter': null,
  'mercury-slide': null,
  'mercury-bead': null,
  'mercury-metallurgy': null,
  // ── Economy ── (EconomyKit plays its own coins, clangs and cash)
  'eco-coins': null,
  'eco-invest': null,
  'eco-ruin': null,
  'eco-insure': null,
  'eco-trickle': null,
  // ── Harvest ── (HarvestKit plays its own sounds; the horrors are in HarvestSounds)
  'hrv-sow': null,
  'hrv-mortar': null,
  'hrv-ritual': null,
  'hrv-reap': null,
  'hrv-egg': null,
  // ── Immortality ── (ImmortalityKit plays its own sounds)
  'imm-click': null,
  'imm-e': null,
  'imm-r': null,
  'imm-f': null,
  'imm-q': null,
  'atom-electron': null,
  'atom-chaos': null,
  'atom-fluorine': null,
  'atom-bond': null,
  'atom-intrusion': null,
  // ── Void ── (VoidKit plays its own sounds)
  'void-shard': null,
  'void-horn': null,
  'void-saw': null,
  'void-repulse': null,
  'void-kin': null,
  // ── Leather ── (LeatherKit plays the cracks, shots, tramples and fire; these are the cast cues)
  'leather-whip': ['whoosh', 1.3, 0.3],
  'leather-barrel': ['reload', 1.1, 0.45],
  'leather-lasso': ['whoosh', 0.7, 0.4],
  'leather-brand': ['sizzle', 0.9, 0.45],
  'leather-steed': ['roar', 1.4, 0.55],
  // ── Passion (id `romance`) ── (RomanceKit plays the kisses, bursts and the date; these are the cast cues)
  'romance-bite': ['boing', 1.7, 0.25],
  'romance-smooch': ['whoosh', 1.4, 0.4],
  'romance-chocolates': ['grenade-throw', 1.3, 0.4],
  'romance-makeout': ['whoosh', 1.0, 0.45],
  'romance-shot': ['crystal-chime', 1.1, 0.6],
  'string-marionette': ['clang', 1.4, 0.6],
  'string-linen-tomb': ['stretch', 0.6, 0.9],

  // ── Ink ──
  // A cap gun, a slide whistle-ish whoosh, a spring, a strain and the iris pulling back.
  'ink-finger-guns': ['musket', 2.2, 0.35],
  'ink-banana': ['slime-splat', 1.4, 0.6],
  'ink-skedaddle': ['boing', 0.8, 0.8],
  'ink-anvil': ['stretch', 0.7, 0.7],
  'ink-foux-world': ['portal', 0.8, 0.8],

  // ── Myth ──
  // A whip crack, a blade, an oath, a portal, a reload — and five guns for Final Destiny.
  'myth-whip': ['whip', 1.0, 0.85],
  'myth-truth': ['slash', 0.7, 1.0],
  'myth-determination': ['holy-chord', 0.8, 0.9],
  'myth-beast': ['portal', 0.75, 1.0],
  'myth-destiny': ['reload', 0.85, 1.0],
  'myth-pistol': ['musket', 1.5, 0.6],
  'myth-shotgun': ['shotgun', 1.0, 1.0],
  'myth-grenades': ['grenade-throw', 1.0, 0.9],
  'myth-rifle': ['air-snipe', 0.75, 1.0],
  'myth-rocket': ['mortar-launch', 0.7, 1.0],

  // ── Marrow ──
  // Nothing here is a weapon being swung: four of the five are something wet being released,
  // so the set is a flick, two spawns, a whip and a swarm of fuses being lit.
  'marrow-antibody': ['nail', 0.4, 1.5],
  'marrow-macrosma': ['slime-splat', 0.85, 0.7],
  'marrow-neutralize': ['spore', 0.85, 1.25],
  'marrow-dendricles': ['whip', 0.9, 1.15],
  'marrow-mastacre': ['bubble', 1.0, 0.75],
  // Marrow Mastery: the kit voices the take-over and the let-go itself.
  'marrow-brainstem': null,
  // Wax Mastery: the smoker is held, and the kit voices each new cloud itself.
  'wax-smoke-out': null,
  // Tempest Mastery: the kit voices the dash and the throw itself.
  'tempest-gale-uppercut': null,
  // Dream Mastery: the music box is held, and the kit voices the throw and the landing itself.
  'dream-music-box': null,
  // Myth Mastery: the kit voices the portal, the catch and the release itself.
  'myth-wormhole': null,
  // ── Cloth ──
  // Nothing here is a weapon being swung: four of the five are something wet being released,
  // so the set is a flick, two spawns, a whip and a swarm of fuses being lit.
  'cloth-scarf-hand': ['whip', 0.4, 1.5],
  'cloth-needle-nexus': ['nail', 0.7, 0.85],
  'cloth-constraining-cloth': ['whip', 0.6, 0.9],
  'cloth-pincushion': ['stab', 0.7, 0.9],
  'cloth-burning-man': ['flame-burst', 0.7, 1.0],

  // ── Psychic ──
  // Nothing in the kit is physical except the whip, so nothing else gets an impact: a
  // seized ability is an incantation, foreknowledge is a blink and a coma is a sleep.
  'psychic-headache': ['whip', 0.85, 1.05],
  'psychic-mind-control': ['incantation', 0.8, 1.2],
  'psychic-dodge-destiny': ['blink', 0.85, 1.3],
  // The charge being planted — PsychicKit plays the torment itself when the fuse runs out.
  'psychic-migraine': ['incantation', 1.25, 0.5],
  'psychic-coma': ['status-sleep', 1.0, 0.65],

  // ── Radiation ──
  // The click plants a device rather than firing a weapon, so it gets a nail rather than a
  // gunshot — the railgun's own report is played by the kit when the third tracer confirms.
  'radiation-railgun': ['nail', 1.1, 0.7],
  'radiation-barrage': ['sonic-pulse', 1.3, 0.7],
  'radiation-bunker': ['stone-rise', 0.8, 0.95],
  'radiation-baton': ['flail-swing', 0.85, 1.0],
  'radiation-extermination': ['reload', 0.85, 1.1],
  // Radiation Mastery: the kit plays the throw itself.
  'test-dummy': null,

  // ── Bind ──
  // Nothing here is cast by the character; it is all asked for, so four of the five are chords
  // and incantations. Only the barrage is allowed to sound like breaking.
  'bind-daggers': ['chain', 1.5, 0.45],
  'bind-chain': ['chain', 0.9, 1.0],
  'bind-eyes': ['ghost-wail', 1.2, 0.7],
  'bind-siphon': ['beam-charge', 0.6, 0.7],
  'bind-ritual': ['judgement', 0.7, 1.0],

  // ── Savor (id: gum) ──
  'savor-cleave': ['slash', 1.2, 0.7],
  'savor-serve': ['whoosh', 1.0, 0.8],
  'savor-season': ['sparkle', 1.3, 0.8],
  'savor-cook': ['stone-slam', 0.9, 0.9],
  'savor-lunch-rush': ['roar', 1.1, 1.0],

  // ── Quantum's Third State ──
  // Every one of these is a *split*, so the row is built out of things that come apart: a
  // shatter, a teleport's fold, a stretch. The Click is near-silent on purpose — the blades are
  // permanent, and a ring that chimed every 900ms would be unbearable.
  'quantum-splicers': ['whoosh', 1.6, 0.25],
  'quantum-ability-split': ['teleport', 1.5, 0.7],
  'quantum-arena-split': ['crystal-shatter', 0.6, 1.0],
  'quantum-effect-split': ['stretch', 0.75, 0.9],
  'quantum-parasite': ['beast-transform', 0.6, 1.0],

  // ── Wood (id `gluttony`) ──
  // Silent here: GluttonyKit voices every cast itself, at the moment it actually happens (the
  // scythe's wind-up and swing are two sounds a third of a second apart; a cooked brew is drunk
  // on the release, not the press).
  'wood-carverang': null,
  'wood-oakbrew': null,
  'wood-commensalism': null,
  'wood-digest': null,
  'wood-final-harvest': null,

  // ── Death ──
  // Four of the five deal no damage, so none of them gets an impact sound — they get a drain,
  // a cut and a bell. Only the ones that touch steel are allowed to be loud, and Amputate is
  // the lowest of them: the same blade, pitched down to something that hit bone.
  'death-styx': ['dark-drain', 0.7, 1.2],
  'death-disarm': ['slash', 1.0, 0.85],
  'death-riposte': ['clang', 0.75, 0.7],
  'death-amputate': ['slash', 1.0, 0.55],
  'death-deal': ['judgement', 0.9, 0.7],

  // ── Ruin ──
  'ruin-shred': ['slash', 1.15, 0.85],
  'ruin-lockdown': ['chain', 0.8, 1.0],
  'ruin-skewer': ['spear-throw', 0.75, 1.1],
  'ruin-spikes': ['trap-set', 0.7, 1.05],
  'ruin-decay': ['curse-cast', 0.65, 1.2],

  // ── Depths ──
  'depths-piranha': ['claw', 1.3, 0.8],
  'depths-lungfish': ['water-jet', 0.85, 1.05],
  'depths-eutrophication': ['bloom', 0.9, 1.1],
  'depths-angler': ['splash', 1.2, 0.75],
  'depths-megalodon': ['roar', 0.55, 1.25],

  // ── Devotion (id `passion`) ──
  'passion-sermon': ['incantation', 1.3, 0.55],
  'passion-holy-water': ['potion-drink', 1.2, 0.7],
  'passion-grenade': ['grenade-throw', 1.0, 0.85],
  'passion-crucifix': ['holy-chord', 1.1, 0.8],
  'passion-ascendance': ['judgement', 0.85, 1.0],

  // ── Emotion (element id `conquest`) — the kit plays its own sounds at the moment each lands ──

  // ── Justice — sword stance ──
  'justice-stab': 'stab',
  'justice-coliseum': ['stone-rise', 0.9, 1.15],
  'justice-sheer-will': 'holy-chord',
  'justice-flight': 'wings',
  'justice-judgement-day': 'judgement',
  // ── Justice — spear stance ──
  'justice-spear-throw': 'spear-throw',
  'justice-bind': 'chain',
  'justice-pillar': 'stone-rise',
  'justice-descend': ['wings', 0.8, 1.15],
  'justice-seraphim': ['judgement', 1.15],

  // ── Mastery bindables ──
  'burning-body': ['inferno', 1.1, 0.7],
  'slipstream': 'gust',
  'drone-array': 'drone-buzz',
  'thorn-thrash': ['thorn', 0.85, 1.15],
  'unbreakable': 'shield-up',
  'shared-suffering': 'status-curse',
  'viral-frost': ['frost-blast', 1.2, 0.9],
  'curling-bomb': ['ice-shard', 0.9, 0.8],
  'resonance': 'sonic-pulse',
  'kinetic-shield': ['shield-up', 1.15],
  'gravity-aura': ['black-hole', 1.6, 0.7],
  'corpse-prince': 'status-buff',
  'reputation-repair': 'curse-cast',
  'cycle': 'card-shuffle',
  'plague-pal': ['stab', 0.8, 0.9],
  'acid-walker': 'sizzle',
  'natural-clot': 'status-regen',
  'springboard': ['boing', 1.1],
  'atom-nhilego': ['explosion-large', 1.2],
  'overload': ['musket', 0.9, 1.15],
  'unstoppable': 'status-invincible',
  'vibration-detection': 'echo-ping',
  'big-pockets': 'money',
  'unstable-orbital': ['plasma-arc', 0.8, 1.05],
  'weak-points': 'status-mark',
  'puppetmaster': ['curse-cast', 0.85, 1.15],

  // The rest of the mastery table. Passives never reach `stampCast`, so some of
  // these will never fire — mapping the whole table anyway means a passive that
  // is later made bindable arrives with a sound already chosen for it.
  'heatwave': 'flame-burst',
  'siphon': 'status-drain',
  'turret': 'drone-buzz',
  'reap': ['slash', 0.85, 1.1],
  'dust-screen': 'sand',
  'shadow-beacon': ['dark-drain', 0.8, 1.15],
  'crystal-shredder': 'crystal-shatter',
  'kinetic-bomb': 'explosion-medium',
  'starfall': 'meteor',
  'grave-mistake': 'bone',
  'time-bomb': ['explosion-medium', 0.9, 1.05],
  'tarot-of-fate': 'jackpot',
  'secret-upgrades': 'mutate',
  'shed-skin': ['acid-spray', 0.8, 1.2],
  'steel-shield': ['shield-up', 0.85, 1.1],
  'mortar-command': 'mortar-launch',
  'vulcanization': ['boing', 0.75, 1.15],
  'fireworks': ['explosion-small', 1.3, 0.9],
  'killer-kebab': 'spear-throw',
  'echo-bloom': ['echo-ping', 0.7, 1.15],
  'smoke-break': 'smoke',
  'chaos-storm': ['chaos', 0.75, 1.2],
  'beastling': ['roar', 1.5, 0.75],
  'weep': 'ghost-wail',
  'unsatiable': ['land', 1.4, 0.7],
  'tempered-temptation': ['crystal-shatter', 0.7, 1.1],
  'obsidian-coat': ['crystal-shatter', 0.6, 0.7],
  'inevitability': ['clock-tick', 0.8, 1.15],
  'delay-the-inevitable': ['clock-tick', 0.95, 0.42],
  // Yin-Yang voices itself in the kit when the bars open.
  'yin-yang': null,
  // Pre-move voices itself (the clock strike, then the punish) on the kit's own clock.
  'pre-move': null,
  'camo-fade': ['smoke', 0.7, 0.75],
  'release-the-kraken': ['roar', 1.0, 0.45],
  // The market goes up like the other three placements, a shade brighter — it is a stall rather
  // than a wall.
  market: ['stone-rise', 0.9, 1.15],
  // Slime: a slab of half-set ooze coming out of the arm, and a body that came apart instead of
  // dying. Both are the wettest, lowest sounds in the table on purpose.
  oobleck: ['slime-splat', 0.55, 1.05],
  'slime-split': ['slime-splat', 0.4, 1.1],
};

/**
 * Per-element pitch tint for the generic fallback, so an unlisted fire ability
 * still sounds hotter and lower than an unlisted air ability. Elements missing
 * from this table use 1.
 */
const ELEMENT_PITCH: Record<string, number> = {
  fire: 0.9, water: 1.05, air: 1.3, earth: 0.72, life: 1.12,
  ice: 1.35, electricity: 1.2, metal: 0.95, shadow: 0.68, soul: 0.8,
  sand: 1.0, crystal: 1.4, light: 1.45, gravity: 0.65, sound: 0.85,
  echo: 1.25, subterfuge: 1.0, slime: 0.88, oil: 0.78, magnet: 1.15,
  fate: 1.2, magic: 1.1, growth: 0.92, gunpowder: 0.8, hunt: 0.85,
  rubber: 1.05, silence: 0.75, technology: 1.3, plasma: 1.25,
  creation: 1.0, dream: 1.2, justice: 0.95, king: 0.6, chalk: 1.35, illusion: 1.15, conquest: 0.85,
  magma: 0.7, wax: 1.3, clay: 0.88, depths: 0.72, passion: 1.28, ruin: 0.7, dune: 0.76, paper: 1.18,
  death: 0.6, fortune: 1.08, cloth: 1.12, marrow: 0.92, tempest: 1.15, psychic: 1.22, myth: 0.78,
  radiation: 1.12, bind: 0.66, gum: 0.86, gluttony: 0.82, pressure: 0.8, ink: 1.1, snow: 1.15, space: 1.05, joviality: 1.2, leather: 0.9, romance: 1.25, stone: 0.7, friction: 1.0, goo: 1.15, mute: 0.85, flint: 0.95, laser: 1.1, steel: 0.78, authority: 0.9, gas: 0.95, lead: 0.82, alcohol: 0.9, miracle: 1.3, debt: 0.8, nature: 1.05, obsidian: 0.95, spore: 0.85, corrosion: 0.72, void: 0.75, eclipse: 1.0, copper: 0.9, glass: 1.25, atom: 1.15, mirror: 0.85, code: 1.2, signal: 1.15, mercury: 0.95, economy: 1.05, harvest: 0.8, immortality: 1.0, sugar: 1.1, forsake: 0.7, alkaline: 0.92, adrenaline: 1.15,
};

/** Key → generic recipe. Shapes an unlisted ability by how big its slot implies it is. */
const SLOT_FALLBACK: Record<string, string> = {
  'Click': 'cast-click',
  'E': 'cast-e',
  'R': 'cast-r',
  'F': 'cast-f',
  'Q': 'cast-q',
};

export interface ResolvedAbilitySound {
  sound: string;
  rate: number;
  volume: number;
}

/**
 * Resolves an ability to a sound. Returns null only for abilities explicitly
 * mapped to silence — everything else gets at least the generic cast for its slot.
 */
export function soundForAbility(
  abilityId: string,
  elementId?: string,
  displayKey?: string,
): ResolvedAbilitySound | null {
  const entry = ABILITY_SOUNDS[abilityId];
  if (entry === null) return null;

  if (entry !== undefined) {
    if (typeof entry === 'string') return { sound: entry, rate: 1, volume: 1 };
    return { sound: entry[0], rate: entry[1] ?? 1, volume: entry[2] ?? 1 };
  }

  // Unmapped: generic cast, shaped by slot and tinted by element.
  const sound = SLOT_FALLBACK[displayKey ?? ''] ?? 'cast-e';
  return { sound, rate: ELEMENT_PITCH[elementId ?? ''] ?? 1, volume: 0.9 };
}
