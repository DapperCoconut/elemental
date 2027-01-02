import type { EncounterDef } from '../../../../IslesTypes';
import { SHELVES } from './area';

/** Who is sent when one of this court's quests is noticed. */
export const ELSIE: EncounterDef = {
  id: 'remembrance-q-elsie-duel',
  court: 'remembrance',
  name: 'Lapsed Stock',
  foeName: 'Appraiser Sorrel Dimm',
  foeElement: 'memory',
  difficulty: 4,
  hpMult: 0.95,
  gimmick: '',
  at: { x: SHELVES.x + 40, y: SHELVES.y + 140 },
  look: { body: 0xd4c0a4, accent: 0x5a8ee0, hat: 'visor', traits: ['glasses', 'book', 'satchel'], size: 1.05, eye: 0x8ac8f6 },
  challenge: [
    'Blue, yellow ribbon, 2207. Lapsed. A lapsed memory is the property of His Highness until it is poured.',
    'A man\'s wife\'s face, gone in the water, is a sad thing. A man stealing it back is a theft. Hand it over.',
    'I appraise everything that goes in the Lethe. I\'d appraise you, but you\'re not worth the cork.',
  ],
  beaten: ['…Write it as poured. I\'ll write it as poured. One blue bottle. Nobody counts the ribbons.'],
  coins: 120,
};

export const FLUKES: EncounterDef = {
  id: 'remembrance-q-flukes-duel',
  court: 'remembrance',
  name: 'Nothing Comes Back',
  foeName: 'Lethe-Warden Pell Grey',
  foeElement: 'soul',
  difficulty: 5,
  hpMult: 0.95,
  gimmick: 'remembrance-lethe',
  at: { x: 1660, y: 1130 },
  look: { body: 0xc4c8c4, accent: 0x9fb4b2, hat: 'cowl', traits: ['lantern', 'cane'], size: 1.1, eye: 0xf2f8f4 },
  challenge: [
    'What the Lethe takes it keeps. That is the whole of its mercy. Nothing comes back to hurt anyone.',
    'You are holding a fish\'s bead in a washerwoman\'s bowl. That is the water\'s, and the water is the Prince\'s.',
    'Into the pools with you, then. Let\'s see what you forget first.',
  ],
  beaten: ['…Keep the bead. I had a mother who hummed. I can\'t remember the tune. Go on.'],
  coins: 120,
};

export const FORTY_ONE: EncounterDef = {
  id: 'remembrance-q-forty-one-duel',
  court: 'remembrance',
  name: 'Struck Through',
  foeName: 'Censor Blotte Ruling',
  foeElement: 'ink',
  difficulty: 5,
  gimmick: '',
  at: { x: 2150, y: 690 },
  look: { body: 0xc8b49c, accent: 0x141210, hat: 'mitre', traits: ['book', 'glasses', 'tool'], size: 1.1, eye: 0x2e241c },
  challenge: [
    'A struck name is a closed account. Read it aloud and you open it. The House does not reopen accounts.',
    'I keep the ink, stranger. Blacker than the House\'s chips. One line, and a man is a number.',
    'You read one aloud. I shall have to strike you too.',
  ],
  beaten: ['…Hollis Mabbott. There. I\'ve said it. My nib\'s shaking. It never shakes.'],
  coins: 120,
};
