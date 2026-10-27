
import React, { useState } from 'react';

interface BackgroundProps {
  videoUrl: string;
  customBg?: {
    data: string;
    mimeType: string;
  };
  theme?: 'dark' | 'light' | 'transparent';
}

const Background: React.FC<BackgroundProps> = ({ videoUrl, customBg, theme }) => {
  const [loadError, setLoadError] = useState(false);
  const isLight = theme === 'light';
  const isTransparent = theme === 'transparent';
  
  const renderCustomBg = () => {
    if (!customBg || loadError) return null;
    
    if (customBg.mimeType.startsWith('video/')) {
      return (
        <video
          autoPlay
          loop
          muted
          playsInline
          onError={() => setLoadError(true)}
          className={`absolute w-full h-full object-cover ${isLight ? 'opacity-20 saturate-150' : isTransparent ? 'opacity-100 saturate-100' : 'opacity-30 saturate-50'}`}
          src={customBg.data}
        />
      );
    } else {
      return (
        <img
          src={customBg.data}
          onError={() => setLoadError(true)}
          className={`absolute w-full h-full object-cover ${isLight ? 'opacity-20 saturate-150' : isTransparent ? 'opacity-100 saturate-100' : 'opacity-30 saturate-50'}`}
          alt="Custom background"
        />
      );
    }
  };

  return (
    <div className={`fixed inset-0 z-0 overflow-hidden transition-colors duration-700 ${isLight ? 'bg-slate-50' : 'bg-slate-950'}`}>
      {(!loadError && customBg) ? renderCustomBg() : (
        <video
          autoPlay
          loop
          muted
          playsInline
          className={`absolute w-full h-full object-cover ${isLight ? 'opacity-20 saturate-150' : isTransparent ? 'opacity-100 saturate-100' : 'opacity-30 saturate-50'}`}
          src={videoUrl}
        />
      )}
      
      {/* Gradient Overlay - Much lighter in transparent mode to show background better */}
      <div className={`absolute inset-0 animate-gradient ${isLight ? 'bg-gradient-to-tr from-slate-100 via-white/80 to-slate-100' : isTransparent ? 'bg-black/20' : 'bg-gradient-to-tr from-slate-950 via-slate-900/80 to-slate-950'}`} />
      
      {/* Pattern Overlay */}
      <div className={`absolute inset-0 ${isLight ? 'opacity-[0.05]' : isTransparent ? 'opacity-[0.1]' : 'opacity-[0.03]'} pointer-events-none`} style={{ backgroundImage: `radial-gradient(circle, ${isLight ? 'black' : 'white'} 1px, transparent 1px)`, backgroundSize: '30px 30px' }} />

      {/* Subtle vignettes */}
      <div className={`absolute inset-0 shadow-[inset_0_0_200px_rgba(0,0,0,${isLight ? '0.1' : isTransparent ? '0.3' : '0.8'})] pointer-events-none`} />
    </div>
  );
};

export default Background;
