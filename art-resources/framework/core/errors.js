// Custom error types for the framework
class FrameworkError extends Error {
    constructor(message) {
        super(message);
        this.name = 'FrameworkError';
    }
}

class RouterError extends FrameworkError {
    constructor(message) {
        super(message);
        this.name = 'RouterError';
    }
}

class StateError extends FrameworkError {
    constructor(message) {
        super(message);
        this.name = 'StateError';
    }
}

class DOMError extends FrameworkError {
    constructor(message) {
        super(message);
        this.name = 'DOMError';
    }
}

// Error messages
const ErrorMessages = {
    ROUTER: {
        INVALID_ROUTES: 'Invalid routes configuration provided',
        INVALID_ROUTE: 'Invalid route path provided',
        ROUTE_NOT_FOUND: 'Route not found',
        INVALID_COMPONENT: 'Invalid component provided for route',
        NAVIGATION_FAILED: 'Navigation failed'
    },
    STATE: {
        INVALID_STATE: 'Invalid state provided',
        STATE_UPDATE_FAILED: 'State update failed',
        INVALID_LISTENER: 'Invalid listener provided'
    },
    DOM: {
        INVALID_ELEMENT: 'Invalid element type provided',
        INVALID_ATTRIBUTES: 'Invalid attributes provided',
        RENDER_FAILED: 'Render operation failed',
        INVALID_CONTAINER: 'Invalid container element provided'
    }
};

export { FrameworkError, RouterError, StateError, DOMError, ErrorMessages }; 