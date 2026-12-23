import { mixC, shadow } from '../../../../isles/art/IsleArt';
import { blackChip, CARD_BLACK, CARD_RED, chip, chipStack, GILT, GILT_LIT, lotToken, playingCard } from '../../../../isles/content/fate/isle/house/art';
import type { Solid } from '../../../../isles/IslesTypes';
import { isleHusk } from '../../JourneyScript';
import type { JourneyDef, Mob, ScreenDef } from '../../JourneyTypes';
import { dieFace, eyes, slab, ticket } from './bits';
import { chess, pairs, setClock } from './courts';
import { FATE_DEAD } from './dead';
import { BIG, loadedDie, rouge, rouletteHall } from './house';
import { double, safe, standards, weigh } from './money';
import { lady, yourNumber } from './quay';
import { DARK, DICE, GLASS, HEARTS, LEAD, QUICK, REST, wheel, type WheelData } from './wheel';

const CROUPIER = isleHusk('fate', 'croupier'), DEBTOR = isleHusk('fate', 'debtor'), JOKER = isleHusk('fate', 'joker'), MARLO = 'Marlo Fairshake';
const mob = (every: number, cap: number, burst: number, mix: Record<string, number> = {}): Mob => ({ every, cap, burst, mix: { 'jrn-runner': 2, ...mix } });
const spin = (d: WheelData): Record<string, unknown> => ({ ...d });

// ── The House ────────────────────────────────────────────────────────

const tables: Solid[] = [
  { kind: 'rect', x: 0, y: 0, w: 1200, h: 72 }, { kind: 'rect', x: 0, y: 736, w: 1200, h: 64 }, { kind: 'circle', x: BIG.x, y: BIG.y, r: 54 },
  ...[[130, 262], [1070, 262], [130, 640], [1070, 640]].map(([x, y]): Solid => ({ kind: 'rect', x: x - 86, y: y - 34, w: 172, h: 62 })),
];
const roulette: ScreenDef = {
  id: 'fate-roulette', area: 'house', backdrop: rouletteHall, title: 'ROUGE OU NOIR', walls: tables,
  enter: { x: 600, y: 112 }, exit: { x: 600, y: 704, dir: 's' }, den: { x: 180, y: 450 },
  data: spin({ wheel: { x: 1060, y: 420 }, deck: [QUICK, HEARTS, GLASS, REST], quiet: 14 }),
  intro: [{ text: 'The King of the House is dead, and his croupiers have not been told to stop.' }, { who: MARLO, text: 'You came in through the TABLE? I like you. The doors only open for a winner. Stand where the ball lands!' }],
  steps: [{
    kind: 'script', script: rouge, goal: 'Be standing on the called colour when the ball drops',
    say: [{ who: MARLO, text: 'He calls it, you stand on it. It pays if half of you are right. It is true for them as well, so leave them on the wrong one.' }, { text: 'That small wheel is the King\'s. Whatever it lands on is the rule, for everybody. The dial top left says which.' }],
    mob: mob(1350, 10, 3, { [CROUPIER]: 1.5 }), after: { say: [{ who: MARLO, text: 'Thirty years that wheel owed somebody a win. Down the Dice Stair, quick, before it wants it back.' }] },
  }],
  decor: [{ k: 'chips', x: 330, y: 130 }, { k: 'cards', x: 880, y: 676 }, { k: 'chips', x: 330, y: 690 }],
  notes: [{ x: 900, y: 130, title: 'House rules, framed', text: 'No running. No counting. No crying at the tables. The House is not responsible for hours, memories or relatives left on the baize.' }],
  crates: [{ x: 70, y: 380 }],
};

const dieRoom: ScreenDef = {
  id: 'fate-die', area: 'house', at: { x: 300, y: 290 }, title: 'THE DICE STAIR',
  enter: { x: 600, y: 100 }, exit: { x: 600, y: 700, dir: 's' }, den: { x: 1070, y: 560 },
  data: spin({ wheel: { x: 1060, y: 200 }, deck: [QUICK, HEARTS, GLASS, DARK, REST], quiet: 8 }),
  steps: [{
    kind: 'script', script: loadedDie, goal: 'Roll the great die onto the lock, right face up',
    say: [{ who: MARLO, text: 'It is a lock, and that is the key. It wants the RIGHT number on top. Every shove turns it over one face.' }, { text: 'The little dice round it show what each way would bring up. Two of you shove quicker. Pushed back is allowed.' }],
    mob: mob(1250, 11, 3, { [CROUPIER]: 2 }), after: { open: ['stair'], say: [{ who: MARLO, text: 'And THAT is what an honest roll sounds like. Mind the step. There are four hundred.' }] },
  }],
  blockers: [{ id: 'stair', kind: 'gate', rect: { x: 520, y: 716, w: 160, h: 24 } }],
  decor: [{ k: 'dice', x: 130, y: 200 }, { k: 'dice', x: 1080, y: 690, s: 0.8 }, { k: 'chips', x: 120, y: 660 }, { k: 'cards', x: 1010, y: 400 }],
  notes: [{ x: 130, y: 470, title: 'A die, sawn in half', text: 'There is a lead weight in it the shape of a crown. Whoever sawed it has written on the flat side: I KNEW IT. I KNEW IT. I KNEW IT.' }],
  crates: [{ x: 150, y: 330 }],
};

// ── The Remembrance Court ────────────────────────────────────────────

const jars: ScreenDef = {
  id: 'fate-pairs', area: 'remembrance', at: { x: 260, y: 800 }, title: 'THE PAWNED MEMORIES',
  enter: { x: 940, y: 110 }, exit: { x: 940, y: 700, dir: 's' }, den: { x: 100, y: 600 }, tint: 0xe8d8c0,
  data: spin({ wheel: { x: 1060, y: 420 }, deck: [QUICK, LEAD, HEARTS, GLASS, REST] }),
  intro: [{ text: 'Every bottle is an afternoon somebody could not afford to keep.' }],
  steps: [{
    kind: 'script', script: pairs, goal: 'Uncork two alike at the same time, six times over',
    say: [{ who: MARLO, text: 'They sold them in halves, so nobody would buy one back. Two of the same, open TOGETHER, and off it goes home.' }, { text: 'A bottle closes when you let go of it. Hold one, and have somebody open another. Remember what you saw.' }],
    mob: mob(1250, 10, 3, { [DEBTOR]: 1.5 }), after: { say: [{ who: MARLO, text: 'That last one was a dog. I had a dog. I had a DOG! …Sorry. Come on. Mind Court is through here.' }] },
  }],
  decor: [{ k: 'jar', x: 90, y: 180 }, { k: 'jar', x: 1090, y: 590 }, { k: 'fmn', x: 560, y: 640 }, { k: 'fmn', x: 1080, y: 200 }, { k: 'fmn', x: 340, y: 620 }, { k: 'lots', x: 830, y: 600 }],
  notes: [{ x: 1080, y: 300, title: 'A pawn ticket', text: 'ONE (1) FIRST SNOW, lightly used, with mittens. Lent against it: two days. To be collected by: and there the ink has run.' }],
  crates: [{ x: 900, y: 590 }],
};

// ── The Mind Court ───────────────────────────────────────────────────

const board: ScreenDef = {
  id: 'fate-chess', area: 'mind', at: { x: 600, y: 420 }, title: 'THE SLIDING CHESSMEN',
  enter: { x: 600, y: 110 }, exit: { x: 600, y: 700, dir: 's' }, den: { x: 130, y: 330 },
  data: spin({ wheel: { x: 1060, y: 330 }, deck: [QUICK, HEARTS, GLASS, DICE, DARK, REST] }),
  steps: [{
    kind: 'script', script: chess, goal: 'Slide the white pieces onto the gold squares',
    say: [{ who: MARLO, text: 'They were made to stand like that. For YEARS. White would like to move now, but they have forgotten how to stop.' }, { text: 'Shove a white piece and it slides until something is in the way. Another piece. The edge. You.' }],
    mob: mob(1250, 11, 3, { [JOKER]: 1.5, [CROUPIER]: 1 }), after: { open: ['squares'], say: [{ who: MARLO, text: 'He says thank you. He says he never wanted to be a king, he wanted to be a bishop. They get to go diagonal.' }] },
  }],
  blockers: [{ id: 'squares', kind: 'gate', rect: { x: 540, y: 716, w: 120, h: 22 } }],
  decor: [{ k: 'cards', x: 230, y: 560 }, { k: 'lots', x: 960, y: 560 }, { k: 'candles', x: 200, y: 200 }, { k: 'candles', x: 960, y: 180 }],
  notes: [{ x: 1020, y: 640, title: 'A mind-reader\'s card', text: 'MADAME ORSO SEES ALL. By appointment. On the back, in a hurry: gone out. You will find me by the harbour. You already knew that.' }],
  crates: [{ x: 230, y: 430 }],
};

// ── The Clockwork Court ──────────────────────────────────────────────

const clock: ScreenDef = {
  id: 'fate-clock', area: 'clockwork', at: { x: 600, y: 360 }, title: 'SOMEBODY ELSE\'S HOURS',
  enter: { x: 600, y: 110 }, exit: { x: 600, y: 700, dir: 's' }, den: { x: 1070, y: 620 },
  data: spin({ wheel: { x: 196, y: 566 }, deck: [LEAD, HEARTS, GLASS, DARK, REST], quiet: 9 }),
  intro: [{ text: 'The poor paid the King in hours. They are all still in here, going round.' }],
  steps: [{
    kind: 'script', script: setClock, goal: 'Set both hands to the time on the plate, together',
    say: [{ who: MARLO, text: 'One crank each! Left is the hour hand, right is the minute hand. Stop them on the gold, both at once, and it strikes!' }, { text: 'The hands sweep the whole floor and they do not stop for anybody. That can be useful.' }],
    mob: mob(1200, 11, 3, { [DEBTOR]: 1.5, [CROUPIER]: 1.5 }), after: { say: [{ who: MARLO, text: 'Midnight. So it is tomorrow! We have not had one of those in ages.' }] },
  }],
  decor: [{ k: 'gears', x: 740, y: 680 }, { k: 'gears', x: 1080, y: 480, s: 0.8 }, { k: 'hourglass', x: 120, y: 420 }, { k: 'hourglass', x: 460, y: 680 }],
  notes: [{ x: 180, y: 690, title: 'A receipt from the Hour Office', text: 'RECEIVED: one Tuesday, entire. REASON: late. CHANGE GIVEN: four minutes. "Please count your minutes before leaving the counter."' }],
  crates: [{ x: 1000, y: 690 }],
};

// ── The Treasury Court ───────────────────────────────────────────────

const vault: ScreenDef = {
  id: 'fate-safe', area: 'treasury', at: { x: 1050, y: 60 }, title: 'EVERYBODY\'S NUMBER',
  enter: { x: 150, y: 112 }, exit: { x: 290, y: 700, dir: 's' }, den: { x: 960, y: 560 },
  data: spin({ wheel: { x: 1060, y: 330 }, deck: [QUICK, HEARTS, GLASS, DARK, REST], quiet: 10 }),
  intro: [{ who: MARLO, text: 'The ferry will not take us without tickets, and he kept EVERY ticket on the isle in there. With his socks.' }],
  steps: [{
    kind: 'script', script: safe, goal: 'Stop both dials in the notch before either slips',
    say: [{ text: 'Tap E as the needle crosses the notch. One dial holds for a few seconds: get the other in time, then draw the bolt.' }, { who: MARLO, text: 'Somebody put an ear to the door! You can hear where the notch is. And do NOT set off the bells.' }],
    mob: mob(1200, 11, 3, { [CROUPIER]: 2 }), after: { say: [{ who: MARLO, text: 'Seven, thirteen, twenty-one, thirty… these are OURS. These are everybody\'s! Take the lot! Ha. The Lot.' }] },
  }],
  decor: [{ k: 'goldspill', x: 380, y: 430 }, { k: 'goldspill', x: 900, y: 430 }, { k: 'lots', x: 600, y: 480 }, { k: 'chips', x: 130, y: 500 }],
  notes: [{ x: 160, y: 400, title: 'Inventory, sealed', text: 'Gold, some. Gold, painted, rather more. Lots, 4,112. Item 9: "one letter from my mother, unopened". It is still unopened.' }],
  crates: [{ x: 420, y: 560 }],
};

const scales: ScreenDef = {
  id: 'fate-weigh', area: 'treasury', at: { x: 600, y: 500 }, title: 'TO THE OUNCE',
  enter: { x: 600, y: 110 }, exit: { x: 600, y: 705, dir: 's' }, den: { x: 1060, y: 480 },
  data: spin({ wheel: { x: 150, y: 240 }, deck: [QUICK, LEAD, HEARTS, GLASS, REST] }),
  steps: [{
    kind: 'script', script: weigh, goal: 'Put exactly the right weight of gold on the scale',
    say: [{ who: MARLO, text: 'Toll bridge. It takes the exact weight, not a crumb more, and it does not give change.' }, { text: 'Every bar is stamped with what it weighs. Share it out: the big ones are slow going. You can take them off again.' }],
    mob: mob(1200, 11, 3, { [DEBTOR]: 2, [CROUPIER]: 1 }), after: { open: ['toll'], say: [{ who: MARLO, text: 'PAID IN FULL, it says. First time in the history of the isle. I am having that framed.' }] },
  }],
  blockers: [{ id: 'toll', kind: 'gate', rect: { x: 530, y: 716, w: 140, h: 22 } }],
  decor: [{ k: 'goldspill', x: 960, y: 230 }, { k: 'cards', x: 170, y: 470 }, { k: 'chips', x: 1060, y: 640 }],
  notes: [{ x: 1040, y: 330, title: 'The tribute ledger', text: 'Every line balances. In the margin, in another hand, very small: "it does if you count the children twice".' }],
  crates: [{ x: 940, y: 640 }],
};

// ── The War Court ────────────────────────────────────────────────────

const parade: ScreenDef = {
  id: 'fate-standards', area: 'war', at: { x: 600, y: 780 }, title: 'THREE COLOURS UP',
  enter: { x: 600, y: 112 }, exit: { x: 600, y: 705, dir: 's' }, den: { x: 1070, y: 580 },
  clear: [{ x: 369, y: 298 }, { x: 369, y: 436 }, { x: 831, y: 436 }],
  data: spin({ wheel: { x: 130, y: 560 }, deck: [QUICK, LEAD, HEARTS, GLASS, REST] }),
  intro: [{ text: 'Nobody here signed up. Their number came out. They will fight until all three standards fly, and then they may go home.' }],
  steps: [{
    kind: 'script', script: standards, goal: 'Get three standards up, and keep all three flying',
    say: [{ who: MARLO, text: 'One each, and STAY on it! A flag with nobody under it comes down. It is a wonder it works on armies at all.' }, { text: 'The King\'s Horse still ride at the flags. When the ground goes red, step off that line and let them past.' }],
    mob: mob(1150, 12, 3, { [DEBTOR]: 1.5, [CROUPIER]: 1 }), after: { say: [{ who: MARLO, text: 'Listen. That is four hundred people putting something heavy down. Come on. Nearly at the sea.' }] },
  }],
  decor: [{ k: 'helmet', x: 430, y: 480 }, { k: 'helmet', x: 780, y: 520 }, { k: 'sandbags', x: 200, y: 700 }, { k: 'lots', x: 460, y: 640 }, { k: 'bodies', x: 1060, y: 200 }],
  notes: [{ x: 420, y: 230, title: 'A conscript\'s letter', text: 'Dear Mum. They drew me. I am a drummer. I told them I cannot drum and they said nor can the last one. Do not worry. Please keep my boots.' }],
  crates: [{ x: 1060, y: 440 }],
};

// ── The Card Court ───────────────────────────────────────────────────

const lawn: ScreenDef = {
  id: 'fate-double', area: 'card', at: { x: 600, y: 450 }, title: 'DOUBLE OR NOTHING',
  enter: { x: 600, y: 110 }, exit: { x: 600, y: 705, dir: 's' }, den: { x: 1080, y: 420 },
  data: spin({ wheel: { x: 130, y: 240 }, deck: [QUICK, HEARTS, REST, DICE] }),
  walls: [{ kind: 'circle', x: 600, y: 410, r: 66 }],
  steps: [{
    kind: 'script', script: double, goal: 'Bank 36 chips, by doubling the pot',
    say: [{ who: MARLO, text: 'The table deals chips all over the lawn. Get them before the clock and the pot DOUBLES. Miss, and it is nobody\'s.' }, { text: 'Ring BANK to keep what is there. Throw PUSH to risk it. Every round there are more, and some of them grin.' }],
    mob: mob(1300, 10, 2, { [JOKER]: 2.5 }), after: { say: [{ who: MARLO, text: 'You stopped! You actually STOPPED! Do you know how many people have ever— no. No, of course not. Nobody.' }] },
  }],
  decor: [{ k: 'cards', x: 250, y: 620 }, { k: 'cards', x: 920, y: 200 }, { k: 'lots', x: 780, y: 670 }],
  notes: [{ x: 160, y: 460, title: 'Carved under a bench', text: 'ONE MORE AND I WILL STOP. Underneath, same knife: ONE MORE AND I WILL STOP. It goes all the way round the bench.' }],
  crates: [{ x: 90, y: 510 }],
};

const dealing: ScreenDef = {
  id: 'fate-lady', area: 'card', at: { x: 1200, y: 330 }, title: 'FIND THE LADY',
  enter: { x: 60, y: 520 }, exit: { x: 1130, y: 520, dir: 'e' }, den: { x: 1040, y: 220 },
  data: spin({ wheel: { x: 1040, y: 410 }, deck: [QUICK, HEARTS, GLASS, REST], quiet: 12 }), tint: 0xd0d8e0,
  steps: [{
    kind: 'script', script: lady, goal: 'Stand on the queen when he turns the cards',
    say: [{ who: MARLO, text: 'The Pit Boss. He took my two years, my coat and my good name, on THREE CARDS. He is all padding until you beat him at it.' }, { text: 'Watch the queen. Be standing on her when the cards turn and he goes to pieces. The other two go off.' }],
    mob: mob(2300, 6, 0, { [CROUPIER]: 1.5 }), after: { say: [{ who: MARLO, text: 'There is my coat! And my two years are in the pocket. They have gone a bit fluffy. I do not mind at all.' }] },
  }],
  decor: [{ k: 'cards', x: 420, y: 620 }, { k: 'chips', x: 1100, y: 640 }, { k: 'lots', x: 780, y: 620 }],
  crates: [{ x: 240, y: 620 }, { x: 960, y: 620 }],
};

// ── Tosswater ────────────────────────────────────────────────────────

const quay: ScreenDef = {
  id: 'fate-number', area: 'tosswater', at: { x: 700, y: 650 }, title: 'YOUR NUMBER IS CALLED',
  enter: { x: 330, y: 150 }, exit: { x: 615, y: 705, dir: 's' }, den: { x: 1080, y: 320 },
  data: spin({ wheel: { x: 200, y: 250 }, deck: [QUICK, LEAD, HEARTS, GLASS, REST], quiet: 12 }),
  intro: [{ who: 'Captain Evens', text: 'LONG ODDS, off the point, standing in! I take TICKETS! Stamped ones! I am a lottery ferry, I have STANDARDS!' }],
  steps: [{
    kind: 'script', script: yourNumber, goal: 'Whoever is called gets to the lit window. The rest clear a way',
    say: [{ who: MARLO, text: 'The last Draw. Wind the drum. When it calls YOUR number, run for the lit window and hand your ticket in!' }, { text: 'Your number is over your head. When one is called, every one of the dead turns round and goes for them.' }],
    mob: mob(1100, 12, 3, { [CROUPIER]: 1.5, [DEBTOR]: 1.5, [JOKER]: 1.5 }),
    after: { say: [{ who: 'Captain Evens', text: 'All stamped! All aboard! What are the odds, eh? No, really, what are they, I have a bet on.' }] },
  }],
  decor: [{ k: 'lots', x: 330, y: 330 }, { k: 'chips', x: 960, y: 200 }, { k: 'luggage', x: 420, y: 560 }],
  notes: [{ x: 330, y: 240, title: 'The numbers board', text: 'WEEK 1,612. Somebody has crossed out every number and written names in. There is not room, so they go down the post and along the wall.' }],
  crates: [{ x: 300, y: 430 }, { x: 890, y: 260 }],
};

/** Set dressing only this isle has. */
const decor: NonNullable<JourneyDef['decor']> = {
  chips: { paint: (g, d, r) => { shadow(g, d.x, d.y + 10, 90); for (let i = 0; i < 6; i++) chipStack(g, d.x + (r() - 0.5) * 62, d.y - 12 + i * 6, 2 + Math.floor(r() * 6), [CARD_RED, CARD_BLACK, GILT, 0x2a5ab8][i % 4], 10); for (let i = 0; i < 9; i++) chip(g, d.x + (r() - 0.5) * 120, d.y + (r() - 0.3) * 50, 7, r() < 0.5 ? CARD_RED : GILT); } },
  cards: { paint: (g, d, r) => { for (let i = 0; i < 12; i++) playingCard(g, d.x + (r() - 0.5) * 120, d.y + (r() - 0.5) * 60, 21, 30, r() * 6.3, r() < 0.4 ? 'back' : { suit: (['heart', 'spade', 'club', 'diamond'] as const)[Math.floor(r() * 4)], pips: 1 + Math.floor(r() * 5) }); } },
  dice: { paint: (g, d, r) => { const s = d.s ?? 1; for (const [x, y, k] of [[-30, 2, 1], [26, 10, 0.8], [2, -28, 0.7]]) { const px = d.x + x * s, py = d.y + y * s, w = 48 * k * s; shadow(g, px, py + w * 0.55, w * 1.5); g.fillStyle(0x1a1408, 1); g.fillRoundedRect(px - w / 2 - 3, py + w * 0.2, w + 6, w * 0.5, 7); g.fillStyle(0xa89468, 1); g.fillRoundedRect(px - w / 2, py + w * 0.2, w, w * 0.45, 6); dieFace(g, px, py, w, w, 1 + Math.floor(r() * 6)); } } },
  lots: { paint: (g, d, r) => { for (let i = 0; i < 15; i++) { const x = d.x + (r() - 0.5) * 110, y = d.y + (r() - 0.5) * 50; if (i % 5 === 4) ticket(g, x, y, 0.6, false); else if (i % 3 === 2) blackChip(g, x, y, 6); else lotToken(g, x, y, 6); } } },
  goldspill: { paint: (g, d, r) => { shadow(g, d.x, d.y + 14, 130); for (let i = 0; i < 46; i++) { const a = r() * 6.3, q = Math.sqrt(r()), x = d.x + Math.cos(a) * q * 60, y = d.y + Math.sin(a) * q * 26 - (1 - q) * 22; g.fillStyle(0x5a3c08, 1); g.fillEllipse(x, y + 1.5, 15, 9); g.fillStyle(r() < 0.5 ? GILT : GILT_LIT, 1); g.fillEllipse(x, y, 13, 7.5); g.fillStyle(0xffffff, 0.5); g.fillEllipse(x - 3, y - 1.5, 4, 2); } } },
  jar: { live: true, paint: (g, d, _r, t) => { for (let i = 0; i < 4; i++) { const x = d.x + [-28, 0, 27, 6][i], y = d.y + [2, -8, 4, 16][i], h = [34, 44, 30, 24][i], c = [0xf0a060, 0x7ac0e0, 0xf0a0c0, 0xa0d880][i], k = 0.5 + 0.25 * Math.sin(t * 1.5 + i * 2 + d.x); shadow(g, x, y + 3, 28); g.fillStyle(0x1a120c, 1); g.fillRoundedRect(x - 11, y - h, 22, h + 3, 6); g.fillStyle(mixC(0x8a7a64, c, 0.4), 1); g.fillRoundedRect(x - 8.5, y - h + 2.5, 17, h - 2, 5); g.fillStyle(c, k); g.fillCircle(x, y - h * 0.4 + Math.sin(t * 2 + i) * 3, 6); g.fillStyle(0xffffff, 0.45); g.fillRect(x - 6, y - h + 6, 3, h * 0.6); g.fillStyle(0x6a4424, 1); g.fillRect(x - 6, y - h - 6, 12, 8); } } },
  fmn: { live: true, paint: (g, d, r, t) => { for (let i = 0; i < 20; i++) { const x = d.x + (r() - 0.5) * 110, y = d.y + (r() - 0.5) * 46, w = Math.sin(t * 1.4 + i) * 2; g.lineStyle(2, 0x3a6a3a, 1); g.lineBetween(x, y + 9, x + w, y); for (let n = 0; n < 5; n++) { g.fillStyle(0x6a9ae8, 1); g.fillCircle(x + w + Math.cos(n * 1.26) * 3.6, y + Math.sin(n * 1.26) * 3.6, 2.7); } g.fillStyle(0xffe070, 1); g.fillCircle(x + w, y, 1.9); } } },
  gears: { live: true, paint: (g, d, _r, t) => { const s = d.s ?? 1; for (const [x, y, q, n, v, c] of [[-22, 4, 30, 10, 0.5, 0xb88a34], [27, 12, 21, 7, -0.71, 0x8a8a94], [14, -24, 15, 6, 0.9, 0xc85a3a]]) { const px = d.x + x * s, py = d.y + y * s, rr = q * s; g.fillStyle(0x000000, 0.3); g.fillCircle(px + 3, py + 5, rr + 4); for (let i = 0; i < n; i++) { const a = t * v + (i * Math.PI * 2) / n, w = 0.2; slab(g, [[rr * 0.8, -w], [rr * 1.24, -w * 0.6], [rr * 1.24, w * 0.6], [rr * 0.8, w]].map(([l, o]) => ({ x: px + Math.cos(a + o) * l, y: py + Math.sin(a + o) * l })), c, 0x140c06, 2); } g.fillStyle(0x140c06, 1); g.fillCircle(px, py, rr + 1.5); g.fillStyle(c, 1); g.fillCircle(px, py, rr - 1); g.fillStyle(mixC(c, 0xffffff, 0.3), 1); g.fillCircle(px - 2, py - 2, rr * 0.7); g.fillStyle(mixC(c, 0x000000, 0.45), 1); g.fillCircle(px, py, rr * 0.36); } } },
  hourglass: { live: true, paint: (g, d, _r, t) => { // Somebody's Tuesday.
    const { x, y } = d, k = (t * 0.05 + x * 0.01) % 1; shadow(g, x, y + 4, 60); for (const q of [y, y - 66]) { g.fillStyle(0x140c06, 1); g.fillRoundedRect(x - 25, q - 7, 50, 13, 4); g.fillStyle(0x9a6a34, 1); g.fillRoundedRect(x - 22, q - 5, 44, 8, 3); } for (const s of [-1, 1]) { g.lineStyle(5, 0x140c06, 1); g.lineBetween(x + s * 20, y - 4, x + s * 20, y - 62); g.lineStyle(2.5, 0xd0a050, 1); g.lineBetween(x + s * 20, y - 4, x + s * 20, y - 62); }
    slab(g, [{ x: x - 15, y: y - 60 }, { x: x + 15, y: y - 60 }, { x: x + 2, y: y - 33 }, { x: x + 15, y: y - 6 }, { x: x - 15, y: y - 6 }, { x: x - 2, y: y - 33 }], 0xc8e4ec, 0x3a5058, 2, 0.75); const l = 1 - k; g.fillStyle(0xe8c060, 1); g.fillTriangle(x - 12 * l, y - 34 - 24 * l, x + 12 * l, y - 34 - 24 * l, x, y - 34); g.fillTriangle(x - 13, y - 7, x + 13, y - 7, x, y - 8 - 18 * k); g.lineStyle(2, 0xe8c060, 1); g.lineBetween(x, y - 34, x, y - 8);
    eyes(g, x, y - 48, 4.5, 6, Math.sin(t * 0.7) * 3, 0xffffff);
  } },
};

export const FATE_JOURNEY: JourneyDef = {
  isle: 'fate',
  name: 'Lotterhaven',
  tagline: 'Out of the House with your own number in your hand',
  threat: 'THE WHEEL: it never stops turning, and whatever it lands on is true for everyone, them included',
  rating: 4,
  color: 0x88eecc,
  kin: ['fate', 'fortune', 'sand', 'memory', 'psychic', 'conquest'],
  rule: wheel,
  husks: FATE_DEAD,
  decor,
  leave: 'GET ABOARD THE LONG ODDS',
  mood: { motes: [0xffe0a0, 0xe05a6a], fall: 0.8, sway: 46, count: 56, edge: [0x1a0608, 0x0a2416], soot: 0.4 },
  prologue: [
    'On Lotterhaven you are given a number when you are born, and it is somebody else who draws it.',
    'The King who drew them is dead. His Wheel is still going round.',
    'There is a ferry at Tosswater that will take anyone at all, so long as they have a ticket.',
  ],
  epilogue: [
    'The Long Odds went out on the evening tide, all lit up, with everybody on it.',
    'Behind her the great Wheel slowed, and clacked, and came to rest. Nobody was near enough to see on what.',
    'Marlo cut the cards all the way across, and lost every hand, and could not stop smiling.',
  ],
  sections: [
    { id: 'house', name: 'The House', element: 'fate', screens: [roulette, dieRoom] },
    { id: 'remembrance', name: 'The Remembrance Court', element: 'memory', screens: [jars] },
    { id: 'mind', name: 'The Mind Court', element: 'psychic', screens: [board] },
    { id: 'clockwork', name: 'The Clockwork Court', element: 'sand', screens: [clock] },
    { id: 'treasury', name: 'The Treasury Court', element: 'fortune', screens: [vault, scales] },
    { id: 'war', name: 'The War Court', element: 'conquest', screens: [parade] },
    { id: 'card', name: 'The Card Court', element: 'fate', screens: [lawn, dealing] },
    { id: 'tosswater', name: 'Tosswater', element: 'fate', screens: [quay] },
  ],
};
