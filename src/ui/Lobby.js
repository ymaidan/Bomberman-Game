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
            this.startTimerLogic();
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

        this.networkManager.on('gameStart', (data) => {
            console.log('🚀 Game starting!', data);
            this.gameState.setGamePhase('playing');
        });

        this.networkManager.on('error', (data) => {
            console.error('❌ Network error:', data);
            this.error = data.message || 'An error occurred. Please try again.';
            this.rerender();
        });
        
        console.log('✅ Network handlers set up complete');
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
                ])
            ]),
            
            // Task 13: Show connected players list with their nicknames
            DOM.createElement('div', { class: 'players-section' }, [
                DOM.createElement('h3', {}, ['Connected Players:']),
                DOM.createElement('div', { class: 'players-grid' }, 
                    this.players.map(player => 
                        DOM.createElement('div', { class: 'player-card' }, [
                            DOM.createElement('div', { class: 'player-avatar' }, ['👤']),
                            DOM.createElement('div', { class: 'player-name' }, [player.nikname || player.nickname])
                        ])
                    )
                )
            ]),

            // Task 13: Timer displays
            this.renderTimerSection(playerCount)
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
        setTimeout(() => {
            const playerCount = this.players.length;
            
            // README: "If there are 4 players before 20 seconds, 10 seconds timer starts"
            if (playerCount === 4) {
                this.startCountdown();
                return;
            }
            
            // README: "If more than 2 players and doesn't reach 4 before 20 seconds"
            if (playerCount >= 2) {
                this.startWaitTimer();
            }
        }, 100);
    }

    // Task 13: 20-second wait timer
    startWaitTimer() {
        this.waitTimer = 20000; // 20 seconds
        
        const interval = setInterval(() => {
            this.waitTimer -= 100;
            this.rerender();
            
            if (this.waitTimer <= 0) {
                clearInterval(interval);
                this.startCountdown();
            }
            
            // Check if 4 players joined during wait
            if (this.players.length === 4) {
                clearInterval(interval);
                this.waitTimer = 0;
                this.startCountdown();
            }
        }, 100);
        
        this.timers.push(interval);
    }

    // Task 13: 10-second countdown
    startCountdown() {
        this.countdownTimer = 10000; // 10 seconds
        this.waitTimer = 0;
        
        const interval = setInterval(() => {
            this.countdownTimer -= 100;
            this.rerender();
            
            if (this.countdownTimer <= 0) {
                clearInterval(interval);
                this.startGame();
            }
        }, 100);
        
        this.timers.push(interval);
    }

    // Task 13: Start the actual game
    startGame() {
        this.networkManager.playerReady();
        console.log('Player ready for game start!');
    }

    rerender() {
        if (this.onUpdate) {
            this.onUpdate();
        }
    }

    // Cleanup when component is destroyed
    destroy() {
        this.timers.forEach(timer => clearInterval(timer));
        this.networkManager.disconnect();
    }
} 