// Bomb.js
// Client-side Bomb class that syncs with server

export default class Bomb {
    constructor(bombData) {
        this.id = bombData.id || `bomb_${Date.now()}_${Math.random()}`;
        this.x = bombData.x;
        this.y = bombData.y;
        this.playerId = bombData.playerId;
        this.range = bombData.range || 1; // Explosion range (can be increased by power-ups)
        this.timer = 3000; // 3 seconds
        this.startTime = Date.now();
        this.isActive = true;
        this.exploded = false;
    }

    isExploded() {
        return this.exploded || (Date.now() - this.startTime >= this.timer);
    }

    // Calculate explosion pattern in cross shape (+ pattern)
    getExplosionCells(mapGrid) {
        if (!mapGrid) return [{ x: this.x, y: this.y }];
        
        const explosionCells = [];
        const directions = [
            { dx: 0, dy: -1, name: 'up' },    // Up
            { dx: 0, dy: 1, name: 'down' },   // Down  
            { dx: -1, dy: 0, name: 'left' },  // Left
            { dx: 1, dy: 0, name: 'right' }   // Right
        ];

        // Add center explosion
        explosionCells.push({ 
            x: this.x, 
            y: this.y, 
            type: 'center',
            destroysBlock: false 
        });

        // Calculate explosion in each direction
        for (const dir of directions) {
            for (let i = 1; i <= this.range; i++) {
                const x = this.x + (dir.dx * i);
                const y = this.y + (dir.dy * i);

                // Check bounds
                if (x < 0 || x >= mapGrid[0].length || y < 0 || y >= mapGrid.length) {
                    break; // Stop this direction
                }

                const cellType = mapGrid[y][x];

                if (cellType === 'wall') {
                    // Walls completely stop explosions
                    break;
                } else if (cellType === 'block') {
                    // Blocks stop explosions BUT get destroyed
                    explosionCells.push({ 
                        x, 
                        y, 
                        type: 'end', 
                        direction: dir.name,
                        destroysBlock: true 
                    });
                    break; // Stop explosion after hitting block
                } else {
                    // Empty space - explosion continues
                    const type = (i === this.range) ? 'end' : 'line';
                    explosionCells.push({ 
                        x, 
                        y, 
                        type: type, 
                        direction: dir.name,
                        destroysBlock: false 
                    });
                }
            }
        }

        return explosionCells;
    }
} 