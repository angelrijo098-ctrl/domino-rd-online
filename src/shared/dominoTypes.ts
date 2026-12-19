export type AvatarId = 'tigre' | 'reina' | 'campeon' | 'estrella';

export type GameMode = '2p' | '4p';

export type TargetScore = 100 | 200;

export type RoomStatus = 'waiting' | 'playing' | 'round_over' | 'match_over';

export type PlaySide = 'left' | 'right';

export interface DominoTile {
  id: string; // e.g. "6-6" where a <= b
  a: number;
  b: number;
}

export interface PlacedTile {
  tile: DominoTile;
  side: PlaySide | 'start';
  /** [leftPip, rightPip] oriented along the chain from left-end to right-end */
  oriented: [number, number];
  isDouble: boolean;
  playedBySeat: number;
  seq: number;
}

export interface PlayerSeatView {
  seat: number;
  team: 0 | 1; // 0 = Team A (seats 0, 2), 1 = Team B (seats 1, 3)
  playerId: string;
  uid: string | null; // Firebase UID when signed in
  displayName: string;
  avatarId: AvatarId;
  connected: boolean;
  ready: boolean;
  handCount: number;
  passedLastTurn: boolean;
  /** Revealed only on round_over / match_over */
  revealedHand?: DominoTile[];
  revealedPips?: number;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  avatarId: AvatarId;
  text: string;
  timestamp: number;
  system?: boolean;
}

export interface RoundSummary {
  roundNumber: number;
  reason: 'domino' | 'tranque';
  winnerSeat: number | null;
  winnerTeam: 0 | 1 | null;
  winnerName: string;
  pointsAwarded: number;
  isCapicua: boolean;
  isDraw: boolean;
  teamPips: [number, number];
  revealedHands: { seat: number; displayName: string; tiles: DominoTile[]; pips: number }[];
  readySeats: number[];
}

export interface MatchSummary {
  winnerTeam: 0 | 1;
  winnerNames: string[];
  finalScores: [number, number];
  roundsPlayed: number;
  stakeCoins: number;
  reason: 'domino' | 'tranque' | 'target_score' | 'forfeit';
  playerRewards: Record<
    string,
    {
      result: 'win' | 'loss' | 'draw';
      coinsDelta: number;
      pointsDelta: number;
      finalScore: number;
      opponentScore: number;
      opponents: string[];
    }
  >;
}

export interface PublicRoomSummary {
  code: string;
  name: string;
  mode: GameMode;
  targetScore: TargetScore;
  stakeCoins: number;
  isPrivate: boolean;
  status: RoomStatus;
  playerCount: number;
  maxPlayers: number;
  hostName: string;
  createdAt: number;
}

export interface RoomStateSnapshot {
  code: string;
  name: string;
  mode: GameMode;
  targetScore: TargetScore;
  stakeCoins: number;
  isPrivate: boolean;
  status: RoomStatus;
  hostPlayerId: string;
  roundNumber: number;
  scores: [number, number]; // Team A, Team B
  turnSeat: number;
  turnDeadline: number | null;
  mustPlayDoubleSix: boolean;
  leftEnd: number | null;
  rightEnd: number | null;
  boneyardCount: number;
  board: PlacedTile[];
  seats: PlayerSeatView[];
  mySeat: number;
  myHand: DominoTile[];
  playableTileIds: string[];
  canDraw: boolean;
  canPass: boolean;
  roundSummary: RoundSummary | null;
  matchSummary: MatchSummary | null;
  chat: ChatMessage[];
  lastEventText: string | null;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  avatarId: AvatarId;
  country: string;
  motto: string;
  coins: number;
  diamonds: number;
  xp: number;
  level: number;
  points: number;
  wins: number;
  losses: number;
  gamesPlayed: number;
  streak: number;
  lastDailyClaimDate: string;
}

export const XP_PER_LEVEL = 200;

export function getLevelInfo(xp: number): {
  level: number;
  currentXp: number;
  nextLevelXp: number;
  progressPct: number;
  title: string;
} {
  const safeXp = Math.max(0, Math.floor(xp));
  const level = Math.floor(safeXp / XP_PER_LEVEL) + 1;
  const currentXp = safeXp % XP_PER_LEVEL;
  const progressPct = Math.min(100, Math.round((currentXp / XP_PER_LEVEL) * 100));
  let title = 'Novato';
  if (level >= 20) title = 'Gran Campeón';
  else if (level >= 15) title = 'Leyenda RD';
  else if (level >= 10) title = 'Maestro del Paño';
  else if (level >= 6) title = 'Estratega';
  else if (level >= 3) title = 'Jugador de Esquina';
  return { level, currentXp, nextLevelXp: XP_PER_LEVEL, progressPct, title };
}

export interface FriendEntry {
  friendUid: string;
  displayName: string;
  avatarId: AvatarId;
}

export interface MatchHistoryRecord {
  matchId: string;
  ownerId: string;
  roomCode: string;
  mode: GameMode;
  isPrivate: boolean;
  result: 'win' | 'loss' | 'draw';
  reason: 'domino' | 'tranque' | 'target_score' | 'forfeit';
  finalScore: number;
  opponentScore: number;
  coinsDelta: number;
  pointsDelta: number;
  roundsPlayed: number;
  opponents: string[];
  createdAt: number;
}

export const AVATAR_ASSETS: Record<AvatarId, { label: string; src: string }> = {
  tigre: {
    label: 'El Tigre',
    src: '/src/assets/images/avatar_tigre_1797696904562.jpg',
  },
  reina: {
    label: 'La Reina',
    src: '/src/assets/images/avatar_reina_1797696905622.jpg',
  },
  campeon: {
    label: 'El Campeón',
    src: '/src/assets/images/avatar_campeon_1797696906217.jpg',
  },
  estrella: {
    label: 'La Estrella',
    src: '/src/assets/images/avatar_estrella_1797696906519.jpg',
  },
};

export const AVATAR_IDS: AvatarId[] = ['tigre', 'reina', 'campeon', 'estrella'];
