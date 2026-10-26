/**
 * Word codes for cards: an adjective, an animal and the card number, e.g. "brave-penguin-42".
 * Easy for kids to remember and type; the card number makes every code unique (one booth
 * laptop numbers its cards 1, 2, 3, …), and the two random words make codes hard to guess.
 * Typed codes forgive case, spaces and small spelling mistakes in the words.
 */

export const ADJECTIVES = [
  'brave', 'bright', 'bold', 'busy', 'calm', 'clever', 'cool', 'cosmic',
  'daring', 'eager', 'epic', 'fancy', 'fast', 'fearless', 'fierce', 'friendly',
  'funny', 'gentle', 'giant', 'gleaming', 'golden', 'grand', 'happy', 'heroic',
  'jolly', 'keen', 'kind', 'lively', 'lucky', 'magic', 'mighty', 'neon',
  'nimble', 'noble', 'proud', 'quick', 'quiet', 'rapid', 'royal', 'shiny',
  'silver', 'smart', 'snappy', 'sneaky', 'sparkly', 'speedy', 'steady', 'stellar',
  'sunny', 'super', 'swift', 'tiny', 'turbo', 'ultra', 'vivid', 'wacky',
  'wise', 'witty', 'zany', 'zappy', 'zesty', 'cheerful', 'chill', 'cosy',
];

export const ANIMALS = [
  'badger', 'bear', 'beaver', 'bison', 'camel', 'cheetah', 'cobra', 'crab',
  'dolphin', 'dragon', 'eagle', 'falcon', 'ferret', 'fox', 'gecko', 'gibbon',
  'giraffe', 'gorilla', 'hamster', 'hawk', 'hippo', 'husky', 'iguana', 'jaguar',
  'kangaroo', 'koala', 'lemur', 'leopard', 'lion', 'lizard', 'llama', 'lynx',
  'macaw', 'meerkat', 'mongoose', 'moose', 'narwhal', 'octopus', 'orca', 'otter',
  'owl', 'panda', 'panther', 'parrot', 'pelican', 'penguin', 'puffin', 'puma',
  'rabbit', 'raccoon', 'rhino', 'robin', 'salmon', 'seal', 'shark', 'sloth',
  'squid', 'tiger', 'toucan', 'turtle', 'walrus', 'wolf', 'yak', 'zebra',
];

const pick = <T,>(list: T[], rand: () => number) => list[Math.min(list.length - 1, Math.floor(rand() * list.length))];

/** A new word code for card number `serial`. */
export function makeWordCode(serial: number, rand: () => number = Math.random): string {
  return `${pick(ADJECTIVES, rand)}-${pick(ANIMALS, rand)}-${serial}`;
}

/** "brave-penguin-42" → "BRAVE-PENGUIN-42" (for showing on screens). */
export function displayWordCode(code: string): string {
  return code.toUpperCase();
}

function distance(a: string, b: string): number {
  // Edit distance (insert, delete, change, swap neighbours).
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  return d[a.length][b.length];
}

function closest(word: string, list: string[]): string | null {
  if (list.includes(word)) return word;
  let best: string | null = null;
  let bestD = Infinity;
  let tie = false;
  for (const w of list) {
    const dd = distance(word, w);
    if (dd < bestD) {
      bestD = dd;
      best = w;
      tie = false;
    } else if (dd === bestD) tie = true;
  }
  // Accept one slip in a short word, two in a long one, and only if there's a clear winner.
  const allowed = word.length <= 4 ? 1 : 2;
  return bestD <= allowed && !tie ? best : null;
}

/**
 * Read a typed word code: "Brave Pengiun 42", "BRAVE-PENGUIN-42", "brave penguin #42" …
 * Returns the tidy code ("brave-penguin-42"), or null if it can't be a word code.
 */
export function parseWordCode(input: string): string | null {
  const parts = input
    .toLowerCase()
    .replace(/#/g, ' ')
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
  if (parts.length !== 3 || !/^\d{1,6}$/.test(parts[2])) return null;
  const adj = closest(parts[0], ADJECTIVES);
  const animal = closest(parts[1], ANIMALS);
  if (!adj || !animal) return null;
  return `${adj}-${animal}-${Number(parts[2])}`;
}

/** True if this looks like a word code rather than a 9-character card code. */
export function looksLikeWordCode(input: string): boolean {
  const parts = input.toLowerCase().replace(/#/g, ' ').split(/[^a-z0-9]+/).filter(Boolean);
  return parts.length === 3 && /^[a-z]{2,}$/.test(parts[0]) && /^[a-z]{2,}$/.test(parts[1]) && /^\d{1,6}$/.test(parts[2]);
}

/**
 * The word code for a card, worked out from its 9-character card code and card number, so
 * the booth never has to store it: the same card always gets the same words.
 */
export function wordCodeFor(dataCode: string, serial: number): string {
  let h = 2166136261;
  for (const ch of dataCode) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  let s = h || 1;
  const rand = () => {
    s ^= s << 13;
    s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5;
    s >>>= 0;
    return s / 4294967296;
  };
  return makeWordCode(serial, rand);
}

const title = (w: string) => w[0].toUpperCase() + w.slice(1);

/**
 * Suggested player names for the start of the game, e.g. "Neon Falcon": fun, safe, and not
 * anyone's real name. `count` different names, each at most 16 characters.
 */
export function suggestNames(count = 3, rand: () => number = Math.random): string[] {
  const out: string[] = [];
  let guard = 0;
  while (out.length < count && guard++ < 200) {
    const name = `${title(pick(ADJECTIVES, rand))} ${title(pick(ANIMALS, rand))}`;
    const adj = name.split(' ')[0];
    if (name.length > 16 || out.some((n) => n === name || n.startsWith(adj + ' '))) continue;
    out.push(name);
  }
  return out;
}
