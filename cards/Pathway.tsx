import React, { useEffect, useRef, useState } from 'react';
import './pathway.css';
import { CAREER_INFO, CIP, DIPLOMA_INFO } from './pathwayContent';
import { Role, TRACKS } from './roles';

/**
 * The "Pathway of Light": Common ICT Programme → diploma → career.
 *  - PathStrip: compact, across (booth reveal screen).
 *  - PathwayPanel: the full story, down the page (phone card page); each step lights up as it
 *    scrolls into view, with a light running along the path.
 */

const CIP_COLOUR = '#f97316';

export const PathStrip: React.FC<{ role: Role }> = ({ role }) => {
  const track = TRACKS[role.track];
  const steps = [
    { label: 'Start', name: `${CIP.name}`, colour: CIP_COLOUR },
    { label: 'Choose', name: `Diploma in ${track.name}`, colour: track.colour },
    { label: 'Become', name: role.name, colour: track.colour },
  ];
  return (
    <div className="path-strip" style={{ ['--track' as string]: track.colour, ['--cip' as string]: CIP_COLOUR }}>
      {steps.map((s, i) => (
        <React.Fragment key={s.label}>
          {i > 0 && (
            <div className="path-strip__beam" style={{ animationDelay: `${0.35 + i * 0.45}s` }}>
              <i style={{ animationDelay: `${0.35 + i * 0.45}s` }} />
            </div>
          )}
          <div className="path-strip__step" style={{ ['--c' as string]: s.colour, animationDelay: `${0.2 + i * 0.45}s` }}>
            <span className="path-strip__dot" />
            <span className="path-strip__label">{s.label}</span>
            <span className="path-strip__name">{s.name}</span>
          </div>
        </React.Fragment>
      ))}
    </div>
  );
};

const Step: React.FC<{ n: number; label: string; title: string; colour: string; children: React.ReactNode }> = ({ n, label, title, colour, children }) => {
  const ref = useRef<HTMLDivElement>(null);
  const [lit, setLit] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!('IntersectionObserver' in window)) {
      setLit(true);
      return;
    }
    const io = new IntersectionObserver(
      (es) => {
        if (es.some((e) => e.isIntersecting)) {
          setLit(true);
          io.disconnect();
        }
      },
      { threshold: 0.35 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={ref} className={`path-step ${lit ? 'is-lit' : ''}`} style={{ ['--c' as string]: colour }}>
      <div className="path-step__node">{n}</div>
      <div className="path-step__body">
        <p className="path-step__label">{label}</p>
        <h3 className="path-step__title">{title}</h3>
        {children}
      </div>
    </div>
  );
};

export const PathwayPanel: React.FC<{ role: Role }> = ({ role }) => {
  const track = TRACKS[role.track];
  const dip = DIPLOMA_INFO[role.track];
  const job = CAREER_INFO[role.id];
  return (
    <section className="path-panel" style={{ ['--track' as string]: track.colour, ['--cip' as string]: CIP_COLOUR }}>
      <p className="path-panel__kicker">Your pathway</p>
      <h2 className="path-panel__heading">How you could get there</h2>
      <div className="path-panel__steps">
        <div className="path-panel__line">
          <i />
        </div>
        <Step n={1} label="Start" title={`${CIP.name} (${CIP.short})`} colour={CIP_COLOUR}>
          <p>{CIP.tagline}</p>
          <div className="path-chips">
            {CIP.tryOut.map((t) => (
              <span key={t}>{t}</span>
            ))}
          </div>
          <ul>
            {CIP.points.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </Step>
        <Step n={2} label="Choose" title={track.diploma} colour={track.colour}>
          <p>{dip.learn}</p>
          {dip.majors && (
            <div className="path-chips">
              {dip.majors.map((m) => (
                <span key={m}>{m}</span>
              ))}
            </div>
          )}
        </Step>
        <Step n={3} label="Become" title={role.name} colour={track.colour}>
          {job && (
            <>
              <p>
                <b>A day in the job:</b> {job.day}
              </p>
              <div className="path-chips">
                {role.skills.map((k) => (
                  <span key={k}>{k}</span>
                ))}
              </div>
              <p className="path-step__where">
                <b>Where you could work:</b> {job.where}
              </p>
            </>
          )}
        </Step>
      </div>
      <div className="path-panel__links">
        <a href={CIP.url} target="_blank" rel="noreferrer">
          About {CIP.short} ({CIP.code}) ↗
        </a>
        <a href={dip.url} target="_blank" rel="noreferrer">
          School of Infocomm diplomas ↗
        </a>
      </div>
    </section>
  );
};
