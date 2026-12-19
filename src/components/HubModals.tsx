import React, { useState } from 'react';
import {
  X,
  Gift,
  Coins,
  Gem,
  ArrowRightLeft,
  Volume2,
  VolumeX,
  HelpCircle,
  Dices,
} from 'lucide-react';
import {
  GameMode,
  getLevelInfo,
  TargetScore,
  UserProfile,
} from '../shared/dominoTypes.ts';

interface OverlayShellProps {
  open: boolean;
  title: string;
  onClose: () => void;
  maxWidth?: string;
  children: React.ReactNode;
}

export const HubOverlayModal: React.FC<OverlayShellProps> = ({
  open,
  title,
  onClose,
  maxWidth = 'max-w-5xl',
  children,
}) => {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-40 bg-black/72 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6"
      onClick={onClose}
    >
      <div
        className={`w-full ${maxWidth} max-h-[90vh] flex flex-col bg-[#082218]/98 border-[1.5px] border-[#d4a948]/55 rounded-2xl shadow-2xl overflow-hidden animate-subtle-rise`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="shrink-0 h-14 px-5 border-b border-[#f8f5ec]/12 flex items-center justify-between bg-[#061a12]">
          <h2 className="font-display text-2xl font-bold text-[#e6c26e] truncate">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-lg flex items-center justify-center text-[#f8f5ec]/80 hover:text-[#f8f5ec] hover:bg-[#f8f5ec]/10 cursor-pointer shrink-0"
            aria-label="Cerrar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-5 sm:p-6">{children}</div>
      </div>
    </div>
  );
};

interface RewardsModalProps {
  open: boolean;
  onClose: () => void;
  profile: UserProfile | null;
  isSignedIn: boolean;
  emailVerified: boolean;
  onClaimDaily: () => Promise<void>;
  onExchangeDiamonds: () => Promise<void>;
  onOpenWheel?: () => void;
  onOpenShop?: () => void;
  onPromptLogin: () => void;
}

export const RewardsModal: React.FC<RewardsModalProps> = ({
  open,
  onClose,
  profile,
  isSignedIn,
  emailVerified,
  onClaimDaily,
  onExchangeDiamonds,
  onOpenWheel,
  onOpenShop,
  onPromptLogin,
}) => {
  if (!open) return null;

  const today = new Date().toISOString().slice(0, 10);
  const canClaim = Boolean(profile && emailVerified && profile.lastDailyClaimDate !== today);
  const canExchange = Boolean(profile && emailVerified && profile.diamonds >= 5);
  const levelInfo = getLevelInfo(profile?.xp ?? 0);

  return (
    <HubOverlayModal open={open} title="Recompensas" onClose={onClose} maxWidth="max-w-lg">
      {!isSignedIn || !profile ? (
        <div className="text-center py-6 space-y-4">
          <Gift className="w-11 h-11 text-[#e6c26e] mx-auto" />
          <p className="text-sm text-[#f8f5ec]/80">
            Inicia sesión para reclamar tus 350 monedas diarias, ganar XP y subir de nivel.
          </p>
          <div className="flex flex-wrap justify-center gap-2.5">
            {onOpenWheel && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenWheel();
                }}
                className="px-5 py-2.5 rounded-lg hub-cta-purple text-white font-bold text-sm cursor-pointer"
              >
                Girar Ruleta
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                onClose();
                onPromptLogin();
              }}
              className="px-6 py-2.5 rounded-lg bg-[#d4a948] text-[#061f15] font-bold text-sm hover:bg-[#e6c26e] cursor-pointer"
            >
              Iniciar sesión
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="p-4 rounded-xl bg-[#061f15] border border-[#d4a948]/35 flex items-center justify-between">
              <div>
                <div className="text-xs text-[#f8f5ec]/65">Monedas</div>
                <div className="text-2xl font-bold text-[#e6c26e] tabular-nums">
                  {profile.coins.toLocaleString()}
                </div>
              </div>
              <Coins className="w-6 h-6 text-[#d4a948]" />
            </div>
            <div className="p-4 rounded-xl bg-[#061f15] border border-[#93c5fd]/35 flex items-center justify-between">
              <div>
                <div className="text-xs text-[#f8f5ec]/65">Diamantes</div>
                <div className="text-2xl font-bold text-[#93c5fd] tabular-nums">
                  {profile.diamonds.toLocaleString()}
                </div>
              </div>
              <Gem className="w-6 h-6 text-[#93c5fd]" />
            </div>
          </div>

          <div className="p-4 rounded-xl bg-[#061f15] border border-[#f8f5ec]/15 space-y-2">
            <div className="flex items-center justify-between text-xs tabular-nums">
              <span className="font-semibold text-[#f8f5ec]">
                Nivel {levelInfo.level} · {levelInfo.title}
              </span>
              <span className="text-[#e6c26e]">
                {levelInfo.currentXp} / {levelInfo.nextLevelXp} XP
              </span>
            </div>
            <div className="h-2.5 rounded-full bg-[#f8f5ec]/12 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#a67f28] to-[#ffd23f]"
                style={{ width: `${levelInfo.progressPct}%` }}
              />
            </div>
          </div>

          {onOpenWheel && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenWheel();
              }}
              className="w-full p-4 rounded-xl hub-cta-purple hub-cta-press text-white flex items-center justify-between cursor-pointer"
            >
              <div className="text-left">
                <div className="text-sm font-bold">Ruleta de Premios</div>
                <div className="text-xs text-white/90">
                  Gira gratis hoy y gana monedas virtuales
                </div>
              </div>
              <Dices className="w-6 h-6 shrink-0" />
            </button>
          )}

          {onOpenShop && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenShop();
              }}
              className="w-full p-4 rounded-xl hub-cta-blue hub-cta-press text-white flex items-center justify-between cursor-pointer"
            >
              <div className="text-left">
                <div className="text-sm font-bold">Tienda de Diamantes</div>
                <div className="text-xs text-white/90">
                  Compra diamantes con dinero real (USD)
                </div>
              </div>
              <Gem className="w-6 h-6 shrink-0" />
            </button>
          )}

          <button
            type="button"
            disabled={!canClaim}
            onClick={onClaimDaily}
            className="w-full p-4 rounded-xl hub-cta-green hub-cta-press text-white flex items-center justify-between cursor-pointer disabled:opacity-45 disabled:pointer-events-none"
          >
            <div className="text-left">
              <div className="text-sm font-bold">Bono Diario</div>
              <div className="text-xs text-white/90">
                {canClaim ? 'Reclama +350 monedas virtuales' : 'Ya reclamaste tu bono de hoy'}
              </div>
            </div>
            <Gift className="w-6 h-6 shrink-0" />
          </button>

          <button
            type="button"
            disabled={!canExchange}
            onClick={onExchangeDiamonds}
            className="w-full p-4 rounded-xl hub-cta-gold hub-cta-press text-[#2b1700] flex items-center justify-between cursor-pointer disabled:opacity-45 disabled:pointer-events-none"
          >
            <div className="text-left">
              <div className="text-sm font-bold">Canjear Diamantes</div>
              <div className="text-xs font-semibold opacity-85">
                5 diamantes → 500 monedas virtuales
              </div>
            </div>
            <ArrowRightLeft className="w-5 h-5 shrink-0" />
          </button>
        </div>
      )}
    </HubOverlayModal>
  );
};

interface HelpModalProps {
  open: boolean;
  onClose: () => void;
}

export const HelpModal: React.FC<HelpModalProps> = ({ open, onClose }) => {
  if (!open) return null;
  const rules = [
    ['Salida inicial', 'En la primera ronda sale quien tenga el Doble Seis (6-6). En las siguientes, sale el ganador de la ronda anterior.'],
    ['2 jugadores', 'Se reparten 7 fichas a cada jugador y 14 quedan en el pozo. Si no puedes jugar, robas del pozo hasta tener una ficha válida.'],
    ['4 jugadores (Parejas)', 'Todos reciben 7 fichas (compañeros sentados frente a frente). Si no puedes jugar, debes decir Paso.'],
    ['Dominó y Capicúa', 'Quien se quede sin fichas gana la ronda y suma los tantos rivales. Si cierras con ficha que encaja en ambos extremos: +30 bonus de Capicúa.'],
    ['Tranque', 'Si nadie puede jugar, gana quien (o la pareja que) tenga menos tantos acumulados en sus manos.'],
    ['Meta y recompensas', 'Partidas a 100 o 200 puntos. Ganas puntos de ranking, monedas, diamantes y experiencia (XP) para subir de nivel.'],
  ];
  return (
    <HubOverlayModal open={open} title="Reglas del Dominó RD" onClose={onClose} maxWidth="max-w-xl">
      <div className="space-y-3">
        {rules.map(([title, desc]) => (
          <div
            key={title}
            className="p-3.5 rounded-xl bg-[#061f15] border border-[#f8f5ec]/12"
          >
            <div className="text-sm font-bold text-[#e6c26e] flex items-center gap-2 mb-1">
              <HelpCircle className="w-4 h-4 shrink-0" />
              <span>{title}</span>
            </div>
            <p className="text-xs leading-relaxed text-[#f8f5ec]/80">{desc}</p>
          </div>
        ))}
      </div>
    </HubOverlayModal>
  );
};

interface LocalGameModalProps {
  open: boolean;
  onClose: () => void;
  onStart: (mode: GameMode, targetScore: TargetScore) => void;
}

export const LocalGameModal: React.FC<LocalGameModalProps> = ({ open, onClose, onStart }) => {
  const [mode, setMode] = useState<GameMode>('2p');
  const [targetScore, setTargetScore] = useState<TargetScore>(100);

  if (!open) return null;
  return (
    <HubOverlayModal open={open} title="Juego Local" onClose={onClose} maxWidth="max-w-md">
      <div className="space-y-5">
        <p className="text-sm text-[#f8f5ec]/80">
          Practica al instante contra bots inteligentes sin esperar jugadores en línea.
        </p>

        <div>
          <div className="text-xs font-semibold text-[#f8f5ec]/80 mb-2">Modalidad</div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setMode('2p')}
              className={`py-2.5 rounded-lg border text-sm font-semibold cursor-pointer ${
                mode === '2p'
                  ? 'bg-[#d4a948] text-[#061f15] border-[#d4a948]'
                  : 'bg-[#061f15] text-[#f8f5ec] border-[#f8f5ec]/20'
              }`}
            >
              2 jugadores
            </button>
            <button
              type="button"
              onClick={() => setMode('4p')}
              className={`py-2.5 rounded-lg border text-sm font-semibold cursor-pointer ${
                mode === '4p'
                  ? 'bg-[#d4a948] text-[#061f15] border-[#d4a948]'
                  : 'bg-[#061f15] text-[#f8f5ec] border-[#f8f5ec]/20'
              }`}
            >
              4 jugadores
            </button>
          </div>
        </div>

        <div>
          <div className="text-xs font-semibold text-[#f8f5ec]/80 mb-2">Puntaje meta</div>
          <div className="grid grid-cols-2 gap-2">
            {([100, 200] as TargetScore[]).map((pts) => (
              <button
                key={pts}
                type="button"
                onClick={() => setTargetScore(pts)}
                className={`py-2.5 rounded-lg border text-sm font-semibold tabular-nums cursor-pointer ${
                  targetScore === pts
                    ? 'bg-[#d4a948] text-[#061f15] border-[#d4a948]'
                    : 'bg-[#061f15] text-[#f8f5ec] border-[#f8f5ec]/20'
                }`}
              >
                {pts} puntos
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            onStart(mode, targetScore);
            onClose();
          }}
          className="w-full py-3.5 rounded-xl hub-cta-gold hub-cta-press text-[#2b1700] font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
        >
          <Dices className="w-5 h-5" />
          <span>Comenzar partida local</span>
        </button>
      </div>
    </HubOverlayModal>
  );
};

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onOpenProfile: () => void;
  isSignedIn: boolean;
  onLogout: () => void;
  onLogin: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  onClose,
  soundEnabled,
  onToggleSound,
  onOpenProfile,
  isSignedIn,
  onLogout,
  onLogin,
}) => {
  if (!open) return null;
  return (
    <HubOverlayModal open={open} title="Ajustes" onClose={onClose} maxWidth="max-w-sm">
      <div className="space-y-3">
        <button
          type="button"
          onClick={onToggleSound}
          className="w-full p-3.5 rounded-xl bg-[#061f15] border border-[#f8f5ec]/15 flex items-center justify-between text-sm text-[#f8f5ec] cursor-pointer"
        >
          <span>Sonidos de fichas y mesa</span>
          {soundEnabled ? (
            <span className="inline-flex items-center gap-1.5 text-[#e6c26e] font-semibold">
              <Volume2 className="w-4 h-4" /> Activo
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-[#f8f5ec]/55">
              <VolumeX className="w-4 h-4" /> Silencio
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => {
            onClose();
            onOpenProfile();
          }}
          className="w-full p-3.5 rounded-xl bg-[#061f15] border border-[#f8f5ec]/15 text-left text-sm font-medium text-[#f8f5ec] hover:border-[#d4a948]/50 cursor-pointer"
        >
          Editar perfil y avatar
        </button>

        {isSignedIn ? (
          <button
            type="button"
            onClick={() => {
              onClose();
              onLogout();
            }}
            className="w-full p-3.5 rounded-xl bg-[#7f1d1d]/35 border border-[#f87171]/40 text-sm font-semibold text-[#ffd7cf] cursor-pointer"
          >
            Cerrar sesión
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              onClose();
              onLogin();
            }}
            className="w-full p-3.5 rounded-xl bg-[#d4a948] text-[#061f15] text-sm font-bold cursor-pointer"
          >
            Iniciar sesión
          </button>
        )}
      </div>
    </HubOverlayModal>
  );
};
