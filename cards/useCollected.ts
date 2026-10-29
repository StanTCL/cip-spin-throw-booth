import { useEffect, useState } from 'react';
import { loadStore, storeKind } from './store';

/** Booth: true once a phone has collected this card (live), so its QR code can go away. */
export function useCollected(word: string | null | undefined): boolean {
  const [collected, setCollected] = useState(false);
  useEffect(() => {
    setCollected(false);
    if (!word || storeKind() === 'none') return;
    let stop: (() => void) | null = null;
    let alive = true;
    loadStore()
      .then((s) => {
        if (s && alive) stop = s.watchCard(word, setCollected);
      })
      .catch(() => {});
    return () => {
      alive = false;
      stop?.();
    };
  }, [word]);
  return collected;
}

/** Booth: which of these cards have been collected on a phone (live). */
export function useCollectedSet(words: string[]): Set<string> {
  const [got, setGot] = useState<Set<string>>(() => new Set());
  const key = words.join('|');
  useEffect(() => {
    setGot(new Set());
    if (!words.length || storeKind() === 'none') return;
    const stops: (() => void)[] = [];
    let alive = true;
    loadStore()
      .then((s) => {
        if (!s || !alive) return;
        for (const w of words)
          stops.push(
            s.watchCard(w, (on) =>
              setGot((prev) => {
                if (prev.has(w) === on) return prev;
                const next = new Set(prev);
                if (on) next.add(w);
                else next.delete(w);
                return next;
              }),
            ),
          );
      })
      .catch(() => {});
    return () => {
      alive = false;
      stops.forEach((f) => f());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return got;
}
