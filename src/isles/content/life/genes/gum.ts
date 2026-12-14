import type { GeneTree } from '../../../IslesTypes';
import { behavior, cast, cut, effect, enlightened, fade, flat, gain, gene, linear, onCast, stat } from '../../fire/genes/helpers';

/**
 * Salt and Fire — Savor's gene tree (element id `gum`). Savor is a line cook: Click is Cleave,
 * E is Serve, R is Season, F is Cook, Q is Lunch Rush. Gene rules key off the KEY. The node ids
 * are kept from the older Sugar/Salt tree so saved progress carries over; the names and text are
 * the kitchen's. Three jars: **Seasoning** (the cleavers and the cone — opening the foe),
 * **Service** (the plate and the line — speed, cooldowns) and **Cure** (the crust — shield,
 * brine).
 *
 * Cleave fires every 380ms, so the Click window is 0.5s. Gene grants cannot touch the food buffs,
 * so the food-flavoured nodes speak in the ordinary stats those foods stand for.
 */
export const SAVOR_GENE_TREE: GeneTree = {
  element: 'gum',
  name: 'Salt and Fire',
  nodes: [
    // ── Tier 0 — the three roots ─────────────────────────────────────
    /** Offence root: a keen edge on every cleaver. */
    gene({
      id: 'gene-savor-rock-candy', name: 'Sharp Edge', tier: 0, col: 0,
      text: 'Click casts (Cleave) make the foe take +2% damage for 0.5s',
      maxLevel: 4, cost: linear(5, 2),
      grant: cast('click', (lv) => ({ damageMult: gain(0.02)(lv), ms: 500 })),
      mastery: {
        name: 'Brine Sting', cost: 12,
        text: 'Hits have a 10% chance to rub salt in: 10 over 3s (at most every 3s)',
        grant: behavior({ trigger: 'onHitDealt', chance: 0.1, cooldownSec: 3, action: 'sear', amount: 10, durationMs: 3000 }),
      },
    }),
    /** Identity root: a pinch of seasoning, a quicker step. */
    gene({
      id: 'gene-savor-sugar-high', name: 'Order Up', tier: 0, col: 1,
      text: 'R casts (Season) give +6% move speed for 3s',
      maxLevel: 4, cost: linear(5, 2),
      grant: cast('r', (lv) => ({ speedMult: gain(0.06)(lv), ms: 3000 })),
      mastery: {
        name: 'Fast Hands', cost: 12,
        text: '+5% move speed',
        grant: effect({ speedMult: 1.05 }),
      },
    }),
    /** Defence root: a salt crust that forms a little faster. */
    gene({
      id: 'gene-savor-salt-crust', name: 'Salt Crust', tier: 0, col: 2,
      text: 'E casts (Serve) give 3 shield HP',
      maxLevel: 4, cost: linear(5, 2),
      grant: cast('e', (lv) => ({ shield: flat(3)(lv) })),
      mastery: {
        name: 'Cast Iron', cost: 12,
        text: 'Start every fight behind a 20 HP cast-iron lid (shield)',
        grant: effect({ shieldHp: 20 }),
      },
    }),

    // ── Tier 1 ────────────────────────────────────────────────────────
    /** Seasoning: the oven slams down and the foe is dressed for eating. */
    gene({
      id: 'gene-savor-seasoning', name: 'Seasoning', tier: 1, col: 0, needs: ['gene-savor-rock-candy'],
      text: 'F casts (Cook) make the foe take +4% damage for 4s',
      maxLevel: 4, cost: linear(6, 3),
      grant: cast('f', (lv) => ({ damageMult: gain(0.04)(lv), ms: 4000 })),
      mastery: {
        name: 'Rub It In', cost: 16,
        text: 'F casts spray a puff of salt off you: 14 to everything within 110px',
        grant: onCast('f', { burst: { damage: 14, radius: 110 } }),
      },
    }),
    /** Full Plate: a served meal frees up the rest of the kit. */
    gene({
      id: 'gene-savor-candy-bag', name: 'Full Plate', tier: 1, col: 1, needs: ['gene-savor-sugar-high'],
      text: 'E casts (Serve) shave 200ms off every other cooldown',
      maxLevel: 4, cost: linear(6, 3),
      grant: cast('e', (lv) => ({ refundOthers: flat(200)(lv) })),
      mastery: {
        name: 'Seconds', cost: 16,
        text: 'E casts have a 15% chance to come straight back off cooldown',
        grant: onCast('e', { refundSelfChance: 0.15 }),
      },
    }),
    /** Cured: salted all the way through. */
    gene({
      id: 'gene-savor-cured', name: 'Cured', tier: 1, col: 2, needs: ['gene-savor-salt-crust'],
      text: '−2% damage taken (bread)',
      maxLevel: 4, cost: linear(6, 3),
      grant: stat((lv) => ({ damageTakenMult: cut(0.02)(lv) })),
      mastery: {
        name: 'Salt Flats', cost: 16,
        text: 'When hit, a 15% chance the crust re-forms — a shield charge (at most every 6s)',
        grant: behavior({ trigger: 'onHitTaken', chance: 0.15, cooldownSec: 6, action: 'shieldCharge', amount: 1 }),
      },
    }),

    // ── Tier 2 ────────────────────────────────────────────────────────
    /** Caramelised: seared right to the edge of burning. */
    gene({
      id: 'gene-savor-caramelised', name: 'Caramelised', tier: 2, col: 0, needs: ['gene-savor-seasoning'],
      text: '+3% damage dealt (meat)',
      maxLevel: 4, cost: linear(8, 3),
      grant: stat((lv) => ({ damageMult: gain(0.03)(lv) })),
      mastery: {
        name: 'Flaky Salt', cost: 20,
        text: '+5% crit chance — a salt flake finds the soft spot',
        grant: effect({ critChance: 0.05 }),
      },
    }),
    /** Glaze: seasoning and poison cling longer. */
    gene({
      id: 'gene-savor-sugar-glaze', name: 'Glaze', tier: 2, col: 1, needs: ['gene-savor-candy-bag'],
      text: '+4% status damage and +4% status duration',
      maxLevel: 4, cost: linear(8, 3),
      grant: stat((lv) => ({ statusDmgMult: gain(0.04)(lv), statusDurMult: gain(0.04)(lv) })),
      mastery: {
        name: 'Taste Test', cost: 20,
        text: 'Every 10s a taste of the sauce: +15% damage for 3s',
        grant: behavior({ trigger: 'everyNSec', periodSec: 10, action: 'tempDamage', mult: 1.15, durationMs: 3000 }),
      },
    }),
    /** Sea Salt: the crust bites back at whatever cracks it. */
    gene({
      id: 'gene-savor-sea-salt', name: 'Sea Salt', tier: 2, col: 2, needs: ['gene-savor-cured'],
      text: 'Reflect 3% of damage taken back at the attacker',
      maxLevel: 4, cost: linear(8, 3),
      grant: stat((lv) => ({ reflectFraction: flat(0.03)(lv) })),
      mastery: {
        name: 'Light on Your Feet', cost: 20,
        text: '+5% dodge chance',
        grant: effect({ dodgeChance: 0.05 }),
      },
    }),

    // ── Tier 3 ────────────────────────────────────────────────────────
    /** Rush Hour: the lunch rush comes round sooner. */
    gene({
      id: 'gene-savor-sugar-crash', name: 'Rush Hour', tier: 3, col: 0, needs: ['gene-savor-caramelised'],
      text: '−5% ultimate cooldown (Lunch Rush)',
      maxLevel: 3, cost: linear(13, 4),
      grant: stat((lv) => ({ ultimateCooldownMult: cut(0.05)(lv) })),
      mastery: {
        name: 'Trampled Flat', cost: 26,
        text: 'Q casts (Lunch Rush) make the foe take +20% damage for 6s',
        grant: onCast('q', { damageMult: 1.2, ms: 6000 }),
      },
    }),
    /** Comfort Food: crosses Seasoning and Service — the oven's warmth feeds you too. */
    gene({
      id: 'gene-savor-comfort-food', name: 'Comfort Food', tier: 3, col: 1,
      needs: ['gene-savor-sugar-glaze', 'gene-savor-caramelised'],
      text: 'F casts (Cook) heal 3 HP',
      maxLevel: 4, cost: linear(10, 4),
      grant: cast('f', (lv) => ({ heal: flat(3)(lv) })),
      mastery: {
        name: 'Second Helping', cost: 28,
        text: 'Once per fight, a lethal hit is cancelled and you come back for more at 25% HP',
        grant: effect({ reviveHpFrac: 0.25 }),
      },
    }),
    /** Brined: pickled against the worst of it. */
    gene({
      id: 'gene-savor-brined', name: 'Brined', tier: 3, col: 2, needs: ['gene-savor-sea-salt'],
      text: 'The first time you fall below 30% HP, heal 12',
      maxLevel: 3, cost: linear(13, 4),
      grant: stat((lv) => ({ behaviors: [{ trigger: 'onLowHp', thresholdFrac: 0.3, action: 'healBurst', amount: flat(12)(lv) }] })),
      mastery: {
        name: 'Salt Pillar', cost: 26,
        text: '−6% damage taken',
        grant: effect({ damageTakenMult: 0.94 }),
      },
    }),

    // ── Tier 4 — Enlightened ─────────────────────────────────────────
    /** Enlightened: a pinch more salt, every time. */
    enlightened({
      id: 'gene-savor-enl-pinch', name: 'Enlightened Pinch', col: 0, needs: ['gene-savor-sugar-crash'],
      text: '+0.4% damage dealt',
      grant: stat((lv) => ({ damageMult: gain(0.004)(lv) })),
    }),
    /** Enlightened: the next lunch rush, always a little sooner. */
    enlightened({
      id: 'gene-savor-enl-rush', name: 'Enlightened Rush', col: 1, needs: ['gene-savor-comfort-food'],
      text: '−0.3% cooldowns (compounding)',
      grant: stat((lv) => ({ cooldownMult: fade(0.003)(lv) })),
    }),
    /** Enlightened: one more layer of crust, forever. */
    enlightened({
      id: 'gene-savor-enl-crust', name: 'Enlightened Crust', col: 2, needs: ['gene-savor-brined'],
      text: '+1 max HP',
      grant: stat((lv) => ({ maxHp: flat(1)(lv) })),
    }),
  ],
};
