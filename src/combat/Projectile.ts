import Phaser from 'phaser';

export class Projectile extends Phaser.Physics.Arcade.Image {
  public damage: number;
  public readonly isFromPlayer: boolean;
  public isPowered = false;
  public perkBoost = 1;
  public isHeal = false;
  public portalUsed = false;
  /**
   * Ruin's Shatter Starter: this shot has flown through a ruin crystal. It comes out half the
   * size and no longer deals damage at all — RuinKit converts health to weak HP on the hit
   * instead, at the two projectile chokepoints in ArenaScene.
   */
  public ruinRusted = false;
  /**
   * A kit's claim on this shot's hit, consulted first at both projectile chokepoints (the
   * player hitting an enemy, the npc hitting the player). Return true and the kit has handled
   * the whole hit (the shot is spent); false and the ordinary pipeline runs. Stone's cursed
   * shots heal the Stone user instead of hurting them.
   */
  public hitOverride: ((target: Phaser.GameObjects.GameObject) => boolean) | null = null;

  /** Told of the body this shot is about to hurt, once nothing has stopped it. It changes nothing about the hit. */
  public landed: ((target: Phaser.GameObjects.GameObject) => void) | null = null;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    textureKey: string,
    damage: number,
    isFromPlayer: boolean,
  ) {
    super(scene, x, y, textureKey);
    scene.add.existing(this);
    // Above every world floor (Mansion rooms 0.6–1.6, World Shift 1–2, boss grounds ≤3),
    // below the fighters at 5. At the default 0 a shot vanishes under any painted floor.
    this.setDepth(4);
    // Do NOT call scene.physics.add.existing here.
    // The Phaser.Physics.Arcade.Group that owns this projectile will enable
    // physics via its createCallbackHandler when group.add(this) is called.
    // Setting velocity before that happens causes the group to overwrite the
    // body with a fresh zero-velocity one.
    this.damage = damage;
    this.isFromPlayer = isFromPlayer;
  }

  /** Call this after adding to the projectile group to set it in motion. */
  launch(vx: number, vy: number): this {
    (this.body as Phaser.Physics.Arcade.Body).setVelocity(vx, vy);
    return this;
  }
}
