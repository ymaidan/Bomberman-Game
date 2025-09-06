// Player.js
// Player class
// Not useed until now but could be useful for managing player state
export default class Player {
    constructor({ id, nickname, sprite, facing, x, y } = {}) {
        this.id = id || '';
        this.nickname = nickname || '';
        this.sprite = sprite || 'melvis';
        this.facing = facing || 'down';
        this.x = typeof x === 'number' ? x : 1;
        this.y = typeof y === 'number' ? y : 1;
        this.lives = 3;
        this.isEliminated = false;

        // Power-up properties
        this.maxBombs = 1;
        this.flameRange = 1;
        this.speed = 1;
    }
    // Add player methods here
}