// game state management
class GameRoom {
    constructor(roomId){
        this.roomId = roomId
        this.players = new Map()
        this.maxPlayers = 4
        this.gameState = 'waiting' // waiting, playing, finished
        this.bombs = new Map() // Store active bombs with bomb ID as key
        this.explosions = [] // Store explosion effects temporarily
        this.powerups = []
        this.gameStartTime = null
        
        // 🧪 TEST MODE: Set to true for empty maps, false for normal gameplay
        this.testMode = false; // Change this to false for normal gameplay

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
            lives: 3, // ✅ Each player starts with 3 lives
            speed: 1,
            bombCount: 1,
            bombRange: 1,
            joindAt: new Date(),
            isReady: false,
            isEliminated: false, // ✅ Track elimination status
            isAlive: true, // ✅ Track if player is alive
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

    // Update player position and facing (for push movements)
    updatePlayerPosition(playerId, newX, newY, facing) {
        const player = this.players.get(playerId);
        if (!player) return false; // Player not found

        // Update player position and facing
        player.x = newX;
        player.y = newY;
        if (facing) {
            player.facing = facing;
        }

        return true;
    }

    // Get player at specific position
    getPlayerAtPosition(x, y) {
        for (const player of this.players.values()) {
            if (player.x === x && player.y === y) {
                return player;
            }
        }
        return null;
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
        if (this.players.size >= 2) {
            this.gameState = 'playing';
            this.gameStartTime = new Date();
            
            // Clear any existing bombs from previous game
            this.bombs.clear();
            
            // 🆕 Generate the map once on server
            this.mapGrid = this.generateGameMap();
            
            console.log(`✅ Game started in room ${this.roomId} with ${this.players.size} players`);
            return true;
        }
        
        console.log(`❌ Cannot start game in room ${this.roomId} - not enough players (${this.players.size})`);
        return false;
    }

    // 🆕 ADD THIS METHOD - Generate map on server
    generateGameMap() {
        const rows = 13;
        const cols = 15;
        const grid = [];
        
        if (this.testMode) {
            // 🧪 TEST MODE: Create empty map for testing player pushing
            console.log('🧪 SERVER: Generating TEST MAP (no internal walls) for movement testing');
            
            for (let y = 0; y < rows; y++) {
                const row = [];
                for (let x = 0; x < cols; x++) {
                    // Only add border walls to keep players in bounds
                    if (x === 0 || x === cols - 1 || y === 0 || y === rows - 1) {
                        row.push('wall');  // Border walls only
                    } else {
                        row.push('empty'); // Everything else is empty for testing
                    }
                }
                grid.push(row);
            }
            
            console.log('🧪 SERVER: Test map generated - empty field for easy movement testing');
        } else {
            // NORMAL MODE: Create regular Bomberman map
            console.log('🎮 SERVER: Generating NORMAL MAP with walls and blocks');
            
            // Step 1: Create basic structure (walls and empty)
            for (let y = 0; y < rows; y++) {
                const row = [];
                for (let x = 0; x < cols; x++) {
                    if (this.isFixedWallPosition(x, y, cols, rows)) {
                        row.push('wall');  // Permanent walls
                    } else {
                        row.push('empty'); // Everything else starts empty
                    }
                }
                grid.push(row);
            }
            
            // Step 2: Add random destructible blocks
            this.addRandomBlocks(grid, rows, cols);
        }
        
        console.log('🗺️ SERVER: Generated map for room', this.roomId);
        return grid;
    }

    // 🆕 ADD THIS METHOD - Fixed wall positions
    isFixedWallPosition(x, y, cols, rows) {
        // Border walls
        if (x === 0 || x === cols - 1 || y === 0 || y === rows - 1) {
            return true;
        }
        
        // Internal grid pattern (classic Bomberman)
        if (x % 2 === 0 && y % 2 === 0) {
            return true;
        }
        
        return false;
    }

    // 🆕 ADD THIS METHOD - Add random blocks
    addRandomBlocks(grid, rows, cols) {
        const blockDensity = 0.35; // 35% of empty spaces get blocks
        
        for (let y = 0; y < rows; y++) {
            for (let x = 0; x < cols; x++) {
                // Only place blocks in empty spaces
                if (grid[y][x] === 'empty') {
                    // Don't place blocks in safe zones
                    if (this.isStartingSafeZone(x, y)) {
                        continue; // Keep safe zones clear
                    }
                    
                    // Randomly place blocks
                    if (Math.random() < blockDensity) {
                        grid[y][x] = 'block';
                    }
                }
            }
        }
        
        // Ensure starting positions are clear
        grid[1][1] = 'empty';           // Top-left
        grid[1][cols-2] = 'empty';      // Top-right  
        grid[rows-2][1] = 'empty';      // Bottom-left
        grid[rows-2][cols-2] = 'empty'; // Bottom-right
        
        console.log('📦 SERVER: Blocks added to map');
    }

    // 🆕 ADD THIS METHOD - Safe zone detection
    isStartingSafeZone(x, y) {
        const startingPositions = [
            {x: 1, y: 1},      // Top-left
            {x: 13, y: 1},     // Top-right  
            {x: 1, y: 11},     // Bottom-left
            {x: 13, y: 11}     // Bottom-right
        ];
        
        const safeRadius = 1; // 1 cell radius around starting position
        
        for (let start of startingPositions) {
            const distance = Math.abs(x - start.x) + Math.abs(y - start.y);
            if (distance <= safeRadius) {
                return true;
            }
        }
        
        return false;
    }

    // Check if a position is valid for movement
    isValidPosition(x, y) {
        // Check bounds
        if (x < 0 || x >= 15 || y < 0 || y >= 13) {
            return false;
        }

        // Check if we have a map grid
        if (!this.mapGrid) {
            return true; // If no map grid, allow movement
        }

        // Check if the cell is walkable
        const cellType = this.mapGrid[y][x];
        return cellType === 'empty'; // Only empty cells are walkable
    }

    // Bomb management methods
    canPlaceBombAt(playerId, x, y) {
        const player = this.players.get(playerId);
        if (!player) {
            console.log('💣 SERVER: Player not found for bomb placement');
            return false;
        }

        // Check if position is valid (not wall or block)
        if (!this.isValidPosition(x, y)) {
            console.log('💣 SERVER: Invalid position for bomb placement');
            return false;
        }

        // Check if there's already a bomb at this position
        for (const bomb of this.bombs.values()) {
            if (bomb.x === x && bomb.y === y && !bomb.exploded) {
                console.log('💣 SERVER: Bomb already exists at position');
                return false;
            }
        }

        // Check player bomb limit (default 1, can be increased by power-ups)
        const playerBombs = Array.from(this.bombs.values())
            .filter(bomb => bomb.playerId === playerId && !bomb.exploded);
        
        const bombLimit = player.bombLimit || 1;
        if (playerBombs.length >= bombLimit) {
            console.log('💣 SERVER: Player has reached bomb limit');
            return false;
        }

        return true;
    }

    addBomb(bomb) {
        this.bombs.set(bomb.id, bomb);
        console.log('💣 SERVER: Added bomb', bomb.id, 'to room', this.roomId);
        return true;
    }

    removeBomb(bombId) {
        const bomb = this.bombs.get(bombId);
        if (bomb) {
            this.bombs.delete(bombId);
            console.log('💣 SERVER: Removed bomb', bombId, 'from room', this.roomId);
            return bomb;
        }
        return null;
    }

    getPlayerAtPosition(x, y) {
        return Array.from(this.players.values()).find(player => 
            player.x === x && player.y === y
        );
    }

    // Keep the old method for reference but rename it
    canStartGameIfAllReady() {
        return this.players.size >= 2 && Array.from(this.players.values()).every(player => player.isReady);
    }

    /**
     * Get all alive players
     */
    getAlivePlayers() {
        return Array.from(this.players.values()).filter(player => 
            !player.isEliminated && player.lives > 0
        );
    }

    /**
     * Get eliminated players
     */
    getEliminatedPlayers() {
        return Array.from(this.players.values()).filter(player => 
            player.isEliminated || player.lives <= 0
        );
    }

    /**
     * Reset player states for a new game
     */
    resetPlayerStates() {
        for (const player of this.players.values()) {
            const playerIndex = player.playerNumber - 1;
            const cornerPosition = this.cornerPositions[playerIndex];
            
            // Reset player to initial state
            player.lives = 3;
            player.isEliminated = false;
            player.isAlive = true;
            player.x = cornerPosition.x;
            player.y = cornerPosition.y;
            player.facing = cornerPosition.facing;
            player.speed = 1;
            player.bombCount = 1;
            player.bombRange = 1;
        }
        
        console.log(`🔄 GAME: Reset all player states in room ${this.roomId}`);
    }
}


module.exports = GameRoom;