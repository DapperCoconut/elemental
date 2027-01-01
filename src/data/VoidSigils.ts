import { isCheatMode, saveKey } from './Cheats';

/**
 * Void's sigils: the thirteen fish it can call, what each costs, and what each does. The one table the kit
 * (`VoidShoal`), the customize screen and the void shop (`ui/VoidShop.ts`) read. Also the save: which four are
 * equipped, which are bought, and the void crystals that buy them.
 */

export type FishKind =
  | 'snapper' | 'barracuda' | 'eel' | 'puffer' | 'jelly' | 'thrasher'
  | 'piranha' | 'icefish' | 'nurse' | 'lionfish' | 'whale' | 'porpoise' | 'frog';

export interface Sigil {
  id: FishKind;
  name: string;
  /** Remnant to call one. */
  cost: number;
  /** How much of the shoal's room it takes (`SHOAL_ROOM`). */
  room: number;
  role: string;
  /** What it does as a tower. */
  text: string;
  /** What it does once it is swimming, beyond hitting for `sea.dmg`. */
  charge: string;
  /** Its corrupted form (Return to Void). */
  dark: { name: string; text: string };
  /** Void crystals in the shop. Absent: everybody has it. */
  price?: number;
  /** Tower numbers: how far it sees, what it strips off a shot, and how often. */
  tower: { range: number; dmg: number; every: number };
  /** Primordial Sea numbers: health, what the bite deals, pixels a second. */
  sea: { hp: number; dmg: number; speed: number };
}

export const SIGIL_SLOTS = 4;
/** Room for this much at once. */
export const SHOAL_ROOM = 10;

export const SIGILS: Sigil[] = [
  {
    id: 'snapper', name: 'Snapper', cost: 8, room: 1, role: 'Cheap and steady',
    text: 'Spits a dark bubble at one shot at a time.', charge: 'A plain bite.',
    dark: { name: 'Hydra Snapper', text: 'Killed, it splits into two small ones that keep coming.' },
    tower: { range: 170, dmg: 4, every: 700 }, sea: { hp: 26, dmg: 18, speed: 62 },
  },
  {
    id: 'barracuda', name: 'Barracuda', cost: 14, room: 1, role: 'Bursts',
    text: 'Fires four bolts in a row, then takes a breath.', charge: 'Quicker than most.',
    dark: { name: 'Razor Barracuda', text: '70% faster, but with 40% less health.' },
    tower: { range: 200, dmg: 3, every: 1500 }, sea: { hp: 24, dmg: 24, speed: 80 },
  },
  {
    id: 'eel', name: 'Eel', cost: 20, room: 1, role: 'Sniper',
    text: 'Charges up and strikes one shot anywhere in the arena, very hard.', charge: 'Long and hard to stop.',
    dark: { name: 'Rift Eel', text: 'Every 2.4s it slips through the void and comes out 80px closer.' },
    tower: { range: 700, dmg: 18, every: 2300 }, sea: { hp: 34, dmg: 32, speed: 58 },
  },
  {
    id: 'puffer', name: 'Pufferfish', cost: 12, room: 1, role: 'Everything nearby',
    text: 'Inflates and hits every shot around it at once, and poisons them for 3 a second over 3s.', charge: 'Bursts in a small area and poisons for 3s.',
    dark: { name: 'Blight Puffer', text: 'Bursts when it is killed too, in the same area.' },
    tower: { range: 100, dmg: 3, every: 1500 }, sea: { hp: 36, dmg: 24, speed: 54 },
  },
  {
    id: 'jelly', name: 'Jellyfish', cost: 20, room: 1, role: 'Chain and stun',
    text: 'Lightning that jumps between up to four shots and stops each one for 0.7s.', charge: 'The sting almost stops the enemy for 1.2s.',
    dark: { name: 'Storm Jelly', text: 'Zaps one enemy shot out of the water near it every 1.6s.' },
    tower: { range: 190, dmg: 5, every: 1400 }, sea: { hp: 30, dmg: 26, speed: 56 },
  },
  {
    id: 'thrasher', name: 'Thrasher', cost: 60, room: 2, role: 'Shreds',
    text: 'A great shark that bites nine times a second.', charge: 'The biggest thing in the first six.',
    dark: { name: 'Frenzied Thrasher', text: 'The lower its health, the faster it swims, up to twice as fast.' },
    tower: { range: 150, dmg: 5, every: 110 }, sea: { hp: 95, dmg: 75, speed: 54 },
  },
  {
    id: 'piranha', name: 'Piranha', cost: 4, room: 0.5, role: 'Strength in numbers', price: 10,
    text: 'A quick, weak bite. Each other piranha out makes them all 25% stronger, up to three times over.', charge: 'Tiny, and fast.',
    dark: { name: 'Bone Piranha', text: 'Two come out of every one.' },
    tower: { range: 130, dmg: 1.5, every: 350 }, sea: { hp: 10, dmg: 8, speed: 88 },
  },
  {
    id: 'icefish', name: 'Icefish', cost: 14, room: 1, role: 'Freezes', price: 20,
    text: 'A slow shot that freezes an enemy shot in place for 2.5s.', charge: 'The bite chills the enemy for 2s.',
    dark: { name: 'Rime Wraith', text: 'A shell of ice takes the first hit for it.' },
    tower: { range: 210, dmg: 3, every: 1700 }, sea: { hp: 32, dmg: 22, speed: 56 },
  },
  {
    id: 'lionfish', name: 'Lionfish', cost: 16, room: 1, role: 'Lays barbs', price: 25,
    text: 'Drops up to five poison barbs. A shot that touches one loses 6 and is poisoned for 3 a second over 4s; the barb is used up.', charge: 'Poisons for 4s.',
    dark: { name: 'Plague Lionfish', text: 'Whoever strikes it is poisoned for 2s.' },
    tower: { range: 130, dmg: 6, every: 1700 }, sea: { hp: 34, dmg: 24, speed: 56 },
  },
  {
    id: 'nurse', name: 'Nurse Shark', cost: 30, room: 1, role: 'Heals the crystal', price: 30,
    text: 'Does not attack. Heals your crystal for 2 every 1.5s.', charge: 'Weak, but very hard to kill.',
    dark: { name: 'Leech Nurse', text: 'Heals every fish near it for 5 a second.' },
    tower: { range: 0, dmg: 0, every: 1500 }, sea: { hp: 90, dmg: 14, speed: 50 },
  },
  {
    id: 'frog', name: 'Frog', cost: 18, room: 1, role: 'Swallows shots whole', price: 30,
    text: 'Every 4s it eats one shot whole, however strong. You get twice the remnant for it.', charge: 'Comes in hops.',
    dark: { name: 'Maw Toad', text: 'Eats one enemy shot whole every 3s on the way.' },
    tower: { range: 150, dmg: 0, every: 4000 }, sea: { hp: 30, dmg: 20, speed: 60 },
  },
  {
    id: 'porpoise', name: 'Porpoise', cost: 26, room: 1, role: 'Wide splash', price: 40,
    text: 'A wave that hits every shot in a very large area.', charge: 'Splashes in a large area.',
    dark: { name: 'Drowned Porpoise', text: 'Dives for 1s out of every 2.4s. Nothing can hit it down there.' },
    tower: { range: 210, dmg: 7, every: 1500 }, sea: { hp: 36, dmg: 32, speed: 66 },
  },
  {
    id: 'whale', name: 'Whale', cost: 80, room: 2, role: 'Huge splash', price: 60,
    text: 'A crushing blast in a wide area.', charge: 'Slow, enormous, and it splashes.',
    dark: { name: 'Leviathan', text: 'Drags enemies within 170px toward it.' },
    tower: { range: 280, dmg: 22, every: 1700 }, sea: { hp: 170, dmg: 95, speed: 44 },
  },
];

const BY_ID = Object.fromEntries(SIGILS.map((s) => [s.id, s])) as Record<FishKind, Sigil>;
export const sigil = (id: FishKind): Sigil => BY_ID[id];
export const isFishKind = (id: unknown): id is FishKind => typeof id === 'string' && id in BY_ID;
/** The order they travel in online. Only ever add to the end of `SIGILS`. */
export const FISH_KINDS: FishKind[] = SIGILS.map((s) => s.id);
export const DEFAULT_SIGILS: FishKind[] = ['snapper', 'barracuda', 'jelly', 'thrasher'];

// ── The save ──────────────────────────────────────────────────────────────────

interface VoidRecord { crystals: number; owned: FishKind[]; equipped: FishKind[]; /** Crates won and not opened yet that have crystals in them: how many each. */ dark: number[] }
const BASE = 'elemental_void';

function load(): VoidRecord {
  let p: Partial<VoidRecord> = {};
  try { p = JSON.parse(localStorage.getItem(saveKey(BASE)) ?? '{}') as Partial<VoidRecord>; } catch { /* unreadable: start fresh */ }
  return {
    dark: (Array.isArray(p.dark) ? p.dark : []).filter((n) => Number.isFinite(n) && n > 0),
    crystals: Math.max(0, Math.floor(Number(p.crystals) || 0)),
    owned: (Array.isArray(p.owned) ? p.owned : []).filter(isFishKind),
    equipped: [...new Set((Array.isArray(p.equipped) ? p.equipped : DEFAULT_SIGILS).filter(isFishKind))].slice(0, SIGIL_SLOTS),
  };
}
function persist(r: VoidRecord): void {
  try { localStorage.setItem(saveKey(BASE), JSON.stringify(r)); } catch { /* storage full or blocked */ }
}

export const voidCrystals = (): number => (isCheatMode() ? 999 : load().crystals);
export function addVoidCrystals(n: number): void { if (n > 0) { const r = load(); r.crystals += Math.round(n); persist(r); } }

/** The next crate opened has this many crystals in it as well. */
export function addPendingCorruption(n: number): void { const r = load(); r.dark.push(n); persist(r); }
/** What the void has put in the crate being opened now, or 0. */
export function takeCorruption(): number { const r = load(), n = r.dark.shift() ?? 0; if (n) persist(r); return n; }

/** The first six are everybody's; the rest are bought. Cheat mode has them all. */
export const ownsSigil = (id: FishKind): boolean => sigil(id).price === undefined || isCheatMode() || load().owned.includes(id);

export function buySigil(id: FishKind): boolean {
  const price = sigil(id).price;
  if (price === undefined || ownsSigil(id)) return false;
  const r = load();
  if (r.crystals < price) return false;
  r.crystals -= price;
  r.owned.push(id);
  persist(r);
  return true;
}

/**
 * The four a fight is played with. A bought fish needs Void Market (E+) switched on; an empty slot is filled from
 * the free ones, so there are always four.
 */
export function equippedSigils(market: boolean): FishKind[] {
  const ok = load().equipped.filter((id) => sigil(id).price === undefined || (market && ownsSigil(id)));
  for (const id of [...DEFAULT_SIGILS, ...FISH_KINDS]) {
    if (ok.length >= SIGIL_SLOTS) break;
    if (sigil(id).price === undefined && !ok.includes(id)) ok.push(id);
  }
  return ok;
}

/** Put a sigil in a slot. One already in another slot changes places with what was there. */
export function equipSigil(slot: number, id: FishKind, market: boolean): void {
  if (slot < 0 || slot >= SIGIL_SLOTS || !ownsSigil(id)) return;
  const four = equippedSigils(market), at = four.indexOf(id);
  if (at >= 0) four[at] = four[slot];
  four[slot] = id;
  persist({ ...load(), equipped: four });
}
