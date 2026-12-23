import { findElementDef } from '../data/ElementRoster';
import type { ElementFilter, QuestReward, QuestTask } from './QuestTypes';

/** Task and reward wording, written from the data so a line can never promise the wrong number. */

const RUNGS = ['', 'Easy', 'Normal', 'Hard', 'Expert', 'Nightmare'];
const nameOf = (id: string): string => findElementDef(id)?.name ?? id;
const list = (ids: string[]): string => (ids.length < 2 ? ids.map(nameOf).join('') : `${ids.slice(0, -1).map(nameOf).join(', ')} or ${nameOf(ids[ids.length - 1])}`);
const cap = (s: string): string => s[0].toUpperCase() + s.slice(1);
const plural = (n: number, one: string, many = `${one}s`): string => `${n} ${n === 1 ? one : many}`;

const AS: Record<string, string> = { base: 'a base element', lab: 'an element you fused in the Lab', unstable: 'an unstable element' };
const VS: Record<string, string> = { base: 'base element', lab: 'Lab element', unstable: 'unstable element' };
const as = (f: ElementFilter): string => (typeof f === 'string' ? AS[f] : list(f));
const modeWord = (d?: string): string => (d ? ` on ${cap(d)}` : '');

export function taskText(t: QuestTask): string {
  switch (t.on) {
    case 'win': {
      const kind = Array.isArray(t.vs) ? `${list(t.vs)} opponent` : t.vs ? `${VS[t.vs]} opponent` : 'opponent';
      const rung = t.minDifficulty ? `${RUNGS[t.minDifficulty]}${t.minDifficulty < 5 ? '+' : ''} ` : '';
      const noun = `${rung}${kind}`;
      const count = t.each === 'vs' ? `${t.n} different ${noun}s` : t.n === 1 ? `${/^[AEIOU]/i.test(noun) ? 'an' : 'a'} ${noun}` : `${t.n} ${noun}s`;
      const parts = [`Beat ${count}`];
      if (t.minMutation) parts.push(`at mutation level ${t.minMutation}+`);
      if (t.capstone) parts.push('with a capstone mutation');
      if (t.as) parts.push(`playing ${as(t.as)}`);
      if (t.each === 'as') parts.push(t.as ? '(a different one each time)' : 'playing a different element each time');
      if (t.minHp) parts.push(`with ${Math.round(t.minHp * 100)}%+ health left`);
      if (t.within) parts.push(`in under ${t.within} seconds`);
      return parts.join(' ');
    }
    case 'points': return `Collect ${t.n} mutation points${t.minMutation ? ` from foes of level ${t.minMutation}+` : ''}`;
    case 'bounty': return t.bounty.mirror ? 'Bounty: win a mirror match against yourself' : `Bounty: ${t.bounty.name} (${t.bounty.mega ? 'MEGA ' : ''}${nameOf(t.bounty.element)})`;
    case 'husk': {
      const what = t.elements ? `${list(t.elements)} husks` : t.boss ? (t.n === 1 ? 'husk boss' : 'husk bosses') : t.category ? `${t.category} husks`
        : t.minTier === 3 ? 'third-tier elemental husks' : t.minTier === 2 ? 'elemental husks of tier 2 or higher' : t.branded ? 'elemental husks' : 'husks';
      return `Put down ${t.n} ${what}${modeWord(t.difficulty)}`;
    }
    case 'wave': return `Get through ${plural(t.n, 'invasion stretch', 'invasion stretches')}`;
    case 'reach': return `Get ${t.wave} stretches down one isle${modeWord(t.difficulty)}`;
    case 'fused': return `Have ${plural(t.n, `${t.abstract ? 'abstract mix' : 'Lab element'}`, t.abstract ? 'abstract mixes' : 'Lab elements')} discovered`;
    case 'stabilised': return `Have ${plural(t.n, 'unstable element')} stabilised`;
    case 'sample': return `Brew a sample of ${plural(t.n, 'different discovery', 'different discoveries')} (free, in the Lab)`;
    case 'explode': return `Blow up ${plural(t.n, 'mix', 'mixes')} in the ${t.grave ? 'Disgraced Lab' : 'Lab'}`;
    case 'contract': return `Complete ${plural(t.n, 'Disgraced Lab contract')}`;
    case 'legend': return t.rank === 'final' ? (t.n === 1 ? 'Beat the final boss of a Legend' : `Beat ${t.n} Legend final bosses`) : t.rank === 'boss' ? `Beat ${plural(t.n, 'Legend map boss', 'Legend map bosses')}` : `Win ${plural(t.n, 'fight')} in Legends`;
    case 'series': return `Win ${plural(t.n, 'ranked series', 'ranked series')}`;
    case 'adventure': return t.big ? `Beat ${plural(t.n, 'campaign boss', 'campaign bosses')} (prince, monarch, councilor or Sovereign)` : `Win ${plural(t.n, 'campaign fight')}`;
    case 'king': return t.n === 1 ? 'Beat the Disgraced King' : `Beat the Disgraced King ${t.n} times`;
  }
}

/** How far a task has to run. */
export const taskGoal = (t: QuestTask): number => (t.on === 'bounty' || t.on === 'reach' ? 1 : t.n);

/** Where to go to do it, for the log. */
export function taskWhere(t: QuestTask): string {
  switch (t.on) {
    case 'win': case 'points': return 'any fight against a bot';
    case 'bounty': return 'Duel, then BOUNTY';
    case 'husk': case 'wave': case 'reach': return 'Invasion';
    case 'fused': case 'sample': return 'the Lab';
    case 'explode': return t.grave ? 'the Disgraced Lab' : 'the Lab';
    case 'stabilised': case 'contract': return 'the Disgraced Lab';
    case 'legend': return 'Legends';
    case 'series': return 'Ranked';
    case 'adventure': return 'the Ten Isles or Classic';
    case 'king': return 'the last page of the Shop';
  }
}

export const JOURNAL_NAMES = { hunter: 'Hunter\'s Journal', lab: 'Lab Journal', husk: 'Husk Journal' } as const;

export interface RewardChip { icon: string; text: string; color: number; big?: boolean }

/** A reward, piece by piece, the best first. */
export function rewardChips(r: QuestReward): RewardChip[] {
  const out: RewardChip[] = [];
  const el = r.element ? findElementDef(r.element) : undefined;
  if (el) out.push({ icon: el.emoji, text: `${el.name.toUpperCase()} (element)`, color: el.color, big: true });
  if (r.journal) out.push({ icon: '📖', text: JOURNAL_NAMES[r.journal], color: 0xe4d0a0, big: true });
  if (r.divine) out.push({ icon: '💠', text: plural(r.divine, 'Divine Nucleus', 'Divine Nuclei'), color: 0xc98aff });
  if (r.nuclei) out.push({ icon: '⚛️', text: plural(r.nuclei, 'Nucleus', 'Nuclei'), color: 0x7df9ff });
  if (r.shards) out.push({ icon: '💎', text: `${r.shards} Shards`, color: 0xffd36a });
  if (r.corrupt) out.push({ icon: '🩸', text: `${r.corrupt} Corrupt Shards`, color: 0xd85a7a });
  if (r.fuel) out.push({ icon: '🕯️', text: `${r.fuel} Nightmare Fuel`, color: 0xa66ae0 });
  return out;
}
