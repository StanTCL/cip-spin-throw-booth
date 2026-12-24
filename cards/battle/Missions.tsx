import React, { useEffect, useMemo, useRef, useState } from "react";
import confetti from "canvas-confetti";
import { decodeCard } from "../code";
import { addExplorer } from "../explorer";
import { logPhoneUnlock } from "../phoneStats";
import { randomRole, roleById } from "../roles";
import type { MyCard } from "../Collection";
import { Battle } from "./Battle";
import { CardPack, PackPicture, XpBonus, type PackCard, type PackRarity } from "./Pack";
import { GOAL_LOOK, IconTile, LevelMark, MiniPack, Ribbon, Ring, StarRow, SURFACE, tile } from "./polish";
import { BookOpen, Brain, Briefcase, CalendarCheck, ChevronsUp, Clock, Dices, Flame, Gift, Infinity as InfinityIcon, Lock, LockOpen, Play, Skull, Star, TriangleAlert } from "lucide-react";
import { claimDaily, dailyStatus, dailyTick, untilMidnight, type DailyDone, type Open } from "./dailyMissions";
import { pendingPrizes, type Prize } from "./shiftBoard";
import { ShiftBoard, ShiftSubmit } from "./Leaderboard";
import {
  Daily,
  dailyFor,
  localDate,
  modifierLabel,
  shiftHp,
  shiftLevel,
  shiftCurveball,
  shiftPlan,
  shiftMission,
  yesterdayOf,
} from "./daily";
import {
  BattleOptions,
  BattleState,
  earnedStars,
  effectOf,
  Fighter,
  isOverqualified,
  Level,
  LEVEL_ORDER,
  LEVELS,
  makeFighter,
  Modifier,
  RANKS,
  rosterFrom,
  startBattle,
  starsFor,
  teamBonus,
  teamPower,
} from "./engine";
import { BOSS_ID, curveballsOf, Mission, MISSIONS } from "./missions";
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
} from "./parts";
import {
  addXp,
  BOSS_UNLOCK,
  levelOpen,
  loadProgress,
  missionStars,
  MissionProgress,
  recordDaily,
  recordResult,
  recordShift,
  claimPack,
  markBossTry,
  bossTriedToday,
  packTakenToday,
  claimPromotion,
  saveUpgrade,
  starsOf,
  totalStars,
} from "./progress";
import { TYPES } from "./types";
import { drawMission } from "./draw";
import { bossBeaten, bossMission, bossReady, nextSpot, rowOpen, STAGE_COUNT, stageCleared, stageIndex, stageLabel, stageMission, stageOpen, STAGES, stagesCleared } from "./stages";
import { RARITY_LADDER, readyCount, upgradeStatus } from "./upgrade";
import { EDITION_STYLE, type Edition } from "../edition";
import { EXPLORER_STYLE } from "../explorer";

/**
 * Level Up: Missions. A single-player, turn-based card battle on the phone with the cards
 * you've collected. Missions are real workplace problems, weak to certain skill types, so
 * sending the right careers is how you win.
 *
 * - Three levels per mission (Intern, Pro, Expert), each with its own 3 stars. A team stronger
 *   than a level's power limit is "overqualified": at most 1 star and no card pack there.
 * - ★★★ on Pro or Expert, the boss and the daily challenge give card packs (random careers;
 *   duplicates become experience). Beating the boss promotes the team.
 * - Daily challenge (one mission a day with a twist) and an endless shift (how many problems
 *   can one team fix in a row?). Career medals for winning each level with a career.
 * Everything stays on this phone.
 */

export { RankBadge };

const TEAM_SIZE = 3;
/** A curveball for this mission: never the one asked last time it was played on this phone. */
const LAST_CB = "cipLastCurveball";
function nextCurveball(m: Mission) {
  const all = curveballsOf(m);
  let last: Record<string, string> = {};
  try {
    last = JSON.parse(localStorage.getItem(LAST_CB) || "{}") || {};
  } catch {
    /* ignore */
  }
  const pool = all.length > 1 ? all.filter((c) => c.text !== last[m.id]) : all;
  const cb = pool[Math.floor(Math.random() * pool.length)];
  try {
    localStorage.setItem(LAST_CB, JSON.stringify({ ...last, [m.id]: cb.text }));
  } catch {
    /* ignore */
  }
  return cb;
}

/** Plays per visit to a mission: the first try and 2 retries. */
const MAX_PLAYS = 3;
/** Cards in the boss's pack, by level: Intern a single card, Pro a booster of 2, Expert of 3. */
const BOSS_PACK: Record<Level, number> = { intern: 1, pro: 2, expert: 3 };
const MEDALS = ["", "🥉", "🥈", "🥇"];
const MEDAL_NAMES = ["", "Bronze", "Silver", "Gold"];

type Mode =
  | { kind: "mission"; mission: Mission; level?: Level }
  | { kind: "daily"; daily: Daily }
  | { kind: "shift" };

const clearedCount = (p: MissionProgress) =>
  MISSIONS.filter((m) => m.id !== BOSS_ID && missionStars(p, m.id) > 0).length;

/**
 * Features appear one at a time, so a first-time player only sees missions, teams and skills:
 * levels after the first win, the daily challenge after 3 missions, the endless shift after the boss.
 */
const DAILY_UNLOCK = 3;
function features(p: MissionProgress) {
  return {
    levels: p.wins > 0 || totalStars(p) > 0,
    daily: clearedCount(p) >= DAILY_UNLOCK,
    shift: missionStars(p, BOSS_ID) > 0,
    boss: bossReady(p, "intern"),
  };
}
type Feature = keyof ReturnType<typeof features>;

const SEEN_KEY = "cipMissionsSeen";
function seenFeatures(): Feature[] {
  try {
    return JSON.parse(localStorage.getItem(SEEN_KEY) ?? "[]");
  } catch {
    return [];
  }
}
function markSeen(f: Feature) {
  try {
    const now = seenFeatures();
    if (!now.includes(f))
      localStorage.setItem(SEEN_KEY, JSON.stringify([...now, f]));
  } catch {
    /* ignore */
  }
}

/** The career quiz, from the collection: how many unlocks are left today and how to open one. */
export interface QuizEntry {
  left: number;
  open: () => void;
}
const QuizContext = React.createContext<QuizEntry | null>(null);

/** The progress chips under the Missions title: a word under each; tap one to see what it means. */
const StatChips: React.FC<{ stats: { id: string; chip: React.ReactNode; label: string; cls: string; help: string }[] }> = ({ stats }) => {
  const [open, setOpen] = useState<string | null>(null);
  const help = stats.find((x) => x.id === open)?.help;
  return (
    <div className="mt-2 flex flex-col items-center gap-2">
      <div className="flex flex-wrap justify-center gap-2">
        {stats.map((x) => (
          <button key={x.id} data-stat-chip={x.id} onClick={() => setOpen(open === x.id ? null : x.id)} className="flex flex-col items-center gap-0.5 active:scale-95 transition-transform" aria-expanded={open === x.id}>
            <span className={`rounded-full px-3 py-1 text-xs font-black ${x.cls} ${open === x.id ? "ring-1 ring-white/50" : ""}`}>{x.chip}</span>
            <span className="text-[10px] font-black uppercase tracking-[0.15em] text-slate-500">{x.label}</span>
          </button>
        ))}
      </div>
      {help && (
        <p data-stat-help className="max-w-xs rounded-2xl bg-white/[.06] px-3 py-2 text-[12px] font-bold text-slate-300 leading-snug" style={{ animation: "m-in 200ms ease-out both" }}>
          {help}
        </p>
      )}
    </div>
  );
};

/** "Next: …" hint, with a lock. */
const NextUp: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <p className="self-center inline-flex items-center gap-1.5 rounded-full bg-white/5 px-3 py-1.5 text-[12px] font-black text-slate-400" style={{ boxShadow: "inset 0 0 0 1px rgba(255,255,255,.08)" }}>
    <Lock className="w-3.5 h-3.5 shrink-0" strokeWidth={2.6} />
    <span>{children}</span>
  </p>
);

const NewBadge: React.FC = () => (
  <span
    className="absolute -top-2 -right-1 z-10 rounded-full bg-gradient-to-r from-pink-500 to-rose-500 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-white shadow-lg shadow-pink-500/40"
    style={{ animation: "m-bounce 1s ease-in-out infinite" }}
  >
    New!
  </span>
);

// ---------- the Missions tab ----------

export const Missions: React.FC<{
  list: MyCard[];
  explored: number[];
  onProgress?: () => void;
  onUnlockMore?: () => void;
  /** The career quiz (offered after an Intern win). */
  quiz?: QuizEntry | null;
}> = ({ list, explored, onProgress, onUnlockMore, quiz = null }) => {
  const [progress, setProgress] = useState<MissionProgress>(loadProgress);
  const [mode, setMode] = useState<Mode | null>(null);
  const [seen, setSeen] = useState<Feature[]>(seenFeatures);
  const on = features(progress);
  const isNew = (f: Feature) => on[f] && !seen.includes(f);
  /** Only one NEW tag at a time: the first new thing, top to bottom. */
  const firstNew = (["levels", "daily", "shift", "boss"] as Feature[]).find((f) => isNew(f));
  const see = (f: Feature) => {
    markSeen(f);
    setSeen(seenFeatures());
  };
  const cleared = clearedCount(progress);
  const bossOpen = cleared >= BOSS_UNLOCK;
  const promoted = Object.values(progress.ranks).filter((r) => r > 0).length;
  const today = localDate();
  const daily = useMemo(() => dailyFor(today), [today]);
  const dailyDone = progress.daily.lastWon === today;
  const streak =
    progress.daily.lastWon === today || progress.daily.lastWon === yesterdayOf()
      ? progress.daily.streak
      : 0;
  const twist = modifierLabel(daily.modifier);
  const [upgrading, setUpgrading] = useState(false);
  const homeRoster = useMemo(() => buildRoster(list, explored, progress), [list, explored, progress]);
  const canUpgrade = readyCount(homeRoster, progress);
  // The Endless shift leaderboard: a top-3 finish waiting to be collected.
  const [prizes, setPrizes] = useState<Prize[]>([]);
  useEffect(() => {
    let alive = true;
    pendingPrizes().then((p) => alive && setPrizes(p));
    return () => {
      alive = false;
    };
  }, []);
  const prize = prizes[0];
  // Daily missions: three small goals a day, a card pack for all three.
  const [dailyOpen, setDailyOpen] = useState(false);
  const open: Open = { played: rowOpen(progress, "pro"), dailyChallenge: on.daily, shift: on.shift, quiz: !!quiz && quiz.left > 0 };
  const dm = dailyStatus(open);

  if (prize)
    return (
      <ShiftPrizeView
        prize={prize}
        owned={ownedMap(homeRoster)}
        onGot={(id, isNew) => {
          if (isNew) {
            addExplorer([id]);
            logPhoneUnlock("pack", id);
          } else setProgress(addXp(id));
          onProgress?.();
        }}
        onDone={() => setPrizes((p) => p.slice(1))}
      />
    );

  if (dailyOpen)
    return (
      <DailyMissions
        open={open}
        owned={ownedMap(homeRoster)}
        onGot={(id, isNew) => {
          if (isNew) {
            addExplorer([id]);
            logPhoneUnlock("pack", id);
          } else setProgress(addXp(id));
          onProgress?.();
        }}
        onClose={() => setDailyOpen(false)}
      />
    );

  if (upgrading)
    return (
      <Upgrades
        roster={homeRoster}
        progress={progress}
        onChange={(p) => {
          setProgress(p);
          onProgress?.();
        }}
        onClose={() => setUpgrading(false)}
      />
    );

  return (
    <div className="flex flex-col gap-3" role="tabpanel">
      <style>{CSS}</style>
      <div className="text-center">
        <h2 className="text-3xl font-black italic uppercase tracking-tight leading-none pr-[0.15em] pb-1 text-transparent bg-clip-text bg-gradient-to-r from-red-600 via-orange-500 to-amber-500">
          Missions
        </h2>
        <p className="text-[13px] font-bold text-slate-300">
          Real IT problems. Send the right careers!
        </p>
        <StatChips
          stats={[
            { id: "stars", chip: <>★ {totalStars(progress)}/{MISSIONS.length * 9}</>, label: "stars", cls: "bg-amber-400/15 text-amber-200",
              help: `Stars earned: up to 3 on each level (Intern, Pro, Expert) of all ${MISSIONS.length} missions, boss included. Your best result on each level counts.` },
            { id: "solved", chip: <>✓ {cleared}/{MISSIONS.length - 1}</>, label: "solved", cls: "bg-white/10 text-slate-200",
              help: `Missions solved: how many of the ${MISSIONS.length - 1} ordinary missions you've won at least once. Clear a level's ${STAGE_COUNT} stages with ★★★ to face its boss.` },
            ...(promoted > 0
              ? [{ id: "promoted", chip: <span className="inline-flex items-center gap-1"><RankBadge rank={1} size={11} /> {promoted}</span>, label: "promoted", cls: "bg-orange-400/15 text-orange-200",
                  help: "Careers promoted by beating the boss (Junior, Senior, Lead). Promoted careers are stronger, and higher ranks are needed for Rare, Epic and Legendary upgrades." }]
              : []),
          ]}
        />
      </div>

      {/* Daily missions and upgrades: two tiles side by side */}
      <div className={`grid gap-2 ${progress.wins > 0 ? "grid-cols-2" : "grid-cols-1"}`}>
        <button
          data-daily-missions
          onClick={() => setDailyOpen(true)}
          className="relative rounded-3xl p-3 text-left flex flex-col gap-2 active:scale-[0.97] transition-transform overflow-hidden"
          style={tile(dm.allDone && !dm.claimed ? "#34d399" : undefined)}
        >
          <span className="flex items-center gap-2.5">
            <Ring value={dm.doneCount / 3} size={50} colour={dm.claimed ? "#64748b" : "#34d399"}>
              <span className="text-[14px] font-black tabular-nums">{dm.doneCount}/3</span>
            </Ring>
            <span className="min-w-0 leading-tight">
              <span className="block text-[14px] font-black text-sky-100">Daily missions</span>
              <span className="flex items-center gap-1 text-[11px] font-bold text-slate-400">
                <Clock className="w-3 h-3" /> {untilMidnight()}
              </span>
            </span>
          </span>
          <span className="flex items-center gap-2 rounded-xl bg-black/25 px-2 py-1.5">
            <MiniPack size={24} glow={dm.allDone && !dm.claimed} />
            <span className="text-[11px] font-black leading-tight text-slate-200">
              {dm.claimed ? "Claimed today ✓" : dm.allDone ? "Claim your pack!" : "Finish 3 for a pack"}
            </span>
          </span>
          {dm.allDone && !dm.claimed && (
            <span className="absolute right-2 top-2 w-3 h-3 rounded-full bg-emerald-400" style={{ animation: "m-bounce 1.1s ease-in-out infinite", boxShadow: "0 0 10px #34d399" }} />
          )}
        </button>

        {/* Rarity upgrades: wins, duplicates and ranks raise a card one rarity at a time */}
        {progress.wins > 0 && (
          <button
            onClick={() => setUpgrading(true)}
            className="relative rounded-3xl p-3 text-left flex flex-col gap-2 active:scale-[0.97] transition-transform overflow-hidden"
            style={tile(canUpgrade ? "#fbbf24" : undefined)}
          >
            <span className="flex items-center gap-2.5">
              <IconTile Icon={ChevronsUp} colour="#f59e0b" size={50} />
              <span className="min-w-0 leading-tight">
                <span className="block text-[14px] font-black text-amber-100">Upgrade rarity</span>
                <span className="block text-[11px] font-bold text-slate-400">Up to Legendary</span>
              </span>
            </span>
            <span className="flex items-center gap-2 rounded-xl bg-black/25 px-2 py-1.5">
              <span className={`min-w-[24px] h-6 px-1.5 rounded-full text-[12px] font-black flex items-center justify-center ${canUpgrade ? "bg-amber-400 text-slate-950" : "bg-white/10 text-slate-400"}`}>
                {canUpgrade}
              </span>
              <span className="text-[11px] font-black leading-tight text-slate-200">{canUpgrade ? `card${canUpgrade === 1 ? "" : "s"} ready!` : "none ready yet"}</span>
            </span>
            {canUpgrade > 0 && (
              <span className="absolute right-2 top-2 w-3 h-3 rounded-full bg-amber-400" style={{ animation: "m-bounce 1.1s ease-in-out infinite", boxShadow: "0 0 10px #f59e0b" }} />
            )}
          </button>
        )}
      </div>

      {onUnlockMore &&
        new Set([...list.map(({ c }) => decodeCard(c)?.roleId), ...explored])
          .size < 3 && (
          <button
            onClick={onUnlockMore}
            className="rounded-2xl px-3 py-2.5 text-left flex items-center gap-3 active:scale-[0.98] transition-transform"
            style={tile()}
          >
            <IconTile Icon={Brain} colour="#22d3ee" size={40} />
            <span className="flex-1 text-[13px] font-black leading-snug text-cyan-100">
              Need a bigger team? Unlock more careers with the quiz
            </span>
            <span className="text-cyan-200 font-black">▸</span>
          </button>
        )}

      {/* What unlocks next (one line) */}
      {on.levels && !on.daily && (
        <NextUp>
          Next: <b className="text-slate-200">Daily challenge</b> · clear {DAILY_UNLOCK} missions ({cleared}/{DAILY_UNLOCK})
        </NextUp>
      )}
      {on.daily && !on.shift && (
        <NextUp>
          Next: <b className="text-slate-200">Endless shift</b> · beat the boss
        </NextUp>
      )}
      {isNew("levels") && (
        <button
          onClick={() => see("levels")}
          aria-label="Levels unlocked. Tap to close."
          className="relative rounded-3xl px-3 pt-3.5 pb-2.5 flex flex-col items-center gap-2.5"
          style={{
            animation: "m-stamp 450ms ease-out both",
            background: SURFACE.raised,
            boxShadow: "inset 0 0 0 1.5px rgba(251,146,60,.45)",
          }}
        >
          {firstNew === "levels" && <NewBadge />}
          <span className="flex items-center gap-2 text-[17px] font-black italic uppercase tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-red-400 via-orange-300 to-amber-200 pr-1">
            <LockOpen className="w-5 h-5 text-orange-300" strokeWidth={2.6} /> Levels unlocked!
          </span>
          <span className="grid grid-cols-3 gap-2 w-full">
            {LEVEL_ORDER.map((l, i) => (
              <span
                key={l}
                className="rounded-2xl py-2.5 flex flex-col items-center gap-1.5"
                style={{
                  background: SURFACE.panel,
                  boxShadow: `inset 0 0 0 1px ${LEVELS[l].colour}55`,
                  animation: `m-star 450ms ${200 + i * 150}ms cubic-bezier(.2,.9,.3,1.3) both`,
                }}
              >
                <LevelMark level={l} size={34} />
                <span className="text-[12px] font-black uppercase" style={{ color: LEVELS[l].colour, filter: "brightness(1.35)" }}>
                  {LEVELS[l].name}
                </span>
                <span className="flex items-center gap-1.5 h-5">
                  <StarRow n={3} size={10} />
                  <MiniPack size={18} />
                </span>
              </span>
            ))}
          </span>
          <span className="text-[11px] font-bold text-slate-400 flex items-center gap-1.5">
            ★★★ on any level earns a <MiniPack size={14} /> card pack (1 per mission a day)
          </span>
          <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">Tap to close</span>
        </button>
      )}

      {/* Daily challenge */}
      {on.daily && (
        <button
          onClick={() => {
            see("daily");
            setMode({ kind: "daily", daily });
          }}
          className="relative text-left rounded-3xl px-3 py-3 flex items-center gap-3 active:scale-[0.98] transition-transform"
          style={tile(dailyDone ? undefined : "rgba(103,232,249,.45)")}
        >
          <ProblemIcon m={daily.mission} size={52} />
          <span className="flex-1 min-w-0">
            <span className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-[0.2em] text-cyan-200">
              <CalendarCheck className="w-3.5 h-3.5" strokeWidth={2.6} /> Daily challenge
              {streak > 0 && (
                <span className="inline-flex items-center gap-0.5 rounded-full bg-orange-500/25 text-orange-200 px-1.5 py-[1px] tracking-normal">
                  <Flame className="w-3 h-3 fill-orange-400 text-orange-400" /> {streak}
                </span>
              )}
            </span>
            <span className="block text-[15px] font-black leading-tight truncate">
              {shortName(daily.mission)}
            </span>
            <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-black/30 px-2 py-0.5 text-[11px] font-black text-cyan-100">
              {twist.icon} {twist.text}
            </span>
          </span>
          <span className="shrink-0 text-center">
            {dailyDone ? (
              <span className="flex flex-col items-center gap-1 text-[10px] font-bold text-slate-400 leading-tight">
                <span className="w-8 h-8 rounded-full bg-emerald-400 text-slate-950 flex items-center justify-center text-base font-black">✓</span>
                new one
                <br />
                tomorrow
              </span>
            ) : (
              <span className="flex flex-col items-center gap-1">
                <MiniPack size={26} glow />
                <span className="rounded-full bg-orange-500 text-slate-950 px-3 py-1 text-[11px] font-black uppercase">Play</span>
              </span>
            )}
          </span>
          {firstNew === "daily" && <NewBadge />}
        </button>
      )}

      {/* Endless shift */}
      {on.shift && (
        <button
          onClick={() => {
            see("shift");
            setMode({ kind: "shift" });
          }}
          className="relative text-left rounded-3xl px-3 py-2.5 flex items-center gap-3 active:scale-[0.98] transition-transform"
          style={tile()}
        >
          <IconTile Icon={InfinityIcon} colour="#e879f9" size={52} />
          <span className="flex-1 min-w-0">
            <span className="block text-[10px] font-black uppercase tracking-[0.2em] text-fuchsia-200">
              Endless shift
            </span>
            <span className="block text-[15px] font-black leading-tight">
              How many problems can you fix?
            </span>
            <span className="text-[11px] font-bold text-slate-400">
              {progress.shiftBest > 0
                ? `Your best: ${progress.shiftBest} fixed`
                : "One team, problem after problem"}
            </span>
          </span>
          <span className="text-fuchsia-200 font-black">▸</span>
          {firstNew === "shift" && <NewBadge />}
        </button>
      )}

      {/* The stage path: 5 stages a level, then its boss */}
      <StagePath
        progress={progress}
        today={today}
        newBoss={firstNew === "boss"}
        onPlay={(m, level) => {
          if (m.id === BOSS_ID) see("boss");
          setMode({ kind: "mission", mission: m, level });
        }}
      />

      {mode && (
        <QuizContext.Provider value={quiz}>
        <Flow
          mode={mode}
          levelsOn={on.levels}
          list={list}
          explored={explored}
          progress={progress}
          onClose={() => {
            setMode(null);
            setProgress(loadProgress());
            onProgress?.();
          }}
          onRecorded={setProgress}
        />
        </QuizContext.Provider>
      )}
    </div>
  );
};

// ---------- the stage path ----------

/**
 * Like a game world map: each level is a row of 5 stages and a boss. The next thing to play
 * sits on top as one big card (the screen's one glow); the rows show how far you are.
 */
const StagePath: React.FC<{
  progress: MissionProgress;
  today: string;
  newBoss: boolean;
  onPlay: (m: Mission, level: Level) => void;
}> = ({ progress, today, newBoss, onPlay }) => {
  const spot = nextSpot(progress);
  const rows = LEVEL_ORDER.filter((l, i) => rowOpen(progress, l) || (i > 0 && rowOpen(progress, LEVEL_ORDER[i - 1])));
  const hero = (() => {
    if (!spot)
      return (
        <div className="rounded-3xl p-4 text-center" style={{ background: SURFACE.raised, boxShadow: "inset 0 0 0 1.5px rgba(252,211,77,.5)" }}>
          <p className="text-[18px] font-black italic uppercase text-amber-200">Every level cleared!</p>
          <p className="text-[12px] font-bold text-slate-400 mt-1">Replay any stage below: ★★★ still wins a card pack once a day.</p>
        </div>
      );
    const boss = spot.stage === "boss";
    const m = boss ? bossMission() : stageMission(spot.level, spot.stage as number);
    const tried = boss && bossTriedToday(progress, spot.level, today);
    const st = starsOf(progress, m.id, spot.level);
    const glow = boss ? "248,113,113" : "255,138,61";
    return (
      <div
        data-next={boss ? "boss" : stageLabel(spot.level, spot.stage as number)}
        className="relative rounded-3xl p-4 flex flex-col gap-3"
        style={{ background: `radial-gradient(120% 90% at 85% 0%, rgba(${glow},.2), transparent 60%), ${SURFACE.raised}`, boxShadow: `inset 0 0 0 1.5px rgba(${glow},.5), 0 18px 44px -18px rgba(${glow},.55)` }}
      >
        <div className="flex items-center gap-3">
          <ProblemIcon m={m} size={58} anim={boss && newBoss ? "m-bounce 1.2s ease-in-out infinite" : undefined} />
          <div className="flex-1 min-w-0">
            <span className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-[0.2em]" style={{ color: boss ? "#fca5a5" : "#fdba74" }}>
              {boss ? <TriangleAlert className="w-3.5 h-3.5" strokeWidth={2.6} /> : <LevelMark level={spot.level} size={14} />}
              {boss ? `${LEVELS[spot.level].name} boss` : `Stage ${stageLabel(spot.level, spot.stage as number)} · ${LEVELS[spot.level].name}`}
            </span>
            <span className="block text-[18px] font-black leading-tight truncate">{shortName(m)}</span>
            <span className="block text-[11px] font-bold text-slate-400">
              {boss
                ? tried
                  ? "Today's try is used · back tomorrow"
                  : spot.level === "expert"
                    ? "1 try a day · the final boss"
                    : `1 try a day · win to open ${LEVELS[LEVEL_ORDER[LEVEL_ORDER.indexOf(spot.level) + 1]].name}`
                : st
                  ? `Best ${st}★ · get ★★★ to clear it`
                  : "Win with ★★★ to clear this stage"}
            </span>
          </div>
        </div>
        <button
          data-play-next
          disabled={!!tried}
          onClick={() => onPlay(m, spot.level)}
          className={`h-12 rounded-2xl text-[15px] font-black uppercase tracking-wide flex items-center justify-center gap-2 active:scale-[0.98] transition-transform disabled:opacity-45 ${boss ? "bg-red-500 text-white" : "bg-orange-500 text-slate-950"}`}
        >
          <Play className="w-4 h-4 fill-current" /> {boss ? "Fight the boss" : "Play"}
        </button>
        {boss && newBoss && <NewBadge />}
      </div>
    );
  })();

  return (
    <>
      {hero}
      <div className="rounded-3xl p-3 flex flex-col gap-4" style={tile()}>
        {rows.map((level) => {
          const open = rowOpen(progress, level);
          const done = stagesCleared(progress, level);
          const prev = LEVEL_ORDER[LEVEL_ORDER.indexOf(level) - 1];
          const colour = LEVELS[level].colour;
          const bm = bossMission();
          const bOpen = bossReady(progress, level);
          const bWon = bossBeaten(progress, level);
          const bTried = bossTriedToday(progress, level, today);
          const bHere = spot?.level === level && spot.stage === "boss";
          return (
            <div key={level} data-row={level} className={`flex flex-col gap-2 ${open ? "" : "opacity-55"}`}>
              <div className="flex items-center gap-2">
                <LevelMark level={level} size={18} dim={!open} />
                <span className="text-[12px] font-black uppercase tracking-wide" style={{ color: colour, filter: "brightness(1.3)" }}>
                  {LEVELS[level].name}
                </span>
                <span className="ml-auto text-[11px] font-black text-slate-400 tabular-nums">
                  {open ? `${done}/${STAGE_COUNT} stages${bWon ? " · boss ✓" : ""}` : `Beat the ${LEVELS[prev].name} boss to open`}
                </span>
              </div>
              <div className="relative grid grid-cols-6 gap-1 items-start">
                <span className="absolute left-[8%] right-[8%] top-[21px] h-[3px] rounded-full bg-white/10" />
                <span className="absolute left-[8%] top-[21px] h-[3px] rounded-full transition-all" style={{ width: `${(done / STAGE_COUNT) * 84}%`, background: colour }} />
                {STAGES[level].map((id, i) => {
                  const m = stageMission(level, i);
                  const op = stageOpen(progress, level, i);
                  const cl = stageCleared(progress, level, i);
                  const here = spot?.level === level && spot.stage === i;
                  const label = stageLabel(level, i);
                  return (
                    <button
                      key={id + i}
                      data-stage={label}
                      disabled={!op}
                      onClick={() => onPlay(m, level)}
                      aria-label={`Stage ${label}: ${shortName(m)}${cl ? ", cleared" : op ? "" : ", locked"}`}
                      className="relative flex flex-col items-center gap-1 active:scale-95 transition-transform disabled:active:scale-100"
                    >
                      <span
                        className="relative w-11 h-11 rounded-full flex items-center justify-center text-[20px]"
                        style={{
                          background: op ? SURFACE.top : SURFACE.panel,
                          boxShadow: here ? "0 0 0 2.5px #fb923c, 0 0 14px -2px #f97316" : cl ? `0 0 0 2px ${colour}` : "inset 0 0 0 1px rgba(148,163,184,.2)",
                        }}
                      >
                        {op ? m.icon : <Lock className="w-4 h-4 text-slate-500" strokeWidth={2.6} />}
                        {cl && (
                          <span className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-emerald-400 text-slate-950 text-[10px] font-black flex items-center justify-center">✓</span>
                        )}
                      </span>
                      <span className={`text-[10px] font-black tabular-nums ${here ? "text-orange-300" : "text-slate-400"}`}>{label}</span>
                      {op ? <StarRow n={starsOf(progress, m.id, level)} size={8} /> : <span className="h-2" />}
                    </button>
                  );
                })}
                <button
                  data-stage={`boss-${level}`}
                  disabled={!bOpen || bTried}
                  onClick={() => onPlay(bm, level)}
                  aria-label={`${LEVELS[level].name} boss${bWon ? ", beaten" : bOpen ? (bTried ? ", tried today" : "") : ", locked"}`}
                  className="relative flex flex-col items-center gap-1 active:scale-95 transition-transform disabled:active:scale-100"
                >
                  <span
                    className="relative w-11 h-11 rounded-xl flex items-center justify-center text-[20px]"
                    style={{
                      background: bOpen ? "rgba(127,29,29,.55)" : SURFACE.panel,
                      boxShadow: bHere && !bTried ? "0 0 0 2.5px #f87171, 0 0 14px -2px #ef4444" : bWon ? "0 0 0 2px #fcd34d" : "inset 0 0 0 1px rgba(248,113,113,.3)",
                      opacity: bTried && !bWon ? 0.6 : 1,
                    }}
                  >
                    {bOpen || bWon ? bm.icon : <Skull className="w-5 h-5 text-red-300/60" strokeWidth={2.4} />}
                    {bWon && (
                      <span className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-amber-300 text-slate-950 text-[10px] font-black flex items-center justify-center">✓</span>
                    )}
                  </span>
                  <span className="text-[10px] font-black uppercase text-red-300">{bTried && bOpen && !bWon ? "Tmrw" : "Boss"}</span>
                  <StarRow n={starsOf(progress, BOSS_ID, level)} size={8} />
                </button>
              </div>
            </div>
          );
        })}
        <p className="text-[11px] font-bold text-slate-500 text-center leading-snug">
          ★★★ clears a stage and wins a card pack (once a day). Tap any open stage to replay it.
        </p>
      </div>
    </>
  );
};

// ---------- next mission (random draw) and the mission log (not on the home screen now) ----------

const LevelChips: React.FC<{ progress: MissionProgress; m: Mission }> = ({ progress, m }) => (
  <span className="flex gap-1.5">
    {LEVEL_ORDER.map((l) => {
      const open = levelOpen(progress, m.id, l);
      const st = starsOf(progress, m.id, l);
      return (
        <span
          key={l}
          className={`inline-flex items-center gap-1 rounded-full pl-0.5 pr-1.5 py-0.5 ${open ? "" : "opacity-45"}`}
          style={{ background: `${LEVELS[l].colour}22`, boxShadow: `inset 0 0 0 1px ${LEVELS[l].colour}55` }}
          title={`${LEVELS[l].name}: ${st} stars`}
        >
          <LevelMark level={l} size={16} dim={!open} />
          {open ? <StarRow n={st} size={10} /> : <Lock className="w-3 h-3 text-slate-400" strokeWidth={2.6} />}
        </span>
      );
    })}
  </span>
);

const ROLL_MS = 1100;

/**
 * One big button: the icons flick past like a slot machine and land on a random mission
 * (new ones first). Then Play, or draw another.
 */
const MissionDraw: React.FC<{
  progress: MissionProgress;
  levelsOn: boolean;
  onPlay: (m: Mission) => void;
  /** The boss level, shown along the bottom of the panel. */
  boss?: React.ReactNode;
}> = ({ progress, levelsOn, onPlay, boss }) => {
  const pool = useMemo(() => MISSIONS.filter((m) => m.id !== BOSS_ID), []);
  const [phase, setPhase] = useState<"idle" | "rolling" | "picked">("idle");
  const [shown, setShown] = useState<Mission>(pool[0]);
  const [picked, setPicked] = useState<Mission | null>(null);
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);

  const roll = () => {
    if (phase === "rolling") return;
    const target = drawMission(progress, Math.random, picked?.id);
    setPhase("rolling");
    buzz(10);
    // Flick through the icons, slowing down, then land on the drawn one.
    let t = 0;
    let i = Math.floor(Math.random() * pool.length);
    for (let step = 0; t < ROLL_MS; step++) {
      t += 55 + step * step * 1.6;
      const m = pool[i++ % pool.length];
      timers.current.push(window.setTimeout(() => setShown(m), t));
    }
    timers.current.push(
      window.setTimeout(() => {
        setShown(target);
        setPicked(target);
        setPhase("picked");
        buzz([20, 40, 20]);
      }, t + 120),
    );
  };

  const m = phase === "picked" && picked ? picked : shown;
  const isNewOne = phase === "picked" && picked && missionStars(progress, picked.id) === 0;

  if (phase === "idle")
    return (
      <div
        className="relative rounded-3xl flex flex-col"
        style={{ background: `radial-gradient(120% 90% at 85% 0%, rgba(255,138,61,.20), transparent 60%), ${SURFACE.raised}`, boxShadow: "inset 0 0 0 1.5px rgba(255,138,61,.45), 0 18px 44px -18px rgba(255,138,61,.55)" }}
      >
      <button
        onClick={roll}
        data-draw
        className="relative w-full px-4 py-5 flex flex-col items-center gap-2 active:scale-[0.97] transition-transform"
      >
        <span className="flex -space-x-3">
          {pool.slice(0, 5).map((x, i) => (
            <span key={x.id} style={{ animation: `m-bounce 1.4s ${i * 120}ms ease-in-out infinite` }}>
              <ProblemIcon m={x} size={40} />
            </span>
          ))}
        </span>
        <span className="flex items-center gap-2">
          <Dices className="w-6 h-6 text-orange-300" strokeWidth={2.4} />
          <span className="text-[22px] font-black italic uppercase tracking-tight leading-none pr-1 text-transparent bg-clip-text bg-gradient-to-r from-red-400 via-orange-300 to-amber-200">
            Next mission
          </span>
        </span>
        <span className="text-[12px] font-bold text-slate-300">Tap to get a random IT problem</span>
      </button>
      {boss}
      </div>
    );

  return (
    <div
      className="relative rounded-3xl border-2 px-4 py-4 flex flex-col items-center gap-2 text-center"
      style={{ borderColor: `${missionColour(m)}aa`, background: `linear-gradient(160deg, ${missionColour(m)}33, transparent 70%)` }}
    >
      <span key={phase === "picked" ? "landed" : m.id} style={{ animation: phase === "picked" ? "m-stamp 380ms ease-out both" : undefined }}>
        <ProblemIcon m={m} size={phase === "picked" ? 84 : 72} />
      </span>
      {phase === "rolling" ? (
        <span className="text-[13px] font-black uppercase tracking-[0.25em] text-slate-300">Finding a problem…</span>
      ) : (
        <>
          <span className="flex items-center gap-1.5">
            <span
              className="text-[10px] font-black tracking-wider rounded px-1.5 py-0.5"
              style={{ background: `${missionColour(m)}30`, color: missionColour(m), filter: "brightness(1.3)" }}
            >
              {missionTag(m)}
            </span>
            {m.weak.map((t) => (
              <span key={t} className="text-[12px]" title={`Weak to ${TYPES[t].name}`}>
                {TYPES[t].icon}
              </span>
            ))}
            {isNewOne && <span className="rounded-full bg-emerald-400 text-slate-950 px-1.5 text-[10px] font-black uppercase">New</span>}
          </span>
          <span className="text-[19px] font-black leading-tight">{shortName(m)}</span>
          {levelsOn ? <LevelChips progress={progress} m={m} /> : <Stars n={starsOf(progress, m.id, "intern")} />}
          <span className="mt-1 grid grid-cols-[1fr_auto] gap-2 w-full">
            <button
              onClick={() => onPlay(m)}
              className="rounded-2xl bg-gradient-to-r from-red-600 to-orange-500 py-3 text-[15px] font-black uppercase tracking-wider active:scale-[0.97] transition-transform"
            >
              <span className="inline-flex items-center gap-2"><Play className="w-4 h-4 fill-white" /> Take it on</span>
            </button>
            <button
              onClick={roll}
              className="rounded-2xl bg-white/10 px-4 py-3 active:scale-[0.97] transition-transform"
              aria-label="Draw another mission"
            >
              <Dices className="w-5 h-5 text-slate-200" strokeWidth={2.4} />
            </button>
          </span>
        </>
      )}
    </div>
  );
};

/** What you've cleared so far: played missions show their picture and stars; the rest are "?". */
const MissionLog: React.FC<{ progress: MissionProgress }> = ({ progress }) => {
  const list = MISSIONS.filter((m) => m.id !== BOSS_ID);
  const done = list.filter((m) => missionStars(progress, m.id) > 0).length;
  return (
    <div className="rounded-3xl px-3 py-3" style={{ background: "rgba(255,255,255,.04)", boxShadow: "inset 0 0 0 1px rgba(255,255,255,.08)" }}>
      <div className="flex items-center gap-2 mb-2.5">
        <BookOpen className="w-4 h-4 text-slate-400" strokeWidth={2.4} />
        <p className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">Mission log</p>
        <span className="flex-1 h-1.5 rounded-full bg-white/10 overflow-hidden">
          <span className="block h-full rounded-full bg-gradient-to-r from-orange-500 to-amber-300" style={{ width: `${(done / list.length) * 100}%` }} />
        </span>
        <span className="text-[11px] font-black text-slate-300 tabular-nums">
          {done}/{list.length}
        </span>
      </div>
      <div className="grid grid-cols-5 gap-2">
        {list.map((m) => {
          const st = missionStars(progress, m.id);
          return (
            <span key={m.id} className="flex flex-col items-center gap-0.5" title={st ? shortName(m) : "Not found yet"}>
              {st ? (
                <ProblemIcon m={m} size={40} />
              ) : (
                <span className="w-10 h-10 rounded-full border-2 border-dashed border-white/15 flex items-center justify-center text-base font-black text-slate-600">?</span>
              )}
              <span className={`inline-flex items-center gap-0.5 text-[10px] font-black ${st ? "text-amber-300" : "text-slate-600"}`}>
                {st ? (
                  <>
                    <Star className="w-2.5 h-2.5 fill-amber-300" strokeWidth={2.4} />
                    {st}
                  </>
                ) : (
                  "–"
                )}
              </span>
            </span>
          );
        })}
      </div>
    </div>
  );
};

// ---------- one mission, the daily challenge or the endless shift ----------

interface Outcome {
  state: BattleState;
  stars: number;
  before: MissionProgress;
  after: MissionProgress;
  pack: boolean;
  /** ★★★ again, but this level's pack was already earned. */
  packAlready?: boolean;
  overqualified: boolean;
  dailyFirst?: boolean;
  /** Cards in the pack: 1, or a booster from the boss (Pro 2, Expert 3). */
  packSize?: number;
  /** No more tries this visit (the boss, or the 3rd play): only "Back to missions". */
  finalTry?: boolean;
  /** The pack for ★★★ here was already collected today. */
  packToday?: boolean;
}

// ---------- rarity upgrades ----------

const rarityName = (r: Fighter["edition"]) =>
  r === "explorer" ? EXPLORER_STYLE.name : r === "starter" ? "Starter" : EDITION_STYLE[r].name;
const rarityColour = (r: Fighter["edition"]) =>
  r === "explorer" ? EXPLORER_STYLE.colour : r === "starter" ? "#f97316" : EDITION_STYLE[r].colour;

const Upgrades: React.FC<{
  roster: Fighter[];
  progress: MissionProgress;
  onChange: (p: MissionProgress) => void;
  onClose: () => void;
}> = ({ roster, progress, onChange, onClose }) => {
  const [flash, setFlash] = useState<number | null>(null);
  const cards = roster
    .filter((f) => f.roleId > 0)
    .map((f) => ({ f, st: upgradeStatus(f, progress) }))
    // Ready first, then the closest to the next step.
    .sort((a, b) => Number(b.st.ready) - Number(a.st.ready) || RARITY_LADDER.indexOf(b.f.edition) - RARITY_LADDER.indexOf(a.f.edition));
  const upgrade = (f: Fighter, to: Edition) => {
    onChange(saveUpgrade(f.roleId, to));
    logPhoneUnlock("upgrade", f.roleId);
    setFlash(f.roleId);
    buzz([20, 40, 20]);
    confetti({ particleCount: 70, spread: 70, origin: { y: 0.4 }, colors: [rarityColour(to), "#ffffff", "#f59e0b"] });
  };
  const Bar: React.FC<{ icon: string; label: string; have: number; need: number }> = ({ icon, label, have, need }) =>
    need <= 0 ? null : (
      <span className={`flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-black ${have >= need ? "bg-emerald-500/20 text-emerald-200" : "bg-white/10 text-slate-300"}`}>
        {icon} {Math.min(have, need)}/{need} {label}
      </span>
    );
  return (
    <Overlay label="Upgrade card rarity" tint="#f59e0b">
      <div className="flex items-center justify-between">
        <button onClick={onClose} className="text-sm font-black text-slate-300 active:text-white">
          ‹ Missions
        </button>
      </div>
      <div className="text-center">
        <h2 className="text-2xl font-black italic uppercase tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-amber-300 via-orange-400 to-red-500 pr-1">
          Upgrade card rarity
        </h2>
        <p className="text-[12px] font-bold text-slate-400 leading-snug">
          One step at a time, up to Legendary. Each step asks for more wins with that career, more duplicates from card packs and a higher rank. A rarer card is stronger in missions.
        </p>
      </div>
      {cards.length === 0 && <p className="text-center text-sm text-slate-400">No cards yet.</p>}
      <div className="flex flex-col gap-2">
        {cards.map(({ f, st }) => (
          <div
            key={f.roleId}
            className={`flex items-center gap-3 rounded-2xl p-2.5 border ${st.ready ? "border-amber-300/60 bg-amber-400/10" : "border-white/10 bg-white/5"}`}
            style={flash === f.roleId ? { animation: "m-stamp 450ms ease-out both" } : undefined}
          >
            <Art f={f} className="w-14 shrink-0" />
            <div className="flex-1 min-w-0 flex flex-col gap-1">
              <span className="text-[14px] font-black leading-tight">{f.name}</span>
              <span className="text-[12px] font-black">
                <span style={{ color: rarityColour(st.from) }}>{rarityName(st.from)}</span>
                {st.to && (
                  <>
                    <span className="text-slate-500"> ▸ </span>
                    <span style={{ color: rarityColour(st.to) }}>{rarityName(st.to)}</span>
                  </>
                )}
                {!st.to && <span className="text-slate-400"> · top rarity!</span>}
              </span>
              {st.need && (
                <span className="flex flex-wrap gap-1">
                  <Bar icon="🏆" label="wins" have={st.have.wins} need={st.need.wins} />
                  <Bar icon="🃏" label="duplicates" have={st.have.duplicates} need={st.need.duplicates} />
                  {st.need.rank > 0 && (
                    <span className={`flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-black ${st.have.rank >= st.need.rank ? "bg-emerald-500/20 text-emerald-200" : "bg-white/10 text-slate-300"}`}>
                      ▲ {RANKS[st.need.rank]}
                    </span>
                  )}
                </span>
              )}
            </div>
            {st.ready && st.to && (
              <button onClick={() => upgrade(f, st.to!)} className="shrink-0 rounded-xl bg-amber-400 active:bg-amber-300 text-slate-950 px-3 py-2 text-[12px] font-black uppercase">
                Upgrade
              </button>
            )}
          </div>
        ))}
      </div>
    </Overlay>
  );
};

// ---------- Endless shift leaderboard prize ----------

const ShiftPrizeView: React.FC<{ prize: Prize; owned: Owned; onGot: (roleId: number, isNew: boolean) => void; onDone: () => void }> = ({ prize, owned, onGot, onDone }) => {
  const [y, m, d] = prize.day.split("-").map(Number);
  const date = new Date(y, m - 1, d).toLocaleDateString("en-SG", { weekday: "long", day: "numeric", month: "short" });
  const place = ["1st", "2nd", "3rd"][prize.place - 1];
  useEffect(() => {
    confetti({ particleCount: 160, spread: 100, origin: { y: 0.3 }, colors: ["#fde047", "#d946ef", "#f97316", "#ffffff"] });
  }, []);
  return (
    <Overlay label="Leaderboard prize" tint="#d946ef">
      <div className="flex-1 flex flex-col items-center justify-center gap-4 text-center min-h-[80vh]">
        <p className="text-6xl" style={{ animation: "m-stamp 450ms ease-out both" }}>{["🥇", "🥈", "🥉"][prize.place - 1]}</p>
        <Ribbon from="#a21caf" to="#f59e0b">You placed {place}!</Ribbon>
        <p className="text-[14px] font-bold text-slate-300 leading-snug px-2">
          On the Endless shift leaderboard for {date}. Here’s your prize:
        </p>
        <div className="w-full">
          <RewardPack owned={owned} size={prize.cards} leaderboard onGot={onGot} />
        </div>
        <button data-prize-done onClick={onDone} className={`w-full ${btnGrey}`}>
          Back to missions
        </button>
      </div>
    </Overlay>
  );
};

// ---------- daily missions ----------

const DailyMissions: React.FC<{
  open: Open;
  owned: Owned;
  onGot: (roleId: number, isNew: boolean) => void;
  onClose: () => void;
}> = ({ open, owned, onGot, onClose }) => {
  const [st, setSt] = useState(() => dailyStatus(open));
  const [pack, setPack] = useState(false);
  // A goal finished while this is open: show it at once.
  useEffect(() => {
    const on = () => setSt(dailyStatus(open));
    window.addEventListener("cip-daily-done", on);
    return () => window.removeEventListener("cip-daily-done", on);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const claim = () => {
    if (!claimDaily()) return;
    buzz([30, 50, 30, 50, 100]);
    confetti({ particleCount: 90, spread: 80, origin: { y: 0.35 }, colors: ["#34d399", "#38bdf8", "#ffffff", "#f59e0b"] });
    setSt(dailyStatus(open));
    setPack(true);
  };
  const ready = st.allDone && !st.claimed && !pack;
  return (
    <Overlay label="Daily missions" tint="#38bdf8">
      <div className="flex items-center justify-between">
        <button onClick={onClose} className="text-sm font-black text-slate-300 active:text-white">
          ‹ Missions
        </button>
        <span className="flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] font-black text-slate-300">
          <Clock className="w-3.5 h-3.5" /> New in {untilMidnight()}
        </span>
      </div>

      {/* Header: the ring and the reward */}
      <div
        className="rounded-3xl p-4 flex items-center gap-4"
        style={{ background: "linear-gradient(150deg, rgba(56,189,248,.22), rgba(16,185,129,.1) 55%, rgba(2,6,23,.3))", boxShadow: "inset 0 0 0 1px rgba(125,211,252,.25)" }}
      >
        <Ring value={st.doneCount / 3} size={84} stroke={7}>
          <span className="flex flex-col items-center leading-none">
            <span className="text-2xl font-black tabular-nums">{st.doneCount}/3</span>
            <span className="text-[10px] font-black uppercase tracking-widest text-slate-400 mt-0.5">done</span>
          </span>
        </Ring>
        <div className="flex-1 min-w-0">
          <h2 className="text-2xl font-black italic uppercase tracking-tight leading-none text-transparent bg-clip-text bg-gradient-to-r from-sky-200 via-cyan-200 to-emerald-200 pr-1 pb-1">
            Daily missions
          </h2>
          <p className="text-[12px] font-bold text-slate-300 leading-snug">Three new ones every day.</p>
          <div className="mt-2 inline-flex items-center gap-2 rounded-xl bg-black/30 pl-1.5 pr-2.5 py-1">
            <MiniPack size={28} count={1} glow={ready} />
            <span className="text-[11px] font-black text-slate-200 leading-tight ml-1">Reward: card pack</span>
          </div>
        </div>
      </div>

      {/* The three goals */}
      <div className="flex flex-col gap-2">
        {st.goals.map((g, i) => {
          const { Icon, colour } = GOAL_LOOK[g.id];
          return (
            <div
              key={g.id}
              data-goal={g.id}
              className="rounded-2xl p-3 flex items-center gap-3"
              style={{
                background: g.done ? "linear-gradient(90deg, rgba(16,185,129,.16), rgba(16,185,129,.04))" : "rgba(255,255,255,.04)",
                boxShadow: g.done ? "inset 0 0 0 1px rgba(52,211,153,.45)" : "inset 0 0 0 1px rgba(255,255,255,.08)",
                animation: `m-in 350ms ${i * 80}ms ease-out both`,
              }}
            >
              <IconTile Icon={Icon} colour={colour} done={g.done} />
              <div className="flex-1 min-w-0">
                <p className={`text-[15px] font-black leading-tight ${g.done ? "text-emerald-100" : "text-white"}`}>{g.text}</p>
                <div className="mt-2 flex items-center gap-2">
                  <span className="flex-1 h-2 rounded-full bg-white/10 overflow-hidden">
                    <span
                      className="block h-full rounded-full transition-all duration-700"
                      style={{ width: `${(g.have / g.need) * 100}%`, background: g.done ? "#34d399" : `linear-gradient(90deg, ${colour}, ${colour}cc)` }}
                    />
                  </span>
                  <span className="text-[12px] font-black tabular-nums text-slate-300 w-8 text-right">
                    {g.have}/{g.need}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {pack ? (
        <div className="flex flex-col gap-3 mt-2">
          <Ribbon>Mission complete!</Ribbon>
          <RewardPack owned={owned} dailyMissions onGot={onGot} />
        </div>
      ) : st.claimed ? (
        <div className="rounded-2xl p-3 flex items-center gap-3" style={{ background: "rgba(16,185,129,.1)", boxShadow: "inset 0 0 0 1px rgba(52,211,153,.35)" }}>
          <IconTile Icon={Gift} colour="#34d399" size={40} done />
          <p className="text-[13px] font-black text-emerald-100 leading-snug">Reward claimed. New daily missions in {untilMidnight()}!</p>
        </div>
      ) : ready ? (
        <button
          data-claim
          onClick={claim}
          className="mt-1 rounded-2xl bg-gradient-to-r from-emerald-400 to-sky-400 text-slate-950 px-4 py-3.5 text-base font-black uppercase tracking-wide active:scale-[0.98] transition-transform flex items-center justify-center gap-3"
          style={{ boxShadow: "0 10px 30px -8px #34d399", animation: "m-bounce 1.4s ease-in-out infinite" }}
        >
          <MiniPack size={30} /> Claim your card pack
        </button>
      ) : (
        <p className="text-center text-[12px] font-bold text-slate-500 leading-snug px-4">
          The pack could be a new career, or a duplicate that powers up one you have.
        </p>
      )}
    </Overlay>
  );
};

/** "Daily mission done!": a small pop-up at the top when a goal finishes. Mount once (the collection). */
export const DailyToast: React.FC = () => {
  const [msg, setMsg] = useState<DailyDone | null>(null);
  useEffect(() => {
    let t: number | undefined;
    const on = (e: Event) => {
      setMsg((e as CustomEvent<DailyDone>).detail);
      buzz([20, 40, 20]);
      window.clearTimeout(t);
      t = window.setTimeout(() => setMsg(null), 3200);
    };
    window.addEventListener("cip-daily-done", on);
    return () => {
      window.removeEventListener("cip-daily-done", on);
      window.clearTimeout(t);
    };
  }, []);
  if (!msg) return null;
  const look = GOAL_LOOK[msg.id];
  return (
    <div className="fixed inset-x-0 top-3 z-[70] flex justify-center px-4 pointer-events-none" data-daily-toast>
      <style>{CSS}</style>
      <div
        className="max-w-sm w-full rounded-2xl bg-slate-900/95 backdrop-blur px-3 py-2.5 flex items-center gap-3"
        style={{ animation: "m-stamp 450ms ease-out both", boxShadow: "inset 0 0 0 1px rgba(52,211,153,.45), 0 16px 40px -12px rgba(0,0,0,.7), 0 0 30px -10px #34d399" }}
      >
        {look && <IconTile Icon={look.Icon} colour={look.colour} size={40} done />}
        <div className="flex-1 min-w-0">
          <p className="text-[10px] font-black uppercase tracking-[0.22em] text-emerald-300">Daily mission done!</p>
          <p className="text-[14px] font-black text-white leading-tight">{msg.text}</p>
          {msg.all && <p className="text-[11px] font-bold text-amber-200">All 3 done: claim your pack in Missions</p>}
        </div>
        {msg.all && <MiniPack size={30} glow />}
      </div>
    </div>
  );
};

/** The careers you have, with your best rarity of each (for a card pack's reveal). */
type Owned = ReadonlyMap<number, PackRarity>;
const ownedMap = (roster: Fighter[]): Owned =>
  new Map(roster.filter((f) => f.edition !== "starter").map((f) => [f.roleId, f.edition as PackRarity]));

/** Your team to pick from: the automatically issued CIP Intern starter plus collected careers. */
function buildRoster(list: MyCard[], explored: number[], progress: MissionProgress): Fighter[] {
  const booth = list
    .map(({ c }) => decodeCard(c))
    .filter((d): d is NonNullable<typeof d> => !!d)
    .map((d) => ({ roleId: d.roleId, edition: d.edition }));
  return [makeFighter(0, "starter", progress.ranks[0] ?? 0), ...rosterFrom(booth, explored, progress.ranks, progress.xp, progress.upgrades)];
}

const Flow: React.FC<{
  mode: Mode;
  levelsOn: boolean;
  list: MyCard[];
  explored: number[];
  progress: MissionProgress;
  onClose: () => void;
  onRecorded: (p: MissionProgress) => void;
}> = ({ mode, levelsOn, list, explored, progress, onClose, onRecorded }) => {
  const [recruited, setRecruited] = useState<number[]>([]);
  const roster = useMemo(() => buildRoster(list, [...explored, ...recruited], progress), [list, explored, recruited, progress]);
  const owned = useMemo(() => ownedMap(roster), [roster]);
  const onRecruit = (id: number, isNew: boolean) => {
    if (isNew) {
      addExplorer([id]);
      logPhoneUnlock("pack", id);
      setRecruited((r) => [...r, id]);
    } else onRecorded(addXp(id));
  };

  if (mode.kind === "shift")
    return <ShiftRun roster={roster} progress={progress} onClose={onClose} />;

  const mission = mode.kind === "daily" ? mode.daily.mission : mode.mission;
  const modifier: Modifier | undefined =
    mode.kind === "daily" ? mode.daily.modifier : undefined;
  return (
    <MissionRun
      key={mission.id + (modifier ? ":daily" : "")}
      mission={mission}
      daily={mode.kind === "daily" ? mode.daily : undefined}
      fixedLevel={mode.kind === "mission" ? mode.level : undefined}
      modifier={modifier}
      levelsOn={levelsOn}
      roster={roster}
      owned={owned}
      progress={progress}
      onRecruit={onRecruit}
      onRecorded={onRecorded}
      onClose={onClose}
    />
  );
};

/** The first level to aim for: the lowest open level without 3 stars. */
function defaultLevel(p: MissionProgress, id: string): Level {
  for (const l of LEVEL_ORDER)
    if (levelOpen(p, id, l) && starsOf(p, id, l) < 3) return l;
  return (
    [...LEVEL_ORDER].reverse().find((l) => levelOpen(p, id, l)) ?? "intern"
  );
}

const MissionRun: React.FC<{
  mission: Mission;
  daily?: Daily;
  /** Played from the stage path: this level only. */
  fixedLevel?: Level;
  modifier?: Modifier;
  levelsOn: boolean;
  roster: Fighter[];
  owned: Owned;
  progress: MissionProgress;
  onRecruit: (id: number, isNew: boolean) => void;
  onRecorded: (p: MissionProgress) => void;
  onClose: () => void;
}> = ({
  mission,
  daily,
  fixedLevel,
  modifier,
  levelsOn,
  roster,
  owned,
  progress,
  onRecruit,
  onRecorded,
  onClose,
}) => {
  const isDaily = !!daily;
  const boss = mission.id === BOSS_ID;
  const today = localDate();
  const teamSize = modifier?.kind === "solo" ? 1 : TEAM_SIZE;
  // The boss: one try per level a day. Other missions: 3 plays a visit (a try and 2 retries).
  const triedToday = (l: Level) => boss && bossTriedToday(loadProgress(), l, today);
  const [level, setLevel] = useState<Level>(() => {
    if (isDaily) return "pro";
    if (fixedLevel) return fixedLevel;
    if (!levelsOn) return "intern";
    if (boss) {
      const free = LEVEL_ORDER.filter((l) => levelOpen(progress, mission.id, l) && !bossTriedToday(progress, l, today));
      if (free.length) return free[free.length - 1];
    }
    return defaultLevel(progress, mission.id);
  });
  const [plays, setPlays] = useState(0);
  // The daily challenge has no power limit (its twist is the challenge), and neither has a
  // player's very first mission (levels aren't shown yet).
  const capped = !isDaily && levelsOn;
  const cap = capped ? LEVELS[level].powerCap : Infinity;
  const [team, setTeam] = useState<string[]>(() =>
    suggestTeam(mission, roster, teamSize, cap),
  );
  const [battle, setBattle] = useState<BattleState | null>(null);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [promoting, setPromoting] = useState(false);

  const start = () => {
    const fighters = team
      .map((k) => roster.find((f) => f.key === k)!)
      .filter(Boolean)
      .slice(0, teamSize);
    if (boss && triedToday(level)) return;
    if (!boss && plays >= MAX_PLAYS) return;
    if (boss) markBossTry(level, today); // the try counts as soon as it starts (leaving counts too)
    setPlays((n) => n + 1);
    const opts: BattleOptions = { level, modifier, curveball: nextCurveball(mission) };
    setOutcome(null);
    setBattle(startBattle(mission, fighters, opts));
  };

  const finished = (s: BattleState) => {
    const before = loadProgress();
    const won = s.status === "won";
    // Daily missions: count what was done.
    dailyTick("play");
    if (won) dailyTick("win");
    if (won && (isDaily ? starsFor(s) : earnedStars(s)) === 3) dailyTick("three");
    if (won && isDaily) dailyTick("daily");
    if (won && !isDaily && level !== "intern") dailyTick("hard");
    if (isDaily) {
      const first = won && before.daily.lastWon !== daily!.date;
      const after = won ? recordDaily(daily!.date, yesterdayOf()) : before;
      onRecorded(after);
      setOutcome({
        state: s,
        stars: starsFor(s),
        before,
        after,
        pack: first,
        overqualified: false,
        dailyFirst: first,
        finalTry: plays >= MAX_PLAYS,
      });
      return;
    }
    const over = capped && isOverqualified(level, s.team);
    const stars = earnedStars(s);
    // Promoted once per level per day: replaying the boss the same day doesn't promote again.
    const promote = boss && won && !over && claimPromotion(level, localDate());
    const after = recordResult(
      mission.id,
      level,
      stars,
      s.team.map((f) => f.roleId),
      promote,
    );
    onRecorded(after);
    // A card pack, once a day: ★★★ on any level of a mission (one pack a day for the mission), or
    // beating the boss on a level (Intern a single card, Pro and Expert a booster of 3).
    // Packs only for ★★★ (the boss too: Intern 1 card, Pro 2, Expert 3).
    const earned = won && !over && stars === 3;
    const pack = earned && claimPack(mission.id, level, today);
    setOutcome({
      state: s,
      stars,
      before,
      after,
      pack,
      packAlready: earned && !pack,
      packToday: !boss && packTakenToday(after, mission.id, level, today),
      overqualified: over,
      packSize: boss ? BOSS_PACK[level] : 1,
      finalTry: boss || plays >= MAX_PLAYS,
    });
    setPromoting(promote);
  };

  if (outcome && promoting)
    return <Promotion outcome={outcome} onDone={() => setPromoting(false)} />;
  if (outcome)
    return (
      <Result
        outcome={outcome}
        owned={owned}
        daily={daily}
        onRecruit={onRecruit}
        onAgain={start}
        playsLeft={boss ? 0 : MAX_PLAYS - plays}
        onTeam={() => {
          setBattle(null);
          setOutcome(null);
        }}
        onNextLevel={
          !isDaily && !outcome.finalTry && outcome.stars > 0 && level !== "expert"
            ? () => {
                const next = LEVEL_ORDER[LEVEL_ORDER.indexOf(level) + 1];
                setLevel(next);
                setTeam(
                  suggestTeam(mission, roster, teamSize, LEVELS[next].powerCap),
                );
                setBattle(null);
                setOutcome(null);
              }
            : undefined
        }
        onClose={onClose}
      />
    );
  if (battle)
    return (
      <Battle
        state={battle}
        setState={setBattle}
        onDone={finished}
        onLeave={onClose}
      />
    );

  const chosen = team
    .map((k) => roster.find((f) => f.key === k)!)
    .filter(Boolean);
  return (
    <TeamPick
      backLabel="‹ Missions"
      onClose={onClose}
      tint={isDaily ? "#22d3ee" : missionColour(mission)}
      header={<MissionHeader mission={mission} daily={daily} />}
      levelPicker={
        fixedLevel ? (
          <div
            data-stage-chip
            className="rounded-2xl px-3 py-2.5 flex items-center justify-center gap-2 text-[13px] font-black"
            style={{ background: `${LEVELS[fixedLevel].colour}22`, boxShadow: `inset 0 0 0 1.5px ${LEVELS[fixedLevel].colour}88` }}
          >
            <LevelMark level={fixedLevel} size={20} />
            <span style={{ color: LEVELS[fixedLevel].colour, filter: "brightness(1.3)" }}>
              {boss ? `${LEVELS[fixedLevel].name} boss` : `Stage ${stageLabel(fixedLevel, Math.max(0, stageIndex(fixedLevel, mission.id)))} · ${LEVELS[fixedLevel].name}`}
            </span>
            <span className="text-slate-400 text-[11px]">· {cap === Infinity ? "any team" : `team ⚡${cap} max`}</span>
          </div>
        ) : !capped ? undefined : (
          <LevelPicker
            mission={mission}
            progress={progress}
            level={level}
            doneToday={boss ? (l) => bossTriedToday(loadProgress(), l, today) : undefined}
            onLevel={(l) => {
              setLevel(l);
              setTeam(
                suggestTeam(mission, roster, teamSize, LEVELS[l].powerCap),
              );
            }}
          />
        )
      }
      powerNote={
        capped ? <PowerMeter level={level} team={chosen} /> : undefined
      }
      mission={mission}
      modifier={modifier}
      roster={roster}
      team={team}
      setTeam={setTeam}
      teamSize={teamSize}
      onStart={start}
      startLabel={boss && triedToday(level) ? "Back tomorrow" : boss ? "Go! (1 try today) ▸" : undefined}
      startDisabled={boss && triedToday(level)}
      note={
        boss ? (
          <p className="text-center text-[12px] font-black text-red-200/90">One try per level a day. Win with ★★★ for a card pack: Intern 1 card, Pro 2, Expert 3!</p>
        ) : undefined
      }
    />
  );
};

/** A sensible first team: the cards whose skills best match the mission, within the level's power limit if possible. */
function suggestTeam(
  m: Mission,
  roster: Fighter[],
  size = TEAM_SIZE,
  cap = Infinity,
): string[] {
  const score = (f: Fighter) =>
    f.moves.reduce((best, mv) => Math.max(best, effectOf(m, mv.type).mult), 0) *
      f.power +
    (m.heroes.includes(f.roleId) ? 3 : 0);
  const sorted = [...roster].sort((a, b) => score(b) - score(a));
  const pick: Fighter[] = [];
  for (const f of sorted) {
    if (pick.length >= size) break;
    if (teamPower([...pick, f]) <= cap) pick.push(f);
  }
  // Nothing fits under the limit (only strong cards): just take the best.
  const team = pick.length ? pick : sorted.slice(0, size);
  return team.map((f) => f.key);
}

const MissionHeader: React.FC<{ mission: Mission; daily?: Daily }> = ({
  mission,
  daily,
}) => {
  const boss = mission.track === "boss";
  return (
    <div className="flex flex-col items-center text-center gap-1.5">
      <ProblemIcon
        m={mission}
        size={96}
        anim="m-bounce 2.4s ease-in-out infinite"
      />
      {daily ? (
        <span className="text-[10px] font-black tracking-[0.2em] rounded px-2 py-0.5 bg-cyan-400/20 text-cyan-200">
          📅 DAILY CHALLENGE · PRO
        </span>
      ) : (
        <span
          className="text-[10px] font-black tracking-[0.2em] rounded px-2 py-0.5"
          style={{
            background: `${missionColour(mission)}30`,
            color: missionColour(mission),
            filter: "brightness(1.3)",
          }}
        >
          {boss ? "BOSS MISSION" : `${missionTag(mission)} MISSION`}
        </span>
      )}
      <h2 className="text-[26px] font-black italic uppercase tracking-tight leading-none pr-[0.15em]">
        {shortName(mission)}
      </h2>
      <p className="text-[13px] text-slate-300 leading-snug px-2">
        {mission.story}
      </p>
      {daily && (
        <span className="rounded-full bg-cyan-400/15 text-cyan-100 px-3 py-1 text-[12px] font-black">
          {modifierLabel(daily.modifier).icon} Today's twist:{" "}
          {modifierLabel(daily.modifier).text}
        </span>
      )}
      <div className="flex flex-wrap justify-center gap-1.5 pt-1">
        {boss ? (
          <span className="rounded-full bg-amber-400/15 text-amber-200 px-3 py-1 text-[11px] font-black">
            New skill type = ×2 · Mix diplomas!
          </span>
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
    </div>
  );
};

const LevelPicker: React.FC<{
  mission: Mission;
  progress: MissionProgress;
  level: Level;
  onLevel: (l: Level) => void;
  /** The boss: levels already tried today. */
  doneToday?: (l: Level) => boolean;
}> = ({ mission, progress, level, onLevel, doneToday }) => (
  <div className="flex flex-col gap-1.5">
    <div
      className="grid grid-cols-3 gap-1.5"
      role="radiogroup"
      aria-label="Level"
    >
      {LEVEL_ORDER.map((l) => {
        const done = !!doneToday?.(l);
        const open = levelOpen(progress, mission.id, l) && !done;
        const st = starsOf(progress, mission.id, l);
        const on = l === level;
        return (
          <button
            key={l}
            role="radio"
            aria-checked={on}
            disabled={!open}
            onClick={() => onLevel(l)}
            className={`rounded-2xl px-2 py-2 text-center transition-all ${on ? "scale-[1.03]" : "opacity-75"} disabled:opacity-35`}
            style={{
              background: on
                ? `${LEVELS[l].colour}33`
                : "rgba(255,255,255,.05)",
              boxShadow: on
                ? `inset 0 0 0 2px ${LEVELS[l].colour}`
                : "inset 0 0 0 1px rgba(255,255,255,.1)",
            }}
          >
            <span
              className="block text-[13px] font-black uppercase"
              style={{ color: LEVELS[l].colour, filter: "brightness(1.25)" }}
            >
              <span className="inline-flex items-center gap-1.5">
                <LevelMark level={l} size={20} dim={!open} /> {LEVELS[l].name}
              </span>
            </span>
            <span className="flex justify-center mt-0.5 text-[11px] font-black">
              {done ? (
                <span className="inline-flex items-center gap-1 text-slate-300">✓ Done today</span>
              ) : open ? (
                <StarRow n={st} size={13} />
              ) : (
                <span className="inline-flex items-center gap-1 text-slate-400">
                  <Lock className="w-3 h-3" strokeWidth={2.6} /> Win {LEVELS[LEVEL_ORDER[LEVEL_ORDER.indexOf(l) - 1]].name}
                </span>
              )}
            </span>
            <span className="block text-[10px] font-bold text-slate-400">
              {LEVELS[l].powerCap === Infinity
                ? "Any team"
                : `Team ⚡${LEVELS[l].powerCap} max`}
            </span>
          </button>
        );
      })}
    </div>
    <p className="text-[11px] font-bold text-slate-500 text-center">
      {level === "intern" && "Smaller problem · 2-choice curveball"}
      {level === "pro" &&
        "Bigger problem, grows faster · 3-choice curveball · ★★★ = card pack"}
      {level === "expert" &&
        "Biggest problem · 1 round less · 2 glitches · ★★★ = card pack"}
    </p>
  </div>
);

/** Team power against the level's limit. */
const PowerMeter: React.FC<{ level: Level; team: Fighter[] }> = ({
  level,
  team,
}) => {
  const cap = LEVELS[level].powerCap;
  const power = teamPower(team);
  if (cap === Infinity)
    return (
      <p className="text-center text-[12px] font-black text-slate-300">
        Team power ⚡{power} · no limit on Expert
      </p>
    );
  const over = power > cap;
  return (
    <div
      className={`rounded-2xl px-3 py-2 ${over ? "bg-amber-500/15 border border-amber-400/50" : "bg-white/5"}`}
    >
      <div className="flex items-center justify-between text-[12px] font-black">
        <span className={over ? "text-amber-200" : "text-slate-300"}>
          Team power ⚡{power}
        </span>
        <span className="text-slate-400">limit ⚡{cap}</span>
      </div>
      <div className="mt-1 h-2 rounded-full bg-black/40 overflow-hidden">
        <i
          className={`block h-full rounded-full ${over ? "bg-amber-400" : "bg-emerald-400"}`}
          style={{ width: `${Math.min(100, (power / cap) * 100)}%` }}
        />
      </div>
      {over && (
        <p
          className="mt-1 text-[12px] font-black text-amber-200"
          style={{ animation: "m-wobble 500ms ease-in-out 1" }}
        >
          ⚠️ Overqualified: max ★, no card pack. Swap a card, or try a harder
          level!
        </p>
      )}
    </div>
  );
};

/** Choosing the team (shared by missions, the daily challenge and the endless shift). */
const TeamPick: React.FC<{
  backLabel: string;
  onClose: () => void;
  tint: string;
  header: React.ReactNode;
  levelPicker?: React.ReactNode;
  powerNote?: React.ReactNode;
  mission?: Mission;
  modifier?: Modifier;
  roster: Fighter[];
  team: string[];
  setTeam: (t: string[]) => void;
  teamSize: number;
  onStart: () => void;
  startLabel?: string;
  startDisabled?: boolean;
  note?: React.ReactNode;
  medals?: Record<number, number>;
}> = ({
  backLabel,
  onClose,
  tint,
  header,
  levelPicker,
  powerNote,
  mission,
  modifier,
  roster,
  team,
  setTeam,
  teamSize,
  onStart,
  startLabel = "Go! ▸",
  startDisabled,
  note,
}) => {
  const chosen = team
    .map((k) => roster.find((f) => f.key === k)!)
    .filter(Boolean);
  const bonus = teamBonus(chosen);
  const boss = mission?.track === "boss";
  const medals = loadProgress().medals;
  const toggle = (k: string) => {
    if (team.includes(k)) setTeam(team.filter((x) => x !== k));
    else if (team.length < teamSize) setTeam([...team, k]);
    else setTeam([...team.slice(1), k]);
  };
  const banned = modifier?.kind === "ban" ? modifier.type : null;
  return (
    <Overlay label="Choose your team" tint={tint}>
      <div className="flex items-center justify-between">
        <button
          onClick={onClose}
          className="text-sm font-bold text-slate-400 active:text-white"
        >
          {backLabel}
        </button>
      </div>
      {header}
      {levelPicker}

      <div className="flex items-center justify-between px-1 pt-1">
        <p className="text-[12px] font-black uppercase tracking-[0.2em] text-slate-300">
          Team {team.length}/{teamSize}
        </p>
        {bonus > 0 && (
          <span className="rounded-full bg-emerald-500/15 text-emerald-300 px-2.5 py-0.5 text-[11px] font-black">
            Mix bonus +{bonus} ⚡
          </span>
        )}
      </div>
      {powerNote}

      <div className="grid grid-cols-3 gap-2.5">
        {roster.map((f) => {
          const pos = team.indexOf(f.key);
          const strong =
            !!mission &&
            !boss &&
            f.moves.some(
              (mv) => effectOf(mission, mv.type).mult > 1 && mv.type !== banned,
            );
          const medal = medals[f.roleId] ?? 0;
          return (
            <button
              key={f.key}
              onClick={() => toggle(f.key)}
              aria-pressed={pos >= 0}
              aria-label={f.name}
              className={`relative min-w-0 text-left rounded-xl p-1.5 transition-all ${pos >= 0 ? "bg-orange-500/20 ring-2 ring-orange-400 -translate-y-0.5" : "bg-white/5 active:bg-white/10"}`}
            >
              <Art
                f={f}
                style={
                  strong
                    ? { boxShadow: "0 0 14px 2px rgba(52,211,153,.55)" }
                    : undefined
                }
              />
              {strong && (
                <span className="absolute left-0.5 bottom-12 rounded-md bg-emerald-500 text-slate-950 px-1.5 py-0.5 text-[10px] font-black">
                  ×2
                </span>
              )}
              {pos >= 0 && (
                <span className="absolute top-0.5 right-0.5 w-6 h-6 rounded-full bg-orange-500 text-slate-950 text-xs font-black flex items-center justify-center shadow-lg">
                  {pos + 1}
                </span>
              )}
              <span className="flex items-center gap-1 mt-1">
                <span className="text-[11px] font-bold leading-tight truncate flex-1">
                  {f.name}
                </span>
                {medal > 0 && (
                  <span
                    className="text-[11px]"
                    title={`${MEDAL_NAMES[medal]} medal`}
                  >
                    {MEDALS[medal]}
                  </span>
                )}
              </span>
              <span className="flex items-center justify-between text-[10px] font-black">
                <span className="text-amber-300">
                  ⚡{f.power} <XpBonus xp={f.xp} />
                </span>
                <span className="flex gap-0.5">
                  {f.moves.map((mv, i) => (
                    <span
                      key={i}
                      className="text-[10px]"
                      style={{
                        opacity:
                          mv.type === banned
                            ? 0.15
                            : !mission ||
                                boss ||
                                effectOf(mission, mv.type).mult > 1
                              ? 1
                              : 0.35,
                      }}
                      title={mv.name}
                    >
                      {TYPES[mv.type].icon}
                    </span>
                  ))}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      <div className="sticky bottom-0 -mx-4 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] bg-slate-950/90 backdrop-blur mt-auto flex flex-col gap-2">
        {note}
        <button
          onClick={onStart}
          disabled={team.length === 0 || startDisabled}
          className={`w-full ${btnRed} text-base inline-flex items-center justify-center gap-2`}
        >
          <Play className="w-4 h-4 fill-white" /> {startLabel.replace(/\s*▸$/, "")}
        </button>
      </div>
    </Overlay>
  );
};

// ---------- the endless shift ----------

const ShiftRun: React.FC<{
  roster: Fighter[];
  progress: MissionProgress;
  onClose: () => void;
}> = ({ roster, progress, onClose }) => {
  const [team, setTeam] = useState<string[]>(() =>
    [...roster]
      .sort((a, b) => b.power - a.power)
      .slice(0, TEAM_SIZE)
      .map((f) => f.key),
  );
  const [run, setRun] = useState<{ seed: number; stage: number } | null>(null);
  const [battle, setBattle] = useState<BattleState | null>(null);
  const [phase, setPhase] = useState<"pick" | "battle" | "break" | "over">(
    "pick",
  );
  const [over, setOver] = useState<{
    fixed: number;
    best: boolean;
    prevBest: number;
    last: Mission;
  } | null>(null);
  const fighters = team
    .map((k) => roster.find((f) => f.key === k)!)
    .filter(Boolean);

  const play = (seed: number, stage: number) => {
    setRun({ seed, stage });
    setBattle(
      startBattle(shiftMission(seed, stage), fighters, { ...shiftPlan(stage), curveball: shiftCurveball(seed, stage) }),
    );
    setPhase("battle");
  };
  const done = (s: BattleState) => {
    if (s.status === "won") {
      setPhase("break");
      return;
    }
    const fixed = run!.stage - 1;
    const prevBest = loadProgress().shiftBest;
    const { best } = recordShift(fixed);
    dailyTick("shift");
    setOver({ fixed, best, prevBest, last: s.mission });
    setPhase("over");
  };

  if (phase === "battle" && battle)
    return (
      <Battle
        key={run!.stage}
        state={battle}
        setState={setBattle}
        onDone={done}
        onLeave={onClose}
      />
    );

  if (phase === "break" && run) {
    const next = shiftMission(run.seed, run.stage + 1);
    return (
      <Overlay label="Problem fixed" tint="#d946ef">
        <div className="flex-1 flex flex-col items-center justify-center gap-4 text-center min-h-[80vh]">
          <p className="text-[12px] font-black uppercase tracking-[0.3em] text-fuchsia-200">
            Endless shift
          </p>
          <p
            className="text-6xl font-black tabular-nums"
            style={{ animation: "m-stamp 450ms ease-out both" }}
          >
            {run.stage}
          </p>
          <p className="text-2xl font-black italic uppercase">
            {run.stage === 1 ? "Problem fixed!" : "Problems fixed!"}
          </p>
          {run.stage >= progress.shiftBest && progress.shiftBest > 0 && (
            <p className="text-sm font-black text-amber-200">
              🔥 New personal best!
            </p>
          )}
          <div className="mt-2 flex flex-col items-center gap-1">
            <p className="text-[11px] font-black uppercase tracking-[0.2em] text-slate-400">
              Next problem
            </p>
            <ProblemIcon
              m={next}
              size={70}
              anim="m-bounce 1.4s ease-in-out infinite"
            />
            <p className="text-lg font-black">{shortName(next)}</p>
            <p className="text-[12px] font-bold text-red-300">
              Life bar {Math.round((shiftHp(run.stage + 1) / shiftHp(run.stage) - 1) * 100)}% bigger than the last one!
            </p>
            {shiftLevel(run.stage + 1) !== shiftLevel(run.stage) && (
              <p
                data-shift-level
                className="mt-1 inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-[13px] font-black"
                style={{ background: `${LEVELS[shiftLevel(run.stage + 1)].colour}33`, boxShadow: `inset 0 0 0 1.5px ${LEVELS[shiftLevel(run.stage + 1)].colour}`, animation: "m-stamp 450ms ease-out both" }}
              >
                <LevelMark level={shiftLevel(run.stage + 1)} size={18} />
                {shiftLevel(run.stage + 1) === "pro" ? "Now Pro rules: problems grow faster!" : "Now Expert rules: one round less, double glitches!"}
              </p>
            )}
          </div>
          <button
            onClick={() => play(run.seed, run.stage + 1)}
            className={`w-full ${btnRed} text-base`}
          >
            Next problem ▸
          </button>
          <button
            onClick={() => {
              const { best } = recordShift(run.stage);
              setOver({
                fixed: run.stage,
                best,
                prevBest: progress.shiftBest,
                last: next,
              });
              setPhase("over");
            }}
            className={`w-full ${btnGrey}`}
          >
            End my shift
          </button>
        </div>
      </Overlay>
    );
  }

  if (phase === "over" && over) {
    return (
      <ShiftOver
        over={over}
        onAgain={() => setPhase("pick")}
        onClose={onClose}
      />
    );
  }

  return (
    <TeamPick
      backLabel="‹ Missions"
      onClose={onClose}
      tint="#d946ef"
      header={
        <div className="flex flex-col items-center text-center gap-1.5">
          <span
            className="w-24 h-24 rounded-full bg-fuchsia-500/20 flex items-center justify-center text-6xl"
            style={{ animation: "m-bounce 2.4s ease-in-out infinite" }}
          >
            ♾️
          </span>
          <span className="text-[10px] font-black tracking-[0.2em] rounded px-2 py-0.5 bg-fuchsia-500/20 text-fuchsia-200">
            ENDLESS SHIFT
          </span>
          <h2 className="text-[26px] font-black italic uppercase tracking-tight leading-none pr-[0.15em]">
            How many can you fix?
          </h2>
          <p className="text-[13px] text-slate-300 leading-snug px-2">
            Random problems, one after another, each with a bigger life bar.
            Pro rules from problem 4, Expert from 7. One team for the whole
            shift. Your best: {progress.shiftBest}
          </p>
          <ShiftBoard compact />
        </div>
      }
      roster={roster}
      team={team}
      setTeam={setTeam}
      teamSize={TEAM_SIZE}
      onStart={() => play(Math.floor(Math.random() * 1e9), 1)}
      startLabel="Start my shift ▸"
    />
  );
};

const ShiftOver: React.FC<{
  over: { fixed: number; best: boolean; prevBest: number; last: Mission };
  onAgain: () => void;
  onClose: () => void;
}> = ({ over, onAgain, onClose }) => {
  useEffect(() => {
    if (over.best && over.fixed > 0)
      confetti({
        particleCount: 120,
        spread: 90,
        origin: { y: 0.35 },
        colors: ["#d946ef", "#f97316", "#facc15", "#ffffff"],
      });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Overlay label="Shift over" tint="#d946ef">
      <div className="flex-1 flex flex-col items-center justify-center gap-3 text-center min-h-[80vh] py-4">
        <p className="text-[12px] font-black uppercase tracking-[0.3em] text-fuchsia-200">
          Shift over
        </p>
        <p
          className="text-7xl font-black tabular-nums"
          style={{ animation: "m-stamp 450ms ease-out both" }}
        >
          {over.fixed}
        </p>
        <p className="text-2xl font-black italic uppercase">
          {over.fixed === 1 ? "problem fixed" : "problems fixed"}
        </p>
        {over.best && over.fixed > 0 ? (
          <p className="rounded-full bg-amber-400/20 text-amber-200 px-4 py-1.5 text-sm font-black">
            🏆 New personal best!
          </p>
        ) : (
          <p className="text-sm font-bold text-slate-400">
            Your best: {Math.max(over.prevBest, over.fixed)}
          </p>
        )}
        <ShiftSubmit fixed={over.fixed} />
        <div className="w-full flex flex-col gap-2 mt-3">
          <button onClick={onAgain} className={`w-full ${btnRed}`}>
            ↻ New shift
          </button>
          <button onClick={onClose} className={`w-full ${btnGrey}`}>
            All missions
          </button>
        </div>
      </div>
    </Overlay>
  );
};

// ---------- promotion (after beating the boss) ----------

const Promotion: React.FC<{ outcome: Outcome; onDone: () => void }> = ({
  outcome,
  onDone,
}) => {
  const team = outcome.state.team;
  const [i, setI] = useState(0);
  const f = team[i];
  const before = outcome.before.ranks[f.roleId] ?? 0;
  const after = outcome.after.ranks[f.roleId] ?? 0;
  const up = after > before;

  useEffect(() => {
    const t1 = window.setTimeout(
      () =>
        confetti({
          particleCount: up ? 120 : 50,
          spread: 90,
          origin: { y: 0.42 },
          colors: ["#facc15", "#fb923c", "#ffffff", "#dc2626"],
        }),
      900,
    );
    buzz([30, 60, 30, 60, 80]);
    return () => window.clearTimeout(t1);
  }, [i, up]);

  const next = () => (i < team.length - 1 ? setI(i + 1) : onDone());
  const fUp = { ...f, rank: after };
  return (
    <Overlay label="Promotion" tint="#facc15">
      <button
        onClick={next}
        className="flex-1 flex flex-col items-center justify-center gap-4 text-center min-h-[85vh]"
        aria-label="Next"
      >
        <p className="text-[12px] font-black uppercase tracking-[0.3em] text-amber-200">
          Boss beaten · {i + 1}/{team.length}
        </p>
        <div className="relative" key={i}>
          <div
            className="absolute left-1/2 top-1/2 w-[420px] h-[420px] pointer-events-none opacity-60"
            style={{
              background:
                "repeating-conic-gradient(from 0deg, rgba(250,204,21,.35) 0deg 10deg, transparent 10deg 24deg)",
              maskImage: "radial-gradient(circle, black 20%, transparent 65%)",
              WebkitMaskImage:
                "radial-gradient(circle, black 20%, transparent 65%)",
              animation: "m-rays 14s linear infinite",
            }}
          />
          <div
            style={{
              animation: "m-spin-in 1100ms cubic-bezier(.2,.8,.3,1) both",
              width: 170,
            }}
          >
            <Art
              f={fUp}
              style={{ boxShadow: "0 0 40px 8px rgba(250,204,21,.5)" }}
            />
          </div>
        </div>
        <div
          key={`t${i}`}
          style={{ animation: "m-stamp 500ms 1000ms ease-out both" }}
          className="flex flex-col items-center gap-1"
        >
          <p className="text-4xl font-black italic uppercase tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-amber-300 via-yellow-200 to-amber-400 pr-1">
            {up ? "Promoted!" : "Top rank!"}
          </p>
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
        <span className="mt-4 text-[11px] font-black uppercase tracking-widest text-slate-500 animate-pulse">
          Tap to continue
        </span>
      </button>
    </Overlay>
  );
};

// ---------- the result ----------

const Result: React.FC<{
  outcome: Outcome;
  owned: Owned;
  daily?: Daily;
  onRecruit: (roleId: number, isNew: boolean) => void;
  onAgain: () => void;
  /** Plays left this visit (0: this was the last one). */
  playsLeft?: number;
  onTeam: () => void;
  onNextLevel?: () => void;
  onClose: () => void;
}> = ({
  outcome,
  owned,
  daily,
  onRecruit,
  onAgain,
  playsLeft = 0,
  onTeam,
  onNextLevel,
  onClose,
}) => {
  const { state: s, stars, before, after, pack, overqualified } = outcome;
  const won = s.status === "won";
  const quiz = React.useContext(QuizContext);
  const m = s.mission;
  const level = LEVELS[s.level];
  const yours = new Set(s.team.map((f) => f.roleId));
  const mvp = [...s.team].sort(
    (a, b) => (s.dealt[b.key] ?? 0) - (s.dealt[a.key] ?? 0),
  )[0];
  const mvpNow = { ...mvp, rank: after.ranks[mvp.roleId] ?? mvp.rank };
  const clearedBefore = clearedCount(before);
  const clearedAfter = clearedCount(after);
  // The stage path: a stage just cleared (★★★), its boss just opened, or a boss win opening the next level.
  const sIdx = stageIndex(s.level, m.id);
  const stageJustCleared = !daily && sIdx >= 0 && rowOpen(before, s.level) && !stageCleared(before, s.level, sIdx) && stageCleared(after, s.level, sIdx);
  const bossJustOpened = stageJustCleared && !bossReady(before, s.level) && bossReady(after, s.level);
  const nextLevelOpened = !daily && won && m.id === BOSS_ID && s.level !== "expert" && !bossBeaten(before, s.level);
  void clearedBefore;
  void clearedAfter;

  useEffect(() => {
    if (!won) return;
    const t = window.setTimeout(
      () =>
        confetti({
          particleCount: 50 + stars * 30,
          spread: 75,
          origin: { y: 0.25 },
          colors: ["#dc2626", "#f97316", "#f59e0b", "#ffffff"],
        }),
      300,
    );
    return () => window.clearTimeout(t);
  }, [won, stars]);

  return (
    <Overlay label="Mission result" tint={won ? "#f59e0b" : "#64748b"}>
      <div className="text-center flex flex-col items-center gap-1 pt-2">
        <span
          className="rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider"
          style={{
            background: daily ? "rgba(34,211,238,.15)" : `${level.colour}26`,
            color: daily ? "#a5f3fc" : level.colour,
          }}
        >
          {daily ? (
            <span className="inline-flex items-center gap-1.5">
              <CalendarCheck className="w-3.5 h-3.5" strokeWidth={2.6} /> Daily challenge · {modifierLabel(daily.modifier).icon} {modifierLabel(daily.modifier).text}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5">
              <LevelMark level={s.level} size={15} /> {level.name} · {shortName(m)}
            </span>
          )}
        </span>
        <h2
          className={`text-4xl font-black italic uppercase tracking-tight leading-none pr-[0.15em] pb-1 ${won ? "text-transparent bg-clip-text bg-gradient-to-r from-red-600 via-orange-500 to-amber-500" : "text-slate-200"}`}
          style={{ animation: "m-stamp 450ms ease-out both" }}
        >
          {won ? (daily ? "Challenge done!" : "Mission complete!") : "Time up!"}
        </h2>
        {won ? (
          <Stars n={stars} size="text-5xl" animate />
        ) : (
          <ProblemIcon
            m={m}
            size={72}
            anim="m-bounce 1.2s ease-in-out infinite"
          />
        )}
        {overqualified && won && (
          <p className="rounded-xl bg-amber-500/15 text-amber-200 px-3 py-1.5 text-[12px] font-black">
            ⚠️ Overqualified for {level.name}: max ★. Try{" "}
            {s.level === "intern" ? "Pro" : "Expert"} for full stars!
          </p>
        )}
        {(s.perfects > 0 || s.question === "right") && (
          <div
            className="flex flex-wrap justify-center gap-1.5 pt-1 text-[11px] font-black"
            style={{ animation: "m-in 400ms 1300ms ease-out both" }}
          >
            {s.perfects > 0 && (
              <span className="rounded-full bg-emerald-500/15 text-emerald-200 px-2.5 py-1">
                🎯 {s.perfects} perfect
              </span>
            )}
            {s.question === "right" && (
              <span className="rounded-full bg-cyan-400/15 text-cyan-200 px-2.5 py-1">
                <span className="inline-flex items-center gap-1"><Brain className="w-3.5 h-3.5" strokeWidth={2.6} /> Curveball solved</span>
              </span>
            )}
          </div>
        )}
      </div>

      {daily && won && (
        <p
          className="text-center text-[13px] font-black text-orange-200"
          style={{ animation: "m-in 400ms 900ms ease-out both" }}
        >
          🔥 {after.daily.streak}-day streak
          {outcome.dailyFirst
            ? ""
            : " · already done today, come back tomorrow!"}
        </p>
      )}

      {pack && (
        <RewardPack
          owned={owned}
          size={outcome.packSize}
          boss={m.track === "boss"}
          daily={!!daily}
          onGot={onRecruit}
        />
      )}
      {won && !pack && !daily && !overqualified && (
        <p className="text-center text-[12px] font-black text-cyan-200/80 rounded-2xl bg-cyan-400/5 border border-cyan-300/20 px-3 py-2 flex items-center justify-center gap-2">
          <MiniPack size={20} />
          {m.track === "boss"
            ? "Only ★★★ wins the boss pack. The win still promotes your team: try again tomorrow for the pack!"
            : outcome.packToday
              ? "Card pack already collected here today (new one tomorrow). Your wins still level up your cards!"
              : "Get ★★★ for a card pack (1 per mission a day)"}
        </p>
      )}
      {nextLevelOpened && (
        <p
          className="text-center text-[13px] font-black"
          style={{
            color: LEVELS[LEVEL_ORDER[LEVEL_ORDER.indexOf(s.level) + 1]].colour,
            animation: "m-stamp 450ms 1400ms ease-out both",
          }}
        >
          <span className="inline-flex items-center gap-1.5">
            <LockOpen className="w-4 h-4" strokeWidth={2.6} />
            <LevelMark level={LEVEL_ORDER[LEVEL_ORDER.indexOf(s.level) + 1]} size={18} />
            {LEVELS[LEVEL_ORDER[LEVEL_ORDER.indexOf(s.level) + 1]].name} stages unlocked!
          </span>
        </p>
      )}

      {/* A day in the job, from the card that did the most */}
      <div
        className="flex items-end gap-3"
        style={{ animation: "m-in 400ms 600ms ease-out both" }}
      >
        <div className="w-[84px] shrink-0">
          <Art f={mvpNow} />
          {won && (
            <p className="mt-1 text-center text-[10px] font-black uppercase tracking-wider text-amber-300">
              ★ Star player
            </p>
          )}
        </div>
        <div className="relative flex-1 rounded-2xl rounded-bl-sm bg-white text-slate-900 px-3 py-2.5 mb-5 shadow-xl">
          <p className="text-[10px] font-black uppercase tracking-[0.15em] text-red-600">
            A day as a {mvp.name}
          </p>
          <p className="text-[13px] font-semibold leading-snug">
            “{dayFor(mvp)}”
          </p>
          <span className="absolute -left-1.5 bottom-0 w-3 h-3 bg-white rotate-45" />
        </div>
      </div>

      {/* Who really fixes this */}
      <div
        className="rounded-2xl border border-cyan-300/30 bg-cyan-300/5 p-3 flex flex-col gap-2"
        style={{ animation: "m-in 400ms 900ms ease-out both" }}
      >
        <p className="text-[11px] font-black uppercase tracking-[0.2em] text-cyan-200">
          <span className="inline-flex items-center gap-1.5"><Briefcase className="w-3.5 h-3.5" strokeWidth={2.6} /> In real life</span>
        </p>
        <p className="text-[13px] leading-snug text-slate-200">{m.realLife}</p>
        <div className="flex flex-wrap gap-1.5">
          {m.heroes.map((id) => (
            <span
              key={id}
              className={`text-[11px] font-bold rounded-full px-2 py-0.5 ${yours.has(id) ? "bg-emerald-500/20 text-emerald-200" : "bg-white/10 text-slate-300"}`}
            >
              {yours.has(id) ? "✓ " : ""}
              {roleById(id).name}
            </span>
          ))}
        </div>
      </div>

      {!won && (
        <div className="flex flex-wrap items-center justify-center gap-1.5 rounded-2xl bg-amber-500/10 px-3 py-2 text-[12px] font-black text-amber-100">
          💡 Try
          {m.track === "boss" ? (
            <span>a new skill type with every move</span>
          ) : (
            m.weak.map((t) => <TypeChip key={t} type={t} mult="×2" />)
          )}
          <span>· tap in the green!</span>
        </div>
      )}
      {/* After an Intern win: grow the team with the career quiz */}
      {won && s.level === "intern" && quiz && (
        <button
          onClick={quiz.open}
          disabled={quiz.left <= 0}
          className="rounded-2xl border border-cyan-300/50 bg-cyan-400/10 px-3 py-2.5 text-left flex items-center gap-3 active:scale-[0.98] transition-transform disabled:opacity-60"
        >
          <IconTile Icon={Brain} colour="#22d3ee" size={40} />
          <span className="flex-1 leading-snug">
            <span className="block text-[14px] font-black text-cyan-100">Unlock a new career with a quiz</span>
            <span className="block text-[12px] font-bold text-slate-400">
              {quiz.left > 0 ? `3 questions · ${quiz.left} left today · it joins your team` : "No quiz unlocks left today: back tomorrow!"}
            </span>
          </span>
          {quiz.left > 0 && <span className="text-cyan-200 font-black">▸</span>}
        </button>
      )}
      {won && !daily && m.track !== "boss" && sIdx >= 0 && rowOpen(after, s.level) && (
        <p data-stage-result className="text-center text-[12px] font-bold text-slate-400">
          {bossJustOpened ? (
            <span className="text-red-200">🔓 All {STAGE_COUNT} stages cleared! The {LEVELS[s.level].name} boss is open · win it to get promoted ▲</span>
          ) : stageJustCleared ? (
            <span className="text-emerald-300">
              ✅ Stage {stageLabel(s.level, sIdx)} cleared!{sIdx + 1 < STAGE_COUNT ? ` Next: stage ${stageLabel(s.level, sIdx + 1)}` : ""}
            </span>
          ) : !stageCleared(after, s.level, sIdx) ? (
            <>Get ★★★ to clear stage {stageLabel(s.level, sIdx)} and open the next one</>
          ) : null}
        </p>
      )}

      <div className="flex flex-col gap-2 mt-auto pt-2">
        {outcome.finalTry ? (
          <>
            <p className="text-center text-[12px] font-bold text-slate-400">
              {m.track === "boss" ? "That was today's boss try on this level. Come back tomorrow for another!" : "No retries left here. You can start this mission again from the Missions screen: wins still level up your cards."}
            </p>
            <button data-back onClick={onClose} className={`${btnRed} text-base`}>
              Back to missions
            </button>
          </>
        ) : (
          <>
            {onNextLevel && (
              <button
                onClick={onNextLevel}
                className={`${btnRed} text-base`}
                style={{
                  background:
                    LEVELS[LEVEL_ORDER[LEVEL_ORDER.indexOf(s.level) + 1]].colour,
                }}
              >
                <span className="inline-flex items-center gap-2">
                  Try <span className="rounded-full ring-2 ring-white/90 inline-flex"><LevelMark level={LEVEL_ORDER[LEVEL_ORDER.indexOf(s.level) + 1]} size={20} /></span>
                  {LEVELS[LEVEL_ORDER[LEVEL_ORDER.indexOf(s.level) + 1]].name}
                  <Play className="w-3.5 h-3.5 fill-white" />
                </span>
              </button>
            )}
            <div className="flex gap-2">
              <button
                onClick={onAgain}
                className={`flex-1 ${onNextLevel ? btnGrey : btnRed}`}
              >
                {won ? "↻ Again" : "↻ Retry"} <span className="opacity-70 normal-case font-bold">({playsLeft} left)</span>
              </button>
              <button onClick={onTeam} className={`flex-1 ${btnGrey}`}>
                Team
              </button>
            </div>
            <button onClick={onClose} className={btnGrey}>
              All missions
            </button>
          </>
        )}
      </div>
    </Overlay>
  );
};

// ---------- recruiting a new career after a 3-star win ----------

/**
 * A card pack with a random career (diploma first, then a career: every diploma equally likely,
 * as at the booth). A career you don't have joins as an Explorer card; one you already have
 * becomes +1 experience for that career.
 */
const RewardPack: React.FC<{
  owned: Owned;
  boss?: boolean;
  daily?: boolean;
  /** From finishing the day's three daily missions. */
  dailyMissions?: boolean;
  /** Cards in the pack (2 or more: a booster pack). */
  size?: number;
  /** A prize from the Endless shift leaderboard. */
  leaderboard?: boolean;
  onGot: (roleId: number, isNew: boolean) => void;
}> = ({ owned, boss, daily, dailyMissions, size = 1, leaderboard, onGot }) => {
  const booster = size > 1;
  // The cards, drawn once. In a booster, a career drawn twice is new the first time and a
  // duplicate the second.
  const [cards] = useState<PackCard[]>(() => {
    const have = new Map(owned);
    const xp: Record<number, number> = { ...loadProgress().xp };
    return Array.from({ length: size }, () => {
      const roleId = randomRole().id;
      const isNew = !have.has(roleId);
      const xpBefore = xp[roleId] ?? 0;
      if (isNew) have.set(roleId, "explorer");
      else xp[roleId] = xpBefore + 1;
      return { roleId, result: { isNew, rarity: have.get(roleId), xpBefore, xpAfter: isNew ? xpBefore : xpBefore + 1 } };
    });
  });
  const got = cards[0];
  // The card is yours as soon as the pack appears (opening it is the show). Once only, even if
  // React runs the effect twice (development mode).
  const given = useRef(false);
  useEffect(() => {
    if (given.current) return;
    given.current = true;
    for (const c of cards) onGot(c.roleId, c.result.isNew);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState(false);
  const role = roleById(got.roleId);
  const tag = boss ? "Boss" : dailyMissions ? "Daily missions" : daily ? "Daily" : undefined;
  const title = leaderboard ? (booster ? "Leaderboard booster pack" : "Leaderboard card pack") : booster ? "Boss booster pack" : boss ? "Boss reward pack" : dailyMissions ? "Daily missions pack" : daily ? "Daily challenge pack" : "Career pack";
  return (
    <div
      className="rounded-3xl p-3 flex items-center gap-4 text-left"
      style={{
        animation: "m-in 400ms 600ms ease-out both",
        background: boss ? "linear-gradient(150deg, rgba(251,191,36,.2), rgba(2,6,23,.3))" : "linear-gradient(150deg, rgba(34,211,238,.18), rgba(2,6,23,.3))",
        boxShadow: boss ? "inset 0 0 0 1.5px rgba(252,211,77,.55)" : "inset 0 0 0 1.5px rgba(103,232,249,.5)",
      }}
    >
      <button onClick={() => setOpen(true)} className="shrink-0 active:scale-95 transition-transform" aria-label="Open the card pack" disabled={done}>
        <PackPicture width={84} booster={booster} label={done ? undefined : tag} style={done ? { filter: "grayscale(.6) brightness(.6)" } : { animation: "m-bounce 1.6s ease-in-out infinite" }} />
      </button>
      <div className="flex-1 min-w-0 flex flex-col gap-1.5">
        <p className={`text-[18px] font-black italic uppercase leading-tight ${boss ? "text-amber-100" : "text-cyan-100"}`}>
          {done ? "Pack opened!" : leaderboard ? (booster ? "Leaderboard booster pack!" : "Leaderboard card pack!") : booster ? "Boss booster pack!" : boss ? "Boss reward pack!" : dailyMissions ? "Daily missions pack!" : daily ? "Daily reward pack!" : "You earned a card pack!"}
        </p>
        {done && cards.length > 1 ? (
          <p className="text-[13px] font-bold text-slate-300 leading-snug">
            {cards.map((c) => (c.result.isNew ? `NEW ${roleById(c.roleId).name}` : `⚡+1 ${roleById(c.roleId).name}`)).join(" · ")}
          </p>
        ) : done ? (
          <p className="text-[13px] font-bold text-slate-300 leading-snug">
            {got.result.isNew ? (
              <>
                <span className="rounded-full bg-pink-500 px-1.5 py-[1px] text-[10px] font-black text-white mr-1">NEW</span>
                {role.name} joined your collection.
              </>
            ) : (
              <>Duplicate {role.name}: ⚡+1 power for that career.</>
            )}
          </p>
        ) : (
          <>
            <p className="text-[12px] font-bold text-slate-400 leading-snug">{booster ? `${size} career cards` : "1 career card"}: new ones, or duplicates that power yours up.</p>
            <button
              data-open-pack
              onClick={() => setOpen(true)}
              className="self-start rounded-full bg-gradient-to-r from-amber-300 to-orange-500 text-slate-950 px-5 py-2 text-[13px] font-black uppercase tracking-wide active:scale-95 transition-transform shadow-[0_8px_22px_-8px_#f97316]"
            >
              Open pack
            </button>
          </>
        )}
      </div>
      {open && (
        <CardPack
          cards={cards}
          booster={booster}
          tag={booster ? undefined : tag}
          title={title}
          onClose={() => {
            setOpen(false);
            setDone(true);
          }}
        />
      )}
    </div>
  );
};

export default Missions;
