import type { CourtBundle, CourtDef } from '../../../../IslesTypes';
import { FABLE_AREA } from './area';
import { LEGEND_BOSS } from './boss';
import { FABLE_ENCOUNTERS } from './encounters';
import { FABLE_FLOOR } from './floor';
import { FALLEN } from './fallen';
import { BEANSTALK_GIMMICK } from './gimmicks/beanstalk';
import { DRAGONS_HOARD } from './gimmicks/dragonHoard';
import { GOLDEN_GOOSE } from './gimmicks/goldenGoose';
import { HUFF_AND_PUFF } from './gimmicks/huffPuff';
import { MIRROR_MIRROR } from './gimmicks/mirror';
import { FABLE_QUESTS } from './quests';

/**
 * The Fable Court (myth, tier 2) — Prince Legend's storybook town on Highspire's south-western
 * shoulder, where a story told aloud is the longest breath there is, so every tale is licensed,
 * the town is cast to play the Prince's own, and the rest are burned on the square. See
 * docs/ten-isles.md. Everything the court contributes is gathered here.
 */

const COURT: CourtDef = {
  id: 'fable',
  isle: 'air',
  element: 'myth',
  name: 'The Fable Court',
  prince: { id: 'legend', name: 'Prince Legend', title: 'Hero of Every Tale' },
  tier: 2,
  area: 'fable',
  floor: FABLE_FLOOR,
  encounters: FABLE_ENCOUNTERS,
  quests: FABLE_QUESTS,
  color: 0x7d5cff,
};

export const FABLE_COURT: CourtBundle = {
  court: COURT,
  area: FABLE_AREA,
  gimmicks: [BEANSTALK_GIMMICK, GOLDEN_GOOSE, HUFF_AND_PUFF, MIRROR_MIRROR, DRAGONS_HOARD],
  boss: LEGEND_BOSS,
  fallen: FALLEN,
};
