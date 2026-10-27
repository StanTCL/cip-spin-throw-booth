
import React from 'react';
import { Segment } from '../types';

interface WheelProps {
  rotation: number;
  segments: Segment[];
  isSpinning: boolean;
  theme?: 'dark' | 'light' | 'transparent';
}

const Wheel: React.FC<WheelProps> = ({ rotation, segments, isSpinning, theme }) => {
  const isLight = theme === 'light';
  const isTransparent = theme === 'transparent';
  const segmentAngle = 360 / segments.length;
  const radius = 240;
  const center = 250;

  return (
    <div className="relative w-full h-full aspect-square">
      <div 
        className={`w-full h-full rounded-full border-[2%] ${isLight ? 'border-slate-300' : isTransparent ? 'border-white/10' : 'border-slate-800'} shadow-[0_0_100px_rgba(0,0,0,${isLight ? '0.2' : '0.6'})] wheel-transition relative overflow-hidden`}
        style={{ transform: `rotate(${rotation}deg)` }}
      >
        <svg viewBox="0 0 500 500" className="w-full h-full drop-shadow-2xl">
          {segments.map((segment, i) => {
            const startAngle = i * segmentAngle;
            const endAngle = (i + 1) * segmentAngle;
            const startRad = (startAngle - 90) * (Math.PI / 180);
            const endRad = (endAngle - 90) * (Math.PI / 180);
            const x1 = center + radius * Math.cos(startRad);
            const y1 = center + radius * Math.sin(startRad);
            const x2 = center + radius * Math.cos(endRad);
            const y2 = center + radius * Math.sin(endRad);
            const largeArcFlag = segmentAngle > 180 ? 1 : 0;
            const pathData = `M ${center} ${center} L ${x1} ${y1} A ${radius} ${radius} 0 ${largeArcFlag} 1 ${x2} ${y2} Z`;
            const labelAngle = startAngle + segmentAngle / 2 - 90;
            const labelRad = labelAngle * (Math.PI / 180);
            const lx = center + (radius * 0.72) * Math.cos(labelRad);
            const ly = center + (radius * 0.72) * Math.sin(labelRad);

            return (
              <g key={segment.id}>
                <path d={pathData} fill={segment.color} stroke={isLight ? "rgba(0,0,0,0.1)" : "rgba(255,255,255,0.15)"} strokeWidth="0.5" />
                <text 
                  x={lx} 
                  y={ly} 
                  fill="white" 
                  fontSize="24" 
                  fontWeight="900" 
                  textAnchor="middle" 
                  alignmentBaseline="middle"
                  transform={`rotate(${labelAngle + 90}, ${lx}, ${ly})`}
                  style={{ textShadow: '0 3px 6px rgba(0,0,0,0.5)', fontFamily: 'Inter, sans-serif' }}
                >
                  {segment.label}
                </text>
              </g>
            );
          })}
          <circle cx="250" cy="250" r="230" fill="none" stroke={isLight ? "rgba(0,0,0,0.02)" : "rgba(255,255,255,0.04)"} strokeWidth="30" />
        </svg>

        {/* Unified Fluid Central Hub - Fixed for perfect circularity on mobile */}
        <div className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[32%] aspect-square rounded-full ${isLight ? 'bg-white border-slate-200' : isTransparent ? 'bg-emerald-950/40 border-emerald-500/20 backdrop-blur-xl' : 'bg-slate-900 border-slate-800'} border-[6px] flex items-center justify-center shadow-[0_0_60px_rgba(0,0,0,0.4)] z-20`}>
           <div className="flex items-center justify-center w-full h-full">
             <span className={`text-[3.5rem] md:text-[4rem] font-black tracking-tighter leading-none drop-shadow-2xl ${isLight ? 'text-red-600' : isTransparent ? 'text-emerald-400' : 'text-red-500'} select-none whitespace-nowrap`}>
               CIP
             </span>
           </div>
           {/* Inner Ring Glow */}
           <div className={`absolute inset-0 rounded-full border border-white/10 ${isSpinning ? 'animate-pulse' : ''}`} />
        </div>
      </div>
    </div>
  );
};

export default Wheel;
