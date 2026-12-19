import React, { useState } from 'react';
import {
  Volume2,
  Gamepad2,
  Palette,
  User as UserIcon,
  RotateCcw,
  Check,
  Music,
  Lock,
  Crown,
  Accessibility,
  Ticket,
} from 'lucide-react';
import {
  AppSettings,
  BoardDensityPref,
  BotSpeedPref,
  DEFAULT_SETTINGS,
  HandSortPref,
  LanguageFlavorPref,
  PLAY_STYLES,
  TABLE_THEMES,
  TableShapePref,
  TILE_STYLES,
  TileSizePref,
} from '../shared/tableThemes.ts';
import { BACHATA_TRACKS } from '../services/bachataAudio.ts';
import { getCurrentUpdateState } from '../shared/seasonUpdates.ts';
import { DominoTileView } from './DominoTileView.tsx';
import { HubOverlayModal } from './HubModals.tsx';

export type SettingsTabId = 'audio' | 'juego' | 'mesas' | 'accesibilidad' | 'cuenta';

interface FullSettingsModalProps {
  open: boolean;
  onClose: () => void;
  settings: AppSettings;
  onChange: (next: AppSettings) => void;
  unlockedTables?: string[];
  onOpenRedeem?: () => void;
  onOpenProfile: () => void;
  isSignedIn: boolean;
  onLogout: () => void;
  onLogin: () => void;
  initialTab?: SettingsTabId;
}

function ToggleRow({
  label,
  desc,
  checked,
  onToggle,
}: {
  label: string;
  desc: string;
  checked: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      className="w-full p-3.5 rounded-xl bg-[#061f15] border border-[#f8f5ec]/12 hover:border-[#d4a948]/40 flex items-center justify-between gap-4 text-left transition-colors cursor-pointer"
    >
      <div className="min-w-0">
        <div className="text-sm font-semibold text-[#f8f5ec]">{label}</div>
        <div className="text-xs text-[#f8f5ec]/60">{desc}</div>
      </div>
      <div
        className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 ${
          checked ? 'bg-[#d4a948]' : 'bg-[#f8f5ec]/20'
        }`}
      >
        <div
          className={`w-5 h-5 rounded-full bg-white shadow transition-transform ${
            checked ? 'translate-x-5' : 'translate-x-0'
          }`}
        />
      </div>
    </button>
  );
}

export const FullSettingsModal: React.FC<FullSettingsModalProps> = ({
  open,
  onClose,
  settings,
  onChange,
  unlockedTables = [],
  onOpenRedeem,
  onOpenProfile,
  isSignedIn,
  onLogout,
  onLogin,
  initialTab = 'audio',
}) => {
  const [tab, setTab] = useState<SettingsTabId>(initialTab);

  React.useEffect(() => {
    if (open) setTab(initialTab);
  }, [open, initialTab]);

  if (!open) return null;

  const patch = <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => {
    onChange({ ...settings, [key]: value });
  };

  const tabs: { id: SettingsTabId; label: string; Icon: typeof Volume2 }[] = [
    { id: 'audio', label: 'Audio y Bachata', Icon: Music },
    { id: 'juego', label: 'Estilo y Juego', Icon: Gamepad2 },
    { id: 'mesas', label: 'Mesas (10)', Icon: Palette },
    { id: 'accesibilidad', label: 'Visual', Icon: Accessibility },
    { id: 'cuenta', label: 'Chat y Cuenta', Icon: UserIcon },
  ];

  const seasonState = getCurrentUpdateState();

  return (
    <HubOverlayModal open={open} title="Ajustes y Mesas" onClose={onClose} maxWidth="max-w-3xl">
      <div className="space-y-5">
        {/* Segmented Category Tabs */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 p-1 bg-[#061f15] border border-[#f8f5ec]/12 rounded-xl">
          {tabs.map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`flex items-center justify-center gap-1.5 py-2.5 px-2 rounded-lg text-[11px] sm:text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                tab === id
                  ? 'bg-[#d4a948] text-[#061f15]'
                  : 'text-[#f8f5ec]/75 hover:text-[#f8f5ec] hover:bg-white/5'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{label}</span>
            </button>
          ))}
        </div>

        {/* AUDIO Y BACHATA */}
        {tab === 'audio' && (
          <div className="space-y-3">
            {/* Bachata Music Card */}
            <div className="p-4 rounded-2xl bg-gradient-to-br from-[#452400]/45 via-[#061f15] to-[#061f15] border border-[#ffd23f]/35 space-y-3">
              <ToggleRow
                label="Música Bachata de fondo"
                desc="Ritmo dominicano con requinto, bajo, bongó y güira"
                checked={settings.musicEnabled}
                onToggle={() => patch('musicEnabled', !settings.musicEnabled)}
              />

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#f8f5ec]">Volumen de la Bachata</span>
                  <span className="font-bold text-[#ffd23f] tabular-nums">
                    {settings.musicVolume}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={settings.musicVolume}
                  onChange={(e) => patch('musicVolume', Number(e.target.value))}
                  className="w-full accent-[#ffd23f] cursor-pointer"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {BACHATA_TRACKS.map((track) => {
                  const selected = settings.bachataTrack === track.id;
                  return (
                    <button
                      key={track.id}
                      type="button"
                      onClick={() => {
                        onChange({
                          ...settings,
                          bachataTrack: track.id,
                          musicEnabled: true,
                        });
                      }}
                      className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                        selected
                          ? 'bg-[#d4a948]/25 border-[#ffd23f]'
                          : 'bg-[#041810] border-[#f8f5ec]/12 hover:border-[#d4a948]/40'
                      }`}
                    >
                      <div className="text-xs font-bold text-white flex items-center justify-between gap-1">
                        <span className="truncate">{track.name}</span>
                        <span className="text-[10px] text-[#ffd23f] shrink-0">{track.bpm}</span>
                      </div>
                      <div className="text-[10px] text-[#f8f5ec]/65 truncate mt-0.5">
                        {track.desc}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <ToggleRow
              label="Efectos de sonido"
              desc="Golpe de fichas, paso, robo y victoria"
              checked={settings.soundEnabled}
              onToggle={() => patch('soundEnabled', !settings.soundEnabled)}
            />

            <div className="p-3.5 rounded-xl bg-[#061f15] border border-[#f8f5ec]/12 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#f8f5ec] flex items-center gap-1.5">
                  <Volume2 className="w-3.5 h-3.5 text-[#e6c26e]" /> Volumen de efectos
                </span>
                <span className="font-bold text-[#e6c26e] tabular-nums">{settings.volume}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={settings.volume}
                onChange={(e) => patch('volume', Number(e.target.value))}
                className="w-full accent-[#d4a948] cursor-pointer"
              />
            </div>

            <ToggleRow
              label="Sonido del chat"
              desc="Aviso sutil cuando un jugador escribe en la mesa"
              checked={settings.chatSoundEnabled}
              onToggle={() => patch('chatSoundEnabled', !settings.chatSoundEnabled)}
            />
            <ToggleRow
              label="Vibración táctil"
              desc="Respuesta háptica al jugar fichas (móviles Android)"
              checked={settings.vibrationEnabled}
              onToggle={() => patch('vibrationEnabled', !settings.vibrationEnabled)}
            />
          </div>
        )}

        {/* ESTILO Y JUEGO */}
        {tab === 'juego' && (
          <div className="space-y-4">
            {/* Play Style Picker */}
            <div className="space-y-2">
              <h3 className="text-xs font-bold text-[#e6c26e] uppercase tracking-wider">
                Estilo de juego y tablero
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {PLAY_STYLES.map((style) => {
                  const active = settings.playStyle === style.id;
                  return (
                    <button
                      key={style.id}
                      type="button"
                      onClick={() => patch('playStyle', style.id)}
                      className={`p-3 rounded-xl border-2 text-left transition-all cursor-pointer ${
                        active
                          ? 'bg-[#0b3d28] border-[#ffd23f]'
                          : 'bg-[#061f15] border-[#f8f5ec]/12 hover:border-[#d4a948]/45'
                      }`}
                    >
                      <div className="text-xs font-bold text-white flex items-center justify-between">
                        <span>{style.name}</span>
                        {active && <Check className="w-3.5 h-3.5 text-[#ffd23f]" />}
                      </div>
                      <div className="text-[11px] text-[#f8f5ec]/65 mt-1 leading-snug">
                        {style.desc}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div className="p-3.5 rounded-xl bg-[#061f15] border border-[#f8f5ec]/12 space-y-2">
                <div className="text-xs font-semibold text-[#f8f5ec]">Forma de la mesa</div>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      ['rect', 'Recta'],
                      ['oval', 'Ovalada'],
                      ['round', 'Redonda'],
                    ] as [TableShapePref, string][]
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => patch('tableShape', val)}
                      className={`py-2 rounded-lg text-[11px] font-semibold cursor-pointer ${
                        settings.tableShape === val
                          ? 'bg-[#d4a948] text-[#061f15]'
                          : 'bg-[#0b3d28]/60 text-[#f8f5ec]/80'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-[#061f15] border border-[#f8f5ec]/12 space-y-2">
                <div className="text-xs font-semibold text-[#f8f5ec]">Ordenar mi mano</div>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      ['none', 'Manual'],
                      ['value', 'Valor'],
                      ['doubles', 'Dobles'],
                    ] as [HandSortPref, string][]
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => patch('handSort', val)}
                      className={`py-2 rounded-lg text-[11px] font-semibold cursor-pointer ${
                        settings.handSort === val
                          ? 'bg-[#d4a948] text-[#061f15]'
                          : 'bg-[#0b3d28]/60 text-[#f8f5ec]/80'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-[#061f15] border border-[#f8f5ec]/12 space-y-2">
                <div className="text-xs font-semibold text-[#f8f5ec]">Tamaño de fichas</div>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      ['sm', 'Pequeño'],
                      ['md', 'Normal'],
                      ['lg', 'Grande'],
                    ] as [TileSizePref, string][]
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => patch('tileSize', val)}
                      className={`py-2 rounded-lg text-[11px] font-semibold cursor-pointer ${
                        settings.tileSize === val
                          ? 'bg-[#d4a948] text-[#061f15]'
                          : 'bg-[#0b3d28]/60 text-[#f8f5ec]/80'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-[#061f15] border border-[#f8f5ec]/12 space-y-2">
                <div className="text-xs font-semibold text-[#f8f5ec]">Velocidad bots (Local)</div>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      ['fast', 'Rápida'],
                      ['normal', 'Normal'],
                      ['relaxed', 'Pausada'],
                    ] as [BotSpeedPref, string][]
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => patch('botSpeed', val)}
                      className={`py-2 rounded-lg text-[11px] font-semibold cursor-pointer ${
                        settings.botSpeed === val
                          ? 'bg-[#d4a948] text-[#061f15]'
                          : 'bg-[#0b3d28]/60 text-[#f8f5ec]/80'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-[#061f15] border border-[#f8f5ec]/12 space-y-2">
                <div className="text-xs font-semibold text-[#f8f5ec]">Densidad del tablero</div>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      ['compact', 'Compacto'],
                      ['normal', 'Normal'],
                      ['spacious', 'Amplio'],
                    ] as [BoardDensityPref, string][]
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => patch('boardDensity', val)}
                      className={`py-2 rounded-lg text-[11px] font-semibold cursor-pointer ${
                        settings.boardDensity === val
                          ? 'bg-[#d4a948] text-[#061f15]'
                          : 'bg-[#0b3d28]/60 text-[#f8f5ec]/80'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-[#061f15] border border-[#f8f5ec]/12 space-y-2">
                <div className="text-xs font-semibold text-[#f8f5ec]">Estilo de textos</div>
                <div className="grid grid-cols-2 gap-1.5">
                  {(
                    [
                      ['dominicano', 'Dominicano'],
                      ['neutro', 'Clásico Neutro'],
                    ] as [LanguageFlavorPref, string][]
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => patch('languageFlavor', val)}
                      className={`py-2 rounded-lg text-[11px] font-semibold cursor-pointer ${
                        settings.languageFlavor === val
                          ? 'bg-[#d4a948] text-[#061f15]'
                          : 'bg-[#0b3d28]/60 text-[#f8f5ec]/80'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-2.5">
              <ToggleRow
                label="Resaltar fichas jugables"
                desc="Ilumina tus fichas válidas"
                checked={settings.highlightPlayable}
                onToggle={() => patch('highlightPlayable', !settings.highlightPlayable)}
              />
              <ToggleRow
                label="Auto-jugar ficha única"
                desc="Coloca sola si solo tienes 1 jugada"
                checked={settings.autoPlaySingle}
                onToggle={() => patch('autoPlaySingle', !settings.autoPlaySingle)}
              />
              <ToggleRow
                label="Auto-pasar sin fichas"
                desc="Pasa turno solo cuando no puedes jugar"
                checked={settings.autoPass}
                onToggle={() => patch('autoPass', !settings.autoPass)}
              />
              <ToggleRow
                label="Confirmar al salir"
                desc="Pregunta antes de abandonar partida"
                checked={settings.confirmLeave}
                onToggle={() => patch('confirmLeave', !settings.confirmLeave)}
              />
            </div>
          </div>
        )}

        {/* MESAS Y FICHAS (10 mesas incluyendo Corona Dorada VIP exclusiva) */}
        {tab === 'mesas' && (
          <div className="space-y-5">
            <div>
              <h3 className="text-sm font-bold text-[#e6c26e] mb-2.5">
                Diseños de Mesa (10 disponibles)
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                {TABLE_THEMES.map((theme) => {
                  const locked = Boolean(theme.exclusive && !unlockedTables.includes(theme.id));
                  const active = settings.tableTheme === theme.id && !locked;
                  const isFeatured = seasonState.current.featuredThemeId === theme.id;
                  return (
                    <button
                      key={theme.id}
                      type="button"
                      onClick={() => {
                        if (locked) {
                          if (onOpenRedeem) {
                            onClose();
                            onOpenRedeem();
                          }
                          return;
                        }
                        patch('tableTheme', theme.id);
                      }}
                      className={`rounded-xl overflow-hidden border-2 text-left transition-transform cursor-pointer ${
                        active
                          ? 'border-[#ffd23f] scale-[1.02] shadow-lg'
                          : locked
                            ? 'border-[#ffd23f]/40 opacity-90 hover:border-[#ffd23f]'
                            : 'border-[#f8f5ec]/15 hover:border-[#d4a948]/50'
                      }`}
                    >
                      <div
                        className="h-20 relative flex items-center justify-center"
                        style={{ background: theme.previewBg }}
                      >
                        <DominoTileView
                          a={6}
                          b={6}
                          orientation="horizontal"
                          size="xs"
                          tileStyle={settings.tileStyle}
                        />
                        {theme.exclusive && !locked && (
                          <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-[#ffd23f] text-[#231600] text-[9px] font-extrabold uppercase flex items-center gap-0.5">
                            <Crown className="w-2.5 h-2.5" /> VIP
                          </span>
                        )}
                        {!theme.exclusive && isFeatured && (
                          <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-[#ffd23f] text-[#231600] text-[9px] font-extrabold uppercase">
                            {seasonState.version}
                          </span>
                        )}
                        {locked && (
                          <span className="absolute inset-0 bg-black/45 flex flex-col items-center justify-center gap-1 text-[#ffd23f]">
                            <Lock className="w-5 h-5" />
                            <span className="text-[10px] font-bold">Por código</span>
                          </span>
                        )}
                        {active && (
                          <span className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-[#ffd23f] text-[#061f15] flex items-center justify-center">
                            <Check className="w-3.5 h-3.5 stroke-[3]" />
                          </span>
                        )}
                      </div>
                      <div className="p-2.5 bg-[#061f15]">
                        <div className="text-xs font-bold text-[#f8f5ec] truncate">
                          {theme.name}
                        </div>
                        <div className="text-[10px] text-[#f8f5ec]/60 truncate">
                          {locked ? 'Canjea un código para abrirla' : theme.subtitle}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
              {onOpenRedeem && !unlockedTables.includes('corona_vip') && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenRedeem();
                  }}
                  className="mt-3 w-full py-2.5 px-4 rounded-xl bg-[#452400]/65 border border-[#ffd23f]/50 text-[#ffd23f] text-xs font-bold flex items-center justify-center gap-2 hover:bg-[#5c3000]/75 cursor-pointer"
                >
                  <Ticket className="w-4 h-4" />
                  <span>¿Tienes un código? Desbloquea la Mesa Corona Dorada VIP</span>
                </button>
              )}
            </div>

            <div>
              <h3 className="text-sm font-bold text-[#e6c26e] mb-2.5">
                Estilo de Fichas
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {TILE_STYLES.map((style) => {
                  const active = settings.tileStyle === style.id;
                  return (
                    <button
                      key={style.id}
                      type="button"
                      onClick={() => patch('tileStyle', style.id)}
                      className={`p-3.5 rounded-xl border-2 text-left flex flex-col items-center gap-2.5 cursor-pointer transition-colors ${
                        active
                          ? 'bg-[#0b3d28] border-[#ffd23f]'
                          : 'bg-[#061f15] border-[#f8f5ec]/15 hover:border-[#d4a948]/50'
                      }`}
                    >
                      <div className="flex items-center gap-1.5">
                        <DominoTileView a={6} b={5} orientation="vertical" size="sm" tileStyle={style.id} />
                        <DominoTileView a={3} b={3} orientation="vertical" size="sm" tileStyle={style.id} />
                      </div>
                      <div className="text-center">
                        <div className="text-xs font-bold text-[#f8f5ec]">{style.name}</div>
                        <div className="text-[10px] text-[#f8f5ec]/60">{style.desc}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* VISUAL / ACCESIBILIDAD */}
        {tab === 'accesibilidad' && (
          <div className="space-y-3">
            <ToggleRow
              label="Mostrar números abiertos"
              desc="Muestra los extremos izquierdo y derecho de la cadena"
              checked={settings.showEndNumbers}
              onToggle={() => patch('showEndNumbers', !settings.showEndNumbers)}
            />
            <ToggleRow
              label="Mostrar puntos de mi mano"
              desc="Suma automática de tantos restantes en tus fichas"
              checked={settings.showPipCount}
              onToggle={() => patch('showPipCount', !settings.showPipCount)}
            />
            <ToggleRow
              label="Banner de última jugada"
              desc="Muestra la última ficha jugada o paso sobre la mesa"
              checked={settings.showLastPlayedBanner}
              onToggle={() => patch('showLastPlayedBanner', !settings.showLastPlayedBanner)}
            />
            <ToggleRow
              label="Contador visible de rivales"
              desc="Muestra insignia grande con las fichas de cada oponente"
              checked={settings.showOpponentBadge}
              onToggle={() => patch('showOpponentBadge', !settings.showOpponentBadge)}
            />
            <ToggleRow
              label="Animaciones de fichas"
              desc="Efecto suave al colocar cada ficha en la mesa"
              checked={settings.animationsEnabled}
              onToggle={() => patch('animationsEnabled', !settings.animationsEnabled)}
            />
            <ToggleRow
              label="Reducir movimiento"
              desc="Minimiza transiciones y efectos de brillo"
              checked={settings.reducedMotion}
              onToggle={() => patch('reducedMotion', !settings.reducedMotion)}
            />
            <ToggleRow
              label="Alto contraste"
              desc="Bordes más marcados y lectura más clara en la mesa"
              checked={settings.highContrast}
              onToggle={() => patch('highContrast', !settings.highContrast)}
            />
          </div>
        )}

        {/* CHAT Y CUENTA */}
        {tab === 'cuenta' && (
          <div className="space-y-3">
            <ToggleRow
              label="Frases rápidas dominicanas"
              desc="Muestra botones rápidos dentro del chat de la mesa"
              checked={settings.showQuickPhrases}
              onToggle={() => patch('showQuickPhrases', !settings.showQuickPhrases)}
            />
            <ToggleRow
              label="Silenciar mensajes entrantes"
              desc="No mostrar contador de mensajes nuevos ni alerta sonora"
              checked={settings.muteIncomingChat}
              onToggle={() => patch('muteIncomingChat', !settings.muteIncomingChat)}
            />

            {onOpenRedeem && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenRedeem();
                }}
                className="w-full p-3.5 rounded-xl bg-[#452400]/50 border border-[#ffd23f]/40 hover:bg-[#5c3000]/60 text-sm font-semibold text-[#ffd23f] text-left flex items-center gap-2 cursor-pointer"
              >
                <Ticket className="w-4 h-4 shrink-0" />
                <span>Canjear código promocional</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenProfile();
              }}
              className="w-full p-3.5 rounded-xl bg-[#061f15] border border-[#f8f5ec]/15 hover:border-[#d4a948]/50 text-sm font-semibold text-[#f8f5ec] text-left cursor-pointer"
            >
              Editar perfil y avatar
            </button>

            <button
              type="button"
              onClick={() => onChange(DEFAULT_SETTINGS)}
              className="w-full p-3.5 rounded-xl bg-[#061f15] border border-[#f8f5ec]/15 hover:border-[#f8f5ec]/35 text-sm font-semibold text-[#e6c26e] flex items-center justify-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Restaurar configuración predeterminada</span>
            </button>

            {isSignedIn ? (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onLogout();
                }}
                className="w-full py-3 rounded-xl border border-[#f87171]/40 text-[#fca5a5] text-sm font-semibold hover:bg-[#f87171]/10 cursor-pointer"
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
                className="w-full py-3 rounded-xl bg-[#d4a948] text-[#061f15] text-sm font-bold hover:bg-[#e6c26e] cursor-pointer"
              >
                Iniciar sesión o registrarse
              </button>
            )}
          </div>
        )}
      </div>
    </HubOverlayModal>
  );
};
