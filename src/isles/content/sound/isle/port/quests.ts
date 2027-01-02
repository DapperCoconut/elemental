import type { QuestDef } from '../../../../IslesTypes';

/**
 * Carillon Quay's five quests, and the isle's long one. The first is the isle's welcome in disguise — you are given a Part
 * at the customs house and shown what singing anything else costs. The second sends you out on the
 * east jetty to fish for a supper and the Harmony Potion that goes with it. The rest are small stories about a town that may only sing one
 * note each: a bell cast in the wrong key, a song folded into a hymn sheet, and one wrong bell rung
 * from the tower in the middle of the Hour.
 *
 * Every quest ends in a fight with one of the Maestro's servants on the Quay. Their elements are
 * all different: sound, silence, metal, paper, Time. The long one, Somebody Calling, goes round four of the six courts and the sea.
 */
export const CARILLON_QUESTS: QuestDef[] = [
  // ── 1. Given a Part ───────────────────────────────────────────────
  {
    id: 'carillon-given-a-part', area: 'carillon', name: 'Given a Part', giver: 'carillon-dock',
    offer: [
      'Every sailor who lands gets a Part. One note on a brass reed. You sing it at the Hours, and nothing else.',
      'If you sing anything else, the Tuners take the voice. Up the hill, into the Organ. For good.',
      'Go to the customs house before they come and find you. Wren is at the counter. She is not the worst of them.',
    ],
    accept: [
      'The grey house with the red door, by the landing. There is a queue rail. Stand behind it. Do not hum.',
    ],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'carillon-customs',
          lines: [
            'Name? Never mind. Your Part. — Here. Pin it at the collar. ...Look at it. Go on, look.',
            'It is blank. I did not stamp it. I have stamped four hundred and I did not stamp yours. My hand stopped.',
            'Vespers is soon. Stand on the singing-mark under the tower and sing what you like. Or do not. I am busy.',
          ],
        },
        hint: 'Collect your Part from Wren Quaver at the Tuners\' customs house',
      },
      {
        objective: { kind: 'visit', area: 'carillon', at: { x: 1560, y: 1130 }, r: 90, label: 'The singing-mark' },
        hint: 'Stand on the singing-mark under the carillon tower at the Hour',
      },
      {
        objective: {
          kind: 'duel', area: 'carillon',
          foe: {
            id: 'carillon-given-a-part-duel', court: 'carillon', name: 'Off the Score',
            foeName: 'Tuner Semitone', foeElement: 'sound', difficulty: 4, hpMult: 1,
            gimmick: '', at: { x: 1400, y: 1180 }, coins: 90,
            look: { body: 0xb8a890, accent: 0x8a2a2e, hat: 'bandmaster', traits: ['tool', 'glasses'], size: 1.15, eye: 0xe0c070 },
            challenge: [
              'That was not a note. That was not any note. Where is your reed? — Blank. Blank! Who gave you a blank?',
              'Never mind. I have a fork. I strike it, I listen, and I take what is out of tune. Hold still.',
              'It does not hurt. You will hear it at Compline for ever. Everybody says it is quite beautiful.',
            ],
            beaten: ['My fork is bent. It hums flat. ...Keep your note, then. Sing it where I cannot hear it.'],
          },
        },
        hint: 'Tuner Semitone heard you sing off the Score — stand your ground',
      },
    ],
    complete: [
      'You sang on the mark at the Hour, and Semitone went up the hill with a bent fork. On your first day!',
      'Now you know what a note costs here. Six first chairs keep the Score, up those three roads. North is gentlest.',
      'Take this. It is the fine they would have charged me for listening. I would rather it went to you.',
    ],
    reward: { orbs: 10, coins: 60 },
  },

  // ── 2. Supper Between the Hours ───────────────────────────────────
  {
    id: 'carillon-supper', area: 'carillon', name: 'Supper Between the Hours', giver: 'carillon-tackle',
    offer: [
      'My mother has not eaten at a table with me in eleven years. Not since they took her voice.',
      'Eating together is talk, the wardens say. Talk is noise. The muted eat alone, at the window.',
      'Two who share a Harmony Potion keep time without a word. I want to pour her one, over supper. Will you fish for it?',
    ],
    accept: [
      'Two Chimefish for the potion and a Cod for the pot. Off the east jetty. Press E at the water.',
      'Bring them here. I brew it, you take it to Mother. A warden watches me; nobody watches you. The white ribbon.',
    ],
    stages: [
      {
        objective: { kind: 'fish', fish: 'fish-chimefish', count: 2 },
        hint: 'Catch 2 Chimefish off the east jetty or the landing',
      },
      {
        objective: {
          kind: 'deliver', npc: 'carillon-tackle', item: 'fish-cod', count: 1,
          lines: [
            'A Cod. That is supper. I will have it in the pot with an onion before the tower rings.',
            'And your Chimefish — I can hear them from here. Two make a Lesser Harmony. Ask me to brew it, and I will light the burner.',
          ],
        },
        hint: 'Catch a Cod off the east jetty and bring it to Abel Fathom at the Singing Line',
      },
      {
        objective: { kind: 'brew', potion: 'harmony' },
        hint: 'Have Abel Fathom brew a Harmony Potion (2 Chimefish makes a Lesser one)',
      },
      {
        objective: {
          kind: 'deliver', npc: 'carillon-hester', item: 'potion-harmony', count: 1,
          lines: [
            '(She holds the bottle to the lamp, then looks at you, and puts both hands flat on her heart.)',
            '(She signs: a table, two cups, a son. She sets the cups down very slowly so they do not clink.)',
            '(Then she stops, and points out of the window. A lantern, earmuffs, a book. A warden.)',
          ],
        },
        hint: 'Bring the Harmony Potion to Hester Fathom, the house with the white ribbon',
      },
      {
        objective: {
          kind: 'duel', area: 'carillon',
          foe: {
            id: 'carillon-supper-duel', court: 'carillon', name: 'Noise After Compline',
            foeName: 'Warden Ambrose Lull', foeElement: 'silence', difficulty: 4, hpMult: 1,
            gimmick: '', at: { x: 2330, y: 1060 }, coins: 95,
            look: { body: 0xb0a8a0, accent: 0x5a5a6a, hat: 'earmuffs', traits: ['lantern', 'book'], size: 1.1, eye: 0xd8e0f0 },
            challenge: [
              'Two places laid. After Compline. At a muted woman\'s table. That is a gathering. A gathering is noise.',
              'I have the fine written already. Look. Ten silver, and the son to the Quiet House for a week.',
              'Do not raise your voice. Nobody raises their voice to me. Then again, nobody raises their voice at all.',
            ],
            beaten: ['...My lantern is out. Fine. Eat your supper. I heard nothing. I never hear anything. That is the job.'],
          },
        },
        hint: 'Warden Lull is outside Hester\'s door with his fine-book — send him off',
      },
    ],
    complete: [
      'We drank it, and ate, at the table. She signed the whole time and I never once lost a word. Like when I was small.',
      'Fisher\'s pay, and a Harmony Potion of your own. Come to supper. Any night. We will be very, very quiet. Probably.',
    ],
    reward: { orbs: 11, coins: 70, potions: ['harmony:l'] },
  },

  // ── 3. The Note Not in the Score ──────────────────────────────────
  {
    id: 'carillon-wrong-note', area: 'carillon', name: 'The Note Not in the Score', giver: 'carillon-founder',
    requires: { questDone: 'carillon-given-a-part' },
    offer: [
      'Forty years I have cast bells in the Score\'s keys. And I have always wanted to cast one note that is not.',
      'Not a famous note. Just one between two others. The note my father whistled at the furnace.',
      'I cannot use Tuner metal. They count it. But there are bells at the bottom of the sea, one for every ship.',
      'Nobody counts those. And the salt has been at them for years. There is not one left in tune.',
    ],
    accept: [
      'Any wreck off Choirholm. A ship keeps her bell to the last. It will be the thing that is heavy and sulking.',
    ],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'carillon-dock',
          lines: [
            'For Ada? Then you want the east side, past the bell roads. They all went down there, keeping quiet in the fog.',
            'You cannot hear a ship that has felt on her bell. Nor can the other ship. I have said so, in writing. I was fined.',
          ],
        },
        hint: 'Ask Ottilie Brasswick, by the landing, where the ships went down',
      },
      { objective: { kind: 'trade', what: 'wreck@sound', count: 1 }, hint: 'Put to sea and strip a wreck off Choirholm, for her bell' },
      {
        objective: {
          kind: 'talk', npc: 'carillon-founder',
          lines: [
            'That is the Patient Annie\'s bell. I cast that. In it goes. Ship\'s bronze, sea-cured. It pours like honey. There.',
            'An hour to cool. — Now. Listen. — There. That note. It is not in the Score. It is my father\'s.',
            'And there he is: the Assayer, down from the Brass Court with his fork. He heard it from the road.',
          ],
        },
        hint: 'Bring the ship\'s bell to Mother Clapperton at the casting pit',
      },
      {
        objective: {
          kind: 'duel', area: 'carillon',
          foe: {
            id: 'carillon-wrong-note-duel', court: 'carillon', name: 'Assay of the Bell',
            foeName: 'Assayer Ostin Forke', foeElement: 'metal', difficulty: 4, hpMult: 1.05,
            gimmick: '', at: { x: 830, y: 1010 }, coins: 100,
            look: { body: 0x9a8a78, accent: 0xd8b048, hat: 'helmet', traits: ['tool', 'apron', 'glasses'], size: 1.25, eye: 0xf8e090 },
            challenge: [
              'Clapperton. I strike my fork. I strike your bell. They do not agree. One of them is wrong. Not my fork.',
              'A bell off the Score is a lie told in bronze. I break lies. I have a hammer for it.',
              'Out of my way, visitor. Or I will strike you, and listen, and find out what key you are in.',
            ],
            beaten: ['My fork — in the pit. It is melting into her bell. ...Then it agrees with her now. Damn it.'],
          },
        },
        hint: 'Assayer Forke has come to smash the bell — stop him',
      },
    ],
    complete: [
      'He went up the north road holding his ear. And the bell is whole. A wrong bell, on Choirholm. Mine.',
      'I will hang it in the yard where the wind can find it. Take this for the metal. Founder\'s rates. Generous.',
    ],
    reward: { orbs: 12, coins: 90 },
  },

  // ── 4. Fair Copy ──────────────────────────────────────────────────
  {
    id: 'carillon-fair-copy', area: 'carillon', name: 'Fair Copy', giver: 'carillon-hymnal',
    requires: { questDone: 'carillon-given-a-part' },
    offer: [
      'There was a song they sang in the market here. Not the Score. Lark Halloway\'s song. You will have seen her.',
      'When the Tuners took her voice, they tore her songbook up on the quay. The wind took the pages.',
      'And people stood on them. Accidentally. Until the Tuners had gone. I have known who for eleven years.',
    ],
    accept: [
      'Start with Marta at the bakery. I have never seen anyone stand so still on one foot.',
    ],
    stages: [
      {
        objective: {
          kind: 'talk', npc: 'carillon-baker',
          lines: [
            'A page? What page? …It is under the big tin. I have lined it with a page for eleven years. It is a bit buttery.',
            'Every loaf on this Quay has been baked on the second verse. Nobody said a word. A man cried over a cob once.',
            'Hester has one. Her boy carried it home in his boot.',
          ],
        },
        hint: 'Ask Marta Leaven at the Rising Loaf about a page of the market song',
      },
      {
        objective: {
          kind: 'talk', npc: 'carillon-hester',
          lines: [
            '(She goes to the clock, opens the back, and takes out a page folded very small. The clock starts.)',
            '(She signs: eleven years it has been ten past four in here. It was worth it. Now I shall know when he is late.)',
            '(She points toward the customs house, at a window, and mimes somebody sitting very straight.) One more. Her.',
          ],
        },
        hint: 'Ask Hester Fathom, at the house with the white ribbon',
      },
      {
        objective: {
          kind: 'talk', npc: 'carillon-customs',
          lines: [
            'I have no idea what you mean. I work for the Tuners. I was standing there in the uniform. Everybody saw me.',
            '…Everybody saw me drop my glove. Nobody saw what I picked up with it. It is in the ledger, under "Lost Property".',
            'I have read it every night. I do not hum it. I want that understood. Sign here. No. Do not sign here.',
          ],
        },
        hint: 'Ask Wren Quaver at the customs house, and be tactful',
      },
      {
        objective: {
          kind: 'talk', npc: 'carillon-hymnal',
          lines: [
            'All three verses. Look at her hand. The notes lean forward, like they are running for a boat. This one is buttery.',
            'Set in type, inked, pulled. One sheet of the Score, folded — and the market song inside it. There.',
            'And there is a black coat coming down the stair with a red pen. A Corrector. Somebody told.',
          ],
        },
        hint: 'Bring the pages to Pim Staveley at the hymn-sheet stall',
      },
      {
        objective: {
          kind: 'duel', area: 'carillon',
          foe: {
            id: 'carillon-fair-copy-duel', court: 'carillon', name: 'Erratum',
            foeName: 'Corrector Prudence Erratum', foeElement: 'paper', difficulty: 5, hpMult: 0.95,
            gimmick: '', at: { x: 1720, y: 900 }, coins: 105,
            look: { body: 0xd0c0a8, accent: 0x1c1a24, hat: 'tophat', traits: ['book', 'glasses', 'scarf'], size: 1.0, eye: 0xc83a3a },
            challenge: [
              'A hymn sheet. Licensed. And folded inside it — an erratum. Forty bars of erratum, in a muted woman\'s hand.',
              'I correct errata. With this. The red pen. One line, and the song is not wrong any more. It is gone.',
              'Hand me the sheets, printer. And you, visitor — stand aside, or be struck through yourself.',
            ],
            beaten: ['My pen is dry. ...Fine. Let it stand. It is only a song. ...It is a good song. I hate that.'],
          },
        },
        hint: 'Corrector Erratum is at the stall with her red pen — keep her off the sheets',
      },
    ],
    complete: [
      'She went off up the north road with a dry pen and a sheet of the market song in her pocket. I saw her take it.',
      'Every hymn sheet I sell has it folded inside now. The Score on the front. Lark\'s song on the back.',
      'Here. Printer\'s wages. And the first fair copy — give it to Lark, if you see her. She will want to hold it.',
    ],
    reward: { orbs: 12, coins: 80 },
  },

  // ── 5. Ring the Changes ───────────────────────────────────────────
  {
    id: 'carillon-ring-the-changes', area: 'carillon', name: 'Ring the Changes', giver: 'carillon-ringer',
    requires: { princesOfIsle: 'sound', count: 2 },
    offer: [
      'Fifty years I have rung the same peal at the same second. And for fifty years, one bell has rung wrong.',
      'The old buoy at the end of the east jetty. Cast before the Score. Its note is not in it. Nobody fixed it.',
      'I want to ring that note from the tower. Once. At Vespers, in the middle of the Score. Go and listen to it.',
    ],
    accept: [
      'Out to the end of the east jetty. Wait for a swell. Listen. Then come and hum it to me — quietly.',
    ],
    stages: [
      {
        objective: { kind: 'visit', area: 'carillon', at: { x: 2080, y: 1400 }, r: 70, label: 'The old bell-buoy' },
        hint: 'Listen to the old bell-buoy at the end of the east jetty',
      },
      {
        objective: {
          kind: 'talk', npc: 'carillon-ringer',
          lines: [
            'That? Hum it again. — Yes. Yes, that is it. Between the third bell and the fourth. Nobody\'s note.',
            'I can get it from the tower if I ring the third and fourth together, half a beat apart. Like this.',
            'And here comes Tempo. The Maestro\'s timekeeper. He counts every peal. He has counted that I am late.',
          ],
        },
        hint: 'Hum the buoy\'s note to Old Tobiah Peal at the tower foot',
      },
      {
        objective: {
          kind: 'duel', area: 'carillon',
          foe: {
            id: 'carillon-ring-the-changes-duel', court: 'carillon', name: 'Half a Beat Late',
            foeName: 'Timekeeper Strickland Tempo', foeElement: 'sand', difficulty: 5, hpMult: 1.05,
            gimmick: '', at: { x: 1560, y: 1160 }, coins: 120,
            look: { body: 0xa8a090, accent: 0x2a2a3a, hat: 'tophat', traits: ['cane', 'glasses'], size: 1.2, eye: 0xe0c070 },
            challenge: [
              'Peal. Vespers is at the seventeenth stroke of the sixth hour. Your third bell was half a beat late.',
              'Half a beat. Do you know what half a beat is? It is the start of every wrong note there has ever been.',
              'Stand aside, visitor. I am going to wind him back to time. I have a key for it. It is very large.',
            ],
            beaten: ['My metronome... it has stopped. On the off-beat. ...Ring it, then. I will not be counting.'],
          },
        },
        hint: 'Timekeeper Tempo has come to wind the ringer back to time — stop him',
      },
    ],
    complete: [
      'I rang it. In the middle of Vespers. One wrong note from the tower, and the whole Quay stopped to listen.',
      'A hundred people, mouths open, not singing. You could hear the sea. Then they sang on. But they heard it.',
      'Ada has cast the tower a new bell in the same sort of note. And the Quay sent up a crate, for you. It rattles.',
    ],
    reward: { orbs: 14, coins: 150, crate: 'item-rare' },
  },

  // ── The long one: a bell with one person in it ────────────────────
  {
    id: 'sound-long', area: 'carillon', name: 'Somebody Calling', giver: 'carillon-tackle', long: 'sound', requires: { questDone: 'carillon-supper' },
    offer: [
      'When I was a boy my mother called me in to supper from the door. You could hear her at the end of the jetty.',
      'She puts a lamp in the window now. It is a good lamp. But I am looking at a float, I am not looking at a window.',
      'So I have been late for supper for eleven years. She does not say anything. That was a joke. She makes it herself.',
      'I want her to have a bell. One that sounds like her, and that nobody hears but me. Ada says it cannot be done.',
    ],
    accept: [
      'She said it the way she says it before she does it. She wants Brass Court metal. They will not sell it to her.',
    ],
    stages: [
      { objective: { kind: 'trade', what: 'mined:brasslode@sound', count: 18 }, hint: 'Dig 18 Brasslode in the Buried Organ, in the Brass Court' },
      {
        objective: {
          kind: 'deliver', npc: 'carillon-founder', item: 'good:brasslode', count: 12, lines: [
            'Hester\'s note. I remember it. She called that boy in every night for nine years, and I set my supper by it.',
            'I can cast you the mouth. A mouth is only a shape. What it says is the clapper, and I have never made a quiet one.',
            'There is a woman in the Hush who has. Agnes Bellamy. The best there is. They have forbidden her to touch a bell.',
          ],
        },
        hint: 'Bring Mother Ada Clapperton at the foundry 12 Brasslode, for the bell',
      },
      {
        objective: {
          kind: 'deliver', npc: 'hush-agnes', item: 'good:pearl', count: 3, lines: [
            '(whispering) Pearl. Oh, that is clever. It doesn\'t strike, it asks. You\'d have to know the voice to hear it at all.',
            '(whispering) I\'ve drilled it for a wooden tongue. Not new wood. Something that knew her. Was there ever a boat?',
          ],
        },
        hint: 'Bring Agnes Bellamy on Bell Green in the Hush 3 Pearls, out of Choirholm\'s big fish',
      },
      {
        objective: {
          kind: 'talk', npc: 'carillon-tackle', lines: [
            'There was Dad\'s boat. The Hester. He went down in her, the winter before they took Mother\'s voice.',
            'The Tuners came to the door and told us. They were very kind about it. They brought a ham.',
            'She is still out there, what is left. If you could bring up a bit of her. I have never liked to look.',
          ],
        },
        hint: 'Ask Abel Fathom whether there was ever a boat',
      },
      { objective: { kind: 'trade', what: 'wreck@sound', count: 2 }, hint: 'Strip 2 wrecks off Choirholm. One of them is the Hester' },
      {
        objective: {
          kind: 'talk', npc: 'masque-zanetta', lines: [
            'The Hester. I know her. I put that plank in. Yes, I can turn you a tongue out of it. Hold the other end.',
            '…That\'s odd. These holes are bored from the inside. And there\'s a tow-ring in her. That\'s a Tuners\' ring.',
            'Nobody drowned in this boat. They took him out of her first, and then they sank her, and then they went to buy a ham.',
            'Don\'t tell the boy yet. Find out. There\'s a mother up at the Organ Yard who knows every pipe by its breath.',
          ],
        },
        hint: 'Take the plank to Zanetta Squerariol at the Squero, in the Masquerade Court',
      },
      { objective: { kind: 'trade', what: 'harvest:choirbell', count: 2 }, hint: 'Agathe will need the note to listen for: grow Choirbell, off the cathedral\'s stall, and harvest 2 beds' },
      { objective: { kind: 'defeat', encounter: 'cathedral-confessional' }, hint: 'Confessor Shrive (Confessional), in the Cathedral Court, wrote down everyone who was taken. Win the ledger' },
      {
        objective: {
          kind: 'talk', npc: 'cathedral-agathe', lines: [
            '(whispering) Hester Fathom. Second rank, the low one. That\'s what she thinks, isn\'t it?',
            '(whispering) It isn\'t. Hold up your flower. There. That\'s HER note. And that pipe has never made a sound.',
            '(whispering) They tune it every spring. It won\'t. She never would sing a thing because she was told to, would she?',
            '(whispering) The low one is the pipe beside it. It came the winter before. Corin, it says on the brass.',
            '(whispering) He leaves a gap. At the end of every line. Long enough for somebody to come in. I always wondered who.',
          ],
        },
        hint: 'Ask Mother Agathe, in the Organ Yard behind the cathedral, about Hester\'s pipe',
      },
      {
        objective: {
          kind: 'talk', npc: 'carillon-hester', lines: [
            '(You tell her. She sits down. She signs: the low one. Every night. I thought, how dull I sound.)',
            '(She signs: that is not me. That is Corin. That is Corin SINGING. Always flat on a Thursday. She begins to laugh.)',
            '(She looks at the bell for a long time. Then she opens the window, at Compline, and waits for the end of the line.)',
            '(She rings it, once, into the gap. You hear nothing at all. On the hill the low pipe stops. Then it goes on. Louder.)',
          ],
        },
        hint: 'Bring the bell to Hester Fathom, and tell her who the low pipe is',
      },
    ],
    complete: [
      'I heard it. I was at the end of the jetty and I heard my name. I ran. I left the rod. I have not run since I was ten.',
      'And she told me. She had to sign it three times, because I kept saying "what". He is not drowned. He is in the BASS.',
      'She rings it every night now, once for me and once for him. Then we leave the window open and have supper, all three.',
      'This is what I had put by for his stone. I shall not be needing a stone. He owes me an explanation about the ham.',
    ],
    reward: { orbs: 18, coins: 240, crate: 'treasure-legend', also: ['stone:luck:2', 'good:singcedar:3', 'good:veinheart:1', 'good:spiritscale:1', 'marks:25'] },
  },
];
