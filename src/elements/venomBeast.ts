import { Element } from './Element';

/**
 * Venom's element as a boss — deliberately inert.
 *
 * The boss fight reuses ArenaScene's `npc` slot as its damageable body so every
 * element kit's damage path works against it unchanged. That body still needs
 * an `Element`, and it must be one no kit reacts to: an id nothing checks for,
 * and no abilities, so the NPC AI (already gated off in boss mode) has nothing
 * to cast even if it ran. All of his attacks come from VenomKit.
 */
export const venomBeastElement: Element = {
  id: 'venom-beast',
  name: 'Venom',
  color: 0x66cc44,
  emoji: '🐌',
  abilities: [],
};
