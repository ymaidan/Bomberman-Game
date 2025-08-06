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

    // Connect to the server http://localhost:3000/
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
        if (!this.isConnected || !this.roomId) {
            console.error('❌ 3mo samy ... Not connected or no room joined')
            return false
        }

        // Validate message
        if (!message || message.trim().length === 0) {
            console.error('❌ Yoo .. You cannot send an empty message')
            return false
        }

        console.log('📤 Sending chat message:', message)

        this.socket.emit(this.messageTypes.CHAT_MESSAGE, {
            message: message.trim(), // Trim whitespace
            roomId: this.roomId,
        })
        
        return true
        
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