import { ElementCodex } from '../AbilityCodex';

/**
 * Math — the scholar with a stick of chalk (element id `magic`; it replaced Magic 2026-11-23).
 *
 * Verified against `src/elements/magic.ts`, `kits/MathKit.ts` and `kits/MathProblems.ts`. Every
 * number below is a constant at the top of the kit. Upgrades and mastery: 2026-12-29.
 */
const magic: ElementCodex = {
  identity:
    'A scholar who fights with a blackboard the size of the arena. Sums typed on the number keys '
    + 'become pillars, a graph drawn across the floor is rewritten with calculus and set alight, and '
    + 'the ultimate makes the enemy sit an exam in the middle of the fight.',

  passives: [
    {
      emoji: '📈',
      name: 'The Graph',
      basics:
        'A graph is always drawn across the arena, centred on its middle. It starts as y = x and is '
        + 'harmless on its own: Integrate and Derivitize rewrite it, Rate of Pain and Derivitize make '
        + 'it dangerous. Each Math fighter has their own graph.',
      effects: [
        { tag: 'utility', label: 'The ladder', detail: 'y = 1 (flat) ⇄ x ⇄ x²/2 ⇄ x³/6 ⇄ x⁴/24. Integrate climbs a step, Derivitize drops one.' },
        { tag: 'area', label: 'The − C', detail: 'Every integration past y = x sinks the whole graph: x²/2 one notch below centre, x³/6 two, x⁴/24 three (a notch is 16% of the curve\'s reach). Derivitize lifts it back.' },
        { tag: 'area', label: 'Shape', detail: 'Odd powers run bottom-left to top-right; even powers are a bowl with its floor below the centre line. A rewrite takes 0.42s.' },
      ],
    },
  ],

  abilities: {
    'math-crunch': {
      basics:
        'A sum is always up on the slate over your head. Type the answer on the number keys and a '
        + 'pillar of math joins the clump circling your cursor. Click and the whole clump flies '
        + 'through the point you clicked, all the same way, shoving whoever it hits in that direction.',
      cast: 'Number keys to answer (it submits itself the moment the answer is right); click to launch. 0.45s cooldown on the launch.',
      effects: [
        { tag: 'utility', label: 'Sums', detail: 'Single-digit +, − and ×, answers 0–36. A wrong answer wipes the slate — no penalty. Backspace deletes a digit.' },
        { tag: 'utility', label: 'Clump', detail: 'Up to 5 pillars, packed together and circling 46px from the cursor. At 5 the slate reads FULL until you click.' },
        { tag: 'damage', label: 'Pillar', detail: '16 damage each (80 for a full clump). They fly 540px side by side and hit everyone they cross once.' },
        { tag: 'control', label: 'Knockback', detail: 'Heavy: thrown the way the clump was flying for 0.24s.' },
      ],
      upgrade: {
        basics: 'Math Rush: solving quickly fills a speed bar over the slate, and it drains when you stop.',
        effects: [
          { tag: 'utility', label: 'The bar', detail: 'A sum solved within 1.6s adds 20%, down to 5% at 5s. After 1.3s without one it drains 11% a second, half that with a full clump.' },
          { tag: 'buff', label: 'Speed', detail: 'At a full bar pillars deal 60% more damage, push 50% harder and fly 35% faster.' },
          { tag: 'damage', label: 'Ablaze', detail: 'From 70%: your cursor burns enemies within 34px for 3 damage every 0.3s, lasting 1.8s after it leaves them.' },
          { tag: 'debuff', label: 'Headache', detail: 'From 70% pillars also give a Headache: 35% more damage from Rate of Pain and Derivitize for 6s.' },
        ],
      },
      notes: [
        'The clump always flies through the cursor to the other side: click when it is opposite the way you want them to go.',
        'While you are sitting an enemy\'s exam, the number keys answer the exam, not the slate.',
      ],
    },

    'math-integrate': {
      basics:
        'Rewrite your graph one step up the ladder: 1 → x → x²/2 → x³/6 → x⁴/24. Harmless by itself — '
        + 'it moves where Rate of Pain burns and where Derivitize\'s bombs will fall.',
      cast: 'E. 2.5s cooldown. Does nothing at x⁴/24.',
      effects: [
        { tag: 'utility', label: 'Rewrite', detail: 'One step up, and one notch lower: less ground under the graph, but Rate of Pain burns it hotter. Rate of Pain follows the curve as it moves.' },
      ],
      upgrade: {
        basics: 'Tangent: each Integrate also throws a straight line off the new graph, from the point nearest the enemy.',
        effects: [
          { tag: 'damage', label: 'The line', detail: '18 damage. It is 210px long, flies 460px at the enemy and hits each body once.' },
          { tag: 'control', label: 'Push', detail: 'Thrown along with it for 0.22s.' },
        ],
      },
    },

    'math-rate': {
      basics:
        'Everything between your graph and the bottom of the arena turns red for 3.5s and burns '
        + 'whoever stands in it.',
      cast: 'R. 10s cooldown.',
      effects: [
        { tag: 'damage', label: 'Burn', detail: 'Every 0.25s, by the graph it burns under: 3 on y = 1 and y = x (42 over the full 3.5s), 6 on x²/2 (84), 9 on x³/6 (126), 13 on x⁴/24 (182). Higher integrals sit lower, so they burn less of the arena. Rewriting the graph mid-burn changes the damage with it.' },
        { tag: 'area', label: 'Region', detail: 'Under the live curve. Integrate or Derivitize while it burns and the red moves with the graph.' },
      ],
      upgrade: {
        basics: 'Accumulation: every tick in a row on the same enemy burns hotter than the last.',
        effects: [
          { tag: 'damage', label: 'Building up', detail: '+8% per tick in a row, up to double damage. One tick spent out of the red resets it.' },
        ],
      },
      notes: ['An enemy who walks out above the line can be put back under it by rewriting the graph.'],
    },

    'math-derive': {
      basics:
        'Differentiate your graph one step down the ladder — and the old curve explodes along its '
        + 'whole length in a line of cluster bombs.',
      cast: 'F. 7s cooldown.',
      effects: [
        { tag: 'damage', label: 'Bombs', detail: '9 along the old curve, evenly spaced across the arena. 0.56s fuse, 87px blast, 24 damage each. Neighbouring blasts overlap.' },
        { tag: 'damage', label: 'Bomblets', detail: 'Every bomb throws 3 bomblets 93px out: 0.38s fuse, 54px blast, 10 damage each.' },
        { tag: 'utility', label: 'The flat line', detail: 'Differentiating y = 1 blows it up and resets the board to y = x.' },
      ],
      upgrade: {
        basics: 'Critical Points: where the old graph was level, its bomb is huge and stuns.',
        effects: [
          { tag: 'damage', label: 'Turning point', detail: 'The middle bomb of any curve from x² up: 36 damage in a 148px blast.' },
          { tag: 'area', label: 'y = 1', detail: 'Level everywhere, so all 9 bombs are critical: 117px blasts at the usual 24 damage.' },
          { tag: 'control', label: 'Stun', detail: '0.9s.' },
        ],
      },
    },

    'math-42': {
      basics:
        'Absorb every equation there is. The fight freezes for 2s; then the enemy must sit five '
        + 'problems while still fighting, climbing from easy sums to basically impossible calculus. '
        + 'Every problem answered wrong, or not answered in time, hurts — and each failure hurts more '
        + 'than the last.',
      cast: 'Q. Ultimate (charged by damage dealt and taken).',
      effects: [
        { tag: 'control', label: 'Cutscene', detail: '2s. Everyone is frozen and cannot be hurt.' },
        { tag: 'utility', label: 'The exam', detail: '5 problems, 7s each. Answers are whole numbers: type, then Enter. A wrong Enter fails the problem at once. The minus key flips the sign.' },
        { tag: 'damage', label: 'Failure', detail: '10 damage, +5 for each problem already failed: 10 / 15 / 20 / 25 / 30 (100 if all five are failed).' },
        { tag: 'utility', label: 'Bots', detail: 'Roll instead of typing: 90% / 62% / 34% / 12% / 0% to pass problems 1–5.' },
      ],
      upgrade: {
        basics: 'Extra Credit: your slate shows the problem the enemy is sitting. Answer it first and they fail it on the spot.',
        effects: [
          { tag: 'utility', label: 'The race', detail: 'Your slate takes the answer as soon as it is right; no Enter needed. Enter skips that 1 problem and gives you your sums back.' },
          { tag: 'utility', label: 'Bots', detail: 'A bot scholar answers after 4.2s on the first problem and 0.6s more on each one after, slower on low difficulties.' },
        ],
      },
      notes: ['The problems run on their own once set — keep fighting while they sit them.'],
    },
  },

  mastery: {
    'expected-value': {
      basics:
        'Every 5th hit you land crits for double damage. A Rate of Pain or a Derivitize is one hit however '
        + 'many times it lands, and if it is the 5th, all of it crits.',
      effects: [
        { tag: 'buff', label: 'The 5th hit', detail: '2x damage. Each pillar, tangent and failed exam problem is a hit of its own.' },
        { tag: 'utility', label: 'The tally', detail: 'Gold marks beside your slate, up to 4. The slate turns gold when the next hit crits.' },
      ],
      notes: ['The burn from a blazing cursor neither counts nor crits.'],
    },
    'math-by-parts': {
      basics:
        'Cuts a slice out of your graph at the cursor and integrates it alone, between two lines that slow '
        + 'whoever touches or crosses them. Puts Integrate on cooldown.',
      cast: 'SHIFT, at the cursor. 11s cooldown.',
      effects: [
        { tag: 'area', label: 'The slice', detail: '190px wide, one step above the rest of the graph, for 7s. On x⁴/24 it reaches x⁵/120.' },
        { tag: 'damage', label: 'Rate of Pain inside', detail: 'The higher step\'s burn and half again: 4.5 a tick over y = 1, then 9, 14, 20 and 26 (rounded).' },
        { tag: 'debuff', label: 'The lines', detail: 'Slowed to 35% speed for 0.9s.' },
      ],
      notes: ['Derivitize blows up the slice with the rest of the graph. A slice cut over the middle of y = x has a critical point.'],
    },
  },
};

export default magic;
