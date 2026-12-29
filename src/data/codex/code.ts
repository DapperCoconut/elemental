import { ElementCodex } from '../AbilityCodex';

/**
 * Code — a green-and-black hacker with a burning terminal, five click modifiers, If statements,
 * enemy stat edits and a Mod Editor that rewrites the enemy's E, R and F.
 *
 * Numbers come from the constants at the top of `kits/CodeKit.ts` and the tables in
 * `kits/CodeDefs.ts`. No upgrades, mastery or perks yet.
 */
const code: ElementCodex = {
  identity:
    'A being of black glass and green code, wrapped in drifting snippets and floating screens. It fights from a '
    + 'terminal it drags around the arena, programs its own reactions, edits the enemy\'s abilities and finally '
    + 'rewrites them outright.',

  passives: [
    {
      emoji: '💻',
      name: 'Terminal',
      basics:
        'A see-through terminal floats on the field, logging everything your abilities do. Anyone under it burns — '
        + 'you included. Press on it and hold to drag it slowly toward your cursor (that press never fires). Your '
        + 'If[] and Codex apps open on it, and you click their buttons right on the screen.',
      effects: [
        { tag: 'dot', label: 'Burn', detail: '5 damage every 0.5s to anyone whose body is under it, including you.' },
        { tag: 'area', label: 'Size', detail: '170×110, growing to 280×190 while an app is open.' },
        { tag: 'utility', label: 'Drag', detail: 'Follows the cursor at 70 px/s while held.' },
      ],
    },
  ],

  abilities: {
    'cde-blast': {
      basics:
        'Fire a blast of code. Right click pops a terminal over your head that backspaces the current modifier and '
        + 'types the next: Fragmenting, Code Loop, Bad Processing, Dupe Glitch, String Splicer.',
      cast: 'Click (hold to keep firing). Right click: next modifier.',
      effects: [
        { tag: 'damage', label: 'Fragmenting', detail: '3 bolts in a ±15° cone, 10 each. 0.5s.' },
        { tag: 'damage', label: 'Code Loop', detail: '14 damage; bounces off walls 3 times, turning toward your cursor after each. 0.55s.' },
        { tag: 'damage', label: 'Bad Processing', detail: 'A red blast charges for 2s, then fires at the cursor at 1100 px/s for 34. 0.9s.' },
        { tag: 'damage', label: 'Dupe Glitch', detail: '3 bolts 0.1s apart, 7 each. 0.55s.' },
        { tag: 'damage', label: 'String Splicer', detail: 'A code-sword cone, 260px long and 50° wide: 20 to everything in it. 0.7s.' },
      ],
    },
    'cde-if': {
      basics:
        'Your terminal becomes a block-coding app. Snap one trigger onto one or two effects and SAVE. Up to three '
        + 'If statements run for the rest of the round; open the app again to rewrite or delete one.',
      cast: 'E opens and closes the app. 4s cooldown after a save.',
      effects: [
        { tag: 'utility', label: 'Triggers', detail: 'I get hurt · my blast hits · enemy casts · enemy within 150px · I\'m below 50% · every 4s · I\'m under my terminal · enemy under my terminal.' },
        { tag: 'utility', label: 'Effects', detail: 'Code Blast at the enemy · heal 8 · 20 shield (up to 60) · +30% speed 2s · slow enemy 30% 2s · terminal pulse 20 · terminal jumps 80px at the enemy · knock back 120px · cooldowns −1s · next modifier.' },
        { tag: 'utility', label: 'Rate', detail: 'Each statement fires at most once every 2s.' },
      ],
    },
    'cde-codex': {
      basics:
        'Pull up the enemy\'s codex on your terminal. Open any of their abilities and click the green or red arrows '
        + 'to raise or lower its damage, cooldown, speed or size. The app crashes after five changes.',
      cast: 'R opens and closes the app. 12s cooldown once it closes.',
      effects: [
        { tag: 'debuff', label: 'Edit', detail: '±20% per click on one stat of one ability, for 15s each (capped at ±60%).' },
        { tag: 'utility', label: 'How', detail: 'Cooldown edits are exact. Damage, speed and size apply to what the ability does within 1.5s of its cast.' },
      ],
    },
    'cde-quit': {
      basics:
        'Snap: a block of red code appears in front of you. Every open app in every terminal detonates, and the '
        + 'enemy\'s transformations and charge-ups end.',
      cast: 'F. 9s cooldown.',
      effects: [
        { tag: 'damage', label: 'Red block', detail: '24 damage in a 180×60 block reaching from 15px to 195px ahead.' },
        { tag: 'damage', label: 'Detonate', detail: 'An open app (If[], Codex, a Mod Editor) explodes for 40 around its terminal and closes.' },
        { tag: 'control', label: 'Interrupt', detail: 'Ends the enemy\'s forms and cancels charge-ups.' },
      ],
    },
    'cde-mod': {
      basics:
        'Your terminal fills the screen: 30 seconds to rewrite the enemy\'s E, R and F. Give each a strong action '
        + 'and up to two drawbacks that make it hard to play. You cannot be hurt or attack while you write.',
      cast: 'Q (ultimate, charged by damage). DONE ends it early.',
      effects: [
        { tag: 'debuff', label: 'Mods', detail: 'Last 50s. Unfilled slots keep the real ability.' },
        { tag: 'utility', label: 'Actions', detail: 'Code Lance 45 · Fork Bomb 3×18 homing · Firewall 4s · Heap Heal 35 · Teleport · Overclock +40% 4s · Null Field 30 + 1s silence · Stack Shield 40 · Bounce Blast 25 · Memory Leak 6/s 5s · Grapple · Recompile.' },
        { tag: 'cost', label: 'Drawbacks', detail: '2s windup · hurts you 15 · cooldown ≥14s · reversed controls 2s · random aim · 35% fizzle · summons the terminal onto you · 50% slow 3s · costs 20% HP · feeds the Code 15 ult · can\'t cast while moving.' },
      ],
    },
  },
};

export default code;
