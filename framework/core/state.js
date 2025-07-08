import { StateError, ErrorMessages } from './errors.js';

class Store {
    constructor(initialState = {}) {
        if (typeof initialState !== 'object') {
            throw new StateError(ErrorMessages.STATE.INVALID_STATE);
        }
        this.state = initialState;
        // Array to hold functions that react to state changes when setState() is called 
        this.listeners = [];
    }

    getState() {
        return this.state;
    }

    // Updates state and calls notify()
    setState(newState) {
        try {
            if (typeof newState !== 'object') {
                throw new StateError(ErrorMessages.STATE.INVALID_STATE);
            }
            this.state = { ...this.state, ...newState };
            this.notify();
        } catch (error) {
            console.error('State update failed:', error);
            throw new StateError(ErrorMessages.STATE.STATE_UPDATE_FAILED);
        }
    }

    // Adds fn to the listeners[] array
    subscribe(listener) {
        if (typeof listener !== 'function') {
            throw new StateError(ErrorMessages.STATE.INVALID_LISTENER);
        }
        this.listeners.push(listener);
        return () => {
            this.listeners = this.listeners.filter(l => l !== listener);
        };
    }

    // Runs all listeners[] functions with the updated state
    notify() {
        this.listeners.forEach(listener => {
            try {
                listener(this.state);
            } catch (error) {
                console.error('Listener notification failed:', error);
            }
        });
    }
}

export default Store; 