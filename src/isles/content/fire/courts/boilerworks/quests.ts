import type { EncounterDef, QuestDef } from '../../../../IslesTypes';
import { ENC_CONVEYOR, ENC_OVERPRESSURE } from './encounters';
import {
  NPC_AMBROSE, NPC_CRANKSHAW, NPC_DAGNY, NPC_IDA, NPC_NAN, NPC_PIP, NPC_WENDEL,
  Q_GAUGE, Q_MEETING, Q_SUPPER, Q_WHISTLE,
} from './npcs';

/**
 * The Boilerworks' quests, out of the steam harbour: a drowned ship's gauge that reads truer than the Prince's, a meeting held in half a wreck,
 * forty suppers that came in by sea, and the whistle that stops the yard.
 */

const AREA = 'boilerworks';

// ── Who stands in the way ──────────────────────────────────────────────

const VERDY: EncounterDef = {
  id: 'boilerworks-old-thumper-duel', court: 'boilerworks', name: 'Mineral Rights', foeName: 'Scrap-Agent Verdy',
  foeElement: 'copper', difficulty: 2, gimmick: '',
  at: { x: 1000, y: 890 },
  look: { body: 0x8ab09a, accent: 0x7a4a22, hat: 'cap', traits: ['satchel', 'glasses'], size: 1 },
  challenge: [
    'A gauge, off a wreck, out of a company harbour. The company owns down. All the way down.',
    'Hand it over, or I\'ll have you melted for the buttons.',
  ],
  beaten: ['All the way down, except the bit you\'re standing on. Understood.'],
  coins: 40,
};

const TULL: EncounterDef = {
  id: 'boilerworks-grease-run-duel',
  court: 'boilerworks',
  name: 'Ears on the Gate',
  foeName: 'Earwig Tull',
  foeElement: 'shadow',
  difficulty: 2,
  gimmick: '',
  at: { x: 2150, y: 1450 },
  look: { body: 0x6a5a50, accent: 0x1c1a1e, hat: 'beanie', traits: ['mask', 'satchel'], size: 0.95 },
  challenge: [
    'Scrap\'s been singing. Quietly, but singing. The same night as a note from Pip? Funny, that.',
    'Crankshaw pays a mark a name. Forty names in that hull. Move, runner.',
  ],
  beaten: ['I heard nothing. I saw nothing. ...Crankshaw\'s not getting a single name.'],
  coins: 40,
};

const CLATT: EncounterDef = {
  id: 'boilerworks-ring-early-duel',
  court: 'boilerworks',
  name: 'Rise and Shine',
  foeName: 'Knocker-Up Clatt',
  foeElement: 'sound',
  difficulty: 2,
  gimmick: '',
  at: { x: 1610, y: 1360 },
  look: { body: 0xb89878, accent: 0x4a3a2a, hat: 'cap', traits: ['tool', 'scarf'], size: 0.9 },
  challenge: [
    'The bell rang early, so the overseer says I knock early. Rattle on every shutter till they\'re up.',
    'Stand aside, or I\'ll rattle you awake too. Permanently.',
  ],
  beaten: ['Fine. Let them snore. My ears could use the hour as well.'],
  coins: 40,
};

const TALLY: EncounterDef = {
  id: 'boilerworks-bream-supper-duel',
  court: 'boilerworks',
  name: 'Company Property',
  foeName: 'Storeman Tally',
  foeElement: 'fortune',
  difficulty: 2,
  gimmick: '',
  at: { x: 2000, y: 1330 },
  look: { body: 0xd0b090, accent: 0x6a5a20, hat: 'tophat', traits: ['book', 'glasses'], size: 1 },
  challenge: [
    'One pig, landed at a company quay. That\'s a pig owed, plus pot rent, plus the salt. Plus interest.',
    'Pay it in coin or I take it out of you. The Store always collects.',
  ],
  beaten: ['Entered as... a loss. Spilled in transit. The pig is yours. Today.'],
  coins: 40,
};

export const BOILERWORKS_QUESTS: QuestDef[] = [
  // ── 1. The first wreck ──────────────────────────────────────────────
  {
    id: Q_GAUGE, area: AREA, name: 'A True Reading', giver: NPC_DAGNY,
    offer: [
      'Put your hand near that water. Warm, isn\'t it? That\'s boiler water. It was cooler last month.',
      'But every gauge on the yard says the boilers are running easy. So either the sea is lying or the brass is.',
      'There\'s a wreck just off the isle. Ships\' gauges, nobody\'s fixed those. Winch me up an honest one.',
    ],
    accept: [
      'The quay\'s on the south side. Cast off, come alongside her, and winch. When the strain goes red, let go a bit.',
      'I\'d go myself, but I\'ve been down four times today and my ears are still at the bottom.',
    ],
    stages: [
      { objective: { kind: 'trade', what: 'wreck@fire', count: 1 }, hint: 'Cast off from the steam harbour and winch up the wreck off Brandmark' },
      {
        objective: {
          kind: 'deliver', npc: NPC_WENDEL, item: 'good:scrapiron', count: 2, lines: [
            'A ship\'s gauge, bolted to half a bulkhead. Let\'s put her on the main and see what she says.',
            'She says a third higher than ours. A third higher. He\'s had every needle on this yard bent.',
            'And Kessel\'s boiler takes the worst of it. Get yourself a decent winch. We\'ll need more iron.',
          ],
        },
        hint: 'Show 2 Ship\'s Iron to Wendel Coke by the Great Boiler',
      },
      { objective: { kind: 'trade', what: 'craft:winch', count: 1 }, hint: 'Make a Rope Winch at any workbench (8 Driftwood, 4 Ship\'s Iron, all from the sea)' },
      { objective: { kind: 'duel', area: AREA, foe: VERDY }, hint: 'Stop Scrap-Agent Verdy from taking the true gauge (yard below the Great Boiler)' },
      {
        objective: {
          kind: 'talk', npc: NPC_WENDEL, lines: [
            'Patched the heart with ship\'s iron. It\'ll hold while somebody vents it. Somebody quick.',
            'Kessel won\'t thank you. Kessel thinks the pressure is love. Forty years in there, I thought so too.',
          ],
        },
        hint: 'Tell Wendel Coke the gauge is safe',
      },
      { objective: { kind: 'defeat', encounter: ENC_OVERPRESSURE }, hint: 'Vent Kessel the Boiler-Heart (Overpressure)' },
    ],
    complete: [
      'Harbour\'s cooling already. I can keep my hand in it and say a whole sentence.',
      'You saved a boiler and somebody inside it. Not many can say that.',
      'Come back for that wreck. The tide fills her again every hour. I don\'t ask who with.',
    ],
    reward: { orbs: 5, coins: 50, also: ['part:wood:6', 'good:scrapiron:4'] },
  },

  // ── 2. The meeting ──────────────────────────────────────────────────
  {
    id: Q_MEETING, area: AREA, name: 'The Night Meeting', giver: NPC_PIP,
    offer: [
      'Psst. Ida needs a message carried, and I\'ve got grease to fetch, and I can\'t do both.',
      'Can you take her this note? She\'s round the back of the end bunkhouse. Don\'t read it. It says "the hull".',
    ],
    accept: ['Thanks! Don\'t let Crankshaw see you, nor his earwigs! They see everything! Except under the gantries.'],
    stages: [
      {
        objective: {
          kind: 'talk', npc: NPC_IDA, lines: [
            'A note from Pip? ...Right. Tonight, then.',
            'Forty of us, inside that half a ship on the slip. Crankshaw counts the yard nightly. Never the scrap.',
            'But I want the other isles to know. Take a cargo out, any cargo. There\'s a letter at the bottom of the crate.',
          ],
        },
        hint: 'Take Pip\'s note to Ida Gasket behind the end bunkhouse',
      },
      { objective: { kind: 'trade', what: 'cargo', count: 1 }, hint: 'Take a cargo from the quay and land it where it is going (Seafaring 3)' },
      { objective: { kind: 'trade', what: 'wreck', count: 2 }, hint: 'Winch up 2 wrecks, so the hull has boards on both sides' },
      {
        objective: {
          kind: 'deliver', npc: NPC_IDA, item: 'good:driftwood', count: 6, lines: [
            'That shuts her in. Forty people in there and from here it\'s firewood.',
            'Here\'s the trouble. Earwig Tull\'s been leaning on that bunkhouse all evening, not smoking. Tull always smokes.',
          ],
        },
        hint: 'Bring Ida Gasket 6 Driftwood for the hull',
      },
      { objective: { kind: 'duel', area: AREA, foe: TULL }, hint: 'Stop Earwig Tull before the meeting gets to Crankshaw (behind the bunkhouses)' },
    ],
    complete: [
      'You sat on Earwig Tull? Ida says forty people sang in there, and somebody put a foot through the floor.',
      'And a letter came BACK. From another isle! It just says "us too". Ida read it out four times.',
      'Here, grease money. That\'s what we call it. Don\'t tell anyone what it\'s really for.',
    ],
    reward: { orbs: 5, coins: 50, also: ['keep:patch:3', 'stone:fast:1'] },
  },

  // ── 3. Supper ───────────────────────────────────────────────────────
  {
    id: Q_SUPPER, area: AREA, name: 'Company Property', giver: NPC_NAN,
    requires: { questDone: Q_GAUGE }, skill: { id: 'seafaring', at: 12 },
    offer: [
      'The Company Store sells me boiled water and calls it soup. Forty mouths, and I\'ve got boiled water.',
      'My sister sent a barge. Flour, onions, a whole salt pig. It came in past the light, and something ATE it.',
      'Round thing. Big as a bunkhouse. It looked at me. I know what I saw.',
    ],
    accept: [
      'That\'s my barge in there. Go and knock it out. Gently, if there\'s onions.',
    ],
    stages: [
      { objective: { kind: 'trade', what: 'gulper', count: 2 }, hint: 'Burst 2 Gulpers at sea with the ship\'s guns. Nan\'s barge is in one of them' },
      {
        objective: {
          kind: 'deliver', npc: NPC_NAN, item: 'good:sea1', count: 6, lines: [
            'Onions! Flour, wet, but it was going to be. And salt, off the hull. Scrape it in, all of it.',
            'Now I need the boilers hot and the lot of them asleep, or they\'ll have it raw. Ambrose owes me an hour.',
          ],
        },
        hint: 'Bring Nan Rivet 6 Barnacle Salt (off wrecks and out of Gulpers)',
      },
      {
        objective: {
          kind: 'talk', npc: NPC_AMBROSE, lines: [
            'She wants the shift bell an hour early? I\'ve wanted to ring that bell an hour early for nine thousand bells.',
            'The morning shift goes off, the night shift gets an hour in bed, and nobody knows why it smells of onions.',
            'There. Hear that? Rang clean. But that\'s Clatt\'s rattle. Crankshaw\'s knocker-up, come to drag them out again.',
          ],
        },
        hint: 'Ask Ambrose Toll, at the bell tower, for an hour',
      },
      { objective: { kind: 'duel', area: AREA, foe: CLATT }, hint: 'Stop Knocker-Up Clatt from rattling the night shift awake (by the bunkhouses)' },
      { objective: { kind: 'trade', what: 'cargo', count: 2 }, hint: 'Land 2 cargoes, to pay for a second pot before anybody asks' },
      { objective: { kind: 'duel', area: AREA, foe: TALLY }, hint: 'Run Storeman Tally off before the Store takes the supper (outside the bunkhouses)' },
    ],
    complete: [
      'Tally ran off with a hat in one hand and a ledger in the other. I watched from the window.',
      'Forty people asleep, and then forty people eating. I may cry into it. Adds salt.',
      'This was in the pig. I don\'t know why it was in the pig. My sister is a very private person.',
    ],
    reward: { orbs: 6, coins: 70, potions: ['clock:b'], crate: 'item-rare', also: ['good:ambergris:1', 'stone:luck:1'] },
  },

  // ── 4. The whistle ──────────────────────────────────────────────────
  {
    id: Q_WHISTLE, area: AREA, name: 'Blow the Whistle', giver: NPC_IDA,
    requires: { questDone: Q_MEETING },
    offer: [
      'Forty hands said yes. The plan\'s simple: the Great Boiler\'s whistle is the strike signal.',
      'One long blast and every belt, hammer and valve on the yard stops. All at once. He can\'t mark us all.',
      'Two things in the way. Brindle reports every name he hears. And Crankshaw has the whistle key.',
    ],
    accept: [
      'Put Brindle on his own belt so he can\'t run tattling. Then lean on Crankshaw. He\'s a coward with a book.',
    ],
    stages: [
      { objective: { kind: 'defeat', encounter: ENC_CONVEYOR }, hint: 'Beat Foreman Brindle on the Conveyor Floor' },
      {
        objective: {
          kind: 'talk', npc: NPC_CRANKSHAW, lines: [
            'The whistle key? Absolutely not. It is company property and I am the company\'s eyes.',
            '...Brindle is where? On his own belt? Going backwards?',
            'Take it. It won\'t help you. The Prince threw the whistle in the harbour mouth. There will be no page about this.',
          ],
        },
        hint: 'Get the whistle key from Overseer Crankshaw',
      },
      { objective: { kind: 'trade', what: 'wreck', count: 1 }, hint: 'Winch up one more wreck. Any ship of that size had a whistle' },
      {
        objective: {
          kind: 'deliver', npc: NPC_WENDEL, item: 'good:scrapiron', count: 6, lines: [
            'That\'s no whistle, that\'s a foghorn. Off a four-master. It\'ll take the whole boiler to blow it.',
            'Good. Bolt it on. Stand there. No, further. Have you got the key? Then it\'s your hand on it, not mine.',
            'Listen. There go the hammers. There go the belts. I have never, in forty years, heard a bird on this yard.',
          ],
        },
        hint: 'Take the key, the whistle and 6 Ship\'s Iron to Wendel Coke at the Great Boiler',
      },
      { objective: { kind: 'prince', prince: 'gauge' }, hint: 'The yard has stopped. Face Prince Gauge at his control tower' },
    ],
    complete: [
      'You should have seen him come down off that tower. Red as his own gauge.',
      'The yard\'s ours now. Not the King\'s, not the Prince\'s. Ours. Thank you, stoker.',
    ],
    reward: { orbs: 7, coins: 80, crate: 'treasure-rare', also: ['part:scrap:8', 'marks:5'] },
  },
];
