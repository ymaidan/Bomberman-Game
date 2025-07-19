import { DOM } from './framework/index.js';
import GameState from './src/game/GameState.js';
import Lobby from './src/ui/Lobby.js';
import Map from './src/game/Map.js';

const gameState = new GameState();

// Create components
const lobby = new Lobby(gameState);
const map = new Map(gameState);

// Set up lobby update callback
lobby.onUpdate = () => {
    renderCurrentView();
};

// Function to render based on game phase
function renderCurrentView() {
    const state = gameState.getState();
    console.log('🎯 MAIN: Rendering view for game phase:', state.gamePhase);
    
    let currentComponent;
    
    if (state.gamePhase === 'playing') {
        console.log('🗺️ MAIN: Rendering MAP view');
        currentComponent = map;
    } else {
        console.log('🏠 MAIN: Rendering LOBBY view');
        currentComponent = lobby;
    }
    
    DOM.render(currentComponent.render(), document.getElementById('app'));
}

// Initial render
renderCurrentView();

// Subscribe to game state changes for automatic re-rendering
gameState.subscribe((state) => {
    console.log('🔄 MAIN: Game state changed:', state.gamePhase);
    renderCurrentView();
});
