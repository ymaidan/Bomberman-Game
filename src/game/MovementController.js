// MovementController.js
// Handles player movement input and communication with server
import { DOM } from '../../framework/index.js';

export default class MovementController {
    constructor(networkManager, gameState) {
        this.networkManager = networkManager;
        this.gameState = gameState;
        this.isMovementEnabled = false;
        this.isInitialized = false;
        
        // Movement state tracking
        this.currentPosition = { x: 0, y: 0 };
        this.currentFacing = 'down';
        
        // Callback for when movement updates happen (for animations)
        this.onMovementUpdate = null;
        
        // Setup movement event listeners using framework
        this.setupMovementListeners();
    }
    
    // Enable/disable movement
    enableMovement(enable = true) {
        this.isMovementEnabled = enable;
        console.log('🎮 MOVEMENT: Movement', enable ? 'ENABLED' : 'DISABLED');
        console.log('🎮 MOVEMENT: Current state - isMovementEnabled:', this.isMovementEnabled);
        console.log('🎮 MOVEMENT: Current state - isInitialized:', this.isInitialized);
        console.log('🎮 MOVEMENT: NetworkManager connected:', this.networkManager?.isConnected);
        console.log('🎮 MOVEMENT: NetworkManager playerId:', this.networkManager?.playerId);
    }
    
    // Setup keyboard event listeners using the framework's event system
    setupMovementListeners() {
        if (this.isInitialized) return;
        
        console.log('🎮 MOVEMENT: Setting up movement listeners');
        
        // Since the framework might not handle document events well,
        // let's use a direct approach but make it compatible
        this.keydownHandler = (e) => {
            console.log('🎮 MOVEMENT: Keydown event captured:', e.key);
            this.handleKeyDown(e);
        };
        
        // Use document.addEventListener as a fallback since the Map component uses it too
        document.addEventListener('keydown', this.keydownHandler);
        
        console.log('✅ MOVEMENT: Document keydown listener added');
        
        this.isInitialized = true;
        console.log('✅ MOVEMENT: Movement listeners initialized');
    }
    
    // Handle keydown events
    handleKeyDown(e) {
        console.log('🎮 MOVEMENT: Key pressed:', e.key, 'Movement enabled:', this.isMovementEnabled);
        
        if (!this.isMovementEnabled) {
            console.log('🎮 MOVEMENT: Movement is disabled, ignoring key press');
            return;
        }
        
        // Check if user is typing in an input field
        if (this.isTypingInInput()) {
            console.log('🎮 MOVEMENT: User is typing in input field, ignoring key press');
            return;
        }
        
        const key = e.key.toLowerCase();
        let direction = null;
        
        // Map keys to directions
        switch(key) {
            case 'w':
            case 'arrowup':
                direction = 'up';
                break;
            case 's':
            case 'arrowdown':
                direction = 'down';
                break;
            case 'a':
            case 'arrowleft':
                direction = 'left';
                break;
            case 'd':
            case 'arrowright':
                direction = 'right';
                break;
        }
        
        if (direction) {
            console.log('🎮 MOVEMENT: Valid movement key detected:', key, '→', direction);
            
            // Prevent default behavior for arrow keys to stop page scrolling
            if (e.key.startsWith('Arrow')) {
                e.preventDefault();
            }
            
            this.movePlayer(direction);
        } else {
            console.log('🎮 MOVEMENT: Non-movement key pressed:', key);
        }
    }
    
    // Handle keyup events (for future use)
    handleKeyUp(e) {
        // Could be used for movement smoothing or animation stopping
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
    
    // Move player in the specified direction
    movePlayer(direction) {
        const state = this.gameState.getState();
        const currentPlayer = this.getCurrentPlayer(state);
        
        if (!currentPlayer) {
            console.warn('🎮 MOVEMENT: No current player found');
            return;
        }
        
        // Calculate new position
        const newPosition = this.calculateNewPosition(currentPlayer, direction);
        
        // Check if movement is valid (not into walls)
        if (!this.isValidMove(newPosition, state)) {
            console.log('🎮 MOVEMENT: Invalid move attempted:', direction, newPosition);
            // Still send facing direction update to server
            this.sendMovementToServer(currentPlayer.x, currentPlayer.y, direction);
            return;
        }
        
        console.log('🎮 MOVEMENT: Moving player', direction, 'from', 
                   `(${currentPlayer.x},${currentPlayer.y})`, 'to', 
                   `(${newPosition.x},${newPosition.y})`);
        
        // Send movement to server (let server be authoritative)
        this.sendMovementToServer(newPosition.x, newPosition.y, direction);
        
        // Don't update local state immediately - wait for server response
        // This prevents double movement and ensures server authority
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
                newY = Math.min(12, player.y + 1); // Assuming 13 rows (0-12)
                break;
            case 'left':
                newX = Math.max(0, player.x - 1);
                break;
            case 'right':
                newX = Math.min(14, player.x + 1); // Assuming 15 cols (0-14)
                break;
        }
        
        return { x: newX, y: newY };
    }
    
    // Check if the move is valid (not into walls/blocks)
    isValidMove(newPosition, state) {
        const mapGrid = state.mapGrid;
        
        if (!mapGrid) {
            console.warn('🎮 MOVEMENT: No map grid available');
            return false;
        }
        
        // Check bounds
        if (newPosition.y < 0 || newPosition.y >= mapGrid.length ||
            newPosition.x < 0 || newPosition.x >= mapGrid[0].length) {
            return false;
        }
        
        // Check if the cell is walkable
        const cellType = mapGrid[newPosition.y][newPosition.x];
        const walkableCells = ['empty']; // Players can only walk on empty cells
        
        return walkableCells.includes(cellType);
    }
    
    // Get the current player from game state
    getCurrentPlayer(state) {
        const players = state.players || [];
        // Find the player that belongs to this client
        return players.find(player => player.id === this.networkManager.playerId);
    }
    
    // Update local player position immediately
    updatePlayerPosition(x, y, facing) {
        this.currentPosition = { x, y };
        this.currentFacing = facing;
        
        // Update the game state
        const state = this.gameState.getState();
        const players = state.players || [];
        
        const updatedPlayers = players.map(player => {
            if (player.id === this.networkManager.playerId) {
                return {
                    ...player,
                    x: x,
                    y: y,
                    facing: facing
                };
            }
            return player;
        });
        
        this.gameState.setState({
            ...state,
            players: updatedPlayers
        });
        
        // Trigger re-render if callback is set
        if (this.onMovementUpdate) {
            this.onMovementUpdate();
        }
    }
    
    // Update facing direction without moving (simplified - server authoritative)
    updateFacing(direction) {
        // Send facing update to server
        const currentPlayer = this.getCurrentPlayer(this.gameState.getState());
        if (currentPlayer) {
            this.sendMovementToServer(currentPlayer.x, currentPlayer.y, direction);
        }
    }
    
    // Send movement data to server
    sendMovementToServer(x, y, facing) {
        if (!this.networkManager.isConnected) {
            console.warn('🎮 MOVEMENT: Not connected to server, cannot send movement');
            return;
        }
        
        const movementData = {
            x: x,
            y: y,
            facing: facing,
            timestamp: Date.now()
        };
        
        console.log('🎮 MOVEMENT: Sending movement to server:', movementData);
        
        // Send via socket
        this.networkManager.socket.emit(this.networkManager.messageTypes.PLAYER_MOVE, movementData);
    }
    
    // Setup listener for incoming player movements from server
    setupNetworkListeners() {
        if (!this.networkManager) return;
        
        this.networkManager.on('playerMove', (data) => {
            this.handlePlayerMoveFromServer(data);
        });
    }
    
    // Handle player movement updates from server
    handlePlayerMoveFromServer(data) {
        console.log('🎮 MOVEMENT: Received player movement from server:', data);
        
        const state = this.gameState.getState();
        const players = state.players || [];
        
        // Find the player and get their current position for animation
        const currentPlayer = players.find(p => p.id === data.playerId);
        const fromX = currentPlayer ? currentPlayer.x : data.x;
        const fromY = currentPlayer ? currentPlayer.y : data.y;
        
        // Update the moved player's position (including our own for server corrections)
        const updatedPlayers = players.map(player => {
            if (player.id === data.playerId) {
                // If this is our own player, check if server corrected our position
                if (data.playerId === this.networkManager.playerId) {
                    const currentPos = { x: player.x, y: player.y };
                    const serverPos = { x: data.x, y: data.y };
                    
                    if (currentPos.x !== serverPos.x || currentPos.y !== serverPos.y) {
                        console.log('🔄 MOVEMENT: Server corrected position from', 
                                   `(${currentPos.x},${currentPos.y})`, 'to', 
                                   `(${serverPos.x},${serverPos.y})`);
                    }
                }
                
                return {
                    ...player,
                    x: data.x,
                    y: data.y,
                    facing: data.facing
                };
            }
            return player;
        });
        
        this.gameState.setState({
            ...state,
            players: updatedPlayers
        });
        
        // Trigger animation instead of immediate re-render
        if (this.onMovementUpdate && (fromX !== data.x || fromY !== data.y)) {
            this.onMovementUpdate(data.playerId, fromX, fromY, data.x, data.y);
        }
    }
    
    // Cleanup
    destroy() {
        if (this.isInitialized) {
            // Remove the event listener
            if (this.keydownHandler) {
                document.removeEventListener('keydown', this.keydownHandler);
            }
            
            this.isInitialized = false;
            console.log('🎮 MOVEMENT: Movement controller destroyed');
        }
    }
}