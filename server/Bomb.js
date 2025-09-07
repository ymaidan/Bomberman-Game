/**
 * Bomb Management System for Bomberman Game
 * Handles bomb creation, explosion logic, and map destruction
 */

class BombManager {
    constructor(io, roomManager) {
        this.io = io;
        this.roomManager = roomManager;
        this.activeBombs = new Map(); // Global tracking of all active bombs
    }

    /**
     * Place a new bomb
     */
    placeBomb(socket, data) {
        const roomId = this.roomManager.getPlayerRoom(socket.id);
        if (!roomId) return false;

        const room = this.roomManager.getRoom(roomId);
        if (!room || room.gameState !== 'playing') return false;

        const player = room.getPlayer(socket.id);
        if (!player) return false;

        // Use player's current position if no specific position provided
        const bombX = data.x !== undefined ? data.x : player.x;
        const bombY = data.y !== undefined ? data.y : player.y;

        console.log(`💣 BOMB: Player ${player.nickname} attempting to place bomb at (${bombX},${bombY})`);

        // Check if player can place bomb at this position
        if (!room.canPlaceBombAt(socket.id, bombX, bombY)) {
            console.log(`🚫 BOMB: Cannot place bomb - invalid position or limit reached`);
            socket.emit('ERROR', {
                message: 'Cannot place bomb here',
                type: 'BOMB_PLACEMENT_FAILED'
            });
            return false;
        }

        // Create bomb object
        const bomb = this.createBomb(socket.id, player, bombX, bombY);

        // Add bomb to room and global tracking
        room.addBomb(bomb);
        this.activeBombs.set(bomb.id, { bomb, roomId });

        // Broadcast bomb placement to all players in room
        this.io.to(roomId).emit('BOMB_PLACED', {
            bomb: bomb,
            message: `${player.nickname} placed a bomb!`
        });

        console.log(`✅ BOMB: Bomb ${bomb.id} placed successfully by ${player.nickname}`);
        console.log(`💣 BOMB: Broadcasting to all players in room ${roomId}`);

        // Schedule bomb explosion
        this.scheduleBombExplosion(bomb.id);
        return true;
    }

    /**
     * Create a new bomb object
     */
    createBomb(playerId, player, x, y) {
        return {
            id: `bomb_${Date.now()}_${playerId}`,
            playerId: playerId,
            playerNickname: player.nickname,
            playerNumber: player.playerNumber,
            x: x,
            y: y,
            range: player.flameRange || 1,
            timer: 3000, // 3 seconds
            placedAt: Date.now(),
            exploded: false
        };
    }

    /**
     * Schedule bomb explosion after timer
     */
    scheduleBombExplosion(bombId) {
        const bombData = this.activeBombs.get(bombId);
        if (!bombData) return;

        const { bomb, roomId } = bombData;

        console.log(`⏰ BOMB: Scheduling explosion for bomb ${bombId} in ${bomb.timer}ms`);

        setTimeout(() => {
            this.explodeBomb(bombId);
        }, bomb.timer);
    }

    /**
     * Handle bomb explosion
     */
    explodeBomb(bombId) {
        const bombData = this.activeBombs.get(bombId);
        if (!bombData) return;

        const { bomb, roomId } = bombData;
        const room = this.roomManager.getRoom(roomId);
        if (!room) return;

        // Remove bomb from room and global tracking
        const removedBomb = room.removeBomb(bombId);
        this.activeBombs.delete(bombId);

        if (!removedBomb || removedBomb.exploded) return;

        removedBomb.exploded = true;

        console.log(`💥 BOMB: Exploding bomb ${bombId} at (${bomb.x},${bomb.y}) with range ${bomb.range}`);

        // Calculate explosion pattern
        const explosionPattern = this.calculateExplosionPattern(bomb, room);
        
        // Handle block destruction
        const destroyedBlocks = this.handleBlockDestruction(explosionPattern, room);
        
        // Handle player damage
        const affectedPlayers = this.handlePlayerDamage(explosionPattern, room);

        // Create explosion data
        const explosionData = {
            bombId: bomb.id,
            centerX: bomb.x,
            centerY: bomb.y,
            range: bomb.range,
            pattern: explosionPattern,
            destroyedBlocks: destroyedBlocks,
            affectedPlayers: affectedPlayers,
            timestamp: Date.now(),
            playerNickname: bomb.playerNickname
        };

        // Broadcast explosion to all players
        this.io.to(roomId).emit('BOMB_EXPLODED', {
            bombId: bomb.id,
            centerX: bomb.x,
            centerY: bomb.y,
            range: bomb.range,
            pattern: explosionPattern,
            destroyedBlocks: destroyedBlocks,
            affectedPlayers: affectedPlayers,
            timestamp: Date.now(),
            playerNickname: bomb.playerNickname,
            mapGrid: room.mapGrid,
            // ✅ IMPORTANT: Include updated player states with sprite data
            players: Array.from(room.players.values()).map(p => ({
                id: p.id,
                nickname: p.nickname,
                x: p.x,
                y: p.y,
                lives: p.lives,
                isEliminated: p.isEliminated,
                playerNumber: p.playerNumber,
                facing: p.facing,
                character: p.character,
                sprite: p.sprite
            }))
        });

        console.log(`✅ BOMB: Explosion broadcasted to all players in room ${roomId}`);

        // If blocks were destroyed, update the map
        if (destroyedBlocks.length > 0) {
            this.io.to(roomId).emit('BLOCK_DESTROYED', {
                destroyedBlocks: destroyedBlocks,
                mapGrid: room.mapGrid
            });
        }

        console.log(`✅ BOMB: Explosion complete - ${destroyedBlocks.length} blocks destroyed, ${affectedPlayers.length} players affected`);
    }

    /**
     * Calculate explosion pattern in cross shape
     */
    calculateExplosionPattern(bomb, room) {
        const pattern = [];
        const directions = [
            { dx: 0, dy: -1, name: 'up' },
            { dx: 0, dy: 1, name: 'down' },
            { dx: -1, dy: 0, name: 'left' },
            { dx: 1, dy: 0, name: 'right' }
        ];

        // Add center explosion
        pattern.push({ 
            x: bomb.x, 
            y: bomb.y, 
            type: 'center',
            direction: 'center'
        });

        // Calculate explosion in each direction
        for (const dir of directions) {
            for (let i = 1; i <= bomb.range; i++) {
                const x = bomb.x + (dir.dx * i);
                const y = bomb.y + (dir.dy * i);

                // Check bounds
                if (x < 0 || x >= 15 || y < 0 || y >= 13) {
                    break;
                }

                const cellType = room.mapGrid[y][x];

                if (cellType === 'wall') {
                    // Permanent walls stop explosions completely
                    break;
                } else if (cellType === 'block') {
                    // Destructible blocks stop explosions but get destroyed
                    pattern.push({ 
                        x, 
                        y, 
                        type: 'end', 
                        direction: dir.name,
                        destroysBlock: true 
                    });
                    break;
                } else {
                    // Empty space - explosion continues
                    const type = (i === bomb.range) ? 'end' : 'line';
                    pattern.push({ 
                        x, 
                        y, 
                        type: type, 
                        direction: dir.name 
                    });
                }
            }
        }

        return pattern;
    }

    /**
     * Handle block destruction from explosion
     */
    handleBlockDestruction(explosionPattern, room) {
        const destroyedBlocks = [];

        for (const cell of explosionPattern) {
            if (cell.destroysBlock) {
                // Destroy the block
                room.mapGrid[cell.y][cell.x] = 'empty';
                destroyedBlocks.push({ x: cell.x, y: cell.y });
                
                console.log(`📦 BOMB: Block destroyed at (${cell.x},${cell.y})`);
                
                // Chance to spawn power-up here
                if (Math.random() < 0.3) { // 30% chance
                    this.spawnPowerUp(room, cell.x, cell.y);
                }
            }
        }

        return destroyedBlocks;
    }

    /**
     * Handle player damage from explosion
     */
    handlePlayerDamage(explosionPattern, room) {
        const affectedPlayers = [];
        const playersToEliminate = [];

        for (const cell of explosionPattern) {
            const player = room.getPlayerAtPosition(cell.x, cell.y);
            if (player && player.lives > 0) {
                // Player is in explosion - handle damage
                console.log(`💀 BOMB: Player ${player.nickname} caught in explosion at (${cell.x},${cell.y})`);
                
                // Reduce player lives
                player.lives -= 1;
                console.log(`💔 BOMB: Player ${player.nickname} now has ${player.lives} lives remaining`);
                
                // Check if player is eliminated
                if (player.lives <= 0) {
                    console.log(`☠️ BOMB: Player ${player.nickname} has been eliminated!`);
                    player.isEliminated = true;
                    playersToEliminate.push(player);
                    
                    // Move player to a safe position or make them a spectator
                    this.handlePlayerElimination(player, room);
                } else {
                    // Respawn player at their corner position if they still have lives
                    this.respawnPlayer(player, room);
                }
                
                affectedPlayers.push({
                    playerId: player.id,
                    nickname: player.nickname,
                    x: cell.x,
                    y: cell.y,
                    damage: 1,
                    livesRemaining: player.lives,
                    isEliminated: player.lives <= 0
                });
            }
        }

        // Broadcast player damage events
        this.broadcastPlayerDamage(affectedPlayers, room.roomId);
        
        // Check if game should end
        if (playersToEliminate.length > 0) {
            this.checkGameEndCondition(room);
        }

        return affectedPlayers;
    }

    /**
     * Handle player elimination
     */
    handlePlayerElimination(player, room) {
        // Mark player as eliminated
        player.isEliminated = true;
        player.isAlive = false;
        
        // Move eliminated player off the map or to a spectator position
        player.x = -1;
        player.y = -1;
        
        console.log(`🪦 GAME: Player ${player.nickname} has been eliminated from the game`);
    }

    /**
     * Respawn player at their corner position
     */
    respawnPlayer(player, room) {
        // Find player's original corner position
        const playerIndex = player.playerNumber - 1;
        const cornerPosition = room.cornerPositions[playerIndex];
        
        if (cornerPosition) {
            player.x = cornerPosition.x;
            player.y = cornerPosition.y;
            player.facing = cornerPosition.facing;
            
            console.log(`🔄 GAME: Player ${player.nickname} respawned at corner (${player.x},${player.y})`);
        }
    }

    /**
     * Broadcast player damage to all players in room
     */
    broadcastPlayerDamage(affectedPlayers, roomId) {
        if (affectedPlayers.length > 0) {
            // First send the damage event
            this.io.to(roomId).emit('PLAYER_DAMAGED', {
                affectedPlayers: affectedPlayers,
                timestamp: Date.now()
            });
            
            console.log(`📢 BOMB: Player damage broadcasted to room ${roomId}`);
            
            // ALSO send immediate player state update
            const room = this.roomManager.getRoom(roomId);
            if (room) {
                this.io.to(roomId).emit('PLAYER_STATE_UPDATE', {
                    players: Array.from(room.players.values()).map(p => ({
                        id: p.id,
                        nickname: p.nickname,
                        x: p.x,
                        y: p.y,
                        lives: p.lives,
                        isEliminated: p.isEliminated,
                        playerNumber: p.playerNumber,
                        facing: p.facing,
                        character: p.character,
                        sprite: p.sprite
                    })),
                    timestamp: Date.now()
                });
                
                console.log(`🔄 BOMB: Player state update sent to room ${roomId}`);
            }
        }
    }

    /**
     * Check if game should end (only one player remaining)
     */
    checkGameEndCondition(room) {
        const alivePlayers = Array.from(room.players.values()).filter(player => 
            !player.isEliminated && player.lives > 0
        );
        
        console.log(`🎯 GAME: ${alivePlayers.length} players remaining alive`);
        
        if (alivePlayers.length <= 1) {
            // Game should end
            room.gameState = 'finished';
            
            const winner = alivePlayers.length === 1 ? alivePlayers[0] : null;
            
            this.io.to(room.roomId).emit('GAME_END', {
                winner: winner ? {
                    id: winner.id,
                    nickname: winner.nickname,
                    playerNumber: winner.playerNumber
                } : null,
                reason: winner ? 'last_player_standing' : 'all_eliminated',
                gameEndTime: Date.now()
            });
            
            console.log(`🏆 GAME: Game ended in room ${room.roomId}. Winner: ${winner ? winner.nickname : 'None'}`);
            
            // Clear all active bombs for this room
            this.clearRoomBombs(room.roomId);
        }
    }

    /**
     * Get all active bombs (for debugging/admin purposes)
     */
    getAllActiveBombs() {
        return Array.from(this.activeBombs.values());
    }

    /**
     * Force explode a specific bomb (for testing/admin)
     */
    forceExplode(bombId) {
        console.log(`🔧 BOMB: Force exploding bomb ${bombId}`);
        this.explodeBomb(bombId);
    }

    /**
     * Clear all bombs for a room (when game ends)
     */
    clearRoomBombs(roomId) {
        console.log(`🧹 BOMB: Clearing all bombs for room ${roomId}`);
        
        // Find and remove all bombs for this room
        for (const [bombId, bombData] of this.activeBombs.entries()) {
            if (bombData.roomId === roomId) {
                this.activeBombs.delete(bombId);
                console.log(`🗑️ BOMB: Cleared bomb ${bombId}`);
            }
        }
    }

    /**
     * Spawn a powerup at the specified location
     */
    spawnPowerUp(room, x, y) {
        const powerupTypes = ['bomb', 'flame', 'speed'];
        const type = powerupTypes[Math.floor(Math.random() * powerupTypes.length)];
        
        const powerup = {
            id: `powerup_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
            type: type,
            x: x,
            y: y,
            collected: false,
            spawnTime: Date.now()
        };
        
        // Add to room's powerups array
        room.powerups.push(powerup);
        
        console.log(`⚡ POWERUP: Spawned ${type} powerup at (${x},${y}) in room ${room.roomId}`);
        
        // Broadcast powerup spawn to all players in room
        this.io.to(room.roomId).emit('POWERUP_SPAWNED', {
            powerup: powerup,
            timestamp: Date.now()
        });
        
        return powerup;
    }
}

module.exports = BombManager;
