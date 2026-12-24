import Phaser from 'phaser';
import type { Fighter } from '../../entities/Fighter';
import type { FearColorFn } from './FearVisuals';
import {
  HauntKind, Opening, drawDropShadow, drawLonglegs, drawMoth, drawOpening, drawSkitter, drawSprinter, drawSwitch,
  drawTwin, drawVanish,
} from './FearHauntVisuals';

/**
 * Haunt (Fear's Q) — a night-shift minigame played in the middle of the fight. The arena grows two
 * security doors in its side walls and a vent in its top one; each has a switch on the wall beside
 * it. Shoot a switch (any attack: a shot through it, an ability aimed at it, a blast over it) and
 * its door slams shut for a few seconds. Five things take turns coming for the victim through the
 * openings; one that arrives at an open door gets in, and it hurts.
 *
 * - **Longlegs** (a side door) — slow, and you see its eyes in the doorway for a long time. Inside,
 *   it walks after you, never hurrying, and grabs.
 * - **The Sprinter** (a side door) — nothing, then a shriek and it is coming, fast. A shut door
 *   stops it, but it bangs the door open. Inside, one straight dash through where you stood.
 * - **The Skitter** (the vent) — the vent rattles louder and louder. Inside, it drops from the
 *   ceiling onto the spot you were standing on.
 * - **The Twins** (a side door) — their eyes show at one door, then swap to the other at the last
 *   moment. Inside, they circle you holding hands and take turns lunging.
 * - **Lights-Out** (any opening) — the quiet one: the lamps flicker as it comes, a pale flutter at
 *   its opening. Inside, the lights go out round you, the fear climbs, and at the end it bites.
 *
 * Who plays it: the victim's own machine (`me`, read from their attacks), the Fear's sim for a bot
 * or a husk (`sim`, auto-played by difficulty), or the Fear's screen watching an online victim
 * play it on theirs (`view`, fed by relays and only drawn).
 */

export type HauntMode = 'me' | 'sim' | 'view';
type Owner = 'player' | 'npc';

export const HAUNT_MS = 16000;
export const DOOR_SHUT_MS = 2800;
export const SWITCH_R = 22;
const VENT_INSET = 170;
const FIRST_MS = 700;
const GAP_MS: [number, number] = [2300, 3300];
const MAX_COMING = 3;
/** The last few seconds spawn nothing: everything that comes has time to arrive. */
const LAST_SPAWN_MS = 5200;

const APPROACH: Record<HauntKind, [number, number]> = {
  longlegs: [5200, 6200],
  sprinter: [3800, 4800],
  skitter: [3800, 4500],
  twins: [4400, 5200],
  lightsout: [4600, 5400],
};
const SPRINT_CUE_MS = 1300;
const TWIN_SWAP_MS = 900;

const LONG_MS = 6500;
const LONG_SPEED = 78;
const LONG_DMG = 10;
const LONG_FEAR = 12;
const LONG_HIT_CD = 1000;
const SPRINT_SPEED = 640;
const SPRINT_DMG = 16;
const SPRINT_FEAR = 15;
const SKIT_DROP_MS = 850;
const SKIT_R = 58;
const SKIT_DMG = 14;
const SKIT_FEAR = 12;
const TWIN_MS = 5200;
const TWIN_ORBIT = 95;
const TWIN_LUNGE_EVERY = 1100;
const TWIN_LUNGE_MS = 380;
const TWIN_DMG = 6;
const TWIN_FEAR = 7;
const DARK_MS = 4200;
const DARK_FEAR_PER_S = 9;
const DARK_BITE = 10;
const DARK_BITE_FEAR = 10;

/** How well a bot keeps the doors, by difficulty: the chance it shuts in time, and how early it looks. */
const BOT_ODDS = [0.3, 0.45, 0.6, 0.75, 0.88];
const BOT_LEAD_MS = [700, 900, 1100, 1300, 1500];
const HUSK_ODDS = 0.45;

export interface HauntHost {
  readonly now: number;
  readonly bounds: Phaser.Geom.Rectangle;
  /** A thing got them: `dmg` damage (0 for none) and `fear`. The host decides who applies it. */
  hurt(room: HauntRoom, dmg: number, fear: number): void;
  sfx(name: string, x: number, rate?: number, volume?: number): void;
  /** The victim's machine telling the Fear's (mode `me`, the Fear online). Door indices as seen here. */
  tell(id: string): void;
  bodyR(f: Fighter): number;
}

interface Stalker {
  kind: HauntKind; door: number; shown: number; start: number; arriveAt: number; swapAt: number; cueAt: number;
  cued: boolean; botAt: number; botOk: boolean; botDoor: number; seed: number; soundAt: number;
}

interface Intruder {
  kind: HauntKind; door: number; x: number; y: number; vx: number; vy: number; ang: number;
  born: number; until: number; hitAt: number; hit: boolean; tx: number; ty: number; seed: number;
  cx: number; cy: number; lungeN: number; tickAt: number;
}

export class HauntRoom {
  readonly openings: Opening[];
  readonly switches: Array<{ x: number; y: number }>;
  readonly start: number;
  readonly until: number;
  private shutUntil = [0, 0, 0];
  private bangAt = [-1e9, -1e9, -1e9];
  private switchAt = [-1e9, -1e9, -1e9];
  private coming: Stalker[] = [];
  private inside: Intruder[] = [];
  private gone: Array<{ x: number; y: number; r: number; at: number; seed: number }> = [];
  private nextAt: number;
  private bag: HauntKind[] = [];
  private blackoutUntil = 0;

  constructor(
    private readonly host: HauntHost,
    readonly by: Owner,
    readonly victim: Fighter,
    readonly mode: HauntMode,
    /** Bot skill 0–4, or -1 for a husk. */
    private readonly skill: number,
    mirror: boolean,
    ms = HAUNT_MS,
  ) {
    const now = host.now;
    this.start = now;
    this.until = now + ms;
    this.nextAt = now + FIRST_MS;
    const b = host.bounds;
    const cy = b.centerY;
    const ventX = mirror ? b.right - VENT_INSET : b.left + VENT_INSET;
    this.openings = [
      { x: b.left, y: cy, nx: 1, ny: 0, half: 50, vent: false },
      { x: b.right, y: cy, nx: -1, ny: 0, half: 50, vent: false },
      { x: ventX, y: b.top, nx: 0, ny: 1, half: 34, vent: true },
    ];
    this.switches = [
      { x: b.left + 30, y: cy - 96 },
      { x: b.right - 30, y: cy - 96 },
      // On the vent's outer side, clear of the HP bar over the middle of the top wall.
      { x: ventX + (mirror ? 78 : -78), y: b.top + 30 },
    ];
  }

  private get now(): number { return this.host.now; }
  get over(): boolean { return this.now >= this.until; }
  isShut(i: number): boolean { return this.now < this.shutUntil[i]; }
  /** Lights-Out is in: the lights are out round the victim. */
  get blackout(): boolean { return this.now < this.blackoutUntil; }

  /** 0..1, how hard the lamps are flickering (Lights-Out on its way). */
  flicker(): number {
    let k = 0;
    for (const s of this.coming) {
      if (s.kind !== 'lightsout') continue;
      k = Math.max(k, Phaser.Math.Clamp(1 - (s.arriveAt - this.now) / 2600, 0, 1));
    }
    return k;
  }

  /** Slam door `i` shut (told to the Fear's machine when the victim plays it).  */
  shut(i: number): void {
    if (i < 0 || i > 2) return;
    const was = this.isShut(i);
    this.shutUntil[i] = this.now + DOOR_SHUT_MS;
    this.switchAt[i] = this.now;
    if (!was) this.host.sfx('fear-door', this.openings[i].x, 1, 0.55);
    if (this.mode === 'me') this.host.tell(`fear-hd:${i}`);
  }

  /** An attack of the victim's covered (x, y) with radius `r`: any switch under it flips. */
  strike(x: number, y: number, r: number): void {
    if (this.mode !== 'me') return;
    this.switches.forEach((s, i) => {
      if (Math.hypot(s.x - x, s.y - y) <= SWITCH_R + r) this.shut(i);
    });
  }

  // ── Relays, for a room this screen only watches ─────────────────────────

  viewShut(i: number): void {
    if (i < 0 || i > 2) return;
    if (!this.isShut(i)) this.host.sfx('fear-door', this.openings[i].x, 1, 0.35);
    this.shutUntil[i] = this.now + DOOR_SHUT_MS;
    this.switchAt[i] = this.now;
  }

  viewComing(kind: HauntKind, door: number, shown: number, ms: number): void {
    this.coming.push(this.stalker(kind, door, shown, ms));
  }

  viewEnter(kind: HauntKind, door: number): void {
    this.coming = this.coming.filter((s) => !(s.kind === kind && s.door === door));
    this.enter(kind, door);
  }

  // ── The night ──────────────────────────────────────────────────────────

  private nextKind(): HauntKind {
    if (!this.bag.length) {
      this.bag = Phaser.Utils.Array.Shuffle<HauntKind>(['longlegs', 'sprinter', 'skitter', 'twins', 'lightsout']);
    }
    return this.bag.pop()!;
  }

  private stalker(kind: HauntKind, door: number, shown: number, ms: number): Stalker {
    const now = this.now;
    const arriveAt = now + ms;
    const s: Stalker = {
      kind, door, shown, start: now, arriveAt, swapAt: arriveAt - TWIN_SWAP_MS, cueAt: arriveAt - SPRINT_CUE_MS,
      cued: false, botAt: Infinity, botOk: false, botDoor: door, seed: Math.random() * 100, soundAt: now,
    };
    if (this.mode === 'sim') {
      const lvl = Phaser.Math.Clamp(this.skill, 0, 4);
      let odds = this.skill < 0 ? HUSK_ODDS : BOT_ODDS[lvl];
      let lead = this.skill < 0 ? 900 : BOT_LEAD_MS[lvl];
      if (kind === 'lightsout') odds *= 0.75;
      s.botAt = arriveAt - lead;
      if (kind === 'sprinter') s.botAt = Math.max(s.botAt, s.cueAt + 250);
      if (kind === 'twins') {
        // The easy bots fall for the swap; the hard ones wait for it.
        if (lvl >= 2 && this.skill >= 0) s.botAt = Math.min(arriveAt - 120, Math.max(s.botAt, s.swapAt + 180));
        else s.botDoor = shown;
        lead = arriveAt - s.botAt;
      }
      s.botOk = Math.random() < odds && lead < DOOR_SHUT_MS - 200;
    }
    return s;
  }

  private spawn(): void {
    const kind = this.nextKind();
    const [lo, hi] = APPROACH[kind];
    const ms = lo + Math.random() * (hi - lo);
    let door: number;
    if (kind === 'skitter') door = 2;
    else if (kind === 'lightsout') door = Math.floor(Math.random() * 3);
    else {
      // Prefer a side door nothing else is heading for.
      const busy = new Set(this.coming.map((s) => s.door));
      const free = [0, 1].filter((d) => !busy.has(d));
      door = free.length ? free[Math.floor(Math.random() * free.length)] : Math.floor(Math.random() * 2);
    }
    const shown = kind === 'twins' ? 1 - door : door;
    const s = this.stalker(kind, door, shown, ms);
    this.coming.push(s);
    if (this.mode === 'me') this.host.tell(`fear-hs:${kind}:${door}:${shown}:${Math.round(ms)}`);
  }

  update(delta: number): void {
    const now = this.now;
    const dt = delta / 1000;
    if (this.mode !== 'view' && now >= this.nextAt && now < this.until - LAST_SPAWN_MS && this.coming.length < MAX_COMING) {
      this.spawn();
      this.nextAt = now + GAP_MS[0] + Math.random() * (GAP_MS[1] - GAP_MS[0]);
    }
    for (const s of this.coming) {
      if (s.kind === 'twins' && now >= s.swapAt && s.shown !== s.door) {
        s.shown = s.door;
        this.host.sfx('fear-giggle', this.openings[s.door].x, 1, 0.45);
      }
      if (s.kind === 'sprinter' && !s.cued && now >= s.cueAt) {
        s.cued = true;
        this.host.sfx('fear-scream', this.openings[s.door].x, 1.7, 0.4);
      }
      if (s.kind === 'skitter' && now >= s.soundAt && s.arriveAt - now < 2600) {
        s.soundAt = now + 380;
        this.host.sfx('fear-vent', this.openings[2].x, 0.9 + Math.random() * 0.4, 0.2 + 0.4 * (1 - (s.arriveAt - now) / 2600));
      }
      if (this.mode === 'sim' && now >= s.botAt) {
        s.botAt = Infinity;
        if (s.botOk) this.shut(s.botDoor);
      }
    }
    const arrived = this.coming.filter((s) => now >= s.arriveAt);
    this.coming = this.coming.filter((s) => now < s.arriveAt);
    for (const s of arrived) {
      if (this.mode === 'view') continue; // the victim's machine tells us what got in
      if (this.isShut(s.door)) {
        this.bangAt[s.door] = now;
        this.host.sfx('clang', this.openings[s.door].x, 0.5, 0.6);
        // The Sprinter hits the slab so hard the door bounces open.
        if (s.kind === 'sprinter') this.shutUntil[s.door] = now;
        continue;
      }
      this.enter(s.kind, s.door);
      if (this.mode === 'me') this.host.tell(`fear-he:${s.kind}:${s.door}`);
    }
    for (const it of this.inside) this.act(it, dt);
    this.inside = this.inside.filter((it) => {
      if (now < it.until) return true;
      this.gone.push({ x: it.x, y: it.y, r: 18, at: now, seed: it.seed });
      return false;
    });
    this.gone = this.gone.filter((g) => now - g.at < 450);
  }

  private enter(kind: HauntKind, door: number): void {
    const now = this.now;
    const o = this.openings[door];
    const x = o.x + o.nx * 26;
    const y = o.y + o.ny * 26;
    const v = this.victim;
    const it: Intruder = {
      kind, door, x, y, vx: 0, vy: 0, ang: Math.atan2(v.y - y, v.x - x), born: now, until: now + LONG_MS,
      hitAt: now + 400, hit: false, tx: v.x, ty: v.y, seed: Math.random() * 100, cx: v.x, cy: v.y, lungeN: -1, tickAt: now + 500,
    };
    if (kind === 'sprinter') {
      it.vx = Math.cos(it.ang) * SPRINT_SPEED;
      it.vy = Math.sin(it.ang) * SPRINT_SPEED;
      it.until = now + 2200;
      this.host.sfx('fear-scream', x, 1.3, 0.55);
    } else if (kind === 'skitter') {
      it.until = now + SKIT_DROP_MS + 450;
      this.host.sfx('fear-vent', x, 0.6, 0.6);
    } else if (kind === 'twins') {
      it.until = now + TWIN_MS;
      it.cx = (x + v.x) / 2;
      it.cy = (y + v.y) / 2;
      this.host.sfx('fear-giggle', x, 0.9, 0.6);
    } else if (kind === 'lightsout') {
      it.until = now + DARK_MS;
      this.blackoutUntil = it.until;
      this.host.sfx('fear-breath', x, 0.7, 0.7);
    } else {
      this.host.sfx('fear-breath', x, 0.6, 0.6);
    }
    this.inside.push(it);
  }

  private act(it: Intruder, dt: number): void {
    const now = this.now;
    const v = this.victim;
    const alive = v.active && v.hp > 0;
    const vr = this.host.bodyR(v);
    switch (it.kind) {
      case 'longlegs': {
        if (!alive) break;
        const d = Math.hypot(v.x - it.x, v.y - it.y) || 1;
        it.ang = Math.atan2(v.y - it.y, v.x - it.x);
        if (d > vr + 8) { it.x += ((v.x - it.x) / d) * LONG_SPEED * dt; it.y += ((v.y - it.y) / d) * LONG_SPEED * dt; }
        if (d < vr + 18 && now >= it.hitAt) {
          it.hitAt = now + LONG_HIT_CD;
          this.host.hurt(this, LONG_DMG, LONG_FEAR);
          this.host.sfx('stab', it.x, 0.7, 0.5);
        }
        break;
      }
      case 'sprinter': {
        it.x += it.vx * dt;
        it.y += it.vy * dt;
        const b = this.host.bounds;
        if (it.x < b.left - 40 || it.x > b.right + 40 || it.y < b.top - 40 || it.y > b.bottom + 40) it.until = now;
        if (alive && !it.hit && Math.hypot(v.x - it.x, v.y - it.y) < vr + 16) {
          it.hit = true;
          this.host.hurt(this, SPRINT_DMG, SPRINT_FEAR);
          this.host.sfx('stab', it.x, 0.9, 0.7);
        }
        break;
      }
      case 'skitter': {
        const k = (now - it.born) / SKIT_DROP_MS;
        if (k < 1) { it.x = it.tx; it.y = it.ty; break; }
        if (!it.hit) {
          it.hit = true;
          this.host.sfx('stone-slam', it.x, 1.6, 0.5);
          if (alive && Math.hypot(v.x - it.tx, v.y - it.ty) < SKIT_R + vr * 0.5) this.host.hurt(this, SKIT_DMG, SKIT_FEAR);
        }
        break;
      }
      case 'twins': {
        if (!alive) break;
        // The pair drifts after them, circling.
        it.cx += (v.x - it.cx) * Math.min(1, dt * 3);
        it.cy += (v.y - it.cy) * Math.min(1, dt * 3);
        const n = Math.floor((now - it.born) / TWIN_LUNGE_EVERY);
        const into = (now - it.born) % TWIN_LUNGE_EVERY;
        if (n !== it.lungeN && n >= 1) { it.lungeN = n; it.hit = false; }
        if (n >= 1 && into < TWIN_LUNGE_MS && !it.hit) {
          const a = this.twinAngle(it) + (n % 2 ? Math.PI : 0);
          const k = Math.sin((into / TWIN_LUNGE_MS) * Math.PI);
          const lx = it.cx + Math.cos(a) * TWIN_ORBIT * (1 - k);
          const ly = it.cy + Math.sin(a) * TWIN_ORBIT * (1 - k);
          if (Math.hypot(v.x - lx, v.y - ly) < vr + 12) {
            it.hit = true;
            this.host.hurt(this, TWIN_DMG, TWIN_FEAR);
            this.host.sfx('stab', lx, 1.5, 0.4);
          }
        }
        it.x = it.cx;
        it.y = it.cy;
        break;
      }
      case 'lightsout': {
        if (!alive) break;
        const a = (now - it.born) / 700;
        it.x = v.x + Math.cos(a) * 62;
        it.y = v.y + Math.sin(a) * 40 - 20;
        it.ang = Math.atan2(v.y - it.y, v.x - it.x);
        if (now >= it.tickAt) {
          it.tickAt = now + 500;
          this.host.hurt(this, 0, DARK_FEAR_PER_S / 2);
        }
        if (!it.hit && now >= it.until - 60) {
          it.hit = true;
          this.host.hurt(this, DARK_BITE, DARK_BITE_FEAR);
          this.host.sfx('stab', v.x, 0.6, 0.7);
        }
        break;
      }
    }
  }

  private twinAngle(it: Intruder): number { return ((this.now - it.born) / 1000) * 1.7; }

  /** What a bot standing in the room would most like to hide from: an intruder's position, or null. */
  nearestThreat(): { x: number; y: number } | null {
    const t = this.inside.find((i) => i.kind === 'longlegs' || i.kind === 'sprinter');
    return t ? { x: t.x, y: t.y } : null;
  }

  // ── Drawing ────────────────────────────────────────────────────────────

  /** The doors, vent and switches (`room`), the things inside (`air`). */
  draw(room: Phaser.GameObjects.Graphics, air: Phaser.GameObjects.Graphics, tint: FearColorFn, t: number): void {
    const now = this.now;
    this.openings.forEach((o, i) => {
      const shut = this.isShut(i) ? Math.min(1, (now - this.switchAt[i]) / 140) : Math.max(0, 1 - (now - this.shutUntil[i]) / 200);
      let peek: { kind: HauntKind; k: number; seed: number } | null = null;
      let rattle = 0;
      for (const s of this.coming) {
        const left = s.arriveAt - now;
        if (s.kind === 'skitter' && i === 2) rattle = Math.max(rattle, Phaser.Math.Clamp(1 - left / 2600, 0, 1));
        if (s.shown !== i) continue;
        let pk = 0;
        if (s.kind === 'longlegs') pk = Phaser.Math.Clamp(1 - left / 2600, 0, 1);
        else if (s.kind === 'twins') pk = Phaser.Math.Clamp(1 - left / 2400, 0, 1) * (Math.abs(now - s.swapAt) < 120 ? 0.2 : 1);
        else if (s.kind === 'sprinter') pk = now >= s.cueAt ? 1 : 0;
        else if (s.kind === 'lightsout') pk = 0.55 * Phaser.Math.Clamp(1 - left / 2600, 0, 1);
        else if (s.kind === 'skitter') pk = Phaser.Math.Clamp(1 - left / 1200, 0, 1);
        if (pk > (peek?.k ?? 0)) peek = { kind: s.kind, k: pk, seed: s.seed };
      }
      const bang = Math.max(0, 1 - (now - this.bangAt[i]) / 300);
      drawOpening(room, tint, o, shut, t, peek, bang, rattle);
      const sw = this.switches[i];
      const left = this.isShut(i) ? (this.shutUntil[i] - now) / DOOR_SHUT_MS : 0;
      const alarm = peek ? peek.k : rattle;
      drawSwitch(room, tint, sw.x, sw.y, SWITCH_R, left, alarm, t, Math.max(0, 1 - (now - this.switchAt[i]) / 220));
    });
    for (const it of this.inside) this.drawIntruder(air, tint, it, t);
    for (const g of this.gone) drawVanish(air, tint, g.x, g.y, g.r, (now - g.at) / 450, t, g.seed);
  }

  private drawIntruder(g: Phaser.GameObjects.Graphics, tint: FearColorFn, it: Intruder, t: number): void {
    const now = this.now;
    const a = Math.min(1, (now - it.born) / 200, (it.until - now) / 200 + 0.2);
    switch (it.kind) {
      case 'longlegs': drawLonglegs(g, tint, it.x, it.y, it.ang, t, a); break;
      case 'sprinter': drawSprinter(g, tint, it.x, it.y, Math.atan2(it.vy, it.vx), t, a, true); break;
      case 'skitter': {
        const k = Math.min(1, (now - it.born) / SKIT_DROP_MS);
        if (k < 1) drawDropShadow(g, tint, it.tx, it.ty, SKIT_R, k, t);
        drawSkitter(g, tint, it.x, it.y - (1 - k * k) * 160, Math.PI / 2, t, a, 1 - k);
        break;
      }
      case 'twins': {
        const base = this.twinAngle(it);
        const into = (now - it.born) % TWIN_LUNGE_EVERY;
        const n = Math.floor((now - it.born) / TWIN_LUNGE_EVERY);
        const pos: Array<[number, number, number]> = [];
        for (const sd of [0, 1]) {
          const ang = base + sd * Math.PI;
          const lunging = n >= 1 && (n % 2) === sd && into < TWIN_LUNGE_MS;
          const k = lunging ? Math.sin((into / TWIN_LUNGE_MS) * Math.PI) : 0;
          pos.push([it.cx + Math.cos(ang) * TWIN_ORBIT * (1 - k), it.cy + Math.sin(ang) * TWIN_ORBIT * (1 - k), k]);
        }
        // The held hands: a line of black string between them when neither lunges.
        if (pos[0][2] < 0.1 && pos[1][2] < 0.1) {
          g.lineStyle(1, tint(0x2a1a22), 0.5 * a);
          g.lineBetween(pos[0][0], pos[0][1], pos[1][0], pos[1][1]);
        }
        pos.forEach(([x, y, k], i) => {
          const o = pos[1 - i];
          drawTwin(g, tint, x, y, Math.atan2(it.cy - y, it.cx - x), t + i, a, o[0], o[1], k);
        });
        break;
      }
      case 'lightsout': drawMoth(g, tint, it.x, it.y, it.ang, t, a); break;
    }
  }
}
