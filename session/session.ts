/**
 * Session controller: runs one player through the challenge, in order.
 *
 *   attract -> name -> spin (3 questions) -> dartsEarned -> tutorial -> throw -> reveal -> claim -> attract
 *
 * Pure functions only (no React, no timers), so every rule is unit-tested in
 * session.test.ts. The React wiring is in SessionContext.tsx.
 *
 * Two modes (a booth setting):
 *   - challenge (default): the full Spin & Throw flow.
 *   - freeplay (Spin only): the wheel as it was before, endless spins, no darts.
 *   - throwplay (Throw only): Pinch and Throw on its own, round after round (darts per round =
 *     the questions-per-player setting), no wheel, no card.
 */
import { BoothSettings, DEFAULT_SETTINGS } from './settings';
import type { CardData } from '../cards/params';

export type Stage = 'attract' | 'name' | 'spin' | 'dartsEarned' | 'tutorial' | 'throw' | 'reveal' | 'claim';
export type { Mode } from './settings';

export const STAGES: Stage[] = ['attract', 'name', 'spin', 'dartsEarned', 'tutorial', 'throw', 'reveal', 'claim'];

/** The session runs on the booth settings (mode, questions per player, ...). */
export type SessionConfig = BoothSettings;

export interface Session {
  stage: Stage;
  questionIds: string[]; // answered this session, in order
  marks: boolean[]; // right or wrong for each, same order
  correct: number;
  dartsEarned: number; // set when Part 1 ends: max(1, correct)
  dartScore: number;
  cardId: string | null; // set when the card is stored online (Phase 7)
  /** The career card drawn at the reveal (role and edition), kept for the claim screen. */
  card: CardData | null;
  /** The player name chosen at the start (shown with their card on the big screen). */
  nickname: string;
  /** Throw only: rounds played so far (a new round clears the board). */
  round?: number;
}

export interface SessionState {
  config: SessionConfig;
  session: Session;
  playersServed: number;
}

export type SessionAction =
  | { type: 'start' }
  | { type: 'named'; nickname: string }
  | { type: 'answered'; questionId: string; correct: boolean }
  | { type: 'resultClosed' }
  | { type: 'next' }
  | { type: 'throwDone'; score: number }
  | { type: 'cardDrawn'; card: CardData }
  | { type: 'reset' }
  | { type: 'updateSettings'; patch: Partial<BoothSettings> }
  | { type: 'goto'; stage: Stage; darts?: number }; // staff menu and testing only

export const DEFAULT_CONFIG: SessionConfig = DEFAULT_SETTINGS;

export function newSession(config: SessionConfig): Session {
  return {
    stage: config.mode === 'freeplay' ? 'spin' : config.mode === 'throwplay' ? 'throw' : 'attract',
    questionIds: [],
    marks: [],
    correct: 0,
    dartsEarned: config.mode === 'throwplay' ? config.questionsPerPlayer : 0,
    dartScore: 0,
    cardId: null,
    card: null,
    nickname: '',
  };
}

export function initialState(config: Partial<SessionConfig> = {}): SessionState {
  const full = { ...DEFAULT_CONFIG, ...config };
  return { config: full, session: newSession(full), playersServed: 0 };
}

/** Each correct answer earns a dart, with a minimum of 1 so every player throws. */
export function dartsFor(correct: number): number {
  return Math.max(1, correct);
}

const NEXT: Partial<Record<Stage, Stage>> = {
  dartsEarned: 'tutorial',
  tutorial: 'throw',
  throw: 'reveal',
  reveal: 'claim',
};

function withStage(state: SessionState, stage: Stage): SessionState {
  return { ...state, session: { ...state.session, stage } };
}

function finishPlayer(state: SessionState): SessionState {
  return { ...state, session: newSession(state.config), playersServed: state.playersServed + 1 };
}

export function sessionReducer(state: SessionState, action: SessionAction): SessionState {
  const { session, config } = state;

  switch (action.type) {
    case 'start':
      // Challenge: the player picks a name first (it goes with their card to the big screen).
      return session.stage === 'attract' ? withStage(state, 'name') : state;

    case 'named':
      if (session.stage !== 'name') return state;
      return { ...state, session: { ...session, stage: 'spin', nickname: action.nickname.trim() } };

    case 'answered': {
      if (session.stage !== 'spin') return state;
      // Ignore a repeat report for the same question (e.g. a double key press).
      if (session.questionIds.at(-1) === action.questionId) return state;
      return {
        ...state,
        session: {
          ...session,
          questionIds: [...session.questionIds, action.questionId],
          marks: [...session.marks, action.correct],
          correct: session.correct + (action.correct ? 1 : 0),
        },
      };
    }

    case 'resultClosed': {
      // Part 1 ends when the player closes the result of their last question,
      // so they always see the answer and explanation first.
      if (config.mode !== 'challenge' || session.stage !== 'spin') return state;
      if (session.questionIds.length < config.questionsPerPlayer) return state;
      return {
        ...state,
        session: { ...session, stage: 'dartsEarned', dartsEarned: dartsFor(session.correct) },
      };
    }

    case 'cardDrawn':
      // Drawn once per player: a re-render or a second reveal keeps the same card.
      return session.card ? state : { ...state, session: { ...session, card: action.card } };

    case 'throwDone':
      if (session.stage !== 'throw') return state;
      // Throw only: straight into another round (no card), counting players served.
      if (config.mode === 'throwplay')
        return { ...state, session: { ...session, dartScore: action.score, round: (session.round ?? 0) + 1 }, playersServed: state.playersServed + 1 };
      return { ...state, session: { ...session, stage: 'reveal', dartScore: action.score } };

    case 'next': {
      if (session.stage === 'claim') return finishPlayer(state);
      if (session.stage === 'attract') return withStage(state, 'name');
      const next = NEXT[session.stage];
      return next ? withStage(state, next) : state;
    }

    case 'reset':
      return { ...state, session: newSession(config) };

    case 'updateSettings': {
      const nextConfig = { ...config, ...action.patch };
      // A new mode starts a fresh session; anything else applies to the current player.
      let session = nextConfig.mode !== config.mode ? newSession(nextConfig) : state.session;
      // Throw only: a new darts-per-round number applies from the next round.
      if (nextConfig.mode === 'throwplay' && nextConfig.questionsPerPlayer !== config.questionsPerPlayer)
        session = { ...session, dartsEarned: nextConfig.questionsPerPlayer, round: (session.round ?? 0) + 1 };
      return { ...state, config: nextConfig, session };
    }

    case 'goto': {
      const goto = { ...session, stage: action.stage };
      // Give jumped-to Part 2 stages something sensible to show.
      if (STAGES.indexOf(action.stage) > STAGES.indexOf('spin') && goto.dartsEarned === 0) {
        goto.dartsEarned = dartsFor(goto.correct);
      }
      // Testing: ?stage=throw&darts=5 gives a turn of 5 darts without playing the wheel.
      if (action.darts && Number.isInteger(action.darts) && action.darts >= 1 && action.darts <= 5) goto.dartsEarned = action.darts;
      return { ...state, session: goto };
    }

    default:
      return state;
  }
}
