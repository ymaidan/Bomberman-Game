// src/ui/Lobby.js
import { DOM, Store, Router } from '../../framework/index.js';
import { StateError, DOMError } from '../../framework/core/errors.js';
import NetworkManager from '../ws/NetworkManager.js';

export default class Lobby {
    constructor(gameState) {
        this.gameState = gameState;
        this.timers = [];
        
        // Use enhanced Store - Move isReadyCountdown to UI section
        this.lobbyStore = new Store({
            // UI state (triggers renders) - MOVE READY COUNTDOWN HERE
            ui: {
                currentView: 'nickname',
                nickname: '',
                players: [],
                error: null,
                isConnecting: false,
                isReadyCountdown: false,        // MOVED HERE
                countdownMessage: ''            // MOVED HERE
            },
            // Timer state (separate from UI) - ONLY TIMER VALUE
            timer: {
                countdownTimer: 0
            }
        });
        
        // Subscribe ONLY to UI changes (now includes ready countdown)
        // BUT exclude nickname changes during typing to prevent focus loss
        this.lobbyStore.subscribeToKeys(['ui'], (newState, oldState) => {
            // Don't re-render if only nickname changed (typing scenario)
            const onlyNicknameChanged = (
                newState.ui.nickname !== oldState.ui.nickname &&
                newState.ui.currentView === oldState.ui.currentView &&
                newState.ui.players.length === oldState.ui.players.length &&
                newState.ui.error === oldState.ui.error &&
                newState.ui.isConnecting === oldState.ui.isConnecting &&
                newState.ui.isReadyCountdown === oldState.ui.isReadyCountdown &&
                newState.ui.countdownMessage === oldState.ui.countdownMessage
            );
            
            if (!onlyNicknameChanged) {
                console.log('🔄 UI state changed, triggering render');
                if (this.onUpdate) {
                    this.onUpdate();
                }
            } else {
                console.log('🔄 Only nickname changed, skipping re-render to preserve focus');
            }
        });
        
        // Initialize network manager
        this.networkManager = new NetworkManager();
        this.setupNetworkHandlers();
        this.connectToServer();
    }

    // Update getters to use new structure
    get currentView() { return this.lobbyStore.getState().ui.currentView; }
    get nickname() { return this.lobbyStore.getState().ui.nickname; }
    get players() { return this.lobbyStore.getState().ui.players; }
    get error() { return this.lobbyStore.getState().ui.error; }
    get isConnecting() { return this.lobbyStore.getState().ui.isConnecting; }
    get isReadyCountdown() { return this.lobbyStore.getState().ui.isReadyCountdown; }     // MOVED
    get countdownMessage() { return this.lobbyStore.getState().ui.countdownMessage; }    // MOVED

    // Timer value only
    get countdownTimer() { return this.lobbyStore.getState().timer.countdownTimer; }

    // 🔧 FIX: Add missing setters for UI state
    set currentView(value) {
        this.lobbyStore.setState({ ui: { ...this.lobbyStore.getState().ui, currentView: value } });
    }
    set nickname(value) { 
        this.lobbyStore.setState({ ui: { ...this.lobbyStore.getState().ui, nickname: value } }); 
    }
    set players(value) {
        this.lobbyStore.setState({ ui: { ...this.lobbyStore.getState().ui, players: value } });
    }
    set error(value) { 
        this.lobbyStore.setState({ ui: { ...this.lobbyStore.getState().ui, error: value } }); 
    }
    set isConnecting(value) { 
        this.lobbyStore.setState({ ui: { ...this.lobbyStore.getState().ui, isConnecting: value } }); 
    }
    set isReadyCountdown(value) {
        this.lobbyStore.setState({ ui: { ...this.lobbyStore.getState().ui, isReadyCountdown: value } });
    }
    set countdownMessage(value) {
        this.lobbyStore.setState({ ui: { ...this.lobbyStore.getState().ui, countdownMessage: value } });
    }

    // 🔧 FIX: Add setter for countdownTimer (updates timer state)
    set countdownTimer(value) {
        this.lobbyStore.setState({ timer: { ...this.lobbyStore.getState().timer, countdownTimer: value } });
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
            this.lobbyStore.setState({ ui: { ...this.lobbyStore.getState().ui, isConnecting: true, error: null } });
            
            await this.networkManager.connect();
            console.log('✅ Connected to server successfully');
            
            this.lobbyStore.setState({ ui: { ...this.lobbyStore.getState().ui, isConnecting: false } });
            
        } catch (error) {
            console.error('❌ Failed to connect to server:', error);
            // Use framework error handling
            const frameworkError = new StateError('Failed to connect to server. Please refresh the page.');
            this.lobbyStore.setState({ 
                ui: { ...this.lobbyStore.getState().ui, error: frameworkError.message, isConnecting: false } 
            });
        }
    }

    // Setup network event handlers
    setupNetworkHandlers() {
        console.log('🔧 Setting up network handlers');
        
        this.networkManager.on('roomJoined', (data) => {
            console.log('✅ Joined room successfully:', data);
            this.lobbyStore.setState({
                ui: {
                    ...this.lobbyStore.getState().ui,
                    players: data.players,
                    currentView: 'waiting'
                }
            });
        });

        this.networkManager.on('playerJoined', (data) => {
            console.log('👤 Player joined:', data);
            this.lobbyStore.setState({
                ui: {
                    ...this.lobbyStore.getState().ui,
                    players: data.players
                }
            });
        });

        this.networkManager.on('playerLeft', (data) => {
            console.log('👋 Player left:', data);
            this.lobbyStore.setState({ ui: { ...this.lobbyStore.getState().ui, players: data.players } });
        });

        this.networkManager.on('roomLeft', (data) => {
            console.log('🚪 You left the room:', data);
            this.lobbyStore.setState({
                ui: { ...this.lobbyStore.getState().ui, currentView: 'nickname', players: [], nickname: '' }
            });
        });

        this.networkManager.on('gameStartTimer', (data) => {
            console.log('⏰ Server timer started:', data);
            
            if (data.type === 'WAITING_FOR_PLAYERS') {
                console.log('⏰ 20-second wait timer started');
                this.startServerTimer(data.duration, data.timestamp, 'Waiting for more players...');
            } else if (data.type === 'FINAL_COUNTDOWN') {
                console.log('🚀 10-second final countdown started!');
                this.startFinalCountdown(data.duration, data.timestamp, data.message || 'Game starting soon!');
            }
        });

        // Handle player ready updates
        this.networkManager.on('playerReady', (data) => {
            console.log('✅ Player ready update:', data);
            console.log(`📊 Ready status: ${data.readyCount}/${data.totalCount} players ready`);
            
            this.lobbyStore.setState({ 
                ui: { 
                    ...this.lobbyStore.getState().ui, 
                    players: data.players 
                } 
            });
            
            // Show feedback about ready state effect on timers
            if (data.readyCount === data.totalCount && data.totalCount >= 2) {
                console.log('🚀 CLIENT: All players ready - expect countdown to start!');
            } else if (data.totalCount >= 2) {
                console.log('🔄 CLIENT: Not all ready - expect 20-second timer restart');
            }
        });

        this.networkManager.on('gameStart', (data) => {
            console.log('🚀 Game starting!', data);
            console.log('🗺️ DEBUG: Received mapGrid from server:', data.mapGrid ? 'YES' : 'NO');
            if (data.mapGrid) {
                console.log('🗺️ DEBUG: Map dimensions:', data.mapGrid.length, 'x', data.mapGrid[0]?.length);
                console.table(data.mapGrid); // Show the actual map
            }
            
            // Clear any running timers
            this.timers.forEach(timer => clearInterval(timer));
            this.timers = [];
            
            // Store the player data AND map for the map to use
            window.gameData = {
                players: data.players || [],
                mapGrid: data.mapGrid || null
            };
            
            console.log('🗺️ DEBUG: Stored in window.gameData:', window.gameData.mapGrid ? 'YES' : 'NO');
            
            // Use the global phase change function
            window.changePhase('playing');
        });

        this.networkManager.on('error', (data) => {
            console.error('❌ Network error:', data);
            this.lobbyStore.setState({
                ui: { ...this.lobbyStore.getState().ui, error: data.message || 'An error occurred. Please try again.' }
            });
        });
        
        // Handle timer expiration (kick back to home OR reset)
        this.networkManager.on('timerExpired', (data) => {
            console.log('⏰ Timer event received:', data);
            
            // Clear local timers
            this.timers.forEach(timer => clearInterval(timer));
            this.timers = [];
            
            if (data.type === 'PLAYER_LEFT_RESET') {
                // 🔧 NEW: Player left, timers reset but stay in room
                console.log('🔄 Player left - timers reset, staying in room');
                
                this.lobbyStore.setState({
                    ui: { 
                        ...this.lobbyStore.getState().ui, 
                        isReadyCountdown: false,
                        countdownMessage: data.message || 'Timers reset. Waiting for ready players...',
                        error: null
                    },
                    timer: {
                        countdownTimer: 0
                    }
                });
                
                // Clear the message after a few seconds
                setTimeout(() => {
                    const currentState = this.lobbyStore.getState();
                    if (currentState.ui.countdownMessage === (data.message || 'Timers reset. Waiting for ready players...')) {
                        this.lobbyStore.setState({
                            ui: { 
                                ...currentState.ui, 
                                countdownMessage: '' 
                            }
                        });
                    }
                }, 3000);
                
            } else if (data.type === 'WAITING_FOR_PLAYERS') {
                // 🔧 NEW: Only 1 player remaining, clear countdown but stay in room
                console.log('⏳ Only 1 player remaining - clearing countdown');
                
                this.lobbyStore.setState({
                    ui: { 
                        ...this.lobbyStore.getState().ui, 
                        isReadyCountdown: false,
                        countdownMessage: data.message || 'Waiting for more players...',
                        error: null
                    },
                    timer: {
                        countdownTimer: 0
                    }
                });
                
            } else {
                // 🔧 ORIGINAL: Time actually expired, go back to nickname screen
                console.log('⏰ Timer actually expired - going back to home');
                
                this.lobbyStore.setState({
                    ui: { 
                        ...this.lobbyStore.getState().ui, 
                        currentView: 'nickname', 
                        players: [], 
                        isReadyCountdown: false, 
                        countdownMessage: '',
                        error: data.message || 'Time expired! Please try again.' 
                    },
                    timer: {
                        countdownTimer: 0
                    }
                });
            }
        });

        console.log('✅ Network handlers set up complete');
    }

    // Timer using silent Store updates + UI updates for countdown state
    startServerTimer(duration, serverTimestamp, message) {
        console.log('⏰ Starting synchronized timer:', duration, 'ms');
        
        const now = Date.now();
        const elapsed = now - serverTimestamp;
        const remaining = Math.max(0, duration - elapsed);
        
        // Set UI state (triggers render) and timer value separately
        this.lobbyStore.setState({
            ui: {
                ...this.lobbyStore.getState().ui,
                isReadyCountdown: false,
                countdownMessage: message
            },
            timer: {
                countdownTimer: remaining
            }
        });
        
        // Clear existing timers
        this.timers.forEach(timer => clearInterval(timer));
        this.timers = [];
        
        // Silent timer updates with display updates
        let currentTimer = remaining;
        let lastDisplaySecond = Math.ceil(remaining / 1000);
        
        const interval = setInterval(() => {
            currentTimer -= 100;
            const currentSecond = Math.ceil(currentTimer / 1000);
            
            // Use setSilent to update ONLY timer value
            this.lobbyStore.setSilent({
                timer: {
                    countdownTimer: currentTimer
                }
            });
            
            // Update display when seconds change
            if (currentSecond !== lastDisplaySecond) {
                this.updateTimerDisplay();
                lastDisplaySecond = currentSecond;
            }
            
            if (currentTimer <= 0) {
                clearInterval(interval);
                console.log('⏰ Client timer finished');
                this.updateTimerDisplay();
            }
        }, 100);
        
        this.timers.push(interval);
    }

    // Ready countdown - TRIGGERS RENDER for UI state
    startReadyCountdown(duration, serverTimestamp, message) {
        console.log('🚀 Starting ready countdown:', duration, 'ms');
        console.log('🔧 DEBUG: Setting isReadyCountdown = true');
        
        const now = Date.now();
        const elapsed = now - serverTimestamp;
        const remaining = Math.max(0, duration - elapsed);
        
        // Set UI state (TRIGGERS RENDER) and timer value
        this.lobbyStore.setState({
            ui: {
                ...this.lobbyStore.getState().ui,
                isReadyCountdown: true,                                    // TRIGGERS RENDER
                countdownMessage: message || 'All players ready! Game starting soon...'
            },
            timer: {
                countdownTimer: remaining
            }
        });
        
        console.log('🔧 DEBUG: Timer state set:', this.lobbyStore.getState());
        
        // Clear existing timers
        this.timers.forEach(timer => clearInterval(timer));
        this.timers = [];
        
        // Silent countdown updates with display updates
        let currentTimer = remaining;
        let lastDisplaySecond = Math.ceil(remaining / 1000);
        
        const interval = setInterval(() => {
            currentTimer -= 100;
            const currentSecond = Math.ceil(currentTimer / 1000);
            
            // Silent update for timer value only
            this.lobbyStore.setSilent({
                timer: {
                    countdownTimer: currentTimer
                }
            });
            
            // Update display when seconds change
            if (currentSecond !== lastDisplaySecond) {
                this.updateTimerDisplay();
                lastDisplaySecond = currentSecond;
                
                // Add exciting effects for final seconds
                if (currentSecond <= 3 && currentSecond > 0) {
                    console.log(`🚀 READY COUNTDOWN: ${currentSecond}!`);
                }
            }
            
            if (currentTimer <= 0) {
                clearInterval(interval);
                console.log('🚀 Ready countdown finished - game should start!');
                console.log('🔧 DEBUG: Setting isReadyCountdown = false');
                
                // Final state update (TRIGGERS RENDER)
                this.lobbyStore.setState({
                    ui: {
                        ...this.lobbyStore.getState().ui,
                        isReadyCountdown: false
                    },
                    timer: {
                        countdownTimer: 0
                    }
                });
            }
        }, 100);
        
        this.timers.push(interval);
    }

    // Enhanced timer display with ready countdown styling
    updateTimerDisplay() {
        // Update regular timer display
        const regularTimerElement = document.querySelector('.timer-display');
        if (regularTimerElement && !this.isReadyCountdown && this.countdownTimer > 0) {
            const seconds = Math.ceil(this.countdownTimer / 1000);
            regularTimerElement.textContent = `⏰ Timer: ${seconds}s remaining`;
        }
        
        // Update ready countdown timer display with excitement
        const readyTimerElement = document.querySelector('.ready-countdown-timer');
        if (readyTimerElement && this.isReadyCountdown) {
            const seconds = Math.ceil(this.countdownTimer / 1000);
            
            // Add excitement for final countdown
            if (seconds <= 3) {
                readyTimerElement.textContent = `🔥 ${seconds}! 🔥`;
                readyTimerElement.style.fontSize = '28px';
                readyTimerElement.style.color = '#ff4444';
                readyTimerElement.style.fontWeight = 'bold';
            } else {
                readyTimerElement.textContent = `🚀 Starting in ${seconds}s`;
                readyTimerElement.style.fontSize = '24px';
                readyTimerElement.style.color = '#ffff00';
                readyTimerElement.style.fontWeight = 'bold';
            }
        }
    }

    // Add this method to handle the 10-second final countdown
    startFinalCountdown(duration, serverTimestamp, message) {
        console.log('🚀 Starting final countdown:', duration, 'ms');
        
        const now = Date.now();
        const elapsed = now - serverTimestamp;
        const remaining = Math.max(0, duration - elapsed);
        
        // Set countdown state
        this.lobbyStore.setState({
            ui: {
                ...this.lobbyStore.getState().ui,
                isReadyCountdown: true,
                countdownMessage: message || 'Game starting soon!'
            },
            timer: {
                countdownTimer: remaining
            }
        });
        
        // Clear existing timers
        this.timers.forEach(timer => clearInterval(timer));
        this.timers = [];
        
        // Start countdown with visual effects
        let currentTimer = remaining;
        let lastDisplaySecond = Math.ceil(remaining / 1000);
        
        const interval = setInterval(() => {
            currentTimer -= 100;
            const currentSecond = Math.ceil(currentTimer / 1000);
            
            // Silent update timer value
            this.lobbyStore.setSilent({
                timer: { countdownTimer: currentTimer }
            });
            
            // Update display when seconds change
            if (currentSecond !== lastDisplaySecond) {
                this.updateTimerDisplay();
                lastDisplaySecond = currentSecond;
                
                // Extra effects for final countdown
                if (currentSecond <= 5 && currentSecond > 0) {
                    console.log(`🚀 FINAL COUNTDOWN: ${currentSecond}!`);
                }
            }
            
            if (currentTimer <= 0) {
                clearInterval(interval);
                console.log('🚀 Final countdown finished!');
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
                        // Update the store silently (no re-render triggers)
                        this.lobbyStore.setSilent({
                            ui: { ...this.lobbyStore.getState().ui, nickname: e.target.value }
                        });
                        // Store the value directly without triggering Store subscription
                        console.log('🔤 Nickname updated silently:', e.target.value);
                    }
                }),
                joinButton, // Use the created button
                DOM.createElement('button', {
                    class: 'auto-name-btn',
                    onclick: () => {
                        const randomName = this.generateRandomNickname();
                        
                        // Update store silently
                        this.lobbyStore.setSilent({
                            ui: { ...this.lobbyStore.getState().ui, nickname: randomName }
                        });
                        
                        // Update the input field directly
                        const inputField = document.querySelector('.nickname-input');
                        if (inputField) {
                            inputField.value = randomName;
                        }
                        
                        console.log('🎲 Generated random name:', randomName);
                    }
                }, ['🎲 Generate Random Name'])
            ])
        ]);
    }

    // Task 13: Implement waiting room with player counter
    renderWaitingRoom() {
        const state = this.lobbyStore.getState();
        const playerCount = state.ui.players.length;
        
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
            
            // Players section
            DOM.createElement('div', { class: 'players-section', key: 'players' }, [
                DOM.createElement('h3', { key: 'players-title' }, ['Connected Players:']),
                DOM.createElement('div', { class: 'players-grid', key: 'players-grid' }, 
                    state.ui.players.map((player, index) => 
                        DOM.createElement('div', { 
                            class: `player-card ${player.isReady ? 'ready' : 'not-ready'}`,
                            key: `player-${player.id || index}`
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

            // Ready status with countdown UI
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
        console.log('🎨 RENDER: currentView =', this.currentView);
        console.log('🎨 RENDER: isReadyCountdown =', this.isReadyCountdown);
        console.log('🎨 RENDER: countdownTimer =', this.countdownTimer);
        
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
            ui: {
                currentView: 'nickname',
                nickname: '',
                players: [],
                error: null,
                isConnecting: false,
                isReadyCountdown: false,    // MOVED HERE
                countdownMessage: ''        // MOVED HERE
            },
            timer: {
                countdownTimer: 0
            }
        });
    }

    // 🔧 FIXED: Leave the current room
    leaveRoom() {
        try {
            console.log('🚪 Leaving room...');
            
            // Clear all timers
            this.timers.forEach(timer => {
                clearInterval(timer);
                clearTimeout(timer);
            });
            this.timers = [];
            
            // 🔧 FIX: Reset state using setters (not direct assignment)
            this.countdownTimer = 0;
            this.players = [];
            this.currentView = 'nickname';
            this.nickname = '';
            this.error = null;
            this.isConnecting = false;
            this.isReadyCountdown = false;
            this.countdownMessage = '';
            
            // Leave room via network
            if (this.networkManager) {
                this.networkManager.leaveRoom();
            }
            
            console.log('✅ Left room successfully');
            
            // Force re-render to show nickname input
            if (this.onUpdate) {
                this.onUpdate();
            }
            
        } catch (error) {
            console.error('❌ Failed to leave room:', error);
            this.error = 'Failed to leave room. Please refresh the page.';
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
            
            // Enhanced status messages
            DOM.createElement('div', { class: 'ready-message' }, [
                allReady && playerCount >= 2
                    ? '🚀 All players ready! Starting game countdown...'
                    : playerCount < 2 
                        ? '⏳ Waiting for more players to join...'
                        : '⏳ Waiting for all players to be ready... (or 20s timer will expire)'
            ]),
            
            // Show countdown if active
            this.isReadyCountdown ? DOM.createElement('div', { class: 'ready-countdown-section' }, [
                DOM.createElement('div', { class: 'ready-countdown-message' }, [
                    allReady 
                        ? 'All players ready! Game starting soon...'
                        : this.countdownMessage || 'Game starting soon...'
                ]),
                DOM.createElement('div', { class: 'ready-countdown-timer' }, [
                    `🚀 Starting in ${Math.ceil(this.countdownTimer / 1000)}s`
                ])
            ]) : null,
            
            // Show regular timer if running and NOT in ready countdown
            this.countdownTimer > 0 && !this.isReadyCountdown ? DOM.createElement('div', { class: 'timer-display' }, [
                `⏰ Timer: ${Math.ceil(this.countdownTimer / 1000)}s remaining`
            ]) : null
        ].filter(Boolean));
    }

    // Enhanced timer display with better messaging
    renderTimerDisplay() {
        const state = this.lobbyStore.getState();
        const timer = state.timer.countdownTimer;
        const isCountdown = state.ui.isReadyCountdown;
        const countdownMessage = state.ui.countdownMessage;
        
        if (countdownMessage) {
            return DOM.createElement('div', { 
                class: 'timer-message',
                style: 'background: rgba(255, 165, 0, 0.2); border: 2px solid orange; padding: 10px; margin: 10px 0; border-radius: 5px; text-align: center; font-weight: bold; color: orange;'
            }, [countdownMessage]);
        }
        
        if (timer > 0) {
            const seconds = Math.ceil(timer / 1000);
            
            if (isCountdown) {
                return DOM.createElement('div', { 
                    class: 'ready-countdown-timer',
                    style: seconds <= 3 ? 'font-size: 28px; color: #ff4444; font-weight: bold; text-align: center; padding: 20px;' : 'font-size: 24px; color: #ffff00; font-weight: bold; text-align: center; padding: 15px;'
                }, [
                    seconds <= 3 ? `🔥 ${seconds}! 🔥` : `🚀 Starting in ${seconds}s`
                ]);
            } else {
                return DOM.createElement('div', { 
                    class: 'timer-display',
                    style: 'text-align: center; padding: 10px; color: #00ff00;'
                }, [
                    `⏰ Timer: ${seconds}s remaining`
                ]);
            }
        }
        
        return null;
    }
} 