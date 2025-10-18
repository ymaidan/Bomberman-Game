import { DOM } from './src/framework/index.js';
import GameState from './src/game/GameState.js';
import Lobby from './src/ui/lobby/Lobby.js';
import Map from './src/game/Map.js';
import NotFound from './src/ui/NotFound.js';
const gameState = new GameState();
const lobby = new Lobby(gameState);
let notFound = null;

let currentPhase = 'lobby';
let renderCount = 0;
let map = null; // Initialize as null
let gameDataInitialized = false; // Track if we've already set initial game data

// EXPOSE GLOBALS
window.currentPhase = currentPhase;
window.renderCount = renderCount;

function renderCurrentView() {
    renderCount++;

    let currentComponent;
    if (currentPhase === '404') {
        // Initialize 404 page if not already done
        if (!notFound) {
            notFound = new NotFound();
            // Set up update callback to trigger re-renders (for countdown)
            notFound.onUpdate = () => {
                if (currentPhase === '404') {
                    renderCurrentView();
                }
            };
        }
        currentComponent = notFound;
    } else if (currentPhase === 'playing') {
        // Initialize map with network manager if not already done
        if (!map) {
            map = new Map(gameState, lobby.networkManager);

            // Set up map update callback to trigger re-renders
            map.onUpdate = () => {
                if (currentPhase === 'playing') {
                    renderCurrentView();
                }
            };
        }

        // Set game data when transitioning to playing (only once)
        if (window.gameData && !gameDataInitialized) {

            gameState.setState({
                gamePhase: 'playing',
                players: window.gameData.players || [],
                mapGrid: window.gameData.mapGrid,
                gameData: window.gameData
            });

            gameDataInitialized = true;
        }

        currentComponent = map;
    } else {
        currentComponent = lobby;
    }

    DOM.render(currentComponent.render(), document.getElementById('app'));
}

// Simple phase change function
window.changePhase = (newPhase) => {
    // Clean up previous phase components
    if (currentPhase === '404' && notFound) {
        notFound.destroy();
        notFound = null;
    }

    currentPhase = newPhase;
    window.currentPhase = currentPhase; // Keep global updated

    // Reset game data initialization flag when changing phases
    if (newPhase === 'lobby') {
        gameDataInitialized = false;
    }

    renderCurrentView();
};

// Lobby only triggers renders, no gameState involvement
lobby.onUpdate = () => {
    if (currentPhase === 'lobby') {
        renderCurrentView();
    }
};

// Monitor URL changes for 404 handling
window.addEventListener('popstate', () => {
    const path = window.location.pathname;
    // Check if the path is invalid (not root)
    if (path !== '/' && currentPhase !== 'playing') {
        window.changePhase('404');
    }
});

// Check URL on initial load
if (window.location.pathname !== '/' && currentPhase !== 'playing') {
    window.changePhase('404');
} else {
    // Initial render
    renderCurrentView();
}
