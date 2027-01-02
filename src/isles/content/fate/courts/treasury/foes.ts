import type { EncounterDef } from '../../../../IslesTypes';

/** Who is sent when one of this court's quests is noticed. */
export const SHORT_WEIGHT: EncounterDef = {
  id: 'treasury-q-short-weight-duel',
  court: 'treasury',
  name: 'A Thumb on the Scale',
  foeName: 'Tare-Clerk Ozias Thumb',
  foeElement: 'subterfuge',
  difficulty: 4,
  hpMult: 0.95,
  gimmick: 'treasury-scales',
  at: { x: 1300, y: 990 },
  look: { body: 0xd8c4ac, accent: 0x1f5a3a, hat: 'visor', traits: ['glasses', 'book'], size: 0.95, eye: 0xd8ffb0 },
  challenge: [
    'The beam tipped, did it? A draught. It\'s a draughty square. I shall have that pound confiscated. And the cat.',
    'Whose pound is light is a matter of opinion. Mine is the opinion of the House.',
    'Step onto the pans, stranger. Let us weigh this properly.',
  ],
  beaten: ['…The House\'s pound may be a hair light. A HAIR. I\'ll correct the book. Nine weeks? Nine weeks.'],
  coins: 110,
};

export const FOOLS_GOLD: EncounterDef = {
  id: 'treasury-q-fools-gold-duel',
  court: 'treasury',
  name: 'Everything That Glitters',
  foeName: 'Pool-Reeve Dredgewell Pike',
  foeElement: 'magnet',
  difficulty: 4,
  hpMult: 0.95,
  gimmick: '',
  at: { x: 1300, y: 1310 },
  look: { body: 0xb8b0a4, accent: 0x3a3f4a, hat: 'souwester', traits: ['tool', 'satchel'], size: 1.15, eye: 0xc4ccd8 },
  challenge: [
    'Whatever falls through the vault floor is the mint\'s spill, and the spill is His Highness\'s. Rings included.',
    'I drag the pool with a lodestone twice a week. It brings up everything that glitters. Even you.',
    'Hand over the ring, and the toad it came in.',
  ],
  beaten: ['…Toads aren\'t in the spill book. Strictly. I\'d have to write him in. He\'d never fit. Go on. Go.'],
  coins: 110,
};

export const LOT_REGISTER: EncounterDef = {
  id: 'treasury-q-lot-register-duel',
  court: 'treasury',
  name: 'Never To Be Drawn',
  foeName: 'Vault-Warden Hasp Ironside',
  foeElement: 'gravity',
  difficulty: 5,
  hpMult: 1,
  gimmick: 'treasury-coin-press',
  at: { x: 1560, y: 560 },
  look: { body: 0xa8a098, accent: 0x22252c, hat: 'helmet', traits: ['tool', 'beard'], size: 1.35, eye: 0xf0c030 },
  challenge: [
    'Those are the King\'s pages. Read by the King\'s eye. Everyone else who reads them gets heavier.',
    'I have kept that door forty years. Nothing goes out. Not gold, not paper, not clerks.',
    'Put that book down, or I put you down. Under the presses, I think. They\'re good at keeping secrets.',
  ],
  beaten: ['…I never read it. Forty years and I never once read what I was keeping. Take it. Go.'],
  coins: 110,
};
