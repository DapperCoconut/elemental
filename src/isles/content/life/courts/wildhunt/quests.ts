import type { QuestDef } from '../../../../IslesTypes';
import { HORN_TOWER, PENS, ROYAL_STAND } from './areaArt';
import {
  NPC_BURDOCK, NPC_FEWTRELL, NPC_GRIMBLE, NPC_MAB, NPC_OTTILIE, NPC_PIP, NPC_SORREL,
  Q_HOUND, Q_LASTRUN, Q_PENS, Q_RING,
} from './npcs';

/**
 * Four stories from the Wildhunt, all of them fished out of the Ford: a key to the Quarry Pens in the belly of the thing that steals
 * fish there; a wedding ring that has been swallowed twice; an old hound with a mantrap's bite in her paw, and the two men who would
 * finish the job; and the Last Run, stopped by what the river kept of everybody who ever ran for it.
 */

const AREA = 'wildhunt';
const FORD = 'caught:wildhunt-ford', SNATCHER = 'snatcher@life', TROUT = 'fish-antler-trout';

export const WILDHUNT_QUESTS: QuestDef[] = [
  {
    id: Q_PENS, area: AREA, name: 'The Open Pen', giver: NPC_BURDOCK,
    offer: [
      'My son\'s household is in that pen. Wren\'s in there. They run in the Last Run, when the season turns.',
      'There were two keys. The Warden wears one. He threw the other in the Ford, the night a family got out.',
      'Pip, the kennel boy, was there when he threw it. He sees everything, Pip, and nobody sees him.',
      'Will you ask him what became of it? I\'m too old to be seen asking.',
    ],
    accept: ['He\'s at the kennels, past the cottages. Don\'t let the Warden see you talking to him.'],
    stages: [
      {
        objective: {
          kind: 'talk', npc: NPC_PIP,
          lines: [
            'It never touched the bottom. Something came up under it. A big shadow, with a mouth like a bucket.',
            'Ottilie calls it a Snatcher. It takes things. Fish, mostly. Right off your line, when you\'ve nearly got them.',
            'You\'d need to bring some fish up anyway. The hounds bark at anyone near the pens, unless they\'re full.',
          ],
        },
        hint: 'Ask Pip Larrow at the kennels about the key in the Ford',
      },
      { objective: { kind: 'trade', what: FORD, count: 5 }, hint: 'Catch 5 fish in the Ford Pool, for the hounds' },
      {
        objective: {
          kind: 'talk', npc: NPC_OTTILIE,
          lines: [
            'You want the Snatcher? You don\'t cast for him. You catch something small, and you let him have it.',
            'When the big shadow comes for the fish on your line, stop reeling. Let it bite. Then reel, and mean it.',
            'You can see his trail in this water. Put your float near it, and he\'ll come sooner than he should.',
          ],
        },
        hint: 'Ask Ottilie Wade at the Ford how to catch a Snatcher',
      },
      { objective: { kind: 'trade', what: SNATCHER, count: 1 }, hint: 'Let the Snatcher take a fish off your line in the Ford Pool, then land it (Fishing 12)' },
      {
        objective: {
          kind: 'deliver', npc: NPC_PIP, item: TROUT, count: 2,
          lines: [
            'That\'s the key! It\'s got teeth marks. I\'ll do the back gate while he counts the front. He counts slow.',
            'And trout for the hounds. Ruff won\'t bark with his mouth full. Nobody would.',
            'He\'ll miss them at a hundred. Somebody should be standing there when he does.',
          ],
        },
        hint: 'Bring Pip Larrow the key and 2 Antler Trout for the hounds',
      },
      {
        objective: {
          kind: 'duel', area: AREA,
          foe: {
            id: 'wildhunt-the-open-pen-duel', court: AREA, name: 'Count of a Hundred',
            foeName: 'Pen-Warden Gallowglass', foeElement: 'bind', difficulty: 3, gimmick: '',
            at: { x: PENS.x + PENS.w / 2 + 40, y: PENS.y + PENS.h + 70 },
            look: { body: 0xa89a8a, accent: 0x2a2a22, hat: 'helmet', traits: ['lantern', 'tool'], size: 1.2, eye: 0xd8d8a0 },
            challenge: [
              'The back gate is OPEN. Quarry are counted, stranger. Every head, every night. I am one short.',
              'Bring her back or take her place. I have a spare cap. I always have a spare cap.',
            ],
            beaten: ['Short in the count... Write it down as the hounds, then. Everyone always believes the hounds.'],
            coins: 60,
          },
        },
        hint: 'Stop Pen-Warden Gallowglass at the front of the Quarry Pens',
      },
    ],
    complete: [
      'They came out the back, one at a time, Wren first. She still had the cap on. She wouldn\'t take it off.',
      'She said: "If I take it off they\'ll know I\'m not brave." I told her she could keep it. Take this. Please.',
    ],
    reward: { orbs: 6, coins: 40, also: ['keep:groundbait:4', 'good:oil2:4', 'xp:fishing:200'] },
  },
  {
    id: Q_RING, area: AREA, name: 'The Ring in the Pike', giver: NPC_OTTILIE,
    offer: [
      'When we came up short, Reeve Gildersleeve took Tobin\'s wedding ring "as a pledge against the weight".',
      'Then he threw it in my ford. "The river will keep it till you make weight." He laughed.',
      'There\'s an old pike in the pool that takes anything bright. If he took the ring, it\'s still in him.',
      'Catch him for me? I can\'t. I\'d just sit on the bank and shake.',
    ],
    accept: ['Fish the pool below the stones. He lies deep and fights like a stag. Bring him to me whole.'],
    stages: [
      { objective: { kind: 'fish', fish: 'fish-pike', count: 1 }, hint: 'Catch a Pike in the Ford Pool' },
      {
        objective: {
          kind: 'deliver', npc: NPC_OTTILIE, item: 'fish-pike', count: 1,
          lines: [
            'Look at the size of him. Hold him still. There... no. No ring. And there\'s a hole in him I didn\'t make.',
            'He\'s been robbed. That\'s a Snatcher\'s bite. It had the ring out of him, and half his dinner too.',
            'There\'s more than one in there now. Bring them to the bank with groundbait. It calls what they eat.',
          ],
        },
        hint: 'Bring the Pike to Ottilie Wade at the Ford',
      },
      { objective: { kind: 'trade', what: SNATCHER, count: 2 }, hint: 'Land 2 Snatchers in the Ford Pool. Throw Groundbait with B to bring fish for them' },
      {
        objective: {
          kind: 'talk', npc: NPC_FEWTRELL,
          lines: [
            'You have the Wade pledge? Out of the river? That is... irregular. I must enter it. I am obliged.',
            'The Reeve will want it back. He comes to the Ford at the Larder\'s closing to wash his hands.',
            'I have told you that by accident. I am a very careless clerk. Please go away now.',
          ],
        },
        hint: 'The second one had the ring. Show it to Ambrose Fewtrell at the Game Larder',
      },
      {
        objective: {
          kind: 'duel', area: AREA,
          foe: {
            id: 'wildhunt-ring-in-the-pike-duel', court: AREA, name: 'Pledge Forfeit',
            foeName: 'Reeve Gildersleeve', foeElement: 'fortune', difficulty: 3, gimmick: '',
            at: { x: 1600, y: 960 },
            look: { body: 0xd8b898, accent: 0x6a5a1a, hat: 'tophat', traits: ['book', 'satchel'], size: 1.15 },
            challenge: [
              'A pledge recovered before the weight is made is a pledge FORFEIT. To me. Hand over the ring.',
              'Gold does not belong on a hunter\'s finger. It belongs in a ledger. Mine has a lock.',
            ],
            beaten: ['My ledger... is wet. Strike the Wade household. Strike it all. I\'m going to lie down.'],
            coins: 60,
          },
        },
        hint: 'Face Reeve Gildersleeve at the Ford before he takes the ring',
      },
    ],
    complete: [
      'Tobin cried when I put it on his finger. Twenty-two years married and I\'ve never seen him cry.',
      'Then he fell in the ford trying to dance. I pulled him out. That\'s my job. Here, this is yours.',
    ],
    reward: { orbs: 6, coins: 45, also: ['keep:sweetbait:4', 'good:bigfin:1', 'stone:luck:1'] },
  },
  {
    id: Q_HOUND, area: AREA, name: 'Bramble Won\'t Hunt', giver: NPC_PIP, skill: { id: 'fishing', at: 28 },
    offer: [
      'Bramble ran in the last hunt. She caught up with a little boy in a cap, and then she just lay down by him.',
      'The boy got away. But she\'d put her foot in something, in the long grass. It shut on her. It\'s iron.',
      'I can\'t get it off. The Kennelmaster says a hound that won\'t run people is put down at dawn.',
      'It\'s one of Flint\'s mantraps. Grimble knows about traps. Will you ask him? He doesn\'t talk to boys.',
    ],
    accept: ['He\'s in the trees, north of the shop. Follow the smoke. I\'ll stay with her.'],
    stages: [
      {
        objective: {
          kind: 'deliver', npc: NPC_GRIMBLE, item: 'good:oil2', count: 6,
          lines: [
            'Shut on a dog, has it? That\'ll be rusted solid. Flint leaves them out all winter. Lazy, on top of the rest.',
            'Fish oil\'s the thing, and this is the good stuff. Work it in the hinge and it opens like a book.',
            'There\'s four more in the deer park. I\'ve oil enough for those as well. I\'ll go tonight. You tell Sorrel.',
          ],
        },
        hint: 'Bring Grimble Ash 6 Amber Oil. The fish of the Ford give it',
      },
      {
        objective: {
          kind: 'talk', npc: NPC_SORREL,
          lines: [
            'Open, all five of them? He\'ll know. He walks the run at dusk to see what\'s caught.',
            'He\'ll be coming in by the high seat. He always stops there to load. He likes them to hear him load.',
          ],
        },
        hint: 'Tell Sorrel Hartley at the park gate that the mantraps are open',
      },
      {
        objective: {
          kind: 'duel', area: AREA,
          foe: {
            id: 'wildhunt-mantraps-duel', court: AREA, name: 'Load and Present',
            foeName: 'Verderer Flint', foeElement: 'gunpowder', difficulty: 4, gimmick: '',
            at: { x: 1180, y: 1360 },
            look: { body: 0xc8a486, accent: 0x2a4a2a, hat: 'tricorn', traits: ['pack', 'scarf'], size: 1.1 },
            challenge: [
              'My traps are OPEN. And they smell of fish. Somebody\'s been helping the quarry cheat.',
              'Powder, ball, wadding. You\'ll do for the bag. The Prince pays by the head.',
            ],
            beaten: ['Misfire. Misfire. Every one... I\'m going home. I\'m taking the long way, round the traps.'],
            coins: 60,
          },
        },
        hint: 'Face Verderer Flint by the high seat in the deer park',
      },
      {
        objective: {
          kind: 'talk', npc: NPC_MAB,
          lines: [
            'Off, is it? Good. That wants binding, and there\'s only one thing binds a hound\'s paw. Snatcher skin.',
            'Not a thin one. One that\'s eaten well. Let it have a fish, and another, before you bring it in.',
            'The skin gives when she walks and holds when she doesn\'t. I liked that dog before I liked most people.',
          ],
        },
        hint: 'Ask Mab Cleaver at the Long Hall what to do for Bramble\'s paw',
      },
      { objective: { kind: 'trade', what: SNATCHER, count: 2 }, hint: 'Land 2 more Snatchers in the Ford Pool. They pull harder now, with full bellies' },
      {
        objective: {
          kind: 'deliver', npc: NPC_MAB, item: 'good:bigfin', count: 1,
          lines: [
            'That\'s the one. Hold the end. There. She\'ll walk on that in an hour and forget it by Tuesday.',
            'And tell Ironsides, if he asks, that I\'ve never seen you. He\'s on his way down there with a chain.',
          ],
        },
        hint: 'Bring Mab Cleaver a Snatcher Fin',
      },
      {
        objective: {
          kind: 'duel', area: AREA,
          foe: {
            id: 'wildhunt-bramble-wont-hunt-duel', court: AREA, name: 'At Dawn',
            foeName: 'Kennelmaster Ironsides', foeElement: 'metal', difficulty: 3, gimmick: '',
            at: { x: 560, y: 1140 },
            look: { body: 0x9a7a62, accent: 0x3a3e44, hat: 'cap', traits: ['tool', 'eyepatch'], size: 1.3, hand: 0x2a2a2a },
            challenge: [
              'A bandage on a cull. Lovely. Out of the way. A hound that won\'t run quarry is a hound that will run off.',
              'I\'ve a chain for her and a chain for you. Choose which end you want.',
            ],
            beaten: ['Keep the soft cur. Keep the lot of them. They never loved me anyway. I fed them every day.'],
            coins: 60,
          },
        },
        hint: 'Stand between Kennelmaster Ironsides and Bramble at the kennels',
      },
    ],
    complete: [
      'Bramble got up! She walked all the way to my cot and then flopped. She\'s a good girl. She smells of fish.',
      'I don\'t know what I\'d have done. I do know. Nothing. Thank you. I\'ve only got this, but it\'s yours.',
    ],
    reward: { orbs: 7, coins: 50, potions: ['speed:b'], also: ['good:oil2:8', 'keep:sweetbait:4', 'marks:6'] },
  },
  {
    id: Q_LASTRUN, area: AREA, name: 'The Last Run', giver: NPC_SORREL, skill: { id: 'fishing', at: 32 },
    requires: { questDone: Q_PENS },
    offer: [
      'The Burdocks got out. Good. But the season turns in three days and the Last Run will still be called.',
      'I\'ve counted four hundred through that gate. Some of them ran for the water, and were never found.',
      'The Prince says the river had them. I let my own sister through. I\'d like to know what the river has.',
      'You\'re the only one I know who can open a Snatcher. Will you look?',
    ],
    accept: [
      'The old fat ones, mind. The ones that have been in there for years.',
      'Antlers don\'t rot. If there are caps in them, I want to see the caps.',
    ],
    stages: [
      { objective: { kind: 'trade', what: SNATCHER, count: 3 }, hint: 'Land 3 Snatchers in the Ford Pool, and see what is in them' },
      {
        objective: {
          kind: 'talk', npc: NPC_OTTILIE,
          lines: [
            'Nineteen caps. And every one of them untied. Look at the strings. A hound doesn\'t untie a string.',
            'They took them off. They got to the water, and took them off, and swam. I\'d have pulled them out if not.',
            'They got away, love. All this time, he\'s been telling people the river had them. And they got AWAY.',
          ],
        },
        hint: 'Show Ottilie Wade the antler caps that were in them',
      },
      {
        objective: {
          kind: 'talk', npc: NPC_FEWTRELL,
          lines: [
            'There are names in these. In the lining. I sewed them in. I was told it was for the laundry.',
            'Nineteen that I wrote down as caught. Then the tally is wrong. The tally has never been WRONG.',
            'If one household hears this, the rest will run for the river. And nobody will come when that horn is blown.',
          ],
        },
        hint: 'Have Ambrose Fewtrell at the Game Larder read the names in the caps',
      },
      {
        objective: { kind: 'visit', area: AREA, at: { x: HORN_TOWER.x, y: HORN_TOWER.y + 40 }, r: 70, label: 'The horn\'s lanyard' },
        hint: 'Cut the great horn\'s lanyard at Halloo\'s tower on the north road',
      },
      { objective: { kind: 'trade', what: FORD, count: 4 }, hint: 'Catch 4 fish in the Ford Pool. Tonight the households eat before they go' },
      {
        objective: { kind: 'visit', area: AREA, at: { x: ROYAL_STAND.x - 70, y: ROYAL_STAND.y + 60 }, r: 70, label: 'The Empress\'s pennant' },
        hint: 'Cross the Ford and pull down the pennant on the Empress\'s hunting stand',
      },
      { objective: { kind: 'prince', prince: 'fang' }, hint: 'The horn is silent. Face Prince Fang at Fangholt' },
    ],
    complete: [
      'No horn. No hunt. No Last Run. I stood at the gate all night with nobody to count.',
      'One of those caps had my sister\'s name in it. She\'s out there. She\'ll be forty now. She hated that cap.',
      'Here. The prize crate for the best runner. Nobody ever claimed it. They were too busy getting away.',
    ],
    reward: { orbs: 9, coins: 100, crate: 'treasure-rare', also: ['good:bigfin:3', 'stone:yield:1', 'marks:12'] },
  },
];
