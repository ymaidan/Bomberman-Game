import { StateError, ErrorMessages } from './errors.js';

class Store {
    constructor(initialState = {}) {
        if (typeof initialState !== 'object') {
            throw new StateError(ErrorMessages.STATE.INVALID_STATE);
        }
        this.state = initialState;
        this.listeners = [];
        this.selectiveListeners = new Map(); // For selective subscriptions
        this.throttledNotification = null;
    }

    getState() {
        return this.state;
    }

    // Updates state and calls notify() - ENHANCED with silent option
    setState(newState, options = {}) {
        try {
            if (typeof newState !== 'object') {
                throw new StateError(ErrorMessages.STATE.INVALID_STATE);
            }
            
            const oldState = { ...this.state };
            this.state = { ...this.state, ...newState };
            
            // 🔧 FIX: Support silent updates to prevent re-render loops
            if (!options.silent) {
                if (options.throttle) {
                    this.throttledNotify(oldState, this.state);
                } else {
                    this.notify(oldState, this.state);
                }
            }
        } catch (error) {
            console.error('State update failed:', error);
            throw new StateError(ErrorMessages.STATE.STATE_UPDATE_FAILED);
        }
    }

    // Silent update (no notifications)
    setSilent(newState) {
        this.setState(newState, { silent: true });
    }

    // Throttled update (notifications are throttled)
    setThrottled(newState, delay = 16) {
        this.setState(newState, { throttle: delay });
    }

    // Subscribe to all changes
    subscribe(listener) {
        if (typeof listener !== 'function') {
            throw new StateError(ErrorMessages.STATE.INVALID_LISTENER);
        }
        this.listeners.push(listener);
        return () => {
            this.listeners = this.listeners.filter(l => l !== listener);
        };
    }

    // Subscribe to specific state keys only
    subscribeToKeys(keys, listener) {
        if (!Array.isArray(keys) || typeof listener !== 'function') {
            throw new StateError(ErrorMessages.STATE.INVALID_LISTENER);
        }
        
        const subscription = { keys, listener };
        this.selectiveListeners.set(listener, subscription);
        
        return () => {
            this.selectiveListeners.delete(listener);
        };
    }

    // Check if specific keys changed
    hasChanged(oldState, newState, keys) {
        return keys.some(key => {
            const oldValue = this.getNestedValue(oldState, key);
            const newValue = this.getNestedValue(newState, key);
            return JSON.stringify(oldValue) !== JSON.stringify(newValue);
        });
    }

    // Get nested value by key path (e.g., 'user.name')
    getNestedValue(obj, key) {
        return key.split('.').reduce((current, k) => current?.[k], obj);
    }

    // Throttled notification
    throttledNotify(oldState, newState, delay = 16) {
        if (this.throttledNotification) {
            clearTimeout(this.throttledNotification);
        }
        
        this.throttledNotification = setTimeout(() => {
            this.notify(oldState, newState);
            this.throttledNotification = null;
        }, delay);
    }

    // Enhanced notify with old/new state and selective listeners
    notify(oldState, newState) {
        // Notify general listeners
        this.listeners.forEach(listener => {
            try {
                listener(newState, oldState);
            } catch (error) {
                console.error('Listener notification failed:', error);
            }
        });

        // Notify selective listeners only if their keys changed
        this.selectiveListeners.forEach(({ keys, listener }) => {
            if (this.hasChanged(oldState, newState, keys)) {
                try {
                    listener(newState, oldState);
                } catch (error) {
                    console.error('Selective listener notification failed:', error);
                }
            }
        });
    }
}

export default Store; 