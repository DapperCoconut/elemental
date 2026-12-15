import type { TowerDef } from '../StrongholdTypes';
import { ab, path, up } from './helpers';

/** Mirror (element id `mirror`). */
export const MIRROR_TOWERS: Record<string, TowerDef> = {
  mirror: {
    cost: 260, range: 180, role: 'control', body: { kind: 'ground' },
    blurb: 'A figure of silvered glass in gilded bands, holding an ornate hand mirror. It throws back a fractal of glass that splits as it flies, and its mirror twists the towers round it.',
    traits: {},
    signature: { name: 'Distorted Fractal', desc: 'Distorted Fractal throws a fan of glass that ricochets from husk to husk, splitting as it goes.' },
    attacks: {
      fractal: ab(5, 1300, { kind: 'bolt', look: 'shard', color: 0xc9d4de, speed: 520, count: 3, spread: 0.5, bounces: 1 }, 'Distorted Fractal: glass that splits as it flies.', { name: 'Distorted Fractal', dtype: 'sharp', gesture: 'click' }),
    },
    paths: [
      path('Fractal', 'Every shard splits again', [
        up('Second Branch', 200, 'Distorted Fractal throws two more shards.', 'crystals', {
          mods: { fractal: { countAdd: 2 } },
        }),
        up('Shatter on Impact', 600, 'Every shard ricochets to one more husk and cuts deeper.', 'sparks', {
          mods: { fractal: { pierceAdd: 1, damageAdd: 3, fx: { bounces: 2 } } },
        }),
        up('Refraction', 1800, 'Shards fly twice as often.', 'motes', {
          mods: { fractal: { cooldownMult: 0.5 } },
        }),
        up('Infinite Regress', 4800, 'Everything ×2. The fractal throws four more shards.', 'gold-trim', {
          mods: { '*': { damageMult: 2 }, fractal: { countAdd: 4 } },
        }),
        up('Endless Reflection', 14000, 'Everything ×3. Each shard ricochets three more times.', 'crown', {
          mods: { '*': { damageMult: 3 }, fractal: { fx: { bounces: 5 } } },
        }),
      ]),
      path('House of Mirrors', 'Husks lose their way among the panes', [
        up('Positional Reflect', 220, 'Fractal shards turn husks round for a moment.', 'eye', {
          mods: { fractal: { rider: { confuse: 900, chance: 0.25 } } },
        }),
        up('Funhouse Glass', 680, 'Confused husks are exposed: their next hit lands harder.', 'crystals', {
          mods: { fractal: { rider: { expose: 2500 } } },
        }),
        up('House of Mirrors', 2100, 'ABILITY — House of Mirrors: husks round the tower are lost among the panes and walk back toward the breach.', 'halo', {
          active: { name: 'House of Mirrors', desc: 'Husks round the tower lose their way and walk back toward the breach for a while.', cooldown: 28000, cast: ab(12, 0, { kind: 'nova', radius: 160, color: 0xe3e9ef }, 'Lost in the house of mirrors.', { name: 'House of Mirrors', rider: { confuse: 3500 }, gesture: 'q' }) },
        }),
        up('Hall of Reflections', 5000, 'Everything ×2. More shards confuse, for longer.', 'orbit', {
          mods: { '*': { damageMult: 2 }, fractal: { rider: { confuse: 1400, chance: 0.4 } } },
        }),
        up('Copycat', 14500, 'Everything ×3. House of Mirrors reaches further and hits far harder.', 'crown', {
          mods: { '*': { damageMult: 3 } },
          active: { name: 'House of Mirrors', desc: 'Husks round the tower lose their way and walk back toward the breach for longer.', cooldown: 28000, cast: ab(45, 0, { kind: 'nova', radius: 200, color: 0xe3e9ef }, 'Lost in the house of mirrors.', { name: 'House of Mirrors', rider: { confuse: 6000 }, gesture: 'q' }) },
        }),
      ]),
      path('Alterations', 'The mirror twists the towers round it', [
        up('Quicksilver', 240, 'Towers round the Mirror attack 12% faster.', 'halo', {
          traits: { aura: { radius: 150, fireRate: 1.12, label: 'Quicksilver', color: 0x9ad8ff } },
        }),
        up('Silvered', 760, 'Towers round the Mirror also deal 15% more damage.', 'gold-trim', {
          traits: { aura: { radius: 160, fireRate: 1.12, damage: 1.15, label: 'Silvered', color: 0xe8eef4 } },
        }),
        up('Echo', 2400, 'Adds Echo: a second fractal, a beat behind the first.', 'orbit', {
          add: { echo: ab(5, 1300, { kind: 'bolt', look: 'shard', color: 0xc6a8ff, speed: 520, count: 3, spread: 0.5, bounces: 1, salvo: 2 }, 'Echo: the fractal again, a moment later.', { name: 'Echo', dtype: 'sharp', gesture: 'e' }) },
        }),
        up('Kaleidoscope', 6000, 'Everything ×2.5. The aura reaches further and lifts damage more.', 'cards', {
          mods: { '*': { damageMult: 2.5 } },
          traits: { aura: { radius: 200, fireRate: 1.15, damage: 1.25, range: 1.1, label: 'Kaleidoscope', color: 0xff9ad0 } },
        }),
        up('Twin Pane', 15500, 'Everything ×3. Towers round the Mirror attack 25% faster.', 'crown', {
          mods: { '*': { damageMult: 3 } },
          traits: { aura: { radius: 210, fireRate: 1.25, damage: 1.3, range: 1.15, label: 'Twin Pane', color: 0xffe08a } },
        }),
      ]),
    ],
  },
};
