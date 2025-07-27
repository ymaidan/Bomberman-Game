import { DOM } from './art-resources/framework/index.js';
import GameState from './src/game/GameState.js';
import Lobby from './src/ui/Lobby.js';
import Map from './src/game/Map.js';

const gameState = new GameState();
const lobby = new Lobby(gameState);
const map = new Map(gameState);

let currentPhase = 'lobby';
let renderCount = 0;

function renderCurrentView() {
    renderCount++;
    console.log(`🎯 MAIN: Render #${renderCount} for phase:`, currentPhase);
    
    let currentComponent;
    if (currentPhase === 'playing') {
        console.log('🗺️ MAIN: Rendering MAP view');
        
        // Set game data when transitioning to playing
        if (window.gameData) {
            console.log('🗺️ MAIN: Processing gameData:', window.gameData);
            console.log('🗺️ MAIN: MapGrid present:', !!window.gameData.mapGrid);
            
            gameState.setState({
                gamePhase: 'playing',
                players: window.gameData.players || [],
                mapGrid: window.gameData.mapGrid,  // 🔧 STORE MAP DIRECTLY
                gameData: window.gameData
            });
            
            // 🔧 DON'T clear immediately - let Map component access it first
            // Map component will clear it after using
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
    if (newPhase !== currentPhase) {  // Only change if different
        console.log('🔄 MAIN: Phase change:', currentPhase, '→', newPhase);
        currentPhase = newPhase;
        renderCurrentView();
    }
};

// Lobby only triggers renders, no gameState involvement
lobby.onUpdate = () => {
    // Only render if we're still in lobby phase
    if (currentPhase === 'lobby') {
        renderCurrentView();
    }
};

// Initial render
renderCurrentView();
