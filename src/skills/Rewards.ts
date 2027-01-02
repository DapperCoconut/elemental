import { FOCUS_BEATS, FOCUS_LEVELS, FOCUS_LISTS, FOCUS_MARKS, FOCUS_PAGES, FOCUS_QUESTS } from './FocusHomes';
import { ISLE_NAMES } from '../potions/PotionDefs';
import { deedCount, hearDeeds } from './Deeds';
import { MUSEUM } from './Museum';
import { listOf, pay } from './Pay';
import { onGain, realLevel, SK, SKILL_IDS, skillDef, type SkillId, keep } from './Skills';

/** What is paid once and by itself: for beating something the first time, and for levels 50 and 99. Loaded once, by `game.ts`. */

const once = (id: string, tokens: string[]): string | null => { const s = SK(); if (s.paid.includes(id)) return null; s.paid.push(id); keep(); return listOf(pay(tokens)); };
hearDeeds((what) => FOCUS_BEATS.filter((b) => b.what === what && deedCount(what) > 0).flatMap((b) => { const got = once(`beat:${b.focus}`, [`focus:${b.focus}`]); return got ? [`${b.text}: ${got}`] : []; }));

/** Levels 50 and 99 pay a focus. Checked at load too, for a save that got there before this did. */
export function payLevels(skill: SkillId): string[] {
  const l = realLevel(skill), [half, full] = FOCUS_LEVELS[skill], out: string[] = [];
  if (l >= 50) { const g = once(`level:${skill}:50`, [`focus:${half}`]); if (g) out.push(`${skillDef(skill).name} 50: ${g}`); }
  if (l >= 99) { const g = once(`level:${skill}:99`, [`focus:${full}`, 'marks:50']); if (g) out.push(`${skillDef(skill).name} 99: ${g}, and its cape`); }
  return out;
}
export const paidNews: string[] = [];
onGain((g) => { if (g.to > g.from && (g.to >= 50)) paidNews.push(...payLevels(g.skill)); });
export function settleLevels(): void { for (const s of SKILL_IDS) paidNews.push(...payLevels(s)); }

/** Where a focus that no lab mixes is won. */
export function homeOfFocus(id: string): string | null {
  const m = FOCUS_MARKS.find(([f]) => f === id), b = FOCUS_BEATS.find((x) => x.focus === id), of = (r: Record<string, string>): string | undefined => Object.keys(r).find((k) => r[k] === id);
  if (m) return `${m[1]} Marks at any job board`;
  if (b) return b.text;
  const p = of(FOCUS_PAGES), l = of(FOCUS_LISTS), q = of(FOCUS_QUESTS), s = SKILL_IDS.find((k) => FOCUS_LEVELS[k].includes(id));
  if (p) return `Museum page: ${MUSEUM.find((x) => x.id === p)?.name}`;
  if (l) { const [isle, tier] = l.split(':'); return `The ${tier} checklist of ${ISLE_NAMES[isle]}`; }
  if (q) return `The long quest of ${ISLE_NAMES[q]}`;
  return s ? `${skillDef(s).name} ${FOCUS_LEVELS[s][0] === id ? 50 : 99}` : null;
}
