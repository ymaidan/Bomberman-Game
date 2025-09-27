export class LobbyTimerManager {
    constructor(lobbyStore) {
        this.lobbyStore = lobbyStore;
        this.timers = [];
    }

    clearAllTimers() {
        this.timers.forEach(timer => clearInterval(timer));
        this.timers = [];
    }

    startServerTimer(duration, serverTimestamp, message) {
        console.log('⏰ Starting synchronized timer:', duration, 'ms');
        
        const now = Date.now();
        const elapsed = now - serverTimestamp;
        const remaining = Math.max(0, duration - elapsed);
        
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
        
        this.clearAllTimers();
        
        let currentTimer = remaining;
        let lastDisplaySecond = Math.ceil(remaining / 1000);
        
        const interval = setInterval(() => {
            currentTimer -= 100;
            const currentSecond = Math.ceil(currentTimer / 1000);
            
            this.lobbyStore.setSilent({
                timer: {
                    countdownTimer: currentTimer
                }
            });
            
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

    startReadyCountdown(duration, serverTimestamp, message) {
        console.log('🚀 Starting ready countdown:', duration, 'ms');
        console.log('🔧 DEBUG: Setting isReadyCountdown = true');
        
        const now = Date.now();
        const elapsed = now - serverTimestamp;
        const remaining = Math.max(0, duration - elapsed);
        
        this.lobbyStore.setState({
            ui: {
                ...this.lobbyStore.getState().ui,
                isReadyCountdown: true,
                countdownMessage: message || 'All players ready! Game starting soon...'
            },
            timer: {
                countdownTimer: remaining
            }
        });
        
        console.log('🔧 DEBUG: Timer state set:', this.lobbyStore.getState());
        
        this.clearAllTimers();
        
        let currentTimer = remaining;
        let lastDisplaySecond = Math.ceil(remaining / 1000);
        
        const interval = setInterval(() => {
            currentTimer -= 100;
            const currentSecond = Math.ceil(currentTimer / 1000);
            
            this.lobbyStore.setSilent({
                timer: {
                    countdownTimer: currentTimer
                }
            });
            
            if (currentSecond !== lastDisplaySecond) {
                this.updateTimerDisplay();
                lastDisplaySecond = currentSecond;
                
                if (currentSecond <= 3 && currentSecond > 0) {
                    console.log(`🚀 READY COUNTDOWN: ${currentSecond}!`);
                }
            }
            
            if (currentTimer <= 0) {
                clearInterval(interval);
                console.log('🚀 Ready countdown finished - game should start!');
                console.log('🔧 DEBUG: Setting isReadyCountdown = false');
                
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

    startFinalCountdown(duration, serverTimestamp, message) {
        console.log('🚀 Starting final countdown:', duration, 'ms');
        
        const now = Date.now();
        const elapsed = now - serverTimestamp;
        const remaining = Math.max(0, duration - elapsed);
        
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
        
        this.clearAllTimers();
        
        let currentTimer = remaining;
        let lastDisplaySecond = Math.ceil(remaining / 1000);
        
        const interval = setInterval(() => {
            currentTimer -= 100;
            const currentSecond = Math.ceil(currentTimer / 1000);
            
            this.lobbyStore.setSilent({
                timer: { countdownTimer: currentTimer }
            });
            
            if (currentSecond !== lastDisplaySecond) {
                this.updateTimerDisplay();
                lastDisplaySecond = currentSecond;
                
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

    updateTimerDisplay() {
        const state = this.lobbyStore.getState();
        const isReadyCountdown = state.ui.isReadyCountdown;
        const countdownTimer = state.timer.countdownTimer;
        
        const regularTimerElement = document.querySelector('.timer-display');
        if (regularTimerElement && !isReadyCountdown && countdownTimer > 0) {
            const seconds = Math.ceil(countdownTimer / 1000);
            regularTimerElement.textContent = `⏰ Timer: ${seconds}s remaining`;
        }
        
        const readyTimerElement = document.querySelector('.ready-countdown-timer');
        if (readyTimerElement && isReadyCountdown) {
            const seconds = Math.ceil(countdownTimer / 1000);
            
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

    destroy() {
        this.clearAllTimers();
    }
}