import type { EncounterDef } from '../../../../IslesTypes';

/** Who stands in the way in this court's quests. */

export const HASK: EncounterDef = {
  id: 'stormeye-torn-row-duel',
  court: 'stormeye',
  name: 'Salvage Rights',
  foeName: 'Wallwarden Hask',
  foeElement: 'earth',
  difficulty: 4,
  gimmick: '',
  at: { x: 1620, y: 1290 },
  look: { body: 0xb8a08a, accent: 0x48505c, hat: 'helmet', traits: ['tool', 'beard'], size: 1.35 },
  challenge: [
    'That kettle\'s tagged. Salvage of a named street belongs to the court.', 'I knocked that wall down fair and square.',
    'Three courses off the top, by the forecast.', 'Every stone where I put it. Put the kettle back where the wind put it.',
  ],
  beaten: ['...Take the kettle. Take the lot. I\'ve knocked down nine streets\' walls. I can still hear every one of them.'],
  coins: 80,
};

export const BELLWEATHER: EncounterDef = {
  id: 'stormeye-bottled-breath-duel',
  court: 'stormeye',
  name: 'Corked',
  foeName: 'Corker Bellweather',
  foeElement: 'air',
  difficulty: 4,
  gimmick: '',
  at: { x: 1000, y: 1270 },
  look: { body: 0xe0ccb8, accent: 0xc9a440, hat: 'tophat', traits: ['satchel', 'glasses'], size: 1.1 },
  challenge: [
    'Three bottles short, and a whole boat. Three. Do you know what that costs? A breath for a breath, friend.',
    'I have corked four thousand people. I can cork one more without even taking off my gloves.',
  ],
  beaten: ['Keep them. Keep the bottles. ...I\'ll write "broken in transit". It happens. Glass is glass.'],
  coins: 75,
};

export const DREDGE: EncounterDef = {
  id: 'stormeye-cistern-supper-duel',
  court: 'stormeye',
  name: 'Permits Only',
  foeName: 'Sluicewarden Dredge',
  foeElement: 'depths',
  difficulty: 4,
  gimmick: '',
  at: { x: 1985, y: 1110 },
  look: { body: 0xa8b8c0, accent: 0x3a5a6e, hat: 'diving', traits: ['tool', 'satchel'], size: 1.25 },
  challenge: [
    'An unpermitted winner. An unpermitted fire. An unpermitted pot. That\'s three infractions and a smell.',
    'The rain falls on the Prince\'s town, so the rain is the Prince\'s.', 'I go down to the bottom of it so he doesn\'t have to.',
  ],
  beaten: ['...It does smell good. Fine. I didn\'t see a pot. I don\'t see very much through this glass anyway.'],
  coins: 75,
};

export const MERCURIO: EncounterDef = {
  id: 'stormeye-false-glass-duel',
  court: 'stormeye',
  name: 'High Pressure',
  foeName: 'Glass-Reader Mercurio',
  foeElement: 'pressure',
  difficulty: 5,
  gimmick: '',
  at: { x: 1090, y: 590 },
  look: { body: 0xe8e0d8, accent: 0xd0d8e0, hat: 'wizard', traits: ['glasses', 'book', 'cane'], size: 1.0, eye: 0xd0d8e0 },
  challenge: [
    'Readings? From a weatherwife\'s sticks? The great dial is calibrated.', 'By me. Against the ledger. Which is accurate.',
    'The pressure on the poor streets is very high. I know because I apply it. Shall I show you?',
  ],
  beaten: ['...Low. Everything low. Very well — I will set the needle by the sky tomorrow. If the Prince allows. If.'],
  coins: 80,
};
