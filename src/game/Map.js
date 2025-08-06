// Map.js
// Map & grid generation
import { DOM } from '../../framework/index.js';
import Chat from '../ui/Chat.js';

export default class Map {
    constructor(gameState, networkManager) {
        this.gameState = gameState;
        this.networkManager = networkManager;
        this.players = [];
        this.mapGrid = null;
        this.waitingForServerMap = true;
        
        // Initialize chat component
        this.chat = new Chat(this.networkManager);
        
        // Setup keyboard shortcuts
        this.setupKeyboardShortcuts();
    }
    
    // Setup keyboard shortcuts for chat
    setupKeyboardShortcuts() {
        document.addEventListener('keydown', (e) => {
            // Toggle chat with 'T' key (when not typing)
            if (e.key.toLowerCase() === 't' && !this.isTypingInInput()) {
                e.preventDefault();
                this.chat.toggleChat();
            }
            
            // Close chat with 'Escape' key
            if (e.key === 'Escape' && this.chat.isVisible) {
                e.preventDefault();
                this.chat.toggleChat();
            }
        });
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



    // character sprite element
    createCharacterSprite(player) {
        const spritePath = `./art-resources/characters-pngs/${player.sprite}-${player.facing}.png`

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
                style: 'width: 100%; height: 100%; object-fit: contain;'
            }, []),

            DOM.createElement('div', {
                class: 'player-name-overlay',
                style: 'position: absolute; bottom: -20px; left: 50%; transform: translateX(-50%); font-size: 10px; background: rgba(0,0,0,0.7); color: white; padding: 2px 4px; border-radius: 3px; white-space: nowrap;'
            }, [player.nickname])
        ])

    }

    // Add this new method to your Map class (after createCharacterSprite method)
    renderCellContent(cellType) {
        switch(cellType) {
            case 'wall':
                // No emoji - pure CSS brick design
                return DOM.createElement('div', { class: 'wall-sprite' }, []);
            case 'block':
                // No emoji - pure CSS design  
                return DOM.createElement('div', { class: 'block-sprite' }, []);
            case 'empty':
                return null; // Empty green space
            default:
                return null;
        }
    }




    // Render the map
    render() {
        const state = this.gameState.getState();
        this.players = state.players || [];
        
        // Handle map loading
        if (!this.mapGrid) {
            if (window.gameData && window.gameData.mapGrid) {
                console.log('🗺️ CLIENT: Using server-provided map from window.gameData');
                this.mapGrid = window.gameData.mapGrid;
                this.waitingForServerMap = false;
                this.gameState.setState({ mapGrid: this.mapGrid });
            } else if (state.mapGrid) {
                console.log('🗺️ CLIENT: Using mapGrid from gameState');
                this.mapGrid = state.mapGrid;
                this.waitingForServerMap = false;
            } else if (!this.waitingForServerMap) {
                console.log('🗺️ CLIENT: Generating fallback map');
                this.mapGrid = this.generateMap();
            } else {
                console.log('🗺️ CLIENT: Waiting for server map...');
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
                DOM.createElement('div', { class: 'game-map' }, 
                    this.mapGrid.map((row, y) => 
                        DOM.createElement('div', { class: 'map-row' }, 
                            row.map((cell, x) => {
                                const playerAtPosition = this.players.find(p => p.x === x && p.y === y);
                                
                                return DOM.createElement('div', { 
                                    class: `map-cell ${cell} ${playerAtPosition ? 'has-player' : ''}`,
                                    'data-x': x,
                                    'data-y': y,
                                    style: 'position: relative;'
                                }, [
                                    playerAtPosition ? 
                                        this.createCharacterSprite(playerAtPosition) :
                                        this.renderCellContent(cell)
                                ]);
                            })
                        )
                    )
                ),
                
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
}
