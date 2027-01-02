import type { EncounterDef } from '../../../../IslesTypes';

/** Who is sent when one of this court's quests is noticed. */
export const MARKED_DECK: EncounterDef = {
  id: 'card-q-marked-deck-duel',
  court: 'card',
  name: 'Every Fourth Diamond',
  foeName: 'Deck-Marshal Vane Marquetry',
  foeElement: 'subterfuge',
  difficulty: 4,
  hpMult: 0.95,
  gimmick: 'card-cut-the-deck',
  at: { x: 900, y: 520 },
  look: { body: 0xd0bca4, accent: 0x26242c, hat: 'tophat', traits: ['cane', 'glasses'], size: 1.1, eye: 0xd8a636 },
  challenge: [
    'Fish oil. On a deck of the House\'s print. That\'s tampering, friend, and tampering is the House\'s to do.',
    'A nick? A flaw in the plate. Nobody can read a flaw. I certainly can\'t. Hand them over.',
    'We\'ll cut for them. I\'ll know what\'s on top. That\'s not cheating. That\'s the Marshal\'s office.',
  ],
  beaten: ['…Keep them, then. Show whoever you like. Nobody believes a card. They believe the House.'],
  coins: 100,
};

export const NO_NAME: EncounterDef = {
  id: 'card-q-no-name-duel',
  court: 'card',
  name: 'Numbers Only',
  foeName: 'Chip-Warden Obol Hush',
  foeElement: 'shadow',
  difficulty: 4,
  hpMult: 0.95,
  gimmick: '',
  at: { x: 1440, y: 612 },
  look: { body: 0xb8a8a0, accent: 0x121216, hat: 'cowl', traits: ['lantern'], size: 1.15, eye: 0x9a9aa0 },
  challenge: [
    'A busted Lot is the House\'s scrap. Picking it up is theft. Reading it is worse.',
    'Forty-One has a number. A number is enough for a croupier. A name gives them ideas.',
    'Give me the halves, and forget what the weight-maker read. I\'m very good at forgetting.',
  ],
  beaten: ['…Say it to him, then. It\'s only a name. It\'s never only a name. Go on.'],
  coins: 100,
};

export const REDRAW: EncounterDef = {
  id: 'card-q-redraw-duel',
  court: 'card',
  name: 'The Left Drum',
  foeName: 'Mill-Master Riffle Crank',
  foeElement: 'technology',
  difficulty: 5,
  hpMult: 0.95,
  gimmick: 'card-snap',
  at: { x: 640, y: 672 },
  look: { body: 0xc0a488, accent: 0x5e2a1a, hat: 'goggles', traits: ['tool', 'apron'], size: 1.2, eye: 0xd8a636 },
  challenge: [
    'That\'s a DIAMOND. …I mean, it\'s a nice enough fish. I\'ve seen bigger. What do you want for it?',
    'The left drum\'s key? That\'s for special orders, and special orders are the House\'s business.',
    '…One game, then. The floor\'s the table. Mind the cards. They spark, round my machines.',
  ],
  beaten: ['…The re-draw goes out plain, then. One plain deck. See how long that lasts.'],
  coins: 100,
};
