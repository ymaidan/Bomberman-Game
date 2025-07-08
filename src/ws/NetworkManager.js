// NetworkManager.js
// Manages socket connection & events

export default class NetworkManager {
    constructor(url) {
        this.socket = new WebSocket(url);
        // Add event listeners
    }
    // Add network methods here
} 