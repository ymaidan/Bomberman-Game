const GameRoom = require('./GameRoom');

class RoomManager {
    constructor() {
        this.rooms = new Map();
        this.playerRooms = new Map();
        this.roomTimers = new Map();
    }

    findAvailableRoom() {
        for (const [roomId, room] of this.rooms) {
            if (!room.isFull() && room.gameState === 'waiting') {
                return roomId;
            }
        }
        return null;
    }

    createRoom() {
        const roomId = `room_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
        const room = new GameRoom(roomId);
        this.rooms.set(roomId, room);
        console.log(`Room created: ${roomId}`);
        return roomId;
    }

    getRoom(roomId) {
        return this.rooms.get(roomId);
    }

    getPlayerRoom(playerId) {
        return this.playerRooms.get(playerId);
    }

    setPlayerRoom(playerId, roomId) {
        this.playerRooms.set(playerId, roomId);
    }

    removePlayerRoom(playerId) {
        this.playerRooms.delete(playerId);
    }

    cleanUpEmptyRooms() {
        for (const [roomId, room] of this.rooms) {
            if (room.isEmpty()) {
                this.rooms.delete(roomId);
                console.log(`Room ${roomId} has been deleted due to inactivity.`);
            }
        }
    }

    // Timer management
    setTimer(roomId, timer, timerType = 'default') {
        const timerKey = timerType === 'final' ? roomId + '_final' : roomId;
        this.roomTimers.set(timerKey, timer);
    }

    clearTimer(roomId, timerType = 'default') {
        const timerKey = timerType === 'final' ? roomId + '_final' : roomId;
        if (this.roomTimers.has(timerKey)) {
            clearTimeout(this.roomTimers.get(timerKey));
            this.roomTimers.delete(timerKey);
            return true;
        }
        return false;
    }

    clearAllTimers(roomId) {
        this.clearTimer(roomId, 'default');
        this.clearTimer(roomId, 'final');
    }

    hasTimer(roomId, timerType = 'default') {
        const timerKey = timerType === 'final' ? roomId + '_final' : roomId;
        return this.roomTimers.has(timerKey);
    }

    logRoomState(roomId, action) {
        const room = this.rooms.get(roomId);
        if (room) {
            console.log(`📊 SERVER: ${action} - Room ${roomId}: ${room.getAllPlayers().length}/4 players, state: ${room.gameState}`);
        }
    }
}

module.exports = RoomManager;