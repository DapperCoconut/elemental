/**
 * Fetches the isles' content (`content/all.ts`, about half the game's code) the first time something needs it, and fills
 * the tables in `IslesRegistry`. It imports neither, so the title screen can hold it without waiting for them.
 */

let loading: Promise<void> | null = null;
let ready = false;

export const islesReady = (): boolean => ready;

/** Safe to call at any time; the work is done once. */
export function loadIsles(): Promise<void> {
  loading ??= Promise.all([import('./IslesRegistry'), import('./content/all')]).then(([registry, content]) => {
    registry.fillIsles(content);
    ready = true;
  });
  return loading;
}
