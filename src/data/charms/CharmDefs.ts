import type { CharmCategory, CharmCondition, CharmDef, CharmEffect, CharmLiveStats, CharmPower, CharmSource, CharmStats } from './CharmTypes';

/**
 * The 150 charms: two in each of the sixty courts' shops, eighteen in the water, twelve in the stars.
 * A row is `[where, name, category, glyph, stats, when?, greater?]`. The greater form is the base pushed two
 * thirds further (costs stay as they are) unless the row writes its own. `own(...)` rows carry a one-off power instead,
 * `power, base number, greater number`, with any plain stats after it. Keep plain stats for the charm a stat belongs to:
 * a new charm that would be a third helping of healing or cooldowns wants a power of its own.
 */

type When = Partial<Record<CharmCondition, CharmLiveStats>>;
type Row = [string, string, 'o' | 'd' | 's', string, CharmStats, When?, CharmEffect?, [CharmPower, number, number]?];

function own(where: string, name: string, cat: 'o' | 'd' | 's', glyph: string, power: CharmPower, base: number, greater: number, stats: CharmStats = {}): Row {
  return [where, name, cat, glyph, stats, undefined, undefined, [power, base, greater]];
}

const CAT: Record<'o' | 'd' | 's', CharmCategory> = { o: 'offense', d: 'defense', s: 'support' };

const COURT_ROWS: Row[] = [
  // ── Brandmark (fire)
  ['hearth', 'Damage', 'o', 'blade', { damage: 15 }, , { stats: { damage: 25 } }],
  ['hearth', 'Burst', 'o', 'burst', { damage: 30, armor: -15 }, , { stats: { damage: 45, armor: -15 } }],
  ['powder', 'Splash', 'o', 'burst', { splash: 30 }],
  ['powder', 'Volley', 'o', 'arrow', {}, { far: { damage: 22 } }],
  own('boilerworks', 'Pressure', 's', 'gear', 'hurtCdr', 0.6, 1),
  ['boilerworks', 'Boiling', 'o', 'spiral', {}, { hurt: { damage: 28 } }],
  own('candlewick', 'Swarm', 'o', 'wing', 'bees', 4, 7),
  ['candlewick', 'Honey', 's', 'drop', { heal: 25 }],
  ['corona', 'Arc', 'o', 'bolt', { crit: 10 }],
  ['corona', 'Halo', 's', 'ring', { ultStart: 35 }],
  ['caldera', 'Burning', 'o', 'flame', { dotDmg: 33 }, , { stats: { dotDmg: 55 } }],
  ['caldera', 'Crust', 'd', 'mountain', { armor: 10 }],
  // ── The Drowned Reach (water)
  own('tidewater', 'Tide', 's', 'wave', 'tide', 30, 50),
  ['tidewater', 'Flowing', 'd', 'drop', { regen: 1.5 }],
  ['slickharbor', 'Slick', 'd', 'wave', {}, { moving: { dodge: 12 } }],
  ['slickharbor', 'Kindling', 'o', 'flame', { dotDmg: 18, dotDur: 18 }],
  ['sailmaker', 'Woven', 'd', 'knot', { shieldHp: 40 }],
  own('sailmaker', 'Mending', 's', 'hand', 'recover', 22, 36),
  ['rimefast', 'Frozen', 'd', 'gem', {}, { still: { armor: 20 } }],
  ['rimefast', 'Crackshot', 'o', 'arrow', {}, { still: { damage: 26 } }],
  ['inkwell', 'Blot', 'o', 'drop', {}, { foeHigh: { damage: 22 } }],
  ['inkwell', 'Slapstick', 'd', 'mask', { dodge: 8 }],
  ['abyssal', 'Abyss', 'o', 'eye', {}, { foeLow: { damage: 30 } }],
  ['abyssal', 'Hull', 'd', 'anchor', {}, { low: { armor: 25 } }],
  // ── Thornwild (life)
  ['bloom', 'Healthy', 'd', 'heart', { maxHp: 25 }, , { stats: { maxHp: 45 } }],
  own('bloom', 'Blooming', 's', 'leaf', 'castHeal', 6, 10),
  own('confection', 'Sweet', 's', 'heart', 'overheal', 40, 70),
  ['confection', 'Cleaver', 'o', 'blade', {}, { close: { damage: 22 } }],
  ['wildhunt', 'Hunter', 'o', 'claw', {}, { foeLow: { speed: 25, damage: 14 } }],
  ['wildhunt', 'Pack', 'o', 'fang', {}, { close: { lifesteal: 5 } }],
  own('spore', 'Plague', 'o', 'leaf', 'dotLow', 40, 67),
  ['spore', 'Symbiote', 's', 'root', {}, { hurt: { regen: 4 } }],
  ['ossuary', 'Marrow', 'd', 'bone', { maxHp: 15, armor: 5 }],
  ['ossuary', 'Blood', 'o', 'heart', { lifesteal: 4 }],
  own('heartwood', 'Sap', 's', 'root', 'grow', 30, 50),
  ['heartwood', 'Ironbark', 'd', 'shield', { armor: 15, speed: -5 }],
  // ── Highspire (air)
  own('galeward', 'Assassin', 'o', 'feather', 'ambush', 20, 40),
  ['galeward', 'Gust', 's', 'wing', { speed: 12 }],
  ['fable', 'Legend', 'o', 'crown', {}, { high: { damage: 24 } }],
  own('fable', 'Tale', 's', 'star', 'ultRefund', 20, 33),
  ['slumber', 'Dreaming', 's', 'moon', { ultCost: 16 }],
  own('slumber', 'Lucid', 'd', 'eye', 'dodgeHeal', 8, 14, {dodge: 6}),
  ['stormeye', 'Storm', 'o', 'bolt', {}, { opening: { damage: 30 } }],
  ['stormeye', 'Calm', 'd', 'spiral', {}, { still: { regen: 5 } }],
  ['orbit', 'Gravity', 'o', 'comet', { splash: 18, damage: 6 }],
  ['orbit', 'Orbiting', 'd', 'ring', { reflect: 20 }],
  ['starfall', 'Nova', 'o', 'sun', {}, { ult: { damage: 32 } }],
  ['starfall', 'Meteoric', 's', 'comet', { speed: 6 }, { opening: { speed: 20 } }],
  // ── Bedrock Hold (earth)
  ['stonehold', 'Stone', 'd', 'mountain', { shieldCharges: 2 }],
  ['stonehold', 'Titan', 'd', 'tower', { maxHp: 40, speed: -5 }],
  ['potter', 'Kiln', 'd', 'tower', {}, { opening: { armor: 30 } }],
  own('potter', 'Potter', 's', 'hand', 'castShield', 6, 10),
  own('dunesea', 'Dune', 's', 'hourglass', 'ramp', 20, 33),
  own('dunesea', 'Sirocco', 'o', 'spiral', 'momentum', 20, 33),
  own('forge', 'Forged', 'o', 'hammer', 'shieldDamage', 14, 23, {shieldHp: 15}),
  own('forge', 'Plated', 'd', 'shield', 'flat', 3, 5),
  ['geode', 'Faceted', 'o', 'gem', { crit: 6, critDmg: 35 }],
  own('geode', 'Prism', 'd', 'gem', 'bigHit', 26, 43),
  ['rubble', 'Ruinous', 'o', 'hammer', {}, { low: { damage: 38 } }],
  ['rubble', 'Rubble', 'd', 'mountain', {}, { hurt: { armor: 18 } }],
  // ── Voltreach (electricity)
  ['dynamo', 'Dynamo', 's', 'coil', { cdr: 10 }],
  ['dynamo', 'Static', 'o', 'coil', {}, { moving: { damage: 16 } }],
  own('circuit', 'Circuit', 's', 'gear', 'castChain', 0.8, 1.3),
  own('circuit', 'Virus', 'o', 'web', 'vsDot', 14, 23),
  own('bounce', 'Rebound', 'd', 'shell', 'third', 90, 150),
  own('bounce', 'Elastic', 's', 'knot', 'missingSpeed', 35, 58),
  ['lodestar', 'Magnetic', 'd', 'anchor', {}, { close: { armor: 18 } }],
  own('lodestar', 'Polar', 'o', 'arrow', 'polarity', 26, 43),
  own('halflife', 'Fallout', 'o', 'skull', 'fallout', 36, 60),
  own('halflife', 'Half-Life', 'o', 'hourglass', 'halflife', 4, 7),
  own('superposition', 'Uncertain', 's', 'eye', 'freeCast', 15, 25),
  own('superposition', 'Spliced', 'o', 'blade', 'bleed', 14, 23),
  // ── Fangmire (venom)
  ['fang', 'Poison', 'o', 'fang', { dotDur: 33 }, , { stats: { dotDur: 55 } }],
  own('fang', 'Serpent', 'o', 'serpent', 'dotCrit', 22, 37),
  own('shackle', 'Shackled', 'd', 'chain', 'brace', 16, 27),
  ['shackle', 'Penance', 'o', 'chain', {}, { low: { damage: 20, lifesteal: 4 } }],
  own('web', 'Webbed', 's', 'web', 'dotCdr', 0.15, 0.25),
  own('web', 'Cocoon', 'd', 'web', 'stillShield', 26, 43),
  ['cloak', 'Cloaked', 's', 'mask', {}, { opening: { speed: 16, armor: 14 } }],
  ['cloak', 'Backstab', 'o', 'key', {}, { opening: { crit: 25 } }],
  ['umbral', 'Shadow', 'o', 'moon', {}, { high: { crit: 15 } }],
  ['umbral', 'Dusk', 'd', 'moon', {}, { low: { dodge: 18 } }],
  ['grave', 'Reaper', 'o', 'cross', {}, { foeLow: { crit: 24 } }],
  ['grave', 'Undying', 'd', 'skull', {}, { low: { armor: 14, regen: 3 } }],
  // ── Lotterhaven (fate)
  own('card', 'Fated', 'o', 'star', 'fate', 7, 12),
  own('card', 'Gambler', 'o', 'ring', 'gamble', 50, 80),
  own('clockwork', 'Clockwork', 's', 'gear', 'clock', 2, 3.3),
  own('clockwork', 'Rewind', 'd', 'hourglass', 'rewind', 60, 100),
  own('treasury', 'Gilded', 'd', 'crown', 'shieldArmor', 12, 20, {shieldHp: 20}),
  own('treasury', 'Greedy', 'o', 'hand', 'greed', 18, 30),
  ['remembrance', 'Grudge', 'o', 'scale', {}, { hurt: { damage: 16, crit: 6 } }],
  own('remembrance', 'Memory', 's', 'lantern', 'hurtUlt', 60, 100),
  own('mind', 'Mindful', 's', 'crown', 'ultTrickle', 0.6, 1),
  ['mind', 'Foresight', 'd', 'star', {}, { far: { armor: 18 } }],
  own('war', 'War', 'o', 'horn', 'war', 20, 33),
  ['war', 'Rallying', 's', 'horn', { speed: 5 }, { hurt: { speed: 18 } }],
  // ── Choirholm (sound)
  own('brass', 'Encore', 's', 'bell', 'ultCdr', 60, 100),
  own('brass', 'Crescendo', 'o', 'horn', 'crescendo', 20, 33),
  own('cavern', 'Echoing', 'o', 'wave', 'echo', 20, 33),
  own('cavern', 'Resonant', 'd', 'bell', 'resonance', 22, 36),
  own('libretto', 'Paper', 'd', 'feather', 'sureDodge', 10, 6),
  ['libretto', 'Origami', 'o', 'wing', { speed: 5 }, { moving: { crit: 7 } }],
  ['masque', 'Mirage', 'o', 'mask', {}, { far: { crit: 14 } }],
  ['masque', 'Vanishing', 'd', 'key', {}, { hurt: { dodge: 14 } }],
  own('hush', 'Dread', 'o', 'claw', 'bully', 14, 23),
  own('hush', 'Hushed', 's', 'feather', 'quietRegen', 5, 8),
  own('cathedral', 'Blessed', 'd', 'cross', 'cheatDeath', 10, 50),
  own('cathedral', 'Choral', 's', 'bell', 'healUlt', 3, 5),
  // ── Solmara (light)
  own('noon', 'Radiant', 'o', 'sun', 'ultPower', 20, 33),
  own('noon', 'Noonday', 's', 'sun', 'ultHeal', 35, 58),
  own('lantern', 'Soul', 's', 'lantern', 'nthHeal', 8, 13),
  ['lantern', 'Wisp', 'd', 'lantern', {}, { low: { regen: 6 } }],
  own('mural', 'Palette', 's', 'leaf', 'palette', 70, 115),
  own('mural', 'Brushstroke', 'o', 'serpent', 'rapid', 14, 23),
  own('workshop', 'Tinker', 's', 'hammer', 'plate', 20, 13),
  own('workshop', 'Inventor', 'o', 'key', 'castHit', 28, 46),
  own('arcane', 'Theorem', 'o', 'knot', 'nth', 75, 125),
  ['arcane', 'Constant', 'd', 'scale', { armor: 7, reflect: 8 }],
  own('tribunal', 'Verdict', 'o', 'cross', 'verdict', 24, 40),
  own('tribunal', 'Righteous', 'd', 'scale', 'farReflect', 40, 65),
];

/** Rarer than anything on a shelf, and a little better for it. */
const FISH_ROWS: Row[] = [
  own('fire', 'Salamander', 'o', 'flame', 'ignite', 9, 15),
  own('fire', 'Cinderscale', 'd', 'shell', 'burnBack', 6, 10),
  own('water', 'Leviathan', 'o', 'fang', 'heavy', 22, 36),
  own('water', 'Pearl', 'd', 'shell', 'shieldRegrow', 24, 40),
  own('life', 'Bramble', 'd', 'root', 'thorns', 4, 7),
  own('life', 'Otter', 's', 'claw', 'healSpeed', 22, 35),
  own('air', 'Cloudfin', 's', 'comet', 'moveCdr', 14, 23),
  own('air', 'Skyray', 'o', 'bolt', 'travel', 45, 75),
  own('earth', 'Fossil', 'd', 'bone', 'harden', 14, 23),
  own('earth', 'Cavefish', 'o', 'bone', 'stillFoe', 18, 30),
  own('electricity', 'Eel', 's', 'coil', 'castZap', 7, 12),
  ['electricity', 'Lanternfish', 'o', 'burst', { splash: 20, crit: 5 }],
  own('slime', 'Hydra', 'd', 'serpent', 'secondHead', 25, 42),
  own('slime', 'Lamprey', 'o', 'skull', 'dotSteal', 12, 20),
  own('fate', 'Lucky Koi', 'd', 'chain', 'luckyHeal', 8, 14),
  own('fate', 'Goldfish', 's', 'anchor', 'boon', 14, 23),
  own('sound', 'Siren', 's', 'shield', 'healDamage', 14, 23),
  own('light', 'Sunfish', 's', 'tower', 'ultReset', 5, 8),
];

const STAR_ROWS: Row[] = [
  ['aries', 'Aries', 'o', 'aries', { damage: 35, speed: 10 }, , { stats: { damage: 50, speed: 15 } }],
  ['taurus', 'Taurus', 'd', 'taurus', { maxHp: 70, armor: 15 }],
  ['gemini', 'Gemini', 's', 'gemini', { cdr: 16, ultCost: 20 }],
  ['cancer', 'Cancer', 'd', 'cancer', { shieldHp: 80, reflect: 30 }],
  ['leo', 'Leo', 'o', 'leo', { crit: 16, critDmg: 60 }],
  ['virgo', 'Virgo', 's', 'virgo', { heal: 45, regen: 2.5 }],
  ['libra', 'Libra', 's', 'libra', { damage: 14, armor: 12, speed: 8 }],
  ['scorpio', 'Scorpio', 'o', 'scorpio', { dotDmg: 60, dotDur: 40 }],
  ['sagittarius', 'Sagittarius', 'o', 'sagittarius', { crit: 8 }, { far: { damage: 40 } }],
  ['capricorn', 'Capricorn', 'd', 'capricorn', { armor: 20, shieldCharges: 2 }],
  ['aquarius', 'Aquarius', 's', 'aquarius', { ultStart: 50, cdr: 12, splash: 15 }],
  ['pisces', 'Pisces', 'd', 'pisces', { lifesteal: 6, dodge: 13 }],
];

const FRACTIONAL = new Set(['regen', 'lifesteal']);

function push<T extends CharmStats>(s: T, by: number): T {
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(s) as [string, number][]) {
    out[k] = v < 0 ? v : FRACTIONAL.has(k) ? Math.round(v * by * 10) / 10 : k === 'shieldCharges' ? v + 1 : Math.round(v * by);
  }
  return out as unknown as T;
}

function greaterOf(base: CharmEffect, by: number): CharmEffect {
  const when: When = {};
  for (const [c, s] of Object.entries(base.when ?? {})) when[c as CharmCondition] = push(s!, by);
  return { stats: push(base.stats ?? {}, by), when };
}

const used = new Map<string, number>();
function make(row: Row, source: CharmSource, by: number): CharmDef {
  const [, name, cat, glyph, stats, when, greater, power] = row;
  const base: CharmEffect = { stats, ...(when ? { when } : {}) };
  const variant = used.get(glyph) ?? 0;
  used.set(glyph, variant + 1);
  return {
    id: `charm-${name.toLowerCase().replace(/[^a-z]+/g, '-')}`, name: `${name} Charm`, category: CAT[cat], glyph, variant, source,
    base: power ? { ...base, powers: { [power[0]]: power[1] } } : base,
    greater: power ? { ...greaterOf(base, by), powers: { [power[0]]: power[2] } } : greater ?? greaterOf(base, by),
  };
}

export const CHARMS: CharmDef[] = [
  ...COURT_ROWS.map((r) => make(r, { kind: 'court', court: r[0] }, 1.67)),
  ...FISH_ROWS.map((r) => make(r, { kind: 'fish', isle: r[0] }, 1.67)),
  ...STAR_ROWS.map((r) => make(r, { kind: 'star', sign: r[0] }, 1.45)),
];

const byId = new Map(CHARMS.map((c) => [c.id, c]));
export const getCharm = (id: string): CharmDef | undefined => byId.get(id);
export const courtCharms = (court: string): CharmDef[] => CHARMS.filter((c) => c.source.kind === 'court' && c.source.court === court);
export const isleFishCharms = (isle: string): CharmDef[] => CHARMS.filter((c) => c.source.kind === 'fish' && c.source.isle === isle);

/** What a court's shop asks, by how deep the court is (tier 1–4). */
export const charmPrice = (tier: number): number => [300, 300, 450, 600, 800][tier] ?? 800;
