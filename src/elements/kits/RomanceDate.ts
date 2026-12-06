import { ELEMENT_MAP } from '../ElementRegistry';
import type { Element } from '../Element';
import type { Ability } from '../Ability';

/**
 * Passion's Q, "Shoot your shot!" — the dating sim's script. Pure data: given a seed and the
 * date's element it builds the same five questions on every machine, so an online victim can
 * watch the caster's answers arrive by index.
 *
 * The questions are meant to be hard, not flattering:
 * - **Memory** — the date's opening line drops three throwaway facts; one comes back later.
 * - **Kit** — the date's real abilities against look-alikes from other elements (names,
 *   keys, the ultimate, the odd one out, the slowest cooldown).
 * - **Trap** — a line that states a rule, then invites you to break it. The obvious,
 *   romantic answer is the wrong one; reading the line closely is the point.
 */

export interface DateQuestion {
  /** What the date says. */
  line: string;
  options: string[];
  correct: number;
}

export interface DateScript {
  /** The date's opening line (shown before the first question; carries the memory facts). */
  intro: string;
  name: string;
  questions: DateQuestion[];
}

/** Seeded 0..1 generator (mulberry32). */
function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick<T>(r: () => number, list: T[]): T {
  return list[Math.floor(r() * list.length) % list.length];
}

function shuffle<T>(r: () => number, list: T[]): T[] {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Shuffle a right answer in among wrong ones. */
function ask(r: () => number, line: string, right: string, wrong: string[]): DateQuestion {
  const opts = shuffle(r, [right, ...wrong.slice(0, 3)]);
  return { line, options: opts, correct: opts.indexOf(right) };
}

const SLOTS: { key: string; i: number }[] = [
  { key: 'Click', i: 0 }, { key: 'E', i: 1 }, { key: 'R', i: 2 }, { key: 'F', i: 3 }, { key: 'Q', i: 4 },
];

/** Other elements with a full five-key kit (the look-alike pool). */
function others(selfId: string): Element[] {
  return Object.values(ELEMENT_MAP).filter((e) => e.id !== selfId && e.abilities.length >= 5);
}

/** `n` distinct ability names from other elements at slot `i`, avoiding `avoid`. */
function lookAlikes(r: () => number, selfId: string, i: number, n: number, avoid: Set<string>): string[] {
  const out: string[] = [];
  const pool = shuffle(r, others(selfId));
  for (const e of pool) {
    const a: Ability | undefined = e.abilities[i];
    if (!a || avoid.has(a.name)) continue;
    avoid.add(a.name);
    out.push(a.name);
    if (out.length >= n) break;
  }
  while (out.length < n) out.push(['Heartstring', 'Soft Spot', 'Rosewater', 'Lovesick'][out.length]);
  return out;
}

// ── Kit questions ───────────────────────────────────────────────────────────

function kitQuestions(r: () => number, el: Element): DateQuestion[] {
  const ab = el.abilities;
  const names = new Set(ab.map((a) => a.name));
  const qs: DateQuestion[] = [];
  if (ab.length < 5) return qs;

  // Which is my ultimate?
  qs.push(ask(r, 'Everyone has a move they save for the end of the night. Which one is mine?',
    ab[4].name, lookAlikes(r, el.id, 4, 3, new Set(names))));

  // What's on a given key?
  const slot = pick(r, SLOTS.slice(0, 4));
  qs.push(ask(r, `I always reach for the same thing on ${slot.key}. What is it?`,
    ab[slot.i].name, lookAlikes(r, el.id, slot.i, 3, new Set(names))));

  // The odd one out: three of mine and one that isn't.
  const mine = shuffle(r, ab.slice(0, 5)).slice(0, 3).map((a) => a.name);
  const stranger = lookAlikes(r, el.id, Math.floor(r() * 5), 1, new Set(names))[0];
  {
    const opts = shuffle(r, [...mine, stranger]);
    qs.push({ line: 'Somebody has been telling people I do things I would never do. Which of these is NOT me?', options: opts, correct: opts.indexOf(stranger) });
  }

  // My slowest move (not counting the ultimate) — only when it is unambiguous.
  const four = ab.slice(0, 4);
  const sorted = four.slice().sort((a, b) => b.cooldown - a.cooldown);
  if (sorted[0].cooldown > sorted[1].cooldown && new Set(four.map((a) => a.name)).size === 4) {
    const opts = shuffle(r, four.map((a) => a.name));
    qs.push({ line: 'Some things I can only do once in a while. Which of these takes me longest to do again? (Not my big finish.)', options: opts, correct: opts.indexOf(sorted[0].name) });
  }

  // The key a move lives on.
  const which = pick(r, SLOTS);
  qs.push(ask(r, `Guess where I keep ${ab[which.i].name}.`, which.key,
    shuffle(r, SLOTS.filter((s) => s.key !== which.key)).map((s) => s.key)));
  return shuffle(r, qs);
}

// ── Memory ──────────────────────────────────────────────────────────────────

const FLOWERS = ['marigolds', 'peonies', 'foxgloves', 'camellias', 'snapdragons', 'hyacinths', 'larkspur', 'anemones'];
const SIGNS = ['a Scorpio', 'a Capricorn', 'a Gemini', 'an Aquarius', 'a Virgo', 'a Pisces', 'a Libra', 'a Taurus'];
const PETS = ['a three-legged cat', 'a goldfish named Kevin', 'two very loud geese', 'a tortoise older than me', 'a hamster called Duchess'];

interface Memory { intro: string; question: DateQuestion }

function memory(r: () => number, name: string): Memory {
  const flower = pick(r, FLOWERS);
  const sign = pick(r, SIGNS);
  const days = 12 + Math.floor(r() * 80);
  const pet = pick(r, PETS);
  const intro = `Hi. I'm ${name}. Full disclosure: I adore ${flower}, I'm ${sign}, I live with ${pet}, `
    + `and I've been single for ${days} days. Anyway — impress me.`;
  const kind = Math.floor(r() * 4);
  // Wrong numbers are the ones a skim would land on: digits swapped, off by a little.
  const swapped = Number(String(days).split('').reverse().join(''));
  const dayWrong = [...new Set([swapped !== days ? swapped : days + 9, days + 3, days - 4, days + 10].filter((d) => d !== days && d > 0))];
  const q = [
    ask(r, 'So. What flowers am I going to expect from you?', flower, shuffle(r, FLOWERS.filter((f) => f !== flower))),
    ask(r, 'Do you even remember my star sign?', sign.replace(/^an? /, ''), shuffle(r, SIGNS.filter((s) => s !== sign)).map((s) => s.replace(/^an? /, ''))),
    ask(r, 'How long did I say I had been single?', `${days} days`, dayWrong.map((d) => `${d} days`)),
    ask(r, 'Who is waiting for me at home?', pet, shuffle(r, PETS.filter((p) => p !== pet))),
  ][kind];
  return { intro, question: q };
}

// ── Traps: the line sets a rule; the charming answer breaks it ─────────────

type Trap = (r: () => number) => DateQuestion;

const TRAPS: Trap[] = [
  (r) => ask(r, 'I am so tired of people commenting on my looks. Say something nice about me.',
    'Your timing in a fight is impeccable.', ['Your eyes are unreal.', 'That colour is gorgeous on you.', 'You look radiant tonight.']),
  (r) => ask(r, 'Whatever you do, do NOT say you love me. Tell me how you feel.',
    'I could spend a lot more evenings like this one.', ['I love you.', 'I think I love you.', 'I love everything about you.']),
  (r) => ask(r, 'Answer with a question. Why did you ask me out?',
    'Why would anyone not?', ['Because you are wonderful.', 'I could not stop thinking about you.', 'Honestly? Your laugh.']),
  (r) => ask(r, 'Pick the date I would hate. I hate anything loud.',
    'A fireworks show.', ['A quiet library.', 'Stargazing on a hill.', 'A candlelit dinner.']),
  (r) => ask(r, 'I only trust people who admit something embarrassing. Go on.',
    'I practised this conversation in a mirror.', ['I have nothing to hide.', 'I am pretty much perfect, honestly.', 'You first.']),
  (r) => ask(r, 'I asked my last date for a number between one and ten and they said seven. Do not be like them.',
    'Four.', ['Seven.', 'Seven, obviously.', 'Lucky seven.']),
  (r) => ask(r, 'I am allergic to roses. What did you bring me?',
    'A box of chocolates.', ['A dozen red roses.', 'A single perfect rose.', 'Rose-scented perfume.']),
  (r) => ask(r, 'Describe me in exactly three words.',
    'Clever, kind, dangerous.', ['Absolutely stunning.', 'The most beautiful person here.', 'Perfect.']),
  (r) => ask(r, 'Tell me something about you that is NOT a compliment about me.',
    'I hum when I am nervous.', ['You make me nervous.', 'I like how you think.', 'I could listen to you all night.']),
  (r) => ask(r, 'I like people who never agree with me. The sky tonight is lovely, isn\'t it?',
    'I have seen better skies.', ['Breathtaking.', 'Not as lovely as you.', 'Yes, it really is.']),
  (r) => ask(r, 'Pay attention: which of my words in this sentence is the longest?',
    'attention', ['sentence', 'longest', 'which']),
  (r) => ask(r, 'My last three dates were on a Tuesday, a Thursday and a Saturday. Keep the pattern: when is ours?',
    'Monday.', ['Sunday.', 'Tuesday.', 'Friday.']),
];

/** The whole date: an intro with the memory facts, then five questions (the memory one late). */
export function buildDate(seed: number, elementId: string): DateScript {
  const r = rng(seed * 2654435761 + 97);
  const el = ELEMENT_MAP[elementId];
  const name = el?.name ?? 'Stranger';
  const mem = memory(r, name);
  const kit = el ? kitQuestions(r, el) : [];
  const traps = shuffle(r, TRAPS).map((t) => t(r));
  const picked: DateQuestion[] = [];
  // Two kit questions and two traps, interleaved; the memory question lands fourth or fifth.
  const k = kit.slice(0, 2);
  const tr = traps.slice(0, 4 - k.length);
  while (k.length || tr.length) {
    if (tr.length) picked.push(tr.shift()!);
    if (k.length) picked.push(k.shift()!);
  }
  picked.splice(3 + Math.floor(r() * 2), 0, mem.question);
  return { intro: mem.intro, name, questions: picked.slice(0, DATE_QUESTIONS) };
}

export const DATE_QUESTIONS = 5;
