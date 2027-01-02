/**
 * Festivity's Wishlist (R): the boosts each element really gives itself, at their best. Every row is a buff out of that
 * element's own kit, under its own name and with its own number (see `codex/<id>.ts`); nothing is drawn at random. An element
 * whose kit only boosts what it summons lends that boost, and one that only hides or blocks lends the nearest thing a body
 * can wear (a chance to dodge, a shield). When a kit's numbers change, its row changes with them. A new element needs a row.
 */
export interface WishStats {
  /** Extra damage dealt: 0.35 is 35% more. */
  dmg?: number;
  /** Less damage taken: 0.25 is 25% less. */
  armor?: number;
  speed?: number;
  /** Shorter cooldowns: 0.2 is 20% shorter. */
  cd?: number;
  /** Health a second. */
  regen?: number;
  /** More maximum health, healed at once. */
  hp?: number;
  /** Shield health, filled back up every 15 seconds. */
  shield?: number;
  /** Chance that a hit misses. */
  dodge?: number;
  /** Part of the damage dealt that comes back as health. */
  leech?: number;
  /** Blocks one whole hit every this many seconds. */
  guard?: number;
}
export type Wish = readonly [name: string, stats: WishStats];

export const WISHES: Record<string, readonly Wish[]> = {
  // ── The five, and the Lab's ──
  fire: [['Flame Body', { speed: 1, dmg: 1 }]],
  water: [['Slipstream', { speed: 0.25 }], ['Tide Rider', { speed: 0.15 }]],
  life: [['Thrive!', { armor: 0.5 }], ['Pitcher', { cd: 0.26, dmg: 0.25 }]],
  air: [['Stealth', { dodge: 0.33 }], ['Cloud Cover', { shield: 25 }]],
  earth: [['Standing Guard', { shield: 75 }], ['Backup Plate', { shield: 25 }]],
  oil: [['Slurping', { speed: 1, dmg: 2 }]],
  shadow: [['The Pack', { speed: 0.5, cd: 0.4 }]],
  ice: [['The Haul', { dmg: 0.25, speed: 0.25, cd: 0.2 }], ['Piton', { dodge: 0.33 }]],
  growth: [['Thick Flesh', { armor: 0.3 }], ['System Efficiency', { cd: 0.27 }], ['Chitin Shell', { shield: 75 }], ['Yellow Strain', { speed: 0.25 }]],
  crystal: [['Exit Speed', { speed: 0.35 }], ['Mirror Wall', { guard: 8 }]],
  soul: [['It Grows', { dmg: 2 }], ['Soul Shield', { armor: 0.36 }]],
  hunt: [['Beast Form', { speed: 0.5 }], ['Adrenaline', { dmg: 0.33, speed: 0.33 }], ['Blood Scent', { cd: 0.2 }], ['Give In', { armor: 0.33 }]],
  sand: [['Yellow Bubble', { speed: 0.5, cd: 0.33 }], ['Scutum', { guard: 10 }]],
  gravity: [['Red Comet', { speed: 0.3 }], ['Force of Nature', { guard: 10, dmg: 0.3 }]],
  creation: [['Gear', { speed: 0.3, cd: 0.5 }], ['Cog Health', { shield: 50 }]],
  electricity: [['Dragon', { cd: 0.55 }], ['Conductive Armor', { guard: 8 }]],
  slime: [['Goo Form', { armor: 0.5, speed: 0.4, regen: 4 }]],
  fate: [['Jackpot', { dmg: 0.75, speed: 0.6, armor: 0.5, cd: 0.5, regen: 5 }]],
  sound: [['Staccato', { dmg: 0.2 }], ['Melody', { speed: 0.25, cd: 0.2 }], ['Smooth', { armor: 0.2, regen: 3 }]],
  light: [['Momentum', { speed: 1 }], ['Phased Shots', { dodge: 0.4 }]],
  magnet: [['Orbit', { guard: 4 }], ['Live Spike', { speed: 0.35 }]],
  metal: [['Bloodsteel', { cd: 0.5, leech: 0.35, shield: 50 }]],
  plasma: [['Resistance', { armor: 0.4 }]],
  gunpowder: [['Hurry', { cd: 0.6 }]],
  rubber: [['Elasticity', { dmg: 0.6, speed: 0.6, cd: 0.4 }]],
  // ── Abstract and made of ideas ──
  magic: [['Full Bar', { dmg: 0.6, speed: 0.35 }]],
  technology: [['Hit Stack', { dmg: 1, cd: 0.5 }], ['Pop-up Cover', { armor: 0.25 }]],
  silence: [['Creep', { speed: 0.45 }], ['Only Thing to Fear', { armor: 0.35, dmg: 0.35 }]],
  echo: [['Lifesteal', { leech: 0.35 }], ['Hypersense', { dodge: 0.2 }]],
  subterfuge: [['Medic', { regen: 3 }], ['Savior', { speed: 0.2 }], ['Morale', { dmg: 0.2 }]],
  quantum: [['Domination', { dmg: 0.2, speed: 0.1 }], ['Split Dodge', { guard: 8 }]],
  justice: [['Seraphim', { dmg: 0.58, speed: 0.39, cd: 0.34, armor: 0.34 }], ['Excelsius', { speed: 0.22, cd: 0.32 }]],
  dream: [['Dreamwalking', { speed: 0.35, cd: 0.4 }], ['Empower', { speed: 0.2, dodge: 0.2 }], ['Dreamcatcher', { dmg: 0.5 }]],
  illusion: [['Masquerade', { dmg: 0.5 }], ['Guise', { speed: 0.35, dmg: 0.25 }]],
  conquest: [['Standard-bearer', { armor: 0.35, speed: 0.3 }], ['Rallied', { dmg: 0.5 }]],
  passion: [['Faithful', { armor: 0.2 }], ['Pray Always', { armor: 0.25 }]],
  memory: [['Stolen Time', { cd: 0.35 }], ['Practice', { dmg: 0.25 }]],
  death: [['Inevitability', { dodge: 0.33, regen: 5 }], ['Delay the Inevitable', { armor: 0.5 }]],
  psychic: [['Queen', { armor: 0.45, dmg: 0.45, speed: 0.45 }]],
  myth: [['Crossing', { speed: 0.3 }], ['Excalibur', { guard: 8 }], ['Frenzy', { cd: 0.3 }]],
  // ── The rest ──
  fortune: [['Rebirth', { dmg: 0.15, armor: 0.15, shield: 100 }], ['Running on Gold', { speed: 0.3 }], ['Three of every Advance', { dmg: 0.3, armor: 0.2, speed: 0.21, cd: 0.22 }]],
  gum: [['Meat', { dmg: 0.6 }], ['Bread', { armor: 0.45 }], ['Veg', { speed: 0.6 }]],
  gluttony: [['Barkbrew', { armor: 0.25, shield: 100 }], ['Swiftsap', { speed: 0.3, cd: 0.3 }], ['Thornwine', { dmg: 0.3 }], ['Rings of Age', { hp: 100 }]],
  radiation: [['Bunker', { shield: 100 }], ['Test Dummy', { guard: 10 }]],
  depths: [['Going Under', { dodge: 0.3 }], ['Lionfish', { speed: 0.3 }]],
  ruin: [['Combo Breaker', { armor: 0.25 }], ['Shred Slice', { guard: 6 }]],
  cloth: [['Red-hot Needles', { dmg: 0.5 }], ['Pincushion', { guard: 8 }]],
  magma: [['Numb', { guard: 10 }], ['On Deck', { shield: 100 }]],
  chalk: [['Blue', { speed: 0.4, cd: 0.38 }], ['Green', { regen: 6, armor: 0.3 }]],
  paper: [['Resist', { armor: 0.23 }], ['Pressure', { dmg: 0.3 }], ['Guard', { shield: 50 }]],
  bind: [['Shared Hits', { armor: 0.3 }], ['Soulweaver', { speed: 0.35 }]],
  dune: [['Favour', { dmg: 0.3, speed: 0.3, cd: 0.3, armor: 0.3 }], ['Sand Shield', { shield: 50 }]],
  wax: [['Honey Rush', { dmg: 0.5, speed: 0.35 }], ['Queen Bee', { armor: 0.25 }]],
  clay: [['Fused', { speed: 0.35, guard: 6 }], ['Bedrock', { armor: 0.2 }]],
  marrow: [['T-cell', { speed: 0.25, dmg: 0.5 }], ['Symbiosis', { regen: 4 }]],
  tempest: [['Tempest Kick', { dodge: 0.5 }]],
  immortality: [['Juggernaut', { speed: 0.25, armor: 0.25, dmg: 0.25, shield: 25 }], ['Eternal', { regen: 3 }]],
  pressure: [['Exceed', { cd: 0.5 }], ['Pressurized', { dmg: 0.2 }]],
  ink: [['Skimming', { speed: 0.5 }]],
  astra: [['Soak', { armor: 0.75 }]],
  string: [['Linen Tomb', { guard: 8 }], ['Zipline', { speed: 0.3 }]],
  snow: [['Skate', { speed: 0.3 }], ['Snow Fort', { shield: 90 }]],
  space: [['Where Two Cuts Meet', { speed: 0.8, dmg: 0.4, cd: 0.6 }]],
  joviality: [['Three Gifts of Each', { dmg: 0.45, armor: 0.32, speed: 0.36 }], ['Cheer', { regen: 4.5, hp: 75 }]],
  leather: [['Branded Steed', { speed: 0.65 }], ['Lit Whip', { dmg: 0.28 }]],
  romance: [['Spared', { guard: 12 }], ['Swoon', { dmg: 0.3 }]],
  stone: [['Statue', { armor: 0.6 }], ['Rock Formation', { shield: 70 }]],
  friction: [['Graffiti', { dmg: 0.3, speed: 0.25, cd: 0.25 }], ['Momentum', { speed: 0.45 }]],
  goo: [['Stocky', { armor: 0.1, shield: 70 }], ['Sparky', { speed: 0.12 }], ['Furious', { dmg: 0.45 }]],
  mute: [['Extreme Contract', { dmg: 0.5, speed: 0.3 }]],
  flint: [['Flaming Hands', { cd: 0.47 }]],
  laser: [['Photon', { speed: 0.35, dodge: 0.4 }]],
  steel: [['Overclocked', { dmg: 0.3 }], ['Shield Force', { shield: 90 }]],
  authority: [['Embolden', { dmg: 0.3, speed: 0.35 }], ['Riot Shield', { guard: 8 }]],
  gas: [['Push', { speed: 0.33 }], ['Surge', { cd: 0.5 }]],
  lead: [['Plagued', { dmg: 0.35, armor: 0.2, speed: 0.3 }]],
  alcohol: [['Brewing', { armor: 0.45 }], ['Drunken Rage', { speed: 0.4, armor: 0.2 }]],
  miracle: [['Hail Mary', { guard: 8 }], ['Blessed', { regen: 3 }]],
  debt: [['Brace', { guard: 8 }], ['Paid in Blood', { leech: 0.25 }]],
  amber: [['Flying', { speed: 0.3 }], ['Terror', { dmg: 0.3 }], ['Rushing', { cd: 0.23 }], ['Spiked', { armor: 0.23 }]],
  nature: [['Photosynthesis', { regen: 5 }]],
  obsidian: [['Wings', { speed: 0.25 }], ['Brood', { cd: 0.25 }]],
  spore: [['Decompose', { regen: 4 }], ['Infected', { armor: 0.3 }]],
  arcana: [['Earth Shields', { shield: 90 }]],
  void: [['Cloak', { speed: 0.4 }], ['Decay', { dmg: 0.4 }]],
  corrosion: [['Immune', { armor: 0.25 }]],
  eclipse: [['Knight', { dmg: 0.5, armor: 0.5 }], ['Lunar Mark', { leech: 0.15, shield: 60 }]],
  copper: [['Pylon Attachment', { cd: 0.43, speed: 0.3 }], ['Super-static', { dmg: 0.75 }]],
  glass: [['Glorious Purpose', { speed: 0.5 }], ['Temper', { shield: 25, armor: 0.4 }]],
  atom: [['Big', { armor: 0.4 }], ['Small', { speed: 0.3 }]],
  mirror: [['More per Click', { dmg: 0.3 }], ['Silver Backing', { guard: 6 }]],
  code: [['Overclock', { speed: 0.4 }], ['Stack Shield', { shield: 60 }], ['Heap Heal', { regen: 3 }]],
  signal: [['Golden Platter', { leech: 0.35 }]],
  mercury: [['Damage Rune', { dmg: 0.2 }], ['Speed Rune', { speed: 0.12, cd: 0.12 }], ['Tough Rune', { armor: 0.12, hp: 25 }], ['Rolling', { speed: 0.35 }]],
  harvest: [['Lit Up', { speed: 0.35 }], ['Red Thread', { regen: 3 }]],
  economy: [['Self-Invest', { dmg: 0.5 }], ['Insurance', { shield: 60 }]],
  sugar: [['Desperation', { cd: 0.5 }], ['Torture', { dmg: 0.35, speed: 0.3 }], ['Endure', { armor: 0.33 }]],
  forsake: [['Ore', { dmg: 0.3 }]],
  adrenaline: [['Sprint', { speed: 0.55 }], ['Helmet', { guard: 6 }]],
  alkaline: [['Rule of Fear', { regen: 5, armor: 0.4 }], ['Anarchy', { dmg: 0.7 }]],
};

const PCT = (v: number): string => `${Math.round(v * 100)}%`;
/** "+35% damage, 20% less taken": what a wish does, for the scroll and the tray. */
export function wishText(s: WishStats): string {
  const out: string[] = [];
  if (s.dmg) out.push(`+${PCT(s.dmg)} damage`);
  if (s.armor) out.push(`${PCT(s.armor)} less taken`);
  if (s.speed) out.push(`+${PCT(s.speed)} speed`);
  if (s.cd) out.push(`${PCT(s.cd)} shorter cooldowns`);
  if (s.regen) out.push(`${s.regen} health a second`);
  if (s.hp) out.push(`+${s.hp} max health`);
  if (s.shield) out.push(`${s.shield} shield`);
  if (s.dodge) out.push(`${PCT(s.dodge)} dodge`);
  if (s.leech) out.push(`${PCT(s.leech)} lifesteal`);
  if (s.guard) out.push(`a blocked hit every ${s.guard}s`);
  return out.join(', ');
}

export const wishesOf = (elementId: string): readonly Wish[] => WISHES[elementId] ?? [];
