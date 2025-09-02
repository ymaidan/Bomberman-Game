// Map.js
// Map & grid generation
import { DOM } from '../../framework/index.js';
import Chat from '../ui/Chat.js';
import MovementController from './MovementController.js';
import AnimationController from '../ui/AnimationController.js';
import BombController from './BombController.js';

export default class Map {
    constructor(gameState, networkManager) {
        this.gameState = gameState;
        this.networkManager = networkManager;
        this.players = [];
        this.mapGrid = null;
        this.waitingForServerMap = true;
        
        console.log('🗺️ MAP: Initializing Map component');
        console.log('🗺️ MAP: GameState provided:', !!gameState);
        console.log('🗺️ MAP: NetworkManager provided:', !!networkManager);
        
        // Initialize animation controller first
        this.animationController = new AnimationController();
        // 🔧 REMOVE: Don't override speed, use default 150ms
        // this.animationController.setAnimationSpeed(8);
        console.log('🎬 MAP: Animation controller initialized');
        
        // Initialize chat component with animation controller reference
        this.chat = new Chat(this.networkManager, this.animationController);
        console.log('🗺️ MAP: Chat component initialized with animation controller');
        
        // Initialize bomb controller
        this.bombController = new BombController(this.networkManager, this.gameState);
        console.log('💣 MAP: Bomb controller initialized');
        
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
        const spritePath = `./art-resources/characters-pngs/${player.sprite}-${player.facing}.png`;
        
        return DOM.createElement('div', {
            class: `simple-player-sprite player-${player.playerNumber}`,
            'data-player-id': player.id,
            'data-character': player.character,
            'data-facing': player.facing,
            style: 'width: 36px; height: 36px; z-index: 10; position: relative;',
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

            // Check for explosions
            if (this.bombController.isPositionInExplosion(x, y)) {
                children.push(DOM.createElement('div', {
                    style: 'position: absolute; top: 0; left: 0; width: 100%; height: 100%; display: flex; align-items: center; justify-content: center; font-size: 30px; z-index: 10; background: rgba(255,140,0,0.8);'
                }, ['💥']));
                
                console.log('💥 EXPLOSION: Rendering explosion at', x, y);
            }
        }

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
        this.players = state.players || [];
        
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
        
        console.log('🗺️ MAP: Rendering with players:', this.players.map(p => ({ 
            name: p.nickname, 
            character: p.character, 
            position: `(${p.x},${p.y})`, 
            facing: p.facing 
        })));
        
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
                        ...this.players.map(player => 
                            DOM.createElement('div', { 
                                class: `player-info player-${player.playerNumber}`,
                                style: `border-left: 4px solid var(--player-${player.playerNumber}-color, #ccc); padding-left: 8px; margin: 4px 0;`
                            }, [
                                DOM.createElement('div', { class: 'player-main-info' }, [
                                    `👤 ${player.nickname} (${player.character.name})`
                                ]),
                                DOM.createElement('div', { class: 'player-details' }, [
                                    `Position: (${player.x},${player.y}) | Facing: ${player.facing} | Lives: ${player.lives}`
                                ])
                            ])
                        )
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
}
