import type { DialogueChoice } from '../../isles/world/WorldDialogue';
import type { SecretSpot, SecretWorld } from '../../isles/world/SecretSpots';
import { hasFlag } from '../../isles/IslesSave';
import { MOSAIC } from '../../elements/kits/GlassVisuals';
import { STOREYS } from './GlassCourses';
import { FLAG, bestLantern, startAt } from './GlassSave';
import { drawTiles, mosaic, pool, splinter, type Tile } from './GlassTiles';

let face: Tile[] | null = null;
const go = (w: SecretWorld, storey: number) => (): void => { startAt(storey); w.fight('glass'); };

/** The broken door in the desert. The tower round it is the area's own art; the light in it is here. */
export const GLASS_SPOTS: Record<string, SecretSpot> = {
  'glass-climb': {
    label: () => 'Enter the glass tower',
    use(w) {
      const up = hasFlag(FLAG.climbed), lamp = bestLantern(), won = hasFlag(FLAG.beaten), choices: DialogueChoice[] = [];
      if (up) choices.push({ label: 'Straight to Glass', pick: go(w, STOREYS.length) });
      if (lamp > 0) choices.push({ label: `Climb from the lantern on floor ${lamp + 1}`, pick: go(w, lamp) });
      choices.push({ label: 'Climb from the bottom', pick: go(w, 0) }, { label: 'Leave', pick: () => {} });
      w.say({
        name: 'The Glass Tower', title: `${STOREYS.length} floors, then Glass`, accent: 0x9df0e4,
        lines: [won ? 'Climb the tower and beat Glass again for an Epic Treasure Crate.' : 'Climb the tower and beat Glass to win the Glass Shard.'], choices,
        portrait: (g, x, feet, t) => { const y = feet - 58; face ??= mosaic(Array.from({ length: 18 }, (_, i) => [Math.cos(i * 0.349) * 40, Math.sin(i * 0.349) * 40]), 20, 14); pool(g, x, y, 60, 60, 0x9df0e4, 0.2); drawTiles(g, face, (a, b) => [x + a, y + b], { t, gleam: ((t * 90) % 260) - 130 }); },
      });
    },
    draw(g, x, y, t) {
      const beat = 0.5 + 0.5 * Math.sin(t * 1.6);
      pool(g, x, y - 34, 34 + beat * 6, 42 + beat * 6, 0x9df0e4, 0.3 + beat * 0.12);
      for (let i = 0; i < 5; i++) { const u = (t * 0.28 + i / 5) % 1; splinter(g, x + Math.sin(i * 2.4 + t * 0.8) * 13, y - 14 - u * 46, t * 1.6 + i, 7, MOSAIC[i], Math.sin(u * Math.PI)); }
      // The colours it throws on the sand.
      for (let i = 0; i < 4; i++) { g.fillStyle(MOSAIC[(i * 2) % 7], 0.12 + beat * 0.05); g.fillEllipse(x - 24 + i * 15, y + 8 + (i % 2) * 6, 26, 8); }
    },
  },
};
