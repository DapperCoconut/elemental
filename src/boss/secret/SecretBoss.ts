import type Phaser from 'phaser';
import type { Element } from '../../elements/Element';
import type { Fighter } from '../../entities/Fighter';
import type { CrateId } from '../../potions/PotionSave';
import type { KitModule } from '../../elements/kits/KitModule';
import { GlassBoss } from '../glass/GlassBoss';
import { VirusBoss } from '../virus/VirusBoss';
import { Rounds } from '../../mountain/Rounds';
import { SpliceFight } from '../../mountain/SpliceFight';

/**
 * The campaign's secret bosses, run inside ArenaScene like Venom: the arena's `npc` is a body the boss drives itself, the
 * player keeps their whole kit. One line in `SECRET_BOSSES` each; everything else is the boss's own folder. They are entered
 * from a `secret` spot on an isle (`isles/world/SecretSpots.ts`) and go back to it.
 */

export type SecretId = 'glass' | 'virus' | 'mountain' | 'splice';
/** The two that are on Mount Kiri (`src/mountain/`), which is not on an isle: nothing of the isles' is asked of them. */
export const onMountain = (r: { id: string } | null | undefined): boolean => r?.id === 'mountain' || r?.id === 'splice';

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
  readonly keys: Record<'space' | 'w' | 'a' | 's' | 'd' | 'e' | 'q' | 'r' | 'f', Phaser.Input.Keyboard.Key>;
  gameEnded(): boolean;
  /** Another body the player's attacks can hit. The kit must also answer `owns` for it. */
  addEnemy(f: Fighter): void;
  removeEnemy(f: Fighter): void;
  /** Settles the fight. The way back to the isle is the arena's business. */
  victory(): void;
  defeat(): void;
  kit(id: string): KitModule | undefined;
  /** `npc` becomes another element, kit and all. */
  wear(id: string): void;
  /** `npc` casts its element's ultimate at a point, for nothing: its id, to be handed on through `npcCast`, or null if it would not go off. */
  castUlt(x: number, y: number): string | null;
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
  /** True while `npc` is left to its own bot and its real kit. */
  npcFights?(): boolean;
  /** An ability `npc` was made to cast since last asked, for the kits that act on hearing of it. */
  npcCast?(): string | null;
  /** The player is at no health. True when the boss sees to it, and the fight is not simply lost. */
  playerFell?(): boolean;
  /** Called once, as the fight is settled: pay here. */
  finish(won: boolean): Omit<SecretReturn, 'id' | 'won'>;
}

const SECRET_BOSSES: Record<SecretId, new (api: SecretApi) => SecretBoss> = { glass: GlassBoss, virus: VirusBoss, mountain: Rounds, splice: SpliceFight };

export const makeSecretBoss = (id: SecretId, api: SecretApi): SecretBoss => new SECRET_BOSSES[id](api);
