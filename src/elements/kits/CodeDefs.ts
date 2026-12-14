/**
 * Code's tables: the click modifiers, the If[] blocks, the Codex stats and the Mod Editor's actions
 * and drawbacks. Pure data — `CodeKit` runs them, `CodeApps` lays them out.
 */

// ── Sizes and limits shared by the kit and the apps ─────────────────────────
export const TERM_W = 170;
export const TERM_H = 110;
export const APP_W = 280;
export const APP_H = 190;
export const IF_MAX = 3;
export const CODEX_STEP = 0.2;
export const CODEX_CHANGES = 5;
export const EDIT_MS = 30000;

// ── Click modifiers ──────────────────────────────────────────────────────────
export const MODIFIERS = ['FRAGMENTING', 'CODE_LOOP', 'BAD_PROCESSING', 'DUPE_GLITCH', 'STRING_SPLICER'] as const;
export const MOD_NAMES = ['Fragmenting', 'Code Loop', 'Bad Processing', 'Dupe Glitch', 'String Splicer'];
export const MOD = { frag: 0, loop: 1, bad: 2, dupe: 3, splice: 4 };

// ── If[] ─────────────────────────────────────────────────────────────────────
export type TriggerId = 'hurt' | 'hit' | 'cast' | 'near' | 'low' | 'tick' | 'meUnder' | 'foeUnder';
export type EffectId = 'blast' | 'heal' | 'shield' | 'haste' | 'slow' | 'pulse' | 'move' | 'knock' | 'cool' | 'cycle';

export interface BlockDef<T> { id: T; code: string; name: string; color: number }

export const TRIGGERS: BlockDef<TriggerId>[] = [
  { id: 'hurt', code: 'hurt', name: 'I get hurt', color: 0xffb02e },
  { id: 'hit', code: 'blast.hit', name: 'my blast hits', color: 0xffb02e },
  { id: 'cast', code: 'foe.cast', name: 'enemy casts', color: 0xffb02e },
  { id: 'near', code: 'foe.near', name: 'enemy is close', color: 0xffb02e },
  { id: 'low', code: 'hp<50%', name: 'I\'m below 50%', color: 0xffb02e },
  { id: 'tick', code: 'every(4s)', name: 'every 4 seconds', color: 0xffb02e },
  { id: 'meUnder', code: 'me.under', name: 'I\'m under it', color: 0xffb02e },
  { id: 'foeUnder', code: 'foe.under', name: 'enemy under it', color: 0xffb02e },
];

export const EFFECTS: BlockDef<EffectId>[] = [
  { id: 'blast', code: 'blast()', name: 'Code Blast', color: 0x4c97ff },
  { id: 'heal', code: 'heal(8)', name: 'Heal 8', color: 0x59c059 },
  { id: 'shield', code: 'shield(20)', name: 'Shield 20', color: 0x59c059 },
  { id: 'haste', code: 'speed(+30%)', name: 'Speed +30%', color: 0x9966ff },
  { id: 'slow', code: 'foe.slow(30%)', name: 'Slow enemy', color: 0x9966ff },
  { id: 'pulse', code: 'term.pulse()', name: 'Terminal pulse', color: 0xff6680 },
  { id: 'move', code: 'term.goto(foe)', name: 'Terminal → enemy', color: 0xff6680 },
  { id: 'knock', code: 'foe.push()', name: 'Knock back', color: 0x4c97ff },
  { id: 'cool', code: 'cd -= 1s', name: 'Cooldowns −1s', color: 0xcf63cf },
  { id: 'cycle', code: 'mod.next()', name: 'Next modifier', color: 0xcf63cf },
];

export const TRIGGER_IDS = TRIGGERS.map((t) => t.id);
export const EFFECT_IDS = EFFECTS.map((e) => e.id);
export const triggerDef = (id: TriggerId): BlockDef<TriggerId> => TRIGGERS.find((t) => t.id === id)!;
export const effectDef = (id: EffectId): BlockDef<EffectId> => EFFECTS.find((e) => e.id === id)!;

// ── Codex ────────────────────────────────────────────────────────────────────
export type StatId = 'dmg' | 'cd' | 'spd' | 'size';
export const STATS: { id: StatId; name: string }[] = [
  { id: 'dmg', name: 'Damage' },
  { id: 'cd', name: 'Cooldown' },
  { id: 'spd', name: 'Speed' },
  { id: 'size', name: 'Size' },
];

// ── Mod Editor ───────────────────────────────────────────────────────────────
export type ActionId =
  | 'lance' | 'fork' | 'wall' | 'heal' | 'blink' | 'overclock'
  | 'null' | 'shield' | 'bounce' | 'leak' | 'grapple' | 'recompile';
export type DrawbackId =
  | 'windup' | 'selfhit' | 'slowcd' | 'reverse' | 'random' | 'fizzle'
  | 'terminal' | 'selfslow' | 'drain' | 'feed' | 'still';

export interface ActionDef { id: ActionId; name: string; code: string; desc: string; cd: number; color: number }
export interface DrawbackDef { id: DrawbackId; name: string; code: string; desc: string }

export const ACTIONS: ActionDef[] = [
  { id: 'lance', name: 'Code Lance', code: 'lance()', desc: 'A piercing beam: 45 damage.', cd: 6000, color: 0x4ee6ff },
  { id: 'fork', name: 'Fork Bomb', code: 'fork(3)', desc: 'Three homing shots, 18 each.', cd: 7000, color: 0xc77dff },
  { id: 'wall', name: 'Firewall', code: 'firewall()', desc: 'A wall that blocks shots for 4s.', cd: 9000, color: 0xff7a3d },
  { id: 'heal', name: 'Heap Heal', code: 'heap.heal(35)', desc: 'Heal 35 over 3s.', cd: 10000, color: 0x59c059 },
  { id: 'blink', name: 'Teleport', code: 'tp(cursor)', desc: 'Blink to where you aim.', cd: 6000, color: 0x4ee6ff },
  { id: 'overclock', name: 'Overclock', code: 'overclock()', desc: '+40% speed and damage for 4s.', cd: 12000, color: 0xffc23d },
  { id: 'null', name: 'Null Field', code: 'null.field()', desc: '30 damage around the aim, silences 1s.', cd: 9000, color: 0xa0a0ff },
  { id: 'shield', name: 'Stack Shield', code: 'stack.push(40)', desc: 'A 40 HP shield.', cd: 10000, color: 0x59c059 },
  { id: 'bounce', name: 'Bounce Blast', code: 'bounce(3)', desc: 'A shot that ricochets 3 times: 25.', cd: 5000, color: 0x22ff66 },
  { id: 'leak', name: 'Memory Leak', code: 'leak(foe)', desc: 'Drain 6 per second for 5s.', cd: 8000, color: 0xff3344 },
  { id: 'grapple', name: 'Grapple', code: 'grapple(foe)', desc: 'Pull yourself to the enemy.', cd: 8000, color: 0xffc23d },
  { id: 'recompile', name: 'Recompile', code: 'recompile()', desc: 'Reset your other cooldowns.', cd: 16000, color: 0xcf63cf },
];

export const DRAWBACKS: DrawbackDef[] = [
  { id: 'windup', name: '2s windup', code: 'sleep(2000)', desc: 'Stand still for 2s before it goes off.' },
  { id: 'selfhit', name: 'Hurts you 15', code: 'self.hp -= 15', desc: 'Casting it hurts you for 15.' },
  { id: 'slowcd', name: '14s cooldown', code: 'cd = max(cd,14s)', desc: 'Its cooldown is at least 14s.' },
  { id: 'reverse', name: 'Reversed controls', code: 'input *= -1', desc: 'Your movement is reversed for 2s.' },
  { id: 'random', name: 'Random aim', code: 'aim = rand()', desc: 'It goes off at a random angle.' },
  { id: 'fizzle', name: '35% fizzle', code: 'if(rand()<.35) return', desc: '35% of casts do nothing (cooldown spent).' },
  { id: 'terminal', name: 'Summon terminal', code: 'term.goto(self)', desc: 'The Code user\'s terminal jumps onto you.' },
  { id: 'selfslow', name: 'Slows you 50%', code: 'self.speed *= .5', desc: 'You are 50% slower for 3s.' },
  { id: 'drain', name: 'Costs 20% HP', code: 'self.hp *= .8', desc: 'Costs 20% of your health (shield first).' },
  { id: 'feed', name: 'Feeds their ult', code: 'code.ult += 15', desc: 'The Code user gains 15 ultimate charge.' },
  { id: 'still', name: 'Can\'t move & cast', code: 'if(moving) return', desc: 'Refused while you are moving.' },
];

export const MAX_DRAWBACKS = 2;
export const SLOW_CD_FLOOR = 14000;

export interface ModDef { action: ActionId; drawbacks: DrawbackId[] }
export type ModSlot = 'e' | 'r' | 'f';
export const MOD_SLOTS: ModSlot[] = ['e', 'r', 'f'];
export type ModSlots = Record<ModSlot, ModDef | null>;

export const actionDef = (id: ActionId): ActionDef => ACTIONS.find((a) => a.id === id)!;
export const drawbackDef = (id: DrawbackId): DrawbackDef => DRAWBACKS.find((d) => d.id === id)!;

/** A mod's cooldown: the action's own, stretched by the 14s drawback. */
export function modCooldown(m: ModDef): number {
  const base = actionDef(m.action).cd;
  return m.drawbacks.includes('slowcd') ? Math.max(base, SLOW_CD_FLOOR) : base;
}

/** `a.d.d,a.d,-` — action index then drawback indices, per slot E/R/F, for the online relay. */
export function encodeMods(slots: ModSlots): string {
  return MOD_SLOTS.map((k) => {
    const m = slots[k];
    if (!m) return '-';
    return [ACTIONS.findIndex((a) => a.id === m.action), ...m.drawbacks.map((d) => DRAWBACKS.findIndex((x) => x.id === d))].join('.');
  }).join(',');
}

export function decodeMods(s: string): ModSlots {
  const parts = s.split(',');
  const out: ModSlots = { e: null, r: null, f: null };
  MOD_SLOTS.forEach((k, i) => {
    const p = parts[i];
    if (!p || p === '-') return;
    const [a, ...d] = p.split('.').map((n) => Number(n));
    const act = ACTIONS[a];
    if (!act) return;
    out[k] = { action: act.id, drawbacks: d.map((n) => DRAWBACKS[n]?.id).filter((x): x is DrawbackId => !!x).slice(0, MAX_DRAWBACKS) };
  });
  return out;
}

/** A bot's mod: any action, one or two random drawbacks. */
export function randomMod(rng: () => number = Math.random): ModDef {
  const action = ACTIONS[Math.floor(rng() * ACTIONS.length)].id;
  const pool = DRAWBACKS.map((d) => d.id);
  const n = rng() < 0.5 ? 1 : 2;
  const drawbacks: DrawbackId[] = [];
  while (drawbacks.length < n) {
    const d = pool[Math.floor(rng() * pool.length)];
    if (!drawbacks.includes(d)) drawbacks.push(d);
  }
  return { action, drawbacks };
}
