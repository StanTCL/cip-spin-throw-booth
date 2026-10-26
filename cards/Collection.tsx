import React, { useRef, useState } from 'react';
import { toBlob } from 'html-to-image';
import { artSources } from './HoloCard';
import { decodeCard } from './code';
import { EDITION_STYLE, EDITIONS } from './edition';
import { formatSerial } from './params';
import { ROLES, roleById, TRACKS, TrackId } from './roles';

/**
 * "My collection" on the phone: every card opened on this phone, how many of the careers are
 * collected (by diploma), a picture of the whole collection to save, and a collection link
 * that brings all the cards back on another phone (or after the browser is cleared).
 */

export interface MyCard {
  c: string; // 9-character card code
  w?: string; // word code
}

/** ?m=CODE~word.CODE~word… : a whole collection in one link. */
export function collectionLink(list: MyCard[]): string {
  const m = list.map(({ c, w }) => (w ? `${c}~${w}` : c)).join('.');
  return `${window.location.origin}${window.location.pathname}?m=${m}`;
}

export function parseCollection(m: string): MyCard[] {
  return m
    .split('.')
    .map((part): MyCard | null => {
      const [c, w] = part.split('~');
      return decodeCard(c ?? '') ? { c: c.toUpperCase(), w: w && /^[a-z]+-[a-z]+-\d{1,6}$/.test(w) ? w : undefined } : null;
    })
    .filter((x): x is MyCard => !!x);
}

const Mini: React.FC<{ entry: MyCard; href?: string }> = ({ entry, href }) => {
  const card = decodeCard(entry.c)!;
  const role = roleById(card.roleId);
  const track = TRACKS[role.track];
  const ed = EDITION_STYLE[card.edition];
  const [i, setI] = useState(0);
  const srcs = artSources(role.art);
  const body = (
    <>
      <div className="rounded-lg p-[3px]" style={{ background: `linear-gradient(150deg, ${ed.colour}, ${ed.colour2})` }}>
        <div className="relative aspect-[2/3] rounded-md overflow-hidden" style={{ background: `radial-gradient(circle at 50% 35%, ${track.colour}aa, #020617 75%)` }}>
          {i < srcs.length ? (
            <img src={srcs[i]} alt="" draggable={false} onError={() => setI(i + 1)} className="absolute inset-0 w-full h-full object-cover" />
          ) : (
            <div className="absolute inset-0 flex items-center justify-center p-2 text-center text-[11px] font-black uppercase leading-tight">{role.name}</div>
          )}
        </div>
      </div>
      <span className="block mt-1 text-[11px] font-bold leading-tight truncate">{role.name}</span>
      <span className="block text-[10px] font-black uppercase tracking-wider" style={{ color: ed.colour }}>
        {ed.name} <span className="text-slate-500 font-semibold normal-case tracking-normal">{formatSerial(card.serial)}</span>
      </span>
    </>
  );
  return href ? (
    <a href={href} className="block min-w-0 active:scale-95 transition-transform">
      {body}
    </a>
  ) : (
    <div className="min-w-0">{body}</div>
  );
};

const Progress: React.FC<{ list: MyCard[] }> = ({ list }) => {
  const have = new Set(list.map(({ c }) => decodeCard(c)!.roleId));
  return (
    <div className="w-full flex flex-col gap-1.5">
      {(Object.keys(TRACKS) as TrackId[]).map((t) => {
        const careers = ROLES.filter((r) => r.track === t);
        const n = careers.filter((r) => have.has(r.id)).length;
        return (
          <div key={t} className="flex items-center gap-2">
            <span className="flex gap-1 flex-shrink-0">
              {careers.map((r) => (
                <i
                  key={r.id}
                  className="block w-3 h-3 rounded-full"
                  style={have.has(r.id) ? { background: TRACKS[t].colour, boxShadow: `0 0 8px ${TRACKS[t].colour}` } : { background: 'rgba(255,255,255,0.1)' }}
                  title={r.name}
                />
              ))}
            </span>
            <span className="min-w-0 text-[11px] font-semibold text-slate-400 leading-tight">
              {TRACKS[t].name} <b className="text-slate-200">{n}/{careers.length}</b>
            </span>
          </div>
        );
      })}
    </div>
  );
};

export const Collection: React.FC<{ list: MyCard[]; cardUrl: (c: string, w?: string) => string }> = ({ list, cardUrl }) => {
  const sheet = useRef<HTMLDivElement>(null);
  const [saving, setSaving] = useState<'idle' | 'busy' | 'done' | 'failed'>('idle');
  const [linkMsg, setLinkMsg] = useState('');
  const careers = new Set(list.map(({ c }) => decodeCard(c)!.roleId)).size;
  const best = list.reduce((b, { c }) => Math.max(b, EDITIONS.indexOf(decodeCard(c)!.edition)), 0);

  const share = async (file: File | null, url: string, title: string) => {
    const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
    if (file && nav.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], title });
      return 'shared';
    }
    if (!file && navigator.share) {
      await navigator.share({ url, title });
      return 'shared';
    }
    return 'none';
  };

  const savePicture = async () => {
    if (!sheet.current) return;
    setSaving('busy');
    try {
      const blob = await toBlob(sheet.current, { pixelRatio: 2, backgroundColor: '#020617' });
      if (!blob) throw new Error('no image');
      const file = new File([blob], `my-IT-career-cards-${list.length}.png`, { type: 'image/png' });
      if ((await share(file, '', 'My IT career cards')) === 'none') {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = file.name;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 2000);
      }
      setSaving('done');
    } catch (err) {
      setSaving(err instanceof DOMException && err.name === 'AbortError' ? 'idle' : 'failed');
    }
  };

  const saveLink = async () => {
    const url = collectionLink(list);
    try {
      if ((await share(null, url, 'My IT career cards')) === 'none') {
        await navigator.clipboard.writeText(url);
        setLinkMsg('Link copied. Paste it somewhere safe, like a note or a message to yourself.');
      } else setLinkMsg('');
    } catch (err) {
      if (!(err instanceof DOMException && err.name === 'AbortError')) {
        window.prompt('Copy your collection link:', url);
      }
    }
  };

  const btn = 'flex-1 px-3 py-3 rounded-2xl text-xs font-black uppercase tracking-wider';
  return (
    <div className="w-full flex flex-col gap-4">
      {/* What gets saved as a picture */}
      <div ref={sheet} className="w-full flex flex-col gap-4 rounded-3xl bg-slate-950 p-3">
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold tracking-[0.3em] uppercase text-slate-400">My collection</p>
            <p className="text-2xl font-black italic uppercase tracking-tight leading-none pr-[0.15em] pb-0.5 text-transparent bg-clip-text bg-gradient-to-r from-red-600 via-orange-500 to-amber-500">
              {list.length} {list.length === 1 ? 'card' : 'cards'}
            </p>
          </div>
          <p className="text-right text-xs font-semibold text-slate-400 leading-tight">
            <b className="text-white text-lg">{careers}</b>/{ROLES.length} careers
            <br />
            best: <b style={{ color: EDITION_STYLE[EDITIONS[best]].colour }}>{EDITION_STYLE[EDITIONS[best]].name}</b>
          </p>
        </div>
        <Progress list={list} />
        <div className="grid grid-cols-3 gap-3">
          {list.map((e) => (
            <Mini key={e.c} entry={e} href={cardUrl(e.c, e.w)} />
          ))}
        </div>
        <p className="text-[10px] font-bold tracking-[0.25em] uppercase text-slate-600 text-center">./level_upIT · School of Infocomm</p>
      </div>

      <div className="flex gap-2">
        <button onClick={savePicture} disabled={saving === 'busy'} className={`${btn} bg-red-600 active:bg-red-500 disabled:opacity-60`}>
          {saving === 'busy' ? 'Saving…' : 'Save as a picture'}
        </button>
        <button onClick={saveLink} className={`${btn} bg-white/10 active:bg-white/20`}>
          Save my collection link
        </button>
      </div>
      {saving === 'done' && <p className="text-xs font-semibold text-emerald-300 text-center">Saved. Look in your photos or downloads.</p>}
      {saving === 'failed' && <p className="text-xs font-semibold text-amber-300 text-center">Couldn't save the picture here. Take a screenshot instead.</p>}
      {linkMsg && <p className="text-xs font-semibold text-emerald-300 text-center">{linkMsg}</p>}
      <p className="text-[11px] text-slate-500 text-center leading-snug">
        Your cards are kept on this phone. The collection link brings them all back on any phone, even if this browser is cleared.
      </p>
    </div>
  );
};
