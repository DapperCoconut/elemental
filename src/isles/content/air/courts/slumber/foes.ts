import type { EncounterDef } from '../../../../IslesTypes';

/** Who stands in the way in this court's quests. */

export const PHIAL: EncounterDef = {
  id: 'slumber-counting-breaths-duel', court: 'slumber', name: 'Overdrawn',
  foeName: 'Night-Collector Phial', foeElement: 'pressure', difficulty: 3, gimmick: '',
  at: { x: 2080, y: 850 },
  look: { body: 0xc8c0b8, accent: 0xc9a24a, hat: 'tophat', traits: ['satchel', 'glasses'], size: 1.1, eye: 0xcfe8ff },
  challenge: [
    'Those bottles are the King\'s property. Every one of them sealed in his wax. Dozey, bed nine. Yes. And?',
    'Paid, paid, paid. The ledger says paid. The quota says otherwise. The quota is bigger than the ledger.',
  ],
  beaten: ['...Seven a minute. I know. I hear her too. The quota was short and she breathes so very quietly.'],
  coins: 75,
};

export const GRIMSBY: EncounterDef = {
  id: 'slumber-lights-low-duel', court: 'slumber', name: 'Lights Out',
  foeName: 'Snuffer Grimsby', foeElement: 'ink', difficulty: 3, gimmick: '',
  at: { x: 2250, y: 1420 },
  look: { body: 0xa8a0b0, accent: 0x1a1a22, hat: 'beanie', traits: ['tool', 'scarf'], size: 1.2, eye: 0xf0f0f0 },
  challenge: [
    'Who\'s been turning lamps UP? On MY row? Lampless Row, it says. Lamp. Less.',
    'Dark is cheap. Dark is quiet. Dark doesn\'t breathe. Step aside, I\'ve a pole and I\'m not afraid to use it.',
  ],
  beaten: ['All right. ALL RIGHT. Leave them lit. My nan was frightened of the dark too, if you must know.'],
  coins: 75,
};

export const GLUMM: EncounterDef = {
  id: 'slumber-what-the-pike-ate-duel', court: 'slumber', name: 'The Deep End',
  foeName: 'Glumm the Lake-Sleeper', foeElement: 'depths', difficulty: 3, gimmick: '',
  at: { x: 690, y: 1500 },
  look: { body: 0x6a7a8a, accent: 0x2e3268, hat: 'nightcap', traits: ['satchel', 'beard'], size: 1.25, eye: 0x8af0e0 },
  challenge: [
    'Glub. Mine. The sack is mine, the dreams are mine, the pike is mine. I collected them fair. I collected them.',
    'Nine winters on the bottom with the King\'s quota round my neck. You think I\'m letting go of it now?',
  ],
  beaten: ['The sack\'s split... they\'re all floating up. Look at them go. Oh. I\'d forgotten they were so pretty.'],
  coins: 75,
};

export const MUMM: EncounterDef = {
  id: 'slumber-the-waking-bell-duel', court: 'slumber', name: 'Muffled',
  foeName: 'Feltmaker Mumm', foeElement: 'sound', difficulty: 4, gimmick: '',
  at: { x: 1190, y: 610 },
  look: { body: 0xd0c4b8, accent: 0xb6a6d8, hat: 'beanie', traits: ['apron', 'tool'], size: 1.15, eye: 0xffe2a0 },
  challenge: [
    'I\'m paid by the yard to keep that bell quiet. Nine years of felt. Do you know how many yards that is?',
    'All the noise in this court comes to me. Every snore, every creak, every bell. I keep it. It\'s mine.',
  ],
  beaten: ['Ow. OW. That was LOUD. Was it always that loud? ...Was everything always that loud?'],
  coins: 75,
};
