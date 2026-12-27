import { Element } from './Element';
import { Ability } from './Ability';

/** Where the last blast was aimed: an online replica's shot is fired from its cast, not from our cursor. */
export const lightAim = { x: 0, y: 0 };

const lightLance: Ability = {
  id: 'light-lance',
  name: 'Light Lance',
  description: 'Launch a blast of sun energy (6) that phases a foe: 3 stacks, 15s, refreshed by every hit. Phased foes cost you less speed to ram, and some of their shots pass through you at high speed. Hold to drive as a lance: speed up on straights, lose it in hard turns and by hitting foes',
  displayKey: 'Click',
  cooldown: 400, // the blast only; holding to drive has none
  cast(ctx) { lightAim.x = ctx.targetX; lightAim.y = ctx.targetY; }, // Fired by LightKit
};

const blink: Ability = {
  id: 'blink',
  name: 'Blink',
  description: 'Freeze for 1 second, keeping your speed, while you turn to face the cursor, then shoot off that way. Stores up to 2 charges (5s recharge each)',
  displayKey: 'E',
  cooldown: 5000,
  cast(ctx) { void ctx; }, // Handled in LightKit
};

const prismRamp: Ability = {
  id: 'prism-ramp',
  name: 'Prism Ramp',
  description: 'Drop a big ramp in front of you (max 5, they never fade). Driving over one throws you into the air: hazards pass under you, you gain speed fast and turn for free, but you cannot lance. You land with a blast of light, stronger the faster you go',
  displayKey: 'R',
  cooldown: 8000,
  cast(ctx) { void ctx; }, // Handled in LightKit
};

const lightTrick: Ability = {
  id: 'light-trick',
  name: 'Light Trick',
  description: 'Do a trick in the air off a ramp, or right beside a foe, to gain speed and summon 3 photons. They chase you, smashing foes on the way, split in two on your ramps, and give you speed when they catch you',
  displayKey: 'F',
  cooldown: 1000,
  cast(ctx) { void ctx; }, // Handled in LightKit
};

const supernova: Ability = {
  id: 'light-supernova',
  name: 'Supernova',
  description: 'Spend all your speed to bounce around the arena at extreme speed, dealing a little damage (6) to everything you strike. Top speed buys 6s of it. Q again to stop early',
  displayKey: 'Q',
  isUltimate: true,
  cooldown: 30000,
  cast(ctx) { void ctx; }, // Handled in LightKit
};

export const lightElement: Element = {
  id: 'light',
  name: 'Light',
  color: 0xfff4a8,
  emoji: '✨',
  abilities: [lightLance, blink, prismRamp, lightTrick, supernova],
};
