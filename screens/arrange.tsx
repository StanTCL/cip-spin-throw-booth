import React, {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { createPortal } from "react-dom";

/**
 * Moving and resizing parts of a booth screen (start, wheel, throw) to fit the screen at the
 * venue. Staff turn on "Arrange" from the staff menu; each part then shows a
 * dashed outline: drag it to move, use − / + to resize, ↺ to put it back. Saved on this laptop.
 */

export interface Place {
  x: number;
  y: number;
  s: number;
}
type Layout = Record<string, Place>;

const KEY = "cipScreenLayout_v1";
let layout: Layout = (() => {
  try {
    return JSON.parse(localStorage.getItem(KEY) || "{}");
  } catch {
    return {};
  }
})();
let arranging = false;
/**
 * Layout lock: when on, nothing on the booth screens can be moved or resized (the throw screen's
 * parts, the wheel screen's parts and the screen size), so a nudge on the day can't undo the setup.
 */
export const LOCK_KEY = "cipLayoutLock_v1";
let locked = (() => {
  try {
    return localStorage.getItem(LOCK_KEY) === "1";
  } catch {
    return false;
  }
})();
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());
const subscribe = (f: () => void) => {
  subs.add(f);
  return () => subs.delete(f);
};
function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(layout));
  } catch {
    /* ignore */
  }
}

/**
 * Layers, like PowerPoint: which part sits in front of which on a screen, back to front.
 * A screen takes part by listing its parts here (the wheel screen keeps its own, in its
 * settings). Saved on this laptop.
 */
export const LAYER_KEY = "cipScreenLayers_v1";
export const LAYER_DEFAULTS: Record<string, string[]> = {
  throw: ["throw.board", "throw.panel", "throw.header", "throw.visualizer", "throw.lyrics", "throw.music"],
  wall: ["wall.tree.title", "wall.tree.stats", "wall.tree.tag", "wall.sphere.title", "wall.sphere.stats", "wall.sphere.qr", "wall.lyrics"],
};
/** z-index of layer 1 (all layers stay below pop-ups and the staff menu). */
const LAYER_BASE = 11;
let layers: Record<string, string[]> = (() => {
  try {
    return JSON.parse(localStorage.getItem(LAYER_KEY) || "{}");
  } catch {
    return {};
  }
})();
const screenOf = (id: string) => id.split(".")[0];
function layerOrder(screen: string): string[] {
  const defaults = LAYER_DEFAULTS[screen];
  if (!defaults) return [];
  const known = (layers[screen] ?? []).filter((p) => defaults.includes(p));
  return [...new Set([...known, ...defaults.filter((p) => !known.includes(p))])];
}
function saveLayers() {
  try {
    localStorage.setItem(LAYER_KEY, JSON.stringify(layers));
  } catch {
    /* ignore */
  }
}

export const arrange = {
  set(on: boolean) {
    arranging = on && !locked;
    emit();
  },
  get on() {
    return arranging;
  },
  get locked() {
    return locked;
  },
  lock(on: boolean) {
    locked = on;
    if (on) arranging = false;
    try {
      if (on) localStorage.setItem(LOCK_KEY, "1");
      else localStorage.removeItem(LOCK_KEY);
    } catch {
      /* ignore */
    }
    emit();
  },
  subscribe,
  place(id: string): Place {
    return layout[id] ?? { x: 0, y: 0, s: 1 };
  },
  update(id: string, p: Partial<Place>) {
    if (locked) return;
    layout = { ...layout, [id]: { ...arrange.place(id), ...p } };
    save();
    emit();
  },
  /** z-index for a part that takes part in layers (else undefined). */
  zOf(id: string): number | undefined {
    const i = layerOrder(screenOf(id)).indexOf(id);
    return i < 0 ? undefined : LAYER_BASE + i;
  },
  /** Layer controls for a part's Arrange label (else undefined). */
  layerOf(id: string) {
    const order = layerOrder(screenOf(id));
    const i = order.indexOf(id);
    if (i < 0) return undefined;
    return {
      n: i + 1,
      total: order.length,
      forward: () => arrange.moveLayer(id, 1),
      backward: () => arrange.moveLayer(id, -1),
    };
  },
  moveLayer(id: string, dir: 1 | -1) {
    if (locked) return;
    const screen = screenOf(id);
    const order = layerOrder(screen);
    const i = order.indexOf(id);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= order.length) return;
    [order[i], order[j]] = [order[j], order[i]];
    layers = { ...layers, [screen]: order };
    saveLayers();
    emit();
  },
  reset(prefix?: string) {
    if (locked) return;
    const screen = prefix ? screenOf(prefix) : null;
    if (screen) {
      const { [screen]: _gone, ...rest } = layers;
      layers = rest;
    } else layers = {};
    saveLayers();
    layout = prefix
      ? Object.fromEntries(
          Object.entries(layout).filter(([k]) => !k.startsWith(prefix)),
        )
      : {};
    save();
    emit();
  },
};

let snapshot = { arranging, layout, locked, layers };
export function useArrange() {
  return useSyncExternalStore(subscribe, () => {
    if (
      snapshot.arranging !== arranging ||
      snapshot.layout !== layout ||
      snapshot.locked !== locked ||
      snapshot.layers !== layers
    )
      snapshot = { arranging, layout, locked, layers };
    return snapshot;
  });
}

const STEP = 0.05;

/**
 * The selected part (click a dashed box): the arrow keys nudge it 1 px, or 10 px with Shift.
 * Works on every screen that uses Arrange (start, wheel, dart page and TV).
 */
type Selected = { token: symbol; nudge: (dx: number, dy: number) => void };
let selected: Selected | null = null;
const selSubs = new Set<() => void>();
const setSelected = (v: Selected | null) => {
  selected = v;
  selSubs.forEach((f) => f());
};
function useIsSelected(token: symbol): boolean {
  return useSyncExternalStore(
    (f) => {
      selSubs.add(f);
      return () => selSubs.delete(f);
    },
    () => selected?.token === token,
  );
}
// Leaving Arrange clears the selection.
subs.add(() => {
  if (!arranging && selected) setSelected(null);
});
if (typeof window !== "undefined") {
  window.addEventListener(
    "keydown",
    (e) => {
      if (!arranging || !selected) return;
      if (e.key === "Escape") {
        setSelected(null);
        return;
      }
      const step = e.shiftKey ? 10 : 1;
      const d =
        e.key === "ArrowLeft" ? [-step, 0] : e.key === "ArrowRight" ? [step, 0] : e.key === "ArrowUp" ? [0, -step] : e.key === "ArrowDown" ? [0, step] : null;
      if (!d) return;
      // The arrows move the part, not the page (or anything else listening).
      e.preventDefault();
      e.stopPropagation();
      selected.nudge(d[0], d[1]);
    },
    true,
  );
}

/**
 * The dashed outline and its label (✥ name, − %, +, ↺) drawn over a part while arranging.
 * Shared by every screen; each screen says where it keeps the part's place and size.
 */
export const ArrangeHandles: React.FC<{
  label: string;
  x: number;
  y: number;
  s: number;
  onMove: (x: number, y: number) => void;
  onScale: (s: number) => void;
  onReset: () => void;
  min?: number;
  max?: number;
  /** Which top corner the label sits at (to keep it clear of other parts' labels). */
  align?: "left" | "right";
  /** Layers, like PowerPoint: which layer this part is on (1 = at the back) and how to move it. */
  layer?: { n: number; total: number; forward: () => void; backward: () => void };
}> = ({
  label,
  x,
  y,
  s,
  onMove,
  onScale,
  onReset,
  min = 0.4,
  max = 2,
  align = "left",
  layer,
}) => {
  const drag = useRef<{ x: number; y: number; px: number; py: number } | null>(
    null,
  );
  const [dragging, setDragging] = useState(false);
  const moveRef = useRef(onMove);
  moveRef.current = onMove;
  // Arrow-key nudging: this part's token, and where it is now (kept up to date between renders).
  const token = useRef(Symbol(label)).current;
  const pos = useRef({ x, y });
  pos.current = { x, y };
  const isSelected = useIsSelected(token);
  const select = () =>
    setSelected({
      token,
      nudge: (dx, dy) => {
        if (locked) return;
        pos.current = { x: pos.current.x + dx, y: pos.current.y + dy };
        moveRef.current(pos.current.x, pos.current.y);
      },
    });
  useEffect(
    () => () => {
      if (selected?.token === token) setSelected(null);
    },
    [token],
  );
  // The label sits just above the box (inside it if there's no room), drawn on top of the whole
  // screen so no other part can cover it. It follows the box as it moves.
  const box = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState<{ left: number; top: number } | null>(null);
  useEffect(() => {
    let raf = 0;
    const follow = () => {
      const r = box.current?.getBoundingClientRect();
      if (r) {
        const top = Math.round(r.top > 34 ? r.top - 32 : r.top + 4);
        const left = Math.round(align === "right" ? r.right - 4 : r.left + 4);
        setAt((o) =>
          o && o.left === left && o.top === top ? o : { left, top },
        );
      }
      raf = requestAnimationFrame(follow);
    };
    follow();
    return () => cancelAnimationFrame(raf);
  }, [align]);

  useEffect(() => {
    if (!dragging) return;
    const move = (e: PointerEvent) => {
      const d = drag.current;
      if (!d) return;
      moveRef.current(
        Math.round(d.px + e.clientX - d.x),
        Math.round(d.py + e.clientY - d.y),
      );
    };
    const up = () => {
      drag.current = null;
      setDragging(false);
      document.body.style.userSelect = "";
    };
    document.body.style.userSelect = "none";
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
  }, [dragging]);

  return (
    <div
      ref={box}
      className={`absolute inset-0 z-[900] rounded-xl border-2 cursor-move select-none touch-none ${
        isSelected ? "border-solid border-amber-300 bg-amber-400/15 ring-4 ring-amber-400/30" : "border-dashed border-amber-400/90 bg-amber-400/5"
      }`}
      onPointerDown={(e) => {
        e.preventDefault();
        e.stopPropagation();
        select();
        drag.current = { x: e.clientX, y: e.clientY, px: x, py: y };
        setDragging(true);
      }}
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
    >
      {at &&
        createPortal(
          <div
            className="fixed z-[960] whitespace-nowrap flex items-center gap-1 rounded-lg bg-amber-400 px-1.5 py-1 text-slate-950 text-[11px] font-black shadow-lg"
            style={{
              left: at.left,
              top: at.top,
              transform: align === "right" ? "translateX(-100%)" : undefined,
            }}
            onPointerDown={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
          >
            <span className="px-1" onClick={select} title="Select, then use the arrow keys to nudge (Shift = 10 px)">
              ✥ {label}
              {isSelected && <span className="ml-1 font-bold opacity-70">· arrows to nudge</span>}
            </span>
            <button
              className="w-6 h-6 rounded bg-slate-950/15 hover:bg-slate-950/25"
              onClick={() => onScale(Math.max(min, +(s - STEP).toFixed(2)))}
              aria-label={`Smaller ${label}`}
            >
              −
            </button>
            <span className="tabular-nums w-9 text-center">
              {Math.round(s * 100)}%
            </span>
            <button
              className="w-6 h-6 rounded bg-slate-950/15 hover:bg-slate-950/25"
              onClick={() => onScale(Math.min(max, +(s + STEP).toFixed(2)))}
              aria-label={`Bigger ${label}`}
            >
              +
            </button>
            <button
              className="w-6 h-6 rounded bg-slate-950/15 hover:bg-slate-950/25"
              onClick={onReset}
              aria-label={`Reset ${label}`}
            >
              ↺
            </button>
            {layer && (
              <>
                <span className="w-px h-4 bg-slate-950/25 mx-0.5" />
                <button
                  className="h-6 px-1.5 rounded bg-slate-950/15 hover:bg-slate-950/25 disabled:opacity-35"
                  onClick={layer.backward}
                  disabled={layer.n <= 1}
                  title="Send backward (behind the part below it)"
                  aria-label={`Send ${label} backward`}
                >
                  ⬇
                </button>
                <span
                  className="tabular-nums text-center"
                  title={`Layer ${layer.n} of ${layer.total} (1 = at the back)`}
                >
                  L{layer.n}
                </span>
                <button
                  className="h-6 px-1.5 rounded bg-slate-950/15 hover:bg-slate-950/25 disabled:opacity-35"
                  onClick={layer.forward}
                  disabled={layer.n >= layer.total}
                  title="Bring forward (in front of the part above it)"
                  aria-label={`Bring ${label} forward`}
                >
                  ⬆
                </button>
              </>
            )}
          </div>,
          document.body,
        )}
    </div>
  );
};

/** A part of a screen that staff can move and resize. */
export const Arrangeable: React.FC<{
  id: string;
  label: string;
  className?: string;
  style?: React.CSSProperties;
  children: React.ReactNode;
  origin?: string;
}> = ({ id, label, className = "", style, children, origin = "center" }) => {
  const { arranging: on } = useArrange();
  const p = arrange.place(id);
  const moved = p.x !== 0 || p.y !== 0 || p.s !== 1;
  const z = arrange.zOf(id);
  // A part placed with absolute / fixed keeps that; otherwise it's relative (for its outline).
  const positioned = /(^|\s)(absolute|fixed)(\s|$)/.test(className);
  return (
    <div
      className={`${positioned ? "" : "relative "}${className}`}
      style={{
        ...style,
        ...(z !== undefined ? { zIndex: z } : null),
        transform: moved
          ? `translate(${p.x}px, ${p.y}px) scale(${p.s})`
          : style?.transform,
        transformOrigin: origin,
      }}
    >
      {children}
      {on && (
        <ArrangeHandles
          label={label}
          x={p.x}
          y={p.y}
          s={p.s}
          onMove={(x, y) => arrange.update(id, { x, y })}
          onScale={(s) => arrange.update(id, { s })}
          onReset={() => arrange.update(id, { x: 0, y: 0, s: 1 })}
          layer={arrange.layerOf(id)}
        />
      )}
    </div>
  );
};

/** The banner shown while arranging, with a Done button. */
export const ArrangeBar: React.FC<{
  screen: string;
  prefix: string;
  onResetAll?: () => void;
}> = ({ screen, prefix, onResetAll }) => {
  const { arranging: on } = useArrange();
  if (!on) return null;
  return (
    <div className="fixed left-1/2 -translate-x-1/2 bottom-4 z-[950] flex items-center gap-2 rounded-2xl bg-amber-400 text-slate-950 px-4 py-2 shadow-2xl text-[13px] font-black">
      Arranging the {screen}: drag the dashed boxes, − / + to resize, click one and use the arrow keys to nudge (Shift = 10 px)
      <button
        onClick={() =>
          onResetAll ? !arrange.locked && onResetAll() : arrange.reset(prefix)
        }
        className="rounded-lg bg-slate-950/15 hover:bg-slate-950/25 px-2 py-1"
      >
        Reset all
      </button>
      <button
        onClick={() => arrange.set(false)}
        className="rounded-lg bg-slate-950 text-amber-300 px-3 py-1"
      >
        Done
      </button>
    </div>
  );
};
