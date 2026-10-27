import React, { useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import HoloCard, { HoloCardHandle } from '../HoloCard';
import { decodeCard } from '../code';
import { addExplorer } from '../explorer';
import { roleById, TRACKS } from '../roles';
import type { MyCard } from '../Collection';
import { Battle } from './Battle';
import { BattleState, effectOf, Fighter, makeFighter, RANKS, rosterFrom, startBattle, starsFor, teamBonus } from './engine';
import { BOSS_ID, Mission, MISSIONS } from './missions';
import {
  Art,
  btnGrey,
  btnRed,
  buzz,
  CSS,
  dayFor,
  missionColour,
  missionTag,
  Overlay,
  ProblemIcon,
  RankBadge,
  shortName,
  Stars,
  TypeChip,
} from './parts';
import { BOSS_UNLOCK, loadProgress, MissionProgress, recordResult, totalStars } from './progress';
import { TYPES } from './types';

/**
 * Level Up: Missions. A single-player, turn-based card battle on the phone with the cards
 * you've collected. Missions are real workplace problems, weak to certain skill types, so
 * sending the right careers is how you win. A 3-star win recruits a new career (an Explorer
 * card); beating the boss promotes your team (Intern → Junior → Senior → Lead).
 * Everything stays on this phone.
 */

export { RankBadge };

const TEAM_SIZE = 3;

// ---------- the Missions tab ----------

export const Missions: React.FC<{ list: MyCard[]; explored: number[]; onProgress?: () => void }> = ({ list, explored, onProgress }) => {
  const [progress, setProgress] = useState<MissionProgress>(loadProgress);
  const [open, setOpen] = useState<Mission | null>(null);
  const cleared = MISSIONS.filter((m) => m.id !== BOSS_ID && (progress.stars[m.id] ?? 0) > 0).length;
  const bossOpen = cleared >= BOSS_UNLOCK;
  const promoted = Object.values(progress.ranks).filter((r) => r > 0).length;

  return (
    <div className="flex flex-col gap-3" role="tabpanel">
      <style>{CSS}</style>
      <div className="text-center">
        <h2 className="text-3xl font-black italic uppercase tracking-tight leading-none pr-[0.15em] pb-1 text-transparent bg-clip-text bg-gradient-to-r from-red-600 via-orange-500 to-amber-500">
          Missions
        </h2>
        <p className="text-[13px] font-bold text-slate-300">Real IT problems. Send the right careers!</p>
        <div className="mt-2 flex justify-center gap-2 text-xs font-black">
          <span className="rounded-full bg-amber-400/15 text-amber-200 px-3 py-1">
            ★ {totalStars(progress)}/{MISSIONS.length * 3}
          </span>
          <span className="rounded-full bg-white/10 text-slate-200 px-3 py-1">
            ✓ {cleared}/{MISSIONS.length - 1}
          </span>
          {promoted > 0 && (
            <span className="rounded-full bg-orange-400/15 text-orange-200 px-3 py-1 inline-flex items-center gap-1">
              <RankBadge rank={1} size={11} /> {promoted}
            </span>
          )}
        </div>
        <p className="mt-2 text-[11px] font-bold text-slate-500">★★★ = recruit a new career · Beat the boss = promotion</p>
      </div>

      <div className="flex flex-col gap-2">
        {MISSIONS.map((m) => {
          const boss = m.id === BOSS_ID;
          const locked = boss && !bossOpen;
          const stars = progress.stars[m.id] ?? 0;
          return (
            <button
              key={m.id}
              disabled={locked}
              onClick={() => setOpen(m)}
              className={`relative text-left rounded-2xl border px-2.5 py-2 flex items-center gap-3 transition-transform active:scale-[0.97] ${
                boss ? 'border-red-500/60 bg-gradient-to-r from-red-600/25 to-orange-500/10 py-3' : 'border-white/10 bg-white/5'
              } ${locked ? 'opacity-70' : ''}`}
            >
              <ProblemIcon m={m} size={boss ? 58 : 48} />
              <span className="flex-1 min-w-0">
                <span className="flex items-center gap-1.5">
                  <span className="text-[9px] font-black tracking-wider rounded px-1.5 py-0.5" style={{ background: `${missionColour(m)}30`, color: missionColour(m), filter: 'brightness(1.3)' }}>
                    {missionTag(m)}
                  </span>
                  {stars > 0 && <span className="text-[10px] font-black text-emerald-300">✓</span>}
                </span>
                <span className={`block font-black leading-tight truncate ${boss ? 'text-[16px]' : 'text-[14px]'}`}>{shortName(m)}</span>
                <span className="mt-1 flex flex-wrap gap-1">
                  {locked ? (
                    <span className="flex items-center gap-1 text-[11px] font-black text-slate-300">
                      🔒
                      {Array.from({ length: BOSS_UNLOCK }, (_, i) => (
                        <i key={i} className={`block w-4 h-1.5 rounded-full ${i < cleared ? 'bg-emerald-400' : 'bg-white/15'}`} />
                      ))}
                    </span>
                  ) : boss ? (
                    <span className="text-[11px] font-black text-amber-200">Win = promotion for your team! ▲</span>
                  ) : (
                    m.weak.map((t) => <TypeChip key={t} type={t} mult="×2" />)
                  )}
                </span>
              </span>
              <Stars n={stars} />
            </button>
          );
        })}
      </div>

      {open && (
        <MissionFlow
          mission={open}
          list={list}
          explored={explored}
          progress={progress}
          onClose={() => {
            setOpen(null);
            setProgress(loadProgress());
            onProgress?.();
          }}
          onRecorded={setProgress}
        />
      )}
    </div>
  );
};

// ---------- one mission: team pick → battle → (promotion) → result ----------

interface Outcome {
  state: BattleState;
  stars: number;
  before: MissionProgress;
  after: MissionProgress;
}

const MissionFlow: React.FC<{
  mission: Mission;
  list: MyCard[];
  explored: number[];
  progress: MissionProgress;
  onClose: () => void;
  onRecorded: (p: MissionProgress) => void;
}> = ({ mission, list, explored, progress, onClose, onRecorded }) => {
  const [recruited, setRecruited] = useState<number[]>([]);
  const roster = useMemo(() => {
    const booth = list
      .map(({ c }) => decodeCard(c))
      .filter((d): d is NonNullable<typeof d> => !!d)
      .map((d) => ({ roleId: d.roleId, edition: d.edition }));
    return [makeFighter(0, 'starter', progress.ranks[0] ?? 0), ...rosterFrom(booth, [...explored, ...recruited], progress.ranks)];
  }, [list, explored, recruited, progress]);
  const owned = useMemo(() => new Set(roster.map((f) => f.roleId)), [roster]);

  const [team, setTeam] = useState<string[]>(() => suggestTeam(mission, roster));
  const [battle, setBattle] = useState<BattleState | null>(null);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [promoting, setPromoting] = useState(false);

  const start = () => {
    const fighters = team.map((k) => roster.find((f) => f.key === k)!).filter(Boolean);
    setOutcome(null);
    setBattle(startBattle(mission, fighters));
  };

  const finished = (s: BattleState) => {
    const stars = starsFor(s);
    const before = loadProgress();
    const boss = mission.id === BOSS_ID;
    const after = recordResult(mission.id, stars, s.team.map((f) => f.roleId), boss);
    onRecorded(after);
    setOutcome({ state: s, stars, before, after });
    setPromoting(boss && stars > 0);
  };

  if (outcome && promoting) return <Promotion outcome={outcome} onDone={() => setPromoting(false)} />;
  if (outcome)
    return (
      <Result
        outcome={outcome}
        owned={owned}
        onRecruit={(id) => {
          addExplorer([id]);
          setRecruited((r) => [...r, id]);
        }}
        onAgain={start}
        onTeam={() => {
          setBattle(null);
          setOutcome(null);
        }}
        onClose={onClose}
      />
    );
  if (battle) return <Battle state={battle} setState={setBattle} onDone={finished} onLeave={onClose} />;
  return <TeamPick mission={mission} roster={roster} team={team} setTeam={setTeam} onStart={start} onClose={onClose} best={progress.stars[mission.id] ?? 0} />;
};

/** A sensible first team: the cards whose skills best match the mission. */
function suggestTeam(m: Mission, roster: Fighter[]): string[] {
  const score = (f: Fighter) => f.moves.reduce((best, mv) => Math.max(best, effectOf(m, mv.type).mult), 0) * f.power + (m.heroes.includes(f.roleId) ? 3 : 0);
  return [...roster]
    .sort((a, b) => score(b) - score(a))
    .slice(0, TEAM_SIZE)
    .map((f) => f.key);
}

const TeamPick: React.FC<{
  mission: Mission;
  roster: Fighter[];
  team: string[];
  setTeam: (t: string[]) => void;
  onStart: () => void;
  onClose: () => void;
  best: number;
}> = ({ mission, roster, team, setTeam, onStart, onClose, best }) => {
  const chosen = team.map((k) => roster.find((f) => f.key === k)!).filter(Boolean);
  const bonus = teamBonus(chosen);
  const boss = mission.track === 'boss';
  const toggle = (k: string) => {
    if (team.includes(k)) setTeam(team.filter((x) => x !== k));
    else if (team.length < TEAM_SIZE) setTeam([...team, k]);
    else setTeam([...team.slice(1), k]);
  };
  return (
    <Overlay label={`Mission: ${mission.name}`} tint={missionColour(mission)}>
      <div className="flex items-center justify-between">
        <button onClick={onClose} className="text-sm font-bold text-slate-400 active:text-white">
          ‹ Missions
        </button>
        {best > 0 && <Stars n={best} />}
      </div>

      <div className="flex flex-col items-center text-center gap-1.5">
        <ProblemIcon m={mission} size={104} anim="m-bounce 2.4s ease-in-out infinite" />
        <span className="text-[10px] font-black tracking-[0.2em] rounded px-2 py-0.5" style={{ background: `${missionColour(mission)}30`, color: missionColour(mission), filter: 'brightness(1.3)' }}>
          {boss ? 'BOSS MISSION' : `${missionTag(mission)} MISSION`}
        </span>
        <h2 className="text-[26px] font-black italic uppercase tracking-tight leading-none pr-[0.15em]">{shortName(mission)}</h2>
        <p className="text-[13px] text-slate-300 leading-snug px-2">{mission.story}</p>
        <div className="flex flex-wrap justify-center gap-1.5 pt-1">
          {boss ? (
            <span className="rounded-full bg-amber-400/15 text-amber-200 px-3 py-1 text-[11px] font-black">New skill type = ×2 · Mix diplomas!</span>
          ) : (
            <>
              {mission.weak.map((t) => (
                <TypeChip key={t} type={t} mult="×2" />
              ))}
              {mission.resist.map((t) => (
                <span key={t} className="opacity-60">
                  <TypeChip type={t} mult="×½" />
                </span>
              ))}
            </>
          )}
        </div>
        <p className="text-[11px] font-bold text-slate-500">
          {mission.deadline} rounds · every card moves once a round
        </p>
      </div>

      <div className="flex items-center justify-between px-1 pt-1">
        <p className="text-[12px] font-black uppercase tracking-[0.2em] text-slate-300">
          Team {team.length}/{TEAM_SIZE}
        </p>
        {bonus > 0 && <span className="rounded-full bg-emerald-500/15 text-emerald-300 px-2.5 py-0.5 text-[11px] font-black">Mix bonus +{bonus} ⚡</span>}
      </div>

      <div className="grid grid-cols-3 gap-2.5">
        {roster.map((f) => {
          const pos = team.indexOf(f.key);
          const strong = !boss && f.moves.some((mv) => effectOf(mission, mv.type).mult > 1);
          return (
            <button
              key={f.key}
              onClick={() => toggle(f.key)}
              aria-pressed={pos >= 0}
              aria-label={f.name}
              className={`relative min-w-0 text-left rounded-xl p-1.5 transition-all ${pos >= 0 ? 'bg-red-600/25 ring-2 ring-red-500 -translate-y-0.5' : 'bg-white/5 active:bg-white/10'}`}
            >
              <Art f={f} style={strong ? { boxShadow: '0 0 14px 2px rgba(52,211,153,.55)' } : undefined} />
              {strong && <span className="absolute left-0.5 bottom-12 rounded-md bg-emerald-500 text-slate-950 px-1.5 py-0.5 text-[10px] font-black">×2</span>}
              {pos >= 0 && <span className="absolute top-0.5 right-0.5 w-6 h-6 rounded-full bg-red-600 text-xs font-black flex items-center justify-center shadow-lg">{pos + 1}</span>}
              <span className="block mt-1 text-[11px] font-bold leading-tight truncate">{f.name}</span>
              <span className="flex items-center justify-between text-[10px] font-black">
                <span className="text-amber-300">⚡{f.power}</span>
                <span className="flex gap-0.5">
                  {f.moves.map((mv, i) => (
                    <span key={i} className="text-[9px]" style={{ opacity: boss || effectOf(mission, mv.type).mult > 1 ? 1 : 0.35 }} title={mv.name}>
                      {TYPES[mv.type].icon}
                    </span>
                  ))}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      <div className="sticky bottom-0 -mx-4 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] bg-slate-950/90 backdrop-blur mt-auto">
        <button onClick={onStart} disabled={team.length === 0} className={`w-full ${btnRed} text-base`}>
          Go! ▸
        </button>
      </div>
    </Overlay>
  );
};

// ---------- promotion (after beating the boss) ----------

const Promotion: React.FC<{ outcome: Outcome; onDone: () => void }> = ({ outcome, onDone }) => {
  const team = outcome.state.team;
  const [i, setI] = useState(0);
  const f = team[i];
  const before = outcome.before.ranks[f.roleId] ?? 0;
  const after = outcome.after.ranks[f.roleId] ?? 0;
  const up = after > before;

  useEffect(() => {
    const t1 = window.setTimeout(() => confetti({ particleCount: up ? 120 : 50, spread: 90, origin: { y: 0.42 }, colors: ['#facc15', '#fb923c', '#ffffff', '#dc2626'] }), 900);
    buzz([30, 60, 30, 60, 80]);
    return () => window.clearTimeout(t1);
  }, [i, up]);

  const next = () => (i < team.length - 1 ? setI(i + 1) : onDone());
  const fUp = { ...f, rank: after };
  return (
    <Overlay label="Promotion" tint="#facc15">
      <button onClick={next} className="flex-1 flex flex-col items-center justify-center gap-4 text-center min-h-[85vh]" aria-label="Next">
        <p className="text-[12px] font-black uppercase tracking-[0.3em] text-amber-200">
          Boss beaten · {i + 1}/{team.length}
        </p>
        <div className="relative" key={i}>
          <div
            className="absolute left-1/2 top-1/2 w-[420px] h-[420px] pointer-events-none opacity-60"
            style={{
              background: 'repeating-conic-gradient(from 0deg, rgba(250,204,21,.35) 0deg 10deg, transparent 10deg 24deg)',
              maskImage: 'radial-gradient(circle, black 20%, transparent 65%)',
              WebkitMaskImage: 'radial-gradient(circle, black 20%, transparent 65%)',
              animation: 'm-rays 14s linear infinite',
            }}
          />
          <div style={{ animation: 'm-spin-in 1100ms cubic-bezier(.2,.8,.3,1) both', width: 170 }}>
            <Art f={fUp} style={{ boxShadow: '0 0 40px 8px rgba(250,204,21,.5)' }} />
          </div>
        </div>
        <div key={`t${i}`} style={{ animation: 'm-stamp 500ms 1000ms ease-out both' }} className="flex flex-col items-center gap-1">
          <p className="text-4xl font-black italic uppercase tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-amber-300 via-yellow-200 to-amber-400 pr-1">{up ? 'Promoted!' : 'Top rank!'}</p>
          <span className="scale-150 my-1">
            <RankBadge rank={after} size={18} />
          </span>
          <p className="text-lg font-black">
            {RANKS[after]} {f.name}
          </p>
          {up && (
            <p className="text-sm font-bold text-amber-200">
              {RANKS[before]} → {RANKS[after]} · ⚡ +2
            </p>
          )}
        </div>
        <span className="mt-4 text-[11px] font-black uppercase tracking-widest text-slate-500 animate-pulse">Tap to continue</span>
      </button>
    </Overlay>
  );
};

// ---------- the result ----------

const Result: React.FC<{
  outcome: Outcome;
  owned: Set<number>;
  onRecruit: (roleId: number) => void;
  onAgain: () => void;
  onTeam: () => void;
  onClose: () => void;
}> = ({ outcome, owned, onRecruit, onAgain, onTeam, onClose }) => {
  const { state: s, stars, before, after } = outcome;
  const won = stars > 0;
  const m = s.mission;
  const yours = new Set(s.team.map((f) => f.roleId));
  const mvp = [...s.team].sort((a, b) => (s.dealt[b.key] ?? 0) - (s.dealt[a.key] ?? 0))[0];
  const mvpNow = { ...mvp, rank: after.ranks[mvp.roleId] ?? mvp.rank };
  const clearedBefore = MISSIONS.filter((x) => x.id !== BOSS_ID && (before.stars[x.id] ?? 0) > 0).length;
  const clearedAfter = MISSIONS.filter((x) => x.id !== BOSS_ID && (after.stars[x.id] ?? 0) > 0).length;
  const bossJustOpened = clearedBefore < BOSS_UNLOCK && clearedAfter >= BOSS_UNLOCK;
  // Careers you could recruit: who really does this job, that you don't have yet (fixed when the result opens).
  const [candidates] = useState(() => m.heroes.filter((id) => !owned.has(id)).slice(0, 3));

  useEffect(() => {
    if (!won) return;
    const t = window.setTimeout(() => confetti({ particleCount: 50 + stars * 30, spread: 75, origin: { y: 0.25 }, colors: ['#dc2626', '#f97316', '#f59e0b', '#ffffff'] }), 300);
    return () => window.clearTimeout(t);
  }, [won, stars]);

  return (
    <Overlay label="Mission result" tint={won ? '#f59e0b' : '#64748b'}>
      <div className="text-center flex flex-col items-center gap-1 pt-2">
        <h2
          className={`text-4xl font-black italic uppercase tracking-tight leading-none pr-[0.15em] pb-1 ${won ? 'text-transparent bg-clip-text bg-gradient-to-r from-red-600 via-orange-500 to-amber-500' : 'text-slate-200'}`}
          style={{ animation: 'm-stamp 450ms ease-out both' }}
        >
          {won ? 'Mission complete!' : 'Time up!'}
        </h2>
        {won ? <Stars n={stars} size="text-5xl" animate /> : <ProblemIcon m={m} size={72} anim="m-bounce 1.2s ease-in-out infinite" />}
        {(s.perfects > 0 || s.combos > 0 || s.question === 'right') && (
          <div className="flex flex-wrap justify-center gap-1.5 pt-1 text-[11px] font-black" style={{ animation: 'm-in 400ms 1300ms ease-out both' }}>
            {s.perfects > 0 && <span className="rounded-full bg-emerald-500/15 text-emerald-200 px-2.5 py-1">🎯 {s.perfects} perfect</span>}
            {s.combos > 0 && <span className="rounded-full bg-fuchsia-500/15 text-fuchsia-200 px-2.5 py-1">🌈 {s.combos} team combo</span>}
            {s.question === 'right' && <span className="rounded-full bg-cyan-400/15 text-cyan-200 px-2.5 py-1">🧠 Curveball solved</span>}
          </div>
        )}
      </div>

      {won && stars === 3 && <Recruit candidates={candidates} onRecruit={onRecruit} />}
      {won && stars < 3 && candidates.length > 0 && (
        <p className="text-center text-[12px] font-black text-cyan-200/80 rounded-2xl bg-cyan-400/5 border border-cyan-300/20 px-3 py-2">🎁 Get ★★★ to recruit a new career!</p>
      )}

      {/* A day in the job, from the card that did the most */}
      <div className="flex items-end gap-3" style={{ animation: 'm-in 400ms 600ms ease-out both' }}>
        <div className="w-[84px] shrink-0">
          <Art f={mvpNow} />
          {won && <p className="mt-1 text-center text-[10px] font-black uppercase tracking-wider text-amber-300">★ Star player</p>}
        </div>
        <div className="relative flex-1 rounded-2xl rounded-bl-sm bg-white text-slate-900 px-3 py-2.5 mb-5 shadow-xl">
          <p className="text-[10px] font-black uppercase tracking-[0.15em] text-red-600">A day as a {mvp.name}</p>
          <p className="text-[13px] font-semibold leading-snug">“{dayFor(mvp)}”</p>
          <span className="absolute -left-1.5 bottom-0 w-3 h-3 bg-white rotate-45" />
        </div>
      </div>

      {/* Who really fixes this */}
      <div className="rounded-2xl border border-cyan-300/30 bg-cyan-300/5 p-3 flex flex-col gap-2" style={{ animation: 'm-in 400ms 900ms ease-out both' }}>
        <p className="text-[11px] font-black uppercase tracking-[0.2em] text-cyan-200">💼 In real life</p>
        <p className="text-[13px] leading-snug text-slate-200">{m.realLife}</p>
        <div className="flex flex-wrap gap-1.5">
          {m.heroes.map((id) => (
            <span key={id} className={`text-[11px] font-bold rounded-full px-2 py-0.5 ${yours.has(id) ? 'bg-emerald-500/20 text-emerald-200' : 'bg-white/10 text-slate-300'}`}>
              {yours.has(id) ? '✓ ' : ''}
              {roleById(id).name}
            </span>
          ))}
        </div>
      </div>

      {!won && (
        <div className="flex flex-wrap items-center justify-center gap-1.5 rounded-2xl bg-amber-500/10 px-3 py-2 text-[12px] font-black text-amber-100">
          💡 Try
          {m.track === 'boss' ? <span>a new skill type with every move</span> : m.weak.map((t) => <TypeChip key={t} type={t} mult="×2" />)}
          <span>· tap in the green!</span>
        </div>
      )}
      {won && m.track !== 'boss' && (
        <p className="text-center text-[12px] font-bold text-slate-400">
          {clearedAfter < BOSS_UNLOCK ? (
            <>
              🔒 Boss: {clearedAfter}/{BOSS_UNLOCK} cleared · win it to get promoted ▲
            </>
          ) : bossJustOpened ? (
            <span className="text-red-200">🔓 Boss unlocked! Win it to get promoted ▲</span>
          ) : null}
        </p>
      )}

      <div className="flex flex-col gap-2 mt-auto pt-2">
        <div className="flex gap-2">
          <button onClick={onAgain} className={`flex-1 ${btnRed}`}>
            {won ? '↻ Again' : '↻ Retry'}
          </button>
          <button onClick={onTeam} className={`flex-1 ${btnGrey}`}>
            Team
          </button>
        </div>
        <button onClick={onClose} className={btnGrey}>
          All missions
        </button>
      </div>
    </Overlay>
  );
};

// ---------- recruiting a new career after a 3-star win ----------

/** Face-down cards of the careers who'd really do this job; pick one and it flips into your set. */
const Recruit: React.FC<{ candidates: number[]; onRecruit: (roleId: number) => void }> = ({ candidates, onRecruit }) => {
  const [picked, setPicked] = useState<number | null>(null);
  const cardRef = useRef<HoloCardHandle>(null);

  useEffect(() => {
    if (picked === null) return;
    onRecruit(picked);
    const t = window.setTimeout(async () => {
      await cardRef.current?.spin(2, 1300);
      confetti({ particleCount: 110, spread: 80, origin: { y: 0.4 }, colors: ['#a5f3fc', '#22d3ee', '#f97316', '#ffffff'] });
      buzz([30, 50, 30, 50, 90]);
    }, 250);
    return () => window.clearTimeout(t);
  }, [picked]); // eslint-disable-line react-hooks/exhaustive-deps

  if (candidates.length === 0) {
    return (
      <p className="text-center text-[12px] font-black text-cyan-200 rounded-2xl bg-cyan-400/10 border border-cyan-300/30 px-3 py-2" style={{ animation: 'm-in 400ms 1500ms ease-out both' }}>
        🎉 You already have every career for this mission!
      </p>
    );
  }

  return (
    <div className="rounded-3xl border-2 border-cyan-300/50 bg-gradient-to-b from-cyan-400/15 to-transparent p-3 flex flex-col items-center gap-3 text-center" style={{ animation: 'm-in 400ms 1500ms ease-out both' }}>
      {picked === null ? (
        <>
          <p className="text-xl font-black italic uppercase text-cyan-100">🎁 Recruit a career!</p>
          <p className="text-[12px] font-bold text-slate-300 -mt-2">Pick one to join your collection</p>
          <div className="flex justify-center gap-2.5">
            {candidates.map((id, i) => {
              const f = makeFighter(id, 'explorer');
              const track = TRACKS[roleById(id).track];
              return (
                <button key={id} onClick={() => setPicked(id)} className="w-[92px] flex flex-col items-center gap-1 active:scale-95 transition-transform" style={{ animation: `m-bounce 1.6s ${i * 200}ms ease-in-out infinite` }}>
                  {/* Face-down: the card back in the diploma's colour */}
                  <div className="w-full aspect-[2/3] rounded-lg p-[3px] shadow-lg shadow-cyan-500/20" style={{ background: 'linear-gradient(150deg, #a5f3fc, #0e7490)' }}>
                    <div className="w-full h-full rounded-md flex flex-col items-center justify-center gap-1" style={{ background: `radial-gradient(circle at 50% 40%, ${track.colour}aa, #020617 80%)` }}>
                      <span className="text-3xl font-black text-white/90">?</span>
                      <span className="text-[9px] font-black tracking-widest text-white/70">{track.abbr}</span>
                    </div>
                  </div>
                  <span className="text-[11px] font-black leading-tight">{f.name}</span>
                </button>
              );
            })}
          </div>
        </>
      ) : (
        <>
          <HoloCard ref={cardRef} card={{ roleId: picked, edition: 'common', serial: 0, accuracy: 0, correct: 0, questions: 0 }} width={170} explorer startFlipped idle tapToFlip />
          <div style={{ animation: 'm-stamp 450ms 1500ms ease-out both' }}>
            <p className="text-2xl font-black italic uppercase text-cyan-100">New recruit!</p>
            <p className="text-sm font-black">{roleById(picked).name}</p>
            <p className="text-[11px] font-bold text-slate-400">Explorer card · ready for your next mission</p>
          </div>
        </>
      )}
    </div>
  );
};

export default Missions;
