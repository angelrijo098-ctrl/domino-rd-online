import React from 'react';
import { DominoTileView } from './DominoTileView.tsx';

export const DominicanFlagSvg: React.FC<{ className?: string }> = ({ className = 'w-8 h-5' }) => (
  <svg viewBox="0 0 90 60" className={className} aria-label="Bandera de República Dominicana">
    <rect width="90" height="60" rx="4" fill="#ffffff" />
    {/* Top-left blue */}
    <rect x="0" y="0" width="39" height="24" rx="2" fill="#002D62" />
    {/* Top-right red */}
    <rect x="51" y="0" width="39" height="24" rx="2" fill="#CE1126" />
    {/* Bottom-left red */}
    <rect x="0" y="36" width="39" height="24" rx="2" fill="#CE1126" />
    {/* Bottom-right blue */}
    <rect x="51" y="36" width="39" height="24" rx="2" fill="#002D62" />
    {/* Small central emblem */}
    <circle cx="45" cy="30" r="6" fill="#1e6f3d" />
    <path d="M41 26h8v4a4 4 0 0 1-8 0z" fill="#ffffff" stroke="#d4a948" strokeWidth="1" />
    <rect x="42" y="26" width="2.8" height="2.5" fill="#002D62" />
    <rect x="45.2" y="26" width="2.8" height="2.5" fill="#CE1126" />
    <rect x="42" y="28.8" width="2.8" height="2.5" fill="#CE1126" />
    <rect x="45.2" y="28.8" width="2.8" height="2.5" fill="#002D62" />
  </svg>
);

export const DominoRdLogo: React.FC = () => (
  <div className="relative flex flex-col items-center select-none">
    {/* Decorative flanking ivory domino tiles */}
    <div className="hidden sm:block absolute left-2 md:left-6 top-11 -rotate-12 opacity-95 drop-shadow-[0_10px_18px_rgba(0,0,0,0.55)] pointer-events-none">
      <DominoTileView a={3} b={4} orientation="vertical" size="md" />
    </div>
    <div className="hidden sm:block absolute right-2 md:right-6 top-12 rotate-12 opacity-95 drop-shadow-[0_10px_18px_rgba(0,0,0,0.55)] pointer-events-none">
      <DominoTileView a={5} b={6} orientation="vertical" size="md" />
    </div>

    {/* Gold Crown */}
    <svg
      viewBox="0 0 120 62"
      className="w-16 sm:w-22 h-auto -mb-2.5 sm:-mb-3.5 -rotate-6 -translate-x-10 sm:-translate-x-16 drop-shadow-[0_5px_10px_rgba(0,0,0,0.5)]"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="crownGold" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fff09c" />
          <stop offset="50%" stopColor="#f2b705" />
          <stop offset="100%" stopColor="#a66b00" />
        </linearGradient>
      </defs>
      <path
        d="M12 52 L6 16 L34 33 L60 8 L86 33 L114 16 L108 52 Z"
        fill="url(#crownGold)"
        stroke="#5e3a00"
        strokeWidth="3.5"
        strokeLinejoin="round"
      />
      <circle cx="6" cy="14" r="5" fill="#fff09c" stroke="#5e3a00" strokeWidth="2.5" />
      <circle cx="60" cy="7" r="5.5" fill="#fff09c" stroke="#5e3a00" strokeWidth="2.5" />
      <circle cx="114" cy="14" r="5" fill="#fff09c" stroke="#5e3a00" strokeWidth="2.5" />
      <rect x="14" y="47" width="92" height="8" rx="3" fill="#b87800" stroke="#5e3a00" strokeWidth="2.5" />
    </svg>

    {/* DOMINÓ */}
    <div
      className="relative z-10 text-5xl sm:text-7xl font-black italic tracking-tight leading-none text-white"
      style={{
        fontFamily: '"Plus Jakarta Sans", system-ui, sans-serif',
        textShadow:
          '0 3px 0 #0c1f3a, 0 6px 0 #071324, 0 10px 22px rgba(0,0,0,0.65)',
        WebkitTextStroke: '2px #0b1c36',
      }}
    >
      DOMINÓ
    </div>

    {/* RD + ONLINE with tricolor ribbon */}
    <div className="relative z-10 flex items-baseline justify-center gap-2 -mt-2 sm:-mt-3">
      {/* Tricolor swoosh behind RD */}
      <svg
        viewBox="0 0 280 56"
        className="absolute -bottom-3 -left-6 w-[250px] sm:w-[320px] h-auto -z-10 drop-shadow-[0_6px_12px_rgba(0,0,0,0.5)]"
        aria-hidden="true"
      >
        <path
          d="M12 42 Q85 10 155 26 T268 18"
          fill="none"
          stroke="#002D62"
          strokeWidth="12"
          strokeLinecap="round"
        />
        <path
          d="M18 46 Q92 16 160 30 T266 24"
          fill="none"
          stroke="#ffffff"
          strokeWidth="6"
          strokeLinecap="round"
        />
        <path
          d="M24 50 Q98 22 165 34 T262 30"
          fill="none"
          stroke="#CE1126"
          strokeWidth="10"
          strokeLinecap="round"
        />
      </svg>

      <span
        className="text-5xl sm:text-7xl font-black italic leading-none tracking-tight"
        style={{
          fontFamily: '"Plus Jakarta Sans", system-ui, sans-serif',
          color: '#CE1126',
          textShadow: '0 3px 0 #ffffff, 0 6px 0 #071324, 0 10px 18px rgba(0,0,0,0.65)',
          WebkitTextStroke: '2px #071324',
        }}
      >
        R
      </span>
      <span
        className="text-5xl sm:text-7xl font-black italic leading-none tracking-tight -ml-1.5"
        style={{
          fontFamily: '"Plus Jakarta Sans", system-ui, sans-serif',
          color: '#0b4da2',
          textShadow: '0 3px 0 #ffffff, 0 6px 0 #071324, 0 10px 18px rgba(0,0,0,0.65)',
          WebkitTextStroke: '2px #071324',
        }}
      >
        D
      </span>

      <span
        className="text-2xl sm:text-4xl font-black italic tracking-tight ml-1"
        style={{
          fontFamily: '"Plus Jakarta Sans", system-ui, sans-serif',
          background: 'linear-gradient(180deg, #fff5a8 0%, #ffbe18 60%, #c97f00 100%)',
          WebkitBackgroundClip: 'text',
          WebkitTextFillColor: 'transparent',
          filter: 'drop-shadow(0 3px 0 #4d2e00) drop-shadow(0 6px 12px rgba(0,0,0,0.65))',
        }}
      >
        ONLINE
      </span>
    </div>

    {/* Tagline */}
    <p
      className="mt-4 sm:mt-5 text-sm sm:text-lg italic font-semibold text-[#f8f5ec] tracking-wide"
      style={{ textShadow: '0 2px 8px rgba(0,0,0,0.8)' }}
    >
      Juega, Conecta y Disfruta
    </p>
  </div>
);
