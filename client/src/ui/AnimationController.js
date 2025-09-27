// AnimationController.js
// Simple, reliable animation system

export default class AnimationController {
    constructor() {
        this.activeAnimations = new Map();
        this.isRunning = false;
        this.animationFrame = null;
        this.renderCallback = null;
        this.isHoveringChat = false;
        
        // 🔧 SIMPLE: Basic settings that work
        this.animationSpeed = 100; // 100ms - fast and responsive movement
        
        console.log('🎬 ANIMATION: Simple controller initialized');
    }
    
    // Set animation speed
    setAnimationSpeed(speed) {
        this.animationSpeed = Math.max(100, speed); // Minimum 100ms for stability
        console.log('🎬 ANIMATION: Speed set to', this.animationSpeed, 'ms');
    }
    
    // Set the render callback
    setRenderCallback(callback) {
        this.renderCallback = callback;
    }
    
    // Start the animation loop
    start() {
        if (this.isRunning) return;
        
        this.isRunning = true;
        this.animate();
        console.log('🎬 ANIMATION: Controller started');
    }
    
    // Stop the animation loop
    stop() {
        this.isRunning = false;
        if (this.animationFrame) {
            cancelAnimationFrame(this.animationFrame);
            this.animationFrame = null;
        }
        console.log('🎬 ANIMATION: Controller stopped');
    }
    
    // 🔧 SIMPLE: Basic animation loop without complex optimizations
    animate() {
        if (!this.isRunning) return;

        const now = performance.now();
        let hasActiveAnimations = false;
        let animationCompleted = false;

        // Update all active animations
        for (const [playerId, animData] of this.activeAnimations) {
            const progress = Math.min(1, (now - animData.startTime) / this.animationSpeed);
            
            if (progress >= 1) {
                // Animation complete
                this.activeAnimations.delete(playerId);
                animationCompleted = true;
                console.log(`✅ ANIMATION: Completed for player ${playerId}`);
            } else {
                hasActiveAnimations = true;
            }
        }

        // 🔧 FIX: Trigger re-render DURING animations for smooth movement
        if ((hasActiveAnimations || animationCompleted) && this.renderCallback) {
            this.renderCallback();
        }

        // Update bombs every frame
        if (this.map && this.map.bombController) {
            this.map.bombController.update();
        }

        // Continue animation loop
        this.animationFrame = requestAnimationFrame(() => this.animate());
    }

    // Check if user is currently typing in chat
    isUserTypingInChat() {
        const activeElement = document.activeElement;
        return activeElement && (
            activeElement.tagName === 'INPUT' || 
            activeElement.tagName === 'TEXTAREA' || 
            activeElement.contentEditable === 'true' ||
            activeElement.classList.contains('chat-input')
        );
    }

    // Check if user is interacting with chat (typing OR hovering)
    isUserInteractingWithChat() {
        return this.isUserTypingInChat() || this.isHoveringChat;
    }

    // Methods for chat component to control hover state
    setHoveringChat(isHovering) {
        this.isHoveringChat = isHovering;
    }

    // 🔧 SIMPLE: Basic player movement animation
    animatePlayerMovement(playerId, fromX, fromY, toX, toY) {
        const now = performance.now();
        
        // Skip if no movement
        if (fromX === toX && fromY === toY) {
            return;
        }
        
        console.log(`🎬 ANIMATION: Starting for player ${playerId} from (${fromX},${fromY}) to (${toX},${toY})`);
        
        // Simple animation data
        this.activeAnimations.set(playerId, {
            startTime: now,
            startX: fromX,
            startY: fromY,
            targetX: toX,
            targetY: toY
        });

        // Start animation loop if not running
        if (!this.isRunning) {
            this.start();
        }
    }

    // Get the current animated position for a player
    getPlayerPosition(playerId) {
        const animData = this.activeAnimations.get(playerId);
        if (animData) {
            const now = performance.now();
            const progress = Math.min(1, (now - animData.startTime) / this.animationSpeed);
            
            if (progress >= 1) {
                return { x: animData.targetX, y: animData.targetY };
            } else {
                const x = animData.startX + (animData.targetX - animData.startX) * progress;
                const y = animData.startY + (animData.targetY - animData.startY) * progress;
                return { x, y };
            }
        }
        return null;
    }

    // Cleanup
    destroy() {
        this.stop();
        this.activeAnimations.clear();
        console.log('🎬 ANIMATION: Controller destroyed');
    }
}
