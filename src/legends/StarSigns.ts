import { CHARMS } from '../data/charms/CharmDefs';
import type { CharmDef } from '../data/charms/CharmTypes';

/**
 * The twelve signs as figures of stars. Three things draw from this one table: the night sky a finished legend is
 * written into, the last map's backdrop, and the final boss, whose body *is* whichever sign it is fighting with.
 * Points sit in a ±50 box; `lines` joins them; `head` is where the figure looks out from.
 */
export interface StarSign {
  id: string;
  name: string;
  color: number;
  season: 0 | 1 | 2 | 3;
  stars: [number, number][];
  lines: [number, number][];
  head: number;
}

const s = (id: string, name: string, color: number, season: 0 | 1 | 2 | 3, head: number, stars: [number, number][], path: string): StarSign => ({
  id, name, color, season, head, stars,
  lines: path.split(' ').flatMap((run) => { const p = run.split('-').map(Number); return p.slice(1).map((b, i) => [p[i], b] as [number, number]); }),
});

export const STAR_SIGNS: StarSign[] = [
  s('aries', 'Aries', 0xff7a52, 0, 0, [[0, 6], [-14, -14], [-34, -22], [-46, -4], [-36, 12], [14, -14], [34, -22], [46, -4], [36, 12], [0, 34]], '0-1-2-3-4 0-5-6-7-8 0-9'),
  s('taurus', 'Taurus', 0xc7955a, 0, 0, [[0, 8], [-16, -8], [-30, -26], [-44, -44], [16, -8], [30, -26], [44, -44], [-14, 28], [14, 28], [0, 44]], '0-1-2-3 0-4-5-6 0-7-9-8-0'),
  s('gemini', 'Gemini', 0xffe066, 0, 0, [[-20, -40], [-20, -16], [-24, 12], [-34, 42], [-10, 40], [20, -40], [20, -16], [24, 12], [34, 42], [10, 40]], '0-1-2-3 2-4 5-6-7-8 7-9 1-6'),
  s('cancer', 'Cancer', 0xff8fa3, 1, 0, [[0, 4], [-20, -8], [-38, -24], [-30, -44], [-50, -38], [20, -8], [38, -24], [30, -44], [50, -38], [-22, 28], [22, 28]], '0-1-2-3 2-4 0-5-6-7 6-8 0-9 0-10'),
  s('leo', 'Leo', 0xffb02e, 1, 0, [[-26, -14], [-14, -34], [6, -36], [12, -18], [-6, -4], [30, 2], [46, 18], [40, 38], [6, 24], [-18, 30]], '0-1-2-3-4-0 3-5-6-7 5-8-9-4'),
  s('virgo', 'Virgo', 0x9be8a0, 1, 0, [[0, -44], [0, -20], [-22, -10], [-44, -22], [22, -10], [44, -26], [-8, 8], [-22, 40], [10, 10], [26, 42]], '0-1-2-3 1-4-5 1-6-7 1-8-9 6-8'),
  s('libra', 'Libra', 0xf5d9a0, 2, 0, [[0, -40], [0, -14], [-32, -22], [32, -22], [-46, 14], [-18, 14], [18, 14], [46, 14], [0, 30], [-18, 42], [18, 42]], '0-1-8 1-2 1-3 2-4-5-2 3-6-7-3 8-9 8-10'),
  s('scorpio', 'Scorpio', 0xd65cff, 2, 0, [[-38, -30], [-48, -46], [-22, -44], [-26, -12], [-12, 6], [2, 22], [22, 30], [40, 18], [44, -4], [32, -20], [24, -10]], '1-0-2 0-3-4-5-6-7-8-9-10'),
  s('sagittarius', 'Sagittarius', 0xff9a3c, 2, 0, [[2, -4], [44, -44], [24, -42], [42, -22], [-20, 18], [-44, 42], [-30, -26], [-34, 2], [8, 28], [30, 20]], '5-4-0-1-2 1-3 6-7-4 6-0-9-8-4'),
  s('capricorn', 'Capricorn', 0x9fb4c8, 3, 0, [[-32, -22], [-46, -44], [-22, -44], [-10, -8], [14, -4], [34, 10], [40, 32], [20, 42], [14, 24], [-18, 26]], '1-0-2 0-3-4-5-6-7-8 3-9-8'),
  s('aquarius', 'Aquarius', 0x5cc8ff, 3, 0, [[-12, -42], [-14, -18], [12, -22], [32, -34], [38, -10], [22, 6], [36, 20], [16, 32], [30, 46], [-22, 14], [-34, 42]], '0-1-2-3-4-5-6-7-8 1-9-10'),
  s('pisces', 'Pisces', 0x7fe0d0, 3, 3, [[0, 34], [-16, 14], [-28, -6], [-38, -28], [-24, -42], [-14, -22], [18, 16], [32, -2], [46, -18], [40, -38], [26, -20]], '0-1-2-3-4-5-2 0-6-7-8-9-10-7'),
];

const BY_ID = new Map(STAR_SIGNS.map((x) => [x.id, x]));
export const getSign = (id: string): StarSign | undefined => BY_ID.get(id);
export const starCharm = (sign: string): CharmDef | undefined => CHARMS.find((c) => c.source.kind === 'star' && c.source.sign === sign);
