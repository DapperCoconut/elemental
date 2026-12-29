import { hasFlag } from '../../isles/IslesSave';
import { STOREYS } from './GlassCourses';

/** What a campaign remembers of Glass's tower, and where the next visit starts. */
export const FLAG = { climbed: 'glass-climbed', beaten: 'glass-beaten', lantern: (storey: number): string => `glass-lantern-${storey}` };

/** The highest storey whose lantern has been lit. */
export function bestLantern(): number { for (let i = STOREYS.length - 1; i > 0; i--) if (hasFlag(FLAG.lantern(i))) return i; return 0; }

let start = 0;
/** Said at the door of the tower, used once: a storey, or `STOREYS.length` for the hall. */
export function startAt(storey: number): void { start = storey; }
export function takeStart(): number { const n = start; start = 0; return n; }
