import { DOM, Store } from '../framework/index.js';

export default class Chat {
    constructor(networkManager, animationController = null) {
        this.networkManager = networkManager;
        this.animationController = animationController; // Reference to animation controller
        this.isVisible = false;  // Start hidden by default
        this.isMinimized = false;
        this.lastMessageCount = 0; // Track message count
        this.messageCheckInterval = null; // For polling

        // Chat store using your framework
        this.chatStore = new Store({
            messages: [],
            currentMessage: '',
            unreadCount: 0
        });

        // Add STORE LISTENER for automatic re-rendering
        this.chatStore.subscribe((newState, oldState) => {

            // Only re-render if messages actually changed
            if (oldState.messages?.length !== newState.messages?.length) {
                this.forceRerender();
            }
        });

        // Setup chat event handlers
        this.setupChatHandlers();

        // Auto-scroll flag
        this.shouldAutoScroll = true;

        // Setup keyboard shortcuts
        this.setupKeyboardShortcuts();

        // START MESSAGE POLLING for real-time updates
        this.startMessagePolling();
    }

    // Setup keyboard shortcuts
    setupKeyboardShortcuts() {
        DOM.on(document, 'keydown', (e) => {
            // Toggle chat with 'T' key (when not typing in input)
            if (e.key.toLowerCase() === 't' && !this.isTypingInInput()) {
                e.preventDefault();
                this.toggleChat();
            }

            // Close chat with 'Escape' key
            if (e.key === 'Escape' && this.isVisible) {
                e.preventDefault();
                this.toggleChat();
            }
        });
    }

    // Check if user is currently typing in an input field
    isTypingInInput() {
        const activeElement = document.activeElement;
        return activeElement && (
            activeElement.tagName === 'INPUT' ||
            activeElement.tagName === 'TEXTAREA' ||
            activeElement.contentEditable === 'true'
        );
    }

    // Setup WebSocket chat handlers
    setupChatHandlers() {
        // Check if networkManager is available
        if (!this.networkManager || !this.networkManager.on) {
            console.warn('🔧 CHAT: NetworkManager not available or missing methods');
            return;
        }

        this.networkManager.on('chatMessage', (data) => {
            // Add message to store
            const currentMessages = this.chatStore.getState().messages;
            const newMessage = {
                id: `msg_${Date.now()}_${Math.random()}`,
                playerId: data.playerId,
                playerNumber: data.playerNumber,
                nickname: data.nickname,
                message: data.message,
                timestamp: data.timestamp,
                type: data.type || 'player'
            };

            // Update store with new message and handle unread count
            const shouldIncrementUnread = !this.isVisible || this.isMinimized;
            this.chatStore.setState({
                messages: [...currentMessages, newMessage],
                unreadCount: shouldIncrementUnread ? this.chatStore.getState().unreadCount + 1 : this.chatStore.getState().unreadCount
            });

            // Force immediate re-render
            setTimeout(() => {
                this.forceRerender();
                this.scrollToBottom();
            }, 10);
        });

        this.networkManager.on('chatHistory', (data) => {
            this.chatStore.setState({
                messages: data.messages || []
            });
            this.forceRerender();
        });

        this.networkManager.on('chatError', (data) => {
            console.error('❌ CHAT: Server error:', data);
            this.addSystemMessage(`Chat Error: ${data.message}`, 'error');
        });

        // System message handlers
        this.networkManager.on('roomJoined', (data) => {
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

        // Auto-scroll to bottom after adding message
        setTimeout(() => {
            this.scrollToBottom();
        }, 50);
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

        setTimeout(() => {
            this.scrollToBottom();
        }, 50);
    }

    // Send chat message
    sendMessage() {
        const currentState = this.chatStore.getState();
        const message = currentState.currentMessage ? currentState.currentMessage.trim() : '';

        if (!message || message.length === 0) {
            return;
        }

        // Check message length
        if (message.length > 200) {
            this.addSystemMessage('Message too long (max 200 characters)', 'error');
            return;
        }

        try {
            // Use NetworkManager's sendChatMessage
            const success = this.networkManager.sendChatMessage(message);

            if (success) {
                // Clear input and force re-render
                this.chatStore.setState({
                    currentMessage: ''
                });
                this.forceRerender();
            } else {
                console.log('❌ CHAT: NetworkManager failed to send message');
                this.addSystemMessage('Failed to send message', 'error');
            }

        } catch (error) {
            console.error('💥 CHAT: Error sending message:', error);
            this.addSystemMessage('Failed to send message: ' + error.message, 'error');
        }
    }

    sendMessageDirect(message) {

        if (!message || message.length === 0) {
            return;
        }

        if (!this.networkManager.isConnected) {
            console.log('❌ CHAT: Not connected to server');
            this.addSystemMessage('Not connected to server', 'error');
            return;
        }

        if (!this.networkManager.roomId) {
            console.log('❌ CHAT: Not in a room');
            this.addSystemMessage('You are not in a room', 'error');
            return;
        }

        // Check message length
        if (message.length > 200) {
            this.addSystemMessage('Message too long (max 200 characters)', 'error');
            return;
        }

        try {
            // Use NetworkManager's sendChatMessage method
            const success = this.networkManager.sendChatMessage(message);

            if (!success) {
                console.log('❌ CHAT: NetworkManager failed to send message');
                this.addSystemMessage('Failed to send message', 'error');
            }

        } catch (error) {
            console.error('💥 CHAT: Error sending message:', error);
            this.addSystemMessage('Failed to send message: ' + error.message, 'error');
        }
    }

    // Toggle to clear unread count when opening
    toggleChat() {
        this.isVisible = !this.isVisible;

        // Clear unread count when opening chat
        if (this.isVisible) {
            this.chatStore.setState({ unreadCount: 0 });

            if (this.isMinimized) {
                this.isMinimized = false;
            }
        }

        // Force re-render of the main app
        this.forceRerender();

        // Focus input when opening
        if (this.isVisible) {
            setTimeout(() => {
                const input = document.querySelector('.chat-input');
                if (input) {
                    input.focus();
                }
            }, 100);
        }
    }

    // Toggle minimize
    toggleMinimize() {
        this.isMinimized = !this.isMinimized;

        if (!this.isMinimized) {
            this.chatStore.setState({ unreadCount: 0 });
            setTimeout(() => this.scrollToBottom(), 100);
        }

        this.forceRerender();
    }

    // Force re-render of main app
    forceRerender() {
        // Trigger main app rerender by calling changePhase with current phase
        if (window.changePhase && window.currentPhase) {
            window.changePhase(window.currentPhase);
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
        const colors = {
            1: '#FF6B6B', // Red
            2: '#4ECDC4', // Teal
            3: '#45B7D1', // Blue
            4: '#FFA07A'  // Orange
        };
        return colors[playerNumber] || '#888888';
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
                DOM.createElement('span', { class: 'message-time' }, [
                    this.formatTime(message.timestamp)
                ]),
                DOM.createElement('span', { class: 'system-text' }, [' ' + message.message])
            ]);
        }

        return DOM.createElement('div', {
            class: 'chat-message player-message',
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

    // Basic chat input
    renderChatInput() {
        const currentState = this.chatStore.getState();

        return DOM.createElement('div', { class: 'chat-input-container' }, [
            DOM.createElement('input', {
                type: 'text',
                class: 'chat-input',
                placeholder: 'Type message and press Enter...',
                maxlength: '200',
                value: currentState.currentMessage || '',
                oninput: (e) => {
                    this.chatStore.setState({
                        currentMessage: e.target.value
                    });
                },
                onkeypress: (e) => {
                    if (e.key === 'Enter') {
                        e.preventDefault();
                        const message = e.target.value.trim();
                        if (message) {
                            this.sendMessageDirect(message);
                            e.target.value = '';
                            this.chatStore.setState({
                                currentMessage: ''
                            });
                        }
                    }
                },
                onfocus: (e) => {
                    if (this.animationController) {
                        this.animationController.setHoveringChat(true);
                    }
                },
                onblur: (e) => {
                    if (this.animationController) {
                        this.animationController.setHoveringChat(false);
                    }
                }
            }),
            DOM.createElement('button', {
                class: 'chat-send-btn',
                onclick: () => {
                    const currentState = this.chatStore.getState();
                    const message = currentState.currentMessage ? currentState.currentMessage.trim() : '';
                    if (message) {
                        this.sendMessageDirect(message);
                        this.chatStore.setState({
                            currentMessage: ''
                        });
                    }
                }
            }, ['Send'])
        ]);
    }

    // Render chat toggle button
    renderChatToggle() {
        const unreadCount = this.chatStore.getState().unreadCount;

        return DOM.createElement('button', {
            class: `chat-toggle-btn ${unreadCount > 0 ? 'has-unread' : ''}`,
            onclick: () => this.toggleChat(),
            onmouseover: () => this.handleChatMouseOver(),
            onmouseout: () => this.handleChatMouseOut(),
            title: unreadCount > 0 ? `${unreadCount} new message${unreadCount > 1 ? 's' : ''} - Press T to open chat` : 'Open Chat (Press T)'
        }, [
            '💬',
            unreadCount > 0 ? DOM.createElement('span', { class: 'unread-badge' }, [
                unreadCount > 99 ? '99+' : unreadCount.toString()
            ]) : null
        ].filter(Boolean));
    }

    // Main render method
    render() {
        const currentState = this.chatStore.getState();

        // If not visible, show only toggle button
        if (!this.isVisible) {
            return this.renderChatToggle();
        }

        // Show full chat interface with retro styling
        return DOM.createElement('div', {
            class: `chat-container ${this.isMinimized ? 'minimized' : 'expanded'}`,
            onmouseover: () => this.handleChatMouseOver(),
            onmouseout: () => this.handleChatMouseOut()
        }, [
            // Chat header
            DOM.createElement('div', { class: 'chat-header' }, [
                DOM.createElement('div', { class: 'chat-title' }, ['💬 Chat']),
                DOM.createElement('div', { class: 'chat-controls' }, [
                    DOM.createElement('button', {
                        class: 'chat-minimize-btn',
                        onclick: () => this.toggleMinimize(),
                        title: this.isMinimized ? 'Expand Chat' : 'Minimize Chat'
                    }, [this.isMinimized ? '▲' : '▼']),
                    DOM.createElement('button', {
                        class: 'chat-close-btn',
                        onclick: () => this.toggleChat(),
                        title: 'Close Chat (Press T)'
                    }, ['✕'])
                ])
            ]),

            // Chat messages (only show when not minimized)
            !this.isMinimized ? DOM.createElement('div', {
                class: 'chat-messages'
            }, [
                ...currentState.messages.map(message => this.renderMessage(message))
            ]) : null,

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

    startMessagePolling() {
        // Check for new messages every 500ms
        this.messageCheckInterval = setInterval(() => {
            const currentMessages = this.chatStore.getState().messages;

            // Get current message count
            const currentCount = currentMessages.length;

            // Store previous count if not set
            if (this.lastMessageCount === undefined) {
                this.lastMessageCount = currentCount;
                return;
            }

            // If message count changed, force re-render
            if (currentCount !== this.lastMessageCount) {
                this.lastMessageCount = currentCount;
                this.forceRerender();
            }
        }, 500);
    }

    stopMessagePolling() {
        if (this.messageCheckInterval) {
            clearInterval(this.messageCheckInterval);
            this.messageCheckInterval = null;
        }
    }

    // Handle mouse enter chat area
    handleChatMouseOver() {
        if (this.animationController) {
            this.animationController.setHoveringChat(true);
        }
    }

    // Handle mouse leave chat area  
    handleChatMouseOut() {
        if (this.animationController) {
            this.animationController.setHoveringChat(false);
        }
    }
}