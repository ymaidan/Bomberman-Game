// NetworkManager.js
// Manages socket connection & events
import MessageProtocol from './MessageProtocol.js';

export default class NetworkManager {
    constructor() {
        this.socket = null;
        this.protocol = new MessageProtocol();
        this.messageTypes = this.protocol.MESSAGE_TYPES;
        this.eventHandlers = new Map();
        this.isConnected = false;
        this.roomId = null;
        this.playerId = null;
    }

    // Connect to the server http://localhost:3000/ / http://10.1.204.227:3000/
    connect(serverUrl = 'http://localhost:3000/') {
        return new Promise((resolve, reject) => {
            try {
                this.socket = io(serverUrl);
                
                this.socket.on('connect', () => {
                    this.isConnected = true;
                    this.playerId = this.socket.id;
                    console.log('Connected to server:', this.playerId);
                    resolve();
                });

                this.socket.on('disconnect', () => {
                    this.isConnected = false;
                    console.log('Disconnected from server');
                });

                this.socket.on('connect_error', (error) => {
                    console.error('Connection error:', error);
                    reject(error);
                });

                // Setup message handlers
                this.setupMessageHandlers();

            } catch (error) {
                reject(error);
            }
        });
    }

    // Setup all socket message handlers
    setupMessageHandlers() {
        // Room events
        this.socket.on(this.messageTypes.ROOM_JOINED, (data) => {
            this.roomId = data.roomId;
            this.emit('roomJoined', data);
        });

        this.socket.on(this.messageTypes.PLAYER_JOINED, (data) => {
            this.emit('playerJoined', data);
        });

        this.socket.on(this.messageTypes.PLAYER_LEFT, (data) => {
            this.emit('playerLeft', data);
        });

        this.socket.on(this.messageTypes.ROOM_LEFT, (data) => {
            this.roomId = null;
            this.emit('roomLeft', data);
        });

        this.socket.on(this.messageTypes.GAME_START_TIMER, (data) => {
            this.emit('gameStartTimer', data);
        });

        // Add player ready handler
        this.socket.on(this.messageTypes.PLAYER_READY, (data) => {
            this.emit('playerReady', data);
        });

        this.socket.on(this.messageTypes.GAME_START, (data) => {
            this.emit('gameStart', data);
        });

        this.socket.on(this.messageTypes.ERROR, (data) => {
            console.error('Server error:', data);
            this.emit('error', data);
        });

        // Add timer expiration handler
        this.socket.on(this.messageTypes.TIMER_EXPIRED, (data) => {
            this.emit('timerExpired', data);
        });




        // { chat event handlers 🤡}

        // on chat message received, emit 'chatMessage' event
        this.socket.on(this.messageTypes.CHAT_MESSAGE, (data) => {
            console.log('📥 Received chat message:', data)
            this.emit('chatMessage', data)
        })


        this.socket.on(this.messageTypes.CHAT_HISTORY, (data) => {
            console.log('📜 Received chat history:', data)
            this.emit('chatHistory', data)
        })

        this.socket.on(this.messageTypes.CHAT_ERROR, (data) => {
            console.error('❌ Chat error:', data)
            this.emit('chatError', data)
        })

        // Player movement events
        this.socket.on(this.messageTypes.PLAYER_MOVE, (data) => {
            console.log('🎮 Received player movement:', data)
            this.emit('playerMove', data)
        })

        // Add these new event handlers in the setupGameEventHandlers method
        this.socket.on(this.messageTypes.PLAYER_DAMAGED, (data) => {
            console.log('💥 Received player damage:', data);
            this.emit('playerDamaged', data);
        });

        // Handle game end events
        this.socket.on(this.messageTypes.GAME_END, (data) => {
            console.log('🏁 Game ended:', data);
            this.emit('gameEnd', data);
        });

        // Powerup events
        this.socket.on('POWERUP_SPAWNED', (data) => {
            console.log('⚡ Powerup spawned:', data);
            this.emit('powerupSpawned', data);
        });

        this.socket.on('POWERUP_COLLECTED', (data) => {
            console.log('⚡ Powerup collected:', data);
            this.emit('powerupCollected', data);
        });

        this.socket.on('PLAYER_POWERUP_UPDATE', (data) => {
            console.log('⚡ Player powerup stats updated:', data);
            this.emit('playerPowerupUpdate', data);
        });
    }

    // Join a room with nickname
    joinRoom(nickname, roomId = null) {
        console.log('🔗 NetworkManager joinRoom called with:', { nickname, roomId, connected: this.isConnected });
        
        if (!this.isConnected) {
            console.error('❌ Not connected to server when trying to join room');
            throw new Error('Not connected to server');
        }

        console.log('📤 Emitting JOIN_ROOM message:', { nickname, roomId });
        this.socket.emit(this.messageTypes.JOIN_ROOM, {
            nickname: nickname,
            roomId: roomId
        });
        console.log('✅ JOIN_ROOM message sent');
    }

    // Leave current room
    leaveRoom() {
        if (!this.isConnected || !this.roomId) return;
        
        this.socket.emit(this.messageTypes.LEAVE_ROOM);
        this.roomId = null;
    }

    // Mark player as ready/unready with toggle support
    playerReady(isReady = true) {
        if (!this.isConnected || !this.roomId) return;
        
        console.log('📤 Sending PLAYER_READY with state:', isReady);
        this.socket.emit(this.messageTypes.PLAYER_READY, {
            isReady: isReady
        });
    }




    // Send chat message

    sendChatMessage(message) {
        console.log('📤 NETWORK: sendChatMessage called with:', message);
        console.log('📤 NETWORK: isConnected:', this.isConnected);
        console.log('📤 NETWORK: roomId:', this.roomId);
        console.log('📤 NETWORK: socket exists:', !!this.socket);
        
        if (!this.isConnected || !this.roomId) {
            console.error('❌ NETWORK: Not connected or no room joined');
            console.error('❌ NETWORK: isConnected:', this.isConnected);
            console.error('❌ NETWORK: roomId:', this.roomId);
            return false;
        }

        // Validate message
        if (!message || message.trim().length === 0) {
            console.error('❌ NETWORK: Empty message cannot be sent');
            return false;
        }

        console.log('📤 NETWORK: Emitting CHAT_MESSAGE event...');
        console.log('📤 NETWORK: Message type:', this.messageTypes.CHAT_MESSAGE);
        console.log('📤 NETWORK: Message data:', {
            message: message.trim(),
            roomId: this.roomId,
        });

        try {
            this.socket.emit(this.messageTypes.CHAT_MESSAGE, {
                message: message.trim(),
                roomId: this.roomId,
            });
            
            console.log('✅ NETWORK: CHAT_MESSAGE event emitted successfully');
            return true;
            
        } catch (error) {
            console.error('💥 NETWORK: Error emitting chat message:', error);
            return false;
        }
    }









    // Generic event handler system
    on(event, handler) {
        if (!this.eventHandlers.has(event)) {
            this.eventHandlers.set(event, []);
        }
        this.eventHandlers.get(event).push(handler);
    }

    // Remove event handler
    off(event, handler) {
        if (!this.eventHandlers.has(event)) return;
        
        const handlers = this.eventHandlers.get(event);
        const index = handlers.indexOf(handler);
        if (index > -1) {
            handlers.splice(index, 1);
        }
    }

    // Emit event to handlers
    emit(event, data) {
        if (!this.eventHandlers.has(event)) return;
        
        this.eventHandlers.get(event).forEach(handler => {
            try {
                handler(data);
            } catch (error) {
                console.error(`Error in ${event} handler:`, error);
            }
        });
    }

    // Disconnect from server
    disconnect() {
        if (this.socket) {
            this.socket.disconnect();
            this.socket = null;
            this.isConnected = false;
            this.roomId = null;
            this.playerId = null;
        }
    }
} 