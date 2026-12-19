import React, { useEffect, useState } from 'react';
import {
  Sparkles,
  Clock,
  CheckCircle2,
  Palette,
  MessageSquare,
  Trophy,
  CalendarClock,
  ArrowRight,
} from 'lucide-react';
import { getCurrentUpdateState } from '../shared/seasonUpdates.ts';
import { TABLE_THEME_MAP, TableThemeId, TileStyleId, TILE_STYLES } from '../shared/tableThemes.ts';
import { HubOverlayModal } from './HubModals.tsx';

interface UpdatesModalProps {
  open: boolean;
  onClose: () => void;
  onApplyFeaturedStyle: (themeId: TableThemeId, tileStyle: TileStyleId, title: string) => void;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export const UpdatesModal: React.FC<UpdatesModalProps> = ({
  open,
  onClose,
  onApplyFeaturedStyle,
}) => {
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (!open) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [open]);

  if (!open) return null;

  const state = getCurrentUpdateState(nowMs);
  const { current, next } = state;
  const featuredTheme = TABLE_THEME_MAP[current.featuredThemeId] ?? TABLE_THEME_MAP.esmeralda;
  const featuredTile = TILE_STYLES.find((t) => t.id === current.featuredTileStyle) ?? TILE_STYLES[0];
  const nextTheme = TABLE_THEME_MAP[next.featuredThemeId] ?? TABLE_THEME_MAP.esmeralda;

  return (
    <HubOverlayModal
      open={open}
      title={`Actualización ${current.version}`}
      onClose={onClose}
      maxWidth="max-w-3xl"
    >
      <div className="space-y-5">
        {/* Live 10-Day Countdown Banner */}
        <div className="p-5 rounded-2xl bg-gradient-to-br from-[#0b3d28] via-[#062417] to-[#041810] border border-[#d4a948]/50 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#ffd23f]">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Contenido Nuevo Cada 10 Días</span>
              </div>
              <h3 className="font-display text-2xl sm:text-3xl font-bold text-white">
                {current.title}
              </h3>
              <p className="text-xs sm:text-sm text-[#f8f5ec]/80">{current.tagline}</p>
            </div>

            <div className="px-3.5 py-2.5 rounded-xl bg-black/35 border border-[#ffd23f]/35 text-right shrink-0">
              <div className="text-[10px] text-[#f8f5ec]/65 uppercase tracking-wide flex items-center justify-end gap-1">
                <Clock className="w-3 h-3 text-[#ffd23f]" />
                <span>Próxima en</span>
              </div>
              <div className="font-mono text-lg sm:text-xl font-bold text-[#ffd23f] tabular-nums">
                {state.daysLeft}d {pad2(state.hoursLeft)}h {pad2(state.minutesLeft)}m {pad2(state.secondsLeft)}s
              </div>
            </div>
          </div>

          {/* 10-day cycle progress bar */}
          <div className="space-y-1.5">
            <div className="flex justify-between text-[11px] text-[#f8f5ec]/70 tabular-nums">
              <span>Activa desde {current.startDateIso}</span>
              <span>Día {Math.min(10, 10 - state.daysLeft)} de 10 ({state.progressPct}%)</span>
            </div>
            <div className="h-2 rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#d4a948] to-[#ffe066] transition-all duration-500"
                style={{ width: `${Math.max(4, state.progressPct)}%` }}
              />
            </div>
          </div>
        </div>

        {/* Featured Theme + New Items Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Featured Design Card */}
          <div className="p-4 rounded-2xl bg-[#061f15] border border-[#f8f5ec]/15 flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold text-[#e6c26e] uppercase tracking-wide">
                <Palette className="w-4 h-4" />
                <span>Diseño Destacado</span>
              </div>
              <div
                className="h-24 rounded-xl border p-3 flex flex-col justify-end"
                style={{
                  backgroundImage: featuredTheme.previewBg,
                  borderColor: featuredTheme.borderColor,
                }}
              >
                <div className="text-sm font-extrabold text-white drop-shadow">
                  {featuredTheme.name}
                </div>
                <div className="text-[11px] text-white/85 drop-shadow">
                  Fichas: {featuredTile.name}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                onApplyFeaturedStyle(
                  current.featuredThemeId,
                  current.featuredTileStyle,
                  featuredTheme.name
                );
                onClose();
              }}
              className="w-full py-2.5 px-4 rounded-xl hub-cta-gold text-[#231600] text-xs sm:text-sm font-bold flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>Usar diseño de esta actualización</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          {/* What's New List */}
          <div className="p-4 rounded-2xl bg-[#061f15] border border-[#f8f5ec]/15 space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold text-[#4ade80] uppercase tracking-wide">
              <CheckCircle2 className="w-4 h-4" />
              <span>Novedades Incluidas</span>
            </div>
            <ul className="space-y-2 text-xs sm:text-sm text-[#f8f5ec]/90">
              {current.newItems.map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <Sparkles className="w-3.5 h-3.5 text-[#ffd23f] shrink-0 mt-0.5" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
            <div className="pt-2 border-t border-[#f8f5ec]/10 space-y-1.5">
              <div className="text-[11px] text-[#f8f5ec]/60 flex items-center gap-1.5">
                <MessageSquare className="w-3.5 h-3.5 text-[#60a5fa]" />
                <span>Frases desbloqueadas para el chat:</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {current.newPhrases.map((p) => (
                  <span
                    key={p}
                    className="px-2.5 py-1 rounded-md bg-[#0b3d28] border border-[#d4a948]/35 text-[11px] text-[#f8f5ec]"
                  >
                    {p}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Active Challenge + Next Drop Teaser */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div className="p-4 rounded-xl bg-[#061f15] border border-[#d4a948]/30 space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-bold text-[#ffd23f]">
              <Trophy className="w-4 h-4" />
              <span>Reto de los 10 días</span>
            </div>
            <div className="text-sm font-semibold text-white">{current.eventName}</div>
            <p className="text-xs text-[#f8f5ec]/75">{current.challenge}</p>
          </div>

          <div className="p-4 rounded-xl bg-[#061f15] border border-[#60a5fa]/30 space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-bold text-[#93c5fd]">
              <CalendarClock className="w-4 h-4" />
              <span>Próxima: {next.version} ({next.startDateIso})</span>
            </div>
            <div className="text-sm font-semibold text-white">{next.title}</div>
            <p className="text-xs text-[#f8f5ec]/75">
              Mesa {nextTheme.name}, nuevas frases y evento {next.eventName}.
            </p>
          </div>
        </div>

        {/* Update Schedule Timeline */}
        <div className="space-y-2.5">
          <h4 className="text-xs font-bold text-[#f8f5ec]/70 uppercase tracking-wider">
            Calendario de actualizaciones (cada 10 días)
          </h4>
          <div className="space-y-2">
            {state.recentHistory.map((entry) => (
              <div
                key={entry.version}
                className={`px-3.5 py-2.5 rounded-xl border flex flex-wrap items-center justify-between gap-2 text-xs ${
                  entry.isCurrent
                    ? 'bg-[#0b3d28] border-[#ffd23f]/60 text-white'
                    : entry.isPast
                      ? 'bg-[#061f15]/70 border-[#f8f5ec]/10 text-[#f8f5ec]/60'
                      : 'bg-[#061f15] border-[#f8f5ec]/15 text-[#f8f5ec]/85'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="font-mono font-bold text-[#ffd23f] shrink-0">
                    {entry.version}
                  </span>
                  <span className="font-semibold truncate">{entry.title}</span>
                  {entry.isCurrent && (
                    <span className="px-2 py-0.5 rounded bg-[#ffd23f] text-[#231600] text-[10px] font-extrabold uppercase shrink-0">
                      Activa
                    </span>
                  )}
                </div>
                <span className="text-[11px] tabular-nums shrink-0 opacity-80">
                  {entry.startDateIso} → {entry.endDateIso}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </HubOverlayModal>
  );
};
