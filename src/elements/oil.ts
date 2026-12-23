import { Element } from './Element';
import { Ability, CastContext } from './Ability';

const droneCommand: Ability = {
  id: 'drone-command',
  name: 'Arm Laser',
  description: 'Hold Click to fire the laser strapped to your hand: rapid hitscan shots out to your cursor, 2 dmg each, and the beam sets your own oil puddles alight. It heats up while held and overheats after ~2.4s, locking it for 2.2s. Right-click: hold to build drones (first at 0.5s, then 1/s, max 6), tap to command all to fire lasers (3 dmg each). A drone laser that crosses your rolling barrel blows it up, flinging burning puddles around the blast. With no drones up, a right-click tap detonates the barrel instead.',
  displayKey: 'Click',
  cooldown: 1500,
  cast(ctx: CastContext) {
    ctx.commandDrones(ctx.targetX, ctx.targetY);
  },
};

const barrelRoll: Ability = {
  id: 'barrel-roll',
  name: 'On a Roll',
  description: 'Launch a barrel that rolls and drops oily puddles every 80px — enemies standing in one are Oily (8s slow). Shoot a puddle with your Arm Laser or a drone to set it alight, or hit an Oily enemy with a drone laser to burn the oil off them (5s burn). Explodes on enemy contact, wall contact, or when shot by an enemy projectile (20 dmg, 2 extra puddles). Shoot it with a drone laser and it goes up burning, throwing 5 lit puddles around it.',
  displayKey: 'E',
  cooldown: 3000,
  cast(ctx: CastContext) {
    ctx.spawnDrone();
  },
};

const droneDestroy: Ability = {
  id: 'drone-destroy',
  name: 'Drone Destroy',
  description: 'Launch a drone to cursor — explodes on arrival (20 dmg) and leaves an oil puddle where it blew.',
  displayKey: 'R',
  cooldown: 3000,
  cast(ctx: CastContext) {
    ctx.launchDrone(ctx.targetX, ctx.targetY);
  },
};

const shieldGen: Ability = {
  id: 'shield-gen',
  name: 'Shredder',
  description: 'Throw a wood-chipper shredder a short way toward your cursor (150px at most). It stands for 5s and shreds every enemy projectile that hits it. Each shredded shot has a 50% chance to spill an oil puddle and a 25% chance to drop a pile of scrap — walk over the scrap for an instant drone.',
  displayKey: 'F',
  cooldown: 12000,
  cast(ctx: CastContext) {
    ctx.placeFirewall(ctx.targetX, ctx.targetY);
  },
};

const trainMorph: Ability = {
  id: 'train-morph',
  name: 'Train Morph',
  description: 'Become a snake train for 7s. WASD locks to 4 directions. Head: 8 dmg (0.5s cd). Every segment: 3 dmg (each with own 0.5s cd). Drops oil puddles off the tail every 2s. Drive over your other oil puddles to slurp them up: +1s, +10% speed and +20% damage each. Cooldown begins when train ends.',
  displayKey: 'Q',
  isUltimate: true,
  cooldown: 30000,
  cast(ctx: CastContext) {
    ctx.startOverdrive(ctx.targetX, ctx.targetY);
  },
};

export const oilElement: Element = {
  id: 'oil',
  name: 'Oil',
  color: 0x664400,
  emoji: '🛢️',
  abilities: [droneCommand, barrelRoll, droneDestroy, shieldGen, trainMorph],
};
