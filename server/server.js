const { time } = require('console');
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
            GAME_START_TIMER: 'GAME_START_TIMER', // Added for timer notification
            TIMER_EXPIRED: 'TIMER_EXPIRED', // Add this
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

        // player positions
        this.cornerPositions = [
            {x: 1, y: 1}, // Top-left corner --> player 1
            {x: 13 , y: 1}, // Top-right corner --> player 2
            {x: 1, y: 11}, // Bottom-left corner  --> player 3
            {x: 11, y: 13}, // bottom-right corner --> player 4
        ]

        thsi
    }

    // if user need to join the room then we need to check if the room is full or not, otherwise we can add the user to the room with default position
    addPlayer(playerId, PlayerData){
        if (this.players.size >= this.maxPlayers) {
            return false; // Room is full
        }
        const playerIndex = this.players.size; // Get the index for the new player
        const position = this.cornerPositions[playerIndex] || { x: 1, y: 1 }; // Default position if index exceeds
        this.players.set(playerId, {
            id: playerId,
            nickname: PlayerData.nickname || `Player${this.players.size + 1}`,
            x: position.x,
            y: position.y,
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


const rooms = new Map(); // Store game rooms by roomId
const playerRooms = new Map(); // Store playerId to roomId mapping

// Add this new function after the GameRoom class
function startGameForRoom(roomId) {
    const room = rooms.get(roomId);
    if (!room) return;

    console.log('🚀 SERVER: Starting game for room:', roomId);
    
    // Start the game
    room.startGame();
    
    // Notify all players in the room
    io.to(roomId).emit(MESSAGE_TYPES.GAME_START, {
        players: room.getAllPlayers(),
        gameStartTime: room.gameStartTime,
        roomId: roomId
    });

    console.log('✅ SERVER: Game started for room:', roomId);
}

// Add timer management for rooms
const roomTimers = new Map();

// Fix the startRoomTimer function
function startRoomTimer(roomId) {
    console.log('⏰ SERVER: Starting room timer for:', roomId);
    
    // Clear any existing timer
    if (roomTimers.has(roomId)) {
        clearTimeout(roomTimers.get(roomId));
    }

    // Start timer - kick players if not all ready when it expires
    const timer = setTimeout(() => {
        console.log('⏰ SERVER: Room timer expired for:', roomId);
        
        const room = rooms.get(roomId);
        if (!room) {
            console.log('❌ SERVER: Room not found when timer expired');
            return;
        }

        const allPlayers = room.getAllPlayers();
        const readyPlayers = allPlayers.filter(p => p.isReady);
        
        console.log(`📊 SERVER: Timer expired - ${readyPlayers.length}/${allPlayers.length} players ready`);

        // Check if ALL players are ready when timer expires
        if (allPlayers.length >= 2 && readyPlayers.length === allPlayers.length) {
            console.log('🚀 SERVER: Timer expired + all players ready - starting game!');
            startGameForRoom(roomId);
        } else {
            console.log('❌ SERVER: Timer expired, not all ready - kicking players back to home');
            
            // Notify all players that timer expired and kick them
            io.to(roomId).emit(MESSAGE_TYPES.TIMER_EXPIRED, {
                message: 'Time is up! All players must be ready to start the game.',
                readyCount: readyPlayers.length,
                totalCount: allPlayers.length
            });
            
            // Remove all players from the room after a short delay
            setTimeout(() => {
                allPlayers.forEach(player => {
                    const socket = io.sockets.sockets.get(player.id);
                    if (socket) {
                        playerRooms.delete(player.id);
                        socket.leave(roomId);
                    }
                });
                
                // Delete the room
                rooms.delete(roomId);
                console.log('🗑️ SERVER: Room deleted due to timer expiration');
            }, 1000);
        }
        
        roomTimers.delete(roomId);
    }, 30000); // 30 seconds

    roomTimers.set(roomId, timer);

    // Notify all players about timer start
    io.to(roomId).emit(MESSAGE_TYPES.GAME_START_TIMER, {
        duration: 30000, // 30 seconds
        timestamp: Date.now()
    });
}

// Add this new function after the startRoomTimer function
function startReadyCountdown(roomId) {
    console.log('🚀 SERVER: Starting ready countdown for room:', roomId);
    
    // Clear any existing ready countdown
    if (roomTimers.has(roomId + '_ready')) {
        clearTimeout(roomTimers.get(roomId + '_ready'));
    }

    // Notify all players that ready countdown started
    io.to(roomId).emit(MESSAGE_TYPES.GAME_START_TIMER, {
        type: 'READY_COUNTDOWN',
        duration: 5000, // 5 seconds - you can change this
        timestamp: Date.now(),
        message: 'All players ready! Game starting soon...'
    });

    // Start 5-second countdown
    const readyTimer = setTimeout(() => {
        console.log('🚀 SERVER: Ready countdown finished - starting game!');
        startGameForRoom(roomId);
    }, 5000); // 5 seconds - you can change this

    roomTimers.set(roomId + '_ready', readyTimer);
}


// utill funcs 
function findAvailableRoom(){
    for (const [roomId, room] of rooms) {
        if (!room.isFull() && room.gameState === 'waiting') {
            return roomId; // Return the first available room
        }
    }
    return null; // No available room found
}


function createRoom() {
    const roomId = `room_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`; // Unique room ID
    const room = new GameRoom(roomId)
    rooms.set(roomId, room)
    console.log(`Room created: ${roomId}`)
    return roomId; // Return the new room ID
}

function cleanUpEmptyRooms() {
    for (const [roomId, room] of rooms) {
        if (room.isEmpty()) {
            rooms.delete(roomId);
            console.log(`Room ${roomId} has been deleted due to inactivity.`);
        }
    }
}


// Socket.IO connection handling
io.on('connection', (socket) => {
    console.log('User connected:', socket.id);


    // join room event
    socket.on(MESSAGE_TYPES.JOIN_ROOM, (data) => {
        console.log('🔥 SERVER: Received JOIN_ROOM message from', socket.id, 'with data:', data);
        
        try {
            const { nickname, roomId } = data
            console.log('🔥 SERVER: Extracted nickname:', nickname, 'roomId:', roomId);

            // Fix the nickname validation (line 173)
            if (!nickname || nickname.trim().length < 2 || nickname.trim().length > 20) {
                console.log('❌ SERVER: Invalid nickname length:', nickname?.trim()?.length);
                socket.emit(MESSAGE_TYPES.ERROR, { message: 'Nickname must be between 2 and 20 characters', type: 'INVALID_NICKNAME' });
                return
            }
            console.log('✅ SERVER: Nickname validation passed');

            // check if this player is already in a room or not
            if (playerRooms.has(socket.id)){
                console.log('❌ SERVER: Player already in room:', playerRooms.get(socket.id));
                socket.emit(MESSAGE_TYPES.ERROR, { message: 'You are already in a room', type: 'ALREADY_IN_ROOM' })
                return
            }
            console.log('✅ SERVER: Player not in any room');

            let targetRoomId = roomId
            if(!targetRoomId){
                targetRoomId = findAvailableRoom();
                if (!targetRoomId) {
                    targetRoomId = createRoom(); // Create a new room if no available room found
                }
            }
            console.log('🎯 SERVER: Target room ID:', targetRoomId);

            let room = rooms.get(targetRoomId)
            if (!room) {
                console.log('🆕 SERVER: Creating new room:', targetRoomId);
                room = new GameRoom(targetRoomId)
                rooms.set(targetRoomId, room)
            }
            console.log('🎯 SERVER: Using room:', targetRoomId, 'with', room.players.size, 'players');

            // check if the room is full
            if (room.isFull()) {
                console.log('❌ SERVER: Room is full');
                socket.emit(MESSAGE_TYPES.ERROR, { message: 'Room is full', type: 'ROOM_FULL' })
                return
            }

            // check if game is already in  progress
            if (room.gameState !== 'waiting') {
                console.log('❌ SERVER: Game already in progress:', room.gameState);
                socket.emit(MESSAGE_TYPES.ERROR, { message: 'Game is already in progress', type: 'GAME_IN_PROGRESS' })
                return
            }

            // check all players in the room have unique nicknames
            const existingPlayer = room.getAllPlayers().find(p => p.nikname === nickname.trim())
            if (existingPlayer) {
                console.log('❌ SERVER: Nickname already taken:', nickname.trim());
                socket.emit(MESSAGE_TYPES.ERROR, { message: 'Nickname already taken in this room', type: 'NICKNAME_TAKEN' })
                return
            }
            console.log('✅ SERVER: Nickname is unique');

            // finally add this player to the room
            const success = room.addPlayer(socket.id, { nickname: nickname.trim() })
            if (!success) {
                console.log('❌ SERVER: Failed to add player to room');
                socket.emit(MESSAGE_TYPES.ERROR, { message: 'Failed to join room', type: 'JOIN_FAILED' })
                return
            }
            console.log('✅ SERVER: Player added to room successfully');

            playerRooms.set(socket.id, targetRoomId); // Map player to room
            socket.join(targetRoomId)
            console.log('✅ SERVER: Player joined socket room');

            const playerData = room.getPlayer(socket.id);
            const allPlayers = room.getAllPlayers();
            
            console.log('📤 SERVER: Sending ROOM_JOINED to player:', playerData);
            console.log('📤 SERVER: All players in room:', allPlayers);

            // Notify player that they have joined the room
            socket.emit(MESSAGE_TYPES.ROOM_JOINED, {
                roomId: targetRoomId,
                player: playerData,
                players: allPlayers,
            })

            // Notify other players in the room about the new player
            socket.to(targetRoomId).emit(MESSAGE_TYPES.PLAYER_JOINED, {
                player: playerData,
                players: allPlayers,
            })

            // After successfully adding player and notifying others, add this:
            console.log(`✅ SERVER: Player ${nickname} joined room ${targetRoomId}`)

            // Check if we should start the game timer
            const playerCount = room.getAllPlayers().length;
            if (playerCount >= 2 && room.gameState === 'waiting') {
                console.log('⏰ SERVER: Starting game timer for room with', playerCount, 'players');
                startRoomTimer(targetRoomId);
            }

        } catch (error) {
            console.error('💥 SERVER ERROR in JOIN_ROOM:', error);
            socket.emit(MESSAGE_TYPES.ERROR, { message: 'Server error occurred', type: 'SERVER_ERROR' })
        }
    })

    socket.on(MESSAGE_TYPES.LEAVE_ROOM, () => {
        handlePlayerLeave(socket);
    })


    // player ready handling with countdown when all ready
    socket.on(MESSAGE_TYPES.PLAYER_READY, (data) => {
        console.log('✅ SERVER: Player ready toggle from:', socket.id, 'data:', data);
        
        const roomId = playerRooms.get(socket.id)
        if (!roomId) return;

        const room = rooms.get(roomId)
        if (!room) return;

        const player = room.getPlayer(socket.id)
        if (!player) return;

        // Toggle ready state
        const newReadyState = data && data.isReady !== undefined ? data.isReady : !player.isReady;
        player.isReady = newReadyState;
        
        console.log('✅ SERVER: Player', player.nikname, 'is now', newReadyState ? 'READY' : 'NOT READY');

        const allPlayers = room.getAllPlayers();
        const readyCount = allPlayers.filter(p => p.isReady).length;
        
        console.log(`📊 SERVER: ${readyCount}/${allPlayers.length} players ready`);

        // Notify all players about ready status update
        io.to(roomId).emit(MESSAGE_TYPES.PLAYER_READY, {
            players: allPlayers,
            readyCount: readyCount,
            totalCount: allPlayers.length
        });

        // When ALL players are ready, start a 5-second countdown
        if (allPlayers.length >= 2 && readyCount === allPlayers.length) {
            console.log('🚀 SERVER: All players ready - starting 5-second countdown!');
            
            // Clear the main timer since all players are ready
            if (roomTimers.has(roomId)) {
                clearTimeout(roomTimers.get(roomId));
                roomTimers.delete(roomId);
                console.log('⏰ SERVER: Main timer cancelled - all players ready');
            }
            
            // Start ready countdown
            startReadyCountdown(roomId);
        } else {
            console.log(`⏳ SERVER: Waiting for more players to be ready (${readyCount}/${allPlayers.length})`);
        }
    })




    // handle player movement
    socket.on(MESSAGE_TYPES.PLAYER_MOVE, (data) => {
        const roomId = playerRooms.get(socket.id)
        if (!roomId) return

        const room = rooms.get(roomId)
        if (!room || room.gameState !== 'in_progress') return // Ignore if room is not found or game is not in progress

        const player = room.getPlayer(socket.id)
        if (!player) return

        // basic validation from GPT (:
        if(data.x !== undefined) player.x = Math.max(0, Math.min(12, data.x))
        if(data.y !== undefined) player.y = Math.max(0, Math.min(10, data.y))

        // emit player movement to all players in the room
        io.to(roomId).emit(MESSAGE_TYPES.PLAYER_MOVE, {
            playerId: socket.id,
            x: player.x,
            y: player.y,
            timestamp: Date.now(),
        })

    })



    // handle bomb placement
    socket.on(MESSAGE_TYPES.BOMB_PLACED, (data) => {
        const roomId = playerRooms.get(socket.id)
        if (!roomId) return

        const room = rooms.get(roomId)
        if (!room || room.gameState !== 'playing') return // Ignore if room is not found or game is not in progress

        const player = room.getPlayer(socket.id)
        if (!player) return

     // new bomb object
        const bomb = {
            id: `bomb_${Date.now()}_${socket.id}`, // to be unique
            playerId: socket.id,
            x: data.x || player.x, // use player position if not provided
            y: data.y || player.y,
            range: player.bombRange,
            timestamp: Date.now()
        }


        // add bomb to the room's bomb list
        room.bombs.push(bomb)

        // z3z3 all players in the room about the new bomb lol 
        io.to(roomId).emit(MESSAGE_TYPES.BOMB_PLACED, bomb)

        // set a timeout to handle bomb explosion after 3 seconds
        setTimeout(() => {
            const bombIndex = room.bombs.findIndex(b => b.id === bomb.id)
            if (bombIndex !== -1) {
                room.bombs.splice(bombIndex, 1) // remove bomb from the list

                // notify all players about the bomb explosion
                io.to(roomId).emit(MESSAGE_TYPES.BOMB_EXPLODED, {
                    bombId: bomb.id,
                    x: bomb.x,
                    y: bomb.y,
                    range: bomb.range,
                })
            }
        }, 3000) // 3 seconds delay for explosion


    })










    
    socket.on('disconnect', () => {
        console.log(`User disconnected: ${socket.id}`);
        handlePlayerLeave(socket); 
    });

    function handlePlayerLeave(socket) {
        console.log('🚪 SERVER: Player leaving:', socket.id);
        
        const roomId = playerRooms.get(socket.id)
        if (!roomId) {
            console.log('🚪 SERVER: Player not in any room');
            return;
        }

        const room = rooms.get(roomId)
        if (!room) {
            console.log('🚪 SERVER: Room not found');
            return;
        }

        const player = room.getPlayer(socket.id)
        console.log('🚪 SERVER: Player leaving room:', player?.nikname || 'Unknown');
        
        if(player){ 
            // Remove player from room
            room.removePlayer(socket.id);
            playerRooms.delete(socket.id); // Remove player from mapping
            socket.leave(roomId); // Leave socket room

            // Get updated player list
            const remainingPlayers = room.getAllPlayers();
            console.log('📤 SERVER: Remaining players:', remainingPlayers.length);

            // Notify player that they left
            socket.emit(MESSAGE_TYPES.ROOM_LEFT, {
                message: 'You left the room successfully'
            });

            // Notify other players in the room about the player leaving
            socket.to(roomId).emit(MESSAGE_TYPES.PLAYER_LEFT, {
                playerId: socket.id,
                nickname: player.nikname || 'Unknown',
                players: remainingPlayers, // Send updated player list
            });

            console.log(`✅ SERVER: Player ${player.nikname || 'Unknown'} left room ${roomId}`);
        }
        
        // Clean up empty rooms after a delay
        setTimeout(cleanUpEmptyRooms, 1000);
    }
});

// periodically check for empty rooms and clean them up
setInterval(cleanUpEmptyRooms, 30000); // Check every 30 seconds

const PORT = process.env.PORT || 3000;
httpServer.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
