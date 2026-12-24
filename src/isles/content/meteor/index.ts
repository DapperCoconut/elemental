import type { MeteorBundle } from '../../IslesTypes';
import { FALLPOINT_AREA } from './area';
import { CINE_FALL_DEF } from './cine/fall';
import { CINE_FALL_END_DEF } from './cine/end';
import { CINE_METEOR_DEF } from './cine/meteor';
import { METEOR } from './meteor';
import { FERRYMAN_TALKS } from './people';

/**
 * Fallpoint and the fallen star: the ring of sea-glass, its onlookers, the meteor's words, the
 * Ferryman's lines out here and the Fall's three cinematics.
 * Design: `docs/ten-isles/fall.md`.
 */
export const METEOR_BUNDLE: MeteorBundle = {
  area: FALLPOINT_AREA,
  meteor: METEOR,
  ferryman: FERRYMAN_TALKS,
  cutscenes: [CINE_METEOR_DEF, CINE_FALL_DEF, CINE_FALL_END_DEF],
};
