// AnimationController.js
// Handles smooth animations for player movement using requestAnimationFrame

export default class AnimationController {
    constructor() {
        this.activeAnimations = new Map(); // playerId -> animation data
        this.animationSpeed = 8; // 8ms = half frame at 60fps (ultra instant!)
        this.isRunning = false;
        this.renderCallback = null;
        this.animationFrame = null;
        this.pendingRender = false; // Track if we need to render when typing stops
        this.isHoveringChat = false; // Track if mouse is over chat area
        this.setupChatHoverDetection();
    }

    // Set the callback function that triggers re-renders
    setRenderCallback(callback) {
        this.renderCallback = callback;
    }

    // Start the animation loop
    start() {
        if (this.isRunning) return;
        
        this.isRunning = true;
        this.animate();
        console.log('🎬 ANIMATION: Animation controller started');
    }

    // Stop the animation loop
    stop() {
        this.isRunning = false;
        if (this.animationFrame) {
            cancelAnimationFrame(this.animationFrame);
            this.animationFrame = null;
        }
        console.log('🛑 ANIMATION: Animation controller stopped');
    }

    // Apply animation transforms directly to DOM elements (bypasses full re-render)
    applyTransformsDirectly() {
        for (const [playerId, animData] of this.activeAnimations) {
            const playerElement = document.querySelector(`[data-player-id="${playerId}"] .character-image`);
            if (playerElement) {
                const cellSize = 40;
                const gapSize = 2;
                const totalCellSize = cellSize + gapSize;
                
                // Calculate the current offset from the player's grid position
                const offsetX = (animData.currentX - animData.targetX) * totalCellSize;
                const offsetY = (animData.currentY - animData.targetY) * totalCellSize;
                
                // Apply transform directly to the element
                playerElement.style.transform = `translate(${offsetX}px, ${offsetY}px)`;
                playerElement.style.transition = 'none';
            }
        }
    }

    // Main animation loop - optimized to not interfere with chat
    animate() {
        if (!this.isRunning) return;

        const now = performance.now();
        let hasActiveAnimations = false;
        let hasPositionUpdates = false;

        // Update all active animations
        for (const [playerId, animData] of this.activeAnimations) {
            const progress = Math.min(1, (now - animData.startTime) / this.animationSpeed);
            
            if (progress >= 1) {
                // Animation complete - snap to final position
                animData.currentX = animData.targetX;
                animData.currentY = animData.targetY;
                this.activeAnimations.delete(playerId);
                hasPositionUpdates = true;
                console.log(`✅ ANIMATION: Completed animation for player ${playerId}`);
            } else {
                // Interpolate position with linear easing for instant feel
                const easeProgress = this.easeInOutQuad(progress);
                const newX = animData.startX + (animData.targetX - animData.startX) * easeProgress;
                const newY = animData.startY + (animData.targetY - animData.startY) * easeProgress;
                
                // Only update if position actually changed
                if (newX !== animData.currentX || newY !== animData.currentY) {
                    animData.currentX = newX;
                    animData.currentY = newY;
                    hasPositionUpdates = true;
                }
                
                hasActiveAnimations = true;
            }
        }

        // Apply transforms directly to avoid full re-renders during chat typing
        if (hasPositionUpdates && this.activeAnimations.size > 0) {
            this.applyTransformsDirectly();
        }

        // Only trigger full re-render when animations complete or user is not interacting with chat
        const isInteractingWithChat = this.isUserInteractingWithChat();
        if (hasPositionUpdates && (!hasActiveAnimations || !isInteractingWithChat)) {
            if (this.renderCallback && !isInteractingWithChat) {
                this.renderCallback();
            } else if (isInteractingWithChat) {
                this.pendingRender = true;
            }
        }

        // Continue animation loop at 60 FPS
        this.animationFrame = requestAnimationFrame(() => this.animate());
    }
    
    // Setup hover detection for chat area using framework's event system
    setupChatHoverDetection() {
        // Note: This will be handled by the chat component itself
        // The chat component should call setHoveringChat(true/false) when mouse enters/leaves
        console.log('� ANIMATION: Chat hover detection ready - waiting for chat component integration');
    }

    // Check if user is currently typing in chat
    isUserTypingInChat() {
        const activeElement = document.activeElement;
        return activeElement && (
            activeElement.tagName === 'INPUT' || 
            activeElement.tagName === 'TEXTAREA' || 
            activeElement.contentEditable === 'true' ||
            activeElement.classList.contains('chat-input') ||
            activeElement.id === 'chat-input'
        );
    }

    // Check if user is interacting with chat (typing OR hovering)
    isUserInteractingWithChat() {
        return this.isUserTypingInChat() || this.isHoveringChat;
    }

    // Methods for chat component to control hover state
    setHoveringChat(isHovering) {
        this.isHoveringChat = isHovering;
        if (!isHovering) {
            // Flush any pending renders when leaving chat area
            this.flushPendingRender();
        }
    }

    // Get current hover state
    getHoveringChat() {
        return this.isHoveringChat;
    }

    // Easing function for instant movement
    easeInOutQuad(t) {
        // Linear progression for instant movement (no easing delay)
        return t;
    }

    // Start animating a player to a new position
    animatePlayerMovement(playerId, fromX, fromY, toX, toY) {
        const now = performance.now();
        
        // If already animating this player, update the animation
        if (this.activeAnimations.has(playerId)) {
            const existing = this.activeAnimations.get(playerId);
            console.log(`🔄 ANIMATION: Updating animation for player ${playerId} from (${existing.currentX},${existing.currentY}) to (${toX},${toY})`);
            
            this.activeAnimations.set(playerId, {
                startTime: now,
                startX: existing.currentX,
                startY: existing.currentY,
                targetX: toX,
                targetY: toY,
                currentX: existing.currentX,
                currentY: existing.currentY
            });
        } else {
            console.log(`🎬 ANIMATION: Starting animation for player ${playerId} from (${fromX},${fromY}) to (${toX},${toY})`);
            
            this.activeAnimations.set(playerId, {
                startTime: now,
                startX: fromX,
                startY: fromY,
                targetX: toX,
                targetY: toY,
                currentX: fromX,
                currentY: fromY
            });
        }

        // Start animation loop if not running
        if (!this.isRunning) {
            this.start();
        }
    }

    // Get the current animated position for a player
    getPlayerPosition(playerId) {
        const animData = this.activeAnimations.get(playerId);
        if (animData) {
            return {
                x: animData.currentX,
                y: animData.currentY,
                isAnimating: true
            };
        }
        return null;
    }

    // Check if a player is currently being animated
    isPlayerAnimating(playerId) {
        return this.activeAnimations.has(playerId);
    }

    // Set animation speed (in milliseconds)
    setAnimationSpeed(speed) {
        this.animationSpeed = speed;
        console.log(`⚡ ANIMATION: Animation speed set to ${speed}ms`);
    }

    // Get all currently animating players
    getAnimatingPlayers() {
        return Array.from(this.activeAnimations.keys());
    }

    // Force complete all animations
    completeAllAnimations() {
        for (const [playerId, animData] of this.activeAnimations) {
            animData.currentX = animData.targetX;
            animData.currentY = animData.targetY;
        }
        this.activeAnimations.clear();
        console.log('⏭️ ANIMATION: All animations completed immediately');
    }

    // Force render any pending updates (call this when user stops typing)
    flushPendingRender() {
        if (this.pendingRender && this.renderCallback) {
            this.renderCallback();
            this.pendingRender = false;
            console.log('🔄 ANIMATION: Flushed pending render after typing stopped');
        }
    }

    // Cleanup
    destroy() {
        this.stop();
        this.activeAnimations.clear();
        this.renderCallback = null;
        this.pendingRender = false;
        console.log('🗑️ ANIMATION: Animation controller destroyed');
    }
}
