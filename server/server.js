const express = require('express');
const { createServer } = require('http');
const { Server } = require('socket.io');

const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer, {
    cors: {
        origin: '*',
        methods: ['GET', 'POST']
    }
});

// Serve static files from root directory
app.use(express.static('.'));


const MESSAGE_TYPES = {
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
            GAME_END: 'GAME_END',

            // gameplay
            PLAYER_JOIN: 'PLAYER_JOIN',
            PLAYER_MOVE: 'PLAYER_MOVE',
            BOMB_PLACED: 'BOMB_PLACED',
            BOMB_EXPLODED: 'BOMB_EXPLODED',
            POWERUP_COLLECT: 'POWERUP_COLLECT',
            CHAT_MESSAGE: 'CHAT_MESSAGE',

            // state sync
            ROOM_STATE: 'ROOM_STATE',
            GAME_STATE: 'GAME_STATE',

            // error handling
            ERROR: 'ERROR',
}


// game state management
class GameRoom {
    constructor(roomId){
        this.roomId = roomId
        this.players = new Map()
        this.maxPlayers = 4
        this.gameState = 'waiting' // waiting, playing, finished
        this.bombs = []
        this.powerups = []
        this.gameStartTime = null
    }

    // if user need to join the room then we need to check if the room is full or not, otherwise we can add the user to the room with default position
    addPlayer(playerId, PlayerData){
        if (this.players.size >= this.maxPlayers) {
            return false; // Room is full
        }
        this.players.set(playerId, {
            id: playerId,
            nikname: PlayerData.nickname || `Player${this.players.size + 1}`,
            x: 1,
            y: 1,
            lives: 3,
            speed: 1,
            bombCount: 1,
            bombRange: 1,
            joindAt: new Date(),
            isReady: false,
        });
        return true; // Player added successfully
    }

    //remove player from the room
    removePlayer(playerId) {
        if (this.players.has(playerId)) {
            this.players.delete(playerId);
            return true; // Player removed successfully
        }
        return false; // Player not found
    }

    // Get player data by ID
    getPlayer(playerId) {
        return this.players.get(playerId);
    }

    // Get all players in the room
    getAllPlayers() {
        return Array.from(this.players.values());
    }
    
    // Check if the room is full
    isFull() {
        return this.players.size >= this.maxPlayers;
    }

    // check if the room is empty
    isEmpty() {
        return this.players.size === 0;
    }

    // can start the game if there are enough players and palyers are ready
    canStartGame() {
        return this.players.size >= 2 && Array.from(this.players.values()).every(player => player.isReady);
    }

    // Start the game
    startGame() {
        if (this.canStartGame()) {
            this.gameState = 'playing';
            this.gameStartTime = new Date();
            // Initialize bombs and powerups here if needed
            console.log(`Game started in room ${this.roomId}`);
            return true; // Game started successfully
        }
        return false; // Cannot start game
    }
}


// Socket.IO connection handling
io.on('connection', (socket) => {
    console.log('A user connected');
    
    socket.on('disconnect', () => {
        console.log('User disconnected');
    });
});

const PORT = process.env.PORT || 3000;
httpServer.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
