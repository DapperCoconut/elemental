import type { GeneTree } from '../../../IslesTypes';
import { behavior, cast, cut, effect, enlightened, fade, flat, gain, gene, linear, onCast, stat } from '../../fire/genes/helpers';

/**
 * Dynamo Blood — Electricity's gene tree.
 *
 * Electricity is a Roman spearman on a five-segment battery: Zeus Spear, Lightning Ball, Discharge,
 * Flash Step and the Lightning Dragon. Three lines: **Current** (the spear and the spray: the bolt
 * that lands), **Conductor** (the ball and the ultimate charge: current that never stops moving) and
 * **Battery** (the body that comes down out of the sky with the lightning).
 *
 * Engine notes the tree is built round:
 * - His keys have a 0.2s cooldown; battery is the real price. A rule that heals or hits per cast sits
 *   on a key that costs something every time: Lightning Ball (2 battery) or Flash Step (5s round trip).
 *   Discharge can be started and stopped for next to nothing, so it only ever carries a timed buff.
 * - Cooldown cuts and refunds are still worth having: the Dragon's charge is scaled by them.
 */
export const ELECTRICITY_GENE_TREE: GeneTree = {
  element: 'electricity',
  name: 'Dynamo Blood',
  nodes: [
    // ── Tier 0 — the three roots ─────────────────────────────────────
    /** Offence root: each spear leaves the foe's skin prickling for the next one. */
    gene({
      id: 'gene-elec-hot-lead', name: 'Hot Lead', tier: 0, col: 0,
      text: 'Zeus Spear casts make the foe take +2% damage for 0.5s',
      maxLevel: 4, cost: linear(8, 2),
      grant: cast('click', (lv) => ({ damageMult: gain(0.02)(lv), ms: 500 })),
      mastery: {
        name: 'Spark Gap', cost: 18,
        text: '+5% crit chance — the arc jumps the gap where the foe is thinnest',
        grant: effect({ critChance: 0.05 }),
      },
    }),
    /** Identity root: letting the ball go kicks you off the other way, running. */
    gene({
      id: 'gene-elec-short-hop', name: 'Short Hop', tier: 0, col: 1,
      text: 'Lightning Ball casts give +5% move speed for 1.5s',
      maxLevel: 4, cost: linear(8, 2),
      grant: cast('e', (lv) => ({ speedMult: gain(0.05)(lv), ms: 1500 })),
      mastery: {
        name: 'Double Throw', cost: 18,
        text: 'Lightning Ball casts kick off you as they leave: 8 to everything within 90px',
        grant: onCast('e', { burst: { damage: 8, radius: 90 } }),
      },
    }),
    /** Defence root: a lineman's skin, taped and lagged. */
    gene({
      id: 'gene-elec-insulation', name: 'Insulation', tier: 0, col: 2,
      text: '−2% damage taken',
      maxLevel: 4, cost: linear(8, 2),
      grant: stat((lv) => ({ damageTakenMult: cut(0.02)(lv) })),
      mastery: {
        name: 'Rubber Soles', cost: 18,
        text: 'Start every fight with a shield charge — the first hit runs straight to earth',
        grant: effect({ shieldCharges: 1 }),
      },
    }),

    // ── Tier 1 ────────────────────────────────────────────────────────
    /** Capacitor Bank: the spray leaves the air ionised round the foe. */
    gene({
      id: 'gene-elec-capacitor-bank', name: 'Capacitor Bank', tier: 1, col: 0, needs: ['gene-elec-hot-lead'],
      text: 'Discharge casts make the foe take +4% damage for 4s',
      maxLevel: 4, cost: linear(9, 3),
      grant: cast('r', (lv) => ({ damageMult: gain(0.04)(lv), ms: 4000 })),
      mastery: {
        name: 'Ground Strike', cost: 22,
        text: 'Flash Step earths a strike where you left: 16 to everything within 110px',
        grant: onCast('f', { burst: { damage: 16, radius: 110 } }),
      },
    }),
    /** Induction: every ball drags the rest of the kit's current round a little faster. */
    gene({
      id: 'gene-elec-induction', name: 'Induction', tier: 1, col: 1, needs: ['gene-elec-short-hop'],
      text: 'Lightning Ball casts shave 200ms off every other cooldown',
      maxLevel: 4, cost: linear(9, 3),
      grant: cast('e', (lv) => ({ refundOthers: flat(200)(lv) })),
      mastery: {
        name: 'Afterimage', cost: 22,
        text: '+6% move speed, all fight — part of you is always still arriving',
        grant: effect({ speedMult: 1.06 }),
      },
    }),
    /** Pain Tolerance: some of the sky comes down still stuck to the skin. */
    gene({
      id: 'gene-elec-pain-tolerance', name: 'Pain Tolerance', tier: 1, col: 2, needs: ['gene-elec-insulation'],
      text: 'Flash Step casts give you 3 shield HP',
      maxLevel: 4, cost: linear(9, 3),
      grant: cast('f', (lv) => ({ shield: flat(3)(lv) })),
      mastery: {
        name: 'Grounding Strap', cost: 22,
        text: 'When hit, a 20% chance the jolt charges you: −0.6s on every cooldown (at most every 4s)',
        grant: behavior({ trigger: 'onHitTaken', chance: 0.2, cooldownSec: 4, action: 'cooldownRefund', amount: 600 }),
      },
    }),

    // ── Tier 2 ────────────────────────────────────────────────────────
    /** High Voltage: the whole kit stepped up a transformer. */
    gene({
      id: 'gene-elec-high-voltage', name: 'High Voltage', tier: 2, col: 0, needs: ['gene-elec-capacitor-bank'],
      text: '+3% damage dealt',
      maxLevel: 4, cost: linear(11, 3),
      grant: stat((lv) => ({ damageMult: gain(0.03)(lv) })),
      mastery: {
        name: 'Arc Burn', cost: 26,
        text: 'Hits have a 12% chance to leave an arc burn: 12 over 3s (at most every 3s)',
        grant: behavior({ trigger: 'onHitDealt', chance: 0.12, cooldownSec: 3, action: 'sear', amount: 12, durationMs: 3000 }),
      },
    }),
    /** Conductive: copper all the way through — less resistance on every key. */
    gene({
      id: 'gene-elec-conductive', name: 'Conductive', tier: 2, col: 1, needs: ['gene-elec-induction'],
      text: '−2% cooldowns',
      maxLevel: 4, cost: linear(11, 3),
      grant: stat((lv) => ({ cooldownMult: cut(0.02)(lv) })),
      mastery: {
        name: 'Live Rail', cost: 26,
        text: 'Every 8s the floor under you goes live: +20% move speed for 2s',
        grant: behavior({ trigger: 'everyNSec', periodSec: 8, action: 'tempHaste', mult: 1.2, durationMs: 2000 }),
      },
    }),
    /** Surge Protector: what hits you finds a path back down the wire to whoever sent it. */
    gene({
      id: 'gene-elec-surge-protector', name: 'Surge Protector', tier: 2, col: 2, needs: ['gene-elec-pain-tolerance'],
      text: 'Reflect 3% of damage taken back at the attacker',
      maxLevel: 4, cost: linear(11, 3),
      grant: stat((lv) => ({ reflectFraction: flat(0.03)(lv) })),
      mastery: {
        name: 'Breaker Trips', cost: 26,
        text: 'The first time you drop below 35% HP, the breaker trips: two shield charges',
        grant: behavior({ trigger: 'onLowHp', thresholdFrac: 0.35, action: 'shieldCharge', amount: 2 }),
      },
    }),

    // ── Tier 3 ────────────────────────────────────────────────────────
    /** Overcharge: the dragon arrives and the whole field goes live. */
    gene({
      id: 'gene-elec-overcharge', name: 'Overcharge', tier: 3, col: 0, needs: ['gene-elec-high-voltage'],
      text: 'Lightning Dragon casts make the foe take +8% damage for 5s',
      maxLevel: 3, cost: linear(16, 4),
      grant: cast('q', (lv) => ({ damageMult: gain(0.08)(lv), ms: 5000 })),
      mastery: {
        name: 'Arc Lamp', cost: 32,
        text: 'Lightning Dragon casts flash off you like a struck lamp: 24 to everything within 140px',
        grant: onCast('q', { burst: { damage: 24, radius: 140 } }),
      },
    }),
    /** Feedback Loop: crosses Current and Conductor — the ball runs back up your arm as warmth. */
    gene({
      id: 'gene-elec-feedback-loop', name: 'Feedback Loop', tier: 3, col: 1,
      needs: ['gene-elec-conductive', 'gene-elec-high-voltage'],
      text: 'Lightning Ball casts heal 2 HP',
      maxLevel: 4, cost: linear(13, 4),
      grant: cast('e', (lv) => ({ heal: flat(2)(lv) })),
      mastery: {
        name: 'Cold Restart', cost: 34,
        text: 'Once per fight, a lethal hit is cancelled and you kick back on at 25% HP',
        grant: effect({ reviveHpFrac: 0.25 }),
      },
    }),
    /** Faraday Cage: with the dragon out, the current runs round your skin instead of through it. */
    gene({
      id: 'gene-elec-faraday-cage', name: 'Faraday Cage', tier: 3, col: 2, needs: ['gene-elec-surge-protector'],
      text: 'Lightning Dragon casts give you 10 shield HP',
      maxLevel: 3, cost: linear(16, 4),
      grant: cast('q', (lv) => ({ shield: flat(10)(lv) })),
      mastery: {
        name: 'Earthed Frame', cost: 32,
        text: '−6% damage taken',
        grant: effect({ damageTakenMult: 0.94 }),
      },
    }),

    // ── Tier 4 — Enlightened ─────────────────────────────────────────
    /** Enlightened: another turn on the coil, storm after storm. */
    enlightened({
      id: 'gene-elec-enl-coil', name: 'Enlightened Coil', col: 0, needs: ['gene-elec-overcharge'],
      text: '+0.4% damage dealt',
      grant: stat((lv) => ({ damageMult: gain(0.004)(lv) })),
    }),
    /** Enlightened: a hair less resistance in the line, forever. */
    enlightened({
      id: 'gene-elec-enl-superconductor', name: 'Enlightened Superconductor', col: 1, needs: ['gene-elec-feedback-loop'],
      text: '−0.3% cooldowns (compounding)',
      grant: stat((lv) => ({ cooldownMult: fade(0.003)(lv) })),
    }),
    /** Enlightened: one more cell in the battery. */
    enlightened({
      id: 'gene-elec-enl-cell', name: 'Enlightened Cell', col: 2, needs: ['gene-elec-faraday-cage'],
      text: '+1 max HP',
      grant: stat((lv) => ({ maxHp: flat(1)(lv) })),
    }),
  ],
};
