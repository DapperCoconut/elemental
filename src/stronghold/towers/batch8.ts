import type { TowerDef } from '../StrongholdTypes';
import { ab, path, up } from './helpers';

/** Snow, Space, Festivity (id `joviality`), Leather, Passion (id `romance`), Stone, Friction, Slime (id `goo`), Silence (id `mute`), Flint, Laser, Steel, Authority, Gas, Lead, Alcohol, Miracle, Debt, Obsidian and Spore. */
export const BATCH8_TOWERS: Record<string, TowerDef> = {
  snow: {
    cost: 150, range: 200, role: 'control', body: { kind: 'ground' },
    blurb: 'A snowman in a beanie and scarf. Snowballs that slow, wet snow off a shovel, and machines that bury the road.',
    signature: { name: 'Blizzard', desc: 'Every snowball slows its husk 15% for 2s; slows from this tower stack.' },
    traits: {},
    attacks: {
      snowball: ab(12, 650, { kind: 'bolt', look: 'orb', color: 0xeef5ff, speed: 520, size: 1.2 }, 'Snowball: a packed snowball that slows.', { name: 'Snowball', rider: { slow: { mult: 0.85, ms: 2000 } } }),
    },
    paths: [
      path('Blizzard', 'Snow that chills whoever stands in it', [
        up('Packed Snow', 130, 'Snowballs hit +6 and slow 25%.', 'motes', {
          mods: { snowball: { damageAdd: 6, rider: { slow: { mult: 0.75, ms: 2200 } } } },
        }),
        up('Light Blizzard', 400, 'Adds Blizzard: a chill around the tower that frosts and gnaws at husks inside it.', 'orbit', {
          add: { blizzard: ab(4, 400, { kind: 'aura', radius: 130, color: 0xdcecff, look: 'frost' }, 'Blizzard: a chill that frosts and slows.', { name: 'Blizzard', rider: { frost: 1, chance: 0.35 } }) },
        }),
        up('Whiteout', 1300, 'Blizzard reaches 40% farther and gnaws ×2.5. Snowballs ×1.5.', 'halo', {
          mods: { blizzard: { damageMult: 2.5 }, snowball: { damageMult: 1.5 } },
          range: 1.15,
        }),
        up('Deep Freeze', 3600, 'Everything ×2. Slowed husks take ×1.25 from this tower.', 'crystals', {
          mods: { '*': { damageMult: 2 } },
          traits: { bully: 1.25 },
        }),
        up('Endless Winter', 11000, 'Everything ×3. Blizzard frosts every husk it touches.', 'crown', {
          mods: { '*': { damageMult: 3 }, blizzard: { rider: { frost: 1, chance: 1 } } },
        }),
      ]),
      path('Shovel', 'Wet snow and a snowblower', [
        up('Shovel', 220, 'Adds Shovel: a cone of wet snow down the road that slows 35% for 2.5s.', 'gears', {
          add: { shovel: ab(26, 3200, { kind: 'line', length: 200, width: 46, color: 0xc4d6ea }, 'Shovel: a cone of wet snow.', { name: 'Shovel', rider: { slow: { mult: 0.65, ms: 2500 } }, gesture: 'e' }) },
        }),
        up('Bigger Piles', 520, 'Shovel throws 30% sooner and slows 45%.', 'gears', {
          mods: { shovel: { cooldownMult: 0.7, rider: { slow: { mult: 0.55, ms: 3000 } } } },
        }),
        up('Snowblow', 1700, 'ABILITY — Snowblow: a snowblower chews down the road for 5s: 90 a second and a 40% slow.', 'barrel', {
          active: { name: 'Snowblow', desc: 'A snowblower chews down the road: 90 damage a second for 5s, slowing 40%.', cooldown: 30000, cast: ab(90, 0, { kind: 'zone', radius: 90, ms: 5000, color: 0xe0472c, shape: 'ice' }, 'The auger bites.', { name: 'Snowblow', rider: { slow: { mult: 0.6, ms: 1200 } } }) },
        }),
        up('Plow', 4400, 'Shovel ×3 and throws 25% sooner. Snowballs ×2.', 'spikes', {
          mods: { shovel: { damageMult: 3, cooldownMult: 0.75 }, snowball: { damageMult: 2 } },
        }),
        up('Avalanche', 12500, 'ABILITY — Avalanche: every husk on the map takes 900 and is slowed 60% for 4s.', 'crown', {
          mods: { shovel: { damageMult: 2 } },
          active: { name: 'Avalanche', desc: 'Every husk on the map takes 900 and is slowed 60% for 4s.', cooldown: 50000, global: true, cast: ab(900, 0, { kind: 'field', color: 0xeef5ff }, 'The whole hillside comes down.', { rider: { slow: { mult: 0.4, ms: 4000 } } }) },
        }),
      ]),
      path('Snow Machine', 'Machines that bury the road, and fangs of ice', [
        up('Snow Machine', 260, 'Adds Snow Machine: a slowing patch of snow on the road for 5s.', 'lantern', {
          add: { machine: ab(6, 5000, { kind: 'zone', radius: 80, ms: 5000, color: 0x2f74c9, shape: 'ice' }, 'Snow Machine: a slowing patch of snow.', { name: 'Snow Machine', rider: { slow: { mult: 0.7, ms: 800 } }, gesture: 'f' }) },
        }),
        up('Refill', 600, 'Machines run 3s longer and come 25% sooner.', 'lantern', {
          mods: { machine: { cooldownMult: 0.75, fx: { ms: 8000 } } },
        }),
        up("Frost's Bite", 2000, "Adds Frost's Bite: fangs of ice on the strongest husk for 120; it is slowed 50% for 3s.", 'horns', {
          add: { bite: ab(120, 7000, { kind: 'splash', radius: 40, color: 0x203f86, shape: 'strike' }, "Frost's Bite: the jaws close.", { name: "Frost's Bite", rider: { slow: { mult: 0.5, ms: 3000 } }, gesture: 'q' }) },
        }),
        up('Sharper Fangs', 5000, "Frost's Bite ×3 and 30% sooner; bitten husks take ×1.3 from everything for 3s.", 'skull', {
          mods: { bite: { damageMult: 3, cooldownMult: 0.7, rider: { weaken: { mult: 1.3, ms: 3000 } } } },
        }),
        up('Snow Day', 13000, 'Everything ×3. Machines bury the road twice as wide.', 'halo', {
          mods: { '*': { damageMult: 3 }, machine: { fx: { radius: 160 } } },
        }),
      ]),
    ],
  },
  space: {
    cost: 170, range: 180, role: 'control', body: { kind: 'ground' },
    blurb: 'Red and white hollow squares. A line of daggers, a seam across the road, and a knot of squares that hauls husks back.',
    signature: { name: 'Spatial Slice', desc: 'Every stab is five daggers in a line: the red ones by the tower hit hardest.' },
    traits: {},
    attacks: {
      slice: ab(16, 700, { kind: 'line', length: 165, width: 30, color: 0xe3202f }, 'Spatial Slice: five daggers stabbed in a line.', { name: 'Spatial Slice' }),
    },
    paths: [
      path('Slice', 'Sharper, longer daggers', [
        up('Red Steel', 140, 'Spatial Slice +8.', 'motes', {
          mods: { slice: { damageAdd: 8 } },
        }),
        up('Longer Chain', 420, 'Spatial Slice reaches 30% farther and stabs 20% sooner.', 'orbit', {
          mods: { slice: { cooldownMult: 0.8, fx: { length: 215 } } },
          range: 1.15,
        }),
        up('Constrict', 1400, 'Adds Constrict: a seam across the road that cuts every husk crossing it for 60.', 'halo', {
          add: { constrict: ab(60, 6000, { kind: 'fence', ms: 5000, color: 0xb3121f, width: 10 }, 'Constrict: the road is cut.', { name: 'Constrict', gesture: 'e' }) },
        }),
        up('Severed', 3800, 'Everything ×2. Cut husks take ×1.25 from this tower for 3s.', 'crystals', {
          mods: { '*': { damageMult: 2 }, constrict: { rider: { weaken: { mult: 1.25, ms: 3000 } } } },
        }),
        up('Unmade', 11500, 'Everything ×3.', 'crown', {
          mods: { '*': { damageMult: 3 } },
        }),
      ]),
      path('Blitz', 'Lightning off the walls, and the Crumple', [
        up('Blitz', 260, 'Adds Blitz: lightning erupts on the road where husks bunch up.', 'lantern', {
          add: { blitz: ab(40, 4000, { kind: 'splash', radius: 90, color: 0xff6b75, shape: 'strike' }, 'Blitz: the lightning erupts.', { name: 'Blitz', gesture: 'f' }) },
        }),
        up('Early Wall', 650, 'Blitz ×2 and erupts 25% sooner.', 'lantern', {
          mods: { blitz: { damageMult: 2, cooldownMult: 0.75 } },
        }),
        up('Crumple', 2100, 'ABILITY — Crumple: a circle of slashes on the road for 5s, 300 a second; crumpled husks take ×1.2.', 'horns', {
          active: { name: 'Crumple', desc: 'A frenzy of slashes in a circle on the road: 300 damage a second for 5s.', cooldown: 40000, cast: ab(300, 0, { kind: 'zone', radius: 140, ms: 5000, color: 0x6e0a13, shape: 'rune' }, 'Everything in it crumples.', { rider: { weaken: { mult: 1.2, ms: 2000 } } }) },
        }),
        up('Red Lightning', 5200, 'Blitz ×3 and blasts twice as wide.', 'skull', {
          mods: { blitz: { damageMult: 3, fx: { radius: 180 } } },
        }),
        up('Spaceless', 13500, 'Everything ×3. ABILITY — Blitz Storm: every husk on the map takes 1500.', 'halo', {
          mods: { '*': { damageMult: 3 } },
          active: { name: 'Blitz Storm', desc: 'Lightning erupts off every wall at once: every husk on the map takes 1500.', cooldown: 50000, global: true, cast: ab(1500, 0, { kind: 'field', color: 0xff6b75 }, 'Every wall erupts.') },
        }),
      ]),
      path('Swap', 'A knot of squares that drags husks back', [
        up('Cluster', 240, 'Adds Spatial Swap: a knot of squares on the road that drags husks back toward the breach.', 'gears', {
          add: { swap: ab(6, 5000, { kind: 'zone', radius: 90, ms: 4000, color: 0xf1e4e4, shape: 'rune', pull: 70 }, 'Spatial Swap: the cluster pulls.', { name: 'Spatial Swap', rider: { stun: 500 }, gesture: 'r' }) },
        }),
        up('Stronger Pull', 560, 'The cluster pulls twice as hard and comes 25% sooner.', 'gears', {
          mods: { swap: { cooldownMult: 0.75, fx: { pull: 140 } } },
        }),
        up('Solid Squares', 1800, 'Adds Squares: solid squares on the road that husks must chew through.', 'barrel', {
          add: { blocks: ab(20, 9000, { kind: 'barrier', ms: 5000, hp: 600, color: 0xe3202f, label: 'square' }, 'Squares: solid for 5s.', { name: 'Squares' }) },
        }),
        up('Tight Knot', 4600, 'The cluster ×3, stuns for 1s and drags 40% harder.', 'spikes', {
          mods: { swap: { damageMult: 3, rider: { stun: 1000 }, fx: { pull: 200 } } },
        }),
        up('Collapse', 12500, 'Everything ×3. Squares hold 3× as long against husks.', 'crown', {
          mods: { '*': { damageMult: 3 }, blocks: { fx: { hp: 1800 } } },
        }),
      ]),
    ],
  },
  leather: {
    cost: 170, range: 190, role: 'attack', body: { kind: 'ground' },
    blurb: 'A cowboy in a leather hat. A cracking bullwhip, a revolver on a strap, a lasso and a red-hot brand.',
    signature: { name: 'Crack', desc: 'The whip cracks: every lash stuns its husk for a moment.' },
    traits: {},
    attacks: {
      whip: ab(16, 700, { kind: 'line', length: 175, width: 18, color: 0x8b5a2b }, 'Leather Whip: a lash that stuns for an instant.', { name: 'Leather Whip', rider: { stun: 100 } }),
    },
    paths: [
      path('Bullwhip', 'Longer lashes, harder cracks', [
        up('Braided Thong', 150, 'Whip +8 and reaches 20% further.', 'motes', {
          mods: { whip: { damageAdd: 8, fx: { length: 210 } } },
        }),
        up('Crack!', 480, 'Every lash stuns 0.5s.', 'sparks', {
          mods: { whip: { rider: { stun: 500 } } },
        }),
        up('Snake Whip', 1500, 'Whip ×2 and lashes 30% sooner.', 'chains', {
          mods: { whip: { damageMult: 2, cooldownMult: 0.7 } },
        }),
        up('Bullwhip Master', 4200, 'Everything ×2. Lashed husks are exposed.', 'star', {
          mods: { '*': { damageMult: 2 }, whip: { rider: { expose: 2000 } } },
        }),
        up('Thunder Crack', 12000, 'Everything ×3. Whip reaches 260px.', 'crown', {
          mods: { '*': { damageMult: 3 }, whip: { fx: { length: 260 } } },
        }),
      ]),
      path('Trusty Steed', 'The revolver, the rifle and the horse', [
        up('Barrel Whip', 220, 'Adds Barrel Whip: the revolver spins on its strap and fires six rounds.', 'coins', {
          add: { barrel: ab(8, 3500, { kind: 'bolt', look: 'needle', color: 0xd4a640, speed: 760, salvo: 6 }, 'Barrel Whip: six rounds off the strap.', { name: 'Barrel Whip', gesture: 'e' }) },
        }),
        up('Quick Reload', 560, 'Barrel Whip fires 40% sooner.', 'gears', {
          mods: { barrel: { cooldownMult: 0.6 } },
        }),
        up('Trusty Steed', 2000, 'ABILITY — Trusty Steed: a leather horse tramples down the road.', 'horns', {
          active: { name: 'Trusty Steed', desc: 'A leather horse gallops down the road, trampling everything.', cooldown: 40000, cast: ab(120, 0, { kind: 'minion', hits: 12, speed: 220, ms: 6000, color: 0x8b5a2b, look: 'wolf', size: 1.4 }, 'Trusty Steed.') },
        }),
        up('Hunting Rifle', 5200, 'Adds Hunting Rifle: a heavy hitscan round that pierces.', 'eye', {
          add: { rifle: ab(120, 2400, { kind: 'bolt', look: 'needle', color: 0xfff1a8, speed: 1600, pierce: 3 }, 'Hunting Rifle: a round through three husks.', { name: 'Hunting Rifle' }) },
        }),
        up('Stampede', 14000, 'Everything ×3. The steed tramples ×3.', 'crown', {
          mods: { '*': { damageMult: 3 } },
          active: { name: 'Stampede', desc: 'Three leather horses thunder down the road.', cooldown: 40000, cast: ab(360, 0, { kind: 'minion', hits: 30, speed: 240, ms: 7000, color: 0x8b5a2b, look: 'wolf', size: 1.6 }, 'Stampede.') },
        }),
      ]),
      path('Brand', 'The iron, the rope and the fire', [
        up('Branding Iron', 260, 'Adds Brand: husks near the tower are branded and take ×1.2 from everything.', 'flame', {
          add: { brand: ab(10, 2500, { kind: 'splash', radius: 70, color: 0xff7a1a, shape: 'strike' }, 'Brand: a red-hot mark.', { name: 'Brand', rider: { weaken: { mult: 1.2, ms: 6000 }, burn: 2000 }, gesture: 'f' }) },
        }),
        up('Lasso', 620, 'Adds Lasso: ropes a husk and drags it back up the road.', 'chains', {
          add: { lasso: ab(12, 4000, { kind: 'bolt', look: 'dart', color: 0xc9a26b, speed: 620 }, 'Lasso: caught and hauled back.', { name: 'Lasso', rider: { slow: { mult: 0.5, ms: 2500 }, knockback: 60 }, gesture: 'r' }) },
        }),
        up('Rope Burn', 1800, 'Brand ×2 and burns longer; lassoed husks are branded too.', 'spikes', {
          mods: { brand: { damageMult: 2, rider: { burn: 4000 } }, lasso: { rider: { weaken: { mult: 1.2, ms: 4000 } } } },
        }),
        up('Hot Iron', 4800, 'Brand ×3; branded husks take ×1.4.', 'gold-trim', {
          mods: { brand: { damageMult: 3, rider: { weaken: { mult: 1.4, ms: 6000 } } } },
        }),
        up('Wanted Poster', 13000, 'Everything ×3. Branded husks pay double if they die soon.', 'crown', {
          mods: { '*': { damageMult: 3 }, brand: { rider: { gild: 2 } } },
        }),
      ]),
    ],
  },
  stone: {
    cost: 160, range: 210, role: 'control', body: { kind: 'ground' },
    blurb: 'A gravity-bound rune shaman. Lobbed rocks, stone slabs, a falling statue, geysers and a collapsing roof.',
    signature: { name: 'Stone Force', desc: 'Everything this tower throws falls: rocks drop onto their husk from above and splash.' },
    traits: {},
    attacks: {
      lob: ab(12, 800, { kind: 'bolt', look: 'shard', color: 0x8a857d, speed: 420, lob: true, splash: 30, splashMult: 0.5, size: 1.2 }, 'Lob: a rock dropped from on high.', { name: 'Lob', dtype: 'blast' }),
    },
    paths: [
      path('Lob', 'Heavier rocks from higher up', [
        up('Heavy Rocks', 140, 'Lob +6 and a wider splash.', 'motes', {
          mods: { lob: { damageAdd: 6, fx: { splash: 44 } } },
        }),
        up('High Arc', 450, 'Lob reaches 25% further and throws 25% faster.', 'eye', {
          mods: { lob: { rangeMult: 1.25, cooldownMult: 0.75 } },
        }),
        up('Boulders', 1400, 'Lob ×2, and throws two rocks.', 'sparks', {
          mods: { lob: { damageMult: 2, fx: { count: 2, spread: 0.3 } } },
        }),
        up('Rockslide', 3900, 'Everything ×2. Rocks shove husks back.', 'bricks', {
          mods: { '*': { damageMult: 2 }, lob: { rider: { knockback: 30 } } },
        }),
        up('Avalanche', 11500, 'Everything ×3. Lob throws four rocks.', 'crown', {
          mods: { '*': { damageMult: 3 }, lob: { fx: { count: 4, spread: 0.6 } } },
        }),
      ]),
      path('Catacombs', 'Stalactites and the falling roof', [
        up('Stalactites', 260, 'Adds Stalactites: fangs of rock drop onto the husks below.', 'spikes', {
          add: { stal: ab(16, 2600, { kind: 'bolt', look: 'shard', color: 0x5d5952, speed: 520, lob: true, pierce: 2 }, 'Stalactites: a fang of rock falls.', { name: 'Stalactites', dtype: 'sharp', gesture: 'q' }) },
        }),
        up('Longer Fangs', 650, 'Stalactites +12 and pierce 4.', 'motes', {
          mods: { stal: { damageAdd: 12, pierceAdd: 2 } },
        }),
        up('Catacombs', 2100, 'ABILITY — Catacombs: the roof erupts and stalactites rain on every husk near the tower.', 'horns', {
          active: { name: 'Catacombs', desc: 'Stalactites and rock rain down all around the tower.', cooldown: 40000, cast: ab(160, 0, { kind: 'nova', radius: 260, color: 0x9b4dff }, 'Catacombs.', { dtype: 'sharp' }) },
        }),
        up('Cave-in', 5000, 'Stalactites ×2.5, three at a time.', 'gold-trim', {
          mods: { stal: { damageMult: 2.5, fx: { count: 3, spread: 0.5 } } },
        }),
        up('Collapse', 14000, 'Everything ×3. The whole roof comes down.', 'crown', {
          mods: { '*': { damageMult: 3 } },
          active: { name: 'Collapse', desc: 'The ceiling falls in: stalactites, rock and slabs crash down on the road.', cooldown: 40000, cast: ab(420, 0, { kind: 'nova', radius: 300, color: 0x9b4dff }, 'Collapse.', { dtype: 'sharp', rider: { knockback: 40 } }) },
        }),
      ]),
      path('Statue', 'Slabs on the road and a falling statue', [
        up('Rock Formation', 220, 'Adds Rock Formation: a stone slab rises across the road; husks must chew through it.', 'bricks', {
          add: { slab: ab(0, 8000, { kind: 'barrier', ms: 6000, hp: 140, color: 0x8a857d, label: 'slab' }, 'Rock Formation: a slab across the road.', { name: 'Rock Formation', gesture: 'e' }) },
        }),
        up('Statue', 600, 'Adds Statue: the shaman turns to stone and slams down in a quake.', 'runes', {
          add: { statue: ab(30, 4000, { kind: 'splash', radius: 100, color: 0x5d5952, shape: 'crater' }, 'Statue: a stone slam.', { name: 'Statue', dtype: 'blast', rider: { knockback: 30 }, gesture: 'r' }) },
        }),
        up('Earth-rend', 2100, 'Adds Earth-rend: a geyser bursts under the road and hurls husks back.', 'crystals', {
          add: { rend: ab(40, 5000, { kind: 'splash', radius: 80, color: 0x5fb6e8, shape: 'geyser' }, 'Earth-rend: a geyser out of the road.', { name: 'Earth-rend', rider: { knockback: 50 }, gesture: 'f' }) },
        }),
        up('Granite', 5000, 'Statue ×2.5; slabs twice as tough.', 'gold-trim', {
          mods: { statue: { damageMult: 2.5 }, slab: { fx: { hp: 280 } } },
        }),
        up('Monolith', 14000, 'Everything ×3. The Statue and Earth-rend strike twice as often.', 'crown', {
          mods: { '*': { damageMult: 3 }, statue: { cooldownMult: 0.5 }, rend: { cooldownMult: 0.5 } },
        }),
      ]),
    ],
  },
  romance: {
    cost: 165, range: 230, role: 'attack', body: { kind: 'ground' },
    blurb: 'A pink gentleman in a fedora. A heart-barrelled pistol, a box of chocolates, and a stolen kiss.',
    signature: { name: 'Vulnerable', desc: 'Every heart leaves its husk blushing: it takes more from everything for a while.' },
    traits: {},
    attacks: {
      bite: ab(13, 600, { kind: 'bolt', look: 'dart', color: 0xff5fa2, speed: 640 }, 'Love Bite: a heart that bites.', { name: 'Love Bite', rider: { weaken: { mult: 1.1, ms: 3000 } } }),
    },
    paths: [
      path('Love Bite', 'Sharper hearts, deeper blushes', [
        up('Steady Hand', 150, 'Love Bite +7.', 'motes', {
          mods: { bite: { damageAdd: 7 } },
        }),
        up('Heartseeker', 480, 'Love Bite fires 30% sooner.', 'sparks', {
          mods: { bite: { cooldownMult: 0.7 } },
        }),
        up('Red Blush', 1500, 'Love Bite ×2; bitten husks take ×1.25.', 'gold-trim', {
          mods: { bite: { damageMult: 2, rider: { weaken: { mult: 1.25, ms: 4000 } } } },
        }),
        up('Crimson Blush', 4200, 'Everything ×2. Bitten husks are exposed.', 'star', {
          mods: { '*': { damageMult: 2 }, bite: { rider: { expose: 2000 } } },
        }),
        up('Heartbreaker', 12000, 'Everything ×3. Love Bite pierces three husks.', 'crown', {
          mods: { '*': { damageMult: 3 }, bite: { fx: { pierce: 3 } } },
        }),
      ]),
      path('Shoot Your Shot', 'Kisses, the make-out and the date', [
        up('Smooch', 220, 'Adds Smooch: a kiss that throws its husk back up the road.', 'flame', {
          add: { smooch: ab(18, 4000, { kind: 'splash', radius: 60, color: 0xd81b4a, shape: 'strike' }, 'Smooch: kissed and flung.', { name: 'Smooch', rider: { knockback: 70 }, gesture: 'e' }) },
        }),
        up('Lingering Kiss', 560, 'Smooch stuns its husks 0.6s.', 'chains', {
          mods: { smooch: { rider: { stun: 600 } } },
        }),
        up('Shoot Your Shot!', 2000, 'ABILITY — Shoot Your Shot!: every husk near the tower is swept into a date and held.', 'horns', {
          active: { name: 'Shoot Your Shot!', desc: 'A dating sim for every husk in range: held still, then struck.', cooldown: 40000, cast: ab(140, 0, { kind: 'splash', radius: 240, color: 0xff9cc8, shape: 'strike' }, 'Shoot Your Shot!', { rider: { stun: 2500 } }) },
        }),
        up('Make-out', 5200, 'Adds Make-out: a long, heavy kiss on the toughest husk in reach.', 'eye', {
          add: { makeout: ab(90, 3000, { kind: 'splash', radius: 50, color: 0x5a1f45, shape: 'strike' }, 'Make-out: they swoon.', { name: 'Make-out', rider: { stun: 1200 }, gesture: 'f' }) },
        }),
        up('Swoon', 14000, 'Everything ×3. The Make-out lands twice as hard.', 'crown', {
          mods: { '*': { damageMult: 3 }, makeout: { damageMult: 2 } },
          active: { name: 'Swoon', desc: 'The perfect date: every husk in range is held, then swoons.', cooldown: 40000, cast: ab(420, 0, { kind: 'splash', radius: 280, color: 0xd81b4a, shape: 'strike' }, 'Swoon.', { rider: { stun: 3500 } }) },
        }),
      ]),
      path('Chocolates', 'Truffles, goo and sticky fingers', [
        up('Box of Chocolates', 260, 'Adds Box of Chocolates: a lobbed burst of gooey truffles.', 'coins', {
          add: { chocolates: ab(10, 2600, { kind: 'splash', radius: 70, color: 0x5a2f1b, shape: 'strike' }, 'Box of Chocolates: a gooey mess.', { name: 'Box of Chocolates', rider: { burn: 3000, slow: { mult: 0.7, ms: 2000 } }, gesture: 'r' }) },
        }),
        up('Assorted Fillings', 620, 'Chocolates ×2 and splash wider.', 'gears', {
          mods: { chocolates: { damageMult: 2, fx: { radius: 90 } } },
        }),
        up('Molten Centre', 1800, 'Chocolates burn longer; gooey husks take ×1.2.', 'spikes', {
          mods: { chocolates: { rider: { burn: 5000, weaken: { mult: 1.2, ms: 4000 } } } },
        }),
        up('Luxury Box', 4800, 'Chocolates ×3 and come 40% sooner.', 'gold-trim', {
          mods: { chocolates: { damageMult: 3, cooldownMult: 0.6 } },
        }),
        up('Valentine', 13000, 'Everything ×3. Gooey husks pay double if they die soon.', 'crown', {
          mods: { '*': { damageMult: 3 }, chocolates: { rider: { gild: 2 } } },
        }),
      ]),
    ],
  },
  joviality: {
    cost: 160, range: 210, role: 'support', body: { kind: 'ground' },
    blurb: 'A Christmas elf. Glass ornaments that burst into shards, gifts for the towers around it, and a tree full of presents.',
    signature: { name: 'Ornament', desc: 'Every ornament bursts where it lands into shards that hurt every husk close by.' },
    traits: {},
    attacks: {
      ornament: ab(14, 750, { kind: 'bolt', look: 'orb', color: 0xd92b2b, speed: 560, size: 1.1, splash: 50, splashMult: 0.8 }, 'Ornament: a glass bauble that shatters into shards.', { name: 'Ornament' }),
    },
    paths: [
      path('Ornaments', 'More glass, and sharper', [
        up('Sharper Glass', 140, 'Ornaments +6; the burst reaches 30% wider.', 'motes', {
          mods: { ornament: { damageAdd: 6, fx: { splash: 65 } } },
        }),
        up('Box of Baubles', 450, 'Throws three ornaments at once.', 'sparks', {
          mods: { ornament: { fx: { count: 3, spread: 0.35 } } },
        }),
        up('Shatterproof', 1400, 'Ornaments ×2 and bounce on to two more husks.', 'crystals', {
          mods: { ornament: { damageMult: 2, fx: { bounces: 2 } } },
        }),
        up('Crystal Star', 3900, 'Everything ×2. Shattered husks take ×1.25 from everything for 3s.', 'star', {
          mods: { '*': { damageMult: 2 }, ornament: { rider: { weaken: { mult: 1.25, ms: 3000 } } } },
        }),
        up('Grand Garland', 11500, 'Everything ×3. Ornaments throw 30% sooner.', 'crown', {
          mods: { '*': { damageMult: 3 }, ornament: { cooldownMult: 0.7 } },
        }),
      ]),
      path('Christmas', 'Pacify, presents and the tree', [
        up('Pacify', 260, 'Adds Pacify: a spinning candy-cane ring that cuts husks round the tower.', 'orbit', {
          add: { pacify: ab(10, 400, { kind: 'aura', radius: 110, color: 0xff3b3b, look: 'orbit' }, 'Pacify: the candy cane spins.', { name: 'Pacify', gesture: 'f' }) },
        }),
        up('Presents', 650, 'Adds Presents: wrapped boxes on the road that burst on the first husks to open them.', 'lantern', {
          add: { presents: ab(60, 5000, { kind: 'trap', count: 2, hits: 2, ms: 12000, color: 0x2fa84f, look: 'mine', blast: 60 }, 'Presents: open with care.', { name: 'Presents', gesture: 'e' }) },
        }),
        up('Merry Christmas!', 2000, 'ABILITY — Merry Christmas to All!: a tree drops presents worth 120 gold.', 'star', {
          active: { name: 'Merry Christmas to All!', desc: 'A Christmas tree drops presents: 120 gold.', cooldown: 45000, cast: ab(0, 0, { kind: 'gold', amount: 120, color: 0xffd75e }, 'Presents under the tree.') },
        }),
        up('Candy Cane', 5000, 'Pacify ×3 and spins 40% wider. Presents ×2.', 'spikes', {
          mods: { pacify: { damageMult: 3, fx: { radius: 155 } }, presents: { damageMult: 2 } },
        }),
        up('Christmas Morning', 13000, 'Everything ×3. The tree gives 400 gold.', 'crown', {
          mods: { '*': { damageMult: 3 } },
          active: { name: 'Christmas Morning', desc: 'Every present at once: 400 gold.', cooldown: 45000, cast: ab(0, 0, { kind: 'gold', amount: 400, color: 0xffd75e }, 'Christmas morning.') },
        }),
      ]),
      path('Gift!', 'Gifts for the towers around it', [
        up('Stocking Stuffer', 200, 'Adds Gift!: towers within 160px fire 20% faster for 4s.', 'sack', {
          add: { gift: ab(0, 6000, { kind: 'rally', radius: 160, ms: 4000, fireRateMult: 1.2, color: 0x2fa84f }, 'Gift!: a present for every tower near it.', { name: 'Gift!', gesture: 'e' }) },
        }),
        up('Bigger Bows', 520, 'Gifts also add +20% damage, and come 25% sooner.', 'gold-trim', {
          mods: { gift: { cooldownMult: 0.75, fx: { damageMult: 1.2 } } },
        }),
        up('Wishlist', 1700, 'Gifts fire ×1.5 and hit ×1.3, and reach 220px.', 'book', {
          mods: { gift: { fx: { radius: 220, fireRateMult: 1.5, damageMult: 1.3 } } },
        }),
        up('Workshop', 4500, 'Gifts reach 260px and add +20% range.', 'gears', {
          mods: { gift: { fx: { radius: 260, rangeMult: 1.2 } } },
        }),
        up('Santa\'s Favourite', 12000, 'Gifts fire ×1.5 and hit ×1.5. Ornaments ×3.', 'halo', {
          mods: { gift: { fx: { fireRateMult: 1.8, damageMult: 1.6 } }, ornament: { damageMult: 3 } },
        }),
      ]),
    ],
  },
  friction: {
    cost: 140, range: 170, role: 'attack', body: { kind: 'ground' },
    blurb: 'A street thug on flint ice skates. Spark dashes through the line, scratch loops that blow, and a fault that shakes the road.',
    signature: { name: 'Build-up', desc: 'Spark Slide hits harder the longer the tower keeps firing: its sparks burn.' },
    traits: {},
    attacks: {
      slide: ab(9, 800, { kind: 'line', length: 170, width: 34, color: 0xffd25a }, 'Spark Slide: a dash of sparks down the road.', { name: 'Spark Slide', rider: { burn: 1500 } }),
    },
    paths: [
      path('Spark Slide', 'Faster, hotter dashes', [
        up('Flint Edges', 130, 'Spark Slide +5 and burns longer.', 'sparks', {
          mods: { slide: { damageAdd: 5, rider: { burn: 2500 } } },
        }),
        up('Double Back', 420, 'Spark Slide fires 30% sooner.', 'motes', {
          mods: { slide: { cooldownMult: 0.7 } },
        }),
        up('Wall Grind', 1300, 'Adds Wall Grind: a shower of grinding sparks over the road.', 'gears', {
          add: { grind: ab(6, 260, { kind: 'aura', radius: 120, color: 0xb9c0cc, look: 'pulse' }, 'Wall Grind: sparks off the blades.', { name: 'Wall Grind', gesture: 'e' }) },
        }),
        up('White Hot', 3600, 'Everything ×2. Sparks expose what they burn.', 'flame', {
          mods: { '*': { damageMult: 2 }, slide: { rider: { expose: 2000 } } },
        }),
        up('Friction Burn', 11000, 'Everything ×3. Spark Slide reaches 260px.', 'crown', {
          mods: { '*': { damageMult: 3 }, slide: { fx: { length: 260 } } },
        }),
      ]),
      path('Final Fault', 'Crack the road', [
        up('Tremor', 260, 'Spark Slide knocks husks back.', 'bricks', {
          mods: { slide: { rider: { knockback: 30 } } },
        }),
        up('Ride the Fault', 650, 'Everything fires 25% sooner.', 'sparks', {
          mods: { '*': { cooldownMult: 0.75 } },
        }),
        up('Fault Line', 2000, 'ABILITY — Final Fault: the road cracks, then slips, tossing every husk near the tower.', 'horns', {
          active: { name: 'Final Fault', desc: 'The fault slips: husks around the tower are tossed about and stunned.', cooldown: 40000, cast: ab(120, 0, { kind: 'nova', radius: 260, color: 0xff2a10 }, 'Final Fault.', { rider: { stun: 2500 } }) },
        }),
        up('Aftershock', 5200, 'Everything ×2.5. Husks hit by Spark Slide are slowed.', 'chains', {
          mods: { '*': { damageMult: 2.5 }, slide: { rider: { slow: { mult: 0.75, ms: 1500 } } } },
        }),
        up('The Big One', 14500, 'Everything ×3. The fault slips twice as hard.', 'crown', {
          mods: { '*': { damageMult: 3 } },
          active: { name: 'The Big One', desc: 'The whole road slips: everything near the tower is thrown and stunned.', cooldown: 40000, cast: ab(380, 0, { kind: 'nova', radius: 320, color: 0xff2a10 }, 'The Big One.', { rider: { stun: 3500 } }) },
        }),
      ]),
      path('Build-up', 'Scratches that close and blow', [
        up('Scratch Loop', 220, 'Adds Scratch Loop: a closed scratch on the road blows and keeps burning.', 'spikes', {
          add: { loop: ab(10, 3200, { kind: 'zone', radius: 70, ms: 4000, color: 0xb3200c, shape: 'lava' }, 'Scratch Loop: burning ground.', { name: 'Build-up' }) },
        }),
        up('Figure 8', 600, 'Adds Figure 8: a blur that cuts every husk near the tower.', 'orbit', {
          add: { eight: ab(22, 2600, { kind: 'nova', radius: 100, color: 0x6c6f79 }, 'Figure 8: a blur of blades.', { name: 'Figure 8', gesture: 'r' }) },
        }),
        up('Spark Dance', 1900, 'Adds Spark Dance: a spinning spray of sparks.', 'star', {
          add: { dance: ab(8, 1800, { kind: 'bolt', look: 'star', color: 0xff8a1e, speed: 420, count: 8, spread: 6.28 }, 'Spark Dance: sparks in every direction.', { name: 'Spark Dance', gesture: 'f' }) },
        }),
        up('Hot Ground', 4800, 'Scratch Loop and Spark Dance ×2.5.', 'gold-trim', {
          mods: { loop: { damageMult: 2.5 }, dance: { damageMult: 2.5 } },
        }),
        up('Wildfire Rink', 13500, 'Everything ×3. Spark Dance throws twice as many sparks.', 'crown', {
          mods: { '*': { damageMult: 3 }, dance: { fx: { count: 16 } } },
        }),
      ]),
    ],
  },
  goo: {
    cost: 140, range: 190, role: 'control', body: { kind: 'ground' },
    blurb: 'A blobby caretaker in a straw hat. Sends out Slammy, Sticky and Stocky to slam, stick and soak the road.',
    signature: { name: 'Slime Time', desc: 'Slammy slams the road; every slam leaves goo that slows husks 20% for 2s.' },
    traits: {},
    attacks: {
      slammy: ab(14, 900, { kind: 'nova', radius: 60, color: 0xa86cff }, 'Slammy: a hammerhead slam where the husks are.', { name: 'Slammy', rider: { slow: { mult: 0.8, ms: 2000 } } }),
    },
    paths: [
      path('Sticky', 'Puddles and trails that hold the road', [
        up('Sticky', 130, 'Adds Sticky: a honey-drip puddle that slows 40%.', 'motes', {
          add: { sticky: ab(3, 2400, { kind: 'zone', radius: 62, ms: 4500, color: 0xf2c93a, shape: 'lava' }, 'Sticky: a slowing puddle.', { name: 'Sticky', rider: { slow: { mult: 0.6, ms: 1200 } } }) },
        }),
        up('Frosty', 420, 'Slammy shatters slows: husks it hits are frosted.', 'crystals', {
          mods: { slammy: { rider: { frost: 1, chance: 0.4 } } },
        }),
        up('Bigger Puddles', 1300, 'Sticky\'s puddles reach 40% wider and slow harder.', 'orbit', {
          mods: { sticky: { fx: { radius: 88 }, rider: { slow: { mult: 0.45, ms: 1500 } } } },
        }),
        up('Fiery', 3600, 'Everything ×2. Sticky\'s puddles burn.', 'flame', {
          mods: { '*': { damageMult: 2 }, sticky: { rider: { burn: 2000 } } },
        }),
        up('Bog of Slime', 11000, 'Everything ×3. Puddles twice as often.', 'crown', {
          mods: { '*': { damageMult: 3 }, sticky: { cooldownMult: 0.5 } },
        }),
      ]),
      path('Slammy', 'Hammerhead slams', [
        up('Heavier Hammer', 260, 'Slammy +8.', 'bricks', {
          mods: { slammy: { damageAdd: 8 } },
        }),
        up('Furious', 650, 'Slammy slams 30% sooner and 40% wider.', 'horns', {
          mods: { slammy: { cooldownMult: 0.7, fx: { radius: 84 } } },
        }),
        up('Slime Rain', 2000, 'ABILITY — Slime Rain: slimes fall on every husk near the tower.', 'shield', {
          active: { name: 'Slime Rain', desc: 'Slimes rain down: husks near the tower are slammed and slowed.', cooldown: 40000, cast: ab(110, 0, { kind: 'nova', radius: 240, color: 0x5fd35a }, 'Slime Rain.', { rider: { slow: { mult: 0.6, ms: 3000 } } }) },
        }),
        up('Friendly', 5200, 'Everything ×2.5. Slammy splits into three slams.', 'star', {
          mods: { '*': { damageMult: 2.5 }, slammy: { fx: { count: 3 } } },
        }),
        up('Downpour', 14500, 'Everything ×3. Fifty slimes: the rain reaches farther, slams harder and stuns.', 'crown', {
          mods: { '*': { damageMult: 3 }, slammy: { rider: { stun: 600 } } },
          active: { name: 'Downpour', desc: 'Fifty slimes fall: everything near the tower is slammed, stunned and slowed.', cooldown: 40000, cast: ab(340, 0, { kind: 'nova', radius: 320, color: 0x5fd35a }, 'Downpour.', { rider: { stun: 1500, slow: { mult: 0.5, ms: 3000 } } }) },
        }),
      ]),
      path('Stocky', 'A cube that soaks and spits', [
        up('Stocky', 220, 'Adds Stocky: spits caught goo at husks.', 'gears', {
          add: { stocky: ab(10, 1100, { kind: 'bolt', look: 'orb', color: 0x4aa8ff, speed: 560, size: 1.1 }, 'Stocky: a spat-back gob.', { name: 'Stocky' }) },
        }),
        up('Slime Snack', 600, 'Everything fires 25% sooner.', 'sparks', {
          mods: { '*': { cooldownMult: 0.75 } },
        }),
        up('Slippery Slide', 1900, 'Stocky spits three gobs at once.', 'chains', {
          mods: { stocky: { fx: { count: 3, spread: 0.5 } } },
        }),
        up('Big Cube', 4800, 'Stocky and Slammy ×2.5.', 'gold-trim', {
          mods: { stocky: { damageMult: 2.5 }, slammy: { damageMult: 2.5 } },
        }),
        up('Keeper of Slimes', 13500, 'Everything ×3. Stocky\'s gobs slow husks.', 'crown', {
          mods: { '*': { damageMult: 3 }, stocky: { rider: { slow: { mult: 0.7, ms: 1500 } } } },
        }),
      ]),
    ],
  },
  mute: {
    cost: 160, range: 220, role: 'attack', body: { kind: 'ground' },
    blurb: 'Silence: a black-and-white assassin with a pistol and a reverse-grip knife. Hollow points, a silencing Sanctuary and Muffle\'s barrage.',
    signature: { name: 'Deadly Focus', desc: 'Technique rounds leave husks brittle: every hit they take lands +2 for a moment.' },
    traits: {},
    attacks: {
      technique: ab(10, 480, { kind: 'bolt', look: 'dart', color: 0xdedede, speed: 920 }, 'Technique: a pistol round.', { name: 'Technique', rider: { brittle: { add: 2, ms: 1500 } } }),
    },
    paths: [
      path('Hollow Point', 'White rounds and the red plus', [
        up('Hollow Points', 150, 'Technique +6 and leaves husks exposed.', 'motes', {
          mods: { technique: { damageAdd: 6, rider: { expose: 2000 } } },
        }),
        up('Red Plus', 480, 'Marked husks take ×1.25 from everything.', 'eye', {
          mods: { technique: { rider: { weaken: { mult: 1.25, ms: 3000 } } } },
        }),
        up('Knife Work', 1500, 'Adds Knife: a stab at every husk right beside the tower.', 'spikes', {
          add: { knife: ab(40, 900, { kind: 'nova', radius: 80, color: 0xf2f2ee }, 'Knife: a reverse-grip stab.', { name: 'Knife', gesture: 'click' }) },
        }),
        up('Marked for Death', 4200, 'Everything ×2. Technique fires 30% sooner.', 'sparks', {
          mods: { '*': { damageMult: 2 }, technique: { cooldownMult: 0.7 } },
        }),
        up('Clean Kill', 12000, 'Everything ×3. The knife reaches farther and exposes what it cuts.', 'crown', {
          mods: { '*': { damageMult: 3 }, knife: { areaMult: 1.4, rider: { expose: 2500 } } },
        }),
      ]),
      path('Sanctuary', 'A black-and-white circle on the road', [
        up('Sanctuary', 240, 'Adds Sanctuary: a silent circle on the road that slows husks 40%.', 'halo', {
          add: { sanctuary: ab(4, 8000, { kind: 'zone', radius: 110, ms: 5000, color: 0x8a8a90, shape: 'smoke' }, 'Sanctuary: a silencing circle.', { name: 'Sanctuary', rider: { slow: { mult: 0.6, ms: 800 } }, gesture: 'r' }) },
        }),
        up('Silent Ground', 600, 'Husks in the Sanctuary take ×1.2 from everything.', 'eye', {
          mods: { sanctuary: { rider: { weaken: { mult: 1.2, ms: 1200 } } } },
        }),
        up('Detonate', 1900, 'ABILITY — Detonate: every mark on every husk near the tower goes off.', 'horns', {
          active: { name: 'Detonate', desc: 'Every marked husk around the tower takes a black-and-white blast.', cooldown: 30000, cast: ab(160, 0, { kind: 'nova', radius: 240, color: 0xe0141e }, 'Detonate.', { rider: { weaken: { mult: 1.3, ms: 4000 } } }) },
        }),
        up('Deadly Focus', 4500, 'Technique ×1.8; its brittleness doubles.', 'orbit', {
          mods: { technique: { damageMult: 1.8, rider: { brittle: { add: 4, ms: 2000 } } } },
        }),
        up('Black and White', 13000, 'Everything ×3. The Sanctuary stuns some of what walks in; Detonate hits all three marks at once.', 'crown', {
          mods: { '*': { damageMult: 3 }, sanctuary: { rider: { stun: 600, chance: 0.3 } } },
          active: { name: 'Black and White', desc: 'Every husk around the tower is silenced, marked and detonated in one blast.', cooldown: 30000, cast: ab(480, 0, { kind: 'nova', radius: 280, color: 0xe0141e }, 'Black and White.', { rider: { weaken: { mult: 1.5, ms: 5000 }, bleed: 3000 } }) },
        }),
      ]),
      path('Muffle', 'A barrage of slices, and the execution', [
        up('Muffle', 260, 'Adds Muffle: a barrage of five quick rounds.', 'gears', {
          add: { muffle: ab(5, 3000, { kind: 'bolt', look: 'dart', color: 0xd4d8de, speed: 980, count: 5, spread: 0.2 }, 'Muffle: a barrage of rounds.', { name: 'Muffle', gesture: 'q' }) },
        }),
        up('Fifteen Rounds', 650, 'Muffle fires ten more rounds.', 'sparks', {
          mods: { muffle: { countAdd: 10 } },
        }),
        up('Slices', 1900, 'Muffle\'s rounds leave husks bleeding.', 'chains', {
          mods: { muffle: { rider: { bleed: 3000 } } },
        }),
        up('Execution', 4800, 'Adds Execution: five stabs that finish a husk under 18% health.', 'gold-trim', {
          add: { execution: ab(0, 5000, { kind: 'execute', thresholdFrac: 0.18, color: 0xe0141e }, 'Execution: five stabs in black and white.', { name: 'Execution', gesture: 'q' }) },
        }),
        up('Heavy Bleeding', 13500, 'Everything ×3. Muffle\'s rounds take 2% of a husk\'s health.', 'crown', {
          mods: { '*': { damageMult: 3 }, muffle: { rider: { pct: 0.02 } } },
        }),
      ]),
    ],
  },
  laser: {
    cost: 170, range: 280, role: 'attack', body: { kind: 'ground' },
    blurb: 'A gunmetal sniper with a red visor. A piercing laser down the road, prisms that split it, a tripwire that marks, and a charged splice.',
    signature: { name: 'Reflection', desc: 'Refraction pierces every husk on its line.' },
    traits: {},
    attacks: {
      refraction: ab(20, 1300, { kind: 'line', length: 300, width: 10, color: 0xff2a4a }, 'Refraction: a piercing laser.', { name: 'Refraction' }),
    },
    paths: [
      path('Refraction', 'Harder with every bounce', [
        up('Focusing Lens', 150, 'Refraction +10 and reaches farther.', 'motes', {
          mods: { refraction: { damageAdd: 10 } },
          range: 1.1,
        }),
        up('Bank Shot', 480, 'Refraction ×1.6 and fires 20% sooner.', 'sparks', {
          mods: { refraction: { damageMult: 1.6, cooldownMult: 0.8 } },
        }),
        up('Double Bounce', 1500, 'Refraction ×2. It fires 25% sooner.', 'halo', {
          mods: { refraction: { damageMult: 2, cooldownMult: 0.75 } },
        }),
        up('Ricochet', 4200, 'Everything ×2. Refraction crits: 25% for ×2.', 'gold-trim', {
          mods: { '*': { damageMult: 2 } },
          traits: { crit: { chance: 0.25, mult: 2 } },
        }),
        up('Total Reflection', 13000, 'Everything ×3. Refraction ×1.5.', 'crown', {
          mods: { '*': { damageMult: 3 }, refraction: { damageMult: 1.5 } },
        }),
      ]),
      path('Molecular Splice', 'The most devastating laser possible', [
        up('Capacitors', 260, 'Refraction ×1.4.', 'gears', {
          mods: { refraction: { damageMult: 1.4 } },
        }),
        up('Photon Step', 700, 'Refraction fires 30% sooner.', 'motes', {
          mods: { refraction: { cooldownMult: 0.7 } },
        }),
        up('Molecular Splice', 2100, 'ABILITY — Molecular Splice: a huge laser down the whole road.', 'horns', {
          active: { name: 'Molecular Splice', desc: 'A charged laser that pierces every husk along a long line.', cooldown: 30000, cast: ab(320, 0, { kind: 'line', length: 520, width: 30, color: 0xff2a4a }, 'Molecular Splice.', { gesture: 'q' }) },
        }),
        up('Overcharge', 5200, 'Everything ×2.5. Refraction leaves husks exposed.', 'gold-trim', {
          mods: { '*': { damageMult: 2.5 }, refraction: { rider: { expose: 2000 } } },
        }),
        up('Annihilation Beam', 14000, 'Everything ×3. Molecular Splice ×2.', 'crown', {
          mods: { '*': { damageMult: 3 } },
          active: { name: 'Annihilation Beam', desc: 'A charged laser that cuts every husk along the road.', cooldown: 30000, cast: ab(1000, 0, { kind: 'line', length: 700, width: 40, color: 0xff2a4a }, 'Annihilation Beam.', { gesture: 'q' }) },
        }),
      ]),
      path('Prism', 'One beam into many', [
        up('Prism', 240, 'Adds Prism: a laser that splits into three piercing beams.', 'crystals', {
          add: { prism: ab(10, 2600, { kind: 'bolt', look: 'needle', color: 0x9fe8ff, speed: 1100, count: 3, spread: 0.35, pierce: 3 }, 'Prism: one beam split three ways.', { name: 'Prism', gesture: 'e' }) },
        }),
        up('Tripwire', 620, 'Adds Tripwire: a beam across the road that hurts and marks husks.', 'gears', {
          add: { tripwire: ab(6, 1000, { kind: 'beam', color: 0xff7a8a, width: 3, ms: 3000 }, 'Tripwire: a beam across the road.', { name: 'Tripwire', rider: { expose: 2500 }, gesture: 'r' }) },
        }),
        up('Faceted Glass', 1800, 'Prism splits into 5 beams and hits ×1.8.', 'spikes', {
          mods: { prism: { countAdd: 2, damageMult: 1.8 } },
        }),
        up('Marked Targets', 4600, 'Everything ×2. Marked husks take ×1.25 from this tower.', 'halo', {
          mods: { '*': { damageMult: 2 } },
          traits: { bully: 1.25 },
        }),
        up('Light Show', 13000, 'Everything ×3. Prism splits into 4 more beams.', 'crown', {
          mods: { '*': { damageMult: 3 }, prism: { countAdd: 4 } },
        }),
      ]),
    ],
  },
  flint: {
    cost: 155, range: 210, role: 'attack', body: { kind: 'ground' },
    blurb: 'A fire-starter in a flint mask. Flaming shards that set husks burning, a blur of throwing hands, a spark-raking strike and a molten eruption.',
    signature: { name: 'Arson', desc: 'Every Flame Starter shard sets its husk burning.' },
    traits: {},
    attacks: {
      starter: ab(9, 600, { kind: 'bolt', look: 'shard', color: 0xff6a14, speed: 640 }, 'Flame Starter: a flaming flint shard.', { name: 'Flame Starter', rider: { burn: 5000 } }),
    },
    paths: [
      path('Flaming Hands', 'A blur of burning shards', [
        up('Quick Hands', 140, 'Flame Starter throws 25% sooner.', 'motes', {
          mods: { starter: { cooldownMult: 0.75 } },
        }),
        up('Flaming Hands', 450, 'Adds Flaming Hands: a rapid barrage of weak shards that set husks burning.', 'sparks', {
          add: { hands: ab(3, 2400, { kind: 'bolt', look: 'shard', color: 0xffb43a, speed: 760, count: 6, spread: 0.25 }, 'Flaming Hands: a blur of shards.', { name: 'Flaming Hands', rider: { burn: 3000 }, gesture: 'e' }) },
        }),
        up('Blazing Blur', 1400, 'Flaming Hands throws 6 more shards and 30% sooner.', 'orbit', {
          mods: { hands: { countAdd: 6, cooldownMult: 0.7 } },
        }),
        up('Wildfire', 4000, 'Everything ×2. Burning husks take ×1.15 from this tower.', 'halo', {
          mods: { '*': { damageMult: 2 } },
          traits: { bully: 1.15 },
        }),
        up('Firestorm', 12000, 'Everything ×3. Flame Starter fires 30% sooner.', 'crown', {
          mods: { '*': { damageMult: 3 }, starter: { cooldownMult: 0.7 } },
        }),
      ]),
      path('Thermal Shock', 'Steel, sparks and the eruption', [
        up('Refining Fire', 220, 'Flame Starter +6: its shards are struck hotter on steel.', 'gears', {
          mods: { starter: { damageAdd: 6 } },
        }),
        up('Hotter Steel', 600, 'Flame Starter ×1.6 and leaves husks exposed.', 'flame', {
          mods: { starter: { damageMult: 1.6, rider: { expose: 2000 } } },
        }),
        up('Thermal Shock', 2000, 'ABILITY — Thermal Shock: a flaming blade stuns every husk around the tower, then they erupt.', 'horns', {
          active: { name: 'Thermal Shock', desc: 'A flaming blade all the way round: husks are stunned 1.5s, then erupt in molten fire.', cooldown: 30000, cast: ab(220, 0, { kind: 'nova', radius: 200, color: 0xd2231a }, 'Thermal Shock.', { rider: { stun: 1500, burn: 4000 } }) },
        }),
        up('Molten Core', 5000, 'Everything ×2.5. Flame Starter burns hit ×1.2 harder.', 'gold-trim', {
          mods: { '*': { damageMult: 2.5 }, starter: { rider: { weaken: { mult: 1.2, ms: 3000 } } } },
        }),
        up('Meltdown', 13500, 'Everything ×3. Thermal Shock erupts ×2.', 'crown', {
          mods: { '*': { damageMult: 3 } },
          active: { name: 'Meltdown', desc: 'The blade cuts the whole road around the tower and every husk on it erupts.', cooldown: 30000, cast: ab(560, 0, { kind: 'nova', radius: 280, color: 0xd2231a }, 'Meltdown.', { rider: { stun: 2000, burn: 5000 } }) },
        }),
      ]),
      path('Firestriker', 'A blade raked down the road', [
        up('Firestriker', 260, 'Adds Firestriker: a blade raked through every husk in a line, setting them burning.', 'sparks', {
          add: { striker: ab(40, 3500, { kind: 'line', length: 210, width: 40, color: 0xff8a1e }, 'Firestriker: a raking strike through everything in a line.', { name: 'Firestriker', rider: { burn: 3000 }, gesture: 'r' }) },
        }),
        up('Struck Hotter', 650, 'Firestriker +25 and burns longer.', 'gears', {
          mods: { striker: { damageAdd: 25, rider: { burn: 4500 } } },
        }),
        up('Flame Trail', 1900, 'Adds Flame Trail: a stretch of road left burning.', 'flame', {
          add: { trail: ab(30, 3500, { kind: 'zone', radius: 65, ms: 3500, color: 0xff6a14, shape: 'fire' }, 'Flame Trail: burning road.', { name: 'Flame Trail', rider: { burn: 2000 } }) },
        }),
        up('Strike Again', 4700, 'Everything ×2. Firestriker strikes 35% sooner.', 'motes', {
          mods: { '*': { damageMult: 2 }, striker: { cooldownMult: 0.65 } },
        }),
        up('Trailblazer', 13000, 'Everything ×3. Firestriker reaches 320px and Flame Trail burns 50% wider.', 'crown', {
          mods: { '*': { damageMult: 3 }, striker: { fx: { length: 320 } }, trail: { areaMult: 1.5 } },
        }),
      ]),
    ],
  },
  steel: {
    cost: 180, range: 200, role: 'attack', body: { kind: 'ground' },
    blurb: 'A military mechanic with a giant wrench. Spider-legged turrets on the road, merged up to a rocket-firing destroyer, and a cargo plane of elites.',
    signature: { name: 'Merging', desc: 'Every turret shot is a slow, heavy shell.' },
    traits: {},
    attacks: {
      shell: ab(16, 1300, { kind: 'bolt', look: 'orb', color: 0xe8b923, speed: 300, size: 1.1 }, 'Turret: a slow, heavy shell.', { name: 'Turret' }),
    },
    paths: [
      path('Merging', 'Single, double, minigun, destroyer', [
        up('Double Turret', 160, 'The turret fires 2.5× as often.', 'gears', {
          mods: { shell: { cooldownMult: 0.4 } },
        }),
        up('Minigun', 500, 'Shells become minigun bursts of 4 rounds.', 'spikes', {
          mods: { shell: { damageMult: 0.6, fx: { salvo: 4, speed: 560 } } },
        }),
        up('Destroyer', 1600, 'Adds a rocket pod: 4 missiles that blow up on the road.', 'horns', {
          add: { rockets: ab(30, 4500, { kind: 'bolt', look: 'orb', color: 0xe0302a, speed: 420, lob: true, splash: 58, salvo: 4 }, 'Rocket pod: four missiles in quick succession.', { name: 'Rocket Pod', gesture: 'e' }) },
        }),
        up('Twin Miniguns', 4400, 'Everything ×2. Bursts are 6 rounds.', 'gold-trim', {
          mods: { '*': { damageMult: 2 }, shell: { fx: { salvo: 6 } } },
        }),
        up('Black Destroyer', 13000, 'Everything ×3. The rocket pod reloads 40% sooner.', 'crown', {
          mods: { '*': { damageMult: 3 }, rockets: { cooldownMult: 0.6 } },
        }),
      ]),
      path('The Behemoth', 'A cargo plane of elite turrets', [
        up('Grease Monkey', 250, 'Shells +8.', 'motes', {
          mods: { shell: { damageAdd: 8 } },
        }),
        up('Laser Sights', 700, 'Reaches 25% farther.', 'sparks', {
          range: 1.25,
        }),
        up('The Behemoth', 2200, 'ABILITY — The Behemoth: crates parachute onto the road and open into elite turrets.', 'horns', {
          active: { name: 'The Behemoth', desc: 'Three elite turrets on the road fire for 60 every 0.6s for 12s.', cooldown: 35000, cast: ab(60, 0, { kind: 'summon', ms: 12000, color: 0x141518, attackMs: 600, attackRange: 200, label: '📦' }, 'The Behemoth drops its crates.', { gesture: 'q' }) },
        }),
        up('Hybrid Turrets', 5400, 'Everything ×2.5. Shells crit: 20% for ×2.', 'gold-trim', {
          mods: { '*': { damageMult: 2.5 } },
          traits: { crit: { chance: 0.2, mult: 2 } },
        }),
        up('Air Superiority', 14500, 'Everything ×3. The Behemoth drops a fleet.', 'crown', {
          mods: { '*': { damageMult: 3 } },
          active: { name: 'Air Superiority', desc: 'Black elites on the road fire for 220 every 0.3s for 15s.', cooldown: 35000, cast: ab(220, 0, { kind: 'summon', ms: 15000, color: 0x141518, attackMs: 300, attackRange: 240, label: '📦' }, 'A fleet of crates.', { gesture: 'q' }) },
        }),
      ]),
      path('Monkeying Around', 'Wrench, boosters and the joystick', [
        up('Monkeying Around', 230, 'Adds the wrench: a swing that knocks husks back down the road.', 'gears', {
          add: { wrench: ab(22, 1400, { kind: 'nova', radius: 80, color: 0x9aa4b0 }, 'Monkeying Around: a wrench swing.', { name: 'Monkeying Around', rider: { knockback: 40 } }) },
        }),
        up('Strap-on', 650, 'Adds Strap-on: a boosted turret rams through the line.', 'sparks', {
          add: { strapon: ab(40, 5000, { kind: 'line', length: 260, width: 34, color: 0xe0302a }, 'Strap-on: a rocket-boosted turret.', { name: 'Strap-on', gesture: 'r' }) },
        }),
        up('Wrangle', 1900, 'Shells and Strap-on ×1.8: every gun on one target.', 'halo', {
          mods: { shell: { damageMult: 1.8 }, strapon: { damageMult: 1.8 } },
        }),
        up('Joystick Pro', 4700, 'Everything ×2. Wrangled husks take ×1.25 from this tower.', 'orbit', {
          mods: { '*': { damageMult: 2 } },
          traits: { bully: 1.25 },
        }),
        up('Chief Engineer', 13500, 'Everything ×3. Strap-on fires 40% sooner.', 'crown', {
          mods: { '*': { damageMult: 3 }, strapon: { cooldownMult: 0.6 } },
        }),
      ]),
    ],
  },
  authority: {
    cost: 190, range: 150, role: 'attack', body: { kind: 'ground' },
    blurb: 'A blue riot cop behind a shield. A baton that cripples, tear gas down the road, protestors and Martial Law.',
    signature: { name: 'Shield Force', desc: 'Every baton swing slows what it hits.' },
    traits: {},
    attacks: {
      baton: ab(14, 900, { kind: 'nova', radius: 90, color: 0x2a5bd7 }, 'Cripple: a baton across the knees.', { name: 'Cripple', rider: { slow: { mult: 0.85, ms: 1500 } } }),
    },
    paths: [
      path('Cripple', 'Baton, taser and the SWAT team', [
        up('Heavy Baton', 180, 'Cripple +6.', 'motes', {
          mods: { baton: { damageAdd: 6 } },
        }),
        up('Kneecapper', 550, 'Cripple ×1.6 and its slow lasts longer.', 'spikes', {
          mods: { baton: { damageMult: 1.6, rider: { slow: { mult: 0.85, ms: 2500 } } } },
        }),
        up('Tase', 1700, 'Adds Tase: three darts that stun.', 'sparks', {
          add: { tase: ab(10, 4500, { kind: 'bolt', look: 'orb', color: 0xffd21a, speed: 700, count: 3, spread: 0.06 }, 'Tase: three darts on wires.', { name: 'Tase', rider: { stun: 1000 }, gesture: 'f' }) },
        }),
        up('Electrified Baton', 4500, 'Everything ×2. Cripple stuns briefly.', 'gold-trim', {
          mods: { '*': { damageMult: 2 }, baton: { rider: { stun: 400 } } },
        }),
        up('SWAT Baton', 13500, 'Everything ×3. Cripple stuns longer.', 'crown', {
          mods: { '*': { damageMult: 3 }, baton: { rider: { stun: 800 } } },
        }),
      ]),
      path('Martial Law', 'Tear gas and the SWAT team', [
        up('Tear Gas', 240, 'Adds Tear Gas: a choking, slowing cloud on the road.', 'motes', {
          add: { gas: ab(5, 5000, { kind: 'zone', radius: 90, ms: 5000, color: 0xc4cf9e, shape: 'smoke' }, 'Tear Gas: a bottle on the road.', { name: 'Tear Gas', rider: { slow: { mult: 0.9, ms: 800 } }, gesture: 'r' }) },
        }),
        up('More Bottles', 650, 'Tear Gas is thrown 30% sooner.', 'gears', {
          mods: { gas: { cooldownMult: 0.7 } },
        }),
        up('Martial Law', 1900, 'Tear Gas ×2. ABILITY — Martial Law: the SWAT team sweeps the road.', 'halo', {
          mods: { gas: { damageMult: 2, rider: { slow: { mult: 0.8, ms: 1000 } } } },
          active: { name: 'Martial Law', desc: 'The SWAT team sweeps the road round the tower: every husk in it is hit and stunned 2s.', cooldown: 30000, cast: ab(160, 0, { kind: 'nova', radius: 200, color: 0x16181d }, 'Martial Law.', { name: 'Martial Law', rider: { stun: 2000 }, gesture: 'q' }) },
        }),
        up('Choking Cloud', 4800, 'Everything ×2. Gassed husks are weakened.', 'gold-trim', {
          mods: { '*': { damageMult: 2 }, gas: { rider: { weaken: { mult: 1.2, ms: 2000 } } } },
        }),
        up('Riot Control', 13000, 'Everything ×3. ABILITY — Riot Control: the whole road gassed.', 'crown', {
          mods: { '*': { damageMult: 3 } },
          active: { name: 'Riot Control', desc: 'A wall of gas on the road: 120 damage a second for 6s, slowing 40%.', cooldown: 30000, cast: ab(120, 0, { kind: 'zone', radius: 200, ms: 6000, color: 0xc4cf9e, shape: 'smoke' }, 'Riot Control.', { name: 'Riot Control', rider: { slow: { mult: 0.6, ms: 1200 } } }) },
        }),
      ]),
      path('Riot Break', 'An angry crowd up the road', [
        up('Riot Break', 260, 'Adds protestors: an angry crowd that marches up the road.', 'horns', {
          add: { riot: ab(16, 5000, { kind: 'minion', hits: 3, speed: 70, ms: 9000, color: 0xa4512a, look: 'soldier' }, 'Riot Break: protestors with junk weapons.', { name: 'Riot Break', gesture: 'e' }) },
        }),
        up('Angry Mob', 700, 'Protestors come 40% sooner.', 'gears', {
          mods: { riot: { cooldownMult: 0.6 } },
        }),
        up('Makeshift Weapons', 2000, 'Protestors ×2.', 'spikes', {
          mods: { riot: { damageMult: 2 } },
        }),
        up('Revolution', 5200, 'Everything ×2.5. Hits crit: 20% for ×2.', 'gold-trim', {
          mods: { '*': { damageMult: 2.5 } },
          traits: { crit: { chance: 0.2, mult: 2 } },
        }),
        up('Uprising', 14000, 'Everything ×3. Revolutionaries come twice as often.', 'crown', {
          mods: { '*': { damageMult: 3 }, riot: { cooldownMult: 0.5 } },
        }),
      ]),
    ],
  },
  gas: {
    cost: 170, range: 200, role: 'attack', body: { kind: 'ground' },
    blurb: 'A body of glass and steel full of gas. Clouds on the road, ghouls that fog the husks, and a flicked match that sets the whole lot off.',
    signature: { name: 'Gas Bar', desc: 'Every cloud on the road chokes the husks in it and blows when a match lands.' },
    traits: {},
    attacks: {
      cloud: ab(4, 1800, { kind: 'zone', radius: 70, ms: 4000, color: 0xa8d84e, shape: 'smoke' }, 'Gas: a cloud on the road.', { name: 'Gas Cloud' }),
      match: ab(16, 1500, { kind: 'bolt', look: 'needle', color: 0xff7a1a, speed: 420, lob: true, splash: 70 }, 'Chain Reaction: a lit match into the gas.', { name: 'Chain Reaction', rider: { burn: 1500 } }),
    },
    paths: [
      path('Chain Reaction', 'Bigger clouds, bigger blasts', [
        up('Longer Matches', 160, 'Chain Reaction +8.', 'flame', {
          mods: { match: { damageAdd: 8 } },
        }),
        up('Thick Gas', 520, 'Clouds 40% wider; Chain Reaction blasts 40% wider.', 'motes', {
          mods: { cloud: { fx: { radius: 98 } }, match: { fx: { splash: 98 } } },
        }),
        up('Chain Reaction', 1600, 'Chain Reaction ×1.8 and throws two matches.', 'sparks', {
          mods: { match: { damageMult: 1.8, countAdd: 1 } },
        }),
        up('Gas Main', 4500, 'Everything ×2. Blasts leave husks exposed.', 'gold-trim', {
          mods: { '*': { damageMult: 2 }, match: { rider: { expose: 2000 } } },
        }),
        up('Firestorm', 13000, 'Everything ×3. Chain Reaction throws 40% sooner.', 'crown', {
          mods: { '*': { damageMult: 3 }, match: { cooldownMult: 0.6 } },
        }),
      ]),
      path('Rapid Release', 'Everything held, all at once', [
        up('Full of Gas', 240, 'Clouds come 30% sooner.', 'gears', {
          mods: { cloud: { cooldownMult: 0.7 } },
        }),
        up('Pressurised', 650, 'Clouds ×2 and last longer.', 'motes', {
          mods: { cloud: { damageMult: 2, fx: { ms: 6000 } } },
        }),
        up('Rapid Release', 2000, 'ABILITY — Rapid Release: the lid comes off and the whole road fills with gas, then blows.', 'horns', {
          active: { name: 'Rapid Release', desc: 'Gas everywhere, and one match: every husk on the map is caught in the blast.', cooldown: 30000, cast: ab(160, 0, { kind: 'field', color: 0xa8d84e }, 'Rapid Release.', { rider: { burn: 3000 } }) },
        }),
        up('Gasworks', 5000, 'Everything ×2.5. Clouds leave husks exposed.', 'gold-trim', {
          mods: { '*': { damageMult: 2.5 }, cloud: { rider: { expose: 1500 } } },
        }),
        up('Total Release', 13500, 'Everything ×3. Rapid Release blows ×2.', 'crown', {
          mods: { '*': { damageMult: 3 } },
          active: { name: 'Total Release', desc: 'Every last breath of gas, then the match: the whole map goes up twice as hard.', cooldown: 30000, cast: ab(420, 0, { kind: 'field', color: 0xff7a1a }, 'Total Release.', { rider: { burn: 4000, stun: 800 } }) },
        }),
      ]),
      path('Gas Ghouls', 'Wisps that fog and shove', [
        up('Gas Ghouls', 220, 'Adds Gas Ghouls: three wisps that shove husks back and turn them around.', 'orbit', {
          add: { ghouls: ab(2, 4000, { kind: 'bolt', look: 'bubble', color: 0xa8d84e, speed: 320, count: 3, spread: 0.5 }, 'Gas Ghouls: three wisps of gas.', { name: 'Gas Ghouls', rider: { knockback: 30, confuse: 900 }, gesture: 'e' }) },
        }),
        up('Ghoul Pack', 600, 'Gas Ghouls sends 3 more.', 'motes', {
          mods: { ghouls: { countAdd: 3 } },
        }),
        up('Choking Ghouls', 1800, 'Gas Ghouls 30% sooner and leaves husks choking.', 'spikes', {
          mods: { ghouls: { cooldownMult: 0.7, rider: { toxic: { ms: 3000, dps: 4 } } } },
        }),
        up('Haunted Gas', 4600, 'Everything ×2. Gassed husks take ×1.2 from this tower.', 'halo', {
          mods: { '*': { damageMult: 2 } },
          traits: { bully: 1.2 },
        }),
        up('Ghoul Swarm', 13000, 'Everything ×3. Gas Ghouls sends 6 more.', 'crown', {
          mods: { '*': { damageMult: 3 }, ghouls: { countAdd: 6 } },
        }),
      ]),
    ],
  },
  lead: {
    cost: 175, range: 210, role: 'attack', body: { kind: 'ground' },
    blurb: 'A shady gunman who bends lead with magic. A floating bullet that pierces and comes back, a floating arsenal, and guns thrown into shrapnel.',
    signature: { name: 'Hand Gun', desc: 'The slug pierces down the road and comes back for a second pass.' },
    traits: {},
    attacks: {
      slug: ab(14, 1200, { kind: 'bolt', texture: 'proj-lead-bullet', color: 0xc4cad3, speed: 650, pierce: 3, returns: true }, 'Hand Gun: the slug out and back.', { name: 'Hand Gun' }),
    },
    paths: [
      path('Hand Gun', 'The slug that always comes home', [
        up('Heavier Slug', 170, 'Hand Gun +7.', 'motes', {
          mods: { slug: { damageAdd: 7 } },
        }),
        up('Clean Through', 520, 'The slug pierces 3 more husks.', 'spikes', {
          mods: { slug: { pierceAdd: 3 } },
        }),
        up('Quick Hands', 1500, 'Hand Gun fires 40% sooner.', 'sparks', {
          mods: { slug: { cooldownMult: 0.6 } },
        }),
        up('Lead Poisoning', 4400, 'Everything ×2. The slug leaves husks exposed.', 'gold-trim', {
          mods: { '*': { damageMult: 2 }, slug: { rider: { expose: 2000 } } },
        }),
        up('Dead Eye', 13000, 'Everything ×3. The slug crits: 25% for ×2.', 'crown', {
          mods: { '*': { damageMult: 3 } },
          traits: { crit: { chance: 0.25, mult: 2 } },
        }),
      ]),
      path('Disposal', 'Guns thrown into shrapnel', [
        up('Disposal', 240, 'Adds Disposal: a gun thrown onto the road that bursts into shrapnel.', 'gears', {
          add: { disposal: ab(20, 4500, { kind: 'bolt', look: 'shell', color: 0x7d8591, speed: 420, lob: true, splash: 80 }, 'Disposal: a gun blown into shrapnel.', { name: 'Disposal', gesture: 'f' }) },
        }),
        up('Bigger Magazines', 650, 'Disposal ×1.8 and bursts wider.', 'motes', {
          mods: { disposal: { damageMult: 1.8, fx: { splash: 110 } } },
        }),
        up('Bullet Builder', 2000, 'ABILITY — Bullet Builder: a tactical shotgun swallows the road, then blasts it all back out.', 'horns', {
          active: { name: 'Bullet Builder', desc: 'A tactical shotgun blast down the road: every husk in front of the tower is hit hard.', cooldown: 30000, cast: ab(180, 0, { kind: 'line', length: 320, width: 90, color: 0x8fa8ff }, 'Bullet Builder.', { gesture: 'q' }) },
        }),
        up('Shrapnel Storm', 5000, 'Everything ×2.5. Disposal throws 40% sooner.', 'gold-trim', {
          mods: { '*': { damageMult: 2.5 }, disposal: { cooldownMult: 0.6 } },
        }),
        up('Full Arsenal', 13500, 'Everything ×3. Bullet Builder blasts ×2.5.', 'crown', {
          mods: { '*': { damageMult: 3 } },
          active: { name: 'Full Arsenal', desc: 'The shotgun empties everything it ever swallowed down the road.', cooldown: 30000, cast: ab(450, 0, { kind: 'line', length: 400, width: 120, color: 0x8fa8ff }, 'Full Arsenal.', { rider: { stun: 600 }, gesture: 'q' }) },
        }),
      ]),
      path('Barrage of Lead', 'A floating arsenal', [
        up('Pistol', 220, 'Adds a floating Pistol.', 'gears', {
          add: { guns: ab(10, 1500, { kind: 'bolt', texture: 'proj-lead-bullet', color: 0xc4cad3, speed: 760 }, 'Barrage of Lead: a floating pistol.', { name: 'Barrage of Lead', gesture: 'e' }) },
        }),
        up('AR', 600, 'The floating guns fire bursts of 3.', 'spikes', {
          mods: { guns: { damageMult: 0.7, fx: { salvo: 3 } } },
        }),
        up('Shotgun', 1800, 'The floating guns fire 4-pellet spreads.', 'motes', {
          mods: { guns: { countAdd: 3, fx: { spread: 0.5 } } },
        }),
        up('Machine Gun', 4600, 'Everything ×2. Floating guns fire 35% sooner.', 'sparks', {
          mods: { '*': { damageMult: 2 }, guns: { cooldownMult: 0.65 } },
        }),
        up('Four on the Float', 13000, 'Everything ×3. Floating guns fire 6-round bursts.', 'crown', {
          mods: { '*': { damageMult: 3 }, guns: { fx: { salvo: 6 } } },
        }),
      ]),
    ],
  },
  debt: {
    cost: 175, range: 230, role: 'attack', body: { kind: 'ground' },
    blurb: 'A ruthless bounty hunter, eyes lost under his brim. A bolt-action rifle, a claw that drags them in, and hired guns all the way up to a tank.',
    signature: { name: 'Terminal Taxes', desc: 'Every rifle round puts its husk in debt: it takes ×1.15 from this tower for 3s.' },
    traits: {},
    attacks: {
      rifle: ab(22, 1500, { kind: 'bolt', look: 'shell', color: 0xc9a24a, speed: 820 }, 'Bolt Action: one heavy rifle round, then the bolt.', { name: 'Bolt Action', rider: { weaken: { mult: 1.15, ms: 3000 } } }),
    },
    paths: [
      path('Bolt Action', 'One round, made to count', [
        up('Heavy Rounds', 170, 'Bolt Action +9.', 'motes', {
          mods: { rifle: { damageAdd: 9 } },
        }),
        up('Smooth Bolt', 520, 'Bolt Action fires 35% sooner.', 'gears', {
          mods: { rifle: { cooldownMult: 0.65 } },
        }),
        up('Clean Through', 1600, 'Rounds pierce 3 husks and leave them exposed.', 'spikes', {
          mods: { rifle: { pierceAdd: 3, rider: { expose: 2000 } } },
        }),
        up('Collector', 4500, 'Everything ×2. Rounds crit: 20% for ×2.', 'gold-trim', {
          mods: { '*': { damageMult: 2 } },
          traits: { crit: { chance: 0.2, mult: 2 } },
        }),
        up('Paid in Full', 13500, 'Everything ×3. Husks below 15% health are finished off.', 'crown', {
          mods: { '*': { damageMult: 3 } },
          add: { collect: ab(0, 4000, { kind: 'execute', thresholdFrac: 0.15, color: 0x3f7a45 }, 'Paid in Full: the debt is collected.', { name: 'Paid in Full', gesture: 'q' }) },
        }),
      ]),
      path('Hessians', 'Hired guns', [
        up('Hitmen', 240, 'Adds Hitmen: gunmen in black suits stand on the road and spray it.', 'gears', {
          add: { hitmen: ab(8, 7000, { kind: 'summon', ms: 5000, color: 0x1d1f24, attackMs: 400, attackRange: 160, label: '🕴️' }, 'Hitmen: hired guns on the road.', { name: 'Hessians', gesture: 'f' }) },
        }),
        up('More Guns', 650, 'Hitmen ×1.8 and arrive 30% sooner.', 'motes', {
          mods: { hitmen: { damageMult: 1.8, cooldownMult: 0.7 } },
        }),
        up('Gunship', 2000, 'ABILITY — Gunship: a helicopter sweeps the road with its machine gun.', 'horns', {
          active: { name: 'Gunship', desc: 'A helicopter gunship sweeps the road, its door gunner raking every husk under it.', cooldown: 30000, cast: ab(160, 0, { kind: 'line', length: 380, width: 110, color: 0x5a6136 }, 'Gunship.', { gesture: 'f' }) },
        }),
        up('Air Support', 5000, 'Everything ×2.5. Hitmen stay 50% longer.', 'gold-trim', {
          mods: { '*': { damageMult: 2.5 }, hitmen: { fx: { ms: 7500 } } },
        }),
        up('Armored Division', 14000, 'Everything ×3. The Gunship becomes a tank that rolls down the road.', 'crown', {
          mods: { '*': { damageMult: 3 } },
          active: { name: 'Armored Division', desc: 'A tank rolls down the road, cannon and machine gun firing, running over every husk in its way.', cooldown: 30000, cast: ab(420, 0, { kind: 'minion', hits: 40, speed: 120, ms: 9000, color: 0x5a6136, look: 'wolf', size: 2.2 }, 'Armored Division.', { gesture: 'f' }) },
        }),
      ]),
      path('Loan Shark', 'A claw and a kickflip', [
        up('Loan Shark', 230, 'Adds Loan Shark: a claw on a cable snags a husk and the hunter kicks it back.', 'spikes', {
          add: { shark: ab(18, 3500, { kind: 'line', length: 230, width: 30, color: 0x7c828b }, 'Loan Shark: a claw, then a kickflip.', { name: 'Loan Shark', rider: { stun: 400 }, gesture: 'r' }) },
        }),
        up('Cycle of Debt', 620, 'Adds Cycle of Debt: a shotgun blast around the tower.', 'motes', {
          add: { cycle: ab(14, 2600, { kind: 'nova', radius: 90, color: 0x8a6a2e }, 'Cycle of Debt: the shotgun tube answers.', { name: 'Cycle of Debt', gesture: 'e' }) },
        }),
        up('Compound Interest', 1900, 'Loan Shark and Cycle of Debt ×1.8.', 'gears', {
          mods: { shark: { damageMult: 1.8 }, cycle: { damageMult: 1.8 } },
        }),
        up('Debt Collector', 4800, 'Everything ×2. Loan Shark kicks 40% sooner.', 'gold-trim', {
          mods: { '*': { damageMult: 2 }, shark: { cooldownMult: 0.6 } },
        }),
        up('Death and Taxes', 13500, 'Everything ×3. Loan Shark and Cycle of Debt leave husks exposed.', 'crown', {
          mods: { '*': { damageMult: 3 }, shark: { rider: { stun: 400, expose: 3000 } }, cycle: { rider: { expose: 3000 } } },
        }),
      ]),
    ],
  },
  amber: {
    cost: 170, range: 220, role: 'attack', body: { kind: 'ground' },
    blurb: 'A paleontologist with a giant rune strapped to their back and a brush on their belt. A whirled amber sling, mosquito drones that drink, and dinosaurs raised from bone.',
    signature: { name: 'Trapped in Amber', desc: 'Every amber cube sticks: husks it hits are slowed to 80% for 0.8s.' },
    traits: {},
    attacks: {
      sling: ab(14, 1100, { kind: 'bolt', look: 'shard', color: 0xe89a2c, speed: 640 }, 'Amber Sling: a cube of amber, whirled and let fly.', { name: 'Amber Sling', rider: { slow: { mult: 0.8, ms: 800 } } }),
    },
    paths: [
      path('Amber Sling', 'Swing it harder', [
        up('Longer Cord', 160, 'Amber Sling +7.', 'motes', {
          mods: { sling: { damageAdd: 7 } },
        }),
        up('Full Swing', 500, 'Amber Sling fires 35% sooner.', 'orbit', {
          mods: { sling: { cooldownMult: 0.65 } },
        }),
        up('Fossil Core', 1600, 'Cubes shatter on impact, splashing nearby husks.', 'spikes', {
          mods: { sling: { fx: { splash: 55 } } },
        }),
        up('Petrified', 4500, 'Everything ×2. Cubes leave husks exposed.', 'gold-trim', {
          mods: { '*': { damageMult: 2 }, sling: { rider: { slow: { mult: 0.8, ms: 800 }, expose: 2000 } } },
        }),
        up('Ancient Resin', 13500, 'Everything ×3. Hits crit: 25% for ×2.', 'crown', {
          mods: { '*': { damageMult: 3 } },
          traits: { crit: { chance: 0.25, mult: 2 } },
        }),
      ]),
      path('Summon', 'Raised from bone', [
        up('Terror Rune', 240, 'Adds Raptors: a pack of bone velociraptors runs down the road.', 'horns', {
          add: { raptors: ab(10, 6500, { kind: 'minion', hits: 6, speed: 150, ms: 5000, color: 0xeadfc4, look: 'wolf', size: 0.9 }, 'Terror: bone raptors hunt the road.', { name: 'Summon', gesture: 'r' }) },
        }),
        up('Flying Rune', 650, 'Adds Pterodactyl: a bone pterodactyl dives on the road.', 'wings', {
          add: { ptero: ab(18, 5200, { kind: 'splash', radius: 50, color: 0xeadfc4, delayMs: 300 }, 'Flying: a pterodactyl dives.', { name: 'Summon', gesture: 'r' }) },
        }),
        up('Rushing Rune', 2000, 'ABILITY — Triceratops: a bone triceratops charges down the road.', 'horns', {
          active: { name: 'Triceratops', desc: 'A triceratops skeleton the size of a house charges down the road, goring every husk in its way.', cooldown: 30000, cast: ab(180, 0, { kind: 'line', length: 400, width: 120, color: 0xeadfc4 }, 'Rushing: a triceratops charges.', { rider: { stun: 600 }, gesture: 'r' }) },
        }),
        up('Spiked Rune', 5000, 'Everything ×2.5. Raptors hunt in bigger packs.', 'spikes', {
          mods: { '*': { damageMult: 2.5 }, raptors: { cooldownMult: 0.6 } },
        }),
        up('King Rune', 14000, 'Everything ×3. The triceratops becomes the T-Rex: a roar, then a bite down the road.', 'crown', {
          mods: { '*': { damageMult: 3 } },
          active: { name: 'King Rune', desc: 'The T-Rex looms over the road: its roar slows every husk, then its jaws close down the whole road.', cooldown: 30000, cast: ab(450, 0, { kind: 'line', length: 420, width: 150, color: 0xa85a12 }, 'King Rune.', { rider: { slow: { mult: 0.55, ms: 4000 } }, gesture: 'q' }) },
        }),
      ]),
      path('Moskeeters', 'Drones that drink', [
        up('Moskeeters', 230, 'Adds Moskeeters: mosquito drones that home in and drain a husk.', 'gears', {
          add: { mosk: ab(9, 2600, { kind: 'bolt', look: 'bee', color: 0x7c8590, speed: 360, homing: true }, 'Moskeeters: drones that drink.', { name: 'Moskeeters', gesture: 'e' }) },
        }),
        up('Swarm', 620, 'Moskeeters fire 40% sooner.', 'motes', {
          mods: { mosk: { cooldownMult: 0.6 } },
        }),
        up('Ponder', 1900, 'Amber Sling and Moskeeters ×1.8.', 'eye', {
          mods: { sling: { damageMult: 1.8 }, mosk: { damageMult: 1.8 } },
        }),
        up('Bloodsuckers', 4800, 'Everything ×2. Moskeeters leave husks exposed.', 'gold-trim', {
          mods: { '*': { damageMult: 2 }, mosk: { rider: { expose: 2000 } } },
        }),
        up('Jurassic', 13500, 'Everything ×3. Moskeeters pierce 2 husks.', 'crown', {
          mods: { '*': { damageMult: 3 }, mosk: { pierceAdd: 2 } },
        }),
      ]),
    ],
  },
  obsidian: {
    cost: 170, range: 230, role: 'attack', body: { kind: 'ground' },
    blurb: 'An archer of black volcanic glass with a carved bow. Obsidian-tipped arrows, an eagle of glass that circles overhead, blade maelstroms of molted shards, and four eagles that watch the road.',
    signature: { name: 'Eagle Eyed', desc: 'Every arrow pierces one extra husk: knapped obsidian keeps cutting.' },
    traits: {},
    attacks: {
      arrow: ab(14, 900, { kind: 'bolt', texture: 'proj-obs-arrow', color: 0x5a4a78, speed: 760, pierce: 1 }, 'Obsidian Arrow: a glass-tipped arrow.', { name: 'Obsidian Arrow' }),
    },
    paths: [
      path('Full Draw', 'The bow pulled all the way back', [
        up('Heavy Draw', 160, 'Arrows +8 and fly faster.', 'motes', {
          mods: { arrow: { damageAdd: 8, fx: { speed: 980 } } },
        }),
        up('Knapped Edge', 500, 'Arrows pierce 2 more husks.', 'spikes', {
          mods: { arrow: { pierceAdd: 2 } },
        }),
        up('Quick Hands', 1600, 'Arrows loose 35% sooner.', 'sparks', {
          mods: { arrow: { cooldownMult: 0.65 } },
        }),
        up('Volcanic Glass', 4500, 'Everything ×2. Arrows leave husks exposed.', 'gold-trim', {
          mods: { '*': { damageMult: 2 }, arrow: { rider: { expose: 2000 } } },
        }),
        up('True Aim', 13500, 'Everything ×3. Hits crit: 30% for ×2.5.', 'crown', {
          mods: { '*': { damageMult: 3 } },
          traits: { crit: { chance: 0.3, mult: 2.5 } },
        }),
      ]),
      path('They Watch On', 'The eagles of glass', [
        up('Eagle', 230, 'Adds the Eagle: it swoops down the road and slashes husks.', 'wings', {
          add: { eagle: ab(16, 3200, { kind: 'minion', hits: 4, speed: 260, ms: 4000, color: 0x5a4a78, look: 'crow', size: 1 }, 'The eagle swoops.', { name: 'Perch', gesture: 'e' }) },
        }),
        up('Molt', 700, 'Adds Molt: the eagle sheds a maelstrom of glass blades round the tower.', 'crystals', {
          add: { molt: ab(8, 4200, { kind: 'bolt', texture: 'proj-obs-shard', color: 0xb8a0ff, speed: 420, count: 12, spread: Math.PI * 2 }, 'Molt: a maelstrom of shards.', { name: 'Molt', gesture: 'r' }) },
        }),
        up('They Watch On', 2100, 'ABILITY — They Watch On: four eagles watch the road and slash every husk on it.', 'eye', {
          active: { name: 'They Watch On', desc: 'The eagle splits into four that watch the road, swooping on every husk they see.', cooldown: 30000, cast: ab(55, 0, { kind: 'summon', ms: 10000, color: 0x5a4a78, attackMs: 500, attackRange: 220, label: '🦅' }, 'Four eagles watch on.', { gesture: 'q' }) },
        }),
        up('Shard Hoard', 5200, 'Everything ×2.5. Molt sheds twice the blades.', 'gold-trim', {
          mods: { '*': { damageMult: 2.5 }, molt: { countAdd: 12 } },
        }),
        up('Eagle Eyed', 14000, 'Everything ×3. The eagles watch twice as hard.', 'crown', {
          mods: { '*': { damageMult: 3 } },
          active: { name: 'Eagle Eyed', desc: 'Four eagles of glass tear down the road for every husk they see.', cooldown: 30000, cast: ab(150, 0, { kind: 'summon', ms: 12000, color: 0x5a4a78, attackMs: 350, attackRange: 260, label: '🦅' }, 'They watch on.', { gesture: 'q' }) },
        }),
      ]),
      path('Become', 'Trade places with the eagle', [
        up('Glass Feathers', 220, 'Adds Become: the eagle dives onto the tower\'s spot on the road, slicing husks round it.', 'wings', {
          add: { become: ab(20, 3000, { kind: 'splash', radius: 70, color: 0xb8a0ff, shape: 'ring' }, 'Become: a ring of glass slashes.', { name: 'Become', gesture: 'f' }) },
        }),
        up('Shard Slash', 600, 'Become ×1.6 and 30% wider.', 'motes', {
          mods: { become: { damageMult: 1.6, fx: { radius: 90 } } },
        }),
        up('Eye Mark', 1800, 'Become marks husks with the eye: they take ×1.2 from everything.', 'eye', {
          mods: { become: { rider: { weaken: { mult: 1.2, ms: 2500 } } } },
        }),
        up('Swift Wings', 4600, 'Everything ×2. Become slashes 40% sooner.', 'gold-trim', {
          mods: { '*': { damageMult: 2 }, become: { cooldownMult: 0.6 } },
        }),
        up('One With the Eagle', 13000, 'Everything ×3. Become slashes twice in a row.', 'crown', {
          mods: { '*': { damageMult: 3 }, become: { damageMult: 2 } },
        }),
      ]),
    ],
  },
  spore: {
    cost: 165, range: 220, role: 'control', body: { kind: 'ground' },
    blurb: 'A living mushroom warrior. Blasts of spores that Shroom the husks, a spider-legged drone hiding in the field, hidden spore mines, and a whole road gone to mushrooms.',
    signature: { name: 'Sporefield', desc: 'Every Spore Burst leaves the road Shroomed: husks it hits stagger the wrong way for a moment.' },
    traits: {},
    attacks: {
      burst: ab(11, 900, { kind: 'line', length: 260, width: 26, color: 0xb07ae0 }, 'Spore Burst: an instant line of spores.', { name: 'Spore Burst', rider: { confuse: 400, chance: 0.25 } }),
    },
    paths: [
      path('Spore Burst', 'Thicker, wider clouds', [
        up('Dense Spores', 150, 'Spore Burst +7 and reaches further.', 'motes', {
          mods: { burst: { damageAdd: 7, fx: { length: 320 } } },
        }),
        up('Lingering Cloud', 480, 'Adds a spore cloud where each burst lands: it chokes husks inside it.', 'leaves', {
          add: { cloud: ab(5, 1800, { kind: 'zone', radius: 50, ms: 2400, color: 0x9a5cc8, shape: 'smoke' }, 'A lingering cloud of purple spores.', { name: 'Spore Cloud' }) },
        }),
        up('Hypno Spores', 1500, 'Bursts Shroom more often: husks turn round for longer.', 'eye', {
          mods: { burst: { rider: { confuse: 800, chance: 0.45 } } },
        }),
        up('Fruiting Bodies', 4400, 'Everything ×2. Bursts 30% wider.', 'gold-trim', {
          mods: { '*': { damageMult: 2 }, burst: { areaMult: 1.3 } },
        }),
        up('Mycelial Bloom', 13500, 'Everything ×3. Spore clouds last twice as long.', 'crown', {
          mods: { '*': { damageMult: 3 }, cloud: { fx: { ms: 4800 } } },
        }),
      ]),
      path('Sporefield', 'The drone and the field', [
        up('Spore Drone', 230, 'Adds the drone: a spider-legged mushroom scuttles down the road, nipping husks.', 'antenna', {
          add: { drone: ab(12, 3400, { kind: 'minion', hits: 4, speed: 200, ms: 4500, color: 0x9a5cc8, look: 'spider', size: 0.8 }, 'The spore drone scuttles out.', { name: 'Spore Drone', gesture: 'e' }) },
        }),
        up('Shell Game', 700, 'Three decoy drones scuttle out with it, and every one bites.', 'orbit', {
          mods: { drone: { countAdd: 3 } },
        }),
        up('Shroomed Road', 2100, 'ABILITY — Shroom in a Sporefield: the whole road chokes on spores.', 'roots', {
          active: { name: 'Shroom in a Sporefield', desc: 'The tower sinks into the sporefield and a thick purple cloud chokes every husk on the map.', cooldown: 30000, cast: ab(60, 0, { kind: 'field', color: 0xc04ad8 }, 'Every husk chokes on spores.', { rider: { toxic: { ms: 4000, dps: 10 } }, gesture: 'q' }) },
        }),
        up('Overgrown', 5200, 'Everything ×2.5. Drones bite twice as many husks.', 'gold-trim', {
          mods: { '*': { damageMult: 2.5 }, drone: { pierceAdd: 4 } },
        }),
        up('The Sporefield', 14000, 'Everything ×3. The field Shrooms every husk it chokes.', 'crown', {
          mods: { '*': { damageMult: 3 } },
          active: { name: 'The Sporefield', desc: 'The road is lost under mushrooms: every husk on the map chokes and staggers the wrong way.', cooldown: 30000, cast: ab(150, 0, { kind: 'field', color: 0xc04ad8 }, 'The Sporefield.', { rider: { toxic: { ms: 5000, dps: 20 }, confuse: 1500 }, gesture: 'q' }) },
        }),
      ]),
      path('Loaded Spore', 'Mines hidden in the mushrooms', [
        up('Loaded Spore', 220, 'Adds Loaded Spore: spore mines hidden on the road that burst into Shrooming clouds.', 'bubbles', {
          add: { mine: ab(24, 4200, { kind: 'trap', count: 2, hits: 1, ms: 14000, color: 0x7a4a9a, look: 'seed', blast: 55 }, 'Loaded Spore: a hidden spore mine.', { name: 'Loaded Spore', rider: { confuse: 600 }, gesture: 'r' }) },
        }),
        up('Clustered Caps', 600, 'One more mine per drop, and the blasts reach 25% further.', 'motes', {
          mods: { mine: { countAdd: 1, areaMult: 1.25 } },
        }),
        up('Decompose', 1800, 'Mines leave husks rotting: they take ×1.2 from everything.', 'roots', {
          mods: { mine: { rider: { confuse: 600, weaken: { mult: 1.2, ms: 3000 } } } },
        }),
        up('Spore Bed', 4600, 'Everything ×2. Mines drop 40% sooner.', 'gold-trim', {
          mods: { '*': { damageMult: 2 }, mine: { cooldownMult: 0.6 } },
        }),
        up('Puffball Field', 13000, 'Everything ×3. Each mine bursts on 2 husks.', 'crown', {
          mods: { '*': { damageMult: 3 }, mine: { pierceAdd: 1 } },
        }),
      ]),
    ],
  },
  nature: {
    cost: 165, range: 210, role: 'attack', body: { kind: 'ground' },
    blurb: 'A peaceful nature being with a lotus on their head. Thorns grown where the husks walk, cows that stampede down the road, a red wolf, and a natural apocalypse.',
    signature: { name: 'Cycle of Life', desc: 'Every thorn bed it grows lingers on the road, stinging every husk that walks through it.' },
    traits: {},
    attacks: {
      thorn: ab(5, 1300, { kind: 'zone', radius: 42, ms: 3000, color: 0x9a6a3a, shape: 'mold' }, 'Thorn Prod: a bed of thorns grows on the road.', { name: 'Thorn Prod' }),
    },
    paths: [
      path('Thorn Prod', 'Grown over grass', [
        up('Deep Roots', 160, 'Thorn beds hurt 60% more.', 'roots', {
          mods: { thorn: { damageMult: 1.6 } },
        }),
        up('Overgrowth', 500, 'Thorn beds grow 35% sooner and 30% wider.', 'leaves', {
          mods: { thorn: { cooldownMult: 0.65, fx: { radius: 55 } } },
        }),
        up('Pollen', 1600, 'Thorns slow the husks that walk them.', 'spikes', {
          mods: { thorn: { rider: { slow: { mult: 0.75, ms: 700 } } } },
        }),
        up('Briar Patch', 4500, 'Everything ×2. Thorns leave husks exposed.', 'gold-trim', {
          mods: { '*': { damageMult: 2 }, thorn: { rider: { slow: { mult: 0.75, ms: 700 }, expose: 2000 } } },
        }),
        up('Wild Garden', 13500, 'Everything ×3. Thorn beds last twice as long.', 'crown', {
          mods: { '*': { damageMult: 3 }, thorn: { fx: { ms: 6000 } } },
        }),
      ]),
      path('Apocalypse', 'Nature turns on them', [
        up('Lightning', 230, 'Adds Lightning: a bolt strikes a husk on the road.', 'sparks', {
          add: { bolt: ab(20, 2800, { kind: 'splash', radius: 48, color: 0xfff8c0, delayMs: 450, shape: 'strike' }, 'Lightning strikes.', { name: 'Natural Apocalypse', gesture: 'q' }) },
        }),
        up('Earthquake', 680, 'Adds Quake Lines: a crack opens down the road and stings husks on it.', 'roots', {
          add: { quake: ab(10, 4200, { kind: 'zone', radius: 60, ms: 4000, color: 0xff7a2a, shape: 'sand' }, 'Earthquake lines.', { name: 'Natural Apocalypse', gesture: 'q' }) },
        }),
        up('Volcano', 2100, 'ABILITY — Volcano: magma chunks and lava rain on the road.', 'flame', {
          active: { name: 'Natural Apocalypse', desc: 'A volcano bursts up beside the road and buries it in lava and magma.', cooldown: 30000, cast: ab(160, 0, { kind: 'zone', radius: 110, ms: 5000, color: 0xff5a14, shape: 'lava' }, 'The volcano erupts.', { gesture: 'q' }) },
        }),
        up('Scalded Earth', 5200, 'Everything ×2.5. Lightning strikes 35% sooner.', 'gold-trim', {
          mods: { '*': { damageMult: 2.5 }, bolt: { cooldownMult: 0.65 } },
        }),
        up('Natural Apocalypse', 14000, 'Everything ×3. The volcano erupts twice as hard.', 'crown', {
          mods: { '*': { damageMult: 3 } },
          active: { name: 'Natural Apocalypse', desc: 'Lightning, quakes and a volcano all at once: the whole road burns.', cooldown: 30000, cast: ab(380, 0, { kind: 'zone', radius: 140, ms: 6000, color: 0xff5a14, shape: 'lava' }, 'Natural Apocalypse.', { rider: { slow: { mult: 0.6, ms: 2000 } }, gesture: 'q' }) },
        }),
      ]),
      path('Food Chain', 'Cows and a wolf', [
        up('Consumerism', 240, 'Adds Cows: a cow stampedes down the road, trampling husks.', 'horns', {
          add: { cows: ab(12, 6000, { kind: 'minion', hits: 5, speed: 170, ms: 5000, color: 0xf4f0e8, look: 'stone', size: 1 }, 'Consumerism: a cow stampedes.', { name: 'Consumerism', gesture: 'r' }) },
        }),
        up('Breeding', 650, 'Cows stampede 40% more often.', 'motes', {
          mods: { cows: { cooldownMult: 0.6 } },
        }),
        up('Predation', 2000, 'Adds the Red Wolf: it hunts husks down the road and bites hard.', 'horns', {
          add: { wolf: ab(18, 5000, { kind: 'minion', hits: 6, speed: 200, ms: 5000, color: 0xc0362c, look: 'wolf', size: 1 }, 'Predation: the red wolf hunts.', { name: 'Predation', gesture: 'f' }) },
        }),
        up('Apex', 5000, 'Everything ×2.5. Cows and the wolf trample more husks.', 'spikes', {
          mods: { '*': { damageMult: 2.5 }, cows: { pierceAdd: 3 }, wolf: { pierceAdd: 3 } },
        }),
        up('Circle of Life', 14000, 'Everything ×3. Cows and the wolf come twice as often.', 'crown', {
          mods: { '*': { damageMult: 3 }, cows: { cooldownMult: 0.5 }, wolf: { cooldownMult: 0.5 } },
        }),
      ]),
    ],
  },
  miracle: {
    cost: 175, range: 210, role: 'support', body: { kind: 'ground' },
    blurb: 'A white being with golden eyes held shut and golden ornaments floating round it. Bursts of angelic light, lightning that wanders and strikes twice, and a laser from on high.',
    signature: { name: 'Undeniable Fortune', desc: 'Its luck never misses: every Fortune burst homes in on a husk, and Never Twice strikes the same spot again.' },
    traits: {},
    attacks: {
      fortune: ab(12, 1200, { kind: 'bolt', look: 'star', color: 0xfff2b0, speed: 460, homing: true, splash: 50 }, 'Undeniable Fortune: a burst of angelic light that never misses.', { name: 'Undeniable Fortune' }),
    },
    paths: [
      path('Never Twice', 'Lightning that lands twice', [
        up('Blessed Burst', 170, 'Fortune +6 and bursts wider.', 'motes', {
          mods: { fortune: { damageAdd: 6, fx: { splash: 70 } } },
        }),
        up('Never Twice', 520, 'Adds Never Twice: lightning on the road, and a second, wider strike after it.', 'sparks', {
          add: { twice: ab(26, 3200, { kind: 'splash', radius: 52, color: 0xffd23a, delayMs: 600, shape: 'strike' }, 'Never Twice: a bolt of lightning.', { name: 'Never Twice', gesture: 'e' }) },
        }),
        up('Strikes Twice', 1700, 'Never Twice ×1.8 and strikes 30% wider.', 'star', {
          mods: { twice: { damageMult: 1.8, fx: { radius: 70 } } },
        }),
        up('Divine Storm', 4600, 'Everything ×2. Strikes stun husks for a moment.', 'gold-trim', {
          mods: { '*': { damageMult: 2 }, twice: { rider: { stun: 500 } } },
        }),
        up('Act of God', 13500, 'Everything ×3. Never Twice strikes 40% sooner.', 'crown', {
          mods: { '*': { damageMult: 3 }, twice: { cooldownMult: 0.6 } },
        }),
      ]),
      path('Hail Mary', 'A laser from on high', [
        up('Quantum Tunnel', 250, 'Adds Quantum Tunnel: a white aura along the road that slows husks.', 'halo', {
          add: { tunnel: ab(4, 2400, { kind: 'zone', radius: 60, ms: 4000, color: 0xfffbe8, shape: 'holy' }, 'Quantum Tunnel: a lingering white aura.', { name: 'Quantum Tunnel', rider: { slow: { mult: 0.75, ms: 900 } }, gesture: 'r' }) },
        }),
        up('Bright Path', 680, 'Aura ×2 and 40% wider.', 'motes', {
          mods: { tunnel: { damageMult: 2, fx: { radius: 84 } } },
        }),
        up('Hail Mary', 2100, 'ABILITY — Hail Mary: a beam from above that consumes the strongest husk.', 'wings', {
          active: { name: 'Hail Mary', desc: 'It rises on angel wings and a beam from on high consumes the strongest husk on the map.', cooldown: 30000, cast: ab(220, 0, { kind: 'beam', color: 0xffe27a, width: 26, ms: 2000 }, 'Hail Mary.', { gesture: 'q' }) },
        }),
        up('Heavenly Host', 5200, 'Everything ×2.5. Auras leave husks exposed.', 'gold-trim', {
          mods: { '*': { damageMult: 2.5 }, tunnel: { rider: { expose: 1500 } } },
        }),
        up('Answered Prayer', 14000, 'Everything ×3. Hail Mary ×2.5.', 'crown', {
          mods: { '*': { damageMult: 3 } },
          active: { name: 'Answered Prayer', desc: 'The prayer is answered: a beam from on high burns through the strongest husks, and the weakest are taken outright.', cooldown: 30000, cast: ab(550, 0, { kind: 'beam', color: 0xffe27a, width: 34, ms: 2000 }, 'Answered Prayer.', { rider: { pct: 0.1 }, gesture: 'q' }) },
        }),
      ]),
      path('Combustion', 'Burst them to pieces', [
        up('Combustion', 230, 'Adds Spontaneous Combustion: a husk glows, then bursts and its pieces scatter.', 'flame', {
          add: { combust: ab(20, 3000, { kind: 'nova', radius: 70, color: 0xffffff }, 'Spontaneous Combustion: a husk bursts apart.', { name: 'Spontaneous Combustion', rider: { stun: 800 }, gesture: 'f' }) },
        }),
        up('Short Fuse', 620, 'Spontaneous Combustion bursts 30% sooner.', 'sparks', {
          mods: { combust: { cooldownMult: 0.7 } },
        }),
        up('Scattered', 1900, 'Spontaneous Combustion ×1.7 and leaves husks exposed.', 'orbit', {
          mods: { combust: { damageMult: 1.7, rider: { expose: 2000 } } },
        }),
        up('Lucky Streak', 4800, 'Everything ×2. Hits crit: 20% for ×2.', 'eye', {
          mods: { '*': { damageMult: 2 } },
          traits: { crit: { chance: 0.2, mult: 2 } },
        }),
        up('Miracle', 13500, 'Everything ×3. Hits crit: 35% for ×2.5.', 'crown', {
          mods: { '*': { damageMult: 3 } },
          traits: { crit: { chance: 0.35, mult: 2.5 } },
        }),
      ]),
    ],
  },
  alcohol: {
    cost: 165, range: 200, role: 'control', body: { kind: 'ground' },
    blurb: 'A purple wine god in a toga, a grape vine growing from his head. Lobbed flasks, flaming Molotovs, and a whip of bottles when the rage takes him.',
    signature: { name: 'High on Life', desc: 'Every flask leaves its husks drunk: they take ×1.1 from everything for 2s.' },
    traits: {},
    attacks: {
      flask: ab(14, 1300, { kind: 'bolt', texture: 'proj-alcohol-flask', color: 0x8a3fbf, speed: 420, lob: true, splash: 60 }, 'Flask: a lobbed flask that bursts on the road.', { name: 'Flask', rider: { weaken: { mult: 1.1, ms: 2000 } } }),
    },
    paths: [
      path('Molotov', 'Bottles that burn', [
        up('Stronger Spirits', 160, 'Flask +7 and bursts wider.', 'motes', {
          mods: { flask: { damageAdd: 7, fx: { splash: 80 } } },
        }),
        up('Molotov', 500, 'Adds Molotov: a flaming bottle that sets husks alight.', 'flame', {
          add: { molotov: ab(22, 3500, { kind: 'bolt', texture: 'proj-alcohol-molotov', color: 0xff7a1a, speed: 400, lob: true, splash: 90 }, 'Molotov: a flaming bottle.', { name: 'Molotov', rider: { burn: 2500 }, gesture: 'e' }) },
        }),
        up('Second Bottle', 1600, 'Molotov ×1.8 and throws two bottles.', 'sparks', {
          mods: { molotov: { damageMult: 1.8, countAdd: 1 } },
        }),
        up('Burning Bar', 4500, 'Everything ×2. Molotovs leave husks exposed.', 'gold-trim', {
          mods: { '*': { damageMult: 2 }, molotov: { rider: { expose: 2000 } } },
        }),
        up('Last Call', 13000, 'Everything ×3. Molotov throws 40% sooner.', 'crown', {
          mods: { '*': { damageMult: 3 }, molotov: { cooldownMult: 0.6 } },
        }),
      ]),
      path('Poisoned Wine', 'Wine for everyone, poison for all', [
        up('Auto-brewery', 240, 'Adds Auto-brewery: puddles of wine on the road that slow husks.', 'bubbles', {
          add: { brewery: ab(3, 2200, { kind: 'zone', radius: 70, ms: 4000, color: 0x8a3fbf, shape: 'puddle' }, 'Auto-brewery: a puddle of wine.', { name: 'Auto-brewery', rider: { slow: { mult: 0.8, ms: 1000 } }, gesture: 'r' }) },
        }),
        up('Strong Vintage', 650, 'Puddles ×2 and 40% wider.', 'motes', {
          mods: { brewery: { damageMult: 2, fx: { radius: 98 } } },
        }),
        up('Till Death', 2000, 'ABILITY — Till Death Do We Drink: poisoned wine for every husk on the map.', 'horns', {
          active: { name: 'Till Death Do We Drink', desc: 'A toast with poisoned wine: every husk on the map drinks, and the poison keeps working.', cooldown: 30000, cast: ab(150, 0, { kind: 'field', color: 0x6a1f8f }, 'Till Death Do We Drink.', { rider: { toxic: { ms: 4000, dps: 20 } }, gesture: 'q' }) },
        }),
        up('Cellar', 5000, 'Everything ×2.5. Puddles leave husks weakened ×1.2.', 'gold-trim', {
          mods: { '*': { damageMult: 2.5 }, brewery: { rider: { weaken: { mult: 1.2, ms: 1500 } } } },
        }),
        up('Bottomless Cup', 13500, 'Everything ×3. Till Death Do We Drink poisons ×2.5.', 'crown', {
          mods: { '*': { damageMult: 3 } },
          active: { name: 'Bottomless Cup', desc: 'The cup never empties: every husk on the map drinks the poison, and the weakest drop where they stand.', cooldown: 30000, cast: ab(400, 0, { kind: 'field', color: 0x6a1f8f }, 'Bottomless Cup.', { rider: { toxic: { ms: 5000, dps: 50 }, pct: 0.1 }, gesture: 'q' }) },
        }),
      ]),
      path('Drunken Rage', 'A whip of flasks at close range', [
        up('Flask Whip', 220, 'Adds Flask Whip: a lash of bottles down the road in front of the tower.', 'barrel', {
          add: { whip: ab(16, 1400, { kind: 'line', length: 150, width: 50, color: 0xb070e0 }, 'Flask Whip: a lash of bottles.', { name: 'Flask Whip', gesture: 'f' }) },
        }),
        up('Rage', 600, 'Flask Whip lashes 30% sooner.', 'spikes', {
          mods: { whip: { cooldownMult: 0.7 } },
        }),
        up('Bar Brawl', 1800, 'Flask Whip ×1.6 and sends husks stumbling back.', 'sparks', {
          mods: { whip: { damageMult: 1.6, rider: { knockback: 25, confuse: 700, chance: 0.4 } } },
        }),
        up('Blind Drunk', 4600, 'Everything ×2. Drunk husks take ×1.2 from this tower.', 'halo', {
          mods: { '*': { damageMult: 2 } },
          traits: { bully: 1.2 },
        }),
        up('Berserk Bacchanal', 13000, 'Everything ×3. Hits crit: 25% for ×2.', 'crown', {
          mods: { '*': { damageMult: 3 } },
          traits: { crit: { chance: 0.25, mult: 2 } },
        }),
      ]),
    ],
  },
};
