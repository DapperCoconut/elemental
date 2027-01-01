import { GOALS } from '../isles/trades/Goods';

/** Where a focus that no lab mixes is won, for the screens that show a locked one. Null while it still has nowhere. */
export function focusSource(id: string): string | null {
  const g = GOALS.find((x) => x.gives.includes(`focus:${id}`));
  return g ? `${g.text} (${COURT[g.court] ?? 'Ten Isles'})` : null;
}
const COURT: Record<string, string> = {
  hearth: 'Hearth, Brandmark', powder: 'Powder, Brandmark', boilerworks: 'Boilerworks, Brandmark', candlewick: 'Candlewick, Brandmark',
  corona: 'Corona, Brandmark', caldera: 'Caldera, Brandmark',
};
