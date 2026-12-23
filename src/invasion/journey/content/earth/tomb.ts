import { mixC, mulberry, stroke, type G } from '../../../../isles/art/IsleArt';
import { clamp01, dist, isleHusk, type Job, type Script } from '../../JourneyScript';
import { T_CARRIED, T_GROUND, type NpcLook, type Pt } from '../../JourneyTypes';
import { basket, block, dustFall, flags, INK, slabOf, STONE } from './art';
import { jolt, nearFirst } from './roof';

const MOLE = isleHusk('earth', 'mole'), KNOCKER = isleHusk('earth', 'knocker');
const GIDEON = 'Gideon Flint';

// ── 1. The digging chain ─────────────────────────────────────────────

const FACE: Pt = { x: 600, y: 572 }, HEAP: Pt = { x: 462, y: 574 }, TIPS: Pt[] = [{ x: 232, y: 318 }, { x: 968, y: 312 }], LEVERS: Pt[] = [{ x: 535, y: 574 }, { x: 665, y: 574 }];
const FULL = 2.6;
/** v: [dug 0–1, baskets of spoil behind the diggers, levering 0–1, lever 1 (s), lever 2 (s), digging (s), 0 digging · 1 the slab · 2 past it, filling a basket 0–1]. th: baskets in arms. */
export const diggingChain: Script = {
  name: 'the digging chain',
  begin: (h) => { h.v.push(0, 0, 0, 0, 0, 0, 0, 0); },
  tick: (h) => {
    const v = h.v, alone = h.party === 1;
    for (const i of [3, 4, 5]) v[i] = Math.max(0, v[i] - h.dt);
    v[7] = Math.max(0, v[7] - h.dt * 0.3);
    for (let i = h.th.length - 1; i >= 0; i--) if (h.th[i][2] === T_GROUND && dist({ x: h.th[i][0], y: h.th[i][1] }, HEAP) < 34) { h.th.splice(i, 1); v[1] += 1; }
    if (v[6] === 0 && v[0] >= 0.5) { v[6] = 1; h.sfx('clang', 0.8); h.say('That is not rubble. That is a lid. Two bars, one each side, and lean on them TOGETHER.', GIDEON); h.summon(MOLE); h.summon(null); }
    if (v[6] === 1) {
      const a = v[3] > 0, b = v[4] > 0;
      v[2] = clamp01(v[2] + (a && b ? h.dt / 4.2 : alone && (a || b) ? h.dt / 5.5 : a || b ? h.dt / 40 : -h.dt / 14));
      if (v[2] >= 1) { v[6] = 2; h.fx('topple', FACE.x, FACE.y); h.sfx('stone-slam', 1); jolt(h, 0.3); h.say('There is air on the other side! I can smell weather!', GIDEON); h.shards(2); h.summon(null); }
    }
    h.progress(v[6] === 1 ? 0.45 + v[2] * 0.1 : v[0]);
    if (v[0] >= 1) { h.sfx('explosion-small', 0.7); h.fx('through', FACE.x, FACE.y); h.done(); }
  },
  focus: (v, who, see) => {
    const s = v.v[6];
    if (v.carrying(who) >= 0) { see(2, TIPS[0].x, TIPS[0].y, 'Tip it in the pit', 0, 78); see(3, TIPS[1].x, TIPS[1].y, 'Tip it down THEIR hole', 0, 88); return; }
    v.th.forEach((q, i) => { if (q[2] === T_GROUND) see(20 + i, q[0], q[1], 'Take the basket'); });
    if (v.v[1] >= 0.45) see(1, HEAP.x, HEAP.y, 'Fill a basket', v.v[7], 60);
    if (s === 1) LEVERS.forEach((l, i) => see(4 + i, l.x, l.y, 'Lean on the bar', v.v[2], 50));
    else see(0, FACE.x, FACE.y, v.v[1] >= FULL ? 'No room: shift the spoil' : 'Dig', v.v[0], 68);
  },
  use: (h, key, p) => {
    const v = h.v;
    if (key >= 20) { h.take(key - 20, p.id); return; }
    if (key === 4 || key === 5) { v[key - 1] = 0.3; if (h.rnd() < h.dt * 2) h.sfx('stretch', 0.3); return; }
    if (key === 0) {
      if (v[1] >= FULL) return;
      const secs = h.party === 1 ? 20 : 30, was = v[0], q = (h.dt / secs) * p.rate;
      v[0] = Math.min(was < 0.5 ? 0.5 : 1, was + q); v[1] = Math.min(FULL, v[1] + q * (h.party === 1 ? 5 : 8)); v[5] = 0.3;
      if (h.rnd() < h.dt * 3) h.sfx('rock-throw', 0.35);
      return;
    }
    if (key === 1) { v[7] += (h.dt / 0.55) * p.rate; if (v[7] >= 1 && h.th.length < 4) { v[7] = 0; v[1] = Math.max(0, v[1] - 1); h.th.push([p.x, p.y, T_GROUND, 0]); h.take(h.th.length - 1, p.id); h.sfx('rock-throw', 0.5); } return; }
    const c = h.carrying(p.id);
    if (c < 0) return;
    h.th.splice(c, 1); h.sfx('rock-throw', 0.7); h.fx('tip', TIPS[key - 2].x + (key === 3 ? 62 : -44), TIPS[key - 2].y);
    if (key === 3) { h.smite(h.def.den.x, h.def.den.y, 96, 210); h.sfx('stone-slam', 0.6); }
  },
  jobs: (h, p) => {
    const v = h.v;
    if (h.carrying(p.id) >= 0) return nearFirst(p, TIPS.map((t, i): Job => ({ key: `tip${i}`, ...t, work: true, near: 40 }))).slice(0, p.bot ? 1 : 2);
    if (v[6] === 1) return nearFirst(p, LEVERS.map((l, i): Job => ({ key: `bar${i}`, ...l, work: true, near: 16 })));
    const dig = (i: number): Job => ({ key: `dig${i}`, x: FACE.x + (i ? 34 : -20), y: FACE.y, work: v[1] < FULL, near: 20 }), haul: Job = { key: `haul${p.id}`, ...HEAP, work: true, near: 26 };
    const at = dist(p, FACE) < 80 && v[1] < FULL - 0.02;
    if (h.party === 1) return [at || v[1] < 1 ? dig(0) : haul];
    if (v[1] < 1) return [dig(0), dig(1)];
    return v[1] > FULL - 0.3 && !at ? [haul, dig(0)] : at ? [dig(0), haul, dig(1)] : [haul, dig(0), dig(1)];
  },
  crew: 2,
  anchor: () => ({ x: 640, y: 370, r: 190 }),
  speed: (v, who) => (who >= 0 && v.carrying(who) >= 0 ? 0.84 : 1),
  goal: (v) => (v.v[6] === 1 ? 'A stone lid. Lean on BOTH bars, together' : v.v[1] >= FULL ? 'No room to swing. Carry the spoil away!' : null),
  paint: ({ g, hi, v, t, ring, arrow, bar }) => {
    const [dug, heap, lev, a, b, digging, s] = v.v, open = v.st.dn;
    // The way out, choked to the lintel; then less so.
    g.fillStyle(0x080504, 1); g.fillRect(522, 604, 156, 62);
    if (open) { g.fillStyle(0xffe0a0, 0.16); g.fillRect(522, 604, 156, 62); g.fillStyle(0xfff0c8, 0.2); g.fillTriangle(560, 604, 640, 604, 600, 520); }
    const rr = mulberry(11); for (let i = 0; i < 22; i++) { const x = 532 + rr() * 136, y = 616 + rr() * 46, r = 13 + rr() * 13; if (rr() > dug * 1.02) slabOf(g, x, y, r, i * 3.1, i % 3 ? 0x8a785e : 0x6e604c); }
    if (s === 1) { // The lid.
      const tip = lev * 0.5, sh = a > 0 && b > 0 ? Math.sin(t * 40) * 1.5 : 0; g.fillStyle(INK, 1); g.fillRoundedRect(538 + sh, 594 - tip * 20, 124, 62, 5); g.fillStyle(0xa89a82, 1); g.fillRoundedRect(542 + sh, 598 - tip * 20, 116, 54, 4); g.fillStyle(0xc8bca2, 1); g.fillRect(542 + sh, 598 - tip * 20, 116, 6); g.lineStyle(3, 0x6a5e4a, 1); g.strokeRoundedRect(552 + sh, 610 - tip * 20, 96, 34, 4); g.fillStyle(0x8a2a1a, 1); g.fillCircle(600 + sh, 627 - tip * 20, 9); g.fillStyle(0xa89a82, 1); g.fillCircle(600 + sh, 627 - tip * 20, 5);
      LEVERS.forEach((l, i) => { const on = (i ? b : a) > 0, q = i ? 1 : -1, y1 = l.y - 44 + (on ? 26 : 0) + lev * 8; stroke(hi, [{ x: l.x + q * 30, y: y1 }, { x: l.x - q * 6, y: 606 }], 10, INK); stroke(hi, [{ x: l.x + q * 30, y: y1 }, { x: l.x - q * 6, y: 606 }], 5.5, 0xb0b4bc); ring(l.x, l.y + 8, 30, on ? 0x8affb0 : 0xffd070); if (!on) arrow(l.x, l.y - 74 + Math.sin(t * 5 + i) * 5, Math.PI / 2, 0xffd070); }); bar(600, 566, 100, lev, 0xffd070);
    } else if (!open) {
      if (digging <= 0 && heap < FULL) { ring(FACE.x, FACE.y + 6, 40, 0xffd070); arrow(FACE.x, FACE.y - 48 + Math.sin(t * 4) * 5, Math.PI / 2, 0xffd070); }
      if (digging > 0) for (let i = 0; i < 7; i++) { const u = (t * 2.1 + i / 7) % 1; hi.fillStyle(i % 2 ? 0x9a8468 : 0x6e5c46, 1 - u * 0.6); hi.fillCircle(FACE.x + (HEAP.x - FACE.x) * u + Math.sin(i * 4) * 12, FACE.y + 10 - Math.sin(u * 3.14) * 56, 5 + (i % 3) * 2); }
    }
    // What came out of it, in somebody's way.
    if (heap > 0.05) { const k = Math.min(1.15, heap / FULL + 0.15), n = Math.ceil(heap * 5); g.fillStyle(0x0a0604, 0.4); g.fillEllipse(HEAP.x, HEAP.y + 12, 120 * k, 40 * k); for (let i = 0; i < n; i++) { const q = i * 2.4, r = Math.sqrt(i / 13) * 42; slabOf(g, HEAP.x + Math.cos(q) * r, HEAP.y + 8 + Math.sin(q) * r * 0.42 - (1 - r / 46) * 24 * k, 15 - (i % 3) * 3, i * 1.9, i % 2 ? 0x8a7458 : 0xa08a6a); } if (heap >= 1) ring(HEAP.x, HEAP.y + 12, 54, heap >= FULL - 0.2 ? 0xff7a4a : 0xffd070); if (heap >= FULL - 0.2) arrow(HEAP.x, HEAP.y - 62 + Math.sin(t * 7) * 6, Math.PI / 2, 0xff7a4a); }
    if (heap < 1) for (let i = 0; i < 2; i++) basket(g, HEAP.x - 62 - i * 6, HEAP.y - 26 + i * 34, false);
    if (v.carrying(v.mySlot) >= 0) { ring(TIPS[0].x, TIPS[0].y, 44, 0x8affb0); arrow(TIPS[0].x, TIPS[0].y - 46 + Math.sin(t * 5) * 5, Math.PI / 2, 0x8affb0); ring(TIPS[1].x, TIPS[1].y, 44, 0xff9a5a); arrow(TIPS[1].x + 24, TIPS[1].y - 40 + Math.sin(t * 5) * 5, 0.4, 0xff9a5a); }
    for (const q of v.th) basket(q[2] === T_CARRIED ? hi : g, q[0], q[1] - (q[2] === T_CARRIED ? 46 : 4));
  },
  onFx: (kind, [x, y]) => ({ ms: kind === 'through' ? 1100 : 650, paint: ({ hi }, k) => { const R = kind === 'through' ? 170 : kind === 'topple' ? 130 : 60; for (let i = 0; i < 12; i++) { const a = i * 0.55 + x, r = R * k * (0.6 + (i % 4) * 0.16); hi.fillStyle(i % 2 ? 0xd0b88e : 0xa89070, 0.5 * (1 - k)); hi.fillCircle(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.55 - k * 14, 12 + k * 20); } for (let i = 0; i < 8; i++) { hi.fillStyle(0x6a5a46, 1 - k); hi.fillCircle(x + Math.cos(i * 2.2) * R * 0.7 * k, y + Math.sin(i * 2.2) * R * 0.35 * k - Math.sin(k * 3.14) * R * 0.35, 6 * (1 - k * 0.5)); } } }),
};

// ── 2. The knocking ──────────────────────────────────────────────────

/** The faces of the walled-up cells, in the gallery walls. */
const CELLS: Pt[] = [{ x: 110, y: 204 }, { x: 330, y: 204 }, { x: 760, y: 104 }, { x: 1090, y: 104 }, { x: 250, y: 384 }, { x: 460, y: 384 }, { x: 190, y: 584 }, { x: 480, y: 584 }, { x: 740, y: 584 }, { x: 980, y: 584 }];
const FOLK: NpcLook[] = [{ body: 0xc89a78, accent: 0x8a7a62, hat: 'cap', traits: ['beard'] }, { body: 0x8a6048, accent: 0xa85a3a, hat: 'bandana', traits: ['apron'] }, { body: 0xd8a888, accent: 0x6a7a8a, hat: 'beanie', traits: ['glasses'], size: 0.85 }, { body: 0xa87a58, accent: 0x7a6a9a, hat: 'miner' as NpcLook['hat'], traits: ['tool'] }];
const THANKS = ['Forty years! What did I miss? No. Do not tell me. Where is the door?', 'I heard you. I have been hearing you for weeks. Was that not you?', 'Is he dead? Did it hurt? Good. I mean, how sad.', 'Mind the wall. I had it just how I liked it.'];
const loudness = (a: number, b: number): number => { const d = dist(CELLS[a], CELLS[b]); return a === b ? 4 : d < 290 ? 3 : d < 540 ? 2 : 1; };
const need = (party: number): number => (party === 1 ? 3 : 4);
/** v: [found, who is knocking (cell), a dead one knocking too (cell, −1), cell being dug (−1), dug 0–1, cells tapped (bits), loudest answer so far, cells opened (bits), an answer on its way: tapped cell (−1), how loud, 1 if dead, knocks given, time (s), then the cells the living came out of]. */
export const knocking: Script = {
  name: 'knock, listen, dig where it answers',
  begin: (h) => { h.v.push(0, 7, -1, -1, 0, 0, 0, 0, -1, 0, 0, 0, 0, -1, -1, -1, -1); h.tally(0, need(h.party)); },
  tick: (h) => {
    const v = h.v;
    if (v[8] >= 0) { // The answer: living hands have a tune in them, dead ones only a beat.
      v[12] += h.dt;
      const due = v[10] ? [0.5, 0.95, 1.4, 1.85] : [0.5, 0.95, 1.12, 1.29, 1.72];
      if (v[11] < due.length && v[12] >= due[v[11]]) { const c = CELLS[v[8]]; h.fx('answer', c.x, c.y, v[9], v[10]); h.sfx('drum-hit', [0, 0.12, 0.26, 0.5, 0.95][v[9]]); v[11]++; }
      if (v[11] >= due.length) v[8] = -1;
    }
    if (!h.people.some((p) => p.hold && v[3] >= 0 && dist(p, CELLS[v[3]]) < 66)) v[4] = Math.max(0, v[4] - h.dt * 0.2);
    h.progress((v[0] + v[4] * (v[3] === v[1] ? 1 : 0)) / need(h.party));
  },
  focus: (v, _who, see) => CELLS.forEach((c, i) => { if (!(v.v[7] & (1 << i))) see(i, c.x, c.y, v.v[5] & (1 << i) ? 'Hold: dig it open' : 'Tap: knock.  Hold: dig', v.v[3] === i ? v.v[4] : 0, 62); }),
  use: (h, i, p) => {
    const v = h.v;
    if (p.tap && v[8] < 0 && v[4] < 0.1) {
      // Whichever of them is nearer is the one you hear.
      const live = loudness(i, v[1]), dead = v[2] >= 0 ? loudness(i, v[2]) : 0, d = v[2] >= 0 ? dist(CELLS[i], CELLS[v[2]]) < dist(CELLS[i], CELLS[v[1]]) : false;
      v[5] |= 1 << i; v[8] = i; v[9] = d ? dead : live; v[10] = d ? 1 : 0; v[11] = 0; v[12] = 0; if (!d) v[6] = Math.max(v[6], live);
      h.sfx('drum-hit', 0.8); h.fx('tap', CELLS[i].x, CELLS[i].y); jolt(h, 0.01);
    }
    if (p.bot && i !== v[1]) return;
    if (v[3] !== i) { v[3] = i; v[4] = 0; }
    v[4] += (h.dt / 3) * p.rate; if (h.rnd() < h.dt * 3) h.sfx('rock-throw', 0.35);
    if (v[4] < 1) return;
    const c = CELLS[i]; v[3] = -1; v[4] = 0; v[7] |= 1 << i; h.fx('open', c.x, c.y); h.sfx('explosion-small', 0.7);
    if (i !== v[1]) { h.say(i === v[2] ? 'Too steady, that knocking. I did say.' : 'Nobody alive in that one.', GIDEON); h.summon(i === v[2] ? KNOCKER : null, c.x, c.y + 26, 500); h.summon(null, c.x + 30, c.y + 30, 800); jolt(h, 0.14); if (i === v[2]) v[2] = -1; return; }
    v[13 + v[0]] = i; v[0]++; h.tally(v[0], need(h.party)); h.shards(2); h.sfx('star', 0.6); h.say(THANKS[v[0] - 1], 'From the wall'); jolt(h, 0.05);
    if (v[0] >= need(h.party)) { h.done(); return; }
    v[5] = 0; v[6] = 0; v[8] = -1;
    const left = CELLS.map((_, n) => n).filter((n) => !(v[7] & (1 << n))), far = left.filter((n) => dist(CELLS[n], c) > 260), from = far.length ? far : left;
    v[1] = from[Math.floor(h.rnd() * from.length)];
    if (v[0] >= 2) { const other = left.filter((n) => n !== v[1] && dist(CELLS[n], CELLS[v[1]]) > 200); v[2] = other.length ? other[Math.floor(h.rnd() * other.length)] : -1; if (v[0] === 2) h.say('Now some of THEM are knocking. Listen. The living cannot help putting a tune in it.', GIDEON); }
    h.summon(null); h.summon(v[0] > 1 ? KNOCKER : null);
  },
  jobs: (h, p) => {
    const v = h.v, count = CELLS.filter((_, i) => v[5] & (1 << i)).length;
    if (v[6] >= 4 || (count >= 2 && v[8] < 0) || v[3] === v[1]) return [{ key: `dig${v[1]}`, ...CELLS[v[1]], work: true, near: 24 }];
    if (v[8] >= 0) return [];
    const at = nearFirst(p, CELLS.map((c, i): Job & { i: number } => ({ key: `tap${i}`, ...c, work: true, near: 24, i })).filter((c) => c.i !== v[1] && !(v[5] & (1 << c.i)) && !(v[7] & (1 << c.i))));
    return at.slice(0, 1);
  },
  crew: 1,
  anchor: () => ({ x: 800, y: 380, r: 200 }),
  goal: (v) => (v.v[8] >= 0 ? 'Listen…' : v.v[6] >= 4 ? 'That is the one. Dig!' : v.v[6] === 3 ? 'Loud. Next door to it' : v.v[6] > 0 ? 'Faint. Knock somewhere else, or somewhere nearer' : null),
  paint: ({ g, hi, v, t, npc, bar, text }) => {
    CELLS.forEach((c, i) => {
      const open = v.v[7] & (1 << i), y = c.y - 24, tapped = v.v[5] & (1 << i), dig = v.v[3] === i ? v.v[4] : 0, hot = tapped && v.v[1] === i && v.v[6] >= 4;
      if (open) { g.fillStyle(INK, 1); g.fillRoundedRect(c.x - 31, y - 42, 62, 46, 5); g.fillStyle(0x050302, 1); g.fillRoundedRect(c.x - 26, y - 38, 52, 42, 4); for (let k = 0; k < 6; k++) slabOf(g, c.x - 32 + k * 13, y + 7 + (k % 2) * 5, 9 - (k % 3) * 2, k + i, 0x8a7a62); return; }
      // The mortar is newer than the wall.
      g.fillStyle(INK, 1); g.fillRoundedRect(c.x - 33, y - 44, 66, 48, 3); for (let r = 0; r < 4; r++) for (let k = 0; k < 3; k++) { const w = 20, x0 = c.x - 31 + k * 21 - (r % 2 ? 6 : 0), gone = (r * 3 + k * 5) % 12 < dig * 13; if (gone) continue; const a = Math.max(c.x - 31, x0), b = Math.min(c.x + 31, x0 + w); g.fillStyle((r + k) % 2 ? 0x9a8a72 : 0xaa9a80, 1); g.fillRect(a, y - 42 + r * 11, b - a, 9.5); }
      g.fillStyle(0x0a0604, 1); g.fillRoundedRect(c.x - 14, y - 32, 28, 10, 3); // The slit.
      const seen = (tapped && v.v[1] === i && v.v[6] >= 4) || dig > 0.2; if (seen) { const bl = Math.sin(t * 2.3 + i) > 0.96 ? 0.2 : 1, good = v.v[1] === i; for (const q of [-5.5, 5.5]) { g.fillStyle(good ? 0xfff4d8 : 0xb8ff9a, 1); g.fillEllipse(c.x + q, y - 27, 8, 8 * bl); g.fillStyle(0x14100c, 1); g.fillCircle(c.x + q + Math.sin(t) * 1.4, y - 27, 1.9 * bl); } }
      g.lineStyle(2.5, tapped ? 0x9a8a72 : 0xffd070, tapped ? 0.35 : 0.5 + 0.25 * Math.sin(t * 4 + i)); g.strokeEllipse(c.x, c.y + 4, 46, 20);
      if (hot) { hi.lineStyle(4, 0x8affb0, 0.6 + 0.4 * Math.sin(t * 8)); hi.strokeRoundedRect(c.x - 36, y - 47, 72, 54, 5); }
      if (dig > 0) bar(c.x, y - 56, 60, dig, 0xffd070);
      if (tapped && v.v[8] < 0 && v.v[2] !== i) { const l = loudness(i, v.v[1]); if (v.v[2] < 0 || dist(c, CELLS[v.v[2]]) >= dist(c, CELLS[v.v[1]])) for (let k = 0; k < 4; k++) { hi.fillStyle(INK, 1); hi.fillRect(c.x - 19 + k * 10, y - 58 - k * 3, 8, 8 + k * 3); hi.fillStyle(k < l ? 0xffd070 : 0x4a4038, 1); hi.fillRect(c.x - 17.5 + k * 10, y - 56.5 - k * 3, 5, 5 + k * 3); } }
    });
    for (let i = 0; i < Math.min(4, v.v[0]); i++) npc(FOLK[i], 268 + i * 44, 634 + (i % 2) * 12, { talking: false, look: Math.sin(t * 0.7 + i), cower: v.husks.some((q) => Math.hypot(q.x - 330, q.y - 640) < 130) });
    void text;
  },
  onFx: (kind, n) => kind === 'open' ? { ms: 700, paint: ({ hi }, k) => { for (let i = 0; i < 12; i++) { const a = i * 0.6; hi.fillStyle(i % 2 ? 0xd0b88e : 0x8a7a62, 0.7 * (1 - k)); hi.fillCircle(n[0] + Math.cos(a) * 70 * k, n[1] - 16 + Math.sin(a) * 40 * k, 9 + k * 12); } } }
    : kind === 'tap' ? { ms: 300, paint: ({ hi }, k) => { hi.lineStyle(4 * (1 - k), 0xffffff, 1 - k); hi.strokeCircle(n[0], n[1] - 40, 10 + k * 24); } }
      : { ms: 520, paint: ({ air }, k) => { const c = n[3] ? 0x8aff6a : 0xffd070; for (let i = 0; i < n[2]; i++) { const q = clamp01(k * 1.5 - i * 0.12); air.lineStyle(5 * (1 - q) + 1, c, (1 - k) * 0.95); air.strokeEllipse(n[0], n[1] - 44, 40 + q * (50 + i * 46), 26 + q * (30 + i * 28)); } } },
};

// ── 3. The slab ──────────────────────────────────────────────────────

/** The gate is a hole through a wall as thick as a house: x 500–700, y 350–430. */
const GAP = { x: 500, y: 350, w: 200, h: 80 }, SHOULDER: Pt[] = [{ x: 535, y: 326 }, { x: 665, y: 326 }], UNDER: Pt[] = [{ x: 535, y: 458 }, { x: 665, y: 458 }], JAMB: Pt[] = [{ x: 536, y: 394 }, { x: 664, y: 394 }];
const STACK: Pt[] = [{ x: 120, y: 590 }, { x: 1090, y: 590 }, { x: 380, y: 640 }, { x: 830, y: 620 }, { x: 270, y: 520 }, { x: 930, y: 510 }, { x: 180, y: 510 }, { x: 1020, y: 510 }];
const blocks = (party: number): number => (party === 1 ? 7 : 8);
/** v: [how high 0–1, blocks laid, shoulder 1 (s), shoulder 2 (s), tired 1, tired 2, sticks up for (s), 1 = shut, resting 1 (s), resting 2 (s), blocks wanted]. th: the blocks. */
export const slab: Script = {
  name: 'hold the slab up while they stack it',
  begin: (h) => { const n = blocks(h.party); h.v.push(0, 0, 0, 0, 0, 0, 0, 1, 0, 0, n); for (let i = 0; i < n; i++) h.th.push([STACK[i].x, STACK[i].y, T_GROUND, 0]); h.tally(0, n); },
  tick: (h) => {
    const v = h.v, few = h.party <= 2, was = v[0], floor = v[1] / v[10], on = [v[2] > 0, v[3] > 0], n = Number(on[0]) + Number(on[1]);
    for (const i of [0, 1]) {
      v[2 + i] = Math.max(0, v[2 + i] - h.dt); v[8 + i] = Math.max(0, v[8 + i] - h.dt);
      v[4 + i] = clamp01(v[4 + i] + (on[i] ? h.dt / (few ? 24 : 12) : -h.dt / 5));
      if (v[4 + i] >= 1) { v[4 + i] = 0; v[8 + i] = 2.6; v[2 + i] = 0; h.say(['My back! Somebody else! Quick!', 'I cannot feel my legs. Swap!', 'Take it, take it, take it!'][Math.floor(h.rnd() * 3)]); }
    }
    if (n === 2 || (few && n === 1 && (h.party === 1 || v[0] >= 0.95))) { v[0] = Math.min(1, v[0] + h.dt / (n === 2 ? 2.6 : 3.6)); if (v[0] >= 1) v[6] = h.party === 1 ? 6.5 : h.party === 2 ? 3.6 : 5; } else {
      v[6] = Math.max(0, v[6] - h.dt);
      if (v[6] <= 0) v[0] = Math.max(floor, v[0] - h.dt / (n === 1 ? 5 : 1.6));
    }
    if (was < 0.5 && v[0] >= 0.5) h.sfx('stone-rise', 0.8);
    if (v[7] ? v[0] > 0.55 : v[0] < 0.4) {
      v[7] = v[7] ? 0 : 1;
      if (v[7]) { h.sfx('stone-slam', 1); h.fx('slam', 600, 410); jolt(h, 0.08); for (const p of h.people) if (p.x > GAP.x - 8 && p.x < GAP.x + GAP.w + 8 && p.y > GAP.y - 10 && p.y < GAP.y + GAP.h + 10) { h.hurt(p.id, 34); h.shove(p.id, 0, p.y < 390 ? -620 : 620); } for (const k of h.husks) if (k.x > GAP.x && k.x < GAP.x + GAP.w && k.y > GAP.y - 12 && k.y < GAP.y + GAP.h + 12) k.takeForeignDamage(500); }
    }
    h.progress((v[1] + (v[1] < v[10] ? v[0] * 0.3 : 0)) / v[10]);
  },
  focus: (v, who, see) => {
    if (v.carrying(who) >= 0) { JAMB.forEach((j, i) => { if (v.v[0] > 0.88 && v.v[1] < v.v[10]) see(10 + i, j.x, j.y, 'Set the block under it', 0, 62); }); if (v.v[0] > 0.88) return; }
    else v.th.forEach((q, i) => { if (q[2] === T_GROUND) see(20 + i, q[0], q[1], 'Lift the block', 0, 64); });
    [...SHOULDER, ...UNDER].forEach((s, i) => { if (v.v[8 + (i % 2)] <= 0) see(i, s.x, s.y, 'Get your back under it', 1 - v.v[4 + (i % 2)], 54); });
  },
  use: (h, key, p) => {
    const v = h.v;
    if (key >= 20) { if (p.tap || p.bot) { h.take(key - 20, p.id); h.sfx('rock-throw', 0.5); } return; }
    if (key < 4) { v[2 + (key % 2)] = 0.3; if (h.rnd() < h.dt * 1.2) h.sfx('stretch', 0.25); return; }
    const c = h.carrying(p.id);
    if (c < 0 || v[0] < 0.88) return;
    h.th.splice(c, 1); v[1]++; h.tally(v[1], v[10]); h.shards(1); h.sfx('stone-slam', 0.7); h.fx('set', JAMB[key - 10].x, JAMB[key - 10].y); jolt(h, -0.12);
    if (v[1] >= v[10]) { v[0] = 1; v[7] = 0; h.say('It is sat on them! Walk. Do not run. RUN!', GIDEON); h.done(); return; }
    if (v[1] === Math.floor(v[10] / 2)) { h.say('Something on the far side has heard us. Whoever is over there: company!'); h.summon(null, 480, 660); h.summon(MOLE, 720, 670); if (h.party > 2) h.summon(null, 600, 640); } else h.say(['One under. It cannot come right down on you now. It can still have a leg.', 'Good. Higher now, every time.', 'One more!'][v[1] === 1 ? 0 : v[1] === v[10] - 1 ? 2 : 1], GIDEON);
  },
  jobs: (h, p) => {
    const v = h.v, c = h.carrying(p.id), south = p.y > 432, shut = v[7] === 1, high = v[0] >= 0.88;
    // Nobody holding it? Then put a shoulder to it, block and all.
    if (c >= 0 && !high && v[6] <= 0 && (h.party <= 2 || !(v[2] > 0 || v[3] > 0))) return nearFirst(p, (south ? UNDER : SHOULDER).map((s, i): Job => ({ key: `back${i}`, ...s, work: v[8 + i] <= 0, near: 14 })));
    if (c >= 0) { const i = p.x < 600 ? 0 : 1; return [{ key: `set${p.id}`, x: JAMB[i].x + (i ? -14 : 14), y: shut ? 476 : JAMB[i].y + 6, work: high && !shut, near: 12 }]; }
    const at = south && !shut ? UNDER : SHOULDER;
    const lift = at.map((s, i): Job => ({ key: `back${i}`, ...s, work: v[8 + i] <= 0, near: 14 }));
    const free = h.th.flatMap((q, i): Job[] => (q[2] === T_GROUND ? [{ key: `block${i}`, x: q[0], y: q[1] - 4, work: true, near: 30 }] : [])), got = h.th.some((q) => q[2] === T_CARRIED), take = nearFirst(p, free).slice(0, 1);
    if (h.party === 1) { const lifting = dist(p, SHOULDER[0]) < 70; return !shut && take.length && (south || (lifting ? v[0] >= 0.99 : v[6] > 3)) ? take : [{ key: 'back0', ...SHOULDER[0], work: true, near: 14 }]; }
    if (south) return take.length && !(got && h.party < 4) ? [...take, ...lift] : lift;
    if (h.party === 2) { const mine = !p.bot || !h.people.some((q) => !q.bot && q.id < p.id && !p.bot); return mine && p.id === 0 && !shut && v[0] > 0.9 && take.length && !got ? take : [...nearFirst(p, lift), ...(shut ? [] : take)]; }
    if (dist(p, at[0]) < 60 || dist(p, at[1]) < 60) return [...nearFirst(p, lift), ...take];
    const held = v[2] > 0 && v[3] > 0;
    return held && !shut && !got ? [...take, ...lift] : [...nearFirst(p, lift), ...(shut ? [{ key: 'ready', x: 600, y: 290 }] : got ? [] : take)];
  },
  crew: 2,
  anchor: (h) => (h.v[7] ? { x: 640, y: 230, r: 180 } : { x: 600, y: 270, r: 200 }),
  speed: (v, who) => (who >= 0 && v.carrying(who) >= 0 ? 0.72 : 1),
  walls: (v) => (v.v[7] && !v.st.dn ? [GAP] : []),
  goal: (v) => (v.v[0] > 0.88 ? 'It is up! Fetch a block from the far side, set it under' : v.v[2] > 0 !== v.v[3] > 0 ? 'It takes two backs. Somebody take the other side!' : null),
  paint: ({ g, hi, air, v, t, ring, arrow, bar }) => {
    const [up, laid, a, b, ta, tb, , shut] = v.v, lift = v.st.dn ? 78 : up * 78, sh = a > 0 || b > 0 ? Math.sin(t * 34) * 1.2 : 0;
    // Under it.
    g.fillStyle(0x0c0806, 0.35 + 0.45 * (1 - up)); g.fillRect(GAP.x, GAP.y - 4, GAP.w, GAP.h + 12);
    JAMB.forEach((j, i) => { const n = Math.floor((laid + (i ? 0 : 1)) / 2); for (let k = 0; k < n; k++) block(hi, j.x + (i ? 6 : -6), j.y + 26 - k * 27, 52, 34, 0xa89878); });
    // Eleven tons of somebody's gratitude.
    const y0 = GAP.y - 46 - lift, x0 = GAP.x + 5 + sh, w = GAP.w - 10, H = 128;
    g.fillStyle(INK, 1); g.fillRoundedRect(x0 - 4, y0 - 4, w + 8, H + 8, 4); g.fillStyle(0x877a66, 1); g.fillRect(x0, y0, w, H); g.fillStyle(0xb4a68c, 1); g.fillRect(x0, y0, w, 14); g.fillStyle(0x5c5142, 1); g.fillRect(x0, y0 + H - 12, w, 12);
    g.lineStyle(4, 0x645844, 1); g.strokeRect(x0 + 13, y0 + 23, w - 26, H - 46); g.fillStyle(0x8a2a1a, 1); g.fillCircle(600 + sh, y0 + 63, 26); g.fillStyle(0xd8b050, 1); g.fillCircle(600 + sh, y0 + 63, 21); g.fillStyle(0x6a4a18, 1); g.fillRect(597 + sh, y0 + 47, 6, 32); g.fillRect(584 + sh, y0 + 60, 32, 6); for (const q of [-66, 66]) { g.lineStyle(5, INK, 1); g.strokeCircle(600 + q + sh, y0 + 64, 13); g.lineStyle(3, 0x9a9690, 1); g.strokeCircle(600 + q + sh, y0 + 64, 12); }
    g.lineStyle(2, 0x4a4034, 0.8); g.lineBetween(x0 + 22, y0 + 96, x0 + 48, y0 + 74); g.lineBetween(x0 + 48, y0 + 74, x0 + 57, y0 + 92);
    if (up > 0.02 && up < 1 && !v.st.dn) for (let i = 0; i < 5; i++) dustFall(air, GAP.x + 20 + i * 40, GAP.y + 88, t + i * 0.3, 90, 0.7);
    if (v.st.dn) return;
    [...SHOULDER, ...UNDER].forEach((s, i) => { const q = i % 2, held = (q ? b : a) > 0, rest = v.v[8 + q] > 0, k = q ? tb : ta; if (i > 1 && (v.me.y < 420)) return; if (i < 2 && v.me.y > 420) return; ring(s.x, s.y + 8, 30, rest ? 0x8a7a70 : held ? (k > 0.7 ? 0xff7a4a : 0x8affb0) : 0xffd070); if (!held && !rest && up < 0.95) arrow(s.x, s.y - 62 + Math.sin(t * 4 + i) * 5, Math.PI / 2, 0xffd070); if (k > 0.05) bar(s.x, s.y + 34, 46, 1 - k, k > 0.7 ? 0xff7a4a : 0x8affb0); });
    v.th.forEach((q) => { if (q[2] === T_CARRIED) { block(hi, q[0], q[1] - 26, 48, 32, 0xb8a888); return; } block(g, q[0], q[1] + 10, 52, 36, 0xb8a888); if (!shut || v.me.y > 430) { ring(q[0], q[1] + 8, 38, 0xffd070); arrow(q[0], q[1] - 54 + Math.sin(t * 5 + q[0]) * 5, Math.PI / 2, 0xffd070); } });
    if (v.carrying(v.mySlot) >= 0) JAMB.forEach((j, i) => { hi.lineStyle(4, up > 0.88 ? 0x8affb0 : 0xffb060, 0.6 + 0.4 * Math.sin(t * 7)); hi.strokeEllipse(j.x, j.y + 14, 60, 30); arrow(j.x, j.y - 26 + Math.sin(t * 5 + i) * 5, Math.PI / 2, up > 0.88 ? 0x8affb0 : 0xffb060); });
  },
  onFx: (kind, [x, y]) => ({ ms: 700, paint: ({ hi }, k) => { const R = kind === 'slam' ? 190 : 70; for (let i = 0; i < 16; i++) { const a = i * 0.41, r = R * k; hi.fillStyle(i % 2 ? 0xd8c49a : 0xa89070, 0.55 * (1 - k)); hi.fillCircle(x + Math.cos(a) * r, y + 18 + Math.sin(a) * r * 0.35, 10 + k * 18); } } }),
};

/** The Sepulchre's gatehouse, from the inside: painted once. */
export function gateHall(g: G): void {
  const r = mulberry(42);
  g.fillStyle(0x0c0806, 1); g.fillRect(0, 0, 1200, 800); flags(g, 0, 60, 1200, 300, 0x6c6252, r); flags(g, 0, 420, 1200, 380, 0x7c705c, r, 118, 52);
  // A runner, once red, for a king who did not come back up it.
  for (const [y, h] of [[60, 292], [430, 370]] as const) { g.fillStyle(0x3a1410, 1); g.fillRect(548, y, 104, h); g.fillStyle(0x6e2a20, 1); g.fillRect(554, y, 92, h); g.fillStyle(0xb08a40, 0.8); g.fillRect(561, y, 4, h); g.fillRect(635, y, 4, h); for (let i = 0; i < 8; i++) { g.fillStyle(0x4a1c16, 0.6); g.fillEllipse(560 + r() * 80, y + r() * h, 24 + r() * 26, 10); } }
  // The wall between, and everyone who built it, carved into it at two-thirds size.
  for (const [x, w] of [[0, 500], [700, 500]] as const) {
    g.fillStyle(INK, 1); g.fillRect(x, 268, w, 172); g.fillStyle(0x978972, 1); g.fillRect(x, 272, w, 46); g.fillStyle(0xb8aa90, 1); g.fillRect(x, 272, w, 7); g.fillStyle(0x6e6250, 1); g.fillRect(x, 318, w, 114); g.fillStyle(0x4c4234, 1); g.fillRect(x, 420, w, 14);
    for (let i = 0; i * 74 < w - 20; i++) { const cx = x + 38 + i * 74; g.fillStyle(0x3c3428, 1); g.fillRoundedRect(cx - 25, 330, 50, 84, { tl: 25, tr: 25, bl: 0, br: 0 }); g.fillStyle(0x857862, 1); g.fillCircle(cx, 380, 20); g.fillStyle(0xa09278, 1); g.fillEllipse(cx - 5, 371, 20, 12); for (const q of [-7, 7]) { g.fillStyle(0x2a2218, 1); g.fillCircle(cx + q, 380, 4.5); } g.fillStyle(0x857862, 1); g.fillCircle(cx - 16, 404, 7); g.fillCircle(cx + 16, 404, 7); block(g, cx, 366, 40, 20, 0x988a72, false); }
    for (let i = 0; i < 9; i++) { const cx = x + r() * w; g.lineStyle(2, 0x241c14, 0.7); g.lineBetween(cx, 274, cx + (r() - 0.5) * 30, 300); }
  }
  for (const x of [482, 700]) { g.fillStyle(INK, 1); g.fillRect(x - 4, 244, 26, 200); g.fillStyle(0xc4b698, 1); g.fillRect(x, 248, 18, 188); g.fillStyle(0x9a8c70, 1); for (let y = 270; y < 430; y += 30) g.fillRect(x, y, 18, 3); }
  // Pillars, two of them no longer trying.
  for (const [x, y, h] of [[180, 190, 128], [1020, 700, 128], [180, 700, 64], [380, 180, 40]] as const) pillar(g, x, y, h, r);
  for (let i = 0; i < 26; i++) slabOf(g, 40 + r() * 1120, r() < 0.4 ? 90 + r() * 60 : 480 + r() * 290, 5 + r() * 9, i * 2.7, 0x857862, 0, 0.9);
  // The way out.
  g.fillStyle(INK, 1); g.fillRect(506, 716, 188, 90); for (let i = 0; i < 5; i++) { g.fillStyle(mixC(0xffd8a0, 0x7c705c, i / 5), 0.9); g.fillRect(514 + i * 5, 722 + i * 15, 172 - i * 10, 13); }
}
/** Solid parts of the hall. */
export const HALL_WALLS = [{ kind: 'rect' as const, x: 0, y: 300, w: 500, h: 130 }, { kind: 'rect' as const, x: 700, y: 300, w: 500, h: 130 }, { kind: 'circle' as const, x: 180, y: 180, r: 26 }, { kind: 'circle' as const, x: 1020, y: 690, r: 26 }, { kind: 'circle' as const, x: 180, y: 690, r: 26 }];
function pillar(g: G, x: number, y: number, h: number, r: () => number): void {
  g.fillStyle(0x0a0604, 0.45); g.fillEllipse(x + 8, y + 10, 92, 32); g.fillStyle(INK, 1); g.fillRoundedRect(x - 34, y - 8, 68, 24, 4); g.fillStyle(0x8e806a, 1); g.fillRoundedRect(x - 30, y - 4, 60, 16, 3); g.fillStyle(0xb0a288, 1); g.fillRect(x - 30, y - 4, 60, 4);
  g.fillStyle(INK, 1); g.fillRect(x - 25, y - h, 50, h - 4); for (let i = 0; i < 5; i++) { g.fillStyle([0x7a6e5a, 0x948670, 0xb0a288, 0x948670, 0x6a5e4c][i], 1); g.fillRect(x - 21 + i * 8.4, y - h + 3, 8.4, h - 9); }
  if (h > 100) { g.fillStyle(INK, 1); g.fillRoundedRect(x - 36, y - h - 18, 72, 22, 3); g.fillStyle(0xa89a80, 1); g.fillRoundedRect(x - 32, y - h - 14, 64, 14, 2); } else { for (let i = 0; i < 4; i++) { g.fillStyle(0xa89a80, 1); g.fillTriangle(x - 21 + i * 11, y - h + 4, x - 9 + i * 11, y - h + 4, x - 17 + i * 11 + r() * 6, y - h - 8 - r() * 9); } slabOf(g, x + 52, y + 22, 20, 4, STONE); slabOf(g, x - 50, y + 16, 14, 9, STONE); }
}
