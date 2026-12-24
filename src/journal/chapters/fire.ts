import type { Chapter } from '../JournalContent';

const fire: Chapter = {
  title: 'Fire',
  pages: [
    {
      heading: 'Fire',
      intro: 'All attack and no guard. It burns itself nearly as often as it burns me. Keep moving, and never stand where it has just been.',
      entries: [
        { id: 'fire:fireball', kind: 'ability', ref: 'fireball', name: 'Fireball', key: 'Click', note: 'Straight and quick. Held down, it turns into a flamethrower with short reach.' },
        { id: 'fire:flame-dash', kind: 'ability', ref: 'flame-dash', name: 'Flame Dash', key: 'E', note: 'The blast is where it leaves from, not where it lands.' },
      ],
    },
    {
      entries: [
        { id: 'fire:pressure-bomb', kind: 'ability', ref: 'pressure-bomb', name: 'Pressure Bomb', key: 'R', note: 'The ground goes red, then a second and a half later it blows.' },
        { id: 'fire:flame-body', kind: 'ability', ref: 'flame-body', name: 'Flame Body', key: 'F', note: 'Twice as fast, but it burns its own health until it stops.' },
        { id: 'fire:flame-nuke', kind: 'ability', ref: 'flame-nuke', name: 'Flame Nuke', key: 'Q', note: 'Stands still for two seconds. Use them to run.' },
      ],
    },
    {
      heading: 'Upgrades',
      intro: 'The same five tricks from somebody who has spent shards on them. All five are worse to be near.',
      entries: [
        { id: 'fire:up-click', kind: 'upgrade', ref: 'click', name: 'Flameshredder', key: 'Click', note: 'What it hits stays on fire for three seconds.' },
        { id: 'fire:up-e', kind: 'upgrade', ref: 'e', name: 'Propulsion', key: 'E', note: 'Small blasts all along the dash. Do not chase it in a straight line.' },
      ],
    },
    {
      entries: [
        { id: 'fire:up-r', kind: 'upgrade', ref: 'r', name: 'Cluster Bomb', key: 'R', note: 'The bomb throws six more. Wait for all of them.' },
        { id: 'fire:up-f', kind: 'upgrade', ref: 'f', name: 'Flame Affinity', key: 'F', note: 'No more burning itself. It hits twice as hard, and is hit twice as hard.' },
        { id: 'fire:up-q', kind: 'upgrade', ref: 'q', name: 'Flame Charge', key: 'F, then Q', note: 'A nuke left on the ground with a three second fuse. It burns whoever set it, too.' },
      ],
    },
    {
      heading: 'Mastery',
      intro: 'Only the ones who have lived in it for years can do these.',
      entries: [
        { id: 'fire:burning-body', kind: 'mastery', ref: 'burning-body', name: 'Blazing Blasts', key: 'Always on', note: 'Hurt something enough in one second and it throws bombs of its own.' },
        { id: 'fire:heatwave', kind: 'mastery', ref: 'heatwave', name: 'Heatwave', key: 'R, F or Q', note: 'Does no harm by itself. The next hit is the one to fear.' },
      ],
    },
    {
      heading: 'Combos',
      intro: 'Things I only believed once I had done them myself.',
      entries: [
        {
          id: 'fire:one-two', kind: 'combo', ref: '', name: 'One, Two', key: 'R, then E', note: 'Plant the bomb on them, then dash away from beside them as it blows.',
          hint: 'A bomb takes a while to go off. What if you were leaving, just then?',
          detail: {
            basics: 'Catch the same enemy with a Pressure Bomb and the blast Flame Dash leaves behind, inside one second.',
            effects: [
              { tag: 'damage', label: 'Together', detail: '32 from the bomb and 18 from the dash: 50 damage.' },
              { tag: 'utility', label: 'With mastery', detail: '50 inside one second is exactly what sets off Blazing Blasts, so three bomblets follow.' },
              { tag: 'utility', label: 'Timing', detail: 'The bomb blows 1.5s after it is planted. Dash from within 90px of them.' },
            ],
          },
        },
        {
          id: 'fire:furnace', kind: 'combo', ref: '', name: 'Furnace', key: 'F, then hold Click', note: 'Flame Affinity lit, and the flamethrower held on them for a full second.',
          hint: 'Flame Affinity makes your flames twice as hot. Get close, and do not let go.',
          detail: {
            basics: 'Keep the flamethrower on one enemy for a second while Flame Affinity is lit.',
            effects: [
              { tag: 'damage', label: 'Twice the heat', detail: 'Flames of 8 in place of 4, and a fireball of 40 in place of 20 every half second: about 140 damage a second.' },
              { tag: 'cost', label: 'The catch', detail: 'You have to be within 180px of them, and all that hits you is doubled as well.' },
              { tag: 'utility', label: 'With mastery', detail: '50 inside one second sets off Blazing Blasts, so this does it by itself.' },
            ],
          },
        },
      ],
    },
    {
      entries: [
        {
          id: 'fire:sunstruck', kind: 'combo', ref: '', name: 'Sunstruck', key: 'Heatwave, then Q', note: 'Expose them first. Then drop the sun on them.',
          hint: 'Heatwave makes the next hit count for more. Which hit should be next?',
          detail: {
            basics: 'Catch an Exposed enemy in Flame Nuke or Flame Charge.',
            effects: [
              { tag: 'damage', label: 'Half as much again', detail: '120 damage in place of 80. More than enough to set off Blazing Blasts.' },
              { tag: 'utility', label: 'Timing', detail: 'Exposed lasts 5s and the nuke takes 2s, so there is room. Any other hit first uses it up; burning does not.' },
            ],
          },
        },
        {
          id: 'fire:molten', kind: 'combo', ref: '', name: 'Molten', key: 'Heatwave, then Click', note: 'Fire on somebody Exposed does not burn. It melts.',
          hint: 'What happens if you set fire to somebody a Heatwave has just been through?',
          detail: {
            basics: 'Set an Exposed enemy alight with Flameshredder, the Click upgrade.',
            effects: [
              { tag: 'dot', label: 'Molten', detail: 'They burn molten for 3s in place of the usual burn: 5 damage a second.' },
              { tag: 'damage', label: 'And the hit itself', detail: 'The hit that lights them also gets the 1.5x for being Exposed.' },
            ],
          },
        },
        {
          id: 'fire:getaway', kind: 'combo', ref: '', name: 'Getaway', key: 'F, Q, then run', note: 'Leave the charge with them and be somewhere else.',
          hint: 'A Flame Charge burns whoever set it, if they are still there. The fuse is long, and you are fast.',
          detail: {
            basics: 'Catch an enemy in your own Flame Charge while you are outside of it.',
            effects: [
              { tag: 'damage', label: 'The blast', detail: '160 damage within 220px if Flame Affinity is still lit when it goes, 80 if not. None of it to you.' },
              { tag: 'movement', label: 'Getting clear', detail: 'The fuse is 3s once you can move again, and Flame Affinity still has you at double speed.' },
            ],
          },
        },
      ],
    },
  ],
};

export default fire;
