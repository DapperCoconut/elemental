import { ElementCodex } from '../AbilityCodex';

/**
 * Splice (element id `quantum`, kept from when this element was Quantum).
 *
 * Numbers come from the constants at the top of `kits/SpliceKit.ts` (Splice's own five and the
 * passive Split), `kits/QuantumKit.ts` (the loadout routing, the right-click flip, Instability,
 * the npc's rotation), `data/QuantumLoadout.ts` (the slot table) and `combat/SummonGraft.ts`
 * (Graft's stacks). Splice has no perks. It sells one upgrade, Third State, filed under Click:
 * per-slot upgrade switches for the loadout. Its mastery is three permissions on the
 * customization page.
 */
const quantum: ElementCodex = {
  identity:
    'Splice fights with two sets of five. Its own five are cuts: a slash you draw with the mouse, a green '
    + 'domination zone that makes every cut bigger, a floor you can carve out and drop on someone, a graft that '
    + 'steals enemy summons, and a storm of a million cuts. The other five are a loadout: each key carries one '
    + 'entangled element\'s ability for that key. Right click flips between the two sets. Bullets have a hard '
    + 'time with it: every so often one finds Splice already cut in half around it.',

  passives: [
    {
      emoji: '✂️',
      name: 'Split',
      basics:
        'Once every 8 seconds, the first enemy shot that would hit you finds you cut in half around it, and '
        + 'passes straight through. For the moment you are split, every other shot passes through too. It works '
        + 'whichever set of five is live.',
      effects: [
        { tag: 'shield', label: 'Split dodge', detail: 'The first enemy projectile to touch you is ignored, then the passive rests for 8s.' },
        { tag: 'shield', label: 'Split window', detail: 'For 0.38s after a split every projectile passes through you.' },
      ],
      notes: [
        'Only projectiles: blasts, beams, melee and areas still land.',
      ],
    },
    {
      emoji: '🔀',
      name: 'Two Sets of Five',
      basics:
        'Click, E, R, F and Q each carry two abilities: Splice\'s own, and one from your loadout. Right click '
        + 'flips every key between the two sets at once. The tray shows both, each card cut in half. Splice\'s '
        + 'own zone, storm, lifted floor and passive keep running while the keys are flipped to the loadout.',
      effects: [
        { tag: 'utility', label: 'The flip', detail: 'The fight opens on Splice\'s own 5. Right click swaps all five keys between Splice\'s own abilities and the loadout\'s, instantly and for free. Flipping back to the loadout lands on the loadout element you used last.' },
        { tag: 'utility', label: 'Split tray', detail: 'Every tray card is cut in half: Splice\'s ability on one side, the loadout\'s on the other, each with its own cooldown.' },
        { tag: 'summon', label: 'Nothing stops', detail: 'Splice\'s zone, storm, lifted floor, floor cuts and Split keep working while the loadout is live, and the loadout\'s pools, turrets and summons keep working while Splice\'s own five are live.' },
      ],
    },
    {
      emoji: '⚛️',
      name: 'Entangled',
      basics:
        'The loadout: each key carries one element\'s ability for that same key, chosen on the customization page. '
        + 'An element has to be entangled in the Entanglement Lab first, one at a time; Fire and Water come '
        + 'entangled. A slot brings the ability alone, no upgrade, perk or mastery, unless Third State switches its '
        + 'upgrade on. Health, shields, status effects and cooldown timers are shared by everything on the body.',
      effects: [
        { tag: 'utility', label: 'Five slots', detail: 'Click, E, R, F and Q each carry one entangled element\'s ability for that key. An empty or disallowed slot falls back to Fire. Splice itself can never be slotted, since its own five are always on the other side of the flip.' },
        { tag: 'utility', label: 'Abilities only', detail: 'A slot brings the base ability alone: no upgrade (until Third State), no perk, no mastery. The body never changes: Splice always wears its own character.' },
        { tag: 'utility', label: 'One body', detail: 'Health, shields, status effects and cooldown timers are shared. Cooldowns are kept per ability, so a cooldown started on one key is still running when you come back to it.' },
        { tag: 'summon', label: 'Dormant kits keep running', detail: 'Everything an element you are not using left in the world is still ticked every frame: a fire pool keeps burning, a turret keeps firing, a summon keeps hunting.' },
      ],
      notes: [
        'An enemy Splice always carries Splice\'s own kit first, plus a handful of other elements, and rotates through them on a rhythm: about every 16 seconds on the easiest difficulty down to every 5.5 on Nightmare (±2.5s), plus one out-of-rhythm swap below 45% health.',
        'Anything that needs you to stay one element (a form, an aura, a held charge) ends the moment you press another element\'s key.',
      ],
    },
    {
      emoji: '💥',
      name: 'Quantum Instability',
      basics:
        '1 point per hit taken, whatever the hit was worth, capped at 50, and each point is 1% more damage '
        + 'taken, so at the cap everything hits you half again as hard. It sheds 1 point every 2 seconds, so a full '
        + '50 takes 100 seconds to clear on its own. A hit fully eaten by a shield charge, a damage absorber or flat '
        + 'reduction adds nothing.',
      effects: [
        { tag: 'debuff', label: 'Building it', detail: '1 point per hit taken, whatever the hit was worth, to a cap of 50.' },
        { tag: 'debuff', label: 'What it does', detail: 'One point is 1% more damage taken. At the 50 cap everything hits you 50% harder.' },
        { tag: 'utility', label: 'Shedding it', detail: '1 point every 2 seconds, so a full 50 takes 100 seconds to clear on its own.' },
        { tag: 'utility', label: 'What does not count', detail: 'A hit fully eaten by a shield charge, a damage absorber or flat reduction adds 0: the counter only sees damage that got through.' },
      ],
      notes: [
        'An enemy Splice pays exactly what you do.',
        'The status box hides itself at zero and turns red at 40.',
      ],
    },
  ],

  abilities: {
    'splice-slash': {
      basics:
        'Drag the mouse to draw a slash and let go: everyone the line crosses takes true damage. Inside your '
        + 'domination zone the cut runs right across the whole zone along the line you drew, and hits 1.5× as hard. '
        + 'A tap with no drag cuts from your body toward the mouse.',
      cast: 'Click, drag and release. The drag can start up to 340px from you (further out, it starts at the edge of that reach). Under 18px of drag counts as a tap.',
      effects: [
        { tag: 'damage', label: 'The cut', detail: '20 true damage to every enemy the line crosses (12px either side of it). 0.65s cooldown.' },
        { tag: 'area', label: 'Length', detail: 'Up to 240px, from where the drag started toward where it ended. A tap cuts from your body out to 70px past the cursor, still capped at 240px.' },
        { tag: 'damage', label: 'In the zone', detail: 'Cast in your domination zone, the line extends across the zone\'s full 190px-radius circle and deals 30 (1.5×).' },
      ],
      upgrade: {
        basics:
          'Third State, Splice\'s one shop upgrade. It does not change this slash: it lets the abilities on your '
          + 'loadout keys bring their own shop upgrades. Each slot gets an upgrade switch on Splice\'s customization '
          + 'page, which works whenever you own that element\'s upgrade for that key. It is filed under Click, which is '
          + 'why the other four Splice plates in the shop read COMING SOON.',
        effects: [
          { tag: 'utility', label: 'Per-slot switches', detail: 'Each of the 5 loadout slots gets an upgrade switch on the customization page.' },
          { tag: 'utility', label: 'Owned upgrades only', detail: 'A switch works only when you own that element\'s own upgrade for that key; otherwise the slot stays base.' },
          { tag: 'cost', label: 'The price', detail: '2000 shards, filed under the Click slot.' },
        ],
      },
    },
    'splice-domination': {
      basics:
        'Mark a large green circle of domination at your mouse. While you stand in it you deal more damage, move '
        + 'faster and every Splice ability is stronger, and a dodge with your mouse inside it too teleports you to '
        + 'the mouse. Casting again moves the circle.',
      cast: 'E, placed at the cursor. Recast to move it; the old one fades.',
      effects: [
        { tag: 'area', label: 'The zone', detail: 'A 190px-radius circle. It stays until you move it.' },
        { tag: 'buff', label: 'Domination', detail: 'While you stand inside: 20% more damage dealt and 10% faster movement.' },
        { tag: 'movement', label: 'Teleport dodge', detail: 'Dodge while you and your mouse are both inside the zone and you teleport straight to the mouse.' },
        { tag: 'buff', label: 'Bigger cuts', detail: 'Splice cuts across the whole zone for 1.5×, Area Divide cuts reach 460px, Graft takes the whole zone, and Death by a Million Cuts fills it.' },
      ],
      notes: [
        '6s cooldown.',
        'The 20% damage bonus does not raise true damage (Splice\'s slash and Graft\'s cut); those get their zone bonus from the 1.5× cut instead.',
      ],
    },
    'splice-divide': {
      basics:
        'Make up to 4 cuts by dragging. If they close a shape, that piece of the floor is lifted into the sky: click '
        + 'it, then click where it should fall, and it slams down for area damage that grows with its size. Cuts that '
        + 'close nothing stay on the ground and hurt foes who cross them. In your domination zone the cuts are far '
        + 'longer, and the lifted piece tears up every enemy summon or building on it, each one making the slam '
        + 'stronger.',
      cast: 'R opens a 7s window; drag up to 4 cuts. The window ends at the 4th cut or when time runs out.',
      effects: [
        { tag: 'area', label: 'Cuts', detail: 'Each cut is 40px to 240px long, or up to 460px when it starts inside your domination zone.' },
        { tag: 'summon', label: 'Lifted floor', detail: 'If 3 or 4 cuts close a shape (at least 1800px² of floor), the largest one lifts 70px up and hovers for up to 8s. Click it to pick it up, click again to drop it. Left alone, it falls back where it was.' },
        { tag: 'damage', label: 'The slam', detail: '22 + 0.28 per px of the piece\'s radius, +10 per torn-up summon, to a cap of 95, on every enemy within the piece\'s radius (55px to 180px) of where it lands. It falls in 0.38s.' },
        { tag: 'damage', label: 'Torn up', detail: 'If the piece is cut out with its middle inside your zone, every enemy summon or building on it is destroyed and adds +10 to the slam.' },
        { tag: 'dot', label: 'Floor cuts', detail: 'Cuts that close nothing stay on the floor for 6s: 7 damage to a foe on one, at most every 0.6s.' },
      ],
      notes: [
        '14s cooldown. The piece leaves a dark pit where it was cut out.',
      ],
    },
    'splice-graft': {
      basics:
        'Cut a slash at your mouse. Every enemy summon, turret or building it touches is grafted onto your side and '
        + 'fights for you from then on. Your own summons that it touches are grafted too, gaining health and damage, '
        + 'up to twice each. Standing in your domination zone, it grafts everything inside the whole zone at once.',
      cast: 'F, centred on the cursor and laid square to your aim.',
      effects: [
        { tag: 'damage', label: 'The cut', detail: 'A 150px slash for 10 true damage to enemies it crosses.' },
        { tag: 'summon', label: 'Turncoat', detail: 'Enemy summons, turrets and buildings within 95px change sides and fight for you for the rest of their lives.' },
        { tag: 'buff', label: 'Graft your own', detail: 'Your own summons within 95px gain ×1.5 health and +30% damage per graft, up to 2 grafts each (×1.6 damage at 2).' },
        { tag: 'area', label: 'Whole zone', detail: 'Cast while you stand in your zone: the cut runs the zone\'s diameter and every summon within its 190px radius is grafted.' },
      ],
      notes: [
        '14s cooldown.',
      ],
    },
    'splice-cuts': {
      basics:
        'For 5 seconds a storm of slashes fills the area around you, cutting every enemy inside it over and over. '
        + 'You move slowly, but your dodge teleports you toward the mouse. Cast inside your domination zone, the storm '
        + 'fills the entire zone instead.',
      cast: 'Q. Charged ultimate.',
      effects: [
        { tag: 'dot', label: 'The storm', detail: '40 damage per second (8 every 0.2s) to every enemy inside, for 5s: up to 200 in all.' },
        { tag: 'area', label: 'Around you', detail: 'A 150px-radius circle that moves with you.' },
        { tag: 'area', label: 'In the zone', detail: 'Cast inside your domination zone, the storm fills the zone\'s 190px-radius circle and stays there.' },
        { tag: 'cost', label: 'Slowed', detail: 'You move at 35% speed while the storm lasts.' },
        { tag: 'movement', label: 'Teleport dodge', detail: 'Your dodge teleports you up to 320px toward the mouse while the storm lasts.' },
      ],
    },
  },

  mastery: {
    'borrowed-passive': {
      basics:
        'Always on, no key. One mastery passive from any entangled element whose mastery you have '
        + 'completed, picked on the customization page, rides along on every loadout, exactly as '
        + 'it would on its own element: Fire\'s Burning Body, Air\'s dodge, Earth\'s Unbreakable.',
      effects: [
        { tag: 'buff', label: 'One passive', detail: 'Exactly 1 element\'s mastery passive, chosen from entangled elements whose mastery is complete. It is always on, whichever ability you are using.' },
        { tag: 'utility', label: 'Not that element\'s bindable', detail: 'Only the passive half comes along. The element\'s mastery ability is a separate pick: the sixth key.' },
      ],
      notes: [
        'The element lending the passive does not need to sit on any of the five keys.',
      ],
    },
    'sixth-slot': {
      basics:
        'A sixth key, G. It carries any mastery ability from any entangled element whose mastery you '
        + 'have completed. Pressing G makes you that element for the cast, the way the loadout slots do, and '
        + 'the ability keeps its own cooldown and its own rules.',
      cast: 'Press G. The arena hands the lending kit the G key in place of the key its ability is normally bound over (F where allowed, else R, else Q).',
      effects: [
        { tag: 'utility', label: 'Any mastery ability', detail: 'Every bindable enhancement of every entangled, mastered element is on offer, 1 at a time.' },
        { tag: 'utility', label: 'Its own key', detail: 'The five slots keep their base abilities. If the lending element also sits on the key the ability binds over, that key still casts the base ability and G casts the mastery one.' },
        { tag: 'buff', label: 'Mastered while live', detail: 'The lending element counts as mastered while it is the element you reached through G, so its passive is on for that stretch.' },
      ],
    },
    'alternate-collapse': {
      basics:
        'Your loadout\'s Q slot can be switched to its element\'s alternate ultimate, when that element has one '
        + 'unlocked. A toggle on the customization page, read each fight.',
      effects: [
        { tag: 'utility', label: 'Alternate Q', detail: 'The loadout Q slot casts the element\'s alternate ultimate in place of its base 1. Needs the alternate unlocked on that element.' },
      ],
    },
  },
};

export default quantum;
