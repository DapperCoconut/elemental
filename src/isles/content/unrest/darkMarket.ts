import type { NpcLook } from '../../IslesTypes';
import { hashStr, mulberry } from '../../art/IsleArt';

/** The dark market: the counter that opens in a court fallen to anarchy. What it sells is `DARK_STOCK` in `content/stores.ts`. */
export const darkShopIdOf = (courtId: string): string => `dark-${courtId}`;

// ── The dealer ─────────────────────────────────────────────────────────

const DEALER_FIRST = ['Mother', 'Old', 'Lean', 'Quiet', 'Dry', 'Cousin', 'Sister', 'Uncle', 'Little', 'Grey'];
const DEALER_LAST = ['Tallowhand', 'Ninepence', 'Marrow', 'Shutter', 'Lockjaw', 'Halfweight', 'Candle-End', 'Magpie', 'Sly', 'Underhill',
  'Threadbare', 'Pawn', 'Gutter', 'Knuckle', 'Lampblack', 'Scrip'];
const DEALER_HATS: NpcLook['hat'][] = ['cowl', 'hood', 'plague', 'veil', 'tophat'];
const DEALER_TRAITS: NonNullable<NpcLook['traits']>[] = [['lantern', 'satchel'], ['pack', 'eyepatch'], ['satchel', 'mask'], ['lantern', 'cane'], ['pack', 'scarf']];

/** Who keeps a court's dark market — the same face every time that court falls. */
export function darkDealer(courtId: string, accent: number): { name: string; look: NpcLook } {
  const r = mulberry(hashStr(`dealer:${courtId}`));
  const pick = <T,>(a: T[]): T => a[Math.floor(r() * a.length)];
  return {
    name: `${pick(DEALER_FIRST)} ${pick(DEALER_LAST)}`,
    look: { body: 0x3a3440, accent, hand: 0x1c1820, hat: pick(DEALER_HATS), traits: pick(DEALER_TRAITS), size: 0.95 + r() * 0.25, eye: 0xffd27a },
  };
}
