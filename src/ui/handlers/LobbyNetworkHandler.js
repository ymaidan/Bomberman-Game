export class LobbyNetworkHandler {
    constructor(networkManager, lobbyStore, timerManager) {
        this.networkManager = networkManager;
        this.lobbyStore = lobbyStore;
        this.timerManager = timerManager;
    }

    setupHandlers() {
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
            this.lobbyStore.setState({ 
                ui: { ...this.lobbyStore.getState().ui, players: data.players } 
            });
        });

        this.networkManager.on('roomLeft', (data) => {
            console.log('🚪 You left the room:', data);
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
            console.log('⏰ Server timer started:', data);
            
            if (data.type === 'WAITING_FOR_PLAYERS') {
                console.log('⏰ 20-second wait timer started');
                this.timerManager.startServerTimer(data.duration, data.timestamp, 'Waiting for more players...');
            } else if (data.type === 'FINAL_COUNTDOWN') {
                console.log('🚀 10-second final countdown started!');
                this.timerManager.startFinalCountdown(data.duration, data.timestamp, data.message || 'Game starting soon!');
            }
        });

        this.networkManager.on('playerReady', (data) => {
            console.log('✅ Player ready update:', data);
            console.log(`📊 Ready status: ${data.readyCount}/${data.totalCount} players ready`);
            
            this.lobbyStore.setState({ 
                ui: { 
                    ...this.lobbyStore.getState().ui, 
                    players: data.players 
                } 
            });
            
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
                console.table(data.mapGrid);
            }
            
            this.timerManager.clearAllTimers();
            
            window.gameData = {
                players: data.players || [],
                mapGrid: data.mapGrid || null
            };
            
            console.log('🗺️ DEBUG: Stored in window.gameData:', window.gameData.mapGrid ? 'YES' : 'NO');
            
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
            console.log('⏰ Timer event received:', data);
            
            this.timerManager.clearAllTimers();
            
            if (data.type === 'PLAYER_LEFT_RESET') {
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
}