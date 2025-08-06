import { DOM, Store } from '../../framework/index.js';

export default class Chat {
    constructor(networkManager) {
        this.networkManager = networkManager;
        this.isVisible = false;
        this.isMinimized = false;
        
        // Chat store for messages and state
        this.chatStore = new Store({
            messages: [],
            isTyping: false,
            currentMessage: '',
            unreadCount: 0
        });
        
        // Player colors for message identification
        this.playerColors = {
            1: '#FF6B6B', // Red
            2: '#4ECDC4', // Teal
            3: '#45B7D1', // Blue
            4: '#FFA07A'  // Orange
        };
        
        // Bad words filter (basic moderation)
        this.badWords = ['badword1', 'badword2', 'spam']; // Add more as needed
        
        // Setup chat event handlers
        this.setupChatHandlers();
        
        // Auto-scroll flag
        this.shouldAutoScroll = true;
    }
    
    // Setup WebSocket chat handlers
    setupChatHandlers() {
        this.networkManager.on('chatMessage', (data) => {
            this.addMessage(data);
            
            // Increment unread count if chat is minimized
            if (this.isMinimized) {
                const currentState = this.chatStore.getState();
                this.chatStore.setState({
                    unreadCount: currentState.unreadCount + 1
                });
            }
        });
        
        this.networkManager.on('chatHistory', (data) => {
            this.chatStore.setState({
                messages: data.messages || []
            });
        });
        
        this.networkManager.on('chatError', (data) => {
            this.addSystemMessage(`Chat Error: ${data.message}`, 'error');
        });
        
        // Add handlers to NetworkManager
        this.networkManager.on('roomJoined', () => {
            this.addSystemMessage('You joined the room. Say hello!', 'system');
        });
        
        this.networkManager.on('playerJoined', (data) => {
            this.addSystemMessage(`${data.player.nickname} joined the room`, 'join');
        });
        
        this.networkManager.on('playerLeft', (data) => {
            this.addSystemMessage(`${data.nickname} left the room`, 'leave');
        });
        
        this.networkManager.on('gameStart', () => {
            this.addSystemMessage('🚀 Game started! Good luck!', 'game');
        });
    }
    
    // Add message to chat
    addMessage(messageData) {
        const currentMessages = this.chatStore.getState().messages;
        const newMessage = {
            id: `msg_${Date.now()}_${Math.random()}`,
            playerId: messageData.playerId,
            playerNumber: messageData.playerNumber,
            nickname: messageData.nickname,
            message: messageData.message,
            timestamp: messageData.timestamp,
            type: messageData.type || 'player'
        };
        
        this.chatStore.setState({
            messages: [...currentMessages, newMessage]
        });
        
        // Auto-scroll to bottom
        setTimeout(() => this.scrollToBottom(), 50);
    }
    
    // Add system messages
    addSystemMessage(message, type = 'system') {
        const systemMessage = {
            id: `sys_${Date.now()}_${Math.random()}`,
            playerId: 'system',
            playerNumber: 0,
            nickname: 'System',
            message: message,
            timestamp: Date.now(),
            type: type
        };
        
        const currentMessages = this.chatStore.getState().messages;
        this.chatStore.setState({
            messages: [...currentMessages, systemMessage]
        });
        
        setTimeout(() => this.scrollToBottom(), 50);
    }
    
    // Filter bad words (basic moderation)
    filterMessage(message) {
        let filteredMessage = message;
        this.badWords.forEach(badWord => {
            const regex = new RegExp(badWord, 'gi');
            filteredMessage = filteredMessage.replace(regex, '*'.repeat(badWord.length));
        });
        return filteredMessage;
    }
    
    // Send chat message
    sendMessage() {
        const currentState = this.chatStore.getState();
        const message = currentState.currentMessage.trim();
        
        if (!message || !this.networkManager.isConnected || !this.networkManager.roomId) {
            return;
        }
        
        // Check message length
        if (message.length > 200) {
            this.addSystemMessage('Message too long (max 200 characters)', 'error');
            return;
        }
        
        // Filter bad words
        const filteredMessage = this.filterMessage(message);
        
        // Send to server
        this.networkManager.socket.emit(this.networkManager.messageTypes.CHAT_MESSAGE, {
            message: filteredMessage,
            roomId: this.networkManager.roomId
        });
        
        // Clear input
        this.chatStore.setState({
            currentMessage: '',
            isTyping: false
        });
    }
    
    // Toggle chat visibility
    toggleChat() {
        this.isVisible = !this.isVisible;
        
        if (this.isVisible && this.isMinimized) {
            this.isMinimized = false;
            this.chatStore.setState({ unreadCount: 0 });
        }
        
        // Focus input when opening
        if (this.isVisible) {
            setTimeout(() => {
                const input = document.querySelector('.chat-input');
                if (input) input.focus();
            }, 100);
        }
    }
    
    // Minimize/maximize chat
    toggleMinimize() {
        this.isMinimized = !this.isMinimized;
        
        if (!this.isMinimized) {
            this.chatStore.setState({ unreadCount: 0 });
            setTimeout(() => this.scrollToBottom(), 100);
        }
    }
    
    // Auto-scroll to bottom
    scrollToBottom() {
        if (!this.shouldAutoScroll) return;
        
        const messagesContainer = document.querySelector('.chat-messages');
        if (messagesContainer) {
            messagesContainer.scrollTop = messagesContainer.scrollHeight;
        }
    }
    
    // Check if user is near bottom (for auto-scroll)
    checkScrollPosition() {
        const messagesContainer = document.querySelector('.chat-messages');
        if (messagesContainer) {
            const isNearBottom = messagesContainer.scrollTop + messagesContainer.clientHeight >= 
                                messagesContainer.scrollHeight - 50;
            this.shouldAutoScroll = isNearBottom;
        }
    }
    
    // Handle key events
    handleKeyPress(event) {
        if (event.key === 'Enter' && !event.shiftKey) {
            event.preventDefault();
            this.sendMessage();
        } else if (event.key === 'Escape') {
            this.toggleChat();
        }
    }
    
    // Format timestamp
    formatTime(timestamp) {
        const date = new Date(timestamp);
        return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    }
    
    // Get player color
    getPlayerColor(playerNumber) {
        return this.playerColors[playerNumber] || '#888888';
    }
    
    // Render individual message
    renderMessage(message) {
        const isSystem = message.type !== 'player';
        const playerColor = this.getPlayerColor(message.playerNumber);
        
        if (isSystem) {
            return DOM.createElement('div', {
                class: `chat-message system-message ${message.type}`,
                key: message.id
            }, [
                DOM.createElement('div', { class: 'message-content' }, [
                    DOM.createElement('span', { class: 'message-time' }, [
                        this.formatTime(message.timestamp)
                    ]),
                    DOM.createElement('span', { class: 'system-text' }, [message.message])
                ])
            ]);
        }
        
        return DOM.createElement('div', {
            class: `chat-message player-message`,
            key: message.id
        }, [
            DOM.createElement('div', { class: 'message-header' }, [
                DOM.createElement('span', { 
                    class: 'player-name',
                    style: `color: ${playerColor}; font-weight: bold;`
                }, [message.nickname]),
                DOM.createElement('span', { class: 'message-time' }, [
                    this.formatTime(message.timestamp)
                ])
            ]),
            DOM.createElement('div', { class: 'message-text' }, [message.message])
        ]);
    }
    
    // Render chat input
    renderChatInput() {
        const currentState = this.chatStore.getState();
        
        return DOM.createElement('div', { class: 'chat-input-container' }, [
            DOM.createElement('input', {
                type: 'text',
                class: 'chat-input',
                placeholder: 'Type your message...',
                value: currentState.currentMessage,
                maxlength: '200',
                oninput: (e) => {
                    this.chatStore.setState({
                        currentMessage: e.target.value,
                        isTyping: e.target.value.length > 0
                    });
                },
                onkeydown: (e) => this.handleKeyPress(e)
            }),
            DOM.createElement('button', {
                class: 'chat-send-btn',
                onclick: () => this.sendMessage(),
                disabled: !currentState.currentMessage.trim()
            }, ['📤'])
        ]);
    }
    
    // Render chat toggle button
    renderChatToggle() {
        const unreadCount = this.chatStore.getState().unreadCount;
        
        return DOM.createElement('button', {
            class: `chat-toggle-btn ${this.isVisible ? 'active' : ''}`,
            onclick: () => this.toggleChat(),
            title: 'Toggle Chat (Press T)'
        }, [
            '💬',
            unreadCount > 0 ? DOM.createElement('span', { class: 'unread-badge' }, [
                unreadCount > 99 ? '99+' : unreadCount.toString()
            ]) : null
        ].filter(Boolean));
    }
    
    // Main render method
    render() {
        if (!this.isVisible) {
            return DOM.createElement('div', { class: 'chat-container hidden' }, [
                this.renderChatToggle()
            ]);
        }
        
        const currentState = this.chatStore.getState();
        
        return DOM.createElement('div', { 
            class: `chat-container ${this.isMinimized ? 'minimized' : 'expanded'}` 
        }, [
            // Chat header
            DOM.createElement('div', { class: 'chat-header' }, [
                DOM.createElement('div', { class: 'chat-title' }, ['💬 Chat']),
                DOM.createElement('div', { class: 'chat-controls' }, [
                    DOM.createElement('button', {
                        class: 'chat-minimize-btn',
                        onclick: () => this.toggleMinimize(),
                        title: this.isMinimized ? 'Expand Chat' : 'Minimize Chat'
                    }, [this.isMinimized ? '📤' : '📥']),
                    DOM.createElement('button', {
                        class: 'chat-close-btn',
                        onclick: () => this.toggleChat(),
                        title: 'Close Chat'
                    }, ['❌'])
                ])
            ]),
            
            // Chat messages (only show when not minimized)
            !this.isMinimized ? DOM.createElement('div', { 
                class: 'chat-messages',
                onscroll: () => this.checkScrollPosition()
            }, [
                ...currentState.messages.map(message => this.renderMessage(message)),
                
                // Show typing indicator if needed
                currentState.isTyping ? DOM.createElement('div', { class: 'typing-indicator' }, [
                    'You are typing...'
                ]) : null
            ].filter(Boolean)) : null,
            
            // Chat input (only show when not minimized)
            !this.isMinimized ? this.renderChatInput() : null,
            
            // Show unread count when minimized
            this.isMinimized && currentState.unreadCount > 0 ? DOM.createElement('div', { 
                class: 'minimized-unread' 
            }, [
                `${currentState.unreadCount} new message${currentState.unreadCount > 1 ? 's' : ''}`
            ]) : null
        ].filter(Boolean));
    }
}