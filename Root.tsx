import React, { useCallback, useEffect, useRef } from 'react';
import App from './App';
import StagePlaceholder from './screens/StagePlaceholder';
import AttractScreen from './screens/AttractScreen';
import DartsEarned from './screens/DartsEarned';
import CardReveal from './screens/CardReveal';
import Claim from './screens/Claim';
import NamePick from './screens/NamePick';
import BoothMusic from './screens/BoothMusic';
import IdleGuard from './screens/IdleGuard';
import RecentCards from './screens/RecentCards';
import { CardData } from './cards/params';
import StaffMenu from './screens/StaffMenu';
import ThrowTest from './throw/ThrowTest';
import { getHandTracker } from './throw/handTracker';
import { useSession } from './session/SessionContext';
import { installButtonLayer } from './input/buttons';
import { setSoundsEnabled } from './throw/sfx';
import SoundGuard from './screens/SoundGuard';
import { startBoothDb } from './cards/outbox';
import { setStation } from './cards/booth';
import { startAutoBackup } from './session/stationBackup';
import { loadStore } from './cards/store';
import { watchTv } from './lib/tvMusic';

/**
 * Top of the app: shows the screen for the current session stage.
 * Part 1 (spin) is the original wheel, unchanged; it only reports each answer and
 * when its result screen closes. Part 2 is pinch practice for now (Phase 2).
 * Placeholders mark stages that later phases build.
 */
const Root: React.FC = () => {
  const { state, dispatch } = useSession();
  const { session, config } = state;
  const challenge = config.mode === 'challenge';

  // Button panel: debounce, learned buttons and game-controller panels (input/buttons.ts).
  const buttonsRef = useRef(config.buttons);
  buttonsRef.current = config.buttons;
  useEffect(() => installButtonLayer(() => buttonsRef.current), []);

  useEffect(() => setSoundsEnabled(config.sounds && config.sound !== 'silent'), [config.sounds, config.sound]);
  useEffect(() => setStation(config.station), [config.station]);
  // Layout lock on the wheel screen (from outside the wheel), and the station backup file.
  useEffect(() => startAutoBackup(), []);
  // Follow the TV's theme song: while the TV plays it, this laptop runs it silently in step.
  useEffect(() => {
    let stop: (() => void) | undefined;
    let alive = true;
    loadStore()
      .then((st) => {
        if (alive && st) stop = watchTv(st);
      })
      .catch(() => {});
    return () => {
      alive = false;
      stop?.();
    };
  }, []);
  // The card database (word codes and the wall), when one is set up; does nothing otherwise.
  useEffect(() => startBoothDb(), []);

  // Load the hand tracker in the background on the start screen, so Part 2 never waits.
  // The camera is not switched on by this.
  useEffect(() => {
    if (!challenge || session.stage !== 'attract') return;
    const ric = window.requestIdleCallback ?? ((cb: () => void) => window.setTimeout(cb, 1500));
    ric(() => getHandTracker().catch(() => {}));
  }, [challenge, session.stage]);

  const onAnswered = useCallback(
    (questionId: string, correct: boolean) => dispatch({ type: 'answered', questionId, correct }),
    [dispatch],
  );
  const onResultClosed = useCallback(() => dispatch({ type: 'resultClosed' }), [dispatch]);
  const next = useCallback(() => dispatch({ type: 'next' }), [dispatch]);
  const cardDrawn = useCallback((card: CardData) => dispatch({ type: 'cardDrawn', card }), [dispatch]);
  const start = useCallback(() => dispatch({ type: 'start' }), [dispatch]);
  const named = useCallback((nickname: string) => dispatch({ type: 'named', nickname }), [dispatch]);
  const idleReset = useCallback(() => dispatch({ type: 'reset' }), [dispatch]);
  const throwDone = useCallback((score: number) => dispatch({ type: 'throwDone', score }), [dispatch]);
  const setZone = useCallback((playZone: number) => dispatch({ type: 'updateSettings', patch: { playZone } }), [dispatch]);

  const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

  let screen: React.ReactNode;
  switch (session.stage) {
    case 'spin':
      screen = <App onAnswered={onAnswered} onResultClosed={onResultClosed} visualizerStyle={config.visualizerStyle} musicAllowed={config.sound === 'full'} />;
      break;
    case 'attract':
      screen = (
        <>
        <AttractScreen
          eyebrow="Common ICT Programme"
          title="Spin & Throw"
          tagline="Explore. Aim. Discover your future in IT."
          body={`Answer ${plural(config.questionsPerPlayer, 'question')} to earn darts, aim and throw with your hand, and discover your future in IT.`}
          steps={[
            { word: 'Explore', what: 'Spin & answer' },
            { word: 'Aim', what: 'Throw darts' },
            { word: 'Discover', what: 'The possibilities with IT (IT Card Adventure)' },
          ]}
          hint="Press to start"
          onContinue={start}
        />
        <RecentCards siteUrl={config.cardSiteUrl} />
        </>
      );
      break;
    case 'name':
      screen = <NamePick key={state.playersServed} onNamed={named} />;
      break;
    case 'dartsEarned':
      screen = <DartsEarned darts={session.dartsEarned} marks={session.marks} autoContinueSeconds={8} onContinue={next} />;
      break;
    case 'tutorial':
      screen = (
        <StagePlaceholder
          eyebrow="Part 2"
          title="Pinch and Throw"
          body="Pinch your thumb and first finger together to pick up a dart, aim, then flick towards the screen."
          hint="Got it"
          builtIn="Phase 5"
          onContinue={next}
        />
      );
      break;
    case 'throw':
      screen = (
        <ThrowTest dartsEarned={session.dartsEarned} zoneSize={config.playZone} onZoneChange={setZone} onContinue={throwDone} visualizerStyle={config.visualizerStyle} musicAllowed={config.sound === 'full'} freePlay={config.mode === 'throwplay'} round={session.round ?? 0} />
      );
      break;
    case 'reveal':
      screen = (
        <CardReveal
          card={session.card}
          accuracy={session.dartScore}
          correct={session.correct}
          questions={session.questionIds.length || config.questionsPerPlayer}
          nickname={session.nickname}
          onDrawn={cardDrawn}
          onContinue={next}
        />
      );
      break;
    case 'claim':
      screen = session.card ? (
        <Claim card={session.card} siteUrl={config.cardSiteUrl} seconds={config.claimSeconds} onDone={next} />
      ) : (
        <StagePlaceholder eyebrow="Take it with you" title="Scan to claim" body="No card yet: play a round first." hint="Next player" builtIn="testing" onContinue={next} />
      );
      break;
  }

  // Every booth screen except the wheel can be made bigger or smaller (staff menu → Screen size).
  const z = config.screenScale;
  const scaled =
    session.stage === 'spin' || z === 1 ? (
      screen
    ) : (
      <div style={{ width: `${100 / z}vw`, height: `${100 / z}vh`, transform: `scale(${z})`, transformOrigin: 'top left', overflow: 'hidden' }}>{screen}</div>
    );

  return (
    <>
      <div className={session.stage === 'spin' ? undefined : 'w-screen h-screen overflow-hidden'}>{scaled}</div>
      {challenge && <BoothMusic volume={config.sound === 'full' ? config.musicVolume : 0} />}
      <SoundGuard mode={config.sound} />
      <IdleGuard active={challenge && ['spin', 'tutorial', 'throw'].includes(session.stage)} seconds={config.idleSeconds} onTimeout={idleReset} />
      <StaffMenu />
    </>
  );
};

export default Root;
