import { mulberry, type G } from '../../../../isles/art/IsleArt';
import type { Solid } from '../../../../isles/IslesTypes';
import { clamp01, dist, isleHusk, toSegment, type Host, type Job, type Person, type Script, type View } from '../../JourneyScript';
import { T_CARRIED, T_DELIVERED, T_GROUND, type Pt } from '../../JourneyTypes';
import { fillPts, spray, wobble } from '../kit';
import { GOLD, VENOM, fang } from './art';
import { TANSY, nearFirst } from './slough';
import { dose, seat } from './venom';

const HOLLOW = isleHusk('slime', 'hollow'), GREY = isleHusk('slime', 'greyling');

// ── 8. The antidote ──────────────────────────────────────────────────

const POT: Pt = { x: 640, y: 390 }, THROW: Pt = { x: 640, y: 446 }, STIR: Pt = { x: 556, y: 396 };
/** 0 marshlight flower, 1 toad, 2 bitter blood, 3 old fang. */
const FLOWERS: Pt[] = [{ x: 330, y: 250 }, { x: 830, y: 260 }, { x: 570, y: 645 }], ROCK: Pt = { x: 490, y: 524 };
const YARD = { x: 700, y: 480, w: 230, h: 170 };
const NAMES = ['a marshlight', 'the TOAD', 'blood with venom in it', 'a bit of old fang'];
const wants = (v: number[]): number => (v[0] < v[1] ? v[9 + v[0]] : -1);
/** v: [thrown in, how many in all, stir 0–1, chipping 0–1, tasted 0–1 (2: done), which flower, toad's next hop (s), who tasted (−1), belch (s), then the page]. th: the flower, the toad, the chip. */
export const antidote: Script = {
  name: 'brew the antidote in order',
  crew: 2,
  begin: (h) => {
    const n = [6, 8, 10, 10][h.party - 1], first = [0, 2, 1, 0, 1], last = [3, 1, 0, 2, 3]; if (h.rnd() < 0.5) first.reverse(); if (h.rnd() < 0.5) last.reverse();
    h.v.push(0, n, 0.8, 0, 0, 0, 1.5, -1, 0, ...first.slice(0, n / 2), ...last.slice(0, n / 2)); h.tally(0, n);
    h.th.push([FLOWERS[0].x, FLOWERS[0].y, T_GROUND, 0], [800, 560, T_GROUND, 0], [ROCK.x, ROCK.y, T_DELIVERED, 0]);
  },
  tick: (h) => {
    const v = h.v, n = v[1]; if (v[0] >= n) return;
    v[2] = Math.max(0, v[2] - h.dt / (h.party === 1 ? 40 : 19)); v[8] = Math.max(0, v[8] - h.dt);
    if (v[2] <= 0) { // Left alone, it sulks.
      v[2] = 0.55; v[8] = 1.2; h.fx('belch', POT.x, POT.y - 40); h.sfx('slime-splat', 0.8); const floor = v[4] >= 2 ? n / 2 : 0; if (v[0] > floor) { v[0]--; h.tally(v[0], n); h.say('It has spat one out! STIR it, somebody, it gets lonely!', 'Tansy Rue'); } else h.say('It is catching. Stir!', 'Tansy Rue');
      for (const p of h.people) if (dist(p, POT) < 120) dose(h, p.id, 0.1);
    }
    // The toad has opinions.
    const q = h.th[1]; v[6] -= h.dt;
    if (q[2] === T_GROUND && v[6] <= 0) {
      const p = h.nearest(q[0], q[1], 135); v[6] = p ? 1.25 : 2.4; const a = p ? Math.atan2(q[1] - p.y, q[0] - p.x) + (h.rnd() - 0.5) * 1.4 : h.rnd() * 6.28, d = p ? 92 : 36;
      q[0] = Math.max(YARD.x, Math.min(YARD.x + YARD.w, q[0] + Math.cos(a) * d)); q[1] = Math.max(YARD.y, Math.min(YARD.y + YARD.h, q[1] + Math.sin(a) * d)); h.sfx('boing', 0.35);
    }
    h.progress(v[0] / n);
  },
  focus: (v, who, see) => {
    const s = v.v, want = wants(s), c = v.carrying(who); if (want < 0) return;
    const half = s[0] === s[1] / 2 && s[4] < 2;
    if (c >= 0 && !half && want !== 2) { see(0, THROW.x, THROW.y, c === [0, 1, -1, 2][want] ? 'Throw it in' : 'Throw it in (is that right?)', 0, 66); return; }
    if (c < 0) see(1, STIR.x, STIR.y, 'Stir', s[2], 56);
    if (half) see(2, THROW.x, THROW.y, 'Somebody has to taste it', s[4], 58); else if (want === 2) see(3, THROW.x, THROW.y, 'Bleed a little venom into it', s[3], 58);
    if (c >= 0) return;
    if (v.th[0]?.[2] === T_GROUND) see(4, v.th[0][0], v.th[0][1], 'Pick the marshlight'); if (v.th[1]?.[2] === T_GROUND) see(5, v.th[1][0], v.th[1][1], 'Grab the toad', 0, 46);
    if (v.th[2]?.[2] === T_GROUND) see(7, v.th[2][0], v.th[2][1], 'Take the chip of fang'); else if (v.th[2]?.[2] === T_DELIVERED) see(6, ROCK.x, ROCK.y, 'Break a bit off the old fang', want === 3 ? s[3] : 0, 62);
  },
  use: (h, k, p) => {
    const v = h.v, want = wants(v), c = h.carrying(p.id);
    if (k === 1) { v[2] = Math.min(1, v[2] + (h.dt / 2.6) * p.rate); if (h.rnd() < h.dt * 1.3) h.sfx('bubble', 0.35); return; }
    if (k === 2) { v[4] = Math.min(1, v[4] + (h.dt / 1.5) * p.rate); if (v[4] >= 1) { v[4] = 2; v[7] = p.id; dose(h, p.id, 0.45); h.sfx('potion-drink', 0.9); h.fx('taste', p.x, p.y); h.say('Well? What does it WANT?', 'Tansy Rue'); h.say('It wants the ones on the back of the page. It said so. It has got a little voice.'); h.summon(null); h.summon(GREY); h.shards(1); } return; }
    if (k === 3) { v[3] = Math.min(1, v[3] + (h.dt / 1.4) * p.rate); if (v[3] >= 1) { v[3] = 0; dose(h, p.id, -0.3); into(h); } return; }
    if (k === 6) { v[3] = Math.min(1, v[3] + (h.dt / 2.1) * p.rate); if (h.rnd() < h.dt * 3) h.sfx('clang', 0.35); if (v[3] >= 1) { v[3] = 0; h.th[2] = [p.x, p.y, T_GROUND, 0]; h.take(2, p.id); h.sfx('crystal-shatter', 0.5); } return; }
    if (k >= 4) { if (k !== 5 || p.tap || p.bot) h.take(k === 7 ? 2 : k - 4, p.id); return; }
    if (k !== 0 || c < 0) return;
    const kind = [0, 1, 3][c]; if (!(p.tap || p.bot || kind === want)) { v[3] += h.dt / 0.8; if (v[3] < 1) return; v[3] = 0; }
    if (c === 0) { v[5] = (v[5] + 1) % 3; h.th[0] = [FLOWERS[v[5]].x, FLOWERS[v[5]].y, T_GROUND, 0]; } else h.th[c] = c === 1 ? [830, 600, T_GROUND, 0] : [ROCK.x, ROCK.y, T_DELIVERED, 0];
    if (kind === want && !(v[0] === v[1] / 2 && v[4] < 2)) { into(h); return; }
    v[8] = 1.2; v[2] = Math.max(0.2, v[2] - 0.3); h.sfx('error-popup', 0.6); h.fx('belch', POT.x, POT.y - 40); h.say('Not THAT. Not YET. Read the page!', 'Tansy Rue'); for (const q of h.people) if (dist(q, POT) < 120) dose(h, q.id, 0.1);
  },
  jobs: (h, p) => {
    const v = h.v, want = wants(v), c = h.carrying(p.id), out: Job[] = []; if (want < 0) return [];
    const half = v[0] === v[1] / 2 && v[4] < 2, need = [0, 1, -1, 2][want];
    if (c >= 0) return [{ key: `in${c}`, x: THROW.x, y: THROW.y + 14, work: true, near: 18 }];
    const stir: Job = { key: 'stir', ...STIR, work: true, near: 18 }, busy = p.hold && dist(p, STIR) < 34 && v[2] < 0.97;
    if (v[2] < 0.4 || busy) out.push(stir);
    if (half) out.push({ key: 'taste', x: THROW.x, y: THROW.y + 8, work: true, near: 18 });
    else if (want === 2) out.push({ key: 'bleed', x: THROW.x, y: THROW.y + 8, work: true, near: 18 });
    else { const q = h.th[need]; if (q[2] === T_GROUND) out.push({ key: `get${need}`, x: q[0], y: q[1], work: true, near: need === 1 ? 12 : 24 }); else if (q[2] === T_DELIVERED) out.push({ key: 'chip', x: ROCK.x, y: ROCK.y + 34, work: true, near: 18 }); }
    if (v[2] < 0.7) out.push(stir);
    return out;
  },
  anchor: () => ({ x: 640, y: 450, r: 170 }),
  goal: (v) => { const w = wants(v.v); if (w < 0) return null; if (v.v[2] < 0.25) return 'It is going to spit. STIR it!'; return v.v[0] === v.v[1] / 2 && v.v[4] < 2 ? 'Half done. Somebody has to TASTE it' : `Next in the pot: ${NAMES[w]}`; },
  paint: ({ g, hi, air, v, t, ring, arrow, bar, npc }) => {
    const s = v.v, n = s[1], want = wants(s), half = s[0] === n / 2 && s[4] < 2, k = s[0] / n;
    // The page, propped up where everyone can see it. The back of it is another matter.
    const bx = 640, by = 196, sp = n > 8 ? 37 : 46, w = n * sp + 34; g.fillStyle(0x05060a, 0.4); g.fillEllipse(bx, by + 40, w, 22); for (const q of [-1, 1]) { g.fillStyle(0x140e08, 1); g.fillRect(bx + q * (w / 2 - 22) - 4, by, 8, 44); }
    hi.fillStyle(0x140e08, 1); hi.fillRoundedRect(bx - w / 2 - 4, by - 38, w + 8, 66, 6); hi.fillStyle(0xf2e6c4, 1); hi.fillRoundedRect(bx - w / 2, by - 34, w, 58, 4); hi.fillStyle(0xd8c89a, 1); hi.fillTriangle(bx + w / 2 - 16, by - 34, bx + w / 2, by - 34, bx + w / 2, by - 18); hi.fillStyle(0x9a6a3a, 0.25); hi.fillCircle(bx - w / 2 + 26, by + 8, 14);
    for (let i = 0; i < n; i++) { const x = bx - ((n - 1) / 2) * sp + i * sp, known = i < n / 2 || s[4] >= 2; if (i === s[0]) { hi.fillStyle(0xffd060, 0.75); hi.fillCircle(x, by - 5, sp * 0.46); } if (known) thing(hi, s[9 + i], x, by - 5, sp * 0.0178, t); else { hi.lineStyle(4, 0x8a7a5a, 1); hi.beginPath(); hi.arc(x, by - 12, 8, Math.PI, Math.PI * 2.4); hi.strokePath(); hi.lineBetween(x + 2, by - 3, x + 2, by + 3); hi.fillStyle(0x8a7a5a, 1); hi.fillCircle(x + 2, by + 10, 2.8); } if (i < s[0]) { hi.lineStyle(5, 0x4a9a3a, 1); hi.lineBetween(x - 10, by + 4, x - 3, by + 12); hi.lineBetween(x - 3, by + 12, x + 14, by - 12); } }
    // The pot. It is a big pot.
    const c = [0x5a8a3a, 0x8a9a3a, 0xb8a03a, 0xe0b04a, 0xffc46a][Math.min(4, Math.floor(k * 4.99))], sh = s[8] > 0 ? Math.sin(t * 50) * 3 : 0, x = POT.x + sh, y = POT.y;
    g.fillStyle(0x05060a, 0.5); g.fillEllipse(x, y + 24, 156, 42); for (let i = 0; i < 10; i++) { const f = 20 + Math.sin(t * 9 + i * 2.2) * 8; g.fillStyle(i % 2 ? 0xffc83a : 0xe8580c, 0.95); g.fillTriangle(x - 54 + i * 12 - 8, y + 28, x - 54 + i * 12 + 8, y + 28, x - 54 + i * 12, y + 28 - f); }
    g.fillStyle(0x100c0c, 1); g.fillEllipse(x, y - 10, 122, 84); g.fillStyle(0x4a3c3c, 1); g.fillEllipse(x, y - 11, 112, 75); g.fillStyle(0x7a6660, 1); g.fillEllipse(x - 24, y - 12, 34, 42); for (const q of [-1, 1]) { g.lineStyle(7, 0x100c0c, 1); g.strokeCircle(x + q * 62, y - 20, 10); g.lineStyle(3.5, 0x8a7a70, 1); g.strokeCircle(x + q * 62, y - 20, 10); }
    g.fillStyle(0x100c0c, 1); g.fillEllipse(x, y - 38, 116, 38); g.fillStyle(0x6a5a54, 1); g.fillEllipse(x, y - 39, 108, 32); fillPts(g, wobble(x, y - 38, 47, 12.5, t * 3, 2, 0.05), c, 1); fillPts(g, wobble(x - 6, y - 40, 28, 6, t * 3, 5, 0.08), 0xffffff, 0.25);
    for (let i = 0; i < 6; i++) { const u = (t * 0.9 + i / 6) % 1; hi.fillStyle(c, 1 - u); hi.fillCircle(x + Math.sin(i * 4.1) * 34, y - 40 - u * 16, 6 * Math.sin(u * 3.1)); air.fillStyle(c, 0.16 * (1 - u)); air.fillCircle(x + Math.sin(i * 3 + t) * 22, y - 54 - u * 78, 9 + u * 16); }
    const a = t * (s[2] > 0.3 ? 2.6 : 0.4); hi.lineStyle(9, 0x140e08, 1); hi.lineBetween(x + Math.cos(a) * 26, y - 38 + Math.sin(a) * 7, x - 46 + Math.cos(a) * 14, y - 98); hi.lineStyle(5, 0xb8905a, 1); hi.lineBetween(x + Math.cos(a) * 26, y - 38 + Math.sin(a) * 7, x - 46 + Math.cos(a) * 14, y - 98);
    ring(STIR.x, STIR.y + 8, 28, s[2] < 0.35 ? 0xff7a4a : 0xb8a88a); if (s[2] < 0.35) arrow(STIR.x, STIR.y - 48 + Math.sin(t * 8) * 5, Math.PI / 2, 0xff7a4a); bar(STIR.x, STIR.y + 44, 60, s[2], s[2] < 0.35 ? 0xff7a4a : c);
    npc(TANSY, 752, 392, { look: Math.PI, talking: half });
    // Where it all grows, hops and sticks out of the ground.
    fang(hi, ROCK.x, ROCK.y - 8, 112, 8); const ch = v.th[2]?.[2] === T_DELIVERED && want === 3 && s[3] > 0; if (ch) bar(ROCK.x, ROCK.y - 130, 54, s[3], 0xfff4d0);
    if (want === 2 && s[3] > 0 && !half) bar(THROW.x, THROW.y - 6, 54, s[3], 0xff6a9a); if (half) { bar(THROW.x, THROW.y - 6, 54, s[4], GOLD); }
    const held = v.carrying(v.mySlot);
    v.th.forEach((q, i) => {
      if (q[2] === T_DELIVERED) return; const kind = [0, 1, 3][i], up = q[2] === T_CARRIED, l = up ? hi : g; if (i === 0 && !up) for (let m = 0; m < 5; m++) { g.lineStyle(3.5, 0x3a6a2a, 1); g.lineBetween(q[0], q[1] + 10, q[0] - 20 + m * 10, q[1] - 2 - (m % 2) * 8); }
      thing(l, kind, q[0], q[1] - (up ? 46 : 6), up ? 0.9 : 1.15, t); if (!up && kind === want && !half && held < 0) { ring(q[0], q[1] + 6, 30, 0x8affb0); arrow(q[0], q[1] - 42 + Math.sin(t * 6) * 5, Math.PI / 2, 0x8affb0); }
    });
    if (want === 3 && v.th[2]?.[2] === T_DELIVERED && !half && held < 0) { ring(ROCK.x, ROCK.y + 6, 36, 0x8affb0); arrow(ROCK.x + 46, ROCK.y - 40 + Math.sin(t * 6) * 5, Math.PI / 2, 0x8affb0); }
    if (held >= 0 || half || want === 2) { ring(THROW.x, THROW.y + 8, 34, half ? GOLD : 0x8affb0); arrow(THROW.x + 50, THROW.y + 6, Math.PI, half ? GOLD : 0x8affb0); }
    if (s[7] >= 0) { const p = v.whereIs(s[7]); if (p && v.everyone().some((q) => q.id === s[7])) for (let i = 0; i < 4; i++) { const q = t * 3 + i * 1.57; hi.fillStyle(GOLD, 0.9); hi.fillCircle(p.x + Math.cos(q) * 21, p.y - 30 + Math.sin(q) * 6, 3.2); } }
  },
  onFx: (kind, [x, y]) => kind === 'belch' ? { ms: 1100, paint: ({ hi, air }, k) => { spray(hi, x, y, k, 120, 16, VENOM); for (let i = 0; i < 7; i++) { air.fillStyle(VENOM, 0.2 * (1 - k)); air.fillCircle(x + Math.cos(i * 0.9) * 130 * k, y + 40 + Math.sin(i * 0.9) * 90 * k, 40); } } }
    : { ms: 800, paint: ({ hi }, k) => spray(hi, x, y - 20, k, 80, 14, kind === 'taste' ? GOLD : 0xf4ffd8) },
};
function into(h: Host): void {
  const v = h.v; v[0]++; v[2] = Math.max(0.16, v[2] - 0.34); h.tally(v[0], v[1]); h.sfx('splash', 0.7); h.fx('in', POT.x, POT.y - 40);
  if (v[0] >= v[1]) { // One sip each. The rest is for two hundred people on the quay.
    for (const p of h.people) dose(h, p.id, -1); h.sfx('holy-chord', 0.8); h.shards(3); h.done(); return;
  }
  if (v[0] === v[1] / 2) h.say('Now it wants tasting. I would, but I am mostly venom myself. I would not notice.', 'Tansy Rue'); else if (v[0] === v[1] - 1) { h.say('One more! One more and nobody on this isle ever queues again!', 'Tansy Rue'); h.summon(null); h.summon(HOLLOW); }
}
/** The four things in the recipe, on the page or in the hand. */
function thing(g: G, k: number, x: number, y: number, s: number, t: number): void {
  if (k === 0) { g.lineStyle(4 * s, 0x2a5a1a, 1); g.lineBetween(x, y + 16 * s, x, y); for (let i = 0; i < 6; i++) { const a = i * 1.047 + 0.3; g.fillStyle(0x2a1a3a, 1); g.fillCircle(x + Math.cos(a) * 9 * s, y - 3 * s + Math.sin(a) * 8 * s, 7 * s); } for (let i = 0; i < 6; i++) { const a = i * 1.047 + 0.3; g.fillStyle(0xb8a0ff, 1); g.fillCircle(x + Math.cos(a) * 9 * s, y - 3 * s + Math.sin(a) * 8 * s, 5.4 * s); } g.fillStyle(0xfff0a0, 1); g.fillCircle(x, y - 3 * s, 5.4 * s); }
  else if (k === 1) { const b = Math.abs(Math.sin(t * 2 + x)) * 1.6 * s; for (const q of [-1, 1]) { g.fillStyle(0x14220c, 1); g.fillCircle(x + q * 14 * s, y + 10 * s, 6.4 * s); g.fillStyle(0x7aa83a, 1); g.fillCircle(x + q * 14 * s, y + 10 * s, 4.8 * s); } g.fillStyle(0x14220c, 1); g.fillEllipse(x, y + 2 * s, 36 * s, 28 * s + b); g.fillStyle(0x8aba44, 1); g.fillEllipse(x, y + 2 * s, 32 * s, 24 * s + b); g.fillStyle(0xe0e8a8, 1); g.fillEllipse(x, y + 8 * s, 21 * s, 11 * s); for (const q of [-1, 1]) { g.fillStyle(0x14220c, 1); g.fillCircle(x + q * 9 * s, y - 10 * s, 7.4 * s); g.fillStyle(0xffd86a, 1); g.fillCircle(x + q * 9 * s, y - 10 * s, 5.8 * s); g.fillStyle(0x14220c, 1); g.fillEllipse(x + q * 9 * s, y - 10 * s, 7 * s, 3 * s); } for (let i = 0; i < 4; i++) { g.fillStyle(0x5a8a2a, 1); g.fillCircle(x - 9 * s + i * 6 * s, y - 2 * s + (i % 2) * 4 * s, 2 * s); } }
  else if (k === 2) { g.fillStyle(0x2a0a1a, 1); g.fillCircle(x, y + 5 * s, 12.5 * s); g.fillTriangle(x - 11 * s, y + s, x + 11 * s, y + s, x, y - 19 * s); g.fillStyle(0xd83a6a, 1); g.fillCircle(x, y + 5 * s, 10 * s); g.fillTriangle(x - 8.4 * s, y + 1 * s, x + 8.4 * s, y + 1 * s, x, y - 14 * s); g.fillStyle(VENOM, 1); g.fillCircle(x + 3 * s, y + 7 * s, 4 * s); g.fillStyle(0xffffff, 0.8); g.fillEllipse(x - 4 * s, y + 2 * s, 3.4 * s, 6 * s); }
  else { g.fillStyle(0x2a2618, 1); g.fillTriangle(x - 13 * s, y + 14 * s, x + 12 * s, y + 9 * s, x + 6 * s, y - 20 * s); g.fillStyle(0xeae4cc, 1); g.fillTriangle(x - 9 * s, y + 11 * s, x + 9 * s, y + 7 * s, x + 5 * s, y - 15 * s); g.fillStyle(0xffffff, 1); g.fillTriangle(x - 9 * s, y + 11 * s, x, y + 9 * s, x + 5 * s, y - 15 * s); }
}

// ── 9. The Moult-Mother ──────────────────────────────────────────────

const MOTHER = isleHusk('slime', 'mother');
/** The old teeth, standing in a ring. They are what a snake rubs up against. */
export const TEETH: Pt[] = [{ x: 330, y: 260 }, { x: 870, y: 260 }, { x: 600, y: 390 }, { x: 330, y: 540 }, { x: 870, y: 540 }];
export const teethWalls: Solid[] = TEETH.map((q) => ({ kind: 'circle' as const, x: q.x, y: q.y, r: 24 }));
/** The two loose folds behind her when she is hooked. */
const fold = (v: number[], boss: Pt, s: number): Pt => ({ x: boss.x - Math.cos(v[11]) * 74 - Math.sin(v[11]) * s * 44, y: boss.y - Math.sin(v[11]) * 74 + Math.cos(v[11]) * s * 44 });
const her = (v: View): Pt | null => v.husks.find((k) => k.variant.id === MOTHER) ?? null;
/** v: [health 0–1, mode (0 about, 1 coiling, 2 charging, 3 hooked on a tooth, 4 raw), its time (s), charge to x, y, which tooth (−1), peeled 0–1, hands on it, skins shed, seen, who she has hit this charge (bits), which way she points]. */
export const moultMother: Script = {
  name: 'hook the Moult-Mother and peel her',
  crew: 2,
  begin: (h) => { h.v.push(1, 0, 5, 0, 0, -1, 0, 0, 0, 0, 0, Math.PI / 2); h.summon(MOTHER, 600, 210, 2400); h.sfx('boss-intro', 0.9); },
  tick: (h) => {
    const v = h.v, boss = h.husks.find((q) => q.variant.id === MOTHER);
    if (boss) v[9] = 1; else { if (v[9]) { h.progress(1); h.done(); } return; }
    h.progress(v[0]); v[2] -= h.dt;
    const p = h.nearest(boss.x, boss.y), aim = v[1] === 1 || v[1] === 2 ? Math.atan2(v[4] - boss.y, v[3] - boss.x) : p ? Math.atan2(p.y - boss.y, p.x - boss.x) : v[11];
    if (v[1] < 2) { const d = Math.atan2(Math.sin(aim - v[11]), Math.cos(aim - v[11])); v[11] += d * Math.min(1, h.dt * (v[1] ? 9 : 3)); }
    if (v[1] === 0 && v[2] <= 0 && p) { v[1] = 1; v[2] = 1.55; h.sfx('roar', 0.7); }
    if (v[1] === 1) {
      // Coiled: she follows you with her nose until the last half second. Put a tooth between you.
      if (v[2] > 0.5 && p) { const c = course(boss, p); v[3] = c.x; v[4] = c.y; v[5] = c.tooth; }
      if (v[2] <= 0) { v[1] = 2; v[2] = 1.5; v[10] = 0; h.sfx('whoosh', 1); }
    } else if (v[1] === 2) {
      for (const q of h.people) if (!(v[10] & (1 << seat(q.id))) && Math.hypot(q.x - boss.x, q.y - boss.y) < 74) { v[10] |= 1 << seat(q.id); h.hurt(q.id, 52); dose(h, q.id, 0.12); h.shove(q.id, -Math.sin(v[11]) * 620, Math.cos(v[11]) * 620); }
      if (v[2] <= 0 || Math.hypot(boss.x - v[3], boss.y - v[4]) < 30) {
        if (v[5] >= 0) { v[1] = 3; v[2] = h.party === 1 ? 7.5 : 6.5; v[6] = 0; h.sfx('trap-snap', 1); h.sfx('stretch', 1); h.fx('hook', TEETH[v[5]].x, TEETH[v[5]].y); h.say(['Her skin has caught! Get hold of it and PULL!', 'Hooked again! Both sides! PEEL her!', 'She never learns. PULL!'][Math.min(2, v[8])]); } else { v[1] = 0; v[2] = v[8] > 0 && h.rnd() < 0.6 ? 0.7 : 3.2; h.sfx('stone-slam', 0.6); h.fx('skid', boss.x, boss.y); }
      }
    } else if (v[1] === 3) {
      v[7] = [-1, 1].filter((s) => h.people.some((q) => q.hold && dist(q, fold(v, boss, s)) < 64)).length;
      v[6] = clamp01(v[6] + (v[7] === 2 ? h.dt / 2 : v[7] ? h.dt / (h.party === 1 ? 2.7 : 4.6) : -h.dt / 8)); if (v[7] && h.rnd() < h.dt * 2.5) h.sfx('stretch', 0.35);
      if (v[6] >= 1) { v[1] = 4; v[2] = 7; v[8]++; v[7] = 0; h.sfx('snap-back', 1); h.sfx('screech', 0.8); h.fx('peel', boss.x, boss.y); boss.takeForeignDamage(boss.maxHp * 0.13); h.summon(HOLLOW, TEETH[v[5]].x, TEETH[v[5]].y + 50, 1300); h.shards(2); h.say(['It is OFF! She is pink as a prawn! Everything you have!', 'Off again! There is less of her every time!', 'How many is she WEARING?'][Math.min(2, v[8] - 1)]); }
      else if (v[2] <= 0) { v[1] = 0; v[2] = 3; h.sfx('roar', 0.8); h.say('She has shaken loose.'); for (const q of h.people) { const d = Math.hypot(q.x - boss.x, q.y - boss.y) || 1; if (d < 150) h.shove(q.id, ((q.x - boss.x) / d) * 600, ((q.y - boss.y) / d) * 600); } }
    } else if (v[1] === 4 && v[2] <= 0) { v[1] = 0; v[2] = 4.4 - Math.min(1.4, v[8] * 0.4); h.sfx('slime-splat', 0.6); h.say('Her new skin has set. Get her on another tooth.'); }
  },
  focus: (v, _who, see) => { const b = her(v); if (!b || v.v[1] !== 3) return; for (const s of [-1, 1]) { const q = fold(v.v, b, s); see(s < 0 ? 0 : 1, q.x, q.y, 'PEEL!', v.v[6], 74); } },
  use: () => { /* `tick` counts the hands. */ },
  lure: (h, k) => (k.variant.id === MOTHER && h.v[1] === 2 ? { x: h.v[3], y: h.v[4] } : null),
  pace: (h, k) => (k.variant.id !== MOTHER ? 1 : [1, 0, 6.5, 0, 0.55][h.v[1]]),
  jobs: (h, p) => {
    const v = h.v, b = her(h); if (!b) return [];
    if (v[1] === 3) return nearFirst(p, [-1, 1].map((s): Job => ({ key: `fold${s}`, ...fold(v, b, s), work: true, near: 26 })));
    // Behind a tooth, and look delicious.
    if (v[1] === 1 || (v[1] === 0 && v[2] < 2.4)) return [{ key: 'bait', ...hide(b, p), near: 14 }];
    return [];
  },
  anchor: (h) => { const b = her(h); return b ? { x: b.x, y: b.y + 40, r: 190 } : { x: 600, y: 450, r: 200 }; },
  danger: (v, x, y) => { const b = her(v); return !!b && (v.v[1] === 1 || v.v[1] === 2) && toSegment({ x, y }, b, { x: v.v[3], y: v.v[4] }).d < 52 && Math.hypot(x - b.x, y - b.y) > 40; },
  goal: (v) => [null, v.v[5] >= 0 ? 'She is lined up on a tooth. Stay behind it!' : 'She is coiling. Get a tooth between you!', null, 'She is hooked! Two of you, PEEL her!', 'She is raw. Hit her!'][v.v[1]] ?? null,
  paint: ({ g, hi, v, t, ring, arrow, bar }) => {
    const s = v.v, b = her(v); TEETH.forEach((q, i) => { fang(hi, q.x, q.y + 6, 128, i % 2 ? 12 : -12); if (s[8] > i % 3) for (let n = 0; n < 4; n++) { hi.fillStyle(0xd8d2a4, 0.85); hi.fillTriangle(q.x - 18 + n * 8, q.y - 20 - n * 9, q.x - 6 + n * 8, q.y - 24 - n * 9, q.x - 16 + n * 8 + Math.sin(t * 2 + n) * 4, q.y + 6 - n * 5); } });
    if (!b) return;
    if (s[1] === 1) { // Where she is going, and what is in the way of it.
      const hit = s[5] >= 0, c = hit ? 0x8affb0 : 0xff5a3a, l = Math.hypot(s[3] - b.x, s[4] - b.y) || 1, ux = (s[3] - b.x) / l, uy = (s[4] - b.y) / l, k = clamp01(1 - s[2] / 1.55);
      g.fillStyle(c, 0.2 + 0.12 * Math.sin(t * 14)); g.beginPath(); g.moveTo(b.x - uy * 54, b.y + ux * 54); g.lineTo(s[3] - uy * 54, s[4] + ux * 54); g.lineTo(s[3] + uy * 54, s[4] - ux * 54); g.lineTo(b.x + uy * 54, b.y - ux * 54); g.closePath(); g.fillPath();
      for (let d = 50; d < l; d += 58) if (d / l < k + 0.25) arrow(b.x + ux * d, b.y + uy * d, Math.atan2(uy, ux), c, 0.9); if (hit) ring(TEETH[s[5]].x, TEETH[s[5]].y, 44, 0x8affb0);
    }
    if (s[1] === 3) for (const e of [-1, 1]) {
      const q = fold(s, b, e), a = s[11], tug = s[7] ? Math.sin(t * 16) * 4 : 0; hi.fillStyle(0x3a3620, 1); hi.fillTriangle(b.x - Math.cos(a) * 18 - Math.sin(a) * e * 24, b.y - Math.sin(a) * 18 + Math.cos(a) * e * 24, q.x - 17 + tug, q.y - 10, q.x + 17 + tug, q.y + 10); hi.fillStyle(0xe8e2b8, 1); hi.fillTriangle(b.x - Math.cos(a) * 18 - Math.sin(a) * e * 24, b.y - Math.sin(a) * 18 + Math.cos(a) * e * 24, q.x - 12 + tug, q.y - 7, q.x + 12 + tug, q.y + 7); hi.fillStyle(0xfffbe0, 1); hi.fillCircle(q.x + tug, q.y, 9);
      ring(q.x, q.y + 4, 32, GOLD); arrow(q.x, q.y - 44 + Math.sin(t * 7) * 6, Math.PI / 2, GOLD);
    }
    if (s[1] === 3) bar(b.x, b.y - 104, 110, s[6], GOLD);
  },
  onFx: (kind, [x, y]) => kind === 'peel' ? { ms: 1100, paint: ({ hi }, k) => { for (let i = 0; i < 14; i++) { const a = i * 0.45, d = 170 * k; hi.fillStyle(0xe8e2b8, 1 - k); hi.fillEllipse(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.7 - Math.sin(k * 3.1) * 60, 26 * (1 - k * 0.5), 14); } spray(hi, x, y, k, 190, 18, 0xffb8b0); } } : { ms: 650, paint: ({ hi }, k) => spray(hi, x, y, k, kind === 'hook' ? 130 : 80, 14, kind === 'hook' ? 0xf4ecd0 : 0x8a7a54) },
};
/** Straight through whoever it is and on for a good way, unless a tooth catches her first. */
function course(b: Pt, p: Pt): Pt & { tooth: number } {
  const l = Math.hypot(p.x - b.x, p.y - b.y) || 1, ux = (p.x - b.x) / l, uy = (p.y - b.y) / l; let go = Math.max(300, Math.min(560, l + 190)), tooth = -1;
  TEETH.forEach((q, i) => { const d = (q.x - b.x) * ux + (q.y - b.y) * uy, off = Math.abs((q.x - b.x) * uy - (q.y - b.y) * ux); if (d > 70 && off < 62 && d - 58 < go) { go = d - 58; tooth = i; } });
  const x = b.x + ux * go, y = b.y + uy * go; return { x: Math.max(130, Math.min(1070, x)), y: Math.max(170, Math.min(650, y)), tooth };
}
/** The far side of the handiest tooth from her. Stays with the one you are at. */
function hide(b: Pt, p: Person): Pt {
  const at = TEETH.map((q) => { const l = dist(q, b) || 1, s = { x: q.x + ((q.x - b.x) / l) * 66, y: q.y + ((q.y - b.y) / l) * 66 }; return { s, w: dist(s, p) + (l < 130 ? 400 : 0) + (dist(q, p) < 100 ? -90 : 0) + (s.y > 700 || s.y < 100 ? 200 : 0) }; }).sort((a, c) => a.w - c.w); return at[0].s;
}
/** The moulting ground: a black pan of mud with teeth in it, and every skin she has ever had hung up round the edge. */
export function moultRoom(g: G): void {
  const r = mulberry(77); g.fillStyle(0x15180f, 1); g.fillRect(0, 0, 1200, 800);
  for (let i = 0; i < 240; i++) { const x = r() * 1200, y = r() * 800, w = 40 + r() * 120; g.fillStyle([0x1e2314, 0x232818, 0x1a1e12, 0x2a2a1a][i % 4], 0.75); g.fillEllipse(x, y, w, w * 0.42); }
  fillPts(g, wobble(600, 412, 548, 322, 0, 3, 0.03), 0x0b0e08, 1); fillPts(g, wobble(600, 406, 536, 312, 0, 3, 0.03), 0x35331f, 1); fillPts(g, wobble(600, 400, 500, 280, 0, 5, 0.04), 0x3e3a24, 1);
  // Where she has been round, and round.
  for (let i = 0; i < 5; i++) { const pts = wobble(600, 400, 460 - i * 82, 255 - i * 46, 0, i * 1.7, 0.05); for (const [w, c, a] of [[34, 0x1e1c10, 0.55], [22, 0x4a452c, 0.75], [6, 0x6a6442, 0.5]] as const) { g.lineStyle(w, c, a); g.beginPath(); g.moveTo(pts[0].x, pts[0].y - (w < 10 ? 7 : 0)); for (const p of pts) g.lineTo(p.x, p.y - (w < 10 ? 7 : 0)); g.closePath(); g.strokePath(); } }
  for (let i = 0; i < 120; i++) { const a = r() * 6.28, q = Math.sqrt(r()), x = 600 + Math.cos(a) * 500 * q, y = 400 + Math.sin(a) * 275 * q; if (i % 3 === 0) { g.lineStyle(1.8, 0xb8b088, 0.5); g.strokeEllipse(x, y, 14 + r() * 12, 8); } else { g.fillStyle(i % 3 === 1 ? 0x5a5438 : 0x24210f, 0.7); g.fillEllipse(x, y, 8 + r() * 24, 4 + r() * 6); } }
  for (let i = 0; i < 9; i++) { const x = 130 + r() * 940, y = 150 + r() * 540; fillPts(g, wobble(x, y, 26 + r() * 26, 10 + r() * 9, 0, i, 0.1), 0x0a120a, 0.9); g.lineStyle(2, 0x7aa84a, 0.4); g.strokeEllipse(x, y - 1, 34, 9); }
  // Mangrove at the back, and the washing.
  for (let i = 0; i < 26; i++) { const x = i * 48 + r() * 20, h = 60 + r() * 50; g.fillStyle(0x080a06, 1); g.fillRect(x, 0, 18 + r() * 16, h); for (let n = 0; n < 4; n++) { g.lineStyle(6, 0x080a06, 1); g.lineBetween(x + 12, h - 14, x - 18 + n * 20, h + 14 + r() * 12); } g.fillStyle([0x1c3018, 0x24401e, 0x162612][i % 3], 1); g.fillEllipse(x + 10, 10 + r() * 14, 110, 46); }
  const skin = (x: number, y: number, h: number, w: number): void => { g.fillStyle(0x1a180e, 1); g.fillEllipse(x, y, w * 1.9, w * 1.5); g.fillStyle(0xb8b084, 1); g.fillEllipse(x, y, w * 1.7, w * 1.3); for (const s of [-1, 1]) { g.fillStyle(0x14120a, 1); g.fillEllipse(x + s * w * 0.36, y - 2, w * 0.36, w * 0.46); } for (let i = 0; i < h / 9; i++) { const k = i / (h / 9), ww = w * (1 - k * 0.7), px = x + Math.sin(i * 0.5 + x) * 6; g.fillStyle(0x1a180e, 1); g.fillEllipse(px, y + w * 0.6 + i * 9, ww + 5, 13); g.fillStyle(i % 2 ? 0xc8c094 : 0xa8a078, 1); g.fillEllipse(px, y + w * 0.6 + i * 9, ww, 10); } };
  g.lineStyle(5, 0x140e08, 1); g.lineBetween(20, 36, 1180, 44); g.lineStyle(2.5, 0xb8986a, 1); g.lineBetween(20, 35, 1180, 43); for (const [x, h, w] of [[90, 74, 22], [210, 58, 18], [330, 50, 26], [470, 34, 16], [742, 36, 18], [880, 52, 26], [1000, 60, 18], [1112, 78, 24]]) skin(x, 48, h, w);
  for (const [x, y, h] of [[40, 300, 90], [48, 560, 110], [1158, 330, 100], [1150, 590, 90]]) fang(g, x, y, h, x < 600 ? 10 : -10);
  for (let i = 0; i < 40; i++) { const x = r() * 1200, y = 744 + r() * 56; g.lineStyle(3, i % 2 ? 0x2c4a1e : 0x3e6428, 1); g.lineBetween(x, y, x - 6 + r() * 12, y - 16 - r() * 16); }
}
