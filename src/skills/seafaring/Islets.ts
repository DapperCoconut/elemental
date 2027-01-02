import { can } from '../Ladders';
import { CLOTH, METAL, TIMBER } from '../Materials';
import { keep, SK, tool } from '../Skills';
import { gap, type Pt } from './Parts';
import { maySail, seaAt } from './Waters';

/**
 * The islands: small ones, between and beyond the ten isles, each with something on it that is found once and something that comes back.
 * `IsletPart` draws and guards them at sea; `IslandScene` is going ashore.
 */

export type Ground = 'sand' | 'moss' | 'rock' | 'weed' | 'cloud' | 'ice' | 'salt' | 'bone' | 'glass' | 'ash';
export type Spot =
  /** Found once. */
  | { kind: 'chest'; at: Pt; gives: string[]; says?: string; /** Shut until the puzzle here is done. */ lock?: true }
  /** Comes back after so many hours. */
  | { kind: 'pick'; at: Pt; look: 'tree' | 'scrap' | 'reeds' | 'crystal' | 'star' | 'shells'; name: string; gives: string[]; hours: number }
  /** Seed gone wild. `tier`: whose seeds. */
  | { kind: 'bed'; at: Pt; tier: number }
  | { kind: 'pool'; at: Pt; /** One of the sea's waters (`skills/fishing/Waters.ts`). */ water: string; isle: string }
  /** Stones that ring in an order to be learned; statues that turn their neighbours too. */
  | { kind: 'bells'; at: Pt } | { kind: 'statues'; at: Pt }
  | { kind: 'sign'; at: Pt; text: string };
export interface Islet extends Pt {
  id: string; name: string; ground: Ground; tier: number; r: number; text: string;
  spots: Spot[];
  /** Guns on the shore, that have to be silenced before anybody lands. */
  guns?: number;
}
const p = (x: number, y: number): Pt => ({ x, y });
const good = (id: string, n: number): string => `good:${id}:${n}`;
const pick = (x: number, y: number, look: Extract<Spot, { kind: 'pick' }>['look'], name: string, gives: string[], hours = 4): Spot => ({ kind: 'pick', at: p(x, y), look, name, gives, hours });
const chest = (x: number, y: number, gives: string[], lock = false): Spot => ({ kind: 'chest', at: p(x, y), gives, ...(lock ? { lock: true as const } : {}) });

export const ISLETS: readonly Islet[] = [
  // The open sea: any raft can reach these.
  { id: 'gull', name: 'Gull Rock', x: 2760, y: 5060, ground: 'sand', tier: 1, r: 96, text: 'Driftwood, and a great many gulls.', spots: [chest(610, 250, [good('driftwood', 14), good('scrapiron', 8), 'crate:item-common']), pick(330, 260, 'tree', 'Washed-up timber', [good('driftwood', 6)], 1), pick(420, 430, 'scrap', 'An old anchor chain', [good('scrapiron', 5)], 2)] },
  { id: 'lantern', name: 'Lamplighter\'s Cay', x: 1180, y: 5780, ground: 'rock', tier: 1, r: 92, text: 'The lamp went out. The keeper\'s stores did not.', spots: [{ kind: 'bells', at: p(480, 290) }, chest(480, 190, ['part:net:1', 'part:mast:1', good('sea1', 10)], true), pick(290, 420, 'shells', 'Salted rocks', [good('sea1', 6)], 2)] },
  { id: 'hermit', name: 'Hermit\'s Garden', x: 3240, y: 4020, ground: 'moss', tier: 1, r: 104, text: 'Somebody planted this, and left the gate open.', spots: [{ kind: 'bed', at: p(380, 270), tier: 1 }, { kind: 'bed', at: p(560, 290), tier: 1 }, chest(480, 450, [good('flax', 16), 'seed:flax:3', 'crate:item-common'])] },
  { id: 'oyster', name: 'Oyster Bar', x: 4620, y: 5180, ground: 'sand', tier: 2, r: 90, text: 'Warm, shallow, and full of something that shuts.', spots: [{ kind: 'pool', at: p(480, 300), water: 'isle-tidepool', isle: 'water' }, pick(300, 400, 'shells', 'Oysters', [good('pearl', 1), good('sea1', 3)], 8), chest(680, 380, [good('pearl', 4), good('sea2', 6)])] },
  { id: 'battery', name: 'Corsair Battery', x: 6420, y: 4460, ground: 'rock', tier: 2, r: 110, guns: 3, text: 'Three guns, and a great deal to keep.', spots: [chest(480, 240, ['part:cannon:2', good('scrapiron', 24), 'coins:180', 'crate:item-rare']), pick(320, 420, 'scrap', 'Spent shot', [good('scrapiron', 8)], 4), pick(650, 400, 'scrap', 'Powder stores', [good('saltpetre', 5)], 8)] },
  { id: 'twins', name: 'The Two Kings', x: 7780, y: 1960, ground: 'bone', tier: 3, r: 100, text: 'Five stone kings. They would rather all look the same way.', spots: [{ kind: 'statues', at: p(480, 300) }, chest(480, 180, [good('relic', 3), good('starmetal', 3), 'orbs:4', 'crate:treasure-rare'], true), pick(280, 410, 'tree', 'A dead grove', [good(TIMBER[2], 5)], 6)] },
  { id: 'hollow', name: 'Hollow Hill', x: 5200, y: 1120, ground: 'moss', tier: 2, r: 108, text: 'It has gone soft in the middle.', spots: [pick(340, 250, 'tree', 'Red heartwood', [good(TIMBER[2], 6)], 6), pick(620, 260, 'reeds', 'Silk briar', [good(CLOTH[2], 5)], 6), { kind: 'bed', at: p(480, 420), tier: 2 }, chest(480, 200, ['part:wood:20', good(TIMBER[2], 8)])] },
  { id: 'wreckers', name: 'Wreckers\' Shoal', x: 7420, y: 6420, ground: 'sand', tier: 4, r: 98, guns: 4, text: 'They light the lamp to bring ships in.', spots: [chest(480, 250, ['part:refined:10', 'part:engine:1', good('sea3', 6)]), pick(300, 400, 'scrap', 'What was left of somebody', [good('scrapiron', 12), good('driftwood', 6)], 4)] },
  { id: 'smoke', name: 'Smoking Rock', x: 1120, y: 3260, ground: 'ash', tier: 2, r: 94, text: 'It is not finished yet.', spots: [{ kind: 'pool', at: p(480, 290), water: 'isle-fire', isle: 'fire' }, pick(310, 410, 'crystal', 'Cinderglass', [good('cinderglass', 2), good('brasslode', 4)], 6), chest(660, 400, [good('boneiron', 10), good('saltpetre', 6), 'crate:item-rare'])] },
  { id: 'dry', name: 'The Dry Cay', x: 6620, y: 3060, ground: 'sand', tier: 3, r: 98, text: 'All sand, and something swims in it.', spots: [{ kind: 'pool', at: p(480, 290), water: 'isle-desert', isle: 'earth' }, { kind: 'bed', at: p(660, 400), tier: 3 }, chest(300, 400, [good('relic', 2), good(METAL[3], 8), 'orbs:2'])] },
  // The Kelp Maze.
  { id: 'tidepool', name: 'Tidepool Green', x: -900, y: 3500, ground: 'weed', tier: 2, r: 96, text: 'The tide left everything here and forgot it.', spots: [{ kind: 'pool', at: p(480, 300), water: 'sea-kelp', isle: 'life' }, { kind: 'bed', at: p(300, 400), tier: 2 }, chest(660, 260, [good('sea2', 14), good(CLOTH[2], 8)])] },
  { id: 'loom', name: 'The Loom', x: -2280, y: 4440, ground: 'weed', tier: 2, r: 92, text: 'The weed here has been woven. Nobody says by whom.', spots: [{ kind: 'bells', at: p(480, 300) }, chest(480, 190, [good(CLOTH[2], 16), good('sea2', 10), 'part:mast:2', 'crate:item-rare'], true), pick(300, 400, 'reeds', 'Woven weed', [good(CLOTH[2], 6)], 5), { kind: 'bed', at: p(660, 410), tier: 2 }] },
  { id: 'snag', name: 'Old Snag', x: -1320, y: 5640, ground: 'bone', tier: 2, r: 100, guns: 3, text: 'A whale died here, and someone moved into it.', spots: [chest(480, 260, [good('ambergris', 3), 'part:scrap:20']), pick(320, 400, 'crystal', 'Kelpglass', [good('sea2', 5)], 5), pick(640, 400, 'scrap', 'Bones of the big one', [good('boneiron', 4)], 8)] },
  // The Squalls.
  { id: 'rod', name: 'The Lightning Rod', x: 3320, y: 8580, ground: 'glass', tier: 3, r: 90, text: 'It is always struck. The ground has turned to glass.', spots: [pick(480, 250, 'crystal', 'Storm Glass', [good('sea3', 7)], 4), { kind: 'statues', at: p(480, 380) }, chest(670, 260, [good('sea3', 14), good(METAL[3], 8), 'part:engine:1', 'orbs:3'], true)] },
  { id: 'cloudfall', name: 'Cloudfall', x: 5180, y: 9160, ground: 'cloud', tier: 3, r: 100, text: 'A piece of the sky came down, and still has fish in it.', spots: [{ kind: 'pool', at: p(480, 300), water: 'sea-squall', isle: 'air' }, { kind: 'bed', at: p(310, 400), tier: 3 }, chest(660, 400, [good(CLOTH[3], 12), 'crate:item-rare', good('starmetal', 2)])] },
  // The Icefield.
  { id: 'starfield', name: 'Where the Stars Land', x: 2260, y: -1480, ground: 'ice', tier: 3, r: 104, text: 'They all seem to come down about here.', spots: [pick(330, 260, 'star', 'A fallen star', [good('starmetal', 2)], 6), pick(610, 250, 'star', 'Another', [good('starmetal', 2)], 6), pick(480, 430, 'star', 'A small one', [good('starmetal', 1), good('moonrock', 4)], 6), chest(480, 190, [good('starmetal', 8), 'orbs:5'])] },
  { id: 'hole', name: 'The Warm Hole', x: 4560, y: -1860, ground: 'ice', tier: 3, r: 92, text: 'One hole in all this ice, and it steams.', spots: [{ kind: 'pool', at: p(480, 310), water: 'sea-ice', isle: 'earth' }, chest(660, 240, [good('oil3', 14), good('spiritscale', 2), 'part:refined:12']), pick(300, 400, 'tree', 'Ironbark under snow', [good(TIMBER[3], 5)], 6)] },
  // The Dead Calm.
  { id: 'graveyard', name: 'The Ships\' Graveyard', x: 11420, y: 3520, ground: 'salt', tier: 4, r: 110, text: 'They all came here by themselves.', spots: [pick(310, 260, 'scrap', 'A keel', [good('scrapiron', 16)], 5), pick(640, 260, 'tree', 'Masts', [good(TIMBER[4], 5)], 6), { kind: 'bells', at: p(480, 380) }, chest(480, 200, [good('kingsgold', 1), good('sea4', 16), 'part:refined:20', 'crate:item-epic'], true)] },
  { id: 'mirror', name: 'Stillwater', x: 10620, y: 5260, ground: 'salt', tier: 4, r: 94, text: 'You can see yourself land.', spots: [{ kind: 'pool', at: p(480, 300), water: 'sea-calm', isle: 'fate' }, { kind: 'bed', at: p(320, 410), tier: 4 }, chest(660, 400, [good(CLOTH[4], 10), good('spiritscale', 4), 'crate:treasure-epic'])] },
  // The Dark.
  { id: 'eye', name: 'The Eye', x: 8120, y: 9040, ground: 'rock', tier: 5, r: 100, text: 'It is open.', spots: [{ kind: 'statues', at: p(480, 300) }, chest(480, 180, [good('kingsgold', 2), good('sea5', 16), 'crate:treasure-legend'], true), { kind: 'pool', at: p(700, 410), water: 'sea-dark', isle: 'sound' }] },
  { id: 'kings', name: 'The First King\'s Rest', x: 10240, y: 8240, ground: 'bone', tier: 5, r: 112, guns: 5, text: 'He was buried at sea, with everything.', spots: [chest(480, 220, [good('kingsgold', 3), good(METAL[5], 14), good(TIMBER[5], 10), 'crate:item-legend', 'nuclei:1']), { kind: 'bed', at: p(320, 400), tier: 5 }, pick(650, 400, 'crystal', 'Deepglass', [good('sea5', 6)], 6)] },
];
export const getIslet = (id: string): Islet | undefined => ISLETS.find((i) => i.id === id);
export const charted = (id: string): boolean => SK().isles.includes(id);
export const reachable = (i: Islet): boolean => maySail(i.x, i.y);
/** An island nobody has marked yet, nearest first: what Heartwood's foresters point at. */
export const unknownNear = (at: Pt): Islet | undefined => ISLETS.filter((i) => !charted(i.id) && !marked(i.id) && reachable(i)).sort((a, b) => gap(a, at) - gap(b, at))[0];

// Marked: shown on the chart before it has been landed on. Kept with the one-time things.
export const marked = (id: string): boolean => SK().paid.includes(`mark:${id}`);
export function markIslet(id: string): void { const s = SK(); if (!marked(id)) { s.paid.push(`mark:${id}`); keep(); } }
export const opened = (islet: string, n: number): boolean => SK().paid.includes(`chest:${islet}:${n}`);
export const gunsDown = (i: Islet): boolean => !i.guns || SK().paid.includes(`guns:${i.id}`);

// ── A treasure chart's cross ───────────────────────────────────────────

export const CAY = 'cross';
/** Somewhere a sailor of this tier can get to, clear of everything. Null if nowhere could be found. */
export function findCross(tier: number, clear: (x: number, y: number) => boolean): { x: number; y: number; tier: number } | null {
  for (let i = 0; i < 300; i++) {
    const x = -2700 + Math.random() * 15000, y = -2500 + Math.random() * 12500;
    if (!maySail(x, y) || !clear(x, y) || (i < 120 && (seaAt(x, y)?.tier ?? 0) < (tier > 2 ? tier - 1 : 0))) continue;
    return { x: Math.round(x), y: Math.round(y), tier: Math.max(tier, seaAt(x, y)?.tier ?? 1) };
  }
  return null;
}
export const canChart = (): boolean => can('chart') && tool('compass') >= 1;
