import React, { useCallback } from 'react';
import App from './App';
import StagePlaceholder from './screens/StagePlaceholder';
import DevBar from './screens/DevBar';
import WebcamSpike from './throw/WebcamSpike';
import { useSession } from './session/SessionContext';

/**
 * Top of the app: shows the screen for the current session stage.
 * Part 1 (spin) is the existing wheel, unchanged. Part 2 is the webcam spike for now.
 * The other stages are placeholders that later phases replace.
 */
const Root: React.FC = () => {
  const { state, dispatch } = useSession();
  const { session, config } = state;

  const onAnswered = useCallback(
    (questionId: string, correct: boolean) => dispatch({ type: 'answered', questionId, correct }),
    [dispatch],
  );
  const onResultClosed = useCallback(() => dispatch({ type: 'resultClosed' }), [dispatch]);
  const next = useCallback(() => dispatch({ type: 'next' }), [dispatch]);
  const start = useCallback(() => dispatch({ type: 'start' }), [dispatch]);
  const throwDone = useCallback(() => dispatch({ type: 'throwDone', score: 0 }), [dispatch]);

  const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

  let screen: React.ReactNode;
  switch (session.stage) {
    case 'spin':
      screen = <App onAnswered={onAnswered} onResultClosed={onResultClosed} />;
      break;
    case 'attract':
      screen = (
        <StagePlaceholder
          eyebrow="Common ICT Programme"
          title="Spin & Throw"
          body={`Answer ${plural(config.questionsPerPlayer, 'question')} to earn darts, then throw them with your hand.`}
          hint="Press OK to start"
          builtIn="Phase 9"
          onContinue={start}
        />
      );
      break;
    case 'dartsEarned':
      screen = (
        <StagePlaceholder
          eyebrow="Part 1 complete"
          title={`You earned ${plural(session.dartsEarned, 'dart')}!`}
          body={`${session.correct} of ${session.questionIds.length} correct`}
          hint="Continue"
          builtIn="Phase 1"
          onContinue={next}
        />
      );
      break;
    case 'tutorial':
      screen = (
        <StagePlaceholder
          eyebrow="Part 2 · Throw"
          title="Pinch to grab"
          body="Pinch your thumb and first finger together to pick up a dart, aim, then flick towards the screen."
          hint="Got it"
          builtIn="Phase 5"
          onContinue={next}
        />
      );
      break;
    case 'throw':
      screen = <WebcamSpike dartsEarned={session.dartsEarned} onContinue={throwDone} />;
      break;
    case 'reveal':
      screen = (
        <StagePlaceholder
          eyebrow="Your reward"
          title="IT career card"
          body={`Dart score: ${session.dartScore} · Quiz: ${session.correct} / ${session.questionIds.length}`}
          hint="Continue"
          builtIn="Phase 7"
          onContinue={next}
        />
      );
      break;
    case 'claim':
      screen = (
        <StagePlaceholder
          eyebrow="Take it with you"
          title="Scan to claim"
          body="A QR code for this player's card appears here."
          hint="Next player"
          builtIn="Phase 7"
          onContinue={next}
        />
      );
      break;
  }

  return (
    <>
      {screen}
      <DevBar />
    </>
  );
};

export default Root;
