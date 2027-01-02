/**
 * The three control hints the in-match ability tray prints under an ability's name. The tray
 * carries no descriptions — that is the Codex's job — so these are the only "how do I use it"
 * the player sees mid-fight:
 *
 *   - `rmb`    right-click does something for this ability
 *   - `hold`   the key (or button) can be held — to charge, channel, aim or keep firing
 *   - `recast` pressing the key again while it is out does something (a toggle, a detonation,
 *              a second placement, a recall)
 *
 * On the card, HOLD is an amber rail along the foot and RECAST a violet loop round the keycap; stored
 * charges (`AbilityCharges`) cut the card into cells.
 *
 * Keyed by ability id. An ability that is none of the three is simply absent. Read off each
 * element's ability text and its Codex `cast` line; keep it current when an ability's controls
 * change.
 */
export type AbilityTag = 'rmb' | 'hold' | 'recast';

export const ABILITY_TAGS: Record<string, readonly AbilityTag[]> = {
  // Festivity: right-click swaps the ornament's aim between the cursor and yourself
  'jov-ornament': ['rmb'],
  // Fire
  'flame-body': ['recast'],
  // Emotion (element id `conquest`): the click also drags soldiers; Q again slams the standard down
  'emotion-stab': ['hold'],
  'emotion-nationalism': ['recast'],
  // Air: hold the click for the barrage; F is pressed again on each ring
  'pierce-the-skies': ['hold'],
  'air-combo': ['recast'],
  // Astra: hold the click to keep firing; F again on a caught comet swings it, held, and release throws it
  'astra-antimatter': ['hold'],
  'astra-comet': ['hold', 'recast'],
  // Water
  'pressure-dagger': ['hold'],
  // R again bursts the wave — only with Tide Split (R+), but the tag is per ability
  'tide-run': ['recast'],
  // Earth
  bash: ['hold'],
  // Hold F to hold your hand out — only with Dredge (F+), but the tag is per ability
  'bull-rush': ['hold'],
  // Oil
  'drone-command': ['rmb', 'hold'],
  'barrel-roll': ['recast'],
  // Shadow: hold the claw to keep throwing; R again detonates the bomb
  'shd-claw': ['hold'],
  'shd-blight': ['recast'],
  // E again while planting the trap cancels it
  'shd-trap': ['recast'],
  // Ice
  crackshot: ['recast'],
  'snow-shovel': ['recast'],
  // Leather: hold the click to drag the whip; E again on the reload dial; R again hauls them in
  'leather-whip': ['hold'],
  // Stone: hold the click to keep lobbing; hold E and drag to shape the slab
  'stone-lob': ['hold'],
  'stone-form': ['hold'],
  'leather-barrel': ['recast'],
  'leather-lasso': ['recast'],
  // Flint: the click is held (and is the barrage under Flaming Hands)
  'flint-starter': ['hold'],
  // Laser: hold the click to keep firing
  'laser-refraction': ['hold'],
  // Laser: right-click reverses the Molecular Splicer's sweep
  'laser-splice': ['rmb'],
  // Steel: hold the wrench to keep swinging; under Wrangle hold click to aim the turrets, right-click for missiles
  'steel-wrench': ['hold'],
  // Authority: hold the baton to keep swinging
  'authority-cripple': ['hold'],
  // Gas: hold the click to keep flicking matches; R again turns Full of Gas off
  'gas-match': ['hold'],
  'gas-push': ['recast'],
  // Lead: hold for more bullets; click again recalls one (and the shrapnel); right-click picks the gun Disposal throws; Q again closes the intake
  'lead-handgun': ['hold', 'recast'],
  'lead-disposal': ['rmb'],
  'lead-builder': ['recast'],
  'lead-bite': ['hold'],
  // Amber: hold the click and swing the mouse round to whirl the sling
  'amber-sling': ['hold'],
  // Nature: hold the click to keep the thorns growing
  'nature-thorn': ['hold'],
  // Magic (id `arcana`): right click opens the element circle menu; R is held to re-pick its spell; F toggles; Life's E is recast to swap
  'arcana-crux': ['rmb'],
  'arcana-spellbook': ['recast'],
  'arcana-side': ['hold'],
  'arcana-meditate': ['recast'],
  // Obsidian: hold the click to pull back the bow
  'obsidian-arrow': ['hold'],
  // Spore: right-click and drag steers the drone, during Shell Game too
  'spore-burst': ['hold'],
  'spore-shell': ['rmb'],
  // Void: right-click changes sigil, hold E for the ring; R again pulls everyone in, only with Vacuum Fill (R+), but the tag is per ability
  'void-slash': ['hold'],
  'void-awaken': ['rmb', 'hold'],
  'void-cloak': ['recast'],
  'void-age': ['hold'],
  // Corrosion: drag to draw the current; hold E for the rust wheel
  'crs-current': ['hold'],
  'crs-rust': ['hold'],
  // Eclipse: hold the click; right-click swaps sun/moon at any time, and mid-Barrage, mid-Path and
  // in Penumbra the swap changes what the ability does
  'ecl-strike': ['rmb', 'hold'],
  'ecl-barrage': ['rmb'],
  'ecl-path': ['rmb'],
  'ecl-penumbra': ['rmb'],
  // Glass: hold the click to keep blowing (or swinging in Glorious Purpose)
  'glass-blow': ['hold'],
  // Atom: hold the click to keep dashing / adding electrons / slamming; split (medium Q), recast to recombine
  'atom-click': ['hold'],
  'atom-q': ['recast'],
  // Mirror: hold the click to keep casting the fractal; hold E to copy a different ability
  'mir-flare': ['hold'],
  'mir-slam': ['hold'],
  // Code: right click swaps the click's modifier, hold to keep firing; E and R again close their apps
  'cde-blast': ['rmb', 'hold'],
  'cde-if': ['recast'],
  'cde-codex': ['recast'],
  'sig-broadcast': ['hold'],
  'sig-appraise': ['recast'],
  // Mercury: Splatter's thermometer is stopped by a second E; Metallurgy's click holds for spikes
  'mercury-shot': ['hold'],
  'mercury-splatter': ['recast'],
  // Economy: hold to keep throwing; Financial Ruin's hold mortgages; Trickle Down holds to raise the stake
  'eco-coins': ['hold'],
  'eco-ruin': ['hold'],
  'eco-trickle': ['hold'],
  // Pain (element id `sugar`): hold to keep punching; hold R to keep stabbing; F again leaps (and, with F+, throws)
  'pain-bout': ['hold'],
  'pain-torture': ['hold'],
  'pain-shoulder': ['recast'],
  // Adrenaline: hold the click to swing harder (right-click springs); hold R; F and Q again ram / dunk
  'adr-putt': ['hold', 'rmb'],
  'adr-batter': ['hold'],
  'adr-sk8r': ['recast'],
  'adr-dunk': ['recast'],
  'forsake-drill': ['hold'],
  // Alkaline: hold the click on a building to hammer it (drag a fortification), right-click sends troops; Q again ends either mode
  'alk-click': ['hold', 'rmb'],
  'alk-q': ['recast'],
  // Harvest: hold to keep sowing
  'hrv-sow': ['hold'],
  // Immortality: the Gunsman holds to stream bullets; the Abyss Juggernaut holds Q to charge (`FORM_TAGS`: a lab champion's Q never does)
  'imm-click': ['hold'],
  // Alcohol: Auto-brewery is a toggle
  'alcohol-brewery': ['recast'],
  'steel-wrangle': ['hold'],
  // Space
  'space-constrict': ['hold'],
  'space-swap': ['recast'],
  // Crystal
  'crystal-portal': ['recast'],
  // Soul
  'soul-lantern': ['rmb', 'hold'],
  // Hunt
  // Hunt: hold R to cook the grenade before throwing
  'hunt-grenade': ['hold'],
  'hunt-hook': ['recast'],
  // Time
  'time-anomaly': ['hold'],
  'time-bad-time': ['recast'],
  // Fate
  'fate-dice-of-doom': ['hold', 'recast'],
  'fate-all-in': ['recast'],
  'fateweaver': ['hold'],
  // Gravity: hold the click to keep stabbing; Apocalypse is pressed again to drop, right-click re-plans it
  'grav-pierce': ['hold'],
  apocalypse: ['recast', 'rmb'],
  // Creation
  'crt-rocket': ['hold'],
  // Electricity
  'zeus-spear': ['rmb'],
  'lightning-ball': ['hold'],
  'discharge': ['recast'],
  // Venom (right click on Inject is the Click+ Self-Inject)
  'venom-inject': ['rmb', 'hold'],
  'pick-your-poison': ['hold'],
  'acid-reflux': ['recast'],
  'venom-burrow': ['recast'],
  // Q again takes the bow early
  'call-of-the-void': ['recast'],
  // Sound
  fermata: ['recast'],
  // Light
  'light-lance': ['hold'],
  'light-supernova': ['recast'],
  // Magnet
  'magnet-coin': ['hold'],
  'magnet-nail': ['recast'],
  'magnet-spike': ['recast'],
  // Metal
  'metal-scrap-shield': ['hold'],
  // Plasma
  'plasma-phaser': ['hold'],
  'plasma-current': ['hold', 'recast'],
  // Gunpowder
  'gunpowder-mortar-battery': ['hold'],
  // Q again sends the soldiers in (Q+); F again changes the shot (F+)
  'gunpowder-cannon-barrage': ['recast'],
  'gunpowder-fire-at-will': ['recast'],
  // Rubber
  'rubber-punch': ['hold'],
  'rubber-sling': ['hold'],
  'rubber-band': ['hold', 'recast'],
  // Technology
  'tech-webdrag': ['hold'],
  // Echo
  'echo-shot': ['rmb', 'hold'],
  'echo-lantern': ['recast'],
  'echo-bat': ['recast'],
  // Debt: hold the mouse and drag to work the bolt
  'debt-bolt': ['hold'],
  // Mute's knife and pistol keep going while the button is down
  'mute-technique': ['hold'],
  // Subterfuge
  // The click after the last dagger recalls them all
  'sub-cutter': ['recast'],
  'sub-spray': ['hold'],
  hijack: ['hold', 'recast'],
  // Mastery abilities (C)
  'tectonic-shift': ['recast'],
  // Magma Mastery: hold to charge, let go to fire
  'magma-hand-cannon': ['hold'],
  'wood-root-protect': ['hold'],
  'echo-bloom': ['hold'],
  'dream-music-box': ['hold'],
  'marrow-brainstem': ['recast'],
  turret: ['hold', 'recast'],
  'time-bomb': ['recast'],
  // Splice (id `quantum`)
  'splice-slash': ['hold'],
  'splice-divide': ['recast'],
  // Justice
  'justice-sheer-will': ['recast'],
  'justice-bind': ['recast'],
  'justice-seraphim': ['recast'],
  // Dream
  'dream-sandmen': ['hold'],
  'dream-delve': ['recast'],
  // Paint
  'paint-splotch': ['rmb'],
  'paint-still-life': ['rmb'],
  'paint-masterpiece': ['rmb'],
  // Wax
  'wax-cluster-comb': ['recast'],
  // Clay
  'clay-clot': ['hold'],
  'clay-slink': ['recast'],
  'clay-fuse': ['recast'],
  // Depths
  'dpt-angler': ['recast'],
  'dpt-thrash': ['recast'],
  // Sand
  'dune-striker': ['hold'],
  'dune-smuggle': ['hold'],
  // Devotion
  'passion-sermon': ['hold'],
  // Paper
  'paper-storybook': ['rmb'],
  'paper-plane': ['hold'],
  // The cue is drawn back by holding the button
  'fortune-billiards': ['hold'],
  // Gold
  'fortune-fray': ['hold'],
  // Cloth
  'cloth-scarf-hand': ['hold'],
  // Marrow
  'marrow-antibody': ['hold'],
  // Myth
  'myth-mjolnir': ['hold'],
  'myth-excalibur': ['hold'],
  'myth-gorgon': ['recast'],
  'myth-pistol': ['hold'],
  // Psychic
  'psychic-en-passant': ['hold'],
  // Radiation
  'radiation-railgun': ['hold'],
  // Bind
  'bind-daggers': ['rmb', 'hold'],
  // Q again ends the sprite
  'wood-woodland-sprite': ['recast'],
  // Wood: the brew is cooked while E is held, served on the release.
  'wood-oakbrew': ['hold'],
  // Pressure: everything is held to charge. Release banks its charge and fires on a tap.
  'pressure-punch': ['hold'],
  'pressure-slam': ['hold'],
  'pressure-point': ['hold'],
  'pressure-release': ['hold'],
  // Ink: Skedaddle is held to run; the anvil is pulled with F and dropped with a click.
  'ink-skedaddle': ['hold'],
  'ink-anvil': ['recast'],
  // Memory: Right click swaps the camera's lens; F frames the shot with a click-drag.
  'memory-forget': ['rmb'],
  'memory-rebirth': ['recast'],
  // String: R again snaps the hex strand.
  'string-hexing-strand': ['recast'],
};

/**
 * Tags an ability only has once its slot's upgrade is owned. The tray leaves them off until then.
 * (A tag may also sit in ABILITY_TAGS, for the readers that ask about the ability in general.)
 */
export const UPGRADE_TAGS: Record<string, { slot: string; tags: readonly AbilityTag[] }> = {
  // Steel: Tinker, and holding Construct for a Punisher
  'steel-wrench': { slot: 'click', tags: ['rmb'] },
  'steel-construct': { slot: 'e', tags: ['hold'] },
  // Space: F again stops a Kugel Blitz
  'space-blitz': { slot: 'f', tags: ['recast'] },
  // Lead: Lead Guide
  'lead-barrage': { slot: 'e', tags: ['hold'] },
  // Authority: Shield Bash, Kettling, Live Wire, and calling the strafing run
  'authority-cripple': { slot: 'click', tags: ['rmb'] },
  'authority-gas': { slot: 'r', tags: ['recast'] },
  'authority-tase': { slot: 'f', tags: ['recast'] },
  'authority-martial': { slot: 'q', tags: ['recast'] },
  // Friction: Deep Grind, and the clover
  'fric-grind': { slot: 'e', tags: ['hold'] },
  'fric-eight': { slot: 'r', tags: ['recast'] },
  'tide-run': { slot: 'r', tags: ['recast'] },
  // Fear: Stalk
  'fear-creep': { slot: 'e', tags: ['recast'] },
  'bull-rush': { slot: 'f', tags: ['hold'] },
  // Magma: Pump-Charge, and hauling the Harpoon Line in
  'magma-blunder': { slot: 'click', tags: ['rmb'] },
  // Wood: Adaptation
  'wood-mend': { slot: 'click', tags: ['rmb'] },
  'magma-core': { slot: 'f', tags: ['recast'] },
  // Spore: Switcheroo, and Red Herring
  'spore-shell': { slot: 'e', tags: ['recast'] },
  'spore-mine': { slot: 'r', tags: ['rmb'] },
  // Sand: Djinn Strike
  'dune-striker': { slot: 'click', tags: ['rmb'] },
  // Obsidian: Loaded Quiver, and Recall
  'obsidian-arrow': { slot: 'click', tags: ['rmb'] },
  'obsidian-molt': { slot: 'r', tags: ['recast'] },
  // Silence: Suppressor, and Restock
  'mute-technique': { slot: 'click', tags: ['rmb'] },
  'mute-sanctuary': { slot: 'r', tags: ['recast'] },
  // Laser: Disassembly
  'laser-field': { slot: 'e', tags: ['recast'] },
  // Slime: Layer Cake, and Swallow
  'goo-shield': { slot: 'r', tags: ['recast'] },
  'goo-slide': { slot: 'f', tags: ['hold'] },
  // Emotion: Commandeering
  'emotion-stab': { slot: 'click', tags: ['rmb'] },
  'barrel-roll': { slot: 'e', tags: ['hold'] },
  'ice-spike': { slot: 'click', tags: ['hold'] },
  'crystal-place': { slot: 'e', tags: ['recast'] },
  'lightning-ball': { slot: 'e', tags: ['hold'] },
  'metal-scrap-shield': { slot: 'f', tags: ['hold'] },
  'gunpowder-cannon-barrage': { slot: 'f', tags: ['recast'] },
  'gunpowder-fire-at-will': { slot: 'q', tags: ['recast'] },
  'hunt-blast': { slot: 'e', tags: ['hold'] },
  'hunt-adrenaline': { slot: 'f', tags: ['recast'] },
  blink: { slot: 'e', tags: ['hold'] },
  'illusion-guise': { slot: 'f', tags: ['recast'] },
  'marrow-dendricles': { slot: 'f', tags: ['recast'] },
  'passion-crucifix': { slot: 'f', tags: ['recast'] },
  'psychic-rook': { slot: 'f', tags: ['recast'] },
  'fate-all-in': { slot: 'q', tags: ['hold'] },
};

/**
 * Cards a kit renames mid-match (forms, eras, champions), by ability id and then by the name on the
 * card. A renamed card that is not listed is a different ability, and shows no tags. `*` is any name.
 */
export const FORM_TAGS: Record<string, Record<string, readonly AbilityTag[]>> = {
  'ecl-strike': { 'Sun Strikes': ['rmb', 'hold'], 'Lunar Cleave': ['rmb', 'hold'] },
  'ecl-path': { 'Path of Flame': ['rmb'], Moonleap: ['rmb'] },
  'atom-click': { '*': ['hold'] },
  'atom-q': { Invade: [], 'Atomic Split': ['recast'], 'Super-Size Me': [] },
  'alk-click': { 'Bleach Cube': ['hold', 'rmb'], 'Acid Spear': ['hold', 'rmb'] },
  'alk-q': { Dictatorship: ['recast'], Anarchy: ['recast'] },
  'time-strike': { Scythe: ['recast'], 'War Hammer': ['hold'] },
  'time-bad-time': { 'Trojan Horse': ['recast'], 'Burst Out!': ['recast'] },
  'myth-mjolnir': { Pistol: ['hold'] },
  'gunpowder-cannon-barrage': { 'Round Shot': ['recast'], 'Canister Shot': ['recast'], 'Hot Shot': ['recast'] },
  'gunpowder-fire-at-will': { 'Charge!': ['recast'] },
  beastling: { Latch: ['hold'] },
  'pain-shoulder': { 'Leap Slam': ['recast'], 'Combo King': ['recast'] },
  'imm-click': { '*': ['hold'] },
  'imm-f': { Grapple: ['recast'] },
  'imm-q': { 'Abyssal Martyrdom': ['hold'] },
  'astra-antimatter': { Judgement: ['hold'] },
  'dream-sandmen': { 'Dream Pistols': ['hold'] },
  'wood-escape-root': { 'Root Road': ['recast'] },
  'mute-technique': { Suppressed: ['hold', 'rmb'], 'Strong Strike': ['hold', 'rmb'], 'Submachine Gun': ['hold', 'rmb'] },
  'mute-sanctuary': { Restock: [] },
};

/** A card that names no usable ability. */
const DEAD_CARD = /^—$|FORECLOSED/;

/**
 * What the tray shows for a card, given the name written on it: the tags, or null when a form has
 * put a different ability there. `ownName` is the ability's real name, `owns` asks for a slot's upgrade.
 */
export function trayTags(
  abilityId: string, shown: string, ownName: string | undefined, owns: (slot: string) => boolean,
): readonly AbilityTag[] | null {
  if (DEAD_CARD.test(shown)) return null;
  const forms = FORM_TAGS[abilityId];
  const form = forms?.[shown] ?? forms?.['*'];
  if (form) return form;
  // A kit may add to the real name ("Coin Toss ($5k)", "Jumpscare — instant").
  if (ownName !== undefined && !shown.startsWith(ownName)) return null;
  const base = abilityTags(abilityId);
  const up = UPGRADE_TAGS[abilityId];
  if (!up) return base;
  const rest = base.filter((t) => !up.tags.includes(t));
  return owns(up.slot) ? [...rest, ...up.tags] : rest;
}

/**
 * Charges an ability stores, as its kit reports them (`getCharges`). The tray cuts the card into one
 * cell per charge. A big magazine (Sandmen's 30 rounds) is printed as a count instead.
 */
export interface AbilityCharges {
  have: number;
  max: number;
  /** 0–1: how far the next charge has come back. */
  next?: number;
  /** 0–1: the whole magazine is being refilled at once, and this is how far along it is. */
  reload?: number;
}

/** The tags for one ability id, in tray order. Empty for an ability with none. */
export function abilityTags(abilityId: string): readonly AbilityTag[] {
  return ABILITY_TAGS[abilityId] ?? [];
}
