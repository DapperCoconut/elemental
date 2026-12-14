import { ElementCodex } from '../AbilityCodex';

/**
 * Forsake — a horned hell-knight who digs the arena down to hell.
 *
 * Numbers come from the constants at the top of `kits/ForsakeKit.ts` and `kits/ForsakeHell.ts`.
 * No upgrades, mastery or perks yet.
 */
const forsake: ElementCodex = {
  identity:
    'A knight in black infernal armour with curled goat horns and a huge dark drill. With Forsake in the match the whole '
    + 'arena floor can be dug, nine levels down toward hell, and the deeper his enemies stand the more the weight of the '
    + 'earth crushes them. At the end, he opens a hole to hell itself.',

  passives: [
    {
      emoji: '🕳️',
      name: 'Core of Hell',
      basics:
        'The arena floor breaks. Drilling and blasts dig it out a tile at a time, down through nine levels of redder and '
        + 'darker rock. Enemies standing in the deep are under pressure: slower, and their attacks are weaker. Some rock has '
        + 'ore in it at some depth; dig through it for a damage boost that lasts the rest of the match.',
      effects: [
        { tag: 'debuff', label: 'Pressure', detail: 'None at depth 1, up to 35% slower and 25% less damage at depth 9.' },
        { tag: 'buff', label: 'Ore', detail: '+6% damage per seam dug through, up to +30%.' },
        { tag: 'utility', label: 'Depth', detail: 'The deepest you have dug decides which circle of hell your Q opens onto.' },
      ],
    },
  ],

  abilities: {
    'forsake-drill': {
      basics:
        'Hold to rev the drill, let go to drill whatever is in front of you with constant damage. The longer you rev, the '
        + 'longer it drills. While it drills, the ground under you gives way. A revving or drilling drill can bat your own '
        + 'dynamite toward the cursor.',
      cast: 'Hold Click to rev (full at 1.2s), release to drill. 0.35s after the drilling stops.',
      effects: [
        { tag: 'damage', label: 'Drill', detail: '3 every 0.12s within 58px in front of you, for 0.4–2.5s by rev.' },
        { tag: 'area', label: 'Dig', detail: 'Digs the floor under you, about 1.6 levels a second.' },
        { tag: 'movement', label: 'Weight', detail: '80% move speed revving, 70% drilling.' },
      ],
    },
    'forsake-dynamite': {
      basics:
        'Throw a stick of dynamite straight up. It falls back down a little way toward the cursor and explodes, blasting a '
        + 'hole in the floor. Hit it with your revving drill on the way down and it flies off toward the cursor, exploding '
        + 'on the first enemy it reaches with a bigger blast. Each extra hit charges it more.',
      cast: 'E. 6s cooldown. Thrown while Predestination\'s rail is being drawn, it loads the cart instead.',
      effects: [
        { tag: 'damage', label: 'Blast', detail: '16 in an 85px radius, digging deep.' },
        { tag: 'damage', label: 'Batted', detail: '×1.6 damage, dig and +30% radius per hit (up to ×2.2). Flies up to 460px.' },
      ],
    },
    'forsake-predestination': {
      basics:
        'For 2 seconds a minecart rail is laid along your mouse. Then a minecart races along it. Enemies it hits are smashed '
        + 'and carried along to the end of the track. Throw dynamite while the rail is being drawn and the cart is loaded: '
        + 'it explodes all along the way and blows up hugely at the end. Every blast digs the floor.',
      cast: 'R. 11s cooldown. You can still walk while the rail goes down.',
      effects: [
        { tag: 'damage', label: 'Smash', detail: '10, and the enemy rides in the cart to the end.' },
        { tag: 'damage', label: 'Crash', detail: '8 in 55px at the end of the track.' },
        { tag: 'damage', label: 'Loaded', detail: '5 in 55px every 0.35s on the way (half to passengers), 24 in 125px at the end.' },
      ],
    },
    'forsake-crawl': {
      basics:
        'Hellfire hands claw up out of the deepest ground near the enemy and lunge for them. A hand that catches them holds '
        + 'them, burns them, drags them down into the deep, and doubles the pressure on them for a while. Every attack the '
        + 'enemy misses you with is a sin: your eyes glow redder, and every three sins add a hand. With nothing dug, the '
        + 'hands come up out of the enemy\'s own ground, weaker. While your Q\'s hole is open, they reach out of its rim '
        + 'and drag the enemy in.',
      cast: 'F. 10s cooldown.',
      effects: [
        { tag: 'summon', label: 'Hands', detail: '2, +1 per 3 sins, up to 7. Each lunges after 0.32s; dodge the ring.' },
        { tag: 'control', label: 'Grip', detail: 'Held 1.8s, dragged toward the hand, 6 damage a second.' },
        { tag: 'debuff', label: 'Sinner', detail: 'Pressure doubled for 4s.' },
        { tag: 'resource', label: 'Sins', detail: 'Up to 15. One fades every 2.5s with no new miss.' },
      ],
    },
    'forsake-own-making': {
      basics:
        'Leap into the air over the middle of the arena and slam down, tearing open a hole that goes all the way to hell. '
        + 'An enemy who touches it falls into the deepest circle of Dante\'s hell you have dug down to, and has to fight off '
        + 'sinners while the circle punishes them: Limbo\'s fog, Lust\'s wind, Gluttony\'s muck, Greed\'s boulders, Wrath\'s '
        + 'raging sinners, Heresy\'s burning tombs, Violence\'s river of blood and arrows, Fraud\'s reversed steps, '
        + 'Treachery\'s ice. They climb out after a while and the hole closes, but the middle of the arena stays dug out.',
      cast: 'Q (ultimate, charged by damage).',
      effects: [
        { tag: 'damage', label: 'Slam', detail: '25 within 140px of the middle.' },
        { tag: 'area', label: 'Hole', detail: '100px, open 10s or until the one inside climbs out. Leaves the middle dug to depth 5.' },
        { tag: 'control', label: 'Hell', detail: '8s in the circle. Move with WASD, click to strike sinners.' },
        { tag: 'damage', label: 'Sinners', detail: '3 a touch (more in Wrath), plus the circle\'s own hazards.' },
      ],
    },
  },
};

export default forsake;
