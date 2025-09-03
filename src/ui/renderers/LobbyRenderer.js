import { DOM } from '../../../framework/index.js';

export class LobbyRenderer {
    constructor(lobbyStore, networkManager) {
        this.lobbyStore = lobbyStore;
        this.networkManager = networkManager;
    }

    generateRandomNickname() {
        const adjectives = ['Cool', 'Fast', 'Smart', 'Epic', 'Super', 'Mega', 'Pro', 'Elite', 'Fire', 'Ice'];
        const nouns = ['Bomber', 'Player', 'Hero', 'Ninja', 'Master', 'Champion', 'Warrior', 'Legend', 'Star', 'Force'];
        const numbers = Math.floor(Math.random() * 999) + 1;
        
        const adjective = adjectives[Math.floor(Math.random() * adjectives.length)];
        const noun = nouns[Math.floor(Math.random() * nouns.length)];
        
        return `${adjective}${noun}${numbers}`;
    }

    renderNicknameScreen(isConnecting, error, nickname, onJoinGame, onConnectToServer) {
        if (isConnecting) {
            return DOM.createElement('div', { class: 'lobby-screen connecting' }, [
                DOM.createElement('div', { class: 'connecting-message' }, [
                    DOM.createElement('h2', {}, ['🔗 Connecting to server...']),
                    DOM.createElement('div', { class: 'loading-spinner' }, ['⏳'])
                ])
            ]);
        }

        if (error) {
            return DOM.createElement('div', { class: 'lobby-screen error' }, [
                DOM.createElement('div', { class: 'error-message' }, [
                    DOM.createElement('h2', {}, ['❌ Connection Error']),
                    DOM.createElement('p', {}, [error]),
                    DOM.createElement('button', {
                        onclick: () => {
                            this.lobbyStore.setState({
                                ui: { ...this.lobbyStore.getState().ui, error: null }
                            });
                            onConnectToServer();
                        }
                    }, ['🔄 Retry'])
                ])
            ]);
        }

        const joinButton = DOM.createElement('button', {
            class: 'join-btn active',
            onclick: () => {
                console.log('🎮 JOIN BUTTON CLICKED!');
                onJoinGame();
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
                    value: nickname,
                    oninput: (e) => {
                        this.lobbyStore.setSilent({
                            ui: { ...this.lobbyStore.getState().ui, nickname: e.target.value }
                        });
                        console.log('🔤 Nickname updated silently:', e.target.value);
                    }
                }),
                joinButton,
                DOM.createElement('button', {
                    class: 'auto-name-btn',
                    onclick: () => {
                        const randomName = this.generateRandomNickname();
                        
                        this.lobbyStore.setSilent({
                            ui: { ...this.lobbyStore.getState().ui, nickname: randomName }
                        });
                        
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

    renderWaitingRoom(players, onLeaveRoom) {
        const playerCount = players.length;
        
        return DOM.createElement('div', { class: 'lobby-screen', key: 'waiting-room' }, [
            DOM.createElement('div', { class: 'waiting-header', key: 'header' }, [
                DOM.createElement('h1', { key: 'title' }, ['💣 Waiting for Players 💣']),
                DOM.createElement('div', { class: 'player-counter', key: 'counter' }, [
                    `${playerCount}/4 Players Connected`
                ]),
                DOM.createElement('div', { class: 'button-container', key: 'buttons' }, [
                    this.createReadyButton(players),
                    DOM.createElement('button', {
                        class: 'leave-room-btn',
                        key: 'leave-btn',
                        onclick: onLeaveRoom
                    }, ['🚪 Leave Room'])
                ])
            ]),
            
            DOM.createElement('div', { class: 'players-section', key: 'players' }, [
                DOM.createElement('h3', { key: 'players-title' }, ['Connected Players:']),
                DOM.createElement('div', { class: 'players-grid', key: 'players-grid' }, 
                    players.map((player, index) => 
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

            this.renderReadyStatus(playerCount, players)
        ]);
    }

    createReadyButton(players) {
        const currentPlayer = players.find(p => p.id === this.networkManager.playerId);
        const isReady = currentPlayer ? currentPlayer.isReady : false;
        
        return DOM.createElement('button', {
            class: isReady ? 'unready-btn' : 'ready-btn',
            onclick: () => {
                console.log('🎮 Ready/Unready button clicked!');
                this.toggleReady(players);
            }
        }, [isReady ? '❌ Unready' : '✅ Ready']);
    }

    toggleReady(players) {
        try {
            if (!this.networkManager.isConnected || !this.networkManager.roomId) {
                console.error('❌ Not connected to room');
                this.lobbyStore.setState({
                    ui: { ...this.lobbyStore.getState().ui, error: 'Not connected to room' }
                });
                return;
            }
            
            const currentPlayer = players.find(p => p.id === this.networkManager.playerId);
            const isCurrentlyReady = currentPlayer ? currentPlayer.isReady : false;
            const newReadyState = !isCurrentlyReady;
            
            console.log(`🔄 Toggling ready state: ${isCurrentlyReady} → ${newReadyState}`);
            
            this.networkManager.playerReady(newReadyState);
            console.log('✅ Ready toggle sent to server');
            
        } catch (error) {
            console.error('❌ Failed to toggle ready:', error);
            this.lobbyStore.setState({
                ui: { ...this.lobbyStore.getState().ui, error: 'Failed to toggle ready. Please try again.' }
            });
        }
    }

    renderReadyStatus(playerCount, players) {
        const state = this.lobbyStore.getState();
        const readyPlayers = players.filter(p => p.isReady).length;
        const allReady = playerCount >= 2 && readyPlayers === playerCount;
        const isReadyCountdown = state.ui.isReadyCountdown;
        const countdownTimer = state.timer.countdownTimer;
        const countdownMessage = state.ui.countdownMessage;
        
        return DOM.createElement('div', { class: 'ready-status-section' }, [
            DOM.createElement('div', { class: 'ready-info' }, [
                `${readyPlayers}/${playerCount} players ready`
            ]),
            
            DOM.createElement('div', { class: 'ready-message' }, [
                allReady && playerCount >= 2
                    ? '🚀 All players ready! Starting game countdown...'
                    : playerCount < 2 
                        ? '⏳ Waiting for more players to join...'
                        : '⏳ Waiting for all players to be ready... (or 20s timer will expire)'
            ]),
            
            isReadyCountdown ? DOM.createElement('div', { class: 'ready-countdown-section' }, [
                DOM.createElement('div', { class: 'ready-countdown-message' }, [
                    allReady 
                        ? 'All players ready! Game starting soon...'
                        : countdownMessage || 'Game starting soon...'
                ]),
                DOM.createElement('div', { class: 'ready-countdown-timer' }, [
                    `🚀 Starting in ${Math.ceil(countdownTimer / 1000)}s`
                ])
            ]) : null,
            
            countdownTimer > 0 && !isReadyCountdown ? DOM.createElement('div', { class: 'timer-display' }, [
                `⏰ Timer: ${Math.ceil(countdownTimer / 1000)}s remaining`
            ]) : null
        ].filter(Boolean));
    }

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