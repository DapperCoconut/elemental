import { ElementCodex } from '../AbilityCodex';

/**
 * Atom — a fighter who is an atom: it dials its own size, keeps electrons in orbit, sets loose atoms
 * bouncing about the arena, and climbs inside its enemies.
 *
 * Numbers come from the constants at the top of `kits/AtomKit.ts`. No upgrades, mastery or perks yet.
 */
const atom: ElementCodex = {
  identity:
    'A fighter who is an atom: a glowing electron cloud round a knot of protons and neutrons. It changes its '
    + 'own size at will, keeps electrons racing round it, sets loose atoms bouncing about the arena, and can '
    + 'shrink small enough to climb right inside an enemy.',

  passives: [
    {
      emoji: '⚛️',
      name: 'Atomic Manipulation',
      basics:
        'Scroll the mouse wheel (or hold ↑/↓) to change your size. Bigger makes your electrons hit harder and '
        + 'orbit tighter, and makes you a bigger target; smaller makes them weaker with a wider orbit, and you '
        + 'much harder to hit.',
      effects: [
        { tag: 'buff', label: 'Size', detail: 'From 0.35× to 1.5×, 0.1× a wheel notch. Your hitbox grows and shrinks with you.' },
      ],
    },
  ],

  abilities: {
    'atom-electron': {
      basics:
        'Summon an electron that orbits you on tilted rings, the way electrons orbit an atom. An electron that '
        + 'touches an enemy hits them and is used up.',
      cast: 'Click (hold to keep summoning). 8 at most from the click.',
      effects: [
        { tag: 'damage', label: 'Electron', detail: '3 damage at the smallest size up to 8 at the largest.' },
        { tag: 'summon', label: 'Orbit', detail: 'Tight when you are big, wide when you are small. Drained electrons can fill it to 12.' },
      ],
    },
    'atom-chaos': {
      basics:
        'Launch an atom with four electrons. It drifts and bounces about, and anyone can shove it. Its electrons '
        + 'hit enemies and are used up, and when the last is gone it collapses in a blast. A freshly launched atom '
        + 'that hits another atom sets both off in a bigger explosion.',
      cast: 'E, launched at the cursor. 4 of your atoms at most: a fifth collapses the oldest.',
      effects: [
        { tag: 'damage', label: 'Electrons', detail: '6 damage each; one enemy can strip one off an atom every 0.3s.' },
        { tag: 'damage', label: 'Collapse', detail: '14 damage in 80px when it runs out of electrons, or after 15s.' },
        { tag: 'damage', label: 'Clash', detail: '24 damage in 100px when a launched atom meets another within 1.4s of launch.' },
      ],
    },
    'atom-fluorine': {
      basics:
        'Pull out a fluorine atom and rip one electron off every atom in a cone in front of you — yours or '
        + 'theirs — and out of every enemy in it. The electrons fly to you and join your orbit. An atom drained '
        + 'bare blows up for you.',
      cast: 'R, aimed at the cursor.',
      effects: [
        { tag: 'resource', label: 'Drain', detail: '340px cone. One electron from each atom and each enemy in it.' },
        { tag: 'damage', label: 'Torn loose', detail: '4 damage to each enemy in the cone. Another Atom loses one of its orbiting electrons.' },
      ],
    },
    'atom-bond': {
      basics:
        'Bond the nearest atom in reach to you. It swings round you, smashing into enemies, until the bond breaks '
        + 'or the atom runs out of electrons and explodes. Bonding an enemy\'s atom makes it yours.',
      cast: 'F. Needs an atom within 300px.',
      effects: [
        { tag: 'damage', label: 'Smash', detail: '10 damage, each enemy at most every 0.55s. Its electrons still strike too.' },
        { tag: 'shield', label: 'Bond', detail: '45 hp. Each smash costs 12; enemy area attacks on the atom wear it too.' },
      ],
    },
    'atom-intrusion': {
      basics:
        'Shrink down and jump into an enemy. For 8 seconds you are inside their body, washed in their colour, '
        + 'among their atoms — and nothing can hit you. Steal electrons and bare atoms to hurt them now; throw '
        + 'stolen electrons to blow their atoms up, and every explosion hits them at once when you leave.',
      cast: 'Q, at the enemy nearest the cursor within 380px. Inside: WASD to move, click to throw. Charged ultimate.',
      effects: [
        { tag: 'damage', label: 'Steal', detail: '2 damage an electron, 5 a bare atom. You carry up to 10 electrons.' },
        { tag: 'damage', label: 'Explosion', detail: '+8 banked damage per atom blown; the blast runs on to atoms within 85px.' },
        { tag: 'control', label: 'Inside', detail: '8s. You cannot be hit, and come out beside them.' },
      ],
    },
  },
};

export default atom;
