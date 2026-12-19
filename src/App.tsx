import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  Trophy,
  ScrollText,
  Gift,
  Users,
  HelpCircle,
  Settings,
  Power,
  Star,
  Crown,
  ChevronRight,
  Globe,
  DoorOpen,
  Dices,
  Plus,
  Coins,
  Gem,
  Disc3,
  Sparkles,
  Music,
  Ticket,
} from 'lucide-react';
import {
  AvatarId,
  FriendEntry,
  GameMode,
  getLevelInfo,
  MatchHistoryRecord,
  PlaySide,
  PublicRoomSummary,
  TargetScore,
  UserProfile,
} from './shared/dominoTypes.ts';
import {
  addFriend,
  applyWheelReward,
  auth,
  claimDailyCoinsBonus,
  ensureUserProfile,
  exchangeDiamondsForCoins,
  fetchFriends,
  fetchLeaderboard,
  fetchMatchHistory,
  logoutUser,
  recordMatchResult,
  removeFriend,
  updateUserProfileInfo,
} from './services/firebase.ts';
import { socketClient } from './services/wsClient.ts';
import { soundEngine } from './services/sound.ts';
import { bachataEngine } from './services/bachataAudio.ts';
import { AppSettings, loadSettings, saveSettings } from './shared/tableThemes.ts';
import { useLocalDominoGame } from './hooks/useLocalDominoGame.ts';
import { AuthModal } from './components/AuthModal.tsx';
import { CreateRoomModal } from './components/CreateRoomModal.tsx';
import { GameTableView } from './components/GameTableView.tsx';
import { AvatarBadge } from './components/AvatarBadge.tsx';
import { DominoTileView } from './components/DominoTileView.tsx';
import { DominicanFlagSvg, DominoRdLogo } from './components/HubAssets.tsx';
import {
  HelpModal,
  HubOverlayModal,
  LocalGameModal,
  RewardsModal,
} from './components/HubModals.tsx';
import { FullSettingsModal, SettingsTabId } from './components/FullSettingsModal.tsx';
import { PrizeWheelModal } from './components/PrizeWheelModal.tsx';
import { DiamondShopModal } from './components/DiamondShopModal.tsx';
import { UpdatesModal } from './components/UpdatesModal.tsx';
import {
  PlayerBonusWallet,
  RedeemCodeModal,
} from './components/RedeemCodeModal.tsx';
import {
  getCurrentUpdateState,
  SEEN_UPDATE_STORAGE_KEY,
} from './shared/seasonUpdates.ts';
import {
  FriendsSection,
  HistorySection,
  LeaderboardSection,
  ProfileSection,
  RoomsSection,
} from './components/LobbySections.tsx';

type OverlayView =
  | null
  | 'salas'
  | 'ranking'
  | 'historial'
  | 'recompensas'
  | 'ruleta'
  | 'tienda'
  | 'codigos'
  | 'novedades'
  | 'amigos'
  | 'ayuda'
  | 'perfil'
  | 'local';

function getOrCreateGuestId(): string {
  try {
    const saved = localStorage.getItem('domino_rd_guest_id');
    if (saved) return saved;
    const generated = `guest_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36).slice(-4)}`;
    localStorage.setItem('domino_rd_guest_id', generated);
    return generated;
  } catch {
    return `guest_${Math.random().toString(36).slice(2, 10)}`;
  }
}

function getSavedGuestProfile(): { name: string; avatarId: AvatarId } {
  try {
    const raw = localStorage.getItem('domino_rd_guest_profile');
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        name:
          typeof parsed.name === 'string' && parsed.name.trim()
            ? parsed.name.trim()
            : 'Jugador RD',
        avatarId: (['tigre', 'reina', 'campeon', 'estrella'].includes(parsed.avatarId)
          ? parsed.avatarId
          : 'tigre') as AvatarId,
      };
    }
  } catch {
    // Ignore storage issues
  }
  return { name: 'Jugador RD', avatarId: 'tigre' };
}

export default function App() {
  const [overlay, setOverlay] = useState<OverlayView>(null);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [guestProfile, setGuestProfile] = useState(getSavedGuestProfile);
  const guestIdRef = useRef<string>(getOrCreateGuestId());

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [createModalPrivate, setCreateModalPrivate] = useState(false);

  const [publicRooms, setPublicRooms] = useState<PublicRoomSummary[]>([]);
  const [onlineRoom, setOnlineRoom] = useState<ReturnType<typeof useLocalDominoGame>['localRoom']>(null);
  const [leaderboard, setLeaderboard] = useState<UserProfile[]>([]);
  const [history, setHistory] = useState<MatchHistoryRecord[]>([]);
  const [friends, setFriends] = useState<FriendEntry[]>([]);
  const [loadingData, setLoadingData] = useState(false);
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<SettingsTabId>('audio');
  const [bonusWallet, setBonusWallet] = useState<PlayerBonusWallet>({
    bonusCoins: 0,
    bonusDiamonds: 0,
    wheelTickets: 0,
    unlockedTables: [],
    redeemedCodes: [],
  });
  const [toast, setToast] = useState<string | null>(null);
  const [seenUpdateVersion, setSeenUpdateVersion] = useState(() => {
    try {
      return localStorage.getItem(SEEN_UPDATE_STORAGE_KEY) ?? '';
    } catch {
      return '';
    }
  });
  const currentUpdate = useMemo(() => getCurrentUpdateState(), []);
  const hasUnseenUpdate = seenUpdateVersion !== currentUpdate.version;

  const prevBoardLenRef = useRef<number>(0);
  const prevChatLenRef = useRef<number>(0);
  const prevStatusRef = useRef<string | null>(null);
  const recordedMatchKeyRef = useRef<string | null>(null);
  const pendingRoomCodeRef = useRef<string | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((curr) => (curr === message ? null : curr));
    }, 3400);
  }, []);

  const myPlayerId = firebaseUser ? `u_${firebaseUser.uid}` : guestIdRef.current;
  const myDisplayName = profile?.displayName ?? guestProfile.name;
  const myAvatarId = profile?.avatarId ?? guestProfile.avatarId;
  const isSignedIn = Boolean(firebaseUser);
  const emailVerified = Boolean(firebaseUser?.emailVerified);
  const levelInfo = useMemo(() => getLevelInfo(profile?.xp ?? 0), [profile?.xp]);
  const friendUids = useMemo(() => new Set(friends.map((f) => f.friendUid)), [friends]);

  const botSpeedMs =
    settings.botSpeed === 'fast' ? 350 : settings.botSpeed === 'relaxed' ? 1150 : 680;
  const localGame = useLocalDominoGame(myPlayerId, myDisplayName, myAvatarId, botSpeedMs);

  // Sync & persist audio/vibration/table/bachata settings
  useEffect(() => {
    saveSettings(settings);
    soundEngine.enabled = settings.soundEnabled;
    soundEngine.volume = settings.volume / 100;
    soundEngine.chatEnabled = settings.chatSoundEnabled && !settings.muteIncomingChat;
    soundEngine.vibrationEnabled = settings.vibrationEnabled;
    bachataEngine.setVolume(settings.musicVolume / 100);
    if (settings.musicEnabled) {
      bachataEngine.start(settings.bachataTrack, settings.musicVolume / 100);
    } else {
      bachataEngine.stop();
    }
  }, [settings]);

  // Stop music cleanly on unmount
  useEffect(() => () => bachataEngine.stop(), []);

  // Check URL invite parameter (?sala=CODIGO) and payment return status (?pago=...)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get('sala');
    if (code) {
      pendingRoomCodeRef.current = code.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
    }
    const pago = params.get('pago');
    const sessionId = params.get('session_id');
    if (pago === 'cancelado') {
      showToast('Compra de diamantes cancelada.');
      window.history.replaceState({}, '', window.location.pathname);
    } else if (pago === 'exito' && sessionId && /^cs_[a-zA-Z0-9_]+$/.test(sessionId)) {
      window.history.replaceState({}, '', window.location.pathname);
      const checkPayment = async () => {
        const user = auth.currentUser;
        if (!user) return;
        try {
          const token = await user.getIdToken();
          const resp = await fetch(
            `/api/shop/session-status?session_id=${encodeURIComponent(sessionId)}`,
            { headers: { Authorization: `Bearer ${token}` } }
          );
          if (resp.ok) {
            const info = (await resp.json()) as { paid?: boolean; totalDiamonds?: number };
            if (info.paid) {
              showToast(
                `Pago confirmado (${info.totalDiamonds ?? 0} diamantes). El acreditado automático requiere Firebase actualizado con Admin SDK.`
              );
            } else {
              showToast('Tu pago está pendiente de confirmación.');
            }
          }
        } catch {
          showToast('No se pudo verificar el estado del pago.');
        }
      };
      window.setTimeout(checkPayment, 1200);
    }
  }, [showToast]);

  // Subscribe to Firebase Auth & preload live stats/leaderboard for hub cards
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        try {
          const loaded = await ensureUserProfile(user);
          setProfile(loaded);
          if (user.emailVerified) {
            const [fList, lbList] = await Promise.all([
              fetchFriends(user.uid),
              fetchLeaderboard(),
            ]);
            setFriends(fList);
            setLeaderboard(lbList);
          } else {
            const lbList = await fetchLeaderboard();
            setLeaderboard(lbList);
          }
          // Load server-verified redeem-code wallet (tickets, exclusive tables, bonuses)
          try {
            const token = await user.getIdToken();
            const wResp = await fetch('/api/wallet', {
              headers: { Authorization: `Bearer ${token}` },
            });
            if (wResp.ok) {
              const wData = (await wResp.json()) as { wallet?: PlayerBonusWallet };
              if (wData.wallet) setBonusWallet(wData.wallet);
            }
          } catch {
            // Keep default empty bonus wallet on transient error
          }
        } catch {
          showToast('No se pudo cargar tu perfil en la nube.');
        }
      } else {
        setProfile(null);
        setFriends([]);
        setHistory([]);
        setLeaderboard([]);
        setBonusWallet({
          bonusCoins: 0,
          bonusDiamonds: 0,
          wheelTickets: 0,
          unlockedTables: [],
          redeemedCodes: [],
        });
      }
    });
    return unsub;
  }, [showToast]);

  // Connect WebSocket once
  useEffect(() => {
    socketClient.connect({
      onStatus: (connected) => {
        if (connected && pendingRoomCodeRef.current) {
          const code = pendingRoomCodeRef.current;
          pendingRoomCodeRef.current = null;
          socketClient.joinRoom(code);
        }
      },
      onRoomsList: (list) => setPublicRooms(list),
      onRoomState: (state) => {
        setOverlay(null);
        setOnlineRoom(state);
      },
      onRoomLeft: () => {
        setOnlineRoom(null);
        prevBoardLenRef.current = 0;
        prevChatLenRef.current = 0;
        prevStatusRef.current = null;
      },
      onError: (msg) => {
        if (
          (msg.includes('no encontrada') ||
            msg.includes('ya está llena') ||
            msg.includes('ya está en curso')) &&
          window.location.search.includes('sala=')
        ) {
          window.history.replaceState({}, '', window.location.pathname);
        }
        showToast(msg);
      },
    });
    return () => socketClient.disconnect();
  }, [showToast]);

  // Sync identity to WebSocket
  useEffect(() => {
    socketClient.identify({
      playerId: myPlayerId,
      uid: firebaseUser?.uid ?? null,
      displayName: myDisplayName,
      avatarId: myAvatarId,
    });
  }, [myPlayerId, firebaseUser?.uid, myDisplayName, myAvatarId]);

  // Audio feedback & match recording for online rooms
  useEffect(() => {
    if (!onlineRoom) return;

    const boardLen = onlineRoom.board.length;
    if (boardLen > prevBoardLenRef.current) {
      const latest = onlineRoom.board.find((b) => b.seq === boardLen);
      soundEngine.playTileClack(Boolean(latest?.isDouble));
    }
    prevBoardLenRef.current = boardLen;

    const chatLen = onlineRoom.chat.length;
    if (chatLen > prevChatLenRef.current) {
      const newest = onlineRoom.chat[chatLen - 1];
      if (!newest?.system && newest?.senderId !== myPlayerId && !settings.muteIncomingChat) {
        soundEngine.playChatPing();
      } else if (newest?.system && newest.text.includes('pasa.')) {
        soundEngine.playPassKnock();
      }
    }
    prevChatLenRef.current = chatLen;

    if (onlineRoom.status === 'round_over' && prevStatusRef.current !== 'round_over') {
      soundEngine.playWinFanfare();
    }

    if (
      onlineRoom.status === 'match_over' &&
      prevStatusRef.current !== 'match_over' &&
      onlineRoom.matchSummary
    ) {
      soundEngine.playWinFanfare();
      const matchKey = `${onlineRoom.code}_${onlineRoom.matchSummary.roundsPlayed}_${onlineRoom.scores.join('-')}`;
      if (profile && emailVerified && recordedMatchKeyRef.current !== matchKey) {
        const reward = onlineRoom.matchSummary.playerRewards[myPlayerId];
        if (reward) {
          recordedMatchKeyRef.current = matchKey;
          const prevLevel = profile.level;
          recordMatchResult({
            profile,
            roomCode: onlineRoom.code,
            mode: onlineRoom.mode,
            isPrivate: onlineRoom.isPrivate,
            result: reward.result,
            reason: onlineRoom.matchSummary.reason,
            finalScore: reward.finalScore,
            opponentScore: reward.opponentScore,
            coinsDelta: reward.coinsDelta,
            pointsDelta: reward.pointsDelta,
            roundsPlayed: onlineRoom.matchSummary.roundsPlayed,
            opponents: reward.opponents,
          })
            .then((updated) => {
              setProfile(updated);
              const xpGain = reward.result === 'win' ? 80 : 35;
              const lvlMsg =
                updated.level > prevLevel ? ` · ¡Nivel ${updated.level}!` : '';
              showToast(`Partida guardada: +${reward.pointsDelta} pts · +${xpGain} XP${lvlMsg}`);
            })
            .catch(() => {});
        }
      }
    }

    prevStatusRef.current = onlineRoom.status;
  }, [onlineRoom, myPlayerId, profile, emailVerified, showToast, settings.muteIncomingChat]);

  // Refresh data when opening modals
  useEffect(() => {
    if (!firebaseUser) return;
    if (overlay === 'ranking' || overlay === 'amigos') {
      setLoadingData(true);
      fetchLeaderboard()
        .then(setLeaderboard)
        .catch(() => showToast('No se pudo cargar la lista de jugadores.'))
        .finally(() => setLoadingData(false));
    } else if (overlay === 'historial') {
      setLoadingData(true);
      fetchMatchHistory(firebaseUser.uid)
        .then(setHistory)
        .catch(() => showToast('No se pudo cargar el historial.'))
        .finally(() => setLoadingData(false));
    }
  }, [overlay, firebaseUser, showToast]);

  const handleToggleSound = () => {
    setSettings((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }));
  };

  const handleToggleMusic = () => {
    setSettings((prev) => {
      const nextEnabled = !prev.musicEnabled;
      showToast(nextEnabled ? 'Bachata activada.' : 'Bachata en pausa.');
      return { ...prev, musicEnabled: nextEnabled };
    });
  };

  const handleUseWheelTicket = async (): Promise<boolean> => {
    if (!auth.currentUser) return false;
    try {
      const token = await auth.currentUser.getIdToken();
      const resp = await fetch('/api/wallet/use-ticket', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!resp.ok) return false;
      const data = (await resp.json()) as { wallet?: PlayerBonusWallet };
      if (data.wallet) setBonusWallet(data.wallet);
      return true;
    } catch {
      return false;
    }
  };

  const handleOpenSettings = (tab: SettingsTabId = 'audio') => {
    setSettingsTab(tab);
    setSettingsOpen(true);
  };

  const handleContinueAsGuest = (name: string, avatarId: AvatarId) => {
    const next = { name, avatarId };
    setGuestProfile(next);
    try {
      localStorage.setItem('domino_rd_guest_profile', JSON.stringify(next));
    } catch {
      // Ignore
    }
    showToast(`¡Bienvenido, ${name}!`);
  };

  const handleQuickPlayOnline = () => {
    const openMatch = publicRooms.find((r) => r.status === 'waiting' && r.stakeCoins === 0);
    if (openMatch) {
      socketClient.joinRoom(openMatch.code);
      showToast(`Entrando a la mesa ${openMatch.code}...`);
    } else {
      socketClient.createRoom({
        name: `Mesa de ${myDisplayName}`,
        mode: '2p',
        targetScore: 200,
        stakeCoins: 0,
        isPrivate: false,
      });
    }
  };

  const handleOpenCreate = (isPrivate: boolean) => {
    setCreateModalPrivate(isPrivate);
    setCreateModalOpen(true);
  };

  const handleCreateRoom = (params: {
    name: string;
    mode: GameMode;
    targetScore: TargetScore;
    stakeCoins: number;
    isPrivate: boolean;
  }) => {
    setOverlay(null);
    socketClient.createRoom(params);
  };

  const handleJoinRoom = (code: string) => {
    setOverlay(null);
    socketClient.joinRoom(code);
  };

  const handleSaveProfile = async (data: {
    displayName: string;
    avatarId: AvatarId;
    country: string;
    motto: string;
  }) => {
    if (!profile) return;
    await updateUserProfileInfo(profile, data);
    setProfile({ ...profile, ...data });
  };

  const handleClaimDaily = async () => {
    if (!profile) return;
    const res = await claimDailyCoinsBonus(profile);
    if (res.claimed) {
      setProfile({
        ...profile,
        coins: res.newCoins,
        diamonds: res.newDiamonds,
        lastDailyClaimDate: res.today,
      });
      showToast('¡Recibiste +350 monedas virtuales!');
    }
  };

  const handleExchangeDiamonds = async () => {
    if (!profile) return;
    const res = await exchangeDiamondsForCoins(profile);
    if (res.ok) {
      setProfile({ ...profile, coins: res.newCoins, diamonds: res.newDiamonds });
      showToast('Canje realizado: +500 monedas por 5 diamantes.');
    }
  };

  const handleWheelReward = async (coinsGain: number, diamondsDelta: number, label: string) => {
    if (!profile) return;
    const res = await applyWheelReward(profile, coinsGain, diamondsDelta);
    setProfile({ ...profile, coins: res.newCoins, diamonds: res.newDiamonds });
    showToast(`¡Ruleta: ${label}!`);
  };

  const handleAddFriend = async (player: UserProfile) => {
    if (!firebaseUser || !emailVerified) {
      showToast('Verifica tu correo para agregar amigos.');
      return;
    }
    const entry: FriendEntry = {
      friendUid: player.uid,
      displayName: player.displayName,
      avatarId: player.avatarId,
    };
    await addFriend(firebaseUser.uid, entry);
    setFriends((prev) => [...prev.filter((f) => f.friendUid !== player.uid), entry]);
    showToast(`${player.displayName} añadido a tus amigos.`);
  };

  const handleRemoveFriend = async (friendUid: string) => {
    if (!firebaseUser) return;
    await removeFriend(firebaseUser.uid, friendUid);
    setFriends((prev) => prev.filter((f) => f.friendUid !== friendUid));
  };

  const handleLogout = async () => {
    await logoutUser();
    showToast('Sesión cerrada.');
  };

  const winRate =
    profile && profile.gamesPlayed > 0
      ? Math.round((profile.wins / profile.gamesPlayed) * 100)
      : 0;

  // Render active online game table
  if (onlineRoom) {
    return (
      <>
        {toast && (
          <div className="fixed top-16 left-1/2 -translate-x-1/2 z-[60] px-4 py-2 rounded-lg bg-[#092e1f] border border-[#d4a948] text-xs font-medium text-[#f8f5ec] shadow-xl">
            {toast}
          </div>
        )}
        <GameTableView
          room={onlineRoom}
          myPlayerId={myPlayerId}
          soundEnabled={settings.soundEnabled}
          settings={settings}
          onOpenSettings={handleOpenSettings}
          onToggleSound={handleToggleSound}
          onToggleMusic={handleToggleMusic}
          onPlayTile={(tileId: string, side?: PlaySide) => socketClient.playTile(tileId, side)}
          onDrawTile={() => {
            soundEngine.playDraw();
            socketClient.drawTile();
          }}
          onPassTurn={() => {
            soundEngine.playPassKnock();
            socketClient.passTurn();
          }}
          onNextRound={() => socketClient.readyNextRound()}
          onRematch={() => {
            recordedMatchKeyRef.current = null;
            socketClient.requestRematch();
          }}
          onSendChat={(text) => socketClient.sendChat(text)}
          onLeave={() => {
            socketClient.leaveRoom();
            if (window.location.search.includes('sala=')) {
              window.history.replaceState({}, '', window.location.pathname);
            }
          }}
        />
        <FullSettingsModal
          open={settingsOpen}
          onClose={() => setSettingsOpen(false)}
          settings={settings}
          onChange={setSettings}
          unlockedTables={bonusWallet.unlockedTables}
          initialTab={settingsTab}
          onOpenProfile={() => {
            setSettingsOpen(false);
            showToast('Sal de la mesa para editar tu perfil.');
          }}
          isSignedIn={isSignedIn}
          onLogout={handleLogout}
          onLogin={() => {
            setSettingsOpen(false);
            setAuthModalOpen(true);
          }}
        />
      </>
    );
  }

  // Render active local bot game table
  if (localGame.localRoom) {
    return (
      <>
        {toast && (
          <div className="fixed top-16 left-1/2 -translate-x-1/2 z-[60] px-4 py-2 rounded-lg bg-[#092e1f] border border-[#d4a948] text-xs font-medium text-[#f8f5ec] shadow-xl">
            {toast}
          </div>
        )}
        <GameTableView
          room={localGame.localRoom}
          myPlayerId={myPlayerId}
          soundEnabled={settings.soundEnabled}
          settings={settings}
          onOpenSettings={handleOpenSettings}
          onToggleSound={handleToggleSound}
          onToggleMusic={handleToggleMusic}
          onPlayTile={localGame.playTile}
          onDrawTile={localGame.drawTile}
          onPassTurn={localGame.passTurn}
          onNextRound={localGame.nextRound}
          onRematch={localGame.rematch}
          onSendChat={localGame.sendChat}
          onLeave={localGame.exitLocalGame}
        />
        <FullSettingsModal
          open={settingsOpen}
          onClose={() => setSettingsOpen(false)}
          settings={settings}
          onChange={setSettings}
          unlockedTables={bonusWallet.unlockedTables}
          initialTab={settingsTab}
          onOpenProfile={() => {
            setSettingsOpen(false);
            showToast('Sal de la mesa para editar tu perfil.');
          }}
          isSignedIn={isSignedIn}
          onLogout={handleLogout}
          onLogin={() => {
            setSettingsOpen(false);
            setAuthModalOpen(true);
          }}
        />
      </>
    );
  }

  const handleOpenOverlay = (id: OverlayView) => {
    setOverlay(id);
    if (id === 'novedades') {
      setSeenUpdateVersion(currentUpdate.version);
      try {
        localStorage.setItem(SEEN_UPDATE_STORAGE_KEY, currentUpdate.version);
      } catch {
        // Ignore storage issues
      }
    }
  };

  const sideItems: { id: OverlayView; label: string; Icon: typeof Trophy; dot?: boolean }[] = [
    { id: 'novedades', label: 'Novedades', Icon: Sparkles, dot: hasUnseenUpdate },
    { id: 'codigos', label: 'Códigos', Icon: Ticket },
    { id: 'ranking', label: 'Ranking', Icon: Trophy },
    { id: 'historial', label: 'Historial', Icon: ScrollText },
    { id: 'ruleta', label: 'Ruleta', Icon: Disc3 },
    { id: 'tienda', label: 'Tienda', Icon: Gem },
    { id: 'recompensas', label: 'Recompensas', Icon: Gift },
    { id: 'amigos', label: 'Amigos', Icon: Users },
    { id: 'ayuda', label: 'Ayuda', Icon: HelpCircle },
  ];

  return (
    <div className="min-h-screen w-full hub-backdrop text-[#f8f5ec] flex flex-col justify-between relative overflow-x-hidden">
      {/* Live Toast */}
      {toast && (
        <div
          role="status"
          className="fixed top-20 left-1/2 -translate-x-1/2 z-[60] px-4 py-2.5 rounded-xl bg-[#092e1f] border border-[#e6c26e] text-xs sm:text-sm font-semibold text-[#f8f5ec] shadow-2xl max-w-[90vw] text-center"
        >
          {toast}
        </div>
      )}

      {/* Subtle Bottom-Left Domino Corner Props (Desktop) */}
      <div className="hidden lg:flex items-end gap-2 fixed bottom-5 left-6 z-0 pointer-events-none opacity-90">
        <div className="-rotate-12 translate-y-2 drop-shadow-[0_12px_20px_rgba(0,0,0,0.65)]">
          <DominoTileView a={6} b={6} orientation="vertical" size="md" />
        </div>
        <div className="rotate-6 drop-shadow-[0_12px_20px_rgba(0,0,0,0.65)]">
          <DominoTileView a={4} b={5} orientation="horizontal" size="md" />
        </div>
      </div>

      {/* ── TOP HUD BAR (Profile + Level/XP | Coins, Diamonds, Gear, Power) ── */}
      <header className="relative z-10 w-full max-w-[1440px] mx-auto px-3 sm:px-6 pt-3 sm:pt-4 flex items-center justify-between gap-3">
        {/* Top-Left Player Profile Capsule */}
        <button
          type="button"
          onClick={() => (isSignedIn ? setOverlay('perfil') : setAuthModalOpen(true))}
          className="flex items-center gap-2.5 sm:gap-3 pr-4 sm:pr-6 pl-1.5 py-1.5 rounded-full hub-panel hover:border-[#fff0a8] transition-colors cursor-pointer min-w-0 max-w-[240px] sm:max-w-[300px]"
        >
          <div className="relative shrink-0">
            <AvatarBadge avatarId={myAvatarId} name={myDisplayName} size="md" active />
            <Crown className="w-4 h-4 text-[#ffd23f] fill-[#ffd23f] absolute -top-1.5 left-1/2 -translate-x-1/2 drop-shadow" />
          </div>
          <div className="text-left min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <span className="text-sm sm:text-base font-bold text-white truncate">
                {myDisplayName}
              </span>
              {isSignedIn && <Crown className="w-3.5 h-3.5 text-[#ffd23f] fill-[#ffd23f] shrink-0" />}
            </div>
            <div className="text-[11px] font-medium text-[#f8f5ec]/85 tabular-nums">
              {profile ? `Nivel ${levelInfo.level}` : 'Invitado'}
            </div>
            <div className="mt-1 flex items-center gap-1.5">
              <div className="flex-1 h-1.5 rounded-full bg-black/45 overflow-hidden min-w-[56px]">
                <div
                  className="h-full bg-gradient-to-r from-[#df9d0f] to-[#ffe066]"
                  style={{ width: `${profile ? levelInfo.progressPct : 12}%` }}
                />
              </div>
              <span className="text-[10px] text-[#f8f5ec]/80 tabular-nums whitespace-nowrap hidden sm:inline">
                {profile ? `${levelInfo.currentXp}/${levelInfo.nextLevelXp} XP` : 'Acceder'}
              </span>
            </div>
          </div>
        </button>

        {/* Top-Right Currency + Settings + Auth */}
        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          {/* Coins */}
          <div className="flex items-center gap-1.5 sm:gap-2 pl-2 pr-1 py-1 rounded-full hub-panel">
            <Coins className="w-4 h-4 sm:w-5 sm:h-5 text-[#ffd23f] shrink-0" />
            <span className="text-xs sm:text-sm font-bold text-white tabular-nums">
              {profile ? (profile.coins + bonusWallet.bonusCoins).toLocaleString() : '—'}
            </span>
            <button
              type="button"
              onClick={() => setOverlay('recompensas')}
              className="w-6 h-6 rounded-full bg-[#22c55e] hover:bg-[#4ade80] text-white flex items-center justify-center cursor-pointer shrink-0"
              aria-label="Obtener monedas"
            >
              <Plus className="w-3.5 h-3.5 stroke-[3]" />
            </button>
          </div>

          {/* Diamonds */}
          <div className="flex items-center gap-1.5 sm:gap-2 pl-2 pr-1 py-1 rounded-full hub-panel">
            <Gem className="w-4 h-4 sm:w-5 sm:h-5 text-[#60a5fa] shrink-0" />
            <span className="text-xs sm:text-sm font-bold text-white tabular-nums">
              {profile ? (profile.diamonds + bonusWallet.bonusDiamonds).toLocaleString() : '—'}
            </span>
            <button
              type="button"
              onClick={() => setOverlay('tienda')}
              className="w-6 h-6 rounded-full bg-[#22c55e] hover:bg-[#4ade80] text-white flex items-center justify-center cursor-pointer shrink-0"
              aria-label="Comprar diamantes con dinero real"
            >
              <Plus className="w-3.5 h-3.5 stroke-[3]" />
            </button>
          </div>

          {/* Bachata Music Toggle */}
          <button
            type="button"
            onClick={handleToggleMusic}
            className={`w-9 h-9 sm:w-10 sm:h-10 rounded-full hub-panel flex items-center justify-center cursor-pointer shrink-0 transition-colors ${
              settings.musicEnabled
                ? 'text-[#ffd23f] border-[#ffd23f]'
                : 'text-white/80 hover:border-[#fff0a8]'
            }`}
            aria-label={settings.musicEnabled ? 'Pausar música Bachata' : 'Reproducir música Bachata'}
            title={settings.musicEnabled ? 'Bachata sonando' : 'Activar Bachata'}
          >
            <Music className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>

          {/* Settings Gear */}
          <button
            type="button"
            onClick={() => handleOpenSettings('audio')}
            className="w-9 h-9 sm:w-10 sm:h-10 rounded-full hub-panel flex items-center justify-center text-white hover:border-[#fff0a8] cursor-pointer shrink-0"
            aria-label="Ajustes"
          >
            <Settings className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>

          {/* Power / Auth */}
          <button
            type="button"
            onClick={() => (isSignedIn ? handleLogout() : setAuthModalOpen(true))}
            className="w-9 h-9 sm:w-10 sm:h-10 rounded-full hub-panel flex items-center justify-center text-white hover:border-[#fff0a8] cursor-pointer shrink-0"
            aria-label={isSignedIn ? 'Cerrar sesión' : 'Iniciar sesión'}
            title={isSignedIn ? 'Cerrar sesión' : 'Iniciar sesión'}
          >
            <Power className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>
        </div>
      </header>

      {/* ── MAIN 3-COLUMN GAME HUB STAGE ── */}
      <main className="relative z-10 flex-1 w-full max-w-[1440px] mx-auto px-3 sm:px-6 py-4 sm:py-6 flex flex-col lg:grid lg:grid-cols-[200px_1fr_280px] gap-5 lg:gap-6 items-center">
        {/* Left Vertical Menu Buttons (Desktop) */}
        <aside className="hidden lg:flex flex-col gap-3 w-full self-center">
          {sideItems.map(({ id, label, Icon, dot }) => (
            <button
              key={id}
              type="button"
              onClick={() => handleOpenOverlay(id)}
              className="relative w-full flex items-center gap-3 px-4 py-3 rounded-xl hub-side-btn text-white font-semibold text-sm cursor-pointer"
            >
              <Icon className="w-5 h-5 text-[#ffd23f] shrink-0" />
              <span className="truncate">{label}</span>
              {dot && (
                <span
                  className="ml-auto w-2.5 h-2.5 rounded-full bg-[#4ade80] shadow-[0_0_8px_#4ade80] shrink-0"
                  aria-label="Nueva actualización"
                />
              )}
            </button>
          ))}
        </aside>

        {/* Center Stage: Crowned Logo + 2x2 Glossy Mode Buttons */}
        <section className="w-full flex flex-col items-center justify-center gap-6 sm:gap-7">
          <DominoRdLogo />

          {/* 2x2 Action Buttons matching screenshot */}
          <div className="w-full max-w-2xl grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4">
            {/* Green: Jugar en Línea */}
            <button
              type="button"
              onClick={handleQuickPlayOnline}
              className="hub-cta-green hub-cta-press rounded-2xl px-4 sm:px-5 py-3.5 sm:py-4 flex items-center gap-3.5 text-left cursor-pointer"
            >
              <div className="w-11 h-11 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                <Users className="w-7 h-7 text-white" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-lg sm:text-xl font-extrabold text-white leading-tight drop-shadow">
                  Jugar en Línea
                </div>
                <div className="text-xs text-white/90 truncate">
                  Con jugadores de todo el mundo
                </div>
              </div>
              <ChevronRight className="w-6 h-6 text-white shrink-0" />
            </button>

            {/* Blue: Crear Sala */}
            <button
              type="button"
              onClick={() => handleOpenCreate(true)}
              className="hub-cta-blue hub-cta-press rounded-2xl px-4 sm:px-5 py-3.5 sm:py-4 flex items-center gap-3.5 text-left cursor-pointer"
            >
              <div className="w-11 h-11 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                <DoorOpen className="w-7 h-7 text-white" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-lg sm:text-xl font-extrabold text-white leading-tight drop-shadow">
                  Crear Sala
                </div>
                <div className="text-xs text-white/90 truncate">
                  Invita a tus amigos
                </div>
              </div>
              <ChevronRight className="w-6 h-6 text-white shrink-0" />
            </button>

            {/* Purple: Salas Públicas */}
            <button
              type="button"
              onClick={() => {
                socketClient.refreshRooms();
                setOverlay('salas');
              }}
              className="hub-cta-purple hub-cta-press rounded-2xl px-4 sm:px-5 py-3.5 sm:py-4 flex items-center gap-3.5 text-left cursor-pointer"
            >
              <div className="w-11 h-11 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                <Globe className="w-7 h-7 text-white" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-lg sm:text-xl font-extrabold text-white leading-tight drop-shadow">
                  Salas Públicas
                </div>
                <div className="text-xs text-white/90 truncate">
                  Únete a una partida ({publicRooms.filter((r) => r.status === 'waiting').length})
                </div>
              </div>
              <ChevronRight className="w-6 h-6 text-white shrink-0" />
            </button>

            {/* Gold: Juego Local */}
            <button
              type="button"
              onClick={() => setOverlay('local')}
              className="hub-cta-gold hub-cta-press rounded-2xl px-4 sm:px-5 py-3.5 sm:py-4 flex items-center gap-3.5 text-left cursor-pointer"
            >
              <div className="w-11 h-11 rounded-xl bg-black/10 flex items-center justify-center shrink-0">
                <Dices className="w-7 h-7 text-white drop-shadow" />
              </div>
              <div className="flex-1 min-w-0">
                <div
                  className="text-lg sm:text-xl font-extrabold text-white leading-tight"
                  style={{ textShadow: '0 2px 4px rgba(0,0,0,0.45)' }}
                >
                  Juego Local
                </div>
                <div className="text-xs text-white/95 font-medium truncate">
                  2 o 4 jugadores
                </div>
              </div>
              <ChevronRight className="w-6 h-6 text-white shrink-0" />
            </button>
          </div>

          {/* Mobile Horizontal Quick-Menu Strip */}
          <div className="lg:hidden w-full flex items-center gap-2 overflow-x-auto no-scrollbar py-1">
            {sideItems.map(({ id, label, Icon, dot }) => (
              <button
                key={id}
                type="button"
                onClick={() => handleOpenOverlay(id)}
                className="relative flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl hub-side-btn text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Icon className="w-4 h-4 text-[#ffd23f]" />
                <span>{label}</span>
                {dot && (
                  <span className="w-2 h-2 rounded-full bg-[#4ade80] shadow-[0_0_6px_#4ade80]" />
                )}
              </button>
            ))}
          </div>
        </section>

        {/* Right Sidebar: Tu Estadística + Top Jugadores */}
        <aside className="w-full max-w-md lg:max-w-none flex flex-col sm:flex-row lg:flex-col gap-4 self-center">
          {/* Card 1: Tu Estadística */}
          <div className="flex-1 hub-panel rounded-2xl p-4 space-y-3">
            <div className="flex items-center gap-2 border-b border-[#e6c26e]/25 pb-2">
              <Star className="w-5 h-5 text-[#ffd23f] fill-[#ffd23f]" />
              <h2 className="text-base font-bold text-[#ffd23f]">Tu Estadística</h2>
            </div>
            <div className="flex items-center justify-between gap-3">
              <div className="flex-1 space-y-1.5 text-xs tabular-nums">
                <div className="flex justify-between gap-2">
                  <span className="text-[#f8f5ec]/80">Partidas Ganadas:</span>
                  <span className="font-bold text-white">{profile ? profile.wins : 0}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#f8f5ec]/80">Partidas Jugadas:</span>
                  <span className="font-bold text-white">{profile ? profile.gamesPlayed : 0}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#f8f5ec]/80">Win Rate:</span>
                  <span className="font-bold text-[#e6c26e]">{winRate}%</span>
                </div>
              </div>
              {/* Gold Medal Badge */}
              <div className="w-12 h-12 rounded-full bg-gradient-to-br from-[#fff0a8] via-[#f2b705] to-[#a66b00] border-2 border-[#fff3bd] flex items-center justify-center shrink-0 shadow-lg">
                <Star className="w-6 h-6 text-[#784b00] fill-[#784b00]" />
              </div>
            </div>
          </div>

          {/* Card 2: Top Jugadores */}
          <div className="flex-1 hub-panel rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-[#e6c26e]/25 pb-2">
              <div className="flex items-center gap-2">
                <Crown className="w-5 h-5 text-[#ffd23f] fill-[#ffd23f]" />
                <h2 className="text-base font-bold text-[#ffd23f]">Top Jugadores</h2>
              </div>
              <button
                type="button"
                onClick={() => setOverlay('ranking')}
                className="text-[11px] text-[#f8f5ec]/75 hover:text-[#ffd23f] cursor-pointer"
              >
                Ver todo
              </button>
            </div>

            {!isSignedIn ? (
              <div className="py-4 text-center space-y-2.5">
                <p className="text-xs text-[#f8f5ec]/75">
                  Inicia sesión para ver la clasificación real de jugadores.
                </p>
                <button
                  type="button"
                  onClick={() => setAuthModalOpen(true)}
                  className="px-4 py-1.5 rounded-lg bg-[#d4a948] text-[#061f15] text-xs font-bold hover:bg-[#e6c26e] cursor-pointer"
                >
                  Iniciar sesión
                </button>
              </div>
            ) : leaderboard.length === 0 ? (
              <p className="py-4 text-center text-xs text-[#f8f5ec]/70">
                Juega tu primera partida para liderar el ranking.
              </p>
            ) : (
              <div className="space-y-1.5">
                {leaderboard.slice(0, 5).map((p, idx) => {
                  const isMe = p.uid === firebaseUser?.uid;
                  return (
                    <div
                      key={p.uid}
                      className={`flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg text-xs ${
                        isMe
                          ? 'bg-gradient-to-r from-[#d4a948]/40 to-[#a66b00]/25 border border-[#ffd23f]/60'
                          : 'hover:bg-white/5'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="w-4 font-bold text-[#ffd23f] tabular-nums shrink-0">
                          {idx + 1}
                        </span>
                        <AvatarBadge avatarId={p.avatarId} name={p.displayName} size="xs" />
                        <span className="font-semibold text-white truncate">
                          {p.displayName}
                        </span>
                      </div>
                      <span className="font-bold text-[#ffd23f] tabular-nums shrink-0">
                        {p.points.toLocaleString()}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </aside>
      </main>

      {/* ── BOTTOM UPDATE PILL + WELCOME RIBBON + DOMINICAN FLAG ── */}
      <footer className="relative z-10 w-full max-w-[1440px] mx-auto px-4 sm:px-6 pb-4 pt-1 flex flex-wrap items-center justify-between gap-2.5">
        <button
          type="button"
          onClick={() => handleOpenOverlay('novedades')}
          className="flex items-center gap-2 px-3.5 py-2 rounded-full hub-panel hover:border-[#fff0a8] transition-colors cursor-pointer text-xs text-white"
        >
          <Sparkles className="w-4 h-4 text-[#ffd23f] shrink-0" />
          <span className="font-bold text-[#ffd23f]">{currentUpdate.version}</span>
          <span className="text-[#f8f5ec]/80 whitespace-nowrap">
            · Próxima en {currentUpdate.daysLeft}d {currentUpdate.hoursLeft}h
          </span>
          {hasUnseenUpdate && (
            <span className="w-2 h-2 rounded-full bg-[#4ade80] shadow-[0_0_6px_#4ade80]" />
          )}
        </button>

        <div className="flex items-center gap-3 px-4 py-2 rounded-full hub-panel ml-auto">
          <Star className="w-4 h-4 text-[#ffd23f] fill-[#ffd23f] shrink-0" />
          <span className="text-xs sm:text-sm font-semibold text-white whitespace-nowrap">
            ¡Bienvenido, {myDisplayName}!
          </span>
          <DominicanFlagSvg className="w-8 h-5 rounded-sm shadow shrink-0" />
        </div>
      </footer>

      {/* ── SECTION OVERLAY MODALS ── */}
      <HubOverlayModal
        open={overlay === 'salas'}
        title="Salas Públicas"
        onClose={() => setOverlay(null)}
      >
        <RoomsSection
          rooms={publicRooms}
          onJoinRoom={handleJoinRoom}
          onOpenCreate={handleOpenCreate}
          onRefresh={() => socketClient.refreshRooms()}
        />
      </HubOverlayModal>

      <HubOverlayModal
        open={overlay === 'ranking'}
        title="Ranking Global"
        onClose={() => setOverlay(null)}
      >
        <LeaderboardSection
          players={leaderboard}
          currentUid={firebaseUser?.uid ?? null}
          friendUids={friendUids}
          isSignedIn={isSignedIn}
          onAddFriend={handleAddFriend}
          onPromptLogin={() => {
            setOverlay(null);
            setAuthModalOpen(true);
          }}
          loading={loadingData}
        />
      </HubOverlayModal>

      <HubOverlayModal
        open={overlay === 'amigos'}
        title="Amigos"
        onClose={() => setOverlay(null)}
      >
        <FriendsSection
          friends={friends}
          players={leaderboard}
          currentUid={firebaseUser?.uid ?? null}
          friendUids={friendUids}
          isSignedIn={isSignedIn}
          onAddFriend={handleAddFriend}
          onRemoveFriend={handleRemoveFriend}
          onOpenPrivateRoom={() => {
            setOverlay(null);
            handleOpenCreate(true);
          }}
          onPromptLogin={() => {
            setOverlay(null);
            setAuthModalOpen(true);
          }}
        />
      </HubOverlayModal>

      <HubOverlayModal
        open={overlay === 'historial'}
        title="Historial de Partidas"
        onClose={() => setOverlay(null)}
      >
        <HistorySection
          matches={history}
          isSignedIn={isSignedIn}
          loading={loadingData}
          onPromptLogin={() => {
            setOverlay(null);
            setAuthModalOpen(true);
          }}
        />
      </HubOverlayModal>

      <HubOverlayModal
        open={overlay === 'perfil'}
        title="Perfil y Nivel"
        onClose={() => setOverlay(null)}
      >
        <ProfileSection
          profile={profile}
          friends={friends}
          isSignedIn={isSignedIn}
          emailVerified={emailVerified}
          onSaveProfile={handleSaveProfile}
          onClaimDaily={handleClaimDaily}
          onExchangeDiamonds={handleExchangeDiamonds}
          onRemoveFriend={handleRemoveFriend}
          onLogout={handleLogout}
          onPromptLogin={() => {
            setOverlay(null);
            setAuthModalOpen(true);
          }}
        />
      </HubOverlayModal>

      <RewardsModal
        open={overlay === 'recompensas'}
        onClose={() => setOverlay(null)}
        profile={profile}
        isSignedIn={isSignedIn}
        emailVerified={emailVerified}
        onClaimDaily={handleClaimDaily}
        onExchangeDiamonds={handleExchangeDiamonds}
        onOpenWheel={() => setOverlay('ruleta')}
        onOpenShop={() => setOverlay('tienda')}
        onPromptLogin={() => setAuthModalOpen(true)}
      />

      <DiamondShopModal
        open={overlay === 'tienda'}
        onClose={() => setOverlay(null)}
        profile={profile}
        isSignedIn={isSignedIn}
        emailVerified={emailVerified}
        onPromptLogin={() => {
          setOverlay(null);
          setAuthModalOpen(true);
        }}
      />

      <PrizeWheelModal
        open={overlay === 'ruleta'}
        onClose={() => setOverlay(null)}
        profile={profile}
        isSignedIn={isSignedIn}
        emailVerified={emailVerified}
        wheelTickets={bonusWallet.wheelTickets}
        onUseTicket={handleUseWheelTicket}
        onClaimReward={handleWheelReward}
        onOpenShop={() => setOverlay('tienda')}
        onPromptLogin={() => {
          setOverlay(null);
          setAuthModalOpen(true);
        }}
      />

      <RedeemCodeModal
        open={overlay === 'codigos'}
        onClose={() => setOverlay(null)}
        isSignedIn={isSignedIn}
        emailVerified={emailVerified}
        wallet={bonusWallet}
        onWalletUpdated={(next) => {
          setBonusWallet(next);
          showToast('¡Código canjeado! Tus premios ya están listos.');
        }}
        onApplyExclusiveTable={(tableId) => {
          setSettings((prev) => ({ ...prev, tableTheme: tableId }));
          showToast('Mesa Corona Dorada VIP activada.');
        }}
        onOpenWheel={() => setOverlay('ruleta')}
        onPromptLogin={() => {
          setOverlay(null);
          setAuthModalOpen(true);
        }}
      />

      <UpdatesModal
        open={overlay === 'novedades'}
        onClose={() => setOverlay(null)}
        onApplyFeaturedStyle={(tableTheme, tileStyle, title) => {
          setSettings((prev) => ({ ...prev, tableTheme, tileStyle }));
          showToast(`Diseño ${title} aplicado a tu mesa.`);
        }}
      />

      <HelpModal open={overlay === 'ayuda'} onClose={() => setOverlay(null)} />

      <LocalGameModal
        open={overlay === 'local'}
        onClose={() => setOverlay(null)}
        onStart={(mode, targetScore) => localGame.startLocalGame(mode, targetScore)}
      />

      <FullSettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={settings}
        onChange={setSettings}
        unlockedTables={bonusWallet.unlockedTables}
        onOpenRedeem={() => setOverlay('codigos')}
        initialTab={settingsTab}
        onOpenProfile={() => {
          setSettingsOpen(false);
          if (isSignedIn) setOverlay('perfil');
          else setAuthModalOpen(true);
        }}
        isSignedIn={isSignedIn}
        onLogout={handleLogout}
        onLogin={() => {
          setSettingsOpen(false);
          setAuthModalOpen(true);
        }}
      />

      <AuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onContinueAsGuest={handleContinueAsGuest}
        defaultGuestName={guestProfile.name}
        defaultAvatarId={guestProfile.avatarId}
      />

      <CreateRoomModal
        open={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        defaultIsPrivate={createModalPrivate}
        availableCoins={profile?.coins ?? 0}
        isSignedIn={isSignedIn && emailVerified}
        onCreate={handleCreateRoom}
      />
    </div>
  );
}
