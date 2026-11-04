import React from "react";
import { Brain, CalendarCheck, Crown, Flame, Gamepad2, Infinity as InfinityIcon, Sprout, Star, Trophy, Zap, type LucideIcon } from "lucide-react";
import type { Level } from "./engine";
import type { GoalId } from "./dailyMissions";

/**
 * Small drawn pieces for the phone's Missions screens, in the booth's dark-glow look:
 * goal icons, a progress ring, a mini card pack (for rewards) and a ribbon banner.
 * All CSS and SVG: no pictures to download.
 */

/** Shared dark layers (lighter = closer): page, tiles, raised panels, selected/tracks. */
export const SURFACE = { page: "#070A14", panel: "#0D1220", raised: "#141B2E", top: "#1C2540", line: "rgba(148,163,184,.12)" };
/** A plain tile: no glow. A coloured ring only when it needs the player (ready to claim, etc.). */
export const tile = (ring?: string): React.CSSProperties => ({
  background: SURFACE.panel,
  boxShadow: ring ? `inset 0 0 0 1.5px ${ring}` : `inset 0 0 0 1px ${SURFACE.line}`,
});

export const GOAL_LOOK: Record<GoalId, { Icon: LucideIcon; colour: string }> = {
  play2: { Icon: Gamepad2, colour: "#38bdf8" },
  win1: { Icon: Trophy, colour: "#f59e0b" },
  win3: { Icon: Trophy, colour: "#f97316" },
  three: { Icon: Star, colour: "#facc15" },
  daily: { Icon: CalendarCheck, colour: "#a78bfa" },
  hard: { Icon: Flame, colour: "#ef4444" },
  quiz: { Icon: Brain, colour: "#22d3ee" },
  shift: { Icon: InfinityIcon, colour: "#34d399" },
};

/** A rounded tile with a glowing icon in it. */
export const IconTile: React.FC<{ Icon: LucideIcon; colour: string; size?: number; done?: boolean }> = ({ Icon, colour, size = 44, done }) => (
  <span
    className="relative shrink-0 rounded-2xl flex items-center justify-center"
    style={{
      width: size,
      height: size,
      background: `radial-gradient(circle at 30% 25%, ${colour}55, ${colour}18 70%)`,
      boxShadow: `inset 0 0 0 1.5px ${colour}66, 0 0 18px -6px ${colour}`,
    }}
  >
    <Icon style={{ width: size * 0.5, height: size * 0.5, color: colour, filter: `drop-shadow(0 0 6px ${colour}aa)` }} strokeWidth={2.4} />
    {done && (
      <span className="absolute -right-1.5 -bottom-1.5 w-5 h-5 rounded-full bg-emerald-400 text-slate-950 text-[11px] font-black flex items-center justify-center ring-2 ring-slate-950">✓</span>
    )}
  </span>
);

/** A ring that fills up (0–1), with something in the middle. */
export const Ring: React.FC<{ value: number; size?: number; stroke?: number; colour?: string; children?: React.ReactNode }> = ({
  value,
  size = 56,
  stroke = 5,
  colour = "#34d399",
  children,
}) => {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <span className="relative shrink-0 inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="absolute inset-0 -rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(255,255,255,.1)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={colour}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - Math.max(0, Math.min(1, value)))}
          style={{ transition: "stroke-dashoffset 700ms ease-out", filter: `drop-shadow(0 0 4px ${colour})` }}
        />
      </svg>
      <span className="relative">{children}</span>
    </span>
  );
};

/** A tiny card pack (the same foil as the real one), for showing rewards. */
export const MiniPack: React.FC<{ size?: number; count?: number; glow?: boolean }> = ({ size = 40, count, glow }) => {
  const w = size * 0.72;
  return (
    <span className="relative shrink-0 inline-flex" style={{ width: w, height: size }}>
      <span
        className="absolute inset-0 rounded-[5px] overflow-hidden"
        style={{
          background: "linear-gradient(155deg, #dc2626 0%, #7c2d12 30%, #1e1b4b 55%, #f97316 80%, #f59e0b 100%)",
          boxShadow: glow ? "0 0 16px #f97316, 0 0 0 1.5px rgba(255,255,255,.35) inset" : "0 0 0 1.5px rgba(255,255,255,.25) inset",
        }}
      >
        <span className="absolute inset-x-0 top-[16%] h-[2px] opacity-70" style={{ backgroundImage: "repeating-linear-gradient(90deg, #fff 0 3px, transparent 3px 5px)" }} />
        <span className="absolute inset-0 flex items-center justify-center font-black text-white/90" style={{ fontSize: size * 0.34, paddingTop: size * 0.12 }}>
          ?
        </span>
      </span>
      {count !== undefined && (
        <span className="absolute -right-2 -bottom-1.5 rounded-full bg-white text-slate-950 px-1.5 text-[10px] font-black leading-[16px]">×{count}</span>
      )}
    </span>
  );
};

const RIBBON_CSS = `
@keyframes rb-drop { 0% { transform: translateY(-30px) scaleX(.6); opacity: 0 } 60% { transform: translateY(4px) scaleX(1.04); opacity: 1 } 100% { transform: none } }
`;

/** A ribbon banner: "Mission complete!" */
export const Ribbon: React.FC<{ children: React.ReactNode; from?: string; to?: string }> = ({ children, from = "#10b981", to = "#0ea5e9" }) => (
  <div className="relative mx-5 select-none" style={{ animation: "rb-drop 550ms cubic-bezier(.2,.9,.3,1.2) both" }}>
    <style>{RIBBON_CSS}</style>
    {/* tails */}
    <span className="absolute -left-5 top-2 h-full w-8 -z-0" style={{ background: from, filter: "brightness(.65)", clipPath: "polygon(0 0, 100% 0, 100% 100%, 0 100%, 35% 50%)" }} />
    <span className="absolute -right-5 top-2 h-full w-8 -z-0" style={{ background: to, filter: "brightness(.65)", clipPath: "polygon(0 0, 100% 0, 65% 50%, 100% 100%, 0 100%)" }} />
    <div
      className="relative z-10 rounded-md px-4 py-2 text-center text-xl font-black italic uppercase tracking-tight text-white"
      style={{ background: `linear-gradient(90deg, ${from}, ${to})`, boxShadow: `0 8px 30px -8px ${to}`, textShadow: "0 2px 6px rgba(0,0,0,.35)" }}
    >
      {children}
    </div>
  </div>
);

/** The three levels' marks (instead of coloured-circle emoji). */
export const LEVEL_LOOK: Record<Level, { Icon: LucideIcon; colour: string }> = {
  intern: { Icon: Sprout, colour: "#22c55e" },
  pro: { Icon: Zap, colour: "#f97316" },
  expert: { Icon: Crown, colour: "#ef4444" },
};

/** A level's round mark: a glowing coin with its icon. */
export const LevelMark: React.FC<{ level: Level; size?: number; dim?: boolean }> = ({ level, size = 18, dim }) => {
  const { Icon, colour } = LEVEL_LOOK[level];
  return (
    <span
      className="shrink-0 inline-flex items-center justify-center rounded-full"
      style={{
        width: size,
        height: size,
        background: `radial-gradient(circle at 35% 30%, ${colour}, ${colour}88 60%, ${colour}44)`,
        boxShadow: dim ? undefined : `0 0 ${size / 2}px -2px ${colour}`,
        opacity: dim ? 0.45 : 1,
      }}
    >
      <Icon style={{ width: size * 0.58, height: size * 0.58, color: "#fff" }} strokeWidth={2.6} />
    </span>
  );
};

/** Little stars: n of 3 filled. */
export const StarRow: React.FC<{ n: number; of?: number; size?: number }> = ({ n, of = 3, size = 11 }) => (
  <span className="inline-flex gap-[1px]">
    {Array.from({ length: of }, (_, i) => (
      <Star key={i} style={{ width: size, height: size }} className={i < n ? "text-amber-300 fill-amber-300" : "text-white/20"} strokeWidth={2.4} />
    ))}
  </span>
);
