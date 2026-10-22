/**
 * Card editions (rarity). A better result improves the odds of a rarer edition but never
 * guarantees one, and never changes the role (plan: "Editions and odds").
 *
 * Result = 60% dart accuracy + 40% quiz (share of questions right), 0-100.
 */

export type Edition = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';

export const EDITIONS: Edition[] = ['common', 'uncommon', 'rare', 'epic', 'legendary'];

export interface EditionStyle {
  name: string;
  /** Frame and glow colour. */
  colour: string;
  /** Second frame colour (gradient). */
  colour2: string;
  /** Reveal: full spins before the face shows, and how long the glow builds first (ms). */
  spins: number;
  buildUpMs: number;
}

export const EDITION_STYLE: Record<Edition, EditionStyle> = {
  common: { name: 'Common', colour: '#cbd5e1', colour2: '#64748b', spins: 1, buildUpMs: 900 },
  uncommon: { name: 'Uncommon', colour: '#4ade80', colour2: '#15803d', spins: 1, buildUpMs: 1100 },
  rare: { name: 'Rare', colour: '#60a5fa', colour2: '#1d4ed8', spins: 2, buildUpMs: 1400 },
  epic: { name: 'Epic', colour: '#c084fc', colour2: '#7e22ce', spins: 2, buildUpMs: 1700 },
  legendary: { name: 'Legendary', colour: '#fde047', colour2: '#d97706', spins: 3, buildUpMs: 2100 },
};

/** Odds (percent) of each edition, by result band. */
export const ODDS: { from: number; odds: Record<Edition, number> }[] = [
  { from: 0, odds: { common: 70, uncommon: 25, rare: 5, epic: 0, legendary: 0 } },
  { from: 30, odds: { common: 40, uncommon: 35, rare: 20, epic: 5, legendary: 0 } },
  { from: 55, odds: { common: 15, uncommon: 30, rare: 35, epic: 17, legendary: 3 } },
  { from: 75, odds: { common: 0, uncommon: 15, rare: 35, epic: 35, legendary: 15 } },
];

export function result(accuracy: number, correct: number, questions: number): number {
  const quiz = questions > 0 ? correct / questions : 0;
  return Math.round(0.6 * Math.max(0, Math.min(100, accuracy)) + 40 * Math.max(0, Math.min(1, quiz)));
}

export function oddsFor(score: number): Record<Edition, number> {
  let band = ODDS[0];
  for (const b of ODDS) if (score >= b.from) band = b;
  return band.odds;
}

export function drawEdition(score: number, rand: () => number = Math.random): Edition {
  const odds = oddsFor(score);
  let x = rand() * 100;
  for (const e of EDITIONS) {
    x -= odds[e];
    if (x < 0) return e;
  }
  return 'common';
}

export function isEdition(x: unknown): x is Edition {
  return typeof x === 'string' && (EDITIONS as string[]).includes(x);
}
