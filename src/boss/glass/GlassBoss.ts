import type Phaser from 'phaser';
import * as PlayerData from '../../data/PlayerData';
import type { Fighter } from '../../entities/Fighter';
import * as Save from '../../isles/IslesSave';
import { giveCrate } from '../../potions/PotionSave';
import type { SecretApi, SecretBoss, SecretReturn } from '../secret/SecretBoss';
import { GlassClimb } from './GlassClimb';
import { STOREYS } from './GlassCourses';
import { GlassDuel } from './GlassDuel';
import { FLAG, takeStart } from './GlassSave';
import { GlassStage } from './GlassStage';

/**
 * Glass, the first of the campaign's secret bosses: a climb up the inside of their tower, then the hall at the top. Side-on
 * throughout, with the player's body run by `GlassRunner`. `GlassClimb` and `GlassDuel` are the two halves; this only passes
 * from one to the other and pays.
 */
export class GlassBoss implements SecretBoss {
  readonly stage: GlassStage;
  climb: GlassClimb | null = null;
  duel: GlassDuel | null = null;
  private readonly before: (time: number, delta: number) => void;
  private closed = false;

  constructor(private api: SecretApi) {
    this.stage = new GlassStage(api); const { scene } = api;
    scene.physics.world.setBounds(0, 0, api.width, api.height);
    // The tray's SPACE card names what the key does in a duel; here it does one thing for everybody.
    for (const o of scene.children.list) { const card = o as Phaser.GameObjects.Text; if (card.type === 'Text' && ['Dodge', 'Swap', 'Formation'].includes(card.text) && card.x === api.width - 50) card.setText('Jump'); }
    const from = takeStart();
    if (from >= STOREYS.length) this.duel = new GlassDuel(this.stage);
    else this.climb = new GlassClimb(this.stage, from, (n) => { if (n > 0) Save.setFlag(FLAG.lantern(n)); }, () => this.top());
    // Ahead of the physics step, and so the last word on where the player is. See `GlassRunner`.
    this.before = (_time, delta) => { if (!this.closed) this.stage.before(Math.min(0.05, delta / 1000)); };
    scene.events.on('preupdate', this.before);
  }

  private top(): void {
    Save.setFlag(FLAG.climbed); this.climb = null; const { player, scene } = this.api;
    if (player.hp < player.maxHp) player.heal(player.maxHp - player.hp);
    this.duel = new GlassDuel(this.stage); scene.cameras.main.fadeIn(350, 5, 7, 12);
  }

  update(_time: number, delta: number): void {
    if (this.closed) return;
    const dt = Math.min(0.05, delta / 1000);
    if (this.climb) this.climb.update(dt); else this.duel?.update(dt);
  }

  close(): void {
    if (this.closed) return; this.closed = true;
    (this.api.scene as Phaser.Scene).events.off('preupdate', this.before); this.duel?.close(); this.stage.close();
  }

  owns(f: Fighter): boolean { return this.duel?.owns(f) ?? false; }
  holdsPlayer(): boolean { return this.api.gameEnded() || this.stage.runner.held; }
  speedMult(): number { return 1; }

  finish(won: boolean): Omit<SecretReturn, 'id' | 'won'> {
    if (!won) return {};
    if (!Save.hasFlag(FLAG.beaten)) { Save.setFlag(FLAG.beaten); PlayerData.addElementShard('glass'); return { shard: 'glass' }; }
    giveCrate('treasure-epic'); return { crate: 'treasure-epic', note: 'You won an Epic Treasure Crate.' };
  }
}
