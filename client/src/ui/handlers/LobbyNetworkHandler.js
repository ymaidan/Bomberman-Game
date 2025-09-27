export class LobbyNetworkHandler {
    constructor(networkManager, lobbyStore, timerManager) {
        this.networkManager = networkManager;
        this.lobbyStore = lobbyStore;
        this.timerManager = timerManager;
    }

    setupHandlers() {
        this.networkManager.on('roomJoined', (data) => {
            this.lobbyStore.setState({
                ui: {
                    ...this.lobbyStore.getState().ui,
                    players: data.players,
                    currentView: 'waiting'
                }
            });
        });

        this.networkManager.on('playerJoined', (data) => {
            this.lobbyStore.setState({
                ui: {
                    ...this.lobbyStore.getState().ui,
                    players: data.players
                }
            });
        });

        this.networkManager.on('playerLeft', (data) => {
            this.lobbyStore.setState({
                ui: { ...this.lobbyStore.getState().ui, players: data.players }
            });
        });

        this.networkManager.on('roomLeft', (data) => {
            this.lobbyStore.setState({
                ui: {
                    ...this.lobbyStore.getState().ui,
                    currentView: 'nickname',
                    players: [],
                    nickname: ''
                }
            });
        });

        this.networkManager.on('gameStartTimer', (data) => {

            if (data.type === 'WAITING_FOR_PLAYERS') {
                this.timerManager.startServerTimer(data.duration, data.timestamp, 'Waiting for more players...');
            } else if (data.type === 'FINAL_COUNTDOWN') {
                this.timerManager.startFinalCountdown(data.duration, data.timestamp, data.message || 'Game starting soon!');
            }
        });

        this.networkManager.on('playerReady', (data) => {

            this.lobbyStore.setState({
                ui: {
                    ...this.lobbyStore.getState().ui,
                    players: data.players
                }
            });
        });

        this.networkManager.on('gameStart', (data) => {
            this.timerManager.clearAllTimers();

            window.gameData = {
                players: data.players || [],
                mapGrid: data.mapGrid || null
            };

            window.changePhase('playing');
        });

        this.networkManager.on('error', (data) => {
            console.error('❌ Network error:', data);
            this.lobbyStore.setState({
                ui: {
                    ...this.lobbyStore.getState().ui,
                    error: data.message || 'An error occurred. Please try again.'
                }
            });
        });

        this.networkManager.on('timerExpired', (data) => {
            this.timerManager.clearAllTimers();

            if (data.type === 'PLAYER_LEFT_RESET') {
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
    }
}