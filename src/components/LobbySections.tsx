import React, { useState } from 'react';
import {
  Users,
  Plus,
  Lock,
  Trophy,
  History,
  UserPlus,
  Trash2,
  Gift,
  LogOut,
  Save,
  RefreshCw,
  Gem,
  Coins,
  ArrowRightLeft,
} from 'lucide-react';
import {
  AVATAR_ASSETS,
  AVATAR_IDS,
  AvatarId,
  FriendEntry,
  getLevelInfo,
  MatchHistoryRecord,
  PublicRoomSummary,
  UserProfile,
} from '../shared/dominoTypes.ts';
import { AvatarBadge } from './AvatarBadge.tsx';

/* ── PUBLIC ROOMS ── */
interface RoomsSectionProps {
  rooms: PublicRoomSummary[];
  onJoinRoom: (code: string) => void;
  onOpenCreate: (isPrivate: boolean) => void;
  onRefresh: () => void;
}

export const RoomsSection: React.FC<RoomsSectionProps> = ({
  rooms,
  onJoinRoom,
  onOpenCreate,
  onRefresh,
}) => {
  const [joinCode, setJoinCode] = useState('');
  const [modeFilter, setModeFilter] = useState<'all' | '2p' | '4p'>('all');

  const filtered = rooms.filter((r) => modeFilter === 'all' || r.mode === modeFilter);

  const handleJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (joinCode.trim().length >= 4) {
      onJoinRoom(joinCode.trim());
    }
  };

  return (
    <section className="space-y-6 animate-subtle-rise">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#f8f5ec]/12 pb-5">
        <div>
          <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#f8f5ec]">
            Salas públicas
          </h2>
          <p className="text-sm text-[#f8f5ec]/70 mt-1">
            Únete a una mesa activa en tiempo real o entra con un código privado.
          </p>
        </div>

        <form onSubmit={handleJoinSubmit} className="flex items-center gap-2 shrink-0">
          <input
            type="text"
            maxLength={10}
            value={joinCode}
            onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
            placeholder="Código de sala"
            className="w-36 sm:w-44 px-3.5 py-2.5 rounded-lg bg-[#092e1f] border border-[#f8f5ec]/20 text-sm text-[#f8f5ec] uppercase placeholder:normal-case placeholder:text-[#f8f5ec]/40 focus:outline-none focus:border-[#d4a948]"
          />
          <button
            type="submit"
            className="px-4 py-2.5 rounded-lg bg-[#f8f5ec] text-[#061f15] font-semibold text-sm hover:bg-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Entrar
          </button>
        </form>
      </div>

      {/* Interactive Filter Tabs + Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-[#092e1f] border border-[#f8f5ec]/10 rounded-lg">
          {(
            [
              ['all', 'Todas'],
              ['2p', '2 jugadores'],
              ['4p', '4 jugadores'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setModeFilter(id)}
              className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                modeFilter === id
                  ? 'bg-[#d4a948] text-[#061f15]'
                  : 'text-[#f8f5ec]/75 hover:text-[#f8f5ec]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onRefresh}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#f8f5ec]/15 text-xs font-medium text-[#f8f5ec]/80 hover:text-[#f8f5ec] hover:border-[#d4a948]/50 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Actualizar</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenCreate(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#d4a948]/45 text-xs font-semibold text-[#e6c26e] hover:bg-[#d4a948]/10 cursor-pointer whitespace-nowrap"
          >
            <Lock className="w-3.5 h-3.5" />
            <span>Sala privada</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenCreate(false)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#d4a948] text-[#061f15] text-xs font-bold hover:bg-[#e6c26e] cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Crear mesa</span>
          </button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="py-16 px-6 rounded-2xl border border-dashed border-[#f8f5ec]/18 bg-[#092e1f]/45 text-center">
          <Users className="w-9 h-9 text-[#d4a948]/70 mx-auto mb-3" />
          <h3 className="font-display text-2xl font-semibold text-[#f8f5ec] mb-1">
            Aún no hay mesas públicas abiertas
          </h3>
          <p className="text-sm text-[#f8f5ec]/65 mb-5 max-w-md mx-auto">
            Abre una mesa pública o privada y comparte el enlace con tus amigos desde cualquier PC, Android o iPhone.
          </p>
          <button
            type="button"
            onClick={() => onOpenCreate(false)}
            className="px-5 py-2.5 rounded-lg bg-[#d4a948] text-[#061f15] text-sm font-semibold hover:bg-[#e6c26e] cursor-pointer"
          >
            Crear primera mesa
          </button>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((room) => (
            <div
              key={room.code}
              className="p-5 rounded-xl bg-[#092e1f]/80 border border-[#f8f5ec]/12 hover:border-[#d4a948]/45 transition-colors flex flex-col justify-between gap-4"
            >
              <div>
                <div className="text-xs text-[#e6c26e]/90 mb-1 tabular-nums">
                  {room.mode === '2p' ? '2 jugadores' : '4 jugadores'} · {room.targetScore} pts · Código {room.code}
                </div>
                <h3 className="text-lg font-semibold text-[#f8f5ec] truncate">
                  {room.name}
                </h3>
                <p className="text-xs text-[#f8f5ec]/65 mt-1 tabular-nums">
                  Anfitrión: {room.hostName} ·{' '}
                  {room.stakeCoins > 0 ? `${room.stakeCoins} monedas` : 'Partida amistosa'}
                </p>
              </div>
              <div className="flex items-center justify-between pt-3 border-t border-[#f8f5ec]/10">
                <span className="text-xs text-[#f8f5ec]/80 tabular-nums">
                  {room.playerCount}/{room.maxPlayers} sentados ·{' '}
                  {room.status === 'waiting' ? 'Abierta' : 'En juego'}
                </span>
                <button
                  type="button"
                  disabled={room.status !== 'waiting'}
                  onClick={() => onJoinRoom(room.code)}
                  className="px-4 py-2 rounded-lg bg-[#d4a948] text-[#061f15] text-xs font-bold hover:bg-[#e6c26e] disabled:opacity-40 cursor-pointer"
                >
                  Unirse
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
};

/* ── LEADERBOARD ── */
interface LeaderboardSectionProps {
  players: UserProfile[];
  currentUid: string | null;
  friendUids: Set<string>;
  isSignedIn: boolean;
  onAddFriend: (player: UserProfile) => void;
  onPromptLogin: () => void;
  loading: boolean;
}

export const LeaderboardSection: React.FC<LeaderboardSectionProps> = ({
  players,
  currentUid,
  friendUids,
  isSignedIn,
  onAddFriend,
  onPromptLogin,
  loading,
}) => {
  return (
    <section className="space-y-6 animate-subtle-rise">
      <div className="border-b border-[#f8f5ec]/12 pb-5">
        <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#f8f5ec]">
          Ranking global
        </h2>
        <p className="text-sm text-[#f8f5ec]/70 mt-1">
          Clasificación de jugadores por puntos acumulados, nivel y victorias online.
        </p>
      </div>

      {!isSignedIn ? (
        <div className="py-14 px-6 rounded-2xl border border-[#f8f5ec]/12 bg-[#092e1f]/50 text-center">
          <Trophy className="w-9 h-9 text-[#d4a948] mx-auto mb-3" />
          <p className="text-sm text-[#f8f5ec]/80 mb-5">
            Inicia sesión para ver el ranking actualizado y agregar amigos.
          </p>
          <button
            type="button"
            onClick={onPromptLogin}
            className="px-5 py-2.5 rounded-lg bg-[#d4a948] text-[#061f15] text-sm font-semibold hover:bg-[#e6c26e] cursor-pointer"
          >
            Iniciar sesión
          </button>
        </div>
      ) : loading ? (
        <div className="py-14 text-center text-sm text-[#f8f5ec]/65">
          Cargando ranking...
        </div>
      ) : players.length === 0 ? (
        <div className="py-14 text-center text-sm text-[#f8f5ec]/65">
          Aún no hay jugadores registrados en la tabla.
        </div>
      ) : (
        <div className="rounded-xl border border-[#f8f5ec]/12 bg-[#092e1f]/70 overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[600px]">
            <thead>
              <tr className="border-b border-[#f8f5ec]/12 text-xs text-[#f8f5ec]/60">
                <th className="py-3.5 px-4 font-medium">#</th>
                <th className="py-3.5 px-4 font-medium">Jugador</th>
                <th className="py-3.5 px-4 font-medium text-right">Nivel</th>
                <th className="py-3.5 px-4 font-medium text-right">Puntos</th>
                <th className="py-3.5 px-4 font-medium text-right">Victorias</th>
                <th className="py-3.5 px-4 font-medium text-right">Monedas</th>
                <th className="py-3.5 px-4 font-medium text-right">Acción</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f8f5ec]/8 text-sm">
              {players.map((p, idx) => {
                const isMe = p.uid === currentUid;
                const isFriend = friendUids.has(p.uid);
                const lvl = getLevelInfo(p.xp);
                return (
                  <tr
                    key={p.uid}
                    className={isMe ? 'bg-[#d4a948]/10' : 'hover:bg-[#f8f5ec]/[0.03]'}
                  >
                    <td className="py-3 px-4 tabular-nums font-semibold text-[#e6c26e]">
                      {idx + 1}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <AvatarBadge avatarId={p.avatarId} name={p.displayName} size="sm" />
                        <div className="min-w-0">
                          <div className="font-semibold text-[#f8f5ec] truncate">
                            {p.displayName} {isMe && <span className="text-xs text-[#e6c26e]">(Tú)</span>}
                          </div>
                          <div className="text-xs text-[#f8f5ec]/55 truncate max-w-[200px]">
                            {p.country} · {lvl.title}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums font-semibold text-[#f8f5ec]">
                      Nv. {lvl.level}
                    </td>
                    <td className="py-3 px-4 text-right font-bold tabular-nums text-[#e6c26e]">
                      {p.points}
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums text-[#f8f5ec]/90">
                      {p.wins}/{p.gamesPlayed}
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums text-[#f8f5ec]/80">
                      {p.coins}
                    </td>
                    <td className="py-3 px-4 text-right">
                      {!isMe && !isFriend ? (
                        <button
                          type="button"
                          onClick={() => onAddFriend(p)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#e6c26e] hover:underline cursor-pointer"
                        >
                          <UserPlus className="w-3.5 h-3.5" />
                          <span>Agregar</span>
                        </button>
                      ) : isFriend ? (
                        <span className="text-xs text-[#f8f5ec]/50">Amigo</span>
                      ) : (
                        <span className="text-xs text-[#f8f5ec]/35">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
};

/* ── DEDICATED FRIENDS SECTION ── */
interface FriendsSectionProps {
  friends: FriendEntry[];
  players: UserProfile[];
  currentUid: string | null;
  friendUids: Set<string>;
  isSignedIn: boolean;
  onAddFriend: (player: UserProfile) => void;
  onRemoveFriend: (friendUid: string) => Promise<void>;
  onOpenPrivateRoom: () => void;
  onPromptLogin: () => void;
}

export const FriendsSection: React.FC<FriendsSectionProps> = ({
  friends,
  players,
  currentUid,
  friendUids,
  isSignedIn,
  onAddFriend,
  onRemoveFriend,
  onOpenPrivateRoom,
  onPromptLogin,
}) => {
  const [search, setSearch] = useState('');

  if (!isSignedIn) {
    return (
      <section className="py-16 px-6 rounded-2xl border border-[#f8f5ec]/12 bg-[#092e1f]/50 text-center animate-subtle-rise">
        <Users className="w-9 h-9 text-[#d4a948] mx-auto mb-3" />
        <h2 className="font-display text-3xl font-bold text-[#f8f5ec] mb-2">
          Tus amigos en línea
        </h2>
        <p className="text-sm text-[#f8f5ec]/75 mb-6 max-w-md mx-auto">
          Inicia sesión para agregar jugadores del ranking, guardar tus amigos y abrir salas privadas en segundos.
        </p>
        <button
          type="button"
          onClick={onPromptLogin}
          className="px-6 py-3 rounded-lg bg-[#d4a948] text-[#061f15] text-sm font-semibold hover:bg-[#e6c26e] cursor-pointer"
        >
          Iniciar sesión
        </button>
      </section>
    );
  }

  const q = search.trim().toLowerCase();
  const suggestions = players.filter(
    (p) =>
      p.uid !== currentUid &&
      !friendUids.has(p.uid) &&
      (!q || p.displayName.toLowerCase().includes(q))
  );

  return (
    <section className="space-y-6 animate-subtle-rise">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#f8f5ec]/12 pb-5">
        <div>
          <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#f8f5ec]">
            Amigos ({friends.length})
          </h2>
          <p className="text-sm text-[#f8f5ec]/70 mt-1">
            Guarda tus rivales y compañeros favoritos e invítalos a una sala privada.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenPrivateRoom}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#d4a948] text-[#061f15] text-xs font-bold hover:bg-[#e6c26e] cursor-pointer whitespace-nowrap shrink-0"
        >
          <Lock className="w-3.5 h-3.5" />
          <span>Crear sala privada</span>
        </button>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Saved Friends List */}
        <div className="p-6 rounded-2xl bg-[#092e1f]/80 border border-[#f8f5ec]/12 space-y-4">
          <h3 className="font-display text-2xl font-bold text-[#f8f5ec]">
            Lista guardada
          </h3>
          {friends.length === 0 ? (
            <div className="py-10 text-center text-sm text-[#f8f5ec]/55">
              Todavía no tienes amigos guardados. Agrega jugadores desde la lista de sugerencias o el ranking.
            </div>
          ) : (
            <div className="space-y-2.5">
              {friends.map((f) => (
                <div
                  key={f.friendUid}
                  className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#061f15] border border-[#f8f5ec]/10"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <AvatarBadge avatarId={f.avatarId} name={f.displayName} size="sm" />
                    <span className="text-sm font-semibold text-[#f8f5ec] truncate">
                      {f.displayName}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onRemoveFriend(f.friendUid)}
                    className="p-2 text-[#f8f5ec]/50 hover:text-[#fca5a5] cursor-pointer"
                    aria-label="Eliminar amigo"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Discover Players */}
        <div className="p-6 rounded-2xl bg-[#092e1f]/80 border border-[#f8f5ec]/12 space-y-4">
          <h3 className="font-display text-2xl font-bold text-[#f8f5ec]">
            Buscar jugadores
          </h3>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nombre..."
            className="w-full px-3.5 py-2.5 rounded-lg bg-[#061f15] border border-[#f8f5ec]/20 text-sm text-[#f8f5ec] placeholder:text-[#f8f5ec]/40 focus:outline-none focus:border-[#d4a948]"
          />
          {suggestions.length === 0 ? (
            <div className="py-8 text-center text-xs text-[#f8f5ec]/55">
              No hay jugadores nuevos que coincidan con tu búsqueda.
            </div>
          ) : (
            <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
              {suggestions.slice(0, 12).map((p) => {
                const lvl = getLevelInfo(p.xp);
                return (
                  <div
                    key={p.uid}
                    className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#061f15] border border-[#f8f5ec]/10"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <AvatarBadge avatarId={p.avatarId} name={p.displayName} size="sm" />
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-[#f8f5ec] truncate">
                          {p.displayName}
                        </div>
                        <div className="text-xs text-[#f8f5ec]/60 tabular-nums">
                          Nv. {lvl.level} · {p.points} pts
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onAddFriend(p)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#d4a948] text-[#061f15] text-xs font-bold hover:bg-[#e6c26e] cursor-pointer shrink-0"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      <span>Agregar</span>
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};

/* ── MATCH HISTORY ── */
interface HistorySectionProps {
  matches: MatchHistoryRecord[];
  isSignedIn: boolean;
  loading: boolean;
  onPromptLogin: () => void;
}

export const HistorySection: React.FC<HistorySectionProps> = ({
  matches,
  isSignedIn,
  loading,
  onPromptLogin,
}) => {
  return (
    <section className="space-y-6 animate-subtle-rise">
      <div className="border-b border-[#f8f5ec]/12 pb-5">
        <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#f8f5ec]">
          Historial de partidas
        </h2>
        <p className="text-sm text-[#f8f5ec]/70 mt-1">
          Tus resultados recientes, puntos obtenidos y monedas ganadas o apostadas.
        </p>
      </div>

      {!isSignedIn ? (
        <div className="py-14 px-6 rounded-2xl border border-[#f8f5ec]/12 bg-[#092e1f]/50 text-center">
          <History className="w-9 h-9 text-[#d4a948] mx-auto mb-3" />
          <p className="text-sm text-[#f8f5ec]/80 mb-5">
            Inicia sesión para guardar y consultar todas tus partidas.
          </p>
          <button
            type="button"
            onClick={onPromptLogin}
            className="px-5 py-2.5 rounded-lg bg-[#d4a948] text-[#061f15] text-sm font-semibold hover:bg-[#e6c26e] cursor-pointer"
          >
            Iniciar sesión
          </button>
        </div>
      ) : loading ? (
        <div className="py-14 text-center text-sm text-[#f8f5ec]/65">
          Cargando historial...
        </div>
      ) : matches.length === 0 ? (
        <div className="py-14 text-center text-sm text-[#f8f5ec]/65">
          Todavía no has completado partidas con tu cuenta. ¡Abre una mesa para estrenarte!
        </div>
      ) : (
        <div className="divide-y divide-[#f8f5ec]/10 rounded-xl border border-[#f8f5ec]/12 bg-[#092e1f]/70">
          {matches.map((m) => (
            <div
              key={m.matchId}
              className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div>
                <div className="text-xs text-[#f8f5ec]/60 tabular-nums mb-0.5">
                  {new Date(m.createdAt).toLocaleDateString('es-DO', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  })}{' '}
                  · {m.mode === '2p' ? '2 jugadores' : '4 jugadores'} · Mesa {m.roomCode}
                </div>
                <div className="flex items-center gap-2.5">
                  <span
                    className={`text-sm font-bold ${
                      m.result === 'win' ? 'text-[#e6c26e]' : 'text-[#fca5a5]'
                    }`}
                  >
                    {m.result === 'win' ? 'Victoria' : m.result === 'loss' ? 'Derrota' : 'Empate'}
                  </span>
                  <span className="text-sm text-[#f8f5ec] tabular-nums">
                    {m.finalScore} — {m.opponentScore}
                  </span>
                  <span className="text-xs text-[#f8f5ec]/60">
                    vs {m.opponents.join(', ') || 'Rival'}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-4 text-xs tabular-nums">
                <span className="text-[#e6c26e] font-semibold">+{m.pointsDelta} pts</span>
                <span className="text-[#f8f5ec]/85">
                  {m.coinsDelta >= 0 ? `+${m.coinsDelta}` : m.coinsDelta} monedas
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
};

/* ── PROFILE, LEVEL, COINS & DIAMONDS ── */
interface ProfileSectionProps {
  profile: UserProfile | null;
  friends: FriendEntry[];
  isSignedIn: boolean;
  emailVerified: boolean;
  onSaveProfile: (data: {
    displayName: string;
    avatarId: AvatarId;
    country: string;
    motto: string;
  }) => Promise<void>;
  onClaimDaily: () => Promise<void>;
  onExchangeDiamonds: () => Promise<void>;
  onRemoveFriend: (friendUid: string) => Promise<void>;
  onLogout: () => void;
  onPromptLogin: () => void;
}

export const ProfileSection: React.FC<ProfileSectionProps> = ({
  profile,
  friends,
  isSignedIn,
  emailVerified,
  onSaveProfile,
  onClaimDaily,
  onExchangeDiamonds,
  onRemoveFriend,
  onLogout,
  onPromptLogin,
}) => {
  const [displayName, setDisplayName] = useState(profile?.displayName ?? '');
  const [avatarId, setAvatarId] = useState<AvatarId>(profile?.avatarId ?? 'tigre');
  const [country, setCountry] = useState(profile?.country ?? 'DO');
  const [motto, setMotto] = useState(profile?.motto ?? '');
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  React.useEffect(() => {
    if (profile) {
      setDisplayName(profile.displayName);
      setAvatarId(profile.avatarId);
      setCountry(profile.country);
      setMotto(profile.motto);
    }
  }, [profile]);

  if (!isSignedIn || !profile) {
    return (
      <section className="py-16 px-6 rounded-2xl border border-[#f8f5ec]/12 bg-[#092e1f]/50 text-center animate-subtle-rise">
        <h2 className="font-display text-3xl font-bold text-[#f8f5ec] mb-2">
          Perfil, nivel y diamantes
        </h2>
        <p className="text-sm text-[#f8f5ec]/75 mb-6 max-w-md mx-auto">
          Inicia sesión con tu cuenta para subir de nivel, reclamar monedas diarias y guardar tus amigos.
        </p>
        <button
          type="button"
          onClick={onPromptLogin}
          className="px-6 py-3 rounded-lg bg-[#d4a948] text-[#061f15] text-sm font-semibold hover:bg-[#e6c26e] cursor-pointer"
        >
          Iniciar sesión o registrarse
        </button>
      </section>
    );
  }

  const levelInfo = getLevelInfo(profile.xp);
  const today = new Date().toISOString().slice(0, 10);
  const canClaimDaily = emailVerified && profile.lastDailyClaimDate !== today;
  const canExchange = emailVerified && profile.diamonds >= 5;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedNotice(null);
    try {
      await onSaveProfile({ displayName, avatarId, country, motto });
      setSavedNotice('Perfil guardado correctamente.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="grid lg:grid-cols-3 gap-6 animate-subtle-rise">
      {/* Main Profile Form */}
      <div className="lg:col-span-2 p-6 sm:p-7 rounded-2xl bg-[#092e1f]/80 border border-[#f8f5ec]/12 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#f8f5ec]/10 pb-5">
          <div className="flex items-center gap-4">
            <AvatarBadge avatarId={avatarId} name={displayName} size="lg" active />
            <div>
              <h2 className="font-display text-3xl font-bold text-[#f8f5ec]">
                {profile.displayName}
              </h2>
              <p className="text-xs text-[#e6c26e] tabular-nums">
                Nivel {levelInfo.level} · {levelInfo.title} · {profile.points} pts · Racha {profile.streak}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#f8f5ec]/18 text-xs font-medium text-[#f8f5ec]/80 hover:text-[#f8f5ec] cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Cerrar sesión</span>
          </button>
        </div>

        {/* XP / Level Progress */}
        <div className="p-4 rounded-xl bg-[#061f15] border border-[#f8f5ec]/12 space-y-2">
          <div className="flex items-center justify-between text-xs tabular-nums">
            <span className="font-semibold text-[#f8f5ec]">
              Nivel {levelInfo.level} · {levelInfo.title}
            </span>
            <span className="text-[#e6c26e]">
              {levelInfo.currentXp}/{levelInfo.nextLevelXp} XP
            </span>
          </div>
          <div className="w-full h-2.5 rounded-full bg-[#f8f5ec]/10 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-[#a67f28] to-[#e6c26e] transition-all duration-300"
              style={{ width: `${levelInfo.progressPct}%` }}
            />
          </div>
          <p className="text-[11px] text-[#f8f5ec]/55">
            Gana +80 XP por victoria y +35 XP por partida completada. Los diamantes se compran con dinero real en la Tienda.
          </p>
        </div>

        {/* Coins & Diamonds Balance + Exchange */}
        <div className="grid sm:grid-cols-2 gap-3">
          <div className="p-4 rounded-xl bg-[#061f15] border border-[#d4a948]/30 flex items-center justify-between">
            <div>
              <div className="text-xs text-[#f8f5ec]/60">Monedas virtuales</div>
              <div className="text-2xl font-bold text-[#e6c26e] tabular-nums mt-0.5">
                {profile.coins}
              </div>
            </div>
            <Coins className="w-6 h-6 text-[#d4a948]" />
          </div>

          <div className="p-4 rounded-xl bg-[#061f15] border border-[#f8f5ec]/20 flex items-center justify-between">
            <div>
              <div className="text-xs text-[#f8f5ec]/60">Diamantes</div>
              <div className="text-2xl font-bold text-[#f8f5ec] tabular-nums mt-0.5">
                {profile.diamonds}
              </div>
            </div>
            <Gem className="w-6 h-6 text-[#93c5fd]" />
          </div>
        </div>

        {/* Daily Bonus & Exchange Actions */}
        <div className="grid sm:grid-cols-2 gap-3">
          <button
            type="button"
            disabled={!canClaimDaily}
            onClick={onClaimDaily}
            className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-[#d4a948] text-[#061f15] hover:bg-[#e6c26e] disabled:opacity-45 transition-colors cursor-pointer text-left"
          >
            <div>
              <div className="text-xs font-bold">Bono diario</div>
              <div className="text-[11px] font-medium opacity-85">
                {canClaimDaily ? '+350 monedas virtuales' : 'Ya reclamado hoy'}
              </div>
            </div>
            <Gift className="w-5 h-5 shrink-0" />
          </button>

          <button
            type="button"
            disabled={!canExchange}
            onClick={onExchangeDiamonds}
            className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-[#061f15] border border-[#d4a948]/40 text-[#f8f5ec] hover:bg-[#0b3d28] disabled:opacity-45 transition-colors cursor-pointer text-left"
          >
            <div>
              <div className="text-xs font-bold text-[#e6c26e]">Canjear diamantes</div>
              <div className="text-[11px] text-[#f8f5ec]/75">
                5 diamantes → 500 monedas
              </div>
            </div>
            <ArrowRightLeft className="w-4 h-4 text-[#e6c26e] shrink-0" />
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-4 pt-2 border-t border-[#f8f5ec]/10">
          <div>
            <label className="block text-xs font-medium text-[#f8f5ec]/80 mb-2">
              Retrato de jugador
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {AVATAR_IDS.map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setAvatarId(id)}
                  className={`p-3 rounded-xl border flex flex-col items-center gap-2 transition-colors cursor-pointer ${
                    avatarId === id
                      ? 'bg-[#d4a948]/18 border-[#e6c26e]'
                      : 'bg-[#061f15] border-[#f8f5ec]/15 hover:border-[#d4a948]/45'
                  }`}
                >
                  <AvatarBadge avatarId={id} name={AVATAR_ASSETS[id].label} size="md" />
                  <span className="text-xs text-[#f8f5ec]">{AVATAR_ASSETS[id].label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#f8f5ec]/80 mb-1.5">
                Nombre visible
              </label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={32}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#061f15] border border-[#f8f5ec]/20 text-sm text-[#f8f5ec] focus:outline-none focus:border-[#d4a948]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#f8f5ec]/80 mb-1.5">
                País (ISO)
              </label>
              <input
                type="text"
                maxLength={4}
                value={country}
                onChange={(e) => setCountry(e.target.value.toUpperCase())}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#061f15] border border-[#f8f5ec]/20 text-sm text-[#f8f5ec] uppercase focus:outline-none focus:border-[#d4a948]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#f8f5ec]/80 mb-1.5">
              Frase de la mesa
            </label>
            <input
              type="text"
              maxLength={80}
              value={motto}
              onChange={(e) => setMotto(e.target.value)}
              placeholder="Ej. El doble seis siempre manda."
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#061f15] border border-[#f8f5ec]/20 text-sm text-[#f8f5ec] focus:outline-none focus:border-[#d4a948]"
            />
          </div>

          <div className="flex items-center gap-3 pt-1">
            <button
              type="submit"
              disabled={saving || !emailVerified}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#d4a948] text-[#061f15] text-sm font-semibold hover:bg-[#e6c26e] disabled:opacity-50 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'Guardando...' : 'Guardar cambios'}</span>
            </button>
            {savedNotice && <span className="text-xs text-[#e6c26e]">{savedNotice}</span>}
          </div>
        </form>
      </div>

      {/* Friends Sidebar */}
      <div className="p-6 rounded-2xl bg-[#092e1f]/80 border border-[#f8f5ec]/12 flex flex-col gap-4">
        <div className="border-b border-[#f8f5ec]/10 pb-3">
          <h3 className="font-display text-2xl font-bold text-[#f8f5ec]">
            Amigos ({friends.length})
          </h3>
          <p className="text-xs text-[#f8f5ec]/60 mt-0.5">
            Agrégales desde la pestaña Amigos o Ranking.
          </p>
        </div>

        {friends.length === 0 ? (
          <div className="py-10 text-center text-xs text-[#f8f5ec]/55">
            Aún no has agregado amigos.
          </div>
        ) : (
          <div className="space-y-2.5">
            {friends.map((f) => (
              <div
                key={f.friendUid}
                className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#061f15] border border-[#f8f5ec]/10"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <AvatarBadge avatarId={f.avatarId} name={f.displayName} size="sm" />
                  <span className="text-sm font-medium text-[#f8f5ec] truncate">
                    {f.displayName}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onRemoveFriend(f.friendUid)}
                  className="p-2 text-[#f8f5ec]/50 hover:text-[#fca5a5] cursor-pointer"
                  aria-label="Eliminar amigo"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};
