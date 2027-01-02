import type { EncounterDef } from '../../../../IslesTypes';

/** Who stands in the way in this court's quests. */

export const STOPPLE: EncounterDef = {
  id: 'galeward-q-corked-duel',
  court: 'galeward',
  name: 'One Short on the Rack',
  foeName: 'Corkwarden Ambrose Stopple',
  foeElement: 'metal',
  difficulty: 3,
  hpMult: 0.95,
  gimmick: '',
  at: { x: 1280, y: 1560 },
  look: { body: 0xc8b8a4, accent: 0x7e5c20, hat: 'helmet', traits: ['tool', 'satchel'], size: 1.2, eye: 0xf4d68e },
  challenge: [
    'Seventy-two on the rack. I count seventy-one. And I count an uncorked woman sitting up on a cot.',
    'A debt is a debt. A breath is a breath. Mixing them up is how a spire runs out of air.',
    'I\'ll take that one back out of you, and the bottle with it. Hold still. Corks go in easier on the still.',
  ],
  beaten: ['…Seventy-one. I\'ll write seventy-one. The lift won\'t know. The lift can\'t count.'],
  coins: 65,
};

export const DRAUGHT: EncounterDef = {
  id: 'galeward-q-loaves-duel',
  court: 'galeward',
  name: 'The Rise Is Taxable',
  foeName: 'Assessor Penny Draught',
  foeElement: 'fortune',
  difficulty: 3,
  hpMult: 0.95,
  gimmick: '',
  at: { x: 1110, y: 1380 },
  look: { body: 0xe8d4bc, accent: 0xd2a446, hat: 'tophat', traits: ['book', 'glasses'], size: 0.95, eye: 0xf4d68e },
  challenge: [
    'A loaf is flour, water, salt and AIR. The first three are yours. The fourth was drawn above the cloud line.',
    'Two baps, risen, say a lungful apiece. Given away free to debtors. That is a gift of the Crown\'s property.',
    'Hand me the crumbs and I shall assess them. Or I can assess you. Same rate.',
  ],
  beaten: ['…Flat bread is exempt. I shall rule they were flat. They looked flat. Everything looks flat from down here.'],
  coins: 65,
};

export const RODD: EncounterDef = {
  id: 'galeward-q-true-north-duel',
  court: 'galeward',
  name: 'Pinned to the Toll',
  foeName: 'Vane-Warden Sparrow Rodd',
  foeElement: 'electricity',
  difficulty: 3,
  gimmick: 'galeward-crosswind',
  at: { x: 1460, y: 790 },
  look: { body: 0xd4c4b0, accent: 0x3a6fb8, hat: 'goggles', traits: ['tool', 'glasses'], size: 1.05, eye: 0xcde9fb },
  challenge: [
    'A free vane is a confused town. People stand in the square licking their fingers. Nobody gets anything done.',
    'Pinned, every vane says one thing: pay. Simple. Kind, even. I\'m doing the millers a kindness.',
    'You want an honest wind? Fine. Let\'s fight in one, and see who it likes.',
  ],
  beaten: ['…It went round on me. Every time. Honest wind\'s a terrible thing to stand in. Keep your pins.'],
  coins: 65,
};
