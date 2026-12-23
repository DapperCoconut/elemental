import { mixC, shadow, type G } from '../../../../isles/art/IsleArt';
import type { Pt, Solid } from '../../../../isles/IslesTypes';
import { isleHusk } from '../../JourneyScript';
import type { JourneyDef, Mob, ScreenDef } from '../../JourneyTypes';
import { post, rope } from '../kit';
import { AIR_DEAD } from './dead';
import { LIFT, balloon, lift, liftWalls, shaftRoom } from './harbour';
import { bottle, bottling, breathing } from './lung';
import { dreamer, kite, kiteBody, stormGate } from './storm';
import { balance, plateRoom, plateWalls, starBody, stars } from './summit';
import { squall, story, vane, windDoors } from './town';
import { wind, type WindData } from './wind';

const COLLECTOR = isleHusk('air', 'collector'), KITE = isleHusk('air', 'kite'), BOOTS = isleHusk('air', 'boots');
const mob = (every: number, cap: number, burst: number, mix: Record<string, number> = {}): Mob => ({ every, cap, burst, mix: { 'jrn-runner': 2, ...mix } });
const blow = (d: WindData): Record<string, unknown> => d as Record<string, unknown>;
const TUFT = 'Barnaby Tuft';

// ── The Lung ─────────────────────────────────────────────────────────

const galleries: ScreenDef = {
  id: 'air-lung', area: 'lung', at: { x: 300, y: 300 }, title: 'THE LUNG BREATHES',
  enter: { x: 440, y: 212 }, exit: { x: 600, y: 700, dir: 's' }, den: { x: 1040, y: 560 },
  data: blow({ still: true }),
  intro: [{ text: 'Queen Zephyra ran the whole isle off one enormous set of bellows. She is dead. It has not been told.' }],
  steps: [{
    kind: 'script', script: breathing, goal: 'Cut the six cords that work the lung',
    say: [{ text: 'It breathes out: run with it. It stops: cut. It breathes IN: have hold of something. The dial counts it for you.' }, { text: 'Whatever it draws in goes up to the mouth over the door. It has grown teeth. The dead do not think to hold on.' }],
    mob: mob(1200, 11, 3, { [COLLECTOR]: 1 }), after: { open: ['shutter'], say: [{ text: 'It let out one last long breath, and it sounded relieved.' }] },
  }],
  blockers: [{ id: 'shutter', kind: 'gate', rect: { x: 520, y: 690, w: 160, h: 26 } }],
  decor: [{ k: 'tethered', x: 1000, y: 214 }, { k: 'breaths', x: 760, y: 206 }, { k: 'bodies', x: 960, y: 420 }, { k: 'tethered', x: 96, y: 666 }, { k: 'luggage', x: 330, y: 428 }],
  notes: [{ x: 890, y: 220, title: 'Breath-tax, final notice', text: 'You have breathed 21,600 times today. We make it 21,604. Please attend with the difference, or with somebody who can lend it to you.' }],
  crates: [{ x: 1090, y: 440 }],
};

const bottles: ScreenDef = {
  id: 'air-bottles', area: 'lung', at: { x: 300, y: 1000 }, title: 'THE BOTTLING FLOOR',
  enter: { x: 600, y: 112 }, exit: { x: 600, y: 700, dir: 's' }, den: { x: 600, y: 570 },
  clear: [{ x: 30, y: 381 }, { x: 125, y: 381 }, { x: 30, y: 456 }, { x: 125, y: 456 }, { x: 750, y: 381 }, { x: 845, y: 381 }, { x: 940, y: 381 }],
  data: blow({ still: true }),
  intro: [{ text: 'If you could not pay the breath-tax, they put you to sleep and kept the breath. The belt still runs. So do the names.' }],
  steps: [{
    kind: 'script', script: bottling, goal: 'Match the mark: give each sleeper their own breath back',
    say: [{ text: 'Somebody turn the crank. The rest of you, take a bottle to the bed with the same mark, and be quick: the corks are bad.' }],
    mob: mob(1200, 10, 2, { [COLLECTOR]: 2 }),
    after: { open: ['grille'], say: [{ who: TUFT, text: 'Eleven YEARS? …Barnaby Tuft, balloonist. Is my balloon all right? She is at the very bottom. I had better come along.' }] },
  }],
  blockers: [{ id: 'grille', kind: 'gate', rect: { x: 520, y: 688, w: 160, h: 26 } }],
  decor: [{ k: 'breaths', x: 440, y: 640 }, { k: 'breaths', x: 760, y: 640 }, { k: 'bodies', x: 700, y: 330 }],
  notes: [{ x: 740, y: 410, title: 'Label on a very small bottle', text: 'First breath. Female, six pounds. Do not sell. Underneath, crossed out: "reserve". Underneath that, not crossed out: "Do NOT sell, Graham."' }],
  crates: [{ x: 600, y: 330 }],
};

// ── The Starfall Court ───────────────────────────────────────────────

const lens: ScreenDef = {
  id: 'air-stars', area: 'starfall', at: { x: 600, y: 620 }, title: 'THE SKY IS COMING DOWN',
  enter: { x: 600, y: 112 }, exit: { x: 600, y: 712, dir: 's' }, den: { x: 960, y: 560 },
  walls: [{ kind: 'circle', x: 600, y: 376, r: 46 }],
  clear: [{ x: 40, y: 640 }],
  data: blow({ dirs: [180, 90, 0], calm: 8, blow: 3.2, from: 1, flags: [{ x: 300, y: 210 }, { x: 930, y: 230 }], drops: [{ x: -20, y: 570, w: 160, h: 260 }] }),
  tint: 0xb8c0e8,
  intro: [{ who: TUFT, text: 'The wind up here is not weather. It is somebody losing their temper. When the ribbons turn, get behind something.' }],
  steps: [{
    kind: 'script', script: stars, goal: 'Stand under a falling star. Catch it. Run it to the lens',
    say: [{ text: 'The Court caught stars for a living. The great lens lights the road down, and it is cold.' }, { who: TUFT, text: 'Two hands and soft knees! A small one will have you, a BIG one wants two of you. And somebody hold that shutter!' }],
    mob: mob(1250, 10, 2, { [KITE]: 2 }), after: { say: [{ who: TUFT, text: 'Would you look at that. You can see the harbour. You can see how FAR the harbour is.' }] },
  }],
  decor: [{ k: 'starbits', x: 250, y: 420 }, { k: 'starbits', x: 860, y: 330 }, { k: 'starbits', x: 720, y: 640 }, { k: 'tethered', x: 330, y: 640 }, { k: 'bodies', x: 420, y: 250 }],
  notes: [{ x: 380, y: 560, title: 'Observatory log', text: 'Tues: 4 stars. Weds: 3 stars. Thurs: cloud. Fri: one star, very tired. Gave it soup. Sat: it says it is not a star. Sat, later: it left without paying.' }],
  crates: [{ x: 1040, y: 330 }, { x: 260, y: 300 }],
};

// ── The Orbit Court ──────────────────────────────────────────────────

const plate: ScreenDef = {
  id: 'air-balance', area: 'orbit', backdrop: plateRoom, title: 'EVERYBODY WEIGHS SOMETHING',
  enter: { x: 560, y: 300 }, exit: { x: 600, y: 602, dir: 's', r: 46 }, den: { x: 930, y: 410 },
  walls: plateWalls,
  data: blow({ dirs: [0, 180, 90, 270], calm: 9, blow: 2.8, force: 92 }),
  intro: [{ text: 'The Orbit Court is hung on chains. The stair fell off in the spring. This was the floor of the planetarium.' }],
  steps: [{
    kind: 'script', script: balance, goal: 'Let out the chain. It only runs while the floor is level',
    say: [{ who: TUFT, text: 'It tips! Whoever is not on the winch, go and stand where the dead are NOT. And no jumping.' }, { text: 'The dead are weight too. So are the lead pigs. So, very much, are the Leadfoots.' }],
    mob: mob(1800, 8, 2, { [BOOTS]: 0.6, 'jrn-runner': 1 }), after: { say: [{ who: TUFT, text: 'I went up in a balloon for thirty years so as not to have to do that.' }] },
  }],
  notes: [{ x: 330, y: 420, title: 'Scratched in the brass', text: 'G + P, WHO MET AT THE EXACT MIDDLE. Then, in a different hand: "Would G and P kindly stand further apart. The floor."' }],
  crates: [{ x: 380, y: 300 }],
};

// ── The Stormeye Court ───────────────────────────────────────────────

const roof: ScreenDef = {
  id: 'air-kite', area: 'stormeye', at: { x: 1080, y: 260 }, title: 'KITE AND KEY',
  enter: { x: 900, y: 250 }, exit: { x: 60, y: 600, dir: 'w' }, den: { x: 420, y: 560 },
  data: blow({ dirs: [0, 180, 45], calm: 9, blow: 3.4, flags: [{ x: 860, y: 580 }, { x: 520, y: 260 }], force: 100 }),
  tint: 0xa8b0d0, dark: 0.12,
  intro: [{ text: 'The storm gate wants three jars of lightning before it will open. There is plenty about. It is a question of asking.' }],
  steps: [{
    kind: 'script', script: kite, goal: 'Hold the kite line. Charge three jars. Swap before it bites',
    say: [{ who: TUFT, text: 'Key on the string, string in your hand, hair stands up. The higher your hair, the faster she fills!' }, { text: 'Let go before a hundred. Then somebody else, quick: with nobody on it the kite comes down.' }],
    mob: mob(1200, 11, 3, { [KITE]: 3 }), after: { open: ['stormgate'], say: [{ who: TUFT, text: 'Pat your head. Go on. You have still got one? Good. Everybody else check too.' }] },
  }],
  blockers: [{ id: 'stormgate', kind: 'custom', rect: { x: 84, y: 540, w: 26, h: 130 }, paint: stormGate }],
  decor: [{ k: 'kitewreck', x: 800, y: 560 }, { k: 'kitewreck', x: 560, y: 330 }, { k: 'scorch', x: 700, y: 500 }],
  notes: [{ x: 840, y: 470, title: 'A list, laminated', text: 'IN A STORM: 1. Come down off the roof. 2. Come DOWN off the roof. 3. Not you, Professor, you are the experiment.' }],
  crates: [{ x: 850, y: 350 }],
};

// ── The Slumber Court ────────────────────────────────────────────────

const quilt: ScreenDef = {
  id: 'air-dream', area: 'slumber', at: { x: 620, y: 480 }, title: 'ONE OF YOU IS ASLEEP',
  enter: { x: 600, y: 112 }, exit: { x: 580, y: 704, dir: 's' }, den: { x: 1050, y: 340 },
  data: blow({ dirs: [180, 0], calm: 11, blow: 2.8, force: 80, flags: [{ x: 700, y: 640 }] }),
  tint: 0xb0a8e0, dark: 0.34,
  intro: [{ text: 'The Slumber Court locked its gate and kept the keys in a dream, where nobody could lose them.' }],
  steps: [{
    kind: 'script', script: dreamer, goal: 'Somebody lie down and dream',
    say: [{ text: 'Whoever sleeps walks about in the dream, and only they can see the keys. Their body stays in the bed. The dead can see THAT.' }, { who: TUFT, text: 'Not me. I have only just got up.' }],
    mob: mob(1250, 10, 2, { [COLLECTOR]: 1.5, [KITE]: 1 }), after: { open: ['dreamgate'], say: [{ who: TUFT, text: 'Morning! You were talking. You said "no thank you, I have one already", over and over.' }] },
  }],
  blockers: [{ id: 'dreamgate', kind: 'gate', rect: { x: 520, y: 690, w: 120, h: 26 } }],
  decor: [{ k: 'moonlamp', x: 480, y: 560 }, { k: 'moonlamp', x: 1020, y: 540 }, { k: 'breaths', x: 752, y: 664 }],
  notes: [{ x: 720, y: 345, title: 'Lullaby, third verse', text: 'Hush now, the wind is only the wind, / the step on the stair is the cat. / The thing in the wardrobe is probably coats. / (We have not got a cat.)' }],
  crates: [{ x: 420, y: 520 }],
};

// ── The Fable Court ──────────────────────────────────────────────────

const bonfire: ScreenDef = {
  id: 'air-story', area: 'fable', at: { x: 550, y: 460 }, title: 'THE BANNED BOOK',
  enter: { x: 660, y: 150 }, exit: { x: 600, y: 712, dir: 's' }, den: { x: 1000, y: 500 },
  data: blow({ dirs: [180, 0, 135], calm: 9, blow: 3, force: 105, flags: [{ x: 360, y: 300 }, { x: 860, y: 640 }] }),
  intro: [{ text: 'The King burned stories he was not in. This one got out of the fire, a page at a time, and is all over the square.' }],
  steps: [{
    kind: 'script', script: story, goal: 'Catch the pages in order and read them aloud',
    say: [{ who: TUFT, text: 'Things in this town do what the book says. If the book says the road is open, it is open. FIND THE PAGES!' }, { text: 'Only the next page or the one after. The others bite. And when it blows, somebody hold the book.' }],
    mob: mob(1200, 11, 3, { [KITE]: 2, [COLLECTOR]: 1 }), after: { say: [{ who: TUFT, text: 'I have got something in my eye. It is ash. It is a very sad sort of ash.' }] },
  }],
  decor: [{ k: 'pages', x: 420, y: 330 }, { k: 'pages', x: 780, y: 460 }, { k: 'pages', x: 640, y: 660 }, { k: 'bodies', x: 330, y: 470 }, { k: 'kitewreck', x: 940, y: 330 }],
  notes: [{ x: 300, y: 390, title: 'Censor\'s report', text: 'The Giant\'s Soup. For ages 3 and up. Objections: 1. The giant is nice. 2. The dragon is nice. 3. There is no king in it at all. BURN.' }],
  crates: [{ x: 860, y: 420 }, { x: 250, y: 560 }],
};

// ── The Galeward Court ───────────────────────────────────────────────

const BREAK: Solid = { kind: 'rect', x: 560, y: 414, w: 116, h: 22 };
const warden: ScreenDef = {
  id: 'air-warden', area: 'galeward', at: { x: 1200, y: 300 }, title: 'THE SQUALL WARDEN',
  enter: { x: 90, y: 250 }, exit: { x: 70, y: 480, dir: 'w' }, den: { x: 960, y: 620 },
  walls: [BREAK],
  data: blow({ dirs: [90, 0, -45], calm: 9, blow: 3.2, force: 118, from: 2, flags: [{ x: 640, y: 230 }, { x: 300, y: 500 }, { x: 930, y: 440 }], drops: [{ x: 440, y: 660, w: 190, h: 170 }, { x: 1040, y: -20, w: 200, h: 180 }] }),
  intro: [{ who: TUFT, text: 'That is Old Hob. He kept the wind-doors. Thirty years. He used to wave.' }],
  steps: [{
    kind: 'script', script: squall, goal: 'Two kite lines on him brings him down. Then hit him',
    say: [{ text: 'You cannot hurt weather. But there are four kite-posts here with hooks on, and he has a coat.' }, { who: TUFT, text: 'One line will only annoy him. TWO, together, and keep hold of them! And mind the edge when he calls the wind!' }],
    mob: mob(2300, 6, 0, { [KITE]: 2 }), after: { say: [{ who: TUFT, text: 'There. Put his hat on him. …He has still got the key on him. He would want us to use the door.' }] },
  }],
  decor: [{ k: 'windbreak', x: 618, y: 436 }, { k: 'kitewreck', x: 700, y: 620 }, { k: 'washing', x: 330, y: 470 }, { k: 'bodies', x: 960, y: 400 }],
  crates: [{ x: 190, y: 560 }, { x: 900, y: 250 }],
};

const doors: ScreenDef = {
  id: 'air-vane', area: 'galeward', at: { x: 600, y: 450 }, title: 'THE WIND-DOORS',
  enter: { x: 600, y: 112 }, exit: { x: 600, y: 716, dir: 's' }, den: { x: 960, y: 640 },
  walls: [{ kind: 'rect', x: 474, y: 676, w: 60, h: 60 }, { kind: 'rect', x: 666, y: 676, w: 60, h: 60 }],
  data: blow({ dirs: [0, 180, 45, 135], calm: 6.5, blow: 3.8, from: 0, flags: [{ x: 420, y: 230 }, { x: 860, y: 300 }], force: 105 }),
  steps: [{
    kind: 'script', script: vane, goal: 'Hang the sails so the gust winds the doors open',
    say: [{ who: TUFT, text: 'No handle. Never was. You hang the sails, and you let the weather do the pushing.' }, { text: 'The ribbons show where the next gust is going. Green arms will catch it. Red arms wind the door shut again.' }],
    mob: mob(1250, 11, 3, { [KITE]: 2, [BOOTS]: 1 }), after: { open: ['winddoors'], say: [{ who: TUFT, text: 'It took nine men and a horse to do that when I was a boy. The horse was the clever one.' }] },
  }],
  blockers: [{ id: 'winddoors', kind: 'custom', rect: { x: 534, y: 676, w: 132, h: 60 }, paint: windDoors }],
  decor: [{ k: 'washing', x: 1080, y: 470 }, { k: 'kitewreck', x: 330, y: 380 }, { k: 'tethered', x: 1050, y: 330 }, { k: 'bodies', x: 720, y: 560 }],
  notes: [{ x: 740, y: 190, title: 'Sign, blown flat', text: 'WELCOME TO GALEWARD. PLEASE HOLD ON TO YOUR HAT. Below it, a peg with forty-one hats on, and a smaller sign: LOST HATS.' }],
  crates: [{ x: 790, y: 260 }],
};

// ── Windlass ─────────────────────────────────────────────────────────

const drop: ScreenDef = {
  id: 'air-lift', area: 'windlass', backdrop: shaftRoom, title: 'THE LONG DROP',
  enter: { x: 420, y: 420 }, exit: { x: 600, y: LIFT.y + LIFT.h - 28, dir: 's', r: 46 }, den: { x: 780, y: 420 },
  walls: liftWalls,
  data: blow({ still: true }),
  intro: [{ who: TUFT, text: 'The great cargo lift. Two thousand feet. The windlass man has gone, so it is on the brakes, and the brakes are us.' }],
  steps: [{
    kind: 'script', script: lift, goal: 'Brake for the props. Let her run in between',
    say: [{ text: 'When a prop is coming, lean on the brakes. When it is past, let go: they burn if you ride them.' }, { text: 'They will come up through the floor, too. It was never a very good floor.' }],
    mob: mob(1700, 8, 2, { [COLLECTOR]: 1 }), after: { say: [{ who: TUFT, text: 'Ground! Actual ground! Hello, ground! …There she is. Oh, look at the state of her.' }] },
  }],
  crates: [{ x: 600, y: 250 }],
};

const mooring: ScreenDef = {
  id: 'air-balloon', area: 'windlass', at: { x: 1180, y: 420 }, title: "THE NEEDLE'S EYE",
  enter: { x: 260, y: 210 }, exit: { x: 600, y: 470, dir: 's', r: 64 }, den: { x: 1010, y: 340 },
  clear: [{ x: 340, y: 432 }],
  data: blow({ dirs: [0, 180, 90, 270], calm: 9, blow: 3.4, force: 96, flags: [{ x: 470, y: 200 }, { x: 960, y: 640 }, { x: 180, y: 600 }] }),
  intro: [{ who: TUFT, text: "The Needle's Eye! Eleven years on the quay, and not one of them stole her. They used her for WASHING." }],
  steps: [{
    kind: 'script', script: balloon, goal: 'Fill the balloon. Keep all six lines tied',
    say: [{ who: TUFT, text: 'One on the burner! The rest of you mind the lines. If three go at once, she goes, and she will not come back for us!' }, { text: 'The Kite-Hauled go for the ropes. Keep them off the pegs.' }],
    mob: mob(1100, 13, 4, { [KITE]: 3, [BOOTS]: 1, [COLLECTOR]: 1 }),
    after: { say: [{ who: TUFT, text: 'IN! IN! IN! Mind Old Needle! Is that everybody? Count! Count AGAIN!' }] },
  }],
  decor: [{ k: 'washing', x: 200, y: 370 }, { k: 'luggage', x: 520, y: 250 }, { k: 'luggage', x: 700, y: 240 }, { k: 'tethered', x: 120, y: 640 }],
  crates: [{ x: 200, y: 460 }, { x: 930, y: 620 }],
};

/** Set dressing only this isle has. */
const decor: NonNullable<JourneyDef['decor']> = {
  tethered: { // They stopped paying gravity. Somebody loved them enough for a bit of string.
    live: true, paint: (g, d, _r, t) => {
      const a = t * 0.5 + d.x, x = d.x + Math.sin(a) * 9, y = d.y - 66 + Math.sin(t * 0.9 + d.y) * 5, c = [0xb8503a, 0x3a7a9a, 0x6a8a4a][Math.floor(d.x + d.y) % 3]; post(g, d.x, d.y, 18, 0x7a5632, true); rope(g, { x: d.x, y: d.y - 12 }, { x: x + 3, y: y + 20 }, 0xe0c89a, 2.5, 0.7, t);
      g.fillStyle(0x0c0e14, 0.25); g.fillEllipse(d.x, d.y + 8, 40, 12); g.fillStyle(0x1a1418, 1); g.fillCircle(x, y, 19); g.fillStyle(0xd8a880, 1); g.fillCircle(x, y, 16); g.fillStyle(c, 1); g.slice(x, y, 16, 0.25, Math.PI - 0.25); g.fillPath(); for (const s of [-1, 1]) { g.fillStyle(0x1a1418, 1); g.fillCircle(x + s * 20, y + 3 + Math.sin(t + s) * 4, 6.5); g.fillStyle(0xd8a880, 1); g.fillCircle(x + s * 20, y + 3 + Math.sin(t + s) * 4, 4.5); g.lineStyle(2.4, 0x1a1418, 1); g.beginPath(); g.arc(x + s * 6, y - 4, 3.4, 0.2, Math.PI - 0.2); g.strokePath(); g.fillStyle(0x1a1418, 1); g.fillCircle(x + s * 7, y + 22, 6); g.fillStyle(0x6a4a30, 1); g.fillCircle(x + s * 7, y + 21, 4.2); }
    },
  },
  breaths: { live: true, paint: (g, d, _r, t) => { shadow(g, d.x, d.y + 14, 60); g.fillStyle(0x1a120c, 1); g.fillRoundedRect(d.x - 38, d.y - 4, 76, 23, 4); g.fillStyle(0x9a6c3c, 1); g.fillRoundedRect(d.x - 35, d.y - 1, 70, 17, 3); g.fillStyle(0xc89250, 1); g.fillRect(d.x - 35, d.y - 1, 70, 5); for (let i = 0; i < 4; i++) bottle(g, d.x - 25 + i * 17, d.y - 10, 0.55, (i + Math.floor(d.x)) % 4, 0.8, t + i); g.fillStyle(0x1a120c, 1); g.fillRect(d.x - 38, d.y + 2, 76, 3); } },
  kitewreck: { live: true, paint: (g, d, _r, t) => { g.fillStyle(0x0c0e14, 0.3); g.fillEllipse(d.x, d.y + 30, 74, 18); kiteBody(g, d.x, d.y, 0.7, t * 0.35 + d.x, [[0xd8783a, 0xf4e0c0, 0x4a8ab8, 0xe8b84a], [0x8a5ab8, 0xf0d0e0, 0x5aa87a, 0xf0b84a]][Math.floor(d.x) % 2]); } },
  starbits: { live: true, paint: (g, d, _r, t) => { g.fillStyle(0x0a0c1c, 0.55); g.fillEllipse(d.x, d.y + 6, 74, 34); g.fillStyle(0x24284a, 1); g.fillEllipse(d.x, d.y + 5, 56, 24); for (let i = 0; i < 4; i++) { g.lineStyle(2.5, 0x0a0c1c, 0.8); g.lineBetween(d.x, d.y + 5, d.x + Math.cos(i * 1.6 + d.x) * 48, d.y + 5 + Math.sin(i * 1.6 + d.x) * 24); } for (let i = 0; i < 4; i++) { const k = 0.55 + 0.45 * Math.sin(t * 1.6 + i * 2); starBody(g, d.x + Math.cos(i * 1.7 + d.y) * 21, d.y + 3 + Math.sin(i * 1.7 + d.y) * 9, 7, i, mixC(0x5a6a9a, 0xc8ecff, k)); } } },
  moonlamp: { live: true, paint: (g, d, _r, t) => { const y = d.y - 62 + Math.sin(t * 1.2 + d.x) * 4; rope(g, { x: d.x, y: d.y }, { x: d.x, y: y + 14 }, 0xb8a8e0, 2.5, 0.9, t); g.fillStyle(0x181024, 1); g.fillEllipse(d.x, d.y + 2, 22, 9); for (let i = 3; i > 0; i--) { g.fillStyle(0xffe8a8, 0.08); g.fillCircle(d.x, y, i * 17); } g.fillStyle(0x181024, 1); g.fillCircle(d.x, y, 17); g.fillStyle(0xffe8a8, 1); g.fillCircle(d.x, y, 14); g.fillStyle(0xe8c878, 1); g.fillCircle(d.x - 5, y + 4, 3.4); g.fillCircle(d.x + 5, y - 5, 2.6); g.lineStyle(2.2, 0x6a4a6a, 1); for (const s of [-1, 1]) { g.beginPath(); g.arc(d.x + s * 5, y - 1, 2.6, 0.2, 2.9); g.strokePath(); } } },
  pages: { paint: (g, d, r) => { for (let i = 0; i < 7; i++) { const x = d.x + (r() - 0.5) * 92, y = d.y + (r() - 0.5) * 48, a = r() * 3, w = 8, h = 11, P = (px: number, py: number): Pt => ({ x: x + px * Math.cos(a) - py * Math.sin(a), y: y + (px * Math.sin(a) + py * Math.cos(a)) * 0.8 }); poly(g, [P(-w - 2, -h - 2), P(w + 2, -h - 2), P(w + 2, h + 2), P(-w - 2, h + 2)], 0x140e18); poly(g, [P(-w, -h), P(w, -h), P(w, h), P(-w, h)], 0xf8f0dc); for (let n = 0; n < 4; n++) { const A = P(-w + 3, -h + 4 + n * 5), B = P(w - 3 - r() * 5, -h + 4 + n * 5); g.lineStyle(1.4, 0x6a5a5a, 1); g.lineBetween(A.x, A.y, B.x, B.y); } const c = P(w, h); g.fillStyle(0x1a1014, 1); g.fillCircle(c.x, c.y, 4 + r() * 3); } } },
  washing: { live: true, paint: (g, d, _r, t) => { post(g, d.x - 62, d.y, 58, 0x7a5a3a, true); post(g, d.x + 62, d.y, 58, 0x7a5a3a, true); rope(g, { x: d.x - 62, y: d.y - 50 }, { x: d.x + 62, y: d.y - 50 }, 0xe0d0a8, 2.5, 0.75, t); [0xf4ece0, 0xd86a5a, 0x5a9ac8, 0xe8c05a].forEach((c, i) => { const x = d.x - 44 + i * 29, y = d.y - 42 + (i === 1 || i === 2 ? 4 : 1), w = Math.sin(t * 3.4 + i) * 6, h = i % 2 ? 30 : 24; poly(g, [{ x: x - 12, y: y - 2 }, { x: x + 13, y: y - 2 }, { x: x + 13 + w, y: y + h + 2 }, { x: x - 12 + w, y: y + h + 2 }], 0x1a1418); poly(g, [{ x: x - 10, y }, { x: x + 11, y }, { x: x + 11 + w, y: y + h }, { x: x - 10 + w, y: y + h }], c); g.fillStyle(0xffffff, 0.35); g.fillRect(x - 9, y, 18, 4); for (const s of [-8, 8]) { g.fillStyle(0xc89a5a, 1); g.fillRect(x + s, y - 6, 3.5, 9); } }); } },
  windbreak: { paint: (g, d, r) => { const w = 124, x = d.x - w / 2; g.fillStyle(0x0a0c10, 0.4); g.fillEllipse(d.x, d.y + 3, w + 26, 26); g.fillStyle(0x16121a, 1); g.fillRoundedRect(x - 3, d.y - 58, w + 6, 62, 7); for (let j = 0; j < 4; j++) for (let i = 0; i < 5; i++) { const c = mixC(0x8a7e88, 0xb0a4a4, r()); g.fillStyle(c, 1); g.fillRoundedRect(x + 1 + i * 24.6 + (j % 2 ? 0 : 3), d.y - 54 + j * 14, 21, 12, 3); g.fillStyle(0xffffff, 0.16); g.fillRect(x + 3 + i * 24.6 + (j % 2 ? 0 : 3), d.y - 53 + j * 14, 17, 3); } g.fillStyle(0x6a9a5a, 1); for (let i = 0; i < 7; i++) g.fillEllipse(x + 8 + i * 18, d.y - 57 + r() * 4, 20, 8); } },
};
function poly(g: G, pts: Pt[], c: number): void { g.fillStyle(c, 1); g.beginPath(); g.moveTo(pts[0].x, pts[0].y); for (const p of pts) g.lineTo(p.x, p.y); g.closePath(); g.fillPath(); }

export const AIR_JOURNEY: JourneyDef = {
  isle: 'air',
  name: 'Highspire',
  tagline: 'Two thousand feet down, and the wind wants a word',
  threat: 'GUSTS: the ribbons turn three seconds before. Get behind something, or go where it is going',
  rating: 3,
  color: 0xb8e4ff,
  kin: ['air', 'tempest', 'gravity', 'dream', 'astra', 'myth'],
  rule: wind,
  husks: AIR_DEAD,
  decor,
  leave: "GET IN THE NEEDLE'S EYE",
  mood: { motes: [0xffffff, 0xb8e4ff, 0xf4d8e8], fall: 0.7, sway: 110, count: 60, edge: [0x141a34, 0x2a3458], soot: 0.4 },
  prologue: [
    'On Highspire you paid for air by the breath, and the Queen kept the change.',
    'She fell a very long way. Everyone up here is trying not to think about that.',
    'There is a balloon at the bottom of the spire. The only way to it is down.',
  ],
  epilogue: [
    "The Needle's Eye went up through the cloud with six cut lines trailing, and came out in the sun.",
    'Barnaby asked Old Needle how high they were. Old Needle said: high enough.',
    'Nobody spoke for a while. They were all just breathing. It was free.',
  ],
  sections: [
    { id: 'lung', name: 'The Lung', element: 'air', screens: [galleries, bottles] },
    { id: 'starfall', name: 'The Starfall Court', element: 'astra', screens: [lens] },
    { id: 'orbit', name: 'The Orbit Court', element: 'gravity', screens: [plate] },
    { id: 'stormeye', name: 'The Stormeye Court', element: 'tempest', screens: [roof] },
    { id: 'slumber', name: 'The Slumber Court', element: 'dream', screens: [quilt] },
    { id: 'fable', name: 'The Fable Court', element: 'myth', screens: [bonfire] },
    { id: 'galeward', name: 'The Galeward Court', element: 'air', screens: [warden, doors] },
    { id: 'windlass', name: 'Windlass', element: 'air', screens: [drop, mooring] },
  ],
};
