import { render } from './framework/core/render.js';
import { createState } from './framework/core/state.js';

// Initialize game state
const gameState = createState({
    // Add initial game state here
});

// Initial render
render(document.getElementById('app'), gameState);
