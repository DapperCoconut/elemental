import type { EncounterDef } from '../../../../IslesTypes';
import { BONFIRE, THEATRE, TOLLHOUSE } from './areaArt';

/** Who stands in the way in this court's quests. */

const AREA = 'fable';

export const BLOTWELL: EncounterDef = {
  id: 'fable-the-unburnt-page-duel', court: AREA, name: 'Struck from the Record',
  foeName: 'Censor Blotwell', foeElement: 'ink', difficulty: 3, gimmick: '',
  at: { x: BONFIRE.x, y: BONFIRE.y + 120 },
  look: { body: 0xd8c8b8, accent: 0x2a2236, hat: 'tophat', traits: ['book', 'glasses', 'mask'], size: 1.1, eye: 0xa0202a },
  challenge: [
    'I burned that book on Tuesday. I have the ash in a drawer, numbered. And here it is again. Hand it over.',
    'I don\'t burn stories, citizen. I correct them. Hold still while I blot you out.',
  ],
  beaten: ['My stamp... my ink... Let the record show the record has been — oh, just let it go.'],
  coins: 70,
};

export const TREACLE: EncounterDef = {
  id: 'fable-breadcrumbs-duel', court: AREA, name: 'A Sweet for a Breath',
  foeName: 'Mother Treacle', foeElement: 'gum', difficulty: 4, gimmick: '',
  at: { x: TOLLHOUSE.x + 10, y: TOLLHOUSE.y + 70 },
  look: { body: 0xf0c8b8, accent: 0xe87ab8, hat: 'wizard', traits: ['apron', 'cane'], size: 1.15, eye: 0xffa0d0 },
  challenge: [
    'Beans, on my path? Naughty. My crumbs were a gift. Every gift has a little price, dear. Just a breath.',
    'You\'re too tall for the door, so I\'ll come out. I\'ll sugar you and salt you and put you on the shelf.',
  ],
  beaten: ['Not the oven — the — oh. You only knocked me down. How... unfairy-tale of you. Take the brats.'],
  coins: 75,
};

export const MARIONNE: EncounterDef = {
  id: 'fable-no-strings-duel', court: AREA, name: 'Cut Loose',
  foeName: 'Puppetmaster Marionne', foeElement: 'string', difficulty: 4, gimmick: '',
  at: { x: THEATRE.x, y: THEATRE.y + 80 },
  look: { body: 0xe8d8d0, accent: 0x8a1a2a, hat: 'tophat', traits: ['mask', 'scarf'], size: 1.05, eye: 0xd8d8ff },
  challenge: [
    'My squire\'s line went SLACK. Mid-scene. In front of the licensed audience. Do you know what that costs?',
    'Every string I own is tied to something. Let\'s see what yours are tied to.',
  ],
  beaten: ['My hands are shaking. I can\'t feel the lines. Is this what it\'s like for them? All of them?'],
  coins: 75,
};

export const TWELVE: EncounterDef = {
  id: 'fable-before-midnight-duel', court: AREA, name: 'The Twelfth Stroke',
  foeName: 'Clockwarden Twelve', foeElement: 'sand', difficulty: 4, gimmick: '',
  at: { x: 380, y: 700 },
  look: { body: 0xd0c8b8, accent: 0x7a5a24, hat: 'tophat', traits: ['cane', 'glasses'], size: 1.2, eye: 0xffe08a },
  challenge: [
    'The castle clock lost an hour. Clocks do not LOSE hours. Somebody put a flower in it. It is SNORING.',
    'I shall wind it forward two. Then I shall strike. One stroke for the household. Eleven for you.',
  ],
  beaten: ['Tick... tick... I appear to have run down. Wind me later. Or don\'t. It\'s so quiet without the ticking.'],
  coins: 75,
};
