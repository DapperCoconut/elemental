import { type Champion, cleanChampion, rollChampion, build } from './Champion';

/**
 * Champions nobody has to build: the Hub's regulars have some of their own up on the nexus, and the harder bots bring
 * these, or something off the dice, down with them.
 */
type Raw = Partial<Omit<Champion, 'look'>> & { look?: Partial<Champion['look']> };
const made = (by: string, n: string, c: Raw): Champion => {
  const out = cleanChampion({ v: 1, by, n, roll: [60, 60, 60], trait: '', armor: {}, skills: {}, p: [], dye: {}, ...c, look: { aura: '', trail: '', hair: 'short', face: 'smile', ...c.look } });
  if (!out) throw new Error(`champion ${n}`);
  return out;
};
const plate = (m: string, ...on: ('helm' | 'chest' | 'legs' | 'boots')[]): Champion['armor'] => Object.fromEntries(on.map((t) => [t, { t, m: Array.from({ length: { helm: 2, chest: 4, legs: 3, boots: 1 }[t] }, () => m) }]));

export const MADE: readonly Champion[] = [
  made('Digby', 'Old Pickaxe', { size: 'normal', trait: 'scarred', weapon: { t: 'axe', m: ['iron', 'steel'], h: 'oak' }, armor: plate('iron', 'helm', 'chest'), skills: { e: { t: 'fissure', m: ['shove'] }, r: { t: 'mines', m: ['onemore'] }, f: { t: 'leap', m: [] } }, dye: { shirt: 11, pants: 14 }, look: { face: 'stern', hair: 'bald' } }),
  made('Opal', 'Glass Dancer', { size: 'small', trait: 'featherlight', weapon: { t: 'dagger', m: ['quartz'], h: 'willow' }, skills: { e: { t: 'blink', m: ['parting', 'quick'] }, r: { t: 'flurry', m: ['ambush', 'bleeding'] }, f: { t: 'mirror', m: ['fleet'] } }, p: ['swift'], dye: { skin: 13, hair: 10, shirt: 9, pants: 8, power: 10 }, look: { aura: 'petal', hair: 'bun', trail: 'ghost' } }),
  made('Bram', 'Sir Thunk', { size: 'big', weapon: { t: 'hammer', m: ['lead', 'lead', 'basalt'], h: 'maple' }, armor: plate('steel', 'helm', 'chest'), skills: { e: { t: 'quake', m: ['concuss'] }, r: { t: 'bulwark', m: ['prickly'] }, f: { t: 'charge', m: [] } }, dye: { shirt: 14, pants: 15, power: 1 }, look: { face: 'stern' } }),
  made('Juniper', 'Pack Leader', { size: 'normal', trait: 'quick', weapon: { t: 'bow', m: ['silver'], h: 'ash' }, skills: { e: { t: 'wolves', m: ['onemore', 'angry'] }, r: { t: 'disengage', m: ['stock'] }, f: { t: 'mark', m: ['exposing'] }, q: { t: 'legion', m: ['hardy'] } }, dye: { hair: 11, shirt: 4, pants: 11, power: 3 }, look: { hair: 'long', trail: 'dust' } }),
  made('Vesper', 'Nightfall', { size: 'normal', trait: 'hungry', weapon: { t: 'scythe', m: ['shadow', 'blood'], h: 'ebony' }, skills: { e: { t: 'drain', m: ['lasting'] }, r: { t: 'well', m: ['bleeding'] }, f: { t: 'blink', m: ['leech'] }, q: { t: 'thousand', m: ['execute', 'leech'] } }, dye: { skin: 14, hair: 13, shirt: 15, pants: 15, power: 8 }, look: { aura: 'smoke', hair: 'long', face: 'mask', trail: 'ghost' } }),
  made('Tolly', 'Boomstick Bill', { size: 'big', weapon: { t: 'axe', m: ['ember', 'steel'], h: 'oak', gun: 1 }, skills: { e: { t: 'bomb', m: ['burning', 'wider'] }, r: { t: 'bombers', m: ['deathburst'] }, f: { t: 'comet', m: ['refund'] }, q: { t: 'starfall', m: ['burning'] } }, dye: { hair: 1, shirt: 0, pants: 11, power: 1 }, look: { hair: 'mohawk', face: 'shades', aura: 'flame', trail: 'ember' } }),
  made('Marlow', 'Stormglass', { size: 'small', trait: 'focused', weapon: { t: 'wand', m: ['storm'], h: 'spirit' }, skills: { e: { t: 'storm', m: ['longer', 'chain'] }, r: { t: 'pulse', m: ['chilling', 'keen'] }, f: { t: 'overdrive', m: [] }, q: { t: 'judgement', m: ['chain'] } }, dye: { skin: 6, hair: 13, shirt: 7, pants: 7, power: 6 }, look: { aura: 'spark', hair: 'spiky' } }),
  made('Wren', 'The Long Wait', { size: 'normal', trait: 'lucky', weapon: { t: 'bow', m: ['star'], h: 'birch', gun: 1, p: ['temper'] }, skills: { e: { t: 'lance', m: ['farshot', 'planted'] }, r: { t: 'mines', m: ['concuss'] }, f: { t: 'disengage', m: ['parting'] } }, dye: { hair: 14, shirt: 4, pants: 4, power: 3 }, look: { face: 'patch', hair: 'short' } }),
  made('Pip', 'Tiny Tyrant', { size: 'small', trait: 'savage', weapon: { t: 'gauntlets', m: ['ember', 'ember'] }, skills: { e: { t: 'rush', m: ['stock', 'burning'] }, r: { t: 'rising', m: ['close'] }, f: { t: 'warcry', m: ['fleet'] }, q: { t: 'cataclysm', m: ['burning'] } }, p: ['shrink'], dye: { skin: 12, hair: 0, shirt: 0, pants: 15, power: 0 }, look: { face: 'grin', hair: 'mohawk', aura: 'flame' } }),
  made('Solenne', 'Dawnwarden', { size: 'big', trait: 'divine', weapon: { t: 'spear', m: ['sun'], h: 'world' }, armor: plate('silver', 'helm'), skills: { e: { t: 'nova', m: ['mending'] }, r: { t: 'sanctuary', m: ['guarded'] }, f: { t: 'leap', m: ['aftershock'] }, q: { t: 'ascend', m: [] } }, dye: { hair: 2, shirt: 13, pants: 2, power: 2 }, look: { aura: 'halo', hair: 'long', trail: 'dust' } }),
];

/** What a bot of this level brings (0 easy to 4 nightmare), or null for one of the four ordinary hosts. */
export function botChampion(level: number, power: number, r: () => number = Math.random): Champion | null {
  const chance = [0, 0, 0.35, 0.55, 0.7][Math.max(0, Math.min(4, Math.round(level)))];
  if (r() >= chance || power < 60) return null;
  const fit = MADE.filter((c) => build(c).price <= power);
  if (fit.length && r() < 0.45) return fit[Math.floor(r() * fit.length)];
  // Something left over for a second, more often than not.
  const c = rollChampion(Math.min(power, r() < 0.75 && power > 200 ? power * 0.6 : power), r, level >= 3 ? 4 : 2);
  return build(c).price <= power ? c : null;
}
