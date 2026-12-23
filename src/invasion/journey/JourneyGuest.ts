import type Phaser from 'phaser';
import type { NetBotState } from '../../network/NetworkManager';
import { Companion } from '../city/Companions';
import { JourneyCore, type CoreWorld } from './JourneyCore';
import { journeyTag } from './JourneyParty';
import type { NetJourneyState, Pt } from './JourneyTypes';

export interface GuestWorld extends CoreWorld {
  allies(): { slot: number; x: number; y: number; downed: boolean }[];
  /** Tell the host we have (or have not) got hold of something. */
  sendHold(on: boolean): void;
  onScreen(s: number): void;
}

/** A co-op guest's journey: the host's state, drawn here, with this player's own feet on this machine's floor. */
export class JourneyGuest extends JourneyCore {
  private bots: { bot: Companion; tx: number; ty: number; seq: number }[] = [];
  private seen = -1;

  constructor(private gw: GuestWorld, isle: string) { super(gw, isle); }

  destroy(): void { for (const b of this.bots) b.bot.destroy(); this.bots = []; super.destroy(); }

  apply(s: NetJourneyState): void {
    // Our clock runs between snapshots; only pull it over when it has really drifted.
    const c = s.s === this.st.s && s.rt === this.st.rt && Math.abs(s.c - this.st.c) < 160 ? this.st.c : s.c;
    this.st = { ...s, c };
    if (s.s !== this.seen) { this.seen = s.s; this.gw.onScreen(s.s); }
    this.syncBots(s.b);
  }

  whereIs(id: number): Pt | null {
    if (id >= 10) return this.bots[id - 10]?.bot ?? null;
    if (id === this.gw.mySlot) return this.gw.player;
    return this.gw.allies().find((a) => a.slot === id) ?? null;
  }

  everyone(): { id: number; x: number; y: number }[] {
    const out = this.gw.allies().filter((a) => !a.downed).map((a) => ({ id: a.slot, x: a.x, y: a.y }));
    if (!this.gw.player.downed && this.gw.player.hp > 0) out.push({ id: this.gw.mySlot, x: this.gw.player.x, y: this.gw.player.y });
    this.bots.forEach((b, i) => { if (!b.bot.downed) out.push({ id: 10 + i, x: b.bot.x, y: b.bot.y }); });
    return out;
  }

  protected heldChanged(): void { this.gw.sendHold(this.held); }

  update(time: number, delta: number): void {
    this.st.c += delta;
    this.updateCore(time, delta);
    if (this.st.c < 0) (this.gw.player.body as Phaser.Physics.Arcade.Body | null)?.setVelocity(0, 0);
    for (const { bot: b, tx, ty } of this.bots) {
      const body = b.body as Phaser.Physics.Arcade.Body | null, dx = tx - b.x, dy = ty - b.y;
      if (Math.hypot(dx, dy) > 160) body?.reset(tx, ty); else body?.setVelocity(dx * 8, dy * 8);
      b.nameTag.setPosition(b.x, b.y - 44);
      const tag = journeyTag(b);
      if (b.nameTag.text !== tag) b.nameTag.setText(tag);
      b.setAlpha(b.bodyless ? 0 : b.downed ? 0.5 : 1);
      b.avatar?.setFacing(b.facingAngle);
      b.avatar?.update(delta, b.x, b.y, b.downed ? 0.45 : 1);
    }
  }

  private syncBots(list: NetBotState[]): void {
    while (this.bots.length > list.length) this.bots.pop()!.bot.destroy();
    list.forEach((s, i) => {
      let r = this.bots[i];
      if (!r || r.bot.elementId !== s.e) { r?.bot.destroy(); r = { bot: new Companion(this.gw.scene, s.x, s.y, s.e, i), tx: s.x, ty: s.y, seq: s.a }; this.bots[i] = r; }
      r.tx = s.x; r.ty = s.y;
      const b = r.bot;
      b.maxHp = s.mhp; b.hp = s.hp; b.downed = s.d; b.roomIndex = s.r; b.facingAngle = s.f; b.setAngle(s.d ? 90 : 0);
      if (s.a !== r.seq) {
        r.seq = s.a;
        b.avatar?.play('punch', s.f);
        const fx = this.gw.scene.add.circle(b.x + Math.cos(s.f) * 26, b.y + Math.sin(s.f) * 26, 18, b.tint, 0.5).setDepth(6);
        this.gw.scene.tweens.add({ targets: fx, scale: 1.8, alpha: 0, duration: 240, onComplete: () => fx.destroy() });
      }
    });
  }
}
