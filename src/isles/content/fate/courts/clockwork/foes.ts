import type { EncounterDef } from '../../../../IslesTypes';

/** Who is sent when one of this court's quests is noticed. */
export const AFTERNOON: EncounterDef = {
  id: 'clockwork-q-afternoon-duel',
  court: 'clockwork',
  name: 'Hours Due',
  foeName: 'Collector Ledgerwind',
  foeElement: 'sand',
  difficulty: 4,
  hpMult: 0.95,
  gimmick: '',
  at: { x: 1900, y: 690 },
  look: { body: 0xa8a8a0, accent: 0x3a3a40, hat: 'tophat', traits: ['book', 'glasses'], size: 1.15, eye: 0xd8d8d0 },
  challenge: [
    'Four hours, paid in full, and nobody a minute older for it. That\'s not a payment. That\'s a garden.',
    'Hours owed are hours owed. An hour that cost nobody anything is no use to us. I\'ll have yours instead.',
    'Hold still. This won\'t take more than an afternoon.',
  ],
  beaten: ['…Any fit vessel. That is the rule. I hate the rule. I wrote the rule.'],
  coins: 110,
};

export const OIL: EncounterDef = {
  id: 'clockwork-q-oil-duel',
  court: 'clockwork',
  name: 'Unlicensed Oil',
  foeName: 'Oil-Warden Gallon',
  foeElement: 'oil',
  difficulty: 5,
  hpMult: 0.95,
  gimmick: 'clockwork-cogwork',
  at: { x: 2160, y: 1410 },
  look: { body: 0xc0a080, accent: 0x15120f, hat: 'souwester', traits: ['satchel', 'glasses'], size: 1.2, eye: 0x6a4aa8 },
  challenge: [
    'Every drop of oil on this hill is an hour to the Office. A clock oiled free is a clock oiled from theft.',
    'Weed oil, unlicensed, on forty gables. That\'s an hour a drop, and I\'ve counted the drops.',
    'You, stranger. You smell of garden. Come and stand on the gears and let\'s see you keep your footing.',
  ],
  beaten: ['…Fine. It\'s a weed. I\'ve no powers over weeds. I\'ll — I\'ll write it down.'],
  coins: 110,
};

export const THIRTEENTH: EncounterDef = {
  id: 'clockwork-q-thirteenth-duel',
  court: 'clockwork',
  name: 'The Bell Must Ring',
  foeName: 'Bellfounder Clangor',
  foeElement: 'metal',
  difficulty: 5,
  gimmick: '',
  at: { x: 1440, y: 770 },
  look: { body: 0xc89a78, accent: 0x7a5a22, hat: 'helmet', traits: ['tool', 'apron', 'beard'], size: 1.35, eye: 0xf0d58a },
  challenge: [
    'I cast that bell. Eight ton of bronze. Its voice carries to the House and the King hears it every Draw.',
    'Felt. FELT. In my bell. The girl I can forgive. She\'s twelve. You I\'ll ring like a clapper.',
    'Stand still and I\'ll hammer you in tune.',
  ],
  beaten: ['…Thup. My bell goes "thup." Forty years. Go away and let me hear it in peace.'],
  coins: 110,
};
