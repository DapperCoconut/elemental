import type { EncounterDef } from '../../../../IslesTypes';

/** Who stands in the way in this court's quests. */

export const SHACKLE: EncounterDef = {
  id: 'orbit-short-chain-duel',
  court: 'orbit',
  name: 'One Link Shorter',
  foeName: 'Chain-Bailiff Garnet Shackle',
  foeElement: 'metal',
  difficulty: 4,
  gimmick: '',
  at: { x: 1010, y: 1090 },
  look: { body: 0x3b3d47, accent: 0x7a5622, hat: 'helmet', traits: ['tool', 'satchel', 'beard'], size: 1.3, eye: 0xd8423a },
  challenge: [
    'Those links have no Crown stamp on them, stranger. You cannot simply MAKE chain. Hand them over.',
    'The Orbels owe a fourth. I have the cutters right here. Stand aside or I will take one off YOUR chain.',
  ],
  beaten: ['My cutters... in the gulf. They will hit the clouds by Thursday. Fine. FINE. Put the links back yourself.'],
  coins: 85,
};

export const VERGE: EncounterDef = {
  id: 'orbit-fast-clocks-duel',
  court: 'orbit',
  name: 'Borrowed Time',
  foeName: 'Timekeeper Verge',
  foeElement: 'sand',
  difficulty: 4,
  gimmick: 'orbit-orrery',
  at: { x: 880, y: 335 },
  look: { body: 0x2b3b6a, accent: 0xf0c766, hat: 'tophat', traits: ['cane', 'glasses'], size: 1.05, eye: 0xf0c766 },
  challenge: [
    'Ten minutes a day is nothing. A heartbeat. A breath. You will not miss it. The Crown will not miss it either.',
    'And now there is amber in all four of them. AMBER. They will never run fast again. What have you DONE?',
  ],
  beaten: ['Leave them, then. All four. But set the hands TRUE, mind. I could not bear to see them crooked.'],
  coins: 85,
};

export const FERRO: EncounterDef = {
  id: 'orbit-low-orbit-duel',
  court: 'orbit',
  name: 'Lodestone Lock',
  foeName: 'Lodewarden Ferro',
  foeElement: 'magnet',
  difficulty: 4,
  gimmick: 'orbit-tidal-lock',
  at: { x: 1530, y: 1010 },
  look: { body: 0x2a2338, accent: 0x6c707e, hat: 'helmet', traits: ['tool', 'mask'], size: 1.25, eye: 0x9d8be6 },
  challenge: [
    'Every sleeper on that flank is clamped with a lodestone lock, and every lock answers to me. Only me.',
    'You learned to float? Good. Then learn what a magnet does to something that cannot hold the ground.',
  ],
  beaten: ['The key is the lock. It always was. Turn it toward the moon... there. Take your sleeper down. Gently.'],
  coins: 85,
};

export const RIME: EncounterDef = {
  id: 'orbit-perigee-ledger-duel',
  court: 'orbit',
  name: 'Aphelion',
  foeName: 'Keeper Rime',
  foeElement: 'ice',
  difficulty: 5,
  gimmick: 'orbit-event-horizon',
  at: { x: 1760, y: 1400 },
  look: { body: 0xcfe6f8, accent: 0x2b3b6a, hat: 'hood', traits: ['book', 'lantern', 'scarf'], eye: 0x6a96c8 },
  challenge: [
    'The Prince has fallen. The ledger has not. Ink frozen at aphelion cannot be changed — not by you, not by me.',
    'Every link in this court is written here in frost. Let it thaw and the whole town reads its own debts at once.',
  ],
  beaten: ['Thaw it, then. Let them read. ...Half the names in it are mine to answer for. I froze them myself.'],
  coins: 85,
};
