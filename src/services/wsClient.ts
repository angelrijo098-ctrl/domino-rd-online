import { AvatarId, GameMode, PublicRoomSummary, RoomStateSnapshot, TargetScore } from '../shared/dominoTypes.ts';

export type WsEventHandler = {
  onStatus?: (connected: boolean) => void;
  onRoomsList?: (rooms: PublicRoomSummary[]) => void;
  onRoomState?: (state: RoomStateSnapshot) => void;
  onRoomLeft?: () => void;
  onError?: (message: string) => void;
};

class DominoSocketClient {
  private ws: WebSocket | null = null;
  private handlers: WsEventHandler = {};
  private reconnectTimer: number | null = null;
  private manuallyClosed = false;
  private identity: {
    playerId: string;
    uid: string | null;
    displayName: string;
    avatarId: AvatarId;
  } | null = null;
  private lastRoomCode: string | null = null;
  private pendingQueue: Record<string, unknown>[] = [];

  public connect(handlers: WsEventHandler) {
    this.handlers = handlers;
    this.manuallyClosed = false;
    this.openSocket();
  }

  private openSocket() {
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${protocol}//${window.location.host}`;
    const socket = new WebSocket(url);
    this.ws = socket;

    socket.onopen = () => {
      // ALWAYS identify BEFORE any room:create / room:join / reconnect so the server
      // binds the seat to the player's real ID instead of a temporary socket ID.
      if (this.identity) {
        socket.send(JSON.stringify({ type: 'auth:identify', ...this.identity }));
      }
      if (this.pendingQueue.length > 0) {
        const queued = this.pendingQueue.splice(0, this.pendingQueue.length);
        for (const payload of queued) {
          socket.send(JSON.stringify(payload));
        }
      }
      if (this.lastRoomCode) {
        socket.send(JSON.stringify({ type: 'room:join', code: this.lastRoomCode }));
      }
      this.handlers.onStatus?.(true);
    };

    socket.onmessage = (event) => {
      try {
        const data = JSON.parse(String(event.data));
        if (data.type === 'rooms:list' && Array.isArray(data.rooms)) {
          this.handlers.onRoomsList?.(data.rooms);
        } else if (data.type === 'room:state' && data.state) {
          this.lastRoomCode = data.state.code;
          this.handlers.onRoomState?.(data.state);
        } else if (data.type === 'room:left') {
          this.lastRoomCode = null;
          this.handlers.onRoomLeft?.();
        } else if (data.type === 'error' && data.message) {
          const msg = String(data.message);
          if (
            msg.includes('no encontrada') ||
            msg.includes('ya está llena') ||
            msg.includes('ya está en curso')
          ) {
            this.lastRoomCode = null;
          }
          this.handlers.onError?.(msg);
        }
      } catch {
        // Ignore malformed frame
      }
    };

    socket.onclose = () => {
      this.handlers.onStatus?.(false);
      this.ws = null;
      if (!this.manuallyClosed) {
        this.reconnectTimer = window.setTimeout(() => this.openSocket(), 1500);
      }
    };

    socket.onerror = () => {
      // onclose will handle reconnect
    };
  }

  public disconnect() {
    this.manuallyClosed = true;
    this.pendingQueue = [];
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.ws?.close();
    this.ws = null;
  }

  public identify(identity: {
    playerId: string;
    uid: string | null;
    displayName: string;
    avatarId: AvatarId;
  }) {
    this.identity = identity;
    this.send({ type: 'auth:identify', ...identity }, false);
  }

  public refreshRooms() {
    this.send({ type: 'rooms:refresh' }, false);
  }

  public createRoom(params: {
    name: string;
    mode: GameMode;
    targetScore: TargetScore;
    stakeCoins: number;
    isPrivate: boolean;
  }) {
    this.send({ type: 'room:create', ...params }, true);
  }

  public joinRoom(code: string) {
    const clean = code.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!clean) return;
    this.send({ type: 'room:join', code: clean }, true);
  }

  public leaveRoom() {
    this.lastRoomCode = null;
    this.pendingQueue = this.pendingQueue.filter(
      (p) => p.type !== 'room:join' && p.type !== 'room:create'
    );
    this.send({ type: 'room:leave' }, false);
  }

  public playTile(tileId: string, side?: 'left' | 'right') {
    this.send({ type: 'game:play', tileId, side }, false);
  }

  public drawTile() {
    this.send({ type: 'game:draw' }, false);
  }

  public passTurn() {
    this.send({ type: 'game:pass' }, false);
  }

  public readyNextRound() {
    this.send({ type: 'game:next_round' }, false);
  }

  public requestRematch() {
    this.send({ type: 'game:rematch' }, false);
  }

  public sendChat(text: string) {
    this.send({ type: 'chat:send', text }, false);
  }

  private send(payload: Record<string, unknown>, queueIfOffline: boolean) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
    } else if (queueIfOffline) {
      // Keep only the latest room action so rapid taps don't double-create rooms
      if (payload.type === 'room:create' || payload.type === 'room:join') {
        this.pendingQueue = this.pendingQueue.filter(
          (p) => p.type !== 'room:create' && p.type !== 'room:join'
        );
      }
      this.pendingQueue.push(payload);
      if (!this.manuallyClosed) {
        this.openSocket();
      }
    }
  }
}

export const socketClient = new DominoSocketClient();
