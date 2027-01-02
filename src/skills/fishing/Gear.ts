import { biteSpeed, fishLuck } from '../../potions/PotionSave';
import { elite, yieldOn } from '../Lists';
import { bonus, socketCount, tool } from '../Skills';

/** What the reel, its stones and everything else add to a cast. The rod in hand is counted on top of all this, by `Fishing.ts`. */

const BAND = [0, 0.08, 0.16, 0.24, 0.32, 0.4, 0.5], SOON = [1, 1, 1.1, 1.2, 1.2, 1.2, 1.2], FILL = [1, 1, 1, 1, 1.15, 1.3, 1.3];
export const bandMult = (): number => 1 + BAND[tool('reel')];
export const biteRate = (campaign: boolean): number => biteSpeed(campaign) * SOON[tool('reel')] * (1 + 0.08 * socketCount('fast', 'reel')) * (elite('water') ? 1.25 : 1);
export const fillMult = (): number => FILL[tool('reel')] * (1 + 0.08 * socketCount('fast', 'line'));
export const gearLuck = (): number => 1 + 0.06 * (socketCount('luck', 'reel') + socketCount('luck', 'line'));
/** Better grades, before chains and clean catches. */
export const gradeLuck = (campaign: boolean): number => gearLuck() * (elite('fate') ? 1.25 : 1) * (1 + (fishLuck(campaign) - 1) * 0.25);
export const thiefLuck = (): number => (elite('slime') ? 1.25 : 1);
export const haulMult = (isle?: string): number => bonus('fishing') * yieldOn(isle) * (1 + 0.05 * (socketCount('yield', 'reel') + socketCount('yield', 'line')));
/** The Legend Reel. */
export const doubled = (): boolean => tool('reel') >= 6 && Math.random() < 1 / 6;
/** Helpers fill for this long, and then wait. */
export const helperHours = (): number => (elite('electricity') ? 12 : 8);
/** A whole number that comes out right over many. */
export const whole = (n: number): number => Math.floor(n) + (Math.random() < n % 1 ? 1 : 0);
