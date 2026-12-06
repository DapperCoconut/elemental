import { ElementCodex } from '../AbilityCodex';

/**
 * Snow — a snowman in a beanie and scarf.
 *
 * Verified against `src/elements/snow.ts` and `kits/SnowKit.ts`; every number is a constant at the
 * top of the kit. No upgrades, mastery or perks yet.
 */
const snow: ElementCodex = {
  identity:
    'A bundled-up snowman who wins by slowing. Every slow it lands stacks with the others (each extra '
    + 'one counts for less), and its blizzard punishes anyone who stops moving — so the enemy has to '
    + 'keep running through snow that makes running hard.',

  passives: [
    {
      emoji: '🌨️',
      name: 'Blizzard',
      basics:
        'Light snow falls over the whole arena. Enemies build chill while they stand still or crawl, and '
        + 'thaw it by moving at their normal speed. Over 20% chill they take damage that grows with it. '
        + 'Snow piles drift up around the floor every few seconds and keep growing.',
      effects: [
        { tag: 'debuff', label: 'Chill', detail: 'Below 70% of their own speed: +9 to +18 chill a second (more the stiller), so a slowed enemy chills too. At 92%+ of their speed: −8 a second. Max 100.' },
        { tag: 'debuff', label: 'Packed chill', detail: 'Snowballs add 3–8 chill (more from range), wet snow 10 + 15 × pile size, the snowblower 14 a second.' },
        { tag: 'dot', label: 'Frostbite damage', detail: 'Over 20 chill: 1.5 dmg/s at 20 rising to 12 dmg/s at 100, ticking every 0.5s.' },
        { tag: 'area', label: 'Snow piles', detail: 'One every 6.5s (max 7), starting at 20% size and growing 2.2% a second. Radius 14px + 30px × size.' },
        { tag: 'control', label: 'Stacking slows', detail: 'All Snow slows stack strongest first; each further slow counts ×0.75 of the one before. Total capped at 70%.' },
      ],
    },
  ],

  abilities: {
    'snow-ball': {
      basics:
        'Throw a snowball at your cursor. It swells as it flies: thrown from far away it hits harder, '
        + 'and slows more.',
      cast: 'Click. 0.52s cooldown.',
      effects: [
        { tag: 'damage', label: 'Hit', detail: '7 damage up close, rising to 15 at full range (560px). 430px/s.' },
        { tag: 'control', label: 'Slow', detail: '18% up close, rising to 40% at full range, for 2.6s.' },
        { tag: 'area', label: 'Size', detail: 'Radius 5px growing to 13px over its flight.' },
      ],
    },
    'snow-shovel': {
      basics:
        'Swing a shovel in front of you for 14 damage. Swing it into a snow pile and you pick the pile up; '
        + 'press E again to throw it as a cone of wet snow: the bigger the pile, the longer, wider, harder and '
        + 'slower the cone. Wet snow that reaches a snow machine refills it.',
      cast: 'E, aimed at the cursor. 2.6s cooldown on the swing; a scoop resets it so the throw is instant. Recast to throw.',
      effects: [
        { tag: 'damage', label: 'Swing', detail: '14 damage in a 64px arc, 110° wide.' },
        { tag: 'utility', label: 'Scoop', detail: 'Picks up the biggest pile whose edge is within 70px in front of you. Not thrown within 8s, it slides off at your feet.' },
        { tag: 'damage', label: 'Wet snow', detail: '8 dmg + 18 × pile size. Cone 130px + 190px × size long, 34° + 37° × size each side.' },
        { tag: 'control', label: 'Wet slow', detail: '30% + 30% × pile size, for 2.5s + 2s × size.' },
        { tag: 'utility', label: 'Refill', detail: 'Any snow machine in the cone runs for another 5s.' },
      ],
    },
    'snow-blow': {
      basics:
        'Ride a snowblower for 5 seconds, skating toward your cursor at 130% speed. Its auger chews through '
        + 'anyone in front of it for heavy damage and slows them, and its chute throws snow to your right: '
        + 'snow that keeps landing in one place piles up, and snow that lands on a pile grows it.',
      cast: 'R. Turns toward the cursor at about 195° a second. 13s cooldown.',
      effects: [
        { tag: 'movement', label: 'Skate', detail: '5s at ×1.3 speed along a heading that turns toward the cursor.' },
        { tag: 'damage', label: 'Auger', detail: '36 damage a second to anyone within 28px of the mouth, 46px ahead of you.' },
        { tag: 'control', label: 'Chewed', detail: 'A 45% slow while the auger touches them and 0.4s after.' },
        { tag: 'summon', label: 'Drifts', detail: 'A throw every 0.14s, 80px to your right. Six in one 44px patch within 2.5s make a new pile; a throw on a pile grows it by 3.5%.' },
      ],
    },
    'snow-machine': {
      basics:
        'Set a snow machine down at your cursor. It slows everyone near it for 5 seconds, then its lights go '
        + 'out and it fades 3 seconds later — unless wet snow from your Shovel refills it. Up to three, and '
        + 'their auras stack.',
      cast: 'F, at the cursor (up to 240px away). 7s cooldown. A fourth machine retires the oldest.',
      effects: [
        { tag: 'summon', label: 'Machine', detail: 'Runs 5s, then dark for 3s before it fades. Max 3.' },
        { tag: 'control', label: 'Aura', detail: '30% slow within 105px, stacking with every other Snow slow.' },
        { tag: 'utility', label: 'Refuel', detail: 'Wet snow from a scooped pile restarts it for 5s.' },
      ],
    },
    'snow-bite': {
      basics:
        'Fangs of ice open above and below the enemy nearest your cursor. Every step they take closes the jaws. '
        + 'When the jaws shut they bite for 70, and for 8 seconds every slow on them counts 1.5×. Standing still '
        + 'keeps the jaws open — and builds chill in the blizzard.',
      cast: 'Q. Charged ultimate.',
      effects: [
        { tag: 'control', label: 'Jaws', detail: 'Close fully after 300px of movement (at most 18px counted per frame). Last 10s.' },
        { tag: 'damage', label: 'Bite', detail: '70 damage.' },
        { tag: 'debuff', label: 'Frostbitten', detail: '8s: every Snow slow on them ×1.5, capped at 85% total.' },
      ],
    },
  },
};

export default snow;
