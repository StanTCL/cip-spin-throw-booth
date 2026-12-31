import React, { useEffect, useState } from 'react';
import { LOCAL_SONG, REMOTE_SONG } from './tvSong';

/**
 * "Save for offline" on the wall: keeps a copy of the wall page, its code, every card picture
 * and the booth music on this computer (see wall-sw.js), so the big screen still opens and
 * plays music if the venue Wi-Fi drops. Live cards from the booth still need internet.
 */



function wallUrls(): string[] {
  const here = new URL('.', window.location.href);
  const abs = (p: string) => new URL(p, here).href;
  const urls = new Set<string>([window.location.href.split('#')[0], abs('wall.html')]);
  // The page's own code and styles (including parts loaded later, like the database code).
  for (const e of performance.getEntriesByType('resource')) {
    if (e.name.startsWith(here.origin) && !e.name.includes('wall-sw.js')) urls.add(e.name.split('#')[0]);
  }
  document.querySelectorAll<HTMLScriptElement | HTMLLinkElement>('script[src], link[rel="stylesheet"], link[rel="modulepreload"]').forEach((el) => {
    const u = (el as HTMLScriptElement).src || (el as HTMLLinkElement).href;
    if (u) urls.add(u);
  });
  // Every card picture (missing ones are skipped).
  for (let i = 1; i <= 25; i++) {
    const n = String(i).padStart(2, '0');
    for (const f of [`${n}.webp`, `${n}-thumb.webp`, `${n}.png`]) urls.add(abs(`cards/${f}`));
  }
  for (const f of ['back.webp', 'back.png']) urls.add(abs(`cards/${f}`));
  // The theme song: the website's own copy (plays offline) and its usual address.
  urls.add(LOCAL_SONG);
  if (REMOTE_SONG) urls.add(REMOTE_SONG);
  return [...urls];
}

export const WallOffline: React.FC<{ light?: boolean; inline?: boolean }> = ({ light, inline }) => {
  const [ready, setReady] = useState(false);
  const [state, setState] = useState<{ done: number; total: number; saved: number; finished?: boolean } | null>(null);
  const supported = 'serviceWorker' in navigator && window.isSecureContext;

  useEffect(() => {
    if (!supported) return;
    navigator.serviceWorker
      .register('wall-sw.js')
      .then(() => navigator.serviceWorker.ready)
      .then(() => setReady(true))
      .catch(() => setReady(false));
  }, [supported]);

  if (!supported) return inline ? <small>This browser can't save the TV for offline (it needs https).</small> : null;
  const save = async () => {
    const reg = await navigator.serviceWorker.ready;
    const ch = new MessageChannel();
    ch.port1.onmessage = (e) => setState(e.data);
    setState({ done: 0, total: 1, saved: 0 });
    reg.active?.postMessage({ type: 'save', urls: wallUrls() }, [ch.port2]);
  };
  const label = !state
    ? '⬇ Save for offline'
    : state.finished
      ? `✓ Saved for offline (${state.saved} files)`
      : `Saving… ${state.done}/${state.total}`;
  return (
    <button onClick={save} disabled={!ready || (!!state && !state.finished)} className={inline ? 'tv-btn' : `wall-offline ${light ? 'wall-music--light' : ''}`} title="Keep a copy of the wall, card pictures and music on this computer">
      {label}
      {!inline && <style>{'.wall-offline { position: absolute; right: 18px; bottom: 46px; z-index: 30; border-radius: 999px; padding: 6px 14px; font: 800 12px/1 Inter, system-ui, sans-serif; color: #cbd5e1; background: rgba(15,23,42,.75); border: 1px solid rgba(255,255,255,.12); cursor: pointer; opacity: .45; } .wall-offline:hover { opacity: 1 }'}</style>}
    </button>
  );
};

export default WallOffline;
