import type { EncounterDef } from '../../../../IslesTypes';

/** Who is sent when one of this court's quests is noticed. */
export const CALLED_UP: EncounterDef = {
  id: 'war-q-called-up-duel',
  court: 'war',
  name: 'Nobody\'s Number',
  foeName: 'Provost-Marshal Strongbox',
  foeElement: 'metal',
  difficulty: 5,
  hpMult: 0.95,
  gimmick: '',
  at: { x: 720, y: 590 },
  look: { body: 0xb8a490, accent: 0x4a4c54, hat: 'helmet', traits: ['satchel', 'cane'], size: 1.25, eye: 0xd8dade },
  challenge: [
    'Talking to the drawn, stranger? The drawn talk to me. They hand me their Lots and they say "sir".',
    'Six hundred Lots on this belt. Six hundred lads who stay because a brass coin tells them to.',
    'And no, I did not read the letters. I would have had to answer them. You want 0917? Take it off me.',
  ],
  beaten: ['…There. It\'s in the mud. Pick it up. I didn\'t see it fall. I don\'t see a great many things.'],
  coins: 135,
};

export const CADENCE: EncounterDef = {
  id: 'war-q-cadence-duel',
  court: 'war',
  name: 'Rat-a-Tat',
  foeName: 'Drum-Major Tattoo',
  foeElement: 'sound',
  difficulty: 5,
  hpMult: 0.95,
  gimmick: 'war-conscription',
  at: { x: 1300, y: 1200 },
  look: { body: 0xd0a888, accent: 0xd8a83a, hat: 'shako', traits: ['beard', 'satchel'], size: 1.3, eye: 0xffe090 },
  challenge: [
    'That\'s my score, stranger. Every bar of it is mine. A drum-major\'s cadences are his own property.',
    'What they mean is between me and the crank. And the House. And the Wheel. Mostly the House.',
    'Give them back, or I\'ll beat the Muster on you and see whose side the drum calls.',
  ],
  beaten: ['…Keep them. I\'ve played that cadence nine years. I never once played it for myself.'],
  coins: 135,
};

export const TRENCH_STEW: EncounterDef = {
  id: 'war-q-trench-stew-duel',
  court: 'war',
  name: 'Ration Strength',
  foeName: 'Sapper-Captain Moil',
  foeElement: 'earth',
  difficulty: 5,
  hpMult: 0.9,
  gimmick: 'war-siege-line',
  at: { x: 1420, y: 300 },
  look: { body: 0xa88a6c, accent: 0x5c4834, hat: 'miner', traits: ['tool', 'beard'], size: 1.2, eye: 0xd8c09a },
  challenge: [
    'That is a trench. You have put SOUP in it. That is House property, and now it has a bay leaf in.',
    'And the busted eat what the House leaves them. That is what busted means. Read the chip.',
    'Hand over the monster. Or stand out in the open and see where my engines think you are.',
  ],
  beaten: ['…Rations are issued to the line. The busted are… on the line. Technically. …Is there any left?'],
  coins: 135,
};
