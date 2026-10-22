import mediaMap from '../content/media-map.json';

/**
 * Offline media.
 *
 * The question bank and settings keep their original online URLs (so the admin
 * panel works exactly as before). `npm run fetch-media` downloads each file into
 * public/media and records "online URL -> local path" in content/media-map.json.
 * At runtime every media URL goes through resolveMedia(), which swaps in the local
 * copy when there is one, so the booth runs without internet.
 */
export type MediaMap = Record<string, string>;

export function createMediaResolver(map: MediaMap) {
  return (url?: string): string | undefined => {
    if (!url) return url;
    return map[url] ?? url;
  };
}

export const resolveMedia = createMediaResolver(mediaMap as MediaMap);

/** True for files served by the app itself (or embedded), which work with Wi-Fi off. */
export function isLocalMedia(url?: string): boolean {
  if (!url) return false;
  return url.startsWith('/') || url.startsWith('data:') || url.startsWith('blob:');
}
