import { ElementCodex } from '../AbilityCodex';

/**
 * Immortality — a golden god who never fights itself; it builds champions on a starry Creation screen.
 *
 * Numbers come from the constants at the top of `kits/ImmortalityKit.ts`. Cheat-only; no upgrades,
 * mastery or perks yet. Every host shares the same five ability ids; the codex describes each host's
 * version under that slot.
 */
const immortality: ElementCodex = {
  identity:
    'A golden god who cannot be hurt floats at the top of the screen. It never fights itself: it spends power '
    + 'to build champions, a Swordsman, an Archer, a Gunsman or a Juggernaut, with mods bolted on, and sends them in '
    + 'to fight for it. When the last champion falls and the god cannot afford another, it loses.',

  passives: [
    {
      emoji: '👑',
      name: 'Power',
      basics:
        'You have no health of your own. Instead you have a POWER bar (400) that pays for champions. The health bar you '
        + 'see in a fight is your current champion\'s. When a champion dies and you have less power than the cheapest '
        + 'host (75), you lose.',
      effects: [
        { tag: 'utility', label: 'Power', detail: '400 at the start. Spent on hosts and mods; it is not refunded when a champion dies.' },
        { tag: 'utility', label: 'Defeat', detail: 'A champion dies with less than 75 power left.' },
      ],
    },
    {
      emoji: '✨',
      name: 'Creation',
      basics:
        'At the start, and every time your champion dies, a starry Creation screen opens. Pick a host, toggle any of '
        + 'that host\'s mods, and press Complete. The fight does not stop while you choose, and after 15s the screen '
        + 'closes on its own with what you picked.',
      effects: [
        { tag: 'utility', label: 'Time limit', detail: '15s; the fight goes on meanwhile.' },
        { tag: 'summon', label: 'Hosts', detail: 'Swordsman 75, Archer 100, Gunsman 150, Juggernaut 200.' },
      ],
    },
    {
      emoji: '🏛️',
      name: 'The High Lab',
      basics:
        'Instead of upgrades and a mastery, Immortality has the High Lab: open it from CUSTOMIZE for 5 divine nuclei, '
        + 'once. In it you build champions of your own: a base from the altar, a weapon and armor forged from ores and '
        + 'wood, four trained abilities with two mods each, potions and dyes. Save them, and pick up to four to stand '
        + 'beside the usual hosts on the Creation screen. Everything on a champion adds to its price in power.',
      effects: [
        { tag: 'summon', label: 'Lab champions', detail: '40 to 400 power each. Up to 24 saved, 4 taken to fights. Not in Ranked.' },
        { tag: 'utility', label: 'Q', detail: 'A trained Q does not end the champion and is paid for with ultimate charge. Untrained, it is Martyrdom.' },
        { tag: 'utility', label: 'The Nexus', detail: 'A computer in the Hub: post a champion, or take a copy of somebody else\'s.' },
      ],
    },
    {
      emoji: '⚔️',
      name: 'Swordsman (75)',
      basics:
        'A sturdy all-rounder: 150 health, decent speed. Mods: Proficient (25) faster attacks and cooldowns; Tough (25) '
        + 'more health and resistance; Sharpened Blades (50) more damage; Gladiator (100) a long pike with poking versions '
        + 'of every ability; Chosen One (325) everything much stronger, and its Q no longer kills it.',
      effects: [
        { tag: 'buff', label: 'Proficient · 25', detail: 'Faster attacks and shorter cooldowns.' },
        { tag: 'buff', label: 'Tough · 25', detail: 'More health and less damage taken.' },
        { tag: 'buff', label: 'Sharpened Blades · 50', detail: 'More damage.' },
        { tag: 'utility', label: 'Gladiator · 100', detail: 'Long pike: every ability pokes at longer range.' },
        { tag: 'buff', label: 'Chosen One · 325', detail: 'Everything much stronger; self-destruct no longer kills it.' },
      ],
    },
    {
      emoji: '🏹',
      name: 'Archer (100)',
      basics:
        'Fast and fragile: 100 health. Its arrows deal more the farther they fly. Mods: Speedy (25); Ninja (25) dodge '
        + 'chance and a smaller body; Sniper (50) a bigger range bonus and piercing arrows; Poacher (100) much faster but '
        + 'weaker, with the bonus for being CLOSE instead; Crossbowman (150) more health and damage, slower, and resistant '
        + 'while the enemy is far away.',
      effects: [
        { tag: 'buff', label: 'Speedy · 25', detail: 'More move speed.' },
        { tag: 'buff', label: 'Ninja · 25', detail: 'A chance to dodge hits; smaller body.' },
        { tag: 'damage', label: 'Sniper · 50', detail: 'Bigger range bonus; arrows pierce.' },
        { tag: 'movement', label: 'Poacher · 100', detail: 'Much faster, weaker; arrows deal more up close.' },
        { tag: 'buff', label: 'Crossbowman · 150', detail: 'More health and damage, slower; resists while the enemy is far.' },
      ],
    },
    {
      emoji: '🔫',
      name: 'Gunsman (150)',
      basics:
        'A slow gunner: 150 health, 20 rounds then a 6s reload. Mods: Barrage (25); Focus (50) hover your cursor on the '
        + 'enemy to fill a focus bar for more damage; Strapped (75) more ammo; Commando (100) more health and a minigun '
        + 'that revs up, bigger and slower; Burnout (100) immune to hits but burns 12 health a second in golden fire.',
      effects: [
        { tag: 'damage', label: 'Barrage · 25', detail: 'More bullets.' },
        { tag: 'buff', label: 'Focus · 50', detail: 'Cursor on the enemy fills a focus bar: more damage.' },
        { tag: 'utility', label: 'Strapped · 75', detail: 'More rounds before a reload.' },
        { tag: 'damage', label: 'Commando · 100', detail: 'More health; rev-up minigun; bigger and slower.' },
        { tag: 'buff', label: 'Burnout · 100', detail: 'Immune to hits; loses 12 health a second.' },
      ],
    },
    {
      emoji: '🛡️',
      name: 'Juggernaut (200)',
      basics:
        'A big, slow wall: 300 health. Mods: Fortified (25) resistance and a regenerating shield; Berserker (25) attack '
        + 'speed, more of it in rage; Eternal (50) regeneration, more with the shield up; Flail (100) a long-range flail, '
        + 'E too; Abyss (100) Q charges: hold to burn more of your own health for a bigger blast, and charging yourself to '
        + 'death buffs your next champion.',
      effects: [
        { tag: 'buff', label: 'Fortified · 25', detail: 'Less damage taken; the shield regenerates.' },
        { tag: 'buff', label: 'Berserker · 25', detail: 'Faster attacks, more so in rage.' },
        { tag: 'heal', label: 'Eternal · 50', detail: 'Regenerates health, faster with the shield up.' },
        { tag: 'area', label: 'Flail · 100', detail: 'Slam and E reach much farther.' },
        { tag: 'damage', label: 'Abyss · 100', detail: 'Hold Q to burn health for a bigger blast; dying to it buffs the next champion.' },
      ],
    },
  ],

  abilities: {
    'imm-click': {
      basics:
        'Your champion\'s basic attack. Swordsman: a slash. Archer: a slow arrow that deals more the farther it travels. '
        + 'Gunsman: bullets, hold for a stream; 20 rounds, then a 6s reload. Juggernaut: an area mace slam toward the cursor.',
      cast: 'Click (Gunsman: hold to keep firing).',
      effects: [
        { tag: 'damage', label: 'Swordsman', detail: 'A short slash in front.' },
        { tag: 'damage', label: 'Archer', detail: 'Slow arrow; more damage the farther it flies.' },
        { tag: 'damage', label: 'Gunsman', detail: 'Bullets; 20 rounds, then a 6s reload.' },
        { tag: 'area', label: 'Juggernaut', detail: 'A mace slam that hits an area toward the cursor.' },
      ],
    },
    'imm-e': {
      basics:
        'Swordsman: an energy slice that flies. Archer: a barrage of 3 arrows. Gunsman: 8 bullets in a cone. Juggernaut: '
        + '5 slams at random around you while rocks fall from the sky (their shadows land first).',
      cast: 'E.',
      effects: [
        { tag: 'damage', label: 'Swordsman', detail: 'Energy slice projectile.' },
        { tag: 'damage', label: 'Archer', detail: '3 arrows.' },
        { tag: 'damage', label: 'Gunsman', detail: '8 bullets in a cone.' },
        { tag: 'area', label: 'Juggernaut', detail: '5 random slams + falling rocks, shadows first.' },
      ],
    },
    'imm-r': {
      basics:
        'Swordsman: spin slash 3 times. Archer: teleport toward the cursor, damaging what you pass through. Gunsman: roll '
        + 'back and reload at once. Juggernaut: a 25-health shield that cuts projectiles to 5 damage.',
      cast: 'R.',
      effects: [
        { tag: 'damage', label: 'Swordsman', detail: '3 spins around you.' },
        { tag: 'movement', label: 'Archer', detail: 'Teleport toward the cursor; hits what you pass through.' },
        { tag: 'movement', label: 'Gunsman', detail: 'Roll backward; instant reload.' },
        { tag: 'utility', label: 'Juggernaut', detail: '25-health shield; projectiles deal at most 5.' },
      ],
    },
    'imm-f': {
      basics:
        'Swordsman: a dash that pierces through enemies. Archer: fire a grapple hook; press F again to pull yourself to it, '
        + 'and it can hook enemies. Gunsman: bullets rain at the cursor for 2s, plus 1s per 5 rounds left, then you must '
        + 'reload. Juggernaut: rage in red armour, for speed, resistance and damage.',
      cast: 'F (Archer: F again to pull).',
      effects: [
        { tag: 'movement', label: 'Swordsman', detail: 'Piercing dash.' },
        { tag: 'control', label: 'Archer', detail: 'Grapple hook; recast to pull to it; hooks enemies.' },
        { tag: 'area', label: 'Gunsman', detail: 'Bullet rain: 2s + 1s per 5 rounds left; forces a reload.' },
        { tag: 'buff', label: 'Juggernaut', detail: 'Rage: speed, less damage taken, more damage.' },
      ],
    },
    'imm-q': {
      basics:
        'Become extremely bright, then explode, killing the champion and dealing damage based on its health remaining. '
        + 'Chosen One survives it. With Abyss, hold Q to burn more of your own health for a bigger blast.',
      cast: 'Q (ultimate, charged by damage). Abyss: hold.',
      effects: [
        { tag: 'damage', label: 'Self-destruct', detail: 'Damage scales with the champion\'s health left.' },
        { tag: 'cost', label: 'Cost', detail: 'The champion dies (not a Chosen One).' },
      ],
    },
  },
};

export default immortality;
