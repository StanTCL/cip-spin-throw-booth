import { NICKNAME_RE } from './store';

/**
 * Nicknames for the participant wall: 2–16 letters, numbers, spaces, dots, dashes or
 * underscores, and a basic rude-word check (kids' event). Staff can still hide a card from
 * the staff menu if something slips through.
 */

// Matched inside the name (after undoing look-alike letters: 0→o, 1→i, 3→e, 4→a, 5→s, 7→t, @→a, $→s).
const BLOCK_INSIDE = [
  'fuck', 'fuk', 'fck', 'shit', 'bitch', 'cunt', 'dick', 'cock', 'pussy', 'penis', 'vagina', 'boob', 'tits', 'whore',
  'slut', 'bastard', 'asshole', 'arse', 'wank', 'nigg', 'nigga', 'fag', 'retard', 'rape', 'porn', 'sex', 'nude', 'horny',
  'kanina', 'knnbccb', 'cheebai', 'chibai', 'lanjiao', 'lancheow', 'pukimak', 'butoh', 'babi', 'sial', 'hitler', 'nazi',
  'kill', 'suicide',
];
// Matched only as a whole word (too short to search inside names).
const BLOCK_WORD = ['ass', 'cb', 'knn', 'ccb', 'lj', 'nnb', 'kkj', 'wtf', 'stfu', 'gay', 'die', 'pee', 'poo', 'poop', 'fat', 'ugly', 'stupid', 'idiot', 'dumb'];

const LOOKALIKE: Record<string, string> = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '8': 'b', '@': 'a', $: 's', '!': 'i' };

export function tidyNickname(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim();
}

/** Why a nickname can't be used, or '' if it's fine. */
export function nicknameProblem(raw: string): string {
  const name = tidyNickname(raw);
  if (name.length < 2) return 'At least 2 letters, please.';
  if (name.length > 16) return 'Keep it to 16 letters or fewer.';
  if (!NICKNAME_RE.test(name)) return 'Letters, numbers, spaces, dots and dashes only.';
  const plain = name.toLowerCase().replace(/[0-9@$!]/g, (c) => LOOKALIKE[c] ?? c);
  const squashed = plain.replace(/[^a-z]/g, '');
  const squashedRaw = name.toLowerCase().replace(/[^a-z0-9]/g, '');
  if (BLOCK_INSIDE.some((w) => squashed.includes(w) || squashedRaw.includes(w))) return 'Please pick a different nickname.';
  const words = plain.split(/[^a-z]+/).filter(Boolean);
  if (words.some((w) => BLOCK_WORD.includes(w)) || BLOCK_WORD.includes(squashed)) return 'Please pick a different nickname.';
  return '';
}
