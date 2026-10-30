import React, { useEffect, useState } from 'react';
import { loadStore, type ShiftEntry } from './store';
import { sgt } from './wallHours';
import { DEMO_COUNT } from './wallDemo';
import { suggestNames } from './words';

/**
 * TV: today's Endless shift leaderboard (from phones), live. A scene in the wall's rotation.
 * With ?demo=…, made-up names and scores.
 */

const MEDAL = ['🥇', '🥈', '🥉'];
const PRIZE = ['3-card booster', '2-card booster', '1 card'];

function demoBoard(): ShiftEntry[] {
  let s = 7;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const names = suggestNames(10, rnd);
  return names.map((name, i) => ({ id: `demo${i}`, day: '', p: `p${i}`, name, best: Math.max(2, 18 - i * 2 + Math.floor(rnd() * 2)), hidden: false }));
}

/** Today's top 10 (live), or null before it has loaded. */
export function useBoard(): ShiftEntry[] | null {
  const [list, setList] = useState<ShiftEntry[] | null>(DEMO_COUNT !== null ? demoBoard() : null);
  useEffect(() => {
    if (DEMO_COUNT !== null) return;
    let stop: (() => void) | undefined;
    let day = sgt().day;
    const watch = () => {
      stop?.();
      loadStore()
        .then((st) => {
          if (st) stop = st.watchShifts(day, 15, (l) => setList(l.filter((e) => !e.hidden).slice(0, 10)));
        })
        .catch(() => setList([]));
    };
    watch();
    // A new day: a new board.
    const t = window.setInterval(() => {
      if (sgt().day !== day) {
        day = sgt().day;
        watch();
      }
    }, 60_000);
    return () => {
      stop?.();
      window.clearInterval(t);
    };
  }, []);
  return list;
}

export const WallBoard: React.FC<{ list: ShiftEntry[] }> = ({ list }) => {
  const rows = list.slice(0, 10);
  return (
    <div className="wall-board">
      <p className="wall-board__kicker">♾️ Endless shift · on your phone</p>
      <h2 className="wall-board__title">Today’s top 10</h2>
      <p className="wall-board__prizes">
        {PRIZE.map((p, i) => (
          <span key={i}>
            {MEDAL[i]} {p}
          </span>
        ))}
      </p>
      <ol className={`wall-board__list ${rows.length <= 5 ? 'is-one' : ''}`}>
        {rows.map((e, i) => (
          <li key={e.id} className={`wall-board__row ${i < 3 ? 'is-top' : ''}`} style={{ animationDelay: `${i * 90}ms` }}>
            <span className="wall-board__place">{i < 3 ? MEDAL[i] : i + 1}</span>
            <span className="wall-board__name">{e.name}</span>
            <span className="wall-board__score">{e.best}</span>
          </li>
        ))}
      </ol>
      <p className="wall-board__foot">Fixed in one shift · the board closes at 8pm · scan a card QR to play Missions</p>
    </div>
  );
};

export const WALL_BOARD_CSS = `
.wall-board { margin: auto; width: min(1100px, 86%); display: flex; flex-direction: column; align-items: center; gap: 14px; text-align: center; }
.wall-board__kicker { font-size: 15px; font-weight: 900; letter-spacing: .3em; text-transform: uppercase; color: #f0abfc; }
.wall-board__title { font-size: 64px; line-height: 1; font-weight: 900; font-style: italic; text-transform: uppercase; letter-spacing: -.02em; background: linear-gradient(90deg,#f0abfc,#fb923c,#fde047); -webkit-background-clip: text; background-clip: text; color: transparent; padding-right: .15em; }
.wall-board__prizes { display: flex; gap: 28px; font-size: 18px; font-weight: 800; color: #e2e8f0; }
.wall-board__list { width: 100%; display: grid; grid-template-columns: 1fr 1fr; grid-auto-flow: column; grid-template-rows: repeat(5, auto); gap: 10px 28px; margin-top: 6px; }
.wall-board__list.is-one { grid-template-columns: 1fr; grid-auto-flow: row; grid-template-rows: none; width: min(640px, 100%); }
.wall-board__row { display: flex; align-items: center; gap: 16px; padding: 12px 20px; border-radius: 18px; background: rgba(255,255,255,.05); box-shadow: inset 0 0 0 1px rgba(255,255,255,.08); animation: wb-in .5s ease-out both; }
.wall-board__row.is-top { background: linear-gradient(90deg, rgba(217,70,239,.22), rgba(251,146,60,.12)); box-shadow: inset 0 0 0 1.5px rgba(240,171,252,.5), 0 0 30px -10px #d946ef; }
.wall-board__place { width: 46px; font-size: 30px; font-weight: 900; color: #94a3b8; }
.wall-board__name { flex: 1; min-width: 0; text-align: left; font-size: 28px; font-weight: 900; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.wall-board__score { font-size: 34px; font-weight: 900; color: #fde047; font-variant-numeric: tabular-nums; }
.wall-board__foot { font-size: 15px; font-weight: 700; color: #94a3b8; margin-top: 4px; }
@keyframes wb-in { from { opacity: 0; transform: translateY(14px) } to { opacity: 1; transform: none } }
`;
