import { Element } from './Element';
import { Ability, CastContext } from './Ability';

/**
 * Myth. A test element, reachable only from a cheat-mode save for now.
 *
 * An amalgam of the world's legends: Mjolnir from the Norse, Excalibur from the knights, the Gorgon's
 * head from the Greeks and the Eye of Horus from Egypt, carried by a black void pricked with stars.
 * A crowd rings the arena and pays out **Echo Shards** for a good show; one buys back E, R or F while
 * it is on cooldown. The ultimate drops you into first person for fifteen seconds with five guns.
 *
 * Every `cast` below is a one-line delegate; the simulation lives in MythKit and MythArms.
 */

const mjolnir: Ability = {
  id: 'myth-mjolnir',
  name: 'Mjolnir',
  description: 'Hurl Mjolnir through your cursor on a boomerang arc and back to your hand. 16 damage on the way out and 10 on the way home, and each hit calls down lightning: 10 more to every other foe within 90px.',
  displayKey: 'Click',
  cooldown: 900,
  cast(ctx: CastContext) { ctx.mythMjolnir(ctx.targetX, ctx.targetY); },
};

const excalibur: Ability = {
  id: 'myth-excalibur',
  name: 'Excalibur',
  description: 'Hold E to hold the blade out for up to 2.5s: everything that hits you from the front is blocked and stored in it, and you walk at 55% speed. Let go to surge forward with a flurry, 9 damage a cut: one cut, plus one for every 12 damage blocked, up to 8.',
  displayKey: 'E',
  cooldown: 8000,
  cast(ctx: CastContext) { ctx.mythExcalibur(ctx.targetX, ctx.targetY); },
};

const gorgon: Ability = {
  id: 'myth-gorgon',
  name: "Gorgon's Head",
  description: 'Hold up the head for 3s: a green cone 260px long that follows your aim. Look at it for 0.9s in all and you are stone, stunned for up to 3.5s. Deal 25 damage to the statue and it shatters for 20, throwing shards all round for 7 each. R again puts the head away early. Anyone who gets away half turned is slowed 40% for 2.6s.',
  displayKey: 'R',
  cooldown: 11000,
  cast(ctx: CastContext) { ctx.mythGorgon(ctx.targetX, ctx.targetY); },
};

const horus: Ability = {
  id: 'myth-horus',
  name: 'Eye of Horus',
  description: 'The golden eye opens: every negative effect on you is purged, and ten suns burst out and circle you on a slowly widening spiral for 4.2s, 8 damage each to the first foe they touch.',
  displayKey: 'F',
  cooldown: 14000,
  cast(ctx: CastContext) { ctx.mythHorus(); },
};

const finalDestiny: Ability = {
  id: 'myth-destiny',
  name: 'Final Destiny',
  description: 'See the fight through your own eyes for 15 seconds: the arena in 3D, with a pistol, a shotgun, grenades, a hunter rifle and a shadow rocket on the five keys. The mouse turns the camera and the crosshair stays in the centre; WASD walks where you look.',
  displayKey: 'Q',
  isUltimate: true,
  cooldown: 30000,
  cast(ctx: CastContext) { ctx.mythDestiny(ctx.targetX, ctx.targetY); },
};

// ── Final Destiny: the five guns. Live only in first person; the same keys, re-armed. ──

const pistol: Ability = {
  id: 'myth-pistol',
  name: 'Pistol',
  description: 'A quick shot for 8. Every hit leaves the target 5% more vulnerable to all damage for 5s, up to 4 stacks.',
  displayKey: 'Click',
  cooldown: 360,
  cast(ctx: CastContext) { ctx.mythPistol(ctx.targetX, ctx.targetY); },
};

const shotgun: Ability = {
  id: 'myth-shotgun',
  name: 'Shotgun',
  description: 'Seven pellets in a tight cone, 6 each out to 200px. Vulnerability counts double against it: a 15% vulnerable target takes 30% more.',
  displayKey: 'E',
  cooldown: 2200,
  cast(ctx: CastContext) { ctx.mythShotgun(ctx.targetX, ctx.targetY); },
};

const grenades: Ability = {
  id: 'myth-grenades',
  name: 'Grenade Barrage',
  description: 'Three grenades lobbed in a cone. Each bursts where it lands for 14 in a 72px blast; a target caught by two takes +25% from the second, by three +50% from the third.',
  displayKey: 'R',
  cooldown: 6000,
  cast(ctx: CastContext) { ctx.mythGrenades(ctx.targetX, ctx.targetY); },
};

const hunterRifle: Ability = {
  id: 'myth-rifle',
  name: 'Hunter Rifle',
  description: 'One piercing round down your aim for 26 to everyone on the line. Pass within 9px of a body\'s centre and it is a headshot: 1.5x, 39.',
  displayKey: 'F',
  cooldown: 4500,
  cast(ctx: CastContext) { ctx.mythRifle(ctx.targetX, ctx.targetY); },
};

const shadowRocket: Ability = {
  id: 'myth-rocket',
  name: 'Shadow Rocket of Doom',
  description: 'A slow rocket (190 px/s) that bursts for 30 in a 150px blast, +20 to anyone it hits directly, and leaves a 110px cloud doing 5 a second for 5s.',
  displayKey: 'Q',
  cooldown: 12000,
  cast(ctx: CastContext) { ctx.mythRocket(ctx.targetX, ctx.targetY); },
};

export const mythElement: Element = {
  id: 'myth',
  name: 'Myth',
  color: 0x7d5cff,
  emoji: '🌠',
  // The first five are the tray. 5–9 are the Final Destiny guns: kept in the array so
  // `castAbility` owns their cooldowns, sounds and online relay like any other ability.
  abilities: [mjolnir, excalibur, gorgon, horus, finalDestiny, pistol, shotgun, grenades, hunterRifle, shadowRocket],
};
