import { isCheatMode, saveKey } from '../data/Cheats';
import { CHARMS } from '../data/charms/CharmDefs';
import { ownsCharm } from '../data/charms/CharmSave';
import * as PlayerData from '../data/PlayerData';
import * as IslesSave from '../isles/IslesSave';
import { bedsOpen, giveSeed, hasPlanted } from '../hub/HubGarden';
import { isProgressLocked } from '../data/ProgressLock';
import { FOCUS_MIXES } from '../data/FocusRecipes';
import { RECIPES } from '../data/Recipes';
import { UNSTABLE_RECIPES } from '../data/UnstableRecipes';
import { ALL_LINES, counterOf, FORBIDDEN_QUEST, GIVERS, getGiver, HARVEST_LEVEL, linesOf, questAt, SILENCE_WAVE, TRAPDOOR_QUEST } from './QuestData';
import { harderTask, isCounted, taskGoal, taskText, vileReward } from './QuestText';
import { bottleKey, COURT_BREWS, POTIONS, SEASONAL } from '../potions/PotionDefs';
import { giveCrate, givePotion, takePotion } from '../potions/PotionSave';
import type { ElementFilter, GiverId, JournalId, LineId, Quest, QuestBounty, QuestEvent, QuestReward, QuestTask } from './QuestTypes';

/**
 * The quest book-keeping: who is open, which quest each line is on, and how far along it is. Everything that can
 * happen in the game is reported here through `note`, by whoever saw it happen; nothing else moves a quest.
 *
 * Kept in a record of its own beside the main save. Progress is on the side of the player's memory: a task that asks
 * how many elements have been discovered reads the save, so old discoveries count.
 */

const KEY = 'elemental_quests';

interface GiverState {
  open: boolean;
  /** Quests turned in; the index of the next one. */
  done: number;
  accepted: boolean;
  count: number[];
  /** For tasks that want different things: what has been seen. */
  seen: string[][];
  /** Vile Potions on the current quest, and whether it has had its Swift-Skip. */
  vile?: number;
  skipped?: boolean;
  /** The hunter has handed over the journal. */
  journal?: boolean;
}
/** `fish`: catches owed to a campaign that was not there to take them. */
type Save = Record<LineId, GiverState> & { fish?: Record<string, number> };

const blank = (open = false): GiverState => ({ open, done: 0, accepted: false, count: [], seen: [] });

// Re-read only when the record on disk is not the one we last saw (another profile, another tab).
let cache: { key: string; raw: string | null; save: Save } | null = null;

function load(): Save {
  const key = saveKey(KEY);
  let raw: string | null = null;
  try { raw = localStorage.getItem(key); } catch { /* storage unavailable */ }
  if (cache && cache.key === key && cache.raw === raw) return cache.save;
  let p: Partial<Record<LineId, Partial<GiverState>>> & { fish?: Record<string, number> } = {};
  try { p = raw ? JSON.parse(raw) : {}; } catch { /* corrupted: start fresh */ }
  const save = {} as Save;
  for (const g of ALL_LINES) save[g.id] = { ...blank(g.id === 'hunt'), ...(p[g.id] ?? {}) };
  // Venom's line used to run to thirty; what was past twenty is a line of its own now.
  const v = save.venom, end = getGiver('venom').quests.length;
  if (v.done >= end) Object.assign(v, { done: end, accepted: false, count: [], seen: [] });
  if (p.fish) save.fish = p.fish;
  cache = { key, raw, save };
  return save;
}

function persist(): void {
  if (!cache) return;
  const raw = JSON.stringify(cache.save);
  try { localStorage.setItem(cache.key, raw); cache.raw = raw; } catch { /* storage unavailable */ }
}

// ── News ───────────────────────────────────────────────────────────────

export interface QuestNews { text: string; accent: number }
/** Told on the next menu, never during a fight. Not saved. */
const news: QuestNews[] = [];
export const nextNews = (): QuestNews | undefined => news.shift();
export const hasNews = (): boolean => news.length > 0;

/** Something worth telling on the next menu that is not about a quest. */
export function tellNews(text: string, accent: number): void { news.push({ text, accent }); }

/** One line for each quest: a later step replaces the one still waiting to be shown. */
function tell(id: LineId, key: string, text: string): void {
  const accent = getGiver(id).accent, tag = `${key}\n`;
  const old = news.findIndex((n) => (n as QuestNews & { tag?: string }).tag === tag);
  if (old >= 0) news.splice(old, 1);
  news.push({ text, accent, tag } as QuestNews);
}

// ── Reading ────────────────────────────────────────────────────────────

export type GiverPhase = 'locked' | 'offer' | 'active' | 'ready' | 'finished';

export const vileOn = (id: LineId): number => load()[id].vile ?? 0;

/** The quest a giver is on, with its Vile Potions worked in. */
export function currentQuest(id: LineId): Quest | null {
  const s = load()[id], quest = questAt(getGiver(id), s.done), vile = s.vile ?? 0;
  return !quest ? null : vile ? { ...quest, tasks: quest.tasks.map((t) => harderTask(t, vile)), reward: vileReward(quest.reward, vile) } : quest;
}

export const VILE_MAX = 3;
/** Why this quest cannot take a Vile or a Swift-Skip Potion, or null. */
export function pourBlocker(id: LineId, potion: 'vile' | 'swift'): string | null {
  const s = load()[id];
  if (giverPhase(id) !== 'active') return 'Only a quest you are on.';
  if (!currentQuest(id)!.tasks.some(isCounted)) return 'Nothing in this quest is counted.';
  return potion === 'vile' ? ((s.vile ?? 0) >= VILE_MAX ? 'It cannot take any more.' : null) : s.skipped ? 'One Swift-Skip a quest.' : null;
}
/** Pour one on. True when it took. */
export function pour(id: LineId, key: string): boolean {
  const potion = key.startsWith('vile') ? 'vile' : 'swift', x = key.endsWith(':x');
  if (pourBlocker(id, potion) || !takePotion(key)) return false;
  const s = load()[id];
  if (potion === 'vile') s.vile = Math.min(VILE_MAX, (s.vile ?? 0) + (x ? 2 : 1));
  else {
    s.skipped = true;
    currentQuest(id)!.tasks.forEach((t, i) => { if (isCounted(t)) s.count[i] = Math.min(taskGoal(t), (s.count[i] ?? 0) + Math.max(1, Math.round(taskGoal(t) * (x ? 0.4 : 0.2)))); });
  }
  persist();
  return true;
}

/** Venom's later lines open with a boss each, and need no opening of their own. */
const isOpen = (id: LineId): boolean =>
  id === 'venomHard' ? isCheatMode() || PlayerData.isVenomDefeated() : id === 'venomEndless' ? isCheatMode() || PlayerData.isVenomHardDefeated() : load()[id].open;

export function giverPhase(id: LineId): GiverPhase {
  const s = load()[id];
  if (!isOpen(id)) return 'locked';
  const quest = currentQuest(id);
  if (!quest) return 'finished';
  if (!s.accepted) return 'offer';
  return quest.tasks.every((t, i) => taskCount(id, i) >= taskGoal(t)) ? 'ready' : 'active';
}

/** The line whose quest is already being done for this one's counter: a counter gives out one at a time. */
export const busyWith = (id: LineId): LineId | null => linesOf(counterOf(id)).find((l) => l !== id && load()[l].accepted) ?? null;

const URGENCY: GiverPhase[] = ['ready', 'active', 'offer', 'finished', 'locked'];
/** Of a counter's lines, the one to talk about: something to pay out, then something running, then something new. */
export const mainLine = (id: GiverId): LineId => URGENCY.map((p) => linesOf(id).find((l) => giverPhase(l) === p)).find((l) => l)!;
export const counterPhase = (id: GiverId): GiverPhase => giverPhase(mainLine(id));

/** The two keys Venom gives. Whoever got past a door before it had one keeps it open. */
export const hasTrapdoorKey = (): boolean => isCheatMode() || PlayerData.isVenomDefeated() || questsDone('venom') >= TRAPDOOR_QUEST;
export const hasForbiddenKey = (): boolean => isCheatMode() || PlayerData.isVenomHardDefeated() || questsDone('venomHard') >= FORBIDDEN_QUEST;

export const questsDone = (id: LineId): number => load()[id].done;

const fusedCount = (abstract: boolean): number =>
  RECIPES.filter((r) => PlayerData.isElementUnlocked(r.result) && (!abstract || !BASE.includes(r.ingredients[0]))).length;

/** How far task `i` of the giver's current quest has got, never past its goal. */
export function taskCount(id: LineId, i: number): number {
  const t = currentQuest(id)?.tasks[i], s = load()[id];
  if (!t) return 0;
  const n = t.on === 'fused' ? fusedCount(!!t.abstract)
    : t.on === 'logged' ? (IslesSave.hasActive() ? Object.keys(IslesSave.S().fishLog).length : 0)
    : t.on === 'beds' ? bedsOpen()
    : t.on === 'stabilised' ? UNSTABLE_RECIPES.filter((r) => PlayerData.isElementUnlocked(r.result)).length
    : t.on === 'mixed' ? FOCUS_MIXES.filter((m) => (!t.lab || m.lab === t.lab) && PlayerData.isFocusUnlocked(m.focusId)).length
    : s.count[i] ?? 0;
  return Math.min(taskGoal(t), n);
}

/** Bounties the player has taken on and not yet brought in. */
export function openBounties(): { giver: LineId; quest: Quest; bounty: QuestBounty }[] {
  return ALL_LINES.flatMap((g) => {
    if (giverPhase(g.id) !== 'active') return [];
    const quest = currentQuest(g.id)!;
    return quest.tasks.flatMap((t, i) => (t.on === 'bounty' && taskCount(g.id, i) < 1 ? [{ giver: g.id, quest, bounty: t.bounty }] : []));
  });
}

/** Anything waiting to be collected, for the badge on the menu. */
export const readyCount = (): number => ALL_LINES.filter((g) => giverPhase(g.id) === 'ready').length;

export function hasJournal(j: JournalId): boolean {
  if (isCheatMode()) return true;
  // The hunter gives it for talking. It used to be the pay for quest three, so whoever had done that has it.
  if (j === 'hunter') return !!load().hunt.journal || load().hunt.done >= 3;
  return GIVERS.some((g) => g.quests.some((qq, i) => qq.reward.journal === j && i < load()[g.id].done));
}

/** The first talk with the hunter: true when the journal has just changed hands. */
export function takeHunterJournal(): boolean {
  if (hasJournal('hunter')) return false;
  load().hunt.journal = true;
  persist();
  return true;
}

const paidSoFar = (id: LineId): QuestReward[] => { const n = load()[id].done; return getGiver(id).quests.slice(0, n).map((qq) => qq.reward); };

/** How many times harder everything in the mine is hit: the best pick-brace Stone has bound. */
export const braceMult = (): number => Math.max(1, ...paidSoFar('stone').map((r) => r.brace ?? 1));

/** The chance of a rune on the edge of an ordinary fight. Every quest done for Stone adds a little. */
export const anomalyChance = (): number => 0.15 + 0.0125 * questsDone('stone');

/** Rods and fish a quest paid belong to a campaign: hand them to the one being played, if there is one. */
export function deliverCatch(): void {
  if (!IslesSave.hasActive()) return;
  for (const r of paidSoFar('depths')) if (r.rod && !IslesSave.count(r.rod)) IslesSave.gainRod(r.rod);
  const s = load();
  if (!s.fish) return;
  for (const [id, n] of Object.entries(s.fish)) IslesSave.give(id, n);
  delete s.fish;
  persist();
}

/** Is a task of this kind being worked on? The Lab only brews samples while someone wants them. */
export const wants = (on: QuestTask['on']): boolean =>
  ALL_LINES.some((g) => giverPhase(g.id) === 'active' && currentQuest(g.id)!.tasks.some((t, i) => t.on === on && taskCount(g.id, i) < taskGoal(t)));

// ── Doing ──────────────────────────────────────────────────────────────

export function acceptQuest(id: LineId): void {
  if (giverPhase(id) !== 'offer' || busyWith(id)) return;
  const s = load()[id], n = currentQuest(id)!.tasks.length;
  s.accepted = true;
  s.count = Array(n).fill(0);
  s.seen = Array.from({ length: n }, () => []);
  persist();
}

/** Hand a finished quest in and be paid. Returns the quest, or null if there was nothing to hand in. */
export function turnIn(id: LineId): Quest | null {
  if (giverPhase(id) !== 'ready') return null;
  const s = load()[id], quest = currentQuest(id)!;
  s.done++;
  s.accepted = false;
  s.count = []; s.seen = [];
  delete s.vile; delete s.skipped;
  persist();
  // The surprises are settled here, so the board can say what came out.
  const reward = { ...quest.reward, potions: quest.reward.potions?.map((p) => (p === 'random:x' ? randomX() : p)) };
  pay(reward);
  return { ...quest, reward };
}

/** Any X-Potion but the ones got in one way only. */
const randomX = (): string => { const all = POTIONS.filter((p) => p.xText && !['slayer', 'respite', 'blast', 'grow', ...SEASONAL, ...COURT_BREWS].includes(p.id)); return bottleKey([all[Math.floor(Math.random() * all.length)].id], 'x'); };

function pay(r: QuestReward): void {
  for (const p of r.potions ?? []) givePotion(p);
  if (r.crate) giveCrate(r.crate);
  for (const [id, n] of r.seeds ?? []) for (let i = 0; i < n; i++) giveSeed(id);
  if (r.shards) PlayerData.addShards(r.shards);
  if (r.nuclei) PlayerData.addNuclei(r.nuclei);
  if (r.corrupt) PlayerData.addCorruptShards(r.corrupt);
  if (r.divine) PlayerData.addDivineNuclei(r.divine);
  if (r.fuel) PlayerData.addNightmareFuel(r.fuel);
  if (r.element) PlayerData.unlockElement(r.element);
  if (r.fish) { const s = load(), owed = (s.fish ??= {}); for (const [id, n] of r.fish) owed[id] = (owed[id] ?? 0) + n; persist(); }
  if (r.fish || r.rod) deliverCatch();
  // A new rod goes straight into the hand: it is better than the one that was there, or has something the others do not.
  if (r.rod && IslesSave.hasActive()) { IslesSave.S().rod = r.rod; IslesSave.persist(); }
}

function open(id: LineId): void {
  const s = load()[id];
  if (s.open) return;
  s.open = true;
  persist();
  tell(id, `open-${id}`, `${getGiver(id).name.toUpperCase()} HAS QUESTS FOR YOU\nThey are at the Quest Board`);
}

/** Bring out anyone whose terms were met before there was a board to stand at. */
export function refreshGivers(): void {
  if (isProgressLocked()) return;
  deliverCatch();
  if (isCheatMode()) { for (const g of GIVERS) if (!load()[g.id].open) { load()[g.id].open = true; persist(); } return; }
  if (fusedCount(false) > 0) open('venom');
  if (IslesSave.hasActive() && Object.keys(IslesSave.S().fishLog).length) open('depths');
  if (hasPlanted()) open('life');
  // A star sign's charm is given only by the last boss of a Legend.
  if (CHARMS.some((c) => c.source.kind === 'star' && ownsCharm(c.id))) open('myth');
}

const BASE = ['fire', 'water', 'life', 'air', 'earth'];
const LAB = new Set(RECIPES.map((r) => r.result));
const ABSTRACT = new Set(RECIPES.filter((r) => !BASE.includes(r.ingredients[0])).map((r) => r.result));
const UNSTABLE = new Set(UNSTABLE_RECIPES.map((r) => r.result));
const isOf = (id: string, f?: ElementFilter): boolean =>
  !f || (Array.isArray(f) ? f.includes(id) : f === 'base' ? BASE.includes(id) : f === 'lab' ? LAB.has(id) : f === 'abstract' ? ABSTRACT.has(id) : UNSTABLE.has(id));

/** What `e` is worth to `t`; `key` marks a thing that only counts once. */
function worth(t: QuestTask, e: QuestEvent): { n: number; key?: string } | null {
  const one = { n: 1 };
  if (t.on === 'bounty') return e.on === 'win' && e.bounty === t.bounty.id ? one : null;
  if (t.on === 'points') return e.on === 'win' && e.mutation > 0 && e.mutation >= (t.minMutation ?? 0) ? { n: e.mutation } : null;
  if (t.on === 'reach') return e.on === 'wave' && e.wave >= t.wave && (!t.difficulty || harder(e.difficulty, t.difficulty)) ? one : null;
  if (t.on !== e.on) return null;
  if (t.on === 'win' && e.on === 'win') {
    if (!isOf(e.as, t.as) || !isOf(e.vs, t.vs) || e.difficulty < (t.minDifficulty ?? 0) || e.mutation < (t.minMutation ?? 0)) return null;
    if ((t.capstone && !e.capstone) || e.hp < (t.minHp ?? 0) || e.seconds > (t.within ?? Infinity) || (t.focus && !e.focus)) return null;
    return t.each ? { n: 1, key: e[t.each] } : one;
  }
  if (t.on === 'husk' && e.on === 'husk') {
    if (t.elements && !t.elements.includes(e.element ?? '')) return null;
    if ((t.branded && !e.element) || (t.boss && !e.boss) || (t.category && e.category !== t.category)) return null;
    // A boss has a tier too, but it is not what a tier task is asking for.
    if (t.minTier && (e.tier < t.minTier || e.boss)) return null;
    return !t.difficulty || harder(e.difficulty, t.difficulty) ? one : null;
  }
  if (t.on === 'sample' && e.on === 'sample') return { n: 1, key: e.result };
  if (t.on === 'explode' && e.on === 'explode') return !!t.grave === e.grave ? one : null;
  if (t.on === 'legend' && e.on === 'legend') return !t.rank || e.rank === t.rank ? one : null;
  if (t.on === 'fish' && e.on === 'fish') {
    if ((t.fish && !t.fish.includes(e.fish)) || (t.home && !t.home.includes(e.home as 'any')) || (t.isle && e.isle !== t.isle) || e.size < (t.minSize ?? 0)) return null;
    // The Hub's own pool is nobody's water.
    if (t.each === 'isle') return e.isle ? { n: 1, key: e.isle } : null;
    return t.each ? { n: 1, key: e.fish } : one;
  }
  if (t.on === 'mine' && e.on === 'mine') return (!t.kind || t.kind === e.kind) && e.floor >= (t.minFloor ?? 0) ? one : null;
  if (t.on === 'anomaly' && e.on === 'anomaly') return t.kind && t.kind !== e.kind ? null : t.each ? { n: 1, key: e.kind } : one;
  if ((t.on === 'plant' && e.on === 'plant') || (t.on === 'grow' && e.on === 'grow')) {
    if ((t.seeds && !t.seeds.includes(e.seed)) || (t.on === 'grow' && t.bees && e.on === 'grow' && !e.bees)) return null;
    return t.each ? { n: 1, key: e.seed } : one;
  }
  if (t.on === 'venom' && e.on === 'venom') return t.hard && !e.hard ? null : t.each ? { n: 1, key: e.as } : one;
  if (t.on === 'adventure' && e.on === 'adventure') return !t.big || e.big ? one : null;
  return one;
}

const INVASION_ORDER = ['normal', 'brutal', 'masochistic'];
const harder = (got: string, asked: string): boolean => INVASION_ORDER.indexOf(got) >= INVASION_ORDER.indexOf(asked);

/** The mine runs in an arena whose fights count for nothing, but digging there is the whole point of it. */
const ALWAYS: QuestEvent['on'][] = ['mine', 'dungeon'];

/** Something happened. Moves every accepted quest it counts for, and opens anyone it should. */
export function note(e: QuestEvent): void {
  if (isProgressLocked() && !ALWAYS.includes(e.on)) return;
  const save = load();
  let changed = false;
  for (const g of ALL_LINES) {
    const s = save[g.id];
    if (!s.accepted) continue;
    const quest = currentQuest(g.id);
    if (!isOpen(g.id) || !s.accepted || !quest) continue;
    // Cheap test first: this runs on every husk that dies.
    const counted = quest.tasks.findIndex((t) => (e.on === 'lab' && (t.on === 'fused' || t.on === 'stabilised' || t.on === 'mixed')) || (e.on === 'fish' && t.on === 'logged') || (e.on === 'bed' && t.on === 'beds'));
    if (counted < 0 && !quest.tasks.some((t) => worth(t, e))) continue;
    const before = quest.tasks.map((_, i) => taskCount(g.id, i));
    let moved = false;
    quest.tasks.forEach((t, i) => {
      const w = before[i] < taskGoal(t) ? worth(t, e) : null;
      if (!w) return;
      if (w.key !== undefined) {
        const seen = (s.seen[i] ??= []);
        if (seen.includes(w.key)) return;
        seen.push(w.key);
      }
      s.count[i] = Math.min(taskGoal(t), (s.count[i] ?? 0) + w.n);
      changed = moved = true;
    });
    if (!moved && counted < 0) continue;
    const left = quest.tasks.findIndex((t, i) => taskCount(g.id, i) < taskGoal(t));
    const key = `${g.id}-${s.done}`;
    if (left < 0) tell(g.id, key, `QUEST DONE  ·  ${quest.name.toUpperCase()}\nGo back to ${g.name} for your pay`);
    else {
      // The task that moved is the one worth reading about.
      const i = moved ? quest.tasks.findIndex((_, k) => taskCount(g.id, k) !== before[k]) : counted, t = quest.tasks[i];
      tell(g.id, key, `${quest.name.toUpperCase()}  ·  ${taskCount(g.id, i)}/${taskGoal(t)}\n${taskText(t)}`);
    }
  }
  if (changed) persist();

  if (e.on === 'win' && e.mutation >= HARVEST_LEVEL) open('harvest');
  if (e.on === 'wave' && e.wave >= SILENCE_WAVE) open('silence');
  if (e.on === 'legend' && e.rank === 'final') open('myth');
  if (e.on === 'lab') open('venom');
  if (e.on === 'fish') open('depths');
  if (e.on === 'mine') open('stone');
  if (e.on === 'plant') open('life');
}
