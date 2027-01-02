import type { ArenaScene } from '../scenes/ArenaScene';

/**
 * Everything harmful a side has laid on the floor, read across every kit (Pain's Combo King: an
 * enemy stuck in the ground is hurt by their own traps, fires and puddles).
 *
 * One row per hazard: where the kit keeps it, how big it is, and what it does to a body standing
 * in it. The kits are only read, never changed; a trap that goes off is spent through its kit's
 * own `purgeSummons`. A new element that leaves something harmful on the floor adds a row here.
 * `.verify-pain.mjs` fails if a row names a kit or a field that no longer exists.
 */
export interface FloorHazard {
  /** The kit's own object: a stable key for per-hazard tick timers. */
  key: object;
  x: number;
  y: number;
  r: number;
  dmg: number;
  /** Time between ticks; 0 = goes off once. */
  everyMs: number;
  /** Take a one-shot trap off the board. */
  spend: (exceptOwner: 'player' | 'npc') => void;
}

type Side = 'player' | 'npc';
type Obj = Record<string, unknown>;
interface Row {
  /** Registered kit id, or an ArenaScene field (`arena` = the scene itself). */
  kit: string;
  field: string;
  /** Radius: a number, or the object's own field. */
  r: number | string;
  dmg: number | ((o: Obj) => number);
  every: number;
  /** Only while this holds (a puddle that is alight, a mine that is armed). */
  when?: (o: Obj, now: number) => boolean;
}

const SHADOW_TRAP_DMG: Record<string, number> = { snap: 22, plume: 16, venom: 12, shot: 4, shrapnel: 6, tripwire: 4 };

export const HAZARD_ROWS: Row[] = [
  // Legacy kits and the arena's own puddles.
  { kit: 'arena', field: 'puddles', r: 'radius', dmg: 2, every: 250 },
  { kit: 'arena', field: 'geysers', r: 'radius', dmg: 6, every: 500 },
  { kit: 'fireKit', field: 'flamePools', r: 'radius', dmg: (o) => Number(o.damage) || 3, every: 400 },
  { kit: 'fireKit', field: 'boozePuddles', r: 'radius', dmg: 4, every: 500, when: (o) => !!o.ignited },
  { kit: 'justiceKit', field: 'blazes', r: 'r', dmg: 3, every: 500 },
  { kit: 'lifeKit', field: 'puddles', r: 'radius', dmg: 2, every: 250 },
  { kit: 'oilKit', field: 'playerOilPuddles', r: 'radius', dmg: 2, every: 300, when: (o) => !!o.ignited },
  { kit: 'oilKit', field: 'npcOilPuddles', r: 'radius', dmg: 2, every: 300, when: (o) => !!o.ignited },
  { kit: 'magmaKit', field: 'pools', r: 'r', dmg: 6, every: 250 },
  { kit: 'growthKit', field: 'puddles', r: 46, dmg: 3, every: 500 },
  { kit: 'growthKit', field: 'vomitClouds', r: 24, dmg: 3, every: 500 },
  { kit: 'soulKit', field: 'decayClouds', r: 'radius', dmg: 6, every: 1000 },
  { kit: 'soulKit', field: 'soulFires', r: 'radius', dmg: (o) => Number(o.damage) || 3, every: 500 },
  { kit: 'slimeKit', field: 'footprints', r: 'radius', dmg: (o) => Number(o.damage) || 2, every: 500 },
  { kit: 'huntKit', field: 'sears', r: 26, dmg: 4, every: 500 },
  { kit: 'paperKit', field: 'trails', r: 28, dmg: 4, every: 500 },
  { kit: 'magnetKit', field: 'spikes', r: 40, dmg: 8, every: 900, when: (o) => o.state === 'planted' },
  { kit: 'tempestKit', field: 'clouds', r: 150, dmg: 8, every: 1000 },
  { kit: 'radiationKit', field: 'puddles', r: 'r', dmg: 3, every: 400 },
  { kit: 'mythKit', field: 'clouds', r: 110, dmg: 3, every: 500 },
  { kit: 'airKit', field: 'fields', r: 80, dmg: 5, every: 350 },
  // Registered kits.
  { kit: 'shadow', field: 'traps', r: 26, dmg: (o) => SHADOW_TRAP_DMG[String(o.kind)] ?? 10, every: 0 },
  { kit: 'shadow', field: 'caltrops', r: 9, dmg: 4, every: 1000 },
  { kit: 'corrosion', field: 'mines', r: 12, dmg: 24, every: 0 },
  { kit: 'spore', field: 'mines', r: 16, dmg: 16, every: 0, when: (o, now) => now >= Number(o.armAt) },
  { kit: 'nature', field: 'pools', r: 'r', dmg: (o) => Number(o.dmg) || 5, every: 500 },
  { kit: 'alcohol', field: 'puddles', r: 'r', dmg: 4, every: 500, when: (o) => Number(o.burnAt) > 0 },
  { kit: 'adrenaline', field: 'fires', r: 15, dmg: 3, every: 400 },
  { kit: 'authority', field: 'gases', r: 'r', dmg: 2, every: 500, when: (o, now) => now >= Number(o.landAt) },
  { kit: 'void', field: 'trails', r: 'r', dmg: 3, every: 500 },
  { kit: 'laser', field: 'fields', r: 'r', dmg: 2, every: 500 },
  { kit: 'laser', field: 'traps', r: 'r', dmg: 6, every: 0 },
  { kit: 'copper', field: 'fields', r: 'r', dmg: 3, every: 500 },
  { kit: 'gunpowder', field: 'fires', r: 'r', dmg: 2, every: 500 },
  { kit: 'friction', field: 'hotGround', r: 'r', dmg: (o) => (o.magma ? 8 : 4), every: 500 },
  { kit: 'flint', field: 'flames', r: 'r', dmg: 3, every: 500 },
  { kit: 'lead', field: 'puddles', r: 'r', dmg: 4, every: 500 },
  { kit: 'dune', field: 'tombs', r: 'r', dmg: 9, every: 400 },
  { kit: 'leather', field: 'scraps', r: 'r', dmg: 5, every: 400 },
  { kit: 'creation', field: 'fields', r: 'r', dmg: (o) => Number(o.dmg) || 3, every: 400 },
];

/** The object a row's `kit` names, or undefined. Exported for the verify script. */
export function hazardHost(arena: ArenaScene, kit: string): Obj | undefined {
  if (kit === 'arena') return arena as unknown as Obj;
  return (kit.endsWith('Kit') ? (arena as unknown as Obj)[kit] : arena.kits.get(kit)) as Obj | undefined;
}

/** Every harmful thing `owner` has on the floor right now. */
export function floorHazards(arena: ArenaScene, owner: Side): FloorHazard[] {
  const now = arena.time.now;
  const out: FloorHazard[] = [];
  for (const row of HAZARD_ROWS) {
    const host = hazardHost(arena, row.kit);
    const list = host?.[row.field];
    if (!host || !Array.isArray(list)) continue;
    for (const o of list as Obj[]) {
      if (o.owner !== owner || (row.when && !row.when(o, now))) continue;
      const x = Number(o.x), y = Number(o.y);
      const r = typeof row.r === 'number' ? row.r : Number(o[row.r]);
      if (!Number.isFinite(x) || !Number.isFinite(y) || !(r > 0)) continue;
      const purge = host.purgeSummons as ((x: number, y: number, r: number, except: Side) => number) | undefined;
      out.push({
        key: o, x, y, r,
        dmg: typeof row.dmg === 'number' ? row.dmg : row.dmg(o),
        everyMs: row.every,
        spend: (except) => { purge?.call(host, x, y, 3, except); },
      });
    }
  }
  return out;
}
