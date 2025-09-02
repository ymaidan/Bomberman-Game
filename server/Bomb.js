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
            range: player.bombRange || 1,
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
            mapGrid: room.mapGrid // Send updated map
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
                
                // TODO: Chance to spawn power-up here
                // if (Math.random() < 0.3) { // 30% chance
                //     this.spawnPowerUp(room, cell.x, cell.y);
                // }
            }
        }

        return destroyedBlocks;
    }

    /**
     * Handle player damage from explosion
     */
    handlePlayerDamage(explosionPattern, room) {
        const affectedPlayers = [];

        for (const cell of explosionPattern) {
            const player = room.getPlayerAtPosition(cell.x, cell.y);
            if (player) {
                // Player is in explosion - handle damage
                console.log(`💀 BOMB: Player ${player.nickname} caught in explosion at (${cell.x},${cell.y})`);
                
                // For now, just log. Later implement:
                // - Reduce player lives
                // - Handle player elimination
                // - Respawn logic
                
                affectedPlayers.push({
                    playerId: player.id,
                    nickname: player.nickname,
                    x: cell.x,
                    y: cell.y,
                    damage: 1
                });
            }
        }

        return affectedPlayers;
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
}

module.exports = BombManager;
