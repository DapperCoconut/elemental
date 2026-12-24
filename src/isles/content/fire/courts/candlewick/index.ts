import type { CourtBundle } from '../../../../IslesTypes';
import { CANDLEWICK_AREA } from './area';
import { TALLOW_BOSS } from './boss';
import { CANDLEWICK_ENCOUNTERS } from './encounters';
import { candlewickFloor } from './floor';
import { FALLEN } from './fallen';
import { BOTH_ENDS } from './gimmicks/bothEnds';
import { DRIP } from './gimmicks/drip';
import { EFFIGIES } from './gimmicks/effigies';
import { HIVE_MIND } from './gimmicks/hive';
import { VIGIL } from './gimmicks/vigil';
import { CANDLEWICK_QUESTS } from './quests';

/**
 * The Candlewick Court — wax, tier 3, Prince Tallow. A city of melting candles under the
 * Inch-Tax: see docs/ten-isles.md for the concept, and each file here for its part.
 */
export const CANDLEWICK_COURT: CourtBundle = {
  court: {
    id: 'candlewick',
    isle: 'fire',
    element: 'wax',
    name: 'The Candlewick Court',
    prince: { id: 'tallow', name: 'Prince Tallow', title: 'The Tall Candle' },
    tier: 3,
    area: 'candlewick',
    floor: candlewickFloor,
    encounters: CANDLEWICK_ENCOUNTERS,
    quests: CANDLEWICK_QUESTS,
    color: 0xffb347,
  },
  area: CANDLEWICK_AREA,
  gimmicks: [DRIP, VIGIL, HIVE_MIND, BOTH_ENDS, EFFIGIES],
  boss: TALLOW_BOSS,
  fallen: FALLEN,
};
