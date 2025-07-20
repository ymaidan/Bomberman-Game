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

    // Render the map
    render() {
        const state = this.gameState.getState();
        this.players = state.players || [];
        
        console.log('🗺️ MAP: Rendering with players:', this.players);
        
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
                            // Check if there's a player at this position
                            const playerAtPosition = this.players.find(p => p.x === x && p.y === y);
                            
                            return DOM.createElement('div', { 
                                class: `map-cell ${cell} ${playerAtPosition ? 'has-player' : ''}`,
                                'data-x': x,
                                'data-y': y
                            }, [
                                // Show player if present, otherwise show cell content
                                playerAtPosition ? 
                                    DOM.createElement('div', { class: 'player-sprite' }, ['👤']) :
                                    cell === 'wall' ? '🧱' : ''
                            ]);
                        })
                    )
                )
            ),
            
            // Player list
            DOM.createElement('div', { class: 'players-list' }, [
                DOM.createElement('h3', {}, ['Players:']),
                ...this.players.map(player => 
                    DOM.createElement('div', { class: 'player-info' }, [
                        `👤 ${player.nikname || player.nickname} - Position: (${player.x},${player.y}) - Lives: 3`
                    ])
                )
            ])
        ]);
    }
} 