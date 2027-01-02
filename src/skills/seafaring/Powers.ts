import { Sfx } from '../../audio';
import { can } from '../Ladders';
import { spend } from '../Pay';
import { keep, SK } from '../Skills';
import { clamp, type G, gap, type Sea, type SeaPart, TAU } from './Parts';

/** A Masterwork: the one great power a ship can have. Q at sea. */
export interface Power { id: string; name: string; text: string; color: number; cd: number; secs: number }
export const POWERS: readonly Power[] = [
  { id: 'gale', name: 'Galeheart', text: 'Q: six seconds at twice the speed, through weed and ice alike.', color: 0x9adfff, cd: 36, secs: 6 },
  { id: 'maelstrom', name: 'Maelstrom', text: 'Q: everything adrift comes to you, from a long way off.', color: 0x4a8af0, cd: 42, secs: 5 },
  { id: 'thunder', name: 'Thunderhead', text: 'Q: six bolts, each on something that wants you sunk.', color: 0xfff080, cd: 40, secs: 2 },
  { id: 'ghost', name: 'Ghostwood', text: 'Q: for seven seconds nothing can touch you, and no patrol can see you.', color: 0x8affea, cd: 44, secs: 7 },
  { id: 'tide', name: 'Tidebreaker', text: 'Q: a wave goes out from the ship. Rocks and mines break, and everything else is thrown back.', color: 0x6ad0ff, cd: 30, secs: 1.2 },
  { id: 'phoenix', name: 'Phoenix Keel', text: 'Once a voyage, she comes back up burning, with half her hull.', color: 0xff9a4a, cd: 0, secs: 2.5 },
];
export const getPower = (id: string | null): Power | undefined => POWERS.find((p) => p.id === id);
export const POWER_COST = ['good:kingsgold:2', 'good:levitooth:1', 'good:sea5:12'];
export const powerAt = (court?: string): boolean => can('power') && (court === 'workshop' || SK().power !== null);
/** The first is paid for. At the Workshop it changes for nothing; anywhere else, for a little King's Gold. */
export const powerCost = (court?: string): string[] => (SK().power === null ? POWER_COST : court === 'workshop' ? [] : ['good:kingsgold:1']);
export function setPower(id: string, court?: string): boolean { if (!powerAt(court) || SK().power === id || !spend(powerCost(court))) return false; SK().power = id; keep(); return true; }

export class Powers implements SeaPart {
  private on = 0;
  ready = 0;
  private risen = false;
  private ring = -1;
  constructor(private s: Sea) { this.risen = s.done.has('phoenix'); }
  get mine(): Power | undefined { return can('power') ? getPower(SK().power) : undefined; }
  private live(id: string): boolean { return this.mine?.id === id && this.s.t < this.on; }
  get gale(): boolean { return this.live('gale'); }
  get ghost(): boolean { return this.live('ghost'); }

  use(): void {
    const s = this.s, p = this.mine;
    if (!p || p.id === 'phoenix') return;
    if (s.t < this.ready) { Sfx.play('ui-denied'); return; }
    this.on = s.t + p.secs; this.ready = s.t + p.cd;
    Sfx.play({ gale: 'whoosh', maelstrom: 'black-hole', thunder: 'electric-charge', ghost: 'ghost-wail', tide: 'quake' }[p.id] ?? 'whoosh'); s.cameras.main.shake(220, 0.006); s.title(p.name, '', p.color, 1100);
    if (p.id === 'thunder') s.foes().sort((a, b) => gap(a, s) - gap(b, s)).slice(0, 6).forEach((f, i) => s.time.delayedCall(260 + i * 190, () => { if (!s.scene.isActive()) return; s.weather.strike(f.x, f.y, 1, 0.02, 'bolt'); f.hit(9, f); }));
    if (p.id === 'tide') this.ring = 30;
  }
  /** She is sunk. True if she is not. */
  rise(): boolean {
    const s = this.s;
    if (this.mine?.id !== 'phoenix' || this.risen) return false;
    this.risen = true; s.done.add('phoenix'); this.on = s.t + 2.5; this.ring = 30;
    Sfx.play('explosion-large'); s.cameras.main.flash(500, 255, 180, 80); s.cameras.main.shake(500, 0.012); s.title('Phoenix Keel', 'Not yet.', 0xff9a4a); s.spray(s.x, s.y, 70, 0xffb04a, 380);
    return true;
  }

  step(dt: number): void {
    const s = this.s;
    if (this.gale) s.boost = Math.max(s.boost, 2);
    if (this.live('maelstrom')) for (const h of s.things) if (!h.gone && (h.kind === 'crate' || h.kind === 'barrel' || h.kind === 'find')) { const d = gap(h, s); if (d > 950 || d < 10) continue; const a = Math.atan2(s.y - h.y, s.x - h.x) + 0.55 * clamp(d / 500, 0, 1); h.x += Math.cos(a) * 330 * dt; h.y += Math.sin(a) * 330 * dt; }
    if (this.ring < 0) return;
    const was = this.ring; this.ring += 620 * dt;
    for (const h of s.things) { const d = gap(h, s); if (!h.gone && d >= was && d < this.ring && (h.kind === 'rock' || h.kind === 'reef' || h.kind === 'mine')) s.smash(h, true); }
    for (const f of s.foes()) { const d = gap(f, s); if (d >= was && d < this.ring) f.hit(5, s); }
    if (this.ring > 560) this.ring = -1;
  }
  under(g: G, t: number): void {
    const s = this.s, c = this.mine?.color ?? 0xffffff;
    if (this.live('maelstrom')) for (let a = 0; a < 5; a++) { g.lineStyle(5, c, 0.35); g.beginPath(); for (let i = 0; i <= 26; i++) { const r = 24 + i * 15, b = a * TAU / 5 + t * 3.4 - i * 0.13, x = s.x + Math.cos(b) * r, y = s.y + Math.sin(b) * r; if (i) g.lineTo(x, y); else g.moveTo(x, y); } g.strokePath(); }
    if (this.ring > 0) for (const [k, w, al] of [[0, 16, 0.5], [-18, 9, 0.3], [10, 5, 0.9]]) { g.lineStyle(w, k > 0 ? 0xffffff : c, al * (1 - this.ring / 620)); g.strokeCircle(s.x, s.y, Math.max(4, this.ring + k)); }
  }
  over(g: G, t: number): void {
    const s = this.s, L = s.deck.length * 0.75;
    if (this.gale) for (let i = 0; i < 12; i++) { const q = (t * 2.4 + i * 0.21) % 1, side = ((i * 0.37) % 1 - 0.5) * 2.4 * L, c = Math.cos(s.heading), n = Math.sin(s.heading), u = L * 1.4 - q * L * 3.2; g.lineStyle(2.5, 0xffffff, 0.6 * Math.sin(q * Math.PI)); g.lineBetween(s.x + c * u - n * side, s.y + n * u + c * side, s.x + c * (u - 46) - n * side, s.y + n * (u - 46) + c * side); }
    if (this.ghost) for (let i = 0; i < 9; i++) { const a = t * 1.3 + i * TAU / 9, r = L * (0.9 + 0.14 * Math.sin(t * 3 + i * 2)); g.fillStyle(0x8affea, 0.26); g.fillCircle(s.x + Math.cos(a) * r, s.y + Math.sin(a) * r, 13 + 5 * Math.sin(t * 2 + i)); }
    if (this.live('phoenix')) for (let i = 0; i < 22; i++) { const q = (t * 1.3 + i * 0.173) % 1, a = i * 2.4; g.fillStyle([0xffe08a, 0xff9a4a, 0xff5a3a][i % 3], 0.85 * (1 - q)); g.fillCircle(s.x + Math.cos(a) * L * 0.7, s.y + Math.sin(a) * L * 0.6 - q * 60, 10 * (1 - q) + 2); }
  }
}
