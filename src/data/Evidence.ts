/**
 * Evidence: what Justice shakes out of whoever it hurts. Three exhibits per element, each weakening
 * the enemy in the way that element can least afford, for as long as it hangs over their head.
 * `JusticeEvidence.ts` runs it; Judge, Jury and Executioner spend it.
 *
 * A new element needs a row here. `node .check-evidence.mjs` lists the ones without.
 */

export type EvidenceKind = 'damage' | 'speed' | 'cooldown' | 'click' | 'armor' | 'heal' | 'ult';

export interface EvidenceDef {
  name: string;
  /** Printed on the exhibit's tag. */
  icon: string;
  kind: EvidenceKind;
}

/** What each kind does to whoever it is held against. */
export const EVIDENCE_KINDS: Record<EvidenceKind, { value: number; text: string; color: number }> = {
  damage:   { value: 0.85, text: 'deals 15% less damage',               color: 0xff6a4a },
  speed:    { value: 0.86, text: 'moves 14% slower',                    color: 0x5ec8ff },
  cooldown: { value: 1.2,  text: 'cooldowns are 20% longer',            color: 0xb58cff },
  click:    { value: 1.35, text: 'Click comes back 35% slower',         color: 0xffc94a },
  armor:    { value: 1.15, text: 'takes 15% more damage',               color: 0xff5a8a },
  heal:     { value: 0.5,  text: 'heals for half',                      color: 0x5fdc84 },
  ult:      { value: 0.6,  text: 'ultimate charges 40% slower',         color: 0xf0f0f0 },
};

type Row = [name: string, icon: string, kind: EvidenceKind];

const TABLE: Record<string, [Row, Row, Row]> = {
  // Base
  fire: [['Scorched Matchbook', '🔥', 'damage'], ['Melted Shoe', '👟', 'speed'], ['Petrol Receipt', '🧾', 'cooldown']],
  water: [['Wet Footprints', '👣', 'speed'], ['Broken Dam Permit', '📜', 'cooldown'], ['Bent Trident', '🔱', 'damage']],
  life: [['Stolen Seed Packet', '🌱', 'cooldown'], ['Pesticide Can', '🧴', 'heal'], ['Garden Shears', '✂️', 'damage']],
  air: [['Torn Hood', '🧥', 'armor'], ['Chipped Dagger', '🗡️', 'damage'], ['Loose Bootlace', '🥾', 'speed']],
  earth: [['Cracked Shield', '🛡️', 'armor'], ['Building Violation', '🧱', 'cooldown'], ['Titan Tooth', '🦷', 'ult']],
  // Combined
  oil: [['Spill Report', '🛢️', 'cooldown'], ['Drone Serial Plate', '🔖', 'damage'], ['Slick Boot Print', '👢', 'speed']],
  shadow: [['Sprung Bear Trap', '🪤', 'cooldown'], ['Candle Stub', '🕯️', 'armor'], ['Black Glove', '🧤', 'damage']],
  ice: [['Broken Ice Pick', '⛏️', 'damage'], ['Snapped Rope', '🪢', 'speed'], ['Thawed Finger', '🧊', 'click']],
  growth: [['Petri Dish', '🧫', 'damage'], ['Quarantine Notice', '☣️', 'speed'], ['Used Swab', '🧪', 'heal']],
  crystal: [['Flawed Gem', '💎', 'damage'], ['Cracked Lens', '🔎', 'click'], ['Forged Appraisal', '📄', 'cooldown']],
  soul: [['Empty Coffin', '⚰️', 'cooldown'], ['Grave Dirt', '🪦', 'heal'], ['Snuffed Lantern', '🏮', 'ult']],
  hunt: [['Tuft of Fur', '🐾', 'armor'], ['Poaching Fine', '🧾', 'click'], ['Moon Calendar', '🌙', 'ult']],
  sand: [['Stopped Watch', '⌚', 'cooldown'], ['Fossil Tooth', '🦖', 'damage'], ['Tomorrow\'s Paper', '📰', 'speed']],
  gravity: [['Apple Core', '🍎', 'armor'], ['Bent Tentacle Joint', '🦾', 'speed'], ['Meteor Chip', '☄️', 'damage']],
  creation: [['Missing Screw', '🔩', 'cooldown'], ['Patent Dispute', '📐', 'click'], ['Wind-up Key', '🗝️', 'armor']],
  electricity: [['Blown Fuse', '🔌', 'cooldown'], ['Unpaid Power Bill', '🧾', 'damage'], ['Dented Galea', '🪖', 'armor']],
  slime: [['Poison Vial', '⚗️', 'damage'], ['Revoked Licence', '📋', 'cooldown'], ['Shed Skin', '🐍', 'armor']],
  fate: [['Ace Up the Sleeve', '🂡', 'ult'], ['Loaded Die', '🎲', 'damage'], ['Wilted Clover', '🍀', 'cooldown']],
  sound: [['Noise Complaint', '📢', 'damage'], ['Snapped Baton', '🥢', 'click'], ['Torn Score', '🎼', 'cooldown']],
  light: [['Speeding Ticket', '🎫', 'speed'], ['Broken Headlight', '🔦', 'armor'], ['Skid Mark Photo', '📸', 'damage']],
  // Unstable
  magnet: [['Bent Compass', '🧭', 'speed'], ['Scrapyard Ledger', '📒', 'cooldown'], ['Paperclip Chain', '📎', 'damage']],
  metal: [['Bloodstained Mail', '🩸', 'armor'], ['Rusty Chalice', '🏆', 'heal'], ['Dull Blade', '⚔️', 'damage']],
  plasma: [['Failed Safety Test', '⚠️', 'armor'], ['Cracked Containment', '🔮', 'cooldown'], ['Burnt Lab Coat', '🥼', 'damage']],
  gunpowder: [['Spent Musket Ball', '🔘', 'click'], ['Damp Fuse', '🧨', 'damage'], ['Desertion Order', '📜', 'speed']],
  echo: [['Ear Plugs', '👂', 'cooldown'], ['Bat Wing Clipping', '🦇', 'speed'], ['Taped Whisper', '📼', 'armor']],
  rubber: [['Flat Tyre', '🛞', 'speed'], ['Split Balloon', '🎈', 'armor'], ['Chewed Slingshot', '🪀', 'damage']],
  magic: [['Crib Sheet', '📝', 'cooldown'], ['Broken Abacus', '🧮', 'damage'], ['Failed Exam', '💯', 'ult']],
  technology: [['Pirated Floppy', '💾', 'cooldown'], ['Phishing Email', '📧', 'damage'], ['Unpatched Laptop', '💻', 'armor']],
  silence: [['Cracked Mask', '🎭', 'armor'], ['Night Shift Rota', '🗓️', 'ult'], ['Teddy Bear', '🧸', 'damage']],
  subterfuge: [['Marked Bills', '💵', 'damage'], ['Mugshot', '🪪', 'armor'], ['Getaway Map', '🗺️', 'speed']],
  // Divine
  justice: [['Contempt Charge', '⚖️', 'damage'], ['Bribed Juror', '🤝', 'armor'], ['Moulted Feather', '🪶', 'speed']],
  dream: [['Empty Coffee Cup', '☕', 'cooldown'], ['Torn Pillow', '🛏️', 'armor'], ['Dream Diary', '📓', 'damage']],
  quantum: [['Mismatched Glove', '🧤', 'cooldown'], ['Frayed Stitches', '🪡', 'armor'], ['Blunt Scissors', '✂️', 'damage']],
  // Abstract and beyond
  illusion: [['Smudged Mirror', '🪞', 'armor'], ['Stage Wire', '🎪', 'speed'], ['Understudy\'s Pass', '🎟️', 'damage']],
  conquest: [['War Crimes File', '🗂️', 'damage'], ['Torn Banner', '🚩', 'cooldown'], ['Deserter\'s Letter', '✉️', 'armor']],
  passion: [['Doctored Scripture', '📖', 'cooldown'], ['Empty Collection Plate', '🥣', 'heal'], ['Watered-down Font', '⛲', 'speed']],
  fortune: [['Second Set of Books', '📚', 'cooldown'], ['Fool\'s Gold', '🪙', 'damage'], ['Tax Notice', '🏦', 'heal']],
  gum: [['Failed Hygiene Report', '🧾', 'heal'], ['Burnt Toast', '🍞', 'cooldown'], ['Blunt Cleaver', '🔪', 'damage']],
  gluttony: [['Termite Jar', '🐜', 'armor'], ['Sap-stained Note', '🍁', 'heal'], ['Axe Handle', '🪓', 'cooldown']],
  radiation: [['Clicking Geiger Counter', '☢️', 'armor'], ['Scratched Scope', '🔭', 'click'], ['Lead Apron', '🦺', 'speed']],
  depths: [['Punctured Snorkel', '🤿', 'speed'], ['Overfishing Fine', '🐟', 'damage'], ['Sunken Logbook', '📘', 'cooldown']],
  psychic: [['Illegal Move Slip', '♟️', 'cooldown'], ['Third Eye Drops', '💧', 'armor'], ['Toppled King', '👑', 'ult']],
  ruin: [['Demolition Order', '🏚️', 'damage'], ['Broken Combo Card', '🃏', 'cooldown'], ['Brick with a Note', '🧱', 'speed']],
  cloth: [['Loose Thread', '🧵', 'armor'], ['Bent Needle', '🪡', 'click'], ['Tangled Scarf', '🧣', 'speed']],
  magma: [['Empty Rum Bottle', '🍾', 'heal'], ['Unpaid Tab', '🧾', 'armor'], ['Wet Powder Horn', '📯', 'click']],
  chalk: [['Forged Signature', '✍️', 'cooldown'], ['Dried-out Brush', '🖌️', 'damage'], ['Bad Review', '📰', 'speed']],
  paper: [['Overdue Library Book', '📕', 'cooldown'], ['Shredded Page', '📃', 'armor'], ['Paper Cut', '🩹', 'damage']],
  bind: [['Broken Shackle', '⛓️', 'armor'], ['Cursed Contract', '📜', 'heal'], ['Frayed Flog', '🪢', 'damage']],
  dune: [['Dry Canteen', '🏺', 'heal'], ['Sand in the Gears', '⚙️', 'cooldown'], ['Lost Sandal', '🩴', 'speed']],
  // Tests and the rest
  leather: [['Rustling Brand', '🐄', 'damage'], ['Snapped Lasso', '🤠', 'cooldown'], ['Thrown Horseshoe', '🐴', 'speed']],
  obsidian: [['Broken Arrowhead', '🏹', 'damage'], ['Clipped Pinion', '🪶', 'click'], ['Volcanic Glass Sliver', '🔪', 'armor']],
  spore: [['Mushroom Cap', '🍄', 'armor'], ['Spider Leg', '🕷️', 'cooldown'], ['Allergy Test', '🤧', 'damage']],
  gas: [['Leaky Valve', '🚰', 'armor'], ['No Smoking Sign', '🚭', 'damage'], ['Canary Feather', '🐤', 'cooldown']],
  void: [['Black Crystal Chip', '🖤', 'armor'], ['Missing Persons File', '🗃️', 'cooldown'], ['Hollow Bone', '🦴', 'heal']],
  laser: [['Shattered Reflector', '🪞', 'damage'], ['Flat Battery', '🪫', 'cooldown'], ['Eye Test Chart', '👁️', 'click']],
  mute: [['Cigarette Butt', '🚬', 'armor'], ['Swallowed Key', '🔑', 'speed'], ['Bent Silencer', '🔇', 'click']],
  goo: [['Slimy Handprint', '🖐️', 'armor'], ['Expired Jelly', '🍮', 'heal'], ['Pet Shop Receipt', '🧾', 'cooldown']],
  marrow: [['Bone Fragment', '🦴', 'armor'], ['Blood Test', '🩸', 'heal'], ['Vaccination Card', '💉', 'cooldown']],
  mirror: [['Plagiarism Report', '📑', 'cooldown'], ['Cracked Frame', '🖼️', 'armor'], ['Stolen Reflection', '👥', 'damage']],
  tempest: [['Snapped Umbrella', '☂️', 'armor'], ['Storm Warning', '🌩️', 'damage'], ['Grounded Pilot Licence', '✈️', 'speed']],
  corrosion: [['Rusted Anchor Link', '⚓', 'speed'], ['Diver\'s Last Air', '🫧', 'heal'], ['Sea Mine Pin', '📌', 'damage']],
  amber: [['Stolen Fossil', '🦕', 'damage'], ['Trapped Mosquito', '🦟', 'heal'], ['Dig Site Permit', '🏕️', 'cooldown']],
  arcana: [['Splintered Wand', '🪄', 'damage'], ['Misspelled Scroll', '📜', 'cooldown'], ['Familiar\'s Collar', '🐈', 'armor']],
  myth: [['Forged Autograph', '✒️', 'ult'], ['Bent Spotlight', '🔦', 'armor'], ['Booing Recording', '📼', 'damage']],
  ink: [['Banana Peel', '🍌', 'speed'], ['Anvil Receipt', '🧾', 'cooldown'], ['Ink-stained Glove', '🧤', 'damage']],
  alcohol: [['Failed Breath Test', '🍷', 'speed'], ['Broken Bottle', '🍾', 'damage'], ['Bar Tab', '📃', 'armor']],
  friction: [['Worn-out Skate', '⛸️', 'speed'], ['Spark Plug', '🔌', 'damage'], ['Spray Can', '🎨', 'cooldown']],
  authority: [['Bodycam Footage', '📹', 'damage'], ['Dented Badge', '📛', 'armor'], ['Bent Baton', '🏏', 'click']],
  lead: [['Shell Casing', '🐚', 'click'], ['Smoking Gun', '🔫', 'damage'], ['Concealed Permit', '🪪', 'cooldown']],
  stone: [['Toppled Idol', '🗿', 'armor'], ['Rockslide Photo', '🏔️', 'damage'], ['Frayed Climbing Rope', '🧗', 'speed']],
  steel: [['Oil-stained Overalls', '👖', 'armor'], ['Stripped Bolt', '🔩', 'cooldown'], ['Spider Turret Leg', '🕷️', 'damage']],
  copper: [['Burst Pipe', '🔧', 'armor'], ['Cut Wire', '🪛', 'damage'], ['Steam Gauge', '🌡️', 'cooldown']],
  mercury: [['Broken Thermometer', '🌡️', 'armor'], ['Mad Hatter\'s Hat', '🎩', 'cooldown'], ['Silver Puddle Sample', '🧪', 'heal']],
  astra: [['Fallen Star', '⭐', 'damage'], ['Weight Station Slip', '🏋️', 'speed'], ['Missing Planet Poster', '🪐', 'cooldown']],
  miracle: [['Staged Miracle Photo', '📸', 'heal'], ['Tarnished Halo', '😇', 'armor'], ['Rigged Raffle Ticket', '🎟️', 'damage']],
  economy: [['Insider Tip', '📈', 'damage'], ['Bounced Cheque', '💳', 'heal'], ['Shredded Accounts', '🗑️', 'cooldown']],
  romance: [['Lipstick Stain', '💋', 'armor'], ['Unsent Love Letter', '💌', 'damage'], ['Dating Profile', '📱', 'cooldown']],
  sugar: [['Bloody Mouthguard', '🦷', 'damage'], ['Black Eye Photo', '👁️', 'armor'], ['Loose Hand Wrap', '🥊', 'click']],
  flint: [['Spent Lighter', '🕯️', 'damage'], ['Pepper Shaker', '🌶️', 'cooldown'], ['Singed Mask', '😷', 'armor']],
  snow: [['Stolen Carrot', '🥕', 'armor'], ['Melting Mitten', '🧤', 'damage'], ['Snowblower Key', '🔑', 'speed']],
  nature: [['Cowbell', '🔔', 'cooldown'], ['Wolf Tooth', '🐺', 'damage'], ['Wilted Lotus', '🪷', 'heal']],
  pressure: [['Blown Gasket', '⚙️', 'cooldown'], ['Pressure Gauge', '🎛️', 'damage'], ['Ringing Kettle', '🫖', 'armor']],
  clay: [['Cracked Pot', '🏺', 'armor'], ['Thumbprint', '👍', 'click'], ['Golem\'s Name Slip', '📃', 'cooldown']],
  atom: [['Split Nucleus', '⚛️', 'armor'], ['Miscounted Isotopes', '📊', 'cooldown'], ['Loose Electron', '🔵', 'speed']],
  string: [['Cut Web Strand', '🕸️', 'cooldown'], ['Spider\'s Lunch', '🪰', 'heal'], ['Puppet Hand', '🪆', 'damage']],
  debt: [['Final Notice', '📬', 'damage'], ['Broken Piggy Bank', '🐷', 'heal'], ['Wanted Poster', '📜', 'cooldown']],
  signal: [['Rigged Quiz Card', '❓', 'cooldown'], ['Broken Antenna', '📡', 'damage'], ['Cancelled Contract', '📺', 'armor']],
  eclipse: [['Cracked Viewing Glasses', '🕶️', 'click'], ['Two-faced Coin', '🌗', 'cooldown'], ['Sunburn Photo', '☀️', 'armor']],
  memory: [['Exposed Film', '🎞️', 'cooldown'], ['Redacted Diary', '📔', 'damage'], ['Faded Photograph', '🖼️', 'armor']],
  death: [['Unsigned Certificate', '📄', 'cooldown'], ['Duelling Glove', '🧤', 'damage'], ['Coffin Nail', '🔨', 'armor']],
  alkaline: [['Stuffed Ballot Box', '🗳️', 'cooldown'], ['Broken Gavel', '🔨', 'damage'], ['Torn Manifesto', '📰', 'armor']],
  space: [['Folded Map', '🗺️', 'speed'], ['Missing Square', '🟥', 'cooldown'], ['Bent Ruler', '📏', 'damage']],
  forsake: [['Blunt Drill Bit', '🪛', 'damage'], ['Snapped Horn', '😈', 'armor'], ['Ninth Circle Stamp', '🔴', 'ult']],
  wax: [['Smoked-out Hive', '🐝', 'damage'], ['Stolen Honey Jar', '🍯', 'heal'], ['Snuffed Candle', '🕯️', 'cooldown']],
  harvest: [['Rotten Pumpkin', '🎃', 'heal'], ['Cult Membership Card', '🪪', 'cooldown'], ['Cracked Antler', '🦌', 'armor']],
  joviality: [['Naughty List', '📜', 'damage'], ['Lump of Coal', '🪨', 'cooldown'], ['Jingling Shoe', '🔔', 'speed']],
  glass: [['Hairline Crack', '🪟', 'armor'], ['Broken Pane Invoice', '🧾', 'cooldown'], ['Bloody Shard', '🔪', 'damage']],
  code: [['Stack Trace', '🖥️', 'cooldown'], ['Hard-coded Password', '🔓', 'armor'], ['Infinite Loop', '🔁', 'click']],
  adrenaline: [['Failed Drug Test', '💊', 'speed'], ['Deflated Football', '🏈', 'damage'], ['Red Card', '🟥', 'cooldown']],
  immortality: [['Obituary', '🗞️', 'heal'], ['Chipped Crown', '👑', 'armor'], ['Champion\'s Contract', '📜', 'cooldown']],
};

/** Whoever has no element of their own: husks, bosses, training dummies. */
const NOBODY: [Row, Row, Row] = [['Muddy Footprint', '👣', 'speed'], ['Bloodied Glove', '🧤', 'damage'], ['Torn Alibi', '📄', 'armor']];

const toDef = ([name, icon, kind]: Row): EvidenceDef => ({ name, icon, kind });
const built = new Map<string, EvidenceDef[]>();

/** The three exhibits an element can be made to drop, in the order they come out. */
export function evidenceFor(elementId: string | undefined): EvidenceDef[] {
  const id = elementId && TABLE[elementId] ? elementId : '';
  let out = built.get(id);
  if (!out) { out = (id ? TABLE[id] : NOBODY).map(toDef); built.set(id, out); }
  return out;
}

/** For the check script. */
export const EVIDENCE_ELEMENTS: string[] = Object.keys(TABLE);
