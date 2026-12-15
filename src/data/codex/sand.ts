import { ElementCodex } from '../AbilityCodex';

/**
 * Time (element id `sand`) — revamped 2026-12-14 into an element that evolves through eleven eras.
 *
 * Verified against `src/elements/sand.ts`, `kits/TimeKit.ts`, `kits/TimeArsenal.ts`,
 * `data/TimeEras.ts` and Time Mastery in `data/Mastery.ts`. Numbers here are the ones the kit applies.
 */
const sand: ElementCodex = {
  identity:
    'An element that grows up. Time starts as a tribesman with a spear and, one era at a time, '
    + 'becomes a farmer, a wizard, a viking, a legionary, a ninja, an inventor, a gunslinger, a '
    + 'soldier, a drone operator and a laser trooper — every point of damage you deal counts toward '
    + 'the next, and what you reach is kept. Under every era runs the same clockwork: bubbles that '
    + 'slow the enemy or haste you, an Anomaly that rewinds and poisons, and a Full Stop that '
    + 'detonates every bubble on the field.',

  passives: [
    {
      emoji: '⏱️',
      name: 'Evolution',
      basics:
        'Damage you deal as Time is banked between battles and unlocks the next era: Farmer at 300, '
        + 'Medieval at 800, Viking at 1,550, Roman at 2,550, Dynasty at 3,850, Renaissance at 5,450, '
        + 'Cowboy at 7,450, World War at 9,850, Modern at 12,550 and Future at 15,550 total damage. '
        + 'A new era switches you into it; Space steps through every era you have reached (0.6s '
        + 'apart, not while a heavy attack or a smoke bomb is running). The era changes your colour, '
        + 'your headwear, your Click and your E. The status tray shows the era and the progress to the next.',
      effects: [
        { tag: 'resource', label: 'Banked damage', detail: 'Every point of damage dealt as Time, in any mode, counts toward the next era and is saved every 2 seconds.' },
        { tag: 'utility', label: 'Era thresholds', detail: '300, 500, 750, 1000, 1300, 1600, 2000, 2400, 2700 and 3000 more damage for each of the ten eras after Tribal — 15,550 in all.' },
        { tag: 'utility', label: 'Swapping', detail: 'Space cycles through the eras you have reached, at most once every 0.6 seconds. Space is no longer a dodge for Time.' },
      ],
      notes: ['Bots pick a random era up to Viking on the easiest difficulty and up to Future on the hardest.'],
    },
    {
      emoji: '☠️',
      name: 'Time Toxin',
      basics:
        'A damage-over-time that grows: 2 damage on the first tick, then 1 more on every tick after '
        + '(2, 3, 4, 5, 6… — 20 over a basic 5-second dose). It ticks twice as often while the victim '
        + 'stands in one of your yellow bubbles, and its duration drains 3x as fast while they stand '
        + 'in one of your blue ones. A purple laser mark stops the duration from draining; a red one '
        + 'does the same and makes every tick hit 50% harder.',
      effects: [
        { tag: 'damage', label: 'Escalating ticks', detail: '2 damage, then +1 per tick: a 5s dose at 1 tick/s is 2+3+4+5+6 = 20.' },
        { tag: 'buff', label: 'Yellow bubble', detail: 'Ticks come twice as often (the duration is unchanged), so the damage climbs twice as fast.' },
        { tag: 'cost', label: 'Blue bubble', detail: 'The duration drains 3x as fast.' },
        { tag: 'buff', label: 'Laser marks', detail: 'Purple (Future click, 5s): the duration does not drain. Red (Future grenade field): no drain and ×1.5 damage per tick.' },
      ],
    },
  ],

  abilities: {
    'time-strike': {
      basics:
        'Your era\'s weapon. Tribal: a spear to the cursor, 8 to anyone it passes through and 24 if it '
        + 'lands inside them (0.55s). Farmer: a scythe thrown to the cursor that spins in place for 5 '
        + 'every 0.25s in 46px; click again to call it back (8 to anyone on the way). Medieval: two '
        + 'helix bolts of 9 that hex for 4s and grow every bubble of yours they pass by 12px (0.45s). '
        + 'Viking: hold to charge a hammer sweep (86px, 10→28 damage, 0.4→1.4s stun). Roman: a spear '
        + 'thrust (8, or 20 at the tip, 0.5s), with a scutum that blocks 3 shots from the front '
        + '(back after 10s) and a galea that soaks 3 from anywhere (back after 15s). Dynasty: three '
        + 'shuriken, 6 / 9 / 13 — each only grows if the one before it hit (0.7s). Renaissance: a '
        + 'lightning bolt (14, 380px) that chains to 3 more targets within 170px at 70% each — your '
        + 'tank included. Cowboy: each click on a foe is 10 focus; at 50 the rifle fires for 34. Focus '
        + 'fades 20/s while the cursor is off them (a third as fast while they stand in blue). Click a '
        + 'bubble 5 times to pop it into an aura. World War: a 0.9s spin-up (0.45s in yellow), then 14 '
        + 'rounds of 3.5 with wide spread; you move at 55% and cannot use E/R/F/Q while it runs. '
        + 'Modern: your drone shoots 4-damage rounds at anything in its 60° cone within 300px; click to '
        + 'park it at the cursor; within 90px of it you take 25% less damage. Future: 3 charges, one back '
        + 'every 3s, each a 16-damage laser that marks purple for 5s.',
      cast: 'Click, aimed at the cursor (Viking: hold and release).',
      effects: [
        { tag: 'damage', label: 'Tribal spear', detail: '8 passing through, 24 if it lands inside a body; 540px max.' },
        { tag: 'damage', label: 'Farmer scythe', detail: '5 every 0.25s within 46px while it spins; 8 to anyone it flies through.' },
        { tag: 'debuff', label: 'Medieval hex', detail: '9 per bolt; hexed for 4s, your bubbles hit them 1.6x harder. Your bubbles are 1.35x stronger in this era.' },
        { tag: 'control', label: 'Viking hammer', detail: '10 + 18 × charge damage, 0.4 + 1.0 × charge seconds of stun, full charge at 1.2s.' },
        { tag: 'shield', label: 'Roman guard', detail: 'Scutum: 3 frontal shots (10s to return). Galea: 3 shots from any side (15s to return).' },
        { tag: 'damage', label: 'Dynasty shuriken', detail: '6, then 9 if the first hit, then 13 if both hit.' },
        { tag: 'damage', label: 'Renaissance bolt', detail: '14, chaining 3 times within 170px at ×0.7 each.' },
        { tag: 'damage', label: 'Cowboy rifle', detail: '34 at 50 focus; 10 focus per click.' },
        { tag: 'damage', label: 'World War gun', detail: '14 rounds × 3.5 after a 0.9s spin-up; 55% speed and no other abilities while it runs.' },
        { tag: 'shield', label: 'Modern drone', detail: '4 per round every 0.35s; 25% damage reduction within 90px of it.' },
        { tag: 'debuff', label: 'Future laser', detail: '16 and a 5s purple mark; 3 charges, one back every 3s.' },
      ],
    },
    'time-bad-time': {
      basics:
        'Your era\'s heavy attack. Tribal: a slingshot cone of 9 rocks, 6 each (7s). Farmer: a red '
        + 'sweep 90px round the scythe (or you) for 4s, 6 every 0.3s, healing you half of it (9s). '
        + 'Medieval: your nearest bubble jumps to the cursor and you wear a small copy of it (8s). '
        + 'Viking: a crack that chases the cursor for 1.6s — 10 and a 0.8s stun each time it crosses '
        + 'a foe, and a 3s stun from the second crossing on (10s). Roman: roll 1.4s inside a 50 HP '
        + 'wooden horse that takes your hits; E again (or 3s parked) bursts out for 22 in 120px and a '
        + '0.25s spear for 4s (12s). Dynasty: vanish for 3s, then 3 shuriken orbit you for 6s, 5 per '
        + 'hit — twice as fast in yellow (12s). Renaissance: a 50 HP Da Vinci tank at the cursor for '
        + '15s that fires 8-damage cannonballs; shock it and it spins 3s, firing 8 at a time (14s). '
        + 'Cowboy: a keg that rolls until a wall or 25 focus, then 18 in 120px and 50 focus to all it '
        + 'hits — foes get shot, bubbles pop (9s). World War: a 0.45s wind-up, then a rocket (26) that '
        + 'carries its victim to the wall, 12 in 70px and a 1.8s stun there (12s). Modern: 8 drone '
        + 'rockets toward the cursor, 6 each (10s). Future: spend 2 charges on a grenade: 10 in 120px, '
        + 'then a 4s field that keeps a red mark on everyone in it (8s).',
      cast: 'E, aimed at the cursor. Roman: E again to burst out of the horse.',
      effects: [
        { tag: 'damage', label: 'Tribal slingshot', detail: '9 rocks × 6 in a 50° cone, 340px.' },
        { tag: 'heal', label: 'Farmer sweep', detail: '6 every 0.3s for 4s in 90px; heals half the damage dealt.' },
        { tag: 'utility', label: 'Medieval call', detail: 'Nearest bubble moves to the cursor; you gain a 72px aura of its colour for 6s. No bubble: refunded.' },
        { tag: 'control', label: 'Viking crack', detail: '10 + 0.8s stun per crossing, 3s stun from the second crossing.' },
        { tag: 'shield', label: 'Roman horse', detail: '50 HP soaked before you; burst 22 in 120px; 4s of 0.25s spear thrusts.' },
        { tag: 'utility', label: 'Dynasty smoke', detail: '3s invisible, then 3 orbiting shuriken for 6s at 5 per hit (0.4s per target).' },
        { tag: 'summon', label: 'Renaissance tank', detail: '50 HP, 15s; cannonball every 2.2s; shocked: 8 balls every 0.35s for 3s.' },
        { tag: 'damage', label: 'Cowboy keg', detail: '18 in 120px plus 50 focus to every foe and bubble it hits.' },
        { tag: 'control', label: 'World War rocket', detail: '26, carried to the wall, 12 in 70px and a 1.8s stun.' },
        { tag: 'damage', label: 'Modern rocket pod', detail: '8 × 6 with a small 40px splash.' },
        { tag: 'debuff', label: 'Future grenade', detail: 'Costs 2 charges; 10 in 120px; 4s red-mark field.' },
      ],
    },
    'time-bubble': {
      basics:
        'A 100px blue bubble at the cursor for 18 seconds, up to 3 (a 4th replaces the oldest). In '
        + 'blue, enemies move 50% slower, their cooldowns run at half speed and their shots crawl at a '
        + 'third of their speed. An Anomaly arc flips it yellow: then you move 50% faster in it, your '
        + 'cooldowns run 50% faster and your shots fly 3x as fast. 6s cooldown.',
      cast: 'R, placed at the cursor.',
      effects: [
        { tag: 'control', label: 'Blue', detail: 'Enemies inside: 50% slower, cooldowns at half speed, shots at 1/3 speed.' },
        { tag: 'buff', label: 'Yellow', detail: 'You inside: 50% faster, cooldowns 1.5x as fast, your shots 3x as fast.' },
        { tag: 'area', label: 'Size', detail: '100px radius, 18s, up to 3 at once. Medieval bolts grow them up to 160px.' },
      ],
    },
    'time-anomaly': {
      basics:
        'Hold F to gather an arc in your hand, release to throw it: 12 damage at 520 px/s over 440px, '
        + 'and whoever it hits is sent 2 seconds back along their own path. Bubbles of yours it touches '
        + 'flip blue ⇄ yellow and are knocked 70px forward. Held 2 seconds it sharpens into a cusp: 18 '
        + 'damage at 780 px/s over 580px, the same rewind, and 5 seconds of Time Toxin. A cusp that '
        + 'meets a bubble bursts it into a 72px aura around you for 6s — a yellow aura hastes you, your '
        + 'cooldowns and your shots; a blue one slows nearby enemies by 75% and their shots to a fifth. 5s cooldown.',
      cast: 'F, held and released toward the cursor.',
      effects: [
        { tag: 'damage', label: 'Arc', detail: '12 damage and a 2-second rewind; flips and knocks bubbles 70px.' },
        { tag: 'damage', label: 'Cusp', detail: 'After 2s of charge: 18 damage, the rewind and 5s of Time Toxin; bursts bubbles into an aura.' },
        { tag: 'buff', label: 'Aura', detail: '72px for 6s. Yellow: +50% speed, faster cooldowns, 3x shots. Blue: −75% enemy speed nearby, their shots ×0.2.' },
      ],
    },
    'time-full-stop': {
      basics:
        'Time stops for 8 seconds under a grey sky. The enemy is frozen — no moving, no abilities — and '
        + 'every shot of theirs hangs in the air. You keep acting, but nothing you do moves or lands '
        + 'until time resumes: your shots hang where you fired them and every hit is held. When it '
        + 'resumes, every held hit lands at once and every bubble of yours explodes for 15 in its '
        + 'radius: yellow ones leave Time Toxin ticking twice a second for 5s, blue ones a 10s dose at '
        + 'once a second. Toxin is paused while time is stopped.',
      cast: 'Q. An ultimate, paid for in charge.',
      effects: [
        { tag: 'control', label: 'Frozen', detail: '8 seconds: the enemy cannot move or act; their shots stop in the air.' },
        { tag: 'utility', label: 'Held hits', detail: 'Everything you do lands the moment time resumes.' },
        { tag: 'damage', label: 'Bubble blasts', detail: '15 in each bubble\'s radius. Yellow: toxin at 2 ticks/s for 5s. Blue: toxin at 1 tick/s for 10s.' },
      ],
      notes: ['Bubbles you place during the stop explode too — drop them on the frozen enemy.'],
    },
  },

  mastery: {
    'reputation-repair': {
      basics:
        'Always on, and it has no key. The kit keeps a running ledger of every hit you take; the '
        + 'moment more than 75 damage lands inside a two second window, the last three seconds are '
        + 'taken back. Your health returns to the figure it read three seconds ago and your body is put '
        + 'back where it stood, read from the kit\'s 100ms position history. A blue time bubble (80px) '
        + 'is left where you were hauled back from, so the ground you just lost is slowed behind you. 20 second recovery, and the tray shows the ledger filling '
        + 'toward 75 while it is charged.',
      cast: 'Passive, always on. It fires on the damage ledger — it cannot be aimed, held or triggered by choice.',
      effects: [
        { tag: 'heal', label: 'Health reverts', detail: 'Your HP is restored to the value recorded 3 seconds ago. It only ever heals — a rewind never takes health off you, even if you were lower then.' },
        { tag: 'utility', label: 'Position reverts', detail: 'You are placed at the position you occupied three seconds ago and your velocity is zeroed, read from the kit\'s 100ms position history.' },
        { tag: 'summon', label: 'A bubble in your wake', detail: 'A blue time bubble of 80px radius is left where you were hauled back from: 18 seconds of 50% slow on the enemy.' },
        { tag: 'utility', label: 'The trigger', detail: 'More than 75 damage inside a rolling 2 second window. Chip damage never trips it; one big exchange always does.' },
        { tag: 'cost', label: 'Availability', detail: '20 second recovery. The status tray shows the running 2-second total while it is charged and the recovery clock while it is spent,.' },
      ],
      notes: [
        'It fires on the ledger, not on your health, so it can trigger at full HP — and it is not a death save: a single hit larger than your remaining health kills you before the window ever sums.',
        'The rewind moves you, not them. Landing back three seconds ago usually means landing back in the position you were shooting comfortably from, which is the real payoff.',
        'The bubble is laid where you were hit, so a rewind out of a bad position leaves a slowing field on whoever pushed you into it — and it counts as one of your 3 bubbles for Full Stop.',
      ],
    },
    'time-bomb': {
      basics:
        'A bindable bomb that takes its slot over from Time\'s own ability, in three presses: throw, '
        + 'arm, detonate. It flies 430 px/s and sticks to anything within 26px, dying unspent after '
        + '560px. Once stuck it ripens from 10 damage to 50 over 30 seconds, drawn live in the '
        + 'victim\'s status tray, and detonates for a 72px blast centred on their body. Arming closes a '
        + 'ring from 130px onto the 13px casing over 1.4 seconds; detonating while the ring is within '
        + '12px of the casing is ×1.5, so a ripe bomb on the beat is 75. Left alone the ring lands and '
        + 'the bomb goes off by itself for normal damage — waiting costs the bonus, not the bomb. 14s '
        + 'cooldown from the throw, one bomb per side, and while yours is live the bound key belongs to '
        + 'the bomb.',
      cast:
        'Bindable to R, F or Q, and it takes that slot over from Time\'s own ability. Three presses: '
        + 'throw, arm, detonate.',
      effects: [
        { tag: 'damage', label: 'Ripening', detail: '10 damage the moment it sticks, climbing linearly to 50 damage after 30 seconds on the victim. The number is drawn live in their status tray.' },
        { tag: 'area', label: 'Blast', detail: '72px radius, centred on the casing — which is riding their body, so it is centred on them.' },
        { tag: 'buff', label: 'On the beat', detail: '×1.5 damage if the third press lands while the closing ring is within 12px of the casing. A ripe bomb detonated on the beat is 75 damage.' },
        { tag: 'utility', label: 'The throw', detail: '430 px/s, sticking to anything it passes within 26px of. It dies unspent after 560px of travel.' },
        { tag: 'utility', label: 'Arming', detail: 'The ring starts at 130px and closes onto the 13px casing over 1.4 seconds. Left alone it lands and the bomb goes off by itself for normal damage — waiting costs you the bonus, not the bomb.' },
        { tag: 'utility', label: 'Availability', detail: '14 second cooldown, counted from the throw. A bomb left to ripen for half a minute is free.' },
        { tag: 'cost', label: 'One at a time', detail: 'One bomb per side. While yours is live the bound key is the bomb\'s and cannot cast the ability it replaced.' },
      ],
      notes: [
        'The bomb dies with its victim. Killing somebody wearing a ripe bomb wastes it.',
        'A bomb still in flight ignores presses entirely — the arm press only registers once it has stuck.',
        'The cooldown bar for the bound slot reads full for as long as a bomb is live, because the next press is an arm or a detonation rather than a new throw.',
      ],
    },
  },
};

export default sand;
