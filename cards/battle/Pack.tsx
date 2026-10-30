import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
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

/** The pack picture (public/cards/pack.webp): 600 x 1007, the tear line 11.5% down. */
const PACK_IMG = `${import.meta.env.BASE_URL}cards/pack.webp`;
/** The booster pack (3 cards): public/cards/booster.webp, same size and tear line. */
const BOOSTER_IMG = `${import.meta.env.BASE_URL}cards/booster.webp`;
const PACK_RATIO = 1007 / 600;
const TEAR = 11.5; // % from the top
/** The torn edge: a zigzag across the tear line. */
const ZIG = Array.from({ length: 21 }, (_, i) => `${i * 5}% ${TEAR + (i % 2 ? 1.1 : -0.4)}%`);
const BODY_CLIP = `polygon(${ZIG.join(", ")}, 100% 100%, 0 100%)`;
const TOP_CLIP = `polygon(0 0, 100% 0, ${[...ZIG].reverse().join(", ")})`;

const PACK_CSS = `
@keyframes pk-hint { 0%,100% { transform: translateX(0); opacity: .9 } 50% { transform: translateX(14px); opacity: 1 } }
@keyframes pk-wiggle { 0%,100% { transform: rotate(0) } 20% { transform: rotate(-2deg) } 40% { transform: rotate(2deg) } 60% { transform: rotate(-1.2deg) } 80% { transform: rotate(.8deg) } }
@keyframes pk-float { 0%,100% { transform: translateY(0) } 50% { transform: translateY(-8px) } }
@keyframes pk-shine { 0% { transform: translateX(-130%) skewX(-18deg) } 100% { transform: translateX(330%) skewX(-18deg) } }
@keyframes pk-fly { to { transform: translate(55%, -160%) rotate(38deg); opacity: 0 } }
@keyframes pk-rays { 0% { opacity: 0; transform: translateX(-50%) scaleY(.2) } 30% { opacity: 1 } 100% { opacity: 0; transform: translateX(-50%) scaleY(1.5) } }
@keyframes pk-out { 0% { transform: translateY(var(--pk-from)) scale(.92) } 55% { transform: translateY(var(--pk-up)) scale(1) } 100% { transform: translateY(0) scale(1) } }
@keyframes pk-drop { to { transform: translateY(85%) scale(.96); opacity: 0 } }
@keyframes pk-pip { 0% { transform: rotate(45deg) scale(0) } 60% { transform: rotate(45deg) scale(1.8) } 100% { transform: rotate(45deg) scale(1) } }
@keyframes pk-new { 0% { transform: scale(2.4) rotate(-14deg); opacity: 0 } 60% { transform: scale(.9) rotate(-8deg); opacity: 1 } 100% { transform: scale(1) rotate(-8deg) } }
@keyframes pk-halo { 0% { opacity: 0; transform: scale(.6) } 100% { opacity: 1; transform: scale(1) } }
@keyframes pk-spinrays { to { transform: rotate(360deg) } }
@keyframes m-stamp { 0% { transform: scale(3); opacity: 0 } 60% { transform: scale(.9); opacity: 1 } 100% { transform: scale(1); opacity: 1 } }
@keyframes pk-in { from { opacity: 0; transform: translateY(10px) } to { opacity: 1; transform: none } }
`;

/** What the pack gave: a new career, or a duplicate that adds experience (xp before/after). */
export interface PackResult {
  isNew: boolean;
  /** The card's rarity on this phone: Explorer for a new career, else your best card of it. */
  rarity?: PackRarity;
  xpBefore: number;
  xpAfter: number;
}

/** The pack picture, whole (for showing a pack before it's opened). */
export const PackPicture: React.FC<{ width: number; label?: string; booster?: boolean; className?: string; style?: React.CSSProperties }> = ({ width, label, booster, className, style }) => (
  <span className={`relative inline-block ${className ?? ""}`} style={{ width, height: width * PACK_RATIO, ...style }}>
    <img src={booster ? BOOSTER_IMG : PACK_IMG} alt="Card pack" draggable={false} className="absolute inset-0 w-full h-full select-none pointer-events-none" style={{ filter: "drop-shadow(0 12px 24px rgba(0,0,0,.6))" }} />
    {label && <PackTag label={label} small={width < 120} />}
  </span>
);

/** A small tag on the pack's corner for the special packs (Boss, Daily…). */
const PackTag: React.FC<{ label: string; small?: boolean }> = ({ label, small }) => (
  <span
    className={`absolute right-[4%] top-[15%] z-30 rounded-md font-black uppercase tracking-wider text-slate-950 shadow-lg ${small ? "px-1 text-[7px]" : "px-2 py-0.5 text-[11px]"}`}
    style={{ background: "linear-gradient(90deg, #fde68a, #f59e0b)", transform: "rotate(6deg)" }}
  >
    {label}
  </span>
);

/** How big the pack and card are on this screen. */
function sizes() {
  const vw = typeof window === "undefined" ? 390 : window.innerWidth;
  const vh = typeof window === "undefined" ? 844 : window.innerHeight;
  const pw = Math.round(Math.min(vw * 0.66, (vh * 0.56) / PACK_RATIO, 300));
  const cw = Math.round(pw * 0.86);
  return { pw, ph: Math.round(pw * PACK_RATIO), cw, ch: Math.round(cw * 1.53) };
}

/**
 * Opening a pack, full screen: swipe along the tear line at the top (or tap), the top flies off,
 * light pours out, the card rises out of the pack and spins face-up. Then its rarity marks pop
 * in, with NEW for a career you didn't have. "Tap to continue" closes it.
 */
export interface PackCard {
  roleId: number;
  result: PackResult;
}

export const CardPack: React.FC<{
  /** One card (a single pack) or several (a booster): revealed one by one. */
  cards: PackCard[];
  booster?: boolean;
  /** A tag on the pack for special packs ("Boss", "Daily"…). */
  tag?: string;
  title?: string;
  onRevealed?: () => void;
  onClose?: () => void;
}> = ({ cards, booster, tag, title = "Card pack", onRevealed, onClose }) => {
  const [index, setIndex] = useState(0);
  const [showAll, setShowAll] = useState(false);
  const { roleId, result } = cards[index];
  const many = cards.length > 1;
  const last = index === cards.length - 1;
  const img = booster ? BOOSTER_IMG : PACK_IMG;
  const role = roleById(roleId);
  const track = TRACKS[role.track];
  const rarity: PackRarity = result.isNew ? "explorer" : result.rarity ?? "explorer";
  const look = rarityLook(rarity);
  const marks = LADDER.indexOf(rarity) + 1; // Explorer 1 … Legendary 6
  const [stage, setStage] = useState<Stage>("sealed");
  const [progress, setProgress] = useState(0);
  const [{ pw, ph, cw, ch }] = useState(sizes);
  const start = useRef<{ x: number; moved: boolean } | null>(null);
  const lastTick = useRef(0);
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
    const t1 = window.setTimeout(() => setStage("out"), 600);
    return () => window.clearTimeout(t1);
  }, [stage]);
  useEffect(() => {
    if (stage !== "out") return;
    const t = window.setTimeout(async () => {
      await card.current?.spin(2, 1200);
      setStage("revealed");
      const big = marks >= 4;
      confetti({
        particleCount: 80 + marks * 25,
        spread: big ? 110 : 80,
        startVelocity: big ? 48 : 38,
        origin: { y: 0.42 },
        colors: [look.colour, track.colour, "#ffffff", "#f59e0b"],
      });
      buzz(big ? [40, 40, 40, 40, 160] : [30, 50, 30, 50, 100]);
      onRevealed?.();
    }, 1250);
    return () => window.clearTimeout(t);
  }, [stage]); // eslint-disable-line react-hooks/exhaustive-deps

  const onDown = (e: React.PointerEvent) => {
    if (stage !== "sealed" && stage !== "tearing") return;
    (e.target as Element).setPointerCapture?.(e.pointerId);
    start.current = { x: e.clientX, moved: false };
  };
  const onMove = (e: React.PointerEvent) => {
    if (!start.current) return;
    const dx = e.clientX - start.current.x;
    if (Math.abs(dx) > 6) start.current.moved = true;
    const p = Math.max(0, Math.min(1, Math.abs(dx) / (pw * 0.75)));
    if (p > 0) setStage("tearing");
    setProgress(p);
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
    if (!moved || progress >= 0.55) tearOpen();
    else {
      setProgress(0);
      setStage("sealed");
    }
  };

  const nextCard = () => {
    setIndex((i) => i + 1);
    setStage("out");
  };
  const opened = stage === "torn" || stage === "out" || stage === "revealed";
  const cardOut = stage === "out" || stage === "revealed";
  const tearY = (ph * TEAR) / 100;

  // Straight onto the page (a moving parent would otherwise trap the full-screen view in its box).
  return createPortal(
    <div className="fixed inset-0 z-[80] flex flex-col items-center justify-center gap-4 px-4 select-none overflow-hidden text-white" role="dialog" aria-label={title}>
      <style>{PACK_CSS}</style>
      {/* Backdrop: dark, then the rarity's light once the card is out */}
      <div className="absolute inset-0 bg-slate-950/[.97]" />
      <div
        className="absolute inset-0 pointer-events-none transition-opacity duration-700"
        style={{ opacity: cardOut ? 1 : 0.35, background: `radial-gradient(circle at 50% 45%, ${cardOut ? look.colour : "#f97316"}38, transparent 60%)` }}
      />

      <p className="relative text-[13px] font-black uppercase tracking-[0.3em] text-slate-300" style={{ animation: "pk-in 400ms ease-out both" }}>
        {title}
        {many && !showAll && <span className="block mt-1 text-[11px] tracking-[0.2em] text-amber-300">Card {index + 1} of {cards.length}</span>}
      </p>

      {/* The stage: pack and card share it */}
      <div className="relative" style={{ width: Math.max(pw, cw), height: ph }}>
        {/* Rays behind the card, once it's out */}
        {stage === "revealed" && !showAll && (
          <div className="absolute left-1/2 top-1/2 pointer-events-none" style={{ width: ch * 1.7, height: ch * 1.7, marginLeft: -ch * 0.85, marginTop: -ch * 0.85, animation: "pk-halo 600ms ease-out both" }}>
            <div
              className="w-full h-full rounded-full"
              style={{
                background: `repeating-conic-gradient(${look.colour}33 0deg 8deg, transparent 8deg 22deg)`,
                maskImage: "radial-gradient(circle, #000 25%, transparent 68%)",
                WebkitMaskImage: "radial-gradient(circle, #000 25%, transparent 68%)",
                animation: "pk-spinrays 18s linear infinite",
              }}
            />
          </div>
        )}

        {/* The card: rises out of the pack, then spins face-up */}
        {cardOut && !showAll && (
          <div
            key={index}
            className="absolute z-10"
            style={{
              left: "50%",
              top: (ph - ch) / 2,
              marginLeft: -cw / 2,
              ["--pk-from" as string]: `${ph * 0.07}px`,
              ["--pk-up" as string]: `${-ph * 0.24}px`,
              animation: "pk-out 1100ms cubic-bezier(.2,.9,.3,1) both",
            }}
          >
            <div className="relative">
              <HoloCard
                ref={card}
                card={{ roleId, edition: rarity === "explorer" ? "common" : rarity, serial: 0, accuracy: 0, correct: 0, questions: 0 }}
                width={cw}
                explorer={rarity === "explorer"}
                startFlipped
                idle
                tapToFlip={stage === "revealed"}
                style={stage === "revealed" ? { filter: `drop-shadow(0 0 22px ${look.colour}aa)` } : undefined}
              />
              {stage === "revealed" && result.isNew && (
                <span
                  data-pack="new"
                  className="absolute -left-3 -top-3 z-20 rounded-full px-3 py-1 text-[16px] font-black tracking-wide text-white bg-gradient-to-r from-pink-500 to-rose-500 shadow-lg shadow-pink-500/40"
                  style={{ animation: "pk-new 500ms 150ms cubic-bezier(.2,.9,.3,1.3) both" }}
                >
                  NEW
                </span>
              )}
            </div>
          </div>
        )}

        {/* Light pouring out of the opening */}
        {opened && stage !== "revealed" && index === 0 && (
          <div
            className="absolute left-1/2 pointer-events-none z-[15]"
            style={{
              top: tearY - ph * 0.42,
              width: pw * 0.9,
              height: ph * 0.5,
              background: `radial-gradient(ellipse at 50% 100%, #fff, ${track.colour}aa 30%, transparent 70%)`,
              filter: "blur(6px)",
              transformOrigin: "50% 100%",
              animation: "pk-rays 1400ms ease-out forwards",
            }}
          />
        )}

        {/* The pack: your picture, sliced at the tear line (gone once the card is revealed) */}
        {stage !== "revealed" && index === 0 && (
        <div
          className="absolute left-1/2 top-0 touch-none z-20"
          style={{
            width: pw,
            height: ph,
            marginLeft: -pw / 2,
            pointerEvents: opened ? "none" : undefined,
            animation:
              stage === "sealed"
                ? "pk-wiggle 2.6s ease-in-out infinite"
                : cardOut
                  ? "pk-drop 650ms 450ms ease-in forwards"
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
          <div className="absolute inset-0" style={{ clipPath: BODY_CLIP, WebkitClipPath: BODY_CLIP }}>
            <img src={img} alt="" draggable={false} className="w-full h-full pointer-events-none" />
            {/* A sweep of light across the foil */}
            <div className="absolute inset-0 overflow-hidden pointer-events-none mix-blend-overlay">
              <div className="absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-white/60 to-transparent" style={{ animation: "pk-shine 2.8s ease-in-out infinite" }} />
            </div>
          </div>
          {/* Top strip: tears off */}
          <div
            className="absolute inset-0"
            style={{
              clipPath: TOP_CLIP,
              WebkitClipPath: TOP_CLIP,
              transformOrigin: `100% ${TEAR}%`,
              transform: opened ? undefined : `translateY(${-progress * 6}px) rotate(${-progress * 5}deg)`,
              animation: opened ? "pk-fly 600ms ease-in forwards" : undefined,
            }}
          >
            <img src={img} alt="" draggable={false} className="w-full h-full pointer-events-none" />
          </div>
          {tag && !opened && <PackTag label={tag} />}
          {/* The tear line glows up to your finger */}
          {!opened && (
            <div className="absolute left-[6%] right-[6%] pointer-events-none" style={{ top: tearY - 2, height: 4 }}>
              <div className="absolute inset-y-[-3px] left-0 rounded-full bg-white shadow-[0_0_14px_5px_rgba(255,255,255,.9)]" style={{ width: `${progress * 100}%` }} />
            </div>
          )}
        </div>
        )}
      </div>

      {/* Booster: all the cards together at the end */}
      {showAll && (
        <div data-pack="results" className="absolute inset-x-0 top-[18%] z-30 flex flex-col items-center gap-4 px-4" style={{ animation: "pk-in 400ms ease-out both" }}>
          <p className="text-2xl font-black italic uppercase tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-amber-200 via-orange-300 to-red-400 pr-1">Your {cards.length} cards</p>
          <div className="flex justify-center gap-3">
            {cards.map((c, i) => {
              const r: PackRarity = c.result.isNew ? "explorer" : c.result.rarity ?? "explorer";
              const lk = rarityLook(r);
              return (
                <div key={i} className="relative flex flex-col items-center gap-1.5" style={{ animation: `pk-in 350ms ${i * 120}ms ease-out both` }}>
                  <HoloCard
                    card={{ roleId: c.roleId, edition: r === "explorer" ? "common" : r, serial: 0, accuracy: 0, correct: 0, questions: 0 }}
                    width={Math.min(104, Math.floor((window.innerWidth - 56) / cards.length))}
                    explorer={r === "explorer"}
                    idle
                    style={{ filter: `drop-shadow(0 0 10px ${lk.colour}88)` }}
                  />
                  {c.result.isNew && <span className="absolute -left-2 -top-2 rounded-full px-2 py-0.5 text-[10px] font-black text-white bg-gradient-to-r from-pink-500 to-rose-500">NEW</span>}
                  <span className="text-[10px] font-black uppercase tracking-wider" style={{ color: lk.colour }}>{lk.name}</span>
                  <span className="text-[11px] font-bold text-slate-300 leading-tight max-w-[104px]">{c.result.isNew ? roleById(c.roleId).name : `⚡+1 ${roleById(c.roleId).name}`}</span>
                </div>
              );
            })}
          </div>
          {onClose && (
            <button onClick={onClose} className="mt-2 rounded-full bg-white/10 px-6 py-2.5 text-[13px] font-black uppercase tracking-wider active:bg-white/20" style={{ boxShadow: "inset 0 0 0 1px rgba(255,255,255,.15)" }}>
              Tap to continue
            </button>
          )}
        </div>
      )}

      {/* Under the stage */}
      <div className={`relative min-h-[150px] flex flex-col items-center gap-2 text-center ${showAll ? "invisible" : ""}`}>
        {stage === "sealed" && (
          <p className="text-[14px] font-black uppercase tracking-wider text-white flex items-center gap-2">
            ✂️ Swipe across the top to open{" "}
            <span style={{ animation: "pk-hint 1s ease-in-out infinite", display: "inline-block" }}>➜</span>
          </p>
        )}
        {stage === "tearing" && <p className="text-[14px] font-black uppercase tracking-wider text-amber-200">Keep going…</p>}
        {stage === "revealed" && (
          <>
            <div data-pack="rarity" className="flex flex-col items-center gap-1">
              <div className="flex gap-2.5">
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
              <span className="text-[12px] font-black uppercase tracking-[0.25em]" style={{ color: look.colour, animation: `pk-in 300ms ${250 + marks * 220}ms ease-out both` }}>
                {look.name}
              </span>
            </div>
            {result.isNew ? (
              <div style={{ animation: "m-stamp 450ms ease-out both" }}>
                <p className="text-2xl font-black italic uppercase text-cyan-100 leading-none">New career!</p>
                <p className="text-[15px] font-black mt-1">{role.name}</p>
                <p className="text-[11px] font-bold text-slate-400">Explorer card · in your collection</p>
              </div>
            ) : (
              <DuplicateXp name={role.name} result={result} />
            )}
            {(onClose || many) && (
              <button
                data-pack-next
                onClick={many && !last ? nextCard : many ? () => setShowAll(true) : onClose}
                className="mt-2 rounded-full bg-white/10 px-6 py-2.5 text-[13px] font-black uppercase tracking-wider active:bg-white/20"
                style={{ animation: `pk-in 300ms ${400 + marks * 220}ms ease-out both`, boxShadow: "inset 0 0 0 1px rgba(255,255,255,.15)" }}
              >
                {many && !last ? `Next card (${index + 2} of ${cards.length}) ▸` : many ? "See all my cards" : "Tap to continue"}
              </button>
            )}
          </>
        )}
      </div>
    </div>,
    document.body,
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
