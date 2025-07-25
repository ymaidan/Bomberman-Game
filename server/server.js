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
            {x: 1, y: 1, facing: "down", corner: "top-left"}, // Top-left corner --> player 1
            {x: 13 , y: 1, facing: "down", corner: "top-right"}, // Top-right corner --> player 2
            {x: 1, y: 11, facing: "up", corner: "bottom-left"}, // Bottom-left corner  --> player 3
            {x: 13, y: 11, facing: "up", corner: "bottom-right"}, // bottom-right corner --> player 4
        ]

        // Add the missing character assignments array
        this.characterAssignments = [
            { name: "melvis", sprite: "melvis" },
            { name: "yaman", sprite: "yaman" },
            { name: "sarah", sprite: "Sarah" },
            { name: "seham", sprite: "Seham" }
        ]
    }

    // if user need to join the room then we need to check if the room is full or not, otherwise we can add the user to the room with default position
    addPlayer(playerId, PlayerData){
        if (this.players.size >= this.maxPlayers) {
            return false; // Room is full
        }
        const playerIndex = this.players.size; // Get the index for the new player
        const position = this.cornerPositions[playerIndex]
        const character = this.characterAssignments[playerIndex] || { name: "default", sprite: "default" }; // Default character if index exceeds
        this.players.set(playerId, {
            id: playerId,
            nickname: PlayerData.nickname || `Player${this.players.size + 1}`,
            facing: position.facing || 'down', // Default facing direction
            playerNumber: playerIndex + 1, // Player number starts from 1
            character: character,
            sprite: character.sprite,
            corner: position.corner,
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


    // update player facing dir 
    updatePlayerFacing(playerId, newX, newY) {
        const player = this.players.get(playerId)
        if (!player) return false // Player not found

        // gimme old position
        const oldX = player.x
        const oldY = player.y

        if (newX > oldX) {
            player.facing = 'right'
        } else if (newX < oldX) {
            player.facing = 'left'
        } else if (newY > oldY) {
            player.facing = 'down'
        } else if (newY < oldY) {
            player.facing = 'up'
        }

        // Update player position
        player.x = newX
        player.y = newY

       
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

    // Start the game
    startGame() {
        // Remove the ready requirement - game starts based on timers per README
        if (this.players.size >= 2) {
            this.gameState = 'playing';
            this.gameStartTime = new Date();
            console.log(`✅ Game started in room ${this.roomId} with ${this.players.size} players`);
            return true; // Game started successfully
        }
        
        console.log(`❌ Cannot start game in room ${this.roomId} - not enough players (${this.players.size})`);
        return false; // Cannot start game
    }

    // Keep the old method for reference but rename it
    canStartGameIfAllReady() {
        return this.players.size >= 2 && Array.from(this.players.values()).every(player => player.isReady);
    }
}


const rooms = new Map(); // Store game rooms by roomId
const playerRooms = new Map(); // Store playerId to roomId mapping

// Add this new function after the GameRoom class
function startGameForRoom(roomId) {
    const room = rooms.get(roomId);
    if (!room) {
        console.log('❌ SERVER: Room not found when trying to start game:', roomId);
        return;
    }

    // Additional safeguard - don't start if already playing
    if (room.gameState === 'playing') {
        console.log('⚠️ SERVER: Game already started for room:', roomId);
        return;
    }

    console.log('🚀 SERVER: Starting game for room:', roomId, 'with', room.getAllPlayers().length, 'players');
    
    // Start the game
    const success = room.startGame();
    
    if (success) {
        // Clear all timers for this room
        if (roomTimers.has(roomId)) {
            clearTimeout(roomTimers.get(roomId));
            roomTimers.delete(roomId);
        }
        if (roomTimers.has(roomId + '_final')) {
            clearTimeout(roomTimers.get(roomId + '_final'));
            roomTimers.delete(roomId + '_final');
        }
        
        // Notify all players in the room
        io.to(roomId).emit(MESSAGE_TYPES.GAME_START, {
            players: room.getAllPlayers(),
            gameStartTime: room.gameStartTime,
            roomId: roomId,
            message: 'Game has started! No new players can join.'
        });

        console.log('✅ SERVER: Game started successfully for room:', roomId);
        console.log('🔒 SERVER: Room is now closed to new players');
    } else {
        console.log('❌ SERVER: Failed to start game for room:', roomId);
    }
}

// Add timer management for rooms
const roomTimers = new Map();

// Fix the startRoomTimer function
function startRoomTimer(roomId) {
    console.log('⏰ SERVER: Starting 20-second wait timer for:', roomId);
    
    // Clear any existing timer
    if (roomTimers.has(roomId)) {
        clearTimeout(roomTimers.get(roomId));
    }

    // Start 20-second timer waiting for more players
    const timer = setTimeout(() => {
        console.log('⏰ SERVER: 20-second wait timer expired for:', roomId);
        
        const room = rooms.get(roomId);
        if (!room) {
            console.log('❌ SERVER: Room not found when timer expired');
            return;
        }

        const allPlayers = room.getAllPlayers();
        const playerCount = allPlayers.length;
        
        console.log(`📊 SERVER: Wait timer expired - ${playerCount} players in room`);

        // If 2+ players, start 10-second final countdown
        if (playerCount >= 2) {
            console.log('🚀 SERVER: Starting 10-second final countdown!');
            startFinalCountdown(roomId);
        } else {
            console.log('❌ SERVER: Not enough players - kicking back to home');
            
            // Notify players and kick them
            io.to(roomId).emit(MESSAGE_TYPES.TIMER_EXPIRED, {
                message: 'Not enough players joined. Please try again.',
                playerCount: playerCount
            });
            
            // Clean up room
            setTimeout(() => {
                allPlayers.forEach(player => {
                    const socket = io.sockets.sockets.get(player.id);
                    if (socket) {
                        playerRooms.delete(player.id);
                        socket.leave(roomId);
                    }
                });
                rooms.delete(roomId);
                console.log('🗑️ SERVER: Room deleted - not enough players');
            }, 1000);
        }
        
        roomTimers.delete(roomId);
    }, 20000); // 20 seconds as per README

    roomTimers.set(roomId, timer);

    // Notify all players about 20-second wait timer start
    io.to(roomId).emit(MESSAGE_TYPES.GAME_START_TIMER, {
        type: 'WAITING_FOR_PLAYERS',
        duration: 20000, // 20 seconds
        timestamp: Date.now(),
        message: 'Waiting for more players to join...'
    });
}

// New function for the 10-second final countdown
function startFinalCountdown(roomId) {
    console.log('🚀 SERVER: Starting 10-second final countdown for room:', roomId);
    
    // Clear any existing countdown
    if (roomTimers.has(roomId + '_final')) {
        clearTimeout(roomTimers.get(roomId + '_final'));
    }

    // Notify all players that final countdown started
    io.to(roomId).emit(MESSAGE_TYPES.GAME_START_TIMER, {
        type: 'FINAL_COUNTDOWN',
        duration: 10000, // 10 seconds as per README
        timestamp: Date.now(),
        message: 'Game starting soon! Get ready...'
    });

    // Start 10-second countdown
    const finalTimer = setTimeout(() => {
        console.log('🚀 SERVER: Final countdown finished - starting game!');
        startGameForRoom(roomId);
    }, 10000); // 10 seconds as per README

    roomTimers.set(roomId + '_final', finalTimer);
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

// Add this helper function for debugging
function logRoomState(roomId, action) {
    const room = rooms.get(roomId);
    if (room) {
        console.log(`📊 SERVER: ${action} - Room ${roomId}: ${room.getAllPlayers().length}/4 players, state: ${room.gameState}`);
    }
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

// Add helper functions for timer management
function cancelAllTimers(roomId) {
    // Cancel 20-second wait timer
    if (roomTimers.has(roomId)) {
        clearTimeout(roomTimers.get(roomId));
        roomTimers.delete(roomId);
        console.log('⏰ SERVER: Cancelled 20-second wait timer for room:', roomId);
    }
    
    // Cancel 10-second final countdown
    if (roomTimers.has(roomId + '_final')) {
        clearTimeout(roomTimers.get(roomId + '_final'));
        roomTimers.delete(roomId + '_final');
        console.log('⏰ SERVER: Cancelled 10-second final countdown for room:', roomId);
    }
}

function restartWaitTimer(roomId) {
    console.log('🔄 SERVER: Restarting 20-second wait timer for room:', roomId);
    
    // Cancel any existing timers first
    cancelAllTimers(roomId);
    
    // Start fresh 20-second timer
    startRoomTimer(roomId);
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

            // check if game is already in progress
            if (room.gameState !== 'waiting') {
                console.log('❌ SERVER: Cannot join - game already in progress:', room.gameState);
                socket.emit(MESSAGE_TYPES.ERROR, { 
                    message: 'Game is already in progress. Please wait for the next game.', 
                    type: 'GAME_IN_PROGRESS' 
                });
                return;
            }

            // Also add a check after the room is full
            if (room.isFull()) {
                console.log('❌ SERVER: Room is full');
                socket.emit(MESSAGE_TYPES.ERROR, { 
                    message: 'Room is full (4/4 players)', 
                    type: 'ROOM_FULL' 
                });
                return;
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

            // Check if we should start timers based on player count
            const playerCount = allPlayers.length; // Use existing allPlayers variable
            const readyCount = allPlayers.filter(p => p.isReady).length; // Use existing allPlayers variable

            if (playerCount === 4) {
                // 4 players - check if all ready
                if (readyCount === playerCount) {
                    console.log('🚀 SERVER: 4 players and all ready - starting countdown immediately!');
                    startFinalCountdown(targetRoomId);
                } else {
                    console.log('🔄 SERVER: 4 players but not all ready - starting 20-second timer');
                    restartWaitTimer(targetRoomId);
                }
            } else if (playerCount >= 2) {
                // 2-3 players - check if all ready
                if (readyCount === playerCount) {
                    console.log('🚀 SERVER: All current players ready - starting countdown!');
                    startFinalCountdown(targetRoomId);
                } else {
                    // Start 20-second timer if not already running
                    if (!roomTimers.has(targetRoomId)) {
                        console.log('⏰ SERVER: Starting 20-second wait timer');
                        startRoomTimer(targetRoomId);
                    }
                }
            }

        } catch (error) {
            console.error('💥 SERVER ERROR in JOIN_ROOM:', error);
            socket.emit(MESSAGE_TYPES.ERROR, { message: 'Server error occurred', type: 'SERVER_ERROR' })
        }
    })

    socket.on(MESSAGE_TYPES.LEAVE_ROOM, () => {
        handlePlayerLeave(socket);
    })


    // Enhanced PLAYER_READY handler with timer control
    socket.on(MESSAGE_TYPES.PLAYER_READY, (data) => {
        console.log('✅ SERVER: Player ready toggle from:', socket.id, 'data:', data);
        
        const roomId = playerRooms.get(socket.id);
        if (!roomId) return;

        const room = rooms.get(roomId);
        if (!room) return;

        const player = room.getPlayer(socket.id);
        if (!player) return;

        // Don't allow ready changes if game already started
        if (room.gameState !== 'waiting') {
            console.log('⚠️ SERVER: Cannot change ready state - game already started');
            return;
        }

        // Toggle ready state
        const newReadyState = data && data.isReady !== undefined ? data.isReady : !player.isReady;
        player.isReady = newReadyState;
        
        console.log('✅ SERVER: Player', player.nikname, 'is now', newReadyState ? 'READY' : 'NOT READY');

        const allPlayers = room.getAllPlayers();
        const readyCount = allPlayers.filter(p => p.isReady).length;
        const totalCount = allPlayers.length;
        
        console.log(`📊 SERVER: ${readyCount}/${totalCount} players ready in room ${roomId}`);

        // Notify all players about ready status update
        io.to(roomId).emit(MESSAGE_TYPES.PLAYER_READY, {
            players: allPlayers,
            readyCount: readyCount,
            totalCount: totalCount
        });

        // Enhanced Ready Logic
        if (totalCount >= 2) {
            if (readyCount === totalCount) {
                // ALL players are ready → immediately start 10-second countdown
                console.log('🚀 SERVER: ALL players ready - starting 10-second countdown immediately!');
                
                // Cancel 20-second timer and start 10-second countdown
                cancelAllTimers(roomId);
                startFinalCountdown(roomId);
                
            } else {
                // NOT all players ready → restart 20-second timer
                console.log('🔄 SERVER: Not all players ready - restarting 20-second wait timer');
                
                // Cancel any countdown and restart wait timer
                restartWaitTimer(roomId);
            }
        }
    });




    // handle player movement with facing direction
    socket.on(MESSAGE_TYPES.PLAYER_MOVE, (data) => {
        const roomId = playerRooms.get(socket.id)
        if (!roomId) return

        const room = rooms.get(roomId)
        if (!room || room.gameState !== 'playing') return

        const player = room.getPlayer(socket.id)
        if (!player) return

        // Validate and update position with facing direction
        const newX = data.x !== undefined ? Math.max(0, Math.min(12, data.x)) : player.x;
        const newY = data.y !== undefined ? Math.max(0, Math.min(10, data.y)) : player.y;
        
        // Update player position and facing direction
        room.updatePlayerFacing(socket.id, newX, newY);

        // emit player movement to all players in the room with facing direction
        io.to(roomId).emit(MESSAGE_TYPES.PLAYER_MOVE, {
            playerId: socket.id,
            x: player.x,
            y: player.y,
            facing: player.facing,
            character: player.character,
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
