import React from 'react';
import { TileStyleId } from '../shared/tableThemes.ts';

const PIP_POSITIONS: Record<number, [number, number][]> = {
  0: [],
  1: [[50, 50]],
  2: [
    [24, 24],
    [76, 76],
  ],
  3: [
    [24, 24],
    [50, 50],
    [76, 76],
  ],
  4: [
    [24, 24],
    [76, 24],
    [24, 76],
    [76, 76],
  ],
  5: [
    [24, 24],
    [76, 24],
    [50, 50],
    [24, 76],
    [76, 76],
  ],
  6: [
    [24, 20],
    [76, 20],
    [24, 50],
    [76, 50],
    [24, 80],
    [76, 80],
  ],
};

function PipFace({
  value,
  pipColor,
  className = '',
}: {
  value: number;
  pipColor: string;
  className?: string;
}) {
  const pips = PIP_POSITIONS[value] ?? [];
  return (
    <svg viewBox="0 0 100 100" className={`w-full h-full ${className}`} aria-hidden="true">
      {pips.map(([cx, cy], idx) => (
        <circle key={idx} cx={cx} cy={cy} r={11.5} fill={pipColor} />
      ))}
    </svg>
  );
}

export interface DominoTileViewProps {
  a: number;
  b: number;
  orientation?: 'vertical' | 'horizontal';
  size?: 'xs' | 'sm' | 'md' | 'lg';
  tileStyle?: TileStyleId;
  faceDown?: boolean;
  playable?: boolean;
  dimmed?: boolean;
  selected?: boolean;
  highlightGold?: boolean;
  onClick?: () => void;
  className?: string;
  animateIn?: boolean;
}

const SIZE_CLASSES: Record<
  'xs' | 'sm' | 'md' | 'lg',
  { v: string; h: string; pad: string; pin: string }
> = {
  xs: { v: 'w-6 h-12', h: 'w-12 h-6', pad: 'p-[2px]', pin: 'w-1 h-1' },
  sm: { v: 'w-8 h-16', h: 'w-16 h-8', pad: 'p-[3px]', pin: 'w-1.5 h-1.5' },
  md: { v: 'w-11 h-22 sm:w-12 sm:h-24', h: 'w-20 h-10 sm:w-22 sm:h-11', pad: 'p-1', pin: 'w-1.5 h-1.5' },
  lg: { v: 'w-13 h-26 sm:w-14 sm:h-28', h: 'w-24 h-12 sm:w-28 sm:h-14', pad: 'p-1.5', pin: 'w-2 h-2' },
};

const TILE_THEME_STYLES: Record<
  TileStyleId,
  { surface: string; pip: string; divider: string; border: string }
> = {
  marfil: {
    surface: 'domino-ivory',
    pip: '#141414',
    divider: 'bg-[#2a241b]/80',
    border: 'border-[#bfb393]',
  },
  perla: {
    surface:
      'bg-gradient-to-br from-white via-[#f3f6fb] to-[#dbe4f0] shadow-[0_3px_0_#a6b5cc,0_5px_12px_rgba(0,0,0,0.42)]',
    pip: '#0f2957',
    divider: 'bg-[#0f2957]/75',
    border: 'border-[#b8c6db]',
  },
  obsidiana: {
    surface:
      'bg-gradient-to-br from-[#2d3138] via-[#181a1f] to-[#0b0d10] shadow-[0_3px_0_#040507,0_6px_14px_rgba(0,0,0,0.62)]',
    pip: '#f4d06f',
    divider: 'bg-[#d4a948]/80',
    border: 'border-[#a67f28]/80',
  },
};

export const DominoTileView: React.FC<DominoTileViewProps> = ({
  a,
  b,
  orientation = 'vertical',
  size = 'md',
  tileStyle = 'marfil',
  faceDown = false,
  playable = false,
  dimmed = false,
  selected = false,
  highlightGold = false,
  onClick,
  className = '',
  animateIn = false,
}) => {
  const s = SIZE_CLASSES[size];
  const dims = orientation === 'vertical' ? s.v : s.h;

  if (faceDown) {
    return (
      <div
        className={`${dims} rounded-[5px] domino-back border border-[#d4a948]/35 flex items-center justify-center select-none shrink-0 ${className}`}
        aria-label="Ficha boca abajo"
      >
        <div className="w-[62%] h-[62%] rounded-[2px] border border-[#d4a948]/25 flex items-center justify-center">
          <div className="w-1.5 h-1.5 rounded-full bg-[#d4a948]/45" />
        </div>
      </div>
    );
  }

  const ts = TILE_THEME_STYLES[tileStyle] ?? TILE_THEME_STYLES.marfil;
  const interactive = Boolean(onClick);
  const Tag = interactive ? 'button' : 'div';

  return (
    <Tag
      type={interactive ? 'button' : undefined}
      onClick={onClick}
      aria-label={`Ficha ${a} - ${b}`}
      className={[
        dims,
        s.pad,
        'relative rounded-[6px] border flex shrink-0 select-none transition-transform duration-150',
        ts.surface,
        orientation === 'vertical' ? 'flex-col' : 'flex-row',
        selected
          ? 'domino-ivory-selected -translate-y-2.5 border-[#e6c26e]'
          : highlightGold
            ? 'border-[#d4a948] ring-2 ring-[#d4a948]/60'
            : playable
              ? 'domino-ivory-playable border-[#d4a948]/80 hover:-translate-y-1.5 cursor-pointer'
              : ts.border,
        dimmed ? 'opacity-55' : 'opacity-100',
        interactive ? 'focus:outline-none focus-visible:ring-2 focus-visible:ring-[#e6c26e]' : '',
        animateIn ? 'animate-tile-place' : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <div className="flex-1 flex items-center justify-center min-w-0 min-h-0">
        <PipFace value={a} pipColor={ts.pip} />
      </div>

      {/* Divider line with classic Dominican brass center pin */}
      <div
        className={
          orientation === 'vertical'
            ? `w-full h-[1.5px] ${ts.divider} my-[1px] relative flex items-center justify-center shrink-0`
            : `h-full w-[1.5px] ${ts.divider} mx-[1px] relative flex items-center justify-center shrink-0`
        }
      >
        <span
          className={`${s.pin} rounded-full bg-gradient-to-br from-[#f2d68a] via-[#d4a948] to-[#8f6a1e] border border-[#6e5012] absolute`}
        />
      </div>

      <div className="flex-1 flex items-center justify-center min-w-0 min-h-0">
        <PipFace value={b} pipColor={ts.pip} />
      </div>
    </Tag>
  );
};
