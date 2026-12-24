import React, { useEffect, useMemo, useState } from 'react';
import { ROLES, TRACKS, type TrackId } from './roles';

/**
 * Lightweight, entirely local play modes. No Firebase writes, camera, claim codes,
 * card grants or rarity changes. Existing Missions, unlocks and badges stay separate.
 * Questions are curated instructional drafts, not an assessment bank.
 */
export type ArcadeMode = 'quick' | 'puzzle' | 'incident' | 'relay';
export const ARCADE_MODES: { id: ArcadeMode; name: string; icon: string; description: string; duration: string }[] = [
  { id: 'quick', name: 'Quick Draw', icon: '⚡', description: 'Beat the clock. Pick the right career for each IT challenge.', duration: '60 seconds' },
  { id: 'puzzle', name: 'Puzzle Lab', icon: '🧩', description: 'Put real-world troubleshooting steps in the right order.', duration: '3 puzzles' },
  { id: 'incident', name: 'Incident Response', icon: '🚨', description: 'Your choices change the incident. Contain it before it escalates.', duration: '3 decisions' },
  { id: 'relay', name: 'Diploma Relay', icon: '🔗', description: 'Build a five-diploma response team, one expertise at a time.', duration: '5 hand-offs' },
];

type Prompt = { situation: string; right: number; why: string };
export const QUICK_PROMPTS: Prompt[] = [
  { situation: 'The app works on desktop but the buttons overlap on phones. Who should investigate?', right: 2, why: 'Web & Mobile Developers work on responsive layouts across devices.' },
  { situation: 'A new banking app must send transactions securely. Who designs the payment connection?', right: 22, why: 'Digital Payments Engineers build reliable and secure payment systems.' },
  { situation: 'An unfamiliar login appears in the security logs at midnight. Who investigates first?', right: 11, why: 'Security Analysts monitor events and respond to suspicious activity.' },
  { situation: 'A prediction model needs training and deployment. Who leads the machine-learning implementation?', right: 8, why: 'AI/ML Engineers train, evaluate and deploy machine-learning solutions.' },
  { situation: 'A cloud system must handle a surprise surge in visitors. Who configures its scaling?', right: 16, why: 'Cloud Engineers manage cloud platforms and scaling.' },
  { situation: 'A software release is failing automated checks. Who maintains the deployment pipeline?', right: 19, why: 'DevOps Engineers streamline builds, testing and deployment.' },
  { situation: 'A digital evidence trail needs to be preserved and examined. Who takes charge?', right: 14, why: 'Digital Forensics Investigators examine evidence and trace events.' },
  { situation: 'A payments team needs to spot unusual financial patterns. Who analyses those flows?', right: 24, why: 'AML Data Analysts analyse suspicious financial activity.' },
  { situation: 'A team needs a dashboard that explains changing sales figures. Who builds the insights?', right: 6, why: 'Data Analysts turn data into understandable insights.' },
  { situation: 'A prototype chatbot keeps producing unreliable answers. Who improves its safeguards?', right: 10, why: 'Generative AI Developers build and test practical applications using GenAI.' },
  { situation: 'We need to design the overall structure of a large cloud application. Who leads the blueprint?', right: 20, why: 'Cloud Solutions Architects design reliable and scalable cloud systems.' },
  { situation: 'Testers keep discovering regressions before an app release. Who coordinates quality checks?', right: 5, why: 'Software QA Testers plan tests and track software defects.' },
];
export type Puzzle = { title: string; context: string; steps: readonly string[]; lesson: string };
export const PUZZLES: readonly Puzzle[] = [
  { title: 'Find an app bug', context: 'A newly released app crashes. Rebuild a sensible quality-assurance workflow.', steps: ['Reproduce the issue', 'Record evidence and steps', 'Fix the underlying cause', 'Retest the affected feature'], lesson: 'Reliable software repairs depend on reproducible evidence and retesting.' },
  { title: 'Respond to phishing', context: 'An employee has clicked a suspicious link. Put the response in order.', steps: ['Report the suspicious activity', 'Contain affected access', 'Investigate the evidence', 'Restore and strengthen protections'], lesson: 'Containment comes before recovery; maintain evidence while investigating.' },
  { title: 'Deploy a cloud change', context: 'Prepare a low-risk software update for users.', steps: ['Review the proposed change', 'Run automated tests', 'Deploy with monitoring', 'Verify service health'], lesson: 'Test before release and confirm system health afterwards.' },
  { title: 'Make a data insight', context: 'Leadership wants to understand why customer complaints are rising.', steps: ['Gather relevant records', 'Clean and validate the data', 'Analyse patterns', 'Explain findings and limitations'], lesson: 'An insight is only as reliable as the evidence behind it.' },
  { title: 'Secure a payment', context: 'A new e-payment integration is ready for a checkout test.', steps: ['Confirm transaction requirements', 'Validate the integration in a test environment', 'Check security and error handling', 'Monitor real transactions after launch'], lesson: 'Payment safety includes requirements, testing and ongoing monitoring.' },
];

export type IncidentChoice = { text: string; right: boolean; feedback: string };
export type IncidentCase = {
  title: string; setup: string; stages: readonly { question: string; options: readonly IncidentChoice[] }[];
};
export const INCIDENTS: readonly IncidentCase[] = [
  { title: 'Suspicious account access', setup: 'Multiple unusual sign-ins are detected on the school platform.', stages: [
    { question: 'What is your first response?', options: [
      { text: 'Check alerts and restrict suspicious sessions', right: true, feedback: 'Good containment. Security Analysts can investigate while access is limited.' },
      { text: 'Post all account details publicly', right: false, feedback: 'That exposes sensitive information. The investigation now faces added risk.' },
      { text: 'Ignore the alerts until tomorrow', right: false, feedback: 'The suspicious activity continues without containment.' },
    ] },
    { question: 'The investigation needs reliable evidence. What next?', options: [
      { text: 'Preserve relevant logs for forensics', right: true, feedback: 'Preserving evidence supports an accurate investigation.' },
      { text: 'Delete all logs to free storage', right: false, feedback: 'Deleting logs removes evidence needed to understand the incident.' },
      { text: 'Reset unrelated systems first', right: false, feedback: 'Unfocused changes can complicate the incident response.' },
    ] },
    { question: 'The threat is contained. What completes the response?', options: [
      { text: 'Patch the weakness and monitor recovery', right: true, feedback: 'Recovery includes remediation and continued monitoring.' },
      { text: 'Restore access without checking the cause', right: false, feedback: 'The same weakness could be exploited again.' },
      { text: 'Share access credentials with everyone', right: false, feedback: 'Shared credentials create more security risk.' },
    ] },
  ] },
  { title: 'Payment outage', setup: 'A checkout service starts returning failures during a rush.', stages: [
    { question: 'How do you begin?', options: [
      { text: 'Check payment service health and errors', right: true, feedback: 'The team identifies the failing component before changing live systems.' },
      { text: 'Retry every failed charge without checks', right: false, feedback: 'Blind retries can risk duplicate charges.' },
      { text: 'Delete transaction records', right: false, feedback: 'Transaction records are needed for reconciliation.' },
    ] },
    { question: 'A gateway integration is failing. Who should support the response?', options: [
      { text: 'Bring in the Digital Payments Engineer', right: true, feedback: 'The specialist can troubleshoot the payment integration.' },
      { text: 'Disable every security validation', right: false, feedback: 'Security checks should not be bypassed to restore service.' },
      { text: 'Ignore failed-payment reports', right: false, feedback: 'Customers and merchants continue to be affected.' },
    ] },
    { question: 'Payments are flowing again. What next?', options: [
      { text: 'Reconcile transactions and monitor for duplicates', right: true, feedback: 'Verification helps ensure accurate and safe recovery.' },
      { text: 'Declare victory without checking settlements', right: false, feedback: 'The financial records may still contain errors.' },
      { text: 'Turn off monitoring permanently', right: false, feedback: 'Future failures would become harder to detect.' },
    ] },
  ] },
  { title: 'AI support chatbot failure', setup: 'An AI assistant has begun giving confident but incorrect answers.', stages: [
    { question: 'What is the safest initial response?', options: [
      { text: 'Limit unsafe responses and log examples', right: true, feedback: 'Collecting examples while reducing exposure supports a responsible fix.' },
      { text: 'Let it continue with no review', right: false, feedback: 'Incorrect answers can mislead more users.' },
      { text: 'Invent additional answers to hide mistakes', right: false, feedback: 'Unverified answers make the reliability problem worse.' },
    ] },
    { question: 'How do you identify the problem?', options: [
      { text: 'Evaluate failures against known reference answers', right: true, feedback: 'Systematic evaluation reveals patterns and weaknesses.' },
      { text: 'Assume every response is accurate', right: false, feedback: 'A confidence-sounding response is not proof of correctness.' },
      { text: 'Delete the evaluation data', right: false, feedback: 'Removing test evidence makes improvement harder.' },
    ] },
    { question: 'What makes the release safer?', options: [
      { text: 'Add safeguards and retest before rollout', right: true, feedback: 'Responsible AI development requires testing and monitoring.' },
      { text: 'Skip tests because the demo looks good', right: false, feedback: 'A good demo does not demonstrate real-world reliability.' },
      { text: 'Promise the model can never make mistakes', right: false, feedback: 'AI systems can remain imperfect even after improvements.' },
    ] },
  ] },
];

export type RelayStage = { track: TrackId; task: string; reason: string };
export const RELAYS: readonly { title: string; stages: readonly RelayStage[] }[] = [
  { title: 'Launch a secure digital storefront', stages: [
    { track: 'it', task: 'Build the customer-facing shopping application.', reason: 'IT professionals build the user application.' },
    { track: 'cloud', task: 'Keep the application online during a launch rush.', reason: 'Cloud professionals manage scalable infrastructure.' },
    { track: 'cyber', task: 'Assess the storefront for security threats.', reason: 'Cybersecurity specialists protect its systems and data.' },
    { track: 'fintech', task: 'Integrate and validate checkout transactions.', reason: 'FinTech professionals handle payment integrations.' },
    { track: 'ai', task: 'Analyse the launch results and customer trends.', reason: 'AI and Analytics professionals interpret the data.' },
  ] },
  { title: 'Restore a city service app', stages: [
    { track: 'cyber', task: 'Check whether suspicious access caused the failure.', reason: 'Security investigation establishes whether an attack occurred.' },
    { track: 'cloud', task: 'Restore reliable hosting and network operations.', reason: 'Cloud and infrastructure engineers restore service availability.' },
    { track: 'it', task: 'Fix the application fault and release a patch.', reason: 'Software specialists repair application behaviour.' },
    { track: 'ai', task: 'Analyse incident patterns to prevent recurring faults.', reason: 'Data specialists identify recurring trends.' },
    { track: 'fintech', task: 'Verify that affected billing transactions were processed correctly.', reason: 'FinTech specialists reconcile payment-related flows.' },
  ] },
  { title: 'Build a responsible digital banking assistant', stages: [
    { track: 'fintech', task: 'Identify the digital banking and transaction requirements.', reason: 'FinTech specialists understand financial systems and flows.' },
    { track: 'ai', task: 'Develop and evaluate the assistant’s responses.', reason: 'AI professionals implement and assess model behaviour.' },
    { track: 'cyber', task: 'Protect private financial information from misuse.', reason: 'Cybersecurity specialists secure sensitive data.' },
    { track: 'it', task: 'Build the accessible mobile and web interfaces.', reason: 'IT professionals develop user-facing applications.' },
    { track: 'cloud', task: 'Deploy monitoring and reliable cloud operations.', reason: 'Cloud professionals keep production systems running.' },
  ] },
];

export const selectQuickChoices = (right: number): number[] => {
  const correct = ROLES.find((role) => role.id === right);
  if (!correct) throw new Error('Unknown correct career');
  const others = ROLES.filter((role) => role.id !== right && role.track !== correct.track);
  // Stable distractors: do not accidentally change the correct answer with random IDs.
  return [right, others[(right * 7) % others.length].id, others[(right * 11 + 3) % others.length].id];
};
export const shuffled = <T,>(items: readonly T[]): T[] => {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const SCORE_KEY = 'cipArcadeBestV1';
export function loadArcadeBest(): Record<ArcadeMode, number> {
  const empty = { quick: 0, puzzle: 0, incident: 0, relay: 0 };
  try {
    const raw = JSON.parse(localStorage.getItem(SCORE_KEY) ?? 'null');
    if (!raw || typeof raw !== 'object') return empty;
    for (const mode of ARCADE_MODES) {
      const n = Number(raw[mode.id]);
      if (Number.isFinite(n)) empty[mode.id] = Math.max(0, Math.min(100, Math.floor(n)));
    }
  } catch { /* unavailable private browsing/localStorage */ }
  return empty;
}
function saveBest(mode: ArcadeMode, score: number): Record<ArcadeMode, number> {
  const next = loadArcadeBest();
  next[mode] = Math.max(next[mode], score);
  try { localStorage.setItem(SCORE_KEY, JSON.stringify(next)); } catch { /* private mode */ }
  return next;
}

const choiceClass = 'w-full text-left rounded-xl bg-slate-800/80 border border-white/10 px-4 py-3 text-sm font-semibold text-white active:bg-slate-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-300 disabled:opacity-60';
const primaryClass = 'rounded-xl px-5 py-3 bg-orange-500 text-slate-950 font-black text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-300';
const mutedClass = 'rounded-xl px-4 py-2 bg-white/10 text-white font-bold text-sm';
const Surface: React.FC<{ children: React.ReactNode }> = ({ children }) =>
  <section className="rounded-3xl bg-[#10182A] border border-white/10 p-4 text-white flex flex-col gap-4">{children}</section>;

export const ArcadeModes: React.FC<{ onActiveChange?: (active: boolean) => void }> = ({ onActiveChange }) => {
  const [mode, setMode] = useState<ArcadeMode | null>(null);
  const [roundKey, setRoundKey] = useState(0);
  const [best, setBest] = useState(loadArcadeBest);
  const [done, setDone] = useState<number | null>(null);
  const [index, setIndex] = useState(0);
  const [points, setPoints] = useState(0);
  const [feedback, setFeedback] = useState('');
  const [remaining, setRemaining] = useState(60);
  const [quickAnswered, setQuickAnswered] = useState(0);
  const [shuffle, setShuffle] = useState<number[]>([]);
  const [lastRun, setLastRun] = useState<ArcadeMode | null>(null);
  const [incidentRisk, setIncidentRisk] = useState(0);
  const questions = useMemo(() => shuffled(QUICK_PROMPTS), [roundKey]);
  const puzzles = useMemo(() => shuffled(PUZZLES).slice(0, 3), [roundKey]);
  const incident = useMemo(() => INCIDENTS[Math.floor(Math.random() * INCIDENTS.length)], [roundKey]);
  const relay = useMemo(() => RELAYS[Math.floor(Math.random() * RELAYS.length)], [roundKey]);
  const currentPuzzle = puzzles[index];
  const initialPuzzleOrder = useMemo(() => {
    if (!currentPuzzle) return [] as number[];
    const order = shuffled(currentPuzzle.steps.map((_, i) => i));
    // Never hand the player a puzzle that is already solved.
    if (order.every((n, i) => n === i)) order.push(order.shift()!);
    return order;
  }, [currentPuzzle]);

  useEffect(() => { onActiveChange?.(mode !== null); }, [mode, onActiveChange]);
  useEffect(() => {
    if (mode !== 'quick' || done !== null || feedback || remaining <= 0) return;
    const t = window.setInterval(() => setRemaining((n) => Math.max(0, n - 1)), 1000);
    return () => window.clearInterval(t);
  }, [mode, done, remaining, feedback]);
  useEffect(() => {
    if (mode !== 'quick' || remaining > 0 || done !== null) return;
    const score = Math.round((points / Math.max(1, quickAnswered)) * 100);
    setDone(score);
    setBest(saveBest('quick', score));
  }, [mode, remaining, done, points, quickAnswered]);

  const reset = (chosen: ArcadeMode) => {
    setMode(chosen); setDone(null); setIndex(0); setPoints(0);
    setFeedback(''); setRemaining(60); setQuickAnswered(0);
    setShuffle([]); setIncidentRisk(0); setRoundKey((n) => n + 1);
  };
  const finish = (score: number) => {
    if (!mode) return;
    setDone(score); setBest(saveBest(mode, score)); setLastRun(mode);
  };
  const leave = () => { setMode(null); setDone(null); setFeedback(''); };
  const answerQuick = (id: number) => {
    if (feedback || done !== null) return;
    const q = questions[index % questions.length];
    const correct = id === q.right;
    const nextPoints = points + (correct ? 1 : 0);
    const attempts = quickAnswered + 1;
    setPoints(nextPoints); setQuickAnswered(attempts);
    setFeedback((correct ? 'Correct. ' : 'Not quite. ') + q.why);
    // A short answer reveal; the clock remains paused during feedback.
  };
  const nextQuick = () => {
    setFeedback('');
    if (quickAnswered >= 8) finish(Math.round((points / 8) * 100));
    else setIndex((n) => n + 1);
  };
  const puzzleSteps = shuffle.length ? shuffle : initialPuzzleOrder;
  const moveStep = (at: number, delta: number) => {
    const target = at + delta;
    if (feedback || target < 0 || target >= puzzleSteps.length) return;
    const next = [...puzzleSteps]; [next[at], next[target]] = [next[target], next[at]]; setShuffle(next);
  };
  const submitPuzzle = () => {
    const correct = puzzleSteps.every((n, i) => n === i);
    setPoints((n) => n + (correct ? 1 : 0));
    setFeedback((correct ? 'Correct sequence. ' : 'Review the sequence. ') + currentPuzzle.lesson);
  };
  const nextPuzzle = () => {
    setFeedback('');
    if (index === puzzles.length - 1) finish(Math.round((points / puzzles.length) * 100));
    else { setIndex((n) => n + 1); setShuffle([]); }
  };
  const selectIncident = (choice: IncidentChoice) => {
    if (feedback) return;
    setPoints((n) => n + (choice.right ? 1 : 0));
    setIncidentRisk((n) => n + (choice.right ? 0 : 1));
    setFeedback(choice.feedback);
  };
  const nextIncident = () => {
    setFeedback('');
    if (index === incident.stages.length - 1) finish(Math.round((points / incident.stages.length) * 100));
    else setIndex((n) => n + 1);
  };
  const selectRelay = (id: TrackId) => {
    if (feedback) return;
    const stage = relay.stages[index];
    setPoints((n) => n + (stage.track === id ? 1 : 0));
    setFeedback((stage.track === id ? 'Correct. ' : TRACKS[stage.track].abbr + ' is the best match. ') + stage.reason);
  };
  const nextRelay = () => {
    setFeedback('');
    if (index === relay.stages.length - 1) finish(Math.round((points / relay.stages.length) * 100));
    else setIndex((n) => n + 1);
  };

  if (mode === null) return <Surface>
    <div>
      <p className="text-xs uppercase tracking-widest font-black text-orange-300">Play another way</p>
      <h2 className="font-black text-xl">Arcade modes</h2>
      <p className="text-xs text-slate-400 mt-1">Short challenges for exploring IT careers. Your founding badges and cards stay unchanged.</p>
    </div>
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
      {ARCADE_MODES.map((m) => <button key={m.id} type="button" onClick={() => reset(m.id)} className="rounded-2xl border border-white/10 bg-white/5 p-3 text-left flex flex-col gap-1 active:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-300">
        <span className="font-black text-base">{m.icon} {m.name}</span>
        <span className="text-xs text-slate-300">{m.description}</span>
        <span className="text-xs text-orange-200 mt-1">{m.duration} · Best {best[m.id]}%</span>
      </button>)}
    </div>
    {lastRun && <p className="text-xs text-slate-400">Last played: {ARCADE_MODES.find((m) => m.id === lastRun)?.name}. Try a different mode for a new challenge.</p>}
  </Surface>;

  const heading = ARCADE_MODES.find((m) => m.id === mode)!;
  const max = mode === 'quick' ? 8 : mode === 'puzzle' ? puzzles.length : mode === 'incident' ? incident.stages.length : relay.stages.length;
  return <Surface>
    <div className="flex items-center justify-between gap-2">
      <h2 className="font-black text-lg">{heading.icon} {heading.name}</h2>
      <button type="button" className={mutedClass} onClick={leave}>All modes</button>
    </div>
    {done !== null ? <>
      <div role="status" aria-live="polite" className="text-center py-4">
        <p className="text-5xl font-black text-amber-300">{done}%</p>
        <p className="font-bold mt-2">{done === 100 ? 'Perfect response!' : done >= 60 ? 'Mission complete!' : 'Keep exploring — every attempt teaches something.'}</p>
        <p className="text-xs text-slate-400 mt-2">Personal best: {best[mode]}% · Saved on this device</p>
      </div>
      <div className="flex gap-2 flex-wrap justify-center"><button className={primaryClass} onClick={() => reset(mode)}>Play again</button><button className={mutedClass} onClick={leave}>Choose another mode</button></div>
      <p className="text-xs text-slate-400 text-center">No cards, rarity or diploma badges are changed by arcade scores.</p>
    </> : <>
      <div className="flex justify-between text-xs font-black text-slate-300">
        <span>Challenge {Math.min(index + 1, max)} / {max}</span><span>{mode === 'quick' ? remaining + 's left' : points + ' correct'}</span>
      </div>
      {mode === 'quick' && (() => {
        const q = questions[index % questions.length];
        const choices = selectQuickChoices(q.right).map((id) => ROLES.find((r) => r.id === id)!);
        // Stable order across timer re-renders; no option jumps while the player chooses.
        choices.sort((a, b) => ((a.id * 17 + index) % 37) - ((b.id * 17 + index) % 37));
        return <><h3 className="text-base font-bold">{q.situation}</h3><div className="flex flex-col gap-2">
          {choices.map((r) => <button type="button" disabled={!!feedback} className={choiceClass} key={r.id} onClick={() => answerQuick(r.id)}>{r.name}</button>)}
        </div></>;
      })()}
      {mode === 'puzzle' && <>
        <h3 className="text-base font-bold">{currentPuzzle.title}</h3>
        <p className="text-sm text-slate-300">{currentPuzzle.context}</p>
        <p className="text-xs text-slate-400">Arrange the steps from first to last using the arrow buttons.</p>
        <ol className="flex flex-col gap-2">{puzzleSteps.map((n, at) => <li className="flex gap-2 items-center bg-white/5 rounded-xl px-3 py-2" key={n}>
          <span className="text-sm font-black text-orange-200">{at + 1}.</span><span className="flex-1 text-sm">{currentPuzzle.steps[n]}</span>
          <button type="button" aria-label={'Move step '+(at + 1)+' up'} disabled={at === 0 || !!feedback} className="rounded bg-white/10 px-2 py-1 disabled:opacity-30" onClick={() => moveStep(at, -1)}>↑</button>
          <button type="button" aria-label={'Move step '+(at + 1)+' down'} disabled={at === puzzleSteps.length - 1 || !!feedback} className="rounded bg-white/10 px-2 py-1 disabled:opacity-30" onClick={() => moveStep(at, 1)}>↓</button>
        </li>)}</ol>
        {!feedback && <button type="button" className={primaryClass} onClick={submitPuzzle}>Check sequence</button>}
      </>}
      {mode === 'incident' && <>
        <h3 className="font-black">{incident.title}</h3>
        <p className="text-sm text-slate-300">{incident.setup}</p>
        <p className="text-xs font-black text-orange-200">Risk level: {incidentRisk === 0 ? 'Controlled' : incidentRisk === 1 ? 'Elevated' : 'Critical'}</p>
        {incidentRisk > 0 && <p className="text-xs text-amber-200">Earlier decisions increased the risk. The team must now contain the consequences before recovering.</p>}
        <h4 className="font-bold">{incident.stages[index].question}</h4>
        <div className="flex flex-col gap-2">{incident.stages[index].options.map((v) => <button key={v.text} type="button" className={choiceClass} disabled={!!feedback} onClick={() => selectIncident(v)}>{v.text}</button>)}</div>
      </>}
      {mode === 'relay' && <>
        <h3 className="font-black">{relay.title}</h3>
        <p className="text-sm text-slate-300">{relay.stages[index].task}</p>
        <p className="text-xs text-slate-400">Select the diploma best placed to lead this stage.</p>
        <div className="grid grid-cols-1 gap-2">{(Object.keys(TRACKS) as TrackId[]).map((t) => <button key={t} type="button" className={choiceClass} disabled={!!feedback} onClick={() => selectRelay(t)}>{TRACKS[t].abbr} · {TRACKS[t].name}</button>)}</div>
      </>}
      {!!feedback && <div role="status" aria-live="polite" className="rounded-xl bg-cyan-950/50 border border-cyan-400/20 p-3">
        <p className="text-sm text-cyan-100">{feedback}</p>
        <button type="button" className={primaryClass + ' mt-3'} onClick={mode === 'quick' ? nextQuick : mode === 'puzzle' ? nextPuzzle : mode === 'incident' ? nextIncident : nextRelay}>{index + 1 >= max ? 'See results' : 'Continue'}</button>
      </div>}
    </>}
  </Surface>;
};
export default ArcadeModes;
