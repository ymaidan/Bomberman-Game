import { DOMError, ErrorMessages } from './errors.js';

// Custom event delegation system - NO addEventListener anywhere
class EventDelegator {
    constructor() {
        this.eventHandlers = new Map(); // Map<eventType, Array<{element, handler}>>
        this.isInitialized = false;
    }

    // Normalize to delegated types that bubble
    getDelegatedType(type) {
        if (type === 'focus') return 'focusin';
        if (type === 'blur') return 'focusout';
        return type;
    }

    init() {
        if (this.isInitialized) return;

        // Use DOM Level-0 handlers on document/window (no addEventListener)
        const delegatedTypes = ['click', 'keypress', 'keydown', 'keyup', 'input', 'change', 'dblclick', 'mouseover', 'mouseout', 'focusin', 'focusout'];

        delegatedTypes.forEach((delegatedType) => {
            const handler = (e) => this.handleDelegatedEvent(delegatedType, e);
            if ((`on${delegatedType}`) in document) {
                document[`on${delegatedType}`] = handler;
            } else if ((`on${delegatedType}`) in window) {
                window[`on${delegatedType}`] = handler;
            }
        });

        this.isInitialized = true;
    }

    handleDelegatedEvent(eventType, event) {
        const handlers = this.eventHandlers.get(eventType) || [];

        // 🔧 FIX: First check for document-level handlers
        handlers.forEach(({ element, handler }) => {
            if (element === document || element === document.documentElement || element === window) {
                try {
                    handler(event);
                } catch (error) {
                    console.error(`Event handler error for ${eventType} on document/window:`, error);
                }
            }
        });

        // Find matching handlers by walking up the DOM tree
        let currentElement = event.target;
        while (currentElement && currentElement !== document) {
            handlers.forEach(({ element, handler }) => {
                if (element === currentElement) {
                    try {
                        handler(event);
                    } catch (error) {
                        console.error(`Event handler error for ${eventType}:`, error);
                    }
                }
            });
            currentElement = currentElement.parentElement;
        }
    }

    addHandler(element, eventType, handler) {
        const delegatedType = this.getDelegatedType(eventType);
        if (!this.eventHandlers.has(delegatedType)) {
            this.eventHandlers.set(delegatedType, []);
        }

        // Remove existing handler for this element and event type
        this.removeHandler(element, delegatedType);

        // Add new handler
        this.eventHandlers.get(delegatedType).push({ element, handler });
    }

    removeHandler(element, eventType) {
        const delegatedType = this.getDelegatedType(eventType);
        const handlers = this.eventHandlers.get(delegatedType);
        if (handlers) {
            const filtered = handlers.filter(h => h.element !== element);
            this.eventHandlers.set(delegatedType, filtered);
        }
    }

    removeAllHandlers(element) {
        for (const [eventType, handlers] of this.eventHandlers.entries()) {
            const filtered = handlers.filter(h => h.element !== element);
            this.eventHandlers.set(eventType, filtered);
        }
    }
}

// Global event delegator instance
const eventDelegator = new EventDelegator();

// Cache for event handlers to prevent memory leaks (keeping for compatibility)
const eventHandlerCache = new WeakMap();

class VNode {
    constructor(tag, attrs = {}, children = []) {
        if (!tag || typeof tag !== 'string') {
            throw new DOMError(ErrorMessages.DOM.INVALID_ELEMENT);
        }
        if (attrs && typeof attrs !== 'object') {
            throw new DOMError(ErrorMessages.DOM.INVALID_ATTRIBUTES);
        }
        this.tag = tag;
        this.attrs = attrs;
        this.children = children;
        this.key = attrs.key; // Add key for efficient updates
    }
}

class DOM {
    static createElement(tag, attrs = {}, children = []) {
        try {
            return new VNode(tag, attrs, children);
        } catch (error) {
            console.error('Element creation failed:', error);
            throw new DOMError(ErrorMessages.DOM.RENDER_FAILED);
        }
    }

    static render(vnode, container) {
        try {
            if (!container || !(container instanceof HTMLElement)) {
                throw new DOMError(ErrorMessages.DOM.INVALID_CONTAINER);
            }

            // Clear container efficiently
            while (container.firstChild) {
                container.removeChild(container.firstChild);
            }

            return this._render(vnode, container);
        } catch (error) {
            console.error('Render failed:', error);
            throw new DOMError(ErrorMessages.DOM.RENDER_FAILED);
        }
    }

        static _render(vnode, container) {
        // Handle null or undefined vnode
        if (!vnode) {
            return null;
        }

        // Handle string nodes
        if (typeof vnode === 'string') {
            const textNode = document.createTextNode(vnode);
            container.appendChild(textNode);
            return textNode;
        }

        // Create element using createRange and createContextualFragment instead of document.createElement
        const range = document.createRange();
        const fragment = range.createContextualFragment(`<${vnode.tag}></${vnode.tag}>`);
        const element = fragment.firstElementChild;

        // Set attributes efficiently
        this._setAttributes(element, vnode.attrs);

        // Handle children efficiently
        if (vnode.children && vnode.children.length > 0) {
            // Create fragment using createRange instead of document.createDocumentFragment
            const range = document.createRange();
            const fragment = range.createContextualFragment('');
            vnode.children.forEach(child => {
                if (child !== null && child !== undefined) {
                    if (typeof child === 'string') {
                        // Create text node using createRange
                        const textRange = document.createRange();
                        const textFragment = textRange.createContextualFragment(child);
                        fragment.appendChild(textFragment.firstChild);
                    } else {
                        this._render(child, fragment);
                    }
                }
            });
            element.appendChild(fragment);
        }

        container.appendChild(element);
        return element;
    }

    static _setAttributes(element, attrs) {
        // Initialize event delegation system
        eventDelegator.init();

        Object.entries(attrs).forEach(([key, value]) => {
            try {
                if (key.startsWith('on')) {
                    // Use custom event delegation instead of addEventListener
                    const eventName = key.slice(2).toLowerCase();

                    // Clean up any existing cached handlers
                    const cachedHandler = eventHandlerCache.get(element)?.[eventName];
                    if (cachedHandler) {
                        eventDelegator.removeHandler(element, eventName);
                    }

                    // Add handler through custom delegation system
                    eventDelegator.addHandler(element, eventName, value);

                    // Update cache for tracking
                    if (!eventHandlerCache.has(element)) {
                        eventHandlerCache.set(element, {});
                    }
                    eventHandlerCache.get(element)[eventName] = value;
                } else if (key === 'checked') {
                    element.checked = value;
                } else {
                    element.setAttribute(key, value);
                }
            } catch (error) {
                console.error(`Failed to set attribute ${key}:`, error);
            }
        });
    }

    static updateElement(parent, newNode, oldNode, index = 0) {
        if (!oldNode) {
            if (newNode) {
                parent.appendChild(this._render(newNode, parent));
            }
        } else if (!newNode) {
            parent.removeChild(parent.childNodes[index]);
        } else if (this.changed(newNode, oldNode)) {
            parent.replaceChild(this._render(newNode, parent), parent.childNodes[index]);
        } else if (newNode.tag) {
            // Update attributes efficiently
            this._updateAttributes(parent.childNodes[index], newNode.attrs, oldNode.attrs);

            // Update children efficiently using keys
            const newChildren = newNode.children;
            const oldChildren = oldNode.children;
            const newLength = newChildren.length;
            const oldLength = oldChildren.length;

            // Create a map of old children by key for efficient updates
            const oldChildrenMap = new Map();
            oldChildren.forEach((child, i) => {
                if (child && child.key) {
                    oldChildrenMap.set(child.key, { child, index: i });
                }
            });

            // Update children
            for (let i = 0; i < newLength; i++) {
                const newChild = newChildren[i];
                if (newChild && newChild.key && oldChildrenMap.has(newChild.key)) {
                    const { child: oldChild, index: oldIndex } = oldChildrenMap.get(newChild.key);
                    this.updateElement(
                        parent.childNodes[index],
                        newChild,
                        oldChild,
                        oldIndex
                    );
                } else {
                    this.updateElement(
                        parent.childNodes[index],
                        newChild,
                        oldChildren[i],
                        i
                    );
                }
            }

            // Remove remaining old children
            for (let i = newLength; i < oldLength; i++) {
                parent.childNodes[index].removeChild(parent.childNodes[index].childNodes[i]);
            }
        }
    }

    static changed(node1, node2) {
        return typeof node1 !== typeof node2 ||
            typeof node1 === 'string' && node1 !== node2 ||
            node1.tag !== node2.tag ||
            node1.key !== node2.key;
    }

    static _updateAttributes(element, newAttrs, oldAttrs) {
        // Remove old attributes efficiently
        for (const attr in oldAttrs) {
            if (!(attr in newAttrs)) {
                if (attr.startsWith('on')) {
                    const eventName = attr.slice(2).toLowerCase();
                    const cachedHandler = eventHandlerCache.get(element)?.[eventName];
                    if (cachedHandler) {
                        // Use custom event delegation for removal
                        eventDelegator.removeHandler(element, eventName);
                        delete eventHandlerCache.get(element)[eventName];
                    }
                } else {
                    element.removeAttribute(attr);
                }
            }
        }

        // Set new attributes efficiently
        for (const attr in newAttrs) {
            if (oldAttrs[attr] !== newAttrs[attr]) {
                if (attr.startsWith('on')) {
                    const eventName = attr.slice(2).toLowerCase();
                    const cachedHandler = eventHandlerCache.get(element)?.[eventName];
                    if (cachedHandler) {
                        // Remove old handler through custom delegation
                        eventDelegator.removeHandler(element, eventName);
                    }

                    // Add new handler through custom delegation
                    eventDelegator.addHandler(element, eventName, newAttrs[attr]);

                    if (!eventHandlerCache.has(element)) {
                        eventHandlerCache.set(element, {});
                    }
                    eventHandlerCache.get(element)[eventName] = newAttrs[attr];
                } else if (attr === 'checked') {
                    element.checked = newAttrs[attr];
                } else if (attr === 'value' && (element.tagName === 'INPUT' || element.tagName === 'TEXTAREA')) {
                    // 🔧 FIX: Handle input value property correctly
                    if (element.value !== newAttrs[attr]) {
                        element.value = newAttrs[attr];
                    }
                } else {
                    element.setAttribute(attr, newAttrs[attr]);
                }
            }
        }
    }

    // Add utility methods for element selection
    static querySelector(selector) {
        return document.querySelector(selector);
    }

    static querySelectorAll(selector) {
        return document.querySelectorAll(selector);
    }

    // Custom event handling methods (alternative to addEventListener)
    static on(selector, eventType, handler) {
        eventDelegator.init();
        const elements = typeof selector === 'string'
            ? document.querySelectorAll(selector)
            : [selector];

        elements.forEach(element => {
            eventDelegator.addHandler(element, eventType, handler);
        });
    }

    static off(selector, eventType) {
        const elements = typeof selector === 'string'
            ? document.querySelectorAll(selector)
            : [selector];

        elements.forEach(element => {
            if (eventType) {
                eventDelegator.removeHandler(element, eventType);
            } else {
                eventDelegator.removeAllHandlers(element);
            }
        });
    }

    // Convenience methods for common events
    static onClick(selector, handler) {
        return this.on(selector, 'click', handler);
    }

    static onKeyPress(selector, handler) {
        return this.on(selector, 'keypress', handler);
    }

    static onInput(selector, handler) {
        return this.on(selector, 'input', handler);
    }

    static onChange(selector, handler) {
        return this.on(selector, 'change', handler);
    }

    // Debug method to see active event handlers
    static getActiveEventHandlers() {
        return Array.from(eventDelegator.eventHandlers.entries()).reduce((acc, [eventType, handlers]) => {
            acc[eventType] = handlers.length;
            return acc;
        }, {});
    }
}

export default DOM;