import { RouterError, ErrorMessages } from './errors.js';

class Router {
    constructor(routes = {}) {
        if (!routes || typeof routes !== 'object') {
            throw new RouterError(ErrorMessages.ROUTER.INVALID_ROUTES);
        }
        this.routes = routes;
        this.listeners = [];

        // Initialize current route
        this.handleRoute();

        // Handle browser back/forward buttons without addEventListener
        const prevOnPopState = window.onpopstate;
        window.onpopstate = (ev) => {
            if (typeof prevOnPopState === 'function') {
                try { prevOnPopState.call(window, ev); } catch (err) { console.error(err); }
            }
            this.handleRoute();
        };
    }

    addRoute(path, component) {
        if (!path || typeof path !== 'string') {
            throw new RouterError(ErrorMessages.ROUTER.INVALID_ROUTE);
        }
        if (!component) {
            throw new RouterError(ErrorMessages.ROUTER.INVALID_COMPONENT);
        }
        this.routes[path] = component;
    }

    navigate(path) {
        try {
            if (!path || typeof path !== 'string') {
                throw new RouterError(ErrorMessages.ROUTER.INVALID_ROUTE);
            }
            window.history.pushState({}, '', path);
            this.handleRoute();
        } catch (error) {
            console.error('Navigation failed:', error);
            throw new RouterError(ErrorMessages.ROUTER.NAVIGATION_FAILED);
        }
    }

    handleRoute() {
        try {
            const path = window.location.pathname;
            
            // Check if route exists
            if (this.routes[path]) {
                this.currentRoute = this.routes[path];
            } else if (this.routes['/404']) {
                // Show 404 page if route not found
                this.currentRoute = this.routes['/404'];
            } else if (this.routes['/']) {
                // Fallback to home page
                this.currentRoute = this.routes['/'];
            } else {
                throw new RouterError(ErrorMessages.ROUTER.ROUTE_NOT_FOUND);
            }
            
            this.notify();
        } catch (error) {
            console.error('Route handling failed:', error);
            // Fallback to default route or show error page
            this.currentRoute = this.routes['/'] || null;
            this.notify();
        }
    }

    subscribe(listener) {
        if (typeof listener !== 'function') {
            throw new RouterError(ErrorMessages.STATE.INVALID_LISTENER);
        }
        this.listeners.push(listener);
        return () => {
            this.listeners = this.listeners.filter(l => l !== listener);
        };
    }

    notify() {
        this.listeners.forEach(listener => {
            try {
                listener(this.currentRoute);
            } catch (error) {
                console.error('Listener notification failed:', error);
            }
        });
    }

    getCurrentRoute() {
        return this.currentRoute;
    }

    // Add method to get all registered routes
    getRoutes() {
        return Object.keys(this.routes);
    }
}

export default Router;