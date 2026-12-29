import type Phaser from 'phaser';
import type { Element } from '../../elements/Element';
import type { Fighter } from '../../entities/Fighter';
import type { CrateId } from '../../potions/PotionSave';
import type { KitModule } from '../../elements/kits/KitModule';
import { GlassBoss } from '../glass/GlassBoss';
import { VirusBoss } from '../virus/VirusBoss';

/**
 * The campaign's secret bosses, run inside ArenaScene like Venom: the arena's `npc` is a body the boss drives itself, the
 * player keeps their whole kit. One line in `SECRET_BOSSES` each; everything else is the boss's own folder. They are entered
 * from a `secret` spot on an isle (`isles/world/SecretSpots.ts`) and go back to it.
 */

export type SecretId = 'glass' | 'virus';

/** What ArenaScene is started with as `secret`. */
export interface SecretRun {
  id: SecretId;
  /** Where on the isles it was entered. */
  area: string;
  pos: { x: number; y: number };
}

/** What IsleWorldScene is told as `secret` when it is over. `note` is shown as a toast. */
export interface SecretReturn { id: SecretId; won: boolean; note?: string; /** An elemental shard won. */ shard?: string; crate?: CrateId }

export interface SecretApi {
  readonly scene: Phaser.Scene;
  readonly player: Fighter;
  readonly npc: Fighter;
  readonly element: Element;
  /** The arena, 960×640. */
  readonly width: number;
  readonly height: number;
  readonly keys: Record<'space' | 'w' | 'a' | 's' | 'd' | 'e' | 'q' | 'r' | 'f' | 'shift', Phaser.Input.Keyboard.Key>;
  gameEnded(): boolean;
  /** Another body the player's attacks can hit. The kit must also answer `owns` for it. */
  addEnemy(f: Fighter): void;
  removeEnemy(f: Fighter): void;
  /** Settles the fight. The way back to the isle is the arena's business. */
  victory(): void;
  defeat(): void;
  kit(id: string): KitModule | undefined;
}

export interface SecretBoss {
  update(time: number, delta: number): void;
  /** The scene is going: take down listeners and anything global. */
  close(): void;
  /** A body besides `npc` that is this fight's. */
  owns(f: Fighter): boolean;
  /** True while the player may neither walk nor cast. */
  holdsPlayer(): boolean;
  /** Folded into the player's speed. */
  speedMult(): number;
  /** Called once, as the fight is settled: pay here. */
  finish(won: boolean): Omit<SecretReturn, 'id' | 'won'>;
}

const SECRET_BOSSES: Record<SecretId, new (api: SecretApi) => SecretBoss> = { glass: GlassBoss, virus: VirusBoss };

export const makeSecretBoss = (id: SecretId, api: SecretApi): SecretBoss => new SECRET_BOSSES[id](api);
