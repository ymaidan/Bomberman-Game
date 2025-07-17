// src/ui/Lobby.js
import { DOM } from '../../framework/index.js';

export default class Lobby {
    constructor(gameState) {
        this.gameState = gameState;
        this.currentView = 'nickname';
        this.nickname = '';
        this.waitTimer = 0;
        this.countdownTimer = 0;
        this.timers = [];
        this.setupEventListeners();
    }

    setupEventListeners() {
        document.addEventListener('input', (e) => {
            if (e.target.placeholder === 'Enter your nickname') {
                this.nickname = e.target.value;
                // REMOVED: this.rerender(); - This was causing the issue
                
                // Instead, just update the button state
                this.updateJoinButton();
            }
        });

        document.addEventListener('click', (e) => {
            if (e.target.textContent === '🎮 Join Game' && this.nickname) {
                this.joinGame();
            }
        });
    }

    // Update only the join button without full rerender
    updateJoinButton() {
        const button = document.querySelector('.join-btn');
        if (button) {
            if (this.nickname.trim()) {
                button.className = 'join-btn active';
                button.disabled = false;
            } else {
                button.className = 'join-btn disabled';
                button.disabled = true;
            }
        }
    }

    // Task 13: Create nickname entry screen
    renderNicknameScreen() {
        return DOM.createElement('div', { class: 'lobby-screen' }, [
            DOM.createElement('div', { class: 'game-logo' }, [
                DOM.createElement('h1', {}, ['💣 BOMBERMAN DOM 💣'])
            ]),
            DOM.createElement('div', { class: 'nickname-container' }, [
                DOM.createElement('h2', {}, ['Enter Your Nickname']),
                DOM.createElement('input', {
                    type: 'text',
                    class: 'nickname-input',
                    placeholder: 'Enter your nickname',
                    maxlength: '12',
                    oninput: (e) => {
                        this.nickname = e.target.value;
                        this.updateJoinButton();
                    }
                }),
                DOM.createElement('button', {
                    class: this.nickname ? 'join-btn active' : 'join-btn disabled',
                    disabled: !this.nickname,
                    onclick: () => this.joinGame()
                }, ['🎮 Join Game'])
            ])
        ]);
    }

    // Task 13: Implement waiting room with player counter
    renderWaitingRoom() {
        const players = this.gameState.getState().players;
        const playerCount = players.length;
        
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
                    players.map(player => 
                        DOM.createElement('div', { class: 'player-card' }, [
                            DOM.createElement('div', { class: 'player-avatar' }, ['👤']),
                            DOM.createElement('div', { class: 'player-name' }, [player.nickname])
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
        // Get the actual value from the input field
        const input = document.querySelector('.nickname-input');
        if (input && input.value.trim()) {
            this.nickname = input.value.trim();
            
            this.gameState.addPlayer({
                id: Date.now(),
                nickname: this.nickname
            });
            
            this.currentView = 'waiting';
            this.startTimerLogic();
            this.rerender();
        }
    }

    // Task 13: Timer logic (README requirements)
    startTimerLogic() {
        setTimeout(() => {
            const playerCount = this.gameState.getState().players.length;
            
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
            if (this.gameState.getState().players.length === 4) {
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
        this.gameState.setGamePhase('playing');
        console.log('Game Starting!');
    }

    rerender() {
        // Notify that re-render is needed
        if (this.onUpdate) {
            this.onUpdate();
        }
    }
} 