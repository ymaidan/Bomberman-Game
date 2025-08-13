import { DOM, Store } from '../../framework/index.js';

export default class Chat {
    constructor(networkManager, animationController = null) {
        this.networkManager = networkManager;
        this.animationController = animationController; // Reference to animation controller
        this.isVisible = true;  // Start visible
        this.isMinimized = false;
        this.lastMessageCount = 0; // Track message count
        this.messageCheckInterval = null; // For polling
        
        // Chat store using your framework
        this.chatStore = new Store({
            messages: [],
            currentMessage: '',
            unreadCount: 0
        });
        
        // 🆕 ADD STORE LISTENER for automatic re-rendering
        this.chatStore.subscribe((newState, oldState) => {
            console.log('💾 CHAT STORE: State changed');
            console.log('💾 CHAT STORE: Old messages count:', oldState.messages?.length || 0);
            console.log('💾 CHAT STORE: New messages count:', newState.messages?.length || 0);
            
            // Only re-render if messages actually changed
            if (oldState.messages?.length !== newState.messages?.length) {
                console.log('🔄 CHAT STORE: Messages changed, triggering re-render');
                this.forceRerender();
            }
        });
        
        // Setup chat event handlers
        this.setupChatHandlers();
        
        // Auto-scroll flag
        this.shouldAutoScroll = true;
        
        // Setup keyboard shortcuts
        this.setupKeyboardShortcuts();
        
        // 🆕 START MESSAGE POLLING for real-time updates
        this.startMessagePolling();
    }
    
    // Setup keyboard shortcuts
    setupKeyboardShortcuts() {
        // Use your framework's event handling instead of regular addEventListener
        DOM.on(document, 'keydown', (e) => {
            // Toggle chat with 'T' key (when not typing in input)
            if (e.key.toLowerCase() === 't' && !this.isTypingInInput()) {
                e.preventDefault();
                console.log('T key pressed - toggling chat');
                this.toggleChat();
            }
            
            // Close chat with 'Escape' key
            if (e.key === 'Escape' && this.isVisible) {
                e.preventDefault();
                this.toggleChat();
            }
        });
        console.log('🔧 Chat keyboard shortcuts set up using framework');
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
        console.log('🔧 CHAT: Setting up chat handlers');
        
        this.networkManager.on('chatMessage', (data) => {
            console.log('📥 CHAT: Received message from NetworkManager:', data);
            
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
            
            console.log('📝 CHAT: Adding new message:', newMessage);
            
            // Update store with new message
            this.chatStore.setState({
                messages: [...currentMessages, newMessage]
            });
            
            console.log('📝 CHAT: Store updated, total messages:', this.chatStore.getState().messages.length);
            
            // Force immediate re-render
            console.log('🔄 CHAT: Forcing immediate re-render for new message');
            setTimeout(() => {
                this.forceRerender();
                this.scrollToBottom();
            }, 10);
            
            // Increment unread count if chat is minimized
            if (this.isMinimized) {
                const currentState = this.chatStore.getState();
                this.chatStore.setState({
                    unreadCount: currentState.unreadCount + 1
                });
            }
        });
        
        this.networkManager.on('chatHistory', (data) => {
            console.log('📜 CHAT: Received history:', data);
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
            console.log('🏠 CHAT: Room joined');
            this.addSystemMessage('You joined the room. Say hello!', 'system');
        });
        
        this.networkManager.on('playerJoined', (data) => {
            console.log('👋 CHAT: Player joined:', data);
            this.addSystemMessage(`${data.player.nickname} joined the room`, 'join');
        });
        
        this.networkManager.on('playerLeft', (data) => {
            console.log('👋 CHAT: Player left:', data);
            this.addSystemMessage(`${data.nickname} left the room`, 'leave');
        });
        
        this.networkManager.on('gameStart', () => {
            console.log('🚀 CHAT: Game started');
            this.addSystemMessage('🚀 Game started! Good luck!', 'game');
        });
    }
    
    // Add message to chat
    addMessage(messageData) {
        console.log('📝 CHAT: Adding message:', messageData);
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
        
        console.log('📝 CHAT: New message object:', newMessage);
        
        this.chatStore.setState({
            messages: [...currentMessages, newMessage]
        });
        
        console.log('📝 CHAT: Updated messages count:', this.chatStore.getState().messages.length);
        
        // Auto-scroll to bottom after adding message
        setTimeout(() => {
            this.scrollToBottom();
            console.log('📜 CHAT: Auto-scrolled to bottom');
        }, 50);
    }
    
    // Add system messages
    addSystemMessage(message, type = 'system') {
        console.log('📢 CHAT: Adding system message:', message, 'type:', type);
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
        
        console.log('📢 CHAT: System message added, total messages:', this.chatStore.getState().messages.length);
        
        setTimeout(() => {
            this.scrollToBottom();
            console.log('📜 CHAT: Auto-scrolled after system message');
        }, 50);
    }
    
    // Send chat message
    sendMessage() {
        const currentState = this.chatStore.getState();
        const message = currentState.currentMessage ? currentState.currentMessage.trim() : '';
        
        console.log('🧪 CHAT DEBUG: sendMessage called');
        console.log('🧪 CHAT DEBUG: raw message:', `"${currentState.currentMessage}"`);
        console.log('🧪 CHAT DEBUG: trimmed message:', `"${message}"`);
        console.log('🧪 CHAT DEBUG: message length:', message.length);
        console.log('🧪 CHAT DEBUG: networkManager.isConnected:', this.networkManager.isConnected);
        console.log('🧪 CHAT DEBUG: networkManager.roomId:', this.networkManager.roomId);
        
        if (!message || message.length === 0) {
            console.log('❌ CHAT: No message to send (empty or whitespace only)');
            return;
        }
        
        // Check message length
        if (message.length > 200) {
            this.addSystemMessage('Message too long (max 200 characters)', 'error');
            return;
        }
        
        console.log('📤 CHAT: Calling NetworkManager.sendChatMessage...');
        
        try {
            // 🆕 Use NetworkManager's sendChatMessage method instead of direct socket.emit
            const success = this.networkManager.sendChatMessage(message);
            
            if (success) {
                console.log('✅ CHAT: Message sent successfully via NetworkManager');
                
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
        console.log('🧪 CHAT: sendMessageDirect called with:', message);
        
        if (!message || message.length === 0) {
            console.log('❌ CHAT: No message to send');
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
        
        console.log('📤 CHAT: Calling NetworkManager.sendChatMessage...');
        
        try {
            // Use NetworkManager's sendChatMessage method
            const success = this.networkManager.sendChatMessage(message);
            
            if (success) {
                console.log('✅ CHAT: Message sent successfully via NetworkManager');
            } else {
                console.log('❌ CHAT: NetworkManager failed to send message');
                this.addSystemMessage('Failed to send message', 'error');
            }
            
        } catch (error) {
            console.error('💥 CHAT: Error sending message:', error);
            this.addSystemMessage('Failed to send message: ' + error.message, 'error');
        }
    }
    
    // Toggle chat visibility
    toggleChat() {
        console.log('🗣️ CHAT: Toggle clicked! Current visibility:', this.isVisible);
        this.isVisible = !this.isVisible;
        console.log('🗣️ CHAT: New visibility:', this.isVisible);
        
        if (this.isVisible && this.isMinimized) {
            this.isMinimized = false;
            this.chatStore.setState({ unreadCount: 0 });
        }
        
        // Force re-render of the main app
        this.forceRerender();
        
        // Focus input when opening
        if (this.isVisible) {
            setTimeout(() => {
                const input = document.querySelector('.chat-input');
                if (input) {
                    input.focus();
                    console.log('🎯 CHAT: Input focused');
                }
            }, 100);
        }
    }
    
    // Toggle minimize
    toggleMinimize() {
        console.log('📥 CHAT: Toggle minimize! Current:', this.isMinimized);
        this.isMinimized = !this.isMinimized;
        console.log('📥 CHAT: New minimize state:', this.isMinimized);
        
        if (!this.isMinimized) {
            this.chatStore.setState({ unreadCount: 0 });
            setTimeout(() => this.scrollToBottom(), 100);
        }
        
        this.forceRerender();
    }
    
    // Force re-render of main app
    forceRerender() {
        console.log('🔄 CHAT: Forcing rerender');
        console.log('🔄 CHAT: Current messages count:', this.chatStore.getState().messages.length);
        
        // 🔧 FIX: Store current input state before re-render
        const chatInput = document.querySelector('.chat-input');
        let preservedValue = '';
        let preservedCursor = 0;
        let shouldRestoreFocus = false;
        
        if (chatInput) {
            preservedValue = chatInput.value;
            preservedCursor = chatInput.selectionStart;
            shouldRestoreFocus = document.activeElement === chatInput;
            
            // Update store with current DOM value if different
            const currentState = this.chatStore.getState();
            if (preservedValue !== (currentState.currentMessage || '')) {
                this.chatStore.setState({
                    currentMessage: preservedValue
                });
            }
        }
        
        // Trigger main app rerender by calling changePhase with current phase
        if (window.changePhase && window.currentPhase) {
            console.log('🔄 CHAT: Calling window.changePhase with:', window.currentPhase);
            window.changePhase(window.currentPhase);
            
            // 🔧 FIX: Restore input state after re-render
            setTimeout(() => {
                const newChatInput = document.querySelector('.chat-input');
                if (newChatInput && preservedValue) {
                    newChatInput.value = preservedValue;
                    if (shouldRestoreFocus) {
                        newChatInput.focus();
                        newChatInput.setSelectionRange(preservedCursor, preservedCursor);
                        console.log('🎯 CHAT: Input state restored after re-render');
                    }
                }
            }, 10);
        } else {
            console.warn('🔄 CHAT: window.changePhase or currentPhase not available');
            console.warn('🔄 CHAT: changePhase:', !!window.changePhase);
            console.warn('🔄 CHAT: currentPhase:', window.currentPhase);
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
    
    // Render chat input - COMPLETE FIX
    renderChatInput() {
        const currentState = this.chatStore.getState();
        
        return DOM.createElement('div', { class: 'chat-input-container' }, [
            DOM.createElement('input', {
                type: 'text',
                class: 'chat-input',
                placeholder: 'Type message and press Enter...',
                maxlength: '200',
                value: currentState.currentMessage || '', // 🔧 FIX: Bind to store state
                key: 'chat-input-key', // 🔧 FIX: Add key for framework optimization
                oninput: (e) => {
                    // 🔧 FIX: Update store state as user types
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
                            // Clear both DOM and store
                            e.target.value = '';
                            this.chatStore.setState({
                                currentMessage: ''
                            });
                        }
                    }
                },
                onfocus: (e) => {
                    // 🔧 FIX: Pause animations and re-renders when typing
                    if (this.animationController) {
                        this.animationController.setHoveringChat(true);
                    }
                    // Store current focus for preservation
                    this.inputHasFocus = true;
                    console.log('🎯 CHAT: Input focused - animations paused');
                },
                onblur: (e) => {
                    // 🔧 FIX: Resume animations when not typing
                    if (this.animationController) {
                        this.animationController.setHoveringChat(false);
                    }
                    this.inputHasFocus = false;
                    console.log('🎯 CHAT: Input blurred - animations resumed');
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
            class: 'chat-toggle-btn',
            onclick: () => this.toggleChat(),
            onmouseover: () => this.handleChatMouseOver(),
            onmouseout: () => this.handleChatMouseOut(),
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
        console.log('🔄 CHAT: Starting message polling for real-time updates');
        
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
                console.log('🔄 CHAT POLLING: Message count changed from', this.lastMessageCount, 'to', currentCount);
                this.lastMessageCount = currentCount;
                this.forceRerender();
            }
        }, 500);
    }

    stopMessagePolling() {
        if (this.messageCheckInterval) {
            clearInterval(this.messageCheckInterval);
            this.messageCheckInterval = null;
            console.log('🛑 CHAT: Stopped message polling');
        }
    }

    // Handle mouse enter chat area
    handleChatMouseOver() {
        if (this.animationController) {
            this.animationController.setHoveringChat(true);
            console.log('🐭 CHAT: Mouse entered chat area - animations paused');
        }
    }

    // Handle mouse leave chat area  
    handleChatMouseOut() {
        if (this.animationController) {
            this.animationController.setHoveringChat(false);
            console.log('🐭 CHAT: Mouse left chat area - animations resumed');
        }
    }
}