import { Edition, isEdition } from './edition';
import { ROLES } from './roles';

/** One player's card: what both the booth reveal and the phone page show. */
export interface CardData {
  roleId: number;
  edition: Edition;
  serial: number;
  accuracy: number; // dart accuracy 0-100
  correct: number; // quiz answers right
  questions: number;
}

/**
 * The phone page reads the card from its address for now (card.html?r=7&e=epic&…).
 * In Phase 7 the QR code links to a stored card instead, so it can't be edited.
 */
/** How a card number shows: "#0042", or with a station "#2-0042". */
export function formatSerial(serial: number): string {
  if (serial >= 10000) return `#${Math.floor(serial / 10000)}-${String(serial % 10000).padStart(4, '0')}`;
  return `#${String(serial).padStart(4, '0')}`;
}

export function cardToParams(c: CardData): string {
  return new URLSearchParams({
    r: String(c.roleId),
    e: c.edition,
    n: String(c.serial),
    a: String(c.accuracy),
    q: `${c.correct}-${c.questions}`,
  }).toString();
}

const int = (v: string | null, min: number, max: number, fallback: number) => {
  const n = Number(v);
  return Number.isInteger(n) && n >= min && n <= max ? n : fallback;
};

export function cardFromParams(p: URLSearchParams): CardData {
  const [c, q] = (p.get('q') ?? '').split('-');
  const questions = int(q ?? null, 1, 5, 3);
  const e = p.get('e');
  return {
    roleId: int(p.get('r'), 1, ROLES.length, 1),
    edition: isEdition(e) ? e : 'common',
    serial: int(p.get('n'), 0, 999999, 0),
    accuracy: int(p.get('a'), 0, 100, 0),
    correct: Math.min(questions, int(c ?? null, 0, 5, 0)),
    questions,
  };
}
