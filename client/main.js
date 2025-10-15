import { DOM } from './src/framework/index.js';
import GameState from './src/game/GameState.js';
import Lobby from './src/ui/lobby/Lobby.js';
import Map from './src/game/Map.js';

const gameState = new GameState();
const lobby = new Lobby(gameState);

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
    if (currentPhase === 'playing') {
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

// Initial render
renderCurrentView();
