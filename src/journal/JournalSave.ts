import { saveKey } from '../data/Cheats';
import { ELEMENTS } from '../data/ElementRoster';
import { isMasteryComplete } from '../data/Mastery';
import * as PlayerData from '../data/PlayerData';
import { isProgressLocked } from '../data/ProgressLock';
import { hasJournal, tellNews } from '../quests/Quests';
import { CHAPTERS, entryById, type Entry } from './JournalContent';

/**
 * What has been written in the Hunter's Journal. Abilities, upgrades and masteries are read off the main save, so owning
 * the thing is what writes its entry; only the combos that have been landed are kept here.
 */

const KEY = 'elemental_journal';

function landed(): string[] {
  try { const p = JSON.parse(localStorage.getItem(saveKey(KEY)) ?? '{}') as { combos?: string[] }; return p.combos ?? []; } catch { return []; }
}

/** The player has just landed this combo. Cheap to call again: a kit may report it every time. */
const told = new Set<string>();
export function landCombo(id: string): void {
  const slot = `${saveKey(KEY)}|${id}`;
  if (told.has(slot) || isProgressLocked()) return;
  told.add(slot);
  const have = landed(), entry = entryById(id);
  if (!entry || have.includes(id)) return;
  try { localStorage.setItem(saveKey(KEY), JSON.stringify({ combos: [...have, id] })); } catch { /* storage unavailable */ }
  const chapter = CHAPTERS[id.split(':')[0]];
  if (hasJournal('hunter')) tellNews(`NEW IN YOUR JOURNAL  ·  ${chapter.title.toUpperCase()}\nA combo: ${entry.name}`, 0xe0702a);
}

export function isWritten(e: Entry): boolean {
  const element = e.id.split(':')[0];
  switch (e.kind) {
    case 'ability': return ELEMENTS.some((x) => x.id === element) || PlayerData.isElementUnlocked(element); // The first five are never on the list.
    case 'upgrade': return PlayerData.isUpgradeOwned(element, e.ref);
    case 'mastery': return isMasteryComplete(element);
    case 'combo': return landed().includes(e.id);
  }
}
