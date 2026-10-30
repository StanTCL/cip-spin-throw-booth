import React, { useEffect, useRef, useState } from "react";
import confetti from "canvas-confetti";
import HoloCard, { HoloCardHandle } from "../HoloCard";
import { roleById, TRACKS } from "../roles";
import { buzz } from "./parts";
import { MAX_XP_POWER, xpPower, type Fighter } from "./engine";
import { EDITION_STYLE } from "../edition";
import { EXPLORER_STYLE } from "../explorer";

/** A card's rarity on this phone (Explorer up to Legendary). */
export type PackRarity = Exclude<Fighter["edition"], "starter">;
const LADDER: PackRarity[] = ["explorer", "common", "uncommon", "rare", "epic", "legendary"];
const rarityLook = (r: PackRarity) =>
  r === "explorer" ? { name: EXPLORER_STYLE.name, colour: EXPLORER_STYLE.colour } : { name: EDITION_STYLE[r].name, colour: EDITION_STYLE[r].colour };

/**
 * A sealed ./level_upIT career pack. Swipe along the dotted line at the top to tear it open
 * (or just tap it): the top flies off, light spills out, the card slides up and spins face-up.
 */

type Stage = "sealed" | "tearing" | "torn" | "out" | "revealed";

const PACK_W = 210;
const PACK_H = 300;
const STRIP_H = 54; // the part that tears off

const PACK_CSS = `
@keyframes pk-shine { 0% { transform: translateX(-120%) skewX(-20deg) } 100% { transform: translateX(260%) skewX(-20deg) } }
@keyframes pk-hint { 0%,100% { transform: translateX(0); opacity: .9 } 50% { transform: translateX(14px); opacity: 1 } }
@keyframes pk-wiggle { 0%,100% { transform: rotate(0) } 20% { transform: rotate(-2.5deg) } 40% { transform: rotate(2.5deg) } 60% { transform: rotate(-1.5deg) } 80% { transform: rotate(1deg) } }
@keyframes pk-fly { to { transform: translate(170px, -200px) rotate(48deg); opacity: 0 } }
@keyframes pk-rays { 0% { opacity: 0; transform: translateX(-50%) scaleY(.2) } 30% { opacity: 1 } 100% { opacity: 0; transform: translateX(-50%) scaleY(1.4) } }
@keyframes pk-drop { to { transform: translateY(70px); opacity: 0 } }
@keyframes pk-pip { 0% { transform: rotate(45deg) scale(0) } 60% { transform: rotate(45deg) scale(1.8) } 100% { transform: rotate(45deg) scale(1) } }
@keyframes pk-new { 0% { transform: scale(2.4) rotate(-14deg); opacity: 0 } 60% { transform: scale(.9) rotate(-8deg); opacity: 1 } 100% { transform: scale(1) rotate(-8deg) } }
@keyframes pk-glow { 0%,100% { opacity: .55 } 50% { opacity: 1 } }
@keyframes pk-rise { 0% { transform: translateY(150px) scale(.82) } 100% { transform: translateY(0) scale(1) } }
`;

/** What the pack gave: a new career, or a duplicate that adds experience (xp before/after). */
export interface PackResult {
  isNew: boolean;
  /** The card's rarity on this phone: Explorer for a new career, else your best card of it. */
  rarity?: PackRarity;
  xpBefore: number;
  xpAfter: number;
}

export const CardPack: React.FC<{
  roleId: number;
  result: PackResult;
  label?: string;
  onRevealed?: () => void;
}> = ({ roleId, result, label = "Career pack", onRevealed }) => {
  const role = roleById(roleId);
  const track = TRACKS[role.track];
  const rarity: PackRarity = result.isNew ? "explorer" : result.rarity ?? "explorer";
  const look = rarityLook(rarity);
  const marks = LADDER.indexOf(rarity) + 1; // Explorer 1 … Legendary 6
  const [stage, setStage] = useState<Stage>("sealed");
  const [progress, setProgress] = useState(0);
  const start = useRef<{ x: number; moved: boolean } | null>(null);
  const lastTick = useRef(0);
  const box = useRef<HTMLDivElement>(null);
  const card = useRef<HoloCardHandle>(null);

  const tearOpen = () => {
    if (stage === "torn" || stage === "out" || stage === "revealed") return;
    setProgress(1);
    setStage("torn");
    buzz([20, 30, 60]);
  };

  // Torn: light, then the card comes out and spins face-up.
  useEffect(() => {
    if (stage !== "torn") return;
    const t1 = window.setTimeout(() => setStage("out"), 650);
    return () => window.clearTimeout(t1);
  }, [stage]);
  useEffect(() => {
    if (stage !== "out") return;
    const t = window.setTimeout(async () => {
      await card.current?.spin(2, 1300);
      setStage("revealed");
      confetti({
        particleCount: 120,
        spread: 85,
        origin: { y: 0.45 },
        colors: [track.colour, "#a5f3fc", "#f97316", "#ffffff"],
      });
      buzz([30, 50, 30, 50, 100]);
      onRevealed?.();
    }, 700);
    return () => window.clearTimeout(t);
  }, [stage]); // eslint-disable-line react-hooks/exhaustive-deps

  const onDown = (e: React.PointerEvent) => {
    if (stage !== "sealed" && stage !== "tearing") return;
    (e.target as Element).setPointerCapture?.(e.pointerId);
    start.current = { x: e.clientX, moved: false };
  };
  const onMove = (e: React.PointerEvent) => {
    if (!start.current || !box.current) return;
    const dx = e.clientX - start.current.x;
    if (Math.abs(dx) > 6) start.current.moved = true;
    const p = Math.max(0, Math.min(1, Math.abs(dx) / (PACK_W * 0.75)));
    if (p > 0) setStage("tearing");
    setProgress(p);
    // Little ticks as it rips.
    if (Math.floor(p * 10) !== lastTick.current) {
      lastTick.current = Math.floor(p * 10);
      buzz(6);
    }
    if (p >= 0.92) {
      start.current = null;
      tearOpen();
    }
  };
  const onUp = () => {
    if (!start.current) return;
    const { moved } = start.current;
    start.current = null;
    // A tap, or most of the way across: open it. Otherwise it settles back.
    if (!moved || progress >= 0.55) tearOpen();
    else {
      setProgress(0);
      setStage("sealed");
    }
  };

  const opened = stage === "torn" || stage === "out" || stage === "revealed";
  // Same wrapper for every pack (a surprise: the diploma only shows once it's open).
  const foil =
    "linear-gradient(155deg, #dc2626 0%, #7c2d12 30%, #1e1b4b 55%, #f97316 80%, #f59e0b 100%)";

  return (
    <div className="flex flex-col items-center gap-3 select-none">
      <style>{PACK_CSS}</style>
      <div
        ref={box}
        className="relative"
        style={{
          width: PACK_W,
          height: Math.max(PACK_H + 20, 180 * 1.53 + 10),
        }}
      >
        {/* The card inside (rises out once the pack is open) */}
        {(stage === "out" || stage === "revealed") && (
          <div className="absolute inset-x-0 top-0 z-10 flex justify-center">
            <div
              className="relative"
              style={{
                animation: "pk-rise 650ms cubic-bezier(.2,.9,.3,1.1) both",
              }}
            >
              <HoloCard
                ref={card}
                card={{
                  roleId,
                  edition: rarity === "explorer" ? "common" : rarity,
                  serial: 0,
                  accuracy: 0,
                  correct: 0,
                  questions: 0,
                }}
                width={180}
                explorer={rarity === "explorer"}
                startFlipped
                idle
                tapToFlip={stage === "revealed"}
              />
              {/* NEW: a career you didn't have */}
              {stage === "revealed" && result.isNew && (
                <span
                  data-pack="new"
                  className="absolute -left-3 -top-3 z-20 rounded-full px-3 py-1 text-[15px] font-black tracking-wide text-white bg-gradient-to-r from-pink-500 to-rose-500 shadow-lg shadow-pink-500/40"
                  style={{ animation: "pk-new 500ms 150ms cubic-bezier(.2,.9,.3,1.3) both" }}
                >
                  NEW
                </span>
              )}
            </div>
          </div>
        )}

        {/* Light pouring out of the opening */}
        {opened && stage !== "revealed" && (
          <div
            className="absolute left-1/2 top-[30px] w-[170px] h-[220px] pointer-events-none z-0"
            style={{
              background: `radial-gradient(ellipse at 50% 100%, #fff, ${track.colour}88 35%, transparent 70%)`,
              filter: "blur(4px)",
              transformOrigin: "50% 100%",
              animation: "pk-rays 1300ms ease-out forwards",
            }}
          />
        )}

        {/* The pack */}
        <div
          className="absolute inset-x-0 bottom-0 touch-none"
          style={{
            height: PACK_H,
            animation:
              stage === "sealed"
                ? "pk-wiggle 2.6s ease-in-out infinite"
                : stage === "out" || stage === "revealed"
                  ? "pk-drop 600ms ease-in forwards"
                  : undefined,
          }}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          role="button"
          aria-label="Swipe to open the card pack"
        >
          {/* Body */}
          <div
            className="absolute inset-x-0 bottom-0 rounded-b-xl overflow-hidden shadow-2xl"
            style={{
              top: STRIP_H,
              background: foil,
              boxShadow: "0 20px 50px -10px rgba(249,115,22,.6)",
            }}
          >
            <div
              className="absolute inset-0 opacity-30"
              style={{
                backgroundImage:
                  "repeating-linear-gradient(45deg, rgba(255,255,255,.08) 0 6px, transparent 6px 14px)",
              }}
            />
            <div
              className="absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-white/35 to-transparent"
              style={{ animation: "pk-shine 2.4s ease-in-out infinite" }}
            />
            <div className="relative h-full flex flex-col items-center justify-center gap-2 text-center px-3">
              <p className="text-[13px] font-black tracking-wide text-white/90">
                ./level_upIT
              </p>
              <div
                className="w-20 h-20 rounded-full flex items-center justify-center text-5xl font-black text-white/90"
                style={{
                  background: "rgba(0,0,0,.35)",
                  boxShadow: "0 0 30px #f97316",
                }}
              >
                ?
              </div>
              <p className="text-xl font-black italic uppercase leading-none text-white drop-shadow">
                {label}
              </p>
              <span className="rounded px-2 py-0.5 text-[11px] font-black tracking-[0.2em] bg-black/40 text-white">
                1 CAREER CARD
              </span>
              <p className="text-[9px] font-bold tracking-[0.2em] uppercase text-white/60">
                School of Infocomm · RP
              </p>
            </div>
          </div>
          {/* Top strip: tears off */}
          <div
            className="absolute inset-x-0 top-0 rounded-t-xl overflow-hidden"
            style={{
              height: STRIP_H,
              background: foil,
              transformOrigin: "100% 100%",
              transform: opened
                ? undefined
                : `translateY(${-progress * 8}px) rotate(${-progress * 7}deg)`,
              animation: opened ? "pk-fly 600ms ease-in forwards" : undefined,
              clipPath:
                "polygon(0 0, 100% 0, 100% 100%, 95% 88%, 90% 100%, 85% 88%, 80% 100%, 75% 88%, 70% 100%, 65% 88%, 60% 100%, 55% 88%, 50% 100%, 45% 88%, 40% 100%, 35% 88%, 30% 100%, 25% 88%, 20% 100%, 15% 88%, 10% 100%, 5% 88%, 0 100%)",
            }}
          >
            <div
              className="absolute inset-0"
              style={{
                backgroundImage:
                  "repeating-linear-gradient(90deg, rgba(255,255,255,.18) 0 2px, transparent 2px 7px)",
              }}
            />
            <p className="relative text-center pt-3 text-[10px] font-black tracking-[0.3em] text-white/80">
              CRIMP · TEAR HERE
            </p>
          </div>
          {/* The tear line: dotted, glowing up to where your finger is */}
          {!opened && (
            <div
              className="absolute inset-x-2 pointer-events-none"
              style={{ top: STRIP_H - 4, height: 4 }}
            >
              <div
                className="absolute inset-0"
                style={{
                  backgroundImage:
                    "repeating-linear-gradient(90deg, rgba(255,255,255,.8) 0 6px, transparent 6px 11px)",
                }}
              />
              <div
                className="absolute inset-y-[-3px] left-0 rounded-full bg-white shadow-[0_0_12px_4px_rgba(255,255,255,.9)]"
                style={{ width: `${progress * 100}%` }}
              />
            </div>
          )}
        </div>
      </div>

      {stage === "sealed" && (
        <p className="text-[13px] font-black uppercase tracking-wider text-white flex items-center gap-2">
          ✂️ Swipe across the top to open{" "}
          <span
            style={{
              animation: "pk-hint 1s ease-in-out infinite",
              display: "inline-block",
            }}
          >
            ➜
          </span>
        </p>
      )}
      {stage === "tearing" && (
        <p className="text-[13px] font-black uppercase tracking-wider text-amber-200">
          Keep going…
        </p>
      )}
      {stage === "revealed" && (
        <div data-pack="rarity" className="flex flex-col items-center gap-1 -mt-1">
          <div className="flex gap-2">
            {Array.from({ length: marks }, (_, i) => (
              <span
                key={i}
                className="w-4 h-4 rounded-[3px] border-2 border-white/90"
                style={{
                  background: `linear-gradient(135deg, #fff, ${look.colour} 45%, ${look.colour})`,
                  boxShadow: `0 0 12px ${look.colour}`,
                  animation: `pk-pip 380ms ${250 + i * 220}ms cubic-bezier(.2,.9,.3,1.4) both`,
                }}
              />
            ))}
          </div>
          <span
            className="text-[12px] font-black uppercase tracking-[0.25em]"
            style={{ color: look.colour, animation: `m-in 300ms ${250 + marks * 220}ms ease-out both` }}
          >
            {look.name}
          </span>
        </div>
      )}
      {stage === "revealed" && result.isNew && (
        <div
          className="text-center"
          style={{ animation: "m-stamp 450ms ease-out both" }}
        >
          <p className="text-2xl font-black italic uppercase text-cyan-100">
            New career!
          </p>
          <p className="text-sm font-black">{role.name}</p>
          <p className="text-[11px] font-bold text-slate-400">
            Explorer card · in your collection
          </p>
        </div>
      )}
      {stage === "revealed" && !result.isNew && (
        <DuplicateXp name={role.name} result={result} />
      )}
    </div>
  );
};

/** A duplicate: the card turns into experience for that career, filling its XP pips. */
const DuplicateXp: React.FC<{ name: string; result: PackResult }> = ({
  name,
  result,
}) => {
  const now = xpPower(result.xpAfter);
  const maxed = xpPower(result.xpBefore) >= MAX_XP_POWER;
  return (
    <div
      className="text-center flex flex-col items-center gap-1"
      style={{ animation: "m-stamp 450ms ease-out both" }}
    >
      <p className="text-2xl font-black italic uppercase text-amber-200">
        {maxed ? "Duplicate!" : "Duplicate! ⚡+1"}
      </p>
      <p className="text-sm font-black">{name}</p>
      <p className="text-[12px] font-black text-emerald-300">
        {maxed
          ? "Already at the top: ⚡+3"
          : `Now ⚡+${now} power${now >= MAX_XP_POWER ? " (max)" : ""}`}
      </p>
    </div>
  );
};

/** Extra power from duplicates, shown next to a card's power: "+2". */
export const XpBonus: React.FC<{ xp: number }> = ({ xp }) =>
  xpPower(xp) > 0 ? (
    <span className="text-emerald-300" title="Extra power from duplicate cards">
      +{xpPower(xp)}
    </span>
  ) : null;

export default CardPack;
