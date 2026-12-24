/// <reference types="vite/client" />
import type Phaser from 'phaser';

/** The hand the Hunter's Journal is written in, and the photographs stuck in it. */
export const HAND = 'Caveat, "Segoe Print", "Bradley Hand", cursive';
export const INK = '#33261c';
export const FADED = '#7a6650';

let ready = false, loading: Promise<void> | null = null;

/** True once the hand can be written in; until then `then` is called when it can. */
export function handReady(then: () => void): boolean {
  if (ready) return true;
  loading ??= new FontFace('Caveat', `url(${new URL('../assets/fonts/Caveat.woff2', import.meta.url).href})`, { weight: '500 700' })
    .load().then((f) => { (document.fonts as unknown as { add(f: FontFace): void }).add(f); }, () => { /* the fallbacks will do */ }).then(() => { ready = true; });
  void loading.then(then);
  return false;
}

const PHOTOS = import.meta.glob<string>('../assets/journal/*.webp', { eager: true, query: '?url', import: 'default' });
/** `fire:flame-dash` is `fire-flame-dash.webp`. */
const photoUrl = (id: string): string | undefined => PHOTOS[`../assets/journal/${id.replace(':', '-')}.webp`];
const asked = new Set<string>();
export const photoKey = (id: string): string => `journal-${id}`;

/** Fetch the photographs of a page. True when there is nothing left to wait for. */
export function photosReady(scene: Phaser.Scene, ids: string[], then: () => void): boolean {
  const want = ids.filter((id) => photoUrl(id) && !asked.has(id) && !scene.textures.exists(photoKey(id)));
  if (scene.load.isLoading()) return false;
  if (!want.length) return true;
  // Asked for once: one that will not come leaves its frame dark.
  for (const id of want) { asked.add(id); scene.load.image(photoKey(id), photoUrl(id)!); }
  scene.load.once('complete', then);
  scene.load.start();
  return false;
}
