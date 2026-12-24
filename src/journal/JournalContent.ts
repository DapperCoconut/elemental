import type { CodexEffect } from '../data/AbilityCodex';
import fire from './chapters/fire';

/** What is written in the Hunter's Journal, element by element. The long text behind a red pin comes from the Ability Codex. */
export interface Entry {
  /** `element:name`. Also names its photograph and its script in `MoveScripts`. */
  id: string;
  kind: 'ability' | 'upgrade' | 'mastery' | 'combo';
  /** The ability's id, the upgrade's slot, or the enhancement's id. Combos have none. */
  ref: string;
  name: string;
  /** The keys, as you would say them. */
  key: string;
  note: string;
  /** Combos: what a grey pin says before it has been landed, and what a red one says after. */
  hint?: string;
  detail?: { basics: string; effects: CodexEffect[] };
}
export interface Page { heading?: string; intro?: string; entries: Entry[] }
/** Pages in reading order; two make a spread. A page with a heading holds two entries, one without holds three. */
export interface Chapter { title: string; pages: Page[] }

export const CHAPTERS: Record<string, Chapter> = { fire };

export const entryById = (id: string): Entry | undefined => CHAPTERS[id.split(':')[0]]?.pages.flatMap((p) => p.entries).find((e) => e.id === id);
