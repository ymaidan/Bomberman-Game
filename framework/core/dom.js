import { DOMError, ErrorMessages } from './errors.js';

// Cache for event handlers to prevent memory leaks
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

        const element = document.createElement(vnode.tag);

        // Set attributes efficiently
        this._setAttributes(element, vnode.attrs);

        // Handle children efficiently
        if (vnode.children && vnode.children.length > 0) {
            const fragment = document.createDocumentFragment();
            vnode.children.forEach(child => {
                if (child !== null && child !== undefined) {
                    if (typeof child === 'string') {
                        fragment.appendChild(document.createTextNode(child));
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
        Object.entries(attrs).forEach(([key, value]) => {
            try {
                if (key.startsWith('on')) {
                    // Handle events with caching
                    const eventName = key.slice(2).toLowerCase();
                    const cachedHandler = eventHandlerCache.get(element)?.[eventName];

                    if (cachedHandler) {
                        element.removeEventListener(eventName, cachedHandler);
                    }

                    element.addEventListener(eventName, value);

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
                        element.removeEventListener(eventName, cachedHandler);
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
                        element.removeEventListener(eventName, cachedHandler);
                    }
                    element.addEventListener(eventName, newAttrs[attr]);
                    if (!eventHandlerCache.has(element)) {
                        eventHandlerCache.set(element, {});
                    }
                    eventHandlerCache.get(element)[eventName] = newAttrs[attr];
                } else if (attr === 'checked') {
                    element.checked = newAttrs[attr];
                } else {
                    element.setAttribute(attr, newAttrs[attr]);
                }
            }
        }
    }
}

export default DOM; 