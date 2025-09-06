// MovementController.js
// Simple, reliable movement system

import { DOM } from '../../framework/index.js';

export default class MovementController {
    constructor(networkManager, gameState) {
        this.networkManager = networkManager;
        this.gameState = gameState;
        this.isMovementEnabled = false;
        this.isInitialized = true;
        
        // Movement state tracking
        this.currentPosition = { x: 0, y: 0 };
        this.currentFacing = 'down';
        
        // Callback for when movement updates happen (for animations)
        this.onMovementUpdate = null;
        
        console.log('🎮 MOVEMENT: Simple controller initialized');
    }
    
    // Enable/disable movement
    enableMovement(enable = true) {
        this.isMovementEnabled = enable;
        console.log('🎮 MOVEMENT: Movement', enable ? 'ENABLED' : 'DISABLED');
    }
    
    // Check if user is currently typing in an input field
    isTypingInInput() {
        const activeElement = document.activeElement;
        return activeElement && (
            activeElement.tagName === 'INPUT' || 
            activeElement.tagName === 'TEXTAREA' || 
            activeElement.contentEditable === 'true'
        );
    }
    
    // 🔧 SIMPLIFIED: Move player - server handles all push logic
    movePlayer(direction) {
        console.log('🎮 MOVEMENT: movePlayer called with direction:', direction);
        
        const state = this.gameState.getState();
        const currentPlayer = this.getCurrentPlayer(state);
        
        if (!currentPlayer) {
            console.warn('🎮 MOVEMENT: No current player found');
            return;
        }
        
        console.log('🎮 MOVEMENT: Current player:', currentPlayer.nickname, 'at', `(${currentPlayer.x},${currentPlayer.y})`);
        
        // Calculate new position
        const newPosition = this.calculateNewPosition(currentPlayer, direction);

        // Validate move
        if (!this.isValidMove(newPosition, state)) {
            console.warn('🎮 MOVEMENT: Invalid move attempted');
            return;
        }
        
        // Power-up collection logic
        const powerUps = state.powerUps || [];
        let collected = false;
        powerUps.forEach(powerUp => {
            if (!powerUp.collected && powerUp.x === newPosition.x && powerUp.y === newPosition.y) {
                // Mark as collected and apply effect
                powerUp.collected = true;
                if (typeof powerUp.collect === 'function') {
                    powerUp.collect(currentPlayer);
                } else {
                    // Fallback: manually apply effect
                    switch (powerUp.type) {
                        case 'bomb':
                            currentPlayer.maxBombs = Math.min((currentPlayer.maxBombs || 1) + 1, currentPlayer.maxBombsLimit || 10);
                            break;
                        case 'flame':
                            currentPlayer.flameRange = Math.min((currentPlayer.flameRange || 1) + 1, currentPlayer.flameRangeLimit || 10);
                            break;
                        case 'speed':
                            currentPlayer.speed = Math.min((currentPlayer.speed || 1) + 1, currentPlayer.speedLimit || 10);
                            break;
                    }
                }
                collected = true;
            }
        });
        if (collected) {
            // Update game state
            this.gameState.setState({
                ...state,
                powerUps: powerUps,
                players: state.players.map(p => p.id === currentPlayer.id ? currentPlayer : p)
            });
        }

        console.log('game state before move:', this.gameState.getState());

        console.log('🎮 MOVEMENT: Attempting move to:', `(${newPosition.x},${newPosition.y})`);
        
        // Send movement to server - server will handle all collision and push logic
        this.sendMovementToServer(newPosition.x, newPosition.y, direction);
    }
    
    // Calculate new position based on current position and direction
    calculateNewPosition(player, direction) {
        let newX = player.x;
        let newY = player.y;
        
        switch(direction) {
            case 'up':
                newY = Math.max(0, player.y - 1);
                break;
            case 'down':
                newY = Math.min(12, player.y + 1);
                break;
            case 'left':
                newX = Math.max(0, player.x - 1);
                break;
            case 'right':
                newX = Math.min(14, player.x + 1);
                break;
        }
        
        return { x: newX, y: newY };
    }
    
    // Check if the move is valid (not into walls/blocks)
    isValidMove(newPosition, state) {
        const mapGrid = state.mapGrid;
        
        if (!mapGrid) {
            return false;
        }
        
        // Check bounds
        if (newPosition.y < 0 || newPosition.y >= mapGrid.length ||
            newPosition.x < 0 || newPosition.x >= mapGrid[0].length) {
            return false;
        }
        
        // Check if the cell is walkable
        const cellType = mapGrid[newPosition.y][newPosition.x];
        // check if there ia a bomb at the new position
        const newGameState = this.gameState.getState();
        const bombAtPosition = newGameState.bombs && newGameState.bombs.find(bomb => bomb.x === newPosition.x && bomb.y === newPosition.y && bomb.isActive !== false);
        // const isWalkable = cellType === 'empty';
        const isWalkable = cellType === 'empty' && !bombAtPosition;

        if (!isWalkable) {
            console.log('🚫 MOVEMENT: Cannot move to', newPosition.x, newPosition.y, 'cell type:', cellType);
        } else {
            console.log('✅ MOVEMENT: Can move to', newPosition.x, newPosition.y, 'cell type:', cellType);
        }
        
        return isWalkable;
    }

    // Check if there's a player at the given position
    getPlayerAtPosition(x, y, state) {
        const players = state.players || [];
        return players.find(player => player.x === x && player.y === y);
    }

    // Calculate Manhattan distance between two points
    getManhattanDistance(x1, y1, x2, y2) {
        return Math.abs(x1 - x2) + Math.abs(y1 - y2);
    }

    // Find the best position to push a player to
    findBestPushPosition(blockedPlayer, pushDirection, state) {
        const mapGrid = state.mapGrid;
        const directions = [
            { name: 'up', dx: 0, dy: -1 },
            { name: 'down', dx: 0, dy: 1 },
            { name: 'left', dx: -1, dy: 0 },
            { name: 'right', dx: 1, dy: 0 }
        ];

        // Try the push direction first (direct push)
        const pushDir = directions.find(d => d.name === pushDirection);
        if (pushDir) {
            const newX = blockedPlayer.x + pushDir.dx;
            const newY = blockedPlayer.y + pushDir.dy;
            
            // Check if the direct push position is valid
            if (this.isPositionValid(newX, newY, state)) {
                return { x: newX, y: newY };
            }
        }

        // If direct push failed, find the closest valid position using Manhattan distance
        let bestPosition = null;
        let shortestDistance = Infinity;
        
        // Check all adjacent positions
        for (const dir of directions) {
            const newX = blockedPlayer.x + dir.dx;
            const newY = blockedPlayer.y + dir.dy;
            
            if (this.isPositionValid(newX, newY, state)) {
                const distance = this.getManhattanDistance(
                    blockedPlayer.x, blockedPlayer.y, 
                    newX, newY
                );
                
                if (distance < shortestDistance) {
                    shortestDistance = distance;
                    bestPosition = { x: newX, y: newY };
                }
            }
        }
        
        return bestPosition;
    }

    // Check if a position is valid (within bounds, not wall, not occupied by another player)
    isPositionValid(x, y, state) {
        const mapGrid = state.mapGrid;
        
        // Check bounds
        if (y < 0 || y >= mapGrid.length || x < 0 || x >= mapGrid[0].length) {
            return false;
        }
        
        // Check if the cell is walkable (not wall or block)
        const cellType = mapGrid[y][x];
        if (cellType !== 'empty') {
            return false;
        }
        
        // Check if there's already a player at this position
        const playerAtPosition = this.getPlayerAtPosition(x, y, state);
        if (playerAtPosition) {
            return false;
        }
        
        return true;
    }
    
    // Get the current player from game state
    getCurrentPlayer(state) {
        const players = state.players || [];
        return players.find(player => player.id === this.networkManager.playerId);
    }
    
    // Send movement data to server
    sendMovementToServer(x, y, facing) {
        if (!this.networkManager || !this.networkManager.isConnected) {
            console.warn('🎮 MOVEMENT: Not connected to server');
            return;
        }
        
        const movementData = {
            x: x,
            y: y,
            facing: facing,
            timestamp: Date.now()
        };
        
        console.log('🎮 MOVEMENT: Sending to server:', movementData);
        
        try {
            this.networkManager.socket.emit(this.networkManager.messageTypes.PLAYER_MOVE, movementData);
        } catch (error) {
            console.error('💥 MOVEMENT: Error sending:', error);
        }
    }

    // Send push movement data to server (both players move)
    sendPushMovementToServer(currentPlayer, newPosition, pushedPlayer, pushPosition, direction) {
        if (!this.networkManager || !this.networkManager.isConnected) {
            console.warn('🎮 MOVEMENT: Not connected to server');
            return;
        }
        
        const pushData = {
            type: 'push',
            currentPlayer: {
                id: currentPlayer.id,
                x: newPosition.x,
                y: newPosition.y,
                facing: direction
            },
            pushedPlayer: {
                id: pushedPlayer.id,
                x: pushPosition.x,
                y: pushPosition.y,
                facing: pushedPlayer.facing // Keep the pushed player's current facing
            },
            timestamp: Date.now()
        };
        
        console.log('🎮 MOVEMENT: Sending push movement to server:', pushData);
        
        try {
            // Use the dedicated PLAYER_PUSH message type
            this.networkManager.socket.emit(this.networkManager.messageTypes.PLAYER_PUSH, pushData);
        } catch (error) {
            console.error('💥 MOVEMENT: Error sending push movement:', error);
        }
    }
    
    // Setup listener for incoming player movements from server
    setupNetworkListeners() {
        if (!this.networkManager) return;
        
        this.networkManager.on('playerMove', (data) => {
            this.handlePlayerMoveFromServer(data);
        });

        // Listen for push movements if the server supports them
        this.networkManager.on('playerPush', (data) => {
            this.handlePlayerPushFromServer(data);
        });
    }
    
    // 🔧 ENHANCED: Handle server movement - supports both regular and push moves
    handlePlayerMoveFromServer(data) {
        console.log('🎮 MOVEMENT: Received from server:', data);
        
        // Check if this is a push movement
        if (data.type === 'push') {
            this.handlePlayerPushFromServer(data);
            return;
        }
        
        const state = this.gameState.getState();
        const players = state.players || [];
        
        // Find the player for animation
        const currentPlayer = players.find(p => p.id === data.playerId);
        const fromX = currentPlayer ? currentPlayer.x : data.x;
        const fromY = currentPlayer ? currentPlayer.y : data.y;
        
        // Update the moved player's position
        const updatedPlayers = players.map(player => {
            if (player.id === data.playerId) {
                return {
                    ...player,
                    x: data.x,
                    y: data.y,
                    facing: data.facing
                };
            }
            return player;
        });
        
        // Update state
        this.gameState.setState({
            ...state,
            players: updatedPlayers
        });
        
        // Trigger animation if position changed
        if (this.onMovementUpdate && (fromX !== data.x || fromY !== data.y)) {
            this.onMovementUpdate(data.playerId, fromX, fromY, data.x, data.y);
        }
    }

    // Handle push movements from server
    handlePlayerPushFromServer(data) {
        console.log('🎮 MOVEMENT: Received push movement from server:', data);
        
        const state = this.gameState.getState();
        const players = state.players || [];
        
        // Find both players for animation tracking
        const currentPlayer = players.find(p => p.id === data.currentPlayer.id);
        const pushedPlayer = players.find(p => p.id === data.pushedPlayer.id);
        
        // Track old positions for animations
        const currentFromX = currentPlayer ? currentPlayer.x : data.currentPlayer.x;
        const currentFromY = currentPlayer ? currentPlayer.y : data.currentPlayer.y;
        const pushedFromX = pushedPlayer ? pushedPlayer.x : data.pushedPlayer.x;
        const pushedFromY = pushedPlayer ? pushedPlayer.y : data.pushedPlayer.y;
        
        // Update both players' positions
        const updatedPlayers = players.map(player => {
            if (player.id === data.currentPlayer.id) {
                return {
                    ...player,
                    x: data.currentPlayer.x,
                    y: data.currentPlayer.y,
                    facing: data.currentPlayer.facing
                };
            } else if (player.id === data.pushedPlayer.id) {
                return {
                    ...player,
                    x: data.pushedPlayer.x,
                    y: data.pushedPlayer.y,
                    facing: data.pushedPlayer.facing
                };
            }
            return player;
        });
        
        // Update state
        this.gameState.setState({
            ...state,
            players: updatedPlayers
        });
        
        // Trigger animations for both players if positions changed
        if (this.onMovementUpdate) {
            if (currentFromX !== data.currentPlayer.x || currentFromY !== data.currentPlayer.y) {
                this.onMovementUpdate(data.currentPlayer.id, currentFromX, currentFromY, data.currentPlayer.x, data.currentPlayer.y);
            }
            if (pushedFromX !== data.pushedPlayer.x || pushedFromY !== data.pushedPlayer.y) {
                this.onMovementUpdate(data.pushedPlayer.id, pushedFromX, pushedFromY, data.pushedPlayer.x, data.pushedPlayer.y);
            }
        }
    }
    
    // Cleanup
    destroy() {
        console.log('🎮 MOVEMENT: Controller destroyed');
    }
}
