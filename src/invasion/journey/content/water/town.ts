import type { G } from '../../../../isles/art/IsleArt';
import type { NpcLook } from '../../../../isles/IslesTypes';
import { clamp01, dist, isleHusk, type Job, type Script } from '../../JourneyScript';
import type { Pt } from '../../JourneyTypes';
import { fillPts, post, rope, spray, wobble } from '../kit';
import { nearFirst } from './palace';
import { tideLevel, untilFlood } from './tide';

// ── 7. The reader and the presses ────────────────────────────────────

const DESK: Pt = { x: 600, y: 240 };
const PRESSES: Pt[] = [{ x: 330, y: 250 }, { x: 420, y: 420 }, { x: 600, y: 480 }, { x: 780, y: 420 }, { x: 870, y: 250 }];
const PAGES = [3, 4, 5, 5];
const INK = 0x2a4aff;

/** Five letters nobody has to be able to read: fish, anchor, wave, crown, eye. */
function glyph(g: G, i: number, x: number, y: number, s: number, c: number): void {
  g.lineStyle(s * 0.16, c, 1); g.fillStyle(c, 1);
  if (i === 0) { g.fillEllipse(x + s * 0.12, y, s * 1.2, s * 0.7); g.fillTriangle(x - s * 0.35, y, x - s * 0.85, y - s * 0.4, x - s * 0.85, y + s * 0.4); g.fillStyle(0xffffff, 1); g.fillCircle(x + s * 0.4, y - s * 0.08, s * 0.1); } else if (i === 1) { g.strokeCircle(x, y - s * 0.62, s * 0.18); g.lineBetween(x, y - s * 0.44, x, y + s * 0.7); g.lineBetween(x - s * 0.35, y - s * 0.2, x + s * 0.35, y - s * 0.2); g.beginPath(); g.arc(x, y + s * 0.1, s * 0.6, 0.25, Math.PI - 0.25); g.strokePath(); } else if (i === 2) for (const d of [-0.4, 0, 0.4]) { g.beginPath(); for (let n = 0; n <= 12; n++) { const px = x - s * 0.8 + (n / 12) * s * 1.6, py = y + d * s + Math.sin((n / 12) * Math.PI * 4) * s * 0.14; if (n) g.lineTo(px, py); else g.moveTo(px, py); } g.strokePath(); } else if (i === 3) { g.fillRect(x - s * 0.7, y + s * 0.2, s * 1.4, s * 0.35); for (const d of [-0.5, 0, 0.5]) g.fillTriangle(x + d * s - s * 0.24, y + s * 0.25, x + d * s + s * 0.24, y + s * 0.25, x + d * s, y - s * 0.62); } else { g.fillEllipse(x, y, s * 1.6, s * 0.9); g.fillStyle(0xffffff, 1); g.fillCircle(x, y, s * 0.32); g.fillStyle(c, 1); g.fillCircle(x, y, s * 0.17); }
}
/** v: [page, letter, seconds the reading lasts, who is reading, blot (s), then five letters, then five presses' rest (s)]. */
export const presses: Script = {
  name: 'one reads, the rest press',
  begin: (h) => { h.v.push(0, 0, 0, -1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0); set(h.v, h.rnd); h.tally(0, PAGES.length); },
  tick: (h) => {
    const v = h.v;
    v[2] = Math.max(0, v[2] - h.dt); v[4] = Math.max(0, v[4] - h.dt); if (v[2] <= 0) v[3] = -1;
    for (let i = 10; i < 15; i++) v[i] = Math.max(0, v[i] - h.dt);
    h.progress((v[0] + v[1] / PAGES[Math.min(3, v[0])]) / PAGES.length);
  },
  focus: (v, _who, see) => {
    see(0, DESK.x, DESK.y + 34, 'Read the page aloud', 0, 72);
    PRESSES.forEach((p, i) => { if (v.v[10 + i] <= 0) see(1 + i, p.x, p.y, ['Press FISH', 'Press ANCHOR', 'Press WAVE', 'Press CROWN', 'Press EYE'][i], 0, 66); });
  },
  use: (h, key, p) => {
    const v = h.v;
    if (key === 0) { v[2] = h.party === 1 ? 7 : 0.8; v[3] = p.id; return; }
    const i = key - 1;
    if (!(p.tap || p.bot) || v[10 + i] > 0 || v[4] > 0) return;
    v[10 + i] = 0.9; h.sfx('stone-slam', 0.6); h.fx('stamp', i, PRESSES[i].x, PRESSES[i].y);
    if (v[5 + v[1]] === i) {
      v[1]++; h.sfx('crystal-chime', 0.5);
      if (v[1] < PAGES[v[0]]) return;
      v[0]++; v[1] = 0; h.tally(v[0], PAGES.length); h.shards(1);
      if (v[0] >= PAGES.length) { h.sfx('holy-chord', 0.7); h.done(); return; }
      set(v, h.rnd); h.say(['One page. The lock on the bridge just moved. Next!', 'Two. They get longer.', 'Last page!'][v[0] - 1]); h.summon(null); h.summon(isleHusk('water', 'wrecker'));
    } else { // The wrong letter: ink everywhere, and that page from the top.
      v[4] = 1.4; v[1] = 0; h.sfx('error-popup', 0.6); h.fx('blot', PRESSES[i].x, PRESSES[i].y);
      for (const q of h.people) { const d = dist(q, PRESSES[i]); if (d < 110) { h.hurt(q.id, 16); h.shove(q.id, ((q.x - PRESSES[i].x) / (d || 1)) * 460, ((q.y - PRESSES[i].y) / (d || 1)) * 460 + 40); } }
      h.say('Blotted. That page again, from the top.');
    }
  },
  jobs: (h, p) => {
    const v = h.v, read: Job = { key: 'read', x: DESK.x, y: DESK.y + 40, work: true }, at = PRESSES[v[5 + v[1]]] ?? PRESSES[0], press: Job = { key: 'press', x: at.x, y: at.y + 8, work: v[2] > 0 };
    if (h.party === 1) return [v[2] > 2.4 || (v[2] > 0 && dist(p, at) < 90) ? { ...press, work: v[10 + v[5 + v[1]]] <= 0 } : read];
    if (v[3] === p.id) return p.bot && h.people.some((q) => !q.bot && q.hold && dist(q, read) < 60) ? [press] : [read, press];
    return v[3] >= 0 ? [{ ...press, work: p.bot || v[10 + v[5 + v[1]]] <= 0 }, read] : [read, press];
  },
  crew: 2,
  anchor: () => ({ x: 600, y: 350, r: 170 }),
  goal: (v) => (v.v[2] > 0 ? 'Press the letter being read' : 'Somebody read the page aloud'),
  paint: ({ g, hi, air, v, t, ring, arrow }) => {
    const reading = v.v[2] > 0, want = v.v[5 + v.v[1]], n = PAGES[Math.min(3, v.v[0])];
    // The desk, and a page as big as a door.
    g.fillStyle(0x000000, 0.4); g.fillEllipse(DESK.x, DESK.y + 24, 150, 34); g.fillStyle(0x08080c, 1); g.fillRoundedRect(DESK.x - 66, DESK.y - 36, 132, 60, 6); g.fillStyle(0xf4f2ea, 1); g.fillRoundedRect(DESK.x - 62, DESK.y - 33, 124, 30, 3); g.fillStyle(0x24242c, 1); g.fillRect(DESK.x - 62, DESK.y + 2, 124, 19);
    for (let i = 0; i < n; i++) { const x = DESK.x - 50 + i * (100 / Math.max(1, n - 1)); g.fillStyle(i < v.v[1] ? INK : 0xb8b8c0, i < v.v[1] ? 1 : 0.6); if (i < v.v[1]) glyph(g, v.v[5 + i], x, DESK.y - 18, 9, INK); else fillPts(g, wobble(x, DESK.y - 18, 8, 6, 0, i), 0x9a9aa8, 0.7); }
    if (!reading) { ring(DESK.x, DESK.y + 40, 40, 0xffd070); arrow(DESK.x, DESK.y - 62 + Math.sin(t * 4) * 5, Math.PI / 2, 0xffd070); } else {
      const y = DESK.y - 96 + Math.sin(t * 3) * 3;
      air.fillStyle(0x08080c, 1); air.fillRoundedRect(DESK.x - 47, y - 40, 94, 78, 14); air.fillTriangle(DESK.x - 12, y + 36, DESK.x + 12, y + 36, DESK.x, y + 56); air.fillStyle(0xffffff, 1); air.fillRoundedRect(DESK.x - 43, y - 36, 86, 70, 11); air.fillTriangle(DESK.x - 9, y + 33, DESK.x + 9, y + 33, DESK.x, y + 50);
      glyph(air, want, DESK.x, y, 27, INK);
    }
    PRESSES.forEach((p, i) => {
      const down = clamp01(v.v[10 + i] / 0.9), hot = reading && want === i, dy = down * 22;
      g.fillStyle(0x000000, 0.4); g.fillEllipse(p.x, p.y + 4, 84, 24); g.fillStyle(0x08080c, 1); g.fillRoundedRect(p.x - 38, p.y - 76, 76, 80, 6); g.fillStyle(0xf4f2ea, 1); g.fillRect(p.x - 32, p.y - 70, 8, 70); g.fillRect(p.x + 24, p.y - 70, 8, 70); g.fillStyle(0x3a3a46, 1); g.fillRect(p.x - 24, p.y - 70, 48, 70); g.fillStyle(0xf4f2ea, 1); g.fillRect(p.x - 22, p.y - 14, 44, 12); glyph(g, i, p.x, p.y - 8, 5, INK);
      hi.fillStyle(0x08080c, 1); hi.fillRect(p.x - 4, p.y - 92 + dy, 8, 34); hi.fillRoundedRect(p.x - 27, p.y - 64 + dy, 54, 40, 5); hi.fillStyle(hot ? 0xfff0b0 : 0xffffff, 1); hi.fillRoundedRect(p.x - 24, p.y - 61 + dy, 48, 34, 4); glyph(hi, i, p.x, p.y - 44 + dy, 13, hot ? 0xd83a2a : INK); hi.fillStyle(0x08080c, 1); hi.fillRoundedRect(p.x - 24, p.y - 97 + dy, 48, 8, 4); hi.fillStyle(INK, 1); hi.fillCircle(p.x - 24, p.y - 93 + dy, 6); hi.fillCircle(p.x + 24, p.y - 93 + dy, 6);
      if (hot) { ring(p.x, p.y + 10, 40, 0xffd070); arrow(p.x, p.y - 122 + Math.sin(t * 6) * 6, Math.PI / 2, 0xffd070); }
    });
  },
  onFx: (kind, n) => kind === 'blot' ? { ms: 1500, sound: 'slime-splat', paint: ({ g }, k) => { for (let i = 0; i < 7; i++) fillPts(g, wobble(n[0] + Math.cos(i * 2.2) * 70 * Math.min(1, k * 5), n[1] + Math.sin(i * 2.2) * 46 * Math.min(1, k * 5), 34 - i * 2, 24 - i, 0, i, 0.12), 0x08080c, 1 - k); } }
    : { ms: 320, paint: ({ hi }, k) => spray(hi, n[1], n[2] - 6, k, 40, 8, INK) },
};
function set(v: number[], rnd: () => number): void { let last = -1; for (let i = 5; i < 10; i++) { let q = Math.floor(rnd() * 5); if (q === last) q = (q + 2) % 5; v[i] = last = q; } }

// ── 8. Heave ─────────────────────────────────────────────────────────

const MAST: Pt = { x: 860, y: 330 }, HANDS: Pt[] = [{ x: 660, y: 400 }, { x: 585, y: 430 }, { x: 510, y: 460 }, { x: 435, y: 490 }];
const BEAT = 1.35;
/** v: [raised 0–1, through this beat 0–1, seconds of squall (below 0: until the next), hands on, how good the last pull was]. */
export const heave: Script = {
  name: 'heave the mainsail up on the beat',
  begin: (h) => { h.v.push(0, 0, -11, 0, 0); },
  tick: (h) => {
    const v = h.v, was = v[1], squall = v[2] > 0, on = h.people.filter((p) => p.hold && HANDS.some((q) => dist(p, q) < 60)).length;
    v[3] = on; v[4] = Math.max(0, v[4] - h.dt * 1.6);
    if (squall) {
      v[2] -= h.dt; if (on === 0) v[0] = Math.max(0, v[0] - h.dt * 0.085);
      if (v[2] <= 0) { v[2] = -10 - h.rnd() * 4; h.say('Now HEAVE!'); }
    } else {
      v[2] += h.dt; if (v[2] >= 0) { v[2] = 2.6; h.sfx('gust', 1); h.say('Squall! Do not pull. HOLD it!'); h.fx('gust', 0); for (let i = 0; i < 2; i++) h.summon(null); }
      v[1] += h.dt / BEAT;
      if (v[1] >= 1) { v[1] -= 1; h.sfx('drum-hit', 0.65); }
      // Hands that only hang on still help, a little, every beat.
      if (was < 0.96 && v[1] >= 0.96 && on > 0) v[0] = Math.min(1, v[0] + (h.party === 1 ? 0.024 : 0.011) * on);
      if (on === 0) v[0] = Math.max(0, v[0] - h.dt * 0.012);
    }
    h.progress(v[0]);
    if (v[0] >= 1) { h.sfx('stretch', 1); h.done(); }
  },
  focus: (v, _who, see) => HANDS.forEach((p, i) => see(i, p.x, p.y, v.v[2] > 0 ? 'HOLD!' : 'Press on the beat: heave', v.v[0], 60)),
  use: (h, _k, p) => {
    const v = h.v;
    if (v[2] > 0) return;
    const good = v[1] > 0.84 || v[1] < 0.14;
    if (p.bot ? h.rnd() < h.dt * 0.55 : p.tap) { if (p.bot || good) { v[0] = Math.min(1, v[0] + (h.party === 1 ? 0.062 : 0.036)); v[4] = 1; h.fx('heave', p.x, p.y); h.sfx('stretch', 0.35); } else { v[0] = Math.max(0, v[0] - 0.012); h.sfx('ui-denied', 0.3); } }
  },
  jobs: (h, p) => nearFirst(p, HANDS.map((q, i): Job => ({ key: `hand${i}`, ...q, work: true }))),
  crew: 1,
  anchor: () => ({ x: 580, y: 470, r: 170 }),
  goal: (v) => (v.v[2] > 0 ? 'SQUALL! Hold on, do not let go' : null),
  paint: ({ g, hi, air, v, t, ring }) => {
    const [up, beat, sq, on, good] = v.v, squall = sq > 0, blow = squall ? 1 : 0.35;
    // The mast, the yard, and as much sail as they have won.
    g.fillStyle(0x000000, 0.35); g.fillEllipse(MAST.x, MAST.y + 6, 120, 34); hi.fillStyle(0x140e08, 1); hi.fillRect(MAST.x - 12, MAST.y - 246, 24, 250); hi.fillStyle(0x7a5630, 1); hi.fillRect(MAST.x - 9, MAST.y - 244, 18, 246); hi.fillStyle(0xa87c4a, 1); hi.fillRect(MAST.x - 6, MAST.y - 242, 5, 242);
    const top = MAST.y - 40 - up * 186, foot = MAST.y - 16, b = Math.sin(t * (squall ? 9 : 2.4)) * 10 * blow + 26 * blow;
    for (let i = 0; i < 9; i++) { // Panel by panel, so it bellies.
      const x0 = MAST.x - 134 + i * 30, x1 = x0 + 30, q0 = Math.sin((i / 9) * Math.PI) * b, q1 = Math.sin(((i + 1) / 9) * Math.PI) * b;
      hi.fillStyle(i % 2 ? 0xe8dcc0 : 0xd8c8a4, 1); hi.beginPath(); hi.moveTo(x0, top); hi.lineTo(x1, top); hi.lineTo(x1, foot + q1); hi.lineTo(x0, foot + q0); hi.closePath(); hi.fillPath();
    }
    if (up > 0.3) { hi.lineStyle(9, 0x2a6a9a, 0.85); hi.strokeCircle(MAST.x, (top + foot) / 2 + b * 0.4, 30 * up); hi.fillStyle(0x2a6a9a, 0.85); for (const d of [-1, 0, 1]) hi.fillTriangle(MAST.x + d * 20 * up - 8, (top + foot) / 2, MAST.x + d * 20 * up + 8, (top + foot) / 2, MAST.x + d * 20 * up, (top + foot) / 2 - 26 * up); }
    hi.fillStyle(0x140e08, 1); hi.fillRoundedRect(MAST.x - 146, top - 10, 292, 16, 6); hi.fillStyle(0x9a7040, 1); hi.fillRoundedRect(MAST.x - 143, top - 8, 286, 11, 5);
    // The halyard, and four places to hang on to it.
    rope(hi, { x: MAST.x, y: MAST.y - 246 }, { x: HANDS[0].x + 24, y: HANDS[0].y - 26 }, 0xd8b880, 5, 0.97); rope(hi, { x: HANDS[0].x + 24, y: HANDS[0].y - 26 }, { x: HANDS[3].x - 60, y: HANDS[3].y - 14 }, 0xd8b880, 6, on ? 0.96 : 0.55, t);
    post(g, HANDS[0].x + 24, HANDS[0].y, 34, 0x6a4a2a, true);
    HANDS.forEach((p) => ring(p.x, p.y + 6, 30, squall ? 0xff8a5a : 0xffd070));
    // The beat: rings that close on the rope.
    const cx = 600, cy = 588, r = 26;
    air.fillStyle(0x0a0608, 0.7); air.fillRoundedRect(cx - 170, cy - 26, 340, 52, 26);
    if (squall) { air.fillStyle(0xff6a3a, 0.5 + 0.5 * Math.sin(t * 14)); air.fillRoundedRect(cx - 160, cy - 16, 320 * clamp01(sq / 2.6), 32, 16); } else {
      air.lineStyle(4, 0xffffff, 0.9); air.strokeCircle(cx, cy, r); air.fillStyle(good > 0 ? 0x8affa0 : beat > 0.84 || beat < 0.14 ? 0xffd070 : 0x4a3a34, good > 0 ? 0.4 + good * 0.6 : 0.8); air.fillCircle(cx, cy, r - 5);
      for (const s of [-1, 1]) for (const n of [0, 1]) { const x = cx + s * (1 - beat + n) * 75; if (Math.abs(x - cx) < 158) { air.fillStyle(0xffe0a0, 1 - n * 0.5); air.fillRoundedRect(x - 5, cy - 17, 10, 34, 5); } }
    }
  },
  onFx: (kind, n) => kind === 'gust' ? { ms: 2400, paint: ({ air }, k) => { for (let i = 0; i < 34; i++) { const u = (k * 3 + i * 0.13) % 1, y = 90 + ((i * 71) % 620); air.lineStyle(3, 0xffffff, 0.4 * Math.sin(u * Math.PI)); air.lineBetween(1300 * u - 60, y, 1300 * u + 50, y - 8); } } }
    : { ms: 350, paint: ({ hi }, k) => spray(hi, n[0], n[1], k, 34, 7, 0xffe0a0) },
};

// ── 9. The causeway ──────────────────────────────────────────────────

const ROAD: Pt[] = [{ x: 600, y: 120 }, { x: 600, y: 700 }], ROADLEN = 580;
/** Rocks that stay dry, as distances down the road. */
const REFUGES = [170, 330, 490];
const BELLS: Pt[] = [{ x: 470, y: 180 }, { x: 740, y: 450 }];
const FOLK = 8, NEED = 8, PACE = 32;
const LOOKS: NpcLook[] = [
  { body: 0xe0a878, accent: 0x3a6a8a, hat: 'cap' }, { body: 0xc88a60, accent: 0xb8503a, hat: 'bandana', traits: ['scarf'] }, { body: 0xf0c8a0, accent: 0x5a7a4a, hat: 'none', size: 0.74 }, { body: 0x9a6a4a, accent: 0xd8b040, hat: 'hood', traits: ['pack'] },
  { body: 0xd8986a, accent: 0x6a4a8a, hat: 'none', traits: ['beard', 'cane'] }, { body: 0xe8b890, accent: 0x2a8a8a, hat: 'cap', size: 0.8 }, { body: 0xb87a50, accent: 0x8a3a4a, hat: 'tophat' }, { body: 0xf0d0b0, accent: 0x4a5a9a, hat: 'bandana', traits: ['satchel'] },
];
const shelter = (d: number): boolean => d < 40 || REFUGES.some((r) => Math.abs(d - r) < 40);
/** v: [walking (1) or halted (0), delivered, then each of the eight: distance down the road; −1 across; a fraction .5 on top while they cower]. */
export const causeway: Script = {
  name: 'call them across between tides',
  begin: (h) => { h.v.push(0, 0); for (let i = 0; i < FOLK; i++) h.v.push(-20 * i); h.tally(0, NEED); },
  tick: (h) => {
    const v = h.v, l = tideLevel(h);
    for (let i = 0; i < FOLK; i++) {
      const d = v[2 + i];
      if (d < -900) continue;
      const y = ROAD[0].y + Math.max(0, d), scared = d > 40 && h.husks.some((k) => Math.hypot(k.x - 600, k.y - y) < 74);
      if (l > 0.5 && !shelter(d)) { // Taken: back to where they started, wet through.
        h.fx('swept', 600, y); h.sfx('splash', 0.8); v[2 + i] = -30 * (1 + i % 3); h.say(['Man in the water! They have him. From the start, then.', 'She is all right! She is swimming back!', 'Get them on the rocks before it turns!'][i % 3]); continue;
      }
      // Halted, they still walk on as far as the next dry rock.
      const stop = REFUGES.find((r) => r - 34 <= d && d <= r + 34), ahead = v.slice(2).some((q, j) => j !== i && q > d && q - d < 17 && q > -900);
      const move = scared || ahead ? 0 : v[0] ? 1 : d < 0 ? 0 : stop !== undefined && d >= stop - 30 + (i % 4) * 16 ? 0 : d < 20 ? 0 : 1;
      v[2 + i] = Math.min(ROADLEN, d + move * h.dt * PACE);
      if (v[2 + i] >= ROADLEN - 6) { v[2 + i] = -999; v[1]++; h.tally(v[1], NEED); h.shards(1); h.sfx('heal', 0.4); if (v[1] === 4) { h.say('Four over! Keep them coming!'); h.summon(isleHusk('water', 'diver')); } }
    }
    if (v[1] >= NEED) h.done();
  },
  focus: (v, _who, see) => BELLS.forEach((b, i) => see(i, b.x, b.y, v.v[0] ? 'Ring them to a HALT' : 'Ring them ON', 0, 68)),
  use: (h, i, p) => {
    if (!p.tap) return;
    if (p.bot && wise(h) === h.v[0]) return;
    h.v[0] = h.v[0] ? 0 : 1; h.sfx('crystal-chime', 1); h.sfx('holy-chord', 0.4); h.fx('ring', BELLS[i].x, BELLS[i].y); h.say(h.v[0] ? 'Come on! Walk! WALK!' : 'Halt! Onto the rocks!');
  },
  jobs: (h, p) => (wise(h) !== h.v[0] ? nearFirst(p, BELLS.map((b, i): Job => ({ key: `bell${i}`, x: b.x, y: b.y + 6, work: !h.people.some((q) => q === p && !p.bot && q.hold) }))) : [{ key: 'walk', x: 640, y: front(h), near: 60 }]),
  anchor: (h) => ({ x: 600, y: front(h), r: 130 }),
  // They would rather have somebody who cannot run.
  lure: (h, k) => { const p = h.nearest(k.x, k.y, 190); if (p) return null; let best: Pt | null = null, bd = 420; for (let i = 0; i < FOLK; i++) { const d = h.v[2 + i]; if (d < 40) continue; const q = { x: 600, y: ROAD[0].y + d }, n = dist(q, k); if (n < bd) { bd = n; best = q; } } return best; },
  goal: (v) => (tideLevel(v) > 0.05 ? 'High water. Keep them on the rocks!' : v.v[0] ? untilFlood(v) < 5 ? 'Tide coming. Ring the HALT!' : null : 'It is out. Ring them ON!'),
  paint: ({ g, hi, v, t, ring, arrow, npc }) => {
    for (const r of REFUGES) { const y = ROAD[0].y + r; g.fillStyle(0x0a1418, 0.5); g.fillEllipse(600, y + 12, 220, 74); fillPts(g, wobble(600, y + 4, 104, 33, 0, r, 0.06), 0x2a3438, 1); fillPts(g, wobble(600, y - 2, 98, 28, 0, r, 0.06), 0x7a8480, 1); fillPts(g, wobble(596, y - 6, 78, 18, 0, r, 0.07), 0x98a29a, 1); for (let i = 0; i < 6; i++) { g.fillStyle(0x4a7a58, 0.8); g.fillEllipse(600 + Math.cos(i * 1.1 + r) * 84, y + Math.sin(i * 1.1 + r) * 20, 18, 7); } post(g, 706, y + 4, 44, 0xb83a2a); post(hi, 494, y + 4, 44, 0xe8e0d0); }
    for (let i = 0; i < FOLK; i++) {
      const d = v.v[2 + i]; if (d < -900) continue;
      const y = ROAD[0].y + Math.max(-16, d * (d < 0 ? 0.25 : 1)), x = 600 + (d < 0 ? (i - 3.5) * 24 : Math.sin(i * 2.4) * 22), scared = d > 40 && v.husks.some((k) => Math.hypot(k.x - 600, k.y - y) < 74);
      npc(LOOKS[i], x, y, { moving: !!v.v[0] && !scared, look: Math.PI / 2, cower: scared });
      if (scared) { hi.fillStyle(0x0a0608, 0.9); hi.fillCircle(x, y - 40, 10); hi.fillStyle(0xff6a4a, 1); hi.fillRect(x - 2, y - 47, 4, 8); hi.fillRect(x - 2, y - 37, 4, 4); }
    }
    const want = wise(v) !== v.v[0];
    BELLS.forEach((b) => {
      const sw = Math.sin(t * 9) * (v.v[0] ? 0.12 : 0.02);
      g.fillStyle(0x000000, 0.4); g.fillEllipse(b.x, b.y + 4, 70, 20); for (const s of [-1, 1]) { g.fillStyle(0x140e08, 1); g.fillRect(b.x + s * 24 - 5, b.y - 66, 10, 70); g.fillStyle(0x8a6238, 1); g.fillRect(b.x + s * 24 - 3, b.y - 64, 6, 66); } g.fillStyle(0x140e08, 1); g.fillRect(b.x - 34, b.y - 74, 68, 12); g.fillStyle(0xa87c4a, 1); g.fillRect(b.x - 32, b.y - 72, 64, 8);
      const bx = b.x + sw * 40; hi.fillStyle(0x241404, 1); hi.fillTriangle(bx, b.y - 68, bx - 22, b.y - 28, bx + 22, b.y - 28); hi.fillEllipse(bx, b.y - 28, 46, 12); hi.fillStyle(0xe0a83a, 1); hi.fillTriangle(bx, b.y - 62, bx - 17, b.y - 30, bx + 17, b.y - 30); hi.fillEllipse(bx, b.y - 30, 38, 8); hi.fillStyle(0xfff0b0, 0.8); hi.fillTriangle(bx - 3, b.y - 56, bx - 10, b.y - 34, bx - 4, b.y - 34); hi.fillStyle(0x3a2408, 1); hi.fillCircle(bx - sw * 60, b.y - 23, 5);
      ring(b.x, b.y + 6, 36, want ? 0xffd070 : 0x6a8a9a); if (want) arrow(b.x, b.y - 96 + Math.sin(t * 7) * 6, Math.PI / 2, 0xffd070);
    });
    ring(600, 700, 60, 0x8affb0);
  },
  onFx: (kind, [x, y]) => kind === 'ring' ? { ms: 900, paint: ({ hi }, k) => { for (let i = 0; i < 3; i++) { const q = clamp01(k * 1.4 - i * 0.18); hi.lineStyle(5 * (1 - q), 0xffe08a, 1 - q); hi.strokeCircle(x, y - 40, q * 210); } } } : { ms: 700, paint: ({ hi }, k) => spray(hi, x, y, k, 90, 14, 0xc8f4ff) },
};
/** What a sensible person would be ringing just now. */
function wise(v: Parameters<typeof tideLevel>[0]): number {
  if (tideLevel(v) > 0.02) return 0;
  // Long enough left for the furthest behind to make the next rock.
  let need = 0;
  for (let i = 0; i < FOLK; i++) { const d = v.v[2 + i]; if (d < -900 || d < 40) continue; const next = REFUGES.find((r) => r > d + 30) ?? ROADLEN; need = Math.max(need, (next - d) / PACE); }
  const left = untilFlood(v);
  return left > Math.max(3.4, need + 0.6) ? 1 : 0;
}
const front = (v: { v: number[] }): number => ROAD[0].y + Math.max(100, Math.min(460, Math.max(...v.v.slice(2)) + 40));
