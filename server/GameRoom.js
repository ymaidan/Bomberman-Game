// game state management
class GameRoom {
    constructor(roomId){
        this.roomId = roomId
        this.players = new Map()
        this.maxPlayers = 4
        this.gameState = 'waiting' // waiting, playing, finished
        this.bombs = []
        this.powerups = []
        this.gameStartTime = null

        // player positions
        this.cornerPositions = [
            {x: 1, y: 1, facing: "down", corner: "top-left"}, // Top-left corner --> player 1
            {x: 13 , y: 1, facing: "down", corner: "top-right"}, // Top-right corner --> player 2
            {x: 1, y: 11, facing: "up", corner: "bottom-left"}, // Bottom-left corner  --> player 3
            {x: 13, y: 11, facing: "up", corner: "bottom-right"}, // bottom-right corner --> player 4
        ]

        // Add the missing character assignments array
        this.characterAssignments = [
            { name: "melvis", sprite: "melvis" },
            { name: "yaman", sprite: "yaman" },
            { name: "sarah", sprite: "Sarah" },
            { name: "seham", sprite: "Seham" }
        ]
    }

    // if user need to join the room then we need to check if the room is full or not, otherwise we can add the user to the room with default position
    addPlayer(playerId, PlayerData){
        if (this.players.size >= this.maxPlayers) {
            return false; // Room is full
        }
        const playerIndex = this.players.size; // Get the index for the new player
        const position = this.cornerPositions[playerIndex]
        const character = this.characterAssignments[playerIndex] || { name: "default", sprite: "default" }; // Default character if index exceeds
        this.players.set(playerId, {
            id: playerId,
            nickname: PlayerData.nickname || `Player${this.players.size + 1}`,
            facing: position.facing || 'down', // Default facing direction
            playerNumber: playerIndex + 1, // Player number starts from 1
            character: character,
            sprite: character.sprite,
            corner: position.corner,
            x: position.x,
            y: position.y,
            lives: 3,
            speed: 1,
            bombCount: 1,
            bombRange: 1,
            joindAt: new Date(),
            isReady: false,
        });
        return true; // Player added successfully
    }


    // update player facing dir 
    updatePlayerFacing(playerId, newX, newY) {
        const player = this.players.get(playerId)
        if (!player) return false // Player not found

        // gimme old position
        const oldX = player.x
        const oldY = player.y

        if (newX > oldX) {
            player.facing = 'right'
        } else if (newX < oldX) {
            player.facing = 'left'
        } else if (newY > oldY) {
            player.facing = 'down'
        } else if (newY < oldY) {
            player.facing = 'up'
        }

        // Update player position
        player.x = newX
        player.y = newY

       
    }




    //remove player from the room
    removePlayer(playerId) {
        if (this.players.has(playerId)) {
            this.players.delete(playerId);
            return true; // Player removed successfully
        }
        return false; // Player not found
    }

    // Get player data by ID
    getPlayer(playerId) {
        return this.players.get(playerId);
    }

    // Get all players in the room
    getAllPlayers() {
        return Array.from(this.players.values());
    }
    
    // Check if the room is full
    isFull() {
        return this.players.size >= this.maxPlayers;
    }

    // check if the room is empty
    isEmpty() {
        return this.players.size === 0;
    }

    // Start the game
    startGame() {
        // Remove the ready requirement - game starts based on timers per README
        if (this.players.size >= 2) {
            this.gameState = 'playing';
            this.gameStartTime = new Date();
            console.log(`✅ Game started in room ${this.roomId} with ${this.players.size} players`);
            return true; // Game started successfully
        }
        
        console.log(`❌ Cannot start game in room ${this.roomId} - not enough players (${this.players.size})`);
        return false; // Cannot start game
    }

    // Keep the old method for reference but rename it
    canStartGameIfAllReady() {
        return this.players.size >= 2 && Array.from(this.players.values()).every(player => player.isReady);
    }
}


module.exports = GameRoom;