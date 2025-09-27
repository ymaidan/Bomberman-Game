// PowerUp.js
// PowerUp class

// PowerUp Types
export const POWERUP_TYPES = {
    BOMB: 'bomb',
    FLAME: 'flame',
    SPEED: 'speed',
};

// Emoji/visuals for each type
export const POWERUP_EMOJIS = {
    bomb: '💣',
    flame: '🔥',
    speed: '⚡',
};

export default class PowerUp {
    constructor(type, x, y) {
        this.type = type; // bomb, flame, speed
        this.x = x;
        this.y = y;
        this.collected = false;
        this.emoji = POWERUP_EMOJIS[type];
        // For animation effects
        this.pulseFrame = 0;
    }

    // Render power-up (example, to be used in your rendering system)
    // render(ctx, tileSize) {
    //     if (this.collected) return;
    //     ctx.save();
    //     // Pulsing effect
    //     const scale = 1 + 0.1 * Math.sin(this.pulseFrame / 5);
    //     ctx.translate(this.x * tileSize + tileSize / 2, this.y * tileSize + tileSize / 2);
    //     ctx.scale(scale, scale);
    //     ctx.font = `${tileSize}px Arial`;
    //     ctx.textAlign = 'center';
    //     ctx.textBaseline = 'middle';
    //     ctx.globalAlpha = 0.85;
    //     ctx.fillText(this.emoji, 0, 0);
    //     ctx.restore();
    //     this.pulseFrame++;
    // }

    // Check if player is on this power-up
    // isCollectedBy(player) {
    //     return !this.collected && player.x === this.x && player.y === this.y;
    // }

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