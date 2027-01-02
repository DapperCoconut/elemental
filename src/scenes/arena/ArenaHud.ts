// The arena's HUD: ability tray, health gauge and their per-element variants, built at match start.

import Phaser from 'phaser';
import { Ability } from '../../elements/Ability';
import { quantumElement } from '../../elements/quantum';
import { ELEMENT_MAP } from '../../elements/ElementRegistry';
import { slotAbility, QUANTUM_SLOTS } from '../../data/QuantumLoadout';
import * as PlayerData from '../../data/PlayerData';
import { getEnhancement, MASTERY_SLOT, masteryBinds } from '../../data/Mastery';
import * as UI from '../../ui';
import { abilityTags, trayTags } from '../../data/AbilityTags';
import type { MirrorKit } from '../../elements/kits/MirrorKit';
import type { ArenaScene, AbilityBarEntry } from '../ArenaScene';

export function createArenaHud(arena: ArenaScene, W: number, H: number): void {
  const hudY = H - 30;
  const cardW = 130;
  const cardH = 48;
  // Hunt, Silence, Justice and Myth (its Final Destiny guns) have extra abilities
  // beyond the first 5; only show 5 at a time.
  const MULTI_FORM_ELEMENTS = ['hunt', 'silence', 'justice', 'myth']; // `silence` is Fear
  const trayAbilities = (id: string): Ability[] => {
    // The player's own element may carry an alternate ultimate, so read the fighter's copy.
    const el = id === arena.elementId ? arena.playerElement : ELEMENT_MAP[id];
    if (!el) return [];
    return MULTI_FORM_ELEMENTS.includes(id) ? el.abilities.slice(0, 5) : el.abilities;
  };
  // Quantum: one tray, up to five elements — each card remembers whose it is, because the
  // mastery bind and the cooldown read both have to be asked of that element, not the live one.
  const lo = arena.playerLoadout;
  const cards: Array<{ ab: Ability; el: string }> = lo
    ? QUANTUM_SLOTS.flatMap((k) => { const ab = slotAbility(lo.slots[k], k, lo.altQ); return ab ? [{ ab, el: lo.slots[k] }] : []; })
    : trayAbilities(arena.elementId).map((ab) => ({ ab, el: arena.elementId }));
  // The mastery ability gets a sixth card on C (Quantum's belongs to its sixth slot's element):
  // a stand-in ability carrying the enhancement's text, so the loop below draws it like any other.
  // A City run drafts its mastery mid-match, so the card is built hidden and shown when it lands.
  const six = lo?.sixth;
  const masteryEl = lo ? six?.elementId ?? '' : arena.elementId;
  const cityHidden = !!arena.cityRun && !arena.cityLoadout().masteryOn();
  const masteryId = lo ? six?.enhId : cityHidden ? masteryBinds(masteryEl)[MASTERY_SLOT] : arena.masteryBindFor(MASTERY_SLOT);
  const masteryEnh = getEnhancement(masteryEl, masteryId ?? '');
  const masteryAb: Ability | null = masteryEnh
    ? { id: masteryEnh.id, name: masteryEnh.name, description: masteryEnh.hudDescription ?? masteryEnh.description, displayKey: 'C', cooldown: 0, cast: () => {} }
    : null;
  if (masteryAb) cards.push({ ab: masteryAb, el: masteryEl });
  const abilities = cards.map((c) => c.ab);

  // Ability tray: a machined band, not a flat strip. Lit rule along the top
  // edge with etched ticks, so the bar reads as part of the same UI as the
  // menus rather than a black box taped to the screen.
  const trayTop = hudY - (cardH + 4) / 2;
  const trayAccent = lo ? quantumElement.color : (ELEMENT_MAP[arena.elementId]?.color ?? UI.C.arcane);
  UI.drawAbilityTrayBand(arena.add.graphics().setDepth(20), W, trayTop, cardH + 4, trayAccent);

  const totalWidth = Math.max(5, abilities.length) * cardW; // 5-wide, or 6 with a mastery ability
  const startX = W / 2 - totalWidth / 2 + cardW / 2;

  const fillColors: Record<string, number> = {
    'clay-slam':           0x9a5c32,
    'clay-rupture':        0xc38352,
    'clay-clot':           0x4e9cff,
    'clay-slink':          0x704128,
    'clay-fuse':           0xe0a36d,
    'give-life':           0x9fd0ff,
    'wax-bee-swarm':       0xf0b92a,
    'wax-pincher':         0xffefad,
    'wax-cluster-comb':    0xd99518,
    'wax-flee':            0xf2c85b,
    'wax-queen-bee':       0xffd23a,
    'paint-splotch':     0xe0457b,
    'paint-orange':      0xff8a1f,
    'paint-congeal':     0xb08a5a,
    'paint-still-life':  0xf3ead6,
    'paint-masterpiece': 0x2f7bff,
    'yin-yang':          0xfaf8f0,
    'pre-move':          0xb98cff,
    // Pale gold rather than the Expansion's own — both are money, and the mastery card has to
    // read apart from the ability whose key it may well be sitting on.
    market:              0xf7e08a,
    'magma-blunder':     0xff7733,
    'magma-hotshot':     0xffc44a,
    'magma-drink':       0x9fe8ff,
    'magma-core':        0xff5a1e,
    'magma-limoncello':  0xffe36a,
    'illusion-crack-shot': 0xff3b4a,
    'illusion-veil':       0x8a6cff,
    'illusion-relocate':   0xb45cff,
    'illusion-guise':      0xff4dd2,
    'illusion-dance':      0xff4dd2,
    masquerade:            0xffc94a,
    'ruin-shred':            0xc4392c,
    'ruin-lockdown':         0xa4552a,
    'ruin-skewer':           0x6b524a,
    'ruin-spikes':           0xff6a4d,
    'ruin-decay':            0xb08a3a,
    // Bone rather than any of the reds: the shed layer is the one thing this element makes
    // that isn't rusted, and the card has to read apart from whichever key it is sitting on.
    'screeching-steel':      0xe6d8cf,
    // Paper takes its card colours from the three storybooks: green knight, blue alien,
    // red fantasy — and the three keys that belong to no book stay paper-coloured.
    'paper-storybook':       0x6ef0a8,
    'paper-plane':           0xf2ead6,
    'paper-shuriken':        0xc8324a,
    'paper-mache':           0xa8996f,
    'paper-climax':          0xd45cf0,
    // Sand: the gun's iron, sandstone, the djinn's purple, soul sand, scarab emerald, and the wings.
    'dune-striker':          0xc9a05a,
    'dune-adventure':        0xd9ab63,
    'dune-sellout':          0x8a3cff,
    'dune-smuggle':          0xdfe8f6,
    'dune-scry':             0x28c878,
    'dune-gauntlet':         0xff8a2b,
    // Death paints its cards with the things it is allowed to be coloured by: the river, the
    // afterimage, the steel and the clock. Amputate takes the blood, which the kit otherwise
    // spends only on midnight.
    // Gold: grass, gold, the powder, the cane and the curse.
    'fortune-fray':          0x7ccf5a,
    'fortune-advance':       0xfff0a8,
    'fortune-billiards':     0xf0c33c,
    'fortune-heart':         0xe0a030,
    'fortune-rebirth':       0xffd34d,
    // …and the car is rust, which is the one thing in the element that is not worth anything.
    'drive-by-flex':         0x8c5c31,
    // Cloth: the scarf's red, needle steel, undyed wool for the bola, the tomato cushion, and fire.
    'cloth-scarf-hand':     0xd1435c,
    'cloth-needle-nexus':   0xd8dfe8,
    'cloth-constraining-cloth': 0xe8ddc4,
    'cloth-pincushion':     0xd33b2c,
    'cloth-burning-man':    0xff9130,
    // Marrow: bone for the antibody, then each cell's own hue — violet, green, cyan, magenta.
    'marrow-antibody':       0xf1e7d0,
    'marrow-macrosma':       0x7b6cd9,
    'marrow-neutralize':     0x2fc79b,
    'marrow-dendricles':     0x46c8f5,
    'marrow-mastacre':       0xf05fa8,
    // Tempest: pale wind for the three throws, sky for the current, lightning for the Eye.
    'tempest-gale':          0xc9e3ff,
    'tempest-kick':          0xf4f9ff,
    'tempest-front':         0x7fb4ff,
    'tempest-updraft':       0x4f6d99,
    'tempest-forecast':      0xfff3a6,
    // Pressure: steel for the punch, slab for the slam, pain red, steam, and the red-hot boiler.
    'pressure-punch':        0xc4cad1,
    'pressure-slam':         0x9a8b78,
    'pressure-point':        0xe0232f,
    'pressure-release':      0xeef1f3,
    'pressure-exceed':       0xff5a36,
    'pressure-build':        0xf0cf72,
    // Astra: mercury antimatter, supernova orange, furnace red, comet ice, the black hole's rim.
    'astra-antimatter':      0xb9c4d6,
    'astra-supernova':       0xff7a1a,
    'astra-fusion':          0xff4d2e,
    'astra-comet':           0x9fe6ff,
    'astra-singularity':     0xfff6d0,
    // Memory: obsidian for the shards, static grey, Rebirth's white, the grey record, Trauma red.
    'memory-forget':         0x5d527a,
    'memory-snatch':         0x8d8a99,
    'memory-rebirth':        0xf4f2ff,
    'memory-repression':     0x9a97a6,
    'memory-trauma':         0xd0213a,
    // String: cream silk, the spiders' velvet, hex purple, the control bar's wood, silk.
    'string-snag':           0xf2ece0,
    'string-spider-dance':   0x463a4e,
    'string-hexing-strand':  0x9b3dff,
    'string-marionette':     0xd9b98a,
    'string-linen-tomb':     0xbdb19c,
    // Ink — black and white only: ink, paper and the greys between
    'ink-finger-guns':       0xe8e4da,
    'ink-banana':            0xbdbab2,
    'ink-skedaddle':         0x8a8780,
    'ink-anvil':             0x4a4a4a,
    'ink-foux-world':        0xffffff,
    // Myth: a colour for each legend, void for the guns.
    'myth-mjolnir':          0x7fd4ff,
    'myth-excalibur':        0xffd166,
    'myth-gorgon':           0x5dff7a,
    'myth-horus':            0xffc93a,
    'myth-destiny':          0xfff6d5,
    'myth-pistol':           0xb39dff,
    'myth-shotgun':          0xb39dff,
    'myth-grenades':         0xb39dff,
    'myth-rifle':            0xb39dff,
    'myth-rocket':           0xff4a5e,
    'bleed-stop':           0xf2ede4,
    // Wood: carved wood, tea, birch bark, new leaves and the scythe's amber edge.
    'wood-mend':             0x9ccf5a,
    'wood-oakbrew':          0xc08a4a,
    'wood-escape-root':      0xa8743f,
    'wood-eternal-regrowth': 0xffd36a,
    'wood-woodland-sprite':  0xb8f07a,
    'wood-root-protect':     0xa8743f,
    'death-styx':            0x54cbb2,
    'death-disarm':          0xf5e14a,
    'death-riposte':         0xd6dde8,
    'death-amputate':        0xc42a3a,
    'death-deal':            0xd9b23a,
    'dpt-eutrophication': 0x7ac64b,
    'dpt-sawtooth':       0xf4efe2,
    'dpt-angler':         0x3fd8e8,
    'dpt-thrash':         0x6e3f8f,
    'dpt-kraken':         0xff2a3a,
    // Devotion: letters in pale gold, holy water in blue, the grenade in gilt, the crucifix in
    // wood and the chariot in fire.
    'passion-sermon':        0xf5e08a,
    'passion-holy-water':    0x8fd3ff,
    'passion-grenade':       0xe8b93a,
    'passion-crucifix':      0xc08a50,
    'passion-ascendance':    0xff9a2e,
    'emotion-stab':          0xe8503c,
    'emotion-rile':          0xd6dde6,
    'emotion-depress':       0x4a72b8,
    'emotion-euphoria':      0xffe24a,
    'emotion-nationalism':   0xe8c23a,
    'fireball':       0xff6600,
    'flame-dash':     0xff3300,
    'pressure-bomb':  0xff8800,
    'flame-body':     0xff9900,
    'flame-nuke':     0xcc2200,
    'supernova':      0xff8800,
    'water-cut':      0x0099ff,
    'splash':         0x00aadd,
    'tide-run':       0x00ffcc,
    'pressure-dagger': 0x0044bb,
    'pain-rain':      0x0033aa,
    'bubble-barrage': 0x55ccff,
    'petal-shotgun':  0x66dd44,
    'plant':          0x22aa22,
    'grow':           0x44ff88,
    'thorns':         0xcc2222,
    'thorn-drag':     0x116611,
    'pierce-the-skies': 0xccddff,
    'air-knock':      0x88ddff,
    'cloud-cover':    0xe4f2ff,
    'air-combo':      0x6699cc,
    'tornado-blade':  0x2255aa,
    'curling-bomb':   0x88ccff,
    'stab':           0xaa8844,
    'shield-up':      0x997744,
    'shield-slam':    0xbb9955,
    'shield-break':   0xcc8833,
    'bull-rush':      0xcc4400,
    'drone-command':  0xffaa00,
    'barrel-roll':    0xcc7700,
    'drone-destroy':  0xff6600,
    'shield-gen':     0xff8800,
    'train-morph':    0xff4400,
    'shd-claw':       0x660088,
    'shd-trap':       0x550077,
    'shd-blight':     0x440066,
    'shd-lantern':    0x8800cc,
    'shd-dark':       0x220044,
    'soul-lantern':         0xccaaff,
    'soul-arise':           0x9966cc,
    'soul-grave':           0x7722aa,
    'soul-death-whistle':   0x553388,
    'soul-reaping':         0x9955ee,
    // Hunt — human
    'hunt-crossbow':      0xcc4400,
    'hunt-blast':         0xff6600,
    'hunt-grenade':       0xff8822,
    'hunt-trail':         0xcc3300,
    'hunt-release-beast': 0x882200,
    // Hunt — beast
    'hunt-slash':         0xff2200,
    'hunt-pounce':        0xdd4400,
    'hunt-roar':          0xbb0011,
    'hunt-grapple':       0xaa2233,
    'hunt-blood-scent':   0x880000,
    // Hunt — hybrid
    'hunt-hybrid-shotgun': 0xdddde6,
    'hunt-roll':           0x99a3ad,
    'hunt-hook':           0xaab4c0,
    'hunt-adrenaline':     0x66cc88,
    'hunt-give-in':        0x663322,
    'time-strike':      0xffdd44,
    'time-bad-time':    0xff8844,
    'time-bubble':      0x55aaff,
    'time-anomaly':     0x9cff4a,
    'time-full-stop':   0xcccccc,
    'grav-meteor':      0x8844cc,
    'grav-pierce':      0xaa66ee,
    'grav-slam':        0x6622aa,
    'grav-reap':        0xcc88ff,
    'grav-unbound':     0x4422aa,
    'apocalypse':       0xff7733,
    'crt-rocket':       0xcc6622,
    'crt-scavenge':     0xb89a72,
    'crt-enhance':      0x8891a8,
    'crt-craft':        0xffaa44,
    'crt-eureka':       0xbb66ff,
    'zeus-spear':         0xffee00,
    'lightning-ball':     0xffcc00,
    'discharge':          0xffaa00,
    'flash-step':         0xffff99,
    'lightning-dragon':   0xffffff,
    'theseus-binds':      0xffc42e,
    'venom-inject':       0x66cc44,
    'pick-your-poison':   0xcc55ff,
    'acid-reflux':        0x33ff33,
    'venom-burrow':       0x448822,
    'acid-apocalypse':    0x225511,
    'fate-card-throw':   0x88eecc,
    'fate-side-shuffle': 0x44aacc,
    'fate-dice-of-doom': 0xffcc44,
    'fate-clover-cleave': 0x3fbf5a,
    'fateweaver':        0xc22a3a,
    'fate-all-in':       0xff4400,
    'baton':              0xa82c48,
    'crescendo':          0xf0c04e,
    'fermata':            0xc9c43a,
    'hum':                0xff3b4a,
    'call-of-the-void':   0xd9a441,
    // Magnet
    'magnet-coin':        0xffd060,
    'magnet-repulse':     0x3399ff,
    'magnet-nail':        0xccddee,
    'magnet-spike':       0x88ccff,
    'magnet-mecha':       0x1f5fbf,
    // Metal
    'metal-slash':        0x8899aa,
    'metal-siphon':       0xd21f3c,
    'metal-chakram':      0xc9a24a,
    'metal-scrap-shield': 0x667788,
    'metal-bloodsteel':   0x8b0f1e,
    'blood-letter':       0xff5a70,
    // Plasma
    'plasma-phaser':          0xcc44ff,
    'plasma-current':         0xbb33ff,
    'plasma-unstable-charge': 0xff2f8f,
    'plasma-chaos-blades':    0xdd44ff,
    'plasma-pure-chaos':      0xff88ff,
    'plasmorb':               0xe070ff,
    // Light
    'light-lance':    0xfff4a8,
    'blink':          0x88ddff,
    'prism-ramp':     0x66ddff,
    'light-trick':    0xffdd66,
    'light-supernova': 0xffdd44,
    // Gunpowder
    'gunpowder-fire':           0x8d97a3,
    'gunpowder-powder-slam':    0x6b5f66,
    'gunpowder-mortar-battery': 0xd9a441,
    'gunpowder-cannon-barrage': 0x5c4326,
    'gunpowder-fire-at-will':   0xffaa33,
    'blast-infuse':             0xff5a1f,
    // Adrenaline
    'rubber-punch':       0xff5577,
    'rubber-sling':       0xff77aa,
    'rubber-bounce-form': 0xffaacc,
    'rubber-band':        0x222222,
    'rubberage':          0xff2244,
    // Math
    'math-crunch':    0x5ee6c8,
    'math-integrate': 0x3fd0ae,
    'math-rate':      0xff3b4e,
    'math-derive':    0xffd866,
    'math-42':        0xf2f6ea,
    'math-by-parts':  0xffd866,
    // Technology
    'tech-cruncher': 0x33ff88,
    'tech-ads':      0x44ccaa,
    'tech-zip':      0xffcc44,
    'tech-webdrag':  0x66eecc,
    'tech-admin':    0xff4444,
    // Echo (abstract combined: fate + light)
    'echo-shot':     0xccccff,
    'echo-guess':    0xaaaadd,
    'echo-lantern':  0xffffaa,
    'echo-bat':      0x8888cc,
    'echo-eclipse':  0xffffff,
    // Subterfuge (abstract combined: slime + fate)
    'sub-cutter':    0xdd2233,
    'sub-spray':     0xff4444,
    'sub-recruit':   0x881122,
    'sub-bribe':     0x66dd66,
    'sub-heist': 0xc9a24a,
    // Growth (bacterium rework)
    'growth-click':      0x55cc44,
    'growth-evolve':     0x44ddaa,
    'growth-virus':      0x77dd33,
    'spore-spray':       0x338822,
    'auxiliary-growth':  0x88bb22,
    // Fear (element id `silence`)
    'fear-scare':          0x9a3cff,
    'fear-creep':          0x3a3350,
    'fear-cage':           0x8a4a22,
    'fear-panic':          0xff2a2a,
    'fear-haunt':          0xebe7df,
    'banshee-wail':        0x4fc4ff,
    // Snow
    'snow-ball':    0xdcecff,
    'snow-shovel':  0x9aa4b0,
    'snow-blow':    0xe0472c,
    'snow-machine': 0x2f74c9,
    'snow-bite':    0x203f86,
    'snow-cocoa':   0x9a5c30,
    // Space
    'space-slice':     0xe3202f,
    'space-constrict': 0xb3121f,
    'space-swap':      0xf1e4e4,
    'space-blitz':     0xff6b75,
    'space-reform':    0x6e0a13,
    'space-paths':     0xff3b48,
    // Festivity
    'jov-ornament': 0xd92b2b,
    'jov-gift':     0x2fa84f,
    'jov-wishlist': 0xc9ad74,
    'jov-wrap':     0xff3b3b,
    'jov-pierce':   0xb3121c,
    'jov-tree':     0x1f7a3a,
    // Stone
    'stone-lob':       0x8a857d,
    'stone-form':      0xb9b2a6,
    'stone-statue':    0x5d5952,
    'stone-rend':      0x5fb6e8,
    'stone-catacombs': 0x9b4dff,
    // Friction
    'fric-slide':   0xffd25a,
    'fric-grind':   0xb9c0cc,
    'fric-eight':   0x6c6f79,
    'fric-dance':   0xff8a1e,
    'fric-fault':   0xb3200c,
    'fric-tag':     0xff5fc8,
    // Slime (id `goo`)
    'goo-launch':   0x5fd35a,
    'goo-snack':    0xff8fb8,
    'goo-shield':   0x4aa8ff,
    'goo-slide':    0xf2c93a,
    'goo-rain':     0xa86cff,
    // Silence (id `mute`)
    'mute-technique': 0xdedede,
    'mute-hollow':    0xffffff,
    'mute-sanctuary': 0x8a8a90,
    'mute-focus':     0x2a2a30,
    'mute-muffle':    0xe0141e,
    'mute-hush':      0x7a0a10,
    // Flint
    'flint-starter':  0xff6a14,
    'flint-hands':    0xffb43a,
    'flint-striker':  0xff8a1e,
    'flint-refine':   0xc9d0d8,
    'flint-shock':    0xd2231a,
    'flint-geomancy': 0x2a8cff,
    // Laser
    'laser-refraction': 0xff2a4a,
    'laser-field':      0xd81c3c,
    'laser-tripwire':   0xff7a8a,
    'laser-photon':     0xfff0f2,
    'laser-splice':     0x8a0a1c,
    // Steel
    'steel-wrench':     0x9aa4b0,
    'steel-construct':  0x6f7d3c,
    'steel-strapon':    0xe0302a,
    'steel-wrangle':    0xff2236,
    'steel-behemoth':   0x141518,
    'steel-destroyer':  0xff6a1e,
    // Authority
    'authority-cripple': 0x2a5bd7,
    'authority-riot':    0xa4512a,
    'authority-gas':     0xc4cf9e,
    'authority-tase':    0xffd21a,
    'authority-martial': 0x16181d,
    // Gas
    'gas-match':   0xff7a1a,
    'gas-ghouls':  0xa8d84e,
    'gas-push':    0x8a939c,
    'gas-release': 0xdcf58a,
    // Lead
    'lead-handgun':    0xc4cad3,
    'lead-barrage':    0xff9a3a,
    'lead-accumulate': 0x8fa8ff,
    'lead-disposal':   0x7a1f24,
    'lead-builder':    0x22252a,
    'lead-bite':       0x9a5cff,
    // Alcohol
    'alcohol-flask':   0xd9a441,
    'alcohol-molotov': 0xff8a2a,
    'alcohol-brewery': 0x5b2a86,
    'alcohol-rage':    0xe23a3a,
    'alcohol-toast':   0x8e1b3a,
    // Miracle
    'miracle-fortune':  0xfff2b0,
    'miracle-twice':    0xffd23a,
    'miracle-tunnel':   0xbfe3ff,
    'miracle-combust':  0xffffff,
    'miracle-hailmary': 0xe0b53a,
    // Debt
    'debt-bolt':     0xc9a24a,
    'debt-cycle':    0x8a6a2e,
    'debt-shark':    0x7c828b,
    'debt-hessians': 0x5a6136,
    'debt-taxes':    0x3f7a45,
    // Amber
    'amber-sling':      0xe89a2c,
    'amber-moskeeters': 0x7c8590,
    'amber-summon':     0xeadfc4,
    'amber-ponder':     0xffc65a,
    'amber-king':       0xa85a12,
    // Nature
    'nature-thorn':      0x9a6a3a,
    'nature-photo':      0xfff2a0,
    'nature-cows':       0xf4f0e8,
    'nature-wolf':       0xc0362c,
    'nature-apocalypse': 0xff5a14,
    // Magic (id `arcana`)
    'arcana-crux':       0xb08cff,
    'arcana-spellbook':  0xe8b84a,
    'arcana-side':       0xdcccff,
    'arcana-meditate':   0xa66bff,
    'arcana-teleport':   0x7a4ad0,
    // Bind
    'bind-daggers':      0xa9a2b8,
    'bind-link':         0x8fe8ff,
    'bind-claw':         0xe0b743,
    'bind-flog':         0x8d5fd3,
    'bind-final':        0xc4101c,
    'bind-offer':        0xffaa00,
    // Obsidian
    'obsidian-arrow':    0xb07a44,
    'obsidian-perch':    0xfff4d0,
    'obsidian-molt':     0xb8a0ff,
    'obsidian-become':   0x3fc1b0,
    'obsidian-watch':    0xf0b43a,
    'obsidian-brood':    0xff2a3a,
    // Spore
    'spore-burst':       0xb07ae0,
    'spore-shell':       0xe8d4b8,
    'spore-mine':        0x7a4a9a,
    'spore-decompose':   0x6ad06a,
    'spore-field':       0xc04ad8,
    // Void
    'void-slash':        0x9b5cff,
    'void-awaken':       0x2f6fa8,
    'void-cloak':        0x3a2a5a,
    'void-age':          0xb06cff,
    'void-sea':          0x4a2a9a,
    // Corrosion
    'crs-current':       0x2f7f9a,
    'crs-rust':          0xb5562a,
    'crs-misfire':       0xd8783e,
    'crs-mines':         0x5a6064,
    'crs-mount':         0x3e8a80,
    // Eclipse
    'ecl-strike':        0xf2a52e,
    'ecl-barrage':       0xff6a1e,
    'ecl-mask':          0xe8c14a,
    'ecl-path':          0xb8c8e6,
    'ecl-penumbra':      0x4a3a78,
    // Copper
    'copper-pylon':      0xb87333,
    'copper-chain':      0x9ff3ff,
    'copper-emp':        0x3fb8e8,
    'copper-short':      0xd9b34a,
    'copper-overload':   0xffffff,
    'copper-spark':      0x3fb8e8,
    // Glass
    'glass-blow':         0x7fd8d0,
    'glass-forge':        0x4fb3e8,
    'glass-temper':       0xff9a3c,
    'glass-defenestrate': 0xeafffb,
    'glass-purpose':      0xf07ab8,
    // Atom
    // Mirror
    'mir-flare':          0xc9d4de,
    'mir-slam':           0xd8b45a,
    'mir-leech':          0x7d8b99,
    'mir-swap':           0xb89cff,
    'mir-fortunes':       0x2a1530,
    // Code
    'cde-blast':          0x22ff66,
    'cde-if':             0xffab19,
    'cde-codex':          0x4c97ff,
    'cde-quit':           0xff3344,
    'cde-mod':            0x0b3a1a,
    // Signal
    'sig-broadcast':      0x8ff0ff,
    'sig-appraise':       0xffc93c,
    'sig-channel':        0xff4fa3,
    'sig-rig':            0xb06cff,
    'sig-over':           0xff2d7a,
    // Mercury
    'mercury-shot':       0xc8d2dc,
    'mercury-splatter':   0x9be05a,
    'mercury-slide':      0x9fc4e0,
    'mercury-bead':       0xe0483a,
    'mercury-metallurgy': 0xdce4ea,
    // Economy
    'eco-coins':          0xf2c53d,
    'eco-invest':         0x3fdc6a,
    'eco-ruin':           0xd23a3a,
    'eco-insure':         0x66b8ff,
    'eco-trickle':        0xfff1b0,
    // Pain
    'pain-bout':          0xff5a4a,
    'pain-barrage':       0xff2a2a,
    'pain-torture':       0x9a1420,
    'pain-shoulder':      0xd8283a,
    'pain-stand':         0xff8a4a,
    'pain-amplifier':     0xff2a2a,
    // Adrenaline
    'adr-putt':           0xffffff,
    'adr-touchdown':      0x8a4a22,
    'adr-batter':         0xd9a35a,
    'adr-sk8r':           0xff5a1f,
    'adr-dunk':           0xe8731f,
    'forsake-drill':      0x6a6876,
    'forsake-dynamite':   0xc81e1e,
    'forsake-predestination': 0x8a8a92,
    'forsake-crawl':      0xff5a1a,
    'forsake-own-making': 0x7a0a0a,
    // Alkaline
    'alk-click':          0xe9f1ff,
    'alk-factory':        0x2f7bff,
    'alk-defense':        0x5cff3a,
    'alk-barricade':      0x9aa6b8,
    'alk-q':              0xf2c14a,
    // Harvest
    'hrv-sow':            0x9a4fd6,
    'hrv-mortar':         0xd8343a,
    'hrv-ritual':         0xb3121f,
    'hrv-reap':           0xb8c0c8,
    'hrv-egg':            0x2c2228,
    // Immortality (the champion's slots)
    'imm-click':          0xffd34a,
    'imm-e':              0xfff0b0,
    'imm-r':              0x9fc4ff,
    'imm-f':              0xff9a4a,
    'imm-q':              0xffffff,
    'atom-click':         0x7ff6ff,
    'atom-cut':           0x4fc3ff,
    'atom-r':             0xff5a4e,
    'atom-f':             0xd8f05a,
    'atom-q':             0xfff3a0,
    // Leather
    'leather-whip':   0x8b5a2b,
    'leather-barrel': 0x9aa3ad,
    'leather-lasso':  0xc9a26b,
    'leather-brand':  0xff7a1a,
    'leather-steed':  0x5a3618,
    // Passion (id `romance`)
    'romance-bite':       0xff5fa2,
    'romance-smooch':     0xd81b4a,
    'romance-chocolates': 0x5a2f1b,
    'romance-makeout':    0x5a1f45,
    'romance-shot':       0xff9cc8,
    // Justice (divine) — gold on the ground, pale blue in the air
    'justice-stab':           0xc9a13a,
    'justice-coliseum':       0x9c9382,
    'justice-sheer-will':     0x2f7bff,
    'justice-flight':         0xa8ccff,
    'justice-judgement-day':  0xf0d68a,
    'justice-spear-throw':    0xfff3cf,
    'justice-bind':           0x7d5f22,
    'justice-pillar':         0xff7a1f,
    'justice-descend':        0xe6e1d2,
    'justice-seraphim':       0xd8283c,
    // Dream (divine) — the Sandmen's gold, the pillow, the dagger's silver, the nightmare's red
    'dream-sandmen':          0xd7b25a,
    'dream-delve':            0x8b5cf6,
    'dream-pillow-fight':     0xbfd0ff,
    'dream-sleep-tight':      0xc8d4ff,
    'dream-nightmare':        0xff3b6b,
    testament:                0x2f7bff,
    'magma-hand-cannon':      0xff3a14,
    // Sound Mastery — the brass of the stave the composition is written on
    compose:                  0xffe9a8,
    // Splice (id `quantum`) — the domination green, the pale of a fresh cut, the lifted stone
    'splice-slash':          0xd8ffe4,
    'splice-domination':     0x5dff8a,
    'splice-divide':         0x9a8a6a,
    'splice-graft':          0x3fcf9a,
    'splice-cuts':           0x2fff6a,
  };

  // What a card's face is told about the ability it is showing, by the name now on the card: a
  // form may have put another ability there, and the Mirror's cards carry the enemy's.
  const cardDefs = new Map<string, { name: string; el: string }>();
  const resolveCard = (id: string, shown: string): UI.CardFaceInfo => {
    const def = cardDefs.get(id);
    const lent = (arena.kits.get('mirror') as MirrorKit | undefined)?.borrowedOn(id);
    if (lent && lent.name === shown) return { tags: abilityTags(lent.id), ult: id === 'mir-fortunes' };
    const tags = trayTags(id, shown, def?.name, (slot) => arena.hasUpgradeFor(def?.el ?? arena.elementId, slot));
    return { tags: tags ?? [], ult: tags !== null && arena.player.isChargedUltimateId(id) };
  };
  // Quantum's Q card may belong to an element that is not live; the charge bank still has to
  // know what it is saving toward.
  // Splice: its own five ride on the same keys, so each slot's card is cut in half — Splice's
  // ability on the top half, the loadout's on the bottom. Right click flips which half is live
  // (SpliceKit dims the other, reading `spliceTrayRows`).
  const spliceAbs = lo ? quantumElement.abilities : [];
  arena.player.ultExtraDefs = [...abilities, ...spliceAbs].filter((a) => a.displayKey === 'Q');
  arena.spliceTrayRows = lo ? { splice: [], loadout: [] } : null;
  const halfH = (cardH - 4 - 2) / 2;

  const cardsToBuild: Array<{ ab: Ability; el: string; i: number; top: number; h: number; row?: 'splice' | 'loadout' }> = [];
  abilities.forEach((ab, i) => {
    const full = hudY - (cardH - 4) / 2;
    if (lo && i < spliceAbs.length) {
      cardsToBuild.push({ ab: spliceAbs[i], el: 'quantum', i, top: full, h: halfH, row: 'splice' });
      cardsToBuild.push({ ab, el: cards[i].el, i, top: full + halfH + 2, h: halfH, row: 'loadout' });
    } else {
      cardsToBuild.push({ ab, el: cards[i].el, i, top: full, h: cardH - 4 });
    }
  });

  cardsToBuild.forEach(({ ab, el: cardEl, i, top, h, row }) => {
    const x = startX + i * cardW;
    const compact = !!row;

    const mastery = ab === masteryAb;
    const cardId = ab.id;
    const cardColor = mastery ? 0xffaa00 : (fillColors[ab.id] ?? 0x4466aa);

    // The card is its own accent: a notched plate tinted by the ability
    // colour, gold-framed for the mastery ability.
    const bg = arena.add.graphics().setDepth(21);
    const px = x - (cardW - 4) / 2;
    const py = top;
    UI.drawAbilityCardPlate(bg, px, py, cardW - 4, h, cardColor, mastery);
    if (row) arena.spliceTrayRows?.[row].push(new Phaser.Geom.Rectangle(px, py, cardW - 4, h));

    const fill = arena.add
      .rectangle(x - (cardW - 4) / 2, py + h / 2, 0, h, cardColor, 0.45)
      .setOrigin(0, 0.5)
      .setDepth(22);

    // The label and sub-label are kept as hidden text: kits still rename cards by writing
    // them, and the face reads the label back. The tray itself prints no descriptions.
    const lbl = arena.add.text(x, hudY, `${ab.displayKey}  ${ab.name}`, {
      fontSize: '11px', fontFamily: UI.FONT_DISPLAY,
    }).setVisible(false);
    const desc = arena.add.text(x, hudY, ab.description, {
      fontSize: '9px', fontFamily: UI.FONT_UI,
    }).setVisible(false);
    cardDefs.set(cardId, { name: ab.name, el: cardEl });
    const face = new UI.AbilityCardFace(arena, px, py, cardW - 4, h, cardColor,
      ab.displayKey, mastery, resolveCard, 23, compact);

    arena.abilityBars.push({
      fill, abilityId: cardId, maxWidth: cardW - 4, lbl, desc, baseFillColor: cardColor,
      ability: lo && !mastery ? ab : undefined, face,
    });
    if (mastery && cityHidden) {
      const parts = [bg, fill, ...face.objects()] as unknown as Phaser.GameObjects.Components.Visible[];
      for (const o of parts) o.setVisible(false);
      arena.showMasteryCard = () => { for (const o of parts) o.setVisible(true); arena.showMasteryCard = null; };
    }
    if (arena.elementId === 'ink') {
      arena.inkHudCards.push({ objs: [bg, fill, ...face.objects()], x, y: hudY, w: cardW - 4, h: cardH - 4, key: ab.displayKey, abilityId: cardId, lbl });
    }

    if (arena.elementId === 'hunt') {
      arena.huntNormalHudCards.push(bg, fill, ...face.objects());
    } else if (arena.elementId === 'justice') {
      arena.justiceGroundHudCards.push(bg, fill, ...face.objects());
    }
  });

  // Form-swapping elements get a hidden card row per extra form, built on the same plates
  // as the first row so a transform swaps the tray's contents without changing its look.
  const buildRow = (
    list: Ability[], fills: AbilityBarEntry[], cards: Phaser.GameObjects.GameObject[], fallback: number,
  ) => {
    list.forEach((ab, i) => {
      const x = startX + i * cardW;
      const mastery = !!masteryAb && ab.id === masteryAb.id;
      const cardColor = mastery ? 0xffaa00 : (fillColors[ab.id] ?? fallback);
      const bg = arena.add.graphics().setDepth(21).setVisible(false);
      const px = x - (cardW - 4) / 2;
      const py = hudY - (cardH - 4) / 2;
      UI.drawAbilityCardPlate(bg, px, py, cardW - 4, cardH - 4, cardColor, mastery);
      const fill = arena.add.rectangle(px, hudY, 0, cardH - 4, cardColor, 0.45)
        .setOrigin(0, 0.5).setDepth(22).setVisible(false);
      const lbl = arena.add.text(x, hudY, `${ab.displayKey}  ${ab.name}`, {
        fontSize: '11px', fontFamily: UI.FONT_DISPLAY,
      }).setVisible(false);
      const desc = arena.add.text(x, hudY,
        ab.description, {
          fontSize: '9px', fontFamily: UI.FONT_UI,
        }).setVisible(false);
      if (!cardDefs.has(ab.id)) cardDefs.set(ab.id, { name: ab.name, el: arena.elementId });
      const face = new UI.AbilityCardFace(arena, px, py, cardW - 4, cardH - 4, cardColor,
        ab.displayKey, mastery, resolveCard);
      face.setVisible(false);
      fills.push({
        fill, abilityId: ab.id,
        maxWidth: cardW - 4, lbl, desc, baseFillColor: cardColor, face,
      });
      cards.push(bg, fill, ...face.objects());
    });
  };

  if (arena.elementId === 'hunt') {
    arena.huntNormalFills = [...arena.abilityBars];
    // The beastling is on C in every form. As the beast it is held, and called something else.
    const pup = masteryAb && !cityHidden ? masteryAb : null;
    buildRow([...arena.playerElement.abilities.slice(5, 10), ...(pup ? [{ ...pup, name: 'Latch', description: 'Hold: it latches on and scratches. Let go to leap to it' }] : [])], arena.huntBeastFills, arena.huntBeastHudCards, 0xaa2233);
    buildRow([...arena.playerElement.abilities.slice(10, 15), ...(pup ? [pup] : [])], arena.huntHybridFills, arena.huntHybridHudCards, 0xcc5522);
  } else if (arena.elementId === 'justice') {
    arena.justiceGroundFills = [...arena.abilityBars];
    // Vigilante Vengeance is on C in both stances, so the flight row carries its card too.
    buildRow([...arena.playerElement.abilities.slice(5, 10), ...(masteryAb ? [masteryAb] : [])], arena.justiceFlightFills,
      arena.justiceFlightHudCards, 0xa8ccff);
  }

  UI.drawDodgeKeycap(arena.add.graphics().setDepth(21), W - 50, hudY, trayAccent);
  arena.add.text(W - 50, hudY - 3, 'SPACE', {
    fontSize: '10px', fontFamily: UI.FONT_DISPLAY, color: UI.T.bright, letterSpacing: 1,
  }).setOrigin(0.5).setDepth(23);
  arena.add.text(W - 50, hudY + 9, arena.elementId === 'alkaline' ? 'Swap' : arena.elementId === 'wax' ? 'Formation' : arena.elementId === 'plasma' ? 'Unstable' : arena.elementId === 'dune' ? 'Jump, dash' : 'Dodge', {
    fontSize: '9px', fontFamily: UI.FONT_UI, color: UI.T.dim,
  }).setOrigin(0.5).setDepth(23);

  const [cornerTop, cornerBottom] = UI.trayCornerColors(trayAccent);
  arena.trayFx = new UI.AbilityTrayFx(arena, () => arena.abilityBars, cornerTop, cornerBottom);

  arena.createPlayerHpBar(W);
}
