import React, { useState } from 'react';
import { CardPack, PackPicture, type PackRarity } from './battle/Pack';
import { ROLES } from './roles';

/**
 * Pack opening demo (card website ?demo=pack): open card packs as many times as you like, to
 * show the reveal. Pick the rarity and the pack type, or leave them random. Nothing is saved:
 * no cards are added to this phone.
 */

const RARITIES: { v: PackRarity | 'random'; label: string; colour: string }[] = [
  { v: 'random', label: 'Random', colour: '#94a3b8' },
  { v: 'explorer', label: 'New career', colour: '#a5f3fc' },
  { v: 'common', label: 'Common', colour: '#9ca3af' },
  { v: 'uncommon', label: 'Uncommon', colour: '#22c55e' },
  { v: 'rare', label: 'Rare', colour: '#3b82f6' },
  { v: 'epic', label: 'Epic', colour: '#a855f7' },
  { v: 'legendary', label: 'Legendary', colour: '#f59e0b' },
];
const PACKS = [
  { tag: undefined, title: 'Career pack', label: 'Career' },
  { tag: undefined, title: 'Boss booster pack', label: 'Booster: 2 cards (Pro)', booster: 2 },
  { tag: undefined, title: 'Boss booster pack', label: 'Booster: 3 cards (Expert)', booster: 3 },
  { tag: 'Boss', title: 'Boss reward pack', label: 'Boss' },
  { tag: 'Daily', title: 'Daily challenge pack', label: 'Daily' },
  { tag: 'Daily missions', title: 'Daily missions pack', label: 'Daily missions' },
];

export const PackDemo: React.FC = () => {
  const [rarity, setRarity] = useState<PackRarity | 'random'>('random');
  const [pack, setPack] = useState(0);
  const [opening, setOpening] = useState<{ cards: { roleId: number; r: PackRarity }[]; key: number } | null>(null);
  const [count, setCount] = useState(0);

  const open = () => {
    const pool: PackRarity[] = ['explorer', 'common', 'uncommon', 'rare', 'epic', 'legendary'];
    const n = PACKS[pack].booster ?? 1;
    const cards = Array.from({ length: n }, () => ({
      roleId: ROLES[Math.floor(Math.random() * ROLES.length)].id,
      r: rarity === 'random' ? pool[Math.floor(Math.random() * pool.length)] : rarity,
    }));
    setOpening({ cards, key: Date.now() });
    setCount((n) => n + 1);
  };
  const chip = (on: boolean) => `rounded-full px-3 py-1.5 text-[12px] font-black transition-colors ${on ? 'bg-white text-slate-950' : 'bg-white/10 text-slate-300 active:bg-white/20'}`;

  return (
    <div className="w-full max-w-md flex flex-col items-center gap-5 text-center">
      <div>
        <p className="text-[11px] font-bold tracking-[0.3em] uppercase text-slate-500">CIP Spin &amp; Throw</p>
        <h1 className="text-2xl font-black italic uppercase tracking-tight">Pack opening demo</h1>
        <p className="text-[12px] font-bold text-slate-400 mt-1">Open as many as you like. Nothing is saved to this phone.</p>
      </div>

      <button onClick={open} className="active:scale-95 transition-transform" aria-label="Open a pack">
        <PackPicture width={170} booster={!!PACKS[pack].booster} label={PACKS[pack].tag} style={{ animation: 'pd-bob 1.8s ease-in-out infinite' }} />
      </button>
      <style>{'@keyframes pd-bob { 0%,100% { transform: translateY(0) rotate(-2deg) } 50% { transform: translateY(-8px) rotate(2deg) } }'}</style>

      <button
        data-demo-open
        onClick={open}
        className="rounded-full bg-gradient-to-r from-amber-300 to-orange-500 text-slate-950 px-8 py-3 text-[15px] font-black uppercase tracking-wide active:scale-95 transition-transform shadow-[0_10px_26px_-8px_#f97316]"
      >
        Open a pack
      </button>

      <div className="w-full flex flex-col gap-2 rounded-3xl bg-white/5 p-3" style={{ boxShadow: 'inset 0 0 0 1px rgba(255,255,255,.08)' }}>
        <p className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">What comes out</p>
        <div className="flex flex-wrap justify-center gap-1.5">
          {RARITIES.map((x) => (
            <button key={x.v} onClick={() => setRarity(x.v)} className={chip(rarity === x.v)} style={rarity === x.v ? undefined : { color: x.colour }}>
              {x.label}
            </button>
          ))}
        </div>
        <p className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 mt-2">Pack</p>
        <div className="flex flex-wrap justify-center gap-1.5">
          {PACKS.map((x, i) => (
            <button key={x.label} onClick={() => setPack(i)} className={chip(pack === i)}>
              {x.label}
            </button>
          ))}
        </div>
      </div>
      {count > 0 && <p className="text-[11px] font-bold text-slate-500">Opened {count} this visit</p>}
      <a href="?" className="text-sm font-bold text-sky-400 underline underline-offset-4">
        My RP SOI Collection
      </a>

      {opening && (
        <CardPack
          key={opening.key}
          cards={opening.cards.map((c) => ({ roleId: c.roleId, result: { isNew: c.r === 'explorer', rarity: c.r, xpBefore: 1, xpAfter: 2 } }))}
          booster={!!PACKS[pack].booster}
          tag={PACKS[pack].tag}
          title={PACKS[pack].title}
          onClose={() => setOpening(null)}
        />
      )}
    </div>
  );
};

export default PackDemo;
