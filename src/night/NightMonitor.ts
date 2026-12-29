import Phaser from 'phaser';
import { FONT_DISPLAY, FONT_MONO } from '../ui';
import { HALL, type CamId, type Night } from './Night';
import { FEED_H, FEED_W, camKey, standKey, still } from './NightArt';
import { ROOMS } from './Rooms';

/** The monitor: one camera at a time over the whole screen, a map of the playhouse to pick it from, and a lot of static. */

const MAP = { x: 690, y: 388, w: 246, h: 212 }, S = 2.34;
type Img = Phaser.GameObjects.Image;

export class NightMonitor {
  readonly box: Phaser.GameObjects.Container; private pics: Img[] = []; private grain: Phaser.GameObjects.TileSprite; private g: Phaser.GameObjects.Graphics; private name: Phaser.GameObjects.Text; private rec: Phaser.GameObjects.Text;
  private rise = 0; private burst = 1; private last = ''; private feed: Phaser.GameObjects.Container; private tags: Phaser.GameObjects.Text[] = [];
  constructor(private scene: Phaser.Scene) {
    this.box = scene.add.container(0, 640).setDepth(20).setVisible(false);
    this.feed = scene.add.container(0, 0); this.grain = scene.add.tileSprite(0, 0, 960, 640, 'night-grain').setOrigin(0).setBlendMode(Phaser.BlendModes.ADD); const lines = scene.add.tileSprite(0, 0, 960, 640, 'night-lines').setOrigin(0).setAlpha(0.5), edges = scene.add.image(480, 320, 'night-edges').setDisplaySize(960, 640).setAlpha(0.8);
    this.g = scene.add.graphics(); this.name = scene.add.text(48, 40, '', { fontFamily: FONT_MONO, fontSize: '24px', fontStyle: 'bold', color: '#e8f4ec' }); this.rec = scene.add.text(76, 74, 'REC', { fontFamily: FONT_MONO, fontSize: '15px', color: '#e8f4ec' });
    this.box.add([scene.add.rectangle(480, 320, 960, 640, 0x020403), this.feed, this.grain, lines, edges, this.g, this.name, this.rec]);
    for (const r of ROOMS) { const q = this.plate(r.id), t = scene.add.text(q.x, q.y, `${r.id}`, { fontFamily: FONT_DISPLAY, fontSize: '14px', color: '#dff0e4' }).setOrigin(0.5); this.tags.push(t); this.box.add(t); }
  }
  destroy(): void { this.box.destroy(); }
  /** Fully over the office. */
  get covers(): boolean { return this.rise > 0.98; }
  private plate(id: CamId): { x: number; y: number; w: number; h: number } { const [x, y, w, h] = ROOMS[id - 1].map; return { x: MAP.x + (x / 100) * MAP.w, y: MAP.y + (y / 92) * MAP.h, w: (w / 100) * MAP.w, h: (h / 92) * MAP.h }; }
  camAt(x: number, y: number): CamId | null { for (const r of ROOMS) { const q = this.plate(r.id); if (Math.abs(x - q.x) < q.w / 2 + 3 && Math.abs(y - q.y) < q.h / 2 + 3) return r.id; } return null; }

  private pic(i: number, name: string, tint: number, add = false, dx = 0): number {
    const s = still(name); if (!s) return i;
    const p = this.pics[i] ?? (this.pics[i] = this.scene.add.image(0, 0, s.key).setOrigin(0)); if (!p.parentContainer) this.feed.add(p);
    p.setTexture(s.key).setPosition(s.x + dx, s.y).setVisible(true).setTint(tint).setBlendMode(add ? Phaser.BlendModes.ADD : Phaser.BlendModes.NORMAL); return i + 1;
  }
  draw(n: Night, dt: number): void {
    this.rise = Phaser.Math.Clamp(this.rise + (n.monitor ? dt : -dt) / 0.16, 0, 1); this.box.setVisible(this.rise > 0).setY(640 * (1 - this.rise) ** 2);
    if (this.rise <= 0) { this.last = ''; return; }
    const here = n.sightings().filter((s) => typeof s.at === 'object' && 'cam' in s.at && s.at.cam === n.cam), now = `${n.cam}|${here.map((s) => s.who + s.pose).sort().join()}`, t = n.t;
    // The picture breaks up whenever it changes: another camera, or somebody who was there and is not.
    if (now !== this.last) { this.burst = 1; if (this.last) n.cue('glitch', 0, 0.18, 0.6); this.last = now; } this.burst = Math.max(0, this.burst - dt * 2.6);
    let i = 0; const tint = 0xc4dccc; i = this.pic(i, camKey(n.cam), tint); i = this.pic(i, `${camKey(n.cam)}:glow`, tint, true);
    const jump = Math.sin(t * 3.1) * Math.sin(t * 0.77) > 0.86 ? Math.sin(t * 90) * 1.6 : 0;
    for (const s of here) { const key = standKey(s.who, n.cam, s.pose); i = this.pic(i, key, tint, false, jump); i = this.pic(i, `${key}:glow`, 0xffffff, true, jump); }
    for (let k = i; k < this.pics.length; k++) this.pics[k].setVisible(false);
    // The camera turns a little from side to side on its bracket.
    this.feed.setScale(S).setPosition(480 - (FEED_W * S) / 2 + Math.sin(t * 0.35) * ((FEED_W * S - 960) / 2 - 3), 320 - (FEED_H * S) / 2);
    this.grain.setTilePosition(Math.random() * 256, Math.random() * 256).setAlpha(0.07 + this.burst * 0.75);
    this.over(n, t);
  }
  private over(n: Night, t: number): void {
    const { g } = this, room = ROOMS[n.cam - 1]; g.clear();
    if (this.burst > 0.05) for (let i = 0; i < 6; i++) { g.fillStyle(i % 2 ? 0xdfffe8 : 0x000000, 0.3 * this.burst); g.fillRect(0, Math.random() * 640, 960, 3 + Math.random() * 26 * this.burst); }
    const roll = (t * 90) % 900; g.fillStyle(0xe0ffe8, 0.035); g.fillRect(0, roll - 130, 960, 130);
    g.lineStyle(3, 0xe8f4ec, 0.7); for (const [x, y, a, b] of [[32, 26, 1, 1], [928, 26, -1, 1], [32, 614, 1, -1], [928, 614, -1, -1]]) { g.lineBetween(x, y, x + a * 44, y); g.lineBetween(x, y, x, y + b * 30); }
    if (t % 1.2 < 0.75) { g.fillStyle(0xff3b30, 1); g.fillCircle(60, 83, 7); }
    this.name.setText(`CAM ${n.cam}  ${room.name}`);
    // The map: rooms, the ways between them, you, and what the doors are doing.
    g.fillStyle(0x040a07, 0.62); g.fillRoundedRect(MAP.x - 12, MAP.y - 8, MAP.w + 24, MAP.h + 34, 8); g.lineStyle(1.5, 0xbfe0cb, 0.45); g.strokeRoundedRect(MAP.x - 12, MAP.y - 8, MAP.w + 24, MAP.h + 34, 8);
    g.lineStyle(5, 0x6f9080, 0.5); for (const [a, b] of [[1, 6], [2, 1], [2, 6], [3, 6], [4, 6], [5, 6], [6, 7], [6, 8]] as [CamId, CamId][]) { const p = this.plate(a), q = this.plate(b); g.lineBetween(p.x, p.y, q.x, q.y); }
    const you = { x: MAP.x + MAP.w / 2, y: MAP.y + MAP.h * 0.97 }; g.fillStyle(0x3a5a48, 1); g.fillRect(you.x - 22, you.y - 13, 44, 26); g.lineStyle(1.5, 0xdff0e4, 0.9); g.strokeRect(you.x - 22, you.y - 13, 44, 26); g.fillStyle(0xdff0e4, 1); g.fillCircle(you.x, you.y, 4);
    for (const s of ['left', 'right'] as const) { const x = you.x + (s === 'left' ? -25 : 25); g.fillStyle(n.doors[s].shut ? 0x50ff80 : 0xff4030, 1); g.fillRect(x - 2.5, you.y - 13, 5, 26); }
    for (const r of ROOMS) { const q = this.plate(r.id), on = r.id === n.cam; g.fillStyle(on ? 0x8fd8a8 : 0x1c3026, on && t % 0.8 < 0.55 ? 1 : 0.92); g.fillRect(q.x - q.w / 2, q.y - q.h / 2, q.w, q.h); g.lineStyle(1.5, 0xdff0e4, on ? 1 : 0.6); g.strokeRect(q.x - q.w / 2, q.y - q.h / 2, q.w, q.h); this.tags[r.id - 1].setColor(on ? '#06180c' : '#dff0e4'); }
    if (n.doors[n.cam === HALL.left ? 'left' : 'right'].shut && (n.cam === HALL.left || n.cam === HALL.right)) { g.fillStyle(0x50ff80, 1); g.fillCircle(60, 112, 5); }
  }
}
