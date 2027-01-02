/**
 * The dossier line every element card prints: what the class *is*, and how much it asks
 * of the person playing it.
 *
 * The selection screens used to say nothing about an element except its name and a glyph,
 * which meant the only way to find out that Conquest is a real-time strategy board or that
 * Chalk wants you to draw with the mouse was to lose a match to it. One table, read by the
 * card grid, so a roster of fifty reads as fifty distinct characters rather than fifty
 * coloured circles.
 *
 * `complexity` is a 1–5 star rating of *demand on the player*, not power:
 *
 *   1  five keys, no resource, no timing — press them and they work
 *   2  one bar or one stance to keep an eye on
 *   3  a resource economy or a board of placed objects to maintain
 *   4  two interacting systems, or a form that changes what every key does
 *   5  a whole second game running alongside the fight
 */
export interface ElementProfile {
  /**
   * Two or three words naming the archetype, printed over the element's name. Uppercased
   * at draw time, so write it in caps here only where the word genuinely is one.
   */
  archetype: string;
  /** One sentence of class fantasy, **80 characters max** — it is set at 10px in a 150px column. */
  blurb: string;
  /** 1–5. See the scale above. */
  complexity: number;
}

export const ELEMENT_PROFILES: Record<string, ElementProfile> = {
  // ── The base five ───────────────────────────────────────────────────
  fire: {
    archetype: 'Glass Cannon',
    blurb: 'Rush-down brawler with the fastest damage in the game — just do not cook yourself doing it.',
    complexity: 1,
  },
  water: {
    archetype: 'All-Rounder',
    blurb: 'All-rounder with reach, slows and speed — the clean place to learn the game.',
    complexity: 1,
  },
  life: {
    archetype: 'Gardener',
    blurb: 'Defensive summoner who fights from behind a garden that takes the hits for you.',
    complexity: 2,
  },
  air: {
    archetype: 'Assassin',
    blurb: 'Stealth assassin who hides, waits, and puts everything into one stab.',
    complexity: 3,
  },
  earth: {
    archetype: 'Bulwark',
    blurb: 'Shield-first bruiser who bashes, rams, throws the plate, then becomes a titan.',
    complexity: 3,
  },

  // ── Combined ────────────────────────────────────────────────────────
  oil: {
    archetype: 'Commander',
    blurb: 'Setup commander who covers the field in drones and oil, then cashes it all in.',
    complexity: 3,
  },
  shadow: {
    archetype: 'Stalker',
    blurb: 'Hidden traps and a shadow bar that wakes the foe\'s own shadow to hunt them.',
    complexity: 2,
  },
  ice: {
    archetype: 'Controller',
    blurb: 'Climbing cryomancer who cracks, impales and sculpts foes, then shatters them.',
    complexity: 2,
  },
  growth: {
    archetype: 'Spreader',
    blurb: 'Damage-over-time spreader — infect them once and let it grow.',
    complexity: 3,
  },
  crystal: {
    archetype: 'Trickster',
    blurb: 'Trick-shot mage who banks lasers off crystals while clones copy the shot.',
    complexity: 3,
  },
  soul: {
    archetype: 'Necromancer',
    blurb: 'Backline necromancer who raises the dead to hold the front.',
    complexity: 3,
  },
  hunt: {
    archetype: 'Dual Form',
    blurb: 'Ranged hunter who turns into a melee beast on a timer, like it or not.',
    complexity: 4,
  },
  // The element id `sand` is Time; `dune` below is the actual sand element.
  sand: {
    archetype: 'Evolver',
    blurb: 'Grows through eleven eras; bubbles, rewinds and a full stop of time.',
    complexity: 4,
  },
  gravity: {
    archetype: 'Siege',
    blurb: 'Hovers on four steel tentacles, shatters meteors, and turns into a jet.',
    complexity: 4,
  },
  creation: {
    archetype: 'Tinkerer',
    blurb: 'Scavenging tinkerer who crafts bombs, weapons and toy robots mid-fight.',
    complexity: 4,
  },

  // ── Abstract ────────────────────────────────────────────────────────
  electricity: {
    archetype: 'Legionary',
    blurb: 'Roman spearman on a battery, chaining shocks through planted conduits.',
    complexity: 3,
  },
  // `slime` is Venom (it was Acid) — the id kept the old name through both reworks.
  slime: {
    archetype: 'Plague Doctor',
    blurb: 'Debuff specialist who picks a poison and makes it last far too long.',
    complexity: 4,
  },
  fate: {
    archetype: 'Gambler',
    blurb: 'Luck-based gambler playing a hand of cards you never quite choose.',
    complexity: 3,
  },
  sound: {
    archetype: 'Drum Major',
    blurb: 'Rhythm fighter who hits harder the better you keep time.',
    complexity: 4,
  },
  light: {
    archetype: 'Racer',
    blurb: 'High-speed racer who drives instead of walks and rams whatever is in the way.',
    complexity: 4,
  },

  // ── Abstract combined ───────────────────────────────────────────────
  magnet: {
    archetype: 'Scrapper',
    blurb: 'Setup scrapper who litters the floor with metal, then launches it all at once.',
    complexity: 4,
  },
  metal: {
    archetype: 'Bleeder',
    blurb: 'A knight who spills blood, drinks it back, and wears the rest as armor.',
    complexity: 3,
  },
  plasma: {
    archetype: 'Wildcard',
    blurb: 'Chaotic wildcard — everything you make can kill you too.',
    complexity: 4,
  },
  gunpowder: {
    archetype: 'Artillery',
    blurb: 'Line infantry: one slow musket, mortars, a cannon — and dies in a blast.',
    complexity: 3,
  },
  echo: {
    archetype: 'Sonar',
    blurb: 'Half-blind tracker who finds the enemy by sound.',
    complexity: 4,
  },
  rubber: {
    archetype: 'Bouncer',
    blurb: 'Wall-bouncing skirmisher who reflects shots and never stops moving.',
    complexity: 3,
  },
  magic: {
    archetype: 'Scholar',
    blurb: 'Brainy caster who fights with typed sums and graphs. Bring your arithmetic.',
    complexity: 5,
  },
  technology: {
    archetype: 'Saboteur',
    blurb: 'Disruptive saboteur who attacks the enemy’s screen as much as their body.',
    complexity: 4,
  },
  silence: {
    archetype: 'Phobia',
    blurb: 'Masked shadow: hides, cages, silences with panic, and calls a night shift.',
    complexity: 4,
  },
  subterfuge: {
    archetype: 'Thief',
    blurb: 'Crooked boss who hires a crew with dirty money and cracks bank safes.',
    complexity: 4,
  },

  // ── Divine ──────────────────────────────────────────────────────────
  justice: {
    archetype: 'Magistrate',
    blurb: 'Fights on foot and in the air, gathers evidence, and takes you to court.',
    complexity: 5,
  },
  dream: {
    archetype: 'Sandman',
    blurb: 'Twin-pistol skirmisher who puts the enemy to sleep and fights in their dream.',
    complexity: 4,
  },

  // ── Finale ──────────────────────────────────────────────────────────
  quantum: {
    archetype: 'Spliced',
    blurb: 'Slicer with its own five cuts plus five borrowed abilities, flipped on RMB.',
    complexity: 5,
  },

  // ── Unstable ────────────────────────────────────────────────────────
  radiation: {
    archetype: 'Sniper',
    blurb: 'Patient sniper who marks a target and waits for the one big shot.',
    complexity: 4,
  },
  depths: {
    archetype: 'Drowner',
    blurb: 'Floods the arena — the foe needs air, and you keep them from it.',
    complexity: 4,
  },
  psychic: {
    archetype: 'Grandmaster',
    blurb: 'Positional strategist who buffs up with chess pieces and sees attacks early.',
    complexity: 5,
  },
  ruin: {
    archetype: 'Disabler',
    blurb: 'Lockdown disabler who takes the enemy’s abilities away one by one.',
    complexity: 4,
  },
  tempest: {
    archetype: 'Storm Acrobat',
    blurb: 'Airborne knockback brawler who throws the enemy into walls.',
    complexity: 5,
  },
  myth: {
    archetype: 'Legend',
    blurb: 'Carries the world\'s legends: a returning hammer, a blade that stores blows, a stone gaze and five guns in first person.',
    complexity: 5,
  },
  marrow: {
    archetype: 'Immune System',
    blurb: 'Resource-managing summoner whose immune system does the fighting.',
    complexity: 4,
  },
  cloth: {
    archetype: 'Tailor',
    blurb: 'Legless grappler who hauls around on a scarf and fights with needles.',
    complexity: 5,
  },
  magma: {
    archetype: 'Buccaneer',
    blurb: 'Hard-drinking pirate gunner who puts off the damage taken and pays for it later.',
    complexity: 4,
  },
  chalk: {
    archetype: 'Painter',
    blurb: 'Draw-it-yourself artist — you paint your attacks with the mouse.',
    complexity: 5,
  },
  wax: {
    archetype: 'Swarm',
    blurb: 'Twenty-five bees, each with its own health. Blasts are its bane.',
    complexity: 4,
  },
  clay: {
    archetype: 'Shaper',
    blurb: 'Puppeteer who fights through an unkillable golem on the cursor.',
    complexity: 5,
  },
  paper: {
    archetype: 'Storyteller',
    blurb: 'Stance-swapping storyteller with three spellbooks, one open at a time.',
    complexity: 4,
  },
  bind: {
    archetype: 'Soul Binder',
    blurb: 'Cursed chain-bearer who ties souls and enemies to its own steps and wounds.',
    complexity: 4,
  },
  // `dune` is Sand; `sand` above is Time.
  dune: {
    archetype: 'Treasure Hunter',
    blurb: 'Climbs its own parkour for gold, sells it to a djinn and fights with what it buys.',
    complexity: 4,
  },

  // ── The seven from the old Vault ───────────────────────────────────────────────────────
  illusion: {
    archetype: 'Phantom',
    blurb: 'Evasive trickster who fills the air with fakes and is never where they look.',
    complexity: 3,
  },
  conquest: {
    archetype: 'Standard-Bearer',
    blurb: 'Army commander who raises knights and wins by playing on everyone’s feelings.',
    complexity: 3,
  },
  passion: {
    archetype: 'Priest',
    blurb: 'Pacifist priest who deals no damage — fill them with faith and they convert.',
    complexity: 3,
  },
  death: {
    archetype: 'Duellist',
    blurb: 'Counter-fencer who wins entirely off the enemy’s mistakes.',
    complexity: 4,
  },
  // `fortune` is Gold — the alchemist replaced the shopkeeper and kept the id.
  fortune: {
    archetype: 'Alchemist',
    blurb: 'Economy scaler who turns the arena into gold and buys their own power.',
    complexity: 4,
  },
  // `gum` is Savor — Acid/Venom holds the `slime` id.
  gum: {
    archetype: 'Line Cook',
    blurb: 'Cleaver-throwing cook who turns hits into food and serves it for buffs.',
    complexity: 5,
  },
  gluttony: {
    archetype: 'Support',
    blurb: 'Antlered ent healer: brews, swaps and revives allies. Deals no damage alone.',
    complexity: 4,
  },
  ink: {
    archetype: 'Trickster',
    blurb: 'Slapstick prankster with finger guns, banana peels and a falling anvil.',
    complexity: 3,
  },
  pressure: {
    archetype: 'Charger',
    blurb: 'Charge fighter — hold keys to build pressure, release to spend it.',
    complexity: 3,
  },
  memory: {
    archetype: 'Haunter',
    blurb: 'Haunter with a camera: flashes that stun, and recordings that replay the fight.',
    complexity: 4,
  },
  string: {
    archetype: 'Weaver',
    blurb: 'Web-building trapper who strings up the arena and sends spiders along it.',
    complexity: 4,
  },
  snow: {
    archetype: 'Frostbinder',
    blurb: 'Bundled-up snowman whose slows stack until the enemy can barely move.',
    complexity: 3,
  },
  space: {
    archetype: 'Spacebender',
    blurb: 'Spacebender who cuts the arena down and dashes enemies into the walls.',
    complexity: 4,
  },
  joviality: {
    archetype: 'Gift-giver',
    blurb: 'Christmas elf who wraps enemies up, gives them boosts, then takes them all back.',
    complexity: 4,
  },
  romance: {
    archetype: 'Charmer',
    blurb: 'Pink gentleman who wears enemies down, then dates them into the ground.',
    complexity: 4,
  },
  stone: {
    archetype: 'Shaman',
    blurb: 'Gravity-bound shaman who climbs, hangs from the roof and drops rocks.',
    complexity: 4,
  },
  laser: {
    archetype: 'Trickshotter',
    blurb: 'Trickshotter whose lasers hit harder with every bounce — even on himself.',
    complexity: 5,
  },
  steel: {
    archetype: 'Engineer',
    blurb: 'Military mechanic who builds spider turrets and merges them into bigger ones.',
    complexity: 4,
  },
  authority: {
    archetype: 'Enforcer',
    blurb: 'Riot cop with a shield, a baton and a crowd of protestors he can\'t control.',
    complexity: 4,
  },
  gas: {
    archetype: 'Demolitionist',
    blurb: 'Glass tank of gas who fills the arena with clouds, then lights the chain.',
    complexity: 4,
  },
  arcana: {
    archetype: 'Elementalist',
    blurb: 'Wizard who casts all five base elements, a little familiar at their side.',
    complexity: 5,
  },
  obsidian: {
    archetype: 'Marksman',
    blurb: 'Obsidian archer whose glass eagle circles the arena, catching arrowheads.',
    complexity: 4,
  },
  spore: {
    archetype: 'Hide-and-Seeker',
    blurb: 'Mushroom warrior who hides a spider-legged drone in a field of spores.',
    complexity: 5,
  },
  void: {
    archetype: 'Tower Defender',
    blurb: 'Untouchable dark being whose crystal is guarded by the void fish it calls.',
    complexity: 5,
  },
  corrosion: {
    archetype: 'Disruptor',
    blurb: 'Rusted deep-sea diver dragging an anchor; jams your abilities and mines the sea.',
    complexity: 5,
  },
  eclipse: {
    archetype: 'Brawler',
    blurb: 'Half sun, half moon: swaps twin daggers for a lunar claymore mid-swing.',
    complexity: 4,
  },
  immortality: {
    archetype: 'Summoner',
    blurb: 'A golden god with 400 power: builds champions, with mods, to fight for it.',
    complexity: 5,
  },
  harvest: {
    archetype: 'Summoner',
    blurb: 'A wendigo-skull cultist: growing seeds, amalgams, pollen and the Mimic.',
    complexity: 5,
  },
  alkaline: {
    archetype: 'Ruler',
    blurb: 'Two forms, two health bars: build, hammer and rule as Dictator or Anarchist.',
    complexity: 5,
  },
  forsake: {
    archetype: 'Excavator',
    blurb: 'A horned hell-knight with a drill: dig the floor to hell, then drop them in.',
    complexity: 5,
  },
  adrenaline: {
    archetype: 'Athlete',
    blurb: 'Every sport at once: golf, football, baseball, skating and a dunk.',
    complexity: 5,
  },
  sugar: {
    archetype: 'Berserker',
    blurb: 'A one-eyed boxer who stores the pain you deal him and punches it back.',
    complexity: 4,
  },
  economy: {
    archetype: 'Gambler',
    blurb: 'A stockbroker whose health is money: coins, loans, stocks, gold rain.',
    complexity: 5,
  },
  mercury: {
    archetype: 'Skirmisher',
    blurb: 'Liquid metal: 100 health, melts into a slime three times, poison puddles.',
    complexity: 4,
  },
  signal: {
    archetype: 'Showrunner',
    blurb: 'A gameshow host in a TV: five minigame channels both fighters play.',
    complexity: 5,
  },
  code: {
    archetype: 'Controller',
    blurb: 'A hacker of green code: a burning terminal, If statements, enemy mods.',
    complexity: 5,
  },
  mirror: {
    archetype: 'Controller',
    blurb: 'Fights with your kit: fractal copies, a stolen ability, your own ultimate.',
    complexity: 5,
  },
  atom: {
    archetype: 'Shapeshifter',
    blurb: 'An atom: grows huge or cuts itself down; every size, a new kit.',
    complexity: 5,
  },
  glass: {
    archetype: 'Assassin',
    blurb: 'Glass cannon who stores up power, then spends it all in one rush.',
    complexity: 4,
  },
  copper: {
    archetype: 'Controller',
    blurb: 'Steampunk boiler robot: plants copper pylons, then wires, fires or blows them.',
    complexity: 4,
  },
  nature: {
    archetype: 'Summoner',
    blurb: 'Lotus-crowned nature spirit running a whole food chain: grass, cows, a wolf.',
    complexity: 4,
  },
  amber: {
    archetype: 'Summoner',
    blurb: 'Paleontologist who digs up runes and raises dinosaurs made of bone.',
    complexity: 4,
  },
  debt: {
    archetype: 'Bounty Hunter',
    blurb: 'Shadow-eyed bounty hunter: hurt him and you owe him. He always collects.',
    complexity: 4,
  },
  miracle: {
    archetype: 'Gambler',
    blurb: 'Eyes-shut angel whose luck turns your shots around and never misses.',
    complexity: 4,
  },
  alcohol: {
    archetype: 'Brawler',
    blurb: 'Purple god of wine who gets everyone drunk, himself most of all.',
    complexity: 3,
  },
  lead: {
    archetype: 'Gunslinger',
    blurb: 'Shady gunman who bends bullets with magic and collects a floating arsenal.',
    complexity: 4,
  },
  flint: {
    archetype: 'Fire-starter',
    blurb: 'Masked fire-starter whose every shard stokes a burn, then detonates it.',
    complexity: 3,
  },
  mute: {
    archetype: 'Assassin',
    blurb: 'Chain-smoking assassin: pistol at range, knife up close, silence all round.',
    complexity: 4,
  },
  goo: {
    archetype: 'Caretaker',
    blurb: 'Blobby keeper of three slimes who sends them out to slam, stick and swallow.',
    complexity: 4,
  },
  friction: {
    archetype: 'Skater',
    blurb: 'Street thug on flint skates who builds speed and grinds walls into sparks.',
    complexity: 4,
  },
  leather: {
    archetype: 'Wrangler',
    blurb: 'Cowboy who lassos and brands his mark, then whips it from a leather horse.',
    complexity: 4,
  },
  astra: {
    archetype: 'Ascendant',
    blurb: 'Growing giant who gathers mass until they become a black hole.',
    complexity: 5,
  },
};

/**
 * The profile for an element id.
 *
 * Falls back rather than throwing: the campaign's corrupt realm fields display-only
 * opponents that were never on the roster, and a missing dossier must not blank a card.
 */
export function getElementProfile(id: string): ElementProfile {
  return ELEMENT_PROFILES[id] ?? {
    archetype: 'Unknown',
    blurb: 'Growing giant who gathers mass until they become a black hole.',
    complexity: 3,
  };
}
