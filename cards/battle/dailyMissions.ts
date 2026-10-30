import { localDate } from './daily';

/**
 * Daily missions (on this phone only, no database): three small goals each day, like "Win 1
 * mission" or "Get ★★★ on a mission". Finish all three for a card pack. They change at midnight.
 *
 * What the player does is counted by kind (play, win, …) for the day; the three goals are just
 * picked from those counts. So a goal picked later in the day still counts what was done earlier.
 */

export type DailyEvent = 'play' | 'win' | 'three' | 'daily' | 'hard' | 'quiz' | 'shift';
export type GoalId = 'play2' | 'win1' | 'win3' | 'three' | 'daily' | 'hard' | 'quiz' | 'shift';

export interface GoalDef {
  text: string;
  icon: string;
  event: DailyEvent;
  need: number;
}

export const GOALS: Record<GoalId, GoalDef> = {
  play2: { text: 'Play 2 missions', icon: '🎮', event: 'play', need: 2 },
  win1: { text: 'Win 1 mission', icon: '🏆', event: 'win', need: 1 },
  win3: { text: 'Win 3 missions', icon: '🏆', event: 'win', need: 3 },
  three: { text: 'Get ★★★ on a mission', icon: '⭐', event: 'three', need: 1 },
  daily: { text: "Beat today's daily challenge", icon: '📅', event: 'daily', need: 1 },
  hard: { text: 'Win a mission on Pro or Expert', icon: '🔥', event: 'hard', need: 1 },
  quiz: { text: 'Unlock a career with the quiz', icon: '🧠', event: 'quiz', need: 1 },
  shift: { text: 'Play the Endless shift', icon: '♾️', event: 'shift', need: 1 },
};

interface State {
  day: string;
  counts: Partial<Record<DailyEvent, number>>;
  goals: GoalId[];
  claimed: boolean;
}

const KEY = 'cipDailyMissions';

function read(day = localDate()): State {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (v && v.day === day) return { day, counts: v.counts ?? {}, goals: Array.isArray(v.goals) ? v.goals.filter((g: string) => g in GOALS) : [], claimed: !!v.claimed };
  } catch {
    /* ignore */
  }
  return { day, counts: {}, goals: [], claimed: false };
}
function write(s: State) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* ignore */
  }
}

/** Count something the player did today. */
export function dailyTick(event: DailyEvent, n = 1): void {
  const s = read();
  const was = s.counts[event] ?? 0;
  s.counts[event] = was + n;
  write(s);
  // A goal just finished: tell the page (a small "Daily mission done!" pop-up).
  for (const id of s.goals) {
    const g = GOALS[id];
    if (g.event === event && was < g.need && was + n >= g.need)
      window.dispatchEvent(new CustomEvent<DailyDone>('cip-daily-done', { detail: { id, text: g.text, icon: g.icon, all: s.goals.every((x) => (s.counts[GOALS[x].event] ?? 0) >= GOALS[x].need) } }));
  }
}

/** The pop-up's message when a daily mission is done. */
export interface DailyDone {
  id: GoalId;
  text: string;
  icon: string;
  /** All three are done: the reward is ready. */
  all: boolean;
}

function hash(str: string): number {
  let h = 2166136261;
  for (const ch of str) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  return h;
}

/** What's open to this player, so every goal can be done today. */
export interface Open {
  /** Has won a mission before (Pro levels and ★★★ are within reach). */
  played: boolean;
  dailyChallenge: boolean;
  shift: boolean;
  quiz: boolean;
}

/** Today's three goals: one easy one, then two more (the same all day, different each day). */
export function pickGoals(day: string, open: Open): GoalId[] {
  const h = hash(day);
  const easy: GoalId[] = ['play2', 'win1'];
  const first = easy[h % easy.length];
  const pool: GoalId[] = ['three', 'win3'];
  if (open.played) pool.push('hard');
  if (open.dailyChallenge) pool.push('daily');
  if (open.quiz) pool.push('quiz');
  if (open.shift) pool.push('shift');
  const rest: GoalId[] = [];
  let x = h;
  while (rest.length < 2 && pool.length) {
    x = Math.imul(x ^ (x >>> 13), 0x5bd1e995) >>> 0;
    rest.push(pool.splice(x % pool.length, 1)[0]);
  }
  return [first, ...rest];
}

export interface GoalStatus extends GoalDef {
  id: GoalId;
  have: number;
  done: boolean;
}

export interface DailyStatus {
  goals: GoalStatus[];
  doneCount: number;
  allDone: boolean;
  claimed: boolean;
}

/** Today's goals and how far along each is (picks them the first time today). */
export function dailyStatus(open: Open): DailyStatus {
  const s = read();
  if (s.goals.length !== 3) {
    s.goals = pickGoals(s.day, open);
    write(s);
  }
  const goals = s.goals.map((id) => {
    const d = GOALS[id];
    const have = Math.min(d.need, s.counts[d.event] ?? 0);
    return { ...d, id, have, done: have >= d.need };
  });
  const doneCount = goals.filter((g) => g.done).length;
  return { goals, doneCount, allDone: doneCount === goals.length, claimed: s.claimed };
}

/** Take today's reward. True the first time (all goals done); false otherwise. */
export function claimDaily(): boolean {
  const s = read();
  if (s.claimed || s.goals.length !== 3) return false;
  const ok = s.goals.every((id) => (s.counts[GOALS[id].event] ?? 0) >= GOALS[id].need);
  if (!ok) return false;
  s.claimed = true;
  write(s);
  return true;
}

/** Time until the goals change (local midnight), like "5 h 12 min". */
export function untilMidnight(now = new Date()): string {
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const mins = Math.max(1, Math.ceil((end.getTime() - now.getTime()) / 60000));
  const h = Math.floor(mins / 60);
  return h ? `${h} h ${mins % 60} min` : `${mins} min`;
}
