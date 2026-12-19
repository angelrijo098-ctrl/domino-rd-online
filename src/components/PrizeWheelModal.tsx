import React, { useMemo, useRef, useState } from 'react';
import { Gift, Gem, Coins, Sparkles, Ticket } from 'lucide-react';
import { UserProfile } from '../shared/dominoTypes.ts';
import { soundEngine } from '../services/sound.ts';
import { HubOverlayModal } from './HubModals.tsx';

interface WheelSlice {
  id: number;
  label: string;
  sub: string;
  color: string;
  textColor: string;
  coins: number;
  diamonds: number;
}

const WHEEL_SLICES: WheelSlice[] = [
  { id: 0, label: '50', sub: 'Monedas', color: '#0f5132', textColor: '#f8f5ec', coins: 50, diamonds: 0 },
  { id: 1, label: '200', sub: 'Monedas', color: '#0d47a1', textColor: '#e0f2fe', coins: 200, diamonds: 0 },
  { id: 2, label: '150', sub: 'Monedas', color: '#b45309', textColor: '#fef3c7', coins: 150, diamonds: 0 },
  { id: 3, label: '75', sub: 'Monedas', color: '#6b21a8', textColor: '#f3e8ff', coins: 75, diamonds: 0 },
  { id: 4, label: '100', sub: 'Monedas', color: '#14532d', textColor: '#f8f5ec', coins: 100, diamonds: 0 },
  { id: 5, label: '300', sub: 'Monedas', color: '#991b1b', textColor: '#fee2e2', coins: 300, diamonds: 0 },
  { id: 6, label: '400', sub: 'Monedas', color: '#1e3a8a', textColor: '#dbeafe', coins: 400, diamonds: 0 },
  { id: 7, label: '500', sub: 'Jackpot', color: '#d4a948', textColor: '#231600', coins: 500, diamonds: 0 },
];

const SLICE_ANGLE = 360 / WHEEL_SLICES.length;
const SPIN_STORAGE_KEY = 'domino_rd_last_free_spin';

function getTodayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

interface PrizeWheelModalProps {
  open: boolean;
  onClose: () => void;
  profile: UserProfile | null;
  isSignedIn: boolean;
  emailVerified: boolean;
  wheelTickets?: number;
  onUseTicket?: () => Promise<boolean>;
  onClaimReward: (coinsGain: number, diamondsDelta: number, label: string) => Promise<void>;
  onOpenShop?: () => void;
  onPromptLogin: () => void;
}

export const PrizeWheelModal: React.FC<PrizeWheelModalProps> = ({
  open,
  onClose,
  profile,
  isSignedIn,
  emailVerified,
  wheelTickets = 0,
  onUseTicket,
  onClaimReward,
  onOpenShop,
  onPromptLogin,
}) => {
  const [rotation, setRotation] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [wonSlice, setWonSlice] = useState<WheelSlice | null>(null);
  const [lastFreeSpin, setLastFreeSpin] = useState(() => {
    try {
      return localStorage.getItem(SPIN_STORAGE_KEY) ?? '';
    } catch {
      return '';
    }
  });
  const tickTimerRef = useRef<number | null>(null);

  const today = getTodayKey();
  const hasFreeSpin = lastFreeSpin !== today;
  const canExtraSpin = Boolean(profile && emailVerified && profile.diamonds >= 3);

  const wedgePaths = useMemo(() => {
    const r = 135;
    const cx = 150;
    const cy = 150;
    return WHEEL_SLICES.map((slice, idx) => {
      const startDeg = idx * SLICE_ANGLE - 90;
      const endDeg = startDeg + SLICE_ANGLE;
      const startRad = (startDeg * Math.PI) / 180;
      const endRad = (endDeg * Math.PI) / 180;
      const x1 = cx + r * Math.cos(startRad);
      const y1 = cy + r * Math.sin(startRad);
      const x2 = cx + r * Math.cos(endRad);
      const y2 = cy + r * Math.sin(endRad);
      const midRad = (((startDeg + endDeg) / 2) * Math.PI) / 180;
      const tx = cx + 88 * Math.cos(midRad);
      const ty = cy + 88 * Math.sin(midRad);
      const textDeg = (startDeg + endDeg) / 2 + 90;
      return {
        slice,
        d: `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 0 1 ${x2} ${y2} Z`,
        tx,
        ty,
        textDeg,
      };
    });
  }, []);

  if (!open) return null;

  const triggerSpin = async (mode: 'free' | 'ticket' | 'diamonds') => {
    if (spinning) return;
    if (mode === 'diamonds' && !canExtraSpin) return;
    if (mode === 'free' && !hasFreeSpin) return;
    if (mode === 'ticket') {
      if (!onUseTicket || wheelTickets <= 0) return;
      const ok = await onUseTicket();
      if (!ok) return;
    }

    setWonSlice(null);
    setSpinning(true);

    const chosenIndex = Math.floor(Math.random() * WHEEL_SLICES.length);
    const slice = WHEEL_SLICES[chosenIndex];
    // Align chosen slice center directly under the top pointer (0 deg)
    const sliceCenterFromTop = chosenIndex * SLICE_ANGLE + SLICE_ANGLE / 2;
    const jitter = (Math.random() - 0.5) * (SLICE_ANGLE * 0.45);
    const currentMod = ((rotation % 360) + 360) % 360;
    const targetMod = (360 - sliceCenterFromTop + jitter + 360) % 360;
    const deltaMod = (targetMod - currentMod + 360) % 360;
    const nextRotation = rotation + 360 * 6 + deltaMod;
    setRotation(nextRotation);

    // Tick audio pulse decelerating smoothly
    let elapsed = 0;
    const playTickLoop = (delay: number) => {
      if (elapsed >= 3850) return;
      soundEngine.playWheelTick();
      elapsed += delay;
      tickTimerRef.current = window.setTimeout(() => playTickLoop(Math.min(340, delay * 1.12)), delay);
    };
    playTickLoop(65);

    window.setTimeout(async () => {
      if (tickTimerRef.current !== null) {
        window.clearTimeout(tickTimerRef.current);
        tickTimerRef.current = null;
      }
      setSpinning(false);
      setWonSlice(slice);
      soundEngine.playWinFanfare();

      if (mode === 'free') {
        setLastFreeSpin(today);
        try {
          localStorage.setItem(SPIN_STORAGE_KEY, today);
        } catch {
          // Ignore
        }
      }

      if (profile && emailVerified) {
        const diamondsDelta = slice.diamonds - (mode === 'diamonds' ? 3 : 0);
        await onClaimReward(
          slice.coins,
          diamondsDelta,
          slice.coins > 0 ? `+${slice.coins} monedas` : `+${slice.diamonds} diamantes`
        );
      }
    }, 4200);
  };

  return (
    <HubOverlayModal open={open} title="Ruleta de Premios" onClose={onClose} maxWidth="max-w-lg">
      <div className="flex flex-col items-center gap-5">
        {profile && (
          <div className="w-full grid grid-cols-3 gap-2 text-xs tabular-nums">
            <div className="px-3 py-2.5 rounded-xl bg-[#061f15] border border-[#d4a948]/30 flex flex-col items-center">
              <span className="text-[#f8f5ec]/70 flex items-center gap-1 text-[10px]">
                <Coins className="w-3.5 h-3.5 text-[#ffd23f]" /> Monedas
              </span>
              <span className="font-bold text-[#e6c26e] text-sm">
                {profile.coins.toLocaleString()}
              </span>
            </div>
            <div className="px-3 py-2.5 rounded-xl bg-[#061f15] border border-[#60a5fa]/30 flex flex-col items-center">
              <span className="text-[#f8f5ec]/70 flex items-center gap-1 text-[10px]">
                <Gem className="w-3.5 h-3.5 text-[#60a5fa]" /> Diamantes
              </span>
              <span className="font-bold text-[#93c5fd] text-sm">
                {profile.diamonds.toLocaleString()}
              </span>
            </div>
            <div className="px-3 py-2.5 rounded-xl bg-[#061f15] border border-[#c084fc]/35 flex flex-col items-center">
              <span className="text-[#f8f5ec]/70 flex items-center gap-1 text-[10px]">
                <Ticket className="w-3.5 h-3.5 text-[#c084fc]" /> Tickets
              </span>
              <span className="font-bold text-[#d8b4fe] text-sm">
                {wheelTickets}
              </span>
            </div>
          </div>
        )}

        {/* Wheel Container */}
        <div className="relative w-72 h-72 sm:w-80 sm:h-80 flex items-center justify-center">
          {/* Top Pointer */}
          <div
            className="absolute -top-2 left-1/2 -translate-x-1/2 z-20 drop-shadow-[0_4px_8px_rgba(0,0,0,0.6)]"
            aria-hidden="true"
          >
            <svg width="32" height="30" viewBox="0 0 32 30">
              <path d="M16 28 L3 4 Q16 0 29 4 Z" fill="#ffd23f" stroke="#5e3a00" strokeWidth="2.5" />
            </svg>
          </div>

          <svg
            viewBox="0 0 300 300"
            className="w-full h-full drop-shadow-[0_10px_28px_rgba(0,0,0,0.65)]"
            style={{
              transform: `rotate(${rotation}deg)`,
              transition: spinning ? 'transform 4.2s cubic-bezier(0.12, 0.85, 0.14, 1)' : 'none',
            }}
          >
            {/* Outer gold bezel */}
            <circle cx="150" cy="150" r="146" fill="#3a2300" stroke="#ffd23f" strokeWidth="5" />
            {wedgePaths.map(({ slice, d, tx, ty, textDeg }) => (
              <g key={slice.id}>
                <path d={d} fill={slice.color} stroke="#f5d77f" strokeWidth="1.8" />
                <g transform={`translate(${tx}, ${ty}) rotate(${textDeg})`}>
                  <text
                    textAnchor="middle"
                    y="-4"
                    fill={slice.textColor}
                    fontSize="20"
                    fontWeight="800"
                  >
                    {slice.label}
                  </text>
                  <text
                    textAnchor="middle"
                    y="12"
                    fill={slice.textColor}
                    fontSize="9.5"
                    fontWeight="600"
                    opacity="0.92"
                  >
                    {slice.sub}
                  </text>
                </g>
              </g>
            ))}
            {/* Center pin */}
            <circle cx="150" cy="150" r="24" fill="#d4a948" stroke="#fff3bd" strokeWidth="3" />
            <circle cx="150" cy="150" r="11" fill="#061f15" />
          </svg>
        </div>

        {/* Won Result Banner */}
        {wonSlice && (
          <div className="w-full p-3.5 rounded-xl bg-[#d4a948]/18 border border-[#ffd23f] text-center animate-subtle-rise">
            <div className="inline-flex items-center gap-2 text-sm font-bold text-[#ffd23f]">
              <Sparkles className="w-4 h-4" />
              <span>
                ¡Ganaste {wonSlice.label} {wonSlice.sub}!
              </span>
            </div>
            {!isSignedIn && (
              <p className="text-[11px] text-[#f8f5ec]/75 mt-1">
                Inicia sesión para guardar tus premios en tu cuenta.
              </p>
            )}
          </div>
        )}

        {/* Action Buttons */}
        <div className="w-full flex flex-col sm:flex-row gap-2.5">
          {hasFreeSpin ? (
            <button
              type="button"
              disabled={spinning}
              onClick={() => triggerSpin('free')}
              className="flex-1 py-3 px-4 rounded-xl hub-cta-green hub-cta-press text-white font-bold text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <Gift className="w-4 h-4" />
              <span>{spinning ? 'Girando...' : 'Giro Gratis de Hoy'}</span>
            </button>
          ) : wheelTickets > 0 ? (
            <button
              type="button"
              disabled={spinning}
              onClick={() => triggerSpin('ticket')}
              className="flex-1 py-3 px-4 rounded-xl hub-cta-purple hub-cta-press text-white font-bold text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <Ticket className="w-4 h-4" />
              <span>{spinning ? 'Girando...' : `Usar Ticket (${wheelTickets})`}</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={spinning || !canExtraSpin}
              onClick={() => {
                if (!isSignedIn) {
                  onClose();
                  onPromptLogin();
                } else {
                  triggerSpin('diamonds');
                }
              }}
              className="flex-1 py-3 px-4 rounded-xl hub-cta-gold hub-cta-press text-[#231600] font-bold text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <Gem className="w-4 h-4" />
              <span>
                {!isSignedIn
                  ? 'Inicia sesión para girar más'
                  : spinning
                    ? 'Girando...'
                    : 'Girar otra vez (3 diamantes)'}
              </span>
            </button>
          )}
          {!hasFreeSpin && onOpenShop && !canExtraSpin && wheelTickets === 0 && isSignedIn && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenShop();
              }}
              className="py-3 px-4 rounded-xl hub-cta-blue hub-cta-press text-white font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              <Gem className="w-4 h-4" />
              <span>Comprar Diamantes</span>
            </button>
          )}
        </div>
        {!hasFreeSpin && (
          <p className="text-[11px] text-[#f8f5ec]/55 text-center">
            Ya usaste tu giro gratis de hoy. Vuelve mañana o usa 3 diamantes para un giro extra.
          </p>
        )}
      </div>
    </HubOverlayModal>
  );
};
