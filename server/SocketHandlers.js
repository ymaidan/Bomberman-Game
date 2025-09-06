const MESSAGE_TYPES = require('./MessageTypes');
const BombManager = require('./Bomb');

class SocketHandlers {
    constructor(io, roomManager, gameLogic) {
        this.io = io;
        this.roomManager = roomManager;
        this.gameLogic = gameLogic;
        this.bombManager = new BombManager(io, roomManager);
    }

    handleJoinRoom(socket, data) {
        console.log('🔥 SERVER: Received JOIN_ROOM message from', socket.id, 'with data:', data);
        
        try {
            const { nickname, roomId } = data;
            console.log('🔥 SERVER: Extracted nickname:', nickname, 'roomId:', roomId);

            // Validate nickname
            if (!nickname || nickname.trim().length < 2 || nickname.trim().length > 20) {
                console.log('❌ SERVER: Invalid nickname length:', nickname?.trim()?.length);
                socket.emit(MESSAGE_TYPES.ERROR, { 
                    message: 'Nickname must be between 2 and 20 characters', 
                    type: 'INVALID_NICKNAME' 
                });
                return;
            }

            // Check if player already in room
            if (this.roomManager.getPlayerRoom(socket.id)) {
                console.log('❌ SERVER: Player already in room:', this.roomManager.getPlayerRoom(socket.id));
                socket.emit(MESSAGE_TYPES.ERROR, { 
                    message: 'You are already in a room', 
                    type: 'ALREADY_IN_ROOM' 
                });
                return;
            }

            // Find or create room
            let targetRoomId = roomId;
            if (!targetRoomId) {
                targetRoomId = this.roomManager.findAvailableRoom();
                if (!targetRoomId) {
                    targetRoomId = this.roomManager.createRoom();
                }
            }

            let room = this.roomManager.getRoom(targetRoomId);
            if (!room) {
                console.log('🆕 SERVER: Creating new room:', targetRoomId);
                room = new (require('./GameRoom'))(targetRoomId);
                this.roomManager.rooms.set(targetRoomId, room);
            }

            // Validate room state
            if (room.gameState !== 'waiting') {
                console.log('❌ SERVER: Cannot join - game already in progress:', room.gameState);
                socket.emit(MESSAGE_TYPES.ERROR, { 
                    message: 'Game is already in progress. Please wait for the next game.', 
                    type: 'GAME_IN_PROGRESS' 
                });
                return;
            }

            if (room.isFull()) {
                console.log('❌ SERVER: Room is full');
                socket.emit(MESSAGE_TYPES.ERROR, { 
                    message: 'Room is full (4/4 players)', 
                    type: 'ROOM_FULL' 
                });
                return;
            }

            // Check nickname uniqueness
            const existingPlayer = room.getAllPlayers().find(p => p.nickname === nickname.trim());
            if (existingPlayer) {
                console.log('❌ SERVER: Nickname already taken:', nickname.trim());
                socket.emit(MESSAGE_TYPES.ERROR, { 
                    message: 'Nickname already taken in this room', 
                    type: 'NICKNAME_TAKEN' 
                });
                return;
            }

            // Add player to room
            const success = room.addPlayer(socket.id, { nickname: nickname.trim() });
            if (!success) {
                console.log('❌ SERVER: Failed to add player to room');
                socket.emit(MESSAGE_TYPES.ERROR, { 
                    message: 'Failed to join room', 
                    type: 'JOIN_FAILED' 
                });
                return;
            }

            this.roomManager.setPlayerRoom(socket.id, targetRoomId);
            socket.join(targetRoomId);

            const playerData = room.getPlayer(socket.id);
            const allPlayers = room.getAllPlayers();
            
            // Notify player and others
            socket.emit(MESSAGE_TYPES.ROOM_JOINED, {
                roomId: targetRoomId,
                player: playerData,
                players: allPlayers,
            });

            socket.to(targetRoomId).emit(MESSAGE_TYPES.PLAYER_JOINED, {
                player: playerData,
                players: allPlayers,
            });

            console.log(`✅ SERVER: Player ${nickname} joined room ${targetRoomId}`);

            // Handle timers based on player count
            this.handleRoomTimers(targetRoomId, allPlayers);

        } catch (error) {
            console.error('💥 SERVER ERROR in JOIN_ROOM:', error);
            socket.emit(MESSAGE_TYPES.ERROR, { 
                message: 'Server error occurred', 
                type: 'SERVER_ERROR' 
            });
        }
    }

    handlePlayerReady(socket, data) {
        console.log('✅ SERVER: Player ready toggle from:', socket.id, 'data:', data);
        
        const roomId = this.roomManager.getPlayerRoom(socket.id);
        if (!roomId) return;

        const room = this.roomManager.getRoom(roomId);
        if (!room) return;

        const player = room.getPlayer(socket.id);
        if (!player) return;

        if (room.gameState !== 'waiting') {
            console.log('⚠️ SERVER: Cannot change ready state - game already started');
            return;
        }

        const newReadyState = data && data.isReady !== undefined ? data.isReady : !player.isReady;
        player.isReady = newReadyState;
        
        console.log('✅ SERVER: Player', player.nickname, 'is now', newReadyState ? 'READY' : 'NOT READY');

        const allPlayers = room.getAllPlayers();
        const readyCount = allPlayers.filter(p => p.isReady).length;
        const totalCount = allPlayers.length;
        
        this.io.to(roomId).emit(MESSAGE_TYPES.PLAYER_READY, {
            players: allPlayers,
            readyCount: readyCount,
            totalCount: totalCount
        });

        // Handle ready logic
        if (totalCount >= 2) {
            if (readyCount === totalCount) {
                console.log('🚀 SERVER: ALL players ready - starting 10-second countdown immediately!');
                this.roomManager.clearAllTimers(roomId);
                this.gameLogic.startFinalCountdown(roomId);
            } else {
                console.log('🔄 SERVER: Not all players ready - restarting 20-second wait timer');
                this.gameLogic.restartWaitTimer(roomId);
            }
        }
    }

    handlePlayerMove(socket, data) {
        const roomId = this.roomManager.getPlayerRoom(socket.id);
        if (!roomId) return;

        const room = this.roomManager.getRoom(roomId);
        if (!room || room.gameState !== 'playing') return;

        const player = room.getPlayer(socket.id);
        if (!player) return;

        // Correct map bounds: 15 cols (0-14), 13 rows (0-12)
        const newX = data.x !== undefined ? Math.max(0, Math.min(14, data.x)) : player.x;
        const newY = data.y !== undefined ? Math.max(0, Math.min(12, data.y)) : player.y;
        
        // Check if the new position is valid (not into walls)
        if (!room.isValidPosition(newX, newY)) {
            console.log(`🚫 SERVER: Invalid move attempted by ${socket.id} to (${newX},${newY})`);
            // Send back current position (no movement)
            this.io.to(roomId).emit(MESSAGE_TYPES.PLAYER_MOVE, {
                playerId: socket.id,
                x: player.x,
                y: player.y,
                facing: player.facing,
                character: player.character,
                timestamp: Date.now(),
            });
            return;
        }
        
        // Check if there's another player at the target position
        const blockedByPlayer = room.getPlayerAtPosition(newX, newY);
        if (blockedByPlayer && blockedByPlayer.id !== socket.id) {
            console.log(`🚫 SERVER: Movement blocked by player ${blockedByPlayer.id} at (${newX},${newY}) - cannot move through other players`);
            // Can't move through other players - just update facing direction
            room.updatePlayerPosition(socket.id, player.x, player.y, data.facing || player.facing);
            
            this.io.to(roomId).emit(MESSAGE_TYPES.PLAYER_MOVE, {
                playerId: socket.id,
                x: player.x,
                y: player.y,
                facing: data.facing || player.facing,
                character: player.character,
                timestamp: Date.now(),
            });
            return;
        }
        
        // Valid move - update player position and facing
        room.updatePlayerFacing(socket.id, newX, newY);

        // Check for powerup collection at new position
        this.checkPowerUpCollection(room, player);

        console.log(`✅ SERVER: Player ${socket.id} moved to (${player.x},${player.y}) facing ${player.facing}`);

        this.io.to(roomId).emit(MESSAGE_TYPES.PLAYER_MOVE, {
            playerId: socket.id,
            x: player.x,
            y: player.y,
            facing: player.facing,
            character: player.character,
            timestamp: Date.now(),
        });
    }

    handleBombPlaced(socket, data) {
        console.log('💣 SERVER: Received BOMB_PLACED from', socket.id, 'with data:', data);
        this.bombManager.placeBomb(socket, data);
    }

    handlePlayerLeave(socket) {
        console.log('🚪 SERVER: Player leaving:', socket.id);
        
        const roomId = this.roomManager.getPlayerRoom(socket.id);
        if (!roomId) return;

        const room = this.roomManager.getRoom(roomId);
        if (!room) return;

        const player = room.getPlayer(socket.id);
        
        if (player) {
            room.removePlayer(socket.id);
            this.roomManager.removePlayerRoom(socket.id);
            socket.leave(roomId);

            const remainingPlayers = room.getAllPlayers();
            const remainingPlayerCount = remainingPlayers.length;

            socket.emit(MESSAGE_TYPES.ROOM_LEFT, {
                message: 'You left the room successfully'
            });

            socket.to(roomId).emit(MESSAGE_TYPES.PLAYER_LEFT, {
                playerId: socket.id,
                nickname: player.nickname || 'Unknown',
                players: remainingPlayers,
            });

            console.log(`✅ SERVER: Player ${player.nickname || 'Unknown'} left room ${roomId}`);
            console.log(`📊 SERVER: Remaining players: ${remainingPlayerCount}`);

            // 🔧 NEW: Handle timer logic when player leaves
            if (remainingPlayerCount > 1) {
                console.log('🛑 SERVER: Player left, stopping timers and re-evaluating room state');
                
                // Clear all existing timers
                this.roomManager.clearAllTimers(roomId);
                
                // Clear all bombs in the room
                this.bombManager.clearRoomBombs(roomId);
                
                // Notify clients that timers have been stopped
                this.io.to(roomId).emit(MESSAGE_TYPES.TIMER_EXPIRED, {
                    message: 'A player left the room. Timers have been reset.',
                    playerCount: remainingPlayerCount,
                    type: 'PLAYER_LEFT_RESET'
                });

                // 🔧 RE-EVALUATE: Check if we should start new timers based on remaining players
                setTimeout(() => {
                    const currentPlayers = room.getAllPlayers();
                    const currentReadyCount = currentPlayers.filter(p => p.isReady).length;
                    
                    console.log(`🔄 SERVER: Re-evaluating room after player left: ${currentPlayers.length} players, ${currentReadyCount} ready`);
                    
                    if (currentPlayers.length >= 2) {
                        if (currentReadyCount === currentPlayers.length) {
                            console.log('🚀 SERVER: All remaining players are ready - starting countdown!');
                            this.gameLogic.startFinalCountdown(roomId);
                        } else {
                            console.log('⏰ SERVER: Not all remaining players ready - starting wait timer');
                            this.gameLogic.startRoomTimer(roomId);
                        }
                    } else {
                        console.log('⚠️ SERVER: Only 1 player remaining - no timers needed');
                    }
                }, 500); // Small delay to ensure state is consistent
                
            } else if (remainingPlayerCount === 1) {
                console.log('⚠️ SERVER: Only 1 player remaining - clearing all timers');
                this.roomManager.clearAllTimers(roomId);
                
                // Notify the remaining player
                this.io.to(roomId).emit(MESSAGE_TYPES.TIMER_EXPIRED, {
                    message: 'Waiting for more players to join...',
                    playerCount: remainingPlayerCount,
                    type: 'WAITING_FOR_PLAYERS'
                });
                
            } else if (remainingPlayerCount === 0) {
                console.log('🗑️ SERVER: No players remaining - room will be cleaned up');
                this.roomManager.clearAllTimers(roomId);
            }
        }
        
        setTimeout(() => this.roomManager.cleanUpEmptyRooms(), 1000);
    }

    handleRoomTimers(roomId, allPlayers) {
        const playerCount = allPlayers.length;
        const readyCount = allPlayers.filter(p => p.isReady).length;

        if (playerCount === 4) {
            if (readyCount === playerCount) {
                console.log('🚀 SERVER: 4 players and all ready - starting countdown immediately!');
                this.gameLogic.startFinalCountdown(roomId);
            } else {
                console.log('🔄 SERVER: 4 players but not all ready - starting 20-second timer');
                this.gameLogic.restartWaitTimer(roomId);
            }
        } else if (playerCount >= 2) {
            if (readyCount === playerCount) {
                console.log('🚀 SERVER: All current players ready - starting countdown!');
                this.gameLogic.startFinalCountdown(roomId);
            } else {
                if (!this.roomManager.hasTimer(roomId)) {
                    console.log('⏰ SERVER: Starting 20-second wait timer');
                    this.gameLogic.startRoomTimer(roomId);
                }
            }
        }
    }



    // Handle chat messages
    handleChatMessage(socket, data) {
        console.log('📥 SERVER: Received CHAT_MESSAGE event from', socket.id);
        console.log('📥 SERVER: Message data:', data);
        
        try {
            const { message, roomId } = data;
            const playerRoomId = this.roomManager.getPlayerRoom(socket.id);

            console.log('📥 SERVER: Player room ID:', playerRoomId);
            console.log('📥 SERVER: Requested room ID:', roomId);

            // Validate room
            if (!playerRoomId || playerRoomId !== roomId) {
                console.error('❌ SERVER: Player not in room or invalid room ID');
                console.error('❌ SERVER: Player room:', playerRoomId, 'Requested room:', roomId);
                socket.emit(MESSAGE_TYPES.CHAT_ERROR, {
                    message: 'You are not in this room',
                    type: 'INVALID_ROOM'
                });
                return;
            }

            // Get the room object
            const room = this.roomManager.getRoom(playerRoomId);
            if (!room) {
                console.error('❌ SERVER: Room not found:', playerRoomId);
                socket.emit(MESSAGE_TYPES.CHAT_ERROR, {
                    message: 'Room not found',
                    type: 'ROOM_NOT_FOUND'
                });
                return;
            }

            // Validate player in this room
            const player = room.getPlayer(socket.id);
            if (!player) {
                console.error('❌ SERVER: Player not found in room');
                socket.emit(MESSAGE_TYPES.CHAT_ERROR, {
                    message: 'Player not found in this room',
                    type: 'PLAYER_NOT_FOUND'
                });
                return;
            }

            console.log('✅ SERVER: All validations passed for player:', player.nickname);

            // Validate message
            if (!message || message.trim().length === 0) {
                console.error('❌ SERVER: Empty chat message');
                socket.emit(MESSAGE_TYPES.CHAT_ERROR, {
                    message: 'You cannot send an empty message',
                    type: 'EMPTY_MESSAGE'
                });
                return;
            }

            // Check message length
            if (message.length > 200) {
                console.error('❌ SERVER: Chat message too long:', message.length);
                socket.emit(MESSAGE_TYPES.CHAT_ERROR, {
                    message: 'Message cannot exceed 200 characters',
                    type: 'MESSAGE_TOO_LONG'
                });
                return;
            }

            // Rate limiting
            const now = Date.now();
            if(player.lastChatTime && now - player.lastChatTime < 1000) {
                console.error('❌ SERVER: Rate limit exceeded for chat message');
                socket.emit(MESSAGE_TYPES.CHAT_ERROR, {
                    message: 'You are sending messages too fast. Please wait a moment.',
                    type: 'RATE_LIMIT'
                });
                return;
            }

            player.lastChatTime = now;

            // Create chat message object
            const chatMessage = {
                id: `chat_${Date.now()}_${socket.id}`,
                playerId: socket.id,
                playerNumber: player.playerNumber,
                nickname: player.nickname || 'Unknown',
                character: player.character || 'default',
                message: message.trim(),
                timestamp: now,
                type: 'player'
            };

            console.log('📤 SERVER: Broadcasting chat message:', chatMessage);

            // Add to room chat history
            if (!room.chatHistory) {
                room.chatHistory = [];
            }

            room.chatHistory.push(chatMessage);

            if (room.chatHistory.length > 100) {
               room.chatHistory = room.chatHistory.slice(-100);
            }

            // Emit to all players in the room
            this.io.to(playerRoomId).emit(MESSAGE_TYPES.CHAT_MESSAGE, chatMessage);
            
            console.log(`💬 SERVER: Chat message from ${player.nickname}: "${message}" sent to ${room.getAllPlayers().length} players`);
            
        } catch (error) {
            console.error('💥 SERVER ERROR in CHAT_MESSAGE:', error);
            socket.emit(MESSAGE_TYPES.CHAT_ERROR, {
                message: 'Server error occurred',
                type: 'SERVER_ERROR'
            });
        }
      
    }

    /**
     * Check if player collected any powerups at their current position
     */
    checkPowerUpCollection(room, player) {
        const availablePowerups = room.powerups.filter(powerup => !powerup.collected);
        
        for (let powerup of availablePowerups) {
            if (powerup.x === player.x && powerup.y === player.y) {
                // Mark powerup as collected
                powerup.collected = true;
                powerup.collectedBy = player.id;
                powerup.collectionTime = Date.now();
                
                // Apply powerup effect to player
                this.applyPowerUpEffect(player, powerup);
                
                console.log(`⚡ SERVER: Player ${player.nickname} collected ${powerup.type} powerup at (${powerup.x},${powerup.y})`);
                
                // Broadcast powerup collection to all players in room
                this.io.to(room.roomId).emit('POWERUP_COLLECTED', {
                    powerupId: powerup.id,
                    playerId: player.id,
                    playerNickname: player.nickname,
                    powerupType: powerup.type,
                    x: powerup.x,
                    y: powerup.y,
                    timestamp: Date.now()
                });
                
                // Also broadcast updated player stats
                this.io.to(room.roomId).emit('PLAYER_POWERUP_UPDATE', {
                    playerId: player.id,
                    speed: player.speed,
                    maxBombs: player.maxBombs,
                    flameRange: player.flameRange,
                    timestamp: Date.now()
                });
                
                break; // Only collect one powerup per move
            }
        }
    }

    /**
     * Apply powerup effect to player
     */
    applyPowerUpEffect(player, powerup) {
        switch (powerup.type) {
            case 'bomb':
                player.maxBombs = Math.min((player.maxBombs || 1) + 1, 10);
                console.log(`💣 POWERUP: ${player.nickname} max bombs increased to ${player.maxBombs}`);
                break;
            case 'flame':
                player.flameRange = Math.min((player.flameRange || 1) + 1, 10);
                console.log(`🔥 POWERUP: ${player.nickname} flame range increased to ${player.flameRange}`);
                break;
            case 'speed':
                player.speed = Math.min((player.speed || 1) + 1, 10);
                console.log(`⚡ POWERUP: ${player.nickname} speed increased to ${player.speed}`);
                break;
        }
    }
}

module.exports = SocketHandlers;