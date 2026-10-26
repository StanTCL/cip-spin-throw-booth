import { CardData } from './params';
import { EDITIONS } from './edition';
import { ROLES } from './roles';

/**
 * Card codes: the whole card packed into 9 characters, e.g. "K7Q-29X-MAP".
 *
 * The QR code links to the card website with this code (…/?c=K7Q29XMAP), and players
 * can type it in later (e.g. at home) to get their card back. No database is needed:
 * the code IS the card, so it works with free static hosting and an offline booth.
 *
 * Layout: 40 data bits (version 2, role 5, edition 3, accuracy 7, quiz right 3,
 * quiz questions 3, serial 17), scrambled so neighbouring cards don't look alike, then
 * a 5-bit check that catches typos. Written in Crockford base-32 (no I, L, O, U).
 * The scrambling is not security: someone determined could make a code for any card.
 */

const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const MASK40 = (1n << 40n) - 1n;
const MULT = 0x9e3779b97fn & MASK40 | 1n; // odd, so it can be undone
const XOR = 0x5a3c96e1f2n;
const VERSION = 0n;

function inverse(a: bigint, bits: bigint): bigint {
  // Newton's iteration for the inverse of an odd number modulo 2^bits.
  const m = (1n << bits) - 1n;
  let x = a;
  for (let i = 0; i < 6; i++) x = (x * (2n - a * x)) & m;
  return x;
}
const MULT_INV = inverse(MULT, 40n);

function check(data: bigint): number {
  // Weighted sum of the eight 5-bit groups, modulo 31: catches any single typo and swaps.
  let sum = 0;
  for (let i = 0; i < 8; i++) sum += Number((data >> BigInt(5 * i)) & 31n) * (i + 1);
  return sum % 31;
}

export function encodeCard(c: CardData): string {
  const role = BigInt(Math.min(ROLES.length, Math.max(1, c.roleId)) - 1);
  const ed = BigInt(Math.max(0, EDITIONS.indexOf(c.edition)));
  const acc = BigInt(Math.min(100, Math.max(0, Math.round(c.accuracy))));
  const q = BigInt(Math.min(5, Math.max(1, c.questions)));
  const right = BigInt(Math.min(Number(q), Math.max(0, c.correct)));
  const serial = BigInt(Math.max(0, c.serial) % 131072);
  let data = VERSION;
  data = (data << 5n) | role;
  data = (data << 3n) | ed;
  data = (data << 7n) | acc;
  data = (data << 3n) | right;
  data = (data << 3n) | q;
  data = (data << 17n) | serial;
  const scrambled = ((data * MULT) & MASK40) ^ XOR;
  let out = '';
  for (let i = 7; i >= 0; i--) out += ALPHABET[Number((scrambled >> BigInt(5 * i)) & 31n)];
  return out + ALPHABET[check(scrambled)];
}

/** Tidy what someone typed: upper case, no spaces or dashes, look-alike letters fixed. */
export function normaliseCode(input: string): string {
  return input
    .toUpperCase()
    .replace(/[\s\-_.]/g, '')
    .replace(/O/g, '0')
    .replace(/[IL]/g, '1')
    .replace(/U/g, 'V');
}

/** The card for a code, or null if the code is mistyped or not a card. */
export function decodeCard(input: string): CardData | null {
  const code = normaliseCode(input);
  if (code.length !== 9) return null;
  let scrambled = 0n;
  for (let i = 0; i < 8; i++) {
    const v = ALPHABET.indexOf(code[i]);
    if (v < 0) return null;
    scrambled = (scrambled << 5n) | BigInt(v);
  }
  if (ALPHABET.indexOf(code[8]) !== check(scrambled)) return null;
  let data = ((scrambled ^ XOR) * MULT_INV) & MASK40;
  const take = (bits: number) => {
    const v = Number(data & ((1n << BigInt(bits)) - 1n));
    data >>= BigInt(bits);
    return v;
  };
  const serial = take(17);
  const questions = take(3);
  const correct = take(3);
  const accuracy = take(7);
  const ed = take(3);
  const role = take(5);
  const version = take(2);
  if (version !== Number(VERSION) || role >= ROLES.length || ed >= EDITIONS.length || accuracy > 100 || questions < 1 || questions > 5 || correct > questions) return null;
  return { roleId: role + 1, edition: EDITIONS[ed], serial, accuracy, correct, questions };
}

/** "K7Q29XMAP" → "K7Q-29X-MAP" for reading aloud or writing down. */
export function formatCode(code: string): string {
  const c = normaliseCode(code);
  return c.length === 9 ? `${c.slice(0, 3)}-${c.slice(3, 6)}-${c.slice(6)}` : c;
}
