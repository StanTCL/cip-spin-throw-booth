import React, { useId } from 'react';

/** A small steel-tip dart, point up (the same design as the "N darts!" screen), for the darts-left row. */
const DartIcon: React.FC<{ used?: boolean; className?: string }> = ({ used, className }) => {
  const id = useId().replace(/:/g, '');
  return (
    <svg viewBox="0 0 40 130" className={className} style={{ opacity: used ? 0.22 : 1, filter: used ? 'grayscale(1)' : undefined }} aria-hidden="true">
      <defs>
        <linearGradient id={`b${id}`} x1="0" x2="1">
          <stop offset="0" stopColor="#475569" />
          <stop offset="0.4" stopColor="#cbd5e1" />
          <stop offset="1" stopColor="#334155" />
        </linearGradient>
        <linearGradient id={`f${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f59e0b" />
          <stop offset="0.5" stopColor="#f97316" />
          <stop offset="1" stopColor="#dc2626" />
        </linearGradient>
      </defs>
      <path d="M18.6 84 L4 110 L5.5 127 L18.6 123 Z" fill={`url(#f${id})`} />
      <path d="M21.4 84 L36 110 L34.5 127 L21.4 123 Z" fill={`url(#f${id})`} />
      <rect x="19" y="83" width="2" height="43" rx="1" fill="#991b1b" />
      <rect x="18.2" y="57" width="3.6" height="30" rx="1.2" fill="#e2e8f0" />
      <path d="M17.2 24 L22.8 24 L25.2 31 L25.2 52 L23.6 58 L16.4 58 L14.8 52 L14.8 31 Z" fill={`url(#b${id})`} />
      {[34, 38, 42, 46, 50].map((y) => (
        <rect key={y} x="14.8" y={y} width="10.4" height="1.4" fill="#1e293b" fillOpacity="0.55" />
      ))}
      <path d="M20 1 L21.5 24 L18.5 24 Z" fill="#e2e8f0" />
    </svg>
  );
};

export default DartIcon;
