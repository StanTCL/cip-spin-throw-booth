import React, { forwardRef } from 'react';
import { X } from 'lucide-react';
import { DEFAULT_GESTURE, GestureParams } from './gesture';
import { lab, SLIDERS, THROW_SLIDERS } from './lab';
import { DEFAULT_THROW, ThrowParams } from './throwModel';
import { ZONE_SIZES } from './playZone';

/**
 * Tuning panel (T on the keyboard, or from the staff menu): the pinch and aim settings as
 * sliders, plus a live graph of the pinch ratio against the two thresholds. Changes apply
 * at once, also to a replay that is running, and are saved on this laptop.
 */

interface Props {
  params: GestureParams;
  throwParams: ThrowParams;
  zoneSize: number;
  onZoneChange: (size: number) => void;
  /** Settings saved in the file being replayed, if any. */
  fileParams?: GestureParams;
  liveRatio: number | null;
}

const fmt = (v: number, step: number) => (step >= 1 ? String(v) : v.toFixed(step < 0.01 ? 3 : 2));

const TuningPanel = forwardRef<HTMLCanvasElement, Props>(({ params, throwParams, zoneSize, onZoneChange, fileParams, liveRatio }, graphRef) => {
  const changed = SLIDERS.some((s) => params[s.key] !== DEFAULT_GESTURE[s.key]);
  const throwChanged = THROW_SLIDERS.some((s) => throwParams[s.key] !== DEFAULT_THROW[s.key]);
  const differsFromFile = fileParams && SLIDERS.some((s) => params[s.key] !== fileParams[s.key]);
  const small = 'px-3 py-1.5 rounded-lg text-[12px] font-bold bg-white/5 text-slate-200 hover:bg-white/10 transition-colors';

  return (
    <aside className="w-full lg:w-[340px] flex-shrink-0 flex flex-col gap-4 rounded-3xl border border-amber-400/30 bg-slate-900/80 p-5 overflow-y-auto scrollbar-hide">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-black uppercase tracking-[0.25em] text-amber-400">Tuning</p>
          <p className="text-[12px] text-slate-400">Applies at once · saved on this laptop · T to hide</p>
        </div>
        <button onClick={() => lab.toggleTuning(false)} className="text-slate-400 hover:text-white" aria-label="Hide tuning">
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="flex flex-col gap-1.5">
        <div className="flex items-baseline justify-between">
          <span className="text-[11px] font-black uppercase tracking-[0.18em] text-slate-400">Pinch ratio</span>
          <span className="text-sm font-black tabular-nums text-slate-100">{liveRatio === null ? '–' : liveRatio.toFixed(2)}</span>
        </div>
        <canvas ref={graphRef} className="w-full h-28 rounded-xl" />
        <p className="text-[11px] text-slate-500 leading-snug">
          White line: thumb-to-finger gap ÷ hand size. Below the <span className="text-red-400">red</span> line = pinched, above the{' '}
          <span className="text-emerald-400">green</span> line = open. Shaded = dart held.
        </p>
      </div>

      <p className="text-xs font-black uppercase tracking-[0.25em] text-amber-400 pt-2 border-t border-white/10">Pinch and aim</p>
      {SLIDERS.map((s) => (
        <label key={s.key} className="flex flex-col gap-1">
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-[12px] font-bold text-slate-200">{s.label}</span>
            <span className={`text-[12px] font-black tabular-nums ${params[s.key] !== DEFAULT_GESTURE[s.key] ? 'text-amber-300' : 'text-slate-400'}`}>
              {fmt(params[s.key], s.step)}
            </span>
          </div>
          <input
            type="range"
            min={s.min}
            max={s.max}
            step={s.step}
            value={params[s.key]}
            onChange={(e) => lab.setParams({ [s.key]: Number(e.target.value) })}
            className="w-full accent-red-500"
          />
          <span className="text-[11px] text-slate-500">{s.hint}</span>
        </label>
      ))}

      <p className="text-xs font-black uppercase tracking-[0.25em] text-amber-400 pt-2 border-t border-white/10">Throw</p>
      {THROW_SLIDERS.map((s) => (
        <label key={s.key} className="flex flex-col gap-1">
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-[12px] font-bold text-slate-200">{s.label}</span>
            <span className={`text-[12px] font-black tabular-nums ${throwParams[s.key] !== DEFAULT_THROW[s.key] ? 'text-amber-300' : 'text-slate-400'}`}>
              {fmt(throwParams[s.key], s.step)}
            </span>
          </div>
          <input
            type="range"
            min={s.min}
            max={s.max}
            step={s.step}
            value={throwParams[s.key]}
            onChange={(e) => lab.setThrowParams({ [s.key]: Number(e.target.value) })}
            className="w-full accent-orange-500"
          />
          <span className="text-[11px] text-slate-500">{s.hint}</span>
        </label>
      ))}
      <button onClick={() => lab.resetThrowParams()} disabled={!throwChanged} className={`${small} self-start disabled:opacity-40`}>
        Throw back to defaults
      </button>

      <div className="flex flex-col gap-1.5 pt-2 border-t border-white/10">
        <span className="text-[12px] font-bold text-slate-200">Play zone</span>
        <div className="grid grid-cols-4 gap-1">
          {ZONE_SIZES.map((z) => (
            <button
              key={z}
              onClick={() => onZoneChange(z)}
              className={`py-1.5 rounded-lg text-[12px] font-black ${z === zoneSize ? 'bg-red-600 text-white' : 'bg-white/5 text-slate-300 hover:bg-white/10'}`}
            >
              {z === 1 ? 'Off' : `${Math.round(z * 100)}%`}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap gap-2 pt-1">
        <button onClick={() => lab.resetParams()} disabled={!changed} className={`${small} disabled:opacity-40`}>
          Pinch back to defaults
        </button>
        {fileParams && (
          <button onClick={() => lab.setParams(fileParams)} disabled={!differsFromFile} className={`${small} disabled:opacity-40`}>
            Use the file's settings
          </button>
        )}
      </div>
    </aside>
  );
});

export default TuningPanel;
