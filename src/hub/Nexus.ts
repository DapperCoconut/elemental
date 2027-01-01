import { saveKey } from '../data/Cheats';
import { build, type Champion, cleanChampion, MAX_PRICE } from '../highlab/Champion';
import { LabSave } from '../highlab/LabSave';
import { MADE } from '../highlab/Makers';
import { cleanText } from './ChatFilter';
import { Hub, HubListener } from './HubNet';
import { hubName } from './HubSave';
import type { HubDirect } from './HubTypes';

/**
 * The Nexus: champions people have posted. There is no server, so the players are what carries them: every game keeps the
 * posts it has seen, and swaps what it has with everybody it meets in the Hub. A post therefore outlives its maker being
 * there, and cannot be called back once somebody else has it.
 *
 * A post is known by what is in it, so the same champion is the same post on every machine and nobody can change one and
 * keep its name. Everything heard goes through `cleanChampion` before it is kept, and only what this machine asked for is taken.
 */
export interface Post { id: string; c: Champion; at: number }
interface Saved { posts: Post[]; mine: string[]; gone: string[] }

const KEY = 'elemental_nexus_v1', KEEP = 120, KEEP_MINE = 24, FORGOTTEN = 300, SWAP = 6, TICK_MS = 1500, WAIT_MS = 9000;
/** 2026-12-01: before the Nexus. */
const FIRST = Date.UTC(2026, 11, 1);

function idOf(c: Champion): string {
  const s = JSON.stringify(c);
  let a = 0x811c9dc5, b = 0x9e3779b9;
  for (let i = 0; i < s.length; i++) { const n = s.charCodeAt(i); a = Math.imul(a ^ n, 0x01000193); b = Math.imul(b ^ (n + i), 0x5bd1e995); b ^= b >>> 15; }
  return (a >>> 0).toString(36).padStart(7, '0') + (b >>> 0).toString(36).padStart(7, '0');
}
const isId = (v: unknown): v is string => typeof v === 'string' && /^[0-9a-z]{14}$/.test(v);
const ids = (v: unknown, max: number): string[] => (Array.isArray(v) ? v.slice(0, max).filter(isId) : []);

function cleanPost(v: unknown): Post | null {
  const p = (v ?? {}) as Partial<Post>, c = cleanChampion(p.c, cleanText);
  if (!c || !c.n || !c.by) return null;
  const now = Date.now(), at = typeof p.at === 'number' && Number.isFinite(p.at) ? Math.floor(Math.min(now, Math.max(FIRST, p.at))) : FIRST;
  return { id: idOf(c), c, at };
}

const regulars: readonly Post[] = MADE.map((c, i) => ({ id: idOf(c), c, at: FIRST + i * 3_600_000 }));
let cache: Saved | null = null, cacheKey = '';
function read(): Saved {
  const key = saveKey(KEY);
  if (cache && cacheKey === key) return cache;
  let o: Partial<Record<keyof Saved, unknown>> = {};
  try { o = JSON.parse(localStorage.getItem(key) ?? '{}') ?? {}; } catch { /* a broken save is an empty one */ }
  const posts = new Map<string, Post>();
  for (const raw of Array.isArray(o.posts) ? o.posts.slice(0, KEEP + KEEP_MINE) : []) { const p = cleanPost(raw); if (p) posts.set(p.id, p); }
  cache = { posts: [...posts.values()], mine: ids(o.mine, KEEP_MINE).filter((id) => posts.has(id)), gone: ids(o.gone, FORGOTTEN) };
  cacheKey = key;
  return cache;
}
function write(): void { try { localStorage.setItem(saveKey(KEY), JSON.stringify(read())); } catch { /* full: what is in memory still holds */ } }

/** Newest first. The oldest of other people's go when there are too many. */
function keep(p: Post): boolean {
  const s = read();
  if (s.gone.includes(p.id) || s.posts.some((q) => q.id === p.id) || regulars.some((q) => q.id === p.id)) return false;
  s.posts.push(p);
  s.posts.sort((a, b) => b.at - a.at);
  const others = s.posts.filter((q) => !s.mine.includes(q.id));
  if (others.length > KEEP) { const out = new Set(others.slice(KEEP).map((q) => q.id)); s.posts = s.posts.filter((q) => !out.has(q.id)); return !out.has(p.id); }
  return true;
}

class NexusLink {
  onChange: (() => void) | null = null;
  private told = new Set<string>();
  /** What I have asked each person for, and when. Anything else they send is dropped. */
  private asked = new Map<string, { ids: Set<string>; at: number }>();
  private wants = new Map<string, string[]>();
  private timer: ReturnType<typeof setInterval> | null = null;

  all(): Post[] { return [...read().posts, ...regulars.filter((p) => !read().gone.includes(p.id))].sort((a, b) => b.at - a.at); }
  mine(): Post[] { return read().posts.filter((p) => this.isMine(p.id)); }
  isMine(id: string): boolean { return read().mine.includes(id); }

  /** Null when it is up. */
  post(c: Champion): string | null {
    const s = read(), copy = cleanChampion(c, cleanText);
    if (!hubName()) return 'Pick a name first: it goes on the post.';
    if (!copy) return 'That one cannot be posted.';
    if (!copy.by) copy.by = hubName();
    if (!copy.n || copy.n.includes('*')) return 'Give it another name in the High Lab first.';
    if (build(copy).price > MAX_PRICE) return `It costs more than ${MAX_PRICE} power, so nobody could use it.`;
    if (s.mine.length >= KEEP_MINE) return `You have ${KEEP_MINE} posts up. Take one down first.`;
    const p = cleanPost({ c: copy, at: Date.now() });
    if (!p) return 'That one cannot be posted.';
    if (this.all().some((q) => q.id === p.id)) return 'It is on the Nexus already.';
    s.gone = s.gone.filter((id) => id !== p.id);
    s.mine.push(p.id);
    keep(p);
    write();
    LabSave.note('post');
    // Everybody here hears of it now; the rest when somebody meets them.
    for (const uid of this.told) Hub.sendTo(uid, { k: 'nx-has', ids: [p.id] });
    return null;
  }

  /** Off this machine, and not let back on. People who have it keep it. */
  drop(id: string): void {
    const s = read();
    s.posts = s.posts.filter((p) => p.id !== id); s.mine = s.mine.filter((m) => m !== id);
    s.gone = [...s.gone.filter((g) => g !== id), id].slice(-FORGOTTEN);
    write();
  }

  open(): void {
    this.close();
    Hub.listeners.add(this.listener);
    this.timer = setInterval(() => this.tick(), TICK_MS);
  }
  close(): void {
    Hub.listeners.delete(this.listener);
    if (this.timer) clearInterval(this.timer);
    this.timer = null; this.told.clear(); this.asked.clear(); this.wants.clear(); this.onChange = null;
  }

  private listener: HubListener = {
    onGone: (uid) => { this.told.delete(uid); this.asked.delete(uid); this.wants.delete(uid); },
    onDirect: (from, m) => this.hear(from, m),
  };

  /** One newcomer at a time is told what I carry, and one lot at a time is asked for. */
  private tick(): void {
    const next = [...Hub.others.keys()].find((uid) => !this.told.has(uid));
    if (next) { this.told.add(next); const mine = read().posts.map((p) => p.id); if (mine.length) Hub.sendTo(next, { k: 'nx-has', ids: mine }); }
    for (const uid of this.wants.keys()) this.ask(uid);
  }

  private ask(uid: string): void {
    const out = this.asked.get(uid);
    if (out && Date.now() - out.at < WAIT_MS) return;
    this.asked.delete(uid);
    const busy = new Set([...this.asked.values()].flatMap((a) => [...a.ids])), s = read(), have = new Set([...s.posts.map((p) => p.id), ...s.gone, ...regulars.map((p) => p.id)]);
    const left = (this.wants.get(uid) ?? []).filter((id) => !have.has(id)), now = left.filter((id) => !busy.has(id)).slice(0, SWAP);
    if (!left.length) { this.wants.delete(uid); return; }
    if (!now.length) return;
    // Asked for once: somebody who never answers is not asked again.
    this.wants.set(uid, left.filter((id) => !now.includes(id)));
    this.asked.set(uid, { ids: new Set(now), at: Date.now() });
    Hub.sendTo(uid, { k: 'nx-want', ids: now });
  }

  private hear(from: string, m: HubDirect): void {
    if (m.k === 'nx-has') {
      if (Hub.muted.has(from)) return;
      this.wants.set(from, [...new Set([...(this.wants.get(from) ?? []), ...ids(m.ids, KEEP + KEEP_MINE)])].slice(0, KEEP + KEEP_MINE));
      this.ask(from);
    } else if (m.k === 'nx-want') {
      const want = ids(m.ids, SWAP), p = read().posts.filter((q) => want.includes(q.id)).map(({ c, at }) => ({ c, at }));
      if (p.length) Hub.sendTo(from, { k: 'nx-post', p });
    } else if (m.k === 'nx-post' && Array.isArray(m.p)) {
      const asked = this.asked.get(from);
      if (!asked) return;
      this.asked.delete(from);
      let n = 0;
      for (const raw of m.p.slice(0, SWAP)) { const p = cleanPost(raw); if (p && asked.ids.has(p.id) && build(p.c).price <= MAX_PRICE && keep(p)) n++; }
      if (n) { write(); this.onChange?.(); }
      this.ask(from);
    }
  }
}
export const Nexus = new NexusLink();
