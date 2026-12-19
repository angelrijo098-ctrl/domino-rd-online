import React, { useState } from 'react';
import { X, Lock, Globe } from 'lucide-react';
import { GameMode, TargetScore } from '../shared/dominoTypes.ts';

interface CreateRoomModalProps {
  open: boolean;
  onClose: () => void;
  defaultIsPrivate?: boolean;
  availableCoins: number;
  isSignedIn: boolean;
  onCreate: (params: {
    name: string;
    mode: GameMode;
    targetScore: TargetScore;
    stakeCoins: number;
    isPrivate: boolean;
  }) => void;
}

const STAKES = [0, 50, 100, 250];

export const CreateRoomModal: React.FC<CreateRoomModalProps> = ({
  open,
  onClose,
  defaultIsPrivate = false,
  availableCoins,
  isSignedIn,
  onCreate,
}) => {
  const [name, setName] = useState('');
  const [mode, setMode] = useState<GameMode>('2p');
  const [targetScore, setTargetScore] = useState<TargetScore>(200);
  const [stakeCoins, setStakeCoins] = useState<number>(0);
  const [isPrivate, setIsPrivate] = useState<boolean>(defaultIsPrivate);

  React.useEffect(() => {
    setIsPrivate(defaultIsPrivate);
    if (!isSignedIn || stakeCoins > availableCoins) {
      setStakeCoins(0);
    }
  }, [defaultIsPrivate, open, isSignedIn, availableCoins, stakeCoins]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onCreate({
      name: name.trim(),
      mode,
      targetScore,
      stakeCoins: isSignedIn ? stakeCoins : 0,
      isPrivate,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-[#092e1f] border border-[#d4a948]/40 rounded-xl shadow-2xl overflow-hidden animate-subtle-rise">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#f8f5ec]/10">
          <h2 className="font-display text-2xl font-bold text-[#f8f5ec]">
            Crear mesa
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-lg flex items-center justify-center text-[#f8f5ec]/70 hover:text-[#f8f5ec] hover:bg-[#f8f5ec]/10 cursor-pointer"
            aria-label="Cerrar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          <div>
            <label className="block text-xs font-medium text-[#f8f5ec]/80 mb-1.5">
              Nombre de la mesa (opcional)
            </label>
            <input
              type="text"
              maxLength={32}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ej. El Parque de Santiago"
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#061f15] border border-[#f8f5ec]/20 text-sm text-[#f8f5ec] placeholder:text-[#f8f5ec]/40 focus:outline-none focus:border-[#d4a948]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#f8f5ec]/80 mb-2">
              Modalidad
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setMode('2p')}
                className={`py-2.5 px-3 rounded-lg border text-sm font-medium transition-colors cursor-pointer ${
                  mode === '2p'
                    ? 'bg-[#d4a948] text-[#061f15] border-[#d4a948]'
                    : 'bg-[#061f15] text-[#f8f5ec]/85 border-[#f8f5ec]/15 hover:border-[#d4a948]/50'
                }`}
              >
                2 jugadores
              </button>
              <button
                type="button"
                onClick={() => setMode('4p')}
                className={`py-2.5 px-3 rounded-lg border text-sm font-medium transition-colors cursor-pointer ${
                  mode === '4p'
                    ? 'bg-[#d4a948] text-[#061f15] border-[#d4a948]'
                    : 'bg-[#061f15] text-[#f8f5ec]/85 border-[#f8f5ec]/15 hover:border-[#d4a948]/50'
                }`}
              >
                4 jugadores (Parejas)
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#f8f5ec]/80 mb-2">
              Puntaje para ganar
            </label>
            <div className="grid grid-cols-2 gap-2">
              {([100, 200] as TargetScore[]).map((pts) => (
                <button
                  key={pts}
                  type="button"
                  onClick={() => setTargetScore(pts)}
                  className={`py-2.5 px-3 rounded-lg border text-sm font-medium transition-colors tabular-nums cursor-pointer ${
                    targetScore === pts
                      ? 'bg-[#d4a948] text-[#061f15] border-[#d4a948]'
                      : 'bg-[#061f15] text-[#f8f5ec]/85 border-[#f8f5ec]/15 hover:border-[#d4a948]/50'
                  }`}
                >
                  {pts === 200 ? '200 pts · Clásico' : '100 pts · Rápida'}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#f8f5ec]/80 mb-2">
              Apuesta en monedas virtuales
            </label>
            <div className="grid grid-cols-4 gap-2">
              {STAKES.map((amount) => {
                const disabled = !isSignedIn && amount > 0 || (isSignedIn && amount > availableCoins);
                return (
                  <button
                    key={amount}
                    type="button"
                    disabled={disabled}
                    onClick={() => setStakeCoins(amount)}
                    className={`py-2 px-2 rounded-lg border text-xs font-semibold tabular-nums transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                      stakeCoins === amount
                        ? 'bg-[#d4a948] text-[#061f15] border-[#d4a948]'
                        : 'bg-[#061f15] text-[#f8f5ec]/85 border-[#f8f5ec]/15 hover:border-[#d4a948]/50'
                    }`}
                  >
                    {amount === 0 ? 'Gratis' : `${amount}`}
                  </button>
                );
              })}
            </div>
            {!isSignedIn && (
              <p className="text-[11px] text-[#f8f5ec]/55 mt-1.5">
                Inicia sesión con tu cuenta para apostar y acumular monedas.
              </p>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-[#f8f5ec]/80 mb-2">
              Privacidad
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setIsPrivate(false)}
                className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg border text-sm font-medium transition-colors cursor-pointer ${
                  !isPrivate
                    ? 'bg-[#f8f5ec] text-[#061f15] border-[#f8f5ec]'
                    : 'bg-[#061f15] text-[#f8f5ec]/85 border-[#f8f5ec]/15'
                }`}
              >
                <Globe className="w-4 h-4" />
                <span>Pública</span>
              </button>
              <button
                type="button"
                onClick={() => setIsPrivate(true)}
                className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg border text-sm font-medium transition-colors cursor-pointer ${
                  isPrivate
                    ? 'bg-[#f8f5ec] text-[#061f15] border-[#f8f5ec]'
                    : 'bg-[#061f15] text-[#f8f5ec]/85 border-[#f8f5ec]/15'
                }`}
              >
                <Lock className="w-4 h-4" />
                <span>Privada</span>
              </button>
            </div>
          </div>

          <button
            type="submit"
            className="w-full py-3 rounded-lg bg-[#d4a948] text-[#061f15] font-semibold text-sm hover:bg-[#e6c26e] transition-colors cursor-pointer"
          >
            Abrir mesa online
          </button>
        </form>
      </div>
    </div>
  );
};
