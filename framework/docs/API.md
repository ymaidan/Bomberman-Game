# Mini Framework API Documentation

## Table of Contents

1. [DOM API](#dom-api)
   - [createElement](#createelement)
   - [render](#render)
   - [updateElement](#updateelement)

2. [Store API](#store-api)
   - [constructor](#store-constructor)
   - [getState](#getstate)
   - [setState](#setstate)
   - [subscribe](#subscribe)

3. [Router API](#router-api)
   - [constructor](#router-constructor)
   - [navigate](#navigate)
   - [getCurrentRoute](#getcurrentroute)
   - [subscribe](#router-subscribe)

4. [ServerRouter API](#serverrouter-api)
   - [constructor](#serverrouter-constructor)
   - [isValidRoute](#isvalidroute)
   - [getRoutes](#getroutes)

5. [Error Types](#error-types)
   - [FrameworkError](#frameworkerror)
   - [RouterError](#routererror)
   - [StateError](#stateerror)
   - [DOMError](#domerror)

## DOM API

### createElement

Creates a virtual DOM element.

```javascript
DOM.createElement(tag, attrs, children)
```

#### Parameters

- `tag` (string): HTML tag name
- `attrs` (object, optional): Element attributes and event handlers
- `children` (array, optional): Child elements or text nodes

#### Returns

- `VNode`: A virtual DOM node

#### Example

```javascript
const element = DOM.createElement('div', 
    { class: 'container', onClick: () => console.log('clicked') },
    ['Hello World']
);
```

### render

Renders a virtual DOM node into a container element.

```javascript
DOM.render(vnode, container)
```

#### Parameters

- `vnode` (VNode|string): The virtual DOM node to render
- `container` (HTMLElement): The container element

#### Returns

- `HTMLElement`: The rendered DOM element

#### Example

```javascript
const app = document.getElementById('app');
DOM.render(element, app);
```

### updateElement

Updates an existing DOM element with a new virtual node.

```javascript
DOM.updateElement(parent, newNode, oldNode, index)
```

#### Parameters

- `parent` (HTMLElement): Parent element
- `newNode` (VNode): New virtual node
- `oldNode` (VNode): Old virtual node
- `index` (number, optional): Child index

## Store API

### Store Constructor

Creates a new store instance.

```javascript
new Store(initialState)
```

#### Parameters

- `initialState` (object): Initial state object

#### Example

```javascript
const store = new Store({ count: 0 });
```

### getState

Returns the current state.

```javascript
store.getState()
```

#### Returns

- `object`: The current state

### setState

Updates the state and notifies subscribers.

```javascript
store.setState(newState)
```

#### Parameters

- `newState` (object): New state object

#### Example

```javascript
store.setState({ count: store.getState().count + 1 });
```

### subscribe

Subscribes to state changes.

```javascript
store.subscribe(listener)
```

#### Parameters

- `listener` (function): Callback function for state changes

#### Returns

- `function`: Unsubscribe function

#### Example

```javascript
const unsubscribe = store.subscribe((state) => {
    console.log('State updated:', state);
});
```

## Router API

### Router Constructor

Creates a new router instance.

```javascript
new Router(routes)
```

#### Parameters

- `routes` (object): Route definitions

#### Example

```javascript
const router = new Router({
    '/': HomeComponent,
    '/about': AboutComponent
});
```

### navigate

Navigates to a new route.

```javascript
router.navigate(path)
```

#### Parameters

- `path` (string): Target route path

#### Example

```javascript
router.navigate('/about');
```

### getCurrentRoute

Returns the current route component.

```javascript
router.getCurrentRoute()
```

#### Returns

- `function`: Current route component

### subscribe

Subscribes to route changes.

```javascript
router.subscribe(listener)
```

#### Parameters

- `listener` (function): Callback function for route changes

#### Returns

- `function`: Unsubscribe function

#### Example

```javascript
router.subscribe((route) => {
    console.log('Route changed:', route);
});
```

## ServerRouter API

### ServerRouter Constructor

Creates a new server-side router instance.

```javascript
new ServerRouter(routes)
```

#### Parameters

- `routes` (object): Route definitions

#### Example

```javascript
const serverRouter = new ServerRouter({
    '/': 'home',
    '/about': 'about'
});
```

### isValidRoute

Checks if a route is valid.

```javascript
serverRouter.isValidRoute(path)
```

#### Parameters

- `path` (string): Route path to check

#### Returns

- `boolean`: Whether the route is valid

#### Example

```javascript
if (serverRouter.isValidRoute('/about')) {
    // Handle valid route
}
```

### getRoutes

Returns an array of all registered routes.

```javascript
serverRouter.getRoutes()
```

#### Returns

- `string[]`: Array of route paths

## Error Types

### FrameworkError

Base error class for all framework errors.

### RouterError

Router-specific errors.

### StateError

State management errors.

### DOMError

DOM manipulation errors.

### Error Messages

```javascript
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
```
