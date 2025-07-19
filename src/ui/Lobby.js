// src/ui/Lobby.js
import { DOM, Store, Router } from '../../framework/index.js';
import { StateError, DOMError } from '../../framework/core/errors.js';
import NetworkManager from '../ws/NetworkManager.js';

export default class Lobby {
    constructor(gameState) {
        this.gameState = gameState;
        this.timers = [];
        
        // Use your framework's Store properly
        this.lobbyStore = new Store({
            currentView: 'nickname',
            nickname: '',
            players: [],
            error: null,
            isConnecting: false,
            countdownTimer: 0,
            isReadyCountdown: false,
            countdownMessage: ''
        });
        
        // Subscribe to store changes (framework way)
        this.lobbyStore.subscribe((state) => {
            if (this.onUpdate) {
                this.onUpdate();
            }
        });
        
        // Initialize network manager
        this.networkManager = new NetworkManager();
        this.setupNetworkHandlers();
        this.connectToServer();
    }

    // Use Store getters/setters (framework way)
    get currentView() { return this.lobbyStore.getState().currentView; }
    get nickname() { return this.lobbyStore.getState().nickname; }
    get players() { return this.lobbyStore.getState().players; }
    get error() { return this.lobbyStore.getState().error; }
    get isConnecting() { return this.lobbyStore.getState().isConnecting; }
    get countdownTimer() { return this.lobbyStore.getState().countdownTimer; }
    get isReadyCountdown() { return this.lobbyStore.getState().isReadyCountdown; }
    get countdownMessage() { return this.lobbyStore.getState().countdownMessage; }

    set nickname(value) { 
        this.lobbyStore.setState({ nickname: value }); 
    }
    set error(value) { 
        this.lobbyStore.setState({ error: value }); 
    }
    set isConnecting(value) { 
        this.lobbyStore.setState({ isConnecting: value }); 
    }

    // Check if UI structure changed (not just timer)
    hasUIChanged(newState) {
        const oldState = this.lobbyStore.getState();
        return (
            newState.currentView !== oldState.currentView ||
            newState.players.length !== oldState.players.length ||
            newState.error !== oldState.error ||
            newState.isConnecting !== oldState.isConnecting ||
            JSON.stringify(newState.players) !== JSON.stringify(oldState.players)
        );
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

    // Connect to server with framework error handling
    async connectToServer() {
        try {
            console.log('🔗 Attempting to connect to server...');
            this.lobbyStore.setState({ isConnecting: true, error: null });
            
            await this.networkManager.connect();
            console.log('✅ Connected to server successfully');
            
            this.lobbyStore.setState({ isConnecting: false });
            
        } catch (error) {
            console.error('❌ Failed to connect to server:', error);
            // Use framework error handling
            const frameworkError = new StateError('Failed to connect to server. Please refresh the page.');
            this.lobbyStore.setState({ 
                error: frameworkError.message, 
                isConnecting: false 
            });
        }
    }

    // Setup network event handlers
    setupNetworkHandlers() {
        console.log('🔧 Setting up network handlers');
        
        this.networkManager.on('roomJoined', (data) => {
            console.log('✅ Joined room successfully:', data);
            this.lobbyStore.setState({
                players: data.players,
                currentView: 'waiting'
            });
        });

        this.networkManager.on('playerJoined', (data) => {
            console.log('👤 Player joined:', data);
            this.lobbyStore.setState({ players: data.players });
        });

        this.networkManager.on('playerLeft', (data) => {
            console.log('👋 Player left:', data);
            this.lobbyStore.setState({ players: data.players });
        });

        this.networkManager.on('roomLeft', (data) => {
            console.log('🚪 You left the room:', data);
            this.lobbyStore.setState({
                currentView: 'nickname',
                players: [],
                nickname: ''
            });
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
            this.lobbyStore.setState({ players: data.players });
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
            this.lobbyStore.setState({
                error: data.message || 'An error occurred. Please try again.'
            });
        });
        
        // Handle timer expiration (kick back to home)
        this.networkManager.on('timerExpired', (data) => {
            console.log('⏰ Timer expired - going back to home:', data);
            
            // Clear timers
            this.timers.forEach(timer => clearInterval(timer));
            this.timers = [];
            
            // Reset to nickname screen using Store
            this.lobbyStore.setState({
                currentView: 'nickname',
                players: [],
                countdownTimer: 0,
                isReadyCountdown: false,
                error: data.message || 'Time expired! Please try again.'
            });
        });

        console.log('✅ Network handlers set up complete');
    }

    // Timer using framework Store (no direct DOM manipulation)
    startServerTimer(duration, serverTimestamp) {
        console.log('⏰ Starting synchronized timer:', duration, 'ms');
        
        const now = Date.now();
        const elapsed = now - serverTimestamp;
        const remaining = Math.max(0, duration - elapsed);
        
        // Use framework Store
        this.lobbyStore.setState({
            countdownTimer: remaining,
            isReadyCountdown: false,
            countdownMessage: ''
        });
        
        // Clear existing timers
        this.timers.forEach(timer => clearInterval(timer));
        this.timers = [];
        
        // Framework-based timer updates
        let lastSecond = Math.ceil(remaining / 1000);
        let currentTimer = remaining;
        
        const interval = setInterval(() => {
            currentTimer -= 100;
            const currentSecond = Math.ceil(currentTimer / 1000);
            
            // Only update Store when seconds change (efficient)
            if (currentSecond !== lastSecond) {
                this.lobbyStore.setState({ countdownTimer: currentTimer });
                lastSecond = currentSecond;
            }
            
            if (currentTimer <= 0) {
                clearInterval(interval);
                console.log('⏰ Client timer finished');
                this.lobbyStore.setState({ countdownTimer: 0 });
            }
        }, 100);
        
        this.timers.push(interval);
    }

    // Ready countdown using framework Store
    startReadyCountdown(duration, serverTimestamp, message) {
        console.log('🚀 Starting ready countdown:', duration, 'ms');
        
        const now = Date.now();
        const elapsed = now - serverTimestamp;
        const remaining = Math.max(0, duration - elapsed);
        
        // Use framework Store
        this.lobbyStore.setState({
            countdownTimer: remaining,
            isReadyCountdown: true,
            countdownMessage: message || 'Game starting soon...'
        });
        
        // Clear existing timers
        this.timers.forEach(timer => clearInterval(timer));
        this.timers = [];
        
        // Framework-based countdown
        let lastSecond = Math.ceil(remaining / 1000);
        let currentTimer = remaining;
        
        const interval = setInterval(() => {
            currentTimer -= 100;
            const currentSecond = Math.ceil(currentTimer / 1000);
            
            // Only update Store when seconds change
            if (currentSecond !== lastSecond) {
                this.lobbyStore.setState({ countdownTimer: currentTimer });
                lastSecond = currentSecond;
            }
            
            if (currentTimer <= 0) {
                clearInterval(interval);
                console.log('🚀 Ready countdown finished - game should start!');
                this.lobbyStore.setState({ 
                    isReadyCountdown: false,
                    countdownTimer: 0 
                });
            }
        }, 100);
        
        this.timers.push(interval);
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
        const state = this.lobbyStore.getState();
        const playerCount = state.players.length;
        
        return DOM.createElement('div', { class: 'lobby-screen', key: 'waiting-room' }, [
            DOM.createElement('div', { class: 'waiting-header', key: 'header' }, [
                DOM.createElement('h1', { key: 'title' }, ['💣 Waiting for Players 💣']),
                DOM.createElement('div', { class: 'player-counter', key: 'counter' }, [
                    `${playerCount}/4 Players Connected`
                ]),
                DOM.createElement('div', { class: 'button-container', key: 'buttons' }, [
                    this.createReadyButton(),
                    DOM.createElement('button', {
                        class: 'leave-room-btn',
                        key: 'leave-btn',
                        onclick: () => this.leaveRoom()
                    }, ['🚪 Leave Room'])
                ])
            ]),
            
            // Players section with keys for efficient updates
            DOM.createElement('div', { class: 'players-section', key: 'players' }, [
                DOM.createElement('h3', { key: 'players-title' }, ['Connected Players:']),
                DOM.createElement('div', { class: 'players-grid', key: 'players-grid' }, 
                    state.players.map((player, index) => 
                        DOM.createElement('div', { 
                            class: `player-card ${player.isReady ? 'ready' : 'not-ready'}`,
                            key: `player-${player.id || index}` // Important: use unique keys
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

            // Ready status with key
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

    // Simple rerender using framework Store
    rerender() {
        // Framework Store handles the updates automatically via subscription
        // No manual rerender needed - Store subscription handles it!
    }

    // Cleanup (framework way)
    destroy() {
        this.timers.forEach(timer => clearInterval(timer));
        this.networkManager.disconnect();
        
        // Reset store to clean state
        this.lobbyStore.setState({
            currentView: 'nickname',
            nickname: '',
            players: [],
            error: null,
            isConnecting: false,
            countdownTimer: 0,
            isReadyCountdown: false,
            countdownMessage: ''
        });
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

    // Display ready status using simple properties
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