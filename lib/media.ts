import mediaMap from '../content/media-map.json';
import mediaAliases from '../content/media-aliases.json';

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

export function createMediaResolver(map: MediaMap, aliases: MediaMap = {}) {
  return (url?: string): string | undefined => {
    if (!url) return url;
    // Downloaded copy first; then, for a link that moved (content/media-aliases.json), its new
    // home (downloaded or online); otherwise the link as it is.
    const moved = typeof aliases[url] === 'string' && aliases[url].startsWith('http') ? aliases[url] : undefined;
    return map[url] ?? (moved ? map[moved] ?? moved : url);
  };
}

export const resolveMedia = createMediaResolver(mediaMap as MediaMap, mediaAliases as unknown as MediaMap);

/** True for files served by the app itself (or embedded), which work with Wi-Fi off. */
export function isLocalMedia(url?: string): boolean {
  if (!url) return false;
  return url.startsWith('/') || url.startsWith('data:') || url.startsWith('blob:');
}
