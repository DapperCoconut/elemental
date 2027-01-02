import { FISH } from '../isles/content/stores';
import { PLANTS } from '../isles/trades/Goods';
import { deedCount, hearDeeds } from './Deeds';
import { FOCUS_PAGES } from './FocusHomes';
import { MATS, tierOfIsle } from './Materials';
import { everHad, SK } from './Skills';

/** The museum: a page for every sort of thing there is to find. One of each fills a page, and a page pays once. */

export interface Exhibit { token: string; name: string; seen: () => boolean }
export interface PageDef { id: string; name: string; text: string; things: () => Exhibit[] }
const mats = (f: (m: (typeof MATS)[number]) => boolean): Exhibit[] => MATS.filter(f).map((m) => ({ token: `good:${m.id}`, name: m.name, seen: () => everHad(m.id) > 0 }));
const beat = (name: string, what: string, token: string): Exhibit => ({ token, name, seen: () => deedCount(what) > 0 });
const WHERE = ['', 'Brandmark and the Drowned Reach', 'Thornwild and Highspire', 'Bedrock Hold and Voltreach', 'Fangmire and Lotterhaven', 'Choirholm and Solmara'];

export const MUSEUM: readonly PageDef[] = [
  ...[1, 2, 3, 4, 5].map((t): PageDef => ({ id: `ore-${t}`, name: `Ore: ${WHERE[t]}`, text: 'Dug up, one of each.', things: () => mats((m) => m.skill === 'mining' && m.tier === t && !m.rare) })),
  { id: 'ore-rare', name: 'What the deep keeps', text: 'Hearts, teeth, stars and shadows.', things: () => mats((m) => m.skill === 'mining' && !!m.rare && m.id !== 'motherheart') },
  ...[1, 2, 3, 4, 5].map((t): PageDef => ({ id: `fish-${t}`, name: `Fish: ${WHERE[t]}`, text: 'Landed, one of each.', things: () => FISH.filter((f) => f.isle && tierOfIsle(f.isle) === t && !(f as { legend?: true }).legend).map((f) => ({ token: `fish:${f.id}`, name: f.name, seen: () => deedCount(`fish:${f.id}`) > 0 })) })),
  ...[1, 2, 3, 4, 5].map((t): PageDef => ({ id: `plant-${t}`, name: `Plants: ${WHERE[t]}`, text: 'Harvested, one of each.', things: () => PLANTS.filter((p) => ((p as { tier?: number }).tier ?? 1) === t && !(p as { cross?: unknown }).cross).map((p) => ({ token: `seed:${p.id}`, name: p.name, seen: () => deedCount(`harvest:${p.id}`) > 0 })) })),
  { id: 'sea-1', name: 'Flotsam', text: 'What the near sea gives up.', things: () => mats((m) => m.skill === 'seafaring' && m.tier <= 2) },
  { id: 'sea-2', name: 'Glass and ghosts', text: 'What the far sea gives up.', things: () => mats((m) => m.skill === 'seafaring' && m.tier > 2 && !m.rare) },
  { id: 'sea-3', name: 'The sailor\'s life', text: 'Done at least once.', things: () => [beat('A cargo', 'cargo', 'part:wood'), beat('A current', 'current', 'good:sea2'), beat('A race', 'race', 'part:mast'), beat('A treasure chart', 'chart', 'good:kingsgold'), beat('An island', 'island', 'good:driftwood'), beat('A Gulper', 'gulper', 'good:ambergris')] },
  { id: 'monsters', name: 'Things that eat', text: 'Beaten at least once.', things: () => [beat('Ore Eater', 'eater', 'good:eatertooth'), beat('Glutton', 'glutton', 'good:veinheart'), beat('Snatcher', 'snatcher', 'good:bigfin'), beat('Gorger', 'gorger', 'good:spiritscale'), beat('Greedy Grub', 'grub', 'good:grubsilk'), beat('Grub Queen', 'grubqueen', 'good:jelly'), beat('Gulper', 'gulper', 'good:ambergris'), beat('Leviathan', 'leviathan', 'good:levitooth')] },
];
export const pageSeen = (p: PageDef): number => p.things().filter((e) => e.seen()).length;
export const pageFull = (p: PageDef): boolean => p.things().every((e) => e.seen());
export const pagePaid = (p: PageDef): boolean => SK().paid.includes(`page:${p.id}`);
export const pagePays = (p: PageDef): string[] => [`focus:${FOCUS_PAGES[p.id]}`, 'marks:8', 'crate:treasure-rare'];
/** Set the first time each page is found full, so it is said once. */
hearDeeds(() => {
  const s = SK();
  return MUSEUM.filter((p) => !s.paid.includes(`full:${p.id}`) && pageFull(p)).map((p) => { s.paid.push(`full:${p.id}`); return `Museum: ${p.name} is complete. Collect it in the TAB menu.`; });
});
