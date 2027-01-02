import type { EncounterDef } from '../../../../IslesTypes';
import { CX } from './layout';

/** Who stands in the way in this court's quests. */

export const QUIRE: EncounterDef = {
  id: 'starfall-snuffed-duel',
  court: 'starfall',
  name: 'Arrears',
  foeName: 'Clerk Quire',
  foeElement: 'paper',
  difficulty: 5,
  gimmick: '',
  at: { x: 840, y: 850 },
  look: { body: 0xd8d0c0, accent: 0x10101c, hand: 0xe8dcc0, hat: 'cap', traits: ['book', 'glasses', 'satchel'], size: 0.95, eye: 0xe8dcc0 },
  challenge: [
    'The Prince sets a quota. So many stars a month. Paid or not, the quota must be inked. It\'s arithmetic.',
    'Those receipts were litter. And that plate won\'t take ink. Put it down, or I\'ll file you with it.',
  ],
  beaten: ['My pen... my good pen. Fine. FINE. Re-light the wretched star. The quota can count itself.'],
  coins: 100,
};

export const FERRULE: EncounterDef = {
  id: 'starfall-starpool-duel',
  court: 'starfall',
  name: 'Draw-Off',
  foeName: 'Lampwright Ferrule',
  foeElement: 'electricity',
  difficulty: 5,
  gimmick: '',
  at: { x: 1820, y: 1420 },
  look: { body: 0x8a7a6a, accent: 0xc87a48, hand: 0xffe08a, hat: 'goggles', traits: ['tool', 'apron', 'pack'], size: 1.15, eye: 0x8fe3ff },
  challenge: [
    'The Lung burns nine hundred lamps a night, and every one of them wants starlight. This pool is full of it.',
    'Old Tail can dig somewhere darker. Hands off my copper — it\'s live, and so am I.',
  ],
  beaten: ['Amber gloves. AMBER. That is cheating. The Office will want a report. I\'ll write that the pool fought back.'],
  coins: 100,
};

export const HAZE: EncounterDef = {
  id: 'starfall-newstar-duel',
  court: 'starfall',
  name: 'Ill Omen',
  foeName: 'Court Astrologer Mirabel Haze',
  foeElement: 'illusion',
  difficulty: 5,
  gimmick: '',
  at: { x: 1060, y: 870 },
  look: { body: 0x9a7aa8, accent: 0xd77ad8, hand: 0xf4f0ff, hat: 'veil', traits: ['mask', 'book'], size: 1.05, eye: 0xd77ad8 },
  challenge: [
    'Every new light belongs to the Prince. And every light means something. I decide what. This one means debt.',
    'The child will forget. Children forget. The Ledger does not. Stand aside — the stars are speaking.',
  ],
  beaten: ['The stars say... the stars say I should go and lie down. For once I think they mean it.'],
  coins: 100,
};

export const RIME: EncounterDef = {
  id: 'starfall-lamps-duel',
  court: 'starfall',
  name: 'Frost-Glass',
  foeName: 'Frost-Assessor Rime',
  foeElement: 'ice',
  difficulty: 5,
  gimmick: '',
  at: { x: 1080, y: 1680 },
  look: { body: 0xb8c8d8, accent: 0x5a7a9a, hand: 0xe8f4ff, hat: 'tophat', traits: ['book', 'scarf', 'glasses'], size: 1.3, eye: 0xc8e8ff },
  challenge: [
    'I assess. Breath fogs the glass, the fog is assessed. If a little of the fog is mine, who is to say?',
    'The Prince pays me by the reading. Higher readings, happier Prince. Step away from my glass.',
  ],
  beaten: ['All right! I breathed on it! A little! Every morning! It\'s very cold up here and the glass was warm.'],
  coins: 100,
};

export const CORKWELL: EncounterDef = {
  id: 'starfall-nova-duel',
  court: 'starfall',
  name: 'Corked',
  foeName: 'Bottler-General Corkwell',
  foeElement: 'air',
  difficulty: 5,
  hpMult: 1.15,
  gimmick: '',
  at: { x: CX, y: 340 },
  look: { body: 0x5a6a62, accent: 0x1f3a32, hand: 0x9ad6c6, hat: 'helmet', traits: ['pack', 'mask', 'tool'], size: 1.35, eye: 0x9ad6c6 },
  challenge: [
    'Down from the Lung, by His Majesty\'s order. A summit that puts out its prince breathes far too much.',
    'Every chest on this hill is getting corked tonight. Starting with the one in front of me.',
  ],
  beaten: ['My crates... empty. My corks... everywhere. The King will hear of this. Well. He\'ll hear me wheezing it.'],
  coins: 100,
};
