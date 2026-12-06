import { ElementCodex } from '../AbilityCodex';

/**
 * Debt — a ruthless bounty hunter.
 *
 * Verified against `src/elements/debt.ts` and `kits/DebtKit.ts`; every number is a constant at the
 * top of the kit. No upgrades, mastery or perks yet.
 */
const debt: ElementCodex = {
  identity:
    'A ruthless bounty hunter in a leather duster, his eyes lost in the shadow of his brim. He will get his money '
    + 'back, no matter the consequences — every hit you land on him goes on your tab.',

  passives: [
    {
      emoji: '💸',
      name: 'Terminal Taxes',
      basics:
        'Whenever an enemy hurts you, they run up a debt equal to the damage. It shows as a tab over their head. '
        + 'Your other abilities spend it.',
      effects: [
        { tag: 'resource', label: 'Debt', detail: '1 per point of health they take from you. The tab fills at 150 and keeps counting.' },
      ],
    },
  ],

  abilities: {
    'debt-bolt': {
      basics:
        'Fire one rifle round. Then the bolt must be worked by hand: hold the mouse and drag the handle back, then '
        + 'forward again. There is no other cooldown.',
      cast: 'Click. Reload: hold the mouse, drag back, then forward.',
      effects: [
        { tag: 'damage', label: 'Round', detail: '18.' },
      ],
    },
    'debt-cycle': {
      basics:
        'Brace the rifle in front of you. Attacks from the front are blocked, and each one is answered with a '
        + 'shotgun blast from the tube under the barrel. The first answer adds 15% to the attacker\'s debt.',
      cast: 'E. 7s cooldown.',
      effects: [
        { tag: 'shield', label: 'Brace', detail: '1.5s. Blocks hits from the front.' },
        { tag: 'damage', label: 'Shotgun', detail: '7 pellets of 5, at most once every 0.3s.' },
        { tag: 'resource', label: 'Interest', detail: 'Debt ×1.15, once a brace.' },
      ],
    },
    'debt-shark': {
      basics:
        'Launch a claw grabber. If it catches an enemy you reel yourself in and kickflip off them, launching them '
        + 'away and yourself back. The kick scales with their debt, and what it deals pays the debt down.',
      cast: 'R. 8s cooldown.',
      effects: [
        { tag: 'movement', label: 'Claw', detail: '430px reach; you are reeled in.' },
        { tag: 'damage', label: 'Kickflip', detail: '8 + 0.4 per debt, at most 60. Pays debt down by what it deals.' },
        { tag: 'control', label: 'Launch', detail: 'Them 170px away, you 150px back.' },
      ],
    },
    'debt-hessians': {
      basics:
        'Call in help, paid for out of the debt of whoever owes the most. Any debt brings three hitmen to the right '
        + 'side of the arena, spraying inaccurate bullets. 60 debt brings a helicopter gunship. 150 debt brings a '
        + 'tank that rolls across the arena with a machine gun and a cannon, running over anyone in its way. All of '
        + 'them can be shot down.',
      cast: 'F. 14s cooldown.',
      effects: [
        { tag: 'summon', label: 'Hitmen', detail: '3 for 7s, 25 health each, 4 per bullet. Costs up to 20 debt.' },
        { tag: 'summon', label: 'Helicopter', detail: '8s pass, 6 per bullet; 75 damage downs it. Costs 60 debt.' },
        { tag: 'summon', label: 'Tank', detail: '500 health. Machine gun 4, cannon 24 (55px blast), run over 40. Costs 150 debt.' },
      ],
    },
    'debt-taxes': {
      basics:
        'Needs debt. Sink into darkness with the rifle in one hand: each click fires the rifle and the shotgun '
        + 'together, and a quick spin reloads it. Damage you deal pays debt down point for point, and you cannot hurt '
        + 'anyone who owes nothing. Damage you take does nothing to you — it pays the attacker\'s debt down instead. '
        + 'It ends when nobody owes anything.',
      cast: 'Q. Charged ultimate. Needs debt.',
      effects: [
        { tag: 'damage', label: 'Shots', detail: 'Round 18 + 5 pellets of 5, capped at what they owe.' },
        { tag: 'shield', label: 'Untouchable', detail: 'Hits on you deal nothing and pay their debt down.' },
        { tag: 'cost', label: 'Slow', detail: 'You move at a third of your speed.' },
      ],
    },
  },
};

export default debt;
