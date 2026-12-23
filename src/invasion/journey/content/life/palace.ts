import type { Husk } from '../../../Husk';
import { clamp01, dist, type Host, type Job, type Person, type Script, type View } from '../../JourneyScript';
import type { Pt } from '../../JourneyTypes';
import { post, rope, spray } from '../kit';
import { creep, eyes, hedge, INK, leaf, LEAF, rose, tangle, vine } from './art';
import { GARDENER } from './dead';
import { addPods, nearFirst, paintPods, plant, podDanger, podFx, throwPod, tickPods, wild } from './root';

// ── 1. Prune it all at once ──────────────────────────────────────────

const HEART: Pt = { x: 600, y: 648 };
const ROOTS: Pt[] = [{ x: 170, y: 300 }, { x: 330, y: 480 }, { x: 600, y: 330 }, { x: 870, y: 480 }, { x: 1030, y: 300 }];
/** Which roots hold it up, each time round, for a party of 1, 2, 3 and 4. */
const FIRST = [[1, 3], [1, 3], [1, 2, 3], [1, 2, 3]], THEN = [[0, 2, 4], [0, 2, 4], [0, 2, 4, 3], [0, 1, 3, 4]], LAST = [[1, 2, 3], [0, 1, 3, 4], [0, 1, 2, 3, 4], [0, 1, 2, 3, 4]];
const R_PODS = 8, KNIT = [19, 15, 13, 12], SAW = 2.2;
const up = (v: View, i: number): boolean => ((v.v[1] ?? 0) & (1 << i)) !== 0;
/** v: [round (.5: reeling), which roots are in it (bits), five roots (0–1 how far through; over 1 it is cut, seconds left + 1), seconds they take to knit, then pods]. */
export const prune: Script = wild({
  name: 'cut every root before the first grows back',
  crew: 3,
  begin: (h) => { const set = FIRST[h.party - 1] ?? FIRST[3]; h.v.push(0, set.reduce((a, i) => a | (1 << i), 0), 0, 0, 0, 0, 0, KNIT[h.party - 1] ?? 10); addPods(h, 2); h.tally(0, set.length); },
  tick: (h) => {
    const v = h.v, n = ROOTS.map((_, i) => i).filter((i) => up(h, i));
    if (v[0] % 1) { // Reeling. It is choosing where to put its feet down.
      v[2] -= h.dt; tickPods(h, R_PODS, 2); if (v[2] > 0) return;
      v[0] = Math.floor(v[0]) + 1; const set = (v[0] === 1 ? THEN : LAST)[h.party - 1] ?? LAST[3]; v[1] = set.reduce((a, i) => a | (1 << i), 0); for (let i = 2; i < 7; i++) v[i] = 0; h.sfx('vine-grow', 0.9); h.sfx('quake', 0.5); return;
    }
    for (const i of n) {
      const was = v[2 + i];
      if (was > 1) {
        v[2 + i] = was - h.dt;
        if (v[2 + i] <= 1) { // It knits, and it is cross about it.
          v[2 + i] = 0; h.fx('lash', ROOTS[i].x, ROOTS[i].y); h.sfx('whip', 0.8);
          for (const p of h.people) { const d = dist(p, ROOTS[i]); if (d < 82) { h.hurt(p.id, 12); h.shove(p.id, ((p.x - ROOTS[i].x) / (d || 1)) * 420, ((p.y - ROOTS[i].y) / (d || 1)) * 420); } }
        }
      } else v[2 + i] = Math.max(0, was - h.dt * 0.03);
    }
    const cut = n.filter((i) => v[2 + i] > 1).length;
    h.tally(cut, n.length);
    h.progress((v[0] + cut / n.length) / 3);
    tickPods(h, R_PODS, 2);
    if (v[0] >= 1 && h.rnd() < h.dt / (v[0] > 1 ? 3 : 5)) { const p = h.people[Math.floor(h.rnd() * h.people.length)]; if (p && throwPod(h, R_PODS, 2, p.x, p.y)) h.fx('spit', 0, 0); }
    if (cut < n.length) return;
    h.sfx('fear-scream', 0.7); h.fx('recoil', HEART.x, HEART.y); h.shards(2);
    if (v[0] < 2) {
      h.say(v[0] ? 'Look at it reel! It will put down everything it has now. Once more, dears!' : 'That hurt it. It is putting down more roots, further apart, and it has started throwing things.', 'Wendeline Burrows'); h.summon(v[0] ? null : GARDENER);
      v[0] += 0.5; v[1] = 0; v[2] = 2.6; h.tally(0, n.length);
    } else { v[0] = 3; h.sfx('vine-grow', 1); h.done(); }
  },
  focus: (v, _who, see) => ROOTS.forEach((r, i) => { if (up(v, i) && v.v[2 + i] <= 1) see(i, r.x, r.y, 'Saw through the root', v.v[2 + i], 74); }),
  use: (h, i, p) => {
    if (h.v[2 + i] > 1) return;
    h.v[2 + i] += (h.dt / SAW) * p.rate; if (h.rnd() < h.dt * 5) h.sfx('slash', 0.3);
    if (h.v[2 + i] >= 1) { h.v[2 + i] = 1 + h.v[7]; h.fx('snap', ROOTS[i].x, ROOTS[i].y); h.sfx('chain', 0.5); if (h.v[0] === 0 && h.st.n[0] === 0) h.say('That is one! It is growing back already. All of them, quick!'); }
  },
  jobs: (h, p) => {
    const left = ROOTS.flatMap((r, i): Job[] => (up(h, i) && h.v[2 + i] <= 1 ? [{ key: `root${i}`, x: r.x, y: r.y + 30, work: true }] : []));
    return left.length ? nearFirst(p, left) : [];
  },
  anchor: () => ({ x: 600, y: 420, r: 210 }),
  danger: (v, x, y) => podDanger(v, R_PODS, 2, x, y),
  goal: (v) => { if (v.v[0] % 1) return 'It is reeling. Get ready for the next lot!'; const n = ROOTS.filter((_, i) => up(v, i)).length, c = ROOTS.filter((_, i) => up(v, i) && v.v[2 + i] > 1).length; return c > 0 && c < n ? `${n - c} still holding. Before the first knits!` : null; },
  paint: (p) => {
    const { g, hi, v, t, ring, arrow, bar } = p, round = v.v[0], dead = round >= 3, beat = 1 + Math.sin(t * (round ? 5 : 3.2)) * 0.04;
    ROOTS.forEach((r, i) => {
      if (!up(v, i)) return;
      const s = v.v[2 + i], cut = s > 1 || dead, path = creep({ x: HEART.x + (r.x - 600) * 0.14, y: HEART.y - 24 }, { x: r.x, y: r.y + 12 }, cut ? 0 : t, i * 2.1, 40, 26);
      vine(g, path, cut ? 9 : 13, cut ? 0x6a5a44 : 0x4a6a2c, { leaves: cut ? 0 : 3, alpha: dead ? 0.6 : 1 });
      if (!cut) for (let q = 0; q < 3; q++) { const k = (t * 0.55 + q / 3) % 1, o = path[Math.floor((1 - k) * (path.length - 1))]; g.fillStyle(0xff7a9a, 0.75); g.fillCircle(o.x, o.y, 5.5); } // What it is drinking.
      g.fillStyle(0x000000, 0.35); g.fillEllipse(r.x, r.y + 14, 86, 30);
      for (let q = 0; q < 8; q++) { const a = q * 0.785 + i, l = 38 + (q % 3) * 9; vine(g, creep({ x: r.x, y: r.y + 6 }, { x: r.x + Math.cos(a) * l, y: r.y + 8 + Math.sin(a) * l * 0.55 }, 0, q, 6, 11), 6, cut ? 0x6a5a44 : 0x5a4a2a, { thorns: false }); }
      if (!cut) { // A bulb as big as a barrel, sawn as far as it has been sawn.
        const b = beat + s * 0.03 * Math.sin(t * 40);
        g.fillStyle(INK, 1); g.fillEllipse(r.x, r.y - 6, 50 * b, 46 * b); g.fillStyle(0x7a4a5a, 1); g.fillEllipse(r.x, r.y - 6, 44 * b, 40 * b); g.fillStyle(0xa86a7a, 1); g.fillEllipse(r.x - 6, r.y - 13, 26 * b, 19 * b); g.fillStyle(0xe0a8a8, 0.7); g.fillEllipse(r.x - 11, r.y - 17, 10, 6);
        for (const q of [-1, 0, 1]) { g.lineStyle(2.4, 0x4a2434, 0.8); g.beginPath(); g.arc(r.x + q * 26, r.y - 6, 26, q <= 0 ? -0.75 : Math.PI - 0.75, q <= 0 ? 0.75 : Math.PI + 0.75); if (q) g.strokePath(); }
        leaf(g, r.x - 4, r.y - 26, -2, 17); leaf(g, r.x + 4, r.y - 26, -1.1, 17, 0x7aca4a);
        if (s > 0.02) { g.lineStyle(8, INK, 1); g.lineBetween(r.x - 24, r.y + 1, r.x - 24 + 48 * s, r.y - 1); g.lineStyle(4, 0xff9ab0, 1); g.lineBetween(r.x - 24, r.y + 1, r.x - 24 + 48 * s, r.y - 1); bar(r.x, r.y - 52, 60, s, 0xffe08a); }
        ring(r.x, r.y + 12, 46, 0xffd070); arrow(r.x, r.y - 66 + Math.sin(t * 5 + i) * 5, Math.PI / 2, 0xffd070);
      } else { // A stump, and how long it will stay one.
        g.fillStyle(INK, 1); g.fillEllipse(r.x, r.y + 2, 46, 26); g.fillStyle(0xd89aa0, 1); g.fillEllipse(r.x, r.y, 40, 20); g.lineStyle(1.8, 0x8a4a5a, 1); g.strokeEllipse(r.x, r.y, 27, 13); g.strokeEllipse(r.x, r.y, 13, 6);
        if (dead) return;
        const k = clamp01((s - 1) / (v.v[7] || 10)), c = k < 0.3 ? 0xff5a4a : 0x8affb0;
        hi.lineStyle(9, INK, 0.8); hi.strokeCircle(r.x, r.y - 34, 17); hi.lineStyle(5.5, c, 1); hi.beginPath(); hi.arc(r.x, r.y - 34, 17, -Math.PI / 2, -Math.PI / 2 + 6.283 * k); hi.strokePath();
        for (let q = 0; q < 4; q++) vine(g, creep({ x: r.x - 18 + q * 12, y: r.y }, { x: r.x - 22 + q * 15, y: r.y - 26 * (1 - k) }, t * 3, q, 4, 7), 4, 0x7aca4a, { thorns: false });
      }
    });
    if (dead) { for (let i = 0; i < 14; i++) leaf(g, HEART.x - 120 + i * 18, HEART.y + 34 + ((i * 13) % 26), i * 1.9, 13, 0x7a6a44, 0.9); return; }
    // The heart of it, sat in the doorway like a cat.
    tangle(g, HEART.x, HEART.y + 6, 132 * beat, 58 * beat, t, 9, { roses: 7, loops: 11, c: round ? 0x5a4a2a : 0x3a6a2c });
    rose(g, HEART.x, HEART.y - 14, 37 * beat, round ? 0xd8304a : 0xe8507a, 1, Math.sin(t * 0.6) * 0.2);
    const mad = clamp01(ROOTS.filter((_, i) => up(v, i) && v.v[2 + i] > 1).length / 3); eyes(g, HEART.x, HEART.y - 17, 8 + mad * 2, Math.atan2(v.me.y - HEART.y, v.me.x - HEART.x), 0xfff0c8, 0x8a1030); g.fillStyle(INK, 1); g.fillEllipse(HEART.x, HEART.y + 2, 20, 6 + mad * 9);
    paintPods(p, R_PODS, 2, HEART);
  },
  onFx: (kind, n) => podFx(kind, n) ?? (kind === 'recoil' ? { ms: 1100, paint: ({ hi }, k) => { for (let i = 0; i < 26; i++) { const a = i * 0.242, d = 60 + 380 * k; leaf(hi, n[0] + Math.cos(a) * d, n[1] - Math.abs(Math.sin(a)) * d * 0.9, a + k * 9, 14, i % 3 ? LEAF : 0xff7a9a, 1 - k); } } }
    : kind === 'lash' ? { ms: 420, paint: ({ hi }, k) => { const a = k * 6.5; for (let i = 0; i < 3; i++) vine(hi, creep({ x: n[0], y: n[1] }, { x: n[0] + Math.cos(a - i * 0.35) * 84, y: n[1] + Math.sin(a - i * 0.35) * 66 }, 0, i, 10, 12), 7, 0x6aa83a, { alpha: 1 - k }); } }
      : kind === 'snap' ? { ms: 480, paint: ({ hi }, k) => spray(hi, n[0], n[1] - 6, k, 66, 12, 0xffa0b4) } : null),
});

// ── 2. The hedges that shut ──────────────────────────────────────────

interface Rope { x: number; y: number }
interface Gate { rect: { x: number; y: number; w: number; h: number }; near: Rope; far: Rope }
/** Three doors in the maze, and the bell-rope either side of each. */
const GATES: Gate[] = [
  { rect: { x: 1000, y: 260, w: 120, h: 40 }, near: { x: 760, y: 170 }, far: { x: 1090, y: 400 } },
  { rect: { x: 380, y: 300, w: 40, h: 160 }, near: { x: 640, y: 400 }, far: { x: 250, y: 370 } },
  { rect: { x: 20, y: 460, w: 100, h: 40 }, near: { x: 330, y: 400 }, far: { x: 330, y: 590 } },
];
/** Which part of the maze somebody is in: 0 the top walk … 3 the bottom one. */
const part = (p: Pt): number => (p.y < 280 ? 0 : p.y > 480 ? 3 : p.x > 400 ? 1 : 2);
const FACES = [{ x: 180, y: 262 }, { x: 430, y: 262 }, { x: 860, y: 262 }, { x: 760, y: 462 }, { x: 960, y: 462 }, { x: 260, y: 462 }];
const GRACE = 8;
const WAKE = [2.5, 3, 4.5]; // Seconds of ringing before each of them can be bothered.
/** v: [seconds each gate stays open ×3, how many are through, how awake each is ×3 (0–1)]. */
export const maze: Script = wild({
  name: 'hold the hedge open for each other',
  crew: 3,
  begin: (h) => { h.v.push(0, 0, 0, 0, 0, 0, 0); h.tally(0, 3); },
  tick: (h) => {
    const v = h.v, short = h.people.length < h.party;
    GATES.forEach((q, i) => {
      const was = v[i];
      v[i] = Math.max(0, was - h.dt); if (v[i] <= 0) v[4 + i] = Math.max(0, v[4 + i] - h.dt * 0.12);
      // It will not shut on anybody. It smells somebody down, and gapes.
      if (short || (v[i] > 0 && h.people.some((p) => p.x > q.rect.x - 20 && p.x < q.rect.x + q.rect.w + 20 && p.y > q.rect.y - 20 && p.y < q.rect.y + q.rect.h + 20))) v[i] = Math.max(v[i], 0.4);
      if (was > 0 && v[i] <= 0) { h.sfx('thorn', 0.6); h.fx('shut', q.rect.x + q.rect.w / 2, q.rect.y + q.rect.h / 2); }
    });
    // You can shove through a shut one. You will not like what it leaves in you.
    for (const p of h.people) { const i = GATES.findIndex((q, n) => v[n] <= 0 && within(q.rect, p, 0)); if (i >= 0) { plant(h, p.id, h.dt * 1.5); if (h.rnd() < h.dt * 3) { h.hurt(p.id, 6); h.sfx('thorn', 0.4); } } }
    const back = Math.min(...h.people.map(part), 3);
    if (back > v[3]) { v[3] = back; h.tally(back, 3); h.shards(1); if (back < 3) h.say(back === 1 ? 'That is everybody through one. It shut behind us. Good.' : 'Two. The next door is a long way from its rope. Mind whoever is last.'); if (back === 2) h.summon(GARDENER); }
    h.progress(h.people.reduce((a, p) => a + part(p), 0) / Math.max(1, h.people.length * 3));
    if (back >= 3) h.done();
  },
  focus: (v, _who, see) => GATES.forEach((q, i) => { see(i, q.near.x, q.near.y, v.v[i] > 0 ? 'Hold the hedge open' : 'Ring the bell', v.v[4 + i], 70); see(i, q.far.x, q.far.y, v.v[i] > 0 ? 'Hold it for the last one' : 'Ring the bell', v.v[4 + i], 70); }),
  use: (h, i, p) => { if (h.v[i] <= 0 && h.v[4 + i] < 1) { h.v[4 + i] = Math.min(1, h.v[4 + i] + (h.dt / WAKE[i]) * (p.bot ? 0.8 : 1)); if (h.rnd() < h.dt * 1.6) { h.sfx('crystal-chime', 0.4); h.fx('ring', p.x, p.y); } if (h.v[4 + i] < 1) return; } if (h.v[i] <= 0) { h.sfx('crystal-chime', 0.8); h.sfx('thorn', 0.4); } h.v[i] = Math.max(h.v[i], h.party === 1 ? GRACE : 0.7); },
  jobs: (h, p) => {
    const z = part(p);
    // Somebody still behind you: hold it for them.
    const behind = h.people.filter((q) => part(q) < z).map(part), late = behind.length ? Math.min(...behind) : 9;
    if (late < z) { const i = z - 1, o = holding(h, GATES[i].far, p); return o ? [{ key: `wait${i}`, x: GATES[i].far.x + 40, y: GATES[i].far.y + (i === 1 ? -30 : 34), near: 50, all: true }] : [{ key: `far${i}`, ...GATES[i].far, work: true, all: true }]; }
    if (z >= 3) return [];
    const q = GATES[z], far = h.people.some((o) => o.id !== p.id && part(o) > z && o.hold && dist(o, q.far) < 64), near = holding(h, q.near, p);
    if (far || near || (h.party === 1 && h.v[z] > (dist(p, q.near) < 40 ? GRACE - 0.4 : 0))) { const to = h.v[z] > 0 ? beyond(z) : [{ x: 1060, y: 200 }, { x: 480, y: 340 }, { x: 80, y: 405 }][z]; return [{ key: `go${z}`, x: to.x, y: to.y, near: 12, all: true }]; }
    return [{ key: `near${z}`, ...q.near, work: true, all: true }];
  },
  anchor: (h) => { const z = Math.min(...h.people.map(part), 2); return { ...GATES[z].near, r: 110 }; },
  // Not a wall: walls have to be the same for everybody, and these are not the same for the dead.
  drift: (v, x, y, who) => { if (who < 0) return null; const i = GATES.findIndex((q, n) => (v.v[n] ?? 0) <= 0 && within(q.rect, { x, y }, 20)); if (i < 0) return null; const r = GATES[i].rect; return i === 1 ? { x: x > r.x + r.w / 2 ? 620 : -620, y: 0 } : { x: 0, y: y < r.y + r.h / 2 ? -620 : 620 }; },
  pace: (h, k: Husk) => (GATES.some((q, n) => h.v[n] <= 0 && within(q.rect, k, 16)) ? 0.22 : 1),
  goal: (v) => { const z = part(v.me), i = v.everyone().filter((p) => part(p) < z).length; return z > 0 && i ? 'Hold the rope this side. They are still coming' : z < 3 ? (v.v[z] > 0 ? 'It is open. Go!' : v.v[4 + z] > 0 ? 'It is waking up. Keep ringing!' : 'Somebody ring the bell, and keep ringing') : null; },
  paint: ({ g, hi, v, t, ring, arrow, bar }) => {
    const z = part(v.me);
    // The gaps that have grown over since the plans were drawn.
    hedge(g, 540, 258, 120, 40, 3, t); hedge(g, 540, 458, 120, 40, 4, t);
    GATES.forEach((q, i) => {
      const open = v.v[i] > 0, r = q.rect, x = Math.max(28, r.x), w = r.x + r.w - x;
      const wake = v.v[4 + i] ?? 0; if (!open && wake > 0.02) bar(x + w / 2, r.y - 14, 70, wake, 0xffd070);
      if (!open) { hedge(g, x + Math.sin(t * 30) * wake * 2.5, r.y, w, r.h, 20 + i, t * (1 + wake * 3), 0x3a7a34); for (let n = 0; n < 3; n++) rose(g, x + w * (0.2 + n * 0.3), r.y + r.h * (0.35 + (n % 2) * 0.3), 7, 0xf07a9a); } else {
        if (i === 1) { hedge(g, x, r.y, w, 22, 20, t, 0x3a7a34); hedge(g, x, r.y + r.h - 20, w, 20, 21, t, 0x3a7a34); } else { hedge(g, x - 8, r.y, 16, r.h, 20, t, 0x3a7a34); hedge(g, x + w - 8, r.y, 16, r.h, 21, t, 0x3a7a34); }
        for (let n = 0; n < 5; n++) { const u = (t * 0.7 + n / 5) % 1; leaf(hi, x + w * ((n * 0.37) % 1), r.y + r.h * u, u * 6 + n, 9, LEAF, 1 - u); }
      }
      const cx = x + w / 2, cy = r.y + r.h / 2;
      if (z === i) { if (open) { ring(cx, cy, 44, 0x8affb0); arrow(cx + (i === 1 ? 40 - Math.sin(t * 5) * 6 : 0), cy + (i === 1 ? 0 : -44 + Math.sin(t * 5) * 6), i === 1 ? Math.PI : Math.PI / 2, 0x8affb0); } }
      for (const [k, b] of [q.near, q.far].entries()) {
        const held = v.everyone().some((p) => dist(p, b) < 64) && open, want = (k === 0 && z === i && !open) || (k === 1 && z === i + 1 && v.everyone().some((p) => part(p) <= i)), sw = held ? Math.sin(t * 9) * 5 : Math.sin(t * 1.3 + i) * 1.5;
        post(g, b.x + 24, b.y - 4, 74, 0x6a4a30); g.fillStyle(INK, 1); g.fillRect(b.x - 8, b.y - 82, 40, 9); g.fillStyle(0x8a6440, 1); g.fillRect(b.x - 6, b.y - 80, 36, 5);
        rope(hi, { x: b.x + sw * 0.4, y: b.y - 60 }, { x: b.x + sw, y: b.y - 14 }, 0xd84a5a, 4, 0.98); hi.fillStyle(INK, 1); hi.fillEllipse(b.x + sw, b.y - 10, 13, 16); hi.fillStyle(0xf0b84a, 1); hi.fillEllipse(b.x + sw, b.y - 10, 9, 12);
        hi.fillStyle(INK, 1); hi.fillTriangle(b.x + sw * 0.6, b.y - 86, b.x - 14 + sw * 0.6, b.y - 60, b.x + 14 + sw * 0.6, b.y - 60); hi.fillStyle(0xe8b84a, 1); hi.fillTriangle(b.x + sw * 0.6, b.y - 80, b.x - 10 + sw * 0.6, b.y - 62, b.x + 10 + sw * 0.6, b.y - 62); hi.fillStyle(0xfff0b0, 0.8); hi.fillTriangle(b.x - 2 + sw * 0.6, b.y - 76, b.x - 7 + sw * 0.6, b.y - 64, b.x - 2 + sw * 0.6, b.y - 64);
        if (want) { ring(b.x, b.y + 8, 36, 0xffd070); arrow(b.x, b.y - 104 + Math.sin(t * 5) * 6, Math.PI / 2, 0xffd070); }
      }
    });
    // The topiary. Some of it used to have a table by the window at the Crumb & Thistle.
    FACES.forEach((q, i) => { const near = Math.hypot(v.me.x - q.x, v.me.y - q.y) < 200, b = Math.sin(t * 0.7 + i * 2) > 0.96; g.fillStyle(INK, 1); g.fillCircle(q.x, q.y, 17); g.fillStyle(0x8aa06a, 1); g.fillCircle(q.x, q.y, 14.5); g.fillStyle(0xb0c48a, 1); g.fillEllipse(q.x - 4, q.y - 5, 14, 9); if (b) { g.lineStyle(2, INK, 1); g.lineBetween(q.x - 9, q.y - 1, q.x - 3, q.y - 1); g.lineBetween(q.x + 3, q.y - 1, q.x + 9, q.y - 1); } else eyes(g, q.x, q.y - 1, 4, Math.atan2(v.me.y - q.y, v.me.x - q.x)); g.fillStyle(INK, 1); g.fillEllipse(q.x, q.y + 8, near ? 7 : 5, near ? 6 : 2); for (let n = 0; n < 5; n++) leaf(g, q.x - 14 + n * 7, q.y - 12, -2.2 + n * 0.32, 11, n % 2 ? 0x4a8a3a : 0x3a7a34); });
  },
  onFx: (kind, [x, y]) => kind === 'ring' ? { ms: 700, paint: ({ hi }, k) => { for (let i = 0; i < 2; i++) { const q = clamp01(k * 1.3 - i * 0.2); hi.lineStyle(4 * (1 - q), 0xffe08a, 1 - q); hi.strokeCircle(x, y - 60, q * 130); } } } : { ms: 500, paint: ({ hi }, k) => { for (let i = 0; i < 12; i++) { const a = i * 0.524; leaf(hi, x + Math.cos(a) * 64 * k, y + Math.sin(a) * 44 * k, a + k * 5, 11, i % 2 ? LEAF : 0x3a7a34, 1 - k); } } },
});
const within = (r: { x: number; y: number; w: number; h: number }, p: Pt, pad: number): boolean => p.x > r.x - pad && p.x < r.x + r.w + pad && p.y > r.y - pad && p.y < r.y + r.h + pad;
/** Just the other side of gate `z`. */
function beyond(z: number): Pt { return [{ x: 1060, y: 350 }, { x: 330, y: 370 }, { x: 80, y: 560 }][z]; }
/** Somebody else is seeing to this rope, and has the better claim to it. */
function holding(h: Host, r: Rope, p: Person): boolean { return h.people.some((q) => q.id !== p.id && part(q) === part(r) && dist(q, r) < 58 && (q.hold ? !p.hold || q.id < p.id || dist(p, r) > 58 : false)); }
