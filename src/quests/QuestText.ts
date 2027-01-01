import { findElementDef } from '../data/ElementRoster';
import { CRATES } from '../potions/Crates';
import { bottleColors, bottleName, ISLE_NAMES } from '../potions/PotionDefs';
import { getSeed } from '../hub/HubGarden';
import { FISH, RODS } from '../isles/content/stores';
import type { AnomalyKind, ElementFilter, QuestReward, QuestTask, RockKind } from './QuestTypes';

/** Task and reward wording, written from the data so a line can never promise the wrong number. */

const RUNGS = ['', 'Easy', 'Normal', 'Hard', 'Expert', 'Nightmare'];
const nameOf = (id: string): string => findElementDef(id)?.name ?? id;
const list = (ids: string[]): string => (ids.length < 2 ? ids.map(nameOf).join('') : `${ids.slice(0, -1).map(nameOf).join(', ')} or ${nameOf(ids[ids.length - 1])}`);
const cap = (s: string): string => s[0].toUpperCase() + s.slice(1);
const plural = (n: number, one: string, many = `${one}s`): string => `${n} ${n === 1 ? one : many}`;

const AS: Record<string, string> = { base: 'a base element', lab: 'an element you fused in the Lab', abstract: 'an abstract mix', unstable: 'an unstable element' };
const VS: Record<string, string> = { base: 'base element', lab: 'Lab element', abstract: 'abstract mix', unstable: 'unstable element' };
const as = (f: ElementFilter): string => (typeof f === 'string' ? AS[f] : list(f));
const modeWord = (d?: string): string => (d ? ` on ${cap(d)}` : '');

const fishName = (id: string): string => FISH.find((x) => x.id === id)?.name ?? id;
const HOMES: Record<string, string> = { any: 'common', ocean: 'sea', isle: 'isle', rare: 'rare', court: 'court' };
export const ANOMALY_NAMES: Record<AnomalyKind, string> = { split: 'Twin Rune', shift: 'Shifting Rune', snake: 'Serpent Rune', arena: 'Living Rune' };
const ROCKS: Record<RockKind, [string, string]> = { gem: ['crystal', 'crystals'], rock: ['plain rock', 'plain rocks'], mimic: ['mimic', 'mimics'], elder: ['Elder Mimic', 'Elder Mimics'] };

/** "3 seeds", "2 ripe Nucleus or Crate plants". */
function seedWords(n: number, ids?: string[], before = '', noun = 'Seed'): string {
  const names = (ids ?? []).map((id) => (getSeed(id)?.name ?? id).replace(/ Seed$/, '')).join(' or ');
  return `${n} ${before}${names ? `${names} ` : ''}${plural(n, names ? noun : noun.toLowerCase()).replace(/^\d+ /, '')}`;
}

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
      if (t.focus) parts.push('with a focus on');
      if (t.within) parts.push(`in under ${t.within} seconds`);
      return parts.join(' ');
    }
    case 'points': return `Collect ${t.n} mutation points${t.minMutation ? ` from foes of level ${t.minMutation}+` : ''}`;
    case 'bounty': return t.bounty.mirror ? 'Bounty: win a mirror match against yourself' : t.bounty.pair ? `2V2 bounty: ${t.bounty.name} (${nameOf(t.bounty.element)} and ${nameOf(t.bounty.pair.second)}), with ${nameOf(t.bounty.pair.ally)} on your side` : `Bounty: ${t.bounty.name} (${t.bounty.mega ? 'MEGA ' : ''}${nameOf(t.bounty.element)})`;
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
    case 'mixed': return `Have ${plural(t.n, 'focus', 'focuses')} mixed${t.lab ? ` in the ${t.lab === 'disgraced' ? 'Disgraced Lab' : 'Lab'}` : ''}`;
    case 'legend': return t.rank === 'final' ? (t.n === 1 ? 'Beat the final boss of a Legend' : `Beat ${t.n} Legend final bosses`) : t.rank === 'boss' ? `Beat ${plural(t.n, 'Legend map boss', 'Legend map bosses')}` : `Win ${plural(t.n, 'fight')} in Legends`;
    case 'series': return `Win ${plural(t.n, 'ranked series', 'ranked series')}`;
    case 'adventure': return t.big ? `Beat ${plural(t.n, 'campaign boss', 'campaign bosses')} (prince, monarch, councilor or Sovereign)` : `Win ${plural(t.n, 'campaign fight')}`;
    case 'fish': {
      if (t.each === 'isle') return `Catch a fish in the waters of ${t.n} different isles`;
      const kind = t.fish ? (t.fish.length === 1 ? fishName(t.fish[0]) : t.fish.map(fishName).join(' or ')) : t.home ? `${t.home.map((x) => HOMES[x]).join(' or ')} fish` : 'fish';
      const size = t.minSize ? `big ` : '', where = t.isle ? ` in the waters of ${ISLE_NAMES[t.isle]}` : '';
      return `Catch ${t.each === 'fish' ? `${t.n} different kinds of ${size}${kind}` : `${t.n} ${size}${kind}`}${where}${t.minSize ? ` (${Math.round(t.minSize * 100)}%+ of the way to its full size)` : ''}`;
    }
    case 'logged': return `Have ${t.n} kinds of fish in your log`;
    case 'haul': return `Fish up ${plural(t.n, 'crate or potion', 'crates or potions')}`;
    case 'mine': return `Break ${t.kind ? plural(t.n, ...ROCKS[t.kind]) : plural(t.n, 'crystal or rock', 'crystals or rocks')}${t.minFloor ? ` on ${t.minFloor < 4 ? `floor ${t.minFloor} or deeper` : 'the deepest floor'}` : ''}`;
    case 'dungeon': return `Clear ${plural(t.n, 'mine dungeon')} (all five rooms)`;
    case 'anomaly': return t.kind ? `Beat ${t.n === 1 ? 'a foe' : `${t.n} foes`} changed by the ${ANOMALY_NAMES[t.kind]}` : t.each ? `Beat ${t.n} different anomalies` : `Beat ${plural(t.n, 'anomaly', 'anomalies')}`;
    case 'plant': return t.each ? `Plant ${t.n} different kinds of seed` : `Plant ${seedWords(t.n, t.seeds)}`;
    case 'grow': return t.each ? `Pick ${t.n} different kinds of ripe plant` : `Pick ${seedWords(t.n, t.seeds, t.bees ? 'pollinated ' : 'ripe ', 'plant')}`;
    case 'hasten': return `Splash ${plural(t.n, 'growing plant')} with a Splash Growth Potion`;
    case 'beds': return `Have ${t.n} beds cleared in your garden`;
    case 'venom': return `Beat Venom${t.hard ? '\'s corrupt form' : ''}, under the trapdoor${t.each ? `, finishing with ${t.n} different elements` : t.n === 1 ? '' : `, ${t.n} times`}`;
  }
}

/** How far a task has to run. */
export const taskGoal = (t: QuestTask): number => (t.on === 'bounty' || t.on === 'reach' ? 1 : t.n);

/** What a Vile Potion can ask more of, and a Swift-Skip can shorten: things that are simply counted. */
export const isCounted = (t: QuestTask): boolean =>
  (['win', 'fish', 'anomaly', 'plant', 'grow'].includes(t.on) && !('each' in t && t.each)) || ['haul', 'mine', 'points', 'husk', 'wave', 'explode', 'series', 'adventure', 'legend', 'hasten'].includes(t.on);
/** The task as it stands with `vile` Vile Potions on it. */
export const harderTask = (t: QuestTask, vile: number): QuestTask =>
  (vile && isCounted(t) && 'n' in t ? { ...t, n: Math.ceil(t.n * (1 + 0.5 * vile)) } : t);
/** Currencies grow with every Vile Potion; one-off prizes do not. */
export function vileReward(r: QuestReward, vile: number): QuestReward {
  if (!vile) return r;
  const up = (n?: number): number | undefined => (n ? Math.round(n * (1 + 0.5 * vile)) : n);
  return { ...r, shards: up(r.shards), nuclei: up(r.nuclei), corrupt: up(r.corrupt), divine: up(r.divine), fuel: up(r.fuel) };
}

/** Where to go to do it, for the log. */
export function taskWhere(t: QuestTask): string {
  switch (t.on) {
    case 'win': case 'points': return 'any fight against a bot';
    case 'bounty': return 'Duel, then BOUNTY';
    case 'husk': case 'wave': case 'reach': return 'Invasion';
    case 'fused': case 'sample': return 'the Lab';
    case 'explode': return t.grave ? 'the Disgraced Lab' : 'the Lab';
    case 'stabilised': return 'the Disgraced Lab';
    case 'mixed': return `${t.lab === 'disgraced' ? 'the Disgraced Lab' : t.lab ? 'the Lab' : 'either lab'}: an element you fused goes back in with a plain vial`;
    case 'legend': return 'Legends';
    case 'series': return 'Ranked';
    case 'adventure': return 'the Ten Isles';
    case 'venom': return 'the trapdoor at Venom\'s counter';
    case 'fish': case 'logged': return t.on === 'fish' && !t.isle && !t.each && !t.home && !t.fish?.includes('fish-swordfish') ? 'any water in the Ten Isles, or the Hub\'s pool' : 'the Ten Isles, or the Hub\'s pool with a Sea Potion in it';
    case 'haul': return 'any water, with the Dredge Rod or the Depths Rod';
    case 'mine': return 'the mine under the Hub';
    case 'dungeon': return 'the mine: trapdoors hide under rocks';
    case 'plant': case 'grow': return 'the garden in the Hub';
    case 'hasten': return 'the garden in the Hub: TAB, then hold the potion out';
    case 'beds': return 'the gardener in the Hub';
    case 'anomaly': return 'duels: a rune on the edge of the arena, E beside it';
  }
}

export const JOURNAL_NAMES = { hunter: 'Hunter\'s Journal', lab: 'Lab Journal', husk: 'Husk Journal', fish: 'Fishing Book' } as const;

export interface RewardChip { icon: string; text: string; color: number; big?: boolean }

/** A reward, piece by piece, the best first. */
export function rewardChips(r: QuestReward): RewardChip[] {
  const out: RewardChip[] = [];
  const el = r.element ? findElementDef(r.element) : undefined;
  if (el) out.push({ icon: el.emoji, text: `${el.name.toUpperCase()} (element)`, color: el.color, big: true });
  if (r.key) out.push({ icon: '🗝️', text: r.key === 'forbidden' ? 'Forbidden Key' : 'Trapdoor Key', color: r.key === 'forbidden' ? 0xe0405a : 0x8ae05a, big: true });
  if (r.journal) out.push({ icon: '📖', text: JOURNAL_NAMES[r.journal], color: 0xe4d0a0, big: true });
  const rod = r.rod ? RODS.find((x) => x.id === r.rod) : undefined;
  if (rod) out.push({ icon: '🎣', text: rod.name, color: rod.color, big: true });
  if (r.brace) out.push({ icon: '⛏️', text: `${r.brace > 1.5 ? 'Greater Pick-Brace' : 'Pick-Brace'} (+${Math.round((r.brace - 1) * 100)}% mining)`, color: 0x5ae0c0, big: true });
  if (r.crate) out.push({ icon: '📦', text: CRATES[r.crate].name, color: CRATES[r.crate].color, big: true });
  const bottles = new Map<string, number>();
  for (const p of r.potions ?? []) bottles.set(p, (bottles.get(p) ?? 0) + 1);
  for (const [key, n] of bottles) out.push({ icon: '🧪', text: `${key === 'random:x' ? 'Any X-Potion' : bottleName(key)}${n > 1 ? ` ×${n}` : ''}`, color: bottleColors(key)[0] ?? 0xe07aff });
  for (const [id, n] of r.fish ?? []) { const d = FISH.find((x) => x.id === id); out.push({ icon: '🐟', text: `${fishName(id)}${n > 1 ? ` ×${n}` : ''}`, color: d?.color ?? 0x9ab4c8 }); }
  for (const [id, n] of r.seeds ?? []) { const s = getSeed(id); if (s) out.push({ icon: '🌱', text: `${s.name}${n > 1 ? ` ×${n}` : ''}`, color: s.color }); }
  if (r.divine) out.push({ icon: '💠', text: plural(r.divine, 'Divine Nucleus', 'Divine Nuclei'), color: 0xc98aff });
  if (r.nuclei) out.push({ icon: '⚛️', text: plural(r.nuclei, 'Nucleus', 'Nuclei'), color: 0x7df9ff });
  if (r.shards) out.push({ icon: '💎', text: `${r.shards} Shards`, color: 0xffd36a });
  if (r.corrupt) out.push({ icon: '🩸', text: `${r.corrupt} Corrupt Shards`, color: 0xd85a7a });
  if (r.fuel) out.push({ icon: '🕯️', text: `${r.fuel} Nightmare Fuel`, color: 0xa66ae0 });
  return out;
}
