import type { CourtBundle, CourtDef } from '../../../../IslesTypes';
import { BOILERWORKS_AREA } from './area';
import { GAUGE_BOSS } from './boss';
import { BOILERWORKS_ENCOUNTERS } from './encounters';
import { BOILERWORKS_FLOOR } from './floor';
import { FALLEN } from './fallen';
import { CONVEYOR_FLOOR } from './gimmicks/conveyorFloor';
import { OVERPRESSURE } from './gimmicks/overpressure';
import { PISTON_PRESS } from './gimmicks/pistonPress';
import { STEAM_BATH } from './gimmicks/steamBath';
import { VALVE_RACE } from './gimmicks/valveRace';
import { BOILERWORKS_QUESTS } from './quests';

/**
 * The Boilerworks Court (pressure, tier 2) — Prince Gauge's steam factory yard on Brandmark.
 * See docs/ten-isles.md. Everything the court contributes is gathered here.
 */

const COURT: CourtDef = {
  id: 'boilerworks',
  isle: 'fire',
  element: 'pressure',
  name: 'The Boilerworks Court',
  prince: { id: 'gauge', name: 'Prince Gauge', title: 'Prince of Pistons' },
  tier: 2,
  area: 'boilerworks',
  floor: BOILERWORKS_FLOOR,
  encounters: BOILERWORKS_ENCOUNTERS,
  quests: BOILERWORKS_QUESTS,
  color: 0xb5683a,
};

export const BOILERWORKS_COURT: CourtBundle = {
  court: COURT,
  area: BOILERWORKS_AREA,
  gimmicks: [VALVE_RACE, CONVEYOR_FLOOR, STEAM_BATH, PISTON_PRESS, OVERPRESSURE],
  boss: GAUGE_BOSS,
  fallen: FALLEN,
};
