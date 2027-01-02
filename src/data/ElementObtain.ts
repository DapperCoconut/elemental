import { CRATES } from '../potions/Crates';
import { SALES_FOR_ECONOMY } from '../hub/HubSave';
import { SEASON_DAYS, SEEDS } from '../hub/HubGarden';
import { SINS } from '../isles/sea/Runes';
import { ALL_LINES } from '../quests/QuestData';
import { TRAITOR_PRIZE, VOID_PRIZE } from '../voidboss/VoidRewards';
import { ABSTRACT_COMBINED_ELEMENTS, ABSTRACT_ELEMENT_UNLOCK_MAP, findElementDef, MINE_ELEMENTS } from './ElementRoster';
import { RECIPES } from './Recipes';
import { UNSTABLE_RECIPES } from './UnstableRecipes';

const named = (id: string): string => findElementDef(id)?.name ?? id;
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** The ones no table gives out: each is a single line of code somewhere. */
const ONE_OFFS: Record<string, string> = {
  justice: 'Use the Forbidden Key on Venom\'s trapdoor (Quest Board), win, and kill it.',
  dream: 'Use the Forbidden Key on Venom\'s trapdoor (Quest Board), win, and spare it.',
  astra: 'Beat the Obsidian King in the campaign.',
  quantum: 'Climb Mount Kiri, behind the crack on the title screen, and beat the one at the top.',
  immortality: 'Beat the Obsidian King in the Fall, the campaign\'s hard mode.',
  passion: 'Beat the final boss of a Legend.',
  miracle: 'One in five Legend Treasure Crates holds it.',
  economy: `Earn ${SALES_FOR_ECONOMY.toLocaleString('en-US')} shards by selling in the Hub.`,
  adrenaline: 'Be the best player of a football match your team wins, on the pitch in the Hub. Bring the Adrenaline Shard to the Hub\'s shrine.',
  glass: 'Beat the secret boss behind the climb in the Dunesea Court, on the campaign\'s Earth isle. Bring the Glass Shard to the Hub\'s shrine.',
  code: 'Mend the broken computer in the Hush Court, on the campaign\'s Sound isle, and beat what lives in it. Bring the Code Shard to the Hub\'s shrine.',
  wax: 'Bees sometimes leave a Wax Shard in a plant in the Hub\'s garden. Bring it to the Hub\'s shrine.',
};

/**
 * How to get an element, in a sentence or two for the character select. Read out of the tables that give the elements
 * away wherever there is one, so moving an element to another quest, crate or recipe moves this with it.
 */
export function howToGet(id: string): string {
  if (ONE_OFFS[id]) return ONE_OFFS[id];

  const fused = RECIPES.find((r) => r.result === id);
  if (fused) {
    const [a, b] = fused.ingredients.map(named);
    return `Fuse ${a} and ${b} in the Lab.${ABSTRACT_COMBINED_ELEMENTS.some((e) => e.id === id) ? ' The Lab must be level 1.' : ''}`;
  }

  const legend = ABSTRACT_ELEMENT_UNLOCK_MAP[id];
  if (legend) return `Clear the first map of a Legend as ${named(legend)}.`;

  const unstable = UNSTABLE_RECIPES.find((r) => r.result === id);
  if (unstable) {
    const [a, b] = unstable.bases.map(named);
    return `Forge ${a}, ${b} and any abstract element in the Disgraced Lab, then beat all three at once. Beating Venom, under the trapdoor on the Quest Board, opens that lab.`;
  }

  for (const g of ALL_LINES) {
    const n = g.quests.findIndex((q) => q.reward.element === id);
    if (n >= 0) return `Finish ${g.name}'s quest "${g.quests[n].name}" (${n + 1} of ${g.quests.length}) on the Quest Board.`;
  }

  if (MINE_ELEMENTS.some((e) => e.id === id)) return `Find a ${named(id)} Shard in a dungeon of the Hub's mine, or buy one from a stall. Bring it to the Hub's shrine.`;

  const sin = SINS.find((s) => s.element === id);
  if (sin) return `Wake the ${sin.name} in the Seas of Oblivion with potions, and kill the worm under it.`;

  const crate = Object.values(CRATES).find((c) => c.element === id);
  if (crate) return `Escape ${crate.name.replace(/ Vile Crate$/, '')} in Invasion and open the ${crate.name} you get for it.`;

  const seed = SEEDS.find((s) => s.element === id);
  if (seed?.season) {
    const { month, day } = seed.season;
    return `Grow a ${seed.name} in the Hub's garden. The gardener sells it from ${MONTHS[month]} ${day} to ${day + SEASON_DAYS - 1}.`;
  }

  if (id === TRAITOR_PRIZE) return 'Beat Perfect Void at the Hub\'s shrine, then let go of the button while your friends are on the bridge.';
  const slayer = Object.entries(VOID_PRIZE).find(([, prize]) => prize === id);
  if (slayer) return `Beat Perfect Void at the Hub's shrine as ${named(slayer[0])}.`;

  return 'There is no way to get this one yet.';
}
