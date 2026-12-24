import type { IsleBundle } from '../../../IslesTypes';
import { EMBERPORT_AREA } from './emberport';
import { EMBERPORT_QUESTS } from './emberportQuests';
import { KILN_AREA } from './kiln';
import { KILN_FLOOR, KILN_GIMMICKS, KILN_WARDENS } from './wardens';
import { ASHGRAVE_BOSS } from './ashgrave';
import { TAMSIN } from './wanderer';

/**
 * Brandmark's isle-level content — everything that is not one of the six courts: the isle def,
 * Emberport (the harbour), the Kiln (the King's dungeon) with its three wardens, King Ashgrave,
 * Tamsin the wanderer, and the Brazier Turret the Magmaw drops at sea. The isle's fish, rods and
 * counters are in `content/stores.ts`.
 */
export const FIRE_CORE: Omit<IsleBundle, 'courts' | 'genes'> = {
  isle: {
    id: 'fire',
    name: 'Brandmark',
    element: 'fire',
    monarch: { id: 'ashgrave', name: 'King Ashgrave', title: 'the Brand-King' },
    courts: ['hearth', 'powder', 'boilerworks', 'candlewick', 'corona', 'caldera'],
    port: 'emberport',
    color: 0xff6a1a,
    chart: { x: 0.2, y: 0.62 },
  },
  wanderer: TAMSIN,
  areas: [EMBERPORT_AREA, KILN_AREA],
  quests: EMBERPORT_QUESTS,
  encounters: KILN_WARDENS,
  gimmicks: KILN_GIMMICKS,
  bosses: [ASHGRAVE_BOSS],
  ubers: [{
    id: 'uber-brazier', isle: 'fire', name: 'Brazier Turret',
    text: 'An auto-firing brazier on the bow that lobs fireballs at rocks and beasts.', beast: 'magmaw',
  }],
  floors: { kiln: KILN_FLOOR },
};
