import type Phaser from 'phaser';
import { FONT_UI } from '../../ui';
import { STOREYS } from './GlassCourses';
import { FEET } from './GlassMove';
import { paintStorey } from './GlassRooms';
import { drawDoorLight, drawHazard, drawLantern, drawPane } from './GlassWorks';
import type { GlassStage } from './GlassStage';
import { hash } from './GlassTiles';
import { MOSAIC } from '../../elements/kits/GlassVisuals';

/** How much of full health a lantern gives, once. */
const LANTERN = 0.35;
const OUT = 0.24, IN = 0.3;

/** The way up: four storeys, one screen each, a door at the top of every one. `onLantern` hears how far they have come. */
export class GlassClimb {
  private at: number; private room: Phaser.GameObjects.RenderTexture | null = null;
  private lit = -1; private leaving = 0; private came = 0; private hint: Phaser.GameObjects.Text | null = null;
  private readonly shade: Phaser.GameObjects.Rectangle;

  constructor(private s: GlassStage, from: number, private onLantern: (storey: number) => void, private onTop: () => void) {
    this.at = from; this.shade = s.keep(s.api.scene.add.rectangle(480, 320, 960, 640, 0x05070c, 1).setDepth(19));
    const { npc } = s.api, pb = npc.body as Phaser.Physics.Arcade.Body;
    // Nobody to fight yet: their body waits above the roof.
    npc.isInvincible = true; npc.forceInvisible = true; npc.setAlpha(0).setVisible(false); npc.hideHealthBar(); pb.setCollideWorldBounds(false); pb.moves = false; pb.reset(480, -240);
    this.hint = s.keep(s.api.scene.add.text(480, 562, 'A D  walk     SPACE  jump, hold for higher     S  drop through     falling costs health', { fontFamily: FONT_UI, fontSize: '14px', color: '#f4ffff', stroke: '#05070c', strokeThickness: 4 }).setOrigin(0.5).setDepth(18));
    this.enter();
  }

  get storey(): number { return this.at; }

  private enter(): void {
    const { s } = this, c = STOREYS[this.at];
    this.room?.destroy(); this.room = paintStorey(s.api.scene, this.at, c);
    s.ground = { panes: c.panes, landed: new Map() }; s.hazards = c.hazards; s.live = true; s.home = { x: c.start.x, y: c.start.y }; s.runner.put(c.start.x, c.start.y); s.spare(1.4);
    this.leaving = 0; this.came = s.t; this.lit = -1;
  }

  update(dt: number): void {
    const { s } = this, { t } = s, c = STOREYS[this.at], b = s.runner.b, since = t - this.came;
    s.runner.held = this.leaving > 0;
    this.shade.setAlpha(this.leaving ? Math.min(1, (t - this.leaving) / OUT) : Math.max(0, 1 - since / IN));
    if (this.hint) { this.hint.setAlpha(Math.min(1, since * 2, Math.max(0, 9 - since))); if (since > 9 || this.at !== 0) { this.hint.destroy(); this.hint = null; } }
    if (this.leaving && t - this.leaving > OUT) { if (this.at + 1 < STOREYS.length) { this.at++; this.enter(); } else { this.gone(); this.onTop(); return; } }
    if (this.lit < 0 && since > 0.4 && Math.abs(b.x - c.lantern.x) < 34 && Math.abs(b.y + FEET - c.lantern.y) < 40) {
      this.lit = t; s.sound('lantern', c.lantern.x); const p = s.api.player; if (this.at > 0 && p.hp < p.maxHp) { p.heal(Math.round(p.maxHp * LANTERN)); s.sound('heal'); } this.onLantern(this.at);
    }
    if (!this.leaving && b.on && Math.abs(b.x - c.door.x) < 20 && Math.abs(b.y + FEET - c.door.y) < 4) { this.leaving = t; s.sound('fear-door', c.door.x); s.sound('prism'); }
    this.draw(dt);
  }

  private draw(dt: number): void {
    const { s } = this, { t } = s, c = STOREYS[this.at], g = s.gCourse, f = s.gFront, back = s.gBack;
    g.clear(); f.clear(); back.clear(); s.gTop.clear(); s.gBody.clear();
    // Dust, turning through the light.
    for (let i = 0; i < 34; i++) { const x = (hash(i) * 960 + t * (6 + hash(i + 50) * 12)) % 960, y = (hash(i + 90) * 640 + t * (4 + hash(i + 20) * 9)) % 640; back.fillStyle(MOSAIC[i % 7], 0.2 + 0.25 * Math.max(0, Math.sin(t * 1.5 + i))); back.fillCircle(x, y, 1 + hash(i + 7) * 1.3); }
    drawDoorLight(back, c.door.x, c.door.y, t, this.at === STOREYS.length - 1);
    for (const p of c.panes) drawPane(g, p, s.ground, t);
    drawLantern(g, c.lantern.x, c.lantern.y, t, this.lit < 0 ? 0 : Math.min(1, (t - this.lit) * 3));
    s.drawPlayer(); for (const h of c.hazards) drawHazard(f, h, t); s.drawBits(s.gTop, dt);
  }

  private gone(): void { this.room?.destroy(); this.room = null; this.shade.destroy(); this.hint?.destroy(); this.hint = null; }
}
