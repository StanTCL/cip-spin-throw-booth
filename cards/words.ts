import { nicknameProblem } from './nickname';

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

/**
 * The number part of a word code: the card's number at its station, short like "32".
 * Station 1 (or a single booth): "32". Station 2 and up add the station: "2-32".
 */
export function wordNumber(serial: number): string {
  if (serial < 10000) return String(serial); // older cards, before station numbers
  const station = Math.floor(serial / 10000);
  const n = serial % 10000;
  return station <= 1 ? String(n) : `${station}-${n}`;
}

/** A new word code for card number `serial`, e.g. brave-penguin-32 (station 2: brave-penguin-2-32). */
export function makeWordCode(serial: number, rand: () => number = Math.random): string {
  let adj = pick(ADJECTIVES, rand);
  let animal = pick(ANIMALS, rand);
  // A few pairs read badly squashed together (e.g. ultra + penguin): draw again.
  for (let i = 0; i < 8 && nicknameProblem(`${adj} ${animal}`); i++) {
    adj = pick(ADJECTIVES, rand);
    animal = pick(ANIMALS, rand);
  }
  return `${adj}-${animal}-${wordNumber(serial)}`;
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
  // adjective animal number, or adjective animal station number (stations 2–9)
  const nums = parts.slice(2);
  const ok =
    (nums.length === 1 && /^\d{1,6}$/.test(nums[0])) ||
    (nums.length === 2 && /^[2-9]$/.test(nums[0]) && /^\d{1,4}$/.test(nums[1]));
  if (!ok) return null;
  const adj = closest(parts[0], ADJECTIVES);
  const animal = closest(parts[1], ANIMALS);
  if (!adj || !animal) return null;
  return `${adj}-${animal}-${nums.map((x) => Number(x)).join('-')}`;
}

/** True if this looks like a word code rather than a 9-character card code. */
export function looksLikeWordCode(input: string): boolean {
  const parts = input.toLowerCase().replace(/#/g, ' ').split(/[^a-z0-9]+/).filter(Boolean);
  return (
    (parts.length === 3 || parts.length === 4) &&
    /^[a-z]{2,}$/.test(parts[0]) &&
    /^[a-z]{2,}$/.test(parts[1]) &&
    parts.slice(2).every((x) => /^\d{1,6}$/.test(x))
  );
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
    // Skip the few pairs the rude-word check catches when squashed together (e.g. "Ultra Penguin").
    if (name.length > 16 || out.some((n) => n === name || n.startsWith(adj + ' ')) || nicknameProblem(name)) continue;
    out.push(name);
  }
  return out;
}
