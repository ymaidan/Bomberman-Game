import { DOM } from './framework/index.js';
import GameState from './src/game/GameState.js';
import Lobby from './src/ui/Lobby.js';
import Map from './src/game/Map.js';

const gameState = new GameState();
const lobby = new Lobby(gameState);

let currentPhase = 'lobby';
let renderCount = 0;
let map = null; // Initialize as null

// 🆕 EXPOSE GLOBALS
window.currentPhase = currentPhase;
window.renderCount = renderCount;

window.currentPhase = 'lobby';  // Add this line

function renderCurrentView() {
    renderCount++;
    console.log(`🎯 MAIN: Render #${renderCount} for phase:`, currentPhase);
    
    let currentComponent;
    if (currentPhase === 'playing') {
        console.log('🗺️ MAIN: Rendering MAP view');
        
        // Initialize map with network manager if not already done
        if (!map) {
            map = new Map(gameState, lobby.networkManager);
        }
        
        // Set game data when transitioning to playing
        if (window.gameData) {
            console.log('🗺️ MAIN: Processing gameData:', window.gameData);
            console.log('🗺️ MAIN: MapGrid present:', !!window.gameData.mapGrid);
            
            gameState.setState({
                gamePhase: 'playing',
                players: window.gameData.players || [],
                mapGrid: window.gameData.mapGrid,
                gameData: window.gameData
            });
        }
        
        currentComponent = map;
    } else {
        console.log('🏠 MAIN: Rendering LOBBY view');
        currentComponent = lobby;
    }
    
    DOM.render(currentComponent.render(), document.getElementById('app'));
}

// Simple phase change function
window.changePhase = (newPhase) => {
    console.log('�� MAIN: Phase change requested:', currentPhase, '→', newPhase);
    currentPhase = newPhase;
    window.currentPhase = currentPhase; // Keep global updated
    renderCurrentView();
};

// Lobby only triggers renders, no gameState involvement
lobby.onUpdate = () => {
    if (currentPhase === 'lobby') {
        renderCurrentView();
    }
};

// Initial render
renderCurrentView();
