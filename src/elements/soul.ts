import { Element } from './Element';
import { Ability, CastContext } from './Ability';

const soulLantern: Ability = {
  id: 'soul-lantern',
  name: 'Lantern of the Damned',
  description: 'Click to launch a flaming wisp that chases your cursor until it reaches it — it bends toward a moving cursor but never turns back on itself — then flies straight on. 8 damage. Hold right click to charge a soul beam instead and release to fire it: a piercing line that hits everything along it for 6–22 depending on charge (1.2s to full, 1.5s cooldown). The floor under it burns with soul fire for 4s, 3 damage every half second. Every zombie the lantern, beam or their effects kill this match adds +5% damage to both, up to ×3.',
  displayKey: 'Click',
  cooldown: 350,
  cast(ctx: CastContext) { ctx.soulLantern(ctx.targetX, ctx.targetY); },
};

const soulArise: Ability = {
  id: 'soul-arise',
  name: 'Arise!',
  description: 'Pop the newest corpse from your 5-slot queue and raise it as an Amalgam that fights at your side. Does nothing if the queue is empty, and refuses without spending the corpse while you already have 3 bodies standing — grave zombies and Amalgams share that cap. 3s CD.',
  displayKey: 'E',
  cooldown: 3000,
  cast(ctx: CastContext) { ctx.soulArise(); },
};

const soulGrave: Ability = {
  id: 'soul-grave',
  name: 'Grave',
  description: 'Plant a headstone at the cursor. Every 5s it spits out a weak, ordinary zombie that hunts YOU — burn your own zombies down with the Lantern to feed the corpse queue. A grave holds its spawn while you already have 3 bodies standing. Graves never expire and are never capped, so don\'t plant too many.',
  displayKey: 'R',
  cooldown: 50,
  cast(ctx: CastContext) { ctx.soulGrave(ctx.targetX, ctx.targetY); },
};

const soulDeathWhistle: Ability = {
  id: 'soul-death-whistle',
  name: 'Death Whistle',
  description: 'Shriek at the cursor — every living Amalgam you control rushes to that point and heals for 75% of its max HP on arrival, then resumes the fight. Blow it at an enemy and they all go for that one for the next 10s.',
  displayKey: 'F',
  cooldown: 8000,
  cast(ctx: CastContext) { ctx.soulDeathWhistle(ctx.targetX, ctx.targetY); },
};

const soulReaping: Ability = {
  id: 'soul-reaping',
  name: 'The Reaping',
  description: 'Teleport to the nearest zombie from your graves or enemy summon, never your own Amalgams, cut it for 12 and execute it at 20% health or less. An execution takes its soul, readies The Reaping again and raises the limit by 10%. A body that survives ends the chain. Execute one at 100% and the next cast goes for the enemy instead: 40 damage, and an execution at 15% or less. Souls raise the damage and both limits.',
  displayKey: 'Q',
  isUltimate: true,
  cooldown: 20000,
  cast(ctx: CastContext) { ctx.soulReaping(); },
};

export const soulElement: Element = {
  id: 'soul',
  name: 'Soul',
  color: 0xccaaff,
  emoji: '👻',
  abilities: [soulLantern, soulArise, soulGrave, soulDeathWhistle, soulReaping],
};
