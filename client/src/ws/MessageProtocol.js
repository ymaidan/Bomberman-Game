export default class MessageProtocol {
    constructor() {
        this.MESSAGE_TYPES = {
            // room management
            JOIN_ROOM: 'JOIN_ROOM',
            LEAVE_ROOM: 'LEAVE_ROOM',
            ROOM_JOINED: 'ROOM_JOINED',
            ROOM_LEFT: 'ROOM_LEFT',
            PLAYER_JOINED: 'PLAYER_JOINED',
            PLAYER_LEFT: 'PLAYER_LEFT',

            // game control
            PLAYER_READY: 'PLAYER_READY',
            GAME_START: 'GAME_START',
            GAME_START_TIMER: 'GAME_START_TIMER',
            TIMER_EXPIRED: 'TIMER_EXPIRED', // Add this
            GAME_END: 'GAME_END',

            // gameplay
            PLAYER_JOIN: 'PLAYER_JOIN',
            PLAYER_MOVE: 'PLAYER_MOVE',
            PLAYER_PUSH: 'PLAYER_PUSH',
            BOMB_PLACED: 'BOMB_PLACED',
            BOMB_EXPLODED: 'BOMB_EXPLODED',
            POWERUP_COLLECT: 'POWERUP_COLLECT',
            
           // chat messages
            CHAT_MESSAGE: 'CHAT_MESSAGE',
            CHAT_HISTORY: 'CHAT_HISTORY',
            CHAT_ERROR: 'CHAT_ERROR',

            // state sync
            ROOM_STATE: 'ROOM_STATE',
            GAME_STATE: 'GAME_STATE',

            // error handling
            ERROR: 'ERROR',
        }
    }
    
    createChatMessage(message, roomId) {
        return {
            type: this.MESSAGE_TYPES.CHAT_MESSAGE,
            data: {
                message: message.trim(),
                roomId: roomId,
                timestamp: Date.now()
            }
        }
    }
} 