import { v4 as uuidv4 } from 'uuid';
import type { Server, Socket } from 'socket.io';
import {
  createGame, makePlay, skipTurn, startNewRound, startNewGame, chooseMove, findValidPlays,
  createBotMemory, getRandomPersonality,
  type GameState, type GameConfig, type PlayerInit, type BotDifficulty, type GameEvent,
  type ValidPlay, type BotMemory, type BotPersonality
} from '@super6/engine';
import type { RoomStatePayload, MaskedGameState, MaskedPlayerState } from '@super6/shared';

export interface RoomPlayer {
  id: string;
  name: string;
  isBot: boolean;
  botDifficulty?: BotDifficulty;
  isOnline: boolean;
  sessionToken: string;
  socketId?: string;
  botMemory?: BotMemory;
  botPersonality?: BotPersonality;
}

export class Room {
  public code: string;
  public hostId: string;
  public players: RoomPlayer[] = [];
  public settings: GameConfig = { numDecks: 2, turnTimerSeconds: null, gameMode: 'standard' };
  public gameState: GameState | null = null;
  
  private turnTimer: NodeJS.Timeout | null = null;
  private dealDelayTimer: NodeJS.Timeout | null = null;
  public timerDeadline: number | null = null;
  private io: Server;

  constructor(io: Server, code: string, hostName: string, hostSocketId: string) {
    this.io = io;
    this.code = code;
    this.hostId = uuidv4();
    this.addPlayer(this.hostId, hostName, false, hostSocketId);
  }

  public addPlayer(id: string, name: string, isBot: boolean, socketId?: string, botDifficulty?: BotDifficulty): RoomPlayer {
    const sessionToken = uuidv4();
    const botMemory = isBot ? createBotMemory() : undefined;
    const botPersonality = isBot ? getRandomPersonality() : undefined;
    const player: RoomPlayer = {
      id, name, isBot, botDifficulty, isOnline: !isBot, sessionToken, socketId,
      botMemory, botPersonality
    };
    this.players.push(player);
    return player;
  }

  public removePlayer(id: string) {
    this.players = this.players.filter(p => p.id !== id);
    if (this.hostId === id && this.players.length > 0) {
      // Transfer host to first human, or keep first bot if only bots (room will be cleaned up soon)
      const nextHuman = this.players.find(p => !p.isBot);
      this.hostId = nextHuman ? nextHuman.id : this.players[0].id;
    }
  }

  /** Handle player reconnection - update socket, mark online, sync state */
  public handleReconnect(playerId: string, newSocketId: string) {
    const player = this.players.find(p => p.id === playerId);
    if (!player) return false;

    player.socketId = newSocketId;
    player.isOnline = true;
    this.broadcastRoomState();

    if (this.gameState) {
      this.syncGameStateToPlayer(playerId);
    }
    return true;
  }

  public getPlayerBySession(sessionToken: string): RoomPlayer | undefined {
    return this.players.find(p => p.sessionToken === sessionToken);
  }

  public getPlayerBySocket(socketId: string): RoomPlayer | undefined {
    return this.players.find(p => p.socketId === socketId);
  }

  public getRoomStatePayload(): RoomStatePayload {
    return {
      roomCode: this.code,
      hostId: this.hostId,
      players: this.players.map(p => ({
        id: p.id, name: p.name, isBot: p.isBot, 
        botDifficulty: p.botDifficulty, isOnline: p.isOnline
      })),
      settings: this.settings,
      hasStarted: this.gameState !== null
    };
  }

  public broadcastRoomState() {
    this.io.to(this.code).emit('room_state', this.getRoomStatePayload());
  }

  public autoFillBots() {
    const currentCount = this.players.length;
    const toAdd = 6 - currentCount;
    for (let i = 0; i < toAdd; i++) {
      const botCount = this.players.filter(p => p.isBot).length;
      this.addPlayer(`bot_${uuidv4()}`, `Bot ${botCount + 1}`, true, undefined, 'medium');
    }
    this.broadcastRoomState();
  }

  public broadcastGameState() {
    if (!this.gameState) return;
    for (const player of this.players) {
      if (player.isBot || !player.isOnline || !player.socketId) continue;
      
      const maskedPlayers: MaskedPlayerState[] = this.gameState.players.map(p => {
        const isSelf = p.id === player.id;
        const base: MaskedPlayerState = {
          id: p.id,
          name: p.name,
          isBot: p.isBot,
          botDifficulty: p.botDifficulty,
          isOut: p.isOut,
          finishPosition: p.finishPosition,
          seatIndex: p.seatIndex,
          cardCount: p.hand.length,
        };
        if (isSelf) {
          base.hand = p.hand;
        }
        return base;
      });

      const maskedState: MaskedGameState = {
        config: this.gameState.config,
        currentPlayerIndex: this.gameState.currentPlayerIndex,
        roundPlays: this.gameState.roundPlays,
        lastPlay: this.gameState.lastPlay,
        lastPlayerId: this.gameState.lastPlayerId,
        skippedSinceLastPlay: this.gameState.skippedSinceLastPlay,
        finishOrder: this.gameState.finishOrder,
        roundNumber: this.gameState.roundNumber,
        phase: this.gameState.phase,
        loserId: this.gameState.loserId,
        dealerIndex: this.gameState.dealerIndex,
        leaderIndex: this.gameState.leaderIndex,
        players: maskedPlayers,
        timerDeadline: this.timerDeadline,
      };
      
      this.io.to(player.socketId).emit('game_state', maskedState);
    }
  }

  /** Sync full game state to a specific player (for reconnection) */
  public syncGameStateToPlayer(playerId: string) {
    if (!this.gameState) return;
    const player = this.players.find(p => p.id === playerId);
    if (!player || !player.socketId) return;

    // Same masked state as broadcastGameState but for a specific player
    const maskedPlayers: MaskedPlayerState[] = this.gameState.players.map(p => {
      const isSelf = p.id === playerId;
      const base: MaskedPlayerState = {
        id: p.id,
        name: p.name,
        isBot: p.isBot,
        botDifficulty: p.botDifficulty,
        isOut: p.isOut,
        finishPosition: p.finishPosition,
        seatIndex: p.seatIndex,
        cardCount: p.hand.length,
      };
      if (isSelf) {
        base.hand = p.hand;
      }
      return base;
    });

    const maskedState: MaskedGameState = {
      config: this.gameState.config,
      currentPlayerIndex: this.gameState.currentPlayerIndex,
      roundPlays: this.gameState.roundPlays,
      lastPlay: this.gameState.lastPlay,
      lastPlayerId: this.gameState.lastPlayerId,
      skippedSinceLastPlay: this.gameState.skippedSinceLastPlay,
      finishOrder: this.gameState.finishOrder,
      roundNumber: this.gameState.roundNumber,
      phase: this.gameState.phase,
      loserId: this.gameState.loserId,
      dealerIndex: this.gameState.dealerIndex,
      leaderIndex: this.gameState.leaderIndex,
      players: maskedPlayers,
      timerDeadline: this.timerDeadline,
    };

    this.io.to(player.socketId).emit('game_state', maskedState);
  }

  public broadcastEvents(events: GameEvent[]) {
    for (const event of events) {
      this.io.to(this.code).emit('event', event);
    }
  }

  public startGame() {
    if (this.players.length < 2 || this.players.length > 6) throw new Error("Need 2-6 players");

    const initPlayers: PlayerInit[] = this.players.map((p, i) => ({
      id: p.id, name: p.name, isBot: p.isBot, botDifficulty: p.botDifficulty, seatIndex: i
    }));

    this.gameState = createGame(initPlayers, this.settings);
    this.broadcastRoomState();
    this.broadcastGameState();
    // Allow client shuffling and dealing animation to complete before bots or timer begin
    this.dealDelayTimer = setTimeout(() => {
      this.dealDelayTimer = null;
      this.checkTurn();
    }, 2400);
  }

  public clearTimer() {
    if (this.turnTimer) {
      clearTimeout(this.turnTimer);
      this.turnTimer = null;
    }
    if (this.dealDelayTimer) {
      clearTimeout(this.dealDelayTimer);
      this.dealDelayTimer = null;
    }
    this.timerDeadline = null;
  }

  public handlePlay(playerId: string, cardIds: string[]) {
    if (!this.gameState) return;
    try {
      const result = makePlay(this.gameState, playerId, cardIds);
      this.gameState = result.state;
      this.clearTimer();
      this.broadcastEvents(result.events);
      this.broadcastGameState();
      this.checkTurn();
    } catch (err: any) {
      const p = this.players.find(x => x.id === playerId);
      if (p?.socketId) this.io.to(p.socketId).emit('error', { code: 'INVALID_PLAY', message: err.message });
    }
  }

  public handleSkip(playerId: string) {
    if (!this.gameState) return;
    try {
      const result = skipTurn(this.gameState, playerId);
      this.gameState = result.state;
      this.clearTimer();
      this.broadcastEvents(result.events);
      this.broadcastGameState();
      this.checkTurn();
    } catch (err: any) {
      const p = this.players.find(x => x.id === playerId);
      if (p?.socketId) this.io.to(p.socketId).emit('error', { code: 'INVALID_SKIP', message: err.message });
    }
  }

  public handleNextRound() {
    if (!this.gameState || this.gameState.phase !== 'round_end') return;
    const result = startNewRound(this.gameState);
    this.gameState = result.state;
    this.clearTimer();
    this.broadcastEvents(result.events);
    this.broadcastGameState();
    this.checkTurn();
  }

  public handleNextGame() {
    if (!this.gameState || this.gameState.phase !== 'game_over') return;
    const result = startNewGame(this.gameState);
    this.gameState = result.state;
    this.clearTimer();
    this.broadcastEvents(result.events);
    this.broadcastGameState();
    this.dealDelayTimer = setTimeout(() => {
      this.dealDelayTimer = null;
      this.checkTurn();
    }, 2400);
  }

  public checkTurn() {
    if (!this.gameState) return;
    
    if (this.gameState.phase === 'round_end') {
      this.timerDeadline = Date.now() + 2200;
      this.broadcastGameState();
      this.turnTimer = setTimeout(() => this.handleNextRound(), 2200);
      return;
    }
    
    if (this.gameState.phase !== 'playing') return;
    
    const curIdx = this.gameState.currentPlayerIndex;
    const curPlayer = this.gameState.players[curIdx];
    const roomPlayer = this.players.find(p => p.id === curPlayer.id);
    
    if (!roomPlayer) return;

    if (roomPlayer.isBot) {
      // Natural bot deliberation delay: 1200ms - 2200ms so bots don't play instantly
      const delay = Math.floor(Math.random() * 1000) + 1200;
      this.timerDeadline = Date.now() + delay;
      this.broadcastGameState();

      const expectedRound = this.gameState.roundNumber;
      const expectedPlayerIdx = curIdx;
      const expectedPlaysCount = this.gameState.roundPlays.length;

      this.turnTimer = setTimeout(() => {
        if (!this.gameState || this.gameState.phase !== 'playing') return;
        if (this.gameState.roundNumber !== expectedRound) return;
        if (this.gameState.currentPlayerIndex !== expectedPlayerIdx) return;
        if (this.gameState.roundPlays.length !== expectedPlaysCount) return;

        const ctx = {
          selfId: curPlayer.id,
          players: this.gameState.players.map(p => ({
            id: p.id, cardCount: p.hand.length, isOut: p.isOut, finishPosition: p.finishPosition
          })),
          roundPlays: this.gameState.roundPlays,
          roundNumber: this.gameState.roundNumber,
          numDecks: this.gameState.config.numDecks,
        };
        const move = chooseMove(
          curPlayer.hand, this.gameState.lastPlay, ctx,
          roomPlayer.botDifficulty || 'medium',
          roomPlayer.botMemory,
          roomPlayer.botPersonality
        );
        
        if (move.action === 'play') {
          this.handlePlay(curPlayer.id, move.cardIds);
        } else {
          this.handleSkip(curPlayer.id);
        }
      }, delay);
    } else {
      // Human turn
      const timerSecs = this.settings.turnTimerSeconds;
      const expectedRound = this.gameState.roundNumber;
      const expectedPlayerIdx = curIdx;
      
      // Auto-play/skip if disconnected, or start timer
      if (!roomPlayer.isOnline) {
         // Auto-handle disconnected players quickly (e.g. 2s) to keep game moving
         this.timerDeadline = Date.now() + 2000;
         this.broadcastGameState();
         this.turnTimer = setTimeout(() => {
           if (!this.gameState || this.gameState.roundNumber !== expectedRound || this.gameState.currentPlayerIndex !== expectedPlayerIdx) return;
           this.autoPlayOrSkip(curPlayer.id);
         }, 2000);
      } else if (timerSecs) {
        this.timerDeadline = Date.now() + timerSecs * 1000;
        this.broadcastGameState();
        this.turnTimer = setTimeout(() => {
          if (!this.gameState || this.gameState.roundNumber !== expectedRound || this.gameState.currentPlayerIndex !== expectedPlayerIdx) return;
          this.autoPlayOrSkip(curPlayer.id);
        }, timerSecs * 1000);
      }
    }
  }

  private autoPlayOrSkip(playerId: string) {
    if (!this.gameState || this.gameState.phase !== 'playing') return;
    if (this.gameState.players[this.gameState.currentPlayerIndex].id !== playerId) return;
    
    const curPlayer = this.gameState.players[this.gameState.currentPlayerIndex];
    if (this.gameState.lastPlay === null) {
      // Must lead -> play lowest valid play
      const valid = findValidPlays(curPlayer.hand, null);
      if (valid.length > 0) {
        // Simple sort to find lowest
        valid.sort((a, b) => {
          if (a.type !== b.type) return a.type === 'set' ? -1 : 1;
          if (a.type === 'set' && b.type === 'set') return a.count - b.count || a.rankIndex - b.rankIndex;
          if (a.type === 'super_six' && b.type === 'super_six') return a.strength - b.strength;
          return 0;
        });
        this.handlePlay(playerId, valid[0].cards.map(c => c.id));
      }
    } else {
      this.handleSkip(playerId);
    }
  }
}
