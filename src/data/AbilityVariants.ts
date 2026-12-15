import { ATOM_TEXT, type AtomTier } from './AtomForms';

export interface AbilityVariant {
  emoji?: string;
  name: string;
  description: string;
  /** Upgrade slot (e.g. 'e', 'q') required for this variant to be reachable; omit if always available. */
  requiresUpgrade?: string;
  /** Perk id required for this variant to be reachable (checked against the element's own perk pool); omit if always available. */
  requiresPerk?: string;
}

export interface AbilityVariantSet {
  label: string;
  variants: AbilityVariant[];
}

// Keyed by elementId -> ability displayKey (lowercased) -> the full set of outcomes that
// ability can produce. Ability descriptions only have room to say "random" or "one of" —
// this is the place to spell out every possibility so the info panel can list them all.
/** Atom: every slot but E is a different ability in each size. */
function atomSlot(id: string, label: string): AbilityVariantSet {
  const sizes: Array<[AtomTier, string, string]> = [['small', '🔹', 'Small'], ['medium', '⚛️', 'Medium'], ['large', '🔵', 'Large']];
  return {
    label,
    variants: sizes.map(([tier, emoji, size]) => ({ emoji, name: `${size} — ${ATOM_TEXT[tier][id].name}`, description: ATOM_TEXT[tier][id].description })),
  };
}

const ABILITY_VARIANTS: Record<string, Partial<Record<string, AbilityVariantSet>>> = {
  atom: {
    click: atomSlot('atom-click', 'By size (hold space to grow, E to shrink)'),
    r: atomSlot('atom-r', 'By size (hold space to grow, E to shrink)'),
    f: atomSlot('atom-f', 'By size (hold space to grow, E to shrink)'),
    q: atomSlot('atom-q', 'By size (hold space to grow, E to shrink)'),
  },
  creation: {
    e: {
      label: 'Nexus potions (load 2 bolts of any tiers to brew — walk onto the Nexus to drink)',
      variants: [
        { emoji: '⚔️', name: 'Copper + Copper — Buff Potion', description: 'Deal 25% more damage for 20s.' },
        { emoji: '💚', name: 'Silver + Silver — Heal Potion', description: 'Regenerate 3 HP every second for 20s.' },
        { emoji: '🏆', name: 'Gold + Gold — Gold Potion', description: 'For 90s, every effect you gain — good or bad — lasts twice as long.' },
        { emoji: '🛡️', name: 'Copper + Silver — Protection Potion', description: 'Take 25% less damage for 20s.' },
        { emoji: '👟', name: 'Copper + Gold — Speed Potion', description: 'Move 50% faster for 20s.' },
        { emoji: '⏱️', name: 'Silver + Gold — Reload Potion', description: 'Ability cooldowns recharge 25% faster for 20s.' },
      ],
    },
    r: {
      label: 'Mech arms (R+ — whichever potions were sitting on the Nexus when the wrench woke it)',
      variants: [
        { emoji: '🪚', name: 'Buff Potion — Chainsaw Arm', description: 'Rips into anything that comes within reach on its own — small, very fast damage. Overheats after 5s of cutting and needs 3s to cool.', requiresUpgrade: 'r' },
        { emoji: '💊', name: 'Heal Potion — Med Core Arm', description: 'Every 8s it lobs 3 healing orbs around you. Walk over one to repair the mech for 15 HP.', requiresUpgrade: 'r' },
        { emoji: '🦾', name: 'Gold Potion — Grabber Arm', description: 'Reaches out and seizes anyone who gets close, holding them for 3s. They cannot attack while they are in the claw.', requiresUpgrade: 'r' },
        { emoji: '🛡️', name: 'Protection Potion — Shield Arm', description: '+25 mech HP, and every 5th hit the mech takes is blocked outright. Two shield arms block every 3rd.', requiresUpgrade: 'r' },
        { emoji: '🚀', name: 'Speed Potion — Barrage Arm', description: 'Every 8s it fires 3 homing rockets, each dealing 5 damage plus a small blast.', requiresUpgrade: 'r' },
        { emoji: '⚙️', name: 'Reload Potion — Overclock Arm', description: '+25% mech speed, and it supercharges whatever is on the other arm — more damage, more healing, shorter cooldowns. Everything you build while overclocked comes out steel-plated with double health.', requiresUpgrade: 'r' },
      ],
    },
  },
  sound: {
    f: {
      label: 'Soul Songs (F cycles them — Staccato is the one a match starts on)',
      variants: [
        { emoji: '🔴', name: 'Staccato', description: '+20% damage. Your baton travels 30% faster and loses its spin half as fast.' },
        { emoji: '🔵', name: 'Melody', description: '+25% move speed and 20% shorter cooldowns.' },
        { emoji: '🟢', name: 'Smooth', description: '20% damage resistance and 3 HP every second.' },
      ],
    },
  },
};

export function getAbilityVariants(elementId: string, displayKey: string): AbilityVariantSet | undefined {
  return ABILITY_VARIANTS[elementId]?.[displayKey.toLowerCase()];
}
