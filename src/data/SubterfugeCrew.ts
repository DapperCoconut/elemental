/**
 * Who can be put on Subterfuge's payroll, as the player reads it: one card each in the book of mobsters
 * (`src/ui/CrewBook.ts`), which the arena opens off the Rolodex and the codex shows as its own tab.
 * The numbers themselves are in `SubterfugeKit`; change both together.
 */
export interface MobsterRank { name: string; text: string }
export interface Mobster {
  type: 'thug' | 'enforcer' | 'sniper' | 'medic';
  name: string;
  /** What he is for, in one line. */
  role: string;
  cost: number;
  /** Hired with a money bar: needs the Rolodex (R+). */
  rolodex: boolean;
  stats: Array<[label: string, value: string]>;
  about: string;
  /** Ranks 1–3: one bribe each with Hardened Criminals (F+), or a heist's cut. */
  ranks: [MobsterRank, MobsterRank, MobsterRank];
  /** What rank 3 puts for sale over his head. */
  favour: { name: string; cost: number; text: string };
}

export const MOBSTERS: Mobster[] = [
  {
    type: 'thug', name: 'Thug', role: 'Steady fire', cost: 1, rolodex: false,
    stats: [['Damage', '1 a bullet'], ['Fires', 'every 0.14s'], ['Drum', '25 rounds'], ['Reload', '5s'], ['Reach', '560px']],
    about: 'A Tommy gun and nowhere to be. His bullets are real ones: they fly until they hit something.',
    ranks: [
      { name: 'More Gun', text: 'Fires every 0.1s, and in a tighter cone.' },
      { name: 'Active Reload', text: 'Throws a grenade for 10 each time he reloads.' },
      { name: 'Suppressing Fire', text: 'A 40-round drum, and whoever he hits takes 15% more damage for 2s.' },
    ],
    favour: { name: 'Reload', cost: 1, text: 'Skip his reload.' },
  },
  {
    type: 'enforcer', name: 'Enforcer', role: 'Close range, and cover', cost: 2, rolodex: true,
    stats: [['Damage', '5 pellets of 2'], ['Fires', 'every 0.9s'], ['Shells', '5'], ['Reload', '4s'], ['Reach', '230px']],
    about: 'A shotgun and a shield. Hits never cost him any loyalty.',
    ranks: [
      { name: 'Pump Action', text: 'Fires every 0.6s.' },
      { name: 'Juggernaut', text: 'Reaches 330px, and his loyalty runs out 25% slower.' },
      { name: 'Protector', text: 'Pellets hit for 3, and his shield covers the recruits near him.' },
    ],
    favour: { name: 'Helicopter', cost: 1, text: 'Move one recruit: click him, then the spot.' },
  },
  {
    type: 'sniper', name: 'Sniper', role: 'One big hit, any distance', cost: 2, rolodex: true,
    stats: [['Damage', '14'], ['Fires', 'every 3.5s'], ['Reach', 'the whole arena']],
    about: 'He never has to reload, and nowhere is out of his reach.',
    ranks: [
      { name: 'High Caliber', text: 'Hits for 18, plus 4 that nothing can block.' },
      { name: 'Professional', text: 'Fires every 2.4s, and the round goes through everyone in line.' },
      { name: 'Bounty Hunter', text: 'Hits for 24, and one shot in four is a headshot for double.' },
    ],
    favour: { name: 'Air strike', cost: 1, text: 'Ten bombs in 5s, aimed by the daggers you have planted.' },
  },
  {
    type: 'medic', name: 'Medic', role: 'Heals you', cost: 2, rolodex: true,
    stats: [['Damage', '1'], ['Fires', 'every 0.9s'], ['Heals', '2 a second'], ['Care', 'within 150px'], ['Reach', '420px']],
    about: 'Stand near him to be healed. Recruits near him lose loyalty 15% slower.',
    ranks: [
      { name: 'More Supplies', text: 'Heals 3 a second, and his shots hit for 2.' },
      { name: 'Triage', text: 'Heals faster the lower you are, and recruits near him lose loyalty 30% slower.' },
      { name: 'Savior', text: 'You move 20% faster while he heals you.' },
    ],
    favour: { name: 'Halo', cost: 2, text: 'Nothing can hurt you for 5s.' },
  },
];
