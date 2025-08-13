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
    
    // 🔧 SIMPLE: Move player - wait for server response (no local prediction)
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
        
        // Check if movement is valid (not into walls)
        if (!this.isValidMove(newPosition, state)) {
            console.log('🎮 MOVEMENT: Invalid move attempted:', direction);
            // Send facing direction update to server
            this.sendMovementToServer(currentPlayer.x, currentPlayer.y, direction);
            return;
        }
        
        console.log('🎮 MOVEMENT: Valid move - sending to server:', `(${currentPlayer.x},${currentPlayer.y})`, '→', `(${newPosition.x},${newPosition.y})`);
        
        // 🔧 SIMPLE: Just send to server, wait for response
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
        return cellType === 'empty';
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
    
    // Setup listener for incoming player movements from server
    setupNetworkListeners() {
        if (!this.networkManager) return;
        
        this.networkManager.on('playerMove', (data) => {
            this.handlePlayerMoveFromServer(data);
        });
    }
    
    // 🔧 SIMPLE: Handle server movement - just update state
    handlePlayerMoveFromServer(data) {
        console.log('🎮 MOVEMENT: Received from server:', data);
        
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
    
    // Cleanup
    destroy() {
        console.log('🎮 MOVEMENT: Controller destroyed');
    }
}
