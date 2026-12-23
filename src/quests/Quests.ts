import { isCheatMode, saveKey } from '../data/Cheats';
import { CHARMS } from '../data/charms/CharmDefs';
import { ownsCharm } from '../data/charms/CharmSave';
import * as PlayerData from '../data/PlayerData';
import { isProgressLocked } from '../data/ProgressLock';
import { RECIPES } from '../data/Recipes';
import { UNSTABLE_RECIPES } from '../data/UnstableRecipes';
import { GIVERS, getGiver, HARVEST_LEVEL, SILENCE_WAVE } from './QuestData';
import { taskGoal, taskText } from './QuestText';
import type { ElementFilter, GiverId, JournalId, Quest, QuestBounty, QuestEvent, QuestReward, QuestTask } from './QuestTypes';

/**
 * The quest book-keeping: who is open, which quest each giver is on, and how far along it is. Everything that can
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
}
type Save = Record<GiverId, GiverState>;

const blank = (open = false): GiverState => ({ open, done: 0, accepted: false, count: [], seen: [] });

// Re-read only when the record on disk is not the one we last saw (another profile, another tab).
let cache: { key: string; raw: string | null; save: Save } | null = null;

function load(): Save {
  const key = saveKey(KEY);
  let raw: string | null = null;
  try { raw = localStorage.getItem(key); } catch { /* storage unavailable */ }
  if (cache && cache.key === key && cache.raw === raw) return cache.save;
  let p: Partial<Record<GiverId, Partial<GiverState>>> = {};
  try { p = raw ? JSON.parse(raw) : {}; } catch { /* corrupted: start fresh */ }
  const save = {} as Save;
  for (const g of GIVERS) save[g.id] = { ...blank(g.id === 'hunt'), ...(p[g.id] ?? {}) };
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

/** One line for each quest: a later step replaces the one still waiting to be shown. */
function tell(id: GiverId, key: string, text: string): void {
  const accent = getGiver(id).accent, tag = `${key}\n`;
  const old = news.findIndex((n) => (n as QuestNews & { tag?: string }).tag === tag);
  if (old >= 0) news.splice(old, 1);
  news.push({ text, accent, tag } as QuestNews);
}

// ── Reading ────────────────────────────────────────────────────────────

export type GiverPhase = 'locked' | 'offer' | 'active' | 'ready' | 'king' | 'finished';

export function currentQuest(id: GiverId): Quest | null {
  return getGiver(id).quests[load()[id].done] ?? null;
}

export function giverPhase(id: GiverId): GiverPhase {
  const s = load()[id], g = getGiver(id);
  if (!s.open) return 'locked';
  const quest = g.quests[s.done];
  if (!quest) return 'finished';
  if (g.kingFrom !== undefined && s.done >= g.kingFrom && !PlayerData.isKingDefeated()) return 'king';
  if (!s.accepted) return 'offer';
  return quest.tasks.every((t, i) => taskCount(id, i) >= taskGoal(t)) ? 'ready' : 'active';
}

export const questsDone = (id: GiverId): number => load()[id].done;

const fusedCount = (abstract: boolean): number =>
  RECIPES.filter((r) => PlayerData.isElementUnlocked(r.result) && (!abstract || !BASE.includes(r.ingredients[0]))).length;

/** How far task `i` of the giver's current quest has got, never past its goal. */
export function taskCount(id: GiverId, i: number): number {
  const t = currentQuest(id)?.tasks[i], s = load()[id];
  if (!t) return 0;
  const n = t.on === 'fused' ? fusedCount(!!t.abstract)
    : t.on === 'stabilised' ? UNSTABLE_RECIPES.filter((r) => PlayerData.isElementUnlocked(r.result)).length
    : s.count[i] ?? 0;
  return Math.min(taskGoal(t), n);
}

/** Bounties the player has taken on and not yet brought in. */
export function openBounties(): { giver: GiverId; quest: Quest; bounty: QuestBounty }[] {
  return GIVERS.flatMap((g) => {
    if (giverPhase(g.id) !== 'active') return [];
    const quest = currentQuest(g.id)!;
    return quest.tasks.flatMap((t, i) => (t.on === 'bounty' && taskCount(g.id, i) < 1 ? [{ giver: g.id, quest, bounty: t.bounty }] : []));
  });
}

/** Anything waiting to be collected, for the badge on the menu. */
export const readyCount = (): number => GIVERS.filter((g) => giverPhase(g.id) === 'ready').length;

export function hasJournal(j: JournalId): boolean {
  if (isCheatMode()) return true;
  return GIVERS.some((g) => g.quests.some((qq, i) => qq.reward.journal === j && i < load()[g.id].done));
}

/** Is a task of this kind being worked on? The Lab only brews samples while someone wants them. */
export const wants = (on: QuestTask['on']): boolean =>
  GIVERS.some((g) => giverPhase(g.id) === 'active' && currentQuest(g.id)!.tasks.some((t, i) => t.on === on && taskCount(g.id, i) < taskGoal(t)));

// ── Doing ──────────────────────────────────────────────────────────────

export function acceptQuest(id: GiverId): void {
  if (giverPhase(id) !== 'offer') return;
  const s = load()[id], n = currentQuest(id)!.tasks.length;
  s.accepted = true;
  s.count = Array(n).fill(0);
  s.seen = Array.from({ length: n }, () => []);
  persist();
}

/** Hand a finished quest in and be paid. Returns the quest, or null if there was nothing to hand in. */
export function turnIn(id: GiverId): Quest | null {
  if (giverPhase(id) !== 'ready') return null;
  const s = load()[id], quest = currentQuest(id)!;
  s.done++;
  s.accepted = false;
  s.count = []; s.seen = [];
  persist();
  pay(quest.reward);
  return quest;
}

function pay(r: QuestReward): void {
  if (r.shards) PlayerData.addShards(r.shards);
  if (r.nuclei) PlayerData.addNuclei(r.nuclei);
  if (r.corrupt) PlayerData.addCorruptShards(r.corrupt);
  if (r.divine) PlayerData.addDivineNuclei(r.divine);
  if (r.fuel) PlayerData.addNightmareFuel(r.fuel);
  if (r.element) PlayerData.unlockElement(r.element);
}

function open(id: GiverId): void {
  const s = load()[id];
  if (s.open) return;
  s.open = true;
  persist();
  tell(id, `open-${id}`, `${getGiver(id).name.toUpperCase()} HAS QUESTS FOR YOU\nThey are at the Quest Board`);
}

/** Bring out anyone whose terms were met before there was a board to stand at. */
export function refreshGivers(): void {
  if (isProgressLocked()) return;
  if (isCheatMode()) { for (const g of GIVERS) if (!load()[g.id].open) { load()[g.id].open = true; persist(); } return; }
  if (fusedCount(false) > 0) open('venom');
  // A star sign's charm is given only by the last boss of a Legend.
  if (CHARMS.some((c) => c.source.kind === 'star' && ownsCharm(c.id))) open('myth');
}

const BASE = ['fire', 'water', 'life', 'air', 'earth'];
const LAB = new Set(RECIPES.map((r) => r.result));
const UNSTABLE = new Set(UNSTABLE_RECIPES.map((r) => r.result));
const isOf = (id: string, f?: ElementFilter): boolean =>
  !f || (Array.isArray(f) ? f.includes(id) : f === 'base' ? BASE.includes(id) : f === 'lab' ? LAB.has(id) : UNSTABLE.has(id));

/** What `e` is worth to `t`; `key` marks a thing that only counts once. */
function worth(t: QuestTask, e: QuestEvent): { n: number; key?: string } | null {
  const one = { n: 1 };
  if (t.on === 'bounty') return e.on === 'win' && e.bounty === t.bounty.id ? one : null;
  if (t.on === 'points') return e.on === 'win' && e.mutation > 0 && e.mutation >= (t.minMutation ?? 0) ? { n: e.mutation } : null;
  if (t.on === 'reach') return e.on === 'wave' && e.wave >= t.wave && (!t.difficulty || harder(e.difficulty, t.difficulty)) ? one : null;
  if (t.on !== e.on) return null;
  if (t.on === 'win' && e.on === 'win') {
    if (!isOf(e.as, t.as) || !isOf(e.vs, t.vs) || e.difficulty < (t.minDifficulty ?? 0) || e.mutation < (t.minMutation ?? 0)) return null;
    if ((t.capstone && !e.capstone) || e.hp < (t.minHp ?? 0) || e.seconds > (t.within ?? Infinity)) return null;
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
  if (t.on === 'adventure' && e.on === 'adventure') return !t.big || e.big ? one : null;
  return one;
}

const INVASION_ORDER = ['normal', 'brutal', 'masochistic'];
const harder = (got: string, asked: string): boolean => INVASION_ORDER.indexOf(got) >= INVASION_ORDER.indexOf(asked);

/** Something happened. Moves every accepted quest it counts for, and opens anyone it should. */
export function note(e: QuestEvent): void {
  if (isProgressLocked()) return;
  const save = load();
  let changed = false;
  for (const g of GIVERS) {
    const s = save[g.id], quest = g.quests[s.done];
    if (!s.open || !s.accepted || !quest) continue;
    // Cheap test first: this runs on every husk that dies.
    const counted = quest.tasks.findIndex((t) => e.on === 'lab' && (t.on === 'fused' || t.on === 'stabilised'));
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
}
