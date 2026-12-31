import { encodeCard } from './code';
import { ROLES } from './roles';
import type { Edition } from './edition';
import type { WallCard } from './store';
import { suggestNames, wordCodeFor } from './words';
import { CareerCounts, emptyCounts, Growth } from './tv/growth';

/**
 * Demo wall for showing the TV without the event: wall.html?demo=30 (10–50 cards). The cards
 * are made up on this screen only: nothing is read from or written to the card database, and
 * the TV's music doesn't tell the booth laptops anything. Every 25 seconds a new demo player
 * "joins", so a flight (or a card landing on the sphere) can be seen too.
 */

const raw = new URLSearchParams(window.location.search).get('demo');
export const DEMO_COUNT: number | null = raw === null ? null : Math.max(10, Math.min(50, Math.round(Number(raw) || 30)));

/** A small seeded random, so the same demo shows the same cards each time. */
function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function edition(r: number): Edition {
  return r < 0.5 ? 'common' : r < 0.75 ? 'uncommon' : r < 0.9 ? 'rare' : r < 0.97 ? 'epic' : 'legendary';
}

export function demoCard(i: number, now = Date.now()): WallCard {
  const rand = seeded(1000 + i);
  const card = {
    roleId: ROLES[Math.floor(rand() * ROLES.length)].id,
    edition: edition(rand()),
    serial: 1000 + i,
    accuracy: 30 + Math.floor(rand() * 70),
    correct: 1 + Math.floor(rand() * 3),
    questions: 3,
  };
  const data = encodeCard(card);
  const t = now - (60 - i) * 90_000;
  return {
    word: wordCodeFor(data, card.serial),
    data,
    ...card,
    day: new Date().toISOString().slice(0, 10),
    createdAt: t,
    hidden: false,
    nickname: suggestNames(1, rand)[0],
    showOnWall: true,
    claimedAt: t,
  };
}

/** The demo's first cards, newest first (as the database gives them). */
export function demoCards(n: number): WallCard[] {
  return Array.from({ length: n }, (_, i) => demoCard(i)).reverse();
}

/**
 * The demo tree (?demo=…): made-up leaves for every career, some careers more popular than
 * others, about a third of them from today, and a few Legendary cards.
 */
export function demoCounts(size = 420): CareerCounts {
  const rand = seeded(77);
  const out = emptyCounts();
  const weights = ROLES.map(() => 0.3 + rand() ** 2 * 3);
  const sum = weights.reduce((a, b) => a + b, 0);
  ROLES.forEach((r, i) => {
    const n = Math.round((size * weights[i]) / sum);
    const cards = Math.round(n * 0.7);
    const phone = n - cards;
    out[r.id] = { cards, cardsToday: Math.round(cards * 0.35), phone, phoneToday: Math.round(phone * 0.35), legend: rand() < 0.4 ? 1 : 0 };
  });
  return out;
}

/** The demo's time-lapse: about half of each career's leaves, spread over the three days, 9am to 6pm. */
export function demoLapse(counts: CareerCounts, days: string[]): Growth[] {
  const rand = seeded(91);
  const out: Growth[] = [];
  for (const r of ROLES) {
    const c = counts[r.id];
    if (!c) continue;
    const take = (n: number, kind: 'card' | 'phone') => {
      for (let k = 0; k < n; k++) {
        const d = (rand() * days.length) | 0;
        const [y, m, dd] = days[d].split('-').map(Number);
        const at = Date.UTC(y, m - 1, dd, 1 + rand() * 9); // 9am–6pm Singapore
        out.push({ kind, id: `demo-${kind}-${r.id}-${k}`, roleId: r.id, day: days[d], at, legendary: kind === 'card' && k < c.legend });
      }
    };
    take(Math.round(c.cards * 0.5), 'card');
    take(Math.round(c.phone * 0.5), 'phone');
  }
  return out;
}

/** A demo phone unlock (the demo tree grows a leaf now and then). */
export function demoUnlock(i: number, day: string): Growth {
  const rand = seeded(5000 + i);
  return { kind: 'phone', id: `demo-u${i}`, roleId: ROLES[Math.floor(rand() * ROLES.length)].id, day, at: Date.now(), legendary: false };
}
