import { Store } from '../../art-resources/framework/index.js';

export default class GameState {
    constructor() {
        this.store = new Store({
            gamePhase: 'lobby',
            players: [],
            bombs: [],
            powerUps: [],
            map: null,
            fps: 0,
            frameTime: 0,
            gameData: null
        });
    }
    
    // Add missing methods for Task 13
    getState() {
        return this.store.getState();
    }
    
    subscribe(callback) {
        return this.store.subscribe(callback);
    }
    
    addPlayer(player) {
        const currentPlayers = this.getState().players;
        const updatedPlayers = [...currentPlayers, player];
        this.store.setState({ players: updatedPlayers });
    }
    
    setGamePhase(phase) {
        this.store.setState({ gamePhase: phase });
    }
    
    // Add the missing setState method
    setState(newState) {
        this.store.setState(newState);
    }
} 