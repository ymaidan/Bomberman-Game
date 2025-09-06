// Updated BombController for real-time multiplayer
import Bomb from './Bomb.js';

export default class BombController {
    constructor(networkManager, gameState) {
        this.networkManager = networkManager;
        this.gameState = gameState;
        this.bombs = new Map();
        this.explosions = new Map();
        
        // Setup network listeners for real-time sync
        this.setupNetworkListeners();
        
        console.log('💣 BOMB: Multiplayer controller initialized');
    }

    placeBomb() {
        console.log('💣 BOMB: Place bomb request started');
        
        // Check network connection
        if (!this.networkManager || !this.networkManager.socket || !this.networkManager.isConnected) {
            console.warn('💣 BOMB: Not connected to server, using local fallback');
            return this.placeLocalBomb();
        }

        const state = this.gameState.getState();
        const players = state.players || [];
        const currentPlayer = players.find(p => p.id === this.networkManager.playerId);
        
        if (!currentPlayer) {
            console.warn('💣 BOMB: Current player not found in game state');
            console.log('💣 BOMB: Available players:', players.map(p => ({ id: p.id, nickname: p.nickname })));
            console.log('💣 BOMB: Looking for playerId:', this.networkManager.playerId);
            return false;
        }

        console.log('💣 BOMB: Current player found:', currentPlayer.nickname, 'at', currentPlayer.x, currentPlayer.y);

        // Client-side validations
        const activeBombs = Array.from(this.bombs.values()).filter(b => b.playerId === currentPlayer.id && !b.isExploded());
        const playerMaxBombs = currentPlayer.maxBombs || 1;
        
        
        if (activeBombs.length >= playerMaxBombs) {
            console.log('💣 BOMB: Player has reached bomb limit:', activeBombs.length, '/', playerMaxBombs);
            return false;
        }

        if (this.getBombAt(currentPlayer.x, currentPlayer.y)) {
            console.log('💣 BOMB: Position already has a bomb');
            return false;
        }

        // Send to server
        console.log('💣 BOMB: Sending BOMB_PLACED to server with data:', {
            x: currentPlayer.x,
            y: currentPlayer.y
        });

        try {
            this.networkManager.socket.emit('BOMB_PLACED', {
                x: currentPlayer.x,
                y: currentPlayer.y
            });
            
            console.log('💣 BOMB: BOMB_PLACED message sent to server successfully');
            return true;
            
        } catch (error) {
            console.error('💣 BOMB: Error sending bomb placement:', error);
            return this.placeLocalBomb();
        }
    }

    // Local fallback when server is not available
    placeLocalBomb() {
        console.log('💣 BOMB: Placing LOCAL bomb (server not available)');
        
        const state = this.gameState.getState();
        const players = state.players || [];
        let currentPlayer = players.find(p => p.id === this.networkManager?.playerId) || players[0];
        
        if (!currentPlayer) {
            currentPlayer = { id: 'demo', x: 1, y: 1 };
        }

        const flameRange = currentPlayer.flameRange || 1;
        
        const bomb = new Bomb({
            id: `local_bomb_${Date.now()}`,
            x: currentPlayer.x,
            y: currentPlayer.y,
            playerId: currentPlayer.id,
            range: flameRange,
            timer: 3000
        });

        this.bombs.set(bomb.id, bomb);
        console.log('💣 BOMB: Local bomb placed');
        
        setTimeout(() => this.explodeBomb(bomb.id), 3000);
        this.triggerReRender();
        return true;
    }

    // Handle bomb explosion (from server or local)
    explodeBomb(bombId) {
        const bomb = this.bombs.get(bombId);
        if (!bomb) return;
        
        console.log('💥 EXPLOSION: Exploding bomb', bombId);
        
        const state = this.gameState.getState();
        const mapGrid = state.mapGrid;
        
        if (!mapGrid) return;

        // Calculate explosion cells
        const explosionCells = bomb.getExplosionCells(mapGrid);
        
        // Create new map with destroyed blocks
        const newMapGrid = mapGrid.map(row => [...row]);
        const destroyedBlocks = [];
        
        explosionCells.forEach(cell => {
            if (cell.destroysBlock && mapGrid[cell.y] && mapGrid[cell.y][cell.x] === 'block') {
                console.log('📦 BLOCK: Destroying block at', cell.x, cell.y);
                newMapGrid[cell.y][cell.x] = 'empty';
                destroyedBlocks.push({ x: cell.x, y: cell.y });
            }
        });
        
        // Update game state immediately
        if (destroyedBlocks.length > 0) {
            console.log('📦 BLOCKS: Removed', destroyedBlocks.length, 'blocks');
            this.gameState.setState({
                ...state,
                mapGrid: newMapGrid
            });
        }
        
        // Remove bomb and add explosion effect
        this.bombs.delete(bombId);
        
        const explosion = {
            id: `explosion_${bombId}`,
            cells: explosionCells,
            startTime: Date.now(),
            destroyedBlocks: destroyedBlocks
        };
        
        this.explosions.set(explosion.id, explosion);
        this.triggerReRender();
        
        // Remove explosion effect
        setTimeout(() => {
            this.explosions.delete(explosion.id);
            this.triggerReRender();
        }, 800);
    }

    // Setup network listeners for real-time synchronization
    setupNetworkListeners() {
        if (!this.networkManager || !this.networkManager.socket) {
            console.warn('💣 BOMB: No network manager available');
            return;
        }

        console.log('💣 BOMB: Setting up network listeners');
        console.log('💣 BOMB: Available message types:', Object.keys(this.networkManager.messageTypes || {}));

        // Listen for bomb placement - ANY player's bomb
        this.networkManager.socket.on('BOMB_PLACED', (data) => {
            console.log('💣 BOMB: Received BOMB_PLACED from server:', data);
            if (data && data.bomb) {
                // Create bomb from server data
                const bomb = new Bomb({
                    id: data.bomb.id,
                    x: data.bomb.x,
                    y: data.bomb.y,
                    playerId: data.bomb.playerId,
                    playerNickname: data.bomb.playerNickname,
                    playerNumber: data.bomb.playerNumber,
                    range: data.bomb.range || 1,
                    timer: data.bomb.timer || 3000,
                    placedAt: data.bomb.placedAt || Date.now()
                });
                this.bombs.set(bomb.id, bomb);
                // Add bomb to game state bombs array
                const state = this.gameState.getState();
                const updatedBombs = Array.isArray(state.bombs) ? [...state.bombs, bomb] : [bomb];
                this.gameState.setState({
                    ...state,
                    bombs: updatedBombs
                });
                console.log('💣 BOMB: Added bomb from server:', bomb.id, 'at', bomb.x, bomb.y, 'by player', bomb.playerNickname);
                this.triggerReRender();
            } else {
                console.warn('💣 BOMB: Invalid bomb data received:', data);
            }
        });

        // Listen for bomb explosions - ONLY handle visual effects and bomb removal
        this.networkManager.socket.on('BOMB_EXPLODED', (data) => {
            console.log('💥 EXPLOSION: Received BOMB_EXPLODED from server:', data);
            
            // Set bomb isActive to false in game state bombs array
            if (data.bombId) {
                const state = this.gameState.getState();
                const updatedBombs = Array.isArray(state.bombs)
                    ? state.bombs.map(bomb => bomb.id === data.bombId ? { ...bomb, isActive: false } : bomb)
                    : [];
                this.gameState.setState({
                    ...state,
                    bombs: updatedBombs
                });
                // Remove the bomb from local bombs map
                const removedBomb = this.bombs.get(data.bombId);
                if (removedBomb) {
                    this.bombs.delete(data.bombId);
                    console.log('💣 BOMB: Removed exploded bomb:', data.bombId);
                }
            }

            // Update map grid with destroyed blocks
            if (data.mapGrid) {
                console.log('📦 MAP: Updating map from server after explosion');
                const currentState = this.gameState.getState();
                this.gameState.setState({
                    ...currentState,
                    mapGrid: data.mapGrid
                });
            }

            // Handle explosion effects - ONLY handle visual effects here
            this.handleExplosionEffects(data);
            
            // Trigger re-render
            this.triggerReRender();
        });

        // Listen for connection events
        this.networkManager.socket.on('connect', () => {
            console.log('💣 BOMB: Connected to server');
        });

        // Listen for disconnection events
        this.networkManager.socket.on('disconnect', () => {
            console.log('💣 BOMB: Disconnected from server');
            this.bombs.clear();
            this.explosions.clear();
        });

        console.log('💣 BOMB: Network listeners set up successfully');
    }

    getBombAt(x, y) {
        return Array.from(this.bombs.values()).find(bomb => 
            bomb.x === x && bomb.y === y && !bomb.isExploded()
        );
    }

    /**
     * Handle explosion effects (fixed)
     */
    handleExplosionEffects(data) {
        console.log('💥 BOMB: Handling explosion effects:', data);
        
        // Store explosion data for rendering with correct structure
        const explosionId = `explosion_${Date.now()}`;
        const explosionData = {
            pattern: data.pattern,
            cells: data.pattern, // Make sure cells points to the pattern
            centerX: data.centerX,
            centerY: data.centerY,
            range: data.range,
            timestamp: Date.now()
        };
        
        this.explosions.set(explosionId, explosionData);
        
        console.log('💥 BOMB: Stored explosion data:', explosionData);
        console.log('💥 BOMB: Active explosions:', this.explosions.size);

        // Remove explosion after animation duration
        setTimeout(() => {
            this.explosions.delete(explosionId);
            console.log('💥 BOMB: Removed explosion', explosionId);
            this.triggerReRender();
        }, 800);
        
        // Trigger immediate re-render to show explosion
        this.triggerReRender();
    }

    /**
     * Check if position is in any active explosion
     */
    isPositionInExplosion(x, y) {
        const inExplosion = Array.from(this.explosions.values()).some(explosion => {
            if (!explosion.cells) return false;
            return explosion.cells.some(cell => cell.x === x && cell.y === y);
        });
        
        if (inExplosion) {
            console.log(`💥 EXPLOSION: Position (${x},${y}) is in explosion`);
        }
        
        return inExplosion;
    }

    update() {
        this.bombs.forEach((bomb, id) => {
            if (bomb.isExploded()) {
                this.bombs.delete(id);
            }
        });
    }

    triggerReRender() {
        if (window.changePhase && window.currentPhase) {
            setTimeout(() => window.changePhase(window.currentPhase), 0);
        }
    }

    destroy() {
        if (this.networkManager && this.networkManager.socket) {
            this.networkManager.socket.off(this.networkManager.messageTypes.BOMB_PLACED);
            this.networkManager.socket.off(this.networkManager.messageTypes.BOMB_EXPLODED);
            this.networkManager.socket.off('BLOCK_DESTROYED');
        }
        this.bombs.clear();
        this.explosions.clear();
        console.log('💣 BOMB: Controller destroyed');
    }
}
