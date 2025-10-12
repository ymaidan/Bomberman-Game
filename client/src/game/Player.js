import { DOM } from "../framework/index.js";

export default class Player {
  constructor({
    id,
    nickname,
    sprite,
    facing,
    x,
    y,
    lives,
    isEliminated,
    maxBombs,
    flameRange,
    speed,
  } = {}) {
    this.id = id || "";
    this.nickname = nickname || "";
    this.sprite = sprite || "melvis";
    this.facing = facing || "down";
    this.x = typeof x === "number" ? x : 1;
    this.y = typeof y === "number" ? y : 1;
    this.lives = typeof lives === "number" ? lives : 3;
    this.isEliminated = Boolean(isEliminated);

    // Power-up properties
    this.maxBombs = typeof maxBombs === "number" ? maxBombs : 1;
    this.flameRange = typeof flameRange === "number" ? flameRange : 1;
    this.speed = typeof speed === "number" ? speed : 1;
  }

  // Method to safely get player character info
  getPlayerCharacterInfo() {
    // Handle missing or incomplete player data
    const character = this.character || {};
    const characterName = character.name || this.sprite || "default";
    const sprite = this.sprite || "melvis";
    const facing = this.facing || "down";
    const nickname = this.nickname || "Unknown Player";
    const lives = typeof this.lives === "number" ? this.lives : 3;
    const x = typeof this.x === "number" ? this.x : 0;
    const y = typeof this.y === "number" ? this.y : 0;
    const isEliminated = Boolean(this.isEliminated);

    return {
      character,
      characterName,
      sprite,
      facing,
      nickname,
      lives,
      x,
      y,
      isEliminated,
    };
  }

  // Character sprite element with direct animation support
  createCharacterSprite() {
    const spritePath = `./assets/images/characters/${this.sprite}-${this.facing}.png`;

    // Don't apply animation transforms here - they're handled directly by AnimationController
    let style =
      "width: 100%; height: 100%; object-fit: contain; transition: none;";

    return DOM.createElement(
      "div",
      {
        class: `player-sprite player-${this.playerNumber}`,
        "data-player-id": this.id,
        "data-character": this.character,
        "data-facing": this.facing,
      },
      [
        DOM.createElement(
          "img",
          {
            src: spritePath,
            alt: `${this.character.name} facing ${this.facing}`,
            class: "character-image",
            style: style,
          },
          []
        ),

        DOM.createElement(
          "div",
          {
            class: "player-name-overlay",
            style:
              "position: absolute; bottom: -20px; left: 50%; transform: translateX(-50%); font-size: 10px; background: rgba(0,0,0,0.7); color: white; padding: 2px 4px; border-radius: 3px; white-space: nowrap;",
          },
          [this.nickname]
        ),
      ]
    );
  }

  // Simple player sprite that uses the cell's flex centering
  createSimplePlayerSprite() {
    const info = this.getPlayerCharacterInfo();
    const spritePath = `./assets/images/characters/${info.sprite}-${info.facing}.png`;

    return DOM.createElement(
      "div",
      {
        class: `simple-player-sprite player-${this.playerNumber || 1}`,
        "data-player-id": this.id,
        "data-character": info.characterName,
        "data-facing": info.facing,
        style: "width: 36px; height: 36px; z-index: 10; position: relative;",
        key: `player-${this.id}`,
      },
      [
        DOM.createElement(
          "img",
          {
            src: spritePath,
            alt: `${info.characterName} facing ${info.facing}`,
            class: "character-image",
            style: "width: 100%; height: 100%; object-fit: contain;",
            onerror: function () {
              // Fallback to default sprite if image fails to load
              this.src = "./assets/images/characters/melvis-down.png";
            },
          },
          []
        ),

        DOM.createElement(
          "div",
          {
            class: "player-name-overlay",
            style:
              "position: absolute; bottom: -20px; left: 50%; transform: translateX(-50%); font-size: 10px; background: rgba(0,0,0,0.7); color: white; padding: 2px 4px; border-radius: 3px; white-space: nowrap;",
          },
          [info.nickname]
        ),
      ]
    );
  }

  // Animated player sprite with CSS transforms for smooth movement
  createAnimatedPlayerSprite(animationController) {
    const spritePath = `./assets/images/characters/${this.sprite}-${this.facing}.png`;

    // Get animated position if available, otherwise use static position
    const animatedPos = animationController.getPlayerPosition(this.id);
    const currentX = animatedPos ? animatedPos.x : this.x;
    const currentY = animatedPos ? animatedPos.y : this.y;

    // Simple and reliable positioning - place player directly in grid position
    const cellSize = 40; // Total cell size including border
    const gap = 2; // Gap between cells

    // Calculate exact position based on grid layout
    // Position player at the exact grid position using CSS Grid coordinates
    const gridX = currentX + 1; // CSS Grid is 1-indexed
    const gridY = currentY + 1; // CSS Grid is 1-indexed

    const style = `
            position: absolute;
            width: ${cellSize}px;
            height: ${cellSize}px;
            grid-column: ${gridX};
            grid-row: ${gridY};
            display: flex;
            align-items: center;
            justify-content: center;
            z-index: 10;
        `;

    return DOM.createElement(
      "div",
      {
        class: `animated-player-sprite player-${this.playerNumber}`,
        "data-player-id": this.id,
        "data-character": this.character,
        "data-facing": this.facing,
        style: style,
        key: `player-${this.id}`, // Key for efficient DOM updates
      },
      [
        DOM.createElement(
          "img",
          {
            src: spritePath,
            alt: `${this.character.name} facing ${this.facing}`,
            class: "character-image",
            style: "width: 100%; height: 100%; object-fit: contain;",
          },
          []
        ),

        DOM.createElement(
          "div",
          {
            class: "player-name-overlay",
            style:
              "position: absolute; bottom: -20px; left: 50%; transform: translateX(-50%); font-size: 10px; background: rgba(0,0,0,0.7); color: white; padding: 2px 4px; border-radius: 3px; white-space: nowrap;",
          },
          [this.nickname]
        ),
      ]
    );
  }

  // Render player lives indicator
  renderPlayerLivesIndicator() {
    const info = this.getPlayerCharacterInfo();
    const hearts = [];
    for (let i = 0; i < 3; i++) {
      const isAlive = i < info.lives;
      const heartStyle = isAlive
        ? "color: #ff4444; font-size: 16px; margin-right: 2px; text-shadow: 0 0 4px #ff4444;"
        : "color: #333333; font-size: 16px; margin-right: 2px; opacity: 0.3;";

      hearts.push(
        DOM.createElement(
          "span",
          {
            style: heartStyle,
            // Force re-render key
            key: `heart-${this.id}-${i}-${info.lives}-${
              this.lastDamageTime || 0
            }`,
          },
          [isAlive ? "❤️" : "🖤"]
        )
      );
    }
    return hearts;
  }

  // Show damage message - using native DOM for reliability
  showDamageMessage() {
    const range = document.createRange();
    const fragment = range.createContextualFragment("<div></div>");
    const message = fragment.firstElementChild;
    message.style.cssText = `
            position: fixed;
            top: 15%;
            left: 50%;
            transform: translateX(-50%);
            background: linear-gradient(135deg, #ff4444, #cc0000);
            color: white;
            padding: 15px 25px;
            border-radius: 8px;
            font-size: 20px;
            font-weight: bold;
            z-index: 1000;
            text-align: center;
            box-shadow: 0 4px 12px rgba(0,0,0,0.4);
            border: 2px solid rgba(255,255,255,0.3);
            animation: slideDown 0.3s ease-out;
        `;
    message.textContent = `💔 ${this.nickname} lost a life! Lives: ${this.lives}`;

    document.body.appendChild(message);

    // Remove message after 2.5 seconds
    setTimeout(() => {
      if (message.parentNode) {
        message.style.animation = "fadeOut 0.3s ease-out";
        setTimeout(() => {
          if (message.parentNode) {
            message.parentNode.removeChild(message);
          }
        }, 300);
      }
    }, 2500);
  }

  // Show elimination message - using native DOM for reliability
  showEliminationMessage() {
    const range = document.createRange();
    const fragment = range.createContextualFragment("<div></div>");
    const message = fragment.firstElementChild;
    message.style.cssText = `
            position: fixed;
            top: 50%;
            left: 50%;
            transform: translate(-50%, -50%);
            background: linear-gradient(135deg, #8B0000, #4B0000);
            color: white;
            padding: 30px 40px;
            border-radius: 15px;
            font-size: 32px;
            font-weight: bold;
            z-index: 2000;
            text-align: center;
            border: 4px solid #ff4444;
            box-shadow: 0 8px 20px rgba(0,0,0,0.6);
            animation: bounceIn 0.6s ease-out;
        `;
    message.textContent = `💀 ${this.nickname} has been eliminated!`;

    document.body.appendChild(message);

    // Remove message after 3 seconds
    setTimeout(() => {
      if (message.parentNode) {
        message.style.animation = "fadeOut 0.5s ease-out";
        setTimeout(() => {
          if (message.parentNode) {
            message.parentNode.removeChild(message);
          }
        }, 500);
      }
    }, 3000);
  }

  // Show player disconnected message - using native DOM for reliability
  static showPlayerDisconnectedMessage(playerNickname) {
    const range = document.createRange();
    const fragment = range.createContextualFragment("<div></div>");
    const message = fragment.firstElementChild;
    message.style.cssText = `
            position: fixed;
            top: 20%;
            left: 50%;
            transform: translateX(-50%);
            background: linear-gradient(135deg, #FFA500, #FF8C00);
            color: white;
            padding: 20px 30px;
            border-radius: 10px;
            font-size: 20px;
            font-weight: bold;
            z-index: 1500;
            text-align: center;
            border: 2px solid rgba(255,255,255,0.3);
            box-shadow: 0 6px 15px rgba(0,0,0,0.4);
            animation: slideDown 0.4s ease-out;
        `;
    message.textContent = `🚪 ${playerNickname} has disconnected`;

    document.body.appendChild(message);

    // Remove message after 3 seconds
    setTimeout(() => {
      if (message.parentNode) {
        message.style.animation = "fadeOut 0.4s ease-out";
        setTimeout(() => {
          if (message.parentNode) {
            message.parentNode.removeChild(message);
          }
        }, 400);
      }
    }, 3000);
  }

  // Show player damage effects
  static showPlayerDamageEffects(affectedPlayers) {
    affectedPlayers.forEach((playerData) => {
      // Create a temporary player instance to show damage message
      const player = new Player(playerData);
      player.showDamageMessage();

      // Show elimination message if player is eliminated
      if (playerData.isEliminated) {
        setTimeout(() => {
          player.showEliminationMessage();
        }, 500); // Delay elimination message slightly
      }
    });
  }

  // Render player info panel showing lives
  static renderPlayerInfoPanel(players) {
    if (players.length === 0) return null;

    const playerInfos = players.map((player) => {
      const livesDisplay =
        "❤️".repeat(Math.max(0, player.lives)) +
        "💔".repeat(Math.max(0, 3 - player.lives));

      const statusClass = player.isEliminated ? "eliminated" : "alive";

      return DOM.createElement(
        "div",
        {
          class: `player-info ${statusClass}`,
          style: `
            display: flex;
            align-items: center;
            justify-content: space-between;
            padding: 8px 12px;
            margin: 4px 0;
            background: ${
              player.isEliminated ? "rgba(139,0,0,0.3)" : "rgba(0,0,0,0.7)"
            };
            border-radius: 6px;
            color: white;
            font-size: 14px;
          `,
        },
        [
          DOM.createElement("span", {}, [`👤 ${player.nickname}`]),
          DOM.createElement("span", {}, [livesDisplay]),
          DOM.createElement(
            "span",
            {
              style: "font-size: 12px; opacity: 0.8;",
            },
            [player.isEliminated ? "ELIMINATED" : `(${player.x},${player.y})`]
          ),
        ]
      );
    });

    return DOM.createElement(
      "div",
      {
        class: "player-info-panel",
        style: `
                position: fixed;
                top: 10px;
                right: 10px;
                background: rgba(0,0,0,0.8);
                padding: 15px;
                border-radius: 10px;
                min-width: 250px;
                z-index: 100;
                backdrop-filter: blur(5px);
            `,
      },
      [
        DOM.createElement(
          "h4",
          {
            style: "color: white; margin: 0 0 10px 0; text-align: center;",
          },
          ["Players"]
        ),
        ...playerInfos,
      ]
    );
  }
}
