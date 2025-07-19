// src/ui/Lobby.js
import { DOM } from '../../framework/index.js';
import NetworkManager from '../ws/NetworkManager.js';

export default class Lobby {
    constructor(gameState) {
        this.gameState = gameState;
        this.currentView = 'nickname';
        this.nickname = '';
        this.waitTimer = 0;
        this.countdownTimer = 0;
        this.timers = [];
        this.lastButtonState = false;
        this.players = [];
        this.error = null;
        this.isConnecting = false;
        
        // Add render throttling
        this.isRendering = false;
        this.pendingRender = false;
        
        // Initialize network manager
        this.networkManager = new NetworkManager();
        this.setupNetworkHandlers();
        this.connectToServer();
    }

    // Auto-generate a random nickname
    generateRandomNickname() {
        const adjectives = ['Cool', 'Fast', 'Smart', 'Epic', 'Super', 'Mega', 'Pro', 'Elite', 'Fire', 'Ice'];
        const nouns = ['Bomber', 'Player', 'Hero', 'Ninja', 'Master', 'Champion', 'Warrior', 'Legend', 'Star', 'Force'];
        const numbers = Math.floor(Math.random() * 999) + 1;
        
        const adjective = adjectives[Math.floor(Math.random() * adjectives.length)];
        const noun = nouns[Math.floor(Math.random() * nouns.length)];
        
        return `${adjective}${noun}${numbers}`;
    }

    // Connect to server
    async connectToServer() {
        try {
            console.log('🔗 Attempting to connect to server...');
            this.isConnecting = true;
            this.rerender();
            
            await this.networkManager.connect();
            console.log('✅ Connected to server successfully');
            console.log('🔧 NetworkManager state:', {
                isConnected: this.networkManager.isConnected,
                playerId: this.networkManager.playerId,
                socket: !!this.networkManager.socket
            });
            
            this.isConnecting = false;
            this.rerender();
            
        } catch (error) {
            console.error('❌ Failed to connect to server:', error);
            this.error = 'Failed to connect to server. Please refresh the page.';
            this.isConnecting = false;
            this.rerender();
        }
    }

    // Setup network event handlers
    setupNetworkHandlers() {
        console.log('🔧 Setting up network handlers');
        
        this.networkManager.on('roomJoined', (data) => {
            console.log('✅ Joined room successfully:', data);
            this.players = data.players;
            this.currentView = 'waiting';
            this.rerender();
        });

        this.networkManager.on('playerJoined', (data) => {
            console.log('👤 Player joined:', data);
            this.players = data.players;
            this.rerender();
        });

        this.networkManager.on('playerLeft', (data) => {
            console.log('👋 Player left:', data);
            this.players = data.players;
            this.rerender();
        });

        this.networkManager.on('roomLeft', (data) => {
            console.log('🚪 You left the room:', data);
            this.currentView = 'nickname';
            this.players = [];
            this.rerender();
        });

        this.networkManager.on('gameStartTimer', (data) => {
            console.log('⏰ Server timer started:', data);
            
            if (data.type === 'READY_COUNTDOWN') {
                console.log('🚀 All players ready - starting countdown!');
                this.startReadyCountdown(data.duration, data.timestamp, data.message);
            } else {
                this.startServerTimer(data.duration, data.timestamp);
            }
        });

        // Handle player ready updates
        this.networkManager.on('playerReady', (data) => {
            console.log('✅ Player ready update:', data);
            this.players = data.players;
            this.rerender(); // This now triggers gameState update
        });

        this.networkManager.on('gameStart', (data) => {
            console.log('🚀 Game starting!', data);
            
            // Clear any running timers
            this.timers.forEach(timer => clearInterval(timer));
            this.timers = [];
            
            // Store the player data for the map to use
            window.gameData = data;
            
            // Use the global phase change function
            window.changePhase('playing');
        });

        this.networkManager.on('error', (data) => {
            console.error('❌ Network error:', data);
            this.error = data.message || 'An error occurred. Please try again.';
            this.rerender();
        });
        
        // Handle timer expiration (kick back to home)
        this.networkManager.on('timerExpired', (data) => {
            console.log('⏰ Timer expired - going back to home:', data);
            
            // Clear timers
            this.timers.forEach(timer => clearInterval(timer));
            this.timers = [];
            
            // Reset to nickname screen
            this.currentView = 'nickname';
            this.players = [];
            this.countdownTimer = 0;
            this.waitTimer = 0;
            this.error = data.message || 'Time expired! Please try again.';
            
            this.rerender();
        });

        console.log('✅ Network handlers set up complete');
    }

    // Server timer with DIRECT DOM updates (no rerender calls)
    startServerTimer(duration, serverTimestamp) {
        console.log('⏰ Starting synchronized timer:', duration, 'ms');
        
        // Calculate time already elapsed since server started timer
        const now = Date.now();
        const elapsed = now - serverTimestamp;
        const remaining = Math.max(0, duration - elapsed);
        
        this.countdownTimer = remaining;
        this.waitTimer = 0;
        this.isReadyCountdown = false;
        
        // Render ONCE to show the initial timer
        this.rerender();
        
        // Update timer via direct DOM manipulation (no rerender needed)
        const interval = setInterval(() => {
            this.countdownTimer -= 100;
            
            // Update DOM directly without rerendering
            this.updateTimerDisplay();
            
            if (this.countdownTimer <= 0) {
                clearInterval(interval);
                console.log('⏰ Client timer finished - waiting for server response');
                // Don't rerender here - let the server response handle it
            }
        }, 100);
        
        this.timers.push(interval);
    }

    // Remove the old timer methods and replace with simplified ones
    startTimerLogic() {
        // This method is no longer needed - server handles timing
        console.log('ℹ️ Timer logic handled by server');
    }

    startWaitTimer() {
        // This method is no longer needed - server handles timing
        console.log('ℹ️ Wait timer handled by server');
    }

    startCountdown() {
        // This method is no longer needed - server handles timing
        console.log('ℹ️ Countdown handled by server');
    }

    startGame() {
        // This method is no longer needed - server handles game start
        console.log('ℹ️ Game start handled by server');
    }

    // Handle ready countdown with DIRECT DOM updates (no rerender calls)
    startReadyCountdown(duration, serverTimestamp, message) {
        console.log('🚀 Starting ready countdown:', duration, 'ms');
        
        // Clear any existing timers
        this.timers.forEach(timer => clearInterval(timer));
        this.timers = [];
        
        // Calculate time already elapsed since server started countdown
        const now = Date.now();
        const elapsed = now - serverTimestamp;
        const remaining = Math.max(0, duration - elapsed);
        
        this.countdownTimer = remaining;
        this.countdownMessage = message || 'Game starting soon...';
        this.isReadyCountdown = true;
        
        // Render ONCE to show the countdown UI
        this.rerender();
        
        // Update timer via direct DOM manipulation (no rerender needed)
        const interval = setInterval(() => {
            this.countdownTimer -= 100;
            
            // Update DOM directly without rerendering
            this.updateTimerDisplay();
            
            if (this.countdownTimer <= 0) {
                clearInterval(interval);
                console.log('🚀 Ready countdown finished - game should start!');
                this.isReadyCountdown = false;
                // Don't rerender here - game start will handle the transition
            }
        }, 100);
        
        this.timers.push(interval);
    }

    // Update timer display directly in DOM
    updateTimerDisplay() {
        const timerElement = document.querySelector('.ready-countdown-timer');
        if (timerElement && this.isReadyCountdown) {
            const seconds = Math.ceil(this.countdownTimer / 1000);
            timerElement.textContent = `🚀 Starting in ${seconds}s`;
        }
        
        const regularTimerElement = document.querySelector('.timer-display');
        if (regularTimerElement && !this.isReadyCountdown && this.countdownTimer > 0) {
            const seconds = Math.ceil(this.countdownTimer / 1000);
            regularTimerElement.textContent = `⏰ Timer: ${seconds}s remaining`;
        }
    }

    // Task 13: Create nickname entry screen
    renderNicknameScreen() {
        if (this.isConnecting) {
            return DOM.createElement('div', { class: 'lobby-screen connecting' }, [
                DOM.createElement('div', { class: 'connecting-message' }, [
                    DOM.createElement('h2', {}, ['🔗 Connecting to server...']),
                    DOM.createElement('div', { class: 'loading-spinner' }, ['⏳'])
                ])
            ]);
        }

        if (this.error) {
            return DOM.createElement('div', { class: 'lobby-screen error' }, [
                DOM.createElement('div', { class: 'error-message' }, [
                    DOM.createElement('h2', {}, ['❌ Connection Error']),
                    DOM.createElement('p', {}, [this.error]),
                    DOM.createElement('button', {
                        onclick: () => {
                            this.error = null;
                            this.connectToServer();
                        }
                    }, ['🔄 Retry'])
                ])
            ]);
        }

        const joinButton = DOM.createElement('button', {
            class: 'join-btn active',
            onclick: () => {
                console.log('🎮 JOIN BUTTON CLICKED!');
                this.joinGame();
            }
        }, ['🎮 Join Game']);

        console.log('🔧 Join button created:', joinButton);

        return DOM.createElement('div', { class: 'lobby-screen' }, [
            DOM.createElement('div', { class: 'game-logo' }, [
                DOM.createElement('h1', {}, ['💣 BOMBERMAN DOM 💣'])
            ]),
            DOM.createElement('div', { class: 'nickname-container' }, [
                DOM.createElement('h2', {}, ['Enter Your Nickname']),
                DOM.createElement('input', {
                    type: 'text',
                    class: 'nickname-input',
                    placeholder: 'Enter your nickname (leave empty for auto-generate)',
                    maxlength: '12',
                    value: this.nickname,
                    oninput: (e) => {
                        this.nickname = e.target.value;
                        
                        // Only rerender if button state actually changes
                        const currentButtonState = true; // Button is always enabled now
                        if (currentButtonState !== this.lastButtonState) {
                            this.lastButtonState = currentButtonState;
                            this.rerender();
                        }
                    }
                }),
                joinButton, // Use the created button
                DOM.createElement('button', {
                    class: 'auto-name-btn',
                    onclick: () => {
                        this.nickname = this.generateRandomNickname();
                        this.rerender();
                    }
                }, ['🎲 Generate Random Name'])
            ])
        ]);
    }

    // Task 13: Implement waiting room with player counter
    renderWaitingRoom() {
        const playerCount = this.players.length;
        
        return DOM.createElement('div', { class: 'lobby-screen' }, [
            DOM.createElement('div', { class: 'waiting-header' }, [
                DOM.createElement('h1', {}, ['💣 Waiting for Players 💣']),
                // Task 13: Player counter
                DOM.createElement('div', { class: 'player-counter' }, [
                    `${playerCount}/4 Players Connected`
                ]),
                // Buttons container
                DOM.createElement('div', { class: 'button-container' }, [
                    // Ready/Unready toggle button
                    this.createReadyButton(),
                    // Leave Room button
                    DOM.createElement('button', {
                        class: 'leave-room-btn',
                        onclick: () => {
                            console.log('🚪 Leave Room clicked!');
                            this.leaveRoom();
                        }
                    }, ['🚪 Leave Room']),
                    // Test Map button (temporary)
                    DOM.createElement('button', {
                        class: 'auto-name-btn',
                        onclick: () => {
                            console.log('🧪 TEST: Manual transition to map');
                            this.gameState.setGamePhase('playing');
                        }
                    }, ['🧪 Test Map'])
                ])
            ]),
            
            // Task 13: Show connected players list with ready status
            DOM.createElement('div', { class: 'players-section' }, [
                DOM.createElement('h3', {}, ['Connected Players:']),
                DOM.createElement('div', { class: 'players-grid' }, 
                    this.players.map(player => 
                        DOM.createElement('div', { 
                            class: `player-card ${player.isReady ? 'ready' : 'not-ready'}`
                        }, [
                            DOM.createElement('div', { class: 'player-avatar' }, ['👤']),
                            DOM.createElement('div', { class: 'player-name' }, [player.nikname || player.nickname]),
                            DOM.createElement('div', { class: 'ready-status' }, [
                                player.isReady ? '✅ Ready' : '⏳ Waiting'
                            ])
                        ])
                    )
                )
            ]),

            // Ready status display
            this.renderReadyStatus(playerCount)
        ]);
    }

    // Task 13: Add 20-second wait timer & 10-second countdown
    renderTimerSection(playerCount) {
        let timerContent = [];

        // Task 13: 20-second wait timer for 2+ players
        if (playerCount >= 2 && playerCount < 4 && this.waitTimer > 0) {
            timerContent.push(
                DOM.createElement('div', { class: 'timer-section wait-timer' }, [
                    DOM.createElement('div', { class: 'timer-icon' }, ['⏱️']),
                    DOM.createElement('div', { class: 'timer-text' }, [
                        'Waiting for more players...',
                        DOM.createElement('div', { class: 'timer-countdown' }, [
                            `Game starts in ${Math.ceil(this.waitTimer / 1000)}s`
                        ])
                    ])
                ])
            );
        }

        // Task 13: 10-second countdown before game starts
        if (this.countdownTimer > 0) {
            timerContent.push(
                DOM.createElement('div', { class: 'timer-section countdown-timer' }, [
                    DOM.createElement('div', { class: 'timer-icon countdown-icon' }, ['🚀']),
                    DOM.createElement('div', { class: 'timer-text' }, [
                        'Get Ready!',
                        DOM.createElement('div', { class: 'timer-countdown big' }, [
                            `${Math.ceil(this.countdownTimer / 1000)}`
                        ])
                    ])
                ])
            );
        }

        if (timerContent.length === 0) {
            timerContent.push(
                DOM.createElement('div', { class: 'waiting-message' }, [
                    playerCount < 2 ? 'Waiting for more players to join...' : 'Ready to start!'
                ])
            );
        }

        return DOM.createElement('div', { class: 'timer-container' }, timerContent);
    }

    render() {
        if (this.currentView === 'nickname') {
            return this.renderNicknameScreen();
        } else {
            return this.renderWaitingRoom();
        }
    }

    // Task 13: Handle joining game (README requirement)
    joinGame() {
        try {
            console.log('🎮 Join Game clicked!');
            
            // Use auto-generated name if no nickname provided
            let finalNickname = this.nickname.trim();
            if (!finalNickname) {
                finalNickname = this.generateRandomNickname();
                this.nickname = finalNickname;
            }
            
            console.log('🎮 Attempting to join with nickname:', finalNickname);
            console.log('🎮 NetworkManager connected:', this.networkManager.isConnected);
            
            // Check if connected
            if (!this.networkManager.isConnected) {
                console.error('❌ Not connected to server!');
                this.error = 'Not connected to server. Please refresh the page.';
                this.rerender();
                return;
            }
            
            // Send join room request to server
            console.log('🎮 Sending JOIN_ROOM message...');
            this.networkManager.joinRoom(finalNickname);
            
        } catch (error) {
            console.error('❌ Failed to join game:', error);
            this.error = 'Failed to join game. Please try again.';
            this.rerender();
        }
    }

    // Task 13: Timer logic (README requirements)
    startTimerLogic() {
        // This method is no longer needed - server handles timing
        console.log('ℹ️ Timer logic handled by server');
    }

    startWaitTimer() {
        // This method is no longer needed - server handles timing
        console.log('ℹ️ Wait timer handled by server');
    }

    startCountdown() {
        // This method is no longer needed - server handles timing
        console.log('ℹ️ Countdown handled by server');
    }

    startGame() {
        // This method is no longer needed - server handles game start
        console.log('ℹ️ Game start handled by server');
    }

    // Throttled rerender that prevents multiple rapid renders
    rerender() {
        if (this.isRendering) {
            this.pendingRender = true;
            return;
        }
        
        this.isRendering = true;
        
        if (this.onUpdate) {
            this.onUpdate();
        }
        
        // Use requestAnimationFrame to ensure smooth rendering
        requestAnimationFrame(() => {
            this.isRendering = false;
            
            // If there was a pending render request, execute it
            if (this.pendingRender) {
                this.pendingRender = false;
                this.rerender();
            }
        });
    }

    // Cleanup when component is destroyed
    destroy() {
        this.timers.forEach(timer => clearInterval(timer));
        this.networkManager.disconnect();
    }

    // Leave the current room
    leaveRoom() {
        try {
            console.log('🚪 Leaving room...');
            
            // Clear timers
            this.timers.forEach(timer => clearInterval(timer));
            this.timers = [];
            
            // Reset state
            this.waitTimer = 0;
            this.countdownTimer = 0;
            this.players = [];
            this.currentView = 'nickname';
            this.nickname = '';
            
            // Leave room via network
            this.networkManager.leaveRoom();
            
            console.log('✅ Left room successfully');
            this.rerender();
            
        } catch (error) {
            console.error('❌ Failed to leave room:', error);
            this.error = 'Failed to leave room. Please refresh the page.';
            this.rerender();
        }
    }

    // Create ready/unready toggle button
    createReadyButton() {
        const currentPlayer = this.players.find(p => p.id === this.networkManager.playerId);
        const isReady = currentPlayer ? currentPlayer.isReady : false;
        
        return DOM.createElement('button', {
            class: isReady ? 'unready-btn' : 'ready-btn',
            onclick: () => {
                console.log('🎮 Ready/Unready button clicked!');
                this.toggleReady();
            }
        }, [isReady ? '❌ Unready' : '✅ Ready']);
    }

    // Toggle ready/unready state
    toggleReady() {
        try {
            if (!this.networkManager.isConnected || !this.networkManager.roomId) {
                console.error('❌ Not connected to room');
                this.error = 'Not connected to room';
                this.rerender();
                return;
            }
            
            // Find current player's ready state
            const currentPlayer = this.players.find(p => p.id === this.networkManager.playerId);
            const isCurrentlyReady = currentPlayer ? currentPlayer.isReady : false;
            const newReadyState = !isCurrentlyReady;
            
            console.log(`🔄 Toggling ready state: ${isCurrentlyReady} → ${newReadyState}`);
            
            // Send ready toggle to server
            this.networkManager.playerReady(newReadyState);
            console.log('✅ Ready toggle sent to server');
            
        } catch (error) {
            console.error('❌ Failed to toggle ready:', error);
            this.error = 'Failed to toggle ready. Please try again.';
            this.rerender();
        }
    }

    // Display ready status and requirements
    renderReadyStatus(playerCount) {
        const readyPlayers = this.players.filter(p => p.isReady).length;
        const allReady = playerCount >= 2 && readyPlayers === playerCount;
        
        return DOM.createElement('div', { class: 'ready-status-section' }, [
            DOM.createElement('div', { class: 'ready-info' }, [
                `${readyPlayers}/${playerCount} players ready`
            ]),
            
            // Show ready countdown if active
            this.isReadyCountdown ? DOM.createElement('div', { class: 'ready-countdown-section' }, [
                DOM.createElement('div', { class: 'ready-countdown-message' }, [
                    this.countdownMessage || 'All players ready! Game starting soon...'
                ]),
                DOM.createElement('div', { class: 'ready-countdown-timer' }, [
                    `🚀 Starting in ${Math.ceil(this.countdownTimer / 1000)}s`
                ])
            ]) : DOM.createElement('div', { class: 'ready-message' }, [
                allReady 
                    ? '🚀 All players ready! Game will start soon...'
                    : playerCount < 2 
                        ? '⏳ Waiting for more players to join...'
                        : '⏳ Waiting for all players to be ready...'
            ]),
            
            // Show regular timer if running
            this.countdownTimer > 0 && !this.isReadyCountdown ? DOM.createElement('div', { class: 'timer-display' }, [
                `⏰ Timer: ${Math.ceil(this.countdownTimer / 1000)}s remaining`
            ]) : null
        ].filter(Boolean));
    }
} 