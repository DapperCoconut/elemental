import { ElementCodex } from '../AbilityCodex';

/**
 * Mercury — a wobbling being of liquid metal that melts instead of dying.
 *
 * Numbers come from the constants at the top of `kits/MercuryKit.ts`. No upgrades, mastery or
 * perks yet.
 */
const mercury: ElementCodex = {
  identity:
    'A wobbling blob of liquid metal with bright round eyes. Fragile, but hard to finish: it melts into a slime instead '
    + 'of dying, leaves poison puddles that never dry, and can flood the whole floor with mercury.',

  passives: [
    {
      emoji: '🌡️',
      name: 'Melt',
      basics:
        'You have a quarter of the usual health (100 in a duel). When you would die you melt into a slime for 8s instead, '
        + 'then reform. This happens up to 3 times; the fourth death is real. While you are a slime every ability is '
        + 'its slime version, and the slime is invincible. You always reform with 100 health.',
      effects: [
        { tag: 'utility', label: 'Melts', detail: '3 a game, 8s each. The slime takes no damage; you reform with 100 health.' },
        { tag: 'buff', label: 'Slime speed', detail: '+12% move speed as a slime; rolling over your own puddle gives +35% for 1.3s.' },
      ],
    },
    {
      emoji: '☠️',
      name: 'Mercury Puddles',
      basics:
        'Your puddles never dry. An enemy standing in one is poisoned. Poison deals no damage: each dose makes the '
        + 'enemy take 5% more damage from everything (up to +30%), and the doses wear off 4s after the last one.',
      effects: [
        { tag: 'area', label: 'Puddles', detail: 'Up to 44 of yours at once; the oldest goes when you make more.' },
        { tag: 'debuff', label: 'Standing in one', detail: '+1 dose (+5% damage taken) every 0.8s.' },
      ],
    },
  ],

  abilities: {
    'mercury-shot': {
      basics:
        'Fling a heavy slug of mercury. It hits harder and is bigger the faster you are moving. A slug that runs out of '
        + 'range leaves a puddle. As a slime: dash forward, leaving one or two puddles; the dash hits harder the faster you are.',
      cast: 'Click (hold to keep firing). Shot 0.52s; dash 0.9s.',
      effects: [
        { tag: 'damage', label: 'Momentum Shot', detail: '7, up to 14 at full running speed. 640 px/s, 540px.' },
        { tag: 'debuff', label: 'Poison', detail: '1 dose: +5% damage taken (up to +30%) for 4s.' },
        { tag: 'movement', label: 'Slime Dash', detail: '150px in 0.2s. 6 × your speed multiplier, +up to 6 from momentum, and 1 dose of poison.' },
      ],
    },
    'mercury-splatter': {
      basics:
        'A thermometer appears beside you, its mercury rising and falling. Press E again to fire: the higher the column, '
        + 'the better the shot. Every Splatter hit deals bonus damage equal to twice the target\'s vulnerability. As a '
        + 'slime: split into 3 beads that follow your mouse for 3s, biting enemies and dropping puddles. Each bead can be hit, '
        + 'and hits on a bead hurt you.',
      cast: 'E, then E again (it fires itself after 4s). 6.5s cooldown. Bead Split 7s.',
      effects: [
        { tag: 'damage', label: 'Weak (low)', detail: '12 bullets in a wide cone, 4 each.' },
        { tag: 'damage', label: 'Precise (65%+)', detail: '8 bullets in a narrow cone, 6 each.' },
        { tag: 'damage', label: 'Perfect (top 10%)', detail: 'A 560px beam of high-pressure mercury: 26 and 2 doses of poison to everything on the line.' },
        { tag: 'damage', label: 'Vulnerable bonus', detail: 'At +5% vulnerability a hit deals +10%; at +30%, +60%.' },
        { tag: 'summon', label: 'Bead Split', detail: '3 beads, 330 px/s. 6 + 1 dose of poison per touch, every 0.45s per enemy.' },
      ],
    },
    'mercury-slide': {
      basics:
        'Slide, much faster, steering toward your cursor like a skate. Every one of your puddles you slide over makes the '
        + 'slide longer and faster. As a slime: recall every puddle to you. They hit and poison enemies on the way, and the '
        + 'more came back, the stronger and longer your speed boost.',
      cast: 'R. Slide 6s; Recall 6s.',
      effects: [
        { tag: 'movement', label: 'Slide', detail: '0.65s at ×2.1 speed. Each puddle: +0.26s and +0.2 speed (up to ×3).' },
        { tag: 'damage', label: 'Recall', detail: '5 and 2 doses of poison per puddle that flies through an enemy.' },
        { tag: 'buff', label: 'Recall boost', detail: '+6% speed per puddle (up to +80%) for 1.5s + 0.15s per puddle (up to 5s).' },
      ],
    },
    'mercury-bead': {
      basics:
        'Lose 50 health and store it in a metal bead where you stand. Walk over it later to heal 50. As a slime, walking '
        + 'over it reforms you at once (with 100 health) and gives the life back. As a slime, F instead splays your body open '
        + 'to show three runes: click one to keep it for the rest of the game (once per melt).',
      cast: 'F. 9s cooldown, needs more than 50 health. Up to 3 beads.',
      effects: [
        { tag: 'cost', label: 'Bead', detail: '50 health (half your base health).' },
        { tag: 'heal', label: 'Pick-up', detail: 'Heals 50; as a slime, reform now with 100 health and the melt is refunded.' },
        { tag: 'buff', label: 'Damage rune', detail: '+20% damage per rune.' },
        { tag: 'buff', label: 'Speed rune', detail: '+12% move speed and 12% shorter cooldowns per rune.' },
        { tag: 'buff', label: 'Tough rune', detail: '12% less damage taken, and +25 max health on each later reform, per rune.' },
      ],
    },
    'mercury-metallurgy': {
      basics:
        'Melt at once and flood the whole arena floor with rippling mercury. You cannot be hurt. Enemies slog through it, '
        + 'and their poison does not wear off while it lasts. Click or hold for spikes; drag and let '
        + 'go to send a mercury shark leaping along the drag, biting and hauling whoever it hits; click near a wall for a big '
        + 'spike out of the wall. You reform when it ends, even if you were already a slime.',
      cast: 'Q (ultimate, charged by damage). 8s.',
      effects: [
        { tag: 'control', label: 'Flood', detail: 'Enemies move at 55% speed.' },
        { tag: 'damage', label: 'Spikes', detail: '4 and 1 dose of poison, every 0.14s while held.' },
        { tag: 'control', label: 'Shark', detail: '14 and 2 doses of poison; pulls up to 240px along the drag.' },
        { tag: 'damage', label: 'Wall spike', detail: '260px out of the nearest wall (within 80px of it): 18 and 2 doses of poison. 0.9s apart.' },
      ],
    },
  },
};

export default mercury;
