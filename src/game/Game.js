// Game.js
// Main Game controller class

import Store from '../../art-resources/framework/core/state.js';
import Player from './Player.js';
import Map from './Map.js';
import Bomb from './Bomb.js';

export default class Game {
    constructor() {
        this.store = new Store({
            gameState: 'waiting',
            players: [],
            bombs: [],
            powerUps: [], // Track all power-ups for multiplayer sync
            map: null
        });
        
        // Full implementation will be added in later tasks
    }
} 