import type { PotionId } from './Goods';

/**
 * Mount Kiri from the foot (the last line) to the gate (the first). 22 wide, 16 pixels a tile.
 *   . grass   , long grass   f flowers   = path   _ stone floor   b planks   s steps
 *   T tree   C cherry tree   o rock   # cliff   ~ water   (space) open air
 *   ^ spikes   x loose stone   w wind   j geyser   / sword row   v where boulders come from
 *   c chest   i sign   H shrine   1-9 foes   G the gate   @ the start
 */
export const MAP: readonly string[] = [
  // ── The gate ──
  'CCCCCCCCCCCCCCCCCCCCCC',
  'CCCCCCCCC,GG,CCCCCCCCC',
  'CCCCCCf,,.==.,,fCCCCCC',
  'CCCCf,,...==...,,fCCCC',
  'CCC,,.i...==.....,,CCC',
  'CCCf,....H==.....,fCCC',
  'CCCC,,....==....,,CCCC',
  'CCCCCCC,..==..,CCCCCCC',
  'CCCCCCCCo.==.oCCCCCCCC',
  'CCCCCCCC..==..CCCCCCCC',
  'CCCCCCC...9=...CCCCCCC',
  'CCCCCCC,..==..,CCCCCCC',
  'CCCCCCCC..==..CCCCCCCC',
  // ── Cherry grove: the sword rows ──
  'CCCCCCC,..==..,CCCCCCC',
  'CCCC,,,...==...,,,CCCC',
  'CCC,c,..//////..,,,CCC',
  'CCC,,...==....,,C,,CCC',
  'CCCCC,..==..CCCCCCCCCC',
  'CCCCCC.//////.CCCCCCCC',
  'CCCCCC....==..CCCCCCCC',
  'CCCCCCC...==...,,CCCCC',
  'CCCCCCCCC.//////.,CCCC',
  'CCCCCCCCC..==....c,CCC',
  'CCCCCCCC,..==...,,CCCC',
  'CCCCCC,,..==..CCCCCCCC',
  'CCCC,,....==.,CCCCCCCC',
  'CCC,,f.8..==..,CCCCCCC',
  'CCCC,.....==..,,CCCCCC',
  'CCCCCC,,..==...,,CCCCC',
  'CCCCCCCC,.==.,CCCCCCCC',
  'CCCCCCCCo.==.oCCCCCCCC',
  '########ssssss########',
  '########ssssss########',
  // ── White falls: geysers on wet stone, planks across ──
  '~~~~~~~~~~bb~~~~~~~~~~',
  '~~~~~~~~~~bb~~~~~~~~~~',
  'CC,,______bb______,CCC',
  'C,,___j____7__j____,,C',
  'C,c__________j______,C',
  'CC,,____j_______j__,CC',
  'CCC~~~~~~~__~~~~~~~~CC',
  '~~~~~~~~~~bb~~~~~~~~~~',
  '~~~~~~~~~~bb~~~~~~~~~~',
  'TT,___j_______j____,TT',
  'T,,_____j__j_____i_,,T',
  'T,______________j__c,T',
  'TT,,__j____j_______,TT',
  'TTT,,______________TTT',
  'TTTTT,...H....,TTTTTTT',
  'TTTTTT,..==..,TTTTTTTT',
  '########ssssss########',
  '########ssssss########',
  // ── Cloud cliffs: wind, and stone that will not hold ──
  '      ___.==.___      ',
  '      _...6=..._      ',
  '      __..==..__      ',
  '        __xx__        ',
  '         _xx_         ',
  '          xx          ',
  '          xx   c_     ',
  '     ___xxxxxxx__     ',
  '     _ix   x          ',
  '     ___   x          ',
  '      xx   xx         ',
  '      xx    x         ',
  '      _wwwwwwww_      ',
  '      _wwwwwwww_      ',
  '      __________      ',
  '          bb          ',
  '          bb          ',
  '   wwwwwwwwwwwwwwww   ',
  '   wwwwwwwwwwwwwwww   ',
  '   ________________   ',
  '   c__    __    __i   ',
  '   ___    bb    ___   ',
  '          bb          ',
  '      ___.==.___      ',
  '      _...5=..._      ',
  '      __..==..__      ',
  '########ssssss########',
  '########ssssss########',
  // ── Pine steps: boulders down the lanes, spikes ──
  'TTTTTTT,.==..,TTTTTTTT',
  'TTTTT,,..==H..,,TTTTTT',
  'TTTT,,...==....,,TTTTT',
  'TTTTTT,..==..,TTTTTTTT',
  'TTTTTT,.4==..,TTTTTTTT',
  'TTTTTT,..==..,TTTTTTTT',
  'TTTT,...^^^^...,TTTTTT',
  'TTT,c...====....,TTTTT',
  'TTT,,..^^..^^..,,TTTTT',
  'TTTTT,..====..,TTTTTTT',
  'TTTTTTT.^^^^.TTTTTTTTT',
  'TTTTTT,.====.,TTTTTTTT',
  '####ssssssssssssss####',
  '####vsssvsssvsssvs####',
  '####..............####',
  '####...o...oo..o..####',
  '####..............####',
  '####o...oo...o...o####',
  '####..............####',
  '####..o....oo..o..####',
  '####..............####',
  '####.o..oo...o...o####',
  '####..............####',
  '####ssssssssssssss####',
  'TTTT,,..i.==..,,TTTTTT',
  'TTTTT,....==..c,TTTTTT',
  'TTTTTT,...==..,TTTTTTT',
  'TTTTTTT,..==.,TTTTTTTT',
  'TTTTT,....3=..,TTTTTTT',
  'TTTTTT,...==..,TTTTTTT',
  'TTTTTTTT..==..TTTTTTTT',
  '########ssssss########',
  '########ssssss########',
  // ── Kiri meadow ──
  'TTTTT,,...==...,,TTTTT',
  'TTT,f,....==....,f,TTT',
  'TT,,......==......,,TT',
  'T,c,,..^^^==^^^..,,,TT',
  'TT,,......==......f,TT',
  'TTT,f.....==.....,,TTT',
  'TTTTT,,..2==..,,TTTTTT',
  'TTTT,,....==....,,TTTT',
  'TTT~~~~...==...~~~~TTT',
  'TT~~~~~~..bb..~~~~~~TT',
  'TT~~~~~~~~bb~~~~~~~~TT',
  'TT~~~~~~..bb..~~~~~~TT',
  'TTT~~~,...==...,~~~TTT',
  'TTT,f,....==....,f,,TT',
  'TT,,..^^..==..^^..c,TT',
  'TT,f......==......,,TT',
  'TTT,,.....1=.....,,TTT',
  'TTTT,f....==....f,TTTT',
  'TT,,,.....==.....,,,TT',
  'T,f,,,..i.==....,,f,,T',
  'TT,,f.....==.....f,,TT',
  'TTTT,,,..H==...,,,TTTT',
  'TTTTTT,,..@=..,,TTTTTT',
  'TTTTTTTTT,==,TTTTTTTTT',
  'TTTTTTTTTT==TTTTTTTTTT',
];
export const COLS = 22, ROWS = MAP.length, TILE = 16;
export const tileAt = (c: number, r: number): string => MAP[r]?.[c] ?? 'T';
/** What nobody walks through. Open air and water are fallen into instead. */
export const SOLID = new Set(['T', 'C', 'o', '#', 'c', 'i', 'H']);
export const AIR = ' ', isWater = (t: string): boolean => t === '~';

export interface Spot { id: string; c: number; r: number }
const find = (ch: string): Spot[] => MAP.flatMap((row, r) => [...row].flatMap((t, c) => (t === ch ? [{ id: '', c, r }] : [])));
/** From the foot up, whatever the order in the picture. */
const up = (l: Spot[]): Spot[] => l.sort((a, b) => b.r - a.r || a.c - b.c);
export const START = find('@')[0];
export const SHRINES: readonly Spot[] = up(find('H')).map((s, i) => ({ ...s, id: `h${i}` }));
export const FOES: readonly Spot[] = Array.from({ length: 9 }, (_, i) => ({ ...find(String(i + 1))[0], id: `e${i + 1}` }));
const IN: readonly PotionId[][] = [['tea'], ['bark'], ['tea', 'whet'], ['salve'], ['plum'], ['dew'], ['bell', 'tea'], ['salve'], ['dew', 'whet'], ['bark', 'plum'], ['salve', 'bell']];
export const CHESTS: readonly (Spot & { holds: readonly PotionId[] })[] = up(find('c')).map((s, i) => ({ ...s, id: `c${i}`, holds: IN[i] ?? ['tea'] }));
const SAYS = ['Nine wait on the path. Rest at the red gates; chests hold the only potions allowed.', 'Boulders roll down the four lanes. Stand behind a rock.', 'Wind pushes with its stripes. Walk between the gusts.', 'Loose stone drops soon after you step on it.', 'Wet stone bubbles before the water comes.', 'He is through the gate. Nobody has seen his sword drawn and come back down.'];
export const SIGNS: readonly (Spot & { says: string })[] = up(find('i')).map((s, i) => ({ ...s, id: `i${i}`, says: SAYS[i] ?? '' }));
export const GATE = find('G')[0];
/** 0 at the foot, 1 at the gate. */
export const height = (r: number): number => 1 - Math.min(1, Math.max(0, r / (ROWS - 1)));
export const PLACES: readonly { from: number; name: string }[] = [{ from: 0, name: 'KIRI MEADOW' }, { from: 27, name: 'PINE STEPS' }, { from: 60, name: 'CLOUD CLIFFS' }, { from: 88, name: 'WHITE FALLS' }, { from: 106, name: 'CHERRY GROVE' }];
