import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AvatarId,
  DominoTile,
  GameMode,
  MatchSummary,
  PlacedTile,
  PlayerSeatView,
  PlaySide,
  RoomStateSnapshot,
  RoundSummary,
  TargetScore,
} from '../shared/dominoTypes.ts';
import {
  createDoubleSixSet,
  findHighestDoubleSeat,
  getPlayableSides,
  getPlayableTiles,
  handPips,
  placeTileOnBoard,
  shuffleTiles,
  tilePips,
} from '../shared/dominoEngine.ts';
import { soundEngine } from '../services/sound.ts';

interface LocalSeat {
  seat: number;
  team: 0 | 1;
  playerId: string;
  displayName: string;
  avatarId: AvatarId;
  hand: DominoTile[];
  passedLastTurn: boolean;
  ready: boolean;
}

interface LocalGameData {
  mode: GameMode;
  targetScore: TargetScore;
  status: 'playing' | 'round_over' | 'match_over';
  roundNumber: number;
  lastRoundWinnerSeat: number | null;
  scores: [number, number];
  turnSeat: number;
  mustPlayDoubleSix: boolean;
  leftEnd: number | null;
  rightEnd: number | null;
  boneyard: DominoTile[];
  board: PlacedTile[];
  seq: number;
  consecutivePasses: number;
  seats: LocalSeat[];
  roundSummary: RoundSummary | null;
  matchSummary: MatchSummary | null;
  lastEventText: string | null;
  chat: RoomStateSnapshot['chat'];
}

const BOT_PROFILES: { name: string; avatarId: AvatarId }[] = [
  { name: 'ElPatrónBot', avatarId: 'campeon' },
  { name: 'LaReinaBot', avatarId: 'reina' },
  { name: 'EstrellaBot', avatarId: 'estrella' },
];

function createLocalSeats(mode: GameMode, myId: string, myName: string, myAvatar: AvatarId): LocalSeat[] {
  const count = mode === '2p' ? 2 : 4;
  const seats: LocalSeat[] = [
    {
      seat: 0,
      team: 0,
      playerId: myId,
      displayName: myName,
      avatarId: myAvatar,
      hand: [],
      passedLastTurn: false,
      ready: false,
    },
  ];
  for (let i = 1; i < count; i++) {
    const bot = BOT_PROFILES[(i - 1) % BOT_PROFILES.length];
    seats.push({
      seat: i,
      team: (i % 2 === 0 ? 0 : 1) as 0 | 1,
      playerId: `bot_${i}`,
      displayName: bot.name,
      avatarId: bot.avatarId,
      hand: [],
      passedLastTurn: false,
      ready: false,
    });
  }
  return seats;
}

function dealNewRound(prev: LocalGameData): LocalGameData {
  const deck = shuffleTiles(createDoubleSixSet());
  const seatCount = prev.seats.length;
  const nextSeats: LocalSeat[] = prev.seats.map((s, idx) => ({
    ...s,
    hand: deck.slice(idx * 7, idx * 7 + 7),
    passedLastTurn: false,
    ready: false,
  }));
  const boneyard = deck.slice(seatCount * 7);
  const roundNumber = prev.roundNumber + 1;

  let turnSeat = 0;
  let mustPlayDoubleSix = false;
  let eventText = '';

  if (roundNumber === 1) {
    const d6 = nextSeats.findIndex((s) => s.hand.some((t) => t.id === '6-6'));
    turnSeat = d6 >= 0 ? d6 : 0;
    mustPlayDoubleSix = d6 >= 0;
    eventText = `Ronda 1 · Sale ${nextSeats[turnSeat].displayName} con el Doble Seis.`;
  } else if (prev.lastRoundWinnerSeat !== null) {
    turnSeat = prev.lastRoundWinnerSeat;
    eventText = `Ronda ${roundNumber} · Sale ${nextSeats[turnSeat].displayName}.`;
  } else {
    turnSeat = findHighestDoubleSeat(nextSeats.map((s) => s.hand));
    eventText = `Ronda ${roundNumber} · Sale ${nextSeats[turnSeat].displayName}.`;
  }

  return {
    ...prev,
    status: 'playing',
    roundNumber,
    turnSeat,
    mustPlayDoubleSix,
    leftEnd: null,
    rightEnd: null,
    boneyard,
    board: [],
    seq: 0,
    consecutivePasses: 0,
    seats: nextSeats,
    roundSummary: null,
    lastEventText: eventText,
    chat: [
      ...prev.chat,
      {
        id: `sys_${Date.now()}_${Math.random()}`,
        senderId: 'system',
        senderName: 'Mesa',
        avatarId: 'campeon' as AvatarId,
        text: eventText,
        timestamp: Date.now(),
        system: true,
      },
    ].slice(-60),
  };
}

function resolveLocalRound(
  state: LocalGameData,
  reason: 'domino' | 'tranque',
  winnerSeat: number | null,
  isCapicua: boolean
): LocalGameData {
  const revealedHands = state.seats.map((s) => ({
    seat: s.seat,
    displayName: s.displayName,
    tiles: s.hand,
    pips: handPips(s.hand),
  }));
  const teamPips: [number, number] = [0, 0];
  for (const s of state.seats) teamPips[s.team] += handPips(s.hand);

  let finalWinnerSeat = winnerSeat;
  let winnerTeam: 0 | 1 | null = null;
  let pointsAwarded = 0;
  let isDraw = false;
  let winnerName = 'Empate';
  const scores: [number, number] = [state.scores[0], state.scores[1]];

  if (reason === 'domino' && winnerSeat !== null) {
    const winner = state.seats.find((s) => s.seat === winnerSeat)!;
    winnerTeam = winner.team;
    const opp: 0 | 1 = winnerTeam === 0 ? 1 : 0;
    pointsAwarded = teamPips[opp] + (isCapicua ? 30 : 0);
    scores[winnerTeam] += pointsAwarded;
    winnerName = winner.displayName;
  } else if (teamPips[0] < teamPips[1]) {
    winnerTeam = 0;
    pointsAwarded = teamPips[1];
    scores[0] += pointsAwarded;
    const best = state.seats.filter((s) => s.team === 0).sort((a, b) => handPips(a.hand) - handPips(b.hand))[0];
    finalWinnerSeat = best.seat;
    winnerName = state.mode === '2p' ? best.displayName : 'Equipo A';
  } else if (teamPips[1] < teamPips[0]) {
    winnerTeam = 1;
    pointsAwarded = teamPips[0];
    scores[1] += pointsAwarded;
    const best = state.seats.filter((s) => s.team === 1).sort((a, b) => handPips(a.hand) - handPips(b.hand))[0];
    finalWinnerSeat = best.seat;
    winnerName = state.mode === '2p' ? best.displayName : 'Equipo B';
  } else {
    isDraw = true;
    finalWinnerSeat = null;
  }

  const eventText = isDraw
    ? `¡Tranque empatado! (${teamPips[0]} - ${teamPips[1]} tantos).`
    : reason === 'domino'
      ? `${isCapicua ? '¡Capicúa!' : '¡Dominó!'} Gana ${winnerName} (+${pointsAwarded} pts).`
      : `¡Tranque! Gana ${winnerName} (+${pointsAwarded} pts).`;

  const roundSummary: RoundSummary = {
    roundNumber: state.roundNumber,
    reason,
    winnerSeat: finalWinnerSeat,
    winnerTeam,
    winnerName,
    pointsAwarded,
    isCapicua,
    isDraw,
    teamPips,
    revealedHands,
    readySeats: [],
  };

  let status: LocalGameData['status'] = 'round_over';
  let matchSummary: MatchSummary | null = null;

  if (scores[0] >= state.targetScore || scores[1] >= state.targetScore) {
    status = 'match_over';
    const matchWinnerTeam: 0 | 1 = scores[0] >= scores[1] ? 0 : 1;
    const winners = state.seats.filter((s) => s.team === matchWinnerTeam);
    const playerRewards: MatchSummary['playerRewards'] = {};
    for (const s of state.seats) {
      const won = s.team === matchWinnerTeam;
      const opp: 0 | 1 = s.team === 0 ? 1 : 0;
      playerRewards[s.playerId] = {
        result: won ? 'win' : 'loss',
        coinsDelta: won ? 40 : 0,
        pointsDelta: won ? 25 : 5,
        finalScore: scores[s.team],
        opponentScore: scores[opp],
        opponents: state.seats.filter((o) => o.team === opp).map((o) => o.displayName),
      };
    }
    matchSummary = {
      winnerTeam: matchWinnerTeam,
      winnerNames: winners.map((w) => w.displayName),
      finalScores: scores,
      roundsPlayed: state.roundNumber,
      stakeCoins: 0,
      reason,
      playerRewards,
    };
  }

  soundEngine.playWinFanfare();
  return {
    ...state,
    status,
    scores,
    lastRoundWinnerSeat: finalWinnerSeat,
    roundSummary,
    matchSummary,
    lastEventText: eventText,
    chat: [
      ...state.chat,
      {
        id: `sys_${Date.now()}`,
        senderId: 'system',
        senderName: 'Mesa',
        avatarId: 'campeon' as AvatarId,
        text: eventText,
        timestamp: Date.now(),
        system: true,
      },
    ].slice(-60),
  };
}

export function useLocalDominoGame(
  myId: string,
  myName: string,
  myAvatar: AvatarId,
  botSpeedMs = 680
) {
  const [game, setGame] = useState<LocalGameData | null>(null);
  const botTimerRef = useRef<number | null>(null);

  const startLocalGame = useCallback(
    (mode: GameMode, targetScore: TargetScore = 200) => {
      const base: LocalGameData = {
        mode,
        targetScore,
        status: 'playing',
        roundNumber: 0,
        lastRoundWinnerSeat: null,
        scores: [0, 0],
        turnSeat: 0,
        mustPlayDoubleSix: false,
        leftEnd: null,
        rightEnd: null,
        boneyard: [],
        board: [],
        seq: 0,
        consecutivePasses: 0,
        seats: createLocalSeats(mode, myId, myName, myAvatar),
        roundSummary: null,
        matchSummary: null,
        lastEventText: null,
        chat: [],
      };
      setGame(dealNewRound(base));
    },
    [myId, myName, myAvatar]
  );

  const exitLocalGame = useCallback(() => {
    if (botTimerRef.current !== null) {
      window.clearTimeout(botTimerRef.current);
      botTimerRef.current = null;
    }
    setGame(null);
  }, []);

  const applyPlay = useCallback((state: LocalGameData, seatIdx: number, tileId: string, side?: PlaySide): LocalGameData => {
    const seat = state.seats[seatIdx];
    const tIdx = seat.hand.findIndex((t) => t.id === tileId);
    if (tIdx < 0) return state;
    const tile = seat.hand[tIdx];
    const sides = getPlayableSides(tile, state.leftEnd, state.rightEnd, state.mustPlayDoubleSix);
    if (sides.length === 0) return state;
    const chosen: PlaySide = side && sides.includes(side) ? side : sides[0];

    const res = placeTileOnBoard(
      state.board,
      tile,
      chosen,
      state.leftEnd,
      state.rightEnd,
      seatIdx,
      state.seq + 1
    );
    if (!res) return state;

    soundEngine.playTileClack(res.placed.isDouble);
    const nextSeats = state.seats.map((s, idx) =>
      idx === seatIdx
        ? { ...s, hand: s.hand.filter((_, i) => i !== tIdx), passedLastTurn: false }
        : s
    );

    const updated: LocalGameData = {
      ...state,
      seats: nextSeats,
      board: res.board,
      leftEnd: res.leftEnd,
      rightEnd: res.rightEnd,
      seq: state.seq + 1,
      mustPlayDoubleSix: false,
      consecutivePasses: 0,
      lastEventText: `${seat.displayName} jugó [${tile.a}|${tile.b}].`,
    };

    if (nextSeats[seatIdx].hand.length === 0) {
      return resolveLocalRound(updated, 'domino', seatIdx, res.isCapicua);
    }
    return {
      ...updated,
      turnSeat: (seatIdx + 1) % state.seats.length,
    };
  }, []);

  const applyDraw = useCallback((state: LocalGameData, seatIdx: number): LocalGameData => {
    if (state.mode !== '2p' || state.boneyard.length === 0) return state;
    const boneyard = [...state.boneyard];
    const drawn = boneyard.pop()!;
    soundEngine.playDraw();
    const nextSeats = state.seats.map((s, idx) =>
      idx === seatIdx ? { ...s, hand: [...s.hand, drawn], passedLastTurn: false } : s
    );
    return {
      ...state,
      boneyard,
      seats: nextSeats,
      lastEventText: `${state.seats[seatIdx].displayName} robó una ficha del pozo.`,
    };
  }, []);

  const applyPass = useCallback((state: LocalGameData, seatIdx: number): LocalGameData => {
    soundEngine.playPassKnock();
    const nextSeats = state.seats.map((s, idx) =>
      idx === seatIdx ? { ...s, passedLastTurn: true } : s
    );
    const consecutivePasses = state.consecutivePasses + 1;
    const updated: LocalGameData = {
      ...state,
      seats: nextSeats,
      consecutivePasses,
      lastEventText: `${state.seats[seatIdx].displayName} pasa.`,
    };
    if (consecutivePasses >= state.seats.length) {
      return resolveLocalRound(updated, 'tranque', null, false);
    }
    return {
      ...updated,
      turnSeat: (seatIdx + 1) % state.seats.length,
    };
  }, []);

  // Bot turn runner
  useEffect(() => {
    if (!game || game.status !== 'playing' || game.turnSeat === 0) return;

    botTimerRef.current = window.setTimeout(() => {
      setGame((curr) => {
        if (!curr || curr.status !== 'playing' || curr.turnSeat === 0) return curr;
        const botIdx = curr.turnSeat;
        const bot = curr.seats[botIdx];
        const playable = getPlayableTiles(
          bot.hand,
          curr.leftEnd,
          curr.rightEnd,
          curr.mustPlayDoubleSix
        );
        if (playable.length === 0) {
          if (curr.mode === '2p' && curr.boneyard.length > 0) {
            return applyDraw(curr, botIdx);
          }
          return applyPass(curr, botIdx);
        }
        // Smart greedy bot: prefer highest pip / double tiles
        const best = [...playable].sort((a, b) => {
          const doubleBonus = (b.a === b.b ? 6 : 0) - (a.a === a.b ? 6 : 0);
          return doubleBonus + (tilePips(b) - tilePips(a));
        })[0];
        const sides = getPlayableSides(best, curr.leftEnd, curr.rightEnd, curr.mustPlayDoubleSix);
        return applyPlay(curr, botIdx, best.id, sides[0]);
      });
    }, botSpeedMs);

    return () => {
      if (botTimerRef.current !== null) {
        window.clearTimeout(botTimerRef.current);
        botTimerRef.current = null;
      }
    };
  }, [game, applyPlay, applyDraw, applyPass, botSpeedMs]);

  const playTile = useCallback(
    (tileId: string, side?: PlaySide) => {
      setGame((curr) => {
        if (!curr || curr.status !== 'playing' || curr.turnSeat !== 0) return curr;
        return applyPlay(curr, 0, tileId, side);
      });
    },
    [applyPlay]
  );

  const drawTile = useCallback(() => {
    setGame((curr) => {
      if (!curr || curr.status !== 'playing' || curr.turnSeat !== 0) return curr;
      return applyDraw(curr, 0);
    });
  }, [applyDraw]);

  const passTurn = useCallback(() => {
    setGame((curr) => {
      if (!curr || curr.status !== 'playing' || curr.turnSeat !== 0) return curr;
      return applyPass(curr, 0);
    });
  }, [applyPass]);

  const nextRound = useCallback(() => {
    setGame((curr) => {
      if (!curr || curr.status !== 'round_over') return curr;
      return dealNewRound(curr);
    });
  }, []);

  const rematch = useCallback(() => {
    setGame((curr) => {
      if (!curr) return curr;
      return dealNewRound({
        ...curr,
        roundNumber: 0,
        lastRoundWinnerSeat: null,
        scores: [0, 0],
        matchSummary: null,
        roundSummary: null,
      });
    });
  }, []);

  const sendChat = useCallback(
    (text: string) => {
      setGame((curr) => {
        if (!curr) return curr;
        return {
          ...curr,
          chat: [
            ...curr.chat,
            {
              id: `c_${Date.now()}`,
              senderId: myId,
              senderName: myName,
              avatarId: myAvatar,
              text: text.slice(0, 200),
              timestamp: Date.now(),
            },
          ].slice(-60),
        };
      });
    },
    [myId, myName, myAvatar]
  );

  const snapshot: RoomStateSnapshot | null = game
    ? (() => {
        const mySeat = 0;
        const myHand = game.seats[0].hand;
        const isMyTurn = game.status === 'playing' && game.turnSeat === 0;
        const playable = isMyTurn
          ? getPlayableTiles(myHand, game.leftEnd, game.rightEnd, game.mustPlayDoubleSix)
          : [];
        const revealAll = game.status === 'round_over' || game.status === 'match_over';
        const seats: PlayerSeatView[] = game.seats.map((s) => ({
          seat: s.seat,
          team: s.team,
          playerId: s.playerId,
          uid: null,
          displayName: s.displayName,
          avatarId: s.avatarId,
          connected: true,
          ready: s.ready,
          handCount: s.hand.length,
          passedLastTurn: s.passedLastTurn,
          ...(revealAll ? { revealedHand: s.hand, revealedPips: handPips(s.hand) } : {}),
        }));
        return {
          code: 'LOCAL',
          name: `Juego Local (${game.mode === '2p' ? '2J' : '4J'})`,
          mode: game.mode,
          targetScore: game.targetScore,
          stakeCoins: 0,
          isPrivate: true,
          status: game.status,
          hostPlayerId: myId,
          roundNumber: game.roundNumber,
          scores: game.scores,
          turnSeat: game.turnSeat,
          turnDeadline: null,
          mustPlayDoubleSix: game.mustPlayDoubleSix,
          leftEnd: game.leftEnd,
          rightEnd: game.rightEnd,
          boneyardCount: game.boneyard.length,
          board: game.board,
          seats,
          mySeat,
          myHand,
          playableTileIds: playable.map((t) => t.id),
          canDraw: isMyTurn && game.mode === '2p' && playable.length === 0 && game.boneyard.length > 0,
          canPass:
            isMyTurn &&
            playable.length === 0 &&
            (game.mode === '4p' || game.boneyard.length === 0),
          roundSummary: game.roundSummary,
          matchSummary: game.matchSummary,
          chat: game.chat,
          lastEventText: game.lastEventText,
        };
      })()
    : null;

  return {
    localRoom: snapshot,
    startLocalGame,
    exitLocalGame,
    playTile,
    drawTile,
    passTurn,
    nextRound,
    rematch,
    sendChat,
  };
}
