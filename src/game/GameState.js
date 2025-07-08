import { Store } from '../../framework/index.js';

export default class GameState {
    constructor() {
        this.store = new Store({
            gamePhase: 'lobby',
            players: [],
            bombs: [],
            powerUps: [],
            map: null,
            fps: 0,
            frameTime: 0
        });
    }
    
    // Methods will be added in later tasks
} 