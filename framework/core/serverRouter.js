class ServerRouter {
    constructor(routes = {}) {
        this.routes = routes;
    }

    addRoute(path, component) {
        this.routes[path] = component;
    }

    getRoutes() {
        return Object.keys(this.routes);
    }

    isValidRoute(path) {
        return this.routes.hasOwnProperty(path);
    }
}

export default ServerRouter; 