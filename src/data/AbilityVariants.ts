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
