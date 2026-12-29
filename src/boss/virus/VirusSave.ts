import { hasFlag, setFlag } from '../../isles/IslesSave';

/** How far along the old computer is, kept with the campaign: one flag for each thing that has been done to it. */
export const FLAG = {
  /** The cracked disc has been picked up. */ disc: 'virus-disc',
  /** Mended with an elemental shard; it stays mended. */ mended: 'virus-mended',
  /** The night was survived, and the viral disc came out. */ viral: 'virus-viral-disc',
  beaten: 'virus-beaten', golden: 'virus-golden-disc', /** The golden disc's night was survived. */ dawn: 'virus-golden-night',
} as const;
export const has = (k: keyof typeof FLAG): boolean => hasFlag(FLAG[k]);
export const mark = (k: keyof typeof FLAG): void => setFlag(FLAG[k]);
