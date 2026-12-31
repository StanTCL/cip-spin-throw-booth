import { ROLES } from '../roles';

/**
 * What grows the TV tree: every card handed out at the booth and every career unlocked on a
 * phone (career quiz, card packs, rarity upgrades), duplicates included. The tree never resets:
 * it counts every day, so it is already full when the TV opens.
 */

/** One career's leaves. */
export interface CareerCount {
  /** Booth cards of this career, all days. */
  cards: number;
  /** Booth cards of this career today. */
  cardsToday: number;
  /** Phone unlocks of this career, all days. */
  phone: number;
  /** Phone unlocks of this career today. */
  phoneToday: number;
  /** Legendary booth cards of this career, all days (each gets a firefly). */
  legend: number;
}

/** Leaves per career, by role id (1–25). */
export type CareerCounts = Record<number, CareerCount>;

/** One new leaf: a booth card or a phone unlock. */
export interface Growth {
  kind: 'card' | 'phone';
  /** The card's word code, or the unlock's database id (to skip one seen twice). */
  id: string;
  roleId: number;
  /** YYYY-MM-DD (the booth's or phone's date). */
  day: string;
  /** When it happened (ms); 0 if unknown. */
  at: number;
  legendary: boolean;
}

export const emptyCount = (): CareerCount => ({ cards: 0, cardsToday: 0, phone: 0, phoneToday: 0, legend: 0 });

export function emptyCounts(): CareerCounts {
  const out: CareerCounts = {};
  for (const r of ROLES) out[r.id] = emptyCount();
  return out;
}

/** The counts with one more leaf (a new copy; careers that aren't on the tree are left out). */
export function addGrowth(counts: CareerCounts, g: Growth, today: string): CareerCounts {
  const was = counts[g.roleId];
  if (!was) return counts;
  const now: CareerCount = { ...was };
  if (g.kind === 'card') {
    now.cards++;
    if (g.day === today) now.cardsToday++;
    if (g.legendary) now.legend++;
  } else {
    now.phone++;
    if (g.day === today) now.phoneToday++;
  }
  return { ...counts, [g.roleId]: now };
}

/** A career's leaves on the tree: booth cards and phone unlocks together. */
export const leavesOf = (c: CareerCount): number => c.cards + c.phone;
/** How many of a career's leaves are from today (they glow brighter). */
export const todayOf = (c: CareerCount): number => c.cardsToday + c.phoneToday;

/** The numbers in the TV's top-right corner. */
export interface TvStats {
  explorersToday: number;
  explorersSoFar: number;
  legendToday: number;
  legendSoFar: number;
  /** Careers unlocked on phones, all days. */
  phoneSoFar: number;
  /** Every leaf on the tree: booth cards and phone unlocks, all days. */
  pathways: number;
}

export function tvStats(counts: CareerCounts, legendToday: number): TvStats {
  const s: TvStats = { explorersToday: 0, explorersSoFar: 0, legendToday, legendSoFar: 0, phoneSoFar: 0, pathways: 0 };
  for (const c of Object.values(counts)) {
    s.explorersToday += c.cardsToday;
    s.explorersSoFar += c.cards;
    s.legendSoFar += c.legend;
    s.phoneSoFar += c.phone;
    s.pathways += leavesOf(c);
  }
  return s;
}

const DAY_MS = 86_400_000;
const dayToMs = (d: string) => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10));
const msToDay = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/**
 * The days the time-lapse plays: the three event days (the last event day and the two before),
 * or, before the event is over, the three days up to today.
 */
export function lapseDays(today: string, lastDay: string): string[] {
  const end = Math.min(dayToMs(today), dayToMs(lastDay));
  return [2, 1, 0].map((k) => msToDay(end - k * DAY_MS));
}

/** "Thu 7 Jan" for a YYYY-MM-DD day. */
export function dayName(day: string): string {
  const d = new Date(dayToMs(day));
  const w = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getUTCDay()];
  const m = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getUTCMonth()];
  return `${w} ${d.getUTCDate()} ${m}`;
}

/**
 * The time-lapse's replay: the leaves of the lapse days in time order, each with how far into
 * the three days it happened (0–1), so the clock and the leaves can play them back.
 * Leaves without a time are spread through their day.
 */
export function lapseOrder(list: Growth[], days: string[]): (Growth & { f: number })[] {
  const out: (Growth & { f: number })[] = [];
  const perDay = new Map<string, Growth[]>();
  for (const g of list) {
    if (!days.includes(g.day)) continue;
    const same = perDay.get(g.day);
    if (same) same.push(g);
    else perDay.set(g.day, [g]);
  }
  days.forEach((day, i) => {
    const start = dayToMs(day) - 8 * 3_600_000; // midnight in Singapore (UTC+8)
    const list2 = (perDay.get(day) ?? []).slice().sort((a, b) => a.at - b.at);
    const untimed = list2.filter((g) => !g.at).length;
    let u = 0;
    for (const g of list2) {
      const inDay = g.at ? Math.min(1, Math.max(0, (g.at - start) / DAY_MS)) : 0.375 + (0.375 * (u++ + 0.5)) / Math.max(1, untimed); // 9am–6pm
      out.push({ ...g, f: (i + inDay) / days.length });
    }
  });
  return out.sort((a, b) => a.f - b.f);
}
