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
