import type Phaser from 'phaser';
import type { SecretRun } from '../../boss/secret/SecretBoss';
import type { DialogueOpts } from './WorldDialogue';
import { GLASS_SPOTS } from '../../boss/glass/GlassSpots';
import { VIRUS_SPOTS } from '../../boss/virus/VirusSpots';

/**
 * Things on the isles that belong to a secret boss: a poi `{ kind: 'secret', id, at }` in an area, and what it is and does
 * here, by that id. `IsleWorldScene` only draws them, offers E and runs `use`.
 */
export interface SecretWorld {
  readonly scene: Phaser.Scene;
  say(o: DialogueOpts): void;
  toast(text: string): void;
  /** Off to the boss, as the element the campaign is being played with. */
  fight(id: SecretRun['id']): void;
  /** Off to another scene, which gets `back` to return with: `scene.start(back.key, back.data)`. */
  go(scene: string, data?: object): void;
}

export interface SecretSpot {
  /** What E says, or null when there is nothing to do here (then it is not offered). */
  label(): string | null;
  use(w: SecretWorld): void;
  /** In world coordinates, every frame it is in view. `t` in seconds. Feet at `x, y`. */
  draw(g: Phaser.GameObjects.Graphics, x: number, y: number, t: number): void;
  /** How near you must stand. Default 52. */
  reach?: number;
}

export const SECRET_SPOTS: Record<string, SecretSpot> = { ...GLASS_SPOTS, ...VIRUS_SPOTS };
