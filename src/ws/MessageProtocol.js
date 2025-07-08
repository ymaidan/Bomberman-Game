export default class MessageProtocol {
    constructor() {
        this.MESSAGE_TYPES = {
            PLAYER_JOIN: 'player-join',
            PLAYER_MOVE: 'player-move',
            BOMB_PLACE: 'bomb-place',
            BOMB_EXPLODE: 'bomb-explode',
            POWERUP_COLLECT: 'powerup-collect',
            CHAT_MESSAGE: 'chat-message',
            GAME_START: 'game-start',
            GAME_END: 'game-end'
        };
    }
    
    // Message creation methods will be added in later tasks
} 