// Map.js
// Map & grid generation
import { DOM } from '../../art-resources/framework/index.js';

export default class Map {
    constructor(gameState) {
        this.gameState = gameState;
        this.players = [];
        this.mapGrid = this.generateMap();
    }

    // Generate basic map grid
    generateMap() {
        const rows = 13;
        const cols = 15;
        const grid = [];
        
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
        
        // Clear corner spawn points
        grid[1][1] = 'empty';
        grid[1][cols-2] = 'empty';
        grid[rows-2][1] = 'empty';
        grid[rows-2][cols-2] = 'empty';
        
        return grid;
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




    // Render the map
    render() {
        const state = this.gameState.getState();
        this.players = state.players || [];
        
       console.log('🗺️ MAP: Rendering with players:', this.players.map(p => ({ 
            name: p.nickname, 
            character: p.character, 
            position: `(${p.x},${p.y})`, 
            facing: p.facing 
        })))
        
        return DOM.createElement('div', { class: 'game-screen' }, [
            DOM.createElement('div', { class: 'game-header' }, [
                DOM.createElement('h1', {}, ['💣 BOMBERMAN DOM 💣']),
                DOM.createElement('div', { class: 'game-info' }, [
                    `Players: ${this.players.length}/4`
                ])
            ]),
            
            // Render the game map WITH players
            DOM.createElement('div', { class: 'game-map' }, 
                this.mapGrid.map((row, y) => 
                    DOM.createElement('div', { class: 'map-row' }, 
                        row.map((cell, x) => {
                            const playerAtPosition = this.players.find(p => p.x === x && p.y === y);
                            
                            return DOM.createElement('div', { 
                                class: `map-cell ${cell} ${playerAtPosition ? 'has-player' : ''}`,
                                'data-x': x,
                                'data-y': y,
                                style: 'position: relative;' // For absolute positioning of player names
                            }, [
                                // Show character sprite if player present, otherwise show cell content
                                playerAtPosition ? 
                                    this.createCharacterSprite(playerAtPosition) :
                                    cell === 'wall' ? 
                                        DOM.createElement('div', { class: 'wall-sprite' }, ['🧱']) : 
                                        null
                            ])
                        })
                    )
                )
            ),
            
            // Player list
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
        ]);
    }
} 