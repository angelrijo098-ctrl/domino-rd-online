import { DominoTile, PlacedTile, PlaySide } from './dominoTypes.ts';

export function createDoubleSixSet(): DominoTile[] {
  const tiles: DominoTile[] = [];
  for (let a = 0; a <= 6; a++) {
    for (let b = a; b <= 6; b++) {
      tiles.push({ id: `${a}-${b}`, a, b });
    }
  }
  return tiles;
}

export function shuffleTiles(tiles: DominoTile[]): DominoTile[] {
  const arr = [...tiles];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function tilePips(tile: DominoTile): number {
  return tile.a + tile.b;
}

export function handPips(hand: DominoTile[]): number {
  return hand.reduce((sum, tile) => sum + tile.a + tile.b, 0);
}

export function isDouble(tile: DominoTile): boolean {
  return tile.a === tile.b;
}

export function findHighestDoubleSeat(hands: DominoTile[][]): number {
  for (let d = 6; d >= 0; d--) {
    const targetId = `${d}-${d}`;
    for (let seat = 0; seat < hands.length; seat++) {
      if (hands[seat].some((t) => t.id === targetId)) {
        return seat;
      }
    }
  }
  // Fallback: seat with highest single tile pip sum
  let bestSeat = 0;
  let bestSum = -1;
  for (let seat = 0; seat < hands.length; seat++) {
    for (const tile of hands[seat]) {
      const s = tilePips(tile);
      if (s > bestSum) {
        bestSum = s;
        bestSeat = seat;
      }
    }
  }
  return bestSeat;
}

export function getPlayableSides(
  tile: DominoTile,
  leftEnd: number | null,
  rightEnd: number | null,
  mustPlayDoubleSix: boolean
): PlaySide[] {
  if (leftEnd === null || rightEnd === null) {
    if (mustPlayDoubleSix) {
      return tile.id === '6-6' ? ['left'] : [];
    }
    return ['left'];
  }
  const sides: PlaySide[] = [];
  if (tile.a === leftEnd || tile.b === leftEnd) {
    sides.push('left');
  }
  if (rightEnd !== leftEnd && (tile.a === rightEnd || tile.b === rightEnd)) {
    sides.push('right');
  }
  return sides;
}

export function getPlayableTiles(
  hand: DominoTile[],
  leftEnd: number | null,
  rightEnd: number | null,
  mustPlayDoubleSix: boolean
): DominoTile[] {
  return hand.filter(
    (tile) => getPlayableSides(tile, leftEnd, rightEnd, mustPlayDoubleSix).length > 0
  );
}

export function orientTileForSide(
  tile: DominoTile,
  side: PlaySide | 'start',
  leftEnd: number | null,
  rightEnd: number | null
): [number, number] | null {
  if (side === 'start' || leftEnd === null || rightEnd === null) {
    return [tile.a, tile.b];
  }
  if (side === 'left') {
    if (tile.b === leftEnd) return [tile.a, tile.b];
    if (tile.a === leftEnd) return [tile.b, tile.a];
    return null;
  }
  if (side === 'right') {
    if (tile.a === rightEnd) return [tile.a, tile.b];
    if (tile.b === rightEnd) return [tile.b, tile.a];
    return null;
  }
  return null;
}

export function placeTileOnBoard(
  board: PlacedTile[],
  tile: DominoTile,
  requestedSide: PlaySide,
  leftEnd: number | null,
  rightEnd: number | null,
  playedBySeat: number,
  seq: number
): {
  board: PlacedTile[];
  leftEnd: number;
  rightEnd: number;
  placed: PlacedTile;
  isCapicua: boolean;
} | null {
  if (board.length === 0 || leftEnd === null || rightEnd === null) {
    const placed: PlacedTile = {
      tile,
      side: 'start',
      oriented: [tile.a, tile.b],
      isDouble: isDouble(tile),
      playedBySeat,
      seq,
    };
    return {
      board: [placed],
      leftEnd: tile.a,
      rightEnd: tile.b,
      placed,
      isCapicua: false,
    };
  }

  const oriented = orientTileForSide(tile, requestedSide, leftEnd, rightEnd);
  if (!oriented) return null;

  const matchesBothBefore =
    !isDouble(tile) &&
    ((tile.a === leftEnd && tile.b === rightEnd) ||
      (tile.b === leftEnd && tile.a === rightEnd));

  const newLeft = requestedSide === 'left' ? oriented[0] : leftEnd;
  const newRight = requestedSide === 'right' ? oriented[1] : rightEnd;

  const placed: PlacedTile = {
    tile,
    side: requestedSide,
    oriented,
    isDouble: isDouble(tile),
    playedBySeat,
    seq,
  };

  return {
    board: requestedSide === 'left' ? [placed, ...board] : [...board, placed],
    leftEnd: newLeft,
    rightEnd: newRight,
    placed,
    isCapicua: matchesBothBefore && newLeft === newRight,
  };
}
