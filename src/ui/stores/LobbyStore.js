import { Store } from '../../../framework/index.js';

export function createLobbyStore() {
    return new Store({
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

export function setupLobbyStoreSubscription(store, onUpdate) {
    return store.subscribeToKeys(['ui'], (newState, oldState) => {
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
            if (onUpdate) {
                onUpdate();
            }
        } else {
            console.log('🔄 Only nickname changed, skipping re-render to preserve focus');
        }
    });
}