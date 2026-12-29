import type { Element } from '../../elements/Element';
import { ELEMENT_MAP } from '../../elements/ElementRegistry';
import type { SecretRun } from '../secret/SecretBoss';
import { LOANS, loanOf, type Loan, type Slot } from './VirusLoans';

/**
 * Taking your element away, for good and for every element alike: the arena is started again as `LOANED`, an element with no
 * kit, no crest, no mastery and no upgrades, whose five abilities are five loans. Nothing of the old one can be left
 * running, because the old one is not there. The tray, the cooldowns and the charge of the Q are the arena's own.
 *
 * `LOANED` is only in the registry while such a fight is on: `forget` takes it out.
 */
export const LOANED = 'virus-loan';
export interface Carry { loans: Loan[]; /** Share of health left. */ hp: number; color: number; was: string; dealt?: boolean }
let carry: Carry | null = null;

const SLOTS: readonly Slot[] = ['click', 'e', 'r', 'f', 'q'];
export const KEY_OF: Record<Slot, string> = { click: 'Click', e: 'E', r: 'R', f: 'F', q: 'Q' };
/** One for every key, and no two from the same element. */
export function roll(random = Math.random): Loan[] { const out: Loan[] = []; for (const s of SLOTS) { const of = LOANS.filter((l) => l.slot === s), free = of.filter((l) => !out.some((o) => o.from === l.from)); out.push(free[Math.floor(random() * free.length)] ?? of[0]); } return out; }
export const abilityId = (l: Loan): string => `virus-${l.id}`;

let fire: ((l: Loan) => void) | null = null;
/** Who does the casting: the boss that is running. */
export function onCast(fn: ((l: Loan) => void) | null): void { fire = fn; }

export function lend(c: Carry): void {
  carry = c;
  const el: Element = { id: LOANED, name: 'Corrupted', color: 0x62ff9a, emoji: '', abilities: c.loans.map((l) => ({ id: abilityId(l), name: l.name, description: l.text, displayKey: KEY_OF[l.slot], cooldown: l.cd, cast: () => fire?.(l) })) };
  ELEMENT_MAP[LOANED] = el;
}
/** What was carried over, for the arena that has just been started with it. */
export const takeCarry = (elementId: string): Carry | null => (elementId === LOANED ? carry : null);
export const dataFor = (run: SecretRun): object => ({ elementId: LOANED, enemyElementId: 'fire', difficulty: 1, secret: run });
export function forget(): void { carry = null; fire = null; delete ELEMENT_MAP[LOANED]; }
export { loanOf };
