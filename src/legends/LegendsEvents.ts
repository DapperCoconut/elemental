import { getBoon } from './Boons';
import { pick } from './LegendsFoes';
import { cardFace, charmCards, dealHand, relicCard, sealedSockets, takeCard } from './LegendsRun';
import type { Card, Run } from './LegendsTypes';
import { getRelic } from './Relics';
import { getCharm } from '../data/charms/CharmDefs';

/** The people and things met on the path. Each is a choice, and every choice says what it costs before it is made. */
export interface EventChoice {
  label: string;
  /** What it does, in plain words. */
  cost: string;
  can?: (run: Run) => boolean;
  /** Does it, and says how it went. Cards it returns are given; `offer` cards are chosen from. */
  go: (run: Run, rng: () => number) => { text: string; got?: Card[]; offer?: Card[] };
}
export interface LegendEvent { id: string; name: string; text: string; choices: EventChoice[] }

const lose = <V>(a: V[], v: V): void => { const i = a.indexOf(v); if (i >= 0) a.splice(i, 1); };
const boonOf = (run: Run, rng: () => number, r: 'rare' | 'epic' | 'legendary'): Card => {
  // Dealt from the same deck as a fight's hand, kept to one rarity.
  for (let i = 0; i < 80; i++) { const c = dealHand(run, r === 'legendary' ? 'boss' : 'elite', 3, rng).find((x) => x.kind === 'boon' && getBoon(x.id)?.rarity === r); if (c) return c; }
  return { kind: 'boon', id: r === 'rare' ? 'fury' : r === 'epic' ? 'titan' : 'godhand' };
};
const walk = (text: string): EventChoice => ({ label: 'Walk on', cost: 'Nothing happens.', go: () => ({ text }) });

export const EVENTS: LegendEvent[] = [
  {
    id: 'fallen-star', name: 'A Fallen Star', text: 'It is about the size of a loaf, still hot, and it has made a hole in the path.',
    choices: [
      { label: 'Break it up', cost: '+45 stardust.', go: () => ({ text: 'It comes apart like sugar.', got: [{ kind: 'dust', n: 45 }] }) },
      { label: 'Swallow it', cost: 'An epic boon. Your next foe has 4 more mutation levels.', go: (run, rng) => { run.omen += 4; return { text: 'It goes down badly. Something further up the path felt it too.', got: [boonOf(run, rng, 'epic')] }; } },
    ],
  },
  {
    id: 'beggar-king', name: 'The Beggar King', text: 'He has a crown and no shoes. He is looking at what you are carrying.',
    choices: [
      { label: 'Give him an item', cost: 'Lose a random item. Gain an artifact.', can: (run) => run.build.items.length > 0, go: (run, rng) => { const id = pick(run.build.items, rng); lose(run.build.items, id); return { text: `He takes ${getRelic(id)?.name ?? 'it'} and hands you something out of his coat.`, got: [relicCard(run, 'artifact', 'legendary', rng)] }; } },
      { label: 'Give him stardust', cost: 'Pay 25 stardust. Gain a rare boon.', can: (run) => run.dust >= 25, go: (run, rng) => { run.dust -= 25; return { text: 'He bows lower than you expected.', got: [boonOf(run, rng, 'rare')] }; } },
      walk('He does not look surprised.'),
    ],
  },
  {
    id: 'mirror-pool', name: 'The Mirror Pool', text: 'The you in the water is wearing slightly better things.',
    choices: [
      { label: 'Reach for a boon', cost: 'Copy one of your boons, at random.', can: (run) => run.build.boons.length > 0, go: (run, rng) => ({ text: 'Your hand comes back full.', got: [{ kind: 'boon', id: pick(run.build.boons, rng) }] }) },
      { label: 'Reach for a charm', cost: 'A random charm of yours becomes greater.', can: (run) => run.build.charms.some((c) => c.form === 'base'), go: (run, rng) => { const c = pick(run.build.charms.filter((x) => x.form === 'base'), rng); return { text: `${getCharm(c.id)?.name ?? 'The charm'} comes out of the water shining.`, got: [{ kind: 'temper', id: c.id }] }; } },
      walk('The reflection stays a moment longer than you do.'),
    ],
  },
  {
    id: 'ghost-dice', name: 'Dice With a Ghost', text: 'It has been waiting a long time for someone with something to lose.',
    choices: [
      { label: 'Bet stardust', cost: 'Pay 30. Half the time, win 90.', can: (run) => run.dust >= 30, go: (run, rng) => { run.dust -= 30; return rng() < 0.5 ? { text: 'Sixes. The ghost pays.', got: [{ kind: 'dust', n: 90 }] } : { text: 'Ones. The ghost is delighted.' }; } },
      { label: 'Bet a life', cost: 'Half the time, win a life and an epic boon. Otherwise lose a life.', can: (run) => run.lives > 1, go: (run, rng) => { if (rng() < 0.5) return { text: 'You win. It takes the loss well, for a ghost.', got: [{ kind: 'life' }, boonOf(run, rng, 'epic')] }; run.lives--; return { text: 'You feel the colder for it.' }; } },
      walk('It goes back to playing against itself.'),
    ],
  },
  {
    id: 'cartographer', name: 'The Cartographer', text: 'She is drawing the mountain from memory, and has got it wrong, and is moving the mountain.',
    choices: [
      { label: 'Buy a better map', cost: 'Pay 35 stardust. Open a crest socket and take a charm.', can: (run) => run.dust >= 35 && sealedSockets(run).length > 0, go: (run, rng) => { run.dust -= 35; takeCard(run, { kind: 'socket' }); return { text: 'There was a room in your crest you had not noticed.', offer: charmCards(run, 3, rng, 0.25) }; } },
      { label: 'Hold the ink', cost: '+20 stardust.', go: () => ({ text: 'She tips well.', got: [{ kind: 'dust', n: 20 }] }) },
    ],
  },
  {
    id: 'hungry-wolf', name: 'A Wolf in the Road', text: 'It is thin, and it is not moving.',
    choices: [
      { label: 'Feed it an item', cost: 'Lose a random item. Gain two rare boons.', can: (run) => run.build.items.length > 0, go: (run, rng) => { const id = pick(run.build.items, rng); lose(run.build.items, id); return { text: `It eats ${getRelic(id)?.name ?? 'it'} whole and walks with you a while.`, got: [boonOf(run, rng, 'rare'), boonOf(run, rng, 'rare')] }; } },
      { label: 'Let it bite', cost: 'Gain a mutation. Your next foe has 3 more mutation levels.', go: (run, rng) => { run.omen += 3; const m = dealHand(run, 'elite', 12, rng).find((c) => c.kind === 'mutation'); return { text: 'It lets go sooner than it had to.', got: [m ?? boonOf(run, rng, 'rare')] }; } },
      walk('You go the long way round.'),
    ],
  },
  {
    id: 'sleeping-giant', name: 'The Sleeping Giant', text: 'The hill is breathing. There is something in its pocket.',
    choices: [
      { label: 'Pick the pocket', cost: '65%: an artifact. Otherwise your next foe has 8 more mutation levels.', go: (run, rng) => { if (rng() < 0.65) return { text: 'It rolls over. You have the thing.', got: [relicCard(run, 'artifact', 'legendary', rng)] }; run.omen += 8; return { text: 'One eye opens. By nightfall everyone up the mountain has heard.' }; } },
      { label: 'Climb over quietly', cost: 'A rare item.', go: (run, rng) => ({ text: 'Somebody before you was less quiet. They dropped this.', got: [relicCard(run, 'item', 'rare', rng)] }) },
    ],
  },
  {
    id: 'old-climber', name: 'The Old Climber', text: 'He got nearly to the top, once. He is burning his gear to keep warm.',
    choices: [
      { label: 'Trade him two boons', cost: 'Lose two random boons. Gain a legendary one.', can: (run) => run.build.boons.length >= 2, go: (run, rng) => { for (let i = 0; i < 2; i++) lose(run.build.boons, pick(run.build.boons, rng)); return { text: 'He was saving it for the last stretch.', got: [boonOf(run, rng, 'legendary')] }; } },
      { label: 'Sit with him', cost: '+30 stardust and Vigor.', go: () => ({ text: 'He tells you which way the wind comes from.', got: [{ kind: 'dust', n: 30 }, { kind: 'boon', id: 'vigor' }] }) },
    ],
  },
  {
    id: 'deep-well', name: 'A Well With No Rope', text: 'You drop a stone in and somebody says thank you.',
    choices: [
      { label: 'Drop 20 stardust', cost: 'Pick one of two good cards.', can: (run) => run.dust >= 20, go: (run, rng) => { run.dust -= 20; return { text: 'Two things come up.', offer: dealHand(run, 'elite', 2, rng) }; } },
      { label: 'Drop 70 stardust', cost: 'Pick one of three epic or legendary cards.', can: (run) => run.dust >= 70, go: (run, rng) => { run.dust -= 70; return { text: 'The whole well lights up.', offer: dealHand(run, 'boss', 3, rng) }; } },
      walk('"You\'re welcome," you say, and go.'),
    ],
  },
];
export const getEvent = (id: string): LegendEvent | undefined => EVENTS.find((e) => e.id === id);
export const nameOfCard = (run: Run, c: Card): string => cardFace(run, c).title;
