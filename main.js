import { DOM } from './framework/index.js';
import GameState from './src/game/GameState.js';
import Lobby from './src/ui/Lobby.js';

const gameState = new GameState();

// Create lobby with update callback
const lobby = new Lobby(gameState);
lobby.onUpdate = () => {
    DOM.render(lobby.render(), document.getElementById('app'));
};

// Initial render
DOM.render(lobby.render(), document.getElementById('app'));

// Subscribe to game state changes for automatic re-rendering
gameState.subscribe((state) => {
    DOM.render(lobby.render(), document.getElementById('app'));
});
