import { LevelMark } from "./polish";
import { Siren } from "lucide-react";
import React, { useEffect, useRef, useState } from "react";
import confetti from "canvas-confetti";
import { roleById } from "../roles";
import {
  Action,
  BattleState,
  canAct,
  CHARGE_FULL,
  cooldownFor,
  cooldownOf,
  curveballOptions,
  effectOf,
  isBanned,
  LEVELS,
  specialsOff,
  Fighter,
  growAmount,
  isFull,
  makeFighter,
  nextThreat,
  playerMove,
  preview,
  questionOpen,
  resolveThreat,
  roundsLeft,
  Timing,
  TIMING_SWEEP_MS,
  timingSweepMs,
  waitingCards,
} from "./engine";
import { Mission, type Curveball as CurveballQ } from "./missions";
import { modifierLabel } from "./daily";
import {
  ABILITY_SHORT,
  Art,
  buzz,
  Coach,
  finishCoach,
  missionColour,
  Overlay,
  ProblemIcon,
  readCoach,
  shortName,
  threatIcon,
  threatShort,
} from "./parts";
import { SkillType, TYPES } from "./types";

/**
 * One mission, turn by turn. Each round every card acts once (any order); tapping a skill opens
 * the timing bar (tap in the green for PERFECT); used skills recharge for 2 rounds; abilities
 * fill up and glow when ready; the problem strikes back at the end of the round; a new ⚡ glitch
 * each round; and in round 2 a curveball asks which career you'd call.
 */

const THREAT_DELAY = 700; // ms after the last card acts
const ROUND_BANNER_MS = 1500;

interface Fx {
  id: number;
  text: string;
  colour: string;
  big?: boolean;
  burst?: string;
}

export const Battle: React.FC<{
  state: BattleState;
  setState: (s: BattleState) => void;
  onDone: (s: BattleState) => void;
  onLeave: () => void;
}> = ({ state: s, setState, onDone, onLeave }) => {
  const [sel, setSel] = useState(s.team[0].key);
  const [fx, setFx] = useState<Fx | null>(null);
  const [enemyAnim, setEnemyAnim] = useState<{
    id: number;
    kind: "hurt" | "grow" | "boom";
  } | null>(null);
  const [lunge, setLunge] = useState<{ id: number; key: string } | null>(null);
  const [banner, setBanner] = useState<{
    id: number;
    icon: string;
    text: string;
    good?: boolean;
  } | null>(null);
  const [sweep, setSweep] = useState<{ id: number; f: Fighter } | null>(null);
  const [roundBanner, setRoundBanner] = useState<{
    id: number;
    round: number;
    glitches: SkillType[];
  } | null>({
    id: 0,
    round: 1,
    glitches: [s.glitch, ...(s.glitch2 ? [s.glitch2] : [])],
  });
  const [bannerDue, setBannerDue] = useState(false);
  const [aiming, setAiming] = useState<{ key: string; move: number } | null>(
    null,
  );
  const [coach, setCoach] = useState(readCoach);
  const n = useRef(1);
  const m = s.mission;
  const selected = s.team.find((f) => f.key === sel) ?? s.team[0];

  // Keep a card that can still act selected.
  useEffect(() => {
    if (s.status !== "play") return;
    if (!canAct(s, sel)) {
      const next = waitingCards(s)[0];
      if (next) setSel(next.key);
    }
  }, [s, sel]);

  // Round banners fade by themselves.
  useEffect(() => {
    if (!roundBanner) return;
    const t = window.setTimeout(() => setRoundBanner(null), ROUND_BANNER_MS);
    return () => window.clearTimeout(t);
  }, [roundBanner]);

  // Everyone has acted: the problem's turn, then the next round.
  useEffect(() => {
    if (!s.threatDue || s.status !== "play") return;
    const t = window.setTimeout(() => {
      const threat = nextThreat(s);
      const next = resolveThreat(s);
      const id = ++n.current;
      if (s.block) setBanner({ id, icon: "🛡️", text: "Blocked!", good: true });
      else {
        setBanner({
          id,
          icon: threatIcon(threat),
          text: `${threat.text} · ${threatShort(threat, growAmount(s, threat.kind === "grow" ? threat.amount : 6))}`,
        });
        setEnemyAnim({ id, kind: "grow" });
        buzz(70);
      }
      setState(next);
      // The round banner is on its way: hold the curveball until it has been and gone (else
      // the curveball pops up, is hidden by the banner, then pops up again).
      if (next.status === "play") setBannerDue(true);
      if (next.status === "play")
        window.setTimeout(
          () =>
            (setBannerDue(false), setRoundBanner({
              id: id + 1000,
              round: next.round,
              glitches: [next.glitch, ...(next.glitch2 ? [next.glitch2] : [])],
            })),
          1300,
        );
      if (coach === 1) setCoach(2);
    }, THREAT_DELAY);
    return () => window.clearTimeout(t);
  }, [s]); // eslint-disable-line react-hooks/exhaustive-deps

  // Finished: the problem explodes (or time's up), then the result.
  useEffect(() => {
    if (s.status === "play") return;
    if (s.status === "won") {
      setEnemyAnim({ id: ++n.current, kind: "boom" });
      window.setTimeout(
        () =>
          confetti({
            particleCount: 80,
            spread: 85,
            origin: { y: 0.22 },
            colors: ["#dc2626", "#f97316", "#f59e0b", "#ffffff"],
          }),
        200,
      );
    }
    const t = window.setTimeout(() => onDone(s), 1700);
    return () => window.clearTimeout(t);
  }, [s.status]); // eslint-disable-line react-hooks/exhaustive-deps

  const doAction = (a: Action) => {
    const next = playerMove(s, a);
    if (next === s) return;
    const id = ++n.current;
    if (a.type === "answer") {
      setState(next);
      return;
    }
    const f = s.team.find((x) => x.key === a.key)!;
    const dmg = (next.dealt[f.key] ?? 0) - (s.dealt[f.key] ?? 0);
    if (a.type === "ability") {
      setSweep({ id, f });
      buzz([30, 40, 30]);
      if (f.ability.kind !== "strike")
        setFx({
          id,
          text: `${ABILITY_SHORT[f.ability.kind].icon} ${ABILITY_SHORT[f.ability.kind].text}`,
          colour: "#fde047",
          big: true,
        });
    }
    if (dmg > 0) {
      const type = a.type === "skill" ? f.moves[a.move].type : null;
      const eff = type ? effectOf(m, type, s.usedTypes).effect : "super";
      const great = eff === "super" || eff === "fresh" || a.type === "ability";
      const timing = a.type === "skill" ? (a.timing ?? "good") : "good";
      setLunge({ id, key: f.key });
      setEnemyAnim({ id, kind: "hurt" });
      setFx({
        id,
        text: `${a.type === "ability" ? "💥 " : great ? "×2 " : eff === "weak" ? "×½ " : ""}−${dmg}`,
        colour:
          great || timing === "perfect"
            ? "#6ee7b7"
            : eff === "weak" || timing === "miss"
              ? "#94a3b8"
              : "#ffffff",
        big: great || timing === "perfect",
        burst: type ? TYPES[type].colour : "#fde047",
      });
      buzz(great ? [25, 40, 25] : 15);
      if (coach === 0) setCoach(1);
    }
    setState(next);
  };

  const left = roundsLeft(s);
  const threat = nextThreat(s);
  const pct = Math.max(0, Math.min(100, (s.problem / s.maxProblem) * 100));
  const busyBanner = !!roundBanner || !!banner;
  const showQuestion = questionOpen(s) && !roundBanner && !bannerDue && s.status === "play";
  const waiting = waitingCards(s);
  const locked = s.threatDue || showQuestion || s.status !== "play";
  const enemyCss =
    enemyAnim?.kind === "hurt"
      ? "m-shake 420ms ease-out, m-flash 300ms ease-out"
      : enemyAnim?.kind === "grow"
        ? "m-grow 500ms ease-out"
        : enemyAnim?.kind === "boom"
          ? "m-boom 700ms ease-in forwards"
          : "m-bounce 2.4s ease-in-out infinite";
  const charge = (k: string) => Math.min(1, (s.charge[k] ?? 0) / CHARGE_FULL);
  const ready =
    !specialsOff(s) &&
    isFull(s, selected.key) &&
    s.stunned !== selected.key &&
    !(selected.ability.kind === "strike" && s.acted.includes(selected.key));

  return (
    <Overlay label={`Battle: ${m.name}`} tint={missionColour(m)}>
      {/* The problem strikes back: red flash and a banner */}
      {banner && (
        <>
          {!banner.good && (
            <div
              key={`v${banner.id}`}
              className="fixed inset-0 z-30 pointer-events-none"
              style={{
                boxShadow: "inset 0 0 90px 30px rgba(220,38,38,.75)",
                animation: "m-vignette 900ms ease-out forwards",
              }}
            />
          )}
          <div
            key={`b${banner.id}`}
            className="fixed left-0 right-0 top-0 z-30 flex justify-center pointer-events-none px-4 pt-3"
            style={{ animation: "m-banner 1700ms ease-in-out forwards" }}
            onAnimationEnd={() => setBanner(null)}
          >
            <div
              className={`rounded-2xl px-4 py-2.5 text-[14px] font-black shadow-2xl flex items-center gap-2 ${banner.good ? "bg-emerald-500 text-slate-950" : "bg-red-600 text-white"}`}
            >
              <span className="text-xl">{banner.icon}</span> {banner.text}
            </div>
          </div>
        </>
      )}
      {/* New round: number and this round's glitch */}
      {roundBanner && s.status === "play" && (
        <div
          key={`r${roundBanner.id}`}
          className="fixed inset-0 z-30 flex items-center justify-center pointer-events-none bg-black/40"
        >
          <div
            className="text-center"
            style={{
              animation: `m-round ${ROUND_BANNER_MS}ms ease-out forwards`,
            }}
          >
            <p className="text-6xl font-black italic uppercase tracking-tight text-white drop-shadow-[0_4px_12px_rgba(0,0,0,.8)] pr-2">
              Round {roundBanner.round}
            </p>
            <span className="mt-2 flex flex-col items-center gap-2">
              {roundBanner.glitches.map((g) => (
                <span
                  key={g}
                  className="inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-base font-black bg-slate-950"
                  style={{
                    boxShadow: `0 0 0 2px ${TYPES[g].colour}, 0 0 24px ${TYPES[g].colour}`,
                    color: TYPES[g].colour,
                  }}
                >
                  <span
                    style={{
                      animation: "m-glitch 300ms linear infinite",
                      display: "inline-block",
                    }}
                  >
                    ⚡
                  </span>{" "}
                  Glitch: {TYPES[g].icon} {TYPES[g].name} ×
                  {s.modifier?.kind === "mega-glitch" ? "2.25" : "1.5"}
                </span>
              ))}
            </span>
          </div>
        </div>
      )}
      {/* Signature ability: a gold sweep */}
      {sweep && (
        <div
          key={`s${sweep.id}`}
          className="fixed left-0 right-0 top-[38%] z-30 pointer-events-none"
          style={{ animation: "m-sweep 1300ms ease-in-out forwards" }}
          onAnimationEnd={() => setSweep(null)}
        >
          <div className="mx-auto max-w-md bg-gradient-to-r from-amber-500 via-yellow-300 to-amber-500 text-slate-950 py-3 px-6 text-center shadow-2xl">
            <p className="text-[11px] font-black uppercase tracking-[0.25em]">
              {sweep.f.name}
            </p>
            <p className="text-2xl font-black italic uppercase leading-none">
              ★ {sweep.f.ability.name}!
            </p>
          </div>
        </div>
      )}

      <div className="flex items-center justify-between gap-2">
        <button
          onClick={onLeave}
          className="text-sm font-bold text-slate-400 active:text-white"
        >
          ‹ Leave
        </button>
        <span className="flex items-center gap-1">
          <span
            className="rounded-full px-2 py-0.5 text-[10px] font-black uppercase tracking-wider"
            style={{
              background: `${LEVELS[s.level].colour}26`,
              color: LEVELS[s.level].colour,
            }}
          >
            <span className="inline-flex items-center gap-1">
              <LevelMark level={s.level} size={14} /> {LEVELS[s.level].name}
            </span>
          </span>
          {s.modifier && (
            <span
              className="rounded-full px-2 py-0.5 text-[10px] font-black bg-cyan-400/15 text-cyan-200"
              title={modifierLabel(s.modifier).text}
            >
              {modifierLabel(s.modifier).icon}
            </span>
          )}
        </span>
        <span
          className="flex items-center gap-1.5"
          aria-label={`Round ${s.round}, ${left} rounds left`}
        >
          <span className="text-[11px] font-black uppercase tracking-widest text-slate-300">
            Round {s.round}
          </span>
          {Array.from({ length: Math.max(left, 0) }, (_, i) => (
            <i
              key={i}
              className={`block w-3 h-3 rounded-full ${i === 0 ? "ring-2 ring-white/70" : ""} ${left <= 1 ? "bg-red-500 animate-pulse" : "bg-amber-300"}`}
            />
          ))}
        </span>
      </div>

      {/* The problem */}
      <div className="flex flex-col items-center gap-1.5">
        <div className="relative">
          <div key={enemyAnim?.id ?? 0} style={{ animation: enemyCss }}>
            <ProblemIcon m={m} size={116} />
          </div>
          {/* This round's glitch (two on Expert), jittering on the problem */}
          {s.status === "play" &&
            [s.glitch, ...(s.glitch2 ? [s.glitch2] : [])].map((g, gi) => (
              <span
                key={g + gi}
                className="absolute rounded-full px-2 py-1 text-[13px] font-black shadow-lg bg-slate-950"
                style={{
                  right: -16,
                  top: gi === 0 ? -4 : 30,
                  boxShadow: `0 0 0 2px ${TYPES[g].colour}, 0 0 14px ${TYPES[g].colour}`,
                  color: TYPES[g].colour,
                  animation: "m-glitch 380ms linear infinite",
                }}
                title={`Glitch: ${TYPES[g].name} this round`}
              >
                ⚡{TYPES[g].icon}
              </span>
            ))}
          {fx?.burst && (
            <span
              key={`r${fx.id}`}
              className="absolute left-1/2 top-1/2 w-28 h-28 rounded-full pointer-events-none"
              style={{
                border: `6px solid ${fx.burst}`,
                animation: "m-burst 600ms ease-out forwards",
              }}
            />
          )}
          {fx && (
            <span
              key={`f${fx.id}`}
              className={`absolute left-1/2 top-1/2 z-10 whitespace-nowrap font-black pointer-events-none drop-shadow-[0_3px_6px_rgba(0,0,0,.9)] ${fx.big ? "text-4xl" : "text-3xl"}`}
              style={{
                color: fx.colour,
                animation: "m-pop 1000ms ease-out forwards",
              }}
            >
              {fx.text}
            </span>
          )}
        </div>
        <h2 className="text-lg font-black italic uppercase tracking-tight leading-none text-center">
          {shortName(m)}
        </h2>
        <div className="w-full relative h-6 rounded-full bg-black/50 overflow-hidden ring-1 ring-white/10">
          <div
            className="h-full rounded-full transition-[width] duration-500 ease-out"
            style={{
              width: `${pct}%`,
              background: "linear-gradient(90deg, #dc2626, #f97316, #f59e0b)",
            }}
          />
          <span className="absolute inset-0 flex items-center justify-center text-[12px] font-black tabular-nums drop-shadow">
            {s.problem}
          </span>
        </div>
        <div className="flex flex-wrap justify-center items-center gap-1.5 text-[11px] font-black">
          {s.status === "play" && !s.threatDue && (
            <span
              className={`rounded-full px-2.5 py-1 ${s.block ? "bg-emerald-500/15 text-emerald-200 line-through" : "bg-red-500/20 text-red-200"}`}
            >
              End of round {threatIcon(threat)}{" "}
              {threatShort(
                threat,
                growAmount(s, threat.kind === "grow" ? threat.amount : 6),
              )}
            </span>
          )}
          {s.block && (
            <span className="rounded-full px-2.5 py-1 bg-emerald-500/15 text-emerald-200">
              🛡️
            </span>
          )}
          {s.weaken > 0 && (
            <span className="rounded-full px-2.5 py-1 bg-purple-500/20 text-purple-200">
              🎯 ×{s.weaken}
            </span>
          )}
          {s.boostUntil >= s.round && (
            <span className="rounded-full px-2.5 py-1 bg-amber-500/20 text-amber-200">
              ⚡+3
            </span>
          )}
          {s.answerBoost === s.round && (
            <span className="rounded-full px-2.5 py-1 bg-cyan-400/20 text-cyan-200">
              🧠 +2
            </span>
          )}
          {m.track !== "boss" &&
            m.weak.map((t) => (
              <span
                key={t}
                className="rounded-full px-2 py-1 bg-white/5"
                title={`Weak to ${TYPES[t].name}`}
              >
                ×2 {TYPES[t].icon}
              </span>
            ))}
          {m.track === "boss" &&
            (Object.keys(TYPES) as SkillType[]).map((t) => (
              <span
                key={t}
                className={`rounded-full px-1.5 py-1 ${s.usedTypes.includes(t) ? "opacity-25" : "bg-white/10"}`}
                title={TYPES[t].name}
              >
                {TYPES[t].icon}
              </span>
            ))}
        </div>
      </div>

      {coach === 1 && s.status === "play" && !s.threatDue && (
        <Coach text="👉 Next card! Each card acts once a round" />
      )}
      {coach === 2 && s.status === "play" && !busyBanner && !showQuestion && (
        <Coach
          text="⏳ Used skills recharge · ★ fills up"
          onOk={() => {
            setCoach(99);
            finishCoach();
          }}
        />
      )}

      {/* Your team */}
      <div className="grid grid-cols-3 gap-2.5">
        {s.team.map((f) => {
          const busy = s.stunned === f.key && s.status === "play";
          const done = s.acted.includes(f.key) && s.status === "play";
          const full = isFull(s, f.key);
          return (
            <button
              key={f.key}
              onClick={() => setSel(f.key)}
              aria-pressed={sel === f.key}
              aria-label={f.name}
              className={`relative min-w-0 rounded-xl p-1.5 text-left transition-all ${sel === f.key ? "bg-orange-500/20 ring-2 ring-orange-400 -translate-y-1" : "bg-white/5"}`}
            >
              <div
                key={lunge?.key === f.key ? lunge.id : 0}
                style={
                  lunge?.key === f.key
                    ? { animation: "m-lunge 380ms ease-out" }
                    : undefined
                }
              >
                <Art
                  f={f}
                  className={busy || done ? "grayscale opacity-45" : ""}
                />
              </div>
              {busy && (
                <span className="absolute inset-x-0 top-[28%] text-center text-3xl">
                  😵
                </span>
              )}
              {done && !busy && (
                <span className="absolute inset-x-1.5 top-[30%] text-center text-[11px] font-black uppercase tracking-wider bg-black/70 rounded py-1">
                  ✓ Done
                </span>
              )}
              {full && (
                <span
                  className="absolute top-0.5 right-0.5 w-6 h-6 rounded-full bg-amber-400 text-slate-950 text-[12px] font-black flex items-center justify-center"
                  style={{ animation: "m-glow 1.2s ease-in-out infinite" }}
                >
                  ★
                </span>
              )}
              <span className="block mt-1 text-[11px] font-bold leading-tight truncate">
                {f.name}
              </span>
              <span className="flex items-center gap-1.5">
                <span className="text-[11px] font-black text-amber-300">
                  ⚡
                  {f.power +
                    s.bonus +
                    (s.boostUntil >= s.round ? 3 : 0) +
                    (s.answerBoost === s.round ? 2 : 0)}
                </span>
                <span
                  className="flex-1 h-1.5 rounded-full bg-white/10 overflow-hidden"
                  title="Special move charge"
                >
                  <i
                    className={`block h-full rounded-full ${full ? "bg-amber-300" : "bg-amber-500/70"}`}
                    style={{
                      width: `${charge(f.key) * 100}%`,
                      transition: "width 400ms",
                    }}
                  />
                </span>
              </span>
            </button>
          );
        })}
      </div>

      {s.status === "play" && !locked && (
        <p className="text-center text-[11px] font-black uppercase tracking-[0.2em] text-slate-400">
          {waiting.length === 0
            ? ""
            : canAct(s, selected.key)
              ? `${selected.name} · ${waiting.length} to move`
              : "Pick a card that hasn’t moved"}
        </p>
      )}
      {coach === 0 && s.status === "play" && !busyBanner && (
        <Coach text="👇 Tap a skill" />
      )}

      {/* The selected card's skills */}
      {s.status === "play" && (
        <div
          className={`flex flex-col gap-2 transition-opacity ${locked || !canAct(s, selected.key) ? "opacity-45 pointer-events-none" : ""}`}
        >
          <div className="grid grid-cols-2 gap-2">
            {selected.moves.map((mv, i) => {
              const p = preview(s, selected, mv);
              const great = p.effect === "super" || p.effect === "fresh";
              const cd = cooldownOf(s, selected.key, i);
              const banned = isBanned(s, mv);
              return (
                <button
                  key={i}
                  disabled={cd > 0 || banned}
                  onClick={() => setAiming({ key: selected.key, move: i })}
                  className="relative text-left rounded-2xl px-3 py-2.5 active:scale-95 transition-transform overflow-hidden min-h-[66px] disabled:active:scale-100"
                  style={{
                    background: mv.signature
                      ? `linear-gradient(140deg, ${TYPES[mv.type].colour}66, rgba(250,204,21,0.18))`
                      : `linear-gradient(140deg, ${TYPES[mv.type].colour}${p.effect === "weak" ? "1f" : "4d"}, rgba(255,255,255,0.04))`,
                    boxShadow: `inset 0 0 0 ${great || mv.signature ? 2 : 1}px ${great ? "#34d399" : mv.signature ? "#facc15aa" : TYPES[mv.type].colour + "55"}`,
                  }}
                >
                  <span
                    className={`flex items-center gap-1.5 text-[13px] font-black leading-tight pr-10 `}
                  >
                    <span aria-hidden="true">{TYPES[mv.type].icon}</span>
                    {mv.name}
                  </span>
                  <span className="mt-1 flex items-baseline gap-1.5">
                    <span
                      className={`text-xl font-black tabular-nums leading-none ${p.effect === "weak" ? "text-slate-500" : "text-white"}`}
                    >
                      −{p.damage}
                    </span>
                  </span>
                  <span className="absolute right-2 top-2 flex flex-col items-end gap-0.5">
                    {great && (
                      <span className="rounded-md bg-emerald-400 text-slate-950 px-1.5 py-0.5 text-[11px] font-black">
                        ×2
                      </span>
                    )}
                    {p.effect === "weak" && (
                      <span className="rounded-md bg-white/10 text-slate-400 px-1.5 py-0.5 text-[11px] font-black">
                        ×½
                      </span>
                    )}
                    {p.glitch && (
                      <span
                        className="rounded-md px-1.5 py-0.5 text-[11px] font-black text-slate-950"
                        style={{
                          background: TYPES[mv.type].colour,
                          animation: "m-glitch 380ms linear infinite",
                        }}
                      >
                        ⚡
                      </span>
                    )}
                  </span>
                  {banned && (
                    <span className="absolute inset-0 rounded-2xl bg-slate-950/85 flex items-center justify-center gap-1.5 text-[12px] font-black text-slate-400">
                      🚫 Off today
                    </span>
                  )}
                  {cd > 0 && !banned && (
                    <span className="absolute inset-0 rounded-2xl bg-slate-950/80 flex items-center justify-center gap-2 text-[13px] font-black text-slate-300">
                      <span className="relative w-8 h-8">
                        <svg viewBox="0 0 36 36" className="w-8 h-8 -rotate-90">
                          <circle
                            cx="18"
                            cy="18"
                            r="15"
                            fill="none"
                            stroke="rgba(255,255,255,.15)"
                            strokeWidth="4"
                          />
                          <circle
                            cx="18"
                            cy="18"
                            r="15"
                            fill="none"
                            stroke={TYPES[mv.type].colour}
                            strokeWidth="4"
                            strokeDasharray={`${(1 - cd / cooldownFor(mv)) * 94.2} 94.2`}
                            strokeLinecap="round"
                          />
                        </svg>
                        <span className="absolute inset-0 flex items-center justify-center text-[12px]">
                          {cd}
                        </span>
                      </span>
                      Recharging
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          <button
            onClick={() => doAction({ type: "ability", key: selected.key })}
            disabled={!ready}
            className="relative overflow-hidden rounded-2xl px-3 py-2.5 border-2 border-amber-400/70 active:scale-[0.98] transition-transform disabled:border-white/10 flex items-center justify-between gap-2"
            style={
              ready
                ? {
                    animation: "m-glow 1.2s ease-in-out infinite",
                    background:
                      "linear-gradient(90deg, rgba(245,158,11,.45), rgba(253,224,71,.2))",
                  }
                : { background: "rgba(255,255,255,.04)" }
            }
          >
            {!ready && (
              <span
                className="absolute inset-y-0 left-0 bg-amber-400/20"
                style={{ width: `${charge(selected.key) * 100}%` }}
              />
            )}
            <span
              className={`relative text-[14px] font-black truncate ${ready ? "text-amber-100" : "text-amber-200/60"}`}
            >
              ★ {selected.ability.name}
            </span>
            <span className="relative shrink-0 flex items-center gap-1.5 text-[12px] font-black">
              <span className={ready ? "" : "opacity-60"}>
                {ABILITY_SHORT[selected.ability.kind].icon}{" "}
                {ABILITY_SHORT[selected.ability.kind].text}
              </span>
              {ready ? (
                <span className="rounded bg-amber-300 text-slate-950 px-1.5 text-[10px] uppercase">
                  Ready!
                </span>
              ) : (
                <span className="rounded bg-white/10 text-slate-300 px-1.5 text-[10px] tabular-nums">
                  {Math.round(charge(selected.key) * 100)}%
                </span>
              )}
            </span>
          </button>
        </div>
      )}
      {s.status !== "play" && (
        <p
          className={`text-center text-4xl font-black italic uppercase ${s.status === "won" ? "text-emerald-300" : "text-red-300"}`}
          style={{ animation: "m-stamp 450ms ease-out both" }}
        >
          {s.status === "won" ? "Fixed it!" : "⏱️ Time up!"}
        </p>
      )}

      {aiming && (
        <TimingBar
          move={
            s.team.find((f) => f.key === aiming.key)!.moves[aiming.move].name
          }
          type={
            s.team.find((f) => f.key === aiming.key)!.moves[aiming.move].type
          }
          firstTime={coach < 2}
          onDone={(timing) => {
            const a = aiming;
            setAiming(null);
            doAction({ type: "skill", key: a.key, move: a.move, timing });
          }}
        />
      )}
      {showQuestion && (
        <Curveball
          mission={m}
          curveball={s.curveball ?? m.curveball}
          choices={LEVELS[s.level].choices}
          onAnswer={(correct) => doAction({ type: "answer", correct })}
        />
      )}
    </Overlay>
  );
};

// ---------- the timing tap ----------

const PERFECT: [number, number] = [0.41, 0.59];
const GOOD: [number, number] = [0.2, 0.8];

/** A needle swings across a bar: tap when it's in the green for PERFECT. */
const TimingBar: React.FC<{
  move: string;
  type: SkillType;
  firstTime: boolean;
  onDone: (t: Timing) => void;
}> = ({ move, type, firstTime, onDone }) => {
  const needle = useRef<HTMLDivElement>(null);
  const pos = useRef(0);
  const [result, setResult] = useState<Timing | null>(null);
  const stopped = useRef(false);
  // A new speed every time (the usual one while the coach is teaching it).
  const [sweep] = useState(() => (firstTime ? TIMING_SWEEP_MS : timingSweepMs()));

  useEffect(() => {
    const t0 = performance.now();
    let raf = 0;
    const tick = (t: number) => {
      if (stopped.current) return;
      const phase = ((t - t0) / sweep) % 2;
      pos.current = phase < 1 ? phase : 2 - phase;
      if (needle.current) needle.current.style.left = `${pos.current * 100}%`;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    // Nobody taps: count it as a good hit.
    const auto = window.setTimeout(() => stop("good"), 4500);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        stop();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(auto);
      window.removeEventListener("keydown", onKey);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const stop = (forced?: Timing) => {
    if (stopped.current) return;
    stopped.current = true;
    const p = pos.current;
    const t: Timing =
      forced ??
      (p >= PERFECT[0] && p <= PERFECT[1]
        ? "perfect"
        : p >= GOOD[0] && p <= GOOD[1]
          ? "good"
          : "miss");
    setResult(t);
    buzz(t === "perfect" ? [15, 25, 15] : 10);
    window.setTimeout(() => onDone(t), 420);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50"
      onPointerDown={() => stop()}
      role="dialog"
      aria-label="Tap when the needle is in the green"
    >
      <div
        className="w-full max-w-md rounded-t-3xl bg-slate-900 border-t border-white/10 px-5 pt-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] flex flex-col items-center gap-3"
        style={{ animation: "m-in 160ms ease-out both" }}
      >
        <p
          className="text-[12px] font-black uppercase tracking-[0.2em]"
          style={{ color: TYPES[type].colour, filter: "brightness(1.3)" }}
        >
          {TYPES[type].icon} {move}
        </p>
        <div className="relative w-full h-12 rounded-full overflow-hidden ring-2 ring-white/15">
          <div
            className="absolute inset-0"
            style={{
              background: `linear-gradient(90deg, #7f1d1d 0%, #7f1d1d ${GOOD[0] * 100}%, #a16207 ${GOOD[0] * 100}%, #a16207 ${PERFECT[0] * 100}%, #16a34a ${PERFECT[0] * 100}%, #16a34a ${PERFECT[1] * 100}%, #a16207 ${PERFECT[1] * 100}%, #a16207 ${GOOD[1] * 100}%, #7f1d1d ${GOOD[1] * 100}%)`,
            }}
          />
          <span
            className="absolute inset-y-0 flex items-center justify-center text-[11px] font-black text-white/90"
            style={{
              left: `${PERFECT[0] * 100}%`,
              width: `${(PERFECT[1] - PERFECT[0]) * 100}%`,
            }}
          >
            PERFECT
          </span>
          <div
            ref={needle}
            className="absolute top-0 bottom-0 w-1.5 -ml-[3px] bg-white shadow-[0_0_12px_4px_rgba(255,255,255,.8)]"
            style={{ left: "0%" }}
          />
        </div>
        {result ? (
          <p
            className={`text-4xl font-black italic uppercase ${result === "perfect" ? "text-emerald-300" : result === "good" ? "text-amber-200" : "text-slate-400"}`}
            style={{ animation: "m-stamp 300ms ease-out both" }}
          >
            {result === "perfect"
              ? "Perfect! ×1.5"
              : result === "good"
                ? "Good!"
                : "Oops ×0.6"}
          </p>
        ) : (
          <p
            className="text-2xl font-black italic uppercase text-white"
            style={{ animation: "m-bounce 600ms ease-in-out infinite" }}
          >
            Tap!
            {sweep < 500 ? (
              <span className="ml-2 align-middle rounded-full bg-fuchsia-500 px-2 py-0.5 text-xs not-italic tracking-wider">⚡⚡ Very fast</span>
            ) : sweep < TIMING_SWEEP_MS ? (
              <span className="ml-2 align-middle rounded-full bg-orange-500 px-2 py-0.5 text-xs not-italic tracking-wider">⚡ Fast</span>
            ) : null}
          </p>
        )}
        {firstTime && !result && (
          <p className="text-[12px] font-bold text-slate-400 -mt-1">
            Tap anywhere when the needle is in the green
          </p>
        )}
      </div>
    </div>
  );
};

// ---------- the curveball ----------

const ANSWER_SECONDS = 10;

/** Mid-mission: "Who would you call?" Two careers, ten seconds. */
const Curveball: React.FC<{
  mission: Mission;
  curveball: CurveballQ;
  choices: 2 | 3;
  onAnswer: (correct: boolean) => void;
}> = ({ mission, curveball: cb, choices, onAnswer }) => {
  const options = curveballOptions(mission, choices, cb);
  const [picked, setPicked] = useState<number | null>(null);
  const [left, setLeft] = useState(ANSWER_SECONDS);

  useEffect(() => {
    if (picked !== null) return;
    if (left <= 0) {
      setPicked(-1);
      return;
    }
    const t = window.setTimeout(() => setLeft((x) => x - 1), 1000);
    return () => window.clearTimeout(t);
  }, [left, picked]);

  useEffect(() => {
    buzz([40, 60, 40]);
  }, []);

  const pick = (id: number) => {
    if (picked !== null) return;
    setPicked(id);
    if (id === cb.right) {
      buzz([20, 30, 20]);
      confetti({
        particleCount: 50,
        spread: 60,
        origin: { y: 0.55 },
        colors: ["#22d3ee", "#a5f3fc", "#ffffff"],
      });
    } else buzz(120);
  };
  const right = picked === cb.right;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 px-4"
      role="dialog"
      aria-label="Curveball question"
    >
      <div
        className="w-full max-w-sm rounded-3xl bg-slate-900 border-2 border-cyan-300/50 p-4 flex flex-col gap-3 shadow-2xl shadow-cyan-500/20"
        style={{ animation: "m-stamp 380ms ease-out both" }}
      >
        <div className="flex items-center justify-between">
          <p
            className="text-xl font-black italic uppercase text-cyan-200"
            style={{ animation: "m-wobble 500ms ease-in-out 2" }}
          >
            <span className="inline-flex items-center gap-2">
              <Siren className="w-6 h-6 text-cyan-300" strokeWidth={2.4} style={{ filter: "drop-shadow(0 0 6px #22d3ee)" }} /> Curveball!
            </span>
          </p>
          {picked === null && (
            <span
              className={`w-9 h-9 rounded-full flex items-center justify-center text-sm font-black tabular-nums ${left <= 3 ? "bg-red-600 animate-pulse" : "bg-white/10"}`}
            >
              {left}
            </span>
          )}
        </div>
        <p className="text-[17px] font-black leading-snug">{cb.text}</p>
        <p className="text-[12px] font-black uppercase tracking-[0.2em] text-slate-400">
          Who would you call?
        </p>
        <div
          className={`grid gap-2.5 ${options.length === 3 ? "grid-cols-3" : "grid-cols-2"}`}
        >
          {options.map((id) => {
            const f = makeFighter(id, "explorer");
            const state =
              picked === null
                ? "idle"
                : id === cb.right
                  ? "right"
                  : id === picked
                    ? "wrong"
                    : "dim";
            return (
              <button
                key={id}
                onClick={() => pick(id)}
                disabled={picked !== null}
                className={`relative rounded-2xl p-2 text-center transition-all ${
                  state === "right"
                    ? "bg-emerald-500/25 ring-2 ring-emerald-400 scale-105"
                    : state === "wrong"
                      ? "bg-red-500/20 ring-2 ring-red-500 opacity-80"
                      : state === "dim"
                        ? "opacity-40"
                        : "bg-white/5 active:scale-95"
                }`}
              >
                <Art f={f} />
                <span className="block mt-1.5 text-[12px] font-black leading-tight">
                  {roleById(id).name}
                </span>
                {state === "right" && (
                  <span className="absolute -top-2 -right-2 w-8 h-8 rounded-full bg-emerald-400 text-slate-950 text-lg font-black flex items-center justify-center">
                    ✓
                  </span>
                )}
                {state === "wrong" && (
                  <span className="absolute -top-2 -right-2 w-8 h-8 rounded-full bg-red-500 text-white text-lg font-black flex items-center justify-center">
                    ✗
                  </span>
                )}
              </button>
            );
          })}
        </div>
        {picked !== null && (
          <div
            className="flex flex-col gap-2"
            style={{ animation: "m-in 250ms ease-out both" }}
          >
            <p
              className={`rounded-xl px-3 py-2 text-[13px] leading-snug ${right ? "bg-emerald-500/15 text-emerald-100" : "bg-amber-500/15 text-amber-100"}`}
            >
              <b>
                {right
                  ? "🧠 Expert help! Team +2 ⚡ and ★ charge this round. "
                  : picked === -1
                    ? "⏱️ Too slow! "
                    : "Not quite. "}
              </b>
              {cb.why}
            </p>
            <button
              onClick={() => onAnswer(right)}
              className="py-3 rounded-2xl bg-orange-500 active:bg-orange-400 text-slate-950 text-sm font-black uppercase tracking-wider"
            >
              Back to the mission ▸
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
