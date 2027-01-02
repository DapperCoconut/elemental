import type { QuestDef } from '../../../../IslesTypes';

/**
 * Four stories grown in the plot by the Thread Yard, where plants that want the dark come up on their own. A hiding place for a frog
 * choir, a puffball big enough to tell a boy from a thing, lamps that are on nobody's wire, and a moss the Prince cannot hear
 * through. Between them they teach compost, shade, giants and the court's own cross.
 */
export const SPORE_QUESTS: QuestDef[] = [
  {
    id: 'spore-s-frog-song', area: 'spore', name: 'Frog Song', giver: 'spore-pip', skill: { id: 'gardening', at: 18 },
    offer: [
      'The Bailiff wants my frog choir for the Scales. He says frogs are produce. Frogs are NOT produce.',
      'There are nine. I hid them in my hat but they sing in it. They need somewhere dark and damp to live.',
      'Mister Mossop says the plot by the Thread Yard is the best dark there is. Things grow there in no sun at ALL.',
    ],
    accept: [
      'Ask him what frogs like to sit under. He knows. He has sat in this bog longer than some of the trees.',
    ],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'spore-dace', lines: [
            'Pufflings. Shade crop. Everywhere else you want a roof for them, or dusk. In Spore you want a bed and a shrug.',
            'They come up in an hour. Don\'t tread on one. And put your compost in there: peat takes it twice as well.',
            'Under a ripe puffling it\'s black as a boot and it never stops dripping. A frog\'d pay rent for that.',
          ],
        },
        hint: 'Ask Dace Mossop by the Black Mere what to plant for frogs',
      },
      { objective: { kind: 'trade', what: 'harvest:puffling', count: 2 }, hint: 'Grow Puffling in the Spore garden and harvest 2 beds (Gardening 18)' },
      {
        objective: {
          kind: 'deliver', npc: 'spore-pip', item: 'good:compost', count: 6, lines: [
            'It is PERFECT. It smells like a wet sock. Gerald is in. Mabel is in. Look at her chin wobble!',
            'I have to tell Mister Clump they are garden now. Garden is not produce till it is picked. Mam looked it up.',
          ],
        },
        hint: 'Bring Pip Puddock 6 Compost off the pufflings, for frog bedding',
      },
      {
        objective: {
          kind: 'talk', npc: 'spore-clump', lines: [
            'Planted? Frogs? Well. Rooted stock is exempt until harvest. If they are in a bed, they are… in a bed.',
            'I have written that down and I feel quite well. The Bailiff does not. He has gone to get his heavy weights.',
          ],
        },
        hint: 'Ask Tithe-Weigher Osric Clump if a planted frog can be weighed',
      },
      {
        objective: {
          kind: 'duel', area: 'spore',
          foe: {
            id: 'spore-frog-song-duel',
            court: 'spore',
            name: 'Dead Weight',
            foeName: 'Tithe-Bailiff Plumb',
            foeElement: 'gravity',
            difficulty: 4,
            gimmick: '',
            at: { x: 830, y: 770 },
            look: { body: 0x4a3828, accent: 0x110d0a, hat: 'tophat', traits: ['satchel', 'tool'], size: 1.3, eye: 0xd9c27a },
            challenge: [
              'Nine mire frogs, unweighed, singing out of a flowerbed. That is undeclared produce, and it is heavy.',
              'Everything has a weight, stranger. Frogs. Children. You. Step on the pan.',
            ],
            beaten: ['My weights... in the Mere. Do you know how long it took to make them read heavy? Years. YEARS.'],
            coins: 75,
          },
        },
        hint: 'Keep Tithe-Bailiff Plumb off Pip\'s frogs (the west boardwalk)',
      },
    ],
    complete: [
      'He sank his own weights! In the Mere, plop, plop, plop. Gerald sang the whole time.',
      'You can have the first song. It goes "brup". It is about you. Thank you thank you thank you.',
    ],
    reward: { orbs: 6, coins: 55, also: ['seed:puffling:3', 'good:compost:6', 'xp:gardening:300'] },
  },

  {
    id: 'spore-s-changeling', area: 'spore', name: 'The Boy Who Came Back Wrong', giver: 'spore-tansy', skill: { id: 'gardening', at: 20 },
    offer: [
      'My grandson Wat went into a ring on the Green the night we came up a basket short. He came out again.',
      'Only it is not Wat. It smiles with too many teeth. It does not know the frog song, and every Mould knows it.',
      'And it does not sneeze. Wat sneezes at puffballs. One whiff, since he was a baby. Off like a kettle.',
      'I puffed one at it, quite a big one, and it said "thank you". I want a bigger one.',
    ],
    accept: [
      'Puck first. He keeps the rings. Then grow me a puffball I can be certain with.',
    ],
    stages: [
      { objective: { kind: 'defeat', encounter: 'spore-fairy-ring' }, hint: 'Beat Ringwarden Puck on the Tithe Green' },
      {
        objective: {
          kind: 'talk', npc: 'spore-corvin', lines: [
            'Too big? Three beds together, one kind, all ripe. Then don\'t pick them. They come to an arrangement.',
            'Feed it. Compost\'s just everything that fell, turned till it forgives you. Flax and a leaf, at any bench.',
          ],
        },
        hint: 'Ask Corvin Spade at the pits how to make a thing grow far too big',
      },
      { objective: { kind: 'trade', what: 'craft:compost', count: 1 }, hint: 'Make Compost at a workbench (3 Flax and 1 Hearthleaf). Gardening 10' },
      { objective: { kind: 'trade', what: 'giant', count: 1 }, hint: 'Grow a giant: fill neighbouring beds with one kind, let them ripen, and leave them alone' },
      {
        objective: {
          kind: 'deliver', npc: 'spore-tansy', item: 'good:giantsap', count: 1, lines: [
            'Sap and all. It is still breathing. Good. Open the door, dear, and hold it up, and I will squeeze.',
            '…Nothing. Not a sniff. It is looking at us. It has stopped smiling. I think I preferred the smiling.',
          ],
        },
        hint: 'Bring Old Tansy Mould 1 Giant Sap',
      },
      {
        objective: {
          kind: 'duel', area: 'spore',
          foe: {
            id: 'spore-changeling-duel',
            court: 'spore',
            name: 'Changeling',
            foeName: 'The Thing Called Wat',
            foeElement: 'illusion',
            difficulty: 4,
            gimmick: 'spore-fairy-ring',
            at: { x: 1000, y: 860 },
            look: { body: 0x5f8240, accent: 0x6effd2, hat: 'beanie', traits: ['scarf'], size: 0.75, eye: 0x6effd2 },
            challenge: [
              'Nana says I am her Wat. Nana is old. Nana does not see so well. Put the puffball down, stranger.',
              'Wat is somewhere nicer. Wat is under the Green with the others. I am here instead. Isn\'t that fair?',
            ],
            beaten: ['...Wat is in the ring under the old oak stump. He is sleeping. He is fine. Let me go home now. Please.'],
            coins: 75,
          },
        },
        hint: 'Face the thing at Tansy\'s door, below the Green',
      },
    ],
    complete: [
      'You found him under the stump? Asleep, with moss in his ears. Oh, my boy. He sneezed eleven times.',
      'The other one has gone back through a ring. I left a saucer of milk on the Green. Old habits.',
    ],
    reward: { orbs: 6, coins: 65, also: ['good:compost:10', 'seed:mooncap:3', 'stone:yield:1'] },
  },

  {
    id: 'spore-s-lit-side', area: 'spore', name: 'Keep to the Lit Side', giver: 'spore-russula', skill: { id: 'gardening', at: 30 },
    offer: [
      'When a house speaks against the tithe, Hypha snuffs its lamp through the net. The whole street sees it go out.',
      'The bank walk is dark from end to end. And out on the fen somebody is hanging lamps that should not be there.',
      'I want lights that are on nobody\'s wire. Grown, not lit. Ambrosine Peat walks the fen. She will know the kind.',
    ],
    accept: [
      'Ask her gently. She is out there every night after the wisps, and she has not had a good autumn.',
    ],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'spore-ambrosine', lines: [
            'Mooncap. Edric grew them for me to read by. Three hours in the dark, left alone, and they make a light.',
            'It is a cold light. The cold ones are true. The warm ones on the fen lead you somewhere and then go out.',
            'Plant enough and I could mark the whole path across. Nobody would follow a wrong light again.',
          ],
        },
        hint: 'Ask Ambrosine Peat, by the Wisp Fen, about a light that is nobody\'s',
      },
      { objective: { kind: 'trade', what: 'harvest:mooncap', count: 3 }, hint: 'Grow Mooncap in the Spore garden and harvest 3 beds (Gardening 30)' },
      {
        objective: {
          kind: 'talk', npc: 'spore-russula', lines: [
            'Three beds of them! Hold one up. There. It is only a light. I had forgotten that a light could be only that.',
            'But Hypha is still at the net. He will feel me take the old lamps down. You must deal with him first.',
          ],
        },
        hint: 'Show Brother Russula the mooncaps',
      },
      { objective: { kind: 'defeat', encounter: 'spore-mycelium' }, hint: 'Beat Netkeeper Hypha in the Thread Yard' },
      {
        objective: {
          kind: 'deliver', npc: 'spore-ambrosine', item: 'good:compost', count: 10, lines: [
            'That will hold them, even in the soft. Look back. You can see the whole way we came. I never have before.',
            'Now Fen. He leads the wisps the long way round, so that nobody can see where they go.',
          ],
        },
        hint: 'Bring Ambrosine Peat 10 Compost to bed the mooncaps along the fen path',
      },
      { objective: { kind: 'defeat', encounter: 'spore-wisps' }, hint: 'Beat Wisper Fen and let the wisps go their own way' },
      {
        objective: {
          kind: 'duel', area: 'spore',
          foe: {
            id: 'spore-wisp-road-duel',
            court: 'spore',
            name: 'False Lights',
            foeName: 'Lantern-Man Gant',
            foeElement: 'light',
            difficulty: 4,
            gimmick: 'spore-wisps',
            at: { x: 2120, y: 1365 },
            look: { body: 0x84664a, accent: 0xd9c27a, hat: 'straw', traits: ['lantern', 'pack', 'eyepatch'], eye: 0xffe2a8 },
            challenge: [
              'A warm light on the fen, a voice calling help — and in they wade. The Prince pays by the head.',
              'Short households, mostly. Saves the Bailiff a trip. You look short, friend. Follow my lantern.',
            ],
            beaten: ['Put it out, then! Put them all out! ...Mind the deep bit behind you. I am not a monster. Not entirely.'],
            coins: 75,
          },
        },
        hint: 'Catch Lantern-Man Gant hanging false lights at the fen\'s south edge',
      },
    ],
    complete: [
      'Every lamp on the bank is a mushroom now, and every mushroom is on nobody\'s side. Look at the low street.',
      'The wisps all lean north, she says. To the Glasshouse. So her Edric is there, and breathing. She is packing.',
      'A lamp should light a door, not watch it. Peace on your boards, friend. Keep to the lit side.',
    ],
    reward: { orbs: 7, coins: 75, also: ['seed:mooncap:3', 'good:leaf2:8', 'marks:10'] },
  },

  {
    id: 'spore-s-under-floor', area: 'spore', name: 'Under the Floor', giver: 'spore-corvin', skill: { id: 'gardening', at: 34 }, requires: { encounter: 'spore-decomposition' },
    offer: [
      'You beat Morel at her own pits. Then you have seen what comes down the barrow. Now look where it goes.',
      'Every thread in this bog runs one way, to the Mycelarium. Something down there hears it all and keeps it.',
      'Only there\'s one patch, by my shed, where the threads go round. Three foot across. Nothing in it but moss.',
    ],
    accept: [
      'It glows a bit. Ask Russula what it is. Talk soft. The floor listens. It has never once been listened TO.',
    ],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'spore-russula', lines: [
            'Moonmoss! It is not planted. It happens, where a Mooncap and a Puffling stand side by side in the dark.',
            'The net cannot hear through it. Lay enough on a floor and you could say "short" out loud. You could shout it.',
            'Lay it on the Mycelarium steps, and Rhizo, who writes down everything the floor hears, would hear nothing.',
          ],
        },
        hint: 'Ask Brother Russula about the moss the threads go round',
      },
      { objective: { kind: 'trade', what: 'cross', count: 1 }, hint: 'Leave a Mooncap and a Puffling side by side with an empty bed beside them, until something new comes up' },
      { objective: { kind: 'trade', what: 'harvest:moonmoss', count: 1 }, hint: 'Harvest the Moonmoss' },
      {
        objective: {
          kind: 'deliver', npc: 'spore-corvin', item: 'good:compost', count: 12, lines: [
            'That\'s the bed. I\'ll barrow it up there tonight. First thing I ever barrowed that I\'ve liked looking at.',
            'Hear that? No. Nor me. That\'s it working. Go on up. He won\'t know you\'re coming. First time in twenty years.',
          ],
        },
        hint: 'Bring Corvin Spade 12 Compost, to lay the moss on',
      },
      { objective: { kind: 'prince', prince: 'mycel' }, hint: 'Defeat Prince Mycel in the Mycelarium' },
      {
        objective: {
          kind: 'duel', area: 'spore',
          foe: {
            id: 'spore-under-floor-duel',
            court: 'spore',
            name: 'The Listener',
            foeName: 'Steward Rhizo',
            foeElement: 'psychic',
            difficulty: 4,
            gimmick: 'spore-mycelium',
            at: { x: 1300, y: 600 },
            look: { body: 0x3b2a3c, accent: 0x6effd2, hat: 'wizard', traits: ['book', 'glasses'], eye: 0x6effd2 },
            challenge: [
              'The Prince is down, and the net still hums. I hear it. I have always heard it. I wrote it all down.',
              'Every "short" whispered in this bog for twenty years is in my ledgers. Who do you think told the Scales?',
            ],
            beaten: ['Take the ledgers. Burn them. ...No — read them first. Read the names. Somebody should hear them once.'],
            coins: 75,
          },
        },
        hint: 'Face Steward Rhizo on the Mycelarium steps and silence the net\'s heart',
      },
    ],
    complete: [
      'The ledgers? Every whisper since the Prince came, and against each one, the basket it cost. Look at them.',
      'Edric Peat. Wat Mould\'s father. The Hobbes. All of them. We will read them out at the Scales. Every name.',
      'On the moss. Some of it\'s private. Rhizo kept a crate under his desk. The low street wants you to have it.',
    ],
    reward: { orbs: 7, coins: 95, crate: 'item-rare', also: ['seed:mooncap:2', 'seed:puffling:2', 'good:giantsap:1', 'marks:12'] },
  },
];
