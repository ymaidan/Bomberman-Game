import { StateError } from "../../framework/core/errors.js";
import NetworkManager from "../../ws/NetworkManager.js";
import { createLobbyStore, setupLobbyStoreSubscription } from "./LobbyStore.js";
import { LobbyTimerManager } from "./LobbyTimerManager.js";
import { LobbyNetworkHandler } from "./LobbyNetworkHandler.js";
import { LobbyRenderer } from "./LobbyRenderer.js";
import Chat from "../Chat.js";

export default class Lobby {
  constructor(gameState) {
    this.gameState = gameState;

    this.lobbyStore = createLobbyStore();

    setupLobbyStoreSubscription(this.lobbyStore, () => {
      if (this.onUpdate) {
        this.onUpdate();
      }
    });

    this.networkManager = new NetworkManager();
    this.timerManager = new LobbyTimerManager(this.lobbyStore);
    this.networkHandler = new LobbyNetworkHandler(
      this.networkManager,
      this.lobbyStore,
      this.timerManager
    );
    this.renderer = new LobbyRenderer(this.lobbyStore, this.networkManager);
    
    // Initialize chat component for lobby
    this.chat = new Chat(this.networkManager, null);

    this.networkHandler.setupHandlers();
    this.connectToServer();
  }

  get currentView() {
    return this.lobbyStore.getState().ui.currentView;
  }
  get nickname() {
    return this.lobbyStore.getState().ui.nickname;
  }
  get players() {
    return this.lobbyStore.getState().ui.players;
  }
  get error() {
    return this.lobbyStore.getState().ui.error;
  }
  get isConnecting() {
    return this.lobbyStore.getState().ui.isConnecting;
  }

  async connectToServer() {
    try {
      this.lobbyStore.setState({
        ui: {
          ...this.lobbyStore.getState().ui,
          isConnecting: true,
          error: null,
        },
      });

      await this.networkManager.connect();

      this.lobbyStore.setState({
        ui: { ...this.lobbyStore.getState().ui, isConnecting: false },
      });
    } catch (error) {
      console.error("❌ Failed to connect to server:", error);
      const frameworkError = new StateError(
        "Failed to connect to server. Please refresh the page."
      );
      this.lobbyStore.setState({
        ui: {
          ...this.lobbyStore.getState().ui,
          error: frameworkError.message,
          isConnecting: false,
        },
      });
    }
  }

  render() {
    if (this.currentView === "nickname") {
      return this.renderer.renderNicknameScreen(
        this.isConnecting,
        this.error,
        this.nickname,
        () => this.joinGame(),
        () => this.connectToServer()
      );
    } else {
      return this.renderer.renderWaitingRoom(this.players, this.chat, () =>
        this.leaveRoom()
      );
    }
  }

  joinGame() {
    try {
      let finalNickname = this.nickname.trim();
      if (!finalNickname) {
        finalNickname = this.renderer.generateRandomNickname();
        this.lobbyStore.setState({
          ui: { ...this.lobbyStore.getState().ui, nickname: finalNickname },
        });
      }

      if (!this.networkManager.isConnected) {
        console.error("❌ Not connected to server!");
        this.lobbyStore.setState({
          ui: {
            ...this.lobbyStore.getState().ui,
            error: "Not connected to server. Please refresh the page.",
          },
        });
        return;
      }

      this.networkManager.joinRoom(finalNickname);
    } catch (error) {
      console.error("❌ Failed to join game:", error);
      this.lobbyStore.setState({
        ui: {
          ...this.lobbyStore.getState().ui,
          error: "Failed to join game. Please try again.",
        },
      });
    }
  }

  leaveRoom() {
    try {
      this.timerManager.clearAllTimers();

      this.lobbyStore.setState({
        ui: {
          ...this.lobbyStore.getState().ui,
          currentView: "nickname",
          nickname: "",
          players: [],
          error: null,
          isConnecting: false,
          isReadyCountdown: false,
          countdownMessage: "",
        },
        timer: {
          countdownTimer: 0,
        },
      });

      if (this.networkManager) {
        this.networkManager.leaveRoom();
      }

      if (this.onUpdate) {
        this.onUpdate();
      }
    } catch (error) {
      console.error("❌ Failed to leave room:", error);
      this.lobbyStore.setState({
        ui: {
          ...this.lobbyStore.getState().ui,
          error: "Failed to leave room. Please refresh the page.",
        },
      });
    }
  }

  destroy() {
    this.timerManager.destroy();
    this.networkManager.disconnect();
    
    // Clean up chat component
    if (this.chat) {
      this.chat.stopMessagePolling();
    }

    this.lobbyStore.setState({
      ui: {
        currentView: "nickname",
        nickname: "",
        players: [],
        error: null,
        isConnecting: false,
        isReadyCountdown: false,
        countdownMessage: "",
      },
      timer: {
        countdownTimer: 0,
      },
    });
  }
}
