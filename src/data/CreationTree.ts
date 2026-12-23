import { saveKey } from './Cheats';
import { isProgressLocked } from './ProgressLock';

/**
 * Creation (revamped 2026-12-19): the items, the crafting recipes and the knowledge tree, plus the
 * Journal save. The tree is persistent: points are banked by Eureka (Q) and spent in the Journal,
 * in a match (Craft menu → Journal) or from the element panel. Discovered recipes are saved too.
 *
 * Everything else about the element lives in `elements/kits/CreationKit.ts`.
 */

// ── Items ───────────────────────────────────────────────────────────────────

export type CreationItemId =
  | 'gear' | 'saw' | 'wire' | 'heart' | 'nexus'
  | 'bomb' | 'chainsaw' | 'zapper' | 'launcher' | 'shrapnel' | 'chargedSaw'
  | 'sawBot' | 'teslaBot' | 'bombBots' | 'gearSnake' | 'drill' | 'shockBomb' | 'overclock';

export type CreationItemKind = 'material' | 'throw' | 'weapon' | 'summon' | 'buff';

export interface CreationItemDef {
  id: CreationItemId;
  name: string;
  kind: CreationItemKind;
  color: number;
  /** One line, for the hotbar tooltip, the Craft menu and the Journal. */
  blurb: string;
}

export const CREATION_ITEMS: Record<CreationItemId, CreationItemDef> = {
  gear:       { id: 'gear', name: 'Gear', kind: 'material', color: 0x55aaff, blurb: 'Use: your crown gear spins up, so you move faster and charge faster for a few seconds.' },
  saw:        { id: 'saw', name: 'Saw', kind: 'material', color: 0xccccdd, blurb: 'Use: a saw flies to the cursor and shreds there for a few seconds, then comes back.' },
  wire:       { id: 'wire', name: 'Wire', kind: 'material', color: 0xffcc33, blurb: 'Use: a barrage of erratic sparks.' },
  heart:      { id: 'heart', name: 'Cog-Heart', kind: 'material', color: 0xff5566, blurb: 'Use: a cog bug buzzes around you and rams the first enemy that comes close, exploding.' },
  nexus:      { id: 'nexus', name: 'Nexus', kind: 'material', color: 0xbb66ff, blurb: 'Add it to a craft and the craft yields twice as many items.' },
  bomb:       { id: 'bomb', name: 'Cog Bomb', kind: 'throw', color: 0xee8833, blurb: 'Thrown at the cursor. The further it flies, the bigger and harder the blast.' },
  chainsaw:   { id: 'chainsaw', name: 'Chainsaw', kind: 'weapon', color: 0xdd4422, blurb: 'Replaces your click: melee shredding. Charge it for a longer shred and a speed boost.' },
  zapper:     { id: 'zapper', name: 'Zapper', kind: 'weapon', color: 0x66ddff, blurb: 'Replaces your click: mid-range bursts of electricity that chain between foes. Charge for more shots.' },
  launcher:   { id: 'launcher', name: 'Bomb Launcher', kind: 'weapon', color: 0xcc6622, blurb: 'Replaces your click: long-range bombs. Charge for a faster, bigger, harder bomb.' },
  shrapnel:   { id: 'shrapnel', name: 'Shrapnel Bomb', kind: 'throw', color: 0xaa8866, blurb: 'Thrown at the cursor: explodes and flings 6 saws out in a ring.' },
  chargedSaw: { id: 'chargedSaw', name: 'Charged Saw', kind: 'throw', color: 0x88eeff, blurb: 'A saw crackling with electricity: it shreds much faster.' },
  sawBot:     { id: 'sawBot', name: 'Saw Bot', kind: 'summon', color: 0xdd8844, blurb: 'A wind-up toy robot with two sawblades. It stops when its spring runs down.' },
  teslaBot:   { id: 'teslaBot', name: 'Tesla Bot', kind: 'summon', color: 0x66aaff, blurb: 'A wind-up toy robot with a tesla coil that blasts lightning around it.' },
  bombBots:   { id: 'bombBots', name: 'Bomb Bots', kind: 'summon', color: 0xff8844, blurb: 'Three small, fast toy robots that run at the enemy and blow up.' },
  gearSnake:  { id: 'gearSnake', name: 'Gear Snake', kind: 'throw', color: 0xffaa44, blurb: 'A snake of gears that bounces around the arena like a DVD logo, shredding whoever it hits.' },
  drill:      { id: 'drill', name: 'Drill', kind: 'summon', color: 0x998877, blurb: 'Set down a drill: every 5s it digs up a random crafting material.' },
  shockBomb:  { id: 'shockBomb', name: 'Shock Bomb', kind: 'throw', color: 0x55ccff, blurb: 'Thrown at the cursor: explodes and leaves a damaging electric field.' },
  overclock:  { id: 'overclock', name: 'Overclock', kind: 'buff', color: 0xffee55, blurb: 'For 8s every click charges instantly.' },
};

export const CREATION_MATERIALS: CreationItemId[] = ['gear', 'saw', 'wire'];

// ── Recipes ─────────────────────────────────────────────────────────────────

export interface CreationRecipe {
  /** Also the id of the item it makes. */
  out: CreationItemId;
  inputs: Partial<Record<CreationItemId, number>>;
}

/**
 * The spec gave "Wire + gear" twice (Bomb, and the Drill). The Drill takes 2 gears + 1 wire
 * instead, so every recipe is unique.
 */
export const CREATION_RECIPES: CreationRecipe[] = [
  { out: 'bomb', inputs: { wire: 1, gear: 1 } },
  { out: 'chainsaw', inputs: { saw: 2, gear: 1 } },
  { out: 'zapper', inputs: { wire: 2, gear: 1 } },
  { out: 'launcher', inputs: { bomb: 2, gear: 1 } },
  { out: 'shrapnel', inputs: { bomb: 1, saw: 1 } },
  { out: 'chargedSaw', inputs: { wire: 1, saw: 1 } },
  { out: 'sawBot', inputs: { heart: 1, saw: 1 } },
  { out: 'teslaBot', inputs: { heart: 1, wire: 1 } },
  { out: 'bombBots', inputs: { heart: 1, bomb: 1 } },
  { out: 'gearSnake', inputs: { gear: 3 } },
  { out: 'drill', inputs: { gear: 2, wire: 1 } },
  { out: 'shockBomb', inputs: { wire: 1, bomb: 1 } },
  { out: 'overclock', inputs: { wire: 3 } },
];

export function recipeFor(out: CreationItemId): CreationRecipe | undefined {
  return CREATION_RECIPES.find((r) => r.out === out);
}

/** "2 Saw + Gear". */
export function recipeText(r: CreationRecipe): string {
  return Object.entries(r.inputs)
    .map(([id, n]) => `${(n ?? 0) > 1 ? `${n} ` : ''}${CREATION_ITEMS[id as CreationItemId].name}`)
    .join(' + ');
}

/** Can a multiset of held items pay for `r`? */
export function canPay(held: CreationItemId[], r: CreationRecipe): boolean {
  for (const [id, n] of Object.entries(r.inputs)) {
    if (held.filter((h) => h === id).length < (n ?? 0)) return false;
  }
  return true;
}

// ── Knowledge tree ──────────────────────────────────────────────────────────

export type CreationNodeId =
  | 'c1'
  | 'ch1' | 'ch2' | 'ch3' | 'ch4'
  | 'rk1' | 'rk2' | 'rk3' | 'rk4' | 'rk5'
  | 'ex1' | 'ex2' | 'ex3' | 'ex4' | 'ex5'
  | 'en1' | 'en2' | 'en3' | 'en4' | 'en5' | 'en6' | 'en7' | 'en8' | 'en9' | 'en10' | 'en11' | 'en12' | 'en13' | 'en14'
  | 'rs1' | 'rs2' | 'rs3' | 'rs4' | 'rs5' | 'rs6' | 'rs7' | 'rs8' | 'rs9' | 'rs10' | 'rs11' | 'rs12' | 'rs13' | 'rs14' | 'rs15';

export interface CreationNode {
  id: CreationNodeId;
  name: string;
  desc: string;
  parent: CreationNodeId | null;
  cost: number;
  /** The branch it belongs to, for colour. */
  branch: 'core' | 'charge' | 'rocket' | 'exo' | 'enhance' | 'resource';
}

export const CREATION_NODES: CreationNode[] = [
  { id: 'c1', name: 'Creativity', desc: 'Every Creation cooldown is 8% shorter.', parent: null, cost: 1, branch: 'core' },

  { id: 'ch1', name: 'Faster Charge', desc: 'Charging (your click and crafted weapons) is 25% faster.', parent: 'c1', cost: 1, branch: 'charge' },
  { id: 'ch2', name: 'Even Faster Charge', desc: 'Charging is faster still (45% faster in all).', parent: 'ch1', cost: 2, branch: 'charge' },
  { id: 'ch3', name: 'Extra Charge', desc: 'Charges can go one tier higher, for a stronger effect.', parent: 'ch1', cost: 2, branch: 'charge' },
  { id: 'ch4', name: 'Brutal Charge', desc: 'Charging is 80% slower, but every charged attack hits 60% harder.', parent: 'ch3', cost: 3, branch: 'charge' },

  { id: 'rk1', name: 'Blast Rockets', desc: 'Your click\'s rockets explode where they hit, hurting everyone nearby.', parent: 'c1', cost: 1, branch: 'rocket' },
  { id: 'rk2', name: 'Barrage Rockets', desc: 'Rockets go up into the air and come down on the cursor like the Enhancements barrage. The Zapper strikes from the sky and the Launcher lobs too.', parent: 'rk1', cost: 4, branch: 'rocket' },
  { id: 'rk3', name: 'Heavy Rockets', desc: 'Click rockets deal 50% more damage.', parent: 'rk1', cost: 2, branch: 'rocket' },
  { id: 'rk4', name: 'Orbiting Rockets', desc: 'Now and then a rocket circles you for a few seconds, hurting enemies it touches.', parent: 'rk1', cost: 2, branch: 'rocket' },
  { id: 'rk5', name: 'Lone Rocket', desc: 'Your click fires one rocket with no charging, but it is much stronger. Crafted weapons fire at full charge instantly, and the Zapper fires one big bolt.', parent: 'rk3', cost: 3, branch: 'rocket' },

  { id: 'ex1', name: 'Exoskeleton', desc: 'Take 10% less damage from everything.', parent: 'c1', cost: 1, branch: 'exo' },
  { id: 'ex2', name: 'Servo Strength', desc: 'Deal 15% more damage with every attack.', parent: 'ex1', cost: 2, branch: 'exo' },
  { id: 'ex3', name: 'Plated Frame', desc: 'Take 10% less damage again (20% in all).', parent: 'ex1', cost: 2, branch: 'exo' },
  { id: 'ex4', name: 'Leg Servos', desc: 'Move 15% faster.', parent: 'ex1', cost: 2, branch: 'exo' },
  { id: 'ex5', name: 'Capacitor', desc: 'Gain ultimate points 20% faster.', parent: 'ex1', cost: 2, branch: 'exo' },

  { id: 'en1', name: 'Faster Equip', desc: 'Enhancements builds up faster (3.5s).', parent: 'c1', cost: 1, branch: 'enhance' },
  { id: 'en2', name: 'Gear Up', desc: 'Enhancements builds faster still (2s) and has a 30% shorter cooldown.', parent: 'en1', cost: 2, branch: 'enhance' },
  { id: 'en3', name: 'Energized', desc: 'While enhanced you move 20% faster.', parent: 'en2', cost: 2, branch: 'enhance' },
  { id: 'en4', name: 'Overcharged', desc: 'While enhanced: 45% faster movement, 25% shorter cooldowns and faster attacks — but you take 25% more damage.', parent: 'en3', cost: 3, branch: 'enhance' },
  { id: 'en5', name: 'Hard Shell', desc: 'Enhancements gives 75 cog health.', parent: 'en1', cost: 2, branch: 'enhance' },
  { id: 'en6', name: 'Tank', desc: 'Enhancements gives 125 cog health, but slows you down 15%.', parent: 'en5', cost: 3, branch: 'enhance' },
  { id: 'en7', name: 'Projectile Defense', desc: 'While enhanced, a forcefield blocks 3 projectiles, then recharges for 10s.', parent: 'en5', cost: 2, branch: 'enhance' },
  { id: 'en8', name: 'Enhanced Systems', desc: 'The forcefield turns red: it recharges twice as fast and repulses enemies who get close, hurting and knocking them back.', parent: 'en7', cost: 3, branch: 'enhance' },
  { id: 'en9', name: 'Artillery', desc: 'Barrages fire more rockets (6 instead of 4).', parent: 'en1', cost: 2, branch: 'enhance' },
  { id: 'en10', name: 'Rapid Fire', desc: 'Barrages fire more often.', parent: 'en9', cost: 2, branch: 'enhance' },
  { id: 'en11', name: 'Ordnance', desc: 'Barrage missiles deal more damage and have a larger blast.', parent: 'en9', cost: 2, branch: 'enhance' },
  { id: 'en12', name: 'Orbital Strike', desc: 'Instead of rockets, lasers beam down: great damage, and they leave electric fields.', parent: 'en11', cost: 4, branch: 'enhance' },
  { id: 'en13', name: 'Jet Boosters', desc: 'While enhanced, dodging fires jet boosters and flies you much farther. Hold Space to keep flying.', parent: 'en1', cost: 2, branch: 'enhance' },
  { id: 'en14', name: 'Afterburners', desc: 'Stronger boosters, and ramming enemies at speed hurts them.', parent: 'en13', cost: 3, branch: 'enhance' },

  { id: 'rs1', name: 'Resourceful', desc: 'Scavenge (E) finds 1 more random material.', parent: 'c1', cost: 1, branch: 'resource' },
  { id: 'rs2', name: 'Recycle', desc: 'Using a crafted item has a 33% chance not to use it up.', parent: 'rs1', cost: 2, branch: 'resource' },
  { id: 'rs3', name: 'Super-Recycle', desc: 'The Recycle chance rises to 50%.', parent: 'rs2', cost: 3, branch: 'resource' },
  { id: 'rs4', name: 'Prime Nexus', desc: 'A Nexus triples a craft instead of doubling it.', parent: 'rs2', cost: 4, branch: 'resource' },
  { id: 'rs5', name: 'Deep Thought', desc: 'Eureka (Q) gives 2 knowledge points.', parent: 'rs2', cost: 3, branch: 'resource' },
  { id: 'rs6', name: 'Treasure Hunter', desc: 'Scavenge finds 1 more item, and can turn up Cog Bombs.', parent: 'rs1', cost: 2, branch: 'resource' },
  { id: 'rs7', name: 'Excavator', desc: 'Scavenge deals much more damage over a larger area.', parent: 'rs1', cost: 2, branch: 'resource' },
  { id: 'rs8', name: 'Frenzied Search', desc: 'While scavenging you move 50% faster instead of slower, and it lasts 50% longer.', parent: 'rs7', cost: 2, branch: 'resource' },
  { id: 'rs9', name: 'Sharpened Crafts', desc: 'Crafted items deal 20% more damage.', parent: 'rs1', cost: 2, branch: 'resource' },
  { id: 'rs10', name: 'Masterwork', desc: 'Crafted items deal 20% more damage again.', parent: 'rs9', cost: 3, branch: 'resource' },
  { id: 'rs11', name: 'Wide Blast', desc: 'Crafted items\' blasts and fields have twice the radius.', parent: 'rs9', cost: 3, branch: 'resource' },
  { id: 'rs12', name: 'Long Wind-up', desc: 'Crafted bots last twice as long.', parent: 'rs9', cost: 2, branch: 'resource' },
  { id: 'rs13', name: 'Elite Bots', desc: 'Crafted bots are elite: bigger, faster and harder-hitting.', parent: 'rs12', cost: 3, branch: 'resource' },
  { id: 'rs14', name: 'Scrap Shrapnel', desc: 'Crafted items burst into scrap shrapnel when they go off.', parent: 'rs9', cost: 2, branch: 'resource' },
  { id: 'rs15', name: 'Arsenal', desc: 'Crafted click weapons are 30% stronger.', parent: 'rs10', cost: 3, branch: 'resource' },
];

export const CREATION_NODE_BY_ID = new Map<CreationNodeId, CreationNode>(CREATION_NODES.map((n) => [n.id, n]));

export function isCreationNodeId(s: string): s is CreationNodeId {
  return CREATION_NODE_BY_ID.has(s as CreationNodeId);
}

// ── Save ────────────────────────────────────────────────────────────────────

const STORAGE_BASE = 'elemental_creation_journal_v1';

interface JournalSave {
  points: number;
  nodes: CreationNodeId[];
  found: CreationItemId[];
}

function load(): JournalSave {
  try {
    const raw = localStorage.getItem(saveKey(STORAGE_BASE));
    if (raw) {
      const d = JSON.parse(raw) as Partial<JournalSave>;
      return {
        points: Math.max(0, Math.floor(d.points ?? 0)),
        nodes: (d.nodes ?? []).filter(isCreationNodeId),
        found: (d.found ?? []).filter((f): f is CreationItemId => f in CREATION_ITEMS),
      };
    }
  } catch { /* fall through */ }
  return { points: 0, nodes: [], found: [] };
}

function save(d: JournalSave): void {
  try { localStorage.setItem(saveKey(STORAGE_BASE), JSON.stringify(d)); } catch { /* full or blocked */ }
}

export function getKnowledgePoints(): number { return load().points; }
export function getOwnedNodes(): Set<CreationNodeId> { return new Set(load().nodes); }
export function getFoundRecipes(): Set<CreationItemId> { return new Set(load().found); }

/** Eureka's payout. Practice fights bank nothing. */
export function addKnowledgePoints(n: number): void {
  if (isProgressLocked() || n <= 0) return;
  const d = load();
  d.points += n;
  save(d);
}

/** The first time a recipe is crafted it goes in the Journal. Returns true if it was new. */
export function recordRecipeFound(out: CreationItemId): boolean {
  if (isProgressLocked()) return false;
  const d = load();
  if (d.found.includes(out)) return false;
  d.found.push(out);
  save(d);
  return true;
}

export type NodeState = 'owned' | 'available' | 'locked';

export function nodeState(id: CreationNodeId, owned: Set<CreationNodeId>): NodeState {
  if (owned.has(id)) return 'owned';
  const n = CREATION_NODE_BY_ID.get(id);
  if (!n) return 'locked';
  return !n.parent || owned.has(n.parent) ? 'available' : 'locked';
}

/** Spend points on a node. Returns true if it was bought. */
export function buyNode(id: CreationNodeId): boolean {
  const d = load();
  const owned = new Set(d.nodes);
  const n = CREATION_NODE_BY_ID.get(id);
  if (!n || nodeState(id, owned) !== 'available' || d.points < n.cost) return false;
  d.points -= n.cost;
  d.nodes.push(id);
  save(d);
  return true;
}

/**
 * A bot's tree: the first N nodes of a fixed order, N growing with difficulty (0–4). Every node
 * comes after its parent in the order, so any prefix is a legal tree.
 */
const BOT_ORDER: CreationNodeId[] = [
  'c1', 'rs1', 'en1', 'ex1', 'rk1', 'en5', 'rs9', 'en9', 'ch1', 'rs6', 'rk3', 'en7', 'rs12', 'ex2', 'en2',
  'rs2', 'en11', 'ch3', 'en13', 'rs13', 'ex3', 'en3', 'rk4', 'rs7', 'en8', 'rs10', 'en10', 'rs11', 'en12', 'rs15',
];

export function botNodes(level: number): Set<CreationNodeId> {
  const n = [3, 7, 12, 19, 30][Math.max(0, Math.min(4, Math.round(level)))];
  return new Set(BOT_ORDER.slice(0, n));
}
