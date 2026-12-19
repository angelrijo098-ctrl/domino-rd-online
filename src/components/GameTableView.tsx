import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Copy,
  Check,
  MessageSquare,
  Send,
  Volume2,
  VolumeX,
  Share2,
  RotateCcw,
  Hand,
  X,
  Trophy,
  Coins,
  Palette,
  Settings,
  Music,
} from 'lucide-react';
import {
  DominoTile,
  PlacedTile,
  PlayerSeatView,
  PlaySide,
  RoomStateSnapshot,
} from '../shared/dominoTypes.ts';
import { getPlayableSides } from '../shared/dominoEngine.ts';
import { AppSettings, TABLE_THEME_MAP } from '../shared/tableThemes.ts';
import { getCurrentUpdateState } from '../shared/seasonUpdates.ts';
import { DominoTileView } from './DominoTileView.tsx';
import { AvatarBadge } from './AvatarBadge.tsx';

interface GameTableViewProps {
  room: RoomStateSnapshot;
  myPlayerId: string;
  soundEnabled: boolean;
  settings: AppSettings;
  onOpenSettings: (tab?: 'audio' | 'juego' | 'mesas' | 'accesibilidad' | 'cuenta') => void;
  onToggleSound: () => void;
  onToggleMusic: () => void;
  onPlayTile: (tileId: string, side?: PlaySide) => void;
  onDrawTile: () => void;
  onPassTurn: () => void;
  onNextRound: () => void;
  onRematch: () => void;
  onSendChat: (text: string) => void;
  onLeave: () => void;
}

const BASE_QUICK_PHRASES = [
  '¡Buena jugada!',
  '¡Tranque!',
  '¡Capicúa!',
  '¡Dale que es tarde!',
  '¡Paso!',
  '¡Bien jugado!',
];

async function copyTextWithFallback(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below for iframes and restricted mobile WebViews
    }
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    textarea.style.pointerEvents = 'none';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

function formatBoardRows(board: PlacedTile[], tilesPerRow: number) {
  const rows: { items: PlacedTile[]; reversed: boolean }[] = [];
  for (let i = 0; i < board.length; i += tilesPerRow) {
    const chunk = board.slice(i, i + tilesPerRow);
    const rowIdx = Math.floor(i / tilesPerRow);
    const reversed = rowIdx % 2 === 1;
    rows.push({
      items: reversed ? [...chunk].reverse() : chunk,
      reversed,
    });
  }
  return rows;
}

export const GameTableView: React.FC<GameTableViewProps> = ({
  room,
  myPlayerId,
  soundEnabled,
  settings,
  onOpenSettings,
  onToggleSound,
  onToggleMusic,
  onPlayTile,
  onDrawTile,
  onPassTurn,
  onNextRound,
  onRematch,
  onSendChat,
  onLeave,
}) => {
  const [selectedTileId, setSelectedTileId] = useState<string | null>(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [unreadChat, setUnreadChat] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const [leaveConfirmOpen, setLeaveConfirmOpen] = useState(false);
  const [isNarrow, setIsNarrow] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const lastChatCountRef = useRef<number>(room.chat.length);
  const theme = TABLE_THEME_MAP[settings.tableTheme] ?? TABLE_THEME_MAP.esmeralda;

  useEffect(() => {
    const onResize = () => setIsNarrow(window.innerWidth < 768);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Track turn countdown timer
  useEffect(() => {
    if (!room.turnDeadline || room.status !== 'playing') {
      setSecondsLeft(null);
      return;
    }
    const tick = () => {
      const diff = Math.max(0, Math.ceil((room.turnDeadline! - Date.now()) / 1000));
      setSecondsLeft(diff);
    };
    tick();
    const id = window.setInterval(tick, 400);
    return () => window.clearInterval(id);
  }, [room.turnDeadline, room.status]);

  // Reset selected tile when turn changes or hand updates
  useEffect(() => {
    if (selectedTileId && !room.playableTileIds.includes(selectedTileId)) {
      setSelectedTileId(null);
    }
  }, [room.playableTileIds, selectedTileId]);

  // Track unread chat badges when panel closed
  useEffect(() => {
    const prev = lastChatCountRef.current;
    if (room.chat.length > prev) {
      const added = room.chat.slice(prev).filter((m) => !m.system && m.senderId !== myPlayerId);
      if (!chatOpen && !settings.muteIncomingChat && added.length > 0) {
        setUnreadChat((u) => u + added.length);
      }
      if (chatOpen) {
        chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      }
    }
    lastChatCountRef.current = room.chat.length;
  }, [room.chat, chatOpen, myPlayerId, settings.muteIncomingChat]);

  // Always scroll to latest message when opening the chat drawer
  useEffect(() => {
    if (chatOpen) {
      window.setTimeout(() => {
        chatEndRef.current?.scrollIntoView({ behavior: 'auto' });
      }, 40);
    }
  }, [chatOpen]);

  const inviteUrl = useMemo(() => {
    if (typeof window === 'undefined') return '';
    return `${window.location.origin}${window.location.pathname}?sala=${room.code}`;
  }, [room.code]);

  const isMyTurn = room.status === 'playing' && room.mySeat === room.turnSeat;
  const maxPlayers = room.mode === '2p' ? 2 : 4;

  // Auto-play when only one tile and one side is playable
  useEffect(() => {
    if (!settings.autoPlaySingle || !isMyTurn || room.playableTileIds.length !== 1) return;
    const soleId = room.playableTileIds[0];
    const soleTile = room.myHand.find((t) => t.id === soleId);
    if (!soleTile) return;
    const sides = getPlayableSides(soleTile, room.leftEnd, room.rightEnd, room.mustPlayDoubleSix);
    if (sides.length !== 1) return;
    const timer = window.setTimeout(() => {
      onPlayTile(soleId, sides[0]);
    }, 280);
    return () => window.clearTimeout(timer);
  }, [
    settings.autoPlaySingle,
    isMyTurn,
    room.playableTileIds,
    room.myHand,
    room.leftEnd,
    room.rightEnd,
    room.mustPlayDoubleSix,
    onPlayTile,
  ]);

  // Auto-pass when player cannot play and cannot draw
  useEffect(() => {
    if (!settings.autoPass || !isMyTurn || !room.canPass || room.canDraw) return;
    const timer = window.setTimeout(() => {
      onPassTurn();
    }, 450);
    return () => window.clearTimeout(timer);
  }, [settings.autoPass, isMyTurn, room.canPass, room.canDraw, onPassTurn]);

  const handTileSize: 'xs' | 'sm' | 'md' | 'lg' =
    settings.tileSize === 'sm'
      ? isNarrow
        ? 'xs'
        : 'sm'
      : settings.tileSize === 'lg'
        ? isNarrow
          ? 'md'
          : 'lg'
        : isNarrow
          ? 'sm'
          : 'md';

  const handleRequestLeave = () => {
    if (settings.confirmLeave && room.status === 'playing') {
      setLeaveConfirmOpen(true);
      return;
    }
    onLeave();
  };

  // Map seats relative to my seat so "I" am always South
  const seatByRelative = useMemo(() => {
    const map: Record<'south' | 'north' | 'west' | 'east', PlayerSeatView | undefined> = {
      south: undefined,
      north: undefined,
      west: undefined,
      east: undefined,
    };
    const base = room.mySeat >= 0 ? room.mySeat : 0;
    for (const s of room.seats) {
      if (room.mode === '2p') {
        if (s.seat === base) map.south = s;
        else map.north = s;
      } else {
        const rel = (s.seat - base + 4) % 4;
        if (rel === 0) map.south = s;
        else if (rel === 1) map.east = s;
        else if (rel === 2) map.north = s;
        else if (rel === 3) map.west = s;
      }
    }
    return map;
  }, [room.seats, room.mySeat, room.mode]);

  const selectedTile: DominoTile | undefined = room.myHand.find((t) => t.id === selectedTileId);
  const selectedSides: PlaySide[] = selectedTile
    ? getPlayableSides(selectedTile, room.leftEnd, room.rightEnd, room.mustPlayDoubleSix)
    : [];

  const myTeam: 0 | 1 = seatByRelative.south?.team ?? 0;
  const oppTeam: 0 | 1 = myTeam === 0 ? 1 : 0;

  const basePerRow = isNarrow ? 4 : 7;
  const tilesPerRow =
    settings.boardDensity === 'compact'
      ? basePerRow + 1
      : settings.boardDensity === 'spacious'
        ? Math.max(3, basePerRow - 1)
        : basePerRow;

  const boardRows = useMemo(
    () => formatBoardRows(room.board, tilesPerRow),
    [room.board, tilesPerRow]
  );

  const maxBoardSeq = useMemo(
    () => room.board.reduce((max, placed) => (placed.seq > max ? placed.seq : max), 0),
    [room.board]
  );

  const displayHand = useMemo(() => {
    const copy = [...room.myHand];
    if (settings.handSort === 'value') {
      copy.sort((x, y) => y.a + y.b - (x.a + x.b));
    } else if (settings.handSort === 'doubles') {
      copy.sort((x, y) => {
        const dx = x.a === x.b ? 1 : 0;
        const dy = y.a === y.b ? 1 : 0;
        if (dy !== dx) return dy - dx;
        return y.a + y.b - (x.a + x.b);
      });
    }
    return copy;
  }, [room.myHand, settings.handSort]);

  const myHandPipTotal = useMemo(
    () => room.myHand.reduce((sum, t) => sum + t.a + t.b, 0),
    [room.myHand]
  );

  const isElevated3D = settings.playStyle === 'elevado3d';
  const isTorneo = settings.playStyle === 'torneo';
  const boardRadiusClass =
    settings.tableShape === 'round'
      ? 'rounded-[36px] sm:rounded-[52px]'
      : settings.tableShape === 'oval'
        ? 'rounded-[28px] sm:rounded-[40px]'
        : 'rounded-2xl';
  const doFlavor = settings.languageFlavor === 'dominicano';
  const allowAnim = settings.animationsEnabled && !settings.reducedMotion;

  const handleTileClick = (tile: DominoTile) => {
    if (!isMyTurn) return;
    if (!room.playableTileIds.includes(tile.id)) return;
    const sides = getPlayableSides(tile, room.leftEnd, room.rightEnd, room.mustPlayDoubleSix);
    if (sides.length === 1) {
      setSelectedTileId(null);
      onPlayTile(tile.id, sides[0]);
    } else if (sides.length === 2) {
      if (selectedTileId === tile.id) {
        setSelectedTileId(null);
      } else {
        setSelectedTileId(tile.id);
      }
    }
  };

  const handleCopyCode = async () => {
    const ok = await copyTextWithFallback(room.code);
    if (ok) {
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 1800);
    }
  };

  const handleCopyLink = async () => {
    const ok = await copyTextWithFallback(inviteUrl);
    if (ok) {
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 1800);
    }
  };

  const handleShareWhatsApp = async () => {
    const shareText = `¡Ven a jugar Dominó RD Online! Entra a mi mesa (${room.mode === '2p' ? '2 jugadores' : '4 jugadores'}) con el código ${room.code}: ${inviteUrl}`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'DOMINÓ RD ONLINE',
          text: shareText,
          url: inviteUrl,
        });
        return;
      } catch {
        // Fallback to copying
      }
    }
    const ok = await copyTextWithFallback(shareText);
    if (ok) {
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 1800);
    }
  };

  const handleChatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = chatInput.trim();
    if (!clean) return;
    onSendChat(clean);
    setChatInput('');
  };

  const renderOpponentSeat = (
    seat: PlayerSeatView | undefined,
    position: 'north' | 'west' | 'east'
  ) => {
    if (!seat) {
      return (
        <div className="px-3 py-2 rounded-lg border border-dashed border-[#f8f5ec]/20 bg-[#061f15]/40 text-xs text-[#f8f5ec]/45 text-center whitespace-nowrap">
          Esperando jugador...
        </div>
      );
    }
    const isTurn = room.status === 'playing' && room.turnSeat === seat.seat;
    const isPartner = room.mode === '4p' && seat.team === myTeam;
    const isSide = position === 'west' || position === 'east';

    return (
      <div
        className={`flex ${
          isSide ? 'flex-col items-center gap-1.5 text-center' : 'items-center gap-2.5'
        } px-3 py-2 rounded-xl bg-[#061f15]/80 backdrop-blur-sm border transition-colors ${
          isTurn
            ? 'border-[#e6c26e] shadow-[0_0_20px_rgba(212,169,72,0.28)]'
            : 'border-[#f8f5ec]/15'
        }`}
      >
        <AvatarBadge
          avatarId={seat.avatarId}
          name={seat.displayName}
          size={isNarrow ? 'xs' : 'sm'}
          active={isTurn}
        />
        <div className={isSide ? 'max-w-[92px]' : 'min-w-0'}>
          <div className="flex items-center justify-center gap-1.5">
            <span className="text-xs sm:text-sm font-semibold text-[#f8f5ec] truncate max-w-[100px]">
              {seat.displayName}
            </span>
          </div>
          <div className="text-[11px] text-[#f8f5ec]/65 flex items-center justify-center gap-1.5 tabular-nums whitespace-nowrap">
            {settings.showOpponentBadge ? (
              <span className="px-1.5 py-0.5 rounded bg-[#d4a948]/25 border border-[#d4a948]/45 text-[#ffd23f] font-bold">
                {seat.handCount}
              </span>
            ) : (
              <span>{seat.handCount} fichas</span>
            )}
            {isPartner && <span className="text-[#e6c26e]">· Compañero</span>}
            {!seat.connected && <span className="text-[#fca5a5]">· Sin red</span>}
            {seat.passedLastTurn && room.status === 'playing' && (
              <span className="text-[#fcd34d]">· Paso</span>
            )}
          </div>
          {isTurn && secondsLeft !== null && (
            <div className="mt-1 h-1 w-full bg-[#f8f5ec]/15 rounded-full overflow-hidden">
              <div
                className="h-full bg-[#d4a948] transition-all duration-300"
                style={{ width: `${Math.min(100, (secondsLeft / 35) * 100)}%` }}
              />
            </div>
          )}
        </div>
      </div>
    );
  };

  const myReadyForNextRound =
    room.roundSummary?.readySeats.includes(room.mySeat) ?? false;
  const myReadyForRematch = seatByRelative.south?.ready ?? false;
  const currentTurnSeat = room.seats.find((s) => s.seat === room.turnSeat);

  return (
    <div className="fixed inset-0 z-30 flex flex-col bg-[#061f15] text-[#f8f5ec] overflow-hidden">
      {/* Compact single-line HUD header */}
      <header className="shrink-0 h-14 px-3 sm:px-5 bg-[#051a12]/95 border-b border-[#d4a948]/25 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={handleRequestLeave}
            className="w-9 h-9 rounded-lg flex items-center justify-center text-[#f8f5ec]/80 hover:text-[#f8f5ec] hover:bg-[#f8f5ec]/10 shrink-0 cursor-pointer"
            aria-label="Salir de la mesa"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="min-w-0 hidden sm:block">
            <div className="text-sm font-semibold truncate text-[#f8f5ec]">{room.name}</div>
            <div className="text-[11px] text-[#f8f5ec]/60 tabular-nums whitespace-nowrap">
              Mesa {room.code} · {room.mode === '2p' ? '2J' : '4J'} · Meta {room.targetScore}
            </div>
          </div>
          <button
            type="button"
            onClick={handleCopyCode}
            className="sm:hidden px-2 py-1 text-xs font-semibold tabular-nums text-[#e6c26e] border border-[#d4a948]/40 rounded-md whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copiedCode ? 'Copiado' : room.code}
          </button>
        </div>

        {/* Live Scoreboard */}
        <div className="flex items-center gap-3 sm:gap-5 px-3 py-1.5 rounded-lg bg-[#0b3d28]/70 border border-[#d4a948]/30 tabular-nums shrink-0">
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] sm:text-xs text-[#f8f5ec]/75">
              {room.mode === '4p' ? 'Nosotros' : 'Tú'}
            </span>
            <span className="text-sm sm:text-base font-bold text-[#e6c26e]">
              {room.scores[myTeam]}
            </span>
          </div>
          <span className="text-[#f8f5ec]/30 text-xs">|</span>
          <div className="flex items-center gap-1.5">
            <span className="text-sm sm:text-base font-bold text-[#f8f5ec]">
              {room.scores[oppTeam]}
            </span>
            <span className="text-[11px] sm:text-xs text-[#f8f5ec]/75">
              {room.mode === '4p' ? 'Rivales' : 'Rival'}
            </span>
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onToggleMusic}
            className={`w-9 h-9 rounded-lg flex items-center justify-center cursor-pointer transition-colors ${
              settings.musicEnabled
                ? 'bg-[#d4a948]/25 text-[#ffd23f]'
                : 'text-[#f8f5ec]/70 hover:text-[#f8f5ec] hover:bg-[#f8f5ec]/10'
            }`}
            aria-label={settings.musicEnabled ? 'Pausar Bachata' : 'Poner Bachata'}
            title={settings.musicEnabled ? 'Bachata sonando (clic para pausar)' : 'Reproducir Bachata'}
          >
            <Music className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onOpenSettings('mesas')}
            className="w-9 h-9 rounded-lg flex items-center justify-center text-[#e6c26e] hover:text-[#fff3bd] hover:bg-[#f8f5ec]/10 cursor-pointer"
            aria-label="Cambiar diseño de mesa"
            title="Diseños de mesa y fichas"
          >
            <Palette className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onOpenSettings('audio')}
            className="w-9 h-9 rounded-lg flex items-center justify-center text-[#f8f5ec]/80 hover:text-[#f8f5ec] hover:bg-[#f8f5ec]/10 cursor-pointer"
            aria-label="Ajustes"
            title="Ajustes"
          >
            <Settings className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onToggleSound}
            className="w-9 h-9 rounded-lg flex items-center justify-center text-[#f8f5ec]/80 hover:text-[#f8f5ec] hover:bg-[#f8f5ec]/10 cursor-pointer"
            aria-label={soundEnabled ? 'Silenciar sonido' : 'Activar sonido'}
          >
            {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => {
              setChatOpen((o) => !o);
              setUnreadChat(0);
            }}
            className="relative w-9 h-9 rounded-lg flex items-center justify-center text-[#f8f5ec]/80 hover:text-[#f8f5ec] hover:bg-[#f8f5ec]/10 cursor-pointer"
            aria-label="Abrir chat"
          >
            <MessageSquare className="w-4 h-4" />
            {unreadChat > 0 && (
              <span className="absolute top-1 right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#d4a948] text-[#061f15] text-[10px] font-bold flex items-center justify-center tabular-nums">
                {unreadChat}
              </span>
            )}
          </button>
        </div>
      </header>

      {/* Main Table + Optional Desktop Chat Sidebar */}
      <div className="flex-1 flex min-h-0 relative">
        {/* Felt Table Area */}
        <main
          className="flex-1 flex flex-col min-w-0 min-h-0 relative border-x-0 lg:border-r transition-all duration-300"
          style={{
            backgroundImage: theme.surfaceStyle,
            backgroundSize: 'cover',
            backgroundPosition: 'center',
            borderColor: theme.borderColor,
          }}
        >
          {/* Waiting Room Overlay */}
          {room.status === 'waiting' && (
            <div className="flex-1 flex items-center justify-center p-4 overflow-y-auto">
              <div className="w-full max-w-lg bg-[#061f15]/88 backdrop-blur-md border border-[#d4a948]/40 rounded-2xl p-6 sm:p-8 text-center shadow-2xl animate-subtle-rise">
                <p className="text-xs text-[#e6c26e] font-medium mb-1">
                  Sala {room.isPrivate ? 'privada' : 'pública'} · {room.mode === '2p' ? '2 jugadores' : '4 jugadores'} · {room.targetScore} pts
                  {room.stakeCoins > 0 ? ` · ${room.stakeCoins} monedas` : ''}
                </p>
                <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#f8f5ec] mb-2">
                  Esperando jugadores
                </h2>
                <p className="text-sm text-[#f8f5ec]/75 mb-5 tabular-nums">
                  {room.seats.length} de {maxPlayers} en la mesa. La partida iniciará automáticamente al completarse.
                </p>

                {/* Shareable code */}
                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="inline-flex items-center gap-3 px-5 py-3 rounded-xl bg-[#0b3d28] hover:bg-[#104f35] border border-[#d4a948]/45 mb-5 transition-colors cursor-pointer"
                  aria-label="Copiar código de la mesa"
                >
                  <span className="font-mono text-2xl sm:text-3xl tracking-[0.22em] font-bold text-[#e6c26e]">
                    {room.code}
                  </span>
                  <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#f8f5ec]/10 text-xs font-semibold text-[#f8f5ec]">
                    {copiedCode ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#4ade80]" />
                        <span>Copiado</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copiar</span>
                      </>
                    )}
                  </span>
                </button>

                {/* Seated Players Grid */}
                <div className={`grid ${room.mode === '2p' ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-4'} gap-3 mb-6`}>
                  {Array.from({ length: maxPlayers }).map((_, idx) => {
                    const occupant = room.seats.find((s) => s.seat === idx);
                    const isHost = occupant?.playerId === room.hostPlayerId;
                    return (
                      <div
                        key={idx}
                        className={`p-3 rounded-xl border flex flex-col items-center gap-2 ${
                          occupant
                            ? 'bg-[#0b3d28]/75 border-[#d4a948]/40'
                            : 'bg-[#061f15]/50 border-dashed border-[#f8f5ec]/20'
                        }`}
                      >
                        {occupant ? (
                          <>
                            <AvatarBadge avatarId={occupant.avatarId} name={occupant.displayName} size="md" />
                            <span className="text-xs font-semibold text-[#f8f5ec] truncate max-w-full">
                              {occupant.displayName}
                            </span>
                            <span className="text-[10px] text-[#e6c26e]/85">
                              {isHost
                                ? room.mode === '4p'
                                  ? `Anfitrión · Eq. ${idx % 2 === 0 ? 'A' : 'B'}`
                                  : 'Anfitrión'
                                : room.mode === '4p'
                                  ? `Equipo ${idx % 2 === 0 ? 'A' : 'B'}`
                                  : occupant.connected
                                    ? 'Listo'
                                    : 'Sin red'}
                            </span>
                          </>
                        ) : (
                          <>
                            <div className="w-12 h-12 rounded-full border border-dashed border-[#f8f5ec]/25 flex items-center justify-center text-[#f8f5ec]/30 text-lg">
                              ?
                            </div>
                            <span className="text-xs text-[#f8f5ec]/45">Asiento libre</span>
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Invite Controls */}
                <div className="flex flex-col sm:flex-row gap-2.5 justify-center">
                  <button
                    type="button"
                    onClick={handleCopyLink}
                    className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#f8f5ec]/10 hover:bg-[#f8f5ec]/20 border border-[#f8f5ec]/20 text-sm font-medium text-[#f8f5ec] cursor-pointer"
                  >
                    {copiedLink ? <Check className="w-4 h-4 text-[#4ade80]" /> : <Copy className="w-4 h-4" />}
                    <span>{copiedLink ? 'Enlace copiado' : 'Copiar enlace'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleShareWhatsApp}
                    className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#d4a948] hover:bg-[#e6c26e] text-sm font-semibold text-[#061f15] cursor-pointer"
                  >
                    <Share2 className="w-4 h-4" />
                    <span>Invitar amigos</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={onLeave}
                  className="mt-4 text-xs text-[#f8f5ec]/60 hover:text-[#f8f5ec] underline underline-offset-4 cursor-pointer"
                >
                  Salir de la sala
                </button>
              </div>
            </div>
          )}

          {/* Active Table Layout */}
          {room.status !== 'waiting' && (
            <>
              {/* North Seat */}
              <div className="shrink-0 pt-2.5 sm:pt-3 px-3 flex items-center justify-center">
                {renderOpponentSeat(seatByRelative.north, 'north')}
              </div>

              {/* Middle Row: West Seat | Domino Board | East Seat */}
              <div className="flex-1 flex items-center justify-between min-h-0 px-2 sm:px-4 gap-2 overflow-hidden">
                {room.mode === '4p' && (
                  <div className="hidden sm:flex shrink-0">
                    {renderOpponentSeat(seatByRelative.west, 'west')}
                  </div>
                )}

                {/* Center Felt Play Area */}
                <div className="flex-1 h-full flex flex-col items-center min-w-0 py-2 overflow-y-auto overflow-x-hidden">
                  <div className="my-auto w-full flex flex-col items-center">
                  {/* Optional Last Played Banner */}
                  {settings.showLastPlayedBanner && room.lastEventText && (
                    <div className="mb-1.5 px-3 py-1 rounded-full bg-black/35 border border-white/12 text-[11px] text-[#f8f5ec]/85 max-w-md truncate">
                      {room.lastEventText}
                    </div>
                  )}

                  {/* Open ends indicator bar */}
                  {settings.showEndNumbers && room.leftEnd !== null && room.rightEnd !== null && (
                    <div className="flex flex-wrap items-center justify-center gap-2.5 sm:gap-4 text-xs text-[#f8f5ec]/90 mb-2 tabular-nums px-2">
                      <span
                        className={
                          isTorneo
                            ? 'px-2.5 py-1 rounded-lg bg-black/50 border border-[#ffd23f]/65 font-bold text-[#ffd23f]'
                            : ''
                        }
                      >
                        Izq: <strong style={{ color: theme.accentText }}>{room.leftEnd}</strong>
                      </span>
                      <span className="text-[#f8f5ec]/35">·</span>
                      <span>
                        Ronda <strong className="text-[#f8f5ec]">{room.roundNumber}</strong>
                      </span>
                      <span className="text-[#f8f5ec]/35">·</span>
                      <span
                        className={
                          isTorneo
                            ? 'px-2.5 py-1 rounded-lg bg-black/50 border border-[#ffd23f]/65 font-bold text-[#ffd23f]'
                            : ''
                        }
                      >
                        Der: <strong style={{ color: theme.accentText }}>{room.rightEnd}</strong>
                      </span>
                      {room.mode === '2p' && (
                        <>
                          <span className="text-[#f8f5ec]/35">·</span>
                          <span>
                            Pozo:{' '}
                            <strong style={{ color: theme.accentText }}>{room.boneyardCount}</strong>
                          </span>
                        </>
                      )}
                    </div>
                  )}

                  {/* Mobile side players strip in 4p */}
                  {room.mode === '4p' && isNarrow && (
                    <div className="w-full flex items-center justify-between gap-2 mb-2 px-1">
                      {renderOpponentSeat(seatByRelative.west, 'west')}
                      {renderOpponentSeat(seatByRelative.east, 'east')}
                    </div>
                  )}

                  {/* Board Chain (Styled by playStyle + tableShape + highContrast) */}
                  <div
                    className={`w-full max-w-4xl min-h-[150px] sm:min-h-[225px] ${boardRadiusClass} ${
                      isElevated3D
                        ? 'border-[5px] sm:border-[9px] shadow-[inset_0_8px_36px_rgba(0,0,0,0.65),0_20px_48px_rgba(0,0,0,0.6)]'
                        : isTorneo
                          ? 'border-2 shadow-[0_0_32px_rgba(0,0,0,0.55)]'
                          : 'border'
                    } ${settings.highContrast ? 'contrast-125' : ''} ${
                      settings.boardDensity === 'spacious'
                        ? 'p-4 sm:p-7'
                        : settings.boardDensity === 'compact'
                          ? 'p-2.5 sm:p-4'
                          : 'p-3 sm:p-6'
                    } flex items-center transition-all duration-300 relative overflow-x-auto no-scrollbar`}
                    style={{
                      borderColor: isElevated3D
                        ? theme.railColor
                        : settings.highContrast
                          ? '#ffffff'
                          : theme.borderColor,
                      backgroundColor: theme.boardBg,
                      backgroundImage: isElevated3D
                        ? 'radial-gradient(ellipse at 50% 35%, rgba(255,244,200,0.12) 0%, transparent 65%)'
                        : undefined,
                    }}
                  >
                    <div
                      className={`w-max min-w-full flex flex-col items-center justify-center ${
                        settings.boardDensity === 'spacious'
                          ? 'gap-3'
                          : settings.boardDensity === 'compact'
                            ? 'gap-1.5'
                            : 'gap-2.5'
                      }`}
                    >
                    {room.board.length === 0 ? (
                      <div className="text-center text-sm text-[#f8f5ec]/75">
                        {room.mustPlayDoubleSix
                          ? doFlavor
                            ? '¡A salir con la caja! Esperando el Doble Seis (6-6).'
                            : 'La mesa espera el Doble Seis (6-6) para salir.'
                          : 'La mesa espera la primera ficha.'}
                      </div>
                    ) : (
                      boardRows.map((row, rIdx) => (
                        <div
                          key={rIdx}
                          className={`flex flex-nowrap items-center justify-center min-w-max ${
                            settings.boardDensity === 'spacious'
                              ? 'gap-2 sm:gap-2.5'
                              : settings.boardDensity === 'compact'
                                ? 'gap-0.5 sm:gap-1'
                                : 'gap-1 sm:gap-1.5'
                          }`}
                        >
                          {row.items.map((placed) => {
                            const isVert = placed.isDouble;
                            const [leftPip, rightPip] = row.reversed
                              ? [placed.oriented[1], placed.oriented[0]]
                              : placed.oriented;
                            const isLatest = placed.seq === maxBoardSeq && maxBoardSeq > 0;
                            return (
                              <div
                                key={`${placed.tile.id}-${placed.seq}`}
                                className={
                                  isElevated3D
                                    ? 'drop-shadow-[0_6px_8px_rgba(0,0,0,0.6)] shrink-0'
                                    : 'shrink-0'
                                }
                              >
                                <DominoTileView
                                  a={leftPip}
                                  b={rightPip}
                                  orientation={isVert ? 'vertical' : 'horizontal'}
                                  size={isNarrow ? 'xs' : 'sm'}
                                  highlightGold={isLatest}
                                  animateIn={isLatest && allowAnim}
                                  tileStyle={settings.tileStyle}
                                />
                              </div>
                            );
                          })}
                        </div>
                      ))
                    )}
                    </div>
                  </div>
                  </div>

                  {/* Interactive Side Picker when selected tile fits both ends */}
                  {selectedTile && selectedSides.length === 2 && (
                    <div className="mt-3 flex items-center gap-2.5 px-4 py-2 rounded-xl bg-[#061f15]/90 border border-[#e6c26e] animate-subtle-rise">
                      <span className="text-xs text-[#f8f5ec]/85">
                        ¿En qué extremo colocas [{selectedTile.a}|{selectedTile.b}]?
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          onPlayTile(selectedTile.id, 'left');
                          setSelectedTileId(null);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-[#d4a948] text-[#061f15] text-xs font-bold hover:bg-[#e6c26e] cursor-pointer whitespace-nowrap"
                      >
                        Izquierda ({room.leftEnd})
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onPlayTile(selectedTile.id, 'right');
                          setSelectedTileId(null);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-[#d4a948] text-[#061f15] text-xs font-bold hover:bg-[#e6c26e] cursor-pointer whitespace-nowrap"
                      >
                        Derecha ({room.rightEnd})
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedTileId(null)}
                        className="p-1 text-[#f8f5ec]/60 hover:text-[#f8f5ec] cursor-pointer"
                        aria-label="Cancelar"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>

                {room.mode === '4p' && (
                  <div className="hidden sm:flex shrink-0">
                    {renderOpponentSeat(seatByRelative.east, 'east')}
                  </div>
                )}
              </div>

              {/* Player Action Strip + Hand Rack */}
              <div className="shrink-0 bg-[#051b12]/92 border-t border-[#d4a948]/30 px-3 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
                <div className="max-w-5xl mx-auto flex flex-col gap-2">
                  {/* Turn status & action controls */}
                  <div className="flex items-center justify-between gap-2 min-h-[34px]">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`text-xs sm:text-sm font-semibold truncate ${
                          isMyTurn ? 'text-[#e6c26e]' : 'text-[#f8f5ec]/80'
                        }`}
                      >
                        {room.status !== 'playing'
                          ? room.lastEventText || 'Ronda finalizada'
                          : isMyTurn
                            ? room.mustPlayDoubleSix
                              ? doFlavor
                                ? '¡Tu turno! Tira el Doble Seis (6-6)'
                                : 'Tu turno · Sal con el Doble Seis (6-6)'
                              : doFlavor
                                ? '¡Tu turno, dale! Elige tu ficha'
                                : 'Tu turno · Selecciona una ficha'
                            : `Turno de ${currentTurnSeat?.displayName ?? '...'}`}
                      </span>
                      {settings.showPipCount && room.status === 'playing' && (
                        <span className="hidden sm:inline px-2 py-0.5 rounded bg-white/10 text-[11px] font-semibold text-[#f8f5ec]/85 tabular-nums shrink-0">
                          {myHandPipTotal} pts
                        </span>
                      )}
                      {isMyTurn && secondsLeft !== null && (
                        <span className="text-xs font-mono tabular-nums text-[#e6c26e]/90 shrink-0">
                          {secondsLeft}s
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {room.canDraw && (
                        <button
                          type="button"
                          onClick={onDrawTile}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#d4a948] text-[#061f15] text-xs font-bold hover:bg-[#e6c26e] transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <Coins className="w-3.5 h-3.5" />
                          <span>Robar ({room.boneyardCount})</span>
                        </button>
                      )}
                      {room.canPass && (
                        <button
                          type="button"
                          onClick={onPassTurn}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#f8f5ec] text-[#061f15] text-xs font-bold hover:bg-white transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <Hand className="w-3.5 h-3.5" />
                          <span>{doFlavor ? 'Paso' : 'Pasar'}</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Hand Tiles */}
                  <div className="flex items-end justify-center gap-1.5 sm:gap-2.5 overflow-x-auto no-scrollbar pt-3 pb-1 px-1">
                    {displayHand.map((tile) => {
                      const isPlayable =
                        isMyTurn && room.playableTileIds.includes(tile.id);
                      const playable = settings.highlightPlayable && isPlayable;
                      const dimmed = settings.highlightPlayable && isMyTurn && !isPlayable;
                      return (
                        <DominoTileView
                          key={tile.id}
                          a={tile.a}
                          b={tile.b}
                          orientation="vertical"
                          size={handTileSize}
                          playable={playable}
                          dimmed={dimmed}
                          selected={selectedTileId === tile.id}
                          tileStyle={settings.tileStyle}
                          onClick={() => handleTileClick(tile)}
                        />
                      );
                    })}
                  </div>
                </div>
              </div>
            </>
          )}

          {/* Round Over Summary Overlay */}
          {room.status === 'round_over' && room.roundSummary && (
            <div className="absolute inset-0 z-20 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4">
              <div className="w-full max-w-lg bg-[#092e1f] border border-[#d4a948]/50 rounded-2xl p-6 shadow-2xl animate-subtle-rise max-h-[90vh] overflow-y-auto">
                <p className="text-xs text-[#e6c26e] font-medium mb-1">
                  Ronda {room.roundSummary.roundNumber} ·{' '}
                  {room.roundSummary.reason === 'domino'
                    ? room.roundSummary.isCapicua
                      ? 'Capicúa (+30 bonus)'
                      : 'Dominó'
                    : 'Tranque'}
                </p>
                <h2 className="font-display text-3xl font-bold text-[#f8f5ec] mb-2">
                  {room.roundSummary.isDraw
                    ? 'Ronda empatada'
                    : `Gana ${room.roundSummary.winnerName}`}
                </h2>
                {!room.roundSummary.isDraw && (
                  <p className="text-sm text-[#f8f5ec]/85 mb-5 tabular-nums">
                    +{room.roundSummary.pointsAwarded} puntos · Marcador: Nosotros{' '}
                    <strong className="text-[#e6c26e]">{room.scores[myTeam]}</strong> — Rivales{' '}
                    <strong>{room.scores[oppTeam]}</strong>
                  </p>
                )}

                <div className="space-y-3 mb-6">
                  {room.roundSummary.revealedHands.map((entry) => (
                    <div
                      key={entry.seat}
                      className="p-3 rounded-xl bg-[#061f15]/75 border border-[#f8f5ec]/10 flex flex-col gap-2"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-[#f8f5ec]">
                          {entry.displayName}
                        </span>
                        <span className="text-[#e6c26e] tabular-nums">
                          {entry.pips} tantos
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {entry.tiles.length === 0 ? (
                          <span className="text-xs text-[#f8f5ec]/60">
                            Sin fichas (¡Dominó!)
                          </span>
                        ) : (
                          entry.tiles.map((t) => (
                            <DominoTileView
                              key={t.id}
                              a={t.a}
                              b={t.b}
                              orientation="horizontal"
                              size="xs"
                              tileStyle={settings.tileStyle}
                            />
                          ))
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  disabled={myReadyForNextRound}
                  onClick={onNextRound}
                  className="w-full py-3 rounded-lg bg-[#d4a948] text-[#061f15] font-semibold text-sm hover:bg-[#e6c26e] transition-colors disabled:opacity-65 cursor-pointer"
                >
                  {myReadyForNextRound
                    ? `Esperando jugadores (${room.roundSummary.readySeats.length}/${Math.max(1, room.seats.filter((s) => s.connected).length)})`
                    : 'Siguiente ronda'}
                </button>
              </div>
            </div>
          )}

          {/* Match Over Overlay */}
          {room.status === 'match_over' && room.matchSummary && (
            <div className="absolute inset-0 z-20 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
              {(() => {
                const myReward =
                  room.matchSummary.playerRewards[myPlayerId] ??
                  (seatByRelative.south
                    ? room.matchSummary.playerRewards[seatByRelative.south.playerId]
                    : undefined);
                const iWon = myReward?.result === 'win';
                return (
                  <div className="w-full max-w-md bg-[#092e1f] border border-[#d4a948]/60 rounded-2xl p-7 text-center shadow-2xl animate-subtle-rise">
                    <div className="w-14 h-14 mx-auto mb-4 rounded-full bg-[#d4a948]/20 border border-[#d4a948]/50 flex items-center justify-center">
                      <Trophy className="w-7 h-7 text-[#e6c26e]" />
                    </div>
                    <p className="text-xs text-[#e6c26e] mb-1">
                      Partida finalizada · {room.matchSummary.roundsPlayed} rondas
                    </p>
                    <h2 className="font-display text-4xl font-bold text-[#f8f5ec] mb-2">
                      {iWon ? '¡Victoria!' : 'Derrota'}
                    </h2>
                    <p className="text-sm text-[#f8f5ec]/80 mb-5 tabular-nums">
                      Marcador final: <strong className="text-[#e6c26e]">{room.scores[myTeam]}</strong> —{' '}
                      <strong>{room.scores[oppTeam]}</strong>
                    </p>

                    {myReward && (
                      <div className="grid grid-cols-2 gap-3 mb-6">
                        <div className="p-3 rounded-xl bg-[#061f15] border border-[#f8f5ec]/10">
                          <div className="text-[11px] text-[#f8f5ec]/60">Puntos</div>
                          <div className="text-xl font-bold text-[#e6c26e] tabular-nums">
                            +{myReward.pointsDelta}
                          </div>
                        </div>
                        <div className="p-3 rounded-xl bg-[#061f15] border border-[#f8f5ec]/10">
                          <div className="text-[11px] text-[#f8f5ec]/60">Monedas</div>
                          <div className="text-xl font-bold text-[#f8f5ec] tabular-nums">
                            {myReward.coinsDelta >= 0 ? `+${myReward.coinsDelta}` : myReward.coinsDelta}
                          </div>
                        </div>
                      </div>
                    )}

                    <div className="flex flex-col sm:flex-row gap-2.5">
                      <button
                        type="button"
                        onClick={onLeave}
                        className="flex-1 py-2.5 px-4 rounded-lg bg-[#f8f5ec]/10 hover:bg-[#f8f5ec]/20 text-sm font-medium text-[#f8f5ec] cursor-pointer"
                      >
                        Volver al lobby
                      </button>
                      <button
                        type="button"
                        disabled={myReadyForRematch}
                        onClick={onRematch}
                        className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#d4a948] hover:bg-[#e6c26e] text-sm font-semibold text-[#061f15] disabled:opacity-65 cursor-pointer"
                      >
                        <RotateCcw className="w-4 h-4" />
                        <span>{myReadyForRematch ? 'Esperando...' : 'Revancha'}</span>
                      </button>
                    </div>
                  </div>
                );
              })()}
            </div>
          )}
        </main>

        {/* Live Chat Drawer / Panel */}
        {chatOpen && (
          <aside className="absolute right-0 top-0 bottom-0 w-full sm:w-80 lg:static z-30 bg-[#061e15] border-l border-[#d4a948]/25 flex flex-col">
            <div className="h-12 px-4 border-b border-[#f8f5ec]/10 flex items-center justify-between shrink-0">
              <span className="text-sm font-semibold text-[#f8f5ec]">Chat de la mesa</span>
              <button
                type="button"
                onClick={() => setChatOpen(false)}
                className="w-8 h-8 rounded-lg flex items-center justify-center text-[#f8f5ec]/70 hover:text-[#f8f5ec] hover:bg-[#f8f5ec]/10 cursor-pointer"
                aria-label="Cerrar chat"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-2.5 min-h-0">
              {room.chat.map((msg) =>
                msg.system ? (
                  <div
                    key={msg.id}
                    className="text-[11px] text-[#e6c26e]/85 text-center py-1 px-2 border-y border-[#d4a948]/10"
                  >
                    {msg.text}
                  </div>
                ) : (
                  <div
                    key={msg.id}
                    className={`flex gap-2 ${
                      msg.senderId === myPlayerId ? 'flex-row-reverse' : 'flex-row'
                    }`}
                  >
                    <AvatarBadge avatarId={msg.avatarId} name={msg.senderName} size="xs" />
                    <div
                      className={`max-w-[75%] px-3 py-2 rounded-xl text-xs leading-relaxed ${
                        msg.senderId === myPlayerId
                          ? 'bg-[#d4a948] text-[#061f15] font-medium'
                          : 'bg-[#0b3d28] text-[#f8f5ec]'
                      }`}
                    >
                      {msg.senderId !== myPlayerId && (
                        <div className="text-[10px] font-semibold text-[#e6c26e] mb-0.5">
                          {msg.senderName}
                        </div>
                      )}
                      <div>{msg.text}</div>
                    </div>
                  </div>
                )
              )}
              <div ref={chatEndRef} />
            </div>

            {/* Quick Dominican Phrases (includes unlocked 10-day update phrases) */}
            {settings.showQuickPhrases && (
              <div className="px-3 py-2 border-t border-[#f8f5ec]/10 flex gap-1.5 overflow-x-auto no-scrollbar shrink-0">
                {Array.from(
                  new Set([...BASE_QUICK_PHRASES, ...getCurrentUpdateState().unlockedPhrases])
                ).map((phrase) => (
                  <button
                    key={phrase}
                    type="button"
                    onClick={() => onSendChat(phrase)}
                    className="px-2.5 py-1.5 rounded-md bg-[#0b3d28] hover:bg-[#125237] border border-[#d4a948]/25 text-[11px] text-[#f8f5ec] whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {phrase}
                  </button>
                ))}
              </div>
            )}

            <form
              onSubmit={handleChatSubmit}
              className="p-3 border-t border-[#f8f5ec]/10 flex gap-2 shrink-0 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
            >
              <input
                type="text"
                maxLength={200}
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Escribe un mensaje..."
                className="flex-1 px-3 py-2 rounded-lg bg-[#0b3d28]/70 border border-[#f8f5ec]/15 text-xs text-[#f8f5ec] placeholder:text-[#f8f5ec]/45 focus:outline-none focus:border-[#d4a948]"
              />
              <button
                type="submit"
                className="w-10 h-10 rounded-lg bg-[#d4a948] text-[#061f15] flex items-center justify-center hover:bg-[#e6c26e] shrink-0 cursor-pointer"
                aria-label="Enviar mensaje"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </aside>
        )}
      </div>

      {/* Inline Leave Match Confirmation */}
      {leaveConfirmOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-2xl bg-[#092e1f] border border-[#d4a948]/55 p-6 text-center shadow-2xl space-y-4">
            <h3 className="font-display text-2xl font-bold text-[#f8f5ec]">
              ¿Salir de la partida?
            </h3>
            <p className="text-sm text-[#f8f5ec]/75">
              La partida sigue en curso. Si sales ahora perderás tu asiento en esta ronda.
            </p>
            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={() => setLeaveConfirmOpen(false)}
                className="flex-1 py-2.5 rounded-xl bg-[#f8f5ec]/10 hover:bg-[#f8f5ec]/20 text-sm font-semibold text-[#f8f5ec] cursor-pointer"
              >
                Seguir jugando
              </button>
              <button
                type="button"
                onClick={() => {
                  setLeaveConfirmOpen(false);
                  onLeave();
                }}
                className="flex-1 py-2.5 rounded-xl bg-[#b91c1c] hover:bg-[#dc2626] text-sm font-semibold text-white cursor-pointer"
              >
                Salir
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
