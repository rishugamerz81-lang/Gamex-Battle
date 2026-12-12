import { useEffect } from 'react';
import { ASSETS } from '../types/gamex';

interface SplashScreenProps {
  onComplete: () => void;
}

export function SplashScreen({ onComplete }: SplashScreenProps) {
  useEffect(() => {
    const timer = window.setTimeout(onComplete, 1100);
    return () => window.clearTimeout(timer);
  }, [onComplete]);

  return (
    <div className="fixed inset-0 z-50 bg-[#0B0D11] flex flex-col items-center justify-center px-6 select-none">
      <div className="flex flex-col items-center gap-5 animate-fade-in">
        <div className="w-24 h-24 rounded-2xl overflow-hidden border border-orange-500/30 bg-[#131720] shadow-2xl shadow-orange-600/15">
          <img
            src={ASSETS.emblemLogo}
            alt="GAME X BATTLE Crest"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>
        <div className="text-center space-y-1.5">
          <h1 className="font-display text-4xl sm:text-5xl font-extrabold tracking-tight text-white">
            GAME <span className="text-orange-500">X</span> BATTLE
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 tracking-wide">
            Pro Free Fire Esports Tournament Arena
          </p>
        </div>
        <div className="w-40 h-1 rounded-full bg-white/10 overflow-hidden mt-2">
          <div className="h-full bg-gradient-to-r from-orange-500 to-red-500 animate-pulse w-2/3 rounded-full" />
        </div>
      </div>
    </div>
  );
}
