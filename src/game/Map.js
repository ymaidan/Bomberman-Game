// Map.js
// Map & grid generation
import { DOM } from '../../framework/index.js';
import Chat from '../ui/Chat.js';
import MovementController from './MovementController.js';
import AnimationController from '../ui/AnimationController.js';
import BombController from './BombController.js';
// PowerUp imports removed - now handled server-side

export default class Map {
    constructor(gameState, networkManager) {
        this.gameState = gameState;
        this.networkManager = networkManager;
        this.players = [];
        this.mapGrid = null;
        this.waitingForServerMap = true;
        this.powerUps = [];
        
        console.log('🗺️ MAP: Initializing Map component');
        console.log('🗺️ MAP: GameState provided:', !!gameState);
        console.log('🗺️ MAP: NetworkManager provided:', !!networkManager);
        
        // Initialize animation controller first
        this.animationController = new AnimationController();
        // 🔧 REMOVE: Don't override speed, use default 150ms
        // this.animationController.setAnimationSpeed(8);
        console.log('🎬 MAP: Animation controller initialized');
        
        // Initialize chat component with proper error handling
        try {
            if (!this.networkManager) {
                console.warn('🗺️ MAP: NetworkManager not available, creating dummy chat');
                this.chat = {
                    render: () => null,
                    toggleChat: () => {},
                    isVisible: false
                };
            } else {
                this.chat = new Chat(this.networkManager, this.animationController);
                console.log('🗺️ MAP: Chat component initialized with animation controller');
            }
        } catch (error) {
            console.error('❌ MAP: Failed to initialize Chat component:', error);
            // Create a dummy chat component to prevent errors
            this.chat = {
                render: () => null,
                toggleChat: () => {},
                isVisible: false
            };
        }
        
        // Initialize bomb controller
        this.bombController = new BombController(this.networkManager, this.gameState);
        console.log('💣 MAP: BombController initialized');
        
        // Add bomb updates to AnimationController reference:
        this.animationController.map = this; // Give AnimationController access to this map instance
        
        // Set up animation render callback
        this.animationController.setRenderCallback(() => {
            this.renderWithoutStateUpdate();
        });
        
        console.log('🎬 MAP: Animation controller initialized');
        
        // Initialize movement controller WITHOUT setting up its own listeners
        try {
            this.movementController = new MovementController(this.networkManager, this.gameState);
            
            // Set up movement update callback to handle animations instead of immediate re-renders
            this.movementController.onMovementUpdate = (playerId, fromX, fromY, toX, toY) => {
                console.log('🎮 MAP: Movement update received for animation', {playerId, fromX, fromY, toX, toY});
                this.animationController.animatePlayerMovement(playerId, fromX, fromY, toX, toY);
            };
            
            console.log('✅ MAP: Movement controller initialized successfully');
        } catch (error) {
            console.error('❌ MAP: Failed to initialize movement controller:', error);
        }
        
        // 🔧 FIX: Setup ONE unified keyboard handler for ALL keys
        this.setupUnifiedKeyboardHandler();
        
        // Setup network listeners for movement
        this.setupNetworkListeners();
        
        console.log('🗺️ MAP: Map component initialization complete');
    }
    
    // Method to trigger re-render from external updates
    triggerReRender() {
        if (this.onUpdate) {
            console.log('🎮 MAP: Triggering onUpdate callback');
            this.onUpdate();
        } else {
            console.log('🎮 MAP: No onUpdate callback set, calling main render directly');
            // Fallback: try to call the global render function
            if (window.changePhase) {
                // Force a re-render by changing to the same phase
                window.changePhase(window.currentPhase);
            }
        }
    }
    
    // Render without updating state (for animations)
    renderWithoutStateUpdate() {
        // This method is called by the animation controller at 60 FPS
        // We need to trigger the main app's render function
        if (this.onUpdate) {
            this.onUpdate();
        }
    }
    
    // 🔧 FIX: ONE unified keyboard handler for ALL keys (chat + movement)
    setupUnifiedKeyboardHandler() {
        console.log('🔧 MAP: Setting up UNIFIED keyboard handler using framework');
        
        // 🔧 FIX: Use framework's DOM.on with document for ALL key handling
        DOM.on(document, 'keydown', (e) => {
            console.log('🔧 MAP: Unified keydown captured:', e.key);
            
            // Handle CHAT keys first (higher priority)
            if (this.handleChatKeys(e)) {
                return; // Chat key was handled, don't process movement
            }

            // Handle BOMB keys second
            if (this.handleBombKeys(e)) {
                return; // Bomb key was handled, don't process movement
            }
            
            // Handle MOVEMENT keys if chat didn't consume the event
            this.handleMovementKeys(e);
        });
        
        console.log('✅ MAP: Unified keyboard handler set up using framework DOM.on');
    }
    
    // Handle chat-specific keys (T and ESC)
    handleChatKeys(e) {
        // Toggle chat with 'T' key (when not typing)
        if (e.key.toLowerCase() === 't' && !this.isTypingInInput()) {
            e.preventDefault();
            console.log('🔧 MAP: T key detected - toggling chat');
            this.chat.toggleChat();
            return true; // Key was consumed
        }
        
        // Close chat with 'Escape' key
        if (e.key === 'Escape' && this.chat.isVisible) {
            e.preventDefault();
            console.log('🔧 MAP: Escape key detected - closing chat');
            this.chat.toggleChat();
            return true; // Key was consumed
        }
        
        return false; // Key was not consumed
    }

    // Fix the handleBombKeys method around line 143:
    handleBombKeys(e) {
        console.log('💣 BOMB: handleBombKeys called, key:', e.key);
        
        if (this.isTypingInInput()) {
            console.log('💣 BOMB: User is typing, ignoring');
            return false;
        }

        const key = e.key.toLowerCase();
        console.log('💣 BOMB: Processed key:', key);
        
        if (key === ' ') { // Spacebar
            e.preventDefault();
            console.log('💣 BOMB: Spacebar detected, preventDefault called');
            
            if (!this.bombController) {
                console.error('💣 BOMB: BombController not found!');
                return true;
            }
            
            console.log('💣 BOMB: BombController exists, calling placeBomb');
            
            try {
                const result = this.bombController.placeBomb();
                console.log('💣 BOMB: placeBomb result:', result);
            } catch (error) {
                console.error('💣 BOMB: Error in placeBomb:', error);
            }
            
            return true;
        }
        
        return false;
    }
    
    // Handle movement-specific keys (WASD + Arrow keys)
    handleMovementKeys(e) {
        // Don't handle movement if user is typing
        if (this.isTypingInInput()) {
            console.log('🎮 MAP: User typing, ignoring movement keys');
            return;
        }
        
        // Don't handle movement if movement is disabled
        if (!this.movementController || !this.movementController.isMovementEnabled) {
            console.log('🎮 MAP: Movement disabled, ignoring movement keys');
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
            console.log('🎮 MAP: Valid movement key detected:', key, '→', direction);
            
            // Prevent default behavior for arrow keys to stop page scrolling
            if (e.key.startsWith('Arrow')) {
                e.preventDefault();
            }
            
            // Delegate to movement controller
            this.movementController.movePlayer(direction);
        }
    }
    
    // Setup network listeners for real-time movement updates
    setupNetworkListeners() {
        if (!this.networkManager) return;
        
        // Listen for player movement updates from server
        this.movementController.setupNetworkListeners();
        
        // Enable movement when the game is in playing state
        this.enableMovement();

        // Listen for player damage events
        this.networkManager.on('playerDamaged', (data) => {
            console.log('💥 MAP: RECEIVED PLAYER_DAMAGED EVENT:', data);
            console.log('💥 MAP: Affected players:', data.affectedPlayers);
            this.handlePlayerDamage(data);
        });

        // Listen for game end
        this.networkManager.on('gameEnd', (data) => {
            console.log('🏁 MAP: Game ended:', data);
            this.handleGameEnd(data);
        });

        // Listen for powerup events
        this.networkManager.on('powerupSpawned', (data) => {
            console.log('⚡ MAP: Powerup spawned:', data);
            this.handlePowerupSpawned(data);
        });

        this.networkManager.on('powerupCollected', (data) => {
            console.log('⚡ MAP: Powerup collected:', data);
            this.handlePowerupCollected(data);
        });

        this.networkManager.on('playerPowerupUpdate', (data) => {
            console.log('⚡ MAP: Player powerup update:', data);
            this.handlePlayerPowerupUpdate(data);
        });

        // Listen for bomb explosions to handle player damage - ONLY IN MAP.JS
        this.networkManager.socket.on('BOMB_EXPLODED', (data) => {
            console.log('💥 MAP: BOMB_EXPLODED received in Map.js:', data);
            
            // Handle player damage if any players were affected
            if (data.affectedPlayers && data.affectedPlayers.length > 0) {
                console.log('💥 MAP: Processing affected players:', data.affectedPlayers);
                // Handle player damage directly from bomb explosion
                this.handlePlayerDamage({
                    affectedPlayers: data.affectedPlayers,
                    timestamp: data.timestamp
                });
            }
            
            // Also update player positions if included in the explosion data
            if (data.players) {
                console.log('💥 MAP: Updating player positions from explosion data');
                const state = this.gameState.getState();
                this.gameState.setState({
                    ...state,
                    players: data.players,
                    // Preserve existing powerUps to prevent them from disappearing
                    powerUps: state.powerUps || []
                });
            }
            
            // Force a re-render to show explosion effects and updated player states
            setTimeout(() => {
                this.triggerReRender();
            }, 50);
        });

        // Listen for immediate player state updates
        this.networkManager.socket.on('PLAYER_STATE_UPDATE', (data) => {
            console.log('🔄 MAP: PLAYER_STATE_UPDATE received:', data);
            const state = this.gameState.getState();
            this.gameState.setState({
                ...state,
                players: data.players,
                // Preserve existing powerUps to prevent them from disappearing
                powerUps: state.powerUps || []
            });
            
            // Force immediate re-render
            this.triggerReRender();
        });
    }
    
    // Enable movement controller
    enableMovement() {
        console.log('🗺️ MAP: Enabling movement controller');
        if (this.movementController) {
            this.movementController.enableMovement(true);
            console.log('✅ MAP: Movement controller enabled');
        } else {
            console.error('❌ MAP: Movement controller not found!');
        }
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

    // Generate basic map grid
    generateMap() {
        const rows = 13;
        const cols = 15;
        const grid = [];
        
        // Step 1: Create basic structure (walls and empty)
        for (let y = 0; y < rows; y++) {
            const row = [];
            for (let x = 0; x < cols; x++) {
                // Create walls on borders and some internal walls
                if (x === 0 || x === cols - 1 || y === 0 || y === rows - 1) {
                    row.push('wall');
                } else if (x % 2 === 0 && y % 2 === 0) {
                    row.push('wall');
                } else {
                    row.push('empty');
                }
            }
            grid.push(row);
        }
        
        // Step 2: Add random blocks to empty spaces
        this.addRandomBlocks(grid, rows, cols);
        
        // Step 3: Clear corner spawn points (ensure players can spawn)
        grid[1][1] = 'empty';           // Top-left
        grid[1][cols-2] = 'empty';      // Top-right
        grid[rows-2][1] = 'empty';      // Bottom-left
        grid[rows-2][cols-2] = 'empty'; // Bottom-right
        
        return grid;
    }

    // Add this new method to Map.js
    addRandomBlocks(grid, rows, cols) {
        const blockDensity = 0.3; // 30% of empty spaces become blocks
        
        for (let y = 0; y < rows; y++) {
            for (let x = 0; x < cols; x++) {
                // Only place blocks in empty spaces
                if (grid[y][x] === 'empty') {
                    // Don't place blocks too close to starting corners
                    if (this.isNearStartingPosition(x, y)) {
                        continue; // Skip this position
                    }
                    
                    // Randomly place a block
                    if (Math.random() < blockDensity) {
                        grid[y][x] = 'block';
                    }
                }
            }
        }
    }

    // Add this helper method to Map.js
    isNearStartingPosition(x, y) {
        const startingPositions = [
            {x: 1, y: 1},      // Top-left
            {x: 13, y: 1},     // Top-right  
            {x: 1, y: 11},     // Bottom-left
            {x: 13, y: 11}     // Bottom-right
        ];
        
        const safeRadius = 1; // 1 cell radius around each starting position
        
        for (let start of startingPositions) {
            const distance = Math.abs(x - start.x) + Math.abs(y - start.y);
            if (distance <= safeRadius) {
                return true; // Too close to starting position
            }
        }
        
        return false;
    }

    // character sprite element with direct animation support
    createCharacterSprite(player) {
        const spritePath = `./art-resources/characters-pngs/${player.sprite}-${player.facing}.png`;
        
        // Don't apply animation transforms here - they're handled directly by AnimationController
        let style = 'width: 100%; height: 100%; object-fit: contain; transition: none;';

        return DOM.createElement('div', {
            class: `player-sprite player-${player.playerNumber}`,
            'data-player-id': player.id,
            'data-character': player.character,
            'data-facing': player.facing,
        }, [
            DOM.createElement('img', {
                src: spritePath,
                alt: `${player.character.name} facing ${player.facing}`, 
                class: 'character-image',
                style: style
            }, []),

            DOM.createElement('div', {
                class: 'player-name-overlay',
                style: 'position: absolute; bottom: -20px; left: 50%; transform: translateX(-50%); font-size: 10px; background: rgba(0,0,0,0.7); color: white; padding: 2px 4px; border-radius: 3px; white-space: nowrap;'
            }, [player.nickname])
        ])
    }

    // 🔧 NEW: Simple player sprite that uses the cell's flex centering
    createSimplePlayerSprite(player) {
        const info = this.getPlayerCharacterInfo(player);
        const spritePath = `./art-resources/characters-pngs/${info.sprite}-${info.facing}.png`;
        
        return DOM.createElement('div', {
            class: `simple-player-sprite player-${player.playerNumber || 1}`,
            'data-player-id': player.id,
            'data-character': info.characterName,
            'data-facing': info.facing,
            style: 'width: 36px; height: 36px; z-index: 10; position: relative;',
            key: `player-${player.id}` // Key for efficient DOM updates
        }, [
            DOM.createElement('img', {
                src: spritePath,
                alt: `${info.characterName} facing ${info.facing}`, 
                class: 'character-image',
                style: 'width: 100%; height: 100%; object-fit: contain;',
                onerror: function() {
                    // Fallback to default sprite if image fails to load
                    this.src = './art-resources/characters-pngs/melvis-down.png';
                }
            }, []),

            DOM.createElement('div', {
                class: 'player-name-overlay',
                style: 'position: absolute; bottom: -20px; left: 50%; transform: translateX(-50%); font-size: 10px; background: rgba(0,0,0,0.7); color: white; padding: 2px 4px; border-radius: 3px; white-space: nowrap;'
            }, [info.nickname])
        ]);
    }

    // 🔧 NEW: Animated player sprite with CSS transforms for smooth movement
    createAnimatedPlayerSprite(player) {
        const spritePath = `./art-resources/characters-pngs/${player.sprite}-${player.facing}.png`;
        
        // Get animated position if available, otherwise use static position
        const animatedPos = this.animationController.getPlayerPosition(player.id);
        const currentX = animatedPos ? animatedPos.x : player.x;
        const currentY = animatedPos ? animatedPos.y : player.y;
        
        // Simple and reliable positioning - place player directly in grid position
        const cellSize = 40; // Total cell size including border
        const gap = 2; // Gap between cells
        
        // Calculate exact position based on grid layout
        // Position player at the exact grid position using CSS Grid coordinates
        const gridX = currentX + 1; // CSS Grid is 1-indexed
        const gridY = currentY + 1; // CSS Grid is 1-indexed
        
        // Debug logging
        console.log(`🎯 POSITIONING: Player ${player.nickname} at grid (${currentX},${currentY}) → CSS Grid (${gridX},${gridY})`);
        
        const style = `
            position: absolute;
            width: ${cellSize}px;
            height: ${cellSize}px;
            grid-column: ${gridX};
            grid-row: ${gridY};
            display: flex;
            align-items: center;
            justify-content: center;
            z-index: 10;
        `;

        return DOM.createElement('div', {
            class: `animated-player-sprite player-${player.playerNumber}`,
            'data-player-id': player.id,
            'data-character': player.character,
            'data-facing': player.facing,
            style: style,
            key: `player-${player.id}` // Key for efficient DOM updates
        }, [
            DOM.createElement('img', {
                src: spritePath,
                alt: `${player.character.name} facing ${player.facing}`, 
                class: 'character-image',
                style: 'width: 100%; height: 100%; object-fit: contain;'
            }, []),

            DOM.createElement('div', {
                class: 'player-name-overlay',
                style: 'position: absolute; bottom: -20px; left: 50%; transform: translateX(-50%); font-size: 10px; background: rgba(0,0,0,0.7); color: white; padding: 2px 4px; border-radius: 3px; white-space: nowrap;'
            }, [player.nickname])
        ])
    }

    // Add this new method to your Map class (after createCharacterSprite method)
    renderCellContent(cellType, x, y) {
        const children = [];
        
        // Debug map updates
        if (cellType === 'empty' && this.lastCellType && this.lastCellType[`${x},${y}`] === 'block') {
            console.log('📦 BLOCK: Cell', x, y, 'changed from block to empty (destroyed!)');
            // Powerup spawning is now handled server-side
        }
        
        // Store cell type for comparison
        if (!this.lastCellType) this.lastCellType = {};
        this.lastCellType[`${x},${y}`] = cellType;
        
        // Base cell rendering
        switch(cellType) {
            case 'wall':
                children.push(DOM.createElement('div', { class: 'wall-sprite' }, []));
                break;
            case 'block':
                children.push(DOM.createElement('div', { class: 'block-sprite' }, []));
                break;
        }

        // Check for bombs
        if (this.bombController) {
            const bomb = this.bombController.getBombAt(x, y);
            if (bomb && !bomb.isExploded()) {
                children.push(DOM.createElement('div', {
                    style: 'position: absolute; top: 0; left: 0; width: 100%; height: 100%; display: flex; align-items: center; justify-content: center; font-size: 30px; z-index: 5; background: rgba(255,0,0,0.1);'
                }, ['💣']));
                
                console.log('💣 BOMB: Rendering bomb', bomb.id, 'at', x, y, 'by player', bomb.playerId);
            }

            // Check for explosions - ENHANCED
            if (this.bombController.isPositionInExplosion(x, y)) {
                children.push(DOM.createElement('div', {
                    class: 'explosion-effect',
                    style: `
                        position: absolute; 
                        top: 0; 
                        left: 0; 
                        width: 100%; 
                        height: 100%; 
                        display: flex; 
                        align-items: center; 
                        justify-content: center; 
                        font-size: 35px; 
                        z-index: 10; 
                        background: radial-gradient(circle, rgba(255,140,0,0.9) 0%, rgba(255,0,0,0.7) 50%, rgba(255,140,0,0.5) 100%);
                        animation: explosionPulse 0.8s ease-out;
                        border-radius: 50%;
                        box-shadow: 0 0 20px rgba(255,140,0,0.8);
                    `
                }, ['💥']));
            }
        }

        // Render power-up if present and not collected
        const state = this.gameState.getState();
        const powerUps = state.powerUps || [];
        powerUps.forEach(powerUp => {
            if (powerUp.x === x && powerUp.y === y && !powerUp.collected) {
                children.push(DOM.createElement('div', {
                    style: 'position: absolute; top: 0; left: 0; width: 100%; height: 100%; display: flex; align-items: center; justify-content: center; font-size: 28px; z-index: 6; animation: pulse 1s infinite;'
                }, [powerUp.emoji]));
            }
        });

        if (children.length === 0 && cellType === 'empty') {
            return null;
        }

        return DOM.createElement('div', { 
            class: `cell-content ${cellType}`,
            style: 'position: relative; width: 100%; height: 100%;'
        }, children);
    }

    // Add bomb rendering method:
    renderBomb(bomb) {
        const imageName = bomb.getStageImageName();
        if (!imageName) return null; // Bomb has exploded
        
        return DOM.createElement('img', {
            src: `art-resources/bomb-png/${imageName}`,
            style: 'position: absolute; top: 0; left: 0; width: 100%; height: 100%; z-index: 5;',
            alt: 'Bomb',
            class: 'bomb-sprite'
        });
    }

    // Add explosion rendering method:
    renderExplosion() {
        return DOM.createElement('img', {
            src: 'art-resources/bomb-png/explosion.png', 
            style: 'position: absolute; top: 0; left: 0; width: 100%; height: 100%; z-index: 10;',
            alt: 'Explosion',
            class: 'explosion-sprite'
        });
    }

    // Render the map
    render() {
        const state = this.gameState.getState();
        this.players = Array.isArray(state.players) ? state.players : [];
        
        // Filter out any invalid player objects
        this.players = this.players.filter(player => 
            player && 
            typeof player === 'object' && 
            player.id && 
            player.nickname
        );
        
        console.log('🗺️ MAP: Rendering with validated players:', this.players.map(p => ({ 
            name: p.nickname || 'Unknown', 
            character: p.character?.name || p.sprite || 'Unknown', 
            position: `(${p.x || 0},${p.y || 0})`, 
            facing: p.facing || 'down',
            lives: p.lives || 0
        })));
        
        // Handle map loading and updates
        if (!this.mapGrid || this.mapGrid !== state.mapGrid) {
            if (state.mapGrid) {
                console.log('🗺️ MAP: Updating map grid (blocks may have been destroyed)');
                this.mapGrid = state.mapGrid;
            } else if (window.gameData && window.gameData.mapGrid) {
                console.log('🗺️ MAP: Using server-provided map from window.gameData');
                this.mapGrid = window.gameData.mapGrid;
                this.gameState.setState({ mapGrid: this.mapGrid });
            } else if (!this.waitingForServerMap) {
                console.log('🗺️ MAP: Generating fallback map');
                this.mapGrid = this.generateMap();
            } else {
                console.log('🗺️ MAP: Waiting for server map...');
                return this.renderLoadingMap();
            }
        }
        
        if (!this.mapGrid) {
            return this.renderLoadingMap();
        }
        
        // Start animation controller if not running
        if (!this.animationController.isRunning) {
            this.animationController.start();
        }
        
        return DOM.createElement('div', { class: 'game-screen' }, [
            // Game header
            DOM.createElement('div', { class: 'game-header' }, [
                DOM.createElement('h1', {}, ['💣 BOMBERMAN DOM 💣']),
                DOM.createElement('div', { class: 'game-info' }, [
                    `Players: ${this.players.length}/4`,
                    DOM.createElement('div', { class: 'game-controls-hint' }, [
                        'Press T to chat • Arrow keys to move • Space to bomb'
                    ])
                ])
            ]),
            
            // Game content container
            DOM.createElement('div', { class: 'game-content' }, [
                // Game map
                DOM.createElement('div', { class: 'game-map', style: 'position: relative;' }, [
                    // Static map cells with players placed directly in them
                    ...this.mapGrid.map((row, y) => 
                        DOM.createElement('div', { class: 'map-row' }, 
                            row.map((cell, x) => {
                                // Find player at this position (using animated position if available)
                                const playerAtPosition = this.players.find(p => {
                                    const animatedPos = this.animationController.getPlayerPosition(p.id);
                                    const currentX = animatedPos ? Math.round(animatedPos.x) : p.x;
                                    const currentY = animatedPos ? Math.round(animatedPos.y) : p.y;
                                    return currentX === x && currentY === y;
                                });
                                
                                return DOM.createElement('div', { 
                                    class: `map-cell ${cell} ${playerAtPosition ? 'has-player' : ''}`,
                                    'data-x': x,
                                    'data-y': y,
                                    style: 'position: relative; display: flex; align-items: center; justify-content: center;'
                                }, [
                                    // Render cell content (walls, blocks)
                                    !playerAtPosition ? this.renderCellContent(cell, x, y) : null,
                                    // Render player if present (will be centered by flex)
                                    playerAtPosition ? this.createSimplePlayerSprite(playerAtPosition) : null
                                ].filter(Boolean));
                            })
                        )
                    )
                ]),
                
                // Side panel with player list
                DOM.createElement('div', { class: 'game-sidebar' }, [
                    DOM.createElement('div', { class: 'players-list' }, [
                        DOM.createElement('h3', {}, ['Players:']),
                        ...this.players.map(player => {
                            const info = this.getPlayerCharacterInfo(player);
                            
                            return DOM.createElement('div', { 
                                class: `player-info player-${player.playerNumber || 1}`,
                                style: `border-left: 4px solid var(--player-${player.playerNumber || 1}-color, #ccc); padding-left: 8px; margin: 4px 0;`
                            }, [
                                DOM.createElement('div', { class: 'player-main-info' }, [
                                    `👤 ${info.nickname} (${info.characterName})`
                                ]),
                                DOM.createElement('div', { class: 'player-details' }, [
                                    DOM.createElement('div', {
                                        style: 'display: flex; justify-content: space-between; align-items: center; padding: 5px 0;'
                                    }, [
                                        DOM.createElement('span', {}, [`Position: (${info.x},${info.y}) | Facing: ${info.facing}`]),
                                        DOM.createElement('div', {
                                            style: 'display: flex; align-items: center;'
                                        }, [
                                            DOM.createElement('span', { 
                                                style: `
                                                    margin-right: 10px; 
                                                    font-weight: bold;
                                                    color: ${info.lives <= 1 ? '#ff4444' : info.lives <= 2 ? '#ffaa44' : '#44ff44'};
                                                `,
                                                // Force re-render key based on lives and timestamp
                                                key: `lives-${player.id}-${info.lives}-${player.lastDamageTime || 0}`
                                            }, [`Lives: ${info.lives}`]),
                                            ...this.renderPlayerLivesIndicator(player),
                                            info.isEliminated ? DOM.createElement('span', {
                                                style: 'color: #ff4444; font-weight: bold; margin-left: 10px;'
                                            }, ['💀 ELIMINATED']) : null
                                        ].filter(Boolean))
                                    ])
                                ])
                            ]);
                        })
                    ])
                ])
            ]),
            
            // Chat component (overlay)
            this.chat.render()
        ]);
    }

    // 🆕 ADD THIS METHOD - Loading screen while waiting for server map
    renderLoadingMap() {
        return DOM.createElement('div', { class: 'game-screen' }, [
            DOM.createElement('div', { class: 'game-header' }, [
                DOM.createElement('h1', {}, ['💣 BOMBERMAN DOM 💣']),
                DOM.createElement('div', { class: 'game-info' }, [
                    'Loading game map...'
                ])
            ]),
            DOM.createElement('div', { class: 'loading-map' }, [
                DOM.createElement('div', { class: 'loading-message' }, [
                    '🗺️ Synchronizing map with server...'
                ]),
                DOM.createElement('div', { class: 'loading-spinner' }, ['⏳'])
            ])
        ]);
    }
    
    // Cleanup when component is destroyed - 🔧 FIXED: Use framework cleanup
    destroy() {
        if (this.movementController) {
            this.movementController.destroy();
        }
        
        if (this.animationController) {
            this.animationController.destroy();
        }

        if (this.bombController) {
            this.bombController.destroy();
        }
        
        // 🔧 FIX: Clean up framework event handlers properly
        DOM.off(document, 'keydown');
        console.log('🔧 MAP: Framework unified keyboard handler cleaned up');
        
        console.log('🗑️ MAP: Map component destroyed');
    }

    /**
     * Handle player damage events with immediate UI updates
     */
    handlePlayerDamage(data) {
        console.log('💥 MAP: Processing player damage:', data);
        console.log('💥 MAP: Affected players details:', data.affectedPlayers);
        
        const state = this.gameState.getState();
        console.log('💥 MAP: Current player states before damage:', state.players.map(p => `${p.nickname}: ${p.lives} lives`));
        
        // Use window.Map to explicitly reference the built-in Map constructor
        const damageMap = new window.Map();
        data.affectedPlayers.forEach(dp => {
            damageMap.set(dp.playerId, dp);
            console.log(`💔 Damage data for ${dp.nickname}: lives ${dp.livesRemaining}, eliminated: ${dp.isEliminated}`);
        });
        
        const updatedPlayers = state.players.map(player => {
            const damagedPlayer = damageMap.get(player.id);
            if (damagedPlayer) {
                console.log(`💔 Updating ${player.nickname}: ${player.lives} -> ${damagedPlayer.livesRemaining} lives`);
                
                // Update player state with immediate life change
                const updatedPlayer = {
                    ...player,
                    lives: damagedPlayer.livesRemaining,
                    isEliminated: damagedPlayer.isEliminated,
                    // Add timestamp to force UI updates
                    lastDamageTime: Date.now()
                };

                // If not eliminated, respawn at starting position
                if (!damagedPlayer.isEliminated && damagedPlayer.livesRemaining > 0) {
                    const playerIndex = player.playerNumber - 1;
                    const cornerPosition = [
                        {x: 1, y: 1}, // Top-left
                        {x: 13, y: 1}, // Top-right  
                        {x: 1, y: 11}, // Bottom-left
                        {x: 13, y: 11} // Bottom-right
                    ][playerIndex];
                    
                    if (cornerPosition) {
                        updatedPlayer.x = cornerPosition.x;
                        updatedPlayer.y = cornerPosition.y;
                        console.log(`🔄 Respawning ${player.nickname} at (${updatedPlayer.x}, ${updatedPlayer.y})`);
                    }
                } else if (damagedPlayer.isEliminated || damagedPlayer.livesRemaining <= 0) {
                    // Move eliminated player off map
                    updatedPlayer.x = -1;
                    updatedPlayer.y = -1;
                    updatedPlayer.isEliminated = true;
                    console.log(`💀 Eliminating ${player.nickname}`);
                }
                
                return updatedPlayer;
            }
            return player;
        });

        // IMMEDIATE state update - this should trigger re-render
        console.log('💥 MAP: Setting new player states immediately:', updatedPlayers.map(p => `${p.nickname}: ${p.lives} lives, eliminated: ${p.isEliminated}`));
        
        this.gameState.setState({
            ...state,
            players: updatedPlayers,
            // Preserve existing powerUps to prevent them from disappearing
            powerUps: state.powerUps || []
        });

        // Show damage effects and messages
        this.showPlayerDamageEffects(data.affectedPlayers);
        
        // CRITICAL: Force immediate UI updates
        this.triggerReRender();
        
        // Additional renders to ensure the UI catches up
        setTimeout(() => {
            this.triggerReRender();
        }, 10);
        
        setTimeout(() => {
            this.triggerReRender();
        }, 100);
    }

    /**
     * Handle game end events
     */
    handleGameEnd(data) {
        console.log('🏆 MAP: Handling game end', data);
        
        // Update game state
        const state = this.gameState.getState();
        this.gameState.setState({
            ...state,
            gamePhase: 'finished',
            winner: data.winner
        });

        // Show game end screen
        this.showGameEndScreen(data);
    }

    /**
     * Show player damage effects
     */
    showPlayerDamageEffects(affectedPlayers) {
        affectedPlayers.forEach(player => {
            // Show damage message
            this.showDamageMessage(player);
            
            // Show elimination message if player is eliminated
            if (player.isEliminated) {
                setTimeout(() => {
                    this.showEliminationMessage(player);
                }, 500); // Delay elimination message slightly
            }
        });
    }

    /**
     * Show damage message - using native DOM for reliability
     */
    showDamageMessage(player) {
        const range = document.createRange();
        const fragment = range.createContextualFragment('<div></div>');
        const message = fragment.firstElementChild;
        message.style.cssText = `
            position: fixed;
            top: 15%;
            left: 50%;
            transform: translateX(-50%);
            background: linear-gradient(135deg, #ff4444, #cc0000);
            color: white;
            padding: 15px 25px;
            border-radius: 8px;
            font-size: 20px;
            font-weight: bold;
            z-index: 1000;
            text-align: center;
            box-shadow: 0 4px 12px rgba(0,0,0,0.4);
            border: 2px solid rgba(255,255,255,0.3);
            animation: slideDown 0.3s ease-out;
        `;
        message.textContent = `💔 ${player.nickname} lost a life! Lives: ${player.livesRemaining}`;

        document.body.appendChild(message);

        // Remove message after 2.5 seconds
        setTimeout(() => {
            if (message.parentNode) {
                message.style.animation = 'fadeOut 0.3s ease-out';
                setTimeout(() => {
                    if (message.parentNode) {
                        message.parentNode.removeChild(message);
                    }
                }, 300);
            }
        }, 2500);
    }

    /**
     * Show elimination message - using native DOM for reliability
     */
    showEliminationMessage(player) {
        const range = document.createRange();
        const fragment = range.createContextualFragment('<div></div>');
        const message = fragment.firstElementChild;
        message.style.cssText = `
            position: fixed;
            top: 50%;
            left: 50%;
            transform: translate(-50%, -50%);
            background: linear-gradient(135deg, #8B0000, #4B0000);
            color: white;
            padding: 30px 40px;
            border-radius: 15px;
            font-size: 32px;
            font-weight: bold;
            z-index: 2000;
            text-align: center;
            border: 4px solid #ff4444;
            box-shadow: 0 8px 20px rgba(0,0,0,0.6);
            animation: bounceIn 0.6s ease-out;
        `;
        message.textContent = `💀 ${player.nickname} has been eliminated!`;

        document.body.appendChild(message);

        // Remove message after 3 seconds
        setTimeout(() => {
            if (message.parentNode) {
                message.style.animation = 'fadeOut 0.5s ease-out';
                setTimeout(() => {
                    if (message.parentNode) {
                        message.parentNode.removeChild(message);
                    }
                }, 500);
            }
        }, 3000);
    }

    /**
     * Show game end screen
     */
    showGameEndScreen(data) {
        const winner = data.winner;
        const messageText = winner 
            ? `🏆 ${winner.nickname} Wins!`
            : '💀 No Winner - All Players Eliminated!';

        // Use custom DOM framework for the game end screen
        const range1 = document.createRange();
        const fragment1 = range1.createContextualFragment('<div></div>');
        const gameEndScreen = fragment1.firstElementChild;
        gameEndScreen.style.cssText = `
            position: fixed;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            background: linear-gradient(135deg, rgba(0,0,0,0.9), rgba(20,20,50,0.9));
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            color: white;
            font-weight: bold;
            z-index: 3000;
            backdrop-filter: blur(5px);
            animation: fadeIn 0.8s ease-in;
        `;

        // Create message element
        const range2 = document.createRange();
        const fragment2 = range2.createContextualFragment('<div></div>');
        const messageElement = fragment2.firstElementChild;
        messageElement.style.cssText = `
            font-size: 56px;
            margin-bottom: 30px;
            text-align: center;
            text-shadow: 3px 3px 6px rgba(0,0,0,0.7);
            color: ${winner ? '#FFD700' : '#FF6B6B'};
        `;
        messageElement.textContent = messageText;

        // Create subtitle
        const range3 = document.createRange();
        const fragment3 = range3.createContextualFragment('<div></div>');
        const subtitleElement = fragment3.firstElementChild;
        subtitleElement.style.cssText = `
            font-size: 24px;
            margin-bottom: 30px;
            text-align: center;
            color: #CCCCCC;
        `;
        subtitleElement.textContent = winner ? 'Congratulations!' : 'Better luck next time!';

        // Create button
        const range4 = document.createRange();
        const fragment4 = range4.createContextualFragment('<button></button>');
        const buttonElement = fragment4.firstElementChild;
        buttonElement.style.cssText = `
            padding: 15px 30px;
            font-size: 20px;
            background: linear-gradient(135deg, #007bff, #0056b3);
            color: white;
            border: none;
            border-radius: 10px;
            cursor: pointer;
            box-shadow: 0 4px 12px rgba(0,0,0,0.3);
            transition: all 0.3s ease;
            font-weight: bold;
        `;
        buttonElement.textContent = 'Return to Lobby';
        
        // Add hover effects using custom event handling
        DOM.on(buttonElement, 'mouseenter', () => {
            buttonElement.style.background = 'linear-gradient(135deg, #0056b3, #004494)';
            buttonElement.style.transform = 'scale(1.05)';
        });
        DOM.on(buttonElement, 'mouseleave', () => {
            buttonElement.style.background = 'linear-gradient(135deg, #007bff, #0056b3)';
            buttonElement.style.transform = 'scale(1)';
        });
        
        buttonElement.onclick = () => {
            window.location.reload();
        };

        // Append all elements
        gameEndScreen.appendChild(messageElement);
        gameEndScreen.appendChild(subtitleElement);
        gameEndScreen.appendChild(buttonElement);

        // Add to body
        document.body.appendChild(gameEndScreen);

        console.log('🎉 Game end screen displayed successfully');
    }

    /**
     * Render player info panel showing lives
     */
    renderPlayerInfoPanel() {
        const state = this.gameState.getState();
        const players = state.players || [];
        
        if (players.length === 0) return null;

        const playerInfos = players.map(player => {
            const livesDisplay = '❤️'.repeat(Math.max(0, player.lives)) + 
                               '💔'.repeat(Math.max(0, 3 - player.lives));
            
            const statusClass = player.isEliminated ? 'eliminated' : 'alive';
            
            return DOM.createElement('div', {
                class: `player-info ${statusClass}`,
                style: `
                    display: flex;
                    align-items: center;
                    justify-content: space-between;
                    padding: 8px 12px;
                    margin: 4px 0;
                    background: ${player.isEliminated ? 'rgba(139,0,0,0.3)' : 'rgba(0,0,0,0.7)'};
                    border-radius: 6px;
                    color: white;
                    font-size: 14px;
                `
            }, [
                DOM.createElement('span', {}, [`👤 ${player.nickname}`]),
                DOM.createElement('span', {}, [livesDisplay]),
                DOM.createElement('span', {
                    style: 'font-size: 12px; opacity: 0.8;'
                }, [player.isEliminated ? 'ELIMINATED' : `(${player.x},${player.y})`])
            ]);
        });

        return DOM.createElement('div', {
            class: 'player-info-panel',
            style: `
                position: fixed;
                top: 10px;
                right: 10px;
                background: rgba(0,0,0,0.8);
                padding: 15px;
                border-radius: 10px;
                min-width: 250px;
                z-index: 100;
                backdrop-filter: blur(5px);
            `
        }, [
            DOM.createElement('h4', {
                style: 'color: white; margin: 0 0 10px 0; text-align: center;'
            }, ['Players']),
            ...playerInfos
        ]);
    }

    // Add this method to create a visual lives display:

    renderPlayerLivesIndicator(player) {
        const info = this.getPlayerCharacterInfo(player);
        const hearts = [];
        for (let i = 0; i < 3; i++) {
            const isAlive = i < info.lives;
            const heartStyle = isAlive 
                ? 'color: #ff4444; font-size: 16px; margin-right: 2px; text-shadow: 0 0 4px #ff4444;'
                : 'color: #333333; font-size: 16px; margin-right: 2px; opacity: 0.3;';
            
            hearts.push(DOM.createElement('span', {
                style: heartStyle,
                // Force re-render key
                key: `heart-${player.id}-${i}-${info.lives}-${player.lastDamageTime || 0}`
            }, [isAlive ? '❤️' : '🖤']));
        }
        return hearts;
    }

    // Method to safely get player character info
    getPlayerCharacterInfo(player) {
        // Handle missing or incomplete player data
        const character = player.character || {};
        const characterName = character.name || player.sprite || 'default';
        const sprite = player.sprite || 'melvis';
        const facing = player.facing || 'down';
        const nickname = player.nickname || 'Unknown Player';
        const lives = typeof player.lives === 'number' ? player.lives : 3;
        const x = typeof player.x === 'number' ? player.x : 0;
        const y = typeof player.y === 'number' ? player.y : 0;
        const isEliminated = Boolean(player.isEliminated);
        
        return {
            character,
            characterName,
            sprite,
            facing,
            nickname,
            lives,
            x,
            y,
            isEliminated
        };
    }

    /**
     * Handle powerup spawned from server
     */
    handlePowerupSpawned(data) {
        const { powerup } = data;
        console.log('⚡ MAP: Adding powerup to game state:', powerup);
        
        const state = this.gameState.getState();
        const updatedPowerups = [...(state.powerUps || []), {
            id: powerup.id,
            type: powerup.type,
            x: powerup.x,
            y: powerup.y,
            collected: powerup.collected,
            emoji: this.getPowerupEmoji(powerup.type)
        }];
        
        this.gameState.setState({
            ...state,
            powerUps: updatedPowerups
        });
        
        // Trigger re-render
        this.triggerReRender();
    }

    /**
     * Handle powerup collected from server
     */
    handlePowerupCollected(data) {
        const { powerupId } = data;
        console.log('⚡ MAP: Marking powerup as collected:', powerupId);
        
        const state = this.gameState.getState();
        const updatedPowerups = (state.powerUps || []).map(powerup => 
            powerup.id === powerupId ? { ...powerup, collected: true } : powerup
        );
        
        this.gameState.setState({
            ...state,
            powerUps: updatedPowerups
        });
        
        // Trigger re-render
        this.triggerReRender();
    }

    /**
     * Handle player powerup stats update from server
     */
    handlePlayerPowerupUpdate(data) {
        const { playerId, speed, maxBombs, flameRange } = data;
        console.log('⚡ MAP: Updating player powerup stats:', data);
        
        const state = this.gameState.getState();
        const updatedPlayers = state.players.map(player => {
            if (player.id === playerId) {
                return {
                    ...player,
                    speed: speed,
                    maxBombs: maxBombs,
                    flameRange: flameRange
                };
            }
            return player;
        });
        
        this.gameState.setState({
            ...state,
            players: updatedPlayers
        });
    }

    /**
     * Get powerup emoji by type
     */
    getPowerupEmoji(type) {
        const emojis = {
            'bomb': '💣',
            'flame': '🔥',
            'speed': '⚡'
        };
        return emojis[type] || '❓';
    }
}
