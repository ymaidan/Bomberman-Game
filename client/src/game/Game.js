import { Store, DOM } from "../framework/index.js";
import Player from "./Player.js";
import Map from "./Map.js";
import Bomb from "./Bomb.js";

export default class Game {
  constructor(gameState, networkManager) {
    this.gameState = gameState;
    this.networkManager = networkManager;
    this.map = null;

    // Set up network listeners for game state management
    this.setupGameStateListeners();
  }

  // Set the map reference for game state management
  setMap(map) {
    this.map = map;
  }

  // Setup network listeners for game state management
  setupGameStateListeners() {
    if (!this.networkManager) return;

    // Listen for player damage events
    this.networkManager.on("playerDamaged", (data) => {
      this.handlePlayerDamage(data);
    });

    // Listen for game end
    this.networkManager.on("gameEnd", (data) => {
      this.handleGameEnd(data);
    });

    // Listen for powerup events
    this.networkManager.on("powerupSpawned", (data) => {
      this.handlePowerupSpawned(data);
    });

    this.networkManager.on("powerupCollected", (data) => {
      this.handlePowerupCollected(data);
    });

    this.networkManager.on("playerPowerupUpdate", (data) => {
      this.handlePlayerPowerupUpdate(data);
    });

    // Listen for player disconnections during game
    this.networkManager.on("playerLeft", (data) => {
      this.handlePlayerLeft(data);
    });

    // Listen for bomb explosions to handle player damage
    this.networkManager.socket.on("BOMB_EXPLODED", (data) => {
      // Handle player damage if any players were affected
      if (data.affectedPlayers && data.affectedPlayers.length > 0) {
        // Handle player damage directly from bomb explosion
        this.handlePlayerDamage({
          affectedPlayers: data.affectedPlayers,
          timestamp: data.timestamp,
        });
      }

      // Also update player positions if included in the explosion data
      if (data.players) {
        const state = this.gameState.getState();
        this.gameState.setState({
          ...state,
          players: data.players,
          // Preserve existing powerUps to prevent them from disappearing
          powerUps: state.powerUps || [],
        });
      }

      // Force a re-render to show explosion effects
      if (this.map) {
        setTimeout(() => {
          this.map.triggerReRender();
        }, 50);
      }
    });

    // Listen for immediate player state updates
    this.networkManager.socket.on("PLAYER_STATE_UPDATE", (data) => {
      const state = this.gameState.getState();
      this.gameState.setState({
        ...state,
        players: data.players,
        // Preserve existing powerUps to prevent them from disappearing
        powerUps: state.powerUps || [],
      });

      // Force immediate re-render
      if (this.map) {
        this.map.triggerReRender();
      }
    });
  }

  // Handle player damage events
  handlePlayerDamage(data) {
    const state = this.gameState.getState();

    // Use window.Map to explicitly reference the built-in Map constructor
    const damageMap = new window.Map();
    data.affectedPlayers.forEach((dp) => {
      damageMap.set(dp.playerId, dp);
    });

    const updatedPlayers = state.players.map((player) => {
      const damagedPlayer = damageMap.get(player.id);
      if (damagedPlayer) {
        // Update player state with immediate life change
        const updatedPlayer = {
          ...player,
          lives: damagedPlayer.livesRemaining,
          isEliminated: damagedPlayer.isEliminated,
          // Add timestamp to force UI updates
          lastDamageTime: Date.now(),
        };

        // If not eliminated, respawn at starting position
        if (!damagedPlayer.isEliminated && damagedPlayer.livesRemaining > 0) {
          const playerIndex = player.playerNumber - 1;
          const cornerPosition = [
            { x: 1, y: 1 }, // Top-left
            { x: 13, y: 1 }, // Top-right
            { x: 1, y: 11 }, // Bottom-left
            { x: 13, y: 11 }, // Bottom-right
          ][playerIndex];

          if (cornerPosition) {
            updatedPlayer.x = cornerPosition.x;
            updatedPlayer.y = cornerPosition.y;
          }
        } else if (
          damagedPlayer.isEliminated ||
          damagedPlayer.livesRemaining <= 0
        ) {
          // Move eliminated player off map
          updatedPlayer.x = -1;
          updatedPlayer.y = -1;
          updatedPlayer.isEliminated = true;
        }

        return updatedPlayer;
      }
      return player;
    });

    this.gameState.setState({
      ...state,
      players: updatedPlayers,
      // Preserve existing powerUps to prevent them from disappearing
      powerUps: state.powerUps || [],
    });

    // Show damage effects and messages
    Player.showPlayerDamageEffects(data.affectedPlayers);

    // CRITICAL: Force immediate UI updates
    if (this.map) {
      this.map.triggerReRender();

      // Additional renders to ensure the UI catches up
      setTimeout(() => {
        this.map.triggerReRender();
      }, 10);

      setTimeout(() => {
        this.map.triggerReRender();
      }, 100);
    }
  }

  // Handle game end events
  handleGameEnd(data) {
    // Update game state
    const state = this.gameState.getState();
    this.gameState.setState({
      ...state,
      gamePhase: "finished",
      winner: data.winner,
    });

    // Show game end screen
    this.showGameEndScreen(data);
  }

  // Handle player disconnection during game
  handlePlayerLeft(data) {
    const state = this.gameState.getState();
    const currentPlayers = state.players || [];

    // Remove the disconnected player from the players array
    const updatedPlayers = currentPlayers.filter(
      (player) => player.id !== data.playerId
    );

    // Update game state without the disconnected player
    this.gameState.setState({
      ...state,
      players: updatedPlayers,
    });

    // Show disconnection message
    if (data.nickname) {
      Player.showPlayerDisconnectedMessage(data.nickname);
    }

    // Force immediate re-render to update the map
    if (this.map) {
      this.map.triggerReRender();

      // Additional render to ensure UI is updated
      setTimeout(() => {
        this.map.triggerReRender();
      }, 10);
    }
  }

  // Show game end screen
  showGameEndScreen(data) {
    const winner = data.winner;
    const messageText = winner
      ? `🏆 ${winner.nickname} Wins!`
      : "💀 No Winner - All Players Eliminated!";

    // Use custom DOM framework for the game end screen
    const range1 = document.createRange();
    const fragment1 = range1.createContextualFragment("<div></div>");
    const gameEndScreen = fragment1.firstElementChild;
    gameEndScreen.style.cssText = `
            position: fixed;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            background: linear-gradient(135deg, rgba(0,0,0,0.9), rgba(20,20,50,0.9));
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            color: white;
            font-weight: bold;
            z-index: 3000;
            backdrop-filter: blur(5px);
            animation: fadeIn 0.8s ease-in;
        `;

    // Create message element
    const range2 = document.createRange();
    const fragment2 = range2.createContextualFragment("<div></div>");
    const messageElement = fragment2.firstElementChild;
    messageElement.style.cssText = `
            font-size: 56px;
            margin-bottom: 30px;
            text-align: center;
            text-shadow: 3px 3px 6px rgba(0,0,0,0.7);
            color: ${winner ? "#FFD700" : "#FF6B6B"};
        `;
    messageElement.textContent = messageText;

    // Create subtitle
    const range3 = document.createRange();
    const fragment3 = range3.createContextualFragment("<div></div>");
    const subtitleElement = fragment3.firstElementChild;
    subtitleElement.style.cssText = `
            font-size: 24px;
            margin-bottom: 30px;
            text-align: center;
            color: #CCCCCC;
        `;
    subtitleElement.textContent = winner
      ? "Congratulations!"
      : "Better luck next time!";

    // Create button
    const range4 = document.createRange();
    const fragment4 = range4.createContextualFragment("<button></button>");
    const buttonElement = fragment4.firstElementChild;
    buttonElement.style.cssText = `
            padding: 15px 30px;
            font-size: 20px;
            background: linear-gradient(135deg, #007bff, #0056b3);
            color: white;
            border: none;
            border-radius: 10px;
            cursor: pointer;
            box-shadow: 0 4px 12px rgba(0,0,0,0.3);
            transition: all 0.3s ease;
            font-weight: bold;
        `;
    buttonElement.textContent = "Return to Lobby";

    // Add hover effects using custom event handling
    DOM.on(buttonElement, "mouseenter", () => {
      buttonElement.style.background =
        "linear-gradient(135deg, #0056b3, #004494)";
      buttonElement.style.transform = "scale(1.05)";
    });
    DOM.on(buttonElement, "mouseleave", () => {
      buttonElement.style.background =
        "linear-gradient(135deg, #007bff, #0056b3)";
      buttonElement.style.transform = "scale(1)";
    });

    buttonElement.onclick = () => {
      window.location.reload();
    };

    // Append all elements
    gameEndScreen.appendChild(messageElement);
    gameEndScreen.appendChild(subtitleElement);
    gameEndScreen.appendChild(buttonElement);

    // Add to body
    document.body.appendChild(gameEndScreen);
  }

  // Handle powerup spawned from server
  handlePowerupSpawned(data) {
    const { powerup } = data;

    const state = this.gameState.getState();
    const updatedPowerups = [
      ...(state.powerUps || []),
      {
        id: powerup.id,
        type: powerup.type,
        x: powerup.x,
        y: powerup.y,
        collected: powerup.collected,
        emoji: this.getPowerupEmoji(powerup.type),
      },
    ];

    this.gameState.setState({
      ...state,
      powerUps: updatedPowerups,
    });

    // Trigger re-render
    if (this.map) {
      this.map.triggerReRender();
    }
  }

  // Handle powerup collected from server
  handlePowerupCollected(data) {
    const { powerupId } = data;

    const state = this.gameState.getState();
    const updatedPowerups = (state.powerUps || []).map((powerup) =>
      powerup.id === powerupId ? { ...powerup, collected: true } : powerup
    );

    this.gameState.setState({
      ...state,
      powerUps: updatedPowerups,
    });

    // Trigger re-render
    if (this.map) {
      this.map.triggerReRender();
    }
  }

  // Handle player powerup stats update from server
  handlePlayerPowerupUpdate(data) {
    const { playerId, speed, maxBombs, flameRange } = data;

    const state = this.gameState.getState();
    const updatedPlayers = state.players.map((player) => {
      if (player.id === playerId) {
        return {
          ...player,
          speed: speed,
          maxBombs: maxBombs,
          flameRange: flameRange,
        };
      }
      return player;
    });

    this.gameState.setState({
      ...state,
      players: updatedPlayers,
    });
  }

  // Get powerup emoji by type
  getPowerupEmoji(type) {
    const emojis = {
      bomb: "💣",
      flame: "🔥",
      speed: "⚡",
    };
    return emojis[type] || "❓";
  }
}
