import express from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import {
  AvatarId,
  AVATAR_IDS,
  ChatMessage,
  DominoTile,
  GameMode,
  MatchSummary,
  PlacedTile,
  PlayerSeatView,
  PlaySide,
  PublicRoomSummary,
  RoomStateSnapshot,
  RoomStatus,
  RoundSummary,
  TargetScore,
} from './src/shared/dominoTypes.ts';
import {
  createDoubleSixSet,
  findHighestDoubleSeat,
  getPlayableSides,
  getPlayableTiles,
  handPips,
  placeTileOnBoard,
  shuffleTiles,
} from './src/shared/dominoEngine.ts';
import { DIAMOND_PACKS } from './src/shared/diamondPacks.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const TURN_TIMEOUT_MS = 35_000;
const MAX_ROOMS = 200;
const MAX_CHAT_HISTORY = 80;
const MAX_CHAT_LEN = 200;
const ROOM_CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

interface SeatPlayer {
  seat: number;
  team: 0 | 1;
  playerId: string;
  uid: string | null;
  displayName: string;
  avatarId: AvatarId;
  hand: DominoTile[];
  connected: boolean;
  ready: boolean;
  passedLastTurn: boolean;
  lastSeenAt: number;
}

interface InternalRoom {
  code: string;
  name: string;
  mode: GameMode;
  targetScore: TargetScore;
  stakeCoins: number;
  isPrivate: boolean;
  status: RoomStatus;
  hostPlayerId: string;
  createdAt: number;
  updatedAt: number;
  roundNumber: number;
  lastRoundWinnerSeat: number | null;
  scores: [number, number];
  turnSeat: number;
  turnDeadline: number | null;
  mustPlayDoubleSix: boolean;
  leftEnd: number | null;
  rightEnd: number | null;
  boneyard: DominoTile[];
  board: PlacedTile[];
  seq: number;
  consecutivePasses: number;
  seats: SeatPlayer[];
  roundSummary: RoundSummary | null;
  matchSummary: MatchSummary | null;
  chat: ChatMessage[];
  lastEventText: string | null;
}

interface ClientSession {
  ws: WebSocket;
  playerId: string;
  uid: string | null;
  displayName: string;
  avatarId: AvatarId;
  roomCode: string | null;
  lastChatAt: number;
}

const rooms = new Map<string, InternalRoom>();
const sessions = new Map<WebSocket, ClientSession>();

function sanitizeText(input: unknown, maxLen: number): string {
  if (typeof input !== 'string') return '';
  return input
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function sanitizeAvatar(input: unknown): AvatarId {
  if (typeof input === 'string' && AVATAR_IDS.includes(input as AvatarId)) {
    return input as AvatarId;
  }
  return 'tigre';
}

function sanitizeId(input: unknown, maxLen = 80): string {
  if (typeof input !== 'string') return '';
  const cleaned = input.replace(/[^a-zA-Z0-9_\-]/g, '').slice(0, maxLen);
  return cleaned;
}

function generateRoomCode(): string {
  let attempt = '';
  for (let tries = 0; tries < 20; tries++) {
    attempt = '';
    const bytes = crypto.randomBytes(6);
    for (let i = 0; i < 6; i++) {
      attempt += ROOM_CODE_CHARS[bytes[i] % ROOM_CODE_CHARS.length];
    }
    if (!rooms.has(attempt)) return attempt;
  }
  return `RD${Date.now().toString(36).slice(-4).toUpperCase()}`;
}

function maxPlayersForMode(mode: GameMode): number {
  return mode === '2p' ? 2 : 4;
}

function sendJson(ws: WebSocket, payload: Record<string, unknown>) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function getPublicRooms(): PublicRoomSummary[] {
  const list: PublicRoomSummary[] = [];
  for (const room of rooms.values()) {
    if (room.isPrivate) continue;
    if (room.status === 'match_over') continue;
    const host = room.seats.find((s) => s.playerId === room.hostPlayerId) ?? room.seats[0];
    list.push({
      code: room.code,
      name: room.name,
      mode: room.mode,
      targetScore: room.targetScore,
      stakeCoins: room.stakeCoins,
      isPrivate: room.isPrivate,
      status: room.status,
      playerCount: room.seats.length,
      maxPlayers: maxPlayersForMode(room.mode),
      hostName: host?.displayName ?? 'Anfitrión',
      createdAt: room.createdAt,
    });
  }
  return list.sort((a, b) => {
    if (a.status === 'waiting' && b.status !== 'waiting') return -1;
    if (b.status === 'waiting' && a.status !== 'waiting') return 1;
    return b.createdAt - a.createdAt;
  });
}

function broadcastRoomList() {
  const list = getPublicRooms();
  const payload = JSON.stringify({ type: 'rooms:list', rooms: list });
  for (const ws of sessions.keys()) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(payload);
    }
  }
}

function addSystemMessage(room: InternalRoom, text: string) {
  room.lastEventText = text;
  room.chat.push({
    id: crypto.randomUUID(),
    senderId: 'system',
    senderName: 'Mesa',
    avatarId: 'campeon',
    text: text.slice(0, MAX_CHAT_LEN),
    timestamp: Date.now(),
    system: true,
  });
  if (room.chat.length > MAX_CHAT_HISTORY) {
    room.chat.splice(0, room.chat.length - MAX_CHAT_HISTORY);
  }
}

function buildSnapshotForPlayer(room: InternalRoom, playerId: string): RoomStateSnapshot {
  const mySeatObj = room.seats.find((s) => s.playerId === playerId);
  const mySeat = mySeatObj ? mySeatObj.seat : -1;
  const myHand = mySeatObj ? mySeatObj.hand : [];
  const isMyTurn = room.status === 'playing' && mySeat === room.turnSeat;
  const playable = isMyTurn
    ? getPlayableTiles(myHand, room.leftEnd, room.rightEnd, room.mustPlayDoubleSix)
    : [];
  const canDraw =
    isMyTurn && room.mode === '2p' && playable.length === 0 && room.boneyard.length > 0;
  const canPass =
    isMyTurn &&
    playable.length === 0 &&
    (room.mode === '4p' || room.boneyard.length === 0);

  const revealAll = room.status === 'round_over' || room.status === 'match_over';
  const seats: PlayerSeatView[] = room.seats
    .slice()
    .sort((a, b) => a.seat - b.seat)
    .map((s) => ({
      seat: s.seat,
      team: s.team,
      playerId: s.playerId,
      uid: s.uid,
      displayName: s.displayName,
      avatarId: s.avatarId,
      connected: s.connected,
      ready: s.ready,
      handCount: s.hand.length,
      passedLastTurn: s.passedLastTurn,
      ...(revealAll
        ? {
            revealedHand: s.hand,
            revealedPips: handPips(s.hand),
          }
        : {}),
    }));

  return {
    code: room.code,
    name: room.name,
    mode: room.mode,
    targetScore: room.targetScore,
    stakeCoins: room.stakeCoins,
    isPrivate: room.isPrivate,
    status: room.status,
    hostPlayerId: room.hostPlayerId,
    roundNumber: room.roundNumber,
    scores: [room.scores[0], room.scores[1]],
    turnSeat: room.turnSeat,
    turnDeadline: room.turnDeadline,
    mustPlayDoubleSix: room.mustPlayDoubleSix,
    leftEnd: room.leftEnd,
    rightEnd: room.rightEnd,
    boneyardCount: room.boneyard.length,
    board: room.board,
    seats,
    mySeat,
    myHand,
    playableTileIds: playable.map((t) => t.id),
    canDraw,
    canPass,
    roundSummary: room.roundSummary,
    matchSummary: room.matchSummary,
    chat: room.chat,
    lastEventText: room.lastEventText,
  };
}

function broadcastRoomState(room: InternalRoom) {
  room.updatedAt = Date.now();
  for (const session of sessions.values()) {
    if (session.roomCode === room.code) {
      sendJson(session.ws, {
        type: 'room:state',
        state: buildSnapshotForPlayer(room, session.playerId),
      });
    }
  }
}

function startNewRound(room: InternalRoom) {
  const deck = shuffleTiles(createDoubleSixSet());
  const seatCount = maxPlayersForMode(room.mode);

  room.roundNumber += 1;
  room.board = [];
  room.leftEnd = null;
  room.rightEnd = null;
  room.seq = 0;
  room.consecutivePasses = 0;
  room.roundSummary = null;
  room.status = 'playing';

  room.seats.sort((a, b) => a.seat - b.seat);
  for (let i = 0; i < seatCount; i++) {
    room.seats[i].hand = deck.slice(i * 7, i * 7 + 7);
    room.seats[i].passedLastTurn = false;
    room.seats[i].ready = false;
  }
  room.boneyard = deck.slice(seatCount * 7);

  if (room.roundNumber === 1) {
    // Traditional Dominican rule: holder of Doble Seis starts Round 1
    const doubleSixObj = room.seats.find((s) =>
      s.hand.some((t) => t.id === '6-6')
    );
    const starter = doubleSixObj ?? room.seats[0];
    room.turnSeat = starter.seat;
    room.mustPlayDoubleSix = Boolean(doubleSixObj);
    addSystemMessage(
      room,
      doubleSixObj
        ? `Ronda 1 · Sale ${starter.displayName} con el Doble Seis.`
        : `Ronda 1 · Sale ${starter.displayName}.`
    );
  } else if (room.lastRoundWinnerSeat !== null) {
    const starter =
      room.seats.find((s) => s.seat === room.lastRoundWinnerSeat) ?? room.seats[0];
    room.turnSeat = starter.seat;
    room.mustPlayDoubleSix = false;
    addSystemMessage(
      room,
      `Ronda ${room.roundNumber} · Sale ${starter.displayName}.`
    );
  } else {
    const highestIdx = findHighestDoubleSeat(room.seats.map((s) => s.hand));
    const starter = room.seats[highestIdx] ?? room.seats[0];
    room.turnSeat = starter.seat;
    room.mustPlayDoubleSix = false;
    addSystemMessage(
      room,
      `Ronda ${room.roundNumber} · Sale ${starter.displayName} (doble más alto).`
    );
  }

  room.turnDeadline = Date.now() + TURN_TIMEOUT_MS;
}

function finishRound(
  room: InternalRoom,
  params: {
    reason: 'domino' | 'tranque';
    winnerSeat: number | null;
    isCapicua: boolean;
  }
) {
  const revealedHands = room.seats
    .slice()
    .sort((a, b) => a.seat - b.seat)
    .map((s) => ({
      seat: s.seat,
      displayName: s.displayName,
      tiles: s.hand,
      pips: handPips(s.hand),
    }));

  const teamPips: [number, number] = [0, 0];
  for (const s of room.seats) {
    teamPips[s.team] += handPips(s.hand);
  }

  let winnerSeat: number | null = params.winnerSeat;
  let winnerTeam: 0 | 1 | null = null;
  let pointsAwarded = 0;
  let isDraw = false;
  let winnerName = 'Empate';

  if (params.reason === 'domino' && winnerSeat !== null) {
    const winner = room.seats.find((s) => s.seat === winnerSeat) ?? room.seats[0];
    winnerTeam = winner.team;
    const opposingTeam: 0 | 1 = winnerTeam === 0 ? 1 : 0;
    pointsAwarded = teamPips[opposingTeam] + (params.isCapicua ? 30 : 0);
    room.scores[winnerTeam] += pointsAwarded;
    room.lastRoundWinnerSeat = winner.seat;
    winnerName = winner.displayName;
    addSystemMessage(
      room,
      params.isCapicua
        ? `¡Capicúa de ${winnerName}! +${pointsAwarded} pts (incluye +30 bonus).`
        : `¡Dominó de ${winnerName}! +${pointsAwarded} pts.`
    );
  } else {
    // Tranque: compare team pip totals
    if (teamPips[0] < teamPips[1]) {
      winnerTeam = 0;
      pointsAwarded = teamPips[1];
      const winningSeats = room.seats.filter((s) => s.team === 0);
      winningSeats.sort((a, b) => handPips(a.hand) - handPips(b.hand));
      winnerSeat = winningSeats[0].seat;
      winnerName =
        room.mode === '2p' ? winningSeats[0].displayName : 'Equipo A';
      room.scores[0] += pointsAwarded;
      room.lastRoundWinnerSeat = winnerSeat;
      addSystemMessage(
        room,
        `¡Tranque! Gana ${winnerName} (${teamPips[0]} vs ${teamPips[1]} tantos). +${pointsAwarded} pts.`
      );
    } else if (teamPips[1] < teamPips[0]) {
      winnerTeam = 1;
      pointsAwarded = teamPips[0];
      const winningSeats = room.seats.filter((s) => s.team === 1);
      winningSeats.sort((a, b) => handPips(a.hand) - handPips(b.hand));
      winnerSeat = winningSeats[0].seat;
      winnerName =
        room.mode === '2p' ? winningSeats[0].displayName : 'Equipo B';
      room.scores[1] += pointsAwarded;
      room.lastRoundWinnerSeat = winnerSeat;
      addSystemMessage(
        room,
        `¡Tranque! Gana ${winnerName} (${teamPips[1]} vs ${teamPips[0]} tantos). +${pointsAwarded} pts.`
      );
    } else {
      isDraw = true;
      winnerTeam = null;
      winnerSeat = null;
      room.lastRoundWinnerSeat = null;
      addSystemMessage(
        room,
        `¡Tranque empatado! (${teamPips[0]} - ${teamPips[1]} tantos).`
      );
    }
  }

  room.turnDeadline = null;
  room.roundSummary = {
    roundNumber: room.roundNumber,
    reason: params.reason,
    winnerSeat,
    winnerTeam,
    winnerName,
    pointsAwarded,
    isCapicua: params.isCapicua,
    isDraw,
    teamPips,
    revealedHands,
    readySeats: [],
  };

  // Check if match target score reached
  if (room.scores[0] >= room.targetScore || room.scores[1] >= room.targetScore) {
    const matchWinnerTeam: 0 | 1 = room.scores[0] >= room.scores[1] ? 0 : 1;
    const winners = room.seats.filter((s) => s.team === matchWinnerTeam);
    const playerRewards: MatchSummary['playerRewards'] = {};
    const winCoinBonus = room.stakeCoins > 0 ? room.stakeCoins : 120;
    const loseCoinDelta = room.stakeCoins > 0 ? -room.stakeCoins : 0;

    for (const s of room.seats) {
      const won = s.team === matchWinnerTeam;
      const oppTeam: 0 | 1 = s.team === 0 ? 1 : 0;
      const oppNames = room.seats
        .filter((other) => other.team === oppTeam)
        .map((other) => other.displayName);
      const margin = Math.max(0, room.scores[s.team] - room.scores[oppTeam]);
      playerRewards[s.playerId] = {
        result: won ? 'win' : 'loss',
        coinsDelta: won ? winCoinBonus : loseCoinDelta,
        pointsDelta: won ? 50 + Math.min(200, Math.floor(margin / 2)) : 10,
        finalScore: room.scores[s.team],
        opponentScore: room.scores[oppTeam],
        opponents: oppNames,
      };
    }

    room.status = 'match_over';
    room.matchSummary = {
      winnerTeam: matchWinnerTeam,
      winnerNames: winners.map((w) => w.displayName),
      finalScores: [room.scores[0], room.scores[1]],
      roundsPlayed: room.roundNumber,
      stakeCoins: room.stakeCoins,
      reason: params.reason,
      playerRewards,
    };
    addSystemMessage(
      room,
      `¡Partida terminada! Gana ${winners.map((w) => w.displayName).join(' & ')} (${room.scores[matchWinnerTeam]} - ${room.scores[matchWinnerTeam === 0 ? 1 : 0]}).`
    );
    broadcastRoomList();
  } else {
    room.status = 'round_over';
  }
}

function advanceTurn(room: InternalRoom) {
  const count = maxPlayersForMode(room.mode);
  room.turnSeat = (room.turnSeat + 1) % count;
  room.turnDeadline = Date.now() + TURN_TIMEOUT_MS;
}

function performPlayTile(
  room: InternalRoom,
  seatObj: SeatPlayer,
  tileId: string,
  requestedSide?: PlaySide
): string | null {
  if (room.status !== 'playing') return 'La partida no está activa.';
  if (seatObj.seat !== room.turnSeat) return 'No es tu turno.';

  const tileIndex = seatObj.hand.findIndex((t) => t.id === tileId);
  if (tileIndex < 0) return 'No tienes esa ficha en tu mano.';
  const tile = seatObj.hand[tileIndex];

  const validSides = getPlayableSides(
    tile,
    room.leftEnd,
    room.rightEnd,
    room.mustPlayDoubleSix
  );
  if (validSides.length === 0) {
    return room.mustPlayDoubleSix
      ? 'Debes salir con el Doble Seis (6-6).'
      : 'Esa ficha no encaja en los extremos.';
  }

  const chosenSide: PlaySide =
    requestedSide && validSides.includes(requestedSide)
      ? requestedSide
      : validSides[0];

  const result = placeTileOnBoard(
    room.board,
    tile,
    chosenSide,
    room.leftEnd,
    room.rightEnd,
    seatObj.seat,
    ++room.seq
  );
  if (!result) return 'Jugada inválida.';

  seatObj.hand.splice(tileIndex, 1);
  seatObj.passedLastTurn = false;
  room.board = result.board;
  room.leftEnd = result.leftEnd;
  room.rightEnd = result.rightEnd;
  room.mustPlayDoubleSix = false;
  room.consecutivePasses = 0;

  if (seatObj.hand.length === 0) {
    finishRound(room, {
      reason: 'domino',
      winnerSeat: seatObj.seat,
      isCapicua: result.isCapicua,
    });
  } else {
    addSystemMessage(
      room,
      `${seatObj.displayName} jugó [${tile.a}|${tile.b}].`
    );
    advanceTurn(room);
  }
  return null;
}

function performDrawTile(room: InternalRoom, seatObj: SeatPlayer): string | null {
  if (room.status !== 'playing') return 'La partida no está activa.';
  if (seatObj.seat !== room.turnSeat) return 'No es tu turno.';
  if (room.mode !== '2p') return 'En 4 jugadores no hay pozo.';
  if (room.boneyard.length === 0) return 'El pozo está vacío.';

  const playable = getPlayableTiles(
    seatObj.hand,
    room.leftEnd,
    room.rightEnd,
    room.mustPlayDoubleSix
  );
  if (playable.length > 0) {
    return 'Tienes fichas jugables en tu mano.';
  }

  const drawn = room.boneyard.pop()!;
  seatObj.hand.push(drawn);
  seatObj.passedLastTurn = false;
  room.turnDeadline = Date.now() + TURN_TIMEOUT_MS;
  addSystemMessage(room, `${seatObj.displayName} robó una ficha del pozo.`);
  return null;
}

function performPass(room: InternalRoom, seatObj: SeatPlayer): string | null {
  if (room.status !== 'playing') return 'La partida no está activa.';
  if (seatObj.seat !== room.turnSeat) return 'No es tu turno.';

  const playable = getPlayableTiles(
    seatObj.hand,
    room.leftEnd,
    room.rightEnd,
    room.mustPlayDoubleSix
  );
  if (playable.length > 0) return 'Tienes una ficha válida para jugar.';
  if (room.mode === '2p' && room.boneyard.length > 0) {
    return 'Debes robar del pozo antes de pasar.';
  }

  seatObj.passedLastTurn = true;
  room.consecutivePasses += 1;
  addSystemMessage(room, `${seatObj.displayName} pasa.`);

  const seatCount = maxPlayersForMode(room.mode);
  if (room.consecutivePasses >= seatCount) {
    finishRound(room, {
      reason: 'tranque',
      winnerSeat: null,
      isCapicua: false,
    });
  } else {
    advanceTurn(room);
  }
  return null;
}

function handleTurnTimeout(room: InternalRoom) {
  const seatObj = room.seats.find((s) => s.seat === room.turnSeat);
  if (!seatObj || room.status !== 'playing') return;

  // Draw if 2p and needed
  while (
    room.mode === '2p' &&
    room.boneyard.length > 0 &&
    getPlayableTiles(
      seatObj.hand,
      room.leftEnd,
      room.rightEnd,
      room.mustPlayDoubleSix
    ).length === 0
  ) {
    performDrawTile(room, seatObj);
  }

  const playable = getPlayableTiles(
    seatObj.hand,
    room.leftEnd,
    room.rightEnd,
    room.mustPlayDoubleSix
  );
  if (playable.length > 0) {
    const first = playable[0];
    const sides = getPlayableSides(
      first,
      room.leftEnd,
      room.rightEnd,
      room.mustPlayDoubleSix
    );
    performPlayTile(room, seatObj, first.id, sides[0]);
  } else {
    performPass(room, seatObj);
  }
  broadcastRoomState(room);
}

// Lightweight housekeeping loop: turn deadlines & stale room cleanup
setInterval(() => {
  const now = Date.now();
  let listChanged = false;
  for (const [code, room] of rooms.entries()) {
    if (room.status === 'playing' && room.turnDeadline && now >= room.turnDeadline) {
      handleTurnTimeout(room);
    }
    const anyConnected = room.seats.some((s) => s.connected);
    if (!anyConnected && now - room.updatedAt > 5 * 60_000) {
      rooms.delete(code);
      listChanged = true;
    }
  }
  if (listChanged) {
    broadcastRoomList();
  }
}, 1500);

// ── Real-Money Diamond Store Helpers (Stripe Checkout + Firebase ID Token) ──
let cachedFirebaseProjectId: string | null = null;
function getFirebaseProjectId(): string {
  if (cachedFirebaseProjectId !== null) return cachedFirebaseProjectId;
  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
    cachedFirebaseProjectId = typeof parsed.projectId === 'string' ? parsed.projectId : '';
  } catch {
    cachedFirebaseProjectId = '';
  }
  return cachedFirebaseProjectId || '';
}

let certCache: { certs: Record<string, string>; expiresAt: number } | null = null;
async function getGoogleCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (certCache && certCache.expiresAt > now) {
    return certCache.certs;
  }
  const resp = await fetch(
    'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com'
  );
  if (!resp.ok) {
    throw new Error('No se pudieron obtener certificados de verificación.');
  }
  const certs = (await resp.json()) as Record<string, string>;
  const cc = resp.headers.get('cache-control') || '';
  const maxAgeMatch = cc.match(/max-age=(\d+)/);
  const ttlMs = maxAgeMatch ? Math.max(60, Number(maxAgeMatch[1])) * 1000 : 3600_000;
  certCache = { certs, expiresAt: now + ttlMs };
  return certs;
}

function base64UrlToBuffer(b64u: string): Buffer {
  const padded = b64u.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  return Buffer.from(padded + '='.repeat(padLen), 'base64');
}

async function verifyFirebaseBearerToken(
  authHeader: string | undefined
): Promise<{ uid: string; emailVerified: boolean } | null> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  const projectId = getFirebaseProjectId();
  if (!projectId) return null;

  try {
    const header = JSON.parse(base64UrlToBuffer(parts[0]).toString('utf8')) as {
      alg?: string;
      kid?: string;
    };
    if (header.alg !== 'RS256' || typeof header.kid !== 'string') return null;

    const certs = await getGoogleCerts();
    const certPem = certs[header.kid];
    if (!certPem) return null;

    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${parts[0]}.${parts[1]}`);
    verifier.end();
    const sigValid = verifier.verify(certPem, base64UrlToBuffer(parts[2]));
    if (!sigValid) return null;

    const payload = JSON.parse(base64UrlToBuffer(parts[1]).toString('utf8')) as {
      aud?: string;
      iss?: string;
      sub?: string;
      exp?: number;
      iat?: number;
      email_verified?: boolean;
    };
    const nowSec = Math.floor(Date.now() / 1000);
    if (payload.aud !== projectId) return null;
    if (payload.iss !== `https://securetoken.google.com/${projectId}`) return null;
    if (typeof payload.sub !== 'string' || payload.sub.length === 0 || payload.sub.length > 128) {
      return null;
    }
    if (typeof payload.exp !== 'number' || payload.exp <= nowSec) return null;
    if (typeof payload.iat !== 'number' || payload.iat > nowSec + 60) return null;

    return { uid: payload.sub, emailVerified: payload.email_verified === true };
  } catch {
    return null;
  }
}

function getSafeBaseUrl(req: express.Request): string | null {
  const envUrl = process.env.APP_URL;
  if (envUrl) {
    try {
      const parsed = new URL(envUrl);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return parsed.origin;
      }
    } catch {
      // Fall back to request host
    }
  }
  const host = req.get('x-forwarded-host') || req.get('host') || '';
  if (!host || !/^[a-zA-Z0-9.\-:]+$/.test(host)) return null;
  const proto = req.get('x-forwarded-proto') === 'https' ? 'https' : req.protocol === 'https' ? 'https' : 'http';
  return `${proto}://${host}`;
}

function verifyStripeWebhookSignature(
  rawBody: Buffer,
  signatureHeader: string | undefined,
  secret: string
): boolean {
  if (!signatureHeader || !secret) return false;
  const segments = signatureHeader.split(',');
  let timestamp = '';
  const signatures: string[] = [];
  for (const seg of segments) {
    const [k, v] = seg.split('=');
    if (k === 't' && v) timestamp = v.trim();
    if (k === 'v1' && v) signatures.push(v.trim());
  }
  if (!timestamp || signatures.length === 0) return false;
  const tsNum = Number(timestamp);
  if (!Number.isFinite(tsNum) || Math.abs(Math.floor(Date.now() / 1000) - tsNum) > 300) {
    return false;
  }
  const expected = crypto
    .createHmac('sha256', secret)
    .update(`${timestamp}.${rawBody.toString('utf8')}`, 'utf8')
    .digest('hex');
  const expectedBuf = Buffer.from(expected, 'hex');
  for (const sig of signatures) {
    try {
      const sigBuf = Buffer.from(sig, 'hex');
      if (sigBuf.length === expectedBuf.length && crypto.timingSafeEqual(sigBuf, expectedBuf)) {
        return true;
      }
    } catch {
      // Skip malformed hex
    }
  }
  return false;
}

const processedStripeSessions = new Set<string>();

async function bootstrap() {
  const app = express();

  // Stripe Webhook MUST receive raw body BEFORE express.json()
  app.post(
    '/api/shop/webhook',
    express.raw({ type: 'application/json', limit: '256kb' }),
    (req, res) => {
      const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
      if (!webhookSecret) {
        res.status(503).json({ error: 'Webhook secret not configured.' });
        return;
      }
      const rawBody = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
      const valid = verifyStripeWebhookSignature(
        rawBody,
        req.get('stripe-signature'),
        webhookSecret
      );
      if (!valid) {
        res.status(400).json({ error: 'Firma de webhook inválida.' });
        return;
      }

      try {
        const event = JSON.parse(rawBody.toString('utf8')) as {
          type?: string;
          data?: {
            object?: {
              id?: string;
              payment_status?: string;
              metadata?: Record<string, string>;
            };
          };
        };
        if (event.type === 'checkout.session.completed') {
          const obj = event.data?.object;
          if (obj?.id && obj.payment_status === 'paid') {
            if (!processedStripeSessions.has(obj.id)) {
              if (processedStripeSessions.size > 5000) processedStripeSessions.clear();
              processedStripeSessions.add(obj.id);
              // Cloud crediting requires a user-owned Firebase project with Admin SDK IAM
              // so balances can never be forged from the browser.
            }
          }
        }
        res.json({ received: true });
      } catch {
        res.status(400).json({ error: 'Payload inválido.' });
      }
    }
  );

  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, activeRooms: rooms.size, playersOnline: sessions.size });
  });

  app.get('/api/rooms', (_req, res) => {
    res.json({ rooms: getPublicRooms() });
  });

  app.get('/api/shop/packs', (_req, res) => {
    res.json({
      packs: DIAMOND_PACKS,
      stripeConfigured: Boolean(process.env.STRIPE_SECRET_KEY),
    });
  });

  app.post('/api/shop/create-checkout-session', async (req, res) => {
    const authUser = await verifyFirebaseBearerToken(req.get('authorization'));
    if (!authUser) {
      res.status(401).json({ error: 'Debes iniciar sesión para comprar diamantes.' });
      return;
    }
    if (!authUser.emailVerified) {
      res.status(403).json({ error: 'Verifica tu correo antes de realizar compras.' });
      return;
    }

    const stripeKey = process.env.STRIPE_SECRET_KEY;
    if (!stripeKey) {
      res.status(503).json({
        error:
          'Los pagos reales aún no están activos. Configura STRIPE_SECRET_KEY y STRIPE_WEBHOOK_SECRET en los secretos del servidor.',
      });
      return;
    }

    const packId = typeof req.body?.packId === 'string' ? req.body.packId : '';
    const pack = DIAMOND_PACKS.find((p) => p.id === packId);
    if (!pack) {
      res.status(400).json({ error: 'Paquete de diamantes inválido.' });
      return;
    }

    const baseUrl = getSafeBaseUrl(req);
    if (!baseUrl) {
      res.status(400).json({ error: 'URL de retorno inválida.' });
      return;
    }

    const totalDiamonds = pack.diamonds + pack.bonus;
    const body = new URLSearchParams({
      mode: 'payment',
      'payment_method_types[0]': 'card',
      'line_items[0][price_data][currency]': 'usd',
      'line_items[0][price_data][unit_amount]': String(pack.priceUsdCents),
      'line_items[0][price_data][product_data][name]': `DOMINÓ RD ONLINE — ${totalDiamonds} Diamantes (${pack.name})`,
      'line_items[0][price_data][product_data][description]': pack.bonus > 0
        ? `${pack.diamonds} diamantes + ${pack.bonus} de regalo`
        : `${pack.diamonds} diamantes`,
      'line_items[0][quantity]': '1',
      client_reference_id: authUser.uid,
      'metadata[uid]': authUser.uid,
      'metadata[packId]': pack.id,
      'metadata[totalDiamonds]': String(totalDiamonds),
      success_url: `${baseUrl}/?pago=exito&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${baseUrl}/?pago=cancelado`,
    });

    try {
      const stripeResp = await fetch('https://api.stripe.com/v1/checkout/sessions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${stripeKey}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: body.toString(),
      });
      const data = (await stripeResp.json()) as {
        id?: string;
        url?: string;
        error?: { message?: string };
      };
      if (!stripeResp.ok || !data.url || !data.url.startsWith('https://')) {
        res.status(502).json({
          error: 'No se pudo iniciar la sesión de pago con Stripe.',
        });
        return;
      }
      res.json({ url: data.url, sessionId: data.id });
    } catch {
      res.status(502).json({ error: 'Error de conexión con la pasarela de pagos.' });
    }
  });

  app.get('/api/shop/session-status', async (req, res) => {
    const authUser = await verifyFirebaseBearerToken(req.get('authorization'));
    if (!authUser) {
      res.status(401).json({ error: 'No autorizado.' });
      return;
    }
    const stripeKey = process.env.STRIPE_SECRET_KEY;
    if (!stripeKey) {
      res.status(503).json({ error: 'Stripe no configurado.' });
      return;
    }
    const sessionId = typeof req.query.session_id === 'string' ? req.query.session_id : '';
    if (!/^cs_[a-zA-Z0-9_]+$/.test(sessionId)) {
      res.status(400).json({ error: 'Identificador de pago inválido.' });
      return;
    }

    try {
      const stripeResp = await fetch(
        `https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(sessionId)}`,
        {
          headers: { Authorization: `Bearer ${stripeKey}` },
        }
      );
      if (!stripeResp.ok) {
        res.status(404).json({ error: 'Sesión de pago no encontrada.' });
        return;
      }
      const session = (await stripeResp.json()) as {
        payment_status?: string;
        metadata?: Record<string, string>;
      };
      if (session.metadata?.uid !== authUser.uid) {
        res.status(403).json({ error: 'Esta compra no pertenece a tu cuenta.' });
        return;
      }
      res.json({
        paid: session.payment_status === 'paid',
        status: session.payment_status ?? 'unknown',
        packId: session.metadata?.packId ?? '',
        totalDiamonds: Number(session.metadata?.totalDiamonds ?? 0),
      });
    } catch {
      res.status(502).json({ error: 'No se pudo verificar el pago.' });
    }
  });

  // ── Server-Verified Redeem Codes & Bonus Wallet ──
  interface PromoCodeReward {
    label: string;
    coins: number;
    diamonds: number;
    wheelTickets: number;
    exclusiveTableId?: string;
  }

  interface PlayerBonusWallet {
    bonusCoins: number;
    bonusDiamonds: number;
    wheelTickets: number;
    unlockedTables: string[];
    redeemedCodes: string[];
  }

  const DEFAULT_PROMO_CODES: Record<string, PromoCodeReward> = {
    DOMINORDVIP: {
      label: 'Paquete Fundador VIP',
      coins: 500,
      diamonds: 10,
      wheelTickets: 2,
      exclusiveTableId: 'corona_vip',
    },
    BACHATARD: {
      label: 'Edición Bachata RD',
      coins: 300,
      diamonds: 5,
      wheelTickets: 1,
      exclusiveTableId: 'corona_vip',
    },
    BIENVENIDORD: {
      label: 'Bono de Bienvenida',
      coins: 250,
      diamonds: 0,
      wheelTickets: 1,
    },
  };

  function getActivePromoCodes(): Record<string, PromoCodeReward> {
    const raw = process.env.PROMO_CODES_JSON;
    if (!raw) return DEFAULT_PROMO_CODES;
    try {
      const parsed = JSON.parse(raw) as Record<string, Partial<PromoCodeReward>>;
      const merged: Record<string, PromoCodeReward> = { ...DEFAULT_PROMO_CODES };
      for (const [k, v] of Object.entries(parsed)) {
        const key = k.trim().toUpperCase();
        if (!/^[A-Z0-9]{4,32}$/.test(key) || !v || typeof v !== 'object') continue;
        merged[key] = {
          label: sanitizeText(v.label, 40) || 'Código Especial',
          coins: Math.max(0, Math.min(50000, Math.round(Number(v.coins) || 0))),
          diamonds: Math.max(0, Math.min(500, Math.round(Number(v.diamonds) || 0))),
          wheelTickets: Math.max(0, Math.min(20, Math.round(Number(v.wheelTickets) || 0))),
          exclusiveTableId:
            typeof v.exclusiveTableId === 'string' && /^[a-z0-9_]{2,24}$/.test(v.exclusiveTableId)
              ? v.exclusiveTableId
              : undefined,
        };
      }
      return merged;
    } catch {
      return DEFAULT_PROMO_CODES;
    }
  }

  const WALLET_DATA_DIR = path.resolve(process.cwd(), 'data');
  const WALLET_DATA_FILE = path.resolve(WALLET_DATA_DIR, 'wallets.json');
  const walletMap = new Map<string, PlayerBonusWallet>();
  const redeemRateLimit = new Map<string, { count: number; resetAt: number }>();

  function loadWalletsFromDisk() {
    try {
      if (!WALLET_DATA_FILE.startsWith(WALLET_DATA_DIR + path.sep)) return;
      if (!fs.existsSync(WALLET_DATA_FILE)) return;
      const parsed = JSON.parse(fs.readFileSync(WALLET_DATA_FILE, 'utf8')) as Record<
        string,
        PlayerBonusWallet
      >;
      for (const [uid, w] of Object.entries(parsed)) {
        if (!/^[a-zA-Z0-9_\-]{1,128}$/.test(uid) || !w || typeof w !== 'object') continue;
        walletMap.set(uid, {
          bonusCoins: Math.max(0, Math.round(Number(w.bonusCoins) || 0)),
          bonusDiamonds: Math.max(0, Math.round(Number(w.bonusDiamonds) || 0)),
          wheelTickets: Math.max(0, Math.round(Number(w.wheelTickets) || 0)),
          unlockedTables: Array.isArray(w.unlockedTables)
            ? w.unlockedTables.filter((t) => typeof t === 'string').slice(0, 20)
            : [],
          redeemedCodes: Array.isArray(w.redeemedCodes)
            ? w.redeemedCodes.filter((c) => typeof c === 'string').slice(0, 100)
            : [],
        });
      }
    } catch {
      // Start with empty wallet store if file is unreadable
    }
  }

  function persistWalletsToDisk() {
    try {
      if (!WALLET_DATA_FILE.startsWith(WALLET_DATA_DIR + path.sep)) return;
      if (!fs.existsSync(WALLET_DATA_DIR)) {
        fs.mkdirSync(WALLET_DATA_DIR, { recursive: true });
      }
      const out: Record<string, PlayerBonusWallet> = {};
      for (const [uid, w] of walletMap.entries()) {
        out[uid] = w;
      }
      fs.writeFileSync(WALLET_DATA_FILE, JSON.stringify(out, null, 2), 'utf8');
    } catch {
      // Ignore read-only filesystem errors
    }
  }

  function getOrCreateWallet(uid: string): PlayerBonusWallet {
    let w = walletMap.get(uid);
    if (!w) {
      w = {
        bonusCoins: 0,
        bonusDiamonds: 0,
        wheelTickets: 0,
        unlockedTables: [],
        redeemedCodes: [],
      };
      walletMap.set(uid, w);
    }
    return w;
  }

  function safeEqualsCode(a: string, b: string): boolean {
    const ba = Buffer.from(a, 'utf8');
    const bb = Buffer.from(b, 'utf8');
    if (ba.length !== bb.length) return false;
    return crypto.timingSafeEqual(ba, bb);
  }

  loadWalletsFromDisk();

  app.get('/api/wallet', async (req, res) => {
    const authUser = await verifyFirebaseBearerToken(req.get('authorization'));
    if (!authUser) {
      res.status(401).json({ error: 'Inicia sesión para ver tus recompensas.' });
      return;
    }
    const wallet = getOrCreateWallet(authUser.uid);
    res.json({ wallet });
  });

  app.post('/api/codes/redeem', async (req, res) => {
    const authUser = await verifyFirebaseBearerToken(req.get('authorization'));
    if (!authUser) {
      res.status(401).json({ error: 'Debes iniciar sesión para canjear un código.' });
      return;
    }
    if (!authUser.emailVerified) {
      res.status(403).json({ error: 'Verifica tu correo electrónico para canjear códigos.' });
      return;
    }

    // Rate limit: max 8 attempts per minute per user
    const now = Date.now();
    const entry = redeemRateLimit.get(authUser.uid);
    if (entry && now < entry.resetAt) {
      if (entry.count >= 8) {
        res.status(429).json({ error: 'Demasiados intentos. Espera un minuto.' });
        return;
      }
      entry.count += 1;
    } else {
      redeemRateLimit.set(authUser.uid, { count: 1, resetAt: now + 60_000 });
    }

    const rawCode = typeof req.body?.code === 'string' ? req.body.code : '';
    const cleanCode = rawCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 32);
    if (cleanCode.length < 4) {
      res.status(400).json({ error: 'Ingresa un código válido.' });
      return;
    }

    const activeCodes = getActivePromoCodes();
    let matchedKey: string | null = null;
    for (const candidate of Object.keys(activeCodes)) {
      if (safeEqualsCode(cleanCode, candidate)) {
        matchedKey = candidate;
        break;
      }
    }

    if (!matchedKey) {
      res.status(404).json({ error: 'Código inválido o expirado.' });
      return;
    }

    const wallet = getOrCreateWallet(authUser.uid);
    if (wallet.redeemedCodes.includes(matchedKey)) {
      res.status(409).json({ error: 'Ya canjeaste este código en tu cuenta.' });
      return;
    }

    const reward = activeCodes[matchedKey];
    wallet.redeemedCodes.push(matchedKey);
    wallet.bonusCoins += reward.coins;
    wallet.bonusDiamonds += reward.diamonds;
    wallet.wheelTickets += reward.wheelTickets;
    if (reward.exclusiveTableId && !wallet.unlockedTables.includes(reward.exclusiveTableId)) {
      wallet.unlockedTables.push(reward.exclusiveTableId);
    }
    persistWalletsToDisk();

    res.json({
      ok: true,
      reward,
      wallet,
    });
  });

  app.post('/api/wallet/use-ticket', async (req, res) => {
    const authUser = await verifyFirebaseBearerToken(req.get('authorization'));
    if (!authUser) {
      res.status(401).json({ error: 'No autorizado.' });
      return;
    }
    const wallet = getOrCreateWallet(authUser.uid);
    if (wallet.wheelTickets <= 0) {
      res.status(400).json({ error: 'No tienes tickets de ruleta disponibles.' });
      return;
    }
    wallet.wheelTickets -= 1;
    persistWalletsToDisk();
    res.json({ ok: true, wallet });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname);
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, maxPayload: 8192 });

  function leaveCurrentRoom(session: ClientSession, reason: 'leave' | 'disconnect') {
    if (!session.roomCode) return;
    const room = rooms.get(session.roomCode);
    session.roomCode = null;
    if (!room) return;

    const seatObj = room.seats.find((s) => s.playerId === session.playerId);
    if (!seatObj) return;

    if (room.status === 'waiting') {
      room.seats = room.seats.filter((s) => s.playerId !== session.playerId);
      if (room.seats.length === 0) {
        rooms.delete(room.code);
      } else {
        if (room.hostPlayerId === session.playerId) {
          room.seats.sort((a, b) => a.seat - b.seat);
          room.hostPlayerId = room.seats[0].playerId;
        }
        addSystemMessage(room, `${seatObj.displayName} salió de la mesa.`);
        broadcastRoomState(room);
      }
    } else {
      seatObj.connected = false;
      seatObj.lastSeenAt = Date.now();
      addSystemMessage(
        room,
        reason === 'leave'
          ? `${seatObj.displayName} salió de la mesa.`
          : `${seatObj.displayName} se desconectó.`
      );
      broadcastRoomState(room);
    }
    broadcastRoomList();
  }

  wss.on('connection', (ws) => {
    const session: ClientSession = {
      ws,
      playerId: `guest_${crypto.randomUUID().slice(0, 12)}`,
      uid: null,
      displayName: 'Jugador RD',
      avatarId: 'tigre',
      roomCode: null,
      lastChatAt: 0,
    };
    sessions.set(ws, session);
    sendJson(ws, { type: 'rooms:list', rooms: getPublicRooms() });

    ws.on('message', (raw) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(raw));
      } catch {
        sendJson(ws, { type: 'error', message: 'Mensaje inválido.' });
        return;
      }

      const type = typeof msg.type === 'string' ? msg.type : '';

      if (type === 'auth:identify') {
        const prevPlayerId = session.playerId;
        const incomingId = sanitizeId(msg.playerId, 64);
        if (incomingId) session.playerId = incomingId;
        session.uid = typeof msg.uid === 'string' ? sanitizeId(msg.uid, 128) || null : null;
        session.displayName = sanitizeText(msg.displayName, 24) || 'Jugador RD';
        session.avatarId = sanitizeAvatar(msg.avatarId);

        // If already seated inside a room, sync metadata (and safely migrate guest seat ID)
        if (session.roomCode) {
          const room = rooms.get(session.roomCode);
          if (room) {
            let seat = room.seats.find((s) => s.playerId === session.playerId);
            if (!seat && prevPlayerId !== session.playerId && prevPlayerId.startsWith('guest_')) {
              const prevSeat = room.seats.find((s) => s.playerId === prevPlayerId);
              if (prevSeat) {
                prevSeat.playerId = session.playerId;
                if (room.hostPlayerId === prevPlayerId) {
                  room.hostPlayerId = session.playerId;
                }
                seat = prevSeat;
              }
            }
            if (seat) {
              seat.displayName = session.displayName;
              seat.avatarId = session.avatarId;
              seat.uid = session.uid;
              seat.connected = true;
              seat.lastSeenAt = Date.now();
              broadcastRoomState(room);
            }
          }
        }
        sendJson(ws, {
          type: 'auth:confirmed',
          playerId: session.playerId,
          rooms: getPublicRooms(),
        });
        return;
      }

      if (type === 'rooms:refresh') {
        sendJson(ws, { type: 'rooms:list', rooms: getPublicRooms() });
        return;
      }

      if (type === 'room:create') {
        if (rooms.size >= MAX_ROOMS) {
          sendJson(ws, { type: 'error', message: 'Límite de salas alcanzado. Intenta pronto.' });
          return;
        }
        const mode: GameMode = msg.mode === '4p' ? '4p' : '2p';
        const targetScore: TargetScore = msg.targetScore === 100 ? 100 : 200;
        const allowedStakes = [0, 50, 100, 250];
        const requestedStake = allowedStakes.includes(Number(msg.stakeCoins))
          ? Number(msg.stakeCoins)
          : 0;
        const stakeCoins = session.uid ? requestedStake : 0;
        const isPrivate = Boolean(msg.isPrivate);
        const roomName =
          sanitizeText(msg.name, 32) ||
          (isPrivate ? `Mesa privada de ${session.displayName}` : `Mesa de ${session.displayName}`);

        // Leave previous room cleanly (reassigning host / deleting if empty)
        leaveCurrentRoom(session, 'leave');

        const code = generateRoomCode();
        const room: InternalRoom = {
          code,
          name: roomName,
          mode,
          targetScore,
          stakeCoins,
          isPrivate,
          status: 'waiting',
          hostPlayerId: session.playerId,
          createdAt: Date.now(),
          updatedAt: Date.now(),
          roundNumber: 0,
          lastRoundWinnerSeat: null,
          scores: [0, 0],
          turnSeat: 0,
          turnDeadline: null,
          mustPlayDoubleSix: false,
          leftEnd: null,
          rightEnd: null,
          boneyard: [],
          board: [],
          seq: 0,
          consecutivePasses: 0,
          seats: [
            {
              seat: 0,
              team: 0,
              playerId: session.playerId,
              uid: session.uid,
              displayName: session.displayName,
              avatarId: session.avatarId,
              hand: [],
              connected: true,
              ready: false,
              passedLastTurn: false,
              lastSeenAt: Date.now(),
            },
          ],
          roundSummary: null,
          matchSummary: null,
          chat: [],
          lastEventText: null,
        };
        addSystemMessage(
          room,
          `Sala ${isPrivate ? 'privada ' : ''}${code} creada (${mode === '2p' ? '2 jugadores' : '4 jugadores'} · ${targetScore} pts).`
        );
        rooms.set(code, room);
        session.roomCode = code;
        broadcastRoomState(room);
        broadcastRoomList();
        return;
      }

      if (type === 'room:join') {
        const code = sanitizeText(msg.code, 12).toUpperCase().replace(/[^A-Z0-9]/g, '');
        const room = rooms.get(code);
        if (!room) {
          sendJson(ws, { type: 'error', message: 'Sala no encontrada o ya cerrada.' });
          return;
        }

        // Check reconnect / already seated
        const existingSeat = room.seats.find((s) => s.playerId === session.playerId);
        if (existingSeat) {
          // Detach any old zombie socket belonging to the same player in this room
          for (const other of sessions.values()) {
            if (
              other !== session &&
              other.playerId === session.playerId &&
              other.roomCode === room.code
            ) {
              other.roomCode = null;
            }
          }
          existingSeat.connected = true;
          existingSeat.displayName = session.displayName;
          existingSeat.avatarId = session.avatarId;
          existingSeat.uid = session.uid;
          existingSeat.lastSeenAt = Date.now();
          session.roomCode = room.code;
          broadcastRoomState(room);
          return;
        }

        const maxPlayers = maxPlayersForMode(room.mode);
        if (room.seats.length >= maxPlayers) {
          sendJson(ws, { type: 'error', message: 'Esta sala ya está llena.' });
          return;
        }
        if (room.status !== 'waiting') {
          sendJson(ws, { type: 'error', message: 'La partida ya está en curso.' });
          return;
        }

        // Leave previous room cleanly before entering the new one
        if (session.roomCode && session.roomCode !== room.code) {
          leaveCurrentRoom(session, 'leave');
        }

        // Find lowest open seat index
        const taken = new Set(room.seats.map((s) => s.seat));
        let openSeat = 0;
        while (taken.has(openSeat)) openSeat++;

        const team: 0 | 1 = openSeat % 2 === 0 ? 0 : 1;
        room.seats.push({
          seat: openSeat,
          team,
          playerId: session.playerId,
          uid: session.uid,
          displayName: session.displayName,
          avatarId: session.avatarId,
          hand: [],
          connected: true,
          ready: false,
          passedLastTurn: false,
          lastSeenAt: Date.now(),
        });
        room.seats.sort((a, b) => a.seat - b.seat);
        session.roomCode = room.code;
        addSystemMessage(room, `${session.displayName} se unió a la mesa.`);

        if (room.seats.length === maxPlayers) {
          startNewRound(room);
        }
        broadcastRoomState(room);
        broadcastRoomList();
        return;
      }

      if (type === 'room:leave') {
        if (!session.roomCode) {
          sendJson(ws, { type: 'room:left' });
          return;
        }
        leaveCurrentRoom(session, 'leave');
        sendJson(ws, { type: 'room:left' });
        return;
      }

      const room = session.roomCode ? rooms.get(session.roomCode) : null;
      if (!room) {
        sendJson(ws, { type: 'error', message: 'No estás en ninguna sala.' });
        return;
      }
      const seatObj = room.seats.find((s) => s.playerId === session.playerId);
      if (!seatObj) {
        sendJson(ws, { type: 'error', message: 'No tienes un asiento en esta sala.' });
        return;
      }

      if (type === 'game:play') {
        const tileId = sanitizeText(msg.tileId, 8);
        const side: PlaySide | undefined =
          msg.side === 'left' || msg.side === 'right' ? msg.side : undefined;
        const err = performPlayTile(room, seatObj, tileId, side);
        if (err) {
          sendJson(ws, { type: 'error', message: err });
        } else {
          broadcastRoomState(room);
        }
        return;
      }

      if (type === 'game:draw') {
        const err = performDrawTile(room, seatObj);
        if (err) {
          sendJson(ws, { type: 'error', message: err });
        } else {
          broadcastRoomState(room);
        }
        return;
      }

      if (type === 'game:pass') {
        const err = performPass(room, seatObj);
        if (err) {
          sendJson(ws, { type: 'error', message: err });
        } else {
          broadcastRoomState(room);
        }
        return;
      }

      if (type === 'game:next_round') {
        if (room.status !== 'round_over' || !room.roundSummary) return;
        if (!room.roundSummary.readySeats.includes(seatObj.seat)) {
          room.roundSummary.readySeats.push(seatObj.seat);
        }
        seatObj.ready = true;
        // Advance once every connected player is ready so a dropped tab never deadlocks the table
        const allConnectedReady = room.seats.every(
          (s) => !s.connected || room.roundSummary!.readySeats.includes(s.seat)
        );
        if (allConnectedReady) {
          startNewRound(room);
        }
        broadcastRoomState(room);
        return;
      }

      if (type === 'game:rematch') {
        if (room.status !== 'match_over') return;
        seatObj.ready = true;
        const connectedSeats = room.seats.filter((s) => s.connected);
        const allConnectedReady =
          connectedSeats.length >= 2 && connectedSeats.every((s) => s.ready);
        if (allConnectedReady) {
          room.roundNumber = 0;
          room.lastRoundWinnerSeat = null;
          room.scores = [0, 0];
          room.matchSummary = null;
          startNewRound(room);
          broadcastRoomList();
        } else if (connectedSeats.length < 2) {
          sendJson(ws, {
            type: 'error',
            message: 'Esperando a que los demás jugadores se reconecten para la revancha.',
          });
        }
        broadcastRoomState(room);
        return;
      }

      if (type === 'chat:send') {
        const now = Date.now();
        if (now - session.lastChatAt < 350) return;
        const text = sanitizeText(msg.text, MAX_CHAT_LEN);
        if (!text) return;
        session.lastChatAt = now;
        room.chat.push({
          id: crypto.randomUUID(),
          senderId: session.playerId,
          senderName: session.displayName,
          avatarId: session.avatarId,
          text,
          timestamp: now,
        });
        if (room.chat.length > MAX_CHAT_HISTORY) {
          room.chat.splice(0, room.chat.length - MAX_CHAT_HISTORY);
        }
        broadcastRoomState(room);
        return;
      }
    });

    ws.on('close', () => {
      sessions.delete(ws);
      leaveCurrentRoom(session, 'disconnect');
    });
  });

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`DOMINÓ RD ONLINE server running on http://localhost:${PORT}`);
  });
}

bootstrap().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
