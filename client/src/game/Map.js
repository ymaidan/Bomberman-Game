import { DOM } from "../framework/index.js";
import Chat from "../ui/Chat.js";
import MovementController from "./MovementController.js";
import InputController from "./InputController.js";
import AnimationController from "../ui/AnimationController.js";
import BombController from "./BombController.js";
import Player from "./Player.js";
import Game from "./Game.js";

export default class Map {
  constructor(gameState, networkManager, game = null) {
        this.gameState = gameState;
        this.networkManager = networkManager;
    this.game = game || new Game(gameState, networkManager); // Create Game instance if not provided
    this.game.setMap(this); // Set this map instance in the Game for callbacks
        this.players = [];
        this.mapGrid = null;
        this.waitingForServerMap = true;
        this.powerUps = [];

        // Initialize animation controller first
        this.animationController = new AnimationController();

        // Initialize chat component
        try {
            if (!this.networkManager) {
        console.warn(
          "🗺️ MAP: NetworkManager not available, creating dummy chat"
        );
                this.chat = {
                    render: () => null,
          toggleChat: () => {},
          isVisible: false,
                };
            } else {
                this.chat = new Chat(this.networkManager, this.animationController);
            }
        } catch (error) {
      console.error("❌ MAP: Failed to initialize Chat component:", error);
            // Create a dummy chat component to prevent errors
            this.chat = {
                render: () => null,
        toggleChat: () => {},
        isVisible: false,
            };
        }

        // Initialize bomb controller
    this.bombController = new BombController(
      this.networkManager,
      this.gameState
    );

        // Add bomb updates to AnimationController reference:
        this.animationController.map = this; // Give AnimationController access to this map instance

        // Set up animation render callback
        this.animationController.setRenderCallback(() => {
            this.renderWithoutStateUpdate();
        });

        // Initialize movement controller WITHOUT setting up its own listeners
        try {
      this.movementController = new MovementController(
        this.networkManager,
        this.gameState
      );

            // Set up movement update callback to handle animations instead of immediate re-renders
      this.movementController.onMovementUpdate = (
        playerId,
        fromX,
        fromY,
        toX,
        toY
      ) => {
        this.animationController.animatePlayerMovement(
          playerId,
          fromX,
          fromY,
          toX,
          toY
        );
            };
        } catch (error) {
      console.error("❌ MAP: Failed to initialize movement controller:", error);
    }

    // Setup unified keyboard handler via InputController
    this.inputController = new InputController({
      chat: this.chat,
      bombController: this.bombController,
      movementController: this.movementController,
    });
    this.inputController.setup();

        // Setup network listeners for movement
        this.setupNetworkListeners();
    }

    // Method to trigger re-render from external updates
    triggerReRender() {
        if (this.onUpdate) {
            this.onUpdate();
        } else {
            // Fallback: try to call the global render function
            if (window.changePhase) {
                // Force a re-render by changing to the same phase
                window.changePhase(window.currentPhase);
            }
        }
    }

    // Render without updating state (for animations)
    renderWithoutStateUpdate() {
        // This method is called by the animation controller at 60 FPS
        // We need to trigger the main app's render function
        if (this.onUpdate) {
            this.onUpdate();
        }
    }

    // Setup network listeners for real-time movement updates
    setupNetworkListeners() {
        if (!this.networkManager) return;

        // Listen for player movement updates from server
        this.movementController.setupNetworkListeners();

    this.game.setupGameStateListeners();

        // Enable movement when the game is in playing state
        this.enableMovement();
    }

    // Enable movement controller
    enableMovement() {
        if (this.movementController) {
            this.movementController.enableMovement(true);
        } else {
      console.error("❌ MAP: Movement controller not found!");
    }
  }

    // Generate basic map grid
    generateMap() {
        const rows = 13;
        const cols = 15;
        const grid = [];

        // Step 1: Create basic structure (walls and empty)
        for (let y = 0; y < rows; y++) {
            const row = [];
            for (let x = 0; x < cols; x++) {
                // Create walls on borders and some internal walls
                if (x === 0 || x === cols - 1 || y === 0 || y === rows - 1) {
          row.push("wall");
                } else if (x % 2 === 0 && y % 2 === 0) {
          row.push("wall");
                } else {
          row.push("empty");
                }
            }
            grid.push(row);
        }

        // Step 2: Add random blocks to empty spaces
        this.addRandomBlocks(grid, rows, cols);

        // Step 3: Clear corner spawn points (ensure players can spawn)
    grid[1][1] = "empty"; // Top-left
    grid[1][cols - 2] = "empty"; // Top-right
    grid[rows - 2][1] = "empty"; // Bottom-left
    grid[rows - 2][cols - 2] = "empty"; // Bottom-right

        return grid;
    }

    addRandomBlocks(grid, rows, cols) {
        const blockDensity = 0.3; // 30% of empty spaces become blocks

        for (let y = 0; y < rows; y++) {
            for (let x = 0; x < cols; x++) {
                // Only place blocks in empty spaces
        if (grid[y][x] === "empty") {
                    // Don't place blocks too close to starting corners
                    if (this.isNearStartingPosition(x, y)) {
                        continue; // Skip this position
                    }

                    // Randomly place a block
                    if (Math.random() < blockDensity) {
            grid[y][x] = "block";
                    }
                }
            }
        }
    }

    isNearStartingPosition(x, y) {
        const startingPositions = [
      { x: 1, y: 1 }, // Top-left
      { x: 13, y: 1 }, // Top-right
      { x: 1, y: 11 }, // Bottom-left
      { x: 13, y: 11 }, // Bottom-right
        ];

        const safeRadius = 1; // 1 cell radius around each starting position

        for (let start of startingPositions) {
            const distance = Math.abs(x - start.x) + Math.abs(y - start.y);
            if (distance <= safeRadius) {
                return true; // Too close to starting position
            }
        }

        return false;
    }

    renderCellContent(cellType, x, y) {
        const children = [];

        // Store cell type for comparison
        if (!this.lastCellType) this.lastCellType = {};
        this.lastCellType[`${x},${y}`] = cellType;

        // Base cell rendering
        switch (cellType) {
      case "wall":
        children.push(DOM.createElement("div", { class: "wall-sprite" }, []));
                break;
      case "block":
        children.push(DOM.createElement("div", { class: "block-sprite" }, []));
                break;
        }

    // Check for bombs - ALWAYS RENDER BEHIND PLAYER (z-index: 3)
        if (this.bombController) {
            const bomb = this.bombController.getBombAt(x, y);
            if (bomb && !bomb.isExploded()) {
        children.push(
          DOM.createElement(
            "div",
            {
              class: "bomb-indicator",
              style: `
                        position: absolute; 
                        top: 0; 
                        left: 0; 
                        width: 100%; 
                        height: 100%; 
                        display: flex; 
                        align-items: center; 
                        justify-content: center; 
                        font-size: 30px; 
                        z-index: 3;
                        background: rgba(255,0,0,0.15);
                        border: 2px dashed rgba(255,0,0,0.5);
                        box-sizing: border-box;
                    `,
            },
            ["💣"]
          )
        );
      }

      // Check for explosions - ALWAYS ON TOP (z-index: 15)
            if (this.bombController.isPositionInExplosion(x, y)) {
        children.push(
          DOM.createElement(
            "div",
            {
              class: "explosion-effect",
                    style: `
                        position: absolute; 
                        top: 0; 
                        left: 0; 
                        width: 100%; 
                        height: 100%; 
                        display: flex; 
                        align-items: center; 
                        justify-content: center; 
                        font-size: 35px; 
                    z-index: 15; 
                        background: radial-gradient(circle, rgba(255,140,0,0.9) 0%, rgba(255,0,0,0.7) 50%, rgba(255,140,0,0.5) 100%);
                        animation: explosionPulse 0.8s ease-out;
                        border-radius: 50%;
                        box-shadow: 0 0 20px rgba(255,140,0,0.8);
                    pointer-events: none;
              `,
            },
            ["💥"]
          )
        );
      }
    }

    // Render power-up if present and not collected (z-index: 6)
        const state = this.gameState.getState();
        const powerUps = state.powerUps || [];
    powerUps.forEach((powerUp) => {
            if (powerUp.x === x && powerUp.y === y && !powerUp.collected) {
        children.push(
          DOM.createElement(
            "div",
            {
              style:
                "position: absolute; top: 0; left: 0; width: 100%; height: 100%; display: flex; align-items: center; justify-content: center; font-size: 28px; z-index: 6; animation: pulse 1s infinite;",
            },
            [
              powerUp.emoji ||
                (this.game ? this.game.getPowerupEmoji(powerUp.type) : "❓"),
            ]
          )
        );
      }
    });

    if (children.length === 0 && cellType === "empty") {
            return null;
        }

    return DOM.createElement(
      "div",
      {
            class: `cell-content ${cellType}`,
        style:
          "position: absolute; top: 0; left: 0; width: 100%; height: 100%; pointer-events: none;",
      },
      children
    );
    }

    renderBomb(bomb) {
        const imageName = bomb.getStageImageName();
        if (!imageName) return null; // Bomb has exploded

    return DOM.createElement("img", {
            src: `assets/images/bombs/${imageName}`,
      style:
        "position: absolute; top: 0; left: 0; width: 100%; height: 100%; z-index: 5;",
      alt: "Bomb",
      class: "bomb-sprite",
        });
    }

    renderExplosion() {
    return DOM.createElement("img", {
      src: "assets/images/bombs/explosion.png",
      style:
        "position: absolute; top: 0; left: 0; width: 100%; height: 100%; z-index: 10;",
      alt: "Explosion",
      class: "explosion-sprite",
        });
    }

    // Render the map
    render() {
        const state = this.gameState.getState();
        this.players = Array.isArray(state.players) ? state.players : [];

        // Filter out any invalid player objects
    this.players = this.players.filter(
      (player) =>
        player && typeof player === "object" && player.id && player.nickname
        );

        // Handle map loading and updates
        if (!this.mapGrid || this.mapGrid !== state.mapGrid) {
            if (state.mapGrid) {
                this.mapGrid = state.mapGrid;
            } else if (window.gameData && window.gameData.mapGrid) {
                this.mapGrid = window.gameData.mapGrid;
                this.gameState.setState({ mapGrid: this.mapGrid });
            } else if (!this.waitingForServerMap) {
                this.mapGrid = this.generateMap();
            } else {
                return this.renderLoadingMap();
            }
        }

        if (!this.mapGrid) {
            return this.renderLoadingMap();
        }

        // Start animation controller if not running
        if (!this.animationController.isRunning) {
            this.animationController.start();
        }

    return DOM.createElement("div", { class: "game-screen" }, [
            // Game header
      DOM.createElement("div", { class: "game-header" }, [
        DOM.createElement("h1", {}, ["💣 BOMBERMAN DOM 💣"]),
        DOM.createElement("div", { class: "game-info" }, [
                    `Players: ${this.players.length}/4`,
          DOM.createElement("div", { class: "game-controls-hint" }, [
            "Press T to chat • Arrow keys to move • Space to bomb",
          ]),
        ]),
            ]),

            // Game content container
      DOM.createElement("div", { class: "game-content" }, [
                // Game map
        DOM.createElement(
          "div",
          { class: "game-map", style: "position: relative;" },
          [
                    // Static map cells with players placed directly in them
                    ...this.mapGrid.map((row, y) =>
              DOM.createElement(
                "div",
                { class: "map-row" },
                            row.map((cell, x) => {
                                // Find player at this position (using animated position if available)
                  const playerAtPosition = this.players.find((p) => {
                    const animatedPos =
                      this.animationController.getPlayerPosition(p.id);
                    const currentX = animatedPos
                      ? Math.round(animatedPos.x)
                      : p.x;
                    const currentY = animatedPos
                      ? Math.round(animatedPos.y)
                      : p.y;
                                    return currentX === x && currentY === y;
                                });

                  return DOM.createElement(
                    "div",
                    {
                      class: `map-cell ${cell} ${
                        playerAtPosition ? "has-player" : ""
                      }`,
                      "data-x": x,
                      "data-y": y,
                      style:
                        "position: relative; display: flex; align-items: center; justify-content: center;",
                    },
                    [
                      // Always render cell content (walls, blocks, BOMBS) - even if player is present
                      this.renderCellContent(cell, x, y),
                      // Render player if present (will be centered by flex, appears on top)
                      playerAtPosition
                        ? new Player(
                            playerAtPosition
                          ).createSimplePlayerSprite()
                        : null,
                    ].filter(Boolean)
                  );
                })
              )
            ),
          ]
        ),

                // Side panel with player list
        DOM.createElement("div", { class: "game-sidebar" }, [
          DOM.createElement("div", { class: "players-list" }, [
            DOM.createElement("h3", {}, ["Players:"]),
            ...this.players.map((player) => {
              const playerInstance = new Player(player);
              const info = playerInstance.getPlayerCharacterInfo();

              return DOM.createElement(
                "div",
                {
                                class: `player-info player-${player.playerNumber || 1}`,
                  style: `border-left: 4px solid var(--player-${
                    player.playerNumber || 1
                  }-color, #ccc); padding-left: 8px; margin: 4px 0;`,
                },
                [
                  DOM.createElement("div", { class: "player-main-info" }, [
                    `👤 ${info.nickname} (${info.characterName})`,
                  ]),
                  DOM.createElement("div", { class: "player-details" }, [
                    DOM.createElement(
                      "div",
                      {
                        style:
                          "display: flex; justify-content: space-between; align-items: center; padding: 5px 0;",
                      },
                      [
                        DOM.createElement("span", {}, [
                          `Position: (${info.x},${info.y}) | Facing: ${info.facing}`,
                        ]),
                        DOM.createElement(
                          "div",
                          {
                            style: "display: flex; align-items: center;",
                          },
                          [
                            DOM.createElement(
                              "span",
                              {
                                                style: `
                                                    margin-right: 10px; 
                                                    font-weight: bold;
                                    color: ${
                                      info.lives <= 1
                                        ? "#ff4444"
                                        : info.lives <= 2
                                        ? "#ffaa44"
                                        : "#44ff44"
                                    };
                                                `,
                                                // Force re-render key based on lives and timestamp
                                key: `lives-${player.id}-${info.lives}-${
                                  player.lastDamageTime || 0
                                }`,
                              },
                              [`Lives: ${info.lives}`]
                            ),
                            ...playerInstance.renderPlayerLivesIndicator(),
                            info.isEliminated
                              ? DOM.createElement(
                                  "span",
                                  {
                                    style:
                                      "color: #ff4444; font-weight: bold; margin-left: 10px;",
                                  },
                                  ["💀 ELIMINATED"]
                                )
                              : null,
                          ].filter(Boolean)
                        ),
                      ]
                    ),
                  ]),
                ]
              );
            }),
          ]),
        ]),
            ]),

            // Chat component (overlay)
      this.chat.render(),
        ]);
    }

    // Loading screen while waiting for server map
    renderLoadingMap() {
    return DOM.createElement("div", { class: "game-screen" }, [
      DOM.createElement("div", { class: "game-header" }, [
        DOM.createElement("h1", {}, ["💣 BOMBERMAN DOM 💣"]),
        DOM.createElement("div", { class: "game-info" }, [
          "Loading game map...",
        ]),
      ]),
      DOM.createElement("div", { class: "loading-map" }, [
        DOM.createElement("div", { class: "loading-message" }, [
          "🗺️ Synchronizing map with server...",
        ]),
        DOM.createElement("div", { class: "loading-spinner" }, ["⏳"]),
      ]),
        ]);
    }

    // Cleanup when component is destroyed
    destroy() {
        if (this.movementController) {
            this.movementController.destroy();
        }

        if (this.animationController) {
            this.animationController.destroy();
        }

        if (this.bombController) {
            this.bombController.destroy();
        }

    if (this.inputController) {
      this.inputController.destroy();
    }
    }
}
