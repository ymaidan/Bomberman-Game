export const POWERUP_TYPES = {
    BOMB: 'bomb',
    FLAME: 'flame',
    SPEED: 'speed',
};

export const POWERUP_EMOJIS = {
    bomb: '💣',
    flame: '🔥',
    speed: '⚡',
};

export default class PowerUp {
    constructor(type, x, y) {
        this.type = type;
        this.x = x;
        this.y = y;
        this.collected = false;
        this.emoji = POWERUP_EMOJIS[type];
        this.spawnTime = Date.now();
        // For animation effects
        this.pulseFrame = 0;
    }

    // Mark as collected
    collect(player) {
        this.collected = true;
        // Apply effect to player
        switch (this.type) {
            case POWERUP_TYPES.BOMB:
                player.maxBombs = Math.min(player.maxBombs + 1, player.maxBombsLimit || 10);
                break;
            case POWERUP_TYPES.FLAME:
                player.flameRange = Math.min(player.flameRange + 1, player.flameRangeLimit || 10);
                break;
            case POWERUP_TYPES.SPEED:
                player.speed = Math.min(player.speed + 1, player.speedLimit || 10);
                break;
        }
    }
}