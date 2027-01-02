import type { EncounterDef } from '../../../../IslesTypes';

/** Who is sent when one of this court's quests is noticed. */
export const NAME: EncounterDef = {
  id: 'mind-q-name-duel',
  court: 'mind',
  name: 'Strike the Set',
  foeName: 'Usher Velvet Glamour',
  foeElement: 'illusion',
  difficulty: 5,
  hpMult: 0.95,
  gimmick: '',
  at: { x: 700, y: 700 },
  look: { body: 0xd8c0b0, accent: 0x9e2630, hat: 'tophat', traits: ['mask', 'cane'], size: 1.05, eye: 0xe2ccff },
  challenge: [
    'That name is a prop, and props are the property of the Playhouse. So is the bush.',
    'A busted man doesn\'t need a name. It only makes the numbering harder. Hand me the cabbage.',
    'Look closely at me, now. Closer. Which one of me are you going to hit?',
  ],
  beaten: ['…Fine. Keep the name. The show must go on without it. It always does.'],
  coins: 125,
};

export const MARKET: EncounterDef = {
  id: 'mind-q-market-duel',
  court: 'mind',
  name: 'Lot Fourteen',
  foeName: 'Thought-Broker Silas Margin',
  foeElement: 'fortune',
  difficulty: 5,
  hpMult: 1,
  gimmick: 'mind-poker-face',
  at: { x: 2100, y: 1240 },
  look: { body: 0xd4bca0, accent: 0xd8b048, hat: 'tophat', traits: ['cane', 'glasses'], size: 1.15, eye: 0xf4dc8a },
  challenge: [
    'Three hundred lots, and every one of them CABBAGE. I have bought the weather. I have bought it twice.',
    'A thought is the only thing on this isle that costs nothing to make and sells for six crowns.',
    'Let\'s play for it. Card each. I can see yours. You can see mine. That\'s fair, isn\'t it?',
  ],
  beaten: ['…Lot fourteen is withdrawn. I shall write it off. I hate writing things off.'],
  coins: 125,
};

export const WELL: EncounterDef = {
  id: 'mind-q-well-duel',
  court: 'mind',
  name: 'Hushed',
  foeName: 'Hushwarden Ottoline Shade',
  foeElement: 'silence',
  difficulty: 5,
  hpMult: 0.95,
  gimmick: '',
  at: { x: 1250, y: 1440 },
  look: { body: 0xcfc4cc, accent: 0x361445, hat: 'cowl', traits: ['lantern'], size: 1.05 },
  challenge: [
    'Shh. The well has said something it shouldn\'t. It happens. Then I come.',
    'A thought that is heard by one woman is a rumour. Heard by a stranger, it is a story.',
    'I hush stories. Stand still. This will be very quiet.',
  ],
  beaten: ['…Too loud. You\'re all too loud. It\'s out now. Nobody can hush a whole town.'],
  coins: 125,
};
