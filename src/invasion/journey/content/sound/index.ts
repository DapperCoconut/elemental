import type { Solid } from '../../../../isles/IslesTypes';
import { mixC, shadow } from '../../../../isles/art/IsleArt';
import { isleHusk } from '../../JourneyScript';
import type { JourneyDef, Mob, ScreenDef } from '../../JourneyTypes';
import { fillPts, post, wobble } from '../kit';
import { GOLD, INK, SILK, orb, pipe, poly, quaver } from './art';
import { SOUND_DEAD } from './dead';
import { child, shout, strings } from './deep';
import { din, type DinData } from './din';
import { chord, sleepers } from './organ';
import { BOARDS, conductor, operaRoom, prompt, waltz } from './stage';
import { band, carillon, horn } from './street';

const SHUSHER = isleHusk('sound', 'shusher'), SOPRANO = isleHusk('sound', 'soprano');
const mob = (every: number, cap: number, burst: number, mix: Record<string, number> = {}): Mob => ({ every, cap, burst, mix: { 'jrn-runner': 2, ...mix } });
const ears = (d: DinData): Record<string, unknown> => d as Record<string, unknown>;
const PATTER = 'Patter', LARK = 'Lark';

// ── The Great Organ ──────────────────────────────────────────────────

const dormitory: ScreenDef = {
  id: 'sound-sleepers', area: 'organ', at: { x: 300, y: 1560 }, title: 'THE CHOIR IS ASLEEP',
  enter: { x: 600, y: 184 }, exit: { x: 600, y: 700, dir: 's' }, den: { x: 270, y: 640 },
  data: ears({}),
  intro: [{ text: 'The Maestro tied silk over their eyes so they would only listen. Then he fell, and nobody untied it.' }, { who: PATTER, text: 'She says: they hear EVERYTHING. She says it with her hands. I say it out loud. Sorry.' }],
  steps: [{
    kind: 'script', script: sleepers, goal: 'Ring a bell and they roll to it. Cross where they are not',
    say: [{ who: PATTER, text: 'One of you rings. The rest go round the back of them. Then hold it for the one who rang!' }, { text: 'Fighting is noise. The dial, top left, is how much of it they have heard.' }],
    mob: mob(1600, 8, 1), after: { open: ['door'], say: [{ who: PATTER, text: 'She says that was beautifully done. She says it is the first quiet thing she has seen anyone do.' }] },
  }],
  blockers: [{ id: 'door', kind: 'gate', rect: { x: 520, y: 688, w: 160, h: 26 } }],
  decor: [{ k: 'sheets', x: 420, y: 208 }, { k: 'sheets', x: 860, y: 640 }, { k: 'candles', x: 180, y: 345 }, { k: 'candles', x: 1010, y: 485 }, { k: 'sheets', x: 760, y: 488 }],
  notes: [{ x: 820, y: 208, title: 'Dormitory rules', text: 'Lights out at eight. No talking. No humming. No snoring (tenors). Anyone who dreams aloud will dream it again, properly, in front of the class.' }],
  crates: [{ x: 330, y: 345 }],
};

const loft: ScreenDef = {
  id: 'sound-chord', area: 'organ', at: { x: 300, y: 1000 }, title: 'THE GREAT ORGAN',
  enter: { x: 700, y: 352 }, exit: { x: 600, y: 700, dir: 's' }, den: { x: 1060, y: 500 },
  data: ears({ still: true }),
  steps: [{
    kind: 'script', script: chord, goal: 'Stand on the lit pedals, all at once, with the bellows full',
    say: [{ who: PATTER, text: 'She used to tune this. She says it can knock a man flat if you play it honestly.' }, { text: 'One treads the bellows. The rest take a lit pedal each. HOLD it.' }],
    mob: mob(1100, 12, 3, { [SOPRANO]: 2 }), after: { open: ['west'], say: [{ who: PATTER, text: 'That is the bar off the door. He tuned the lock to the biggest chord he knew. Naturally.' }] },
  }],
  blockers: [{ id: 'west', kind: 'gate', rect: { x: 520, y: 688, w: 160, h: 26 } }],
  decor: [{ k: 'pipefall', x: 180, y: 520 }, { k: 'sheets', x: 720, y: 440 }, { k: 'sheets', x: 240, y: 400 }, { k: 'cello', x: 720, y: 520 }, { k: 'candles', x: 520, y: 350 }],
  notes: [{ x: 500, y: 420, title: 'Pencilled on the organ case', text: 'Pipe 44 sticks when it is damp. Kick it. Pipe 45 only sticks when he is in a mood. Do not kick it. L. HALLOWAY, tuner.' }],
  crates: [{ x: 330, y: 480 }],
};

// ── The Hush Court ───────────────────────────────────────────────────

const nursery: ScreenDef = {
  id: 'sound-child', area: 'hush', at: { x: 1020, y: 420 }, title: 'HUSH, LITTLE ONE',
  enter: { x: 90, y: 480 }, exit: { x: 366, y: 700, dir: 's' }, den: { x: 1070, y: 580 },
  data: ears({ gongs: [{ x: 850, y: 340 }], carry: 0.75 }),
  intro: [{ text: 'It was against the law to make a sound in this court. There is a nursery in it. Think about that.' }],
  steps: [{
    kind: 'script', script: child, goal: 'Carry the little ones to the sledge without a peep',
    say: [{ who: 'Mother Batten', text: 'Four of them. Whoever carries, ROCK them when they grizzle. The rest of you, wind the boxes on the way!' }, { text: 'Hold E to rock her. A music box keeps her quiet while she is near it.' }],
    mob: mob(1350, 9, 2), after: { say: [{ who: 'Mother Batten', text: 'All four. Asleep, look. Bernadette as well. I am going to stand here a minute and enjoy it.' }] },
  }],
  decor: [{ k: 'drift', x: 230, y: 470 }, { k: 'drift', x: 1090, y: 470, s: 1.2 }, { k: 'drift', x: 620, y: 640 }, { k: 'toy', x: 850, y: 210 }, { k: 'toy', x: 1000, y: 190 }, { k: 'felt', x: 480, y: 250 }, { k: 'felt', x: 880, y: 560 }],
  notes: [{ x: 660, y: 200, title: 'By order', text: 'Snow is to fall more softly. Cats are to be spoken to. The wind has been written to twice, and the court awaits its reply.' }],
  crates: [{ x: 260, y: 330 }, { x: 760, y: 560 }],
};

// ── The Cavern Court ─────────────────────────────────────────────────

const dark: ScreenDef = {
  id: 'sound-shout', area: 'cavern', at: { x: 1140, y: 250 }, title: 'SAY SOMETHING',
  enter: { x: 1110, y: 470 }, exit: { x: 60, y: 470, dir: 'w' }, den: { x: 740, y: 640 },
  data: ears({ carry: 0.8 }), dark: 0.93,
  steps: [{
    kind: 'script', script: shout, goal: 'Shout at an ear-stone. Find the lost singers by the echo',
    say: [{ text: 'There are people sat in the dark in here, and holes in the floor. The echo shows you both, briefly.' }, { who: PATTER, text: 'Shout! I LOVE this one! Then run and get them. Then I shout again!' }],
    mob: mob(1500, 9, 2, { [SOPRANO]: 2 }), after: { say: [{ who: PATTER, text: 'They all lost their voices the same night. She says hers went first. He was practising.' }] },
  }],
  decor: [{ k: 'crystals', x: 520, y: 180 }, { k: 'crystals', x: 1090, y: 600 }, { k: 'crystals', x: 360, y: 640 }, { k: 'sheets', x: 860, y: 250 }],
  notes: [{ x: 990, y: 300, title: 'Cut into the rock', text: 'HELLO. And underneath, in the same hand, a week older and a good deal less sure of itself: hello?' }],
  crates: [{ x: 330, y: 600 }],
};

const harp: ScreenDef = {
  id: 'sound-strings', area: 'cavern', at: { x: 500, y: 420 }, title: 'THE HARP BRIDGE',
  enter: { x: 1120, y: 420 }, exit: { x: 60, y: 620, dir: 'w' }, den: { x: 1000, y: 640 },
  data: ears({ gongs: [{ x: 1050, y: 200 }], carry: 0.85 }),
  steps: [{
    kind: 'script', script: strings, goal: 'Tune all five strings and the bridge will lift',
    say: [{ who: PATTER, text: 'It only holds you up if it is in tune! She built it. She says it is not a design flaw, it is standards.' }, { text: 'Strike the fork: it shows where each string wants to be. Wind to the green and STOP.' }],
    mob: mob(1350, 10, 2), after: { open: ['deck'], say: [{ who: PATTER, text: 'She is crying. Good crying! Nobody has played it since. Walk ON it, go on, it likes that.' }] },
  }],
  // The old bridge went the night he did.
  walls: [{ kind: 'rect', x: 296, y: 100, w: 142, h: 72 }],
  blockers: [{ id: 'deck', kind: 'custom', rect: { x: 300, y: 594, w: 130, h: 60 }, paint: () => undefined }],
  decor: [{ k: 'oldbridge', x: 365, y: 136 }, { k: 'crystals', x: 980, y: 300 }, { k: 'crystals', x: 120, y: 330 }, { k: 'crystals', x: 150, y: 520 }, { k: 'sheets', x: 900, y: 450 }, { k: 'cello', x: 640, y: 640 }],
  notes: [{ x: 640, y: 200, title: 'Maintenance card', text: 'Tune weekly. Last tuned by L.H. Next tuned by L.H. Next tuned by L.H., if anyone has seen her.' }],
  crates: [{ x: 880, y: 560 }],
};

// ── The Masquerade Court ─────────────────────────────────────────────

const ball: ScreenDef = {
  id: 'sound-waltz', area: 'masque', at: { x: 220, y: 380 }, title: 'THE BALL IS STILL ON',
  enter: { x: 100, y: 300 }, exit: { x: 1150, y: 440, dir: 'e' }, den: { x: 1060, y: 150 },
  data: ears({ carry: 0.8 }), tint: 0xd0b8dc,
  intro: [{ text: 'They have been dancing since the night he fell. The way out is behind them, and it is very rude to cut in.' }],
  steps: [{
    kind: 'script', script: waltz, goal: 'Keep to the lights, two and two, for three figures',
    say: [{ who: 'The bandmaster', text: 'Nobody leaves before the last figure! House rules! Two to a light, and MOVE with it!' }, { text: 'Fight whoever cuts in, but do not leave your partner. And mind the couples.' }],
    mob: mob(1350, 9, 2, { [SHUSHER]: 1 }), after: { say: [{ who: 'The bandmaster', text: 'Oh, well DANCED. You may collect your coats. Mind how you go. Mind how everyone goes.' }] },
  }],
  decor: [{ k: 'masks', x: 420, y: 150 }, { k: 'masks', x: 200, y: 440 }, { k: 'masks', x: 1000, y: 470 }, { k: 'candles', x: 330, y: 470 }, { k: 'sheets', x: 1130, y: 260 }],
  notes: [{ x: 400, y: 470, title: 'A dance card', text: 'Every line is filled in with the same name, in the same careful writing. On the back: he did not come. Danced anyway. Lovely evening.' }],
  crates: [{ x: 880, y: 470 }],
};

// ── The Libretto Court ───────────────────────────────────────────────

const stageWalls: Solid[] = [
  { kind: 'rect', x: 0, y: 0, w: 1200, h: BOARDS.y }, { kind: 'rect', x: 0, y: BOARDS.y + BOARDS.h, w: 1200, h: 800 - BOARDS.y - BOARDS.h },
  { kind: 'rect', x: 0, y: 0, w: BOARDS.x, h: 800 }, { kind: 'rect', x: BOARDS.x + BOARDS.w, y: 0, w: 1200 - BOARDS.x - BOARDS.w, h: 800 },
];
const opera: ScreenDef = {
  id: 'sound-prompt', area: 'libretto', backdrop: operaRoom, title: 'THE SHOW GOES ON',
  enter: { x: 480, y: 585 }, exit: { x: 1080, y: 400, dir: 'e' }, den: { x: 600, y: 226 }, walls: stageWalls,
  data: ears({ carry: 0.6 }),
  intro: [{ text: 'You have come out on the stage. There is a full house. None of it is breathing.' }],
  steps: [{
    kind: 'script', script: prompt, goal: 'Follow the prompt-book. Work each cue as it meets the line',
    say: [{ who: PATTER, text: 'The book is open! Thunder, curtain, trapdoor! Go when it touches the RED LINE. Not before!' }, { text: 'Get to the next post early and wait. The machinery does not care which side it hits.' }],
    mob: mob(1000, 13, 4, { [SOPRANO]: 2 }), after: { say: [{ who: PATTER, text: 'They are clapping. Sort of. Bits are coming off. BOW! Bow and go LEFT! Other left!' }] },
  }],
  decor: [{ k: 'masks', x: 330, y: 230 }, { k: 'sheets', x: 860, y: 590 }, { k: 'cello', x: 850, y: 226 }],
  notes: [{ x: 420, y: 560, title: 'The prompter\'s last page', text: 'ACT V. All die. (Pencilled beside it, a thousand times over, smaller each time: again. again. again. again.)' }],
  crates: [{ x: 860, y: 300 }, { x: 340, y: 330 }],
};

// ── The Cathedral Court ──────────────────────────────────────────────

const nave: ScreenDef = {
  id: 'sound-conductor', area: 'cathedral', at: { x: 600, y: 740 }, title: 'FROM THE TOP',
  enter: { x: 600, y: 118 }, exit: { x: 600, y: 700, dir: 's' }, den: { x: 1010, y: 620 },
  data: ears({ still: true }),
  intro: [{ text: 'He kept time for the Maestro for thirty years. He has not been told that he can stop.' }],
  steps: [{
    kind: 'script', script: conductor, goal: 'Play the Conductor the WRONG instrument',
    say: [{ who: PATTER, text: 'Swords do nothing, he is in the MIDDLE of something! Play what he does NOT point at! He cannot bear it!' }, { text: 'Wrong notes make him lose his place. When he raises both hands, stand still.' }],
    mob: mob(2300, 6, 0), after: { say: [{ who: PATTER, text: 'He put his stick down. He looked so relieved. She has put it in her bag. She says it was hers first.' }] },
  }],
  decor: [{ k: 'candles', x: 240, y: 330 }, { k: 'candles', x: 960, y: 330 }, { k: 'sheets', x: 460, y: 200 }, { k: 'sheets', x: 760, y: 420 }, { k: 'sheets', x: 460, y: 590 }, { k: 'pipefall', x: 180, y: 620 }],
  notes: [{ x: 730, y: 620, title: 'A hymn board', text: 'Hymn 12. Hymn 12. Hymn 12. Hymn 12. Someone has turned the last card over and written on it: could we please have 13.' }],
  crates: [{ x: 180, y: 540 }, { x: 1010, y: 460 }],
};

// ── The Brass Court ──────────────────────────────────────────────────

const stand: ScreenDef = {
  id: 'sound-band', area: 'brass', at: { x: 600, y: 480 }, title: 'THE BAND PLAYS ON',
  enter: { x: 600, y: 130 }, exit: { x: 600, y: 700, dir: 's' }, den: { x: 1080, y: 420 },
  data: ears({}),
  intro: [{ text: 'The families are in the cellars behind you. There are four gaps in the street and one very loud machine.' }],
  steps: [{
    kind: 'script', script: band, goal: 'Board up the gaps, but only hammer in the LOUD bits',
    say: [{ who: 'A bandsman', text: 'Wind her up! While she is blaring they cannot hear a hammer. When she goes soft, you stop DEAD.' }, { text: 'Orange on the roll is loud. Somebody has to keep it wound.' }],
    mob: mob(1200, 11, 3), after: { open: ['street'], say: [{ who: 'A bandsman', text: 'Shut tight. We will stop here with her and play the slow ones. Off you go. Take the big horn!' }] },
  }],
  blockers: [{ id: 'street', kind: 'gate', rect: { x: 505, y: 690, w: 190, h: 26 } }],
  decor: [{ k: 'mute', x: 400, y: 170 }, { k: 'mute', x: 1100, y: 250 }, { k: 'cart', x: 770, y: 190 }, { k: 'sheets', x: 420, y: 460 }, { k: 'sheets', x: 790, y: 480 }, { k: 'luggage', x: 130, y: 420 }, { k: 'luggage', x: 420, y: 640 }],
  notes: [{ x: 790, y: 270, title: 'Programme for the evening', text: '1. March. 2. March. 3. A Slow March. 4. Interval (standing). 5. March. Requests may be put in writing. They will also be marches.' }],
  crates: [{ x: 130, y: 330 }, { x: 760, y: 610 }],
};

const pied: ScreenDef = {
  id: 'sound-horn', area: 'brass', at: { x: 0, y: 180 }, title: 'THE PIED HORN',
  enter: { x: 80, y: 560 }, exit: { x: 980, y: 700, dir: 's' }, den: { x: 1000, y: 180 },
  data: ears({ carry: 0.5 }),
  steps: [{
    kind: 'script', script: horn, goal: 'Blow, and they come. Mind you keep the pit between you',
    say: [{ who: 'A bandsman', text: 'They cannot help themselves, not with THAT horn! The parade ground fell in. Use it!' }, { text: 'Stand across the pit from them and hold E. A lungful is seven seconds. Then hand it on.' }],
    mob: mob(850, 14, 4), after: { say: [{ text: 'The pit is humming. It is nearly in tune.' }, { who: PATTER, text: 'DOWN the hill now! That is the harbour! That is the sea! I have never seen the sea! It is loud!' }] },
  }],
  decor: [{ k: 'mute', x: 180, y: 150 }, { k: 'mute', x: 330, y: 130 }, { k: 'sheets', x: 200, y: 400 }, { k: 'cello', x: 940, y: 560 }, { k: 'flagpole', x: 760, y: 150 }],
  notes: [{ x: 230, y: 480, title: 'Standing orders', text: 'The great horn is NOT to be blown indoors, near geese, at weddings, or towards anybody you would mind arriving.' }],
  crates: [{ x: 230, y: 300 }, { x: 620, y: 560 }],
};

// ── Carillon Quay ────────────────────────────────────────────────────

const quay: ScreenDef = {
  id: 'sound-carillon', area: 'carillon', at: { x: 960, y: 700 }, title: 'EIGHT TOLLS',
  enter: { x: 760, y: 230 }, exit: { x: 340, y: 700, dir: 's' }, den: { x: 1070, y: 510 },
  data: ears({ gongs: [{ x: 1090, y: 330 }], carry: 0.55 }), dark: 0.34, lights: [{ x: 600, y: 380, r: 190 }, { x: 340, y: 620, r: 150 }, { x: 760, y: 230, r: 120 }],
  intro: [{ text: 'Fog, right down to the water. There is a ship out in it, going slowly up and down, listening.' }],
  steps: [{
    kind: 'script', script: carillon, goal: 'Toll the bell eight times, and be silent after each',
    say: [{ who: LARK, text: 'I kept one word back. I was saving it. It was "ring".' }, { text: 'Two on the ropes. After every toll, hush: no fighting, no running. She has to hear it to find us.' }],
    mob: mob(1250, 10, 3, { [SHUSHER]: 1, [SOPRANO]: 1 }), after: { say: [{ who: LARK, text: 'Everybody ON! Patter, tell them. No. No, I will do it. EVERYBODY ON!' }] },
  }],
  decor: [{ k: 'mute', x: 440, y: 210 }, { k: 'mute', x: 820, y: 180 }, { k: 'luggage', x: 420, y: 520 }, { k: 'luggage', x: 470, y: 180 }, { k: 'sheets', x: 780, y: 480 }, { k: 'felt', x: 100, y: 400 }],
  notes: [{ x: 780, y: 300, title: 'Bell-ringer\'s card', text: 'One for a birth. Two for a fire. Eight for a ship. There has never been a number for "please". Eight will have to do.' }],
  crates: [{ x: 420, y: 330 }, { x: 760, y: 530 }],
};

// ── Bits and pieces ──────────────────────────────────────────────────

const decor: JourneyDef['decor'] = {
  // The Maestro's paper. There is a lot of it.
  sheets: { paint: (g, d, r) => { for (let i = 0; i < 6; i++) { const x = d.x + (r() - 0.5) * 92, y = d.y + (r() - 0.5) * 50, a = (r() - 0.5) * 1.6, c = Math.cos(a), s = Math.sin(a), P = (u: number, v: number): [number, number] => [x + u * c - v * s, y + u * s + v * c]; poly(g, [P(-14, -11), P(14, -11), P(14, 11), P(-14, 11)], INK, 0.7); poly(g, [P(-12.5, -9.5), P(12.5, -9.5), P(12.5, 9.5), P(-12.5, 9.5)], r() < 0.3 ? 0xe0d4b8 : 0xf6eedc); for (let n = 0; n < 4; n++) { g.lineStyle(1, 0x6a5a5a, 0.8); g.lineBetween(...P(-10, -6 + n * 4), ...P(10, -6 + n * 4)); if (r() < 0.8) { const q = P(-8 + r() * 16, -6 + n * 4); g.fillStyle(INK, 1); g.fillCircle(q[0], q[1], 1.7); } } } } },
  pipefall: { paint: (g, d) => { shadow(g, d.x, d.y + 12, 180, 30, 0.35); for (let i = 0; i < 3; i++) { const y = d.y - i * 13, x = d.x + (i - 1) * 16, tilt = (i - 1) * 9; poly(g, [[x - 82, y - 9 + tilt], [x + 76, y - 9 - tilt], [x + 76, y + 9 - tilt], [x - 82, y + 9 + tilt]], INK); poly(g, [[x - 79, y - 6.5 + tilt], [x + 74, y - 6.5 - tilt], [x + 74, y + 6.5 - tilt], [x - 79, y + 6.5 + tilt]], [0xb8903a, 0xc8a04a, 0xa8802e][i]); poly(g, [[x - 79, y - 5 + tilt], [x + 74, y - 5 - tilt], [x + 74, y - 2 - tilt], [x - 79, y - 2 + tilt]], 0xf0dc98); g.fillStyle(INK, 1); g.fillEllipse(x + 76, y - tilt, 10, 18); g.fillStyle(INK, 1); g.fillEllipse(x - 48, y + tilt * 0.6, 18, 7); } pipe(g, d.x - 60, d.y - 34, 15, 38, 0xb8903a); } },
  cello: { paint: (g, d) => { const { x, y } = d; shadow(g, x, y + 14, 110, 24, 0.35); const body = (k: number, c: number): void => { g.fillStyle(c, 1); g.fillEllipse(x - 20, y, 48 * k, 40 * k); g.fillEllipse(x + 12, y - 2, 40 * k, 32 * k); g.fillRect(x - 14, y - 11 * k, 24, 22 * k); }; body(1.1, INK); body(0.98, 0xa8542a); g.fillStyle(0xd88848, 0.8); g.fillEllipse(x - 24, y - 8, 26, 9); g.lineStyle(9, INK, 1); g.lineBetween(x + 26, y - 4, x + 66, y - 16); g.lineStyle(5, 0x4a2a1a, 1); g.lineBetween(x + 26, y - 4, x + 66, y - 16); g.fillStyle(INK, 1); g.fillCircle(x + 68, y - 17, 6); for (const s of [-1, 1]) { g.lineStyle(2.4, INK, 1); g.beginPath(); g.arc(x - 6, y + s * 11, 6, 0.4, 3.4); g.strokePath(); } for (let i = 0; i < 3; i++) { g.lineStyle(1.4, 0xe8e0d0, 0.9); g.beginPath(); g.moveTo(x - 24, y - 3 + i * 3); g.lineTo(x + 20 + i * 6, y - 20 - i * 9); g.strokePath(); } poly(g, [[x - 14, y - 19], [x - 4, y - 4], [x - 12, y + 18], [x - 17, y - 2]], 0x2a0f08); } },
  masks: { paint: (g, d, r) => { shadow(g, d.x, d.y + 14, 100, 22, 0.3); for (let i = 0; i < 6; i++) { const x = d.x + (r() - 0.5) * 78, y = d.y + (r() - 0.5) * 30, c = [0xfff4e4, GOLD, 0x5a3a7a, 0xb83a52, 0x3a7a7a][Math.floor(r() * 5)]; g.fillStyle(INK, 1); g.fillEllipse(x, y, 34, 22); g.fillStyle(c, 1); g.fillEllipse(x, y, 30, 18); g.fillStyle(mixC(c, 0xffffff, 0.4), 1); g.fillEllipse(x - 3, y - 5, 17, 4); for (const s of [-1, 1]) { g.fillStyle(INK, 1); g.fillEllipse(x + s * 7, y, 9, 6); } if (r() < 0.6) for (let n = -1; n < 2; n++) { g.lineStyle(4.4, INK, 1); g.lineBetween(x + n * 5, y - 9, x + n * 12, y - 24); g.lineStyle(2.6, mixC(c, 0xe86a8a, 0.5), 1); g.lineBetween(x + n * 5, y - 9, x + n * 12, y - 24); } } } },
  drift: { paint: (g, d) => { const s = d.s ?? 1; g.fillStyle(0x5a6a8a, 0.3); g.fillEllipse(d.x, d.y + 12 * s, 130 * s, 30 * s); fillPts(g, wobble(d.x, d.y, 60 * s, 23 * s, 0, d.x, 0.09), 0xb8c8e0, 1); fillPts(g, wobble(d.x - 3, d.y - 5 * s, 53 * s, 18 * s, 0, d.x, 0.09), 0xeaf2fc, 1); fillPts(g, wobble(d.x - 12 * s, d.y - 11 * s, 28 * s, 8 * s, 0, d.y, 0.1), 0xffffff, 1); } },
  oldbridge: { paint: (g, { x, y }) => { g.fillStyle(0x0a0d14, 1); g.fillRect(x - 65, y - 32, 130, 64); g.fillStyle(0x05060a, 1); g.fillRect(x - 48, y - 32, 96, 64); for (const s of [-1, 1]) { for (let i = 0; i < 3; i++) { const px = x + s * (60 - i * 12), drop = i * i * 4; g.fillStyle(INK, 1); g.fillRoundedRect(px - 6, y - 30 + drop, 12, 58 - i * 9, 3); g.fillStyle(i % 2 ? 0x8a6238 : 0x9a7042, 1); g.fillRoundedRect(px - 4, y - 28 + drop, 8, 54 - i * 9, 2); } for (const e of [-26, 24]) { g.lineStyle(3, 0xc8a868, 1); g.beginPath(); g.moveTo(x + s * 66, y + e); g.lineTo(x + s * 40, y + e + 14); g.lineTo(x + s * 34, y + e + 34); g.strokePath(); } } } },
  // Felt over the lantern, felt over the bell, felt over the letterbox.
  felt: { live: true, paint: (g, d, _r, t) => { post(g, d.x, d.y, 58, 0x4a4a62, true); g.fillStyle(0xffd890, 0.08 + 0.02 * Math.sin(t * 5 + d.x)); g.fillCircle(d.x, d.y - 62, 42); g.fillStyle(INK, 1); g.fillRoundedRect(d.x - 14, d.y - 80, 28, 32, 9); g.fillStyle(0xe8b860, 0.9); g.fillRoundedRect(d.x - 10, d.y - 74, 20, 24, 6); poly(g, [[d.x - 17, d.y - 66], [d.x - 12, d.y - 86], [d.x + 12, d.y - 86], [d.x + 17, d.y - 66], [d.x + 7, d.y - 58], [d.x - 6, d.y - 62]], INK); poly(g, [[d.x - 14, d.y - 67], [d.x - 10, d.y - 83], [d.x + 10, d.y - 83], [d.x + 14, d.y - 67], [d.x + 6, d.y - 61], [d.x - 6, d.y - 65]], 0x7a6a9a); } },
  crystals: { live: true, paint: (g, d, _r, t) => { g.fillStyle(0x05060a, 0.4); g.fillEllipse(d.x, d.y + 8, 84, 22); for (const [dx, h, w, l] of [[-24, 34, 9, -7], [22, 40, 10, 8], [-6, 58, 12, -2], [10, 26, 8, 5]]) { const c = [0x6ad0d8, 0x8ab8f0, 0xa89af0][Math.abs(dx) % 3]; poly(g, [[d.x + dx - w - 2, d.y + 9], [d.x + dx - w * 0.8 + l - 2, d.y - h * 0.7], [d.x + dx + l, d.y - h - 3], [d.x + dx + w * 0.8 + l + 2, d.y - h * 0.7], [d.x + dx + w + 2, d.y + 9]], INK); poly(g, [[d.x + dx - w, d.y + 7], [d.x + dx - w * 0.8 + l, d.y - h * 0.7], [d.x + dx + l, d.y - h], [d.x + dx + w * 0.8 + l, d.y - h * 0.7], [d.x + dx + w, d.y + 7]], c); poly(g, [[d.x + dx - w, d.y + 7], [d.x + dx - w * 0.8 + l, d.y - h * 0.7], [d.x + dx + l, d.y - h], [d.x + dx + l * 0.4, d.y + 7]], mixC(c, 0xffffff, 0.45)); } const u = (t * 0.4 + d.x * 0.013) % 1; g.lineStyle(2, 0xb8f0f8, 0.4 * (1 - u)); g.strokeEllipse(d.x, d.y - 20, 40 + u * 70, 30 + u * 50); } },
  // Townspeople of the Brass Court and the quay: a ribbon at the throat, a finger up. They cannot say it, so they show you.
  mute: { live: true, paint: (g, d, _r, t) => { const { x, y } = d, c = [0x5a7aa8, 0xa85a5a, 0x5a8a6a][Math.floor(x / 7) % 3], w = Math.sin(t * 2 + x) * 3; g.fillStyle(0x0a0a14, 0.3); g.fillEllipse(x, y + 16, 40, 11); orb(g, x, y, 15, 0xe0b088, 0, [{ x: x - 16, y: y + 3 }, { x: x + 9, y: y + 1 }], 0x5a3a2a); poly(g, [[x - 15, y + 5], [x + 15, y + 5], [x + 13, y + 14], [x - 13, y + 14]], c); g.fillStyle(SILK, 1); g.fillRoundedRect(x - 14, y + 3, 28, 5, 2); poly(g, [[x + 11, y + 6], [x + 20, y + 12 + w], [x + 12, y + 14 + w]], SILK); for (const s of [-1, 1]) { g.fillStyle(0xffffff, 1); g.fillCircle(x + s * 5, y - 5, 4); g.fillStyle(INK, 1); g.fillCircle(x + s * 5 + Math.sin(t * 0.7 + x) * 1.4, y - 5, 2); } g.fillStyle(INK, 1); g.fillRoundedRect(x - 16, y - 21, 32, 9, 4); g.fillRoundedRect(x - 10, y - 28, 20, 10, 5); g.fillStyle(c, 1); g.fillRoundedRect(x - 14, y - 19.5, 28, 5.5, 3); g.fillRoundedRect(x - 8, y - 26, 16, 8, 4); if (Math.sin(t * 0.8 + x) > 0.7) quaver(g, x + 24, y - 24, 0.8, 0x9a9ab0, 0.6); } },
};

export const SOUND_JOURNEY: JourneyDef = {
  isle: 'sound',
  name: 'Choirholm',
  tagline: 'Out through a choir that cannot see you, and hears everything',
  threat: 'THEY HUNT BY EAR: they walk to the loudest thing. Fighting is loud. So is running. Too much, and they ALL come',
  rating: 3,
  color: 0xd85a7a,
  kin: ['sound', 'echo', 'silence', 'illusion', 'passion', 'paper'],
  rule: din,
  husks: SOUND_DEAD,
  decor,
  leave: 'GET ABOARD THE ENCORE',
  mood: { motes: [0xf4e8d0, 0xd8a0c0], fall: 0.7, sway: 40, count: 46, edge: [0x1a0c18, 0x3a1830], soot: 0.4 },
  prologue: [
    'Maestro Cadenza took every voice on Choirholm and gave them all the same song.',
    'Now he is dead, and so is the choir, and they are still waiting for the note.',
    'Lark Halloway tuned his organ. She has no voice, one mynah bird, and a way down to the harbour.',
  ],
  epilogue: [
    'The Encore goes out in the fog with every bell on her tied up in socks.',
    'About a mile off, Bernadette starts to cry. Nobody hushes her.',
    'Then somebody laughs, quite loudly, and claps a hand over their mouth, and takes it away again.',
  ],
  sections: [
    { id: 'organ', name: 'The Great Organ', element: 'sound', screens: [dormitory, loft] },
    { id: 'hush', name: 'The Hush Court', element: 'silence', screens: [nursery] },
    { id: 'cavern', name: 'The Cavern Court', element: 'echo', screens: [dark, harp] },
    { id: 'masque', name: 'The Masquerade Court', element: 'illusion', screens: [ball] },
    { id: 'libretto', name: 'The Libretto Court', element: 'paper', screens: [opera] },
    { id: 'cathedral', name: 'The Cathedral Court', element: 'passion', screens: [nave] },
    { id: 'brass', name: 'The Brass Court', element: 'sound', screens: [stand, pied] },
    { id: 'carillon', name: 'Carillon Quay', element: 'sound', screens: [quay] },
  ],
};
