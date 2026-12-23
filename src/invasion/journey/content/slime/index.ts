import type { Solid } from '../../../../isles/IslesTypes';
import { lit, shadow } from '../../../../isles/art/IsleArt';
import { isleHusk, type Paint } from '../../JourneyScript';
import type { JourneyDef, Mob, Rect, ScreenDef } from '../../JourneyTypes';
import { fillPts, post, wobble } from '../kit';
import { GOLD, SILK, VENOM, fang, links } from './art';
import { STATUES, cradle, shadows } from './canopy';
import { bearers, chain, faces } from './courts';
import { SLIME_DEAD } from './dead';
import { antidote, moultMother, moultRoom, teethWalls } from './fen';
import { clutch, milk } from './slough';
import { bridges, charmer, deckOf, stiltRoom, stiltWalls } from './stilts';
import { doses, venom, type VenomData } from './venom';

const HATCH = isleHusk('slime', 'hatchling'), GREY = isleHusk('slime', 'greyling'), TURNKEY = isleHusk('slime', 'turnkey'), HOLLOW = isleHusk('slime', 'hollow');
const mob = (every: number, cap: number, burst: number, mix: Record<string, number> = {}): Mob => ({ every, cap, burst, mix: { 'jrn-runner': 1.5, ...mix } });
/** Where the kettles are. Every room has at least one, and every room sends the bots to them. */
const brew = (d: VenomData): { data: Record<string, unknown>; rule: typeof doses } => ({ data: d as unknown as Record<string, unknown>, rule: doses });
const TANSY = 'Tansy Rue';

/** One of her old skins, hung across a doorway. */
const curtain = ({ g, hi, t }: Paint, r: Rect): void => {
  g.fillStyle(0x0a0a06, 0.5); g.fillRect(r.x, r.y + r.h - 6, r.w, 12);
  for (let i = 0; i < r.w / 13; i++) { const x = r.x + 6 + i * 13, s = Math.sin(t * 1.3 + i * 0.6) * 2.5; hi.fillStyle(0x1c1a10, 1); hi.fillRect(x - 7, r.y - 34, 14, r.h + 38 + s); hi.fillStyle(i % 2 ? 0xcfc69a : 0xb4ab80, 1); hi.fillRect(x - 5.5, r.y - 33, 11, r.h + 34 + s); for (let n = 0; n < 5; n++) { hi.fillStyle(0x8a8258, 0.8); hi.fillEllipse(x, r.y - 24 + n * 14 + s * 0.4, 9, 5); } }
  hi.fillStyle(0x140e08, 1); hi.fillRoundedRect(r.x - 8, r.y - 42, r.w + 16, 12, 5); hi.fillStyle(0x8a6a42, 1); hi.fillRoundedRect(r.x - 6, r.y - 40, r.w + 12, 7, 3);
};

// ── The Slough ───────────────────────────────────────────────────────

const nursery: ScreenDef = {
  id: 'slime-clutch', area: 'slough', at: { x: 300, y: 200 }, title: 'THE CLUTCH',
  enter: { x: 600, y: 200 }, exit: { x: 600, y: 712, dir: 's' }, den: { x: 110, y: 470 },
  ...brew({ kettles: [{ x: 600, y: 440 }] }),
  intro: [{ text: 'You are inside a dead snake a quarter of a mile long. This was the nursery. It has not been told.' }, { who: TANSY, text: 'Hello! Bitten, are you? Everybody is. Do not fret. It climbs, you drink, it goes down again.' }],
  steps: [{
    kind: 'script', script: clutch, goal: 'Hum the eggs quiet until the flask is full',
    say: [{ who: TANSY, text: 'I need a minute at the still. Do NOT let the eggs wake up. Hold E by one and hum. Anything but the anthem.' }, { text: 'Your venom is top left. Kettles are gold. One dose does everybody standing close, so stand close.' }],
    mob: mob(1350, 9, 2, { [HATCH]: 1.5 }), after: { say: [{ who: TANSY, text: 'That is the nice half. The other half has to come out of a snake. Sorry.' }] },
  }],
  decor: [{ k: 'cobweb', x: 60, y: 210 }, { k: 'moult', x: 330, y: 214 }, { k: 'phials', x: 1010, y: 450 }, { k: 'bodies', x: 300, y: 450 }, { k: 'blackpool', x: 760, y: 660, s: 0.8 }],
  notes: [{ x: 720, y: 460, title: 'Nursery rota', text: 'MON: hum. TUE: hum. WED: Gerrit hummed the wrong one. THU: hum (new person).' }],
  crates: [{ x: 480, y: 660 }],
};

const sheds: ScreenDef = {
  id: 'slime-milk', area: 'slough', at: { x: 300, y: 1700 }, title: 'THE MILKING SHED',
  enter: { x: 600, y: 105 }, exit: { x: 600, y: 712, dir: 's' }, den: { x: 960, y: 110 },
  ...brew({
    kettles: [{ x: 420, y: 505 }], troughs: [{ x: 40, y: 135, w: 1120, h: 65 }, { x: 40, y: 270, w: 1120, h: 65 }, { x: 40, y: 410, w: 1120, h: 60 }],
    boards: [{ x: 400, y: 120, w: 100, h: 95 }, { x: 940, y: 120, w: 100, h: 95 }, { x: 120, y: 255, w: 100, h: 95 }, { x: 640, y: 255, w: 100, h: 95 }, { x: 180, y: 395, w: 100, h: 90 }, { x: 880, y: 395, w: 100, h: 90 }, { x: 130, y: 260, w: 140, h: 86 }, { x: 870, y: 260, w: 140, h: 86 }, { x: 530, y: 400, w: 140, h: 86 }],
  }),
  steps: [{
    kind: 'script', script: milk, goal: 'Two hold the jaws, a third holds the vial',
    say: [{ who: TANSY, text: 'Three old girls. Two of you on the jaws, one with the vial. When she hisses, LET GO. Then get back on.' }, { text: 'The gutters are full of raw venom. Cross on the boards.' }],
    mob: mob(1300, 10, 2, { [HATCH]: 2 }), after: { open: ['skin'], say: [{ who: TANSY, text: 'Three vials! That is a pot of the real thing. It wants cooking at the Fang Court. Which is on the far side of everything.' }] },
  }],
  blockers: [{ id: 'skin', kind: 'custom', rect: { x: 520, y: 540, w: 160, h: 40 }, paint: curtain }],
  decor: [{ k: 'phials', x: 460, y: 640 }, { k: 'moult', x: 370, y: 650 }, { k: 'cobweb', x: 860, y: 640 }, { k: 'bodies', x: 720, y: 510 }],
  notes: [{ x: 760, y: 660, title: 'A brass tag', text: 'BUTTERCUP. Bites: 212. Under it, scratched by hand: she was only ever saying hello.' }],
  crates: [{ x: 700, y: 640 }],
};

// ── The Web Court ────────────────────────────────────────────────────

const web: ScreenDef = {
  id: 'slime-cradle', area: 'web', at: { x: 640, y: 560 }, title: "CAT'S CRADLE",
  enter: { x: 60, y: 260 }, exit: { x: 560, y: 712, dir: 's' }, den: { x: 1010, y: 330 },
  ...brew({ kettles: [{ x: 230, y: 400 }] }),
  steps: [{
    kind: 'script', script: cradle, goal: 'Run the thread peg to peg and close the figure',
    say: [{ who: 'Old Bobbin', text: 'Five pegs! Take the spool from one to the next. When the figure shuts, whatever is stood inside stays stood inside.' }, { text: 'They cannot see the thread, but they chew. If a strand goes, somebody knots it up.' }],
    mob: mob(1200, 11, 3, { [GREY]: 1 }), after: { open: ['silk'], say: [{ who: 'Old Bobbin', text: 'Sixty years I made nets for spies. That is the first one I have enjoyed.' }] },
  }],
  blockers: [{ id: 'silk', kind: 'custom', rect: { x: 500, y: 700, w: 120, h: 20 }, paint: ({ hi, t }, r) => { for (let i = 0; i < 9; i++) { hi.lineStyle(2.4, SILK, 0.85); hi.lineBetween(r.x + i * 15, r.y - 34 + Math.sin(t + i) * 2, r.x + ((i * 47) % 120), r.y + 26); hi.lineBetween(r.x, r.y - 30 + i * 7, r.x + 120, r.y - 26 + ((i * 5) % 8) * 7); } } }],
  decor: [{ k: 'cocoon', x: 130, y: 160 }, { k: 'cocoon', x: 1090, y: 200 }, { k: 'cobweb', x: 940, y: 610, s: 1.3 }, { k: 'cobweb', x: 220, y: 610 }, { k: 'bodies', x: 1000, y: 480 }],
  notes: [{ x: 220, y: 520, title: 'A strand, labelled', text: 'BAKER. Says bread is "fine". Follow up.' }],
  crates: [{ x: 930, y: 450 }],
};

// ── The Umbral Court ─────────────────────────────────────────────────

const umbral: ScreenDef = {
  id: 'slime-shadow', area: 'umbral', at: { x: 700, y: 760 }, title: 'THREE SHADOWS OWED',
  enter: { x: 80, y: 520 }, exit: { x: 1150, y: 250, dir: 'e' }, den: { x: 1010, y: 250 },
  ...brew({ kettles: [{ x: 210, y: 630 }] }), dark: 0.6,
  walls: STATUES.map((s): Solid => ({ kind: 'circle', x: s.x, y: s.y, r: 22 })),
  intro: [{ text: 'The gate here opens for shadows. It always has. Nobody has ever got it to say why.' }],
  steps: [{
    kind: 'script', script: shadows, goal: 'Make all three shadows fall on their marks',
    say: [{ text: 'One lamp, three statues, three marks on the floor. Pick it up and walk it about until every shadow fits.' }, { text: 'Anybody in between is in the way, dead or not. Keep the light clear.' }],
    mob: mob(1250, 10, 3, { [HOLLOW]: 1.5 }), after: { open: ['dark'], say: [{ text: 'The gate goes the way shadows go: all at once, when you are not looking straight at it.' }] },
  }],
  blockers: [{ id: 'dark', kind: 'custom', rect: { x: 1120, y: 200, w: 26, h: 100 }, paint: ({ hi, t }, r) => { for (let i = 0; i < 7; i++) { hi.fillStyle(0x07040e, 0.85); hi.fillEllipse(r.x + 13 + Math.sin(t * 1.4 + i) * 5, r.y + 6 + i * 15, 46, 32); } for (let i = 0; i < 4; i++) { hi.fillStyle(0x8a5ac8, 0.6); hi.fillCircle(r.x + 13 + Math.sin(t + i * 2) * 11, r.y + 14 + i * 24, 3); } } }],
  decor: [{ k: 'cobweb', x: 340, y: 660 }, { k: 'blackpool', x: 820, y: 640 }, { k: 'candles', x: 560, y: 660 }, { k: 'candles', x: 850, y: 230 }],
  notes: [{ x: 460, y: 640, title: 'On the sundial', text: 'It is ten past night. It has been ten past night since the wedding.' }],
  crates: [{ x: 300, y: 400 }],
};

// ── The Grave Court ──────────────────────────────────────────────────

const grave: ScreenDef = {
  id: 'slime-bearers', area: 'grave', at: { x: 640, y: 560 }, title: 'MANY HANDS',
  enter: { x: 240, y: 110 }, exit: { x: 1150, y: 110, dir: 'e' }, den: { x: 1040, y: 600 },
  ...brew({ kettles: [{ x: 480, y: 480 }, { x: 760, y: 470 }] }), tint: 0xdcdcec,
  steps: [{
    kind: 'script', script: bearers, goal: 'Carry the coffin to the grave. More hands, more speed',
    say: [{ who: 'The sexton', text: 'Ah. Hands! I have a gentleman here wants burying and a bad back.' }, { text: 'Hold E at a corner to bear it. One each side, or it slides. The dead slow it down.' }],
    mob: mob(1200, 11, 3, { [GREY]: 2, [HOLLOW]: 1 }), after: { say: [{ who: 'The deceased', text: 'Is it all over? Marvellous. I have a wife in Cloak. She is going to kill me.' }] },
  }],
  decor: [{ k: 'gravebell', x: 170, y: 420 }, { k: 'gravebell', x: 980, y: 440 }, { k: 'gravebell', x: 420, y: 690 }, { k: 'candles', x: 330, y: 480 }, { k: 'cobweb', x: 1090, y: 640 }, { k: 'blackpool', x: 100, y: 660, s: 0.8 }],
  notes: [{ x: 620, y: 480, title: 'Headstone, brand new', text: 'WILLEM MOSS. He owed nobody nothing. (The "nobody" has been put in afterwards, in different paint.)' }],
  crates: [{ x: 340, y: 660 }],
};

// ── The Shackle Court ────────────────────────────────────────────────

const shackle: ScreenDef = {
  id: 'slime-chain', area: 'shackle', at: { x: 600, y: 500 }, title: 'WHAT IS OWED',
  enter: { x: 80, y: 330 }, exit: { x: 1150, y: 380, dir: 'e' }, den: { x: 640, y: 680 },
  ...brew({ kettles: [{ x: 600, y: 215 }] }),
  steps: [{
    kind: 'script', script: chain, goal: 'Two pull the chain tight, one strikes it',
    say: [{ who: 'Bess Clasp', text: 'One on each end and PULL. It will sing. When it sings, somebody hit it. Not before! Not after!' }, { text: 'Three of them on three anvils, and the dead have come to collect.' }],
    mob: mob(1250, 10, 3, { [TURNKEY]: 1.2 }), after: { say: [{ who: 'Bess Clasp', text: 'That is my ledger in the mire. That is EVERYONE\'S ledger in the mire. Look at it float!' }] },
  }],
  decor: [{ k: 'chains', x: 330, y: 210 }, { k: 'chains', x: 880, y: 440 }, { k: 'chains', x: 200, y: 660 }, { k: 'bodies', x: 1070, y: 500 }, { k: 'brokencage', x: 110, y: 250 }],
  notes: [{ x: 460, y: 200, title: 'From the big ledger', text: 'Clasp, B. Owes: 40 links. Paid: 40 links. Owes: 41 links, for the asking.' }],
  crates: [{ x: 1090, y: 300 }],
};

// ── The Cloak Court ──────────────────────────────────────────────────

const cloak: ScreenDef = {
  id: 'slime-face', area: 'cloak', at: { x: 600, y: 440 }, title: 'THE FACE THAT ISN\'T',
  enter: { x: 60, y: 360 }, exit: { x: 640, y: 712, dir: 's' }, den: { x: 1070, y: 380 },
  ...brew({ kettles: [{ x: 160, y: 460 }] }), tint: 0xd8d8f0,
  steps: [{
    kind: 'script', script: faces, goal: 'One of these people is dead. Work out which',
    say: [{ who: 'The masker', text: 'Six went into the mask shop and six came out, and I counted FIVE pulses. Do not look at me. I am the one counting.' }, { text: 'It is a cold night. Watch their breath. When you are sure, hold E on them. Be sure.' }],
    mob: mob(1350, 9, 2, { [GREY]: 1.5 }), after: { open: ['door'], say: [{ who: 'The masker', text: 'Masks OFF, everybody. No, all of you. Oh, hello Marguerite. I did not know that was you.' }] },
  }],
  blockers: [{ id: 'door', kind: 'gate', rect: { x: 585, y: 696, w: 110, h: 24 } }],
  decor: [{ k: 'masks', x: 180, y: 590 }, { k: 'masks', x: 1050, y: 240 }, { k: 'masks', x: 740, y: 640 }, { k: 'cobweb', x: 1090, y: 600 }, { k: 'candles', x: 480, y: 610 }],
  notes: [{ x: 250, y: 620, title: 'Pinned up, unsigned', text: 'My neighbour has been LAUGHING. I do not know what about. I think that is worse.' }],
  crates: [{ x: 1040, y: 460 }],
};

// ── The Fang Court ───────────────────────────────────────────────────

const pot: ScreenDef = {
  id: 'slime-antidote', area: 'fang', at: { x: 560, y: 800 }, title: 'NOT A DOSE. THE CURE',
  enter: { x: 540, y: 112 }, exit: { x: 1150, y: 520, dir: 'e' }, den: { x: 1010, y: 300 },
  ...brew({ kettles: [{ x: 420, y: 610 }] }),
  intro: [{ who: TANSY, text: 'Her own recipe! In her own handwriting! She has drawn a little heart over the i in "die".' }],
  steps: [{
    kind: 'script', script: antidote, goal: 'Read it, find it, and put it in the pot IN ORDER',
    say: [{ who: TANSY, text: 'One thing at a time, left to right. And somebody stir! If it is not stirred it gives things back.' }, { text: 'The page has been torn. The back half will have to be tasted.' }],
    mob: mob(1250, 11, 3, { [HATCH]: 2, [GREY]: 1 }), after: { say: [{ who: TANSY, text: 'One sip each and… oh. OH. Is that what my own hands feel like? Come on. There is a whole harbour waiting for this.' }] },
  }],
  decor: [{ k: 'fangstone', x: 960, y: 700 }, { k: 'phials', x: 800, y: 330 }, { k: 'blackpool', x: 930, y: 640, s: 0.8 }, { k: 'moult', x: 1090, y: 640 }],
  notes: [{ x: 460, y: 300, title: 'Ration book, page one', text: 'KEEP THIS BOOK SAFE. If this book is lost you are to report to the desk and be passed over. Bring the book.' }],
  crates: [{ x: 1040, y: 600 }],
};

const mother: ScreenDef = {
  id: 'slime-mother', area: 'fang', backdrop: moultRoom, title: 'THE MOULT-MOTHER',
  enter: { x: 600, y: 660 }, exit: { x: 1130, y: 400, dir: 'e' }, den: { x: 110, y: 400 },
  ...brew({ kettles: [{ x: 600, y: 560 }, { x: 600, y: 230 }] }),
  walls: [[0, 0, 1200, 132], [0, 0, 235, 215], [965, 0, 235, 215], [0, 610, 165, 190], [1035, 610, 165, 190], [0, 0, 70, 800]].map(([x, y, w, h]): Solid => ({ kind: 'rect', x, y, w, h })).concat(teethWalls),
  intro: [{ text: 'It has been following you since the nursery. You are carrying the only thing on this isle it would like to eat.' }],
  steps: [{
    kind: 'script', script: moultMother, goal: 'Make her charge a fang. Then peel her',
    say: [{ who: TANSY, text: 'You cannot hurt the skin! She has a hundred skins! Get it OFF her!' }, { text: 'Stand behind one of the big white teeth. When she hooks herself on it, two of you get hold and pull.' }],
    mob: mob(1700, 10, 0, { [HOLLOW]: 3 }), after: { say: [{ who: TANSY, text: 'There is hardly anything of her in there. There never is, is there.' }] },
  }],
  decor: [{ k: 'cocoon', x: 200, y: 660 }, { k: 'bodies', x: 740, y: 640 }, { k: 'bodies', x: 470, y: 200 }],
  crates: [{ x: 1040, y: 300 }, { x: 200, y: 520 }],
};

// ── Stilthaven ───────────────────────────────────────────────────────

const gate: ScreenDef = {
  id: 'slime-charmer', area: 'stilthaven', at: { x: 640, y: 0 }, title: 'THE GATE IS ASLEEP',
  enter: { x: 660, y: 105 }, exit: { x: 660, y: 712, dir: 's' }, den: { x: 200, y: 190 },
  ...brew({ kettles: [{ x: 1070, y: 150 }, { x: 600, y: 580 }], side: (p) => (p.y < 214 ? 0 : p.y > 432 ? 2 : 1) }),
  intro: [{ text: 'The town keeps three snakes across its gate. They were put there to stop people leaving.' }],
  steps: [{
    kind: 'script', script: charmer, goal: 'Play them up, and carry the cure through underneath',
    say: [{ who: TANSY, text: 'They like a tune! One of you on the mat, playing. The rest go under while they sway. Bring the crates!' }, { text: 'When the pipe stops, they lie down. A reed dries out, so swap mats. There is one on the far side too.' }],
    mob: mob(1500, 8, 2, { [HATCH]: 1.5, [GREY]: 1 }), after: { say: [{ who: TANSY, text: 'Lovely. Somebody should have asked them what they wanted years ago.' }] },
  }],
  decor: [{ k: 'cobweb', x: 80, y: 600 }, { k: 'blackpool', x: 420, y: 620 }],
  // The rocks and the root the middle snake lies across: walk behind them, or that is a dead end.
  clear: [{ x: 880, y: 325 }, { x: 90, y: 335 }, { x: 215, y: 322 }],
  notes: [{ x: 640, y: 560, title: 'QUEUE THIS SIDE', text: 'New moon, one line, no talking. Someone has turned the sign round. The back says THANK YOU FOR QUEUING.' }],
  crates: [{ x: 620, y: 660 }],
};

const spans: ScreenDef = {
  id: 'slime-bridges', area: 'stilthaven', backdrop: stiltRoom, title: 'DROP THE BRIDGES',
  enter: { x: 292, y: 130 }, exit: { x: 356, y: 552, dir: 'w' }, den: { x: 105, y: 335 },
  ...brew({ kettles: [{ x: 640, y: 350 }, { x: 1090, y: 330 }, { x: 560, y: 600 }], side: deckOf }), walls: stiltWalls,
  intro: [{ text: 'Four spans between here and the last deep water. Everything on Fangmire that has died is coming down the road behind you.' }],
  steps: [{
    kind: 'script', script: bridges, goal: 'Get them over, get over, and cut it behind you',
    say: [{ who: TANSY, text: 'There are people in those huts! Hold the near end till they are across. Then you. THEN the ropes!' }, { text: 'A dropped span holds them until they have filled the gap. They will fill the gap.' }],
    mob: mob(1100, 13, 4, { [HATCH]: 1.5, [GREY]: 2, [TURNKEY]: 1, [HOLLOW]: 1.5 }),
    after: { say: [{ who: 'Captain Bilge', text: 'The Second Opinion, madam, and about time you had one! All aboard! Is that kettle WARM?' }, { who: TANSY, text: 'One cup each. There is no ration book. There is just a cup.' }] },
  }],
  crates: [{ x: 500, y: 350 }, { x: 900, y: 140 }, { x: 880, y: 610 }],
};

/** Set dressing only this isle has. */
const decor: NonNullable<JourneyDef['decor']> = {
  cobweb: { paint: (g, d) => { const s = 58 * (d.s ?? 1); for (const [w, c, a] of [[3.6, 0x0c0e0c, 0.35], [1.7, SILK, 0.8]] as const) { g.lineStyle(w, c, a); for (let i = 0; i < 9; i++) { const b = i * 0.698 + d.x; g.lineBetween(d.x, d.y, d.x + Math.cos(b) * s, d.y + Math.sin(b) * s * 0.6); } for (let r = 1; r < 6; r++) { g.beginPath(); for (let i = 0; i <= 9; i++) { const b = i * 0.698 + d.x, q = (s * r) / 5.6 * (0.93 + 0.07 * Math.sin(i * 3)); if (i) g.lineTo(d.x + Math.cos(b) * q, d.y + Math.sin(b) * q * 0.6); else g.moveTo(d.x + Math.cos(b) * q, d.y + Math.sin(b) * q * 0.6); } g.strokePath(); } } g.fillStyle(0x14100c, 1); g.fillCircle(d.x + s * 0.4, d.y - s * 0.12, 6); for (let i = 0; i < 4; i++) { g.lineStyle(1.8, 0x14100c, 1); for (const q of [-1, 1]) g.lineBetween(d.x + s * 0.4, d.y - s * 0.12, d.x + s * 0.4 + q * 11, d.y - s * 0.12 - 7 + i * 5); } g.fillStyle(0xc83a4a, 1); g.fillCircle(d.x + s * 0.4, d.y - s * 0.12, 2.6); } },
  // A skin nobody is in, over a pole.
  moult: { paint: (g, d) => { shadow(g, d.x, d.y + 6, 78); for (const q of [-1, 1]) post(g, d.x + q * 36, d.y, 66, 0x6a4e30, true); g.lineStyle(6, 0x140e08, 1); g.lineBetween(d.x - 44, d.y - 64, d.x + 44, d.y - 64); g.lineStyle(3, 0x9a7a4a, 1); g.lineBetween(d.x - 44, d.y - 65, d.x + 44, d.y - 65); for (const [x, h, w] of [[-20, 48, 21], [6, 56, 25], [28, 40, 16]]) { g.fillStyle(0x1c1a10, 1); g.fillRoundedRect(d.x + x - w / 2 - 2, d.y - 68, w + 4, h + 5, 8); for (let i = 0; i < h / 7; i++) { g.fillStyle(i % 2 ? 0xd8d0a4 : 0xb8b084, 1); g.fillRoundedRect(d.x + x - w / 2, d.y - 66 + i * 7, w * (1 - i * 0.03), 7.4, 3); } g.fillStyle(0xfffbe0, 0.35); g.fillRect(d.x + x - w / 2 + 3, d.y - 64, 3, h - 6); } } },
  // Somebody the Spymaster was saving.
  cocoon: { live: true, paint: (g, d, _r, t) => { const w = Math.max(0, Math.sin(t * 1.3 + d.x)) ** 6 * Math.sin(t * 30) * 4, x = d.x + w; shadow(g, d.x, d.y + 10, 50); g.lineStyle(2.4, SILK, 0.8); g.lineBetween(d.x, d.y - 80, x, d.y - 40); for (const q of [-1, 1]) g.lineBetween(d.x + q * 36, d.y + 10, x + q * 12, d.y - 12); g.fillStyle(0x14120e, 1); g.fillEllipse(x, d.y - 18, 44, 62); g.fillStyle(0xdadcd0, 1); g.fillEllipse(x, d.y - 18, 39, 57); g.fillStyle(0xffffff, 0.8); g.fillEllipse(x - 8, d.y - 28, 12, 28); for (let i = 0; i < 6; i++) { g.lineStyle(2, i % 2 ? 0xa8aca0 : 0xf8faf0, 0.9); g.lineBetween(x - 18, d.y - 38 + i * 8, x + 18, d.y - 33 + i * 8); } if (Math.sin(t * 0.7 + d.y) > -0.8) for (const q of [-1, 1]) { g.fillStyle(0x14120e, 1); g.fillCircle(x + q * 7, d.y - 30, 5); g.fillStyle(0xffffff, 1); g.fillCircle(x + q * 7, d.y - 30, 3.8); g.fillStyle(0x14120e, 1); g.fillCircle(x + q * 7 + Math.sin(t * 0.9) * 1.5, d.y - 30, 1.9); } } },
  phials: { paint: (g, d, r) => { shadow(g, d.x, d.y + 8, 84); g.fillStyle(0x140e08, 1); g.fillRoundedRect(d.x - 42, d.y - 38, 84, 48, 4); g.fillStyle(0x7a5836, 1); g.fillRoundedRect(d.x - 39, d.y - 35, 78, 42, 3); for (let k = 0; k < 2; k++) { g.fillStyle(0x2a1a10, 1); g.fillRect(d.x - 35, d.y - 32 + k * 19, 70, 16); for (let i = 0; i < 6; i++) { if (r() < 0.2) continue; const x = d.x - 30 + i * 12, y = d.y - 31 + k * 19; g.fillStyle(0xe8f4e0, 0.9); g.fillRoundedRect(x - 3.5, y + 1, 8, 13, 3); g.fillStyle(r() < 0.25 ? GOLD : VENOM, 1); g.fillRect(x - 2.5, y + 5 + r() * 3, 6, 6); g.fillStyle(0x9a6a3a, 1); g.fillRect(x - 1.5, y - 1, 4, 3); } } for (let i = 0; i < 3; i++) { g.fillStyle(VENOM, 0.45); g.fillEllipse(d.x - 26 + i * 28, d.y + 16 + r() * 6, 15, 5); } } },
  blackpool: { live: true, paint: (g, d, _r, t) => { const s = d.s ?? 1; fillPts(g, wobble(d.x, d.y, 74 * s, 32 * s, 0, d.x, 0.08), 0x10160a, 1); fillPts(g, wobble(d.x, d.y - 1, 66 * s, 27 * s, t * 0.8, d.x, 0.05), 0x1c2a14, 1); fillPts(g, wobble(d.x - 10 * s, d.y - 5 * s, 34 * s, 9 * s, t * 0.8, d.x, 0.08), 0x4a6a2a, 0.5); for (let i = 0; i < 4; i++) { const u = (t * 0.5 + i * 0.27) % 1, x = d.x + Math.sin(i * 4.3 + d.x) * 46 * s, y = d.y + Math.cos(i * 2.9) * 15 * s; if (u < 0.8) { const q = 7 * u * s; g.fillStyle(0x7aa83a, 0.9); g.fillCircle(x, y - q * 0.5, q); g.fillStyle(0xe0ffb0, 0.9); g.fillCircle(x - q * 0.3, y - q, q * 0.3); } else { g.lineStyle(2, 0xa8d86a, (1 - u) * 5); g.strokeEllipse(x, y, 40 * (u - 0.6) * s, 14 * (u - 0.6) * s); } } } },
  masks: { paint: (g, d) => { shadow(g, d.x, d.y + 6, 92); for (const q of [-1, 1]) post(g, d.x + q * 42, d.y, 60, 0x4a3a5a, true); g.fillStyle(0x140e18, 1); g.fillRect(d.x - 44, d.y - 58, 88, 8); g.fillRect(d.x - 44, d.y - 26, 88, 7); g.fillStyle(0x6a5478, 1); g.fillRect(d.x - 43, d.y - 57, 86, 4); g.fillRect(d.x - 43, d.y - 25, 86, 3); [0xf4ecdc, 0xc83a4a, 0xe0b84a, 0x4a8a7a, 0xf4ecdc, 0x7a5ab8].forEach((c, i) => { const x = d.x - 27 + (i % 3) * 27, y = d.y - 41 + Math.floor(i / 3) * 32; g.fillStyle(0x140e18, 1); g.fillEllipse(x, y, 23, 27); g.fillStyle(c, 1); g.fillEllipse(x, y, 19.5, 23.5); g.fillStyle(lit(c, 0.4), 0.7); g.fillEllipse(x - 4, y - 5, 6, 9); g.fillStyle(0x140e18, 1); for (const q of [-1, 1]) g.fillEllipse(x + q * 4.6, y - 3, 5.4, i % 2 ? 2.6 : 5); if (i % 3 === 0) { g.lineStyle(2, 0x140e18, 1); g.beginPath(); g.arc(x, y + 3, 4.5, 0.3, 2.8); g.strokePath(); } else if (i % 3 === 1) { g.fillEllipse(x, y + 6, 5, 5); } else { g.fillRect(x - 4, y + 5, 8, 2); } }); } },
  // Every grave on Fangmire has one, in case.
  gravebell: { live: true, paint: (g, d, _r, t) => { shadow(g, d.x, d.y + 6, 56); g.fillStyle(0x14121a, 1); g.fillRoundedRect(d.x - 23, d.y - 42, 40, 48, { tl: 18, tr: 18, bl: 2, br: 2 }); g.fillStyle(0x7a7a8a, 1); g.fillRoundedRect(d.x - 20, d.y - 39, 34, 44, { tl: 15, tr: 15, bl: 1, br: 1 }); g.fillStyle(0x9c9cb0, 1); g.fillRoundedRect(d.x - 17, d.y - 36, 9, 38, 4); for (let i = 0; i < 3; i++) { g.fillStyle(0x4a4a5a, 1); g.fillRect(d.x - 6, d.y - 26 + i * 8, 15 - i * 3, 2.6); } const w = Math.sin(t * 9 + d.x) * Math.max(0, Math.sin(t * 0.8 + d.x)) ** 8 * 7; g.lineStyle(5, 0x14121a, 1); g.lineBetween(d.x + 24, d.y + 6, d.x + 24, d.y - 46); g.lineBetween(d.x + 24, d.y - 46, d.x + 36, d.y - 46); g.lineStyle(2.2, 0xa8a8b8, 1); g.lineBetween(d.x + 24, d.y + 6, d.x + 24, d.y - 46); g.lineBetween(d.x + 24, d.y - 46, d.x + 36, d.y - 46); g.fillStyle(0x2a1c08, 1); g.fillTriangle(d.x + 36, d.y - 46, d.x + 28 + w, d.y - 28, d.x + 44 + w, d.y - 28); g.fillStyle(0xd8aa3a, 1); g.fillTriangle(d.x + 36, d.y - 43, d.x + 31 + w, d.y - 30, d.x + 41 + w, d.y - 30); g.fillCircle(d.x + 36 + w * 1.4, d.y - 27, 2.2); } },
  chains: { paint: (g, d, r) => { for (let i = 0; i < 3; i++) links(g, { x: d.x - 46 + r() * 14, y: d.y - 12 + i * 14 }, { x: d.x + 34 + r() * 14, y: d.y - 16 + i * 15 + r() * 8 }, [0x6a6a76, 0x7a6a5a, 0x5a5a68][i], 10 + r() * 10, 7); g.lineStyle(9, 0x100e12, 1); g.strokeEllipse(d.x + 54, d.y + 6, 26, 20); g.lineStyle(5, 0x8a8a96, 1); g.strokeEllipse(d.x + 54, d.y + 6, 26, 20); g.fillStyle(0x100e12, 1); g.fillCircle(d.x - 56, d.y + 6, 17); g.fillStyle(0x5a5a66, 1); g.fillCircle(d.x - 56, d.y + 6, 14.5); g.fillStyle(0xa8a8b8, 0.8); g.fillEllipse(d.x - 61, d.y, 8, 6); } },
  fangstone: { paint: (g, d) => { const s = d.s ?? 1; shadow(g, d.x, d.y + 4, 110 * s); fang(g, d.x - 26 * s, d.y, 66 * s, -8); fang(g, d.x + 24 * s, d.y + 4, 92 * s, 10); fang(g, d.x + 2 * s, d.y + 8, 40 * s, 0); for (let i = 0; i < 7; i++) { g.fillStyle(i % 2 ? 0x4a6a2a : 0x2e4a1c, 1); g.fillEllipse(d.x - 44 * s + i * 15 * s, d.y + 8 + (i % 3) * 3, 19 * s, 8 * s); } } },
};

export const SLIME_JOURNEY: JourneyDef = {
  isle: 'slime',
  name: 'Fangmire',
  tagline: 'Out through the snake, with your own blood against you',
  threat: 'THE BITE: you are already poisoned. It climbs. Drink at a kettle, and drink together',
  rating: 3,
  color: 0x8ad83a,
  kin: ['slime', 'death', 'shadow', 'bind', 'subterfuge', 'string'],
  rule: venom,
  husks: SLIME_DEAD,
  decor,
  leave: 'GET ABOARD THE SECOND OPINION',
  mood: { motes: [0xc8f08a, 0x7aa84a, 0xeaf4c8], fall: -0.5, sway: 70, count: 60, edge: [0x0a1206, 0x24360e], soot: 0.45 },
  prologue: [
    'Everybody on Fangmire was bitten in the cradle. Everybody had a cup a month, if they were good.',
    'Matriarch Nyxa poured the cup. Matriarch Nyxa has died in it.',
    'You had a drop of the water on the way in. It was only a drop. You can feel it from here.',
  ],
  epilogue: [
    'The Second Opinion goes out over the bar with two hundred people and one kettle.',
    'They queued for it. Nobody had told them to. It went twice round the mast.',
    'There was some left over. Nobody on board had ever seen that before.',
  ],
  sections: [
    { id: 'slough', name: 'The Slough', element: 'slime', screens: [nursery, sheds] },
    { id: 'web', name: 'The Web Court', element: 'string', screens: [web] },
    { id: 'umbral', name: 'The Umbral Court', element: 'shadow', screens: [umbral] },
    { id: 'grave', name: 'The Grave Court', element: 'death', screens: [grave] },
    { id: 'shackle', name: 'The Shackle Court', element: 'bind', screens: [shackle] },
    { id: 'cloak', name: 'The Cloak Court', element: 'subterfuge', screens: [cloak] },
    { id: 'fang', name: 'The Fang Court', element: 'slime', screens: [pot, mother] },
    { id: 'stilthaven', name: 'Stilthaven', element: 'slime', screens: [gate, spans] },
  ],
};
