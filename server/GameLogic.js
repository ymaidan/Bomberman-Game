const MESSAGE_TYPES = require('./MessageTypes');

class GameLogic {
    constructor(io, roomManager) {
        this.io = io;
        this.roomManager = roomManager;
    }

    startGameForRoom(roomId) {
        const room = this.roomManager.getRoom(roomId);
        if (!room) {
            console.log('❌ SERVER: Room not found when trying to start game:', roomId);
            return;
        }

        if (room.gameState === 'playing') {
            console.log('⚠️ SERVER: Game already started for room:', roomId);
            return;
        }

        console.log('🚀 SERVER: Starting game for room:', roomId, 'with', room.getAllPlayers().length, 'players');
        
        const success = room.startGame();
        
        if (success) {
            this.roomManager.clearAllTimers(roomId);
            
            this.io.to(roomId).emit(MESSAGE_TYPES.GAME_START, {
                players: room.getAllPlayers(),
                gameStartTime: room.gameStartTime,
                roomId: roomId,
                mapGrid: room.mapGrid,
                message: 'Game has started! No new players can join.'
            });

            console.log('✅ SERVER: Game started successfully for room:', roomId);
            console.log('🔒 SERVER: Room is now closed to new players');
        } else {
            console.log('❌ SERVER: Failed to start game for room:', roomId);
        }
    }

    startRoomTimer(roomId) {
        console.log('⏰ SERVER: Starting 20-second wait timer for:', roomId);
        
        this.roomManager.clearTimer(roomId);

        const timer = setTimeout(() => {
            console.log('⏰ SERVER: 20-second wait timer expired for:', roomId);
            
            const room = this.roomManager.getRoom(roomId);
            if (!room) {
                console.log('❌ SERVER: Room not found when timer expired');
                return;
            }

            const allPlayers = room.getAllPlayers();
            const playerCount = allPlayers.length;
            
            console.log(`📊 SERVER: Wait timer expired - ${playerCount} players in room`);

            if (playerCount >= 2) {
                console.log('🚀 SERVER: Starting 10-second final countdown!');
                this.startFinalCountdown(roomId);
            } else {
                console.log('❌ SERVER: Not enough players - kicking back to home');
                
                this.io.to(roomId).emit(MESSAGE_TYPES.TIMER_EXPIRED, {
                    message: 'Not enough players joined. Please try again.',
                    playerCount: playerCount
                });
                
                setTimeout(() => {
                    allPlayers.forEach(player => {
                        const socket = this.io.sockets.sockets.get(player.id);
                        if (socket) {
                            this.roomManager.removePlayerRoom(player.id);
                            socket.leave(roomId);
                        }
                    });
                    this.roomManager.rooms.delete(roomId);
                    console.log('🗑️ SERVER: Room deleted - not enough players');
                }, 1000);
            }
        }, 20000);

        this.roomManager.setTimer(roomId, timer);

        this.io.to(roomId).emit(MESSAGE_TYPES.GAME_START_TIMER, {
            type: 'WAITING_FOR_PLAYERS',
            duration: 20000,
            timestamp: Date.now(),
            message: 'Waiting for more players to join...'
        });
    }

    startFinalCountdown(roomId) {
        console.log('🚀 SERVER: Starting 10-second final countdown for room:', roomId);
        
        this.roomManager.clearTimer(roomId, 'final');

        this.io.to(roomId).emit(MESSAGE_TYPES.GAME_START_TIMER, {
            type: 'FINAL_COUNTDOWN',
            duration: 10000,
            timestamp: Date.now(),
            message: 'Game starting soon! Get ready...'
        });

        const finalTimer = setTimeout(() => {
            console.log('🚀 SERVER: Final countdown finished - starting game!');
            this.startGameForRoom(roomId);
        }, 10000);

        this.roomManager.setTimer(roomId, finalTimer, 'final');
    }

    restartWaitTimer(roomId) {
        console.log('🔄 SERVER: Restarting 20-second wait timer for room:', roomId);
        this.roomManager.clearAllTimers(roomId);
        this.startRoomTimer(roomId);
    }
}

module.exports = GameLogic;