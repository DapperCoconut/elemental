import { ElementCodex } from '../AbilityCodex';

/**
 * Alkaline — the hundredth element: two forms, a grid of buildings, and two rulers.
 *
 * Numbers come from the constants at the top of `kits/AlkalineKit.ts`. No upgrades, mastery or perks yet.
 */
const alkaline: ElementCodex = {
  identity:
    'Two fighters in one body. The Basic form is bleach white with a large white square over one eye and builds a '
    + 'white-and-blue dictatorship; the Acid form is acid green with a black circle dripping over one eye and builds a '
    + 'black-and-green anarchy. Both build on a grid, pay for it with authority, and hammer their buildings into '
    + 'something better.',

  passives: [
    {
      emoji: '🔁',
      name: 'Two Forms',
      basics:
        'Space swaps between the Basic form and the Acid form (it replaces the dodge). Each form has its own full '
        + 'health bar: the other form\'s health shows beside the authority bar. If one form runs out of health it is '
        + 'gone and you fall into the other one; you are defeated when both are gone.',
      effects: [
        { tag: 'utility', label: 'Swap', detail: 'Space. 1.2s between swaps. Locked while a Q mode is running.' },
        { tag: 'shield', label: 'Second life', detail: 'A form that hits 0 health is lost for good; the other takes over with whatever health it had.' },
      ],
    },
    {
      emoji: '🟦',
      name: 'Authority',
      basics:
        'The blue bar under your health. You start with 100 and it holds 1000. Factories, hospitals and the land you '
        + 'control fill it; buildings, troops, upgrades and repairs spend it. While it is low you take more damage '
        + 'and deal less.',
      effects: [
        { tag: 'resource', label: 'Income', detail: '1.5/s on its own, +5/s per factory or hospital, +0.06/s per cell of land held (up to +8/s).' },
        { tag: 'debuff', label: 'Low authority', detail: 'Under 50: up to +30% damage taken and −30% dealt at 0.' },
      ],
    },
    {
      emoji: '🏗️',
      name: 'Buildings and Land',
      basics:
        'The arena is a grid. A building takes one square, has health and stops enemy shots. Your buildings hold the '
        + '3×3 of land around them and your troops claim every square they walk into; controlled land turns white '
        + '(black under Acid rule). Right-click sends every troop to the cursor.',
      effects: [
        { tag: 'summon', label: 'Hammer', detail: 'Hold the click on your own building for 1.1s: it upgrades (75 authority, 150 for a second upgrade). No upgrade in this form: it is repaired instead, 25% a second for 12 authority a second.' },
        { tag: 'summon', label: 'Troops', detail: 'One square, five riflemen, 60 health for the whole troop. Up to 8. They only shoot skull-marked enemies.' },
      ],
    },
  ],

  abilities: {
    'alk-click': {
      basics:
        'Basic: throw a sharp white cube with a hole through it. It bounces off buildings (and twice off walls) and '
        + 'hits harder for every building it bounces off. Acid: launch a dark acid-tipped spear that pierces buildings '
        + 'and enemies, gaining power from every building; enemies it hits are skull-marked for 5 seconds so your '
        + 'troops attack them. Dictator: four crosshairs in a line ahead of you are bombed by a plane. Anarchist: a '
        + 'radar scan at the cursor demon-marks enemies, so troops attack them and hit them harder.',
      cast: 'Click. Hold on your own building to hammer it; drag a fortification to move it. Right-click sends troops.',
      effects: [
        { tag: 'damage', label: 'Bleach Cube', detail: '9, +35% per building bounced off (up to 5). 0.48s cooldown.' },
        { tag: 'damage', label: 'Acid Spear', detail: '11, +40% per building pierced (up to 5). 0.7s cooldown.' },
        { tag: 'debuff', label: 'Skull mark', detail: '5s. Troops in range open fire.' },
        { tag: 'damage', label: 'Bombing Run', detail: '4 bombs, 13 each in a 46px blast, 0.75s after the crosshairs. 1.1s cooldown. Hits your own buildings and troops too.' },
        { tag: 'debuff', label: 'Radar', detail: '120px scan. Demon mark for 8s: troops deal +30% to the marked. 0.9s cooldown.' },
      ],
    },
    'alk-factory': {
      basics:
        'Basic: place a Factory that produces authority every second. Acid: place a Barracks that spends authority '
        + 'to produce troops. Hammering takes a Factory to a Hospital (heals nearby troops, still produces) and then, '
        + 'in Acid form, a Training Ground (nearby troops hit harder, move faster and reach farther). A Barracks '
        + 'becomes a Battle Base (elite troops of three armoured soldiers) and then, in Basic form, a Security Center '
        + '(up to three bodyguards who stand in front of you, block shots and shoot). Dictator: a convoy drives toward '
        + 'the cursor. Anarchist: the anarchy flag gives nearby troops two anarchy soldiers.',
      cast: 'E at the cursor (within 320px). 50 authority.',
      effects: [
        { tag: 'resource', label: 'Factory / Hospital', detail: '+5 authority a second. A Hospital also heals troops and guards in the 5×5 around it by 6 a second.' },
        { tag: 'buff', label: 'Training Ground', detail: 'Troops in the 5×5: ×1.5 damage, ×1.35 speed, ×1.3 range, for 20s after they leave.' },
        { tag: 'summon', label: 'Barracks', detail: 'A troop every 7s for 35 authority, two per barracks.' },
        { tag: 'summon', label: 'Battle Base', detail: 'An elite troop every 10s for 60 authority: 120 health, 40% less damage taken, 9 a volley.' },
        { tag: 'summon', label: 'Security Center', detail: 'A bodyguard every 8s for 40 authority, up to 3: 55 health, 3 a shot.' },
        { tag: 'damage', label: 'Convoy', detail: 'Three jeeps, a car, a truck and a tank. Runs enemies over for 10 (tank 16), jeeps shoot for 2, the tank shells for 10. 10s cooldown.' },
        { tag: 'heal', label: 'Supply crates', detail: 'Heal you for 14 when you walk over them. Mines between them: 14 in a 52px blast.' },
        { tag: 'buff', label: 'Anarchy Flag', detail: 'Troops within 110px: +30 health, +3 a volley, a rocket (8) every third volley. 6s cooldown.' },
      ],
    },
    'alk-defense': {
      basics:
        'Basic: place a Forcefield whose shield takes the damage for every building in the 3×3 around it. Acid: place '
        + 'a Rocket launcher. A Forcefield hammers into a Pylon in Basic form (heals nearby buildings, speeds up '
        + 'everything they produce) or a Hangar in Acid form (a helicopter that shoots whoever fires on buildings or '
        + 'troops beside it, and weakens them). A Rocket becomes a four-tube Rocket Battery with longer range. '
        + 'Dictator: an attack helicopter carries you, invincible, for 4 seconds. Anarchist: a sniper shoots every '
        + 'marked enemy.',
      cast: 'R at the cursor (within 320px). 100 authority.',
      effects: [
        { tag: 'shield', label: 'Forcefield', detail: '150 shield over the 3×3, recharges 6 a second after 3s unhit.' },
        { tag: 'buff', label: 'Pylon', detail: 'The 5×5: buildings heal 4 a second, factories give ×1.5, production takes two thirds as long.' },
        { tag: 'debuff', label: 'Hangar', detail: 'For 1.5s after a hit on the 3×3: 2 damage every 0.14s, and the target deals 20% less for 4s.' },
        { tag: 'damage', label: 'Rocket', detail: '14 in a 42px blast every 2.6s, 300px range.' },
        { tag: 'damage', label: 'Rocket Battery', detail: 'Four rockets of 9 every 3.2s, 420px range.' },
        { tag: 'movement', label: 'Air Lift', detail: '4s on the rope, invincible; the helicopter shoots for 2.5 every 0.18s, then sets you down at the cursor. 15s cooldown.' },
        { tag: 'damage', label: 'Sniper', detail: '28 true damage after 1.4s, then +25% damage taken for 5s and a 35% slow for 3s. Needs a marked enemy. 8s cooldown.' },
      ],
    },
    'alk-barricade': {
      basics:
        'Place a Barricade: a wall with very high health. Hammered in Basic form it becomes a Perimeter (more health, '
        + 'and you take less damage while within its 3×3), then in Acid form a Standpoint (gunmen on top, and you deal '
        + 'more while near). Hammered in Acid form it becomes a Fortification of wooden spikes you can drag from '
        + 'square to square and that hurts whoever damages it, then in Basic form a Tank that chases and shoots '
        + 'whatever attacks it. Dictator: an interceptor rockets every projectile heading your way. Anarchist: a '
        + 'torch sets nearby buildings on fire.',
      cast: 'F at the cursor (within 320px). 30 authority.',
      effects: [
        { tag: 'shield', label: 'Barricade', detail: '260 health. Perimeter 380, Standpoint 480, Fortification 320, Tank 300.' },
        { tag: 'buff', label: 'Perimeter', detail: '25% less damage taken within its 3×3.' },
        { tag: 'buff', label: 'Standpoint', detail: 'Gunmen: 2 every 0.35s within 240px. You deal +20% within its 3×3.' },
        { tag: 'damage', label: 'Fortification', detail: 'Returns 30% of each hit (up to 5) to the attacker.' },
        { tag: 'damage', label: 'Tank', detail: 'For 6s after it is hit: machine gun 2.5 every 0.2s, a rocket of 12 every 2.2s.' },
        { tag: 'shield', label: 'Interceptor', detail: 'For 1.3s every enemy projectile within 460px heading for you is shot down. 6s cooldown.' },
        { tag: 'dot', label: 'Torch', detail: 'Buildings within 70px burn: 7% health a second, an ember (5) every 0.9s, 6 every 0.5s to enemies standing on them, and the fire spreads every 2.5s. 5s cooldown.' },
      ],
    },
    'alk-q': {
      basics:
        'Basic — Dictatorship: costs 1000 authority. For 25 seconds your troops hold fire, you are locked in Basic '
        + 'form and every slot becomes an order. Your orders can destroy your own troops and buildings; each one they '
        + 'destroy adds to Rule of Fear, which never wears off. Acid — Anarchy: for 18 seconds you are locked in Acid '
        + 'form with new slots; authority drops to 0 and cannot be gained until 30 seconds after it ends. Every '
        + 'building or troop you burn down is a permanent damage boost. Press Q again to end either early.',
      cast: 'Q. Dictatorship: 1000 authority. Anarchy: 40s cooldown after it ends.',
      effects: [
        { tag: 'buff', label: 'Rule of Fear', detail: 'Per troop or building your orders destroy: +0.5 health a second (up to 5) and 4% less damage taken (up to 40%). Permanent.' },
        { tag: 'buff', label: 'Anarchy', detail: 'Per building or troop burned down: +7% damage dealt (up to +70%). Permanent.' },
        { tag: 'cost', label: 'Anarchy lockout', detail: 'Authority is 0 during Anarchy and for 30s after, so the low-authority penalties apply.' },
      ],
    },
  },
};

export default alkaline;
