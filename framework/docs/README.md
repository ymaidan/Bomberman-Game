# Mini Framework Documentation

A lightweight JavaScript framework for building web applications with DOM abstraction, state management, and routing capabilities.

## Table of Contents

1. [Getting Started](#getting-started)
   - [Installation](#installation)
   - [Quick Start](#quick-start)
   - [Basic Usage](#basic-usage)

2. [Core Concepts](#core-concepts)
   - [Virtual DOM](#virtual-dom)
   - [State Management](#state-management)
   - [Routing](#routing)
   - [Error Handling](#error-handling)

3. [Examples](#examples)
   - [Basic Counter](#basic-counter)
   - [TodoMVC](#todomvc)

4. [Best Practices](#best-practices)
   - [Performance Tips](#performance-tips)
   - [Code Organization](#code-organization)
   - [Error Handling](#error-handling)

5. [API Reference](#api-reference)
   - [DOM API](#dom-api)
   - [Store API](#store-api)
   - [Router API](#router-api)
   - [ServerRouter API](#serverrouter-api)

## Getting Started

### Installation

1. Clone the repository:

```bash
git clone https://github.com/yourusername/mini-framework.git
cd mini-framework
```

2. Install dependencies:

```bash
npm install
```

3. Start the development server with the available examples:

```bash
# Run the default example (TodoMVC)
node server.js

# Run a specific example
node server.js <example-name>
```

Available examples:
- `todoMVC`: Full TodoMVC implementation
- `basic-test`: Simple counter example

### Quick Start

Create a new project:

1. Navigate to your project folder:
```bash
cd project
```

2. Start building your application:
```javascript
import { DOM, Store, Router } from '../src/index.js';

// Create a store
const store = new Store({ count: 0 });

// Create a component
const Counter = () => {
    return DOM.createElement('div', { class: 'counter' }, [
        DOM.createElement('h1', {}, [`Count: ${store.getState().count}`]),
        DOM.createElement('button', {
            onClick: () => store.setState({ count: store.getState().count + 1 })
        }, ['Increment'])
    ]);
};

// Render the component
const app = document.getElementById('app');
DOM.render(Counter(), app);
```

### Basic Usage

The framework provides three main features:

1. **Virtual DOM**: For efficient DOM manipulation
2. **State Management**: For managing application state
3. **Routing**: For handling navigation

## Core Concepts

### Virtual DOM

The framework provides a virtual DOM implementation for efficient DOM manipulation.

#### Creating Elements

```javascript
// Basic element
const div = DOM.createElement('div', { class: 'container' }, ['Hello World']);

// Element with children
const container = DOM.createElement('div', { class: 'container' }, [
    DOM.createElement('h1', {}, ['Title']),
    DOM.createElement('p', {}, ['Content'])
]);

// Element with event handlers
const button = DOM.createElement('button', {
    onClick: () => console.log('clicked'),
    class: 'btn'
}, ['Click Me']);
```

#### Attributes

- Regular attributes: `{ class: 'container', id: 'main' }`
- Event handlers: `{ onClick: () => {}, onMouseOver: () => {} }`
- Style: `{ style: 'color: red; font-size: 16px' }`

### State Management

The framework includes a simple state management system.

```javascript
// Create a store
const store = new Store({
    count: 0,
    todos: []
});

// Get state
const state = store.getState();

// Update state
store.setState({ count: state.count + 1 });

// Subscribe to state changes
store.subscribe((newState) => {
    console.log('State updated:', newState);
});
```

### Routing

The framework provides both client-side and server-side routing capabilities.

#### Client-Side Routing

Basic client-side routing implementation for handling navigation within the application.

```javascript
// Define routes
const router = new Router({
    '/': HomeComponent,
    '/about': AboutComponent,
    '/404': NotFoundComponent
});

// Navigate programmatically
router.navigate('/about');

// Get current route
const currentRoute = router.getCurrentRoute();

// Subscribe to route changes
router.subscribe((route) => {
    console.log('Route changed:', route);
});
```

#### Server-Side Routing

Server-side routing for handling direct URL access and page refreshes.

```javascript
// Server-side router configuration
const serverRouter = new ServerRouter({
    '/': 'home',
    '/about': 'about',
    '/404': 'notFound'
});

// Check if a route is valid
if (serverRouter.isValidRoute(path)) {
    // Handle valid route
} else {
    // Handle 404
}
```

The server-side router ensures:

- Proper handling of direct URL access
- 404 responses for invalid routes
- Consistent routing between client and server
- Support for page refreshes on any valid route

## Examples

### Basic Counter

Run with: `node server.js basic-test`

### TodoMVC

Run with: `node server.js todoMVC`

## Best Practices

### Performance Tips

1. Use keys for list items
2. Minimize state updates
3. Clean up event listeners
4. Use efficient DOM operations
5. Keep state as flat as possible

### Code Organization

1. Keep components small and focused
2. Use composition for complex UIs
3. Separate business logic from UI components

### Error Handling

1. Always wrap framework operations in try-catch
2. Handle specific error types appropriately
3. Provide meaningful error messages
4. Log errors for debugging

## API Reference

The framework provides several core APIs:

### DOM API
- `DOM.createElement(tag, props, children)`: Create virtual DOM elements
- `DOM.render(element, container)`: Render elements to the DOM

### Store API
- `new Store(initialState)`: Create a new store
- `store.getState()`: Get current state
- `store.setState(newState)`: Update state
- `store.subscribe(callback)`: Subscribe to state changes

### Router API
- `new Router(routes)`: Create a new router
- `router.navigate(path)`: Navigate to a route
- `router.getCurrentRoute()`: Get current route
- `router.subscribe(callback)`: Subscribe to route changes

### ServerRouter API
- `new ServerRouter(routes)`: Create a server-side router
- `serverRouter.isValidRoute(path)`: Check if a route is valid

For detailed API documentation and examples, please refer to the [API Documentation](API.md) or the source code in the `src` directory.
