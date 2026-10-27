import { it } from 'vitest';
import { makeFighter, LEVELS, Level, earnedStars } from './battle/engine';
import { MISSIONS } from './battle/missions';
import { autoPlay } from './battle/sim';
it('levels', () => {
  const ms = MISSIONS.filter((m) => m.track !== 'boss');
  const boss = MISSIONS.find((m) => m.track === 'boss')!;
  const timing = { typical: { perfect: 0.3, miss: 0.2 }, skilled: { perfect: 0.7, miss: 0.05 } };
  const out: string[] = [];
  for (const level of ['intern', 'pro', 'expert'] as Level[]) {
    for (const ed of ['explorer', 'common', 'rare', 'legendary'] as const) {
      const row: string[] = [];
      for (const [pn, t] of Object.entries(timing)) {
        let seed = 9; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
        let w = 0, s3 = 0, n = 0, bw = 0, bn = 0;
        for (let k = 0; k < 300; k++) {
          const ids = new Set<number>(); while (ids.size < 3) ids.add(1 + Math.floor(rnd() * 25));
          const team = [...ids].map((i) => makeFighter(i, ed));
          const s = autoPlay(ms[k % ms.length], team, { timing: t, seed: k + 1, answerRight: k % 3 !== 0, battle: { level } });
          n++; if (s.status === 'won') w++; if (s.status === 'won' && earnedStars(s) === 3) s3++;
          if (k % 3 === 0) { bn++; if (autoPlay(boss, team, { timing: t, seed: k + 1, battle: { level } }).status === 'won') bw++; }
        }
        row.push(`${pn} ${(w / n * 100).toFixed(0)}/${(s3 / n * 100).toFixed(0)} boss ${(bw / bn * 100).toFixed(0)}`);
      }
      out.push(`L ${level.padEnd(6)} ${ed.padEnd(9)} ${row.join(' | ')}`);
    }
  }
  console.log(out.join('\n'));
});
