import { DOM } from "../framework/index.js";

export default class InputController {
  constructor({ chat, bombController, movementController }) {
    this.chat = chat;
    this.bombController = bombController;
    this.movementController = movementController;
    this._keydownHandler = null;
    this._keyupHandler = null;
    this.pressedKeys = new Set(); // Track which keys are currently pressed
  }

  setup() {
    if (this._keydownHandler) return;
    
    this._keydownHandler = (e) => {
      if (this.handleChatKeys(e)) return;
      if (this.handleBombKeys(e)) return;
      this.handleMovementKeys(e);
    };
    
    this._keyupHandler = (e) => {
      // Clear the pressed key when released
      const key = e.key.toLowerCase();
      this.pressedKeys.delete(key);
    };
    
    DOM.on(document, "keydown", this._keydownHandler);
    DOM.on(document, "keyup", this._keyupHandler);
  }

  destroy() {
    if (this._keydownHandler) {
      DOM.off(document, "keydown", this._keydownHandler);
      this._keydownHandler = null;
    }
    if (this._keyupHandler) {
      DOM.off(document, "keyup", this._keyupHandler);
      this._keyupHandler = null;
    }
    this.pressedKeys.clear();
  }

  handleChatKeys(e) {
    if (e.key.toLowerCase() === "t" && !this.isTypingInInput()) {
      e.preventDefault();
      if (this.chat && this.chat.toggleChat) this.chat.toggleChat();
      return true;
    }
    if (e.key === "Escape" && this.chat && this.chat.isVisible) {
      e.preventDefault();
      this.chat.toggleChat();
      return true;
    }
    return false;
  }

  handleBombKeys(e) {
    if (this.isTypingInInput()) return false;
    const key = e.key.toLowerCase();
    if (key === " ") {
      e.preventDefault();
      if (!this.bombController) return true;
      try {
        this.bombController.placeBomb();
      } catch (error) {
        console.error("💣 BOMB: Error in placeBomb:", error);
      }
      return true;
    }
    return false;
  }

  handleMovementKeys(e) {
    if (this.isTypingInInput()) return;
    if (!this.movementController || !this.movementController.isMovementEnabled)
      return;

    const key = e.key.toLowerCase();
    
    // Check if this key is already pressed (prevent hold)
    if (this.pressedKeys.has(key)) {
      return; // Ignore repeated keydown events from holding
    }
    
    // Mark this key as pressed
    this.pressedKeys.add(key);
    
    let direction = null;
    switch (key) {
      case "w":
      case "arrowup":
        direction = "up";
        break;
      case "s":
      case "arrowdown":
        direction = "down";
        break;
      case "a":
      case "arrowleft":
        direction = "left";
        break;
      case "d":
      case "arrowright":
        direction = "right";
        break;
    }
    if (direction) {
      if (e.key.startsWith("Arrow")) e.preventDefault();
      this.movementController.movePlayer(direction);
    }
  }

  isTypingInInput() {
    const activeElement = document.activeElement;
    return (
      activeElement &&
      (activeElement.tagName === "INPUT" ||
        activeElement.tagName === "TEXTAREA" ||
        activeElement.contentEditable === "true")
    );
  }
}
