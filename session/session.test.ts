import { describe, expect, it } from 'vitest';
import { dartsFor, initialState, sessionReducer, SessionAction, SessionState } from './session';

const challenge = () => initialState({ mode: 'challenge', questionsPerPlayer: 3 });
const run = (state: SessionState, ...actions: SessionAction[]) => actions.reduce(sessionReducer, state);
const START: SessionAction[] = [{ type: 'start' }, { type: 'named', nickname: 'Stan' }];
const answer = (id: string, correct: boolean): SessionAction => ({ type: 'answered', questionId: id, correct });

describe('dartsFor', () => {
  it('gives one dart per correct answer, minimum 1', () => {
    expect([0, 1, 2, 3].map(dartsFor)).toEqual([1, 1, 2, 3]);
  });
});

describe('freeplay mode', () => {
  it('starts on the wheel and never leaves it', () => {
    let s = initialState({ mode: 'freeplay' });
    expect(s.session.stage).toBe('spin');
    for (let i = 0; i < 6; i++) s = run(s, answer(`q${i}`, true), { type: 'resultClosed' });
    expect(s.session.stage).toBe('spin');
    expect(s.session.correct).toBe(6);
  });
});

describe('challenge mode', () => {
  it('runs a full session in order and returns to attract for the next player', () => {
    let s = challenge();
    expect(s.session.stage).toBe('attract');
    s = run(s, { type: 'start' });
    expect(s.session.stage).toBe('name');
    s = run(s, answer('q0', true)); // no answers before a name is chosen
    expect(s.session.correct).toBe(0);
    s = run(s, { type: 'named', nickname: '  Neon Falcon ' });
    expect(s.session).toMatchObject({ stage: 'spin', nickname: 'Neon Falcon' });

    s = run(s, answer('q1', true), { type: 'resultClosed' }, answer('q2', false), { type: 'resultClosed' });
    expect(s.session.stage).toBe('spin');
    s = run(s, answer('q3', true));
    expect(s.session.stage).toBe('spin'); // still showing the third result
    s = run(s, { type: 'resultClosed' });
    expect(s.session.stage).toBe('dartsEarned');
    expect(s.session.dartsEarned).toBe(2);

    s = run(s, { type: 'next' });
    expect(s.session.stage).toBe('tutorial');
    s = run(s, { type: 'next' });
    expect(s.session.stage).toBe('throw');
    s = run(s, { type: 'throwDone', score: 85 });
    expect(s.session).toMatchObject({ stage: 'reveal', dartScore: 85 });
    s = run(s, { type: 'next' });
    expect(s.session.stage).toBe('claim');
    s = run(s, { type: 'next' });
    expect(s.session.stage).toBe('attract');
    expect(s.session.correct).toBe(0);
    expect(s.playersServed).toBe(1);
    expect(s.session.nickname).toBe(''); // the next player picks their own
  });

  it('still gives one dart when every answer is wrong', () => {
    const s = run(
      challenge(),
      ...START,
      ...['q1', 'q2', 'q3'].flatMap((id) => [answer(id, false), { type: 'resultClosed' } as SessionAction]),
    );
    expect(s.session).toMatchObject({ stage: 'dartsEarned', dartsEarned: 1 });
  });

  it('counts a double-reported answer once', () => {
    const s = run(challenge(), ...START, answer('q1', true), answer('q1', true));
    expect(s.session.questionIds).toEqual(['q1']);
    expect(s.session.correct).toBe(1);
  });

  it('ignores answers outside the spin stage', () => {
    const s = run(challenge(), answer('q1', true));
    expect(s.session.correct).toBe(0);
  });

  it('honours a different number of questions per player', () => {
    const s = run(
      initialState({ mode: 'challenge', questionsPerPlayer: 1 }),
      ...START,
      answer('q1', true),
      { type: 'resultClosed' },
    );
    expect(s.session).toMatchObject({ stage: 'dartsEarned', dartsEarned: 1 });
  });

  it('switching mode starts a fresh session', () => {
    const s = run(challenge(), ...START, answer('q1', true), { type: 'updateSettings', patch: { mode: 'freeplay' } });
    expect(s.config.mode).toBe('freeplay');
    expect(s.session).toMatchObject({ stage: 'spin', correct: 0 });
  });

  it('challenge is the default mode', () => {
    expect(initialState().session.stage).toBe('attract');
  });

  it('a pace change applies to the current player without restarting', () => {
    let s = run(challenge(), ...START, answer('q1', true), { type: 'resultClosed' });
    s = run(s, { type: 'updateSettings', patch: { questionsPerPlayer: 2 } });
    expect(s.session).toMatchObject({ stage: 'spin', correct: 1 });
    s = run(s, answer('q2', true), { type: 'resultClosed' });
    expect(s.session).toMatchObject({ stage: 'dartsEarned', dartsEarned: 2 });
  });

  it('developer jump to a Part 2 stage fills in darts earned', () => {
    const s = run(challenge(), { type: 'goto', stage: 'throw' });
    expect(s.session).toMatchObject({ stage: 'throw', dartsEarned: 1 });
  });
});

describe('testing shortcut: darts for a jumped-to turn', () => {
  it('goto with darts sets the turn size (1-5 only)', async () => {
    const { initialState, sessionReducer } = await import('./session');
    const s = sessionReducer(initialState({}), { type: 'goto', stage: 'throw', darts: 5 });
    expect(s.session.dartsEarned).toBe(5);
    expect(sessionReducer(initialState({}), { type: 'goto', stage: 'throw', darts: 9 }).session.dartsEarned).toBe(1);
  });
});

describe('Throw only (throwplay)', () => {
  it('starts on the darts with darts-per-round darts, and loops round after round with no card', () => {
    let s = initialState({ mode: 'throwplay', questionsPerPlayer: 3 });
    expect(s.session.stage).toBe('throw');
    expect(s.session.dartsEarned).toBe(3);
    s = sessionReducer(s, { type: 'throwDone', score: 64 });
    expect(s.session.stage).toBe('throw');
    expect(s.session.round).toBe(1);
    expect(s.session.card).toBeNull();
    expect(s.playersServed).toBe(1);
    s = sessionReducer(s, { type: 'throwDone', score: 20 });
    expect(s.session.round).toBe(2);
  });
  it('a new darts-per-round number starts a fresh round', () => {
    let s = initialState({ mode: 'throwplay', questionsPerPlayer: 3 });
    s = sessionReducer(s, { type: 'updateSettings', patch: { questionsPerPlayer: 5 } });
    expect(s.session.dartsEarned).toBe(5);
    expect(s.session.round).toBe(1);
  });
  it('switching modes from the staff menu', () => {
    let s = initialState({ mode: 'challenge' });
    s = sessionReducer(s, { type: 'updateSettings', patch: { mode: 'throwplay' } });
    expect(s.session.stage).toBe('throw');
    s = sessionReducer(s, { type: 'updateSettings', patch: { mode: 'freeplay' } });
    expect(s.session.stage).toBe('spin');
  });
});
