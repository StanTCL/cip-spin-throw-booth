import React, { useState } from "react";
import { createPortal } from "react-dom";
import AdminPanel from "../components/AdminPanel";
import { INITIAL_CONTENT, STORAGE_KEY } from "../constants";
import { GameContent, Question } from "../types";
import { AUTO_COLORS, buildSegments } from "../lib/segments";

/** Before "Update questions": the laptop's previous questions and segments, for Undo. */
const PREV_KEY = "cipQuizQuestionsPrev_v1";
/** The project question set this laptop last took (or chose to skip), so Wheel admin edits don't look like a new set. */
const SEEN_KEY = "cipQuizQuestionsSeen_v1";
const fingerprint = (qs: Question[] = []) =>
  JSON.stringify(qs.map((q) => [q.id, q.text, q.options, q.answer, q.explanation, q.imageUrl]));

function readSaved(): (Partial<GameContent> & Record<string, unknown>) | null {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
  } catch {
    return null;
  }
}

/**
 * The wheel keeps its own saved copy of the questions (with its layout), so a new question bank
 * in the project files doesn't reach a laptop that has run the booth before. This puts the new
 * questions on the wheel and keeps everything else: layout, theme, song, lyrics, background,
 * and the wheel's segment colours. The old questions are kept for Undo.
 */
export const QuestionUpdate: React.FC = () => {
  const saved = readSaved();
  const fileQs = INITIAL_CONTENT.questions;
  const mine = (saved?.questions as Question[] | undefined) ?? null;
  let prev: { questions: Question[]; segments: GameContent["segments"] } | null = null;
  try {
    prev = JSON.parse(localStorage.getItem(PREV_KEY) || "null");
  } catch {
    prev = null;
  }
  const fileFp = fingerprint(fileQs);
  let seen: string | null = null;
  try {
    seen = localStorage.getItem(SEEN_KEY);
  } catch {
    seen = null;
  }
  const same = !mine || fingerprint(mine) === fileFp;
  // Matches the project files, or this set was already taken / skipped here (later Wheel admin
  // edits are the laptop's own and are left alone).
  const upToDate = same || seen === fileFp;
  if (same && seen !== fileFp) {
    try {
      localStorage.setItem(SEEN_KEY, fileFp);
    } catch {
      /* ignore */
    }
  }
  const skip = () => {
    try {
      localStorage.setItem(SEEN_KEY, fileFp);
    } catch {
      /* ignore */
    }
    window.location.reload();
  };

  const update = () => {
    if (!saved || !mine) return;
    if (
      !window.confirm(
        `Put the new question set on the wheel?\n\nThis laptop: ${mine.length} questions → new set: ${fileQs.length} questions.\n\nThe wheel layout, theme, song, lyrics and background stay as they are. You can undo this.`,
      )
    )
      return;
    const oldSegs = (saved.segments as GameContent["segments"] | undefined) ?? [];
    // The wheel's normal colours, unless staff picked their own in Wheel admin (then reuse those).
    const custom = oldSegs.some((sg, i) => sg.color?.toUpperCase() !== AUTO_COLORS[i % AUTO_COLORS.length].toUpperCase());
    const segments = buildSegments(fileQs).map((sg, i) =>
      custom && oldSegs.length ? { ...sg, color: oldSegs[i % oldSegs.length].color } : sg,
    );
    try {
      localStorage.setItem(PREV_KEY, JSON.stringify({ questions: mine, segments: oldSegs }));
      localStorage.setItem(SEEN_KEY, fileFp);
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...saved, questions: fileQs, segments }));
    } catch {
      window.alert("Couldn't save on this laptop (browser storage is full or blocked).");
      return;
    }
    window.location.reload();
  };

  const undo = () => {
    if (!saved || !prev) return;
    if (!window.confirm(`Go back to this laptop's previous ${prev.questions.length} questions?`)) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...saved, questions: prev.questions, segments: prev.segments }));
      localStorage.removeItem(PREV_KEY);
    } catch {
      return;
    }
    window.location.reload();
  };

  return (
    <div className={`rounded-xl px-3 py-2.5 flex flex-col gap-2 ${upToDate ? "bg-white/5" : "bg-amber-400/10 ring-1 ring-amber-400/50"}`}>
      <p className="text-[12px] leading-snug text-slate-200">
        {upToDate ? (
          <>
            ✓ Question set up to date{same ? ` (${fileQs.length} questions)` : ` · this laptop's own edits (${mine!.length} questions)`}.
          </>
        ) : (
          <>
            🆕 <b>A new question set is in this version:</b> the wheel here has {mine!.length} questions, the new set has {fileQs.length}.
          </>
        )}
      </p>
      <div className="flex flex-wrap gap-2">
        {!upToDate && (
          <button onClick={update} className="px-3 py-2 rounded-lg text-[12px] font-black bg-amber-400 text-slate-950 hover:bg-amber-300">
            Update questions
          </button>
        )}
        {!upToDate && (
          <button onClick={skip} className={small} title="Keep the questions on this laptop and stop asking for this set">
            Keep this laptop's
          </button>
        )}
        {prev && (
          <button onClick={undo} className={small}>
            Undo: back to the previous {prev.questions.length}
          </button>
        )}
      </div>
      <p className="text-[11px] text-slate-500 leading-snug">
        Replaces only the questions and wheel numbers. Layout, theme, song, lyrics and background stay. Questions you edited in Wheel admin on this laptop are replaced too (Undo brings them back).
      </p>
    </div>
  );
};

/**
 * Staff menu sections that bring every setting into one place:
 *  - Wheel: opens the wheel's own Game Admin (questions, segments, theme, song & lyrics), unchanged.
 *  - Big screen: builds the wall's link with its options and opens it.
 *  - Offline media: downloads every media file this station uses (and the hand model).
 */

const small =
  "px-3 py-2 rounded-lg text-[12px] font-bold bg-white/5 text-slate-200 hover:bg-white/10 transition-colors";
const big =
  "w-full px-4 py-3 rounded-xl text-[13px] font-black bg-red-600 hover:bg-red-500 text-white text-left flex items-center justify-between gap-2 transition-colors";

function loadContent(): GameContent {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    return saved
      ? { ...INITIAL_CONTENT, theme: "transparent", ...saved }
      : { ...INITIAL_CONTENT, theme: "transparent" };
  } catch {
    return { ...INITIAL_CONTENT, theme: "transparent" };
  }
}

/** The wheel's Game Admin, opened from the staff menu. Saving reloads the booth so the wheel uses it. */
export const WheelAdminButton: React.FC<{ onGoToWheel: () => void }> = ({
  onGoToWheel,
}) => {
  const [content, setContent] = useState<GameContent | null>(null);
  const [changed, setChanged] = useState(false);
  return (
    <>
      <button onClick={() => setContent(loadContent())} className={big}>
        <span>
          Wheel admin
          <span className="block text-[11px] font-semibold text-red-100/80">
            Questions, wheel segments, theme, song &amp; lyrics, background
          </span>
        </span>
        <span>▸</span>
      </button>
      <QuestionUpdate />
      <div className="flex flex-wrap gap-2 items-center">
        <button onClick={onGoToWheel} className={small}>
          Arrange the wheel screen
        </button>
        <span className="text-[11px] text-slate-500">
          drag the logo, title, wheel and music player on the wheel itself
        </span>
      </div>
      {content &&
        createPortal(
          <div
            className="fixed inset-0 z-[1100] text-white"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <AdminPanel
              content={content}
              onUpdate={(c) => {
                setContent(c);
                setChanged(true);
                try {
                  localStorage.setItem(STORAGE_KEY, JSON.stringify(c));
                } catch {
                  /* ignore */
                }
              }}
              onClose={() => {
                setContent(null);
                // The wheel reads its settings when it starts: reload so it uses the new ones.
                if (changed) window.location.reload();
              }}
            />
          </div>,
          document.body,
        )}
    </>
  );
};

/** The big screen (participant wall): its options as a link, and a button to open it. */
export const BigScreenSection: React.FC<{
  siteUrl: string;
  testDb: boolean;
}> = ({ siteUrl, testDb }) => {
  const [light, setLight] = useState(false);
  const [pathOnly, setPathOnly] = useState(false);
  const [music, setMusic] = useState(true);
  const [copied, setCopied] = useState(false);
  const q = new URLSearchParams();
  if (light) q.set("theme", "light");
  if (pathOnly) q.set("scene", "path");
  if (!music) q.set("music", "off");
  if (!siteUrl && testDb) q.set("testdb", "1");
  const url = `${siteUrl || `${window.location.origin}`}/wall.html${q.toString() ? `?${q}` : ""}`;
  const Opt = ({
    on,
    set,
    label,
  }: {
    on: boolean;
    set: (v: boolean) => void;
    label: string;
  }) => (
    <button
      onClick={() => set(!on)}
      className={`px-3 py-2 rounded-lg text-[12px] font-bold transition-colors ${on ? "bg-red-600 text-white" : "bg-white/5 text-slate-300 hover:bg-white/10"}`}
    >
      {on ? "✓ " : ""}
      {label}
    </button>
  );
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-1.5">
        <Opt on={light} set={setLight} label="White background" />
        <Opt on={pathOnly} set={setPathOnly} label="Pathway map only" />
        <Opt on={music} set={setMusic} label="Music button" />
      </div>
      <p className="text-[11px] text-slate-400 break-all">{url}</p>
      <div className="flex flex-wrap gap-2">
        <a href={url} target="_blank" rel="noreferrer" className={small}>
          Open the big screen ↗
        </a>
        <button
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(url);
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            } catch {
              window.prompt("Copy the big screen link:", url);
            }
          }}
          className={small}
        >
          {copied ? "Copied ✓" : "Copy link"}
        </button>
      </div>
      <p className="text-[11px] text-slate-500 leading-snug">
        On the big screen: press{" "}
        <b className="text-slate-300">🔈 Play booth music</b> once (bottom
        left), and <b className="text-slate-300">⬇ Save for offline</b> once
        with internet, so it keeps working if the Wi-Fi drops.
      </p>
    </div>
  );
};

/** Downloads every media file this station uses into the project folder (works with Wi-Fi off afterwards). */
export const OfflineMediaSection: React.FC = () => {
  const [log, setLog] = useState<string[]>([]);
  const [state, setState] = useState<
    "idle" | "busy" | "done" | "failed" | "unavailable"
  >("idle");
  const [summary, setSummary] = useState("");

  const run = async () => {
    setState("busy");
    setLog([]);
    setSummary("");
    const content = [loadContent()];
    try {
      const res = await fetch("/__staff/fetch-media", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content }),
      });
      if (!res.ok || !res.body) {
        setState(res.status === 404 ? "unavailable" : "failed");
        return;
      }
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let buf = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        const lines = buf.split("\n");
        buf = lines.pop() ?? "";
        for (const line of lines) {
          if (line.startsWith("__RESULT__")) {
            const r = JSON.parse(line.slice(10));
            setSummary(
              `${r.downloaded} downloaded, ${r.already} already here, ${r.failed.length} failed.`,
            );
            setState(r.failed.length ? "failed" : "done");
          } else if (line.startsWith("__ERROR__")) {
            setSummary(line.slice(9));
            setState("failed");
          } else if (line.trim()) setLog((l) => [...l.slice(-40), line]);
        }
      }
    } catch {
      setState("unavailable");
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <button
        onClick={run}
        disabled={state === "busy"}
        className={`${big} disabled:opacity-60`}
      >
        <span>
          {state === "busy"
            ? "Downloading…"
            : "Download all media to this station"}
          <span className="block text-[11px] font-semibold text-red-100/80">
            Question pictures, theme song, background video, logo, hand model
          </span>
        </span>
        <span>⬇</span>
      </button>
      {summary && (
        <p
          className={`text-[12px] font-bold ${state === "done" ? "text-emerald-300" : "text-amber-300"}`}
        >
          {state === "done" ? "✓ " : ""}
          {summary}
        </p>
      )}
      {state === "done" && (
        <p className="text-[11px] text-slate-400">
          This station now works with Wi-Fi off. If new files came in, the booth
          reloads by itself.
        </p>
      )}
      {state === "unavailable" && (
        <p className="text-[12px] font-bold text-amber-300">
          Not available here. Start the booth with run.bat on this laptop, or
          run fetch-media.bat once.
        </p>
      )}
      {log.length > 0 && (
        <pre className="max-h-40 overflow-y-auto rounded-lg bg-black/40 p-2 text-[10px] leading-snug text-slate-400 whitespace-pre-wrap">
          {log.join("\n")}
        </pre>
      )}
      <p className="text-[11px] text-slate-500 leading-snug">
        Needs internet once. Run it again after adding questions with pictures.
        The big screen has its own ⬇ Save for offline button.
      </p>
    </div>
  );
};
