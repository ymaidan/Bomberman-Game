// src/ui/Lobby.js
import { StateError } from '../../framework/core/errors.js';
import NetworkManager from '../ws/NetworkManager.js';
import { createLobbyStore, setupLobbyStoreSubscription } from './stores/LobbyStore.js';
import { LobbyTimerManager } from './managers/LobbyTimerManager.js';
import { LobbyNetworkHandler } from './handlers/LobbyNetworkHandler.js';
import { LobbyRenderer } from './renderers/LobbyRenderer.js';

export default class Lobby {
    constructor(gameState) {
        this.gameState = gameState;
        
        this.lobbyStore = createLobbyStore();
        
        setupLobbyStoreSubscription(this.lobbyStore, () => {
            if (this.onUpdate) {
                this.onUpdate();
            }
        });
        
        this.networkManager = new NetworkManager();
        this.timerManager = new LobbyTimerManager(this.lobbyStore);
        this.networkHandler = new LobbyNetworkHandler(this.networkManager, this.lobbyStore, this.timerManager);
        this.renderer = new LobbyRenderer(this.lobbyStore, this.networkManager);
        
        this.networkHandler.setupHandlers();
        this.connectToServer();
    }

    get currentView() { return this.lobbyStore.getState().ui.currentView; }
    get nickname() { return this.lobbyStore.getState().ui.nickname; }
    get players() { return this.lobbyStore.getState().ui.players; }
    get error() { return this.lobbyStore.getState().ui.error; }
    get isConnecting() { return this.lobbyStore.getState().ui.isConnecting; }

    async connectToServer() {
        try {
            console.log('🔗 Attempting to connect to server...');
            this.lobbyStore.setState({ ui: { ...this.lobbyStore.getState().ui, isConnecting: true, error: null } });
            
            await this.networkManager.connect();
            console.log('✅ Connected to server successfully');
            
            this.lobbyStore.setState({ ui: { ...this.lobbyStore.getState().ui, isConnecting: false } });
            
        } catch (error) {
            console.error('❌ Failed to connect to server:', error);
            const frameworkError = new StateError('Failed to connect to server. Please refresh the page.');
            this.lobbyStore.setState({ 
                ui: { ...this.lobbyStore.getState().ui, error: frameworkError.message, isConnecting: false } 
            });
        }
    }

    render() {
        console.log('🎨 RENDER: currentView =', this.currentView);
        
        if (this.currentView === 'nickname') {
            return this.renderer.renderNicknameScreen(
                this.isConnecting,
                this.error,
                this.nickname,
                () => this.joinGame(),
                () => this.connectToServer()
            );
        } else {
            return this.renderer.renderWaitingRoom(
                this.players,
                () => this.leaveRoom()
            );
        }
    }

    joinGame() {
        try {
            console.log('🎮 Join Game clicked!');
            
            let finalNickname = this.nickname.trim();
            if (!finalNickname) {
                finalNickname = this.renderer.generateRandomNickname();
                this.lobbyStore.setState({
                    ui: { ...this.lobbyStore.getState().ui, nickname: finalNickname }
                });
            }
            
            console.log('🎮 Attempting to join with nickname:', finalNickname);
            console.log('🎮 NetworkManager connected:', this.networkManager.isConnected);
            
            if (!this.networkManager.isConnected) {
                console.error('❌ Not connected to server!');
                this.lobbyStore.setState({
                    ui: { ...this.lobbyStore.getState().ui, error: 'Not connected to server. Please refresh the page.' }
                });
                return;
            }
            
            console.log('🎮 Sending JOIN_ROOM message...');
            this.networkManager.joinRoom(finalNickname);
            
        } catch (error) {
            console.error('❌ Failed to join game:', error);
            this.lobbyStore.setState({
                ui: { ...this.lobbyStore.getState().ui, error: 'Failed to join game. Please try again.' }
            });
        }
    }

    leaveRoom() {
        try {
            console.log('🚪 Leaving room...');
            
            this.timerManager.clearAllTimers();
            
            this.lobbyStore.setState({
                ui: {
                    ...this.lobbyStore.getState().ui,
                    currentView: 'nickname',
                    nickname: '',
                    players: [],
                    error: null,
                    isConnecting: false,
                    isReadyCountdown: false,
                    countdownMessage: ''
                },
                timer: {
                    countdownTimer: 0
                }
            });
            
            if (this.networkManager) {
                this.networkManager.leaveRoom();
            }
            
            console.log('✅ Left room successfully');
            
            if (this.onUpdate) {
                this.onUpdate();
            }
            
        } catch (error) {
            console.error('❌ Failed to leave room:', error);
            this.lobbyStore.setState({
                ui: { ...this.lobbyStore.getState().ui, error: 'Failed to leave room. Please refresh the page.' }
            });
        }
    }

    destroy() {
        this.timerManager.destroy();
        this.networkManager.disconnect();
        
        this.lobbyStore.setState({
            ui: {
                currentView: 'nickname',
                nickname: '',
                players: [],
                error: null,
                isConnecting: false,
                isReadyCountdown: false,
                countdownMessage: ''
            },
            timer: {
                countdownTimer: 0
            }
        });
    }
}