import Phaser from 'phaser';

type Cam = Phaser.Cameras.Scene2D.Camera;

/**
 * Silence's black-and-white: the whole screen during a Muffle execution, and the inside of every
 * Sanctuary. WebGL only (`isGrey` is false on the canvas renderer, and the kit washes the zone
 * pale instead).
 *
 * - **Whole screen** — a ColorMatrix on the main camera, `amount` 0…1 so it can fade back. The
 *   blood stays red: a second camera renders *only* the `keep` objects, on top, in colour.
 * - **Zones** — a third camera renders the scene again through a grayscale ColorMatrix, masked
 *   to the circles, over the main camera. HUD layers (depth ≥ `hudDepth`) are left out of it.
 * - **`top`** — what always keeps its colours and is drawn over everything (the golden relics, the contracts).
 *
 * The extra cameras pick what they render through each object's `cameraFilter` bit, refreshed
 * every frame (objects come and go); the bits are cleared again when a camera is dropped.
 */
export class SilenceLens {
  private mainFx: Phaser.FX.ColorMatrix | null = null;
  private colorCam: Cam | null = null;
  private zoneCam: Cam | null = null;
  private zoneFx: Phaser.FX.ColorMatrix | null = null;
  private maskGfx: Phaser.GameObjects.Graphics | null = null;

  constructor(private scene: Phaser.Scene, private hudDepth = 20) {}

  get isGrey(): boolean {
    return this.scene.sys.renderer?.type === Phaser.WEBGL;
  }

  update(amount: number, keep: Phaser.GameObjects.GameObject[], zones: { x: number; y: number; r: number }[], top: Phaser.GameObjects.GameObject[] = []): void {
    if (!this.isGrey) return;
    const main = this.scene.cameras.main;
    if (!main) return;

    // ── Whole screen ──
    if (amount > 0.001) {
      if (!this.mainFx) this.mainFx = main.postFX.addColorMatrix();
      this.mainFx.grayscale(Math.min(1, amount));
    } else if (this.mainFx) { main.postFX.remove(this.mainFx as unknown as Phaser.FX.Controller); this.mainFx = null; }
    // With the whole screen grey the blood is drawn again in colour. In a circle it stays on the floor, grey, under whoever is on it.
    const kept = amount > 0.001 ? keep : [];
    if (kept.length || (zones.length && top.length)) {
      if (!this.colorCam) this.colorCam = this.scene.cameras.add(0, 0, undefined, undefined, false, 'silence-color');
      this.colorCam.setScroll(main.scrollX, main.scrollY).setZoom(main.zoom);
      this.filter(this.colorCam, (o) => kept.includes(o) || top.includes(o));
    } else this.dropCam('colorCam');

    // ── Zones ──
    if (zones.length) {
      if (!this.zoneCam) {
        this.zoneCam = this.scene.cameras.add(0, 0, undefined, undefined, false, 'silence-zone');
        this.zoneFx = this.zoneCam.postFX.addColorMatrix();
        this.zoneFx.grayscale(1);
        this.maskGfx = this.scene.make.graphics({}, false);
        this.zoneCam.setMask(this.maskGfx.createGeometryMask(), false);
        // Under the colour camera, so the blood stays red even inside a Sanctuary.
        if (this.colorCam) this.reorder();
      }
      this.zoneCam.setScroll(main.scrollX, main.scrollY);
      const g = this.maskGfx!;
      g.clear();
      g.fillStyle(0xffffff, 1);
      for (const z of zones) g.fillCircle(z.x, z.y, z.r);
      const hud = this.hudDepth;
      this.filter(this.zoneCam, (o) => (o as unknown as { depth?: number }).depth === undefined
        || ((o as unknown as { depth: number }).depth < hud && !kept.includes(o) && !top.includes(o)));
    } else {
      this.dropCam('zoneCam');
    }
  }

  /** Keep the colour camera last, so it draws over the zone camera. */
  private reorder(): void {
    if (!this.colorCam) return;
    const list = this.scene.cameras.cameras;
    const i = list.indexOf(this.colorCam);
    if (i >= 0) { list.splice(i, 1); list.push(this.colorCam); }
  }

  /** Let `cam` render only the top-level objects `wanted` picks. */
  private filter(cam: Cam, wanted: (o: Phaser.GameObjects.GameObject) => boolean): void {
    const bit = cam.id;
    for (const o of this.scene.children.list) {
      if (wanted(o)) o.cameraFilter &= ~bit;
      else o.cameraFilter |= bit;
    }
  }

  private dropCam(which: 'colorCam' | 'zoneCam'): void {
    const cam = this[which];
    if (!cam) return;
    const bit = cam.id;
    for (const o of this.scene.children?.list ?? []) o.cameraFilter &= ~bit;
    if (which === 'zoneCam') {
      cam.clearMask(true);
      this.maskGfx?.destroy();
      this.maskGfx = null;
      this.zoneFx = null;
    }
    this.scene.cameras?.remove(cam, true);
    this[which] = null;
  }

  destroy(): void {
    try {
      if (this.mainFx) this.scene.cameras?.main?.postFX.remove(this.mainFx as unknown as Phaser.FX.Controller);
    } catch { /* the scene is already gone */ }
    this.mainFx = null;
    try { this.dropCam('colorCam'); } catch { this.colorCam = null; }
    try { this.dropCam('zoneCam'); } catch { this.zoneCam = null; }
  }
}
