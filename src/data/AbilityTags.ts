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
 * Keyed by ability id. An ability that is none of the three is simply absent. Read off each
 * element's ability text and its Codex `cast` line; keep it current when an ability's controls
 * change.
 */
export type AbilityTag = 'rmb' | 'hold' | 'recast';

export const ABILITY_TAGS: Record<string, readonly AbilityTag[]> = {
  // Joviality: right-click swaps the ornament's aim between the cursor and yourself
  'jov-ornament': ['rmb'],
  // Fire
  'flame-body': ['recast'],
  // Fear (element id `silence`): Haunt is recast to swing the hook, and again to slam whoever it caught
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
  // Lead: click again recalls the bullet (and the shrapnel); right-click picks the gun Disposal throws; Q again closes the intake
  'lead-handgun': ['recast'],
  'lead-disposal': ['rmb'],
  'lead-builder': ['recast'],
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
  // Void: right-click cashes in the hollow (Collapse); hold E for the creature ring
  'void-shard': ['rmb'],
  'void-horn': ['hold'],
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
  // Immortality: the Gunsman holds to stream bullets; the Abyss Juggernaut holds Q to charge
  'imm-click': ['hold'],
  'imm-q': ['hold'],
  // Alcohol: Auto-brewery is a toggle
  'alcohol-brewery': ['recast'],
  'steel-wrangle': ['rmb', 'hold'],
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
  // Gravity: hold the click to keep stabbing; Apocalypse is pressed again to drop, right-click re-plans it
  'grav-pierce': ['hold'],
  apocalypse: ['recast', 'rmb'],
  // Creation
  'crt-rocket': ['hold'],
  // Electricity
  'zeus-spear': ['rmb'],
  'lightning-ball': ['hold'],
  'discharge': ['recast'],
  // Venom (right click on Inject is the Click+ Self-Inject; F drinks a Consume bottle before it dives)
  'venom-inject': ['rmb', 'hold'],
  'pick-your-poison': ['hold'],
  'acid-reflux': ['recast'],
  'venom-burrow': ['recast'],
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
  'metal-blood-transfusion': ['hold'],
  // Plasma
  'plasma-current': ['hold', 'recast'],
  // Gunpowder
  'gunpowder-mortar-battery': ['hold'],
  'gunpowder-cannon-barrage': ['recast'],
  // Rubber
  'rubber-punch': ['hold'],
  'rubber-sling': ['hold'],
  'rubber-band': ['hold', 'recast'],
  // Technology
  'tech-webdrag': ['hold'],
  // Echo
  'echo-lantern': ['recast'],
  // Subterfuge
  'sub-spray': ['hold'],
  hijack: ['hold', 'recast'],
  // Splice (id `quantum`)
  'splice-slash': ['hold'],
  'splice-divide': ['recast'],
  // Justice
  'justice-sheer-will': ['recast'],
  'justice-bind': ['recast'],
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
  // Devotion
  'passion-sermon': ['hold'],
  // Paper
  'paper-storybook': ['rmb'],
  'paper-plane': ['hold'],
  // Gold
  'fortune-fray': ['hold'],
  // Cloth
  'cloth-scarf-hand': ['hold'],
  // Marrow
  'marrow-antibody': ['hold'],
  // Myth
  'myth-whip': ['rmb', 'hold'],
  'myth-truth': ['recast'],
  'myth-determination': ['recast'],
  'myth-beast': ['recast'],
  'myth-pistol': ['hold'],
  // Psychic
  'psychic-en-passant': ['hold'],
  // Radiation
  'radiation-railgun': ['hold'],
  // Bind
  'bind-daggers': ['rmb', 'hold'],
  'bind-chain': ['recast'],
  'bind-siphon': ['recast'],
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

/** The tags for one ability id, in tray order. Empty for an ability with none. */
export function abilityTags(abilityId: string): readonly AbilityTag[] {
  return ABILITY_TAGS[abilityId] ?? [];
}
