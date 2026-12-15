/**
 * Atom's three sizes and what each slot is called in each — the tray (AtomKit relabels it live),
 * the info panel's variant list and the codex all read this one table. Ids: `atom-click`,
 * `atom-cut`, `atom-r`, `atom-f`, `atom-q`.
 */
export type AtomTier = 'small' | 'medium' | 'large';


export const ATOM_TEXT: Record<AtomTier, Record<string, { name: string; description: string }>> = {
  small: {
    'atom-click': { name: 'Dash Cut', description: 'Dash forward, cutting everyone you pass, then slash in front of you.' },
    'atom-cut': { name: 'Cut Down', description: 'Shrink to half your size, shedding chunks of yourself that fly off and hit enemies.' },
    'atom-r': { name: 'Muscle Tear', description: 'Dash forward; whoever you hit is shredded by slashes from every side and some of their health turns frail (blood red): it takes 50% more damage.' },
    'atom-f': { name: 'Atom Slip', description: 'For 4s become tiny: the camera dives in on you and the rest of the game slows right down.' },
    'atom-q': { name: 'Invade', description: 'Jump inside an enemy. Cut their heart and blood vessels; sever every vessel for a huge payout. Standing in the heart makes all their health frail. They shake you out by moving.' },
  },
  medium: {
    'atom-click': { name: 'Electron Shells', description: 'Add an electron to your shells (2, 8, 18 — like a real atom). An electron that touches an enemy hits them and is used up.' },
    'atom-cut': { name: 'Cut Down', description: 'Shrink to half your size, shedding chunks of yourself that fly off and hit enemies.' },
    'atom-r': { name: 'Bond', description: 'Bond a new atom to you (and any dropped atom nearby). It orbits you, rams with its nucleus and blows when out of electrons. Small = single bond, medium = double, large = triple. You hold as many bonds as electrons in your outer shell.' },
    'atom-f': { name: 'Fluorine Drain', description: 'Dash forward. Each enemy hit gives you 3 electrons and turns Unstable: they take more damage and your electrons home in on them. Your electrons and bonds spin twice as fast for a while.' },
    'atom-q': { name: 'Atomic Split', description: 'A laser splits you in half: it cuts across the arena and you explode. Your other half copies your attacks. Recast to recombine.' },
  },
  large: {
    'atom-click': { name: 'Slam', description: 'Slam the ground, hitting everyone around you.' },
    'atom-cut': { name: 'Cut Down', description: 'Shrink to half your size, shedding chunks of yourself that fly off and hit enemies.' },
    'atom-r': { name: 'Clobber', description: 'Smack forward: whoever you hit is stunned, slowed and swollen to a much bigger hitbox for a while.' },
    'atom-f': { name: 'Consume', description: 'Bite in front of you and swallow whoever you catch. Inside your stomach acid eats at them; their attacks on you do only 20%. You spit them out after a few seconds.' },
    'atom-q': { name: 'Super-Size Me', description: 'Rise into the middle of the arena and grow until you fill it, smashing everyone into the walls for big damage and a long stun.' },
  },
};
