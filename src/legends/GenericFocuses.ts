import { ELEMENT_DATA_MAP, findElementDef } from '../data/ElementRoster';
import { FocusDef, FOCUSES, registerFocusResolver } from '../data/Focuses';

/**
 * Three plain focuses any element can take, for the elements that have none of their own yet: one for the click,
 * one for E/R/F, one for the ultimate. Their ids carry the element (`any-click@ice`), and they are nothing but
 * numbers, so `FocusKit` needs to know nothing about them.
 */
const KINDS = ['any-click', 'any-arsenal', 'any-ultimate'] as const;
const cache = new Map<string, FocusDef | undefined>();

function make(id: string): FocusDef | undefined {
  const [kind, elementId] = id.split('@');
  const el = elementId ? ELEMENT_DATA_MAP[elementId] : undefined;
  if (!el) return undefined;
  const cd = (click: number, arsenal: number, ult: number): Record<string, number> =>
    Object.fromEntries(el.abilities.map((a) => [a.id, a.displayKey === 'Click' ? click : a.displayKey === 'Q' ? ult : arsenal]));
  const showcase = (key: string): string => (el.abilities.find((a) => a.displayKey === key) ?? el.abilities[0]).id;
  const name = findElementDef(elementId)?.name ?? el.name;
  switch (kind) {
    case 'any-click': return {
      id, elementId, name: 'Primary', emoji: '🖱️', tint: 0xffc23d, showcase: showcase('Click'),
      description: `${name} poured into its first ability, over and over.`,
      gains: ['Your click comes back almost twice as fast', 'You deal 15% more damage'], costs: ['Every other ability takes 30% longer'],
      stats: { hit: 1.15, cooldowns: cd(0.55, 1.3, 1.3) },
    };
    case 'any-arsenal': return {
      id, elementId, name: 'Arsenal', emoji: '🧰', tint: 0x35d6e8, showcase: showcase('E'),
      description: `${name} that never stops casting.`,
      gains: ['E, R and F come back 35% sooner'], costs: ['Your ultimate costs 40% more', 'You take 10% more damage'],
      stats: { taken: 1.1, cooldowns: cd(1, 0.65, 1.4) },
    };
    case 'any-ultimate': return {
      id, elementId, name: 'Finale', emoji: '🌟', tint: 0xb06bff, showcase: showcase('Q'),
      description: `${name} that lives for its last word.`,
      gains: ['Your ultimate costs half as much', 'Blasts are 15% wider'], costs: ['Direct hits deal 15% less damage'],
      stats: { hit: 0.85, splash: 1.15, cooldowns: cd(1, 1, 0.5) },
    };
    default: return undefined;
  }
}

registerFocusResolver((id) => {
  if (!id.includes('@')) return undefined;
  if (!cache.has(id)) cache.set(id, make(id));
  return cache.get(id);
});

/** What an element can focus on in a legend: its own three, or the plain ones. */
export function legendFocuses(elementId: string): string[] {
  const own = FOCUSES.filter((f) => f.elementId === elementId).map((f) => f.id);
  return own.length ? own : KINDS.map((k) => `${k}@${elementId}`);
}
