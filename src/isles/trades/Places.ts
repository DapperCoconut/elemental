import type { Poi, Pt } from '../IslesTypes';

/**
 * Where each court keeps its trade. Ids say what a place is: `board:<court>`, `bed:<court>:<n>`, `bellows:<court>`,
 * `hive:<court>:<n>`, `dig:<court>`. `fillIsles` adds them to the areas, so the validator checks them like anything else.
 */
const at = (id: string, x: number, y: number): Extract<Poi, { kind: 'trade' }> => ({ kind: 'trade', id, at: { x, y } });
const beds = (court: string, spots: Pt[]): Poi[] => spots.map((p, i) => at(`bed:${court}:${i}`, p.x, p.y));

export const TRADE_PLACES: Record<string, Poi[]> = {
  hearth: [
    at('board:hearth', 1000, 1185), at('bellows:hearth', 1185, 1300),
    ...beds('hearth', [{ x: 622, y: 1180 }, { x: 778, y: 1180 }, { x: 622, y: 1265 }, { x: 778, y: 1265 }]),
  ],
  candlewick: [
    at('board:candlewick', 1540, 400), at('hive:candlewick:0', 1700, 700), at('hive:candlewick:1', 1800, 700),
    ...beds('candlewick', [{ x: 1690, y: 990 }, { x: 1780, y: 990 }, { x: 1690, y: 1070 }, { x: 1780, y: 1070 }]),
  ],
  boilerworks: [at('board:boilerworks', 1060, 700), at('dig:boilerworks', 1120, 820)],
  powder: [at('board:powder', 1900, 940), at('dig:powder', 2020, 1060)],
  caldera: [at('board:caldera', 1590, 900)],
  corona: [at('board:corona', 940, 1240)],
};
