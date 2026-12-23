import { mixC, shadow } from '../../../../isles/art/IsleArt';
import { isleHusk } from '../../JourneyScript';
import type { JourneyDef, Mob, ScreenDef } from '../../JourneyTypes';
import { fillPts, wobble } from '../kit';
import { line, mural, sigil } from './courts';
import { mirrors, rails } from './crown';
import { LIGHT_DEAD } from './dead';
import { canopy, CHARGE, trial, wisps } from './gorge';
import { moth, noon, type SunData } from './noon';
import { eclipse, herald } from './plaza';
import { lastLight, shadows } from './quay';

const CLEAR = isleHusk('light', 'clear'), USHER = isleHusk('light', 'usher'), CENSOR = isleHusk('light', 'censor');
const mob = (every: number, cap: number, burst: number, mix: Record<string, number> = {}): Mob => ({ every, cap, burst, mix: { 'jrn-runner': 1, [CLEAR]: 3, ...mix } });
const sun = (d: SunData): Record<string, unknown> => d as Record<string, unknown>;
const SABLE = 'Sable Merrow';

// ── The Palace: the Heliostat ────────────────────────────────────────

const crown: ScreenDef = {
  id: 'light-crown', area: 'heliostat', at: { x: 300, y: 320 }, title: 'THE CROWN OF MIRRORS',
  enter: { x: 600, y: 130 }, exit: { x: 600, y: 712, dir: 's' }, den: { x: 930, y: 640 },
  data: sun({ cast: 'glass', from: 4, cycle: 25, shade: [{ at: [{ x: 420, y: 420 }, { x: 250, y: 400 }, { x: 460, y: 420 }], rx: 118, ry: 76 }, { at: [{ x: 820, y: 420 }, { x: 960, y: 420 }, { x: 740, y: 440 }], rx: 118, ry: 76 }] }),
  intro: [{ text: 'Auriel nailed the sun up over this room. He is gone. The nail is still in.' }, { who: SABLE, text: 'I am the one you can see through. Follow the moth. She is the only one of us who knows where it is dark.' }],
  steps: [{
    kind: 'script', script: mirrors, goal: 'Turn the glasses until the beam burns through the lock',
    say: [{ text: 'Wax locks. The light comes in at the top: send it glass to glass, and into the one with the arrow.' }, { who: SABLE, text: 'Mind the time. When it says noon, be standing in a shadow. They move.' }],
    mob: mob(1250, 10, 3), after: { open: ['seal'], say: [{ who: SABLE, text: 'I used to be frightened of that door. It is only a door.' }] },
  }],
  blockers: [{ id: 'seal', kind: 'gate', rect: { x: 520, y: 700, w: 160, h: 26 } }],
  decor: [{ k: 'shards', x: 150, y: 340 }, { k: 'shards', x: 1060, y: 620 }, { k: 'shards', x: 700, y: 330, s: 0.8 }, { k: 'bodies', x: 170, y: 660 }, { k: 'bodies', x: 1080, y: 330 }],
  notes: [{ x: 460, y: 160, title: 'Orders for the Day', text: 'DAY: Noon. EVENING: Noon. NIGHT: see Day. Underneath, very small, in pencil: "Happy birthday to me. 22 years. Still noon."' }],
  crates: [{ x: 200, y: 480 }],
};

const gallery: ScreenDef = {
  id: 'light-lens', area: 'heliostat', at: { x: 300, y: 1560 }, title: 'THE BURNING GLASS',
  enter: { x: 600, y: 200 }, exit: { x: 600, y: 706, dir: 's' }, den: { x: 890, y: 260 },
  data: sun({ still: true }),
  steps: [{
    kind: 'script', script: rails, goal: 'Steer the burning spot onto the chain. One crank each way',
    say: [{ text: 'One crank runs it left and right. The other runs it up and down. They are a long way apart, on purpose.' }, { text: 'Let go and take hold again to run it the other way. The dead will walk straight into it. You do not have to.' }],
    mob: mob(1250, 10, 3, { [USHER]: 1 }), after: { open: ['bar'], say: [{ who: SABLE, text: 'They used that on people, you know. It is nice to see it do a bit of work.' }] },
  }],
  blockers: [{ id: 'bar', kind: 'gate', rect: { x: 520, y: 688, w: 160, h: 26 } }],
  decor: [{ k: 'shards', x: 520, y: 360 }, { k: 'shards', x: 660, y: 480 }, { k: 'bodies', x: 350, y: 220 }, { k: 'statue', x: 90, y: 300 }, { k: 'statue', x: 1110, y: 300 }],
  notes: [{ x: 450, y: 210, title: 'A lens-grinder\'s tally', text: 'Lenses ground: 4,116. Shadows cast by self: 0. "Doctor says this is normal now. Doctor also a bit see-through."' }],
  crates: [{ x: 600, y: 400 }],
};

// ── The Arcane Court ─────────────────────────────────────────────────

const circle: ScreenDef = {
  id: 'light-sigil', area: 'arcane', at: { x: 600, y: 300 }, title: 'WHAT HOLDS THE SUN UP',
  enter: { x: 600, y: 100 }, exit: { x: 1150, y: 398, dir: 'e' }, den: { x: 250, y: 380 },
  data: sun({ cast: 'cloud', from: 1, cycle: 26, shade: [{ at: [{ x: 470, y: 440 }, { x: 640, y: 300 }, { x: 560, y: 480 }], rx: 126, ry: 74 }, { at: [{ x: 820, y: 460 }, { x: 330, y: 480 }, { x: 860, y: 420 }], rx: 112, ry: 70 }] }),
  intro: [{ text: 'Three great sigils pin the mirrors to the sun. Walk them again, and they let go.' }],
  steps: [{
    kind: 'script', script: sigil, goal: 'Walk the light along the lines before they fade',
    say: [{ text: 'Stand on the light and walk it down the line. Every stroke has to be burning when you finish the last.' }, { text: 'Their feet put the lines out. Keep them off the floor. All of the floor.' }],
    mob: mob(1200, 11, 3), after: { say: [{ who: SABLE, text: 'Did you feel that? The sun moved. Only a little. Like somebody shifting in a chair.' }] },
  }],
  decor: [{ k: 'candlering', x: 180, y: 620 }, { k: 'candlering', x: 1030, y: 610 }, { k: 'spellbooks', x: 330, y: 160 }, { k: 'spellbooks', x: 900, y: 180 }, { k: 'bodies', x: 1010, y: 200 }, { k: 'shards', x: 400, y: 660 }],
  notes: [{ x: 980, y: 520, title: 'Marked homework', text: '"Describe a star." The answer: "A small sun that is shy." A red pen has written SEE ME. A different pen has written "10/10, best yet".' }],
  crates: [{ x: 210, y: 500 }],
};

// ── The Mural Court ──────────────────────────────────────────────────

const wall: ScreenDef = {
  id: 'light-mural', area: 'mural', at: { x: 220, y: 60 }, title: 'PAINT IT DARK',
  enter: { x: 1010, y: 110 }, exit: { x: 1010, y: 706, dir: 's' }, den: { x: 200, y: 350 },
  data: sun({ cast: 'awning', from: 2, cycle: 25, shade: [{ at: [{ x: 480, y: 420 }, { x: 560, y: 520 }, { x: 420, y: 450 }], rx: 116, ry: 68 }, { at: [{ x: 800, y: 480 }, { x: 930, y: 440 }, { x: 760, y: 420 }], rx: 122, ry: 70 }] }),
  intro: [{ who: 'A painter', text: 'Twenty-two years of noon on that wall. I have never been allowed so much as a purple.' }],
  steps: [{
    kind: 'script', script: mural, goal: 'Mix the paints and fill the night in by number',
    say: [{ who: 'A painter', text: 'Two pots make a colour! Red and blue, violet! Blue and yellow, green! Dip, dip, THROW!' }, { text: 'Or bump two buckets together. That mixes them as well.' }],
    mob: mob(1250, 10, 3), after: { say: [{ who: 'A painter', text: 'That is what I kept seeing with my eyes shut. That is it exactly.' }] },
  }],
  decor: [{ k: 'splash', x: 520, y: 650 }, { k: 'splash', x: 820, y: 660 }, { k: 'splash', x: 330, y: 660 }, { k: 'splash', x: 1080, y: 560 }, { k: 'easel', x: 1080, y: 420 }, { k: 'bodies', x: 1100, y: 640 }],
  notes: [{ x: 900, y: 380, title: 'Censor\'s ledger', text: 'Shadows removed today: 41. Of which cats: 6. "One cat came back for it. Let it. Told nobody."' }],
  crates: [{ x: 330, y: 490 }],
};

// ── The Workshop Court ───────────────────────────────────────────────

const works: ScreenDef = {
  id: 'light-line', area: 'workshop', at: { x: 880, y: 560 }, title: 'THE LAST SHIFT',
  enter: { x: 340, y: 140 }, exit: { x: 330, y: 706, dir: 's' }, den: { x: 1040, y: 560 },
  data: sun({ cast: 'awning', from: 3, cycle: 26, shade: [{ at: [{ x: 480, y: 360 }, { x: 640, y: 330 }, { x: 420, y: 340 }], rx: 124, ry: 72 }, { at: [{ x: 880, y: 340 }, { x: 960, y: 320 }, { x: 800, y: 340 }], rx: 124, ry: 72 }] }),
  steps: [{
    kind: 'script', script: line, goal: 'Fit the missing part as each automaton goes by',
    say: [{ who: 'A foreman, quite see-through', text: 'Belt will not stop! Head, arms, wheel, heart! Card over its head says what it is short of!' }, { text: 'A finished one gets down and walks straight at the dead. An unfinished one goes in the crusher.' }],
    mob: mob(1200, 11, 3, { [CENSOR]: 0.8 }), after: { say: [{ who: 'A foreman, quite see-through', text: 'Shift over! I have wanted to say that for twenty-two years. SHIFT OVER!' }] },
  }],
  decor: [{ k: 'cogs', x: 200, y: 470 }, { k: 'cogs', x: 660, y: 540 }, { k: 'cogs', x: 1110, y: 640 }, { k: 'shards', x: 420, y: 600 }, { k: 'bodies', x: 480, y: 520 }],
  notes: [{ x: 460, y: 480, title: 'Suggestion box', text: 'One slip inside: "Could we have a window that opens on something else." On the back, a reply: "Such as?" Nobody had an answer.' }],
  crates: [{ x: 280, y: 520 }],
};

// ── The Tribunal Court ───────────────────────────────────────────────

const court: ScreenDef = {
  id: 'light-trial', area: 'tribunal', at: { x: 60, y: 620 }, title: 'THE COURT IS STILL SITTING',
  enter: { x: 1140, y: 170 }, exit: { x: 600, y: 706, dir: 's' }, den: { x: 160, y: 600 },
  data: sun({ cast: 'cloud', from: 2, cycle: 27, shade: [{ at: [{ x: 640, y: 500 }, { x: 760, y: 560 }, { x: 560, y: 500 }], rx: 124, ry: 72 }, { at: [{ x: 930, y: 380 }, { x: 460, y: 540 }, { x: 960, y: 375 }], rx: 112, ry: 68 }] }),
  intro: [{ text: 'Nobody told the court it was over. The gate will not open until the last three cases are heard.' }],
  steps: [{
    kind: 'script', script: trial, goal: 'Weigh the evidence. Leave off the forgeries',
    say: [{ who: 'The Court', text: CHARGE }, { who: SABLE, text: 'Put each thing in the pan it speaks for. Not the made-up ones! A true thing throws a shadow.' }],
    mob: mob(1250, 10, 3), after: { say: [{ who: SABLE, text: 'I was tried here. Nine seconds. They had the verdict painted on the wall already.' }] },
  }],
  decor: [{ k: 'papers', x: 860, y: 590 }, { k: 'papers', x: 520, y: 510 }, { k: 'papers', x: 380, y: 610 }, { k: 'chair', x: 1010, y: 460 }, { k: 'bodies', x: 1080, y: 640 }],
  notes: [{ x: 1060, y: 250, title: 'The Bleaching List', text: 'Shade-thieves, by offence: under a cart, 9. Behind a door, 31. Behind own eyelids, 1. "Case dropped. Accused fell asleep."' }],
  crates: [{ x: 460, y: 640 }],
};

// ── The Lantern Court ────────────────────────────────────────────────

const lanterns: ScreenDef = {
  id: 'light-wisps', area: 'lantern', at: { x: 860, y: 400 }, title: 'OUT OF THEIR JARS',
  enter: { x: 1130, y: 390 }, exit: { x: 390, y: 706, dir: 's' }, den: { x: 210, y: 150 },
  data: sun({ cast: 'cloud', from: 4, cycle: 26, shade: [{ at: [{ x: 640, y: 480 }, { x: 540, y: 560 }, { x: 700, y: 440 }], rx: 126, ry: 72 }, { at: [{ x: 330, y: 340 }, { x: 260, y: 460 }, { x: 420, y: 560 }], rx: 112, ry: 70 }] }),
  tint: 0xe4e8f8,
  intro: [{ text: 'The lanterns have burst, and the souls are loose. They are not dangerous. They are very shy.' }],
  steps: [{
    kind: 'script', script: wisps, goal: 'Herd the wisps into the great lantern',
    say: [{ text: 'They run from you. So get round the far side, and be alarming in the right direction.' }, { who: SABLE, text: 'And one of you hold the door. It shuts by itself, and they do so hate a door.' }],
    mob: mob(1300, 10, 3), after: { say: [{ who: SABLE, text: 'We will not leave them hung up. We will find them somewhere dark, and let them go out properly.' }] },
  }],
  decor: [{ k: 'lamplet', x: 480, y: 240 }, { k: 'lamplet', x: 700, y: 640 }, { k: 'lamplet', x: 960, y: 680 }, { k: 'lamplet', x: 120, y: 620 }, { k: 'shards', x: 820, y: 400 }, { k: 'bodies', x: 1060, y: 480 }],
  notes: [{ x: 700, y: 240, title: 'A label, tied to nothing', text: 'NAME: Aunt Pell. BRIGHTNESS: fair. REMARKS: "goes dim when we argue. We have stopped arguing. She is bored."' }],
  crates: [{ x: 1000, y: 400 }],
};

const noShade: ScreenDef = {
  id: 'light-canopy', area: 'lantern', at: { x: 860, y: 760 }, title: 'NO SHADE FROM HERE TO NOON',
  enter: { x: 980, y: 335 }, exit: { x: 340, y: 706, dir: 's' }, den: { x: 240, y: 190 },
  data: sun({ still: true }),
  intro: [{ text: 'The road to the Noon Court. There is not one shadow on it. So we are bringing our own.' }],
  steps: [{
    kind: 'script', script: canopy, goal: 'Take a pole each, and carry the shade between you',
    say: [{ text: 'Four poles, one cloth. Walk your pole to its mark, and nobody gets ahead of anybody.' }, { who: SABLE, text: 'There are people sitting out there. They have stopped noticing. Bring them in, would you?' }],
    mob: mob(1350, 9, 2), after: { say: [{ who: SABLE, text: 'Six of us in one shadow. There is a law against that. There WAS a law against that.' }] },
  }],
  decor: [{ k: 'lamplet', x: 1080, y: 560 }, { k: 'bodies', x: 580, y: 610 }, { k: 'bodies', x: 120, y: 480 }, { k: 'shards', x: 900, y: 610 }, { k: 'luggage', x: 480, y: 160 }],
  notes: [{ x: 1090, y: 520, title: 'Dusk Ticket, unused', text: 'ONE HOUR. NOT TRANSFERABLE. On the back: "Give it to Mam, she won\'t take it, tell her it expires today. It doesn\'t. Tell her."' }],
  crates: [{ x: 440, y: 420 }],
};

// ── The Noon Court ───────────────────────────────────────────────────

const orrery: ScreenDef = {
  id: 'light-eclipse', area: 'noon', at: { x: 600, y: 450 }, title: 'THREE DISCS',
  enter: { x: 600, y: 110 }, exit: { x: 1150, y: 390, dir: 'e' }, den: { x: 900, y: 660 },
  data: sun({ cast: 'glass', veil: true, from: 0, cycle: 24, shade: [{ at: [{ x: 250, y: 470 }, { x: 200, y: 440 }, { x: 300, y: 330 }], rx: 122, ry: 76 }, { at: [{ x: 950, y: 440 }, { x: 990, y: 440 }, { x: 890, y: 330 }], rx: 116, ry: 74 }, { at: [{ x: 600, y: 590 }, { x: 540, y: 600 }, { x: 680, y: 590 }], rx: 110, ry: 66 }] }),
  intro: [{ text: 'The Burning Glass throws the sun on the floor of the Noon Court. The old sky-clock still hangs over it: three discs, on three chains.' }],
  steps: [{
    kind: 'script', script: eclipse, goal: 'Haul all three discs across the sun, and hold them there',
    say: [{ who: SABLE, text: 'It was called an eclipse. My grandmother saw one. She said the birds went to bed.' }, { text: 'Each disc slides back when you let go. Stop it in the green, and keep it there until all three are.' }],
    mob: mob(1250, 10, 3), after: { say: [{ text: 'Dark. In the middle of the day. Somewhere across the square, something with a bell starts to shout.' }] },
  }],
  decor: [{ k: 'dial', x: 340, y: 130 }, { k: 'dial', x: 860, y: 130 }, { k: 'bodies', x: 420, y: 640 }, { k: 'bodies', x: 1080, y: 300 }, { k: 'shards', x: 780, y: 660 }],
  notes: [{ x: 440, y: 190, title: 'NOTICE', text: 'The sky-clock is retired. The time is Noon. Persons asking the time will be told the time. The time is Noon.' }],
  crates: [{ x: 110, y: 560 }],
};

const square: ScreenDef = {
  id: 'light-herald', area: 'noon', at: { x: 1180, y: 620 }, title: 'TWELVE O\'CLOCK',
  enter: { x: 180, y: 330 }, exit: { x: 1150, y: 260, dir: 'e' }, den: { x: 860, y: 640 },
  data: sun({ still: true }),
  steps: [{
    kind: 'script', script: herald, goal: 'At the twelfth stroke, have a mirror on him',
    say: [{ who: 'The Noon Herald', text: 'OYEZ! OYEZ! IT IS NOON! IT HAS ALWAYS BEEN NOON! WHO PUT THAT OUT?' }, { who: SABLE, text: 'He rings twelve and everything in the open burns. Except behind a glass. Show him his own noon!' }],
    mob: mob(2300, 6, 0), after: { say: [{ text: 'The bell rolls round on its rim, and stops. It is, for the first time, about ten past.' }, { who: SABLE, text: 'The mirrors are letting go. Look at your feet. You have all got LONGER.' }] },
  }],
  decor: [{ k: 'dial', x: 560, y: 130 }, { k: 'dial', x: 240, y: 520 }, { k: 'shards', x: 520, y: 360 }, { k: 'shards', x: 860, y: 340 }, { k: 'bodies', x: 240, y: 200 }],
  crates: [{ x: 220, y: 420 }, { x: 900, y: 160 }],
};

// ── Meridian Quay ────────────────────────────────────────────────────

const customs: ScreenDef = {
  id: 'light-shadows', area: 'meridian', at: { x: 700, y: 380 }, title: 'LOST PROPERTY',
  enter: { x: 600, y: 110 }, exit: { x: 600, y: 706, dir: 's' }, den: { x: 1090, y: 290 },
  data: sun({ cast: 'cloud', from: 0, cycle: 27, shade: [{ at: [{ x: 600, y: 390 }, { x: 460, y: 420 }, { x: 700, y: 410 }], rx: 134, ry: 78 }, { at: [{ x: 420, y: 620 }, { x: 660, y: 630 }, { x: 560, y: 620 }], rx: 128, ry: 68 }] }),
  tint: 0xffe4c4,
  intro: [{ text: 'The Customs of Clarity kept every shadow it ever took, in a box. The box has come open.' }],
  steps: [{
    kind: 'script', script: shadows, goal: 'Catch the loose shadows and give them back',
    say: [{ who: SABLE, text: 'Take it by the hem, and look at the shape of it. Hat? Parasol? It will only go on the right feet.' }, { text: 'It pulls. They have been in a box a long time.' }],
    mob: mob(1250, 10, 3, { [USHER]: 1 }), after: { say: [{ who: SABLE, text: 'There. I had forgotten how heavy it is. Come on. There is a lamp I should have lit in a different century.' }] },
  }],
  decor: [{ k: 'boxes', x: 760, y: 670 }, { k: 'boxes', x: 200, y: 600 }, { k: 'luggage', x: 420, y: 560 }, { k: 'bodies', x: 460, y: 640 }],
  notes: [{ x: 240, y: 330, title: 'Customs receipt', text: 'RECEIVED: one shadow, gentleman\'s, tall. CONDITION: worn at the knees. "He asked could he say goodbye to it. Permitted. 1 min."' }],
  crates: [{ x: 1040, y: 390 }],
};

const quay: ScreenDef = {
  id: 'light-last', area: 'meridian', at: { x: 700, y: 690 }, title: 'THE LAST LIGHT',
  enter: { x: 600, y: 270 }, exit: { x: 600, y: 700, dir: 's', r: 60 }, den: { x: 180, y: 300 },
  data: sun({ still: true }), tint: 0xffdcc0, dark: 0.01,
  intro: [{ text: 'The mirrors have let go. The sun is coming down. Nobody on this quay under twenty-two has the least idea what happens next.' }],
  steps: [{
    kind: 'script', script: lastLight, goal: 'Fill the prisms in the last of the sun',
    say: [{ who: SABLE, text: 'There is a ship off the bar, and she will need a light to come in by. Fill those while there is any to be had!' }, { text: 'Hold a prism in a patch of sun until it is full. When it sets, they are all the light there is.' }],
    mob: mob(1050, 12, 3, { [USHER]: 1 }),
    after: { say: [{ who: 'The Evening Star', text: 'Lines on! Aboard, all of you, and mind the step, I cannot see the step!' }, { who: SABLE, text: 'You go. Somebody has to keep it lit. I have done my sleeping.' }] },
  }],
  crates: [{ x: 420, y: 330 }, { x: 820, y: 540 }],
};

/** Set dressing only this isle has. */
const decor: NonNullable<JourneyDef['decor']> = {
  shards: { live: true, paint: (g, d, r, t) => { const s = d.s ?? 1; for (let i = 0; i < 8; i++) { const x = d.x + (r() - 0.5) * 84 * s, y = d.y + (r() - 0.5) * 40 * s, a = r() * 6.28, l = (8 + r() * 13) * s, p = (k: number, q: number) => ({ x: x + Math.cos(a + k) * l * q, y: y + Math.sin(a + k) * l * q * 0.7 }), gl = Math.max(0, Math.sin(t * 1.6 + i * 1.9 + d.x)); fillPts(g, [p(0, 1.25), p(2.2, 0.95), p(4, 1.05)], 0x141a2a, 0.85); fillPts(g, [p(0, 1), p(2.2, 0.72), p(4, 0.82)], mixC(0x8ac0dc, 0xffffff, gl * 0.8), 1); if (gl > 0.93) { g.lineStyle(2, 0xffffff, 1); g.lineBetween(x - 9, y, x + 9, y); g.lineBetween(x, y - 9, x, y + 9); } } } },
  candlering: { live: true, paint: (g, d, _r, t) => { g.lineStyle(3, 0xd8d4f4, 0.6); g.strokeEllipse(d.x, d.y, 92, 48); g.strokeEllipse(d.x, d.y, 66, 33); for (let i = 0; i < 6; i++) { const a = i * 1.047 + 0.3, x = d.x + Math.cos(a) * 46, y = d.y + Math.sin(a) * 24, h = 10 + (i * 7) % 11; g.fillStyle(0x1a1430, 1); g.fillRoundedRect(x - 6, y - h - 2, 12, h + 6, 3); g.fillStyle(0xf0e8d8, 1); g.fillRoundedRect(x - 4, y - h, 8, h + 2, 2); g.fillStyle(0xf0e8d8, 1); g.fillEllipse(x, y + 2, 15, 5); const f = Math.sin(t * 9 + i) * 2; g.fillStyle(0x8a7aff, 1); g.fillTriangle(x - 4, y - h - 1, x + 4, y - h - 1, x + f, y - h - 15); g.fillStyle(0xffffff, 1); g.fillTriangle(x - 2, y - h - 1, x + 2, y - h - 1, x + f * 0.5, y - h - 8); } } },
  spellbooks: { paint: (g, d, r) => { shadow(g, d.x, d.y + 12, 74); for (let i = 0; i < 5; i++) { const x = d.x + (r() - 0.5) * 52, y = d.y + (r() - 0.5) * 26, w = 24 + r() * 8, c = [0x6a3a9a, 0x2a5a9a, 0x9a3a4a, 0x2a7a5a, 0x8a6a2a][i]; g.fillStyle(0x14101c, 1); g.fillRoundedRect(x - w / 2 - 2, y - 10, w + 4, 20, 3); g.fillStyle(c, 1); g.fillRoundedRect(x - w / 2, y - 8, w, 16, 2); g.fillStyle(0xf4ecd8, 1); g.fillRect(x - w / 2 + 3, y + 4, w - 4, 3); g.fillStyle(0xf0c860, 1); g.fillCircle(x, y - 2, 3.4); } } },
  splash: { paint: (g, d, r) => { for (let n = 0; n < 4; n++) { const c = [0xd8303a, 0x2a56d8, 0xf4c428, 0x6a3ac0, 0x2a9a5a][Math.floor(r() * 5)], x = d.x + (r() - 0.5) * 80, y = d.y + (r() - 0.5) * 36, s = 10 + r() * 16; fillPts(g, wobble(x, y, s * 1.5, s * 0.8, 0, x, 0.22), c, 0.9); g.fillStyle(0xffffff, 0.35); g.fillEllipse(x - s * 0.4, y - s * 0.25, s * 0.8, s * 0.24); for (let i = 0; i < 5; i++) { g.fillStyle(c, 0.9); g.fillCircle(x + (r() - 0.5) * s * 4.4, y + (r() - 0.5) * s * 2.4, 1.5 + r() * 3); } } } },
  easel: { paint: (g, d) => { shadow(g, d.x, d.y + 6, 60); for (const s of [-1, 1]) { g.lineStyle(8, 0x24140a, 1); g.lineBetween(d.x, d.y - 74, d.x + s * 24, d.y + 6); g.lineStyle(4.5, 0xa87440, 1); g.lineBetween(d.x, d.y - 74, d.x + s * 24, d.y + 6); } g.fillStyle(0x24140a, 1); g.fillRect(d.x - 28, d.y - 64, 56, 42); g.fillStyle(0xf8f4e8, 1); g.fillRect(d.x - 25, d.y - 61, 50, 36); g.fillStyle(0xffd84a, 1); g.fillCircle(d.x, d.y - 46, 9); g.fillStyle(0x3a3468, 1); g.fillEllipse(d.x + 6, d.y - 32, 30, 7); } },
  cogs: { paint: (g, d, r) => { shadow(g, d.x, d.y + 10, 76); for (let i = 0; i < 4; i++) { const x = d.x + (r() - 0.5) * 60, y = d.y + (r() - 0.5) * 28, q = 9 + r() * 10, c = [0xc8963a, 0x8a94a8, 0xb06a3a][i % 3]; for (let k = 0; k < 8; k++) { const a = k * 0.785 + i; g.fillStyle(0x14121a, 1); g.fillCircle(x + Math.cos(a) * q, y + Math.sin(a) * q * 0.75, q * 0.32); g.fillStyle(c, 1); g.fillCircle(x + Math.cos(a) * q, y + Math.sin(a) * q * 0.75, q * 0.2); } g.fillStyle(0x14121a, 1); g.fillEllipse(x, y, q * 2.1, q * 1.6); g.fillStyle(c, 1); g.fillEllipse(x, y, q * 1.8, q * 1.3); g.fillStyle(mixC(c, 0xffffff, 0.5), 1); g.fillEllipse(x - q * 0.2, y - q * 0.2, q, q * 0.4); g.fillStyle(0x14121a, 1); g.fillEllipse(x, y, q * 0.7, q * 0.5); } } },
  papers: { paint: (g, d, r) => { for (let i = 0; i < 7; i++) { const x = d.x + (r() - 0.5) * 84, y = d.y + (r() - 0.5) * 44; g.fillStyle(0x4a4458, 0.8); g.fillRect(x - 1.5, y - 1.5, 21, 25); g.fillStyle(0xfffaee, 1); g.fillRect(x, y, 18, 22); for (let n = 0; n < 4; n++) { g.fillStyle(0x7a7488, 1); g.fillRect(x + 3, y + 4 + n * 4, 7 + r() * 6, 1.4); } if (i % 3 === 0) { g.fillStyle(0xc83048, 1); g.fillCircle(x + 13, y + 18, 3.4); } } } },
  lamplet: { live: true, paint: (g, d, _r, t) => { const s = Math.sin(t * 2 + d.x) * 2; shadow(g, d.x, d.y + 12, 40); g.fillStyle(0x8ac8ff, 0.14 + 0.05 * Math.sin(t * 5)); g.fillCircle(d.x, d.y - 8, 30); g.fillStyle(0x16121c, 1); g.fillRoundedRect(d.x - 14, d.y - 24, 28, 36, 5); g.fillStyle(0x9ad8ff, 1); g.fillRoundedRect(d.x - 10, d.y - 19, 20, 27, 3); g.fillStyle(0xffffff, 0.9); g.fillEllipse(d.x + s, d.y - 5, 8, 13); g.fillStyle(0x16121c, 1); g.fillRect(d.x - 1.5, d.y - 20, 3, 28); g.fillTriangle(d.x - 17, d.y - 22, d.x + 17, d.y - 22, d.x, d.y - 36); g.fillStyle(0xd8a440, 1); g.fillTriangle(d.x - 12, d.y - 24, d.x + 12, d.y - 24, d.x, d.y - 33); g.lineStyle(3, 0x16121c, 1); g.strokeCircle(d.x, d.y - 40, 5); } },
  dial: { paint: (g, d) => { shadow(g, d.x, d.y + 14, 84); g.fillStyle(0x2a2430, 1); g.fillEllipse(d.x, d.y + 8, 82, 40); g.fillStyle(0xb8ac94, 1); g.fillEllipse(d.x, d.y + 5, 76, 35); g.fillStyle(0xf0e8d4, 1); g.fillEllipse(d.x, d.y, 76, 34); for (let i = 0; i < 12; i++) { const a = i * 0.5236; g.fillStyle(0x6a5a3a, 1); g.fillCircle(d.x + Math.cos(a) * 31, d.y + Math.sin(a) * 13, i % 3 ? 1.8 : 3); } g.fillStyle(0x2a2430, 1); g.fillTriangle(d.x - 4, d.y + 3, d.x + 22, d.y + 2, d.x + 2, d.y - 27); g.fillStyle(0xe0ae4c, 1); g.fillTriangle(d.x - 1, d.y + 1, d.x + 17, d.y + 1, d.x + 2, d.y - 21); } },
  statue: { live: true, paint: (g, d, _r, t) => { shadow(g, d.x, d.y + 12, 70); g.fillStyle(0x2a2430, 1); g.fillRoundedRect(d.x - 28, d.y - 8, 56, 24, 4); g.fillStyle(0xd8d0c0, 1); g.fillRoundedRect(d.x - 25, d.y - 5, 50, 18, 3); g.fillStyle(0x2a2430, 1); g.fillCircle(d.x, d.y - 30, 25); g.fillStyle(0xf4eee0, 1); g.fillCircle(d.x, d.y - 30, 22); g.fillStyle(0xffffff, 1); g.fillEllipse(d.x - 7, d.y - 38, 16, 10); for (const s of [-8, 8]) { g.fillStyle(0xb8ac98, 1); g.fillEllipse(d.x + s, d.y - 31, 8, 9); } for (let i = 0; i < 9; i++) { const a = Math.PI + (i / 8) * Math.PI, q = 34 + (i % 2) * 7; g.fillStyle(0x2a2430, 1); g.fillTriangle(d.x + Math.cos(a - 0.15) * 23, d.y - 32 + Math.sin(a - 0.15) * 23, d.x + Math.cos(a + 0.15) * 23, d.y - 32 + Math.sin(a + 0.15) * 23, d.x + Math.cos(a) * (q + 3), d.y - 32 + Math.sin(a) * (q + 3)); g.fillStyle(0xf0b83a, 1); g.fillTriangle(d.x + Math.cos(a - 0.1) * 24, d.y - 32 + Math.sin(a - 0.1) * 24, d.x + Math.cos(a + 0.1) * 24, d.y - 32 + Math.sin(a + 0.1) * 24, d.x + Math.cos(a) * q, d.y - 32 + Math.sin(a) * q); } moth(g, d.x + 12, d.y - 62, t * 2, 0.9); } },
  boxes: { live: true, paint: (g, d, r, t) => { shadow(g, d.x, d.y + 14, 96); for (const [dx, dy, w] of [[-26, 0, 40], [18, 4, 44], [-4, -22, 36]] as const) { g.fillStyle(0x24140a, 1); g.fillRoundedRect(d.x + dx - w / 2 - 2, d.y + dy - 17, w + 4, 32, 3); g.fillStyle(0xb8844a, 1); g.fillRoundedRect(d.x + dx - w / 2 + 1, d.y + dy - 14, w - 2, 26, 2); g.fillStyle(0x24140a, 0.7); g.fillRect(d.x + dx - w / 2 + 1, d.y + dy - 2, w - 2, 2); g.fillStyle(0xf4ead0, 1); g.fillRect(d.x + dx - 8, d.y + dy - 11, 16, 8); } for (let i = 0; i < 3; i++) { const u = (t * 0.3 + i / 3 + r()) % 1; g.fillStyle(0x1a1440, 0.7 * (1 - u)); g.fillEllipse(d.x + 18 + Math.sin(t * 2 + i) * 14, d.y - 16 - u * 34, 18 * (1 - u) + 4, 10); } } },
};

export const LIGHT_JOURNEY: JourneyDef = {
  isle: 'light',
  name: 'Solmara',
  tagline: 'Down from the nailed-up sun, shadow to shadow',
  threat: 'THE NOON: it comes round and round. Be in the shade when it does. The shade moves',
  rating: 5,
  color: 0xffd84a,
  kin: ['light', 'justice', 'soul', 'magic', 'creation', 'chalk'],
  rule: noon,
  husks: LIGHT_DEAD,
  decor,
  leave: 'GET ABOARD THE EVENING STAR',
  mood: { motes: [0xfff0b0, 0xffd86a, 0xffffff], fall: 0.5, sway: 40, count: 54, edge: [0x5a3a10, 0x2a1440], soot: 0.12 },
  prologue: [
    'Despot Auriel had the sun nailed up, so that nobody could hide anything, or sleep.',
    'He is gone. It has been noon for twenty-two years.',
    'There is a ship off Meridian Quay that will only come in after dark. You will have to see about that.',
  ],
  epilogue: [
    'Behind you the whole isle is standing on its roofs, very quiet, looking up.',
    'Somebody\'s child asks if it is broken. Somebody\'s grandmother says no. No, love. That is just the rest of it.',
    'One lamp goes round, and round, and round. You can hardly see through her at all.',
  ],
  sections: [
    { id: 'heliostat', name: 'The Heliostat', element: 'light', screens: [crown, gallery] },
    { id: 'arcane', name: 'The Arcane Court', element: 'magic', screens: [circle] },
    { id: 'mural', name: 'The Mural Court', element: 'chalk', screens: [wall] },
    { id: 'workshop', name: 'The Workshop Court', element: 'creation', screens: [works] },
    { id: 'tribunal', name: 'The Tribunal Court', element: 'justice', screens: [court] },
    { id: 'lantern', name: 'The Lantern Court', element: 'soul', screens: [lanterns, noShade] },
    { id: 'noon', name: 'The Noon Court', element: 'light', screens: [orrery, square] },
    { id: 'meridian', name: 'Meridian Quay', element: 'light', screens: [customs, quay] },
  ],
};
